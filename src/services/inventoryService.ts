import { supabase } from "../lib/supabaseClient";

function normalizeTenantSlug(raw?: string | null): string {
  const clean = String(raw || "").trim().toLowerCase();
  return clean || "medo-tech";
}

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("column") ||
    msg.includes("schema cache")
  );
}

export type StockCategory = "FRONT_STORE" | "CLEARANCE" | "CONSIGNMENT";

export function normalizeStockCategory(raw?: any): StockCategory {
  const upper = String(raw || "").trim().toUpperCase();
  if (upper === "CLEARANCE" || upper === "CONSIGNMENT" || upper === "FRONT_STORE") {
    return upper as StockCategory;
  }
  return "FRONT_STORE";
}

const STOCK_CATEGORY_STORAGE_PREFIX = "medo_inventory_stock_category_";

function getLocalStockCategoryMap(tenantSlug: string): Record<string, StockCategory> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`${STOCK_CATEGORY_STORAGE_PREFIX}${tenantSlug}`);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function setLocalStockCategory(tenantSlug: string, itemId: string, cat: StockCategory) {
  if (typeof window === "undefined" || !itemId) return;
  try {
    const current = getLocalStockCategoryMap(tenantSlug);
    current[itemId] = cat;
    localStorage.setItem(`${STOCK_CATEGORY_STORAGE_PREFIX}${tenantSlug}`, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function generateValidUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function createItem(item: any): Promise<{ data: any; error: any }> {
  try {
    const tenantSlug = normalizeTenantSlug(item.tenant_slug || item.tenantSlug);
    const rawId = typeof item.id === "string" ? item.id.trim() : "";
    const itemId = UUID_REGEX.test(rawId) ? rawId : generateValidUuid();
    const isPublished = Boolean(item.is_published ?? item.isPublished ?? false);
    const stockCategory = normalizeStockCategory(item.stock_category ?? item.stockCategory);
    setLocalStockCategory(tenantSlug, itemId, stockCategory);

    const basePayload: Record<string, any> = {
      id: itemId,
      tenant_slug: tenantSlug,
      name: item.nameAr || item.name || "صنف جديد",
      sku: item.sku || item.code || "SKU-001",
      unit: item.unit || "حبة",
      selling_price: Number(item.sellingPrice ?? item.selling_price ?? item.salePrice ?? 0),
      cost_price: Number(item.costPrice ?? item.cost_price ?? item.purchasePrice ?? 0),
      quantity: Number(item.quantityOnHand ?? item.quantity ?? 0),
    };

    const fullPayload: Record<string, any> = {
      ...basePayload,
      is_published: isPublished,
      stock_category: stockCategory,
      updated_at: new Date().toISOString(),
      ...(item.category || item.category_name
        ? { category_name: String(item.category || item.category_name) }
        : {}),
    };

    let { data, error } = await supabase
      .from("inventory")
      .upsert([fullPayload], { onConflict: "id" })
      .select()
      .maybeSingle();

    if (error && isMissingColumnError(error)) {
      const retryWithPublished = await supabase
        .from("inventory")
        .upsert([{ ...basePayload, is_published: isPublished }], { onConflict: "id" })
        .select()
        .maybeSingle();
      data = retryWithPublished.data;
      error = retryWithPublished.error;

      if (error && isMissingColumnError(error)) {
        const retryBase = await supabase
          .from("inventory")
          .upsert([basePayload], { onConflict: "id" })
          .select()
          .maybeSingle();
        data = retryBase.data;
        error = retryBase.error;
      }
    }

    if (error) {
      console.error("خطأ الحفظ (inventoryService.createItem):", error);
      return { data: null, error };
    }

    return { data: { ...(data || fullPayload), stock_category: normalizeStockCategory(data?.stock_category ?? stockCategory) }, error: null };
  } catch (err: any) {
    console.error("Unexpected error in createItem:", err);
    return { data: null, error: err };
  }
}

export async function fetchInventory(tenantSlug: string): Promise<{ data: any[] | null; error: any }> {
  try {
    const activeSlug = normalizeTenantSlug(tenantSlug);
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return { data: null, error: null };
    }

    const PAGE_SIZE = 1000;
    const MAX_ITEMS = 10000;

    const { data: firstBatch, error: firstError, count } = await supabase
      .from("inventory")
      .select("*", { count: "exact" })
      .eq("tenant_slug", activeSlug)
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(0, PAGE_SIZE - 1);

    if (firstError) {
      console.warn(`Error fetching inventory for tenant [${activeSlug}]:`, firstError);
      return { data: null, error: firstError };
    }

    const localCategoryMap = getLocalStockCategoryMap(activeSlug);
    const enrichRows = (rows: any[]) =>
      rows.map((r) => ({
        ...r,
        stock_category: normalizeStockCategory(r?.stock_category ?? localCategoryMap[String(r?.id || "")]),
      }));

    const allRows: any[] = Array.isArray(firstBatch) ? [...firstBatch] : [];
    if (allRows.length < PAGE_SIZE || allRows.length >= MAX_ITEMS) {
      return { data: enrichRows(allRows.slice(0, MAX_ITEMS)), error: null };
    }

    if (typeof count === "number" && count > PAGE_SIZE) {
      const targetTotal = Math.min(count, MAX_ITEMS);
      const ranges: Array<{ from: number; to: number }> = [];
      for (let from = PAGE_SIZE; from < targetTotal; from += PAGE_SIZE) {
        ranges.push({ from, to: Math.min(from + PAGE_SIZE - 1, MAX_ITEMS - 1) });
      }

      // جلب الدفعات المتبقية على مجموعات متوازية (4 طلبات لكل مجموعة) لمنع تجميد المتصفح أو الهاتف
      const CHUNK_CONCURRENCY = 4;
      for (let i = 0; i < ranges.length; i += CHUNK_CONCURRENCY) {
        const chunk = ranges.slice(i, i + CHUNK_CONCURRENCY);
        const results = await Promise.all(
          chunk.map(({ from, to }) =>
            supabase
              .from("inventory")
              .select("*")
              .eq("tenant_slug", activeSlug)
              .order("name", { ascending: true })
              .order("id", { ascending: true })
              .range(from, to)
          )
        );

        for (const res of results) {
          if (res.error) {
            console.warn(`Error fetching inventory page for tenant [${activeSlug}]:`, res.error);
            return { data: enrichRows(allRows.slice(0, MAX_ITEMS)), error: null };
          }
          if (Array.isArray(res.data) && res.data.length > 0) {
            allRows.push(...res.data);
          }
        }
      }
    } else {
      let from = PAGE_SIZE;
      while (allRows.length < MAX_ITEMS) {
        const to = Math.min(from + PAGE_SIZE - 1, MAX_ITEMS - 1);
        const { data: batch, error } = await supabase
          .from("inventory")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("name", { ascending: true })
          .order("id", { ascending: true })
          .range(from, to);

        if (error) {
          console.warn(`Error fetching inventory page [${from}-${to}] for [${activeSlug}]:`, error);
          break;
        }
        const rows = Array.isArray(batch) ? batch : [];
        allRows.push(...rows);
        if (rows.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }
    }

    const dedupedMap = new Map<string, any>();
    for (const row of allRows) {
      if (row && row.id != null) {
        dedupedMap.set(String(row.id), row);
      }
    }
    const finalRows = dedupedMap.size > 0 ? Array.from(dedupedMap.values()) : allRows;
    return { data: enrichRows(finalRows.slice(0, MAX_ITEMS)), error: null };
  } catch (err: any) {
    console.error("Unexpected error in fetchInventory:", err);
    return { data: null, error: err };
  }
}

export async function updateItem(
  id: string,
  updates: any,
  tenantSlug?: string
): Promise<{ data: any; error: any }> {
  try {
    const activeSlug = normalizeTenantSlug(
      tenantSlug ||
        updates?.tenant_slug ||
        (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "")
    );
    const cleanId = typeof id === "string" ? id.trim() : "";
    if (!UUID_REGEX.test(cleanId)) {
      return createItem({
        ...updates,
        id: undefined,
        tenant_slug: activeSlug,
      });
    }
    if (updates.stock_category !== undefined || updates.stockCategory !== undefined) {
      setLocalStockCategory(activeSlug, cleanId, normalizeStockCategory(updates.stock_category ?? updates.stockCategory));
    }

    const payload = {
      ...updates,
      ...(updates.stock_category !== undefined || updates.stockCategory !== undefined
        ? { stock_category: normalizeStockCategory(updates.stock_category ?? updates.stockCategory) }
        : {}),
      updated_at: new Date().toISOString(),
    };

    let { data, error } = await supabase
      .from("inventory")
      .update(payload)
      .eq("id", cleanId)
      .eq("tenant_slug", activeSlug)
      .select()
      .maybeSingle();

    if (error && isMissingColumnError(error)) {
      const safeUpdates: Record<string, any> = {};
      if (updates.name !== undefined) safeUpdates.name = updates.name;
      if (updates.sku !== undefined) safeUpdates.sku = updates.sku;
      if (updates.unit !== undefined) safeUpdates.unit = updates.unit;
      if (updates.selling_price !== undefined) safeUpdates.selling_price = updates.selling_price;
      if (updates.cost_price !== undefined) safeUpdates.cost_price = updates.cost_price;
      if (updates.quantity !== undefined) safeUpdates.quantity = updates.quantity;
      if (updates.is_published !== undefined) safeUpdates.is_published = Boolean(updates.is_published);

      const retryRes = await supabase
        .from("inventory")
        .update(safeUpdates)
        .eq("id", cleanId)
        .eq("tenant_slug", activeSlug)
        .select()
        .maybeSingle();
      data = retryRes.data;
      error = retryRes.error;
    }

    // إذا لم يكن الصنف موجوداً في جدول inventory مسبقاً (أُنشئ محلياً)، نقوم بإدراجه عبر upsert
    if (!error && !data) {
      return createItem({
        id: cleanId,
        tenant_slug: activeSlug,
        name: updates.name,
        sku: updates.sku,
        unit: updates.unit,
        selling_price: updates.selling_price,
        cost_price: updates.cost_price,
        quantity: updates.quantity,
        is_published: updates.is_published,
        stock_category: updates.stock_category ?? updates.stockCategory,
        category_name: updates.category_name,
      });
    }

    if (error) {
      console.error(`خطأ الحفظ (inventoryService.updateItem ${id}):`, error);
      return { data: null, error };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error("Unexpected error in updateItem:", err);
    return { data: null, error: err };
  }
}

export async function deleteItem(id: string, tenantSlug?: string): Promise<{ data: any; error: any }> {
  try {
    const activeSlug = normalizeTenantSlug(
      tenantSlug ||
        (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "")
    );
    const cleanId = typeof id === "string" ? id.trim() : "";
    if (!UUID_REGEX.test(cleanId)) {
      return { data: null, error: null };
    }
    const { data, error } = await supabase
      .from("inventory")
      .delete()
      .eq("id", cleanId)
      .eq("tenant_slug", activeSlug);

    if (error) {
      console.warn(`Error deleting inventory item [${id}]:`, error);
      return { data: null, error };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error("Unexpected error in deleteItem:", err);
    return { data: null, error: err };
  }
}

export const inventoryService = {
  createItem,
  fetchInventory,
  updateItem,
  deleteItem,
};

export default inventoryService;
