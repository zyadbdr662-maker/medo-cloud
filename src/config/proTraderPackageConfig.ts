export interface ProTraderConfig {
  packageSlug: string;
  packageNameAr: string;
  packageNameEn: string;
  isolatedRoute: string;
  defaultCurrency: string;
  defaultUnits: string[];
  currencies: { code: string; nameAr: string; symbol: string }[];
  drawerSections: { id: string; title: string; items: string[] }[];
  moreMenuItems: { id: string; labelAr: string; icon: string; action: string }[];
}

export const PRO_TRADER_CONFIG: ProTraderConfig = {
  packageSlug: 'pro_trader_suite',
  packageNameAr: 'نظام التاجر المحترف',
  packageNameEn: 'Pro Trader Suite',
  isolatedRoute: '/pro-trader',
  defaultCurrency: 'YER',
  defaultUnits: [
    'حبة',
    'قطعة',
    'طقم',
    'بدلة',
    'علبة',
    'باكت',
    'شدة',
    'درزن',
    'كيس',
    'كرتون',
    'كيلو',
    'قرطاس',
  ],
  currencies: [
    { code: 'YER', nameAr: 'ريال يمني', symbol: 'ر.ي' },
    { code: 'SAR', nameAr: 'ريال سعودي', symbol: 'ر.س' },
    { code: 'USD', nameAr: 'دولار أمريكي', symbol: '$' },
  ],
  drawerSections: [
    { id: 'shop-header', title: 'ترويسة المحل', items: [] },
    { id: 'guide', title: 'دليل الاستخدام', items: ['دليل_الاستخدام'] },
    { id: 'connection-mode', title: 'وضع الاتصال', items: ['أونلاين', 'أوفلاين'] },
    {
      id: 'main-modules',
      title: 'الوحدات الرئيسية',
      items: [
        'المشتريات',
        'المبيعات',
        'العملاء',
        'الموردون',
        'الصندوق',
        'الإيرادات والمصروفات والصافي',
      ],
    },
    {
      id: 'system-setup',
      title: 'تهيئة النظام',
      items: ['شرح مختصر', 'إضافة صنف', 'إضافة عميل', 'إضافة مورد'],
    },
    { id: 'balance-sheet', title: 'الميزانية العمومية', items: ['الميزانية_العمومية'] },
    { id: 'backup', title: 'عمل نسخة احتياطية', items: ['نسخة_احتياطية'] },
  ],
  moreMenuItems: [
    {
      id: 'restore',
      labelAr: 'استرجاع النسخة الاحتياطية',
      icon: '📥',
      action: 'restore_backup',
    },
    {
      id: 'tax-discount',
      labelAr: 'تثبيت القيمة الضريبية والخصم',
      icon: '💰',
      action: 'set_tax_discount',
    },
    {
      id: 'year-end-close',
      labelAr: 'الإغلاق السنوي',
      icon: '📅',
      action: 'year_end_close',
    },
    {
      id: 'change-password',
      labelAr: 'تغيير كلمة المرور',
      icon: '🔑',
      action: 'change_password',
    },
    {
      id: 'hide-login',
      labelAr: 'إخفاء شاشة الدخول',
      icon: '👁️',
      action: 'hide_login',
    },
    {
      id: 'hide-income',
      labelAr: 'إخفاء قائمة الدخل',
      icon: '📊',
      action: 'hide_income_statement',
    },
    {
      id: 'instructions',
      labelAr: 'التعليمات',
      icon: '📖',
      action: 'show_instructions',
    },
    {
      id: 'logout',
      labelAr: 'خروج',
      icon: '🚪',
      action: 'logout',
    },
  ],
};

export const getProTraderIsolationUrl = (
  tenantSlug: string,
  branchId: string
): string => {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  const safeTenant = encodeURIComponent((tenantSlug || '').trim().toLowerCase());
  const safeBranch = encodeURIComponent((branchId || '').trim());
  return `${base}${PRO_TRADER_CONFIG.isolatedRoute}?package=${encodeURIComponent(PRO_TRADER_CONFIG.packageSlug)}&tenant=${safeTenant}&branch=${safeBranch}&app_mode=1`;
};
