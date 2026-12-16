import React, { useState, useMemo, useEffect } from "react";
import { FormNavigationBar } from "./FormNavigationBar";
import { BackButton } from "./common/BackButton";
import {
  BookOpenCheck,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Printer,
  Sparkles,
  ArrowRightLeft,
  Paperclip,
  FileCheck,
  Clock,
  Layers,
  Fingerprint,
  Cloud,
  CheckSquare,
} from "lucide-react";
import {
  Account,
  CostCenter,
  CurrencyCode,
  CurrencyInfo,
  EntryStatus,
  EntryType,
  JournalEntry,
  JournalLine,
} from "../types/erp";
import { formatMoney, formatNumberOnly } from "../services/erpStorage";
import { formatDate, formatDualDate } from "../utils/formatters";
import { SmartAiJournalModal } from "./SmartAiJournalModal";
import { BiometricApprovalModal } from "./security/BiometricApprovalModal";
import { cloudSecurityService } from "../services/cloudSecurityService";
import { ExportPdfButton } from "./ExportPdfButton";
import { ColumnCustomizer, useColumnVisibility, ColumnDef } from "./ColumnCustomizer";
import { Combobox, ComboboxOption } from "./Combobox";
import { createJournalEntry, deleteJournalEntry, fetchJournalEntries } from "../services/journalService";
import { getUserDefaultBranchId } from "../services/branchAccountingService";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { Toast } from "./Toast";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";
import { useActiveBranch } from "../hooks/useActiveBranch";

interface JournalEntriesViewProps {
  journalEntries: JournalEntry[];
  accounts: Account[];
  costCenters: CostCenter[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  onSaveJournalEntry: (entry: JournalEntry) => void;
  onPostJournalEntry: (entryId: string) => void;
  onPrintDocument: (docType: "JOURNAL", data: any) => void;
  onOpenAi: () => void;
}

export const JournalEntriesView: React.FC<JournalEntriesViewProps> = ({
  journalEntries,
  accounts,
  costCenters,
  currencies,
  displayCurrency,
  onSaveJournalEntry,
  onPostJournalEntry,
  onPrintDocument,
  onOpenAi,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const { activeBranchId } = useActiveBranch();
  const [cloudJournalEntries, setCloudJournalEntries] = useState<JournalEntry[]>([]);
  const [statusFilter, setStatusFilter] = useState<EntryStatus | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSmartAiModal, setShowSmartAiModal] = useState(false);
  const [selectedEntryForView, setSelectedEntryForView] = useState<JournalEntry | null>(null);

  // ✅ حالة الإشعارات (Toast)
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    setToast({ msg, type });
  };

  // ✅ حالات التحديد والحذف الجماعي
  const [selectedEntryIds, setSelectedEntryIds] = useState<string[]>([]);
  const [deletedEntryIds, setDeletedEntryIds] = useState<string[]>([]);

  // Column Customization Hook
  const JOURNAL_COLUMNS: ColumnDef[] = [
    { id: "entryNumber", label: "رقم القيد", locked: true },
    { id: "date", label: "التاريخ / الفترة" },
    { id: "type", label: "النوع" },
    { id: "description", label: "البيان والوصف المحاسبي" },
    { id: "totalDebit", label: "إجمالي المدين" },
    { id: "totalCredit", label: "إجمالي الدائن" },
    { id: "status", label: "الحالة" },
    { id: "actions", label: "الإجراءات", locked: true },
  ];
  const { visibleColumns, updateVisibility, isVisible } = useColumnVisibility("journal_entries", JOURNAL_COLUMNS);

  // Biometric WebAuthn Financial Approval State
  const [biometricPending, setBiometricPending] = useState<{
    amount: number;
    description: string;
    onApprove: (sig: { authType: string; signature: string }) => void;
  } | null>(null);

  // New Journal Entry Form State
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [type, setType] = useState<EntryType>("STANDARD");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [entryCurrency, setEntryCurrency] = useState<CurrencyCode>("YER_SANAA");

  const nonHeaderAccounts = accounts.filter((a) => !a.isHeader);

  const accountOptions: ComboboxOption[] = useMemo(() => {
    return nonHeaderAccounts.map(acc => ({
      id: acc.id,
      label: acc.nameAr,
      secondaryLabel: acc.code
    }));
  }, [nonHeaderAccounts]);

  const costCenterOptions: ComboboxOption[] = useMemo(() => {
    return [
      { id: "", label: "بدون مركز تكلفة" },
      ...costCenters.map(cc => ({
        id: cc.id,
        label: cc.nameAr,
        secondaryLabel: cc.code
      }))
    ];
  }, [costCenters]);

