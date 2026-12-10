import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Copy,
  Droplets,
  ExternalLink,
  Facebook,
  Instagram,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  ShoppingBag,
  Sprout,
  Table as TableIcon,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import heroShowroomImg from "../../assets/images/binziyad_hero_showroom_1795971419619.jpg";
import catBuildingImg from "../../assets/images/cat_building_materials_1795971420104.jpg";
import catElectricalImg from "../../assets/images/cat_electrical_supplies_1795971420197.jpg";
import catPlumbingImg from "../../assets/images/cat_plumbing_fittings_1795971420781.jpg";
import catAgriImg from "../../assets/images/cat_agricultural_supplies_1795971420951.jpg";
import {
  DEFAULT_STORE_ADDRESS,
  DEFAULT_STORE_COMPANY_NAME,
  DEFAULT_STORE_PHONES,
  DEFAULT_STORE_WHATSAPP,
  STORE_CATEGORIES,
  buildProductShareLinks,
  fetchPublishedStoreProducts,
  getDefaultStoreSettings,
  normalizeStoreTenantSlug,
  resolveStoreSettingsAndExistence,
  resolveUnitPriceForQuantity,
  submitStoreOrder,
  type StoreCartLine,
  type StoreCategoryName,
  type StoreProductItem,
  type StoreSettingsRecord,
} from "../../services/storefrontService";

interface ToastItem {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

const CATEGORY_SHOWCASE: Array<{
  id: Exclude<StoreCategoryName, "الكل">;
  title: string;
  subtitle: string;
  image: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: "مواد البناء",
    title: "مواد البناء",
    subtitle: "الإسمنت والحديد وأدوات الإنشاء المعتمدة",
    image: catBuildingImg,
    icon: Building2,
  },
  {
    id: "الكهرباء",
    title: "الكهرباء",
    subtitle: "الكابلات والقواطع والإنارة الصناعية",
    image: catElectricalImg,
    icon: Zap,
  },
  {
    id: "السباكة",
    title: "السباكة",
    subtitle: "المواسير الحرارية والمحابس والتوصيلات",
    image: catPlumbingImg,
    icon: Droplets,
  },
  {
    id: "المستلزمات الزراعية",
    title: "المستلزمات الزراعية",
    subtitle: "الأسمدة والمبيدات والبيوت المحمية والرشاشات والبذور",
    image: catAgriImg,
    icon: Sprout,
  },
];

function getFallbackImageByCategory(categoryName: string): string {
  switch (categoryName) {
    case "الكهرباء":
      return catElectricalImg;
    case "السباكة":
      return catPlumbingImg;
    case "المستلزمات الزراعية":
      return catAgriImg;
    default:
      return catBuildingImg;
  }
}

