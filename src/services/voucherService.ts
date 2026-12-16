import { supabase } from "../lib/supabaseClient";
import { getUserDefaultBranchId } from "./branchAccountingService";

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("column") || msg.includes("schema cache");
}

export async function createVoucher(voucher: any): Promise<{ data: any; error: any }> {
  try {
    const tenantSlug = String(voucher.tenant_slug || voucher.tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
    const branchId = voucher.branch_id || voucher.branchId || getUserDefaultBranchId(tenantSlug);
    const voucherNumber = voucher.voucherNumber || voucher.number || "VCH-0000";
    const voucherType = voucher.documentType || voucher.type || "RECEIPT";
    const voucherDate = voucher.date || new Date().toISOString().slice(0, 10);
    const partyName = voucher.beneficiaryOrPayer || voucher.partyName || "غير محدد";
    const amountVal = Number(voucher.amount || 0);
    const paymentMethodVal = voucher.paymentMethod || "CASH";
    const notesVal = voucher.notes || voucher.description || "سند مالي";

    const primaryPayload = {
      tenant_slug: tenantSlug,
      branch_id: branchId,
      voucher_number: voucherNumber,
      voucher_type: voucherType,
      date: voucherDate,
      party_name: partyName,
      amount: amountVal,
      payment_method: paymentMethodVal,
      description: notesVal,
      status: voucher.status || "POSTED",
    };

    let { data, error } = await supabase.from("vouchers").insert([primaryPayload]).select().single();

    if (error && isMissingColumnError(error)) {
      const schemaCompatPayload: Record<string, any> = {
        ...(voucher.id ? { id: String(voucher.id) } : {}),
        tenant_slug: tenantSlug,
        branch_id: branchId,
        voucher_number: voucherNumber,
        type: voucherType,
        date: voucherDate,
        amount: amountVal,
        currency: voucher.currency || "YER_SANAA",
        payment_method: paymentMethodVal,
        notes: `${partyName ? `[${partyName}] ` : ""}${notesVal}`,
      };
      const retry = await supabase.from("vouchers").insert([schemaCompatPayload]).select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("خطأ الحفظ (createVoucher):", error);
      return { data: null, error };
    }
    return { data, error: null };
  } catch (err: any) {
    console.error("خطأ الحفظ (createVoucher):", err);
    return { data: null, error: err };
  }
}

export async function fetchVouchers(tenantSlug: string): Promise<{ data: any[] | null; error: any }> {
  try {
    const { data, error } = await supabase
      .from("vouchers")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: false });
    if (error) return { data: null, error };
    return { data: data || [], error: null };
  } catch (err: any) {
    return { data: null, error: err };
  }
}

export const voucherService = {
  createVoucher,
  fetchVouchers,
};
