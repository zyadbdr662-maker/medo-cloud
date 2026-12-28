import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { sharedSupabaseClient as supabase } from '../../lib/supabaseClient';
import {
  AdminSessionSnapshot,
  logAdminAuditEvent,
  signOutAdmin,
} from '../../services/adminAuthService';
import { AdminThemeSwitcher } from './AdminThemeSwitcher';

interface AdminMFAGateProps {
  sessionSnapshot: AdminSessionSnapshot;
  onVerified: () => Promise<void> | void;
  onSessionRefresh: () => Promise<void> | void;
}

interface EnrollmentState {
  factorId: string;
  qrCodeDataUrl: string;
  secret: string;
}

const MFA_ENROLLMENT_KEY = 'medo_mfa_enrollment';

function normalizeQrSrc(qrCode?: string | null): string {
  const raw = String(qrCode || '').trim();
  if (!raw) return '';
  if (raw.startsWith('data:image/')) return raw;
  if (raw.startsWith('<svg')) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
  }
  return '';
}

export const AdminMFAGate: React.FC<AdminMFAGateProps> = ({
  sessionSnapshot,
  onVerified,
  onSessionRefresh,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [enrollment, setEnrollment] = useState<EnrollmentState | null>(() => {
    try {
      const saved = sessionStorage.getItem(MFA_ENROLLMENT_KEY);
      return saved ? (JSON.parse(saved) as EnrollmentState) : null;
    } catch {
      return null;
    }
  });
  const [submitting, setSubmitting] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(sessionSnapshot.error || null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  useEffect(() => {
    if (sessionSnapshot.error) {
      setErrorMsg(sessionSnapshot.error);
    }
  }, [sessionSnapshot.error]);

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        setErrorMsg(`فشل تسجيل الدخول: ${error.message}`);
        return;
      }

      setPassword('');
      await onSessionRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الدخول.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEnrollMFA = useCallback(async () => {
    if (enrolling) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setEnrolling(true);

    try {
      const { data: existingFactors } = await supabase.auth.mfa.listFactors();
      const unverifiedTotp = (existingFactors?.totp || []).filter((f) => f.status !== 'verified');
      for (const factor of unverifiedTotp) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }

      const uniqueSuffix = `${new Date().toISOString().slice(0, 16)}-${Math.random().toString(36).slice(2, 6)}`;
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `MeDo Admin (${uniqueSuffix})`,
      });

      if (error || !data) {
        setErrorMsg(`تعذر بدء إعداد التحقق بخطوتين (MFA): ${error?.message || 'بيانات غير مكتملة'}`);
        return;
      }

      const nextEnrollment: EnrollmentState = {
        factorId: data.id,
        qrCodeDataUrl: normalizeQrSrc(data.totp?.qr_code),
        secret: String(data.totp?.secret || ''),
      };
      setEnrollment(nextEnrollment);
      try {
        sessionStorage.setItem(MFA_ENROLLMENT_KEY, JSON.stringify(nextEnrollment));
      } catch {
        // ignore storage errors
      }
      setOtpCode('');
      setInfoMsg('امسح رمز QR بتطبيق المصادقة (Google Authenticator أو Authy)، ثم أدخل الرمز المكوّن من 6 أرقام.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'فشل إعداد MFA.');
    } finally {
      setEnrolling(false);
    }
  }, [enrolling]);

  const handleVerifyMFA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanCode = otpCode.replace(/\D/g, '').trim();
    if (cleanCode.length !== 6) {
      setErrorMsg('أدخل رمز التحقق المكوّن من 6 أرقام فقط.');
      return;
    }

    const factorId = enrollment?.factorId || sessionSnapshot.mfa.verifiedFactorId;
    if (!factorId) {
      setErrorMsg('لا يوجد عامل MFA جاهز للتحقق. اضغط على «إعداد MFA» أولاً.');
      return;
    }

    setSubmitting(true);
    try {
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId,
      });
      if (challengeError || !challengeData?.id) {
        setErrorMsg(`تعذر إنشاء تحدي التحقق: ${challengeError?.message || 'غير معروف'}`);
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: cleanCode,
      });

      if (verifyError) {
        setErrorMsg(`رمز التحقق غير صحيح أو منتهي الصلاحية: ${verifyError.message}`);
        return;
      }

      await supabase.auth.refreshSession();
      await logAdminAuditEvent('admin_mfa_verified', 'admin_portal', {
        factor_id: factorId,
        enrolled_now: Boolean(enrollment?.factorId),
      });

      setEnrollment(null);
      try {
        sessionStorage.removeItem(MFA_ENROLLMENT_KEY);
      } catch {
        // ignore storage errors
      }
      setOtpCode('');
      setInfoMsg('تم التحقق بنجاح بمستوى المصادقة الثنائية (aal2).');
      await onVerified();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر التحقق من الرمز.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySecret = async () => {
    if (!enrollment?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      setCopiedSecret(true);
      window.setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setErrorMsg('تعذر نسخ المفتاح السري تلقائياً.');
    }
  };

  const handleSignOut = async () => {
    setErrorMsg(null);
    const result = await signOutAdmin();
    if (!result.ok && result.error) {
      setErrorMsg(`تنبيه أثناء تسجيل الخروج: ${result.error}`);
    }
    setEnrollment(null);
    try {
      sessionStorage.removeItem(MFA_ENROLLMENT_KEY);
    } catch {
      // ignore storage errors
    }
    setOtpCode('');
    await onSessionRefresh();
  };

  const isAuthenticated = sessionSnapshot.authenticated;
  const needsEnrollment =
    isAuthenticated && !sessionSnapshot.mfa.hasVerifiedTotpFactor && !enrollment;

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full overflow-x-hidden overflow-y-auto flex flex-col items-center justify-center p-4 sm:p-6 relative"
      style={{
        backgroundColor: 'var(--admin-bg, #0A192F)',
        color: 'var(--admin-text, #F8FAFC)',
        fontFamily: "'Cairo', 'Tajawal', sans-serif",
        touchAction: 'pan-y',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      <div className="absolute top-4 left-4 z-10">
        <AdminThemeSwitcher compact />
      </div>

      <div
        className="w-full max-w-md rounded-2xl border p-6 sm:p-8 shadow-2xl space-y-6"
        style={{
          backgroundColor: 'var(--admin-surface, #112240)',
          borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
        }}
      >
        <div className="text-center space-y-2.5">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border shadow-lg"
            style={{
              backgroundColor: 'var(--admin-secondary, #172A45)',
              borderColor: 'var(--admin-gold, #C9A227)',
              color: 'var(--admin-gold, #C9A227)',
            }}
          >
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black">
            {isAuthenticated ? 'التحقق الثنائي الإلزامي (MFA)' : 'دخول بوابة المالك (/admin)'}
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--admin-muted, #94A3B8)' }}>
            {isAuthenticated
              ? 'لا يمكن عرض بيانات المنصة قبل اجتياز التحقق بخطوتين بمستوى aal2.'
              : 'مخصّص حصرياً لحسابات SUPER_ADMIN الموثّقة عبر Supabase Auth.'}
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border p-3 text-xs font-semibold"
            style={{
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              borderColor: 'rgba(239, 68, 68, 0.45)',
              color: '#FCA5A5',
            }}
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div
            className="flex items-start gap-2.5 rounded-xl border p-3 text-xs font-semibold"
            style={{
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              borderColor: 'rgba(16, 185, 129, 0.4)',
              color: '#6EE7B7',
            }}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {!isAuthenticated ? (
          <form onSubmit={handlePasswordSignIn} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block text-xs font-bold">
                البريد الإلكتروني
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@company.com"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--admin-bg, #0A192F)',
                  borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
                  color: 'var(--admin-text, #F8FAFC)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-xs font-bold">
                كلمة المرور
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition-colors"
                style={{
                  backgroundColor: 'var(--admin-bg, #0A192F)',
                  borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
                  color: 'var(--admin-text, #F8FAFC)',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-black transition-opacity disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: 'var(--admin-gold, #C9A227)',
                color: '#0A192F',
              }}
            >
              {submitting ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>{submitting ? 'جارٍ التحقق...' : 'تسجيل الدخول والمتابعة إلى MFA'}</span>
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            <div
              className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--admin-bg, #0A192F)',
                borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
              }}
            >
              <span className="truncate font-mono" dir="ltr">
                {sessionSnapshot.email || sessionSnapshot.userId}
              </span>
              <span
                className="shrink-0 font-bold"
                style={{ color: 'var(--admin-warning, #F59E0B)' }}
              >
                {sessionSnapshot.mfa.aal.toUpperCase()}
              </span>
            </div>

            {enrollment && (
              <div
                className="rounded-xl border p-4 space-y-3 text-center"
                style={{
                  backgroundColor: 'var(--admin-bg, #0A192F)',
                  borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
                }}
              >
                {enrollment.qrCodeDataUrl ? (
                  <div className="mx-auto inline-flex rounded-xl bg-white p-2.5">
                    <img
                      src={enrollment.qrCodeDataUrl}
                      alt="رمز QR لإعداد التحقق بخطوتين"
                      className="h-44 w-44 object-contain"
                    />
                  </div>
                ) : (
                  <p className="text-xs" style={{ color: 'var(--admin-muted, #94A3B8)' }}>
                    استخدم المفتاح السري التالي يدوياً في تطبيق المصادقة:
                  </p>
                )}

                {enrollment.secret && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-mono">
                    <span className="truncate" dir="ltr">
                      {enrollment.secret}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopySecret()}
                      className="inline-flex shrink-0 items-center gap-1 font-sans font-bold cursor-pointer"
                      style={{ color: 'var(--admin-gold, #C9A227)' }}
                    >
                      {copiedSecret ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedSecret ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {needsEnrollment && (
              <button
                type="button"
                disabled={enrolling}
                onClick={() => void handleStartEnrollMFA()}
                className="w-full flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--admin-secondary, #172A45)',
                  borderColor: 'var(--admin-gold, #C9A227)',
                  color: 'var(--admin-gold-light, #E5C45B)',
                }}
              >
                {enrolling ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Smartphone className="h-4 w-4" />
                )}
                <span>{enrolling ? 'جارٍ توليد رمز QR...' : 'إعداد MFA'}</span>
              </button>
            )}

            {(sessionSnapshot.mfa.hasVerifiedTotpFactor || enrollment) && (
              <form onSubmit={handleVerifyMFA} className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="admin-totp" className="block text-xs font-bold">
                    رمز التحقق المكوّن من 6 أرقام
                  </label>
                  <input
                    id="admin-totp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    dir="ltr"
                    className="w-full rounded-xl border px-3.5 py-3 text-center font-mono text-xl tracking-[0.45em] tabular-nums outline-none"
                    style={{
                      backgroundColor: 'var(--admin-bg, #0A192F)',
                      borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.25))',
                      color: 'var(--admin-text, #F8FAFC)',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || otpCode.length !== 6}
                  className="w-full flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-black transition-opacity disabled:opacity-60 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--admin-gold, #C9A227)',
                    color: '#0A192F',
                  }}
                >
                  {submitting ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>{submitting ? 'جارٍ التحقق...' : 'تأكيد'}</span>
                </button>
              </form>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--admin-border, rgba(201, 162, 39, 0.2))' }}>
              {!needsEnrollment && (
                <button
                  type="button"
                  disabled={enrolling}
                  onClick={() => void handleStartEnrollMFA()}
                  className="text-xs font-bold underline-offset-4 hover:underline cursor-pointer"
                  style={{ color: 'var(--admin-gold-light, #E5C45B)' }}
                >
                  إعداد MFA جديد
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 text-xs font-bold mr-auto cursor-pointer"
                style={{ color: 'var(--admin-muted, #94A3B8)' }}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminMFAGate;
