import React, { useEffect, useRef, useState } from 'react';

export interface BiometricLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  tenantSlug: string;
}

interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

function bytesToBase64Url(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(base64url: string): Uint8Array {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export const BiometricLoginModal: React.FC<BiometricLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  tenantSlug,
}) => {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase() || 'default';
  const storageKey = `medo_biometric_cred_${cleanSlug}`;
  const rawStorageKey = `medo_biometric_raw_${cleanSlug}`;

  const [busy, setBusy] = useState<'register' | 'verify' | null>(null);
  const [hasRegistered, setHasRegistered] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (type: ToastState['type'], message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  };

  useEffect(() => {
    if (isOpen && typeof window !== 'undefined') {
      try {
        setHasRegistered(Boolean(localStorage.getItem(storageKey)));
      } catch {
        setHasRegistered(false);
      }
      setToast(null);
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
        document.body.style.touchAction = '';
      }
    };
  }, [isOpen, storageKey]);

  if (!isOpen) return null;

  const isWebAuthnSupported = () =>
    typeof window !== 'undefined' &&
    Boolean(window.PublicKeyCredential) &&
    Boolean(navigator.credentials?.create) &&
    Boolean(navigator.credentials?.get);

  const handleRegisterBiometric = async () => {
    if (!isWebAuthnSupported()) {
      showToast('error', 'المتصفح لا يدعم البصمة');
      return;
    }
    setBusy('register');
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userIdBytes = new TextEncoder().encode(cleanSlug);
      const credential = (await navigator.credentials.create({
        publicKey: {
          rp: {
            name: 'MeDo Cloud',
            id: window.location.hostname,
          },
          user: {
            id: userIdBytes,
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
        showToast('error', '❌ فشل التحقق');
        return;
      }

      const rawB64 = bytesToBase64Url(credential.rawId);
      localStorage.setItem(storageKey, credential.id);
      localStorage.setItem(rawStorageKey, rawB64);
      setHasRegistered(true);
      showToast('success', '✅ تم تسجيل البصمة بنجاح');
    } catch (err: any) {
      showToast('error', `❌ فشل تسجيل البصمة: ${err?.message || 'تم الإلغاء'}`);
    } finally {
      setBusy(null);
    }
  };

  const handleLoginWithBiometric = async () => {
    if (!isWebAuthnSupported()) {
      showToast('error', 'المتصفح لا يدعم البصمة');
      return;
    }
    const savedId = localStorage.getItem(storageKey);
    const savedRawB64 = localStorage.getItem(rawStorageKey);
    if (!savedId) {
      showToast('info', 'يرجى تسجيل البصمة أولاً');
      return;
    }

    setBusy('verify');
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const allowIdBytes = savedRawB64
        ? base64UrlToBytes(savedRawB64)
        : new TextEncoder().encode(savedId);

      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [
            {
              id: allowIdBytes.buffer.slice(
                allowIdBytes.byteOffset,
                allowIdBytes.byteOffset + allowIdBytes.byteLength
              ) as ArrayBuffer,
              type: 'public-key',
            },
          ],
          userVerification: 'required',
          timeout: 60000,
        },
      });

      if (!assertion) {
        showToast('error', '❌ فشل التحقق');
        return;
      }

      showToast('success', '✅ تم التحقق بالبصمة بنجاح');
      onSuccess();
    } catch (err: any) {
      showToast('error', `❌ فشل التحقق: ${err?.message || 'تعذرت المطابقة'}`);
    } finally {
      setBusy(null);
    }
  };

  const toastColorClass =
    toast?.type === 'success'
      ? 'bg-emerald-950/95 border-emerald-400/60 text-emerald-100'
      : toast?.type === 'error'
      ? 'bg-red-950/95 border-red-400/60 text-red-100'
      : 'bg-[#0A192F] border-[#C9A227]/60 text-[#C9A227]';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="الدخول بالبصمة"
    >
      <div className="bg-[#112240] border-2 border-[#C9A227]/60 rounded-2xl max-w-sm w-full max-h-[90vh] overflow-y-auto overscroll-contain p-6 text-center shadow-2xl space-y-4">
        <div className="mx-auto w-20 h-20 rounded-full bg-[#0A192F] border-2 border-[#C9A227] flex items-center justify-center text-4xl shadow-inner">
          🔐
        </div>

        <div>
          <h2 className="text-xl font-bold text-[#C9A227]">الدخول بالبصمة</h2>
          <p className="text-xs text-slate-300 mt-1">
            تحقق آمن عبر WebAuthn لمنشأة:{' '}
            <span className="font-mono text-white" dir="ltr">
              {cleanSlug}
            </span>
          </p>
        </div>

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className={`px-3 py-2 rounded-lg border text-xs font-bold ${toastColorClass}`}
          >
            {toast.message}
          </div>
        )}

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleLoginWithBiometric()}
            className="w-full py-3 px-4 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold text-sm transition-colors cursor-pointer disabled:opacity-55"
          >
            {busy === 'verify' ? 'جاري التحقق بالبصمة...' : '🔐 الدخول بالبصمة'}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleRegisterBiometric()}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 hover:border-[#C9A227] text-[#C9A227] font-bold text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-55"
          >
            {busy === 'register'
              ? 'جاري تسجيل البصمة...'
              : hasRegistered
              ? '🔄 إعادة تسجيل البصمة'
              : '➕ تسجيل البصمة'}
          </button>

          <button
            type="button"
            disabled={busy !== null}
            onClick={() => onClose()}
            className="w-full py-2.5 px-4 rounded-xl bg-transparent border border-slate-600/60 hover:border-slate-400 text-slate-300 font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
};

export default BiometricLoginModal;
