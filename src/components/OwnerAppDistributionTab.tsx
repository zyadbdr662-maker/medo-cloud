import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  CheckCircle2,
  XCircle,
  Link2,
  Copy,
  Share2,
  Printer,
  Eye,
  Download,
  Smartphone,
  RefreshCw,
  Clock,
  AlertTriangle,
  Volume2,
  VolumeX,
  Search,
  ExternalLink,
  Info,
  X,
  Factory,
  Sparkles,
} from "lucide-react";
import { sharedSupabaseClient as supabase } from "../lib/supabaseClient";
import { MODULE_APPS } from "../config/moduleAppsRegistry";
import { buildModuleManifest } from "../services/modulePwaService";
import {
  APP_LIST,
  APP_REGISTRY,
  type AppKey,
  buildEncryptedLink,
  getAppBadgeClasses,
  getAppByPlan,
  getAppBySuite,
} from "../config/appRegistry";

export type DistributionEntityType = AppKey;

interface StorePublishRequestRow {
  id: string | number;
  tenant_slug: string;
  tenant_name?: string | null;
  status: string;
  amount_usd?: number | null;
  entity_type?: string | null;
  plan_type?: string | null;
  created_at?: string | null;
  request_date?: string | null;
  reviewed_date?: string | null;
  rejection_reason?: string | null;
}

interface TenantMetaRow {
  tenant_slug: string;
  name_ar?: string | null;
  name_en?: string | null;
  email?: string | null;
  access_token?: string | null;
}

interface SubscriptionMetaRow {
  tenant_slug: string;
  plan_type?: string | null;
  plan_id?: string | null;
  status?: string | null;
  expires_at?: string | null;
}

interface PlanConfigMetaRow {
  plan_type?: string | null;
  price?: number | null;
  price_usd?: number | null;
  pwa_manifest_url?: string | null;
  apk_url?: string | null;
}

interface BranchMetaRow {
  id?: string | number | null;
  tenant_slug: string;
  branch_code?: string | null;
  is_default?: boolean | null;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

interface OwnerAppDistributionTabProps {
  onToast?: (type: "success" | "error", message: string) => void;
}

const getEntityMeta = (entityType: DistributionEntityType) => {
  const app = getAppBySuite(entityType) || APP_REGISTRY.tenant;
  return {
    app,
    label: app.labelAr,
    icon: app.emoji,
    badgeClass: getAppBadgeClasses(app.color),
    defaultManifest: app.manifest,
    defaultPlan: app.planType,
  };
};

const normalizeEntityType = (
  raw?: string | null,
  planType?: string | null
): DistributionEntityType => {
  const bySuite = getAppBySuite(raw);
  if (bySuite && raw && raw.trim().toLowerCase() !== "tenant") {
    return bySuite.entityType;
  }
  const byPlan = getAppByPlan(planType);
  if (byPlan) return byPlan.entityType;
  return bySuite?.entityType || "tenant";
};

const generateUuidToken = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const buildDistributionUrl = (params: {
  origin: string;
  entityType: DistributionEntityType;
  tenantSlug: string;
  branch: string;
  token: string;
}): string => {
  return buildEncryptedLink(
    params.entityType,
    params.tenantSlug,
    params.branch || "main",
    params.token,
    params.origin
  );
};

const playNotificationBeep = (): void => {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    playTone(880, now, 0.14);
    playTone(1174.66, now + 0.16, 0.18);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Ignore Web Audio errors when blocked by autoplay policy
  }
};

