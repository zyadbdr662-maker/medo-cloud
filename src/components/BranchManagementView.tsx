import React, { useState } from "react";
import { BackButton } from "./common/BackButton";
import {
  Building2, Plus, Search, MapPin, Phone, User, CheckCircle2, X, Edit, Trash2, ArrowUpRight, DollarSign, Users, FileText, TrendingUp, Printer
} from "lucide-react";
import { Branch, Invoice, JournalEntry, Account, CostCenter, InventoryItem, Voucher, CashVaultItem, BankAccountItem, CurrencyInfo, CurrencyCode, ERPUser } from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { PrintPortal, triggerPortalPrint } from "./common/PrintPortal";
import {
  fetchBranchesFromCloud,
  upsertBranchToCloud,
  deleteBranchFromCloud,
  resolveActiveTenantSlug,
} from "../services/branchAccountingService";

interface BranchManagementViewProps {
  branches: Branch[];
  activeBranchId: string;
  onSetActiveBranchId: (id: string) => void;
  onSaveBranch: (branch: Branch) => void;
  onDeleteBranch: (id: string) => void;
  invoices: Invoice[];
  bills: Invoice[];
  journalEntries: JournalEntry[];
  accounts: Account[];
  costCenters: CostCenter[];
  inventoryItems: InventoryItem[];
  vouchers: Voucher[];
  cashVaults: CashVaultItem[];
  bankAccounts: BankAccountItem[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  currentUser: ERPUser;
  onOpenAi?: () => void;
  onShareReport?: (data: any) => void;
}

export const BranchManagementView: React.FC<BranchManagementViewProps> = ({
  branches = [],
  activeBranchId,
  onSetActiveBranchId,
  onSaveBranch,
  onDeleteBranch,
  invoices = [],
  journalEntries = [],
  currencies = [],
  displayCurrency,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Partial<Branch> | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [branchToDelete, setBranchToDelete] = useState<Branch | null>(null);
  const [isPrintMode, setIsPrintMode] = useState(false);

  React.useEffect(() => {
    const activeSlug = resolveActiveTenantSlug();
    fetchBranchesFromCloud(activeSlug).then((cloudList) => {
      cloudList.forEach((cb) => {
        if (!branches.some((lb) => lb.id === cb.id)) {
          onSaveBranch(cb);
        }
      });
    });
  }, []);

  const filteredBranches = branches.filter(b => 
    (b.nameAr || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (b.city || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (b.code || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSave = async () => {
    if (!editingBranch?.nameAr?.trim()) {
      setFormError("يرجى إدخال اسم الفرع");
      return;
    }
    setFormError(null);
    const isBranchActive = (editingBranch as any).isActive ?? editingBranch.status !== "INACTIVE";
    const newBranch: Branch = {
      id: editingBranch.id || `br-${Date.now()}`,
      code: editingBranch.code?.trim() || `BR-${branches.length + 1}`,
      nameAr: editingBranch.nameAr.trim(),
      nameEn: editingBranch.nameEn || "",
      city: editingBranch.city || "",
      address: editingBranch.address || "",
      phone: editingBranch.phone || "",
      managerName: editingBranch.managerName || "",
      currency: editingBranch.currency || "YER_SANAA",
      status: isBranchActive ? "ACTIVE" : "INACTIVE",
    };
    onSaveBranch(newBranch);
    await upsertBranchToCloud(newBranch, resolveActiveTenantSlug());
    setIsAddModalOpen(false);
    setEditingBranch(null);
  };

  // KPI Calculations
  const totalBranches = branches.length;
  const activeBranches = branches.filter(b => (b as any).isActive !== false && b.status !== "INACTIVE").length;
  const totalInvoices = invoices.length;

  return (
    <div className="w-full min-h-screen bg-[#0A192F] text-white p-4 md:p-6 space-y-6 animate-in fade-in" dir="rtl">
      
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A] p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#1E3A8A] flex items-center justify-center text-[#C9A227] shadow-inner border border-[#C9A227]/30">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">إدارة الفروع والمواقع</h1>
            <p className="text-xs text-slate-400 mt-1">متابعة أداء الفروع، تعيين المدراء، وإدارة المواقع الجغرافية</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => triggerPortalPrint(setIsPrintMode)}
            className="px-3.5 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-200 font-bold rounded-xl text-xs flex items-center gap-2 transition-all border border-[#1E3A8A]"
          >
            <Printer className="w-4 h-4 text-[#C9A227]" />
            <span>طباعة الفروع</span>
          </button>
          <button
            onClick={() => {
              setFormError(null);
              setEditingBranch({ nameAr: "", code: `BR-${branches.length + 1}`, city: "", address: "", phone: "", managerName: "", status: "ACTIVE" });
              setIsAddModalOpen(true);
            }}
            className="px-4 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg border border-[#C9A227]/30"
          >
            <Plus className="w-4 h-4 text-[#C9A227]" />
            إضافة فرع جديد
          </button>
          <BackButton variant="close" />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي الفروع</span>
            <span className="text-2xl font-black text-white">{totalBranches} <span className="text-xs font-normal text-slate-500">فرع</span></span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#1E3A8A]/50 border border-[#C9A227]/20 flex items-center justify-center text-[#C9A227]">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">الفروع النشطة</span>
            <span className="text-2xl font-black text-emerald-400">{activeBranches}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#1E3A8A]/50 border border-[#C9A227]/20 flex items-center justify-center text-[#C9A227]">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي فواتير الفروع</span>
            <span className="text-2xl font-black text-[#C9A227]">{totalInvoices} <span className="text-xs font-normal text-slate-500">فاتورة</span></span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#1E3A8A]/50 border border-[#C9A227]/20 flex items-center justify-center text-[#C9A227]">
            <FileText className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
        <input
          type="text"
          placeholder="بحث باسم الفرع، المدينة، أو الكود..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A227] placeholder:text-slate-500"
        />
      </div>

      {/* Branches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredBranches.map((branch) => {
          const isActive = activeBranchId === branch.id;
          return (
            <div
              key={branch.id}
              className={`bg-[#112240] border ${
                isActive ? "border-[#C9A227] shadow-lg shadow-[#C9A227]/10" : "border-[#1E3A8A]/60 hover:border-[#1E3A8A]"
              } rounded-2xl p-5 space-y-4 transition-all relative overflow-hidden group`}
            >
              {isActive && (
                <div className="absolute top-0 right-0 bg-[#C9A227] text-slate-950 text-[10px] font-black px-3 py-1 rounded-bl-lg">
                  الفرع النشط حالياً
                </div>
              )}

              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#1E3A8A] flex items-center justify-center text-[#C9A227]">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-white text-base">{branch.nameAr}</h3>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[10px] font-mono text-[#C9A227] bg-[#1E3A8A]/50 px-2 py-0.5 rounded border border-[#C9A227]/20">
                        {branch.code}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        branch.status === "INACTIVE"
                          ? "bg-rose-950/70 text-rose-300 border-rose-700/50"
                          : "bg-emerald-950/70 text-emerald-300 border-emerald-700/50"
                      }`}>
                        {branch.status === "INACTIVE" ? "متوقف" : "نشط"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-300 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" />
                  <span>{branch.city ? `${branch.city} - ` : ""}{branch.address || "-"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>المدير: {branch.managerName || "غير محدد"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
                  <span dir="ltr">{branch.phone || "-"}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-[#1E3A8A]/40">
                {!isActive && (
                  <button
                    onClick={() => onSetActiveBranchId(branch.id)}
                    className="flex-1 py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-lg text-xs font-bold transition-colors border border-[#C9A227]/30"
                  >
                    تفعيل الفرع
                  </button>
                )}
                <button
                  onClick={() => {
                    setFormError(null);
                    setEditingBranch(branch);
                    setIsAddModalOpen(true);
                  }}
                  className="p-2 bg-[#0A192F] text-slate-300 hover:text-[#C9A227] rounded-lg border border-[#1E3A8A] transition-colors"
                >
                  <Edit className="w-4 h-4" />
                </button>
                {!isActive && branches.length > 1 && (
                  <button
                    onClick={() => setBranchToDelete(branch)}
                    className="p-2 bg-[#0A192F] text-rose-400 hover:bg-rose-950 rounded-lg border border-[#1E3A8A] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Branch Modal */}
      {isAddModalOpen && editingBranch && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#0A192F]/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E3A8A] pb-3">
              <h3 className="font-bold text-white text-base">
                {editingBranch.id ? "تعديل بيانات الفرع" : "إضافة فرع جديد"}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-[#1E3A8A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">اسم الفرع *</label>
                <input
                  type="text"
                  value={editingBranch.nameAr || ""}
                  onChange={(e) => setEditingBranch({ ...editingBranch, nameAr: e.target.value })}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  placeholder="مثال: فرع تعز - الحوبان"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">المدينة</label>
                  <input
                    type="text"
                    value={editingBranch.city || ""}
                    onChange={(e) => setEditingBranch({ ...editingBranch, city: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    placeholder="تعز"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الكود</label>
                  <input
                    type="text"
                    value={editingBranch.code || ""}
                    onChange={(e) => setEditingBranch({ ...editingBranch, code: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
                    placeholder="BR-02"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">العنوان التفصيلي</label>
                <input
                  type="text"
                  value={editingBranch.address || ""}
                  onChange={(e) => setEditingBranch({ ...editingBranch, address: e.target.value })}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  placeholder="شارع جمال - أمام البنك..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">اسم مدير الفرع</label>
                  <input
                    type="text"
                    value={editingBranch.managerName || ""}
                    onChange={(e) => setEditingBranch({ ...editingBranch, managerName: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    placeholder="أ. أحمد..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={editingBranch.phone || ""}
                    onChange={(e) => setEditingBranch({ ...editingBranch, phone: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
                    placeholder="04 000 000"
                    dir="ltr"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingBranch.status !== "INACTIVE"}
                  onChange={(e) =>
                    setEditingBranch({
                      ...editingBranch,
                      status: e.target.checked ? "ACTIVE" : "INACTIVE",
                    })
                  }
                  className="w-4 h-4 rounded text-[#C9A227]"
                />
                <span className="text-xs font-bold text-slate-200">حالة الفرع: نشط ومفعل (is_active)</span>
              </label>

              {formError && (
                <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-700 text-rose-300 text-xs font-bold">
                  {formError}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 bg-[#0A192F] text-slate-300 rounded-xl text-xs font-bold hover:bg-[#112240]"
              >
                إلغاء
              </button>
              <button
                onClick={handleSave}
                className="px-5 py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 border border-[#C9A227]/30"
              >
                <CheckCircle2 className="w-4 h-4 text-[#C9A227]" /> حفظ الفرع
              </button>
            </div>
          </div>
        </div>
      )}

      {branchToDelete && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-[#0A192F]/80 backdrop-blur-sm">
          <div className="bg-[#112240] border border-rose-800 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <h3 className="text-sm font-black text-white">تأكيد حذف الفرع</h3>
            <p className="text-xs text-slate-300">
              هل أنت متأكد من حذف فرع <strong className="text-rose-300">{branchToDelete.nameAr}</strong>؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBranchToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = branchToDelete.id;
                  onDeleteBranch(id);
                  await deleteBranchFromCloud(id, resolveActiveTenantSlug());
                  setBranchToDelete(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
      <PrintPortal isOpen={isPrintMode} title="دليل الفروع والمواقع المعتمدة">
        <div className="max-w-3xl mx-auto bg-white text-black p-4 space-y-3 text-xs" dir="rtl">
          <div className="flex justify-between border border-black p-2 font-bold">
            <span>إجمالي الفروع: {totalBranches}</span>
            <span>الفروع النشطة: {activeBranches}</span>
          </div>
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b-2 border-black">
                <th className="py-1.5">الكود</th>
                <th className="py-1.5">اسم الفرع</th>
                <th className="py-1.5">المدينة</th>
                <th className="py-1.5">العنوان</th>
                <th className="py-1.5">المدير</th>
                <th className="py-1.5">الهاتف</th>
                <th className="py-1.5 text-center">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {filteredBranches.map((b) => (
                <tr key={b.id} className="border-b border-black/30">
                  <td className="py-1.5 font-mono">{b.code}</td>
                  <td className="py-1.5 font-semibold">{b.nameAr}</td>
                  <td className="py-1.5">{b.city || "-"}</td>
                  <td className="py-1.5">{b.address || "-"}</td>
                  <td className="py-1.5">{b.managerName || "-"}</td>
                  <td className="py-1.5 font-mono">{b.phone || "-"}</td>
                  <td className="py-1.5 text-center">{(b as any).isActive === false || b.status === "INACTIVE" ? "متوقف" : "نشط"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintPortal>
    </div>
  );
};
