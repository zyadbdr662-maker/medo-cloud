import { supabase } from "../lib/supabaseClient";

export const MEDO_AR_OUTBOX_DB = "medo_ar_sw_outbox_db";
export const MEDO_AR_OUTBOX_STORE = "recovery_outbox";
export const MEDO_AR_OUTBOX_UPDATED_EVENT = "medo-ar-outbox-updated";

export interface ArOutboxRecord {
  id: string;
  tenant_slug: string;
  branch_id: string | null;
  payload: Record<string, any>;
  status: "PENDING" | "FAILED";
  attempts: number;
  last_error: string | null;
  created_at: string;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
}

function normalizeSlug(slug?: string | null): string {
  return String(slug || "").trim().toLowerCase() || "medo-tech";
}

function openOutboxDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB غير مدعوم في هذا المتصفح"));
      return;
    }
    const req = indexedDB.open(MEDO_AR_OUTBOX_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDO_AR_OUTBOX_STORE)) {
        const store = db.createObjectStore(MEDO_AR_OUTBOX_STORE, { keyPath: "id" });
        store.createIndex("by_tenant", "tenant_slug", { unique: false });
        store.createIndex("by_status", "status", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("تعذر فتح قاعدة البيانات المحلية IndexedDB"));
  });
}

export async function registerMedoArServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register("/service-worker.js", { scope: "/" });
  } catch (err) {
    console.warn("[MedoAR] تعذر تسجيل service-worker.js:", err);
    return null;
  }
}

export async function listArOutboxByTenant(activeSlug: string): Promise<ArOutboxRecord[]> {
  const slug = normalizeSlug(activeSlug);
  const db = await openOutboxDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(MEDO_AR_OUTBOX_STORE, "readonly");
    const req = tx.objectStore(MEDO_AR_OUTBOX_STORE).getAll();
    req.onsuccess = () => {
      const all = Array.isArray(req.result) ? req.result : [];
      resolve(all.filter((row) => normalizeSlug(row?.tenant_slug) === slug));
    };
    req.onerror = () => reject(req.error || new Error("فشل قراءة قائمة الانتظار المحلية"));
  });
}

export async function countArOutboxByTenant(activeSlug: string): Promise<number> {
  try {
    const rows = await listArOutboxByTenant(activeSlug);
    return rows.length;
  } catch {
    return 0;
  }
}

export async function enqueueArOutboxLocally(
  activeSlug: string,
  branchId: string | null,
  payload: Record<string, any>
): Promise<ArOutboxRecord> {
  const slug = normalizeSlug(activeSlug);
  const id =
    String(payload.p_idempotency_key || "").trim() ||
    (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `ar-outbox-${Date.now()}-${Math.random().toString(16).slice(2)}`);

  const record: ArOutboxRecord = {
    id,
    tenant_slug: slug,
    branch_id: branchId || null,
    payload: {
      ...payload,
      p_tenant_slug: slug,
      p_branch_id: branchId || null,
      p_idempotency_key: id,
    },
    status: "PENDING",
    attempts: 0,
    last_error: null,
    created_at: new Date().toISOString(),
  };

  const db = await openOutboxDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(MEDO_AR_OUTBOX_STORE, "readwrite");
    tx.objectStore(MEDO_AR_OUTBOX_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("فشل حفظ العملية في IndexedDB"));
  });

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(MEDO_AR_OUTBOX_UPDATED_EVENT, { detail: { tenant_slug: slug } })
    );
  }
  return record;
}

export async function deleteArOutboxRecord(id: string): Promise<void> {
  const db = await openOutboxDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(MEDO_AR_OUTBOX_STORE, "readwrite");
    tx.objectStore(MEDO_AR_OUTBOX_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("فشل حذف العملية المتزامنة"));
  });
}

export async function triggerMedoArSync(activeSlug: string): Promise<{
  dispatchedToSw: boolean;
  synced: number;
  failed: number;
  pendingCount: number;
  errors: string[];
}> {
  const slug = normalizeSlug(activeSlug);

  if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const worker = reg?.active || navigator.serviceWorker.controller;
      if (worker) {
        worker.postMessage({ type: "TRIGGER_MEDO_AR_SYNC", tenant_slug: slug });
        const pendingCount = await countArOutboxByTenant(slug);
        return { dispatchedToSw: true, synced: 0, failed: 0, pendingCount, errors: [] };
      }
    } catch (err) {
      console.warn("[MedoAR] تعذر إرسال postMessage لـ Service Worker، سيتم التشغيل المباشر:", err);
    }
  }

  const pending = await listArOutboxByTenant(slug);
  let synced = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const item of pending) {
    try {
      const { error } = await supabase.rpc("post_ar_recovery_settlement", item.payload);
      if (error) {
        failed += 1;
        errors.push(`${item.id}: ${error.message}`);
        const db = await openOutboxDatabase();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(MEDO_AR_OUTBOX_STORE, "readwrite");
          tx.objectStore(MEDO_AR_OUTBOX_STORE).put({
            ...item,
            status: "FAILED",
            attempts: (item.attempts || 0) + 1,
            last_error: error.message,
          });
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } else {
        await deleteArOutboxRecord(item.id);
        synced += 1;
      }
    } catch (err: any) {
      failed += 1;
      errors.push(`${item.id}: ${err?.message || "خطأ غير متوقع"}`);
    }
  }

  const remaining = await countArOutboxByTenant(slug);
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(MEDO_AR_OUTBOX_UPDATED_EVENT, { detail: { tenant_slug: slug } })
    );
  }
  return { dispatchedToSw: false, synced, failed, pendingCount: remaining, errors };
}
