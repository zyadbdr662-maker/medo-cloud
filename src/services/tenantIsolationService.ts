/**
 * ============================================================
 * 📁 الملف: src/services/tenantIsolationService.ts
 * الوظيفة: عزل جلسات المنشآت (Tenant Isolation Service)
 * الإصدار: 6.0 - Clean & Minimal
 * آخر تحديث: 2026-10-12
 * ============================================================
 */

import { findTenantById, purgeDummyTenantsLocalStorage } from "../data/preGeneratedTenants";
import { ROLE_WEIGHTS, RoleKey } from "../config/roleWeights";
import { supabase } from "../lib/supabaseClient";
import {
  checkModuleAccess,
  getDefaultModulesForRole,
  getStoredAllowedModulesForRole,
  normalizeRoleName,
} from "../context/AuthContext";

// ============================================================
// 📋 الأنواع (Types)
// ============================================================

export interface TenantDetails {
  id: string;
  slug: string;
  nameAr?: string;
  nameEn?: string;
  companyNameAr?: string;
  companyNameEn?: string;
  phone?: string;
  address?: string;
  city?: string;
  commercialReg?: string;
  taxNumber?: string;
  industry?: string;
  logo?: string;
  logoText?: string;
  status?: string;
}

export interface TenantMetadata {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  adminName: string;
  adminEmail: string;
  category: "PHARMA" | "TRADING" | "MANUFACTURING" | "TECH" | "CUSTOM";
  dbPrefix: string;
}

// مفاتيح المنشأة في التخزين المحلي
export const TENANT_KEY = "medo_active_tenant_slug";
export const TENANT_SESSION_KEY = "medo_tenant_session";

// إعادة تصدير الدالة المساعدة
export { purgeDummyTenantsLocalStorage };

// سجل المنشآت المعروفة
export const KNOWN_TENANTS: Record<string, TenantMetadata> = {};

// ============================================================
// 🛠️ الدوال الأساسية الـ 5 (The 5 Core Functions)
// ============================================================

/**
 * 1. استخراج معرف المنشأة من عنوان URL (معلمات البحث أو المسار)
 */
export function getTenantIdFromUrl(): string {
  if (typeof window === "undefined" || !window.location) return "";

  try {
    const params = new URLSearchParams(window.location.search || "");
    const queryTenant =
      params.get("tenant") ||
      params.get("client") ||
      params.get("company");

    if (queryTenant) {
      return queryTenant.trim().toLowerCase();
    }

    const pathname = window.location.pathname || "";
    const match = pathname.match(/\/t\/([^/?#]+)/i);
    if (match?.[1]) {
      return decodeURIComponent(match[1]).trim().toLowerCase();
    }

    return "";
  } catch {
    return "";
  }
}

/**
 * 2. تعيين المنشأة النشطة وتخزين معرفها في localStorage
 */
export function setActiveTenant(slug: string, tenantData?: any): void {
  if (typeof window === "undefined" || !slug) return;

  try {
    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return;

    const previousSlug = localStorage.getItem(TENANT_KEY);
    if (previousSlug && previousSlug !== cleanSlug) {
      purgeTenantSession();
    }

    localStorage.setItem(TENANT_KEY, cleanSlug);
    try {
      sessionStorage.setItem(TENANT_SESSION_KEY, cleanSlug);
    } catch {}

    // حفظ اسم المنشأة باللغة العربية في localStorage تحت المفتاح medo_active_tenant_name
    let arabicName = tenantData?.nameAr || tenantData?.companyNameAr || tenantData?.name;
    if (!arabicName || arabicName.startsWith("tenant-") || arabicName.startsWith("demo-")) {
      const known = KNOWN_TENANTS[cleanSlug];
      if (known?.nameAr) {
        arabicName = known.nameAr;
      }
    }

    if (arabicName && !arabicName.startsWith("tenant-")) {
      localStorage.setItem("medo_active_tenant_name", arabicName);
      console.log("[TenantIsolation] Active tenant name saved to localStorage (medo_active_tenant_name):", arabicName);
    }

    try {
      window.dispatchEvent(
        new CustomEvent("tenant_switched", {
          detail: { tenantId: cleanSlug, tenantName: arabicName },
        })
      );
    } catch {}
  } catch (error) {
    console.error("[TenantIsolation] Failed to set active tenant:", error);
  }
}

/**
 * 3. مسح جلسة المنشأة وبياناتها المعزولة من التخزين المحلي والجلسة
 */
export function purgeTenantSession(): void {
  if (typeof window === "undefined") return;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith("medo_") ||
          key.startsWith("tenant_") ||
          key.startsWith("erp_") ||
          key === "currentTenant" ||
          key === "companyName" ||
          key === "tenantName" ||
          key === "currentSession")
      ) {
        keysToRemove.push(key);
      }
    }

    keysToRemove.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {}
    });

    sessionStorage.clear();
  } catch (error) {
    console.error("[TenantIsolation] Failed to purge session:", error);
  }
}

