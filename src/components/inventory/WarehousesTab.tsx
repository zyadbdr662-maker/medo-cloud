import React, { useEffect, useState } from "react";
import { Building2, Plus, Edit3, CheckCircle2, XCircle, X, Search, Warehouse, Loader2 } from "lucide-react";
import { Branch, InventoryItem } from "../../types/erp";
import {
  WarehouseRecord,
  fetchWarehouses,
  saveWarehouse,
  fetchTenantBranches,
  resolveActiveTenantSlug,
} from "../../services/procurementService";

interface WarehousesTabProps {
  inventoryItems: InventoryItem[];
  tenantSlug?: string;
  selectedBranchId?: string;
  onWarehousesUpdated?: (warehouses: WarehouseRecord[]) => void;
  onNotify?: (type: "SUCCESS" | "ERROR", text: string) => void;
}

export const WarehousesTab: React.FC<WarehousesTabProps> = ({
  inventoryItems = [],
  tenantSlug,
  selectedBranchId,
  onWarehousesUpdated,
  onNotify,
}) => {
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<WarehouseRecord | null>(null);
  const [formBranchId, setFormBranchId] = useState("");
  const [formName, setFormName] = useState("");
  const [formIsActive, setFormIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const resolvedSlug = tenantSlug || resolveActiveTenantSlug();

  const loadData = async () => {
    setLoading(true);
    const [whList, brList] = await Promise.all([
      fetchWarehouses(resolvedSlug),
      fetchTenantBranches(resolvedSlug),
    ]);
    setWarehouses(whList);
    onWarehousesUpdated?.(whList);
    setBranches(brList);
    if (!formBranchId && brList.length > 0) {
      setFormBranchId(
        selectedBranchId && selectedBranchId !== "ALL" ? selectedBranchId : brList[0].id
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, [resolvedSlug]);

  const openAddModal = () => {
    setEditingWarehouse(null);
    setFormName("");
    setFormBranchId(
      selectedBranchId && selectedBranchId !== "ALL"
        ? selectedBranchId
        : branches[0]?.id || "BR-SANAA-MAIN"
    );
    setFormIsActive(true);
    setIsModalOpen(true);
  };

  const openEditModal = (wh: WarehouseRecord) => {
    setEditingWarehouse(wh);
    setFormName(wh.warehouse_name);
    setFormBranchId(wh.branch_id);
    setFormIsActive(wh.is_active);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formBranchId) {
      onNotify?.("ERROR", "يرجى إدخال اسم المخزن واختيار الفرع المرتبط.");
      return;
    }
    setIsSaving(true);
    try {
      const { data } = await saveWarehouse(
        {
          id: editingWarehouse?.id,
          branch_id: formBranchId,
          warehouse_name: formName.trim(),
          is_active: formIsActive,
        },
        resolvedSlug
      );
      setWarehouses((prev) => {
        const next = editingWarehouse
          ? prev.map((w) => (w.id === data.id ? data : w))
          : [data, ...prev];
        onWarehousesUpdated?.(next);
        return next;
      });
      setIsModalOpen(false);
      onNotify?.("SUCCESS", editingWarehouse ? `✅ تم تحديث بيانات المخزن (${data.warehouse_name})` : `✅ تم إضافة المخزن (${data.warehouse_name}) بنجاح`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (wh: WarehouseRecord) => {
    const { data } = await saveWarehouse(
      {
        id: wh.id,
        branch_id: wh.branch_id,
        warehouse_name: wh.warehouse_name,
        is_active: !wh.is_active,
      },
      resolvedSlug
    );
    setWarehouses((prev) => {
      const next = prev.map((w) => (w.id === data.id ? data : w));
      onWarehousesUpdated?.(next);
      return next;
    });
    onNotify?.("SUCCESS", `تم ${data.is_active ? "تفعيل" : "إيقاف"} المخزن: ${data.warehouse_name}`);
  };

  const getBranchName = (branchId: string) => {
    const br = branches.find((b) => b.id === branchId);
    return br ? `${br.nameAr}${br.city ? ` (${br.city})` : ""}` : branchId;
  };

  const filteredWarehouses = warehouses.filter((w) => {
    if (selectedBranchId && selectedBranchId !== "ALL" && w.branch_id !== selectedBranchId) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      w.warehouse_name.toLowerCase().includes(q) ||
      getBranchName(w.branch_id).toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-teal-500/15 text-teal-400 border border-teal-500/30">
            <Warehouse className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">إدارة المخازن والمستودعات المرتبطة بالفروع</h3>
            <p className="text-xs text-slate-400">إضافة وتعديل المخازن وتحديد الفرع الإداري المرتبط بكل مخزن (warehouses)</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-lg transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مخزن جديد</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-3.5 rounded-xl flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث باسم المخزن أو اسم الفرع..."
            className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white text-xs rounded-xl pr-9 pl-3 py-2 focus:outline-none focus:border-teal-500"
          />
        </div>
        <span className="text-xs text-slate-400 font-bold">الإجمالي: {filteredWarehouses.length} مخزن</span>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12 bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 text-slate-300 gap-2 text-xs">
          <Loader2 className="w-5 h-5 animate-spin text-teal-400" />
          <span>جاري تحميل قائمة المخازن...</span>
        </div>
      ) : filteredWarehouses.length === 0 ? (
        <div className="text-center py-12 bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 text-slate-400 text-xs">
          لا توجد مخازن مسجلة مطابقة للبحث.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredWarehouses.map((wh) => {
            const linkedItemsCount = inventoryItems.filter(
              (it) => (it.warehouseLocation || "").trim() === wh.warehouse_name.trim()
            ).length;

            return (
              <div
                key={wh.id}
                className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 space-y-3 hover:border-teal-500/40 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <Warehouse className="w-4 h-4 text-teal-400 shrink-0" />
                      <span>{wh.warehouse_name}</span>
                    </h4>
                    <div className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                      <span>الفرع: {getBranchName(wh.branch_id)}</span>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                      wh.is_active
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                    }`}
                  >
                    {wh.is_active ? "نشط" : "موقف"}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs bg-[#0A192F] px-3 py-2 rounded-xl border border-[#1E3A8A]/40">
                  <span className="text-slate-400">الأصناف المرتبطة بالاسم:</span>
                  <span className="font-mono font-bold text-teal-300">{linkedItemsCount} صنف</span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(wh)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-[#1E3A8A]/50 transition cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                    <span>تعديل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(wh)}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      wh.is_active
                        ? "bg-rose-950/70 hover:bg-rose-900 text-rose-300 border-rose-700/50"
                        : "bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border-emerald-700/50"
                    }`}
                  >
                    {wh.is_active ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{wh.is_active ? "إيقاف" : "تفعيل"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Warehouse Dialog */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/80 backdrop-blur-sm p-4">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/50">
              <h3 className="text-sm font-black text-white">
                {editingWarehouse ? "تعديل بيانات المخزن" : "إضافة مخزن جديد"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">اسم المخزن / المستودع *</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="مثال: مستودع صنعاء المركزي"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 focus:outline-none focus:border-teal-500"
                  required
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold mb-1">الفرع المرتبط (branch_id) *</label>
                <select
                  value={formBranchId}
                  onChange={(e) => setFormBranchId(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 focus:outline-none focus:border-teal-500"
                  required
                >
                  <option value="">-- اختر الفرع --</option>
                  {branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.nameAr} {br.city ? `(${br.city})` : ""}
                    </option>
                  ))}
                  {branches.length === 0 && (
                    <option value="BR-SANAA-MAIN">الفرع الرئيسي (BR-SANAA-MAIN)</option>
                  )}
                </select>
              </div>
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-teal-500"
                />
                <span className="text-slate-200 font-bold">المخزن نشط ومفعل للاستلام والصرف</span>
              </label>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold disabled:opacity-50"
                >
                  {isSaving ? "جاري الحفظ..." : "حفظ المخزن"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
