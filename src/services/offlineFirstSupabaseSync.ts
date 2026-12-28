import { supabase } from "../lib/supabaseClient";
import {
  enqueueMutation,
  getMutationQueue,
  removeMutation,
  setLocalCache,
  getLocalCache,
} from "./offlineDb";
import { TenantIsolationService } from "./tenantIsolationService";

export interface OfflineSyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
}

const FALLBACK_QUEUE_KEY = "medo_erp_idb_fallback_queue_v1";

interface FallbackMutation {
  id: string;
  tenant_slug: string;
  table_name: string;
  operation: "INSERT" | "UPDATE" | "DELETE";
  payload: any;
  timestamp: number;
}

function getFallbackQueue(): FallbackMutation[] {
  try {
    const raw = localStorage.getItem(FALLBACK_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setFallbackQueue(items: FallbackMutation[]) {
  try {
    localStorage.setItem(FALLBACK_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors cleanly
  }
}

class OfflineFirstSupabaseSync {
  private isSyncing = false;
  private pendingCount = 0;
  private lastSyncedAt: string | null = null;
  private lastError: string | null = null;
  private listeners: Array<(status: OfflineSyncStatus) => void> = [];

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        this.notify();
        void this.forceFlushQueue();
      });
      window.addEventListener("offline", () => {
        this.notify();
      });
      window.addEventListener("sync-needed", () => {
        void this.forceFlushQueue();
      });
      void this.refreshPendingCount();
    }
  }

  public getStatus(): OfflineSyncStatus {
    return {
      isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
      isSyncing: this.isSyncing,
      pendingCount: this.pendingCount,
      lastSyncedAt: this.lastSyncedAt,
      lastError: this.lastError,
    };
  }

  public subscribe(cb: (status: OfflineSyncStatus) => void): () => void {
    this.listeners.push(cb);
    cb(this.getStatus());
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  private notify() {
    const snapshot = this.getStatus();
    this.listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch {
        // Ignore subscriber error
      }
    });
  }

  public async refreshPendingCount(): Promise<number> {
    let count = getFallbackQueue().length;
    try {
      const idbQueue = await getMutationQueue();
      count += idbQueue.length;
    } catch {
      // Fallback only
    }
    this.pendingCount = count;
    this.notify();
    return count;
  }

  private resolveTenantSlug(overrideSlug?: string): string {
    return (
      overrideSlug ||
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.resolveActiveTenant() ||
      "medo-tech"
    );
  }

  /**
   * Cache tenant dataset locally in IndexedDB with localStorage fallback
   */
  public async cacheDataset(cacheKey: string, data: any, tenantSlug?: string): Promise<void> {
    const slug = this.resolveTenantSlug(tenantSlug);
    const scopedKey = `${slug}::${cacheKey}`;
    try {
      await setLocalCache(scopedKey, data);
    } catch {
      try {
        localStorage.setItem(`medo_cache_${scopedKey}`, JSON.stringify(data));
      } catch {
        // Safe ignore
      }
    }
  }

  public async readCachedDataset<T = any>(cacheKey: string, tenantSlug?: string): Promise<T | null> {
    const slug = this.resolveTenantSlug(tenantSlug);
    const scopedKey = `${slug}::${cacheKey}`;
    try {
      const val = await getLocalCache(scopedKey);
      if (val !== null && val !== undefined) return val as T;
    } catch {
      // Try localStorage fallback
    }
    try {
      const raw = localStorage.getItem(`medo_cache_${scopedKey}`);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  /**
   * Offline-first mutation: tries Supabase immediately if online, queues in IndexedDB on offline/failure.
   * Never throws (Zero-Crash Guarantee).
   */
  public async enqueueAndSyncRecord(
    tableName: string,
    operation: "INSERT" | "UPDATE" | "DELETE",
    rawPayload: Record<string, any>,
    tenantSlug?: string
  ): Promise<{ synced: boolean; queued: boolean; error?: string }> {
    if (!tableName || typeof tableName !== "string" || !tableName.trim()) {
      return { synced: false, queued: false, error: "اسم الجدول غير صالح" };
    }
    const slug = this.resolveTenantSlug(tenantSlug);
    const payload = { ...rawPayload, tenant_slug: rawPayload.tenant_slug || slug };

    // Always try immediate sync when browser reports online
    let onlineErrorMessage: string | undefined;
    if (typeof navigator === "undefined" || navigator.onLine) {
      try {
        await this.executeSupabaseMutation(tableName, operation, payload, slug);
        this.lastSyncedAt = new Date().toISOString();
        this.lastError = null;
        this.notify();
        return { synced: true, queued: false };
      } catch (err: any) {
        onlineErrorMessage = err?.message || err?.details || "فشل الحفظ في قاعدة البيانات السحابية";
        this.lastError = onlineErrorMessage;
        console.error(`[OfflineFirstSync] خطأ الحفظ في ${tableName}:`, err);
      }
    }

    // Store in IndexedDB mutation queue (or localStorage fallback)
    try {
      await enqueueMutation(slug, tableName, operation, payload);
    } catch {
      const fallback = getFallbackQueue();
      fallback.push({
        id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        tenant_slug: slug,
        table_name: tableName,
        operation,
        payload,
        timestamp: Date.now(),
      });
      setFallbackQueue(fallback);
    }

    await this.refreshPendingCount();
    return { synced: false, queued: true, ...(onlineErrorMessage ? { error: onlineErrorMessage } : {}) };
  }

  private async executeSupabaseMutation(
    tableName: string,
    operation: "INSERT" | "UPDATE" | "DELETE",
    payload: Record<string, any>,
    tenantSlug: string
  ) {
    if (!tableName || typeof tableName !== "string" || !tableName.trim()) {
      throw new Error("اسم الجدول غير صالح");
    }
    const scopedPayload: Record<string, any> = {
      ...payload,
      tenant_slug: payload.tenant_slug || tenantSlug,
    };

    if (operation === "INSERT") {
      const { error } = await supabase.from(tableName).upsert([scopedPayload]);
      if (error) throw error;
    } else if (operation === "UPDATE") {
      const { id, ...rest } = scopedPayload;
      if (!id) throw new Error("Missing id for UPDATE");
      const { error } = await supabase
        .from(tableName)
        .update(rest)
        .eq("id", id)
        .eq("tenant_slug", tenantSlug);
      if (error) throw error;
    } else if (operation === "DELETE") {
      if (!scopedPayload.id) throw new Error("Missing id for DELETE");
      const { error } = await supabase
        .from(tableName)
        .delete()
        .eq("id", scopedPayload.id)
        .eq("tenant_slug", tenantSlug);
      if (error) throw error;
    }
  }

  public async forceFlushQueue(): Promise<{ processed: number; failed: number }> {
    if (this.isSyncing) return { processed: 0, failed: 0 };
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return { processed: 0, failed: 0 };
    }

    this.isSyncing = true;
    this.notify();

    let processed = 0;
    let failed = 0;

    try {
      // 1. Process IndexedDB queue
      try {
        const idbItems = await getMutationQueue();
        for (const item of idbItems) {
          try {
            await this.executeSupabaseMutation(
              item.table_name,
              item.operation,
              item.payload,
              item.tenant_slug
            );
            await removeMutation(item.id);
            processed++;
          } catch (err: any) {
            failed++;
            this.lastError = err?.message || "تعذر مزامنة بعض السجلات";
          }
        }
      } catch {
        // IDB unavailable
      }

      // 2. Process localStorage fallback queue
      const fbItems = getFallbackQueue();
      if (fbItems.length > 0) {
        const remaining: FallbackMutation[] = [];
        for (const item of fbItems) {
          try {
            await this.executeSupabaseMutation(
              item.table_name,
              item.operation,
              item.payload,
              item.tenant_slug
            );
            processed++;
          } catch (err: any) {
            failed++;
            remaining.push(item);
            this.lastError = err?.message || "تعذر مزامنة السجل";
          }
        }
        setFallbackQueue(remaining);
      }

      if (processed > 0) {
        this.lastSyncedAt = new Date().toISOString();
        if (failed === 0) this.lastError = null;
      }
    } finally {
      this.isSyncing = false;
      await this.refreshPendingCount();
    }

    return { processed, failed };
  }
}

export const offlineFirstSync = new OfflineFirstSupabaseSync();
export default offlineFirstSync;
