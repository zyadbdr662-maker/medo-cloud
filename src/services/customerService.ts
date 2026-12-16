import { supabase } from "../lib/supabaseClient";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return code === "42703" || code === "PGRST204" || msg.includes("column") || msg.includes("schema cache");
}

/**
 * ✅ إنشاء عميل جديد
 * ⚠️ لا نرسل `id` لأنه نص محلي (cust-...) بينما DB يتوقع UUID
 * DB يولّد UUID تلقائياً، ونستخدم `code` كمعرّف منطقي
 */
export async function createCustomer(customer: any): Promise<{ data: any; error: any }> {
  try {
    const activeSlug = String(customer.tenant_slug || customer.tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
    const resolvedName = String(customer.nameAr || customer.name || "").trim() || "عميل جديد";
    const basePayload: Record<string, any> = {
      tenant_slug: activeSlug,
      name: resolvedName,
      phone: customer.phone || null,
      address: customer.address || customer.city || null,
      balance: Number(customer.currentBalance ?? customer.balance ?? 0),
      ...(customer.code ? { code: customer.code } : {}),
    };
    const fullPayload: Record<string, any> = {
      ...basePayload,
      loyalty_points: Number(customer.loyalty_points ?? customer.loyaltyPoints ?? 0) || 0,
    };

    console.log("📤 createCustomer payload →", fullPayload);

    let { data, error } = await supabase
      .from("customers")
      .insert([fullPayload])
      .select()
      .single();

    if (error && isMissingColumnError(error)) {
      const retry = await supabase
        .from("customers")
        .insert([basePayload])
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("خطأ الحفظ (createCustomer):", error);
      return { data: null, error };
    }
    console.log("✅ Customer created in Supabase:", data);
    return { data, error: null };
  } catch (err: any) {
    console.error("خطأ الحفظ غير المتوقع (createCustomer):", err);
    return { data: null, error: err };
  }
}

/**
 * ✅ جلب كل عملاء المنشأة
 */
export async function fetchCustomers(tenantSlug: string): Promise<{ data: any[] | null; error: any }> {
  try {
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("tenant_slug", tenantSlug);

    if (error) {
      console.error(`خطأ جلب العملاء للمنشأة [${tenantSlug}]:`, error);
      return { data: null, error };
    }

    return { data: data || [], error: null };
  } catch (err: any) {
    console.error("Unexpected error in fetchCustomers:", err);
    return { data: null, error: err };
  }
}

/**
 * ✅ تحديث عميل (يقبل UUID أو code) مع عزل المنشأة
 */
export async function updateCustomer(
  idOrCode: string,
  updates: any,
  tenantSlug?: string
): Promise<{ data: any; error: any }> {
  try {
    const isUUID = UUID_REGEX.test(idOrCode);
    const resolvedSlug = String(tenantSlug || updates?.tenant_slug || updates?.tenantSlug || "").trim().toLowerCase();

    // نُنظف الحقول المرسلة (لا نرسل tenant_slug أو created_at)
    const { tenant_slug, tenantSlug: _ignoredSlug, created_at, ...cleanUpdates } = updates;

    let query = supabase
      .from("customers")
      .update(cleanUpdates)
      .eq(isUUID ? "id" : "code", idOrCode);
    if (resolvedSlug) {
      query = query.eq("tenant_slug", resolvedSlug);
    }

    const { data, error } = await query.select().single();

    if (error) {
      console.error(`خطأ الحفظ (updateCustomer ${idOrCode}):`, error);
      return { data: null, error };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error("Unexpected error in updateCustomer:", err);
    return { data: null, error: err };
  }
}

/**
 * ✅ حذف عميل (يقبل UUID أو code) مع عزل المنشأة
 */
export async function deleteCustomer(idOrCode: string, tenantSlug?: string): Promise<{ data: any; error: any }> {
  try {
    const isUUID = UUID_REGEX.test(idOrCode);
    const column = isUUID ? "id" : "code";
    const resolvedSlug = String(tenantSlug || "").trim().toLowerCase();

    console.log(`🗑️ Deleting customer [${idOrCode}] by ${column}`);

    let query = supabase
      .from("customers")
      .delete()
      .eq(column, idOrCode);
    if (resolvedSlug) {
      query = query.eq("tenant_slug", resolvedSlug);
    }

    const { data, error } = await query;

    if (error) {
      console.error(`خطأ الحذف (deleteCustomer ${idOrCode}):`, error);
      return { data: null, error };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error("Unexpected error in deleteCustomer:", err);
    return { data: null, error: err };
  }
}

export const customerService = {
  createCustomer,
  fetchCustomers,
  updateCustomer,
  deleteCustomer,
};

export default customerService;
