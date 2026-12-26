/**
 * MeDo ERP - SaaS Engine & Subscription Plans Configuration
 */

export type PlanType = "SHOP" | "TRIAL" | "BASIC" | "PRO" | "ENTERPRISE";

export interface PlanConfig {
  id: PlanType;
  nameAr: string;
  nameEn: string;
  badge: string;
  badgeColor: string;
  priceMonthlyUSD: number;
  priceYearlyUSD: number;
  descriptionAr: string;
  recommended?: boolean;
  maxUsers: number;
  maxBranches: number;
  maxPoints: number;
  allowedTabs: string[];
  allowedModules: string[];
  terms: string;
  featuresAr: string[];
}

export interface TenantModuleOverrides {
  ADD?: string[];
  REMOVE?: string[];
}

export interface PlanDynamicOverride {
  plan_type: string;
  allowed_modules?: string[];
  terms?: string;
  points_cost?: number;
  updated_at?: string;
}

export interface ErpModuleCatalogItem {
  id: string;
  labelAr: string;
  section: string;
}

export const MODULE_ALIASES: Record<string, string[]> = {
  SALES: ["SALES_RETURNS", "POS", "INVOICES"],
  RETURNS: ["SALES_RETURNS", "PURCHASES_RETURNS"],
  PURCHASES: ["PURCHASES_RETURNS"],
  CUSTOMERS: ["CUSTOMERS_AR"],
  SUPPLIERS: ["VENDORS_AP"],
  BACKUP: ["SCHEDULED_BACKUP"],
  REPORTS: ["FINANCIAL_REPORTS"],
  CASH_BANK: ["CASH_AND_BANK"],
  HR: ["HUMAN_RESOURCES"],
  BRANCHES: ["BRANCH_MANAGEMENT"],
  EXCHANGE: ["CLIENT_EXCHANGE"],
  MULTI_CURRENCY: ["CURRENCY_SETTINGS"],
  ADVANCED_PERMISSIONS: ["SECURITY_AND_ROLES"],
  SALES_RETURNS: ["SALES", "RETURNS", "POS", "INVOICES"],
  PURCHASES_RETURNS: ["PURCHASES", "RETURNS"],
  CUSTOMERS_AR: ["CUSTOMERS"],
  VENDORS_AP: ["SUPPLIERS"],
  SCHEDULED_BACKUP: ["BACKUP"],
  FINANCIAL_REPORTS: ["REPORTS"],
  CASH_AND_BANK: ["CASH_BANK"],
  HUMAN_RESOURCES: ["HR"],
  BRANCH_MANAGEMENT: ["BRANCHES"],
  CLIENT_EXCHANGE: ["EXCHANGE"],
  CURRENCY_SETTINGS: ["MULTI_CURRENCY"],
  SECURITY_AND_ROLES: ["ADVANCED_PERMISSIONS"],
};

