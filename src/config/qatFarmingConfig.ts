export const QAT_FARMING_CONFIG = {
  packageSlug: 'qat_farming_suite',
  packageNameAr: 'نظام مزارع القات',
  packageNameEn: 'Qat Farming Suite',
  isolatedRoute: '/qat-farm',
  defaultCurrency: 'YER',
  // وحدات القات المحلية
  qatUnits: ['كيس', 'ربطة', 'حزمة', 'قرف', 'كرتون', 'كيلو'],
  qarfToRabt: 8, // القرف = 8 ربط
  currencies: [
    { code: 'YER', nameAr: 'ريال يمني', symbol: 'ر.ي' },
    { code: 'SAR', nameAr: 'ريال سعودي', symbol: 'ر.س' },
    { code: 'USD', nameAr: 'دولار أمريكي', symbol: '$' },
  ],
  cycleTypes: ['قطف', 'خلعة', 'مجنونة', 'قديمة', 'بللوط'],
  grades: ['A', 'B', 'C'],
  waterSources: ['مقطورة', 'بئر', 'أمطار', 'مشروع'],
  inputTypes: ['سماد', 'مبيد', 'مرشة', 'محمية', 'بذور', 'شتلات'],
  creditorTypes: ['محل أغذية', 'محل مبيدات', 'محل أسمدة', 'مقطورة', 'عامل', 'تاجر', 'بنك'],
  debtTypes: ['سلفة', 'آجل', 'رهن', 'دين عمالة'],
  saleChannels: ['محلي', 'تصدير'],
  drawerSections: [
    { id: 'farm-header', title: 'ترويسة المزرعة', items: [] },
    {
      id: 'farm-main',
      title: 'المزرعة',
      items: [
        'لوحة المزرعة',
        'دورات الزراعة',
        'المياه',
        'المدخلات',
        'الديون',
        'العمال والأجور',
        'المبيعات',
      ],
    },
    {
      id: 'farm-community',
      title: 'المجتمع',
      items: ['المسلسلات', 'الأخبار', 'تواصل المزارعين'],
    },
    {
      id: 'farm-tools',
      title: 'الأدوات',
      items: ['النسخ الاحتياطي', 'التقارير', 'الإعدادات'],
    },
  ],
  moreMenuItems: [
    { id: 'backup', labelAr: 'نسخة احتياطية', icon: '💾', action: 'backup' },
    { id: 'reports', labelAr: 'التقارير', icon: '📊', action: 'reports' },
    { id: 'settings', labelAr: 'الإعدادات', icon: '⚙️', action: 'settings' },
    { id: 'change-password', labelAr: 'تغيير كلمة المرور', icon: '🔑', action: 'change_password' },
    { id: 'instructions', labelAr: 'التعليمات', icon: '📖', action: 'instructions' },
    { id: 'logout', labelAr: 'خروج', icon: '🚪', action: 'logout' },
  ],
};

export const getQatFarmingIsolationUrl = (
  tenantSlug: string,
  branchId: string
): string => {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  return `${base}${QAT_FARMING_CONFIG.isolatedRoute}?package=${QAT_FARMING_CONFIG.packageSlug}&tenant=${encodeURIComponent(
    tenantSlug
  )}&branch=${encodeURIComponent(branchId)}&app_mode=1`;
};
