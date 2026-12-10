import React, { useEffect, useMemo, useState } from "react";
import { X, Plus, Trash2, ArrowUpRight, CheckCircle2 } from "lucide-react";
import {
  InventoryItem,
  CurrencyCode,
  CurrencyInfo,
  StockMovement,
  JournalEntry,
} from "../../types/erp";
import { inventoryDocumentService } from "../../services/inventoryDocumentService";
import {
  createJournalEntryForIssue,
  StockIssueCategory,
} from "../../services/stockDocumentAccountingService";
import { fetchWarehouses } from "../../services/procurementService";
import { updateItem } from "../../services/inventoryService";
import { formatMoney } from "../../services/erpStorage";

interface StockIssueNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onUpdateInventoryItem?: (item: InventoryItem) => void;
  onAddStockMovement?: (movement: StockMovement, updatedItemQty?: number) => void;
  onSaveJournalEntry?: (entry: JournalEntry) => void;
  onDocumentSaved?: () => void;
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
}

interface IssueDraftLine {
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  quantity: number;
  unitCost: number;
  maxQty: number;
  unit: string;
}

const ISSUE_TYPE_LABELS: Record<StockIssueCategory, string> = {
  EXPENSE: "مصروف تشغيلي / مشاريع",
  DAMAGED: "تالف / هالك مخزني",
  SAMPLE: "عينة مجانية / تسويقية",
};

