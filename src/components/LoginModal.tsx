import React, { useState, useEffect } from "react";
import { Mail, Lock, ArrowRight, ShieldCheck, Building2, AlertTriangle, RefreshCw, KeyRound } from "lucide-react";
import { SignupForm } from "./auth/SignupForm";
import { ERPUser } from "../types/erp";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { resolveAndSyncTenantUserOnLogin } from "../services/registrationRequestsService";
import { hashPassword, isHashedPassword, verifyPassword } from "../utils/encryption";
import { fetchAndStoreRolePermissions } from "../context/AuthContext";
import { SplashScreen } from "./SplashScreen";
import { checkSubscriptionStatus } from "../services/pointsService";
import { verifyTempPasswordOverride, markOverrideUsed } from "../services/passwordService";

const SPLASH_VISIT_KEY = "medo_last_visit_ts";
const SPLASH_COOLDOWN_MS = 24 * 60 * 60 * 1000;

const readSplashTimestamp = (): string | null => {
  try {
    const fromLocal = localStorage.getItem(SPLASH_VISIT_KEY);
    if (fromLocal) return fromLocal;
  } catch {
    // Fallback to sessionStorage in restricted/private mode
  }
  try {
    return sessionStorage.getItem(SPLASH_VISIT_KEY);
  } catch {
    return null;
  }
};

const saveSplashTimestamp = (timestamp: number = Date.now()): void => {
  const value = String(timestamp);
  try {
    localStorage.setItem(SPLASH_VISIT_KEY, value);
  } catch {
    // Fallback to sessionStorage in restricted/private mode
  }
  try {
    sessionStorage.setItem(SPLASH_VISIT_KEY, value);
  } catch {
    // Ignore storage quota/privacy errors
  }
};

const shouldShowSplashNow = (): boolean => {
  const lastVisit = readSplashTimestamp();
  const parsed = Number(lastVisit);
  const now = Date.now();
  return !lastVisit || Number.isNaN(parsed) || parsed <= 0 || now - parsed > SPLASH_COOLDOWN_MS;
};

