import { useState, useEffect, useCallback } from "react";

export const BRANCH_CHANGED_EVENT = "medo-branch-changed";

export interface UseActiveBranchResult {
  activeBranchId: string | null;
  isHQ: boolean;
  role: string;
  setActiveBranch: (branchId: string | null) => void;
}

interface BranchSnapshot {
  activeBranchId: string | null;
  isHQ: boolean;
  role: string;
}

function readBranchSnapshot(): BranchSnapshot {
  if (typeof window === "undefined") {
    return { activeBranchId: null, isHQ: false, role: "" };
  }
  try {
    const rawBranchId = (localStorage.getItem("medo_active_branch_id") || "").trim();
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
  const [snapshot, setSnapshot] = useState<BranchSnapshot>(() => readBranchSnapshot());

  const refreshFromStorage = useCallback(() => {
    setSnapshot(readBranchSnapshot());
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleBranchChanged = (event: Event) => {
      try {
        const customEvt = event as CustomEvent<string | null | undefined>;
        if (customEvt && "detail" in customEvt && customEvt.detail !== undefined) {
          const nextId =
            typeof customEvt.detail === "string" ? customEvt.detail.trim() || null : null;
          const base = readBranchSnapshot();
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
  }, [refreshFromStorage]);

  const setActiveBranch = useCallback((branchId: string | null) => {
    const cleanId = typeof branchId === "string" ? branchId.trim() : "";
    try {
      if (cleanId) {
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
  }, []);

  return {
    activeBranchId: snapshot.activeBranchId,
    isHQ: snapshot.isHQ,
    role: snapshot.role,
    setActiveBranch,
  };
}

export default useActiveBranch;
