import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Lock } from "lucide-react";
import { MeDoLogo } from "../MeDoLogo";
import { WHATSAPP_CONTACT } from "../../config/plans";

const FOOTER_COLUMNS = [
  {
    title: "المنتج",
    links: [
      { label: "المحاسبة المالية (IFRS)", to: "/solutions?use=accounting" },
      { label: "إدارة المخزون والمستودعات", to: "/solutions?use=inventory" },
      { label: "نقاط البيع والكاشير", to: "/solutions?sector=shops" },
      { label: "الموارد البشرية والشراكات", to: "/solutions?sector=enterprises" },
      { label: "المساعد المالي MeDo AI", to: "/solutions" },
      { label: "الباقات والأسعار", to: "/pricing" },
    ],
  },
  {
    title: "الحلول",
    links: [
      { label: "حلول الصيدليات", to: "/solutions?sector=pharmacies" },
      { label: "حلول المتاجر والمحلات", to: "/solutions?sector=shops" },
      { label: "حلول الشركات المتوسطة", to: "/solutions?sector=companies" },
      { label: "حلول المؤسسات والفروع", to: "/solutions?sector=enterprises" },
      { label: "محاسبة الفروع الموحدة", to: "/solutions?use=branches" },
      { label: "مقارنة MeDo ERP", to: "/compare" },
    ],
  },
  {
    title: "الموارد",
    links: [
      { label: "المدونة المحاسبية", to: "/blog" },
      { label: "دليل التشغيل المحاسبي", to: "/articles/accounting-guide" },
      { label: "توثيق منظومة النظام", to: "/articles/system-docs" },
      { label: "قوالب مراكز التكلفة", to: "/articles/workflow-templates" },
      { label: "قصص نجاح العملاء", to: "/customers" },
      { label: "الأسئلة الشائعة", to: "/#faq" },
    ],
  },
  {
    title: "الشركة",
    links: [
      { label: "عن ميدو تك", to: "/about" },
      { label: "تواصل مع المبيعات", to: "/contact" },
      { label: "تسجيل منشأة جديدة", to: "/marketing/signup" },
      { label: "دخول بوابة المنشآت", to: "/login" },
      { label: "سياسة الخصوصية", to: "/privacy" },
      { label: "الشروط والأحكام", to: "/terms" },
    ],
  },
  {
    title: "التطبيق المحمول",
    links: [
      { label: "📥 تحميل APK", to: "/download" },
      { label: "📱 Google Play (قريباً)", to: "/download#google-play" },
      { label: "🌐 MeDo Cloud", to: "/login" },
    ],
  },
];

export const MarketingFooter: React.FC = () => {
  const currentYear = new Date().getFullYear();

  return (
    <footer
      className="bg-[#0A192F] border-t border-[#1E3A8A]/50 text-slate-300"
      dir="rtl"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        {/* 5 Navigation Columns */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-8 lg:gap-10 pb-12 border-b border-[#1E3A8A]/50">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-black text-[#C9A227] mb-4">
                {col.title}
              </h3>
              <ul className="space-y-1.5">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="min-h-[44px] inline-flex items-center text-xs sm:text-sm text-slate-300 hover:text-[#C9A227] transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom Brand, Socials & Compliance Bar */}
        <div className="pt-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-3.5 max-w-xl">
              <MeDoLogo variant="cloud" className="h-12 w-12 rounded-xl bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shrink-0" />
              <div>
                <div className="text-base font-black text-white">MeDo ERP</div>
                <p className="text-xs text-slate-400 leading-relaxed mt-0.5">
                  منظومة محاسبية ومؤسسية سحابية متكاملة لإدارة الفروع والمخزون ونقاط البيع وتعدد العملات وفق معايير IFRS.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Compliance Badges */}
              <div className="min-h-[44px] px-3.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/50 inline-flex items-center gap-2 text-xs font-bold text-slate-200">
                <ShieldCheck className="w-4 h-4 text-[#C9A227]" />
                <span>ISO 27001</span>
              </div>
              <div className="min-h-[44px] px-3.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/50 inline-flex items-center gap-2 text-xs font-bold text-slate-200">
                <Lock className="w-4 h-4 text-[#C9A227]" />
                <span>SOC 2</span>
              </div>

              {/* Social Links */}
              <a
                href={`https://wa.me/${WHATSAPP_CONTACT.cleanNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="X"
                className="min-h-[44px] px-3.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 inline-flex items-center justify-center text-xs font-bold text-slate-200 hover:text-[#C9A227] transition-colors"
              >
                X
              </a>
              <a
                href={`mailto:${WHATSAPP_CONTACT.email}`}
                aria-label="LinkedIn"
                className="min-h-[44px] px-3.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 inline-flex items-center justify-center text-xs font-bold text-slate-200 hover:text-[#C9A227] transition-colors"
              >
                LinkedIn
              </a>
              <Link
                to="/contact"
                aria-label="GitHub"
                className="min-h-[44px] px-3.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 inline-flex items-center justify-center text-xs font-bold text-slate-200 hover:text-[#C9A227] transition-colors"
              >
                GitHub
              </Link>
            </div>
          </div>

          <div className="pt-6 border-t border-[#1E3A8A]/40 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <div>
              © {currentYear} ميدو تك للحلول البرمجية (MeDo ERP). جميع الحقوق محفوظة.
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to="/privacy"
                className="min-h-[44px] inline-flex items-center hover:text-[#C9A227] transition-colors"
              >
                سياسة الخصوصية
              </Link>
              <Link
                to="/terms"
                className="min-h-[44px] inline-flex items-center hover:text-[#C9A227] transition-colors"
              >
                الشروط والأحكام
              </Link>
              <Link
                to="/disclaimer"
                className="min-h-[44px] inline-flex items-center hover:text-[#C9A227] transition-colors"
              >
                إخلاء المسؤولية
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default MarketingFooter;
