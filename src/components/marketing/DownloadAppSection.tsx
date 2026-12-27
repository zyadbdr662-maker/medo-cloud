import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Smartphone,
  ShieldCheck,
  Globe,
  CheckCircle2,
  Download,
  QrCode,
  Copy,
  Check,
} from "lucide-react";

/**
 * استبدل [PROJECT_ID] بمعرف مشروعك الحقيقي في Supabase
 * أو بالرابط العام المباشر للملف من bucket: app_downloads
 */
export const APK_URL =
  "https://[PROJECT_ID].supabase.co/storage/v1/object/public/app_downloads/MeDo%20Cloud%20Badr.apk";

const INSTALL_STEPS = [
  "امسح QR Code أو اضغط زر التحميل.",
  'اسمح بـ "تثبيت من مصادر غير معروفة" عند الظهور.',
  'افتح الملف المحمّل → اضغط "تثبيت".',
  "افتح التطبيق → سجّل الدخول.",
];

const TRUST_BADGES = [
  "✓ تصميم SAP Fiori",
  "✓ يعمل على Android 7+",
  "✓ موقّع رقمياً",
];

export const DownloadAppSection: React.FC = () => {
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState(false);

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(
    APK_URL
  )}&size=300x300&bgcolor=0A192F&color=C9A227&margin=10`;

  const handleCopyLink = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(APK_URL);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section
      id="download-app"
      dir="rtl"
      className="relative overflow-hidden bg-[#0A192F] py-16 md:py-24 border-b border-[#1E3A8A]/40 text-slate-100"
    >
      {/* Subtle Amber/Gold Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 right-1/4 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.14)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/4 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.14)_0%,transparent_70%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Right Column: Hero Copy, Primary CTA, Steps & Security */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
            <div className="space-y-4">
              <p className="text-xs font-black tracking-wide text-[#C9A227]">
                تطبيق الهاتف الرسمي للأندرويد
              </p>
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight [text-wrap:balance]">
                حمّل تطبيق MeDo Cloud Badr
              </h2>
              <p className="text-lg sm:text-xl font-bold text-slate-200">
                نظام محاسبي متكامل - الآن على هاتفك
              </p>
              <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-2xl">
                يعمل بدون فتح المتصفح - سريع وآمن، مع واجهة مستوحاة من SAP Fiori
                ودعم العمل والمزامنة السحابية الفورية لمتابعة الفواتير والمخزون والفروع.
              </p>

              {/* Unboxed Metadata Trust Markers */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs sm:text-sm font-bold text-slate-300">
                {TRUST_BADGES.map((badge, idx) => (
                  <React.Fragment key={badge}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-[#C9A227]/50">
                        ·
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-[#C9A227] shrink-0" />
                      <span>{badge.replace("✓ ", "")}</span>
                    </span>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <a
                  href={APK_URL}
                  download="MeDo Cloud Badr.apk"
                  className="min-h-[48px] px-7 py-3.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2.5 transition-colors shadow-lg shadow-[#C9A227]/15 whitespace-nowrap shrink-0"
                >
                  <Download className="w-5 h-5 shrink-0" />
                  <span>📥 تحميل التطبيق (APK - 1.5 MB)</span>
                </a>

                <Link
                  to="/login"
                  className="min-h-[48px] px-6 py-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 border border-[#C9A227]/30 hover:border-[#C9A227]/70 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <Globe className="w-4 h-4 text-[#C9A227] shrink-0" />
                  <span>🌐 فتح النسخة السحابية</span>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 tabular-nums">
                <span>الإصدار 1.0.0 | Android 7.0+</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 text-[#C9A227] hover:text-yellow-400 font-bold transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>تم نسخ رابط التحميل</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ رابط APK</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Installation Steps Card */}
            <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Smartphone className="w-5 h-5 text-[#C9A227] shrink-0" />
                <h3 className="text-base font-black text-white">
                  خطوات التثبيت على هاتف Android
                </h3>
              </div>

              <ol className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {INSTALL_STEPS.map((step, idx) => (
                  <li
                    key={step}
                    className="flex items-start gap-3 text-xs sm:text-sm text-slate-200 leading-relaxed"
                  >
                    <span className="font-mono font-black text-[#C9A227] tabular-nums shrink-0 mt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              <div className="pt-3 border-t border-[#C9A227]/20 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                <span>
                  🔒 التطبيق موقّع رقمياً ومرخّص من MeDo Tech. لا تحمّله من مصادر أخرى.
                </span>
              </div>
            </div>
          </div>

          {/* Left Column: QR Code Card */}
          <div className="lg:col-span-5 flex">
            <div
              id="google-play"
              className="w-full bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-7 sm:p-8 flex flex-col items-center justify-center text-center space-y-5"
            >
              <div className="space-y-1.5">
                <span className="text-xs font-black text-[#C9A227]">
                  التنزيل السريع عبر الكاميرا
                </span>
                <h3 className="text-lg font-black text-white">
                  تثبيت فوري على هاتفك
                </h3>
              </div>

              <div className="bg-white p-4 rounded-lg shadow-xl">
                {!qrFailed ? (
                  <img
                    src={qrImageUrl}
                    alt="QR Code - امسح للتحميل"
                    referrerPolicy="no-referrer"
                    onError={() => setQrFailed(true)}
                    className="w-64 h-64 mx-auto block rounded"
                  />
                ) : (
                  <div className="w-64 h-64 mx-auto bg-[#0A192F] rounded flex flex-col items-center justify-center gap-3 p-4 text-center">
                    <QrCode className="w-12 h-12 text-[#C9A227]" />
                    <span className="text-xs font-bold text-slate-200">
                      اضغط زر تحميل التطبيق المباشر للبدء بتنزيل حزمة APK
                    </span>
                  </div>
                )}
              </div>

              <p className="text-sm font-bold text-white">
                📱 امسح الرمز بكاميرا هاتفك
              </p>

              <p className="text-xs text-slate-400 leading-relaxed max-w-xs">
                وجّه كاميرا الهاتف إلى الرمز لفتح رابط تحميل حزمة MeDo Cloud Badr.apk مباشرة دون بحث.
              </p>

              <div className="w-full pt-4 border-t border-[#C9A227]/20 flex items-center justify-between text-xs text-slate-300 tabular-nums">
                <span>الحزمة: com.medocloud.badr</span>
                <span className="text-[#C9A227] font-bold">Google Play (قريباً)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default DownloadAppSection;
