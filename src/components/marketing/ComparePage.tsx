import React from "react";
import { Link } from "react-router-dom";
import {
  Check,
  X,
  Minus,
  Layers,
  Coins,
  Headphones,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { MarketingHeader } from "./MarketingHeader";
import { MarketingFooter } from "./MarketingFooter";

type CellStatus = "yes" | "no" | "partial";

interface ComparisonRow {
  feature: string;
  medo: { status: CellStatus; note: string };
  legacy: { status: CellStatus; note: string };
  competitorA: { status: CellStatus; note: string };
  competitorB: { status: CellStatus; note: string };
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "السحابة والوصول من أي جهاز",
    medo: { status: "yes", note: "سحابي + Offline PWA" },
    legacy: { status: "no", note: "خادم محلي فقط" },
    competitorA: { status: "yes", note: "سحابي (يتطلب إنترنت دائم)" },
    competitorB: { status: "partial", note: "نسخة ويب محدودة" },
  },
  {
    feature: "دعم الفروع والمستودعات",
    medo: { status: "yes", note: "تقارير موحدة لحظياً" },
    legacy: { status: "no", note: "قواعد منفصلة لكل فرع" },
    competitorA: { status: "partial", note: "رسوم إضافية لكل فرع" },
    competitorB: { status: "partial", note: "مزامنة متأخرة" },
  },
  {
    feature: "الطباعة الحرارية وA4",
    medo: { status: "yes", note: "قوالب فورية بهوية المنشأة" },
    legacy: { status: "partial", note: "إعداد معقد للطابعات" },
    competitorA: { status: "partial", note: "قوالب محدودة" },
    competitorB: { status: "yes", note: "مدعوم" },
  },
  {
    feature: "الوحدات المتكاملة (33 وحدة)",
    medo: { status: "yes", note: "محاسبة، مخزون، صيدلية، HR، AI" },
    legacy: { status: "no", note: "وحدات منفصلة ومتفرقة" },
    competitorA: { status: "partial", note: "شراء كل وحدة بشكل مستقل" },
    competitorB: { status: "no", note: "محاسبة أساسية فقط" },
  },
  {
    feature: "التكلفة وشفافية التسعير",
    medo: { status: "yes", note: "تبدأ من $5/شهر دون رسوم تأسيس" },
    legacy: { status: "no", note: "تراخيص وخوادم باهظة" },
    competitorA: { status: "no", note: "اشتراكات مرتفعة بالدولار" },
    competitorB: { status: "partial", note: "تكاليف ترقية إضافية" },
  },
  {
    feature: "الأمان وعزل البيانات",
    medo: { status: "yes", note: "عزل Multi-Tenant + AES-256" },
    legacy: { status: "no", note: "معرض لأعطال الأجهزة المحلية" },
    competitorA: { status: "yes", note: "تشفير قياسي" },
    competitorB: { status: "partial", note: "نسخ احتياطي يدوي" },
  },
  {
    feature: "الدعم الفني والتدريب",
    medo: { status: "yes", note: "دعم عربي مباشر وتهيئة فورية" },
    legacy: { status: "partial", note: "زيارات مدفوعة الأجر" },
    competitorA: { status: "no", note: "تذاكر بريدية متأخرة" },
    competitorB: { status: "partial", note: "دعم بساعات محددة" },
  },
  {
    feature: "تحديثات مجانية مستمرة",
    medo: { status: "yes", note: "تحديثات فورية مجانية" },
    legacy: { status: "no", note: "رسوم سنوية لكل إصدار جديد" },
    competitorA: { status: "yes", note: "مشمولة" },
    competitorB: { status: "no", note: "ترقية مدفوعة" },
  },
];

const STRENGTHS = [
  {
    icon: Layers,
    title: "التكامل الشامل",
    desc: "33 وحدة محاسبية وإدارية وتشغيلية متصلة بقاعدة بيانات موحدة، دون الحاجة لدمج برامج متفرقة أو إعادة إدخال الفواتير.",
  },
  {
    icon: Coins,
    title: "السعر العادل والمرن",
    desc: "خطط واضحة تبدأ من $5 شهرياً للمتاجر مع تجربة مجانية 14 يوماً ودون تكاليف خوادم أو رسوم صيانة مفاجئة.",
  },
  {
    icon: Headphones,
    title: "الدعم المتخصص",
    desc: "فريق تقني ومحاسبي يرافق منشأتك في إعداد شجرة الحسابات والفروع ومعالجة فوارق الصرف والعمل دون إنترنت.",
  },
];

