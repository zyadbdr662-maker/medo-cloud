import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Camera,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import {
  StoreProductItem,
  STORE_CATEGORIES,
  fetchPublishedStoreProducts,
  fetchManageableInventoryForStore,
  upsertInventoryStorePublishState,
  normalizeStoreTenantSlug,
  getDefaultStoreSettings,
} from "../../services/storefrontService";
import { StoreAIStudioModal } from "./StoreAIStudioModal";

export const StoreOwnerBackoffice: React.FC = () => {
  const { tenantSlug } = useParams<{ tenantSlug?: string }>();
  const activeSlug = useMemo(() => normalizeStoreTenantSlug(tenantSlug || localStorage.getItem("medo_active_tenant_slug")), [tenantSlug]);

  const [items, setItems] = useState<StoreProductItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [visibleCount, setVisibleCount] = useState<number>(60);
  const [aiStudioProduct, setAiStudioProduct] = useState<StoreProductItem | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  // Camera & AI Vision Modal State
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);
  const [capturedImageBase64, setCapturedImageBase64] = useState<string | null>(null);
  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [aiDraftItem, setAiDraftItem] = useState<{
    name: string;
    category: string;
    description: string;
    selling_price: number;
    quantity: number;
    barcode: string;
    is_published: boolean;
  }>({
    name: "",
    category: "مواد البناء",
    description: "",
    selling_price: 1000,
    quantity: 10,
    barcode: "",
    is_published: true,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((type: "success" | "error" | "info", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const data = await fetchManageableInventoryForStore(activeSlug);
      setItems(data);
    } catch (err: any) {
      setLoadError(err?.message || "تعذر جلب أصناف المتجر");
    } finally {
      setIsLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // KPI Stats
  const stats = useMemo(() => {
    const publishedCount = items.filter((i) => i.is_published).length;
    const draftCount = items.filter((i) => !i.is_published).length;
    const missingImageCount = items.filter((i) => !i.image_url || !i.image_url.trim()).length;
    return { total: items.length, publishedCount, draftCount, missingImageCount };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category_name.toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const handleTogglePublish = async (item: StoreProductItem) => {
    const nextState = !item.is_published;
    try {
      await upsertInventoryStorePublishState(activeSlug, {
        id: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        selling_price: item.effective_price,
        quantity: item.quantity,
        is_published: nextState,
        store_price: item.store_price,
        category_name: item.category_name,
        image_url: item.image_url,
      });

      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, is_published: nextState } : i))
      );
      showToast("success", `تم ${nextState ? "نشر" : "إخفاء"} الصنف "${item.name}" بنجاح.`);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحديث حالة النشر");
    }
  };

  const handleQuickPriceUpdate = async (item: StoreProductItem, newPrice: number) => {
    if (isNaN(newPrice) || newPrice < 0) return;
    try {
      await upsertInventoryStorePublishState(activeSlug, {
        id: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        selling_price: newPrice,
        quantity: item.quantity,
        is_published: item.is_published,
        store_price: newPrice,
        category_name: item.category_name,
        image_url: item.image_url,
      });

      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, effective_price: newPrice, store_price: newPrice } : i))
      );
      showToast("success", `تم تحديث سعر "${item.name}" بنجاح.`);
    } catch (err: any) {
      showToast("error", err?.message || "تعذر تحديث السعر");
    }
  };

  const handleImageCaptured = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result as string;
      setCapturedImageBase64(base64Data);
      setIsAiModalOpen(true);
      setIsAnalyzing(true);

      try {
        let publicImageUrl = base64Data;
        try {
          const fileName = `store-ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
          const base64Clean = base64Data.replace(/^data:image\/\w+;base64,/, "");
          const byteCharacters = atob(base64Clean);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: file.type || "image/jpeg" });

          const uploadRes = await supabase.storage.from("store-images").upload(fileName, blob, {
            upsert: true,
            contentType: file.type || "image/jpeg",
          });

          if (!uploadRes.error) {
            const publicUrlRes = supabase.storage.from("store-images").getPublicUrl(fileName);
            if (publicUrlRes?.data?.publicUrl) {
              publicImageUrl = publicUrlRes.data.publicUrl;
            }
          }
        } catch {
          // Fallback to base64 if storage bucket not yet provisioned
        }
        setCapturedImageUrl(publicImageUrl);

        const response = await fetch("/api/gemini/parse-store-item", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64Data,
            mimeType: file.type || "image/jpeg",
          }),
        });

        const json = await response.json();
        if (json.success && json.item) {
          const parsed = json.item;
          setAiDraftItem({
            name: parsed.suggested_name || "صنف جديد بالذكاء الاصطناعي",
            category: parsed.suggested_category || "مواد البناء",
            description: parsed.suggested_description || "",
            selling_price: Number(parsed.estimated_price) || 1500,
            quantity: 20,
            barcode: parsed.barcode_or_sku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
            is_published: true,
          });
          showToast("success", "تم تحليل الصورة بنجاح واستخراج بيانات الصنف بالذكاء الاصطناعي!");
        } else {
          throw new Error(json.error || "فشل التحليل");
        }
      } catch (err: any) {
        showToast("info", "تعذر الاتصال بخدمة الذكاء الاصطناعي، يرجى إدخال البيانات يدوياً.");
        setAiDraftItem({
          name: "صنف تجاري جديد",
          category: "مواد البناء",
          description: "تم التقاط المنتج عبر كاميرا الهاتف",
          selling_price: 1500,
          quantity: 20,
          barcode: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
          is_published: true,
        });
      } finally {
        setIsAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveAiItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiDraftItem.name.trim()) {
      showToast("error", "اسم الصنف حقل إلزامي.");
      return;
    }

    try {
      const newId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              const v = c === "x" ? r : (r & 0x3) | 0x8;
              return v.toString(16);
            });
      await upsertInventoryStorePublishState(activeSlug, {
        id: newId,
        name: aiDraftItem.name.trim(),
        sku: aiDraftItem.barcode || `SKU-${newId.slice(0, 6).toUpperCase()}`,
        unit: "حبة",
        selling_price: Number(aiDraftItem.selling_price) || 0,
        quantity: Number(aiDraftItem.quantity) || 0,
        is_published: Boolean(aiDraftItem.is_published),
        store_price: Number(aiDraftItem.selling_price) || 0,
        category_name: aiDraftItem.category,
        image_url: capturedImageUrl || capturedImageBase64,
      });

      showToast("success", `✅ تمت إضافة ونشر الصنف "${aiDraftItem.name}" بنجاح في المتجر!`);
      setIsAiModalOpen(false);
      setCapturedImageBase64(null);
      setCapturedImageUrl(null);
      loadData();
    } catch (err: any) {
      showToast("error", err?.message || "تعذر حفظ الصنف الجديد.");
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#0A192F] text-slate-100 font-['Cairo','Tajawal',sans-serif] pb-24">
      {/* Toast Notifications */}
      {toast && (
        <div className="fixed top-4 left-4 right-4 sm:left-auto sm:right-4 z-50 max-w-sm w-full bg-[#112240] border border-[#1E3A8A] rounded-xl p-4 shadow-2xl flex items-center gap-3 text-xs font-bold text-white">
          <CheckCircle2 className="w-5 h-5 text-[#C9A227] shrink-0" />
          <span className="flex-1">{toast.message}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="bg-[#112240] border-b border-[#1E3A8A] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/30">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-white truncate">
                لوحة مالك المتجر (Backoffice)
              </h1>
              <p className="text-[11px] font-mono text-[#C9A227] truncate">
                المتجر: {activeSlug}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/shop/${activeSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#C9A227]" />
              <span className="hidden sm:inline">زيارة المتجر العام</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-4 space-y-1">
            <div className="text-xs text-slate-400 font-medium">إجمالي الأصناف</div>
            <div className="text-2xl font-black text-white font-mono">{stats.total}</div>
          </div>
          <div className="bg-[#112240] border border-emerald-500/30 rounded-2xl p-4 space-y-1">
            <div className="text-xs text-emerald-300 font-medium">الأصناف المنشورة</div>
            <div className="text-2xl font-black text-emerald-400 font-mono">{stats.publishedCount}</div>
          </div>
          <div className="bg-[#112240] border border-amber-500/30 rounded-2xl p-4 space-y-1">
            <div className="text-xs text-amber-300 font-medium">مسودات مخفية</div>
            <div className="text-2xl font-black text-amber-400 font-mono">{stats.draftCount}</div>
          </div>
          <div className="bg-[#112240] border border-rose-500/30 rounded-2xl p-4 space-y-1">
            <div className="text-xs text-rose-300 font-medium">تنقصها صور</div>
            <div className="text-2xl font-black text-rose-400 font-mono">{stats.missingImageCount}</div>
          </div>
        </div>

        {/* Action Bar & Camera Trigger */}
        <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث سريع في أصناف المتجر بالاسم أو الكود..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl py-2.5 pr-10 pl-4 text-xs sm:text-sm text-white placeholder-slate-400 outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageCaptured}
              accept="image/*"
              capture="environment"
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs sm:text-sm font-black shadow-lg shadow-amber-950/40 flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Camera className="w-5 h-5" />
              <span>📸 إضافة صنف بالكاميرا (ذكي)</span>
            </button>
            <button
              type="button"
              onClick={loadData}
              title="تحديث البيانات"
              className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin text-[#C9A227]" : ""}`} />
            </button>
          </div>
        </div>

        {/* Items List Table / Cards */}
        <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl overflow-hidden shadow-xl">
          {isLoading ? (
            <div className="p-16 text-center space-y-3 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-[#C9A227] mx-auto" />
              <p className="text-xs">جاري تحميل أصناف المتجر...</p>
            </div>
          ) : loadError ? (
            <div className="p-10 text-center space-y-3 text-rose-300 text-xs">
              <p>{loadError}</p>
              <button
                type="button"
                onClick={loadData}
                className="px-4 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] font-bold"
              >
                إعادة المحاولة
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="p-16 text-center space-y-3 text-slate-400">
              <Package className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-sm font-bold text-white">لا توجد أصناف في المتجر حالياً</p>
              <p className="text-xs">اضغط على زر "إضافة صنف بالكاميرا (ذكي)" لإضافة أول صنف عبر التصوير الميداني.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-slate-300 font-bold">
                  <tr>
                    <th className="py-3.5 px-4">الصنف / المعرّف</th>
                    <th className="py-3.5 px-3">التصنيف</th>
                    <th className="py-3.5 px-3">الكمية المتوفرة</th>
                    <th className="py-3.5 px-3">سعر البيع</th>
                    <th className="py-3.5 px-3 text-center">حالة النشر (is_published)</th>
                    <th className="py-3.5 px-4 text-center">إجراءات سريعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/50 text-slate-200">
                  {filteredItems.slice(0, visibleCount).map((item) => {
                    const thumb = item.ai_enhanced_image_url || item.image_url;
                    return (
                    <tr key={item.id} className="hover:bg-[#0A192F]/50 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#1E3A8A] overflow-hidden shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <img src={thumb} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                              <ImageIcon className="w-5 h-5 text-slate-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-white text-sm truncate">{item.name}</div>
                            <div className="text-[11px] font-mono text-slate-400">{item.sku || item.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-xs font-semibold">
                          {item.category_name}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-mono font-bold text-white">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            defaultValue={item.effective_price}
                            onBlur={(e) => handleQuickPriceUpdate(item, Number(e.target.value))}
                            className="w-24 bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-lg px-2.5 py-1 font-mono font-bold text-[#C9A227] text-xs outline-none"
                          />
                          <span className="text-slate-400 text-[11px]">ر.ي</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(item)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                            item.is_published
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                              : "bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/25"
                          }`}
                        >
                          {item.is_published ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{item.is_published ? "منشور" : "مسودة مخفية"}</span>
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setAiStudioProduct(item)}
                            className="px-3 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <Wand2 className="w-3.5 h-3.5" />
                            <span>استوديو AI</span>
                          </button>
                          <a
                            href={`/shop/${activeSlug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 text-xs font-bold inline-flex items-center gap-1 transition"
                          >
                            <ExternalLink className="w-3.5 h-3.5 text-[#C9A227]" />
                            <span>معاينة</span>
                          </a>
                        </div>
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
              {filteredItems.length > visibleCount && (
                <div className="p-4 border-t border-[#1E3A8A] text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 60)}
                    className="px-5 py-2.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/60 text-[#C9A227] text-xs font-bold"
                  >
                    عرض المزيد ({filteredItems.length - visibleCount} صنف متبقي)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* AI Camera Vision Review & Publish Modal */}
      {isAiModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-xl p-5 sm:p-6 shadow-2xl space-y-5 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#C9A227]" />
                <h3 className="text-base font-black text-white">إضافة صنف بالذكاء الاصطناعي (AI Vision)</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAiModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-[#0A192F]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isAnalyzing ? (
              <div className="py-16 text-center space-y-4">
                <Loader2 className="w-10 h-10 animate-spin text-[#C9A227] mx-auto" />
                <p className="text-sm font-bold text-white">جاري تحليل الصورة واستخراج بيانات الصنف بالذكاء الاصطناعي...</p>
                <p className="text-xs text-slate-400">نظام Google Gemini Vision يقرأ تفاصيل ومواصفات المنتج بدقة</p>
              </div>
            ) : (
              <form onSubmit={handleSaveAiItem} className="space-y-4 text-xs">
                {/* Captured Image Preview */}
                {capturedImageBase64 && (
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden border border-[#1E3A8A] bg-[#0A192F]">
                    <img src={capturedImageBase64} alt="Captured product" className="w-full h-full object-contain" />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute bottom-2 left-2 px-3 py-1.5 rounded-lg bg-[#112240]/90 border border-[#1E3A8A] text-white text-[11px] font-bold inline-flex items-center gap-1.5 backdrop-blur-sm"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#C9A227]" />
                      <span>إعادة الالتقاط</span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">اسم الصنف المقترح *</label>
                    <input
                      type="text"
                      required
                      value={aiDraftItem.name}
                      onChange={(e) => setAiDraftItem({ ...aiDraftItem, name: e.target.value })}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">التصنيف التجاري</label>
                    <select
                      value={aiDraftItem.category}
                      onChange={(e) => setAiDraftItem({ ...aiDraftItem, category: e.target.value })}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs text-white outline-none"
                    >
                      {STORE_CATEGORIES.filter((c) => c !== "الكل").map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">سعر البيع (ر.ي)</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={aiDraftItem.selling_price}
                      onChange={(e) => setAiDraftItem({ ...aiDraftItem, selling_price: Number(e.target.value) })}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2.5 font-mono text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">الكمية المتوفرة</label>
                    <input
                      type="number"
                      min={0}
                      value={aiDraftItem.quantity}
                      onChange={(e) => setAiDraftItem({ ...aiDraftItem, quantity: Number(e.target.value) })}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2.5 font-mono text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 font-bold mb-1">الباركود / SKU</label>
                    <input
                      type="text"
                      value={aiDraftItem.barcode}
                      onChange={(e) => setAiDraftItem({ ...aiDraftItem, barcode: e.target.value })}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 font-mono text-xs text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-bold mb-1">الوصف التسويقي</label>
                  <textarea
                    rows={2}
                    value={aiDraftItem.description}
                    onChange={(e) => setAiDraftItem({ ...aiDraftItem, description: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2 text-xs text-white outline-none leading-relaxed"
                  />
                </div>

                <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A] cursor-pointer">
                  <div>
                    <div className="font-bold text-white">نشر في المتجر فوراً (is_published)</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">يظهر الصنف فوراً للعملاء في المتجر العام</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={aiDraftItem.is_published}
                    onChange={(e) => setAiDraftItem({ ...aiDraftItem, is_published: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-[#C9A227] focus:ring-[#C9A227] cursor-pointer"
                  />
                </label>

                <div className="pt-3 border-t border-[#1E3A8A] flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsAiModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black shadow-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>حفظ ونشر في المتجر</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {aiStudioProduct && (
        <StoreAIStudioModal
          tenantSlug={activeSlug}
          product={aiStudioProduct}
          onClose={() => setAiStudioProduct(null)}
          onNotify={(type, message) => showToast(type, message)}
          onSaved={(updated) => {
            setItems((prev) =>
              prev.map((i) => (i.id === updated.id ? updated : i))
            );
          }}
        />
      )}
    </div>
  );
};

export default StoreOwnerBackoffice;
