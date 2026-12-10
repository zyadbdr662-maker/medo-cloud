import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  FileCheck,
  History,
  Landmark,
  Lock,
  Package,
  RefreshCw,
  ShieldAlert,
  Users,
  Wallet,
} from "lucide-react";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CurrencyCode,
  Customer,
  ERPUser,
  InventoryItem,
  JournalEntry,
  SystemSettings,
  Vendor,
} from "../types/erp";
import { ERPFullState } from "../services/erpStorage";
import { CentralAuditLogService } from "../services/centralAuditLogService";
import {
  analyzeFiscalPeriod,
  executeFiscalYearClosing,
  fetchClosingEntries,
  fetchFiscalClosings,
} from "../services/fiscalClosingService";
import {
  computeInventoryOpeningValuation,
  rollForwardOpeningBalances,
} from "../services/openingBalanceService";
import { fetchClosedFiscalPeriods } from "../services/fiscalLockService";

export interface FiscalYearClosingRecord {
  id: string;
  tenant_slug: string;
  fiscal_year_label: string;
  period_start: string;
  period_end: string;
  is_closed: boolean;
  status: "DRAFT" | "CLOSED" | "REOPENED";
  total_revenue: number;
  total_expenses: number;
  net_profit: number;
  retained_earnings_account_id: string;
  income_summary_account_id: string;
  currency: string;
  notes: string;
  closed_by: string;
  closing_date: string | null;
  reopened_by?: string;
  reopened_at?: string | null;
  created_at?: string;
}

export interface FiscalClosingEntryRecord {
  id: string;
  tenant_slug: string;
  closing_id: string;
  entry_number: string;
  entry_type:
    | "REVENUE_CLOSING"
    | "EXPENSE_CLOSING"
    | "NET_PROFIT_TRANSFER"
    | "OPENING_BALANCE";
  entry_date: string;
  description: string;
  total_debit: number;
  total_credit: number;
  is_balanced?: boolean;
  is_locked: boolean;
  lines: Array<{
    accountId: string;
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
    memo?: string;
  }>;
  currency: string;
  created_by: string;
  created_at?: string;
}

export interface FiscalOpeningBalanceRecord {
  id: string;
  tenant_slug: string;
  closing_id: string;
  target_fiscal_year_start: string;
  target_fiscal_year_end: string;
  entity_type:
    | "CUSTOMER"
    | "VENDOR"
    | "CASH_VAULT"
    | "BANK_ACCOUNT"
    | "INVENTORY"
    | "GL_ACCOUNT";
  entity_id: string;
  entity_code: string;
  entity_name: string;
  gl_account_id: string;
  debit_amount: number;
  credit_amount: number;
  net_balance: number;
  currency: string;
  valuation_method: string;
  quantity: number;
  unit_cost: number;
  notes: string;
}

export interface FiscalYearClosingViewProps {
  systemSettings: SystemSettings;
  fullState: ERPFullState;
  currentUser: ERPUser;
  onBack?: () => void;
  onYearClosed?: (result: {
    closingId: string;
    nextYearStart: string;
    nextYearEnd: string;
  }) => void;
}

type PreviewSectionTab = "SUMMARY" | "CUSTOMERS" | "VENDORS" | "TREASURY" | "INVENTORY" | "LOGS";

function addOneYear(dateStr: string, offsetDays = 0): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "";
  if (offsetDays !== 0) {
    parsed.setUTCDate(parsed.getUTCDate() + offsetDays);
  } else {
    parsed.setUTCFullYear(parsed.getUTCFullYear() + 1);
  }
  return parsed.toISOString().slice(0, 10);
}

function formatMoney(amount: number, currency?: string): string {
  const safeVal = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeVal);
  return currency ? `${formatted} ${currency}` : formatted;
}

function getActiveTenantSlug(): string {
  try {
    return localStorage.getItem("medo_active_tenant_slug") || "al-slam-con";
  } catch {
    return "al-slam-con";
  }
}

