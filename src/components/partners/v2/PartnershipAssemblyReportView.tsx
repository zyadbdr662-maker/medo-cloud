import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Printer,
  Download,
  RefreshCw,
  FileBarChart2,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import {
  PARTNERSHIP_YEARS,
  DEFAULT_SHARE_VALUES,
  DEFAULT_TOTAL_SHARES,
  ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE,
  BADR_PARTNERSHIP_DEBT,
  PartnershipFiscalYear,
  PartnershipPartner,
  PartnershipCapitalEntry,
  PartnershipWithdrawal,
  PartnershipFinancialStatement,
  PartnershipProfitShare,
  TradingStatementData,
  IncomeStatementData,
  BalanceSheetData,
  CashFlowData,
  FinancialAnalysisData,
  getActivePartnershipSlug,
  fetchPartnershipFiscalYears,
  fetchPartnershipPartners,
  fetchPartnershipCapitalEntries,
  fetchPartnershipWithdrawals,
  fetchPartnershipFinancialStatements,
  fetchPartnershipProfitShares,
  buildPartnersSummaryRows,
  formatYER,
  formatPercent,
  downloadPartnershipCsv,
} from "../../../services/partnershipV2Service";
import { universalPrint } from "../../../utils/printHelper";

interface PartnershipAssemblyReportViewProps {
  activeSlug?: string;
  companyName?: string;
}

export const PartnershipAssemblyReportView: React.FC<
  PartnershipAssemblyReportViewProps
