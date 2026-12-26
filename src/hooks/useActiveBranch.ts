import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";

export const BRANCH_CHANGED_EVENT = "medo-branch-changed";

export type BranchRole =
  | "branch_manager"
  | "branch_accountant"
  | "cashier"
  | "branch_viewer"
  | "";

export interface UseActiveBranchResult {
  activeBranchId: string | null;
  activeSlug: string;
  isHQ: boolean;
  role: string;
  branchRole: BranchRole;
  isReadOnlyViewer: boolean;
  isBranchCashier: boolean;
  canWriteBranchData: boolean;
  canAccessFullAccounting: boolean;
  setActiveBranch: (branchId: string | null) => void;
  refreshTick: number;
}

interface BranchSnapshot {
  activeBranchId: string | null;
  isHQ: boolean;
  role: string;
}

function normalizeBranchRole(raw: string): BranchRole {
  const clean = (raw || "").trim().toLowerCase();
  if (
    clean === "branch_manager" ||
    clean === "branch_accountant" ||
    clean === "cashier" ||
    clean === "branch_viewer"
  ) {
    return clean;
  }
  return "";
}

function readBranchSnapshot(isPharmacyRoute = false, isCivilDefenseRoute = false): BranchSnapshot {
  if (typeof window === "undefined") {
    return { activeBranchId: null, isHQ: false, role: "" };
  }
  try {
    const rawBranchId = isPharmacyRoute
      ? (
          localStorage.getItem("pharmacy_activeBranchId") ||
          sessionStorage.getItem("pharmacy_activeBranchId") ||
          ""
        ).trim()
      : isCivilDefenseRoute
      ? (
          localStorage.getItem("civil_defense_activeBranchId") ||
          sessionStorage.getItem("civil_defense_activeBranchId") ||
          ""
        ).trim()
      : (localStorage.getItem("medo_active_branch_id") || "").trim();
    const rawIsHq = (localStorage.getItem("medo_is_hq") || "").trim().toLowerCase();
    const rawRole = (localStorage.getItem("medo_user_branch_role") || "").trim();

    return {
      activeBranchId: rawBranchId || null,
      isHQ: rawIsHq === "true",
      role: rawRole || "",
    };
  } catch {
    return { activeBranchId: null, isHQ: false, role: "" };
  }
}