export const ERP_MODULES_CATALOG: ErpModuleCatalogItem[] = [
  { id: "DASHBOARD", labelAr: "لوحة التحكم التنفيذية", section: "الرئيسية ونظرة عامة" },
  { id: "USER_MANUAL", labelAr: "دليل الاستخدام المحاسبي الشامل", section: "الرئيسية ونظرة عامة" },
  { id: "COLLABORATION", labelAr: "التعاون المؤسسي وسير العمل (ECP)", section: "الرئيسية ونظرة عامة" },
  { id: "INTEGRATED_ERP", labelAr: "المنظومة المحاسبية المتكاملة", section: "الرئيسية ونظرة عامة" },
  { id: "MEDO_BROCHURE", labelAr: "كتيب ودليل نظام ميدو إرب", section: "الرئيسية ونظرة عامة" },
  { id: "AI_ASSISTANT", labelAr: "المساعد المالي MeDo AI", section: "الرئيسية ونظرة عامة" },

  { id: "CHART_OF_ACCOUNTS", labelAr: "شجرة الحسابات (FI)", section: "المالية والمحاسبة" },
  { id: "JOURNAL_ENTRIES", labelAr: "قيود اليومية العامة", section: "المالية والمحاسبة" },
  { id: "GENERAL_LEDGER", labelAr: "دفتر الأستاذ العام (G/L)", section: "المالية والمحاسبة" },
  { id: "TRADING_ACCOUNT", labelAr: "حساب المتاجرة", section: "المالية والمحاسبة" },
  { id: "INCOME_STATEMENT", labelAr: "قائمة الدخل والأرباح والخسائر", section: "المالية والمحاسبة" },
  { id: "BALANCE_SHEET", labelAr: "الميزانية العمومية", section: "المالية والمحاسبة" },
  { id: "VOUCHERS", labelAr: "سندات القبض والصرف", section: "المالية والمحاسبة" },
  { id: "EXPENSES_AND_REVENUES", labelAr: "إدارة المصروفات والإيرادات", section: "المالية والمحاسبة" },
  { id: "CASH_AND_BANK", labelAr: "الخزائن والبنوك والتسويات", section: "المالية والمحاسبة" },
  { id: "CASH_FLOW", labelAr: "قائمة التدفقات النقدية (IAS 7)", section: "المالية والمحاسبة" },
  { id: "FINANCIAL_REPORTS", labelAr: "القوائم المالية والتقارير", section: "المالية والمحاسبة" },
  { id: "E_INVOICING", labelAr: "الفوترة الإلكترونية (ZATCA)", section: "المالية والمحاسبة" },

  { id: "SALES_RETURNS", labelAr: "إدارة المبيعات والمرتجعات", section: "المبيعات والمشتريات" },
  { id: "CUSTOMERS_AR", labelAr: "المدينون والعملاء (AR)", section: "المبيعات والمشتريات" },
  { id: "CLIENT_EXCHANGE", labelAr: "الصرافة والتحويلات الداخلية", section: "المبيعات والمشتريات" },
  { id: "PURCHASES_RETURNS", labelAr: "إدارة المشتريات والمرتجعات", section: "المبيعات والمشتريات" },
  { id: "VENDORS_AP", labelAr: "الدائنون والموردون (AP)", section: "المبيعات والمشتريات" },

  { id: "INVENTORY", labelAr: "المخزون السلعي وحركة الأصناف", section: "المخزون" },
  { id: "BRANCH_MANAGEMENT", labelAr: "إدارة الفروع وتقارير الإيرادات", section: "المخزون" },
  { id: "BRANCH_ACCOUNTING_ADVANCED", labelAr: "محاسبة الفروع المتقدمة", section: "المخزون" },

  { id: "FIXED_ASSETS", labelAr: "الأصول الثابتة والإهلاك (AA)", section: "الأصول ومراكز التكلفة والشركاء" },
  { id: "COST_CENTERS", labelAr: "مراكز التكلفة (CO)", section: "الأصول ومراكز التكلفة والشركاء" },
  { id: "COST_ACCOUNTING", labelAr: "محاسبة التكاليف الشاملة", section: "الأصول ومراكز التكلفة والشركاء" },
  { id: "PARTNERS", labelAr: "الشراكات ورؤوس الأموال", section: "الأصول ومراكز التكلفة والشركاء" },

  { id: "HUMAN_RESOURCES", labelAr: "الموارد البشرية والرواتب (HR)", section: "الرواتب والموظفين" },
  { id: "PAYROLL", labelAr: "مسير الرواتب والأجور", section: "الرواتب والموظفين" },
  { id: "TEAM_MANAGEMENT", labelAr: "إدارة الفريق والموظفين", section: "الرواتب والموظفين" },
  { id: "ADVANCED_PERMISSIONS", labelAr: "الصلاحيات والأدوار المتقدمة (RBAC)", section: "الرواتب والموظفين" },

  { id: "SETTINGS", labelAr: "إعدادات المنشأة والحسابات العامة", section: "الإعدادات والنظام" },
  { id: "CURRENCY_SETTINGS", labelAr: "تعدد العملات وأسعار الصرف", section: "الإعدادات والنظام" },
  { id: "SCHEDULED_BACKUP", labelAr: "النسخ الاحتياطي السحابي", section: "الإعدادات والنظام" },
  { id: "DATA_MIGRATION", labelAr: "ترحيل بيانات المحاسب المحترف", section: "الإعدادات والنظام" },
  { id: "THEME_STUDIO", labelAr: "محرر الثيمات والسمات", section: "الإعدادات والنظام" },
  { id: "LEGAL_DOCUMENTS", labelAr: "الوثائق القانونية وشروط الاستخدام", section: "الإعدادات والنظام" },
];

