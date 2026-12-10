import React, { useState, useEffect, useMemo } from "react";
import {
  CalendarClock, Save, Search, RefreshCw, CheckCircle2, Download,
  Users, Zap, AlertCircle, TrendingUp, DollarSign, FileSpreadsheet
} from "lucide-react";
import { Customer, CurrencyCode } from "../types/erp";
import { formatMoney } from "../services/erpStorage";

interface ARPaymentTermsTabProps {
  customers: Customer[];
  displayCurrency: CurrencyCode;
}

// 🟢 خيارات شروط الدفع القياسية
const PAYMENT_TERM_OPTIONS = [
  { value: 0, label: "الدفع الفوري (COD)" },
  { value: 15, label: "Net 15 — خلال 15 يوم" },
  { value: 30, label: "Net 30 — خلال 30 يوم" },
  { value: 45, label: "Net 45 — خلال 45 يوم" },
  { value: 60, label: "Net 60 — خلال 60 يوم" },
  { value: 90, label: "Net 90 — خلال 90 يوم" },
];

const STORAGE_KEY = "medo_payment_terms";

// 🟢 1) حماية getStoredPaymentTerms من "null" و getPaymentTermDaysForCustomer
export const getStoredPaymentTerms = (): Record<string, number> => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return {};
    const parsed = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    // 🟢 حماية إضافية: التأكد من أن كل القيم أرقام
    const safeTerms: Record<string, number> = {};
    Object.entries(parsed).forEach(([key, val]) => {
      const numVal = Number(val);
      if (!isNaN(numVal)) safeTerms[key] = numVal;
    });
    return safeTerms;
  } catch {
    return {};
  }
};

export const getPaymentTermDaysForCustomer = (customer?: Customer | null): number => {
  if (!customer?.id) return 30;
  try {
    const terms = getStoredPaymentTerms();
    return terms[customer.id] ?? (customer as any).paymentTermDays ?? 30;
  } catch {
    return 30;
  }
};

