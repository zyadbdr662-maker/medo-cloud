import React, { useState } from "react";
import { X, Plus, Trash2, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { InventoryItem, CurrencyCode, CurrencyInfo } from "../../types/erp";
import { inventoryDocumentService } from "../../services/inventoryDocumentService";
import { formatMoney } from "../../services/erpStorage";

interface StockIssueModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onDocumentSaved: () => void;
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
}

export const StockIssueModal: React.FC<StockIssueModalProps> = ({
  isOpen,
  onClose,
  inventoryItems,
  tenantSlug,
  displayCurrency,
  currencies,
  onDocumentSaved,
  notifyUser,
}) => {
  const [docNumber, setDocNumber] = useState(`ISS-${Date.now().toString().slice(-6)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [sourceWarehouse, setSourceWarehouse] = useState("المستودع الرئيسي");
  const [notes, setNotes] = useState("");
  const [selectedItems, setSelectedItems] = useState<Array<{ itemId: string; itemCode: string; itemNameAr: string; quantity: number; unitCost: number; maxQty: number; unit: string }>>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Item selector state
  const [itemToAddId, setItemToAddId] = useState("");
  const [qtyToAdd, setQtyToAdd] = useState(1);

  if (!isOpen) return null;

  const handleAddItem = () => {
    if (!itemToAddId) return;
    const found = inventoryItems.find((i) => i.id === itemToAddId);
    if (!found) return;

    if (selectedItems.some((s) => s.itemId === found.id)) {
      notifyUser("ERROR", "الصنف مضاف مسبقاً في القائمة");
      return;
    }

    const maxQty = Number(found.quantityOnHand || 0);
    const unitCost = Number(found.costPrice || 0);

    setSelectedItems([
      ...selectedItems,
      {
        itemId: found.id,
        itemCode: found.code,
        itemNameAr: found.nameAr,
        quantity: Math.min(qtyToAdd, maxQty > 0 ? maxQty : 99999),
        unitCost,
        maxQty,
        unit: found.unit || "قطعة",
      },
    ]);
    setItemToAddId("");
    setQtyToAdd(1);
  };

  const handleRemoveItem = (itemId: string) => {
    setSelectedItems(selectedItems.filter((i) => i.itemId !== itemId));
  };

  const handleQuantityChange = (itemId: string, q: number) => {
    setSelectedItems(
      selectedItems.map((i) => {
        if (i.itemId === itemId) {
          const validQty = Math.max(1, q);
          return { ...i, quantity: validQty };
        }
        return i;
      })
    );
  };

  const totalAmount = selectedItems.reduce((acc, i) => acc + i.quantity * i.unitCost, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      notifyUser("ERROR", "يرجى إضافة صنف واحد على الأقل لإذن الصرف");
      return;
    }

    setIsSaving(true);
    try {
      const docRecord = {
        id: `si-${Date.now()}`,
        tenant_slug: tenantSlug,
        doc_type: "STOCK_ISSUE" as const,
        doc_number: docNumber,
        date,
        source_warehouse: sourceWarehouse,
        notes,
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
          mode: "DECREASE",
          items: docRecord.items,
          sourceWarehouse,
        });
        notifyUser("SUCCESS", `✅ تم إصدار إذن الصرف المخزني (${docNumber}) وخصم المخزون وإنشاء القيد المحاسبي تلقائياً`);
        onDocumentSaved();
        onClose();
      } else {
        notifyUser("ERROR", "فشل حفظ إذن الصرف المخزني");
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
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#1E3A8A]/60 bg-[#0A192F]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/15 border border-amber-500/30 text-amber-400 rounded-xl">
              <ArrowUpRight className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">إذن صرف مخزني جديد (Stock Issue Note)</h2>
              <p className="text-xs text-slate-400 mt-0.5">صرف بضاعة من المستودع مع توليد قيد تلقائي: (مدين: مصروف/تكلفة ← دائن: مخزون)</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg bg-[#112240] hover:bg-[#1E3A8A]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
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
              <label className="block text-xs font-bold text-slate-300 mb-1">تاريخ الصرف</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">المستودع المصدر</label>
              <input
                type="text"
                value={sourceWarehouse}
                onChange={(e) => setSourceWarehouse(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">البيان / الغرض من الصرف</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: صرف مواد لمشروع الطاقة الشمسية رقم #402..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          {/* Add item row */}
          <div className="bg-[#0A192F] border border-[#1E3A8A]/60 p-4 rounded-xl space-y-3">
            <div className="text-xs font-bold text-[#C9A227]">إضافة أصناف إلى إذن الصرف</div>
            <div className="flex flex-col md:flex-row items-center gap-3">
              <select
                value={itemToAddId}
                onChange={(e) => setItemToAddId(e.target.value)}
                className="w-full md:flex-1 bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                <option value="">-- اختر صنفاً مخزونياً --</option>
                {inventoryItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} | {item.nameAr} (الرصيد: {item.quantityOnHand} {item.unit})
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2 w-full md:w-auto">
                <input
                  type="number"
                  min="1"
                  value={qtyToAdd}
                  onChange={(e) => setQtyToAdd(Math.max(1, Number(e.target.value)))}
                  placeholder="الكمية"
                  className="w-24 bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white text-center focus:outline-none focus:border-[#C9A227]"
                />
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="px-4 py-2 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold rounded-xl transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4 inline ml-1" /> إضافة للقائمة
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
                  <th className="p-3 text-center">الكمية المصروفة</th>
                  <th className="p-3 text-left">التكلفة الإفرادية</th>
                  <th className="p-3 text-left">الإجمالي</th>
                  <th className="p-3 text-center">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {selectedItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      لم يتم إضافة أصناف بعد. اختر صنفاً واضغط إضافة للقائمة.
                    </td>
                  </tr>
                ) : (
                  selectedItems.map((item) => (
                    <tr key={item.itemId} className="hover:bg-[#0A192F]/50">
                      <td className="p-3 font-mono text-cyan-400">{item.itemCode}</td>
                      <td className="p-3 font-bold text-white">{item.itemNameAr}</td>
                      <td className="p-3 text-center">
                        <input
                          type="number"
                          min="1"
                          max={item.maxQty}
                          value={item.quantity}
                          onChange={(e) => handleQuantityChange(item.itemId, Number(e.target.value))}
                          className="w-20 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-center text-xs text-white"
                        />
                        <span className="text-[10px] text-slate-400 mr-1">{item.unit}</span>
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

          {/* Footer total & actions */}
          <div className="flex items-center justify-between pt-2 border-t border-[#1E3A8A]/60">
            <div className="text-sm font-bold">
              إجمالي القيمة الدفترية المصروفة:{" "}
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
