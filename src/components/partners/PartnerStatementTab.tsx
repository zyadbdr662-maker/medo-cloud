import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Printer,
  FileSpreadsheet,
  Send,
  RefreshCw,
  AlertCircle,
  Search,
  ShieldCheck,
  Scale,
  Users,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  Partner,
  PartnerContribution,
  ProfitDistribution,
  PartnerWithdrawal,
  CurrencyCode,
} from "../../types/erp";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  PartnershipPartner,
  PartnershipCapitalEntry,
  PartnershipWithdrawal,
  PartnershipProfitShare,
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
  formatPercent,
  isBadrPartnerName,
  BADR_PARTNERSHIP_DEBT,
  downloadPartnershipCsv,
} from "../../services/partnershipV2Service";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { universalPrint } from "../../utils/printHelper";

interface PartnerStatementTabProps {
  /** Legacy props kept optional for backward compatibility — intentionally ignored in favor of Supabase */
  partners?: Partner[];
  contributions?: PartnerContribution[];
  profitDistributions?: ProfitDistribution[];
  withdrawals?: PartnerWithdrawal[];
  displayCurrency?: CurrencyCode;
  selectedPartnerId?: string;
  activeSlug?: string;
}

type StatementEntryType = "CAPITAL" | "PROFIT" | "WITHDRAWAL";

interface StatementEntry {
  id: string;
  date: string;
  fiscalYear: number;
  type: StatementEntryType;
  typeLabel: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

const ENTRY_TYPE_LABELS: Record<string, string> = {
  founding: "مساهمة تأسيسية",
  cash: "مساهمة نقدية",
  prepaid_rent: "إيجار مدفوع مقدماً (حصة عينية)",
  in_kind: "مساهمة عينية",
  partner_loan: "قرض / دين للشريك",
};

const normalizePhone = (phone?: string | null): string =>
  String(phone || "").replace(/[^0-9]/g, "");

export const PartnerStatementTab: React.FC<PartnerStatementTabProps> = ({
  selectedPartnerId: initialSelectedId,
  activeSlug,
}) => {
  const cleanSlug = useMemo(
    () => String(activeSlug || getActivePartnershipSlug()).trim().toLowerCase(),
    [activeSlug]
  );

  const [dbPartners, setDbPartners] = useState<PartnershipPartner[]>([]);
  const [selectedPartnerName, setSelectedPartnerName] = useState<string>("");
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [dbWithdrawals, setDbWithdrawals] = useState<PartnershipWithdrawal[]>([]);
  const [dbProfitShares, setDbProfitShares] = useState<PartnershipProfitShare[]>([]);

  const [loadingPartners, setLoadingPartners] = useState<boolean>(true);
  const [loadingLedger, setLoadingLedger] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const [startDate, setStartDate] = useState<string>("2022-01-01");
  const [endDate, setEndDate] = useState<string>(() => {
    const nowYear = Math.max(new Date().getFullYear(), 2026);
    return `${nowYear}-12-31`;
  });
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);

