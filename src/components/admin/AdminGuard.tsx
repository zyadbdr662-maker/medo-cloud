import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { applyAdminTheme, getStoredAdminTheme } from '../../config/adminTheme';
import { sharedSupabaseClient as supabase } from '../../lib/supabaseClient';
import {
  AdminSessionSnapshot,
  clearOtherAppSessions,
  getAdminSession,
  signOutAdmin,
} from '../../services/adminAuthService';
import { AdminMFAGate } from './AdminMFAGate';

interface AdminGuardProps {
  children: React.ReactNode;
}

const EMPTY_SESSION: AdminSessionSnapshot = {
  authenticated: false,
  userId: null,
  email: null,
  accessToken: null,
  isSuperAdmin: false,
  role: null,
  mfa: {
    aal: 'unknown',
    nextLevel: 'unknown',
    isAal2: false,
    hasVerifiedTotpFactor: false,
    verifiedFactorId: null,
    error: null,
  },
  error: null,
};

export const AdminGuard: React.FC<AdminGuardProps> = ({ children }) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState<AdminSessionSnapshot>(EMPTY_SESSION);

  const verifySession = useCallback(async () => {
    setLoading(true);
    try {
      const next = await getAdminSession();
      setSnapshot(next);
    } catch (err) {
      setSnapshot({
        ...EMPTY_SESSION,
        error: err instanceof Error ? err.message : 'تعذر التحقق من جلسة بوابة المالك.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const styleId = 'medo-admin-scroll-fix';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.textContent = `
        #root { overflow-y: visible !important; height: auto !important; min-height: 100vh; }
        html, body { overflow-y: auto !important; height: auto !important; -webkit-overflow-scrolling: touch; }
      `;
      document.head.appendChild(styleEl);
    }
    document.documentElement.style.touchAction = 'pan-y';
    document.body.style.touchAction = 'pan-y';
    document.body.style.overflow = '';

    // تطبيق ثيم بوابة المالك وعزل جلسات التطبيقات الأخرى فور دخول /admin
    applyAdminTheme(getStoredAdminTheme());
    clearOtherAppSessions();
    void verifySession();

    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setSnapshot(EMPTY_SESSION);
        setLoading(false);
      } else if (event === 'SIGNED_IN' || event === 'MFA_CHALLENGE_VERIFIED' || event === 'USER_UPDATED') {
        void verifySession();
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
      const existing = document.getElementById(styleId);
      if (existing) existing.remove();
      document.documentElement.style.touchAction = '';
      document.body.style.touchAction = '';
      document.body.style.overflow = '';
    };
  }, [verifySession]);

  const handleSignOutAndHome = async () => {
    await signOutAdmin();
    navigate('/', { replace: true });
  };

  if (loading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen w-full flex flex-col items-center justify-center gap-3 p-6"
        style={{
          backgroundColor: 'var(--admin-bg, #0A192F)',
          color: 'var(--admin-text, #F8FAFC)',
          fontFamily: "'Cairo', 'Tajawal', sans-serif",
        }}
      >
        <RefreshCw
          className="h-8 w-8 animate-spin"
          style={{ color: 'var(--admin-gold, #C9A227)' }}
        />
        <p className="text-sm font-bold">جارٍ التحقق من صلاحيات SUPER_ADMIN ومستوى MFA...</p>
      </div>
    );
  }

  // 1) غير مسجّل الدخول → بوابة الدخول
  if (!snapshot.authenticated) {
    return (
      <AdminMFAGate
        sessionSnapshot={snapshot}
        onVerified={verifySession}
        onSessionRefresh={verifySession}
      />
    );
  }

  // 2) مسجّل الدخول لكن ليس SUPER_ADMIN → رفض صريح
  if (!snapshot.isSuperAdmin) {
    return (
      <div
        dir="rtl"
        className="min-h-screen w-full flex items-center justify-center p-6"
        style={{
          backgroundColor: 'var(--admin-bg, #0A192F)',
          color: 'var(--admin-text, #F8FAFC)',
          fontFamily: "'Cairo', 'Tajawal', sans-serif",
        }}
      >
        <div
          className="w-full max-w-md rounded-2xl border p-8 text-center space-y-5 shadow-2xl"
          style={{
            backgroundColor: 'var(--admin-surface, #112240)',
            borderColor: 'rgba(239, 68, 68, 0.45)',
          }}
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/15 text-red-400">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-red-300">غير مصرح بالدخول (403)</h1>
            <p className="text-sm" style={{ color: 'var(--admin-muted, #94A3B8)' }}>
              {snapshot.error || 'هذا الحساب لا يملك صلاحية SUPER_ADMIN للوصول إلى بوابة المالك.'}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => navigate('/', { replace: true })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--admin-gold, #C9A227)',
                color: '#0A192F',
              }}
            >
              <Home className="h-4 w-4" />
              <span>العودة للرئيسية</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOutAndHome()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold cursor-pointer"
              style={{
                backgroundColor: 'var(--admin-secondary, #172A45)',
                borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
                color: 'var(--admin-text, #F8FAFC)',
              }}
            >
              <LogOut className="h-4 w-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3) SUPER_ADMIN لكن لم يجتز aal2 → بوابة MFA الإلزامية (صفر محتوى قبل التحقق)
  if (!snapshot.mfa.isAal2) {
    return (
      <AdminMFAGate
        sessionSnapshot={snapshot}
        onVerified={verifySession}
        onSessionRefresh={verifySession}
      />
    );
  }

  return <>{children}</>;
};

export default AdminGuard;
