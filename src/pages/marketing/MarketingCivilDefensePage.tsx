import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Check, ShieldAlert } from "lucide-react";
import { MarketingHeader } from "../../components/marketing/MarketingHeader";
import { MarketingFooter } from "../../components/marketing/MarketingFooter";
import { PWAInstallButton } from "../../components/PWAInstallButton";

const FEATURES = [
  "إرسال بلاغات الطوارئ (مسيّرة، حريق، كهرباء، طبي، أخرى) بضغطة واحدة",
  "تحديد الموقع التلقائي عبر GPS أو الإدخال اليدوي للإحداثيات",
  "حفظ تلقائي في طابور محلي (Offline Queue) وإرسال فوري عند عودة الإنترنت",
  "تنبيه صوتي فوري لغرفة العمليات عند وصول أي بلاغ جديد",
  "اعتماد البلاغات أو حلّها أو رفضها مع توثيق وقت ومُعتمد القرار",
  "تصدير سجل البلاغات بصيغة CSV وإدارة المنشآت الحيوية (اتصال + خريطة)",
];

export const MarketingCivilDefensePage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div
      className="min-h-screen w-full overflow-x-hidden bg-[#0A192F] text-slate-100 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <MarketingHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
        <section className="text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
            <ShieldAlert className="w-4 h-4" />
            <span>🛡️ تطبيق PWA / APK مستقل للإنذار المدني والطوارئ</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-white leading-tight">
            نظام الإنذار المدني وغرفة العمليات الميدانية
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            منصة مستقلة ومعزولة تماماً لكل منشأة أو غرفة عمليات لتلقي بلاغات الطوارئ، تنسيق الفرق الميدانية، والوصول الفوري للمنشآت الحيوية حتى عند انقطاع الاتصال.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate("/marketing/signup?suite=civil_defense")}
              className="px-7 py-3 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <span>ابدأ التجربة ($5/شهر — 14 يوم بعد الاعتماد)</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <PWAInstallButton variant="banner" />
          </div>
        </section>

        <section className="bg-[#112240] border-2 border-[#C9A227]/40 rounded-2xl p-6 sm:p-8 space-y-5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C9A227]/20 pb-4">
            <div>
              <h2 className="text-xl font-black text-[#C9A227]">باقة الإنذار المدني (civil_defense_suite)</h2>
              <p className="text-xs text-slate-300 mt-0.5">حساب مستقل + عزل تام + تطبيق هاتف PWA/APK</p>
            </div>
            <div className="text-3xl font-black text-white tabular-nums">
              $5 <span className="text-xs font-normal text-slate-400">/ شهر</span>
            </div>
          </div>

          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-slate-200">
            {FEATURES.map((feat) => (
              <li key={feat} className="flex items-start gap-2 bg-[#0A192F]/80 border border-[#C9A227]/20 rounded-xl p-3">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={() => navigate("/civil-defense")}
              className="px-8 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm cursor-pointer"
            >
              فتح تطبيق الإنذار المدني
            </button>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default MarketingCivilDefensePage;
