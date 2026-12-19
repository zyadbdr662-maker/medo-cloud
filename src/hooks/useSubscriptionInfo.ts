import { useEffect, useState, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { useActiveBranch } from "./useActiveBranch";

export type SubscriptionState = "active" | "trial" | "no_subscription" | "error";

export interface SubscriptionPlanMeta {
  id?: string | number;
  name?: string | null;
  points_price?: number | null;
  billing_cycle?: string | null;
}

export interface SubscriptionInfo {
  state: SubscriptionState;
  planName: string | null;
  isTrial: boolean;
  startDate: Date | null;
  endDate: Date | null;
  daysLeft: number | null;
  totalDays: number;
  progressPercent: number;
  plan: SubscriptionPlanMeta | null;
  raw?: any;
  error?: string;
}

const PLAN_TYPE_FALLBACK_AR: Record<string, string> = {
  SHOP: "باقة المحل",
  BASIC: "الباقة الأساسية",
  PRO: "الباقة الاحترافية",
  PROFESSIONAL: "الباقة الاحترافية",
  ENTERPRISE: "باقة المؤسسات",
  TRIAL: "النسخة التجريبية",
};

const DAY_MS = 1000 * 60 * 60 * 24;

const resolveActiveTenantSlug = (): string => {
  try {
    const slug =
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      TenantIsolationService.resolveActiveTenant?.() ||
      TenantIsolationService.getActiveTenant?.() ||
      "";
    return slug.trim().toLowerCase();
  } catch {
    return "";
  }
};

const readCachedPlanLabel = (rawType?: string | null): string => {
  if (!rawType) return "—";
  const clean = String(rawType).trim();
  if (!clean) return "—";
  return PLAN_TYPE_FALLBACK_AR[clean.toUpperCase()] || clean;
};

const parseValidDate = (value?: any): Date | null => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function useSubscriptionInfo() {
  const { refreshTick } = useActiveBranch();
  const [info, setInfo] = useState<SubscriptionInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  const refresh = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleEvent = () => setReloadNonce((n) => n + 1);
    window.addEventListener("medo:subscription_updated", handleEvent);
    window.addEventListener("medo:plan_updated", handleEvent);
    return () => {
      window.removeEventListener("medo:subscription_updated", handleEvent);
      window.removeEventListener("medo:plan_updated", handleEvent);
    };
  }, []);

  useEffect(() => {
    const activeSlug = resolveActiveTenantSlug();
    if (!activeSlug) {
      setInfo({
        state: "no_subscription",
        planName: null,
        isTrial: false,
        startDate: null,
        endDate: null,
        daysLeft: null,
        totalDays: 30,
        progressPercent: 0,
        plan: null,
      });
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        // 1) جلب الاشتراك النشط أو التجريبي للمنشأة الحالية مع ربط جدول الباقات
        let subs: any = null;
        let subsErr: any = null;

        const joinedRes = await supabase
          .from("subscriptions")
          .select("*, plan:plan_configurations(id, name, points_price, billing_cycle)")
          .eq("tenant_slug", activeSlug)
          .in("status", ["active", "trial", "ACTIVE", "TRIAL"])
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!joinedRes.error) {
          subs = joinedRes.data;
        } else {
          // خطة بديلة إذا لم توجد علاقة FK مفعّلة في schema cache
          const plainRes = await supabase
            .from("subscriptions")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .in("status", ["active", "trial", "ACTIVE", "TRIAL"])
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          subs = plainRes.data;
          subsErr = plainRes.error;
        }

        if (subsErr) throw subsErr;
        if (cancelled) return;

        if (!subs) {
          setInfo({
            state: "no_subscription",
            planName: null,
            isTrial: false,
            startDate: null,
            endDate: null,
            daysLeft: null,
            totalDays: 30,
            progressPercent: 0,
            plan: null,
          });
          setLoading(false);
          return;
        }

        // 2) جلب بيانات الباقة من plan_configurations عند غياب الربط التلقائي
        let resolvedPlan: SubscriptionPlanMeta | null = subs.plan || null;

        if (!resolvedPlan && subs.plan_id) {
          try {
            const { data: planById } = await supabase
              .from("plan_configurations")
              .select("id, name, points_price, billing_cycle")
              .eq("id", subs.plan_id)
              .maybeSingle();
            if (planById) {
              resolvedPlan = planById;
            }
          } catch {
            // fallback below
          }
        }

        if (!resolvedPlan && subs.plan_type) {
          try {
            const { data: planByName } = await supabase
              .from("plan_configurations")
              .select("id, name, points_price, billing_cycle")
              .ilike("name", String(subs.plan_type).trim())
              .maybeSingle();
            if (planByName) {
              resolvedPlan = planByName;
            }
          } catch {
            // fallback below
          }
        }

        if (cancelled) return;

        const statusLower = String(subs.status || "").trim().toLowerCase();
        const isTrial = statusLower === "trial";
        const startDate = parseValidDate(subs.start_date || subs.created_at);
        const endDate = isTrial
          ? parseValidDate(subs.trial_ends_at || subs.end_date || subs.expires_at)
          : parseValidDate(subs.end_date || subs.expires_at || subs.trial_ends_at);

        let daysLeft: number | null = null;
        if (endDate) {
          daysLeft = Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / DAY_MS));
        }

        let totalDays = 30;
        if (startDate && endDate && endDate.getTime() > startDate.getTime()) {
          totalDays = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / DAY_MS));
        } else if (!isTrial) {
          const cycle = String(resolvedPlan?.billing_cycle || "").toLowerCase();
          if (cycle.includes("year") || cycle.includes("annual") || cycle.includes("سنو")) {
            totalDays = 365;
          }
        }

        const usedDays = daysLeft !== null ? Math.max(0, totalDays - daysLeft) : 0;
        const progressPercent =
          daysLeft !== null ? Math.min(100, Math.max(5, Math.round((usedDays / totalDays) * 100))) : 0;

        const planName =
          resolvedPlan?.name ||
          (subs.plan_type ? readCachedPlanLabel(subs.plan_type) : "—");

        const result: SubscriptionInfo = {
          state: isTrial ? "trial" : "active",
          planName,
          isTrial,
          startDate,
          endDate,
          daysLeft,
          totalDays,
          progressPercent,
          plan: resolvedPlan,
          raw: subs,
        };

        setInfo(result);

        // حفظ ملخص الاشتراك في localStorage لتحسين الأداء
        try {
          localStorage.setItem(
            "medo_subscription_status",
            JSON.stringify({
              active: true,
              state: result.state,
              planId: subs.plan_id ?? resolvedPlan?.id ?? null,
              planName: result.planName,
              isTrial: result.isTrial,
              endDate: endDate ? endDate.toISOString() : null,
              daysLeft: result.daysLeft ?? 0,
            })
          );
        } catch {
          // تجاهل أخطاء التخزين المحلي
        }
      } catch (err: any) {
        console.error("useSubscriptionInfo error:", err);
        if (!cancelled) {
          setInfo({
            state: "error",
            planName: null,
            isTrial: false,
            startDate: null,
            endDate: null,
            daysLeft: null,
            totalDays: 30,
            progressPercent: 0,
            plan: null,
            error: err?.message || "تعذر جلب بيانات الاشتراك",
          });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [refreshTick, reloadNonce]);

  return { info, loading, refresh };
}

export default useSubscriptionInfo;
