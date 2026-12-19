import { supabase } from "../lib/supabaseClient";
import { journalService } from "./journalService";
import { getStorageKey } from "./erpStorage";

export type InventoryDocType = "STOCK_ISSUE" | "STOCK_RECEIPT" | "STOCK_TRANSFER" | "PHYSICAL_COUNT" | "STOCK_ADJUSTMENT";

export interface InventoryDocumentItem {
  itemId: string;
  itemCode: string;
  itemNameAr: string;
  quantity: number;
  unitCost: number;
  totalAmount: number;
  unit?: string;
}

export interface InventoryDocumentRecord {
  id: string;
  tenant_slug: string;
  doc_type: InventoryDocType;
  doc_number: string;
  date: string;
  source_warehouse?: string;
  target_warehouse?: string;
  reference?: string;
  notes?: string;
  created_by?: string;
  items: InventoryDocumentItem[];
  status: "DRAFT" | "POSTED";
  journal_entry_id?: string;
  created_at?: string;
}

const STORAGE_PREFIX = "MEDO_ERP_INVENTORY_DOCS_";

export async function saveInventoryDocument(
  doc: InventoryDocumentRecord,
  generateJournal: boolean = true,
  currencies?: any[],
  displayCurrency: string = "YER_SANAA"
): Promise<{ success: boolean; data: any; error: any }> {
  const tenantSlug = doc.tenant_slug || "medo-tech";
  const docId = doc.id || `doc-${Date.now()}`;
  const record: InventoryDocumentRecord = {
    ...doc,
    id: docId,
    tenant_slug: tenantSlug,
    created_at: doc.created_at || new Date().toISOString(),
  };

  let journalEntryId: string | undefined = undefined;

  // 1. Generate automated balanced journal entry if requested
  if (generateJournal && record.status === "POSTED") {
    try {
      let entryDesc = "";
      let lines: any[] = [];
      const totalDocAmount = record.items.reduce((sum, i) => sum + (Number(i.totalAmount) || (Number(i.quantity) * Number(i.unitCost))), 0);

      if (totalDocAmount > 0) {
        if (doc.doc_type === "STOCK_ISSUE") {
          entryDesc = `إذن صرف مخزني رقم ${doc.doc_number} - ${doc.notes || "صرف بضاعة للمشاريع/الاستهلاك"}`;
          lines = [
            {
              account_code: "5110",
              account_name: "تكلفة البضاعة المباعة / مصروف المواد",
              debit: totalDocAmount,
              credit: 0,
              description: entryDesc,
            },
            {
              account_code: "1210",
              account_name: "المخزون السلعي (المستودع الرئيسي)",
              debit: 0,
              credit: totalDocAmount,
              description: entryDesc,
            },
          ];
        } else if (doc.doc_type === "STOCK_RECEIPT") {
          entryDesc = `إذن إضافة مخزني رقم ${doc.doc_number} - ${doc.notes || "توريد بضاعة للمستودع"}`;
          lines = [
            {
              account_code: "1210",
              account_name: "المخزون السلعي (المستودع الرئيسي)",
              debit: totalDocAmount,
              credit: 0,
              description: entryDesc,
            },
            {
              account_code: "2110",
              account_name: "حساب الموردين / تسوية المشتريات والمخزون",
              debit: 0,
              credit: totalDocAmount,
              description: entryDesc,
            },
          ];
        } else if (doc.doc_type === "STOCK_TRANSFER") {
          entryDesc = `إذن تحويل مخزني رقم ${doc.doc_number} من ${doc.source_warehouse || "الرئيسي"} إلى ${doc.target_warehouse || "الفرعي"}`;
          lines = [
            {
              account_code: "1212",
              account_name: `مخزون مستلم - ${doc.target_warehouse || "فرعي"}`,
              debit: totalDocAmount,
              credit: 0,
              description: entryDesc,
            },
            {
              account_code: "1211",
              account_name: `مخزون مرسل - ${doc.source_warehouse || "رئيسي"}`,
              debit: 0,
              credit: totalDocAmount,
              description: entryDesc,
            },
          ];
        } else if (doc.doc_type === "STOCK_ADJUSTMENT") {
          const isSurplus = totalDocAmount >= 0;
          const absAmount = Math.abs(totalDocAmount);
          entryDesc = `تسوية فروقات جرد رقم ${doc.doc_number} - ${doc.notes || (isSurplus ? "فائض جرد" : "عجز جرد")}`;
          if (isSurplus) {
            lines = [
              {
                account_code: "1210",
                account_name: "المخزون السلعي",
                debit: absAmount,
                credit: 0,
                description: entryDesc,
              },
              {
                account_code: "4210",
                account_name: "إيرادات فروقات الجرد والزيادة",
                debit: 0,
                credit: absAmount,
                description: entryDesc,
              },
            ];
          } else {
            lines = [
              {
                account_code: "5310",
                account_name: "خسائر وعجز جرد المخزون",
                debit: absAmount,
                credit: 0,
                description: entryDesc,
              },
              {
                account_code: "1210",
                account_name: "المخزون السلعي",
                debit: 0,
                credit: absAmount,
                description: entryDesc,
              },
            ];
          }
        }

        if (lines.length > 0) {
          const totalDebit = lines.reduce((s, l) => s + l.debit, 0);
          const totalCredit = lines.reduce((s, l) => s + l.credit, 0);
          const jeRes = await journalService.createJournalEntry(
            {
              tenant_slug: tenantSlug,
              entry_number: `JE-INV-${doc.doc_number}`,
              date: doc.date || new Date().toISOString().slice(0, 10),
              description: entryDesc,
              total_debit: totalDebit,
              total_credit: totalCredit,
              status: "posted",
              reference: doc.doc_number,
              currency: displayCurrency,
            },
            lines
          );
          if (jeRes.data && jeRes.data.entry) {
            journalEntryId = jeRes.data.entry.id;
            record.journal_entry_id = journalEntryId;
          }
        }
      }
    } catch (jeErr) {
      console.warn("Automated journal entry generation warning:", jeErr);
    }
  }

  // 2. Save document locally and attempt Supabase sync
  try {
    if (typeof window !== "undefined") {
      const cleanTenant = tenantSlug.replace(/[^a-zA-Z0-9_-]/g, "_");
      const storageKey = `${STORAGE_PREFIX}${cleanTenant}`;
      const existingRaw = localStorage.getItem(storageKey);
      let list: InventoryDocumentRecord[] = existingRaw ? JSON.parse(existingRaw) : [];
      list = [record, ...list.filter((x) => x.id !== record.id)];
      localStorage.setItem(storageKey, JSON.stringify(list));
    }

    const { error: dbError } = await supabase.from("inventory_documents").insert([
      {
        id: record.id,
        tenant_slug: tenantSlug,
        doc_type: record.doc_type,
        doc_number: record.doc_number,
        date: record.date,
        source_warehouse: record.source_warehouse || null,
        target_warehouse: record.target_warehouse || null,
        reference: record.reference || null,
        notes: record.notes || null,
        items: record.items,
        status: record.status,
        journal_entry_id: record.journal_entry_id || null,
      },
    ]);

    if (dbError) {
      console.warn("Supabase inventory_documents insert table note (may use local fallback):", dbError);
    }

    return { success: true, data: record, error: null };
  } catch (err: any) {
    console.error("Error saving inventory document:", err);
    return { success: true, data: record, error: null }; // Fallback success locally
  }
}