export const PLAN_OVERRIDES_STORAGE_KEY = "medo_plan_overrides_v1";
export const TENANT_OVERRIDES_STORAGE_PREFIX = "medo_tenant_module_overrides_v1_";

export const WHATSAPP_CONTACT = {
  phoneNumber: "+967773586047",
  cleanNumber: "967773586047",
  repName: "أ. بدر عايض زياد",
  companyName: "ميدو تك للحلول والأنظمة المحاسبية الذكية",
  email: "bdr.zyad@yandex.com",
};

// 1. باقة المحل (SHOP): SALES, PURCHASES, RETURNS, CUSTOMERS, SUPPLIERS, BACKUP, REPORTS, USER_MANUAL
const SHOP_DEFAULT_TABS = [
  "DASHBOARD",
  "SALES",
  "PURCHASES",
  "RETURNS",
  "SALES_RETURNS",
  "PURCHASES_RETURNS",
  "CUSTOMERS",
  "CUSTOMERS_AR",
  "SUPPLIERS",
  "VENDORS_AP",
  "BACKUP",
  "SCHEDULED_BACKUP",
  "REPORTS",
  "FINANCIAL_REPORTS",
  "USER_MANUAL",
  "MEDO_BROCHURE",
  "SETTINGS",
  "LEGAL_DOCUMENTS",
];

// 2. الباقة التجريبية (TRIAL): باقة المحل + INVENTORY, CASH_BANK, VOUCHERS (14 يوماً)
const TRIAL_DEFAULT_TABS = [
  ...SHOP_DEFAULT_TABS,
  "INVENTORY",
  "CASH_BANK",
  "CASH_AND_BANK",
  "VOUCHERS",
  "TEAM_MANAGEMENT",
];

// 3. الباقة الأساسية (BASIC): التجريبية + CHART_OF_ACCOUNTS, JOURNAL_ENTRIES, GENERAL_LEDGER, TRADING_ACCOUNT, INCOME_STATEMENT, BALANCE_SHEET, FINANCIAL_REPORTS
const BASIC_DEFAULT_TABS = [
  ...TRIAL_DEFAULT_TABS,
  "CHART_OF_ACCOUNTS",
  "JOURNAL_ENTRIES",
  "GENERAL_LEDGER",
  "TRADING_ACCOUNT",
  "INCOME_STATEMENT",
  "BALANCE_SHEET",
  "FINANCIAL_REPORTS",
  "EXPENSES_AND_REVENUES",
  "DATA_MIGRATION",
];

// 4. الباقة الاحترافية (PRO): الأساسية + HR, FIXED_ASSETS, COST_CENTERS, COST_ACCOUNTING, BRANCHES, PAYROLL
const PRO_DEFAULT_TABS = [
  ...BASIC_DEFAULT_TABS,
  "HR",
  "HUMAN_RESOURCES",
  "PAYROLL",
  "FIXED_ASSETS",
  "COST_CENTERS",
  "COST_ACCOUNTING",
  "BRANCHES",
  "BRANCH_MANAGEMENT",
  "CASH_FLOW",
  "THEME_STUDIO",
];

// 5. الباقة المؤسسية (ENTERPRISE): الاحترافية + PARTNERS, BRANCH_ACCOUNTING_ADVANCED, EXCHANGE, E_INVOICING, AI_ASSISTANT, MULTI_CURRENCY, ADVANCED_PERMISSIONS
const ENTERPRISE_DEFAULT_TABS = [
  ...PRO_DEFAULT_TABS,
  "PARTNERS",
  "BRANCH_ACCOUNTING_ADVANCED",
  "EXCHANGE",
  "CLIENT_EXCHANGE",
  "E_INVOICING",
  "AI_ASSISTANT",
  "MULTI_CURRENCY",
  "CURRENCY_SETTINGS",
  "ADVANCED_PERMISSIONS",
  "SECURITY_AND_ROLES",
  "COLLABORATION",
  "INTEGRATED_ERP",
  "CLOUD_SYNC",
  "TRUST_CENTER",
  "EXECUTIVE_MASTER_SUITE",
  "SAAS_PLATFORM",
  "HUAWEI_CLOUD",
  "ALIBABA_CLOUD",
  "QQ_CLOUD",
  "SUPER_ADMIN_SUBSCRIPTIONS",
];

