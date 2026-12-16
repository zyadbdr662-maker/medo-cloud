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

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("column") || msg.includes("schema cache");
}

function generateUuidSafe(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function createJournalEntry(
  entryData: any,
  lines: any[] = []
): Promise<{ data: { entry: any; lines: any[] } | null; error: any }> {
  try {
    const tenantSlug = entryData.tenant_slug || entryData.tenantSlug || "medo-tech";
    const resolvedBranchId =
      entryData.branch_id || entryData.branchId || getUserDefaultBranchId(tenantSlug);

    const safeLines = Array.isArray(lines) ? lines : [];

    // التحقق من توازن القيد لكل فرع (Document Splitting: مجموع مدين - دائن لكل branch_id = صفر)
    if (safeLines.length > 0) {
      const branchSums = new Map<string, { debit: number; credit: number }>();
      for (const line of safeLines) {
        const lineBranch = String(
          line?.branch_id || line?.branchId || resolvedBranchId || "MAIN"
        );
        const cur = branchSums.get(lineBranch) || { debit: 0, credit: 0 };
        cur.debit += Number(line?.debit || 0);
        cur.credit += Number(line?.credit || 0);
        branchSums.set(lineBranch, cur);
      }
      for (const [bId, totals] of branchSums.entries()) {
        if (Math.abs(totals.debit - totals.credit) > 0.0001) {
          return {
            data: null,
            error: new Error(
              `القيد غير متوازن للفرع (${bId}): مجموع (مدين − دائن) يجب أن يساوي صفراً.`
            ),
          };
        }
      }
    }

    const basePayload = {
      tenant_slug: tenantSlug,
      entry_number: entryData.entry_number || entryData.entryNumber || "JE-0000",
      date: entryData.date || new Date().toISOString().slice(0, 10),
      description: entryData.description || "قيد يومية عام",
      total_debit: Number(entryData.total_debit || entryData.totalDebit || 0),
      total_credit: Number(entryData.total_credit || entryData.totalCredit || 0),
      status: (entryData.status || "POSTED").toLowerCase(),
      reference: entryData.reference || null,
      currency: entryData.currency || "YER_SANAA",
    };

    const payload = {
      ...basePayload,
      branch_id: resolvedBranchId,
    };

    let { data: entryResult, error: entryError } = await supabase
      .from("journal_entries")
      .insert([payload])
      .select()
      .maybeSingle();

    if (entryError && isMissingColumnError(entryError)) {
      console.warn("[journalService] branch_id column not found on journal_entries, retrying without branch_id:", entryError.message);
      const retryRes = await supabase
        .from("journal_entries")
        .insert([basePayload])
        .select()
        .maybeSingle();
      entryResult = retryRes.data;
      entryError = retryRes.error;
    }

    if (entryError || !entryResult) {
      console.error("Error inserting journal entry in Supabase:", entryError);
      return { data: null, error: entryError || new Error("تعذر إنشاء القيد") };
    }

    const journalId = entryResult.id;
    let insertedLines: any[] = [];

    if (safeLines.length > 0) {
      const linesBase = safeLines.map((line) => ({
        journal_id: journalId,
        account_code: line.account_code || line.accountCode || "",
        account_name: line.account_name || line.accountNameAr || line.accountName || "",
        debit: Number(line.debit || 0),
        credit: Number(line.credit || 0),
        description: line.description || line.memo || entryData.description || "",
      }));

      const linesWithBranch = linesBase.map((l, idx) => ({
        ...l,
        branch_id:
          safeLines[idx]?.branch_id || safeLines[idx]?.branchId || resolvedBranchId,
      }));

      let { data: linesData, error: linesError } = await supabase
        .from("journal_lines")
        .insert(linesWithBranch)
        .select();

      if (linesError && isMissingColumnError(linesError)) {
        console.warn("[journalService] branch_id column not found on journal_lines, retrying without branch_id:", linesError.message);
        const retryLines = await supabase
          .from("journal_lines")
          .insert(linesBase)
          .select();
        linesData = retryLines.data;
        linesError = retryLines.error;
      }

      if (linesError && /42P01|PGRST205|does not exist/i.test(String(linesError.code || linesError.message || ""))) {
        const entryLinesPayload = linesWithBranch.map((l) => ({
          id: generateUuidSafe(),
          tenant_slug: tenantSlug,
          journal_entry_id: journalId,
          account_code: l.account_code,
          account_name: l.account_name,
          debit: l.debit,
          credit: l.credit,
          description: l.description,
          branch_id: l.branch_id,
        }));
        const fallbackLines = await supabase
          .from("journal_entry_lines")
          .insert(entryLinesPayload)
          .select();
        linesData = fallbackLines.data;
        linesError = fallbackLines.error;
      }

      if (linesError) {
        console.error("Error inserting journal lines in Supabase:", linesError);
        return { data: { entry: entryResult, lines: [] }, error: linesError };
      }

      insertedLines = Array.isArray(linesData) ? linesData : [];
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
  tenantSlug: string,
  branchId?: string | null
): Promise<{ data: any[] | null; error: any }> {
  try {
    let query = supabase
      .from("journal_entries")
      .select("*")
      .eq("tenant_slug", tenantSlug);

    if (branchId) {
      query = query.eq("branch_id", branchId);
    }

    let { data, error } = await query.order("created_at", { ascending: false });

    if (error && branchId && isMissingColumnError(error)) {
      console.warn("[journalService] branch_id column not found on journal_entries, disabling branch filter:", error.message);
      const retry = await supabase
        .from("journal_entries")
        .select("*")
        .eq("tenant_slug", tenantSlug)
        .order("created_at", { ascending: false });
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error(`Error fetching journal entries for [${tenantSlug}]:`, error);
      return { data: [], error };
    }

    return { data: Array.isArray(data) ? data : [], error: null };
  } catch (err: any) {
    console.error("Unexpected error in fetchJournalEntries:", err);
    return { data: [], error: err };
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
