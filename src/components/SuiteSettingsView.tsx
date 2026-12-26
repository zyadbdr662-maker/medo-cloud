import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { exportBackupBADR } from '../services/badrBackupService';

export interface SuiteSettingsViewProps {
  suiteType: 'pro_trader' | 'qat_farmer' | 'pharmacy' | 'civil_defense';
  tenantSlug: string;
  branchId?: string;
  onBack: () => void;
  onShowLogin?: () => void;
  onLogout?: () => void;
}

interface GeneralSettings {
  defaultCurrency: 'YER' | 'USD' | 'SAR';
  usdRate: string;
  sarRate: string;
  defaultUnit: string;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const QAT_FARM_BACKUP_TABLES = [
  'farm_cycles',
  'farm_water',
  'farm_inputs',
  'farm_debts',
  'farm_workers',
  'farm_wages',
  'farm_sales',
] as const;

const QAT_UNITS = ['قرف', 'ربط', 'كيس'];
const TRADER_UNITS = ['قطعة', 'وحدة', 'حبة', 'كرتون'];

function getDefaultSettings(suiteType: 'pro_trader' | 'qat_farmer' | 'pharmacy' | 'civil_defense'): GeneralSettings {
  return {
    defaultCurrency: 'YER',
    usdRate: '530',
    sarRate: '140',
    defaultUnit: suiteType === 'qat_farmer' ? 'قرف' : 'قطعة',
  };
}

function readStoredSettings(
  storageKey: string,
  suiteType: 'pro_trader' | 'qat_farmer' | 'pharmacy' | 'civil_defense'
): GeneralSettings {
  const fallback = getDefaultSettings(suiteType);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GeneralSettings>;
    const curr = parsed.defaultCurrency;
    return {
      defaultCurrency: curr === 'USD' || curr === 'SAR' || curr === 'YER' ? curr : 'YER',
      usdRate: parsed.usdRate ? String(parsed.usdRate) : '530',
      sarRate: parsed.sarRate ? String(parsed.sarRate) : '140',
      defaultUnit: parsed.defaultUnit ? String(parsed.defaultUnit) : fallback.defaultUnit,
    };
  } catch {
    return fallback;
  }
}

