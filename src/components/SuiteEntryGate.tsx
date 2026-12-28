import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { APP_REGISTRY, getAppBySuite } from '../config/appRegistry';
import {
  IndependentSuiteType,
  signInIndependentSuite,
} from '../services/suiteSignupService';

export interface SuiteEntryGateProps {
  suiteType: IndependentSuiteType;
  onAuthenticated?: (tenantSlug: string) => void;
}

export const SuiteEntryGate: React.FC<SuiteEntryGateProps> = ({
  suiteType,
  onAuthenticated,
}) => {
  const navigate = useNavigate();
  const meta = getAppBySuite(suiteType) || APP_REGISTRY.pro_trader;
  const targetRoute = meta.route || APP_REGISTRY.pro_trader.route;

  const [mode, setMode] = useState<'choice' | 'login'>('choice');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
        document.body.style.touchAction = '';
      }
    };
  }, []);

  const handleComplete = (tenantSlug: string, selectedSuite?: IndependentSuiteType) => {
    if (onAuthenticated) {
      onAuthenticated(tenantSlug);
    }
    const route =
      (selectedSuite && getAppBySuite(selectedSuite)?.route) || targetRoute;
    navigate(route, { replace: true });
  };

  const handleLogin = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await signInIndependentSuite({ suiteType, email, password });
      if (!res.success || !res.tenantSlug) {
        setErrorMsg(res.error || 'تعذر تسجيل الدخول');
        return;
      }
      handleComplete(res.tenantSlug);
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ غير متوقع');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full bg-[#0A192F] text-white flex items-center justify-center p-4 sm:p-6 font-['Cairo','Tajawal',sans-serif] overflow-x-hidden"
    >
      <div className="w-full max-w-md bg-[#112240] border-2 border-[#C9A227]/45 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 text-center">
        {/* Product Logo & Title */}
        <div className="space-y-3">
          <div className="mx-auto w-20 h-20 rounded-2xl bg-[#0A192F] border-2 border-[#C9A227] flex items-center justify-center text-4xl shadow-inner">
            <span aria-hidden="true">{meta.emoji}</span>
          </div>
          <h1 className="text-2xl font-black text-[#C9A227]">
            {meta.labelAr}
          </h1>
          <p className="inline-block px-3 py-1 rounded-full bg-[#0A192F] border border-[#C9A227]/35 text-xs font-bold text-slate-200">
            ${meta.price}/شهر - 14 يوم تجريبي بعد الاعتماد
          </p>
        </div>

        {mode === 'choice' ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setMode('login');
              }}
              className="w-full min-h-[48px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-6 py-3 transition-colors cursor-pointer"
            >
              لدي حساب — تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => navigate(`/marketing/signup?suite=${suiteType}`)}
              className="w-full min-h-[48px] bg-[#0A192F] border border-[#C9A227]/50 hover:border-[#C9A227] text-[#C9A227] font-bold text-sm rounded-xl px-6 py-3 transition-colors cursor-pointer"
            >
              اذهب للتسجيل من الموقع التسويقي
            </button>
            <button
              type="button"
              onClick={() => navigate('/marketing')}
              className="w-full py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              العودة للموقع التسويقي
            </button>
          </div>
        ) : (
          <div className="space-y-4 text-right">
            {errorMsg && (
              <div
                role="alert"
                className="bg-red-950/75 border border-red-400/60 rounded-xl p-3 text-xs font-bold text-red-200 text-center"
              >
                ⚠️ {errorMsg}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">
                البريد الإلكتروني
              </label>
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">
                كلمة المرور
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleLogin();
                }}
                placeholder="••••••"
                className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLogin()}
              className="w-full min-h-[48px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-6 py-3 transition-colors cursor-pointer disabled:opacity-55"
            >
              {busy ? 'جاري تسجيل الدخول...' : 'دخول'}
            </button>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setMode('choice')}
                className="text-xs text-[#C9A227] hover:underline cursor-pointer"
              >
                ← رجوع
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                بوابة الدخول الرئيسية
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SuiteEntryGate;
