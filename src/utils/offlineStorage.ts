import localforage from "localforage";
import { InventoryItem, Invoice } from "../types/erp";
import {
  createInvoice,
  generateUuid,
  isValidUuid,
  postInvoiceAccountingJournals,
} from "../services/invoiceService";
import {
  OFFLINE_SALES_UPDATED_EVENT,
  PENDING_OFFLINE_SALES_KEY,
  PendingOfflineSaleRecord,
} from "../services/offlinePosStorage";
import { syncInventoryStockQuantity } from "../services/inventoryDocumentService";

const offlineStore = localforage.createInstance({
  name: "medo_erp_pos_offline",
  storeName: "pos_cache_and_queue",
  description: "Offline POS product cache and pending sales queue",
});

function normalizeSlug(slug?: string | null): string {
  const clean = (slug || "").trim().toLowerCase();
  return clean || "medo-tech";
}

function resolveCurrentTenantSlug(): string {
  if (typeof window === "undefined") return "medo-tech";
  try {
    return normalizeSlug(
      localStorage.getItem("medo_active_tenant_slug") ||
        localStorage.getItem("active_tenant") ||
        "medo-tech"
    );
  } catch {
    return "medo-tech";
  }
}

function emitOfflineQueueChanged(tenantSlug: string, count: number): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(
      new CustomEvent(OFFLINE_SALES_UPDATED_EVENT, {
        detail: { tenantSlug, count },
      })
    );
  } catch {
    // ignore CustomEvent dispatch errors
  }
}

export function isServiceWorkerSupported(): boolean {
  try {
    return typeof navigator !== "undefined" && "serviceWorker" in navigator;
  } catch {
    return false;
  }
}

export async function saveProducts(
  products: InventoryItem[] = [],
  tenantSlug?: string
): Promise<void> {
  const slug = normalizeSlug(tenantSlug || resolveCurrentTenantSlug());
  try {
    const safeProducts = Array.isArray(products) ? products : [];
    await offlineStore.setItem(`pos_products_${slug}`, safeProducts);
  } catch (err) {
    console.warn("[offlineStorage] saveProducts error:", err);
  }
}

export async function getProducts(tenantSlug?: string): Promise<InventoryItem[]> {
  const slug = normalizeSlug(tenantSlug || resolveCurrentTenantSlug());
  try {
    const stored = await offlineStore.getItem<InventoryItem[]>(`pos_products_${slug}`);
    return Array.isArray(stored) ? stored : [];
  } catch (err) {
    console.warn("[offlineStorage] getProducts error:", err);
    return [];
  }
}

export async function getPendingSales(
  tenantSlug?: string
): Promise<PendingOfflineSaleRecord[]> {
  try {
    const raw = await offlineStore.getItem<PendingOfflineSaleRecord[]>(
      PENDING_OFFLINE_SALES_KEY
    );
    const all = Array.isArray(raw) ? raw : [];
    if (!tenantSlug) return all;
    const slug = normalizeSlug(tenantSlug);
    return all.filter((entry) => normalizeSlug(entry?.tenant_slug) === slug);
  } catch (err) {
    console.warn("[offlineStorage] getPendingSales error:", err);
    return [];
  }
}

export async function savePendingSale(
  sale: Omit<PendingOfflineSaleRecord, "id" | "createdAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<PendingOfflineSaleRecord[]> {
  const slug = normalizeSlug(sale.tenant_slug || resolveCurrentTenantSlug());
  try {
    const all = await getPendingSales();
    const record: PendingOfflineSaleRecord = {
      id: sale.id || sale.invoice?.id || generateUuid(),
      tenant_slug: slug,
      invoice: {
        ...sale.invoice,
        notes: sale.invoice?.notes?.includes("[محفوظة أوفلاين للمزامنة]")
          ? sale.invoice.notes
          : sale.invoice?.notes
          ? `${sale.invoice.notes} [محفوظة أوفلاين للمزامنة]`
          : "[محفوظة أوفلاين للمزامنة]",
      },
      invoiceData: {
        ...(sale.invoiceData || {}),
        tenant_slug: slug,
      },
      itemsData: Array.isArray(sale.itemsData) ? sale.itemsData : [],
      createdAt: sale.createdAt || new Date().toISOString(),
    };

    const deduped = all.filter((item) => item.id !== record.id);
    const next = [record, ...deduped];
    await offlineStore.setItem(PENDING_OFFLINE_SALES_KEY, next);
    const tenantCount = next.filter(
      (item) => normalizeSlug(item.tenant_slug) === slug
    ).length;
    emitOfflineQueueChanged(slug, tenantCount);
    return next;
  } catch (err) {
    console.warn("[offlineStorage] savePendingSale error:", err);
    return [];
  }
}

