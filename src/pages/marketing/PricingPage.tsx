import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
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
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import {
  PlanType,
  PlanDynamicOverride,
  getEffectivePlanConfig,
  getPlanOverridesFromStorage,
  savePlanOverridesToStorage,
  normalizePlanKey,
} from "../../config/plans";
import { MarketingHeader } from "../../components/marketing/MarketingHeader";
import { MarketingFooter } from "../../components/marketing/MarketingFooter";

const PLAN_ORDER: PlanType[] = ["SHOP", "TRIAL", "BASIC", "PRO", "ENTERPRISE"];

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
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [planOverrides, setPlanOverrides] = useState<Record<string, PlanDynamicOverride>>(() =>
    getPlanOverridesFromStorage()
  );

  useEffect(() => {
    let mounted = true;
    const loadPlanConfigurations = async () => {
      try {
        const { data, error } = await supabase
          .from("plan_configurations")
          .select("plan_type, allowed_modules, terms, updated_at");
        if (!mounted || error || !Array.isArray(data) || data.length === 0) return;

        const nextMap: Record<string, PlanDynamicOverride> = { ...getPlanOverridesFromStorage() };
        data.forEach((row: any) => {
          const key = normalizePlanKey(row.plan_type);
          nextMap[key] = {
            plan_type: key,
            allowed_modules: Array.isArray(row.allowed_modules) ? row.allowed_modules : undefined,
            terms: typeof row.terms === "string" ? row.terms : undefined,
            updated_at: row.updated_at,
          };
        });
        setPlanOverrides(nextMap);
        savePlanOverridesToStorage(nextMap);
      } catch {
        // fallback gracefully to local defaults
      }
    };
    loadPlanConfigurations();
    return () => {
      mounted = false;
    };
  }, []);

  const plans = useMemo(
    () => PLAN_ORDER.map((key) => getEffectivePlanConfig(key, planOverrides)),
    [planOverrides]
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
      className="h-dvh w-full overflow-y-auto overflow-x-hidden touch-pan-y bg-[#0A192F] text-slate-100 font-sans selection:bg-[#C9A227] selection:text-[#0A192F]"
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
                  to={`/signup?plan=${plan.id}`}
                  className={`w-full min-h-[44px] rounded-xl text-center font-black text-sm transition-colors flex items-center justify-center gap-1.5 ${
                    isHighlighted
                      ? "bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F]"
                      : "bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-white"
                  }`}
                >
                  <span>اشترك الآن</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </div>

        {/* Detailed Feature Comparison Table across all 5 plans */}
        <section className="bg-[#112240] rounded-2xl border border-[#1E3A8A]/60 shadow-xl overflow-hidden">
          <div className="p-6 sm:p-8 border-b border-[#1E3A8A]/50 text-center space-y-2">
            <p className="text-xs font-black text-[#C9A227]">جدول مقارنة تفصيلي للميزات</p>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              مقارنة شاملة للباقات الخمسة والوحدات والصلاحيات
            </h2>
          </div>

          <div className="overflow-x-auto">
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