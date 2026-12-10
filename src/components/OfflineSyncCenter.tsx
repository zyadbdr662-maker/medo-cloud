import React, { useState, useEffect } from "react";
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Database,
  ShieldCheck,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Download,
  Upload,
  Layers,
  ArrowRight,
  Filter,
  Lock,
  Unlock,
  FileCode,
  FileCheck,
  Server,
  Smartphone,
  Laptop,
  Radio,
  Play,
  Check,
  Trash2,
  Plus,
  Battery,
  BatteryCharging,
  BatteryMedium,
  Zap,
  Power,
  ToggleLeft,
  ToggleRight,
  Info,
} from "lucide-react";
import {
  NetworkConnectionMode,
  ConflictResolutionStrategy,
  SyncOutboxItem,
  ConflictLogEntry,
  LocalDBSnapshot,
  SyncEntity,
} from "../types/erp";
import { LocalSyncEngine } from "../services/localSyncEngine";
import { PWAInstallButton } from "./PWAInstallButton";

interface OfflineSyncCenterProps {
  onClose?: () => void;
  onOpenQuickAction?: (actionType: "JOURNAL" | "RECEIPT" | "PAYMENT" | "INVOICE") => void;
  fullState?: any;
  onStateRestored?: (restored: any) => void;
}

export const OfflineSyncCenter: React.FC<OfflineSyncCenterProps> = ({ onClose, onOpenQuickAction }) => {
  const syncEngine = LocalSyncEngine.getInstance();

  const [networkMode, setNetworkMode] = useState<NetworkConnectionMode>(syncEngine.getNetworkMode());
  const [conflictStrategy, setConflictStrategy] = useState<ConflictResolutionStrategy>(syncEngine.getConflictStrategy());
  const [outbox, setOutbox] = useState<SyncOutboxItem[]>(syncEngine.getOutbox());
  const [conflictLogs, setConflictLogs] = useState<ConflictLogEntry[]>(syncEngine.getConflictLogs());
  const [snapshots, setSnapshots] = useState<LocalDBSnapshot[]>(syncEngine.getSnapshots());

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncMessage, setSyncMessage] = useState("");
  const [syncResult, setSyncResult] = useState<{ success: boolean; message: string } | null>(null);

  const [selectedBranch, setSelectedBranch] = useState<string>("ALL");
  const [selectedModule, setSelectedModule] = useState<SyncEntity | "ALL">("ALL");

  // Export / Import states
  const [encryptExport, setEncryptExport] = useState(true);
  const [exportPassword, setExportPassword] = useState("MeDo#2026");
  const [importPassword, setImportPassword] = useState("");
  const [importError, setImportError] = useState("");
  const [importSuccess, setImportSuccess] = useState("");
  const [newSnapshotName, setNewSnapshotName] = useState("");
  const [activeSubTab, setActiveSubTab] = useState<
    "OUTBOX" | "LOCAL_DB" | "CONFLICTS" | "BACKUP" | "POWER_SETTINGS"
  >("OUTBOX");

  const [syncChargingOnly, setSyncChargingOnly] = useState<boolean>(syncEngine.isSyncOnlyWhileCharging());
  const [isCharging, setIsCharging] = useState<boolean>(syncEngine.isDeviceCharging());
  const [batteryLevel, setBatteryLevel] = useState<number>(syncEngine.getBatteryLevel());
  const [simulatedCharging, setSimulatedCharging] = useState<boolean | null>(syncEngine.getSimulatedCharging());
  const [hasBatteryApi, setHasBatteryApi] = useState<boolean>(syncEngine.isBatteryApiSupported());
  const [lastSyncInfo, setLastSyncInfo] = useState<{ formattedTime: string; relativeTime: string }>(() =>
    syncEngine.getFormattedLastSync()
  );

  useEffect(() => {
    const unsub = syncEngine.subscribe(() => {
      setNetworkMode(syncEngine.getNetworkMode());
      setConflictStrategy(syncEngine.getConflictStrategy());
      setOutbox(syncEngine.getOutbox());
      setConflictLogs(syncEngine.getConflictLogs());
      setSnapshots(syncEngine.getSnapshots());
      setSyncChargingOnly(syncEngine.isSyncOnlyWhileCharging());
      setIsCharging(syncEngine.isDeviceCharging());
      setBatteryLevel(syncEngine.getBatteryLevel());
      setSimulatedCharging(syncEngine.getSimulatedCharging());
      setHasBatteryApi(syncEngine.isBatteryApiSupported());
      setLastSyncInfo(syncEngine.getFormattedLastSync());
    });
    return () => unsub();
  }, [syncEngine]);

  const pendingCount = outbox.filter((i) => i.status === "PENDING").length;
  const syncedCount = outbox.filter((i) => i.status === "SYNCED").length;

  const handleModeChange = (mode: NetworkConnectionMode) => {
    setNetworkMode(mode);
    syncEngine.setNetworkMode(mode);
  };

  const handleStrategyChange = (strat: ConflictResolutionStrategy) => {
    setConflictStrategy(strat);
    syncEngine.setConflictStrategy(strat);
  };

  const handleToggleChargingOnly = (enabled: boolean) => {
    syncEngine.setSyncOnlyWhileCharging(enabled);
  };

  const handleStartSync = async (bypassBatteryCheck: boolean = false) => {
    if (networkMode === "OFFLINE") {
      setNetworkMode("ONLINE");
      syncEngine.setNetworkMode("ONLINE");
    }

    setIsSyncing(true);
    setSyncProgress(10);
    setSyncMessage("بدء الاتصال بخادم السحابة وفحص التوافق...");
    setSyncResult(null);

    const result = await syncEngine.triggerSync({
      branchFilter: selectedBranch,
      moduleFilter: selectedModule,
      bypassBatteryCheck,
      onProgress: (prog, msg) => {
        setSyncProgress(prog);
        setSyncMessage(msg);
      },
    });

    setIsSyncing(false);
    setSyncResult(result);
    setLastSyncInfo(syncEngine.getFormattedLastSync());
  };

  const handleSimulateOffline = (type: SyncEntity = "INVOICE") => {
    syncEngine.simulateOfflineTransaction(type);
    setSyncResult({
      success: true,
      message: `تم حفظ العملية التجريبية محلياً (${type === "INVOICE" ? "فاتورة مبيعات" : type === "JOURNAL_ENTRY" ? "قيد يومية" : "سند قبض"}) بنجاح في قاعدة البيانات المحلية وطابور المزامنة دون اتصال. يمكنك الآن فحص مزامنتها!`,
    });
  };

  const handleExportDB = () => {
    const data = syncEngine.exportLocalDatabase(encryptExport, encryptExport ? exportPassword : undefined);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `medo_erp_local_database_${encryptExport ? "encrypted_" : ""}${new Date().toISOString().slice(0, 10)}.sqlite.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError("");
    setImportSuccess("");

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = syncEngine.importLocalDatabase(content, importPassword);
      if (res.success) {
        setImportSuccess(res.message);
      } else {
        setImportError(res.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleCreateSnapshot = () => {
    syncEngine.createSnapshot(newSnapshotName);
    setNewSnapshotName("");
  };

  // Local table stats
  const localTableStats = [
    { name: "شجرة الحسابات (accounts)", count: "124 سجل", size: "48 KB", status: "مزامنة دورية" },
    { name: "قيود اليومية (journal_entries)", count: "89 قيد", size: "112 KB", status: "نشط محلياً" },
    { name: "فواتير المبيعات (invoices)", count: "64 فاتورة", size: "94 KB", status: "محلي + طابور" },
    { name: "سندات القبض والصرف (vouchers)", count: "48 سند", size: "58 KB", status: "محلي + طابور" },
    { name: "دليل الأصناف والمستودع (inventory)", count: "312 صنف", size: "142 KB", status: "محلي دائم" },
    { name: "حركات المخزون (stock_movements)", count: "73 حركة", size: "45 KB", status: "محلي + طابور" },
    { name: "طابور الخروج المعلق (sync_outbox)", count: `${pendingCount} معلق`, size: "18 KB", status: "في انتظار السحابة" },
  ];

  return (
    <div className="space-y-6 pb-12 animate-in fade-in" style={{ fontFamily: "'Noto Naskh Arabic', 'Amiri', 'Droid Arabic Naskh', 'Traditional Arabic', sans-serif" }}>
      {/* Top Banner & Title */}
      <div className="rounded-3xl bg-[#112240] border border-[#1E3A8A]/50 p-5 shadow-lg relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#C9A227] flex items-center justify-center text-[#0A192F] shadow-lg shadow-[#C9A227]/20 flex-shrink-0">
              <Database className="w-6 h-6 text-[#0A192F]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-black text-white">
                  مركز النظام الهجين ومحرك المزامنة المحلي (Local-First & Offline Engine)
                </h1>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#0A192F] text-emerald-400 border border-emerald-700/50 font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  سيادة كاملة على البيانات (Data Sovereignty)
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
                نظام MeDo ERP يعمل بمبدأ <strong className="text-[#C9A227]">"محلي في الأساس وسحابي عند الحاجة"</strong>. تظل كافة العمليات، الفواتير، والقيود
                متاحة وسريعة جداً بدون اتصال بالإنترنت وتُخزن في قاعدة بيانات محلية، ثم تُزامن تلقائياً وبأمان مع السحابة عند عودة الاتصال.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
            <PWAInstallButton variant="header" />
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
              >
                العودة للرئيسية
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Connection Mode Status Bar (Interactive Network Simulator) */}
      <div className="rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 p-4.5 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-md shrink-0 ${
                networkMode === "ONLINE"
                  ? "bg-emerald-950/60 text-emerald-400 border border-emerald-700/50"
                  : networkMode === "OFFLINE"
                  ? "bg-rose-950/60 text-rose-400 border border-rose-700/50"
                  : "bg-amber-950/60 text-amber-400 border border-amber-700/50"
              }`}
            >
              {networkMode === "ONLINE" ? (
                <Wifi className="w-5 h-5" />
              ) : networkMode === "OFFLINE" ? (
                <WifiOff className="w-5 h-5" />
              ) : (
                <Radio className="w-5 h-5 animate-pulse" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-400">حالة الاتصال بالشبكة:</span>
                <span
                  className={`text-sm font-black flex items-center gap-1.5 ${
                    networkMode === "ONLINE"
                      ? "text-emerald-400"
                      : networkMode === "OFFLINE"
                      ? "text-rose-400"
                      : "text-amber-400"
                  }`}
                >
                  {networkMode === "ONLINE" && "متصل بالسحابة (Online Mode)"}
                  {networkMode === "OFFLINE" && "وضع غير متصل (Offline Mode - Local Only)"}
                  {networkMode === "FLAKY" && "شبكة ضعيفة / متقطعة (Flaky / Low Bandwidth)"}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                {networkMode === "ONLINE" && "المزامنة المباشرة تعمل بتناغم مع الخادم السحابي مع حفظ نسخة محلية فورية."}
                {networkMode === "OFFLINE" && "يتم حفظ العمليات محلياً في قاعدة البيانات وطابور المزامنة بدون توقف."}
                {networkMode === "FLAKY" && "محاكاة لشبكة غير مستقرة لاختبار معالجة فقدان الحزم وإعادة المحاولة التلقائية."}
              </div>
              <div className="text-[11px] text-[#C9A227] mt-1 flex items-center gap-1.5 font-mono">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  آخر مزامنة ناجحة: {lastSyncInfo.formattedTime} ({lastSyncInfo.relativeTime})
                </span>
              </div>
            </div>
          </div>

          {/* Network Simulator Mode Selector */}
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-2xl self-start md:self-auto">
            <span className="text-[10px] text-slate-400 px-2 font-bold hidden sm:inline">محاكي الشبكة:</span>
            <button
              type="button"
              onClick={() => handleModeChange("ONLINE")}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                networkMode === "ONLINE"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-sm"
                  : "text-slate-300 hover:bg-[#1E3A8A]/30 hover:text-white"
              }`}
            >
              <Wifi className="w-3.5 h-3.5" />
              <span>متصل 100%</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("OFFLINE")}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                networkMode === "OFFLINE"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-sm"
                  : "text-slate-300 hover:bg-[#1E3A8A]/30 hover:text-white"
              }`}
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>غير متصل (Offline)</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeChange("FLAKY")}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                networkMode === "FLAKY"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-sm"
                  : "text-slate-300 hover:bg-[#1E3A8A]/30 hover:text-white"
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>شبكة متقطعة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#1E3A8A]/50 pb-3">
        <button
          type="button"
          onClick={() => setActiveSubTab("OUTBOX")}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer border ${
            activeSubTab === "OUTBOX"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/30 hover:text-white"
          }`}
        >
          <RefreshCw className="w-4 h-4" />
          <span>طابور المزامنة السحابية (Sync Outbox)</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
              activeSubTab === "OUTBOX"
                ? "bg-[#0A192F] text-[#C9A227]"
                : "bg-[#0A192F] text-emerald-400 border border-[#1E3A8A]/50"
            }`}
          >
            {pendingCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("LOCAL_DB")}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer border ${
            activeSubTab === "LOCAL_DB"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/30 hover:text-white"
          }`}
        >
          <Database className="w-4 h-4" />
          <span>قاعدة البيانات المحلية (SQLite Local Engine)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("CONFLICTS")}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer border ${
            activeSubTab === "CONFLICTS"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/30 hover:text-white"
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>حل التعارضات (Conflict Resolution)</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
              activeSubTab === "CONFLICTS"
                ? "bg-[#0A192F] text-[#C9A227]"
                : "bg-[#0A192F] text-amber-400 border border-[#1E3A8A]/50"
            }`}
          >
            {conflictLogs.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("BACKUP")}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer border ${
            activeSubTab === "BACKUP"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/30 hover:text-white"
          }`}
        >
          <HardDrive className="w-4 h-4" />
          <span>النسخ الاحتياطي المشفر والاستعادة</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab("POWER_SETTINGS")}
          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer border ${
            activeSubTab === "POWER_SETTINGS"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/30 hover:text-white"
          }`}
        >
          <BatteryCharging className="w-4 h-4" />
          <span>إعدادات حفظ البطارية (Battery & Power)</span>
          {syncChargingOnly ? (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                activeSubTab === "POWER_SETTINGS"
                  ? "bg-[#0A192F] text-[#C9A227]"
                  : isCharging
                  ? "bg-[#0A192F] text-emerald-400 border border-emerald-700/60"
                  : "bg-[#0A192F] text-amber-400 border border-amber-700/60"
              }`}
            >
              {isCharging ? "شحن" : "بطارية"}
            </span>
          ) : (
            <span className="text-[10px] font-mono opacity-80">({batteryLevel}%)</span>
          )}
        </button>
      </div>

      {/* Tab 1: Sync Outbox Queue */}
      {activeSubTab === "OUTBOX" && (
        <div className="space-y-6">
          {/* Battery Saver Alert Banner if suspended */}
          {syncChargingOnly && !isCharging && (
            <div className="p-4 rounded-2xl bg-[#112240] border border-amber-500/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-[#0A192F] border border-amber-500/40 text-amber-400">
                  <Battery className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-amber-400 flex flex-wrap items-center gap-2">
                    <span>وضع المزامنة عند الشحن فقط مفعل</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0A192F] text-amber-400 border border-[#1E3A8A]/50 font-mono">
                      البطارية: {batteryLevel}%
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    المزامنة التلقائية معلقة لحماية بطارية الجهاز من الاستهلاك السريع. سيتم رفع العمليات فور وصل الشاحن، أو يمكنك المزامنة الفورية الآن بالتجاوز.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => handleStartSync(true)}
                  disabled={isSyncing}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-all shadow-md active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  مزامنة استثنائية بالتجاوز
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubTab("POWER_SETTINGS")}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 text-xs font-bold border border-[#1E3A8A]/60 transition-all cursor-pointer whitespace-nowrap"
                >
                  إعدادات الشحن
                </button>
              </div>
            </div>
          )}

          {/* Quick Action bar & Sync Execution Card */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <RefreshCw className={`w-5 h-5 text-[#C9A227] ${isSyncing ? "animate-spin" : ""}`} />
                  <span>طابور العمليات المنفذة دون اتصال (Outbox Queue)</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  جميع الفواتير والقيود والسندات وحركات المخزون التي تم إنشاؤها أثناء انقطاع النت تُحفظ محلياً وتظهر هنا
                  في انتظار المزامنة مع السحابة.
                </p>
              </div>

              {/* Sync Trigger and Simulation Buttons */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleStartSync(false)}
                  disabled={isSyncing}
                  className={`min-h-[40px] flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all shadow-md cursor-pointer ${
                    isSyncing
                      ? "bg-[#0A192F] text-slate-500 cursor-not-allowed border border-[#1E3A8A]/40"
                      : pendingCount > 0
                      ? "bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] active:scale-95"
                      : "bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-emerald-400 border border-[#1E3A8A]/60 active:scale-95"
                  }`}
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
                  <span>
                    {pendingCount > 0
                      ? `بدء المزامنة والترحيل للسحابة (${pendingCount})`
                      : "فحص الاتصال ومطابقة السحابة (100%)"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSimulateOffline("INVOICE")}
                  className="min-h-[40px] flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-[#C9A227] border border-[#C9A227]/40 whitespace-nowrap transition-all active:scale-95 cursor-pointer shadow-sm"
                  title="إنشاء فاتورة محلية للتأكد من حفظ العمليات دون اتصال"
                >
                  <Plus className="w-4 h-4 text-[#C9A227]" />
                  <span>محاكاة عملية دون اتصال</span>
                </button>

                {onOpenQuickAction && (
                  <div className="flex flex-wrap items-center gap-1.5 bg-[#0A192F] p-1 rounded-2xl border border-[#1E3A8A]/60">
                    <span className="text-[10px] text-slate-400 px-2 font-bold hidden sm:inline">إدخال حقيقي:</span>
                    <button
                      type="button"
                      onClick={() => onOpenQuickAction("INVOICE")}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      + فاتورة
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenQuickAction("JOURNAL")}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      + قيد
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenQuickAction("RECEIPT")}
                      className="min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      + سند
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Sync Progress Bar */}
            {isSyncing && (
              <div className="mt-4 pt-4 border-t border-[#1E3A8A]/50 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#C9A227] font-bold">
                  <span>{syncMessage}</span>
                  <span className="font-mono">{syncProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#0A192F] overflow-hidden border border-[#1E3A8A]/60">
                  <div
                    className="h-full bg-[#C9A227] transition-all duration-300 rounded-full"
                    style={{ width: `${syncProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Sync Result Alert */}
            {syncResult && (
              <div
                className={`mt-4 p-3.5 rounded-2xl flex items-start gap-3 text-xs border ${
                  syncResult.success
                    ? "bg-[#0A192F] border-emerald-500/40 text-emerald-400"
                    : "bg-[#0A192F] border-rose-500/40 text-rose-400"
                }`}
              >
                {syncResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <div className="font-bold">{syncResult.success ? "نجاح المزامنة" : "تنبيه المزامنة"}</div>
                  <div className="text-[11px] mt-0.5 text-slate-300">{syncResult.message}</div>
                </div>
              </div>
            )}

            {/* Selective Sync Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-[#1E3A8A]/50 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-[#C9A227]" />
                <span className="text-slate-400 font-bold">تصفية حسب الفرع:</span>
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-2.5 py-1.5 text-slate-200 text-xs focus:border-[#C9A227] outline-none"
                >
                  <option value="ALL">جميع الفروع (All Branches)</option>
                  <option value="BR-SANAA-MAIN">الفرع الرئيسي - صنعاء</option>
                  <option value="BR-ADEN-PORT">فرع المنطقة الحرة - عدن</option>
                  <option value="BR-HOD-PORT">فرع ميناء الحديدة</option>
                  <option value="BR-MARIB-IND">فرع مأرب الصناعي</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-[#C9A227]" />
                <span className="text-slate-400 font-bold">تصفية حسب الوحدة:</span>
                <select
                  value={selectedModule}
                  onChange={(e) => setSelectedModule(e.target.value as any)}
                  className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-2.5 py-1.5 text-slate-200 text-xs focus:border-[#C9A227] outline-none"
                >
                  <option value="ALL">كافة الوحدات المحاسبية</option>
                  <option value="INVOICE">فواتير المبيعات</option>
                  <option value="JOURNAL_ENTRY">قيود اليومية</option>
                  <option value="VOUCHER">سندات القبض والصرف</option>
                  <option value="STOCK_MOVEMENT">حركات المخزون</option>
                </select>
              </div>
            </div>
          </div>

          {/* Outbox Table */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl overflow-hidden shadow-md">
            <div className="p-4 border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-slate-200 flex flex-wrap items-center gap-2">
                <span>المعاملات المعلقة في طابور الخروج</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] font-mono">
                  {outbox.length} معاملة
                </span>
                <span className="text-[11px] text-slate-400 font-normal">
                  • آخر مزامنة ناجحة: {lastSyncInfo.formattedTime}
                </span>
              </div>
              <button
                type="button"
                disabled={syncedCount === 0}
                onClick={() => {
                  syncEngine.clearSynced();
                  setSyncResult({
                    success: true,
                    message: "تم تنظيف المعاملات المكتملة المزامنة بنجاح مع الإبقاء على كافة العمليات المعلقة بأمان.",
                  });
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-xs text-slate-300 hover:text-rose-400 hover:border-rose-500/50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تنظيف المعاملات المكتملة ({syncedCount})</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold">
                    <th className="p-3.5">المعرف والنوع</th>
                    <th className="p-3.5">البيان / الوصف</th>
                    <th className="p-3.5">الفرع</th>
                    <th className="p-3.5">توقيت الإنشاء محلياً</th>
                    <th className="p-3.5">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/40">
                  {outbox.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        لا توجد معاملات في طابور الخروج. جميع العمليات متزامنة كلياً!
                      </td>
                    </tr>
                  ) : (
                    outbox.map((item) => (
                      <tr key={item.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="p-3.5 font-mono">
                          <div className="font-bold text-slate-200">{item.entityId}</div>
                          <div className="text-[10px] text-emerald-400 font-sans">{item.entity}</div>
                        </td>
                        <td className="p-3.5 text-slate-200 max-w-xs truncate">{item.entityRef}</td>
                        <td className="p-3.5 text-slate-400 text-[11px]">{item.branchName || "الفرع الرئيسي"}</td>
                        <td className="p-3.5 text-slate-400 font-mono text-[11px]">
                          {new Date(item.createdAt).toLocaleTimeString("ar-YE")}
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 w-fit ${
                              item.status === "SYNCED"
                                ? "bg-[#0A192F] text-emerald-400 border border-emerald-700/60"
                                : item.status === "PENDING"
                                ? "bg-[#0A192F] text-amber-400 border border-amber-700/60"
                                : "bg-[#0A192F] text-rose-400 border border-rose-700/60"
                            }`}
                          >
                            {item.status === "SYNCED" ? (
                              <>
                                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                <span>تمت المزامنة</span>
                              </>
                            ) : item.status === "PENDING" ? (
                              <>
                                <Clock className="w-3 h-3 text-amber-400" />
                                <span>في الانتظار (معلق)</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-3 h-3 text-rose-400" />
                                <span>تعارض / فشل</span>
                              </>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: SQLite Local Database Engine */}
      {activeSubTab === "LOCAL_DB" && (
        <div className="space-y-6">
          {/* Engine Header Info */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 flex items-center justify-center flex-shrink-0">
                  <Database className="w-5 h-5 text-[#C9A227]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                    <span>محرك التخزين المحلي (SQLite IndexedDB Virtual FileSystem)</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#0A192F] text-emerald-400 border border-emerald-700/60 font-mono">
                      ACTIVE & READY
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    يعمل المحرك داخل بيئة العميل المحلية مباشرة، مما يضمن استجابة في أجزاء من الثانية (Zero Latency) وأماناً
                    تاماً لبيانات المؤسسة دون الحاجة لخوادم وسيطة أثناء انقطاع النت.
                  </p>
                </div>
              </div>

              <div className="text-left font-mono text-xs text-slate-400">
                <div>إجمالي الجداول: <strong className="text-slate-200">7 جداول</strong></div>
                <div>الحجم التقديري: <strong className="text-emerald-400">517 KB</strong></div>
              </div>
            </div>
          </div>

          {/* Tables Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {localTableStats.map((tbl, i) => (
              <div key={i} className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 shadow-sm space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-200 font-mono">{tbl.name}</div>
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#0A192F] text-emerald-400 font-mono border border-[#1E3A8A]/60">
                    {tbl.size}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-[#1E3A8A]/40">
                  <span>عدد السجلات: <strong className="text-slate-200 font-mono">{tbl.count}</strong></span>
                  <span className="text-[11px] text-[#C9A227]">{tbl.status}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Standalone Desktop / PWA Banner */}
          <PWAInstallButton variant="banner" />
        </div>
      )}

      {/* Tab 3: Conflict Resolution Manager */}
      {activeSubTab === "CONFLICTS" && (
        <div className="space-y-6">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>استراتيجية حل التعارضات (Conflict Resolution Strategy)</span>
            </h3>
            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
              عند تعديل نفس القيد أو الفاتورة في السحابة وفي الفرع دون اتصال في نفس اللحظة، يقوم محرك المزامنة بتطبيق
              القاعدة المحددة أدناه لضمان دقة القوائم المالية وتجنب ازدواجية الإدخال:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  id: "TIMESTAMP_LATEST",
                  title: "أحدث طابع زمني (Last-Write-Wins)",
                  desc: "اعتماد التعديل الأحدث زمنياً مع أرشفة السجل الأقدم في سجل التدقيق.",
                },
                {
                  id: "BRANCH_AUTHORITY",
                  title: "أولوية الفرع المحلي (Branch Wins)",
                  desc: "إعطاء الأولوية للفرع الميداني الذي نفذ المعاملة وتحديث السحابة.",
                },
                {
                  id: "CLOUD_AUTHORITY",
                  title: "أولوية السحابة (Cloud Master)",
                  desc: "اعتماد نسخة السحابة المركزية وإشعار الفرع المحلي بالمراجعة.",
                },
                {
                  id: "MANUAL_REVIEW",
                  title: "مراجعة وتدقيق يدوي (Manual)",
                  desc: "إيقاف السجل المتعارض وتنبيه مراقب الحسابات لاعتماد النسخة الصحيحة.",
                },
              ].map((strat) => (
                <button
                  key={strat.id}
                  type="button"
                  onClick={() => handleStrategyChange(strat.id as ConflictResolutionStrategy)}
                  className={`p-3.5 rounded-2xl text-right transition-all border cursor-pointer ${
                    conflictStrategy === strat.id
                      ? "bg-[#0A192F] border-[#C9A227] text-[#C9A227] shadow-md"
                      : "bg-[#0A192F] border-[#1E3A8A]/60 hover:border-[#C9A227]/50 text-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <span className="text-xs font-bold">{strat.title}</span>
                    {conflictStrategy === strat.id && (
                      <CheckCircle2 className="w-4 h-4 text-[#C9A227] shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-normal">{strat.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Conflict History Table */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl overflow-hidden shadow-md">
            <div className="p-4 border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-200">سجل التعارضات المحلولة سابقاً (Resolution Audit Log)</span>
              <span className="text-[10px] text-slate-400">{conflictLogs.length} سجلات تعارض</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold">
                    <th className="p-3.5">المعاملة</th>
                    <th className="p-3.5">الاستراتيجية المطبقة</th>
                    <th className="p-3.5">نتيجة المعالجة</th>
                    <th className="p-3.5">الفرع</th>
                    <th className="p-3.5">التاريخ والوقت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/40">
                  {conflictLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        لم يتم تسجيل أي تعارضات سابقة في هذا الجهاز.
                      </td>
                    </tr>
                  ) : (
                    conflictLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="p-3.5 font-mono">
                          <div className="font-bold text-slate-200">{log.entityId}</div>
                          <div className="text-[10px] text-slate-400">{log.entityRef}</div>
                        </td>
                        <td className="p-3.5 text-amber-400 font-medium">{log.strategyUsed}</td>
                        <td className="p-3.5 text-slate-200 text-[11px]">{log.resolutionSummary}</td>
                        <td className="p-3.5 text-slate-400">{log.branchId}</td>
                        <td className="p-3.5 text-slate-400 font-mono text-[11px]">
                          {new Date(log.timestamp).toLocaleString("ar-YE")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Local Encrypted Backup & Restore */}
      {activeSubTab === "BACKUP" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Export Section */}
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/60 flex items-center justify-center shrink-0">
                  <Download className="w-5 h-5 text-[#C9A227]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">تصدير قاعدة البيانات المحلية (Local DB Export)</h3>
                  <p className="text-xs text-slate-400">حفظ نسخة كاملة من الحسابات والفواتير والقيود كملف مشفر.</p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={encryptExport}
                    onChange={(e) => setEncryptExport(e.target.checked)}
                    className="accent-[#C9A227] rounded"
                  />
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    {encryptExport ? <Lock className="w-3.5 h-3.5 text-[#C9A227]" /> : <Unlock className="w-3.5 h-3.5 text-slate-400" />}
                    تشفير النسخة الاحتياطية بكلمة مرور (AES-GCM-256)
                  </span>
                </label>

                {encryptExport && (
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">كلمة مرور التشفير:</label>
                    <input
                      type="password"
                      value={exportPassword}
                      onChange={(e) => setExportPassword(e.target.value)}
                      className="w-full min-h-[38px] bg-[#112240] border border-[#1E3A8A]/60 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-[#C9A227] outline-none font-mono"
                      placeholder="أدخل كلمة مرور قوية..."
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleExportDB}
                className="w-full min-h-[42px] py-2.5 px-4 rounded-2xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95 whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>تحميل ملف النسخة الاحتياطية (.sqlite.json)</span>
              </button>
            </div>

            {/* Import Section */}
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#0A192F] text-emerald-400 border border-[#1E3A8A]/60 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">استعادة قاعدة بيانات (Restore Local DB)</h3>
                  <p className="text-xs text-slate-400">استيراد ملف قاعدة بيانات واسترجاع كافة القيود والفواتير.</p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 space-y-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">كلمة مرور فك التشفير (إذا كان الملف مشفراً):</label>
                  <input
                    type="password"
                    value={importPassword}
                    onChange={(e) => setImportPassword(e.target.value)}
                    className="w-full min-h-[38px] bg-[#112240] border border-[#1E3A8A]/60 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:border-[#C9A227] outline-none font-mono"
                    placeholder="أدخل كلمة المرور إذا لزم..."
                  />
                </div>

                <label className="block w-full py-3 rounded-xl border border-dashed border-[#1E3A8A] hover:border-[#C9A227] bg-[#112240]/60 text-center cursor-pointer transition-colors">
                  <span className="text-xs font-bold text-[#C9A227] block">اختر ملف النسخة الاحتياطية (.sqlite.json / .json)</span>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">انقر للتحديد من جهازك</span>
                  <input type="file" accept=".json,.sqlite" onChange={handleImportFile} className="hidden" />
                </label>

                {importSuccess && (
                  <div className="p-2.5 rounded-xl bg-[#112240] border border-emerald-700/60 text-emerald-400 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <span>{importSuccess}</span>
                  </div>
                )}

                {importError && (
                  <div className="p-2.5 rounded-xl bg-[#112240] border border-rose-700/60 text-rose-400 text-xs flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                    <span>{importError}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Snapshots */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#C9A227]" />
                <span>نقاط الاستعادة السريعة (Local DB Snapshots)</span>
              </h3>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  value={newSnapshotName}
                  onChange={(e) => setNewSnapshotName(e.target.value)}
                  placeholder="اسم نقطة الاستعادة..."
                  className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-[#C9A227] w-full sm:w-60"
                />
                <button
                  type="button"
                  onClick={handleCreateSnapshot}
                  className="min-h-[40px] px-4 py-1.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-all whitespace-nowrap cursor-pointer"
                >
                  إنشاء نقطة استعادة
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {snapshots.map((snap) => (
                <div
                  key={snap.id}
                  className="p-3.5 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-slate-200 flex flex-wrap items-center gap-2">
                      <span>{snap.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#112240] text-slate-400 border border-[#1E3A8A]/50 font-mono">
                        {snap.checksum}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">{snap.description}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400">
                    <span>{snap.recordCount} سجل</span>
                    <span>{(snap.sizeBytes / 1024).toFixed(0)} KB</span>
                    <span>{new Date(snap.createdAt).toLocaleDateString("ar-YE")}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Power Saving & Battery Sync Settings */}
      {activeSubTab === "POWER_SETTINGS" && (
        <div className="space-y-6">
          {/* Main Hero Card */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-6 shadow-md">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-[#1E3A8A]/50">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2 rounded-xl border ${
                      isCharging
                        ? "bg-[#0A192F] border-emerald-700/60 text-emerald-400"
                        : "bg-[#0A192F] border-amber-700/60 text-amber-400"
                    }`}
                  >
                    {isCharging ? (
                      <BatteryCharging className="w-6 h-6 text-emerald-400" />
                    ) : (
                      <Battery className="w-6 h-6 text-amber-400" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-white flex flex-wrap items-center gap-2">
                      <span>وضع المزامنة عند الشحن فقط (Battery Saver Mode)</span>
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${
                          syncChargingOnly
                            ? isCharging
                              ? "bg-[#0A192F] text-emerald-400 border-emerald-700/60"
                              : "bg-[#0A192F] text-amber-400 border-amber-700/60"
                            : "bg-[#0A192F] text-slate-400 border-[#1E3A8A]/60"
                        }`}
                      >
                        {syncChargingOnly
                          ? isCharging
                            ? "مفعل ومتاح (متصل بالشاحن)"
                            : "مفعل (معلق بالبطارية)"
                          : "معطل (مزامنة عادية)"}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5">
                      تقليل استهلاك طاقة الجهاز وحفظ البطارية عند العمل الميداني أو في الفروع خارج الشبكة الكهربائية.
                    </p>
                  </div>
                </div>
              </div>

              {/* Master Toggle Button */}
              <button
                type="button"
                onClick={() => handleToggleChargingOnly(!syncChargingOnly)}
                className={`min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition-all border cursor-pointer shadow-lg active:scale-95 whitespace-nowrap self-start lg:self-auto ${
                  syncChargingOnly
                    ? "bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] border-[#C9A227]"
                    : "bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-300 border-[#1E3A8A]/60"
                }`}
              >
                {syncChargingOnly ? (
                  <>
                    <ToggleRight className="w-5 h-5" />
                    <span>الوضع مفعل (المزامنة عند الشحن فقط)</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-5 h-5 text-slate-400" />
                    <span>تفعيل المزامنة عند الشحن فقط</span>
                  </>
                )}
              </button>
            </div>

            {/* Battery Metrics Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
              {/* Battery Level Card */}
              <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 space-y-2">
                <span className="text-xs text-slate-400 font-bold block">مستوى شحن البطارية الحالي</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black font-mono text-white">{batteryLevel}%</span>
                  <span className="text-xs text-slate-400 font-normal">
                    {batteryLevel > 70 ? "ممتاز" : batteryLevel > 30 ? "متوسط" : "منخفض"}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#112240] rounded-full overflow-hidden border border-[#1E3A8A]/40">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isCharging
                        ? "bg-emerald-500"
                        : batteryLevel > 30
                        ? "bg-[#C9A227]"
                        : "bg-rose-500"
                    }`}
                    style={{ width: `${Math.min(100, Math.max(5, batteryLevel))}%` }}
                  ></div>
                </div>
              </div>

              {/* Power Source Card */}
              <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 space-y-2">
                <span className="text-xs text-slate-400 font-bold block">مصدر الطاقة وحالة التوصيل</span>
                <div className="flex items-center gap-2">
                  {isCharging ? (
                    <Zap className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <BatteryMedium className="w-5 h-5 text-amber-400" />
                  )}
                  <span
                    className={`text-sm font-black ${
                      isCharging ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {isCharging ? "متصل بالشاحن (AC Adapter)" : "يعمل على طاقة البطارية (DC)"}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {hasBatteryApi
                    ? "قراءة تلقائية مباشرة من مستشعر الجهاز (Battery API)"
                    : simulatedCharging !== null
                    ? "قراءة وضع المحاكاة اليدوية للمطورين"
                    : "محرك الطاقة القياسي المتوافق"}
                </div>
              </div>

              {/* Engine Sync Verdict Card */}
              <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 space-y-2">
                <span className="text-xs text-slate-400 font-bold block">قرار محرك المزامنة التلقائية</span>
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className={`w-5 h-5 ${
                      !syncChargingOnly || isCharging ? "text-emerald-400" : "text-amber-400"
                    }`}
                  />
                  <span
                    className={`text-sm font-black ${
                      !syncChargingOnly || isCharging ? "text-emerald-400" : "text-amber-400"
                    }`}
                  >
                    {!syncChargingOnly || isCharging ? "المزامنة مسموحة ونشطة" : "المزامنة التلقائية معلقة"}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {!syncChargingOnly
                    ? "المزامنة تعمل بصورة طبيعية دون اشتراط الشحن."
                    : isCharging
                    ? "تم اكتشاف توصيل الشاحن، المزامنة مسموحة."
                    : "يتم حفظ العمليات محلياً لحين توصيل الشاحن."}
                </div>
              </div>
            </div>

            {/* Test Simulation Controls */}
            <div className="mt-6 pt-5 border-t border-[#1E3A8A]/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-white flex items-center gap-2">
                  <span>أدوات محاكاة الشاحن لاختبار السيناريوهات:</span>
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  يتيح لك اختبار سلوك النظام عند فصل الشاحن أو توصيله على الأجهزة المكتبية أو المتصفحات التي تقيّد مستشعر البطارية.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => syncEngine.setSimulatedCharging(true)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    simulatedCharging === true
                      ? "bg-[#C9A227] border-[#C9A227] text-[#0A192F] shadow-sm"
                      : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
                  }`}
                >
                  محاكاة متصل بالشاحن
                </button>

                <button
                  type="button"
                  onClick={() => syncEngine.setSimulatedCharging(false)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    simulatedCharging === false
                      ? "bg-[#C9A227] border-[#C9A227] text-[#0A192F] shadow-sm"
                      : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
                  }`}
                >
                  محاكاة فصل الشاحن (على البطارية)
                </button>

                {simulatedCharging !== null && (
                  <button
                    type="button"
                    onClick={() => syncEngine.setSimulatedCharging(null)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-[#1E3A8A]/30 whitespace-nowrap transition-colors cursor-pointer"
                    title="الرجوع للقراءة التلقائية للمتصفح"
                  >
                    إعادة ضبط
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Technical Policy Details Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>كيف يعمل وضع المزامنة عند الشحن فقط؟</span>
              </h3>
              <ul className="text-xs text-slate-300 space-y-2 list-disc list-inside leading-relaxed marker:text-[#C9A227]">
                <li>
                  <strong className="text-white">تأجيل عمليات النقل الثقيلة:</strong> تجميع المعاملات في قاعدة البيانات المحلية المشفرة وتأجيل الاتصالات الدورية بالسحابة لحين توصيل مصدر طاقة خارجي.
                </li>
                <li>
                  <strong className="text-white">حماية البطارية من السخونة:</strong> إجراء المزامنة والتحقق من التجزئة وتشفير السجلات أثناء الشحن يجنب استنزاف بطارية الهاتف أو الجهاز اللوحي في الفروع.
                </li>
                <li>
                  <strong className="text-white">استقلالية تامة للعمليات:</strong> يستمر الموظف في إصدار الفواتير وطباعة السندات بدون أي تأخير، حيث تُخزن العمليات في طابور محلي غير متطاير.
                </li>
              </ul>
            </div>

            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-[#C9A227]" />
                <span>المزامنة اليدوية الاستثنائية</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                حتى وإن كان وضع الشحن فقط مفعلاً والجهاز يعمل على البطارية، يمكنك دائماً الضغط على زر المزامنة الاستثنائية لتجاوز فحص البطارية ورفع العمليات فوراً في الحالات الطارئة.
              </p>
              <button
                type="button"
                onClick={() => handleStartSync(true)}
                disabled={isSyncing}
                className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-all shadow-md active:scale-95 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`} />
                <span>بدء مزامنة استثنائية فوراً (تجاوز فحص الشحن)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
