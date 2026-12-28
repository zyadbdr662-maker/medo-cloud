import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  FileText,
  Printer,
  Share2,
  MessageCircle,
  Send,
  Mail,
  FileSpreadsheet,
  Wallet,
  ArrowDownLeft,
  Users,
  Briefcase,
  Edit3,
  Plus,
  CheckCircle2,
  LayoutGrid,
  RefreshCw,
  AlertCircle,
  Save,
  X,
  Scale,
} from "lucide-react";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { soundService } from "../../services/notificationSoundService";
import { universalPrint } from "../../utils/printHelper";
import { Partner, CurrencyCode, JournalEntry, ERPUser } from "../../types/erp";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  PARTNERSHIP_YEARS,
  PartnershipFiscalYear,
  PartnershipPartner,
  PartnershipCapitalEntry,
  PartnershipFinancialStatement,
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
  logPartnershipAudit,
  downloadPartnershipCsv,
} from "../../services/partnershipV2Service";

interface FinancialPositionTabProps {
  /** Legacy prop kept optional for backward compatibility — intentionally ignored in favor of Supabase */
  partners?: Partner[];
  displayCurrency?: CurrencyCode;
  onUpdatePartnersState?: (data: any) => void;
  journalEntries?: JournalEntry[];
  currentUser?: ERPUser;
  activeSlug?: string;
}

interface ExpenseRow {
  id: string;
  label: string;
  amount: number;
}

interface FinancialPositionYearState {
  year: number;
  hasDbStatement: boolean;
  sourceLabel: string;
  totalRevenue: number;
  totalAssets: number;
  totalLiabilities: number;
  payables: number;
  otherLiabilities: number;
  cash: number;
  bank: number;
  inventory: number;
  receivables: number;
  fixedAssets: number;
  otherAssets: number;
  capital: number;
  openingRetainedEarnings: number;
  netProfitOverride: number | null;
  expenses: ExpenseRow[];
}

const DEFAULT_EMPTY_YEAR = (year: number): FinancialPositionYearState => ({
  year,
  hasDbStatement: false,
  sourceLabel: "لا توجد قائمة محفوظة بعد",
  totalRevenue: 0,
  totalAssets: 0,
  totalLiabilities: 0,
  payables: 0,
  otherLiabilities: 0,
  cash: 0,
  bank: 0,
  inventory: 0,
  receivables: 0,
  fixedAssets: 0,
  otherAssets: 0,
  capital: 0,
  openingRetainedEarnings: 0,
  netProfitOverride: null,
  expenses: [],
});

