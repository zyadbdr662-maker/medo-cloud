import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Calculator,
  ShoppingBag,
  Truck,
  Package,
  Settings2,
  Building2,
  Settings,
  ArrowLeft,
  Layers,
  ShieldCheck,
  Clock,
  Headphones,
  CheckCircle2,
  MessageSquare,
  BookOpen,
} from "lucide-react";
import { MarketingHeader } from "./MarketingHeader";
import { MarketingFooter } from "./MarketingFooter";
import { WHATSAPP_CONTACT } from "../../config/plans";

interface ProductModuleItem {
  title: string;
  slug: string;
}

interface ProductModuleGroup {
  id: string;
  title: string;
  icon: React.ElementType;
  description: string;
  highlights: string;
  modules: ProductModuleItem[];
}

const PRODUCT_MODULE_GROUPS: ProductModuleGroup[] = [
  {
    id: "finance",
    title: "المالية والمحاسبة",
    icon: Calculator,
    description:
      "بنية محاسبية متوافقة مع معايير IFRS تربط كل حركة تشغيلية بدفتر الأستاذ العام وميزان المراجعة تلقائياً.",
    highlights: "ترحيل آلي للقيود وإغلاق فترات مالية بدقة مؤسسية.",
    modules: [
      { title: "شجرة الحسابات (FI)", slug: "chart-of-accounts" },
      { title: "قيود اليومية العامة", slug: "journal-entries" },
      { title: "دفتر الأستاذ العام (G/L)", slug: "finance-general-ledger" },
      { title: "سندات القبض والصرف", slug: "receipts-payments-vouchers" },
      { title: "التدفقات النقدية (IAS 7)", slug: "cash-flow-ias7" },
      { title: "القوائم المالية والتقارير", slug: "financial-statements" },
    ],
  },
  {
    id: "sales",
    title: "المبيعات والمتجر الإلكتروني",
    icon: ShoppingBag,
    description:
      "منظومة بيع متعددة القنوات تجمع بين نقاط البيع السريعة والمتجر الإلكتروني المتكامل وذمم العملاء والتحويلات.",
    highlights: "مزامنة لحظية للمخزون والأسعار مع دعم الطباعة والعمل دون اتصال.",
    modules: [
      { title: "المتجر الإلكتروني المتكامل", slug: "ecommerce-store" },
      { title: "المبيعات والمرتجعات", slug: "sales-and-returns" },
      { title: "نقاط البيع والكاشير", slug: "pos-cashier" },
      { title: "العملاء والمدينون (AR)", slug: "customers-receivables" },
      { title: "الصرافة والتحويلات", slug: "exchange-transfers" },
    ],
  },
  {
    id: "purchases",
    title: "المشتريات",
    icon: Truck,
    description:
      "ضبط كامل لدورة التوريد من فواتير المشتريات ومرتجعاتها حتى مطابقة أرصدة الموردين والفوترة الإلكترونية.",
    highlights: "ربط مباشر للمصروفات والتوريدات مع حسابات التكلفة.",
    modules: [
      { title: "المشتريات والمرتجعات", slug: "purchases-and-returns" },
      { title: "الموردون والدائنون (AP)", slug: "vendors-payables" },
      { title: "الفوترة الإلكترونية (ZATCA)", slug: "e-invoicing-zatca" },
      { title: "المصروفات والإيرادات", slug: "expenses-and-revenues" },
    ],
  },
  {
    id: "inventory",
    title: "المخزون والأصول",
    icon: Package,
    description:
      "رقابة لحظية على المستودعات وحركة الأصناف والصيدليات مع إدارة الخزائن والأصول الثابتة وإهلاكها.",
    highlights: "تتبع تواريخ الصلاحية والتحويلات المخزنية بدقة.",
    modules: [
      { title: "المخزون والمستودعات", slug: "inventory-warehousing" },
      { title: "جرد وحركة الأصناف", slug: "stock-count-movements" },
      { title: "الخزائن والبنوك", slug: "treasury-and-banks" },
      { title: "الأصول الثابتة والإهلاك (AA)", slug: "fixed-assets-depreciation" },
      { title: "إدارة الصيدليات والباركود", slug: "pharmacy-pos" },
    ],
  },
  {
    id: "operations",
    title: "العمليات المتقدمة",
    icon: Settings2,
    description:
      "أدوات تحليلية وتنظيمية متقدمة لمراكز التكلفة والموارد البشرية ومسيرات الرواتب والتعاون المؤسسي.",
    highlights: "توزيع دقيق للتكاليف التشغيلية والموافقات الإدارية.",
    modules: [
      { title: "مراكز التكلفة (CO)", slug: "cost-centers" },
      { title: "محاسبة التكاليف", slug: "cost-accounting" },
      { title: "الموارد البشرية والرواتب (HR)", slug: "hr-and-payroll" },
      { title: "إدارة الفريق والموظفين", slug: "team-management" },
      { title: "التعاون المؤسسي (ECP)", slug: "enterprise-collaboration" },
    ],
  },
  {
    id: "companies",
    title: "الشركات",
    icon: Building2,
    description:
      "هيكلة مؤسسية لإدارة الفروع المتعددة وحسابات الشركاء وتوزيع الأرباح مع عزل بيانات كامل لكل منشأة.",
    highlights: "تقارير موحدة ومقارنة فورية لربحية كل فرع.",
    modules: [
      { title: "إدارة الفروع المتعددة", slug: "multi-branch-management" },
      { title: "الشراكات وتوزيع الأرباح", slug: "partnership-module" },
      { title: "المنظومة المتكاملة", slug: "integrated-erp-suite" },
      { title: "عزل المنشآت (Multi-Tenant)", slug: "multi-tenant-isolation" },
    ],
  },
  {
    id: "system",
    title: "النظام",
    icon: Settings,
    description:
      "مركز التحكم الذكي بالصلاحيات وتعدد العملات والذكاء الاصطناعي والنسخ الاحتياطي والعمل دون إنترنت.",
    highlights: "حماية AES-256 ومحرك IAS 21 للعملات والصرف.",
    modules: [
      { title: "لوحة التحكم التنفيذية", slug: "executive-dashboard" },
      { title: "المساعد المالي MeDo AI", slug: "medo-ai-assistant" },
      { title: "إدارة العملات والصرف (IAS 21)", slug: "currency-revaluation" },
      { title: "الأمان والصلاحيات (RBAC)", slug: "security-and-rbac" },
      { title: "النسخ الاحتياطي والعمل دون اتصال", slug: "offline-first" },
    ],
  },
];

