import React, { useState } from "react";
import {
  AlertTriangle, CalendarClock, ShieldAlert, Mail, MessageCircle,
  Printer, DollarSign, Users, ShieldCheck, Percent, X, CheckCircle2,
  Banknote, Scale, FileText, FileCheck, Building2, Wallet
} from "lucide-react";
import { Customer, Invoice, Voucher, CurrencyCode, ERPState } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { ARClearingCenter } from "./ARClearingCenter";
import { ARPaymentTermsTab, getPaymentTermDaysForCustomer } from "./ARPaymentTermsTab";
import { ARCreditDebitMemos } from "./ARCreditDebitMemos";
import { ARChecksManagement } from "./ARChecksManagement";
import { ARExchangeTransfers } from "./ARExchangeTransfers";
import { AREWalletsManagement } from "./AREWalletsManagement";

interface ARAdvancedAnalyticsProps {
  customers: Customer[];
  invoices: Invoice[];
  vouchers: Voucher[];
  displayCurrency: CurrencyCode;
  onSaveInvoice?: (invoice: Invoice) => void;
  onSaveVoucher?: (voucher: Voucher) => void;
  onUpdateErpState?: (partial: Partial<ERPState> | ((prev: ERPState) => Partial<ERPState>)) => void;
}

type AgingBucket = "NOT_DUE" | "D1_30" | "D31_60" | "D61_90" | "D91_120" | "OVER_120";

