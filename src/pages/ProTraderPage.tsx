import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ProTraderSuiteShell } from '../components/pro-trader/ProTraderSuiteShell';
import { SuiteEntryGate } from '../components/SuiteEntryGate';
import {
  APP_REGISTRY,
  clearGeneralSessionKeys,
  getSessionKeys,
} from '../config/appRegistry';
import {
  clearIsolatedSuiteSession,
  verifySuiteAccessAndApproval,
} from '../services/suiteSignupService';

const APP_DEF = APP_REGISTRY.pro_trader;
const SESSION_KEYS = getSessionKeys(APP_DEF.key);

export default function ProTraderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const urlToken = (searchParams.get('token') || searchParams.get('access_token') || '').trim();
  const urlTenant = (searchParams.get('tenant') || searchParams.get('client') || '')
    .trim()
    .toLowerCase();
  const urlBranch = (searchParams.get('branch') || '').trim();

  const resolveInitialSlug = (): string => {
    if (urlTenant) return urlTenant;
    if (typeof window === 'undefined') return '';
    try {
      const stored = (
        localStorage.getItem(SESSION_KEYS.tenant) ||
        sessionStorage.getItem(SESSION_KEYS.tenant) ||
        ''
      )
        .trim()
        .toLowerCase();
      return stored && stored !== 'medo-tech' ? stored : '';
    } catch {
      return '';
    }
  };

  const [tenantSlug, setTenantSlug] = useState<string>(resolveInitialSlug);
  const [accessChecking, setAccessChecking] = useState<boolean>(false);
  const [accessError, setAccessError] = useState<string | null>(null);

  useEffect(() => {
    if (!urlTenant && !urlBranch) return;
    if (urlTenant && urlToken) {
      // Do not persist URL tenant until token/entity verification passes
      setTenantSlug(urlTenant);
      return;
    }
    try {
      if (urlTenant) {
        clearGeneralSessionKeys();
        localStorage.setItem(SESSION_KEYS.tenant, urlTenant);
        sessionStorage.setItem(SESSION_KEYS.tenant, urlTenant);
        localStorage.setItem(SESSION_KEYS.auth, '1');
        sessionStorage.setItem(SESSION_KEYS.auth, '1');
        setTenantSlug(urlTenant);
      }
      if (urlBranch) {
        localStorage.setItem(SESSION_KEYS.branch, urlBranch);
        sessionStorage.setItem(SESSION_KEYS.branch, urlBranch);
      }
    } catch {
      // ignore storage errors
    }
  }, [urlTenant, urlBranch, urlToken]);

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
        setAccessError(res.reason || 'هذه المنشأة غير مشتركة في هذا التطبيق');
      } else {
        try {
          clearGeneralSessionKeys();
          localStorage.setItem(SESSION_KEYS.tenant, tenantSlug);
          sessionStorage.setItem(SESSION_KEYS.tenant, tenantSlug);
          localStorage.setItem(SESSION_KEYS.auth, '1');
          sessionStorage.setItem(SESSION_KEYS.auth, '1');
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

  useEffect(() => {
    const handleCleared = () => {
      setTenantSlug('');
      setAccessError(null);
    };
    window.addEventListener(SESSION_KEYS.sessionClearedEvent, handleCleared);
    return () => {
      window.removeEventListener(SESSION_KEYS.sessionClearedEvent, handleCleared);
    };
  }, []);

  if (!tenantSlug) {
    return (
      <SuiteEntryGate
        suiteType={APP_DEF.entityType}
        onAuthenticated={(slug) => {
          const clean = slug.trim().toLowerCase();
          clearGeneralSessionKeys();
          setTenantSlug(clean);
          try {
            localStorage.setItem(SESSION_KEYS.tenant, clean);
            sessionStorage.setItem(SESSION_KEYS.tenant, clean);
            localStorage.setItem(SESSION_KEYS.auth, '1');
            sessionStorage.setItem(SESSION_KEYS.auth, '1');
          } catch {
            // ignore storage errors
          }
        }}
      />
    );
  }

  if (accessChecking) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0A192F] flex items-center justify-center p-6 text-white font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-[#C9A227]/35 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl space-y-3">
          <div className="inline-block w-10 h-10 border-4 border-[#C9A227]/30 border-t-[#C9A227] rounded-full animate-spin" />
          <p className="text-sm font-bold text-[#C9A227]">
            جاري التحقق من اعتماد واشتراك {APP_DEF.labelAr}...
          </p>
        </div>
      </div>
    );
  }

  if (accessError) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0A192F] flex items-center justify-center p-6 text-white font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border-2 border-[#C9A227]/45 rounded-2xl p-8 max-w-md w-full text-center shadow-2xl space-y-5">
          <div className="text-5xl" aria-hidden="true">🔒</div>
          <h2 className="text-xl font-black text-[#C9A227]">
            تعذر فتح {APP_DEF.labelAr}
          </h2>
          <p className="text-sm text-slate-200 leading-relaxed">{accessError}</p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate('/marketing')}
              className="w-full min-h-[46px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-5 py-2.5 cursor-pointer"
            >
              العودة للموقع التسويقي
            </button>
            <button
              type="button"
              onClick={() => clearIsolatedSuiteSession(APP_DEF.entityType)}
              className="w-full min-h-[46px] bg-[#0A192F] border border-[#C9A227]/50 hover:border-[#C9A227] text-[#C9A227] font-bold text-sm rounded-xl px-5 py-2.5 cursor-pointer"
            >
              تسجيل الدخول بحساب آخر
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <ProTraderSuiteShell tenantSlug={tenantSlug} />;
}