> = ({ activeSlug: propSlug, companyName = "مجموعة بن زياد" }) => {
  const activeSlug = propSlug || getActivePartnershipSlug();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fiscalYears, setFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [partners, setPartners] = useState<PartnershipPartner[]>([]);
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [withdrawals, setWithdrawals] = useState<PartnershipWithdrawal[]>([]);
  const [statements, setStatements] = useState<PartnershipFinancialStatement[]>([]);
  const [profitShares, setProfitShares] = useState<PartnershipProfitShare[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [fyRows, pRows, cRows, wRows, stRows, psRows] = await Promise.all([
        fetchPartnershipFiscalYears(activeSlug),
        fetchPartnershipPartners(activeSlug),
        fetchPartnershipCapitalEntries(activeSlug),
        fetchPartnershipWithdrawals(activeSlug),
        fetchPartnershipFinancialStatements(activeSlug),
        fetchPartnershipProfitShares(activeSlug),
      ]);
      setFiscalYears(fyRows);
      setPartners(pRows);
      setCapitalEntries(cRows);
      setWithdrawals(wRows);
      setStatements(stRows);
      setProfitShares(psRows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "تعذر تحميل بيانات تقرير الجمعية العمومية."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { rows: partnerRows, totalShares } = useMemo(
    () =>
      buildPartnersSummaryRows({
        partners,
        fiscalYears,
        capitalEntries,
        withdrawals,
        profitShares,
      }),
    [partners, fiscalYears, capitalEntries, withdrawals, profitShares]
  );

  const effectiveTotalShares = totalShares > 0 ? totalShares : DEFAULT_TOTAL_SHARES;

  const yearlyMatrix = useMemo(() => {
    let cumulativeCap = 0;
    return PARTNERSHIP_YEARS.map((yr) => {
      const fy = fiscalYears.find((y) => Number(y.fiscal_year) === yr);
      const yearCapital = capitalEntries
        .filter((c) => Number(c.fiscal_year) === yr)
        .reduce((s, c) => s + Number(c.amount || 0), 0);
      cumulativeCap += yearCapital;
      const yearWithdrawals = withdrawals
        .filter((w) => Number(w.fiscal_year) === yr)
        .reduce((s, w) => s + Number(w.amount || 0), 0);

      const trading = statements.find(
        (s) => Number(s.fiscal_year) === yr && s.statement_type === "trading"
      )?.data as Partial<TradingStatementData> | undefined;
      const income = statements.find(
        (s) => Number(s.fiscal_year) === yr && s.statement_type === "income"
      )?.data as Partial<IncomeStatementData> | undefined;
      const balance = statements.find(
        (s) => Number(s.fiscal_year) === yr && s.statement_type === "balance_sheet"
      );
      const balanceData = balance?.data as Partial<BalanceSheetData> | undefined;
      const cf = statements.find(
        (s) => Number(s.fiscal_year) === yr && s.statement_type === "cash_flow"
      )?.data as Partial<CashFlowData> | undefined;
      const analysis = statements.find(
        (s) => Number(s.fiscal_year) === yr && s.statement_type === "financial_analysis"
      )?.data as Partial<FinancialAnalysisData> | undefined;

      return {
        year: yr,
        status: fy?.status || "open",
        shareValue: Number(fy?.share_value ?? DEFAULT_SHARE_VALUES[yr] ?? 0),
        yearCapital,
        cumulativeCapital: cumulativeCap,
        yearWithdrawals,
        netSales: Number(trading?.net_sales ?? 0),
        grossProfit: Number(trading?.gross_profit ?? 0),
        salaryExpense: Number(fy?.salary_expense ?? income?.salary_expense ?? 0),
        rentExpense: Number(fy?.rent_expense ?? income?.rent_expense ?? 0),
        mgmtFee: Number(fy?.management_fee_amount ?? income?.management_fee_amount ?? 0),
        netProfit: Number(fy?.net_profit ?? income?.net_profit ?? 0),
        closingRetained: Number(fy?.closing_retained_earnings ?? 0),
        totalAssets: Number(balanceData?.total_assets ?? 0),
        totalLiabilities: Number(balanceData?.total_liabilities ?? 0),
        totalEquity: Number(balanceData?.total_equity ?? 0),
        isBalanced: Boolean(balance?.is_balanced),
        closingCash: Number(cf?.closing_cash ?? 0),
        grossMargin: Number(analysis?.gross_margin_percent ?? 0),
        netMargin: Number(analysis?.net_margin_percent ?? 0),
        currentRatio: Number(analysis?.current_ratio ?? 0),
        debtRatio: Number(analysis?.debt_ratio_percent ?? 0),
        roe: Number(analysis?.roe_percent ?? 0),
        roa: Number(analysis?.roa_percent ?? 0),
      };
    });
  }, [fiscalYears, capitalEntries, withdrawals, statements]);

  const executiveTotals = useMemo(() => {
    const totalCapital = partnerRows.reduce((s, r) => s + r.totalCapital, 0);
    const totalWithdrawals = partnerRows.reduce((s, r) => s + r.totalWithdrawals, 0);
    const totalProfits = yearlyMatrix.reduce((s, y) => s + y.netProfit, 0);
    const totalRecommended2027 =
      effectiveTotalShares * ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE;
    return {
      totalCapital,
      totalWithdrawals,
      totalProfits,
      totalRecommended2027,
    };
  }, [partnerRows, yearlyMatrix, effectiveTotalShares]);

  const handleExportCsv = () => {
    downloadPartnershipCsv(
      "تقرير_الجمعية_العمومية_2022_2026.csv",
      [
        "السنة",
        "الحالة",
        "قيمة السهم",
        "رأس المال المضاف",
        "رأس المال التراكمي",
        "مجمل الربح",
        "راتب بدر",
        "الإيجار",
        "مكافأة الإدارة",
        "صافي الربح",
        "المسحوبات",
        "الأصول",
        "الالتزامات",
        "حقوق الملكية",
        "النقدية الختامية",
      ],
      yearlyMatrix.map((y) => [
        y.year,
        y.status === "closed" ? "مقفلة" : "مفتوحة",
        y.shareValue,
        y.yearCapital,
        y.cumulativeCapital,
        y.grossProfit,
        y.salaryExpense,
        y.rentExpense,
        y.mgmtFee,
        y.netProfit,
        y.yearWithdrawals,
        y.totalAssets,
        y.totalLiabilities,
        y.totalEquity,
        y.closingCash,
      ])
    );
  };

  return (
    <div className="space-y-5 font-['Cairo','Tajawal',sans-serif]" dir="rtl">
      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="min-h-[34px] px-3 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-100 text-xs cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Action Bar */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
            <FileBarChart2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base md:text-lg font-black text-white">
              تقرير الجمعية العمومية الشامل (2022–2026) وتوصيات 2027
            </h2>
            <p className="text-xs text-slate-400">
              تقرير موحد جاهز للطباعة والعرض على الشركاء — مستمد مباشرة من قاعدة البيانات
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv()}
            className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>تصدير CSV</span>
          </button>
          <button
            type="button"
            onClick={() => universalPrint("partnership-v2-assembly-report-print")}
            className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة التقرير / PDF</span>
          </button>
        </div>
      </div>

      {/* Printable Report Body */}
      <div
        id="partnership-v2-assembly-report-print"
        className="space-y-6"
      >
        <div className="hidden print:block border-b-2 border-[#0A192F] pb-3 text-right">
          <h1 className="text-2xl font-black text-slate-900">{companyName}</h1>
          <h2 className="text-base font-bold text-slate-700 mt-1">
            التقرير المالي الشامل للجمعية العمومية (2022–2026) وتوصيات 2027
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            تاريخ الإصدار: {new Date().toISOString().slice(0, 10)}
          </p>
        </div>

        {/* 1. Executive Summary */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 md:p-5 space-y-4">
          <h3 className="text-sm font-black text-[#C9A227]">
            أولاً: الملخص التنفيذي للشراكة (2022–2026)
          </h3>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">إجمالي الأسهم</div>
              <div className="text-lg font-black font-mono tabular-nums text-[#C9A227] mt-1">
                {effectiveTotalShares}
              </div>
              <div className="text-[10px] text-slate-400">سهم (السهم = {formatPercent(100 / effectiveTotalShares)})</div>
            </div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">إجمالي رأس المال المساهم</div>
              <div className="text-lg font-black font-mono tabular-nums text-emerald-400 mt-1">
                {formatYER(executiveTotals.totalCapital)}
              </div>
              <div className="text-[10px] text-slate-400">ر.ي</div>
            </div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">إجمالي صافي الأرباح</div>
              <div className="text-lg font-black font-mono tabular-nums text-[#C9A227] mt-1">
                {formatYER(executiveTotals.totalProfits)}
              </div>
              <div className="text-[10px] text-slate-400">2022–2026</div>
            </div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
              <div className="text-[11px] text-slate-400">إجمالي المسحوبات</div>
              <div className="text-lg font-black font-mono tabular-nums text-rose-400 mt-1">
                {formatYER(executiveTotals.totalWithdrawals)}
              </div>
              <div className="text-[10px] text-slate-400">نقدية + عينية</div>
            </div>
            <div className="bg-[#0A192F] border border-[#C9A227]/60 rounded-xl p-3.5 col-span-2 lg:col-span-1">
              <div className="text-[11px] text-[#C9A227]">دين ثابت على الشراكة</div>
              <div className="text-lg font-black font-mono tabular-nums text-sky-400 mt-1">
                {formatYER(BADR_PARTNERSHIP_DEBT)}
              </div>
              <div className="text-[10px] text-slate-400">لبدر (لا يمنح أسهماً)</div>
            </div>
          </div>
        </section>

        {/* 2. Capital Evolution Table */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E3A8A]/60">
            <h3 className="text-sm font-black text-[#C9A227]">
              ثانياً: تطور رأس المال وقيمة السهم (2022–2026)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[700px]">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  <th className="py-2.5 px-3">السنة</th>
                  <th className="py-2.5 px-3">الحالة</th>
                  <th className="py-2.5 px-3">قيمة السهم (ر.ي)</th>
                  <th className="py-2.5 px-3">الإضافات السنوية</th>
                  <th className="py-2.5 px-3">رأس المال التراكمي</th>
                  <th className="py-2.5 px-3">المسحوبات السنوية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                {yearlyMatrix.map((y) => (
                  <tr key={y.year}>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-white">
                      {y.year}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                          y.status === "closed"
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        }`}
                      >
                        {y.status === "closed" ? "مقفلة" : "مفتوحة"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#C9A227] font-bold">
                      {formatYER(y.shareValue)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400">
                      {formatYER(y.yearCapital)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-white">
                      {formatYER(y.cumulativeCapital)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-rose-400">
                      {formatYER(y.yearWithdrawals)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Financial Statements Summary Matrix */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E3A8A]/60">
            <h3 className="text-sm font-black text-[#C9A227]">
              ثالثاً: ملخص القوائم المالية السنوية (2022–2026)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[920px]">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  <th className="py-2.5 px-3">السنة</th>
                  <th className="py-2.5 px-2">مجمل الربح</th>
                  <th className="py-2.5 px-2">راتب بدر</th>
                  <th className="py-2.5 px-2">الإيجار</th>
                  <th className="py-2.5 px-2">مكافأة الإدارة</th>
                  <th className="py-2.5 px-2">صافي الربح</th>
                  <th className="py-2.5 px-2">الأصول</th>
                  <th className="py-2.5 px-2">الالتزامات</th>
                  <th className="py-2.5 px-2">حقوق الملكية</th>
                  <th className="py-2.5 px-2">النقدية الختامية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                {yearlyMatrix.map((y) => (
                  <tr key={y.year}>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-white">
                      {y.year}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">{formatYER(y.grossProfit)}</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-rose-300">
                      {formatYER(y.salaryExpense)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-rose-300">
                      {formatYER(y.rentExpense)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-amber-300">
                      {formatYER(y.mgmtFee)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums font-black text-emerald-400">
                      {formatYER(y.netProfit)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">{formatYER(y.totalAssets)}</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">
                      {formatYER(y.totalLiabilities)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-[#C9A227]">
                      {formatYER(y.totalEquity)}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-sky-400">
                      {formatYER(y.closingCash)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 4. Financial Analysis Ratios */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E3A8A]/60">
            <h3 className="text-sm font-black text-[#C9A227]">
              رابعاً: مؤشرات ونسب التحليل المالي (2022–2026)
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[700px]">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  <th className="py-2.5 px-3">السنة</th>
                  <th className="py-2.5 px-3">هامش مجمل الربح</th>
                  <th className="py-2.5 px-3">هامش صافي الربح</th>
                  <th className="py-2.5 px-3">نسبة التداول</th>
                  <th className="py-2.5 px-3">نسبة المديونية</th>
                  <th className="py-2.5 px-3">ROE</th>
                  <th className="py-2.5 px-3">ROA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                {yearlyMatrix.map((y) => (
                  <tr key={y.year}>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-white">
                      {y.year}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400">
                      {formatPercent(y.grossMargin)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#C9A227]">
                      {formatPercent(y.netMargin)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-sky-400">
                      {y.currentRatio.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-amber-300">
                      {formatPercent(y.debtRatio)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400">
                      {formatPercent(y.roe)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-300">
                      {formatPercent(y.roa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Partners Balances + 2027 Recommendation */}
        <section className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E3A8A]/60 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              <span>خامساً: أرصدة الشركاء وتوصية الجمعية العمومية لعام 2027</span>
            </h3>
            <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                الزيادة المقترحة: {formatYER(ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE)} ر.ي لكل سهم
              </span>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[820px]">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  <th className="py-2.5 px-3">الشريك</th>
                  <th className="py-2.5 px-2">الأسهم</th>
                  <th className="py-2.5 px-2">النسبة</th>
                  <th className="py-2.5 px-3">المساهمة</th>
                  <th className="py-2.5 px-3">المسحوبات</th>
                  <th className="py-2.5 px-3">حصة الأرباح</th>
                  <th className="py-2.5 px-3">صافي المركز</th>
                  <th className="py-2.5 px-3">زيادة 2027 المقترحة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                {partnerRows.map((r) => (
                  <tr key={r.partner.id || r.partner.name}>
                    <td className="py-2.5 px-3 font-bold text-white">{r.partner.name}</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">{r.shares}</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-[#C9A227]">
                      {formatPercent(r.sharePercent)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400">
                      {formatYER(r.totalCapital)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-rose-400">
                      {formatYER(r.totalWithdrawals)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-[#C9A227]">
                      {formatYER(r.totalGrossProfit)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-white">
                      {formatYER(r.netPosition)}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-black text-emerald-400">
                      {formatYER(r.shares * ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE)} ر.ي
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#0A192F] border-t-2 border-[#C9A227]/60 font-black">
                <tr>
                  <td colSpan={7} className="py-3 px-3 text-white">
                    إجمالي الزيادة المقترحة في رأس المال لعام 2027 ({effectiveTotalShares} سهم ×{" "}
                    {formatYER(ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE)} ر.ي)
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-[#C9A227]">
                    {formatYER(executiveTotals.totalRecommended2027)} ر.ي
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="p-4 bg-[#0A192F]/70 border-t border-[#1E3A8A]/50 text-xs text-slate-300 leading-relaxed space-y-1.5">
            <div className="font-black text-[#C9A227]">نص التوصية المقترح لاعتماد الجمعية العمومية 2027:</div>
            <p>
              1. الموافقة على زيادة رأس مال الشراكة بمبلغ{" "}
              <strong className="font-mono tabular-nums text-white">
                {formatYER(ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE)} ر.ي
              </strong>{" "}
              لكل سهم (بإجمالي{" "}
              <strong className="font-mono tabular-nums text-[#C9A227]">
                {formatYER(executiveTotals.totalRecommended2027)} ر.ي
              </strong>
              ) لتعزيز الملاءة المالية والتوسع التشغيلي.
            </p>
            <p>
              2. تثبيت آلية احتساب مكافأة الإدارة بنسبة 10% من صافي الربح بعد خصم راتب الإدارة
              والإيجار والمصروفات التشغيلية.
            </p>
            <p>
              3. إثبات دين الشراكة المستحق للشريك بدر بمبلغ{" "}
              <strong className="font-mono tabular-nums text-white">
                {formatYER(BADR_PARTNERSHIP_DEBT)} ر.ي
              </strong>{" "}
              كالتزام مستقل لا يرتّب أسهماً إضافية.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
