import React, { useState, useEffect, useMemo } from "react";
import {
  History,
  ShieldCheck,
  Search,
  Filter,
  Download,
  Printer,
  RefreshCw,
  FileText,
  FileSpreadsheet,
  Coins,
  Building2,
  Users,
  Calendar,
  Layers,
  ArrowUpDown,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Info,
  Clock,
  Laptop,
  Lock,
  Sparkles,
  ChevronRight,
  Eye,
  X,
  FileCode,
  Tag,
  SlidersHorizontal,
  ChevronDown,
} from "lucide-react";
import { ERPUser, SystemSettings } from "../types/erp";
import {
  CentralAuditLogService,
  CentralAuditLog,
  AuditEntityType,
  AuditActionKind,
  AuditSeverity,
  AuditFilterOptions,
} from "../services/centralAuditLogService";
import { soundService } from "../services/notificationSoundService";
import { formatDualDate } from "../utils/calendarUtils";
import { universalPrint } from "../utils/printHelper";

interface CentralAuditLogsViewProps {
  currentUser: ERPUser;
  systemSettings?: SystemSettings;
}

const ENTITY_CONFIG: Record<
  AuditEntityType,
  { label: string; icon: any; color: string; bg: string; border: string }
> = {
  INVOICE: {
    label: "الفواتير والمبيعات",
    icon: FileText,
    color: "text-blue-400",
    bg: "bg-blue-950/40",
    border: "border-blue-500/30",
  },
  VOUCHER: {
    label: "السندات المالية",
    icon: Coins,
    color: "text-emerald-400",
    bg: "bg-emerald-950/40",
    border: "border-emerald-500/30",
  },
  ACCOUNT: {
    label: "دليل الحسابات",
    icon: Building2,
    color: "text-amber-400",
    bg: "bg-amber-950/40",
    border: "border-amber-500/30",
  },
  JOURNAL_ENTRY: {
    label: "القيود اليومية",
    icon: Layers,
    color: "text-purple-400",
    bg: "bg-purple-950/40",
    border: "border-purple-500/30",
  },
  CUSTOMER_VENDOR: {
    label: "العملاء والموردين",
    icon: Users,
    color: "text-cyan-400",
    bg: "bg-cyan-950/40",
    border: "border-cyan-500/30",
  },
  INVENTORY: {
    label: "الأصناف والمخزون",
    icon: Layers,
    color: "text-orange-400",
    bg: "bg-orange-950/40",
    border: "border-orange-500/30",
  },
  SYSTEM_SETTINGS: {
    label: "إعدادات المنظومة",
    icon: SlidersHorizontal,
    color: "text-indigo-400",
    bg: "bg-indigo-950/40",
    border: "border-indigo-500/30",
  },
  AUTH_SESSION: {
    label: "الجلسات والأمان",
    icon: ShieldCheck,
    color: "text-rose-400",
    bg: "bg-rose-950/40",
    border: "border-rose-500/30",
  },
};

const ACTION_CONFIG: Record<
  AuditActionKind,
  { label: string; bg: string; text: string; border: string }
> = {
  CREATE: {
    label: "إنشاء جديد",
    bg: "bg-emerald-500/15",
    text: "text-emerald-400",
    border: "border-emerald-500/30",
  },
  UPDATE: {
    label: "تعديل بيانات",
    bg: "bg-blue-500/15",
    text: "text-blue-400",
    border: "border-blue-500/30",
  },
  DELETE: {
    label: "حذف سجل",
    bg: "bg-rose-500/15",
    text: "text-rose-400",
    border: "border-rose-500/30",
  },
  APPROVE: {
    label: "اعتماد وتصديق",
    bg: "bg-cyan-500/15",
    text: "text-cyan-400",
    border: "border-cyan-500/30",
  },
  POST: {
    label: "ترحيل محاسبي",
    bg: "bg-purple-500/15",
    text: "text-purple-400",
    border: "border-purple-500/30",
  },
  VOID: {
    label: "إلغاء وإبطال",
    bg: "bg-amber-500/15",
    text: "text-amber-400",
    border: "border-amber-500/30",
  },
  EXPORT: {
    label: "تصدير وطباعة",
    bg: "bg-slate-500/15",
    text: "text-slate-300",
    border: "border-slate-500/30",
  },
  RESTORE: {
    label: "استعادة سجل",
    bg: "bg-teal-500/15",
    text: "text-teal-400",
    border: "border-teal-500/30",
  },
};