export const PLANS_CONFIG: Record<PlanType, PlanConfig> = {
  SHOP: {
    id: "SHOP",
    nameAr: "باقة المحل",
    nameEn: "Shop Edition",
    badge: "للمحلات والمتاجر",
    badgeColor: "bg-teal-500/20 text-teal-300 border-teal-500/40",
    priceMonthlyUSD: 5,
    priceYearlyUSD: 50,
    descriptionAr: "باقة اقتصادية مخصصة للمحلات التجارية للمبيعات والمشتريات والمرتجعات والعملاء والموردين",
    maxUsers: 2,
    maxBranches: 1,
    maxPoints: 1000,
    allowedTabs: SHOP_DEFAULT_TABS,
    allowedModules: SHOP_DEFAULT_TABS,
    terms: "تشمل باقة المحل فرعاً واحداً وحتى مستخدمين (2) لعمليات المبيعات والمشتريات والمرتجعات والعملاء والموردين والتقارير والنسخ الاحتياطي ودليل الاستخدام خلال فترة الاشتراك النشط.",
    featuresAr: [
      "المبيعات والمرتجعات ونقطة البيع",
      "المشتريات وإدارة الموردين",
      "إدارة العملاء والذمم",
      "التقارير والنسخ الاحتياطي السحابي",
      "دليل الاستخدام المحاسبي الشامل",
    ],
  },

  TRIAL: {
    id: "TRIAL",
    nameAr: "الباقة التجريبية",
    nameEn: "Trial Edition",
    badge: "14 يوماً مجاناً",
    badgeColor: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    priceMonthlyUSD: 0,
    priceYearlyUSD: 0,
    descriptionAr: "فترة تجريبية مجانية لمدة 14 يوماً تشمل باقة المحل مضافاً إليها المخزون والخزائن والسندات",
    maxUsers: 2,
    maxBranches: 1,
    maxPoints: 1000,
    allowedTabs: TRIAL_DEFAULT_TABS,
    allowedModules: TRIAL_DEFAULT_TABS,
    terms: "تُمنح الباقة التجريبية مجاناً لمدة 14 يوماً وتشمل كافة وحدات باقة المحل بالإضافة إلى المخزون السلعي والخزائن والبنوك وسندات القبض والصرف.",
    featuresAr: [
      "كافة ميزات باقة المحل (SHOP)",
      "المخزون السلعي وحركة الأصناف",
      "الخزائن والبنوك والتسويات",
      "سندات القبض والصرف اليومية",
      "صلاحية تجريبية لمدة 14 يوماً",
    ],
  },

  BASIC: {
    id: "BASIC",
    nameAr: "الباقة الأساسية",
    nameEn: "Standard Edition",
    badge: "المنشآت الناشئة",
    badgeColor: "bg-blue-500/20 text-blue-300 border-blue-500/40",
    priceMonthlyUSD: 25,
    priceYearlyUSD: 250,
    descriptionAr: "مثالية للمؤسسات التي تحتاج نظاماً محاسبياً متكاملاً مع شجرة الحسابات والقوائم المالية",
    maxUsers: 5,
    maxBranches: 2,
    maxPoints: 2500,
    allowedTabs: BASIC_DEFAULT_TABS,
    allowedModules: BASIC_DEFAULT_TABS,
    terms: "تشمل الباقة الأساسية كافة ميزات التجريبية مضافاً إليها شجرة الحسابات وقيود اليومية ودفتر الأستاذ وحساب المتاجرة وقائمة الدخل والميزانية العمومية والتقارير المالية.",
    featuresAr: [
      "كافة ميزات الباقة التجريبية",
      "شجرة الحسابات وقيود اليومية ودفتر الأستاذ",
      "حساب المتاجرة وقائمة الدخل",
      "الميزانية العمومية والقوائم المالية",
      "ترحيل بيانات المحاسب المحترف",
    ],
  },

  PRO: {
    id: "PRO",
    nameAr: "الباقة الاحترافية",
    nameEn: "Professional Suite",
    badge: "الأكثر طلباً ⭐",
    badgeColor: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    priceMonthlyUSD: 59,
    priceYearlyUSD: 590,
    recommended: true,
    descriptionAr: "للشركات والمؤسسات المتنامية مع الفروع والموارد البشرية والأصول ومراكز ومحاسبة التكاليف",
    maxUsers: 15,
    maxBranches: 5,
    maxPoints: 10000,
    allowedTabs: PRO_DEFAULT_TABS,
    allowedModules: PRO_DEFAULT_TABS,
    terms: "تشمل الباقة الاحترافية كافة ميزات الباقة الأساسية مضافاً إليها الموارد البشرية والرواتب والأصول الثابتة ومراكز التكلفة ومحاسبة التكاليف وإدارة الفروع.",
    featuresAr: [
      "كافة ميزات الباقة الأساسية",
      "الموارد البشرية ومسير الرواتب (HR & Payroll)",
      "الأصول الثابتة والإهلاك الآلي",
      "مراكز التكلفة ومحاسبة التكاليف",
      "إدارة الفروع المتعددة",
    ],
  },

  ENTERPRISE: {
    id: "ENTERPRISE",
    nameAr: "الباقة المؤسسية السيادية",
    nameEn: "Sovereign Enterprise",
    badge: "وصول غير محدود 👑",
    badgeColor: "bg-purple-500/20 text-purple-300 border-purple-500/40",
    priceMonthlyUSD: 120,
    priceYearlyUSD: 1200,
    descriptionAr: "منظومة ERP شاملة للشركات الكبرى والشركاء مع الفوترة الإلكترونية والمساعد الذكي وتعدد العملات",
    maxUsers: 999,
    maxBranches: 99,
    maxPoints: 100000,
    allowedTabs: ENTERPRISE_DEFAULT_TABS,
    allowedModules: ENTERPRISE_DEFAULT_TABS,
    terms: "تشمل الباقة المؤسسية كافة وحدات الباقة الاحترافية مضافاً إليها الشركاء ومحاسبة الفروع المتقدمة والصرافة والفوترة الإلكترونية والمساعد الذكي وتعدد العملات والصلاحيات المتقدمة.",
    featuresAr: [
      "كافة ميزات الباقة الاحترافية",
      "إدارة الشركاء ومحاسبة الفروع المتقدمة",
      "الصرافة وتعدد العملات",
      "الفوترة الإلكترونية (E-Invoicing)",
      "المساعد الذكي MeDo AI والصلاحيات المتقدمة",
    ],
  },
};

