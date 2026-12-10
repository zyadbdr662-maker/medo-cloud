import React, { useEffect, useMemo, useState } from "react";
import { X, CheckSquare, CheckCircle2, Scale } from "lucide-react";
import { InventoryItem, CurrencyCode, CurrencyInfo } from "../../types/erp";
import { inventoryDocumentService } from "../../services/inventoryDocumentService";
import { fetchWarehouses } from "../../services/procurementService";
import { formatMoney } from "../../services/erpStorage";

interface StockCountSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onDocumentSaved?: () => void;
  onOpenAdjustment?: () => void;
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
}

export const StockCountSessionModal: React.FC<StockCountSessionModalProps> = ({
  isOpen,
  onClose,
  inventoryItems,
  tenantSlug,
  displayCurrency,
  currencies,
  onDocumentSaved,
  onOpenAdjustment,
  notifyUser,
}) => {
  const [docNumber, setDocNumber] = useState(`CNT-${Date.now().toString().slice(-6)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [warehouseOptions, setWarehouseOptions] = useState<string[]>(["المستودع الرئيسي"]);
  const [warehouse, setWarehouse] = useState("المستودع الرئيسي");
  const [notes, setNotes] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const initial: Record<string, number> = {};
    inventoryItems.forEach((it) => {
      initial[it.id] = Number(it.quantityOnHand || 0);
    });
    setCounts(initial);

    let active = true;
    const itemWh = inventoryItems
      .map((it) => String(it.warehouseLocation || "").trim())
      .filter(Boolean);
    void fetchWarehouses(tenantSlug).then((cloudWh) => {
      if (!active) return;
      const cloudNames = (cloudWh || [])
        .filter((w) => w.is_active !== false)
        .map((w) => String(w.warehouse_name || "").trim())
        .filter(Boolean);
      const merged = Array.from(new Set(["ALL", "المستودع الرئيسي", ...cloudNames, ...itemWh]));
      setWarehouseOptions(merged);
    });
    return () => {
      active = false;
    };
  }, [isOpen, inventoryItems, tenantSlug]);

  const visibleItems = useMemo(() => {
    if (warehouse === "ALL") return inventoryItems;
    const filtered = inventoryItems.filter((it) => it.warehouseLocation === warehouse);
    return filtered.length > 0 ? filtered : inventoryItems;
  }, [inventoryItems, warehouse]);

  if (!isOpen) return null;

  const handleCountChange = (itemId: string, val: number) => {
    setCounts((prev) => ({ ...prev, [itemId]: Math.max(0, val || 0) }));
  };

  const discrepancyCount = visibleItems.filter((it) => {
    const phy = counts[it.id] !== undefined ? counts[it.id] : Number(it.quantityOnHand || 0);
    return phy !== Number(it.quantityOnHand || 0);
  }).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const cleanSlug = (tenantSlug || "medo-tech").trim().toLowerCase();
      const itemsList = visibleItems.map((it) => {
        const physicalQty =
          counts[it.id] !== undefined ? counts[it.id] : Number(it.quantityOnHand || 0);
        const systemQty = Number(it.quantityOnHand || 0);
        const diffQty = physicalQty - systemQty;
        const unitCost = Number(it.costPrice || 0);
        return {
          itemId: it.id,
          itemCode: it.code,
          itemNameAr: it.nameAr,
          quantity: physicalQty,
          unitCost,
          totalAmount: Number((Math.abs(diffQty) * unitCost).toFixed(2)),
          unit: it.unit || "قطعة",
        };
      });

      const docRecord = {
        id: `cnt-${Date.now()}`,
        tenant_slug: cleanSlug,
        doc_type: "PHYSICAL_COUNT" as const,
        doc_number: docNumber,
        date,
        source_warehouse: warehouse === "ALL" ? "كافة المستودعات" : warehouse,
        notes:
          notes.trim() ||
          `محضر جرد فعلي (${discrepancyCount} صنف بفارق عن الدفتري)`,
        created_by: "لجنة الجرد المخزني",
        status: "POSTED" as const,
        items: itemsList,
      };

      const res = await inventoryDocumentService.saveInventoryDocument(
        docRecord,
        false,
        currencies,
        displayCurrency
      );

      if (res.success) {
        notifyUser(
          "SUCCESS",
          `✅ تم حفظ محضر الجرد الفعلي (${docNumber}) بنجاح`
        );
        onDocumentSaved?.();
        onClose();
      } else {
        notifyUser("ERROR", "تعذر حفظ محضر الجرد");
      }
    } catch (err: any) {
      notifyUser("ERROR", `خطأ: ${err?.message || "فشل العملية"}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl w-full max-w-5xl shadow-2xl text-slate-100 overflow-hidden my-6">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] rounded-xl">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                محضر جرد فعلي (Stock Count Session)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                حصر الأرصدة الفعلية ومطابقتها بالكمية الدفترية قبل اعتماد التسوية
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            title="إغلاق"
            className="min-w-[36px] min-h-[36px] p-2 text-slate-400 hover:text-white rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رقم المحضر</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">تاريخ الجرد</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">المخزن المجرد</label>
              <select
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                {warehouseOptions.map((wh) => (
                  <option key={wh} value={wh}>
                    {wh === "ALL" ? "جميع المستودعات" : wh}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">ملاحظات لجنة الجرد</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: الجرد الدوري الشهري للمستودع الرئيسي..."
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-x-auto max-h-96">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] sticky top-0">
                <tr>
                  <th className="p-3 whitespace-nowrap">الكود</th>
                  <th className="p-3 whitespace-nowrap">اسم الصنف</th>
                  <th className="p-3 text-center whitespace-nowrap">الكمية الدفترية</th>
                  <th className="p-3 text-center whitespace-nowrap">الكمية الفعلية</th>
                  <th className="p-3 text-center whitespace-nowrap">الفرق</th>
                  <th className="p-3 text-left whitespace-nowrap">التكلفة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {visibleItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      لا توجد أصناف مسجلة في هذا المستودع.
                    </td>
                  </tr>
                ) : (
                  visibleItems.map((item) => {
                    const sysQty = Number(item.quantityOnHand || 0);
                    const phyQty = counts[item.id] !== undefined ? counts[item.id] : sysQty;
                    const diff = phyQty - sysQty;
                    return (
                      <tr key={item.id} className="hover:bg-[#0A192F]/50">
                        <td className="p-3 font-mono text-cyan-400">{item.code}</td>
                        <td className="p-3 font-bold text-white">{item.nameAr}</td>
                        <td className="p-3 text-center font-mono tabular-nums font-bold text-slate-300">
                          {sysQty} {item.unit}
                        </td>
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min={0}
                            value={phyQty}
                            onChange={(e) => handleCountChange(item.id, Number(e.target.value))}
                            className="w-24 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-center text-xs text-white font-mono tabular-nums font-bold focus:outline-none focus:border-[#C9A227]"
                          />
                        </td>
                        <td
                          className={`p-3 text-center font-mono tabular-nums font-bold ${
                            diff > 0
                              ? "text-emerald-400"
                              : diff < 0
                              ? "text-rose-400"
                              : "text-slate-400"
                          }`}
                        >
                          {diff > 0 ? `+${diff}` : diff} {item.unit}
                        </td>
                        <td className="p-3 text-left font-mono tabular-nums">
                          {formatMoney(Number(item.costPrice || 0), displayCurrency, currencies)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#1E3A8A]/60">
            <div className="text-xs text-slate-300">
              الأصناف ذات الفروقات:{" "}
              <span className="font-mono font-bold text-[#C9A227]">{discrepancyCount}</span> صنف
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {onOpenAdjustment && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdjustment();
                  }}
                  className="min-h-[40px] px-4 py-2 bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-[#C9A227] text-xs font-bold rounded-xl border border-[#C9A227]/50 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Scale className="w-4 h-4" />
                  <span>فتح تسوية الفروقات</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-200 text-xs font-bold rounded-xl border border-[#1E3A8A] whitespace-nowrap cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[40px] px-5 py-2 bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] text-xs font-black rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSaving ? "جاري الحفظ..." : "حفظ محضر الجرد الفعلي"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockCountSessionModal;
