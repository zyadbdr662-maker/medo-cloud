import React, { useState, useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Building2,
  User,
  Phone,
  Mail,
  CheckCircle2,
  ArrowRight,
  MessageSquare,
  ShieldCheck,
  AlertCircle,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import {
  PLANS_CONFIG,
  PlanType,
  PlanDynamicOverride,
  getEffectivePlanConfig,
  getPlanOverridesFromStorage,
  savePlanOverridesToStorage,
  normalizePlanKey,
  WHATSAPP_CONTACT,
} from "../config/plans";
import {
  submitRegistrationRequestToCloud,
  RegistrationRequest,
} from "../services/registrationRequestsService";
import { hashPassword } from "../utils/encryption";

const PLAN_ORDER: PlanType[] = ["SHOP", "TRIAL", "BASIC", "PRO", "ENTERPRISE"];

interface RegistrationFormState {
  companyName: string;
  managerName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  planType: PlanType;
  city: string;
  notes: string;
}

export const SignupPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialPlan = normalizePlanKey(searchParams.get("plan") || "TRIAL");

  const [formData, setFormData] = useState<RegistrationFormState>({
    companyName: "",
    managerName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    planType: initialPlan,
    city: "",
    notes: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [planOverrides, setPlanOverrides] = useState<Record<string, PlanDynamicOverride>>(() =>
    getPlanOverridesFromStorage()
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<RegistrationRequest | null>(null);

  useEffect(() => {
    const paramPlan = searchParams.get("plan");
    if (paramPlan) {
      setFormData((prev) => ({ ...prev, planType: normalizePlanKey(paramPlan) }));
    }
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    const loadPlanPolicies = async () => {
      try {
        const { data, error: fetchErr } = await supabase
          .from("plan_configurations")
          .select("plan_type, allowed_modules, terms, updated_at");
        if (!mounted || fetchErr || !Array.isArray(data) || data.length === 0) return;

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
        // ignore network fallback
      }
    };
    loadPlanPolicies();
    return () => {
      mounted = false;
    };
  }, []);

  const selectedPlanConfig = useMemo(
    () => getEffectivePlanConfig(formData.planType, planOverrides),
    [formData.planType, planOverrides]
  );

  const isValidEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.companyName.trim()) {
      setError("يرجى إدخال اسم المنشأة.");
      return;
    }
    if (!formData.managerName.trim()) {
      setError("يرجى إدخال اسم المدير المسؤول.");
      return;
    }
    if (!formData.phone.trim() || formData.phone.trim().length < 7) {
      setError("يرجى إدخال رقم هاتف صحيح للتواصل.");
      return;
    }
    if (!isValidEmail(formData.email.trim())) {
      setError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    if (!formData.password || formData.password.length < 6) {
      setError("يرجى إدخال كلمة مرور لا تقل عن 6 أحرف.");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("كلمة المرور وتأكيد كلمة المرور غير متطابقتين.");
      return;
    }

    setIsSubmitting(true);
    try {
      const cleanEmail = formData.email.trim().toLowerCase();
      try {
        await supabase.auth.signUp({
          email: cleanEmail,
          password: formData.password,
          options: {
            data: {
              company_name: formData.companyName.trim(),
              manager_name: formData.managerName.trim(),
            },
          },
        });
      } catch {
        // Non-blocking fallback; tenant_users carries credentials upon admin approval
      }

      const hashedPassword = hashPassword(formData.password);

      const result = await submitRegistrationRequestToCloud({
        companyName: formData.companyName,
        managerName: formData.managerName,
        phone: formData.phone,
        email: cleanEmail,
        password: hashedPassword,
        planType: formData.planType,
        city: formData.city,
        notes: formData.notes,
      });
      setSubmittedRequest(result.request);
    } catch (err: any) {
      setError(err?.message || "تعذر إرسال طلب التسجيل، يرجى المحاولة مرة أخرى.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const whatsappFollowupUrl = submittedRequest
    ? `https://wa.me/${WHATSAPP_CONTACT.cleanNumber}?text=${encodeURIComponent(
        `مرحباً إدارة MeDo ERP،\nقمت بتقديم طلب تسجيل منشأة جديد:\nرقم الطلب: ${submittedRequest.requestNumber}\nاسم المنشأة: ${submittedRequest.companyNameAr}\nالمدير: ${submittedRequest.contactName}\nالباقة المطلوبة: ${selectedPlanConfig.nameAr}\nالهاتف: ${submittedRequest.phone}\nيرجى مراجعة الطلب وتفعيل الاشتراك.`
      )}`
    : "#";

  return (
    <div className="h-dvh w-full overflow-y-auto overflow-x-hidden touch-pan-y bg-[#0A192F] text-slate-100 font-sans flex flex-col" dir="rtl">
      {/* Top Bar */}
      <header className="border-b border-[#1E3A5F] bg-[#0A192F] md:bg-[#0A192F]/95 md:backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-9 h-9 bg-amber-500 rounded-xl flex items-center justify-center text-slate-950 font-black text-lg">
              M
            </div>
            <div>
              <span className="text-base font-black text-white block leading-none">MeDo ERP</span>
              <span className="text-[11px] text-amber-400 font-bold">طلب تسجيل منشأة جديدة</span>
            </div>
          </Link>

          <div className="flex items-center gap-4 text-xs sm:text-sm font-bold">
            <Link to="/pricing" className="text-slate-300 hover:text-amber-400 transition-colors">
              مقارنة الباقات
            </Link>
            <Link
              to="/"
              className="px-4 py-2 rounded-xl bg-[#112240] border border-[#1E3A5F] text-slate-200 hover:text-white flex items-center gap-1.5"
            >
              <ArrowRight className="w-4 h-4" />
              <span>الرئيسية</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {submittedRequest ? (
          <div className="max-w-xl mx-auto bg-[#112240] border border-emerald-500/40 rounded-3xl p-8 text-center shadow-2xl space-y-6">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-400" />
            </div>

            <div>
              <p className="text-xs font-bold text-emerald-400 mb-1">تم استلام الطلب بنجاح</p>
              <h1 className="text-2xl font-black text-white mb-2">
                شكراً لتسجيل منشأتك: {submittedRequest.companyNameAr}
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                تم إرسال طلبك إلى لوحة مالك المنصة للمراجعة والاعتماد. سيتم إنشاء رابط الدخول
                المستقل لمنشأتك وتفعيله على الباقة المطلوبة والتواصل معك فوراً.
              </p>
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-2xl p-4 text-right space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">رقم الطلب المرجعي:</span>
                <span className="font-mono font-bold text-amber-400">
                  {submittedRequest.requestNumber}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">الباقة المطلوبة:</span>
                <span className="font-bold text-white">{selectedPlanConfig.nameAr}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">اسم المدير:</span>
                <span className="font-bold text-slate-200">{submittedRequest.contactName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">الحالة الحالية:</span>
                <span className="font-bold text-amber-300">قيد المراجعة والاعتماد</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <a
                href={whatsappFollowupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>تأكيد وتسريع التفعيل عبر واتساب</span>
              </a>
              <Link
                to="/"
                className="py-3 px-5 rounded-xl bg-[#0A192F] hover:bg-[#162D50] border border-[#1E3A5F] text-slate-200 font-bold text-sm"
              >
                العودة للرئيسية
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Registration Form */}
            <div className="lg:col-span-7 bg-[#112240] border border-[#1E3A5F] rounded-3xl p-6 sm:p-8 shadow-2xl">
              <div className="mb-6">
                <h1 className="text-2xl sm:text-3xl font-black text-white mb-2">
                  طلب تسجيل واشتراك منشأة
                </h1>
                <p className="text-sm text-slate-400">
                  أدخل بيانات منشأتك واختر الباقة المطلوبة ليتم مراجعتها وتفعيل رابط الدخول الخاص بك من بوابة المالك.
                </p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-xs sm:text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleRegister} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    اسم المنشأة <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                    <input
                      type="text"
                      value={formData.companyName}
                      onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                      placeholder="مثال: شركة النور التجارية / صيدلية الشفاء"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      disabled={isSubmitting}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      اسم المدير المسؤول <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                      <input
                        type="text"
                        value={formData.managerName}
                        onChange={(e) => setFormData({ ...formData, managerName: e.target.value })}
                        placeholder="الاسم الكامل للمدير"
                        className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                        disabled={isSubmitting}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      رقم الهاتف / الواتساب <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="+967 77X XXX XXX"
                        dir="ltr"
                        className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
                        disabled={isSubmitting}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      البريد الإلكتروني <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="manager@company.com"
                        dir="ltr"
                        className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
                        disabled={isSubmitting}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      الباقة المطلوبة <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={formData.planType}
                      onChange={(e) =>
                        setFormData({ ...formData, planType: normalizePlanKey(e.target.value) })
                      }
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-4 py-3 text-sm text-white font-bold focus:outline-none focus:border-amber-400"
                      disabled={isSubmitting}
                    >
                      {PLAN_ORDER.map((key) => {
                        const cfg = PLANS_CONFIG[key];
                        const priceText =
                          cfg.priceMonthlyUSD === 0 ? "مجانية 14 يوماً" : `$${cfg.priceMonthlyUSD}/شهر`;
                        return (
                          <option key={key} value={key}>
                            {cfg.nameAr} ({priceText})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      كلمة المرور <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        placeholder="6 أحرف على الأقل"
                        dir="ltr"
                        className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-10 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
                        disabled={isSubmitting}
                        minLength={6}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute left-3 top-3 text-slate-400 hover:text-amber-400 cursor-pointer"
                        aria-label="إظهار أو إخفاء كلمة المرور"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      تأكيد كلمة المرور <span className="text-red-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                      <input
                        type={showPassword ? "text" : "password"}
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                        placeholder="أعد كتابة كلمة المرور"
                        dir="ltr"
                        className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-mono"
                        disabled={isSubmitting}
                        minLength={6}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      المدينة / العنوان
                    </label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="مثال: صنعاء - شارع حدة"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      disabled={isSubmitting}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      ملاحظات أو نشاط المنشأة
                    </label>
                    <input
                      type="text"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="مثال: تجارة جملة / صيدلية / عدد الفروع"
                      className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      disabled={isSubmitting}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 bg-[#0057D2] hover:bg-blue-600 disabled:opacity-50 text-white font-black rounded-xl transition-colors shadow-lg cursor-pointer text-sm sm:text-base mt-2"
                >
                  {isSubmitting ? "جاري إرسال طلب التسجيل..." : "إرسال طلب التسجيل والاعتماد"}
                </button>
              </form>

              <div className="mt-6 pt-4 border-t border-[#1E3A5F] text-center text-xs text-slate-400">
                لديك منشأة مفعّلة بالفعل؟{" "}
                <Link to="/app" className="text-amber-400 font-bold hover:underline">
                  دخول النظام المحاسبي
                </Link>
              </div>
            </div>

            {/* Selected Plan Live Summary */}
            <div className="lg:col-span-5 bg-[#112240] border border-[#1E3A5F] rounded-3xl p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-4">
                <div>
                  <span className="text-xs font-bold text-amber-400 block mb-1">ملخص الباقة المختارة</span>
                  <h2 className="text-xl font-black text-white">{selectedPlanConfig.nameAr}</h2>
                </div>
                <ShieldCheck className="w-7 h-7 text-blue-400 shrink-0" />
              </div>

              <div className="flex items-baseline justify-between bg-[#0A192F] border border-[#1E3A5F] rounded-2xl p-4">
                <div>
                  <div className="text-2xl font-black text-white tabular-nums">
                    {selectedPlanConfig.priceMonthlyUSD === 0
                      ? "مجاناً"
                      : `$${selectedPlanConfig.priceMonthlyUSD} / شهر`}
                  </div>
                  {selectedPlanConfig.priceYearlyUSD > 0 && (
                    <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      أو ${selectedPlanConfig.priceYearlyUSD} سنوياً
                    </div>
                  )}
                </div>
                <div className="text-left text-xs text-slate-300 tabular-nums space-y-1">
                  <div>
                    المستخدمون:{" "}
                    <strong>
                      {selectedPlanConfig.maxUsers >= 999 ? "غير محدود" : selectedPlanConfig.maxUsers}
                    </strong>
                  </div>
                  <div>
                    الفروع:{" "}
                    <strong>
                      {selectedPlanConfig.maxBranches >= 99
                        ? "غير محدود"
                        : selectedPlanConfig.maxBranches}
                    </strong>
                  </div>
                </div>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-300">
                {selectedPlanConfig.featuresAr.slice(0, 6).map((feat, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div className="p-3.5 rounded-2xl bg-[#0A192F] border border-[#1E3A5F] text-[11px] text-slate-300 leading-relaxed">
                <div className="font-bold text-amber-400 mb-1">الشروط والأحكام المعتمدة للباقة:</div>
                <p>{selectedPlanConfig.terms}</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default SignupPage;
