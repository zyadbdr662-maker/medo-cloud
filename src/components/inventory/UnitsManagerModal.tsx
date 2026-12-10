import React, { useState } from "react";
import { Layers, Plus, Trash2, CheckCircle2, X, Scale } from "lucide-react";
import { InventoryItem, ItemUnitHierarchy } from "../../types/erp";
import { TenantIsolationService } from "../../services/tenantIsolationService";

export interface ManagedUnitDefinition {
  id: string;
  name: string;
  baseReference: string;
  conversionFactor: number;
  category: string;
}

const DEFAULT_MANAGED_UNITS: ManagedUnitDefinition[] = [
  { id: "u-carton", name: "كرتون", baseReference: "حبة", conversionFactor: 24, category: "تعبئة" },
  { id: "u-bundle", name: "شدة", baseReference: "علبة", conversionFactor: 12, category: "تعبئة" },
  { id: "u-box", name: "علبة", baseReference: "حبة", conversionFactor: 1, category: "وحدة صغرى" },
  { id: "u-bag", name: "كيس", baseReference: "كيلو", conversionFactor: 50, category: "أوزان" },
  { id: "u-kilo", name: "كيلو", baseReference: "جرام", conversionFactor: 1000, category: "أوزان" },
  { id: "u-quarter-kilo", name: "ربع كيلو", baseReference: "كيلو", conversionFactor: 0.25, category: "أوزان" },
];

interface UnitsManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  onApplyHierarchyToItem?: (item: InventoryItem, hierarchy: ItemUnitHierarchy) => void;
}

