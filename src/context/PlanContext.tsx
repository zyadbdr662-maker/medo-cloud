import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { sharedSupabaseClient as supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { getAppByRoute, getSessionKeys } from "../config/appRegistry";
import {
  PlanType,
  PlanConfig,
  PlanDynamicOverride,
  TenantModuleOverrides,
  PLANS_CONFIG,
  normalizePlanKey,
  getEffectivePlanConfig,
  getPlanOverridesFromStorage,
  savePlanOverridesToStorage,
  getTenantOverridesFromStorage,
  saveTenantOverridesToStorage,
  isTabAllowedByPlan,
  getMinimumPlanRequiredForTab,
} from "../config/plans";
import { fetchTenantPointsBalance, PLAN_FUE_QUOTA } from "../services/fuePointsService";

export type { PlanType };

export type SubscriptionStatus = "ACTIVE" | "TRIAL" | "EXPIRED" | "SUSPENDED";

export interface PlanContextType {
  // بيانات الاشتراك
  plan: PlanType;
  status: SubscriptionStatus;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt: string | null;
  trialDaysRemaining: number;
  isLoading: boolean;
  tenantSlug: string;
  maxPoints: number;
  usedPoints: number;
  currentPoints: number;
  fueMaxPoints: number;
  isLowPoints: boolean;
  tenantModuleOverrides: TenantModuleOverrides | null;
  currentPlanConfig: PlanConfig;
  planOverrides: Record<string, PlanDynamicOverride>;

  // دوال المزامنة
  refreshSubscription: () => Promise<void>;
  refreshPlanConfigurations: () => Promise<void>;
  refreshPoints: () => Promise<void>;
  getPlanConfig: (targetPlan: PlanType | string) => PlanConfig;
  updatePlan: (newPlan: PlanType, newStatus?: SubscriptionStatus, newTrialEndsAt?: string) => Promise<boolean>;

  // 🔒 دوال الأقفال
  isTabUnlocked: (tabId: string) => boolean;
  getMinimumPlanForTab: (tabId: string) => PlanType;

  // حالة نافذة الترقية
  isUpgradeModalOpen: boolean;
  openUpgradeModal: (targetPlan?: PlanType, featureName?: string) => void;
  closeUpgradeModal: () => void;
  targetPlanForUpgrade: PlanType | null;
  lockedFeatureName: string | null;
}

export const PlanContext = createContext<PlanContextType | undefined>(undefined);

const getSubAppStorageKey = (): string | null => {
  if (typeof window === "undefined") return null;
  const app = getAppByRoute(window.location.pathname || "/");
  if (!app || app.key === "tenant") return null;
  return getSessionKeys(app.key).tenant;
};

const resolveTenantSlug = (): string => {
  if (typeof window !== "undefined") {
    const subAppKey = getSubAppStorageKey();
    if (subAppKey) {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlSlug = (params.get("tenant") || params.get("client") || "").trim().toLowerCase();
        if (urlSlug) return urlSlug;
        const storedSub = (
          localStorage.getItem(subAppKey) ||
          sessionStorage.getItem(subAppKey) ||
          ""
        )
          .trim()
          .toLowerCase();
        return storedSub;
      } catch {
        return "";
      }
    }
  }
  try {
    const slug = TenantIsolationService.getActiveTenant();
    if (slug) return slug.trim().toLowerCase();
  } catch {}
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("medo_active_tenant_slug");
    if (stored) return stored.trim().toLowerCase();
  }
  return "medo-tech";
};

const calculateDaysRemaining = (endsAtString?: string | null): number => {
  if (!endsAtString) return 0;
  try {
    const ends = new Date(endsAtString).getTime();
    const diff = ends - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  } catch {
    return 0;
  }
};

