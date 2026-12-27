import React, { useState, useEffect, useRef } from "react";
import { unlockPageScroll } from "../../utils/scrollUnlock";
import { Link, useLocation } from "react-router-dom";
import {
  ChevronDown,
  Menu,
  X,
  Calculator,
  ShoppingBag,
  Truck,
  Package,
  Building2,
  Settings2,
  Settings,
  BookOpen,
  FileText,
  Layers,
  Briefcase,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { MeDoLogo } from "../MeDoLogo";
import { MarketingAnnouncementBar } from "../MarketingAnnouncementBar";

type MegaMenuKey = "product" | "solutions" | "resources" | null;

interface ProductGroup {
  id: string;
  title: string;
  icon: React.ElementType;
  modules: string[];
}

const PRODUCT_GROUPS_33: ProductGroup[] = [
  {
    id: "finance",
    title: "المالية",
    icon: Calculator,
    modules: [
      "شجرة الحسابات (FI)",
      "قيود اليومية العامة",
      "دفتر الأستاذ العام (G/L)",
      "سندات القبض والصرف",
      "التدفقات النقدية (IAS 7)",
      "القوائم المالية والتقارير",
    ],
  },
  {
    id: "sales",
    title: "المبيعات",
    icon: ShoppingBag,
    modules: [
      "المبيعات والمرتجعات",
      "نقاط البيع والكاشير",
      "العملاء والمدينون (AR)",
      "الصرافة والتحويلات",
    ],
  },
  {
    id: "purchases",
    title: "المشتريات",
    icon: Truck,
    modules: [
      "المشتريات والمرتجعات",
      "الموردون والدائنون (AP)",
      "الفوترة الإلكترونية (ZATCA)",
      "المصروفات والإيرادات",
    ],
  },
  {
    id: "inventory",
    title: "المخزون",
    icon: Package,
    modules: [
      "المخزون والمستودعات",
      "جرد وحركة الأصناف",
      "الخزائن والبنوك",
      "إدارة الصيدليات والباركود",
    ],
  },
  {
    id: "companies",
    title: "الشركات",
    icon: Building2,
    modules: [
      "إدارة الفروع المتعددة",
      "الشراكات وتوزيع الأرباح",
      "التعاون المؤسسي (ECP)",
      "المنظومة المتكاملة",
      "عزل المنشآت (Multi-Tenant)",
    ],
  },
  {
    id: "operations",
    title: "العمليات",
    icon: Settings2,
    modules: [
      "الأصول الثابتة والإهلاك (AA)",
      "مراكز التكلفة (CO)",
      "محاسبة التكاليف",
      "الموارد البشرية والرواتب (HR)",
      "إدارة الفريق والموظفين",
    ],
  },
  {
    id: "system",
    title: "النظام",
    icon: Settings,
    modules: [
      "لوحة التحكم التنفيذية",
      "المساعد المالي MeDo AI",
      "إدارة العملات والصرف",
      "الأمان والصلاحيات (RBAC)",
      "النسخ الاحتياطي والعمل دون اتصال",
    ],
  },
];

const SOLUTIONS_BY_SECTOR = [
  { label: "صيدليات", desc: "تتبع الصلاحيات والتشغيلات ونقاط البيع السريعة", to: "/solutions?sector=pharmacies" },
  { label: "محلات", desc: "كاشير فوري وباركود ومراقبة المخزون اليومي", to: "/solutions?sector=shops" },
  { label: "شركات", desc: "محاسبة متكاملة وربط المبيعات والمشتريات والموارد", to: "/solutions?sector=companies" },
  { label: "مؤسسات", desc: "تعدد الفروع والشراكات والصلاحيات السيادية", to: "/solutions?sector=enterprises" },
];

const SOLUTIONS_BY_USE = [
  { label: "محاسبة", desc: "معايير IFRS، دفتر الأستاذ، وميزان المراجعة", to: "/solutions?use=accounting" },
  { label: "مخزون", desc: "مستودعات متعددة وجرد وتحويلات مخزنية", to: "/solutions?use=inventory" },
  { label: "فروع", desc: "تقارير موحدة ومقارنة أداء كل فرع لحظياً", to: "/solutions?use=branches" },
  { label: "صيدليات", desc: "فوترة دوائية سريعة وتنبيهات النواقص والانتهاء", to: "/solutions?use=pharmacy" },
];

const RESOURCES_LINKS = [
  { label: "المدونة", desc: "مقالات متخصصة في المحاسبة والإدارة السحابية", to: "/blog", icon: BookOpen },
  { label: "الأدلة", desc: "دليل التشغيل المحاسبي المعتمد خطوة بخطوة", to: "/articles/accounting-guide", icon: FileText },
  { label: "التوثيق", desc: "مرجع وحدات النظام وإعداد الفروع والصلاحيات", to: "/articles/system-docs", icon: Layers },
  { label: "قوالب العمل", desc: "نماذج جاهزة لشجرة الحسابات ومراكز التكلفة", to: "/articles/workflow-templates", icon: Briefcase },
];

export const MarketingHeader: React.FC = () => {
  const location = useLocation();
  const [activeMegaMenu, setActiveMegaMenu] = useState<MegaMenuKey>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState<MegaMenuKey>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    const body = document.body;

    try {
      const issues: string[] = [];
      if (getComputedStyle(html).overflowY === "hidden") issues.push("html overflowY:hidden");
      if (getComputedStyle(body).overflowY === "hidden") issues.push("body overflowY:hidden");
      if (getComputedStyle(body).touchAction.includes("none")) issues.push("body touchAction:none");
      document.querySelectorAll("*").forEach((el) => {
        const s = getComputedStyle(el);
        if (s.position === "fixed" && s.inset === "0px" && s.pointerEvents !== "none") {
          const cls = typeof el.className === "string" ? el.className : "";
          issues.push("FIXED_OVERLAY:" + el.tagName + "." + cls.slice(0, 80));
        }
      });
      if (issues.length) console.warn("[MARKETING-SCROLL-ISSUES]", issues);
    } catch {
      // ignore diagnostic errors
    }

    const styleId = "medo-marketing-scroll-override";
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      styleEl.textContent = `
        html:not(:has([aria-modal="true"])),
        body:not(:has([aria-modal="true"])) {
          overflow: auto !important;
          overflow-x: auto !important;
          overflow-y: auto !important;
          height: auto !important;
          touch-action: pan-x pan-y !important;
          overscroll-behavior-y: auto !important;
          position: static !important;
        }
        #root {
          overflow: visible !important;
          height: auto !important;
          min-height: 100vh !important;
          overscroll-behavior-y: auto !important;
        }
      `;
      document.head.appendChild(styleEl);
    }

    html.style.overflow = "auto";
    html.style.overflowX = "auto";
    html.style.overflowY = "auto";
    html.style.height = "auto";
    html.style.touchAction = "pan-x pan-y";
    body.style.overflow = "auto";
    body.style.overflowX = "auto";
    body.style.overflowY = "auto";
    body.style.height = "auto";
    body.style.touchAction = "pan-x pan-y";
    body.style.position = "static";

    return () => {
      const existing = document.getElementById(styleId);
      if (existing) existing.remove();
    };
  }, []);

  useEffect(() => {
    setActiveMegaMenu(null);
    setMobileMenuOpen(false);
    unlockPageScroll();
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      unlockPageScroll();
      return;
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      document.documentElement.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setActiveMegaMenu(null);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveMegaMenu(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const toggleMegaMenu = (key: Exclude<MegaMenuKey, null>) => {
    setActiveMegaMenu((prev) => (prev === key ? null : key));
  };

  const toggleMobileAccordion = (key: Exclude<MegaMenuKey, null>) => {
    setMobileExpanded((prev) => (prev === key ? null : key));
  };

  const isPathActive = (prefix: string) => location.pathname.startsWith(prefix);

  return (
    <div className="sticky top-0 z-50 w-full" dir="rtl">
      <MarketingAnnouncementBar />

      <header
        ref={headerRef}
        className="relative bg-[#0A192F] border-b border-[#1E3A8A]/50 text-slate-100"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-4">
          {/* Right Zone (Brand) */}
          <Link
            to="/"
            className="flex items-center gap-2.5 shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] rounded-lg px-1"
          >
            <MeDoLogo variant="cloud" className="h-10 w-10 rounded-lg bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shrink-0" />
            <span className="text-lg font-black text-white tracking-tight whitespace-nowrap">
              MeDo ERP
            </span>
          </Link>

          {/* Center Zone (Desktop Nav) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2" aria-label="التنقل الرئيسي">
            <button
              type="button"
              onClick={() => toggleMegaMenu("product")}
              aria-expanded={activeMegaMenu === "product"}
              className={`min-h-[44px] px-3 inline-flex items-center gap-1.5 text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeMegaMenu === "product"
                  ? "text-[#C9A227] bg-[#112240]"
                  : "text-slate-200 hover:text-[#C9A227] hover:bg-[#112240]/60"
              }`}
            >
              <span>المنتج</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  activeMegaMenu === "product" ? "rotate-180" : ""
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => toggleMegaMenu("solutions")}
              aria-expanded={activeMegaMenu === "solutions"}
              className={`min-h-[44px] px-3 inline-flex items-center gap-1.5 text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeMegaMenu === "solutions" || isPathActive("/solutions")
                  ? "text-[#C9A227] bg-[#112240]"
                  : "text-slate-200 hover:text-[#C9A227] hover:bg-[#112240]/60"
              }`}
            >
              <span>الحلول</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  activeMegaMenu === "solutions" ? "rotate-180" : ""
                }`}
              />
            </button>

            <Link
              to="/pricing"
              className={`min-h-[44px] px-3 inline-flex items-center text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isPathActive("/pricing")
                  ? "text-[#C9A227] bg-[#112240]"
                  : "text-slate-200 hover:text-[#C9A227] hover:bg-[#112240]/60"
              }`}
            >
              التسعير
            </Link>

            <Link
              to="/customers"
              className={`min-h-[44px] px-3 inline-flex items-center text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isPathActive("/customers")
                  ? "text-[#C9A227] bg-[#112240]"
                  : "text-slate-200 hover:text-[#C9A227] hover:bg-[#112240]/60"
              }`}
            >
              العملاء
            </Link>

            <Link
              to="/compare"
              className={`min-h-[44px] px-3 inline-flex items-center text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isPathActive("/compare")
                  ? "text-[#C9A227] bg-[#112240]"
                  : "text-slate-200 hover:text-[#C9A227] hover:bg-[#112240]/60"
              }`}
            >
              المقارنة
            </Link>

            <button
              type="button"
              onClick={() => toggleMegaMenu("resources")}
              aria-expanded={activeMegaMenu === "resources"}
              className={`min-h-[44px] px-3 inline-flex items-center gap-1.5 text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeMegaMenu === "resources" || isPathActive("/articles") || isPathActive("/blog")
                  ? "text-[#C9A227] bg-[#112240]"
                  : "text-slate-200 hover:text-[#C9A227] hover:bg-[#112240]/60"
              }`}
            >
              <span>الموارد</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-200 ${
                  activeMegaMenu === "resources" ? "rotate-180" : ""
                }`}
              />
            </button>
            <Link
              to="/download"
              className={`min-h-[44px] px-3 inline-flex items-center text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isPathActive("/download")
                  ? "text-[#C9A227] bg-[#112240]"
                  : "text-slate-200 hover:text-[#C9A227] hover:bg-[#112240]/60"
              }`}
            >
              تحميل التطبيق
            </Link>
          </nav>

          {/* Left Zone (CTAs) */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <Link
              to="/login"
              className="min-h-[44px] px-4 inline-flex items-center justify-center rounded-lg border border-[#1E3A8A]/70 bg-[#112240] hover:border-[#C9A227]/60 text-slate-100 hover:text-[#C9A227] text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              تسجيل الدخول
            </Link>
            <Link
              to="/marketing/signup"
              className="min-h-[44px] px-5 inline-flex items-center justify-center rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-sm font-black transition-colors whitespace-nowrap shrink-0 shadow-lg shadow-[#C9A227]/15"
            >
              ابدأ تجربة مجانية
            </Link>
          </div>

          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="فتح القائمة"
            aria-expanded={mobileMenuOpen}
            className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-[#112240] border border-[#1E3A8A]/60 text-slate-200 hover:text-[#C9A227] transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>

        {/* Desktop Mega Menu: Product (33 modules across 7 groups) */}
        {activeMegaMenu === "product" && (
          <div className="hidden lg:block absolute inset-x-0 top-full bg-[#0A192F] border-b border-[#1E3A8A]/60 shadow-2xl">
            <div className="max-w-7xl mx-auto px-6 py-7">
              <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-4 mb-5">
                <div>
                  <h3 className="text-base font-black text-white">
                    منظومة MeDo ERP — 33 وحدة متكاملة في 7 مجموعات تشغيلية
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    بنية معيارية مستوحاة من SAP Fiori تربط المحاسبة والمخزون والفروع والشراكات لحظياً.
                  </p>
                </div>
                <Link
                  to="/product"
                  onClick={() => setActiveMegaMenu(null)}
                  className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-lg bg-[#112240] border border-[#1E3A8A]/60 text-xs font-bold text-[#C9A227] hover:border-[#C9A227]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>عرض جميع وحدات النظام</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {PRODUCT_GROUPS_33.map((group) => {
                  const Icon = group.icon;
                  return (
                    <div
                      key={group.id}
                      className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-[#1E3A8A]/40">
                        <div className="flex items-center gap-2">
                          <Icon className="w-4 h-4 text-[#C9A227] shrink-0" />
                          <span className="text-sm font-black text-white">{group.title}</span>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          {group.modules.length}
                        </span>
                      </div>
                      <ul className="space-y-1.5">
                        {group.modules.map((mod) => (
                          <li key={mod}>
                            <Link
                              to="/product"
                              onClick={() => setActiveMegaMenu(null)}
                              className="block text-xs text-slate-300 hover:text-[#C9A227] transition-colors py-0.5 truncate"
                            >
                              {mod}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Desktop Mega Menu: Solutions */}
        {activeMegaMenu === "solutions" && (
          <div className="hidden lg:block absolute inset-x-0 top-full bg-[#0A192F] border-b border-[#1E3A8A]/60 shadow-2xl">
            <div className="max-w-7xl mx-auto px-6 py-7">
              <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-4 mb-5">
                <div>
                  <h3 className="text-base font-black text-white">
                    حلول MeDo ERP المصممة حسب القطاع وحالة الاستخدام
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    إعدادات جاهزة للصيدليات والمتاجر والشركات والمؤسسات متعددة الفروع.
                  </p>
                </div>
                <Link
                  to="/solutions"
                  onClick={() => setActiveMegaMenu(null)}
                  className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-lg bg-[#112240] border border-[#1E3A8A]/60 text-xs font-bold text-[#C9A227] hover:border-[#C9A227]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>عرض جميع الحلول</span>
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>
              <div className="grid grid-cols-12 gap-6">
                <div className="col-span-5">
                  <h4 className="text-xs font-black text-[#C9A227] mb-3">حسب القطاع</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {SOLUTIONS_BY_SECTOR.map((item) => (
                      <Link
                        key={item.label}
                        to={item.to}
                        onClick={() => setActiveMegaMenu(null)}
                        className="p-3.5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 transition-colors"
                      >
                        <div className="text-sm font-black text-white mb-1">{item.label}</div>
                        <div className="text-xs text-slate-400 leading-relaxed">{item.desc}</div>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="col-span-5">
                  <h4 className="text-xs font-black text-[#C9A227] mb-3">حسب الاستخدام</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {SOLUTIONS_BY_USE.map((item) => (
                      <Link
                        key={item.label}
                        to={item.to}
                        onClick={() => setActiveMegaMenu(null)}
                        className="p-3.5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 transition-colors"
                      >
                        <div className="text-sm font-black text-white mb-1">{item.label}</div>
                        <div className="text-xs text-slate-400 leading-relaxed">{item.desc}</div>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="col-span-2 bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 flex flex-col justify-between">
                  <div>
                    <ShieldCheck className="w-6 h-6 text-[#C9A227] mb-2" />
                    <div className="text-sm font-black text-white mb-1">مقارنة الأنظمة</div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      اكتشف الفارق التشغيلي والمالي بين MeDo ERP والأنظمة التقليدية.
                    </p>
                  </div>
                  <Link
                    to="/compare"
                    onClick={() => setActiveMegaMenu(null)}
                    className="mt-4 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-colors"
                  >
                    <span>قارن الآن</span>
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Desktop Mega Menu: Resources */}
        {activeMegaMenu === "resources" && (
          <div className="hidden lg:block absolute inset-x-0 top-full bg-[#0A192F] border-b border-[#1E3A8A]/60 shadow-2xl">
            <div className="max-w-7xl mx-auto px-6 py-7">
              <div className="grid grid-cols-4 gap-4">
                {RESOURCES_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setActiveMegaMenu(null)}
                      className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50 flex items-center justify-center mb-3">
                        <Icon className="w-4 h-4 text-[#C9A227]" />
                      </div>
                      <div className="text-sm font-black text-white mb-1">{item.label}</div>
                      <div className="text-xs text-slate-400 leading-relaxed">{item.desc}</div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Drawer Sliding from the Right (RTL) */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex justify-start"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة الهاتف"
        >
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="قائمة الهاتف"
            className="relative z-10 w-80 max-w-[88vw] h-full bg-[#0A192F] border-l border-[#1E3A8A]/60 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="p-4 border-b border-[#1E3A8A]/50 bg-[#112240]/60 flex items-center justify-between gap-3 shrink-0">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 min-h-[44px]"
              >
                <MeDoLogo variant="cloud" className="h-9 w-9 rounded-lg bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shrink-0" />
                <span className="text-base font-black text-white">MeDo ERP</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="إغلاق القائمة"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-[#112240] border border-[#1E3A8A]/60 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2">
              {/* Product Collapsible */}
              <div className="rounded-xl bg-[#112240] border border-[#1E3A8A]/50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleMobileAccordion("product")}
                  aria-expanded={mobileExpanded === "product"}
                  className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
                >
                  <span>المنتج (33 وحدة)</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C9A227] transition-transform ${
                      mobileExpanded === "product" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileExpanded === "product" && (
                  <div className="px-3 pb-3 space-y-2 border-t border-[#1E3A8A]/40 pt-2.5">
                    <Link
                      to="/product"
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[44px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black flex items-center justify-between"
                    >
                      <span>عرض جميع وحدات النظام</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                    {PRODUCT_GROUPS_33.map((group) => (
                      <div key={group.id} className="bg-[#0A192F] rounded-lg p-2.5 border border-[#1E3A8A]/40">
                        <div className="text-xs font-black text-[#C9A227] mb-1.5">
                          {group.title} ({group.modules.length})
                        </div>
                        <div className="space-y-1">
                          {group.modules.map((mod) => (
                            <Link
                              key={mod}
                              to="/product"
                              onClick={() => setMobileMenuOpen(false)}
                              className="block text-xs text-slate-300 py-1 hover:text-white"
                            >
                              {mod}
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Solutions Collapsible */}
              <div className="rounded-xl bg-[#112240] border border-[#1E3A8A]/50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleMobileAccordion("solutions")}
                  aria-expanded={mobileExpanded === "solutions"}
                  className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
                >
                  <span>الحلول</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C9A227] transition-transform ${
                      mobileExpanded === "solutions" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileExpanded === "solutions" && (
                  <div className="px-4 pb-3 pt-2 space-y-2 border-t border-[#1E3A8A]/40">
                    <Link
                      to="/solutions"
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[44px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black flex items-center justify-between"
                    >
                      <span>عرض جميع الحلول</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                    <div className="text-[11px] font-black text-[#C9A227]">حسب القطاع</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SOLUTIONS_BY_SECTOR.map((item) => (
                        <Link
                          key={item.label}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className="min-h-[44px] px-2.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/40 text-xs font-bold text-slate-200 flex items-center"
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                    <div className="text-[11px] font-black text-[#C9A227] pt-1">حسب الاستخدام</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SOLUTIONS_BY_USE.map((item) => (
                        <Link
                          key={item.label}
                          to={item.to}
                          onClick={() => setMobileMenuOpen(false)}
                          className="min-h-[44px] px-2.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/40 text-xs font-bold text-slate-200 flex items-center"
                        >
                          {item.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex items-center text-sm font-bold text-slate-100 hover:border-[#C9A227]/60"
              >
                التسعير
              </Link>

              <Link
                to="/customers"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex items-center text-sm font-bold text-slate-100 hover:border-[#C9A227]/60"
              >
                العملاء
              </Link>

              <Link
                to="/compare"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex items-center text-sm font-bold text-slate-100 hover:border-[#C9A227]/60"
              >
                المقارنة
              </Link>

              {/* Resources Collapsible */}
              <div className="rounded-xl bg-[#112240] border border-[#1E3A8A]/50 overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggleMobileAccordion("resources")}
                  aria-expanded={mobileExpanded === "resources"}
                  className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
                >
                  <span>الموارد</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#C9A227] transition-transform ${
                      mobileExpanded === "resources" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {mobileExpanded === "resources" && (
                  <div className="px-3 pb-3 pt-2 space-y-1.5 border-t border-[#1E3A8A]/40">
                    {RESOURCES_LINKS.map((item) => (
                      <Link
                        key={item.label}
                        to={item.to}
                        onClick={() => setMobileMenuOpen(false)}
                        className="min-h-[44px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/40 flex items-center text-xs font-bold text-slate-200"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <Link
                to="/download"
                onClick={() => setMobileMenuOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#112240] border border-[#C9A227]/40 flex items-center text-sm font-bold text-[#C9A227] hover:border-[#C9A227]"
              >
                تحميل التطبيق
              </Link>
            </nav>

            <div className="p-4 border-t border-[#1E3A8A]/50 bg-[#112240]/60 space-y-2.5 shrink-0">
              <Link
                to="/marketing/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[44px] rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm flex items-center justify-center transition-colors"
              >
                ابدأ تجربة مجانية
              </Link>
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full min-h-[44px] rounded-lg bg-[#112240] border border-[#1E3A8A]/70 text-slate-100 font-bold text-sm flex items-center justify-center transition-colors"
              >
                تسجيل الدخول
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

export default MarketingHeader;
