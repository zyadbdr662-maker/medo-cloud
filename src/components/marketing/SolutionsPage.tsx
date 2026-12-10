import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Pill,
  ShoppingBag,
  Building2,
  Landmark,
  Calculator,
  Package,
  TrendingUp,
  Users,
  CheckCircle2,
  ArrowLeft,
  MessageSquare,
} from "lucide-react";
import { MarketingHeader } from "./MarketingHeader";
import { MarketingFooter } from "./MarketingFooter";
import { WHATSAPP_CONTACT } from "../../config/plans";

interface SolutionCardItem {
  key: string;
  icon: React.ElementType;
  title: string;
  description: string;
  points: [string, string, string];
}

const INDUSTRY_SOLUTIONS: SolutionCardItem[] = [
  {
    key: "pharmacies",
    icon: Pill,
    title: "الصيدليات",
    description:
      "إدارة متكاملة للمخزون الدوائي ونقاط البيع السريعة مع رقابة دقيقة على الأصناف والتشغيلات.",
    points: [
      "إدارة المخزون الدوائي والبدائل",
      "تتبع تواريخ الصلاحية والتشغيلات",
      "الفوترة الإلكترونية ونقاط البيع بالباركود",
    ],
  },
  {
    key: "shops",
    icon: ShoppingBag,
    title: "المحلات التجارية",
    description:
      "تشغيل يومي سريع للمتاجر ونقاط التجزئة مع متابعة الأرباح والمرتجعات والصناديق لحظياً.",
    points: [
      "كاشير فوري يدعم الباركود والطباعة الحرارية",
      "إدارة المرتجعات والخصومات وذمم العملاء",
      "عمل متواصل دون إنترنت مع مزامنة تلقائية",
    ],
  },
  {
    key: "companies",
    icon: Building2,
    title: "الشركات",
    description:
      "دورة محاسبية ومستندية موحدة تربط المبيعات والمشتريات والمستودعات بالتقارير المالية.",
    points: [
      "شجرة حسابات IFRS ودفتر أستاذ عام آلي",
      "إدارة الموردين والعملاء وسندات القبض والصرف",
      "معالجة فوارق العملات المتعددة وفق IAS 21",
    ],
  },
  {
    key: "enterprises",
    icon: Landmark,
    title: "المؤسسات الكبرى",
    description:
      "بنية سيادية لتعدد الفروع والشراكات ومراكز التكلفة مع عزل تام وحوكمة دقيقة للصلاحيات.",
    points: [
      "تقارير مالية مجمعة ومقارنة لكل الفروع",
      "إدارة الشركاء ورؤوس الأموال وتوزيع الأرباح",
      "مصفوفة صلاحيات متقدمة RBAC وسجلات تدقيق",
    ],
  },
];

const USE_CASE_SOLUTIONS: SolutionCardItem[] = [
  {
    key: "accounting",
    icon: Calculator,
    title: "إدارة المحاسبة",
    description:
      "أتمتة كاملة للقيود المحاسبية وميزان المراجعة والقوائم المالية دون أخطاء الترحيل اليدوي.",
    points: [
      "إنشاء القيود تلقائياً من كل فاتورة وسند",
      "قائمة الدخل والميزانية العمومية والتدفقات النقدية",
      "إعادة تقييم العملات الأجنبية بدقة محاسبية",
    ],
  },
  {
    key: "branches",
    icon: Package,
    title: "إدارة المخزون والفروع",
    description:
      "رؤية موحدة لأرصدة المستودعات والتحويلات المخزنية وحركة الأصناف عبر جميع المواقع.",
    points: [
      "التحويلات المخزنية وتقارير الجرد الدوري",
      "تنبيهات نواقص المخزون والحد الأدنى للطلب",
      "لوحة مقارنة مبيعات وسيولة كل فرع لحظياً",
    ],
  },
  {
    key: "sales-purchases",
    icon: TrendingUp,
    title: "إدارة المبيعات والمشتريات",
    description:
      "دورة تجارية سلسة من عروض الأسعار وأوامر الشراء حتى الفوترة والتحصيل وسداد الموردين.",
    points: [
      "فواتير بيع وشراء ومرتجعات متعددة العملات",
      "كشوف حساب العملاء والموردين وأعمار الديون",
      "ربط مباشر بالخزائن والبنوك وسندات الصرف",
    ],
  },
  {
    key: "hr",
    icon: Users,
    title: "إدارة الموارد البشرية",
    description:
      "تنظيم ملفات الفريق ومسيرات الرواتب والحوافز والخصومات مع ترحيل تكاليفها محاسبياً.",
    points: [
      "إدارة سجلات الموظفين والعقود والأقسام",
      "حساب مسيرات الرواتب والاستقطاعات آلياً",
      "توزيع صلاحيات الدخول حسب الدور الوظيفي",
    ],
  },
];

const TRUSTED_CUSTOMERS = [
  "مجموعة النهج الأخير",
  "سلسلة صيدليات الشفاء",
  "متاجر المدار الحديثة",
  "مؤسسة الريادة الطبية",
  "شركة البناء المتحد",
  "أسواق الأفق التجارية",
];

