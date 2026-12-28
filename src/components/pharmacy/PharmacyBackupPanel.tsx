import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  supabase as sharedSupabaseClient,
  isSupabaseConfigured,
  supabaseConfigError,
} from "../../lib/supabaseClient";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  Lock,
  RefreshCw,
  RotateCcw,
  Send,
  Server,
  ShieldCheck,
  Unlock,
  Upload,
  X,
} from "lucide-react";
import {
  decryptBackupData,
  encryptBackupData,
  generateSecureRandomKey,
} from "../../services/cryptoBackup";
import {
  CSV_EXPORT_TABLES,
  exportTenantDataAsCSV,
  exportTenantDataAsSQL,
  generateTenantSQLDumpString,
  importTenantDataFromSQL,
} from "../../services/sqlDumpService";
import {
  CLOUD_PROVIDER_META,
  CloudDbProvider,
  ExternalDbConnection,
  resolveActiveConnectionsForTenant,
} from "../../services/externalCloudDbService";

const supabaseBackupClient: SupabaseClient | null = isSupabaseConfigured
  ? sharedSupabaseClient
  : null;

export interface PharmacyBackupPanelProps {
  activeSlug: string;
  buildBackupPayload: () => Record<string, any>;
  onExportLocalJson: () => void;
  onExportLocalExcel: () => void;
  onRestoreBackupJson: (backupObj: Record<string, any>) => Promise<void>;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

type FioriBackupTab = "OVERVIEW" | "CLOUDS" | "SECURITY" | "EXPORT";

interface CloudBackupRecord {
  id: string;
  tenant_slug: string;
  file_name?: string;
  is_encrypted?: boolean;
  size_bytes?: number;
  created_at?: string;
  notes?: string;
}

interface OfflineCloudBackupItem {
  id: string;
  tenant_slug: string;
  provider: CloudDbProvider;
  sqlDump: string;
  totalTables: number;
  totalRows: number;
  createdAt: string;
}

const OFFLINE_CLOUD_QUEUE_LS_KEY = "medo_offline_cloud_backup_queue_v1";
const OFFLINE_CLOUD_IDB_NAME = "medo_erp_cloud_sync_queue_db";
const OFFLINE_CLOUD_IDB_STORE = "pending_cloud_backups";

function openOfflineCloudQueueDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(OFFLINE_CLOUD_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(OFFLINE_CLOUD_IDB_STORE)) {
        db.createObjectStore(OFFLINE_CLOUD_IDB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function enqueueOfflineCloudBackup(
  item: OfflineCloudBackupItem
): Promise<"IndexedDB" | "localStorage"> {
  try {
    const db = await openOfflineCloudQueueDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OFFLINE_CLOUD_IDB_STORE, "readwrite");
      const req = tx.objectStore(OFFLINE_CLOUD_IDB_STORE).put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    return "IndexedDB";
  } catch {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(OFFLINE_CLOUD_QUEUE_LS_KEY);
      const list: OfflineCloudBackupItem[] = raw ? JSON.parse(raw) : [];
      list.push(item);
      window.localStorage.setItem(OFFLINE_CLOUD_QUEUE_LS_KEY, JSON.stringify(list));
    }
    return "localStorage";
  }
}

async function readOfflineCloudQueue(tenantSlug: string): Promise<OfflineCloudBackupItem[]> {
  const results: OfflineCloudBackupItem[] = [];
  try {
    const db = await openOfflineCloudQueueDB();
    const idbItems = await new Promise<OfflineCloudBackupItem[]>((resolve, reject) => {
      const tx = db.transaction(OFFLINE_CLOUD_IDB_STORE, "readonly");
      const req = tx.objectStore(OFFLINE_CLOUD_IDB_STORE).getAll();
      req.onsuccess = () => resolve((req.result || []) as OfflineCloudBackupItem[]);
      req.onerror = () => reject(req.error);
    });
    results.push(...idbItems.filter((x) => x.tenant_slug === tenantSlug));
  } catch {
    // Fallback below
  }
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(OFFLINE_CLOUD_QUEUE_LS_KEY);
      const lsItems: OfflineCloudBackupItem[] = raw ? JSON.parse(raw) : [];
      for (const item of lsItems) {
        if (item.tenant_slug === tenantSlug && !results.some((r) => r.id === item.id)) {
          results.push(item);
        }
      }
    } catch {
      // Ignore parse error
    }
  }
  return results;
}

async function removeOfflineCloudBackup(id: string): Promise<void> {
  try {
    const db = await openOfflineCloudQueueDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(OFFLINE_CLOUD_IDB_STORE, "readwrite");
      const req = tx.objectStore(OFFLINE_CLOUD_IDB_STORE).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore IDB error
  }
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(OFFLINE_CLOUD_QUEUE_LS_KEY);
      if (raw) {
        const list: OfflineCloudBackupItem[] = JSON.parse(raw);
        const filtered = list.filter((x) => x.id !== id);
        window.localStorage.setItem(OFFLINE_CLOUD_QUEUE_LS_KEY, JSON.stringify(filtered));
      }
    } catch {
      // Ignore storage error
    }
  }
}