interface LoginModalProps {
  availableBranches?: { id: string; nameAr: string; city: string; code: string }[];
  onLoginSuccess: (
    user?: ERPUser,
    branchId?: string,
    clientInfo?: { clientId: string; clientName: string; warehouseId: string }
  ) => void;
  onOpenCorporateSite?: () => void;
  onOpenTrustCenter?: () => void;
  defaultShowSaaSOnboarding?: boolean;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  availableBranches = [],
  onLoginSuccess,
}) => {
  const [authMode, setAuthMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedBranch, setSelectedBranch] = useState(
    availableBranches[0]?.id || "branch-main"
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showSplash, setShowSplash] = useState<boolean>(() => shouldShowSplashNow());
  const [linkedBranch, setLinkedBranch] = useState<{
    id: string;
    tenant_slug: string;
    branch_name: string;
    branch_code: string;
  } | null>(null);
  const [isBranchLinkInvalid, setIsBranchLinkInvalid] = useState(false);
  const [isCheckingBranchLink, setIsCheckingBranchLink] = useState(false);

  const handleCloseSplash = () => {
    saveSplashTimestamp(Date.now());
    setShowSplash(false);
  };

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const shouldShow = shouldShowSplashNow();

      if (shouldShow) {
        setShowSplash(true);
        // إخفاء الشاشة الترحيبية بعد 9 ثوانٍ وحفظ وقت آخر زيارة في مفتاح مستقل
        timer = setTimeout(() => {
          saveSplashTimestamp(Date.now());
          setShowSplash(false);
        }, 9000);
      } else {
        setShowSplash(false);
      }
    } catch {
      setShowSplash(false);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  // ✅ قراءة رسالة الخطأ المحفوظة (إن وجدت) عند تحميل الشاشة
  // هذا يضمن ظهور الرسالة حتى لو قام النظام بعمل Re-render بعد الطرد
  useEffect(() => {
    const savedError = sessionStorage.getItem("medo_login_error");
    if (savedError) {
      setError(savedError);
      sessionStorage.removeItem("medo_login_error"); // مسحها بعد عرضها
    }
  }, []);

  // ✅ التحقق من رابط الدخول الخاص بالفرع: /login?tenant=SLUG&branch=CODE&key=TOKEN
  useEffect(() => {
    if (typeof window === "undefined") return;
    let isMounted = true;

    const verifyBranchLoginLink = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const tenantParam = (params.get("tenant") || "").trim().toLowerCase();
        const branchParam = (params.get("branch") || "").trim();
        const keyParam = (params.get("key") || "").trim();

        if (!tenantParam || !branchParam || !keyParam) {
          try {
            localStorage.removeItem("medo_branch_from_link");
          } catch {}
          if (isMounted) {
            setLinkedBranch(null);
            setIsBranchLinkInvalid(false);
            setIsCheckingBranchLink(false);
          }
          return;
        }

        if (isMounted) {
          setIsCheckingBranchLink(true);
          setIsBranchLinkInvalid(false);
        }

        const { data: branchData, error: branchError } = await supabase
          .from("branches")
          .select("id, tenant_slug, branch_name, branch_code, branch_access_token, branch_login_enabled")
          .eq("tenant_slug", tenantParam)
          .eq("branch_code", branchParam)
          .eq("branch_access_token", keyParam)
          .maybeSingle();

        if (!isMounted) return;

        if (branchError || !branchData || branchData.branch_login_enabled === false) {
          try {
            localStorage.removeItem("medo_branch_from_link");
          } catch {}
          setLinkedBranch(null);
          setIsBranchLinkInvalid(true);
          setError("رابط الفرع غير صالح أو موقوف");
          setIsCheckingBranchLink(false);
          return;
        }

        const resolvedTenantSlug = String(branchData.tenant_slug || tenantParam).trim().toLowerCase();
        const resolvedBranchId = String(branchData.id);

        try {
          localStorage.setItem("medo_active_tenant_slug", resolvedTenantSlug);
          localStorage.setItem("active_tenant", resolvedTenantSlug);
          localStorage.setItem("medo_branch_from_link", resolvedBranchId);
        } catch {}

        setLinkedBranch({
          id: resolvedBranchId,
          tenant_slug: resolvedTenantSlug,
          branch_name: String(branchData.branch_name || branchParam),
          branch_code: String(branchData.branch_code || branchParam),
        });
        setSelectedBranch(resolvedBranchId);
        setIsBranchLinkInvalid(false);
        setIsCheckingBranchLink(false);
      } catch (err) {
        console.error("Branch login link verification exception:", err);
        if (isMounted) {
          try {
            localStorage.removeItem("medo_branch_from_link");
          } catch {}
          setLinkedBranch(null);
          setIsBranchLinkInvalid(true);
          setError("رابط الفرع غير صالح أو موقوف");
          setIsCheckingBranchLink(false);
        }
      }
    };

    void verifyBranchLoginLink();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCheckingBranchLink) {
      return;
    }
    if (isBranchLinkInvalid) {
      setError("رابط الفرع غير صالح أو موقوف");
      return;
    }
    setError("");
    sessionStorage.removeItem("medo_login_error"); // تنظيف أي رسالة قديمة قبل المحاولة

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("يرجى إدخال عنوان بريد إلكتروني صالح.");
      return;
    }
    if (!password) {
      setError("يرجى إدخال كلمة المرور.");
      return;
    }

    setIsLoading(true);

    try {
      // 1. استخراج slug المنشأة الحالية (مع تثبيت tenant الخاص برابط الفرع إن وجد)
      const activeSlug =
        linkedBranch?.tenant_slug ||
        (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
        TenantIsolationService.getActiveTenant() ||
        "medo-tech";
      const cleanSlug = activeSlug.trim().toLowerCase();

      // 2. البحث في tenant_users باستخدام tenant_slug + email مع خطة بديلة من registration_requests
      const { userRecord, resolvedPassword } = await resolveAndSyncTenantUserOnLogin({
        email: cleanEmail,
        password: password,
        tenantSlug: cleanSlug,
      });

      // 3. التحقق من الهوية وكلمة المرور عبر Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: password,
      });

      // التحقق الاحتياطي من كلمة المرور في tenant_users / registration_requests وتحديث الحقول الفارغة أو غير المشفرة تلقائياً
      let verifiedViaTenantRecord = false;
      const cleanPasswordInput = password.trim();
      const isVerifiedByHash = Boolean(
        resolvedPassword && cleanPasswordInput && verifyPassword(cleanPasswordInput, resolvedPassword)
      );

      if (authError) {
        if (userRecord && isVerifiedByHash) {
          verifiedViaTenantRecord = true;
          try {
            sessionStorage.removeItem("medo_used_temp_password");
          } catch {}
          try {
            await supabase.auth.signUp({ email: cleanEmail, password: cleanPasswordInput });
          } catch {
            // Non-blocking: tenant_users / registration_requests already verified password
          }
        } else if (userRecord && cleanPasswordInput) {
          const overrideCheck = await verifyTempPasswordOverride(
            cleanSlug,
            cleanEmail,
            cleanPasswordInput
          );

          if (overrideCheck.matched && overrideCheck.record) {
            verifiedViaTenantRecord = true;
            try {
              sessionStorage.setItem("medo_used_temp_password", "true");
            } catch {}
            void markOverrideUsed(overrideCheck.record.id, cleanSlug);
          } else if (!resolvedPassword && cleanPasswordInput.length >= 6) {
            const { error: syncSignUpErr } = await supabase.auth.signUp({
              email: cleanEmail,
              password: cleanPasswordInput,
            });
            if (!syncSignUpErr) {
              verifiedViaTenantRecord = true;
              try {
                await supabase
                  .from("tenant_users")
                  .update({ password: hashPassword(cleanPasswordInput) })
                  .eq("tenant_slug", cleanSlug)
                  .ilike("email", cleanEmail);
              } catch {}
            } else {
              throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
            }
          } else {
            throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
          }
        } else {
          throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        }
      } else {
        try {
          sessionStorage.removeItem("medo_used_temp_password");
        } catch {}
        if (
          userRecord &&
          cleanPasswordInput &&
          (!userRecord.password || !isHashedPassword(userRecord.password))
        ) {
          try {
            await supabase
              .from("tenant_users")
              .update({ password: hashPassword(cleanPasswordInput) })
              .eq("tenant_slug", cleanSlug)
              .ilike("email", cleanEmail);
          } catch {}
        }
      }

      // 🛡️ 4. قراءة بيانات الاشتراك (دون منع الدخول — يتم عرض شريط تنبيه أعلى الشاشة عند الانتهاء)
      try {
        await supabase
          .from("subscriptions")
          .select("end_date, expires_at, trial_ends_at, status")
          .eq("tenant_slug", cleanSlug)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
      } catch {
        // non-blocking
      }

      // 5. إذا لم يوجد السجل في هذه الشركة
      if (!userRecord) {
        const errorMsg = "عذراً، هذا البريد غير مسجل في هذه المنشأة.";
        sessionStorage.setItem("medo_login_error", errorMsg);
        await supabase.auth.signOut();
        throw new Error(errorMsg);
      }

      if (verifiedViaTenantRecord && typeof window !== "undefined") {
        localStorage.setItem("medo_active_tenant_slug", cleanSlug);
        localStorage.setItem("active_tenant", cleanSlug);
        localStorage.setItem("mdo_logged_user_email", cleanEmail);
        localStorage.setItem("is_tenant_session_active", "true");
      }

      // 5.5 التحقق من صلاحية المستخدم على الفرع المحدد في الرابط (إن وجد)
      const branchIdFromLink =
        linkedBranch?.id ||
        (typeof window !== "undefined" ? localStorage.getItem("medo_branch_from_link") : null);

      if (branchIdFromLink) {
        let branchUserRecord: { branch_role?: string | null; is_active?: boolean | null } | null = null;
        try {
          const { data: buData, error: buError } = await supabase
            .from("branch_users")
            .select("branch_role, is_active")
            .eq("tenant_slug", cleanSlug)
            .eq("user_email", cleanEmail)
            .eq("branch_id", branchIdFromLink)
            .eq("is_active", true)
            .maybeSingle();

          if (buError) {
            console.error("Branch user verification error:", buError);
          } else {
            branchUserRecord = buData;
          }
        } catch (branchErr) {
          console.error("Branch user verification exception:", branchErr);
        }

        if (!branchUserRecord || branchUserRecord.is_active !== true) {
          const branchDeniedMsg = "غير مصرح لك بالدخول إلى هذا الفرع";
          try {
            sessionStorage.setItem("medo_login_error", branchDeniedMsg);
            localStorage.removeItem("medo_active_branch_id");
            await supabase.auth.signOut();
          } catch {}
          throw new Error(branchDeniedMsg);
        }

        if (typeof window !== "undefined") {
          try {
            localStorage.setItem("medo_active_branch_id", String(branchIdFromLink));
            localStorage.setItem("medo_is_hq", "false");
            if (branchUserRecord.branch_role) {
              localStorage.setItem("medo_user_branch_role", String(branchUserRecord.branch_role));
            } else {
              localStorage.removeItem("medo_user_branch_role");
            }
            window.dispatchEvent(
              new CustomEvent("medo-branch-changed", { detail: String(branchIdFromLink) })
            );
          } catch {}
        }
      } else {
        try {
          const { data: generalBranchUser, error: generalBuErr } = await supabase
            .from("branch_users")
            .select("branch_id, branch_role, is_active")
            .eq("tenant_slug", cleanSlug)
            .eq("user_email", cleanEmail)
            .eq("is_active", true)
            .limit(1)
            .maybeSingle();

          if (typeof window !== "undefined") {
            if (!generalBuErr && generalBranchUser) {
              localStorage.setItem("medo_is_hq", "false");
              if (generalBranchUser.branch_role) {
                localStorage.setItem("medo_user_branch_role", String(generalBranchUser.branch_role));
              } else {
                localStorage.removeItem("medo_user_branch_role");
              }
              if (generalBranchUser.branch_id) {
                localStorage.setItem("medo_active_branch_id", String(generalBranchUser.branch_id));
              }
              window.dispatchEvent(
                new CustomEvent("medo-branch-changed", {
                  detail: generalBranchUser.branch_id ? String(generalBranchUser.branch_id) : null,
                })
              );
            } else {
              localStorage.setItem("medo_is_hq", "true");
              localStorage.removeItem("medo_user_branch_role");
              localStorage.removeItem("medo_active_branch_id");
              window.dispatchEvent(new CustomEvent("medo-branch-changed", { detail: null }));
            }
          }
        } catch {
          if (typeof window !== "undefined") {
            try {
              localStorage.setItem("medo_is_hq", "true");
              localStorage.removeItem("medo_user_branch_role");
            } catch {}
          }
        }
      }

      // 6. إنشاء كائن ERPUser بناءً على السجل المجلوب
      let mappedRole = userRecord.role;
      if (mappedRole === "TENANT_ADMIN") mappedRole = "MANAGER";

      const resolvedBranchId =
        branchIdFromLink ||
        userRecord.default_branch_id ||
        selectedBranch ||
        availableBranches[0]?.id ||
        "branch-main";

      const authenticatedUser: ERPUser = {
        id: String(userRecord.id || authData?.user?.id || `usr-${Date.now()}`),
        username: userRecord.email?.split("@")[0] || userRecord.name,
        name: userRecord.name || "مستخدم النظام",
        email: userRecord.email,
        role: mappedRole || "MANAGER",
        branch:
          linkedBranch?.branch_name ||
          availableBranches.find((b) => b.id === resolvedBranchId)?.nameAr ||
          availableBranches[0]?.nameAr ||
          "الفرع الرئيسي",
        branchId: resolvedBranchId,
        avatar: "",
        plan: "ENTERPRISE",
        status: "ACTIVE",
        isActive: true,
      };

      if (typeof window !== "undefined") {
        localStorage.setItem("medo_auth_user", JSON.stringify(authenticatedUser));
        localStorage.setItem("mdo_user_role", mappedRole || "MANAGER");
        localStorage.setItem("medo_tenant_role", mappedRole || "MANAGER");
      }
      await fetchAndStoreRolePermissions(cleanSlug, mappedRole || "MANAGER");

      // فحص الاشتراك بالنقاط وتخزين النتيجة في localStorage بمفتاح medo_subscription_status (دون منع الدخول)
      try {
        const subCheck = await checkSubscriptionStatus(cleanSlug);
        if (typeof window !== "undefined") {
          const payload = {
            active: subCheck.active,
            planId: subCheck.planId,
            endDate: subCheck.endDate || null,
            daysLeft: subCheck.daysLeft ?? 0,
          };
          localStorage.setItem("medo_subscription_status", JSON.stringify(payload));
          window.dispatchEvent(new CustomEvent("medo:subscription_updated", { detail: payload }));
        }
      } catch {
        // non-blocking subscription check
      }

      setIsLoading(false);
      onLoginSuccess(authenticatedUser, resolvedBranchId);
    } catch (err: any) {
      console.error("Login verification exception:", err);
      setError(err.message || "حدث خطأ أثناء الاتصال بقاعدة البيانات، يرجى المحاولة ثانية.");
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("يرجى إدخال عنوان بريد إلكتروني صالح.");
      return;
    }

    setIsLoading(true);

    try {
      const currentTenant = TenantIsolationService.getActiveTenant() || "unknown";

      // 1. إرسال رابط إعادة التعيين عبر Supabase Auth
      // ✅ التصحيح الجراحي: إضافة &reset=1 حتى يتعرف App.tsx على العودة
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/?tenant=${currentTenant}&reset=1`,
      });

      if (resetError) throw resetError;

      // 2. تسجيل الحركة في سجل التدقيق الخاص بالمنشأة
      await supabase.from("admin_audit_logs").insert([{
        action: "PASSWORD_RESET_REQUEST",
        details: `طلب إعادة تعيين كلمة مرور للبريد: ${cleanEmail} في منشأة: ${currentTenant}`,
        performed_by: cleanEmail,
      }]);

      setSuccessMsg("تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني. يرجى مراجعة صندوق الوارد (Inbox) أو البريد المزعج (Spam).");
      setTimeout(() => {
        setAuthMode("login");
        setSuccessMsg("");
      }, 5000);

    } catch (err: any) {
      setError(err.message || "فشل إرسال رابط إعادة التعيين.");
    } finally {
      setIsLoading(false);
    }
  };

  if (authMode === "signup") {
    return (
      <div className="p-6 bg-[#112240] text-slate-100" dir="rtl">
        <div className="mb-4 flex items-center justify-between border-b border-[#1E3A5F] pb-3">
          <span className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            التسجيل وبدء التجربة المجانية
          </span>
          <button
            type="button"
            onClick={() => setAuthMode("login")}
            className="text-xs text-blue-400 hover:text-blue-300 font-bold transition flex items-center gap-1 cursor-pointer"
          >
            ← العودة لتسجيل الدخول
          </button>
        </div>
        <SignupForm
          onSwitchToLogin={() => setAuthMode("login")}
          onSuccess={(slug) => {
            if (slug && typeof window !== "undefined") {
              window.location.href = "/erp/?tenant=" + slug;
            } else {
              setAuthMode("login");
            }
          }}
        />
      </div>
    );
  }

  if (authMode === "forgot") {
    return (
      <div className="w-full bg-[#112240] text-slate-100 p-8 space-y-6" dir="rtl">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-600 mx-auto flex items-center justify-center font-black text-white text-2xl shadow-xl shadow-orange-600/20 border border-orange-400/40">
            <KeyRound className="w-7 h-7 text-white" />
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white">
            استعادة كلمة المرور
          </h2>
          <p className="text-xs text-blue-400 font-bold">منظومة MeDo ERP السحابية السيادية</p>
          <p className="text-[11px] text-slate-400 font-medium">
            أدخل بريدك الإلكتروني المسجل وسنرسل لك رابطاً لإعادة تعيين كلمة المرور
          </p>
        </div>

        <form onSubmit={handleForgotPassword} className="space-y-4">
          {error && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs text-center font-bold flex items-center justify-center gap-2 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 rounded-xl text-xs text-center font-bold flex items-center justify-center gap-2 animate-fadeIn">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full pr-10 pl-4 py-2.5 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-sm text-white focus:outline-none focus:border-blue-500 transition font-mono"
                placeholder="user@company.com"
                dir="ltr"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-sm border border-blue-400/40"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-white" />
                <span>جاري إرسال رابط الاستعادة...</span>
              </span>
            ) : (
              <>
                <span>إرسال رابط الاستعادة</span>
                <ArrowRight className="w-4 h-4 rotate-180" />
              </>
            )}
          </button>

          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => {
                setAuthMode("login");
                setError("");
                setSuccessMsg("");
              }}
              className="text-xs text-blue-400 hover:text-blue-300 font-bold transition flex items-center justify-center gap-1 mx-auto cursor-pointer"
            >
              ← العودة لتسجيل الدخول
            </button>
          </div>
        </form>
      </div>
    );
  }

  const activeTenantSlug = typeof window !== "undefined" ? (
    new URLSearchParams(window.location.search).get("tenant") ||
    new URLSearchParams(window.location.search).get("client") ||
    new URLSearchParams(window.location.search).get("company") ||
    localStorage.getItem("medo_active_tenant_slug") ||
    ""
  ) : "";

  if (showSplash) {
    return (
      <div className="relative">
        <SplashScreen />
        <button
          type="button"
          onClick={handleCloseSplash}
          className="fixed top-5 left-5 z-[1000] px-3.5 py-2 rounded-xl bg-[#112240]/90 hover:bg-[#1E3A5F] border border-[#C9A227]/60 text-[#C9A227] text-xs font-bold shadow-lg transition cursor-pointer"
        >
          تخطي
        </button>
      </div>
    );
  }

  return (
    <div className="w-full bg-[#112240] text-slate-100 p-8 space-y-6" dir="rtl">
      {/* Header Inside Card */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 mx-auto flex items-center justify-center font-black text-white text-2xl shadow-xl shadow-blue-600/20 border border-blue-400/40">
          م
        </div>
        <h2 className="text-xl font-bold tracking-tight text-white">
          {activeTenantSlug && activeTenantSlug !== "medo-tech" ? `تسجيل دخول منشأة (${activeTenantSlug})` : "تسجيل دخول الموظف"}
        </h2>
        <p className="text-xs text-blue-400 font-bold">منظومة MeDo ERP السحابية السيادية</p>
        {linkedBranch && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/60 text-[#C9A227] text-xs font-bold shadow-sm">
            <Building2 className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>الفرع: {linkedBranch.branch_name}</span>
          </div>
        )}
        {activeTenantSlug && activeTenantSlug !== "medo-tech" ? (
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-bold">
            <Building2 className="w-3.5 h-3.5 text-blue-400" />
            <span>بوابة المنشأة المخصصة</span>
          </div>
        ) : (
          <p className="text-[10px] text-slate-400 font-medium tracking-wide">
            التحقق الآمن عبر Supabase Auth والمنشأة
          </p>
        )}
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs text-center font-bold flex items-center justify-center gap-2 animate-fadeIn">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 block">
            البريد الإلكتروني المسجل في المنشأة
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full pr-10 pl-4 py-2.5 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-sm text-white focus:outline-none focus:border-blue-500 transition font-mono"
              placeholder="user@company.com"
              dir="ltr"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-300 block">
              كلمة المرور
            </label>
            <button
              type="button"
              onClick={() => {
                setAuthMode("forgot");
                setError("");
                setSuccessMsg("");
              }}
              className="text-xs text-blue-400 hover:text-blue-300 font-bold transition-colors cursor-pointer"
            >
              نسيت كلمة المرور؟
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full pr-10 pl-4 py-2.5 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-sm text-white focus:outline-none focus:border-blue-500 transition font-mono"
              placeholder="••••••••"
              dir="ltr"
            />
          </div>
        </div>

        {!linkedBranch && availableBranches.length > 0 && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">الفرع التشغيلي</label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="w-full pr-10 pl-4 py-2.5 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-sm text-white focus:outline-none focus:border-blue-500 transition appearance-none"
              >
                {availableBranches.map((b) => (
                  <option key={b.id} value={b.id} className="bg-[#0A192F]">
                    {b.nameAr} ({b.city})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              defaultChecked
              className="rounded border-[#1E3A5F] bg-[#0A192F] text-blue-600 focus:ring-0"
            />
            <span>تذكر الجلسة</span>
          </label>
          <span className="text-slate-500 font-mono text-[10px]">SAP FUE Verified</span>
        </div>

        <button
          type="submit"
          disabled={isLoading || isCheckingBranchLink || isBranchLinkInvalid}
          className="w-full py-3 bg-gradient-to-r from-blue-600 to-[#0A6ED1] hover:from-blue-500 hover:to-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-sm border border-blue-400/40"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-white" />
              <span>جاري التحقق الآمن...</span>
            </span>
          ) : (
            <>
              <span>تسجيل الدخول</span>
              <ArrowRight className="w-4 h-4 rotate-180" />
            </>
          )}
        </button>
      </form>
    </div>
  );
};

export default LoginModal;
