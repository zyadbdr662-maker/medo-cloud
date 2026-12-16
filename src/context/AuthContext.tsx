import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { supabase } from "../lib/supabaseClient";

export interface AuthUserSummary {
  id?: string;
  name?: string;
  email?: string;
  role?: string;
  branch?: string;
  tenantSlug?: string;
}

export const TAB_TO_MODULE_KEYS: Record<string, string[]> = {
  // Overview
  DASHBOARD: ["dashboard", "overview", "DASHBOARD"],
  USER_MANUAL: ["overview", "manual", "USER_MANUAL"],
  MEDO_BROCHURE: ["overview", "manual", "MEDO_BROCHURE"],
  INTEGRATED_ERP: ["overview", "erp", "INTEGRATED_ERP"],
  COLLABORATION: ["overview", "collaboration", "COLLABORATION"],

  // Finance & Accounting
  CHART_OF_ACCOUNTS: ["accounting", "finance", "CHART_OF_ACCOUNTS"],
  JOURNAL_ENTRIES: ["accounting", "finance", "JOURNAL_ENTRIES"],
  GENERAL_LEDGER: ["accounting", "finance", "GENERAL_LEDGER"],
  VOUCHERS: ["accounting", "vouchers", "finance", "VOUCHERS"],
  EXPENSES_AND_REVENUES: ["accounting", "finance", "EXPENSES_AND_REVENUES"],
  CASH_AND_BANK: ["accounting", "finance", "cash", "CASH_AND_BANK"],
  CASH_FLOW: ["accounting", "cash_flow", "finance", "CASH_FLOW"],
  FINANCIAL_REPORTS: ["reports", "accounting_reports", "FINANCIAL_REPORTS"],

  // Sales & Receivables
  SALES_RETURNS: ["sales", "pos", "invoices", "SALES_RETURNS"],
  ECOMMERCE: ["sales", "ecommerce", "ECOMMERCE"],
  CUSTOMERS_AR: ["customers", "sales", "ar", "CUSTOMERS_AR"],
  CLIENT_EXCHANGE: ["sales", "exchange", "accounting", "CLIENT_EXCHANGE"],

  // Purchases & Payables
  PURCHASES_RETURNS: ["purchases", "invoices", "PURCHASES_RETURNS"],
  VENDORS_AP: ["suppliers", "vendors", "purchases", "ap", "VENDORS_AP"],

  // Inventory, Assets & CO
  INVENTORY: ["inventory", "stock", "warehouse", "INVENTORY"],
  BRANCH_MANAGEMENT: ["inventory", "branches", "settings", "BRANCH_MANAGEMENT"],
  BRANCHES: ["inventory", "branches", "settings", "dashboard", "BRANCHES"],
  FIXED_ASSETS: ["accounting", "assets", "FIXED_ASSETS"],
  COST_CENTERS: ["accounting", "cost_centers", "COST_CENTERS"],
  COST_ACCOUNTING: ["accounting", "cost_accounting", "COST_ACCOUNTING"],

  // HR & Partnerships
  PARTNERS: ["hr", "partners", "accounting", "PARTNERS"],
  HUMAN_RESOURCES: ["hr", "HUMAN_RESOURCES"],
  TEAM_MANAGEMENT: ["hr", "team", "settings", "TEAM_MANAGEMENT"],

  // System & Admin
  AI_ASSISTANT: ["settings", "ai", "AI_ASSISTANT"],
  CURRENCY_SETTINGS: ["settings", "currency", "accounting", "CURRENCY_SETTINGS"],
  SCHEDULED_BACKUP: ["settings", "backup", "SCHEDULED_BACKUP"],
  CLOUD_SYNC: ["settings", "sync", "CLOUD_SYNC"],
  DATA_MIGRATION: ["settings", "migration", "DATA_MIGRATION"],
  THEME_STUDIO: ["settings", "theme", "THEME_STUDIO"],
  SECURITY_AND_ROLES: ["settings", "security", "SECURITY_AND_ROLES"],
  TRUST_CENTER: ["settings", "security", "TRUST_CENTER"],
  SETTINGS: ["settings", "SETTINGS"],
  LEGAL_DOCUMENTS: ["settings", "legal", "LEGAL_DOCUMENTS"],
  SUBSCRIPTION_BILLING: ["settings", "billing", "admin", "SUBSCRIPTION_BILLING"],
  SUBSCRIPTION_PLANS: ["settings", "billing", "admin", "SUBSCRIPTION_PLANS"],
  SAAS_PLATFORM: ["settings", "admin", "SAAS_PLATFORM"],
  SUPER_ADMIN_SUBSCRIPTIONS: ["settings", "admin", "SUPER_ADMIN_SUBSCRIPTIONS"],
  EXECUTIVE_MASTER_SUITE: ["settings", "admin", "EXECUTIVE_MASTER_SUITE"],
  HUAWEI_CLOUD: ["settings", "sync", "admin", "HUAWEI_CLOUD"],
  ALIBABA_CLOUD: ["settings", "sync", "admin", "ALIBABA_CLOUD"],
  QQ_CLOUD: ["settings", "sync", "admin", "QQ_CLOUD"],
};

