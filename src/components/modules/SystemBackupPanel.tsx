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
  Send,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import {
  encryptBackupData,
  generateSecureRandomKey,
} from "../../services/cryptoBackup";
import { escapeSqlValue } from "../../services/sqlDumpService";

const supabaseSystemClient: SupabaseClient | null = isSupabaseConfigured
  ? sharedSupabaseClient
  : null;

export interface SystemBackupPanelProps {
  activeSlug?: string;
  onToast?: (type: "success" | "error", message: string) => void;
}

type FioriSystemTab = "OVERVIEW" | "CLOUDS" | "SECURITY" | "EXPORT";
type ProtectedSystemTable = "tenants" | "subscriptions" | "tenant_states";

interface CloudBackupRecord {
  id: string;
  tenant_slug: string;
  file_name?: string;
  is_encrypted?: boolean;
  size_bytes?: number;
  created_at?: string;
  notes?: string;
}

interface PlatformSnapshot {
  exportedAt: string;
  mode: "READ_ONLY_EXPORT";
  scopeSlug: string;
  includeAllTenants: boolean;
  tenants: Record<string, any>[];
  subscriptions: Record<string, any>[];
  tenant_states: Record<string, any>[];
}

const PROTECTED_SYSTEM_TABLES: Array<{
  table: ProtectedSystemTable;
  labelAr: string;
}> = [
  { table: "tenants", labelAr: "جدول المنشآت (tenants)" },
  { table: "subscriptions", labelAr: "جدول الاشتراكات (subscriptions)" },
  { table: "tenant_states", labelAr: "جدول حالات الأنظمة (tenant_states)" },
];

const SYSTEM_OFFLINE_DB_NAME = "medo_system_owner_offline_db";
const SYSTEM_SNAPSHOT_STORE = "platform_snapshots";
const SYSTEM_PENDING_CLOUD_STORE = "pending_system_cloud_backups";
const SYSTEM_SNAPSHOT_LS_KEY = "medo_system_owner_snapshot_cache_v1";
const SYSTEM_PENDING_CLOUD_LS_KEY = "medo_system_owner_pending_cloud_v1";

interface PendingSystemCloudBackup {
  id: string;
  tenant_slug: string;
  file_name: string;
  backup_data: any;
  is_encrypted: boolean;
  size_bytes: number;
  notes: string;
  created_at: string;
}

function openSystemOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(SYSTEM_OFFLINE_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SYSTEM_SNAPSHOT_STORE)) {
        db.createObjectStore(SYSTEM_SNAPSHOT_STORE, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(SYSTEM_PENDING_CLOUD_STORE)) {
        db.createObjectStore(SYSTEM_PENDING_CLOUD_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function cachePlatformSnapshotOffline(key: string, snapshot: PlatformSnapshot): Promise<void> {
  try {
    const db = await openSystemOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SYSTEM_SNAPSHOT_STORE, "readwrite");
      const req = tx.objectStore(SYSTEM_SNAPSHOT_STORE).put({ key, snapshot });
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        window.localStorage.setItem(`${SYSTEM_SNAPSHOT_LS_KEY}_${key}`, JSON.stringify(snapshot));
      } catch {
        // Ignore quota exceeded
      }
    }
  }
}

async function loadCachedPlatformSnapshotOffline(key: string): Promise<PlatformSnapshot | null> {
  try {
    const db = await openSystemOfflineDB();
    const row = await new Promise<any>((resolve, reject) => {
      const tx = db.transaction(SYSTEM_SNAPSHOT_STORE, "readonly");
      const req = tx.objectStore(SYSTEM_SNAPSHOT_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (row?.snapshot) return row.snapshot as PlatformSnapshot;
  } catch {
    // Fallback below
  }
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(`${SYSTEM_SNAPSHOT_LS_KEY}_${key}`);
      if (raw) return JSON.parse(raw) as PlatformSnapshot;
    } catch {
      // Ignore parse error
    }
  }
  return null;
}

async function enqueuePendingSystemCloudBackup(item: PendingSystemCloudBackup): Promise<void> {
  try {
    const db = await openSystemOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SYSTEM_PENDING_CLOUD_STORE, "readwrite");
      const req = tx.objectStore(SYSTEM_PENDING_CLOUD_STORE).put(item);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    if (typeof window !== "undefined" && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(SYSTEM_PENDING_CLOUD_LS_KEY);
        const list: PendingSystemCloudBackup[] = raw ? JSON.parse(raw) : [];
        list.push(item);
        window.localStorage.setItem(SYSTEM_PENDING_CLOUD_LS_KEY, JSON.stringify(list));
      } catch {
        // Ignore quota error
      }
    }
  }
}

