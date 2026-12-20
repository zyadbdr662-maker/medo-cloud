import React, { useState } from "react";
import { X, Plus, Trash2, ArrowDownLeft, CheckCircle2 } from "lucide-react";
import { InventoryItem, CurrencyCode, CurrencyInfo } from "../../types/erp";
import { inventoryDocumentService } from "../../services/inventoryDocumentService";
import { formatMoney } from "../../services/erpStorage";

interface StockReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onDocumentSaved: () => void;
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
}

export const StockReceiptModal: React.FC<StockReceiptModalProps> = ({
  isOpen,
  onClose,
  inventoryItems,
  tenantSlug,
  displayCurrency,
  currencies,
  onDocumentSaved,
  notifyUser,
}) => {
  const [docNumber, setDocNumber] = useState(`REC-${Date.now().toString().slice(-6)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [targetWarehouse, setTargetWarehouse] = useState("المستودع الرئيسي");
  const [vendorName, setVendorName] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedItems, setSelectedItems] = useState<Array<{ itemId: string; itemCode: string; itemNameAr: string; quantity: number; unitCost: number; unit: string }>>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [itemToAddId, setItemToAddId] = useState("");
  const [qtyToAdd, setQtyToAdd] = useState(1);
  const [customCost, setCustomCost] = useState(0);

  if (!isOpen) return null;

  const handleAddItem = () => {
    if (!itemToAddId) return;
    const found = inventoryItems.find((i) => i.id === itemToAddId);
    if (!found) return;

    if (selectedItems.some((s) => s.itemId === found.id)) {
      notifyUser("ERROR", "الصنف مضاف مسبقاً في القائمة");
      return;
    }

    const unitCost = customCost > 0 ? customCost : Number(found.costPrice || 100);

    setSelectedItems([
      ...selectedItems,
      {
        itemId: found.id,
        itemCode: found.code,
        itemNameAr: found.nameAr,
        quantity: Math.max(1, qtyToAdd),
        unitCost,
        unit: found.unit || "قطعة",
      },
    ]);
    setItemToAddId("");
    setQtyToAdd(1);
    setCustomCost(0);
  };

  const handleRemoveItem = (itemId: string) => {
    setSelectedItems(selectedItems.filter((i) => i.itemId !== itemId));
  };

  const totalAmount = selectedItems.reduce((acc, i) => acc + i.quantity * i.unitCost, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      notifyUser("ERROR", "يرجى إضافة صنف واحد على الأقل لإذن الإضافة");
      return;
    }

    setIsSaving(true);
    try {
      const docRecord = {
        id: `rec-${Date.now()}`,
        tenant_slug: tenantSlug,
        doc_type: "STOCK_RECEIPT" as const,
        doc_number: docNumber,
        date,
        target_warehouse: targetWarehouse,
        reference: vendorName,
        notes: notes || `إذن إضافة بضاعة من المورد: ${vendorName || "عام"}`,
        created_by: "المسؤول المخزني",
        status: "POSTED" as const,
        items: selectedItems.map((i) => ({
          itemId: i.itemId,
          itemCode: i.itemCode,
          itemNameAr: i.itemNameAr,
          quantity: i.quantity,
          unitCost: i.unitCost,
          totalAmount: i.quantity * i.unitCost,
          unit: i.unit,
        })),
      };

      const res = await inventoryDocumentService.saveInventoryDocument(
        docRecord,
        true,
        currencies,
        displayCurrency
      );

      if (res.success) {
        await inventoryDocumentService.syncInventoryStockQuantity({
          tenantSlug,
          mode: "INCREASE",
          items: docRecord.items,
          targetWarehouse,
        });
        notifyUser("SUCCESS", `✅ تم إصدار إذن الإضافة المخزني (${docNumber}) وتوريد الكمية وإنشاء القيد تلقائياً`);
        onDocumentSaved();
        onClose();
      } else {
        notifyUser("ERROR", "فشل حفظ إذن الإضافة المخزني");
      }
    } catch (err: any) {
      notifyUser("ERROR", `خطأ: ${err.message || "فشل العملية"}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-4xl shadow-2xl text-slate-100 overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-[#1E3A8A]/60 bg-[#0A192F]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-xl">
              <ArrowDownLeft className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">إذن إضافة مخزني جديد (Stock Receipt Note / GRN)</h2>
              <p className="text-xs text-slate-400 mt-0.5">توريد بضاعة وإضافتها للمستودع مع توليد قيد: (مدين: مخزون ← دائن: المورد/التسوية)</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg bg-[#112240] hover:bg-[#1E3A8A]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رقم الإذن</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">تاريخ التوريد</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">المستودع المستلم</label>
              <input
                type="text"
                value={targetWarehouse}
                onChange={(e) => setTargetWarehouse(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">اسم المورد / مصدر التوريد</label>
              <input
                type="text"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                placeholder="مثال: شركة الطاقة العالمية المحدودة"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات البيان</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="رقم الفطورة أو سند الشحن..."
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          {/* Add item row */}
          <div className="bg-[#0A192F] border border-[#1E3A8A]/60 p-4 rounded-xl space-y-3">
            <div className="text-xs font-bold text-[#C9A227]">إضافة أصناف إلى إذن الإضافة والتوريد</div>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-6">
                <select
                  value={itemToAddId}
                  onChange={(e) => {
                    setItemToAddId(e.target.value);
                    const found = inventoryItems.find((i) => i.id === e.target.value);
                    if (found) setCustomCost(Number(found.costPrice || 100));
                  }}
                  className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="">-- اختر صنفاً مخزونياً --</option>
                  {inventoryItems.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.code} | {item.nameAr}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <input
                  type="number"
                  min="1"
                  value={qtyToAdd}
                  onChange={(e) => setQtyToAdd(Math.max(1, Number(e.target.value)))}
                  placeholder="الكمية"
                  className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white text-center focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="md:col-span-2">
                <input
                  type="number"
                  min="0"
                  value={customCost}
                  onChange={(e) => setCustomCost(Number(e.target.value))}
                  placeholder="سعر التكلفة"
                  className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white text-center focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="md:col-span-2">
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="w-full py-2 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 inline ml-1" /> إضافة
                </button>
              </div>
            </div>
          </div>

          {/* Items Table */}
          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-hidden">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3">الكود</th>
                  <th className="p-3">اسم الصنف</th>
                  <th className="p-3 text-center">الكمية المضافة</th>
                  <th className="p-3 text-left">التكلفة الواردة</th>
                  <th className="p-3 text-left">الإجمالي</th>
                  <th className="p-3 text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {selectedItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      لم يتم إضافة أصناف لإذن الإضافة بعد.
                    </td>
                  </tr>
                ) : (
                  selectedItems.map((item) => (
                    <tr key={item.itemId} className="hover:bg-[#0A192F]/50">
                      <td className="p-3 font-mono text-cyan-400">{item.itemCode}</td>
                      <td className="p-3 font-bold text-white">{item.itemNameAr}</td>
                      <td className="p-3 text-center font-bold text-emerald-400">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="p-3 text-left font-mono">{formatMoney(item.unitCost, displayCurrency, currencies)}</td>
                      <td className="p-3 text-left font-mono text-amber-400 font-bold">
                        {formatMoney(item.quantity * item.unitCost, displayCurrency, currencies)}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.itemId)}
                          className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded-lg transition-colors"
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

          <div className="flex items-center justify-between pt-2 border-t border-[#1E3A8A]/60">
            <div className="text-sm font-bold">
              إجمالي قيمة التوريد للإضافة:{" "}
              <span className="text-[#C9A227] font-black">{formatMoney(totalAmount, displayCurrency, currencies)}</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-300 text-xs font-bold rounded-xl border border-[#1E3A8A]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isSaving || selectedItems.length === 0}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isSaving ? "جاري الحفظ..." : "حفظ وترحيل الإذن والقيد"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