export type SpecializedSuiteKey = "pro_trader_suite" | "qat_farming_suite" | "civil_defense_suite";

export interface SpecializedPlanConfig {
  id: SpecializedSuiteKey;
  name_ar: string;
  name_en: string;
  emoji: string;
  description: string;
  priceMonthlyUSD: number;
  priceYearlyUSD: number;
  defaultPoints: number;
  features: string[];
  badge: string;
  targetRoute: string;
  color: "gold" | "emerald" | "crimson";
}

export const SPECIALIZED_PLAN_ORDER: SpecializedSuiteKey[] = [
  "pro_trader_suite",
  "qat_farming_suite",
  "civil_defense_suite",
];

export const SPECIALIZED_PLANS_CONFIG: Record<SpecializedSuiteKey, SpecializedPlanConfig> = {
  pro_trader_suite: {
    id: "pro_trader_suite",
    name_ar: "نظام التاجر المحترف",
    name_en: "Pro Trader Suite",
    emoji: "🏪",
    description: "نظام متكامل لإدارة المتاجر",
    priceMonthlyUSD: 5,
    priceYearlyUSD: 50,
    defaultPoints: 10000,
    features: [
      "مبيعات ومشتريات",
      "مخزون ذكي",
      "عملاء وموردون",
      "صندوق وبنوك",
      "تقارير مالية",
      "نسخ BADR",
      "POS + QR",
      "عزل تام",
    ],
    badge: "14 يوم تجريبي مجاني",
    targetRoute: "/pro-trader",
    color: "gold",
  },
  qat_farming_suite: {
    id: "qat_farming_suite",
    name_ar: "نظام مزارع القات",
    name_en: "Qat Farming Suite",
    emoji: "🌿",
    description: "نظام متكامل لإدارة مزارع القات",
    priceMonthlyUSD: 5,
    priceYearlyUSD: 50,
    defaultPoints: 8000,
    features: [
      "دورات القات (5 أنواع)",
      "إدارة المياه",
      "المدخلات",
      "الديون والرهن",
      "العمال والأجور",
      "المبيعات (قرف=8 ربط)",
      "10 تقارير + CSV",
      "مجتمع المزارعين",
    ],
    badge: "14 يوم تجريبي مجاني",
    targetRoute: "/qat-farm",
    color: "emerald",
  },
  civil_defense_suite: {
    id: "civil_defense_suite",
    name_ar: "نظام الإنذار المدني",
    name_en: "Civil Defense Suite",
    emoji: "🛡️",
    description: "منظومة البلاغات الميدانية والطوارئ والمنشآت الحيوية",
    priceMonthlyUSD: 5,
    priceYearlyUSD: 50,
    defaultPoints: 5000,
    features: [
      "بلاغات الطوارئ (5 أنواع)",
      "تحديد الموقع GPS + يدوي",
      "طابور Offline ومزامنة فورية",
      "المنشآت الحيوية (اتصال + خريطة)",
      "تأكيد وحل ورفض البلاغات",
      "تصدير CSV + تنبيه صوتي",
      "عزل تام لكل منشأة",
      "تطبيق PWA / APK مستقل",
    ],
    badge: "14 يوم تجريبي مجاني",
    targetRoute: "/civil-defense",
    color: "crimson",
  },
};

