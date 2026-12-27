import React, { useEffect, useState } from "react";
import {
  Lock,
  LogOut,
  ShieldCheck,
  Server,
  PlusCircle,
  X,
  CheckCircle2,
  AlertCircle,
  Building2,
  Mail,
  User,
  Copy,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";
import { SuperAdminSubscriptions } from "./SuperAdminSubscriptions";
import { supabase } from "../lib/supabaseClient";

const ADMIN_PASSWORD =
  (import.meta as any).env?.VITE_SAAS_ADMIN_PASSWORD || "Admin@2026";
const SESSION_KEY = "medo_admin_session";

// النطاق الرسمي الثابت لمنظومة MeDo ERP السحابية
export const BASE_URL = "https://medo-erp-cloud.vercel.app";

/**
 * دالة إنشاء رابط الدخول الرسمي للمنشأة
 */
export const getTenantLoginUrl = (slug: string): string => {
  const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
 return `${BASE_URL}/?tenant=${cleanSlug}`;
};

/**
 * دالة إنشاء رابط النظام المحاسبي الرسمي للمنشأة
 */
export const getTenantErpUrl = (slug: string): string => {
  const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-");
  return `${BASE_URL}/erp/?tenant=${cleanSlug}`;
};

export const SaaSAdminPortal: React.FC = () => {
  // 1. التحقق الصارم من الجلسة (sessionStorage)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === "true";
    } catch {
      return false;
    }
  });

  const [password, setPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // مودال تسجيل منشأة جديدة
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSlug, setNewSlug] = useState("");
  const [newName, setNewName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newPassword, setNewPassword] = useState(""); // حقل كلمة المرور
  const [showPassword, setShowPassword] = useState(false); // لإظهار/إخفاء كلمة المرور
  const [newPlan, setNewPlan] = useState<"SHOP" | "TRIAL" | "PRO" | "ENTERPRISE">("TRIAL");
  const [newDays, setNewDays] = useState(14);
  const [isCreating, setIsCreating] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    const body = document.body;
    const rootEl = document.getElementById("root");

    const prevBodyOverflow = body.style.overflow;
    const prevBodyOverflowY = body.style.overflowY;
    const prevBodyHeight = body.style.height;
    const prevBodyPosition = body.style.position;
    const prevTouch = body.style.touchAction;
    const prevBodyWebkit = (body.style as any).webkitOverflowScrolling || "";
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverflowY = html.style.overflowY;
    const prevHtmlHeight = html.style.height;
    const prevHtmlTouch = html.style.touchAction;
    const prevRootOverflow = rootEl ? rootEl.style.overflow : "";
    const prevRootHeight = rootEl ? rootEl.style.height : "";

    html.style.overflow = "auto";
    html.style.overflowY = "auto";
    html.style.height = "auto";
    html.style.touchAction = "pan-y";

    body.style.overflow = "auto";
    body.style.overflowY = "auto";
    body.style.height = "auto";
    body.style.position = "static";
    body.style.touchAction = "pan-y";
    (body.style as any).webkitOverflowScrolling = "touch";

    if (rootEl) {
      rootEl.style.overflow = "visible";
      rootEl.style.height = "auto";
    }

    return () => {
      html.style.overflow = prevHtmlOverflow;
      html.style.overflowY = prevHtmlOverflowY;
      html.style.height = prevHtmlHeight;
      html.style.touchAction = prevHtmlTouch;
      body.style.overflow = prevBodyOverflow;
      body.style.overflowY = prevBodyOverflowY;
      body.style.height = prevBodyHeight;
      body.style.position = prevBodyPosition;
      body.style.touchAction = prevTouch;
      (body.style as any).webkitOverflowScrolling = prevBodyWebkit;
      if (rootEl) {
        rootEl.style.overflow = prevRootOverflow;
        rootEl.style.height = prevRootHeight;
      }
    };
  }, []);

  useEffect(() => {
    if (!isAddModalOpen || typeof document === "undefined") return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "auto";
      document.body.style.overflowY = "auto";
      document.body.style.touchAction = "pan-y";
      document.documentElement.style.overflow = "auto";
    };
  }, [isAddModalOpen]);

  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 6000); // زيادة المدة قليلاً لقراءة الرابط
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    setTimeout(() => {
      if (password === ADMIN_PASSWORD) {
        sessionStorage.setItem(SESSION_KEY, "true");
        setIsAuthenticated(true);
      } else {
        setError("كلمة المرور غير صحيحة. يرجى المحاولة مجدداً.");
      }
      setIsLoading(false);
    }, 500);
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_KEY);
    setIsAuthenticated(false);
    setPassword("");
  };

  // 🟢 معالجة إرسال نموذج تسجيل المنشأة عبر Edge Function
  const onTenantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);

    try {
      // استدعاء دالة الخادم لإنشاء المنشأة وحساب المدير
      const { data, error } = await supabase.functions.invoke('create-tenant', {
        body: {
          slug: newSlug.trim().toLowerCase(),
          name: newName || "منشأة جديدة",
          email: newAdminEmail.trim().toLowerCase(),
          password: newPassword, // ✅ إرسال كلمة المرور للسيرفر
          planType: newPlan,
          days: newDays,
        },
      });

      if (error) {
  let exactError = error.message;
  try {
    // اصطياد رسالة الخطأ الحقيقية من داخل استجابة Supabase
    const errorContext = await error.context?.json();
    exactError = errorContext?.error || errorContext?.message || JSON.stringify(errorContext);
  } catch (e) {
    // تجاهل الخطأ إذا لم تكن الاستجابة JSON
  }
  throw new Error(exactError || "فشل الاتصال بالخادم");
}
if (data?.error) throw new Error(data.error);
      const loginUrl = getTenantErpUrl(newSlug);
      showToast(
        "success",
        `تم تسجيل المنشأة "${newSlug}" بنجاح! رابط الدخول: ${loginUrl}`
      );

      setIsAddModalOpen(false);
      // تصفير الحقول
      setNewSlug("");
      setNewName("");
      setNewAdminEmail("");
      setNewPassword("");
      setNewDays(14);
      setNewPlan("TRIAL");

      // تحديث جداول المنشآت مباشرة دون إعادة تحميل الصفحة
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("medo:refresh-tenants"));
      }

    } catch (err: any) {
      showToast("error", err.message || "حدث خطأ أثناء تسجيل المنشأة");
    } finally {
      setIsCreating(false);
    }
  };

  // ================== شاشة تسجيل الدخول ==================
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full relative bg-gradient-to-br from-[#0A192F] via-[#0F2038] to-[#0A192F] flex flex-col p-4 font-sans" dir="rtl">
        <div className="w-full max-w-md my-auto mx-auto">
          <div className="text-center mb-8">
            <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center shadow-2xl shadow-amber-500/30 border border-amber-400/40">
              <ShieldCheck className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-2xl font-black text-white mb-1">بوابة إدارة منصة MeDo SaaS</h1>
            <p className="text-sm text-amber-400 font-bold">MeDo Cloud Platform Control Center</p>
            <p className="text-xs text-slate-400 mt-2">الدخول مقصور على مالك المنصة فقط</p>
          </div>

          <form onSubmit={handleLogin} className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 shadow-2xl space-y-4">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-300 rounded-xl text-xs text-center font-medium">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-300 block">كلمة مرور مالك المنصة</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showLoginPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoFocus
                  className="w-full pr-10 pl-10 py-3 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 transition"
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((prev) => !prev)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 transition cursor-pointer"
                  aria-label={showLoginPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={isLoading} className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-xl shadow-lg shadow-amber-500/30 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer">
              {isLoading ? (
                <><div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" /><span>جاري التحقق...</span></>
              ) : (
                <><ShieldCheck className="w-4 h-4" /><span>دخول آمن</span></>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ================== لوحة التحكم ==================
  return (
    <div className="min-h-screen w-full relative pb-24 bg-[#0A192F] text-slate-100 font-sans touch-pan-y" dir="rtl">
      {toast && (
        <div className={`fixed top-5 left-1/2 -translate-x-1/2 z-[100] px-6 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border animate-fadeIn ${
          toast.type === "success" ? "bg-emerald-950/95 border-emerald-500 text-emerald-200" : "bg-red-950/95 border-red-500 text-red-200"
        }`}>
          {toast.type === "success" ? <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" /> : <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />}
          <span className="text-xs sm:text-sm font-bold" dir="ltr">{toast.message}</span>
        </div>
      )}

      <header className="bg-[#0A192F] border-b border-[#1E3A5F] relative md:sticky md:top-0 z-40 shadow-2xl">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center shadow-lg border border-amber-400/40">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-white leading-tight">MeDo SaaS Control Center</h1>
              <p className="text-[11px] text-amber-400 font-bold">لوحة تحكم مالك المنصة</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setIsAddModalOpen(true)} className="hidden sm:flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold rounded-xl shadow-lg transition cursor-pointer text-xs">
              <PlusCircle className="w-4 h-4" />
              <span>تسجيل منشأة جديدة</span>
            </button>

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
              <Server className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px] font-bold text-emerald-300">Supabase Connected</span>
            </div>

            <button type="button" onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 text-red-300 hover:text-white transition text-xs font-bold cursor-pointer">
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </header>

      {/* Modal Form */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A5F] rounded-3xl w-full max-w-md p-6 shadow-2xl overflow-y-auto overscroll-contain max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-[#1E3A5F] pb-3 mb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-emerald-400" />
                تسجيل منشأة جديدة
              </h3>
              <button type="button" onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onTenantSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1">معرف المنشأة (Slug) <span className="text-red-400">*</span></label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input type="text" placeholder="al-badr-enterprise" value={newSlug} onChange={(e) => setNewSlug(e.target.value)} className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-9 pl-3 py-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono text-sm" required />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">اسم المنشأة أو المدير</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input type="text" placeholder="منشأة البدر" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-9 pl-3 py-2.5 text-white focus:outline-none focus:border-[#C9A227] text-sm" />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">البريد الإلكتروني للمدير <span className="text-red-400">*</span></label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input type="email" placeholder="admin@company.com" value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-9 pl-3 py-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono text-sm" required dir="ltr" />
                </div>
              </div>

              {/* حقل كلمة المرور */}
              <div>
                <label className="font-bold text-slate-300 block mb-1">كلمة المرور (للدخول) <span className="text-red-400">*</span></label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input 
                    type={showPassword ? "text" : "password"} 
                    placeholder="مثال: Company@2026!" 
                    value={newPassword} 
                    onChange={(e) => setNewPassword(e.target.value)} 
                    className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl pr-9 pl-10 py-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono text-sm" 
                    required 
                    dir="ltr"
                  />
                  <button 
                    type="button" 
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">قم بتدوين كلمة المرور هذه، ستحتاجها لتسليمها للعميل.</p>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">الباقة المختارة</label>
                <select value={newPlan} onChange={(e) => setNewPlan(e.target.value as "SHOP" | "TRIAL" | "PRO" | "ENTERPRISE")} className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227]">
                  <option value="SHOP">باقة المحل (Shop) - 5 نقاط FUE</option>
                  <option value="TRIAL">تجريبية (Trial) - 5 نقاط FUE</option>
                  <option value="PRO">الاحترافية (Pro) - 25 نقطة FUE</option>
                  <option value="ENTERPRISE">المؤسسية (Enterprise) - 60 نقطة FUE</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">فترة الصلاحية (بالأيام)</label>
                <input type="number" min="1" max="3650" value={newDays} onChange={(e) => setNewDays(Number(e.target.value))} className="w-full bg-[#071324] border border-[#1E3A5F] rounded-xl p-2.5 text-white focus:outline-none focus:border-[#C9A227] font-mono" required />
              </div>

              <div className="pt-3 flex gap-2">
                <button type="submit" disabled={isCreating} className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg transition cursor-pointer flex justify-center items-center">
                  {isCreating ? (
                    <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin ml-2" /> جاري التسجيل...</>
                  ) : "تأكيد تسجيل المنشأة"}
                </button>
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition cursor-pointer">
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <main className="max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8">
        <SuperAdminSubscriptions />
      </main>

      <footer className="bg-[#0A192F] border-t border-[#1E3A5F] mt-8 py-4 text-center">
        <p className="text-[11px] text-slate-500">MeDo SaaS Platform v2.0 — Built with ❤️ by Badr Ayed Ziad</p>
      </footer>
    </div>
  );
};

export default SaaSAdminPortal;
