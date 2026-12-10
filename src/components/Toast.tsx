import React, { useEffect } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export interface ToastProps {
  message: string;
  type?: "success" | "error" | "info";
  duration?: number;
  onClose: () => void;
}

export const Toast: React.FC<ToastProps> = ({
  message,
  type = "info",
  duration = 4000,
  onClose,
}) => {
  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  const styleConfig = {
    success: {
      bg: "bg-emerald-950/95 border-emerald-500/50 text-emerald-200",
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />,
    },
    error: {
      bg: "bg-rose-950/95 border-rose-500/50 text-rose-200",
      icon: <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />,
    },
    info: {
      bg: "bg-slate-900/95 border-blue-500/50 text-slate-200",
      icon: <Info className="w-5 h-5 text-blue-400 shrink-0" />,
    },
  }[type] || {
    bg: "bg-slate-900/95 border-slate-700 text-slate-200",
    icon: <Info className="w-5 h-5 text-slate-400 shrink-0" />,
  };

  return (
    <div
      dir="rtl"
      className="fixed bottom-6 right-6 z-[9999] flex items-center gap-3 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-5 max-w-md min-w-[280px]"
    >
      <div className={`p-1 rounded-xl ${styleConfig.bg} border flex items-center gap-2.5 px-3 py-2 w-full`}>
        {styleConfig.icon}
        <span className="text-xs font-bold flex-1 leading-relaxed">{message}</span>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          title="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Toast;