async function readPendingSystemCloudBackups(): Promise<PendingSystemCloudBackup[]> {
  const items: PendingSystemCloudBackup[] = [];
  try {
    const db = await openSystemOfflineDB();
    const idbList = await new Promise<PendingSystemCloudBackup[]>((resolve, reject) => {
      const tx = db.transaction(SYSTEM_PENDING_CLOUD_STORE, "readonly");
      const req = tx.objectStore(SYSTEM_PENDING_CLOUD_STORE).getAll();
      req.onsuccess = () => resolve((req.result || []) as PendingSystemCloudBackup[]);
      req.onerror = () => reject(req.error);
    });
    items.push(...idbList);
  } catch {
    // Fallback below
  }
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(SYSTEM_PENDING_CLOUD_LS_KEY);
      const lsList: PendingSystemCloudBackup[] = raw ? JSON.parse(raw) : [];
      for (const x of lsList) {
        if (!items.some((it) => it.id === x.id)) items.push(x);
      }
    } catch {
      // Ignore parse error
    }
  }
  return items;
}

async function removePendingSystemCloudBackup(id: string): Promise<void> {
  try {
    const db = await openSystemOfflineDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SYSTEM_PENDING_CLOUD_STORE, "readwrite");
      const req = tx.objectStore(SYSTEM_PENDING_CLOUD_STORE).delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Ignore IDB error
  }
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(SYSTEM_PENDING_CLOUD_LS_KEY);
      if (raw) {
        const list: PendingSystemCloudBackup[] = JSON.parse(raw);
        window.localStorage.setItem(
          SYSTEM_PENDING_CLOUD_LS_KEY,
          JSON.stringify(list.filter((x) => x.id !== id))
        );
      }
    } catch {
      // Ignore storage error
    }
  }
}

