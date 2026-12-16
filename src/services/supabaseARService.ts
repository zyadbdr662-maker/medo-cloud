/**
 * 📁 src/services/supabaseARService.ts
 * خدمة مزامنة وحدة العملاء والذمم مع Supabase
 */

import { supabase } from "../lib/supabaseClient";
import { Customer, Invoice, Voucher } from "../types/erp";

// ============================================================
// 🟢 العملاء (Customers)
// ============================================================

const CREDIT_HOLD_STORAGE_PREFIX = "medo_customer_credit_hold_";

function getLocalCreditHoldMap(tenantSlug: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`${CREDIT_HOLD_STORAGE_PREFIX}${tenantSlug}`);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function setLocalCreditHold(tenantSlug: string, customerId: string, creditHold: boolean) {
  if (typeof window === "undefined" || !customerId) return;
  try {
    const current = getLocalCreditHoldMap(tenantSlug);
    current[customerId] = creditHold;
    localStorage.setItem(`${CREDIT_HOLD_STORAGE_PREFIX}${tenantSlug}`, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

export async function fetchCustomers(tenantSlug: string): Promise<Customer[]> {
  try {
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[SupabaseAR] fetchCustomers error:", error);
      return [];
    }
    if (!data) return [];

    const localHoldMap = getLocalCreditHoldMap(tenantSlug);

    return data.map((row: any) => ({
      id: row.id,
      code: row.code || "",
      nameAr: row.name_ar || "",
      nameEn: row.name_en || "",
      phone: row.phone || "",
      city: row.city || "",
      address: row.address || "",
      creditLimit: Number(row.credit_limit) || 0,
      creditHold: Boolean(row.credit_hold ?? localHoldMap[row.id] ?? false),
      openingBalance: Number(row.opening_balance) || 0,
      currentBalance: Number(row.current_balance) || 0,
      glAccountId: row.gl_account_id || "",
      status: row.status || "ACTIVE",
      currency: row.currency || "YER_SANAA",
    } as Customer));
  } catch (err) {
    console.error("[SupabaseAR] fetchCustomers failed:", err);
    return [];
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUuid(val: unknown): val is string {
  return typeof val === "string" && UUID_REGEX.test(val.trim());
}

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("column") || msg.includes("schema cache");
}

function buildCustomerPayloads(customer: Customer, tenantSlug: string, includeId: boolean) {
  const isCreditHold = Boolean((customer as any).creditHold ?? (customer as any).credit_hold);
  const hasValidUuid = isValidUuid(customer.id);
  const logicalCode = (customer as any).code || (!hasValidUuid ? customer.id : "");
  const resolvedName = String(customer.nameAr || (customer as any).name || "").trim() || "عميل جديد";
  const loyaltyPoints = Number((customer as any).loyalty_points ?? (customer as any).loyaltyPoints ?? 0) || 0;

  const corePayload: Record<string, any> = {
    ...(includeId ? { id: customer.id } : {}),
    tenant_slug: tenantSlug,
    name_ar: resolvedName,
    name_en: customer.nameEn || "",
    code: logicalCode,
    phone: customer.phone || "",
    city: (customer as any).city || "",
    address: customer.address || "",
    credit_limit: Number(customer.creditLimit) || 0,
    opening_balance: Number(customer.openingBalance) || 0,
    current_balance: Number(customer.currentBalance) || 0,
    gl_account_id: (customer as any).glAccountId || "",
    status: customer.status || "ACTIVE",
    currency: customer.currency || "YER_SANAA",
    updated_at: new Date().toISOString(),
  };

  const extendedPayload: Record<string, any> = {
    ...corePayload,
    name: resolvedName,
    loyalty_points: loyaltyPoints,
    credit_hold: isCreditHold,
  };

  const compatPayloadWithoutHold: Record<string, any> = {
    ...corePayload,
    name: resolvedName,
    loyalty_points: loyaltyPoints,
  };

  return { isCreditHold, logicalCode, corePayload, extendedPayload, compatPayloadWithoutHold };
}

export async function upsertCustomerStrict(
  customer: Customer,
  tenantSlug: string
): Promise<{ ok: boolean; error: string | null }> {
  const cleanSlug = String(tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
  const hasValidUuid = isValidUuid(customer.id);
  const { isCreditHold, logicalCode, corePayload, extendedPayload, compatPayloadWithoutHold } =
    buildCustomerPayloads(customer, cleanSlug, hasValidUuid);

  setLocalCreditHold(cleanSlug, customer.id, isCreditHold);

  try {
    if (hasValidUuid) {
      let { error } = await supabase
        .from("customers")
        .upsert(extendedPayload, { onConflict: "id" });

      if (error && isMissingColumnError(error)) {
        const retry1 = await supabase.from("customers").upsert(compatPayloadWithoutHold, { onConflict: "id" });
        error = retry1.error;
        if (error && isMissingColumnError(error)) {
          const retry2 = await supabase.from("customers").upsert(corePayload, { onConflict: "id" });
          error = retry2.error;
        }
      }

      if (error) {
        console.error("خطأ الحفظ ([SupabaseAR] upsertCustomerStrict):", error);
        return { ok: false, error: error.message || "فشل حفظ العميل في قاعدة البيانات" };
      }
      return { ok: true, error: null };
    }

    // Legacy non-UUID ID (e.g. cust-... or cust-imp-...): match by code within tenant or insert letting DB generate UUID
    const { data: existing, error: lookupErr } = logicalCode
      ? await supabase
          .from("customers")
          .select("id")
          .eq("tenant_slug", cleanSlug)
          .eq("code", logicalCode)
          .maybeSingle()
      : { data: null, error: null };

    if (lookupErr) {
      console.error("خطأ التحقق من العميل ([SupabaseAR]):", lookupErr);
      return { ok: false, error: lookupErr.message || "تعذر التحقق من سجل العميل" };
    }

    let error: any = null;
    if (existing?.id) {
      const res = await supabase
        .from("customers")
        .update(extendedPayload)
        .eq("id", existing.id)
        .eq("tenant_slug", cleanSlug);
      error = res.error;
      if (error && isMissingColumnError(error)) {
        const retry1 = await supabase
          .from("customers")
          .update(compatPayloadWithoutHold)
          .eq("id", existing.id)
          .eq("tenant_slug", cleanSlug);
        error = retry1.error;
        if (error && isMissingColumnError(error)) {
          const retry2 = await supabase
            .from("customers")
            .update(corePayload)
            .eq("id", existing.id)
            .eq("tenant_slug", cleanSlug);
          error = retry2.error;
        }
      }
    } else {
      const res = await supabase.from("customers").insert([extendedPayload]);
      error = res.error;
      if (error && isMissingColumnError(error)) {
        const retry1 = await supabase.from("customers").insert([compatPayloadWithoutHold]);
        error = retry1.error;
        if (error && isMissingColumnError(error)) {
          const retry2 = await supabase.from("customers").insert([corePayload]);
          error = retry2.error;
        }
      }
    }

    if (error) {
      console.error("خطأ الحفظ ([SupabaseAR] upsertCustomerStrict):", error);
      return { ok: false, error: error.message || "فشل حفظ العميل في قاعدة البيانات" };
    }
    return { ok: true, error: null };
  } catch (err: any) {
    console.error("خطأ الحفظ ([SupabaseAR] upsertCustomerStrict failed):", err);
    return { ok: false, error: err?.message || "خطأ غير متوقع أثناء حفظ العميل" };
  }
}

export async function upsertCustomer(customer: Customer, tenantSlug: string): Promise<boolean> {
  const res = await upsertCustomerStrict(customer, tenantSlug);
  return res.ok;
}

export async function bulkUpsertCustomersStrict(
  customers: Customer[],
  tenantSlug: string
): Promise<{ ok: boolean; error: string | null }> {
  const cleanSlug = String(tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
  try {
    customers.forEach((c) => {
      setLocalCreditHold(cleanSlug, c.id, Boolean((c as any).creditHold ?? (c as any).credit_hold));
    });

    const uuidCustomers = customers.filter((c) => isValidUuid(c.id));
    const nonUuidCustomers = customers.filter((c) => !isValidUuid(c.id));

    if (uuidCustomers.length > 0) {
      const built = uuidCustomers.map((c) => buildCustomerPayloads(c, cleanSlug, true));
      let { error } = await supabase
        .from("customers")
        .upsert(built.map((b) => b.extendedPayload), { onConflict: "id" });

      if (error && isMissingColumnError(error)) {
        const retry1 = await supabase
          .from("customers")
          .upsert(built.map((b) => b.compatPayloadWithoutHold), { onConflict: "id" });
        error = retry1.error;
        if (error && isMissingColumnError(error)) {
          const retry2 = await supabase
            .from("customers")
            .upsert(built.map((b) => b.corePayload), { onConflict: "id" });
          error = retry2.error;
        }
      }
      if (error) {
        console.error("خطأ الحفظ ([SupabaseAR] bulkUpsertCustomersStrict):", error);
        return { ok: false, error: error.message || "فشل حفظ دفعة العملاء" };
      }
    }

    if (nonUuidCustomers.length > 0) {
      const built = nonUuidCustomers.map((c) => buildCustomerPayloads(c, cleanSlug, false));
      let { error } = await supabase.from("customers").insert(built.map((b) => b.extendedPayload));
      if (error && isMissingColumnError(error)) {
        const retry1 = await supabase.from("customers").insert(built.map((b) => b.compatPayloadWithoutHold));
        error = retry1.error;
        if (error && isMissingColumnError(error)) {
          const retry2 = await supabase.from("customers").insert(built.map((b) => b.corePayload));
          error = retry2.error;
        }
      }
      if (error) {
        console.error("خطأ الحفظ ([SupabaseAR] bulkUpsertCustomersStrict legacy insert):", error);
        return { ok: false, error: error.message || "فشل استيراد العملاء" };
      }
    }

    return { ok: true, error: null };
  } catch (err: any) {
    console.error("خطأ الحفظ ([SupabaseAR] bulkUpsertCustomersStrict failed):", err);
    return { ok: false, error: err?.message || "خطأ غير متوقع أثناء حفظ العملاء" };
  }
}

export async function bulkUpsertCustomers(customers: Customer[], tenantSlug: string): Promise<boolean> {
  const res = await bulkUpsertCustomersStrict(customers, tenantSlug);
  return res.ok;
}

export async function deleteCustomer(id: string, tenantSlug: string): Promise<boolean> {
  try {
    const column = isValidUuid(id) ? "id" : "code";
    const { error } = await supabase.from("customers").delete().eq(column, id).eq("tenant_slug", tenantSlug);
    return !error;
  } catch { return false; }
}

// ============================================================
// 🟢 الفواتير (Invoices)
// ============================================================

export async function fetchInvoices(tenantSlug: string): Promise<Invoice[]> {
  try {
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: true });

    if (error) { console.error("[SupabaseAR] fetchInvoices error:", error); return []; }
    if (!data) return [];

    return data.map((row: any) => ({
      id: row.id,
      invoiceNumber: row.invoice_number || "",
      customerId: row.customer_id || "",
      customerName: row.customer_name || "",
      type: row.type || "SALES",
      date: row.date,
      totalAmount: Number(row.total_amount) || 0,
      paidAmount: Number(row.paid_amount) || 0,
      remainingAmount: Number(row.remaining_amount) || 0,
      status: row.status || "UNPAID",
      currency: row.currency || "YER_SANAA",
      notes: row.notes || "",
      reason: row.reason || "",
    } as any));
  } catch (err) {
    console.error("[SupabaseAR] fetchInvoices failed:", err);
    return [];
  }
}

export async function upsertInvoice(invoice: Invoice, tenantSlug: string): Promise<boolean> {
  try {
    const payload: Record<string, any> = {
      ...(isValidUuid(invoice.id) ? { id: invoice.id } : {}),
      tenant_slug: tenantSlug,
      invoice_number: invoice.invoiceNumber,
      customer_id: isValidUuid(invoice.customerId) ? invoice.customerId : null,
      customer_name: (invoice as any).customerName || "",
      type: invoice.type,
      date: invoice.date,
      total_amount: invoice.totalAmount || 0,
      paid_amount: invoice.paidAmount || 0,
      remaining_amount: invoice.remainingAmount || 0,
      status: invoice.status,
      currency: invoice.currency,
      notes: invoice.notes || "",
      reason: (invoice as any).reason || "",
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("invoices").upsert(payload);
    if (error) { console.error("[SupabaseAR] upsertInvoice error:", error); return false; }
    return true;
  } catch (err) {
    console.error("[SupabaseAR] upsertInvoice failed:", err);
    return false;
  }
}

export async function bulkUpsertInvoices(invoices: Invoice[], tenantSlug: string): Promise<boolean> {
  try {
    const rows = invoices.map(i => ({
      ...(isValidUuid(i.id) ? { id: i.id } : {}),
      tenant_slug: tenantSlug,
      invoice_number: i.invoiceNumber,
      customer_id: isValidUuid(i.customerId) ? i.customerId : null,
      customer_name: (i as any).customerName || "",
      type: i.type,
      date: i.date,
      total_amount: i.totalAmount || 0,
      paid_amount: i.paidAmount || 0,
      remaining_amount: i.remainingAmount || 0,
      status: i.status,
      currency: i.currency,
      notes: i.notes || "",
      reason: (i as any).reason || "",
      updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from("invoices").upsert(rows);
    if (error) { console.error("[SupabaseAR] bulkUpsertInvoices error:", error); return false; }
    return true;
  } catch { return false; }
}

export async function deleteInvoice(id: string, tenantSlug: string): Promise<boolean> {
  try {
    const { error } = await supabase.from("invoices").delete().eq("id", id).eq("tenant_slug", tenantSlug);
    return !error;
  } catch { return false; }
}

// ============================================================
// 🟢 السندات (Vouchers) - تشمل الشيكات والحوالات والمحافظ
// ============================================================

export async function fetchVouchers(tenantSlug: string): Promise<Voucher[]> {
  try {
    const { data, error } = await supabase
      .from("vouchers")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: true });

    if (error) { console.error("[SupabaseAR] fetchVouchers error:", error); return []; }
    if (!data) return [];

    return data.map((row: any) => ({
      id: row.id,
      voucherNumber: row.voucher_number || "",
      customerId: row.customer_id || "",
      type: row.type,
      date: row.date,
      amount: Number(row.amount) || 0,
      currency: row.currency || "YER_SANAA",
      paymentMethod: row.payment_method || "",
      notes: row.notes || "",
      checkType: row.check_type || "",
      checkStatus: row.check_status || "",
      bank: row.bank || "",
      exchangeName: row.exchange_name || "",
      senderName: row.sender_name || "",
      transferStatus: row.transfer_status || "",
      walletType: row.wallet_type || "",
      walletNumber: row.wallet_number || "",
      holderName: row.holder_name || "",
      walletStatus: row.wallet_status || "",
      allocations: row.allocations || [],
    } as any));
  } catch (err) {
    console.error("[SupabaseAR] fetchVouchers failed:", err);
    return [];
  }
}

export async function upsertVoucher(voucher: Voucher, tenantSlug: string): Promise<boolean> {
  try {
    const { error } = await supabase.from("vouchers").upsert({
      id: voucher.id,
      tenant_slug: tenantSlug,
      voucher_number: voucher.voucherNumber,
      customer_id: voucher.customerId,
      type: voucher.type,
      date: voucher.date,
      amount: voucher.amount || 0,
      currency: voucher.currency,
      payment_method: voucher.paymentMethod || "",
      notes: voucher.notes || "",
      check_type: (voucher as any).checkType || "",
      check_status: (voucher as any).checkStatus || "",
      bank: (voucher as any).bank || "",
      exchange_name: (voucher as any).exchangeName || "",
      sender_name: (voucher as any).senderName || "",
      transfer_status: (voucher as any).transferStatus || "",
      wallet_type: (voucher as any).walletType || "",
      wallet_number: (voucher as any).walletNumber || "",
      holder_name: (voucher as any).holderName || "",
      wallet_status: (voucher as any).walletStatus || "",
      allocations: (voucher as any).allocations || [],
      updated_at: new Date().toISOString(),
    });
    if (error) { console.error("[SupabaseAR] upsertVoucher error:", error); return false; }
    return true;
  } catch (err) {
    console.error("[SupabaseAR] upsertVoucher failed:", err);
    return false;
  }
}

export async function bulkUpsertVouchers(vouchers: Voucher[], tenantSlug: string): Promise<boolean> {
  try {
    const rows = vouchers.map(v => ({
      id: v.id, tenant_slug: tenantSlug, voucher_number: v.voucherNumber,
      customer_id: v.customerId, type: v.type, date: v.date, amount: v.amount || 0,
      currency: v.currency, payment_method: v.paymentMethod || "", notes: v.notes || "",
      check_type: (v as any).checkType || "", check_status: (v as any).checkStatus || "",
      bank: (v as any).bank || "", exchange_name: (v as any).exchangeName || "",
      sender_name: (v as any).senderName || "", transfer_status: (v as any).transferStatus || "",
      wallet_type: (v as any).walletType || "", wallet_number: (v as any).walletNumber || "",
      holder_name: (v as any).holderName || "", wallet_status: (v as any).walletStatus || "",
      allocations: (v as any).allocations || [], updated_at: new Date().toISOString(),
    }));
    const { error } = await supabase.from("vouchers").upsert(rows);
    if (error) { console.error("[SupabaseAR] bulkUpsertVouchers error:", error); return false; }
    return true;
  } catch { return false; }
}

export async function deleteVoucher(id: string, tenantSlug: string): Promise<boolean> {
  try {
    const { error } = await supabase.from("vouchers").delete().eq("id", id).eq("tenant_slug", tenantSlug);
    return !error;
  } catch { return false; }
}

// ============================================================
// 🟢 سجلات التواصل (Communications)
// ============================================================

export async function fetchCommunications(tenantSlug: string): Promise<any[]> {
  try {
    const { data, error } = await supabase
      .from("customer_communications")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("date", { ascending: false });

    if (error) { console.error("[SupabaseAR] fetchCommunications error:", error); return []; }
    if (!data) return [];

    return data.map((row: any) => ({
      id: row.id,
      customerId: row.customer_id,
      customerName: row.customer_name,
      type: row.type,
      date: row.date,
      summary: row.summary,
      nextFollowUp: row.next_follow_up,
      createdBy: row.created_by,
    }));
  } catch { return []; }
}

export async function upsertCommunication(log: any, tenantSlug: string): Promise<boolean> {
  try {
    const { error } = await supabase.from("customer_communications").upsert({
      id: log.id,
      tenant_slug: tenantSlug,
      customer_id: log.customerId,
      customer_name: log.customerName,
      type: log.type,
      date: log.date,
      summary: log.summary,
      next_follow_up: log.nextFollowUp || null,
      created_by: log.createdBy,
    });
    return !error;
  } catch { return false; }
}

export async function deleteCommunication(id: string, tenantSlug: string): Promise<boolean> {
  try {
    const { error } = await supabase.from("customer_communications").delete().eq("id", id).eq("tenant_slug", tenantSlug);
    return !error;
  } catch { return false; }
}
