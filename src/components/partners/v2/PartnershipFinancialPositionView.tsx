import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Lock,
  Unlock,
  Save,
  Printer,
  RefreshCw,
  Plus,
  Trash2,
  Scale,
  TrendingUp,
  BarChart3,
  Wallet,
  FileSpreadsheet,
  History,
  X,
  Info,
} from "lucide-react";
import {
  PARTNERSHIP_YEARS,
  DEFAULT_SHARE_VALUES,
  DEFAULT_SALARY_EXPENSES,
  DEFAULT_RENT_EXPENSE,
  DEFAULT_MANAGEMENT_FEE_PERCENT,
  StatementType,
  PartnershipFiscalYear,
  PartnershipPartner,
  PartnershipCapitalEntry,
  PartnershipWithdrawal,
  PartnershipFinancialStatement,
  PartnershipProfitShare,
  PartnershipAuditLogEntry,
  TradingStatementData,
  IncomeStatementData,
  BalanceSheetData,
  CashFlowData,
  getActivePartnershipSlug,
  fetchPartnershipFiscalYears,
  upsertPartnershipFiscalYear,
  fetchPartnershipPartners,
  fetchPartnershipCapitalEntries,
  fetchPartnershipWithdrawals,
  fetchPartnershipFinancialStatements,
  upsertPartnershipFinancialStatement,
  fetchPartnershipProfitShares,
  fetchPartnershipAuditLog,
  closePartnershipFiscalYear,
  reopenPartnershipFiscalYear,
  createEmptyTradingData,
  createEmptyIncomeData,
  createEmptyBalanceSheetData,
  createEmptyCashFlowData,
  computeTradingStatement,
  computeIncomeStatement,
  computeBalanceSheet,
  computeCashFlow,
  computeFinancialAnalysis,
  formatYER,
  formatPercent,
  isOwnerRole,
} from "../../../services/partnershipV2Service";
import { universalPrint } from "../../../utils/printHelper";

interface PartnershipFinancialPositionViewProps {
  activeSlug?: string;
  companyName?: string;
  currentUser?: { name?: string; role?: string } | null;
}

const STATEMENT_TABS: Array<{ id: StatementType; label: string; icon: React.ElementType }> = [
  { id: "trading", label: "المتاجرة", icon: FileSpreadsheet },
  { id: "income", label: "الأرباح والخسائر", icon: TrendingUp },
  { id: "balance_sheet", label: "الميزانية العمومية", icon: Scale },
  { id: "cash_flow", label: "التدفقات النقدية", icon: Wallet },
  { id: "financial_analysis", label: "التحليل المالي", icon: BarChart3 },
];

const AUDIT_ACTION_LABELS: Record<string, string> = {
  SAVE_STATEMENT: "حفظ قائمة مالية",
  CLOSE_FISCAL_YEAR: "إقفال سنة مالية",
  REOPEN_FISCAL_YEAR: "إعادة فتح سنة مالية",
  ADD_WITHDRAWAL: "إضافة مسحوبات",
  DELETE_WITHDRAWAL: "حذف مسحوبات",
  RECALCULATE_PROFIT_SHARES: "إعادة حساب توزيع الأرباح",
  MARK_PROFIT_PAID: "تحديد حصة كمصروفة",
  MARK_PROFIT_UNPAID: "إلغاء صرف حصة",
};

export const PartnershipFinancialPositionView: React.FC<
  PartnershipFinancialPositionViewProps
