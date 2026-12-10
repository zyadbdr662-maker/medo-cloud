import React from "react";
import { Check, Sparkles, ShieldCheck, Zap, ArrowRight, Star, Building2, Crown, CheckCircle2, FileText, ChevronDown } from "lucide-react";
import { usePlan, PlanType } from "../context/PlanContext";
import { soundService } from "../services/notificationSoundService";

export const SubscriptionPlansView: React.FC = () => {
  const { plan, subscriptionStatus, trialEndsAt, updatePlan, openUpgradeModal, getPlanConfig } = usePlan();
  const [updatingPlan, setUpdatingPlan] = React.useState<PlanType | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [expandedTerms, setExpandedTerms] = React.useState<Record<string, boolean>>({});

  const toggleTerms = (tier: PlanType) => {
    setExpandedTerms((prev) => ({ ...prev, [tier]: !prev[tier] }));
  };

  const renderTermsBlock = (tier: PlanType) => {
    const termsText = getPlanConfig(tier)?.terms;
    if (!termsText) return null;
    const isOpen = Boolean(expandedTerms[tier]);
    return (
      <div className="mt-4 pt-3 border-t border-[#1E3A5F]/70">
        <button
          type="button"
          onClick={() => toggleTerms(tier)}
          className="w-full flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-amber-300 transition cursor-pointer py-1"
        >
          <span className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>الشروط والأحكام</span>
          </span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180 text-amber-400" : ""}`} />
        </button>
        {isOpen && (
          <div className="mt-2 p-3 rounded-xl bg-[#071324] border border-[#1E3A5F] text-[11px] text-slate-300 leading-relaxed">
            {termsText}
          </div>
        )}
      </div>
    );
  };

  const handleSelectPlan = async (targetPlan: PlanType) => {
    setUpdatingPlan(targetPlan);
    setSuccessMsg(null);
    try {
      const success = await updatePlan(targetPlan, "ACTIVE");
      if (success) {
        soundService.playSound("SUCCESS_CHIME");
        setSuccessMsg(`تم ترقية المنشأة بنجاح إلى الباقة المطلوبة!`);
        setTimeout(() => setSuccessMsg(null), 4000);
      } else {
        alert("فشل تحديث الباقة، يرجى المحاولة مرة أخرى.");
      }
    } catch (err: any) {
      alert(`خطأ: ${err?.message || "فشل التحديث"}`);
    } finally {
      setUpdatingPlan(null);
    }
  };

  const getDaysRemaining = () => {
    try {
      const diff = new Date(trialEndsAt).getTime() - Date.now();
      return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
    } catch {
      return 14;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8" dir="rtl">
      {/* Top Banner / Current Status */}
      <div className="bg-gradient-to-r from-[#0E2744] via-[#112240] to-[#0A192F] border border-[#1E3A5F] rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              حالة الاشتراك الحالي في النظام
            </span>
            <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              {subscriptionStatus}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            باقات الاشتراك والترخيص السحابي (SaaS)
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            استعرض الباقات المتاحة لنظام MeDo ERP المحاسبي المتكامل. باقتك الحالية هي <strong className="text-amber-400 font-black">{plan}</strong> {plan === "TRIAL" && `(متبقي ${getDaysRemaining()} يوم على انتهاء التجربة)`}.
          </p>
        </div>

        <div className="bg-[#071324] border border-[#1E3A5F] rounded-2xl p-4 text-center min-w-[200px] shrink-0">
          <div className="text-xs text-slate-400">الباقة النشطة حالياً</div>
          <div className="text-xl font-black text-amber-400 mt-1">{plan}</div>
          <div className="text-[10px] text-emerald-400 mt-1 flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> متصل بـ Supabase
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-950/80 border border-emerald-500 text-emerald-200 text-sm font-bold flex items-center gap-3 animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Pricing Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
        {/* 0. SHOP (باقة المحل) */}
        <div className={`bg-[#112240] border ${plan === "SHOP" ? "border-amber-500 ring-2 ring-amber-500/30" : "border-teal-500/40"} rounded-3xl p-6 flex flex-col justify-between shadow-lg relative transition-all`}>
          {plan === "SHOP" && (
            <div className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px] shadow">
              باقتك الحالية
            </div>
          )}
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center border border-teal-500/30">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">باقة المحل (Shop)</h3>
              <div className="text-2xl font-black text-teal-400 mt-2 font-mono">$5 <span className="text-xs text-slate-400">/شهرياً</span></div>
              <p className="text-[11px] text-slate-400 mt-1">مناسبة للمحلات التجارية ونقاط البيع السريعة</p>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300 pt-4 border-t border-[#1E3A5F]">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-teal-400 shrink-0" /> المبيعات ونقطة البيع السريعة</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-teal-400 shrink-0" /> المشتريات والمخزون والعملاء</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-teal-400 shrink-0" /> السندات والصناديق والطباعة</li>
            </ul>
            {renderTermsBlock("SHOP")}
          </div>
          <div className="pt-6 mt-6 border-t border-[#1E3A5F]">
            <button
              disabled={plan === "SHOP" || updatingPlan === "SHOP"}
              onClick={() => handleSelectPlan("SHOP")}
              className={`w-full py-3 rounded-xl font-bold text-xs transition cursor-pointer ${
                plan === "SHOP"
                  ? "bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700"
                  : "bg-teal-600 hover:bg-teal-500 text-white shadow-md shadow-teal-900/30"
              }`}
            >
              {updatingPlan === "SHOP" ? "جاري التفعيل..." : plan === "SHOP" ? "باقتك الحالية" : "اختيار باقة المحل"}
            </button>
          </div>
        </div>

        {/* 1. TRIAL */}
        <div className={`bg-[#112240] border ${plan === "TRIAL" ? "border-amber-500 ring-2 ring-amber-500/30" : "border-[#1E3A5F]"} rounded-3xl p-6 flex flex-col justify-between shadow-lg relative transition-all`}>
          {plan === "TRIAL" && (
            <div className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px] shadow">
              باقتك الحالية
            </div>
          )}
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/30">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">الفترة التجريبية (Trial)</h3>
              <div className="text-2xl font-black text-blue-400 mt-2 font-mono">مجاناً</div>
              <p className="text-[11px] text-slate-400 mt-1">لمدة 14 يوماً كاملة لتقييم كافة الوحدات</p>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300 pt-4 border-t border-[#1E3A5F]">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-400 shrink-0" /> صلاحية لكافة الشاشات</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-400 shrink-0" /> دعم العمل دون إنترنت</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-blue-400 shrink-0" /> تجربة قيود اليومية والشجرة</li>
            </ul>
            {renderTermsBlock("TRIAL")}
          </div>
          <div className="pt-6 mt-6 border-t border-[#1E3A5F]">
            <button
              disabled={plan === "TRIAL"}
              onClick={() => handleSelectPlan("TRIAL")}
              className={`w-full py-3 rounded-xl font-bold text-xs transition cursor-pointer ${
                plan === "TRIAL"
                  ? "bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700"
                  : "bg-[#0A192F] hover:bg-[#1A365D] text-slate-200 border border-[#1E3A5F]"
              }`}
            >
              {plan === "TRIAL" ? "باقتك الحالية" : "اختيار التجربة"}
            </button>
          </div>
        </div>

        {/* 2. BASIC */}
        <div className={`bg-[#112240] border ${plan === "BASIC" ? "border-amber-500 ring-2 ring-amber-500/30" : "border-[#1E3A5F]"} rounded-3xl p-6 flex flex-col justify-between shadow-lg relative transition-all`}>
          {plan === "BASIC" && (
            <div className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px] shadow">
              باقتك الحالية
            </div>
          )}
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
              <Star className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">الباقة الأساسية (Basic)</h3>
              <div className="text-2xl font-black text-emerald-400 mt-2 font-mono">$25 <span className="text-xs text-slate-400">/شهرياً</span></div>
              <p className="text-[11px] text-slate-400 mt-1">مثالية للمتاجر والمشاريع الصغيرة</p>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300 pt-4 border-t border-[#1E3A5F]">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400 shrink-0" /> شجرة الحسابات والقيود اليومية</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400 shrink-0" /> سندات القبض والصرف</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-emerald-400 shrink-0" /> نقاط البيع والمخازن الأساسية</li>
            </ul>
            {renderTermsBlock("BASIC")}
          </div>
          <div className="pt-6 mt-6 border-t border-[#1E3A5F]">
            <button
              disabled={plan === "BASIC" || updatingPlan === "BASIC"}
              onClick={() => handleSelectPlan("BASIC")}
              className={`w-full py-3 rounded-xl font-bold text-xs transition cursor-pointer ${
                plan === "BASIC"
                  ? "bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700"
                  : "bg-emerald-700 hover:bg-emerald-600 text-white shadow-md shadow-emerald-900/30"
              }`}
            >
              {updatingPlan === "BASIC" ? "جاري التفعيل..." : plan === "BASIC" ? "باقتك الحالية" : "ترقية إلى Basic"}
            </button>
          </div>
        </div>

        {/* 3. PRO */}
        <div className={`bg-gradient-to-b from-[#112240] to-[#0A192F] border-2 ${plan === "PRO" ? "border-amber-500 ring-2 ring-amber-500/30" : "border-[#0A6ED1]"} rounded-3xl p-6 flex flex-col justify-between shadow-xl relative transition-all`}>
          <div className="absolute -top-3.5 right-1/2 translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-[10px] shadow">
            {plan === "PRO" ? "باقتك الحالية" : "الأكثر طلباً للأعمال"}
          </div>
          <div className="space-y-4 pt-2">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">الباقة الاحترافية (Pro)</h3>
              <div className="text-2xl font-black text-cyan-300 mt-2 font-mono">$149 <span className="text-xs text-slate-400">/شهرياً</span></div>
              <p className="text-[11px] text-slate-400 mt-1">للمنشآت التجارية متعددة الفروع والمخازن</p>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300 pt-4 border-t border-[#1E3A5F]">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-cyan-400 shrink-0" /> كافة ميزات الباقة الأساسية</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-cyan-400 shrink-0" /> مراكز التكلفة والأصول الثابتة</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-cyan-400 shrink-0" /> المساعد المالي الذكي (MeDo AI)</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-cyan-400 shrink-0" /> النسخ الاحتياطي التلقائي</li>
            </ul>
            {renderTermsBlock("PRO")}
          </div>
          <div className="pt-6 mt-6 border-t border-[#1E3A5F]">
            <button
              disabled={plan === "PRO" || updatingPlan === "PRO"}
              onClick={() => handleSelectPlan("PRO")}
              className={`w-full py-3.5 rounded-xl font-bold text-xs transition cursor-pointer shadow-lg ${
                plan === "PRO"
                  ? "bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700"
                  : "bg-gradient-to-r from-cyan-500 to-blue-600 hover:brightness-110 text-white shadow-cyan-500/20"
              }`}
            >
              {updatingPlan === "PRO" ? "جاري التفعيل..." : plan === "PRO" ? "باقتك الحالية" : "ترقية إلى Pro"}
            </button>
          </div>
        </div>

        {/* 4. ENTERPRISE */}
        <div className={`bg-[#112240] border ${plan === "ENTERPRISE" ? "border-amber-500 ring-2 ring-amber-500/30" : "border-[#1E3A5F]"} rounded-3xl p-6 flex flex-col justify-between shadow-lg relative transition-all`}>
          {plan === "ENTERPRISE" && (
            <div className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px] shadow">
              باقتك الحالية
            </div>
          )}
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">باقة الشركات السيادية</h3>
              <div className="text-xl font-black text-amber-400 mt-2 font-mono">$399 <span className="text-xs text-slate-400">/شهرياً</span></div>
              <p className="text-[11px] text-slate-400 mt-1">المجموعات والشركات الكبرى وخادم مستقل</p>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300 pt-4 border-t border-[#1E3A5F]">
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-400 shrink-0" /> كافة ميزات الباقة الاحترافية</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-400 shrink-0" /> خادم سحابي مخصص ومستقل</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-400 shrink-0" /> صلاحيات إدارية كاملة وسلطة مطلقة</li>
              <li className="flex items-center gap-2"><Check className="w-4 h-4 text-amber-400 shrink-0" /> دعم فني مباشر 24/7</li>
            </ul>
            {renderTermsBlock("ENTERPRISE")}
          </div>
          <div className="pt-6 mt-6 border-t border-[#1E3A5F]">
            <button
              disabled={plan === "ENTERPRISE" || updatingPlan === "ENTERPRISE"}
              onClick={() => handleSelectPlan("ENTERPRISE")}
              className={`w-full py-3 rounded-xl font-bold text-xs transition cursor-pointer ${
                plan === "ENTERPRISE"
                  ? "bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700"
                  : "bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 shadow-md shadow-amber-500/20 font-black"
              }`}
            >
              {updatingPlan === "ENTERPRISE" ? "جاري التفعيل..." : plan === "ENTERPRISE" ? "باقتك الحالية" : "ترقية إلى Enterprise"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
