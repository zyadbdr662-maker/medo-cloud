import { supabase } from "../lib/supabaseClient";
import { createJournalEntry } from "./journalService";
import { loadERPState, saveERPState } from "./erpStorage";
import { TenantIsolationService } from "./tenantIsolationService";
import { Branch, InventoryItem, JournalEntry, StockMovement } from "../types/erp";

export interface WarehouseRecord {
  id: string;
  tenant_slug: string;
  branch_id: string;
  warehouse_name: string;
  is_active: boolean;
  created_at?: string;
}

export interface PurchaseRequestItem {
  product_id: string;
  product_name: string;
  code?: string;
  unit?: string;
  quantity: number;
  estimated_price?: number;
}

export type PurchaseRequestStatus = "DRAFT" | "APPROVED" | "CONVERTED" | "CANCELLED";

export interface PurchaseRequestRecord {
  id: string;
  tenant_slug: string;
  request_number: string;
  warehouse_id: string;
  status: PurchaseRequestStatus;
  notes: string;
  items: PurchaseRequestItem[];
  created_at?: string;
}

export type PurchaseOrderStatus = "DRAFT" | "SENT" | "PARTIALLY_RECEIVED" | "RECEIVED" | "CANCELLED";

export interface PurchaseOrderItemRecord {
  id: string;
  tenant_slug: string;
  po_id: string;
  product_id: string;
  product_name?: string;
  quantity: number;
  unit_price: number;
  received_quantity: number;
}

export interface PurchaseOrderRecord {
  id: string;
  tenant_slug: string;
  po_number: string;
  supplier_id: string;
  branch_id: string;
  warehouse_id?: string;
  request_id?: string | null;
  status: PurchaseOrderStatus;
  total_amount: number;
  notes?: string;
  items: PurchaseOrderItemRecord[];
  created_at?: string;
}

export interface GoodsReceiptItemRecord {
  id: string;
  tenant_slug: string;
  grn_id: string;
  po_item_id?: string;
  product_id: string;
  product_name?: string;
  received_qty: number;
  rejected_qty: number;
  unit_price: number;
}

export interface GoodsReceiptRecord {
  id: string;
  tenant_slug: string;
  grn_number: string;
  po_id: string;
  warehouse_id: string;
  status: "PARTIAL" | "COMPLETED";
  notes?: string;
  journal_entry_id?: string;
  items: GoodsReceiptItemRecord[];
  created_at?: string;
}

export function resolveActiveTenantSlug(): string {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("medo_active_tenant_slug");
    if (stored && stored.trim()) return stored.trim();
  }
  return TenantIsolationService.resolveActiveTenant() || "medo-tech";
}

function getLocalKey(slug: string, section: string): string {
  return `medo_erp_${slug}_proc_${section}`;
}

