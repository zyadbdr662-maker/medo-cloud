import React, { useState, useMemo } from "react";
import { FileText, Plus, Search, X, CheckCircle2, TrendingUp, TrendingDown, DollarSign, AlertCircle } from "lucide-react";
import { Customer, Invoice, CurrencyCode, ERPState } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { SmartCustomerSearch } from "./SmartCustomerSearch";

interface ARCreditDebitMemosProps {
  customers: Customer[];
  invoices: Invoice[];
  displayCurrency: CurrencyCode;
  onSaveInvoice?: (invoice: Invoice) => void;
  onUpdateErpState?: (partial: Partial<ERPState> | ((prev: ERPState) => Partial<ERPState>)) => void;
}

export const ARCreditDebitMemos: React.FC<ARCreditDebitMemosProps> = ({
  customers = [],
  invoices = [],
  displayCurrency = "YER_SANAA",
  onSaveInvoice,
  onUpdateErpState,
}) => {
  // 🟢 حماية المصفوفات
  const safeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];
  const safeInvoices = Array.isArray(invoices) ? invoices.filter(Boolean) : [];

  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | "CREDIT_MEMO" | "DEBIT_MEMO">("ALL");
  const [filterCustomer, setFilterCustomer] = useState<string>("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [formData, setFormData] = useState({
    customerId: "",
    type: "CREDIT_MEMO" as "CREDIT_MEMO" | "DEBIT_MEMO",
    amount: 0,
    date: new Date().toISOString().split("T")[0],
    reason: "",
    notes: "",
  });

  // 🟢 فلترة الإشعارات
  const memos = useMemo(() => {
    return safeInvoices.filter(inv => {
      const t = (inv as any)?.type;
      return t === "CREDIT_MEMO" || t === "DEBIT_MEMO";
    }).sort((a, b) => (new Date(b.date || 0).getTime() || 0) - (new Date(a.date || 0).getTime() || 0));
  }, [safeInvoices]);

  const filteredMemos = useMemo(() => {
    return memos.filter(memo => {
      const matchCustomer = filterCustomer === "ALL" || memo.customerId === filterCustomer;
      const matchType = filterType === "ALL" || (memo as any).type === filterType;
      const customerName = safeCustomers.find(c => c.id === memo.customerId)?.nameAr || "";
      const matchSearch = !searchTerm.trim() || 
        (memo.invoiceNumber || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (memo as any).reason?.toLowerCase().includes(searchTerm.toLowerCase());
      
      return matchCustomer && matchType && matchSearch;
    });
  }, [memos, filterCustomer, filterType, searchTerm, safeCustomers]);

  // 🟢 الحسابات
  const totalCredit = memos.filter(m => (m as any).type === "CREDIT_MEMO").reduce((s, m) => s + (m.totalAmount || 0), 0);
  const totalDebit = memos.filter(m => (m as any).type === "DEBIT_MEMO").reduce((s, m) => s + (m.totalAmount || 0), 0);
  const netImpact = totalDebit - totalCredit;

  const handleSave = () => {
    if (!formData.customerId || formData.amount <= 0 || !formData.reason) {
      alert("يرجى إكمال جميع الحقول الإلزامية");
      return;
    }

    const customer = safeCustomers.find(c => c.id === formData.customerId);
    if (!customer) return;

    // 🟢 إنشاء إشعار جديد كـ Invoice
    const newMemo: Invoice = {
      id: `memo-${Date.now()}`,
      invoiceNumber: `${formData.type === "CREDIT_MEMO" ? "CN" : "DN"}-${Date.now().toString().slice(-6)}`,
      customerId: formData.customerId,
      customerName: customer.nameAr,
      type: formData.type as any, // Cast to any to avoid types/erp.ts error
      date: formData.date,
      totalAmount: formData.amount,
      remainingAmount: formData.amount,
      paidAmount: 0,
      status: "PAID",
      currency: displayCurrency,
      notes: `السبب: ${formData.reason} | ${formData.notes}`,
      reason: formData.reason, // Extended field
    } as any;

    if (typeof onSaveInvoice === "function") {
      onSaveInvoice(newMemo);
    }

    // 🟢 تحديث رصيد العميل
    if (onUpdateErpState) {
      onUpdateErpState(prev => {
        const updatedCustomers = (prev.customers || []).map(c => {
          if (c.id === formData.customerId) {
            const adjustment = formData.type === "CREDIT_MEMO" ? -formData.amount : formData.amount;
            return { ...c, currentBalance: Math.max(0, (c.currentBalance || 0) + adjustment) };
          }
          return c;
        });
        return { customers: updatedCustomers };
      });
    }

    setIsModalOpen(false);
    setFormData({
      customerId: "",
      type: "CREDIT_MEMO",
      amount: 0,
      date: new Date().toISOString().split("T")[0],
      reason: "",
      notes: "",
    });
  };

  return (
    <div className="space-y-6 text-slate-100" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E3A8A]/50 pb-5">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-blue-500 flex items-center justify-center text-white shadow-lg">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">إشعارات الدائن والمدين</h1>
            <p className="text-xs text-slate-400 mt-1">إدارة التعديلات المالية على أرصدة العملاء (Credit / Debit Memos)</p>
          </div>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg">
          <Plus className="w-4 h-4" /> إضافة إشعار جديد
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md flex items-center justify-between">
          <div><span className="text-xs text-slate-400 block mb-1">إجمالي الإشعارات الدائنة (تخفيض)</span><span className="text-2xl font-black text-emerald-400 font-mono">{formatMoney(totalCredit, displayCurrency)}</span></div>
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400"><TrendingDown className="w-6 h-6" /></div>
        </div>
        <div className="p-5 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md flex items-center justify-between">
          <div><span className="text-xs text-slate-400 block mb-1">إجمالي الإشعارات المدينة (زيادة)</span><span className="text-2xl font-black text-rose-400 font-mono">{formatMoney(totalDebit, displayCurrency)}</span></div>
          <div className="w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-400"><TrendingUp className="w-6 h-6" /></div>
        </div>
        <div className="p-5 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md flex items-center justify-between">
          <div><span className="text-xs text-slate-400 block mb-1">صافي التأثير على الذمم</span><span className={`text-2xl font-black font-mono ${netImpact >= 0 ? "text-blue-400" : "text-amber-400"}`}>{formatMoney(netImpact, displayCurrency)}</span></div>
          <div className="w-12 h-12 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400"><DollarSign className="w-6 h-6" /></div>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 absolute right-3 top-3 text-slate-500" />
            <input type="text" placeholder="بحث بالرقم، العميل، أو السبب..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500" />
          </div>
          <select value={filterCustomer} onChange={(e) => setFilterCustomer(e.target.value)} className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none">
            <option value="ALL">كل العملاء</option>
            {safeCustomers.map(c => <option key={c.id} value={c.id}>{c.nameAr || "عميل"}</option>)}
          </select>
          <select value={filterType} onChange={(e) => setFilterType(e.target.value as any)} className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none">
            <option value="ALL">كل الأنواع</option>
            <option value="CREDIT_MEMO">إشعار دائن</option>
            <option value="DEBIT_MEMO">إشعار مدين</option>
          </select>
        </div>
      </div>

      <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
              <tr>
                <th className="p-4 font-bold">النوع</th>
                <th className="p-4 font-bold">الرقم</th>
                <th className="p-4 font-bold">التاريخ</th>
                <th className="p-4 font-bold">العميل</th>
                <th className="p-4 font-bold">المبلغ</th>
                <th className="p-4 font-bold">السبب / الملاحظات</th>
                <th className="p-4 font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {filteredMemos.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-500">لا توجد إشعارات مسجلة</td></tr>
              ) : filteredMemos.map(memo => {
                const customerName = safeCustomers.find(c => c.id === memo.customerId)?.nameAr || memo.customerName || "عميل";
                const isCredit = (memo as any).type === "CREDIT_MEMO";
                return (
                  <tr key={memo.id} className="hover:bg-[#0A192F]/60 transition-colors">
                    <td className="p-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold border ${isCredit ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" : "bg-rose-500/20 text-rose-400 border-rose-500/30"}`}>
                        {isCredit ? <TrendingDown className="w-3.5 h-3.5"/> : <TrendingUp className="w-3.5 h-3.5"/>}
                        {isCredit ? "دائن" : "مدين"}
                      </span>
                    </td>
                    <td className="p-4 font-mono text-white">{memo.invoiceNumber}</td>
                    <td className="p-4 font-mono text-slate-400">{memo.date}</td>
                    <td className="p-4 font-bold text-white">{customerName}</td>
                    <td className={`p-4 font-mono font-bold ${isCredit ? "text-emerald-400" : "text-rose-400"}`}>{formatMoney(Number(memo.totalAmount) || 0, memo.currency || displayCurrency)}</td>
                    <td className="p-4 text-slate-300 text-xs max-w-xs truncate" title={memo.notes}>{(memo as any).reason || "-"} | {memo.notes || ""}</td>
                    <td className="p-4"><span className="px-2 py-1 rounded bg-blue-500/20 text-blue-400 text-[10px] font-bold border border-blue-500/30">مطبق</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-lg shadow-2xl my-8">
            <div className="p-4 border-b border-[#1E3A8A] flex justify-between items-center bg-[#0A192F]">
              <h3 className="font-bold text-white flex items-center gap-2"><FileText className="w-4 h-4 text-blue-400"/> إضافة إشعار جديد</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white"><X className="w-4 h-4"/></button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">نوع الإشعار</label>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setFormData({...formData, type: "CREDIT_MEMO"})} className={`py-2 rounded-xl text-sm font-bold border transition-colors ${formData.type === "CREDIT_MEMO" ? "bg-emerald-600 border-emerald-500 text-white" : "bg-[#0A192F] border-[#1E3A8A] text-slate-400 hover:text-white"}`}>إشعار دائن (تخفيض)</button>
                  <button onClick={() => setFormData({...formData, type: "DEBIT_MEMO"})} className={`py-2 rounded-xl text-sm font-bold border transition-colors ${formData.type === "DEBIT_MEMO" ? "bg-rose-600 border-rose-500 text-white" : "bg-[#0A192F] border-[#1E3A8A] text-slate-400 hover:text-white"}`}>إشعار مدين (زيادة)</button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">العميل *</label>
                <SmartCustomerSearch
                  customers={safeCustomers}
                  selectedCustomerId={formData.customerId}
                  onSelectCustomer={(id) => setFormData({...formData, customerId: id})}
                  placeholder="ابحث عن العميل بالاسم، الهاتف، أو الكود..."
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المبلغ *</label>
                  <input type="number" value={formData.amount || ""} onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono" placeholder="0" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">التاريخ</label>
                  <input type="date" value={formData.date} onChange={(e) => setFormData({...formData, date: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">السبب *</label>
                <select value={formData.reason} onChange={(e) => setFormData({...formData, reason: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500">
                  <option value="">-- اختر السبب --</option>
                  <option value="مرتجع مبيعات">مرتجع مبيعات</option>
                  <option value="خصم تجاري">خصم تجاري</option>
                  <option value="تعديل سعر">تعديل سعر</option>
                  <option value="غرامة تأخير">غرامة تأخير</option>
                  <option value="رسوم إضافية">رسوم إضافية</option>
                  <option value="تسوية حساب">تسوية حساب</option>
                  <option value="أخرى">أخرى</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات (اختياري)</label>
                <textarea rows={2} value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 resize-none" placeholder="تفاصيل إضافية..." />
              </div>
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[10px] text-amber-200 leading-relaxed">
                  {formData.type === "CREDIT_MEMO" 
                    ? "سيتم تخفيض رصيد العميل بمقدار المبلغ المدخل." 
                    : "سيتم زيادة رصيد العميل بمقدار المبلغ المدخل."}
                </p>
              </div>
            </div>
            <div className="p-4 border-t border-[#1E3A8A] flex justify-end gap-2">
              <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 bg-[#0A192F] text-slate-300 rounded-xl text-xs font-bold hover:bg-[#112240]">إلغاء</button>
              <button onClick={handleSave} className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4"/> حفظ الإشعار</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
