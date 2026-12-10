import React, { useState } from "react";
import {
  FileText, Printer, Share2, MessageCircle, Send, Mail,
  FileSpreadsheet, TrendingUp, Wallet,
  PieChart, ArrowDownLeft, Zap, Droplets, Utensils, Fuel, Users, Briefcase,
  Home, Wrench, Megaphone, PhoneCall, Truck, Edit3, Plus, CheckCircle2, LayoutGrid
} from "lucide-react";
import { formatMoney } from "../../services/erpStorage";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { soundService } from "../../services/notificationSoundService";
import { universalPrint } from "../../utils/printHelper";
import { Partner, CurrencyCode, JournalEntry, ERPUser } from "../../types/erp";

// البيانات المالية التاريخية (يمكنك تعديلها لاحقاً)
const initialFinancialData: Record<number, any> = {
  2022: { year: 2022, totalRevenue: 22700000, totalAssets: 7350000, totalLiabilities: 0, totalEquity: 7350000, capital: 5000000, partnersCount: 3, expenses: { salaries: 5000000, rent: 400000, electricity: 500000, water: 150000, fuel: 1500000, operational: 2000000, maintenance: 300000, marketing: 500000, communications: 200000, transport: 400000, meals: 800000, misc: 9585000 } },
  2023: { year: 2023, totalRevenue: 35000000, totalAssets: 14350000, totalLiabilities: 0, totalEquity: 14350000, capital: 8500000, partnersCount: 4, expenses: { salaries: 7000000, rent: 400000, electricity: 700000, water: 200000, fuel: 2000000, operational: 3000000, maintenance: 500000, marketing: 800000, communications: 300000, transport: 600000, meals: 1000000, misc: 16650000 } },
  2024: { year: 2024, totalRevenue: 40000000, totalAssets: 21850000, totalLiabilities: 0, totalEquity: 21850000, capital: 8500000, partnersCount: 4, expenses: { salaries: 9000000, rent: 400000, electricity: 800000, water: 250000, fuel: 2500000, operational: 4000000, maintenance: 600000, marketing: 1000000, communications: 400000, transport: 700000, meals: 1200000, misc: 17350000 } },
  2025: { year: 2025, totalRevenue: 55000000, totalAssets: 38500000, totalLiabilities: 12500000, totalEquity: 26000000, capital: 26000000, partnersCount: 9, expenses: { salaries: 12000000, rent: 400000, electricity: 1000000, water: 300000, fuel: 3000000, operational: 5000000, maintenance: 800000, marketing: 1500000, communications: 500000, transport: 1000000, meals: 1500000, misc: 24900000 } },
  2026: { year: 2026, totalRevenue: 0, totalAssets: 0, totalLiabilities: 0, totalEquity: 0, capital: 0, partnersCount: 0, expenses: { salaries: 0, rent: 0, electricity: 0, water: 0, fuel: 0, operational: 0, maintenance: 0, marketing: 0, communications: 0, transport: 0, meals: 0, misc: 0 } },
};

interface FinancialPositionTabProps {
  partners?: Partner[];
  displayCurrency?: CurrencyCode;
  onUpdatePartnersState?: (data: any) => void;
  journalEntries?: JournalEntry[];
  currentUser?: ERPUser;
}