export function useActiveBranch(): UseActiveBranchResult {
  const location = useLocation();
  const isPharmacyRoute = location.pathname.startsWith("/pharmacy");
  const isCivilDefenseRoute = location.pathname.startsWith("/civil-defense");
  const [snapshot, setSnapshot] = useState<BranchSnapshot>(() =>
    readBranchSnapshot(isPharmacyRoute, isCivilDefenseRoute)
  );
  const [refreshTick, setRefreshTick] = useState<number>(0);
  const lastRefreshRef = useRef<number | null>(null);

  const refreshMarker = (location.state as { _refresh?: number } | null)?._refresh;

  useEffect(() => {
    if (typeof refreshMarker === "number" && refreshMarker !== lastRefreshRef.current) {
      lastRefreshRef.current = refreshMarker;
      setRefreshTick((prev) => prev + 1);
    }
  }, [refreshMarker]);

  const refreshFromStorage = useCallback(() => {
    setSnapshot(readBranchSnapshot(isPharmacyRoute, isCivilDefenseRoute));
  }, [isPharmacyRoute, isCivilDefenseRoute]);

  useEffect(() => {
    refreshFromStorage();
  }, [refreshFromStorage]);

  // مزامنة branch_role من جدول branch_users للمستخدم غير المدير العام عند توفر البريد والفرع
  useEffect(() => {
    if (typeof window === "undefined") return;
    let mounted = true;

    const syncBranchRole = async () => {
      if (snapshot.isHQ || !snapshot.activeBranchId) return;

      let activeSlug = "";
      let userEmail = "";
      try {
        activeSlug = (
          isPharmacyRoute
            ? localStorage.getItem("pharmacy_activeTenantSlug") ||
              sessionStorage.getItem("pharmacy_activeTenantSlug") ||
              ""
            : isCivilDefenseRoute
            ? localStorage.getItem("civil_defense_activeTenantSlug") ||
              sessionStorage.getItem("civil_defense_activeTenantSlug") ||
              ""
            : TenantIsolationService.resolveActiveTenant?.() ||
              TenantIsolationService.getActiveTenant?.() ||
              localStorage.getItem("medo_active_tenant_slug") ||
              ""
        )
          .trim()
          .toLowerCase();

        userEmail = (
          localStorage.getItem("mdo_logged_user_email") ||
          localStorage.getItem("medo_user_email") ||
          ""
        )
          .trim()
          .toLowerCase();
      } catch {
        return;
      }

      if (!activeSlug || !userEmail) return;

      try {
        const { data, error } = await supabase
          .from("branch_users")
          .select("branch_role, is_active")
          .eq("tenant_slug", activeSlug)
          .eq("user_email", userEmail)
          .eq("branch_id", snapshot.activeBranchId)
          .eq("is_active", true)
          .maybeSingle();

        if (!mounted || error || !data) return;

        const fetchedRole = typeof data.branch_role === "string" ? data.branch_role.trim() : "";
        if (fetchedRole && fetchedRole !== snapshot.role) {
          try {
            localStorage.setItem("medo_user_branch_role", fetchedRole);
          } catch {
            // تجاهل أخطاء التخزين المحلي
          }
          setSnapshot((prev) => ({ ...prev, role: fetchedRole }));
        }
      } catch {
        // تجاهل الخطأ والبقاء على الدور المخزن محلياً
      }
    };

    void syncBranchRole();
    return () => {
      mounted = false;
    };
  }, [snapshot.isHQ, snapshot.activeBranchId, snapshot.role]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleBranchChanged = (event: Event) => {
      try {
        const customEvt = event as CustomEvent<string | null | undefined>;
        if (customEvt && "detail" in customEvt && customEvt.detail !== undefined) {
          const nextId =
            typeof customEvt.detail === "string" ? customEvt.detail.trim() || null : null;
          const base = readBranchSnapshot(isPharmacyRoute, isCivilDefenseRoute);
          setSnapshot({
            ...base,
            activeBranchId: nextId ?? base.activeBranchId,
          });
          return;
        }
      } catch {
        // تجاهل الخطأ والعودة لقراءة التخزين المحلي
      }
      refreshFromStorage();
    };

    const handleStorage = (e: StorageEvent) => {
      if (
        !e.key ||
        e.key === "medo_active_branch_id" ||
        e.key === "pharmacy_activeBranchId" ||
        e.key === "civil_defense_activeBranchId" ||
        e.key === "medo_is_hq" ||
        e.key === "medo_user_branch_role"
      ) {
        refreshFromStorage();
      }
    };

    window.addEventListener(BRANCH_CHANGED_EVENT, handleBranchChanged);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener(BRANCH_CHANGED_EVENT, handleBranchChanged);
      window.removeEventListener("storage", handleStorage);
    };
  }, [refreshFromStorage, isPharmacyRoute, isCivilDefenseRoute]);

  const setActiveBranch = useCallback((branchId: string | null) => {
    const cleanId = typeof branchId === "string" ? branchId.trim() : "";
    try {
      if (isPharmacyRoute) {
        if (cleanId) {
          localStorage.setItem("pharmacy_activeBranchId", cleanId);
          sessionStorage.setItem("pharmacy_activeBranchId", cleanId);
        } else {
          localStorage.removeItem("pharmacy_activeBranchId");
          sessionStorage.removeItem("pharmacy_activeBranchId");
        }
      } else if (isCivilDefenseRoute) {
        if (cleanId) {
          localStorage.setItem("civil_defense_activeBranchId", cleanId);
          sessionStorage.setItem("civil_defense_activeBranchId", cleanId);
        } else {
          localStorage.removeItem("civil_defense_activeBranchId");
          sessionStorage.removeItem("civil_defense_activeBranchId");
        }
      } else if (cleanId) {
        localStorage.setItem("medo_active_branch_id", cleanId);
      } else {
        localStorage.removeItem("medo_active_branch_id");
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }

    setSnapshot((prev) => ({
      ...prev,
      activeBranchId: cleanId || null,
    }));

    try {
      window.dispatchEvent(
        new CustomEvent(BRANCH_CHANGED_EVENT, { detail: cleanId || null })
      );
    } catch {
      // تجاهل أخطاء إطلاق الحدث
    }
  }, [isPharmacyRoute, isCivilDefenseRoute]);

  const branchRole = normalizeBranchRole(snapshot.role);
  const isReadOnlyViewer = !snapshot.isHQ && branchRole === "branch_viewer";
  const isBranchCashier = !snapshot.isHQ && branchRole === "cashier";
  const canWriteBranchData = snapshot.isHQ || !isReadOnlyViewer;
  const canAccessFullAccounting = snapshot.isHQ || !isBranchCashier;

  const activeSlug =
    typeof window === "undefined"
      ? "medo-tech"
      : (
          isPharmacyRoute
            ? new URLSearchParams(location.search).get("tenant") ||
              new URLSearchParams(location.search).get("client") ||
              localStorage.getItem("pharmacy_activeTenantSlug") ||
              sessionStorage.getItem("pharmacy_activeTenantSlug") ||
              ""
            : isCivilDefenseRoute
            ? new URLSearchParams(location.search).get("tenant") ||
              new URLSearchParams(location.search).get("client") ||
              localStorage.getItem("civil_defense_activeTenantSlug") ||
              sessionStorage.getItem("civil_defense_activeTenantSlug") ||
              ""
            : TenantIsolationService.resolveActiveTenant?.() ||
              TenantIsolationService.getActiveTenant?.() ||
              localStorage.getItem("medo_active_tenant_slug") ||
              "medo-tech"
        )
          .trim()
          .toLowerCase();

  return {
    activeBranchId: snapshot.activeBranchId,
    activeSlug,
    isHQ: snapshot.isHQ,
    role: snapshot.role,
    branchRole,
    isReadOnlyViewer,
    isBranchCashier,
    canWriteBranchData,
    canAccessFullAccounting,
    setActiveBranch,
    refreshTick,
  };
}

export default useActiveBranch;
