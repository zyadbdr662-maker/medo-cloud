export type AppColor = 'gold' | 'emerald' | 'crimson' | 'blue';

export type AppKey =
  | 'tenant'
  | 'pro_trader'
  | 'qat_farmer'
  | 'pharmacy'
  | 'civil_defense';

export interface AppDefinition {
  key: AppKey;
  suiteType: AppKey;
  planType: string;
  entityType: AppKey;
  route: string;
  sessionPrefix: string;
  labelAr: string;
  labelEn: string;
  emoji: string;
  manifest: string;
  apkPage: string;
  marketingPath: string;
  price: number;
  points: number;
  allowedModules: string[];
  tables: string[];
  color: AppColor;
  shellPath: string;
  pagePath: string;
}

export interface AppSessionKeys {
  tenant: string;
  branch: string;
  auth: string;
  sessionClearedEvent: string;
}

export const APP_REGISTRY: Record<string, AppDefinition> = {
  tenant: {
    key: 'tenant',
    suiteType: 'tenant',
    planType: 'SHOP',
    entityType: 'tenant',
    route: '/',
    sessionPrefix: '',
    labelAr: 'النظام العام',
    labelEn: 'General ERP',
    emoji: '🏢',
    manifest: '/manifest_general.json',
    apkPage: '/apk-build/general.html',
    marketingPath: '/marketing/general',
    price: 5,
    points: 1500,
    allowedModules: [
      'DASHBOARD',
      'SALES',
      'PURCHASES',
      'CUSTOMERS_AR',
      'INVENTORY',
      'CASH_BANK',
      'VOUCHERS',
      'REPORTS',
      'SETTINGS',
    ],
    tables: [
      'invoices',
      'customers_ar',
      'vendors',
      'inventory',
      'journal_entries',
      'journal_lines',
    ],
    color: 'gold',
    shellPath: '',
    pagePath: '',
  },
  pro_trader: {
    key: 'pro_trader',
    suiteType: 'pro_trader',
    planType: 'pro_trader_suite',
    entityType: 'pro_trader',
    route: '/pro-trader',
    sessionPrefix: 'pro_trader_',
    labelAr: 'نظام التاجر المحترف',
    labelEn: 'Pro Trader Suite',
    emoji: '🏪',
    manifest: '/manifest_pro.json',
    apkPage: '/apk-build/pro_trader.html',
    marketingPath: '/marketing/pro-trader',
    price: 5,
    points: 10000,
    allowedModules: [
      'sales',
      'purchases',
      'inventory',
      'treasury',
      'partners',
      'reports',
      'settings',
      'backup',
    ],
    tables: [
      'invoices',
      'customers_ar',
      'vendors',
      'inventory',
      'journal_entries',
      'journal_lines',
    ],
    color: 'gold',
    shellPath: 'src/components/pro-trader/ProTraderSuiteShell',
    pagePath: 'src/pages/ProTraderPage',
  },
  qat_farmer: {
    key: 'qat_farmer',
    suiteType: 'qat_farmer',
    planType: 'qat_farming_suite',
    entityType: 'qat_farmer',
    route: '/qat-farm',
    sessionPrefix: 'qat_farmer_',
    labelAr: 'نظام مزارع القات',
    labelEn: 'Qat Farming Suite',
    emoji: '🌿',
    manifest: '/manifest_qat.json',
    apkPage: '/apk-build/qat_farm.html',
    marketingPath: '/marketing/qat-farm',
    price: 5,
    points: 8000,
    allowedModules: ['qat_farming', 'qat_community', 'qat_companion'],
    tables: [
      'farm_cycles',
      'farm_water',
      'farm_inputs',
      'farm_debts',
      'farm_workers',
      'farm_wages',
      'farm_sales',
      'qat_alarms',
      'qat_appointments',
      'qat_cashflow',
    ],
    color: 'emerald',
    shellPath: 'src/components/qat-farm/QatFarmingSuiteShell',
    pagePath: 'src/pages/QatFarmPage',
  },
  pharmacy: {
    key: 'pharmacy',
    suiteType: 'pharmacy',
    planType: 'pharmacy_SHOP',
    entityType: 'pharmacy',
    route: '/pharmacy',
    sessionPrefix: 'pharmacy_',
    labelAr: 'نظام الصيدلية',
    labelEn: 'Pharmacy Suite',
    emoji: '💊',
    manifest: '/manifest_pharmacy.json',
    apkPage: '/apk-build/pharmacy.html',
    marketingPath: '/marketing/pharmacy',
    price: 5,
    points: 1000,
    allowedModules: [
      'pharmacy',
      'pos',
      'inventory',
      'purchases',
      'customers',
      'customers_ar',
      'suppliers',
      'vouchers',
      'reports',
    ],
    tables: [
      'invoices',
      'customers_ar',
      'vendors',
      'inventory',
      'journal_entries',
      'journal_lines',
    ],
    color: 'blue',
    shellPath: 'src/components/pharmacy/PharmacySystemView',
    pagePath: 'src/pages/PharmacyAppPage',
  },
  civil_defense: {
    key: 'civil_defense',
    suiteType: 'civil_defense',
    planType: 'civil_defense_suite',
    entityType: 'civil_defense',
    route: '/civil-defense',
    sessionPrefix: 'civil_defense_',
    labelAr: 'نظام الإنذار المدني',
    labelEn: 'Civil Defense',
    emoji: '🛡️',
    manifest: '/manifest_civil.json',
    apkPage: '/apk-build/civil_defense.html',
    marketingPath: '/marketing/civil-defense',
    price: 0,
    points: 1000,
    allowedModules: ['civil_alerts', 'civil_facilities', 'settings'],
    tables: ['civil_alerts', 'critical_facilities'],
    color: 'crimson',
    shellPath: 'src/components/civil/CivilAlertPage',
    pagePath: 'src/pages/CivilDefenseAppPage',
  },
};