export const SolutionsPage: React.FC = () => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const selectedFilter = (params.get("sector") || params.get("use") || "").toLowerCase();

  const WHATSAPP_CONSULT_URL = `https://wa.me/${WHATSAPP_CONTACT.cleanNumber}?text=${encodeURIComponent(
    "مرحباً، أرغب في استشارة لاختيار الحل الأنسب لمنشأتنا في نظام MeDo ERP"
  )}`;

  const isHighlighted = (cardKey: string) => {
    if (!selectedFilter) return false;
    if (selectedFilter === "inventory" && cardKey === "branches") return true;
    if (selectedFilter === "pharmacy" && cardKey === "pharmacies") return true;
    return selectedFilter === cardKey;
  };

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
            حلول MeDo ERP القطاعية والتشغيلية
          </p>

          <h1
            className="font-black text-white leading-[1.2] max-w-4xl mx-auto"
            style={{
              fontSize: "clamp(2rem, 4vw, 3.35rem)",
              textWrap: "balance",
            }}
          >
            حلول مصممة خصيصاً لنجاحك
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            مهما كان حجم نشاطك أو تخصصه، تمنحك منظومة MeDo ERP الإعدادات المحاسبية والتشغيلية المناسبة للصيدليات والمتاجر والشركات والمؤسسات متعددة الفروع.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <Link
              to="/signup"
              className="w-full sm:w-auto min-h-[44px] px-7 py-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>ابدأ تجربة مجانية</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Link
              to="/product"
              className="w-full sm:w-auto min-h-[44px] px-7 py-3 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center transition-colors"
            >
              استعراض جميع الوحدات (33)
            </Link>
          </div>
        </div>
      </section>

      {/* By Industry Section */}
      <section className="py-16 md:py-20 bg-[#071322] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-black text-[#C9A227] mb-2">حلول متخصصة لكل نشاط</p>
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">
              حسب القطاع
            </h2>
            <p className="text-sm text-slate-400">
              بيئات عمل مهيأة مسبقاً بضوابط الفوترة والمخزون والصلاحيات المناسبة لطبيعة قطاعك.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {INDUSTRY_SOLUTIONS.map((item) => {
              const Icon = item.icon;
              const active = isHighlighted(item.key);

              return (
                <article
                  key={item.key}
                  className={`bg-[#112240] rounded-xl p-6 flex flex-col justify-between transition-colors ${
                    active
                      ? "border-2 border-[#C9A227] shadow-lg shadow-[#C9A227]/10"
                      : "border border-[#1E3A8A]/50 hover:border-[#C9A227]/60"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[#C9A227]" />
                    </div>

                    <div>
                      <h3 className="text-lg font-black text-white mb-2">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <ul className="space-y-2.5 pt-2 border-t border-[#1E3A8A]/40">
                      {item.points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-5 border-t border-[#1E3A8A]/40">
                    <Link
                      to="/signup"
                      className="w-full min-h-[44px] rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-xs font-bold text-[#C9A227] inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>ابدأ بهذا الحل</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* By Use Case Section */}
      <section className="py-16 md:py-20 bg-[#0A192F] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-black text-[#C9A227] mb-2">حالات الاستخدام اليومية</p>
            <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">
              حسب الاستخدام
            </h2>
            <p className="text-sm text-slate-400">
              فعّل المسارات التي يحتاجها فريقك المالي والتشغيلي ووسّعها في أي وقت دون تغيير النظام.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {USE_CASE_SOLUTIONS.map((item) => {
              const Icon = item.icon;
              const active = isHighlighted(item.key);

              return (
                <article
                  key={item.key}
                  className={`bg-[#112240] rounded-xl p-6 flex flex-col justify-between transition-colors ${
                    active
                      ? "border-2 border-[#C9A227] shadow-lg shadow-[#C9A227]/10"
                      : "border border-[#1E3A8A]/50 hover:border-[#C9A227]/60"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-[#C9A227]" />
                    </div>

                    <div>
                      <h3 className="text-lg font-black text-white mb-2">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <ul className="space-y-2.5 pt-2 border-t border-[#1E3A8A]/40">
                      {item.points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-5 mt-5 border-t border-[#1E3A8A]/40">
                    <Link
                      to="/product"
                      className="w-full min-h-[44px] rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-xs font-bold text-slate-200 hover:text-[#C9A227] inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <span>استعراض الوحدات المرتبطة</span>
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Social Proof Section */}
      <section className="py-14 bg-[#071322] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-8">
          <div>
            <p className="text-xs font-black text-[#C9A227] mb-2">ثقة قطاع الأعمال</p>
            <h2 className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              موثوق به من قبل 48 منشأة
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {TRUSTED_CUSTOMERS.map((name) => (
              <div
                key={name}
                className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-4 py-5 flex items-center justify-center text-center"
              >
                <span className="text-xs sm:text-sm font-black text-slate-200">{name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 bg-[#0A192F]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-8 sm:p-12 text-center space-y-5">
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              لم تجد حلك؟ تواصل معنا
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
              يساعدك مستشارونا في تهيئة خطة تشغيلية مخصصة تناسب طبيعة نشاطك وعدد فروعك ومتطلبات الربط المحاسبي.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <Link
                to="/contact"
                className="w-full sm:w-auto min-h-[44px] px-8 py-3.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>تواصل معنا</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <a
                href={WHATSAPP_CONSULT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto min-h-[44px] px-8 py-3.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquare className="w-4 h-4 text-[#C9A227]" />
                <span>استشارة عبر واتساب</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
};

export default SolutionsPage;
