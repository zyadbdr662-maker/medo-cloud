import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, CheckCircle2, ShieldCheck, Clock, Building2, UploadCloud, Image as ImageIcon, Smartphone, Wallet, Globe, Rocket, Crown, Building, Store, AlertTriangle, ArrowLeft } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { SPECIALIZED_PLANS_CONFIG, SPECIALIZED_PLAN_ORDER, type SpecializedSuiteKey } from "../config/plans";

interface ClientSubscriptionViewProps {
  tenantSlug: string;
  companyName: string;
  currentPlan: string;
  expiresAt: string;
  entityType?: "tenant" | "pharmacy" | "pro_trader" | "qat_farmer" | "civil_defense";
}

export const ClientSubscriptionView: React.FC<ClientSubscriptionViewProps> = ({
  tenantSlug,
  companyName,
  currentPlan,
  expiresAt,
  entityType,
}) => {
  const navigate = useNavigate();
  const resolvedEntityType: "tenant" | "pharmacy" | "pro_trader" | "qat_farmer" | "civil_defense" =
    entityType ||
    (currentPlan.toLowerCase().startsWith("pharmacy")
      ? "pharmacy"
      : currentPlan.toLowerCase().includes("pro_trader")
      ? "pro_trader"
      : currentPlan.toLowerCase().includes("qat_farm")
      ? "qat_farmer"
      : currentPlan.toLowerCase().includes("civil_defense")
      ? "civil_defense"
      : "tenant");
  const [selectedPlan, setSelectedPlan] = useState<string>("PRO");
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [specializedMeta, setSpecializedMeta] = useState<
    Partial<Record<SpecializedSuiteKey, { priceMonthly: number; priceYearly: number; points: number }>>
  >({});
  const [livePlanMeta, setLivePlanMeta] = useState<
    Record<string, { priceMonthly?: number; priceYearly?: number; points?: number; nameAr?: string; modulesCount?: number }>
  >({});
  const [specializedError, setSpecializedError] = useState<string | null>(null);
  
  // حالات بيانات التحويل
  const [transferNumber, setTransferNumber] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<{ type: "error" | "success" | "info"; message: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (type: "error" | "success" | "info", message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    const fetchAllPlanConfigs = async () => {
      try {
        const { data, error } = await supabase
          .from("plan_configurations")
          .select("*");
        if (!mounted) return;
        if (error) {
          setSpecializedError(`تعذر جلب أسعار الباقات من الخادم: ${error.message}`);
          return;
        }
        if (!Array.isArray(data)) return;

        const nextMeta: Partial<
          Record<SpecializedSuiteKey, { priceMonthly: number; priceYearly: number; points: number }>
        > = {};
        const nextLiveMap: Record<
          string,
          { priceMonthly?: number; priceYearly?: number; points?: number; nameAr?: string; modulesCount?: number }
        > = {};

        data.forEach((row: any) => {
          const rawType = String(row.plan_type || "").trim();
          const lower = rawType.toLowerCase();
          if (
            lower === "pro_trader_suite" ||
            lower === "qat_farming_suite" ||
            lower === "civil_defense_suite"
          ) {
            const key = lower as SpecializedSuiteKey;
            const defaults = SPECIALIZED_PLANS_CONFIG[key];
            const rawPrice = Number(row.price_usd ?? row.price);
            const priceMonthly =
              Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : defaults.priceMonthlyUSD;
            const rawPoints = Number(row.points_cost ?? row.points_price);
            const points =
              Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : defaults.defaultPoints;
            nextMeta[key] = {
              priceMonthly,
              priceYearly: priceMonthly > 0 ? priceMonthly * 10 : defaults.priceYearlyUSD,
              points,
            };
            return;
          }

          const normalizedKey = lower.startsWith("pharmacy_")
            ? `pharmacy_${rawType.slice("pharmacy_".length).toUpperCase()}`
            : rawType.toUpperCase() === "BASIC"
            ? "STARTER"
            : rawType.toUpperCase();
          const rawPrice = Number(row.price_usd ?? row.price);
          const rawPoints = Number(row.points_cost ?? row.points_price);
          nextLiveMap[normalizedKey] = {
            priceMonthly: Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : undefined,
            priceYearly: Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice * 10 : undefined,
            points: Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : undefined,
            nameAr: typeof row.name_ar === "string" && row.name_ar.trim() ? row.name_ar.trim() : undefined,
            modulesCount: Array.isArray(row.allowed_modules) ? row.allowed_modules.length : undefined,
          };
        });
        setSpecializedError(null);
        setSpecializedMeta(nextMeta);
        setLivePlanMeta(nextLiveMap);
      } catch (err: any) {
        if (!mounted) return;
        setSpecializedError(`تعذر جلب الباقات من الخادم: ${err?.message || "خطأ غير متوقع"}`);
      }
    };
    fetchAllPlanConfigs();
    return () => {
      mounted = false;
    };
  }, []);

  const specializedPlans = SPECIALIZED_PLAN_ORDER.map((key) => {
    const base = SPECIALIZED_PLANS_CONFIG[key];
    const live = specializedMeta[key];
    return {
      id: base.id,
      name: base.name_ar,
      emoji: base.emoji,
      description: base.description,
      badge: base.badge,
      priceMonthly: live?.priceMonthly ?? base.priceMonthlyUSD,
      priceYearly: live?.priceYearly ?? base.priceYearlyUSD,
      points: live?.points ?? base.defaultPoints,
      features: base.features,
      targetRoute: base.targetRoute,
      color: base.color,
    };
  });

  // 🟢 الباقات الأربع (موحّدة مع plan_configurations)
  const generalPlans = [
    { id: "SHOP", name: "باقة المحل", icon: Store, priceMonthly: 5, priceYearly: 50, features: ["مستخدم واحد فقط", "1,000 نقطة FUE", "نقطة بيع (POS) ومخزون", "تقارير مبيعات يومية"] },
    { id: "STARTER", name: "الباقة التأسيسية", icon: Rocket, priceMonthly: 29, priceYearly: 290, features: ["3 مستخدمين", "5,000 نقطة FUE", "المبيعات والمخزون", "دعم فني واتساب"] },
    { id: "PRO", name: "الباقة الاحترافية", icon: Crown, priceMonthly: 79, priceYearly: 790, features: ["10 مستخدمين", "25,000 نقطة FUE", "التقارير المالية والرواتب", "دعم فني أولوية"] },
    { id: "ENTERPRISE", name: "الباقة المؤسسية", icon: Building, priceMonthly: 199, priceYearly: 1990, features: ["مستخدمين غير محدود", "100,000 نقطة FUE", "الفروع المتعددة والأصول", "مدير حساب VIP"] }
  ].map((p) => {
    const live = livePlanMeta[p.id];
    if (!live) return p;
    return {
      ...p,
      name: live.nameAr || p.name,
      priceMonthly: live.priceMonthly ?? p.priceMonthly,
      priceYearly: live.priceYearly ?? p.priceYearly,
      features: live.modulesCount ? [...p.features.slice(0, 3), `${live.modulesCount} وحدة مفعلة`] : p.features,
    };
  });

  const pharmacyPlans = [
    { id: "pharmacy_SHOP", name: "باقة المحل / الصيدلية", icon: Store, priceMonthly: 5, priceYearly: 50, features: ["نقطة بيع POS ومخزون دوائي", "مبيعات ومشتريات ومرتجعات", "العملاء والموردون", "تقارير يومية"] },
    { id: "pharmacy_BASIC", name: "صيدلية — التأسيسية", icon: Rocket, priceMonthly: 29, priceYearly: 290, features: ["كل ميزات المحل", "المدينون والذمم (AR)", "شجرة الحسابات والقيود", "سندات القبض والصرف"] },
    { id: "pharmacy_PRO", name: "صيدلية — الاحترافية", icon: Crown, priceMonthly: 79, priceYearly: 790, features: ["كل ميزات التأسيسية", "الفروع المتعددة", "الموارد البشرية والرواتب", "الأصول ومراكز التكلفة"] },
    { id: "pharmacy_ENTERPRISE", name: "صيدلية — المؤسسية", icon: Building, priceMonthly: 199, priceYearly: 1990, features: ["وصول كامل لجميع الوحدات", "فروع ومستخدمون غير محدود", "تعدد العملات والذكاء الاصطناعي", "نسخ BADR ودعم VIP"] }
  ].map((p) => {
    const live = livePlanMeta[p.id];
    if (!live) return p;
    return {
      ...p,
      name: live.nameAr || p.name,
      priceMonthly: live.priceMonthly ?? p.priceMonthly,
      priceYearly: live.priceYearly ?? p.priceYearly,
      features: live.modulesCount ? [...p.features.slice(0, 3), `${live.modulesCount} وحدة مفعلة`] : p.features,
    };
  });

  const plans = resolvedEntityType === "pharmacy" ? pharmacyPlans : generalPlans;
  const visibleSpecializedPlans =
    resolvedEntityType === "pro_trader"
      ? specializedPlans.filter((p) => p.id === "pro_trader_suite")
      : resolvedEntityType === "qat_farmer"
      ? specializedPlans.filter((p) => p.id === "qat_farming_suite")
      : resolvedEntityType === "civil_defense"
      ? specializedPlans.filter((p) => p.id === "civil_defense_suite")
      : resolvedEntityType === "pharmacy"
      ? []
      : specializedPlans;

  const convertToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
    });
  };

  const handleRenewRequest = async () => {
    if (!transferNumber.trim()) {
      showToast("error", "يرجى إدخال رقم الحوالة أو العملية.");
      return;
    }

    setIsSubmitting(true);
    try {
      let base64Image = null;

      if (receiptFile) {
        if (receiptFile.size > 2 * 1024 * 1024) {
          showToast("error", "حجم الصورة كبير جداً. يرجى اختيار صورة أقل من 2 ميجابايت.");
          setIsSubmitting(false);
          return;
        }
        base64Image = await convertToBase64(receiptFile);
      }

      const selectedPlanData = plans.find(p => p.id === selectedPlan);
      const amount = billingCycle === "YEARLY" ? selectedPlanData?.priceYearly : selectedPlanData?.priceMonthly;

      const { error } = await supabase.from("payments").insert([{
        tenant_slug: tenantSlug,
        invoice_number: `REQ-${Date.now()}`,
        amount: amount,
        currency: "USD",
        plan_type: selectedPlan,
        billing_cycle: billingCycle,
        status: "PENDING",
        valid_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        transfer_reference: transferNumber, 
        receipt_url: base64Image 
      }]);

      if (error) throw error;
      setSuccess(true);
    } catch (err) {
      console.error(err);
      showToast("error", "حدث خطأ أثناء إرسال الطلب. يرجى المحاولة لاحقاً.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center p-6 animate-fadeIn" dir="rtl">
        <CheckCircle2 className="w-24 h-24 text-emerald-500 mb-6" />
        <h2 className="text-2xl font-black text-white mb-2">تم إرسال طلب التجديد بنجاح!</h2>
        <p className="text-slate-400 max-w-md">تم استلام بيانات الحوالة، وسيقوم فريق الدعم بمراجعتها وتفعيل اشتراكك في أقرب وقت.</p>
        <div className="mt-8 p-6 bg-[#112240] border border-[#1E3A5F] rounded-2xl w-full max-w-sm text-right">
          <h4 className="text-sm font-bold text-[#C9A227] mb-3">بيانات التحويل المعتمدة:</h4>
          <p className="text-white text-sm font-mono mb-1">بنك التضامن الإسلامي</p>
          <p className="text-slate-300 text-lg font-mono font-bold mb-1">1234-5678-9012-3456</p>
          <p className="text-slate-400 text-xs">باسم: شركة ميدو تك للأنظمة</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 animate-fadeIn" dir="rtl">
      {toast && (
        <div
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl border text-xs font-bold shadow-2xl ${
            toast.type === "error"
              ? "bg-rose-950/95 border-rose-500/60 text-rose-200"
              : toast.type === "success"
              ? "bg-emerald-950/95 border-emerald-500/60 text-emerald-200"
              : "bg-[#112240] border-[#C9A227]/60 text-[#C9A227]"
          }`}
        >
          {toast.message}
        </div>
      )}
      <div className="text-center">
        <h1 className="text-3xl font-black text-white mb-2">إدارة اشتراكك</h1>
        <p className="text-slate-400">تحكم في باقة منشأتك ({companyName}) وقم بالتجديد بسهولة.</p>
      </div>

      {/* معلومات الباقة الحالية */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500/20 rounded-xl flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <p className="text-sm text-slate-400">الباقة الحالية</p>
            <h3 className="text-lg font-bold text-white">{currentPlan}</h3>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-amber-500/20 rounded-xl flex items-center justify-center">
            <Clock className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <p className="text-sm text-slate-400">تاريخ الانتهاء</p>
            <h3 className="text-lg font-bold text-white font-mono">{new Date(expiresAt).toLocaleDateString('ar-YE')}</h3>
          </div>
        </div>
      </div>

      {/* اختيار دورة الفوترة */}
      <div className="flex justify-center mb-4">
        <div className="bg-[#112240] border border-[#1E3A5F] p-1 rounded-xl flex gap-1">
          <button
            type="button"
            onClick={() => setBillingCycle("MONTHLY")}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition ${billingCycle === "MONTHLY" ? "bg-[#C9A227] text-slate-950" : "text-slate-400 hover:text-white"}`}
          >
            اشتراك شهري
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("YEARLY")}
            className={`px-6 py-2 rounded-lg text-sm font-bold transition flex items-center gap-2 ${billingCycle === "YEARLY" ? "bg-[#C9A227] text-slate-950" : "text-slate-400 hover:text-white"}`}
          >
            اشتراك سنوي 
            <span className="bg-emerald-500 text-white text-[10px] px-2 py-0.5 rounded-full">وفر 17%</span>
          </button>
        </div>
      </div>

      {/* الباقات المتخصصة */}
      {visibleSpecializedPlans.length > 0 && (
      <div className="space-y-4">
        <div className="text-right">
          <h2 className="text-xl font-black text-white">الباقات المتخصصة</h2>
          <p className="text-xs text-slate-400">أنظمة مستقلة بتسجيل منفصل وعزل بيانات تام</p>
        </div>

        {specializedError && (
          <div className="bg-amber-500/10 border border-amber-500/40 text-amber-200 rounded-xl p-3 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{specializedError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleSpecializedPlans.map((suite) => {
            const isEmerald = suite.color === "emerald";
            const isCrimson = suite.color === "crimson";
            const price = billingCycle === "YEARLY" ? suite.priceYearly : suite.priceMonthly;
            return (
              <div
                key={suite.id}
                className={`bg-[#112240] rounded-2xl p-6 border-2 flex flex-col justify-between transition-all ${
                  isEmerald
                    ? "border-emerald-500/60 hover:border-emerald-400"
                    : isCrimson
                    ? "border-rose-500/60 hover:border-rose-400"
                    : "border-[#C9A227]/70 hover:border-[#C9A227]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A5F] flex items-center justify-center text-2xl"
                        aria-hidden="true"
                      >
                        {suite.emoji}
                      </span>
                      <div>
                        <h3 className="text-lg font-black text-white">{suite.name}</h3>
                        <p className="text-xs text-slate-400">{suite.description}</p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-black px-2.5 py-1 rounded-full shrink-0 border ${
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

                  <div className="flex items-end justify-between gap-2 pb-4 mb-4 border-b border-[#1E3A5F]">
                    <div>
                      <span className="text-3xl font-black text-[#C9A227] tabular-nums">${price}</span>
                      <span className="text-slate-400 text-xs">
                        {" "}
                        / {billingCycle === "YEARLY" ? "سنوياً" : "شهرياً"}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-200 bg-[#0A192F] border border-[#1E3A5F] px-2.5 py-1 rounded-lg tabular-nums">
                      {suite.points.toLocaleString("en-US")} نقطة
                    </span>
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5">
                    {suite.features.map((f, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                        <CheckCircle2
                          className={`w-4 h-4 flex-shrink-0 mt-0.5 ${
                            isEmerald ? "text-emerald-400" : isCrimson ? "text-rose-400" : "text-[#C9A227]"
                          }`}
                        />
                        <span className="leading-tight">{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const suiteMap: Record<SpecializedSuiteKey, string> = {
                      pro_trader_suite: "pro_trader",
                      qat_farming_suite: "qat_farmer",
                      civil_defense_suite: "civil_defense",
                    };
                    navigate(`/marketing/signup?suite=${suiteMap[suite.id]}&plan=${encodeURIComponent(suite.id)}`);
                  }}
                  className={`w-full py-3 rounded-xl font-black text-sm transition flex items-center justify-center gap-2 cursor-pointer ${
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
      </div>
      )}

      {/* شبكة الباقات الأربع */}
      {(resolvedEntityType === "tenant" || resolvedEntityType === "pharmacy") && (
      <div className="space-y-4">
        <div className="text-right">
          <h2 className="text-xl font-black text-white">
            {resolvedEntityType === "pharmacy" ? "💊 باقات الصيدلية والمنشأة" : "الباقات العامة"}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {plans.map((plan) => {
          const Icon = plan.icon;
          const price = billingCycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly;
          return (
            <div 
              key={plan.id}
              onClick={() => setSelectedPlan(plan.id)}
              className={`cursor-pointer rounded-2xl p-6 border-2 transition-all relative flex flex-col ${
                selectedPlan === plan.id 
                  ? "bg-[#112240] border-[#C9A227] shadow-[0_0_20px_rgba(201,162,39,0.15)] transform scale-105 z-10" 
                  : "bg-[#0A192F] border-[#1E3A5F] hover:border-slate-600"
              }`}
            >
              {selectedPlan === plan.id && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-[#C9A227] text-slate-950 text-xs font-bold px-3 py-1 rounded-full whitespace-nowrap">
                  محددة
                </div>
              )}
              <div className="flex items-center gap-3 mb-4">
                <div className={`p-2 rounded-lg ${selectedPlan === plan.id ? "bg-[#C9A227]/20 text-[#C9A227]" : "bg-slate-800 text-slate-400"}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white leading-tight">{plan.name}</h3>
              </div>
              
              <div className="mb-6">
                <span className="text-4xl font-black text-[#C9A227]">${price}</span>
                <span className="text-slate-400 text-sm"> / {billingCycle === "YEARLY" ? "سنوياً" : "شهرياً"}</span>
              </div>

              <ul className="space-y-3 mb-6 flex-1">
                {plan.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" /> 
                    <span className="leading-tight">{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
        </div>
      </div>
      )}

      {/* 🟢 قسم بيانات التحويل وطرق الدفع */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 space-y-4">
        <h3 className="text-lg font-bold text-white flex items-center gap-2 border-b border-[#1E3A5F] pb-3">
          <Building2 className="w-5 h-5 text-[#C9A227]" />
          بيانات التحويل وطرق الدفع
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6">
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 text-center flex flex-col items-center justify-center">
            <Smartphone className="w-6 h-6 text-[#C9A227] mb-2" />
            <p className="text-sm font-bold text-white mb-1">حساب جوال</p>
            <p className="text-[#C9A227] font-mono text-sm font-bold" dir="ltr">+967 773 586 047</p>
          </div>
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 text-center flex flex-col items-center justify-center">
            <Wallet className="w-6 h-6 text-[#C9A227] mb-2" />
            <p className="text-sm font-bold text-white mb-1">موبايل موني</p>
            <p className="text-[#C9A227] font-mono text-sm font-bold" dir="ltr">+967 773 586 047</p>
          </div>
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 text-center flex flex-col items-center justify-center">
            <Globe className="w-6 h-6 text-[#C9A227] mb-2" />
            <p className="text-sm font-bold text-white mb-1">باي بال (PayPal)</p>
            <p className="text-[#C9A227] font-mono text-sm font-bold" dir="ltr">+967 773 586 047</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-300">رقم الحوالة / مرجع العملية (إجباري)</label>
            <input 
              type="text" 
              placeholder="مثال: 123456789"
              value={transferNumber}
              onChange={(e) => setTransferNumber(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] text-white rounded-xl px-4 py-3 focus:border-[#C9A227] outline-none"
            />
          </div>
          
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-300">صورة إشعار التحويل (اختياري)</label>
            <input 
              type="file" 
              accept="image/*"
              ref={fileInputRef}
              onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              className="hidden"
            />
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-full bg-[#0A192F] border border-dashed border-[#1E3A5F] hover:border-[#C9A227] text-slate-400 rounded-xl px-4 py-3 flex items-center justify-center gap-2 cursor-pointer transition h-[50px]"
            >
              {receiptFile ? (
                <span className="text-emerald-400 font-bold flex items-center gap-2">
                  <ImageIcon className="w-5 h-5" /> {receiptFile.name}
                </span>
              ) : (
                <>
                  <UploadCloud className="w-5 h-5" />
                  اضغط لرفع صورة الإشعار
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="text-center pt-4">
        <button
          type="button"
          onClick={() => void handleRenewRequest()}
          disabled={isSubmitting}
          className="px-10 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-lg rounded-2xl shadow-lg transition flex items-center justify-center gap-3 mx-auto disabled:opacity-50"
        >
          <CreditCard className="w-6 h-6" />
          {isSubmitting ? "جاري إرسال الطلب..." : "تأكيد التجديد وإرسال إشعار الدفع"}
        </button>
      </div>
    </div>
  );
};
