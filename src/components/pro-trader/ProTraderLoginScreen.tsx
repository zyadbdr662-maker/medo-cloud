import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';

export interface ProTraderLoginScreenProps {
  tenantSlug: string;
  branchId?: string;
  onAuthenticated: () => void;
}

function bytesToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value)
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const ProTraderLoginScreen: React.FC<ProTraderLoginScreenProps> = ({
  tenantSlug,
  branchId = '',
  onAuthenticated,
}) => {
  const navigate = useNavigate();
  const cleanSlug = (tenantSlug || '').trim().toLowerCase() || 'default';
  const cleanBranchId = (branchId || '').trim();
  const passStorageKey = `medo_pass_hash_${cleanSlug}`;
  const bioCredKey = `medo_biometric_cred_${cleanSlug}`;
  const bioRawKey = `medo_biometric_raw_${cleanSlug}`;

  const persistProTraderSession = () => {
    if (typeof window === 'undefined') return;
    try {
      if (cleanSlug && cleanSlug !== 'default') {
        localStorage.setItem('pro_trader_activeTenantSlug', cleanSlug);
        sessionStorage.setItem('pro_trader_activeTenantSlug', cleanSlug);
      }
      if (cleanBranchId) {
        localStorage.setItem('pro_trader_activeBranchId', cleanBranchId);
        sessionStorage.setItem('pro_trader_activeBranchId', cleanBranchId);
      }
      localStorage.setItem('pro_trader_authenticated', '1');
      sessionStorage.setItem('pro_trader_authenticated', '1');
    } catch {
      // ignore storage errors
    }
  };

  const completeAuth = () => {
    persistProTraderSession();
    onAuthenticated();
    navigate('/pro-trader');
  };

  const [hasPassword, setHasPassword] = useState<boolean>(false);
  const [hasBiometric, setHasBiometric] = useState<boolean>(false);
  const [step, setStep] = useState<'auth' | 'enroll_bio'>('auth');

  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [showConfirm, setShowConfirm] = useState<boolean>(false);

  const [busy, setBusy] = useState<'password' | 'bio_login' | 'bio_register' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      setHasPassword(Boolean(localStorage.getItem(passStorageKey)));
      setHasBiometric(Boolean(localStorage.getItem(bioCredKey)));
    } catch {
      setHasPassword(false);
      setHasBiometric(false);
    }
  }, [passStorageKey, bioCredKey]);

  const isWebAuthnSupported = () =>
    typeof window !== 'undefined' &&
    Boolean(window.PublicKeyCredential) &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get);

  const handleCreatePassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (password.trim().length < 4) {
      setErrorMsg('كلمة المرور يجب أن لا تقل عن 4 أحرف أو أرقام');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين');
      return;
    }

    setBusy('password');
    try {
      const hashHex = await sha256Hex(password + cleanSlug);
      localStorage.setItem(passStorageKey, hashHex);
      persistProTraderSession();
      setHasPassword(true);
      setPassword('');
      setConfirmPassword('');
      if (isWebAuthnSupported() && !hasBiometric) {
        setStep('enroll_bio');
        setInfoMsg('✅ تم إنشاء كلمة المرور بنجاح — يمكنك الآن تسجيل البصمة');
      } else {
        completeAuth();
      }
    } catch (err: any) {
      setErrorMsg(`تعذر حفظ كلمة المرور: ${err?.message || 'خطأ غير متوقع'}`);
    } finally {
      setBusy(null);
    }
  };

  const handleVerifyPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!password) {
      setErrorMsg('يرجى إدخال كلمة المرور');
      return;
    }

    setBusy('password');
    try {
      const savedHash = localStorage.getItem(passStorageKey);
      const inputHash = await sha256Hex(password + cleanSlug);
      if (savedHash && inputHash === savedHash) {
        persistProTraderSession();
        setPassword('');
        if (isWebAuthnSupported() && !hasBiometric) {
          setStep('enroll_bio');
          setInfoMsg('✅ تم التحقق من كلمة المرور — هل ترغب بتفعيل البصمة؟');
        } else {
          completeAuth();
        }
      } else {
        setErrorMsg('كلمة المرور غير صحيحة');
      }
    } catch (err: any) {
      setErrorMsg(`فشل التحقق: ${err?.message || 'خطأ غير متوقع'}`);
    } finally {
      setBusy(null);
    }
  };

  const handleRegisterBiometric = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!isWebAuthnSupported()) {
      setErrorMsg('المتصفح لا يدعم البصمة (WebAuthn)');
      return;
    }

    setBusy('bio_register');
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const credential = (await navigator.credentials.create({
        publicKey: {
          rp: {
            name: 'MeDo Cloud',
            id: window.location.hostname,
          },
          user: {
            id: new TextEncoder().encode(cleanSlug),
            name: cleanSlug,
            displayName: cleanSlug,
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          challenge,
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 60000,
        },
      })) as PublicKeyCredential | null;

      if (!credential) {
        setErrorMsg('تعذر تسجيل البصمة');
        return;
      }

      const rawB64 = bytesToBase64Url(credential.rawId);
      localStorage.setItem(bioCredKey, credential.id);
      localStorage.setItem(bioRawKey, rawB64);
      setHasBiometric(true);
      completeAuth();
    } catch (err: any) {
      setErrorMsg(`فشل تسجيل البصمة: ${err?.message || 'تم الإلغاء'}`);
    } finally {
      setBusy(null);
    }
  };

  const handleLoginWithBiometric = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!isWebAuthnSupported()) {
      setErrorMsg('المتصفح لا يدعم البصمة (WebAuthn)');
      return;
    }

    const savedId = localStorage.getItem(bioCredKey);
    const savedRaw = localStorage.getItem(bioRawKey);
    if (!savedId && !savedRaw) {
      setErrorMsg('يرجى تسجيل البصمة أولاً');
      return;
    }

    setBusy('bio_login');
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const rawBytes = savedRaw
        ? base64UrlToBytes(savedRaw)
        : base64UrlToBytes(savedId || '');

      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              id: rawBytes.buffer.slice(
                rawBytes.byteOffset,
                rawBytes.byteOffset + rawBytes.byteLength
              ) as ArrayBuffer,
              type: 'public-key',
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });

      if (!assertion) {
        setErrorMsg('فشل التحقق بالبصمة');
        return;
      }

      completeAuth();
    } catch (err: any) {
      setErrorMsg(`فشل التحقق بالبصمة: ${err?.message || 'تعذرت المطابقة'}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full bg-[#0A192F] text-white flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif] relative z-10"
      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'auto' }}
    >
      <div className="w-full max-w-md bg-[#112240] border-2 border-[#C9A227]/45 rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5">
        {/* Golden Logo & Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto w-20 h-20 rounded-2xl bg-[#0A192F] border-2 border-[#C9A227] flex items-center justify-center text-4xl shadow-inner">
            🏪
          </div>
          <p className="text-xs font-bold text-[#C9A227] tracking-wide">
            MeDo Cloud • البوابة المعزولة
          </p>
          <h1 className="text-2xl font-bold text-white">
            {PRO_TRADER_CONFIG.packageNameAr}
          </h1>
          {tenantSlug && (
            <p className="text-xs text-slate-300 font-mono" dir="ltr">
              {cleanSlug}
            </p>
          )}
        </div>

        {/* Status Messages */}
        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444] text-[#EF4444] text-xs font-bold text-center"
          >
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div
            role="status"
            className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-400/50 text-emerald-200 text-xs font-bold text-center"
          >
            {infoMsg}
          </div>
        )}

        {/* Step 2: Optional Biometric Enrollment after password */}
        {step === 'enroll_bio' ? (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleRegisterBiometric()}
              className="w-full min-h-[48px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold rounded-xl px-4 py-3 text-sm transition-colors cursor-pointer disabled:opacity-55"
            >
              {busy === 'bio_register' ? 'جاري تسجيل البصمة...' : '🔐 تسجيل البصمة'}
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => completeAuth()}
              className="w-full min-h-[48px] bg-[#0A192F] border border-[#C9A227]/50 hover:bg-[#C9A227]/10 text-[#C9A227] font-bold rounded-xl px-4 py-3 text-sm transition-colors cursor-pointer"
            >
              متابعة الدخول للنظام ←
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Biometric Login Button (only if registered) */}
            {hasPassword && hasBiometric && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleLoginWithBiometric()}
                className="w-full min-h-[48px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold rounded-xl px-4 py-3 text-sm transition-colors cursor-pointer shadow-lg disabled:opacity-55"
              >
                {busy === 'bio_login' ? 'جاري التحقق بالبصمة...' : '🔐 الدخول بالبصمة'}
              </button>
            )}

            {/* Password Form: First-time Setup OR Verification */}
            <div className="space-y-3 pt-1">
              <p className="text-xs font-bold text-[#C9A227]">
                {hasPassword ? 'الدخول بكلمة المرور' : 'إنشاء كلمة مرور للدخول الأول'}
              </p>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (hasPassword) void handleVerifyPassword();
                      else void handleCreatePassword();
                    }
                  }}
                  placeholder={hasPassword ? 'أدخل كلمة المرور' : 'كلمة المرور الجديدة (4 أحرف على الأقل)'}
                  autoComplete={hasPassword ? 'current-password' : 'new-password'}
                  className="w-full min-h-[48px] bg-[#0A192F] border border-[#C9A227]/40 focus:border-[#C9A227] rounded-xl pr-4 pl-12 text-sm text-white placeholder-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 w-10 h-10 min-h-[40px] flex items-center justify-center text-lg text-[#C9A227] cursor-pointer"
                >
                  {showPassword ? '🙈' : '👁️'}
                </button>
              </div>

              {!hasPassword && (
                <div className="relative">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void handleCreatePassword();
                    }}
                    placeholder="تأكيد كلمة المرور"
                    autoComplete="new-password"
                    className="w-full min-h-[48px] bg-[#0A192F] border border-[#C9A227]/40 focus:border-[#C9A227] rounded-xl pr-4 pl-12 text-sm text-white placeholder-slate-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={showConfirm ? 'إخفاء التأكيد' : 'إظهار التأكيد'}
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 w-10 h-10 min-h-[40px] flex items-center justify-center text-lg text-[#C9A227] cursor-pointer"
                  >
                    {showConfirm ? '🙈' : '👁️'}
                  </button>
                </div>
              )}

              <button
                type="button"
                disabled={busy !== null}
                onClick={() => {
                  if (hasPassword) void handleVerifyPassword();
                  else void handleCreatePassword();
                }}
                className={`w-full min-h-[48px] font-bold rounded-xl px-4 py-3 text-sm transition-colors cursor-pointer disabled:opacity-55 ${
                  hasPassword && hasBiometric
                    ? 'bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/10'
                    : 'bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F]'
                }`}
              >
                {busy === 'password'
                  ? 'جاري التحقق...'
                  : hasPassword
                  ? 'دخول'
                  : 'إنشاء كلمة المرور والمتابعة'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProTraderLoginScreen;