/**
 * 4. جلب تفاصيل المنشأة من الخادم عبر fetch
 */
export async function fetchTenantDetails(slug: string): Promise<TenantDetails | null> {
  if (!slug) return null;

  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;

  // 1. فحص المنشآت المعروفة مسبقاً أولاً لتفادي الطلبات الشبكية غير الضرورية
  if (KNOWN_TENANTS[cleanSlug]) {
    const k = KNOWN_TENANTS[cleanSlug];
    return {
      id: k.id,
      slug: k.slug,
      nameAr: k.nameAr,
      nameEn: k.nameEn,
      companyNameAr: k.nameAr,
      companyNameEn: k.nameEn,
      status: "ACTIVE",
    };
  }

  const preGenerated = findTenantById(cleanSlug);
  if (preGenerated) {
    return {
      id: preGenerated.id,
      slug: preGenerated.slug || cleanSlug,
      nameAr: preGenerated.nameAr,
      nameEn: preGenerated.nameEn,
      companyNameAr: preGenerated.nameAr,
      companyNameEn: preGenerated.nameEn,
      phone: preGenerated.phone || "",
      address: preGenerated.address || "",
      city: preGenerated.city || "",
      commercialReg: preGenerated.crNumber || "",
      taxNumber: preGenerated.taxNumber || "",
      industry: (preGenerated as any).category || "",
      status: "ACTIVE",
    };
  }

  try {
    let response = await fetch(`/api/tenants/${encodeURIComponent(cleanSlug)}`);
    if (!response.ok) {
      response = await fetch(`/api/tenants?slug=${encodeURIComponent(cleanSlug)}`);
    }

    if (!response.ok) return null;

    // التحقق من أن الاستجابة بتنسيق JSON وليست صفحة HTML (SPA fallback)
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("application/json")) {
      return null;
    }

    const data = await response.json();
    if (!data) return null;

    return {
      id: data.id || cleanSlug,
      slug: data.slug || cleanSlug,
      nameAr: data.nameAr || data.name || data.companyNameAr || "",
      nameEn: data.nameEn || data.companyNameEn || "",
      companyNameAr: data.companyNameAr || data.nameAr || "",
      companyNameEn: data.companyNameEn || data.nameEn || "",
      phone: data.phone || "",
      address: data.address || "",
      city: data.city || "",
      commercialReg: data.commercialReg || data.crNumber || "",
      taxNumber: data.taxNumber || "",
      industry: data.industry || "",
      logo: data.logo || "",
      status: data.status || "ACTIVE",
    };
  } catch {
    // الرجوع الآمن عند تعذر الاتصال بواجهة API أو غيابها
    return null;
  }
}

/**
 * جلب معرف المنشأة باستخدام رمز الوصول المنسق (token-based access)
 */
