import { sharedSupabaseClient as supabase } from '../lib/supabaseClient';
import {
  SPECIALIZED_APP_LIST,
  clearGeneralSessionKeys,
  getSessionKeys,
} from '../config/appRegistry';

export interface AdminAccessResult {
  allowed: boolean;
  isSuperAdmin: boolean;
  userId: string | null;
  email: string | null;
  role: string | null;
  error: string | null;
}

export interface AdminMFAStatus {
  aal: 'aal1' | 'aal2' | 'unknown';
  nextLevel: 'aal1' | 'aal2' | 'unknown';
  isAal2: boolean;
  hasVerifiedTotpFactor: boolean;
  verifiedFactorId: string | null;
  error: string | null;
}

export interface AdminSessionSnapshot {
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  accessToken: string | null;
  isSuperAdmin: boolean;
  role: string | null;
  mfa: AdminMFAStatus;
  error: string | null;
}

/**
 * قناع آمن لعرض الرموز السرية داخل الواجهة (أول 8 أحرف فقط).
 */
export function maskAccessToken(token?: string | null): string {
  const clean = String(token || '').trim();
  if (!clean) return '—';
  if (clean.length <= 8) return `${clean.slice(0, 4)}••••`;
  return `${clean.slice(0, 8)}••••••••`;
}

/**
 * فكّ حمولة JWT لقراءة مستوى المصادقة (aal) للتحقق الفوري، مع الاعتماد على خادم Supabase كمصدر نهائي.
 */
function decodeJwtAal(accessToken?: string | null): 'aal1' | 'aal2' | 'unknown' {
  if (!accessToken || typeof accessToken !== 'string') return 'unknown';
  try {
    const parts = accessToken.split('.');
    if (parts.length < 2) return 'unknown';
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const json = atob(padded);
    const payload = JSON.parse(json) as { aal?: unknown };
    if (payload.aal === 'aal2') return 'aal2';
    if (payload.aal === 'aal1') return 'aal1';
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/**
 * مسح مفاتيح جلسات التطبيقات المستقلة والنظام العام عند دخول أو خروج بوابة المالك لمنع أي تداخل.
 */
export function clearOtherAppSessions(): void {
  if (typeof window === 'undefined') return;
  try {
    clearGeneralSessionKeys();

    SPECIALIZED_APP_LIST.forEach((app) => {
      const keys = getSessionKeys(app.key);
      const prefixes = [app.sessionPrefix, `${app.key}_`].filter(Boolean);

      [keys.tenant, keys.branch, keys.auth].forEach((k) => {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      });

      const localKeysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && prefixes.some((p) => key.startsWith(p))) {
          localKeysToRemove.push(key);
        }
      }
      localKeysToRemove.forEach((k) => localStorage.removeItem(k));

      const sessionKeysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i += 1) {
        const key = sessionStorage.key(i);
        if (key && prefixes.some((p) => key.startsWith(p))) {
          sessionKeysToRemove.push(key);
        }
      }
      sessionKeysToRemove.forEach((k) => sessionStorage.removeItem(k));

      window.dispatchEvent(new Event(keys.sessionClearedEvent));
    });
  } catch {
    // ignore storage errors in restricted browser environments
  }
}

/**
 * التحقق من صلاحية SUPER_ADMIN مباشرةً عبر Supabase Auth + جدول admin_users (دون الاعتماد على localStorage أو sessionStorage).
 */
export async function checkAdminAccess(): Promise<AdminAccessResult> {
  try {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError) {
      return {
        allowed: false,
        isSuperAdmin: false,
        userId: null,
        email: null,
        role: null,
        error: `تعذر التحقق من جلسة المستخدم: ${userError.message}`,
      };
    }

    const user = userData?.user;
    if (!user) {
      return {
        allowed: false,
        isSuperAdmin: false,
        userId: null,
        email: null,
        role: null,
        error: null,
      };
    }

    const { data: adminRow, error: adminError } = await supabase
      .from('admin_users')
      .select('user_id, email, role, is_active')
      .eq('user_id', user.id)
      .maybeSingle();

    if (adminError) {
      return {
        allowed: false,
        isSuperAdmin: false,
        userId: user.id,
        email: user.email || null,
        role: null,
        error: `تعذر قراءة صلاحيات المدير من قاعدة البيانات (admin_users): ${adminError.message}`,
      };
    }

    if (!adminRow || !adminRow.is_active || adminRow.role !== 'SUPER_ADMIN') {
      return {
        allowed: false,
        isSuperAdmin: false,
        userId: user.id,
        email: user.email || null,
        role: adminRow?.role || null,
        error: 'هذا الحساب غير مخوّل بصلاحية SUPER_ADMIN للوصول إلى بوابة المالك.',
      };
    }

    return {
      allowed: true,
      isSuperAdmin: true,
      userId: user.id,
      email: user.email || adminRow.email || null,
      role: adminRow.role,
      error: null,
    };
  } catch (err) {
    return {
      allowed: false,
      isSuperAdmin: false,
      userId: null,
      email: null,
      role: null,
      error: err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء التحقق من الصلاحيات.',
    };
  }
}

