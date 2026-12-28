import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Plus,
  Search,
  Filter,
  Coins,
  Percent,
  RefreshCw,
  Edit,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  X,
  Save,
  Landmark,
  Loader2,
  FileText,
  CreditCard,
} from "lucide-react";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
  isBadrPartnerName,
  BADR_PARTNERSHIP_DEBT,
  type PartnershipPartner,
  type PartnershipCapitalEntry,
} from "../../services/partnershipV2Service";
import {
  Partner,
  PartnerContribution,
  ProfitDistribution,
  PartnerWithdrawal,
  CurrencyCode,
} from "../../types/erp";

interface PartnersDirectoryTabProps {
  partners?: Partner[];
  contributions?: PartnerContribution[];
  profitDistributions?: ProfitDistribution[];
  withdrawals?: PartnerWithdrawal[];
  displayCurrency?: CurrencyCode;
  activeSlug?: string;
  onOpenAddPartner?: () => void;
  onSelectPartner?: (partner: Partner) => void;
  onOpenStatement?: (partnerId: string) => void;
  onOpenAddContribution?: (partnerId: string) => void;
  onOpenAddWithdrawal?: (partnerId: string) => void;
  onEditPartner?: (partner: Partner) => void;
  onDeletePartner?: (partnerId: string) => void;
  onGoToProfits?: () => void;
}

interface PartnerDirectoryRow extends PartnershipPartner {
  sharesNum: number;
  sharePercent: number;
  contributionTotal: number;
  loanTotal: number;
  hasPrepaidRent: boolean;
  entryCount: number;
}

interface PartnerFormState {
  name: string;
  shares: string;
  join_year: string;
  is_active: boolean;
  phone: string;
  email: string;
  notes: string;
}

const EMPTY_FORM: PartnerFormState = {
  name: "",
  shares: "1",
  join_year: String(new Date().getFullYear()),
  is_active: true,
  phone: "",
  email: "",
  notes: "",
};

const EQUITY_COLORS = [
  "bg-[#C9A227]",
  "bg-emerald-500",
  "bg-sky-500",
  "bg-indigo-500",
  "bg-teal-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-violet-500",
];

function normalizeName(name?: string | null): string {
  return String(name || "")
    .trim()
    .replace(/\s+/g, " ");
}