export const DEFAULT_ROLE_MODULES: Record<string, string[]> = {
  admin: ["*"],
  cashier: ["pos", "sales", "customers", "inventory"],
  accountant: [
    "dashboard",
    "accounting",
    "reports",
    "sales",
    "purchases",
    "vouchers",
    "customers",
    "suppliers",
  ],
  viewer: ["reports"],
  auditor: ["reports", "accounting"],
  purchaser: ["purchases", "suppliers", "inventory"],
  data_entry: ["purchases", "suppliers", "inventory"],
};

export function normalizeRoleName(role?: string | null): string {
  const upper = String(role || "").trim().toUpperCase();
  if (!upper) return "";

  if (
    ["SYSTEM_ADMIN", "SUPER_ADMIN", "TENANT_ADMIN", "ADMIN", "MANAGER", "OWNER"].includes(
      upper
    )
  ) {
    return "admin";
  }
  if (["CASHIER", "SALES", "POS"].includes(upper)) {
    return "cashier";
  }
  if (upper === "ACCOUNTANT") {
    return "accountant";
  }
  if (upper === "VIEWER") {
    return "viewer";
  }
  if (upper === "AUDITOR") {
    return "auditor";
  }
  if (["PURCHASER", "DATA_ENTRY", "PURCHASES"].includes(upper)) {
    return "purchaser";
  }
  return upper.toLowerCase();
}

export function getDefaultModulesForRole(role?: string | null): string[] {
  const normalized = normalizeRoleName(role);
  if (!normalized) return [];
  return DEFAULT_ROLE_MODULES[normalized] || ["reports"];
}

export function getRoleDisplayNameAr(role?: string | null): string {
  const normalized = normalizeRoleName(role);
  switch (normalized) {
    case "admin":
      return "مدير النظام";
    case "cashier":
      return "مسؤول المبيعات والكاشير";
    case "accountant":
      return "المحاسب المالي";
    case "purchaser":
      return "مسؤول المشتريات";
    case "auditor":
      return "المراجع المالي";
    case "viewer":
      return "مشاهد التقارير";
    default:
      return role ? String(role) : "مستخدم النظام";
  }
}

function parseAllowedModulesValue(rawValue: unknown): string[] | null {
  if (Array.isArray(rawValue)) {
    return rawValue.map((m) => String(m).trim()).filter(Boolean);
  }
  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed.map((m) => String(m).trim()).filter(Boolean);
        }
      } catch {
        // fall through to comma-separated parsing
      }
    }
    return trimmed
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
  }
  return null;
}

export function checkModuleAccess(
  allowedModules: string[],
  moduleOrTab: string,
  role?: string | null
): boolean {
  const normalizedRole = normalizeRoleName(role);
  if (normalizedRole === "admin") return true;

  const list = Array.isArray(allowedModules) ? allowedModules : [];
  const normalizedList = list.map((m) => String(m).trim().toLowerCase());

  if (normalizedList.includes("*") || normalizedList.includes("all")) {
    return true;
  }

  const targetUpper = String(moduleOrTab || "").trim().toUpperCase();
  const targetLower = String(moduleOrTab || "").trim().toLowerCase();

  // Check direct match (case-insensitive)
  if (normalizedList.includes(targetLower)) {
    return true;
  }

  // Check mapped module keys for NavTab IDs
  const mappedKeys = TAB_TO_MODULE_KEYS[targetUpper];
  if (mappedKeys && mappedKeys.length > 0) {
    return mappedKeys.some((key) =>
      normalizedList.includes(String(key).trim().toLowerCase())
    );
  }

  // Alias matching for common route/module checks
  if (targetLower === "pos" && normalizedList.includes("sales")) return true;
  if (targetLower === "sales" && normalizedList.includes("pos")) return true;

  return false;
}

