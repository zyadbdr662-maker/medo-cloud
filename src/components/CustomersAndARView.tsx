import React, { useState, useRef, useMemo, useEffect } from "react";
import { BackButton } from "./common/BackButton";
import {
  Users, Search, Plus, FileText, Phone, Mail, MapPin,
  AlertTriangle, ArrowUpRight, DollarSign,
  Briefcase, Contact, X, Printer, Send, MessageCircle, Upload, Download,
  FileUp, AlertCircle, CheckCircle2, MessageSquare, Clock, History,
  CalendarClock, StickyNote, Headphones, Filter, ChevronLeft, ChevronRight,
  Pencil, Cloud, ToggleLeft, ToggleRight, ChevronDown, ChevronUp, Trash2,
  Sparkles, ShieldAlert, FileCheck2, Award
} from "lucide-react";
import {
  Customer, Invoice, Voucher, CurrencyCode, Account, CurrencyInfo, InventoryItem
} from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { supabase } from "../lib/supabaseClient";
import { ARAdvancedAnalytics } from "./ARAdvancedAnalytics";
import { downloadCustomerTemplate, parseCustomerImportFile } from "../services/excelTemplateService";
import { sendViaTelegram, sendViaWhatsApp } from "../services/shareService";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../services/fuePointsService";
import { BalanceAttestationModal } from "./common/BalanceAttestationModal";
import { ClientCorrespondenceModal } from "./common/ClientCorrespondenceModal";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";
import { useActiveBranch } from "../hooks/useActiveBranch";
import { LoyaltyProgramsView } from "./LoyaltyProgramsView";
import { fetchCustomerLoyaltyBalances } from "../services/loyaltyPointsService";
import { CustomersReceivablesSuite } from "./ar-suite/CustomersReceivablesSuite";

type CustomerWithCredit = Customer & {
  creditHold?: boolean;
  credit_hold?: boolean;
};

interface CustomersAndARViewProps {
  customers: Customer[];
  invoices: Invoice[];
  vouchers: Voucher[];
  accounts: Account[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  inventoryItems: InventoryItem[];
  onAddCustomer: (customer: Customer | Customer[]) => void;
  onSaveInvoice: (invoice: Invoice) => void;
  onSaveVoucher?: (voucher: Voucher) => void;
  onUpdateErpState?: (newState: any) => void;
  onPrintDocument: (type: any, data: any) => void;
  onShareDocument: (data: any) => void;
  onOpenMohasibMigration?: () => void;
}

interface CommunicationLog {
  id: string;
  customerId: string;
  customerName: string;
  type: "CALL" | "WHATSAPP" | "EMAIL" | "MEETING" | "VISIT" | "NOTE";
  date: string;
  summary: string;
  nextFollowUp?: string;
  createdBy: string;
}

const parseCSVLine = (line: string): string[] => {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
};

const IMPORT_CHUNK_SIZE = 500;
const PARSE_CHUNK_SIZE = 200;
const TABLE_PAGE_SIZE = 50;

const normalizeArabicName = (name?: string): string => {
  if (!name) return "";
  return name
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[أإآ]/g, "ا")
    .toLowerCase();
};

const normalizePhoneForDup = (phone?: string): string => {
  if (!phone) return "";
  return phone.replace(/[\s\-\(\)\+\.]/g, "").trim();
};

const getCustomerCreatedTs = (c: Customer, fallbackIdx: number): number => {
  const raw = (c as any).createdAt || (c as any).created_at;
  if (raw) {
    const t = new Date(raw).getTime();
    if (!Number.isNaN(t)) return t;
  }
  const idMatch = String(c.id || "").match(/(\d{10,13})/);
  if (idMatch) return Number(idMatch[1]);
  return fallbackIdx;
};