export const StockIssueNoteModal: React.FC<StockIssueNoteModalProps> = ({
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
  const [docNumber, setDocNumber] = useState(`ISS-${Date.now().toString().slice(-6)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [warehouseOptions, setWarehouseOptions] = useState<string[]>(["المستودع الرئيسي"]);
  const [sourceWarehouse, setSourceWarehouse] = useState("المستودع الرئيسي");
  const [issueType, setIssueType] = useState<StockIssueCategory>("EXPENSE");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<IssueDraftLine[]>([]);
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
      const merged = Array.from(new Set(["المستودع الرئيسي", ...cloudNames, ...itemWh]));
      setWarehouseOptions(merged);
      if (merged.length > 0 && !merged.includes(sourceWarehouse)) {
        setSourceWarehouse(merged[0]);
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, tenantSlug, inventoryItems]);

  const sortedItems = useMemo(() => {
    return [...inventoryItems].sort((a, b) => {
      const aMatch = a.warehouseLocation === sourceWarehouse ? 0 : 1;
      const bMatch = b.warehouseLocation === sourceWarehouse ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return (a.nameAr || "").localeCompare(b.nameAr || "", "ar");
    });
  }, [inventoryItems, sourceWarehouse]);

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
      notifyUser("ERROR", "الصنف مضاف مسبقاً في سطور إذن الصرف");
      return;
    }

    const maxQty = Number(found.quantityOnHand || 0);
    if (maxQty <= 0) {
      notifyUser("ERROR", `رصيد الصنف (${found.nameAr}) صفري حالياً ولا يمكن صرفه`);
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

  const handleUpdateLine = (itemId: string, field: "quantity" | "unitCost", val: number) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.itemId !== itemId) return l;
        if (field === "quantity") {
          return { ...l, quantity: Math.min(Math.max(1, val || 1), l.maxQty) };
        }
        return { ...l, unitCost: Math.max(0, val || 0) };
      })
    );
  };

  const handleRemoveLine = (itemId: string) => {
    setLines((prev) => prev.filter((l) => l.itemId !== itemId));
  };

  const totalAmount = lines.reduce((sum, l) => sum + l.quantity * l.unitCost, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0) {
      notifyUser("ERROR", "يرجى إضافة صنف واحد على الأقل لإذن الصرف");
      return;
    }

    setIsSaving(true);
    try {
      const cleanSlug = (tenantSlug || "medo-tech").trim().toLowerCase();
      const issueLabel = ISSUE_TYPE_LABELS[issueType];
      const fullNotes = notes.trim() ? `${issueLabel} - ${notes.trim()}` : issueLabel;

      // 1. إنشاء القيد المحاسبي المتوازن (مدين: مصروف/تالف/عينة ← دائن: المخزون)
      let journalEntryId: string | undefined;
      if (totalAmount > 0) {
        const jeRes = await createJournalEntryForIssue({
          tenantSlug: cleanSlug,
          docNumber,
          date,
          warehouseName: sourceWarehouse,
          issueType,
          totalAmount,
          notes: fullNotes,
          currency: displayCurrency,
        });
        journalEntryId = jeRes.journalEntryId;
        if (jeRes.erpJournalEntry && onSaveJournalEntry) {
          onSaveJournalEntry(jeRes.erpJournalEntry);
        }
      }

      // 2. حفظ وثيقة إذن الصرف المخزني في inventory_documents (بدون إعادة توليد قيد مكرر)
      const docRecord = {
        id: `iss-${Date.now()}`,
        tenant_slug: cleanSlug,
        doc_type: "STOCK_ISSUE" as const,
        doc_number: docNumber,
        date,
        source_warehouse: sourceWarehouse,
        reference: issueType,
        notes: fullNotes,
        created_by: "المسؤول المخزني",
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
        notifyUser("ERROR", "تعذر حفظ مستند إذن الصرف");
        return;
      }

      // 3. خصم الكميات فعلياً من المخزون وتسجيل حركات المخزون
      for (const line of lines) {
        const origItem = inventoryItems.find((it) => it.id === line.itemId);
        if (!origItem) continue;
        const nextQty = Math.max(0, Number(origItem.quantityOnHand || 0) - line.quantity);
        const movement: StockMovement = {
          id: `sm-iss-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          itemId: origItem.id,
          itemCode: origItem.code,
          itemNameAr: origItem.nameAr,
          type: "ADJUSTMENT_SUB",
          quantity: line.quantity,
          unitPrice: line.unitCost,
          unitCost: line.unitCost,
          totalAmount: Number((line.quantity * line.unitCost).toFixed(2)),
          date,
          referenceType: "STOCK_ISSUE",
          referenceNumber: docNumber,
          notes: `إذن صرف (${issueLabel}) من ${sourceWarehouse}`,
          createdBy: "المسؤول المخزني",
        };
        onAddStockMovement?.(movement, nextQty);
        onUpdateInventoryItem?.({ ...origItem, quantityOnHand: nextQty });
        await updateItem(origItem.id, { quantity: nextQty }, cleanSlug);
      }

      notifyUser(
        "SUCCESS",
        `✅ تم اعتماد إذن الصرف (${docNumber}) وخصم المخزون وترحيل القيد المحاسبي بنجاح`
      );
      onDocumentSaved?.();
      onClose();
    } catch (err: any) {
      notifyUser("ERROR", `خطأ أثناء حفظ إذن الصرف: ${err?.message || "خطأ غير متوقع"}`);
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
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] rounded-xl">
              <ArrowUpRight className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                إذن صرف مخزني (Stock Issue Note)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                خصم فعلي من المخزون مع قيد متوازن (مدين: مصروف/تالف/عينة ← دائن: المخزون)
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
          {/* Header Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رقم الإذن</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">تاريخ الصرف</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">المخزن المصدر</label>
              <select
                value={sourceWarehouse}
                onChange={(e) => setSourceWarehouse(e.target.value)}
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
              <label className="block text-xs font-bold text-slate-300 mb-1.5">نوع الصرف</label>
              <select
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as StockIssueCategory)}
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                <option value="EXPENSE">مصروف تشغيلي / مشاريع</option>
                <option value="DAMAGED">تالف / هالك مخزني</option>
                <option value="SAMPLE">عينة مجانية / تسويقية</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              البيان والملاحظات
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: صرف مواد لقسم الصيانة أو إتلاف دفعة منتهية..."
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          {/* Add Item Line */}
          <div className="bg-[#0A192F] border border-[#1E3A8A]/70 p-4 rounded-xl space-y-3">
            <div className="text-xs font-bold text-[#C9A227]">إضافة سطور الصرف المخزني</div>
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
                      {it.code} | {it.nameAr} (المتاح: {it.quantityOnHand} {it.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">الكمية</label>
                <input
                  type="number"
                  min={1}
                  value={qtyToAdd}
                  onChange={(e) => setQtyToAdd(Math.max(1, Number(e.target.value)))}
                  className="w-full min-h-[40px] bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white text-center font-mono tabular-nums focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] text-slate-400 mb-1">تكلفة الوحدة</label>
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

          {/* Lines Table */}
          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3 whitespace-nowrap">الكود</th>
                  <th className="p-3 whitespace-nowrap">اسم الصنف</th>
                  <th className="p-3 text-center whitespace-nowrap">الكمية المصروفة</th>
                  <th className="p-3 text-center whitespace-nowrap">تكلفة الوحدة</th>
                  <th className="p-3 text-left whitespace-nowrap">الإجمالي</th>
                  <th className="p-3 text-center whitespace-nowrap">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {lines.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      لا توجد سطور مضافة بعد. اختر صنفاً وأدخِل الكمية والتكلفة ثم اضغط "إضافة سطر".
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
                          onChange={(e) =>
                            handleUpdateLine(line.itemId, "quantity", Number(e.target.value))
                          }
                          className="w-20 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-center text-xs text-white font-mono tabular-nums"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={line.unitCost}
                          onChange={(e) =>
                            handleUpdateLine(line.itemId, "unitCost", Number(e.target.value))
                          }
                          className="w-24 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-center text-xs text-white font-mono tabular-nums"
                        />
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

          {/* Footer */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#1E3A8A]/60">
            <div className="text-sm font-bold text-slate-200">
              إجمالي تكلفة إذن الصرف:{" "}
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
                <span>{isSaving ? "جاري الحفظ والترحيل..." : "حفظ وخصم المخزون والقيد"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StockIssueNoteModal;
