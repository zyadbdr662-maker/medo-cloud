import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { 
  BarChart3, 
  ShoppingCart, 
  Package, 
  Users, 
  Building2, 
  BrainCircuit, 
  CheckCircle2, 
  X, 
  Sparkles,
  ArrowLeft
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface SystemUnit {
  id: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  icon: React.ReactNode;
  featuresAr: string[];
  featuresEn: string[];
  compliance: string;
}

export const SystemPage: React.FC = () => {
  const { lang } = useLanguage();
  const [selectedUnit, setSelectedUnit] = useState<SystemUnit | null>(null);

  useEffect(() => {
    if (!selectedUnit || typeof document === 'undefined') return;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedUnit(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
      document.body.style.touchAction = '';
      document.documentElement.style.overflow = '';
    };
  }, [selectedUnit]);

  const units: SystemUnit[] = [
    {
      id: 'finance',
      slug: 'finance-accounting',
      titleAr: 'المحاسبة والمالية (مستوى بنكي)',
      titleEn: 'Bank-Grade Accounting & Finance',
      descAr: 'شجرة حسابات قياسية متعددة المستويات، قيود يومية آلية، مراكز تكلفة، وتقارير مالية وفق IFRS.',
      descEn: 'Multi-level standard chart of accounts, automated journal entries, cost centers, and IFRS reports.',
      icon: <BarChart3 className="w-8 h-8 text-[#0A6ED1]" />,
      featuresAr: ['دليل حسابات مرن حتى 7 مستويات', 'قيود الإقفال والتسويات الختامية', 'ميزان مراجعة وقوائم دخل لحظية'],
      featuresEn: ['Flexible chart of accounts up to 7 tiers', 'Automated closing & fiscal adjustments', 'Real-time balance sheet and P&L'],
      compliance: 'IFRS / GAAP Certified'
    },
    {
      id: 'sales-pos',
      slug: 'sales-pos',
      titleAr: 'المبيعات ونقاط البيع السحابية',
      titleEn: 'Cloud Sales & POS Management',
      descAr: 'فواتير ضريبية فورية، عروض أسعار، وإدارة شاشات الكاشير السريعة مع دعم العمل بدون إنترنت.',
      descEn: 'Instant tax invoices, quotations, and cashier POS with seamless offline sync support.',
      icon: <ShoppingCart className="w-8 h-8 text-[#0A6ED1]" />,
      featuresAr: ['فوترة إلكترونية متوافقة مع ZATCA المرحلة 2', 'إدارة مرتجعات المبيعات وسندات الخصم', 'دعم قارئات الباركود وشاشات اللمس'],
      featuresEn: ['ZATCA Phase 2 E-Invoicing compliant', 'Sales returns and credit notes handling', 'Barcode reader & touch POS optimized'],
      compliance: 'ZATCA Phase 2'
    },
    {
      id: 'inventory',
      slug: 'inventory-purchasing',
      titleAr: 'المشتريات والمخازن اللحظية',
      titleEn: 'Purchasing & Real-time Inventory',
      descAr: 'تتبع المخزون متعدد الفروع، أوامر الشراء، جرد دوري، وتنبيهات إعادة الطلب الذكية.',
      descEn: 'Multi-branch warehouse tracking, purchase orders, cycle audits, and smart reorder alerts.',
      icon: <Package className="w-8 h-8 text-[#0A6ED1]" />,
      featuresAr: ['تقييم المخزون بطريقة الوارد أولاً يصرف أولاً (FIFO)', 'تحويلات مخزنية بين الفروع مع اعتمادات رقمية', 'تنبيهات تاريخ الصلاحية ونقص الكميات'],
      featuresEn: ['FIFO / Weighted Average inventory valuation', 'Inter-branch stock transfers with digital approvals', 'Batch & expiry tracking alerts'],
      compliance: 'WMS Standard'
    },
    {
      id: 'hr',
      slug: 'hr-payroll',
      titleAr: 'الموارد البشرية والرواتب',
      titleEn: 'Human Resources & Payroll',
      descAr: 'مسيرات رواتب مؤتمتة، إدارة الحضور والانصراف، البدلات والخصومات، وملفات الموظفين.',
      descEn: 'Automated wage calculation, attendance tracking, allowances, deductions, and employee files.',
      icon: <Users className="w-8 h-8 text-[#0A6ED1]" />,
      featuresAr: ['حساب الراتب الصافي وفق تشريعات العمل', 'إدارة الإجازات والغياب والتأخير', 'سندات صرف المستحقات ومكافأة نهاية الخدمة'],
      featuresEn: ['Net salary computation per labor law', 'Leaves, absences, and shifts tracking', 'End of service benefits settlement'],
      compliance: 'Labor Law Compliant'
    },
    {
      id: 'assets',
      slug: 'fixed-assets',
      titleAr: 'إدارة الأصول الثابتة',
      titleEn: 'Fixed Assets Management',
      descAr: 'حساب الإهلاك التلقائي (القسط الثابت/المتناقص)، سجل الأصول، ومتابعة الصيانة الدورية.',
      descEn: 'Automated depreciation (straight-line/declining), asset register, and maintenance logs.',
      icon: <Building2 className="w-8 h-8 text-[#0A6ED1]" />,
      featuresAr: ['قيود إهلاك شهرية وسنوية تلقائية', 'تتبع موقع الأصل والمستلم المسؤول', 'معالجة استبعاد وبيع الأصول الثابتة'],
      featuresEn: ['Automated monthly depreciation postings', 'Custodian and location tagging', 'Asset disposal and sale handling'],
      compliance: 'IAS 16 Standard'
    },
    {
      id: 'ai-analytics',
      slug: 'ai-analytics',
      titleAr: 'التحليل الذكي (Gemini AI)',
      titleEn: 'Smart Analytics & AI Assistant',
      descAr: 'تنبؤ بالمبيعات المستقبلية، كشف الانحرافات المالية والقيود الشاذة بمحرك الذكاء الاصطناعي.',
      descEn: 'Predictive sales forecasting, anomaly detection, and AI financial insights.',
      icon: <BrainCircuit className="w-8 h-8 text-[#0A6ED1]" />,
      featuresAr: ['توليد قيود ذكية بالنص العربي الطبيعي', 'رصد العمليات المشبوهة والاحتيال المالي', 'لوحات مؤشرات أداء KPI تفاعلية'],
      featuresEn: ['Smart journal generation via natural Arabic prompt', 'Financial fraud and anomaly detection', 'Interactive executive KPI dashboards'],
      compliance: 'Next-Gen AI'
    }
  ];

  return (
    <div className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="text-center max-w-3xl mx-auto mb-14">
        <span className="text-xs font-bold text-[#60A5FA] bg-[#0A6ED1]/10 border border-[#0A6ED1]/30 px-3 py-1 rounded-full uppercase tracking-wider inline-block mb-3">
          {lang === 'ar' ? 'هندسة الأنظمة السحابية' : 'Cloud Architecture'}
        </span>
        <h1 className="text-3xl sm:text-4xl font-black text-white mb-4">
          {lang === 'ar' ? 'وحدات منظومة SAP/MeDO ERP الأساسية' : 'Core Modules of SAP/MeDO ERP'}
        </h1>
        <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
          {lang === 'ar'
            ? 'بنية تحتية محاسبية وإدارية شاملة ومترابطة لحظياً، تمكنك من قيادة منشأتك وفق أعلى المعايير المصرفية العالمية.'
            : 'Comprehensive, interconnected business infrastructure enabling bank-grade enterprise governance.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {units.map((unit) => (
          <div
            key={unit.id}
            className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 flex flex-col justify-between hover:border-[#0A6ED1] transition-all duration-300 shadow-xl group"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-14 h-14 rounded-xl bg-[#0A192F] border border-[#1E3A5F] flex items-center justify-center group-hover:scale-105 transition-transform shadow-inner">
                  {unit.icon}
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-950/80 text-blue-300 border border-blue-500/30">
                  {unit.compliance}
                </span>
              </div>
              <h3 className="text-lg font-bold text-white mb-2 group-hover:text-[#60A5FA] transition-colors">
                {lang === 'ar' ? unit.titleAr : unit.titleEn}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                {lang === 'ar' ? unit.descAr : unit.descEn}
              </p>
              
              <ul className="space-y-1.5 mb-6 text-xs text-slate-400">
                {(lang === 'ar' ? unit.featuresAr : unit.featuresEn).map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#1E3A5F] flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedUnit(unit)}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0A6ED1] to-[#0854A0] hover:brightness-110 text-white font-bold text-sm transition-all shadow-lg active:scale-95 cursor-pointer border border-blue-400/30"
              >
                <span>{lang === 'ar' ? 'استكشف الوحدة' : 'Explore Module'}</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-0 rotate-180" />
              </button>
              <Link
                to="/erp"
                className="px-3 py-2.5 rounded-xl bg-[#0A192F] hover:bg-blue-900/40 text-[#60A5FA] border border-[#1E3A5F] text-xs font-bold transition-all text-center"
                title="فتح في النظام"
              >
                تشغيل
              </Link>
            </div>
          </div>
        ))}
      </div>

      {selectedUnit && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedUnit(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 animate-fadeIn overflow-y-auto overscroll-contain"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto overscroll-contain bg-[#112240] border border-[#0A6ED1] rounded-2xl p-6 text-right shadow-2xl relative">
            <button
              type="button"
              onClick={() => setSelectedUnit(null)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-[#0A192F] text-slate-400 hover:text-white border border-[#1E3A5F] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#0A6ED1] flex items-center justify-center">
                {selectedUnit.icon}
              </div>
              <div>
                <h3 className="text-xl font-black text-white">
                  {lang === 'ar' ? selectedUnit.titleAr : selectedUnit.titleEn}
                </h3>
                <span className="text-xs text-emerald-400 font-bold">{selectedUnit.compliance}</span>
              </div>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed mb-6">
              {lang === 'ar' ? selectedUnit.descAr : selectedUnit.descEn}
            </p>

            <div className="space-y-3 mb-6 bg-[#0A192F] p-4 rounded-xl border border-[#1E3A5F]">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#60A5FA]" />
                <span>{lang === 'ar' ? 'المزايا التشغيلية المعتمدة:' : 'Operational Features:'}</span>
              </h4>
              <ul className="space-y-2 text-xs text-slate-300">
                {(lang === 'ar' ? selectedUnit.featuresAr : selectedUnit.featuresEn).map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1E3A5F]">
              <button
                type="button"
                onClick={() => setSelectedUnit(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                إغلاق
              </button>
              <Link
                to="/erp"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0A6ED1] to-[#0854A0] hover:brightness-110 text-white font-bold text-xs transition-all shadow-lg flex items-center gap-2"
              >
                <span>الانتقال للوحة التحكم والتشغيل</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-0 rotate-180" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};