export function normalizePlanKey(rawPlan?: string | null): PlanType {
  const upper = (rawPlan || "TRIAL").trim().toUpperCase();
  if (upper === "STARTER") return "BASIC";
  if (upper === "SHOP" || upper === "TRIAL" || upper === "BASIC" || upper === "PRO" || upper === "ENTERPRISE") {
    return upper;
  }
  return "TRIAL";
}

export function getPlanOverridesFromStorage(): Record<string, PlanDynamicOverride> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(PLAN_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function savePlanOverridesToStorage(overrides: Record<string, PlanDynamicOverride>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PLAN_OVERRIDES_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage quota errors
  }
}

export function getTenantOverridesFromStorage(tenantSlug?: string | null): TenantModuleOverrides | null {
  if (typeof window === "undefined" || !tenantSlug) return null;
  try {
    const raw = localStorage.getItem(`${TENANT_OVERRIDES_STORAGE_PREFIX}${tenantSlug.trim().toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      ADD: Array.isArray(parsed.ADD) ? parsed.ADD : [],
      REMOVE: Array.isArray(parsed.REMOVE) ? parsed.REMOVE : [],
    };
  } catch {
    return null;
  }
}

export function saveTenantOverridesToStorage(
  tenantSlug: string,
  overrides: TenantModuleOverrides | null
): void {
  if (typeof window === "undefined" || !tenantSlug) return;
  const key = `${TENANT_OVERRIDES_STORAGE_PREFIX}${tenantSlug.trim().toLowerCase()}`;
  try {
    if (!overrides) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(
      key,
      JSON.stringify({
        ADD: Array.isArray(overrides.ADD) ? overrides.ADD : [],
        REMOVE: Array.isArray(overrides.REMOVE) ? overrides.REMOVE : [],
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

function expandModulesWithAliases(moduleIds: string[]): string[] {
  const result = new Set<string>();
  moduleIds.forEach((id) => {
    const clean = String(id || "").trim().toUpperCase();
    if (!clean) return;
    result.add(clean);
    const aliases = MODULE_ALIASES[clean];
    if (aliases) {
      aliases.forEach((a) => result.add(a));
    }
  });
  return Array.from(result);
}

export function getEffectivePlanConfig(
  plan: string | PlanType,
  overridesMap?: Record<string, PlanDynamicOverride>,
  tenantOverrides?: TenantModuleOverrides | null
): PlanConfig {
  const normalized = normalizePlanKey(plan);
  const base = PLANS_CONFIG[normalized] || PLANS_CONFIG.TRIAL;
  const overrides = overridesMap || getPlanOverridesFromStorage();
  const override = overrides[normalized] || (normalized === "BASIC" ? overrides["STARTER"] : undefined);

  const planBaseModules =
    Array.isArray(override?.allowed_modules) && override.allowed_modules.length > 0
      ? Array.from(new Set(["DASHBOARD", ...expandModulesWithAliases(override.allowed_modules)]))
      : base.allowedTabs;

  // دمج تخصيصات المنشأة الفردية: (وحدات الباقة + module_overrides.ADD - module_overrides.REMOVE)
  const addSet = new Set(expandModulesWithAliases(Array.isArray(tenantOverrides?.ADD) ? tenantOverrides.ADD : []));
  const removeSet = new Set(
    expandModulesWithAliases(Array.isArray(tenantOverrides?.REMOVE) ? tenantOverrides.REMOVE : [])
  );
  // DASHBOARD لا يتم إزالتها أبداً لضمان عمل النظام الأساسي
  removeSet.delete("DASHBOARD");

  const mergedSet = new Set<string>(["DASHBOARD", ...planBaseModules, ...addSet]);
  removeSet.forEach((modToRemove) => mergedSet.delete(modToRemove));
  const resolvedModules = Array.from(mergedSet);

  const resolvedTerms =
    typeof override?.terms === "string" && override.terms.trim().length > 0
      ? override.terms
      : base.terms;

  return {
    ...base,
    allowedTabs: resolvedModules,
    allowedModules: resolvedModules,
    terms: resolvedTerms,
  };
}

export function isTabAllowedByPlan(
  plan: PlanType | string,
  tabId: string,
  overridesMap?: Record<string, PlanDynamicOverride>,
  tenantOverrides?: TenantModuleOverrides | null
): boolean {
  const normalized = normalizePlanKey(plan);
  if (tabId === "SUPER_ADMIN_SUBSCRIPTIONS") return normalized === "ENTERPRISE";
  if (tabId === "DASHBOARD") return true;
  const cfg = getEffectivePlanConfig(normalized, overridesMap, tenantOverrides);
  return cfg.allowedModules.includes(tabId);
}

export function getMinimumPlanRequiredForTab(
  tabId: string,
  overridesMap?: Record<string, PlanDynamicOverride>
): PlanType {
  if (tabId === "SUPER_ADMIN_SUBSCRIPTIONS") return "ENTERPRISE";
  const tiers: PlanType[] = ["SHOP", "TRIAL", "BASIC", "PRO", "ENTERPRISE"];
  for (const tier of tiers) {
    if (getEffectivePlanConfig(tier, overridesMap).allowedModules.includes(tabId)) {
      return tier;
    }
  }
  return "ENTERPRISE";
}

export function buildWhatsAppUpgradeUrl(params: {
  companyName?: string;
  currentPlan?: PlanType;
  targetPlan?: PlanType;
  requestedFeature?: string;
}): string {
  const { companyName, currentPlan, targetPlan, requestedFeature } = params;
  const currentPlanName = currentPlan ? PLANS_CONFIG[normalizePlanKey(currentPlan)]?.nameAr : "غير محدد";
  const targetPlanName = targetPlan ? PLANS_CONFIG[normalizePlanKey(targetPlan)]?.nameAr : "الباقة الاحترافية (PRO)";

  const lines = [
    `السلام عليكم ورحمة الله وبركاته،`,
    `تحية طيبة لفريق نظام MeDo ERP الذكي،`,
    ``,
    `أرغب في الاستفسار والترقية إلى: *${targetPlanName}*`,
    companyName ? `اسم المنشأة: *${companyName}*` : undefined,
    currentPlan ? `الباقة الحالية: ${currentPlanName}` : undefined,
    requestedFeature ? `الميزة المطلوبة: *${requestedFeature}*` : undefined,
    ``,
    `يرجى تزويدي بطريقة الدفع وتفعيل الاشتراك. شكراً لكم!`,
  ].filter(Boolean);

  const text = encodeURIComponent(lines.join("\n"));
  return `https://wa.me/${WHATSAPP_CONTACT.cleanNumber}?text=${text}`;
}
