import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { unlockPageScroll } from '../../utils/scrollUnlock';
import { AnalyticsTracker } from './AnalyticsTracker';
import { 
  Building2, 
  Mail, 
  MessageCircle, 
  Globe, 
  Phone, 
  Menu, 
  X, 
  ShieldCheck, 
  FileText, 
  Scale, 
  ArrowLeft,
  Rocket,
  Lock,
  Cloud
} from 'lucide-react';
import { SystemFooter } from '../SystemFooter';
import { MeDoLogo } from '../MeDoLogo';

interface MarketingLayoutProps {
  children?: React.ReactNode;
}

export const MarketingLayout: React.FC<MarketingLayoutProps> = ({ children }) => {
  const { lang, toggleLang } = useLanguage();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;

    // المرحلة 1: تشخيص أسباب قفل التمرير
    try {
      const issues: string[] = [];
      if (getComputedStyle(html).overflowY === 'hidden') issues.push('html overflowY:hidden');
      if (getComputedStyle(body).overflowY === 'hidden') issues.push('body overflowY:hidden');
      if (getComputedStyle(body).touchAction.includes('none')) issues.push('body touchAction:none');
      document.querySelectorAll('*').forEach((el) => {
        const s = getComputedStyle(el);
        if (s.position === 'fixed' && s.inset === '0px' && s.pointerEvents !== 'none') {
          const cls = typeof el.className === 'string' ? el.className : '';
          issues.push('FIXED_OVERLAY:' + el.tagName + '.' + cls.slice(0, 80));
        }
      });
      if (issues.length) console.warn('[MARKETING-SCROLL-ISSUES]', issues);
    } catch {
      // ignore diagnostic errors
    }

    // المرحلة 2: فرض تحرير التمرير العمودي والأفقي وتجاوز #root height:100%
    const styleId = 'medo-marketing-scroll-override';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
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

    html.style.overflow = 'auto';
    html.style.overflowX = 'auto';
    html.style.overflowY = 'auto';
    html.style.height = 'auto';
    html.style.touchAction = 'pan-x pan-y';
    body.style.overflow = 'auto';
    body.style.overflowX = 'auto';
    body.style.overflowY = 'auto';
    body.style.height = 'auto';
    body.style.touchAction = 'pan-x pan-y';
    body.style.position = 'static';

    return () => {
      // لا نُقفل التمرير عند التنظيف — نزيل فقط نمط التجاوز الخاص بالتسويق عند المغادرة
      const existing = document.getElementById(styleId);
      if (existing) existing.remove();
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    unlockPageScroll();
  }, [location.pathname, location.search]);

  const navLinks = [
    { to: '/', labelAr: 'الرئيسية', labelEn: 'Home' },
    { to: '/about', labelAr: 'عن المنظومة', labelEn: 'About' },
    { to: '/system', labelAr: 'وحدات النظام', labelEn: 'System Modules' },
    { to: '/pricing', labelAr: 'الباقات والأسعار', labelEn: 'Pricing' },
    { to: '/blog', labelAr: 'المدونة', labelEn: 'Blog' },
    { to: '/contact', labelAr: 'اتصل بنا والدعم', labelEn: 'Contact' },
  ];

  const currentYear = new Date().getFullYear();

  const handleOpenSovereignGateway = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open_sovereign_admin_gateway'));
    }
  };

  const handleOpenSaasPlatform = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('open_saas_platform'));
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0A192F] flex flex-col font-sans selection:bg-[#0A6ED1] selection:text-white text-slate-100" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <AnalyticsTracker />

      {/* Header Navigation */}
      <header className="bg-[#0B192C] text-white relative md:sticky md:top-0 z-30 border-b border-[#1E3A8A]/50 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <MeDoLogo variant="tech" className="h-11 w-auto rounded-xl bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shrink-0 group-hover:scale-105 transition-transform" />
            <div>
              <span className="text-xl font-bold bg-gradient-to-r from-blue-400 via-cyan-300 to-white bg-clip-text text-transparent block">
                ميدو تك للحلول البرمجية
              </span>
              <span className="text-[10px] text-blue-400 font-medium tracking-wide">
                MeDo Tech Software Solutions
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <Link 
                key={link.to} 
                to={link.to} 
                className={`text-sm transition-colors ${
                  location.pathname === link.to ? 'text-blue-400 font-bold' : 'text-slate-300 hover:text-white'
                }`}
              >
                {lang === 'ar' ? link.labelAr : link.labelEn}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleLang}
              className="p-2 rounded-xl bg-[#112240] hover:bg-[#1E3A5F] border border-[#1E3A5F] text-slate-300 hover:text-white text-xs font-bold transition flex items-center gap-1.5"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-xl bg-[#112240] text-slate-300 hover:text-white border border-[#1E3A5F]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-[#0A192F]/95 border-b border-[#1E3A5F] px-4 py-3 space-y-2">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2 text-sm text-slate-200 hover:text-blue-400 font-medium"
              >
                {lang === 'ar' ? link.labelAr : link.labelEn}
              </Link>
            ))}
          </div>
        )}
      </header>

      {/* Main Content Area: Supports route Outlet or passed children */}
      <main className="flex-grow">
        {children ? children : <Outlet />}
      </main>

      <SystemFooter 
        onOpenLegalDocuments={(tab) => {
          window.dispatchEvent(new CustomEvent("open_legal_document", { detail: tab }));
        }}
        onOpenInstantDeploy={() => {
          window.dispatchEvent(new CustomEvent("open_instant_deploy"));
        }}
        onNavigateTab={(tab) => {
          window.dispatchEvent(new CustomEvent("navigate_app_tab", { detail: tab }));
        }}
      />
    </div>
  );
};
