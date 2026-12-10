import React, { useState, useMemo } from "react";
import { Plus, Search, Share2, X, CheckCircle2, Wallet, Smartphone } from "lucide-react";
import { Customer, Voucher, CurrencyCode, ERPState } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { ARShareModal } from "./ARShareModal";
import { SmartCustomerSearch } from "./SmartCustomerSearch";

interface AREWalletsManagementProps {
  customers?: Customer[];
  vouchers?: Voucher[];
  displayCurrency?: CurrencyCode;
  onSaveVoucher?: (voucher: Voucher) => void;
  onUpdateErpState?: (partial: Partial<ERPState> | ((prev: ERPState) => Partial<ERPState>)) => void;
}

export const AREWalletsManagement: React.FC<AREWalletsManagementProps> = ({
  customers = [],
  vouchers = [],
  displayCurrency = 'YER_SANAA',
  onSaveVoucher,
  onUpdateErpState,
}) => {
  const safeCustomers = Array.isArray(customers) ? customers.filter(Boolean) : [];
  const safeVouchers = Array.isArray(vouchers) ? vouchers.filter(Boolean) : [];

  const [searchTerm, setSearchTerm] = useState("");
  const [filterWallet, setFilterWallet] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState("ALL");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [shareData, setShareData] = useState<any>(null);

  const [formData, setFormData] = useState({
    walletType: "جوالي",
    walletNumber: "",
    holderName: "",
    customerId: "",
    amount: 0,
    date: new Date().toISOString().split("T")[0],
    status: "مكتمل",
    notes: "",
  });

  const wallets = useMemo(() => {
    return safeVouchers.filter(v => (v?.type as any) === "EWALLET");
  }, [safeVouchers]);

  const filteredWallets = useMemo(() => {
    return wallets.filter(w => {
      const matchWallet = filterWallet === "ALL" || (w as any).walletType === filterWallet;
      const matchStatus = filterStatus === "ALL" || (w as any).walletStatus === filterStatus;
      const customerName = safeCustomers.find(cust => cust.id === w.customerId)?.nameAr || "";
      const matchSearch = !searchTerm.trim() || 
        ((w as any).walletNumber || "").includes(searchTerm) ||
        ((w as any).holderName || "").includes(searchTerm) ||
        customerName.includes(searchTerm);
      return matchWallet && matchStatus && matchSearch;
    });
  }, [wallets, filterWallet, filterStatus, searchTerm, safeCustomers]);

  const stats = useMemo(() => {
    let totalAmount = 0, pending = 0;
    const walletCounts: Record<string, number> = {};
    
    wallets.forEach(w => {
      const amount = Number(w.amount) || 0;
      totalAmount += amount;
      if ((w as any).walletStatus === "معلق") pending++;
      
      const type = (w as any).walletType || "أخرى";
      walletCounts[type] = (walletCounts[type] || 0) + 1;
    });

    let mostUsed = "-";
    let maxCount = 0;
    Object.entries(walletCounts).forEach(([type, count]) => {
      if (count > maxCount) { maxCount = count; mostUsed = type; }
    });

    return { totalAmount, count: wallets.length, pending, mostUsed };
  }, [wallets]);

  const handleSave = () => {
    if (!formData.customerId || formData.amount <= 0 || !formData.walletNumber) {
      alert("يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم المحفظة)");
      return;
    }
    
    // 🟢 1. خصم المبلغ من رصيد العميل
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
        id: `wallet-${Date.now()}`,
        voucherNumber: formData.walletNumber,
        customerId: formData.customerId,
        amount: formData.amount,
        date: formData.date,
        type: "EWALLET",
        currency: displayCurrency,
        walletType: formData.walletType,
        holderName: formData.holderName,
        walletStatus: formData.status,
        notes: formData.notes,
      };
      onSaveVoucher(newVoucher);
      setIsModalOpen(false);
      setFormData({ walletType: "جوالي", walletNumber: "", holderName: "", customerId: "", amount: 0, date: new Date().toISOString().split("T")[0], status: "مكتمل", notes: "" });
    }
  };

  const prepareShare = (w: any) => {
    const customer = safeCustomers.find(cust => cust.id === w.customerId);
    const customerName = customer?.nameAr || "عميل";
    const currentBalance = customer?.currentBalance || 0;
    const paidAmount = Number(w.amount) || 0;
    
    setShareData({
      customerName,
      phone: customer?.phone || "",
      email: (customer as any)?.email || "",
      amount: paidAmount,
      previousBalance: currentBalance + paidAmount,
      remainingBalance: currentBalance,
      currency: displayCurrency,
      date: w.date,
      reference: w.voucherNumber,
      status: w.walletStatus,
      extraFields: [
        { label: "المحفظة", value: w.walletType || "-" },
        { label: "صاحب المحفظة", value: w.holderName || "-" },
      ]
    });
  };

  return (
    <div className="space-y-6 text-slate-100 bg-[#0A192F] p-2 rounded-2xl" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#1E3A8A]/50 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white"><Wallet className="w-5 h-5" /></div>
          <div>
            <h2 className="text-xl font-bold text-white">المحافظ الإلكترونية</h2>
            <p className="text-xs text-slate-400">تسجيل ومتابعة عمليات الدفع عبر المحافظ (جوالي، كاش، وغيرها)</p>
          </div>
        </div>
        <button onClick={() => setIsModalOpen(true)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-2">
          <Plus className="w-4 h-4" /> إضافة عملية
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">عدد العمليات</span>
          <span className="text-lg font-black text-blue-400 font-mono">{stats.count} عملية</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">إجمالي المبالغ</span>
          <span className="text-lg font-black text-emerald-400 font-mono">{formatMoney(stats.totalAmount, displayCurrency)}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">أكثر محفظة استخداماً</span>
          <span className="text-lg font-black text-white font-mono">{stats.mostUsed}</span>
        </div>
        <div className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50">
          <span className="text-xs text-slate-400 block mb-1">عمليات معلقة</span>
          <span className="text-lg font-black text-amber-400 font-mono">{stats.pending} عملية</span>
        </div>
      </div>

      <div className="flex flex-col md:flex-row items-center gap-3 bg-[#112240] p-3 rounded-xl border border-[#1E3A8A]">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-3 top-2.5 text-slate-500" />
          <input type="text" placeholder="بحث برقم المحفظة، صاحبها، أو العميل..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2 text-sm text-white" />
        </div>
        <select value={filterWallet} onChange={(e) => setFilterWallet(e.target.value)} className="bg-[#0A192F] border border-[#1E3A8A] text-white rounded-xl px-3 py-2 text-sm w-full md:w-auto">
          <option value="ALL">كل المحافظ</option>
          <option value="جوالي">جوالي</option>
          <option value="كاش">كاش (Cash)</option>
          <option value="أم فلوس">أم فلوس</option>
          <option value="سداد">سداد</option>
          <option value="يمن موبايل">يمن موبايل</option>
          <option value="أخرى">أخرى</option>
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="bg-[#0A192F] border border-[#1E3A8A] text-white rounded-xl px-3 py-2 text-sm w-full md:w-auto">
          <option value="ALL">كل الحالات</option>
          <option value="مكتمل">مكتمل</option>
          <option value="معلق">معلق</option>
          <option value="ملغي">ملغي</option>
        </select>
      </div>

      <div className="border border-[#1E3A8A]/50 rounded-2xl overflow-hidden bg-[#112240]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs min-w-[800px]">
            <thead className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3">المحفظة</th>
                <th className="p-3">رقم المحفظة</th>
                <th className="p-3">صاحب المحفظة</th>
                <th className="p-3">العميل</th>
                <th className="p-3">المبلغ</th>
                <th className="p-3">التاريخ</th>
                <th className="p-3">الحالة</th>
                <th className="p-3 text-center">مشاركة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {filteredWallets.length === 0 ? (
                <tr><td colSpan={8} className="p-8 text-center text-slate-500">لا توجد عمليات مسجلة</td></tr>
              ) : filteredWallets.map(w => {
                const customerName = safeCustomers.find(cust => cust.id === w.customerId)?.nameAr || "عميل";
                const statusColor = (w as any).walletStatus === "مكتمل" ? "text-emerald-400 bg-emerald-500/20" : (w as any).walletStatus === "ملغي" ? "text-rose-400 bg-rose-500/20" : "text-amber-400 bg-amber-500/20";
                return (
                  <tr key={w.id} className="hover:bg-[#0A192F]/60">
                    <td className="p-3 font-bold text-blue-400 flex items-center gap-1.5"><Smartphone className="w-3.5 h-3.5"/> {(w as any).walletType || "-"}</td>
                    <td className="p-3 font-mono text-white">{w.voucherNumber}</td>
                    <td className="p-3 text-slate-300">{(w as any).holderName || "-"}</td>
                    <td className="p-3 font-bold text-white">{customerName}</td>
                    <td className="p-3 font-mono font-bold text-emerald-400">{formatMoney(Number(w.amount) || 0, displayCurrency)}</td>
                    <td className="p-3 font-mono text-slate-400">{w.date}</td>
                    <td className="p-3"><span className={`px-2 py-1 rounded-md text-[10px] font-bold ${statusColor}`}>{(w as any).walletStatus || "مكتمل"}</span></td>
                    <td className="p-3 text-center">
                      <button onClick={() => prepareShare(w)} className="p-1.5 bg-blue-500/20 text-blue-400 hover:bg-blue-600 hover:text-white rounded-lg transition-colors" title="مشاركة"><Share2 className="w-4 h-4" /></button>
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
              <h3 className="font-bold text-white">إضافة عملية محفظة</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">نوع المحفظة</label>
                  <select value={formData.walletType} onChange={(e) => setFormData({...formData, walletType: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white">
                    <option value="جوالي">جوالي</option>
                    <option value="كاش">كاش (Cash)</option>
                    <option value="أم فلوس">أم فلوس</option>
                    <option value="سداد">سداد</option>
                    <option value="يمن موبايل">يمن موبايل</option>
                    <option value="أخرى">أخرى</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رقم المحفظة *</label>
                  <input type="text" value={formData.walletNumber} onChange={(e) => setFormData({...formData, walletNumber: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white font-mono" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">اسم صاحب المحفظة</label>
                <input type="text" value={formData.holderName} onChange={(e) => setFormData({...formData, holderName: e.target.value})} className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-sm text-white" />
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
                  <option value="مكتمل">مكتمل</option>
                  <option value="معلق">معلق</option>
                  <option value="ملغي">ملغي</option>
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
        title="مشاركة بيانات المحفظة"
        shareData={shareData}
      />
    </div>
  );
};
