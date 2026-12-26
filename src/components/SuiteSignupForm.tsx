import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import {
  createIndependentTenant,
  IndependentSuiteType,
  SUITE_PRODUCT_META,
} from '../services/suiteSignupService';

interface DynamicPlanOption {
  plan_type: string;
  name_ar: string;
  price_usd: number;
  points_cost: number;
  modules_count: number;
}

export interface SuiteSignupFormProps {
  suiteType: IndependentSuiteType;
  initialPlan?: string;
  onSuccess?: (tenantSlug: string, selectedSuite?: IndependentSuiteType) => void;
  onBack?: () => void;
}

const COUNTRIES = [
  'اليمن',
  'السعودية',
  'الإمارات',
  'مصر',
  'عمان',
  'الكويت',
  'قطر',
  'البحرين',
  'الأردن',
  'أخرى',
];

export const SuiteSignupForm: React.FC<SuiteSignupFormProps> = ({
  suiteType,
  initialPlan,
  onSuccess,
  onBack,
}) => {
  const navigate = useNavigate();
  const [selectedSuite, setSelectedSuite] = useState<IndependentSuiteType>(suiteType);
  const meta = SUITE_PRODUCT_META[selectedSuite] || SUITE_PRODUCT_META.pro_trader;
  const isQat = selectedSuite === 'qat_farmer';
  const [tenantName, setTenantName] = useState<string>('');
  const [ownerName, setOwnerName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [country, setCountry] = useState<string>('اليمن');
  const [currency, setCurrency] = useState<'YER' | 'USD' | 'SAR'>('YER');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [crNumber, setCrNumber] = useState<string>('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState<{
    tenantSlug: string;
    tenantName: string;
    suiteType: IndependentSuiteType;
  } | null>(null);

  const [selectedPlan, setSelectedPlan] = useState<string>(() => {
    const cleanInit = (initialPlan || '').trim();
    return cleanInit || (SUITE_PRODUCT_META[suiteType]?.defaultPlan || 'SHOP');
  });
  const [livePlans, setLivePlans] = useState<DynamicPlanOption[]>([]);
  const [plansLoadError, setPlansLoadError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedSuite(suiteType);
    const metaForSuite = SUITE_PRODUCT_META[suiteType] || SUITE_PRODUCT_META.pro_trader;
    if (initialPlan && initialPlan.trim()) {
      setSelectedPlan(initialPlan.trim());
    } else {
      setSelectedPlan(metaForSuite.defaultPlan);
    }
  }, [suiteType, initialPlan]);

  useEffect(() => {
    let mounted = true;
    const loadPlanConfigurations = async () => {
      try {
        const { data, error } = await supabase
          .from('plan_configurations')
          .select('plan_type, name_ar, price_usd, price, points_cost, points_price, allowed_modules');
        if (!mounted) return;
        if (error) {
          setPlansLoadError(`تعذر جلب الباقات من الخادم: ${error.message}`);
          return;
        }
        if (Array.isArray(data)) {
          const mapped: DynamicPlanOption[] = data
            .map((row: any) => {
              const plan_type = String(row.plan_type || '').trim();
              if (!plan_type) return null;
              const rawPrice = Number(row.price_usd ?? row.price);
              const rawPoints = Number(row.points_cost ?? row.points_price);
              const mods = Array.isArray(row.allowed_modules) ? row.allowed_modules.length : 0;
              return {
                plan_type,
                name_ar: String(row.name_ar || plan_type).trim(),
                price_usd: Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : 5,
                points_cost: Number.isFinite(rawPoints) && rawPoints >= 0 ? rawPoints : 0,
                modules_count: mods,
              };
            })
            .filter((item): item is DynamicPlanOption => Boolean(item));
          setLivePlans(mapped);
          setPlansLoadError(null);
        }
      } catch (err: any) {
        if (!mounted) return;
        setPlansLoadError(`تعذر تحميل الباقات: ${err?.message || 'خطأ غير متوقع'}`);
      }
    };
    void loadPlanConfigurations();
    return () => {
      mounted = false;
    };
  }, []);

  const suitePlanOptions = useMemo(() => {
    const filtered = livePlans.filter((p) => {
      const lower = p.plan_type.toLowerCase();
      if (selectedSuite === 'pharmacy') return lower.startsWith('pharmacy_');
      if (selectedSuite === 'pro_trader') return lower === 'pro_trader_suite';
      if (selectedSuite === 'qat_farmer') return lower === 'qat_farming_suite';
      if (selectedSuite === 'civil_defense') return lower === 'civil_defense_suite';
      return (
        !lower.startsWith('pharmacy_') &&
        lower !== 'pro_trader_suite' &&
        lower !== 'qat_farming_suite' &&
        lower !== 'civil_defense_suite'
      );
    });
    if (filtered.length > 0) return filtered;
    return [
      {
        plan_type: meta.defaultPlan,
        name_ar: meta.labelAr,
        price_usd: meta.priceUsd,
        points_cost: 0,
        modules_count: 0,
      },
    ];
  }, [livePlans, selectedSuite, meta]);

  useEffect(() => {
    if (suitePlanOptions.length === 0) return;
    const match = suitePlanOptions.find(
      (p) => p.plan_type.toLowerCase() === selectedPlan.trim().toLowerCase()
    );
    if (!match) {
      setSelectedPlan(suitePlanOptions[0].plan_type);
    }
  }, [suitePlanOptions, selectedPlan]);

  const activePlanOption = useMemo(
    () =>
      suitePlanOptions.find(
        (p) => p.plan_type.toLowerCase() === selectedPlan.trim().toLowerCase()
      ) || suitePlanOptions[0],
    [suitePlanOptions, selectedPlan]
  );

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

  const handleSubmit = async () => {
    setErrorMsg(null);
    if (!tenantName.trim()) {
      setErrorMsg('يرجى إدخال اسم المنشأة');
      return;
    }
    if (!ownerName.trim()) {
      setErrorMsg('يرجى إدخال اسم المالك');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('يرجى إدخال بريد إلكتروني صحيح');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('يرجى إدخال رقم الجوال');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين');
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg('يرجى الموافقة على الشروط والأحكام للمتابعة');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createIndependentTenant({
        suiteType: selectedSuite,
        planType: activePlanOption?.plan_type || selectedPlan || initialPlan,
        tenantName,
        ownerName,
        email,
        phone,
        country,
        currency,
        password,
        logoFile,
        crNumber,
      });

      if (!res.success || !res.tenantSlug) {
        setErrorMsg(res.error || 'تعذر إنشاء المنشأة');
        return;
      }

      setPendingApproval({
        tenantSlug: res.tenantSlug,
        tenantName: tenantName.trim(),
        suiteType: selectedSuite,
      });
      if (onSuccess) {
        onSuccess(res.tenantSlug, selectedSuite);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ غير متوقع أثناء التسجيل');
    } finally {
      setSubmitting(false);
    }
  };

  if (pendingApproval) {
    const approvedMeta = SUITE_PRODUCT_META[pendingApproval.suiteType] || meta;
    return (
      <div
        dir="rtl"
        className="w-full bg-[#0A192F] text-white flex items-center justify-center p-4 sm:p-6 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="w-full max-w-xl bg-[#112240] border-2 border-[#C9A227]/60 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[#0A192F] border-2 border-[#C9A227] flex items-center justify-center text-3xl">
            ⏳
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-[#C9A227]">
            تم إرسال طلب التسجيل — بانتظار اعتماد الإدارة
          </h2>
          <p className="text-sm text-slate-200 leading-relaxed">
            تم تسجيل طلب منشأة{' '}
            <span className="font-black text-white">{pendingApproval.tenantName}</span>{' '}
            لنظام <span className="font-bold text-[#C9A227]">{approvedMeta.labelAr}</span>.
            <br />
            سيتم إرسال رابط الدخول ورمز QR بعد الاعتماد من بوابة المالك.
          </p>
          <div className="bg-[#0A192F] border border-[#C9A227]/35 rounded-xl p-3.5 text-xs text-slate-300 space-y-1">
            <div>
              معرّف المنشأة المسجل:{' '}
              <span className="font-mono font-bold text-[#C9A227]" dir="ltr">
                {pendingApproval.tenantSlug}
              </span>
            </div>
            <div>الحالة الحالية: <span className="font-bold text-amber-300">بانتظار الاعتماد (Pending)</span></div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/marketing')}
              className="flex-1 min-h-[48px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-5 py-3 transition-colors cursor-pointer"
            >
              العودة للموقع التسويقي
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingApproval(null);
                setTenantName('');
                setOwnerName('');
                setEmail('');
                setPhone('');
                setPassword('');
                setConfirmPassword('');
                setAcceptedTerms(false);
              }}
              className="flex-1 min-h-[48px] bg-[#0A192F] border border-[#C9A227]/50 hover:border-[#C9A227] text-white font-bold text-sm rounded-xl px-5 py-3 transition-colors cursor-pointer"
            >
              تسجيل منشأة أخرى
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="w-full bg-[#0A192F] text-white flex items-center justify-center p-4 sm:p-6 font-['Cairo','Tajawal',sans-serif]"
    >
      <div className="w-full max-w-2xl bg-[#112240] border-2 border-[#C9A227]/40 rounded-2xl p-5 sm:p-7 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#C9A227]/25 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227] flex items-center justify-center text-2xl shrink-0">
              {meta.emoji}
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#C9A227]">
                طلب تسجيل منشأة جديدة — {meta.labelAr}
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                الباقة: <span className="font-mono text-[#C9A227]">{activePlanOption?.plan_type || selectedPlan}</span> • ${activePlanOption?.price_usd ?? meta.priceUsd}/شهر
                {activePlanOption && activePlanOption.points_cost > 0 ? ` • ${activePlanOption.points_cost.toLocaleString()} نقطة` : ''}
                {' '}— 14 يوم تجريبي بعد الاعتماد
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => (onBack ? onBack() : navigate('/marketing'))}
            className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold cursor-pointer shrink-0"
          >
            ← رجوع
          </button>
        </div>

        {/* Error Banner */}
        {(errorMsg || plansLoadError) && (
          <div
            role="alert"
            className="bg-red-950/75 border border-red-400/60 rounded-xl p-3 text-xs font-bold text-red-200"
          >
            ⚠️ {errorMsg || plansLoadError}
          </div>
        )}

        {/* Form Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              نوع المنشأة / المنتج *
            </label>
            <select
              value={selectedSuite}
              onChange={(e) => {
                const nextSuite = e.target.value as IndependentSuiteType;
                setSelectedSuite(nextSuite);
                setSelectedPlan(SUITE_PRODUCT_META[nextSuite]?.defaultPlan || 'SHOP');
              }}
              className="w-full bg-[#0A192F] border border-[#C9A227]/50 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white font-bold focus:outline-none"
            >
              <option value="tenant">🏢 منشأة عامة — النظام العام الكامل (SHOP → /)</option>
              <option value="pharmacy">💊 نظام المنشأة / الصيدلية (pharmacy_SHOP → /pharmacy)</option>
              <option value="pro_trader">🏪 نظام التاجر المحترف (pro_trader_suite → /pro-trader)</option>
              <option value="qat_farmer">🌿 نظام مزارع القات (qat_farming_suite → /qat-farm)</option>
              <option value="civil_defense">🛡️ الإنذار المدني (civil_defense_suite → /civil-defense)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              الباقة المطلوبة *
            </label>
            <select
              value={activePlanOption?.plan_type || selectedPlan}
              onChange={(e) => setSelectedPlan(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#C9A227]/50 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white font-bold focus:outline-none"
            >
              {suitePlanOptions.map((opt) => (
                <option key={opt.plan_type} value={opt.plan_type}>
                  {opt.name_ar} (${opt.price_usd}/شهر
                  {opt.points_cost > 0 ? ` • ${opt.points_cost.toLocaleString()} نقطة` : ''})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              اسم المنشأة *
            </label>
            <input
              type="text"
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
              placeholder={
                isQat
                  ? 'مثال: مزرعة الوادي الأخضر'
                  : selectedSuite === 'civil_defense'
                  ? 'مثال: غرفة عمليات الإنذار المدني - عدن'
                  : 'مثال: شركة النور للتجارة'
              }
              className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              اسم المالك *
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="الاسم الكامل"
              className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              البريد الإلكتروني *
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
              رقم الجوال *
            </label>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+967 770 000 000"
              className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              الدولة
            </label>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              العملة الافتراضية
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as 'YER' | 'USD' | 'SAR')}
              className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            >
              <option value="YER">ريال يمني (YER)</option>
              <option value="USD">دولار أمريكي (USD)</option>
              <option value="SAR">ريال سعودي (SAR)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              كلمة المرور * (6 أحرف على الأقل)
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">
              تأكيد كلمة المرور *
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••"
              className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-300">
              شعار المنشأة (اختياري)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setLogoFile(e.target.files?.[0] || null)}
              className="w-full bg-[#0A192F] border border-[#C9A227]/25 rounded-xl px-3 py-2 text-xs text-slate-200 file:ml-3 file:rounded-lg file:border-0 file:bg-[#C9A227] file:px-3 file:py-1 file:text-xs file:font-bold file:text-[#0A192F] cursor-pointer"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-slate-300">
              السجل التجاري (اختياري)
            </label>
            <input
              type="text"
              value={crNumber}
              onChange={(e) => setCrNumber(e.target.value)}
              placeholder="رقم السجل التجاري"
              className="w-full bg-[#0A192F] border border-[#C9A227]/25 focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none"
            />
          </div>
        </div>

        {/* Terms */}
        <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="w-4 h-4 accent-[#C9A227] cursor-pointer"
          />
          <span>أوافق على شروط الاستخدام وسياسة الخصوصية الخاصة بالنظام</span>
        </label>

        {/* Submit */}
        <button
          type="button"
          disabled={submitting}
          onClick={() => void handleSubmit()}
          className="w-full min-h-[50px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-6 py-3 transition-colors cursor-pointer disabled:opacity-55 flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <span className="inline-block w-4 h-4 border-2 border-[#0A192F]/30 border-t-[#0A192F] rounded-full animate-spin" />
              <span>جاري إنشاء المنشأة...</span>
            </>
          ) : (
            <span>إنشاء المنشأة والبدء</span>
          )}
        </button>
      </div>
    </div>
  );
};

export default SuiteSignupForm;
