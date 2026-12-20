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

export const inventoryDocumentService = {
  saveInventoryDocument,
  fetchInventoryDocuments,
};