export const CustomersAndARView: React.FC<CustomersAndARViewProps> = ({
  customers = [],
  invoices = [],
  vouchers = [],
  accounts = [],
  currencies = [],
  displayCurrency = 'YER_SANAA',
  inventoryItems = [],
  onAddCustomer,
  onSaveInvoice,
  onSaveVoucher,
  onUpdateErpState,
  onPrintDocument,
  onShareDocument,
  onOpenMohasibMigration
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const { activeBranchId, refreshTick } = useActiveBranch();
  // ملاحظة: إذا كان العملاء مشتركين مركزياً بين كل الفروع، اجعل ENABLE_CUSTOMER_BRANCH_FILTER = false لتعطيل فلترة العملاء حسب الفرع
  const ENABLE_CUSTOMER_BRANCH_FILTER = true;
  const [isCustomersBranchColumnMissing, setIsCustomersBranchColumnMissing] = useState(false);
  const [cloudBranchCustomers, setCloudBranchCustomers] = useState<Customer[]>([]);

  useEffect(() => {
    let mounted = true;
    const loadBranchCustomers = async () => {
      if (!ENABLE_CUSTOMER_BRANCH_FILTER || isCustomersBranchColumnMissing || !activeBranchId) {
        if (mounted) setCloudBranchCustomers([]);
        return;
      }
      const activeSlug = (
        (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
        TenantIsolationService.resolveActiveTenant() ||
        "medo-tech"
      )
        .trim()
        .toLowerCase();

      try {
        const { data, error } = await supabase
          .from("customers")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .eq("branch_id", activeBranchId)
          .order("created_at", { ascending: true });

        if (!mounted) return;
        if (error) {
          const errText = `${error.code || ""} ${error.message || ""}`;
          if (/42703|PGRST204|column|schema cache/i.test(errText)) {
            console.warn(
              "[CustomersAndARView] عمود branch_id غير موجود في جدول customers، تم تعطيل فلترة الفرع تلقائياً:",
              error.message
            );
            setIsCustomersBranchColumnMissing(true);
            setCloudBranchCustomers([]);
            return;
          }
          console.warn("[CustomersAndARView] تعذر جلب عملاء الفرع:", error.message);
          setCloudBranchCustomers([]);
          return;
        }

        const safeRows = Array.isArray(data) ? data : [];
        const mapped: Customer[] = safeRows.map((row: any) => ({
          id: row.id,
          code: row.code || "",
          nameAr: row.name_ar || row.name || "",
          nameEn: row.name_en || "",
          phone: row.phone || "",
          city: row.city || "",
          address: row.address || "",
          creditLimit: Number(row.credit_limit) || 0,
          openingBalance: Number(row.opening_balance) || 0,
          currentBalance: Number(row.current_balance ?? row.balance) || 0,
          glAccountId: row.gl_account_id || "",
          status: row.status || "ACTIVE",
          currency: row.currency || "YER_SANAA",
          branchId: row.branch_id || undefined,
          loyaltyPoints: Number(row.loyalty_points ?? 0) || 0,
        } as Customer & { loyaltyPoints?: number }));
        setCloudBranchCustomers(mapped);
      } catch (err) {
        console.warn("[CustomersAndARView] خطأ غير متوقع في جلب عملاء الفرع:", err);
        if (mounted) setCloudBranchCustomers([]);
      }
    };

    void loadBranchCustomers();
    return () => {
      mounted = false;
    };
  }, [activeBranchId, isCustomersBranchColumnMissing, refreshTick]);

  // 🟢 حماية البيانات ودمج عملاء الفرع بأمان
  const rawSafeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];
  const safeCustomers = useMemo(() => {
    if (!ENABLE_CUSTOMER_BRANCH_FILTER || isCustomersBranchColumnMissing || !activeBranchId) {
      return rawSafeCustomers;
    }
    const mergedMap = new Map<string, Customer>();
    rawSafeCustomers.forEach((c) => {
      const custBranch = (c as any)?.branchId || (c as any)?.branch_id;
      if (!custBranch || custBranch === activeBranchId) {
        mergedMap.set(c.id, c);
      }
    });
    (Array.isArray(cloudBranchCustomers) ? cloudBranchCustomers : []).forEach((c) => {
      if (c && c.id) {
        const existing = mergedMap.get(c.id);
        mergedMap.set(c.id, existing ? { ...existing, ...c } : c);
      }
    });
    return Array.from(mergedMap.values());
  }, [rawSafeCustomers, cloudBranchCustomers, activeBranchId, isCustomersBranchColumnMissing]);

  const safeInvoices = Array.isArray(invoices) ? invoices.filter(Boolean) : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers.filter(Boolean) : [];

  const [activeTab, setActiveTab] = useState<"DIRECTORY" | "STATEMENTS" | "CONTACTS" | "COMMUNICATIONS" | "AR_ANALYTICS" | "LOYALTY" | "AR_RECOVERY_SUITE">("DIRECTORY");
  const [loyaltyPointsMap, setLoyaltyPointsMap] = useState<Record<string, number>>({});

  useEffect(() => {
    let mounted = true;
    const loadPoints = async () => {
      const slug = (
        (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
        TenantIsolationService.resolveActiveTenant() ||
        "medo-tech"
      )
        .trim()
        .toLowerCase();
      const rows = await fetchCustomerLoyaltyBalances(slug, activeBranchId || null);
      if (!mounted) return;
      const nextMap: Record<string, number> = {};
      rows.forEach((r) => {
        nextMap[r.id] = r.loyalty_points;
      });
      setLoyaltyPointsMap(nextMap);
    };
    void loadPoints();
    const onUpdated = () => void loadPoints();
    window.addEventListener("medo:loyalty_points_updated", onUpdated);
    return () => {
      mounted = false;
      window.removeEventListener("medo:loyalty_points_updated", onUpdated);
    };
  }, [activeBranchId]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [attestationCustomer, setAttestationCustomer] = useState<Customer | null>(null);
  const [correspondenceCustomer, setCorrespondenceCustomer] = useState<Customer | null>(null);
  const [customer360Tab, setCustomer360Tab] = useState<"OVERVIEW" | "COMMUNICATION">("OVERVIEW");
  
  const [statementCustomerId, setStatementCustomerId] = useState<string>(safeCustomers[0]?.id || "");
  const [contactsCustomerId, setContactsCustomerId] = useState<string>(safeCustomers[0]?.id || "");
  const [isDetailedStatement, setIsDetailedStatement] = useState<boolean>(false);
  const [expandedStmtRowIds, setExpandedStmtRowIds] = useState<Record<string, boolean>>({});
  const [inlineToast, setInlineToast] = useState<{ type: "SUCCESS" | "ERROR"; text: string } | null>(null);
  const notifyToast = (type: "SUCCESS" | "ERROR", text: string) => {
    setInlineToast({ type, text });
    setTimeout(() => setInlineToast(null), 4500);
  };

  const [currentPage, setCurrentPage] = useState(1);

  // 🟢 حالة التحديد المتعدد + الحذف الآمن + تنظيف المكررين
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<Set<string>>(() => new Set());
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [duplicateStrategy, setDuplicateStrategy] = useState<"KEEP_FIRST" | "KEEP_LATEST" | "MANUAL">("KEEP_FIRST");
  const [duplicateSelectedIds, setDuplicateSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleteConfirmModal, setDeleteConfirmModal] = useState<{
    isOpen: boolean;
    targetIds: string[];
    targetNames: string[];
    blockedDetails: { id: string; name: string; reason: string }[];
    source: "SINGLE" | "BULK" | "DUPLICATES";
  } | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeletingCustomers, setIsDeletingCustomers] = useState(false);

  // Add Customer State
  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);
  const [newCustomerData, setNewCustomerData] = useState<Partial<CustomerWithCredit>>({
    nameAr: "", nameEn: "", phone: "", address: "", creditLimit: 0, creditHold: false, openingBalance: 0
  });

  // 🟢 حالة تعديل العميل وحالة الحفظ الصارم
  const [isEditCustomerModalOpen, setIsEditCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Partial<CustomerWithCredit> | null>(null);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const [customerModalError, setCustomerModalError] = useState<string | null>(null);

  // Import State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importedData, setImportedData] = useState<Customer[]>([]);
  const [importError, setImportError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importStage, setImportStage] = useState<"IDLE" | "PARSING" | "PREVIEW" | "EXECUTING">("IDLE");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Communication logs
  const [communicationLogs, setCommunicationLogs] = useState<CommunicationLog[]>([
    { id: "1", customerId: "C-001", customerName: "شركة الفا التجارية", type: "CALL", date: "2023-10-25", summary: "مناقشة أسعار البضاعة الجديدة", nextFollowUp: "2023-10-30", createdBy: "بدر عايض" },
    { id: "2", customerId: "C-002", customerName: "مؤسسة النور", type: "WHATSAPP", date: "2023-10-26", summary: "إرسال كشف الحساب الشهري", createdBy: "أحمد علي" },
  ]);
  
  const [isAddLogOpen, setIsAddLogOpen] = useState(false);
  const [logCustomerId, setLogCustomerId] = useState<string>("");
  const [newLog, setNewLog] = useState<Partial<CommunicationLog>>({
    type: "CALL",
    date: new Date().toISOString().split("T")[0],
    summary: "",
    nextFollowUp: "",
  });

  const [filterLogCustomer, setFilterLogCustomer] = useState<string>("ALL");
  const [filterLogType, setFilterLogType] = useState<string>("ALL");

  // 🟢 اسم الشركة
  let companyName = "مجموعة بن زياد التجارية";
  try {
    const tenantDetails = TenantIsolationService.getActiveTenantDetails();
    if (tenantDetails?.nameAr) companyName = tenantDetails.nameAr;
  } catch (e) {
    console.warn("Tenant Error:", e);
  }

  // 🟢 useMemo للأداء
  const filteredCustomers = useMemo(() => {
    if (!searchTerm.trim()) return safeCustomers;
    const term = searchTerm.trim().toLowerCase();
    return safeCustomers.filter((c) =>
      (c?.nameAr || "").toLowerCase().includes(term) ||
      (c?.id || "").toLowerCase().includes(term) ||
      (c?.phone && c.phone.includes(term))
    );
  }, [safeCustomers, searchTerm]);

  const totalCustomers = safeCustomers.length;
  const totalAR = useMemo(() => safeCustomers.reduce((sum, c) => sum + (c?.currentBalance || 0), 0), [safeCustomers]);

  const customerMapById = useMemo(() => {
    const map = new Map<string, Customer>();
    safeCustomers.forEach((c) => {
      if (c?.id) map.set(c.id, c);
    });
    return map;
  }, [safeCustomers]);

  // حساب أعمار الديون وأيام التأخير لكل عميل بكفاءة O(N)
  const agingByCustomer = useMemo(() => {
    const map = new Map<string, { maxDaysOverdue: number; overdueAmount: number; currentAmount: number }>();
    const nowMs = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;

    safeInvoices.forEach((inv) => {
      if (!inv?.customerId || inv.type !== "SALES") return;
      const total = Number(inv.totalAmount ?? inv.grandTotal ?? 0);
      const paid = Number(inv.paidAmount ?? 0);
      const unpaid = typeof inv.remainingAmount === "number" ? inv.remainingAmount : Math.max(0, total - paid);
      if (unpaid <= 0) return;

      const cust = customerMapById.get(inv.customerId);
      const termDays = Number((cust as any)?.paymentTermsDays ?? (cust as any)?.payment_terms_days ?? 30);
      let dueMs = NaN;
      if ((inv as any).dueDate) {
        dueMs = new Date((inv as any).dueDate).getTime();
      } else if (inv.date) {
        const invMs = new Date(inv.date).getTime();
        if (!Number.isNaN(invMs)) dueMs = invMs + termDays * DAY_MS;
      }

      const daysOverdue = Number.isNaN(dueMs) ? 0 : Math.max(0, Math.floor((nowMs - dueMs) / DAY_MS));
      const existing = map.get(inv.customerId) || { maxDaysOverdue: 0, overdueAmount: 0, currentAmount: 0 };

      if (daysOverdue > 0) {
        existing.overdueAmount += unpaid;
        if (daysOverdue > existing.maxDaysOverdue) existing.maxDaysOverdue = daysOverdue;
      } else {
        existing.currentAmount += unpaid;
      }
      map.set(inv.customerId, existing);
    });

    return map;
  }, [safeInvoices, customerMapById]);

  const overdueAR = useMemo(() => {
    let sum = 0;
    agingByCustomer.forEach((entry) => {
      sum += entry.overdueAmount;
    });
    return sum;
  }, [agingByCustomer]);

  const totalPages = Math.ceil(filteredCustomers.length / TABLE_PAGE_SIZE) || 1;
  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * TABLE_PAGE_SIZE;
    return filteredCustomers.slice(start, start + TABLE_PAGE_SIZE);
  }, [filteredCustomers, currentPage]);

  React.useEffect(() => { setCurrentPage(1); }, [searchTerm]);

  // 🟢 فهرسة الفواتير والسندات للتحقق الفوري قبل الحذف + كشف المكررين
  const invoiceCustomerIds = useMemo(() => {
    const set = new Set<string>();
    safeInvoices.forEach((inv) => { if (inv?.customerId) set.add(inv.customerId); });
    return set;
  }, [safeInvoices]);

  const voucherCustomerIds = useMemo(() => {
    const set = new Set<string>();
    safeVouchers.forEach((v) => { if (v?.customerId) set.add(v.customerId); });
    return set;
  }, [safeVouchers]);

  const getCustomerDeleteBlockReason = React.useCallback((customer: Customer): string | null => {
    const reasons: string[] = [];
    const bal = Number(customer.currentBalance || 0);
    if (bal > 0 || Math.abs(bal) > 0) {
      reasons.push(`له رصيد (${formatMoney(bal, displayCurrency)})`);
    }
    if (invoiceCustomerIds.has(customer.id)) {
      reasons.push("مرتبط بفواتير");
    }
    if (voucherCustomerIds.has(customer.id)) {
      reasons.push("مرتبط بسندات");
    }
    return reasons.length > 0 ? reasons.join(" • ") : null;
  }, [invoiceCustomerIds, voucherCustomerIds, displayCurrency]);

  const duplicateAnalysis = useMemo(() => {
    const n = safeCustomers.length;
    if (n < 2) return { groups: [], totalExtraDuplicates: 0, protectedCount: 0 };

    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (i: number): number => {
      while (parent[i] !== i) {
        parent[i] = parent[parent[i]];
        i = parent[i];
      }
      return i;
    };
    const union = (a: number, b: number) => {
      const ra = find(a);
      const rb = find(b);
      if (ra !== rb) parent[rb] = ra;
    };

    const byName = new Map<string, number>();
    const byPhone = new Map<string, number>();

    safeCustomers.forEach((c, idx) => {
      const nName = normalizeArabicName(c.nameAr);
      if (nName) {
        const prev = byName.get(nName);
        if (prev !== undefined) union(prev, idx);
        else byName.set(nName, idx);
      }
      const nPhone = normalizePhoneForDup(c.phone);
      if (nPhone.length >= 5) {
        const prevP = byPhone.get(nPhone);
        if (prevP !== undefined) union(prevP, idx);
        else byPhone.set(nPhone, idx);
      }
    });

    const clusters = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const root = find(i);
      const arr = clusters.get(root);
      if (arr) arr.push(i);
      else clusters.set(root, [i]);
    }

    let totalExtraDuplicates = 0;
    let protectedCount = 0;

    const groups = Array.from(clusters.values())
      .filter((indices) => indices.length > 1)
      .map((indices) => {
        const items = indices
          .map((idx) => {
            const customer = safeCustomers[idx];
            const blockReason = getCustomerDeleteBlockReason(customer);
            return {
              customer,
              blockReason,
              isProtected: blockReason !== null,
              sortTs: getCustomerCreatedTs(customer, idx),
            };
          })
          .sort((a, b) => a.sortTs - b.sortTs);

        totalExtraDuplicates += items.length - 1;
        protectedCount += items.filter((it) => it.isProtected).length;

        const firstName = items[0]?.customer?.nameAr || "عميل مكرر";
        const phoneSet = new Set(items.map((it) => normalizePhoneForDup(it.customer.phone)).filter((p) => p.length >= 5));
        const nameSet = new Set(items.map((it) => normalizeArabicName(it.customer.nameAr)).filter(Boolean));
        const matchLabel = nameSet.size === 1 && phoneSet.size <= 1
          ? "تطابق الاسم"
          : phoneSet.size === 1 && nameSet.size > 1
          ? "تطابق الهاتف"
          : "تطابق الاسم / الهاتف";

        return {
          key: items.map((it) => it.customer.id).join("|"),
          title: firstName,
          matchLabel,
          count: items.length,
          items,
        };
      })
      .sort((a, b) => b.count - a.count);

    return { groups, totalExtraDuplicates, protectedCount };
  }, [safeCustomers, getCustomerDeleteBlockReason]);

  const computeDuplicateSelection = React.useCallback((strategy: "KEEP_FIRST" | "KEEP_LATEST") => {
    const next = new Set<string>();
    duplicateAnalysis.groups.forEach((group) => {
      const keepIndex = strategy === "KEEP_FIRST" ? 0 : group.items.length - 1;
      group.items.forEach((item, idx) => {
        if (idx !== keepIndex && !item.isProtected) {
          next.add(item.customer.id);
        }
      });
    });
    return next;
  }, [duplicateAnalysis.groups]);

  React.useEffect(() => {
    if (!isDuplicateModalOpen) return;
    if (duplicateStrategy === "KEEP_FIRST" || duplicateStrategy === "KEEP_LATEST") {
      setDuplicateSelectedIds(computeDuplicateSelection(duplicateStrategy));
    }
  }, [isDuplicateModalOpen, duplicateStrategy, computeDuplicateSelection]);

  const getCustomerStatement = (customerId: string) => {
    const custInvoices = safeInvoices.filter(i => i?.customerId === customerId && (i?.type === "SALES" || i?.type === "SALES_RETURN")).map(i => ({
      id: i.id, date: i.date || "", type: i.type === "SALES_RETURN" ? "مرتجع مبيعات" : "فاتورة مبيعات", ref: i.invoiceNumber, debit: i.type === "SALES" ? (i.totalAmount || 0) : 0, credit: i.type === "SALES_RETURN" ? (i.totalAmount || 0) : 0, items: Array.isArray(i.items) ? i.items : []
    }));
    const custVouchers = safeVouchers.filter(v => v?.customerId === customerId && v?.type === "RECEIPT").map(v => ({
      id: v.id, date: v.date || "", type: "سند قبض", ref: v.voucherNumber, debit: 0, credit: v.amount || 0, items: []
    }));
    const allTrans = [...custInvoices, ...custVouchers].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let runningBalance = 0;
    return allTrans.map(t => { runningBalance += (t.debit - t.credit); return { ...t, balance: runningBalance }; });
  };

  const statementData = statementCustomerId ? getCustomerStatement(statementCustomerId) : [];
  const currentStatementCustomer = safeCustomers.find(c => c?.id === statementCustomerId);

  const getShareText = (customer: Customer) => {
    return `📄 *كشف حساب العميل*\n🏢 الشركة: ${companyName}\n👤 العميل: ${customer.nameAr || "عميل"}\n📅 التاريخ: ${new Date().toLocaleDateString("ar-SA")}\n\n💰 *الرصيد الحالي المستحق:* ${(customer.currentBalance || 0).toLocaleString()} ${displayCurrency === 'YER_SANAA' ? 'ريال يمني' : displayCurrency}\n\nنرجو التكرم بمراجعة حسابكم وسداد المبلغ المستحق.\n\n🔗 تم التوليد من نظام MeDo ERP`;
  };

  const handleShareWhatsApp = (customer: Customer) => {
    const phone = customer.phone?.replace(/[^0-9]/g, "");
    if (!phone) { notifyToast("ERROR", "لا يوجد رقم هاتف مسجل لهذا العميل"); return; }
    sendViaWhatsApp(phone, getShareText(customer));
  };
  const handleShareTelegram = (customer: Customer) => {
    sendViaTelegram(getShareText(customer));
  };
  const handleShareSMS = (customer: Customer) => {
    const phone = customer.phone?.replace(/[^0-9]/g, "");
    if (!phone) { notifyToast("ERROR", "لا يوجد رقم هاتف مسجل لهذا العميل"); return; }
    window.location.href = `sms:${phone}?body=${encodeURIComponent(getShareText(customer))}`;
  };
  const handleShareEmail = (customer: Customer) => {
    window.location.href = `mailto:?subject=${encodeURIComponent(`كشف حساب - ${customer.nameAr}`)}&body=${encodeURIComponent(getShareText(customer))}`;
  };

  // 🟢 ميزة اختيار رقم الهاتف من جهات الاتصال
  const handlePickContact = async (target: "add" | "edit") => {
    if (!('contacts' in navigator && 'ContactsManager' in window)) {
      notifyToast("ERROR", "متصفحك لا يدعم هذه الميزة. يرجى إدخال الرقم يدوياً.");
      return;
    }
    try {
      const props = ['name', 'tel'];
      const opts = { multiple: false };
      const contacts = await (navigator as any).contacts.select(props, opts);
      if (contacts && contacts.length > 0) {
        const contact = contacts[0];
        const phone = contact.tel && contact.tel.length > 0 ? contact.tel[0] : '';
        const name = contact.name && contact.name.length > 0 ? contact.name[0] : '';
        
        if (phone) {
          if (target === "add") {
            setNewCustomerData(prev => ({ ...prev, phone: phone.replace(/\s+/g, ''), nameAr: prev.nameAr || name }));
          } else {
            setEditingCustomer(prev => prev ? ({ ...prev, phone: phone.replace(/\s+/g, ''), nameAr: prev.nameAr || name }) : null);
          }
        }
      }
    } catch (err) {
      console.log("Contact picker error:", err);
    }
  };

  const handleDownloadTemplate = () => {
    downloadCustomerTemplate("xlsx");
    notifyToast("SUCCESS", "✅ تم تحميل قالب استيراد العملاء (Excel) بنجاح.");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    setImportError(null);
    setIsParsing(true);
    setImportProgress(25);
    setImportStage("PARSING");

    try {
      const { customers: parsedCustomers, errors } = await parseCustomerImportFile(file, displayCurrency);
      setImportProgress(100);

      if (parsedCustomers.length === 0) {
        setImportError(errors[0] || "لم يتم العثور على بيانات صالحة.");
        setImportStage("IDLE");
      } else {
        if (errors.length > 0) {
          setImportError(`تم تخطي ${errors.length} صف غير مكتمل (أول ملاحظة: ${errors[0]})`);
        }
        setImportedData(parsedCustomers);
        setImportStage("PREVIEW");
      }
    } catch (err) {
      setImportError("حدث خطأ أثناء قراءة الملف. تأكد من أنه ملف Excel (.xlsx) أو CSV صالح.");
      setImportStage("IDLE");
    } finally {
      setIsParsing(false);
      setImportProgress(0);
    }
  };

  const UUID_REGEX_LOCAL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const isMissingCustomerColumnErr = (error: any): boolean => {
    if (!error) return false;
    const code = String(error.code || "");
    const msg = String(error.message || "").toLowerCase();
    return code === "42703" || code === "PGRST204" || msg.includes("column") || msg.includes("schema cache");
  };

  const buildSafeCustomerPayloads = (
    customer: CustomerWithCredit,
    tenantSlug: string,
    includeId: boolean
  ) => {
    const cleanSlug = String(tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
    const hasUuid = UUID_REGEX_LOCAL.test(String(customer.id || "").trim());
    const logicalCode = customer.code || (!hasUuid ? customer.id : "");
    const resolvedName = String(customer.nameAr || (customer as any).name || "").trim() || "عميل جديد";
    const openingBal = Number(customer.openingBalance) || 0;
    const bal = Number(customer.currentBalance ?? (customer as any).balance ?? openingBal) || 0;

    const minimalPayload: Record<string, any> = {
      ...(includeId && hasUuid ? { id: customer.id } : {}),
      tenant_slug: cleanSlug,
      name: resolvedName,
      phone: customer.phone || "",
      address: customer.address || "",
      opening_balance: openingBal,
      balance: bal,
    };

    const fullPayload: Record<string, any> = {
      ...minimalPayload,
      code: logicalCode,
      name_ar: resolvedName,
      name_en: customer.nameEn || "",
      city: (customer as any).city || "",
      credit_limit: Number(customer.creditLimit) || 0,
      status: customer.status || "ACTIVE",
      currency: customer.currency || "YER_SANAA",
      updated_at: new Date().toISOString(),
    };

    return { cleanSlug, hasUuid, logicalCode, minimalPayload, fullPayload };
  };

  const saveCustomerRecord = async (
    customer: CustomerWithCredit,
    tenantSlug: string
  ): Promise<{ ok: boolean; error: string | null }> => {
    const { cleanSlug, hasUuid, logicalCode, minimalPayload, fullPayload } =
      buildSafeCustomerPayloads(customer, tenantSlug, true);

    try {
      if (hasUuid) {
        let { error } = await supabase
          .from("customers")
          .upsert(fullPayload, { onConflict: "id" });

        if (error && isMissingCustomerColumnErr(error)) {
          const retry = await supabase
            .from("customers")
            .upsert(minimalPayload, { onConflict: "id" });
          error = retry.error;
        }

        if (error) {
          return { ok: false, error: error.message || "فشل حفظ العميل في قاعدة البيانات" };
        }
        return { ok: true, error: null };
      }

      const { data: existing, error: lookupErr } = logicalCode
        ? await supabase
            .from("customers")
            .select("id")
            .eq("tenant_slug", cleanSlug)
            .eq("code", logicalCode)
            .maybeSingle()
        : { data: null, error: null };

      if (lookupErr) {
        return { ok: false, error: lookupErr.message || "تعذر التحقق من سجل العميل" };
      }

      let error: any = null;
      if (existing?.id) {
        const res = await supabase
          .from("customers")
          .update(fullPayload)
          .eq("id", existing.id)
          .eq("tenant_slug", cleanSlug);
        error = res.error;
        if (error && isMissingCustomerColumnErr(error)) {
          const retry = await supabase
            .from("customers")
            .update(minimalPayload)
            .eq("id", existing.id)
            .eq("tenant_slug", cleanSlug);
          error = retry.error;
        }
      } else {
        const res = await supabase.from("customers").insert([fullPayload]);
        error = res.error;
        if (error && isMissingCustomerColumnErr(error)) {
          const retry = await supabase.from("customers").insert([minimalPayload]);
          error = retry.error;
        }
      }

      if (error) {
        return { ok: false, error: error.message || "فشل حفظ العميل في قاعدة البيانات" };
      }
      return { ok: true, error: null };
    } catch (err: any) {
      return { ok: false, error: err?.message || "خطأ غير متوقع أثناء حفظ العميل" };
    }
  };

  const bulkSaveCustomerRecords = async (
    batch: CustomerWithCredit[],
    tenantSlug: string
  ): Promise<{ ok: boolean; error: string | null }> => {
    const cleanSlug = String(tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
    try {
      const uuidRows = batch.filter((c) => UUID_REGEX_LOCAL.test(String(c.id || "").trim()));
      const legacyRows = batch.filter((c) => !UUID_REGEX_LOCAL.test(String(c.id || "").trim()));

      if (uuidRows.length > 0) {
        const built = uuidRows.map((c) => buildSafeCustomerPayloads(c, cleanSlug, true));
        let { error } = await supabase
          .from("customers")
          .upsert(built.map((b) => b.fullPayload), { onConflict: "id" });

        if (error && isMissingCustomerColumnErr(error)) {
          const retry = await supabase
            .from("customers")
            .upsert(built.map((b) => b.minimalPayload), { onConflict: "id" });
          error = retry.error;
        }

        if (error) {
          return { ok: false, error: error.message || "فشل حفظ دفعة العملاء" };
        }
      }

      if (legacyRows.length > 0) {
        const built = legacyRows.map((c) => buildSafeCustomerPayloads(c, cleanSlug, false));
        let { error } = await supabase
          .from("customers")
          .insert(built.map((b) => b.fullPayload));

        if (error && isMissingCustomerColumnErr(error)) {
          const retry = await supabase
            .from("customers")
            .insert(built.map((b) => b.minimalPayload));
          error = retry.error;
        }

        if (error) {
          return { ok: false, error: error.message || "فشل استيراد العملاء" };
        }
      }

      return { ok: true, error: null };
    } catch (err: any) {
      return { ok: false, error: err?.message || "خطأ غير متوقع أثناء حفظ العملاء" };
    }
  };

  const handleExecuteImport = async () => {
    if (importedData.length === 0) return;
    setIsProcessing(true);
    setImportStage("EXECUTING");
    setImportProgress(0);
    setImportError(null);

    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.resolveActiveTenant() ||
      "medo-tech";

    try {
      const total = importedData.length;
      const totalBatches = Math.ceil(total / IMPORT_CHUNK_SIZE);

      for (let i = 0; i < totalBatches; i++) {
        const batch = importedData.slice(i * IMPORT_CHUNK_SIZE, (i + 1) * IMPORT_CHUNK_SIZE);
        const cloudRes = await bulkSaveCustomerRecords(batch as CustomerWithCredit[], activeSlug);
        if (!cloudRes.ok) {
          console.error("خطأ الحفظ (استيراد العملاء):", cloudRes.error);
          const msg = `فشل الحفظ في الدفعة ${i + 1}: ${cloudRes.error || "تعذر حفظ العملاء"}`;
          setImportError(msg);
          notifyToast("ERROR", msg);
          return;
        }
        onAddCustomer(batch);
        const progress = Math.round(((i + 1) / totalBatches) * 100);
        setImportProgress(progress);
        await new Promise(r => setTimeout(r, 100));
      }

      notifyToast("SUCCESS", `✅ تم استيراد وحفظ ${total.toLocaleString()} عميل في السحابة بنجاح (${totalBatches} دفعة)!`);
      setIsImportModalOpen(false);
      setImportedData([]);
      setImportStage("IDLE");
      setCurrentPage(1);
    } catch (err: any) {
      console.error("خطأ الحفظ (استيراد العملاء):", err);
      const msg = `فشل الحفظ: ${err?.message || "حدث خطأ أثناء الاستيراد"}`;
      setImportError(msg);
      notifyToast("ERROR", msg);
    } finally {
      setIsProcessing(false);
      setImportProgress(0);
    }
  };

  const handleResetImport = () => {
    setImportedData([]);
    setImportStage("IDLE");
    setImportError(null);
    setImportProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSaveNewCustomer = async () => {
    setCustomerModalError(null);
    if (!newCustomerData.nameAr?.trim()) {
      const msg = "يرجى إدخال اسم العميل";
      setCustomerModalError(msg);
      notifyToast("ERROR", msg);
      return;
    }

    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.resolveActiveTenant() ||
      "medo-tech";

    setIsSavingCustomer(true);
    try {
      const canDeduct = await deductPoints(activeSlug, FUE_POINTS_COST.ADD_CUSTOMER, "إضافة عميل");
      if (!canDeduct) {
        setCustomerModalError(INSUFFICIENT_POINTS_MESSAGE);
        notifyToast("ERROR", INSUFFICIENT_POINTS_MESSAGE);
        return;
      }

      const newUuid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              const v = c === "x" ? r : (r & 0x3) | 0x8;
              return v.toString(16);
            });

      const createdCustomer: CustomerWithCredit = {
        id: newUuid,
        code: `CUST-${Date.now().toString().slice(-6)}`,
        nameAr: newCustomerData.nameAr.trim(),
        nameEn: (newCustomerData.nameEn || "").trim(),
        phone: (newCustomerData.phone || "").trim(),
        address: (newCustomerData.address || "").trim(),
        creditLimit: Number(newCustomerData.creditLimit) || 0,
        creditHold: Boolean(newCustomerData.creditHold),
        openingBalance: Number(newCustomerData.openingBalance) || 0,
        currentBalance: Number(newCustomerData.openingBalance) || 0,
        status: "ACTIVE",
        currency: displayCurrency,
        ...(activeBranchId ? { branchId: activeBranchId } : {}),
      } as CustomerWithCredit;

      const cloudRes = await saveCustomerRecord(createdCustomer, activeSlug);
      if (!cloudRes.ok) {
        console.error("خطأ الحفظ (handleSaveNewCustomer):", cloudRes.error);
        const msg = `فشل الحفظ: ${cloudRes.error || "تعذر حفظ العميل في قاعدة البيانات"}`;
        setCustomerModalError(msg);
        notifyToast("ERROR", msg);
        return;
      }

      if (activeBranchId && !isCustomersBranchColumnMissing) {
        try {
          const { error: branchUpdErr } = await supabase
            .from("customers")
            .update({ branch_id: activeBranchId })
            .eq("id", createdCustomer.id)
            .eq("tenant_slug", activeSlug);
          if (branchUpdErr && /42703|PGRST204|column|schema cache/i.test(String(branchUpdErr.code || branchUpdErr.message || ""))) {
            setIsCustomersBranchColumnMissing(true);
            console.warn("[CustomersAndARView] branch_id column not found on customers insert:", branchUpdErr.message);
          }
        } catch {}
      }

      onAddCustomer(createdCustomer);
      notifyToast("SUCCESS", `✅ تم حفظ العميل "${createdCustomer.nameAr}" في السحابة بنجاح.`);
      setIsAddCustomerModalOpen(false);
      setCustomerModalError(null);
      setNewCustomerData({ nameAr: "", nameEn: "", phone: "", address: "", creditLimit: 0, creditHold: false, openingBalance: 0 });
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (handleSaveNewCustomer):", err);
      const msg = `فشل الحفظ: ${err?.message || "خطأ غير متوقع"}`;
      setCustomerModalError(msg);
      notifyToast("ERROR", msg);
    } finally {
      setIsSavingCustomer(false);
    }
  };

  // 🟢 فتح نافذة تعديل العميل
  const handleOpenEditCustomer = (customer: Customer) => {
    const withCredit = customer as CustomerWithCredit;
    setCustomerModalError(null);
    setEditingCustomer({
      ...withCredit,
      creditHold: Boolean(withCredit.creditHold ?? withCredit.credit_hold),
    });
    setIsEditCustomerModalOpen(true);
  };

  // 🟢 حفظ تعديلات العميل
  const handleSaveEditCustomer = async () => {
    setCustomerModalError(null);
    if (!editingCustomer || !editingCustomer.nameAr?.trim()) {
      const msg = "يرجى إدخال اسم العميل";
      setCustomerModalError(msg);
      notifyToast("ERROR", msg);
      return;
    }
    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.resolveActiveTenant() ||
      "medo-tech";

    const normalizedCustomer: CustomerWithCredit = {
      ...(editingCustomer as CustomerWithCredit),
      nameAr: editingCustomer.nameAr.trim(),
      creditLimit: Number(editingCustomer.creditLimit) || 0,
      creditHold: Boolean(editingCustomer.creditHold ?? editingCustomer.credit_hold),
      ...(activeBranchId ? { branchId: activeBranchId } : {}),
    };

    setIsSavingCustomer(true);
    try {
      const cloudRes = await saveCustomerRecord(normalizedCustomer, activeSlug);
      if (!cloudRes.ok) {
        console.error("خطأ الحفظ (handleSaveEditCustomer):", cloudRes.error);
        const msg = `فشل الحفظ: ${cloudRes.error || "تعذر تحديث بيانات العميل في السحابة"}`;
        setCustomerModalError(msg);
        notifyToast("ERROR", msg);
        return;
      }

      if (activeBranchId && !isCustomersBranchColumnMissing) {
        try {
          const { error: branchUpdErr } = await supabase
            .from("customers")
            .update({ branch_id: activeBranchId })
            .eq("id", normalizedCustomer.id)
            .eq("tenant_slug", activeSlug);
          if (branchUpdErr && /42703|PGRST204|column|schema cache/i.test(String(branchUpdErr.code || branchUpdErr.message || ""))) {
            setIsCustomersBranchColumnMissing(true);
            console.warn("[CustomersAndARView] branch_id column not found on customers edit:", branchUpdErr.message);
          }
        } catch {}
      }

      if (onUpdateErpState) {
        onUpdateErpState((prev: any) => {
          const updatedCustomers = (prev.customers || []).map((c: Customer) =>
            c.id === normalizedCustomer.id ? { ...c, ...normalizedCustomer } : c
          );
          return { customers: updatedCustomers };
        });
      } else if (onAddCustomer) {
        onAddCustomer(normalizedCustomer);
      }
      notifyToast("SUCCESS", `✅ تم تحديث وحفظ بيانات "${normalizedCustomer.nameAr}" في السحابة بنجاح.`);
      setIsEditCustomerModalOpen(false);
      setEditingCustomer(null);
      setCustomerModalError(null);
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (handleSaveEditCustomer):", err);
      const msg = `فشل الحفظ: ${err?.message || "خطأ غير متوقع"}`;
      setCustomerModalError(msg);
      notifyToast("ERROR", msg);
    } finally {
      setIsSavingCustomer(false);
    }
  };

  // 🟢 الحذف الآمن (فردي / متعدد / تنظيف المكررين)
  const requestSafeDelete = (ids: string[], source: "SINGLE" | "BULK" | "DUPLICATES") => {
    const uniqueIds = Array.from(new Set(ids));
    if (uniqueIds.length === 0) {
      notifyToast("ERROR", "لم يتم تحديد أي عميل للحذف.");
      return;
    }

    const customerMap = new Map(safeCustomers.map((c) => [c.id, c]));
    const targetIds: string[] = [];
    const targetNames: string[] = [];
    const blockedDetails: { id: string; name: string; reason: string }[] = [];

    uniqueIds.forEach((id) => {
      const cust = customerMap.get(id);
      if (!cust) return;
      const reason = getCustomerDeleteBlockReason(cust);
      if (reason) {
        blockedDetails.push({ id: cust.id, name: cust.nameAr || cust.id, reason });
      } else {
        targetIds.push(cust.id);
        targetNames.push(cust.nameAr || cust.id);
      }
    });

    if (targetIds.length === 0) {
      const firstBlocked = blockedDetails[0];
      notifyToast(
        "ERROR",
        blockedDetails.length === 1
          ? `تم رفض حذف (${firstBlocked.name}): ${firstBlocked.reason}`
          : `تم رفض حذف جميع المحددين (${blockedDetails.length} عملاء) لوجود رصيد أو فواتير/سندات مرتبطة.`
      );
      return;
    }

    setDeleteConfirmText("");
    setDeleteConfirmModal({
      isOpen: true,
      targetIds,
      targetNames,
      blockedDetails,
      source,
    });
  };

  const handleDeleteCustomer = (customer: Customer) => {
    requestSafeDelete([customer.id], "SINGLE");
  };

  const handleExecuteSafeDelete = async () => {
    if (!deleteConfirmModal || deleteConfirmText.trim() !== "DELETE" || isDeletingCustomers) return;
    setIsDeletingCustomers(true);
    const idsToDelete = deleteConfirmModal.targetIds;
    const idSet = new Set(idsToDelete);

    try {
      if (onUpdateErpState) {
        onUpdateErpState((prev: any) => ({
          customers: (prev.customers || []).filter((c: Customer) => !idSet.has(c.id)),
        }));
      }

      const activeSlug =
        TenantIsolationService.resolveActiveTenant?.() ||
        TenantIsolationService.getActiveTenant?.() ||
        localStorage.getItem("medo_active_tenant_slug") ||
        "al-slam-con";

      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const uuidIdsToDelete = idsToDelete.filter((id) => UUID_REGEX.test(id));
      const legacyCodesToDelete = idsToDelete.filter((id) => !UUID_REGEX.test(id));

      const DELETE_CHUNK_SIZE = 200;
      let supabaseErrorMsg: string | null = null;
      for (let i = 0; i < uuidIdsToDelete.length; i += DELETE_CHUNK_SIZE) {
        const chunk = uuidIdsToDelete.slice(i, i + DELETE_CHUNK_SIZE);
        const { error } = await supabase
          .from("customers")
          .delete()
          .in("id", chunk)
          .eq("tenant_slug", activeSlug);
        if (error) {
          supabaseErrorMsg = error.message;
          console.warn("[CustomersAndARView] Supabase customers delete error:", error);
        }
      }
      for (let i = 0; i < legacyCodesToDelete.length; i += DELETE_CHUNK_SIZE) {
        const chunk = legacyCodesToDelete.slice(i, i + DELETE_CHUNK_SIZE);
        const { error } = await supabase
          .from("customers")
          .delete()
          .in("code", chunk)
          .eq("tenant_slug", activeSlug);
        if (error) {
          supabaseErrorMsg = error.message;
          console.warn("[CustomersAndARView] Supabase legacy customers delete error:", error);
        }
      }

      setSelectedCustomerIds((prev) => {
        const next = new Set(prev);
        idsToDelete.forEach((id) => next.delete(id));
        return next;
      });
      setDuplicateSelectedIds((prev) => {
        const next = new Set(prev);
        idsToDelete.forEach((id) => next.delete(id));
        return next;
      });

      const deletedCount = idsToDelete.length;
      const source = deleteConfirmModal.source;
      setDeleteConfirmModal(null);
      setDeleteConfirmText("");
      if (source === "DUPLICATES") {
        setIsDuplicateModalOpen(false);
      }

      notifyToast(
        "SUCCESS",
        supabaseErrorMsg
          ? `تم حذف ${deletedCount} عميل من النظام (تنبيه مزامنة سحابية: ${supabaseErrorMsg}).`
          : `✅ تم حذف ${deletedCount} عميل بأمان من النظام وقاعدة البيانات السحابية.`
      );
    } catch (err: any) {
      notifyToast("ERROR", `تعذر إكمال الحذف: ${err?.message || "خطأ غير متوقع"}`);
    } finally {
      setIsDeletingCustomers(false);
    }
  };

  const toggleSelectCustomer = (id: string) => {
    setSelectedCustomerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pageCustomerIds = useMemo(() => paginatedCustomers.map((c) => c.id), [paginatedCustomers]);
  const isAllPageSelected = pageCustomerIds.length > 0 && pageCustomerIds.every((id) => selectedCustomerIds.has(id));

  const toggleSelectAllPage = () => {
    setSelectedCustomerIds((prev) => {
      const next = new Set(prev);
      if (isAllPageSelected) {
        pageCustomerIds.forEach((id) => next.delete(id));
      } else {
        pageCustomerIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleAddCommunicationLog = () => {
    if (!newLog.summary || (!selectedCustomer && !logCustomerId)) { notifyToast("ERROR", "يرجى اختيار العميل وكتابة ملخص للتواصل."); return; }
    const targetCustomerId = selectedCustomer ? selectedCustomer.id : logCustomerId;
    const targetCustomerName = selectedCustomer ? (selectedCustomer.nameAr || "عميل") : safeCustomers.find(c => c?.id === logCustomerId)?.nameAr || "غير معروف";

    const logEntry: CommunicationLog = {
      id: `log-${Date.now()}`,
      customerId: targetCustomerId,
      customerName: targetCustomerName,
      type: newLog.type as any,
      date: newLog.date || new Date().toISOString().split("T")[0],
      summary: newLog.summary || "",
      nextFollowUp: newLog.nextFollowUp,
      createdBy: "بدر عايض محمد",
    };
    setCommunicationLogs(prev => [logEntry, ...prev]);
    setNewLog({ type: "CALL", date: new Date().toISOString().split("T")[0], summary: "", nextFollowUp: "" });
    setIsAddLogOpen(false);
  };

  const getLogTypeInfo = (type: string) => {
    switch(type) {
      case "CALL": return { label: "مكالمة هاتفية", icon: <Phone className="w-4 h-4" />, color: "text-blue-400 bg-blue-500/10" };
      case "WHATSAPP": return { label: "رسالة واتساب", icon: <MessageCircle className="w-4 h-4" />, color: "text-emerald-400 bg-emerald-500/10" };
      case "EMAIL": return { label: "بريد إلكتروني", icon: <Mail className="w-4 h-4" />, color: "text-rose-400 bg-rose-500/10" };
      case "MEETING": return { label: "اجتماع", icon: <Users className="w-4 h-4" />, color: "text-purple-400 bg-purple-500/10" };
      case "VISIT": return { label: "زيارة ميدانية", icon: <MapPin className="w-4 h-4" />, color: "text-amber-400 bg-amber-500/10" };
      case "NOTE": return { label: "ملاحظة", icon: <StickyNote className="w-4 h-4" />, color: "text-slate-400 bg-slate-500/10" };
      default: return { label: "غير محدد", icon: <Headphones className="w-4 h-4" />, color: "text-slate-400 bg-slate-500/10" };
    }
  };

  const getCustomerLogs = (customerId: string) => communicationLogs.filter(l => l.customerId === customerId);

  const filteredLogs = communicationLogs.filter(log => {
    const matchCustomer = filterLogCustomer === "ALL" || log.customerId === filterLogCustomer;
    const matchType = filterLogType === "ALL" || log.type === filterLogType;
    return matchCustomer && matchType;
  });

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات العملاء...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("CUSTOMERS_AR")) {
    return (
      <Unauthorized
        moduleKey="CUSTOMERS_AR"
        moduleName="العملاء والمدينون"
      />
    );
  }

  return (
    <div 
      className="w-full min-h-screen text-slate-100 p-4 md:p-6 space-y-6 animate-in fade-in duration-300 bg-[#0A192F]" 
      dir="rtl"
    >
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] flex items-center justify-center text-[#C9A227] border border-[#1E3A8A]/50">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">إدارة العملاء والذمم المدينة (AR)</h1>
            <p className="text-xs text-slate-200 mt-1">دليل العملاء، الفواتير، الكشوفات، وجهات الاتصال</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <button
            onClick={() => {
              setDuplicateStrategy("KEEP_FIRST");
              setIsDuplicateModalOpen(true);
            }}
            className="min-h-[40px] px-3 bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:bg-[#1E3A8A]/40 hover:text-white font-bold rounded-lg text-xs inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#C9A227]" />
            <span>تنظيف المكررين</span>
            {duplicateAnalysis.totalExtraDuplicates > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#C9A227]/20 text-[#C9A227] font-mono tabular-nums text-[10px]">
                {duplicateAnalysis.totalExtraDuplicates}
              </span>
            )}
          </button>
          {selectedCustomerIds.size > 0 && (
            <button
              onClick={() => requestSafeDelete(Array.from(selectedCustomerIds), "BULK")}
              className="min-h-[40px] px-3 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 font-bold rounded-lg text-xs inline-flex items-center justify-center gap-2 transition-colors border border-rose-500/40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 text-rose-400" /> حذف المحدد ({selectedCustomerIds.size})
            </button>
          )}
          <button 
            onClick={() => setIsImportModalOpen(true)} 
            className="min-h-[40px] px-3 bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:bg-[#1E3A8A]/40 hover:text-white font-bold rounded-lg text-xs inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#C9A227]" /> استيراد العملاء
          </button>
          <button 
            onClick={() => setIsAddCustomerModalOpen(true)} 
            className="min-h-[40px] px-3 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold rounded-lg text-xs inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> إضافة عميل جديد
          </button>
          <BackButton variant="close" />
        </div>
      </div>

      {inlineToast && (
        <div className={`px-4 py-3 rounded-xl text-xs font-bold border flex items-center justify-between ${inlineToast.type === "SUCCESS" ? "bg-emerald-950/80 text-emerald-300 border-emerald-500/40" : "bg-rose-950/80 text-rose-300 border-rose-500/40"}`}>
          <span>{inlineToast.text}</span>
          <button type="button" onClick={() => setInlineToast(null)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-200 block mb-1">إجمالي العملاء</span>
            <span className="text-2xl font-black text-white tabular-nums">{totalCustomers.toLocaleString()} <span className="text-xs font-normal text-slate-300">عميل</span></span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex items-center justify-center text-[#C9A227]"><Users className="w-5 h-5" /></div>
        </div>
        <div className="p-5 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-200 block mb-1">إجمالي الذمم المدينة (AR)</span>
            <span className={`text-2xl font-black font-mono tabular-nums ${totalAR < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(totalAR, displayCurrency)}</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex items-center justify-center text-emerald-400"><DollarSign className="w-5 h-5" /></div>
        </div>
        <div className="p-5 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-200 block mb-1">الديون المتأخرة (Overdue)</span>
            <span className="text-2xl font-black text-rose-400 font-mono tabular-nums">{formatMoney(overdueAR, displayCurrency)}</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex items-center justify-center text-rose-400"><AlertTriangle className="w-5 h-5" /></div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-1.5 rounded-xl w-full lg:w-fit">
        <div className="flex flex-wrap items-center gap-2 overflow-x-auto" style={{ scrollbarWidth: 'thin' }}>
          {[
            { id: "DIRECTORY", label: "دليل العملاء", icon: Users },
            { id: "STATEMENTS", label: "كشوفات الحساب", icon: FileText },
            { id: "CONTACTS", label: "جهات الاتصال", icon: Contact },
            { id: "COMMUNICATIONS", label: "سجل التواصل", icon: MessageSquare },
            { id: "AR_ANALYTICS", label: "أعمار الديون والائتمان", icon: CalendarClock },
            { id: "LOYALTY", label: "نقاط الولاء والسجل", icon: Award },
            { id: "AR_RECOVERY_SUITE", label: "التحصيل والمقايضات (AR)", icon: ShieldAlert },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button 
                key={tab.id} 
                onClick={() => setActiveTab(tab.id as any)} 
                className={`min-h-[40px] flex items-center gap-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive 
                    ? "bg-[#C9A227] text-[#0A192F] border border-[#C9A227]" 
                    : "text-slate-200 hover:bg-[#0A192F]/60 hover:text-white border border-transparent"
                }`}
              >
                <TabIcon className={`w-4 h-4 ${isActive ? 'text-[#0A192F]' : ''}`} /> {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === "DIRECTORY" && (
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
          <input 
            type="text" 
            placeholder="بحث بالاسم، رقم الهوية، أو الهاتف..." 
            value={searchTerm} 
            onChange={(e) => setSearchTerm(e.target.value)} 
            className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl pr-10 pl-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] placeholder:text-slate-400" 
          />
        </div>
      )}

      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden shadow-xl">
        {activeTab === "DIRECTORY" && (
          <>
            {selectedCustomerIds.size > 0 && (
              <div className="px-4 py-2.5 bg-[#0A192F] border-b border-[#1E3A8A] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-amber-300 font-bold">
                  <span>تم تحديد {selectedCustomerIds.size.toLocaleString()} عميل</span>
                  {filteredCustomers.length > paginatedCustomers.length && selectedCustomerIds.size < filteredCustomers.length && (
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerIds(new Set(filteredCustomers.map((c) => c.id)))}
                      className="px-2 py-1 rounded-lg bg-[#1E3A8A]/70 text-white hover:bg-[#1E3A8A] text-[11px]"
                    >
                      تحديد كل النتائج ({filteredCustomers.length.toLocaleString()})
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerIds(new Set())}
                  className="text-slate-400 hover:text-white text-[11px]"
                >
                  إلغاء التحديد
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[850px] bg-[#112240]">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={isAllPageSelected}
                        onChange={toggleSelectAllPage}
                        aria-label="تحديد كل العملاء في الصفحة"
                        className="w-4 h-4 accent-[#C9A227] rounded cursor-pointer"
                      />
                    </th>
                    <th className="p-4 font-bold text-[#C9A227] whitespace-nowrap">اسم العميل</th>
                    <th className="p-4 font-bold text-[#C9A227] whitespace-nowrap">الرصيد الحالي</th>
                    <th className="p-4 font-bold text-[#C9A227] whitespace-nowrap">الحد الائتماني</th>
                    <th className="p-4 font-bold text-[#C9A227] whitespace-nowrap">أيام التأخير وأعمار الديون</th>
                    <th className="p-4 font-bold text-[#C9A227] whitespace-nowrap">الحالة</th>
                    <th className="p-4 font-bold text-[#C9A227] whitespace-nowrap text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {paginatedCustomers.length === 0 ? (
                    <tr><td colSpan={7} className="p-8 text-center text-slate-400">لا توجد نتائج</td></tr>
                  ) : paginatedCustomers.map((customer) => {
                    const isChecked = selectedCustomerIds.has(customer.id);
                    const bal = Number(customer.currentBalance || 0);
                    const creditLimit = Number(customer.creditLimit || 0);
                    const aging = agingByCustomer.get(customer.id);
                    const daysOverdue = aging?.maxDaysOverdue || 0;
                    const overdueAmt = aging?.overdueAmount || 0;
                    const isOverdue = daysOverdue > 0 || (creditLimit > 0 && bal > creditLimit);
                    return (
                    <tr key={customer.id} className={`hover:bg-[#1E3A8A]/30 transition-colors ${isChecked ? "bg-[#1E3A8A]/20" : "bg-[#112240]"}`}>
                      <td className="p-4 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectCustomer(customer.id)}
                          aria-label={`تحديد ${customer.nameAr || customer.id}`}
                          className="w-4 h-4 accent-[#C9A227] rounded cursor-pointer"
                        />
                      </td>
                      <td className="p-4">
                        <button onClick={() => { setSelectedCustomer(customer); setCustomer360Tab("OVERVIEW"); }} className="font-bold text-white hover:text-[#C9A227] text-right transition-colors cursor-pointer">
                          <span className="flex items-center gap-1.5">
                            {customer.nameAr || "عميل"}
                            <span title="محفوظ سحابياً"><Cloud className="w-3.5 h-3.5 text-emerald-400" /></span>
                          </span>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-2 flex-wrap">
                            <span dir="ltr">{customer.phone || "بدون هاتف"}</span>
                            <span aria-hidden="true">·</span>
                            <span>{customer.code || customer.id}</span>
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/30 font-bold">
                              <Award className="w-3 h-3" />
                              {(loyaltyPointsMap[customer.id] ?? (customer as any).loyaltyPoints ?? (customer as any).loyalty_points ?? 0).toLocaleString()} نقطة
                            </span>
                          </div>
                        </button>
                      </td>
                      <td className={`p-4 font-mono font-bold tabular-nums whitespace-nowrap ${isOverdue ? "text-rose-400" : "text-emerald-400"}`}>
                        {formatMoney(bal, displayCurrency)}
                      </td>
                      <td className="p-4 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                        <div>{formatMoney(creditLimit, displayCurrency)}</div>
                        {creditLimit > 0 && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            استهلاك {Math.round((bal / creditLimit) * 100)}%
                          </div>
                        )}
                      </td>
                      <td className="p-4 whitespace-nowrap">
                        {daysOverdue > 0 ? (
                          <div className="inline-flex items-center gap-1.5 text-rose-400 font-bold tabular-nums">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{daysOverdue} يوم تأخير</span>
                            {overdueAmt > 0 && (
                              <span className="text-[10px] font-mono text-rose-300/90">
                                ({formatMoney(overdueAmt, displayCurrency)})
                              </span>
                            )}
                          </div>
                        ) : bal > 0 ? (
                          <div className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>جاري · 0 يوم</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-slate-400 tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>منتظم · 0 يوم</span>
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="flex flex-col items-start gap-1 text-[11px] font-bold">
                          <span className={customer.status === "ACTIVE" ? "text-emerald-400" : "text-rose-400"}>
                            {customer.status === "ACTIVE" ? "نشط" : "موقوف"}
                          </span>
                          {Boolean((customer as CustomerWithCredit).creditHold ?? (customer as CustomerWithCredit).credit_hold) && (
                            <span className="text-rose-300 whitespace-nowrap">
                              موقوف ائتمانياً
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => { setStatementCustomerId(customer.id); setActiveTab("STATEMENTS"); }}
                            className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 bg-[#C9A227] text-[#0A192F] hover:bg-[#b59020] rounded-lg transition-colors text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            title="كشف حساب العميل"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>كشف حساب</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAttestationCustomer(customer)}
                            className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 bg-[#0A192F] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] rounded-lg transition-colors border border-[#C9A227]/40 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            title="مصادقة الرصيد"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>مصادقة الرصيد</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setCorrespondenceCustomer(customer)}
                            className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 bg-[#0A192F] text-slate-200 hover:bg-[#1E3A8A]/50 hover:text-white rounded-lg transition-colors border border-[#1E3A8A]/50 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            title="نماذج المخاطبة"
                          >
                            <FileText className="w-3.5 h-3.5 text-sky-400" />
                            <span>نماذج المخاطبة</span>
                          </button>
                          <button onClick={() => { setSelectedCustomer(customer); setCustomer360Tab("OVERVIEW"); }} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 bg-[#0A192F] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] rounded-lg transition-colors border border-[#1E3A8A]/50 cursor-pointer" title="عرض النظرة الشاملة">
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleOpenEditCustomer(customer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 bg-[#0A192F] text-sky-400 hover:bg-sky-500 hover:text-[#0A192F] rounded-lg transition-colors border border-[#1E3A8A]/50 cursor-pointer" title="تعديل بيانات العميل">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDeleteCustomer(customer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 bg-rose-500/15 text-rose-400 hover:bg-rose-600 hover:text-white rounded-lg transition-colors border border-rose-500/30 cursor-pointer" title="حذف العميل بأمان">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {filteredCustomers.length > TABLE_PAGE_SIZE && (
              <div className="p-4 border-t border-[#1E3A8A]/50 flex items-center justify-between flex-wrap gap-2 bg-[#0A192F]">
                <span className="text-xs text-slate-400">
                  عرض {((currentPage - 1) * TABLE_PAGE_SIZE) + 1} - {Math.min(currentPage * TABLE_PAGE_SIZE, filteredCustomers.length)} من {filteredCustomers.length.toLocaleString()}
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className={`min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg ${currentPage === 1 ? "text-slate-600 cursor-not-allowed" : "text-slate-300 hover:bg-[#1E3A8A]"}`}>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="text-xs text-white font-bold px-3">صفحة {currentPage} / {totalPages}</span>
                  <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className={`min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg ${currentPage === totalPages ? "text-slate-600 cursor-not-allowed" : "text-slate-300 hover:bg-[#1E3A8A]"}`}>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === "STATEMENTS" && (
          <div className="p-4 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-bold text-slate-200">اختر العميل:</label>
                <select value={statementCustomerId} onChange={(e) => setStatementCustomerId(e.target.value)} className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-4 py-2 text-xs text-slate-200 min-w-[200px] focus:outline-none focus:border-[#C9A227]">
                  {safeCustomers.map(c => <option key={c.id} value={c.id}>{c.nameAr || "عميل"}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => setIsDetailedStatement((prev) => !prev)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap cursor-pointer ${
                    isDetailedStatement
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                      : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:text-white"
                  }`}
                >
                  {isDetailedStatement ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                  <span>كشف تفصيلي</span>
                </button>
              </div>
              {currentStatementCustomer && (
                <div className="flex flex-wrap items-center gap-2 text-xs bg-[#0A192F] px-3 py-2 rounded-xl border border-[#1E3A8A]/50">
                  <span className="text-slate-200">الرصيد الحالي:</span>
                  <span className={`font-mono font-bold tabular-nums ml-2 ${(currentStatementCustomer.currentBalance || 0) < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(currentStatementCustomer.currentBalance || 0, displayCurrency)}</span>
                  <div className="h-6 w-px bg-[#1E3A8A]/50 mx-1"></div>
                  <button onClick={() => handleShareWhatsApp(currentStatementCustomer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors" title="مشاركة واتساب"><MessageCircle className="w-4 h-4" /></button>
                  <button onClick={() => handleShareTelegram(currentStatementCustomer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 text-sky-400 hover:bg-sky-600 hover:text-white rounded-lg transition-colors" title="مشاركة تليجرام"><Send className="w-4 h-4" /></button>
                  <button onClick={() => handleShareSMS(currentStatementCustomer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 text-amber-400 hover:bg-amber-600 hover:text-white rounded-lg transition-colors" title="مشاركة SMS"><MessageSquare className="w-4 h-4" /></button>
                  <button onClick={() => handleShareEmail(currentStatementCustomer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 text-rose-400 hover:bg-rose-600 hover:text-white rounded-lg transition-colors" title="مشاركة إيميل"><Mail className="w-4 h-4" /></button>
                  <button
                    type="button"
                    onClick={() => setAttestationCustomer(currentStatementCustomer)}
                    className="min-h-[40px] px-3 py-1.5 bg-[#112240] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] rounded-lg flex items-center gap-1.5 text-[11px] font-bold transition-colors border border-[#C9A227]/40 whitespace-nowrap cursor-pointer"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" /> مصادقة الرصيد
                  </button>
                  <button
                    type="button"
                    onClick={() => setCorrespondenceCustomer(currentStatementCustomer)}
                    className="min-h-[40px] px-3 py-1.5 bg-[#112240] text-slate-200 hover:bg-[#1E3A8A]/50 hover:text-white rounded-lg flex items-center gap-1.5 text-[11px] font-bold transition-colors border border-[#1E3A8A]/50 whitespace-nowrap cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-sky-400" /> نماذج المخاطبة
                  </button>
                  <button
                    onClick={() =>
                      onPrintDocument("STATEMENT", {
                        ...currentStatementCustomer,
                        documentKind: "STATEMENT",
                        partyType: "CUSTOMER",
                        statementRows: statementData,
                      })
                    }
                    className="min-h-[40px] px-3 py-1.5 bg-[#C9A227] text-[#0A192F] rounded-lg hover:bg-[#b59020] flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> طباعة
                  </button>
                </div>
              )}
            </div>
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#112240]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3 whitespace-nowrap">التاريخ</th>
                    <th className="p-3 whitespace-nowrap">نوع الحركة</th>
                    <th className="p-3 whitespace-nowrap">المرجع</th>
                    <th className="p-3 whitespace-nowrap">مدين (فاتورة)</th>
                    <th className="p-3 whitespace-nowrap">دائن (سند قبض)</th>
                    <th className="p-3 whitespace-nowrap">الرصيد التراكمي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {statementData.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">لا توجد حركات لهذا العميل</td></tr>
                  ) : statementData.map((t: any, idx: number) => {
                    const showItems = isDetailedStatement || Boolean(expandedStmtRowIds[t.id]);
                    return (
                      <React.Fragment key={t.id || idx}>
                        <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="p-3 text-slate-200 font-mono">{t.date}</td>
                          <td className="p-3 font-bold text-white">
                            <div className="flex items-center gap-1.5">
                              <span>{t.type}</span>
                              {t.items && t.items.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setExpandedStmtRowIds((prev) => ({ ...prev, [t.id]: !prev[t.id] }))}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/50 inline-flex items-center gap-0.5"
                                >
                                  <span>{t.items.length} أصناف</span>
                                  {showItems ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="p-3 font-mono text-slate-300">{t.ref}</td>
                          <td className="p-3 font-mono tabular-nums text-rose-400">{t.debit > 0 ? formatMoney(t.debit, displayCurrency) : "-"}</td>
                          <td className="p-3 font-mono tabular-nums text-emerald-400">{t.credit > 0 ? formatMoney(t.credit, displayCurrency) : "-"}</td>
                          <td className={`p-3 font-mono font-bold tabular-nums ${t.balance < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(t.balance, displayCurrency)}</td>
                        </tr>
                        {showItems && t.items && t.items.length > 0 && (
                          <tr className="bg-[#0A192F]/90">
                            <td colSpan={6} className="px-6 py-2.5">
                              <div className="rounded-lg border border-[#1E3A8A]/50 overflow-x-auto">
                                <table className="w-full text-[11px] text-right">
                                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                                    <tr>
                                      <th className="px-3 py-1.5 whitespace-nowrap">الصنف</th>
                                      <th className="px-3 py-1.5 whitespace-nowrap">الكمية</th>
                                      <th className="px-3 py-1.5 whitespace-nowrap">سعر الوحدة</th>
                                      <th className="px-3 py-1.5 whitespace-nowrap">الإجمالي</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                                    {t.items.map((it: any, i: number) => (
                                      <tr key={i} className="hover:bg-[#1E3A8A]/30 transition-colors">
                                        <td className="px-3 py-1.5 font-semibold">{it.description}</td>
                                        <td className="px-3 py-1.5 font-mono">{it.quantity}</td>
                                        <td className="px-3 py-1.5 font-mono">{formatMoney(it.unitPrice || 0, displayCurrency)}</td>
                                        <td className="px-3 py-1.5 font-mono font-bold text-amber-300">{formatMoney(it.total || 0, displayCurrency)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "CONTACTS" && (
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold text-slate-300">اختر العميل:</label>
              <select value={contactsCustomerId} onChange={(e) => setContactsCustomerId(e.target.value)} className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-4 py-2 text-xs text-slate-200 min-w-[200px] focus:outline-none focus:border-[#C9A227]">
                {safeCustomers.map(c => <option key={c.id} value={c.id}>{c.nameAr || "عميل"}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-4 flex flex-col justify-between">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-[#1E3A8A] text-[#C9A227] flex items-center justify-center font-bold border border-[#C9A227]/30">م</div>
                  <div>
                    <h4 className="font-bold text-white text-sm">مدير المبيعات</h4>
                    <p className="text-[10px] text-slate-400">مسؤول الحساب</p>
                  </div>
                </div>
                <div className="space-y-1 text-xs text-slate-300 font-mono">
                  <p className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-500"/> 777 123 456</p>
                  <p className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-500"/> sales@example.com</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="flex-1 min-h-[40px] px-3 py-1.5 bg-[#1E3A8A] text-white rounded text-[11px] font-bold hover:bg-[#2d4d8a] border border-[#C9A227]/20 whitespace-nowrap">اتصال</button>
                  <button className="flex-1 min-h-[40px] px-3 py-1.5 bg-[#112240] text-slate-300 rounded text-[11px] font-bold hover:bg-[#1E3A8A] border border-[#1E3A8A] whitespace-nowrap">واتساب</button>
                </div>
              </div>
              <div className="bg-[#0A192F] border border-dashed border-[#1E3A8A] rounded-xl p-4 flex flex-col items-center justify-center text-slate-500 cursor-pointer hover:bg-[#112240] transition-colors">
                <Plus className="w-8 h-8 mb-2 opacity-50" />
                <span className="text-xs font-bold">إضافة جهة اتصال</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === "COMMUNICATIONS" && (
          <div className="p-4 space-y-4">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50">
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-slate-400" />
                  <select value={filterLogCustomer} onChange={(e) => setFilterLogCustomer(e.target.value)} className="min-h-[40px] bg-[#112240] border border-[#1E3A8A]/60 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]">
                    <option value="ALL">كل العملاء</option>
                    {safeCustomers.map(c => <option key={c.id} value={c.id}>{c.nameAr || "عميل"}</option>)}
                  </select>
                </div>
                <select value={filterLogType} onChange={(e) => setFilterLogType(e.target.value)} className="min-h-[40px] bg-[#112240] border border-[#1E3A8A]/60 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]">
                  <option value="ALL">كل الأنواع</option>
                  <option value="CALL">مكالمات</option>
                  <option value="WHATSAPP">واتساب</option>
                  <option value="EMAIL">إيميل</option>
                  <option value="MEETING">اجتماعات</option>
                  <option value="VISIT">زيارات</option>
                </select>
              </div>
              <button onClick={() => { setLogCustomerId(""); setNewLog({ type: "CALL", date: new Date().toISOString().split("T")[0], summary: "", nextFollowUp: "" }); setIsAddLogOpen(true); }} className="min-h-[40px] px-3 py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors border border-[#C9A227]/30 w-full md:w-auto justify-center">
                <Plus className="w-4 h-4 text-[#C9A227]" /> تسجيل تفاعل جديد
              </button>
            </div>
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3 whitespace-nowrap">التاريخ</th>
                    <th className="p-3 whitespace-nowrap">العميل</th>
                    <th className="p-3 whitespace-nowrap">نوع التفاعل</th>
                    <th className="p-3 whitespace-nowrap">الملخص</th>
                    <th className="p-3 whitespace-nowrap">المتابعة</th>
                    <th className="p-3 whitespace-nowrap">بواسطة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {filteredLogs.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-500">لا توجد سجلات تواصل مطابقة للبحث</td></tr>
                  ) : filteredLogs.map(log => {
                    const typeInfo = getLogTypeInfo(log.type);
                    return (
                      <tr key={log.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="p-3 font-mono text-slate-300 whitespace-nowrap">{log.date}</td>
                        <td className="p-3 font-bold text-white">{log.customerName}</td>
                        <td className="p-3"><span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold ${typeInfo.color}`}>{typeInfo.icon} {typeInfo.label}</span></td>
                        <td className="p-3 text-slate-300 max-w-xs truncate" title={log.summary}>{log.summary}</td>
                        <td className="p-3">{log.nextFollowUp ? (<span className="text-amber-400 flex items-center gap-1 text-[11px] font-bold"><CalendarClock className="w-3.5 h-3.5"/> {log.nextFollowUp}</span>) : (<span className="text-slate-600">-</span>)}</td>
                        <td className="p-3 text-slate-400 text-[11px]">{log.createdBy}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "AR_ANALYTICS" && (
          <div className="p-4">
            <ARAdvancedAnalytics 
              customers={safeCustomers} 
              invoices={safeInvoices} 
              vouchers={safeVouchers} 
              displayCurrency={displayCurrency} 
              onSaveInvoice={onSaveInvoice}
              onSaveVoucher={onSaveVoucher}
              onUpdateErpState={onUpdateErpState}
            />
          </div>
        )}

        {activeTab === "LOYALTY" && (
          <div className="p-4">
            <LoyaltyProgramsView
              customers={safeCustomers}
              defaultSubTab="BALANCES"
            />
          </div>
        )}

        {activeTab === "AR_RECOVERY_SUITE" && (
          <div className="p-4">
            <CustomersReceivablesSuite />
          </div>
        )}
      </div>

      {/* Modal: SAP Fiori 360° */}
      <WindowModal
        isOpen={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer?.nameAr || "عميل"}
        subtitle={
          selectedCustomer
            ? `كود العميل: ${selectedCustomer.id} | الهاتف: ${selectedCustomer.phone || "غير مسجل"}`
            : ""
        }
        icon={<Users className="w-4 h-4" />}
        maxWidthClass="max-w-4xl"
        zIndexClass="z-[99999]"
        bodyClassName="p-0 flex flex-col"
      >
        {selectedCustomer && (
          <>
            <div className="flex flex-wrap items-center gap-2 px-6 pt-4 border-b border-[#1E3A8A]/50 shrink-0">
              <button onClick={() => setCustomer360Tab("OVERVIEW")} className={`min-h-[40px] pb-2 px-3 text-sm font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-all ${customer360Tab === "OVERVIEW" ? "border-[#C9A227] text-[#C9A227]" : "border-transparent text-slate-400 hover:text-white"}`}><Briefcase className="w-4 h-4"/> النظرة المالية</button>
              <button onClick={() => setCustomer360Tab("COMMUNICATION")} className={`min-h-[40px] pb-2 px-3 text-sm font-bold flex items-center gap-1.5 border-b-2 whitespace-nowrap transition-all ${customer360Tab === "COMMUNICATION" ? "border-[#C9A227] text-[#C9A227]" : "border-transparent text-slate-400 hover:text-white"}`}><MessageSquare className="w-4 h-4"/> سجل التواصل ({getCustomerLogs(selectedCustomer.id).length})</button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {customer360Tab === "OVERVIEW" && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-center">
                      <span className="text-xs text-slate-400 block mb-1">الرصيد الحالي المستحق</span>
                      <span className="text-xl font-black text-emerald-400 font-mono">{formatMoney(selectedCustomer.currentBalance || 0, displayCurrency)}</span>
                    </div>
                    <div className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-center">
                      <span className="text-xs text-slate-400 block mb-1">إجمالي المبيعات (تقديري)</span>
                      <span className="text-xl font-black text-[#C9A227] font-mono">{formatMoney((selectedCustomer.currentBalance || 0) * 3, displayCurrency)}</span>
                    </div>
                    <div className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-center">
                      <span className="text-xs text-slate-400 block mb-1">حد الائتمان المسموح</span>
                      <span className="text-xl font-black text-slate-300 font-mono">{formatMoney(selectedCustomer.creditLimit || 0, displayCurrency)}</span>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-[#C9A227]"/> آخر الفواتير</h3>
                    <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]"><tr><th className="p-3 whitespace-nowrap">رقم الفاتورة</th><th className="p-3 whitespace-nowrap">التاريخ</th><th className="p-3 whitespace-nowrap">المبلغ</th><th className="p-3 whitespace-nowrap">الحالة</th></tr></thead>
                        <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                          {safeInvoices.filter(i => i?.customerId === selectedCustomer.id).slice(0, 3).map(inv => (
                            <tr key={inv.id} className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 font-mono">{inv.invoiceNumber}</td><td className="p-3">{inv.date}</td><td className="p-3 font-bold text-emerald-400">{formatMoney(inv.totalAmount || 0, inv.currency || displayCurrency)}</td><td className="p-3">{inv.status === "PAID" ? "مسددة" : "آجلة"}</td></tr>
                          ))}
                          {safeInvoices.filter(i => i?.customerId === selectedCustomer.id).length === 0 && (<tr><td colSpan={4} className="p-4 text-center text-slate-500">لا توجد فواتير مسجلة</td></tr>)}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}

              {customer360Tab === "COMMUNICATION" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2"><History className="w-4 h-4 text-[#C9A227]"/> سجل التواصل والتفاعلات</h3>
                      <p className="text-[11px] text-slate-400 mt-1">تسجيل ومتابعة كل التفاعلات مع العميل</p>
                    </div>
                    <button onClick={() => { setLogCustomerId(selectedCustomer.id); setIsAddLogOpen(true); }} className="min-h-[40px] px-3 py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors shadow-md border border-[#C9A227]/30">
                      <Plus className="w-4 h-4 text-[#C9A227]"/> تسجيل تفاعل
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <button onClick={() => { setNewLog({...newLog, type: "CALL"}); setIsAddLogOpen(true); }} className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl flex flex-col items-center gap-2 hover:bg-[#112240] transition-colors group"><Phone className="w-5 h-5 text-blue-400 group-hover:scale-110 transition-transform"/><span className="text-xs font-bold text-slate-300">مكالمة</span></button>
                    <button onClick={() => { handleShareWhatsApp(selectedCustomer); }} className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl flex flex-col items-center gap-2 hover:bg-[#112240] transition-colors group"><MessageCircle className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform"/><span className="text-xs font-bold text-slate-300">واتساب</span></button>
                    <button onClick={() => { setNewLog({...newLog, type: "VISIT"}); setIsAddLogOpen(true); }} className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl flex flex-col items-center gap-2 hover:bg-[#112240] transition-colors group"><MapPin className="w-5 h-5 text-amber-400 group-hover:scale-110 transition-transform"/><span className="text-xs font-bold text-slate-300">زيارة</span></button>
                  </div>
                  <div className="space-y-3">
                    {getCustomerLogs(selectedCustomer.id).length === 0 ? (
                      <div className="p-12 text-center bg-[#0A192F] rounded-xl border border-dashed border-[#1E3A8A]">
                        <MessageSquare className="w-12 h-12 text-slate-600 mx-auto mb-3"/>
                        <p className="text-sm text-slate-400">لا توجد تفاعلات مسجلة بعد مع هذا العميل</p>
                      </div>
                    ) : (
                      getCustomerLogs(selectedCustomer.id).map((log) => {
                        const typeInfo = getLogTypeInfo(log.type);
                        return (
                          <div key={log.id} className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl hover:border-[#C9A227]/40 transition-colors">
                            <div className="flex items-start gap-3">
                              <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${typeInfo.color}`}>{typeInfo.icon}</div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <h4 className="text-sm font-bold text-white">{typeInfo.label}</h4>
                                  <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1"><Clock className="w-3 h-3"/> {log.date}</span>
                                </div>
                                <p className="text-sm text-slate-300 leading-relaxed">{log.summary}</p>
                                {log.nextFollowUp && (<div className="mt-2 text-xs text-amber-400 flex items-center gap-1.5 bg-amber-500/10 px-2 py-1 rounded-md w-fit"><CalendarClock className="w-3 h-3"/> متابعة: {log.nextFollowUp}</div>)}
                                <p className="text-[10px] text-slate-500 mt-2">بواسطة: {log.createdBy}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-2 pt-4 border-t border-[#1E3A8A]">
                <div className="flex items-center justify-center gap-2 sm:border-l sm:border-[#1E3A8A] sm:pl-3 sm:ml-2">
                  <button onClick={() => handleShareWhatsApp(selectedCustomer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-2 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors" title="مشاركة واتساب"><MessageCircle className="w-4 h-4" /></button>
                  <button onClick={() => handleShareSMS(selectedCustomer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-2 text-amber-400 hover:bg-amber-600 hover:text-white rounded-lg transition-colors" title="مشاركة SMS"><Send className="w-4 h-4" /></button>
                  <button onClick={() => handleShareEmail(selectedCustomer)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-2 text-rose-400 hover:bg-rose-600 hover:text-white rounded-lg transition-colors" title="مشاركة إيميل"><Mail className="w-4 h-4" /></button>
                </div>
                <button onClick={() => setSelectedCustomer(null)} className="min-h-[40px] px-3 py-2 bg-[#112240] text-slate-300 border border-[#1E3A8A] rounded-xl text-xs font-bold hover:bg-[#1E3A8A] whitespace-nowrap">إغلاق</button>
                <button
                  onClick={() => {
                    onPrintDocument("STATEMENT", {
                      ...selectedCustomer,
                      documentKind: "STATEMENT",
                      partyType: "CUSTOMER",
                      statementRows: getCustomerStatement(selectedCustomer.id),
                    });
                    setSelectedCustomer(null);
                  }}
                  className="min-h-[40px] px-3 py-2 bg-[#1E3A8A] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#2d4d8a] border border-[#C9A227]/30 whitespace-nowrap"
                >
                  <Printer className="w-4 h-4 text-[#C9A227]"/> طباعة كشف الحساب
                </button>
              </div>
            </div>
          </>
        )}
      </WindowModal>

      {/* Modal: Add Communication Log */}
      <WindowModal
        isOpen={isAddLogOpen}
        onClose={() => setIsAddLogOpen(false)}
        title="تسجيل تفاعل جديد"
        icon={<MessageSquare className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        zIndexClass="z-[999999]"
        bodyClassName="space-y-3"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button onClick={() => setIsAddLogOpen(false)} className="min-h-[40px] px-3 py-2 bg-[#112240] text-slate-300 rounded-xl text-xs font-bold hover:bg-[#1E3A8A] whitespace-nowrap">إلغاء</button>
            <button onClick={handleAddCommunicationLog} className="min-h-[40px] px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"><CheckCircle2 className="w-4 h-4"/> حفظ التفاعل</button>
          </div>
        }
      >
        <div className="space-y-3">
          {!selectedCustomer && (
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">العميل</label>
              <select value={logCustomerId} onChange={(e) => setLogCustomerId(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]">
                <option value="">-- اختر العميل --</option>
                {safeCustomers.map(c => <option key={c.id} value={c.id}>{c.nameAr || "عميل"}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">نوع التفاعل</label>
            <select value={newLog.type} onChange={(e) => setNewLog({...newLog, type: e.target.value as any})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]">
              <option value="CALL">مكالمة هاتفية</option>
              <option value="WHATSAPP">واتساب</option>
              <option value="EMAIL">بريد إلكتروني</option>
              <option value="MEETING">اجتماع</option>
              <option value="VISIT">زيارة ميدانية</option>
              <option value="NOTE">ملاحظة</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">التاريخ</label>
            <input type="date" value={newLog.date} onChange={(e) => setNewLog({...newLog, date: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"/>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">ملخص التفاعل *</label>
            <textarea rows={3} value={newLog.summary} onChange={(e) => setNewLog({...newLog, summary: e.target.value})} placeholder="مثال: تمت مناقشة الرصيد المستحق..." className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227] resize-none"/>
          </div>
          <div>
            <label className="block text-xs font-bold text-amber-400 mb-1">موعد المتابعة (اختياري)</label>
            <input type="date" value={newLog.nextFollowUp} onChange={(e) => setNewLog({...newLog, nextFollowUp: e.target.value})} className="w-full bg-[#0A192F] border border-amber-900/50 rounded-xl px-3 py-2 text-xs text-amber-200 focus:outline-none focus:border-[#C9A227]"/>
          </div>
        </div>
      </WindowModal>

      {/* Modal: Import Customers */}
      <WindowModal
        isOpen={isImportModalOpen}
        onClose={() => { setIsImportModalOpen(false); handleResetImport(); }}
        title="استيراد العملاء (SAP LSMW)"
        subtitle="يدعم آلاف العملاء — معالجة على دفعات"
        icon={<Upload className="w-4 h-4" />}
        maxWidthClass="max-w-4xl"
        zIndexClass="z-[99999]"
        bodyClassName="space-y-6"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button onClick={() => { setIsImportModalOpen(false); handleResetImport(); }} disabled={isProcessing} className="min-h-[40px] px-3 py-2 bg-[#112240] text-slate-300 rounded-xl text-xs font-bold hover:bg-[#1E3A8A] whitespace-nowrap transition-colors disabled:opacity-50">إلغاء</button>
            {importStage === "PREVIEW" && (
              <button onClick={handleResetImport} disabled={isProcessing} className="min-h-[40px] px-3 py-2 bg-[#112240] text-amber-300 border border-amber-900/50 rounded-xl text-xs font-bold hover:bg-[#1E3A8A] whitespace-nowrap transition-colors disabled:opacity-50">إعادة الرفع</button>
            )}
            <button onClick={handleExecuteImport} disabled={importedData.length === 0 || isProcessing || isParsing} className={`min-h-[40px] px-5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-all ${importedData.length > 0 && !isProcessing && !isParsing ? "bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white shadow-lg border border-[#C9A227]/30" : "bg-slate-800 text-slate-500 cursor-not-allowed"}`}>
              {isProcessing ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"/> جاري التنفيذ...</> : <><CheckCircle2 className="w-4 h-4 text-[#C9A227]"/> تنفيذ الاستيراد</>}
            </button>
          </div>
        }
      >
            <div className="space-y-6">
              <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div><h3 className="text-sm font-bold text-white">الخطوة 1: تحميل القالب</h3><p className="text-xs text-slate-400 mt-1">قالب Excel (.xlsx) و CSV جاهز لاستيراد بيانات العملاء.</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => downloadCustomerTemplate("csv")} className="min-h-[40px] px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors"><Download className="w-4 h-4"/> CSV</button>
                  <button onClick={handleDownloadTemplate} className="min-h-[40px] px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors justify-center"><Download className="w-4 h-4"/> تحميل قالب Excel</button>
                </div>
              </div>

              <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4">
                <h3 className="text-sm font-bold text-white mb-2">الخطوة 2: رفع الملف</h3>
                <div className="border-2 border-dashed border-[#1E3A8A] rounded-xl p-8 flex flex-col items-center justify-center text-center hover:bg-[#112240] transition-colors cursor-pointer" onClick={() => !isParsing && !isProcessing && fileInputRef.current?.click()}>
                  <FileUp className={`w-10 h-10 mb-3 ${isParsing ? 'text-slate-600 animate-pulse' : 'text-[#C9A227]'}`} />
                  <p className="text-sm font-bold text-slate-300">{isParsing ? "جاري قراءة الملف..." : "اضغط هنا لاختيار الملف"}</p>
                  <p className="text-xs text-slate-500 mt-1">يدعم صيغ Excel (.xlsx / .xls) و CSV — حتى 10,000 عميل</p>
                  <input type="file" accept=".xlsx, .xls, .csv" ref={fileInputRef} onChange={handleFileUpload} className="hidden" disabled={isParsing || isProcessing} />
                </div>

                {isParsing && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-slate-400 mb-1"><span>قراءة الملف...</span><span>{importProgress}%</span></div>
                    <div className="w-full h-2 bg-[#0A192F] rounded-full overflow-hidden">
                      <div className="h-full bg-[#C9A227] transition-all duration-200" style={{ width: `${importProgress}%` }} />
                    </div>
                  </div>
                )}

                {importError && <div className="mt-3 p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-xs text-rose-300 flex items-center gap-2"><AlertCircle className="w-4 h-4"/> {importError}</div>}
              </div>

              {importStage === "PREVIEW" && importedData.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-sm font-bold text-white">الخطوة 3: معاينة البيانات</h3>
                    <span className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-bold">
                      {importedData.length.toLocaleString()} عميل جاهز للاستيراد
                    </span>
                  </div>
                  <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto max-h-[250px] overflow-y-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] sticky top-0 z-10">
                        <tr><th className="p-3 whitespace-nowrap">#</th><th className="p-3 whitespace-nowrap">الاسم</th><th className="p-3 whitespace-nowrap">الهاتف</th><th className="p-3 whitespace-nowrap">العنوان</th><th className="p-3 whitespace-nowrap">حد الائتمان</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                        {importedData.slice(0, 100).map((c, i) => (
                          <tr key={i} className="hover:bg-[#1E3A8A]/30 transition-colors">
                            <td className="p-3 text-slate-400 font-mono">{i + 1}</td>
                            <td className="p-3 font-bold text-white">{c.nameAr}</td>
                            <td className="p-3 font-mono">{c.phone}</td>
                            <td className="p-3">{c.address}</td>
                            <td className="p-3 font-mono text-emerald-400">{c.creditLimit?.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importedData.length > 100 && (
                    <p className="text-xs text-slate-500 text-center">معاينة أول 100 صف فقط من أصل {importedData.length.toLocaleString()}</p>
                  )}
                </div>
              )}

              {importStage === "EXECUTING" && (
                <div className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                  <div className="flex justify-between text-xs text-slate-300 mb-2">
                    <span>جاري حفظ العملاء في النظام...</span>
                    <span>{importProgress}%</span>
                  </div>
                  <div className="w-full h-3 bg-[#112240] rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-200" style={{ width: `${importProgress}%` }} />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-2">لا تغلق النافذة — تتم المعالجة على دفعات من {IMPORT_CHUNK_SIZE} عميل</p>
                </div>
              )}
            </div>
      </WindowModal>

      {/* Modal: Add Customer */}
      <WindowModal
        isOpen={isAddCustomerModalOpen}
        onClose={() => { setIsAddCustomerModalOpen(false); setCustomerModalError(null); }}
        title="إضافة عميل جديد"
        icon={<Users className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        zIndexClass="z-[999999]"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button onClick={() => { setIsAddCustomerModalOpen(false); setCustomerModalError(null); }} className="min-h-[40px] px-3 py-2 bg-[#112240] text-slate-200 border border-[#1E3A8A]/50 rounded-lg text-xs font-bold hover:bg-[#1E3A8A]/40 whitespace-nowrap">إلغاء</button>
            <button onClick={handleSaveNewCustomer} disabled={isSavingCustomer} className="min-h-[40px] px-4 py-2 bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer">
              <CheckCircle2 className="w-4 h-4"/> {isSavingCustomer ? "جاري الحفظ..." : "حفظ العميل"}
            </button>
          </div>
        }
      >
            <div className="space-y-3">
              {customerModalError && (
                <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold">
                  {customerModalError}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">الاسم بالعربي *</label>
                <input type="text" value={newCustomerData.nameAr || ""} onChange={(e) => setNewCustomerData({...newCustomerData, nameAr: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" placeholder="مثال: شركة الفا التجارية" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">الاسم بالإنجليزي</label>
                <input type="text" value={newCustomerData.nameEn || ""} onChange={(e) => setNewCustomerData({...newCustomerData, nameEn: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" placeholder="Alpha Trading Co." />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">رقم الهاتف</label>
                <div className="flex gap-2">
                  <input type="text" value={newCustomerData.phone || ""} onChange={(e) => setNewCustomerData({...newCustomerData, phone: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" placeholder="777123456" dir="ltr" />
                  <button
                    type="button"
                    onClick={() => handlePickContact("add")}
                    className="min-w-[32px] min-h-[32px] px-3 py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-[#C9A227] rounded-xl flex items-center justify-center border border-[#C9A227]/30 shadow-md shrink-0"
                    title="اختيار من جهات الاتصال"
                  >
                    <Contact className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">العنوان</label>
                <input type="text" value={newCustomerData.address || ""} onChange={(e) => setNewCustomerData({...newCustomerData, address: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" placeholder="صنعاء - شارع حدة" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">سقف الائتمان</label>
                  <input type="number" min={0} value={newCustomerData.creditLimit || 0} onChange={(e) => setNewCustomerData({...newCustomerData, creditLimit: Math.max(0, Number(e.target.value) || 0)})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-slate-200 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الرصيد الافتتاحي</label>
                  <input type="number" value={newCustomerData.openingBalance || 0} onChange={(e) => setNewCustomerData({...newCustomerData, openingBalance: Number(e.target.value) || 0})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-slate-200 focus:outline-none focus:border-[#C9A227]" />
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 cursor-pointer hover:border-rose-500/50 transition-colors">
                <div>
                  <span className="block text-xs font-bold text-rose-300">إيقاف الائتمان (Credit Hold)</span>
                  <span className="block text-[10px] text-slate-400 mt-0.5">منع إصدار أي مبيعات أو فواتير آجلة لهذا العميل</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(newCustomerData.creditHold)}
                  onChange={(e) => setNewCustomerData({ ...newCustomerData, creditHold: e.target.checked })}
                  className="w-4 h-4 accent-rose-500 rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
      </WindowModal>

      {/* 🟢 Modal: Edit Customer */}
      <WindowModal
        isOpen={Boolean(isEditCustomerModalOpen && editingCustomer)}
        onClose={() => { setIsEditCustomerModalOpen(false); setCustomerModalError(null); }}
        title="تعديل بيانات العميل"
        icon={<Pencil className="w-4 h-4" />}
        maxWidthClass="max-w-md"
        zIndexClass="z-[999999]"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button onClick={() => { setIsEditCustomerModalOpen(false); setCustomerModalError(null); }} className="min-h-[40px] px-3 py-2 bg-[#112240] text-slate-200 border border-[#1E3A8A]/50 rounded-lg text-xs font-bold hover:bg-[#1E3A8A]/40 whitespace-nowrap">إلغاء</button>
            <button onClick={handleSaveEditCustomer} disabled={isSavingCustomer} className="min-h-[40px] px-4 py-2 bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer">
              <CheckCircle2 className="w-4 h-4" /> {isSavingCustomer ? "جاري الحفظ..." : "حفظ التعديلات"}
            </button>
          </div>
        }
      >
        {editingCustomer && (
            <div className="space-y-3">
              {customerModalError && (
                <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold">
                  {customerModalError}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">الاسم بالعربي *</label>
                <input type="text" value={editingCustomer.nameAr || ""} onChange={(e) => setEditingCustomer({...editingCustomer, nameAr: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">الاسم بالإنجليزي</label>
                <input type="text" value={editingCustomer.nameEn || ""} onChange={(e) => setEditingCustomer({...editingCustomer, nameEn: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">رقم الهاتف</label>
                <div className="flex gap-2">
                  <input type="text" value={editingCustomer.phone || ""} onChange={(e) => setEditingCustomer({...editingCustomer, phone: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" dir="ltr" />
                  <button
                    type="button"
                    onClick={() => handlePickContact("edit")}
                    className="min-w-[32px] min-h-[32px] px-3 py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-[#C9A227] rounded-xl flex items-center justify-center border border-[#C9A227]/30 shadow-md shrink-0"
                    title="اختيار من جهات الاتصال"
                  >
                    <Contact className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">العنوان</label>
                <input type="text" value={editingCustomer.address || ""} onChange={(e) => setEditingCustomer({...editingCustomer, address: e.target.value})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">سقف الائتمان</label>
                  <input type="number" min={0} value={editingCustomer.creditLimit || 0} onChange={(e) => setEditingCustomer({...editingCustomer, creditLimit: Math.max(0, Number(e.target.value) || 0)})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-slate-200 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الرصيد الحالي</label>
                  <input type="number" value={editingCustomer.currentBalance || 0} onChange={(e) => setEditingCustomer({...editingCustomer, currentBalance: Number(e.target.value) || 0})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs font-mono tabular-nums text-slate-200 focus:outline-none focus:border-[#C9A227]" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">الحالة</label>
                <select value={editingCustomer.status || "ACTIVE"} onChange={(e) => setEditingCustomer({...editingCustomer, status: e.target.value as any})} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]">
                  <option value="ACTIVE">نشط</option>
                  <option value="INACTIVE">موقوف</option>
                </select>
              </div>
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 cursor-pointer hover:border-rose-500/50 transition-colors">
                <div>
                  <span className="block text-xs font-bold text-rose-300">إيقاف الائتمان (Credit Hold)</span>
                  <span className="block text-[10px] text-slate-400 mt-0.5">منع إصدار أي مبيعات أو فواتير آجلة لهذا العميل</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(editingCustomer.creditHold ?? editingCustomer.credit_hold)}
                  onChange={(e) => setEditingCustomer({ ...editingCustomer, creditHold: e.target.checked })}
                  className="w-4 h-4 accent-rose-500 rounded cursor-pointer shrink-0"
                />
              </label>
            </div>
        )}
      </WindowModal>

      {/* 🟢 Modal: Duplicate Cleaner */}
      <WindowModal
        isOpen={isDuplicateModalOpen}
        onClose={() => setIsDuplicateModalOpen(false)}
        title="تنظيف العملاء المكررين (Duplicate Cleaner)"
        subtitle="الكشف التلقائي عبر تطابق الاسم العربي (بعد توحيد الهمزات) أو رقم الهاتف"
        icon={<Sparkles className="w-4 h-4" />}
        maxWidthClass="max-w-4xl"
        zIndexClass="z-[99999]"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              المحدد للحذف الآن: <strong className="text-rose-400 font-mono">{duplicateSelectedIds.size}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsDuplicateModalOpen(false)}
                className="min-h-[40px] px-4 py-2 bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 rounded-xl text-xs font-bold hover:bg-[#1E3A8A]/40 whitespace-nowrap cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={duplicateSelectedIds.size === 0}
                onClick={() => requestSafeDelete(Array.from(duplicateSelectedIds), "DUPLICATES")}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                  duplicateSelectedIds.size > 0
                    ? "bg-rose-600 hover:bg-rose-500 text-white shadow-lg cursor-pointer"
                    : "bg-slate-800 text-slate-500 cursor-not-allowed"
                }`}
              >
                <Trash2 className="w-4 h-4" />
                حذف المحدد الآمن ({duplicateSelectedIds.size})
              </button>
            </div>
          </div>
        }
      >
            <div className="space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                  <span className="text-[11px] text-slate-400 block">مجموعات التكرار المكتشفة</span>
                  <span className="text-xl font-black text-[#C9A227] font-mono">{duplicateAnalysis.groups.length.toLocaleString()}</span>
                </div>
                <div className="p-3.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                  <span className="text-[11px] text-slate-400 block">العملاء المكررون الزائدون</span>
                  <span className="text-xl font-black text-amber-400 font-mono">{duplicateAnalysis.totalExtraDuplicates.toLocaleString()}</span>
                </div>
                <div className="p-3.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                  <span className="text-[11px] text-slate-400 block">المحدد للحذف الآن</span>
                  <span className="text-xl font-black text-rose-400 font-mono">{duplicateSelectedIds.size.toLocaleString()}</span>
                </div>
              </div>

              {duplicateAnalysis.protectedCount > 0 && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-200 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    قاعدة محاسبية: تم الاحتفاظ بـ <strong>{duplicateAnalysis.protectedCount}</strong> عميل تلقائياً لوجود رصيد مستحق أو فواتير/سندات مرتبطة ولن يتم حذفهم.
                  </span>
                </div>
              )}

              {duplicateAnalysis.groups.length === 0 ? (
                <div className="p-10 text-center bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-white">دليل العملاء نظيف تماماً!</p>
                  <p className="text-xs text-slate-400 mt-1">لم يتم العثور على أي عملاء مكررين بالاسم أو الهاتف.</p>
                </div>
              ) : (
                <>
                  {/* Strategy Selector */}
                  <div className="flex flex-wrap items-center gap-2 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]">
                    <span className="text-xs font-bold text-slate-300 ml-2">خيار التنظيف:</span>
                    <button
                      type="button"
                      onClick={() => setDuplicateStrategy("KEEP_FIRST")}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap transition-all ${duplicateStrategy === "KEEP_FIRST" ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]" : "bg-[#112240] text-slate-400 border-[#1E3A8A] hover:text-white"}`}
                    >
                      الاحتفاظ بالأول (الأقدم)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuplicateStrategy("KEEP_LATEST")}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap transition-all ${duplicateStrategy === "KEEP_LATEST" ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]" : "bg-[#112240] text-slate-400 border-[#1E3A8A] hover:text-white"}`}
                    >
                      الاحتفاظ بالأحدث
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuplicateStrategy("MANUAL")}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap transition-all ${duplicateStrategy === "MANUAL" ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]" : "bg-[#112240] text-slate-400 border-[#1E3A8A] hover:text-white"}`}
                    >
                      تحديد يدوي
                    </button>
                  </div>

                  {/* Duplicate Groups List */}
                  <div className="space-y-3">
                    {duplicateAnalysis.groups.map((group) => (
                      <div key={group.key} className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl overflow-hidden">
                        <div className="px-4 py-2.5 bg-[#112240]/80 border-b border-[#1E3A8A]/70 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white text-xs">{group.title}</span>
                            <span className="px-2 py-0.5 rounded bg-[#1E3A8A]/60 text-[#C9A227] text-[10px] font-bold">
                              {group.count} تكرارات
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400">{group.matchLabel}</span>
                        </div>
                        <div className="divide-y divide-[#1E3A8A]/30">
                          {group.items.map((item, idx) => {
                            const isMarkedForDelete = duplicateSelectedIds.has(item.customer.id);
                            return (
                              <label
                                key={item.customer.id}
                                className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs ${item.isProtected ? "opacity-80 cursor-not-allowed bg-amber-950/10" : "cursor-pointer hover:bg-[#112240]/50"}`}
                              >
                                <div className="flex items-center gap-3">
                                  <input
                                    type="checkbox"
                                    disabled={item.isProtected}
                                    checked={isMarkedForDelete}
                                    onChange={() => {
                                      if (item.isProtected) return;
                                      setDuplicateStrategy("MANUAL");
                                      setDuplicateSelectedIds((prev) => {
                                        const next = new Set(prev);
                                        if (next.has(item.customer.id)) next.delete(item.customer.id);
                                        else next.add(item.customer.id);
                                        return next;
                                      });
                                    }}
                                    className="w-4 h-4 accent-rose-500 rounded cursor-pointer disabled:cursor-not-allowed"
                                  />
                                  <div>
                                    <div className="font-bold text-slate-200 flex items-center gap-2">
                                      <span>{item.customer.nameAr || "عميل"}</span>
                                      {idx === 0 && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">الأقدم</span>
                                      )}
                                      {idx === group.items.length - 1 && group.items.length > 1 && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-900/50 text-blue-300">الأحدث</span>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-mono">
                                      {item.customer.id} | هاتف: {item.customer.phone || "-"}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-emerald-400">
                                    {formatMoney(item.customer.currentBalance || 0, displayCurrency)}
                                  </span>
                                  {item.isProtected ? (
                                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                                      محمي ({item.blockReason})
                                    </span>
                                  ) : isMarkedForDelete ? (
                                    <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                                      سيُحذف
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                                      سيُحتفظ به
                                    </span>
                                  )}
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
      </WindowModal>

      {/* 🟢 Modal: Safe Delete Confirmation (Type DELETE) */}
      <WindowModal
        isOpen={Boolean(deleteConfirmModal?.isOpen)}
        onClose={() => { setDeleteConfirmModal(null); setDeleteConfirmText(""); }}
        title="تأكيد الحذف الآمن"
        icon={<ShieldAlert className="w-4 h-4 text-rose-400" />}
        maxWidthClass="max-w-md"
        zIndexClass="z-[9999999]"
        footer={
          deleteConfirmModal ? (
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingCustomers}
                onClick={() => { setDeleteConfirmModal(null); setDeleteConfirmText(""); }}
                className="min-h-[40px] px-3 py-2 bg-[#112240] text-slate-300 rounded-xl text-xs font-bold hover:bg-[#1E3A8A] whitespace-nowrap"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deleteConfirmText.trim() !== "DELETE" || isDeletingCustomers}
                onClick={handleExecuteSafeDelete}
                className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  deleteConfirmText.trim() === "DELETE" && !isDeletingCustomers
                    ? "bg-rose-600 hover:bg-rose-500 text-white shadow-lg"
                    : "bg-slate-800 text-slate-500 cursor-not-allowed"
                }`}
              >
                <Trash2 className="w-4 h-4" />
                {isDeletingCustomers ? "جاري الحذف..." : "تأكيد الحذف النهائي"}
              </button>
            </div>
          ) : undefined
        }
      >
        {deleteConfirmModal && (
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-rose-950/30 border border-rose-500/30 rounded-xl text-slate-200 space-y-1.5">
              <p className="font-bold text-white">
                سيتم حذف <span className="text-rose-400 font-mono">{deleteConfirmModal.targetIds.length}</span> عميل نهائياً من النظام وقاعدة البيانات:
              </p>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                {deleteConfirmModal.targetNames.slice(0, 5).join("، ")}
                {deleteConfirmModal.targetNames.length > 5 && ` ... و (${deleteConfirmModal.targetNames.length - 5}) آخرين`}
              </p>
            </div>

            {deleteConfirmModal.blockedDetails.length > 0 && (
              <div className="p-3 bg-amber-950/30 border border-amber-500/40 rounded-xl text-amber-200 space-y-1">
                <p className="font-bold text-amber-300">
                  تم استثناء {deleteConfirmModal.blockedDetails.length} عميل تلقائياً (محميون محاسبياً):
                </p>
                <ul className="list-disc pr-4 text-[11px] space-y-0.5 max-h-24 overflow-y-auto">
                  {deleteConfirmModal.blockedDetails.slice(0, 5).map((b) => (
                    <li key={b.id}>{b.name}: {b.reason}</li>
                  ))}
                  {deleteConfirmModal.blockedDetails.length > 5 && (
                    <li>... و ({deleteConfirmModal.blockedDetails.length - 5}) عملاء آخرين</li>
                  )}
                </ul>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-300 mb-1.5">
                هل أنت متأكد؟ اكتب <span className="text-rose-400 font-mono">DELETE</span> للتأكيد:
              </label>
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                dir="ltr"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>
        )}
      </WindowModal>
      <BalanceAttestationModal
        isOpen={Boolean(attestationCustomer)}
        onClose={() => setAttestationCustomer(null)}
        customer={
          attestationCustomer
            ? {
                id: attestationCustomer.id,
                name: attestationCustomer.nameAr || attestationCustomer.name || "عميل",
                phone: attestationCustomer.phone,
                balance: Number(attestationCustomer.currentBalance || 0),
                attestedAt: (attestationCustomer as any).attested_at || null,
                attestationStatus: (attestationCustomer as any).attestation_status || null,
              }
            : null
        }
        companyName={companyName}
        rows={
          attestationCustomer
            ? getCustomerStatement(attestationCustomer.id).map((row) => ({
                id: row.id,
                date: row.date,
                description: row.type,
                ref: row.ref,
                debit: row.debit,
                credit: row.credit,
                balance: row.balance,
              }))
            : []
        }
        formatAmount={(val) => formatMoney(val, displayCurrency)}
        tenantSlug={TenantIsolationService.getActiveTenant() || undefined}
        targetTable="customers"
        onStatusUpdated={(_id, status) => {
          notifyToast(
            "SUCCESS",
            status === "ATTESTED"
              ? "تم اعتماد مصادقة الرصيد وحفظها في قاعدة البيانات"
              : "تم تحديث حالة مصادقة الرصيد"
          );
        }}
      />
      <ClientCorrespondenceModal
        isOpen={Boolean(correspondenceCustomer)}
        onClose={() => setCorrespondenceCustomer(null)}
        customer={
          correspondenceCustomer
            ? {
                id: correspondenceCustomer.id,
                name: correspondenceCustomer.nameAr || correspondenceCustomer.name || "عميل",
                phone: correspondenceCustomer.phone,
                balance: Number(correspondenceCustomer.currentBalance || 0),
                code: correspondenceCustomer.code,
              }
            : null
        }
        companyName={companyName}
        formatAmount={(val) => formatMoney(val, displayCurrency)}
        tenantSlug={TenantIsolationService.getActiveTenant() || undefined}
        onActionComplete={(channel, templateTitle) => {
          notifyToast(
            "SUCCESS",
            channel === "COPY"
              ? `تم نسخ نص (${templateTitle}) بنجاح`
              : `تم تجهيز إرسال (${templateTitle}) بنجاح`
          );
        }}
      />
    </div>
  );
};
