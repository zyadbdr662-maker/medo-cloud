import { supabase } from "../lib/supabaseClient";
import { getUserDefaultBranchId } from "./branchAccountingService";

/**
 * ============================================================
 * 📁 الملف: src/services/invoiceService.ts
 * الوظيفة: طبقة خدمات الفواتير (Invoices) وبنودها في Supabase
 * الجداول:
 *   - public.invoices (id, tenant_slug, customer_id, invoice_number, date, due_date, total_amount, status, payment_method, notes, created_at)
 *   - public.invoice_items (id, invoice_id, description, quantity, unit_price, total, created_at)
 * ============================================================
 */

export interface InvoiceInput {
  id?: string;
  tenant_slug: string;
  customer_id?: string | null;
  invoice_number: string;
  date: string;
  due_date?: string | null;
  total_amount: number;
  status?: "draft" | "issued" | "paid" | "partially_paid" | "cancelled" | string;
  payment_method?: string | null;
  notes?: string | null;
  created_at?: string;
  [key: string]: any;
}

export interface InvoiceItemInput {
  id?: string;
  invoice_id?: string;
  product_id?: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
  created_at?: string;
  [key: string]: any;
}

export interface InvoiceWithItems extends InvoiceInput {
  items: InvoiceItemInput[];
}

/**
 * إنشاء فاتورة جديدة مع بنودها في عملية متكاملة
 * 1. إدراج الفاتورة في جدول invoices والحصول على المعرف (id)
 * 2. إدراج البنود في جدول invoice_items وربطها بالمعرف invoice_id
 */
export async function createInvoice(
  invoice: any,
  items: any[] = []
): Promise<{ data: { invoice: any; items: any[] } | null; error: any }> {
  try {
    // تجهيز وتنظيف بيانات الفاتورة قبل الإدخال لتفادي أخطاء 400 Bad Request
    const invoicePayload = { ...invoice };

    // إذا كان customer_id فارغاً أو طوله أقل من 36 حرفاً، اجعله null
    if (
      !invoicePayload.customer_id ||
      typeof invoicePayload.customer_id !== "string" ||
      invoicePayload.customer_id.trim().length < 36
    ) {
      invoicePayload.customer_id = null;
    }

    // إذا كان due_date فارغاً، اجعله null
    if (
      !invoicePayload.due_date ||
      (typeof invoicePayload.due_date === "string" && invoicePayload.due_date.trim() === "")
    ) {
      invoicePayload.due_date = null;
    }

    // تأكد من وجود tenant_slug وتحويل total_amount إلى Number وإرفاق branch_id الافتراضي للمستخدم
    invoicePayload.tenant_slug =
      String(invoicePayload.tenant_slug || invoicePayload.tenantSlug || "").trim().toLowerCase() ||
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")?.trim().toLowerCase()) ||
      "medo-tech";
    invoicePayload.total_amount = Number(invoicePayload.total_amount || 0);
    invoicePayload.branch_id =
      invoicePayload.branch_id ||
      invoicePayload.branchId ||
      getUserDefaultBranchId(invoicePayload.tenant_slug);

    // منع إنشاء صف فارغ في جدول invoices قبل توفر بنود وقيمة أكبر من صفر
    if (!Array.isArray(items) || items.length === 0 || invoicePayload.total_amount <= 0) {
      return {
        data: null,
        error: new Error("لا يمكن حفظ فاتورة فارغة: يجب إضافة صنف واحد على الأقل وبقيمة إجمالية أكبر من صفر."),
      };
    }

    console.log("Payload being sent to Supabase:", invoicePayload);

    // 1. إدراج الفاتورة الأساسية
    const { data: invoiceData, error: invoiceError } = await supabase
      .from("invoices")
      .insert([invoicePayload])
      .select()
      .single();

    if (invoiceError) {
      console.error("خطأ الحفظ (Invoice Insert Error):", invoiceError);
      return { data: null, error: invoiceError };
    }

    const invoiceId = invoiceData.id;

    // 2. إذا كانت هناك بنود، نقوم بربطها بالفاتورة وإدراجها
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let insertedItems: any[] = [];
    if (items && items.length > 0) {
      const itemsToInsert = items.map((item) => {
        const rawProductId = item.product_id || item.inventoryItemId || item.id || null;
        const productId =
          typeof rawProductId === "string" && uuidRegex.test(rawProductId.trim())
            ? rawProductId.trim()
            : null;
        return {
          ...item,
          invoice_id: invoiceId,
          product_id: productId,
        };
      });

      const { data: itemsData, error: itemsError } = await supabase
        .from("invoice_items")
        .insert(itemsToInsert)
        .select();

      if (itemsError) {
        console.error("Error inserting invoice items in Supabase:", itemsError);
        return {
          data: { invoice: invoiceData, items: [] },
          error: itemsError,
        };
      }

      insertedItems = itemsData || [];
    }

    return {
      data: {
        invoice: invoiceData,
        items: insertedItems,
      },
      error: null,
    };
  } catch (err: any) {
    console.error("Unexpected error in createInvoice:", err);
    return { data: null, error: err };
  }
}

/**
 * جلب جميع الفواتير الخاصة بمنشأة محددة من جدول invoices
 */
export async function fetchInvoices(
  tenantSlug: string
): Promise<{ data: any[] | null; error: any }> {
  try {
    const { data, error } = await supabase
      .from("invoices")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(`Error fetching invoices for tenant [${tenantSlug}]:`, error);
      return { data: null, error };
    }

    return { data: data || [], error: null };
  } catch (err: any) {
    console.error("Unexpected error in fetchInvoices:", err);
    return { data: null, error: err };
  }
}

/**
 * جلب تفاصيل فاتورة محددة مع جميع بنودها من الجدولين
 */
export async function fetchInvoiceById(
  id: string,
  tenantSlug?: string
): Promise<{ data: { invoice: any; items: any[] } | null; error: any }> {
  try {
    // 1. جلب الفاتورة الأساسية
    const activeSlug =
      String(tenantSlug || "").trim().toLowerCase() ||
      (typeof window !== "undefined"
        ? localStorage.getItem("medo_active_tenant_slug")?.trim().toLowerCase() || ""
        : "");
    let invoiceQuery = supabase
      .from("invoices")
      .select("*")
      .eq("id", id);
    if (activeSlug) {
      invoiceQuery = invoiceQuery.eq("tenant_slug", activeSlug);
    }
    const { data: invoiceData, error: invoiceError } = await invoiceQuery.single();

    if (invoiceError) {
      console.error(`Error fetching invoice with ID [${id}]:`, invoiceError);
      return { data: null, error: invoiceError };
    }

    // 2. جلب بنود الفاتورة المرتبطة
    const { data: itemsData, error: itemsError } = await supabase
      .from("invoice_items")
      .select("*")
      .eq("invoice_id", id)
      .order("created_at", { ascending: true });

    if (itemsError) {
      console.error(`Error fetching items for invoice [${id}]:`, itemsError);
      return {
        data: {
          invoice: invoiceData,
          items: [],
        },
        error: itemsError,
      };
    }

    return {
      data: {
        invoice: invoiceData,
        items: itemsData || [],
      },
      error: null,
    };
  } catch (err: any) {
    console.error("Unexpected error in fetchInvoiceById:", err);
    return { data: null, error: err };
  }
}

// تصدير موحد لخدمة الفواتير
export const invoiceService = {
  createInvoice,
  fetchInvoices,
  fetchInvoiceById,
};

export default invoiceService;