export const UnitsManagerModal: React.FC<UnitsManagerModalProps> = ({
  isOpen,
  onClose,
  inventoryItems,
  onApplyHierarchyToItem,
}) => {
  const tenantSlug =
    (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
    TenantIsolationService.resolveActiveTenant() ||
    "medo-tech";
  const storageKey = `medo_units_catalog_${tenantSlug}`;

  const [units, setUnits] = useState<ManagedUnitDefinition[]>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : DEFAULT_MANAGED_UNITS;
    } catch {
      return DEFAULT_MANAGED_UNITS;
    }
  });

  const [newName, setNewName] = useState("");
  const [newBaseRef, setNewBaseRef] = useState("حبة");
  const [newFactor, setNewFactor] = useState<number>(12);
  const [newCategory, setNewCategory] = useState("تعبئة");

  const [selectedItemId, setSelectedItemId] = useState<string>(inventoryItems[0]?.id || "");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const persistUnits = (next: ManagedUnitDefinition[]) => {
    setUnits(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Safe fallback
    }
  };

  const handleAddUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const next: ManagedUnitDefinition[] = [
      ...units,
      {
        id: `u-${Date.now()}`,
        name: newName.trim(),
        baseReference: newBaseRef.trim() || "حبة",
        conversionFactor: Number(newFactor) || 1,
        category: newCategory.trim() || "عام",
      },
    ];
    persistUnits(next);
    setNewName("");
    setStatusMessage(`✅ تم حفظ وحدة "${newName.trim()}" بنجاح.`);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const handleDeleteUnit = (id: string) => {
    persistUnits(units.filter((u) => u.id !== id));
  };

  const handleApplyWeightPreset = () => {
    const targetItem = inventoryItems.find((i) => i.id === selectedItemId) || inventoryItems[0];
    if (!targetItem || !onApplyHierarchyToItem) {
      setStatusMessage("⚠️ اختر صنفاً أولاً لتطبيق معاملات التحويل عليه.");
      return;
    }

    const hierarchy: ItemUnitHierarchy = {
      baseUnit: "كيس",
      levels: [
        { id: `lvl-1-${Date.now()}`, level: 1, unitName: "كيس", conversionFactor: 1, cumulativeFactor: 1, isActive: true },
        { id: `lvl-2-${Date.now()}`, level: 2, unitName: "كيلو", conversionFactor: 50, cumulativeFactor: 50, isActive: true },
        { id: `lvl-3-${Date.now()}`, level: 3, unitName: "ربع كيلو", conversionFactor: 4, cumulativeFactor: 200, isActive: true },
      ],
      notes: "توزيع أوزان قياسي (1 كيس = 50 كيلو = 200 ربع كيلو)",
    };

    onApplyHierarchyToItem(targetItem, hierarchy);
    setStatusMessage(`✅ تم ربط وحدات التحويل (كيس ← كيلو ← ربع كيلو) بالصنف: ${targetItem.nameAr}`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleApplyPackPreset = () => {
    const targetItem = inventoryItems.find((i) => i.id === selectedItemId) || inventoryItems[0];
    if (!targetItem || !onApplyHierarchyToItem) {
      setStatusMessage("⚠️ اختر صنفاً أولاً لتطبيق معاملات التحويل عليه.");
      return;
    }

    const hierarchy: ItemUnitHierarchy = {
      baseUnit: "كرتون",
      levels: [
        { id: `lvl-1-${Date.now()}`, level: 1, unitName: "كرتون", conversionFactor: 1, cumulativeFactor: 1, isActive: true },
        { id: `lvl-2-${Date.now()}`, level: 2, unitName: "شدة", conversionFactor: 12, cumulativeFactor: 12, isActive: true },
        { id: `lvl-3-${Date.now()}`, level: 3, unitName: "علبة", conversionFactor: 10, cumulativeFactor: 120, isActive: true },
      ],
      notes: "توزيع تعبئة قياسي (1 كرتون = 12 شدة = 120 علبة)",
    };

    onApplyHierarchyToItem(targetItem, hierarchy);
    setStatusMessage(`✅ تم ربط وحدات التحويل (كرتون ← شدة ← علبة) بالصنف: ${targetItem.nameAr}`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto" dir="rtl">
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden my-6">
        <div className="px-6 py-4 bg-[#0A192F] border-b border-[#1E3A8A] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">إدارة وحدات القياس ومعاملات التحويل</h3>
              <p className="text-[11px] text-slate-400">كرتون، شدة، علبة، كيس، كيلو، ربع كيلو — بأسلوب إدارة العملات</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs max-h-[78vh] overflow-y-auto">
          {statusMessage && (
            <div className="px-4 py-2.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-emerald-300 font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Add Unit Form */}
          <form onSubmit={handleAddUnit} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 bg-[#0A192F] p-3.5 rounded-xl border border-[#1E3A8A]/60">
            <div>
              <label className="block text-slate-400 mb-1">اسم الوحدة *</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="مثال: نصف كيلو / باكت"
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-white"
                required
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">الوحدة المرجعية</label>
              <input
                type="text"
                value={newBaseRef}
                onChange={(e) => setNewBaseRef(e.target.value)}
                placeholder="كيلو / حبة / علبة"
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">معامل التحويل</label>
              <input
                type="number"
                step="any"
                min="0.001"
                value={newFactor}
                onChange={(e) => setNewFactor(Number(e.target.value) || 1)}
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">التصنيف</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-white"
              >
                <option value="تعبئة">تعبئة</option>
                <option value="أوزان">أوزان</option>
                <option value="سوائل">سوائل</option>
                <option value="وحدة صغرى">وحدة صغرى</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-black transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة وحدة</span>
              </button>
            </div>
          </form>

          {/* Units Matrix Table */}
          <div className="border border-[#1E3A8A] rounded-xl overflow-hidden">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3">الوحدة</th>
                  <th className="p-3">التصنيف</th>
                  <th className="p-3">معادلة التحويل</th>
                  <th className="p-3 text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {units.map((u) => (
                  <tr key={u.id} className="hover:bg-[#0A192F]/50">
                    <td className="p-3 font-bold text-white">{u.name}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-700/40 text-[10px] font-bold">
                        {u.category}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-amber-300">
                      1 {u.name} = {u.conversionFactor} {u.baseReference}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteUnit(u.id)}
                        className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-800 text-rose-300 transition"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Direct Assignment to Inventory Item */}
          {onApplyHierarchyToItem && inventoryItems.length > 0 && (
            <div className="bg-[#0A192F] border border-amber-500/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <Layers className="w-4 h-4" />
                <span>تطبيق سريع لهيكل الوحدات على صنف مخزني</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={selectedItemId}
                  onChange={(e) => setSelectedItemId(e.target.value)}
                  className="flex-1 min-w-[200px] bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white"
                >
                  {inventoryItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      [{it.code}] {it.nameAr}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleApplyPackPreset}
                  className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                >
                  تطبيق: كرتون ← شدة ← علبة
                </button>
                <button
                  type="button"
                  onClick={handleApplyWeightPreset}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  تطبيق: كيس ← كيلو ← ربع كيلو
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UnitsManagerModal;
