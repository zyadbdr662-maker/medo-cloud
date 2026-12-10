import React, { useState } from "react";
import CryptoJS from 'crypto-js';
import { Building2, User, Mail, Phone, Lock, Sparkles, CheckCircle2, ArrowRight, ShieldCheck } from "lucide-react";
import { registerSelfServiceTenant } from "../../data/preGeneratedTenants";
import { TenantIsolationService } from "../../services/tenantIsolationService";

interface SignupFormProps {
  onSwitchToLogin?: () => void;
  onSuccess?: (tenantSlug?: string) => void;
}

export const SignupForm: React.FC<SignupFormProps> = ({ onSwitchToLogin, onSuccess }) => {
  const [companyName, setCompanyName] = useState("");
  const [adminName, setAdminName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("صنعاء");
  const [industry, setIndustry] = useState("تجارة عامة واستيراد");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!companyName.trim()) {
      setError("يرجى كتابة اسم المنشأة أو الشركة");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("يرجى إدخال بريد إلكتروني صحيح");
      return;
    }
    if (password.length < 6) {
      setError("كلمة المرور يجب أن لا تقل عن 6 خانات");
      return;
    }

    setLoading(true);
    try {
      const newTenant = registerSelfServiceTenant({
        nameAr: companyName.trim(),
        nameEn: "",
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        industry: industry.trim(),
        password: password,
      });

      localStorage.setItem("medo_active_tenant_name", companyName.trim());
      console.log("[SignupForm] Saved medo_active_tenant_name to localStorage:", companyName.trim());
      TenantIsolationService.setActiveTenant(newTenant.slug, newTenant);
      setSuccess(true);

      setTimeout(() => {
        if (onSuccess) {
          onSuccess(newTenant.slug);
        } else if (onSwitchToLogin) {
          onSwitchToLogin();
        }
      }, 1500);
    } catch (err: any) {
      console.error("[SignupForm Error]", err);
      setError(err?.message || "تعذر إكمال عملية التسجيل، يرجى المحاولة مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="p-8 text-center space-y-5 animate-fadeIn" dir="rtl">
        <div className="w-16 h-16 mx-auto bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center border border-emerald-500/30">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <h3 className="text-xl font-black text-white">تم تفعيل نسختك التجريبية بنجاح!</h3>
        <p className="text-sm text-slate-300 max-w-sm mx-auto leading-relaxed">
          مرحباً بك في منظومة MeDo ERP السحابية السيادية. تم تخصيص بيئة عمل معزولة خاصة بمنشأتك لمدة 7 أيام.
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={onSwitchToLogin}
            className="w-full py-3 px-6 bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-white font-bold rounded-xl shadow-lg shadow-emerald-900/40 transition flex items-center justify-center gap-2"
          >
            <span>الانتقال لتسجيل الدخول</span>
            <ArrowRight className="w-4 h-4 rotate-180" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 space-y-6" dir="rtl">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          <span>نسخة سحابية تجريبية مجانية - 7 أيام</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
          إنشاء حساب منشأة جديد
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
          ابدأ تجربة MeDo ERP مع عزل بيانات سيادي كامل لشركتك خلال دقائق معدودة
        </p>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs rounded-xl flex items-center gap-2">
          <span className="font-bold">⚠️ خطأ:</span>
          <span>{error}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Company Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>اسم المنشأة أو الشركة *</span>
          </label>
          <input
            type="text"
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="مثال: شركة النور للتجارة العامة"
            className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition font-sans"
          />
        </div>

        {/* Admin Name & Phone */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-emerald-400" />
              <span>اسم المدير المسؤول</span>
            </label>
            <input
              type="text"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              placeholder="مثال: أحمد محمد"
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition font-sans"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-emerald-400" />
              <span>رقم الهاتف / واتساب</span>
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+967 770 000 000"
              dir="ltr"
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition font-sans text-right"
            />
          </div>
        </div>

        {/* Email & Password */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-emerald-400" />
              <span>البريد الإلكتروني *</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@company.com"
              dir="ltr"
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition font-sans text-left"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>كلمة المرور *</span>
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              dir="ltr"
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition font-sans text-left"
            />
          </div>
        </div>

        {/* City & Industry */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">المدينة</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="صنعاء، عدن، الرياض..."
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition font-sans"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300">مجال النشاط</label>
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 transition font-sans"
            >
              <option value="تجارة عامة واستيراد">تجارة عامة واستيراد</option>
              <option value="أدوية ومستلزمات طبية">أدوية ومستلزمات طبية</option>
              <option value="صناعة وإنتاج">صناعة وإنتاج</option>
              <option value="مقاولات ومواد بناء">مقاولات ومواد بناء</option>
              <option value="خدمات وتقنية معلومات">خدمات وتقنية معلومات</option>
              <option value="أخرى">أخرى</option>
            </select>
          </div>
        </div>

        {/* Guarantee Note */}
        <div className="p-3 bg-slate-900/50 rounded-xl border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            لا تتطلب التجربة إدخال بطاقة ائتمانية. تشمل جميع ميزات تخطيط الموارد، المحاسبة، المخزون، ونقاط البيع.
          </span>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 text-white font-black text-sm shadow-[0_8px_25px_rgba(16,185,129,0.3)] hover:shadow-[0_12px_30px_rgba(16,185,129,0.45)] transform hover:-translate-y-0.5 active:scale-98 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {loading ? (
            <span>جاري إنشاء الحساب وتخصيص المنشأة...</span>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>تأكيد وإنشاء الحساب التجريبي (7 أيام)</span>
            </>
          )}
        </button>

        {/* Switch to Login link */}
        {onSwitchToLogin && (
          <div className="text-center pt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onSwitchToLogin}
              className="text-xs text-slate-400 hover:text-emerald-400 font-semibold transition cursor-pointer"
            >
              <span>لديك حساب بالفعل؟ </span>
              <span className="text-emerald-400 underline font-bold mr-1">تسجيل الدخول</span>
            </button>
          </div>
        )}
      </form>
    </div>
  );
};

export default SignupForm;
