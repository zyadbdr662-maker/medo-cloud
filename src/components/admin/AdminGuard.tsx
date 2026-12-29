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

  const [scrollPolicyConflict, setScrollPolicyConflict] = useState<string | null>(null);

  useEffect(() => {
    const styleId = 'medo-admin-scroll-fix';
    const ownerToken = `admin-guard-${Math.random().toString(36).slice(2)}`;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;

    const canonicalCss = `
      html:not([data-admin-modal-locked="1"]) { overflow-y: auto !important; overflow-x: hidden !important; height: auto !important; -webkit-overflow-scrolling: touch; }
      html[data-admin-modal-locked="1"] { overflow-y: hidden !important; overflow-x: hidden !important; }
      body { overflow-x: visible; height: auto !important; min-height: 100vh; }
      body:not([data-admin-modal-locked="1"]) { overflow-y: visible !important; }
      body[data-admin-modal-locked="1"] { overflow: hidden !important; }
      #root { overflow: visible !important; height: auto !important; min-height: 100vh; }
    `;
    const normalizeCss = (raw: string | null | undefined) =>
      String(raw || '').replace(/\s+/g, ' ').trim();

    const prevHtmlTouch = {
      val: htmlEl.style.getPropertyValue('touch-action'),
      prio: htmlEl.style.getPropertyPriority('touch-action'),
    };
    const prevBodyTouch = {
      val: bodyEl.style.getPropertyValue('touch-action'),
      prio: bodyEl.style.getPropertyPriority('touch-action'),
    };
    const prevHtmlLockedAttr = htmlEl.getAttribute('data-admin-modal-locked');
    const prevBodyLockedAttr = bodyEl.getAttribute('data-admin-modal-locked');

    const applyModalLockState = () => {
      const hasOpenModal = document.querySelectorAll('[aria-modal="true"]').length > 0;
      const bodyInlineLocked =
        bodyEl.style.overflow === 'hidden' || bodyEl.style.overflowY === 'hidden';
      const shouldLock = hasOpenModal || bodyInlineLocked;

      if (shouldLock) {
        if (htmlEl.getAttribute('data-admin-modal-locked') !== '1') {
          htmlEl.setAttribute('data-admin-modal-locked', '1');
        }
        if (bodyEl.getAttribute('data-admin-modal-locked') !== '1') {
          bodyEl.setAttribute('data-admin-modal-locked', '1');
        }
      } else {
        if (htmlEl.hasAttribute('data-admin-modal-locked')) {
          htmlEl.removeAttribute('data-admin-modal-locked');
        }
        if (bodyEl.hasAttribute('data-admin-modal-locked')) {
          bodyEl.removeAttribute('data-admin-modal-locked');
        }
      }
    };

    let rafId: number | null = null;
    const scheduleLockSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        applyModalLockState();
      });
    };

    const existingStyle = document.getElementById(styleId) as HTMLStyleElement | null;
    let createdByThisMount = false;
    let policyConflictDetected = false;

    if (!existingStyle) {
      const styleEl = document.createElement('style');
      styleEl.id = styleId;
      styleEl.dataset.owner = ownerToken;
      styleEl.textContent = canonicalCss;
      document.head.appendChild(styleEl);
      createdByThisMount = true;
      setScrollPolicyConflict(null);
    } else {
      const existingOwner = String(existingStyle.dataset.owner || '').trim();
      const matchesPolicy = normalizeCss(existingStyle.textContent) === normalizeCss(canonicalCss);
      const hasKnownOwner = existingOwner.startsWith('admin-guard-');

      if (matchesPolicy && hasKnownOwner) {
        setScrollPolicyConflict(null);
      } else {
        policyConflictDetected = true;
        const msg =
          !matchesPolicy && !hasKnownOwner
            ? `تعارض في #${styleId}: العنصر موجود مسبقاً بمحتوى مختلف وملكية غير معروفة — أُوقفت الخطوة ولم يتم استبداله أو حذفه.`
            : !matchesPolicy
              ? `تعارض في #${styleId}: العنصر موجود مسبقاً بسياسة قديمة مختلفة عن السياسة الجديدة — أُوقفت الخطوة ولم يتم استبداله أو حذفه.`
              : `تعارض في #${styleId}: المحتوى مطابق لكن الملكية (dataset.owner) غير معروفة — أُوقفت الخطوة ولم يتم استبداله أو حذفه.`;
        console.error(msg, { existingOwner: existingOwner || null, matchesPolicy });
        setScrollPolicyConflict(msg);
      }
    }

    let domObserver: MutationObserver | null = null;
    if (!policyConflictDetected) {
      applyModalLockState();
      domObserver = new MutationObserver(scheduleLockSync);
      domObserver.observe(bodyEl, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['aria-modal', 'style'],
      });
      htmlEl.style.setProperty('touch-action', 'pan-y');
      bodyEl.style.setProperty('touch-action', 'pan-y');
    }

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

    const restoreTouch = (el: HTMLElement, prev: { val: string; prio: string }) => {
      if (prev.val) {
        el.style.setProperty('touch-action', prev.val, prev.prio);
      } else {
        el.style.removeProperty('touch-action');
      }
    };

    const restoreAttr = (el: HTMLElement, attr: string, prev: string | null) => {
      if (prev !== null) {
        el.setAttribute(attr, prev);
      } else {
        el.removeAttribute(attr);
      }
    };

    return () => {
      subscription.subscription.unsubscribe();
      if (domObserver) {
        domObserver.disconnect();
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (createdByThisMount) {
        const current = document.getElementById(styleId);
        if (current && current.dataset.owner === ownerToken) {
          current.remove();
        }
      }
      if (!policyConflictDetected) {
        restoreAttr(htmlEl, 'data-admin-modal-locked', prevHtmlLockedAttr);
        restoreAttr(bodyEl, 'data-admin-modal-locked', prevBodyLockedAttr);
        restoreTouch(htmlEl, prevHtmlTouch);
        restoreTouch(bodyEl, prevBodyTouch);
      }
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

  const conflictBanner = scrollPolicyConflict ? (
    <div
      dir="rtl"
      role="alert"
      className="w-full border-b px-4 py-2.5 text-xs font-bold flex items-center gap-2"
      style={{
        backgroundColor: 'rgba(127, 29, 29, 0.92)',
        borderColor: 'rgba(248, 113, 113, 0.5)',
        color: '#FEE2E2',
      }}
    >
      <ShieldAlert className="h-4 w-4 shrink-0 text-red-300" />
      <span>{scrollPolicyConflict}</span>
    </div>
  ) : null;

  // 1) غير مسجّل الدخول → بوابة الدخول
  if (!snapshot.authenticated) {
    return (
      <>
        {conflictBanner}
        <AdminMFAGate
          sessionSnapshot={snapshot}
          onVerified={verifySession}
          onSessionRefresh={verifySession}
        />
      </>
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
      <>
        {conflictBanner}
        <AdminMFAGate
          sessionSnapshot={snapshot}
          onVerified={verifySession}
          onSessionRefresh={verifySession}
        />
      </>
    );
  }

  return (
    <>
      {conflictBanner}
      {children}
    </>
  );
};

export default AdminGuard;
