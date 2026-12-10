/**
 * ============================================================
 * 📁 الملف: src/data/preGeneratedTenants.ts
 * الوظيفة: سجل المنشآت النظيف (Clean Tenant Registry)
 * الإصدار: 6.0 - Minimal & Direct
 * ============================================================
 */

// ============================================================
// 📋 الأنواع (Types)
// ============================================================

export interface TenantRoleCredentials {
  token: string;
  email: string;
  password: string;
  roleNameAr: string;
  path: string;
  subLink: string;
}

export interface PreGeneratedTenant {
  index?: number;
  id?: string;
  slug: string;
  name?: string;
  nameAr: string;
  nameEn?: string;
  companyNameAr?: string;
  companyNameEn?: string;
  crNumber?: string;
  commercialReg?: string;
  taxNumber?: string;
  phone?: string;
  address?: string;
  city?: string;
  industry?: string;
  logo?: string;
  masterDomain?: string;
  vercelUrl?: string;
  status: "ACTIVE" | "TRIAL" | "EXPIRED" | "PAID_ENTERPRISE";
  unlockCode?: string;
  databaseNode?: string;
  assignedAdminName?: string;
  assignedAdminPhone?: string;
  assignedAdminEmail?: string;
  trialDaysRemaining?: number;
  operationsCount?: number;
  maxTrialOperations?: number;
  roles?: Record<string, TenantRoleCredentials>;
  employees?: any[];
}

export interface RegisterTenantInput {
  nameAr: string;
  nameEn?: string;
  crNumber?: string;
  taxNumber?: string;
  industry?: string;
  address?: string;
  city?: string;
  email?: string;
  phone?: string;
  password?: string;
}

// ============================================================
// 🔑 الثوابت والمفاتيح
// ============================================================

export const VERCEL_PRODUCTION_BASE = "https://medo-erp-cloud.vercel.app";
export const REGISTERED_TENANTS_KEY = "medo_erp_registered_tenants_v2";

// ============================================================
// 🏢 1. المنشأة الأم (MeDo Tech Parent Tenant)
// ============================================================

export const MEDO_TECH_PARENT_TENANT: PreGeneratedTenant = {
  index: 1,
  id: "medo-tech",
  slug: "medo-tech",
  name: "ميدو تك للحلول البرمجية السحابية",
  nameAr: "ميدو تك للحلول البرمجية السحابية",
  nameEn: "MeDo Tech Cloud Software Solutions",
  companyNameAr: "ميدو تك للحلول البرمجية السحابية",
  companyNameEn: "MeDo Tech Cloud Software Solutions",
  crNumber: "CR-MEDO-2026-01",
  commercialReg: "CR-MEDO-2026-01",
  taxNumber: "300998877660003",
  phone: "+967 773 586 047",
  address: "المركز الرئيسي - تقاطع الستين وحدّة، صنعاء",
  city: "صنعاء",
  industry: "حلول تقنية المعلومات وتخطيط الموارد",
  logo: "/logos/medo.png",
  masterDomain: `${VERCEL_PRODUCTION_BASE}/?tenant=medo-tech`,
  vercelUrl: `${VERCEL_PRODUCTION_BASE}/?tenant=medo-tech`,
  status: "ACTIVE",
  databaseNode: "Firebase",
  unlockCode: "MEDO-MASTER-2026-TECH",
  employees: [],
};

// ============================================================
// 🎯 2. مصفوفة المنشآت اليدوية (VIP Tenants)
// ============================================================

