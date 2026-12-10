import { supabase } from "../lib/supabaseClient";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * ✅ إنشاء عميل جديد
 * ⚠️ لا نرسل `id` لأنه نص محلي (cust-...) بينما DB يتوقع UUID
 * DB يولّد UUID تلقائياً، ونستخدم `code` كمعرّف منطقي
 */
export async function createCustomer(customer: any): Promise<{ data: any; error: any }> {
  try {
    const payload = {
      tenant_slug: customer.tenant_slug || customer.tenantSlug || "medo-tech",
      name: customer.nameAr || customer.name || "عميل جديد",
      phone: customer.phone || null,
      address: customer.address || customer.city || null,
      balance: Number(customer.currentBalance ?? customer.balance ?? 0),
      ...(customer.code ? { code: customer.code } : {}),
      // ❌ لا نرسل `id` — DB يولّده كـ uuid
    };

    console.log("📤 createCustomer payload →", payload);

    const { data, error } = await supabase
      .from("customers")
      .insert([payload])
      .select()
      .single();

    if (error) {
  console.warn("Error creating customer in Supabase:", error);
  return { data: null, error };
}
    console.log("✅ Customer created in Supabase:", data);
    return { data, error: null };
  } catch (err: any) {
    console.error("Unexpected error in createCustomer:", err);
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
      console.warn(`Error fetching customers for tenant [${tenantSlug}]:`, error);
      return { data: null, error };
    }

    return { data: data || [], error: null };
  } catch (err: any) {
    console.error("Unexpected error in fetchCustomers:", err);
    return { data: null, error: err };
  }
}

/**
 * ✅ تحديث عميل (يقبل UUID أو code)
 */
export async function updateCustomer(idOrCode: string, updates: any): Promise<{ data: any; error: any }> {
  try {
    const isUUID = UUID_REGEX.test(idOrCode);

    // نُنظف الحقول المرسلة (لا نرسل tenant_slug أو created_at)
    const { tenant_slug, created_at, ...cleanUpdates } = updates;

    const { data, error } = await supabase
      .from("customers")
      .update(cleanUpdates)
      .eq(isUUID ? "id" : "code", idOrCode)
      .select()
      .single();

    if (error) {
      console.warn(`Error updating customer [${idOrCode}]:`, error);
      return { data: null, error };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error("Unexpected error in updateCustomer:", err);
    return { data: null, error: err };
  }
}

/**
 * ✅ حذف عميل (يقبل UUID أو code)
 * الواجهة ترسل `cust-...` (ليس UUID)، لذا نحذف بـ `code`
 */
export async function deleteCustomer(idOrCode: string): Promise<{ data: any; error: any }> {
  try {
    const isUUID = UUID_REGEX.test(idOrCode);
    const column = isUUID ? "id" : "code";

    console.log(`🗑️ Deleting customer [${idOrCode}] by ${column}`);

    const { data, error } = await supabase
      .from("customers")
      .delete()
      .eq(column, idOrCode);

    if (error) {
      console.warn(`Error deleting customer [${idOrCode}]:`, error);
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
