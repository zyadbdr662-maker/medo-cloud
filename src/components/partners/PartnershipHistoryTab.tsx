import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Calendar,
  Coins,
  Users,
  RefreshCw,
  AlertCircle,
  Scale,
  TrendingUp,
} from "lucide-react";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  PartnershipFiscalYear,
  PartnershipCapitalEntry,
  PartnershipPartner,
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
} from "../../services/partnershipV2Service";

interface PartnershipHistoryTabProps {
  activeSlug?: string;
}

interface TimelineYearGroup {
  year: number;
  fiscalYear: PartnershipFiscalYear | null;
  equityEntries: PartnershipCapitalEntry[];
  loanEntries: PartnershipCapitalEntry[];
  joinedPartners: PartnershipPartner[];
  yearEquityCapital: number;
  cumulativeEquityCapital: number;
  yearLoanTotal: number;
  cumulativeLoanTotal: number;
}

const ENTRY_TYPE_LABELS: Record<string, string> = {
  founding: "تأسيسية",
  cash: "نقدية",
  prepaid_rent: "إيجار مقدم (عينية)",
  in_kind: "عينية",
  partner_loan: "قرض شريك (دين منفصل)",
};

const YEAR_COLORS = [
  "bg-blue-600",
  "bg-[#C9A227]",
  "bg-teal-600",
  "bg-purple-600",
  "bg-emerald-600",
];

