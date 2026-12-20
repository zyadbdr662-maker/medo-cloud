import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Award,
  Settings,
  Users,
  History,
  Save,
  Search,
  RefreshCw,
  Plus,
  MinusCircle,
  CheckCircle2,
  AlertCircle,
  Coins,
  BookOpen,
  Calendar,
  Building2,
} from "lucide-react";
import {
  fetchLoyaltySettings,
  saveLoyaltySettings,
  fetchCustomerLoyaltyBalances,
  fetchLoyaltyLedger,
  manualLoyaltyTransaction,
  calculateRedeemValue,
  getDefaultLoyaltySettings,
  type LoyaltySettings,
  type LoyaltyLedgerRow,
  type LoyaltyCustomerBalanceRow,
  type LoyaltyTransactionType,
} from "../services/loyaltyPointsService";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { useActiveBranch } from "../hooks/useActiveBranch";
import { WindowModal } from "./ui/WindowModal";
import type { Customer } from "../types/erp";

export type LoyaltySubTab = "SETTINGS" | "BALANCES" | "LEDGER";

export interface LoyaltyProgramsViewProps {
  customers?: Customer[];
  defaultSubTab?: LoyaltySubTab;
  currencyLabel?: string;
}

function resolveActiveSlug(): string {
  try {
    const stored = typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : null;
    if (stored && stored.trim()) return stored.trim().toLowerCase();
    const fromSvc = TenantIsolationService.resolveActiveTenant() || TenantIsolationService.getActiveTenant();
    if (fromSvc && fromSvc.trim()) return fromSvc.trim().toLowerCase();
  } catch {
    // ignore
  }
  return "medo-tech";
}

