import React, { useEffect, useState, useRef, useCallback } from 'react';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';

export interface UnitsCurrenciesModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSlug: string;
}

interface UnitItem {
  name: string;
  conversionFactor: number;
}

interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

const UNITS_STORAGE_KEY = 'pro_trader_units';
const RATES_STORAGE_KEY = 'pro_trader_exchange_rates';

const DEFAULT_RATES: Record<string, number> = {
  YER: 1,
  SAR: 140,
  USD: 530,
};

function readStoredUnits(): UnitItem[] {
  if (typeof window === 'undefined') {
    return PRO_TRADER_CONFIG.defaultUnits.map((name) => ({
      name,
      conversionFactor: 1,
    }));
  }
  try {
    const raw = localStorage.getItem(UNITS_STORAGE_KEY);
    if (!raw) {
      return PRO_TRADER_CONFIG.defaultUnits.map((name) => ({
        name,
        conversionFactor: 1,
      }));
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
        .map((item) => {
          if (typeof item === 'string') {
            return { name: item.trim(), conversionFactor: 1 };
          }
          if (item && typeof item.name === 'string') {
            const factor = Number(item.conversionFactor);
            return {
              name: item.name.trim(),
              conversionFactor: Number.isFinite(factor) && factor > 0 ? factor : 1,
            };
          }
          return null;
        })
        .filter((u): u is UnitItem => Boolean(u && u.name));
    }
  } catch (err) {
    console.error('[UnitsCurrenciesModal] readStoredUnits error:', err);
  }
  return PRO_TRADER_CONFIG.defaultUnits.map((name) => ({
    name,
    conversionFactor: 1,
  }));
}

function readStoredRates(): Record<string, number> {
  if (typeof window === 'undefined') return { ...DEFAULT_RATES };
  try {
    const raw = localStorage.getItem(RATES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RATES };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        YER: 1,
        SAR: Number(parsed.SAR) > 0 ? Number(parsed.SAR) : DEFAULT_RATES.SAR,
        USD: Number(parsed.USD) > 0 ? Number(parsed.USD) : DEFAULT_RATES.USD,
      };
    }
  } catch (err) {
    console.error('[UnitsCurrenciesModal] readStoredRates error:', err);
  }
  return { ...DEFAULT_RATES };
}