export const ARAdvancedAnalytics: React.FC<ARAdvancedAnalyticsProps> = ({
  customers = [],
  invoices = [],
  vouchers = [],
  displayCurrency = 'YER_SANAA',
  onSaveInvoice,
  onSaveVoucher,
  onUpdateErpState,
}) => {
  // 🟢 1) المصفوفات الآمنة
  const safeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];
  const safeInvoices = Array.isArray(invoices) ? invoices.filter(Boolean) : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers.filter(Boolean) : [];

  const [subTab, setSubTab] = useState<"AGING" | "CREDIT" | "DUNNING" | "CLEARING" | "PAYMENT_TERMS" | "MEMOS" | "CHECKS" | "TRANSFERS" | "EWALLETS">("AGING");
  const [dunningConfig, setDunningConfig] = useState({
    level1Days: 7, level2Days: 30, level3Days: 60, level4Days: 90,
  });

  const today = new Date();

  const getPaymentTermDays = (customer: Customer): number => {
    try {
      if (!customer) return 30;
      if (typeof getPaymentTermDaysForCustomer !== 'function') return 30;
      const days = getPaymentTermDaysForCustomer(customer);
      return typeof days === 'number' && !isNaN(days) ? days : 30;
    } catch (e) {
      console.warn("Payment term error:", e);
      return 30;
    }
  };

  const getInvoiceUnpaid = (inv: Invoice): number => {
    if (!inv) return 0;
    if (typeof inv.remainingAmount === "number") return inv.remainingAmount;
    if (typeof inv.paidAmount === "number") return Math.max(0, (inv.totalAmount || 0) - inv.paidAmount);
    return inv.totalAmount || 0;
  };

  const getDaysOverdue = (inv: Invoice, customer: Customer): number => {
    try {
      if (!inv?.date) return 0;
      const invoiceDate = new Date(inv.date);
      if (Number.isNaN(invoiceDate.getTime())) return 0;
      const dueDate = new Date(invoiceDate.getTime() + getPaymentTermDays(customer) * 24 * 60 * 60 * 1000);
      const diffMs = today.getTime() - dueDate.getTime();
      return Math.floor(diffMs / (24 * 60 * 60 * 1000));
    } catch (e) {
      return 0;
    }
  };

  const getAgingBucket = (daysOverdue: number): AgingBucket => {
    if (daysOverdue <= 0) return "NOT_DUE";
    if (daysOverdue <= 30) return "D1_30";
    if (daysOverdue <= 60) return "D31_60";
    if (daysOverdue <= 90) return "D61_90";
    if (daysOverdue <= 120) return "D91_120";
    return "OVER_120";
  };

  const getCustomerUnpaidInvoices = (customer: Customer): Invoice[] => {
    if (!customer?.id) return [];
    return safeInvoices.filter(
      (inv) => inv?.customerId === customer.id && inv?.type === "SALES" && getInvoiceUnpaid(inv) > 0
    );
  };

  const handleInvoiceUpdate = (updatedInvoice: Invoice) => {
    if (onUpdateErpState) {
      onUpdateErpState((prev) => {
        const prevInvoices = prev?.invoices || [];
        const prevCustomers = prev?.customers || [];
        const originalInvoice = prevInvoices.find(i => i.id === updatedInvoice.id);
        const originalRemaining = originalInvoice?.remainingAmount
          ?? (originalInvoice ? (originalInvoice.totalAmount || 0) - (originalInvoice.paidAmount || 0) : 0);
        const newRemaining = updatedInvoice.remainingAmount
          ?? ((updatedInvoice.totalAmount || 0) - (updatedInvoice.paidAmount || 0));
        const clearedAmount = Math.max(0, originalRemaining - newRemaining);

        const updatedInvoices = prevInvoices.map(i =>
          i.id === updatedInvoice.id ? updatedInvoice : i
        );
        const updatedCustomers = prevCustomers.map(c =>
          c.id === updatedInvoice.customerId
            ? { ...c, currentBalance: Math.max(0, (c.currentBalance || 0) - clearedAmount) }
            : c
        );

        return { invoices: updatedInvoices, customers: updatedCustomers };
      });
    } else if (onSaveInvoice) {
      onSaveInvoice(updatedInvoice);
    }
  };

  const agingData = safeCustomers.map((customer) => {
    const unpaidInvoices = getCustomerUnpaidInvoices(customer);
    const buckets: Record<AgingBucket, number> = {
      NOT_DUE: 0, D1_30: 0, D31_60: 0, D61_90: 0, D91_120: 0, OVER_120: 0,
    };
    unpaidInvoices.forEach((inv) => {
      const days = getDaysOverdue(inv, customer);
      buckets[getAgingBucket(days)] += getInvoiceUnpaid(inv);
    });
    const total = Object.values(buckets).reduce((a, b) => a + b, 0);
    return { customer, buckets, total };
  }).filter((row) => row.total > 0);

  const totals = agingData.reduce(
    (acc, row) => {
      (Object.keys(row.buckets) as AgingBucket[]).forEach((b) => { acc[b] += (row.buckets[b] || 0); });
      acc.TOTAL += (row.total || 0);
      return acc;
    },
    { NOT_DUE: 0, D1_30: 0, D31_60: 0, D61_90: 0, D91_120: 0, OVER_120: 0, TOTAL: 0 } as Record<AgingBucket | "TOTAL", number>
  );

  const totalOverdue = totals.TOTAL - totals.NOT_DUE;
  const overduePercentage = totals.TOTAL > 0 ? (totalOverdue / totals.TOTAL) * 100 : 0;

  const creditData = safeCustomers.map((customer) => {
    const balance = customer?.currentBalance || 0;
    const limit = customer?.creditLimit || 0;
    const utilization = limit > 0 ? (balance / limit) * 100 : (balance > 0 ? 100 : 0);
    let status: "SAFE" | "WARNING" | "BLOCKED" = "SAFE";
    if (utilization >= 100) status = "BLOCKED";
    else if (utilization >= 80) status = "WARNING";
    return { customer, balance, limit, utilization, status };
  }).filter((row) => row.balance > 0 || row.limit > 0);

  const totalExposure = creditData.reduce((s, r) => s + r.balance, 0);
  const totalLimit = creditData.reduce((s, r) => s + r.limit, 0);
  const blockedCustomers = creditData.filter((r) => r.status === "BLOCKED").length;
  const warningCustomers = creditData.filter((r) => r.status === "WARNING").length;

  const dunningData = agingData
    .filter((row) => row.buckets.D1_30 + row.buckets.D31_60 + row.buckets.D61_90 + row.buckets.D91_120 + row.buckets.OVER_120 > 0)
    .map((row) => {
      const unpaidInvoices = getCustomerUnpaidInvoices(row.customer);
      const daysList = unpaidInvoices.map((inv) => getDaysOverdue(inv, row.customer));
      const maxDaysOverdue = daysList.length > 0 ? Math.max(...daysList, 0) : 0;

      let suggestedLevel = 0;
      if (maxDaysOverdue >= dunningConfig.level4Days) suggestedLevel = 4;
      else if (maxDaysOverdue >= dunningConfig.level3Days) suggestedLevel = 3;
      else if (maxDaysOverdue >= dunningConfig.level2Days) suggestedLevel = 2;
      else if (maxDaysOverdue >= dunningConfig.level1Days) suggestedLevel = 1;
      const overdueAmount = row.buckets.D1_30 + row.buckets.D31_60 + row.buckets.D61_90 + row.buckets.D91_120 + row.buckets.OVER_120;
      return { customer: row.customer, overdueAmount, maxDaysOverdue, suggestedLevel };
    })
    .filter((row) => row.suggestedLevel > 0)
    .sort((a, b) => b.maxDaysOverdue - a.maxDaysOverdue);

  const generateDunningLetter = (customer: Customer, level: number, amount: number, days: number) => {
    const levels = ["", "تذكير ودي بالدفع", "إنذار أول", "إنذار نهائي", "إحالة للمحامي"];
    const companyName = "مجموعة بن زياد التجارية";
    const safeName = customer?.nameAr || "العميل";
    const safeAmount = (amount || 0).toLocaleString();
    const safeCurrency = displayCurrency === 'YER_SANAA' ? 'ريال يمني' : (displayCurrency || 'ريال يمني');
    return `خطاب ${levels[level] || ''}\n\n` +
      `التاريخ: ${new Date().toLocaleDateString("ar-SA")}\n` +
      `السيد/ ${safeName} المحترم\n\n` +
      `تحية طيبة وبعد،\n\n` +
      `نود تذكيركم بأنه يوجد عليكم مبلغ مستحق لصالح ${companyName} قدره ${safeAmount} ${safeCurrency}.\n` +
      `وقد تجاوزت مدة التأخير ${days} يوماً.\n\n` +
      `نرجو التكرم بسداد المبلغ المستحق في أقرب وقت لتجنب أي إجراءات قانونية.\n\n` +
      `وتفضلوا بقبول فائق الاحترام،\n` +
      `الإدارة المالية - ${companyName}`;
  };

  const handlePrintLetter = (customer: Customer, level: number, amount: number, days: number) => {
    const text = generateDunningLetter(customer, level, amount, days);
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(`<html dir="rtl"><head><title>خطاب إنذار</title>
        <style>body{font-family:'Cairo',sans-serif;padding:40px;line-height:1.8;}
        pre{white-space:pre-wrap;font-family:inherit;font-size:14px;}</style></head>
        <body><pre>${text}</pre></body></html>`);
      win.document.close();
      setTimeout(() => win.print(), 500);
    }
  };

  const handleWhatsAppLetter = (customer: Customer, level: number, amount: number, days: number) => {
    const phone = customer?.phone?.replace(/[^0-9]/g, "");
    if (!phone) { alert("لا يوجد رقم هاتف"); return; }
    const text = generateDunningLetter(customer, level, amount, days);
    window.open(`https://wa.me/${phone.startsWith("967") ? phone : "967" + phone}?text=${encodeURIComponent(text)}`, "_blank");
  };

  const handleEmailLetter = (customer: Customer, level: number, amount: number, days: number) => {
    const text = generateDunningLetter(customer, level, amount, days);
    const safeName = customer?.nameAr || "عميل";
    window.location.href = `mailto:?subject=${encodeURIComponent(`خطاب إنذار - ${safeName}`)}&body=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-6 text-slate-100" dir="rtl">
      
      {/* 🟢 شريط التبويبات الفرعية (قابل للسحب) */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-2 rounded-2xl sticky top-2 z-20 shadow-lg shadow-black/30">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'thin' }}>
          {[
            { id: "AGING", label: "أعمار الديون", icon: CalendarClock },
            { id: "CREDIT", label: "إدارة الائتمان", icon: ShieldCheck },
            { id: "DUNNING", label: "مركز الإنذارات", icon: ShieldAlert },
            { id: "CLEARING", label: "المقاصة", icon: Banknote },
            { id: "PAYMENT_TERMS", label: "شروط الدفع", icon: Scale },
            { id: "MEMOS", label: "الإشعارات", icon: FileText },
            { id: "CHECKS", label: "الشيكات", icon: FileCheck },
            { id: "TRANSFERS", label: "حوالات الصرافة", icon: Building2 },
            { id: "EWALLETS", label: "المحافظ", icon: Wallet },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const isActive = subTab === tab.id;
            return (
              <button 
                key={tab.id} 
                onClick={() => setSubTab(tab.id as any)} 
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                  isActive 
                    ? "bg-[#1E3A8A] text-white shadow-md border border-[#C9A227]/30" 
                    : "text-slate-400 hover:bg-[#0A192F] hover:text-white"
                }`}
              >
                <TabIcon className={`w-4 h-4 ${isActive ? 'text-[#C9A227]' : ''}`} /> {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ===== AGING REPORT ===== */}
      {subTab === "AGING" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">إجمالي الذمم</span>
              <span className="text-xl font-black text-white font-mono">{formatMoney(totals.TOTAL, displayCurrency)}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">المتأخر</span>
              <span className="text-xl font-black text-rose-400 font-mono">{formatMoney(totalOverdue, displayCurrency)}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">نسبة التأخير</span>
              <span className="text-xl font-black text-amber-400 font-mono">{overduePercentage.toFixed(1)}%</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">عملاء متأخرون</span>
              <span className="text-xl font-black text-orange-400 font-mono">{dunningData.length}</span>
            </div>
          </div>

          <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-2xl p-4">
            <h4 className="text-sm font-bold text-white mb-3">توزيع الذمم حسب العمر</h4>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
              {[
                { key: "NOT_DUE" as const, label: "غير مستحق", color: "bg-emerald-500" },
                { key: "D1_30" as const, label: "1-30 يوم", color: "bg-yellow-500" },
                { key: "D31_60" as const, label: "31-60 يوم", color: "bg-orange-500" },
                { key: "D61_90" as const, label: "61-90 يوم", color: "bg-red-500" },
                { key: "D91_120" as const, label: "91-120 يوم", color: "bg-rose-600" },
                { key: "OVER_120" as const, label: "+120 يوم", color: "bg-red-800" },
              ].map((bucket) => {
                const pct = totals.TOTAL > 0 ? (totals[bucket.key] / totals.TOTAL) * 100 : 0;
                return (
                  <div key={bucket.key} className="bg-[#112240] rounded-xl p-3 border border-[#1E3A8A]/30">
                    <div className={`h-1.5 w-full rounded-full ${bucket.color} mb-2`} />
                    <span className="text-[10px] text-slate-400 block">{bucket.label}</span>
                    <span className="text-sm font-mono font-bold text-white block">{formatMoney(totals[bucket.key], displayCurrency)}</span>
                    <span className="text-[10px] text-slate-500 block">{pct.toFixed(1)}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[900px]">
                <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3 font-bold">العميل</th>
                    <th className="p-3 font-bold text-emerald-400">غير مستحق</th>
                    <th className="p-3 font-bold text-yellow-400">1-30</th>
                    <th className="p-3 font-bold text-orange-400">31-60</th>
                    <th className="p-3 font-bold text-red-400">61-90</th>
                    <th className="p-3 font-bold text-rose-400">91-120</th>
                    <th className="p-3 font-bold text-red-300">+120</th>
                    <th className="p-3 font-bold text-white">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {agingData.length === 0 ? (
                    <tr><td colSpan={8} className="p-8 text-center text-slate-500">لا توجد ذمم مستحقة</td></tr>
                  ) : agingData.map((row) => (
                    <tr key={row.customer.id} className="hover:bg-[#0A192F]/60">
                      <td className="p-3 font-bold text-white">{row.customer.nameAr || "بدون اسم"}</td>
                      <td className="p-3 font-mono text-emerald-400">{row.buckets.NOT_DUE > 0 ? formatMoney(row.buckets.NOT_DUE, displayCurrency) : "-"}</td>
                      <td className="p-3 font-mono text-yellow-400">{row.buckets.D1_30 > 0 ? formatMoney(row.buckets.D1_30, displayCurrency) : "-"}</td>
                      <td className="p-3 font-mono text-orange-400">{row.buckets.D31_60 > 0 ? formatMoney(row.buckets.D31_60, displayCurrency) : "-"}</td>
                      <td className="p-3 font-mono text-red-400">{row.buckets.D61_90 > 0 ? formatMoney(row.buckets.D61_90, displayCurrency) : "-"}</td>
                      <td className="p-3 font-mono text-rose-400">{row.buckets.D91_120 > 0 ? formatMoney(row.buckets.D91_120, displayCurrency) : "-"}</td>
                      <td className="p-3 font-mono text-red-300">{row.buckets.OVER_120 > 0 ? formatMoney(row.buckets.OVER_120, displayCurrency) : "-"}</td>
                      <td className="p-3 font-mono font-black text-white">{formatMoney(row.total, displayCurrency)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#0A192F] border-t-2 border-[#1E3A8A] font-bold">
                  <tr>
                    <td className="p-3 text-white">الإجمالي</td>
                    <td className="p-3 font-mono text-emerald-400">{formatMoney(totals.NOT_DUE, displayCurrency)}</td>
                    <td className="p-3 font-mono text-yellow-400">{formatMoney(totals.D1_30, displayCurrency)}</td>
                    <td className="p-3 font-mono text-orange-400">{formatMoney(totals.D31_60, displayCurrency)}</td>
                    <td className="p-3 font-mono text-red-400">{formatMoney(totals.D61_90, displayCurrency)}</td>
                    <td className="p-3 font-mono text-rose-400">{formatMoney(totals.D91_120, displayCurrency)}</td>
                    <td className="p-3 font-mono text-red-300">{formatMoney(totals.OVER_120, displayCurrency)}</td>
                    <td className="p-3 font-mono text-white">{formatMoney(totals.TOTAL, displayCurrency)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== CREDIT MANAGEMENT ===== */}
      {subTab === "CREDIT" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">إجمالي التعرض</span>
              <span className="text-xl font-black text-white font-mono">{formatMoney(totalExposure, displayCurrency)}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">إجمالي الحدود</span>
              <span className="text-xl font-black text-blue-400 font-mono">{formatMoney(totalLimit, displayCurrency)}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">محظورون</span>
              <span className="text-xl font-black text-rose-400 font-mono">{blockedCustomers}</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
              <span className="text-xs text-slate-400 block mb-1">تحذير</span>
              <span className="text-xl font-black text-amber-400 font-mono">{warningCustomers}</span>
            </div>
          </div>

          <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[800px]">
                <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3 font-bold">العميل</th>
                    <th className="p-3 font-bold">الرصيد</th>
                    <th className="p-3 font-bold">حد الائتمان</th>
                    <th className="p-3 font-bold">الاستخدام</th>
                    <th className="p-3 font-bold">المتبقي</th>
                    <th className="p-3 font-bold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {creditData.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-500">لا توجد بيانات</td></tr>
                  ) : creditData.map((row) => {
                    const remaining = Math.max(0, row.limit - row.balance);
                    const statusInfo =
                      row.status === "BLOCKED" ? { label: "محظور", color: "bg-red-500/20 text-red-400 border-red-500/40" }
                      : row.status === "WARNING" ? { label: "تحذير", color: "bg-amber-500/20 text-amber-400 border-amber-500/40" }
                      : { label: "آمن", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/40" };
                    return (
                      <tr key={row.customer.id} className="hover:bg-[#0A192F]/60">
                        <td className="p-3 font-bold text-white">{row.customer.nameAr || "بدون اسم"}</td>
                        <td className="p-3 font-mono text-emerald-400">{formatMoney(row.balance, displayCurrency)}</td>
                        <td className="p-3 font-mono text-blue-400">{formatMoney(row.limit, displayCurrency)}</td>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="w-24 h-2 bg-[#0A192F] rounded-full overflow-hidden">
                              <div className={`h-full ${row.utilization >= 100 ? 'bg-red-500' : row.utilization >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                style={{ width: `${Math.min(100, row.utilization)}%` }} />
                            </div>
                            <span className="font-mono text-[10px] text-slate-400">{row.utilization.toFixed(0)}%</span>
                          </div>
                        </td>
                        <td className="p-3 font-mono text-slate-300">{formatMoney(remaining, displayCurrency)}</td>
                        <td className="p-3"><span className={`px-2 py-1 rounded-md text-[10px] font-bold border ${statusInfo.color}`}>{statusInfo.label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== DUNNING CENTER ===== */}
      {subTab === "DUNNING" && (
        <div className="space-y-6">
          <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-2xl p-4">
            <h4 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" /> إعدادات مستويات الإنذار
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { key: "level1Days" as const, label: "المستوى 1 (تذكير ودي)", color: "text-blue-400" },
                { key: "level2Days" as const, label: "المستوى 2 (إنذار أول)", color: "text-amber-400" },
                { key: "level3Days" as const, label: "المستوى 3 (إنذار نهائي)", color: "text-orange-400" },
                { key: "level4Days" as const, label: "المستوى 4 (إحالة قانونية)", color: "text-rose-400" },
              ].map((cfg) => (
                <div key={cfg.key} className="bg-[#112240] rounded-xl p-3 border border-[#1E3A8A]/30">
                  <label className={`block text-[10px] font-bold mb-1 ${cfg.color}`}>{cfg.label}</label>
                  <div className="flex items-center gap-1">
                    <input type="number" value={dunningConfig[cfg.key]}
                      onChange={(e) => setDunningConfig({ ...dunningConfig, [cfg.key]: Number(e.target.value) })}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]" />
                    <span className="text-[10px] text-slate-500">يوم</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
            <div className="p-3 bg-[#0A192F] border-b border-[#1E3A8A]">
              <h4 className="text-sm font-bold text-white">قائمة العملاء المستحقين للإنذار ({dunningData.length})</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[700px]">
                <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3 font-bold">العميل</th>
                    <th className="p-3 font-bold">المبلغ المتأخر</th>
                    <th className="p-3 font-bold">أقصى تأخير</th>
                    <th className="p-3 font-bold">المستوى المقترح</th>
                    <th className="p-3 font-bold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {dunningData.length === 0 ? (
                    <tr><td colSpan={5} className="p-8 text-center text-slate-500">✅ لا توجد ديون تستدعي إنذارات</td></tr>
                  ) : dunningData.map((row) => {
                    const colors = ["", "text-blue-400 bg-blue-500/20 border-blue-500/40", "text-amber-400 bg-amber-500/20 border-amber-500/40", "text-orange-400 bg-orange-500/20 border-orange-500/40", "text-rose-400 bg-rose-500/20 border-rose-500/40"];
                    const labels = ["", "تذكير ودي", "إنذار أول", "إنذار نهائي", "إحالة قانونية"];
                    return (
                      <tr key={row.customer.id} className="hover:bg-[#0A192F]/60">
                        <td className="p-3">
                          <div className="font-bold text-white">{row.customer.nameAr || "بدون اسم"}</div>
                          <div className="text-[10px] text-slate-500 font-mono">{row.customer.phone || "بدون هاتف"}</div>
                        </td>
                        <td className="p-3 font-mono font-bold text-rose-400">{formatMoney(row.overdueAmount, displayCurrency)}</td>
                        <td className="p-3 font-mono text-amber-400">{row.maxDaysOverdue} يوم</td>
                        <td className="p-3"><span className={`px-2 py-1 rounded-md text-[10px] font-bold border ${colors[row.suggestedLevel]}`}>م{row.suggestedLevel}: {labels[row.suggestedLevel]}</span></td>
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => handleWhatsAppLetter(row.customer, row.suggestedLevel, row.overdueAmount, row.maxDaysOverdue)}
                              className="p-1.5 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-lg transition-colors" title="واتساب">
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handleEmailLetter(row.customer, row.suggestedLevel, row.overdueAmount, row.maxDaysOverdue)}
                              className="p-1.5 bg-rose-500/20 text-rose-400 hover:bg-rose-600 hover:text-white rounded-lg transition-colors" title="إيميل">
                              <Mail className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={() => handlePrintLetter(row.customer, row.suggestedLevel, row.overdueAmount, row.maxDaysOverdue)}
                              className="p-1.5 bg-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white rounded-lg transition-colors" title="طباعة">
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== CLEARING CENTER ===== */}
      {subTab === "CLEARING" && (
        <>
          {onSaveInvoice || onUpdateErpState ? (
            <ARClearingCenter
              customers={safeCustomers}
              invoices={safeInvoices}
              vouchers={safeVouchers}
              displayCurrency={displayCurrency}
              onSaveInvoice={handleInvoiceUpdate}
              onSaveVoucher={onSaveVoucher}
            />
          ) : (
            <div className="p-8 text-center bg-[#0A192F] border border-dashed border-[#1E3A8A] rounded-2xl">
              <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
              <p className="text-sm text-slate-400">لا يمكن عرض شاشة المقاصة — دالة الحفظ غير متوفرة</p>
            </div>
          )}
        </>
      )}

      {/* ===== PAYMENT TERMS ===== */}
      {subTab === "PAYMENT_TERMS" && (
        <ARPaymentTermsTab customers={safeCustomers} displayCurrency={displayCurrency} />
      )}

      {/* ===== CREDIT/DEBIT MEMOS ===== */}
      {subTab === "MEMOS" && (
        <ARCreditDebitMemos
          customers={safeCustomers}
          invoices={safeInvoices}
          displayCurrency={displayCurrency}
          onSaveInvoice={onSaveInvoice}
          onUpdateErpState={onUpdateErpState}
        />
      )}

      {/* ===== CHECKS ===== */}
      {subTab === "CHECKS" && (
        <ARChecksManagement
          customers={safeCustomers}
          vouchers={safeVouchers}
          displayCurrency={displayCurrency}
          onSaveVoucher={onSaveVoucher}
          onUpdateErpState={onUpdateErpState}
        />
      )}

      {/* ===== EXCHANGE TRANSFERS ===== */}
      {subTab === "TRANSFERS" && (
        <ARExchangeTransfers
          customers={safeCustomers}
          vouchers={safeVouchers}
          displayCurrency={displayCurrency}
          onSaveVoucher={onSaveVoucher}
          onUpdateErpState={onUpdateErpState}
        />
      )}

      {/* ===== EWALLETS ===== */}
      {subTab === "EWALLETS" && (
        <AREWalletsManagement
          customers={safeCustomers}
          vouchers={safeVouchers}
          displayCurrency={displayCurrency}
          onSaveVoucher={onSaveVoucher}
          onUpdateErpState={onUpdateErpState}
        />
      )}

    </div>
  );
};