export const SuiteSettingsView: React.FC<SuiteSettingsViewProps> = ({
  suiteType,
  tenantSlug,
  branchId = '',
  onBack,
  onShowLogin,
  onLogout,
}) => {
  const navigate = useNavigate();
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  const cleanBranchId = (branchId || '').trim();
  const storageKey = `suite_settings_${suiteType}_${cleanSlug || 'default'}`;
  const isQat = suiteType === 'qat_farmer';
  const isPharmacy = suiteType === 'pharmacy';
  const isCivilDefense = suiteType === 'civil_defense';
  const packageKey = isQat
    ? 'qat_farming_suite'
    : isPharmacy
    ? 'pharmacy_SHOP'
    : isCivilDefense
    ? 'civil_defense_suite'
    : 'pro_trader_suite';
  const unitOptions = isQat ? QAT_UNITS : TRADER_UNITS;
  const backLabel = isQat
    ? '← العودة للوحة المزرعة'
    : isPharmacy
    ? '← العودة للوحة الصيدلية'
    : isCivilDefense
    ? '← العودة للإنذار المدني'
    : '← العودة لتقارير النشاط';

  const [settings, setSettings] = useState<GeneralSettings>(() =>
    readStoredSettings(storageKey, suiteType)
  );
  const [branchName, setBranchName] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');
  const [subStatus, setSubStatus] = useState<string>('');
  const [pointsBalance, setPointsBalance] = useState<number | null>(null);
  const [loadingInfo, setLoadingInfo] = useState<boolean>(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(
    null
  );
  const [backingUp, setBackingUp] = useState<boolean>(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  const showToast = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    setSettings(readStoredSettings(storageKey, suiteType));
  }, [storageKey, suiteType]);

  // Capture PWA beforeinstallprompt event cleanly with cleanup
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadAccountInfo = useCallback(async () => {
    setLoadingInfo(true);
    setErrors([]);
    if (!cleanSlug) {
      setErrors(['معرّف المنشأة (tenant_slug) غير متوفر']);
      setLoadingInfo(false);
      return;
    }

    const collectedErrors: string[] = [];
    try {
      const [subsRes, balRes, branchRes] = await Promise.all([
        supabase
          .from('subscriptions')
          .select('plan_type, status, expires_at, end_date, trial_ends_at')
          .eq('tenant_slug', cleanSlug)
          .maybeSingle(),
        supabase
          .from('tenant_points_balance')
          .select('balance')
          .eq('tenant_slug', cleanSlug)
          .maybeSingle(),
        cleanBranchId
          ? supabase
              .from('branches')
              .select('id, branch_name')
              .eq('tenant_slug', cleanSlug)
              .eq('id', cleanBranchId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);

      if (subsRes.error) {
        collectedErrors.push(`بيانات الاشتراك (subscriptions): ${subsRes.error.message}`);
      } else if (subsRes.data) {
        setSubStatus(String(subsRes.data.status || ''));
        const rawDate =
          subsRes.data.expires_at || subsRes.data.end_date || subsRes.data.trial_ends_at || '';
        setExpiresAt(rawDate ? String(rawDate).slice(0, 10) : '');
      }

      if (balRes.error) {
        collectedErrors.push(`رصيد النقاط (tenant_points_balance): ${balRes.error.message}`);
      } else {
        setPointsBalance(Math.max(0, Number(balRes.data?.balance ?? 0) || 0));
      }

      if (branchRes.error) {
        collectedErrors.push(`بيانات الفرع (branches): ${branchRes.error.message}`);
      } else if (branchRes.data) {
        setBranchName(String(branchRes.data.branch_name || ''));
      }

      setErrors(collectedErrors);
    } catch (err: any) {
      setErrors([`خطأ غير متوقع أثناء جلب البيانات: ${err?.message || 'غير معروف'}`]);
    } finally {
      setLoadingInfo(false);
    }
  }, [cleanSlug, cleanBranchId]);

  useEffect(() => {
    void loadAccountInfo();
  }, [loadAccountInfo]);

  const handleSaveSettings = () => {
    try {
      const normalized: GeneralSettings = {
        defaultCurrency: settings.defaultCurrency,
        usdRate: String(Number(settings.usdRate) > 0 ? settings.usdRate : '530'),
        sarRate: String(Number(settings.sarRate) > 0 ? settings.sarRate : '140'),
        defaultUnit: settings.defaultUnit || unitOptions[0],
      };
      localStorage.setItem(storageKey, JSON.stringify(normalized));
      setSettings(normalized);
      showToast('success', '✅ تم حفظ الإعدادات بنجاح');
    } catch (err: any) {
      showToast('error', `تعذر حفظ الإعدادات: ${err?.message || 'خطأ في التخزين المحلي'}`);
    }
  };

  const handleBackup = async () => {
    if (backingUp) return;
    if (!cleanSlug) {
      showToast('error', 'معرّف المنشأة (tenant_slug) مفقود');
      return;
    }

    setBackingUp(true);
    try {
      const res = await exportBackupBADR(
        suiteType === 'pharmacy' || suiteType === 'civil_defense' ? 'pro_trader' : suiteType,
        cleanSlug,
        cleanBranchId
      );
      if (res.success && res.filename) {
        if (res.warnings && res.warnings.length > 0) {
          setErrors((prev) => [...prev, ...res.warnings!.map((w) => `تحذير نسخة احتياطية: ${w}`)]);
        }
        showToast('success', `تم تصدير ${res.filename}`);
      } else {
        showToast('error', res.error || 'فشل التصدير');
      }
    } catch (err: any) {
      showToast('error', err?.message || 'فشل التصدير');
    } finally {
      setBackingUp(false);
    }
  };

  const handleInstallPwa = async () => {
    const promptEvt = deferredPromptRef.current;
    if (!promptEvt) {
      showToast('info', 'التثبيت غير متاح على هذا المتصفح');
      return;
    }
    try {
      await promptEvt.prompt();
      const choice = await promptEvt.userChoice;
      deferredPromptRef.current = null;
      if (choice?.outcome === 'accepted') {
        showToast('success', '✅ تم قبول تثبيت التطبيق');
      } else {
        showToast('info', 'تم إلغاء التثبيت');
      }
    } catch (err: any) {
      showToast('error', `تعذر بدء التثبيت: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  const clearAuthKeys = (clearTenant: boolean) => {
    try {
      if (isPharmacy) {
        localStorage.removeItem('pharmacy_authenticated');
        sessionStorage.removeItem('pharmacy_authenticated');
        if (clearTenant) {
          localStorage.removeItem('pharmacy_activeTenantSlug');
          sessionStorage.removeItem('pharmacy_activeTenantSlug');
          localStorage.removeItem('pharmacy_activeBranchId');
          sessionStorage.removeItem('pharmacy_activeBranchId');
        }
        window.dispatchEvent(new CustomEvent('medo:pharmacy_session_cleared'));
        return;
      }
      if (isCivilDefense) {
        localStorage.removeItem('civil_defense_authenticated');
        sessionStorage.removeItem('civil_defense_authenticated');
        if (clearTenant) {
          localStorage.removeItem('civil_defense_activeTenantSlug');
          sessionStorage.removeItem('civil_defense_activeTenantSlug');
          localStorage.removeItem('civil_defense_activeBranchId');
          sessionStorage.removeItem('civil_defense_activeBranchId');
        }
        window.dispatchEvent(new CustomEvent('medo:civil_defense_session_cleared'));
        return;
      }
      if (isQat) {
        localStorage.removeItem('qat_farmer_authenticated');
        sessionStorage.removeItem('qat_farmer_authenticated');
        localStorage.removeItem('qat_farm_authenticated');
        sessionStorage.removeItem('qat_farm_authenticated');
        if (clearTenant) {
          localStorage.removeItem('qat_farmer_activeTenantSlug');
          sessionStorage.removeItem('qat_farmer_activeTenantSlug');
          localStorage.removeItem('qat_farmer_activeBranchId');
          sessionStorage.removeItem('qat_farmer_activeBranchId');
        }
        window.dispatchEvent(new CustomEvent('medo:qat_farmer_session_cleared'));
        return;
      }
      localStorage.removeItem('pro_trader_authenticated');
      localStorage.removeItem('pro_trader_hide_login');
      sessionStorage.removeItem('pro_trader_authenticated');
      if (clearTenant) {
        localStorage.removeItem('pro_trader_activeTenantSlug');
        sessionStorage.removeItem('pro_trader_activeTenantSlug');
        localStorage.removeItem('pro_trader_activeBranchId');
        sessionStorage.removeItem('pro_trader_activeBranchId');
      }
      window.dispatchEvent(new CustomEvent('medo:pro_trader_session_cleared'));
    } catch {
      // ignore storage errors
    }
  };

  const handleShowLoginClick = () => {
    clearAuthKeys(false);
    if (onShowLogin) {
      onShowLogin();
    } else {
      showToast('info', 'تم مسح حالة الدخول — أعد فتح البوابة لتسجيل الدخول');
    }
  };

  const handleLogoutClick = () => {
    clearAuthKeys(true);
    if (onLogout) {
      onLogout();
    } else {
      navigate('/marketing');
    }
  };

  const toastColorClass =
    toast?.type === 'success'
      ? 'bg-emerald-950/95 border-emerald-400/60 text-emerald-100'
      : toast?.type === 'error'
      ? 'bg-red-950/95 border-red-400/60 text-red-100'
      : 'bg-[#112240]/95 border-[#C9A227]/60 text-[#C9A227]';

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0A192F] text-white p-4 sm:p-6 pb-20 font-['Cairo','Tajawal',sans-serif]"
    >
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 left-4 z-50 px-4 py-3 rounded-xl border shadow-2xl text-xs font-bold ${toastColorClass}`}
        >
          {toast.message}
        </div>
      )}

      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C9A227]/30 pb-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#C9A227]">
              ⚙️ الإعدادات
            </h1>
            <p className="text-xs text-slate-300 mt-0.5">
              {isQat
                ? 'نظام مزارع القات'
                : isPharmacy
                ? 'نظام الصيدلية والمنشأة'
                : isCivilDefense
                ? 'نظام الإنذار المدني'
                : 'نظام التاجر المحترف'} • {cleanSlug || '—'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadAccountInfo()}
              className="px-3 py-2 rounded-xl bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 text-xs font-bold cursor-pointer"
            >
              تحديث
            </button>
            <button
              type="button"
              onClick={() => onBack()}
              className="px-4 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 text-xs font-bold cursor-pointer"
            >
              {backLabel}
            </button>
          </div>
        </div>

        {/* Error Banner (No Silent Failure) */}
        {errors.length > 0 && (
          <div className="bg-red-950/70 border border-red-400/50 rounded-xl p-3.5 text-xs text-red-200 space-y-1">
            {errors.map((err, i) => (
              <p key={i}>⚠️ {err}</p>
            ))}
          </div>
        )}

        {/* أ) بيانات المنشأة (قراءة فقط من Supabase) */}
        <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#C9A227]">
              أ) بيانات المنشأة (قراءة فقط)
            </h2>
            {loadingInfo && (
              <span className="text-[11px] text-slate-300">جاري التحميل...</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3">
              <p className="text-[11px] text-slate-400 mb-1">اسم المنشأة (tenant_slug)</p>
              <p className="font-mono font-bold text-white truncate" dir="ltr">
                {cleanSlug || '—'}
              </p>
            </div>
            <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3">
              <p className="text-[11px] text-slate-400 mb-1">الفرع الحالي</p>
              <p className="font-bold text-white truncate">
                {branchName || (cleanBranchId ? 'فرع نشط' : 'الفرع الرئيسي')}
              </p>
              {cleanBranchId && (
                <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5" dir="ltr">
                  {cleanBranchId}
                </p>
              )}
            </div>
            <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3">
              <p className="text-[11px] text-slate-400 mb-1">الباقة الحالية</p>
              <p className="font-mono font-bold text-[#C9A227] truncate" dir="ltr">
                {packageKey}
              </p>
            </div>
            <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3">
              <p className="text-[11px] text-slate-400 mb-1">تاريخ انتهاء الاشتراك</p>
              <p className="font-bold text-white tabular-nums">
                {expiresAt || 'غير محدد'}
              </p>
              {subStatus && (
                <p className="text-[10px] text-emerald-300 mt-0.5">الحالة: {subStatus}</p>
              )}
            </div>
            <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3 sm:col-span-2 lg:col-span-2">
              <p className="text-[11px] text-slate-400 mb-1">رصيد النقاط</p>
              <p className="text-xl font-black text-[#C9A227] tabular-nums">
                {pointsBalance === null ? '—' : `${pointsBalance.toLocaleString('en-US')} نقطة`}
              </p>
            </div>
          </div>
        </section>

        {/* ب) إعدادات عامة (localStorage) */}
        <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-bold text-[#C9A227]">
            ب) إعدادات عامة
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-200">
                العملة الافتراضية
              </label>
              <select
                value={settings.defaultCurrency}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    defaultCurrency: e.target.value as 'YER' | 'USD' | 'SAR',
                  }))
                }
                className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
              >
                <option value="YER">ريال يمني (YER)</option>
                <option value="USD">دولار أمريكي (USD)</option>
                <option value="SAR">ريال سعودي (SAR)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-200">
                {isQat ? 'الوحدة الافتراضية للقات' : 'الوحدة الافتراضية'}
              </label>
              <select
                value={settings.defaultUnit}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, defaultUnit: e.target.value }))
                }
                className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
              >
                {unitOptions.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-200">
                سعر صرف الدولار (USD → YER)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={settings.usdRate}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, usdRate: e.target.value }))
                }
                className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-200">
                سعر صرف الريال السعودي (SAR → YER)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                value={settings.sarRate}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, sarRate: e.target.value }))
                }
                className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none tabular-nums"
              />
            </div>

            {isQat && (
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-bold text-slate-200">
                  نسبة القرف إلى الربط (للعرض فقط)
                </label>
                <input
                  type="text"
                  value="8 (1 ربط = 8 قرف)"
                  readOnly
                  className="w-full bg-[#0A192F]/60 border border-[#C9A227]/20 rounded-xl px-3.5 py-2.5 text-sm text-[#C9A227] font-bold cursor-not-allowed"
                />
              </div>
            )}
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => handleSaveSettings()}
              className="px-6 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold text-sm cursor-pointer transition-colors"
            >
              💾 حفظ الإعدادات
            </button>
          </div>
        </section>

        {/* ج) أزرار إجراءات */}
        <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 sm:p-5 space-y-4">
          <h2 className="text-base font-bold text-[#C9A227]">
            ج) إجراءات النظام
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              disabled={backingUp}
              onClick={() => void handleBackup()}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold text-sm cursor-pointer disabled:opacity-55 transition-colors"
            >
              {backingUp ? 'جاري التصدير...' : '💾 نسخة احتياطية BADR'}
            </button>

            <button
              type="button"
              onClick={() => void handleInstallPwa()}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 hover:border-[#C9A227] text-[#C9A227] font-bold text-sm cursor-pointer transition-colors"
            >
              📲 تثبيت التطبيق
            </button>

            <button
              type="button"
              onClick={() => handleShowLoginClick()}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 hover:border-[#C9A227] text-white font-bold text-sm cursor-pointer transition-colors"
            >
              🔐 إظهار شاشة الدخول
            </button>

            <button
              type="button"
              onClick={() => handleLogoutClick()}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-red-950/60 border border-red-400/50 hover:border-red-400 text-red-200 font-bold text-sm cursor-pointer transition-colors"
            >
              🚪 تسجيل الخروج
            </button>
          </div>
        </section>

        {/* د) العودة */}
        <div className="pt-2 flex justify-center">
          <button
            type="button"
            onClick={() => onBack()}
            className="px-6 py-2.5 rounded-xl bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 text-sm font-bold cursor-pointer"
          >
            {backLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SuiteSettingsView;