export const UnitsCurrenciesModal: React.FC<UnitsCurrenciesModalProps> = ({
  isOpen,
  onClose,
  activeSlug,
}) => {
  const [activeTab, setActiveTab] = useState<'units' | 'currencies'>('units');
  const [units, setUnits] = useState<UnitItem[]>(() => readStoredUnits());
  const [newUnitName, setNewUnitName] = useState<string>('');
  const [newUnitFactor, setNewUnitFactor] = useState<string>('1');
  const [rates, setRates] = useState<Record<string, number>>(() => readStoredRates());

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      setUnits(readStoredUnits());
      setRates(readStoredRates());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddUnit = () => {
    const cleanName = newUnitName.trim();
    if (!cleanName) {
      showToast('error', 'يرجى إدخال اسم الوحدة أولاً');
      return;
    }
    if (units.some((u) => u.name.toLowerCase() === cleanName.toLowerCase())) {
      showToast('error', 'هذه الوحدة مضافة مسبقاً');
      return;
    }
    const parsedFactor = Number(newUnitFactor);
    const factor = Number.isFinite(parsedFactor) && parsedFactor > 0 ? parsedFactor : 1;
    const nextUnits = [...units, { name: cleanName, conversionFactor: factor }];
    setUnits(nextUnits);
    setNewUnitName('');
    setNewUnitFactor('1');
    try {
      localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(nextUnits));
      showToast('success', '✅ تم الحفظ');
    } catch (err: any) {
      showToast('error', `تعذر حفظ الوحدة: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  const handleRemoveUnit = (index: number) => {
    const nextUnits = units.filter((_, idx) => idx !== index);
    setUnits(nextUnits);
  };

  const handleUnitFactorChange = (index: number, value: string) => {
    const parsed = Number(value);
    setUnits((prev) =>
      prev.map((unit, idx) =>
        idx === index
          ? {
              ...unit,
              conversionFactor: Number.isFinite(parsed) && parsed > 0 ? parsed : 1,
            }
          : unit
      )
    );
  };

  const handleSaveUnits = () => {
    try {
      localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(units));
      window.dispatchEvent(
        new CustomEvent('medo-pro-trader-units-updated', { detail: { units } })
      );
      showToast('success', '✅ تم الحفظ');
    } catch (err: any) {
      showToast('error', `تعذر حفظ الوحدات: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  const handleRateChange = (code: string, value: string) => {
    if (code === 'YER') return;
    const parsed = Number(value);
    setRates((prev) => ({
      ...prev,
      [code]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
    }));
  };

  const handleSaveRates = () => {
    const safeRates: Record<string, number> = {
      YER: 1,
      SAR: Number(rates.SAR) > 0 ? Number(rates.SAR) : DEFAULT_RATES.SAR,
      USD: Number(rates.USD) > 0 ? Number(rates.USD) : DEFAULT_RATES.USD,
    };
    try {
      localStorage.setItem(RATES_STORAGE_KEY, JSON.stringify(safeRates));
      setRates(safeRates);
      window.dispatchEvent(
        new CustomEvent('medo-pro-trader-rates-updated', { detail: { rates: safeRates } })
      );
      showToast('success', '✅ تم الحفظ');
    } catch (err: any) {
      showToast('error', `تعذر حفظ أسعار الصرف: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-[180] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
      onClick={onClose}
    >
      {/* Internal Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 right-4 z-[220] px-4 py-3 rounded-lg shadow-xl text-xs font-bold border ${
            toast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-400/60 text-emerald-100'
              : toast.type === 'error'
              ? 'bg-red-950/95 border-red-400/60 text-red-100'
              : 'bg-[#112240]/95 border-[#C9A227]/60 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div
        className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-6 max-w-2xl w-full max-h-[88vh] overflow-y-auto shadow-2xl text-white space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#C9A227]/25 pb-3">
          <div>
            <h2 className="text-lg font-bold text-[#C9A227] flex items-center gap-2">
              <span aria-hidden="true">⚙️</span>
              <span>إدارة الوحدات والعملات</span>
            </h2>
            {activeSlug && (
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono" dir="ltr">
                {activeSlug}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-[#C9A227] hover:bg-[#C9A227]/15 flex items-center justify-center font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Top Tabs */}
        <div className="grid grid-cols-2 gap-2 bg-[#0A192F] p-1 rounded-xl border border-[#C9A227]/20">
          <button
            type="button"
            onClick={() => setActiveTab('units')}
            className={`py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'units'
                ? 'bg-[#C9A227] text-[#0A192F]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            📦 الوحدات ({units.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('currencies')}
            className={`py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'currencies'
                ? 'bg-[#C9A227] text-[#0A192F]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            💱 العملات ({PRO_TRADER_CONFIG.currencies.length})
          </button>
        </div>

        {/* Tab 1: Units */}
        {activeTab === 'units' && (
          <div className="space-y-4">
            {/* Add New Unit */}
            <div className="bg-[#0A192F] border border-[#C9A227]/25 rounded-xl p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-[#C9A227]">إضافة وحدة جديدة</p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  placeholder="اسم الوحدة (مثال: رزمة)"
                  className="flex-1 bg-[#112240] border border-[#C9A227]/30 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                />
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={newUnitFactor}
                  onChange={(e) => setNewUnitFactor(e.target.value)}
                  placeholder="المعامل"
                  className="sm:w-28 bg-[#112240] border border-[#C9A227]/30 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                />
                <button
                  type="button"
                  onClick={handleAddUnit}
                  className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  + حفظ الوحدة
                </button>
              </div>
            </div>

            {/* Units Table */}
            <div className="overflow-x-auto border border-[#C9A227]/20 rounded-xl bg-[#0A192F]/70">
              <table className="w-full text-right text-sm">
                <thead className="bg-[#0A192F] text-[#C9A227] text-xs border-b border-[#C9A227]/25">
                  <tr>
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">اسم الوحدة</th>
                    <th className="py-2.5 px-3">معامل التحويل</th>
                    <th className="py-2.5 px-3 text-center">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40">
                  {units.map((unit, index) => (
                    <tr key={`${unit.name}-${index}`} className="hover:bg-[#112240]/50">
                      <td className="py-2 px-3 text-xs text-slate-400">{index + 1}</td>
                      <td className="py-2 px-3 font-semibold text-white">{unit.name}</td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={unit.conversionFactor}
                          onChange={(e) => handleUnitFactorChange(index, e.target.value)}
                          className="w-24 bg-[#112240] border border-[#C9A227]/25 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                        />
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveUnit(index)}
                          className="text-xs px-2.5 py-1 rounded-md bg-red-950/60 border border-red-500/40 text-red-300 hover:bg-red-900/60 cursor-pointer"
                        >
                          حذف
                        </button>
                      </td>
                    </tr>
                  ))}
                  {units.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-xs text-slate-400">
                        لا توجد وحدات مضافة حالياً
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleSaveUnits}
                className="px-5 py-2.5 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold text-sm transition-colors cursor-pointer"
              >
                حفظ التغييرات
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Currencies */}
        {activeTab === 'currencies' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-300 bg-[#0A192F]/80 border border-[#C9A227]/20 rounded-lg px-3.5 py-2.5">
              أسعار الصرف تُحسب مقابل الريال اليمني (YER = 1.00 ثابت)، وتُحفظ محلياً في
              الجهاز لاستخدامها في تقارير النشاط.
            </p>

            <div className="overflow-x-auto border border-[#C9A227]/20 rounded-xl bg-[#0A192F]/70">
              <table className="w-full text-right text-sm">
                <thead className="bg-[#0A192F] text-[#C9A227] text-xs border-b border-[#C9A227]/25">
                  <tr>
                    <th className="py-2.5 px-3">الرمز</th>
                    <th className="py-2.5 px-3">اسم العملة</th>
                    <th className="py-2.5 px-3">سعر الصرف مقابل YER</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/40">
                  {PRO_TRADER_CONFIG.currencies.map((currency) => {
                    const isBase = currency.code === 'YER';
                    const currentRate = isBase
                      ? 1
                      : rates[currency.code] ?? DEFAULT_RATES[currency.code] ?? 1;

                    return (
                      <tr key={currency.code} className="hover:bg-[#112240]/50">
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#C9A227]">
                            <span>{currency.code}</span>
                            <span className="text-slate-400 text-xs">({currency.symbol})</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-white">
                          {currency.nameAr}
                          {isBase && (
                            <span className="mr-2 text-[10px] px-2 py-0.5 rounded-full bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/30">
                              افتراضي
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            readOnly={isBase}
                            disabled={isBase}
                            value={isBase ? '1.00' : currentRate}
                            onChange={(e) =>
                              handleRateChange(currency.code, e.target.value)
                            }
                            className={`w-36 rounded-lg px-3 py-1.5 text-sm font-mono border focus:outline-none ${
                              isBase
                                ? 'bg-slate-900/70 border-slate-700 text-slate-400 cursor-not-allowed'
                                : 'bg-[#112240] border-[#C9A227]/35 text-white focus:border-[#C9A227]'
                            }`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleSaveRates}
                className="px-5 py-2.5 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold text-sm transition-colors cursor-pointer"
              >
                حفظ أسعار الصرف
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UnitsCurrenciesModal;
