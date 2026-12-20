import React, { useEffect, useMemo, useState } from "react";
import { X, Plus, Trash2, Repeat, CheckCircle2 } from "lucide-react";
import {
  InventoryItem,
  CurrencyCode,
  CurrencyInfo,
  StockMovement,
  JournalEntry,
} from "../../types/erp";
import { inventoryDocumentService } from "../../services/inventoryDocumentService";
import { createJournalEntryForTransfer } from "../../services/stockDocumentAccountingService";
import { fetchWarehouses } from "../../services/procurementService";
import { createItem, updateItem } from "../../services/inventoryService";
import { formatMoney } from "../../services/erpStorage";

interface StockTransferNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onUpdateInventoryItem?: (item: InventoryItem) => void;
  onAddInventoryItem?: (item: InventoryItem) => void;
  onAddStockMovement?: (movement: StockMovement, updatedItemQty?: number) => void;
  onSaveJournalEntry?: (entry: JournalEntry) => void;
  onDocumentSaved?: () => void;
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
}

interface TransferDraftLine {
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  quantity: number;
  unitCost: number;
  maxQty: number;
  unit: string;
}

export const StockTransferNoteModal: React.FC<StockTransferNoteModalProps> = ({
  isOpen,
  onClose,
  inventoryItems,
  tenantSlug,
  displayCurrency,
  currencies,
  onUpdateInventoryItem,
  onAddInventoryItem,
  onAddStockMovement,
  onSaveJournalEntry,
  onDocumentSaved,
  notifyUser,
}) => {
  const [docNumber, setDocNumber] = useState(`TRF-${Date.now().toString().slice(-6)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [warehouseOptions, setWarehouseOptions] = useState<string[]>([
    "المستودع الرئيسي",
    "مستودع الفرع الثاني",
  ]);
  const [fromWarehouse, setFromWarehouse] = useState("المستودع الرئيسي");
  const [toWarehouse, setToWarehouse] = useState("مستودع الفرع الثاني");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<TransferDraftLine[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [itemToAddId, setItemToAddId] = useState("");
  const [qtyToAdd, setQtyToAdd] = useState<number>(1);
  const [costToAdd, setCostToAdd] = useState<number>(0);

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
      const merged = Array.from(
        new Set(["المستودع الرئيسي", "مستودع الفرع الثاني", ...cloudNames, ...itemWh])
      );
      setWarehouseOptions(merged);
      if (merged.length > 0 && !merged.includes(fromWarehouse)) {
        setFromWarehouse(merged[0]);
      }
      if (merged.length > 1 && (!merged.includes(toWarehouse) || toWarehouse === fromWarehouse)) {
        setToWarehouse(merged.find((w) => w !== fromWarehouse) || merged[1]);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, tenantSlug, inventoryItems]);

  const sortedItems = useMemo(() => {
    return [...inventoryItems].sort((a, b) => {
      const aMatch = a.warehouseLocation === fromWarehouse ? 0 : 1;
      const bMatch = b.warehouseLocation === fromWarehouse ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return (a.nameAr || "").localeCompare(b.nameAr || "", "ar");
    });
  }, [inventoryItems, fromWarehouse]);

  if (!isOpen) return null;

  const handleSelectItem = (id: string) => {
    setItemToAddId(id);
    const found = inventoryItems.find((i) => i.id === id);
    if (found) {
      setCostToAdd(Number(found.costPrice || 0));
    }
  };

  const handleAddLine = () => {
    if (!itemToAddId) return;
    const found = inventoryItems.find((i) => i.id === itemToAddId);
    if (!found) return;

    if (lines.some((l) => l.itemId === found.id)) {
      notifyUser("ERROR", "الصنف مضاف مسبقاً في سطور التحويل");
      return;
    }

    const maxQty = Number(found.quantityOnHand || 0);
    if (maxQty <= 0) {
      notifyUser("ERROR", `الرصيد المتاح للصنف (${found.nameAr}) صفري ولا يمكن تحويله`);
      return;
    }

    const validQty = Math.min(Math.max(1, Number(qtyToAdd) || 1), maxQty);
    const validCost = Math.max(0, Number(costToAdd) || Number(found.costPrice || 0));

    setLines((prev) => [
      ...prev,
      {
        itemId: found.id,
        itemCode: found.code,
        itemNameAr: found.nameAr,
        quantity: validQty,
        unitCost: validCost,
        maxQty,
        unit: found.unit || "قطعة",
      },
    ]);
    setItemToAddId("");
    setQtyToAdd(1);
    setCostToAdd(0);
  };

  const handleUpdateQty = (itemId: string, val: number) => {
    setLines((prev) =>
      prev.map((l) =>
        l.itemId === itemId
          ? { ...l, quantity: Math.min(Math.max(1, val || 1), l.maxQty) }
          : l
      )
    );
  };

  const handleRemoveLine = (itemId: string) => {
    setLines((prev) => prev.filter((l) => l.itemId !== itemId));
  };

  const totalAmount = lines.reduce((sum, l) => sum + l.quantity * l.unitCost, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fromWarehouse.trim() === toWarehouse.trim()) {
      notifyUser("ERROR", "لا يمكن إجراء تحويل إلى نفس المخزن المصدر");
      return;
    }
    if (lines.length === 0) {
      notifyUser("ERROR", "يرجى إضافة صنف واحد على الأقل للتحويل");
      return;
    }

    setIsSaving(true);
    try {
      const cleanSlug = (tenantSlug || "medo-tech").trim().toLowerCase();
      const transferNote =
        notes.trim() || `تحويل مخزني من (${fromWarehouse}) إلى (${toWarehouse})`;

      // 1. إنشاء قيد التحويل المتوازن (مدين: مخزون المستلم ب ← دائن: مخزون المرسل أ)
      let journalEntryId: string | undefined;
      if (totalAmount > 0) {
        const jeRes = await createJournalEntryForTransfer({
          tenantSlug: cleanSlug,
          docNumber,
          date,
          fromWarehouse,
          toWarehouse,
          totalAmount,
          notes: transferNote,
          currency: displayCurrency,
        });
        journalEntryId = jeRes.journalEntryId;
        if (jeRes.erpJournalEntry && onSaveJournalEntry) {
          onSaveJournalEntry(jeRes.erpJournalEntry);
        }
      }

      // 2. حفظ وثيقة التحويل المخزني
      const docRecord = {
        id: `trf-${Date.now()}`,
        tenant_slug: cleanSlug,
        doc_type: "STOCK_TRANSFER" as const,
        doc_number: docNumber,
        date,
        source_warehouse: fromWarehouse,
        target_warehouse: toWarehouse,
        notes: transferNote,
        created_by: "مسؤول المستودعات",
        status: "POSTED" as const,
        journal_entry_id: journalEntryId,
        items: lines.map((l) => ({
          itemId: l.itemId,
          itemCode: l.itemCode,
          itemNameAr: l.itemNameAr,
          quantity: l.quantity,
          unitCost: l.unitCost,
          totalAmount: Number((l.quantity * l.unitCost).toFixed(2)),
          unit: l.unit,
        })),
      };

      const docRes = await inventoryDocumentService.saveInventoryDocument(
        docRecord,
        false,
        currencies,
        displayCurrency
      );

      if (!docRes.success) {
        notifyUser("ERROR", "تعذر حفظ مستند التحويل المخزني");
        return;
      }

      // 3. خصم الكمية من المخزن المرسل وإضافتها للمخزن المستلم
      for (const line of lines) {
        const srcItem = inventoryItems.find((it) => it.id === line.itemId);
        if (!srcItem) continue;

        const nextSrcQty = Math.max(0, Number(srcItem.quantityOnHand || 0) - line.quantity);
        const outMovement: StockMovement = {
          id: `sm-trf-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          itemId: srcItem.id,
          itemCode: srcItem.code,
          itemNameAr: srcItem.nameAr,
          type: "TRANSFER_OUT",
          quantity: line.quantity,
          unitPrice: line.unitCost,
          unitCost: line.unitCost,
          totalAmount: Number((line.quantity * line.unitCost).toFixed(2)),
          date,
          referenceType: "STOCK_TRANSFER",
          referenceNumber: docNumber,
          notes: `تحويل صادر من (${fromWarehouse}) إلى (${toWarehouse})`,
          createdBy: "مسؤول المستودعات",
        };
        onAddStockMovement?.(outMovement, nextSrcQty);
        onUpdateInventoryItem?.({ ...srcItem, quantityOnHand: nextSrcQty });
        await updateItem(srcItem.id, { quantity: nextSrcQty }, cleanSlug);

        // البحث عن صنف مطابق في المخزن المستلم أو إنشاء سجل جديد للمخزن المستلم
        const existingTarget = inventoryItems.find(
          (it) =>
            it.id !== srcItem.id &&
            it.code === srcItem.code &&
            String(it.warehouseLocation || "").trim() === toWarehouse.trim()
        );

        if (existingTarget) {
          const nextTargetQty = Number(existingTarget.quantityOnHand || 0) + line.quantity;
          const inMovement: StockMovement = {
            id: `sm-trf-in-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            itemId: existingTarget.id,
            itemCode: existingTarget.code,
            itemNameAr: existingTarget.nameAr,
            type: "TRANSFER_IN",
            quantity: line.quantity,
            unitPrice: line.unitCost,
            unitCost: line.unitCost,
            totalAmount: Number((line.quantity * line.unitCost).toFixed(2)),
            date,
            referenceType: "STOCK_TRANSFER",
            referenceNumber: docNumber,
            notes: `تحويل وارد إلى (${toWarehouse}) من (${fromWarehouse})`,
            createdBy: "مسؤول المستودعات",
          };
          onAddStockMovement?.(inMovement, nextTargetQty);
          onUpdateInventoryItem?.({ ...existingTarget, quantityOnHand: nextTargetQty });
          await updateItem(existingTarget.id, { quantity: nextTargetQty }, cleanSlug);
        } else {
          const targetItemId =
            typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
              ? crypto.randomUUID()
              : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
                  const r = (Math.random() * 16) | 0;
                  const v = c === "x" ? r : (r & 0x3) | 0x8;
                  return v.toString(16);
                });
          const newTargetItem: InventoryItem = {
            ...srcItem,
            id: targetItemId,
            quantityOnHand: line.quantity,
            warehouseLocation: toWarehouse,
            createdAt: new Date().toISOString(),
          };
          const inMovement: StockMovement = {
            id: `sm-trf-in-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            itemId: targetItemId,
            itemCode: newTargetItem.code,
            itemNameAr: newTargetItem.nameAr,
            type: "TRANSFER_IN",
            quantity: line.quantity,
            unitPrice: line.unitCost,
            unitCost: line.unitCost,
            totalAmount: Number((line.quantity * line.unitCost).toFixed(2)),
            date,
            referenceType: "STOCK_TRANSFER",
            referenceNumber: docNumber,
            notes: `تحويل وارد إلى (${toWarehouse}) من (${fromWarehouse})`,
            createdBy: "مسؤول المستودعات",
          };
          await createItem({ ...newTargetItem, tenant_slug: cleanSlug });
          onAddInventoryItem?.(newTargetItem);
          onAddStockMovement?.(inMovement, line.quantity);
        }
      }

      notifyUser(
        "SUCCESS",
        `✅ تم إتمام التحويل المخزني (${docNumber}) ونقل الأرصدة وترحيل القيد المزدوج`
      );
      onDocumentSaved?.();
      onClose();
    } catch (err: any) {
      notifyUser("ERROR", `خطأ أثناء تنفيذ التحويل: ${err?.message || "خطأ غير متوقع"}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl w-full max-w-4xl shadow-2xl text-slate-100 overflow-hidden my-6">
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] rounded-xl">
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                إذن تحويل مخزني (Stock Transfer Note)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                خصم من المخزن المرسل وإضافة للمخزن المستلم مع قيد (مدين: مخزون المستلم ← دائن: مخزون المرسل)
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رقم التحويل</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">تاريخ التحويل</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">من مخزن (المُرسل)</label>
              <select
                value={fromWarehouse}
                onChange={(e) => setFromWarehouse(e.target.value)}
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                {warehouseOptions.map((wh) => (
                  <option key={wh} value={wh}>
                    {wh}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">إلى مخزن (المستلم)</label>
              <select
                value={toWarehouse}
                onChange={(e) => setToWarehouse(e.target.value)}
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                {warehouseOptions.map((wh) => (
                  <option key={wh} value={wh}>
                    {wh}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">ملاحظات التحويل</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: تزويد فرع التجزئة بالدفعة الشهرية..."
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="bg-[#0A192F] border border-[#1E3A8A]/70 p-4 rounded-xl space-y-3">
            <div className="text-xs font-bold text-[#C9A227]">إضافة سطور الأصناف المحولة</div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5">
                <label className="block text-[11px] text-slate-400 mb-1">الصنف المخزني</label>
                <select
                  value={itemToAddId}
                  onChange={(e) => handleSelectItem(e.target.value)}
                  className="w-full min-h-[40px] bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="">-- اختر الصنف --</option>
                  {sortedItems.map((it) => (
                    <option key={it.id} value={it.id}>
                      {it.code} | {it.nameAr} [{it.warehouseLocation}] ({it.quantityOnHand} {it.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">الكمية المحولة</label>
                <input
                  type="number"
                  min={1}
                  value={qtyToAdd}
                  onChange={(e) => setQtyToAdd(Math.max(1, Number(e.target.value)))}
                  className="w-full min-h-[40px] bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white text-center font-mono tabular-nums focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] text-slate-400 mb-1">التكلفة للوحدة</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={costToAdd}
                  onChange={(e) => setCostToAdd(Math.max(0, Number(e.target.value)))}
                  className="w-full min-h-[40px] bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white text-center font-mono tabular-nums focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="w-full min-h-[40px] px-4 py-2 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة سطر</span>
                </button>
              </div>
            </div>
          </div>

          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3 whitespace-nowrap">الكود</th>
                  <th className="p-3 whitespace-nowrap">اسم الصنف</th>
                  <th className="p-3 text-center whitespace-nowrap">الكمية المحولة</th>
                  <th className="p-3 text-left whitespace-nowrap">التكلفة للوحدة</th>
                  <th className="p-3 text-left whitespace-nowrap">الإجمالي</th>
                  <th className="p-3 text-center whitespace-nowrap">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      لا توجد أصناف مضافة للتحويل بعد.
                    </td>
                  </tr>
                ) : (
                  lines.map((line) => (
                    <tr key={line.itemId} className="hover:bg-[#0A192F]/50">
                      <td className="p-3 font-mono text-cyan-400">{line.itemCode}</td>
                      <td className="p-3 font-bold text-white">
                        {line.itemNameAr}
                        <span className="block text-[11px] font-normal text-slate-400">
                          المتاح: {line.maxQty} {line.unit}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="number"
                          min={1}
                          max={line.maxQty}
                          value={line.quantity}
                          onChange={(e) => handleUpdateQty(line.itemId, Number(e.target.value))}
                          className="w-20 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-center text-xs text-white font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-3 text-left font-mono tabular-nums">
                        {formatMoney(line.unitCost, displayCurrency, currencies)}
                      </td>
                      <td className="p-3 text-left font-mono tabular-nums text-[#C9A227] font-bold">
                        {formatMoney(line.quantity * line.unitCost, displayCurrency, currencies)}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(line.itemId)}
                          className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#1E3A8A]/60">
            <div className="text-sm font-bold text-slate-200">
              إجمالي القيمة المحولة:{" "}
              <span className="text-[#C9A227] font-black font-mono tabular-nums">
                {formatMoney(totalAmount, displayCurrency, currencies)}
              </span>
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
                disabled={isSaving || lines.length === 0}
                className="min-h-[40px] px-5 py-2 bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] text-xs font-black rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isSaving ? "جاري التحويل والترحيل..." : "اعتماد التحويل والقيد"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockTransferNoteModal;
