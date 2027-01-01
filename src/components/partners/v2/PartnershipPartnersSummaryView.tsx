import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Calculator,
  FileText,
  MessageSquare,
  Download,
  Printer,
  ChevronDown,
  ChevronUp,
  Check,
} from "lucide-react";
import {
  PartnershipFiscalYear,
  PartnershipPartner,
  PartnershipCapitalEntry,
  PartnershipWithdrawal,
  PartnershipProfitShare,
  PartnerSummaryRow,
  getActivePartnershipSlug,
  fetchPartnershipFiscalYears,
  fetchPartnershipPartners,
  fetchPartnershipCapitalEntries,
  fetchPartnershipWithdrawals,
  fetchPartnershipProfitShares,
  recalculateProfitDistributions,
  markProfitSharePaid,
  buildPartnersSummaryRows,
  formatYER,
  formatPercent,
  downloadPartnershipCsv,
  DEFAULT_TOTAL_SHARES,
  isSalimPartnerName,
  SALIM_ADVANCE_RENT_CONTRIBUTION,
} from "../../../services/partnershipV2Service";
import { universalPrint } from "../../../utils/printHelper";
import { PartnerStatementModal } from "./PartnerStatementModal";
import { PartnerMessageModal } from "./PartnerMessageModal";

interface PartnershipPartnersSummaryViewProps {
  activeSlug?: string;
  companyName?: string;
  currentUser?: { name?: string; role?: string } | null;
}

export const PartnershipPartnersSummaryView: React.FC<
  PartnershipPartnersSummaryViewProps
