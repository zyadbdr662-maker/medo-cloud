import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";

export interface ScannedInvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface ScannedInvoiceDraft {
  vendorId: string;
  vendorName: string;
  invoiceNumber: string;
  date: string;
  notes: string;
  items: ScannedInvoiceItem[];
}

export interface ScannerVendorOption {
  id: string;
  name: string;
}

interface CameraInvoiceScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  vendors: ScannerVendorOption[];
  onSaveAsPurchaseInvoice: (draft: ScannedInvoiceDraft) => Promise<void> | void;
  onApplyToForm?: (draft: ScannedInvoiceDraft) => void;
  title?: string;
  currencyLabel?: string;
}

export async function compressInvoiceImageToDataUrl(
  fileOrDataUrl: File | string,
  maxDimension = 1280,
  quality = 0.82
): Promise<string> {
  const sourceDataUrl =
    typeof fileOrDataUrl === "string"
      ? fileOrDataUrl
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ""));
          reader.onerror = () => reject(new Error("تعذر قراءة ملف الصورة."));
          reader.readAsDataURL(fileOrDataUrl);
        });

  return await new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round(img.width * ratio));
      const height = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(sourceDataUrl);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(sourceDataUrl);
    img.src = sourceDataUrl;
  });
}

export const CameraInvoiceScannerModal: React.FC<CameraInvoiceScannerModalProps> = ({
  isOpen,
  onClose,
  vendors,
  onSaveAsPurchaseInvoice,
  onApplyToForm,
  title = "قراءة فاتورة المشتريات بالكاميرا (AI OCR)",
  currencyLabel = "",
}) => {
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [isScanning, setIsScanning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [draft, setDraft] = useState<ScannedInvoiceDraft | null>(null);

  const grandTotal = useMemo(() => {
    if (!draft) return 0;
    return draft.items.reduce((sum, it) => sum + (Number(it.total) || 0), 0);
  }, [draft]);

  if (!isOpen) return null;

  const findMatchingVendorId = (extractedName: string): string => {
    const clean = extractedName.trim().toLowerCase();
    if (!clean) return vendors[0]?.id || "";
    const exact = vendors.find((v) => v.name.trim().toLowerCase() === clean);
    if (exact) return exact.id;
    const partial = vendors.find(
      (v) =>
        v.name.trim().toLowerCase().includes(clean) ||
        clean.includes(v.name.trim().toLowerCase())
    );
    return partial?.id || vendors[0]?.id || "";
  };

  const handleImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setProviderUsed(null);
    setIsScanning(true);

    try {
      const compressedDataUrl = await compressInvoiceImageToDataUrl(file, 1280, 0.82);
      setPreviewUrl(compressedDataUrl);

      const response = await fetch("/api/store-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "parse-invoice",
          imageBase64: compressedDataUrl,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.success || !payload?.invoice) {
        throw new Error(
          payload?.error || "تعذر تحليل صورة الفاتورة بالذكاء الاصطناعي."
        );
      }

      const inv = payload.invoice;
      const vendorName = String(inv.vendorName || "").trim();
      const matchedVendorId = findMatchingVendorId(vendorName);
      const matchedVendorObj = vendors.find((v) => v.id === matchedVendorId);

      const mappedItems: ScannedInvoiceItem[] = (
        Array.isArray(inv.items) && inv.items.length > 0
          ? inv.items
          : [{ description: "صنف مشتريات", quantity: 1, unitPrice: 0, total: 0 }]
      ).map((it: any, idx: number) => {
        const qty = Math.max(0.01, Number(it.quantity) || 1);
        const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
        const total =
          Number(it.total) > 0 ? Number(it.total) : Number((qty * unitPrice).toFixed(2));
        return {
          id: typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); }),
          description: String(it.description || "صنف").trim(),
          quantity: qty,
          unitPrice,
          total,
        };
      });

      setProviderUsed(payload.provider || null);
      setDraft({
        vendorId: matchedVendorId,
        vendorName: vendorName || matchedVendorObj?.name || "مورد عام",
        invoiceNumber:
          String(inv.invoiceNumber || "").trim() ||
          `INV-${Date.now().toString().slice(-6)}`,
        date: String(inv.date || "").trim() || new Date().toISOString().split("T")[0],
        notes: String(inv.notes || "").trim(),
        items: mappedItems,
      });
    } catch (err: any) {
      setError(err?.message || "حدث خطأ أثناء قراءة الفاتورة.");
    } finally {
      setIsScanning(false);
    }
  };

  const updateItem = (
    itemId: string,
    field: keyof ScannedInvoiceItem,
    value: string | number
  ) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((it) => {
          if (it.id !== itemId) return it;
          const next = { ...it, [field]: value };
          if (field === "quantity" || field === "unitPrice") {
            const q = Number(field === "quantity" ? value : it.quantity) || 0;
            const p = Number(field === "unitPrice" ? value : it.unitPrice) || 0;
            next.total = Number((q * p).toFixed(2));
          }
          return next;
        }),
      };
    });
  };

  const addEmptyItem = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            id: typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); }),
            description: "",
            quantity: 1,
            unitPrice: 0,
            total: 0,
          },
        ],
      };
    });
  };

  const removeItem = (itemId: string) => {
    setDraft((prev) => {
      if (!prev || prev.items.length <= 1) return prev;
      return {
        ...prev,
        items: prev.items.filter((it) => it.id !== itemId),
      };
    });
  };

  const handleSaveClick = async () => {
    if (!draft) return;
    setError(null);
    setIsSaving(true);
    try {
      await onSaveAsPurchaseInvoice(draft);
      onClose();
    } catch (err: any) {
      setError(err?.message || "تعذر حفظ فاتورة المشتريات.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[999999] flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-sm overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#112240] border border-amber-500/40 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden my-4 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#1E3A8A] bg-[#0A192F] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">{title}</h3>
              <p className="text-xs text-slate-400">
                صوّر فاتورة المورد بهاتفك ليتم استخراج المورد والتاريخ والأصناف والأسعار تلقائياً
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E3A8A]/40 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Capture & Upload Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs sm:text-sm shadow-lg cursor-pointer transition">
              <Camera className="w-4 h-4" />
              <span>التقاط صورة الفاتورة بالكاميرا</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImageSelected}
                disabled={isScanning}
                className="hidden"
              />
            </label>

            <label className="flex items-center justify-center gap-2.5 py-3.5 px-4 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 font-bold text-xs sm:text-sm cursor-pointer transition">
              <UploadCloud className="w-4 h-4 text-sky-400" />
              <span>اختيار صورة من الجهاز / الاستوديو</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageSelected}
                disabled={isScanning}
                className="hidden"
              />
            </label>
          </div>

          {isScanning && (
            <div className="p-5 rounded-xl bg-[#0A192F] border border-amber-500/30 flex items-center justify-center gap-3">
              <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
              <span className="text-xs sm:text-sm font-bold text-amber-200">
                جاري قراءة الفاتورة وتحليل البنود والأسعار بالذكاء الاصطناعي...
              </span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Extracted Data Review Form */}
          {draft && !isScanning && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-200">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>تم استخراج بيانات الفاتورة — يمكنك مراجعتها وتعديلها قبل الحفظ</span>
                </div>
                {providerUsed && (
                  <span className="text-[10px] font-mono text-emerald-300/80" dir="ltr">
                    {providerUsed}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {previewUrl && (
                  <div className="lg:col-span-4 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-2 flex items-center justify-center max-h-64 overflow-hidden">
                    <img
                      src={previewUrl}
                      alt="معاينة الفاتورة المصورة"
                      className="max-h-60 w-auto object-contain rounded-lg"
                    />
                  </div>
                )}

                <div
                  className={`${
                    previewUrl ? "lg:col-span-8" : "lg:col-span-12"
                  } grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4`}
                >
                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      ربط بمورد مسجل بالنظام
                    </label>
                    <select
                      value={draft.vendorId}
                      onChange={(e) => {
                        const sel = vendors.find((v) => v.id === e.target.value);
                        setDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                vendorId: e.target.value,
                                vendorName: sel?.name || prev.vendorName,
                              }
                            : prev
                        );
                      }}
                      className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    >
                      <option value="">-- اختيار يدوي / مورد من الفاتورة --</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      اسم المورد المستخرج من الفاتورة
                    </label>
                    <input
                      type="text"
                      value={draft.vendorName}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev ? { ...prev, vendorName: e.target.value } : prev
                        )
                      }
                      className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      رقم فاتورة المورد
                    </label>
                    <input
                      type="text"
                      value={draft.invoiceNumber}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev ? { ...prev, invoiceNumber: e.target.value } : prev
                        )
                      }
                      className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      تاريخ الفاتورة
                    </label>
                    <input
                      type="date"
                      value={draft.date}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev ? { ...prev, date: e.target.value } : prev
                        )
                      }
                      className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">
                      ملاحظات الفاتورة
                    </label>
                    <input
                      type="text"
                      value={draft.notes}
                      onChange={(e) =>
                        setDraft((prev) =>
                          prev ? { ...prev, notes: e.target.value } : prev
                        )
                      }
                      className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* Editable Items Table */}
              <div className="border border-[#1E3A8A]/60 rounded-xl overflow-hidden bg-[#0A192F]">
                <div className="px-4 py-2.5 border-b border-[#1E3A8A]/50 flex items-center justify-between">
                  <span className="text-xs font-bold text-white">
                    الأصناف المستخرجة ({draft.items.length})
                  </span>
                  <button
                    type="button"
                    onClick={addEmptyItem}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة صنف</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#112240] text-slate-300">
                      <tr>
                        <th className="p-2.5">اسم الصنف / الوصف</th>
                        <th className="p-2.5 w-24">الكمية</th>
                        <th className="p-2.5 w-28">سعر الوحدة</th>
                        <th className="p-2.5 w-28">الإجمالي</th>
                        <th className="p-2.5 w-12 text-center">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30">
                      {draft.items.map((item) => (
                        <tr key={item.id}>
                          <td className="p-2">
                            <input
                              type="text"
                              value={item.description}
                              onChange={(e) =>
                                updateItem(item.id, "description", e.target.value)
                              }
                              className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              value={item.quantity}
                              onChange={(e) =>
                                updateItem(item.id, "quantity", Number(e.target.value) || 0)
                              }
                              className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-xs font-mono text-center text-white focus:outline-none focus:border-amber-500"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.unitPrice}
                              onChange={(e) =>
                                updateItem(item.id, "unitPrice", Number(e.target.value) || 0)
                              }
                              className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                            />
                          </td>
                          <td className="p-2 font-mono font-bold text-emerald-300">
                            {Number(item.total || 0).toLocaleString("en-US", {
                              maximumFractionDigits: 2,
                            })}{" "}
                            {currencyLabel}
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              disabled={draft.items.length <= 1}
                              className="p-1.5 text-rose-400 hover:bg-rose-950/50 rounded-lg disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#1E3A8A] bg-[#0A192F] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            {draft && (
              <div className="text-xs">
                <span className="text-slate-400 ml-2">الإجمالي المستخرج:</span>
                <span className="font-mono font-black text-base text-[#C9A227]">
                  {grandTotal.toLocaleString("en-US", { maximumFractionDigits: 2 })}{" "}
                  {currencyLabel}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {draft && onApplyToForm && (
              <button
                type="button"
                onClick={() => {
                  onApplyToForm(draft);
                  onClose();
                }}
                className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                تعبئة في النموذج للمراجعة
              </button>
            )}

            {draft && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveClick}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>
                  {isSaving ? "جاري الحفظ..." : "حفظ كفاتورة مشتريات"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CameraInvoiceScannerModal;
