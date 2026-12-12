import React, { useState } from "react";
import {
  DollarSign,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  ArrowRightLeft,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Calculator,
} from "lucide-react";
import { CurrencyCode, CurrencyInfo } from "../types/erp";
import { formatMoney, formatNumberOnly } from "../services/erpStorage";
import { BackButton } from "./common/BackButton";

interface CurrencySettingsViewProps {
  currencies: CurrencyInfo[];
  onUpdateExchangeRate: (currencyCode: CurrencyCode, newRateToUSD: number) => void;
  onExecuteForexRevaluation: () => void;
}

export const CurrencySettingsView: React.FC<CurrencySettingsViewProps> = ({
  currencies,
  onUpdateExchangeRate,
  onExecuteForexRevaluation,
}) => {
  const [editingCode, setEditingCode] = useState<CurrencyCode | null>(null);
  const [newRate, setNewRate] = useState<number>(0);

  const startEdit = (c: CurrencyInfo) => {
    setEditingCode(c.code);
    setNewRate(c.exchangeRateToUSD);
  };

  const handleSave = (code: CurrencyCode) => {
    if (newRate > 0) {
      onUpdateExchangeRate(code, newRate);
      setEditingCode(null);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in max-w-4xl mx-auto">
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 md:p-6 shadow-lg shadow-black/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#C9A227] shrink-0" />
            <h2 className="text-base font-bold text-white">إدارة أسعار الصرف وإعادة تقييم العملات الأجنبية (Forex Valuation)</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            دعم متكامل لازدواج أسعار الصرف في اليمن (صنعاء / عدن) مع معيار المحاسبة الدولي IAS 21
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onExecuteForexRevaluation}
            className="min-h-[40px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-all shadow-md active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <Calculator className="w-4 h-4" />
            <span>تشغيل قيد إعادة تقييم العملة (FAGL_FC_VAL)</span>
          </button>
          <BackButton variant="close" />
        </div>
      </div>

      {/* Live Exchange Rates Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {currencies.map((c) => (
          <div
            key={c.code}
            className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 md:p-6 shadow-lg shadow-black/20 space-y-4 hover:border-[#C9A227]/40 transition-all"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] flex items-center justify-center font-bold text-sm shrink-0">
                  {c.symbol}
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white">{c.name}</h3>
                  <div className="text-[10px] text-slate-400 font-mono">{c.code}</div>
                </div>
              </div>

              {c.isBase ? (
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40 font-bold whitespace-nowrap">
                  العملة المرجعية للنظام
                </span>
              ) : (
                <button
                  onClick={() => startEdit(c)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
                >
                  تعديل السعر
                </button>
              )}
            </div>

            {editingCode === c.code ? (
              <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 space-y-2">
                <label className="text-[11px] text-slate-400 font-semibold block">سعر الصرف مقابل 1 دولار أمريكي:</label>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <input
                    type="number"
                    step="any"
                    dir="ltr"
                    value={newRate}
                    onChange={(e) => setNewRate(parseFloat(e.target.value) || 0)}
                    className="w-full h-[40px] bg-[#112240] border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-3 text-slate-200 font-mono tabular-nums text-left font-bold"
                  />
                  <button
                    onClick={() => handleSave(c.code)}
                    className="min-h-[40px] px-4 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition cursor-pointer whitespace-nowrap"
                  >
                    حفظ
                  </button>
                  <button
                    onClick={() => setEditingCode(null)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-300 text-xs transition cursor-pointer whitespace-nowrap"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-400">سعر الصرف الحالي:</span>
                <span className="text-base font-extrabold text-emerald-400 font-mono tabular-nums">
                  $1 USD = {c.exchangeRateToUSD} {c.symbol}
                </span>
              </div>
            )}

            <div className="text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-1">
              <span>آخر تحديث: {c.lastUpdated}</span>
              <span className="text-sky-400">نظام التسعير المالي المباشر</span>
            </div>
          </div>
        ))}
      </div>

      {/* Regulatory IAS 21 Guideline Card */}
      <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 text-xs text-slate-300 space-y-2">
        <div className="flex items-center gap-2 font-bold text-[#C9A227]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>قواعد المعيار المحاسبي الدولي IAS 21 (آثار التغيرات في أسعار صرف العملات الأجنبية)</span>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          يتم تسجيل المعاملات بالعملة الأجنبية مبدئياً بسعر الصرف السائد في تاريخ المعاملة. وفي نهاية كل فترة مالية، تتم إعادة ترجمة البنود النقدية بالعملات الأجنبية باستخدام سعر الإقفال، وتُسجل فروق تقييم العملة (أرباح أو خسائر غير محققة) في قائمة الدخل لحساب "فروق صرف عملات أجنبية".
        </p>
      </div>
    </div>
  );
};