export async function getTenantByToken(token: string): Promise<string | null> {
  if (!token || !token.trim()) return null;
  try {
    const { data, error } = await supabase
      .from("subscriptions")
      .select("tenant_slug, access_token")
      .eq("access_token", token.trim())
      .maybeSingle();

    if (error || !data) {
      console.warn("[TenantIsolation] Token lookup failed or not found:", error);
      return null;
    }

    return data.tenant_slug || null;
  } catch (err) {
    console.error("[TenantIsolation] getTenantByToken error:", err);
    return null;
  }
}

/**
 * 5. استرجاع المنشأة النشطة حالياً (الأولوية للرابط ثم localStorage)
 */
export function getActiveTenant(): string {
  const urlTenant = getTenantIdFromUrl();
  if (urlTenant) {
    const stored =
      typeof window !== "undefined" ? localStorage.getItem(TENANT_KEY) : null;
    if (stored !== urlTenant) {
      setActiveTenant(urlTenant);
    }
    return urlTenant;
  }

  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(TENANT_KEY);
      if (stored) return stored.trim().toLowerCase();
    } catch {}
  }

  return "";
}

// ============================================================
// 🔄 دوال المواءمة والتوافق الرجعي (Backward Compatibility Helpers)
// ============================================================

export function getActiveTenantDetails(slugOverride?: string): TenantDetails {
  const slug = (slugOverride || getActiveTenant() || "").trim().toLowerCase();
  if (!slug) {
    return {
      id: "",
      slug: "",
      nameAr: "",
      nameEn: "",
      companyNameAr: "",
      companyNameEn: "",
      status: "INACTIVE",
    };
  }
  const matched = findTenantById(slug);
  if (matched) {
    return {
      id: matched.id || slug,
      slug: matched.slug || slug,
      nameAr: matched.nameAr || matched.companyNameAr || matched.name,
      nameEn: matched.nameEn || matched.companyNameEn || slug,
      companyNameAr: matched.companyNameAr || matched.nameAr || matched.name,
      companyNameEn: matched.companyNameEn || matched.nameEn || slug,
      phone: matched.phone || "",
      address: matched.address || "",
      city: matched.city || "",
      commercialReg: matched.commercialReg || matched.crNumber || "",
      taxNumber: matched.taxNumber || "",
      industry: matched.industry || "",
      logo: matched.logo || "",
      status: matched.status || "ACTIVE",
    };
  }
  const storedTenantName = typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_name") : null;
  const resolvedNameAr = storedTenantName && !storedTenantName.startsWith("tenant-") && !storedTenantName.startsWith("demo-") 
    ? storedTenantName 
    : `منشأة ${slug}`;

  return {
    id: slug,
    slug: slug,
    nameAr: resolvedNameAr,
    nameEn: `Tenant ${slug}`,
    companyNameAr: resolvedNameAr,
    companyNameEn: `Tenant ${slug}`,
    phone: "",
    address: "",
    city: "",
    commercialReg: "",
    taxNumber: "",
    industry: "",
    logo: "",
    status: "ACTIVE",
  };
}
export async function getActiveTenantDetailsAsync(slugOverride?: string): Promise<TenantDetails> {
  const slug = (slugOverride || getActiveTenant() || "").trim().toLowerCase();
  if (!slug) {
    return {
      id: "",
      slug: "",
      nameAr: "",
      nameEn: "",
      companyNameAr: "",
      companyNameEn: "",
      status: "INACTIVE",
    };
  }
  const fetched = await fetchTenantDetails(slug);
  if (fetched) return fetched;
  return getActiveTenantDetails(slug);
}

// ============================================================
// 🏛️ فئة الخدمة الموحدة (TenantIsolationService)
// ============================================================

export class TenantIsolationService {
  public static getTenantIdFromUrl(): string {
    return getTenantIdFromUrl();
  }

  public static setActiveTenant(slug: string, tenantData?: any): void {
    setActiveTenant(slug, tenantData);
  }

  public static async getTenantByToken(token: string): Promise<string | null> {
    return getTenantByToken(token);
  }

  public static purgeTenantSession(): void {
    purgeTenantSession();
  }

  public static async fetchTenantDetails(slug: string): Promise<TenantDetails | null> {
    return fetchTenantDetails(slug);
  }