const PRODUCT_BENEFITS = [
  {
    icon: Layers,
    title: "تكامل 100%",
    desc: "ترابط تلقائي بين الفواتير والمخزون والمتجر الإلكتروني والخزائن ودفتر الأستاذ دون إدخال مكرر.",
  },
  {
    icon: ShieldCheck,
    title: "أمان مالي",
    desc: "عزل كامل لبيانات كل منشأة مع سجل تدقيق ومصفوفة صلاحيات دقيقة.",
  },
  {
    icon: Clock,
    title: "توفير الوقت",
    desc: "ترحيل فوري للقيود وإعداد القوائم المالية وميزان المراجعة في ثوانٍ.",
  },
  {
    icon: Headphones,
    title: "دعم فني",
    desc: "مرافقة متخصصة لتهيئة شجرة الحسابات والفروع وتدريب فريق العمل.",
  },
];

export const ProductPage: React.FC = () => {
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const WHATSAPP_DEMO_URL = `https://wa.me/${WHATSAPP_CONTACT.cleanNumber}?text=${encodeURIComponent(
    "مرحباً، أرغب في حجز عرض تجريبي لاستعراض وحدات نظام MeDo ERP والمتجر الإلكتروني"
  )}`;

  const totalModulesCount = PRODUCT_MODULE_GROUPS.reduce(
    (sum, group) => sum + group.modules.length,
    0
  );

  return (
    <div
      className="h-dvh w-full overflow-y-auto overflow-x-hidden touch-pan-y bg-[#0A192F] text-slate-100 font-sans selection:bg-[#C9A227] selection:text-[#0A192F]"
      dir="rtl"
    >
      <MarketingHeader />

      {/* Hero Section */}
      <section className="py-14 md:py-20 border-b border-[#1E3A8A]/50 bg-[#0A192F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <p className="text-xs font-black text-[#C9A227]">
            منصة MeDo ERP · {totalModulesCount} وحدة متخصصة في 7 مجموعات
          </p>

          <h1
            className="font-black text-white leading-[1.2] max-w-4xl mx-auto"
            style={{
              fontSize: "clamp(2rem, 4vw, 3.35rem)",
              textWrap: "balance",
            }}
          >
            المنظومة المحاسبية والإدارية الأكثر شمولاً
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            اكتشف بنية وحدات MeDo ERP المصممة على معايير SAP Fiori وIFRS لتوحيد المحاسبة والمبيعات والمتجر الإلكتروني والمشتريات والمخزون والفروع في بيئة سحابية واحدة.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <Link
              to="/signup"
              className="w-full sm:w-auto min-h-[44px] px-7 py-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>ابدأ التجربة المجانية</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Link
              to="/solutions"
              className="w-full sm:w-auto min-h-[44px] px-7 py-3 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center transition-colors"
            >
              استعراض الحلول القطاعية
            </Link>
          </div>
        </div>
      </section>

      {/* Featured E-Commerce Unit Section */}
      <section className="py-12 bg-[#071322] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-3xl">
              <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-6 h-6 text-[#C9A227]" />
              </div>
              <div className="space-y-2">
                <p className="text-xs font-black text-[#C9A227]">قناة البيع الرقمية المباشرة</p>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  المتجر الإلكتروني المتكامل
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  أطلق متجرك الإلكتروني الخاص بك بضغطة زر، واربطه بمخزونك ونظامك المحاسبي تلقائياً.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0 w-full lg:w-auto">
              <Link
                to="/articles/ecommerce-store"
                className="min-h-[44px] px-5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>اقرأ الدليل التفصيلي</span>
              </Link>
              <Link
                to="/signup"
                className="min-h-[44px] px-5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>جرّب الوحدة مجاناً</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7 Groups Grid (34 Modules with Deep Guide Links) */}
      <section className="py-16 md:py-20 bg-[#071322] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-black text-[#C9A227] mb-2">الهيكلية المعيارية للنظام</p>
              <h2 className="text-2xl sm:text-3xl font-black text-white">
                7 مجموعات تشغيلية تغطي {totalModulesCount} وحدة مترابطة
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 tabular-nums">
              إجمالي الوحدات الموثقة: {totalModulesCount} وحدة
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {PRODUCT_MODULE_GROUPS.map((group) => {
              const Icon = group.icon;
              const isExpanded = expandedGroupId === group.id;

              return (
                <article
                  key={group.id}
                  className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 rounded-xl p-6 flex flex-col justify-between transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5 text-[#C9A227]" />
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums text-[#C9A227]">
                        {group.modules.length} وحدات
                      </span>
                    </div>

                    <div>
                      <h3 className="text-lg font-black text-white mb-2">{group.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {group.description}
                      </p>
                    </div>

                    <div className="space-y-2 pt-1">
                      {group.modules.map((mod) => (
                        <div
                          key={mod.slug}
                          className="bg-[#0A192F] border border-[#1E3A8A]/40 hover:border-[#C9A227]/40 rounded-lg px-3 py-2 flex items-center justify-between gap-2 transition-colors"
                        >
                          <span className="text-xs font-bold text-slate-200 truncate">
                            {mod.title}
                          </span>
                          <Link
                            to={`/articles/${mod.slug}`}
                            className="text-[11px] font-black text-[#C9A227] hover:text-amber-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 px-2 rounded bg-[#112240] border border-[#C9A227]/30 hover:border-[#C9A227] transition-colors"
                          >
                            <span>اقرأ الدليل التفصيلي</span>
                            <ArrowLeft className="w-3 h-3" />
                          </Link>
                        </div>
                      ))}
                    </div>

                    {isExpanded && (
                      <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-lg p-3.5 space-y-2 text-xs text-slate-300">
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                          <span>{group.highlights}</span>
                        </div>
                        <Link
                          to="/solutions"
                          className="inline-flex items-center gap-1.5 text-[#C9A227] font-bold hover:underline pt-1"
                        >
                          <span>عرض تطبيقات المجموعة في الحلول</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    )}
                  </div>

                  <div className="pt-5 mt-5 border-t border-[#1E3A8A]/40 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroupId((prev) => (prev === group.id ? null : group.id))
                      }
                      aria-expanded={isExpanded}
                      className="min-h-[44px] px-4 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-xs font-bold text-[#C9A227] inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{isExpanded ? "إخفاء التفاصيل" : "اعرف المزيد"}</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>

                    <Link
                      to="/pricing"
                      className="min-h-[44px] px-3 inline-flex items-center text-xs font-bold text-slate-300 hover:text-white transition-colors"
                    >
                      الباقات المتاحة
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Benefits (4 Quick Cards) */}
      <section className="py-16 bg-[#0A192F] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-black text-[#C9A227] mb-2">القيمة التشغيلية</p>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              لماذا تعتمد المنشآت على معمارية MeDo ERP؟
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {PRODUCT_BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <div
                  key={benefit.title}
                  className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-6 space-y-3"
                >
                  <div className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-[#C9A227]" />
                  </div>
                  <h3 className="text-base font-black text-white">{benefit.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {benefit.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-[#071322]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-8 sm:p-12 text-center space-y-5">
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              جاهز للتحول الرقمي؟
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
              احجز جلسة عرض مباشر مع فريقنا الهندسي والمحاسبي لاستعراض الوحدات الـ 34 وتطبيقها على نشاط منشأتك.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <a
                href={WHATSAPP_DEMO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-h-[44px] px-8 py-3.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>احجز عرضاً تجريبياً</span>
              </a>
              <Link
                to="/signup"
                className="w-full sm:w-auto min-h-[44px] px-8 py-3.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>ابدأ التجربة المجانية</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
};

export default ProductPage;
