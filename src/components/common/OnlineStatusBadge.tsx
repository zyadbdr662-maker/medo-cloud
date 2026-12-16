import React, { useEffect, useState } from "react";
import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { useOnlineStatus } from "../../hooks/useOnlineStatus";
import {
  OFFLINE_SALES_UPDATED_EVENT,
  getPendingOfflineSalesCount,
} from "../../services/offlinePosStorage";

interface OnlineStatusBadgeProps {
  tenantSlug?: string;
  compact?: boolean;
  className?: string;
}

export const OnlineStatusBadge: React.FC<OnlineStatusBadgeProps> = ({
  tenantSlug,
  compact = false,
  className = "",
}) => {
  const isOnline = useOnlineStatus();
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    const refreshCount = async () => {
      try {
        const count = await getPendingOfflineSalesCount(tenantSlug);
        if (mounted) setPendingCount(count);
      } catch {
        // ignore storage read error
      }
    };

    void refreshCount();
    const handleUpdate = () => {
      void refreshCount();
    };
    window.addEventListener(OFFLINE_SALES_UPDATED_EVENT, handleUpdate);
    window.addEventListener("online", handleUpdate);
    return () => {
      mounted = false;
      window.removeEventListener(OFFLINE_SALES_UPDATED_EVENT, handleUpdate);
      window.removeEventListener("online", handleUpdate);
    };
  }, [tenantSlug, isOnline]);

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold select-none transition-colors ${
        isOnline
          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
          : "bg-rose-500/15 border-rose-500/40 text-rose-300 animate-pulse"
      } ${className}`}
      title={
        isOnline
          ? "متصل بالإنترنت والسحابة"
          : "غير متصل بالإنترنت — يتم حفظ الفواتير محلياً للمزامنة التلقائية لاحقاً"
      }
    >
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${
          isOnline ? "bg-emerald-400" : "bg-rose-400"
        }`}
      />
      {isOnline ? (
        <Wifi className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      ) : (
        <WifiOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
      )}
      <span>{isOnline ? "متصل" : "غير متصل (أوفلاين)"}</span>
      {!compact && pendingCount > 0 && (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#C9A227] text-[#0A192F] text-[10px] font-black tabular-nums">
          <RefreshCw className="w-2.5 h-2.5" />
          {pendingCount}
        </span>
      )}
    </div>
  );
};

export default OnlineStatusBadge;
