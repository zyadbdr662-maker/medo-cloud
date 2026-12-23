export interface ModuleApp {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  category: string;
  requiredRole: string[];
  icon: string;
  guideSummary: string;
  route: string;
  table: string | null; // الجدول الرئيسي للنسخ الاحتياطي
}

export const MODULE_APPS: ModuleApp[] = [
  // Financial (المالية) - 6 وحدات
  { id: 'gl', slug: 'general-ledger', nameAr: 'دفتر الأستاذ العام', nameEn: 'General Ledger', category: 'المحاسبة', requiredRole: ['admin', 'accountant'], icon: '📘', guideSummary: 'دليل دفتر الأستاذ', route: '/accounting/gl', table: 'journal_lines' },
  { id: 'coa', slug: 'chart-of-accounts', nameAr: 'شجرة الحسابات', nameEn: 'Chart of Accounts', category: 'المحاسبة', requiredRole: ['admin', 'accountant'], icon: '🌳', guideSummary: 'دليل شجرة الحسابات', route: '/accounting/coa', table: 'journal_lines' },
  { id: 'je', slug: 'journal-entries', nameAr: 'قيود اليومية', nameEn: 'Journal Entries', category: 'المحاسبة', requiredRole: ['admin', 'accountant'], icon: '📝', guideSummary: 'دليل القيود', route: '/accounting/journal-entries', table: 'journal_entries' },
  { id: 'ar', slug: 'accounts-receivable', nameAr: 'المدينون', nameEn: 'Accounts Receivable', category: 'المحاسبة', requiredRole: ['admin', 'accountant', 'cashier'], icon: '📥', guideSummary: 'دليل المدينين', route: '/accounting/ar', table: 'customers_ar' },
  { id: 'ap', slug: 'accounts-payable', nameAr: 'الدائنون', nameEn: 'Accounts Payable', category: 'المحاسبة', requiredRole: ['admin', 'accountant'], icon: '📤', guideSummary: 'دليل الدائنين', route: '/accounting/ap', table: 'suppliers' },
  { id: 'fs', slug: 'financial-statements', nameAr: 'القوائم المالية', nameEn: 'Financial Statements', category: 'المحاسبة', requiredRole: ['admin', 'accountant'], icon: '📊', guideSummary: 'دليل القوائم', route: '/accounting/statements', table: null },

  // Sales (المبيعات) - 5 وحدات
  { id: 'pos', slug: 'pos', nameAr: 'نقطة البيع', nameEn: 'Point of Sale', category: 'المبيعات', requiredRole: ['admin', 'cashier'], icon: '🖥️', guideSummary: 'دليل الكاشير', route: '/sales/pos', table: 'invoices' },
  { id: 'sales', slug: 'sales', nameAr: 'فواتير المبيعات', nameEn: 'Sales Invoices', category: 'المبيعات', requiredRole: ['admin', 'cashier'], icon: '🛒', guideSummary: 'دليل المبيعات', route: '/sales/invoices', table: 'invoices' },
  { id: 'sales-returns', slug: 'sales-returns', nameAr: 'مرتجعات المبيعات', nameEn: 'Sales Returns', category: 'المبيعات', requiredRole: ['admin', 'cashier'], icon: '↩️', guideSummary: 'دليل المرتجعات', route: '/sales/returns', table: 'invoices' },
  { id: 'customers', slug: 'customers', nameAr: 'العملاء', nameEn: 'Customers', category: 'المبيعات', requiredRole: ['admin', 'cashier'], icon: '👥', guideSummary: 'دليل العملاء', route: '/sales/customers', table: 'customers' },
  { id: 'ecommerce', slug: 'ecommerce', nameAr: 'المتجر الإلكتروني', nameEn: 'E-Commerce', category: 'المبيعات', requiredRole: ['admin'], icon: '🛍️', guideSummary: 'دليل المتجر', route: '/sales/ecommerce', table: 'store_publish_requests' },

  // Purchases (المشتريات) - 4 وحدات
  { id: 'purchases', slug: 'purchases', nameAr: 'فواتير المشتريات', nameEn: 'Purchases', category: 'المشتريات', requiredRole: ['admin', 'accountant'], icon: '📦', guideSummary: 'دليل المشتريات', route: '/purchases/invoices', table: 'purchase_orders' },
  { id: 'purchase-orders', slug: 'purchase-orders', nameAr: 'أوامر الشراء', nameEn: 'Purchase Orders', category: 'المشتريات', requiredRole: ['admin', 'accountant'], icon: '📋', guideSummary: 'دليل الأوامر', route: '/purchases/orders', table: 'purchase_orders' },
  { id: 'grn', slug: 'goods-receipt', nameAr: 'استلام البضاعة', nameEn: 'Goods Receipt', category: 'المشتريات', requiredRole: ['admin', 'accountant'], icon: '📥', guideSummary: 'دليل الاستلام', route: '/purchases/grn', table: 'goods_receipts' },
  { id: 'suppliers', slug: 'suppliers', nameAr: 'الموردون', nameEn: 'Suppliers', category: 'المشتريات', requiredRole: ['admin', 'accountant'], icon: '🏭', guideSummary: 'دليل الموردين', route: '/purchases/suppliers', table: 'suppliers' },

  // Inventory (المخزون) - 6 وحدات
  { id: 'inventory', slug: 'inventory', nameAr: 'إدارة المخزون', nameEn: 'Inventory', category: 'المخزون', requiredRole: ['admin', 'cashier', 'accountant'], icon: '📦', guideSummary: 'دليل المخزون', route: '/inventory/items', table: 'inventory' },
  { id: 'warehouses', slug: 'warehouses', nameAr: 'المستودعات', nameEn: 'Warehouses', category: 'المخزون', requiredRole: ['admin'], icon: '🏢', guideSummary: 'دليل المستودعات', route: '/inventory/warehouses', table: 'inventory' },
  { id: 'stock-transfer', slug: 'stock-transfer', nameAr: 'تحويلات المخزون', nameEn: 'Stock Transfers', category: 'المخزون', requiredRole: ['admin'], icon: '🔄', guideSummary: 'دليل التحويلات', route: '/inventory/transfer', table: 'stock_transfer_items' },
  { id: 'stock-issue', slug: 'stock-issue', nameAr: 'إذون الصرف', nameEn: 'Stock Issues', category: 'المخزون', requiredRole: ['admin'], icon: '📤', guideSummary: 'دليل الصرف', route: '/inventory/issue', table: 'stock_issue_items' },
  { id: 'stock-adjust', slug: 'stock-adjustment', nameAr: 'تسوية الجرد', nameEn: 'Stock Adjustment', category: 'المخزون', requiredRole: ['admin'], icon: '⚖️', guideSummary: 'دليل التسوية', route: '/inventory/adjust', table: 'inventory' },
  { id: 'fixed-assets', slug: 'fixed-assets', nameAr: 'الأصول الثابتة', nameEn: 'Fixed Assets', category: 'المخزون', requiredRole: ['admin', 'accountant'], icon: '🏗️', guideSummary: 'دليل الأصول', route: '/inventory/assets', table: 'fixed_assets' },

  // HR (الموارد البشرية) - 3 وحدات
  { id: 'employees', slug: 'employees', nameAr: 'الموظفون', nameEn: 'Employees', category: 'الموارد البشرية', requiredRole: ['admin'], icon: '👤', guideSummary: 'دليل الموظفين', route: '/hr/employees', table: 'employees' },
  { id: 'payroll', slug: 'payroll', nameAr: 'الرواتب', nameEn: 'Payroll', category: 'الموارد البشرية', requiredRole: ['admin', 'accountant'], icon: '💰', guideSummary: 'دليل الرواتب', route: '/hr/payroll', table: 'payroll' },
  { id: 'hr-documents', slug: 'hr-documents', nameAr: 'وثائق الموظفين', nameEn: 'HR Documents', category: 'الموارد البشرية', requiredRole: ['admin'], icon: '📁', guideSummary: 'دليل الوثائق', route: '/hr/documents', table: 'hr_documents' },

  // Operations (العمليات) - 4 وحدات
  { id: 'branches', slug: 'branches', nameAr: 'الفروع', nameEn: 'Branches', category: 'العمليات', requiredRole: ['admin'], icon: '🏢', guideSummary: 'دليل الفروع', route: '/operations/branches', table: 'branches' },
  { id: 'cost-centers', slug: 'cost-centers', nameAr: 'مراكز التكلفة', nameEn: 'Cost Centers', category: 'العمليات', requiredRole: ['admin', 'accountant'], icon: '🎯', guideSummary: 'دليل المراكز', route: '/operations/cost-centers', table: null },
  { id: 'projects', slug: 'projects', nameAr: 'المشاريع', nameEn: 'Projects', category: 'العمليات', requiredRole: ['admin'], icon: '📊', guideSummary: 'دليل المشاريع', route: '/operations/projects', table: null },
  { id: 'quality', slug: 'quality', nameAr: 'إدارة الجودة', nameEn: 'Quality Management', category: 'العمليات', requiredRole: ['admin'], icon: '✅', guideSummary: 'دليل الجودة', route: '/operations/quality', table: null },

  // Reports (التقارير) - 3 وحدات
  { id: 'reports', slug: 'reports', nameAr: 'التقارير', nameEn: 'Reports', category: 'التقارير', requiredRole: ['admin', 'accountant'], icon: '📈', guideSummary: 'دليل التقارير', route: '/reports', table: null },
  { id: 'branch-reports', slug: 'branch-reports', nameAr: 'تقارير الفروع', nameEn: 'Branch Reports', category: 'التقارير', requiredRole: ['admin'], icon: '📉', guideSummary: 'دليل تقارير الفروع', route: '/reports/branches', table: null },
  { id: 'custom-reports', slug: 'custom-reports', nameAr: 'تقارير مخصصة', nameEn: 'Custom Reports', category: 'التقارير', requiredRole: ['admin'], icon: '📋', guideSummary: 'دليل التقارير المخصصة', route: '/reports/custom', table: null },

  // Settings (الإعدادات) - 3 وحدات
  { id: 'settings', slug: 'settings', nameAr: 'الإعدادات', nameEn: 'Settings', category: 'الإعدادات', requiredRole: ['admin'], icon: '⚙️', guideSummary: 'دليل الإعدادات', route: '/settings', table: null },
  { id: 'users-roles', slug: 'users-roles', nameAr: 'المستخدمون والأدوار', nameEn: 'Users & Roles', category: 'الإعدادات', requiredRole: ['admin'], icon: '🔐', guideSummary: 'دليل الأدوار', route: '/settings/users', table: 'role_permissions' },
  { id: 'backup', slug: 'backup', nameAr: 'النسخ الاحتياطي', nameEn: 'Backup', category: 'الإعدادات', requiredRole: ['admin'], icon: '💾', guideSummary: 'دليل النسخ', route: '/settings/backup', table: null },
];

export const MODULE_CATEGORIES = [
  'المحاسبة',
  'المبيعات',
  'المشتريات',
  'المخزون',
  'الموارد البشرية',
  'العمليات',
  'التقارير',
  'الإعدادات',
];

export const getModuleBySlug = (slug: string): ModuleApp | undefined => {
  return MODULE_APPS.find((m) => m.slug === slug);
};

export const getModuleIsolationUrl = (
  module: ModuleApp,
  tenantSlug: string,
  branchId: string
): string => {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  const safeTenant = encodeURIComponent((tenantSlug || '').trim().toLowerCase());
  const safeBranch = encodeURIComponent((branchId || '').trim());
  return `${base}${module.route}?module=${encodeURIComponent(module.slug)}&tenant=${safeTenant}&branch=${safeBranch}&app_mode=1`;
};