export const LoyaltyProgramsView: React.FC<LoyaltyProgramsViewProps> = ({
  customers: propCustomers = [],
  defaultSubTab = "SETTINGS",
  currencyLabel = "ر.ي",
}) => {
  const { activeBranchId } = useActiveBranch();
  const [subTab, setSubTab] = useState<LoyaltySubTab>(defaultSubTab);
  const [activeSlug] = useState<string>(resolveActiveSlug);

  const [settings, setSettings] = useState<LoyaltySettings>(() => getDefaultLoyaltySettings(activeSlug));
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [cloudBalances, setCloudBalances] = useState<LoyaltyCustomerBalanceRow[]>([]);
  const [ledgerRows, setLedgerRows] = useState<LoyaltyLedgerRow[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [ledgerCustomerFilter, setLedgerCustomerFilter] = useState<string>("ALL");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<string>("ALL");

  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Manual Adjustment / Redemption Modal
  const [adjustTarget, setAdjustTarget] = useState<LoyaltyCustomerBalanceRow | null>(null);
  const [adjustType, setAdjustType] = useState<LoyaltyTransactionType>("earn");
  const [adjustPoints, setAdjustPoints] = useState<string>("10");
  const [adjustNote, setAdjustNote] = useState<string>("");
  const [isSubmittingAdjust, setIsSubmittingAdjust] = useState(false);

  const showNotice = useCallback((type: "success" | "error", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  }, []);

  const loadAll = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [loadedSettings, loadedCustomers, loadedLedger] = await Promise.all([
        fetchLoyaltySettings(activeSlug),
        fetchCustomerLoyaltyBalances(activeSlug, activeBranchId || null),
        fetchLoyaltyLedger(activeSlug, null, activeBranchId || null),
      ]);
      setSettings(loadedSettings);
      setCloudBalances(loadedCustomers);
      setLedgerRows(loadedLedger);
    } catch (err) {
      console.warn("[LoyaltyProgramsView] loadAll warning:", err);
    } finally {
      setIsLoadingData(false);
    }
  }, [activeSlug, activeBranchId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const handleLoyaltyUpdated = () => {
      void loadAll();
    };
    window.addEventListener("medo:loyalty_points_updated", handleLoyaltyUpdated);
    return () => window.removeEventListener("medo:loyalty_points_updated", handleLoyaltyUpdated);
  }, [loadAll]);

  const mergedCustomerBalances = useMemo(() => {
    const map = new Map<string, LoyaltyCustomerBalanceRow>();
    (Array.isArray(propCustomers) ? propCustomers : []).forEach((c) => {
      if (!c?.id || c.id === "WALK_IN") return;
      map.set(c.id, {
        id: c.id,
        name: c.nameAr || c.name || "عميل",
        phone: c.phone,
        loyalty_points: Number((c as any).loyaltyPoints ?? (c as any).loyalty_points ?? 0) || 0,
        branch_id: (c as any).branchId || (c as any).branch_id || null,
      });
    });
    cloudBalances.forEach((row) => {
      const existing = map.get(row.id);
      map.set(row.id, existing ? { ...existing, ...row } : row);
    });
    return Array.from(map.values()).sort((a, b) => b.loyalty_points - a.loyalty_points);
  }, [propCustomers, cloudBalances]);

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return mergedCustomerBalances;
    return mergedCustomerBalances.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        c.id.toLowerCase().includes(q)
    );
  }, [mergedCustomerBalances, searchTerm]);

  const customerNameById = useMemo(() => {
    const map = new Map<string, string>();
    mergedCustomerBalances.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [mergedCustomerBalances]);

  const filteredLedger = useMemo(() => {
    return ledgerRows.filter((row) => {
      if (ledgerCustomerFilter !== "ALL" && row.customer_id !== ledgerCustomerFilter) return false;
      if (ledgerTypeFilter !== "ALL" && row.transaction_type !== ledgerTypeFilter) return false;
      return true;
    });
  }, [ledgerRows, ledgerCustomerFilter, ledgerTypeFilter]);

  const totalPointsAllCustomers = useMemo(
    () => mergedCustomerBalances.reduce((s, c) => s + (c.loyalty_points || 0), 0),
    [mergedCustomerBalances]
  );

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const res = await saveLoyaltySettings(activeSlug, settings);
      setSettings(res.settings);
      showNotice(
        "success",
        res.cloudSynced
          ? "✅ تم حفظ إعدادات نقاط الولاء ومزامنتها مع Supabase بنجاح."
          : "✅ تم حفظ إعدادات نقاط الولاء بنجاح (سيتم المزامنة مع السحابة فور جاهزية جدول loyalty_settings)."
      );
    } catch (err: any) {
      showNotice("error", err?.message || "تعذر حفظ إعدادات النقاط");
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleOpenAdjustModal = (customer: LoyaltyCustomerBalanceRow, type: LoyaltyTransactionType) => {
    setAdjustTarget(customer);
    setAdjustType(type);
    setAdjustPoints(type === "redeem" ? String(Math.min(10, customer.loyalty_points || 10)) : "10");
    setAdjustNote("");
  };

  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const pts = Math.floor(Number(adjustPoints) || 0);
    if (pts <= 0) {
      showNotice("error", "يرجى إدخال عدد نقاط صحيح أكبر من صفر");
      return;
    }

    setIsSubmittingAdjust(true);
    try {
      const res = await manualLoyaltyTransaction({
        tenantSlug: activeSlug,
        customerId: adjustTarget.id,
        customerName: adjustTarget.name,
        points: pts,
        transactionType: adjustType,
        branchId: activeBranchId || adjustTarget.branch_id || undefined,
        createdBy: "مدير النظام",
        note: adjustNote.trim() || undefined,
      });

      if (!res.success) {
        showNotice("error", res.error || "تعذر تنفيذ الحركة");
        return;
      }

      showNotice(
        "success",
        `✅ تم تنفيذ الحركة وتحديث رصيد العميل "${adjustTarget.name}" إلى ${res.newBalance.toLocaleString()} نقطة.`
      );
      setAdjustTarget(null);
      await loadAll();
    } finally {
      setIsSubmittingAdjust(false);
    }
  };

  const getTypeBadge = (t: string) => {
    switch (t) {
      case "earn":
        return (
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
            اكتساب (+)
          </span>
        );
      case "redeem":
        return (
          <span className="px-2 py-0.5 rounded bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40 text-[11px] font-bold">
            استبدال (-)
          </span>
        );
      case "expire":
        return (
          <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 text-[11px] font-bold">
            انتهاء صلاحية (-)
          </span>
        );
      case "adjust":
      default:
        return (
          <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30 text-[11px] font-bold">
            تسوية
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 text-slate-100" dir="rtl">
      {/* Header Banner */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-lg">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227]">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white flex flex-wrap items-center gap-2">
              نظام نقاط العملاء (FUE / Loyalty) والربط المحاسبي
              <span className="px-2 py-0.5 text-[10px] rounded bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40 font-mono">
                {activeSlug}
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ضبط نسبة الاكتساب والاستبدال والصلاحية، متابعة أرصدة العملاء، وتوليد قيود محاسبية متوازنة تلقائياً
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 py-2 text-xs">
            <span className="text-slate-400 ml-1.5">إجمالي النقاط القائمة:</span>
            <span className="font-black text-[#C9A227] font-mono tabular-nums">
              {totalPointsAllCustomers.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={isLoadingData}
            className="min-h-[38px] px-3 bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] rounded-xl text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${isLoadingData ? "animate-spin" : ""}`} />
            تحديث
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border flex items-center gap-2 ${
            notice.type === "success"
              ? "bg-emerald-950/70 text-emerald-300 border-emerald-500/40"
              : "bg-rose-950/70 text-rose-300 border-rose-500/40"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 p-1.5 rounded-xl flex flex-wrap items-center gap-2 w-full sm:w-fit">
        {[
          { id: "SETTINGS" as LoyaltySubTab, label: "إعدادات النقاط والربط", icon: Settings },
          { id: "BALANCES" as LoyaltySubTab, label: `أرصدة العملاء (${mergedCustomerBalances.length})`, icon: Users },
          { id: "LEDGER" as LoyaltySubTab, label: `سجل الحركات (${ledgerRows.length})`, icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                active
                  ? "bg-[#C9A227] text-[#0A192F]"
                  : "text-slate-300 hover:bg-[#0A192F] hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SETTINGS */}
      {subTab === "SETTINGS" && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-6 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Coins className="w-5 h-5 text-[#C9A227]" />
                قواعد احتساب النقاط والربط المحاسبي
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                تُحتسب النقاط تلقائياً عند حفظ فواتير المبيعات وتُرحّل قيودها إلى دفتر اليومية
              </p>
            </div>
            <button
              type="submit"
              disabled={isSavingSettings}
              className="min-h-[40px] px-5 bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] font-black rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {isSavingSettings ? "جاري الحفظ..." : "حفظ إعدادات النقاط"}
            </button>
          </div>

          <label className="flex items-center justify-between gap-3 bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 cursor-pointer">
            <div>
              <div className="text-sm font-bold text-white">تفعيل نظام نقاط العملاء على فواتير البيع</div>
              <div className="text-xs text-slate-400 mt-0.5">
                عند التفعيل تُضاف النقاط تلقائياً لكل فاتورة بيع ويُسمح للعميل باستبدال رصيده
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.is_enabled}
              onChange={(e) => setSettings((s) => ({ ...s, is_enabled: e.target.checked }))}
              className="w-5 h-5 accent-[#C9A227]"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">نسبة الاكتساب (النقاط المكتسبة)</label>
              <input
                type="number"
                min={1}
                value={settings.earn_points_count}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, earn_points_count: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm font-black text-[#C9A227] font-mono"
              />
              <p className="text-[11px] text-slate-400">عدد النقاط الممنوحة</p>
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">لكل مبلغ مبيعات ({currencyLabel})</label>
              <input
                type="number"
                min={1}
                step="any"
                value={settings.earn_currency_amount}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, earn_currency_amount: Math.max(1, Number(e.target.value) || 100) }))
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm font-black text-white font-mono"
              />
              <p className="text-[11px] text-slate-400">
                مثال: {settings.earn_points_count} نقطة لكل {settings.earn_currency_amount} {currencyLabel}
              </p>
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 space-y-1.5">
              <label className="block text-xs font-bold text-slate-300">قيمة النقطة عند الاستبدال ({currencyLabel})</label>
              <input
                type="number"
                min={0.01}
                step="any"
                value={settings.redeem_value_per_point}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, redeem_value_per_point: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm font-black text-emerald-400 font-mono"
              />
              <p className="text-[11px] text-slate-400">
                1 نقطة = {settings.redeem_value_per_point} {currencyLabel}
              </p>
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 space-y-1.5">
              <label className="block text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#C9A227]" />
                صلاحية النقاط (بالأيام)
              </label>
              <input
                type="number"
                min={1}
                value={settings.expiry_days}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, expiry_days: Math.max(1, Number(e.target.value) || 365) }))
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm font-black text-white font-mono"
              />
              <p className="text-[11px] text-slate-400">تنتهي الصلاحية بعد {settings.expiry_days} يوماً</p>
            </div>
          </div>

          {/* Accounting Integration Mapping */}
          <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 space-y-4">
            <div className="flex items-center gap-2 text-xs font-black text-[#C9A227]">
              <BookOpen className="w-4 h-4" />
              الربط المحاسبي التلقائي (قيود متوازنة: مدين = دائن)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1 font-bold">رقم حساب مصروف النقاط</label>
                <input
                  type="text"
                  value={settings.expense_account_code}
                  onChange={(e) => setSettings((s) => ({ ...s, expense_account_code: e.target.value }))}
                  className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1 font-bold">رقم حساب التزامات النقاط</label>
                <input
                  type="text"
                  value={settings.liability_account_code}
                  onChange={(e) => setSettings((s) => ({ ...s, liability_account_code: e.target.value }))}
                  className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1 font-bold">رقم حساب إيراد المبيعات</label>
                <input
                  type="text"
                  value={settings.revenue_account_code}
                  onChange={(e) => setSettings((s) => ({ ...s, revenue_account_code: e.target.value }))}
                  className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
              <div className="bg-[#112240] border border-emerald-500/30 rounded-lg p-3">
                <div className="font-bold text-emerald-300 mb-1">قيد اكتساب النقاط (عند البيع):</div>
                <div className="text-slate-300 font-mono">
                  من حـ/ مصروف نقاط الولاء ({settings.expense_account_code}) ← إلى حـ/ التزامات نقاط الولاء ({settings.liability_account_code})
                </div>
              </div>
              <div className="bg-[#112240] border border-[#C9A227]/30 rounded-lg p-3">
                <div className="font-bold text-[#C9A227] mb-1">قيد استبدال النقاط:</div>
                <div className="text-slate-300 font-mono">
                  من حـ/ التزامات نقاط الولاء ({settings.liability_account_code}) ← إلى حـ/ إيراد المبيعات ({settings.revenue_account_code})
                </div>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: BALANCES */}
      {subTab === "BALANCES" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="بحث عن عميل بالاسم أو الهاتف..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl pr-10 pl-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div className="text-xs text-slate-400">
              قيمة النقطة الحالية: <span className="text-[#C9A227] font-bold">{settings.redeem_value_per_point} {currencyLabel}</span>
            </div>
          </div>

          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3">العميل</th>
                  <th className="p-3">الهاتف</th>
                  <th className="p-3 text-center">رصيد النقاط</th>
                  <th className="p-3 text-center">القيمة الاستبدالية</th>
                  <th className="p-3 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400">
                      لا يوجد عملاء مطابقين
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((cust) => {
                    const redeemVal = calculateRedeemValue(cust.loyalty_points, settings);
                    return (
                      <tr key={cust.id} className="hover:bg-[#0A192F]/50">
                        <td className="p-3 font-bold text-white">{cust.name}</td>
                        <td className="p-3 font-mono text-slate-300">{cust.phone || "—"}</td>
                        <td className="p-3 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] font-black font-mono tabular-nums">
                            <Award className="w-3.5 h-3.5" />
                            {cust.loyalty_points.toLocaleString()}
                          </span>
                        </td>
                        <td className="p-3 text-center font-mono text-emerald-400 font-bold">
                          {redeemVal.toLocaleString()} {currencyLabel}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleOpenAdjustModal(cust, "earn")}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/30 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" /> إضافة
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenAdjustModal(cust, "redeem")}
                              disabled={cust.loyalty_points <= 0}
                              className="px-2.5 py-1 rounded-lg bg-[#C9A227]/20 hover:bg-[#C9A227]/35 disabled:opacity-40 text-[#C9A227] border border-[#C9A227]/40 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <MinusCircle className="w-3 h-3" /> استبدال
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLedgerCustomerFilter(cust.id);
                                setSubTab("LEDGER");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-200 border border-[#1E3A8A] font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <History className="w-3 h-3" /> السجل
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: LEDGER */}
      {subTab === "LEDGER" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <select
              value={ledgerCustomerFilter}
              onChange={(e) => setLedgerCustomerFilter(e.target.value)}
              className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 text-xs text-white"
            >
              <option value="ALL">جميع العملاء</option>
              {mergedCustomerBalances.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.loyalty_points} نقطة)
                </option>
              ))}
            </select>

            <select
              value={ledgerTypeFilter}
              onChange={(e) => setLedgerTypeFilter(e.target.value)}
              className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 text-xs text-white"
            >
              <option value="ALL">جميع أنواع الحركات</option>
              <option value="earn">اكتساب (earn)</option>
              <option value="redeem">استبدال (redeem)</option>
              <option value="expire">انتهاء صلاحية (expire)</option>
              <option value="adjust">تسوية (adjust)</option>
            </select>
          </div>

          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">العميل</th>
                  <th className="p-3 text-center">نوع الحركة</th>
                  <th className="p-3 text-center">النقاط</th>
                  <th className="p-3">المستند المرجعي</th>
                  <th className="p-3">الفرع</th>
                  <th className="p-3">بواسطة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      لا توجد حركات نقاط مسجلة حتى الآن
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((row) => (
                    <tr key={row.id} className="hover:bg-[#0A192F]/50">
                      <td className="p-3 font-mono text-slate-300 whitespace-nowrap">
                        {new Date(row.created_at).toLocaleString("ar-EG")}
                      </td>
                      <td className="p-3 font-bold text-white">
                        {customerNameById.get(row.customer_id) || row.customer_id}
                      </td>
                      <td className="p-3 text-center">{getTypeBadge(row.transaction_type)}</td>
                      <td
                        className={`p-3 text-center font-mono font-black ${
                          row.points >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {row.points >= 0 ? `+${row.points}` : row.points}
                      </td>
                      <td className="p-3 font-mono text-slate-300">
                        {row.source_document_type ? `${row.source_document_type}: ` : ""}
                        {row.source_document_id || "—"}
                      </td>
                      <td className="p-3 text-slate-300">
                        {row.branch_id ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                            <Building2 className="w-3 h-3 text-[#C9A227]" />
                            {row.branch_id}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="p-3 text-slate-400">{row.created_by || "النظام"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Manual Earn / Redeem / Expire / Adjust */}
      <WindowModal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`حركة نقاط يدوية: ${adjustTarget?.name || ""}`}
        subtitle={`الرصيد الحالي: ${(adjustTarget?.loyalty_points || 0).toLocaleString()} نقطة`}
        icon={<Award className="w-4 h-4" />}
        maxWidthClass="max-w-md"
      >
        {adjustTarget && (
          <form onSubmit={handleSubmitAdjustment} className="p-5 space-y-4" dir="rtl">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">نوع الحركة</label>
              <select
                value={adjustType}
                onChange={(e) => setAdjustType(e.target.value as LoyaltyTransactionType)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="earn">إضافة نقاط (earn) — قيد مصروف/التزام</option>
                <option value="redeem">استبدال نقاط (redeem) — قيد التزام/إيراد</option>
                <option value="expire">إلغاء/انتهاء صلاحية (expire)</option>
                <option value="adjust">تسوية إدارية (adjust)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">عدد النقاط</label>
              <input
                type="number"
                min={1}
                value={adjustPoints}
                onChange={(e) => setAdjustPoints(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm font-black text-[#C9A227] font-mono"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                القيمة المحاسبية المعادلة:{" "}
                {calculateRedeemValue(Number(adjustPoints) || 0, settings).toLocaleString()} {currencyLabel}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">البيان / المرجع</label>
              <input
                type="text"
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
                placeholder="مثال: مكافأة ولاء أو استبدال مقابل خصم..."
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1E3A8A]/50">
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-xs font-bold text-slate-300"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSubmittingAdjust}
                className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black cursor-pointer"
              >
                {isSubmittingAdjust ? "جاري التنفيذ..." : "تنفيذ وترحيل القيد"}
              </button>
            </div>
          </form>
        )}
      </WindowModal>
    </div>
  );
};

export default LoyaltyProgramsView;