export const APP_LIST: AppDefinition[] = Object.values(APP_REGISTRY);
export const APP_KEYS: string[] = Object.keys(APP_REGISTRY);
export const SPECIALIZED_APP_LIST: AppDefinition[] = APP_LIST.filter(
  (app) => app.key !== 'tenant'
);

export const GENERAL_SESSION_KEYS_TO_CLEAR = [
  'activeTenantSlug',
  'activeBranchId',
  'medo_active_tenant_slug',
  'medo_active_branch_id',
  'active_tenant',
  'mdo_active_tenant',
  'medo_tenant_session',
  'medo_last_tenant',
  'medo_general_authenticated',
] as const;

export function getAppByRoute(pathname: string): AppDefinition | null {
  const clean = String(pathname || '/').trim().toLowerCase();
  for (const app of SPECIALIZED_APP_LIST) {
    if (clean === app.route || clean.startsWith(`${app.route}/`)) {
      return app;
    }
  }
  if (
    clean === '/' ||
    clean === '/erp' ||
    clean.startsWith('/erp/') ||
    clean === '/app' ||
    clean.startsWith('/app/')
  ) {
    return APP_REGISTRY.tenant;
  }
  return null;
}

export function getAppBySuite(suiteType?: string | null): AppDefinition | null {
  const clean = String(suiteType || '').trim().toLowerCase();
  if (!clean) return null;
  if (clean in APP_REGISTRY) return APP_REGISTRY[clean];
  if (clean === 'pro_trader_suite') return APP_REGISTRY.pro_trader;
  if (clean === 'qat_farming' || clean === 'qat_farming_suite' || clean === 'qat_farm') {
    return APP_REGISTRY.qat_farmer;
  }
  if (clean.startsWith('pharmacy')) return APP_REGISTRY.pharmacy;
  if (clean.startsWith('civil_defense')) return APP_REGISTRY.civil_defense;
  if (
    clean === 'general' ||
    clean === 'erp' ||
    clean === 'shop' ||
    clean === 'basic' ||
    clean === 'pro' ||
    clean === 'enterprise' ||
    clean === 'trial'
  ) {
    return APP_REGISTRY.tenant;
  }
  return null;
}

export function getAppByPlan(planType?: string | null): AppDefinition | null {
  const plan = String(planType || '').trim().toLowerCase();
  if (!plan) return null;
  if (plan.includes('pro_trader')) return APP_REGISTRY.pro_trader;
  if (plan.includes('qat_farm')) return APP_REGISTRY.qat_farmer;
  if (plan.startsWith('pharmacy')) return APP_REGISTRY.pharmacy;
  if (plan.startsWith('civil_defense')) return APP_REGISTRY.civil_defense;
  return APP_REGISTRY.tenant;
}

export function isPlanMatchingApp(
  appKey: string,
  rawPlanType?: string | null
): boolean {
  const app = getAppBySuite(appKey);
  const plan = String(rawPlanType || '').trim().toLowerCase();
  if (!app || !plan) return false;
  const matchedApp = getAppByPlan(plan);
  return matchedApp?.key === app.key;
}

export function getSessionKeys(appKey: string): AppSessionKeys {
  const app = getAppBySuite(appKey) || APP_REGISTRY.tenant;
  if (app.key === 'tenant') {
    return {
      tenant: 'activeTenantSlug',
      branch: 'activeBranchId',
      auth: 'medo_general_authenticated',
      sessionClearedEvent: 'medo:general_session_cleared',
    };
  }
  const prefix = app.sessionPrefix;
  return {
    tenant: `${prefix}activeTenantSlug`,
    branch: `${prefix}activeBranchId`,
    auth: `${prefix}authenticated`,
    sessionClearedEvent: `medo:${app.key}_session_cleared`,
  };
}

export function clearGeneralSessionKeys(): void {
  if (typeof window === 'undefined') return;
  try {
    GENERAL_SESSION_KEYS_TO_CLEAR.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
  } catch {
    // ignore storage errors
  }
}

export function getAppBadgeClasses(color: AppColor): string {
  switch (color) {
    case 'emerald':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'crimson':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    case 'blue':
      return 'bg-sky-500/15 text-sky-300 border-sky-500/40';
    case 'gold':
    default:
      return 'bg-amber-500/15 text-[#C9A227] border-[#C9A227]/40';
  }
}

export function buildEncryptedLink(
  appKey: string,
  slug: string,
  branch = 'main',
  token = '',
  origin?: string
): string {
  const app = getAppBySuite(appKey) || APP_REGISTRY.tenant;
  const safeSlug = encodeURIComponent(String(slug || '').trim().toLowerCase());
  const safeBranch = encodeURIComponent(String(branch || 'main').trim() || 'main');
  const safeToken = encodeURIComponent(String(token || '').trim());
  const base = origin ? origin.replace(/\/+$/, '') : '';

  if (app.key === 'tenant') {
    return `${base}/?tenant=${safeSlug}&branch=${safeBranch}&token=${safeToken}`;
  }

  return `${base}${app.route}?package=${encodeURIComponent(app.planType)}&tenant=${safeSlug}&branch=${safeBranch}&app_mode=1&token=${safeToken}`;
}
