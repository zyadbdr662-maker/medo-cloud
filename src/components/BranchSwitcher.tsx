import React, { useEffect, useState } from "react";
import { Building2, GitBranch, Lock } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { useActiveBranch, BRANCH_CHANGED_EVENT } from "../hooks/useActiveBranch";

interface BranchItem {
  id: string;
  branch_name: string;
  branch_code?: string | null;
}

interface BranchSwitcherProps {
  className?: string;
}

export const BranchSwitcher: React.FC<BranchSwitcherProps> = ({ className = "" }) => {
  const { activeBranchId, isHQ, role, setActiveBranch } = useActiveBranch();
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [lockedBranchName, setLockedBranchName] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;

    const loadBranchData = async () => {
      let activeSlug = "medo-tech";
      try {
        activeSlug = (
          TenantIsolationService.resolveActiveTenant?.() ||
          TenantIsolationService.getActiveTenant?.() ||
          localStorage.getItem("medo_active_tenant_slug") ||
          "medo-tech"
        )
          .trim()
          .toLowerCase();
      } catch {
        activeSlug = "medo-tech";
      }

      if (isHQ) {
        if (mounted) setIsLoading(true);
        try {
          const { data, error } = await supabase
            .from("branches")
            .select("id, branch_name, branch_code")
            .eq("tenant_slug", activeSlug)
            .eq("is_active", true);

          if (mounted) {
            setBranches(!error && Array.isArray(data) ? (data as BranchItem[]) : []);
          }
        } catch {
          if (mounted) setBranches([]);
        } finally {
          if (mounted) setIsLoading(false);
        }
      } else if (activeBranchId) {
        try {
          const { data, error } = await supabase
            .from("branches")
            .select("id, branch_name, branch_code")
            .eq("tenant_slug", activeSlug)
            .eq("id", activeBranchId)
            .maybeSingle();

          if (mounted) {
            setLockedBranchName(
              !error && data?.branch_name ? String(data.branch_name) : ""
            );
          }
        } catch {
          if (mounted) setLockedBranchName("");
        }
      } else {
        if (mounted) {
          setBranches([]);
          setLockedBranchName("");
        }
      }
    };

    void loadBranchData();

    const handleTenantSwitch = () => {
      void loadBranchData();
    };
    window.addEventListener("tenant_switched", handleTenantSwitch);
    return () => {
      mounted = false;
      window.removeEventListener("tenant_switched", handleTenantSwitch);
    };
  }, [isHQ, activeBranchId]);

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newId = (e.target.value || "").trim();
    try {
      if (newId) {
        localStorage.setItem("medo_active_branch_id", newId);
      } else {
        localStorage.removeItem("medo_active_branch_id");
      }
    } catch {
      // تجاهل أخطاء التخزين المحلي
    }

    setActiveBranch(newId || null);

    try {
      window.dispatchEvent(
        new CustomEvent(BRANCH_CHANGED_EVENT, { detail: newId || null })
      );
    } catch {
      // تجاهل أخطاء إطلاق الحدث
    }
  };

  if (!isHQ && !activeBranchId) {
    return null;
  }

  if (!isHQ) {
    const displayBranch = lockedBranchName || activeBranchId || "الفرع النشط";
    return (
      <div
        className={`w-full max-w-full overflow-hidden flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/50 text-[#C9A227] shadow-sm ${className}`}
        dir="rtl"
        title={role ? `${displayBranch} (${role})` : displayBranch}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Building2 className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
          <span className="text-[11px] font-bold truncate">{displayBranch}</span>
        </div>
        <Lock className="w-3 h-3 text-[#C9A227]/80 shrink-0" />
      </div>
    );
  }

  const safeBranches = Array.isArray(branches) ? branches : [];

  return (
    <div
      className={`w-full max-w-full overflow-hidden rounded-lg bg-[#112240] border border-[#C9A227]/40 p-1.5 shadow-sm ${className}`}
      dir="rtl"
    >
      <div className="flex items-center gap-1.5 mb-1 px-1">
        <GitBranch className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
        <span className="text-[10px] font-bold text-[#C9A227] truncate">
          الفرع النشط (المركز الرئيسي)
        </span>
      </div>
      <select
        value={activeBranchId || ""}
        onChange={handleSelectChange}
        disabled={isLoading}
        aria-label="اختيار الفرع النشط"
        className="w-full max-w-full min-w-0 bg-[#0A192F] border border-[#1E3A8A]/70 focus:border-[#C9A227] rounded-md px-2 py-1.5 text-xs font-bold text-slate-100 outline-none cursor-pointer truncate transition-colors disabled:opacity-60"
      >
        <option value="" className="bg-[#0A192F] text-[#C9A227]">
          جميع الفروع (HQ)
        </option>
        {safeBranches.map((branch) => (
          <option
            key={branch.id}
            value={branch.id}
            className="bg-[#0A192F] text-slate-100"
          >
            {branch.branch_name}
            {branch.branch_code ? ` (${branch.branch_code})` : ""}
          </option>
        ))}
      </select>
    </div>
  );
};

export default BranchSwitcher;