export const PlanProvider: React.FC<{
  children: React.ReactNode;
  defaultCompanyName?: string;
  tenantSlug?: string;
  branchId?: string;
}> = ({ children, tenantSlug: propTenantSlug }) => {
  const [tenantSlug, setTenantSlug] = useState<string>(() =>
    propTenantSlug && propTenantSlug.trim() ? propTenantSlug.trim().toLowerCase() : resolveTenantSlug()
  );
  useEffect(() => {
    const clean = (propTenantSlug || "").trim().toLowerCase();
    if (clean && clean !== tenantSlug) {
      setTenantSlug(clean);
    }
  }, [propTenantSlug, tenantSlug]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [plan, setPlan] = useState<PlanType>(() => {
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem("medo_plan_type") as PlanType;
      if (cached && ["SHOP", "TRIAL", "BASIC", "PRO", "ENTERPRISE"].includes(cached)) return cached;
    }
    return "TRIAL";
  });

  const [status, setStatus] = useState<SubscriptionStatus>(() => {
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem("medo_subscription_status");
      if (cached) {
        if (cached.trim().startsWith("{")) {
          try {
            const parsed = JSON.parse(cached);
            return parsed?.active ? "ACTIVE" : "EXPIRED";
          } catch {
            return "TRIAL";
          }
        }
        return cached as SubscriptionStatus;
      }
    }
    return "TRIAL";
  });

  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(() => {
    if (typeof window !== "undefined") return localStorage.getItem("medo_trial_ends_at");
    return null;
  });

  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem("medo_trial_ends_at");
      if (cached) return calculateDaysRemaining(cached);
    }
    return 14;
  });

  const [maxPoints, setMaxPoints] = useState<number>(PLANS_CONFIG.TRIAL.maxPoints || 1000);
  const [usedPoints] = useState<number>(0);
  const [currentPoints, setCurrentPoints] = useState<number>(1000);
  const [fueMaxPoints, setFueMaxPoints] = useState<number>(PLAN_FUE_QUOTA[plan] || 1000);
  const [tenantModuleOverrides, setTenantModuleOverrides] = useState<TenantModuleOverrides | null>(() =>
    getTenantOverridesFromStorage(resolveTenantSlug())
  );
  const [planOverrides, setPlanOverrides] = useState<Record<string, PlanDynamicOverride>>(() =>
    getPlanOverridesFromStorage()
  );

  // 🔒 حالة نافذة الترقية
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [targetPlanForUpgrade, setTargetPlanForUpgrade] = useState<PlanType | null>(null);
  const [lockedFeatureName, setLockedFeatureName] = useState<string | null>(null);

  const getPlanConfig = useCallback(
    (targetPlan: PlanType | string): PlanConfig => {
      return getEffectivePlanConfig(targetPlan, planOverrides);
    },
    [planOverrides]
  );

  // 🔒 دوال الأقفال (تشمل تخصيصات المنشأة الفردية)
  const isTabUnlocked = useCallback(
    (tabId: string): boolean => {
      return isTabAllowedByPlan(plan, tabId, planOverrides, tenantModuleOverrides);
    },
    [plan, planOverrides, tenantModuleOverrides]
  );

  const getMinimumPlanForTab = useCallback(
    (tabId: string): PlanType => {
      return getMinimumPlanRequiredForTab(tabId, planOverrides);
    },
    [planOverrides]
  );

  const refreshPlanConfigurations = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("plan_configurations")
        .select("plan_type, allowed_modules, terms, updated_at");

      if (error) {
        if (error.code !== "42P01") {
          console.warn("[PlanContext] plan_configurations fetch warning:", error.message);
        }
        return;
      }

      if (Array.isArray(data) && data.length > 0) {
        const nextOverrides: Record<string, PlanDynamicOverride> = {};
        data.forEach((row: any) => {
          const key = normalizePlanKey(row.plan_type);
          nextOverrides[key] = {
            plan_type: key,
            allowed_modules: Array.isArray(row.allowed_modules) ? row.allowed_modules : undefined,
            terms: typeof row.terms === "string" ? row.terms : undefined,
            updated_at: row.updated_at,
          };
        });
        setPlanOverrides(nextOverrides);
        savePlanOverridesToStorage(nextOverrides);
      }
    } catch (err) {
      console.warn("[PlanContext] refreshPlanConfigurations warning:", err);
    }
  }, []);

  const openUpgradeModal = useCallback((targetPlan?: PlanType, featureName?: string) => {
    setTargetPlanForUpgrade(targetPlan || "PRO");
    setLockedFeatureName(featureName || null);
    setIsUpgradeModalOpen(true);
  }, []);

  const closeUpgradeModal = useCallback(() => {
    setIsUpgradeModalOpen(false);
    setTargetPlanForUpgrade(null);
    setLockedFeatureName(null);
  }, []);

  const refreshPoints = useCallback(async (slugOverride?: string, planOverride?: PlanType | string) => {
    const activeSlug = (slugOverride || tenantSlug || resolveTenantSlug()).trim().toLowerCase();
    if (!activeSlug) return;
    const balance = await fetchTenantPointsBalance(activeSlug, planOverride || plan);
    setCurrentPoints(balance.currentPoints);
    setFueMaxPoints(balance.maxPoints);
  }, [tenantSlug, plan]);

  // مزامنة Supabase
  const syncWithSupabase = useCallback(async (slugToSync?: string) => {
    const cleanPropSlug = (propTenantSlug || "").trim().toLowerCase();
    const currentSlug = (slugToSync || cleanPropSlug || resolveTenantSlug()).trim().toLowerCase();
    setTenantSlug(currentSlug);
    if (!currentSlug) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);

    let resolvedEffectivePlan: PlanType = plan;

    try {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("tenant_slug", currentSlug)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.warn("[PlanContext] Supabase error:", error.message);
      } else if (data) {
        const dbPlan = normalizePlanKey(data.plan_type);
        const rawDbStatus = String(data.status || "TRIAL").toUpperCase();
        const dbStatus = (rawDbStatus === "ACTIVE" || rawDbStatus === "TRIAL" || rawDbStatus === "EXPIRED" || rawDbStatus === "CANCELLED"
          ? rawDbStatus
          : "TRIAL") as SubscriptionStatus;
        const dbEndsAt = data.end_date || data.expires_at || data.trial_ends_at || null;
        const dbMaxPoints = data.max_points || PLANS_CONFIG[dbPlan]?.maxPoints || 1000;

        // التحقق من انتهاء الصلاحية
        const isExpired = dbEndsAt ? new Date(dbEndsAt) < new Date() : false;
        const isActiveSub = !isExpired && rawDbStatus === "ACTIVE";
        const effectivePlan = !isActiveSub ? "TRIAL" : dbPlan;
        resolvedEffectivePlan = effectivePlan;

        setPlan(effectivePlan);
        setStatus(isActiveSub ? "ACTIVE" : isExpired ? "EXPIRED" : dbStatus);
        setTrialEndsAt(dbEndsAt);
        setTrialDaysRemaining(calculateDaysRemaining(dbEndsAt));
        setMaxPoints(dbMaxPoints);

        localStorage.setItem("medo_plan_type", effectivePlan);
        const subStatusJson = {
          active: isActiveSub,
          planId: isActiveSub ? String(data.plan_id || dbPlan) : null,
          endDate: dbEndsAt,
          daysLeft: isActiveSub ? calculateDaysRemaining(dbEndsAt) : 0,
        };
        localStorage.setItem("medo_subscription_status", JSON.stringify(subStatusJson));
        window.dispatchEvent(new CustomEvent("medo:subscription_updated", { detail: subStatusJson }));
        if (dbEndsAt) localStorage.setItem("medo_trial_ends_at", dbEndsAt);
      }

      // جلب تخصيصات المنشأة (module_overrides) ورصيد النقاط (current_points)
      try {
        const { data: tenantRow, error: tenantErr } = await supabase
          .from("tenants")
          .select("module_overrides, current_points, plan_type")
          .eq("tenant_slug", currentSlug)
          .maybeSingle();

        if (!tenantErr && tenantRow) {
          const rawOverrides = (tenantRow as any).module_overrides;
          const normalizedOverrides: TenantModuleOverrides | null =
            rawOverrides && typeof rawOverrides === "object"
              ? {
                  ADD: Array.isArray(rawOverrides.ADD) ? rawOverrides.ADD : [],
                  REMOVE: Array.isArray(rawOverrides.REMOVE) ? rawOverrides.REMOVE : [],
                }
              : null;
          setTenantModuleOverrides(normalizedOverrides);
          saveTenantOverridesToStorage(currentSlug, normalizedOverrides);

          const tenantPlan = normalizePlanKey((tenantRow as any).plan_type || resolvedEffectivePlan);
          const ptsBalance = await fetchTenantPointsBalance(currentSlug, tenantPlan);
          setCurrentPoints(ptsBalance.currentPoints);
          setFueMaxPoints(ptsBalance.maxPoints);
        } else {
          setTenantModuleOverrides(getTenantOverridesFromStorage(currentSlug));
          const ptsBalance = await fetchTenantPointsBalance(currentSlug, resolvedEffectivePlan);
          setCurrentPoints(ptsBalance.currentPoints);
          setFueMaxPoints(ptsBalance.maxPoints);
        }
      } catch {
        setTenantModuleOverrides(getTenantOverridesFromStorage(currentSlug));
        const ptsBalance = await fetchTenantPointsBalance(currentSlug, resolvedEffectivePlan);
        setCurrentPoints(ptsBalance.currentPoints);
        setFueMaxPoints(ptsBalance.maxPoints);
      }
    } catch (err) {
      console.error("[PlanContext] sync error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [plan, propTenantSlug]);

  const updatePlan = async (
    newPlan: PlanType,
    newStatus: SubscriptionStatus = "ACTIVE",
    newTrialEndsAt?: string
  ): Promise<boolean> => {
    const currentSlug = tenantSlug || resolveTenantSlug();
    try {
      const startIso = new Date().toISOString();
      const endsAt = newTrialEndsAt || trialEndsAt || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const { error } = await supabase
        .from("subscriptions")
        .upsert({
          tenant_slug: currentSlug,
          plan_type: newPlan,
          status: newStatus,
          start_date: startIso,
          end_date: endsAt,
          expires_at: endsAt,
          trial_ends_at: endsAt,
        }, { onConflict: "tenant_slug" });

      if (error) return false;

      setPlan(newPlan);
      setStatus(newStatus);
      setTrialEndsAt(endsAt);
      setTrialDaysRemaining(calculateDaysRemaining(endsAt));

      localStorage.setItem("medo_plan_type", newPlan);
      localStorage.setItem("medo_subscription_status", newStatus);
      localStorage.setItem("medo_trial_ends_at", endsAt);

      window.dispatchEvent(new CustomEvent("medo:plan_updated", {
        detail: { tenantSlug: currentSlug, plan: newPlan, status: newStatus }
      }));

      return true;
    } catch {
      return false;
    }
  };

  useEffect(() => {
    syncWithSupabase();
    refreshPlanConfigurations();
    const handleTenantSwitch = (e: any) => {
      const switchedSlug = e?.detail?.tenantId || e?.detail?.slug || resolveTenantSlug();
      syncWithSupabase(switchedSlug);
    };
    const handlePlanConfigUpdated = (e: any) => {
      const incoming = e?.detail?.overrides;
      if (incoming && typeof incoming === "object") {
        setPlanOverrides(incoming);
      } else {
        setPlanOverrides(getPlanOverridesFromStorage());
        refreshPlanConfigurations();
      }
    };
    const handlePointsUpdated = (e: any) => {
      const target = String(e?.detail?.tenantSlug || "").trim().toLowerCase();
      const active = resolveTenantSlug();
      if (!target || target === active) {
        if (typeof e?.detail?.currentPoints === "number") {
          setCurrentPoints(Math.max(0, e.detail.currentPoints));
        }
        if (typeof e?.detail?.maxPoints === "number" && e.detail.maxPoints > 0) {
          setFueMaxPoints(e.detail.maxPoints);
        }
      }
    };
    const handleTenantOverridesUpdated = (e: any) => {
      const target = String(e?.detail?.tenantSlug || "").trim().toLowerCase();
      const active = resolveTenantSlug();
      if (!target || target === active) {
        if (e?.detail?.overrides) {
          setTenantModuleOverrides(e.detail.overrides);
          saveTenantOverridesToStorage(active, e.detail.overrides);
        } else {
          setTenantModuleOverrides(getTenantOverridesFromStorage(active));
        }
      }
    };

    window.addEventListener("tenant_switched", handleTenantSwitch);
    window.addEventListener("storage", handleTenantSwitch);
    window.addEventListener("medo:plan_configs_updated", handlePlanConfigUpdated);
    window.addEventListener("medo:points_updated", handlePointsUpdated);
    window.addEventListener("medo:tenant_overrides_updated", handleTenantOverridesUpdated);
    return () => {
      window.removeEventListener("tenant_switched", handleTenantSwitch);
      window.removeEventListener("storage", handleTenantSwitch);
      window.removeEventListener("medo:plan_configs_updated", handlePlanConfigUpdated);
      window.removeEventListener("medo:points_updated", handlePointsUpdated);
      window.removeEventListener("medo:tenant_overrides_updated", handleTenantOverridesUpdated);
    };
  }, [syncWithSupabase, refreshPlanConfigurations]);

  // ✅ جلب الباقة الحقيقية من Supabase عند تحميل التطبيق
  useEffect(() => {
    const fetchRealPlan = async () => {
      try {
        // جلب معرف المنشأة الحالية
        const cleanPropSlug = (propTenantSlug || "").trim().toLowerCase();
        const activeSlug = cleanPropSlug || resolveTenantSlug();
        if (!activeSlug) return;
        
        // جلب الاشتراك من Supabase
        const { data, error } = await supabase
          .from("subscriptions")
          .select("plan_type, status, expires_at")
          .eq("tenant_slug", activeSlug)
          .maybeSingle();

        if (data && !error) {
          // التحقق من تاريخ الانتهاء
          const isExpired = data.expires_at ? new Date(data.expires_at) < new Date() : false;
          const isSubApp = Boolean(getSubAppStorageKey());
          
          if (isExpired || data.status !== "ACTIVE") {
            setPlan("TRIAL"); // أو EXPIRED
            setStatus(data.status as any || "TRIAL");
            if (!isSubApp) {
              localStorage.setItem("medo_plan_type", "TRIAL");
              localStorage.setItem("medo_subscription_status", data.status || "TRIAL");
            }
          } else {
            const validPlan = normalizePlanKey(data.plan_type);
            setPlan(validPlan); // تعيين الباقة (PRO أو ENTERPRISE)
            setStatus("ACTIVE");
            if (!isSubApp) {
              localStorage.setItem("medo_plan_type", validPlan);
              localStorage.setItem("medo_subscription_status", "ACTIVE");
            }
          }
        }
      } catch (err) {
        console.warn("Failed to fetch real plan:", err);
      }
    };

    fetchRealPlan();
  }, [propTenantSlug]);

  // حارس التمرير العام (مقيّد بـ requestAnimationFrame + مهلة 150ms لمنع التجمّد)
  useEffect(() => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let rafId: number | null = null;

    const ensureBodyScrollUnlocked = () => {
      if (document.querySelector('[aria-modal="true"]')) return;
      if (document.body.style.overflow === "hidden") {
        document.body.style.overflow = "";
      }
      if (document.body.style.touchAction !== "") {
        document.body.style.touchAction = "";
      }
      if (document.documentElement.style.overflow === "hidden") {
        document.documentElement.style.overflow = "";
      }
    };

    const scheduleCheck = () => {
      if (timerId !== null) return;
      timerId = setTimeout(() => {
        timerId = null;
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          ensureBodyScrollUnlocked();
        });
      }, 150);
    };

    ensureBodyScrollUnlocked();
    const observer = new MutationObserver(() => {
      scheduleCheck();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-modal", "style"],
    });
    window.addEventListener("focus", scheduleCheck);
    return () => {
      observer.disconnect();
      window.removeEventListener("focus", scheduleCheck);
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (!document.querySelector('[aria-modal="true"]')) {
        if (document.body.style.overflow === "hidden") {
          document.body.style.overflow = "";
        }
        if (document.body.style.touchAction !== "") {
          document.body.style.touchAction = "";
        }
        if (document.documentElement.style.overflow === "hidden") {
          document.documentElement.style.overflow = "";
        }
      }
    };
  }, []);

  const currentPlanConfig = getEffectivePlanConfig(plan, planOverrides, tenantModuleOverrides);
  const isLowPoints = fueMaxPoints > 0 && currentPoints < fueMaxPoints * 0.1;

  return (
    <PlanContext.Provider value={{
      plan, status, subscriptionStatus: status, trialEndsAt, trialDaysRemaining, isLoading, tenantSlug,
      maxPoints, usedPoints, currentPoints, fueMaxPoints, isLowPoints, tenantModuleOverrides,
      currentPlanConfig, planOverrides,
      refreshSubscription: () => syncWithSupabase(tenantSlug),
      refreshPlanConfigurations,
      refreshPoints: () => refreshPoints(tenantSlug, plan),
      getPlanConfig,
      updatePlan,
      isTabUnlocked, getMinimumPlanForTab,
      isUpgradeModalOpen, openUpgradeModal, closeUpgradeModal,
      targetPlanForUpgrade, lockedFeatureName,
    }}>
      {children}
    </PlanContext.Provider>
  );
};

export const usePlan = (componentName?: string): PlanContextType => {
  const context = useContext(PlanContext);
  if (!context) {
    const suffix = componentName ? ` (called from ${componentName})` : "";
    throw new Error(`usePlan must be used within PlanProvider${suffix}`);
  }
  // Ensure callers on specialized routes read isolated session context from APP_REGISTRY
  const activeRouteApp =
    typeof window !== "undefined" ? getAppByRoute(window.location.pathname || "/") : null;
  if (activeRouteApp && activeRouteApp.key !== "tenant" && !context.tenantSlug) {
    const keys = getSessionKeys(activeRouteApp.key);
    try {
      const isolatedSlug = (
        localStorage.getItem(keys.tenant) ||
        sessionStorage.getItem(keys.tenant) ||
        ""
      )
        .trim()
        .toLowerCase();
      if (isolatedSlug) {
        return { ...context, tenantSlug: isolatedSlug };
      }
    } catch {
      // ignore storage errors
    }
  }
  return context;
};