> = ({ activeSlug: propSlug, companyName = "مجموعة بن زياد", currentUser }) => {
  const activeSlug = propSlug || getActivePartnershipSlug();
  const actorName = currentUser?.name || "إدارة الشراكة";

  const [loading, setLoading] = useState(true);
  const [recalculating, setRecalculating] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [fiscalYears, setFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [partners, setPartners] = useState<PartnershipPartner[]>([]);
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [withdrawals, setWithdrawals] = useState<PartnershipWithdrawal[]>([]);
  const [profitShares, setProfitShares] = useState<PartnershipProfitShare[]>([]);

  const [expandedPartner, setExpandedPartner] = useState<string | null>(null);
  const [statementRow, setStatementRow] = useState<PartnerSummaryRow | null>(null);
  const [messageRow, setMessageRow] = useState<PartnerSummaryRow | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [fyRows, pRows, cRows, wRows, psRows] = await Promise.all([
        fetchPartnershipFiscalYears(activeSlug),
        fetchPartnershipPartners(activeSlug),
        fetchPartnershipCapitalEntries(activeSlug),
        fetchPartnershipWithdrawals(activeSlug),
        fetchPartnershipProfitShares(activeSlug),
      ]);
      setFiscalYears(fyRows);
      setPartners(pRows);
      setCapitalEntries(cRows);
      setWithdrawals(wRows);
      setProfitShares(psRows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "تعذر تحميل ملخص أرصدة الشركاء."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { rows: summaryRows, totalShares } = useMemo(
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

  const grandTotals = useMemo(() => {
    return summaryRows.reduce(
      (acc, r) => ({
        capital: acc.capital + r.totalCapital,
        cashWd: acc.cashWd + r.cashWithdrawals,
        goodsWd: acc.goodsWd + r.goodsWithdrawals,
        totalWd: acc.totalWd + r.totalWithdrawals,
        grossProfit: acc.grossProfit + r.totalGrossProfit,
        debt: acc.debt + r.debtOwedByPartnership,
        netPosition: acc.netPosition + r.netPosition,
      }),
      {
        capital: 0,
        cashWd: 0,
        goodsWd: 0,
        totalWd: 0,
        grossProfit: 0,
        debt: 0,
        netPosition: 0,
      }
    );
  }, [summaryRows]);

  const handleRecalculate = async () => {
    setRecalculating(true);
    setErrorMsg(null);
    try {
      const res = await recalculateProfitDistributions(activeSlug, actorName);
      await loadData();
      showToast(
        `تمت إعادة حساب وحفظ توزيعات الأرباح لعدد ${res.yearsProcessed.length} سنوات (${res.updatedCount} سجل).`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "فشلت إعادة حساب توزيعات الأرباح."
      );
    } finally {
      setRecalculating(false);
    }
  };

  const handleTogglePaid = async (
    partnerName: string,
    fiscalYear: number,
    nextPaid: boolean
  ) => {
    const stored = profitShares.find(
      (ps) => ps.partner_name === partnerName && Number(ps.fiscal_year) === fiscalYear
    );
    if (!stored) {
      setErrorMsg(
        "يجب الضغط على «إعادة حساب التوزيعات» أولاً لحفظ التوزيعات في قاعدة البيانات قبل تحديد حالة الصرف."
      );
      return;
    }
    const key = `${fiscalYear}_${partnerName}`;
    setTogglingKey(key);
    setErrorMsg(null);
    try {
      await markProfitSharePaid(activeSlug, stored, nextPaid, actorName);
      await loadData();
      showToast(
        nextPaid
          ? `تم تحديد حصة ${partnerName} لسنة ${fiscalYear} كمصروفة.`
          : `تم إلغاء حالة الصرف لحصة ${partnerName} لسنة ${fiscalYear}.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "تعذر تحديث حالة صرف الأرباح."
      );
    } finally {
      setTogglingKey(null);
    }
  };

  const handleExportCsv = () => {
    downloadPartnershipCsv(
      `أرصدة_الشركاء_2022_2026.csv`,
      [
        "الاسم",
        "الأسهم",
        "النسبة %",
        "المساهمة",
        "مسحوبات نقدية",
        "مسحوبات عينية",
        "إجمالي المسحوبات",
        "حصة الأرباح",
        "الدين على الشراكة",
        "صافي المركز",
        "ROI %",
      ],
      summaryRows.map((r) => [
        r.partner.name,
        r.shares,
        r.sharePercent,
        r.totalCapital,
        r.cashWithdrawals,
        r.goodsWithdrawals,
        r.totalWithdrawals,
        r.totalGrossProfit,
        r.debtOwedByPartnership,
        r.netPosition,
        r.roiPercent,
      ])
    );
  };

  return (
    <div className="space-y-5 font-['Cairo','Tajawal',sans-serif]" dir="rtl">
      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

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
            onClick={() => setErrorMsg(null)}
            className="text-rose-200 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Action Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base md:text-lg font-black text-white">
            أرصدة الشركاء
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            الملخص التراكمي (2022–2026) · إجمالي الأسهم الفعّالة:{" "}
            <strong className="font-mono tabular-nums text-[#C9A227]">
              {effectiveTotalShares} سهم
            </strong>{" "}
            · صافي المركز = المساهمة + حصة الأرباح - المسحوبات + الدين (بدون خصم مزدوج)
          </p>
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
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => universalPrint("partnership-v2-partners-summary-print")}
            className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>طباعة / PDF</span>
          </button>
          <button
            type="button"
            onClick={() => void handleRecalculate()}
            disabled={recalculating || loading}
            className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Calculator className={`w-4 h-4 ${recalculating ? "animate-pulse" : ""}`} />
            <span>{recalculating ? "جاري الحساب..." : "إعادة حساب التوزيعات"}</span>
          </button>
        </div>
      </div>

      {/* Printable Body */}
      <div id="partnership-v2-partners-summary-print" className="space-y-5">
        <div className="hidden print:block border-b-2 border-[#0A192F] pb-3 text-right">
          <h1 className="text-xl font-black text-slate-900">{companyName}</h1>
          <h2 className="text-base font-bold text-slate-700 mt-1">
            ملخص أرصدة ومراكز الشركاء (2022–2026)
          </h2>
        </div>

        {/* Totals KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">إجمالي الأسهم</div>
            <div className="text-lg font-black font-mono tabular-nums text-[#C9A227] mt-1">
              {effectiveTotalShares}
            </div>
          </div>
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">إجمالي رأس المال</div>
            <div className="text-lg font-black font-mono tabular-nums text-emerald-400 mt-1">
              {formatYER(grandTotals.capital)}
            </div>
          </div>
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">إجمالي المسحوبات</div>
            <div className="text-lg font-black font-mono tabular-nums text-rose-400 mt-1">
              {formatYER(grandTotals.totalWd)}
            </div>
          </div>
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">إجمالي حصص الأرباح</div>
            <div className="text-lg font-black font-mono tabular-nums text-[#C9A227] mt-1">
              {formatYER(grandTotals.grossProfit)}
            </div>
          </div>
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">دين الشراكة لبدر</div>
            <div className="text-lg font-black font-mono tabular-nums text-sky-400 mt-1">
              {formatYER(grandTotals.debt)}
            </div>
          </div>
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl p-3.5">
            <div className="text-[11px] text-[#C9A227]">إجمالي صافي المراكز</div>
            <div className="text-lg font-black font-mono tabular-nums text-white mt-1">
              {formatYER(grandTotals.netPosition)}
            </div>
          </div>
        </div>

        {/* Partners Table */}
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[1040px]">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]/70">
                <tr>
                  <th className="py-3 px-3 whitespace-nowrap">الاسم</th>
                  <th className="py-3 px-2 whitespace-nowrap">الأسهم</th>
                  <th className="py-3 px-2 whitespace-nowrap">النسبة%</th>
                  <th className="py-3 px-3 whitespace-nowrap">المساهمة</th>
                  <th className="py-3 px-3 whitespace-nowrap">المسحوبات (نقد + عيني)</th>
                  <th className="py-3 px-3 whitespace-nowrap">حصة الأرباح</th>
                  <th className="py-3 px-3 whitespace-nowrap">الدين (650K)</th>
                  <th className="py-3 px-3 whitespace-nowrap">صافي المركز</th>
                  <th className="py-3 px-2 whitespace-nowrap">ROI</th>
                  <th className="py-3 px-3 whitespace-nowrap print:hidden">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      جاري تحميل بيانات الشركاء من Supabase...
                    </td>
                  </tr>
                ) : summaryRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      لا يوجد شركاء مسجلون في جدول partnership_partners لهذه المنشأة.
                    </td>
                  </tr>
                ) : (
                  summaryRows.map((row) => {
                    const isExpanded = expandedPartner === row.partner.name;
                    return (
                      <React.Fragment key={row.partner.id || row.partner.name}>
                        <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                          <td className="py-3 px-3 font-bold text-white whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedPartner(isExpanded ? null : row.partner.name)
                              }
                              className="inline-flex items-center gap-1.5 text-right hover:text-[#C9A227] cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-[#C9A227] print:hidden" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 print:hidden" />
                              )}
                              <span>{row.partner.name}</span>
                            </button>
                            {isSalimPartnerName(row.partner.name) && (
                              <div className="text-[10px] font-normal text-sky-300 mt-0.5">
                                يشمل إيجار مقدم تقديري ({formatYER(SALIM_ADVANCE_RENT_CONTRIBUTION)})
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-2 font-mono tabular-nums font-bold text-white whitespace-nowrap">
                            {row.shares}
                          </td>
                          <td className="py-3 px-2 font-mono tabular-nums font-bold text-[#C9A227] whitespace-nowrap">
                            {formatPercent(row.sharePercent)}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-emerald-400 font-bold whitespace-nowrap">
                            {formatYER(row.totalCapital)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="font-mono tabular-nums font-bold text-rose-400">
                              {formatYER(row.totalWithdrawals)}
                            </div>
                            <div className="text-[10px] font-mono tabular-nums text-slate-400">
                              نقد: {formatYER(row.cashWithdrawals)} · عيني:{" "}
                              {formatYER(row.goodsWithdrawals)}
                            </div>
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums font-bold text-[#C9A227] whitespace-nowrap">
                            {formatYER(row.totalGrossProfit)}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-sky-400 whitespace-nowrap">
                            {row.debtOwedByPartnership > 0
                              ? formatYER(row.debtOwedByPartnership)
                              : "—"}
                          </td>
                          <td
                            className={`py-3 px-3 font-mono tabular-nums font-black whitespace-nowrap ${
                              row.netPosition < 0 ? "text-rose-400" : "text-white"
                            }`}
                          >
                            {formatYER(row.netPosition)}
                          </td>
                          <td className="py-3 px-2 font-mono tabular-nums font-black text-emerald-400 whitespace-nowrap">
                            {formatPercent(row.roiPercent)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap print:hidden">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setStatementRow(row)}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/70 border border-[#1E3A8A] text-slate-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <FileText className="w-3.5 h-3.5 text-[#C9A227]" />
                                <span>كشف حساب</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setMessageRow(row)}
                                className="min-h-[34px] px-2.5 rounded-lg bg-[#C9A227]/15 hover:bg-[#C9A227]/30 border border-[#C9A227]/45 text-[#C9A227] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>رسالة</span>
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#0A192F]/80 print:hidden">
                            <td colSpan={10} className="p-4">
                              <div className="text-xs font-black text-[#C9A227] mb-2">
                                تفصيل حصص الأرباح السنوية للشريك: {row.partner.name}
                              </div>
                              {row.profitSharesByYear.length === 0 ? (
                                <div className="text-xs text-slate-400">
                                  لا توجد توزيعات سنوية لهذا الشريك بعد.
                                </div>
                              ) : (
                                <div className="overflow-x-auto border border-[#1E3A8A]/50 rounded-xl">
                                  <table className="w-full text-right text-xs min-w-[600px]">
                                    <thead className="bg-[#112240] text-[#C9A227]">
                                      <tr>
                                        <th className="py-2 px-3">السنة</th>
                                        <th className="py-2 px-3">النسبة %</th>
                                        <th className="py-2 px-3">الحصة الإجمالية</th>
                                        <th className="py-2 px-3">مقاصة المسحوبات</th>
                                        <th className="py-2 px-3">الصافي</th>
                                        <th className="py-2 px-3">المصدر</th>
                                        <th className="py-2 px-3">حالة الصرف</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#1E3A8A]/30">
                                      {row.profitSharesByYear.map((yr) => {
                                        const tKey = `${yr.fiscal_year}_${row.partner.name}`;
                                        return (
                                          <tr key={tKey}>
                                            <td className="py-2 px-3 font-mono tabular-nums font-bold text-white">
                                              {yr.fiscal_year}
                                            </td>
                                            <td className="py-2 px-3 font-mono tabular-nums text-[#C9A227]">
                                              {formatPercent(yr.share_percent)}
                                            </td>
                                            <td className="py-2 px-3 font-mono tabular-nums text-emerald-400">
                                              {formatYER(yr.gross_share)}
                                            </td>
                                            <td className="py-2 px-3 font-mono tabular-nums text-rose-400">
                                              {formatYER(yr.withdrawals_offset)}
                                            </td>
                                            <td className="py-2 px-3 font-mono tabular-nums font-bold text-white">
                                              {formatYER(yr.net_share)}
                                            </td>
                                            <td className="py-2 px-3 text-[11px] text-slate-400">
                                              {yr.source === "stored" ? "معتمدة (DB)" : "محسوبة تلقائياً"}
                                            </td>
                                            <td className="py-2 px-3">
                                              <button
                                                type="button"
                                                disabled={togglingKey === tKey || yr.source !== "stored"}
                                                onClick={() =>
                                                  void handleTogglePaid(
                                                    row.partner.name,
                                                    yr.fiscal_year,
                                                    !yr.paid
                                                  )
                                                }
                                                className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${
                                                  yr.paid
                                                    ? "bg-emerald-500/20 border-emerald-500/45 text-emerald-300"
                                                    : "bg-[#112240] border-[#1E3A8A] text-slate-300 hover:border-[#C9A227]"
                                                }`}
                                              >
                                                {yr.paid && <Check className="w-3 h-3" />}
                                                <span>{yr.paid ? "مصروفة" : "غير مصروفة"}</span>
                                              </button>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
              {summaryRows.length > 0 && (
                <tfoot className="bg-[#0A192F] border-t-2 border-[#C9A227]/60 font-black">
                  <tr>
                    <td className="py-3 px-3 text-white">الإجمالي العام</td>
                    <td className="py-3 px-2 font-mono tabular-nums text-[#C9A227]">
                      {effectiveTotalShares}
                    </td>
                    <td className="py-3 px-2 font-mono tabular-nums text-[#C9A227]">100.00%</td>
                    <td className="py-3 px-3 font-mono tabular-nums text-emerald-400">
                      {formatYER(grandTotals.capital)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-rose-400">
                      {formatYER(grandTotals.totalWd)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-[#C9A227]">
                      {formatYER(grandTotals.grossProfit)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-sky-400">
                      {formatYER(grandTotals.debt)}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-white">
                      {formatYER(grandTotals.netPosition)}
                    </td>
                    <td className="py-3 px-2 font-mono tabular-nums text-emerald-400">
                      {grandTotals.capital > 0
                        ? formatPercent((grandTotals.grossProfit / grandTotals.capital) * 100)
                        : "0.00%"}
                    </td>
                    <td className="py-3 px-3 print:hidden" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* Statement Modal */}
      <PartnerStatementModal
        isOpen={Boolean(statementRow)}
        onClose={() => setStatementRow(null)}
        row={statementRow}
        companyName={companyName}
        totalShares={effectiveTotalShares}
      />

      {/* Message Modal */}
      <PartnerMessageModal
        isOpen={Boolean(messageRow)}
        onClose={() => setMessageRow(null)}
        row={messageRow}
        companyName={companyName}
        totalShares={effectiveTotalShares}
      />
    </div>
  );
};
