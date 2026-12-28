import React, { useEffect, useState } from "react";
import { Layers, Plus, Scale, Trash2, X, CheckCircle2 } from "lucide-react";

export interface PharmacyUnitDefinition {
  id: string;
  name: string;
  baseUnit: string;
  factor: number; // 1 [name] = factor [baseUnit]
  isDefault?: boolean;
}

export const LOGICAL_UNIT_ORDER: string[] = [
  "كيس 50 كيلو",
  "كيس 1 كيلو",
  "نص كيلو",
  "كرتون",
  "شدة",
  "باكت",
  "حبة",
];

const DEFAULT_PHARMACY_UNITS: PharmacyUnitDefinition[] = [
  { id: "u-bag-50kg", name: "كيس 50 كيلو", baseUnit: "كيس 1 كيلو", factor: 50, isDefault: true },
  { id: "u-bag-1kg", name: "كيس 1 كيلو", baseUnit: "نص كيلو", factor: 2, isDefault: true },
  { id: "u-half-kg", name: "نص كيلو", baseUnit: "جرام", factor: 500, isDefault: true },
  { id: "u-carton", name: "كرتون", baseUnit: "باكت", factor: 24, isDefault: true },
  { id: "u-pack", name: "شدة", baseUnit: "باكت", factor: 6, isDefault: true },
  { id: "u-packet", name: "باكت", baseUnit: "حبة", factor: 10, isDefault: true },
  { id: "u-piece", name: "حبة", baseUnit: "حبة", factor: 1, isDefault: true },
];

export function getUnitSmallestMultiplier(
  unitName: string,
  units: PharmacyUnitDefinition[] = DEFAULT_PHARMACY_UNITS
): number {
  const visited = new Set<string>();
  let currentName = (unitName || "").trim();
  let multiplier = 1;

  while (currentName && !visited.has(currentName)) {
    visited.add(currentName);
    const def = units.find((u) => u.name.trim() === currentName);
    if (!def) break;
    const f = Math.max(0.001, Number(def.factor) || 1);
    multiplier *= f;
    const nextBase = (def.baseUnit || "").trim();
    if (!nextBase || nextBase === currentName) break;
    currentName = nextBase;
  }

  return multiplier;
}

export function sortUnitsForPurchase(units: PharmacyUnitDefinition[]): PharmacyUnitDefinition[] {
  return [...units].sort((a, b) => {
    const idxA = LOGICAL_UNIT_ORDER.indexOf(a.name.trim());
    const idxB = LOGICAL_UNIT_ORDER.indexOf(b.name.trim());
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    if (idxA !== -1) return -1;
    if (idxB !== -1) return 1;
    return getUnitSmallestMultiplier(b.name, units) - getUnitSmallestMultiplier(a.name, units);
  });
}

export function sortUnitsForSale(units: PharmacyUnitDefinition[]): PharmacyUnitDefinition[] {
  return [...sortUnitsForPurchase(units)].reverse();
}

export function convertUnitQuantity(
  quantity: number,
  fromUnit: string,
  toUnit: string,
  units: PharmacyUnitDefinition[] = DEFAULT_PHARMACY_UNITS
): number {
  const qty = Number(quantity) || 0;
  if (!fromUnit || !toUnit || fromUnit.trim() === toUnit.trim()) return qty;
  const fromMult = getUnitSmallestMultiplier(fromUnit, units);
  const toMult = getUnitSmallestMultiplier(toUnit, units);
  if (toMult <= 0) return qty;
  return (qty * fromMult) / toMult;
}

export function loadPharmacyUnits(activeSlug: string): PharmacyUnitDefinition[] {
  if (typeof window === "undefined") return DEFAULT_PHARMACY_UNITS;
  try {
    const raw = localStorage.getItem(`medo_pharmacy_units_${activeSlug}`);
    if (!raw) return DEFAULT_PHARMACY_UNITS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PHARMACY_UNITS;
    const hasNewDefaults = parsed.some((u: any) => u?.name === "كيس 50 كيلو" || u?.name === "باكت" || u?.name === "حبة");
    if (!hasNewDefaults) {
      const customOnly = parsed.filter((u: any) => !u?.isDefault);
      return sortUnitsForPurchase([...DEFAULT_PHARMACY_UNITS, ...customOnly]);
    }
    return sortUnitsForPurchase(parsed);
  } catch {
    return DEFAULT_PHARMACY_UNITS;
  }
}