export function resolveActiveTenantSlug(): string {
  if (typeof window === "undefined") return "medo-tech";
  try {
    const params = new URLSearchParams(window.location.search);
    const urlSlug =
      params.get("tenant") || params.get("client") || params.get("company");
    if (urlSlug && urlSlug.trim()) {
      return urlSlug.trim().toLowerCase();
    }
    return (
      localStorage.getItem("medo_active_tenant_slug") ||
      localStorage.getItem("active_tenant") ||
      localStorage.getItem("mdo_active_tenant") ||
      sessionStorage.getItem("medo_tenant_session") ||
      "medo-tech"
    )
      .trim()
      .toLowerCase();
  } catch {
    return "medo-tech";
  }
}

function readStoredAuthContext(): {
  user: AuthUserSummary | null;
  rawRole: string;
  isAuthenticated: boolean;
} {
  if (typeof window === "undefined") {
    return { user: null, rawRole: "", isAuthenticated: false };
  }

  try {
    // 1. Switched role takes top priority when testing roles in-app
    const switchedRaw =
      sessionStorage.getItem("medo_switched_user") ||
      localStorage.getItem("medo_switched_user");
    if (switchedRaw) {
      const parsed = JSON.parse(switchedRaw);
      if (parsed && parsed.role) {
        return {
          user: parsed,
          rawRole: String(parsed.role),
          isAuthenticated: true,
        };
      }
    }

    // 2. URL ?role= parameter (employee direct token link)
    const params = new URLSearchParams(window.location.search);
    const urlRole = params.get("role") || params.get("emp_role");
    if (urlRole && urlRole.trim()) {
      return {
        user: {
          name: params.get("emp_name") || undefined,
          role: urlRole.trim(),
        },
        rawRole: urlRole.trim(),
        isAuthenticated: true,
      };
    }

    // 3. Stored authenticated user from TenantLoginPage / LoginModal
    const authUserRaw = localStorage.getItem("medo_auth_user");
    if (authUserRaw) {
      const parsed = JSON.parse(authUserRaw);
      if (parsed) {
        const role =
          parsed.role ||
          localStorage.getItem("mdo_user_role") ||
          localStorage.getItem("medo_tenant_role") ||
          "";
        return {
          user: parsed,
          rawRole: String(role),
          isAuthenticated: true,
        };
      }
    }

    // 4. Fallback role keys
    const storedRole =
      localStorage.getItem("mdo_user_role") ||
      localStorage.getItem("medo_tenant_role") ||
      "";
    const sessionActive =
      localStorage.getItem("is_tenant_session_active") === "true" ||
      sessionStorage.getItem("medo_erp_auth") === "true";

    if (storedRole || sessionActive) {
      return {
        user: storedRole ? { role: storedRole } : null,
        rawRole: storedRole,
        isAuthenticated: sessionActive || Boolean(storedRole),
      };
    }
  } catch {
    // ignore storage parse errors
  }

  return { user: null, rawRole: "", isAuthenticated: false };
}

