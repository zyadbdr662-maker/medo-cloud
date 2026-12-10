import React, { useState, useEffect, useCallback } from "react";
import { FileText, Plus, ArrowUpRight, ArrowDownLeft, Repeat, CheckSquare, Scale, Calendar, Eye, X } from "lucide-react";
import { CurrencyCode, CurrencyInfo, InventoryItem, StockMovement, JournalEntry } from "../../types/erp";
import { inventoryDocumentService, InventoryDocumentRecord } from "../../services/inventoryDocumentService";
import { formatMoney } from "../../services/erpStorage";
import { StockIssueModal } from "./StockIssueModal";
import { StockReceiptModal } from "./StockReceiptModal";
import { StockTransferModal } from "./StockTransferModal";
import { PhysicalCountModal } from "./PhysicalCountModal";
import { StockAdjustmentModal } from "./StockAdjustmentModal";

interface InventoryDocumentsPanelProps {
  inventoryItems: InventoryItem[];
  tenantSlug: string;
  displayCurrency: CurrencyCode;
  currencies: CurrencyInfo[];
  notifyUser: (type: "SUCCESS" | "ERROR", text: string) => void;
  onUpdateInventoryItem?: (item: InventoryItem) => void;
  onAddStockMovement?: (movement: StockMovement, updatedItemQty?: number) => void;
  onSaveJournalEntry?: (entry: JournalEntry) => void;
}

