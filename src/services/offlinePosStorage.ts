import localforage from "localforage";
import { Customer, InventoryItem, Invoice } from "../types/erp";
import { createInvoice, generateUuid } from "./invoiceService";

export const PENDING_OFFLINE_SALES_KEY = "pending_offline_sales";
export const OFFLINE_SALES_UPDATED_EVENT = "medo:offline_sales_updated";

const posOfflineStore = localforage.createInstance({
  name: "medo_erp_pos_offline",
  storeName: "pos_cache_and_queue",
  description: "Offline POS catalog cache and queued sales invoices",
});

export interface PendingOfflineSaleRecord {
  id: string;
  tenant_slug: string;
  invoice: Invoice;
  invoiceData: Record<string, any>;
  itemsData: Array<{
    product_id?: string | null;
    description: string;
    quantity: number;
    unit_price: number;
    total: number;
  }>;
  createdAt: string;
}

function normalizeSlug(slug?: string | null): string {
  const clean = (slug || "").trim().toLowerCase();
  return clean || "medo-tech";
}

function emitOfflineSalesUpdated(tenantSlug: string, count: number): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(OFFLINE_SALES_UPDATED_EVENT, {
      detail: { tenantSlug, count },
    })
  );
}

export async function cachePosCatalog(
  tenantSlug: string,
  products: InventoryItem[],
  customers: Customer[]
): Promise<void> {
  const slug = normalizeSlug(tenantSlug);
  try {
    await Promise.all([
      posOfflineStore.setItem(`pos_products_${slug}`, products || []),
      posOfflineStore.setItem(`pos_customers_${slug}`, customers || []),
    ]);
  } catch (err) {
    console.warn("[OfflinePOS] Failed to cache products/customers:", err);
  }
}

export async function loadCachedPosCatalog(tenantSlug: string): Promise<{
  products: InventoryItem[];
  customers: Customer[];
}> {
  const slug = normalizeSlug(tenantSlug);
  try {
    const [products, customers] = await Promise.all([
      posOfflineStore.getItem<InventoryItem[]>(`pos_products_${slug}`),
      posOfflineStore.getItem<Customer[]>(`pos_customers_${slug}`),
    ]);
    return {
      products: Array.isArray(products) ? products : [],
      customers: Array.isArray(customers) ? customers : [],
    };
  } catch (err) {
    console.warn("[OfflinePOS] Failed to load cached catalog:", err);
    return { products: [], customers: [] };
  }
}

export async function getAllPendingOfflineSales(): Promise<PendingOfflineSaleRecord[]> {
  try {
    const raw = await posOfflineStore.getItem<PendingOfflineSaleRecord[]>(
      PENDING_OFFLINE_SALES_KEY
    );
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export async function getPendingOfflineSales(
  tenantSlug?: string
): Promise<PendingOfflineSaleRecord[]> {
  const all = await getAllPendingOfflineSales();
  if (!tenantSlug) return all;
  const slug = normalizeSlug(tenantSlug);
  return all.filter((entry) => normalizeSlug(entry.tenant_slug) === slug);
}

export async function getPendingOfflineSalesCount(
  tenantSlug?: string
): Promise<number> {
  const list = await getPendingOfflineSales(tenantSlug);
  return list.length;
}

export async function enqueueOfflineSale(
  entry: Omit<PendingOfflineSaleRecord, "id" | "createdAt">
): Promise<PendingOfflineSaleRecord[]> {
  const slug = normalizeSlug(entry.tenant_slug);
  const existing = await getAllPendingOfflineSales();
  const newEntry: PendingOfflineSaleRecord = {
    id: entry.invoice?.id || generateUuid(),
    tenant_slug: slug,
    invoice: {
      ...entry.invoice,
      notes: entry.invoice.notes
        ? `${entry.invoice.notes} [محفوظة أوفلاين للمزامنة]`
        : "[محفوظة أوفلاين للمزامنة]",
    },
    invoiceData: {
      ...entry.invoiceData,
      tenant_slug: slug,
    },
    itemsData: Array.isArray(entry.itemsData) ? entry.itemsData : [],
    createdAt: new Date().toISOString(),
  };

  const deduped = existing.filter((item) => item.id !== newEntry.id);
  const next = [newEntry, ...deduped];
  await posOfflineStore.setItem(PENDING_OFFLINE_SALES_KEY, next);
  const tenantCount = next.filter((item) => normalizeSlug(item.tenant_slug) === slug).length;
  emitOfflineSalesUpdated(slug, tenantCount);
  return next;
}

export async function syncPendingOfflineSales(tenantSlug: string): Promise<{
  syncedCount: number;
  remainingCount: number;
  syncedInvoices: Invoice[];
  errors: string[];
}> {
  const slug = normalizeSlug(tenantSlug);
  const allQueued = await getAllPendingOfflineSales();
  const targetItems = allQueued.filter(
    (item) => normalizeSlug(item.tenant_slug) === slug
  );

  if (targetItems.length === 0) {
    return {
      syncedCount: 0,
      remainingCount: 0,
      syncedInvoices: [],
      errors: [],
    };
  }

  const syncedIds = new Set<string>();
  const syncedInvoices: Invoice[] = [];
  const errors: string[] = [];

  // مزامنة تصاعدية حسب وقت الإنشاء
  const ordered = [...targetItems].sort((a, b) =>
    (a.createdAt || "").localeCompare(b.createdAt || "")
  );

  for (const record of ordered) {
    try {
      const payload = {
        ...record.invoiceData,
        tenant_slug: slug,
      };
      const res = await createInvoice(payload, record.itemsData || []);
      if (res.error) {
        errors.push(
          String(res.error?.message || res.error || `تعذر مزامنة الفاتورة ${record.invoice?.invoiceNumber || record.id}`)
        );
      } else {
        syncedIds.add(record.id);
        syncedInvoices.push({
          ...record.invoice,
          notes: (record.invoice.notes || "").replace(/\s*\[محفوظة أوفلاين للمزامنة\]/g, "").trim(),
        });
      }
    } catch (err: any) {
      errors.push(err?.message || `خطأ شبكة أثناء مزامنة ${record.invoice?.invoiceNumber || record.id}`);
    }
  }

  const remainingAll = allQueued.filter((item) => !syncedIds.has(item.id));
  await posOfflineStore.setItem(PENDING_OFFLINE_SALES_KEY, remainingAll);

  const remainingForTenant = remainingAll.filter(
    (item) => normalizeSlug(item.tenant_slug) === slug
  ).length;
  emitOfflineSalesUpdated(slug, remainingForTenant);

  return {
    syncedCount: syncedIds.size,
    remainingCount: remainingForTenant,
    syncedInvoices,
    errors,
  };
}