export const SystemBackupPanel: React.FC<SystemBackupPanelProps> = ({
  activeSlug: initialSlug = "medo-tech",
  onToast,
}) => {
  const storageKey = "medo_system_owner_backup_cfg_v1";

  const loadSavedConfig = () => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  };

  const initialCfg = useMemo(() => loadSavedConfig(), []);

  const [activeTab, setActiveTab] = useState<FioriSystemTab>("OVERVIEW");
  const [activeSlug, setActiveSlug] = useState<string>(initialSlug || "medo-tech");
  const [includeAllTenants, setIncludeAllTenants] = useState<boolean>(true);
  const [availableTenants, setAvailableTenants] = useState<
    Array<{ tenant_slug: string; name_ar?: string }>
  >([]);

  // إحصائيات جداول النظام (قراءة فقط)
  const [tableCounts, setTableCounts] = useState({
    tenants: 0,
    subscriptions: 0,
    tenant_states: 0,
  });
  const [isLoadingCounts, setIsLoadingCounts] = useState(false);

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
  const [googleDriveToken, setGoogleDriveToken] = useState<string>(
    initialCfg.googleDriveToken || ""
  );
  const [telegramBotToken, setTelegramBotToken] = useState<string>(
    initialCfg.telegramBotToken || ""
  );
  const [telegramChatId, setTelegramChatId] = useState<string>(
    initialCfg.telegramChatId || ""
  );
  const [lastBackupAt, setLastBackupAt] = useState<string>(
    initialCfg.lastBackupAt || ""
  );

  // حالات العمليات والتصدير
  const [cloudBackups, setCloudBackups] = useState<CloudBackupRecord[]>([]);
  const [isLoadingCloudList, setIsLoadingCloudList] = useState(false);
  const [isSavingSupabase, setIsSavingSupabase] = useState(false);
  const [isUploadingDrive, setIsUploadingDrive] = useState(false);
  const [isUploadingTelegram, setIsUploadingTelegram] = useState(false);
  const [isExportingJson, setIsExportingJson] = useState(false);
  const [isExportingSql, setIsExportingSql] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [selectedCsvTable, setSelectedCsvTable] = useState<string>("ALL");
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const notify = (type: "success" | "error", text: string) => {
    setStatusBanner({ type, text });
    if (onToast) onToast(type, text);
  };

  const persistConfig = (patch: Record<string, any>) => {
    try {
      const current = loadSavedConfig();
      localStorage.setItem(storageKey, JSON.stringify({ ...current, ...patch }));
    } catch {
      // Ignore storage error
    }
  };

  const formatBytes = (bytes?: number) => {
    if (!bytes || bytes <= 0) return "0 KB";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // قراءة فقط (Read-Only) لصفوف جدول محمي مع عزل اختياري بـ tenant_slug
  const fetchProtectedTableRows = useCallback(
    async (table: ProtectedSystemTable, scopeAll: boolean, slug: string) => {
      if (!supabaseSystemClient) {
        throw new Error(
          supabaseConfigError ||
            "إعدادات Supabase مفقودة: يرجى ضبط VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_*)."
        );
      }

      const pageSize = 500;
      let from = 0;
      const rows: Record<string, any>[] = [];

      while (true) {
        let query = supabaseSystemClient
          .from(table)
          .select("*")
          .range(from, from + pageSize - 1);

        if (!scopeAll) {
          query = query.eq("tenant_slug", slug);
        }

        const { data, error } = await query;
        if (error) {
          throw new Error(`تعذر قراءة جدول (${table}): ${error.message}`);
        }

        const batch = Array.isArray(data) ? data : [];
        rows.push(...batch);
        if (batch.length < pageSize) break;
        from += pageSize;
      }

      return rows;
    },
    []
  );

  // تحديث إحصائيات المنصة وقائمة المنشآت (قراءة فقط)
  const refreshOverview = useCallback(async () => {
    if (!supabaseSystemClient) return;
    setIsLoadingCounts(true);
    try {
      const [tenantsListRes, tCountRes, sCountRes, stCountRes] = await Promise.all([
        supabaseSystemClient
          .from("tenants")
          .select("tenant_slug, name_ar")
          .order("created_at", { ascending: false })
          .limit(200),
        includeAllTenants
          ? supabaseSystemClient.from("tenants").select("*", { count: "exact", head: true })
          : supabaseSystemClient
              .from("tenants")
              .select("*", { count: "exact", head: true })
              .eq("tenant_slug", activeSlug),
        includeAllTenants
          ? supabaseSystemClient.from("subscriptions").select("*", { count: "exact", head: true })
          : supabaseSystemClient
              .from("subscriptions")
              .select("*", { count: "exact", head: true })
              .eq("tenant_slug", activeSlug),
        includeAllTenants
          ? supabaseSystemClient.from("tenant_states").select("*", { count: "exact", head: true })
          : supabaseSystemClient
              .from("tenant_states")
              .select("*", { count: "exact", head: true })
              .eq("tenant_slug", activeSlug),
      ]);

      if (!tenantsListRes.error && Array.isArray(tenantsListRes.data)) {
        setAvailableTenants(tenantsListRes.data);
      }

      setTableCounts({
        tenants: tCountRes.count ?? 0,
        subscriptions: sCountRes.count ?? 0,
        tenant_states: stCountRes.count ?? 0,
      });
    } catch {
      // Ignore silent refresh error
    } finally {
      setIsLoadingCounts(false);
    }
  }, [activeSlug, includeAllTenants]);

  // جلب سجل النسخ الاحتياطية من cloud_backups مع فلتر tenant_slug
  const fetchSupabaseBackups = useCallback(async () => {
    if (!supabaseSystemClient) return;
    setIsLoadingCloudList(true);
    try {
      const { data, error } = await supabaseSystemClient
        .from("cloud_backups")
        .select("id, tenant_slug, file_name, is_encrypted, size_bytes, created_at, notes")
        .eq("tenant_slug", activeSlug)
        .order("created_at", { ascending: false })
        .limit(8);

      if (!error && Array.isArray(data)) {
        setCloudBackups(data as CloudBackupRecord[]);
      }
    } catch {
      // Ignore silent fetch error
    } finally {
      setIsLoadingCloudList(false);
    }
  }, [activeSlug]);

  const syncPendingSystemBackups = useCallback(async () => {
    if (!supabaseSystemClient) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const pending = await readPendingSystemCloudBackups();
    if (pending.length === 0) return;

    let synced = 0;
    for (const item of pending) {
      try {
        const { error } = await supabaseSystemClient.from("cloud_backups").insert([
          {
            tenant_slug: item.tenant_slug,
            file_name: item.file_name,
            backup_data: item.backup_data,
            is_encrypted: item.is_encrypted,
            size_bytes: item.size_bytes,
            notes: item.notes,
            created_at: item.created_at,
          },
        ]);
        if (!error) {
          await removePendingSystemCloudBackup(item.id);
          synced++;
        }
      } catch {
        // Retry on next online event
      }
    }

    if (synced > 0) {
      await fetchSupabaseBackups();
      notify("success", `تمت المزامنة التلقائية لـ ${synced} نسخة نظام معلقة إلى Supabase.`);
    }
  }, [fetchSupabaseBackups]);

  useEffect(() => {
    void refreshOverview();
    void fetchSupabaseBackups();
    void syncPendingSystemBackups();

    const handleOnline = () => {
      void refreshOverview();
      void syncPendingSystemBackups();
    };
    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
      }
    };
  }, [refreshOverview, fetchSupabaseBackups, syncPendingSystemBackups]);

  // بناء لقطة المنصة الكاملة (قراءة فقط + دعم العمل دون اتصال Offline-First)
  const buildPlatformReadOnlySnapshot = useCallback(async (): Promise<PlatformSnapshot> => {
    const cacheKey = includeAllTenants ? "ALL" : activeSlug;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const cached = await loadCachedPlatformSnapshotOffline(cacheKey);
      if (cached) return cached;
      throw new Error("أنت تعمل دون اتصال ولا توجد نسخة مخزنة محلياً بعد لهذا النطاق.");
    }

    try {
      const [tenantsRows, subscriptionsRows, statesRows] = await Promise.all([
        fetchProtectedTableRows("tenants", includeAllTenants, activeSlug),
        fetchProtectedTableRows("subscriptions", includeAllTenants, activeSlug),
        fetchProtectedTableRows("tenant_states", includeAllTenants, activeSlug),
      ]);

      const snapshot: PlatformSnapshot = {
        exportedAt: new Date().toISOString(),
        mode: "READ_ONLY_EXPORT",
        scopeSlug: activeSlug,
        includeAllTenants,
        tenants: tenantsRows,
        subscriptions: subscriptionsRows,
        tenant_states: statesRows,
      };
      void cachePlatformSnapshotOffline(cacheKey, snapshot);
      return snapshot;
    } catch (err) {
      const cached = await loadCachedPlatformSnapshotOffline(cacheKey);
      if (cached) return cached;
      throw err;
    }
  }, [activeSlug, fetchProtectedTableRows, includeAllTenants]);

  const prepareBackupContent = async () => {
    const snapshot = await buildPlatformReadOnlySnapshot();
    const shouldEncrypt = encryptionEnabled && encryptionKey.trim().length > 0;
    if (encryptionEnabled && !encryptionKey.trim()) {
      throw new Error("التشفير مفعّل، يرجى توليد أو إدخال مفتاح التشفير أولاً من تبويب التشفير والأمان.");
    }

    if (shouldEncrypt) {
      const encryptedPkg = await encryptBackupData(snapshot, encryptionKey.trim());
      return {
        snapshot,
        isEncrypted: true,
        serialized: JSON.stringify(encryptedPkg, null, 2),
        structured: encryptedPkg,
      };
    }

    return {
      snapshot,
      isEncrypted: false,
      serialized: JSON.stringify(snapshot, null, 2),
      structured: snapshot,
    };
  };

  const triggerDownload = (content: string, fileName: string, mimeType: string) => {
    const bom = mimeType.includes("json") || mimeType.includes("octet-stream") ? "" : "\uFEFF";
    const blob = new Blob([bom + content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  // 1) حفظ نسخة المنصة في جدول cloud_backups (مع دعم قائمة المزامنة دون اتصال Offline-First)
  const handleSaveToSupabase = async () => {
    if (!supabaseSystemClient) {
      notify(
        "error",
        supabaseConfigError ||
          "إعدادات Supabase مفقودة: يرجى ضبط VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY (أو NEXT_PUBLIC_SUPABASE_*)."
      );
      return;
    }

    setIsSavingSupabase(true);
    setStatusBanner(null);
    try {
      const prepared = await prepareBackupContent();
      const timestamp = new Date().toISOString();
      const scopeTag = includeAllTenants ? "platform_all" : activeSlug;
      const ext = prepared.isEncrypted ? "enc" : "json";
      const fileName = `medo_system_${scopeTag}_${timestamp.slice(0, 10)}.${ext}`;
      const sizeBytes = new Blob([prepared.serialized]).size;
      const notes = `نسخة نظام عامة للقراءة فقط (${prepared.snapshot.tenants.length} منشأة · ${prepared.snapshot.subscriptions.length} اشتراك · ${prepared.snapshot.tenant_states.length} حالة)`;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueuePendingSystemCloudBackup({
          id: `sys_cloud_${Date.now()}`,
          tenant_slug: activeSlug,
          file_name: fileName,
          backup_data: prepared.structured,
          is_encrypted: prepared.isEncrypted,
          size_bytes: sizeBytes,
          notes,
          created_at: timestamp,
        });
        notify(
          "success",
          `تم حفظ نسخة النظام محلياً دون اتصال (${fileName}) وستتم مزامنتها إلى Supabase فور عودة الإنترنت.`
        );
        return;
      }

      const { error } = await supabaseSystemClient.from("cloud_backups").insert([
        {
          tenant_slug: activeSlug,
          file_name: fileName,
          backup_data: prepared.structured,
          is_encrypted: prepared.isEncrypted,
          size_bytes: sizeBytes,
          notes,
          created_at: timestamp,
        },
      ]);

      if (error) {
        throw new Error(error.message);
      }

      setLastBackupAt(timestamp);
      persistConfig({ lastBackupAt: timestamp });
      await fetchSupabaseBackups();

      notify(
        "success",
        `تم حفظ نسخة النظام العام في Supabase بنجاح (${fileName} · ${formatBytes(sizeBytes)}).`
      );
    } catch (err: any) {
      notify("error", err?.message || "تعذر حفظ النسخة في جدول cloud_backups عبر Supabase.");
    } finally {
      setIsSavingSupabase(false);
    }
  };

  // تنزيل نسخة محفوظة سابقاً من cloud_backups (قراءة فقط — لا يكتب في جداول المنصة)
  const handleDownloadSavedCloudBackup = async (recordId: string, fallbackName?: string) => {
    if (!supabaseSystemClient) return;
    try {
      const { data, error } = await supabaseSystemClient
        .from("cloud_backups")
        .select("*")
        .eq("id", recordId)
        .eq("tenant_slug", activeSlug)
        .single();

      if (error || !data) {
        throw new Error(error?.message || "تعذر جلب بيانات النسخة الاحتياطية.");
      }

      const content =
        typeof data.backup_data === "string"
          ? data.backup_data
          : JSON.stringify(data.backup_data, null, 2);

      triggerDownload(
        content,
        fallbackName || data.file_name || `system_backup_${activeSlug}.json`,
        "application/json;charset=utf-8"
      );
      notify("success", "تم تنزيل نسخة الأرشيف السحابي على جهازك بنجاح (للقراءة فقط).");
    } catch (err: any) {
      notify("error", err?.message || "تعذر تنزيل النسخة الاحتياطية.");
    }
  };

  // 2) الرفع إلى Google Drive
  const handleUploadToGoogleDrive = async () => {
    const accessToken = googleDriveToken.trim();
    if (!accessToken) {
      notify("error", "يرجى إدخال رمز وصول Google Drive OAuth أولاً.");
      return;
    }

    setIsUploadingDrive(true);
    setStatusBanner(null);
    try {
      const prepared = await prepareBackupContent();
      const scopeTag = includeAllTenants ? "platform_all" : activeSlug;
      const ext = prepared.isEncrypted ? "enc" : "json";
      const fileName = `medo_system_${scopeTag}_${new Date().toISOString().slice(0, 10)}.${ext}`;
      const metadata = { name: fileName, mimeType: "application/json" };
      const boundary = "medo_system_drive_boundary";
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
        throw new Error(errJson?.error?.message || `رفض Google Drive الطلب (${res.status})`);
      }

      const now = new Date().toISOString();
      setLastBackupAt(now);
      persistConfig({ googleDriveToken: accessToken, lastBackupAt: now });
      notify("success", `تم رفع نسخة النظام العام إلى Google Drive بنجاح (${fileName}).`);
    } catch (err: any) {
      notify("error", err?.message || "تعذر الرفع إلى Google Drive.");
    } finally {
      setIsUploadingDrive(false);
    }
  };

  // 3) الإرسال عبر Telegram Bot
  const handleSendToTelegram = async () => {
    const token = telegramBotToken.trim();
    const chatId = telegramChatId.trim();
    if (!token || !chatId) {
      notify("error", "يرجى إدخال رمز البوت (Bot Token) ومعرف المحادثة (Chat ID) أولاً.");
      return;
    }

    setIsUploadingTelegram(true);
    setStatusBanner(null);
    try {
      const prepared = await prepareBackupContent();
      const scopeTag = includeAllTenants ? "platform_all" : activeSlug;
      const ext = prepared.isEncrypted ? "enc" : "json";
      const fileName = `medo_system_${scopeTag}_${new Date().toISOString().slice(0, 10)}.${ext}`;
      const blob = new Blob([prepared.serialized], { type: "application/json" });
      const formData = new FormData();
      formData.append("chat_id", chatId);
      formData.append("document", blob, fileName);
      formData.append(
        "caption",
        `نسخة احتياطية للنظام العام (قراءة فقط) · ${prepared.snapshot.tenants.length} منشأة · ${new Date().toLocaleString("en-GB")}`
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
      notify("success", "تم إرسال نسخة النظام العام إلى تليجرام بنجاح.");
    } catch (err: any) {
      notify("error", err?.message || "تعذر الإرسال إلى تليجرام.");
    } finally {
      setIsUploadingTelegram(false);
    }
  };

  // 4) أدوات التشفير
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
    notify("success", "تم توليد مفتاح تشفير AES-256 جديد وحفظه.");
  };

  const handleCopyKey = async () => {
    if (!encryptionKey.trim()) return;
    try {
      await navigator.clipboard.writeText(encryptionKey);
      setKeyCopied(true);
      setTimeout(() => setKeyCopied(false), 2000);
    } catch {
      notify("error", "تعذر نسخ المفتاح تلقائياً.");
    }
  };

  // 5) التصدير المحلي (JSON / مشفر / SQL / CSV) — قراءة فقط
  const handleExportJson = async (forceEncrypt = false) => {
    setIsExportingJson(true);
    setStatusBanner(null);
    try {
      const snapshot = await buildPlatformReadOnlySnapshot();
      const scopeTag = includeAllTenants ? "platform_all" : activeSlug;
      const dateStr = new Date().toISOString().slice(0, 10);

      if (forceEncrypt) {
        if (!encryptionKey.trim()) {
          throw new Error("يرجى توليد أو إدخال مفتاح التشفير أولاً من تبويب التشفير والأمان.");
        }
        const encryptedPkg = await encryptBackupData(snapshot, encryptionKey.trim());
        triggerDownload(
          JSON.stringify(encryptedPkg, null, 2),
          `medo_system_${scopeTag}_${dateStr}.enc`,
          "application/octet-stream"
        );
        notify("success", "تم تصدير نسخة النظام العام المشفرة (.enc) بنجاح.");
      } else {
        triggerDownload(
          JSON.stringify(snapshot, null, 2),
          `medo_system_${scopeTag}_${dateStr}.json`,
          "application/json;charset=utf-8"
        );
        notify("success", "تم تصدير نسخة النظام العام (JSON) بنجاح.");
      }
    } catch (err: any) {
      notify("error", err?.message || "فشل تصدير ملف JSON.");
    } finally {
      setIsExportingJson(false);
    }
  };

  const handleExportSqlDump = async () => {
    setIsExportingSql(true);
    setStatusBanner(null);
    try {
      const snapshot = await buildPlatformReadOnlySnapshot();
      const scopeTag = includeAllTenants ? "platform_all" : activeSlug;
      const dateStr = new Date().toISOString().slice(0, 10);

      const sqlLines: string[] = [
        "-- ============================================================================",
        "-- MeDo ERP Platform Read-Only Backup (tenants, subscriptions, tenant_states)",
        `-- Exported At : ${snapshot.exportedAt}`,
        `-- Scope       : ${includeAllTenants ? "ALL_TENANTS" : activeSlug}`,
        "-- Mode        : READ_ONLY_EXPORT (ON CONFLICT DO NOTHING)",
        "-- ============================================================================",
        "BEGIN;",
        "",
      ];

      const mapByTable: Record<ProtectedSystemTable, Record<string, any>[]> = {
        tenants: snapshot.tenants,
        subscriptions: snapshot.subscriptions,
        tenant_states: snapshot.tenant_states,
      };

      let totalRows = 0;
      for (const cfg of PROTECTED_SYSTEM_TABLES) {
        const rows = mapByTable[cfg.table];
        sqlLines.push(`-- Table: public.${cfg.table} (${rows.length} rows)`);
        for (const row of rows) {
          const cols = Object.keys(row).filter((k) => row[k] !== undefined);
          if (cols.length === 0) continue;
          const colsSql = cols.map((c) => `"${c.replace(/[^a-zA-Z0-9_]/g, "")}"`).join(", ");
          const valsSql = cols.map((c) => escapeSqlValue(row[c])).join(", ");
          sqlLines.push(
            `INSERT INTO public."${cfg.table}" (${colsSql}) VALUES (${valsSql}) ON CONFLICT DO NOTHING;`
          );
          totalRows++;
        }
        sqlLines.push("");
      }

      sqlLines.push("COMMIT;");
      const fileName = `medo_system_${scopeTag}_${dateStr}.sql`;
      triggerDownload(sqlLines.join("\n"), fileName, "application/sql;charset=utf-8");
      notify("success", `تم تصدير ملف SQL للنظام العام بنجاح (${fileName} · ${totalRows} سجل).`);
    } catch (err: any) {
      notify("error", err?.message || "تعذر توليد ملف SQL.");
    } finally {
      setIsExportingSql(false);
    }
  };

  const escapeCsvCell = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    let str = typeof value === "object" ? JSON.stringify(value) : String(value);
    str = str.replace(/\0/g, "");
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const handleExportCsv = async () => {
    setIsExportingCsv(true);
    setStatusBanner(null);
    try {
      const targets =
        selectedCsvTable === "ALL"
          ? PROTECTED_SYSTEM_TABLES
          : PROTECTED_SYSTEM_TABLES.filter((t) => t.table === selectedCsvTable);

      const dateStr = new Date().toISOString().slice(0, 10);
      const scopeTag = includeAllTenants ? "platform_all" : activeSlug;
      let exportedCount = 0;
      let totalRows = 0;

      for (const item of targets) {
        const rows = await fetchProtectedTableRows(item.table, includeAllTenants, activeSlug);
        if (rows.length === 0) continue;

        const colSet = new Set<string>();
        rows.forEach((r) =>
          Object.keys(r).forEach((k) => {
            if (r[k] !== undefined) colSet.add(k);
          })
        );
        const cols = Array.from(colSet);
        const csvLines = [
          cols.map(escapeCsvCell).join(","),
          ...rows.map((r) => cols.map((c) => escapeCsvCell(r[c])).join(",")),
        ];

        triggerDownload(
          csvLines.join("\r\n"),
          `medo_system_${item.table}_${scopeTag}_${dateStr}.csv`,
          "text/csv;charset=utf-8"
        );
        exportedCount++;
        totalRows += rows.length;

        if (targets.length > 1) {
          await new Promise((resolve) => setTimeout(resolve, 180));
        }
      }

      if (exportedCount === 0) {
        throw new Error("لا توجد بيانات متاحة في الجدول المحدد لتصديرها.");
      }

      notify("success", `تم تصدير ${exportedCount} ملف CSV للنظام العام (${totalRows} سجل).`);
    } catch (err: any) {
      notify("error", err?.message || "تعذر تصدير CSV.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  const tabs: Array<{ id: FioriSystemTab; label: string; icon: React.ReactNode }> = [
    { id: "OVERVIEW", label: "نظرة عامة", icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: "CLOUDS", label: "السحابات", icon: <Cloud className="w-3.5 h-3.5" /> },
    { id: "SECURITY", label: "التشفير والأمان", icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: "EXPORT", label: "تصدير النظام", icon: <Download className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl overflow-hidden text-slate-100"
      dir="rtl"
    >
      {/* SAP Fiori Object Page Header */}
      <div className="bg-[#112240] border-b border-[#1E3A8A]/70 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#C9A227]/60 flex items-center justify-center text-[#C9A227] shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-white truncate">
                مركز النسخ الاحتياطي للنظام العام (لوحة المالك)
              </h3>
              <p className="text-xs text-slate-400 truncate">
                الجداول المحمية: tenants · subscriptions · tenant_states (قراءة وتصدير فقط)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveToSupabase}
            disabled={isSavingSupabase}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer transition-colors"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>{isSavingSupabase ? "جاري الحفظ..." : "حفظ في Supabase"}</span>
          </button>
        </div>

        {/* نطاق النسخ الاحتياطي (منشأة محددة أو كامل المنصة) */}
        <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-200">
              <input
                type="checkbox"
                checked={includeAllTenants}
                onChange={(e) => setIncludeAllTenants(e.target.checked)}
                className="w-4 h-4 accent-[#C9A227] rounded"
              />
              <span>نسخ جميع المنشآت (كامل المنصة)</span>
            </label>

            {!includeAllTenants && (
              <select
                value={activeSlug}
                onChange={(e) => setActiveSlug(e.target.value)}
                aria-label="اختيار المنشأة المستهدفة"
                className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
              >
                <option value={activeSlug}>{activeSlug}</option>
                {availableTenants
                  .filter((t) => t.tenant_slug !== activeSlug)
                  .map((t) => (
                    <option key={t.tenant_slug} value={t.tenant_slug}>
                      {t.tenant_slug} {t.name_ar ? `(${t.name_ar})` : ""}
                    </option>
                  ))}
              </select>
            )}
          </div>

          <span className="text-[11px] font-bold text-[#C9A227] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>صلاحية قراءة فقط لحماية جداول المنصة</span>
          </span>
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
      {statusBanner && (
        <div
          className={`mx-4 mt-4 rounded-lg border p-3 text-xs flex items-start gap-2 ${
            statusBanner.type === "success"
              ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-200"
              : "bg-red-950/60 border-red-500/50 text-red-200"
          }`}
        >
          {statusBanner.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* Tab Body */}
      <div className="p-4 space-y-4">
        {/* ==================== TAB 1: نظرة عامة ==================== */}
        {activeTab === "OVERVIEW" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">المنشآت (tenants)</div>
                <div className="text-lg font-bold text-white tabular-nums mt-1">
                  {isLoadingCounts ? "..." : tableCounts.tenants}
                </div>
              </div>
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">الاشتراكات (subscriptions)</div>
                <div className="text-lg font-bold text-white tabular-nums mt-1">
                  {isLoadingCounts ? "..." : tableCounts.subscriptions}
                </div>
              </div>
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-3">
                <div className="text-[11px] text-slate-400">حالات الأنظمة (tenant_states)</div>
                <div className="text-lg font-bold text-white tabular-nums mt-1">
                  {isLoadingCounts ? "..." : tableCounts.tenant_states}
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
            </div>

            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-2.5">
                <div>
                  <h4 className="text-xs font-bold text-white">
                    سجل نسخ النظام العام في Supabase (cloud_backups)
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {lastBackupAt
                      ? `آخر نسخ احتياطي: ${new Date(lastBackupAt).toLocaleString("en-GB")}`
                      : "يتم الفلترة والربط عبر cloud_backups بحماية تامة للجداول الأساسية"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void refreshOverview();
                    void fetchSupabaseBackups();
                  }}
                  disabled={isLoadingCloudList || isLoadingCounts}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-xs font-bold text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      isLoadingCloudList || isLoadingCounts ? "animate-spin" : ""
                    }`}
                  />
                  <span>تحديث</span>
                </button>
              </div>

              {cloudBackups.length === 0 ? (
                <div className="text-center py-6 space-y-2">
                  <p className="text-xs text-slate-400">
                    لا توجد نسخ نظام محفوظة في cloud_backups للنطاق الحالي ({activeSlug}).
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveToSupabase}
                    disabled={isSavingSupabase}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold cursor-pointer"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>حفظ أول نسخة نظام في Supabase</span>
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
                          {item.file_name || `system_${item.tenant_slug}.json`}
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
                        onClick={() => handleDownloadSavedCloudBackup(item.id, item.file_name)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>تنزيل</span>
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
            {/* 1. Supabase Cloud */}
            <div className="bg-[#112240] border border-[#C9A227]/50 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-bold text-[#C9A227] flex items-center gap-1.5">
                    <Database className="w-4 h-4" />
                    <span>سحابة Supabase المركزية (cloud_backups)</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    قراءة وتجميع جداول المنصة وتخزينها في cloud_backups دون المساس بالجداول الأصلية.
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
                    <span>تفعيل تشفير نسخة النظام (AES-256-GCM)</span>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-1">
                    تشفير بيانات المنشآت والاشتراكات قبل التخزين في Supabase أو التنزيل المحلي.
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
                  مفتاح التشفير الرئيسي للنظام العام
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

              {/* حماية جداول المنصة */}
              <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-[#C9A227] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>قفل حماية الجداول السيادية (Read-Only Protection)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  هذه الوحدة مخصصة للقراءة والتصدير فقط على جداول{" "}
                  <span className="font-mono text-white">tenants</span> و{" "}
                  <span className="font-mono text-white">subscriptions</span> و{" "}
                  <span className="font-mono text-white">tenant_states</span>. تم تعطيل عمليات الكتابة والحذف والاستبدال لحماية اشتراكات المنصة وبيانات العملاء من أي تلف عرضي.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: التصدير ==================== */}
        {activeTab === "EXPORT" && (
          <div className="space-y-4">
            <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-4">
              <div>
                <h4 className="text-xs font-bold text-[#C9A227]">
                  تصدير جداول المنصة (tenants · subscriptions · tenant_states)
                </h4>
                <p className="text-[11px] text-slate-400 mt-1">
                  تصدير آمن للقراءة فقط بصيغ JSON القياسية أو المشفرة (.enc) أو SQL أو CSV.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportJson(false)}
                  disabled={isExportingJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExportingJson ? "جاري التصدير..." : "تصدير JSON"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleExportJson(true)}
                  disabled={isExportingJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold whitespace-nowrap disabled:opacity-50 cursor-pointer"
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
              </div>

              {/* CSV Export Selector */}
              <div className="pt-3 border-t border-[#1E3A8A]/50 flex flex-wrap items-center gap-2">
                <select
                  value={selectedCsvTable}
                  onChange={(e) => setSelectedCsvTable(e.target.value)}
                  aria-label="اختيار جدول النظام للتصدير بصيغة CSV"
                  className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="ALL">جميع جداول النظام (ملفات منفصلة)</option>
                  {PROTECTED_SYSTEM_TABLES.map((tbl) => (
                    <option key={tbl.table} value={tbl.table}>
                      {tbl.labelAr}
                    </option>
                  ))}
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
          </div>
        )}
      </div>
    </div>
  );
};

export default SystemBackupPanel;
