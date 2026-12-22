// public/service-worker.js
// MeDo ERP AR Recovery Offline-First Service Worker
// Intercepts post_ar_recovery_settlement RPC calls when offline and queues them in IndexedDB:
// DB: medo_ar_sw_outbox_db | Store: recovery_outbox

const DB_NAME = "medo_ar_sw_outbox_db";
const DB_VERSION = 1;
const STORE_NAME = "recovery_outbox";
const TARGET_RPC_SEGMENT = "/rest/v1/rpc/post_ar_recovery_settlement";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function openOutboxDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("by_tenant", "tenant_slug", { unique: false });
        store.createIndex("by_status", "status", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function addOutboxItem(item) {
  const db = await openOutboxDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

async function getOutboxItemsByTenant(tenantSlug) {
  const db = await openOutboxDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      const all = Array.isArray(req.result) ? req.result : [];
      if (!tenantSlug) {
        resolve(all);
        return;
      }
      const clean = String(tenantSlug).trim().toLowerCase();
      resolve(
        all.filter((entry) => String(entry.tenant_slug || "").trim().toLowerCase() === clean)
      );
    };
    req.onerror = () => reject(req.error);
  });
}

async function deleteOutboxItem(id) {
  const db = await openOutboxDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function updateOutboxItem(item) {
  const db = await openOutboxDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

async function broadcastToClients(message) {
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage(message);
  }
}

async function enqueueSettlementRequest(request) {
  const clone = request.clone();
  let bodyJson = {};
  try {
    bodyJson = await clone.json();
  } catch {
    bodyJson = {};
  }

  const headers = {};
  request.headers.forEach((value, key) => {
    headers[key] = value;
  });

  const tenantSlug = String(bodyJson.p_tenant_slug || "medo-tech").trim().toLowerCase();
  const branchId = bodyJson.p_branch_id || null;
  const outboxId =
    bodyJson.p_idempotency_key ||
    (self.crypto && typeof self.crypto.randomUUID === "function"
      ? self.crypto.randomUUID()
      : `ar-outbox-${Date.now()}-${Math.random().toString(16).slice(2)}`);

  const record = {
    id: outboxId,
    tenant_slug: tenantSlug,
    branch_id: branchId,
    url: request.url,
    method: request.method,
    headers,
    payload: bodyJson,
    status: "PENDING",
    attempts: 0,
    last_error: null,
    created_at: new Date().toISOString(),
  };

  await addOutboxItem(record);
  const pending = await getOutboxItemsByTenant(tenantSlug);
  await broadcastToClients({
    type: "MEDO_AR_OUTBOX_UPDATED",
    tenant_slug: tenantSlug,
    pendingCount: pending.length,
    queuedItemId: outboxId,
  });

  return new Response(
    JSON.stringify({
      success: true,
      queuedOffline: true,
      outboxId,
      message: "تم حفظ التسوية محلياً في قائمة الانتظار وستتم مزامنتها تلقائياً عند عودة الشبكة.",
    }),
    {
      status: 202,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    }
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method === "POST" && request.url.includes(TARGET_RPC_SEGMENT)) {
    event.respondWith(
      fetch(request.clone()).catch(async () => enqueueSettlementRequest(request))
    );
  }
});

async function replayOutbox(tenantSlug) {
  const items = await getOutboxItemsByTenant(tenantSlug);
  let synced = 0;
  let failed = 0;
  const errors = [];

  await broadcastToClients({
    type: "MEDO_AR_SYNC_STATUS",
    tenant_slug: tenantSlug || null,
    status: "SYNCING",
    total: items.length,
    synced: 0,
    failed: 0,
  });

  for (const item of items) {
    try {
      const response = await fetch(item.url, {
        method: item.method || "POST",
        headers: item.headers || { "Content-Type": "application/json" },
        body: JSON.stringify(item.payload || {}),
      });

      if (response.ok) {
        await deleteOutboxItem(item.id);
        synced += 1;
      } else {
        const errText = await response.text().catch(() => `HTTP ${response.status}`);
        item.attempts = (item.attempts || 0) + 1;
        item.last_error = errText.slice(0, 300);
        item.status = "FAILED";
        await updateOutboxItem(item);
        failed += 1;
        errors.push(`${item.id}: ${item.last_error}`);
      }
    } catch (err) {
      item.attempts = (item.attempts || 0) + 1;
      item.last_error = err && err.message ? err.message : "تعذر الاتصال بالخادم";
      item.status = "PENDING";
      await updateOutboxItem(item);
      failed += 1;
      errors.push(`${item.id}: ${item.last_error}`);
    }
  }

  const remaining = await getOutboxItemsByTenant(tenantSlug);
  await broadcastToClients({
    type: "MEDO_AR_SYNC_STATUS",
    tenant_slug: tenantSlug || null,
    status: failed > 0 ? "PARTIAL_ERROR" : "DONE",
    synced,
    failed,
    pendingCount: remaining.length,
    errors,
  });
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "TRIGGER_MEDO_AR_SYNC") {
    event.waitUntil(replayOutbox(data.tenant_slug || null));
  }
});
