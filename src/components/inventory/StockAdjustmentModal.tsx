import React, { useEffect, useMemo, useState } from "react";
import { X, Plus, Trash2, Scale, CheckCircle2 } from "lucide-react";
import {
  InventoryItem,
  CurrencyCode,
  CurrencyInfo,
  StockMovement,
  JournalEntry,
} from "../../types/erp";
import { inventoryDocumentService } from "../../services/inventoryDocumentService";
import { createJournalEntryForAdjustment } from "../../services/stockDocumentAccountingService";
import { fetchWarehouses } from "../../services/procurementService";
import { updateItem } from "../../services/inventoryService";
import { formatMoney } from "../../services/erpStorage";

interface StockAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onUpdateInventoryItem?: (item: InventoryItem) => void;
  onAddStockMovement?: (movement: StockMovement, updatedItemQty?: number) => void;
  onSaveJournalEntry?: (entry: JournalEntry) => void;
  onDocumentSaved: () => void;
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
}

interface AdjustmentDraftLine {
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  bookQty: number;
  actualQty: number;
  unitCost: number;
  unit: string;
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  inventoryItems,
  tenantSlug,
  displayCurrency,
  currencies,
  onUpdateInventoryItem,
  onAddStockMovement,
  onSaveJournalEntry,
  onDocumentSaved,
  notifyUser,
}) => {
  const [docNumber, setDocNumber] = useState(`ADJ-${Date.now().toString().slice(-6)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [warehouseOptions, setWarehouseOptions] = useState<string[]>(["المستودع الرئيسي"]);
  const [warehouse, setWarehouse] = useState("المستودع الرئيسي");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<AdjustmentDraftLine[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [itemToAddId, setItemToAddId] = useState("");
  const [actualQtyToAdd, setActualQtyToAdd] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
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
      const merged = Array.from(new Set(["المستودع الرئيسي", ...cloudNames, ...itemWh]));
      setWarehouseOptions(merged);
      if (merged.length > 0 && !merged.includes(warehouse)) {
        setWarehouse(merged[0]);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, tenantSlug, inventoryItems]);

  const sortedItems = useMemo(() => {
    return [...inventoryItems].sort((a, b) => {
      const aMatch = a.warehouseLocation === warehouse ? 0 : 1;
      const bMatch = b.warehouseLocation === warehouse ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return (a.nameAr || "").localeCompare(b.nameAr || "", "ar");
    });
  }, [inventoryItems, warehouse]);

  if (!isOpen) return null;

  const handleSelectItem = (id: string) => {
    setItemToAddId(id);
    const found = inventoryItems.find((i) => i.id === id);
    if (found) {
      setActualQtyToAdd(Number(found.quantityOnHand || 0));
    }
  };

  const handleAddItem = () => {
    if (!itemToAddId) return;
    const found = inventoryItems.find((i) => i.id === itemToAddId);
    if (!found) return;

    if (lines.some((s) => s.itemId === found.id)) {
      notifyUser("ERROR", "الصنف مضاف مسبقاً في قائمة التسوية");
      return;
    }

    const bookQty = Number(found.quantityOnHand || 0);
    const unitCost = Number(found.costPrice || 0);

    setLines((prev) => [
      ...prev,
      {
        itemId: found.id,
        itemCode: found.code,
        itemNameAr: found.nameAr,
        bookQty,
        actualQty: Math.max(0, Number(actualQtyToAdd) || 0),
        unitCost,
        unit: found.unit || "قطعة",
      },
    ]);
    setItemToAddId("");
    setActualQtyToAdd(0);
  };

  const handleLoadWarehouseItems = () => {
    const matching = inventoryItems.filter(
      (it) => it.warehouseLocation === warehouse || warehouse === "المستودع الرئيسي"
    );
    const targetList = matching.length > 0 ? matching : inventoryItems;
    if (targetList.length === 0) {
      notifyUser("ERROR", "لا توجد أصناف مسجلة لتحميلها في التسوية");
      return;
    }
    setLines(
      targetList.slice(0, 50).map((it) => ({
        itemId: it.id,
        itemCode: it.code,
        itemNameAr: it.nameAr,
        bookQty: Number(it.quantityOnHand || 0),
        actualQty: Number(it.quantityOnHand || 0),
        unitCost: Number(it.costPrice || 0),
        unit: it.unit || "قطعة",
      }))
    );
  };

  const handleUpdateActualQty = (itemId: string, val: number) => {
    setLines((prev) =>
      prev.map((l) =>
        l.itemId === itemId ? { ...l, actualQty: Math.max(0, val || 0) } : l
      )
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setLines((prev) => prev.filter((i) => i.itemId !== itemId));
  };

  const surplusTotal = lines.reduce((acc, l) => {
    const diff = l.actualQty - l.bookQty;
    return diff > 0 ? acc + diff * l.unitCost : acc;
  }, 0);

  const deficitTotal = lines.reduce((acc, l) => {
    const diff = l.actualQty - l.bookQty;
    return diff < 0 ? acc + Math.abs(diff) * l.unitCost : acc;
  }, 0);

  const changedLines = lines.filter((l) => l.actualQty !== l.bookQty);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changedLines.length === 0) {
      notifyUser("ERROR", "يرجى إدخال كمية فعلية تختلف عن الكمية الدفترية لصنف واحد على الأقل");
      return;
    }

    setIsSaving(true);
    try {
      const cleanSlug = (tenantSlug || "medo-tech").trim().toLowerCase();
      const adjNotes =
        notes.trim() ||
        `تسوية جرد فعلي مقابل دفتري (${warehouse}) - فائض: ${surplusTotal.toFixed(
          2
        )} / عجز: ${deficitTotal.toFixed(2)}`;

      let linkedJournalId: string | undefined;

      // 1. إنشاء قيد متوازن للفائض (مدين: مخزون ← دائن: إيراد)
      if (surplusTotal > 0) {
        const surplusRes = await createJournalEntryForAdjustment({
          tenantSlug: cleanSlug,
          docNumber,
          date,
          warehouseName: warehouse,
          adjustmentType: "SURPLUS",
          totalAmount: surplusTotal,
          notes: adjNotes,
          currency: displayCurrency,
        });
        linkedJournalId = surplusRes.journalEntryId;
        if (surplusRes.erpJournalEntry && onSaveJournalEntry) {
          onSaveJournalEntry(surplusRes.erpJournalEntry);
        }
      }

      // 2. إنشاء قيد متوازن للعجز (مدين: خسارة ← دائن: مخزون)
      if (deficitTotal > 0) {
        const deficitRes = await createJournalEntryForAdjustment({
          tenantSlug: cleanSlug,
          docNumber,
          date,
          warehouseName: warehouse,
          adjustmentType: "DEFICIT",
          totalAmount: deficitTotal,
          notes: adjNotes,
          currency: displayCurrency,
        });
        if (!linkedJournalId) {
          linkedJournalId = deficitRes.journalEntryId;
        }
        if (deficitRes.erpJournalEntry && onSaveJournalEntry) {
          onSaveJournalEntry(deficitRes.erpJournalEntry);
        }
      }

      // 3. حفظ وثيقة تسوية الجرد
      const docRecord = {
        id: `adj-${Date.now()}`,
        tenant_slug: cleanSlug,
        doc_type: "STOCK_ADJUSTMENT" as const,
        doc_number: docNumber,
        date,
        source_warehouse: warehouse,
        notes: adjNotes,
        created_by: "المحاسب المالي",
        status: "POSTED" as const,
        journal_entry_id: linkedJournalId,
        items: changedLines.map((l) => {
          const diff = l.actualQty - l.bookQty;
          return {
            itemId: l.itemId,
            itemCode: l.itemCode,
            itemNameAr: l.itemNameAr,
            quantity: diff,
            unitCost: l.unitCost,
            totalAmount: Number((Math.abs(diff) * l.unitCost).toFixed(2)),
            unit: l.unit,
          };
        }),
      };

      const res = await inventoryDocumentService.saveInventoryDocument(
        docRecord,
        false,
        currencies,
        displayCurrency
      );

      if (!res.success) {
        notifyUser("ERROR", "فشل حفظ مستند تسوية الجرد");
        return;
      }

      // 4. تحديث الأرصدة الفعلية في المخزون وتسجيل حركات التسوية
      for (const line of changedLines) {
        const origItem = inventoryItems.find((it) => it.id === line.itemId);
        if (!origItem) continue;

        const diff = line.actualQty - line.bookQty;
        const isSurplus = diff > 0;
        const absDiff = Math.abs(diff);

        const movement: StockMovement = {
          id: `sm-adj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          itemId: origItem.id,
          itemCode: origItem.code,
          itemNameAr: origItem.nameAr,
          type: isSurplus ? "ADJUSTMENT_ADD" : "ADJUSTMENT_SUB",
          quantity: absDiff,
          unitPrice: line.unitCost,
          unitCost: line.unitCost,
          totalAmount: Number((absDiff * line.unitCost).toFixed(2)),
          date,
          referenceType: "STOCK_ADJUSTMENT",
          referenceNumber: docNumber,
          notes: `تسوية جرد (${isSurplus ? "فائض" : "عجز"}: ${
            isSurplus ? "+" : "-"
          }${absDiff}) - الدفتري ${line.bookQty} ← الفعلي ${line.actualQty}`,
          createdBy: "المحاسب المالي",
        };
        onAddStockMovement?.(movement, line.actualQty);
        onUpdateInventoryItem?.({ ...origItem, quantityOnHand: line.actualQty });
        await updateItem(origItem.id, { quantity: line.actualQty }, cleanSlug);
      }

      notifyUser(
        "SUCCESS",
        `✅ تم ترحيل تسوية الجرد (${docNumber}) وتحديث الأرصدة الفعلية والقيود المحاسبية`
      );
      onDocumentSaved();
      onClose();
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
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E3A8A]/60 bg-[#0A192F]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] rounded-xl">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                تسوية جرد المخزون (Stock Adjustment Note)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                إدخال الكميات الفعلية مقابل الدفترية: الفائض (مدين: مخزون ← دائن: إيراد) / العجز (مدين: خسارة ← دائن: مخزون)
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
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رقم التسوية</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">تاريخ التسوية</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">المخزن</label>
              <select
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                {warehouseOptions.map((wh) => (
                  <option key={wh} value={wh}>
                    {wh}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleLoadWarehouseItems}
                className="w-full min-h-[40px] px-3 py-2 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-[#C9A227] border border-[#C9A227]/50 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                تحميل أصناف المخزن للجرد
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">أسباب وملاحظات التسوية</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: مطابقة الجرد الفعلي نهاية الشهر وتعديل الفروقات..."
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="bg-[#0A192F] border border-[#1E3A8A]/70 p-4 rounded-xl space-y-3">
            <div className="text-xs font-bold text-[#C9A227]">إضافة صنف وإدخال الكمية الفعلية</div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-6">
                <label className="block text-[11px] text-slate-400 mb-1">الصنف المخزني</label>
                <select
                  value={itemToAddId}
                  onChange={(e) => handleSelectItem(e.target.value)}
                  className="w-full min-h-[40px] bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="">-- اختر صنفاً مخزونياً --</option>
                  {sortedItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.code} | {item.nameAr} (الدفترية: {item.quantityOnHand} {item.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] text-slate-400 mb-1">الكمية الفعلية</label>
                <input
                  type="number"
                  min={0}
                  value={actualQtyToAdd}
                  onChange={(e) => setActualQtyToAdd(Math.max(0, Number(e.target.value)))}
                  placeholder="الكمية الفعلية"
                  className="w-full min-h-[40px] bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white text-center font-mono tabular-nums focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="md:col-span-3">
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full min-h-[40px] px-4 py-2 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة للتسوية</span>
                </button>
              </div>
            </div>
          </div>

          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-x-auto max-h-80">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] sticky top-0">
                <tr>
                  <th className="p-3 whitespace-nowrap">الكود</th>
                  <th className="p-3 whitespace-nowrap">اسم الصنف</th>
                  <th className="p-3 text-center whitespace-nowrap">الكمية الدفترية</th>
                  <th className="p-3 text-center whitespace-nowrap">الكمية الفعلية</th>
                  <th className="p-3 text-center whitespace-nowrap">الفرق (فائض / عجز)</th>
                  <th className="p-3 text-left whitespace-nowrap">أثر التكلفة</th>
                  <th className="p-3 text-center whitespace-nowrap">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-400">
                      لم يتم إضافة أصناف بعد. أضف صنفاً يدوياً أو اضغط "تحميل أصناف المخزن للجرد".
                    </td>
                  </tr>
                ) : (
                  lines.map((line) => {
                    const diff = line.actualQty - line.bookQty;
                    const valueDiff = Math.abs(diff) * line.unitCost;
                    return (
                      <tr key={line.itemId} className="hover:bg-[#0A192F]/50">
                        <td className="p-3 font-mono text-cyan-400">{line.itemCode}</td>
                        <td className="p-3 font-bold text-white">{line.itemNameAr}</td>
                        <td className="p-3 text-center font-mono tabular-nums text-slate-300 font-bold">
                          {line.bookQty} {line.unit}
                        </td>
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min={0}
                            value={line.actualQty}
                            onChange={(e) =>
                              handleUpdateActualQty(line.itemId, Number(e.target.value))
                            }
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
                          {diff > 0 ? `+${diff} (فائض)` : diff < 0 ? `${diff} (عجز)` : "0 (مطابق)"}
                        </td>
                        <td className="p-3 text-left font-mono tabular-nums text-[#C9A227] font-bold">
                          {formatMoney(valueDiff, displayCurrency, currencies)}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(line.itemId)}
                            className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#1E3A8A]/60">
            <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
              <div>
                فائض (مدين: مخزون ← دائن: إيراد):{" "}
                <span className="text-emerald-400 font-mono tabular-nums">
                  {formatMoney(surplusTotal, displayCurrency, currencies)}
                </span>
              </div>
              <div>
                عجز (مدين: خسارة ← دائن: مخزون):{" "}
                <span className="text-rose-400 font-mono tabular-nums">
                  {formatMoney(deficitTotal, displayCurrency, currencies)}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-200 text-xs font-bold rounded-xl border border-[#1E3A8A] whitespace-nowrap cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSaving || changedLines.length === 0}
                className="min-h-[40px] px-5 py-2 bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] text-xs font-black rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSaving ? "جاري الحفظ والترحيل..." : "اعتماد التسوية وتحديث المخزون"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockAdjustmentModal;