export const FiscalYearClosingView: React.FC<FiscalYearClosingViewProps> = ({
  systemSettings,
  fullState,
  currentUser,
  onBack,
  onYearClosed,
}) => {
  const activeSlug = getActiveTenantSlug();
  const baseCurrency: CurrencyCode = systemSettings.baseCurrency || "YER_SANAA";
  const periodStart = systemSettings.fiscalYearStart || "2026-01-01";
  const periodEnd = systemSettings.fiscalYearEnd || "2026-12-31";
  const fiscalYearLabel =
    periodStart.slice(0, 4) === periodEnd.slice(0, 4)
      ? periodStart.slice(0, 4)
      : `${periodStart.slice(0, 4)}-${periodEnd.slice(0, 4)}`;

  const [activeSection, setActiveSection] = useState<PreviewSectionTab>("SUMMARY");
  const [loadingLogs, setLoadingLogs] = useState<boolean>(false);
  const [closingsLog, setClosingsLog] = useState<FiscalYearClosingRecord[]>([]);
  const [selectedLogEntries, setSelectedLogEntries] = useState<
    Record<string, FiscalClosingEntryRecord[]>
  >({});
  const [expandedClosingId, setExpandedClosingId] = useState<string | null>(null);

  const [showConfirmModal, setShowConfirmModal] = useState<boolean>(false);
  const [confirmKeyword, setConfirmKeyword] = useState<string>("");
  const [confirmAcknowledged, setConfirmAcknowledged] = useState<boolean>(false);
  const [closingNotes, setClosingNotes] = useState<string>("");
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const accounts: Account[] = Array.isArray(fullState?.accounts) ? fullState.accounts : [];
  const journalEntries: JournalEntry[] = Array.isArray(fullState?.journalEntries)
    ? fullState.journalEntries
    : [];
  const customers: Customer[] = Array.isArray(fullState?.customers) ? fullState.customers : [];
  const vendors: Vendor[] = Array.isArray(fullState?.vendors) ? fullState.vendors : [];
  const cashVaults: CashVaultItem[] = Array.isArray(fullState?.cashVaults)
    ? fullState.cashVaults
    : [];
  const bankAccounts: BankAccountItem[] = Array.isArray(fullState?.bankAccounts)
    ? fullState.bankAccounts
    : [];
  const inventoryItems: InventoryItem[] = Array.isArray(fullState?.inventoryItems)
    ? fullState.inventoryItems
    : [];

  const equityAccounts = useMemo(
    () => accounts.filter((a) => a.category === "EQUITY" && !a.isHeader),
    [accounts]
  );

  const [retainedAccountId, setRetainedAccountId] = useState<string>(() => {
    const found =
      equityAccounts.find(
        (a) =>
          a.nameAr?.includes("أرباح محتجزة") ||
          a.nameAr?.includes("الأرباح المبقاة") ||
          a.nameEn?.toLowerCase().includes("retained")
      ) || equityAccounts[0];
    return found?.id || "320101";
  });

  const [incomeSummaryAccountId, setIncomeSummaryAccountId] = useState<string>(() => {
    const found =
      equityAccounts.find(
        (a) =>
          a.nameAr?.includes("ملخص الدخل") ||
          a.nameAr?.includes("الأرباح والخسائر") ||
          a.nameEn?.toLowerCase().includes("income summary")
      ) || equityAccounts[0];
    return found?.id || "390101";
  });

  const suggestedNextStart = useMemo(() => addOneYear(periodEnd, 1) || "2027-01-01", [periodEnd]);
  const suggestedNextEnd = useMemo(() => addOneYear(periodEnd, 0) || "2027-12-31", [periodEnd]);
  const [nextYearStart, setNextYearStart] = useState<string>(suggestedNextStart);
  const [nextYearEnd, setNextYearEnd] = useState<string>(suggestedNextEnd);

  useEffect(() => {
    setNextYearStart(suggestedNextStart);
    setNextYearEnd(suggestedNextEnd);
  }, [suggestedNextStart, suggestedNextEnd]);

  const loadClosingsHistory = async () => {
    setLoadingLogs(true);
    try {
      const [data] = await Promise.all([
        fetchFiscalClosings(activeSlug),
        fetchClosedFiscalPeriods(activeSlug),
      ]);
      setClosingsLog(data as FiscalYearClosingRecord[]);
    } catch (err) {
      console.error("[FiscalClosing] Error loading closings log:", err);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    loadClosingsHistory();
  }, [activeSlug]);

  const handleToggleClosingDetails = async (closingId: string) => {
    if (expandedClosingId === closingId) {
      setExpandedClosingId(null);
      return;
    }
    setExpandedClosingId(closingId);
    if (!selectedLogEntries[closingId]) {
      try {
        const data = await fetchClosingEntries(activeSlug, closingId);
        setSelectedLogEntries((prev) => ({
          ...prev,
          [closingId]: data as FiscalClosingEntryRecord[],
        }));
      } catch (err) {
        console.error("[FiscalClosing] Failed to fetch entries:", err);
      }
    }
  };

  // =========================================================================
  // 📊 حساب معاينة الإيرادات والمصروفات وصافي الربح للفترة المالية الحالية
  // =========================================================================
  const periodAnalysis = useMemo(
    () =>
      analyzeFiscalPeriod({
        accounts,
        journalEntries,
        periodStart,
        periodEnd,
      }),
    [accounts, journalEntries, periodStart, periodEnd]
  );

  // =========================================================================
  // 🏦 حساب الأرصدة الافتتاحية المتوقعة للسنة الجديدة
  // =========================================================================
  const openingPreview = useMemo(() => {
    const customerRows = customers.map((c) => {
      const bal = Number(c.currentBalance) || 0;
      return {
        id: c.id,
        code: c.code || "",
        name: c.nameAr || c.name || "عميل",
        glAccountId: c.glAccountId || "",
        currency: c.currency || baseCurrency,
        debit: bal >= 0 ? bal : 0,
        credit: bal < 0 ? Math.abs(bal) : 0,
        balance: bal,
      };
    });

    const vendorRows = vendors.map((v) => {
      const bal = Number(v.currentBalance) || 0;
      return {
        id: v.id,
        code: v.code || "",
        name: v.nameAr || v.name || "مورد",
        glAccountId: v.glAccountId || "",
        currency: v.currency || baseCurrency,
        debit: bal < 0 ? Math.abs(bal) : 0,
        credit: bal >= 0 ? bal : 0,
        balance: bal,
      };
    });

    const vaultRows = cashVaults.map((v) => ({
      id: v.id,
      typeLabel: "صندوق نقدي",
      code: v.code || v.id,
      name: v.nameAr || v.name || "صندوق",
      glAccountId: v.glAccountId || "",
      currency: v.currency || baseCurrency,
      balance: Number(v.currentBalance) || 0,
    }));

    const bankRows = bankAccounts.map((b) => ({
      id: b.id,
      typeLabel: "حساب بنكي",
      code: b.accountNumber || b.id,
      name: b.bankNameAr || b.bankName || "بنك",
      glAccountId: b.glAccountId || "",
      currency: b.currency || baseCurrency,
      balance: Number(b.currentBalance) || 0,
    }));

    const stockMoves = Array.isArray(fullState?.stockMovements) ? fullState.stockMovements : [];
    const inventoryRows = inventoryItems.map((item) => {
      const val = computeInventoryOpeningValuation(item, stockMoves);
      return {
        id: item.id,
        code: item.code || item.sku || "",
        name: item.nameAr || item.name || "صنف",
        valuationMethod: val.valuationMethod,
        quantity: val.quantity,
        unitCost: val.unitCost,
        totalValue: val.totalValue,
        currency: item.currency || baseCurrency,
      };
    });

    const totalCustomersNet = customerRows.reduce((s, r) => s + r.balance, 0);
    const totalVendorsNet = vendorRows.reduce((s, r) => s + r.balance, 0);
    const totalTreasury =
      vaultRows.reduce((s, r) => s + r.balance, 0) +
      bankRows.reduce((s, r) => s + r.balance, 0);
    const totalInventoryValue = inventoryRows.reduce((s, r) => s + r.totalValue, 0);

    return {
      customerRows,
      vendorRows,
      treasuryRows: [...vaultRows, ...bankRows],
      inventoryRows,
      totalCustomersNet,
      totalVendorsNet,
      totalTreasury,
      totalInventoryValue,
    };
  }, [customers, vendors, cashVaults, bankAccounts, inventoryItems, fullState?.stockMovements, baseCurrency]);

  const currentPeriodClosing = useMemo(
    () =>
      closingsLog.find(
        (c) => c.period_start === periodStart && c.period_end === periodEnd
      ),
    [closingsLog, periodStart, periodEnd]
  );

  const isCurrentYearAlreadyClosed = Boolean(currentPeriodClosing?.is_closed);
  const datesValid = Boolean(periodStart && periodEnd && periodStart < periodEnd);
  const canExecuteClosing =
    datesValid &&
    !isCurrentYearAlreadyClosed &&
    periodAnalysis.unbalancedCount === 0;

  // =========================================================================
  // 🔐 تنفيذ إغلاق السنة المالية وتسجيله في الجداول الثلاثة الجديدة في Supabase
  // =========================================================================
  const handleConfirmFiscalClosing = async () => {
    if (!canExecuteClosing) return;
    if (confirmKeyword.trim() !== "إغلاق" || !confirmAcknowledged) {
      setFeedback({
        type: "error",
        text: "يرجى كتابة كلمة «إغلاق» وتحديد مربع التأكيد للمتابعة.",
      });
      return;
    }

    setIsExecuting(true);
    setFeedback(null);

    try {
      const closingRes = await executeFiscalYearClosing({
        tenantSlug: activeSlug,
        periodStart,
        periodEnd,
        currency: baseCurrency,
        accounts,
        journalEntries,
        incomeSummaryAccountId: incomeSummaryAccountId,
        retainedEarningsAccountId: retainedAccountId,
        closedBy: currentUser?.name || currentUser?.username || "المدير العام",
        notes: closingNotes,
      });

      if (!closingRes.ok || !closingRes.closingId) {
        throw new Error(closingRes.error || "تعذر حفظ قيود الإقفال.");
      }

      const rollRes = await rollForwardOpeningBalances({
        tenantSlug: activeSlug,
        closingId: closingRes.closingId,
        targetFiscalYearStart: nextYearStart,
        targetFiscalYearEnd: nextYearEnd,
        baseCurrency,
        createdBy: currentUser?.name || currentUser?.username || "المدير العام",
        customers,
        vendors,
        cashVaults,
        bankAccounts,
        inventoryItems,
        stockMovements: Array.isArray(fullState?.stockMovements) ? fullState.stockMovements : [],
        accounts,
        netProfitToRetained: periodAnalysis.netProfit,
        retainedEarningsAccountId: retainedAccountId,
      });

      if (!rollRes.ok) {
        throw new Error(rollRes.error || "تعذر ترحيل الأرصدة الافتتاحية.");
      }

      CentralAuditLogService.getInstance().logSettingsAction(
        "إغلاق السنة المالية",
        "UPDATE",
        currentUser,
        undefined,
        `تم إغلاق السنة المالية (${periodStart} ← ${periodEnd}) وترحيل ${rollRes.openingBalances.length} رصيداً افتتاحياً إلى الفترة (${nextYearStart} ← ${nextYearEnd})`
      );

      setShowConfirmModal(false);
      setConfirmKeyword("");
      setConfirmAcknowledged(false);
      setClosingNotes("");
      setFeedback({
        type: "success",
        text: `تم إغلاق السنة المالية ${fiscalYearLabel} بنجاح وحفظ ${closingRes.entries?.length || 0} قيود إقفال و${rollRes.openingBalances.length} أرصدة افتتاحية متوازنة.`,
      });

      await loadClosingsHistory();
      onYearClosed?.({
        closingId: closingRes.closingId,
        nextYearStart,
        nextYearEnd,
      });
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: `تعذر إتمام عملية الإغلاق: ${err?.message || "خطأ غير متوقع في الاتصال بقاعدة البيانات"}`,
      });
    } finally {
      setIsExecuting(false);
    }
  };

  const sectionTabs: Array<{ id: PreviewSectionTab; label: string; icon: React.ElementType }> = [
    { id: "SUMMARY", label: "ملخص الإقفال", icon: BookOpen },
    { id: "CUSTOMERS", label: `العملاء (${openingPreview.customerRows.length})`, icon: Users },
    { id: "VENDORS", label: `الموردون (${openingPreview.vendorRows.length})`, icon: Building2 },
    { id: "TREASURY", label: `الصناديق والبنوك (${openingPreview.treasuryRows.length})`, icon: Wallet },
    { id: "INVENTORY", label: `المخزون (${openingPreview.inventoryRows.length})`, icon: Package },
    { id: "LOGS", label: `السجلات السابقة (${closingsLog.length})`, icon: History },
  ];

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 p-3 sm:p-5 space-y-5" dir="rtl">
      {/* 1. ترويسة السنة المالية الحالية */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-white">
                إغلاق السنة المالية وترحيل الأرصدة
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="flex items-center gap-1 font-mono text-[#C9A227] font-bold">
                <Calendar className="w-3.5 h-3.5" />
                {periodStart} ← {periodEnd}
              </span>
              <span aria-hidden="true">·</span>
              <span>العملة: {baseCurrency}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isCurrentYearAlreadyClosed
                    ? "text-rose-400 font-bold"
                    : "text-emerald-400 font-bold"
                }
              >
                {isCurrentYearAlreadyClosed ? "مغلقة ومقفلة محاسبياً" : "مفتوحة وجاهزة للمراجعة"}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-200 border border-[#1E3A8A] text-xs font-bold flex items-center gap-1.5 transition-colors min-h-[42px]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>رجوع للإعدادات</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadClosingsHistory}
            disabled={loadingLogs}
            className="px-4 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-200 border border-[#1E3A8A] text-xs font-bold flex items-center gap-1.5 transition-colors min-h-[42px]"
          >
            <RefreshCw className={`w-4 h-4 text-[#C9A227] ${loadingLogs ? "animate-spin" : ""}`} />
            <span>تحديث السجل</span>
          </button>
          <button
            type="button"
            disabled={!canExecuteClosing}
            onClick={() => setShowConfirmModal(true)}
            className={`px-5 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 transition-all min-h-[42px] ${
              canExecuteClosing
                ? "bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30"
                : "bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700"
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>{isCurrentYearAlreadyClosed ? "تم إغلاق هذه السنة" : "تنفيذ إغلاق السنة المالية"}</span>
          </button>
        </div>
      </div>

      {/* إشعار النجاح أو الخطأ */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
            feedback.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "bg-rose-500/15 border-rose-500/40 text-rose-300"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* فحص الجاهزية والضوابط */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#0A192F] p-3.5 rounded-xl border border-[#1E3A8A]/50 space-y-1">
          <div className="text-[11px] text-slate-400">صحة تواريخ الفترة</div>
          <div className={`text-xs font-bold ${datesValid ? "text-emerald-400" : "text-rose-400"}`}>
            {datesValid ? "التواريخ صالحة ومعتمدة" : "تاريخ البداية >= النهاية"}
          </div>
        </div>

        <div className="bg-[#0A192F] p-3.5 rounded-xl border border-[#1E3A8A]/50 space-y-1">
          <div className="text-[11px] text-slate-400">قيود الفترة</div>
          <div className="text-xs font-bold text-white font-mono tabular-nums">
            {periodAnalysis.periodEntriesCount} قيداً ({periodAnalysis.draftCount} مسودة)
          </div>
        </div>

        <div className="bg-[#0A192F] p-3.5 rounded-xl border border-[#1E3A8A]/50 space-y-1">
          <div className="text-[11px] text-slate-400">توازن القيود</div>
          <div
            className={`text-xs font-bold ${
              periodAnalysis.unbalancedCount === 0 ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {periodAnalysis.unbalancedCount === 0
              ? "جميع القيود متوازنة"
              : `${periodAnalysis.unbalancedCount} قيود غير متوازنة`}
          </div>
        </div>

        <div className="bg-[#0A192F] p-3.5 rounded-xl border border-[#1E3A8A]/50 space-y-1">
          <div className="text-[11px] text-slate-400">السنة التالية المستهدفة</div>
          <div className="text-xs font-bold text-[#C9A227] font-mono tabular-nums">
            {nextYearStart} ← {nextYearEnd}
          </div>
        </div>
      </div>

      {/* 2. ملخص الإيرادات والمصروفات وصافي الربح */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>إجمالي الإيرادات (تُقفل دائنة/مدينة)</span>
            <Coins className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-black text-emerald-400 font-mono tabular-nums">
            {formatMoney(periodAnalysis.totalRevenue, baseCurrency)}
          </div>
          <div className="text-[11px] text-slate-400">
            عدد حسابات الإيرادات: {periodAnalysis.revenueBreakdown.length}
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-1.5">
          <div className="text-xs text-slate-400 flex items-center justify-between">
            <span>إجمالي المصروفات والتكاليف</span>
            <Coins className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-black text-amber-400 font-mono tabular-nums">
            {formatMoney(periodAnalysis.totalExpenses, baseCurrency)}
          </div>
          <div className="text-[11px] text-slate-400">
            عدد حسابات المصروفات: {periodAnalysis.expenseBreakdown.length}
          </div>
        </div>

        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 space-y-1.5">
          <div className="text-xs text-slate-300 flex items-center justify-between">
            <span>
              {periodAnalysis.netProfit >= 0 ? "صافي الربح القابل للترحيل" : "صافي الخسارة"}
            </span>
            <Landmark className="w-4 h-4 text-[#C9A227]" />
          </div>
          <div
            className={`text-xl font-black font-mono tabular-nums ${
              periodAnalysis.netProfit >= 0 ? "text-[#C9A227]" : "text-rose-400"
            }`}
          >
            {formatMoney(periodAnalysis.netProfit, baseCurrency)}
          </div>
          <div className="text-[11px] text-slate-400">
            يُرحّل إلى حساب الأرباح المحتجزة
          </div>
        </div>
      </div>

      {/* شريط التنقل الداخلي لمعاينة الأرصدة والسجلات */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-2 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {sectionTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors min-h-[42px] ${
                  active
                    ? "bg-[#1E3A8A] text-white border border-[#C9A227]/40"
                    : "text-slate-400 hover:bg-[#0A192F] hover:text-white"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-[#C9A227]" : ""}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* القسم 1: ملخص الإيرادات والمصروفات وتفاصيل الإغلاق */}
      {activeSection === "SUMMARY" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white border-b border-[#1E3A8A]/50 pb-2.5">
              تفاصيل حسابات الإيرادات ({periodAnalysis.revenueBreakdown.length})
            </h3>
            {periodAnalysis.revenueBreakdown.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                لا توجد حركات إيرادات مسجلة في هذه الفترة المالية.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#1E3A8A]/50">
                      <th className="py-2 px-2">الرمز</th>
                      <th className="py-2 px-2">الحساب</th>
                      <th className="py-2 px-2 text-left">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {periodAnalysis.revenueBreakdown.map((item) => (
                      <tr key={item.accountId} className="border-b border-[#1E3A8A]/30">
                        <td className="py-2 px-2 font-mono text-[#C9A227]">{item.code}</td>
                        <td className="py-2 px-2 text-white font-semibold">{item.name}</td>
                        <td className="py-2 px-2 text-left font-mono tabular-nums text-emerald-400 font-bold">
                          {formatMoney(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white border-b border-[#1E3A8A]/50 pb-2.5">
              تفاصيل حسابات المصروفات ({periodAnalysis.expenseBreakdown.length})
            </h3>
            {periodAnalysis.expenseBreakdown.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                لا توجد حركات مصروفات مسجلة في هذه الفترة المالية.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right">
                  <thead>
                    <tr className="text-slate-400 border-b border-[#1E3A8A]/50">
                      <th className="py-2 px-2">الرمز</th>
                      <th className="py-2 px-2">الحساب</th>
                      <th className="py-2 px-2 text-left">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {periodAnalysis.expenseBreakdown.map((item) => (
                      <tr key={item.accountId} className="border-b border-[#1E3A8A]/30">
                        <td className="py-2 px-2 font-mono text-[#C9A227]">{item.code}</td>
                        <td className="py-2 px-2 text-white font-semibold">{item.name}</td>
                        <td className="py-2 px-2 text-left font-mono tabular-nums text-amber-400 font-bold">
                          {formatMoney(item.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* القسم 2: الأرصدة الافتتاحية للعملاء */}
      {activeSection === "CUSTOMERS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-3">
            <h3 className="text-sm font-bold text-white">
              أرصدة العملاء المرحّلة للسنة الجديدة ({openingPreview.customerRows.length})
            </h3>
            <span className="text-xs font-mono tabular-nums font-bold text-[#C9A227]">
              الصافي: {formatMoney(openingPreview.totalCustomersNet, baseCurrency)}
            </span>
          </div>
          {openingPreview.customerRows.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">لا يوجد عملاء مسجلون.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="text-slate-400 border-b border-[#1E3A8A]/50">
                    <th className="py-2 px-2">الكود</th>
                    <th className="py-2 px-2">اسم العميل</th>
                    <th className="py-2 px-2">العملة</th>
                    <th className="py-2 px-2 text-left">مدين</th>
                    <th className="py-2 px-2 text-left">دائن</th>
                  </tr>
                </thead>
                <tbody>
                  {openingPreview.customerRows.map((c) => (
                    <tr key={c.id} className="border-b border-[#1E3A8A]/30">
                      <td className="py-2 px-2 font-mono text-[#C9A227]">{c.code || "—"}</td>
                      <td className="py-2 px-2 text-white font-semibold">{c.name}</td>
                      <td className="py-2 px-2 text-slate-300">{c.currency}</td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-emerald-400 font-bold">
                        {formatMoney(c.debit)}
                      </td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-rose-400 font-bold">
                        {formatMoney(c.credit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* القسم 3: الأرصدة الافتتاحية للموردين */}
      {activeSection === "VENDORS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-3">
            <h3 className="text-sm font-bold text-white">
              أرصدة الموردين المرحّلة للسنة الجديدة ({openingPreview.vendorRows.length})
            </h3>
            <span className="text-xs font-mono tabular-nums font-bold text-[#C9A227]">
              الصافي: {formatMoney(openingPreview.totalVendorsNet, baseCurrency)}
            </span>
          </div>
          {openingPreview.vendorRows.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">لا يوجد موردون مسجلون.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="text-slate-400 border-b border-[#1E3A8A]/50">
                    <th className="py-2 px-2">الكود</th>
                    <th className="py-2 px-2">اسم المورد</th>
                    <th className="py-2 px-2">العملة</th>
                    <th className="py-2 px-2 text-left">مدين</th>
                    <th className="py-2 px-2 text-left">دائن</th>
                  </tr>
                </thead>
                <tbody>
                  {openingPreview.vendorRows.map((v) => (
                    <tr key={v.id} className="border-b border-[#1E3A8A]/30">
                      <td className="py-2 px-2 font-mono text-[#C9A227]">{v.code || "—"}</td>
                      <td className="py-2 px-2 text-white font-semibold">{v.name}</td>
                      <td className="py-2 px-2 text-slate-300">{v.currency}</td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-emerald-400 font-bold">
                        {formatMoney(v.debit)}
                      </td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-amber-400 font-bold">
                        {formatMoney(v.credit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* القسم 4: الصناديق والبنوك */}
      {activeSection === "TREASURY" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-3">
            <h3 className="text-sm font-bold text-white">
              أرصدة الصناديق والبنوك المرحّلة ({openingPreview.treasuryRows.length})
            </h3>
            <span className="text-xs font-mono tabular-nums font-bold text-[#C9A227]">
              الإجمالي: {formatMoney(openingPreview.totalTreasury, baseCurrency)}
            </span>
          </div>
          {openingPreview.treasuryRows.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">لا توجد صناديق أو حسابات بنكية.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="text-slate-400 border-b border-[#1E3A8A]/50">
                    <th className="py-2 px-2">النوع</th>
                    <th className="py-2 px-2">الاسم</th>
                    <th className="py-2 px-2">العملة</th>
                    <th className="py-2 px-2 text-left">الرصيد المرحّل</th>
                  </tr>
                </thead>
                <tbody>
                  {openingPreview.treasuryRows.map((t) => (
                    <tr key={t.id} className="border-b border-[#1E3A8A]/30">
                      <td className="py-2 px-2 text-slate-300">{t.typeLabel}</td>
                      <td className="py-2 px-2 text-white font-semibold">{t.name}</td>
                      <td className="py-2 px-2 text-slate-300">{t.currency}</td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-emerald-400 font-bold">
                        {formatMoney(t.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* القسم 5: ترحيل المخزون */}
      {activeSection === "INVENTORY" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-3">
            <h3 className="text-sm font-bold text-white">
              جرد وأرصدة المخزون المرحّلة ({openingPreview.inventoryRows.length})
            </h3>
            <span className="text-xs font-mono tabular-nums font-bold text-[#C9A227]">
              إجمالي القيمة: {formatMoney(openingPreview.totalInventoryValue, baseCurrency)}
            </span>
          </div>
          {openingPreview.inventoryRows.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center">لا توجد أصناف مخزونية مسجلة.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="text-slate-400 border-b border-[#1E3A8A]/50">
                    <th className="py-2 px-2">الرمز</th>
                    <th className="py-2 px-2">الصنف</th>
                    <th className="py-2 px-2">السياسة</th>
                    <th className="py-2 px-2 text-left">الكمية</th>
                    <th className="py-2 px-2 text-left">التكلفة</th>
                    <th className="py-2 px-2 text-left">القيمة الإجمالية</th>
                  </tr>
                </thead>
                <tbody>
                  {openingPreview.inventoryRows.map((inv) => (
                    <tr key={inv.id} className="border-b border-[#1E3A8A]/30">
                      <td className="py-2 px-2 font-mono text-[#C9A227]">{inv.code || "—"}</td>
                      <td className="py-2 px-2 text-white font-semibold">{inv.name}</td>
                      <td className="py-2 px-2 text-slate-300">{inv.valuationMethod}</td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-white">
                        {inv.quantity}
                      </td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-slate-300">
                        {formatMoney(inv.unitCost)}
                      </td>
                      <td className="py-2 px-2 text-left font-mono tabular-nums text-emerald-400 font-bold">
                        {formatMoney(inv.totalValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* القسم 6: سجل الإغلاقات السابقة من Supabase */}
      {activeSection === "LOGS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[#C9A227]" />
              سجل السنوات المالية المغلقة ({closingsLog.length})
            </h3>
          </div>

          {closingsLog.length === 0 ? (
            <div className="text-xs text-slate-400 py-8 text-center">
              لم يتم تسجيل أي عمليات إغلاق سنة مالية سابقة لهذه المنشأة حتى الآن.
            </div>
          ) : (
            <div className="space-y-3">
              {closingsLog.map((rec) => {
                const isExpanded = expandedClosingId === rec.id;
                const entries = selectedLogEntries[rec.id] || [];
                return (
                  <div
                    key={rec.id}
                    className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleClosingDetails(rec.id)}
                      className="w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-right hover:bg-[#1E3A8A]/20 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-black text-white flex items-center gap-2">
                          <span>السنة المالية: {rec.fiscal_year_label}</span>
                          <span className="text-xs font-mono text-[#C9A227]">
                            ({rec.period_start} ← {rec.period_end})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400">
                          الحالة: {rec.is_closed ? "مغلقة" : rec.status} · أُغلقت بواسطة:{" "}
                          {rec.closed_by || "—"}
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-left">
                          <div className="text-[10px] text-slate-400">صافي النتيجة</div>
                          <div className="text-xs font-mono tabular-nums font-black text-[#C9A227]">
                            {formatMoney(Number(rec.net_profit) || 0, rec.currency)}
                          </div>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-[#1E3A8A]/60 p-4 space-y-3 bg-[#081326]">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div>
                            <span className="text-slate-400">الإيرادات: </span>
                            <span className="font-mono text-emerald-400 font-bold">
                              {formatMoney(Number(rec.total_revenue) || 0)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">المصروفات: </span>
                            <span className="font-mono text-amber-400 font-bold">
                              {formatMoney(Number(rec.total_expenses) || 0)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400">ملاحظات: </span>
                            <span className="text-slate-200">{rec.notes || "—"}</span>
                          </div>
                        </div>

                        {entries.length > 0 && (
                          <div className="space-y-2 pt-2">
                            <div className="text-xs font-bold text-[#C9A227]">
                              قيود الإقفال المسجلة ({entries.length}):
                            </div>
                            {entries.map((ent) => (
                              <div
                                key={ent.id}
                                className="p-3 rounded-lg bg-[#112240] border border-[#1E3A8A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                              >
                                <div>
                                  <span className="font-mono text-[#C9A227] font-bold">
                                    {ent.entry_number}
                                  </span>{" "}
                                  — <span className="text-white">{ent.description}</span>
                                </div>
                                <div className="font-mono tabular-nums text-emerald-400 font-bold shrink-0">
                                  مدين/دائن: {formatMoney(Number(ent.total_debit) || 0)}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. نافذة تأكيد إغلاق السنة المالية الخطير (Mobile Friendly) */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-[#112240] border border-rose-500/50 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#1E3A8A]/60 pb-3">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" />
                <div>
                  <h2 className="text-base font-black text-white">
                    تأكيد إغلاق السنة المالية {fiscalYearLabel}
                  </h2>
                  <p className="text-xs text-slate-400">
                    سيتم إقفال الفترة ({periodStart} ← {periodEnd}) وترحيل الأرصدة للسنة الجديدة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-3 py-1.5 rounded-lg bg-[#0A192F] text-slate-300 text-xs font-bold hover:text-white"
              >
                إلغاء
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">حساب ملخص الدخل</label>
                  <select
                    value={incomeSummaryAccountId}
                    onChange={(e) => setIncomeSummaryAccountId(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    {equityAccounts.length === 0 ? (
                      <option value="390101">390101 — ملخص الدخل</option>
                    ) : (
                      equityAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.code} — {acc.nameAr}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">حساب الأرباح المحتجزة</label>
                  <select
                    value={retainedAccountId}
                    onChange={(e) => setRetainedAccountId(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    {equityAccounts.length === 0 ? (
                      <option value="320101">320101 — الأرباح المحتجزة</option>
                    ) : (
                      equityAccounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.code} — {acc.nameAr}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">بداية السنة الجديدة</label>
                  <input
                    type="date"
                    value={nextYearStart}
                    onChange={(e) => setNextYearStart(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2.5 text-xs font-bold text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">نهاية السنة الجديدة</label>
                  <input
                    type="date"
                    value={nextYearEnd}
                    onChange={(e) => setNextYearEnd(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2.5 text-xs font-bold text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">ملاحظات الإغلاق</label>
                <input
                  type="text"
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="مثال: إغلاق السنة المالية بعد الجرد النهائي والمراجعة"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <label className="flex items-start gap-2.5 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmAcknowledged}
                  onChange={(e) => setConfirmAcknowledged(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#C9A227]"
                />
                <span className="text-xs text-slate-200 leading-relaxed">
                  أقر بمراجعة صافي الربح ({formatMoney(periodAnalysis.netProfit, baseCurrency)})
                  والأرصدة الافتتاحية وأوافق على قفل الفترة ومنع تعديل قيودها.
                </span>
              </label>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-rose-300">
                  اكتب كلمة <span className="font-mono text-white">إغلاق</span> للتأكيد النهائي:
                </label>
                <input
                  type="text"
                  value={confirmKeyword}
                  onChange={(e) => setConfirmKeyword(e.target.value)}
                  placeholder="إغلاق"
                  className="w-full bg-[#0A192F] border border-rose-500/50 rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-rose-400"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0A192F] text-slate-300 text-xs font-bold border border-[#1E3A8A]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={isExecuting || confirmKeyword.trim() !== "إغلاق" || !confirmAcknowledged}
                onClick={handleConfirmFiscalClosing}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-black transition-colors"
              >
                {isExecuting ? "جاري تنفيذ الإغلاق..." : "تأكيد إغلاق السنة المالية نهائياً"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
