import React from "react";
import {
  TrendingUp,
  ArrowDownCircle,
  Target,
  ShieldBan,
  HelpCircle,
  CloudOff,
  RefreshCw,
} from "lucide-react";

export interface KpiRibbonProps {
  positiveArTotal: number;
  positiveArCount: number;
  negativeAdvancesTotal: number;
  negativeAdvancesCount: number;
  recoveryOpportunityABTotal: number;
  recoveryOpportunityABCount: number;
  creditBlockedCount: number;
  unclassifiedCount: number;
  unclassifiedTotal: number;
  pendingSyncCount: number;
  isSyncing: boolean;
  isOnline: boolean;
  onSyncNow: () => void;
  onOpenNegativeTab: () => void;
  onFilterRisk?: (risk: "AB" | "BLOCKED" | "UNCLASSIFIED" | "POSITIVE") => void;
}

const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const KpiRibbon: React.FC<KpiRibbonProps> = ({
  positiveArTotal,
  positiveArCount,
  negativeAdvancesTotal,
  negativeAdvancesCount,
  recoveryOpportunityABTotal,
  recoveryOpportunityABCount,
  creditBlockedCount,
  unclassifiedCount,
  unclassifiedTotal,
  pendingSyncCount,
  isSyncing,
  isOnline,
  onSyncNow,
  onOpenNegativeTab,
  onFilterRisk,
}) => {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <button
        type="button"
        onClick={() => onFilterRisk?.("POSITIVE")}
        className="text-right p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 hover:border-[#C9A227]/70 transition-colors shadow-md cursor-pointer"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-300">الذمم المدينة الموجبة</span>
          <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
        </div>
        <div className="text-lg font-black text-emerald-400 font-mono tabular-nums leading-tight">
          {fmt(positiveArTotal)}
        </div>
        <div className="text-[10px] text-slate-400 mt-1">
          {positiveArCount.toLocaleString("en-US")} حساب مدين موجب
        </div>
      </button>

      <button
        type="button"
        onClick={onOpenNegativeTab}
        className="text-right p-4 rounded-xl bg-[#112240] border border-sky-500/40 hover:border-[#C9A227] transition-colors shadow-md cursor-pointer"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-sky-200">أرصدة دائنة / سلف</span>
          <ArrowDownCircle className="w-4 h-4 text-sky-400 shrink-0" />
        </div>
        <div className="text-lg font-black text-sky-300 font-mono tabular-nums leading-tight">
          {fmt(negativeAdvancesTotal)}
        </div>
        <div className="text-[10px] text-sky-200/80 mt-1">
          {negativeAdvancesCount.toLocaleString("en-US")} معزولة للمراجعة ←
        </div>
      </button>

      <button
        type="button"
        onClick={() => onFilterRisk?.("AB")}
        className="text-right p-4 rounded-xl bg-[#112240] border border-[#C9A227]/50 hover:border-[#C9A227] transition-colors shadow-md cursor-pointer"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-[#C9A227]">فرصة التحصيل (A+B)</span>
          <Target className="w-4 h-4 text-[#C9A227] shrink-0" />
        </div>
        <div className="text-lg font-black text-[#C9A227] font-mono tabular-nums leading-tight">
          {fmt(recoveryOpportunityABTotal)}
        </div>
        <div className="text-[10px] text-slate-300 mt-1">
          {recoveryOpportunityABCount.toLocaleString("en-US")} عميل عالي القابلية
        </div>
      </button>

      <button
        type="button"
        onClick={() => onFilterRisk?.("BLOCKED")}
        className="text-right p-4 rounded-xl bg-[#112240] border border-rose-500/40 hover:border-rose-400 transition-colors shadow-md cursor-pointer"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-rose-200">مقفلة ائتمانياً</span>
          <ShieldBan className="w-4 h-4 text-rose-400 shrink-0" />
        </div>
        <div className="text-2xl font-black text-rose-400 font-mono tabular-nums leading-tight">
          {creditBlockedCount.toLocaleString("en-US")}
        </div>
        <div className="text-[10px] text-slate-400 mt-1">محظور منح الائتمان</div>
      </button>

      <button
        type="button"
        onClick={() => onFilterRisk?.("UNCLASSIFIED")}
        className="text-right p-4 rounded-xl bg-[#112240] border border-amber-500/40 hover:border-amber-400 transition-colors shadow-md cursor-pointer"
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-amber-200">غير مصنف عمرياً</span>
          <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />
        </div>
        <div className="text-2xl font-black text-amber-300 font-mono tabular-nums leading-tight">
          {unclassifiedCount.toLocaleString("en-US")}
        </div>
        <div className="text-[10px] text-slate-400 mt-1 font-mono tabular-nums">
          UNCLASSIFIED · {fmt(unclassifiedTotal)}
        </div>
      </button>

      <div className="p-4 rounded-xl bg-[#0A192F] border border-[#C9A227]/60 shadow-md flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-200">معلّق للمزامنة</span>
          <CloudOff className={`w-4 h-4 shrink-0 ${pendingSyncCount > 0 ? "text-[#C9A227]" : "text-emerald-400"}`} />
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-2xl font-black text-white font-mono tabular-nums leading-tight">
            {pendingSyncCount.toLocaleString("en-US")}
          </span>
          <span className={`text-[10px] font-bold ${isOnline ? "text-emerald-400" : "text-amber-300"}`}>
            {isOnline ? "متصل" : "دون اتصال"}
          </span>
        </div>
        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          className="w-full min-h-[34px] px-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] font-bold text-[11px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
          <span>{isSyncing ? "جاري المزامنة..." : "مزامنة فورية"}</span>
        </button>
      </div>
    </div>
  );
};
