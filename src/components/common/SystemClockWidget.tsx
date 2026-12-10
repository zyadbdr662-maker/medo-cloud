import React, { useEffect, useState } from "react";
import { Clock, Wifi, WifiOff, RefreshCw } from "lucide-react";
import { offlineFirstSync } from "../../services/offlineFirstSupabaseSync";

interface SystemClockWidgetProps {
  compact?: boolean;
}

export const SystemClockWidget: React.FC<SystemClockWidgetProps> = ({ compact = false }) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  useEffect(() => {
    const interval = setInterval(() => {
      try {
        setNow(new Date());
      } catch {
        // Safe fallback
      }
    }, 1000);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
    }

    const unsub = offlineFirstSync.subscribe((status) => {
      setIsOnline(status.isOnline);
      setPendingCount(status.pendingCount);
      setIsSyncing(status.isSyncing);
    });

    return () => {
      clearInterval(interval);
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      }
      unsub();
    };
  }, []);

  let formattedTime = "";
  let formattedGregorian = "";
  let formattedHijri = "";

  try {
    formattedTime = now.toLocaleTimeString("ar-YE", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
    formattedGregorian = now.toLocaleDateString("ar-YE", {
      weekday: compact ? undefined : "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    formattedHijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(now);
  } catch {
    formattedTime = now.toTimeString().slice(0, 8);
    formattedGregorian = now.toISOString().slice(0, 10);
  }

  return (
    <div
      className="flex items-center gap-2.5 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-1.5 shadow-inner shrink-0"
      dir="rtl"
      title={`التاريخ الميلادي: ${formattedGregorian}${formattedHijri ? ` | الهجري: ${formattedHijri}` : ""}`}
    >
      <div className="flex items-center gap-1.5 text-amber-400">
        <Clock className="w-4 h-4 shrink-0" />
        <span className="font-mono text-xs font-black tracking-wide text-slate-100 whitespace-nowrap" dir="ltr">
          {formattedTime}
        </span>
      </div>

      {!compact && (
        <div className="hidden 2xl:flex flex-col border-r border-[#1E3A8A]/60 pr-2.5 leading-tight">
          <span className="text-[10px] font-bold text-slate-200 whitespace-nowrap">{formattedGregorian}</span>
          {formattedHijri && (
            <span className="text-[9px] text-amber-300/90 font-medium whitespace-nowrap">{formattedHijri}</span>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => offlineFirstSync.forceFlushQueue()}
        className={`flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
          !isOnline
            ? "bg-amber-950/70 text-amber-300 border-amber-600/40"
            : isSyncing
            ? "bg-blue-950/70 text-blue-300 border-blue-600/40"
            : pendingCount > 0
            ? "bg-indigo-950/70 text-indigo-300 border-indigo-500/40"
            : "bg-emerald-950/60 text-emerald-300 border-emerald-600/30"
        }`}
        title={
          !isOnline
            ? "يعمل بدون اتصال (IndexedDB Offline)"
            : pendingCount > 0
            ? `${pendingCount} حركة بانتظار المزامنة — اضغط للمزامنة الآن`
            : "متصل ومتزامن مع السحابة"
        }
      >
        {!isOnline ? (
          <>
            <WifiOff className="w-3 h-3" />
            <span className="hidden sm:inline">محلي</span>
          </>
        ) : isSyncing ? (
          <>
            <RefreshCw className="w-3 h-3 animate-spin" />
            <span className="hidden sm:inline">مزامنة...</span>
          </>
        ) : (
          <>
            <Wifi className="w-3 h-3" />
            <span className="hidden sm:inline">{pendingCount > 0 ? `معلق (${pendingCount})` : "متزامن"}</span>
          </>
        )}
      </button>
    </div>
  );
};

export default SystemClockWidget;