export const OwnerAppDistributionTab: React.FC<OwnerAppDistributionTabProps> = ({
  onToast,
}) => {
  const [requests, setRequests] = useState<StorePublishRequestRow[]>([]);
  const [tenantsMap, setTenantsMap] = useState<Record<string, TenantMetaRow>>({});
  const [subsMap, setSubsMap] = useState<Record<string, SubscriptionMetaRow>>({});
  const [plansMap, setPlansMap] = useState<Record<string, PlanConfigMetaRow>>({});
  const [branchesMap, setBranchesMap] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending" | "approved" | "rejected"
  >("all");
  const [entityFilter, setEntityFilter] = useState<"all" | DistributionEntityType>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);
  const prevPendingIdsRef = useRef<Set<string> | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Action loading states (prevent double-click)
  const [approvingId, setApprovingId] = useState<string | number | null>(null);
  const [isRejecting, setIsRejecting] = useState<boolean>(false);
  const [generatingTokenFor, setGeneratingTokenFor] = useState<string | null>(null);

  // Local toast (supports 'info' in addition to parent onToast)
  const [localToast, setLocalToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);
  const localToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<StorePublishRequestRow | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>("");

  // Distribution / QR Modal
  const [distModalReq, setDistModalReq] = useState<StorePublishRequestRow | null>(null);
  const [distModalUrl, setDistModalUrl] = useState<string>("");
  const [distModalToken, setDistModalToken] = useState<string>("");

  // Captured PWA install prompt
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const showFeedback = useCallback(
    (type: "success" | "error" | "info", message: string) => {
      if (localToastTimerRef.current) clearTimeout(localToastTimerRef.current);
      setLocalToast({ type, message });
      localToastTimerRef.current = setTimeout(() => {
        setLocalToast(null);
        localToastTimerRef.current = null;
      }, 4500);
      if (onToast && (type === "success" || type === "error")) {
        onToast(type, message);
      }
    },
    [onToast]
  );

  // Cleanup toast timer
  useEffect(() => {
    return () => {
      if (localToastTimerRef.current) clearTimeout(localToastTimerRef.current);
    };
  }, []);

  // Lock and restore body scroll when modals open/close/unmount
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!rejectTarget && !distModalReq) return;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      if (!document.querySelector('[aria-modal="true"]')) {
        document.body.style.overflow = "";
        document.body.style.touchAction = "";
        document.documentElement.style.overflow = "";
      }
    };
  }, [rejectTarget, distModalReq]);

  // Capture beforeinstallprompt with cleanup
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // Escape key cleanup for modals
  useEffect(() => {
    if (!rejectTarget && !distModalReq) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setRejectTarget(null);
        setDistModalReq(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [rejectTarget, distModalReq]);

  // Scoped print stylesheet for QR-only printing (cleaned up on unmount / afterprint)
  useEffect(() => {
    const handleAfterPrint = () => {
      const existing = document.getElementById("medo-qr-print-style");
      if (existing?.parentNode) existing.parentNode.removeChild(existing);
    };
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("afterprint", handleAfterPrint);
      handleAfterPrint();
    };
  }, []);

  const fetchAllData = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      if (!opts?.silent && isMountedRef.current) setLoading(true);
      if (isMountedRef.current) setLoadError(null);
      try {
        // 1) store_publish_requests (Owner panel — no tenant filter)
        const { data: reqData, error: reqError } = await supabase
          .from("store_publish_requests")
          .select("*")
          .order("created_at", { ascending: false });

        if (reqError) {
          throw new Error(`تعذر جلب طلبات التسجيل والنشر: ${reqError.message}`);
        }
        const safeRequests: StorePublishRequestRow[] = Array.isArray(reqData)
          ? reqData
          : [];

        // Check for newly arrived pending requests and play beep
        const currentPendingIds = new Set(
          safeRequests
            .filter((r) => (r.status || "").toLowerCase() === "pending")
            .map((r) => String(r.id))
        );
        if (prevPendingIdsRef.current !== null && soundEnabledRef.current) {
          let hasNewPending = false;
          currentPendingIds.forEach((id) => {
            if (!prevPendingIdsRef.current?.has(id)) {
              hasNewPending = true;
            }
          });
          if (hasNewPending) {
            playNotificationBeep();
            showFeedback("info", "🔔 يوجد طلب تسجيل/نشر جديد بانتظار الاعتماد");
          }
        }
        prevPendingIdsRef.current = currentPendingIds;
        setRequests(safeRequests);

        // 2) tenants (email, names, access_token)
        const { data: tData, error: tErr } = await supabase
          .from("tenants")
          .select("tenant_slug, name_ar, name_en, email, access_token");
        if (tErr) {
          showFeedback("error", `تنبيه: تعذر جلب بيانات المنشآت (${tErr.message})`);
        } else {
          const tMap: Record<string, TenantMetaRow> = {};
          (tData || []).forEach((row: TenantMetaRow) => {
            if (row?.tenant_slug) {
              tMap[row.tenant_slug.toLowerCase()] = row;
            }
          });
          setTenantsMap(tMap);
        }

        // 3) subscriptions
        const { data: sData, error: sErr } = await supabase
          .from("subscriptions")
          .select("tenant_slug, plan_type, plan_id, status, expires_at")
          .order("start_date", { ascending: false });
        if (sErr) {
          showFeedback("error", `تنبيه: تعذر جلب الاشتراكات (${sErr.message})`);
        } else {
          const sMap: Record<string, SubscriptionMetaRow> = {};
          (sData || []).forEach((row: SubscriptionMetaRow) => {
            const key = (row?.tenant_slug || "").toLowerCase();
            if (key && !sMap[key]) {
              sMap[key] = row;
            }
          });
          setSubsMap(sMap);
        }

        // 4) plan_configurations (select * to support optional apk_url / pwa_manifest_url)
        const { data: pData, error: pErr } = await supabase
          .from("plan_configurations")
          .select("*");
        if (pErr) {
          showFeedback("error", `تنبيه: تعذر جلب إعدادات الباقات (${pErr.message})`);
        } else {
          const pMap: Record<string, PlanConfigMetaRow> = {};
          (pData || []).forEach((row: PlanConfigMetaRow) => {
            const key = (row?.plan_type || "").toLowerCase();
            if (key) {
              pMap[key] = row;
            }
          });
          setPlansMap(pMap);
        }

        // 5) branches (best-effort default branch per tenant for QR URL)
        const { data: bData } = await supabase
          .from("branches")
          .select("id, tenant_slug, branch_code, is_default");
        if (Array.isArray(bData)) {
          const bMap: Record<string, string> = {};
          (bData as BranchMetaRow[]).forEach((b) => {
            const key = (b?.tenant_slug || "").toLowerCase();
            if (!key) return;
            const code = String(b.branch_code || b.id || "main");
            if (b.is_default || !bMap[key]) {
              bMap[key] = code;
            }
          });
          setBranchesMap(bMap);
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء تحميل الطلبات";
        if (isMountedRef.current) setLoadError(msg);
        showFeedback("error", msg);
      } finally {
        inFlightRef.current = false;
        if (isMountedRef.current) setLoading(false);
        if (typeof document !== "undefined" && !document.querySelector('[aria-modal="true"]')) {
          document.body.style.overflow = "";
          document.body.style.touchAction = "";
          document.documentElement.style.overflow = "";
        }
      }
    },
    [showFeedback]
  );

  useEffect(() => {
    void fetchAllData();
  }, [fetchAllData]);

  // Subtle polling for new pending requests every 45s
  useEffect(() => {
    const timer = setInterval(() => {
      void fetchAllData({ silent: true });
    }, 45000);
    return () => clearInterval(timer);
  }, [fetchAllData]);

  const getPlanConfigForRequest = useCallback(
    (req: StorePublishRequestRow): PlanConfigMetaRow | undefined => {
      const slug = (req.tenant_slug || "").toLowerCase();
      const sub = subsMap[slug];
      const entityType = normalizeEntityType(req.entity_type, sub?.plan_type || req.plan_type);
      const candidates = [
        req.plan_type,
        sub?.plan_type,
        sub?.plan_id,
        getEntityMeta(entityType).defaultPlan,
      ]
        .filter(Boolean)
        .map((c) => String(c).toLowerCase());
      for (const c of candidates) {
        if (plansMap[c]) return plansMap[c];
      }
      return undefined;
    },
    [plansMap, subsMap]
  );

  const getManifestUrlForRequest = useCallback(
    (req: StorePublishRequestRow): string => {
      const slug = (req.tenant_slug || "").toLowerCase();
      const sub = subsMap[slug];
      const entityType = normalizeEntityType(req.entity_type, sub?.plan_type || req.plan_type);
      const planCfg = getPlanConfigForRequest(req);
      const rawUrl = (planCfg?.pwa_manifest_url || "").trim();
      const pathOrUrl = rawUrl || getEntityMeta(entityType).defaultManifest;
      if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
        return pathOrUrl;
      }
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      return `${origin}${pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`}`;
    },
    [getPlanConfigForRequest, subsMap]
  );

  const handleApprove = async (req: StorePublishRequestRow) => {
    if (approvingId !== null) return;
    setApprovingId(req.id);
    try {
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000
      ).toISOString();
      const createUuid = (): string =>
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              const v = c === "x" ? r : (r & 0x3) | 0x8;
              return v.toString(16);
            });

      // 1) Approve request in store_publish_requests
      const { error: reqErr } = await supabase
        .from("store_publish_requests")
        .update({
          status: "approved",
          reviewed_date: nowIso,
        })
        .eq("id", req.id);

      if (reqErr) {
        throw new Error(`فشل اعتماد الطلب: ${reqErr.message}`);
      }

      // 2) Activate matching trial/pending subscription for 30 days (or insert active subscription if none exists)
      const { data: updatedSubs, error: subErr } = await supabase
        .from("subscriptions")
        .update({
          status: "active",
          expires_at: expiresIso,
        })
        .eq("tenant_slug", req.tenant_slug)
        .in("status", ["trial", "pending", "TRIAL", "PENDING"])
        .select("id, plan_type, status");

      if (subErr) {
        throw new Error(
          `تم اعتماد الطلب لكن تعذر تحديث الاشتراك: ${subErr.message}`
        );
      }

      const slugKey = (req.tenant_slug || "").trim().toLowerCase();
      const existingSub = subsMap[slugKey];
      const entityType = normalizeEntityType(
        req.entity_type,
        updatedSubs?.[0]?.plan_type || existingSub?.plan_type || req.plan_type
      );
      const resolvedPlanType =
        updatedSubs?.[0]?.plan_type ||
        existingSub?.plan_type ||
        req.plan_type ||
        getEntityMeta(entityType).defaultPlan;

      if (!updatedSubs || updatedSubs.length === 0) {
        const { data: anyExistingSub, error: anySubErr } = await supabase
          .from("subscriptions")
          .select("id")
          .eq("tenant_slug", req.tenant_slug)
          .limit(1)
          .maybeSingle();

        if (anySubErr) {
          throw new Error(`تعذر التحقق من سجل الاشتراك: ${anySubErr.message}`);
        }

        if (anyExistingSub?.id) {
          const { error: activateExistingErr } = await supabase
            .from("subscriptions")
            .update({
              plan_type: resolvedPlanType,
              status: "active",
              expires_at: expiresIso,
            })
            .eq("id", anyExistingSub.id);
          if (activateExistingErr) {
            throw new Error(`تعذر تفعيل الاشتراك: ${activateExistingErr.message}`);
          }
        } else {
          const { error: insertSubErr } = await supabase
            .from("subscriptions")
            .insert({
              tenant_slug: req.tenant_slug,
              plan_type: resolvedPlanType,
              plan_id: resolvedPlanType,
              status: "active",
              start_date: nowIso,
              expires_at: expiresIso,
              billing_cycle: "monthly",
            });
          if (insertSubErr) {
            throw new Error(`تعذر إنشاء الاشتراك النشط: ${insertSubErr.message}`);
          }
        }
      }

      // 3) Activate tenant in tenants and ensure access_token UUID exists
      const currentTenantMeta = tenantsMap[slugKey];
      let resolvedAccessToken = (currentTenantMeta?.access_token || "").trim();
      if (!resolvedAccessToken) {
        const { data: tenantRow, error: tenantFetchErr } = await supabase
          .from("tenants")
          .select("access_token")
          .eq("tenant_slug", req.tenant_slug)
          .maybeSingle();
        if (tenantFetchErr) {
          throw new Error(`تعذر قراءة بيانات المنشأة: ${tenantFetchErr.message}`);
        }
        resolvedAccessToken = String((tenantRow as any)?.access_token || "").trim() || createUuid();
      }

      const { error: tenantActivateErr } = await supabase
        .from("tenants")
        .update({
          is_active: true,
          access_token: resolvedAccessToken,
        })
        .eq("tenant_slug", req.tenant_slug);

      if (tenantActivateErr) {
        throw new Error(`تعذر تفعيل المنشأة في tenants: ${tenantActivateErr.message}`);
      }

      // 4) Idempotently insert missing tenant_modules rows from plan_configurations.allowed_modules
      const { data: existingModules, error: modReadErr } = await supabase
        .from("tenant_modules")
        .select("module_key")
        .eq("tenant_slug", req.tenant_slug);

      if (modReadErr) {
        throw new Error(`تعذر التحقق من وحدات المنشأة: ${modReadErr.message}`);
      }

      const existingKeys = new Set(
        (existingModules || []).map((m: any) => String(m?.module_key || "").trim()).filter(Boolean)
      );

      const { data: planCfgRow, error: planCfgErr } = await supabase
        .from("plan_configurations")
        .select("allowed_modules")
        .eq("plan_type", resolvedPlanType)
        .maybeSingle();

      if (planCfgErr) {
        throw new Error(`تعذر قراءة وحدات الباقة: ${planCfgErr.message}`);
      }

      let modulesList: string[] = [];
      const rawAllowed = planCfgRow?.allowed_modules;
      if (Array.isArray(rawAllowed)) {
        modulesList = rawAllowed.map((m) => String(m || "").trim()).filter(Boolean);
      } else if (typeof rawAllowed === "string" && rawAllowed.trim()) {
        try {
          const parsed = JSON.parse(rawAllowed);
          if (Array.isArray(parsed)) {
            modulesList = parsed.map((m) => String(m || "").trim()).filter(Boolean);
          }
        } catch {
          modulesList = rawAllowed.split(",").map((m) => m.trim()).filter(Boolean);
        }
      }

      const missingModules = Array.from(new Set(modulesList)).filter(
        (moduleKey) => !existingKeys.has(moduleKey)
      );

      if (missingModules.length > 0) {
        const insertRows = missingModules.map((module_key) => ({
          id: createUuid(),
          tenant_slug: req.tenant_slug,
          module_key,
          is_enabled: true,
        }));
        const { error: modInsertErr } = await supabase
          .from("tenant_modules")
          .insert(insertRows);
        if (modInsertErr) {
          throw new Error(`تعذر إدراج وحدات المنشأة: ${modInsertErr.message}`);
        }
      }

      setRequests((prev) =>
        prev.map((r) =>
          r.id === req.id ? { ...r, status: "approved", reviewed_date: nowIso } : r
        )
      );
      setTenantsMap((prev) => ({
        ...prev,
        [slugKey]: {
          ...(prev[slugKey] || { tenant_slug: req.tenant_slug }),
          access_token: resolvedAccessToken,
        },
      }));
      setSubsMap((prev) => ({
        ...prev,
        [slugKey]: {
          ...(prev[slugKey] || { tenant_slug: req.tenant_slug }),
          plan_type: resolvedPlanType,
          status: "active",
          expires_at: expiresIso,
        },
      }));

      showFeedback(
        "success",
        `✅ تم اعتماد "${req.tenant_name || req.tenant_slug}" وتفعيل المنشأة والاشتراك لمدة 30 يوماً`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل اعتماد الطلب";
      showFeedback("error", msg);
    } finally {
      setApprovingId(null);
    }
  };

  const handleOpenRejectModal = (req: StorePublishRequestRow) => {
    setRejectTarget(req);
    setRejectionReason("");
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || isRejecting) return;
    setIsRejecting(true);
    try {
      const nowIso = new Date().toISOString();
      const reason = rejectionReason.trim() || "لم يتم توضيح السبب";

      const { error } = await supabase
        .from("store_publish_requests")
        .update({
          status: "rejected",
          rejection_reason: reason,
          reviewed_date: nowIso,
        })
        .eq("id", rejectTarget.id);

      if (error) {
        throw new Error(`فشل رفض الطلب: ${error.message}`);
      }

      setRequests((prev) =>
        prev.map((r) =>
          r.id === rejectTarget.id
            ? {
                ...r,
                status: "rejected",
                rejection_reason: reason,
                reviewed_date: nowIso,
              }
            : r
        )
      );
      setRejectTarget(null);
      setRejectionReason("");
      showFeedback("success", "تم رفض الطلب وتسجيل سبب الرفض بنجاح");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "فشل رفض الطلب";
      showFeedback("error", msg);
    } finally {
      setIsRejecting(false);
    }
  };

  const ensureTenantTokenAndOpenQr = async (req: StorePublishRequestRow) => {
    const slugKey = (req.tenant_slug || "").toLowerCase();
    if (!slugKey) {
      showFeedback("error", "لا يوجد tenant_slug صالح لهذا الطلب");
      return;
    }
    setGeneratingTokenFor(slugKey);
    try {
      let token = (tenantsMap[slugKey]?.access_token || "").trim();

      if (!token) {
        // Double-check directly from tenants before generating
        const { data: freshTenant, error: readErr } = await supabase
          .from("tenants")
          .select("access_token")
          .eq("tenant_slug", req.tenant_slug)
          .maybeSingle();

        if (readErr) {
          throw new Error(`تعذر قراءة رمز الوصول للمنشأة: ${readErr.message}`);
        }

        token = (freshTenant?.access_token || "").trim();
      }

      if (!token) {
        token = generateUuidToken();
        const { error: updateErr } = await supabase
          .from("tenants")
          .update({ access_token: token })
          .eq("tenant_slug", req.tenant_slug);

        if (updateErr) {
          throw new Error(`تعذر حفظ رمز الوصول المشفر: ${updateErr.message}`);
        }

        setTenantsMap((prev) => ({
          ...prev,
          [slugKey]: {
            ...(prev[slugKey] || { tenant_slug: req.tenant_slug }),
            access_token: token,
          },
        }));
      }

      const sub = subsMap[slugKey];
      const entityType = normalizeEntityType(
        req.entity_type,
        sub?.plan_type || req.plan_type
      );
      const branch = branchesMap[slugKey] || "main";
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const url = buildDistributionUrl({
        origin,
        entityType,
        tenantSlug: req.tenant_slug,
        branch,
        token,
      });

      setDistModalReq(req);
      setDistModalToken(token);
      setDistModalUrl(url);
      showFeedback("success", "🔗 تم تجهيز الرابط المشفر ورمز QR بنجاح");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "تعذر توليد الرابط المشفر للمنشأة";
      showFeedback("error", msg);
    } finally {
      setGeneratingTokenFor(null);
    }
  };

  const ensureTokenForRequest = async (req: StorePublishRequestRow): Promise<{ url: string; token: string } | null> => {
    const slugKey = (req.tenant_slug || "").toLowerCase();
    if (!slugKey) {
      showFeedback("error", "لا يوجد tenant_slug صالح لهذا الطلب");
      return null;
    }
    let token = (tenantsMap[slugKey]?.access_token || "").trim();
    if (!token) {
      const { data: freshTenant, error: readErr } = await supabase
        .from("tenants")
        .select("access_token")
        .eq("tenant_slug", req.tenant_slug)
        .maybeSingle();
      if (readErr) {
        throw new Error(`تعذر قراءة رمز الوصول للمنشأة: ${readErr.message}`);
      }
      token = (freshTenant?.access_token || "").trim();
    }
    if (!token) {
      token = generateUuidToken();
      const { error: updateErr } = await supabase
        .from("tenants")
        .update({ access_token: token })
        .eq("tenant_slug", req.tenant_slug);
      if (updateErr) {
        throw new Error(`تعذر حفظ رمز الوصول المشفر: ${updateErr.message}`);
      }
      setTenantsMap((prev) => ({
        ...prev,
        [slugKey]: {
          ...(prev[slugKey] || { tenant_slug: req.tenant_slug }),
          access_token: token,
        },
      }));
    }
    const sub = subsMap[slugKey];
    const entityType = normalizeEntityType(req.entity_type, sub?.plan_type || req.plan_type);
    const branch = branchesMap[slugKey] || "main";
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = buildDistributionUrl({
      origin,
      entityType,
      tenantSlug: req.tenant_slug,
      branch,
      token,
    });
    return { url, token };
  };

  const handleCopyEncryptedLinkForRow = async (req: StorePublishRequestRow) => {
    const slugKey = (req.tenant_slug || "").toLowerCase();
    setGeneratingTokenFor(slugKey);
    try {
      const built = await ensureTokenForRequest(req);
      if (!built) return;
      await handleCopyLink(built.url);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "تعذر تجهيز ونسخ الرابط المشفر";
      showFeedback("error", msg);
    } finally {
      setGeneratingTokenFor(null);
    }
  };

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showFeedback("success", "📋 تم نسخ الرابط المشفر إلى الحافظة");
    } catch {
      showFeedback("error", "تعذر النسخ التلقائي، يرجى تحديد الرابط ونسخه يدوياً");
    }
  };

  const handlePrintQr = () => {
    if (typeof document === "undefined") return;
    const prevStyle = document.getElementById("medo-qr-print-style");
    if (prevStyle?.parentNode) prevStyle.parentNode.removeChild(prevStyle);

    const style = document.createElement("style");
    style.id = "medo-qr-print-style";
    style.innerHTML = `
      @media print {
        body * { visibility: hidden !important; }
        #qr-print-area, #qr-print-area * { visibility: visible !important; }
        #qr-print-area {
          position: fixed !important;
          inset: 0 !important;
          background: #ffffff !important;
          color: #0A192F !important;
          display: flex !important;
          flex-direction: column !important;
          align-items: center !important;
          justify-content: center !important;
          padding: 32px !important;
          z-index: 999999 !important;
        }
      }
    `;
    document.head.appendChild(style);
    window.print();
  };

  const handleInstallPwa = async (req: StorePublishRequestRow) => {
    const winPrompt = (
      typeof window !== "undefined"
        ? (window as unknown as { __medoDeferredPrompt?: BeforeInstallPromptEvent })
            .__medoDeferredPrompt
        : undefined
    );
    const activePrompt = deferredPrompt || winPrompt;

    if (activePrompt && typeof activePrompt.prompt === "function") {
      try {
        await activePrompt.prompt();
        const choice = await activePrompt.userChoice;
        if (choice?.outcome === "accepted") {
          showFeedback("success", "📲 تم بدء تثبيت تطبيق PWA بنجاح");
        } else {
          showFeedback("info", "تم إلغاء التثبيت من قبل المستخدم");
        }
        setDeferredPrompt(null);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "تعذر تشغيل نافذة التثبيت";
        showFeedback("error", msg);
      }
      return;
    }

    const manifestUrl = getManifestUrlForRequest(req);
    showFeedback(
      "info",
      `افتح الرابط على Chrome Android ثم اختر 'إضافة إلى الشاشة الرئيسية' (Manifest: ${manifestUrl})`
    );
  };

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      const status = (req.status || "").toLowerCase();
      if (statusFilter !== "all" && status !== statusFilter) return false;

      const slugKey = (req.tenant_slug || "").toLowerCase();
      const sub = subsMap[slugKey];
      const entityType = normalizeEntityType(
        req.entity_type,
        sub?.plan_type || req.plan_type
      );
      if (entityFilter !== "all" && entityType !== entityFilter) return false;

      if (q) {
        const tenantMeta = tenantsMap[slugKey];
        const haystack = [
          req.tenant_name || "",
          req.tenant_slug || "",
          tenantMeta?.name_ar || "",
          tenantMeta?.email || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [requests, statusFilter, entityFilter, searchQuery, subsMap, tenantsMap]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    requests.forEach((r) => {
      const st = (r.status || "").toLowerCase();
      if (st === "pending") pending += 1;
      else if (st === "approved") approved += 1;
      else if (st === "rejected") rejected += 1;
    });
    return { all: requests.length, pending, approved, rejected };
  }, [requests]);

  const moduleManifestPreview = useMemo(() => {
    const sampleMod = MODULE_APPS[0];
    if (!sampleMod) return null;
    return buildModuleManifest(sampleMod, "demo", "main");
  }, []);

  const buildDirectPreviewUrl = (req: StorePublishRequestRow): string => {
    const slugKey = (req.tenant_slug || "").toLowerCase();
    const sub = subsMap[slugKey];
    const entityType = normalizeEntityType(
      req.entity_type,
      sub?.plan_type || req.plan_type
    );
    const branch = branchesMap[slugKey] || "main";
    const token = (tenantsMap[slugKey]?.access_token || "").trim();
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return buildDistributionUrl({
      origin,
      entityType,
      tenantSlug: req.tenant_slug,
      branch,
      token,
    });
  };

  return (
    <div className="space-y-6 text-slate-100" dir="rtl">
      {/* Header Card */}
      <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-5 md:p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center text-2xl shrink-0">
            <span aria-hidden="true">📲</span>
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-black text-white">
              اعتماد وتوزيع التطبيقات (PWA / APK)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              مراجعة طلبات التسجيل والنشر، تفعيل الاشتراكات، توليد الروابط المشفرة
              ورموز QR، وتوزيع حزم PWA وAPK للمنتجات الأربعة.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
              soundEnabled
                ? "bg-[#C9A227]/15 border-[#C9A227]/50 text-[#C9A227]"
                : "bg-[#0A192F] border-[#1E3A8A] text-slate-400"
            }`}
            title={soundEnabled ? "إيقاف التنبيه الصوتي" : "تفعيل التنبيه الصوتي"}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
            <span>{soundEnabled ? "التنبيه الصوتي مفعل" : "صامت"}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void fetchAllData()}
            className="px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث القائمة</span>
          </button>
        </div>
      </div>

      {/* Inline Toast */}
      {localToast && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
            localToast.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
              : localToast.type === "error"
              ? "bg-rose-500/15 border-rose-500/40 text-rose-200"
              : "bg-sky-500/15 border-sky-500/40 text-sky-200"
          }`}
        >
          <span>{localToast.message}</span>
          <button
            type="button"
            onClick={() => setLocalToast(null)}
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Load Error Banner */}
      {loadError && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* KPI / Status Filter Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { key: "all" as const, label: "إجمالي الطلبات", value: counts.all, color: "text-white", border: "border-[#1E3A8A]" },
          { key: "pending" as const, label: "قيد الانتظار", value: counts.pending, color: "text-[#C9A227]", border: "border-[#C9A227]/50" },
          { key: "approved" as const, label: "معتمدة وجاهزة للتوزيع", value: counts.approved, color: "text-emerald-400", border: "border-emerald-500/40" },
          { key: "rejected" as const, label: "مرفوضة", value: counts.rejected, color: "text-rose-400", border: "border-rose-500/40" },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setStatusFilter(item.key)}
            className={`text-right bg-[#112240] rounded-2xl p-4 border transition-all cursor-pointer ${
              statusFilter === item.key
                ? `${item.border} ring-1 ring-[#C9A227]/40`
                : "border-[#1E3A8A]/60 hover:border-[#C9A227]/30"
            }`}
          >
            <p className="text-[11px] text-slate-400 font-bold">{item.label}</p>
            <p className={`text-2xl font-black mt-1 tabular-nums ${item.color}`}>
              {item.value}
            </p>
          </button>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث باسم المنشأة أو البريد أو tenant_slug..."
            className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-xs text-white focus:outline-none focus:border-[#C9A227]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setEntityFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
              entityFilter === "all"
                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                : "bg-[#0A192F] text-slate-300 border-[#1E3A8A] hover:border-[#C9A227]/50"
            }`}
          >
            الكل
          </button>
          {APP_LIST.map((app) => {
            const active = entityFilter === app.entityType;
            return (
              <button
                key={app.key}
                type="button"
                onClick={() => setEntityFilter(app.entityType)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                  active
                    ? getAppBadgeClasses(app.color)
                    : "bg-[#0A192F] text-slate-300 border-[#1E3A8A] hover:border-[#C9A227]/40"
                }`}
              >
                <span aria-hidden="true">{app.emoji}</span>
                <span>{app.key}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Requests List */}
      <div className="space-y-4">
        {loading ? (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-12 text-center space-y-3">
            <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#C9A227] border-t-transparent animate-spin" />
            <p className="text-xs text-slate-400">جاري تحميل طلبات التسجيل والتوزيع...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-12 text-center space-y-2">
            <Clock className="w-8 h-8 mx-auto text-slate-500" />
            <p className="text-sm font-bold text-white">لا توجد طلبات مطابقة للفلتر</p>
            <p className="text-xs text-slate-400">
              ستظهر هنا طلبات التسجيل والنشر الجديدة من جدول store_publish_requests.
            </p>
          </div>
        ) : (
          filteredRequests.map((req) => {
            const slugKey = (req.tenant_slug || "").toLowerCase();
            const tenantMeta = tenantsMap[slugKey];
            const sub = subsMap[slugKey];
            const entityType = normalizeEntityType(
              req.entity_type,
              sub?.plan_type || req.plan_type
            );
            const meta = getEntityMeta(entityType);
            const status = (req.status || "pending").toLowerCase();
            const isApprovedOrActive =
              status === "approved" ||
              (sub?.status || "").toLowerCase() === "active";
            const planCfg = getPlanConfigForRequest(req);
            const priceUsd =
              req.amount_usd ?? planCfg?.price_usd ?? planCfg?.price ?? 5;
            const manifestUrl = getManifestUrlForRequest(req);
            const apkUrl = (planCfg?.apk_url || "").trim();
            const pwaBuilderUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(
              manifestUrl
            )}`;
            const previewUrl = buildDirectPreviewUrl(req);
            const displayDate = req.request_date || req.created_at;

            return (
              <div
                key={req.id}
                className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-5 shadow-lg space-y-4 hover:border-[#C9A227]/40 transition-colors"
              >
                {/* Row Top Info */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-black text-white">
                        {req.tenant_name || tenantMeta?.name_ar || req.tenant_slug}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                      >
                        <span aria-hidden="true">{meta.icon}</span>
                        <span>
                          {meta.label} ({entityType})
                        </span>
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-black ${
                          status === "approved"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                            : status === "rejected"
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : "bg-amber-500/15 text-[#C9A227] border-[#C9A227]/40"
                        }`}
                      >
                        {status === "approved"
                          ? "✅ approved"
                          : status === "rejected"
                          ? "❌ rejected"
                          : "⏳ pending"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className="font-mono text-slate-300">
                        slug: {req.tenant_slug}
                      </span>
                      {tenantMeta?.email && <span>✉️ {tenantMeta.email}</span>}
                      <span>
                        📅{" "}
                        {displayDate
                          ? new Date(displayDate).toLocaleString("ar-EG")
                          : "غير محدد"}
                      </span>
                      <span className="font-bold text-[#C9A227] tabular-nums">
                        💵 ${priceUsd}
                      </span>
                      {sub?.status && (
                        <span className="text-slate-300">
                          اشتراك:{" "}
                          <strong className="text-white">{sub.status}</strong>
                        </span>
                      )}
                    </div>

                    {status === "rejected" && req.rejection_reason && (
                      <div className="mt-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                        <strong>سبب الرفض:</strong> {req.rejection_reason}
                      </div>
                    )}
                  </div>

                  {/* Pending Actions */}
                  {status === "pending" && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={approvingId === req.id}
                        onClick={() => void handleApprove(req)}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {approvingId === req.id ? "جاري الاعتماد..." : "✅ اعتماد"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={approvingId === req.id}
                        onClick={() => handleOpenRejectModal(req)}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>❌ رفض</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* App Distribution Panel for Approved / Active */}
                {isApprovedOrActive && (
                  <div className="pt-4 border-t border-[#1E3A8A]/60 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={generatingTokenFor === slugKey}
                        onClick={() => void handleCopyEncryptedLinkForRow(req)}
                        className="px-3.5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
                      >
                        <Copy className="w-4 h-4" />
                        <span>
                          {generatingTokenFor === slugKey
                            ? "جاري التجهيز..."
                            : "نسخ الرابط"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={generatingTokenFor === slugKey}
                        onClick={() => void ensureTenantTokenAndOpenQr(req)}
                        className="px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 disabled:opacity-60 border border-[#C9A227]/60 text-[#C9A227] text-xs font-black flex items-center gap-1.5 cursor-pointer shadow"
                      >
                        <Link2 className="w-4 h-4" />
                        <span>
                          {generatingTokenFor === slugKey
                            ? "جاري التوليد..."
                            : "QR"}
                        </span>
                      </button>

                      <a
                        href={previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Eye className="w-4 h-4 text-sky-400" />
                        <span>👁️ معاينة التطبيق</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => void handleInstallPwa(req)}
                        className="px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-sky-500/40 text-sky-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Smartphone className="w-4 h-4" />
                        <span>📲 تثبيت PWA</span>
                      </button>

                      {apkUrl ? (
                        <a
                          href={apkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 text-xs font-bold flex items-center gap-1.5"
                        >
                          <Download className="w-4 h-4" />
                          <span>⬇️ تنزيل APK</span>
                        </a>
                      ) : (
                        <a
                          href={pwaBuilderUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#C9A227]/15 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold flex items-center gap-1.5"
                        >
                          <Factory className="w-4 h-4" />
                          <span>🏭 توليد APK عبر PWABuilder</span>
                        </a>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex items-center gap-1.5 break-all">
                        <span>Manifest:</span>
                        <a
                          href={manifestUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-[#C9A227] hover:underline inline-flex items-center gap-1"
                        >
                          <span>{manifestUrl}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>
                      <span className="text-slate-400">
                        iOS: استخدم Safari → إضافة إلى الشاشة الرئيسية، أو TestFlight
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Platform Info Card */}
      <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Info className="w-5 h-5 text-[#C9A227]" />
          <h3 className="text-sm font-black text-white">معلومات المنصات وأدوات التغليف</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3.5 space-y-1">
            <p className="font-black text-[#C9A227]">PWABuilder (Microsoft)</p>
            <p className="text-slate-300">مجاني — توليد APK / AAB مباشرة من Manifest</p>
          </div>
          <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3.5 space-y-1">
            <p className="font-black text-sky-300">Bubblewrap (Google)</p>
            <p className="text-slate-300">مجاني — أداة CLI رسمية لـ TWA على Android</p>
          </div>
          <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3.5 space-y-1">
            <p className="font-black text-emerald-300">Capacitor</p>
            <p className="text-slate-300">مجاني — تحكم كامل وصلاحيات النظام الأصلية</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400 border-t border-[#1E3A8A]/50 pt-3">
          <span>ملاحظة: بناء تطبيق iOS يحتاج Mac + Apple Developer ($99/سنة).</span>
          {moduleManifestPreview && (
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Sparkles className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>
                سجل الوحدات الجاهز: {MODULE_APPS.length} تطبيق وحدة مستقل
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Reject Reason Modal (Conditional Mount) */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#112240] border border-rose-500/40 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">رفض طلب التسجيل</h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              المنشأة:{" "}
              <strong className="text-white">
                {rejectTarget.tenant_name || rejectTarget.tenant_slug}
              </strong>
            </p>
            <form onSubmit={handleConfirmReject} className="space-y-4">
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={4}
                required
                placeholder="اكتب سبب الرفض بوضوح للمنشأة..."
                className="w-full p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-xs text-white focus:outline-none focus:border-rose-400"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-xs font-bold text-slate-300 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isRejecting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-black text-white cursor-pointer"
                >
                  {isRejecting ? "جاري الحفظ..." : "تأكيد الرفض"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Encrypted Link + QR Modal (Conditional Mount) */}
      {distModalReq && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white">
                  🔗 الرابط المشفر ورمز QR
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {distModalReq.tenant_name || distModalReq.tenant_slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDistModalReq(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div
              id="qr-print-area"
              className="bg-white rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-center"
            >
              <QRCodeSVG value={distModalUrl} size={200} level="M" includeMargin />
              <div className="text-[#0A192F] space-y-0.5">
                <p className="font-black text-sm">
                  {distModalReq.tenant_name || distModalReq.tenant_slug}
                </p>
                <p className="text-[11px] font-mono break-all max-w-[320px]">
                  {distModalReq.tenant_slug}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] text-slate-400 font-bold">
                رابط الدخول المشفر:
              </p>
              <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3 font-mono text-[11px] text-[#C9A227] break-all select-all">
                {distModalUrl}
              </div>
              <p className="text-[10px] text-slate-400 font-mono">
                access_token: {distModalToken ? `${distModalToken.slice(0, 8)}••••••••` : '—'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyLink(distModalUrl)}
                className="px-3 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>📋 نسخ الرابط</span>
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `رابط تطبيق ${distModalReq.tenant_name || distModalReq.tenant_slug}:\n${distModalUrl}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                <span>📱 مشاركة واتساب</span>
              </a>

              <button
                type="button"
                onClick={() => handlePrintQr()}
                className="px-3 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/40 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#C9A227]" />
                <span>🖨️ طباعة QR</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnerAppDistributionTab;