function readLocalList<T>(slug: string, section: string, fallback: T[] = []): T[] {
  try {
    const raw = localStorage.getItem(getLocalKey(slug, section));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalList<T>(slug: string, section: string, items: T[]): void {
  try {
    localStorage.setItem(getLocalKey(slug, section), JSON.stringify(items));
  } catch (err) {
    console.warn("Local procurement storage write failed:", err);
  }
}

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function fetchTenantBranches(activeSlug: string): Promise<Branch[]> {
  const localBranches = loadERPState(activeSlug).branches || [];
  try {
    const { data, error } = await supabase
      .from("branches")
      .select("*")
      .eq("tenant_slug", activeSlug);

    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped: Branch[] = data.map((b: any) => ({
        id: b.id,
        code: b.branch_code || b.code || "BR",
        nameAr: b.branch_name || b.name_ar || b.nameAr || b.name || "فرع",
        nameEn: b.name_en || b.nameEn || "",
        city: b.city || "",
        address: b.address || "",
        phone: b.phone || "",
        managerName: b.manager_name || b.managerName || "",
        currency: b.currency || "YER_SANAA",
        isMainBranch: Boolean(b.is_main_branch ?? b.isMainBranch),
        status: b.status || (b.is_active === false ? "INACTIVE" : "ACTIVE"),
        createdAt: b.created_at || new Date().toISOString().slice(0, 10),
      }));
      const mergedMap = new Map<string, Branch>();
      localBranches.forEach((b) => mergedMap.set(b.id, b));
      mapped.forEach((b) => mergedMap.set(b.id, b));
      return Array.from(mergedMap.values());
    }
  } catch (err) {
    console.warn("Supabase branches fetch fallback to local:", err);
  }
  return localBranches;
}

export function getPharmacyMedicineWarehouseMap(activeSlug: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(`medo_pharmacy_med_warehouses_${activeSlug}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function setPharmacyMedicineWarehouse(
  activeSlug: string,
  medicineId: string,
  warehouseId: string
): Record<string, string> {
  const current = getPharmacyMedicineWarehouseMap(activeSlug);
  const next = { ...current };
  if (warehouseId) {
    next[medicineId] = warehouseId;
  } else {
    delete next[medicineId];
  }
  try {
    localStorage.setItem(`medo_pharmacy_med_warehouses_${activeSlug}`, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
  return next;
}

// ============================================================================
// 1. إدارة المخازن (Warehouses)
// ============================================================================
export async function fetchWarehouses(activeSlug = resolveActiveTenantSlug()): Promise<WarehouseRecord[]> {
  const local = readLocalList<WarehouseRecord>(activeSlug, "warehouses");
  try {
    const { data, error } = await supabase
      .from("warehouses")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      const mergedMap = new Map<string, WarehouseRecord>();
      local.forEach((w) => mergedMap.set(w.id, w));
      data.forEach((w: any) => {
        mergedMap.set(w.id, {
          id: w.id,
          tenant_slug: w.tenant_slug,
          branch_id: w.branch_id,
          warehouse_name: w.warehouse_name,
          is_active: Boolean(w.is_active),
          created_at: w.created_at,
        });
      });
      const result = Array.from(mergedMap.values());
      writeLocalList(activeSlug, "warehouses", result);
      return result;
    }
  } catch (err) {
    console.warn("Supabase warehouses fetch fallback:", err);
  }

  if (local.length === 0) {
    const branches = loadERPState(activeSlug).branches || [];
    const defaultBranchId = branches[0]?.id || "BR-SANAA-MAIN";
    const seed: WarehouseRecord[] = [
      {
        id: generateUuid(),
        tenant_slug: activeSlug,
        branch_id: defaultBranchId,
        warehouse_name: "المستودع الرئيسي",
        is_active: true,
        created_at: new Date().toISOString(),
      },
    ];
    writeLocalList(activeSlug, "warehouses", seed);
    return seed;
  }
  return local;
}

export async function saveWarehouse(
  input: { id?: string; branch_id: string; warehouse_name: string; is_active: boolean },
  activeSlug = resolveActiveTenantSlug()
): Promise<{ data: WarehouseRecord; syncedToCloud: boolean }> {
  const existing = readLocalList<WarehouseRecord>(activeSlug, "warehouses");
  const record: WarehouseRecord = {
    id: input.id || generateUuid(),
    tenant_slug: activeSlug,
    branch_id: input.branch_id,
    warehouse_name: input.warehouse_name.trim(),
    is_active: input.is_active,
    created_at: new Date().toISOString(),
  };

  let syncedToCloud = false;
  try {
    if (input.id) {
      const { data, error } = await supabase
        .from("warehouses")
        .update({
          branch_id: record.branch_id,
          warehouse_name: record.warehouse_name,
          is_active: record.is_active,
          updated_at: new Date().toISOString(),
        })
        .eq("id", record.id)
        .eq("tenant_slug", activeSlug)
        .select()
        .maybeSingle();

      if (!error && data) {
        syncedToCloud = true;
      } else if (!error && !data) {
        const ins = await supabase
          .from("warehouses")
          .insert([{
            id: record.id,
            tenant_slug: activeSlug,
            branch_id: record.branch_id,
            warehouse_name: record.warehouse_name,
            is_active: record.is_active,
          }])
          .select()
          .eq("tenant_slug", activeSlug)
          .single();
        if (!ins.error) syncedToCloud = true;
      }
    } else {
      const { error } = await supabase
        .from("warehouses")
        .insert([{
          id: record.id,
          tenant_slug: activeSlug,
          branch_id: record.branch_id,
          warehouse_name: record.warehouse_name,
          is_active: record.is_active,
        }])
        .select()
        .eq("tenant_slug", activeSlug)
        .single();
      if (!error) syncedToCloud = true;
    }
  } catch (err) {
    console.warn("Supabase warehouse save fallback:", err);
  }

  const next = input.id
    ? existing.map((w) => (w.id === record.id ? record : w))
    : [record, ...existing];
  if (input.id && !existing.some((w) => w.id === record.id)) {
    next.unshift(record);
  }
  writeLocalList(activeSlug, "warehouses", next);
  return { data: record, syncedToCloud };
}

// ============================================================================
// 2. طلبات الشراء (Purchase Requests)
// ============================================================================
export async function fetchPurchaseRequests(
  activeSlug = resolveActiveTenantSlug()
): Promise<PurchaseRequestRecord[]> {
  const local = readLocalList<PurchaseRequestRecord>(activeSlug, "purchase_requests");
  try {
    const { data, error } = await supabase
      .from("purchase_requests")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      const mergedMap = new Map<string, PurchaseRequestRecord>();
      local.forEach((r) => mergedMap.set(r.id, r));
      data.forEach((r: any) => {
        mergedMap.set(r.id, {
          id: r.id,
          tenant_slug: r.tenant_slug,
          request_number: r.request_number,
          warehouse_id: r.warehouse_id,
          status: r.status || "DRAFT",
          notes: r.notes || "",
          items: Array.isArray(r.items) ? r.items : [],
          created_at: r.created_at,
        });
      });
      const result = Array.from(mergedMap.values());
      writeLocalList(activeSlug, "purchase_requests", result);
      return result;
    }
  } catch (err) {
    console.warn("Supabase purchase_requests fetch fallback:", err);
  }
  return local;
}

export async function createPurchaseRequest(
  payload: {
    request_number?: string;
    warehouse_id: string;
    notes?: string;
    items: PurchaseRequestItem[];
  },
  activeSlug = resolveActiveTenantSlug()
): Promise<{ data: PurchaseRequestRecord; syncedToCloud: boolean }> {
  const existing = readLocalList<PurchaseRequestRecord>(activeSlug, "purchase_requests");
  const nextNumber =
    payload.request_number?.trim() ||
    `PR-${new Date().getFullYear()}-${String(existing.length + 1).padStart(4, "0")}`;

  const record: PurchaseRequestRecord = {
    id: generateUuid(),
    tenant_slug: activeSlug,
    request_number: nextNumber,
    warehouse_id: payload.warehouse_id,
    status: "DRAFT",
    notes: payload.notes || "",
    items: payload.items,
    created_at: new Date().toISOString(),
  };

  let syncedToCloud = false;
  try {
    const { error } = await supabase
      .from("purchase_requests")
      .insert([{
        id: record.id,
        tenant_slug: activeSlug,
        request_number: record.request_number,
        warehouse_id: record.warehouse_id,
        status: record.status,
        notes: record.notes,
        items: record.items,
      }])
      .select()
      .eq("tenant_slug", activeSlug)
      .single();
    if (!error) syncedToCloud = true;
  } catch (err) {
    console.warn("Supabase createPurchaseRequest fallback:", err);
  }

  writeLocalList(activeSlug, "purchase_requests", [record, ...existing]);
  return { data: record, syncedToCloud };
}

export async function approvePurchaseRequest(
  id: string,
  activeSlug = resolveActiveTenantSlug()
): Promise<{ syncedToCloud: boolean }> {
  let syncedToCloud = false;
  try {
    const { error } = await supabase
      .from("purchase_requests")
      .update({ status: "APPROVED", updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("tenant_slug", activeSlug);
    if (!error) syncedToCloud = true;
  } catch (err) {
    console.warn("Supabase approvePurchaseRequest fallback:", err);
  }

  const existing = readLocalList<PurchaseRequestRecord>(activeSlug, "purchase_requests");
  const updated = existing.map((pr) => (pr.id === id ? { ...pr, status: "APPROVED" as const } : pr));
  writeLocalList(activeSlug, "purchase_requests", updated);
  return { syncedToCloud };
}

// ============================================================================
// 3. أوامر الشراء (Purchase Orders)
// ============================================================================
export async function fetchPurchaseOrders(
  activeSlug = resolveActiveTenantSlug()
): Promise<PurchaseOrderRecord[]> {
  const local = readLocalList<PurchaseOrderRecord>(activeSlug, "purchase_orders");
  try {
    const { data: pos, error: poErr } = await supabase
      .from("purchase_orders")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .order("created_at", { ascending: false });

    if (!poErr && Array.isArray(pos)) {
      const { data: itemsData } = await supabase
        .from("purchase_order_items")
        .select("*")
        .eq("tenant_slug", activeSlug);

      const itemsByPo = new Map<string, PurchaseOrderItemRecord[]>();
      (itemsData || []).forEach((it: any) => {
        const list = itemsByPo.get(it.po_id) || [];
        list.push({
          id: it.id,
          tenant_slug: it.tenant_slug || activeSlug,
          po_id: it.po_id,
          product_id: it.product_id,
          product_name: it.product_name || "",
          quantity: Number(it.quantity || 0),
          unit_price: Number(it.unit_price || 0),
          received_quantity: Number(it.received_quantity || 0),
        });
        itemsByPo.set(it.po_id, list);
      });

      const mergedMap = new Map<string, PurchaseOrderRecord>();
      local.forEach((po) => mergedMap.set(po.id, po));
      pos.forEach((po: any) => {
        const cloudItems = itemsByPo.get(po.id);
        const localFallbackItems = mergedMap.get(po.id)?.items || [];
        mergedMap.set(po.id, {
          id: po.id,
          tenant_slug: po.tenant_slug,
          po_number: po.po_number,
          supplier_id: po.supplier_id,
          branch_id: po.branch_id,
          warehouse_id: po.warehouse_id || undefined,
          request_id: po.request_id || null,
          status: po.status || "DRAFT",
          total_amount: Number(po.total_amount || 0),
          notes: po.notes || "",
          items: cloudItems && cloudItems.length > 0 ? cloudItems : localFallbackItems,
          created_at: po.created_at,
        });
      });

      const result = Array.from(mergedMap.values());
      writeLocalList(activeSlug, "purchase_orders", result);
      return result;
    }
  } catch (err) {
    console.warn("Supabase fetchPurchaseOrders fallback:", err);
  }
  return local;
}

export async function createPurchaseOrderFromRequest(
  payload: {
    po_number?: string;
    supplier_id: string;
    branch_id: string;
    warehouse_id?: string;
    request_id?: string;
    notes?: string;
    items: Array<{ product_id: string; product_name: string; quantity: number; unit_price: number }>;
  },
  activeSlug = resolveActiveTenantSlug()
): Promise<{ data: PurchaseOrderRecord; syncedToCloud: boolean }> {
  const existing = readLocalList<PurchaseOrderRecord>(activeSlug, "purchase_orders");
  const poId = generateUuid();
  const poNumber =
    payload.po_number?.trim() ||
    `PO-${new Date().getFullYear()}-${String(existing.length + 1).padStart(4, "0")}`;

  const poItems: PurchaseOrderItemRecord[] = payload.items.map((it) => ({
    id: generateUuid(),
    tenant_slug: activeSlug,
    po_id: poId,
    product_id: it.product_id,
    product_name: it.product_name,
    quantity: Number(it.quantity || 0),
    unit_price: Number(it.unit_price || 0),
    received_quantity: 0,
  }));

  const totalAmount = poItems.reduce((sum, it) => sum + it.quantity * it.unit_price, 0);

  const record: PurchaseOrderRecord = {
    id: poId,
    tenant_slug: activeSlug,
    po_number: poNumber,
    supplier_id: payload.supplier_id,
    branch_id: payload.branch_id,
    warehouse_id: payload.warehouse_id,
    request_id: payload.request_id || null,
    status: "DRAFT",
    total_amount: totalAmount,
    notes: payload.notes || "",
    items: poItems,
    created_at: new Date().toISOString(),
  };

  let syncedToCloud = false;
  try {
    const { error: poError } = await supabase
      .from("purchase_orders")
      .insert([{
        id: record.id,
        tenant_slug: activeSlug,
        po_number: record.po_number,
        supplier_id: record.supplier_id,
        branch_id: record.branch_id,
        warehouse_id: record.warehouse_id || null,
        request_id: record.request_id || null,
        status: record.status,
        total_amount: record.total_amount,
        notes: record.notes,
      }])
      .select()
      .eq("tenant_slug", activeSlug)
      .single();

    if (!poError) {
      const { error: itemsError } = await supabase
        .from("purchase_order_items")
        .insert(
          poItems.map((it) => ({
            id: it.id,
            tenant_slug: activeSlug,
            po_id: poId,
            product_id: it.product_id,
            product_name: it.product_name,
            quantity: it.quantity,
            unit_price: it.unit_price,
            received_quantity: 0,
          }))
        )
        .select()
        .eq("tenant_slug", activeSlug);

      if (!itemsError) syncedToCloud = true;

      if (payload.request_id) {
        await supabase
          .from("purchase_requests")
          .update({ status: "CONVERTED", updated_at: new Date().toISOString() })
          .eq("id", payload.request_id)
          .eq("tenant_slug", activeSlug);
      }
    }
  } catch (err) {
    console.warn("Supabase createPurchaseOrder fallback:", err);
  }

  writeLocalList(activeSlug, "purchase_orders", [record, ...existing]);
  if (payload.request_id) {
    const prs = readLocalList<PurchaseRequestRecord>(activeSlug, "purchase_requests");
    writeLocalList(
      activeSlug,
      "purchase_requests",
      prs.map((r) => (r.id === payload.request_id ? { ...r, status: "CONVERTED" } : r))
    );
  }

  return { data: record, syncedToCloud };
}

export async function sendPurchaseOrderToSupplier(
  poId: string,
  activeSlug = resolveActiveTenantSlug()
): Promise<{ syncedToCloud: boolean }> {
  let syncedToCloud = false;
  try {
    const { error } = await supabase
      .from("purchase_orders")
      .update({ status: "SENT", updated_at: new Date().toISOString() })
      .eq("id", poId)
      .eq("tenant_slug", activeSlug);
    if (!error) syncedToCloud = true;
  } catch (err) {
    console.warn("Supabase sendPurchaseOrderToSupplier fallback:", err);
  }

  const existing = readLocalList<PurchaseOrderRecord>(activeSlug, "purchase_orders");
  writeLocalList(
    activeSlug,
    "purchase_orders",
    existing.map((po) => (po.id === poId ? { ...po, status: "SENT" } : po))
  );
  return { syncedToCloud };
}

// ============================================================================
// 4. استلام البضاعة (Goods Receipts - GRN) والربط المخزني والمحاسبي
// ============================================================================
export async function fetchGoodsReceipts(
  activeSlug = resolveActiveTenantSlug()
): Promise<GoodsReceiptRecord[]> {
  const local = readLocalList<GoodsReceiptRecord>(activeSlug, "goods_receipts");
  try {
    const { data: grns, error } = await supabase
      .from("goods_receipts")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(grns)) {
      const { data: grnItems } = await supabase
        .from("goods_receipt_items")
        .select("*")
        .eq("tenant_slug", activeSlug);

      const itemsByGrn = new Map<string, GoodsReceiptItemRecord[]>();
      (grnItems || []).forEach((it: any) => {
        const list = itemsByGrn.get(it.grn_id) || [];
        list.push({
          id: it.id,
          tenant_slug: it.tenant_slug || activeSlug,
          grn_id: it.grn_id,
          po_item_id: it.po_item_id,
          product_id: it.product_id,
          product_name: it.product_name || "",
          received_qty: Number(it.received_qty || 0),
          rejected_qty: Number(it.rejected_qty || 0),
          unit_price: Number(it.unit_price || 0),
        });
        itemsByGrn.set(it.grn_id, list);
      });

      const mergedMap = new Map<string, GoodsReceiptRecord>();
      local.forEach((g) => mergedMap.set(g.id, g));
      grns.forEach((g: any) => {
        const cloudItems = itemsByGrn.get(g.id);
        const fallbackItems = mergedMap.get(g.id)?.items || [];
        mergedMap.set(g.id, {
          id: g.id,
          tenant_slug: g.tenant_slug,
          grn_number: g.grn_number,
          po_id: g.po_id,
          warehouse_id: g.warehouse_id,
          status: g.status || "COMPLETED",
          notes: g.notes || "",
          journal_entry_id: g.journal_entry_id || undefined,
          items: cloudItems && cloudItems.length > 0 ? cloudItems : fallbackItems,
          created_at: g.created_at,
        });
      });

      const result = Array.from(mergedMap.values());
      writeLocalList(activeSlug, "goods_receipts", result);
      return result;
    }
  } catch (err) {
    console.warn("Supabase fetchGoodsReceipts fallback:", err);
  }
  return local;
}

export interface CompleteGRNInput {
  po: PurchaseOrderRecord;
  warehouse_id: string;
  supplierName: string;
  currency?: string;
  notes?: string;
  lines: Array<{
    po_item_id: string;
    product_id: string;
    product_name: string;
    unit_price: number;
    received_qty: number;
    rejected_qty: number;
  }>;
  onUpdateInventoryItem?: (item: InventoryItem) => void;
  onAddStockMovement?: (movement: StockMovement, updatedItemQty?: number) => void;
  onSaveJournalEntry?: (entry: JournalEntry) => void;
}

export async function handleCompleteGRN(
  input: CompleteGRNInput,
  activeSlug = resolveActiveTenantSlug()
): Promise<{
  grn: GoodsReceiptRecord;
  updatedPoStatus: PurchaseOrderStatus;
  journalEntryNumber: string | null;
  totalReceivedValue: number;
}> {
  const existingGrns = readLocalList<GoodsReceiptRecord>(activeSlug, "goods_receipts");
  const grnId = generateUuid();
  const grnNumber = `GRN-${new Date().getFullYear()}-${String(existingGrns.length + 1).padStart(4, "0")}`;
  const today = new Date().toISOString().slice(0, 10);

  // 1) حساب تحديث الكميات المستلمة في أمر الشراء وتحديد الحالة الجديدة
  const lineMap = new Map(input.lines.map((l) => [l.po_item_id, l]));
  const updatedPoItems: PurchaseOrderItemRecord[] = input.po.items.map((poItem) => {
    const line = lineMap.get(poItem.id);
    const addedReceived = Number(line?.received_qty || 0);
    return {
      ...poItem,
      received_quantity: Number(poItem.received_quantity || 0) + addedReceived,
    };
  });

  const allFullyReceived = updatedPoItems.every(
    (it) => Number(it.received_quantity || 0) >= Number(it.quantity || 0)
  );
  const newPoStatus: PurchaseOrderStatus = allFullyReceived ? "RECEIVED" : "PARTIALLY_RECEIVED";
  const grnStatus: "COMPLETED" | "PARTIAL" = allFullyReceived ? "COMPLETED" : "PARTIAL";

  // 2) إضافة الكمية المستلمة للمخزون (Supabase + ERP Local Storage)
  const erpState = loadERPState(activeSlug);
  const updatedInventory: InventoryItem[] = [...(erpState.inventoryItems || [])];
  const newMovements: StockMovement[] = [];

  for (const line of input.lines) {
    const recQty = Number(line.received_qty || 0);
    if (recQty <= 0) continue;

    const itemIdx = updatedInventory.findIndex(
      (it) => it.id === line.product_id || it.code === line.product_id
    );

    if (itemIdx >= 0) {
      const targetItem = updatedInventory[itemIdx];
      const nextQty = Number(targetItem.quantityOnHand || 0) + recQty;
      const updatedItem: InventoryItem = {
        ...targetItem,
        quantityOnHand: nextQty,
        costPrice: line.unit_price > 0 ? line.unit_price : targetItem.costPrice,
      };
      updatedInventory[itemIdx] = updatedItem;
      input.onUpdateInventoryItem?.(updatedItem);

      const movement: StockMovement = {
        id: `sm-grn-${Date.now()}-${line.product_id}`,
        itemId: targetItem.id,
        itemCode: targetItem.code,
        itemNameAr: targetItem.nameAr,
        type: "PURCHASE",
        quantity: recQty,
        unitPrice: line.unit_price,
        totalAmount: recQty * line.unit_price,
        date: today,
        referenceNumber: grnNumber,
        notes: `استلام بضاعة (GRN) بموجب أمر شراء ${input.po.po_number}`,
        createdBy: "مدير المشتريات والمخازن",
      };
      newMovements.push(movement);
      input.onAddStockMovement?.(movement, nextQty);
    }

    // تحديث جدول inventory في Supabase مع عزل المنشأة
    try {
      const { data: invRow } = await supabase
        .from("inventory")
        .select("id, quantity")
        .eq("id", line.product_id)
        .eq("tenant_slug", activeSlug)
        .maybeSingle();

      if (invRow) {
        const nextCloudQty = Number(invRow.quantity || 0) + recQty;
        await supabase
          .from("inventory")
          .update({
            quantity: nextCloudQty,
            ...(line.unit_price > 0 ? { cost_price: line.unit_price } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq("id", line.product_id)
          .eq("tenant_slug", activeSlug);
      }
    } catch (err) {
      console.warn("Supabase inventory stock update fallback:", err);
    }

    // تحديث مخزون المنشأة (pharmacy_medicines) في Supabase وربطه بالمخزن المستلم مع عزل المنشأة
    if (input.warehouse_id) {
      setPharmacyMedicineWarehouse(activeSlug, line.product_id, input.warehouse_id);
    }
    try {
      const { data: pharmMedRow } = await supabase
        .from("pharmacy_medicines")
        .select("id, quantity")
        .eq("id", line.product_id)
        .eq("tenant_slug", activeSlug)
        .maybeSingle();

      if (pharmMedRow) {
        const nextPharmQty = Math.max(0, Math.round(Number(pharmMedRow.quantity || 0) + recQty));
        const baseUpdate: Record<string, any> = {
          quantity: nextPharmQty,
          ...(line.unit_price > 0 ? { purchase_price: line.unit_price } : {}),
        };
        const { error: pharmWhErr } = await supabase
          .from("pharmacy_medicines")
          .update({
            ...baseUpdate,
            ...(input.warehouse_id ? { warehouse_id: input.warehouse_id } : {}),
          })
          .eq("id", line.product_id)
          .eq("tenant_slug", activeSlug);

        if (pharmWhErr && String(pharmWhErr.code || "") === "42703") {
          await supabase
            .from("pharmacy_medicines")
            .update(baseUpdate)
            .eq("id", line.product_id)
            .eq("tenant_slug", activeSlug);
        }
      }
    } catch (err) {
      console.warn("Supabase pharmacy_medicines stock update fallback:", err);
    }
  }

  // 3) إنشاء قيد محاسبي آلي (من حـ/ المخزون 110401 إلى حـ/ المورد 210101)
  const totalReceivedValue = input.lines.reduce(
    (sum, l) => sum + Number(l.received_qty || 0) * Number(l.unit_price || 0),
    0
  );

  let journalEntryNumber: string | null = null;
  if (totalReceivedValue > 0) {
    journalEntryNumber = `JE-GRN-${Date.now().toString().slice(-6)}`;
    const activeCurrency = (input.currency as any) || erpState.selectedDisplayCurrency || "YER_SANAA";
    const description = `استلام بضاعة ${grnNumber} بموجب أمر شراء ${input.po.po_number} - المورد: ${input.supplierName}`;

    // البحث عن رمز حساب المورد في دليل الحسابات أو استخدام 210101 / 2101
    const vendorAccount = (erpState.accounts || []).find(
      (a) => a.code === "210101" || a.code === "2101"
    );
    const vendorAccCode = vendorAccount?.code || "210101";
    const vendorAccName = vendorAccount?.nameAr || `الموردون وحسابات الدائنين - ${input.supplierName}`;

    const inventoryAccount = (erpState.accounts || []).find(
      (a) => a.code === "110401" || a.code === "1104"
    );
    const invAccCode = inventoryAccount?.code || "110401";
    const invAccName = inventoryAccount?.nameAr || "مخزون البضائع الجاهزة للبيع";

    // حفظ القيد في Supabase
    await createJournalEntry(
      {
        tenant_slug: activeSlug,
        entry_number: journalEntryNumber,
        date: today,
        description,
        total_debit: totalReceivedValue,
        total_credit: totalReceivedValue,
        status: "POSTED",
        reference: grnNumber,
        currency: activeCurrency,
      },
      [
        {
          account_code: invAccCode,
          account_name: invAccName,
          debit: totalReceivedValue,
          credit: 0,
          description: `إضافة مخزون وارد - ${grnNumber}`,
        },
        {
          account_code: vendorAccCode,
          account_name: `${vendorAccName} (${input.supplierName})`,
          debit: 0,
          credit: totalReceivedValue,
          description: `استحقاق المورد مقابل سند استلام ${grnNumber}`,
        },
      ]
    );

    const localJournalEntry: JournalEntry = {
      id: `je-${Date.now()}`,
      entryNumber: journalEntryNumber,
      date: today,
      period: today.slice(0, 7),
      type: "BILL",
      description,
      reference: grnNumber,
      currency: activeCurrency,
      branchId: input.po.branch_id,
      totalDebit: totalReceivedValue,
      totalCredit: totalReceivedValue,
      isBalanced: true,
      status: "POSTED",
      createdBy: "النظام الآلي للمخازن",
      createdAt: new Date().toISOString(),
      lines: [
        {
          id: `jl-dr-${Date.now()}`,
          accountId: invAccCode,
          accountCode: invAccCode,
          accountNameAr: invAccName,
          debit: totalReceivedValue,
          credit: 0,
          currency: activeCurrency,
          exchangeRate: 1,
          memo: `مدين: توريد بضاعة إلى المخزون (${grnNumber})`,
        },
        {
          id: `jl-cr-${Date.now()}`,
          accountId: vendorAccCode,
          accountCode: vendorAccCode,
          accountNameAr: `${vendorAccName} - ${input.supplierName}`,
          debit: 0,
          credit: totalReceivedValue,
          currency: activeCurrency,
          exchangeRate: 1,
          memo: `دائن: استحقاق المورد (${input.po.po_number})`,
        },
      ],
    };

    input.onSaveJournalEntry?.(localJournalEntry);

    saveERPState(
      {
        inventoryItems: updatedInventory,
        stockMovements: [...newMovements, ...(erpState.stockMovements || [])],
        journalEntries: [localJournalEntry, ...(erpState.journalEntries || [])],
      },
      activeSlug
    );
  } else {
    saveERPState(
      {
        inventoryItems: updatedInventory,
        stockMovements: [...newMovements, ...(erpState.stockMovements || [])],
      },
      activeSlug
    );
  }

  // 4) حفظ سند الاستلام (GRN) وبنوده + تحديث purchase_order_items + تحديث purchase_orders.status
  const grnItems: GoodsReceiptItemRecord[] = input.lines.map((l) => ({
    id: generateUuid(),
    tenant_slug: activeSlug,
    grn_id: grnId,
    po_item_id: l.po_item_id,
    product_id: l.product_id,
    product_name: l.product_name,
    received_qty: Number(l.received_qty || 0),
    rejected_qty: Number(l.rejected_qty || 0),
    unit_price: Number(l.unit_price || 0),
  }));

  const grnRecord: GoodsReceiptRecord = {
    id: grnId,
    tenant_slug: activeSlug,
    grn_number: grnNumber,
    po_id: input.po.id,
    warehouse_id: input.warehouse_id,
    status: grnStatus,
    notes: input.notes || "",
    journal_entry_id: journalEntryNumber || undefined,
    items: grnItems,
    created_at: new Date().toISOString(),
  };

  try {
    const { error: grnErr } = await supabase
      .from("goods_receipts")
      .insert([{
        id: grnRecord.id,
        tenant_slug: activeSlug,
        grn_number: grnRecord.grn_number,
        po_id: grnRecord.po_id,
        warehouse_id: grnRecord.warehouse_id,
        status: grnRecord.status,
        notes: grnRecord.notes,
        journal_entry_id: grnRecord.journal_entry_id || null,
      }])
      .select()
      .eq("tenant_slug", activeSlug)
      .single();

    if (!grnErr) {
      await supabase
        .from("goods_receipt_items")
        .insert(
          grnItems.map((it) => ({
            id: it.id,
            tenant_slug: activeSlug,
            grn_id: grnId,
            po_item_id: it.po_item_id,
            product_id: it.product_id,
            product_name: it.product_name,
            received_qty: it.received_qty,
            rejected_qty: it.rejected_qty,
            unit_price: it.unit_price,
          }))
        )
        .select()
        .eq("tenant_slug", activeSlug);
    }

    // تحديث received_quantity في purchase_order_items
    for (const poItem of updatedPoItems) {
      await supabase
        .from("purchase_order_items")
        .update({ received_quantity: poItem.received_quantity })
        .eq("id", poItem.id)
        .eq("tenant_slug", activeSlug);
    }

    // تحديث status في purchase_orders
    await supabase
      .from("purchase_orders")
      .update({ status: newPoStatus, updated_at: new Date().toISOString() })
      .eq("id", input.po.id)
      .eq("tenant_slug", activeSlug);
  } catch (err) {
    console.warn("Supabase GRN persistence fallback:", err);
  }

  // تحديث التخزين المحلي
  writeLocalList(activeSlug, "goods_receipts", [grnRecord, ...existingGrns]);
  const existingPos = readLocalList<PurchaseOrderRecord>(activeSlug, "purchase_orders");
  writeLocalList(
    activeSlug,
    "purchase_orders",
    existingPos.map((p) =>
      p.id === input.po.id ? { ...p, status: newPoStatus, items: updatedPoItems } : p
    )
  );

  return {
    grn: grnRecord,
    updatedPoStatus: newPoStatus,
    journalEntryNumber,
    totalReceivedValue,
  };
}
