import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ArrowLeft, ShieldCheck } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { MarketingHeader } from "../../components/marketing/MarketingHeader";
import { MarketingFooter } from "../../components/marketing/MarketingFooter";
import { PWAInstallButton } from "../../components/PWAInstallButton";

interface PharmacyMarketingPlan {
  id: string;
  name: string;
  price: number;
  pointsCost: number;
  modulesCount?: number;
  badge: string;
  recommended?: boolean;
  features: string[];
}

const DEFAULT_PHARMACY_PLANS: PharmacyMarketingPlan[] = [
  {
    id: "pharmacy_SHOP",
    name: "باقة المحل / الصيدلية",
    price: 5,
    pointsCost: 1000,
    badge: "اقتصادية",
    features: ["نقطة بيع POS ومخزون", "مبيعات ومشتريات ومرتجعات", "العملاء والموردون", "تقارير مبيعات يومية"],
  },
  {
    id: "pharmacy_BASIC",
    name: "الباقة التأسيسية",
    price: 29,
    pointsCost: 2500,
    badge: "نامية",
    features: ["كل ميزات المحل", "شجرة الحسابات والقيود", "سندات القبض والصرف", "المدينون والذمم (AR)"],
  },
  {
    id: "pharmacy_PRO",
    name: "الباقة الاحترافية",
    price: 79,
    pointsCost: 10000,
    badge: "الأكثر طلباً",
    recommended: true,
    features: ["كل ميزات التأسيسية", "الفروع المتعددة", "الموارد البشرية والرواتب", "الأصول ومراكز التكلفة"],
  },
  {
    id: "pharmacy_ENTERPRISE",
    name: "الباقة المؤسسية",
    price: 199,
    pointsCost: 100000,
    badge: "غير محدود",
    features: ["وصول كامل لجميع الوحدات", "مستخدمون وفروع غير محدودة", "الذكاء الاصطناعي وتعدد العملات", "نسخ BADR ودعم مخصص"],
  },
];

export const MarketingPharmacyPage: React.FC = () => {
  const navigate = useNavigate();
  const [liveOverrides, setLiveOverrides] = useState<
    Record<string, { name?: string; price?: number; pointsCost?: number; modulesCount?: number }>
  >({});

  const inFlightRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    const loadPharmacyPlans = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      try {
        const { data, error } = await supabase
          .from("plan_configurations")
          .select("plan_type, name_ar, price_usd, price, points_cost, points_price, allowed_modules")
          .limit(50);
        if (!mounted || error || !Array.isArray(data)) return;

        const next: Record<string, { name?: string; price?: number; pointsCost?: number; modulesCount?: number }> = {};
        data.forEach((row: any) => {
          const rawType = String(row.plan_type || "").trim();
          const lower = rawType.toLowerCase();
          if (!lower.startsWith("pharmacy_")) return;
          const normalizedKey = `pharmacy_${rawType.slice("pharmacy_".length).toUpperCase()}`;
          const rawPrice = Number(row.price_usd ?? row.price);
          const rawPoints = Number(row.points_cost ?? row.points_price);
          next[normalizedKey] = {
            name: typeof row.name_ar === "string" && row.name_ar.trim() ? row.name_ar.trim() : undefined,
            price: Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : undefined,
            pointsCost: Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : undefined,
            modulesCount: Array.isArray(row.allowed_modules) ? row.allowed_modules.length : undefined,
          };
        });
        setLiveOverrides(next);
      } catch {
        // retain defaults
      } finally {
        inFlightRef.current = false;
      }
    };
    void loadPharmacyPlans();
    return () => {
      mounted = false;
    };
  }, []);

  const pharmacyPlans = useMemo(
    () =>
      DEFAULT_PHARMACY_PLANS.map((base) => {
        const live = liveOverrides[base.id];
        if (!live) return base;
        return {
          ...base,
          name: live.name || base.name,
          price: live.price ?? base.price,
          pointsCost: live.pointsCost ?? base.pointsCost,
          modulesCount: live.modulesCount,
        };
      }),
    [liveOverrides]
  );

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden bg-[#0A192F] text-slate-100 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <MarketingHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <section className="text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-sky-300 text-xs font-bold">
            <ShieldCheck className="w-4 h-4" />
            <span>💊 تطبيق PWA مستقل للصيدليات والمنشآت</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight">
            نظام الصيدلية والمنشأة المتكامل
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            إدارة نقطة البيع، المخزون الدوائي، الصلاحيات، الذمم المدينة (AR)، والربط المحاسبي الآلي مع نسخ احتياطي .BADR وعمل دون اتصال.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate("/marketing/signup?suite=pharmacy")}
              className="px-7 py-3 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <span>ابدأ التجربة (14 يوم بعد الاعتماد)</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <PWAInstallButton variant="banner" />
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {pharmacyPlans.map((plan) => (
            <div
              key={plan.id}
              className={`bg-[#112240] rounded-2xl p-6 flex flex-col justify-between border-2 ${
                plan.recommended
                  ? "border-[#C9A227] shadow-xl shadow-[#C9A227]/10"
                  : "border-[#1E3A8A]/60"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="text-lg font-black text-white">{plan.name}</h2>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/40 shrink-0">
                    {plan.badge}
                  </span>
                </div>
                <div className="pb-4 mb-4 border-b border-[#1E3A8A]/50 flex items-baseline justify-between gap-2">
                  <div className="text-3xl font-black text-[#C9A227] tabular-nums">
                    ${plan.price} <span className="text-xs font-normal text-slate-400">/ شهر</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-300">
                    {plan.pointsCost.toLocaleString()} نقطة
                  </span>
                </div>
                {typeof plan.modulesCount === "number" && plan.modulesCount > 0 && (
                  <p className="text-[11px] font-bold text-[#C9A227] mb-3">
                    الوحدات المشمولة: {plan.modulesCount} وحدة
                  </p>
                )}
                <ul className="space-y-2 mb-6 text-xs text-slate-200">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/marketing/signup?suite=pharmacy&plan=${encodeURIComponent(plan.id)}`)}
                className={`w-full py-2.5 rounded-xl font-black text-xs cursor-pointer ${
                  plan.recommended
                    ? "bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F]"
                    : "bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-white border border-[#1E3A8A]"
                }`}
              >
                الترقية
              </button>
            </div>
          ))}
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default MarketingPharmacyPage;
