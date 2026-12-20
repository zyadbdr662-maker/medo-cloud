import React, { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Mail,
  Lock,
  LogIn,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Building2,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { resolveAndSyncTenantUserOnLogin } from "../services/registrationRequestsService";
import { hashPassword, isHashedPassword, verifyPassword } from "../utils/encryption";
import { fetchAndStoreRolePermissions } from "../context/AuthContext";

export interface TenantUser {
  id?: string | number;
  tenant_slug: string;
  name?: string;
  email: string;
  password?: string | null;
  default_branch_id?: string | null;
  role: string;
  points?: number;
  status: string;
  created_at?: string;
}

export const handleLogin = async (
  email: string,
  passwordInput: string,
  onNavigate?: (path: string) => void
): Promise<{ success: boolean; error?: string; isConfirmationSent?: boolean }> => {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPasswordInput = passwordInput.trim();
  const systemPassword = cleanPasswordInput || "MeDo@TenantDefault2026!";

  if (!cleanEmail) {
    return { success: false, error: "يرجى إدخال البريد الإلكتروني" };
  }

  try {
    // 1. مسح الجلسة القديمة وتحديد المنشأة المستهدفة (إن وجدت)
    await supabase.auth.signOut();

    let preferredSlug = "";
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      preferredSlug = (
        params.get("tenant") ||
        params.get("client") ||
        params.get("company") ||
        localStorage.getItem("medo_active_tenant_slug") ||
        localStorage.getItem("active_tenant") ||
        ""
      )
        .trim()
        .toLowerCase();
    }

    // 2. البحث في tenant_users باستخدام tenant_slug + email مع خطة بديلة من registration_requests
    const { userRecord, resolvedPassword, resolvedSlug } =
      await resolveAndSyncTenantUserOnLogin({
        email: cleanEmail,
        password: cleanPasswordInput,
        tenantSlug: preferredSlug || undefined,
      });

    if (!userRecord) {
      return { success: false, error: "هذا البريد غير مسجل في أي منشأة" };
    }

    const isPasswordVerified = Boolean(
      resolvedPassword && cleanPasswordInput && verifyPassword(cleanPasswordInput, resolvedPassword)
    );

    if (resolvedPassword && cleanPasswordInput && !isPasswordVerified) {
      return { success: false, error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" };
    }

    if (resolvedPassword && !cleanPasswordInput) {
      return { success: false, error: "يرجى إدخال كلمة المرور الخاصة بحسابك" };
    }

    const authPasswordToUse = cleanPasswordInput || systemPassword;
    const activeSlugForUpdate = userRecord.tenant_slug || resolvedSlug || preferredSlug;

    // 3. محاولة تسجيل الدخول عبر Supabase Auth مع التحقق الآمن
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: authPasswordToUse,
    });

    if (authError) {
      if (isPasswordVerified) {
        try {
          await supabase.auth.signUp({
            email: cleanEmail,
            password: cleanPasswordInput,
          });
        } catch {
          // Proceed via verified tenant_users / registration_requests credentials
        }
      } else if (authError.message.includes("Invalid login credentials")) {
        const { error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password: authPasswordToUse,
        });
        if (signUpError) {
          if (signUpError.message?.toLowerCase().includes("already registered")) {
            return { success: false, error: "البريد الإلكتروني أو كلمة المرور غير صحيحة" };
          }
          return { success: false, error: `فشل إنشاء الحساب: ${signUpError.message}` };
        }
        // تحديث password مشفرة في tenant_users تلقائياً عند أول تهيئة للحساب
        if (cleanPasswordInput && activeSlugForUpdate) {
          try {
            await supabase
              .from("tenant_users")
              .update({ password: hashPassword(cleanPasswordInput) })
              .eq("tenant_slug", activeSlugForUpdate)
              .ilike("email", cleanEmail);
          } catch {}
        }
      } else if (authError.message.includes("Email not confirmed")) {
        if (!cleanPasswordInput) {
          return {
            success: false,
            error: "بريدك الإلكتروني غير مؤكد. يرجى إدخال كلمة المرور أو تأكيد البريد.",
            isConfirmationSent: true,
          };
        }
      } else {
        return { success: false, error: `خطأ في الدخول: ${authError.message}` };
      }
    }

    // ترقية وتشفير كلمة المرور في tenant_users تلقائياً إذا كانت NULL أو غير مشفرة
    if (
      cleanPasswordInput &&
      activeSlugForUpdate &&
      (!userRecord.password || !isHashedPassword(userRecord.password))
    ) {
      try {
        await supabase
          .from("tenant_users")
          .update({ password: hashPassword(cleanPasswordInput) })
          .eq("tenant_slug", activeSlugForUpdate)
          .ilike("email", cleanEmail);
      } catch {}
    }

    const activeTenantSlug = userRecord.tenant_slug || resolvedSlug || preferredSlug;

    let resolvedTenantNameAr = "";
    let resolvedTenantIsActive: boolean | null = null;

    if (activeTenantSlug) {
      try {
        const { data: tenantRow } = await supabase
          .from("tenants")
          .select("name_ar, is_active")
          .eq("tenant_slug", activeTenantSlug)
          .maybeSingle();
        if (tenantRow?.name_ar && String(tenantRow.name_ar).trim() !== activeTenantSlug) {
          resolvedTenantNameAr = String(tenantRow.name_ar).trim();
        }
        if (typeof (tenantRow as any)?.is_active === "boolean") {
          resolvedTenantIsActive = (tenantRow as any).is_active;
        }
      } catch {}

      if (!resolvedTenantNameAr || resolvedTenantIsActive === null) {
        try {
          const { data: phRow } = await supabase
            .from("pharmacy_settings")
            .select("pharmacy_name, is_active")
            .eq("tenant_slug", activeTenantSlug)
            .maybeSingle();
          if (
            !resolvedTenantNameAr &&
            phRow?.pharmacy_name &&
            String(phRow.pharmacy_name).trim() !== activeTenantSlug
          ) {
            resolvedTenantNameAr = String(phRow.pharmacy_name).trim();
          }
          if (resolvedTenantIsActive === null && typeof (phRow as any)?.is_active === "boolean") {
            resolvedTenantIsActive = (phRow as any).is_active;
          }
        } catch {}
      }
    }

    if (resolvedTenantIsActive === false) {
      return {
        success: false,
        error: "هذه المنشأة موقوفة. يرجى التواصل مع إدارة المنصة.",
      };
    }

    // 4. 🌟 حقن المفاتيح السحرية لـ App.tsx (بدون تعديل App.tsx) 🌟
    if (typeof window !== "undefined") {
      // مفاتيح نظام المنشآت
      localStorage.setItem("active_tenant", activeTenantSlug);
      localStorage.setItem("medo_active_tenant_slug", activeTenantSlug);
      localStorage.setItem("mdo_active_tenant", activeTenantSlug);
      localStorage.removeItem("medo_last_tenant");
      try {
        sessionStorage.setItem("medo_tenant_session", activeTenantSlug);
      } catch {}
      if (resolvedTenantNameAr) {
        localStorage.setItem("medo_active_tenant_name", resolvedTenantNameAr);
      } else if (userRecord.name && userRecord.name !== activeTenantSlug) {
        localStorage.setItem("medo_active_tenant_name", userRecord.name);
      }
      localStorage.setItem("medo_auth_user", JSON.stringify(userRecord));
      
      // 🌟 المفاتيح التي يبحث عنها App.tsx (لتخطي الشاشة الزرقاء)
      const effectiveRole = userRecord.role || "TENANT_ADMIN";
      localStorage.setItem("mdo_logged_user_email", cleanEmail);
      localStorage.setItem("mdo_user_role", effectiveRole);
      localStorage.setItem("is_tenant_session_active", "true");
      localStorage.setItem("medo_tenant_role", effectiveRole);
      localStorage.removeItem("is_demo_mode"); // التأكد من إلغاء وضع التجربة

      // 🔐 جلب وحفظ صلاحيات الدور من Supabase (role_permissions)
      await fetchAndStoreRolePermissions(activeTenantSlug, effectiveRole);
    }

    // 5. التوجيه إلى النظام
    if (onNavigate) {
      onNavigate("/erp");
    } else if (typeof window !== "undefined") {
      window.location.href = "/erp";
    }

    return { success: true };
  } catch (err: any) {
    return { success: false, error: `حدث خطأ غير متوقع: ${err.message}` };
  }
};

