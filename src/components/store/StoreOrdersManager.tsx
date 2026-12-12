import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  ExternalLink,
  Globe,
  Package,
  RefreshCw,
  Rocket,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Wand2,
  X,
} from "lucide-react";
import { InventoryItem, SystemSettings } from "../../types/erp";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import {
  STORE_CATEGORIES,
  fetchLatestStorePublishRequest,
  fetchManageableInventoryForStore,
  fetchStoreSettings,
  fetchTenantStoreOrders,
  getDefaultStoreSettings,
  inferStoreCategory,
  normalizeStoreTenantSlug,
  saveStoreSettings,
  submitStorePublishRequest,
  updateTenantStoreOrderStatus,
  upsertInventoryStorePublishState,
  type StoreOrderRecord,
  type StoreProductItem,
  type StorePublishRequestRecord,
  type StoreSettingsRecord,
} from "../../services/storefrontService";
import { StoreAIStudioModal } from "./StoreAIStudioModal";

interface StoreOrdersManagerProps {
  inventoryItems?: InventoryItem[];
  systemSettings?: SystemSettings;
}

export const StoreOrdersManager: React.FC<StoreOrdersManagerProps> = ({
  inventoryItems = [],
  systemSettings,
}) => {
  const activeSlug = useMemo(
    () => normalizeStoreTenantSlug(TenantIsolationService.getActiveTenant()),
    []
  );

  const [subTab, setSubTab] = useState<"CATALOG" | "AI_STUDIO" | "SETTINGS" | "ORDERS">("CATALOG");
  const [storeSettings, setStoreSettings] = useState<StoreSettingsRecord>(() =>
    getDefaultStoreSettings(activeSlug)
  );
  const [catalogItems, setCatalogItems] = useState<StoreProductItem[]>([]);
  const [orders, setOrders] = useState<StoreOrderRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);
  const [savingItemId, setSavingItemId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [aiStudioProduct, setAiStudioProduct] = useState<StoreProductItem | null>(null);
  const [aiVisibleCount, setAiVisibleCount] = useState<number>(40);
  const [toastMsg, setToastMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [publishRequest, setPublishRequest] = useState<StorePublishRequestRecord | null>(null);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState<boolean>(false);
  const [publishNotes, setPublishNotes] = useState<string>("");
  const [submittingPublishRequest, setSubmittingPublishRequest] = useState<boolean>(false);

  const notify = useCallback((type: "success" | "error", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedSettings, dbItems, loadedOrders, latestPubReq] = await Promise.all([
        fetchStoreSettings(activeSlug),
        fetchManageableInventoryForStore(activeSlug).catch(() => []),
        fetchTenantStoreOrders(activeSlug).catch(() => []),
        fetchLatestStorePublishRequest(activeSlug).catch(() => null),
      ]);
      setPublishRequest(latestPubReq);

      setStoreSettings({
        ...loadedSettings,
        company_name:
          loadedSettings.company_name ||
          systemSettings?.companyNameAr ||
          "مجموعة بن زياد التجارية المحدودة",
      });

      // دمج أصناف Supabase مع الأصناف المحلية للمنشأة حتى يتمكن المدير من نشر أي صنف مباشرة
      const dbMap = new Map<string, StoreProductItem>(
        dbItems.map((i): [string, StoreProductItem] => [i.id, i])
      );
      const merged: StoreProductItem[] = [...dbItems];
      for (const localItem of inventoryItems) {
        if (!dbMap.has(localItem.id)) {
          const name = localItem.nameAr || localItem.name || "صنف";
          merged.push({
            id: localItem.id,
            tenant_slug: activeSlug,
            name,
            sku: localItem.sku || "",
            unit: localItem.unit || "حبة",
            selling_price: Number(localItem.sellingPrice || 0),
            store_price: null,
            effective_price: Number(localItem.sellingPrice || 0),
            quantity: Number(localItem.quantityOnHand || 0),
            is_published: false,
            image_url: null,
            category_name: inferStoreCategory(name, localItem.category),
          });
        }
      }
      setCatalogItems(merged);
      setOrders(loadedOrders);
    } catch (err: any) {
      notify("error", err?.message || "تعذر تحميل بيانات إدارة المتجر.");
    } finally {
      setLoading(false);
    }
  }, [activeSlug, inventoryItems, notify, systemSettings?.companyNameAr]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const currentOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://medo-erp-cloud.vercel.app";
  const shopUrl = `${currentOrigin}/shop/${activeSlug}`;
  const storeUrl = `${currentOrigin}/store/${activeSlug}`;

  const filteredCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return catalogItems;
    return catalogItems.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category_name.toLowerCase().includes(q)
    );
  }, [catalogItems, searchTerm]);

  const handleTogglePublish = async (item: StoreProductItem, nextPublished: boolean) => {
    setSavingItemId(item.id);
    try {
      await upsertInventoryStorePublishState(activeSlug, {
        id: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        selling_price: item.selling_price,
        quantity: item.quantity,
        is_published: nextPublished,
        store_price: item.store_price,
        category_name: item.category_name,
        image_url: item.image_url,
      });
      setCatalogItems((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, is_published: nextPublished } : p))
      );
      notify(
        "success",
        nextPublished ? `تم نشر "${item.name}" في المتجر.` : `تم إخفاء "${item.name}" من المتجر.`
      );
    } catch (err: any) {
      notify("error", err?.message || "تعذر تحديث حالة النشر.");
    } finally {
      setSavingItemId(null);
    }
  };

  const handleSaveItemMeta = async (item: StoreProductItem) => {
    setSavingItemId(item.id);
    try {
      await upsertInventoryStorePublishState(activeSlug, {
        id: item.id,
        name: item.name,
        sku: item.sku,
        unit: item.unit,
        selling_price: item.selling_price,
        quantity: item.quantity,
        is_published: item.is_published,
        store_price: item.store_price,
        category_name: item.category_name,
        image_url: item.image_url,
      });
      notify("success", `تم حفظ بيانات "${item.name}" للمتجر.`);
    } catch (err: any) {
      notify("error", err?.message || "تعذر حفظ بيانات الصنف.");
    } finally {
      setSavingItemId(null);
    }
  };

  const handleSaveSettingsForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const saved = await saveStoreSettings(activeSlug, storeSettings);
      setStoreSettings(saved);
      notify("success", "تم حفظ إعدادات المتجر وروابط التواصل الاجتماعي بنجاح.");
    } catch (err: any) {
      notify("error", err?.message || "تعذر حفظ إعدادات المتجر.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      notify("success", `تم نسخ رابط المتجر: ${url}`);
    } catch {
      notify("error", "تعذر النسخ التلقائي.");
    }
  };

  const isStoreApproved = publishRequest?.status === "approved";
  const isPublishPending = publishRequest?.status === "pending";
  const isPublishRejected = publishRequest?.status === "rejected";

  const handleConfirmPublishRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPublishRequest(true);
    try {
      const req = await submitStorePublishRequest({
        tenantSlug: activeSlug,
        storeName:
          storeSettings.company_name ||
          systemSettings?.companyNameAr ||
          activeSlug,
        notes:
          publishNotes.trim() || "طلب نشر المتجر الإلكتروني باشتراك 10$ / شهر",
      });
      setPublishRequest(req);
      setIsPublishModalOpen(false);
      setPublishNotes("");
      notify(
        "success",
        "تم إرسال طلب نشر المتجر بنجاح! سيتم مراجعته واعتماده من إدارة المنصة."
      );
    } catch (err: any) {
      notify("error", err?.message || "تعذر إرسال طلب نشر المتجر.");
    } finally {
      setSubmittingPublishRequest(false);
    }
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {toastMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            toastMsg.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "bg-rose-500/15 border-rose-500/40 text-rose-300"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg.text}</span>
        </div>
      )}

      {/* بطاقة رابط المتجر المعزول */}
      <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                المتجر الإلكتروني والموقع التسويقي المعزول
              </h3>
              <p className="text-xs text-slate-400">
                معرّف العزل النشط:{" "}
                <span className="font-mono text-[#C9A227]">{activeSlug}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isStoreApproved ? (
              <span className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>المتجر معتمد ومنشور</span>
              </span>
            ) : isPublishPending ? (
              <span className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
                <span>طلب النشر قيد المراجعة (10$ / شهر)</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setIsPublishModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 shadow-lg shadow-[#C9A227]/20 cursor-pointer"
              >
                <Rocket className="w-4 h-4" />
                <span>طلب نشر المتجر (10$ / شهر)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleCopyUrl(shopUrl)}
              className="px-3.5 py-2 rounded-xl bg-[#112240] hover:bg-[#1a335d] border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>نسخ الرابط (/shop)</span>
            </button>
            <a
              href={shopUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح المتجر</span>
            </a>
          </div>
        </div>

        {isPublishRejected && (
          <div className="bg-rose-500/10 border border-rose-500/40 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-rose-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">تم رفض طلب النشر السابق: </span>
                <span>{publishRequest?.rejection_reason || "يرجى مراجعة بيانات المتجر وإعادة الطلب."}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsPublishModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] font-black text-[11px] shrink-0 cursor-pointer"
            >
              إعادة إرسال الطلب
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono text-blue-300" dir="ltr">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 truncate">
            {shopUrl}
          </div>
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-xl px-3 py-2 truncate">
            {storeUrl}
          </div>
        </div>
      </div>

      {/* تبويبات الإدارة الفرعية */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setSubTab("CATALOG")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            subTab === "CATALOG"
              ? "bg-[#C9A227] text-[#0A192F]"
              : "bg-[#0A192F] text-slate-300 border border-[#1E3A8A]"
          }`}
        >
          <Package className="w-4 h-4" />
          <span>نشر الأصناف ({catalogItems.filter((i) => i.is_published).length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("SETTINGS")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            subTab === "SETTINGS"
              ? "bg-[#C9A227] text-[#0A192F]"
              : "bg-[#0A192F] text-slate-300 border border-[#1E3A8A]"
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>بيانات المتجر والتواصل الاجتماعي</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("AI_STUDIO")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            subTab === "AI_STUDIO"
              ? "bg-[#C9A227] text-[#0A192F]"
              : "bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 hover:border-[#C9A227]"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>استوديو الذكاء الاصطناعي (AI Studio)</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("ORDERS")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            subTab === "ORDERS"
              ? "bg-[#C9A227] text-[#0A192F]"
              : "bg-[#0A192F] text-slate-300 border border-[#1E3A8A]"
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>الطلبات الواردة ({orders.length})</span>
        </button>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="mr-auto p-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-slate-300 hover:text-[#C9A227]"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* 1. إدارة نشر الأصناف */}
      {subTab === "CATALOG" && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث في أصناف المخزون لتفعيل نشرها في المتجر..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl py-2.5 pr-10 pl-4 text-xs text-white outline-none"
            />
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredCatalog.length === 0 ? (
              <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-6 text-center text-xs text-slate-400">
                لا توجد أصناف مسجلة في المخزون حالياً.
              </div>
            ) : (
              filteredCatalog.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center"
                >
                  <div className="lg:col-span-4 min-w-0">
                    <div className="text-xs font-bold text-white truncate">{item.name}</div>
                    <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                      الرصيد: {item.quantity} {item.unit} · سعر النظام:{" "}
                      {item.selling_price.toLocaleString("en-US")}
                    </div>
                  </div>

                  <div className="lg:col-span-3">
                    <select
                      value={item.category_name}
                      onChange={(e) =>
                        setCatalogItems((prev) =>
                          prev.map((p) =>
                            p.id === item.id ? { ...p, category_name: e.target.value } : p
                          )
                        )
                      }
                      className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                    >
                      {STORE_CATEGORIES.filter((c) => c !== "الكل").map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={item.store_price ?? ""}
                      onChange={(e) => {
                        const val = e.target.value === "" ? null : Number(e.target.value);
                        setCatalogItems((prev) =>
                          prev.map((p) => (p.id === item.id ? { ...p, store_price: val } : p))
                        );
                      }}
                      placeholder="سعر المتجر"
                      className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs text-[#C9A227] outline-none tabular-nums"
                    />
                  </div>

                  <div className="lg:col-span-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={savingItemId === item.id}
                      onClick={() => handleSaveItemMeta(item)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#112240] hover:bg-[#1a335d] border border-[#1E3A8A] text-slate-200 text-[11px] font-bold"
                    >
                      حفظ
                    </button>

                    <button
                      type="button"
                      disabled={savingItemId === item.id}
                      onClick={() => handleTogglePublish(item, !item.is_published)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition ${
                        item.is_published
                          ? "bg-emerald-600/20 border border-emerald-500/40 text-emerald-300"
                          : "bg-slate-800 border border-[#1E3A8A] text-slate-300"
                      }`}
                    >
                      {item.is_published ? "منشور ✓" : "نشر الآن"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 1.5. استوديو الذكاء الاصطناعي للمتجر (AI Studio) */}
      {subTab === "AI_STUDIO" && (
        <div className="space-y-4">
          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C9A227]" />
                <span>استوديو الذكاء الاصطناعي للمتجر (تحسين الصور والوصف مجاناً)</span>
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                اختر أي منتج منشور لتحسين صورته وتوليد الوصف التسويقي والمزايا وجدول الاستخدامات وحفظها مباشرة في المتجر.
              </p>
            </div>
            <div className="text-xs font-mono text-[#C9A227] font-bold shrink-0">
              {filteredCatalog.filter((i) => i.is_published).length} منتج منشور
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setAiVisibleCount(40);
              }}
              placeholder="ابحث في المنتجات المنشورة لتحسينها بالذكاء الاصطناعي..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl py-2.5 pr-10 pl-4 text-xs text-white outline-none"
            />
          </div>

          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {(() => {
              const publishedForAi = filteredCatalog.filter((i) => i.is_published);
              if (publishedForAi.length === 0) {
                return (
                  <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-8 text-center text-xs text-slate-400">
                    لا توجد منتجات منشورة مطابقة حالياً. قم بنشر المنتجات من تبويب "نشر الأصناف" أولاً.
                  </div>
                );
              }
              const visiblePublished = publishedForAi.slice(0, aiVisibleCount);
              return (
                <>
                  {visiblePublished.map((item) => {
                    const hasAi = Boolean(
                      item.ai_description ||
                        item.ai_enhanced_image_url ||
                        (item.ai_features && item.ai_features.length > 0)
                    );
                    const thumb = item.ai_enhanced_image_url || item.image_url;
                    return (
                      <div
                        key={`ai_${item.id}`}
                        className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-12 h-12 rounded-xl bg-[#112240] border border-[#1E3A8A] overflow-hidden shrink-0 flex items-center justify-center">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={item.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-slate-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-white truncate">
                              {item.name}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                              <span>{item.category_name}</span>
                              <span>·</span>
                              <span
                                className={
                                  hasAi ? "text-emerald-400 font-bold" : "text-amber-300"
                                }
                              >
                                {hasAi ? "✓ محسّن بالذكاء الاصطناعي" : "بانتظار التحسين"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setAiStudioProduct(item)}
                          className="px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>تحسين بالذكاء الاصطناعي</span>
                        </button>
                      </div>
                    );
                  })}
                  {publishedForAi.length > aiVisibleCount && (
                    <div className="pt-2 text-center">
                      <button
                        type="button"
                        onClick={() => setAiVisibleCount((prev) => prev + 40)}
                        className="px-4 py-2 rounded-xl bg-[#112240] border border-[#1E3A8A] hover:border-[#C9A227] text-xs font-bold text-[#C9A227]"
                      >
                        عرض المزيد ({publishedForAi.length - visiblePublished.length} متبقي)
                      </button>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* 2. إعدادات المنشأة والتواصل الاجتماعي */}
      {subTab === "SETTINGS" && (
        <form
          onSubmit={handleSaveSettingsForm}
          className="bg-[#0A192F] border border-[#1E3A8A] rounded-2xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                اسم المنشأة في المتجر
              </label>
              <input
                type="text"
                value={storeSettings.company_name}
                onChange={(e) =>
                  setStoreSettings({ ...storeSettings, company_name: e.target.value })
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                العنوان المعتمد
              </label>
              <input
                type="text"
                value={storeSettings.address}
                onChange={(e) => setStoreSettings({ ...storeSettings, address: e.target.value })}
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-300 mb-1">
                وصف النشاط التجاري والزراعي
              </label>
              <input
                type="text"
                value={storeSettings.activity_desc}
                onChange={(e) =>
                  setStoreSettings({ ...storeSettings, activity_desc: e.target.value })
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                أرقام التواصل (مفصولة بفاصلة)
              </label>
              <input
                type="text"
                dir="ltr"
                value={storeSettings.phones.join(", ")}
                onChange={(e) =>
                  setStoreSettings({
                    ...storeSettings,
                    phones: e.target.value
                      .split(",")
                      .map((p) => p.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white font-mono outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                واتساب استقبال الطلبات
              </label>
              <input
                type="text"
                dir="ltr"
                value={storeSettings.whatsapp_number}
                onChange={(e) =>
                  setStoreSettings({ ...storeSettings, whatsapp_number: e.target.value })
                }
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-[#C9A227] font-mono outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رابط فيسبوك</label>
              <input
                type="url"
                dir="ltr"
                value={storeSettings.facebook_url}
                onChange={(e) =>
                  setStoreSettings({ ...storeSettings, facebook_url: e.target.value })
                }
                placeholder="https://facebook.com/..."
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رابط إنستغرام</label>
              <input
                type="url"
                dir="ltr"
                value={storeSettings.instagram_url}
                onChange={(e) =>
                  setStoreSettings({ ...storeSettings, instagram_url: e.target.value })
                }
                placeholder="https://instagram.com/..."
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رابط تيك توك</label>
              <input
                type="url"
                dir="ltr"
                value={storeSettings.tiktok_url}
                onChange={(e) =>
                  setStoreSettings({ ...storeSettings, tiktok_url: e.target.value })
                }
                placeholder="https://tiktok.com/@..."
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">رابط منصة X</label>
              <input
                type="url"
                dir="ltr"
                value={storeSettings.x_url}
                onChange={(e) => setStoreSettings({ ...storeSettings, x_url: e.target.value })}
                placeholder="https://x.com/..."
                className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={storeSettings.is_store_active}
              onChange={(e) =>
                setStoreSettings({ ...storeSettings, is_store_active: e.target.checked })
              }
              className="w-4 h-4 accent-[#C9A227]"
            />
            <span>تفعيل المتجر الإلكتروني لاستقبال طلبات الزوار</span>
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] font-bold text-xs inline-flex items-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingSettings ? "جارٍ الحفظ..." : "حفظ إعدادات المتجر"}</span>
            </button>
          </div>
        </form>
      )}

      {/* 3. الطلبات الواردة */}
      {subTab === "ORDERS" && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-8 text-center text-xs text-slate-400">
              لا توجد طلبات مسجلة من المتجر الإلكتروني حتى الآن.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#C9A227]">
                      {ord.order_number}
                    </span>
                    <span className="text-xs text-slate-400 mx-2">·</span>
                    <span className="text-sm font-bold text-white">{ord.customer_name}</span>
                    <span className="text-xs text-slate-400 mx-2">·</span>
                    <span className="text-xs font-mono text-slate-300" dir="ltr">
                      {ord.customer_phone}
                    </span>
                  </div>

                  <select
                    value={ord.status}
                    onChange={async (e) => {
                      const nextStatus = e.target.value;
                      try {
                        await updateTenantStoreOrderStatus(activeSlug, ord.id, nextStatus);
                        setOrders((prev) =>
                          prev.map((item) =>
                            item.id === ord.id ? { ...item, status: nextStatus } : item
                          )
                        );
                        notify("success", `تم تحديث حالة الطلب ${ord.order_number}.`);
                      } catch (err: any) {
                        notify("error", err?.message || "تعذر تحديث الحالة.");
                      }
                    }}
                    className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1 text-xs text-amber-300 font-bold outline-none"
                  >
                    <option value="pending">قيد الانتظار (pending)</option>
                    <option value="confirmed">مؤكد</option>
                    <option value="completed">مكتمل</option>
                    <option value="cancelled">ملغي</option>
                  </select>
                </div>

                {ord.customer_address && (
                  <div className="text-xs text-slate-400">العنوان: {ord.customer_address}</div>
                )}

                <div className="text-xs text-slate-300 flex items-center justify-between pt-1 border-t border-[#1E3A8A]/60">
                  <span>
                    عدد الأصناف: {Array.isArray(ord.items_json) ? ord.items_json.length : 0}
                  </span>
                  <span className="font-bold text-[#C9A227] tabular-nums">
                    الإجمالي: {Number(ord.total_amount || 0).toLocaleString("en-US")}{" "}
                    {ord.currency || "ر.ي"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {aiStudioProduct && (
        <StoreAIStudioModal
          tenantSlug={activeSlug}
          product={aiStudioProduct}
          onClose={() => setAiStudioProduct(null)}
          onNotify={notify}
          onSaved={(updated) => {
            setCatalogItems((prev) =>
              prev.map((p) => (p.id === updated.id ? updated : p))
            );
          }}
        />
      )}

      {/* نافذة تأكيد طلب نشر المتجر الإلكتروني (10$ / شهر) */}
      {isPublishModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          dir="rtl"
        >
          <div className="w-full max-w-md bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/70 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center">
                  <Rocket className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">طلب نشر المتجر الإلكتروني</h3>
                  <p className="text-[11px] text-slate-400 font-mono">{activeSlug}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPublishModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#0A192F] text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">رسوم الاستضافة والنشر السحابي:</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C9A227]/15 text-[#C9A227] font-black text-sm font-mono">
                  <DollarSign className="w-3.5 h-3.5" />
                  10$ / شهر
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                يتيح لك نشر المتجر الإلكتروني رابطاً عاماً مستقلاً للعملاء، عرض الأصناف والأسعار لحظياً من المخزون، واستقبال الطلبات مباشرة مع إشعارات واتساب بتكلفة شهرية قدرها <strong className="text-[#C9A227]">10 دولار شهرياً</strong>.
              </p>
            </div>

            <form onSubmit={handleConfirmPublishRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  ملاحظات إضافية لإدارة المنصة (اختياري)
                </label>
                <textarea
                  rows={3}
                  value={publishNotes}
                  onChange={(e) => setPublishNotes(e.target.value)}
                  placeholder="مثال: رقم التواصل أو وقت التفعيل المطلوب..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1E3A8A]/70">
                <button
                  type="button"
                  onClick={() => setIsPublishModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submittingPublishRequest}
                  className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {submittingPublishRequest ? "جاري الإرسال..." : "تأكيد وإرسال طلب النشر"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default StoreOrdersManager;