export const IsolatedStorefront: React.FC = () => {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const activeSlug = useMemo(() => normalizeStoreTenantSlug(tenantSlug), [tenantSlug]);

  const [settings, setSettings] = useState<StoreSettingsRecord>(() =>
    getDefaultStoreSettings(activeSlug)
  );
  const [products, setProducts] = useState<StoreProductItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string>("");
  const [tenantNotFound, setTenantNotFound] = useState<boolean>(false);
  const requestIdRef = useRef<number>(0);

  const [selectedCategory, setSelectedCategory] = useState<StoreCategoryName>("الكل");
  const [visibleCount, setVisibleCount] = useState<number>(60);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const [cart, setCart] = useState<StoreCartLine[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerAddress, setCustomerAddress] = useState<string>("");
  const [orderNotes, setOrderNotes] = useState<string>("");
  const [submittingOrder, setSubmittingOrder] = useState<boolean>(false);
  const [completedOrder, setCompletedOrder] = useState<{
    orderNumber: string;
    whatsappUrl: string;
    totalAmount: number;
  } | null>(null);

  const [shareProduct, setShareProduct] = useState<StoreProductItem | null>(null);
  const [usageModalProduct, setUsageModalProduct] = useState<StoreProductItem | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: ToastItem["type"], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const loadStoreData = useCallback(async () => {
    const currentReqId = ++requestIdRef.current;
    setIsLoading(true);
    setLoadError("");
    setTenantNotFound(false);

    const rawSlug = (tenantSlug || "").trim();
    if (!rawSlug) {
      setTenantNotFound(true);
      setProducts([]);
      setIsLoading(false);
      return;
    }

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      const fetchPromise = Promise.all([
        resolveStoreSettingsAndExistence(rawSlug),
        fetchPublishedStoreProducts(activeSlug).catch(() => []),
      ]);
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(
          () => reject(new Error("تعذر تحميل المتجر، يرجى المحاولة لاحقاً")),
          15000
        );
      });

      const [resolution, loadedProducts] = await Promise.race([
        fetchPromise,
        timeoutPromise,
      ]);

      if (requestIdRef.current !== currentReqId) return;

      if (!resolution.exists) {
        setTenantNotFound(true);
        setProducts([]);
        return;
      }

      setSettings(resolution.settings);
      setProducts(Array.isArray(loadedProducts) ? loadedProducts : []);
    } catch (err: any) {
      if (requestIdRef.current !== currentReqId) return;
      setLoadError(err?.message || "تعذر تحميل المتجر، يرجى المحاولة لاحقاً");
      setProducts([]);
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
      if (requestIdRef.current === currentReqId) {
        setIsLoading(false);
      }
    }
  }, [activeSlug]);

  useEffect(() => {
    let isCancelled = false;
    const run = async () => {
      if (isCancelled) return;
      await loadStoreData();
    };
    run();
    return () => {
      isCancelled = true;
      requestIdRef.current += 1;
    };
  }, [activeSlug]);

  useEffect(() => {
    setVisibleCount(60);
  }, [selectedCategory, searchQuery]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCat =
        selectedCategory === "الكل" || item.category_name === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category_name.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, line) => sum + line.qty, 0),
    [cart]
  );

  const cartTotal = useMemo(
    () =>
      cart.reduce(
        (sum, line) =>
          sum + line.qty * resolveUnitPriceForQuantity(line.product, line.qty).price,
        0
      ),
    [cart]
  );

  const handleAddToCart = (product: StoreProductItem) => {
    if (product.quantity <= 0) {
      pushToast("error", `الصنف "${product.name}" غير متوفر حالياً في المخزون.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((line) => line.product.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.quantity, existing.qty + 1);
        return prev.map((line) =>
          line.product.id === product.id ? { ...line, qty: nextQty } : line
        );
      }
      return [...prev, { product, qty: 1 }];
    });
    setCompletedOrder(null);
    pushToast("success", `تمت إضافة "${product.name}" إلى السلة.`);
  };

  const handleUpdateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.product.id !== productId) return line;
          const next = line.qty + delta;
          if (next <= 0) return null;
          const clamped = Math.min(Math.max(1, line.product.quantity || next), next);
          return { ...line, qty: clamped };
        })
        .filter(Boolean) as StoreCartLine[]
    );
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      pushToast("error", "يرجى إدخال الاسم ورقم الجوال لإتمام الطلب.");
      return;
    }

    setSubmittingOrder(true);
    try {
      const result = await submitStoreOrder({
        tenantSlug: activeSlug,
        customerName,
        customerPhone,
        customerAddress,
        notes: orderNotes,
        currency: settings.currency_label || "ر.ي",
        cart,
        settings,
      });

      setCompletedOrder(result);
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerAddress("");
      setOrderNotes("");
      pushToast("success", `تم تسجيل طلبك رقم ${result.orderNumber} بنجاح.`);
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر إتمام الطلب. حاول مجدداً.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const currentStoreUrl =
    typeof window !== "undefined"
      ? window.location.href
      : `https://medo-erp-cloud.vercel.app/shop/${activeSlug}`;

  const phonesList =
    settings.phones && settings.phones.length > 0
      ? settings.phones
      : DEFAULT_STORE_PHONES;
  const whatsappClean =
    (settings.whatsapp_number || DEFAULT_STORE_WHATSAPP).replace(/[^\d]/g, "") ||
    DEFAULT_STORE_WHATSAPP;
  const directWhatsappUrl = `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
    `مرحباً ${settings.company_name || DEFAULT_STORE_COMPANY_NAME}، أرغب بالاستفسار عن المنتجات المتوفرة.`
  )}`;

  const socialItems = [
    { label: "فيسبوك", url: settings.facebook_url, short: "Facebook" },
    { label: "إنستغرام", url: settings.instagram_url, short: "Instagram" },
    { label: "تيك توك", url: settings.tiktok_url, short: "TikTok" },
    { label: "منصة X", url: settings.x_url, short: "X" },
  ].filter((s) => Boolean(s.url && s.url.trim()));

  if (tenantNotFound && !isLoading) {
    return (
      <div
        dir="rtl"
        style={{ WebkitOverflowScrolling: "touch" }}
        className="h-dvh w-full overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y bg-[#0A192F] text-slate-100 flex items-center justify-center p-4 sm:p-6 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 sm:p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="text-4xl font-black text-[#C9A227] font-mono">404</div>
          <h1 className="text-xl font-bold text-white">المتجر أو المنشأة غير موجودة</h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            لم يتم العثور على متجر مسجّل بالمعرّف{" "}
            <span className="font-mono text-[#C9A227]" dir="ltr">
              {tenantSlug || activeSlug}
            </span>{" "}
            في قاعدة البيانات. يرجى التحقق من صحة الرابط.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="touch-manipulation px-5 py-2.5 rounded-xl bg-[#C9A227] active:opacity-85 text-[#0A192F] font-bold text-sm transition-colors"
            >
              العودة للصفحة الرئيسية
            </Link>
            <button
              type="button"
              onClick={loadStoreData}
              className="touch-manipulation px-5 py-2.5 rounded-xl bg-[#0A192F] active:opacity-85 border border-[#1E3A8A] text-slate-200 font-semibold text-sm transition-colors inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة الفحص</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!settings.is_store_active && !isLoading) {
    return (
      <div
        dir="rtl"
        style={{ WebkitOverflowScrolling: "touch" }}
        className="h-dvh w-full overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y bg-[#0A192F] text-slate-100 flex items-center justify-center p-4 sm:p-6 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 sm:p-8 max-w-md w-full text-center space-y-4">
          <Building2 className="w-10 h-10 text-[#C9A227] mx-auto" />
          <h1 className="text-xl font-bold text-white">{settings.company_name}</h1>
          <p className="text-sm text-slate-300">
            المتجر الإلكتروني قيد التحديث حالياً. يسعدنا تواصلكم مباشرة عبر أرقامنا أو واتساب.
          </p>
          <a
            href={directWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-manipulation inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-bold text-sm"
          >
            <MessageCircle className="w-4 h-4" />
            <span>تواصل عبر واتساب</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      style={{ WebkitOverflowScrolling: "touch" }}
      className="h-dvh w-full overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y bg-[#0A192F] text-slate-100 font-['Cairo','Tajawal','Noto_Naskh_Arabic',sans-serif]"
    >
      {/* إشعارات Toast */}
      <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] sm:w-auto pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-xl border text-sm font-medium shadow-xl ${
              toast.type === "success"
                ? "bg-[#112240] border-emerald-500/50 text-emerald-200"
                : toast.type === "error"
                ? "bg-[#112240] border-rose-500/50 text-rose-200"
                : "bg-[#112240] border-[#C9A227]/50 text-amber-100"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-[#C9A227] shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
          </div>
        ))}
      </div>

      {/* 1. الشريط العلوي (Three-Zone Top Bar Contract) */}
      <header className="sticky top-0 z-30 bg-[#0A192F] border-b border-[#1E3A8A]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <a
            href="#hero"
            className="touch-manipulation text-sm sm:text-lg font-bold tracking-tight text-white flex-1 md:flex-none min-w-0 truncate"
          >
            {settings.company_name || DEFAULT_STORE_COMPANY_NAME}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
            <a
              href="#categories"
              className="touch-manipulation hover:text-[#C9A227] transition-colors whitespace-nowrap shrink-0"
            >
              الأقسام
            </a>
            <a
              href="#catalog"
              className="touch-manipulation hover:text-[#C9A227] transition-colors whitespace-nowrap shrink-0"
            >
              المنتجات
            </a>
            <a
              href="#about-company"
              className="touch-manipulation hover:text-[#C9A227] transition-colors whitespace-nowrap shrink-0"
            >
              من نحن
            </a>
            <a
              href="#contact-footer"
              className="touch-manipulation hover:text-[#C9A227] transition-colors whitespace-nowrap shrink-0"
            >
              تواصل معنا
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="touch-manipulation px-3.5 sm:px-4 py-2 rounded-xl bg-[#C9A227] active:opacity-85 text-[#0A192F] text-xs sm:text-sm font-bold flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>السلة</span>
            <span className="tabular-nums font-mono">({cartCount})</span>
          </button>
        </div>

        {/* شريط تصنيفات القطاعات العلوي (الكل، مواد البناء، الكهرباء، السباكة، المستلزمات الزراعية) */}
        <div className="border-t border-[#1E3A8A]/60 bg-[#071324]">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex items-center gap-1.5 overflow-x-auto touch-pan-x">
            {STORE_CATEGORIES.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={`top_${cat}`}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    const el = document.getElementById("catalog");
                    el?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className={`touch-manipulation px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? "bg-[#C9A227] text-[#0A192F] font-bold"
                      : "bg-[#112240] text-slate-300 border border-[#1E3A8A]/70 hover:text-white"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="pb-6">
        {loadError && !isLoading && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-[#112240] border border-rose-500/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-rose-200 text-sm">
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
                <span>{loadError || "تعذر تحميل المتجر، يرجى المحاولة لاحقاً"}</span>
              </div>
              <button
                type="button"
                onClick={loadStoreData}
                className="px-4 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0"
              >
                إعادة المحاولة
              </button>
            </div>
          </div>
        )}
        {/* 2. الواجهة الترحيبية (Hero Section) */}
        <section
          id="hero"
          className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            <div className="lg:col-span-6 min-w-0 flex flex-col justify-center space-y-5">
              <div className="text-xs font-semibold text-[#C9A227]">
                {settings.address || DEFAULT_STORE_ADDRESS}
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight [text-wrap:balance]">
                {settings.company_name || DEFAULT_STORE_COMPANY_NAME}
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                {settings.activity_desc}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#catalog"
                  className="touch-manipulation px-5 sm:px-6 py-3 rounded-xl bg-[#C9A227] active:opacity-85 text-[#0A192F] font-bold text-sm transition-colors"
                >
                  تصفح المنتجات المتوفرة
                </a>
                <a
                  href={directWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="touch-manipulation px-5 py-3 rounded-xl bg-[#112240] active:opacity-85 border border-[#1E3A8A] text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#C9A227]" />
                  <span>طلب عبر واتساب</span>
                </a>
              </div>

              {/* شريط تواصل سريع وأرقام معتمدة */}
              <div className="pt-4 border-t border-[#1E3A8A]/70 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
                {phonesList.map((phone, idx) => (
                  <React.Fragment key={phone}>
                    {idx > 0 && <span aria-hidden="true" className="text-slate-600">·</span>}
                    <a
                      href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                      className="touch-manipulation inline-flex items-center gap-1.5 hover:text-[#C9A227] transition-colors tabular-nums"
                      dir="ltr"
                    >
                      <Phone className="w-3.5 h-3.5 text-[#C9A227]" />
                      <span>{phone}</span>
                    </a>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 min-w-0">
              <div className="relative h-56 sm:h-72 lg:h-full lg:min-h-[280px] rounded-2xl overflow-hidden border border-[#1E3A8A] bg-[#112240]">
                {!failedImages["hero"] ? (
                  <img
                    src={heroShowroomImg}
                    alt={settings.company_name || DEFAULT_STORE_COMPANY_NAME}
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, hero: true }))}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#112240] to-[#0A192F] flex flex-col items-center justify-center p-6 text-center">
                    <Building2 className="w-14 h-14 text-[#C9A227] mb-3" />
                    <p className="text-lg font-bold text-white">{settings.company_name}</p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A192F]/85 via-[#0A192F]/20 to-transparent" />
                <div className="pointer-events-none absolute bottom-4 right-4 left-4 flex items-end justify-between gap-4 text-xs text-slate-200">
                  <div>
                    <div className="font-bold text-white text-sm">مخزون حيّ ومحدّث لحظياً</div>
                    <div className="text-slate-300 mt-0.5">توريد مباشر للمشاريع والمحلات والمزارع</div>
                  </div>
                  <div className="text-left tabular-nums font-mono text-[#C9A227] font-bold">
                    {products.length} صنف متاح
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. الأقسام المتخصصة وكتالوج المنتجات الحيّ */}
        <section
          id="categories"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-8 border-t border-[#1E3A8A]/60 space-y-8"
        >
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-white">الأقسام التجارية والزراعية</h2>
            <p className="text-sm text-slate-400">
              اختر القسم لعرض الأصناف المنشورة والكميات المتوفرة في مستودعات المنشأة
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CATEGORY_SHOWCASE.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.id;
              const imgKey = `cat_${cat.id}`;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(active ? "الكل" : cat.id);
                    const catalogEl = document.getElementById("catalog");
                    catalogEl?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className={`touch-manipulation text-right rounded-2xl overflow-hidden border transition-colors active:opacity-90 bg-[#112240] flex flex-col ${
                    active ? "border-[#C9A227]" : "border-[#1E3A8A] hover:border-[#C9A227]/60"
                  }`}
                >
                  <div className="aspect-[4/3] w-full bg-[#0A192F] relative overflow-hidden">
                    {!failedImages[imgKey] ? (
                      <img
                        src={cat.image}
                        alt={cat.title}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#0A192F]">
                        <Icon className="w-10 h-10 text-[#C9A227]" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#112240] via-transparent to-transparent" />
                  </div>
                  <div className="p-4 space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-bold text-white">{cat.title}</h3>
                      <Icon className="w-4 h-4 text-[#C9A227] shrink-0" />
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{cat.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* شريط الفلترة والبحث */}
          <div id="catalog" className="pt-4 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="w-full md:w-auto max-w-full flex items-center gap-1 p-1 bg-[#112240] border border-[#1E3A8A] rounded-xl overflow-x-auto touch-pan-x">
                {STORE_CATEGORIES.map((cat) => {
                  const isActive = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`touch-manipulation px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? "bg-[#C9A227] text-[#0A192F] font-bold"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 w-full md:w-80">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم الصنف أو الرمز..."
                    className="w-full bg-[#112240] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl py-2.5 pr-10 pl-8 text-xs sm:text-sm text-white placeholder-slate-400 outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={loadStoreData}
                  title="تحديث الأصناف"
                  className="p-2.5 rounded-xl bg-[#112240] border border-[#1E3A8A] text-slate-200 hover:border-[#C9A227] transition"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin text-[#C9A227]" : ""}`} />
                </button>
              </div>
            </div>

            {/* شبكة المنتجات */}
            {isLoading ? (
              <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-12 text-center text-slate-400">
                <RefreshCw className="w-8 h-8 mx-auto mb-3 animate-spin text-[#C9A227]" />
                <p className="text-sm">جارٍ تحميل الأصناف والأسعار من المخزون...</p>
              </div>
            ) : loadError ? (
              <div className="bg-[#112240] border border-rose-500/40 rounded-2xl p-10 text-center space-y-3">
                <ShieldAlert className="w-8 h-8 mx-auto text-rose-400" />
                <p className="text-sm text-rose-200">{loadError}</p>
                <button
                  type="button"
                  onClick={loadStoreData}
                  className="px-4 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-bold"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-12 text-center space-y-3">
                <Package className="w-9 h-9 mx-auto text-slate-400" />
                <h3 className="text-base font-bold text-white">
                  {products.length === 0
                    ? "لا توجد أصناف متاحة حالياً"
                    : "لا توجد أصناف منشورة مطابقة لبحثك"}
                </h3>
                <p className="text-xs text-slate-400">
                  يمكنك تغيير القسم المختار أو التواصل معنا مباشرة عبر واتساب لطلب أي صنف.
                </p>
                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("الكل");
                      setSearchQuery("");
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-xs font-semibold text-slate-200"
                  >
                    عرض جميع الأصناف
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {displayedProducts.map((product) => {
                    const inStock = product.quantity > 0;
                    const productImg =
                      product.ai_enhanced_image_url ||
                      product.image_url ||
                      getFallbackImageByCategory(product.category_name);
                    const isImgFailed = failedImages[`prod_${product.id}`];

                    return (
                      <article
                        key={product.id}
                        className="bg-[#112240] border border-[#1E3A8A] rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#C9A227]/60"
                      >
                        <div>
                          <div className="aspect-[4/3] w-full bg-[#0A192F] relative overflow-hidden">
                            {!isImgFailed ? (
                              <img
                                src={productImg}
                                alt={product.name}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedImages((prev) => ({
                                    ...prev,
                                    [`prod_${product.id}`]: true,
                                  }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#112240] to-[#0A192F]">
                                <Package className="w-10 h-10 text-[#C9A227] mb-2" />
                                <span className="text-xs text-slate-300 truncate max-w-full">
                                  {product.name}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="p-5 space-y-2">
                            <div className="flex items-center gap-2 text-xs text-slate-400">
                              <span>{product.category_name}</span>
                              <span aria-hidden="true">·</span>
                              <span>{product.unit}</span>
                              {product.sku && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{product.sku}</span>
                                </>
                              )}
                            </div>

                            <h3 className="text-base font-semibold text-white leading-snug">
                              {product.name}
                            </h3>

                            <div className="flex items-baseline justify-between gap-2 pt-1">
                              <div className="text-base font-bold text-[#C9A227] tabular-nums">
                                {product.effective_price.toLocaleString("en-US")}{" "}
                                <span className="text-xs font-medium text-slate-300">
                                  {settings.currency_label || "ر.ي"}
                                </span>
                              </div>

                              <div
                                className={`text-xs font-medium tabular-nums ${
                                  inStock ? "text-emerald-400" : "text-rose-400"
                                }`}
                              >
                                {inStock
                                  ? `متوفر (${product.quantity} ${product.unit})`
                                  : "نفذ من المخزون"}
                              </div>
                            </div>

                            {product.attributes && Object.keys(product.attributes).length > 0 && (
                              <div className="pt-2 border-t border-[#1E3A8A]/50 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                                {Object.entries(product.attributes)
                                  .slice(0, 4)
                                  .map(([key, val]) => (
                                    <div key={key} className="text-slate-300 truncate">
                                      <span className="text-slate-400">{key}: </span>
                                      <span className="font-medium text-white">{String(val)}</span>
                                    </div>
                                  ))}
                              </div>
                            )}

                            {product.pricing_conditions && product.pricing_conditions.length > 0 && (
                              <div className="pt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-amber-200/90 tabular-nums">
                                {product.pricing_conditions.slice(0, 2).map((cond) => (
                                  <span key={cond.id}>
                                    {cond.condition_type} (≥ {cond.min_quantity}):{" "}
                                    <strong className="text-[#C9A227]">
                                      {cond.price.toLocaleString("en-US")}
                                    </strong>
                                  </span>
                                ))}
                              </div>
                            )}

                            {product.ai_description && (
                              <p className="pt-2 border-t border-[#1E3A8A]/50 text-xs text-slate-300 leading-relaxed">
                                {product.ai_description}
                              </p>
                            )}

                            {product.ai_features && product.ai_features.length > 0 && (
                              <ul className="pt-1.5 space-y-1 text-[11px] text-slate-200 list-disc list-inside marker:text-[#C9A227]">
                                {product.ai_features.map((feat, fIdx) => (
                                  <li key={fIdx}>{feat}</li>
                                ))}
                              </ul>
                            )}

                            {product.ai_usage_table && product.ai_usage_table.length > 0 && (
                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={() => setUsageModalProduct(product)}
                                  className="touch-manipulation w-full py-2 px-3 rounded-xl bg-[#0A192F] hover:border-[#C9A227] border border-[#1E3A8A] text-[#C9A227] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <TableIcon className="w-3.5 h-3.5" />
                                  <span>عرض جدول الاستخدامات</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="px-5 pb-5 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={!inStock}
                            onClick={() => handleAddToCart(product)}
                            className="touch-manipulation flex-1 py-2.5 px-4 rounded-xl bg-[#C9A227] active:opacity-85 disabled:bg-slate-700 disabled:text-slate-400 text-[#0A192F] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors"
                          >
                            <ShoppingBag className="w-4 h-4" />
                            <span>{inStock ? "إضافة للسلة" : "غير متوفر"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setShareProduct(product)}
                            title="مشاركة المنتج"
                            className="touch-manipulation p-2.5 rounded-xl bg-[#0A192F] active:opacity-85 border border-[#1E3A8A] text-slate-200 transition-colors"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                {filteredProducts.length > visibleCount && (
                  <div className="pt-4 flex flex-col items-center gap-2">
                    <p className="text-xs text-slate-400 tabular-nums">
                      يتم عرض {displayedProducts.length} من أصل {filteredProducts.length} صنف
                    </p>
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 60)}
                      className="touch-manipulation px-6 py-3 rounded-xl bg-[#112240] border border-[#C9A227]/60 hover:bg-[#C9A227] hover:text-[#0A192F] text-[#C9A227] text-xs sm:text-sm font-bold transition-colors"
                    >
                      عرض المزيد ({filteredProducts.length - displayedProducts.length} صنف متبقي)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* 4. عن مجموعة بن زياد التجارية والتواصل المباشر */}
        <section
          id="about-company"
          className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#1E3A8A]/60"
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                {settings.company_name || DEFAULT_STORE_COMPANY_NAME}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                نوفر احتياجات المقاولين والتجار والمزارعين من {settings.activity_desc} بأسعار
                منافسة وتجهيز سريع للطلبات المباشرة من مقرنا في{" "}
                <strong className="text-[#C9A227]">
                  {settings.address || DEFAULT_STORE_ADDRESS}
                </strong>
                .
              </p>
              <div className="flex items-center gap-2 text-xs text-slate-300 pt-1">
                <MapPin className="w-4 h-4 text-[#C9A227] shrink-0" />
                <span>{settings.address || DEFAULT_STORE_ADDRESS}</span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                {phonesList.map((phone) => (
                  <a
                    key={phone}
                    href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                    className="px-4 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-100 text-xs sm:text-sm font-semibold flex items-center justify-between transition"
                  >
                    <span>اتصال مباشر</span>
                    <span dir="ltr" className="font-mono text-[#C9A227] tabular-nums">
                      {phone}
                    </span>
                  </a>
                ))}
              </div>

              <a
                href={directWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>مراسلة واتساب المبيعات ({whatsappClean})</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* التذييل الرسمي */}
      <footer
        id="contact-footer"
        className="border-t border-[#1E3A8A] bg-[#071324] py-8 pb-16 px-4 sm:px-6"
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="text-base font-bold text-white">
              {settings.company_name || DEFAULT_STORE_COMPANY_NAME}
            </div>
            <div className="text-xs text-slate-400">
              {settings.address || DEFAULT_STORE_ADDRESS} · هاتف: {phonesList.join(" - ")}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <a
              href={directWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-manipulation hover:text-[#C9A227] transition-colors inline-flex items-center gap-1.5"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span>واتساب الطلبات</span>
            </a>

            {settings.facebook_url && (
              <a
                href={settings.facebook_url}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-manipulation hover:text-[#C9A227] transition-colors inline-flex items-center gap-1"
              >
                <Facebook className="w-3.5 h-3.5" />
                <span>فيسبوك</span>
              </a>
            )}
            {settings.instagram_url && (
              <a
                href={settings.instagram_url}
                target="_blank"
                rel="noopener noreferrer"
                className="touch-manipulation hover:text-[#C9A227] transition-colors inline-flex items-center gap-1"
              >
                <Instagram className="w-3.5 h-3.5" />
                <span>إنستغرام</span>
              </a>
            )}
            {socialItems
              .filter((s) => s.short === "TikTok" || s.short === "X")
              .map((soc) => (
                <a
                  key={soc.short}
                  href={soc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="touch-manipulation hover:text-[#C9A227] transition-colors inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{soc.label}</span>
                </a>
              ))}
          </div>
        </div>
      </footer>

      {/* سلة المشتريات الجانبية (Cart & Checkout Drawer) */}
      {isCartOpen && (
        <div
          onClick={() => setIsCartOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 flex justify-end touch-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#112240] border-r border-[#1E3A8A] w-full max-w-md h-full flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#1E3A8A] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#C9A227]" />
                <h2 className="text-base font-bold text-white">سلة الطلبات</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="p-2 rounded-lg bg-[#0A192F] text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {completedOrder ? (
                <div className="bg-[#0A192F] border border-emerald-500/40 rounded-2xl p-6 text-center space-y-4">
                  <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                  <h3 className="text-lg font-bold text-white">تم تسجيل طلبك بنجاح</h3>
                  <p className="text-xs text-slate-300">
                    رقم الطلب المرجعي:{" "}
                    <strong className="text-[#C9A227] font-mono">
                      {completedOrder.orderNumber}
                    </strong>
                  </p>
                  <p className="text-xs text-slate-400">
                    الإجمالي:{" "}
                    <strong className="text-white tabular-nums">
                      {completedOrder.totalAmount.toLocaleString("en-US")}{" "}
                      {settings.currency_label || "ر.ي"}
                    </strong>
                  </p>
                  <a
                    href={completedOrder.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال تفاصيل الطلب عبر واتساب الآن</span>
                  </a>
                </div>
              ) : cart.length === 0 ? (
                <div className="py-16 text-center space-y-3 text-slate-400">
                  <ShoppingBag className="w-10 h-10 mx-auto text-slate-500" />
                  <p className="text-sm">سلة المشتريات فارغة حالياً.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {cart.map((line) => {
                      const resolved = resolveUnitPriceForQuantity(line.product, line.qty);
                      return (
                        <div
                          key={line.product.id}
                          className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-white truncate">
                              {line.product.name}
                            </div>
                            <div className="text-xs text-[#C9A227] tabular-nums mt-0.5">
                              {resolved.price.toLocaleString("en-US")}{" "}
                              {settings.currency_label || "ر.ي"} / {line.product.unit}
                              {resolved.conditionLabel ? ` · ${resolved.conditionLabel}` : ""}
                            </div>
                          </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(line.product.id, -1)}
                            className="p-1.5 rounded-lg bg-[#112240] border border-[#1E3A8A] text-slate-200 hover:border-[#C9A227]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-bold tabular-nums">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(line.product.id, 1)}
                            className="p-1.5 rounded-lg bg-[#112240] border border-[#1E3A8A] text-slate-200 hover:border-[#C9A227]"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) =>
                                prev.filter((item) => item.product.id !== line.product.id)
                              )
                            }
                            className="p-1.5 rounded-lg bg-[#112240] text-rose-400 hover:bg-rose-500/20"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      );
                    })}
                  </div>

                  <form onSubmit={handleSubmitOrder} className="space-y-3 pt-4 border-t border-[#1E3A8A]">
                    <h3 className="text-sm font-bold text-white">بيانات العميل لإتمام الطلب</h3>

                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="الاسم الكامل *"
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none"
                    />
                    <input
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="رقم الهاتف / الواتساب *"
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none"
                    />
                    <input
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="عنوان التوصيل أو الموقع"
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white outline-none"
                    />
                    <textarea
                      rows={2}
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="ملاحظات إضافية (اختياري)"
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white outline-none resize-none"
                    />

                    <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3.5 flex items-center justify-between">
                      <span className="text-xs text-slate-300">الإجمالي التقديري</span>
                      <span className="text-base font-bold text-[#C9A227] tabular-nums">
                        {cartTotal.toLocaleString("en-US")} {settings.currency_label || "ر.ي"}
                      </span>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingOrder}
                      className="w-full py-3 rounded-xl bg-[#C9A227] hover:bg-[#b5901f] text-[#0A192F] font-bold text-sm transition disabled:opacity-60"
                    >
                      {submittingOrder
                        ? "جارٍ تسجيل الطلب..."
                        : "تأكيد الطلب وإرسال عبر واتساب"}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* نافذة مشاركة المنتج السريعة */}
      {shareProduct && (
        <div
          onClick={() => setShareProduct(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 touch-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-6 max-w-md w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">مشاركة المنتج</h3>
              <button
                type="button"
                onClick={() => setShareProduct(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-sm font-semibold text-[#C9A227]">{shareProduct.name}</div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(() => {
                const links = buildProductShareLinks({
                  product: shareProduct,
                  companyName: settings.company_name || DEFAULT_STORE_COMPANY_NAME,
                  storeUrl: currentStoreUrl,
                  currency: settings.currency_label || "ر.ي",
                });
                return (
                  <>
                    <a
                      href={links.whatsappShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>واتساب</span>
                    </a>
                    <a
                      href={links.telegramShareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-3 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs font-bold flex items-center justify-center gap-2 transition"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>تيليجرام</span>
                    </a>
                  </>
                );
              })()}
            </div>

            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(currentStoreUrl);
                  pushToast("success", "تم نسخ رابط المتجر للمشاركة.");
                } catch {
                  pushToast("error", "تعذر النسخ التلقائي.");
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 hover:border-[#C9A227] transition"
            >
              <Copy className="w-4 h-4 text-[#C9A227]" />
              <span>نسخ رابط المتجر</span>
            </button>
          </div>
        </div>
      )}

      {/* نافذة عرض جدول الاستخدامات والمواصفات */}
      {usageModalProduct && (
        <div
          onClick={() => setUsageModalProduct(null)}
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 touch-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#112240] border border-[#1E3A8A] rounded-2xl p-5 sm:p-6 max-w-lg w-full space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#1E3A8A] pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <TableIcon className="w-5 h-5 text-[#C9A227] shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  جدول الاستخدامات — {usageModalProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setUsageModalProduct(null)}
                className="p-1.5 rounded-lg bg-[#0A192F] text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#1E3A8A]">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227]">
                  <tr>
                    <th className="py-2.5 px-3 font-bold border-b border-[#1E3A8A]">البند</th>
                    <th className="py-2.5 px-3 font-bold border-b border-[#1E3A8A]">التفاصيل والاستخدام</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/60 text-slate-200">
                  {(usageModalProduct.ai_usage_table || []).map((row, rIdx) => (
                    <tr key={rIdx} className="bg-[#112240]">
                      <td className="py-2.5 px-3 font-bold text-white whitespace-nowrap">{row.aspect}</td>
                      <td className="py-2.5 px-3 text-slate-300 leading-relaxed">{row.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setUsageModalProduct(null)}
                className="px-5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-bold"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IsolatedStorefront;
