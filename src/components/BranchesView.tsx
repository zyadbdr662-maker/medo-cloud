import React, { useState, useEffect, useMemo, useCallback } from "react";
import { BackButton } from "./common/BackButton";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Phone,
  User,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownLeft,
  Activity,
  Wallet,
  RefreshCw,
  Calendar,
  FileText,
  Layers,
} from "lucide-react";
import { WindowModal } from "./ui/WindowModal";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { formatMoney } from "../services/erpStorage";
import { Branch, Invoice, JournalEntry, CurrencyCode } from "../types/erp";

interface BranchesViewProps {
  branches?: Branch[];
  invoices?: Invoice[];
  journalEntries?: JournalEntry[];
  displayCurrency?: CurrencyCode;
  onSaveBranch?: (branch: Branch) => void;
}

type AuditOperationType = "SALES" | "PURCHASE" | "JOURNAL_ENTRY";

interface AuditRecord {
  id: string;
  branchId: string;
  timestamp: string;
  sortKey: number;
  dateStr: string;
  type: AuditOperationType;
  typeLabelAr: string;
  employee: string;
  documentNo: string;
  amount: number;
}

interface BranchMovementSummary {
  totalSales: number;
  totalPurchases: number;
  approxCashBalance: number;
  todaySales: number;
  todayPurchases: number;
  operationsCount: number;
}

const getTodayIsoDate = (): string => new Date().toISOString().slice(0, 10);

const normalizeTimestamp = (rawDate?: string | null, rawCreatedAt?: string | null): {
  display: string;
  dateStr: string;
  sortKey: number;
} => {
  const source = rawCreatedAt || rawDate || new Date().toISOString();
  const parsed = new Date(source);
  if (!Number.isNaN(parsed.getTime())) {
    const yyyy = parsed.getFullYear();
    const mm = String(parsed.getMonth() + 1).padStart(2, "0");
    const dd = String(parsed.getDate()).padStart(2, "0");
    const hh = String(parsed.getHours()).padStart(2, "0");
    const min = String(parsed.getMinutes()).padStart(2, "0");
    const datePart = rawDate && /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : `${yyyy}-${mm}-${dd}`;
    return {
      display: `${datePart} ${hh}:${min}`,
      dateStr: datePart,
      sortKey: parsed.getTime(),
    };
  }
  const fallbackDate = String(rawDate || getTodayIsoDate()).slice(0, 10);
  return {
    display: fallbackDate,
    dateStr: fallbackDate,
    sortKey: Date.now(),
  };
};