> = ({ activeSlug: propSlug, companyName = "مجموعة بن زياد", currentUser }) => {
  const activeSlug = propSlug || getActivePartnershipSlug();
  const actorName = currentUser?.name || "إدارة الشراكة";
  const canReopen = isOwnerRole(currentUser?.role);

  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [activeStatement, setActiveStatement] = useState<StatementType>("trading");

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [fiscalYears, setFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [partners, setPartners] = useState<PartnershipPartner[]>([]);
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [withdrawals, setWithdrawals] = useState<PartnershipWithdrawal[]>([]);
  const [statements, setStatements] = useState<PartnershipFinancialStatement[]>([]);
  const [profitShares, setProfitShares] = useState<PartnershipProfitShare[]>([]);
  const [auditLogs, setAuditLogs] = useState<PartnershipAuditLogEntry[]>([]);

  // Editable draft states for selectedYear
  const [shareValueDraft, setShareValueDraft] = useState<number>(
    DEFAULT_SHARE_VALUES[2026]
  );
  const [openingRetainedDraft, setOpeningRetainedDraft] = useState<number>(0);
  const [tradingDraft, setTradingDraft] = useState<TradingStatementData>(
    createEmptyTradingData()
  );
  const [incomeDraft, setIncomeDraft] = useState<IncomeStatementData>(
    createEmptyIncomeData({ fiscal_year: 2026 })
  );
  const [balanceDraft, setBalanceDraft] = useState<BalanceSheetData>(
    createEmptyBalanceSheetData([], [], 2026)
  );
  const [cashFlowDraft, setCashFlowDraft] = useState<CashFlowData>(
    createEmptyCashFlowData()
  );

  // Modals
  const [isCloseModalOpen, setIsCloseModalOpen] = useState(false);
  const [closeNotes, setCloseNotes] = useState("");
  const [isReopenModalOpen, setIsReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");
  const [showAuditDrawer, setShowAuditDrawer] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  };

  // Scroll lock for modals
  useEffect(() => {
    if (!isCloseModalOpen && !isReopenModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsCloseModalOpen(false);
        setIsReopenModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow || "";
      document.body.style.touchAction = prevTouchAction || "";
      window.removeEventListener("keydown", onKey);
    };
  }, [isCloseModalOpen, isReopenModalOpen]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [fyRows, pRows, capRows, wdRows, stRows, psRows, logRows] =
        await Promise.all([
          fetchPartnershipFiscalYears(activeSlug),
          fetchPartnershipPartners(activeSlug),
          fetchPartnershipCapitalEntries(activeSlug),
          fetchPartnershipWithdrawals(activeSlug),
          fetchPartnershipFinancialStatements(activeSlug),
          fetchPartnershipProfitShares(activeSlug),
          fetchPartnershipAuditLog(activeSlug),
        ]);

      setFiscalYears(fyRows);
      setPartners(pRows);
      setCapitalEntries(capRows);
      setWithdrawals(wdRows);
      setStatements(stRows);
      setProfitShares(psRows);
      setAuditLogs(logRows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء جلب بيانات الشراكة."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  const currentFiscalYear = useMemo<PartnershipFiscalYear>(() => {
    const found = fiscalYears.find((y) => Number(y.fiscal_year) === selectedYear);
    if (found) return found;
    return {
      tenant_slug: activeSlug,
      fiscal_year: selectedYear,
      status: "open",
      share_value: DEFAULT_SHARE_VALUES[selectedYear] ?? 5_000_000,
      salary_expense: DEFAULT_SALARY_EXPENSES[selectedYear] ?? 0,
      rent_expense: DEFAULT_RENT_EXPENSE,
      management_fee_percent: DEFAULT_MANAGEMENT_FEE_PERCENT,
      management_fee_amount: 0,
      opening_retained_earnings: 0,
      net_profit: 0,
      closing_retained_earnings: 0,
    };
  }, [fiscalYears, selectedYear, activeSlug]);

  const isClosed = currentFiscalYear.status === "closed";

  const yearWithdrawalsTotal = useMemo(
    () =>
      withdrawals
        .filter((w) => Number(w.fiscal_year) === selectedYear)
        .reduce((s, w) => s + Number(w.amount || 0), 0),
    [withdrawals, selectedYear]
  );

  // Sync draft state whenever year or fetched data updates
  useEffect(() => {
    setShareValueDraft(
      Number(currentFiscalYear.share_value ?? DEFAULT_SHARE_VALUES[selectedYear] ?? 0)
    );
    setOpeningRetainedDraft(Number(currentFiscalYear.opening_retained_earnings ?? 0));

    const tradingRow = statements.find(
      (s) => Number(s.fiscal_year) === selectedYear && s.statement_type === "trading"
    );
    const loadedTrading = tradingRow?.data
      ? { ...createEmptyTradingData(), ...(tradingRow.data as Partial<TradingStatementData>) }
      : createEmptyTradingData();
    setTradingDraft(loadedTrading);

    const tradingCalc = computeTradingStatement(loadedTrading);

    const incomeRow = statements.find(
      (s) => Number(s.fiscal_year) === selectedYear && s.statement_type === "income"
    );
    const loadedIncome: IncomeStatementData = incomeRow?.data
      ? {
          ...createEmptyIncomeData(currentFiscalYear, tradingCalc.gross_profit),
          ...(incomeRow.data as Partial<IncomeStatementData>),
          expenses: Array.isArray((incomeRow.data as any).expenses)
            ? (incomeRow.data as any).expenses
            : createEmptyIncomeData(currentFiscalYear, tradingCalc.gross_profit).expenses,
        }
      : createEmptyIncomeData(currentFiscalYear, tradingCalc.gross_profit);
    setIncomeDraft(loadedIncome);

    const incomeCalc = computeIncomeStatement(loadedIncome);

    const balanceRow = statements.find(
      (s) => Number(s.fiscal_year) === selectedYear && s.statement_type === "balance_sheet"
    );
    const baseBalance = createEmptyBalanceSheetData(
      partners,
      capitalEntries,
      selectedYear,
      Number(currentFiscalYear.opening_retained_earnings || 0),
      incomeCalc.net_profit,
      yearWithdrawalsTotal
    );
    const loadedBalance: BalanceSheetData = balanceRow?.data
      ? {
          ...baseBalance,
          ...(balanceRow.data as Partial<BalanceSheetData>),
          partner_capitals: Array.isArray((balanceRow.data as any).partner_capitals)
            ? (balanceRow.data as any).partner_capitals
            : baseBalance.partner_capitals,
        }
      : baseBalance;
    setBalanceDraft(loadedBalance);

    const cfRow = statements.find(
      (s) => Number(s.fiscal_year) === selectedYear && s.statement_type === "cash_flow"
    );
    const loadedCf: CashFlowData = cfRow?.data
      ? { ...createEmptyCashFlowData(), ...(cfRow.data as Partial<CashFlowData>) }
      : createEmptyCashFlowData();
    setCashFlowDraft(loadedCf);
  }, [selectedYear, currentFiscalYear, statements, partners, capitalEntries, yearWithdrawalsTotal]);

  const computedTrading = useMemo(
    () => computeTradingStatement(tradingDraft),
    [tradingDraft]
  );

  const computedIncome = useMemo(
    () => computeIncomeStatement(incomeDraft),
    [incomeDraft]
  );

  const computedBalance = useMemo(
    () => computeBalanceSheet(balanceDraft),
    [balanceDraft]
  );

  const computedCashFlow = useMemo(
    () => computeCashFlow(cashFlowDraft),
    [cashFlowDraft]
  );

  const computedAnalysis = useMemo(
    () =>
      computeFinancialAnalysis({
        trading: computedTrading,
        income: computedIncome,
        balance: computedBalance,
        partners,
        capitalEntries,
        profitShares,
        fiscalYear: selectedYear,
      }),
    [
      computedTrading,
      computedIncome,
      computedBalance,
      partners,
      capitalEntries,
      profitShares,
      selectedYear,
    ]
  );

  const yearAuditLogs = useMemo(
    () => auditLogs.filter((l) => Number(l.fiscal_year) === selectedYear),
    [auditLogs, selectedYear]
  );

  const handleSaveYearMeta = async () => {
    if (isClosed) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await upsertPartnershipFiscalYear(activeSlug, {
        fiscal_year: selectedYear,
        status: currentFiscalYear.status,
        share_value: shareValueDraft,
        salary_expense: incomeDraft.salary_expense,
        rent_expense: incomeDraft.rent_expense,
        management_fee_percent: incomeDraft.management_fee_percent,
        management_fee_amount: computedIncome.management_fee_amount,
        opening_retained_earnings: openingRetainedDraft,
        net_profit: computedIncome.net_profit,
        closing_retained_earnings: openingRetainedDraft + computedIncome.net_profit,
      });
      await loadAllData();
      showToast(`تم حفظ معلمات السنة المالية ${selectedYear} بنجاح.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "فشل حفظ معلمات السنة المالية.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveActiveStatement = async () => {
    if (isClosed) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      if (activeStatement === "trading") {
        await upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: selectedYear,
            statement_type: "trading",
            data: computedTrading,
            total_debit: computedTrading.total_debit,
            total_credit: computedTrading.total_credit,
            is_balanced: computedTrading.is_balanced,
          },
          actorName
        );
      } else if (activeStatement === "income") {
        await upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: selectedYear,
            statement_type: "income",
            data: computedIncome,
            total_debit: computedIncome.total_debit,
            total_credit: computedIncome.total_credit,
            is_balanced: computedIncome.is_balanced,
          },
          actorName
        );
        await upsertPartnershipFiscalYear(activeSlug, {
          fiscal_year: selectedYear,
          status: currentFiscalYear.status,
          share_value: shareValueDraft,
          salary_expense: computedIncome.salary_expense,
          rent_expense: computedIncome.rent_expense,
          management_fee_percent: computedIncome.management_fee_percent,
          management_fee_amount: computedIncome.management_fee_amount,
          opening_retained_earnings: openingRetainedDraft,
          net_profit: computedIncome.net_profit,
          closing_retained_earnings: openingRetainedDraft + computedIncome.net_profit,
        });
      } else if (activeStatement === "balance_sheet") {
        await upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: selectedYear,
            statement_type: "balance_sheet",
            data: computedBalance,
            total_debit: computedBalance.total_debit,
            total_credit: computedBalance.total_credit,
            is_balanced: computedBalance.is_balanced,
          },
          actorName
        );
      } else if (activeStatement === "cash_flow") {
        await upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: selectedYear,
            statement_type: "cash_flow",
            data: computedCashFlow,
            total_debit: computedCashFlow.total_debit,
            total_credit: computedCashFlow.total_credit,
            is_balanced: computedCashFlow.is_balanced,
          },
          actorName
        );
      } else if (activeStatement === "financial_analysis") {
        await upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: selectedYear,
            statement_type: "financial_analysis",
            data: computedAnalysis,
            total_debit: 0,
            total_credit: 0,
            is_balanced: true,
          },
          actorName
        );
      }

      await loadAllData();
      const label =
        STATEMENT_TABS.find((t) => t.id === activeStatement)?.label || activeStatement;
      showToast(`تم حفظ قائمة «${label}» لسنة ${selectedYear} في قاعدة البيانات بنجاح.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "فشل حفظ القائمة المالية.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCloseYear = async () => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const { nextYearUpdated } = await closePartnershipFiscalYear({
        activeSlug,
        fiscalYear: selectedYear,
        netProfit: computedIncome.net_profit,
        openingRetainedEarnings: openingRetainedDraft,
        managementFeeAmount: computedIncome.management_fee_amount,
        salaryExpense: computedIncome.salary_expense,
        rentExpense: computedIncome.rent_expense,
        managementFeePercent: computedIncome.management_fee_percent,
        shareValue: shareValueDraft,
        actorName,
        notes: closeNotes.trim() || undefined,
      });
      setIsCloseModalOpen(false);
      setCloseNotes("");
      await loadAllData();
      showToast(
        nextYearUpdated
          ? `تم إقفال سنة ${selectedYear} وترحيل الأرباح المدورة إلى سنة ${nextYearUpdated} بنجاح.`
          : `تم إقفال سنة ${selectedYear} بنجاح وأصبحت للقراءة فقط.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "فشل إقفال السنة المالية.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReopenYear = async () => {
    if (!reopenReason.trim()) {
      setErrorMsg("يرجى كتابة سبب إعادة فتح السنة المالية قبل التأكيد.");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await reopenPartnershipFiscalYear({
        activeSlug,
        fiscalYear: selectedYear,
        reason: reopenReason.trim(),
        actorName,
      });
      setIsReopenModalOpen(false);
      setReopenReason("");
      await loadAllData();
      showToast(`تمت إعادة فتح السنة المالية ${selectedYear} وتسجيل السبب في سجل التدقيق.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "فشل إعادة فتح السنة المالية.");
    } finally {
      setSaving(false);
    }
  };

  const handlePrintTab = () => {
    universalPrint("partnership-v2-statement-print");
  };

  const addExpenseLine = () => {
    if (isClosed) return;
    setIncomeDraft((prev) => ({
      ...prev,
      expenses: [
        ...prev.expenses,
        { id: `exp_${Date.now()}`, label: "بند مصروف جديد", amount: 0 },
      ],
    }));
  };

  const updateExpenseLine = (id: string, patch: { label?: string; amount?: number }) => {
    if (isClosed) return;
    setIncomeDraft((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const removeExpenseLine = (id: string) => {
    if (isClosed) return;
    setIncomeDraft((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  const updatePartnerCapitalLine = (index: number, amount: number) => {
    if (isClosed) return;
    setBalanceDraft((prev) => ({
      ...prev,
      partner_capitals: prev.partner_capitals.map((c, idx) =>
        idx === index ? { ...c, amount } : c
      ),
    }));
  };

  const numInput = (
    value: number,
    onChange: (val: number) => void,
    disabled = isClosed
  ) => (
    <input
      type="number"
      step="any"
      disabled={disabled}
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => onChange(Number(e.target.value || 0))}
      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-sm font-mono tabular-nums text-white disabled:opacity-60 disabled:cursor-not-allowed"
    />
  );

  const activeTabLabel =
    STATEMENT_TABS.find((t) => t.id === activeStatement)?.label || "المركز المالي";

  return (
    <div
      className="space-y-5 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      {/* Toast */}
      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-emerald-300 hover:text-white cursor-pointer px-1"
            aria-label="إخفاء الإشعار"
          >
            ✕
          </button>
        </div>
      )}

      {/* Explicit Error Banner (No Silent Failure) */}
      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div>خطأ في الاتصال بقاعدة البيانات (Supabase)</div>
              <div className="font-normal text-rose-100/90 leading-relaxed">{errorMsg}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadAllData()}
            className="min-h-[34px] px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-100 text-xs font-bold shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Top Controls Bar: Year Selector + Status + Actions */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 md:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-300 ml-1">السنة المالية:</span>
            {PARTNERSHIP_YEARS.map((yr) => {
              const fy = fiscalYears.find((y) => Number(y.fiscal_year) === yr);
              const yrClosed = fy?.status === "closed";
              const isSelected = selectedYear === yr;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-black font-mono tabular-nums inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                      : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/70 hover:border-[#C9A227]/60 hover:text-white"
                  }`}
                >
                  <span>{yr}</span>
                  {yrClosed ? (
                    <Lock className={`w-3.5 h-3.5 ${isSelected ? "text-[#0A192F]" : "text-rose-400"}`} />
                  ) : (
                    <Unlock className={`w-3.5 h-3.5 ${isSelected ? "text-[#0A192F]" : "text-emerald-400"}`} />
                  )}
                </button>
              );
            })}

            <span
              className={`px-3 py-1.5 rounded-lg text-xs font-black border inline-flex items-center gap-1.5 ${
                isClosed
                  ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                  : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
              }`}
            >
              {isClosed ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>{isClosed ? "مقفلة (للقراءة فقط)" : "مفتوحة للتحرير"}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAllData()}
              disabled={loading}
              className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAuditDrawer((prev) => !prev)}
              className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <History className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>سجل التدقيق ({yearAuditLogs.length})</span>
            </button>

            <button
              type="button"
              onClick={() => handlePrintTab()}
              className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>طباعة / PDF</span>
            </button>

            {!isClosed ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleSaveActiveStatement()}
                  disabled={saving || loading}
                  className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? "جاري الحفظ..." : "حفظ القائمة"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCloseModalOpen(true)}
                  disabled={saving || loading}
                  className="min-h-[38px] px-3.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/50 text-rose-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>إقفال السنة {selectedYear}</span>
                </button>
              </>
            ) : canReopen ? (
              <button
                type="button"
                onClick={() => setIsReopenModalOpen(true)}
                disabled={saving}
                className="min-h-[38px] px-3.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/50 text-amber-200 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>إعادة فتح السنة (للمالك)</span>
              </button>
            ) : null}
          </div>
        </div>

        {/* Year Parameters Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-[#1E3A8A]/40">
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">
              قيمة السهم ({selectedYear})
            </label>
            {numInput(shareValueDraft, setShareValueDraft)}
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">
              راتب الشريك بدر (مصروف)
            </label>
            {numInput(incomeDraft.salary_expense, (val) =>
              setIncomeDraft((prev) => ({ ...prev, salary_expense: val }))
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">
              مصروف الإيجار السنوي
            </label>
            {numInput(incomeDraft.rent_expense, (val) =>
              setIncomeDraft((prev) => ({ ...prev, rent_expense: val }))
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">
              نسبة مكافأة الإدارة (%)
            </label>
            {numInput(incomeDraft.management_fee_percent, (val) =>
              setIncomeDraft((prev) => ({ ...prev, management_fee_percent: val }))
            )}
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">
              أرباح مدوّرة افتتاحية
            </label>
            {numInput(openingRetainedDraft, setOpeningRetainedDraft)}
          </div>
          <div className="flex flex-col justify-between bg-[#0A192F] border border-[#C9A227]/40 rounded-lg p-2.5">
            <span className="text-[10px] font-bold text-[#C9A227]">مبلغ مكافأة الإدارة</span>
            <span className="text-sm font-black font-mono tabular-nums text-white">
              {formatYER(computedIncome.management_fee_amount)} ر.ي
            </span>
            {!isClosed && (
              <button
                type="button"
                onClick={() => void handleSaveYearMeta()}
                className="text-[10px] font-bold text-[#C9A227] hover:underline text-right cursor-pointer mt-0.5"
              >
                حفظ المعلمات
              </button>
            )}
          </div>
        </div>

        {isClosed && currentFiscalYear.closed_at && (
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0 text-rose-400" />
            <span>
              أُقفلت هذه السنة في{" "}
              <strong className="font-mono tabular-nums">
                {String(currentFiscalYear.closed_at).slice(0, 16).replace("T", " ")}
              </strong>
              {" · "}الأرباح المدوّرة الختامية:{" "}
              <strong className="font-mono tabular-nums">
                {formatYER(currentFiscalYear.closing_retained_earnings)} ر.ي
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Audit Log Panel (Collapsible) */}
      {showAuditDrawer && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#C9A227]" />
              <span>سجل التدقيق للسنة {selectedYear}</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowAuditDrawer(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              إخفاء
            </button>
          </div>
          {yearAuditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">لا توجد سجلات تدقيق لهذه السنة بعد.</p>
          ) : (
            <div className="overflow-x-auto border border-[#1E3A8A]/40 rounded-xl">
              <table className="w-full text-right text-xs min-w-[640px]">
                <thead className="bg-[#0A192F] text-[#C9A227]">
                  <tr>
                    <th className="py-2 px-3">التاريخ</th>
                    <th className="py-2 px-3">الإجراء</th>
                    <th className="py-2 px-3">المنفّذ</th>
                    <th className="py-2 px-3">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                  {yearAuditLogs.map((log, i) => (
                    <tr key={log.id || i}>
                      <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap text-slate-400">
                        {log.created_at ? log.created_at.slice(0, 16).replace("T", " ") : "—"}
                      </td>
                      <td className="py-2 px-3 font-bold text-white whitespace-nowrap">
                        {AUDIT_ACTION_LABELS[log.action] || log.action}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">{log.actor || "—"}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-300">
                        {typeof log.details === "string"
                          ? log.details
                          : log.details
                          ? JSON.stringify(log.details)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Statement Tabs */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 p-1.5 rounded-xl flex flex-wrap gap-2 w-full lg:w-fit">
        {STATEMENT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeStatement === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveStatement(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs inline-flex items-center gap-2 border cursor-pointer transition-colors whitespace-nowrap ${
                active
                  ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                  : "text-slate-200 border-transparent font-bold hover:bg-[#0A192F] hover:text-white"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#0A192F]" : "text-[#C9A227]"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Statement Content (Printable Container) */}
      <div
        id="partnership-v2-statement-print"
        className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 md:p-6 space-y-5"
      >
        {/* Print-only Header */}
        <div className="hidden print:block border-b-2 border-[#0A192F] pb-3 mb-4 text-right">
          <h1 className="text-xl font-black text-slate-900">{companyName}</h1>
          <h2 className="text-base font-bold text-slate-700 mt-1">
            قائمة {activeTabLabel} — السنة المالية {selectedYear}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            الحالة: {isClosed ? "مقفلة" : "مفتوحة"} · قيمة السهم: {formatYER(shareValueDraft)} ر.ي
          </p>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-300 flex items-center justify-center gap-2">
            <RefreshCw className="w-5 h-5 text-[#C9A227] animate-spin" />
            <span>جاري تحميل بيانات السنة المالية {selectedYear} من Supabase...</span>
          </div>
        ) : (
          <>
            {/* TAB 1: TRADING */}
            {activeStatement === "trading" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-white">
                      حساب المتاجرة — سنة {selectedYear}
                    </h3>
                    <p className="text-xs text-slate-400">
                      حساب مجمل الربح تلقائياً من صافي المبيعات مطروحاً منه تكلفة البضاعة المباعة
                    </p>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 text-xs font-bold">
                    <span className="text-slate-400 ml-2">مجمل الربح:</span>
                    <span
                      className={`font-mono tabular-nums font-black ${
                        computedTrading.gross_profit < 0 ? "text-rose-400" : "text-emerald-400"
                      }`}
                    >
                      {formatYER(computedTrading.gross_profit)} ر.ي
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">بضاعة أول المدة</label>
                    {numInput(tradingDraft.opening_inventory, (v) =>
                      setTradingDraft((p) => ({ ...p, opening_inventory: v }))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">المشتريات</label>
                    {numInput(tradingDraft.purchases, (v) =>
                      setTradingDraft((p) => ({ ...p, purchases: v }))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">مردودات المشتريات</label>
                    {numInput(tradingDraft.purchase_returns, (v) =>
                      setTradingDraft((p) => ({ ...p, purchase_returns: v }))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">المبيعات</label>
                    {numInput(tradingDraft.sales, (v) =>
                      setTradingDraft((p) => ({ ...p, sales: v }))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">مردودات المبيعات</label>
                    {numInput(tradingDraft.sales_returns, (v) =>
                      setTradingDraft((p) => ({ ...p, sales_returns: v }))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">بضاعة آخر المدة</label>
                    {numInput(tradingDraft.closing_inventory, (v) =>
                      setTradingDraft((p) => ({ ...p, closing_inventory: v }))
                    )}
                  </div>
                </div>

                {/* Trading Summary */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                    <div className="text-[11px] text-slate-400">صافي المبيعات</div>
                    <div className="text-base font-black font-mono tabular-nums text-white mt-1">
                      {formatYER(computedTrading.net_sales)}
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                    <div className="text-[11px] text-slate-400">صافي المشتريات</div>
                    <div className="text-base font-black font-mono tabular-nums text-white mt-1">
                      {formatYER(computedTrading.net_purchases)}
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                    <div className="text-[11px] text-slate-400">تكلفة البضاعة المباعة</div>
                    <div className="text-base font-black font-mono tabular-nums text-amber-300 mt-1">
                      {formatYER(computedTrading.cogs)}
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#C9A227]/50 rounded-xl p-3.5">
                    <div className="text-[11px] text-[#C9A227]">مجمل الربح / (الخسارة)</div>
                    <div
                      className={`text-base font-black font-mono tabular-nums mt-1 ${
                        computedTrading.gross_profit < 0 ? "text-rose-400" : "text-emerald-400"
                      }`}
                    >
                      {formatYER(computedTrading.gross_profit)}
                    </div>
                  </div>
                </div>

                {!isClosed && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setIncomeDraft((p) => ({
                          ...p,
                          revenues: computedTrading.gross_profit,
                        }));
                        setActiveStatement("income");
                        showToast("تم نقل مجمل الربح إلى قائمة الأرباح والخسائر.");
                      }}
                      className="min-h-[38px] px-4 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold cursor-pointer"
                    >
                      ترحيل مجمل الربح إلى قائمة الدخل ←
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <span>
                    إجمالي المدين:{" "}
                    <strong className="font-mono tabular-nums text-white">
                      {formatYER(computedTrading.total_debit)}
                    </strong>
                  </span>
                  <span>
                    إجمالي الدائن:{" "}
                    <strong className="font-mono tabular-nums text-white">
                      {formatYER(computedTrading.total_credit)}
                    </strong>
                  </span>
                  <span
                    className={`font-black ${
                      computedTrading.is_balanced ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {computedTrading.is_balanced ? "✓ متوازنة" : "⚠ غير متوازنة"}
                  </span>
                </div>
              </div>
            )}

            {/* TAB 2: INCOME STATEMENT */}
            {activeStatement === "income" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-white">
                      قائمة الأرباح والخسائر (الدخل) — سنة {selectedYear}
                    </h3>
                    <p className="text-xs text-slate-400">
                      مكافأة الإدارة ({incomeDraft.management_fee_percent}%) تُحسب تلقائياً من الربح بعد الراتب والإيجار والمصروفات التشغيلية
                    </p>
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 text-xs font-bold">
                    <span className="text-slate-400 ml-2">صافي الربح:</span>
                    <span
                      className={`font-mono tabular-nums font-black ${
                        computedIncome.net_profit < 0 ? "text-rose-400" : "text-emerald-400"
                      }`}
                    >
                      {formatYER(computedIncome.net_profit)} ر.ي
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">
                      مجمل الربح / الإيرادات الرئيسية
                    </label>
                    {numInput(incomeDraft.revenues, (v) =>
                      setIncomeDraft((p) => ({ ...p, revenues: v }))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-300">إيرادات أخرى</label>
                    {numInput(incomeDraft.other_revenues, (v) =>
                      setIncomeDraft((p) => ({ ...p, other_revenues: v }))
                    )}
                  </div>
                </div>

                {/* Operating Expenses List */}
                <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-[#C9A227]">المصروفات التشغيلية والإدارية</h4>
                    {!isClosed && (
                      <button
                        type="button"
                        onClick={() => addExpenseLine()}
                        className="min-h-[34px] px-3 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>إضافة بند</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {incomeDraft.expenses.map((exp) => (
                      <div key={exp.id} className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-7 md:col-span-8">
                          <input
                            type="text"
                            disabled={isClosed}
                            value={exp.label}
                            onChange={(e) => updateExpenseLine(exp.id, { label: e.target.value })}
                            className="w-full min-h-[38px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white disabled:opacity-60"
                          />
                        </div>
                        <div className="col-span-4 md:col-span-3">
                          {numInput(exp.amount, (val) =>
                            updateExpenseLine(exp.id, { amount: val })
                          )}
                        </div>
                        <div className="col-span-1 flex justify-center">
                          {!isClosed && (
                            <button
                              type="button"
                              onClick={() => removeExpenseLine(exp.id)}
                              aria-label="حذف البند"
                              className="min-w-[34px] min-h-[34px] rounded-lg text-rose-400 hover:bg-rose-500/20 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Income Breakdown */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                    <div className="text-[11px] text-slate-400">إجمالي الإيرادات</div>
                    <div className="text-base font-black font-mono tabular-nums text-emerald-400 mt-1">
                      {formatYER(computedIncome.total_revenues)}
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                    <div className="text-[11px] text-slate-400">الراتب + الإيجار + التشغيلية</div>
                    <div className="text-base font-black font-mono tabular-nums text-rose-300 mt-1">
                      {formatYER(
                        computedIncome.total_operating_expenses +
                          computedIncome.salary_expense +
                          computedIncome.rent_expense
                      )}
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                    <div className="text-[11px] text-slate-400">الربح قبل مكافأة الإدارة</div>
                    <div className="text-base font-black font-mono tabular-nums text-white mt-1">
                      {formatYER(computedIncome.profit_before_mgmt_fee)}
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                    <div className="text-[11px] text-slate-400">
                      مكافأة الإدارة ({computedIncome.management_fee_percent}%)
                    </div>
                    <div className="text-base font-black font-mono tabular-nums text-amber-300 mt-1">
                      {formatYER(computedIncome.management_fee_amount)}
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#C9A227]/60 rounded-xl p-3.5 col-span-2 lg:col-span-1">
                    <div className="text-[11px] text-[#C9A227]">صافي الربح القابل للتوزيع</div>
                    <div
                      className={`text-base font-black font-mono tabular-nums mt-1 ${
                        computedIncome.net_profit < 0 ? "text-rose-400" : "text-emerald-400"
                      }`}
                    >
                      {formatYER(computedIncome.net_profit)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: BALANCE SHEET */}
            {activeStatement === "balance_sheet" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-white">
                      الميزانية العمومية — كما في 31/12/{selectedYear}
                    </h3>
                    <p className="text-xs text-slate-400">
                      تتحقق تلقائياً من توازن الأصول = الالتزامات + حقوق الملكية
                    </p>
                  </div>
                  <div
                    className={`px-3.5 py-2 rounded-xl border text-xs font-black ${
                      computedBalance.is_balanced
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                        : "bg-rose-500/15 border-rose-500/40 text-rose-300"
                    }`}
                  >
                    {computedBalance.is_balanced
                      ? "✓ الميزانية متوازنة"
                      : `⚠ فرق التوازن: ${formatYER(computedBalance.balance_diff)} ر.ي`}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  {/* Assets Column */}
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-3">
                    <h4 className="text-sm font-black text-[#C9A227] border-b border-[#1E3A8A]/50 pb-2">
                      الأصول (Assets)
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">النقدية والصندوق</label>
                        {numInput(balanceDraft.cash, (v) =>
                          setBalanceDraft((p) => ({ ...p, cash: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">البنك / الحسابات الجارية</label>
                        {numInput(balanceDraft.bank, (v) =>
                          setBalanceDraft((p) => ({ ...p, bank: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">المخزون</label>
                        {numInput(balanceDraft.inventory, (v) =>
                          setBalanceDraft((p) => ({ ...p, inventory: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">الذمم المدينة</label>
                        {numInput(balanceDraft.receivables, (v) =>
                          setBalanceDraft((p) => ({ ...p, receivables: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">الأصول الثابتة</label>
                        {numInput(balanceDraft.fixed_assets, (v) =>
                          setBalanceDraft((p) => ({ ...p, fixed_assets: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">أصول أخرى</label>
                        {numInput(balanceDraft.other_assets, (v) =>
                          setBalanceDraft((p) => ({ ...p, other_assets: v }))
                        )}
                      </div>
                    </div>
                    <div className="pt-3 border-t border-[#1E3A8A]/60 flex items-center justify-between text-sm font-black">
                      <span className="text-slate-200">إجمالي الأصول:</span>
                      <span className="font-mono tabular-nums text-emerald-400">
                        {formatYER(computedBalance.total_assets)} ر.ي
                      </span>
                    </div>
                  </div>

                  {/* Liabilities & Equity Column */}
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-4">
                    <h4 className="text-sm font-black text-[#C9A227] border-b border-[#1E3A8A]/50 pb-2">
                      الالتزامات وحقوق الملكية (Liabilities & Equity)
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">الذمم الدائنة</label>
                        {numInput(balanceDraft.payables, (v) =>
                          setBalanceDraft((p) => ({ ...p, payables: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">دين الشراكة لبدر</label>
                        {numInput(balanceDraft.badr_debt, (v) =>
                          setBalanceDraft((p) => ({ ...p, badr_debt: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">التزامات أخرى</label>
                        {numInput(balanceDraft.other_liabilities, (v) =>
                          setBalanceDraft((p) => ({ ...p, other_liabilities: v }))
                        )}
                      </div>
                    </div>

                    {/* Partner Capitals */}
                    <div className="space-y-2 border-t border-[#1E3A8A]/40 pt-3">
                      <div className="text-xs font-bold text-slate-300">
                        رأس مال الشركاء المساهم (حتى {selectedYear})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {balanceDraft.partner_capitals.map((line, idx) => (
                          <div key={`${line.partner_name}-${idx}`} className="space-y-1">
                            <label className="text-[11px] text-slate-400 truncate block">
                              {line.partner_name}
                            </label>
                            {numInput(line.amount, (v) =>
                              updatePartnerCapitalLine(idx, v)
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 border-t border-[#1E3A8A]/40 pt-3">
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">أرباح مدوّرة افتتاحية</label>
                        {numInput(balanceDraft.opening_retained_earnings, (v) =>
                          setBalanceDraft((p) => ({ ...p, opening_retained_earnings: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">صافي ربح السنة</label>
                        {numInput(balanceDraft.net_profit, (v) =>
                          setBalanceDraft((p) => ({ ...p, net_profit: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">يُخصم: المسحوبات</label>
                        {numInput(balanceDraft.withdrawals_deduction, (v) =>
                          setBalanceDraft((p) => ({ ...p, withdrawals_deduction: v }))
                        )}
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs text-slate-300">حقوق ملكية أخرى</label>
                        {numInput(balanceDraft.other_equity, (v) =>
                          setBalanceDraft((p) => ({ ...p, other_equity: v }))
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#1E3A8A]/60 flex items-center justify-between text-sm font-black">
                      <span className="text-slate-200">إجمالي الالتزامات + حقوق الملكية:</span>
                      <span className="font-mono tabular-nums text-[#C9A227]">
                        {formatYER(computedBalance.total_liabilities_and_equity)} ر.ي
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: CASH FLOW */}
            {activeStatement === "cash_flow" && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-black text-white">
                    قائمة التدفقات النقدية — سنة {selectedYear}
                  </h3>
                  <p className="text-xs text-slate-400">
                    التدفقات التشغيلية والاستثمارية والتمويلية والرصيد النقدي الختامي
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-3">
                    <h4 className="text-xs font-black text-[#C9A227]">الأنشطة التشغيلية</h4>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-300">مقبوضات تشغيلية</label>
                      {numInput(cashFlowDraft.operating_inflows, (v) =>
                        setCashFlowDraft((p) => ({ ...p, operating_inflows: v }))
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-300">مدفوعات تشغيلية</label>
                      {numInput(cashFlowDraft.operating_outflows, (v) =>
                        setCashFlowDraft((p) => ({ ...p, operating_outflows: v }))
                      )}
                    </div>
                    <div className="text-xs font-bold flex justify-between pt-2 border-t border-[#1E3A8A]/40">
                      <span className="text-slate-400">صافي التشغيلي:</span>
                      <span
                        className={`font-mono tabular-nums ${
                          computedCashFlow.net_operating < 0 ? "text-rose-400" : "text-emerald-400"
                        }`}
                      >
                        {formatYER(computedCashFlow.net_operating)}
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-3">
                    <h4 className="text-xs font-black text-[#C9A227]">الأنشطة الاستثمارية</h4>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-300">مقبوضات استثمارية</label>
                      {numInput(cashFlowDraft.investing_inflows, (v) =>
                        setCashFlowDraft((p) => ({ ...p, investing_inflows: v }))
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-300">مدفوعات استثمارية</label>
                      {numInput(cashFlowDraft.investing_outflows, (v) =>
                        setCashFlowDraft((p) => ({ ...p, investing_outflows: v }))
                      )}
                    </div>
                    <div className="text-xs font-bold flex justify-between pt-2 border-t border-[#1E3A8A]/40">
                      <span className="text-slate-400">صافي الاستثماري:</span>
                      <span
                        className={`font-mono tabular-nums ${
                          computedCashFlow.net_investing < 0 ? "text-rose-400" : "text-emerald-400"
                        }`}
                      >
                        {formatYER(computedCashFlow.net_investing)}
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-3">
                    <h4 className="text-xs font-black text-[#C9A227]">الأنشطة التمويلية</h4>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-300">مقبوضات تمويلية (مساهمات)</label>
                      {numInput(cashFlowDraft.financing_inflows, (v) =>
                        setCashFlowDraft((p) => ({ ...p, financing_inflows: v }))
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-300">مدفوعات تمويلية (مسحوبات/أرباح)</label>
                      {numInput(cashFlowDraft.financing_outflows, (v) =>
                        setCashFlowDraft((p) => ({ ...p, financing_outflows: v }))
                      )}
                    </div>
                    <div className="text-xs font-bold flex justify-between pt-2 border-t border-[#1E3A8A]/40">
                      <span className="text-slate-400">صافي التمويلي:</span>
                      <span
                        className={`font-mono tabular-nums ${
                          computedCashFlow.net_financing < 0 ? "text-rose-400" : "text-emerald-400"
                        }`}
                      >
                        {formatYER(computedCashFlow.net_financing)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-1">
                    <label className="text-xs text-slate-400">رصيد النقدية أول المدة</label>
                    {numInput(cashFlowDraft.opening_cash, (v) =>
                      setCashFlowDraft((p) => ({ ...p, opening_cash: v }))
                    )}
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-col justify-center">
                    <div className="text-xs text-slate-400">صافي التغير في النقدية</div>
                    <div
                      className={`text-lg font-black font-mono tabular-nums mt-1 ${
                        computedCashFlow.net_change < 0 ? "text-rose-400" : "text-emerald-400"
                      }`}
                    >
                      {formatYER(computedCashFlow.net_change)} ر.ي
                    </div>
                  </div>
                  <div className="bg-[#0A192F] border border-[#C9A227]/60 rounded-xl p-4 flex flex-col justify-center">
                    <div className="text-xs text-[#C9A227]">رصيد النقدية آخر المدة</div>
                    <div className="text-lg font-black font-mono tabular-nums text-white mt-1">
                      {formatYER(computedCashFlow.closing_cash)} ر.ي
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: FINANCIAL ANALYSIS */}
            {activeStatement === "financial_analysis" && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-black text-white">
                    التحليل المالي والنسب — سنة {selectedYear}
                  </h3>
                  <p className="text-xs text-slate-400">
                    نسب الربحية والسيولة والمديونية وعائد كل شريك على رأس المال (ROI) محسوبة آلياً
                  </p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: "هامش مجمل الربح", val: formatPercent(computedAnalysis.gross_margin_percent), color: "text-emerald-400" },
                    { label: "هامش صافي الربح", val: formatPercent(computedAnalysis.net_margin_percent), color: "text-[#C9A227]" },
                    { label: "نسبة التداول", val: computedAnalysis.current_ratio.toFixed(2), color: "text-sky-400" },
                    { label: "نسبة السيولة السريعة", val: computedAnalysis.quick_ratio.toFixed(2), color: "text-sky-300" },
                    { label: "نسبة المديونية للأصول", val: formatPercent(computedAnalysis.debt_ratio_percent), color: "text-amber-300" },
                    { label: "الدين لحقوق الملكية", val: formatPercent(computedAnalysis.debt_to_equity_percent), color: "text-amber-400" },
                    { label: "العائد على حقوق الملكية (ROE)", val: formatPercent(computedAnalysis.roe_percent), color: "text-emerald-400" },
                    { label: "العائد على الأصول (ROA)", val: formatPercent(computedAnalysis.roa_percent), color: "text-emerald-300" },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4"
                    >
                      <div className="text-xs text-slate-400">{kpi.label}</div>
                      <div className={`text-xl font-black font-mono tabular-nums mt-1 ${kpi.color}`}>
                        {kpi.val}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#1E3A8A]/60">
                    <h4 className="text-xs font-black text-[#C9A227]">
                      تحليل العائد على الاستثمار لكل شريك — سنة {selectedYear}
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs min-w-[680px]">
                      <thead className="bg-[#112240] text-[#C9A227]">
                        <tr>
                          <th className="py-2.5 px-3">الشريك</th>
                          <th className="py-2.5 px-3">الأسهم</th>
                          <th className="py-2.5 px-3">النسبة</th>
                          <th className="py-2.5 px-3">رأس المال التراكمي</th>
                          <th className="py-2.5 px-3">حصة الأرباح ({selectedYear})</th>
                          <th className="py-2.5 px-3">ROI %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                        {computedAnalysis.partner_roi.map((pr) => (
                          <tr key={pr.partner_name}>
                            <td className="py-2.5 px-3 font-bold text-white">{pr.partner_name}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums">{pr.shares}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-[#C9A227]">
                              {formatPercent(pr.share_percent)}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums">
                              {formatYER(pr.capital)}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400 font-bold">
                              {formatYER(pr.profit_share)}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums font-black text-[#C9A227]">
                              {formatPercent(pr.roi_percent)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Close Fiscal Year Modal */}
      {isCloseModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCloseModalOpen(false);
          }}
        >
          <div className="bg-[#112240] border border-rose-500/50 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain shadow-2xl">
            <div className="px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Lock className="w-5 h-5 text-rose-400" />
                <span>تأكيد إقفال السنة المالية {selectedYear}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCloseModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-200">
              <p className="leading-relaxed">
                عند إقفال السنة <strong className="font-mono">{selectedYear}</strong> ستتحول إلى
                حالة <strong className="text-rose-300">للقراءة فقط</strong>، وسيُرحّل صافي الأرباح
                المدوّرة تلقائياً كرصيد افتتاحي للسنة{" "}
                <strong className="font-mono">{selectedYear + 1}</strong> مع تسجيل العملية في سجل
                التدقيق.
              </p>
              <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">الأرباح المدوّرة الافتتاحية:</span>
                  <span className="font-mono tabular-nums font-bold">
                    {formatYER(openingRetainedDraft)} ر.ي
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">صافي ربح السنة ({selectedYear}):</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-400">
                    {formatYER(computedIncome.net_profit)} ر.ي
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#1E3A8A]/50 pt-2">
                  <span className="text-[#C9A227] font-bold">الرصيد المرحّل للسنة التالية:</span>
                  <span className="font-mono tabular-nums font-black text-[#C9A227]">
                    {formatYER(openingRetainedDraft + computedIncome.net_profit)} ر.ي
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-300">ملاحظات الإقفال (اختياري)</label>
                <textarea
                  rows={2}
                  value={closeNotes}
                  onChange={(e) => setCloseNotes(e.target.value)}
                  className="w-full p-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-white"
                  placeholder="مثال: تم اعتماد الحسابات من الجمعية العمومية..."
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCloseModalOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleConfirmCloseYear()}
                  className="min-h-[38px] px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black cursor-pointer disabled:opacity-60"
                >
                  {saving ? "جاري الإقفال..." : "تأكيد الإقفال والترحيل"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Fiscal Year Modal (Owner Only) */}
      {isReopenModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsReopenModalOpen(false);
          }}
        >
          <div className="bg-[#112240] border border-amber-500/50 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain shadow-2xl">
            <div className="px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Unlock className="w-5 h-5 text-[#C9A227]" />
                <span>إعادة فتح السنة المالية {selectedYear}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsReopenModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-300 leading-relaxed">
                إجراء إداري للمالك فقط. يرجى توضيح سبب إعادة فتح السنة المالية لتوثيقه في سجل
                التدقيق.
              </p>
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-200">سبب إعادة الفتح (إلزامي)</label>
                <textarea
                  rows={3}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  className="w-full p-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-white"
                  placeholder="مثال: تصحيح قيد جرد مخزون آخر المدة..."
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsReopenModalOpen(false)}
                  className="min-h-[38px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={saving || !reopenReason.trim()}
                  onClick={() => void handleConfirmReopenYear()}
                  className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black cursor-pointer disabled:opacity-60"
                >
                  {saving ? "جاري التنفيذ..." : "تأكيد إعادة الفتح"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