export const PharmacyBackupPanel: React.FC<PharmacyBackupPanelProps> = ({
  activeSlug,
  buildBackupPayload,
  onExportLocalJson,
  onExportLocalExcel,
  onRestoreBackupJson,
  onNotify,
}) => {
  const storageKey = `medo_pharmacy_backup_cfg_${activeSlug}`;

  const loadSavedConfig = () => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  };

  const initialCfg = useMemo(() => loadSavedConfig(), [storageKey]);

  const [activeTab, setActiveTab] = useState<FioriBackupTab>("OVERVIEW");

  // إعدادات التشفير والأمان
  const [encryptionEnabled, setEncryptionEnabled] = useState<boolean>(
    Boolean(initialCfg.encryptionEnabled)
  );
  const [encryptionKey, setEncryptionKey] = useState<string>(
    initialCfg.encryptionKey || ""
  );
  const [showEncryptionKey, setShowEncryptionKey] = useState<boolean>(false);
  const [keyCopied, setKeyCopied] = useState<boolean>(false);

  // إعدادات السحابات
  const [telegramBotToken, setTelegramBotToken] = useState<string>(
    initialCfg.telegramBotToken || ""
  );
  const [telegramChatId, setTelegramChatId] = useState<string>(
    initialCfg.telegramChatId || ""
  );
  const [googleDriveToken, setGoogleDriveToken] = useState<string>(
    initialCfg.googleDriveToken || ""
  );
  const [lastBackupAt, setLastBackupAt] = useState<string>(
    initialCfg.lastBackupAt || ""
  );

  // حالات التنفيذ
  const [isSavingSupabase, setIsSavingSupabase] = useState(false);
  const [isLoadingCloudList, setIsLoadingCloudList] = useState(false);
  const [restoringCloudId, setRestoringCloudId] = useState<string | null>(null);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupRecord[]>([]);
  const [isUploadingTelegram, setIsUploadingTelegram] = useState(false);
  const [isUploadingDrive, setIsUploadingDrive] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [isExportingSql, setIsExportingSql] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [selectedCsvTable, setSelectedCsvTable] = useState<string>("pharmacy_medicines");
  const [isRestoringSql, setIsRestoringSql] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState(0);
  const [restoreFileName, setRestoreFileName] = useState<string>("");
  const [isUploadingExternalCloud, setIsUploadingExternalCloud] = useState(false);
  const [isCloudBackupModalOpen, setIsCloudBackupModalOpen] = useState(false);
  const [externalConnections, setExternalConnections] = useState<ExternalDbConnection[]>([]);
  const [selectedExternalProvider, setSelectedExternalProvider] =
    useState<CloudDbProvider>("HUAWEI");
  const [cloudStatus, setCloudStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const persistConfig = (patch: Record<string, any>) => {
    try {
      const current = loadSavedConfig();
      localStorage.setItem(storageKey, JSON.stringify({ ...current, ...patch }));
    } catch {
      // Ignore storage error
    }
  };

  const pharmacyCsvTables = useMemo(
    () => CSV_EXPORT_TABLES.filter((t) => t.table.startsWith("pharmacy_") || t.table === "tenants"),
    []
  );

  const payloadStats = useMemo(() => {
    try {
      const p = buildBackupPayload();
      return {
        medicines: Array.isArray(p.medicines) ? p.medicines.length : 0,
        customers: Array.isArray(p.customers) ? p.customers.length : 0,
        suppliers: Array.isArray(p.suppliers) ? p.suppliers.length : 0,
        sales: Array.isArray(p.sales) ? p.sales.length : 0,
        vouchers: Array.isArray(p.vouchers) ? p.vouchers.length : 0,
      };
    } catch {
      return { medicines: 0, customers: 0, suppliers: 0, sales: 0, vouchers: 0 };
    }
  }, [buildBackupPayload]);

  const fetchSupabaseBackups = useCallback(async () => {
    if (!supabaseBackupClient) return;
    setIsLoadingCloudList(true);
    try {
      const { data, error } = await supabaseBackupClient
        .from("cloud_backups")
        .select("id, tenant_slug, file_name, is_encrypted, size_bytes, created_at, notes")
        .eq("tenant_slug", activeSlug)
        .order("created_at", { ascending: false })
        .limit(5);

      if (!error && Array.isArray(data)) {
        setCloudBackups(data as CloudBackupRecord[]);
      }
    } catch {
      // Ignore network/table unavailable error silently during initial fetch
    } finally {
      setIsLoadingCloudList(false);
    }
  }, [activeSlug]);

  const syncPendingExternalCloudBackups = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const queue = await readOfflineCloudQueue(activeSlug);
    if (queue.length === 0) return;

    let syncedCount = 0;
    for (const item of queue) {
      try {
        const res = await fetch("/api/upload-backup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenant_slug: item.tenant_slug,
            provider: item.provider,
            sqlDump: item.sqlDump,
          }),
        });
        const result = await res.json().catch(() => ({}));
        if (res.ok && result?.success) {
          await removeOfflineCloudBackup(item.id);
          syncedCount += 1;
        }
      } catch {
        // Keep in queue for next online retry
      }
    }

    if (syncedCount > 0) {
      const now = new Date().toISOString();
      setLastBackupAt(now);
      persistConfig({ lastBackupAt: now });
      const syncMsg = `تمت المزامنة التلقائية لـ ${syncedCount} نسخة احتياطية سحابية كانت بانتظار عودة الإنترنت.`;
      setCloudStatus({ type: "success", text: syncMsg });
      onNotify("success", syncMsg);
    }
  }, [activeSlug, onNotify]);

  useEffect(() => {
    let mounted = true;
    void resolveActiveConnectionsForTenant(activeSlug).then((conns) => {
      if (!mounted) return;
      setExternalConnections(conns);
      if (conns.length > 0) {
        setSelectedExternalProvider(conns[0].cloud_provider);
      }
    });
    void fetchSupabaseBackups();
    void syncPendingExternalCloudBackups();

    const handleOnline = () => {
      void syncPendingExternalCloudBackups();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
    }
    return () => {
      mounted = false;
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
      }
    };
  }, [activeSlug, fetchSupabaseBackups, syncPendingExternalCloudBackups]);

  const formatBytes = (bytes?: number) => {
    if (!bytes || bytes <= 0) return "0 KB";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const prepareBackupContent = async () => {
    const payload = buildBackupPayload();
    const shouldEncrypt = encryptionEnabled && encryptionKey.trim().length > 0;
    if (encryptionEnabled && !encryptionKey.trim()) {
      throw new Error("التشفير مفعّل، يرجى توليد أو إدخال مفتاح التشفير أولاً من تبويب التشفير والأمان.");
    }
    if (shouldEncrypt) {
      const encryptedPkg = await encryptBackupData(payload, encryptionKey.trim());
      return {
        isEncrypted: true,
        serialized: JSON.stringify(encryptedPkg, null, 2),
        structured: encryptedPkg,
      };
    }
    return {
      isEncrypted: false,
      serialized: JSON.stringify(payload, null, 2),
      structured: payload,
    };
  };

  // 1) حفظ في Supabase (جدول cloud_backups مع عزل tenant_slug)
  const handleSaveToSupabase = async () => {
    if (!supabaseBackupClient) {
      const msg =
        supabaseConfigError ||
        "إعدادات Supabase مفقودة: يرجى ضبط VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_*).";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
      return;
    }

    setIsSavingSupabase(true);
    setCloudStatus(null);
    try {
      const prepared = await prepareBackupContent();
      const timestamp = new Date().toISOString();
      const ext = prepared.isEncrypted ? "enc" : "json";
      const fileName = `medo_${activeSlug}_${timestamp.slice(0, 10)}.${ext}`;
      const sizeBytes = new Blob([prepared.serialized]).size;

      const { error } = await supabaseBackupClient.from("cloud_backups").insert([
        {
          tenant_slug: activeSlug,
          file_name: fileName,
          backup_data: prepared.structured,
          is_encrypted: prepared.isEncrypted,
          size_bytes: sizeBytes,
          notes: prepared.isEncrypted ? "نسخة مشفرة AES-256-GCM" : "نسخة JSON قياسية",
          created_at: timestamp,
        },
      ]);

      if (error) {
        throw new Error(error.message);
      }

      setLastBackupAt(timestamp);
      persistConfig({ lastBackupAt: timestamp });
      await fetchSupabaseBackups();

      const msg = `تم حفظ النسخة الاحتياطية في سحابة Supabase بنجاح (${fileName} · ${formatBytes(sizeBytes)}).`;
      setCloudStatus({ type: "success", text: msg });
      onNotify("success", msg);
    } catch (err: any) {
      const msg = err?.message || "تعذر الحفظ في جدول cloud_backups عبر Supabase.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setIsSavingSupabase(false);
    }
  };

  // استعادة نسخة من Supabase (مع فلتر tenant_slug الصارم)
  const handleRestoreFromSupabase = async (recordId: string) => {
    if (!supabaseBackupClient) return;
    setRestoringCloudId(recordId);
    setCloudStatus(null);
    try {
      const { data, error } = await supabaseBackupClient
        .from("cloud_backups")
        .select("*")
        .eq("id", recordId)
        .eq("tenant_slug", activeSlug)
        .single();

      if (error || !data) {
        throw new Error(error?.message || "تعذر العثور على النسخة الاحتياطية المطلوبة.");
      }

      const rawData = typeof data.backup_data === "string"
        ? JSON.parse(data.backup_data)
        : data.backup_data;

      let restoredObj = rawData;
      if (rawData?.ciphertextBase64 && rawData?.ivBase64 && rawData?.saltBase64) {
        if (!encryptionKey.trim()) {
          throw new Error("هذه النسخة مشفرة. يرجى إدخال مفتاح التشفير في تبويب التشفير والأمان أولاً.");
        }
        restoredObj = await decryptBackupData(rawData, encryptionKey.trim());
      }

      await onRestoreBackupJson(restoredObj);
      const msg = "تمت استعادة النسخة الاحتياطية من Supabase بنجاح.";
      setCloudStatus({ type: "success", text: msg });
      onNotify("success", msg);
    } catch (err: any) {
      const msg = err?.message || "تعذر استعادة النسخة من Supabase.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setRestoringCloudId(null);
    }
  };

  // 2) تليجرام
  const handleSendToTelegram = async () => {
    const token = telegramBotToken.trim();
    const chatId = telegramChatId.trim();
    if (!token || !chatId) {
      setCloudStatus({
        type: "error",
        text: "يرجى إدخال رمز البوت (Bot Token) ومعرف المحادثة (Chat ID) أولاً.",
      });
      return;
    }

    setIsUploadingTelegram(true);
    setCloudStatus(null);
    try {
      const prepared = await prepareBackupContent();
      const ext = prepared.isEncrypted ? "enc" : "json";
      const fileName = `pharmacy_backup_${activeSlug}_${new Date().toISOString().slice(0, 10)}.${ext}`;
      const blob = new Blob([prepared.serialized], { type: "application/json" });
      const formData = new FormData();
      formData.append("chat_id", chatId);
      formData.append("document", blob, fileName);
      formData.append(
        "caption",
        `نسخة احتياطية للمنشأة (${activeSlug}) · ${new Date().toLocaleString("en-GB")}`
      );

      const res = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(token)}/sendDocument`,
        {
          method: "POST",
          body: formData,
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.ok) {
        throw new Error(json?.description || `فشل الإرسال إلى تليجرام (${res.status})`);
      }

      const now = new Date().toISOString();
      setLastBackupAt(now);
      persistConfig({ telegramBotToken: token, telegramChatId: chatId, lastBackupAt: now });
      setCloudStatus({ type: "success", text: "تم إرسال ملف النسخة الاحتياطية إلى تليجرام بنجاح." });
      onNotify("success", "تم إرسال النسخة الاحتياطية إلى تليجرام بنجاح.");
    } catch (err: any) {
      const msg = err?.message || "تعذر الاتصال بخدمة تليجرام.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setIsUploadingTelegram(false);
    }
  };

  // 3) Google Drive
  const handleUploadToGoogleDrive = async () => {
    const accessToken = googleDriveToken.trim();
    if (!accessToken) {
      setCloudStatus({
        type: "error",
        text: "يرجى إدخال رمز وصول Google Drive OAuth (Access Token) أولاً.",
      });
      return;
    }

    setIsUploadingDrive(true);
    setCloudStatus(null);
    try {
      const prepared = await prepareBackupContent();
      const ext = prepared.isEncrypted ? "enc" : "json";
      const fileName = `medo_pharmacy_backup_${activeSlug}_${new Date().toISOString().slice(0, 10)}.${ext}`;
      const metadata = { name: fileName, mimeType: "application/json" };
      const boundary = "medo_erp_drive_boundary";
      const body =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
        `--${boundary}\r\nContent-Type: application/json\r\n\r\n${prepared.serialized}\r\n--${boundary}--`;

      const res = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": `multipart/related; boundary=${boundary}`,
          },
          body,
        }
      );

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `رفض خادم Google Drive الطلب (${res.status})`);
      }

      const now = new Date().toISOString();
      setLastBackupAt(now);
      persistConfig({ googleDriveToken: accessToken, lastBackupAt: now });
      setCloudStatus({ type: "success", text: "تم رفع النسخة الاحتياطية إلى Google Drive بنجاح." });
      onNotify("success", "تم حفظ النسخة الاحتياطية في Google Drive بنجاح.");
    } catch (err: any) {
      const msg = err?.message || "تعذر الرفع إلى Google Drive.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setIsUploadingDrive(false);
    }
  };

  // 4) السحابة الخارجية (إرسال tenant_slug و provider و sqlDump فقط مع دعم العمل دون اتصال Offline-First)
  const handleBackupToExternalCloud = async (providerOverride?: CloudDbProvider) => {
    const provider = providerOverride ?? selectedExternalProvider;
    const providerNameAr = CLOUD_PROVIDER_META[provider]?.nameAr || provider;
    setIsUploadingExternalCloud(true);
    setCloudStatus(null);

    const queueForOfflineSync = async (sqlDump: string, totalTables: number, totalRows: number) => {
      const storageUsed = await enqueueOfflineCloudBackup({
        id: `cloud_sync_${activeSlug}_${provider}_${Date.now()}`,
        tenant_slug: activeSlug,
        provider,
        sqlDump,
        totalTables,
        totalRows,
        createdAt: new Date().toISOString(),
      });
      const offlineMsg = `لا يوجد اتصال حالياً. تم حفظ النسخة الاحتياطية محلياً (${storageUsed}) وسيتم رفعها تلقائياً إلى ${providerNameAr} فور عودة الإنترنت.`;
      setCloudStatus({ type: "success", text: offlineMsg });
      onNotify("info", offlineMsg);
      setIsCloudBackupModalOpen(false);
    };

    try {
      const localPayload = buildBackupPayload();
      const { sqlText, summary } = await generateTenantSQLDumpString(activeSlug, localPayload);

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await queueForOfflineSync(sqlText, summary.totalTables, summary.totalRows);
        return;
      }

      let res: Response;
      try {
        res = await fetch("/api/upload-backup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenant_slug: activeSlug,
            provider,
            sqlDump: sqlText,
          }),
        });
      } catch {
        await queueForOfflineSync(sqlText, summary.totalTables, summary.totalRows);
        return;
      }

      if (res.status >= 500) {
        await queueForOfflineSync(sqlText, summary.totalTables, summary.totalRows);
        return;
      }

      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result?.success) {
        throw new Error(result?.error || `فشل رفع النسخة الاحتياطية (${res.status})`);
      }

      const now = new Date().toISOString();
      setLastBackupAt(now);
      persistConfig({ lastBackupAt: now });
      const msg = `تم رفع ملف SQL Dump وتنفيذه على ${providerNameAr} (${result.databaseName || ""}) — ${summary.totalTables} جدول / ${summary.totalRows} سجل.`;
      setCloudStatus({ type: "success", text: msg });
      onNotify("success", msg);
      setIsCloudBackupModalOpen(false);
    } catch (err: any) {
      const msg = err?.message || "تعذر رفع النسخة الاحتياطية إلى السحابة الخارجية.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setIsUploadingExternalCloud(false);
    }
  };

  // 5) أدوات التشفير والمفاتيح
  const handleToggleEncryption = () => {
    const next = !encryptionEnabled;
    let nextKey = encryptionKey;
    if (next && !nextKey.trim()) {
      nextKey = generateSecureRandomKey();
      setEncryptionKey(nextKey);
    }
    setEncryptionEnabled(next);
    persistConfig({ encryptionEnabled: next, encryptionKey: nextKey });
  };

  const handleGenerateKey = () => {
    const nextKey = generateSecureRandomKey();
    setEncryptionKey(nextKey);
    setEncryptionEnabled(true);
    persistConfig({ encryptionEnabled: true, encryptionKey: nextKey });
    onNotify("success", "تم توليد مفتاح تشفير AES-256 جديد وحفظه.");
  };

  const handleCopyKey = async () => {
    if (!encryptionKey.trim()) return;
    try {
      await navigator.clipboard.writeText(encryptionKey);
      setKeyCopied(true);
      setTimeout(() => setKeyCopied(false), 2000);
    } catch {
      onNotify("error", "تعذر نسخ المفتاح تلقائياً.");
    }
  };

  // 6) التصدير والاستيراد المحلي
  const handleExportEncryptedFile = async () => {
    if (!encryptionKey.trim()) {
      const msg = "يرجى توليد أو إدخال مفتاح تشفير أولاً لتنزيل ملف مشفر (.enc).";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
      return;
    }
    try {
      const payload = buildBackupPayload();
      const encrypted = await encryptBackupData(payload, encryptionKey.trim());
      const blob = new Blob([JSON.stringify(encrypted, null, 2)], {
        type: "application/octet-stream",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `medo_encrypted_${activeSlug}_${new Date().toISOString().slice(0, 10)}.enc`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setCloudStatus({ type: "success", text: "تم تنزيل النسخة المشفرة (.enc) بنجاح." });
    } catch (err: any) {
      setCloudStatus({ type: "error", text: err?.message || "تعذر تشفير الملف." });
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsRestoring(true);
    setCloudStatus(null);
    try {
      const text = await file.text();
      let parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object") {
        throw new Error("ملف النسخة الاحتياطية غير صالح.");
      }

      if (parsed.ciphertextBase64 && parsed.ivBase64 && parsed.saltBase64) {
        if (!encryptionKey.trim()) {
          throw new Error("الملف مشفر بمفتاح سري. يرجى إدخال مفتاح التشفير في تبويب التشفير والأمان.");
        }
        parsed = await decryptBackupData(parsed, encryptionKey.trim());
      }

      await onRestoreBackupJson(parsed);
      setCloudStatus({ type: "success", text: "تمت استعادة النسخة الاحتياطية بنجاح." });
    } catch (err: any) {
      const msg = err?.message || "فشل قراءة أو استعادة ملف النسخة الاحتياطية.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setIsRestoring(false);
    }
  };

  const handleExportSqlDump = async () => {
    setIsExportingSql(true);
    setCloudStatus(null);
    try {
      const localPayload = buildBackupPayload();
      const summary = await exportTenantDataAsSQL(activeSlug, localPayload);
      const msg = `تم تصدير ملف SQL Dump بنجاح (${summary.fileName}) · ${summary.totalTables} جدول / ${summary.totalRows} سجل.`;
      setCloudStatus({ type: "success", text: msg });
      onNotify("success", msg);
    } catch (err: any) {
      const msg = err?.message || "تعذر توليد ملف SQL Dump.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setIsExportingSql(false);
    }
  };

  const handleExportCsv = async () => {
    setIsExportingCsv(true);
    setCloudStatus(null);
    try {
      const localPayload = buildBackupPayload();
      const summary = await exportTenantDataAsCSV(activeSlug, selectedCsvTable, localPayload);
      const firstFile = summary.exportedFiles[0];
      const msg =
        summary.exportedFiles.length === 1
          ? `تم تصدير ملف CSV بنجاح (${firstFile.fileName}) · ${firstFile.rows} سجل.`
          : `تم تصدير ${summary.exportedFiles.length} ملف CSV منفصل (${summary.totalRows} سجل إجمالاً).`;
      setCloudStatus({ type: "success", text: msg });
      onNotify("success", msg);
    } catch (err: any) {
      const msg = err?.message || "تعذر تصدير ملف CSV.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    } finally {
      setIsExportingCsv(false);
    }
  };

  const playBellSound = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.5);
    } catch {
      // Audio context not permitted
    }
  };

  const handleRestoreFromSQLFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsRestoringSql(true);
    setRestoreFileName(file.name);
    setRestoreProgress(10);
    setCloudStatus(null);

    const progressInterval = window.setInterval(() => {
      setRestoreProgress((prev) => (prev >= 90 ? 90 : prev + 10));
    }, 250);

    try {
      const sqlText = await file.text();
      const result = await importTenantDataFromSQL(sqlText, activeSlug);

      if (Object.keys(result.extractedLocalPayload).length > 0) {
        await onRestoreBackupJson(result.extractedLocalPayload);
      }

      window.clearInterval(progressInterval);
      setRestoreProgress(100);

      const msg = `تم استعادة النسخة بنجاح: ${result.totalRowsProcessed} سجل عبر ${result.importedTables.length} جدول.`;
      setCloudStatus({ type: "success", text: msg });
      onNotify("success", msg);

      window.setTimeout(() => {
        playBellSound();
        setIsRestoringSql(false);
        setRestoreProgress(0);
        setRestoreFileName("");
      }, 500);
    } catch (err: any) {
      window.clearInterval(progressInterval);
      setIsRestoringSql(false);
      setRestoreProgress(0);
      setRestoreFileName("");
      const msg = err?.message || "فشل قراءة أو استيراد ملف SQL.";
      setCloudStatus({ type: "error", text: msg });
      onNotify("error", msg);
    }
  };

  const tabs: Array<{ id: FioriBackupTab; label: string; icon: React.ReactNode }> = [
    { id: "OVERVIEW", label: "نظرة عامة", icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: "CLOUDS", label: "السحابات", icon: <Cloud className="w-3.5 h-3.5" /> },
    { id: "SECURITY", label: "التشفير والأمان", icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: "EXPORT", label: "التصدير", icon: <Download className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl overflow-hidden text-slate-100" dir="rtl">
      {/* SAP Fiori Object Page Header */}
      <div className="bg-[#112240] border-b border-[#1E3A8A]/70 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center text-[#C9A227] shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                مركز النسخ الاحتياطي والأمان السحابي
              </h3>
              <p className="text-xs text-slate-400 truncate">
                المنشأة: <span className="font-mono text-[#C9A227]">{activeSlug}</span>
                {" · "}
                <span>مزود السحابة: Supabase Cloud</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveToSupabase}
            disabled={isSavingSupabase}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>{isSavingSupabase ? "جاري الحفظ..." : "حفظ في Supabase"}</span>
          </button>
        </div>

        {/* SAP Fiori Icon Tab Bar */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-[#1E3A8A]/50 pt-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? "bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/60"
                    : "text-slate-300 hover:text-white hover:bg-[#0A192F]/50 border border-transparent"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Banner */}
      {cloudStatus && (
        <div
          className={`mx-4 mt-4 rounded-lg border p-3 text-xs flex items-start gap-2 ${
            cloudStatus.type === "success"
              ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-200"
              : "bg-red-950/60 border-red-500/50 text-red-200"
          }`}
        >
          {cloudStatus.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          )}
          <span>{cloudStatus.text}</span>
        </div>
      )}

      {/* Tab Body */}
      <div className="p-4 space-y-4">
        {/* ==================== TAB 1: نظرة عامة ==================== */}
        {activeTab === "OVERVIEW" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">الأصناف والمخزون</div>
                <div className="text-lg font-bold text-white tabular-nums mt-1">
                  {payloadStats.medicines}
                </div>
              </div>
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">الفواتير والسندات</div>
                <div className="text-lg font-bold text-white tabular-nums mt-1">
                  {payloadStats.sales + payloadStats.vouchers}
                </div>
              </div>
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">حالة التشفير</div>
                <div className="text-sm font-bold mt-1.5 flex items-center gap-1.5">
                  {encryptionEnabled ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[#C9A227]" />
                      <span className="text-[#C9A227]">AES-256 مفعّل</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-300">غير مفعّل</span>
                    </>
                  )}
                </div>
              </div>
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">نسخ Supabase المحفوظة</div>
                <div className="text-lg font-bold text-[#C9A227] tabular-nums mt-1">
                  {cloudBackups.length}
                </div>
              </div>
            </div>

            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-2.5">
                <div>
                  <h4 className="text-xs font-bold text-white">سجل النسخ الاحتياطية في Supabase</h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {lastBackupAt
                      ? `آخر نسخ احتياطي: ${new Date(lastBackupAt).toLocaleString("en-GB")}`
                      : "لم يتم تسجيل نسخة سحابية في هذه الجلسة بعد"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchSupabaseBackups}
                  disabled={isLoadingCloudList}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-xs font-bold text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCloudList ? "animate-spin" : ""}`} />
                  <span>تحديث السجل</span>
                </button>
              </div>

              {cloudBackups.length === 0 ? (
                <div className="text-center py-6 space-y-2">
                  <p className="text-xs text-slate-400">
                    لا توجد نسخ محفوظة في جدول cloud_backups لهذه المنشأة حتى الآن.
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveToSupabase}
                    disabled={isSavingSupabase}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold cursor-pointer"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>حفظ أول نسخة في Supabase</span>
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#1E3A8A]/40">
                  {cloudBackups.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {item.file_name || `backup_${item.tenant_slug}.json`}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {item.created_at
                            ? new Date(item.created_at).toLocaleString("en-GB")
                            : "-"}
                          {" · "}
                          {formatBytes(item.size_bytes)}
                          {" · "}
                          {item.is_encrypted ? "مشفر AES-256" : "JSON قياسي"}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRestoreFromSupabase(item.id)}
                        disabled={restoringCloudId === item.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{restoringCloudId === item.id ? "جاري الاستعادة..." : "استعادة"}</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: السحابات ==================== */}
        {activeTab === "CLOUDS" && (
          <div className="space-y-4">
            {/* 1. Supabase Cloud Backup */}
            <div className="bg-[#112240] border border-[#C9A227]/50 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-[#C9A227] flex items-center gap-1.5">
                    <Database className="w-4 h-4" />
                    <span>سحابة Supabase المركزية (cloud_backups)</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    حفظ نسخة المنشأة ({activeSlug}) مباشرة في جدول cloud_backups مع العزل الصارم.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSaveToSupabase}
                  disabled={isSavingSupabase}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>{isSavingSupabase ? "جاري الحفظ..." : "حفظ في Supabase"}</span>
                </button>
              </div>
            </div>

            {/* 2. Google Drive */}
            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-2.5">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-[#C9A227]" />
                <span>Google Drive</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="password"
                  value={googleDriveToken}
                  onChange={(e) => {
                    setGoogleDriveToken(e.target.value);
                    persistConfig({ googleDriveToken: e.target.value });
                  }}
                  placeholder="Google OAuth Access Token..."
                  className="flex-1 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                />
                <button
                  type="button"
                  onClick={handleUploadToGoogleDrive}
                  disabled={isUploadingDrive}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{isUploadingDrive ? "جاري الرفع..." : "رفع إلى Drive"}</span>
                </button>
              </div>
            </div>

            {/* 3. Telegram Bot */}
            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-2.5">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Send className="w-4 h-4 text-[#C9A227]" />
                <span>Telegram Bot</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="password"
                  value={telegramBotToken}
                  onChange={(e) => {
                    setTelegramBotToken(e.target.value);
                    persistConfig({ telegramBotToken: e.target.value });
                  }}
                  placeholder="Bot Token (123456:ABC...)"
                  className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                />
                <input
                  type="text"
                  value={telegramChatId}
                  onChange={(e) => {
                    setTelegramChatId(e.target.value);
                    persistConfig({ telegramChatId: e.target.value });
                  }}
                  placeholder="Chat ID (مثال: -100...)"
                  className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                />
                <button
                  type="button"
                  onClick={handleSendToTelegram}
                  disabled={isUploadingTelegram}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isUploadingTelegram ? "جاري الإرسال..." : "إرسال إلى تليجرام"}</span>
                </button>
              </div>
            </div>

            {/* 4. السحابات الخارجية (Huawei / Alibaba / Tencent) */}
            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-[#C9A227]" />
                  <span>السحابات الخارجية (Huawei / Alibaba / Tencent)</span>
                </span>
                <span className="text-[11px] text-slate-400 tabular-nums">
                  {externalConnections.length > 0
                    ? `${externalConnections.length} سحابة مفعّلة`
                    : "يتطلب التفعيل من لوحة المالك"}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedExternalProvider}
                  onChange={(e) => setSelectedExternalProvider(e.target.value as CloudDbProvider)}
                  className="flex-1 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                >
                  {(["HUAWEI", "ALI", "TENCENT"] as CloudDbProvider[]).map((prov) => {
                    const found = externalConnections.find((c) => c.cloud_provider === prov);
                    const meta = CLOUD_PROVIDER_META[prov];
                    return (
                      <option key={prov} value={prov}>
                        {meta.nameAr} {found ? `(مفعّل: ${found.host})` : "(غير مفعّل)"}
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  onClick={() => setIsCloudBackupModalOpen(true)}
                  disabled={isUploadingExternalCloud}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>
                    {isUploadingExternalCloud ? "جاري الرفع..." : "نسخ إلى السحابة الخارجية"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: التشفير والأمان ==================== */}
        {activeTab === "SECURITY" && (
          <div className="space-y-4">
            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-4">
              {/* Switch تفعيل التشفير */}
              <div className="flex items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-3">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#C9A227]" />
                    <span>تفعيل التشفير التلقائي (AES-256-GCM)</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    تشفير بيانات المنشأة قبل الرفع إلى Supabase أو السحابات الأخرى باستخدام Web Crypto API.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={encryptionEnabled}
                  aria-label="تفعيل التشفير"
                  onClick={handleToggleEncryption}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                    encryptionEnabled ? "bg-[#C9A227]" : "bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-[#0A192F] shadow transition-transform duration-200 ${
                      encryptionEnabled ? "-translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* حقل المفتاح + إظهار/إخفاء + نسخ + توليد مفتاح */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-200">
                  مفتاح التشفير السري للمنشأة
                </label>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 flex items-center">
                    <input
                      type={showEncryptionKey ? "text" : "password"}
                      value={encryptionKey}
                      onChange={(e) => {
                        setEncryptionKey(e.target.value);
                        persistConfig({ encryptionKey: e.target.value });
                      }}
                      placeholder="أدخل مفتاح التشفير أو اضغط توليد مفتاح..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-3 pl-20 py-2 text-xs font-mono text-[#C9A227] focus:outline-none focus:border-[#C9A227]"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowEncryptionKey((prev) => !prev)}
                      aria-label={showEncryptionKey ? "إخفاء المفتاح" : "إظهار المفتاح"}
                      className="absolute left-9 p-1 text-slate-400 hover:text-white cursor-pointer"
                    >
                      {showEncryptionKey ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyKey}
                      aria-label="نسخ المفتاح"
                      className="absolute left-2 p-1 text-slate-400 hover:text-[#C9A227] cursor-pointer"
                    >
                      {keyCopied ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateKey}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>توليد مفتاح</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-lg p-3 text-[11px] text-slate-300 space-y-1">
                <div className="font-bold text-[#C9A227]">معايير الحماية المطبقة</div>
                <p>
                  AES-256-GCM لتشفير المحتوى · PBKDF2 (100,000 دورة) لاشتقاق المفتاح · SHA-256 للتحقق من سلامة الملفات.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: التصدير ==================== */}
        {activeTab === "EXPORT" && (
          <div className="space-y-4">
            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
              <div className="text-xs font-bold text-[#C9A227]">تصدير النسخ الاحتياطية</div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onExportLocalJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تصدير JSON</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportEncryptedFile}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>تصدير مشفر (.enc)</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportSqlDump}
                  disabled={isExportingSql}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-white text-xs font-bold whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  <FileCode2 className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>{isExportingSql ? "جاري التصدير..." : "تصدير SQL Dump"}</span>
                </button>

                <button
                  type="button"
                  onClick={onExportLocalExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>حفظ شامل (Excel)</span>
                </button>
              </div>

              {/* CSV Export Selector */}
              <div className="pt-2 border-t border-[#1E3A8A]/50 flex flex-wrap items-center gap-2">
                <select
                  value={selectedCsvTable}
                  onChange={(e) => setSelectedCsvTable(e.target.value)}
                  aria-label="اختيار الجدول للتصدير بصيغة CSV"
                  className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                >
                  {pharmacyCsvTables.map((tbl) => (
                    <option key={tbl.table} value={tbl.table}>
                      {tbl.labelAr}
                    </option>
                  ))}
                  <option value="ALL">جميع الجداول (ملفات منفصلة)</option>
                </select>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={isExportingCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{isExportingCsv ? "جاري التصدير..." : "تصدير CSV"}</span>
                </button>
              </div>
            </div>

            {/* الاستعادة والاستيراد */}
            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
              <div className="text-xs font-bold text-white">استعادة واستيراد البيانات</div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 hover:bg-[#1E3A8A]/50 text-[#C9A227] text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isRestoring ? "جاري الاستعادة..." : "استعادة نسخة JSON / مشفرة"}</span>
                  <input
                    type="file"
                    accept=".json,.enc"
                    disabled={isRestoring}
                    onChange={handleRestoreFile}
                    className="hidden"
                  />
                </label>

                <label
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                    isRestoringSql
                      ? "bg-[#112240] border border-[#C9A227]/50 text-[#C9A227] cursor-wait"
                      : "bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/60 text-[#C9A227] cursor-pointer"
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {isRestoringSql
                      ? `جاري الاستعادة... ${restoreProgress}%`
                      : "استعادة نسخة (SQL Dump)"}
                  </span>
                  <input
                    type="file"
                    accept=".sql"
                    disabled={isRestoringSql}
                    onChange={handleRestoreFromSQLFile}
                    className="hidden"
                  />
                </label>
              </div>

              {isRestoringSql && (
                <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span className="truncate font-medium">ملف: {restoreFileName}</span>
                    <span className="font-bold text-[#C9A227] tabular-nums">{restoreProgress}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-[#112240] rounded-full overflow-hidden border border-[#1E3A8A]/60">
                    <div
                      className="h-full bg-[#C9A227] transition-all duration-300 ease-out"
                      style={{ width: `${restoreProgress}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400">
                    يرجى الانتظار حتى اكتمال فحص الجداول وإعادة بناء البيانات السحابية والمحلية...
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cloud Backup Provider Selection Modal */}
      {isCloudBackupModalOpen && (
        <div
          className="fixed inset-0 z-[999999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain"
          style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}
          dir="rtl"
        >
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-[#1E3A8A] bg-[#0A192F] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-[#112240] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227]">
                  <Server className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">نسخ احتياطي إلى السحابة الخارجية</h4>
                  <p className="text-[11px] text-slate-400">
                    اختر مزود السحابة لرفع ملف SQL Dump للمنشأة ({activeSlug})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCloudBackupModalOpen(false)}
                disabled={isUploadingExternalCloud}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E3A8A]/40 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-2.5">
              {(["HUAWEI", "ALI", "TENCENT"] as CloudDbProvider[]).map((prov) => {
                const found = externalConnections.find((c) => c.cloud_provider === prov);
                const meta = CLOUD_PROVIDER_META[prov];
                const isSelected = selectedExternalProvider === prov;
                return (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setSelectedExternalProvider(prov)}
                    className={`w-full text-right p-3.5 rounded-lg border transition flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? "bg-[#0A192F] border-[#C9A227] text-white"
                        : "bg-[#0A192F]/60 border-[#1E3A8A]/60 text-slate-300 hover:border-[#C9A227]/50"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold">{meta.nameAr}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5" dir="ltr">
                        {found
                          ? `${found.host}:${found.port}/${found.database_name}`
                          : "غير مضبوط في external_db_connections"}
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#C9A227]">
                      {found ? "مفعّل" : "غير مفعّل"}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-4 border-t border-[#1E3A8A] bg-[#0A192F] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCloudBackupModalOpen(false)}
                disabled={isUploadingExternalCloud}
                className="px-4 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 text-slate-200 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleBackupToExternalCloud(selectedExternalProvider)}
                disabled={isUploadingExternalCloud}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{isUploadingExternalCloud ? "جاري الرفع..." : "بدء الرفع إلى السحابة"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PharmacyBackupPanel;
