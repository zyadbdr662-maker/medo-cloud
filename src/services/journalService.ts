import { supabase } from "../lib/supabaseClient";
import { getUserDefaultBranchId } from "./branchAccountingService";

export interface JournalEntryInput {
  tenant_slug: string;
  entry_number: string;
  date: string;
  description: string;
  total_debit: number;
  total_credit: number;
  status?: string;
  reference?: string;
  currency?: string;
  period?: string;
  [key: string]: any;
}

export interface JournalLineInput {
  account_code: string;
  account_name: string;
  debit: number;
  credit: number;
  description?: string;
  currency?: string;
  account_id?: string;
  [key: string]: any;
}

export async function createJournalEntry(
  entryData: any,
  lines: any[] = []
): Promise<{ data: { entry: any; lines: any[] } | null; error: any }> {
  try {
    const tenantSlug = entryData.tenant_slug || entryData.tenantSlug || "medo-tech";
    const payload = {
      tenant_slug: tenantSlug,
      branch_id: entryData.branch_id || entryData.branchId || getUserDefaultBranchId(tenantSlug),
      entry_number: entryData.entry_number || entryData.entryNumber || "JE-0000",
      date: entryData.date || new Date().toISOString().slice(0, 10),
      description: entryData.description || "قيد يومية عام",
      total_debit: Number(entryData.total_debit || entryData.totalDebit || 0),
      total_credit: Number(entryData.total_credit || entryData.totalCredit || 0),
      status: (entryData.status || "POSTED").toLowerCase(),
      reference: entryData.reference || null,
      currency: entryData.currency || "YER_SANAA",
    };

    const { data: entryResult, error: entryError } = await supabase
      .from("journal_entries")
      .insert([payload])
      .select()
      .single();

    if (entryError) {
      console.error("Error inserting journal entry in Supabase:", entryError);
      return { data: null, error: entryError };
    }

    const journalId = entryResult.id;
    let insertedLines: any[] = [];

    if (lines && lines.length > 0) {
      const linesToInsert = lines.map((line) => ({
        journal_id: journalId,
        account_code: line.account_code || line.accountCode || "",
        account_name: line.account_name || line.accountNameAr || line.accountName || "",
        debit: Number(line.debit || 0),
        credit: Number(line.credit || 0),
        description: line.description || line.memo || entryData.description || "",
      }));

      const { data: linesData, error: linesError } = await supabase
        .from("journal_lines")
        .insert(linesToInsert)
        .select();

      if (linesError) {
        console.error("Error inserting journal lines in Supabase:", linesError);
        return { data: { entry: entryResult, lines: [] }, error: linesError };
      }

      insertedLines = linesData || [];
    }

    return {
      data: { entry: entryResult, lines: insertedLines },
      error: null,
    };
  } catch (err: any) {
    console.error("Unexpected error in createJournalEntry:", err);
    return { data: null, error: err };
  }
}

export async function fetchJournalEntries(
  tenantSlug: string
): Promise<{ data: any[] | null; error: any }> {
  try {
    const { data, error } = await supabase
      .from("journal_entries")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(`Error fetching journal entries for [${tenantSlug}]:`, error);
      return { data: null, error };
    }

    return { data: data || [], error: null };
  } catch (err: any) {
    console.error("Unexpected error in fetchJournalEntries:", err);
    return { data: null, error: err };
  }
}

export async function fetchJournalById(
  id: string
): Promise<{ data: { entry: any; lines: any[] } | null; error: any }> {
  try {
    const { data: entryResult, error: entryError } = await supabase
      .from("journal_entries")
      .select("*")
      .eq("id", id)
      .single();

    if (entryError) {
      console.error(`Error fetching journal entry [${id}]:`, entryError);
      return { data: null, error: entryError };
    }

    const { data: linesData, error: linesError } = await supabase
      .from("journal_lines")
      .select("*")
      .eq("journal_id", id);

    if (linesError) {
      console.error(`Error fetching lines for journal [${id}]:`, linesError);
      return { data: { entry: entryResult, lines: [] }, error: linesError };
    }

    return {
      data: { entry: entryResult, lines: linesData || [] },
      error: null,
    };
  } catch (err: any) {
    console.error("Unexpected error in fetchJournalById:", err);
    return { data: null, error: err };
  }
}

/**
 * حذف قيد وبنوده (مع حماية القيود المرحلة)
 */
export async function deleteJournalEntry(
  id: string
): Promise<{ success: boolean; error: any }> {
  try {
    const { data: entry, error: fetchError } = await supabase
      .from("journal_entries")
      .select("status")
      .eq("id", id)
      .single();

    if (fetchError) {
      console.error(`Error fetching journal [${id}] before delete:`, fetchError);
      return { success: false, error: fetchError };
    }

    if (entry?.status === "posted") {
      return {
        success: false,
        error: new Error("لا يمكن حذف قيد مُرحّل. استخدم قيداً عكسياً."),
      };
    }

    const { error: linesError } = await supabase
      .from("journal_lines")
      .delete()
      .eq("journal_id", id);

    if (linesError) {
      console.error(`Error deleting journal lines [${id}]:`, linesError);
      return { success: false, error: linesError };
    }

    const { error: entryError } = await supabase
      .from("journal_entries")
      .delete()
      .eq("id", id);

    if (entryError) {
      console.error(`Error deleting journal entry [${id}]:`, entryError);
      return { success: false, error: entryError };
    }

    return { success: true, error: null };
  } catch (err: any) {
    console.error("Unexpected error in deleteJournalEntry:", err);
    return { success: false, error: err };
  }
}

/**
 * تحديث حالة قيد (draft / approved / posted)
 */
export async function updateJournalEntryStatus(
  id: string,
  status: "draft" | "approved" | "posted"
): Promise<{ success: boolean; error: any }> {
  try {
    const { error } = await supabase
      .from("journal_entries")
      .update({ status })
      .eq("id", id);

    if (error) {
      console.error(`Error updating journal status [${id}]:`, error);
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (err: any) {
    console.error("Unexpected error in updateJournalEntryStatus:", err);
    return { success: false, error: err };
  }
}

export const journalService = {
  createJournalEntry,
  fetchJournalEntries,
  fetchJournalById,
  deleteJournalEntry,
  updateJournalEntryStatus,
};

export default journalService;