export async function clearPendingSale(
  saleId: string,
  tenantSlug?: string
): Promise<void> {
  if (!saleId) return;
  const slug = normalizeSlug(tenantSlug || resolveCurrentTenantSlug());
  try {
    const all = await getPendingSales();
    const next = all.filter((item) => item.id !== saleId);
    await offlineStore.setItem(PENDING_OFFLINE_SALES_KEY, next);
    const tenantCount = next.filter(
      (item) => normalizeSlug(item.tenant_slug) === slug
    ).length;
    emitOfflineQueueChanged(slug, tenantCount);
  } catch (err) {
    console.warn("[offlineStorage] clearPendingSale error:", err);
  }
}

export async function syncPendingSalesWithSupabase(tenantSlug: string): Promise<{
  syncedCount: number;
  remainingCount: number;
  syncedInvoices: Invoice[];
  errors: string[];
}> {
  const slug = normalizeSlug(tenantSlug || resolveCurrentTenantSlug());
  try {
    const pending = await getPendingSales(slug);
    if (pending.length === 0) {
      return {
        syncedCount: 0,
        remainingCount: 0,
        syncedInvoices: [],
        errors: [],
      };
    }

    const ordered = [...pending].sort((a, b) =>
      (a.createdAt || "").localeCompare(b.createdAt || "")
    );

    const syncedInvoices: Invoice[] = [];
    const errors: string[] = [];

    for (const record of ordered) {
      try {
        const payload = {
          ...(record.invoiceData || {}),
          tenant_slug: slug,
        };
        const res = await createInvoice(payload, record.itemsData || []);
        if (res.error) {
          errors.push(
            String(
              res.error?.message ||
                res.error ||
                `تعذر مزامنة الفاتورة ${record.invoice?.invoiceNumber || record.id}`
            )
          );
        } else {
          if (!res.data?.alreadyExists && !res.data?.atomicHandled) {
            const isReturn = record.invoice?.type === "SALES_RETURN";
            const stockLines = (record.invoice?.items || [])
              .map((it) => ({
                itemId: it.inventoryItemId,
                itemNameAr: it.description,
                quantity: Math.abs(Number(it.baseUnitQuantity || it.quantity) || 0),
              }))
              .filter((it) => it.quantity > 0);
            if (stockLines.length > 0) {
              await syncInventoryStockQuantity({
                tenantSlug: slug,
                branchId: record.invoice?.branchId || record.invoiceData?.branch_id,
                mode: isReturn ? "INCREASE" : "DECREASE",
                items: stockLines,
              });
            }

            if (res.data?.invoice?.id) {
              await postInvoiceAccountingJournals({
                tenantSlug: slug,
                invoice: {
                  id: res.data.invoice.id,
                  invoice_number:
                    res.data.invoice.invoice_number ||
                    record.invoice?.invoiceNumber,
                  date: res.data.invoice.date || record.invoice?.date,
                  total_amount: Number(
                    res.data.invoice.total_amount ??
                      record.invoiceData?.total_amount ??
                      record.invoice?.totalAmount ??
                      0
                  ),
                  payment_method:
                    res.data.invoice.payment_method ||
                    record.invoiceData?.payment_method ||
                    record.invoice?.paymentMethod,
                  currency: record.invoice?.currency || "YER_SANAA",
                  branch_id:
                    res.data.invoice.branch_id ||
                    record.invoice?.branchId ||
                    record.invoiceData?.branch_id,
                },
                items: (record.invoice?.items || []).map((it) => {
                  const rawPid = it.inventoryItemId || (it as any).product_id || null;
                  return {
                    product_id: isValidUuid(rawPid) ? rawPid.trim() : null,
                    description: it.description || "بند مبيعات",
                    quantity: Math.abs(Number(it.baseUnitQuantity || it.quantity) || 0),
                    cost_price: Number((it as any).costPrice ?? 0) || 0,
                  };
                }),
                isReturn,
              });
            }
          }
          await clearPendingSale(record.id, slug);
          syncedInvoices.push({
            ...record.invoice,
            notes: (record.invoice.notes || "")
              .replace(/\s*\[محفوظة أوفلاين للمزامنة\]/g, "")
              .trim(),
          });
        }
      } catch (err: any) {
        errors.push(
          err?.message ||
            `خطأ أثناء مزامنة الفاتورة ${record.invoice?.invoiceNumber || record.id}`
        );
      }
    }

    const remaining = await getPendingSales(slug);
    return {
      syncedCount: syncedInvoices.length,
      remainingCount: remaining.length,
      syncedInvoices,
      errors,
    };
  } catch (err: any) {
    console.warn("[offlineStorage] syncPendingSalesWithSupabase error:", err);
    return {
      syncedCount: 0,
      remainingCount: 0,
      syncedInvoices: [],
      errors: [err?.message || "تعذر إتمام المزامنة المحلية"],
    };
  }
}
