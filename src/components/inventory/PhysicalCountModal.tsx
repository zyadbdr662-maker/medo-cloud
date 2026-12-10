import React, { useState } from "react";
import { X, CheckSquare, CheckCircle2 } from "lucide-react";
import { InventoryItem, CurrencyCode, CurrencyInfo } from "../../types/erp";
import { inventoryDocumentService } from "../../services/inventoryDocumentService";
import { formatMoney } from "../../services/erpStorage";

interface PhysicalCountModalProps {
  isOpen: boolean;
  onClose: () => void;
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  onDocumentSaved: () => void;
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
}

export const PhysicalCountModal: React.FC<PhysicalCountModalProps> = ({
  isOpen,
  onClose,
  inventoryItems,
  tenantSlug,
  displayCurrency,
  currencies,
  onDocumentSaved,
  notifyUser,
}) => {
  const [docNumber, setDocNumber] = useState(`CNT-${Date.now().toString().slice(-6)}`);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [warehouse, setWarehouse] = useState("المستودع الرئيسي");
  const [notes, setNotes] = useState("");

  // Map of itemId -> physical count qty
  const [counts, setCounts] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    inventoryItems.forEach((it) => {
      initial[it.id] = Number(it.quantityOnHand || 0);
    });
    return initial;
  });

  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  const handleCountChange = (itemId: string, val: number) => {
    setCounts((prev) => ({ ...prev, [itemId]: Math.max(0, val) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const itemsList = inventoryItems.map((it) => {
        const physicalQty = counts[it.id] !== undefined ? counts[it.id] : Number(it.quantityOnHand || 0);
        const systemQty = Number(it.quantityOnHand || 0);
        const diffQty = physicalQty - systemQty;
        const unitCost = Number(it.costPrice || 0);
        return {
          itemId: it.id,
          itemCode: it.code,
          itemNameAr: it.nameAr,
          quantity: physicalQty,
          systemQty,
          diffQty,
          unitCost,
          totalAmount: Math.abs(diffQty) * unitCost,
          unit: it.unit || "قطعة",
        };
      });

      const docRecord = {
        id: `cnt-${Date.now()}`,
        tenant_slug: tenantSlug,
        doc_type: "PHYSICAL_COUNT" as const,
        doc_number: docNumber,
        date,
        source_warehouse: warehouse,
        notes: notes || "محضر جرد فعلي للمستودع (بدون قيد مباشر حتى اعتماد التسوية)",
        created_by: "لجنة الجرد المخزني",
        status: "POSTED" as const,
        items: itemsList,
      };

      const res = await inventoryDocumentService.saveInventoryDocument(
        docRecord,
        false, // Physical count session itself does not post journal directly until adjustment
        currencies,
        displayCurrency
      );

      if (res.success) {
        notifyUser("SUCCESS", `✅ تم حفظ محضر الجرد الفعلي (${docNumber}) وحساب فروقات الفحص بنجاح`);
        onDocumentSaved();
        onClose();
      } else {
        notifyUser("ERROR", "فشل حفظ محضر الجرد");
      }
    } catch (err: any) {
      notifyUser("ERROR", `خطأ: ${err.message || "فشل العملية"}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-5xl shadow-2xl text-slate-100 overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-[#1E3A8A]/60 bg-[#0A192F]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-500/15 border border-purple-500/30 text-purple-400 rounded-xl">
              <CheckSquare className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">محضر جرد فعلي للمستودع (Physical Count Session)</h2>
              <p className="text-xs text-slate-400 mt-0.5">مطابقة الأرصدة الفعلية الموجودة فعلياً بالرفوف مقارنة بالرصيد الدفتري</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-white rounded-lg bg-[#112240] hover:bg-[#1E3A8A]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رقم محضر الجرد</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">تاريخ الجرد</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">المستودع المجرد</label>
              <input
                type="text"
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات ولجنة الجرد</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: الجرد الدوري الشامل لنهاية الفترة..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="border border-[#1E3A8A]/60 rounded-xl overflow-hidden max-h-96 overflow-y-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A] sticky top-0">
                <tr>
                  <th className="p-3">الكود</th>
                  <th className="p-3">اسم الصنف</th>
                  <th className="p-3 text-center">الرصيد الدفتري</th>
                  <th className="p-3 text-center">الرصيد الفعلي (المجرد)</th>
                  <th className="p-3 text-center">الفارق (زيادة / عجز)</th>
                  <th className="p-3 text-left">التكلفة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {inventoryItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-400">
                      لا توجد أصناف مسجلة في المخزون.
                    </td>
                  </tr>
                ) : (
                  inventoryItems.map((item) => {
                    const sysQty = Number(item.quantityOnHand || 0);
                    const phyQty = counts[item.id] !== undefined ? counts[item.id] : sysQty;
                    const diff = phyQty - sysQty;
                    return (
                      <tr key={item.id} className="hover:bg-[#0A192F]/50">
                        <td className="p-3 font-mono text-cyan-400">{item.code}</td>
                        <td className="p-3 font-bold text-white">{item.nameAr}</td>
                        <td className="p-3 text-center font-bold text-slate-300">{sysQty} {item.unit}</td>
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min="0"
                            value={phyQty}
                            onChange={(e) => handleCountChange(item.id, Number(e.target.value))}
                            className="w-24 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-center text-xs text-white font-bold"
                          />
                        </td>
                        <td className={`p-3 text-center font-bold ${diff > 0 ? "text-emerald-400" : diff < 0 ? "text-rose-400" : "text-slate-400"}`}>
                          {diff > 0 ? `+${diff}` : diff} {item.unit}
                        </td>
                        <td className="p-3 text-left font-mono">{formatMoney(Number(item.costPrice || 0), displayCurrency, currencies)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[#1E3A8A]/60">
            <div className="text-xs text-slate-400">
              💡 إدخال الأرصدة الفعلية سيقوم بحساب الفروقات فوراً وجدولة محاضر الجرد لمرحلة التسوية المحاسبية.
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
                disabled={isSaving}
                className="px-6 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isSaving ? "جاري الحفظ..." : "حفظ وا اعتماد محضر الجرد الفعلي"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
