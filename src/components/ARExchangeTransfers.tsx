import React, { useState, useMemo } from "react";
import { Plus, Search, Share2, X, CheckCircle2, Building2 } from "lucide-react";
import { Customer, Voucher, CurrencyCode, ERPState } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { ARShareModal } from "./ARShareModal";
import { SmartCustomerSearch } from "./SmartCustomerSearch";

interface ARExchangeTransfersProps {
  customers?: Customer[];
  vouchers?: Voucher[];
  displayCurrency?: CurrencyCode;
  onSaveVoucher?: (voucher: Voucher) => void;
  onUpdateErpState?: (partial: Partial<ERPState> | ((prev: ERPState) => Partial<ERPState>)) => void;
}

export const ARExchangeTransfers: React.FC<ARExchangeTransfersProps> = ({
  customers = [],
  vouchers = [],
  displayCurrency = 'YER_SANAA',
  onSaveVoucher,
  onUpdateErpState,
}) => {
  const safeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers.filter(Boolean) : [];

  const [searchTerm, setSearchTerm] = useState("");
  const [filterExchange, setFilterExchange] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [shareData, setShareData] = useState<any>(null);

  const [formData, setFormData] = useState({
    exchangeName: "الأمين",
    transferNumber: "",
    senderName: "",
    customerId: "",
    amount: 0,
    date: new Date().toISOString().split("T")[0],
    status: "قيد الانتظار",
    notes: "",
  });

  const transfers = useMemo(() => {
    return safeVouchers.filter(v => (v?.type as any) === "EXCHANGE_TRANSFER");
  }, [safeVouchers]);

  const filteredTransfers = useMemo(() => {
    return transfers.filter(t => {
      const matchExchange = filterExchange === "ALL" || (t as any).exchangeName === filterExchange;
      const matchStatus = filterStatus === "ALL" || (t as any).transferStatus === filterStatus;
      const customerName = safeCustomers.find(cust => cust.id === t.customerId)?.nameAr || "";
      const matchSearch = !searchTerm.trim() || 
        ((t as any).transferNumber || "").includes(searchTerm) ||
        ((t as any).senderName || "").includes(searchTerm) ||
        customerName.includes(searchTerm);
      return matchExchange && matchStatus && matchSearch;
    });
  }, [transfers, filterExchange, filterStatus, searchTerm, safeCustomers]);

  const stats = useMemo(() => {
    let pending = 0, received = 0, cancelled = 0, totalReceived = 0;
    transfers.forEach(t => {
      const status = (t as any).transferStatus || "قيد الانتظار";
      const amount = Number(t.amount) || 0;
      if (status === "قيد الانتظار") pending++;
      else if (status === "مستلمة") { received++; totalReceived += amount; }
      else if (status === "ملغاة") cancelled++;
    });
    return { pending, received, cancelled, totalReceived };
  }, [transfers]);

  const handleSave = () => {
    if (!formData.customerId || formData.amount <= 0 || !formData.transferNumber) {
      alert("يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم الحوالة)");
      return;
    }
    
    // 🟢 1. خصم المبلغ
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
        id: `transfer-${Date.now()}`,
        voucherNumber: formData.transferNumber,
        customerId: formData.customerId,
        amount: formData.amount,
        date: formData.date,
        type: "EXCHANGE_TRANSFER",
        currency: displayCurrency,
        exchangeName: formData.exchangeName,
        senderName: formData.senderName,
        transferStatus: formData.status,
        notes: formData.notes,
      };
      onSaveVoucher(newVoucher);
      setIsModalOpen(false);
      setFormData({ exchangeName: "الأمين", transferNumber: "", senderName: "", customerId: "", amount: 0, date: new Date().toISOString().split("T")[0], status: "قيد الانتظار", notes: "" });
    }
  };

  const prepareShare = (t: any) => {
    const customer = safeCustomers.find(cust => cust.id === t.customerId);
    const customerName = customer?.nameAr || "عميل";
    const currentBalance = customer?.currentBalance || 0;
    const paidAmount = Number(t.amount) || 0;
    
    setShareData({
      customerName,
      phone: customer?.phone || "",
      email: (customer as any)?.email || "",
      amount: paidAmount,
      previousBalance: currentBalance + paidAmount,
      remainingBalance: currentBalance,
      currency: displayCurrency,
      date: t.date,
      reference: t.voucherNumber,
      status: t.transferStatus,
      extraFields: [
        { label: "الصرافة", value: t.exchangeName || "-" },
        { label: "المرسل", value: t.senderName || "-" },
      ]
    });
  };

  return (
    <div className="space-y-6 text-slate-100 bg-[#0A192F] p-2 rounded-2xl" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E3A8A]/50 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white"><Building2 className="w-5 h-5" /></div>
          <div>
            <h2 className="text-xl font-bold text-white">حوالات الصرافة</h2>
            <p className="text-xs text-slate-400">تسجيل ومتابعة الحوالات الواردة من شركات الصرافة</p>
          </div>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة حوالة
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">قيد الانتظار</span>
          <span className="text-lg font-black text-amber-400 font-mono">{stats.pending} حوالة</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">المبالغ المستلمة</span>
          <span className="text-lg font-black text-emerald-400 font-mono">{formatMoney(stats.totalReceived, displayCurrency)}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">حوالات مستلمة</span>
          <span className="text-lg font-black text-blue-400 font-mono">{stats.received} حوالة</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">حوالات ملغاة</span>
          <span className="text-lg font-black text-rose-400 font-mono">{stats.cancelled} حوالة</span>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-3 bg-[#112240] p-3 rounded-xl border border-[#1E3A8A]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-500" />
          <input type="text" placeholder="بحث برقم الحوالة، المرسل، أو العميل..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2 text-sm text-white" />
        </div>
        <select value={filterExchange} onChange={(e) => setFilterExchange(e.target.value)} className="bg-[#0A192F] border border-[#1E3A8A] text-white rounded-xl px-3 py-2 text-sm w-full md:w-auto">
          <option value="ALL">كل الصرافات</option>
          <option value="الأمين">الأمين</option>
          <option value="الكريمي">الكريمي</option>
          <option value="الأمل">الأمل</option>
          <option value="البنك">البنك</option>
          <option value="أخرى">أخرى</option>
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="bg-[#0A192F] border border-[#1E3A8A] text-white rounded-xl px-3 py-2 text-sm w-full md:w-auto">
          <option value="ALL">كل الحالات</option>
          <option value="قيد الانتظار">قيد الانتظار</option>
          <option value="مستلمة">مستلمة</option>
          <option value="ملغاة">ملغاة</option>
        </select>
      </div>

      <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs min-w-[800px]">
            <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3">الصرافة</th>
                <th className="p-3">رقم الحوالة</th>
                <th className="p-3">المرسل</th>
                <th className="p-3">العميل</th>
                <th className="p-3">المبلغ</th>
                <th className="p-3">التاريخ</th>
                <th className="p-3">الحالة</th>
                <th className="p-3 text-center">مشاركة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {filteredTransfers.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-500">لا توجد حوالات مسجلة</td></tr>
              ) : filteredTransfers.map(t => {
                const customerName = safeCustomers.find(cust => cust.id === t.customerId)?.nameAr || "عميل";
                const statusColor = (t as any).transferStatus === "مستلمة" ? "text-emerald-400 bg-emerald-500/20" : (t as any).transferStatus === "ملغاة" ? "text-rose-400 bg-rose-500/20" : "text-amber-400 bg-amber-500/20";
                return (
                  <tr key={t.id} className="hover:bg-[#0A192F]/60">
                    <td className="p-3 font-bold text-blue-400">{(t as any).exchangeName || "-"}</td>
                    <td className="p-3 font-mono text-white">{t.voucherNumber}</td>
                    <td className="p-3 text-slate-300">{(t as any).senderName || "-"}</td>
                    <td className="p-3 font-bold text-white">{customerName}</td>
                    <td className="p-3 font-mono font-bold text-emerald-400">{formatMoney(Number(t.amount) || 0, displayCurrency)}</td>
                    <td className="p-3 font-mono text-slate-400">{t.date}</td>
                    <td className="p-3"><span className={`px-2 py-1 rounded-md text-[10px] font-bold ${statusColor}`}>{(t as any).transferStatus || "قيد الانتظار"}</span></td>
                    <td className="p-3 text-center">
                      <button onClick={() => prepareShare(t)} className="p-1.5 bg-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white rounded-lg transition-colors" title="مشاركة"><Share2 className="w-4 h-4" /></button>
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
              <h3 className="font-bold text-white">إضافة حوالة صرافة</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الصرافة</label>
                  <select value={formData.exchangeName} onChange={(e) => setFormData({...formData, exchangeName: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white">
                    <option value="الأمين">الأمين</option>
                    <option value="الكريمي">الكريمي</option>
                    <option value="الأمل">الأمل</option>
                    <option value="البنك">البنك</option>
                    <option value="أخرى">أخرى</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رقم الحوالة *</label>
                  <input type="text" value={formData.transferNumber} onChange={(e) => setFormData({...formData, transferNumber: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">اسم المرسل</label>
                <input type="text" value={formData.senderName} onChange={(e) => setFormData({...formData, senderName: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white" />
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
                  <label className="block text-xs font-bold text-slate-300 mb-1">التاريخ</label>
                  <input type="date" value={formData.date} onChange={(e) => setFormData({...formData, date: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">الحالة</label>
                <select value={formData.status} onChange={(e) => setFormData({...formData, status: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white">
                  <option value="قيد الانتظار">قيد الانتظار</option>
                  <option value="مستلمة">مستلمة</option>
                  <option value="ملغاة">ملغاة</option>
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
        title="مشاركة بيانات حوالة الصرافة"
        shareData={shareData}
      />
    </div>
  );
};
