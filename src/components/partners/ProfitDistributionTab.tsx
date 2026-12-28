import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Coins,
  CheckCircle2,
  Printer,
  FileSpreadsheet,
  Send,
  AlertCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  X,
  Search,
  Undo2,
} from "lucide-react";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import {
  Partner,
  ProfitDistribution,
  CurrencyCode,
  PartnerWithdrawal,
  ERPUser,
} from "../../types/erp";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  PARTNERSHIP_YEARS,
  PartnershipFiscalYear,
  PartnershipPartner,
  PartnershipWithdrawal,
  PartnershipProfitShare,
  DEFAULT_SHARE_VALUES,
  DEFAULT_SALARY_EXPENSES,
  DEFAULT_RENT_EXPENSE,
  DEFAULT_MANAGEMENT_FEE_PERCENT,
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
  formatPercent,
  isBadrPartnerName,
  markProfitSharePaid,
  logPartnershipAudit,
  downloadPartnershipCsv,
} from "../../services/partnershipV2Service";
import { soundService } from "../../services/notificationSoundService";
import { universalPrint } from "../../utils/printHelper";

interface ProfitDistributionTabProps {
  /** Legacy props kept optional for backward compatibility — intentionally ignored in favor of Supabase */
  partners?: Partner[];
  distributions?: ProfitDistribution[];
  withdrawals?: PartnerWithdrawal[];
  displayCurrency?: CurrencyCode;
  onSaveDistribution?: (newDist: ProfitDistribution, autoPostJournal: boolean) => void;
  onMarkSharePaid?: (distId: string, partnerId: string) => void;
  activeSlug?: string;
  currentUser?: ERPUser;
}

interface GroupedDistributionYear {
  fiscalYear: number;
  netProfitFromYear: number;
  shares: PartnershipProfitShare[];
  totalGross: number;
  totalWithdrawalsOffset: number;
  totalNet: number;
  allPaid: boolean;
  paidCount: number;
}

const normalizePhone = (phone?: string | null): string =>
  String(phone || "").replace(/[^0-9]/g, "");

