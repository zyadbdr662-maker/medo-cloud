import React, { useState, useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Check,
  X,
  Minus,
  ShieldCheck,
  Building2,
  Star,
  Crown,
  Zap,
  Clock,
  ArrowLeft,
  AlertTriangle,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import {
  PlanType,
  PlanDynamicOverride,
  SpecializedSuiteKey,
  SPECIALIZED_PLANS_CONFIG,
  SPECIALIZED_PLAN_ORDER,
  getEffectivePlanConfig,
  getPlanOverridesFromStorage,
  savePlanOverridesToStorage,
  normalizePlanKey,
} from "../../config/plans";
import { MarketingHeader } from "../../components/marketing/MarketingHeader";
import { MarketingFooter } from "../../components/marketing/MarketingFooter";

const PLAN_ORDER: Array<SpecializedSuiteKey | PlanType> = [
  "pro_trader_suite",
  "qat_farming_suite",
  "civil_defense_suite",
  "SHOP",
  "TRIAL",
  "BASIC",
  "PRO",
  "ENTERPRISE",
];

const CORE_PLAN_ORDER: PlanType[] = PLAN_ORDER.filter(
  (key): key is PlanType => !SPECIALIZED_PLAN_ORDER.includes(key as SpecializedSuiteKey)
);

interface SpecializedLiveMeta {
  priceMonthlyUSD: number;
  priceYearlyUSD: number;
  pointsCost: number;
  billingCycle: string;
}

interface PharmacyPlanMeta {
  id: string;
  name: string;
  priceMonthly: number;
  pointsCost: number;
  modulesCount?: number;
}

const DEFAULT_PHARMACY_PLANS: PharmacyPlanMeta[] = [
  { id: "pharmacy_SHOP", name: "المحل / الصيدلية", priceMonthly: 5, pointsCost: 1000 },
  { id: "pharmacy_BASIC", name: "التأسيسية", priceMonthly: 29, pointsCost: 2500 },
  { id: "pharmacy_PRO", name: "الاحترافية", priceMonthly: 79, pointsCost: 10000 },
  { id: "pharmacy_ENTERPRISE", name: "المؤسسية", priceMonthly: 199, pointsCost: 100000 },
];

const SUITE_QUERY_MAP: Record<SpecializedSuiteKey, string> = {
  pro_trader_suite: "pro_trader",
  qat_farming_suite: "qat_farmer",
  civil_defense_suite: "civil_defense",
};

interface GeneralLiveMeta {
  priceMonthlyUSD?: number;
  priceYearlyUSD?: number;
  pointsCost?: number;
}

const COMPARISON_MODULE_ROWS: Array<{ label: string; moduleKey: string }> = [
  { label: "نقاط البيع والمبيعات والمرتجعات", moduleKey: "SALES_RETURNS" },
  { label: "المخزون السلعي وحركة الأصناف", moduleKey: "INVENTORY" },
  { label: "الخزائن والبنوك وسندات القبض والصرف", moduleKey: "VOUCHERS" },
  { label: "شجرة الحسابات والقيود والتقارير", moduleKey: "CHART_OF_ACCOUNTS" },
  { label: "إدارة الفروع وتقاريرها الموحدة", moduleKey: "BRANCH_MANAGEMENT" },
  { label: "الأصول الثابتة ومراكز التكلفة", moduleKey: "FIXED_ASSETS" },
  { label: "الموارد البشرية والرواتب (HR)", moduleKey: "HUMAN_RESOURCES" },
  { label: "الشراكات وتوزيع الأرباح", moduleKey: "PARTNERS" },
  { label: "تعدد العملات وإعادة التقييم (IAS 21)", moduleKey: "CURRENCY_SETTINGS" },
  { label: "الفوترة الإلكترونية (ZATCA)", moduleKey: "E_INVOICING" },
  { label: "النسخ الاحتياطي السحابي التلقائي", moduleKey: "SCHEDULED_BACKUP" },
  { label: "العمل دون اتصال والمزامنة (Offline PWA)", moduleKey: "CLOUD_SYNC" },
  { label: "المساعد المالي بالذكاء الاصطناعي (MeDo AI)", moduleKey: "AI_ASSISTANT" },
];

const PLAN_STORAGE_LABEL: Record<PlanType, string> = {
  SHOP: "5 GB سحابي",
  TRIAL: "5 GB سحابي",
  BASIC: "25 GB سحابي",
  PRO: "100 GB سحابي",
  ENTERPRISE: "غير محدود",
};

const PLAN_SUPPORT_LABEL: Record<PlanType, string> = {
  SHOP: "دعم عبر البريد",
  TRIAL: "دعم إرشادي (14 يوماً)",
  BASIC: "دعم فني مباشر",
  PRO: "أولوية قصوى + واتساب",
  ENTERPRISE: "مدير حساب مخصص 24/7",
};

export const PricingPage: React.FC = () => {
  const navigate = useNavigate();
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [planOverrides, setPlanOverrides] = useState<Record<string, PlanDynamicOverride>>(() =>
    getPlanOverridesFromStorage()
  );
  const [specializedLive, setSpecializedLive] = useState<Partial<Record<SpecializedSuiteKey, SpecializedLiveMeta>>>({});
  const [pharmacyLive, setPharmacyLive] = useState<Record<string, Partial<PharmacyPlanMeta>>>({});
  const [generalLive, setGeneralLive] = useState<Partial<Record<PlanType, GeneralLiveMeta>>>({});
  const [planLoadError, setPlanLoadError] = useState<string | null>(null);

  const inFlightRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    const loadPlanConfigurations = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const { data, error } = await supabase
          .from("plan_configurations")
          .select("plan_type, name_ar, price_usd, price, points_cost, points_price, billing_cycle, allowed_modules, terms, updated_at")
          .limit(100);
        if (!mounted) return;
        if (error) {
          setPlanLoadError(`تعذر تحديث الأسعار المباشرة من الخادم: ${error.message}`);
          return;
        }
        if (!Array.isArray(data) || data.length === 0) return;

        const nextMap: Record<string, PlanDynamicOverride> = { ...getPlanOverridesFromStorage() };
        const nextSpecialized: Partial<Record<SpecializedSuiteKey, SpecializedLiveMeta>> = {};
        const nextPharmacy: Record<string, Partial<PharmacyPlanMeta>> = {};
        const nextGeneral: Partial<Record<PlanType, GeneralLiveMeta>> = {};

        data.forEach((row: any) => {
          const rawPlanType = String(row.plan_type || "").trim();
          const lowerType = rawPlanType.toLowerCase();

          if (
            lowerType === "pro_trader_suite" ||
            lowerType === "qat_farming_suite" ||
            lowerType === "civil_defense_suite"
          ) {
            const suiteKey = lowerType as SpecializedSuiteKey;
            const defaults = SPECIALIZED_PLANS_CONFIG[suiteKey];
            const rawPrice = Number(row.price_usd ?? row.price);
            const monthlyPrice =
              Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : defaults.priceMonthlyUSD;
            const rawPoints = Number(row.points_cost ?? row.points_price);
            const pointsCost =
              Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : defaults.defaultPoints;
            nextSpecialized[suiteKey] = {
              priceMonthlyUSD: monthlyPrice,
              priceYearlyUSD: monthlyPrice > 0 ? monthlyPrice * 10 : defaults.priceYearlyUSD,
              pointsCost,
              billingCycle: String(row.billing_cycle || "MONTHLY").toUpperCase(),
            };
            return;
          }

          if (lowerType.startsWith("pharmacy_")) {
            const normalizedPhKey = `pharmacy_${rawPlanType.slice("pharmacy_".length).toUpperCase()}`;
            const rawPrice = Number(row.price_usd ?? row.price);
            const rawPoints = Number(row.points_cost ?? row.points_price);
            nextPharmacy[normalizedPhKey] = {
              name: typeof row.name_ar === "string" && row.name_ar.trim() ? row.name_ar.trim() : undefined,
              priceMonthly: Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : undefined,
              pointsCost: Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : undefined,
              modulesCount: Array.isArray(row.allowed_modules) ? row.allowed_modules.length : undefined,
            };
            return;
          }

          const key = normalizePlanKey(rawPlanType);
          nextMap[key] = {
            plan_type: key,
            allowed_modules: Array.isArray(row.allowed_modules) ? row.allowed_modules : undefined,
            terms: typeof row.terms === "string" ? row.terms : undefined,
            updated_at: row.updated_at,
          };
          const rawPrice = Number(row.price_usd ?? row.price);
          const rawPoints = Number(row.points_cost ?? row.points_price);
          if (Number.isFinite(rawPrice) && rawPrice >= 0) {
            nextGeneral[key] = {
              priceMonthlyUSD: rawPrice,
              priceYearlyUSD: rawPrice > 0 ? rawPrice * 10 : 0,
              pointsCost: Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : undefined,
            };
          } else if (Number.isFinite(rawPoints) && rawPoints > 0) {
            nextGeneral[key] = {
              ...(nextGeneral[key] || {}),
              pointsCost: rawPoints,
            };
          }
        });

        setPlanLoadError(null);
        setSpecializedLive(nextSpecialized);
        setPharmacyLive(nextPharmacy);
        setGeneralLive(nextGeneral);
        setPlanOverrides(nextMap);
        savePlanOverridesToStorage(nextMap);
      } catch (err: any) {
        if (!mounted) return;
        setPlanLoadError(`تعذر تحديث الأسعار المباشرة: ${err?.message || "خطأ غير متوقع"}`);
      } finally {
        inFlightRef.current = false;
      }
    };
    loadPlanConfigurations();
    return () => {
      mounted = false;
    };
  }, []);

  const specializedPlans = useMemo(
    () =>
      SPECIALIZED_PLAN_ORDER.map((key) => {
        const base = SPECIALIZED_PLANS_CONFIG[key];
        const live = specializedLive[key];
        return {
          ...base,
          priceMonthlyUSD: live?.priceMonthlyUSD ?? base.priceMonthlyUSD,
          priceYearlyUSD: live?.priceYearlyUSD ?? base.priceYearlyUSD,
          pointsCost: live?.pointsCost ?? base.defaultPoints,
          billingCycle: live?.billingCycle ?? "MONTHLY",
        };
      }),
    [specializedLive]
  );

  const pharmacyPlans = useMemo(
    () =>
      DEFAULT_PHARMACY_PLANS.map((base) => {
        const live = pharmacyLive[base.id];
        return {
          ...base,
          name: live?.name ?? base.name,
          priceMonthly: live?.priceMonthly ?? base.priceMonthly,
          pointsCost: live?.pointsCost ?? base.pointsCost,
          modulesCount: live?.modulesCount,
        };
      }),
    [pharmacyLive]
  );

  const plans = useMemo(
    () =>
      CORE_PLAN_ORDER.map((key) => {
        const cfg = getEffectivePlanConfig(key, planOverrides);
        const live = generalLive[key];
        return {
          ...cfg,
          priceMonthlyUSD: live?.priceMonthlyUSD ?? cfg.priceMonthlyUSD,
          priceYearlyUSD: live?.priceYearlyUSD ?? cfg.priceYearlyUSD,
          maxPoints: live?.pointsCost ?? cfg.maxPoints,
        };
      }),
    [planOverrides, generalLive]
  );

  const getPlanIcon = (id: PlanType) => {
    switch (id) {
      case "SHOP":
        return <Zap className="w-6 h-6 text-[#C9A227]" />;
      case "TRIAL":
        return <Clock className="w-6 h-6 text-[#C9A227]" />;
      case "BASIC":
        return <Building2 className="w-6 h-6 text-[#C9A227]" />;
      case "PRO":
        return <Star className="w-6 h-6 text-[#C9A227]" />;
      case "ENTERPRISE":
        return <Crown className="w-6 h-6 text-[#C9A227]" />;
    }
  };

  return (
    <div
      className="min-h-screen w-full relative bg-[#0A192F] text-slate-100 font-sans selection:bg-[#C9A227] selection:text-[#0A192F]"
      dir="rtl"
    >
      <MarketingHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
        {/* Highlight Banner */}
        <div className="bg-[#112240] border border-[#C9A227]/40 text-slate-200 text-center py-3.5 px-4 font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C9A227] shrink-0" />
          <span>
            جميع الباقات تتضمن عزل بيانات مستقل لكل منشأة مع إمكانية الترقية في أي وقت دون فقدان البيانات
          </span>
        </div>

        {/* Title + Billing Toggle */}
        <div className="text-center space-y-5">
          <div>
            <p className="text-xs font-black text-[#C9A227] mb-2">
              تسعير ديناميكي معتمد
            </p>
            <h1
              className="font-black text-white mb-3"
              style={{ fontSize: "clamp(1.85rem, 3.6vw, 2.85rem)", textWrap: "balance" }}
            >
              باقات الاشتراك الخمسة لمنظومة MeDo ERP
            </h1>
            <p className="text-slate-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
              قارن حدود المستخدمين والفروع والوحدات المحاسبية الفعلية لكل باقة، ثم قدّم طلب تفعيل منشأتك مباشرة.
            </p>
          </div>

          <div className="inline-flex items-center bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setBillingCycle("MONTHLY")}
              className={`min-h-[44px] px-5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                billingCycle === "MONTHLY"
                  ? "bg-[#C9A227] text-[#0A192F] font-black"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              الفوترة الشهرية
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("YEARLY")}
              className={`min-h-[44px] px-5 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                billingCycle === "YEARLY"
                  ? "bg-[#C9A227] text-[#0A192F] font-black"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              الفوترة السنوية (وفر شهرين)
            </button>
          </div>
        </div>

        {planLoadError && (
          <div className="bg-amber-500/10 border border-amber-500/40 text-amber-200 rounded-xl p-3.5 text-xs sm:text-sm flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{planLoadError}</span>
          </div>
        )}

        {/* Specialized Suites Section */}
        <section className="space-y-6">
          <div className="text-center space-y-1.5">
            <p className="text-xs font-black text-[#C9A227]">أنظمة مستقلة متخصصة</p>
            <h2 className="text-2xl sm:text-3xl font-black text-white">الباقات المتخصصة</h2>
            <p className="text-xs sm:text-sm text-slate-400">
              ابدأ فوراً بحساب مستقل ومعزول تماماً مع 14 يوم تجريبي مجاني
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {specializedPlans.map((suite) => {
              const isEmerald = suite.color === "emerald";
              const isCrimson = suite.color === "crimson";
              const price = billingCycle === "MONTHLY" ? suite.priceMonthlyUSD : suite.priceYearlyUSD;
              return (
                <div
                  key={suite.id}
                  className={`bg-[#112240] p-6 sm:p-7 rounded-2xl border-2 flex flex-col justify-between transition-colors shadow-xl ${
                    isEmerald
                      ? "border-emerald-500/60 hover:border-emerald-400"
                      : isCrimson
                      ? "border-rose-500/60 hover:border-rose-400"
                      : "border-[#C9A227]/70 hover:border-[#C9A227]"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center text-2xl bg-[#0A192F] border ${
                            isEmerald
                              ? "border-emerald-500/50"
                              : isCrimson
                              ? "border-rose-500/50"
                              : "border-[#C9A227]/50"
                          }`}
                        >
                          <span aria-hidden="true">{suite.emoji}</span>
                        </div>
                        <div>
                          <h3 className="text-xl font-black text-white">{suite.name_ar}</h3>
                          <p className="text-xs text-slate-400">{suite.description}</p>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-black px-3 py-1 rounded-full shrink-0 border ${
                          isEmerald
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                            : isCrimson
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : "bg-[#C9A227]/15 text-[#C9A227] border-[#C9A227]/40"
                        }`}
                      >
                        {suite.badge}
                      </span>
                    </div>

                    <div className="pb-5 mb-5 border-b border-[#1E3A8A]/50 flex flex-wrap items-end justify-between gap-3">
                      <div className="text-3xl font-black text-white tabular-nums">
                        ${price}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          / {billingCycle === "MONTHLY" ? "شهر" : "سنة"}
                        </span>
                      </div>
                      <div
                        className={`text-xs font-bold px-3 py-1.5 rounded-lg bg-[#0A192F] border tabular-nums ${
                          isEmerald
                            ? "border-emerald-500/40 text-emerald-300"
                            : isCrimson
                            ? "border-rose-500/40 text-rose-300"
                            : "border-[#C9A227]/40 text-[#C9A227]"
                        }`}
                      >
                        {suite.pointsCost.toLocaleString("en-US")} نقطة
                      </div>
                    </div>

                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-6 text-right">
                      {suite.features.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-200 leading-relaxed">
                          <Check
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              isEmerald ? "text-emerald-400" : isCrimson ? "text-rose-400" : "text-[#C9A227]"
                            }`}
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/marketing/signup?suite=${SUITE_QUERY_MAP[suite.id]}&plan=${encodeURIComponent(suite.id)}`)
                    }
                    className={`w-full min-h-[46px] rounded-xl text-center font-black text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                      isEmerald
                        ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                        : isCrimson
                        ? "bg-rose-600 hover:bg-rose-500 text-white"
                        : "bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F]"
                    }`}
                  >
                    <span>الترقية</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Pharmacy Suite 4 Plans */}
          <div className="bg-[#112240] p-6 sm:p-7 rounded-2xl border-2 border-sky-500/60 hover:border-sky-400 shadow-xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl bg-[#0A192F] border border-sky-500/50">
                  <span aria-hidden="true">💊</span>
                </div>
                <div>
                  <h3 className="text-xl font-black text-white">نظام الصيدلية والمنشأة</h3>
                  <p className="text-xs text-slate-400">
                    4 باقات مطابقة للنظام العام مع تطبيق PWA مستقل ونظام الذمم المدينة (AR)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/marketing/pharmacy")}
                className="px-5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#0A192F] font-black text-xs flex items-center gap-2 cursor-pointer"
              >
                <span>عرض باقات الصيدلية</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-center">
              {pharmacyPlans.map((pp) => (
                <div
                  key={pp.id}
                  className="bg-[#0A192F] border border-sky-500/35 rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-200">{pp.name}</p>
                    <p className="text-2xl font-black text-[#C9A227] tabular-nums">
                      ${billingCycle === "MONTHLY" ? pp.priceMonthly : pp.priceMonthly * 10}
                      <span className="text-[11px] font-normal text-slate-400">
                        {" "}
                        / {billingCycle === "MONTHLY" ? "شهر" : "سنة"}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {pp.pointsCost.toLocaleString("en-US")} نقطة
                      {typeof pp.modulesCount === "number" ? ` · ${pp.modulesCount} وحدة` : ""}
                    </p>
                  </div>
                  <Link
                    to={`/marketing/signup?suite=pharmacy&plan=${encodeURIComponent(pp.id)}`}
                    className="w-full min-h-[38px] rounded-lg bg-sky-500/20 hover:bg-sky-500 border border-sky-500/50 text-sky-200 hover:text-[#0A192F] font-black text-xs flex items-center justify-center gap-1 transition-colors"
                  >
                    <span>الترقية</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* General Plans Section */}
        <section className="space-y-6">
          <div className="text-center space-y-1.5">
            <p className="text-xs font-black text-[#C9A227]">منظومة MeDo ERP الشاملة</p>
            <h2 className="text-2xl sm:text-3xl font-black text-white">الباقات العامة</h2>
          </div>

          {/* 5 Dynamic Plan Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5 items-stretch">
          {plans.map((plan) => {
            const price = billingCycle === "MONTHLY" ? plan.priceMonthlyUSD : plan.priceYearlyUSD;
            const isFree = price === 0;
            const isHighlighted = Boolean(plan.recommended);

            return (
              <div
                key={plan.id}
                className={`bg-[#112240] p-6 rounded-2xl flex flex-col justify-between transition-colors ${
                  isHighlighted
                    ? "border-2 border-[#C9A227] shadow-2xl shadow-[#C9A227]/10"
                    : "border border-[#1E3A8A]/50 hover:border-[#C9A227]/50"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 flex items-center justify-center">
                      {getPlanIcon(plan.id)}
                    </div>
                    {isHighlighted && (
                      <span className="text-[11px] font-black text-[#C9A227]">الأكثر طلباً</span>
                    )}
                  </div>

                  <h2 className="text-lg font-black text-white mb-1">{plan.nameAr}</h2>
                  <p className="text-xs text-slate-400 leading-relaxed mb-5 min-h-[42px]">
                    {plan.descriptionAr}
                  </p>

                  <div className="pb-5 mb-5 border-b border-[#1E3A8A]/50">
                    {isFree ? (
                      <div className="text-3xl font-black text-[#C9A227]">
                        مجاناً{" "}
                        <span className="text-xs font-normal text-slate-400">/ 14 يوماً</span>
                      </div>
                    ) : (
                      <div className="text-3xl font-black text-white tabular-nums">
                        ${price}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          / {billingCycle === "MONTHLY" ? "شهر" : "سنة"}
                        </span>
                      </div>
                    )}

                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-300 tabular-nums">
                      <div className="bg-[#0A192F] rounded-lg px-2.5 py-1.5 border border-[#1E3A8A]/50">
                        المستخدمون: {plan.maxUsers >= 999 ? "غير محدود" : plan.maxUsers}
                      </div>
                      <div className="bg-[#0A192F] rounded-lg px-2.5 py-1.5 border border-[#1E3A8A]/50">
                        الفروع: {plan.maxBranches >= 99 ? "غير محدود" : plan.maxBranches}
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-2.5 mb-6 text-right">
                    {plan.featuresAr.slice(0, 6).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={`/marketing/signup?suite=tenant&plan=${plan.id}`}
                  className={`w-full min-h-[44px] rounded-xl text-center font-black text-sm transition-colors flex items-center justify-center gap-1.5 ${
                    isHighlighted
                      ? "bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F]"
                      : "bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-white"
                  }`}
                >
                  <span>الترقية</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
          </div>
        </section>

        {/* Detailed Feature Comparison Table across all 5 plans */}
        <section className="bg-[#112240] rounded-2xl border border-[#1E3A8A]/60 shadow-xl overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-[#1E3A8A]/50 text-center space-y-2">
            <p className="text-xs font-black text-[#C9A227]">جدول مقارنة تفصيلي للميزات</p>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              مقارنة شاملة للباقات الخمسة والوحدات والصلاحيات
            </h2>
          </div>

          <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x">
            <table className="w-full text-right text-xs sm:text-sm border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-[#C9A227]/40 bg-[#C9A227]/15 text-[#C9A227]">
                  <th className="p-4 font-black">الميزة / المعيار التشغيلي</th>
                  {plans.map((p) => (
                    <th key={p.id} className="p-4 font-black text-center text-white">
                      {p.nameAr}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                  <td className="p-4 font-bold text-slate-200">
                    السعر ({billingCycle === "MONTHLY" ? "شهري" : "سنوي"})
                  </td>
                  {plans.map((p) => {
                    const val = billingCycle === "MONTHLY" ? p.priceMonthlyUSD : p.priceYearlyUSD;
                    return (
                      <td key={p.id} className="p-4 text-center font-black text-[#C9A227] tabular-nums">
                        {val === 0 ? "مجانية (14 يوماً)" : `$${val}`}
                      </td>
                    );
                  })}
                </tr>

                <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                  <td className="p-4 font-bold text-slate-200">الوحدات المشمولة</td>
                  {plans.map((p) => (
                    <td key={p.id} className="p-4 text-center text-[#C9A227] font-black tabular-nums">
                      {p.allowedModules.length} وحدة
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                  <td className="p-4 font-bold text-slate-200">عدد المستخدمين</td>
                  {plans.map((p) => (
                    <td key={p.id} className="p-4 text-center text-slate-300 tabular-nums">
                      {p.maxUsers >= 999 ? "غير محدود" : p.maxUsers}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                  <td className="p-4 font-bold text-slate-200">عدد الفروع</td>
                  {plans.map((p) => (
                    <td key={p.id} className="p-4 text-center text-slate-300 tabular-nums">
                      {p.maxBranches >= 99 ? "غير محدود" : p.maxBranches}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                  <td className="p-4 font-bold text-slate-200">التخزين السحابي</td>
                  {plans.map((p) => (
                    <td key={p.id} className="p-4 text-center text-slate-300">
                      {PLAN_STORAGE_LABEL[p.id]}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                  <td className="p-4 font-bold text-slate-200">الدعم الفني</td>
                  {plans.map((p) => (
                    <td key={p.id} className="p-4 text-center text-slate-300">
                      {PLAN_SUPPORT_LABEL[p.id]}
                    </td>
                  ))}
                </tr>

                <tr className="hover:bg-[#1E3A8A]/20 transition-colors">
                  <td className="p-4 font-bold text-slate-200">ربط واجهات البرمجة (API)</td>
                  {plans.map((p) => (
                    <td key={p.id} className="p-4 text-center">
                      {p.id === "ENTERPRISE" ? (
                        <Check className="w-5 h-5 text-emerald-400 mx-auto" aria-label="متاح" />
                      ) : p.id === "PRO" ? (
                        <Minus className="w-5 h-5 text-slate-400 mx-auto" aria-label="محدود" />
                      ) : (
                        <X className="w-5 h-5 text-rose-400/80 mx-auto" aria-label="غير متاح" />
                      )}
                    </td>
                  ))}
                </tr>

                {COMPARISON_MODULE_ROWS.map((row) => (
                  <tr key={row.moduleKey} className="hover:bg-[#1E3A8A]/20 transition-colors">
                    <td className="p-4 font-medium text-slate-200">{row.label}</td>
                    {plans.map((p) => {
                      const included = p.allowedModules.includes(row.moduleKey);
                      return (
                        <td key={p.id} className="p-4 text-center">
                          {included ? (
                            <Check className="w-5 h-5 text-emerald-400 mx-auto" aria-label="مشمول" />
                          ) : (
                            <X className="w-5 h-5 text-rose-400/75 mx-auto" aria-label="غير مشمول" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default PricingPage;