export async function fetchAndStoreRolePermissions(
  tenantSlug: string,
  rawRole: string
): Promise<string[]> {
  const cleanSlug = (tenantSlug || "medo-tech").trim().toLowerCase();
  const normalizedRole = normalizeRoleName(rawRole);

  if (!normalizedRole) {
    return [];
  }

  if (normalizedRole === "admin") {
    const adminModules = ["*"];
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("allowed_modules", JSON.stringify(adminModules));
        localStorage.setItem("medo_allowed_modules_role", normalizedRole);
        localStorage.setItem("medo_allowed_modules_tenant", cleanSlug);
      } catch {}
    }
    return adminModules;
  }

  let resolvedModules: string[] | null = null;

  try {
    const { data, error } = await supabase
      .from("role_permissions")
      .select("role_name, allowed_modules")
      .eq("tenant_slug", cleanSlug);

    if (!error && Array.isArray(data) && data.length > 0) {
      const rawLower = String(rawRole || "").trim().toLowerCase();
      const candidateNames = Array.from(
        new Set(
          [
            normalizedRole,
            rawLower,
            normalizedRole === "auditor" ? "viewer" : "",
            normalizedRole === "purchaser" ? "data_entry" : "",
          ].filter(Boolean)
        )
      );

      for (const candidate of candidateNames) {
        const match = data.find(
          (row: any) =>
            String(row?.role_name || "")
              .trim()
              .toLowerCase() === candidate
        );
        const parsedModules = match
          ? parseAllowedModulesValue(match.allowed_modules)
          : null;
        if (parsedModules) {
          resolvedModules = parsedModules;
          break;
        }
      }
    }
  } catch (err) {
    console.warn("Role permissions fetch fallback:", err);
  }

  const finalModules = resolvedModules || getDefaultModulesForRole(rawRole);

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem("allowed_modules", JSON.stringify(finalModules));
      localStorage.setItem("medo_allowed_modules_role", normalizedRole);
      localStorage.setItem("medo_allowed_modules_tenant", cleanSlug);
      window.dispatchEvent(
        new CustomEvent("medo:permissions_updated", {
          detail: {
            role: normalizedRole,
            tenantSlug: cleanSlug,
            allowedModules: finalModules,
          },
        })
      );
    } catch {}
  }

  return finalModules;
}

export function getStoredAllowedModulesForRole(role?: string | null): string[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("allowed_modules");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;

    const cachedRole = localStorage.getItem("medo_allowed_modules_role");
    const requestedNormalized = normalizeRoleName(role);
    if (requestedNormalized && cachedRole && cachedRole !== requestedNormalized) {
      return null;
    }
    return parsed.map((m) => String(m));
  } catch {
    return null;
  }
}

interface AuthContextValue {
  currentUser: AuthUserSummary | null;
  rawRole: string;
  userRole: string;
  allowedModules: string[];
  isLoadingPermissions: boolean;
  isAuthenticated: boolean;
  hasModuleAccess: (moduleOrTab: string, roleOverride?: string) => boolean;
  refreshPermissions: (
    roleOverride?: string,
    tenantOverride?: string
  ) => Promise<string[]>;
  syncRole: (role: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const initial = useMemo(() => readStoredAuthContext(), []);
  const [currentUser, setCurrentUser] = useState<AuthUserSummary | null>(
    initial.user
  );
  const [rawRole, setRawRole] = useState<string>(initial.rawRole);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    initial.isAuthenticated
  );
  const [allowedModules, setAllowedModules] = useState<string[]>(() => {
    const cached = getStoredAllowedModulesForRole(initial.rawRole);
    if (cached) return cached;
    return getDefaultModulesForRole(initial.rawRole);
  });
  const [isLoadingPermissions, setIsLoadingPermissions] = useState<boolean>(
    Boolean(initial.rawRole)
  );
  const rawRoleRef = useRef<string>(initial.rawRole);
  rawRoleRef.current = rawRole;

  const refreshPermissions = useCallback(
    async (roleOverride?: string, tenantOverride?: string): Promise<string[]> => {
      const latest = readStoredAuthContext();
      const effectiveRawRole = roleOverride || latest.rawRole;
      const slug =
        tenantOverride ||
        latest.user?.tenantSlug ||
        resolveActiveTenantSlug();

      if (!roleOverride) {
        setCurrentUser(latest.user);
        setIsAuthenticated(latest.isAuthenticated);
      }
      if (effectiveRawRole) {
        setRawRole(effectiveRawRole);
        rawRoleRef.current = effectiveRawRole;
      }

      if (!effectiveRawRole) {
        setAllowedModules([]);
        setIsLoadingPermissions(false);
        return [];
      }

      setIsLoadingPermissions(true);
      try {
        const modules = await fetchAndStoreRolePermissions(
          slug,
          effectiveRawRole
        );
        setAllowedModules(modules);
        return modules;
      } finally {
        setIsLoadingPermissions(false);
      }
    },
    []
  );