/**
 * التحقق الإلزامي من تفعيل واجتياز التحقق بخطوتين (MFA / TOTP) بمستوى aal2.
 */
export async function requireMFA(): Promise<AdminMFAStatus> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const jwtAal = decodeJwtAal(sessionData?.session?.access_token);

    const { data: aalData, error: aalError } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

    if (aalError) {
      return {
        aal: jwtAal,
        nextLevel: 'unknown',
        isAal2: false,
        hasVerifiedTotpFactor: false,
        verifiedFactorId: null,
        error: `تعذر التحقق من مستوى المصادقة الثنائية (MFA): ${aalError.message}`,
      };
    }

    const currentLevel =
      aalData?.currentLevel === 'aal2' || aalData?.currentLevel === 'aal1'
        ? aalData.currentLevel
        : jwtAal;
    const nextLevel =
      aalData?.nextLevel === 'aal2' || aalData?.nextLevel === 'aal1'
        ? aalData.nextLevel
        : 'unknown';

    const { data: factorsData, error: factorsError } = await supabase.auth.mfa.listFactors();
    if (factorsError) {
      return {
        aal: currentLevel,
        nextLevel,
        isAal2: false,
        hasVerifiedTotpFactor: false,
        verifiedFactorId: null,
        error: `تعذر جلب عوامل MFA المسجّلة: ${factorsError.message}`,
      };
    }

    const verifiedTotp = (factorsData?.totp || []).find((f) => f.status === 'verified') || null;
    const isAal2 = currentLevel === 'aal2' && Boolean(verifiedTotp || jwtAal === 'aal2');

    return {
      aal: currentLevel,
      nextLevel,
      isAal2,
      hasVerifiedTotpFactor: Boolean(verifiedTotp),
      verifiedFactorId: verifiedTotp?.id || null,
      error: null,
    };
  } catch (err) {
    return {
      aal: 'unknown',
      nextLevel: 'unknown',
      isAal2: false,
      hasVerifiedTotpFactor: false,
      verifiedFactorId: null,
      error: err instanceof Error ? err.message : 'تعذر فحص حالة MFA.',
    };
  }
}

/**
 * قراءة لقطة كاملة لحالة جلسة المالك (المصادقة + دور SUPER_ADMIN + MFA aal2).
 */
export async function getAdminSession(): Promise<AdminSessionSnapshot> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    return {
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
      error: `تعذر قراءة الجلسة: ${sessionError.message}`,
    };
  }

  const session = sessionData?.session;
  if (!session?.user) {
    return {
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
  }

  const [access, mfa] = await Promise.all([checkAdminAccess(), requireMFA()]);

  return {
    authenticated: true,
    userId: session.user.id,
    email: session.user.email || access.email || null,
    accessToken: session.access_token || null,
    isSuperAdmin: access.isSuperAdmin,
    role: access.role,
    mfa,
    error: access.error || mfa.error || null,
  };
}

/**
 * تسجيل العمليات الحساسة لبوابة المالك في جدول admin_audit_log مع إظهار أي خطأ بوضوح.
 */
export async function logAdminAuditEvent(
  action: string,
  target: string,
  metadata: Record<string, unknown> = {}
): Promise<{ ok: boolean; error: string | null }> {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;

    const { error } = await supabase.from('admin_audit_log').insert([
      {
        actor_user_id: user?.id || null,
        actor_email: user?.email || null,
        action: String(action || '').trim() || 'unknown_action',
        target: String(target || '').trim() || 'admin_portal',
        metadata,
      },
    ]);

    if (error) {
      console.error('Supabase admin_audit_log insert error:', error.message);
      return { ok: false, error: error.message };
    }
    return { ok: true, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'فشل تسجيل الحدث الأمني';
    console.error('logAdminAuditEvent exception:', message);
    return { ok: false, error: message };
  }
}

/**
 * تسجيل خروج المالك وتنظيف جلسات المتصفح دون استخدام reload.
 */
export async function signOutAdmin(): Promise<{ ok: boolean; error: string | null }> {
  try {
    await logAdminAuditEvent('admin_sign_out', 'admin_portal');
    const { error } = await supabase.auth.signOut();
    clearOtherAppSessions();
    try {
      sessionStorage.removeItem('medo_admin_session');
    } catch {
      // ignore storage errors
    }
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true, error: null };
  } catch (err) {
    clearOtherAppSessions();
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر تسجيل الخروج.',
    };
  }
}
