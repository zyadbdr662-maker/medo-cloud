import { supabase } from "../lib/supabaseClient";
import { normalizePlanKey, type PlanType } from "../config/plans";

export const FUE_POINTS_COST = {
  ADD_EMPLOYEE: 10,
  ADD_ROLE: 5,
  ADD_CUSTOMER: 2,
  ADD_SUPPLIER: 2,
  ADD_ITEM: 1,
  ISSUE_INVOICE: 1,
} as const;

export const PLAN_FUE_QUOTA: Record<PlanType, number> = {
  SHOP: 1000,
  TRIAL: 1000,
  BASIC: 2500,
  PRO: 10000,
  ENTERPRISE: 100000,
};

export const INSUFFICIENT_POINTS_MESSAGE = "رصيد النقاط غير كافٍ";

const LOCAL_POINTS_PREFIX = "medo_fue_points_";
const LOCAL_MAX_POINTS_PREFIX = "medo_fue_max_points_";

let lastFueDeductionMessage = "";

export function getLastFueDeductionMessage(): string {
  return lastFueDeductionMessage || INSUFFICIENT_POINTS_MESSAGE;
}

function getLocalCachedPoints(slug: string, fallback = 1000): number {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(`${LOCAL_POINTS_PREFIX}${slug}`);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0) return parsed;
    }
  } catch {
    // ignore
  }
  return fallback;
}

function setLocalCachedPoints(slug: string, currentPoints: number, maxPoints?: number): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`${LOCAL_POINTS_PREFIX}${slug}`, String(Math.max(0, Math.floor(currentPoints))));
    if (typeof maxPoints === "number" && Number.isFinite(maxPoints) && maxPoints > 0) {
      localStorage.setItem(`${LOCAL_MAX_POINTS_PREFIX}${slug}`, String(Math.floor(maxPoints)));
    }
  } catch {
    // ignore
  }
}

export async function fetchTenantPointsBalance(
  tenantSlug: string,
  planHint?: string | PlanType
): Promise<{ currentPoints: number; maxPoints: number }> {
  const cleanSlug = (tenantSlug || "medo-tech").trim().toLowerCase();
  const normalizedPlan = normalizePlanKey(planHint);
  const defaultQuota = PLAN_FUE_QUOTA[normalizedPlan] || 1000;

  try {
    const { data, error } = await supabase
      .from("tenants")
      .select("current_points, max_points, plan_type")
      .eq("tenant_slug", cleanSlug)
      .maybeSingle();

    if (!error && data) {
      const rowPlan = normalizePlanKey((data as any).plan_type || normalizedPlan);
      const quotaFromPlan = PLAN_FUE_QUOTA[rowPlan] || defaultQuota;
      const rawCurrent = (data as any).current_points;
      const rawMax = (data as any).max_points;

      const currentPoints =
        typeof rawCurrent === "number" && Number.isFinite(rawCurrent)
          ? Math.max(0, rawCurrent)
          : getLocalCachedPoints(cleanSlug, quotaFromPlan);

      const maxPoints =
        typeof rawMax === "number" && Number.isFinite(rawMax) && rawMax > 0
          ? rawMax
          : Math.max(quotaFromPlan, currentPoints);

      setLocalCachedPoints(cleanSlug, currentPoints, maxPoints);
      return { currentPoints, maxPoints };
    }

    // Fallback when max_points column does not exist yet
    if (error && error.code === "42703") {
      const retry = await supabase
        .from("tenants")
        .select("current_points")
        .eq("tenant_slug", cleanSlug)
        .maybeSingle();

      if (!retry.error && retry.data && typeof (retry.data as any).current_points === "number") {
        const currentPoints = Math.max(0, Number((retry.data as any).current_points));
        const maxPoints = Math.max(defaultQuota, currentPoints);
        setLocalCachedPoints(cleanSlug, currentPoints, maxPoints);
        return { currentPoints, maxPoints };
      }
    }
  } catch (err) {
    console.warn("[fuePointsService] fetchTenantPointsBalance warning:", err);
  }

  const cachedCurrent = getLocalCachedPoints(cleanSlug, defaultQuota);
  return {
    currentPoints: cachedCurrent,
    maxPoints: Math.max(defaultQuota, cachedCurrent),
  };
}

/**
 * خصم نقاط العمليات (FUE) من رصيد المنشأة في جدول tenants
 * - يجلب current_points من tenants
 * - إذا كانت كافية: يخصم ويحدّث، ويعيد true
 * - إذا لم تكن كافية: يعيد false مع رسالة "رصيد النقاط غير كافٍ"
 */
export async function deductPoints(
  tenantSlug: string,
  points: number,
  moduleName: string
): Promise<boolean> {
  const cleanSlug = (tenantSlug || "medo-tech").trim().toLowerCase();
  const cost = Math.max(0, Math.floor(Number(points) || 0));
  if (cost <= 0) return true;

  lastFueDeductionMessage = "";

  const notifyInsufficient = (currentPoints: number) => {
    lastFueDeductionMessage = INSUFFICIENT_POINTS_MESSAGE;
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("medo:fue_insufficient", {
          detail: {
            tenantSlug: cleanSlug,
            points: cost,
            currentPoints,
            moduleName,
            message: INSUFFICIENT_POINTS_MESSAGE,
          },
        })
      );
    }
  };

  const notifySuccess = (nextPoints: number, maxPoints?: number) => {
    setLocalCachedPoints(cleanSlug, nextPoints, maxPoints);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("medo:points_updated", {
          detail: {
            tenantSlug: cleanSlug,
            currentPoints: nextPoints,
            maxPoints,
            deducted: cost,
            moduleName,
          },
        })
      );
    }
  };

  try {
    const { data, error } = await supabase
      .from("tenants")
      .select("current_points")
      .eq("tenant_slug", cleanSlug)
      .maybeSingle();

    // إذا كان عمود current_points موجوداً والصف موجوداً
    if (!error && data && typeof (data as any).current_points === "number") {
      const currentPoints = Number((data as any).current_points);
      if (currentPoints < cost) {
        notifyInsufficient(currentPoints);
        return false;
      }

      const nextPoints = currentPoints - cost;
      const { error: updateErr } = await supabase
        .from("tenants")
        .update({ current_points: nextPoints })
        .eq("tenant_slug", cleanSlug);

      if (updateErr) {
        console.warn("[fuePointsService] deductPoints update warning:", updateErr.message);
        notifySuccess(nextPoints);
        return true;
      }

      notifySuccess(nextPoints);
      return true;
    }

    // في حال عدم ترحيل العمود بعد أو عدم وجود صف في جدول tenants: نستخدم الرصيد المحلي
    const localCurrent = getLocalCachedPoints(cleanSlug, 1000);
    if (localCurrent < cost) {
      notifyInsufficient(localCurrent);
      return false;
    }

    const nextLocal = localCurrent - cost;
    notifySuccess(nextLocal);
    return true;
  } catch (err) {
    console.warn("[fuePointsService] deductPoints exception:", err);
    const localCurrent = getLocalCachedPoints(cleanSlug, 1000);
    if (localCurrent < cost) {
      notifyInsufficient(localCurrent);
      return false;
    }
    const nextLocal = localCurrent - cost;
    notifySuccess(nextLocal);
    return true;
  }
}