export function loadMedicineUnitMap(activeSlug: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`medo_pharmacy_med_units_${activeSlug}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

interface PharmacyUnitsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSlug: string;
  onNotify?: (type: "success" | "error" | "info", text: string) => void;
  onUnitsUpdated?: (units: PharmacyUnitDefinition[]) => void;
}

export const PharmacyUnitsModal: React.FC<PharmacyUnitsModalProps> = ({
  isOpen,
  onClose,
  activeSlug,
  onNotify,
  onUnitsUpdated,
}) => {
  const [units, setUnits] = useState<PharmacyUnitDefinition[]>(() => loadPharmacyUnits(activeSlug));
  const [name, setName] = useState("");
  const [baseUnit, setBaseUnit] = useState("حبة");
  const [factor, setFactor] = useState("1");

  useEffect(() => {
    if (isOpen) {
      setUnits(loadPharmacyUnits(activeSlug));
    }
  }, [isOpen, activeSlug]);

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
      document.documentElement.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const persistUnits = (next: PharmacyUnitDefinition[]) => {
    setUnits(next);
    try {
      localStorage.setItem(`medo_pharmacy_units_${activeSlug}`, JSON.stringify(next));
      onUnitsUpdated?.(next);
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleAddUnit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanBase = baseUnit.trim() || "حبة";
    const numFactor = Math.max(0.001, Number(factor) || 1);

    if (!cleanName) {
      onNotify?.("error", "أدخل اسم الوحدة الجديدة.");
      return;
    }

    if (units.some((u) => u.name.trim() === cleanName)) {
      onNotify?.("error", `الوحدة "${cleanName}" مسجلة مسبقاً.`);
      return;
    }

    const next: PharmacyUnitDefinition[] = [
      ...units,
      {
        id: `u-${Date.now()}`,
        name: cleanName,
        baseUnit: cleanBase,
        factor: numFactor,
        isDefault: false,
      },
    ];
    persistUnits(next);
    setName("");
    setFactor("1");
    onNotify?.("success", `تمت إضافة الوحدة "${cleanName}" (1 ${cleanName} = ${numFactor} ${cleanBase}).`);
  };

  const handleUpdateFactor = (id: string, nextFactorRaw: string) => {
    const val = Math.max(0.001, Number(nextFactorRaw) || 1);
    const next = units.map((u) => (u.id === id ? { ...u, factor: val } : u));
    persistUnits(next);
  };

  const handleDeleteUnit = (id: string) => {
    const target = units.find((u) => u.id === id);
    if (!target) return;
    const next = units.filter((u) => u.id !== id);
    persistUnits(next);
    onNotify?.("info", `تم حذف الوحدة "${target.name}".`);
  };

  const handleRestoreDefaults = () => {
    const customOnly = units.filter((u) => !DEFAULT_PHARMACY_UNITS.some((d) => d.name === u.name));
    persistUnits([...DEFAULT_PHARMACY_UNITS, ...customOnly]);
    onNotify?.("success", "تمت استعادة الوحدات الافتراضية للمنشأة بنجاح.");
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
      dir="rtl"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl w-full max-w-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto overscroll-contain my-auto">
        <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center">
              <Scale className="w-5 h-5 text-[#C9A227]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">إدارة وحدات القياس ومعاملات التحويل</h3>
              <p className="text-xs text-slate-400">
                تنظيم الوحدات الافتراضية والمخصصة للمنشأة بأسلوب إدارة العملات ({activeSlug})
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Add Custom Unit Form */}
        <form onSubmit={handleAddUnit} className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#C9A227]">إضافة وحدة قياس مخصصة</span>
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="text-[11px] text-slate-300 hover:text-[#C9A227] underline"
            >
              استعادة الافتراضي (كيس 50 كيلو، كيس 1 كيلو، نص كيلو، كرتون، شدة، باكت، حبة)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">اسم الوحدة *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: شريط / باكت"
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">معامل التحويل</label>
              <input
                type="number"
                min="0.001"
                step="any"
                value={factor}
                onChange={(e) => setFactor(e.target.value)}
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-300 mb-1">الوحدة المرجعية الصغرى</label>
              <input
                type="text"
                value={baseUnit}
                onChange={(e) => setBaseUnit(e.target.value)}
                placeholder="علبة / حبة / جرام"
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة وحدة</span>
              </button>
            </div>
          </div>
        </form>

        {/* Units Table */}
        <div className="overflow-x-auto border border-[#1E3A8A]/60 rounded-xl">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]/60">
              <tr>
                <th className="py-2.5 px-3 font-semibold">الوحدة</th>
                <th className="py-2.5 px-3 font-semibold">معادلة التحويل</th>
                <th className="py-2.5 px-3 font-semibold">تعديل المعامل</th>
                <th className="py-2.5 px-3 font-semibold">التصنيف</th>
                <th className="py-2.5 px-3 font-semibold">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/40">
              {units.map((u) => (
                <tr key={u.id} className="hover:bg-[#0A192F]/40">
                  <td className="py-2.5 px-3 font-bold text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>{u.name}</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-emerald-300">
                    1 {u.name} = {u.factor} {u.baseUnit}
                  </td>
                  <td className="py-2.5 px-3">
                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      value={u.factor}
                      onChange={(e) => handleUpdateFactor(u.id, e.target.value)}
                      className="w-24 bg-[#0A192F] border border-[#1E3A8A] rounded px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </td>
                  <td className="py-2.5 px-3">
                    {u.isDefault ? (
                      <span className="px-2 py-0.5 rounded bg-blue-500/15 border border-blue-500/40 text-blue-200 text-[10px] font-semibold">
                        افتراضي
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-[10px] font-semibold">
                        مخصص
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <button
                      type="button"
                      onClick={() => handleDeleteUnit(u.id)}
                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-red-400 text-red-300"
                      title="حذف الوحدة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#1E3A8A]/50">
          <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            تُحفظ الوحدات تلقائياً لكل منشأة ويمكن ربطها مباشرة بالأصناف.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};

export default PharmacyUnitsModal;