export const PartnershipHistoryTab: React.FC<PartnershipHistoryTabProps> = ({
  activeSlug,
}) => {
  const cleanSlug = useMemo(
    () => String(activeSlug || getActivePartnershipSlug()).trim().toLowerCase(),
    [activeSlug]
  );

  const [fiscalYears, setFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [dbPartners, setDbPartners] = useState<PartnershipPartner[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadFromSupabase = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setErrorMessage(null);

    try {
      const [fyRes, capRes, pRes] = await Promise.all([
        sharedSupabaseClient
          .from("partnership_fiscal_years")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_capital_entries")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_partners")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("join_year", { ascending: true }),
      ]);

      if (fyRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب السنوات المالية", fyRes.error));
      }
      if (capRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب حركات رأس المال", capRes.error));
      }
      if (pRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب الشركاء", pRes.error));
      }

      if (!isMountedRef.current) return;
      setFiscalYears((fyRes.data || []) as PartnershipFiscalYear[]);
      setCapitalEntries((capRes.data || []) as PartnershipCapitalEntry[]);
      setDbPartners((pRes.data || []) as PartnershipPartner[]);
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

  const timelineYears = useMemo<TimelineYearGroup[]>(() => {
    const yearSet = new Set<number>();
    fiscalYears.forEach((fy) => yearSet.add(Number(fy.fiscal_year)));
    capitalEntries.forEach((c) => yearSet.add(Number(c.fiscal_year)));
    dbPartners.forEach((p) => yearSet.add(Number(p.join_year)));

    const rawYears = Array.from(yearSet)
      .filter((y) => Number.isFinite(y) && y > 0)
      .sort((a, b) => a - b);

    const sortedYears: number[] = [];
    if (rawYears.length > 0) {
      const minY = rawYears[0];
      const maxY = rawYears[rawYears.length - 1];
      for (let y = minY; y <= maxY; y += 1) {
        sortedYears.push(y);
      }
    }

    let runningEquity = 0;
    let runningDebt = 0;
    return sortedYears.map((year) => {
      const fy = fiscalYears.find((item) => item.fiscal_year === year) || null;
      const yearCaps = capitalEntries.filter((c) => Number(c.fiscal_year) === year);
      const equityEntries = yearCaps.filter(
        (c) => String(c.entry_type || "").toLowerCase() !== "partner_loan"
      );
      const loanEntries = yearCaps.filter(
        (c) => String(c.entry_type || "").toLowerCase() === "partner_loan"
      );
      const joinedPartners = dbPartners.filter((p) => Number(p.join_year) === year);
      const yearEquityCapital = equityEntries.reduce(
        (s, e) => s + Number(e.amount || 0),
        0
      );
      const yearLoanTotal = loanEntries.reduce(
        (s, e) => s + Number(e.amount || 0),
        0
      );
      runningEquity += yearEquityCapital;
      runningDebt += yearLoanTotal;

      return {
        year,
        fiscalYear: fy,
        equityEntries,
        loanEntries,
        joinedPartners,
        yearEquityCapital,
        cumulativeEquityCapital: runningEquity,
        yearLoanTotal,
        cumulativeLoanTotal: runningDebt,
      };
    });
  }, [fiscalYears, capitalEntries, dbPartners]);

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
              <strong className="block text-rose-300 mb-0.5">
                خطأ في جلب السجل التاريخي من Supabase
              </strong>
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

      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-5 md:p-6 rounded-2xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-3">
            <Calendar className="w-7 h-7 text-[#C9A227] shrink-0" />
            <span>السجل التاريخي وتطور رأس المال</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1.5">
            مبني ديناميكياً من Supabase ({cleanSlug}) — يعرض سنوات التأسيس، ضخ رؤوس الأموال، ودخول الشركاء الجدد فعلياً.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadFromSupabase()}
          disabled={loading}
          className="min-h-[40px] px-3.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 hover:bg-[#1E3A8A]/50 text-xs font-bold text-slate-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
          <span>تحديث</span>
        </button>
      </div>

      {/* Loading / Empty */}
      {loading ? (
        <div className="p-10 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 text-center text-xs text-slate-400">
          جاري تحميل السجل التاريخي من Supabase...
        </div>
      ) : timelineYears.length === 0 ? (
        <div className="p-10 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 text-center space-y-3">
          <Calendar className="w-10 h-10 text-[#C9A227]/60 mx-auto" />
          <h3 className="text-sm font-bold text-white">
            لا توجد بيانات تاريخية مسجلة لهذه المنشأة ({cleanSlug})
          </h3>
          <p className="text-xs text-slate-400">
            ستظهر السنوات المالية وحركات رأس المال وانضمام الشركاء هنا فور تسجيلها في Supabase.
          </p>
          <button
            type="button"
            onClick={() => void loadFromSupabase()}
            className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>🔄 تحديث</span>
          </button>
        </div>
      ) : (
        <div className="relative border-r-2 border-[#1E3A8A] pr-6 md:pr-8 space-y-6 ml-2 md:ml-4">
          {timelineYears.map((group, idx) => {
            const dotColor = YEAR_COLORS[idx % YEAR_COLORS.length];
            const netProfit = Number(group.fiscalYear?.net_profit || 0);
            const shareValue = Number(group.fiscalYear?.share_value || 0);

            return (
              <div key={group.year} className="relative">
                <div
                  className={`absolute -right-[35px] md:-right-[43px] top-4 w-5 h-5 rounded-full ${dotColor} border-4 border-[#0A192F] shadow`}
                />

                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 md:p-6 shadow-xl space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 bg-[#0A192F] text-[#C9A227] text-xs font-black rounded-lg border border-[#C9A227]/40 font-mono">
                          {group.year}
                        </span>
                        {group.fiscalYear?.status && (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                              group.fiscalYear.status === "closed"
                                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40"
                                : "bg-sky-500/15 text-sky-300 border-sky-500/40"
                            }`}
                          >
                            {group.fiscalYear.status === "closed" ? "سنة مُقفلة" : "سنة مفتوحة"}
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-black text-white mt-2">
                        السنة المالية {group.year}
                      </h3>
                      {group.joinedPartners.length > 0 && (
                        <p className="text-xs text-slate-400 mt-0.5">
                          الشركاء المنضمون ({group.joinedPartners.length}):{" "}
                          {group.joinedPartners.map((p) => p.name).join("، ")}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 sm:flex sm:items-center gap-4 text-right">
                      <div>
                        <span className="text-[10px] text-slate-400 block">رأس المال التراكمي</span>
                        <span className="text-base font-black font-mono text-emerald-400">
                          {formatYER(group.cumulativeEquityCapital)} ر.ي
                        </span>
                        {group.cumulativeLoanTotal > 0 && (
                          <span className="text-[10px] text-[#C9A227] block font-mono">
                            + دين {formatYER(group.cumulativeLoanTotal)} ={" "}
                            {formatYER(group.cumulativeEquityCapital + group.cumulativeLoanTotal)} ر.ي
                          </span>
                        )}
                      </div>
                      {shareValue > 0 && (
                        <div>
                          <span className="text-[10px] text-slate-400 block">قيمة السهم</span>
                          <span className="text-sm font-bold font-mono text-[#C9A227]">
                            {formatYER(shareValue)} ر.ي
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Year Metrics */}
                  {(netProfit !== 0 || group.yearEquityCapital > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                      <div className="bg-[#0A192F] rounded-xl p-3 border border-[#1E3A8A]/40 flex items-center justify-between">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <Coins className="w-3.5 h-3.5 text-[#C9A227]" />
                          مساهمات العام
                        </span>
                        <span className="font-mono font-bold text-white">
                          {formatYER(group.yearEquityCapital)} ر.ي
                        </span>
                      </div>
                      <div className="bg-[#0A192F] rounded-xl p-3 border border-[#1E3A8A]/40 flex items-center justify-between">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                          صافي ربح السنة
                        </span>
                        <span
                          className={`font-mono font-bold ${
                            netProfit < 0 ? "text-rose-400" : "text-emerald-400"
                          }`}
                        >
                          {formatYER(netProfit)} ر.ي
                        </span>
                      </div>
                      <div className="bg-[#0A192F] rounded-xl p-3 border border-[#1E3A8A]/40 flex items-center justify-between">
                        <span className="text-slate-400 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-sky-400" />
                          شركاء جدد
                        </span>
                        <span className="font-mono font-bold text-sky-300">
                          {group.joinedPartners.length}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Operational Year Notice when no capital entries */}
                  {group.equityEntries.length === 0 && group.loanEntries.length === 0 && (
                    <div className="bg-[#0A192F]/80 rounded-xl p-3 border border-[#1E3A8A]/40 text-xs text-slate-300">
                      لا توجد تغييرات رأسمالية مسجلة في هذه السنة — سنة تشغيل واستمرار فقط.
                    </div>
                  )}

                  {/* Equity Capital Entries */}
                  {group.equityEntries.length > 0 && (
                    <div className="bg-[#0A192F] rounded-xl p-4 border border-[#1E3A8A]/40 space-y-2">
                      <h4 className="text-xs font-bold text-[#C9A227] flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5" />
                        <span>مساهمات رأس المال المسجلة ({group.equityEntries.length})</span>
                      </h4>
                      <div className="divide-y divide-[#1E3A8A]/30 text-xs">
                        {group.equityEntries.map((entry) => {
                          const label =
                            ENTRY_TYPE_LABELS[String(entry.entry_type || "").toLowerCase()] ||
                            entry.entry_type;
                          return (
                            <div
                              key={entry.id || `${entry.partner_name}-${entry.amount}`}
                              className="py-2 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div>
                                <strong className="text-white">{entry.partner_name}</strong>
                                <span className="text-slate-400 mr-2">
                                  ({label}
                                  {Number(entry.shares || 0) > 0 ? ` · ${entry.shares} سهم` : ""})
                                </span>
                              </div>
                              <span className="font-mono font-bold text-emerald-400">
                                {formatYER(entry.amount)} ر.ي
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Separate Loans (excluded from equity total) */}
                  {group.loanEntries.length > 0 && (
                    <div className="bg-amber-950/35 rounded-xl p-4 border border-[#C9A227]/50 space-y-2">
                      <h4 className="text-xs font-bold text-[#C9A227] flex items-center gap-1.5">
                        <Scale className="w-3.5 h-3.5" />
                        <span>
                          ديون / قروض شركاء (خارج إجمالي رأس المال) — {formatYER(group.yearLoanTotal)} ر.ي
                        </span>
                      </h4>
                      <div className="divide-y divide-[#C9A227]/20 text-xs">
                        {group.loanEntries.map((entry) => (
                          <div
                            key={entry.id || `${entry.partner_name}-loan-${entry.amount}`}
                            className="py-1.5 flex flex-wrap items-center justify-between gap-2"
                          >
                            <span className="text-slate-200">
                              <strong>{entry.partner_name}</strong>
                              {entry.description ? ` — ${entry.description}` : ""}
                            </span>
                            <span className="font-mono font-bold text-[#C9A227]">
                              {formatYER(entry.amount)} ر.ي
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
