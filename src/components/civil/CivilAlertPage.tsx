import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Download,
  LocateFixed,
  LogIn,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Volume2,
  VolumeX,
  WifiOff,
  X,
  XCircle,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { useActiveBranch } from "../../hooks/useActiveBranch";
import { PWAInstallButton } from "../PWAInstallButton";
import { SuiteSettingsView } from "../SuiteSettingsView";

export interface CivilAlertPageProps {
  tenantSlug: string;
  branchId?: string;
  onShowLogin?: () => void;
}

type AlertType = "drone" | "fire" | "power" | "medical" | "other";
type AlertSeverity = "low" | "medium" | "high" | "critical";
type AlertStatus = "pending" | "confirmed" | "resolved" | "false";
type FacilityType = "power" | "water" | "hospital" | "warehouse" | "other";
type CivilTab = "new_alert" | "alerts" | "facilities";

interface CivilAlertRecord {
  id: string;
  tenant_slug: string;
  alert_type: AlertType;
  title: string;
  description: string | null;
  lat: number | null;
  lng: number | null;
  severity: AlertSeverity;
  status: AlertStatus;
  created_by: string | null;
  created_at: string;
  confirmed_at: string | null;
  confirmed_by: string | null;
}

interface CriticalFacilityRecord {
  id: string;
  tenant_slug: string;
  name_ar: string;
  facility_type: FacilityType;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

interface QueuedCivilAlert {
  localId: string;
  tenant_slug: string;
  alert_type: AlertType;
  title: string;
  description: string;
  lat: number | null;
  lng: number | null;
  severity: AlertSeverity;
  status: "pending";
  created_by: string;
  queued_at: string;
}

const ALERT_TYPE_META: Record<AlertType, { label: string; icon: string }> = {
  drone: { label: "مسيّرة", icon: "🛸" },
  fire: { label: "حريق", icon: "🔥" },
  power: { label: "كهرباء", icon: "⚡" },
  medical: { label: "طبي", icon: "🚑" },
  other: { label: "أخرى", icon: "📢" },
};

const SEVERITY_META: Record<AlertSeverity, { label: string; badgeClass: string }> = {
  low: {
    label: "منخفض",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  },
  medium: {
    label: "متوسط",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  high: {
    label: "عالٍ",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  },
  critical: {
    label: "حرج",
    badgeClass: "bg-rose-600/20 text-rose-300 border-rose-500/50",
  },
};

const STATUS_META: Record<AlertStatus, { label: string; className: string }> = {
  pending: {
    label: "قيد المراجعة",
    className: "bg-amber-500/15 text-[#C9A227] border-[#C9A227]/40",
  },
  confirmed: {
    label: "مؤكد",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  },
  resolved: {
    label: "تمت المعالجة",
    className: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  },
  false: {
    label: "بلاغ كاذب / مرفوض",
    className: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  },
};

const FACILITY_TYPE_META: Record<FacilityType, { label: string; icon: string }> = {
  power: { label: "محطة كهرباء", icon: "⚡" },
  water: { label: "محطة مياه", icon: "💧" },
  hospital: { label: "مستشفى / طوارئ", icon: "🏥" },
  warehouse: { label: "مستودع / إمداد", icon: "🏭" },
  other: { label: "منشأة أخرى", icon: "🏛️" },
};

function playAlertBeep(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const triggerTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    triggerTone(880, now, 0.16);
    triggerTone(1046.5, now + 0.2, 0.22);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay restrictions
  }
}

function readOfflineQueue(queueKey: string): QueuedCivilAlert[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(queueKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(queueKey: string, items: QueuedCivilAlert[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) {
      localStorage.removeItem(queueKey);
    } else {
      localStorage.setItem(queueKey, JSON.stringify(items));
    }
  } catch {
    // ignore storage quota errors
  }
}

export const CivilAlertPage: React.FC<CivilAlertPageProps> = ({
  tenantSlug,
  branchId = "",
  onShowLogin,
}) => {
  const { activeSlug: branchHookSlug, activeBranchId: hookBranchId } = useActiveBranch();
  const activeSlug = (tenantSlug || branchHookSlug || "").trim().toLowerCase();
  const activeBranchId = (branchId || hookBranchId || "").trim();
  const queueStorageKey = `civil_alerts_queue_${activeSlug}`;

  const [activeTab, setActiveTab] = useState<CivilTab>("new_alert");
  const [showSettings, setShowSettings] = useState<boolean>(false);

  // Header metadata
  const [tenantDisplayName, setTenantDisplayName] = useState<string>(activeSlug);
  const [branchDisplayName, setBranchDisplayName] = useState<string>("الفرع الرئيسي");

  // Audio & connectivity state
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [queuedCount, setQueuedCount] = useState<number>(() =>
    readOfflineQueue(queueStorageKey).length
  );

  // Data state
  const [alerts, setAlerts] = useState<CivilAlertRecord[]>([]);
  const [facilities, setFacilities] = useState<CriticalFacilityRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const seenAlertIdsRef = useRef<Set<string> | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (type: "success" | "error" | "info", message: string) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ type, message });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 4500);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // New Alert Form State
  const [alertType, setAlertType] = useState<AlertType>("fire");
  const [alertTitle, setAlertTitle] = useState<string>("");
  const [alertDescription, setAlertDescription] = useState<string>("");
  const [alertLat, setAlertLat] = useState<string>("");
  const [alertLng, setAlertLng] = useState<string>("");
  const [alertSeverity, setAlertSeverity] = useState<AlertSeverity>("high");
  const [locating, setLocating] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [submittingAlert, setSubmittingAlert] = useState<boolean>(false);

  // Alerts Filters & Action State
  const [alertSearch, setAlertSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"all" | AlertStatus>("all");
  const [severityFilter, setSeverityFilter] = useState<"all" | AlertSeverity>("all");
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);

  // Critical Facilities Modal State
  const [isFacilityModalOpen, setIsFacilityModalOpen] = useState<boolean>(false);
  const [editingFacility, setEditingFacility] = useState<CriticalFacilityRecord | null>(null);
  const [facName, setFacName] = useState<string>("");
  const [facType, setFacType] = useState<FacilityType>("hospital");
  const [facLat, setFacLat] = useState<string>("");
  const [facLng, setFacLng] = useState<string>("");
  const [facPhone, setFacPhone] = useState<string>("");
  const [facNotes, setFacNotes] = useState<string>("");
  const [facActive, setFacActive] = useState<boolean>(true);
  const [savingFacility, setSavingFacility] = useState<boolean>(false);

  const loadAllData = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!activeSlug) {
        setLoadError("معرّف المنشأة (tenant_slug) مفقود");
        setLoading(false);
        return;
      }
      if (!opts?.silent) setLoading(true);
      setLoadError(null);

      try {
        const [tenantRes, branchRes, alertsRes, facRes] = await Promise.all([
          supabase
            .from("tenants")
            .select("name_ar, name_en")
            .eq("tenant_slug", activeSlug)
            .maybeSingle(),
          activeBranchId
            ? supabase
                .from("branches")
                .select("branch_name, branch_code")
                .eq("tenant_slug", activeSlug)
                .eq("id", activeBranchId)
                .maybeSingle()
            : supabase
                .from("branches")
                .select("branch_name, branch_code")
                .eq("tenant_slug", activeSlug)
                .order("is_default", { ascending: false })
                .limit(1)
                .maybeSingle(),
          supabase
            .from("civil_alerts")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .order("created_at", { ascending: false }),
          supabase
            .from("critical_facilities")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .order("created_at", { ascending: false }),
        ]);

        const errs: string[] = [];

        if (tenantRes.data?.name_ar || tenantRes.data?.name_en) {
          setTenantDisplayName(
            String(tenantRes.data.name_ar || tenantRes.data.name_en)
          );
        } else {
          setTenantDisplayName(activeSlug);
        }

        if (branchRes.data?.branch_name) {
          setBranchDisplayName(String(branchRes.data.branch_name));
        } else if (activeBranchId) {
          setBranchDisplayName(activeBranchId);
        } else {
          setBranchDisplayName("الفرع الرئيسي");
        }

        if (alertsRes.error) {
          errs.push(`تعذر جلب البلاغات (civil_alerts): ${alertsRes.error.message}`);
        } else {
          const nextAlerts = (alertsRes.data || []) as CivilAlertRecord[];
          const nextIds = new Set(nextAlerts.map((a) => String(a.id)));
          if (seenAlertIdsRef.current !== null && !isMuted) {
            let hasNew = false;
            nextIds.forEach((id) => {
              if (!seenAlertIdsRef.current?.has(id)) {
                hasNew = true;
              }
            });
            if (hasNew) {
              playAlertBeep();
              showToast("info", "🚨 ورد بلاغ جديد في غرفة العمليات");
            }
          }
          seenAlertIdsRef.current = nextIds;
          setAlerts(nextAlerts);
        }

        if (facRes.error) {
          errs.push(
            `تعذر جلب المنشآت الحيوية (critical_facilities): ${facRes.error.message}`
          );
        } else {
          setFacilities((facRes.data || []) as CriticalFacilityRecord[]);
        }

        if (errs.length > 0) {
          setLoadError(errs.join(" • "));
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "حدث خطأ غير متوقع أثناء تحميل البيانات";
        setLoadError(msg);
      } finally {
        setLoading(false);
      }
    },
    [activeSlug, activeBranchId, isMuted, showToast]
  );

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  // Flush offline queue when online
  const flushOfflineQueue = useCallback(async () => {
    if (!activeSlug) return;
    const queued = readOfflineQueue(queueStorageKey);
    if (queued.length === 0) {
      setQueuedCount(0);
      return;
    }

    const remaining: QueuedCivilAlert[] = [];
    let sentCount = 0;

    for (const item of queued) {
      const { error } = await supabase.from("civil_alerts").insert({
        tenant_slug: activeSlug,
        alert_type: item.alert_type,
        title: item.title,
        description: item.description || null,
        lat: item.lat,
        lng: item.lng,
        severity: item.severity,
        status: "pending",
        created_by: item.created_by,
      });

      if (error) {
        remaining.push(item);
      } else {
        sentCount += 1;
      }
    }

    writeOfflineQueue(queueStorageKey, remaining);
    setQueuedCount(remaining.length);

    if (sentCount > 0) {
      showToast("success", `✅ تم إرسال ${sentCount} بلاغ من الطابور المحلي بنجاح`);
      void loadAllData({ silent: true });
    }
    if (remaining.length > 0) {
      showToast(
        "error",
        `تعذر إرسال ${remaining.length} بلاغ من الطابور — سيعاد المحاولة عند استقرار الاتصال`
      );
    }
  }, [activeSlug, queueStorageKey, showToast, loadAllData]);

  // Listen for browser online / offline events with cleanup
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleOnline = () => {
      setIsOnline(true);
      void flushOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (navigator.onLine) {
      void flushOfflineQueue();
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [flushOfflineQueue]);

  // Modal Escape key & body overflow cleanup
  useEffect(() => {
    if (!isFacilityModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFacilityModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (typeof document !== "undefined") {
        document.body.style.overflow = "";
        document.body.style.touchAction = "";
      }
    };
  }, [isFacilityModalOpen]);

  const handleDetectLocation = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      const msg = "المتصفح أو الجهاز لا يدعم تحديد الموقع الجغرافي (Geolocation)";
      setGeoError(msg);
      showToast("error", msg);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setAlertLat(pos.coords.latitude.toFixed(6));
        setAlertLng(pos.coords.longitude.toFixed(6));
        setLocating(false);
        showToast("success", "📍 تم تحديد الإحداثيات بنجاح");
      },
      (err) => {
        setLocating(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? "تم رفض صلاحية الوصول للموقع — يرجى تفعيل GPS أو الإدخال اليدوي"
            : err.code === err.POSITION_UNAVAILABLE
            ? "تعذر الحصول على إشارة الموقع الحالية"
            : err.code === err.TIMEOUT
            ? "انتهت مهلة تحديد الموقع — حاول مجدداً أو أدخل الإحداثيات يدوياً"
            : `تعذر تحديد الموقع: ${err.message}`;
        setGeoError(msg);
        showToast("error", msg);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  };

  const getOperatorLabel = (): string => {
    try {
      return (
        localStorage.getItem("mdo_logged_user_email") ||
        localStorage.getItem("medo_user_email") ||
        "operator"
      );
    } catch {
      return "operator";
    }
  };

  const handleSubmitAlert = async () => {
    if (!alertTitle.trim()) {
      showToast("error", "يرجى إدخال عنوان البلاغ");
      return;
    }
    if (!activeSlug) {
      showToast("error", "معرّف المنشأة مفقود");
      return;
    }

    const parsedLat = alertLat.trim() !== "" ? Number(alertLat.trim()) : null;
    const parsedLng = alertLng.trim() !== "" ? Number(alertLng.trim()) : null;
    if (
      (parsedLat !== null && Number.isNaN(parsedLat)) ||
      (parsedLng !== null && Number.isNaN(parsedLng))
    ) {
      showToast("error", "يرجى إدخال قيم رقمية صحيحة لخطوط الطول والعرض");
      return;
    }

    const operator = getOperatorLabel();
    const queueItem: QueuedCivilAlert = {
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tenant_slug: activeSlug,
      alert_type: alertType,
      title: alertTitle.trim(),
      description: alertDescription.trim(),
      lat: parsedLat,
      lng: parsedLng,
      severity: alertSeverity,
      status: "pending",
      created_by: operator,
      queued_at: new Date().toISOString(),
    };

    const queueFallback = (reason?: string) => {
      const currentQueue = readOfflineQueue(queueStorageKey);
      const updated = [...currentQueue, queueItem];
      writeOfflineQueue(queueStorageKey, updated);
      setQueuedCount(updated.length);
      setAlertTitle("");
      setAlertDescription("");
      showToast(
        "info",
        reason
          ? `حُفظ محلياً وسيُرسل عند عودة الإنترنت (${reason})`
          : "حُفظ محلياً وسيُرسل عند عودة الإنترنت"
      );
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queueFallback();
      return;
    }

    setSubmittingAlert(true);
    try {
      const { error } = await supabase.from("civil_alerts").insert({
        tenant_slug: activeSlug,
        alert_type: queueItem.alert_type,
        title: queueItem.title,
        description: queueItem.description || null,
        lat: queueItem.lat,
        lng: queueItem.lng,
        severity: queueItem.severity,
        status: "pending",
        created_by: queueItem.created_by,
      });

      if (error) {
        queueFallback(error.message);
        return;
      }

      setAlertTitle("");
      setAlertDescription("");
      showToast("success", "✅ تم إرسال البلاغ بنجاح");
      await loadAllData({ silent: true });
      setActiveTab("alerts");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      queueFallback(msg);
    } finally {
      setSubmittingAlert(false);
    }
  };

  const handleUpdateAlertStatus = async (alertId: string, nextStatus: AlertStatus) => {
    if (!activeSlug || updatingAlertId) return;
    setUpdatingAlertId(alertId);
    try {
      const operator = getOperatorLabel();
      const nowIso = new Date().toISOString();
      const updatePayload: Record<string, unknown> = {
        status: nextStatus,
      };
      if (nextStatus === "confirmed") {
        updatePayload.confirmed_at = nowIso;
        updatePayload.confirmed_by = operator;
      }

      const { error } = await supabase
        .from("civil_alerts")
        .update(updatePayload)
        .eq("tenant_slug", activeSlug)
        .eq("id", alertId);

      if (error) {
        showToast("error", `تعذر تحديث حالة البلاغ: ${error.message}`);
        return;
      }

      setAlerts((prev) =>
        prev.map((a) =>
          a.id === alertId
            ? {
                ...a,
                status: nextStatus,
                confirmed_at: nextStatus === "confirmed" ? nowIso : a.confirmed_at,
                confirmed_by: nextStatus === "confirmed" ? operator : a.confirmed_by,
              }
            : a
        )
      );
      showToast("success", `تم تحديث حالة البلاغ إلى: ${STATUS_META[nextStatus].label}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر تحديث البلاغ";
      showToast("error", msg);
    } finally {
      setUpdatingAlertId(null);
    }
  };

  const filteredAlerts = useMemo(() => {
    const q = alertSearch.trim().toLowerCase();
    return alerts.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (severityFilter !== "all" && item.severity !== severityFilter) return false;
      if (q) {
        const hay = [
          item.title || "",
          item.description || "",
          item.created_by || "",
          ALERT_TYPE_META[item.alert_type]?.label || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [alerts, statusFilter, severityFilter, alertSearch]);

  const handleExportCsv = () => {
    if (filteredAlerts.length === 0) {
      showToast("info", "لا توجد بلاغات للتصدير");
      return;
    }
    const headers = [
      "id",
      "tenant_slug",
      "alert_type",
      "title",
      "description",
      "lat",
      "lng",
      "severity",
      "status",
      "created_by",
      "created_at",
      "confirmed_at",
      "confirmed_by",
    ];
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? "").replace(/"/g, '""');
      return `"${str}"`;
    };
    const rows = filteredAlerts.map((a) =>
      [
        a.id,
        a.tenant_slug,
        a.alert_type,
        a.title,
        a.description || "",
        a.lat ?? "",
        a.lng ?? "",
        a.severity,
        a.status,
        a.created_by || "",
        a.created_at,
        a.confirmed_at || "",
        a.confirmed_by || "",
      ]
        .map(escapeCsv)
        .join(",")
    );
    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `civil_alerts_${activeSlug}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("success", "📤 تم تصدير البلاغات بصيغة CSV");
  };

  const openAddFacilityModal = () => {
    setEditingFacility(null);
    setFacName("");
    setFacType("hospital");
    setFacLat("");
    setFacLng("");
    setFacPhone("");
    setFacNotes("");
    setFacActive(true);
    setIsFacilityModalOpen(true);
  };

  const openEditFacilityModal = (fac: CriticalFacilityRecord) => {
    setEditingFacility(fac);
    setFacName(fac.name_ar || "");
    setFacType(fac.facility_type || "other");
    setFacLat(fac.lat !== null && fac.lat !== undefined ? String(fac.lat) : "");
    setFacLng(fac.lng !== null && fac.lng !== undefined ? String(fac.lng) : "");
    setFacPhone(fac.phone || "");
    setFacNotes(fac.notes || "");
    setFacActive(fac.is_active !== false);
    setIsFacilityModalOpen(true);
  };

  const handleSaveFacility = async () => {
    if (!facName.trim()) {
      showToast("error", "يرجى إدخال اسم المنشأة الحيوية");
      return;
    }
    if (!activeSlug) {
      showToast("error", "معرّف المنشأة مفقود");
      return;
    }

    const parsedLat = facLat.trim() !== "" ? Number(facLat.trim()) : null;
    const parsedLng = facLng.trim() !== "" ? Number(facLng.trim()) : null;
    if (
      (parsedLat !== null && Number.isNaN(parsedLat)) ||
      (parsedLng !== null && Number.isNaN(parsedLng))
    ) {
      showToast("error", "إحداثيات المنشأة غير صالحة");
      return;
    }

    setSavingFacility(true);
    try {
      const payload = {
        tenant_slug: activeSlug,
        name_ar: facName.trim(),
        facility_type: facType,
        lat: parsedLat,
        lng: parsedLng,
        phone: facPhone.trim() || null,
        notes: facNotes.trim() || null,
        is_active: facActive,
      };

      if (editingFacility) {
        const { error } = await supabase
          .from("critical_facilities")
          .update(payload)
          .eq("tenant_slug", activeSlug)
          .eq("id", editingFacility.id);
        if (error) {
          showToast("error", `تعذر تحديث المنشأة الحيوية: ${error.message}`);
          return;
        }
        showToast("success", "✅ تم تحديث المنشأة الحيوية بنجاح");
      } else {
        const { error } = await supabase.from("critical_facilities").insert(payload);
        if (error) {
          showToast("error", `تعذر إضافة المنشأة الحيوية: ${error.message}`);
          return;
        }
        showToast("success", "✅ تم إضافة المنشأة الحيوية بنجاح");
      }

      setIsFacilityModalOpen(false);
      await loadAllData({ silent: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "تعذر حفظ بيانات المنشأة";
      showToast("error", msg);
    } finally {
      setSavingFacility(false);
    }
  };

  const handleShowLoginAction = () => {
    try {
      localStorage.removeItem("civil_defense_authenticated");
      sessionStorage.removeItem("civil_defense_authenticated");
      window.dispatchEvent(new CustomEvent("medo:civil_defense_session_cleared"));
    } catch {
      // ignore storage errors
    }
    if (onShowLogin) onShowLogin();
  };

  if (showSettings) {
    return (
      <SuiteSettingsView
        suiteType="civil_defense"
        tenantSlug={activeSlug}
        branchId={activeBranchId}
        onBack={() => setShowSettings(false)}
        onShowLogin={handleShowLoginAction}
        onLogout={handleShowLoginAction}
      />
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0A192F] text-white font-['Cairo','Tajawal',sans-serif] pb-16"
    >
      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 left-4 z-50 px-4 py-3 rounded-xl border shadow-2xl text-xs font-bold ${
            toast.type === "success"
              ? "bg-emerald-950/95 border-emerald-400/60 text-emerald-100"
              : toast.type === "error"
              ? "bg-rose-950/95 border-rose-400/60 text-rose-100"
              : "bg-[#112240]/95 border-[#C9A227]/60 text-[#C9A227]"
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Top Header */}
      <header className="bg-[#112240] border-b border-[#C9A227]/35 px-4 py-3 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/60 flex items-center justify-center text-xl shrink-0">
              <span aria-hidden="true">🛡️</span>
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-[#C9A227] truncate">
                الإنذار المدني — {tenantDisplayName}
              </h1>
              <p className="text-[11px] text-slate-300 truncate">
                الفرع: {branchDisplayName} · {activeSlug}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMuted((prev) => !prev)}
              className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-xs font-bold text-slate-200 hover:border-[#C9A227] flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#C9A227]" />}
              <span>{isMuted ? "مكتوم" : "صوت التنبيه"}</span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadAllData()}
              className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-slate-200 hover:border-[#C9A227] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-4 h-4 text-[#C9A227]" />
              <span>الإعدادات</span>
            </button>

            <button
              type="button"
              onClick={() => handleShowLoginAction()}
              className="px-3 py-2 rounded-xl bg-[#0A192F] border border-rose-500/40 text-rose-200 hover:border-rose-400 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>إظهار شاشة الدخول</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Offline / Queued Alerts Banner */}
        {(!isOnline || queuedCount > 0) && (
          <div className="bg-amber-950/60 border border-amber-500/50 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-amber-200">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                {!isOnline
                  ? "أنت حالياً دون اتصال بالإنترنت — البلاغات تُحفظ محلياً وتُرسل تلقائياً فور عودة الشبكة."
                  : `يوجد ${queuedCount} بلاغ في الطابور المحلي بانتظار المزامنة.`}
              </span>
            </div>
            {isOnline && queuedCount > 0 && (
              <button
                type="button"
                onClick={() => void flushOfflineQueue()}
                className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black cursor-pointer"
              >
                إرسال الطابور الآن ({queuedCount})
              </button>
            )}
          </div>
        )}

        {/* Load Error Banner (No Silent Failure) */}
        {loadError && (
          <div
            role="alert"
            className="bg-rose-950/75 border border-rose-500/60 rounded-xl p-3.5 text-xs font-bold text-rose-200 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-2 bg-[#112240] p-1.5 rounded-2xl border border-[#C9A227]/30">
          <button
            type="button"
            onClick={() => setActiveTab("new_alert")}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-black transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
              activeTab === "new_alert"
                ? "bg-[#C9A227] text-[#0A192F]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>بلاغ جديد</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("alerts")}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-black transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
              activeTab === "alerts"
                ? "bg-[#C9A227] text-[#0A192F]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>البلاغات ({alerts.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("facilities")}
            className={`min-h-[44px] rounded-xl text-xs sm:text-sm font-black transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
              activeTab === "facilities"
                ? "bg-[#C9A227] text-[#0A192F]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>المنشآت الحيوية ({facilities.length})</span>
          </button>
        </div>

        {/* TAB 1: NEW ALERT */}
        {activeTab === "new_alert" && (
          <section className="bg-[#112240] border border-[#C9A227]/35 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="border-b border-[#C9A227]/20 pb-3">
              <h2 className="text-lg font-black text-[#C9A227]">إرسال بلاغ طوارئ جديد</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                يُرسل البلاغ مباشرة إلى غرفة العمليات المعزولة للمنشأة أو يُحفظ محلياً عند انقطاع الإنترنت
              </p>
            </div>

            {/* Alert Type Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#C9A227]">نوع الخطر *</label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {(Object.keys(ALERT_TYPE_META) as AlertType[]).map((typeKey) => {
                  const meta = ALERT_TYPE_META[typeKey];
                  const active = alertType === typeKey;
                  return (
                    <button
                      key={typeKey}
                      type="button"
                      onClick={() => setAlertType(typeKey)}
                      className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                        active
                          ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                          : "bg-[#0A192F] text-slate-200 border-[#C9A227]/30 hover:border-[#C9A227]"
                      }`}
                    >
                      <span aria-hidden="true">{meta.icon}</span>
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Severity Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#C9A227]">درجة الخطورة *</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(Object.keys(SEVERITY_META) as AlertSeverity[]).map((sevKey) => {
                  const meta = SEVERITY_META[sevKey];
                  const active = alertSeverity === sevKey;
                  return (
                    <button
                      key={sevKey}
                      type="button"
                      onClick={() => setAlertSeverity(sevKey)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-black cursor-pointer transition-colors ${
                        active
                          ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                          : "bg-[#0A192F] text-slate-200 border-[#C9A227]/30 hover:border-[#C9A227]"
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title & Description */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#C9A227]">عنوان البلاغ *</label>
                <input
                  type="text"
                  value={alertTitle}
                  onChange={(e) => setAlertTitle(e.target.value)}
                  placeholder="مثال: تصاعد دخان قرب المحطة الشمالية"
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-200">وصف وتفاصيل البلاغ</label>
                <textarea
                  rows={3}
                  value={alertDescription}
                  onChange={(e) => setAlertDescription(e.target.value)}
                  placeholder="اكتب التفاصيل الميدانية، عدد الإصابات أو الأضرار، أو أقرب معلم..."
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 focus:border-[#C9A227] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Location & Coordinates */}
            <div className="bg-[#0A192F] border border-[#C9A227]/25 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#C9A227]">الإحداثيات الجغرافية (GPS / يدوي)</span>
                <button
                  type="button"
                  disabled={locating}
                  onClick={() => handleDetectLocation()}
                  className="px-4 py-2 rounded-xl bg-[#112240] border border-[#C9A227]/60 hover:bg-[#C9A227]/15 text-[#C9A227] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <LocateFixed className="w-4 h-4" />
                  <span>{locating ? "جاري تحديد الموقع..." : "📍 تحديد موقعي"}</span>
                </button>
              </div>

              {geoError && (
                <div className="bg-rose-950/70 border border-rose-500/50 rounded-lg p-2.5 text-xs text-rose-200 font-bold">
                  ⚠️ {geoError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-300 font-bold">خط العرض (lat)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={alertLat}
                    onChange={(e) => setAlertLat(e.target.value)}
                    placeholder="12.785497"
                    className="w-full bg-[#112240] border border-[#C9A227]/30 focus:border-[#C9A227] rounded-xl px-3 py-2 text-sm text-white font-mono tabular-nums focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] text-slate-300 font-bold">خط الطول (lng)</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={alertLng}
                    onChange={(e) => setAlertLng(e.target.value)}
                    placeholder="45.018654"
                    className="w-full bg-[#112240] border border-[#C9A227]/30 focus:border-[#C9A227] rounded-xl px-3 py-2 text-sm text-white font-mono tabular-nums focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={submittingAlert}
              onClick={() => void handleSubmitAlert()}
              className="w-full min-h-[50px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-6 py-3 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submittingAlert ? "جاري إرسال البلاغ..." : "إرسال البلاغ"}
            </button>
          </section>
        )}

        {/* TAB 2: ALERTS LIST */}
        {activeTab === "alerts" && (
          <section className="space-y-4">
            {/* Search & Filters Bar */}
            <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={alertSearch}
                  onChange={(e) => setAlertSearch(e.target.value)}
                  placeholder="بحث في عنوان البلاغ أو الوصف أو المرسل..."
                  className="w-full bg-[#0A192F] border border-[#C9A227]/30 focus:border-[#C9A227] rounded-xl pr-9 pl-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as "all" | AlertStatus)}
                  className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl px-3 py-2 text-xs font-bold text-slate-200 focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="all">جميع الحالات</option>
                  <option value="pending">قيد المراجعة</option>
                  <option value="confirmed">مؤكد</option>
                  <option value="resolved">تمت المعالجة</option>
                  <option value="false">بلاغ كاذب / مرفوض</option>
                </select>

                <select
                  value={severityFilter}
                  onChange={(e) => setSeverityFilter(e.target.value as "all" | AlertSeverity)}
                  className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl px-3 py-2 text-xs font-bold text-slate-200 focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="all">جميع مستويات الخطورة</option>
                  <option value="critical">حرج</option>
                  <option value="high">عالٍ</option>
                  <option value="medium">متوسط</option>
                  <option value="low">منخفض</option>
                </select>

                <button
                  type="button"
                  onClick={() => handleExportCsv()}
                  className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 hover:bg-[#C9A227]/15 text-[#C9A227] text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>📤 تصدير CSV</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="bg-[#112240] border border-[#C9A227]/25 rounded-2xl p-10 text-center text-xs text-slate-300">
                جاري تحميل البلاغات...
              </div>
            ) : filteredAlerts.length === 0 ? (
              <div className="bg-[#112240] border border-[#C9A227]/25 rounded-2xl p-10 text-center space-y-2">
                <p className="text-sm font-bold text-white">لا توجد بلاغات مطابقة</p>
                <p className="text-xs text-slate-400">يمكنك إرسال بلاغ جديد من تبويب "بلاغ جديد".</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAlerts.map((item) => {
                  const tMeta = ALERT_TYPE_META[item.alert_type] || ALERT_TYPE_META.other;
                  const sMeta = SEVERITY_META[item.severity] || SEVERITY_META.medium;
                  const stMeta = STATUS_META[item.status] || STATUS_META.pending;
                  const busy = updatingAlertId === item.id;

                  return (
                    <div
                      key={item.id}
                      className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-lg" aria-hidden="true">
                              {tMeta.icon}
                            </span>
                            <h3 className="text-base font-black text-white">{item.title}</h3>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-black ${sMeta.badgeClass}`}
                            >
                              الخطورة: {sMeta.label}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${stMeta.className}`}
                            >
                              {stMeta.label}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-slate-300 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1 tabular-nums">
                            <span>النوع: {tMeta.label}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              التاريخ:{" "}
                              {item.created_at
                                ? new Date(item.created_at).toLocaleString("ar-EG")
                                : "—"}
                            </span>
                            {item.created_by && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>المرسل: {item.created_by}</span>
                              </>
                            )}
                            {item.lat !== null && item.lng !== null && (
                              <>
                                <span aria-hidden="true">·</span>
                                <a
                                  href={`geo:${item.lat},${item.lng}`}
                                  className="text-[#C9A227] hover:underline font-mono"
                                >
                                  🗺️ {item.lat}, {item.lng}
                                </a>
                              </>
                            )}
                          </div>
                          {item.confirmed_at && (
                            <p className="text-[11px] text-emerald-300 tabular-nums">
                              ✓ تأكيد بواسطة {item.confirmed_by || "مشرف"} في{" "}
                              {new Date(item.confirmed_at).toLocaleString("ar-EG")}
                            </p>
                          )}
                        </div>

                        {/* Status Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={busy || item.status === "confirmed"}
                            onClick={() => void handleUpdateAlertStatus(item.id, "confirmed")}
                            className="px-3 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/50 hover:bg-emerald-600/30 text-emerald-300 text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-45"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تأكيد</span>
                          </button>

                          <button
                            type="button"
                            disabled={busy || item.status === "resolved"}
                            onClick={() => void handleUpdateAlertStatus(item.id, "resolved")}
                            className="px-3 py-2 rounded-xl bg-sky-600/20 border border-sky-500/50 hover:bg-sky-600/30 text-sky-300 text-xs font-black cursor-pointer disabled:opacity-45"
                          >
                            حلّ
                          </button>

                          <button
                            type="button"
                            disabled={busy || item.status === "false"}
                            onClick={() => void handleUpdateAlertStatus(item.id, "false")}
                            className="px-3 py-2 rounded-xl bg-rose-600/20 border border-rose-500/50 hover:bg-rose-600/30 text-rose-300 text-xs font-black flex items-center gap-1 cursor-pointer disabled:opacity-45"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>رفض</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: CRITICAL FACILITIES */}
        {activeTab === "facilities" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4">
              <div>
                <h2 className="text-base font-black text-[#C9A227]">دليل المنشآت الحيوية</h2>
                <p className="text-xs text-slate-300">
                  محطات الكهرباء والمياه والمستشفيات والمستودعات المرتبطة بالمنشأة
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAddFacilityModal()}
                className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة منشأة حيوية</span>
              </button>
            </div>

            {loading ? (
              <div className="bg-[#112240] border border-[#C9A227]/25 rounded-2xl p-10 text-center text-xs text-slate-300">
                جاري تحميل المنشآت الحيوية...
              </div>
            ) : facilities.length === 0 ? (
              <div className="bg-[#112240] border border-[#C9A227]/25 rounded-2xl p-10 text-center space-y-2">
                <p className="text-sm font-bold text-white">لا توجد منشآت حيوية مسجلة بعد</p>
                <p className="text-xs text-slate-400">
                  أضف المستشفيات والمحطات الحيوية لتسهيل الاتصال السريع والوصول عبر الخريطة.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {facilities.map((fac) => {
                  const fMeta =
                    FACILITY_TYPE_META[fac.facility_type] || FACILITY_TYPE_META.other;
                  return (
                    <div
                      key={fac.id}
                      className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-xl shrink-0">
                              <span aria-hidden="true">{fMeta.icon}</span>
                            </div>
                            <div>
                              <h3 className="text-sm sm:text-base font-black text-white">
                                {fac.name_ar}
                              </h3>
                              <p className="text-[11px] text-slate-300">
                                {fMeta.label} · {fac.is_active ? "نشطة" : "متوقفة"}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEditFacilityModal(fac)}
                            className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold cursor-pointer hover:bg-[#C9A227]/10"
                          >
                            تعديل
                          </button>
                        </div>

                        {fac.notes && (
                          <p className="text-xs text-slate-300 leading-relaxed">{fac.notes}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#C9A227]/20">
                        {fac.phone && (
                          <a
                            href={`tel:${fac.phone}`}
                            className="px-3 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-black flex items-center gap-1.5"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>📞 اتصال ({fac.phone})</span>
                          </a>
                        )}
                        {fac.lat !== null && fac.lng !== null && (
                          <a
                            href={`geo:${fac.lat},${fac.lng}`}
                            className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] text-xs font-black flex items-center gap-1.5"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>🗺️ الخريطة</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Facility Add/Edit Modal */}
      {isFacilityModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain bg-[#112240] border-2 border-[#C9A227]/50 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#C9A227]/25 pb-3">
              <h3 className="text-base font-black text-[#C9A227]">
                {editingFacility ? "تعديل منشأة حيوية" : "إضافة منشأة حيوية"}
              </h3>
              <button
                type="button"
                onClick={() => setIsFacilityModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#0A192F] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1 sm:col-span-2">
                <label className="block font-bold text-[#C9A227]">اسم المنشأة الحيوية *</label>
                <input
                  type="text"
                  value={facName}
                  onChange={(e) => setFacName(e.target.value)}
                  placeholder="مثال: مستشفى الجمهورية التعليمي"
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-[#C9A227]">النوع</label>
                <select
                  value={facType}
                  onChange={(e) => setFacType(e.target.value as FacilityType)}
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="hospital">🏥 مستشفى / طوارئ</option>
                  <option value="power">⚡ محطة كهرباء</option>
                  <option value="water">💧 محطة مياه</option>
                  <option value="warehouse">🏭 مستودع / إمداد</option>
                  <option value="other">🏛️ أخرى</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-[#C9A227]">رقم الطوارئ / الهاتف</label>
                <input
                  type="tel"
                  dir="ltr"
                  value={facPhone}
                  onChange={(e) => setFacPhone(e.target.value)}
                  placeholder="+967 2 000 000"
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-200">خط العرض (lat)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={facLat}
                  onChange={(e) => setFacLat(e.target.value)}
                  placeholder="12.785497"
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 rounded-xl px-3 py-2 text-sm text-white font-mono tabular-nums focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="space-y-1">
                <label className="block font-bold text-slate-200">خط الطول (lng)</label>
                <input
                  type="text"
                  dir="ltr"
                  value={facLng}
                  onChange={(e) => setFacLng(e.target.value)}
                  placeholder="45.018654"
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 rounded-xl px-3 py-2 text-sm text-white font-mono tabular-nums focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="block font-bold text-slate-200">ملاحظات</label>
                <textarea
                  rows={2}
                  value={facNotes}
                  onChange={(e) => setFacNotes(e.target.value)}
                  placeholder="ساعات العمل، مسؤول التنسيق، الطاقة الاستيعابية..."
                  className="w-full bg-[#0A192F] border border-[#C9A227]/35 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <label className="flex items-center gap-2 sm:col-span-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={facActive}
                  onChange={(e) => setFacActive(e.target.checked)}
                  className="w-4 h-4 accent-[#C9A227]"
                />
                <span className="font-bold text-slate-200">المنشأة نشطة وجاهزة للخدمة</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#C9A227]/20">
              <button
                type="button"
                onClick={() => setIsFacilityModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] border border-slate-600 text-slate-200 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={savingFacility}
                onClick={() => void handleSaveFacility()}
                className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] text-xs font-black cursor-pointer disabled:opacity-60"
              >
                {savingFacility ? "جاري الحفظ..." : "حفظ المنشأة"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CivilAlertPage;