  const partnersInFlightRef = useRef<boolean>(false);
  const ledgerInFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Debounce search (250ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Auto-dismiss transient notice
  useEffect(() => {
    if (!noticeMessage) return;
    const timer = window.setTimeout(() => setNoticeMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  // Body scroll lock cleanup for print modal
  useEffect(() => {
    if (!isPrintModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
    };
  }, [isPrintModalOpen]);

  const tenantDetails = TenantIsolationService.getActiveTenantDetails();
  const companyName = tenantDetails?.nameAr || "المنشأة النشطة";

  const loadPartners = useCallback(async () => {
    if (partnersInFlightRef.current) return;
    partnersInFlightRef.current = true;
    setLoadingPartners(true);
    setErrorMessage(null);

    try {
      const { data, error } = await sharedSupabaseClient
        .from("partnership_partners")
        .select("*")
        .eq("tenant_slug", cleanSlug)
        .order("join_year", { ascending: true });

      if (error) {
        throw new Error(formatPartnershipError("تعذر جلب قائمة الشركاء من Supabase", error));
      }

      if (!isMountedRef.current) return;
      const rows = ((data || []) as PartnershipPartner[]).sort((a, b) => {
        if ((a.join_year || 0) !== (b.join_year || 0)) {
          return (a.join_year || 0) - (b.join_year || 0);
        }
        return Number(b.shares || 0) - Number(a.shares || 0);
      });
      setDbPartners(rows);

      setSelectedPartnerName((prev) => {
        if (prev && rows.some((r) => r.name === prev)) return prev;
        if (initialSelectedId) {
          const byId = rows.find(
            (r) => String(r.id || "") === initialSelectedId || r.name === initialSelectedId
          );
          if (byId) return byId.name;
        }
        return rows[0]?.name || "";
      });
    } catch (err) {
      if (!isMountedRef.current) return;
      setErrorMessage(err instanceof Error ? err.message : String(err));
      setDbPartners([]);
    } finally {
      partnersInFlightRef.current = false;
      if (isMountedRef.current) setLoadingPartners(false);
    }
  }, [cleanSlug, initialSelectedId]);

  const loadPartnerLedger = useCallback(
    async (partnerName: string) => {
      if (!partnerName) {
        setCapitalEntries([]);
        setDbWithdrawals([]);
        setDbProfitShares([]);
        return;
      }
      if (ledgerInFlightRef.current) return;
      ledgerInFlightRef.current = true;
      setLoadingLedger(true);
      setErrorMessage(null);

      try {
        const [capRes, wdrRes, profRes] = await Promise.all([
          sharedSupabaseClient
            .from("partnership_capital_entries")
            .select("*")
            .eq("tenant_slug", cleanSlug)
            .eq("partner_name", partnerName)
            .order("fiscal_year", { ascending: true }),
          sharedSupabaseClient
            .from("partnership_withdrawals")
            .select("*")
            .eq("tenant_slug", cleanSlug)
            .eq("partner_name", partnerName)
            .order("withdrawal_date", { ascending: true }),
          sharedSupabaseClient
            .from("partnership_profit_shares")
            .select("*")
            .eq("tenant_slug", cleanSlug)
            .eq("partner_name", partnerName)
            .order("fiscal_year", { ascending: true }),
        ]);

        if (capRes.error) {
          throw new Error(formatPartnershipError("تعذر جلب حركات رأس المال للشريك", capRes.error));
        }
        if (wdrRes.error) {
          throw new Error(formatPartnershipError("تعذر جلب مسحوبات الشريك", wdrRes.error));
        }
        if (profRes.error) {
          throw new Error(formatPartnershipError("تعذر جلب حصص أرباح الشريك", profRes.error));
        }

        if (!isMountedRef.current) return;
        setCapitalEntries((capRes.data || []) as PartnershipCapitalEntry[]);
        setDbWithdrawals((wdrRes.data || []) as PartnershipWithdrawal[]);
        setDbProfitShares((profRes.data || []) as PartnershipProfitShare[]);
      } catch (err) {
        if (!isMountedRef.current) return;
        setErrorMessage(err instanceof Error ? err.message : String(err));
      } finally {
        ledgerInFlightRef.current = false;
        if (isMountedRef.current) setLoadingLedger(false);
      }
    },
    [cleanSlug]
  );

  useEffect(() => {
    void loadPartners();
  }, [loadPartners]);

  useEffect(() => {
    if (!selectedPartnerName) return;
    void loadPartnerLedger(selectedPartnerName);
  }, [selectedPartnerName, loadPartnerLedger]);

  // Equity percentages based on active partners in Supabase
  const totalShares = useMemo(
    () =>
      dbPartners
        .filter((p) => p.is_active !== false)
        .reduce((sum, p) => sum + Number(p.shares || 0), 0),
    [dbPartners]
  );

  const selectedPartner = useMemo(
    () => dbPartners.find((p) => p.name === selectedPartnerName) || null,
    [dbPartners, selectedPartnerName]
  );

  const selectedSharePercent = useMemo(() => {
    if (!selectedPartner || totalShares <= 0) return 0;
    return (Number(selectedPartner.shares || 0) / totalShares) * 100;
  }, [selectedPartner, totalShares]);

  // Separate partner_loan entries from equity capital entries
  const { equityEntries, loanEntries, totalLoanAmount } = useMemo(() => {
    const eq: PartnershipCapitalEntry[] = [];
    const ln: PartnershipCapitalEntry[] = [];
    for (const entry of capitalEntries) {
      if (String(entry.entry_type || "").toLowerCase() === "partner_loan") {
        ln.push(entry);
      } else {
        eq.push(entry);
      }
    }
    const loanSum = ln.reduce((s, e) => s + Number(e.amount || 0), 0);
    return { equityEntries: eq, loanEntries: ln, totalLoanAmount: loanSum };
  }, [capitalEntries]);

  const effectiveDebtBadgeAmount = useMemo(() => {
    if (totalLoanAmount > 0) return totalLoanAmount;
    if (selectedPartner && isBadrPartnerName(selectedPartner.name)) {
      return 0; // Show strictly from Supabase records when present
    }
    return 0;
  }, [totalLoanAmount, selectedPartner]);

  // Build chronological equity/current-account statement (partner_loan excluded from balance)
  const allEntries = useMemo<StatementEntry[]>(() => {
    const list: StatementEntry[] = [];

    for (const c of equityEntries) {
      const dateStr =
        (c.entry_date && String(c.entry_date).slice(0, 10)) ||
        `${c.fiscal_year || 2022}-01-01`;
      const typeLabel = ENTRY_TYPE_LABELS[String(c.entry_type || "").toLowerCase()] || "مساهمة رأسمالية";
      const sharesInfo = Number(c.shares || 0) > 0 ? ` (${c.shares} سهم)` : "";
      list.push({
        id: `cap-${c.id || `${c.fiscal_year}-${c.entry_type}-${c.amount}`}`,
        date: dateStr,
        fiscalYear: Number(c.fiscal_year || 0),
        type: "CAPITAL",
        typeLabel,
        description: c.description || `${typeLabel} — سنة ${c.fiscal_year}${sharesInfo}`,
        debit: 0,
        credit: Number(c.amount || 0),
        balance: 0,
      });
    }

    for (const p of dbProfitShares) {
      const gross = Number(p.gross_share || 0);
      if (gross === 0 && Number(p.net_share || 0) === 0) continue;
      list.push({
        id: `prof-${p.id || p.fiscal_year}`,
        date: `${p.fiscal_year}-12-31`,
        fiscalYear: Number(p.fiscal_year || 0),
        type: "PROFIT",
        typeLabel: p.paid ? "حصة أرباح (مصروفة)" : "حصة أرباح (مستحقة)",
        description: `حصة الأرباح السنوية لسنة ${p.fiscal_year} (${formatPercent(Number(p.share_percent || 0))})${
          p.paid ? " — تم الصرف" : ""
        }`,
        debit: gross < 0 ? Math.abs(gross) : 0,
        credit: gross > 0 ? gross : 0,
        balance: 0,
      });
    }

    for (const w of dbWithdrawals) {
      const isGoods = w.withdrawal_type === "goods";
      const goodsDetail =
        isGoods && w.item_name
          ? `: ${w.item_name}${w.qty ? ` (${w.qty} ${w.unit || ""})` : ""}`
          : "";
      list.push({
        id: `wdr-${w.id || `${w.withdrawal_date}-${w.amount}`}`,
        date: String(w.withdrawal_date || `${w.fiscal_year}-06-01`).slice(0, 10),
        fiscalYear: Number(w.fiscal_year || 0),
        type: "WITHDRAWAL",
        typeLabel: isGoods ? "مسحوبات عينية (بضاعة)" : "مسحوبات نقدية",
        description: `${isGoods ? "مسحوبات بضاعة" : "مسحوبات نقدية"}${goodsDetail}${
          w.notes ? ` — ${w.notes}` : ""
        }`,
        debit: Number(w.amount || 0),
        credit: 0,
        balance: 0,
      });
    }

    const typeOrder: Record<StatementEntryType, number> = {
      CAPITAL: 1,
      WITHDRAWAL: 2,
      PROFIT: 3,
    };

    list.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return typeOrder[a.type] - typeOrder[b.type];
    });

    let running = 0;
    for (const item of list) {
      running += item.credit - item.debit;
      item.balance = running;
    }

    return list;
  }, [equityEntries, dbProfitShares, dbWithdrawals]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((e) => {
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      if (debouncedSearch) {
        const hay = `${e.date} ${e.typeLabel} ${e.description} ${e.fiscalYear}`.toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      return true;
    });
  }, [allEntries, startDate, endDate, debouncedSearch]);

  const totalCapitalCredit = useMemo(
    () =>
      filteredEntries
        .filter((e) => e.type === "CAPITAL")
        .reduce((s, e) => s + e.credit, 0),
    [filteredEntries]
  );
  const totalProfitCredit = useMemo(
    () =>
      filteredEntries
        .filter((e) => e.type === "PROFIT")
        .reduce((s, e) => s + e.credit, 0),
    [filteredEntries]
  );
  const totalCredits = useMemo(
    () => filteredEntries.reduce((s, e) => s + e.credit, 0),
    [filteredEntries]
  );
  const totalDebits = useMemo(
    () => filteredEntries.reduce((s, e) => s + e.debit, 0),
    [filteredEntries]
  );
  const finalBalance = useMemo(() => {
    if (filteredEntries.length === 0) return 0;
    return filteredEntries[filteredEntries.length - 1].balance;
  }, [filteredEntries]);

  const handleRefresh = () => {
    void loadPartners().then(() => {
      if (selectedPartnerName) {
        void loadPartnerLedger(selectedPartnerName);
      }
    });
  };

  const handleExportCSV = () => {
    if (!selectedPartner) return;
    downloadPartnershipCsv(
      `كشف_حساب_الشريك_${selectedPartner.name}_${cleanSlug}.csv`,
      [
        "التاريخ",
        "السنة المالية",
        "نوع الحركة",
        "البيان والتفاصيل",
        "مدين (مسحوبات)",
        "دائن (مساهمات وأرباح)",
        "الرصيد التراكمي",
      ],
      filteredEntries.map((e) => [
        e.date,
        e.fiscalYear,
        e.typeLabel,
        e.description,
        e.debit,
        e.credit,
        e.balance,
      ])
    );
    setNoticeMessage("تم تصدير كشف الحساب بصيغة CSV بنجاح.");
  };

  const whatsappHref = useMemo(() => {
    if (!selectedPartner) return null;
    const phone = normalizePhone(selectedPartner.phone);
    if (!phone) return null;
    const fullPhone = phone.startsWith("967") ? phone : `967${phone}`;
    const debtLine =
      totalLoanAmount > 0
        ? `\n- دين منفصل على الشراكة: ${formatYER(totalLoanAmount)} ر.ي (غير مضاف لرصيد الملكية)`
        : "";
    const msg = encodeURIComponent(
      `الأستاذ الشريك المحترم / ${selectedPartner.name}\nالسلام عليكم ورحمة الله وبركاته،\n\nملخص كشف الحساب الجاري (${startDate} إلى ${endDate}):\n- عدد الأسهم: ${selectedPartner.shares} سهم (${formatPercent(selectedSharePercent)})\n- إجمالي الدائن: ${formatYER(totalCredits)} ر.ي\n- إجمالي المدين: ${formatYER(totalDebits)} ر.ي\n- الرصيد الصافي: ${formatYER(finalBalance)} ر.ي${debtLine}\n\nمع التحية،\n${companyName}`
    );
    return `https://wa.me/${fullPhone}?text=${msg}`;
  }, [
    selectedPartner,
    startDate,
    endDate,
    selectedSharePercent,
    totalCredits,
    totalDebits,
    finalBalance,
    totalLoanAmount,
    companyName,
  ]);

  return (
    <div className="space-y-6 animate-in fade-in" dir="rtl">
      {/* Error Banner (No Silent Failure) */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/60 text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-rose-300 mb-0.5">خطأ في جلب بيانات كشف الحساب من Supabase</strong>
              <span>{errorMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRefresh()}
            className="min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* Transient Notice Banner */}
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

      {/* Top Filter and Partner Picker */}
      <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex flex-col gap-4 shadow-lg shadow-black/20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                اختيار الشريك ({dbPartners.length} شريك):
              </label>
              <select
                value={selectedPartnerName}
                onChange={(e) => setSelectedPartnerName(e.target.value)}
                disabled={loadingPartners || dbPartners.length === 0}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 font-bold focus:outline-none transition-colors disabled:opacity-50"
              >
                {dbPartners.length === 0 ? (
                  <option value="">
                    {loadingPartners ? "جاري تحميل الشركاء..." : "لا يوجد شركاء"}
                  </option>
                ) : (
                  dbPartners.map((p) => {
                    const pct = totalShares > 0 ? (Number(p.shares || 0) / totalShares) * 100 : 0;
                    return (
                      <option key={p.id || p.name} value={p.name}>
                        {p.name} — {p.shares} سهم ({formatPercent(pct)})
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">من تاريخ:</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 font-mono focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">إلى تاريخ:</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 font-mono focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">بحث في الحركات:</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="وصف، سنة، نوع..."
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg pr-9 pl-3 text-xs text-slate-200 focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => handleRefresh()}
              disabled={loadingPartners || loadingLedger}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#C9A227] shrink-0 ${
                  loadingPartners || loadingLedger ? "animate-spin" : ""
                }`}
              />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportCSV()}
              disabled={!selectedPartner || filteredEntries.length === 0}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>CSV</span>
            </button>

            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-emerald-400 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-emerald-600 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>واتساب</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setNoticeMessage("لا يوجد رقم هاتف مسجل لهذا الشريك في قاعدة البيانات.")
                }
                disabled={!selectedPartner}
                className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-400 bg-[#0A192F] border border-[#1E3A8A]/50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>واتساب</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              disabled={!selectedPartner}
              className="min-h-[40px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>طباعة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Empty Partners State */}
      {!loadingPartners && dbPartners.length === 0 && !errorMessage && (
        <div className="p-10 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 text-center space-y-3">
          <Users className="w-10 h-10 text-[#C9A227]/60 mx-auto" />
          <h3 className="text-sm font-bold text-white">
            لا يوجد شركاء مسجلون لهذه المنشأة ({cleanSlug})
          </h3>
          <p className="text-xs text-slate-400">
            أضف الشركاء في تبويب «دليل الشركاء» لتظهر كشوف حساب الشركاء هنا مباشرةً من Supabase.
          </p>
          <button
            type="button"
            onClick={() => handleRefresh()}
            className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>🔄 تحديث</span>
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      {selectedPartner && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">الشريك والحصة</span>
            <span className="text-base font-bold text-white flex items-center gap-1.5 truncate">
              {selectedPartner.name}
              {isBadrPartnerName(selectedPartner.name) && (
                <span title="إدارة الشراكة" className="inline-flex shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                </span>
              )}
            </span>
            <span className="text-xs text-[#C9A227] font-mono font-bold mt-1 block">
              {selectedPartner.shares} سهم من {totalShares} · {formatPercent(selectedSharePercent)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              سنة الانضمام: {selectedPartner.join_year}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">إجمالي الدائن (مساهمات + أرباح)</span>
            <span className="text-lg font-black text-emerald-400 font-mono tabular-nums truncate block">
              {formatYER(totalCredits)} ر.ي
            </span>
            <span className="text-[10px] text-slate-400 block mt-1 font-mono">
              مساهمات: {formatYER(totalCapitalCredit)} · أرباح: {formatYER(totalProfitCredit)}
              {totalLoanAmount > 0 ? ` · دين منفصل: ${formatYER(totalLoanAmount)}` : ""}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">إجمالي المدين (مسحوبات)</span>
            <span className="text-lg font-black text-rose-400 font-mono tabular-nums truncate block">
              {formatYER(totalDebits)} ر.ي
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              نقدية وبضاعة ({dbWithdrawals.length} حركة مسجلة)
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">الرصيد الصافي (الملكية + الجاري)</span>
            <span
              className={`text-lg font-black font-mono tabular-nums truncate block ${
                finalBalance >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {formatYER(finalBalance)} ر.ي
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              {finalBalance >= 0 ? "رصيد دائن لصالح الشريك" : "رصيد مدين على الشريك"}
            </span>
          </div>
        </div>
      )}

      {/* Separate Debt Badge (partner_loan excluded from equity balance) */}
      {selectedPartner && loanEntries.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-950/35 border border-[#C9A227]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Scale className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-[#C9A227]">
                  دين منفصل على الشراكة (قرض شريك — خارج رصيد الملكية)
                </span>
                <span className="px-2 py-0.5 rounded bg-[#C9A227]/20 text-[#C9A227] border border-[#C9A227]/40 text-[10px] font-bold">
                  partner_loan
                </span>
              </div>
              <div className="text-xs text-slate-300 space-y-0.5">
                {loanEntries.map((ln) => (
                  <div key={ln.id || `${ln.fiscal_year}-${ln.amount}`}>
                    سنة {ln.fiscal_year}:{" "}
                    <strong className="font-mono text-white">
                      {formatYER(ln.amount)} ر.ي
                    </strong>{" "}
                    — {ln.description || "قرض شريك مستحق السداد بشكل مستقل"}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="text-right sm:text-left shrink-0">
            <span className="text-[10px] text-slate-400 block">إجمالي الدين المستقل</span>
            <span className="text-lg font-black font-mono tabular-nums text-[#C9A227]">
              {formatYER(effectiveDebtBadgeAmount || BADR_PARTNERSHIP_DEBT)} ر.ي
            </span>
          </div>
        </div>
      )}

      {/* Statement Table */}
      {selectedPartner && (
        <div className="border border-[#1E3A8A]/50 rounded-xl bg-[#112240] shadow-lg shadow-black/20 overflow-x-auto">
          <table className="w-full text-right text-xs min-w-[820px]">
            <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">#</th>
                <th className="py-3 px-4 whitespace-nowrap">التاريخ</th>
                <th className="py-3 px-4 whitespace-nowrap">النوع</th>
                <th className="py-3 px-4 whitespace-nowrap">البيان والتفاصيل</th>
                <th className="py-3 px-4 whitespace-nowrap">مدين (مسحوبات)</th>
                <th className="py-3 px-4 whitespace-nowrap">دائن (مساهمات / أرباح)</th>
                <th className="py-3 px-4 whitespace-nowrap">الرصيد التراكمي</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
              {loadingLedger ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    جاري تحميل كشف الحساب من Supabase...
                  </td>
                </tr>
              ) : filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    لا توجد حركات مالية مسجلة لهذا الشريك ضمن النطاق المحدد.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((e, idx) => (
                  <tr key={e.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="p-3.5 text-slate-400 font-mono">{idx + 1}</td>
                    <td className="p-3.5 font-mono text-slate-300 whitespace-nowrap">
                      {e.date}
                    </td>
                    <td className="p-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          e.type === "CAPITAL"
                            ? "bg-sky-500/15 text-sky-300 border-sky-500/40"
                            : e.type === "PROFIT"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                            : "bg-rose-500/15 text-rose-300 border-rose-500/40"
                        }`}
                      >
                        {e.typeLabel}
                      </span>
                    </td>
                    <td className="p-3.5 font-medium text-white">{e.description}</td>
                    <td className="p-3.5 font-mono tabular-nums font-bold text-rose-400 whitespace-nowrap">
                      {e.debit > 0 ? formatYER(e.debit) : "-"}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                      {e.credit > 0 ? formatYER(e.credit) : "-"}
                    </td>
                    <td
                      className={`p-3.5 font-mono tabular-nums font-black whitespace-nowrap ${
                        e.balance >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatYER(e.balance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-[#0A192F] border-t border-[#1E3A8A]/50 font-bold text-xs">
              <tr>
                <td colSpan={4} className="p-3.5 text-slate-200">
                  إجمالي حركات الفترة المحددة ({filteredEntries.length} حركة)
                </td>
                <td className="p-3.5 text-rose-400 font-mono tabular-nums whitespace-nowrap">
                  {formatYER(totalDebits)} ر.ي
                </td>
                <td className="p-3.5 text-emerald-400 font-mono tabular-nums whitespace-nowrap">
                  {formatYER(totalCredits)} ر.ي
                </td>
                <td
                  className={`p-3.5 font-mono tabular-nums whitespace-nowrap ${
                    finalBalance >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatYER(finalBalance)} ر.ي
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Official Print Modal */}
      {isPrintModalOpen && selectedPartner && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="طباعة كشف حساب الشريك"
        >
          <div
            id="printable-partner-statement"
            className="bg-white text-slate-900 rounded-2xl w-full max-w-3xl p-6 md:p-8 overflow-y-auto max-h-[90vh] shadow-2xl relative font-sans my-8 overscroll-contain"
          >
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
              <h1 className="text-lg md:text-xl font-black">{companyName}</h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {tenantDetails?.address || "الإدارة العامة"}
                {tenantDetails?.phone ? ` • هاتف: ${tenantDetails.phone}` : ""}
              </p>
              <h2 className="text-sm md:text-base font-black text-emerald-800 mt-2">
                كشف حساب الشريك الجاري (مُستخرج مباشرةً من قاعدة البيانات)
              </h2>
              <div className="flex flex-wrap justify-between items-center text-[10px] md:text-xs font-bold text-slate-700 mt-2 gap-2">
                <span>الشريك: {selectedPartner.name}</span>
                <span>
                  الأسهم: {selectedPartner.shares} ({formatPercent(selectedSharePercent)})
                </span>
                <span>
                  الفترة: {startDate} إلى {endDate}
                </span>
              </div>
            </div>

            {loanEntries.length > 0 && (
              <div className="mb-4 p-3 rounded-lg border border-amber-500 bg-amber-50 text-xs text-amber-900">
                <strong>تنبيه:</strong> يوجد دين مستقل على الشراكة بقيمة{" "}
                <strong className="font-mono">{formatYER(totalLoanAmount)} ر.ي</strong>{" "}
                (قرض شريك — غير مضاف لرصيد الملكية أدناه).
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-center text-[10px] md:text-xs min-w-[600px]">
                <thead className="bg-slate-200 font-bold">
                  <tr>
                    <th className="border border-slate-300 p-1.5 md:p-2">#</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">التاريخ</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">النوع</th>
                    <th className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">البيان</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">مدين</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">دائن</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">الرصيد</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((e, idx) => (
                    <tr key={e.id}>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono">{idx + 1}</td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                        {e.date}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 whitespace-nowrap">
                        {e.typeLabel}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">
                        {e.description}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-amber-800 whitespace-nowrap">
                        {e.debit > 0 ? formatYER(e.debit) : "-"}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-emerald-800 whitespace-nowrap">
                        {e.credit > 0 ? formatYER(e.credit) : "-"}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold whitespace-nowrap">
                        {formatYER(e.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold">
                  <tr>
                    <td colSpan={4} className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">
                      الإجمالي النهائي
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                      {formatYER(totalDebits)}
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                      {formatYER(totalCredits)}
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono text-emerald-800 whitespace-nowrap">
                      {formatYER(finalBalance)} ر.ي
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="pt-8 md:pt-10 flex justify-between items-center text-center font-bold text-[10px] md:text-xs">
              <div>
                <p className="text-slate-600 mb-6 md:mb-8">إعداد المحاسب</p>
                <p className="border-t border-slate-400 pt-1">................................</p>
              </div>
              <div>
                <p className="text-slate-600 mb-6 md:mb-8">اعتماد الإدارة المالية</p>
                <p className="border-t border-slate-400 pt-1">................................</p>
              </div>
              <div>
                <p className="text-slate-600 mb-6 md:mb-8">توقيع الشريك</p>
                <p className="border-t border-slate-400 pt-1">{selectedPartner.name}</p>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-200 text-center text-[9px] md:text-[11px] text-slate-500 font-mono">
              المنشأة: {companyName} ({cleanSlug}) | التاريخ: {new Date().toLocaleDateString("ar-YE")}
            </div>

            <div className="mt-6 md:mt-8 pt-4 border-t border-slate-200 flex items-center justify-end gap-3 print:hidden">
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-200 hover:bg-slate-300 cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => universalPrint("printable-partner-statement")}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