export const MANUAL_VIP_TENANTS: PreGeneratedTenant[] = [
  {
    index: 2,
    id: "bdr-zyad-mjly",
    slug: "bdr-zyad-mjly",
    name: "مجموعة بن زياد التجارية",
    nameAr: "مجموعة بن زياد التجارية",
    nameEn: "Bin Ziad United Commercial Group",
    companyNameAr: "مجموعة بن زياد التجارية",
    companyNameEn: "Bin Ziad United Commercial Group",
    crNumber: "3892710",
    commercialReg: "3892710",
    taxNumber: "30074829100003",
    phone: "+967 773 586 047",
    address: "الكندوي، حمر، عمران - اليمن",
    city: "عمران",
    industry: "مواد بناء ومواد زراعية",
    logo: "/logos/binziad.png",
    masterDomain: `${VERCEL_PRODUCTION_BASE}/?tenant=bdr-zyad-mjly`,
    vercelUrl: `${VERCEL_PRODUCTION_BASE}/?tenant=bdr-zyad-mjly`,
    status: "ACTIVE",
    databaseNode: "Firebase",
    unlockCode: "MEDO-BZ-VIP-2026",
    employees: [],
  },
  {
    index: 3,
    id: "alzarqa",
    slug: "alzarqa",
    name: "الزرقاء النبيلة",
    nameAr: "الزرقاء النبيلة",
    nameEn: "Al-Zarqa Al-Nabeela Company",
    companyNameAr: "الزرقاء النبيلة",
    companyNameEn: "Al-Zarqa Al-Nabeela Company",
    crNumber: "CR-AZ-99201",
    commercialReg: "CR-AZ-99201",
    taxNumber: "300748291000003",
    phone: "+967 773 586 047",
    address: "المنطقة الحرة - عدن، اليمن",
    city: "عدن",
    industry: "تجارة عامة واستيراد",
    logo: "/logos/alzarqa.png",
    masterDomain: `${VERCEL_PRODUCTION_BASE}/?tenant=alzarqa`,
    vercelUrl: `${VERCEL_PRODUCTION_BASE}/?tenant=alzarqa`,
    status: "ACTIVE",
    databaseNode: "Firebase",
    unlockCode: "MEDO-AZ-VIP-2026",
    employees: [],
  },
  {
    index: 4,
    id: "albadr-pharma-2026",
    slug: "albadr-pharma-2026",
    name: "البدر فارما",
    nameAr: "البدر فارما",
    nameEn: "Al-Badr Pharmaceuticals & Medical Supplies",
    companyNameAr: "البدر فارما",
    companyNameEn: "Al-Badr Pharmaceuticals & Medical Supplies",
    crNumber: "1029384",
    commercialReg: "1029384",
    taxNumber: "30009827400003",
    phone: "+967 1 445566",
    address: "المركز الرئيسي - شارع حدة، صنعاء",
    city: "صنعاء",
    industry: "أدوية ومستلزمات طبية",
    logo: "/logos/albadr.png",
    masterDomain: `${VERCEL_PRODUCTION_BASE}/?tenant=albadr-pharma-2026`,
    vercelUrl: `${VERCEL_PRODUCTION_BASE}/?tenant=albadr-pharma-2026`,
    status: "ACTIVE",
    databaseNode: "Firebase",
    unlockCode: "MEDO-BADR-VIP-2026",
    employees: [],
  },
  {
    index: 5,
    id: "modern-national-factory",
    slug: "modern-national-factory",
    name: "شركة المصنع الحديث الوطني",
    nameAr: "شركة المصنع الحديث الوطني",
    nameEn: "Modern National Factory Company",
    companyNameAr: "شركة المصنع الحديث الوطني",
    companyNameEn: "Modern National Factory Company",
    phone: "+967 1 000000",
    address: "المنطقة الصناعية - صنعاء",
    city: "صنعاء",
    industry: "تصنيع وصناعات وطنية",
    logo: "/logos/modern-factory.png",
    masterDomain: `${VERCEL_PRODUCTION_BASE}/?tenant=modern-national-factory`,
    vercelUrl: `${VERCEL_PRODUCTION_BASE}/erp/?tenant=modern-national-factory`,
    status: "ACTIVE",
    databaseNode: "Firebase",
    unlockCode: "MEDO-MNF-VIP-2026",
    employees: [],
  },
];

// ============================================================
// 📦 3. القائمة الموحدة (preGeneratedTenants)
// ============================================================

export const preGeneratedTenants: PreGeneratedTenant[] = [
  MEDO_TECH_PARENT_TENANT,
  ...MANUAL_VIP_TENANTS,
];

export const PRE_GENERATED_200_TENANTS: PreGeneratedTenant[] = preGeneratedTenants;

// ============================================================
// 🔍 4. دالة البحث (findTenantById)
// ============================================================

export function findTenantById(
  slug: string
): PreGeneratedTenant | undefined {
  if (!slug) return undefined;
  const clean = String(slug).toLowerCase().trim();

  // البحث في القائمة الموحدة
  const found = preGeneratedTenants.find(
    (t) =>
      (t.slug && t.slug.toLowerCase() === clean) ||
      (t.id && t.id.toLowerCase() === clean)
  );
  if (found) return found;

  // دعم اسم slug القديم "bin-ziad" للربط مع "bdr-zyad-mjly"
  if (clean === "bin-ziad") {
    return preGeneratedTenants.find((t) => t.slug === "bdr-zyad-mjly");
  }

  // دعم "client-albadr" للربط مع "albadr-pharma-2026"
  if (clean === "client-albadr") {
    return preGeneratedTenants.find((t) => t.slug === "albadr-pharma-2026");
  }

  return undefined;
}

// ============================================================
// 🔄 طبقة التوافق الرجعي (Backward Compatibility Layer)
// ============================================================

export function getStored200Tenants(): PreGeneratedTenant[] {
  return preGeneratedTenants;
}

export function saveStored200Tenants(_tenants: PreGeneratedTenant[]): void {
  // لا توجد مصفوفات ضخمة للتخزين
}

export function registerSelfServiceTenant(input: RegisterTenantInput): PreGeneratedTenant {
  const timestamp = Date.now();
  const slug = `tenant-${timestamp}`;
  return {
    id: slug,
    slug: slug,
    name: input.nameAr,
    nameAr: input.nameAr,
    nameEn: input.nameEn || "",
    companyNameAr: input.nameAr,
    companyNameEn: input.nameEn || "",
    crNumber: input.crNumber || "",
    commercialReg: input.crNumber || "",
    taxNumber: input.taxNumber || "",
    phone: input.phone || "",
    address: input.address || "",
    city: input.city || "صنعاء",
    industry: input.industry || "تجارة عامة",
    logo: "/logos/default.png",
    masterDomain: `${VERCEL_PRODUCTION_BASE}/?tenant=${slug}`,
    vercelUrl: `${VERCEL_PRODUCTION_BASE}/?tenant=${slug}`,
    status: "ACTIVE",
    databaseNode: "Firebase",
    unlockCode: `MEDO-${timestamp.toString(36).toUpperCase()}`,
    employees: [],
  };
}

export function purgeDummyTenantsLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith("medo_state_company-") ||
          key.startsWith("medo_tenant_company-") ||
          key.includes("client-") ||
          key.includes("enterprise-") ||
          key.includes("pharma-trial"))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}
