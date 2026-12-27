import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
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
  saveTenantOverridesFromStorage,
  isTabAllowedByPlan,
  getMinimumPlanRequiredForTab,
} from "../config/plans";
import { fetchTenantPointsBalance, PLAN_FUE_QUOTA } from "../services/fuePointsService";
import { unlockPageScroll } from "../utils/scrollUnlock";

export type { PlanType };

export type SubscriptionStatus = "ACTIVE" | "TRIAL" | "EXPIRED" | "SUSPENDED";

export interface PlanContextType {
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
  tenantModuleOverrides: TenantModuleOverrides;
  currentPlanConfig: PlanConfig;
  planOverrides: Record<string, PlanDynamicOverride>;
  refreshSubscription: () => Promise<void>;
  refreshPlanConfigurations: () => Promise<void>;
  refreshPoints: () => Promise<void>;
  getPlanConfig: (planType?: PlanType | string) => PlanConfig;
  updatePlan: (newPlan: PlanType) => void;
  isTabUnlocked: (tabKey: string) => boolean;
  getMinimumPlanForTab: (tabKey: string) => PlanType;
  isUpgradeModalOpen: boolean;
  openUpgradeModal: (planName?: PlanType, featureName?: string) => void;
  closeUpgradeModal: () => void;
  targetPlanForUpgrade: PlanType | null;
  lockedFeatureName: string | null;
}

export const PlanContext = createContext<PlanContextType | undefined>(undefined);

interface PlanProviderProps {
  children: React.ReactNode;
  tenantSlug?: string;
  defaultCompanyName?: string;
}