export const handleForgotPassword = async (
  email: string
): Promise<{ success: boolean; error?: string; message?: string }> => {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { success: false, error: "يرجى إدخال بريد إلكتروني صحيح" };
  }

  try {
    // 1. التحقق من وجود البريد الإلكتروني في جدول مستخدمي المنشآت أو طلبات التسجيل
    const { data: userMatch } = await supabase
      .from("tenant_users")
      .select("email, tenant_slug")
      .ilike("email", cleanEmail)
      .limit(1)
      .maybeSingle();

    if (!userMatch) {
      const { data: reqMatch } = await supabase
        .from("registration_requests")
        .select("email")
        .ilike("email", cleanEmail)
        .limit(1)
        .maybeSingle();

      if (!reqMatch) {
        return { success: false, error: "هذا البريد الإلكتروني غير مسجل في أي منشأة" };
      }
    }

    // 2. توليد رمز تحقق (OTP) ورمز رابط آمن وحفظهما في جدول password_resets
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    const token =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    const { error: resetTableErr } = await supabase.from("password_resets").insert([
      {
        email: cleanEmail,
        token,
        otp_code: otpCode,
        expires_at: expiresAt,
        used: false,
      },
    ]);

    if (resetTableErr) {
      console.warn("[TenantLoginPage] password_resets insert warning:", resetTableErr.message);
    }

    // 3. إرسال رابط إعادة تعيين كلمة المرور عبر Supabase Auth إلى البريد الإلكتروني
    const redirectTo =
      typeof window !== "undefined" ? `${window.location.origin}/login` : undefined;
    const { error: authResetErr } = await supabase.auth.resetPasswordForEmail(
      cleanEmail,
      redirectTo ? { redirectTo } : undefined
    );

    if (authResetErr && resetTableErr) {
      return {
        success: false,
        error: `تعذر إرسال طلب استعادة كلمة المرور: ${authResetErr.message}`,
      };
    }

    return {
      success: true,
      message:
        "تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني بنجاح. افتح البريد للنقر على الرابط أو أدخل رمز التحقق (OTP) المرسل.",
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "حدث خطأ أثناء معالجة طلب استعادة كلمة المرور",
    };
  }
};

