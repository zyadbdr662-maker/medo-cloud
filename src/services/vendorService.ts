import { supabase } from "../lib/supabaseClient";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function createVendor(vendor: any): Promise<{ data: any; error: any }> {
  try {
    const activeSlug = String(vendor.tenant_slug || vendor.tenantSlug || "medo-tech").trim().toLowerCase() || "medo-tech";
    const payload = {
      tenant_slug: activeSlug,
      name: String(vendor.nameAr || vendor.name || "").trim() || "مورد جديد",
      phone: vendor.phone || null,
      address: vendor.address || vendor.city || null,
      balance: Number(vendor.currentBalance ?? vendor.balance ?? 0),
      ...(vendor.code ? { code: vendor.code } : {}),
    };

    console.log("📤 createVendor payload →", payload);

    const { data, error } = await supabase
      .from("vendors")
      .insert([payload])
      .select()
      .single();

    if (error) {
      console.error("خطأ الحفظ (createVendor):", error);
      return { data: null, error: new Error(error.message || error.details || "خطأ غير معروف") };
    }

    return { data, error: null };
  } catch (err: any) {
    console.error("خطأ الحفظ (createVendor):", err);
    return { data: null, error: err };
  }
}

export async function fetchVendors(tenantSlug: string): Promise<{ data: any[] | null; error: any }> {
  try {
    const { data, error } = await supabase
      .from("vendors")
      .select("*")
      .eq("tenant_slug", tenantSlug);

    if (error) return { data: null, error };
    return { data: data || [], error: null };
  } catch (err: any) {
    return { data: null, error: err };
  }
}

export async function deleteVendor(idOrCode: string, tenantSlug?: string): Promise<{ data: any; error: any }> {
  try {
    // إذا كان النص UUID نحذف بالـ id، وإذا كان (VEND-0001) نحذف بالـ code
    const isUUID = UUID_REGEX.test(idOrCode);
    const column = isUUID ? "id" : "code";
    const cleanSlug = String(tenantSlug || "").trim().toLowerCase();

    console.log(`🗑️ Deleting vendor [${idOrCode}] by ${column}`);

    let query = supabase
      .from("vendors")
      .delete()
      .eq(column, idOrCode);
    if (cleanSlug) {
      query = query.eq("tenant_slug", cleanSlug);
    }

    const { data, error } = await query;

    if (error) {
      console.error("❌ Vendor Delete Error:", error);
      return { data: null, error: new Error(error.message || "فشل الحذف") };
    }
    return { data, error: null };
  } catch (err: any) {
    return { data: null, error: err };
  }
}

export const vendorService = {
  createVendor,
  fetchVendors,
  deleteVendor,
};

export default vendorService;
