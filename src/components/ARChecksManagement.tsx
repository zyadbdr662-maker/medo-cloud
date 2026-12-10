import React, { useState, useMemo } from "react";
import { Plus, Search, Share2, X, CheckCircle2, FileText } from "lucide-react";
import { Customer, Voucher, CurrencyCode, ERPState } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { ARShareModal } from "./ARShareModal";
import { SmartCustomerSearch } from "./SmartCustomerSearch";

interface ARChecksManagementProps {
  customers?: Customer[];
  vouchers?: Voucher[];
  displayCurrency?: CurrencyCode;
  onSaveVoucher?: (voucher: Voucher) => void;
  onUpdateErpState?: (partial: Partial<ERPState> | ((prev: ERPState) => Partial<ERPState>)) => void;
}

export const ARChecksManagement: React.FC<ARChecksManagementProps> = ({
  customers = [],
  vouchers = [],
  displayCurrency = 'YER_SANAA',
  onSaveVoucher,
  onUpdateErpState,
}) => {
  const safeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers.filter(Boolean) : [];

  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [shareData, setShareData] = useState<any>(null);

  const [formData, setFormData] = useState({
    type: "شيك",
    checkNumber: "",
    bank: "",
    customerId: "",
    amount: 0,
    dueDate: new Date().toISOString().split("T")[0],
    status: "برسم التحصيل",
    notes: "",
  });

  const checks = useMemo(() => {
    return safeVouchers.filter(v => (v?.type as any) === "CHECK");
  }, [safeVouchers]);

  const filteredChecks = useMemo(() => {
    return checks.filter(c => {
      const matchType = filterType === "ALL" || (c as any).checkType === filterType;
      const matchStatus = filterStatus === "ALL" || (c as any).checkStatus === filterStatus;
      const customerName = safeCustomers.find(cust => cust.id === c.customerId)?.nameAr || "";
      const matchSearch = !searchTerm.trim() || 
        ((c as any).checkNumber || "").includes(searchTerm) ||
        customerName.includes(searchTerm) ||
        ((c as any).bank || "").includes(searchTerm);
      return matchType && matchStatus && matchSearch;
    });
  }, [checks, filterType, filterStatus, searchTerm, safeCustomers]);

  const stats = useMemo(() => {
    let pending = 0, collected = 0, bounced = 0, totalPending = 0;
    checks.forEach(c => {
      const status = (c as any).checkStatus || "برسم التحصيل";
      const amount = Number(c.amount) || 0;
      if (status === "برسم التحصيل") { pending++; totalPending += amount; }
      else if (status === "محصل") collected++;
      else if (status === "مرتجع") bounced++;
    });
    return { pending, collected, bounced, totalPending };
  }, [checks]);

  const handleSave = () => {
    if (!formData.customerId || formData.amount <= 0 || !formData.checkNumber) {
      alert("يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم الشيك)");
      return;
    }
    
    // 🟢 1. خصم المبلغ من رصيد العميل (باعتباره مسدداً)
    if (onUpdateErpState) {
      onUpdateErpState((prev) => {
        const updatedCustomers = (prev.customers || []).map(c => {
          if (c.id === formData.customerId) {
            return { ...c, currentBalance: Math.max(0, (c.currentBalance || 0) - formData.amount) };
          }
          return c;
        });
        return { customers: updatedCustomers };
      });
    }

    // 2. حفظ السند
    if (onSaveVoucher) {
      const newVoucher: any = {
        id: `check-${Date.now()}`,
        voucherNumber: formData.checkNumber,
        customerId: formData.customerId,
        amount: formData.amount,
        date: formData.dueDate,
        type: "CHECK",
        currency: displayCurrency,
        checkType: formData.type,
        checkStatus: formData.status,
        bank: formData.bank,
        notes: formData.notes,
      };
      onSaveVoucher(newVoucher);
      setIsModalOpen(false);
      setFormData({ type: "شيك", checkNumber: "", bank: "", customerId: "", amount: 0, dueDate: new Date().toISOString().split("T")[0], status: "برسم التحصيل", notes: "" });
    }
  };

  const prepareShare = (c: any) => {
    const customer = safeCustomers.find(cust => cust.id === c.customerId);
    const customerName = customer?.nameAr || "عميل";
    const currentBalance = customer?.currentBalance || 0;
    const paidAmount = Number(c.amount) || 0;
    
    setShareData({
      customerName,
      phone: customer?.phone || "",
      email: (customer as any)?.email || "",
      amount: paidAmount,
      previousBalance: currentBalance + paidAmount, // 🟢 الرصيد السابق
      remainingBalance: currentBalance,             // 🟢 الرصيد المتبقي
      currency: displayCurrency,
      date: c.date,
      reference: c.voucherNumber,
      status: c.checkStatus,
      extraFields: [
        { label: "البنك", value: c.bank || "-" },
        { label: "النوع", value: c.checkType || "شيك" },
      ]
    });
  };

  return (
    <div className="space-y-6 text-slate-100 bg-[#0A192F] p-2 rounded-2xl" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E3A8A]/50 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white"><FileText className="w-5 h-5" /></div>
          <div>
            <h2 className="text-xl font-bold text-white">إدارة الشيكات والكمبيالات</h2>
            <p className="text-xs text-slate-400">تسجيل ومتابعة الشيكات الواردة من العملاء</p>
          </div>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة شيك / كمبيالة
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">برسم التحصيل</span>
          <span className="text-lg font-black text-amber-400 font-mono">{stats.pending} شيك</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">المبالغ المعلقة</span>
          <span className="text-lg font-black text-blue-400 font-mono">{formatMoney(stats.totalPending, displayCurrency)}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">شيكات محصلة</span>
          <span className="text-lg font-black text-emerald-400 font-mono">{stats.collected} شيك</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">شيكات مرتجعة</span>
          <span className="text-lg font-black text-rose-400 font-mono">{stats.bounced} شيك</span>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-3 bg-[#112240] p-3 rounded-xl border border-[#1E3A8A]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-500" />
          <input type="text" placeholder="بحث برقم الشيك، العميل، أو البنك..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2 text-sm text-white" />
        </div>
        <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="bg-[#0A192F] border border-[#1E3A8A] text-white rounded-xl px-3 py-2 text-sm w-full md:w-auto">
          <option value="ALL">كل الأنواع</option>
          <option value="شيك">شيك</option>
          <option value="كمبيالة">كمبيالة</option>
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="bg-[#0A192F] border border-[#1E3A8A] text-white rounded-xl px-3 py-2 text-sm w-full md:w-auto">
          <option value="ALL">كل الحالات</option>
          <option value="برسم التحصيل">برسم التحصيل</option>
          <option value="محصل">محصل</option>
          <option value="مرتجع">مرتجع</option>
          <option value="مظهور">مظهور</option>
        </select>
      </div>

      <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs min-w-[800px]">
            <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3">النوع</th>
                <th className="p-3">رقم الشيك</th>
                <th className="p-3">البنك</th>
                <th className="p-3">العميل</th>
                <th className="p-3">المبلغ</th>
                <th className="p-3">تاريخ الاستحقاق</th>
                <th className="p-3">الحالة</th>
                <th className="p-3 text-center">مشاركة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {filteredChecks.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-500">لا توجد شيكات مسجلة</td></tr>
              ) : filteredChecks.map(c => {
                const customerName = safeCustomers.find(cust => cust.id === c.customerId)?.nameAr || "عميل";
                const statusColor = (c as any).checkStatus === "محصل" ? "text-emerald-400 bg-emerald-500/20" : (c as any).checkStatus === "مرتجع" ? "text-rose-400 bg-rose-500/20" : "text-amber-400 bg-amber-500/20";
                return (
                  <tr key={c.id} className="hover:bg-[#0A192F]/60">
                    <td className="p-3 text-slate-300">{(c as any).checkType || "شيك"}</td>
                    <td className="p-3 font-mono text-white">{c.voucherNumber}</td>
                    <td className="p-3 text-slate-300">{(c as any).bank || "-"}</td>
                    <td className="p-3 font-bold text-white">{customerName}</td>
                    <td className="p-3 font-mono font-bold text-emerald-400">{formatMoney(Number(c.amount) || 0, displayCurrency)}</td>
                    <td className="p-3 font-mono text-slate-400">{c.date}</td>
                    <td className="p-3"><span className={`px-2 py-1 rounded-md text-[10px] font-bold ${statusColor}`}>{(c as any).checkStatus || "برسم التحصيل"}</span></td>
                    <td className="p-3 text-center">
                      <button onClick={() => prepareShare(c)} className="p-1.5 bg-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white rounded-lg transition-colors" title="مشاركة"><Share2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-lg shadow-2xl my-8">
            <div className="p-4 border-b border-[#1E3A8A] flex justify-between items-center bg-[#0A192F]">
              <h3 className="font-bold text-white">إضافة شيك / كمبيالة</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">النوع</label>
                  <select value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white">
                    <option value="شيك">شيك</option>
                    <option value="كمبيالة">كمبيالة</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رقم الشيك *</label>
                  <input type="text" value={formData.checkNumber} onChange={(e) => setFormData({...formData, checkNumber: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">البنك</label>
                <input type="text" value={formData.bank} onChange={(e) => setFormData({...formData, bank: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white" />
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
                  <input type="number" value={formData.amount || ""} onChange={(e) => setFormData({...formData, amount: Number(e.target.value)})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">تاريخ الاستحقاق</label>
                  <input type="date" value={formData.dueDate} onChange={(e) => setFormData({...formData, dueDate: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">الحالة</label>
                <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white">
                  <option value="برسم التحصيل">برسم التحصيل</option>
                  <option value="محصل">محصل</option>
                  <option value="مرتجع">مرتجع</option>
                  <option value="مظهور">مظهور</option>
                </select>
              </div>
            </div>
            <div className="p-4 border-t border-[#1E3A8A] flex justify-end gap-2">
              <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 bg-[#0A192F] text-slate-300 rounded-xl text-xs font-bold">إلغاء</button>
              <button onClick={handleSave} className="px-5 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> حفظ</button>
            </div>
          </div>
        </div>
      )}

      <ARShareModal
        isOpen={!!shareData}
        onClose={() => setShareData(null)}
        title="مشاركة بيانات الشيك"
        shareData={shareData}
      />
    </div>
  );
};