export const CentralAuditLogsView: React.FC<CentralAuditLogsViewProps> = ({
  currentUser,
  systemSettings,
}) => {
  const [logs, setLogs] = useState<CentralAuditLog[]>(() =>
    CentralAuditLogService.getInstance().getLogs()
  );
  const [stats, setStats] = useState(() =>
    CentralAuditLogService.getInstance().getStats()
  );

  // Filters State
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEntity, setSelectedEntity] = useState<AuditEntityType | "ALL">("ALL");
  const [selectedAction, setSelectedAction] = useState<AuditActionKind | "ALL">("ALL");
  const [selectedUser, setSelectedUser] = useState<string>("ALL");
  const [selectedDateRange, setSelectedDateRange] = useState<"ALL" | "TODAY" | "7_DAYS" | "30_DAYS">("ALL");
  const [viewMode, setViewMode] = useState<"TABLE" | "TIMELINE">("TABLE");

  // Selected Log Modal
  const [selectedLog, setSelectedLog] = useState<CentralAuditLog | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const unsub = CentralAuditLogService.getInstance().subscribe(() => {
      setLogs(CentralAuditLogService.getInstance().getLogs());
      setStats(CentralAuditLogService.getInstance().getStats());
    });
    return unsub;
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    soundService.playSound("SUCCESS_CHIME");
    setTimeout(() => {
      setLogs(CentralAuditLogService.getInstance().getLogs());
      setStats(CentralAuditLogService.getInstance().getStats());
      setIsRefreshing(false);
    }, 400);
  };

  // Distinct users in logs
  const distinctUsers = useMemo(() => {
    const set = new Set<string>();
    logs.forEach((l) => set.add(l.userName));
    return Array.from(set);
  }, [logs]);

  // Filtered Logs
  const filteredLogs = useMemo(() => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const sevenDays = 7 * oneDay;
    const thirtyDays = 30 * oneDay;

    return logs.filter((log) => {
      // Search query
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesQ =
          log.entityId.toLowerCase().includes(q) ||
          log.entityName.toLowerCase().includes(q) ||
          log.userName.toLowerCase().includes(q) ||
          log.summary.toLowerCase().includes(q) ||
          log.id.toLowerCase().includes(q) ||
          log.ipAddress.includes(q) ||
          log.hash.toLowerCase().includes(q);
        if (!matchesQ) return false;
      }

      // Entity
      if (selectedEntity !== "ALL" && log.entityType !== selectedEntity) {
        return false;
      }

      // Action
      if (selectedAction !== "ALL" && log.action !== selectedAction) {
        return false;
      }

      // User
      if (selectedUser !== "ALL" && log.userName !== selectedUser) {
        return false;
      }

      // Date Range
      if (selectedDateRange !== "ALL") {
        const logTime = new Date(log.timestamp).getTime();
        const diff = now - logTime;
        if (selectedDateRange === "TODAY" && diff > oneDay) return false;
        if (selectedDateRange === "7_DAYS" && diff > sevenDays) return false;
        if (selectedDateRange === "30_DAYS" && diff > thirtyDays) return false;
      }

      return true;
    });
  }, [logs, searchTerm, selectedEntity, selectedAction, selectedUser, selectedDateRange]);

  // Export CSV
  const handleExportCSV = () => {
    soundService.playSound("SUCCESS_CHIME");
    const csvContent = CentralAuditLogService.getInstance().exportAsCSV(filteredLogs);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Export JSON
  const handleExportJSON = () => {
    soundService.playSound("SUCCESS_CHIME");
    const jsonStr = JSON.stringify(filteredLogs, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Audit_Logs_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Print Window
  const handlePrint = () => {
    soundService.playSound("SUCCESS_CHIME");
    universalPrint("printable-central-audit-logs");
  };

  const handleCopyHash = (hash: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    soundService.playSound("ROYAL_BANK_CHIME");
    setTimeout(() => setCopiedHash(false), 2000);
  };

  return (
    <div id="printable-central-audit-logs" className="space-y-6 animate-in fade-in duration-300">
      {/* 👑 Top Executive Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-slate-800 p-6 rounded-3xl relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-600/20 border border-indigo-500/40 rounded-2xl text-indigo-400 shadow-lg shadow-indigo-600/20">
                <History className="w-7 h-7" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-white tracking-wide">
                    سجل تدقيق العمليات المركزي (Audit Logs)
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[10px] font-black animate-pulse flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    مباشر ونشط
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-medium mt-0.5">
                  تتبع وتوثيق شامل وغير قابل للتعديل لكافة العمليات المالية، الفواتير، السندات، وتعديلات الحسابات مع التوقيع الرقمي.
                </p>
              </div>
            </div>
          </div>

          {/* Actions Button Bar */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-all cursor-pointer shadow-sm"
              title="تحديث البيانات"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin text-indigo-400" : ""}`} />
              <span>تحديث</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-all cursor-pointer shadow-sm"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>تصدير Excel (CSV)</span>
            </button>

            <button
              onClick={handleExportJSON}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-all cursor-pointer shadow-sm"
            >
              <FileCode className="w-3.5 h-3.5 text-cyan-400" />
              <span>تصدير JSON</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة السجل</span>
            </button>
          </div>
        </div>
      </div>

      {/* 📊 KPI Metric Highlights */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-lg relative overflow-hidden group hover:border-indigo-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">إجمالي الحركات</span>
            <History className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-white font-mono">{stats.total}</div>
          <div className="mt-1 text-[10px] text-emerald-400 font-bold flex items-center gap-1">
            <span>+{stats.todayCount} حركة مسجلة اليوم</span>
          </div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-lg relative overflow-hidden group hover:border-blue-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">عمليات الفواتير</span>
            <FileText className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-blue-400 font-mono">{stats.invoicesCount}</div>
          <div className="mt-1 text-[10px] text-slate-400 font-medium">مبيعات، مشتريات ومردودات</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-lg relative overflow-hidden group hover:border-emerald-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">السندات المالية</span>
            <Coins className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-400 font-mono">{stats.vouchersCount}</div>
          <div className="mt-1 text-[10px] text-slate-400 font-medium">قبض، صرف وسندات قيد</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-lg relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">تعديل الحسابات</span>
            <Building2 className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-amber-400 font-mono">{stats.accountsCount}</div>
          <div className="mt-1 text-[10px] text-slate-400 font-medium">إضافة وتحديث شجرة الحسابات</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 p-4 rounded-2xl shadow-lg relative overflow-hidden group hover:border-purple-500/40 transition-all col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400">المستخدمين الفاعلين</span>
            <Users className="w-4 h-4 text-purple-400" />
          </div>
          <div className="mt-2 text-2xl font-black text-purple-400 font-mono">{stats.activeUsersCount}</div>
          <div className="mt-1 text-[10px] text-slate-400 font-medium">مسجلين في سجل الرقابة</div>
        </div>
      </div>

      {/* 🔍 Interactive Filter & Search Controls */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3.5 shadow-xl">
        <div className="flex flex-col md:flex-row items-center gap-3">
          {/* Search Box */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث برقم الفاتورة، السند، اسم الحساب، المستخدم، رقم الآي بي، أو بصمة الـ Hash..."
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all font-medium"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
            <button
              onClick={() => {
                setViewMode("TABLE");
                soundService.playSound("SUCCESS_CHIME");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "TABLE"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              جدول تفصيلي
            </button>
            <button
              onClick={() => {
                setViewMode("TIMELINE");
                soundService.playSound("SUCCESS_CHIME");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "TIMELINE"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              خط زمني (Timeline)
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
          {/* Entity Type Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setSelectedEntity("ALL")}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedEntity === "ALL"
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                  : "bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              كافة الكيانات ({logs.length})
            </button>

            <button
              onClick={() => setSelectedEntity("INVOICE")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedEntity === "INVOICE"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                  : "bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-blue-400" />
              <span>الفواتير والمبيعات ({stats.invoicesCount})</span>
            </button>

            <button
              onClick={() => setSelectedEntity("VOUCHER")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedEntity === "VOUCHER"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                  : "bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <Coins className="w-3.5 h-3.5 text-emerald-400" />
              <span>السندات المالية ({stats.vouchersCount})</span>
            </button>

            <button
              onClick={() => setSelectedEntity("ACCOUNT")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedEntity === "ACCOUNT"
                  ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                  : "bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              <span>دليل الحسابات ({stats.accountsCount})</span>
            </button>

            <button
              onClick={() => setSelectedEntity("SYSTEM_SETTINGS")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                selectedEntity === "SYSTEM_SETTINGS"
                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                  : "bg-slate-800/80 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-purple-400" />
              <span>إعدادات النظام ({stats.settingsCount})</span>
            </button>
          </div>

          <div className="mr-auto flex items-center gap-2">
            {/* Action Select */}
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value as any)}
              aria-label="نوع العملية المحاسبية"
              className="bg-slate-950 border border-slate-700 text-slate-300 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500 font-bold"
            >
              <option value="ALL">كل أنواع العمليات</option>
              <option value="CREATE">إنشاء جديد (CREATE)</option>
              <option value="UPDATE">تعديل بيانات (UPDATE)</option>
              <option value="DELETE">حذف سجل (DELETE)</option>
              <option value="APPROVE">اعتماد وتصديق (APPROVE)</option>
              <option value="POST">ترحيل محاسبي (POST)</option>
              <option value="VOID">إلغاء وإبطال (VOID)</option>
            </select>

            {/* User Select */}
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              aria-label="المستخدم المنفذ للعملية"
              className="bg-slate-950 border border-slate-700 text-slate-300 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500 font-bold"
            >
              <option value="ALL">كل المستخدمين</option>
              {distinctUsers.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>

            {/* Date Range Select */}
            <select
              value={selectedDateRange}
              onChange={(e) => setSelectedDateRange(e.target.value as any)}
              aria-label="النطاق الزمني للبحث"
              className="bg-slate-950 border border-slate-700 text-slate-300 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500 font-bold"
            >
              <option value="ALL">كل الفترات</option>
              <option value="TODAY">سجلات اليوم</option>
              <option value="7_DAYS">آخر 7 أيام</option>
              <option value="30_DAYS">آخر 30 يوم</option>
            </select>
          </div>
        </div>
      </div>

      {/* 📜 TABLE VIEW */}
      {viewMode === "TABLE" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 font-black">
                  <th className="py-3.5 px-4">رقم الحركة والوقت</th>
                  <th className="py-3.5 px-4">نوع الكيان</th>
                  <th className="py-3.5 px-4">معرف واسم السجل</th>
                  <th className="py-3.5 px-4">نوع العملية</th>
                  <th className="py-3.5 px-4">المستخدم والوظيفة</th>
                  <th className="py-3.5 px-4">المبلغ / القيمة</th>
                  <th className="py-3.5 px-4">ملخص العملية</th>
                  <th className="py-3.5 px-4">التوقيع الرقمي (Hash)</th>
                  <th className="py-3.5 px-4 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium text-slate-200">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <History className="w-8 h-8 text-slate-600 stroke-[1.5]" />
                        <span className="text-sm font-bold">لا توجد سجلات تدقيق مطابقة لمعايير البحث الحالية</span>
                        <span className="text-[11px] text-slate-600">جرّب تغيير خيارات التصفية أو البحث</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log) => {
                    const entityCfg = ENTITY_CONFIG[log.entityType] || ENTITY_CONFIG.SYSTEM_SETTINGS;
                    const actionCfg = ACTION_CONFIG[log.action] || ACTION_CONFIG.UPDATE;
                    const EntityIcon = entityCfg.icon;

                    return (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-800/40 transition-colors group cursor-pointer"
                        onClick={() => setSelectedLog(log)}
                      >
                        {/* ID & Timestamp */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col">
                            <span className="font-mono text-indigo-400 font-bold text-[11px]">{log.id}</span>
                            <span className="text-[10px] text-slate-400 mt-0.5">
                              {formatDualDate(log.timestamp)}
                            </span>
                          </div>
                        </td>

                        {/* Entity Type */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${entityCfg.bg} ${entityCfg.color} ${entityCfg.border}`}
                          >
                            <EntityIcon className="w-3 h-3" />
                            <span>{entityCfg.label}</span>
                          </span>
                        </td>

                        {/* Entity Name & ID */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-white max-w-[200px] truncate">{log.entityName}</span>
                            <span className="font-mono text-[10px] text-slate-400">{log.entityId}</span>
                          </div>
                        </td>

                        {/* Action Kind */}
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-black border ${actionCfg.bg} ${actionCfg.text} ${actionCfg.border}`}
                          >
                            {log.actionLabelAr || actionCfg.label}
                          </span>
                        </td>

                        {/* User & Role */}
                        <td className="py-3.5 px-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-200">{log.userName}</span>
                            <span className="text-[10px] text-indigo-300/80 font-mono">{log.userRole}</span>
                          </div>
                        </td>

                        {/* Amount */}
                        <td className="py-3.5 px-4 font-mono font-bold">
                          {log.amount !== undefined ? (
                            <span className="text-emerald-400">
                              {log.amount.toLocaleString()} <span className="text-[10px] text-slate-400">ريال</span>
                            </span>
                          ) : (
                            <span className="text-slate-600 text-[10px]">-</span>
                          )}
                        </td>

                        {/* Summary */}
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="text-slate-300 text-xs line-clamp-1" title={log.summary}>
                            {log.summary}
                          </p>
                        </td>

                        {/* Hash */}
                        <td className="py-3.5 px-4 font-mono text-[10px] text-slate-400">
                          <div className="flex items-center gap-1">
                            <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span className="truncate max-w-[90px]">{log.hash}</span>
                          </div>
                        </td>

                        {/* Action View */}
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLog(log);
                              soundService.playSound("SUCCESS_CHIME");
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-indigo-600 text-slate-300 hover:text-white transition-all cursor-pointer"
                            title="عرض تفاصيل التوثيق"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="p-3 bg-slate-950/70 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>
              عرض <strong className="text-white">{filteredLogs.length}</strong> من إجمالي{" "}
              <strong className="text-white">{logs.length}</strong> سجل تدقيق
            </span>
            <span className="text-[10px] text-indigo-400 flex items-center gap-1 font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              سجلات مشفرة وموقعة برمجياً وغير قابلة للحذف
            </span>
          </div>
        </div>
      )}

      {/* ⏱️ TIMELINE VIEW */}
      {viewMode === "TIMELINE" && (
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-6 shadow-xl">
          <div className="relative border-r-2 border-slate-800 pr-6 space-y-6">
            {filteredLogs.map((log, idx) => {
              const entityCfg = ENTITY_CONFIG[log.entityType] || ENTITY_CONFIG.SYSTEM_SETTINGS;
              const actionCfg = ACTION_CONFIG[log.action] || ACTION_CONFIG.UPDATE;
              const EntityIcon = entityCfg.icon;

              return (
                <div key={log.id} className="relative group">
                  {/* Timeline Dot */}
                  <div className="absolute -right-[31px] top-1 w-4 h-4 rounded-full bg-slate-950 border-2 border-indigo-500 group-hover:scale-125 transition-all shadow-md shadow-indigo-500/30" />

                  <div
                    onClick={() => setSelectedLog(log)}
                    className="bg-slate-950/80 border border-slate-800/80 hover:border-indigo-500/40 p-4 rounded-2xl transition-all cursor-pointer space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${entityCfg.bg} ${entityCfg.color} ${entityCfg.border}`}
                        >
                          <EntityIcon className="w-3 h-3" />
                          <span>{entityCfg.label}</span>
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-black border ${actionCfg.bg} ${actionCfg.text} ${actionCfg.border}`}
                        >
                          {log.actionLabelAr || actionCfg.label}
                        </span>
                        <span className="font-mono text-indigo-400 font-bold text-xs">{log.entityId}</span>
                      </div>

                      <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span>{formatDualDate(log.timestamp)}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-white">{log.entityName}</h4>
                      <p className="text-xs text-slate-300 leading-relaxed">{log.summary}</p>
                    </div>

                    {/* Changes Diff if available */}
                    {log.changes && log.changes.length > 0 && (
                      <div className="bg-slate-900 p-2.5 rounded-xl border border-slate-800/60 space-y-1.5 text-[11px]">
                        <span className="text-[10px] text-slate-400 font-bold">الحقول المعدلة:</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {log.changes.map((c, i) => (
                            <div key={i} className="flex items-center justify-between bg-slate-950 p-2 rounded-lg border border-slate-800/40">
                              <span className="text-slate-400 font-medium">{c.fieldLabel}:</span>
                              <div className="flex items-center gap-2 font-mono text-[10px]">
                                <span className="line-through text-rose-400">{String(c.oldValue ?? "فارغ")}</span>
                                <span className="text-slate-500">←</span>
                                <span className="text-emerald-400 font-bold">{String(c.newValue ?? "فارغ")}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/60 text-[10px] text-slate-400">
                      <div className="flex items-center gap-3">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3 text-slate-500" />
                          <strong className="text-slate-200">{log.userName}</strong> ({log.userRole})
                        </span>
                        <span className="flex items-center gap-1 font-mono">
                          <Laptop className="w-3 h-3 text-slate-500" />
                          <span>{log.ipAddress}</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-1 font-mono text-emerald-400">
                        <Lock className="w-3 h-3" />
                        <span>{log.hash}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 🔍 LOG DETAILS MODAL */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-slate-900 border-2 border-indigo-500/40 rounded-3xl max-w-2xl w-full p-6 space-y-6 shadow-2xl animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-600/20 border border-indigo-500/40 rounded-xl text-indigo-400">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">تفاصيل وثيقة التدقيق الرقمية</h3>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">معرف السجل: {selectedLog.id}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="space-y-4 text-xs">
              {/* Entity Info Box */}
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-bold">الكيان والسجل المستهدف:</span>
                  <span className="font-mono text-indigo-400 font-black">{selectedLog.entityId}</span>
                </div>
                <div className="text-sm font-black text-white">{selectedLog.entityName}</div>
                <div className="text-slate-300 leading-relaxed bg-slate-900/80 p-3 rounded-xl border border-slate-800">
                  {selectedLog.summary}
                </div>
              </div>

              {/* Amount if available */}
              {selectedLog.amount !== undefined && (
                <div className="bg-emerald-950/40 border border-emerald-500/30 p-4 rounded-2xl flex items-center justify-between">
                  <span className="text-emerald-300 font-bold">القيمة المالية للعملية:</span>
                  <span className="text-base font-black text-emerald-400 font-mono">
                    {selectedLog.amount.toLocaleString()} {selectedLog.currency || "YER_SANAA"}
                  </span>
                </div>
              )}

              {/* Changes Diff Table */}
              {selectedLog.changes && selectedLog.changes.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-slate-300">مقارنة التعديلات (Before / After):</span>
                  <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-900 text-slate-400 font-bold border-b border-slate-800">
                        <tr>
                          <th className="p-2.5">الحقل</th>
                          <th className="p-2.5 text-rose-400">القيمة السابقة</th>
                          <th className="p-2.5 text-emerald-400">القيمة الجديدة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 font-mono">
                        {selectedLog.changes.map((c, idx) => (
                          <tr key={idx} className="hover:bg-slate-900/40">
                            <td className="p-2.5 font-sans font-bold text-slate-300">{c.fieldLabel}</td>
                            <td className="p-2.5 text-rose-400 line-through">{String(c.oldValue ?? "-")}</td>
                            <td className="p-2.5 text-emerald-400 font-bold">{String(c.newValue ?? "-")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-3 text-slate-300">
                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">المستخدم المنفذ:</span>
                  <div className="font-bold text-white">{selectedLog.userName}</div>
                  <div className="text-[10px] text-indigo-400 font-mono">{selectedLog.userRole}</div>
                </div>

                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">الوقت والتاريخ المزدوج:</span>
                  <div className="font-bold text-white">{formatDualDate(selectedLog.timestamp)}</div>
                </div>

                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">عنوان الآي بي (IP):</span>
                  <div className="font-mono text-white font-bold">{selectedLog.ipAddress}</div>
                </div>

                <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-500 font-bold">الجهاز ونظام التشغيل:</span>
                  <div className="text-white truncate">{selectedLog.device}</div>
                </div>
              </div>

              {/* Digital Hash Banner */}
              <div className="bg-indigo-950/40 border border-indigo-500/30 p-3.5 rounded-2xl space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-indigo-300 font-bold flex items-center gap-1">
                    <Lock className="w-3 h-3 text-emerald-400" />
                    البصمة الرقمية المشفرة (Cryptographic Hash):
                  </span>
                  <button
                    onClick={() => handleCopyHash(selectedLog.hash)}
                    className="text-[10px] font-bold text-indigo-400 hover:text-white transition-all cursor-pointer"
                  >
                    {copiedHash ? "تم النسخ ✓" : "نسخ البصمة"}
                  </button>
                </div>
                <div className="font-mono text-emerald-400 text-xs bg-slate-950 p-2 rounded-lg border border-slate-800 break-all select-all">
                  {selectedLog.hash}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-all cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