  const initialLines: JournalLine[] = [
    {
      id: "line-1",
      accountId: nonHeaderAccounts[0]?.id || "110101",
      accountCode: nonHeaderAccounts[0]?.code || "110101",
      accountNameAr: nonHeaderAccounts[0]?.nameAr || "الصندوق",
      debit: 0,
      credit: 0,
      currency: "YER_SANAA",
      exchangeRate: 1,
      costCenterId: "",
      memo: "",
    },
    {
      id: "line-2",
      accountId: nonHeaderAccounts[1]?.id || "4101",
      accountCode: nonHeaderAccounts[1]?.code || "4101",
      accountNameAr: nonHeaderAccounts[1]?.nameAr || "المبيعات",
      debit: 0,
      credit: 0,
      currency: "YER_SANAA",
      exchangeRate: 1,
      costCenterId: "",
      memo: "",
    },
  ];

  const [lines, setLines] = useState<JournalLine[]>(initialLines);

  const addLine = () => {
    const nextAcc = nonHeaderAccounts[0];
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random()}`,
        accountId: nextAcc?.id || "110101",
        accountCode: nextAcc?.code || "110101",
        accountNameAr: nextAcc?.nameAr || "حساب",
        debit: 0,
        credit: 0,
        currency: entryCurrency,
        exchangeRate: 1,
        costCenterId: "",
        memo: "",
      },
    ]);
  };

  const removeLine = (id: string) => {
    if (lines.length <= 2) return;
    setLines((prev) => prev.filter((l) => l.id !== id));
  };

  const updateLine = (id: string, field: keyof JournalLine, value: any) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;

        if (field === "accountId") {
          const acc = nonHeaderAccounts.find((a) => a.id === value);
          return {
            ...l,
            accountId: value,
            accountCode: acc?.code || "",
            accountNameAr: acc?.nameAr || "",
          };
        }

        if (field === "costCenterId") {
          const cc = costCenters.find((c) => c.id === value);
          return {
            ...l,
            costCenterId: value,
            costCenterName: cc?.nameAr || "",
          };
        }

        return { ...l, [field]: value };
      })
    );
  };

  // Balancing calculations
  const totalDebit = lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
  const totalCredit = lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);
  const difference = Math.abs(totalDebit - totalCredit);
  const isBalanced = totalDebit > 0 && difference === 0;

  useEffect(() => {
    let mounted = true;
    const loadCloudEntries = async () => {
      const activeSlug = (
        (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
        TenantIsolationService.getActiveTenant() ||
        "medo-tech"
      )
        .trim()
        .toLowerCase();

      try {
        const res = await fetchJournalEntries(activeSlug, activeBranchId);
        if (!mounted) return;
        const rows = Array.isArray(res.data) ? res.data : [];
        const mapped: JournalEntry[] = rows.map((row: any) => ({
          id: String(row.id),
          entryNumber: String(row.entry_number || "JE-0000"),
          date: String(row.date || new Date().toISOString().slice(0, 10)),
          period: String(row.date || "").slice(0, 7),
          type: "STANDARD",
          branchId: row.branch_id || undefined,
          reference: row.reference || "",
          description: String(row.description || ""),
          status: String(row.status || "POSTED").toUpperCase() as EntryStatus,
          currency: (row.currency || displayCurrency || "YER_SANAA") as CurrencyCode,
          totalDebit: Number(row.total_debit || 0),
          totalCredit: Number(row.total_credit || 0),
          lines: [],
          createdBy: "النظام السحابي",
          createdAt: String(row.created_at || ""),
        }));
        setCloudJournalEntries(mapped);
      } catch {
        if (mounted) setCloudJournalEntries([]);
      }
    };

    void loadCloudEntries();
    return () => {
      mounted = false;
    };
  }, [activeBranchId, displayCurrency]);

  const saveToSupabase = (entry: JournalEntry) => {
    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.getActiveTenant() ||
      "medo-tech";
    const resolvedBranchId =
      entry.branchId || activeBranchId || getUserDefaultBranchId(activeSlug);

    const entryPayload = {
      tenant_slug: activeSlug,
      branch_id: resolvedBranchId,
      entry_number: entry.entryNumber,
      date: entry.date,
      description: entry.description,
      total_debit: entry.totalDebit,
      total_credit: entry.totalCredit,
      status: entry.status,
      reference: entry.reference,
      currency: entry.currency,
    };

    const linesWithBranch = (Array.isArray(entry.lines) ? entry.lines : []).map((l: any) => ({
      ...l,
      branch_id: l?.branch_id || l?.branchId || resolvedBranchId,
    }));

    createJournalEntry(entryPayload, linesWithBranch)
      .then((res) => {
        if (res.error) {
          console.error("Journal Entry Supabase Error:", res.error);
          showToast(res.error?.message || "تم الحفظ محلياً، لكن فشل الحفظ السحابي", "error");
        } else {
          console.log("Journal Entry saved to Supabase:", res.data);
          showToast("✅ تم حفظ القيد في السحابة بنجاح", "success");
        }
      })
      .catch((err) => {
        console.error("Unexpected error saving Journal Entry to Supabase:", err);
        showToast("تم الحفظ محلياً (خطأ في الاتصال)", "error");
      });
  };

  const handleSaveEntry = (statusToSet: EntryStatus = "DRAFT") => {
    if (!description.trim()) {
      showToast("يرجى إدخال بيان ووصف القيد", "error");
      return;
    }

    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.getActiveTenant() ||
      "medo-tech";
    const effectiveBranchId = activeBranchId || getUserDefaultBranchId(activeSlug);

    const linesWithBranch = (Array.isArray(lines) ? lines : []).map((l: any) => ({
      ...l,
      branchId: l?.branchId || l?.branch_id || effectiveBranchId,
    }));

    // التحقق من توازن القيد لكل فرع (Document Splitting: مدين - دائن = صفر لكل branch_id)
    const branchTotals = new Map<string, { debit: number; credit: number }>();
    for (const l of linesWithBranch) {
      const bId = String(l.branchId || effectiveBranchId || "MAIN");
      const current = branchTotals.get(bId) || { debit: 0, credit: 0 };
      current.debit += Number(l.debit) || 0;
      current.credit += Number(l.credit) || 0;
      branchTotals.set(bId, current);
    }
    for (const [bId, totals] of branchTotals.entries()) {
      if (Math.abs(totals.debit - totals.credit) > 0.0001) {
        showToast(
          `رفض الحفظ: القيد غير متوازن للفرع (${bId}) — يجب أن يساوي مجموع (مدين − دائن) صفراً.`,
          "error"
        );
        return;
      }
    }

    if (!isBalanced && statusToSet === "POSTED") {
      showToast("لا يمكن ترحيل قيد غير متوازن (إجمالي المدين لا يساوي إجمالي الدائن)", "error");
      return;
    }

    const entryId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `je-${Date.now()}`;

    const nextNumber = `JV-2026-${(journalEntries.length + 1).toString().padStart(4, "0")}`;
    const newEntry: JournalEntry = {
      id: entryId,
      entryNumber: nextNumber,
      date,
      period: date.slice(0, 7),
      type,
      branchId: effectiveBranchId,
      reference,
      description,
      status: statusToSet,
      currency: entryCurrency,
      totalDebit,
      totalCredit,
      lines: linesWithBranch as JournalLine[],
      createdBy: "أ. محمد عبد الرقيب",
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
      approvedBy: statusToSet === "APPROVED" || statusToSet === "POSTED" ? "د. طارق المنصوري" : undefined,
      approvedAt: statusToSet === "APPROVED" || statusToSet === "POSTED" ? new Date().toISOString().slice(0, 10) : undefined,
    };

    if (
      (statusToSet === "POSTED" || statusToSet === "APPROVED") &&
      cloudSecurityService.isBiometricRequiredForTransaction(totalDebit)
    ) {
      setBiometricPending({
        amount: totalDebit,
        description: `اعتماد وترحيل سند قيد يومية رقم (${nextNumber}): ${description}`,
        onApprove: (sig) => {
          newEntry.approvedBy = `مصادقة بيومترية WebAuthn (${sig.signature.slice(0, 14)})`;
          newEntry.approvedAt = new Date().toISOString().slice(0, 10);
          onSaveJournalEntry(newEntry);
          saveToSupabase(newEntry);
          setShowCreateModal(false);
          setDescription("");
          setReference("");
          setLines(initialLines);
          setBiometricPending(null);
        },
      });
      return;
    }

    onSaveJournalEntry(newEntry);
    saveToSupabase(newEntry);
    setShowCreateModal(false);
    setDescription("");
    setReference("");
    setLines(initialLines);
  };

  const handleRequestPostEntry = (entry: JournalEntry) => {
    const amount = Math.max(entry.totalDebit, entry.totalCredit);
    if (cloudSecurityService.isBiometricRequiredForTransaction(amount)) {
      setBiometricPending({
        amount,
        description: `ترحيل قيد اليومية (${entry.entryNumber}) - ${entry.description}`,
        onApprove: () => {
          onPostJournalEntry(entry.id);
          setBiometricPending(null);
        },
      });
    } else {
      onPostJournalEntry(entry.id);
    }
  };

  // دمج وفلترة القيود (يشمل فلترة الفرع النشط)
  const filteredEntries = useMemo(() => {
    const mergedMap = new Map<string, JournalEntry>();
    (Array.isArray(journalEntries) ? journalEntries : []).forEach((je) => {
      if (je && je.id) mergedMap.set(je.entryNumber || je.id, je);
    });
    (Array.isArray(cloudJournalEntries) ? cloudJournalEntries : []).forEach((je) => {
      const key = je.entryNumber || je.id;
      if (key && !mergedMap.has(key)) mergedMap.set(key, je);
    });

    return Array.from(mergedMap.values())
      .filter((je) => !deletedEntryIds.includes(je.id))
      .filter((je) => {
        if (activeBranchId && je.branchId && je.branchId !== activeBranchId) {
          return false;
        }
        if (statusFilter !== "ALL" && je.status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            je.entryNumber.toLowerCase().includes(q) ||
            je.description.toLowerCase().includes(q) ||
            (je.reference && je.reference.toLowerCase().includes(q))
          );
        }
        return true;
      });
  }, [journalEntries, cloudJournalEntries, deletedEntryIds, statusFilter, searchQuery, activeBranchId]);

  // ✅ تحديد/إلغاء قيد واحد
  const toggleSelectEntry = (id: string) => {
    setSelectedEntryIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // ✅ تحديد/إلغاء الكل
  const toggleSelectAll = () => {
    if (selectedEntryIds.length === filteredEntries.length && filteredEntries.length > 0) {
      setSelectedEntryIds([]);
    } else {
      setSelectedEntryIds(filteredEntries.map((je) => je.id));
    }
  };

  // ✅ حذف قيد واحد (مع حماية المرحلة)
  const handleDeleteEntry = async (entry: JournalEntry) => {
    if (entry.status === "POSTED") {
      showToast(`لا يمكن حذف القيد "${entry.entryNumber}" لأنه مُرحّل. استخدم قيداً عكسياً بدلاً من الحذف`, "error");
      return;
    }
    const confirmed = window.confirm(`هل أنت متأكد من حذف القيد "${entry.entryNumber}" نهائياً؟`);
    if (!confirmed) return;

    try {
      const res = await deleteJournalEntry(entry.id);
      if (res?.error) {
        showToast("فشل الحذف من السحابة: " + (res.error.message || "خطأ غير معروف"), "error");
        return;
      }
      setDeletedEntryIds((prev) => [...prev, entry.id]);
      showToast(`✅ تم حذف القيد "${entry.entryNumber}" بنجاح`, "success");
    } catch {
      showToast("خطأ في الاتصال أثناء الحذف", "error");
    }
  };

  // ✅ حذف جماعي
  const handleBulkDelete = async () => {
    if (selectedEntryIds.length === 0) return;
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف ${selectedEntryIds.length} قيد نهائياً؟\n⚠️ سيتم تخطي القيود المرحلة (POSTED) تلقائياً.`
    );
    if (!confirmed) return;

    let successCount = 0;
    let failCount = 0;
    const idsToRemove: string[] = [];

    for (const id of selectedEntryIds) {
      const entry = journalEntries.find((je) => je.id === id);
      if (!entry) continue;
      if (entry.status === "POSTED") {
        failCount++;
        continue;
      }
      try {
        const res = await deleteJournalEntry(id);
        if (res?.error) {
          failCount++;
        } else {
          successCount++;
          idsToRemove.push(id);
        }
      } catch {
        failCount++;
      }
    }

    setDeletedEntryIds((prev) => [...prev, ...idsToRemove]);
    setSelectedEntryIds([]);

    if (successCount > 0) {
      showToast(`✅ تم حذف ${successCount} قيد بنجاح${failCount > 0 ? ` (تخطي ${failCount} مرحّل)` : ""}`, "success");
    } else {
      showToast(`تم تخطي ${failCount} قيد (مرحّل أو خطأ في الاتصال)`, "error");
    }
  };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات القيود المحاسبية...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("JOURNAL_ENTRIES")) {
    return (
      <Unauthorized
        moduleKey="JOURNAL_ENTRIES"
        moduleName="قيود اليومية العامة"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-200 space-y-5 animate-in fade-in p-1 sm:p-2 rounded-2xl">
      {/* Header Bar */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-[#C9A227]" />
            <h2 className="text-base font-bold text-[#C9A227]">دفتر قيود اليومية العامة (GL Journal Vouchers)</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            سجل القيود المزدوجة المتوافقة مع معايير التدقيق SAP FI ونظام الترحيل الفوري للأستاذ العام
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto">
          <BackButton className="w-full sm:w-auto" />
          <ExportPdfButton
            targetId="journal-entries-table-container"
            reportTitle="سجل سندات قيود اليومية المحاسبية المعتمدة"
            filename="سجل_قيود_اليومية.pdf"
            label="تصدير القيود PDF"
            className="min-h-[40px] py-2.5 whitespace-nowrap justify-center w-full sm:w-auto"
          />
          <button
            type="button"
            onClick={() => setShowSmartAiModal(true)}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[40px] whitespace-nowrap rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-[#C9A227] text-xs font-black transition-all shadow-md active:scale-95 cursor-pointer w-full sm:w-auto"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>توليد قيد ذكي عبر AI</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] whitespace-nowrap rounded-xl bg-[#C9A227] hover:bg-[#b89528] text-[#0A192F] text-xs font-black transition-all shadow-md shadow-[#C9A227]/20 active:scale-95 cursor-pointer w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 text-[#0A192F] shrink-0" />
            <span>إنشاء قيد محاسبي جديد</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 bg-[#112240] border border-[#1E3A8A]/50 p-1.5 rounded-xl text-xs">
          {[
            { id: "ALL", label: "كافة القيود" },
            { id: "POSTED", label: "المرحلة (Posted)" },
            { id: "APPROVED", label: "المعتمدة (Approved)" },
            { id: "DRAFT", label: "مسودات معلقة (Drafts)" },
          ].map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setStatusFilter(tab.id as any)}
              className={`px-3 py-2.5 min-h-[40px] rounded-lg whitespace-nowrap font-bold transition-all cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#C9A227] text-[#0A192F] font-black shadow-sm"
                  : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/30"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
          <ColumnCustomizer
            tableKey="journal_entries"
            columns={JOURNAL_COLUMNS}
            visibleColumns={visibleColumns}
            onChange={updateVisibility}
            className="w-full sm:w-auto"
          />
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="بحث برقم القيد أو البيان أو المرجع..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
            />
          </div>
        </div>
      </div>

      {/* Entries Table */}
      <div id="journal-entries-table-container" className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl shadow-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm text-slate-200">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold">
              <tr>
                <th className="py-4 px-2 text-center w-10">
                  <input
                    type="checkbox"
                    checked={filteredEntries.length > 0 && selectedEntryIds.length === filteredEntries.length}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded bg-[#0A192F] border-[#1E3A8A]/60 accent-[#C9A227] cursor-pointer"
                    title="تحديد الكل"
                  />
                </th>
                {isVisible("entryNumber") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227]">رقم القيد</th>}
                {isVisible("date") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227]">التاريخ / الفترة</th>}
                {isVisible("type") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227]">النوع</th>}
                {isVisible("description") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227]">البيان والوصف المحاسبي</th>}
                {isVisible("totalDebit") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227] text-left">إجمالي المدين</th>}
                {isVisible("totalCredit") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227] text-left">إجمالي الدائن</th>}
                {isVisible("status") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227] text-center">الحالة</th>}
                {isVisible("actions") && <th className="py-4 px-4 font-extrabold text-xs text-[#C9A227] text-center">الإجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/40">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={JOURNAL_COLUMNS.filter((c) => isVisible(c.id)).length + 1} className="py-12 text-center text-slate-400 font-medium">
                    لا توجد قيود يومية مطابقة للفلتر المحدد
                  </td>
                </tr>
              ) : (
                filteredEntries.map((je) => (
                  <tr key={je.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="py-4 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedEntryIds.includes(je.id)}
                        onChange={() => toggleSelectEntry(je.id)}
                        className="w-4 h-4 rounded bg-[#0A192F] border-[#1E3A8A]/60 accent-[#C9A227] cursor-pointer"
                      />
                    </td>
                    {isVisible("entryNumber") && (
                      <td className="py-4 px-4 font-mono font-black text-[#C9A227] text-sm">
                        <span className="inline-flex items-center gap-1.5">
                          <span title="محفوظ سحابياً">
                            <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                          </span>
                          <span>{je.entryNumber}</span>
                        </span>
                      </td>
                    )}
                    {isVisible("date") && (
                      <td className="py-4 px-4 text-slate-200 font-medium">
                        <div title={formatDualDate(je.date)} className="font-semibold text-slate-200">
                          {formatDate(je.date)}
                        </div>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">{je.period}</div>
                      </td>
                    )}
                    {isVisible("type") && (
                      <td className="py-4 px-4">
                        <span className="text-xs px-2.5 py-1 rounded-md bg-[#0A192F] text-slate-200 font-bold border border-[#1E3A8A]/60">
                          {je.type === "OPENING"
                            ? "افتتاحي"
                            : je.type === "RECEIPT"
                            ? "قبض"
                            : je.type === "PAYMENT"
                            ? "صرف"
                            : je.type === "DEPRECIATION"
                            ? "إهلاك"
                            : "يومية عام"}
                        </span>
                      </td>
                    )}
                    {isVisible("description") && (
                      <td className="py-4 px-4 text-slate-200 font-semibold max-w-sm">
                        <div className="truncate text-sm">{je.description}</div>
                        {je.reference && (
                          <div className="text-xs text-slate-400 font-mono mt-0.5">مرجع: {je.reference}</div>
                        )}
                      </td>
                    )}
                    {isVisible("totalDebit") && (
                      <td className="py-4 px-4 text-left font-mono font-black text-emerald-400 text-base">
                        {formatMoney(je.totalDebit, je.currency, currencies)}
                      </td>
                    )}
                    {isVisible("totalCredit") && (
                      <td className="py-4 px-4 text-left font-mono font-black text-[#C9A227] text-base">
                        {formatMoney(je.totalCredit, je.currency, currencies)}
                      </td>
                    )}
                    {isVisible("status") && (
                      <td className="py-4 px-4 text-center">
                        <span
                          className={`text-xs px-3 py-1 rounded-md font-bold ${
                            je.status === "POSTED"
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                              : je.status === "APPROVED"
                              ? "bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {je.status === "POSTED" ? "مرحل" : je.status === "APPROVED" ? "معتمد" : "مسودة"}
                        </span>
                      </td>
                    )}
                    {isVisible("actions") && (
                      <td className="py-4 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap min-w-[140px]">
                          <button
                            type="button"
                            onClick={() => setSelectedEntryForView(je)}
                            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-[#C9A227] hover:text-amber-300 transition-colors cursor-pointer"
                            title="عرض تفاصيل القيد"
                          >
                            <BookOpenCheck className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintDocument("JOURNAL", je)}
                            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-[#C9A227] hover:text-amber-300 transition-colors cursor-pointer"
                            title="طباعة سند القيد"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          {je.status === "DRAFT" && (
                            <button
                              type="button"
                              onClick={() => handleRequestPostEntry(je)}
                              className="px-3 py-1.5 min-h-[32px] whitespace-nowrap rounded-lg bg-[#C9A227] hover:bg-[#b89528] text-[#0A192F] font-bold text-[10px] transition-all shadow-sm inline-flex items-center justify-center gap-1 cursor-pointer"
                              title="ترحيل القيد للأستاذ العام (مع التحقق البيومتري للمبالغ المرتفعة)"
                            >
                              {cloudSecurityService.isBiometricRequiredForTransaction(
                                Math.max(je.totalDebit, je.totalCredit)
                              ) && <Fingerprint className="w-3 h-3 text-[#0A192F]" />}
                              <span>ترحيل</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(je)}
                            disabled={je.status === "POSTED"}
                            className={`p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                              je.status === "POSTED"
                                ? "bg-[#0A192F] text-slate-600 border-[#1E3A8A]/30 cursor-not-allowed opacity-40"
                                : "bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                            }`}
                            title={je.status === "POSTED" ? "لا يمكن حذف قيد مُرحّل" : "حذف القيد"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedEntryIds.length > 0 && (
        <div
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-2rem)] sm:w-auto max-w-[95vw] flex flex-wrap items-center justify-center gap-3 px-4 sm:px-5 py-3 rounded-2xl bg-[#112240] border border-[#1E3A8A] shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-5"
          dir="rtl"
        >
          <div className="flex items-center gap-2 whitespace-nowrap">
            <CheckSquare className="w-5 h-5 text-[#C9A227] shrink-0" />
            <span className="text-sm font-bold text-slate-200">
              تم تحديد {selectedEntryIds.length} قيد
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleBulkDelete}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] whitespace-nowrap rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>حذف المحدد</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedEntryIds([])}
              className="px-4 py-2.5 min-h-[40px] whitespace-nowrap rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-300 hover:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* Create New Journal Entry Modal */}
      <WindowModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="إنشاء سند قيد محاسبي جديد (Journal Voucher)"
        icon={<BookOpenCheck className="w-4 h-4" />}
        maxWidthClass="max-w-5xl"
        bodyClassName="p-0 flex flex-col text-right"
      >
            <FormNavigationBar
              title="إنشاء سند قيد محاسبي جديد (Journal Voucher)"
              onBack={() => setShowCreateModal(false)}
              onSave={() => handleSaveEntry(isBalanced ? "POSTED" : "DRAFT")}
              onSaveAndPrint={() => handleSaveEntry("POSTED")}
              onSaveAndNew={() => handleSaveEntry(isBalanced ? "POSTED" : "DRAFT")}
              hasUnsavedChanges={Boolean(description.trim() !== "" || lines.length > 0)}
            />

            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">تاريخ القيد *</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 font-mono focus:outline-none focus:border-[#C9A227]"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">نوع القيد المحاسبي</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as EntryType)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="STANDARD">قيد يومية عام (Standard JV)</option>
                    <option value="OPENING">قيد افتتاحي (Opening)</option>
                    <option value="ADJUSTING">قيد تسوية (Adjusting)</option>
                    <option value="DEPRECIATION">قيد إهلاك أصول (Depreciation)</option>
                    <option value="REVALUATION">قيد إعادة تقييم عملة (Forex Reval)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">عملة القيد الأساسية</label>
                  <select
                    value={entryCurrency}
                    onChange={(e) => setEntryCurrency(e.target.value as CurrencyCode)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="YER_SANAA">ريال يمني (صنعاء)</option>
                    <option value="YER_ADEN">ريال يمني (عدن)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="USD">دولار أمريكي (USD)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-semibold">رقم المرجع / المستند المرفق</label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="مثال: فاتورة #109 أو شيك #784"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>

              <div className="mb-4 text-xs">
                <label className="block text-slate-400 mb-1 font-semibold">البيان والوصف العام للقيد *</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="اكتب شرحاً وافياً للمعاملة المالية..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227] font-medium"
                />
              </div>

              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-hidden mb-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold w-10 text-center">#</th>
                      <th className="py-2.5 px-3 font-semibold min-w-[220px]">الحساب المالي (GL Account) *</th>
                      <th className="py-2.5 px-3 font-semibold w-36 text-left">مدين (Debit)</th>
                      <th className="py-2.5 px-3 font-semibold w-36 text-left">دائن (Credit)</th>
                      <th className="py-2.5 px-3 font-semibold min-w-[150px]">مركز التكلفة (CO)</th>
                      <th className="py-2.5 px-3 font-semibold min-w-[180px]">شرح السطر (Memo)</th>
                      <th className="py-2.5 px-3 font-semibold w-10 text-center">حذف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40 bg-[#112240]/60">
                    {lines.map((line, idx) => (
                      <tr key={line.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="py-2 px-3 text-center text-slate-400 font-mono">{idx + 1}</td>
                        <td className="py-2 px-3">
                          <Combobox
                            options={accountOptions}
                            value={line.accountId}
                            onChange={(val) => updateLine(line.id, "accountId", val)}
                            placeholder="اختر الحساب المحاسبي..."
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={line.debit === 0 ? "" : line.debit}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              updateLine(line.id, "debit", val);
                              if (val > 0) updateLine(line.id, "credit", 0);
                            }}
                            placeholder="0.00"
                            className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-1.5 text-left text-emerald-400 font-mono font-bold focus:outline-none focus:border-[#C9A227]"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={line.credit === 0 ? "" : line.credit}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value) || 0;
                              updateLine(line.id, "credit", val);
                              if (val > 0) updateLine(line.id, "debit", 0);
                            }}
                            placeholder="0.00"
                            className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-1.5 text-left text-[#C9A227] font-mono font-bold focus:outline-none focus:border-[#C9A227]"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <Combobox
                            options={costCenterOptions}
                            value={line.costCenterId || ""}
                            onChange={(val) => updateLine(line.id, "costCenterId", val)}
                            placeholder="بدون مركز تكلفة"
                            className="min-w-[150px]"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={line.memo}
                            onChange={(e) => updateLine(line.id, "memo", e.target.value)}
                            placeholder="ملاحظات السطر..."
                            className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-1.5 text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => removeLine(line.id)}
                              disabled={lines.length <= 2}
                              className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 disabled:opacity-30 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  </table>
                </div>
              </div>

              <button
                type="button"
                onClick={addLine}
                className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[40px] whitespace-nowrap rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold mb-4 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                <span>إضافة طرف / سطر جديد للقيد</span>
              </button>

              <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-4 text-xs font-mono font-bold">
                  <div>
                    <span className="text-slate-400 block text-[10px] font-sans">إجمالي المدين:</span>
                    <span className="text-emerald-400 text-sm">{formatMoney(totalDebit, entryCurrency, currencies)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] font-sans">إجمالي الدائن:</span>
                    <span className="text-[#C9A227] text-sm">{formatMoney(totalCredit, entryCurrency, currencies)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] font-sans">الفارق:</span>
                    <span className={difference === 0 ? "text-emerald-400 text-sm" : "text-rose-400 text-sm"}>
                      {formatMoney(difference, entryCurrency, currencies)}
                    </span>
                  </div>
                </div>

                <div>
                  {isBalanced ? (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>القيد متوازن وصالح للترحيل</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-rose-400 font-bold bg-rose-500/10 border border-rose-500/30 px-3 py-1.5 rounded-xl">
                      <AlertCircle className="w-4 h-4" />
                      <span>القيد غير متوازن (فارق: {formatNumberOnly(difference)})</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 min-h-[40px] whitespace-nowrap w-full sm:w-auto rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A]/60 text-slate-300 text-xs font-medium transition-colors cursor-pointer flex items-center justify-center"
                >
                  إلغاء
                </button>

                <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => handleSaveEntry("DRAFT")}
                    className="px-4 py-2.5 min-h-[40px] whitespace-nowrap w-full sm:w-auto rounded-xl bg-[#C9A227] hover:bg-[#b89528] text-[#0A192F] text-xs font-bold transition-colors shadow-sm cursor-pointer flex items-center justify-center"
                  >
                    حفظ كمسودة
                  </button>
                  <button
                    type="button"
                    disabled={!isBalanced}
                    onClick={() => handleSaveEntry("POSTED")}
                    className="px-5 py-2.5 min-h-[40px] whitespace-nowrap w-full sm:w-auto rounded-xl bg-[#C9A227] hover:bg-[#b89528] disabled:opacity-40 disabled:hover:bg-[#C9A227] text-[#0A192F] text-xs font-black transition-all shadow-md shadow-[#C9A227]/20 active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>اعتماد وترحيل القيد للأستاذ العام</span>
                  </button>
                </div>
              </div>
            </div>
      </WindowModal>

      {/* View Entry Details Modal */}
      <WindowModal
        isOpen={Boolean(selectedEntryForView)}
        onClose={() => setSelectedEntryForView(null)}
        title={selectedEntryForView ? `تفاصيل سند القيد (${selectedEntryForView.entryNumber})` : "تفاصيل سند القيد"}
        subtitle={
          selectedEntryForView
            ? `تاريخ: ${formatDate(selectedEntryForView.date)} (${formatDualDate(selectedEntryForView.date)}) | بواسطة: ${selectedEntryForView.createdBy}`
            : undefined
        }
        icon={<BookOpenCheck className="w-4 h-4" />}
        maxWidthClass="max-w-3xl"
        bodyClassName="text-right"
      >
        {selectedEntryForView && (
          <>

            <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 mb-4 text-xs">
              <div className="text-slate-400 font-semibold mb-1">البيان:</div>
              <div className="text-slate-200 font-medium">{selectedEntryForView.description}</div>
            </div>

            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-hidden mb-4">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr>
                      <th className="py-2 px-3 font-semibold">رمز الحساب</th>
                      <th className="py-2 px-3 font-semibold">اسم الحساب</th>
                      <th className="py-2 px-3 font-semibold text-left">مدين</th>
                      <th className="py-2 px-3 font-semibold text-left">دائن</th>
                      <th className="py-2 px-3 font-semibold">مركز التكلفة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40">
                    {selectedEntryForView.lines.map((l) => (
                      <tr key={l.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#C9A227]">{l.accountCode}</td>
                        <td className="py-2.5 px-3 text-slate-200">{l.accountNameAr}</td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-emerald-400">
                          {l.debit > 0 ? formatMoney(l.debit, l.currency, currencies) : "-"}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-[#C9A227]">
                          {l.credit > 0 ? formatMoney(l.credit, l.currency, currencies) : "-"}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400">{l.costCenterName || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#0A192F] font-bold border-t border-[#1E3A8A]">
                      <td colSpan={2} className="py-2.5 px-3 text-slate-200">الإجمالي العام:</td>
                      <td className="py-2.5 px-3 text-left font-mono text-emerald-400">
                        {formatMoney(selectedEntryForView.totalDebit, selectedEntryForView.currency, currencies)}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono text-[#C9A227]">
                        {formatMoney(selectedEntryForView.totalCredit, selectedEntryForView.currency, currencies)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2 w-full pt-3 border-t border-[#1E3A8A]/50">
              <button
                type="button"
                onClick={() => setSelectedEntryForView(null)}
                className="px-4 py-2.5 min-h-[40px] whitespace-nowrap w-full sm:w-auto rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-300 text-xs font-medium transition-colors flex items-center justify-center cursor-pointer"
              >
                إغلاق
              </button>

              <button
                type="button"
                onClick={() => {
                  onPrintDocument("JOURNAL", selectedEntryForView);
                  setSelectedEntryForView(null);
                }}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 min-h-[40px] whitespace-nowrap w-full sm:w-auto rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#C9A227] shrink-0" />
                <span>طباعة سند القيد الرسمي</span>
              </button>
            </div>
          </>
        )}
      </WindowModal>

      {/* Smart AI Journal Generator Modal */}
      {showSmartAiModal && (
        <SmartAiJournalModal
          accounts={accounts}
          costCenters={costCenters}
          currencies={currencies}
          displayCurrency={displayCurrency}
          onClose={() => setShowSmartAiModal(false)}
          onApplyGeneratedEntry={(aiData) => {
            if (aiData.description) setDescription(aiData.description);
            if (aiData.reference) setReference(aiData.reference);
            if (aiData.currency) setEntryCurrency(aiData.currency);
            if (aiData.lines && aiData.lines.length > 0) {
              setLines(aiData.lines);
            }
            setShowCreateModal(true);
          }}
        />
      )}

      {/* Biometric WebAuthn Approval Modal for Financial Transactions */}
      {biometricPending && (
        <BiometricApprovalModal
          isOpen={true}
          onClose={() => setBiometricPending(null)}
          onApproved={biometricPending.onApprove}
          amount={biometricPending.amount}
          currency={entryCurrency}
          actionDescription={biometricPending.description}
          actorName="المسؤول المالي"
          actorRole="FINANCIAL_MANAGER"
        />
      )}

      {/* ✅ إشعار Toast العائم */}
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};