const renderStatusIcon = (status: CellStatus) => {
  if (status === "yes") {
    return <Check className="w-5 h-5 text-emerald-400 shrink-0" aria-label="مدعوم" />;
  }
  if (status === "no") {
    return <X className="w-5 h-5 text-rose-400 shrink-0" aria-label="غير مدعوم" />;
  }
  return <Minus className="w-5 h-5 text-slate-400 shrink-0" aria-label="جزئي" />;
};

export const ComparePage: React.FC = () => {
  return (
    <div
      className="min-h-screen w-full relative bg-[#0A192F] text-slate-100 font-sans selection:bg-[#C9A227] selection:text-[#0A192F]"
      dir="rtl"
    >
      <MarketingHeader />

      {/* Hero Section */}
      <section className="py-14 md:py-20 border-b border-[#1E3A8A]/50 bg-[#0A192F]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <p className="text-xs font-black text-[#C9A227]">
            مقارنة موضوعية للأنظمة المحاسبية والإدارية
          </p>
          <h1
            className="font-black text-white leading-[1.2] max-w-3xl mx-auto"
            style={{
              fontSize: "clamp(2rem, 4vw, 3.35rem)",
              textWrap: "balance",
            }}
          >
            لماذا MeDo ERP؟ قارن بنفسك
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            اكتشف الفوارق الجوهرية بين معمارية MeDo ERP السحابية والأنظمة التقليدية والبدائل المنافسة من حيث التكامل والتكلفة والأمان.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <Link
              to="/marketing/signup"
              className="w-full sm:w-auto min-h-[44px] px-7 py-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>ابدأ التجربة المجانية</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <Link
              to="/pricing"
              className="w-full sm:w-auto min-h-[44px] px-7 py-3 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center transition-colors"
            >
              عرض خطط الأسعار
            </Link>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="py-16 md:py-20 bg-[#071322] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-[#1E3A8A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-white">
                  جدول المقارنة التفصيلي
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-1">
                  مقارنة شاملة عبر أهم 8 معايير تشغيلية ومالية للمنشآت.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>مدعوم بالكامل</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Minus className="w-4 h-4 text-slate-400" />
                  <span>جزئي</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <X className="w-4 h-4 text-rose-400" />
                  <span>غير مدعوم</span>
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto overscroll-x-contain touch-pan-x">
              <table className="w-full text-right text-xs sm:text-sm border-collapse min-w-[760px]">
                <thead>
                  <tr className="bg-[#C9A227]/15 border-b border-[#C9A227]/40 text-[#C9A227]">
                    <th className="p-4 font-black">الميزة</th>
                    <th className="p-4 font-black bg-[#C9A227]/20 text-white">MeDo ERP</th>
                    <th className="p-4 font-black text-slate-300">أنظمة تقليدية</th>
                    <th className="p-4 font-black text-slate-300">منافس أ</th>
                    <th className="p-4 font-black text-slate-300">منافس ب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/40">
                  {COMPARISON_ROWS.map((row) => (
                    <tr
                      key={row.feature}
                      className="hover:bg-[#1E3A8A]/20 transition-colors"
                    >
                      <td className="p-4 font-bold text-white">{row.feature}</td>

                      <td className="p-4 bg-[#C9A227]/5 border-x border-[#C9A227]/20">
                        <div className="flex items-center gap-2">
                          {renderStatusIcon(row.medo.status)}
                          <span className="font-bold text-slate-100">{row.medo.note}</span>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {renderStatusIcon(row.legacy.status)}
                          <span className="text-slate-400">{row.legacy.note}</span>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {renderStatusIcon(row.competitorA.status)}
                          <span className="text-slate-300">{row.competitorA.note}</span>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {renderStatusIcon(row.competitorB.status)}
                          <span className="text-slate-300">{row.competitorB.note}</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Why We Are Better (3 Strengths) */}
      <section className="py-16 bg-[#0A192F] border-b border-[#1E3A8A]/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-black text-[#C9A227] mb-2">المزايا التنافسية</p>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              لماذا نحن الأفضل لمنشأتك؟
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STRENGTHS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 space-y-3"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-[#C9A227]" />
                  </div>
                  <h3 className="text-lg font-black text-white">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {item.desc}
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
            <div className="inline-flex items-center gap-2 text-xs font-black text-[#C9A227]">
              <ShieldCheck className="w-4 h-4" />
              <span>جاهز للتشغيل خلال دقائق</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              جرب الفرق بنفسك
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
              اختبر سرعة نقاط البيع ودقة المحاسبة وتقارير الفروع مجاناً لمدة 14 يوماً قبل اتخاذ قرارك النهائي.
            </p>
            <div className="pt-2">
              <Link
                to="/marketing/signup"
                className="min-h-[44px] px-8 py-3.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>ابدأ الآن</span>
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

export default ComparePage;