export const PlanProvider: React.FC<PlanProviderProps> = ({
  children,
  tenantSlug: propTenantSlug = "",
  defaultCompanyName = "منظومة MeDo ERP",
}) => {
  const [plan, setPlan] = useState<PlanType>(() => {
    if (typeof window === "undefined") return "ENTERPRISE";
    const stored = localStorage.getItem("medo_plan_type");
    if (stored) {
      const normalized = normalizePlanKey(stored);
      if (normalized) return normalized;
    }
    return "ENTERPRISE";
  });

  const [status, setStatus] = useState<SubscriptionStatus>(() => {
    if (typeof window === "undefined") return "ACTIVE";
    return (localStorage.getItem("medo_subscription_status") as SubscriptionStatus) || "ACTIVE";
  });

  const [tenantSlug, setTenantSlug] = useState<string>(() => {
    if (propTenantSlug) return propTenantSlug;
    if (typeof window === "undefined") return "default";
    return (
      localStorage.getItem("medo_active_tenant_slug") ||
      localStorage.getItem("active_tenant") ||
      "default"
    );
  });

  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(30);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [maxPoints, setMaxPoints] = useState<number>(100000);
  const [usedPoints, setUsedPoints] = useState<number>(0);
  const [currentPoints, setCurrentPoints] = useState<number>(100000);
  const [fueMaxPoints, setFueMaxPoints] = useState<number>(PLAN_FUE_QUOTA.ENTERPRISE);

  const [planOverrides, setPlanOverrides] = useState<Record<string, PlanDynamicOverride>>(() =>
    getPlanOverridesFromStorage()
  );
  const [tenantModuleOverrides, setTenantModuleOverrides] = useState<TenantModuleOverrides>(() =>
    getTenantOverridesFromStorage(tenantSlug)
  );

  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [targetPlanForUpgrade, setTargetPlanForUpgrade] = useState<PlanType | null>(null);
  const [lockedFeatureName, setLockedFeatureName] = useState<string | null>(null);

  const prevSlugRef = useRef(tenantSlug);

  const refreshPlanConfigurations = useCallback(async () => {
    try {
      const { data, error } = await supabase.from("plan_configurations").select("*").limit(50);
      if (!error && Array.isArray(data) && data.length > 0) {
        const nextOverrides: Record<string, PlanDynamicOverride> = { ...getPlanOverridesFromStorage() };
        data.forEach((row: any) => {
          const key = normalizePlanKey(row.plan_type);
          if (key) {
            nextOverrides[key] = {
              plan_type: key,
              allowed_modules: Array.isArray(row.allowed_modules) ? row.allowed_modules : undefined,
              terms: typeof row.terms === "string" ? row.terms : undefined,
              updated_at: row.updated_at,
            };
          }
        });
        setPlanOverrides(nextOverrides);
        savePlanOverridesToStorage(nextOverrides);
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshPoints = useCallback(async (slug: string, currentPlan: PlanType) => {
    try {
      const pointsData = await fetchTenantPointsBalance(slug);
      setCurrentPoints(pointsData.currentPoints);
      setUsedPoints(pointsData.usedPoints);
      setMaxPoints(pointsData.maxPoints);
      setFueMaxPoints(PLAN_FUE_QUOTA[currentPlan] ?? PLAN_FUE_QUOTA.ENTERPRISE);
    } catch {
      // fallback
    }
  }, []);

  const syncWithSupabase = useCallback(async (slug: string) => {
    if (!slug || slug === "default") return;
    try {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("tenant_slug", slug)
        .maybeSingle();

      if (!error && data) {
        const remotePlan = normalizePlanKey(data.plan_type || data.plan_id);
        if (remotePlan) {
          setPlan(remotePlan);
          localStorage.setItem("medo_plan_type", remotePlan);
        }
        if (data.status) {
          setStatus(data.status as SubscriptionStatus);
          localStorage.setItem("medo_subscription_status", data.status);
        }
        if (data.trial_ends_at) {
          setTrialEndsAt(data.trial_ends_at);
        }
      }
      setTenantModuleOverrides(getTenantOverridesFromStorage(slug));
      await refreshPoints(slug, plan);
    } catch {
      // ignore
    }
  }, [plan, refreshPoints]);

  useEffect(() => {
    const active = propTenantSlug || TenantIsolationService.getActiveTenantSlug() || "default";
    if (active !== prevSlugRef.current) {
      prevSlugRef.current = active;
      setTenantSlug(active);
    }
  }, [propTenantSlug]);

  useEffect(() => {
    void refreshPlanConfigurations();
    if (tenantSlug && tenantSlug !== "default") {
      void syncWithSupabase(tenantSlug);
    }
  }, [tenantSlug, refreshPlanConfigurations, syncWithSupabase]);

  const getPlanConfig = useCallback(
    (planType?: PlanType | string): PlanConfig => {
      const resolved = planType ? normalizePlanKey(planType) : plan;
      return getEffectivePlanConfig(resolved, planOverrides, tenantModuleOverrides);
    },
    [plan, planOverrides, tenantModuleOverrides]
  );

  const updatePlan = useCallback((newPlan: PlanType) => {
    setPlan(newPlan);
    if (typeof window !== "undefined") {
      localStorage.setItem("medo_plan_type", newPlan);
    }
  }, []);

  const isTabUnlocked = useCallback(
    (tabKey: string): boolean => {
      const config = getPlanConfig(plan);
      return isTabAllowedByPlan(tabKey, config);
    },
    [getPlanConfig, plan]
  );

  const getMinimumPlanForTab = useCallback((tabKey: string): PlanType => {
    return getMinimumPlanRequiredForTab(tabKey);
  }, []);

  const openUpgradeModal = useCallback((planName?: PlanType, featureName?: string) => {
    setTargetPlanForUpgrade(planName || "ENTERPRISE");
    setLockedFeatureName(featureName || null);
    setIsUpgradeModalOpen(true);
  }, []);

  const closeUpgradeModal = useCallback(() => {
    setIsUpgradeModalOpen(false);
    setTargetPlanForUpgrade(null);
    setLockedFeatureName(null);
    unlockPageScroll();
  }, []);

  // الحارس العام للتمرير ملغى نهائياً منعاً لأي تجمّد — تحرير لمرة واحدة عند mount فقط
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = "";
    document.body.style.touchAction = "";
    document.documentElement.style.overflow = "";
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
  return context;
};
