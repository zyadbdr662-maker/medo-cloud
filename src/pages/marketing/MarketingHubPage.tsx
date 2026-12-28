import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { MarketingHeader } from "../../components/marketing/MarketingHeader";
import { MarketingFooter } from "../../components/marketing/MarketingFooter";
import {
  APP_LIST,
  AppColor,
  AppDefinition,
} from "../../config/appRegistry";

const COLOR_STYLES: Record<AppColor, { borderCls: string; btnCls: string }> = {
  gold: {
    borderCls: "border-amber-500/60 hover:border-amber-400",
    btnCls: "bg-amber-500 hover:bg-amber-400 text-[#0A192F]",
  },
  emerald: {
    borderCls: "border-emerald-500/60 hover:border-emerald-400",
    btnCls: "bg-emerald-600 hover:bg-emerald-500 text-white",
  },
  blue: {
    borderCls: "border-sky-500/60 hover:border-sky-400",
    btnCls: "bg-sky-500 hover:bg-sky-400 text-[#0A192F]",
  },
  crimson: {
    borderCls: "border-rose-500/60 hover:border-rose-400",
    btnCls: "bg-rose-600 hover:bg-rose-500 text-white",
  },
};

const PRODUCT_COPY: Record<
  string,
  { subtitle: string; priceLabel?: string; targetRoute?: string; features: string[] }
> = {
  pharmacy: {
    subtitle: "حل متخصص للصيدليات مع POS والذمم المدينة (AR)",
    priceLabel: "$5 / $29 / $79 / $199 شهرياً",
    targetRoute: "/marketing/pharmacy",
    features: ["نقطة بيع ومخزون دوائي", "المدينون والذمم (AR)", "الربط المحاسبي الآلي", "تطبيق PWA مستقل"],
  },
  pro_trader: {
    subtitle: "تطبيق متكامل وسريع لإدارة المتاجر والتجار",
    targetRoute: "/pro-trader",
    features: ["8 وحدات تجارية متكاملة", "مبيعات ومشتريات ومخزون", "نسخ .BADR + QR", "تطبيق PWA مستقل"],
  },
  qat_farmer: {
    subtitle: "منصة ذكية لإدارة مزارع القات والدورات الزراعية",
    targetRoute: "/qat-farm",
    features: ["دورات القات والمياه والمدخلات", "الديون والرهن والعمال", "قرف = 8 ربط + تقارير", "تطبيق PWA مستقل"],
  },
  civil_defense: {
    subtitle: "منظومة البلاغات الميدانية والطوارئ والمنشآت الحيوية",
    targetRoute: "/marketing/civil-defense",
    features: ["بلاغات طوارئ + GPS فوري", "طابور Offline ومزامنة تلقائية", "دليل المنشآت الحيوية", "تطبيق PWA / APK مستقل"],
  },
};

const PRODUCTS = APP_LIST.filter((app: AppDefinition) => app.key !== "tenant").map(
  (app: AppDefinition) => {
    const copy = PRODUCT_COPY[app.key] || {
      subtitle: app.labelEn,
      features: app.allowedModules.slice(0, 4),
    };
    const style = COLOR_STYLES[app.color] || COLOR_STYLES.gold;
    return {
      id: app.key,
      emoji: app.emoji,
      title: app.labelAr,
      subtitle: copy.subtitle,
      priceLabel:
        copy.priceLabel ||
        (app.price === 0
          ? "مجاني — تطبيق طوارئ مستقل"
          : `$${app.price} / شهر — 14 يوم تجريبي مجاني`),
      borderCls: style.borderCls,
      btnCls: style.btnCls,
      targetRoute: copy.targetRoute || app.marketingPath,
      appRoute: app.route,
      features: copy.features,
    };
  }
);

export const MarketingHubPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden bg-[#0A192F] text-slate-100 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <MarketingHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <div className="text-center space-y-3">
          <p className="text-xs font-black text-[#C9A227]">منظومة منتجات MeDo Cloud SaaS</p>
          <h1 className="text-3xl sm:text-5xl font-black text-white">اختر النظام المناسب لنشاطك</h1>
          <p className="text-slate-400 text-sm sm:text-base max-w-2xl mx-auto">
            خمسة منتجات مستقلة بعزل بيانات تام وتطبيقات PWA قابلة للتثبيت على الهاتف والكمبيوتر.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {PRODUCTS.map((product) => (
            <div
              key={product.id}
              className={`bg-[#112240] rounded-2xl p-6 sm:p-7 border-2 flex flex-col justify-between transition-colors shadow-xl ${product.borderCls}`}
            >
              <div>
                <div className="flex items-start gap-4 mb-4">
                  <div className="w-14 h-14 rounded-2xl bg-[#0A192F] border border-[#1E3A8A] flex items-center justify-center text-3xl shrink-0">
                    <span aria-hidden="true">{product.emoji}</span>
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-white">{product.title}</h2>
                    <p className="text-xs text-slate-300 mt-1">{product.subtitle}</p>
                    <p className="text-xs font-black text-[#C9A227] mt-2 tabular-nums">
                      {product.priceLabel}
                    </p>
                  </div>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6 text-xs text-slate-200">
                  {product.features.map((f) => (
                    <li key={f} className="bg-[#0A192F]/70 border border-[#1E3A8A]/40 rounded-lg px-3 py-2">
                      ✓ {f}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/marketing/signup?suite=${product.id}`)}
                  className={`flex-1 min-h-[44px] px-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer ${product.btnCls}`}
                >
                  <span>ابدأ التجربة</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate(product.targetRoute)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227]/60 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  التفاصيل
                </button>
                <button
                  type="button"
                  onClick={() => navigate(product.appRoute)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227]/60 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  فتح التطبيق
                </button>
              </div>
            </div>
          ))}
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default MarketingHubPage;
