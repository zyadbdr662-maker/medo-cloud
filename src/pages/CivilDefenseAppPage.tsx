import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { CivilAlertPage } from "../components/civil/CivilAlertPage";
import { SuiteEntryGate } from "../components/SuiteEntryGate";
import { PWAInstallButton } from "../components/PWAInstallButton";
import { PlanProvider } from "../context/PlanContext";
import {
  clearIsolatedSuiteSession,
  verifySuiteAccessAndApproval,
} from "../services/suiteSignupService";
import {
  APP_REGISTRY,
  clearGeneralSessionKeys,
  getSessionKeys,
} from "../config/appRegistry";

const APP_DEF = APP_REGISTRY.civil_defense;
const SESSION_KEYS = getSessionKeys(APP_DEF.key);

export const CivilDefenseAppPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlToken = (searchParams.get("token") || searchParams.get("access_token") || "").trim();

  const resolveInitialSlug = (): string => {
    const urlTenant = (searchParams.get("tenant") || searchParams.get("client") || "")
      .trim()
      .toLowerCase();
    if (urlTenant) return urlTenant;
    try {
      const stored = (
        localStorage.getItem(SESSION_KEYS.tenant) ||
        sessionStorage.getItem(SESSION_KEYS.tenant) ||
        ""
      )
        .trim()
        .toLowerCase();
      if (stored && stored !== "medo-tech") {
        return stored;
      }
    } catch {
      // ignore storage errors
    }
    return "";
  };

  const [tenantSlug, setTenantSlug] = useState<string>(resolveInitialSlug);
  const [accessChecking, setAccessChecking] = useState<boolean>(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const urlBranch = (searchParams.get("branch") || "").trim();
  const branchId =
    urlBranch ||
    (typeof window !== "undefined"
      ? (() => {
          try {
            return (
              localStorage.getItem(SESSION_KEYS.branch) ||
              sessionStorage.getItem(SESSION_KEYS.branch) ||
              ""
            );
          } catch {
            return "";
          }
        })()
      : "");

  // Save URL tenant/branch strictly into civil_defense_* keys without touching general activeTenantSlug
  useEffect(() => {
    const urlTenant = (searchParams.get("tenant") || searchParams.get("client") || "")
      .trim()
      .toLowerCase();
    if (urlTenant && urlToken) {
      setTenantSlug(urlTenant);
      return;
    }
    try {
      if (urlTenant) {
        clearGeneralSessionKeys();
        localStorage.setItem(SESSION_KEYS.tenant, urlTenant);
        sessionStorage.setItem(SESSION_KEYS.tenant, urlTenant);
        localStorage.setItem(SESSION_KEYS.auth, "1");
        sessionStorage.setItem(SESSION_KEYS.auth, "1");
        setTenantSlug(urlTenant);
      }
      if (urlBranch) {
        localStorage.setItem(SESSION_KEYS.branch, urlBranch);
        sessionStorage.setItem(SESSION_KEYS.branch, urlBranch);
      }
    } catch {
      // ignore storage errors
    }
  }, [searchParams, urlBranch, urlToken]);

  // Verify mandatory owner approval + civil_defense entity/plan/token match
  useEffect(() => {
    if (!tenantSlug) {
      setAccessError(null);
      setAccessChecking(false);
      return;
    }
    let mounted = true;
    const verify = async () => {
      setAccessChecking(true);
      setAccessError(null);
      const res = await verifySuiteAccessAndApproval(
        APP_DEF.entityType,
        tenantSlug,
        urlToken || null
      );
      if (!mounted) return;
      if (!res.allowed) {
        setAccessError(res.reason || "هذه المنشأة غير مشتركة في هذا التطبيق");
      } else {
        try {
          clearGeneralSessionKeys();
          localStorage.setItem(SESSION_KEYS.tenant, tenantSlug);
          sessionStorage.setItem(SESSION_KEYS.tenant, tenantSlug);
          localStorage.setItem(SESSION_KEYS.auth, "1");
          sessionStorage.setItem(SESSION_KEYS.auth, "1");
          if (urlBranch) {
            localStorage.setItem(SESSION_KEYS.branch, urlBranch);
            sessionStorage.setItem(SESSION_KEYS.branch, urlBranch);
          }
        } catch {
          // ignore storage errors
        }
      }
      setAccessChecking(false);
    };
    void verify();
    return () => {
      mounted = false;
    };
  }, [tenantSlug, urlToken, urlBranch]);

  // Listen for isolated civil_defense logout / show-login event with cleanup
  useEffect(() => {
    const handleCleared = () => {
      setTenantSlug("");
      setAccessError(null);
    };
    window.addEventListener(SESSION_KEYS.sessionClearedEvent, handleCleared);
    return () => {
      window.removeEventListener(SESSION_KEYS.sessionClearedEvent, handleCleared);
    };
  }, []);

  // Switch document manifest dynamically to APP_DEF.manifest while active
  useEffect(() => {
    if (typeof document === "undefined") return;
    let link = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    const prevHref = link?.getAttribute("href") || "/manifest.json";
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    link.setAttribute("href", APP_DEF.manifest);
    return () => {
      if (link) link.setAttribute("href", prevHref);
    };
  }, []);

  const handleShowLogin = () => {
    try {
      localStorage.removeItem(SESSION_KEYS.auth);
      sessionStorage.removeItem(SESSION_KEYS.auth);
    } catch {
      // ignore storage errors
    }
    setTenantSlug("");
  };

  if (!tenantSlug) {
    return (
      <div className="min-h-screen bg-[#0A192F]" dir="rtl">
        <div className="max-w-3xl mx-auto px-4 pt-4 flex justify-center">
          <PWAInstallButton variant="banner" />
        </div>
        <SuiteEntryGate
          suiteType="civil_defense"
          onAuthenticated={(slug) => {
            const clean = slug.trim().toLowerCase();
            clearGeneralSessionKeys();
            setTenantSlug(clean);
            try {
              localStorage.setItem(SESSION_KEYS.tenant, clean);
              sessionStorage.setItem(SESSION_KEYS.tenant, clean);
              localStorage.setItem(SESSION_KEYS.auth, "1");
              sessionStorage.setItem(SESSION_KEYS.auth, "1");
            } catch {
              // ignore storage errors
            }
          }}
        />
      </div>
    );
  }

  if (accessChecking) {
    return (
      <div className="min-h-screen bg-[#0A192F] flex items-center justify-center p-6 text-white" dir="rtl">
        <div className="bg-[#112240] border border-[#C9A227]/35 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl space-y-3">
          <div className="inline-block w-10 h-10 border-4 border-[#C9A227]/30 border-t-[#C9A227] rounded-full animate-spin" />
          <p className="text-sm font-bold text-[#C9A227]">جاري التحقق من اعتماد واشتراك الإنذار المدني...</p>
        </div>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="min-h-screen bg-[#0A192F] flex items-center justify-center p-6 text-white font-['Cairo','Tajawal',sans-serif]" dir="rtl">
        <div className="bg-[#112240] border-2 border-[#C9A227]/45 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl space-y-5">
          <div className="text-5xl" aria-hidden="true">🔒</div>
          <h2 className="text-xl font-black text-[#C9A227]">تعذر فتح تطبيق الإنذار المدني</h2>
          <p className="text-sm text-slate-200 leading-relaxed">{accessError}</p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate("/marketing")}
              className="w-full min-h-[46px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-5 py-2.5 cursor-pointer"
            >
              العودة للموقع التسويقي
            </button>
            <button
              type="button"
              onClick={() => clearIsolatedSuiteSession("civil_defense")}
              className="w-full min-h-[46px] bg-[#0A192F] border border-[#C9A227]/50 hover:border-[#C9A227] text-[#C9A227] font-bold text-sm rounded-xl px-5 py-2.5 cursor-pointer"
            >
              تسجيل الدخول بحساب آخر
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PlanProvider
      defaultCompanyName="الإنذار المدني"
      tenantSlug={tenantSlug}
      branchId={branchId || undefined}
    >
      <CivilAlertPage
        tenantSlug={tenantSlug}
        branchId={branchId}
        onShowLogin={handleShowLogin}
      />
    </PlanProvider>
  );
};

export default CivilDefenseAppPage;
