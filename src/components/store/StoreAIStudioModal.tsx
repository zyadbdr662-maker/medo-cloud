import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Table as TableIcon,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import {
  saveProductAiStudioContent,
  type StoreProductItem,
  type StoreUsageTableRow,
} from "../../services/storefrontService";

interface StoreAIStudioModalProps {
  tenantSlug: string;
  product: StoreProductItem;
  onClose: () => void;
  onSaved: (updatedProduct: StoreProductItem) => void;
  onNotify: (type: "success" | "error", message: string) => void;
}

export const StoreAIStudioModal: React.FC<StoreAIStudioModalProps> = ({
  tenantSlug,
  product,
  onClose,
  onSaved,
  onNotify,
}) => {
  const [sourceImageBase64, setSourceImageBase64] = useState<string>(
    product.ai_enhanced_image_url || product.image_url || ""
  );
  const [enhancedImageUrl, setEnhancedImageUrl] = useState<string>(
    product.ai_enhanced_image_url || ""
  );
  const [skipBgRemoval, setSkipBgRemoval] = useState<boolean>(false);
  const [enhancingImage, setEnhancingImage] = useState<boolean>(false);

  const [aiDescription, setAiDescription] = useState<string>(
    product.ai_description || ""
  );
  const [aiFeatures, setAiFeatures] = useState<string[]>(
    product.ai_features && product.ai_features.length > 0
      ? [...product.ai_features]
      : []
  );
  const [aiUsageTable, setAiUsageTable] = useState<StoreUsageTableRow[]>(
    product.ai_usage_table && product.ai_usage_table.length > 0
      ? product.ai_usage_table.map((r) => ({ ...r }))
      : []
  );
  const [generatingCopy, setGeneratingCopy] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [providerBadge, setProviderBadge] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSourceImageBase64(product.ai_enhanced_image_url || product.image_url || "");
    setEnhancedImageUrl(product.ai_enhanced_image_url || "");
    setAiDescription(product.ai_description || "");
    setAiFeatures(
      product.ai_features && product.ai_features.length > 0
        ? [...product.ai_features]
        : []
    );
    setAiUsageTable(
      product.ai_usage_table && product.ai_usage_table.length > 0
        ? product.ai_usage_table.map((r) => ({ ...r }))
        : []
    );
    setProviderBadge("");
  }, [product]);

  const compressImageDataUrl = (dataUrl: string, maxDim = 1000): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve(canvas.toDataURL("image/jpeg", 0.88));
        } catch {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      if (dataUrl) {
        const optimized = await compressImageDataUrl(dataUrl);
        setSourceImageBase64(optimized);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleEnhanceImage = async () => {
    if (!sourceImageBase64) {
      onNotify("error", "يرجى رفع صورة للمنتج أولاً قبل التحسين.");
      return;
    }

    if (skipBgRemoval) {
      setEnhancedImageUrl(sourceImageBase64);
      setProviderBadge("original-image");
      onNotify("success", "تم تخطي إزالة الخلفية واعتماد الصورة الأصلية مباشرة.");
      return;
    }

    setEnhancingImage(true);
    try {
      let imagePayload = sourceImageBase64;
      if (!imagePayload.startsWith("data:image/")) {
        try {
          const imgRes = await fetch(imagePayload);
          const blob = await imgRes.blob();
          imagePayload = await new Promise<string>((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result || ""));
            r.onerror = reject;
            r.readAsDataURL(blob);
          });
        } catch {
          throw new Error("يرجى رفع ملف صورة مباشرة من الهاتف أو الاستوديو لتحسينها.");
        }
      }

      const response = await fetch("/api/store-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "enhance-image",
          imageBase64: imagePayload,
          removeBackground: !skipBgRemoval,
          productName: product.name,
        }),
      });

      const json = await response.json();
      if (!response.ok || !json.success || !json.enhancedImageBase64) {
        throw new Error(json.error || "تعذر تحسين الصورة حالياً.");
      }

      setEnhancedImageUrl(json.enhancedImageBase64);
      setProviderBadge(json.provider || "studio");
      onNotify("success", "تم تحسين صورة المنتج بجودة استوديو مجاناً بنجاح.");
    } catch (err: any) {
      onNotify("error", err?.message || "حدث خطأ أثناء تحسين الصورة.");
    } finally {
      setEnhancingImage(false);
    }
  };

  const handleGenerateCopy = async () => {
    setGeneratingCopy(true);
    try {
      const response = await fetch("/api/store-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate-copy",
          productName: product.name,
          categoryName: product.category_name,
          sku: product.sku,
          unit: product.unit,
        }),
      });

      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.error || "تعذر توليد الوصف والمزايا حالياً.");
      }

      setAiDescription(json.ai_description || "");
      setAiFeatures(Array.isArray(json.ai_features) ? json.ai_features : []);
      setAiUsageTable(
        Array.isArray(json.ai_usage_table) ? json.ai_usage_table : []
      );
      if (json.provider) setProviderBadge(json.provider);
      onNotify("success", "تم توليد الوصف التسويقي والمزايا وجدول الاستخدامات بنجاح.");
    } catch (err: any) {
      onNotify("error", err?.message || "تعذر الاتصال بخدمة توليد النصوص.");
    } finally {
      setGeneratingCopy(false);
    }
  };

  const handleSaveToStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const imageToPersist =
        enhancedImageUrl ||
        (sourceImageBase64.startsWith("data:image/") ? sourceImageBase64 : product.ai_enhanced_image_url || null);

      const { savedImageUrl } = await saveProductAiStudioContent(tenantSlug, {
        id: product.id,
        name: product.name,
        sku: product.sku,
        unit: product.unit,
        selling_price: product.selling_price,
        quantity: product.quantity,
        is_published: product.is_published,
        category_name: product.category_name,
        ai_description: aiDescription,
        ai_features: aiFeatures,
        ai_usage_table: aiUsageTable,
        ai_enhanced_image_url: imageToPersist,
      });

      onSaved({
        ...product,
        ai_description: aiDescription.trim() || null,
        ai_features: aiFeatures.map((f) => f.trim()).filter(Boolean),
        ai_usage_table: aiUsageTable.filter(
          (r) => r.aspect.trim() && r.detail.trim()
        ),
        ai_enhanced_image_url: savedImageUrl,
      });
      onNotify("success", `تم حفظ تحسينات الذكاء الاصطناعي للصنف "${product.name}" في المتجر.`);
      onClose();
    } catch (err: any) {
      onNotify("error", err?.message || "تعذر حفظ بيانات الاستوديو.");
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = enhancedImageUrl || sourceImageBase64;

  return (
    <div
      dir="rtl"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl my-auto"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#1E3A8A] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C9A227] shrink-0" />
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                استوديو الذكاء الاصطناعي — {product.name}
              </h3>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {product.category_name} · {product.sku || product.id}
              {providerBadge ? ` · (${providerBadge})` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[#0A192F] text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSaveToStore}
          className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs"
        >
          {/* 1. رفع وتحسين الصورة */}
          <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-white flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#C9A227]" />
                <span>صورة المنتج وتحسين الاستوديو (مجاني)</span>
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-300 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipBgRemoval}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSkipBgRemoval(checked);
                    if (checked && sourceImageBase64) {
                      setEnhancedImageUrl(sourceImageBase64);
                      setProviderBadge("original-image");
                    }
                  }}
                  className="w-3.5 h-3.5 accent-[#C9A227]"
                />
                <span>تخطي إزالة الخلفية (استخدام الصورة الأصلية)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-5 aspect-square max-h-48 w-full rounded-xl bg-[#112240] border border-[#1E3A8A] overflow-hidden flex items-center justify-center">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={product.name}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center text-slate-500 p-4 space-y-1">
                    <ImageIcon className="w-8 h-8 mx-auto" />
                    <div>لا توجد صورة بعد</div>
                  </div>
                )}
              </div>

              <div className="sm:col-span-7 space-y-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileSelect}
                  className="hidden"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#112240] hover:bg-[#1a335d] border border-[#1E3A8A] text-slate-200 font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Upload className="w-4 h-4 text-[#C9A227]" />
                    <span>رفع / تصوير صورة</span>
                  </button>

                  <button
                    type="button"
                    disabled={enhancingImage || !sourceImageBase64}
                    onClick={handleEnhanceImage}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] font-black inline-flex items-center justify-center gap-1.5"
                  >
                    {enhancingImage ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Wand2 className="w-4 h-4" />
                    )}
                    <span>
                      {enhancingImage
                        ? "جارٍ المعالجة..."
                        : skipBgRemoval
                        ? "اعتماد الصورة الأصلية"
                        : "تحسين الصورة"}
                    </span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  يقوم المعالج بعزل خلفية الصورة وتنقيتها مجاناً عبر Hugging Face (Xenova/modnet مع 3 محاولات تلقائية)، أو يمكنك تفعيل "تخطي إزالة الخلفية" لاعتماد الصورة الأصلية فوراً.
                </p>

                {enhancedImageUrl && (
                  <div className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم تجهيز الصورة المحسّنة وجاهزة للحفظ</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. زر توليد الوصف والمزايا وجدول الاستخدامات */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0A192F] border border-[#1E3A8A] rounded-2xl p-4">
            <div>
              <div className="font-bold text-white">توليد المحتوى التسويقي (Hugging Face المجاني)</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                يولّد وصفاً تسويقياً ومزايا ونقاط استخدام بالاعتماد على اسم الصنف
              </div>
            </div>
            <button
              type="button"
              disabled={generatingCopy}
              onClick={handleGenerateCopy}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold inline-flex items-center gap-2"
            >
              {generatingCopy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>
                {generatingCopy ? "جارٍ التوليد..." : "توليد الوصف والمزايا"}
              </span>
            </button>
          </div>

          {/* 3. الوصف التسويقي القابل للتعديل */}
          <div>
            <label className="block font-bold text-slate-200 mb-1.5">
              الوصف التسويقي (ai_description)
            </label>
            <textarea
              rows={3}
              value={aiDescription}
              onChange={(e) => setAiDescription(e.target.value)}
              placeholder="اكتب أو ولّد وصفاً تسويقياً جذاباً للمنتج..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-xs text-white outline-none leading-relaxed"
            />
          </div>

          {/* 4. المزايا القابلة للتعديل */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-200">
                المزايا التسويقية (ai_features)
              </label>
              <button
                type="button"
                onClick={() => setAiFeatures((prev) => [...prev, ""])}
                className="px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-[#C9A227] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة ميزة</span>
              </button>
            </div>
            {aiFeatures.length === 0 ? (
              <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3 text-slate-400 text-[11px]">
                لا توجد مزايا مضافة بعد. اضغط "توليد الوصف والمزايا" أو "إضافة ميزة".
              </div>
            ) : (
              <div className="space-y-2">
                {aiFeatures.map((feat, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={feat}
                      onChange={(e) =>
                        setAiFeatures((prev) =>
                          prev.map((item, i) => (i === idx ? e.target.value : item))
                        )
                      }
                      placeholder={`ميزة رقم ${idx + 1}`}
                      className="flex-1 bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAiFeatures((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-rose-400 hover:bg-rose-500/15"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. جدول الاستخدامات القابل للتعديل */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-200 inline-flex items-center gap-1.5">
                <TableIcon className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>جدول الاستخدامات والمواصفات (ai_usage_table)</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setAiUsageTable((prev) => [...prev, { aspect: "", detail: "" }])
                }
                className="px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-[#C9A227] text-[11px] font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة صف</span>
              </button>
            </div>
            {aiUsageTable.length === 0 ? (
              <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3 text-slate-400 text-[11px]">
                لا توجد صفوف في جدول الاستخدامات بعد.
              </div>
            ) : (
              <div className="space-y-2">
                {aiUsageTable.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={row.aspect}
                      onChange={(e) =>
                        setAiUsageTable((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, aspect: e.target.value } : r
                          )
                        )
                      }
                      placeholder="البند (مثلاً: الاستخدام)"
                      className="sm:col-span-4 bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs text-[#C9A227] font-bold outline-none"
                    />
                    <input
                      type="text"
                      value={row.detail}
                      onChange={(e) =>
                        setAiUsageTable((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, detail: e.target.value } : r
                          )
                        )
                      }
                      placeholder="التفاصيل"
                      className="sm:col-span-7 bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setAiUsageTable((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="sm:col-span-1 p-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-rose-400 hover:bg-rose-500/15 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#1E3A8A] flex items-center justify-end gap-2.5 sticky bottom-0 bg-[#112240] py-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] font-black inline-flex items-center gap-2"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>{saving ? "جارٍ الحفظ..." : "حفظ في المتجر"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default StoreAIStudioModal;