function formatShares(val: number): string {
  const rounded = Math.round(val * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
}

export const PartnersDirectoryTab: React.FC<PartnersDirectoryTabProps> = ({
  partners: legacyPartnersProp = [],
  activeSlug: propSlug,
  onOpenStatement,
  onOpenAddWithdrawal,
  onGoToProfits,
}) => {
  const activeSlug = propSlug || getActivePartnershipSlug();

  const [partners, setPartners] = useState<PartnershipPartner[]>([]);
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [yearFilter, setYearFilter] = useState<string>("ALL");

  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingPartner, setEditingPartner] = useState<PartnershipPartner | null>(null);
  const [formState, setFormState] = useState<PartnerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const [deleteTarget, setDeleteTarget] = useState<PartnershipPartner | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 5000);
  }, []);

  const anyModalOpen = isFormOpen || deleteTarget !== null;
  useEffect(() => {
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (!saving && !deleting) {
          setIsFormOpen(false);
          setEditingPartner(null);
          setDeleteTarget(null);
        }
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow || "";
      document.body.style.touchAction = prevTouchAction || "";
      window.removeEventListener("keydown", handleEsc);
    };
  }, [anyModalOpen, saving, deleting]);

  const loadFromSupabase = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    try {
      const cleanSlug = String(activeSlug || "").trim();
      if (!cleanSlug) {
        throw new Error("معرّف المنشأة (tenant_slug) غير متوفر. تعذر جلب دليل الشركاء.");
      }

      const [partnersRes, capitalRes] = await Promise.all([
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

      if (partnersRes.error) {
        throw new Error(
          formatPartnershipError("تعذر جلب الشركاء من جدول partnership_partners", partnersRes.error)
        );
      }

      if (capitalRes.error) {
        throw new Error(
          formatPartnershipError(
            "تعذر جلب مساهمات رأس المال من جدول partnership_capital_entries",
            capitalRes.error
          )
        );
      }

      setPartners((partnersRes.data || []) as PartnershipPartner[]);
      setCapitalEntries((capitalRes.data || []) as PartnershipCapitalEntry[]);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "حدث خطأ غير متوقع أثناء جلب بيانات دليل الشركاء من Supabase.";
      console.error("[PartnersDirectoryTab] load error:", err);
      setErrorMsg(message);
      setPartners([]);
      setCapitalEntries([]);
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadFromSupabase();
  }, [loadFromSupabase]);

  const { rows, totalShares, totalContributions, totalLoans, activeCount, joinYears } =
    useMemo(() => {
      const rawTotalShares = partners.reduce(
        (sum, p) => sum + (Number(p.shares) || 0),
        0
      );
      const roundedTotalShares = Math.round(rawTotalShares * 1000) / 1000;

      let contribSum = 0;
      let loanSum = 0;
      let activeSum = 0;
      const yearsSet = new Set<number>();

      const computedRows: PartnerDirectoryRow[] = partners.map((p) => {
        const sharesNum = Number(p.shares) || 0;
        const sharePercent =
          roundedTotalShares > 0 ? (sharesNum / roundedTotalShares) * 100 : 0;

        const targetName = normalizeName(p.name);
        const pEntries = capitalEntries.filter(
          (e) => normalizeName(e.partner_name) === targetName
        );

        const contributionTotal = pEntries
          .filter((e) => e.entry_type !== "partner_loan")
          .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

        const dbLoanTotal = pEntries
          .filter((e) => e.entry_type === "partner_loan")
          .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

        const loanTotal =
          dbLoanTotal > 0
            ? dbLoanTotal
            : isBadrPartnerName(p.name)
            ? BADR_PARTNERSHIP_DEBT
            : 0;

        const hasPrepaidRent = pEntries.some(
          (e) => e.entry_type === "prepaid_rent"
        );

        contribSum += contributionTotal;
        loanSum += loanTotal;
        if (p.is_active !== false) activeSum += 1;
        if (Number.isFinite(Number(p.join_year))) {
          yearsSet.add(Number(p.join_year));
        }

        return {
          ...p,
          sharesNum,
          sharePercent,
          contributionTotal,
          loanTotal,
          hasPrepaidRent,
          entryCount: pEntries.length,
        };
      });

      return {
        rows: computedRows,
        totalShares: roundedTotalShares,
        totalContributions: contribSum,
        totalLoans: loanSum,
        activeCount: activeSum,
        joinYears: Array.from(yearsSet).sort((a, b) => a - b),
      };
    }, [partners, capitalEntries]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        (r.phone && r.phone.toLowerCase().includes(q)) ||
        (r.email && r.email.toLowerCase().includes(q)) ||
        (r.notes && r.notes.toLowerCase().includes(q));

      const isActive = r.is_active !== false;
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && isActive) ||
        (statusFilter === "INACTIVE" && !isActive);

      const matchesYear =
        yearFilter === "ALL" || String(r.join_year) === yearFilter;

      return matchesSearch && matchesStatus && matchesYear;
    });
  }, [rows, searchTerm, statusFilter, yearFilter]);

  const openAddModal = () => {
    setEditingPartner(null);
    setFormState({
      ...EMPTY_FORM,
      join_year: String(new Date().getFullYear()),
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditModal = (partner: PartnershipPartner) => {
    setEditingPartner(partner);
    setFormState({
      name: partner.name || "",
      shares: String(partner.shares ?? 1),
      join_year: String(partner.join_year ?? new Date().getFullYear()),
      is_active: partner.is_active !== false,
      phone: partner.phone || "",
      email: partner.email || "",
      notes: partner.notes || "",
    });
    setFormError(null);
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    if (saving) return;
    setIsFormOpen(false);
    setEditingPartner(null);
    setFormError(null);
  };

  const handleSavePartner = async () => {
    setFormError(null);
    const cleanName = formState.name.trim();
    const sharesVal = Number(formState.shares);
    const joinYearVal = Number(formState.join_year);

    if (!cleanName) {
      setFormError("يرجى إدخال اسم الشريك.");
      return;
    }
    if (!Number.isFinite(sharesVal) || sharesVal < 0) {
      setFormError("يرجى إدخال عدد أسهم صحيح (0 أو أكثر).");
      return;
    }
    if (!Number.isInteger(joinYearVal) || joinYearVal < 1990 || joinYearVal > 2100) {
      setFormError("يرجى إدخال سنة دخول صحيحة (مثال: 2022).");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        tenant_slug: activeSlug,
        name: cleanName,
        shares: sharesVal,
        join_year: joinYearVal,
        is_active: formState.is_active,
        phone: formState.phone.trim() || null,
        email: formState.email.trim() || null,
        notes: formState.notes.trim() || null,
      };

      if (editingPartner) {
        let query = sharedSupabaseClient
          .from("partnership_partners")
          .update(payload)
          .eq("tenant_slug", activeSlug);

        if (editingPartner.id) {
          query = query.eq("id", editingPartner.id);
        } else {
          query = query.eq("name", editingPartner.name);
        }

        const { error } = await query;
        if (error) {
          throw new Error(formatPartnershipError("تعذر تحديث بيانات الشريك", error));
        }
        showToast("success", `تم تحديث بيانات الشريك (${cleanName}) في Supabase بنجاح.`);
      } else {
        const { error } = await sharedSupabaseClient
          .from("partnership_partners")
          .insert(payload);
        if (error) {
          throw new Error(formatPartnershipError("تعذر إضافة الشريك الجديد", error));
        }
        showToast("success", `تمت إضافة الشريك (${cleanName}) إلى Supabase بنجاح.`);
      }

      setIsFormOpen(false);
      setEditingPartner(null);
      await loadFromSupabase();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "تعذر حفظ بيانات الشريك في قاعدة البيانات.";
      console.error("[PartnersDirectoryTab] save error:", err);
      setFormError(message);
      showToast("error", message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      let query = sharedSupabaseClient
        .from("partnership_partners")
        .delete()
        .eq("tenant_slug", activeSlug);

      if (deleteTarget.id) {
        query = query.eq("id", deleteTarget.id);
      } else {
        query = query.eq("name", deleteTarget.name);
      }

      const { error } = await query;
      if (error) {
        throw new Error(formatPartnershipError("تعذر حذف الشريك", error));
      }

      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      showToast("success", `تم حذف الشريك (${deletedName}) من قاعدة البيانات بنجاح.`);
      await loadFromSupabase();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "حدث خطأ أثناء حذف الشريك من Supabase.";
      console.error("[PartnersDirectoryTab] delete error:", err);
      showToast("error", message);
    } finally {
      setDeleting(false);
    }
  };

  const findLegacyPartnerId = (name: string): string | null => {
    const target = normalizeName(name);
    const found = legacyPartnersProp.find((p) => normalizeName(p.name) === target);
    return found?.id || null;
  };

  const companyName =
    TenantIsolationService.getActiveTenantDetails()?.nameAr || "مجموعة بن زياد";

  return (
    <div
      className="space-y-6 font-['Cairo','Tajawal',sans-serif] text-slate-100"
      dir="rtl"
    >
      {toastMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 shadow-lg shadow-black/20 ${
            toastMsg.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-300"
              : "bg-rose-500/15 border-rose-500/45 text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {toastMsg.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>{toastMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            aria-label="إغلاق الإشعار"
            className="min-w-[28px] min-h-[28px] rounded-lg inline-flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-black/20">
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-black text-rose-300">خطأ في جلب بيانات Supabase</div>
              <p className="mt-0.5 leading-relaxed">{errorMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadFromSupabase()}
            className="min-h-[38px] px-3.5 rounded-lg bg-[#0A192F] hover:bg-rose-500/25 border border-rose-400/50 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">إجمالي المساهمات (بدون الديون)</span>
            <Coins className="w-4 h-4 text-[#C9A227]" />
          </div>
          <div className="text-xl font-black text-emerald-400 font-mono tabular-nums">
            {formatYER(totalContributions)} <span className="text-xs font-bold">ر.ي</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            من جدول <span className="font-mono text-slate-300">partnership_capital_entries</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">عدد الشركاء (Supabase)</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-xl font-black text-white font-mono tabular-nums">
            {partners.length}{" "}
            <span className="text-xs font-normal text-slate-400">
              شركاء ({activeCount} نشط)
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {companyName} · <span className="font-mono text-[#C9A227]">{activeSlug}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">إجمالي الأسهم</span>
            <Percent className="w-4 h-4 text-[#C9A227]" />
          </div>
          <div className="text-xl font-black text-[#C9A227] font-mono tabular-nums">
            {formatShares(totalShares)}{" "}
            <span className="text-xs font-normal text-slate-300">سهم</span>
          </div>
          <div className="text-[11px] text-emerald-400 mt-1 font-mono tabular-nums">
            {totalShares > 0 ? "نسبة الملكية الإجمالية: 100.00%" : "لا توجد أسهم مسجلة"}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">ديون الشراكة (منفصلة عن الأسهم)</span>
            <Landmark className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-black text-amber-400 font-mono tabular-nums">
            {formatYER(totalLoans)} <span className="text-xs font-bold">ر.ي</span>
          </div>
          <div className="text-[11px] text-amber-300/80 mt-1 inline-flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-black">
              دين
            </span>
            <span>مستحق لا يُحتسب ضمن الأسهم</span>
          </div>
        </div>
      </div>

      {/* Visual Equity Bar */}
      <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 shadow-lg shadow-black/20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-200">
            شريط الملكية البصري (Visual Equity Bar — من الأسهم في Supabase):
          </span>
          <span className="font-mono text-[#C9A227] font-bold tabular-nums">
            {formatShares(totalShares)} سهم ({totalShares > 0 ? "100.00%" : "0.00%"})
          </span>
        </div>

        <div className="h-5 w-full bg-[#0A192F] rounded-full overflow-hidden flex p-0.5 border border-[#1E3A8A]/60 gap-0.5">
          {rows.length === 0 ? (
            <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500">
              {loading ? "جاري تحميل هيكل الملكية..." : "لا توجد بيانات أسهم للعرض"}
            </div>
          ) : (
            rows.map((r, idx) => (
              <div
                key={r.id || `${r.name}-${idx}`}
                style={{ width: `${Math.max(r.sharePercent, 0)}%` }}
                title={`${r.name}: ${formatShares(r.sharesNum)} سهم (${r.sharePercent.toFixed(2)}%)`}
                className={`h-full ${EQUITY_COLORS[idx % EQUITY_COLORS.length]} rounded-sm transition-all hover:opacity-90 cursor-pointer`}
              />
            ))
          )}
        </div>

        {rows.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs pt-1">
            {rows.map((r, idx) => (
              <div
                key={r.id || `${r.name}-legend-${idx}`}
                className="flex items-center gap-1.5"
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    EQUITY_COLORS[idx % EQUITY_COLORS.length]
                  }`}
                />
                <span className="text-slate-200 font-medium">{r.name}</span>
                <span className="font-mono text-[11px] text-[#C9A227] font-bold tabular-nums">
                  {formatShares(r.sharesNum)} سهم ({r.sharePercent.toFixed(2)}%)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Search, Filter, Refresh & Actions Bar */}
      <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-lg shadow-black/20">
        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-2.5 w-full">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث باسم الشريك، الهاتف، أو الملاحظات..."
              className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg pr-9 pl-3 text-xs text-slate-200 placeholder-slate-400 focus:outline-none transition-colors"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-[#C9A227] shrink-0 hidden sm:block" />
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")
              }
              aria-label="فلترة حسب الحالة"
              className="h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 focus:outline-none transition-colors"
            >
              <option value="ALL">جميع الحالات</option>
              <option value="ACTIVE">نشط فقط</option>
              <option value="INACTIVE">غير نشط فقط</option>
            </select>

            <select
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              aria-label="فلترة حسب سنة الدخول"
              className="h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 focus:outline-none transition-colors font-mono"
            >
              <option value="ALL">جميع سنوات الدخول</option>
              {joinYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  سنة {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
          <button
            type="button"
            onClick={() => void loadFromSupabase()}
            disabled={loading}
            className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>🔄 تحديث</span>
          </button>

          {onGoToProfits && (
            <button
              type="button"
              onClick={() => onGoToProfits()}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-[#C9A227] hover:text-[#0A192F] bg-[#0A192F] border border-[#C9A227]/50 hover:bg-[#C9A227] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>توزيع أرباح</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openAddModal()}
            className="min-h-[40px] px-3.5 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>إضافة شريك جديد</span>
          </button>
        </div>
      </div>

      {/* Partners Table */}
      <div className="border border-[#1E3A8A]/60 rounded-xl bg-[#112240] shadow-lg shadow-black/20 overflow-x-auto">
        <table className="w-full text-right text-xs min-w-[920px]">
          <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
            <tr>
              <th className="py-3 px-4 whitespace-nowrap">#</th>
              <th className="py-3 px-4 whitespace-nowrap">الاسم</th>
              <th className="py-3 px-4 whitespace-nowrap">الأسهم</th>
              <th className="py-3 px-4 whitespace-nowrap">النسبة%</th>
              <th className="py-3 px-4 whitespace-nowrap">سنة الدخول</th>
              <th className="py-3 px-4 whitespace-nowrap">المساهمة</th>
              <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
              <th className="py-3 px-4 text-center whitespace-nowrap">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A8A]/35 text-slate-200">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-10 text-center text-slate-300">
                  <div className="inline-flex items-center gap-2 text-xs font-bold">
                    <Loader2 className="w-4 h-4 animate-spin text-[#C9A227]" />
                    <span>جاري جلب بيانات الشركاء من Supabase...</span>
                  </div>
                </td>
              </tr>
            ) : partners.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-10 text-center">
                  <div className="max-w-md mx-auto space-y-3">
                    <Users className="w-10 h-10 text-slate-500 mx-auto" />
                    <div className="text-sm font-black text-slate-200">
                      لا يوجد شركاء مسجلون في Supabase لهذه المنشأة
                    </div>
                    <p className="text-xs text-slate-400">
                      المصدر: جدول <span className="font-mono text-[#C9A227]">partnership_partners</span> للمنشأة{" "}
                      <span className="font-mono text-slate-300">{activeSlug}</span>.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void loadFromSupabase()}
                        className="min-h-[38px] px-4 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>🔄 تحديث</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openAddModal()}
                        className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة شريك</span>
                      </button>
                    </div>
                  </div>
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  لا توجد نتائج مطابقة لخيارات البحث أو الفلترة الحالية.
                </td>
              </tr>
            ) : (
              filteredRows.map((r, idx) => {
                const isActive = r.is_active !== false;
                const legacyId = findLegacyPartnerId(r.name);
                return (
                  <tr
                    key={r.id || `${r.name}-${idx}`}
                    className="hover:bg-[#1E3A8A]/25 transition-colors"
                  >
                    <td className="p-3.5 font-mono text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>

                    <td className="p-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-100 whitespace-nowrap">
                          {r.name}
                        </span>
                        {isBadrPartnerName(r.name) && (
                          <span
                            title="شريك مدير"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] text-[10px] font-bold whitespace-nowrap"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>إدارة</span>
                          </span>
                        )}
                        {r.loanTotal > 0 && (
                          <span
                            title="دين على الشراكة — منفصل عن الأسهم"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/45 text-amber-300 text-[10px] font-black whitespace-nowrap font-mono tabular-nums"
                          >
                            <span>دين: {formatYER(r.loanTotal)} ر.ي</span>
                          </span>
                        )}
                        {r.hasPrepaidRent && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300 text-[10px] font-bold whitespace-nowrap">
                            إيجار مقدم
                          </span>
                        )}
                      </div>
                      {(r.phone || r.email) && (
                        <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-3 font-mono">
                          {r.phone && <span dir="ltr">{r.phone}</span>}
                          {r.email && <span dir="ltr">{r.email}</span>}
                        </div>
                      )}
                    </td>

                    <td className="p-3.5 whitespace-nowrap font-mono tabular-nums font-bold text-white">
                      {formatShares(r.sharesNum)}{" "}
                      <span className="text-[11px] font-normal text-slate-400">سهم</span>
                    </td>

                    <td className="p-3.5 whitespace-nowrap font-mono tabular-nums font-black text-[#C9A227] text-sm">
                      {r.sharePercent.toFixed(2)}%
                    </td>

                    <td className="p-3.5 whitespace-nowrap font-mono tabular-nums text-slate-200">
                      {r.join_year}
                    </td>

                    <td className="p-3.5 whitespace-nowrap font-mono tabular-nums">
                      <div className="font-bold text-emerald-400">
                        {formatYER(r.contributionTotal)}{" "}
                        <span className="text-[10px] font-normal text-emerald-300/80">ر.ي</span>
                      </div>
                    </td>

                    <td className="p-3.5 whitespace-nowrap">
                      {isActive ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold">
                          نشط
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-500/15 border border-slate-500/40 text-slate-300 text-[11px] font-bold">
                          غير نشط
                        </span>
                      )}
                    </td>

                    <td className="p-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        {legacyId && onOpenStatement && (
                          <button
                            type="button"
                            onClick={() => onOpenStatement(legacyId)}
                            title="كشف حساب"
                            className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        )}
                        {legacyId && onOpenAddWithdrawal && (
                          <button
                            type="button"
                            onClick={() => onOpenAddWithdrawal(legacyId)}
                            title="تسجيل مسحوبات"
                            className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-amber-400 hover:text-amber-300 hover:bg-amber-500/15 transition-colors cursor-pointer"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          title="تعديل الشريك"
                          aria-label={`تعديل ${r.name}`}
                          className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-sky-300 hover:text-white hover:bg-[#1E3A8A]/60 transition-colors cursor-pointer"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(r)}
                          title="حذف الشريك"
                          aria-label={`حذف ${r.name}`}
                          className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-rose-400 hover:text-rose-200 hover:bg-rose-500/20 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="bg-[#0A192F] border-t border-[#1E3A8A]/70 font-bold text-xs">
              <tr>
                <td colSpan={2} className="p-3.5 text-slate-200">
                  الإجمالي الكلي ({partners.length} شركاء):
                </td>
                <td className="p-3.5 font-mono tabular-nums text-white whitespace-nowrap">
                  {formatShares(totalShares)} سهم
                </td>
                <td className="p-3.5 font-mono tabular-nums text-[#C9A227] whitespace-nowrap">
                  {totalShares > 0 ? "100.00%" : "0.00%"}
                </td>
                <td className="p-3.5 text-slate-400">—</td>
                <td className="p-3.5 font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                  {formatYER(totalContributions)} ر.ي
                  {totalLoans > 0 && (
                    <span className="block text-[10px] text-amber-300 font-normal mt-0.5">
                      + دين منفصل: {formatYER(totalLoans)} ر.ي
                    </span>
                  )}
                </td>
                <td className="p-3.5 text-emerald-300 whitespace-nowrap">
                  {activeCount} نشط
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Add / Edit Partner Modal */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 font-['Cairo','Tajawal',sans-serif]"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="partner-dir-form-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFormModal();
          }}
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 shrink-0">
              <h3
                id="partner-dir-form-title"
                className="text-base font-black text-white"
              >
                {editingPartner ? "تعديل بيانات الشريك" : "إضافة شريك جديد"}
              </h3>
              <button
                type="button"
                onClick={() => closeFormModal()}
                aria-label="إغلاق"
                className="min-w-[34px] min-h-[34px] rounded-lg bg-[#112240] hover:bg-rose-500/20 border border-[#1E3A8A] text-slate-300 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/45 text-rose-300 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1.5">
                  اسم الشريك <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="الاسم الكامل للشريك"
                  className="w-full h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    عدد الأسهم <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={formState.shares}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, shares: e.target.value }))
                    }
                    className="w-full h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    سنة الدخول <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="number"
                    min="1990"
                    max="2100"
                    value={formState.join_year}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, join_year: e.target.value }))
                    }
                    className="w-full h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    رقم الهاتف
                  </label>
                  <input
                    type="text"
                    value={formState.phone}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    dir="ltr"
                    placeholder="77XXXXXXX"
                    className="w-full h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    البريد الإلكتروني
                  </label>
                  <input
                    type="email"
                    value={formState.email}
                    onChange={(e) =>
                      setFormState((prev) => ({ ...prev, email: e.target.value }))
                    }
                    dir="ltr"
                    placeholder="partner@example.com"
                    className="w-full h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-200 mb-1.5">
                  ملاحظات
                </label>
                <textarea
                  rows={3}
                  value={formState.notes}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="ملاحظات اختيارية حول الشريك أو مساهمته..."
                  className="w-full p-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white resize-y"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formState.is_active}
                  onChange={(e) =>
                    setFormState((prev) => ({ ...prev, is_active: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#C9A227]"
                />
                <span className="text-xs font-bold text-slate-200">
                  شريك نشط في الشراكة
                </span>
              </label>
            </div>

            <div className="px-5 py-3.5 bg-[#0A192F] border-t border-[#1E3A8A]/70 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => closeFormModal()}
                disabled={saving}
                className="min-h-[38px] px-4 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleSavePartner()}
                disabled={saving}
                className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>{saving ? "جاري الحفظ..." : editingPartner ? "حفظ التعديل" : "إضافة الشريك"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="partner-dir-delete-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="bg-[#112240] border border-rose-500/50 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-4 bg-[#0A192F] border-b border-rose-500/30 flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
              <h3
                id="partner-dir-delete-title"
                className="text-sm font-black text-white"
              >
                تأكيد حذف الشريك من Supabase
              </h3>
            </div>
            <div className="p-5 space-y-2 text-xs text-slate-200 leading-relaxed">
              <p>
                هل أنت متأكد من حذف الشريك{" "}
                <strong className="text-[#C9A227]">{deleteTarget.name}</strong> من جدول{" "}
                <span className="font-mono text-slate-300">partnership_partners</span> للمنشأة{" "}
                <span className="font-mono text-slate-300">{activeSlug}</span>؟
              </p>
              <p className="text-rose-300/90">
                لا يمكن التراجع عن هذا الإجراء بعد التنفيذ.
              </p>
            </div>
            <div className="px-5 py-3.5 bg-[#0A192F] border-t border-[#1E3A8A]/70 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="min-h-[38px] px-4 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleting}
                className="min-h-[38px] px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>{deleting ? "جاري الحذف..." : "تأكيد الحذف"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
