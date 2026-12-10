import React, { useState, useMemo } from "react";
import {
  CheckCircle2, DollarSign, FileText, ArrowRight, AlertCircle,
  Zap, XCircle, Banknote, Receipt, TrendingDown, Sparkles
} from "lucide-react";
import { Customer, Invoice, Voucher, CurrencyCode } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { SmartCustomerSearch } from "./SmartCustomerSearch";

interface ARClearingCenterProps {
  customers: Customer[];
  invoices: Invoice[];
  vouchers: Voucher[];
  displayCurrency: CurrencyCode;
  onSaveInvoice: (invoice: Invoice) => void;
  onSaveVoucher?: (voucher: Voucher) => void;
}

interface ClearingMatch {
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  voucherId?: string;
  voucherNumber?: string;
}

export const ARClearingCenter: React.FC<ARClearingCenterProps> = ({
  customers = [],
  invoices = [],
  vouchers = [],
  displayCurrency = 'YER_SANAA',
  onSaveInvoice,
  onSaveVoucher,
}) => {
  // 🟢 1) المصفوفات الآمنة
  const safeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];
  const safeInvoices = Array.isArray(invoices) ? invoices.filter(Boolean) : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers.filter(Boolean) : [];

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [clearingInvoice, setClearingInvoice] = useState<Invoice | null>(null);
  const [clearingAmount, setClearingAmount] = useState<number>(0);
  const [selectedVoucherId, setSelectedVoucherId] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 🟢 2) حماية getRemaining و getPaid من undefined/null
  const getRemaining = (inv: Invoice): number => {
    if (!inv) return 0;
    if (typeof inv.remainingAmount === "number") return Math.max(0, inv.remainingAmount);
    const total = Number(inv.totalAmount) || 0;
    if (typeof inv.paidAmount === "number") return Math.max(0, total - inv.paidAmount);
    return total;
  };

  const getPaid = (inv: Invoice): number => {
    if (!inv) return 0;
    const total = Number(inv.totalAmount) || 0;
    return typeof inv.paidAmount === "number" ? inv.paidAmount : Math.max(0, total - getRemaining(inv));
  };

  // 🟢 3) حماية openInvoices (المصفوفة والتواريخ)
  const openInvoices = useMemo(() => {
    if (!selectedCustomerId) return [];
    return safeInvoices
      .filter(inv =>
        inv?.customerId === selectedCustomerId &&
        inv?.type === "SALES" &&
        getRemaining(inv) > 0
      )
      .sort((a, b) => {
        const dateA = new Date(a?.date || 0).getTime() || 0;
        const dateB = new Date(b?.date || 0).getTime() || 0;
        return dateA - dateB;
      });
  }, [safeInvoices, selectedCustomerId]);

  // 🟢 3) حماية availableVouchers
  const availableVouchers = useMemo(() => {
    if (!selectedCustomerId) return [];
    return safeVouchers
      .filter(v =>
        v?.customerId === selectedCustomerId &&
        v?.type === "RECEIPT"
      )
      .sort((a, b) => {
        const dateA = new Date(a?.date || 0).getTime() || 0;
        const dateB = new Date(b?.date || 0).getTime() || 0;
        return dateA - dateB;
      });
  }, [safeVouchers, selectedCustomerId]);

  // 🟢 3) حماية selectedCustomer
  const selectedCustomer = safeCustomers.find(c => c?.id === selectedCustomerId);
  const totalOpen = openInvoices.reduce((s, inv) => s + getRemaining(inv), 0);

  // 🟢 بدء عملية المقاصة
  const startClearing = (invoice: Invoice) => {
    if (!invoice) return;
    setClearingInvoice(invoice);
    setClearingAmount(getRemaining(invoice));
    setSelectedVoucherId(availableVouchers[0]?.id || "");
  };

  const cancelClearing = () => {
    setClearingInvoice(null);
    setClearingAmount(0);
    setSelectedVoucherId("");
  };

  // 🟢 تنفيذ المقاصة
  const executeClearing = () => {
    if (!clearingInvoice) return;
    const maxAmount = getRemaining(clearingInvoice);
    const amount = Math.min(Math.max(0, clearingAmount), maxAmount);
    if (amount <= 0) return;

    const newRemaining = maxAmount - amount;
    const newPaid = getPaid(clearingInvoice) + amount;

    const updatedInvoice: Invoice = {
      ...clearingInvoice,
      remainingAmount: newRemaining,
      paidAmount: newPaid,
      status: newRemaining === 0 ? "PAID" : "PARTIALLY_PAID",
    };

    // 🟢 4) حماية السند عند اختياره
    if (selectedVoucherId && onSaveVoucher) {
      const voucher = safeVouchers.find(v => v?.id === selectedVoucherId);
      if (voucher) {
        const updatedVoucher: any = {
          ...voucher,
          allocations: [
            ...(voucher.allocations || []),
            {
              invoiceId: clearingInvoice.id,
              invoiceNumber: clearingInvoice.invoiceNumber,
              amount,
              date: new Date().toISOString().split("T")[0],
            },
          ],
        };
        onSaveVoucher(updatedVoucher);
      }
    }

    onSaveInvoice(updatedInvoice);

    setSuccessMessage(`✅ تمت مقاصة ${amount.toLocaleString()} ${displayCurrency} من فاتورة ${clearingInvoice.invoiceNumber}. المتبقي: ${newRemaining.toLocaleString()}`);
    setTimeout(() => setSuccessMessage(null), 4000);
    cancelClearing();
  };

  // 🟢 المقاصة التلقائية (FIFO)
  const executeAutoClearing = () => {
    if (!selectedCustomerId || openInvoices.length === 0) {
      alert("لا توجد فواتير مفتوحة لهذا العميل");
      return;
    }

    // 🟢 4) حماية totalVouchers من v.amount غير الرقمي
    let totalVouchers = availableVouchers.reduce((s, v) => s + (Number(v?.amount) || 0), 0);
    if (totalVouchers === 0) {
      alert("لا توجد سندات قبض متاحة لهذا العميل");
      return;
    }

    if (!confirm(`سيتم تطبيق مبلغ ${totalVouchers.toLocaleString()} من السندات على ${openInvoices.length} فاتورة (FIFO - الأقدم أولاً). هل تريد المتابعة؟`)) return;

    let remainingVoucherPool = totalVouchers;
    let clearedCount = 0;

    for (const invoice of openInvoices) {
      if (remainingVoucherPool <= 0) break;
      const invoiceRemaining = getRemaining(invoice);
      const applyAmount = Math.min(invoiceRemaining, remainingVoucherPool);

      const updatedInvoice: Invoice = {
        ...invoice,
        remainingAmount: invoiceRemaining - applyAmount,
        paidAmount: getPaid(invoice) + applyAmount,
        status: invoiceRemaining - applyAmount === 0 ? "PAID" : "PARTIALLY_PAID",
      };

      onSaveInvoice(updatedInvoice);
      remainingVoucherPool -= applyAmount;
      clearedCount++;
    }

    setSuccessMessage(`✅ تمت المقاصة التلقائية على ${clearedCount} فاتورة بمبلغ إجمالي ${(totalVouchers - remainingVoucherPool).toLocaleString()} ${displayCurrency}`);
    setTimeout(() => setSuccessMessage(null), 5000);
  };

  return (
    <div className="space-y-6 text-slate-100" dir="rtl">
      
      {/* Success Toast */}
      {successMessage && (
        <div className="p-4 bg-emerald-950/90 border border-emerald-500/50 rounded-2xl text-sm font-bold text-emerald-300 flex items-center gap-3 shadow-xl animate-in slide-in-from-top-3">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" /> اختيار العميل
        </h3>
        <div className="w-full md:max-w-md">
          <SmartCustomerSearch
            customers={safeCustomers}
            selectedCustomerId={selectedCustomerId}
            onSelectCustomer={(id) => { setSelectedCustomerId(id); cancelClearing(); }}
            placeholder="ابحث عن العميل المراد إجراء مقاصة له..."
          />
        </div>
      </div>

      {/* Content (Only if customer selected) */}
      {selectedCustomer && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">الرصيد المستحق</span>
              <span className="text-xl font-black text-rose-400 font-mono">{formatMoney(totalOpen, displayCurrency)}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">فواتير مفتوحة</span>
              <span className="text-xl font-black text-amber-400 font-mono">{openInvoices.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">سندات قبض متاحة</span>
              <span className="text-xl font-black text-emerald-400 font-mono">{availableVouchers.length}</span>
            </div>
          </div>

          {/* Auto Clearing Button */}
          {openInvoices.length > 0 && availableVouchers.length > 0 && (
            <div className="bg-gradient-to-r from-blue-950 to-[#112240] border border-blue-500/40 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" /> المقاصة التلقائية (FIFO)
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  تطبق السندات المتاحة على الفواتير من الأقدم للأحدث تلقائياً
                </p>
              </div>
              <button
                onClick={executeAutoClearing}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-600/30 whitespace-nowrap"
              >
                <Zap className="w-4 h-4" /> تنفيذ المقاصة التلقائية
              </button>
            </div>
          )}

          {/* Form: Clearing */}
          {clearingInvoice && (
            <div className="bg-[#112240] border-2 border-blue-500/60 rounded-2xl p-4 animate-in slide-in-from-top-2">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Banknote className="w-4 h-4 text-emerald-400" />
                  مقاصة فاتورة {clearingInvoice.invoiceNumber}
                </h4>
                <button onClick={cancelClearing} className="text-slate-400 hover:text-white">
                  <XCircle className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    المبلغ المراد مقاصته (الحد الأقصى: {getRemaining(clearingInvoice).toLocaleString()})
                  </label>
                  <input
                    type="number"
                    value={clearingAmount}
                    onChange={(e) => setClearingAmount(Number(e.target.value))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    (اختياري) ربط بسند قبض
                  </label>
                  <select
                    value={selectedVoucherId}
                    onChange={(e) => setSelectedVoucherId(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="">بدون ربط</option>
                    {/* 🟢 5) حماية قائمة السندات */}
                    {availableVouchers.map(v => (
                      <option key={v.id} value={v.id}>سند {v.voucherNumber || v.id} — {(Number(v?.amount) || 0).toLocaleString()}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 mt-3">
                <button onClick={cancelClearing} className="px-4 py-2 bg-[#0A192F] text-slate-300 rounded-xl text-xs font-bold hover:bg-[#1E3A8A]">إلغاء</button>
                <button onClick={executeClearing} disabled={clearingAmount <= 0} className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed">
                  <CheckCircle2 className="w-4 h-4" /> تنفيذ المقاصة
                </button>
              </div>
            </div>
          )}

          {/* Open Invoices Table */}
          <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
            <div className="p-3 bg-[#0A192F] border-b border-[#1E3A8A]">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-rose-400" /> الفواتير المفتوحة ({openInvoices.length})
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[700px]">
                <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3 font-bold">رقم الفاتورة</th>
                    <th className="p-3 font-bold">التاريخ</th>
                    <th className="p-3 font-bold">الإجمالي</th>
                    <th className="p-3 font-bold text-emerald-400">المدفوع</th>
                    <th className="p-3 font-bold text-rose-400">المتبقي</th>
                    <th className="p-3 font-bold">الحالة</th>
                    <th className="p-3 font-bold text-center">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {openInvoices.length === 0 ? (
                    <tr><td colSpan={7} className="p-8 text-center text-slate-500">🎉 لا توجد فواتير مفتوحة — جميع الفواتير مُسَدَّدة</td></tr>
                  ) : openInvoices.map(inv => (
                    <tr key={inv.id} className="hover:bg-[#0A192F]/60">
                      <td className="p-3 font-mono text-white">{inv.invoiceNumber}</td>
                      <td className="p-3 font-mono text-slate-400">{inv.date}</td>
                      {/* 🟢 6) حماية formatMoney في جدول الفواتير */}
                      <td className="p-3 font-mono text-slate-300">{formatMoney(Number(inv?.totalAmount) || 0, inv?.currency || displayCurrency)}</td>
                      <td className="p-3 font-mono text-emerald-400">{formatMoney(getPaid(inv), inv?.currency || displayCurrency)}</td>
                      <td className="p-3 font-mono font-bold text-rose-400">{formatMoney(getRemaining(inv), inv?.currency || displayCurrency)}</td>
                      <td className="p-3">
                        <span className="px-2 py-1 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                          {getPaid(inv) > 0 ? "مقاصة جزئية" : "غير مسددة"}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => startClearing(inv)}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 mx-auto transition-colors"
                        >
                          <DollarSign className="w-3.5 h-3.5" /> تسديد
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {openInvoices.length > 0 && (
                  <tfoot className="bg-[#0A192F] border-t-2 border-[#1E3A8A] font-bold">
                    <tr>
                      <td colSpan={4} className="p-3 text-white">الإجمالي المتبقي</td>
                      <td className="p-3 font-mono text-rose-400">{formatMoney(totalOpen, displayCurrency)}</td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Available Vouchers */}
          {availableVouchers.length > 0 && (
            <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
              <div className="p-3 bg-[#0A192F] border-b border-[#1E3A8A]">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-emerald-400" /> سندات القبض المتاحة ({availableVouchers.length})
                </h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[600px]">
                  <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
                    <tr>
                      <th className="p-3 font-bold">رقم السند</th>
                      <th className="p-3 font-bold">التاريخ</th>
                      <th className="p-3 font-bold">المبلغ</th>
                      <th className="p-3 font-bold">طريقة الدفع</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30">
                    {availableVouchers.map(v => (
                      <tr key={v.id} className="hover:bg-[#0A192F]/60">
                        <td className="p-3 font-mono text-white">{v.voucherNumber || v.id}</td>
                        <td className="p-3 font-mono text-slate-400">{v.date}</td>
                        {/* 🟢 6) حماية formatMoney في جدول السندات */}
                        <td className="p-3 font-mono font-bold text-emerald-400">{formatMoney(Number(v?.amount) || 0, v?.currency || displayCurrency)}</td>
                        <td className="p-3 text-slate-300 text-[11px]">
                          {v.paymentMethod === "CASH" ? "نقدي" : (v.paymentMethod === "BANK_TRANSFER" || (v.paymentMethod as string) === "BANK") ? "بنكي" : v.paymentMethod}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {!selectedCustomer && (
        <div className="p-12 text-center bg-[#0A192F] border border-dashed border-[#1E3A8A] rounded-2xl">
          <AlertCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-sm text-slate-400">اختر عميلاً من القائمة أعلاه لبدء عملية المقاصة</p>
        </div>
      )}
    </div>
  );
};