export const InventoryDocumentsPanel: React.FC<InventoryDocumentsPanelProps> = ({
  inventoryItems,
  tenantSlug,
  displayCurrency,
  currencies,
  notifyUser,
  onUpdateInventoryItem,
  onAddStockMovement,
  onSaveJournalEntry,
}) => {
  const [documents, setDocuments] = useState<InventoryDocumentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Modals state
  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isCountOpen, setIsCountOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [selectedDocPreview, setSelectedDocPreview] = useState<InventoryDocumentRecord | null>(null);

  const loadDocs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await inventoryDocumentService.fetchInventoryDocuments(tenantSlug || "medo-tech");
      setDocuments(res);
    } catch (err) {
      console.error("Error loading inventory documents:", err);
    } finally {
      setIsLoading(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const getDocTypeBadge = (type: string) => {
    switch (type) {
      case "STOCK_ISSUE":
        return <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold inline-flex items-center gap-1.5"><ArrowUpRight className="w-3.5 h-3.5" /> إذن صرف</span>;
      case "STOCK_RECEIPT":
        return <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold inline-flex items-center gap-1.5"><ArrowDownLeft className="w-3.5 h-3.5" /> إذن إضافة</span>;
      case "STOCK_TRANSFER":
        return <span className="px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30 text-xs font-bold inline-flex items-center gap-1.5"><Repeat className="w-3.5 h-3.5" /> تحويل مخزني</span>;
      case "PHYSICAL_COUNT":
        return <span className="px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold inline-flex items-center gap-1.5"><CheckSquare className="w-3.5 h-3.5" /> محضر جرد</span>;
      case "STOCK_ADJUSTMENT":
        return <span className="px-2.5 py-1 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 text-xs font-bold inline-flex items-center gap-1.5"><Scale className="w-3.5 h-3.5" /> تسوية فروقات</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full bg-slate-700 text-slate-300 text-xs font-bold">مستند</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Action Buttons Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          onClick={() => setIsIssueOpen(true)}
          className="p-4 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] transition-all text-right flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 bg-amber-500/15 text-amber-400 rounded-lg group-hover:scale-105 transition-transform">
              <ArrowUpRight className="w-5 h-5" />
            </div>
            <Plus className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-bold text-white">إذن صرف مخزني</div>
            <div className="text-[11px] text-slate-400 mt-0.5">صرف بضاعة + قيد مصروف</div>
          </div>
        </button>

        <button
          onClick={() => setIsReceiptOpen(true)}
          className="p-4 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] transition-all text-right flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 bg-emerald-500/15 text-emerald-400 rounded-lg group-hover:scale-105 transition-transform">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
            <Plus className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-bold text-white">إذن إضافة وتوريد</div>
            <div className="text-[11px] text-slate-400 mt-0.5">توريد من مورد + قيد مخزون</div>
          </div>
        </button>

        <button
          onClick={() => setIsTransferOpen(true)}
          className="p-4 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] transition-all text-right flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 bg-blue-500/15 text-blue-400 rounded-lg group-hover:scale-105 transition-transform">
              <Repeat className="w-5 h-5" />
            </div>
            <Plus className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-bold text-white">تحويل بين المستودعات</div>
            <div className="text-[11px] text-slate-400 mt-0.5">نقل بين الفروع والمخازن</div>
          </div>
        </button>

        <button
          onClick={() => setIsCountOpen(true)}
          className="p-4 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] transition-all text-right flex flex-col justify-between cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 bg-purple-500/15 text-purple-400 rounded-lg group-hover:scale-105 transition-transform">
              <CheckSquare className="w-5 h-5" />
            </div>
            <Plus className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-bold text-white">محضر جرد فعلي</div>
            <div className="text-[11px] text-slate-400 mt-0.5">فحص أرصدة الرفوف والمقارنة</div>
          </div>
        </button>

        <button
          onClick={() => setIsAdjustmentOpen(true)}
          className="p-4 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] transition-all text-right flex flex-col justify-between cursor-pointer group col-span-2 sm:col-span-1"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 bg-teal-500/15 text-teal-400 rounded-lg group-hover:scale-105 transition-transform">
              <Scale className="w-5 h-5" />
            </div>
            <Plus className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-4">
            <div className="text-xs font-bold text-white">تسوية فروقات الجرد</div>
            <div className="text-[11px] text-slate-400 mt-0.5">معالجة العجز أو الفائض</div>
          </div>
        </button>
      </div>

      {/* Documents History Table */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">سجل المستندات والدورة المستندية للمخازن</h3>
              <p className="text-xs text-slate-400">جميع أذونات الصرف، الإضافة، التحويل، والجرد الصادرة مع ربط القيود المحاسبية</p>
            </div>
          </div>
          <button
            onClick={loadDocs}
            className="px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-200 text-xs font-bold border border-[#1E3A8A]"
          >
            تحديث القائمة
          </button>
        </div>

        <div className="border border-[#1E3A8A]/60 rounded-xl overflow-hidden">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3">نوع المستند</th>
                <th className="p-3">رقم المستند</th>
                <th className="p-3">التاريخ</th>
                <th className="p-3">المستودع (المصدر / الوجهة)</th>
                <th className="p-3">البيان والملاحظات</th>
                <th className="p-3 text-center">عدد الأصناف</th>
                <th className="p-3 text-center">القيد المحاسبي</th>
                <th className="p-3 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/40">
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    {isLoading ? "جاري تحميل المستندات..." : "لا توجد مستندات مخزنية مسجلة بعد. استخدم الأزرار في الأعلى لإنشاء مستند جديد."}
                  </td>
                </tr>
              ) : (
                documents.map((doc) => {
                  const totalAmt = doc.items.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0);
                  return (
                    <tr key={doc.id} className="hover:bg-[#0A192F]/50">
                      <td className="p-3">{getDocTypeBadge(doc.doc_type)}</td>
                      <td className="p-3 font-mono font-bold text-cyan-400">{doc.doc_number}</td>
                      <td className="p-3 font-mono text-slate-300 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" /> {doc.date}
                      </td>
                      <td className="p-3 text-slate-300">
                        {doc.source_warehouse} {doc.target_warehouse ? `➔ ${doc.target_warehouse}` : ""}
                      </td>
                      <td className="p-3 text-slate-300 truncate max-w-xs">{doc.notes || "---"}</td>
                      <td className="p-3 text-center font-bold text-white">{doc.items.length} أصناف</td>
                      <td className="p-3 text-center">
                        {doc.journal_entry_id ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold">
                            مُرحّل (JE-INV)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-slate-700/50 text-slate-400 text-[10px]">
                            بدون قيد
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => setSelectedDocPreview(doc)}
                          className="px-2.5 py-1 bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-200 rounded-lg border border-[#1E3A8A] text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-sky-400" /> استعراض
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Document Preview Modal */}
      {selectedDocPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-3xl shadow-2xl text-slate-100 overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-[#1E3A8A]/60 bg-[#0A192F]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-500/15 text-blue-400 rounded-xl">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">تفاصيل المستند المخزني: {selectedDocPreview.doc_number}</h3>
                  <p className="text-xs text-slate-400">تاريخ الإصدار: {selectedDocPreview.date} | المستودع: {selectedDocPreview.source_warehouse}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDocPreview(null)}
                title="إغلاق"
                className="min-w-[36px] min-h-[36px] p-2 text-slate-400 hover:text-white rounded-lg bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/60 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A]/60">
                <div>
                  <span className="text-slate-400">نوع المستند:</span>
                  <div className="font-bold text-white mt-0.5">{getDocTypeBadge(selectedDocPreview.doc_type)}</div>
                </div>
                <div>
                  <span className="text-slate-400">حالة الترحيل المحاسبي:</span>
                  <div className="font-bold text-emerald-400 mt-0.5">{selectedDocPreview.journal_entry_id ? "مُرحّل إلى دفتر اليومية العامة" : "غير مُرحّل"}</div>
                </div>
                <div>
                  <span className="text-slate-400">ملاحظات:</span>
                  <div className="font-bold text-white mt-0.5">{selectedDocPreview.notes || "---"}</div>
                </div>
              </div>

              <div className="border border-[#1E3A8A]/60 rounded-xl overflow-hidden">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]">
                    <tr>
                      <th className="p-3">كود الصنف</th>
                      <th className="p-3">اسم الصنف</th>
                      <th className="p-3 text-center">الكمية</th>
                      <th className="p-3 text-left">التكلفة</th>
                      <th className="p-3 text-left">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40">
                    {selectedDocPreview.items.map((it, idx) => (
                      <tr key={idx} className="hover:bg-[#0A192F]/50">
                        <td className="p-3 font-mono text-cyan-400">{it.itemCode}</td>
                        <td className="p-3 font-bold text-white">{it.itemNameAr}</td>
                        <td className="p-3 text-center font-bold text-emerald-400">{it.quantity} {it.unit || "قطعة"}</td>
                        <td className="p-3 text-left font-mono">{formatMoney(it.unitCost, displayCurrency, currencies)}</td>
                        <td className="p-3 text-left font-mono text-amber-400 font-bold">{formatMoney(it.totalAmount, displayCurrency, currencies)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setSelectedDocPreview(null)}
                  className="px-5 py-2 bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-200 text-xs font-bold rounded-xl border border-[#1E3A8A]"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Render Modals */}
      <StockIssueModal
        isOpen={isIssueOpen}
        onClose={() => setIsIssueOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={tenantSlug}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onDocumentSaved={loadDocs}
        notifyUser={notifyUser}
      />
      <StockReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={tenantSlug}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onDocumentSaved={loadDocs}
        notifyUser={notifyUser}
      />
      <StockTransferModal
        isOpen={isTransferOpen}
        onClose={() => setIsTransferOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={tenantSlug}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onDocumentSaved={loadDocs}
        notifyUser={notifyUser}
      />
      <PhysicalCountModal
        isOpen={isCountOpen}
        onClose={() => setIsCountOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={tenantSlug}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onDocumentSaved={loadDocs}
        notifyUser={notifyUser}
      />
      <StockAdjustmentModal
        isOpen={isAdjustmentOpen}
        onClose={() => setIsAdjustmentOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={tenantSlug}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onUpdateInventoryItem={onUpdateInventoryItem}
        onAddStockMovement={onAddStockMovement}
        onSaveJournalEntry={onSaveJournalEntry}
        onDocumentSaved={loadDocs}
        notifyUser={notifyUser}
      />
    </div>
  );
};
