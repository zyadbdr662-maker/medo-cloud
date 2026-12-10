import { supabase } from "../lib/supabaseClient";
import { getUserDefaultBranchId } from "./branchAccountingService";

export async function createVoucher(voucher: any): Promise<{ data: any; error: any }> {
  try {
    const tenantSlug = voucher.tenant_slug || voucher.tenantSlug || "medo-tech";
    const payload = {
      tenant_slug: tenantSlug,
      branch_id: voucher.branch_id || voucher.branchId || getUserDefaultBranchId(tenantSlug),
      voucher_number: voucher.voucherNumber || voucher.number || "VCH-0000",
      voucher_type: voucher.documentType || voucher.type || "RECEIPT",
      date: voucher.date || new Date().toISOString().slice(0, 10),
      party_name: voucher.beneficiaryOrPayer || voucher.partyName || "غير محدد",
      amount: Number(voucher.amount || 0),
      payment_method: voucher.paymentMethod || "CASH",
      description: voucher.notes || voucher.description || "سند مالي",
      status: voucher.status || "POSTED",
    };

    const { data, error } = await supabase.from("vouchers").insert([payload]).select().single();
    if (error) return { data: null, error };
    return { data, error: null };
  } catch (err: any) {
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
