import { openDB, type IDBPDatabase } from "idb";
import { supabase } from "../lib/supabaseClient";

export type PharmacySyncTable =
  | "pharmacy_medicines"
  | "pharmacy_customers"
  | "pharmacy_suppliers"
  | "pharmacy_vouchers"
  | "pharmacy_sales"
  | "pharmacy_sale_items"
  | "pharmacy_settings";

export interface PharmacyQueuedMutation {
  id: string;
  tenant_slug: string;
  table: PharmacySyncTable;
  operation: "INSERT" | "UPDATE" | "DELETE" | "UPSERT" | "COMPLETE_SALE";
  payload: Record<string, any>;
  matchId?: string;
  onConflict?: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface PharmacyOfflineSnapshot {
  tenant_slug: string;
  updatedAt: string;
  medicines: any[];
  sales: any[];
  customers: any[];
  suppliers: any[];
  vouchers: any[];
  settings: any | null;
  auditLogs: any[];
}

const DB_NAME = "medo_pharmacy_offline_v1";
const DB_VERSION = 1;
const STORE_SNAPSHOTS = "snapshots";
const STORE_MUTATIONS = "mutations";
const FALLBACK_QUEUE_KEY = "medo_pharmacy_fallback_queue_v1";
const FALLBACK_SNAP_PREFIX = "medo_pharmacy_fallback_snap_v1_";

type Listener = (status: { online: boolean; pendingCount: number; syncing: boolean; lastSyncedAt: string | null }) => void;

class PharmacyOfflineSyncEngine {
  private dbPromise: Promise<IDBPDatabase> | null = null;
  private listeners = new Set<Listener>();
  private syncing = false;
  private pendingCount = 0;
  private lastSyncedAt: string | null = null;
  private initialized = false;

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        this.notify();
        void this.flushAllPending();
      });
      window.addEventListener("offline", () => {
        this.notify();
      });
    }
  }

  private async getDb(): Promise<IDBPDatabase | null> {
    if (typeof window === "undefined" || !("indexedDB" in window)) return null;
    try {
      if (!this.dbPromise) {
        this.dbPromise = openDB(DB_NAME, DB_VERSION, {
          upgrade(db) {
            if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
              db.createObjectStore(STORE_SNAPSHOTS, { keyPath: "tenant_slug" });
            }
            if (!db.objectStoreNames.contains(STORE_MUTATIONS)) {
              const store = db.createObjectStore(STORE_MUTATIONS, { keyPath: "id" });
              store.createIndex("tenant_slug", "tenant_slug", { unique: false });
            }
          },
        });
      }
      return await this.dbPromise;
    } catch {
      return null;
    }
  }

  public isOnline(): boolean {
    if (typeof navigator === "undefined") return true;
    return navigator.onLine !== false;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    if (!this.initialized) {
      this.initialized = true;
      void this.refreshPendingCount();
    } else {
      listener({
        online: this.isOnline(),
        pendingCount: this.pendingCount,
        syncing: this.syncing,
        lastSyncedAt: this.lastSyncedAt,
      });
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const state = {
      online: this.isOnline(),
      pendingCount: this.pendingCount,
      syncing: this.syncing,
      lastSyncedAt: this.lastSyncedAt,
    };
    this.listeners.forEach((fn) => {
      try {
        fn(state);
      } catch {
        // Ignore listener errors
      }
    });
  }

  private readFallbackQueue(): PharmacyQueuedMutation[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(FALLBACK_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeFallbackQueue(list: PharmacyQueuedMutation[]) {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(FALLBACK_QUEUE_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota errors
    }
  }

  public async cacheSnapshot(snapshot: PharmacyOfflineSnapshot): Promise<void> {
    const db = await this.getDb();
    if (db) {
      try {
        await db.put(STORE_SNAPSHOTS, snapshot);
        return;
      } catch {
        // Fall through to localStorage
      }
    }
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(`${FALLBACK_SNAP_PREFIX}${snapshot.tenant_slug}`, JSON.stringify(snapshot));
      } catch {
        // Ignore quota errors
      }
    }
  }

  public async loadSnapshot(tenantSlug: string): Promise<PharmacyOfflineSnapshot | null> {
    const db = await this.getDb();
    if (db) {
      try {
        const row = await db.get(STORE_SNAPSHOTS, tenantSlug);
        if (row) return row as PharmacyOfflineSnapshot;
      } catch {
        // Fall through
      }
    }
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(`${FALLBACK_SNAP_PREFIX}${tenantSlug}`);
        return raw ? (JSON.parse(raw) as PharmacyOfflineSnapshot) : null;
      } catch {
        return null;
      }
    }
    return null;
  }

  public async getPendingMutations(tenantSlug?: string): Promise<PharmacyQueuedMutation[]> {
    const db = await this.getDb();
    let all: PharmacyQueuedMutation[] = [];
    if (db) {
      try {
        all = (await db.getAll(STORE_MUTATIONS)) as PharmacyQueuedMutation[];
      } catch {
        all = this.readFallbackQueue();
      }
    } else {
      all = this.readFallbackQueue();
    }
    const filtered = tenantSlug ? all.filter((m) => m.tenant_slug === tenantSlug) : all;
    return filtered.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  public async refreshPendingCount(tenantSlug?: string): Promise<number> {
    const pending = await this.getPendingMutations(tenantSlug);
    this.pendingCount = pending.length;
    this.notify();
    return this.pendingCount;
  }

  public async enqueueMutation(
    mutation: Omit<PharmacyQueuedMutation, "id" | "createdAt" | "attempts">
  ): Promise<PharmacyQueuedMutation> {
    const entry: PharmacyQueuedMutation = {
      ...mutation,
      tenant_slug: mutation.tenant_slug,
      payload:
        mutation.table === "pharmacy_sale_items"
          ? mutation.payload
          : { ...mutation.payload, tenant_slug: mutation.tenant_slug },
      id: `pm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
      attempts: 0,
    };

    const db = await this.getDb();
    if (db) {
      try {
        await db.put(STORE_MUTATIONS, entry);
      } catch {
        const cur = this.readFallbackQueue();
        cur.push(entry);
        this.writeFallbackQueue(cur);
      }
    } else {
      const cur = this.readFallbackQueue();
      cur.push(entry);
      this.writeFallbackQueue(cur);
    }

    await this.refreshPendingCount();
    return entry;
  }

  private async removeMutation(id: string): Promise<void> {
    const db = await this.getDb();
    if (db) {
      try {
        await db.delete(STORE_MUTATIONS, id);
      } catch {
        // Ignore
      }
    }
    const cur = this.readFallbackQueue();
    if (cur.some((m) => m.id === id)) {
      this.writeFallbackQueue(cur.filter((m) => m.id !== id));
    }
  }

  private async executeMutationOnSupabase(item: PharmacyQueuedMutation): Promise<void> {
    if (!item.table || typeof item.table !== "string" || !item.table.trim()) {
      throw new Error("اسم الجدول غير صالح");
    }
    const slug = item.tenant_slug;
    const payload =
      item.table === "pharmacy_sale_items"
        ? item.payload
        : { ...item.payload, tenant_slug: slug };

    if (item.operation === "INSERT") {
      const { error } = await supabase.from(item.table).insert([payload]);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.operation === "UPSERT") {
      const { error } = await supabase
        .from(item.table)
        .upsert(payload, item.onConflict ? { onConflict: item.onConflict } : undefined);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.operation === "UPDATE") {
      if (!item.matchId) throw new Error("Missing matchId for UPDATE");
      const { error } = await supabase
        .from(item.table)
        .update(payload)
        .eq("id", item.matchId)
        .eq("tenant_slug", slug);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.operation === "DELETE") {
      if (!item.matchId) throw new Error("Missing matchId for DELETE");
      const { error } = await supabase
        .from(item.table)
        .delete()
        .eq("id", item.matchId)
        .eq("tenant_slug", slug);
      if (error) throw new Error(error.message);
      return;
    }

    if (item.operation === "COMPLETE_SALE") {
      const { saleHeader, items, stockUpdates, customerBalanceUpdate } = item.payload as {
        saleHeader: Record<string, any>;
        items: Array<{ medicine_id: string; quantity: number; unit_price: number; total_price: number }>;
        stockUpdates: Array<{ id: string; quantity: number }>;
        customerBalanceUpdate?: { id: string; balance: number } | null;
      };
      const { data: saleRow, error: saleErr } = await supabase
        .from("pharmacy_sales")
        .insert([{ ...saleHeader, tenant_slug: slug }])
        .select()
        .single();
      if (saleErr || !saleRow) throw new Error(saleErr?.message || "Sync sale header failed");

      if (Array.isArray(items) && items.length > 0) {
        const itemsPayload = items.map((line) => ({
          sale_id: saleRow.id,
          medicine_id: line.medicine_id,
          quantity: line.quantity,
          unit_price: line.unit_price,
          total_price: line.total_price,
        }));
        const { error: itemsErr } = await supabase.from("pharmacy_sale_items").insert(itemsPayload);
        if (itemsErr) throw new Error(itemsErr.message);
      }

      for (const st of stockUpdates || []) {
        const { error: stErr } = await supabase
          .from("pharmacy_medicines")
          .update({ quantity: Math.max(0, Number(st.quantity) || 0) })
          .eq("id", st.id)
          .eq("tenant_slug", slug);
        if (stErr) throw new Error(stErr.message);
      }

      if (customerBalanceUpdate) {
        await supabase
          .from("pharmacy_customers")
          .update({ balance: customerBalanceUpdate.balance })
          .eq("id", customerBalanceUpdate.id)
          .eq("tenant_slug", slug);
      }
    }
  }

  public async flushAllPending(tenantSlug?: string): Promise<{ processed: number; failed: number }> {
    if (this.syncing || !this.isOnline()) {
      return { processed: 0, failed: 0 };
    }

    this.syncing = true;
    this.notify();
    let processed = 0;
    let failed = 0;

    try {
      const pending = await this.getPendingMutations(tenantSlug);
      for (const item of pending) {
        try {
          await this.executeMutationOnSupabase(item);
          await this.removeMutation(item.id);
          processed += 1;
        } catch (err: any) {
          failed += 1;
          const db = await this.getDb();
          const updated: PharmacyQueuedMutation = {
            ...item,
            attempts: item.attempts + 1,
            lastError: err?.message || "Sync failed",
          };
          if (db) {
            try {
              await db.put(STORE_MUTATIONS, updated);
            } catch {
              // Ignore
            }
          }
        }
      }
      if (processed > 0) {
        this.lastSyncedAt = new Date().toISOString();
      }
    } finally {
      this.syncing = false;
      await this.refreshPendingCount(tenantSlug);
    }

    return { processed, failed };
  }
}

export const pharmacyOfflineSync = new PharmacyOfflineSyncEngine();