export const BranchesView: React.FC<BranchesViewProps> = ({
  branches: propBranches = [],
  invoices: propInvoices = [],
  journalEntries: propJournalEntries = [],
  displayCurrency = "YER_SANAA",
  onSaveBranch,
}) => {
  const [activeSlug] = useState<string>(() => {
    return (
      TenantIsolationService.resolveActiveTenant() ||
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      "medo-tech"
    )
      .trim()
      .toLowerCase();
  });

  const [branches, setBranches] = useState<Branch[]>(propBranches);
  const [allRecords, setAllRecords] = useState<AuditRecord[]>([]);
  const [cashFlowByBranch, setCashFlowByBranch] = useState<Record<string, { inflow: number; outflow: number }>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Branch Details & Audit Trail Modal State
  const [selectedBranchForDetails, setSelectedBranchForDetails] = useState<Branch | null>(null);
  const [branchSpecificRecords, setBranchSpecificRecords] = useState<AuditRecord[] | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [auditFilter, setAuditFilter] = useState<"ALL" | AuditOperationType>("ALL");

  // Create Branch Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchCity, setNewBranchCity] = useState("");
  const [newBranchAddress, setNewBranchAddress] = useState("");
  const [newBranchPhone, setNewBranchPhone] = useState("");
  const [newBranchManager, setNewBranchManager] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Helper to safely query a Supabase table without breaking if table is optional
  const safeSelectByTenant = useCallback(
    async (table: string, branchId?: string, limit = 200): Promise<any[]> => {
      try {
        let query = supabase.from(table).select("*").eq("tenant_slug", activeSlug);
        if (branchId) {
          query = query.eq("branch_id", branchId);
        }
        const { data, error } = await query.order("created_at", { ascending: false }).limit(limit);
        if (error) {
          // Fallback without order if created_at column doesn't exist
          let retryQ = supabase.from(table).select("*").eq("tenant_slug", activeSlug);
          if (branchId) {
            retryQ = retryQ.eq("branch_id", branchId);
          }
          const retry = await retryQ.limit(limit);
          return Array.isArray(retry.data) ? retry.data : [];
        }
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    },
    [activeSlug]
  );

  // Map raw rows from sales, purchases, invoices, pos_sales, journal_entries, vouchers into unified AuditRecord[]
  const buildUnifiedRecords = useCallback(
    (params: {
      posSalesRows: any[];
      salesRows: any[];
      purchasesRows: any[];
      invoicesRows: any[];
      journalRows: any[];
      vouchersRows: any[];
      defaultBranchId: string;
    }): {
      records: AuditRecord[];
      cashFlow: Record<string, { inflow: number; outflow: number }>;
    } => {
      const records: AuditRecord[] = [];
      const seenDocKeys = new Set<string>();
      const cashFlow: Record<string, { inflow: number; outflow: number }> = {};

      const addCash = (bId: string, inflow: number, outflow: number) => {
        if (!cashFlow[bId]) cashFlow[bId] = { inflow: 0, outflow: 0 };
        cashFlow[bId].inflow += inflow;
        cashFlow[bId].outflow += outflow;
      };

      const pushUniqueRecord = (rec: AuditRecord) => {
        const key = `${rec.type}-${rec.documentNo}-${rec.id}`;
        if (seenDocKeys.has(key)) return;
        seenDocKeys.add(key);
        records.push(rec);
      };

      // 1. pos_sales
      params.posSalesRows.forEach((row: any, idx: number) => {
        const bId = row.branch_id || row.branchId || params.defaultBranchId;
        const amount = Number(row.total_amount ?? row.total ?? row.net_total ?? row.amount ?? 0);
        const paid = Number(row.paid_amount ?? row.cash_paid ?? amount);
        const ts = normalizeTimestamp(row.sale_date || row.date, row.created_at);
        const docNo = row.invoice_number || row.receipt_number || row.sale_number || `POS-${row.id || idx + 1}`;
        pushUniqueRecord({
          id: `pos-${row.id || idx}`,
          branchId: bId,
          timestamp: ts.display,
          sortKey: ts.sortKey,
          dateStr: ts.dateStr,
          type: "SALES",
          typeLabelAr: "مبيعات نقطة بيع (POS)",
          employee: row.cashier_name || row.employee_name || row.created_by || row.user_name || "كاشير الفرع",
          documentNo: String(docNo),
          amount,
        });
        addCash(bId, paid, 0);
      });

      // 2. sales table (if present)
      params.salesRows.forEach((row: any, idx: number) => {
        const bId = row.branch_id || row.branchId || params.defaultBranchId;
        const amount = Number(row.total_amount ?? row.total ?? row.amount ?? 0);
        const paid = Number(row.paid_amount ?? amount);
        const ts = normalizeTimestamp(row.sale_date || row.date, row.created_at);
        const docNo = row.invoice_number || row.sale_number || `SAL-${row.id || idx + 1}`;
        pushUniqueRecord({
          id: `sal-${row.id || idx}`,
          branchId: bId,
          timestamp: ts.display,
          sortKey: ts.sortKey,
          dateStr: ts.dateStr,
          type: "SALES",
          typeLabelAr: "فاتورة مبيعات",
          employee: row.employee_name || row.salesperson_name || row.created_by || "مسؤول المبيعات",
          documentNo: String(docNo),
          amount,
        });
        addCash(bId, paid, 0);
      });

      // 3. purchases table (if present)
      params.purchasesRows.forEach((row: any, idx: number) => {
        const bId = row.branch_id || row.branchId || params.defaultBranchId;
        const amount = Number(row.total_amount ?? row.total ?? row.amount ?? 0);
        const paid = Number(row.paid_amount ?? amount);
        const ts = normalizeTimestamp(row.purchase_date || row.date, row.created_at);
        const docNo = row.invoice_number || row.purchase_number || `PUR-${row.id || idx + 1}`;
        pushUniqueRecord({
          id: `pur-${row.id || idx}`,
          branchId: bId,
          timestamp: ts.display,
          sortKey: ts.sortKey,
          dateStr: ts.dateStr,
          type: "PURCHASE",
          typeLabelAr: "فاتورة مشتريات",
          employee: row.employee_name || row.purchaser_name || row.created_by || "مسؤول المشتريات",
          documentNo: String(docNo),
          amount,
        });
        addCash(bId, 0, paid);
      });

      // 4. invoices table (ERP unified invoices)
      params.invoicesRows.forEach((inv: any, idx: number) => {
        const bId = inv.branch_id || inv.branchId || params.defaultBranchId;
        const invType = String(inv.type || inv.invoice_type || "SALES").toUpperCase();
        const isSales = invType === "SALES" || invType === "SALES_RETURN";
        const isReturn = invType.includes("RETURN");
        const amount = Number(inv.total_amount ?? inv.totalAmount ?? 0);
        const paid = Number(inv.paid_amount ?? inv.paidAmount ?? (inv.payment_method === "CASH" ? amount : 0));
        const ts = normalizeTimestamp(inv.date, inv.created_at);
        const docNo = inv.invoice_number || inv.invoiceNumber || `INV-${inv.id || idx + 1}`;
        pushUniqueRecord({
          id: `inv-${inv.id || idx}`,
          branchId: bId,
          timestamp: ts.display,
          sortKey: ts.sortKey,
          dateStr: ts.dateStr,
          type: isSales ? "SALES" : "PURCHASE",
          typeLabelAr:
            invType === "SALES"
              ? "فاتورة مبيعات"
              : invType === "SALES_RETURN"
              ? "مرتجع مبيعات"
              : invType === "PURCHASE_RETURN"
              ? "مرتجع مشتريات"
              : "فاتورة مشتريات",
          employee: inv.employee_name || inv.employeeName || inv.created_by || inv.createdBy || "مدير الفرع",
          documentNo: String(docNo),
          amount,
        });
        if (invType === "SALES") addCash(bId, paid, 0);
        else if (invType === "SALES_RETURN") addCash(bId, 0, paid || amount);
        else if (invType === "PURCHASE") addCash(bId, 0, paid);
        else if (invType === "PURCHASE_RETURN" && isReturn) addCash(bId, paid || amount, 0);
      });

      // 5. propInvoices fallback
      propInvoices.forEach((inv, idx) => {
        const bId = inv.branchId || params.defaultBranchId;
        const invType = String(inv.type || "SALES").toUpperCase();
        const isSales = invType === "SALES" || invType === "SALES_RETURN";
        const amount = Number(inv.totalAmount || 0);
        const ts = normalizeTimestamp(inv.date, inv.issueDate);
        const docNo = inv.invoiceNumber || `INV-${inv.id || idx + 1}`;
        const key = `${isSales ? "SALES" : "PURCHASE"}-${docNo}`;
        if (!records.some((r) => `${r.type}-${r.documentNo}` === key)) {
          pushUniqueRecord({
            id: `pinv-${inv.id || idx}`,
            branchId: bId,
            timestamp: ts.display,
            sortKey: ts.sortKey,
            dateStr: ts.dateStr,
            type: isSales ? "SALES" : "PURCHASE",
            typeLabelAr: invType === "SALES" ? "فاتورة مبيعات" : invType === "PURCHASE" ? "فاتورة مشتريات" : "مرتجع فاتورة",
            employee: (inv as any).employeeName || (inv as any).createdBy || "موظف الفرع",
            documentNo: String(docNo),
            amount,
          });
        }
      });

      // 6. journal_entries table + propJournalEntries
      params.journalRows.forEach((j: any, idx: number) => {
        const bId = j.branch_id || j.branchId || params.defaultBranchId;
        const amount = Number(j.total_debit ?? j.totalDebit ?? j.total_credit ?? j.amount ?? 0);
        const ts = normalizeTimestamp(j.date, j.created_at || j.createdAt);
        const docNo = j.entry_number || j.entryNumber || `JE-${j.id || idx + 1}`;
        pushUniqueRecord({
          id: `je-${j.id || idx}`,
          branchId: bId,
          timestamp: ts.display,
          sortKey: ts.sortKey,
          dateStr: ts.dateStr,
          type: "JOURNAL_ENTRY",
          typeLabelAr: "قيد محاسبي",
          employee: j.created_by || j.createdBy || j.employee_name || "المحاسب",
          documentNo: String(docNo),
          amount,
        });
      });

      propJournalEntries.forEach((j, idx) => {
        const bId = j.branchId || params.defaultBranchId;
        const amount = Number(j.totalDebit || j.totalCredit || 0);
        const ts = normalizeTimestamp(j.date, j.createdAt);
        const docNo = j.entryNumber || `JE-${j.id || idx + 1}`;
        if (!records.some((r) => r.type === "JOURNAL_ENTRY" && r.documentNo === docNo)) {
          pushUniqueRecord({
            id: `pje-${j.id || idx}`,
            branchId: bId,
            timestamp: ts.display,
            sortKey: ts.sortKey,
            dateStr: ts.dateStr,
            type: "JOURNAL_ENTRY",
            typeLabelAr: "قيد محاسبي",
            employee: j.createdBy || "المحاسب",
            documentNo: String(docNo),
            amount,
          });
        }
      });

      // 7. vouchers (for cash balance accuracy & journal audit visibility)
      params.vouchersRows.forEach((v: any, idx: number) => {
        const bId = v.branch_id || v.branchId || params.defaultBranchId;
        const vType = String(v.voucher_type || v.type || "").toUpperCase();
        const amount = Number(v.amount ?? 0);
        const ts = normalizeTimestamp(v.date, v.created_at);
        const docNo = v.voucher_number || v.voucherNumber || `VCH-${v.id || idx + 1}`;
        if (vType === "RECEIPT") {
          addCash(bId, amount, 0);
        } else if (vType === "PAYMENT") {
          addCash(bId, 0, amount);
        }
        pushUniqueRecord({
          id: `vch-${v.id || idx}`,
          branchId: bId,
          timestamp: ts.display,
          sortKey: ts.sortKey,
          dateStr: ts.dateStr,
          type: "JOURNAL_ENTRY",
          typeLabelAr: vType === "RECEIPT" ? "سند قبض مالي" : vType === "PAYMENT" ? "سند صرف مالي" : "قيد سند",
          employee: v.created_by || v.employee_name || "أمين الصندوق",
          documentNo: String(docNo),
          amount,
        });
      });

      records.sort((a, b) => b.sortKey - a.sortKey);
      return { records, cashFlow };
    },
    [propInvoices, propJournalEntries]
  );

  // Fetch all branches & financial movements from Supabase with tenant_slug filter
  const fetchBranchData = useCallback(async () => {
    if (!activeSlug) return;
    setIsLoading(true);
    setFetchError(null);

    try {
      const { data: bData, error: bError } = await supabase
        .from("branches")
        .select("*")
        .eq("tenant_slug", activeSlug)
        .order("created_at", { ascending: true });

      if (bError) {
        throw bError;
      }

      let resolvedBranches: Branch[] = [];
      if (Array.isArray(bData) && bData.length > 0) {
        resolvedBranches = bData.map((b: any, idx: number) => ({
          id: b.id || b.branch_id || `br-${idx + 1}`,
          code: b.branch_code || b.code || `BR-${idx + 1}`,
          nameAr: b.branch_name || b.name_ar || b.nameAr || b.name || "فرع رئيسي",
          nameEn: b.name_en || b.nameEn || "",
          city: b.city || "",
          address: b.address || "",
          phone: b.phone || "",
          managerName: b.manager_name || b.managerName || "",
          currency: (b.currency as CurrencyCode) || displayCurrency || "YER_SANAA",
          isMainBranch: Boolean(b.is_main_branch) || idx === 0,
          status: b.status === "INACTIVE" || b.is_active === false ? "INACTIVE" : "ACTIVE",
          createdAt: b.created_at,
        }));
      } else if (propBranches.length > 0) {
        resolvedBranches = propBranches;
      }

      setBranches(resolvedBranches);
      const defaultBranchId = resolvedBranches[0]?.id || "BR-SANAA-MAIN";

      const [posSalesRows, salesRows, purchasesRows, invoicesRows, journalRows, vouchersRows] =
        await Promise.all([
          safeSelectByTenant("pos_sales"),
          safeSelectByTenant("sales"),
          safeSelectByTenant("purchases"),
          safeSelectByTenant("invoices"),
          safeSelectByTenant("journal_entries"),
          safeSelectByTenant("vouchers"),
        ]);

      const { records, cashFlow } = buildUnifiedRecords({
        posSalesRows,
        salesRows,
        purchasesRows,
        invoicesRows,
        journalRows,
        vouchersRows,
        defaultBranchId,
      });

      setAllRecords(records);
      setCashFlowByBranch(cashFlow);
    } catch (err: any) {
      setFetchError(err?.message || "تعذر تحميل بيانات الفروع من الخادم");
    } finally {
      setIsLoading(false);
    }
  }, [activeSlug, displayCurrency, propBranches, safeSelectByTenant, buildUnifiedRecords]);

  useEffect(() => {
    void fetchBranchData();
  }, [fetchBranchData]);

  // Open Branch Details & fetch branch-specific audit trail (with branch_id filter)
  const handleOpenBranchDetails = useCallback(
    async (branch: Branch) => {
      setSelectedBranchForDetails(branch);
      setAuditFilter("ALL");
      setIsLoadingDetails(true);
      setBranchSpecificRecords(null);

      try {
        const [posSalesRows, salesRows, purchasesRows, invoicesRows, journalRows, vouchersRows] =
          await Promise.all([
            safeSelectByTenant("pos_sales", branch.id, 50),
            safeSelectByTenant("sales", branch.id, 50),
            safeSelectByTenant("purchases", branch.id, 50),
            safeSelectByTenant("invoices", branch.id, 50),
            safeSelectByTenant("journal_entries", branch.id, 50),
            safeSelectByTenant("vouchers", branch.id, 50),
          ]);

        const { records } = buildUnifiedRecords({
          posSalesRows,
          salesRows,
          purchasesRows,
          invoicesRows,
          journalRows,
          vouchersRows,
          defaultBranchId: branch.id,
        });

        // Merge with preloaded branch records so prop/local fallback items are included without duplicates
        const preloaded = allRecords.filter((r) => r.branchId === branch.id);
        const mergedMap = new Map<string, AuditRecord>();
        [...records, ...preloaded].forEach((rec) => {
          const key = `${rec.type}-${rec.documentNo}-${rec.id}`;
          if (!mergedMap.has(key)) mergedMap.set(key, rec);
        });

        const sorted = Array.from(mergedMap.values())
          .sort((a, b) => b.sortKey - a.sortKey)
          .slice(0, 50);

        setBranchSpecificRecords(sorted);
      } catch {
        setBranchSpecificRecords(
          allRecords.filter((r) => r.branchId === branch.id).slice(0, 50)
        );
      } finally {
        setIsLoadingDetails(false);
      }
    },
    [allRecords, buildUnifiedRecords, safeSelectByTenant]
  );

  const filteredBranches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        (b.nameAr || "").toLowerCase().includes(q) ||
        (b.city || "").toLowerCase().includes(q) ||
        (b.address || "").toLowerCase().includes(q) ||
        (b.code || "").toLowerCase().includes(q)
    );
  }, [branches, searchQuery]);

  // Aggregate financial totals & today's stats per branch
  const branchMetrics = useMemo(() => {
    const today = getTodayIsoDate();
    const map: Record<string, BranchMovementSummary> = {};

    branches.forEach((b) => {
      map[b.id] = {
        totalSales: 0,
        totalPurchases: 0,
        approxCashBalance: 0,
        todaySales: 0,
        todayPurchases: 0,
        operationsCount: 0,
      };
    });

    allRecords.forEach((rec) => {
      const bId = rec.branchId || branches[0]?.id || "BR-SANAA-MAIN";
      if (!map[bId]) {
        map[bId] = {
          totalSales: 0,
          totalPurchases: 0,
          approxCashBalance: 0,
          todaySales: 0,
          todayPurchases: 0,
          operationsCount: 0,
        };
      }
      map[bId].operationsCount += 1;
      if (rec.type === "SALES") {
        map[bId].totalSales += rec.amount;
        if (rec.dateStr === today) map[bId].todaySales += rec.amount;
      } else if (rec.type === "PURCHASE") {
        map[bId].totalPurchases += rec.amount;
        if (rec.dateStr === today) map[bId].todayPurchases += rec.amount;
      }
    });

    Object.keys(map).forEach((bId) => {
      const cf = cashFlowByBranch[bId];
      if (cf) {
        map[bId].approxCashBalance = cf.inflow - cf.outflow;
      } else {
        map[bId].approxCashBalance = map[bId].totalSales - map[bId].totalPurchases;
      }
    });

    return map;
  }, [branches, allRecords, cashFlowByBranch]);

  // Strict Save Strategy for Create Branch
  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) {
      setFormError("يرجى إدخال اسم الفرع");
      return;
    }
    if (!activeSlug) {
      setFormError("تعذر تحديد المنشأة النشطة (tenant_slug)");
      return;
    }

    setFormError(null);
    setIsSaving(true);

    try {
      const branchId = `br-${Date.now()}`;
      const branchCode = `BR-${String(branches.length + 1).padStart(2, "0")}`;

      const primaryPayload = {
        id: branchId,
        tenant_slug: activeSlug,
        branch_name: newBranchName.trim(),
        branch_code: branchCode,
        address: newBranchAddress.trim(),
        phone: newBranchPhone.trim(),
        is_active: true,
      };

      let saveError: any = null;
      const { error: firstErr } = await supabase
        .from("branches")
        .insert([primaryPayload])
        .select()
        .single();

      if (firstErr) {
        // Retry with alternate schema columns if branches table uses name_ar/code
        const fallbackPayload = {
          id: branchId,
          tenant_slug: activeSlug,
          code: branchCode,
          name_ar: newBranchName.trim(),
          city: newBranchCity.trim(),
          address: newBranchAddress.trim(),
          phone: newBranchPhone.trim(),
          manager_name: newBranchManager.trim(),
          status: "ACTIVE",
          is_active: true,
        };
        const { error: secondErr } = await supabase
          .from("branches")
          .insert([fallbackPayload])
          .select()
          .single();
        saveError = secondErr;
      }

      if (saveError) {
        throw new Error(saveError.message || "فشل حفظ الفرع في قاعدة البيانات");
      }

      const createdBranch: Branch = {
        id: branchId,
        code: branchCode,
        nameAr: newBranchName.trim(),
        nameEn: "",
        city: newBranchCity.trim(),
        address: newBranchAddress.trim(),
        phone: newBranchPhone.trim(),
        managerName: newBranchManager.trim(),
        currency: displayCurrency,
        status: "ACTIVE",
      };

      setBranches((prev) => [...prev, createdBranch]);
      if (onSaveBranch) onSaveBranch(createdBranch);

      setNewBranchName("");
      setNewBranchCity("");
      setNewBranchAddress("");
      setNewBranchPhone("");
      setNewBranchManager("");
      setIsAddModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || "فشل حفظ الفرع الجديد في قاعدة البيانات");
    } finally {
      setIsSaving(false);
    }
  };

  // Records shown in selected branch modal
  const selectedBranchAuditTrail = useMemo<AuditRecord[]>(() => {
    if (!selectedBranchForDetails) return [];
    const base =
      branchSpecificRecords !== null
        ? branchSpecificRecords
        : allRecords.filter((r) => r.branchId === selectedBranchForDetails.id).slice(0, 50);

    if (auditFilter === "ALL") return base;
    return base.filter((r) => r.type === auditFilter);
  }, [selectedBranchForDetails, branchSpecificRecords, allRecords, auditFilter]);

  const selectedTodayStats = useMemo(() => {
    if (!selectedBranchForDetails) return { todaySales: 0, todayPurchases: 0 };
    const today = getTodayIsoDate();
    const source =
      branchSpecificRecords !== null
        ? branchSpecificRecords
        : allRecords.filter((r) => r.branchId === selectedBranchForDetails.id);

    let todaySales = 0;
    let todayPurchases = 0;
    source.forEach((rec) => {
      if (rec.dateStr === today) {
        if (rec.type === "SALES") todaySales += rec.amount;
        else if (rec.type === "PURCHASE") todayPurchases += rec.amount;
      }
    });

    const cached = branchMetrics[selectedBranchForDetails.id];
    return {
      todaySales: todaySales || cached?.todaySales || 0,
      todayPurchases: todayPurchases || cached?.todayPurchases || 0,
    };
  }, [selectedBranchForDetails, branchSpecificRecords, allRecords, branchMetrics]);

  return (
    <div className="w-full min-h-screen bg-[#0A192F] text-slate-100 p-4 md:p-6 space-y-6 animate-in fade-in" dir="rtl">
      {/* Top Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shadow-inner">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">إدارة الفروع وسجل العمليات</h1>
            <p className="text-xs text-slate-400 mt-1">
              لوحة التحكم المالية للفروع، أرصدة الصناديق، وسجل العمليات الفوري (Audit Trail)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void fetchBranchData()}
            disabled={isLoading}
            className="px-3.5 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 border border-[#1E3A8A] rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 text-[#C9A227] ${isLoading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsAddModalOpen(true);
            }}
            className="px-4 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة فرع جديد</span>
          </button>
          <BackButton variant="close" />
        </div>
      </div>

      {fetchError && (
        <div className="bg-rose-500/15 border border-rose-500/40 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold">
          {fetchError}
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي الفروع</span>
            <span className="text-2xl font-black text-white">
              {branches.length} <span className="text-xs font-normal text-slate-400">فرع</span>
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227]">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي مبيعات الفروع</span>
            <span className="text-2xl font-black text-emerald-400">
              {formatMoney(
                Object.values(branchMetrics).reduce((acc, m) => acc + m.totalSales, 0),
                displayCurrency
              )}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">رصيد الصناديق التقريبي</span>
            <span className="text-2xl font-black text-[#C9A227]">
              {formatMoney(
                Object.values(branchMetrics).reduce((acc, m) => acc + m.approxCashBalance, 0),
                displayCurrency
              )}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227]">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="بحث في الفروع حسب الاسم أو العنوان..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A227] placeholder:text-slate-500 font-medium"
        />
      </div>

      {/* Branches Grid */}
      {filteredBranches.length === 0 ? (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-10 text-center space-y-3">
          <Building2 className="w-10 h-10 text-[#C9A227] mx-auto opacity-80" />
          <p className="text-sm font-bold text-white">لا توجد فروع مسجلة حالياً</p>
          <p className="text-xs text-slate-400">يمكنك إضافة فرع جديد عبر الزر في أعلى الشاشة</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBranches.map((branch) => {
            const metrics = branchMetrics[branch.id] || {
              totalSales: 0,
              totalPurchases: 0,
              approxCashBalance: 0,
              todaySales: 0,
              todayPurchases: 0,
              operationsCount: 0,
            };
            const isActive = branch.status !== "INACTIVE";

            return (
              <div
                key={branch.id}
                className="bg-[#112240] border border-[#1E3A8A]/70 hover:border-[#C9A227]/60 rounded-2xl p-5 space-y-4 shadow-xl transition-all flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Branch Name & Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227] shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-base">{branch.nameAr}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] font-mono text-[#C9A227] bg-[#C9A227]/10 px-2 py-0.5 rounded border border-[#C9A227]/30">
                            {branch.code}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                              isActive
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                            }`}
                          >
                            {isActive ? "نشط" : "موقوف"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Contact Info */}
                  <div className="space-y-2 text-xs text-slate-300 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {branch.city ? `${branch.city} - ` : ""}
                        {branch.address || "العنوان غير مسجل"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono" dir="ltr">
                        {branch.phone || "-"}
                      </span>
                    </div>
                    {branch.managerName && (
                      <div className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">المدير: {branch.managerName}</span>
                      </div>
                    )}
                  </div>

                  {/* Financial Metrics: Total Sales & Approximate Cash Register Balance */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 text-center">
                      <span className="text-[11px] text-slate-400 block mb-1">إجمالي المبيعات</span>
                      <span className="text-xs font-black text-emerald-400 font-mono">
                        {formatMoney(metrics.totalSales, displayCurrency)}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 text-center">
                      <span className="text-[11px] text-slate-400 block mb-1">رصيد الصندوق التقريبي</span>
                      <span
                        className={`text-xs font-black font-mono ${
                          metrics.approxCashBalance >= 0 ? "text-[#C9A227]" : "text-rose-400"
                        }`}
                      >
                        {formatMoney(metrics.approxCashBalance, displayCurrency)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  onClick={() => void handleOpenBranchDetails(branch)}
                  className="w-full mt-3 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>عرض تفاصيل الفرع</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Branch WindowModal */}
      <WindowModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="إضافة فرع جديد"
        icon={<Building2 className="w-4 h-4" />}
      >
        <form onSubmit={handleCreateBranch} className="space-y-4" dir="rtl">
          {formError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold text-center">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">اسم الفرع *</label>
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              required
              placeholder="مثال: فرع صنعاء - التحرير"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">رقم الهاتف</label>
              <input
                type="text"
                value={newBranchPhone}
                onChange={(e) => setNewBranchPhone(e.target.value)}
                placeholder="770000000"
                className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">المدينة</label>
              <input
                type="text"
                value={newBranchCity}
                onChange={(e) => setNewBranchCity(e.target.value)}
                placeholder="صنعاء"
                className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">العنوان</label>
            <input
              type="text"
              value={newBranchAddress}
              onChange={(e) => setNewBranchAddress(e.target.value)}
              placeholder="الشارع، الحي، المبنى..."
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">مدير الفرع</label>
            <input
              type="text"
              value={newBranchManager}
              onChange={(e) => setNewBranchManager(e.target.value)}
              placeholder="اسم المسؤول عن الفرع"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black shadow-lg cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? "جاري الحفظ..." : "حفظ الفرع"}</span>
            </button>
          </div>
        </form>
      </WindowModal>

      {/* Branch Details & Audit Trail WindowModal */}
      {selectedBranchForDetails && (
        <WindowModal
          isOpen={Boolean(selectedBranchForDetails)}
          onClose={() => setSelectedBranchForDetails(null)}
          title={`تفاصيل الفرع وسجل العمليات: ${selectedBranchForDetails.nameAr}`}
          subtitle={`رمز الفرع: ${selectedBranchForDetails.code} | ${selectedBranchForDetails.status === "INACTIVE" ? "موقوف" : "نشط"}`}
          icon={<Activity className="w-4 h-4" />}
          maxWidthClass="max-w-5xl"
        >
          <div className="space-y-5" dir="rtl">
            {/* Top Quick Stats: Today's Sales, Today's Purchases, Approx Cash Balance */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 block mb-1">مبيعات اليوم</span>
                  <span className="text-base font-black text-emerald-400 font-mono">
                    {formatMoney(selectedTodayStats.todaySales, displayCurrency)}
                  </span>
                </div>
                <ArrowUpRight className="w-5 h-5 text-emerald-400" />
              </div>

              <div className="p-3.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 block mb-1">مشتريات اليوم</span>
                  <span className="text-base font-black text-amber-400 font-mono">
                    {formatMoney(selectedTodayStats.todayPurchases, displayCurrency)}
                  </span>
                </div>
                <ArrowDownLeft className="w-5 h-5 text-amber-400" />
              </div>

              <div className="p-3.5 bg-[#0A192F] border border-[#C9A227]/40 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 block mb-1">رصيد الصندوق التقريبي</span>
                  <span className="text-base font-black text-[#C9A227] font-mono">
                    {formatMoney(
                      branchMetrics[selectedBranchForDetails.id]?.approxCashBalance || 0,
                      displayCurrency
                    )}
                  </span>
                </div>
                <Wallet className="w-5 h-5 text-[#C9A227]" />
              </div>
            </div>

            {/* Filter & Header for Audit Trail */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#C9A227]" />
                <span>سجل العمليات (Audit Trail - آخر 50 حركة)</span>
              </h4>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "ALL" as const, label: "الكل" },
                  { id: "SALES" as const, label: "المبيعات" },
                  { id: "PURCHASE" as const, label: "المشتريات" },
                  { id: "JOURNAL_ENTRY" as const, label: "القيود" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAuditFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      auditFilter === tab.id
                        ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                        : "bg-[#0A192F] text-slate-300 border-[#1E3A8A] hover:border-[#C9A227]/50"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Audit Trail Table */}
            <div className="overflow-x-auto border border-[#1E3A8A] rounded-xl bg-[#0A192F] max-h-[52vh]">
              <table className="w-full text-right border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[#1E3A8A] bg-[#112240] text-slate-300 text-[11px]">
                    <th className="p-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>الوقت والتاريخ</span>
                      </span>
                    </th>
                    <th className="p-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>نوع العملية</span>
                      </span>
                    </th>
                    <th className="p-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>الموظف المسؤول</span>
                      </span>
                    </th>
                    <th className="p-3 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>رقم المستند</span>
                      </span>
                    </th>
                    <th className="p-3 text-left whitespace-nowrap">المبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/50 text-xs">
                  {isLoadingDetails ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        <span className="inline-flex items-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-[#C9A227]" />
                          <span>جاري جلب أحدث 50 حركة للفرع...</span>
                        </span>
                      </td>
                    </tr>
                  ) : selectedBranchAuditTrail.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        لا توجد حركات مسجلة لهذا الفرع حالياً.
                      </td>
                    </tr>
                  ) : (
                    selectedBranchAuditTrail.map((item) => (
                      <tr key={item.id} className="hover:bg-[#1E3A8A]/20 transition-colors">
                        <td className="p-3 font-mono text-slate-300 text-[11px] whitespace-nowrap" dir="ltr">
                          {item.timestamp}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded text-[10px] font-bold border ${
                              item.type === "SALES"
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                : item.type === "PURCHASE"
                                ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                : "bg-sky-500/15 text-sky-300 border-sky-500/30"
                            }`}
                          >
                            {item.typeLabelAr}
                          </span>
                        </td>
                        <td className="p-3 text-slate-200">{item.employee}</td>
                        <td className="p-3 font-mono text-[#C9A227] whitespace-nowrap">{item.documentNo}</td>
                        <td className="p-3 text-left font-mono font-bold text-white whitespace-nowrap">
                          {formatMoney(item.amount, displayCurrency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedBranchForDetails(null)}
                className="px-5 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black cursor-pointer transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </WindowModal>
      )}
    </div>
  );
};

export default BranchesView;