export const ARPaymentTermsTab: React.FC<ARPaymentTermsTabProps> = ({
  customers = [],
  displayCurrency = 'YER_SANAA',
}) => {
  // 🟢 2) المصفوفات الآمنة
  const safeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];

  const [paymentTerms, setPaymentTerms] = useState<Record<string, number>>({});
  const [searchTerm, setSearchTerm] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 🟢 تحميل الشروط عند الفتح (مع حماية من null)
  useEffect(() => {
    try {
      setPaymentTerms(getStoredPaymentTerms());
    } catch {
      setPaymentTerms({});
    }
  }, []);

  const handleTermChange = (customerId: string, days: number) => {
    setPaymentTerms(prev => ({ ...(prev || {}), [customerId]: days }));
    setHasChanges(true);
  };

  const handleSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(paymentTerms || {}));
      setHasChanges(false);
      setSuccessMessage(`✅ تم حفظ شروط الدفع لـ ${Object.keys(paymentTerms || {}).length} عميل`);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      alert("حدث خطأ أثناء الحفظ");
    }
  };

  // 🟢 3) استخدام safeCustomers في الدوال المساعدة
  const handleApplyToAll = (days: number) => {
    const newTerms: Record<string, number> = {};
    safeCustomers.forEach(c => { if (c?.id) newTerms[c.id] = days; });
    setPaymentTerms(newTerms);
    setHasChanges(true);
  };

  const handleReset = () => {
    if (confirm("هل تريد إعادة تعيين جميع شروط الدفع إلى 30 يوم؟")) {
      const newTerms: Record<string, number> = {};
      safeCustomers.forEach(c => { if (c?.id) newTerms[c.id] = 30; });
      setPaymentTerms(newTerms);
      setHasChanges(true);
    }
  };

  const handleExportCSV = () => {
    const headers = "اسم العميل,الكود,الرصيد الحالي,شروط الدفع (يوم),تاريخ الاستحقاق المتوقع\n";
    const rows = safeCustomers.map(c => {
      const days = paymentTerms[c?.id] ?? 30;
      const balance = c?.currentBalance || 0;
      return `"${c?.nameAr || ""}","${c?.id || ""}","${balance}","${days}","${days === 0 ? 'فوري' : `+${days} يوم`}"`;
    }).join("\n");
    const blob = new Blob(["\uFEFF" + headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.setAttribute("download", "Payment_Terms.csv"); document.body.appendChild(link); link.click(); document.body.removeChild(link);
  };

  // 🟢 4) حماية filteredCustomers و stats
  const filteredCustomers = useMemo(() => {
    if (!searchTerm.trim()) return safeCustomers;
    const term = searchTerm.trim().toLowerCase();
    return safeCustomers.filter(c =>
      (c?.nameAr || "").toLowerCase().includes(term) ||
      (c?.id || "").toLowerCase().includes(term)
    );
  }, [safeCustomers, searchTerm]);

  const stats = useMemo(() => {
    const counts: Record<number, number> = { 0: 0, 15: 0, 30: 0, 45: 0, 60: 0, 90: 0 };
    let custom = 0;
    Object.values(paymentTerms || {}).forEach(days => {
      if (counts[days] !== undefined) counts[days]++;
      else custom++;
    });
    return { counts, custom, total: safeCustomers.length };
  }, [paymentTerms, safeCustomers.length]);

  return (
    <div className="space-y-6 text-slate-100" dir="rtl">

      {/* Success Message */}
      {successMessage && (
        <div className="p-4 bg-emerald-950/90 border border-emerald-500/50 rounded-2xl text-sm font-bold text-emerald-300 flex items-center gap-3 shadow-xl animate-in slide-in-from-top-3">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Info Banner */}
      <div className="bg-gradient-to-r from-blue-950 to-[#112240] border border-blue-500/40 rounded-2xl p-4 flex items-start gap-3">
        <CalendarClock className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
        <div className="flex-1">
          <h4 className="text-sm font-bold text-white">شروط الدفع (Payment Terms)</h4>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            تحديد شروط الدفع لكل عميل يؤثر مباشرة على حساب <strong className="text-amber-400">تاريخ الاستحقاق</strong> في
            تقرير أعمار الديون (Aging Report). كل عميل بشروط مختلفة = تحليل دقيق للفواتير المتأخرة.
          </p>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">إجمالي العملاء</span>
          <span className="text-xl font-black text-white font-mono">{stats.total}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">Net 30 (الافتراضي)</span>
          <span className="text-xl font-black text-blue-400 font-mono">{stats.counts[30] || 0}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">الدفع الفوري (COD)</span>
          <span className="text-xl font-black text-emerald-400 font-mono">{stats.counts[0] || 0}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">شروط مخصصة</span>
          <span className="text-xl font-black text-amber-400 font-mono">{stats.custom}</span>
        </div>
      </div>

      {/* Quick Apply Buttons */}
      <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-2xl p-4">
        <h4 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" /> تطبيق سريع على كل العملاء
        </h4>
        <div className="flex flex-wrap gap-2">
          {PAYMENT_TERM_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => handleApplyToAll(opt.value)}
              className="px-3 py-2 bg-[#112240] border border-[#1E3A8A] text-slate-300 hover:text-white hover:bg-[#1E3A8A] rounded-xl text-xs font-bold transition-colors"
            >
              {opt.label}
            </button>
          ))}
          <button
            onClick={handleReset}
            className="px-3 py-2 bg-amber-950/40 border border-amber-700/50 text-amber-300 hover:bg-amber-900/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> إعادة تعيين
          </button>
        </div>
      </div>

      {/* Search + Actions */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute right-3 top-3 text-slate-500" />
          <input
            type="text"
            placeholder="بحث بالاسم أو الكود..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 bg-[#112240] border border-[#1E3A8A] text-slate-300 hover:text-white hover:bg-[#1E3A8A] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" /> تصدير
          </button>
          <button
            onClick={handleSave}
            disabled={!hasChanges}
            className={`px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all ${
              hasChanges
                ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20"
                : "bg-slate-800 text-slate-500 cursor-not-allowed"
            }`}
          >
            <Save className="w-4 h-4" /> {hasChanges ? "حفظ التغييرات" : "محفوظ"}
          </button>
        </div>
      </div>

      {/* Customers Table */}
      <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs min-w-[700px]">
            <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3 font-bold">العميل</th>
                <th className="p-3 font-bold">الرصيد الحالي</th>
                <th className="p-3 font-bold">شروط الدفع</th>
                <th className="p-3 font-bold">تاريخ الاستحقاق المتوقع</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {filteredCustomers.length === 0 ? (
                <tr><td colSpan={4} className="p-8 text-center text-slate-500">لا توجد نتائج</td></tr>
              ) : filteredCustomers.map(customer => {
                // 🟢 5) حماية صفوف الجدول
                const currentDays = paymentTerms[customer?.id] ?? 30;
                const balance = customer?.currentBalance || 0;
                return (
                  <tr key={customer.id} className="hover:bg-[#0A192F]/60 transition-colors">
                    <td className="p-3">
                      <div className="font-bold text-white">{customer?.nameAr || "عميل"}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{customer?.id}</div>
                    </td>
                    <td className="p-3">
                      <span className={`font-mono font-bold ${balance > 0 ? "text-rose-400" : "text-slate-500"}`}>
                        {formatMoney(balance, displayCurrency)}
                      </span>
                    </td>
                    <td className="p-3">
                      <select
                        value={currentDays}
                        onChange={(e) => handleTermChange(customer?.id || "", Number(e.target.value))}
                        className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 min-w-[180px]"
                      >
                        {PAYMENT_TERM_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                        {!PAYMENT_TERM_OPTIONS.some(o => o.value === currentDays) && (
                          <option value={currentDays}>مخصص — {currentDays} يوم</option>
                        )}
                      </select>
                    </td>
                    <td className="p-3">
                      {currentDays === 0 ? (
                        <span className="px-2 py-1 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                          فوري
                        </span>
                      ) : (
                        <span className="text-slate-300 text-xs font-mono">
                          +{currentDays} يوم من تاريخ الفاتورة
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer Note */}
      <div className="p-3 bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <p className="text-[11px] text-slate-400 leading-relaxed">
          <strong className="text-slate-300">ملاحظة:</strong> شروط الدفع تُحفظ محلياً في المتصفح (localStorage) وتُستخدم
          تلقائياً في حساب <strong className="text-amber-400">تاريخ الاستحقاق</strong> لكل فاتورة داخل تقرير أعمار الديون.
        </p>
      </div>

    </div>
  );
};