export const ProfitDistributionTab: React.FC<ProfitDistributionTabProps> = ({
  activeSlug,
  currentUser,
}) => {
  const cleanSlug = useMemo(
    () => String(activeSlug || getActivePartnershipSlug()).trim().toLowerCase(),
    [activeSlug]
  );

  const actorName = currentUser?.name || "الإدارة المعتمدة";
  const tenantDetails = TenantIsolationService.getActiveTenantDetails();
  const companyName = tenantDetails?.nameAr || "المنشأة النشطة";

  const [fiscalYears, setFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [dbPartners, setDbPartners] = useState<PartnershipPartner[]>([]);
  const [dbWithdrawals, setDbWithdrawals] = useState<PartnershipWithdrawal[]>([]);
  const [dbProfitShares, setDbProfitShares] = useState<PartnershipProfitShare[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [updatingShareKey, setUpdatingShareKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const [selectedFiscalYear, setSelectedFiscalYear] = useState<number>(2025);
  const [totalProfitInput, setTotalProfitInput] = useState<number>(0);
  const [manualProfitTouched, setManualProfitTouched] = useState<boolean>(false);
  const [reservedPercentage, setReservedPercentage] = useState<number>(0);
  const [notes, setNotes] = useState<string>(
    "توزيع الأرباح السنوية المعتمدة وفق حصص الشركاء في قاعدة البيانات"
  );
  const [showNewDistForm, setShowNewDistForm] = useState<boolean>(false);
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [selectedYearForPrint, setSelectedYearForPrint] = useState<number | null>(null);

  const inFlightRef = useRef<boolean>(false);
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
    const timer = window.setTimeout(() => setNoticeMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  // Body scroll lock cleanup for print modal
  useEffect(() => {
    if (selectedYearForPrint === null) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
    };
  }, [selectedYearForPrint]);

  const loadFromSupabase = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoading(true);
    setErrorMessage(null);

    try {
      const [fyRes, pRes, wRes, sRes] = await Promise.all([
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
          .from("partnership_withdrawals")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("withdrawal_date", { ascending: false }),
        sharedSupabaseClient
          .from("partnership_profit_shares")
          .select("*")
          .eq("tenant_slug", cleanSlug)
          .order("fiscal_year", { ascending: false }),
      ]);

      if (fyRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب السنوات المالية", fyRes.error));
      }
      if (pRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب الشركاء", pRes.error));
      }
      if (wRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب سجل المسحوبات", wRes.error));
      }
      if (sRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب توزيعات الأرباح", sRes.error));
      }

      if (!isMountedRef.current) return;
      const fyRows = (fyRes.data || []) as PartnershipFiscalYear[];
      const pRows = ((pRes.data || []) as PartnershipPartner[]).sort(
        (a, b) => Number(b.shares || 0) - Number(a.shares || 0)
      );
      setFiscalYears(fyRows);
      setDbPartners(pRows);
      setDbWithdrawals((wRes.data || []) as PartnershipWithdrawal[]);
      setDbProfitShares((sRes.data || []) as PartnershipProfitShare[]);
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

  // Sync net_profit input from partnership_fiscal_years whenever selected year or DB rows change
  const selectedFiscalYearRow = useMemo(
    () => fiscalYears.find((fy) => fy.fiscal_year === selectedFiscalYear) || null,
    [fiscalYears, selectedFiscalYear]
  );

  useEffect(() => {
    if (manualProfitTouched) return;
    setTotalProfitInput(Number(selectedFiscalYearRow?.net_profit || 0));
  }, [selectedFiscalYearRow, manualProfitTouched]);

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([...PARTNERSHIP_YEARS]);
    fiscalYears.forEach((fy) => yearSet.add(Number(fy.fiscal_year)));
    dbProfitShares.forEach((s) => yearSet.add(Number(s.fiscal_year)));
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [fiscalYears, dbProfitShares]);

  const activePartners = useMemo(
    () => dbPartners.filter((p) => p.is_active !== false && Number(p.shares || 0) > 0),
    [dbPartners]
  );

  const totalActiveShares = useMemo(
    () => Number(activePartners.reduce((s, p) => s + Number(p.shares || 0), 0).toFixed(4)),
    [activePartners]
  );

  const partnerByName = useMemo(() => {
    const map = new Map<string, PartnershipPartner>();
    for (const p of dbPartners) map.set(p.name, p);
    return map;
  }, [dbPartners]);

  // Compute reserved and distributable amount
  const reservedAmount = Math.round((totalProfitInput * reservedPercentage) / 100);
  const distributableAmount = Math.max(0, totalProfitInput - reservedAmount);

  // Preview calculation per partner (withdrawals strictly for selectedFiscalYear, no double deduction)
  const previewRows = useMemo(() => {
    return activePartners.map((p) => {
      const shares = Number(p.shares || 0);
      const sharePercent =
        totalActiveShares > 0 ? Number(((shares / totalActiveShares) * 100).toFixed(4)) : 0;
      const grossShare =
        totalActiveShares > 0
          ? Math.round((distributableAmount * shares) / totalActiveShares)
          : 0;
      const withdrawalsOffset = dbWithdrawals
        .filter(
          (w) => w.fiscal_year === selectedFiscalYear && w.partner_name === p.name
        )
        .reduce((sum, w) => sum + Number(w.amount || 0), 0);
      const netShare = grossShare - withdrawalsOffset;

      return {
        partner: p,
        shares,
        sharePercent,
        grossShare,
        withdrawalsOffset,
        netShare,
      };
    });
  }, [activePartners, totalActiveShares, distributableAmount, dbWithdrawals, selectedFiscalYear]);

  // Group persisted profit shares by fiscal year
  const groupedDistributions = useMemo<GroupedDistributionYear[]>(() => {
    const map = new Map<number, PartnershipProfitShare[]>();
    for (const s of dbProfitShares) {
      if (debouncedSearch) {
        const hay = `${s.partner_name} ${s.fiscal_year}`.toLowerCase();
        if (!hay.includes(debouncedSearch)) continue;
      }
      const list = map.get(s.fiscal_year) || [];
      list.push(s);
      map.set(s.fiscal_year, list);
    }

    const groups: GroupedDistributionYear[] = [];
    for (const [fy, shares] of map.entries()) {
      const fyRow = fiscalYears.find((item) => item.fiscal_year === fy);
      const sorted = [...shares].sort(
        (a, b) => Number(b.share_percent || 0) - Number(a.share_percent || 0)
      );
      const totalGross = sorted.reduce((acc, s) => acc + Number(s.gross_share || 0), 0);
      const totalWithdrawalsOffset = sorted.reduce(
        (acc, s) => acc + Number(s.withdrawals_offset || 0),
        0
      );
      const totalNet = sorted.reduce((acc, s) => acc + Number(s.net_share || 0), 0);
      const paidCount = sorted.filter((s) => Boolean(s.paid)).length;
      groups.push({
        fiscalYear: fy,
        netProfitFromYear: Number(fyRow?.net_profit || totalGross),
        shares: sorted,
        totalGross,
        totalWithdrawalsOffset,
        totalNet,
        allPaid: sorted.length > 0 && paidCount === sorted.length,
        paidCount,
      });
    }
    return groups.sort((a, b) => b.fiscalYear - a.fiscalYear);
  }, [dbProfitShares, fiscalYears, debouncedSearch]);

  const groupForPrint = useMemo(
    () =>
      selectedYearForPrint === null
        ? null
        : groupedDistributions.find((g) => g.fiscalYear === selectedYearForPrint) || null,
    [groupedDistributions, selectedYearForPrint]
  );

  const handleSelectYear = (year: number) => {
    setSelectedFiscalYear(year);
    setManualProfitTouched(false);
    const fyRow = fiscalYears.find((fy) => fy.fiscal_year === year);
    setTotalProfitInput(Number(fyRow?.net_profit || 0));
  };

  const handleApproveDistribution = async () => {
    if (saving) return;
    if (activePartners.length === 0 || totalActiveShares <= 0) {
      setErrorMessage("لا يوجد شركاء نشطون بأسهم موجبة لاعتماد قرار التوزيع.");
      return;
    }
    if (!Number.isFinite(totalProfitInput) || totalProfitInput <= 0) {
      setErrorMessage("يرجى إدخال صافي ربح سنوي أكبر من صفر لاعتماد التوزيع.");
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setNoticeMessage(null);

    try {
      // 1) Update/Upsert partnership_fiscal_years.net_profit
      const existingFy = fiscalYears.find((fy) => fy.fiscal_year === selectedFiscalYear);
      const fyPayload = {
        tenant_slug: cleanSlug,
        fiscal_year: selectedFiscalYear,
        status: existingFy?.status || "open",
        share_value: Number(
          existingFy?.share_value ?? DEFAULT_SHARE_VALUES[selectedFiscalYear] ?? 5_000_000
        ),
        salary_expense: Number(
          existingFy?.salary_expense ?? DEFAULT_SALARY_EXPENSES[selectedFiscalYear] ?? 0
        ),
        rent_expense: Number(existingFy?.rent_expense ?? DEFAULT_RENT_EXPENSE),
        management_fee_percent: Number(
          existingFy?.management_fee_percent ?? DEFAULT_MANAGEMENT_FEE_PERCENT
        ),
        management_fee_amount: Number(existingFy?.management_fee_amount ?? 0),
        opening_retained_earnings: Number(existingFy?.opening_retained_earnings ?? 0),
        net_profit: Number(totalProfitInput),
        closing_retained_earnings:
          Number(existingFy?.opening_retained_earnings ?? 0) + Number(totalProfitInput),
        notes: notes.trim() || existingFy?.notes || null,
      };

      const fyUpsert = await sharedSupabaseClient
        .from("partnership_fiscal_years")
        .upsert(fyPayload, { onConflict: "tenant_slug,fiscal_year" });

      if (fyUpsert.error) {
        // Fallback if unique constraint name differs
        const { data: fyExisting, error: fySelErr } = await sharedSupabaseClient
          .from("partnership_fiscal_years")
          .select("id")
          .eq("tenant_slug", cleanSlug)
          .eq("fiscal_year", selectedFiscalYear)
          .maybeSingle();

        if (fySelErr) {
          throw new Error(
            formatPartnershipError("تعذر تحديث صافي ربح السنة المالية", fyUpsert.error)
          );
        }
        if (fyExisting?.id) {
          const upd = await sharedSupabaseClient
            .from("partnership_fiscal_years")
            .update({ net_profit: Number(totalProfitInput), notes: fyPayload.notes })
            .eq("tenant_slug", cleanSlug)
            .eq("id", fyExisting.id);
          if (upd.error) {
            throw new Error(
              formatPartnershipError("تعذر تحديث سجل السنة المالية", upd.error)
            );
          }
        } else {
          const ins = await sharedSupabaseClient
            .from("partnership_fiscal_years")
            .insert(fyPayload);
          if (ins.error) {
            throw new Error(
              formatPartnershipError("تعذر إنشاء سجل السنة المالية", ins.error)
            );
          }
        }
      }

      // 2) Preserve previous paid flags for this fiscal year
      const paidMap = new Map<string, { paid: boolean; paid_at?: string | null }>();
      for (const s of dbProfitShares) {
        if (s.fiscal_year === selectedFiscalYear) {
          paidMap.set(s.partner_name, {
            paid: Boolean(s.paid),
            paid_at: s.paid_at ?? null,
          });
        }
      }

      const upsertRows: PartnershipProfitShare[] = previewRows.map((row) => {
        const prev = paidMap.get(row.partner.name);
        return {
          tenant_slug: cleanSlug,
          fiscal_year: selectedFiscalYear,
          partner_name: row.partner.name,
          share_percent: row.sharePercent,
          gross_share: row.grossShare,
          withdrawals_offset: row.withdrawalsOffset,
          net_share: row.netShare,
          paid: prev?.paid ?? false,
          paid_at: prev?.paid_at ?? null,
        };
      });

      const { error: upsertErr } = await sharedSupabaseClient
        .from("partnership_profit_shares")
        .upsert(upsertRows, { onConflict: "tenant_slug,fiscal_year,partner_name" });

      if (upsertErr) {
        // Fallback row-by-row with tenant_slug isolation
        for (const row of upsertRows) {
          const { data: existingRow, error: selErr } = await sharedSupabaseClient
            .from("partnership_profit_shares")
            .select("id")
            .eq("tenant_slug", cleanSlug)
            .eq("fiscal_year", row.fiscal_year)
            .eq("partner_name", row.partner_name)
            .maybeSingle();

          if (selErr) {
            throw new Error(
              formatPartnershipError("تعذر حفظ قرار توزيع الأرباح", upsertErr)
            );
          }

          if (existingRow?.id) {
            const upd = await sharedSupabaseClient
              .from("partnership_profit_shares")
              .update(row)
              .eq("tenant_slug", cleanSlug)
              .eq("id", existingRow.id);
            if (upd.error) {
              throw new Error(
                formatPartnershipError("تعذر تحديث حصة الشريك", upd.error)
              );
            }
          } else {
            const ins = await sharedSupabaseClient
              .from("partnership_profit_shares")
              .insert(row);
            if (ins.error) {
              throw new Error(
                formatPartnershipError("تعذر إدراج حصة الشريك", ins.error)
              );
            }
          }
        }
      }

      await logPartnershipAudit(cleanSlug, {
        fiscal_year: selectedFiscalYear,
        action: "APPROVE_PROFIT_DISTRIBUTION",
        actor: actorName,
        details: {
          total_profit: totalProfitInput,
          reserved_percent: reservedPercentage,
          distributable_amount: distributableAmount,
          partners_count: upsertRows.length,
        },
      });

      try {
        soundService.playSound("ROYAL_BANK_CHIME");
      } catch {
        // ignore audio errors
      }

      setNoticeMessage(
        `تم اعتماد وحفظ قرار توزيع أرباح السنة ${selectedFiscalYear} (${upsertRows.length} شريك) في Supabase بنجاح.`
      );
      setShowNewDistForm(false);
      setManualProfitTouched(false);
      await loadFromSupabase();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      if (isMountedRef.current) setSaving(false);
    }
  };

  const handleTogglePaid = async (share: PartnershipProfitShare, paid: boolean) => {
    const key = `${share.fiscal_year}__${share.partner_name}`;
    setUpdatingShareKey(key);
    setErrorMessage(null);
    try {
      await markProfitSharePaid(cleanSlug, share, paid, actorName);
      setNoticeMessage(
        paid
          ? `تم تسجيل صرف حصة الشريك ${share.partner_name} لسنة ${share.fiscal_year}.`
          : `تم إلغاء حالة صرف حصة الشريك ${share.partner_name} لسنة ${share.fiscal_year}.`
      );
      await loadFromSupabase();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    } finally {
      if (isMountedRef.current) setUpdatingShareKey(null);
    }
  };

  const handleExportCSV = (group: GroupedDistributionYear) => {
    downloadPartnershipCsv(
      `توزيع_أرباح_سنة_${group.fiscalYear}_${cleanSlug}.csv`,
      [
        "اسم الشريك",
        "نسبة الحصة (%)",
        "حصة الربح الإجمالية (ر.ي)",
        "خصم المسحوبات (ر.ي)",
        "الصافي المستحق (ر.ي)",
        "حالة الصرف",
        "تاريخ الصرف",
      ],
      group.shares.map((s) => [
        s.partner_name,
        Number(s.share_percent || 0).toFixed(2),
        Number(s.gross_share || 0),
        Number(s.withdrawals_offset || 0),
        Number(s.net_share || 0),
        s.paid ? "مدفوع" : "معتمد",
        s.paid_at ? String(s.paid_at).slice(0, 10) : "",
      ])
    );
    setNoticeMessage(`تم تصدير توزيع أرباح سنة ${group.fiscalYear} بصيغة CSV.`);
  };

  const buildWhatsappHref = (share: PartnershipProfitShare): string | null => {
    const partnerObj = partnerByName.get(share.partner_name);
    const phone = normalizePhone(partnerObj?.phone);
    if (!phone) return null;
    const fullPhone = phone.startsWith("967") ? phone : `967${phone}`;
    const msg = encodeURIComponent(
      `السلام عليكم ورحمة الله وبركاته،\nالأستاذ الشريك المحترم / ${share.partner_name}\n\nتم اعتماد توزيع أرباح السنة المالية ${share.fiscal_year}:\n- نسبة الحصة: ${formatPercent(Number(share.share_percent || 0))}\n- حصة الربح الإجمالية: ${formatYER(share.gross_share)} ر.ي\n- خصم المسحوبات: ${formatYER(share.withdrawals_offset)} ر.ي\n- الصافي المستحق: ${formatYER(share.net_share)} ر.ي\n\nمع خالص التقدير،\n${companyName}`
    );
    return `https://wa.me/${fullPhone}?text=${msg}`;
  };

  return (
    <div className="space-y-6 animate-in fade-in" dir="rtl">
      {/* Error Banner */}
      {errorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/60 text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-rose-300 mb-0.5">خطأ في بيانات توزيع الأرباح</strong>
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

      {/* Top Banner */}
      <div className="p-4 md:p-6 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg shadow-black/20">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-bold text-[#C9A227]">
              وحدة توزيع الأرباح (مربوطة مباشرةً بـ Supabase)
            </span>
            <span className="text-xs text-slate-400">
              · {activePartners.length} شريك نشط · {totalActiveShares} سهم
            </span>
          </div>
          <h2 className="text-lg font-black text-white">
            توزيع الأرباح وحصص الشركاء السنوية
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            يجلب صافي الربح من السنوات المالية، يحسب الحصص من جدول الشركاء، ويخصم مسحوبات السنة نفسها دون خصم مزدوج.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => void loadFromSupabase()}
            disabled={loading}
            className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewDistForm((prev) => !prev)}
            className="min-h-[40px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{showNewDistForm ? "إخفاء نموذج الإعداد" : "إعداد وتوزيع أرباح سنة"}</span>
          </button>
        </div>
      </div>

      {/* New Distribution Wizard Form */}
      {showNewDistForm && (
        <div className="p-4 md:p-6 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 space-y-6 animate-in slide-in-from-top-4">
          <div className="border-b border-[#1E3A8A]/50 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#C9A227] flex items-center gap-2">
              <Coins className="w-4 h-4 shrink-0" />
              <span>إعداد وحفظ قرار توزيع الأرباح في Supabase</span>
            </h3>
            <span className="text-xs text-slate-200 font-mono tabular-nums">
              إجمالي الأسهم النشطة: {totalActiveShares} سهم ({activePartners.length} شريك)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">السنة المالية *</label>
              <select
                value={selectedFiscalYear}
                onChange={(e) => handleSelectYear(parseInt(e.target.value, 10))}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                صافي الربح السنوي (ر.ي) *
                {selectedFiscalYearRow && Number(selectedFiscalYearRow.net_profit || 0) === 0 && (
                  <span className="text-amber-400 mr-1">(أدخل يدوياً)</span>
                )}
              </label>
              <input
                type="number"
                min="0"
                step="10000"
                value={totalProfitInput}
                onChange={(e) => {
                  setManualProfitTouched(true);
                  setTotalProfitInput(parseFloat(e.target.value) || 0);
                }}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 font-mono focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                نسبة الاحتياطي / المحتجز (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={reservedPercentage}
                  onChange={(e) =>
                    setReservedPercentage(
                      Math.min(100, Math.max(0, parseFloat(e.target.value) || 0))
                    )
                  }
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 font-mono focus:outline-none transition-colors"
                />
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">%</span>
              </div>
            </div>

            <div className="p-3 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50 flex flex-col justify-center">
              <span className="text-[11px] text-slate-400">القابل للتوزيع على الشركاء</span>
              <span className="text-base font-black text-emerald-400 font-mono tabular-nums">
                {formatYER(distributableAmount)} ر.ي
              </span>
            </div>
          </div>

          {/* Preview Table */}
          <div>
            <h4 className="text-xs font-bold text-slate-200 mb-2">
              معاينة التوزيع للسنة {selectedFiscalYear} (خصم مسحوبات {selectedFiscalYear} فقط — بدون خصم مزدوج):
            </h4>
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#112240]">
              <table className="w-full text-right text-xs min-w-[740px]">
                <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
                  <tr>
                    <th className="py-3 px-4 whitespace-nowrap">#</th>
                    <th className="py-3 px-4 whitespace-nowrap">اسم الشريك</th>
                    <th className="py-3 px-4 whitespace-nowrap">الأسهم</th>
                    <th className="py-3 px-4 whitespace-nowrap">النسبة</th>
                    <th className="py-3 px-4 text-emerald-400 whitespace-nowrap">حصة الربح الإجمالية</th>
                    <th className="py-3 px-4 text-rose-400 whitespace-nowrap">مسحوبات {selectedFiscalYear}</th>
                    <th className="py-3 px-4 text-[#C9A227] whitespace-nowrap">الصافي المستحق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                  {previewRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400">
                        لا يوجد شركاء نشطون في قاعدة البيانات.
                      </td>
                    </tr>
                  ) : (
                    previewRows.map((row, idx) => (
                      <tr key={row.partner.id || row.partner.name} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="p-3 text-slate-400 font-mono whitespace-nowrap">{idx + 1}</td>
                        <td className="p-3 font-bold text-white whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{row.partner.name}</span>
                            {isBadrPartnerName(row.partner.name) && (
                              <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227]" />
                            )}
                          </div>
                        </td>
                        <td className="p-3 font-mono tabular-nums text-slate-200 whitespace-nowrap">
                          {row.shares}
                        </td>
                        <td className="p-3 font-bold font-mono tabular-nums text-[#C9A227] whitespace-nowrap">
                          {formatPercent(row.sharePercent)}
                        </td>
                        <td className="p-3 font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                          {formatYER(row.grossShare)}
                        </td>
                        <td
                          className={`p-3 font-mono tabular-nums whitespace-nowrap ${
                            row.withdrawalsOffset > 0 ? "text-rose-400" : "text-slate-400"
                          }`}
                        >
                          {row.withdrawalsOffset > 0 ? `- ${formatYER(row.withdrawalsOffset)}` : "0"}
                        </td>
                        <td
                          className={`p-3 font-mono tabular-nums font-bold text-sm bg-[#0A192F]/60 whitespace-nowrap ${
                            row.netShare < 0 ? "text-rose-400" : "text-emerald-400"
                          }`}
                        >
                          {formatYER(row.netShare)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1">
              ملاحظات قرار التوزيع
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 focus:outline-none transition-colors"
            />
          </div>

          <div className="pt-3 border-t border-[#1E3A8A]/50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                يتم الحفظ في جدولي partnership_fiscal_years و partnership_profit_shares (UPSERT).
              </span>
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewDistForm(false)}
                className="min-h-[40px] px-4 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors whitespace-nowrap cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleApproveDistribution()}
                disabled={saving || previewRows.length === 0}
                className="min-h-[40px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saving ? "جاري الحفظ..." : "اعتماد قرار التوزيع"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & Header for Stored Distributions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-200">
          سجل قرارات توزيع الأرباح المحفوظة ({groupedDistributions.length} سنوات)
        </h3>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="بحث باسم الشريك أو السنة..."
            className="w-full h-[38px] bg-[#112240] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg pr-9 pl-3 text-xs text-slate-200 focus:outline-none transition-colors"
          />
        </div>
      </div>

      {/* Historical Distributions List */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-8 text-center bg-[#112240] border border-[#1E3A8A]/50 rounded-xl text-slate-400 text-xs">
            جاري تحميل توزيعات الأرباح من Supabase...
          </div>
        ) : groupedDistributions.length === 0 ? (
          <div className="p-8 text-center bg-[#112240] border border-[#1E3A8A]/50 rounded-xl text-slate-400 text-xs space-y-2">
            <p>لا توجد توزيعات أرباح مسجلة في Supabase لهذه المنشأة ({cleanSlug}).</p>
            <p className="text-[11px] text-slate-500">
              استخدم زر «إعداد وتوزيع أرباح سنة» بالأعلى لحفظ أول قرار توزيع.
            </p>
          </div>
        ) : (
          groupedDistributions.map((group) => (
            <div
              key={group.fiscalYear}
              className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl overflow-hidden shadow-lg shadow-black/20"
            >
              {/* Card Header */}
              <div className="p-4 md:p-5 border-b border-[#1E3A8A]/50 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#0A192F]">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#112240] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] font-black shrink-0">
                    {group.fiscalYear}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-white">
                        توزيع أرباح السنة المالية {group.fiscalYear}
                      </h4>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border whitespace-nowrap ${
                          group.allPaid
                            ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/40"
                            : "bg-amber-500/15 text-amber-400 border-amber-500/40"
                        }`}
                      >
                        {group.allPaid
                          ? "تم الصرف بالكامل"
                          : `مدفوع ${group.paidCount} من ${group.shares.length}`}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      مصدر البيانات: Supabase (partnership_profit_shares)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportCSV(group)}
                    className="min-h-[38px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#112240] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>تصدير CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedYearForPrint(group.fiscalYear)}
                    className="min-h-[38px] px-3 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>طباعة القرار</span>
                  </button>
                </div>
              </div>

              {/* Financial Summary Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-[#0A192F]/50 text-xs border-b border-[#1E3A8A]/50">
                <div>
                  <span className="text-slate-400 block">صافي ربح السنة:</span>
                  <span className="font-bold font-mono tabular-nums text-emerald-400">
                    {formatYER(group.netProfitFromYear)} ر.ي
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">إجمالي الحصص (قبل الخصم):</span>
                  <span className="font-bold font-mono tabular-nums text-slate-200">
                    {formatYER(group.totalGross)} ر.ي
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">إجمالي المسحوبات المخصومة:</span>
                  <span className="font-bold font-mono tabular-nums text-rose-400">
                    {formatYER(group.totalWithdrawalsOffset)} ر.ي
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">الصافي المستحق للشركاء:</span>
                  <span
                    className={`font-bold font-mono tabular-nums ${
                      group.totalNet < 0 ? "text-rose-400" : "text-[#C9A227]"
                    }`}
                  >
                    {formatYER(group.totalNet)} ر.ي
                  </span>
                </div>
              </div>

              {/* Shares Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[760px]">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">#</th>
                      <th className="py-3 px-4 whitespace-nowrap">الشريك</th>
                      <th className="py-3 px-4 whitespace-nowrap">النسبة</th>
                      <th className="py-3 px-4 whitespace-nowrap">الحصة الإجمالية</th>
                      <th className="py-3 px-4 whitespace-nowrap">خصم المسحوبات</th>
                      <th className="py-3 px-4 whitespace-nowrap">الصافي المستحق</th>
                      <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
                      <th className="py-3 px-4 whitespace-nowrap">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                    {group.shares.map((share, idx) => {
                      const waHref = buildWhatsappHref(share);
                      const rowKey = `${share.fiscal_year}__${share.partner_name}`;
                      const isUpdating = updatingShareKey === rowKey;
                      return (
                        <tr key={share.id || rowKey} className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="p-3 text-slate-400 font-mono whitespace-nowrap">{idx + 1}</td>
                          <td className="p-3 font-bold text-white whitespace-nowrap">
                            {share.partner_name}
                          </td>
                          <td className="p-3 font-mono tabular-nums text-[#C9A227] font-bold whitespace-nowrap">
                            {formatPercent(Number(share.share_percent || 0))}
                          </td>
                          <td className="p-3 font-mono tabular-nums text-emerald-300 whitespace-nowrap">
                            {formatYER(share.gross_share)}
                          </td>
                          <td
                            className={`p-3 font-mono tabular-nums whitespace-nowrap ${
                              Number(share.withdrawals_offset || 0) > 0
                                ? "text-rose-400"
                                : "text-slate-400"
                            }`}
                          >
                            {Number(share.withdrawals_offset || 0) > 0
                              ? `- ${formatYER(share.withdrawals_offset)}`
                              : "0"}
                          </td>
                          <td
                            className={`p-3 font-mono tabular-nums font-bold text-sm whitespace-nowrap ${
                              Number(share.net_share || 0) < 0
                                ? "text-rose-400"
                                : "text-emerald-400"
                            }`}
                          >
                            {formatYER(share.net_share)}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            {share.paid ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 whitespace-nowrap">
                                مدفوع
                                {share.paid_at ? ` (${String(share.paid_at).slice(0, 10)})` : ""}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/40 whitespace-nowrap">
                                معتمد وقيد الصرف
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              {!share.paid ? (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => void handleTogglePaid(share, true)}
                                  className="min-h-[32px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-[#b59020] text-[11px] font-black transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                                >
                                  {isUpdating ? "..." : "صرف الحصة"}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => void handleTogglePaid(share, false)}
                                  className="min-h-[32px] px-2.5 rounded-lg bg-[#0A192F] text-slate-300 border border-[#1E3A8A]/60 hover:text-white text-[11px] font-bold transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  title="إلغاء حالة الصرف"
                                >
                                  <Undo2 className="w-3 h-3" />
                                  <span>تراجع</span>
                                </button>
                              )}

                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg bg-[#0A192F] text-emerald-400 border border-[#1E3A8A]/50 hover:bg-emerald-600 hover:text-white transition-colors"
                                  title="إرسال إشعار عبر واتساب"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Printable Decision Modal */}
      {selectedYearForPrint !== null && groupForPrint && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-[#0A192F]/85 backdrop-blur-sm animate-in fade-in overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="طباعة قرار توزيع الأرباح"
        >
          <div
            id="printable-profit-distribution"
            className="bg-white text-slate-900 rounded-2xl w-full max-w-2xl p-6 md:p-8 overflow-y-auto max-h-[92vh] shadow-2xl relative font-sans overscroll-contain"
          >
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
              <h1 className="text-xl font-black">{companyName}</h1>
              <p className="text-xs text-slate-600 mt-1">
                {tenantDetails?.address || "الإدارة العامة"}
                {tenantDetails?.phone ? ` • هاتف: ${tenantDetails.phone}` : ""}
              </p>
              <h2 className="text-base font-bold text-emerald-800 mt-3">
                قرار توزيع أرباح السنة المالية {groupForPrint.fiscalYear}م
              </h2>
            </div>

            <div className="space-y-4 text-xs leading-relaxed">
              <div className="bg-slate-100 p-3 rounded-lg border border-slate-300 space-y-1">
                <p>
                  <strong>صافي ربح السنة:</strong>{" "}
                  <strong className="font-mono">
                    {formatYER(groupForPrint.netProfitFromYear)} ريال يمني
                  </strong>
                </p>
                <p>
                  <strong>إجمالي الحصص الإجمالية:</strong>{" "}
                  <strong className="font-mono">
                    {formatYER(groupForPrint.totalGross)} ريال يمني
                  </strong>
                </p>
                <p>
                  <strong>إجمالي المسحوبات المخصومة:</strong>{" "}
                  <strong className="font-mono">
                    {formatYER(groupForPrint.totalWithdrawalsOffset)} ريال يمني
                  </strong>
                </p>
                <p>
                  <strong>الصافي النهائي المستحق:</strong>{" "}
                  <strong className="font-mono">
                    {formatYER(groupForPrint.totalNet)} ريال يمني
                  </strong>
                </p>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-center text-xs mt-3">
                <thead className="bg-slate-200">
                  <tr>
                    <th className="border border-slate-300 p-2">اسم الشريك</th>
                    <th className="border border-slate-300 p-2">النسبة</th>
                    <th className="border border-slate-300 p-2">الحصة الإجمالية</th>
                    <th className="border border-slate-300 p-2">المسحوبات</th>
                    <th className="border border-slate-300 p-2">الصافي المستحق</th>
                    <th className="border border-slate-300 p-2">الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {groupForPrint.shares.map((s) => (
                    <tr key={s.id || s.partner_name}>
                      <td className="border border-slate-300 p-2 font-bold text-right pr-3">
                        {s.partner_name}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {formatPercent(Number(s.share_percent || 0))}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {formatYER(s.gross_share)}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono">
                        {formatYER(s.withdrawals_offset)}
                      </td>
                      <td className="border border-slate-300 p-2 font-mono font-bold">
                        {formatYER(s.net_share)}
                      </td>
                      <td className="border border-slate-300 p-2">
                        {s.paid ? "تم الصرف" : "معتمد"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-8 flex justify-between items-center text-center font-bold">
                <div>
                  <p className="text-slate-600 mb-8">المدير المالي</p>
                  <p className="border-t border-slate-400 pt-1">................................</p>
                </div>
                <div>
                  <p className="text-slate-600 mb-8">اعتماد الإدارة</p>
                  <p className="border-t border-slate-400 pt-1">{actorName}</p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-slate-200 text-center text-[11px] text-slate-500 font-mono">
              المنشأة: {companyName} ({cleanSlug}) | التاريخ: {new Date().toLocaleDateString("ar-YE")}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2 print:hidden">
              <button
                type="button"
                onClick={() => setSelectedYearForPrint(null)}
                className="min-h-[40px] px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-200 hover:bg-slate-300 whitespace-nowrap cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => universalPrint("printable-profit-distribution")}
                className="min-h-[40px] px-5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" />
                <span>طباعة المستند</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