  const syncRole = useCallback(
    (nextRole: string) => {
      const clean = String(nextRole || "").trim();
      if (!clean) return;
      setIsAuthenticated(true);
      const nextNormalized = normalizeRoleName(clean);
      const currentNormalized = normalizeRoleName(rawRoleRef.current);
      if (nextNormalized !== currentNormalized) {
        setRawRole(clean);
        rawRoleRef.current = clean;
        const cached = getStoredAllowedModulesForRole(clean);
        setAllowedModules(cached || getDefaultModulesForRole(clean));
        void refreshPermissions(clean);
      }
    },
    [refreshPermissions]
  );

  useEffect(() => {
    void refreshPermissions();

    const handleSync = () => {
      const latest = readStoredAuthContext();
      setCurrentUser(latest.user);
      setIsAuthenticated(latest.isAuthenticated);
      if (latest.rawRole) {
        setRawRole(latest.rawRole);
        rawRoleRef.current = latest.rawRole;
        const cached = getStoredAllowedModulesForRole(latest.rawRole);
        if (cached) setAllowedModules(cached);
        void refreshPermissions(latest.rawRole);
      } else {
        setRawRole("");
        rawRoleRef.current = "";
        setAllowedModules([]);
      }
    };

    const handlePermissionsEvent = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (detail && Array.isArray(detail.allowedModules)) {
        const eventRole = normalizeRoleName(detail.role);
        const activeNormalized = normalizeRoleName(rawRoleRef.current);
        if (!activeNormalized || !eventRole || eventRole === activeNormalized) {
          setAllowedModules(detail.allowedModules);
        }
      }
    };

    window.addEventListener("storage", handleSync);
    window.addEventListener("tenant_switched", handleSync);
    window.addEventListener("medo:role_changed", handleSync);
    window.addEventListener("medo:permissions_updated", handlePermissionsEvent);
    window.addEventListener("popstate", handleSync);

    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("tenant_switched", handleSync);
      window.removeEventListener("medo:role_changed", handleSync);
      window.removeEventListener(
        "medo:permissions_updated",
        handlePermissionsEvent
      );
      window.removeEventListener("popstate", handleSync);
    };
  }, [refreshPermissions]);

  const userRole = useMemo(() => normalizeRoleName(rawRole), [rawRole]);

  const hasModuleAccess = useCallback(
    (moduleOrTab: string, roleOverride?: string) => {
      const effectiveRole = roleOverride || rawRole;
      const effectiveNorm = normalizeRoleName(effectiveRole);
      if (!effectiveNorm) return false;
      if (effectiveNorm === "admin") return true;

      // If roleOverride differs from current context role, check cached/default for that role
      const modulesToUse =
        roleOverride && effectiveNorm !== userRole
          ? getStoredAllowedModulesForRole(effectiveRole) ||
            getDefaultModulesForRole(effectiveRole)
          : allowedModules;

      return checkModuleAccess(modulesToUse, moduleOrTab, effectiveRole);
    },
    [allowedModules, rawRole, userRole]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      currentUser,
      rawRole,
      userRole,
      allowedModules,
      isLoadingPermissions,
      isAuthenticated,
      hasModuleAccess,
      refreshPermissions,
      syncRole,
    }),
    [
      currentUser,
      rawRole,
      userRole,
      allowedModules,
      isLoadingPermissions,
      isAuthenticated,
      hasModuleAccess,
      refreshPermissions,
      syncRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    const fallback = readStoredAuthContext();
    const fallbackModules =
      getStoredAllowedModulesForRole(fallback.rawRole) ||
      getDefaultModulesForRole(fallback.rawRole);
    return {
      currentUser: fallback.user,
      rawRole: fallback.rawRole,
      userRole: normalizeRoleName(fallback.rawRole),
      allowedModules: fallbackModules,
      isLoadingPermissions: false,
      isAuthenticated: fallback.isAuthenticated,
      hasModuleAccess: (moduleOrTab: string, roleOverride?: string) =>
        checkModuleAccess(
          roleOverride
            ? getStoredAllowedModulesForRole(roleOverride) ||
              getDefaultModulesForRole(roleOverride)
            : fallbackModules,
          moduleOrTab,
          roleOverride || fallback.rawRole
        ),
      refreshPermissions: async (roleOverride?: string, tenantOverride?: string) =>
        fetchAndStoreRolePermissions(
          tenantOverride || resolveActiveTenantSlug(),
          roleOverride || fallback.rawRole
        ),
      syncRole: () => {},
    };
  }
  return ctx;
}