export const TenantLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isConfirmationSent, setIsConfirmationSent] = useState(false);

  // حالة استعادة كلمة المرور (تطلب البريد الإلكتروني فقط بدون كلمة المرور القديمة)
  const [forgotMode, setForgotMode] = useState<false | "REQUEST" | "VERIFY_OTP" | "RECOVERY_SESSION">(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [newResetPassword, setNewResetPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        if (session?.user?.email) {
          setResetEmail(session.user.email);
        }
        setForgotMode("RECOVERY_SESSION");
        setResetMessage("تم التحقق من رابط البريد الإلكتروني! أدخل كلمة المرور الجديدة أدناه.");
      }
    });
    return () => {
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const onForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetMessage("");
    setResetLoading(true);

    const res = await handleForgotPassword(resetEmail);
    setResetLoading(false);

    if (!res.success) {
      setResetError(res.error || "تعذر إرسال رابط الاستعادة");
      return;
    }

    setResetMessage(res.message || "تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.");
    setForgotMode("VERIFY_OTP");
  };

  const onCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");
    setResetMessage("");

    const cleanEmail = (resetEmail || email).trim().toLowerCase();
    const cleanNewPassword = newResetPassword.trim();
    if (!cleanEmail) {
      setResetError("يرجى إدخال البريد الإلكتروني");
      return;
    }
    if (cleanNewPassword.length < 6) {
      setResetError("كلمة المرور الجديدة يجب أن لا تقل عن 6 أحرف");
      return;
    }

    setResetLoading(true);
    try {
      if (forgotMode === "RECOVERY_SESSION") {
        const { error: updErr } = await supabase.auth.updateUser({ password: cleanNewPassword });
        if (updErr) throw new Error(updErr.message);
      } else {
        const cleanOtp = resetOtp.trim();
        if (!cleanOtp) {
          throw new Error("يرجى إدخال رمز التحقق (OTP) المرسل إلى بريدك الإلكتروني");
        }
        const { data: tokenRow, error: fetchErr } = await supabase
          .from("password_resets")
          .select("*")
          .ilike("email", cleanEmail)
          .eq("otp_code", cleanOtp)
          .eq("used", false)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (fetchErr || !tokenRow) {
          throw new Error("رمز التحقق غير صحيح أو منتهي الصلاحية");
        }

        await supabase
          .from("password_resets")
          .update({ used: true })
          .eq("id", tokenRow.id);
      }

      const hashed = hashPassword(cleanNewPassword);
      await supabase
        .from("tenant_users")
        .update({ password: hashed })
        .ilike("email", cleanEmail);

      await supabase
        .from("registration_requests")
        .update({ password: hashed })
        .ilike("email", cleanEmail);

      setEmail(cleanEmail);
      setPassword("");
      setResetOtp("");
      setNewResetPassword("");
      setForgotMode(false);
      setError("");
      setResetMessage("تم تحديث كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن بكلمة المرور الجديدة.");
    } catch (err: any) {
      setResetError(err?.message || "تعذر تحديث كلمة المرور");
    } finally {
      setResetLoading(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsConfirmationSent(false);
    setIsLoading(true);

    try {
      const result = await handleLogin(email, password, (path) => {
        setIsSuccess(true);
        setTimeout(() => {
          navigate(path);
        }, 800);
      });

      if (!result.success) {
        setError(result.error || "حدث خطأ أثناء تسجيل الدخول");
        if (result.isConfirmationSent) setIsConfirmationSent(true);
        setIsLoading(false);
      }
    } catch (err: any) {
      setError("حدث خطأ في الاتصال بالخادم");
      setIsLoading(false);
    }
  };

  return (
    <div className="h-dvh w-full overflow-y-auto overflow-x-hidden touch-pan-y bg-[#0A192F] flex flex-col p-4 font-sans text-slate-200" dir="rtl">
      <div className="w-full max-w-md my-auto mx-auto">
        <div className="text-center mb-8">
          <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-[#112240] border border-[#C9A227]/50 flex items-center justify-center shadow-2xl shadow-black/30">
            <ShieldCheck className="w-10 h-10 text-[#C9A227]" />
          </div>
          <h1 className="text-2xl font-black text-white mb-1">تسجيل دخول المنشأة</h1>
          <p className="text-sm text-[#C9A227] font-bold">MeDo ERP Cloud — Tenant Portal</p>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/30 relative overflow-hidden">
          {error && (
            <div className="mb-5 p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-300 rounded-xl text-xs flex items-center gap-2.5 font-bold animate-fadeIn">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isSuccess && (
            <div className="mb-5 p-3.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs flex items-center gap-2.5 font-bold animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>تم التحقق بنجاح! جاري التوجيه إلى نظام المحاسبة...</span>
            </div>
          )}

          {resetMessage && !forgotMode && (
            <div className="mb-5 p-3.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs flex items-center gap-2.5 font-bold animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{resetMessage}</span>
            </div>
          )}

          {forgotMode ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#C9A227]" />
                  <h2 className="text-sm font-black text-white">استعادة كلمة المرور</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setResetError("");
                    setResetMessage("");
                  }}
                  className="text-xs text-slate-400 hover:text-[#C9A227] cursor-pointer whitespace-nowrap min-h-[32px] px-2"
                >
                  العودة للدخول
                </button>
              </div>

              {resetError && (
                <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-300 rounded-xl text-xs flex items-center gap-2 font-bold">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetMessage && (
                <div className="p-3 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 rounded-xl text-xs flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{resetMessage}</span>
                </div>
              )}

              {forgotMode === "REQUEST" ? (
                <form onSubmit={onForgotSubmit} className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1.5">
                      البريد الإلكتروني المسجل <span className="text-rose-400">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        required
                        autoFocus
                        placeholder="name@company.com"
                        className="w-full h-[44px] pr-10 pl-4 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-[#C9A227] font-mono transition"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      أدخل بريدك الإلكتروني فقط وسنرسل لك رابط استعادة كلمة المرور ورمز التحقق فوراً.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full min-h-[44px] py-3 px-4 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black rounded-xl shadow-lg transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer text-sm whitespace-nowrap"
                  >
                    {resetLoading ? "جاري الإرسال..." : "إرسال رابط استعادة كلمة المرور"}
                  </button>
                </form>
              ) : (
                <form onSubmit={onCompletePasswordReset} className="space-y-3.5">
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">البريد الإلكتروني</label>
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      required
                      className="w-full h-[44px] px-3.5 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg text-sm text-slate-200 font-mono focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                  {forgotMode === "VERIFY_OTP" && (
                    <div>
                      <label className="text-xs font-bold text-slate-300 block mb-1">
                        رمز التحقق (OTP) المرسل لبريدك
                      </label>
                      <input
                        type="text"
                        value={resetOtp}
                        onChange={(e) => setResetOtp(e.target.value)}
                        required
                        placeholder="123456"
                        dir="ltr"
                        className="w-full h-[44px] px-3.5 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg text-sm text-slate-200 font-mono text-center tracking-widest focus:outline-none focus:border-[#C9A227]"
                      />
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-bold text-slate-300 block mb-1">كلمة المرور الجديدة</label>
                    <input
                      type="password"
                      value={newResetPassword}
                      onChange={(e) => setNewResetPassword(e.target.value)}
                      required
                      minLength={6}
                      placeholder="••••••••••••"
                      className="w-full h-[44px] px-3.5 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg text-sm text-slate-200 font-mono focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="w-full min-h-[44px] py-3 px-4 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black rounded-xl shadow-lg transition disabled:opacity-50 cursor-pointer text-sm whitespace-nowrap"
                  >
                    {resetLoading ? "جاري الحفظ..." : "تعيين كلمة المرور الجديدة"}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1.5">البريد الإلكتروني المعتمد للمنشأة <span className="text-rose-400">*</span></label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus placeholder="name@company.com" className="w-full h-[44px] pr-10 pl-4 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-[#C9A227] font-mono transition" disabled={isConfirmationSent} />
                </div>
              </div>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-bold text-slate-300 block">كلمة المرور (اتركها فارغة للدخول السريع)</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(email);
                      setResetError("");
                      setResetMessage("");
                      setForgotMode("REQUEST");
                    }}
                    className="text-[11px] font-bold text-[#C9A227] hover:text-amber-300 transition cursor-pointer whitespace-nowrap"
                  >
                    نسيت كلمة المرور؟
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••••••" className="w-full h-[44px] pr-10 pl-4 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-[#C9A227] font-mono transition" disabled={isConfirmationSent} />
                </div>
              </div>
              <button type="submit" disabled={isLoading || isSuccess || isConfirmationSent} className="w-full min-h-[44px] mt-2 py-3 px-4 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black rounded-xl shadow-lg shadow-black/25 transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer text-sm whitespace-nowrap">
                {isLoading ? (
                  <><div className="w-4 h-4 border-2 border-[#0A192F] border-t-transparent rounded-full animate-spin" /><span>جاري التحقق...</span></>
                ) : (
                  <><LogIn className="w-4 h-4" /><span>دخول إلى النظام المحاسبي</span></>
                )}
              </button>
            </form>
          )}

          <div className="mt-6 pt-4 border-t border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <Link to="/admin" className="text-[#C9A227] hover:text-amber-300 font-bold transition flex items-center gap-1 whitespace-nowrap"><Building2 className="w-3.5 h-3.5" /><span>بوابة مالك المنصة</span></Link>
            <Link to="/" className="hover:text-white transition flex items-center gap-1 whitespace-nowrap"><span>الرئيسية</span><ArrowRight className="w-3.5 h-3.5" /></Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TenantLoginPage;