const safeNum = (val: unknown): number => {
  const n = Number(val ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export const FinancialPositionTab: React.FC<FinancialPositionTabProps> = ({
  onUpdatePartnersState,
  journalEntries = [],
  currentUser,
  activeSlug,
}) => {
  const cleanSlug = useMemo(
    () => String(activeSlug || getActivePartnershipSlug()).trim().toLowerCase(),
    [activeSlug]
  );

  const actorName = currentUser?.name || "الإدارة المعتمدة";
  const tenantDetails = TenantIsolationService.getActiveTenantDetails();
  const companyName = tenantDetails?.nameAr || "المنشأة النشطة";

  const [selectedYear, setSelectedYear] = useState<number>(2025);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const [fiscalYears, setFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [dbPartners, setDbPartners] = useState<PartnershipPartner[]>([]);
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [dbStatements, setDbStatements] = useState<PartnershipFinancialStatement[]>([]);
  const [draftState, setDraftState] = useState<FinancialPositionYearState>(() =>
    DEFAULT_EMPTY_YEAR(2025)
  );

  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showAssets, setShowAssets] = useState<boolean>(true);
  const [showLiabilities, setShowLiabilities] = useState<boolean>(true);
  const [showExpenses, setShowExpenses] = useState<boolean>(true);

  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState<boolean>(false);
  const [newExpenseLabel, setNewExpenseLabel] = useState<string>("");
  const [newExpenseAmount, setNewExpenseAmount] = useState<string>("0");

  const [isConfirmPostOpen, setIsConfirmPostOpen] = useState<boolean>(false);

  const inFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!noticeMessage) return;
    const timer = window.setTimeout(() => setNoticeMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  // Body scroll lock cleanup for modals
  useEffect(() => {
    if (!isAddExpenseOpen && !isConfirmPostOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
    };
  }, [isAddExpenseOpen, isConfirmPostOpen]);

  const loadFromSupabase = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setErrorMessage(null);

    try {
      const [stmtRes, fyRes, pRes, capRes] = await Promise.all([
        sharedSupabaseClient
          .from("partnership_financial_statements")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_fiscal_years")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_partners")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("join_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_capital_entries")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: true }),
      ]);

      if (stmtRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب القوائم المالية", stmtRes.error));
      }
      if (fyRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب السنوات المالية", fyRes.error));
      }
      if (pRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب قائمة الشركاء", pRes.error));
      }
      if (capRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب مساهمات رأس المال", capRes.error));
      }

      if (!isMountedRef.current) return;
      setDbStatements((stmtRes.data || []) as PartnershipFinancialStatement[]);
      setFiscalYears((fyRes.data || []) as PartnershipFiscalYear[]);
      setDbPartners((pRes.data || []) as PartnershipPartner[]);
      setCapitalEntries((capRes.data || []) as PartnershipCapitalEntry[]);
    } catch (err) {
      if (!isMountedRef.current) return;
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      inFlightRef.current = false;
      if (isMountedRef.current) setLoading(false);
    }
  }, [cleanSlug]);

  useEffect(() => {
    void loadFromSupabase();
  }, [loadFromSupabase]);

  const availableYears = useMemo(() => {
    const s = new Set<number>([...PARTNERSHIP_YEARS]);
    fiscalYears.forEach((fy) => s.add(Number(fy.fiscal_year)));
    dbStatements.forEach((st) => s.add(Number(st.fiscal_year)));
    return Array.from(s).sort((a, b) => a - b);
  }, [fiscalYears, dbStatements]);

  const activePartners = useMemo(
    () => dbPartners.filter((p) => p.is_active !== false),
    [dbPartners]
  );

  const totalShares = useMemo(
    () => activePartners.reduce((sum, p) => sum + safeNum(p.shares), 0),
    [activePartners]
  );

  // Compute equity capital vs partner loan up to selected year
  const { cumulativeEquityCapital, cumulativePartnerLoans } = useMemo(() => {
    let eq = 0;
    let loans = 0;
    for (const c of capitalEntries) {
      if (Number(c.fiscal_year || 0) > selectedYear) continue;
      if (String(c.entry_type || "").toLowerCase() === "partner_loan") {
        loans += safeNum(c.amount);
      } else {
        eq += safeNum(c.amount);
      }
    }
    return { cumulativeEquityCapital: eq, cumulativePartnerLoans: loans };
  }, [capitalEntries, selectedYear]);

  // Build resolved year view state from Supabase statements & fiscal years
  const buildYearState = useCallback(
    (year: number): FinancialPositionYearState => {
      const fyRow = fiscalYears.find((fy) => fy.fiscal_year === year);
      const posStmt = dbStatements.find(
        (st) =>
          st.fiscal_year === year &&
          String(st.statement_type) === "financial_position"
      );
      const bsStmt = dbStatements.find(
        (st) => st.fiscal_year === year && String(st.statement_type) === "balance_sheet"
      );
      const incStmt = dbStatements.find(
        (st) => st.fiscal_year === year && String(st.statement_type) === "income"
      );

      if (posStmt && posStmt.data && typeof posStmt.data === "object") {
        const d = posStmt.data as Record<string, any>;
        const rawExpenses = Array.isArray(d.expenses)
          ? d.expenses.map((e: any, idx: number) => ({
              id: String(e?.id || `exp-${idx}`),
              label: String(e?.label || `بند مصروف ${idx + 1}`),
              amount: safeNum(e?.amount),
            }))
          : [];
        return {
          year,
          hasDbStatement: true,
          sourceLabel: "Supabase: financial_position",
          totalRevenue: safeNum(d.totalRevenue ?? d.revenues),
          totalAssets: safeNum(d.totalAssets ?? posStmt.total_debit),
          totalLiabilities: safeNum(d.totalLiabilities),
          payables: safeNum(d.payables),
          otherLiabilities: safeNum(d.otherLiabilities),
          cash: safeNum(d.cash),
          bank: safeNum(d.bank),
          inventory: safeNum(d.inventory),
          receivables: safeNum(d.receivables),
          fixedAssets: safeNum(d.fixedAssets),
          otherAssets: safeNum(d.otherAssets),
          capital: safeNum(d.capital ?? cumulativeEquityCapital),
          openingRetainedEarnings: safeNum(
            d.openingRetainedEarnings ?? fyRow?.opening_retained_earnings
          ),
          netProfitOverride:
            d.netProfit !== undefined ? safeNum(d.netProfit) : null,
          expenses: rawExpenses,
        };
      }

      if (bsStmt || incStmt || fyRow) {
        const bs = (bsStmt?.data || {}) as Record<string, any>;
        const inc = (incStmt?.data || {}) as Record<string, any>;

        const expenses: ExpenseRow[] = [];
        if (Array.isArray(inc.expenses)) {
          inc.expenses.forEach((e: any, idx: number) => {
            expenses.push({
              id: String(e?.id || `inc-exp-${idx}`),
              label: String(e?.label || `مصروف ${idx + 1}`),
              amount: safeNum(e?.amount),
            });
          });
        }
        const sal = safeNum(inc.salary_expense ?? fyRow?.salary_expense);
        if (sal > 0) expenses.push({ id: "salary_expense", label: "مصروف الرواتب والأجور", amount: sal });
        const rent = safeNum(inc.rent_expense ?? fyRow?.rent_expense);
        if (rent > 0) expenses.push({ id: "rent_expense", label: "مصروف الإيجار", amount: rent });
        const mgmt = safeNum(inc.management_fee_amount ?? fyRow?.management_fee_amount);
        if (mgmt > 0) expenses.push({ id: "management_fee", label: "نسبة الإدارة", amount: mgmt });

        const capFromBs = Array.isArray(bs.partner_capitals)
          ? bs.partner_capitals.reduce(
              (s: number, item: any) => s + safeNum(item?.amount),
              0
            )
          : 0;

        const payables = safeNum(bs.payables);
        const otherLiab = safeNum(bs.other_liabilities) + safeNum(bs.badr_debt);
        const sourceParts: string[] = [];
        if (bsStmt) sourceParts.push("balance_sheet");
        if (incStmt) sourceParts.push("income");
        if (fyRow && sourceParts.length === 0) sourceParts.push("fiscal_years");

        return {
          year,
          hasDbStatement: Boolean(bsStmt || incStmt),
          sourceLabel: `Supabase: ${sourceParts.join(" + ")}`,
          totalRevenue: safeNum(inc.revenues) + safeNum(inc.other_revenues),
          totalAssets: safeNum(bs.total_assets),
          totalLiabilities: payables + otherLiab,
          payables,
          otherLiabilities: otherLiab,
          cash: safeNum(bs.cash),
          bank: safeNum(bs.bank),
          inventory: safeNum(bs.inventory),
          receivables: safeNum(bs.receivables),
          fixedAssets: safeNum(bs.fixed_assets),
          otherAssets: safeNum(bs.other_assets),
          capital: capFromBs > 0 ? capFromBs : cumulativeEquityCapital,
          openingRetainedEarnings: safeNum(
            bs.opening_retained_earnings ?? fyRow?.opening_retained_earnings
          ),
          netProfitOverride:
            fyRow?.net_profit !== undefined ? safeNum(fyRow.net_profit) : null,
          expenses,
        };
      }

      return {
        ...DEFAULT_EMPTY_YEAR(year),
        capital: cumulativeEquityCapital,
      };
    },
    [fiscalYears, dbStatements, cumulativeEquityCapital]
  );

  useEffect(() => {
    setDraftState(buildYearState(selectedYear));
  }, [selectedYear, buildYearState]);

  const selectedFiscalYearRow = useMemo(
    () => fiscalYears.find((fy) => fy.fiscal_year === selectedYear) || null,
    [fiscalYears, selectedYear]
  );

  // Derived accounting totals
  const totalExpenses = useMemo(
    () => draftState.expenses.reduce((sum, e) => sum + safeNum(e.amount), 0),
    [draftState.expenses]
  );

  const computedNetProfit = useMemo(() => {
    if (draftState.expenses.length > 0 || draftState.totalRevenue > 0) {
      return draftState.totalRevenue - totalExpenses;
    }
    return draftState.netProfitOverride ?? safeNum(selectedFiscalYearRow?.net_profit);
  }, [draftState, totalExpenses, selectedFiscalYearRow]);

  const totalLiabilities = draftState.payables + draftState.otherLiabilities;
  const calculatedEquity =
    draftState.capital + draftState.openingRetainedEarnings + computedNetProfit;
  const itemizedAssetsSum =
    draftState.cash +
    draftState.bank +
    draftState.inventory +
    draftState.receivables +
    draftState.fixedAssets +
    draftState.otherAssets;
  const displayTotalAssets =
    itemizedAssetsSum > 0 ? itemizedAssetsSum : totalLiabilities + calculatedEquity;

  const handleSaveToSupabase = async () => {
    if (saving) return;
    setSaving(true);
    setErrorMessage(null);
    setNoticeMessage(null);

    const payloadData = {
      totalRevenue: draftState.totalRevenue,
      totalAssets: displayTotalAssets,
      totalLiabilities,
      payables: draftState.payables,
      otherLiabilities: draftState.otherLiabilities,
      cash: draftState.cash,
      bank: draftState.bank,
      inventory: draftState.inventory,
      receivables: draftState.receivables,
      fixedAssets: draftState.fixedAssets,
      otherAssets: draftState.otherAssets,
      capital: draftState.capital,
      openingRetainedEarnings: draftState.openingRetainedEarnings,
      netProfit: computedNetProfit,
      expenses: draftState.expenses,
    };

    const record = {
      tenant_slug: cleanSlug,
      fiscal_year: selectedYear,
      statement_type: "financial_position",
      data: payloadData,
      total_debit: displayTotalAssets,
      total_credit: totalLiabilities + calculatedEquity,
      is_balanced: Math.abs(displayTotalAssets - (totalLiabilities + calculatedEquity)) < 1,
    };

    try {
      const { error } = await sharedSupabaseClient
        .from("partnership_financial_statements")
        .upsert(record, { onConflict: "tenant_slug,fiscal_year,statement_type" });

      if (error) {
        const { data: existing, error: selErr } = await sharedSupabaseClient
          .from("partnership_financial_statements")
          .select("id")
          .eq("tenant_slug", cleanSlug)
          .eq("fiscal_year", selectedYear)
          .eq("statement_type", "financial_position")
          .maybeSingle();

        if (selErr) {
          throw new Error(formatPartnershipError("تعذر حفظ الموقف المالي", error));
        }
        if (existing?.id) {
          const upd = await sharedSupabaseClient
            .from("partnership_financial_statements")
            .update(record)
            .eq("tenant_slug", cleanSlug)
            .eq("id", existing.id);
          if (upd.error) {
            throw new Error(formatPartnershipError("تعذر تحديث الموقف المالي", upd.error));
          }
        } else {
          const ins = await sharedSupabaseClient
            .from("partnership_financial_statements")
            .insert(record);
          if (ins.error) {
            throw new Error(formatPartnershipError("تعذر إدراج الموقف المالي", ins.error));
          }
        }
      }

      await logPartnershipAudit(cleanSlug, {
        fiscal_year: selectedYear,
        action: "SAVE_FINANCIAL_POSITION",
        actor: actorName,
        details: {
          total_assets: displayTotalAssets,
          total_liabilities: totalLiabilities,
          equity: calculatedEquity,
          net_profit: computedNetProfit,
        },
      });

      try {
        soundService.playSound("SUCCESS_CHIME");
      } catch {
        // ignore audio errors
      }
      setNoticeMessage(`تم حفظ الموقف المالي للسنة ${selectedYear} في Supabase بنجاح.`);
      setIsEditing(false);
      await loadFromSupabase();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      if (isMountedRef.current) setSaving(false);
    }
  };

  const handleConfirmAddExpense = () => {
    const label = newExpenseLabel.trim();
    if (!label) {
      setErrorMessage("يرجى إدخال اسم بند المصروف.");
      return;
    }
    const amt = safeNum(newExpenseAmount);
    setDraftState((prev) => ({
      ...prev,
      expenses: [
        ...prev.expenses,
        { id: `custom-${Date.now()}`, label, amount: amt },
      ],
    }));
    setNewExpenseLabel("");
    setNewExpenseAmount("0");
    setIsAddExpenseOpen(false);
  };

  const handleExpenseAmountChange = (id: string, amount: number) => {
    setDraftState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, amount } : e)),
    }));
  };

  const handleRemoveExpense = (id: string) => {
    setDraftState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
    }));
  };

  const handleConfirmPostEntry = () => {
    if (!onUpdatePartnersState) {
      setErrorMessage("تعذر الترحيل إلى دفتر الأستاذ: دالة التحديث غير متصلة.");
      setIsConfirmPostOpen(false);
      return;
    }
    const jeNumber = `JE-FIN-${selectedYear}-${Date.now().toString().slice(-4)}`;
    const newJE: JournalEntry = {
      id: `je-fin-${Date.now()}`,
      entryNumber: jeNumber,
      date: `${selectedYear}-12-31`,
      period: `${selectedYear}-12`,
      type: "ADJUSTMENT",
      currency: "YER_SANAA",
      description: `ترحيل وإقفال الموقف المالي لسنة ${selectedYear} (${cleanSlug})`,
      lines: [
        {
          id: `l-1-${Date.now()}`,
          accountId: "110101",
          accountCode: "110101",
          accountNameAr: "إجمالي الأصول",
          accountName: "إجمالي الأصول",
          debit: displayTotalAssets,
          credit: 0,
          currency: "YER_SANAA",
          exchangeRate: 1,
        },
        {
          id: `l-2-${Date.now()}`,
          accountId: "210101",
          accountCode: "210101",
          accountNameAr: "الالتزامات",
          accountName: "الالتزامات",
          debit: 0,
          credit: totalLiabilities,
          currency: "YER_SANAA",
          exchangeRate: 1,
        },
        {
          id: `l-3-${Date.now()}`,
          accountId: "310101",
          accountCode: "310101",
          accountNameAr: "رأس المال",
          accountName: "رأس المال",
          debit: 0,
          credit: draftState.capital,
          currency: "YER_SANAA",
          exchangeRate: 1,
        },
        {
          id: `l-4-${Date.now()}`,
          accountId: "320101",
          accountCode: "320101",
          accountNameAr: "الأرباح المبقاة وصافي الربح",
          accountName: "الأرباح المبقاة وصافي الربح",
          debit: 0,
          credit: draftState.openingRetainedEarnings + computedNetProfit,
          currency: "YER_SANAA",
          exchangeRate: 1,
        },
      ],
      totalDebit: displayTotalAssets,
      totalCredit: totalLiabilities + calculatedEquity,
      isBalanced: Math.abs(displayTotalAssets - (totalLiabilities + calculatedEquity)) < 1,
      status: "POSTED",
      createdBy: actorName,
      createdAt: new Date().toISOString(),
      branchId: cleanSlug,
    };

    onUpdatePartnersState({ journalEntries: [newJE, ...journalEntries] });
    try {
      soundService.playSound("SUCCESS_CHIME");
    } catch {
      // ignore audio errors
    }
    setNoticeMessage(`تم ترحيل القيد ${jeNumber} بنجاح إلى دفتر الأستاذ.`);
    setIsConfirmPostOpen(false);
    setIsEditing(false);
  };

  const shareText = useMemo(
    () =>
      `الموقف المالي — ${companyName}\nالسنة المالية: ${selectedYear}\n\n- الإيرادات: ${formatYER(
        draftState.totalRevenue
      )} ر.ي\n- المصروفات: ${formatYER(totalExpenses)} ر.ي\n- صافي الربح: ${formatYER(
        computedNetProfit
      )} ر.ي\n- إجمالي الأصول: ${formatYER(displayTotalAssets)} ر.ي\n- إجمالي الالتزامات: ${formatYER(
        totalLiabilities
      )} ر.ي\n- حقوق الملكية: ${formatYER(calculatedEquity)} ر.ي`,
    [
      companyName,
      selectedYear,
      draftState.totalRevenue,
      totalExpenses,
      computedNetProfit,
      displayTotalAssets,
      totalLiabilities,
      calculatedEquity,
    ]
  );

  const handleExportCSV = () => {
    const rows: Array<Array<string | number>> = [
      ["السنة المالية", selectedYear],
      ["إجمالي الإيرادات", draftState.totalRevenue],
      ["إجمالي المصروفات", totalExpenses],
      ...draftState.expenses.map((e) => [`مصروف: ${e.label}`, e.amount]),
      ["صافي الربح", computedNetProfit],
      ["إجمالي الأصول", displayTotalAssets],
      ["إجمالي الالتزامات", totalLiabilities],
      ["رأس المال", draftState.capital],
      ["الأرباح المبقاة الافتتاحية", draftState.openingRetainedEarnings],
      ["حقوق الملكية", calculatedEquity],
    ];
    downloadPartnershipCsv(
      `الموقف_المالي_${selectedYear}_${cleanSlug}.csv`,
      ["البند", "المبلغ (ر.ي)"],
      rows
    );
    setNoticeMessage(`تم تصدير الموقف المالي لسنة ${selectedYear} بصيغة CSV.`);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 text-slate-100" dir="rtl">
      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/60 text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-rose-300 mb-0.5">خطأ في بيانات الموقف المالي</strong>
              <span>{errorMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadFromSupabase()}
            className="min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* Notice Banner */}
      {noticeMessage && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{noticeMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMessage(null)}
            className="text-emerald-300 hover:text-white p-1 cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Header & Year Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 p-4 md:p-6 rounded-xl shadow-lg shadow-black/20">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-3">
            <FileText className="w-7 h-7 text-[#C9A227] shrink-0" />
            <span>الموقف المالي والقوائم الختامية</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1.5">
            قراءة مباشرة من Supabase ({cleanSlug}) — المصدر: {draftState.sourceLabel}
          </p>
        </div>
        <div className="flex items-center gap-1.5 bg-[#0A192F] p-1.5 rounded-xl border border-[#1E3A8A]/50 flex-wrap">
          {availableYears.map((year) => (
            <button
              key={year}
              type="button"
              onClick={() => {
                setIsEditing(false);
                setSelectedYear(year);
              }}
              className={`min-h-[38px] px-3 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                selectedYear === year
                  ? "bg-[#C9A227] text-[#0A192F] font-black"
                  : "text-slate-200 hover:text-white hover:bg-[#112240]"
              }`}
            >
              {year}
            </button>
          ))}
        </div>
      </div>

      {/* Live Partners & Fiscal Year Metadata Banner */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div>
          <span className="text-slate-400 flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-[#C9A227]" /> الشركاء النشطون
          </span>
          <strong className="text-white font-mono text-sm mt-0.5 block">
            {activePartners.length} شريك ({totalShares} سهم)
          </strong>
        </div>
        <div>
          <span className="text-slate-400 block">قيمة السهم ({selectedYear})</span>
          <strong className="text-[#C9A227] font-mono text-sm mt-0.5 block">
            {formatYER(selectedFiscalYearRow?.share_value ?? 0)} ر.ي
          </strong>
        </div>
        <div>
          <span className="text-slate-400 block">رأس المال التراكمي (بدون قروض)</span>
          <strong className="text-emerald-400 font-mono text-sm mt-0.5 block">
            {formatYER(cumulativeEquityCapital)} ر.ي
          </strong>
          {cumulativePartnerLoans > 0 && (
            <span className="text-[10px] text-slate-400 font-mono block">
              الإجمالي مع القروض: {formatYER(cumulativeEquityCapital + cumulativePartnerLoans)} ر.ي
            </span>
          )}
        </div>
        <div>
          <span className="text-slate-400 flex items-center gap-1">
            <Scale className="w-3.5 h-3.5 text-amber-400" /> قروض الشركاء المنفصلة
          </span>
          <strong className="text-amber-300 font-mono text-sm mt-0.5 block">
            {formatYER(cumulativePartnerLoans)} ر.ي
          </strong>
        </div>
      </div>

      {/* Action Buttons Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#112240] p-3 rounded-xl border border-[#1E3A8A]/50 print:hidden shadow-lg shadow-black/20">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadFromSupabase()}
            disabled={loading}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 text-xs font-bold rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50 text-slate-200 hover:text-white hover:bg-[#1E3A8A]/60 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isEditing) {
                setDraftState(buildYearState(selectedYear));
              }
              setIsEditing((prev) => !prev);
            }}
            className={`min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              isEditing
                ? "bg-amber-500 text-[#0A192F]"
                : "bg-[#0A192F] border border-[#1E3A8A]/50 text-[#C9A227] hover:bg-[#1E3A8A]/60"
            }`}
          >
            <Edit3 className="w-3.5 h-3.5 shrink-0" />
            <span>{isEditing ? "إلغاء التعديل" : "تعديل الأرقام"}</span>
          </button>

          {isEditing && (
            <>
              <button
                type="button"
                onClick={() => setIsAddExpenseOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-500 text-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>إضافة بند مصروف</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveToSupabase()}
                className="min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-black rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>{saving ? "جاري الحفظ..." : "حفظ في Supabase"}</span>
              </button>
            </>
          )}

          {onUpdatePartnersState && (
            <button
              type="button"
              onClick={() => setIsConfirmPostOpen(true)}
              className="min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-black rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-[#b59020] transition-colors whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>ترحيل القيد</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-bold rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50 text-slate-200 hover:text-white hover:bg-[#1E3A8A]/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>تخصيص الأقسام</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 inline-flex items-center gap-1">
            <Share2 className="w-4 h-4 text-[#C9A227]" /> مشاركة:
          </span>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            title="واتساب"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(
              typeof window !== "undefined" ? window.location.href : ""
            )}&text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            title="تيليجرام"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-sky-400 hover:bg-sky-600 hover:text-white rounded-lg transition-colors"
          >
            <Send className="w-4 h-4" />
          </a>
          <a
            href={`mailto:?subject=${encodeURIComponent(
              `الموقف المالي ${selectedYear} — ${companyName}`
            )}&body=${encodeURIComponent(shareText)}`}
            title="بريد إلكتروني"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-rose-400 hover:bg-rose-600 hover:text-white rounded-lg transition-colors"
          >
            <Mail className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => handleExportCSV()}
            title="تصدير CSV"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => universalPrint("printable-financial-position")}
            className="min-h-[40px] inline-flex items-center gap-2 px-3 bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 text-slate-200 hover:text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Settings */}
      {showSettings && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-xl shadow-lg shadow-black/20 flex flex-wrap items-center gap-4 md:gap-6 print:hidden">
          <span className="text-sm font-bold text-[#C9A227]">تخصيص عرض الأقسام:</span>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-200">
            <input
              type="checkbox"
              checked={showAssets}
              onChange={(e) => setShowAssets(e.target.checked)}
              className="w-4 h-4 rounded accent-[#C9A227]"
            />
            <span>إظهار الأصول</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-200">
            <input
              type="checkbox"
              checked={showLiabilities}
              onChange={(e) => setShowLiabilities(e.target.checked)}
              className="w-4 h-4 rounded accent-[#C9A227]"
            />
            <span>إظهار الخصوم وحقوق الملكية</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-200">
            <input
              type="checkbox"
              checked={showExpenses}
              onChange={(e) => setShowExpenses(e.target.checked)}
              className="w-4 h-4 rounded accent-[#C9A227]"
            />
            <span>إظهار المصروفات</span>
          </label>
        </div>
      )}

      {/* Empty State hint when no statement in DB for selected year */}
      {!loading && !draftState.hasDbStatement && !errorMessage && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
          <span>
            لا توجد قائمة مالية محفوظة للسنة {selectedYear} في جدول{" "}
            <code className="font-mono text-amber-300">partnership_financial_statements</code>{" "}
            لهذه المنشأة. يتم عرض القيم المتاحة من جدول السنوات المالية والمساهمات فقط، ويمكنك التعديل والحفظ مباشرة.
          </span>
        </div>
      )}

      {/* Financial Content */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 md:p-6 shadow-lg shadow-black/20 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">إجمالي الإيرادات</span>
            {isEditing ? (
              <input
                type="number"
                value={draftState.totalRevenue}
                onChange={(e) =>
                  setDraftState((prev) => ({
                    ...prev,
                    totalRevenue: safeNum(e.target.value),
                  }))
                }
                dir="ltr"
                className="w-full h-[40px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-3 font-mono text-base"
              />
            ) : (
              <span className="text-lg font-black font-mono tabular-nums text-emerald-400">
                {formatYER(draftState.totalRevenue)} ر.ي
              </span>
            )}
          </div>
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">إجمالي المصروفات</span>
            <span className="text-lg font-black text-rose-400 font-mono tabular-nums">
              {formatYER(totalExpenses)} ر.ي
            </span>
          </div>
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">صافي الربح</span>
            <span
              className={`text-lg font-black font-mono tabular-nums ${
                computedNetProfit < 0 ? "text-rose-400" : "text-emerald-400"
              }`}
            >
              {formatYER(computedNetProfit)} ر.ي
            </span>
          </div>
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">حقوق الملكية</span>
            <span
              className={`text-lg font-black font-mono tabular-nums ${
                calculatedEquity < 0 ? "text-rose-400" : "text-emerald-400"
              }`}
            >
              {formatYER(calculatedEquity)} ر.ي
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {showAssets && (
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#0A192F]">
              <div className="py-3 px-4 bg-[#0A192F] border-b border-[#1E3A8A] font-bold text-[#C9A227] flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#C9A227]" />
                <span>الأصول (Assets)</span>
              </div>
              <table className="w-full text-right text-xs">
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {[
                    { key: "cash", label: "النقدية بالصندوق" },
                    { key: "bank", label: "الأرصدة البنكية" },
                    { key: "inventory", label: "المخزون السلعي" },
                    { key: "receivables", label: "العملاء والمدينون" },
                    { key: "fixedAssets", label: "الأصول الثابتة" },
                    { key: "otherAssets", label: "أصول أخرى" },
                  ].map((item) => (
                    <tr key={item.key} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="p-2.5 text-slate-200">{item.label}</td>
                      <td className="p-2.5 font-mono tabular-nums text-white text-left">
                        {isEditing ? (
                          <input
                            type="number"
                            value={draftState[item.key as keyof FinancialPositionYearState] as number}
                            onChange={(e) =>
                              setDraftState((prev) => ({
                                ...prev,
                                [item.key]: safeNum(e.target.value),
                              }))
                            }
                            dir="ltr"
                            className="w-full h-[36px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-2 text-left"
                          />
                        ) : (
                          formatYER(
                            draftState[item.key as keyof FinancialPositionYearState] as number
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#112240] font-bold text-sm">
                    <td className="p-3 text-white">إجمالي الأصول</td>
                    <td className="p-3 font-mono tabular-nums text-sky-400 text-left">
                      {formatYER(displayTotalAssets)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {showLiabilities && (
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#0A192F]">
              <div className="py-3 px-4 bg-[#0A192F] border-b border-[#1E3A8A] font-bold text-[#C9A227] flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#C9A227]" />
                <span>الخصوم وحقوق الملكية</span>
              </div>
              <table className="w-full text-right text-xs">
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  <tr className="bg-[#112240]/50">
                    <td colSpan={2} className="p-2 font-bold text-slate-400">
                      الالتزامات (الخصوم):
                    </td>
                  </tr>
                  <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="p-2.5 text-slate-200">الموردون والدائنون</td>
                    <td className="p-2.5 font-mono tabular-nums text-white text-left">
                      {isEditing ? (
                        <input
                          type="number"
                          value={draftState.payables}
                          onChange={(e) =>
                            setDraftState((prev) => ({
                              ...prev,
                              payables: safeNum(e.target.value),
                            }))
                          }
                          dir="ltr"
                          className="w-full h-[36px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-2 text-left"
                        />
                      ) : (
                        formatYER(draftState.payables)
                      )}
                    </td>
                  </tr>
                  <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="p-2.5 text-slate-200">قروض وأرصدة دائنة أخرى</td>
                    <td className="p-2.5 font-mono tabular-nums text-white text-left">
                      {isEditing ? (
                        <input
                          type="number"
                          value={draftState.otherLiabilities}
                          onChange={(e) =>
                            setDraftState((prev) => ({
                              ...prev,
                              otherLiabilities: safeNum(e.target.value),
                            }))
                          }
                          dir="ltr"
                          className="w-full h-[36px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-2 text-left"
                        />
                      ) : (
                        formatYER(draftState.otherLiabilities)
                      )}
                    </td>
                  </tr>
                  <tr className="bg-[#112240]/50">
                    <td colSpan={2} className="p-2 font-bold text-slate-400">
                      حقوق الملكية:
                    </td>
                  </tr>
                  <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="p-2.5 text-slate-200">رأس المال</td>
                    <td className="p-2.5 font-mono tabular-nums text-white text-left">
                      {isEditing ? (
                        <input
                          type="number"
                          value={draftState.capital}
                          onChange={(e) =>
                            setDraftState((prev) => ({
                              ...prev,
                              capital: safeNum(e.target.value),
                            }))
                          }
                          dir="ltr"
                          className="w-full h-[36px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-2 text-left"
                        />
                      ) : (
                        formatYER(draftState.capital)
                      )}
                    </td>
                  </tr>
                  <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="p-2.5 text-slate-200">الأرباح المبقاة الافتتاحية</td>
                    <td className="p-2.5 font-mono tabular-nums text-white text-left">
                      {formatYER(draftState.openingRetainedEarnings)}
                    </td>
                  </tr>
                  <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="p-2.5 text-slate-200">صافي ربح السنة</td>
                    <td className="p-2.5 font-mono tabular-nums text-emerald-400 text-left">
                      {formatYER(computedNetProfit)}
                    </td>
                  </tr>
                  <tr className="bg-[#112240] font-bold text-sm">
                    <td className="p-3 text-white">إجمالي الخصوم وحقوق الملكية</td>
                    <td className="p-3 font-mono tabular-nums text-emerald-400 text-left">
                      {formatYER(totalLiabilities + calculatedEquity)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {showExpenses && (
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#0A192F]">
              <div className="py-3 px-4 bg-[#0A192F] border-b border-[#1E3A8A] font-bold text-[#C9A227] flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <ArrowDownLeft className="w-4 h-4 text-rose-400" />
                  <span>المصروفات التفصيلية</span>
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {draftState.expenses.length} بند
                </span>
              </div>
              <table className="w-full text-right text-xs">
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {draftState.expenses.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="p-6 text-center text-slate-400">
                        لا توجد بنود مصروفات مسجلة لهذه السنة.
                      </td>
                    </tr>
                  ) : (
                    draftState.expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="p-2.5 text-slate-200">
                          <div className="flex items-center justify-between gap-1">
                            <span>{exp.label}</span>
                            {isEditing && (
                              <button
                                type="button"
                                onClick={() => handleRemoveExpense(exp.id)}
                                className="text-rose-400 hover:text-rose-300 p-0.5 cursor-pointer"
                                title="إزالة البند"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="p-2.5 font-mono tabular-nums text-white text-left">
                          {isEditing ? (
                            <input
                              type="number"
                              value={exp.amount}
                              onChange={(e) =>
                                handleExpenseAmountChange(exp.id, safeNum(e.target.value))
                              }
                              dir="ltr"
                              className="w-full h-[36px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-2 text-left"
                            />
                          ) : (
                            formatYER(exp.amount)
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-[#112240] font-bold text-sm">
                    <td className="p-3 text-white">إجمالي المصروفات</td>
                    <td className="p-3 font-mono tabular-nums text-rose-400 text-left">
                      {formatYER(totalExpenses)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add Expense Modal */}
      {isAddExpenseOpen && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="إضافة بند مصروف جديد"
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
              <h3 className="text-sm font-black text-[#C9A227]">إضافة بند مصروف جديد</h3>
              <button
                type="button"
                onClick={() => setIsAddExpenseOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">اسم البند *</label>
                <input
                  type="text"
                  value={newExpenseLabel}
                  onChange={(e) => setNewExpenseLabel(e.target.value)}
                  placeholder="مثال: إيجار مستودع إضافي"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">المبلغ (ر.ي)</label>
                <input
                  type="number"
                  value={newExpenseAmount}
                  onChange={(e) => setNewExpenseAmount(e.target.value)}
                  dir="ltr"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-white font-mono focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddExpenseOpen(false)}
                className="min-h-[38px] px-4 rounded-lg text-xs font-bold bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleConfirmAddExpense()}
                className="min-h-[38px] px-4 rounded-lg text-xs font-black bg-[#C9A227] text-[#0A192F] hover:bg-[#b59020] cursor-pointer"
              >
                إضافة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Post Journal Entry Modal */}
      {isConfirmPostOpen && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد ترحيل قيد الموقف المالي"
        >
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <h3 className="text-sm font-black text-[#C9A227]">تأكيد ترحيل القيد المحاسبي</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              هل أنت متأكد من ترحيل قائمة الموقف المالي لسنة{" "}
              <strong className="text-white">{selectedYear}</strong> كقيد تسوية إلى دفتر الأستاذ؟
            </p>
            <div className="bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50 text-xs space-y-1 font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400">إجمالي الأصول (مدين):</span>
                <span className="text-sky-400">{formatYER(displayTotalAssets)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">الالتزامات + الحقوق (دائن):</span>
                <span className="text-emerald-400">
                  {formatYER(totalLiabilities + calculatedEquity)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmPostOpen(false)}
                className="min-h-[38px] px-4 rounded-lg text-xs font-bold bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleConfirmPostEntry()}
                className="min-h-[38px] px-4 rounded-lg text-xs font-black bg-[#C9A227] text-[#0A192F] hover:bg-[#b59020] cursor-pointer"
              >
                تأكيد الترحيل
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Layout */}
      <div id="printable-financial-position" className="hidden print:block bg-white text-black p-8 font-sans" dir="rtl">
        <div className="text-center border-b-2 border-black pb-4 mb-6">
          <h1 className="text-2xl font-black">{companyName}</h1>
          <h2 className="text-xl font-bold mt-2">الموقف المالي للعام {selectedYear}م</h2>
          <p className="text-xs text-gray-600 mt-1">المعرف: {cleanSlug}</p>
        </div>
        <table className="w-full border-collapse border border-black text-sm mb-6">
          <tbody>
            <tr className="bg-gray-100 font-bold">
              <td className="border border-black p-2">إجمالي الإيرادات</td>
              <td className="border border-black p-2 text-left font-mono">{formatYER(draftState.totalRevenue)} ر.ي</td>
            </tr>
            <tr className="bg-gray-100 font-bold">
              <td className="border border-black p-2">إجمالي المصروفات</td>
              <td className="border border-black p-2 text-left font-mono">{formatYER(totalExpenses)} ر.ي</td>
            </tr>
            <tr className="bg-gray-100 font-bold">
              <td className="border border-black p-2">صافي الربح</td>
              <td className="border border-black p-2 text-left font-mono">{formatYER(computedNetProfit)} ر.ي</td>
            </tr>
            <tr className="bg-gray-100 font-bold">
              <td className="border border-black p-2">إجمالي الأصول</td>
              <td className="border border-black p-2 text-left font-mono">{formatYER(displayTotalAssets)} ر.ي</td>
            </tr>
            <tr className="bg-gray-100 font-bold">
              <td className="border border-black p-2">إجمالي الالتزامات</td>
              <td className="border border-black p-2 text-left font-mono">{formatYER(totalLiabilities)} ر.ي</td>
            </tr>
            <tr className="bg-gray-100 font-bold">
              <td className="border border-black p-2">إجمالي حقوق الملكية</td>
              <td className="border border-black p-2 text-left font-mono">{formatYER(calculatedEquity)} ر.ي</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