export async function fetchInventoryDocuments(tenantSlug: string): Promise<InventoryDocumentRecord[]> {
  try {
    const { data, error } = await supabase
      .from("inventory_documents")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: false });

    if (!error && data && data.length > 0) {
      return data as InventoryDocumentRecord[];
    }
  } catch (err) {
    console.warn("Supabase fetch inventory documents fallback:", err);
  }

  // Fallback to localStorage
  if (typeof window !== "undefined") {
    try {
      const cleanTenant = tenantSlug.replace(/[^a-zA-Z0-9_-]/g, "_");
      const storageKey = `${STORAGE_PREFIX}${cleanTenant}`;
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        return JSON.parse(raw) as InventoryDocumentRecord[];
      }
    } catch {
      // ignore
    }
  }

  return [];
}

export async function syncInventoryStockQuantity(params: {
  tenantSlug: string;
  branchId?: string;
  mode: "DECREASE" | "INCREASE" | "TRANSFER";
  items: Array<{
    itemId?: string;
    itemCode?: string;
    itemNameAr?: string;
    quantity: number;
    unitCost?: number;
    unit?: string;
  }>;
  sourceWarehouse?: string;
  targetWarehouse?: string;
}): Promise<void> {
  const activeSlug = String(params.tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
  const activeBranchId = params.branchId ? String(params.branchId).trim() : "";
  if (!Array.isArray(params.items) || params.items.length === 0) return;

  // سيناريوهات التحقق المعتمدة لحركة المخزون:
  // 1) شراء 25 ثم بيع 5 => oldQty (25) - Math.abs(5) = 20
  // 2) بيع 3 مرات (5 + 5 + 5) => 25 - 5 - 5 - 5 = 10
  // 3) مرتجع بيع 2 => oldQty (10) + Math.abs(2) = 12
  for (const line of params.items) {
    const qty = Math.abs(Number(line?.quantity) || 0);
    if (qty <= 0) continue;

    try {
      let existingRow: any = null;
      if (line.itemId) {
        const { data } = await supabase
          .from("inventory")
          .select("*")
          .eq("id", line.itemId)
          .eq("tenant_slug", activeSlug)
          .maybeSingle();
        existingRow = data;
      }

      if (!existingRow && (line.itemCode || line.itemNameAr)) {
        const { data } = await supabase
          .from("inventory")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .or(
            [
              line.itemCode ? `sku.eq.${line.itemCode}` : "",
              line.itemNameAr ? `name.eq.${line.itemNameAr}` : "",
            ]
              .filter(Boolean)
              .join(",")
          )
          .limit(1)
          .maybeSingle();
        existingRow = data;
      }

      if (!existingRow) continue;

      const oldQty = Number(existingRow.quantity ?? 0) || 0;
      const nowIso = new Date().toISOString();
      const rowBranchId = existingRow.branch_id ? String(existingRow.branch_id).trim() : "";
      const shouldFilterBranch = Boolean(activeBranchId && rowBranchId && rowBranchId === activeBranchId);

      if (params.mode === "DECREASE") {
        // البيع / الصرف / مرتجع المشتريات: خصم صريح (newQty = Math.max(0, oldQty - Math.abs(soldQty)))
        const newQty = Math.max(0, oldQty - Math.abs(qty));
        let updateQuery = supabase
          .from("inventory")
          .update({ quantity: newQty, updated_at: nowIso })
          .eq("id", existingRow.id)
          .eq("tenant_slug", activeSlug);
        if (shouldFilterBranch) {
          updateQuery = updateQuery.eq("branch_id", activeBranchId);
        }
        await updateQuery;
      } else if (params.mode === "INCREASE") {
        // الشراء / مرتجع المبيعات / التوريد: إضافة صريحة (newQty = oldQty + Math.abs(qty))
        const newQty = oldQty + Math.abs(qty);
        let updateQuery = supabase
          .from("inventory")
          .update({ quantity: newQty, updated_at: nowIso })
          .eq("id", existingRow.id)
          .eq("tenant_slug", activeSlug);
        if (shouldFilterBranch) {
          updateQuery = updateQuery.eq("branch_id", activeBranchId);
        }
        await updateQuery;
      } else if (params.mode === "TRANSFER") {
        // التحويل المخزني: خصم من المصدر + إضافة إلى الهدف
        const nextSourceQty = Math.max(0, oldQty - Math.abs(qty));
        let sourceQuery = supabase
          .from("inventory")
          .update({ quantity: nextSourceQty, updated_at: nowIso })
          .eq("id", existingRow.id)
          .eq("tenant_slug", activeSlug);
        if (shouldFilterBranch) {
          sourceQuery = sourceQuery.eq("branch_id", activeBranchId);
        }
        await sourceQuery;

        const targetWh = String(params.targetWarehouse || "").trim();
        if (targetWh) {
          const { data: allMatching } = await supabase
            .from("inventory")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .eq("sku", existingRow.sku || line.itemCode || "");

          const targetRow = (Array.isArray(allMatching) ? allMatching : []).find(
            (r: any) =>
              r.id !== existingRow.id &&
              String(r.warehouse_location || "").trim() === targetWh
          );

          if (targetRow) {
            const targetOldQty = Number(targetRow.quantity ?? 0) || 0;
            const nextTargetQty = targetOldQty + Math.abs(qty);
            await supabase
              .from("inventory")
              .update({ quantity: nextTargetQty, updated_at: nowIso })
              .eq("id", targetRow.id)
              .eq("tenant_slug", activeSlug);
          } else {
            const generatedTransferItemId =
              typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
                    const r = (Math.random() * 16) | 0;
                    const v = c === "x" ? r : (r & 0x3) | 0x8;
                    return v.toString(16);
                  });
            await supabase.from("inventory").insert([
              {
                id: generatedTransferItemId,
                tenant_slug: activeSlug,
                name: existingRow.name || line.itemNameAr || "صنف محول",
                sku: existingRow.sku || line.itemCode || `SKU-${Date.now()}`,
                unit: existingRow.unit || line.unit || "حبة",
                cost_price: Number(existingRow.cost_price ?? line.unitCost ?? 0) || 0,
                selling_price: Number(existingRow.selling_price ?? 0) || 0,
                quantity: Math.abs(qty),
                updated_at: nowIso,
              },
            ]);
          }
        }
      }
    } catch (err) {
      console.warn("[inventoryDocumentService] syncInventoryStockQuantity warning:", err);
    }
  }
}

export const inventoryDocumentService = {
  saveInventoryDocument,
  fetchInventoryDocuments,
  syncInventoryStockQuantity,
};