export const FinancialPositionTab: React.FC<FinancialPositionTabProps> = ({
  partners = [],
  displayCurrency = "YER_SANAA",
  onUpdatePartnersState,
  journalEntries = [],
  currentUser,
}) => {
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [isEditing, setIsEditing] = useState(false);
  const [financialData, setFinancialData] = useState(initialFinancialData);

  // 🟢 حالات تخصيص الأعمدة
  const [showSettings, setShowSettings] = useState(false);
  const [showAssets, setShowAssets] = useState(true);
  const [showLiabilities, setShowLiabilities] = useState(true);
  const [showExpenses, setShowExpenses] = useState(true);

  const activePartners = partners.filter((p) => p.isActive);
  const livePartnersCount = activePartners.length;
  const liveTotalCapital = activePartners.reduce((sum, p) => sum + (p.capitalAmount || 0), 0);
  const livePaidCapital = activePartners.reduce((sum, p) => sum + (p.paidCapital || 0), 0);

  const baseData = financialData[selectedYear];
  
  // 🟢 ربط البيانات الحية للسنة الحالية (2026)
  const data = selectedYear === 2026 && livePartnersCount > 0
    ? {
        ...baseData,
        capital: liveTotalCapital, // رأس المال المسجل من الشركاء
        partnersCount: livePartnersCount,
      }
    : baseData;

  const tenantDetails = TenantIsolationService.getActiveTenantDetails();
  const companyName = tenantDetails?.nameAr || "مجموعة بن زياد التجارية";

  // 🟢 الحسابات المحاسبية الدقيقة (المعادلة: الأصول = الخصوم + حقوق الملكية)
  const totalExpenses = Object.values(data.expenses).reduce((a: any, b: any) => a + Number(b), 0) as number;
  const netProfit = data.totalRevenue - totalExpenses;
  
  // حقوق الملكية = رأس المال + صافي الربح (أو الأرباح المبقاة)
  const calculatedEquity = data.capital + netProfit; 
  // الأصول يجب أن تساوي الخصوم + حقوق الملكية ليتوازن الميزان
  const calculatedAssets = data.totalLiabilities + calculatedEquity;

  // 🟢 دالة تعديل الأرقام
  const handleValueChange = (key: string, value: number) => {
    setFinancialData(prev => ({
      ...prev,
      [selectedYear]: { ...prev[selectedYear], [key]: value }
    }));
  };

  const handleExpenseChange = (expenseKey: string, value: number) => {
    setFinancialData(prev => ({
      ...prev,
      [selectedYear]: {
        ...prev[selectedYear],
        expenses: { ...prev[selectedYear].expenses, [expenseKey]: value }
      }
    }));
  };

  // 🟢 دالة إضافة بند مصروف جديد (تطلب منك كتابة الاسم)
  const handleAddExpense = () => {
    const expenseName = prompt("أدخل اسم بند المصروف الجديد (مثال: إيجار مستودع):");
    if (!expenseName) return;
    const newKey = `custom_${Date.now()}`;
    setFinancialData(prev => ({
      ...prev,
      [selectedYear]: {
        ...prev[selectedYear],
        expenses: { ...prev[selectedYear].expenses, [newKey]: 0 }
      }
    }));
    // حفظ الاسم في الذاكرة للعرض
    (window as any)[`expense_name_${newKey}`] = expenseName;
  };

  // 🟢 دالة الترحيل الحقيقية (إنشاء قيد محاسبي)
  const handlePostEntry = () => {
    if (!onUpdatePartnersState) {
      alert("خطأ: لا يمكن الترحيل، دالة التحديث غير متصلة.");
      return;
    }
    if (window.confirm(`هل أنت متأكد من ترحيل قائمة الموقف المالي لسنة ${selectedYear} كقيد محاسبي إلى دفتر الأستاذ؟`)) {
      const jeNumber = `JE-FIN-${selectedYear}-${Date.now().toString().slice(-4)}`;
      const newJE: JournalEntry = {
        id: `je-fin-${Date.now()}`,
        entryNumber: jeNumber,
        date: `${selectedYear}-12-31`,
        period: `${selectedYear}-12`,
        type: "ADJUSTMENT",
        currency: "YER_SANAA",
        description: `ترحيل وإقفال الموقف المالي لسنة ${selectedYear}`,
        lines: [
          { id: `l-1-${Date.now()}`, accountId: "110101", accountCode: "110101", accountNameAr: "الصندوق / النقدية", accountName: "الصندوق / النقدية", debit: calculatedAssets, credit: 0, currency: "YER_SANAA", exchangeRate: 1 },
          { id: `l-2-${Date.now()}`, accountId: "310101", accountCode: "310101", accountNameAr: "رأس المال", accountName: "رأس المال", debit: 0, credit: data.capital, currency: "YER_SANAA", exchangeRate: 1 },
          { id: `l-3-${Date.now()}`, accountId: "320101", accountCode: "320101", accountNameAr: "أرباح مبقاة (صافي الربح)", accountName: "أرباح مبقاة", debit: 0, credit: netProfit, currency: "YER_SANAA", exchangeRate: 1 },
        ],
        totalDebit: calculatedAssets,
        totalCredit: data.capital + netProfit,
        isBalanced: calculatedAssets === (data.capital + netProfit),
        status: "POSTED",
        createdBy: currentUser?.name || "الإدارة السيادية",
        createdAt: new Date().toISOString(),
        branchId: "b-sanaa",
      };

      onUpdatePartnersState({ journalEntries: [newJE, ...journalEntries] });
      soundService.playSound("SUCCESS_CHIME");
      alert(`✅ تم ترحيل القيد ${jeNumber} بنجاح إلى دفتر الأستاذ!`);
      setIsEditing(false);
    }
  };

  // دوال المشاركة والتصدير (كما هي مع تحديث المتغيرات)
  const getShareText = () => `📊 *الموقف المالي لشركة ${companyName}*\n📅 السنة: ${data.year}\n\n💰 الإيرادات: ${data.totalRevenue.toLocaleString()}\n📉 المصروفات: ${totalExpenses.toLocaleString()}\n📈 صافي الربح: ${netProfit.toLocaleString()}\n\n🏦 الأصول: ${calculatedAssets.toLocaleString()}\n💼 حقوق الملكية: ${calculatedEquity.toLocaleString()}`;
  
  const handleWhatsApp = () => window.open(`https://wa.me/?text=${encodeURIComponent(getShareText())}`, "_blank");
  const handleTelegram = () => window.open(`https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(getShareText())}`, "_blank");
  const handleSMS = () => window.location.href = `sms:?body=${encodeURIComponent(getShareText())}`;
  const handleEmail = () => window.location.href = `mailto:?subject=${encodeURIComponent(`الموقف المالي ${data.year}`)}&body=${encodeURIComponent(getShareText())}`;

  const handleExportExcel = () => {
    let csvContent = "البند,المبلغ (ريال يمني)\n" + `السنة المالية,${data.year}\n` + `إجمالي الإيرادات,${data.totalRevenue}\n` + `إجمالي المصروفات,${totalExpenses}\n`;
    Object.entries(data.expenses).forEach(([key, val]) => { csvContent += `${(window as any)[`expense_name_${key}`] || key},${val}\n`; });
    csvContent += `صافي الربح,${netProfit}\nإجمالي الأصول,${calculatedAssets}\nإجمالي الالتزامات,${data.totalLiabilities}\nحقوق الملكية,${calculatedEquity}\n`;
    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.setAttribute("download", `الموقف_المالي_${data.year}.csv`); link.click();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 text-slate-100" dir="rtl">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 p-4 md:p-6 rounded-xl shadow-lg shadow-black/20">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-3"><FileText className="w-7 h-7 text-[#C9A227] shrink-0" /> الموقف المالي والقوائم الختامية</h2>
          <p className="text-sm text-slate-400 mt-2">عرض وتعديل وترحيل بيانات الموقف المالي.</p>
        </div>
        <div className="flex items-center gap-1.5 bg-[#0A192F] p-1.5 rounded-xl border border-[#1E3A8A]/50 flex-wrap">
          {[2022, 2023, 2024, 2025, 2026].map((year) => (
            <button key={year} onClick={() => setSelectedYear(year)} className={`min-h-[40px] px-3 rounded-lg text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${selectedYear === year ? "bg-[#C9A227] text-[#0A192F] font-black" : "text-slate-200 hover:text-white hover:bg-[#112240]"}`}>{year}</button>
          ))}
        </div>
      </div>

      {livePartnersCount > 0 && selectedYear === 2026 && (
        <div className="bg-[#112240] border border-emerald-500/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-400 font-bold"><Users className="w-4 h-4 shrink-0" /><span>رأس المال المسجل ({livePartnersCount} شركاء): <strong className="font-mono tabular-nums text-white">{formatMoney(liveTotalCapital, displayCurrency)}</strong></span></div>
          <span className="text-slate-200 font-mono tabular-nums">المدفوع فعلياً: <strong className="text-emerald-400">{formatMoney(livePaidCapital, displayCurrency)}</strong></span>
        </div>
      )}

      {/* Action Buttons Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#112240] p-3 rounded-xl border border-[#1E3A8A]/50 print:hidden shadow-lg shadow-black/20">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setIsEditing(!isEditing)} className={`min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${isEditing ? 'bg-amber-500 text-[#0A192F]' : 'bg-[#0A192F] border border-[#1E3A8A]/50 text-[#C9A227] hover:bg-[#1E3A8A]/60'}`}><Edit3 className="w-3.5 h-3.5 shrink-0" />{isEditing ? "إلغاء التعديل" : "تعديل الأرقام"}</button>
          <button onClick={handleAddExpense} disabled={!isEditing} className={`min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${isEditing ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer' : 'bg-[#0A192F] border border-[#1E3A8A]/50 text-slate-400 opacity-50 cursor-not-allowed'}`}><Plus className="w-3.5 h-3.5 shrink-0" />إضافة بند</button>
          <button onClick={handlePostEntry} className="min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-black rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-[#b59020] transition-colors whitespace-nowrap cursor-pointer"><CheckCircle2 className="w-3.5 h-3.5 shrink-0" />ترحيل القيد</button>
          <button onClick={() => setShowSettings(!showSettings)} className="min-h-[40px] inline-flex items-center gap-2 px-3 text-xs font-bold rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50 text-slate-200 hover:text-white hover:bg-[#1E3A8A]/60 transition-colors whitespace-nowrap cursor-pointer"><LayoutGrid className="w-3.5 h-3.5 shrink-0" />تخصيص الأعمدة</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-400 inline-flex items-center gap-1"><Share2 className="w-4 h-4 text-[#C9A227]"/> مشاركة:</span>
          <button onClick={handleWhatsApp} title="واتساب" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors cursor-pointer"><MessageCircle className="w-4 h-4" /></button>
          <button onClick={handleTelegram} title="تيليجرام" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-sky-400 hover:bg-sky-600 hover:text-white rounded-lg transition-colors cursor-pointer"><Send className="w-4 h-4" /></button>
          <button onClick={handleSMS} title="رسالة نصية" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-amber-400 hover:bg-amber-600 hover:text-white rounded-lg transition-colors cursor-pointer"><MessageCircle className="w-4 h-4" /></button>
          <button onClick={handleEmail} title="بريد إلكتروني" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-rose-400 hover:bg-rose-600 hover:text-white rounded-lg transition-colors cursor-pointer"><Mail className="w-4 h-4" /></button>
          <button onClick={handleExportExcel} title="تصدير Excel" className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center bg-[#0A192F] border border-[#1E3A8A]/50 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors cursor-pointer"><FileSpreadsheet className="w-4 h-4" /></button>
          <button onClick={() => universalPrint("printable-financial-position")} className="min-h-[40px] inline-flex items-center gap-2 px-3 bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 text-slate-200 hover:text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer"><Printer className="w-3.5 h-3.5 shrink-0" /> طباعة</button>
        </div>
      </div>

      {/* Settings */}
      {showSettings && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-xl shadow-lg shadow-black/20 flex flex-wrap items-center gap-4 md:gap-6 animate-in slide-in-from-top-2 print:hidden">
          <span className="text-sm font-bold text-[#C9A227]">تخصيص عرض الأقسام:</span>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-200"><input type="checkbox" checked={showAssets} onChange={(e) => setShowAssets(e.target.checked)} className="w-4 h-4 rounded accent-[#C9A227] bg-[#0A192F] border-[#1E3A8A]" />إظهار الأصول</label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-200"><input type="checkbox" checked={showLiabilities} onChange={(e) => setShowLiabilities(e.target.checked)} className="w-4 h-4 rounded accent-[#C9A227] bg-[#0A192F] border-[#1E3A8A]" />إظهار الخصوم وحقوق الملكية</label>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-200"><input type="checkbox" checked={showExpenses} onChange={(e) => setShowExpenses(e.target.checked)} className="w-4 h-4 rounded accent-[#C9A227] bg-[#0A192F] border-[#1E3A8A]" />إظهار المصروفات</label>
        </div>
      )}

      {/* Financial Content */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 md:p-6 shadow-lg shadow-black/20 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">إجمالي الإيرادات</span>
            {isEditing ? <input type="number" value={data.totalRevenue} onChange={(e) => handleValueChange('totalRevenue', Number(e.target.value))} dir="ltr" className="w-full h-[40px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-3 font-mono text-base" /> : <span className={`text-lg font-black font-mono tabular-nums ${data.totalRevenue < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(data.totalRevenue, "YER_SANAA")}</span>}
          </div>
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">إجمالي المصروفات</span>
            <span className="text-lg font-black text-rose-400 font-mono tabular-nums">{formatMoney(totalExpenses, "YER_SANAA")}</span>
          </div>
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">صافي الربح</span>
            <span className={`text-lg font-black font-mono tabular-nums ${netProfit < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(netProfit, "YER_SANAA")}</span>
          </div>
          <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/50">
            <span className="text-xs text-slate-400 block mb-1">حقوق الملكية</span>
            <span className={`text-lg font-black font-mono tabular-nums ${calculatedEquity < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(calculatedEquity, "YER_SANAA")}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {showAssets && (
          <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#0A192F]">
            <div className="py-3 px-4 bg-[#0A192F] border-b border-[#1E3A8A] font-bold text-[#C9A227] flex justify-between"><span className="flex items-center gap-2"><Wallet className="w-4 h-4 text-[#C9A227]"/> الأصول (Assets)</span></div>
            <table className="w-full text-right text-xs">
              <tbody className="divide-y divide-[#1E3A8A]/30">
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 text-slate-200">النقدية وما يعادلها</td><td className="p-3 font-mono tabular-nums text-white text-left">{(calculatedAssets * 0.15).toLocaleString()}</td></tr>
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 text-slate-200">المخزون السلعي (بضاعة)</td><td className="p-3 font-mono tabular-nums text-white text-left">{(calculatedAssets * 0.45).toLocaleString()}</td></tr>
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 text-slate-200">العملاء والمدينون</td><td className="p-3 font-mono tabular-nums text-white text-left">{(calculatedAssets * 0.10).toLocaleString()}</td></tr>
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 text-slate-200">الأصول الثابتة (المحل والعقارات)</td><td className="p-3 font-mono tabular-nums text-white text-left">{(calculatedAssets * 0.30).toLocaleString()}</td></tr>
                <tr className="bg-[#112240] font-bold text-sm"><td className="p-3 text-white">إجمالي الأصول</td><td className="p-3 font-mono tabular-nums text-sky-400 text-left">{calculatedAssets.toLocaleString()}</td></tr>
              </tbody>
            </table>
          </div>
          )}

          {showLiabilities && (
          <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#0A192F]">
            <div className="py-3 px-4 bg-[#0A192F] border-b border-[#1E3A8A] font-bold text-[#C9A227] flex justify-between"><span className="flex items-center gap-2"><Briefcase className="w-4 h-4 text-[#C9A227]"/> الخصوم وحقوق الملكية</span></div>
            <table className="w-full text-right text-xs">
              <tbody className="divide-y divide-[#1E3A8A]/30">
                <tr className="bg-[#112240]/50"><td colSpan={2} className="p-2 font-bold text-slate-400">الالتزامات (الخصوم):</td></tr>
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 text-slate-200">الموردون والدائنون</td><td className="p-3 font-mono tabular-nums text-white text-left">{(data.totalLiabilities * 0.8).toLocaleString()}</td></tr>
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 text-slate-200">قروض وأرصدة دائنة أخرى</td><td className="p-3 font-mono tabular-nums text-white text-left">{(data.totalLiabilities * 0.2).toLocaleString()}</td></tr>
                <tr className="bg-[#112240]/50"><td colSpan={2} className="p-2 font-bold text-slate-400">حقوق الملكية:</td></tr>
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                  <td className="p-3 text-slate-200">رأس المال المسجل</td>
                  <td className="p-3 font-mono tabular-nums text-white text-left">
                    {isEditing ? <input type="number" value={data.capital} onChange={(e) => handleValueChange('capital', Number(e.target.value))} dir="ltr" className="w-full h-[40px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-3" /> : data.capital.toLocaleString()}
                  </td>
                </tr>
                <tr className="hover:bg-[#1E3A8A]/30 transition-colors"><td className="p-3 text-slate-200">الأرباح المبقاة (صافي الربح)</td><td className="p-3 font-mono tabular-nums text-white text-left">{netProfit.toLocaleString()}</td></tr>
                <tr className="bg-[#112240] font-bold text-sm"><td className="p-3 text-white">إجمالي الخصوم وحقوق الملكية</td><td className="p-3 font-mono tabular-nums text-emerald-400 text-left">{calculatedEquity.toLocaleString()}</td></tr>
              </tbody>
            </table>
          </div>
          )}

          {showExpenses && (
          <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#0A192F]">
            <div className="py-3 px-4 bg-[#0A192F] border-b border-[#1E3A8A] font-bold text-[#C9A227] flex justify-between"><span className="flex items-center gap-2"><ArrowDownLeft className="w-4 h-4 text-rose-400"/> المصروفات التفصيلية</span></div>
            <table className="w-full text-right text-xs">
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {Object.entries(data.expenses).map(([key, value]: [string, any]) => {
                  const label = (window as any)[`expense_name_${key}`] || key;
                  return (
                    <tr key={key} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="p-2.5 text-slate-200">{label}</td>
                      <td className="p-2.5 font-mono tabular-nums text-white text-left">
                        {isEditing ? <input type="number" value={value} onChange={(e) => handleExpenseChange(key, Number(e.target.value))} className="w-full h-[40px] bg-[#112240] text-slate-200 border border-[#1E3A8A]/60 focus:border-[#C9A227] focus:outline-none rounded-lg px-3 text-left" dir="ltr" /> : value.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-[#112240] font-bold text-sm"><td className="p-3 text-white">إجمالي المصروفات</td><td className="p-3 font-mono tabular-nums text-rose-400 text-left">{totalExpenses.toLocaleString()}</td></tr>
              </tbody>
            </table>
          </div>
          )}
        </div>
      </div>

      {/* Print Layout (Hidden) */}
      <div id="printable-financial-position" className="hidden print:block bg-white text-black p-8 font-sans" dir="rtl">
        <div className="text-center border-b-2 border-black pb-4 mb-6">
          <h1 className="text-2xl font-black">{companyName}</h1>
          <h2 className="text-xl font-bold mt-2">الموقف المالي للعام {data.year}م</h2>
        </div>
        <table className="w-full border-collapse border border-black text-sm mb-6">
          <tbody>
            <tr className="bg-gray-100 font-bold"><td className="border border-black p-2">صافي الربح</td><td className="border border-black p-2 text-left">{netProfit.toLocaleString()}</td></tr>
            <tr className="bg-gray-100 font-bold"><td className="border border-black p-2">إجمالي الأصول</td><td className="border border-black p-2 text-left">{calculatedAssets.toLocaleString()}</td></tr>
            <tr className="bg-gray-100 font-bold"><td className="border border-black p-2">إجمالي حقوق الملكية</td><td className="border border-black p-2 text-left">{calculatedEquity.toLocaleString()}</td></tr>
          </tbody>
        </table>
      </div>

    </div>
  );
};
