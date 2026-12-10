import React from "react";

interface TrialExpiredScreenProps {
  tenantName?: string;
  tenantSlug?: string;
}

export const TrialExpiredScreen: React.FC<TrialExpiredScreenProps> = ({
  tenantName,
  tenantSlug,
}) => {
  const whatsappNumber = "967773586047";
  const message = encodeURIComponent(
    "مرحباً، أريد الاشتراك في نظام MeDo ERP لشركة: " + (tenantName || tenantSlug || "")
  );

  return (
    <div dir="rtl" className="min-h-screen bg-gradient-to-br from-slate-900 via-red-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900/80 backdrop-blur-xl border border-red-500/30 rounded-3xl p-8 shadow-2xl text-center">
        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-500/20 border border-red-500/50 flex items-center justify-center">
          <span className="text-5xl">⏰</span>
        </div>

        <h1 className="text-3xl font-black text-white mb-3">انتهت الفترة التجريبية</h1>
        <p className="text-slate-300 mb-6 leading-relaxed">
          {tenantName && (
            <>
              انتهت فترة التجربة المجانية لشركة{" "}
              <span className="font-bold text-white">{tenantName}</span>.
              <br />
            </>
          )}
          للاستمرار في استخدام النظام، يرجى الاشتراك في إحدى الباقات.
        </p>

        <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-5 mb-6">
          <h3 className="text-white font-bold mb-3">💎 باقاتنا المتاحة:</h3>
          <ul className="text-sm text-slate-300 space-y-2 text-right">
            <li>✅ الباقة الأساسية — 1 فرع، 5 مستخدمين</li>
            <li>✅ الباقة الاحترافية — 3 فروع، 20 مستخدماً</li>
            <li>✅ باقة المؤسسات — فروع غير محدودة</li>
          </ul>
        </div>

        <div className="space-y-3">
          <a
            href={"https://wa.me/" + whatsappNumber + "?text=" + message}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full bg-gradient-to-r from-green-600 to-emerald-500 hover:from-green-500 hover:to-emerald-400 text-white font-black py-4 rounded-xl transition shadow-lg shadow-green-500/30"
          >
            📱 اشترك الآن عبر واتساب
          </a>

          <a
            href="mailto:bdr.zyad@yandex.com?subject=Subscription%20Request"
            className="block w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-xl transition"
          >
            📧 راسلنا عبر البريد الإلكتروني
          </a>
        </div>

        <p className="text-xs text-slate-500 mt-6">
          © Bin Ziyad Group & MeDo Tech (BZMT)
        </p>
      </div>
    </div>
  );
};

export default TrialExpiredScreen;