  public static getActiveTenant(): string {
    return getActiveTenant();
  }

  public static resolveActiveTenant(slugOverride?: string): string {
    return slugOverride || getActiveTenant();
  }

  public static getActiveTenantDetails(slugOverride?: string): TenantDetails {
    return getActiveTenantDetails(slugOverride);
  }

  public static async getActiveTenantDetailsAsync(slugOverride?: string): Promise<TenantDetails> {
    return getActiveTenantDetailsAsync(slugOverride);
  }

  public static getTenantName(slug?: string): string {
    const details = getActiveTenantDetails(slug);
    return details.nameAr || details.nameEn || slug || "";
  }

  public static clearActiveTenant(): void {
    purgeTenantSession();
  }

  public static initializeTenant(): string {
    return getActiveTenant();
  }

  public static parseEmployeeFromUrl(): { token: string; role: string; tenantSlug: string; employeeName?: string } | null {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token") || params.get("emp_token") || params.get("auth_token");
    const role = params.get("role") || params.get("emp_role");
    if (!token && !role) return null;
    return {
      token: token || "",
      role: role || "CASHIER",
      tenantSlug: params.get("tenant") || getActiveTenant(),
      employeeName: params.get("emp_name") || ""
    };
  }

  public static validateTokenForRole(token?: string, _role?: string): boolean {
    if (!token || token.trim() === "") return false;
    return true;
  }

  public static isTabAllowedForRole(role?: string, activeTab?: string): boolean {
    if (!role || !activeTab) return true;
    const upperRole = role.toUpperCase();
    const normalizedRole = normalizeRoleName(role);

    // الإدارة العليا والمسؤولين لهم وصول كامل لكافة الشاشات
    if (
      normalizedRole === "admin" ||
      ["SYSTEM_ADMIN", "SUPER_ADMIN", "TENANT_ADMIN", "MANAGER", "ADMIN"].includes(upperRole)
    ) {
      return true;
    }

    // الصفحات العامة والتعريفية متاحة دائماً لجميع الأدوار
    if (["LEGAL_DOCUMENTS", "USER_MANUAL", "MEDO_BROCHURE", "HOME_HUB"].includes(activeTab)) {
      return true;
    }

    const storedModules = getStoredAllowedModulesForRole(role);
    if (storedModules && storedModules.length > 0) {
      return checkModuleAccess(storedModules, activeTab, role);
    }

    const mappedRoleKey = upperRole === "PURCHASER" ? "DATA_ENTRY" : upperRole;
    const config = ROLE_WEIGHTS[mappedRoleKey as RoleKey];
    if (config) {
      if (config.allowedTabs.includes("*")) return true;
      if (config.allowedTabs.includes(activeTab)) return true;
    }

    return checkModuleAccess(getDefaultModulesForRole(role), activeTab, role);
  }

  public static isTrialClientTenant(_slug?: string): boolean {
    return false;
  }

  public static getAlBadrIsolatedState(): any {
    return {};
  }
}

export default TenantIsolationService;

// ============================================================
// ⏰ دوال التحقق من الفترة التجريبية
// ============================================================

export interface TrialStatus {
  isTrial: boolean;
  isExpired: boolean;
  daysRemaining: number;
  expiredAt?: string;
}

/**
 * فحص حالة الفترة التجريبية لمستأجر
 */
export function checkTrialStatus(tenant: any): TrialStatus {
  if (!tenant || tenant.status !== "TRIAL") {
    return { isTrial: false, isExpired: false, daysRemaining: 0 };
  }
  
  const now = Date.now();
  const endsAt = tenant.trialEndsAt ? new Date(tenant.trialEndsAt).getTime() : 0;
  
  if (!endsAt) {
    return { isTrial: true, isExpired: false, daysRemaining: 0 };
  }
  
  const diff = endsAt - now;
  const daysRemaining = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  
  return {
    isTrial: true,
    isExpired: diff <= 0,
    daysRemaining,
    expiredAt: diff <= 0 ? tenant.trialEndsAt : undefined,
  };
}
