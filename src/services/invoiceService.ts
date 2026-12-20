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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function isMissingColumnError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("column") ||
    msg.includes("schema cache")
  );
}

export function isDuplicateInvoiceError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const text = `${error.message || ""} ${error.details || ""} ${error.hint || ""}`.toLowerCase();
  return (
    code === "23505" ||
    text.includes("uq_invoices_tenant_number") ||
    text.includes("duplicate key")
  );
}

function isMissingRpcError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const text = `${error.message || ""} ${error.details || ""} ${error.hint || ""}`.toLowerCase();
  return (
    code === "PGRST202" ||
    code === "42883" ||
    text.includes("could not find the function") ||
    text.includes("does not exist")
  );
}

/**
 * توليد رقم فاتورة تسلسلي جديد للمنشأة اعتماداً على آخر رقم مسجّل في Supabase
 * مع الالتزام الصارم بفلتر tenant_slug وعدم إعادة استخدام أي رقم موجود.
 */
export async function generateNextInvoiceNumber(
  tenantSlug: string,
  prefix = "INV-SALES",
  fallbackMinSeq = 0,
  year: number = new Date().getFullYear()
): Promise<string> {
  const activeSlug =
    String(tenantSlug || "").trim().toLowerCase() ||
    (typeof window !== "undefined"
      ? localStorage.getItem("medo_active_tenant_slug")?.trim().toLowerCase() || ""
      : "") ||
    "medo-tech";
  const basePrefix = `${prefix}-${year}-`;
  let maxSeq = Math.max(0, Number(fallbackMinSeq) || 0);

  try {
    const { data, error } = await supabase
      .from("invoices")
      .select("invoice_number")
      .eq("tenant_slug", activeSlug)
      .like("invoice_number", `${basePrefix}%`)
      .order("invoice_number", { ascending: false })
      .limit(500);

    if (error) {
      console.error("Error fetching last invoice number:", error);
      return `${basePrefix}${Date.now()}`;
    }

    if (Array.isArray(data) && data.length > 0) {
      for (const row of data) {
        const rawNum = String((row as any)?.invoice_number || "").trim();
        if (!rawNum.startsWith(basePrefix)) continue;
        const tail = rawNum.slice(basePrefix.length);
        const match = tail.match(/^(\d+)/);
        if (match) {
          const parsed = parseInt(match[1], 10);
          if (!Number.isNaN(parsed) && parsed > maxSeq) {
            maxSeq = parsed;
          }
        }
      }
    }
  } catch (err) {
    console.error("Error fetching last invoice number:", err);
    return `${basePrefix}${Date.now()}`;
  }

  return `${basePrefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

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
): Promise<{
  data: {
    invoice: any;
    items: any[];
    alreadyExists?: boolean;
    atomicHandled?: boolean;
  } | null;
  error: any;
}> {
  try {
    // تجهيز وتنظيف بيانات الفاتورة قبل الإدخال لتفادي أخطاء 400 Bad Request
    const invoicePayload = { ...invoice };

    // إذا كان customer_id فارغاً أو غير UUID صالح، اجعله null
    if (!isValidUuid(invoicePayload.customer_id)) {
      invoicePayload.customer_id = null;
    } else {
      invoicePayload.customer_id = invoicePayload.customer_id.trim();
    }

    // إذا كان due_date فارغاً، اجعله null
    if (
      !invoicePayload.due_date ||
      (typeof invoicePayload.due_date === "string" &&
        invoicePayload.due_date.trim() === "")
    ) {
      invoicePayload.due_date = null;
    }

    // تأكد من وجود tenant_slug وتحويل total_amount إلى Number وإرفاق branch_id الافتراضي للمستخدم
    const activeSlug =
      String(invoicePayload.tenant_slug || invoicePayload.tenantSlug || "")
        .trim()
        .toLowerCase() ||
      (typeof window !== "undefined" &&
        localStorage.getItem("medo_active_tenant_slug")?.trim().toLowerCase()) ||
      "medo-tech";
    invoicePayload.tenant_slug = activeSlug;
    invoicePayload.total_amount = round2(Number(invoicePayload.total_amount || 0));
    invoicePayload.branch_id =
      invoicePayload.branch_id ||
      invoicePayload.branchId ||
      getUserDefaultBranchId(activeSlug);

    // منع إنشاء صف فارغ في جدول invoices قبل توفر بنود وقيمة أكبر من صفر
    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      invoicePayload.total_amount <= 0
    ) {
      return {
        data: null,
        error: new Error(
          "لا يمكن حفظ فاتورة فارغة: يجب إضافة صنف واحد على الأقل وبقيمة إجمالية أكبر من صفر."
        ),
      };
    }

    const fetchExistingByNumber = async (invNum: string) => {
      const { data: existingInvoice } = await supabase
        .from("invoices")
        .select("*")
        .eq("tenant_slug", activeSlug)
        .eq("invoice_number", invNum)
        .limit(1)
        .maybeSingle();
      if (!existingInvoice) return null;
      const { data: existingItems } = await supabase
        .from("invoice_items")
        .select("*")
        .eq("invoice_id", existingInvoice.id);
      return {
        invoice: existingInvoice,
        items: Array.isArray(existingItems) ? existingItems : [],
        alreadyExists: true,
      };
    };

    // 0. منع التكرار (Idempotency) قبل الإدراج
    const cleanInvoiceNumber = String(invoicePayload.invoice_number || "").trim();
    if (cleanInvoiceNumber) {
      const existing = await fetchExistingByNumber(cleanInvoiceNumber);
      if (existing) {
        return { data: existing, error: null };
      }
    }

    // استخدام crypto.randomUUID() للمعرف (ممنوع Date.now() أو نصوص مثل item-...)
    invoicePayload.id = isValidUuid(invoicePayload.id)
      ? invoicePayload.id.trim()
      : generateUuid();

    // المسار الأساسي الذري عبر دالة RPC (create_sales_invoice_atomic) مع قفل تزامن pg_advisory_xact_lock
    const isSalesInvoice =
      String(invoicePayload.invoice_type || invoicePayload.type || "SALES").toUpperCase() ===
        "SALES" && !invoicePayload.isReturn;

    if (isSalesInvoice && cleanInvoiceNumber) {
      const rpcItems = items.map((item) => {
        const rawProductId =
          item.product_id || item.inventoryItemId || item.id || null;
        return {
          product_id: isValidUuid(rawProductId) ? rawProductId.trim() : null,
          description: item.description || "بند مبيعات",
          quantity: Math.abs(Number(item.quantity) || 1),
          unit_price: Number(item.unit_price) || 0,
          total: round2(Number(item.total) || 0),
        };
      });

      const callAtomicRpc = async (invNum: string) =>
        supabase.rpc("create_sales_invoice_atomic", {
          p_tenant_slug: activeSlug,
          p_invoice_number: invNum,
          p_customer_name: String(
            invoicePayload.customer_name || invoicePayload.customerName || "عميل نقدي"
          ),
          p_payment_method: String(invoicePayload.payment_method || "CASH"),
          p_total_amount: invoicePayload.total_amount,
          p_items: rpcItems,
          p_branch_id: invoicePayload.branch_id
            ? String(invoicePayload.branch_id)
            : null,
        });

      let targetInvNum = cleanInvoiceNumber;
      let { data: rpcData, error: rpcError } = await callAtomicRpc(targetInvNum);

      // إعادة محاولة واحدة برقم فاتورة جديد في حال حدوث 23505 النادر رغم القفل
      if (rpcError && isDuplicateInvoiceError(rpcError)) {
        const generated = await generateNextInvoiceNumber(activeSlug, "INV-SALES", 0);
        targetInvNum =
          generated && generated !== cleanInvoiceNumber
            ? generated
            : `${cleanInvoiceNumber}-${generateUuid().slice(0, 4).toUpperCase()}`;
        const retryRes = await callAtomicRpc(targetInvNum);
        rpcData = retryRes.data;
        rpcError = retryRes.error;
      }

      if (!rpcError && rpcData) {
        const rpcAlreadyExists = Boolean((rpcData as any).alreadyExists);
        if (rpcAlreadyExists) {
          const existingInv =
            (rpcData as any).invoice ||
            (await fetchExistingByNumber(targetInvNum))?.invoice || {
              ...invoicePayload,
              invoice_number: targetInvNum,
            };
          return {
            data: {
              invoice: existingInv,
              items: [],
              alreadyExists: true,
              atomicHandled: true,
            },
            error: null,
          };
        }

        const createdId = (rpcData as any).invoice_id || invoicePayload.id;
        const { data: createdRow } = await supabase
          .from("invoices")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .eq("id", createdId)
          .limit(1)
          .maybeSingle();

        return {
          data: {
            invoice: createdRow || {
              ...invoicePayload,
              id: createdId,
              invoice_number: targetInvNum,
            },
            items: rpcItems,
            alreadyExists: false,
            atomicHandled: true,
          },
          error: null,
        };
      }

      if (rpcError && isDuplicateInvoiceError(rpcError)) {
        const existingAfterRace = await fetchExistingByNumber(targetInvNum);
        return {
          data: existingAfterRace
            ? { ...existingAfterRace, atomicHandled: true }
            : {
                invoice: { ...invoicePayload, invoice_number: targetInvNum },
                items: [],
                alreadyExists: true,
                atomicHandled: true,
              },
          error: null,
        };
      }

      // في حال لم تُنشأ الدالة بعد في Supabase أو تعارض أعمدة داخل RPC، نكمل بالمسار الاحتياطي الآمن (upsert)
      if (rpcError && !isMissingRpcError(rpcError)) {
        console.warn("[invoiceService] RPC fallback to safe upsert:", rpcError.message);
      }
    }

    console.log("Payload being sent to Supabase:", invoicePayload);

    // 1. حفظ الفاتورة الأساسية عبر upsert مع تجاهل التكرار (onConflict: tenant_slug,invoice_number)
    const { data: invoiceData, error: invoiceError } = await supabase
      .from("invoices")
      .upsert(invoicePayload, {
        onConflict: "tenant_slug,invoice_number",
        ignoreDuplicates: true,
      })
      .select()
      .maybeSingle();

    if (invoiceError) {
      // التقاط خطأ التكرار Postgres 23505 أو uq_invoices_tenant_number وإعادة الفاتورة الموجودة بدون رمي خطأ
      if (isDuplicateInvoiceError(invoiceError) && cleanInvoiceNumber) {
        const existingAfterRace = await fetchExistingByNumber(cleanInvoiceNumber);
        if (existingAfterRace) {
          return { data: existingAfterRace, error: null };
        }
      }
      console.error("خطأ الحفظ (Invoice Upsert Error):", invoiceError);
      return { data: null, error: invoiceError };
    }

    // عند ignoreDuplicates: true فإن التعارض يُعيد null — نجلب السجل الموجود ونعيده بـ alreadyExists: true
    if (!invoiceData || (invoiceData.id && invoiceData.id !== invoicePayload.id)) {
      if (cleanInvoiceNumber) {
        const existingAfterConflict = await fetchExistingByNumber(cleanInvoiceNumber);
        if (existingAfterConflict) {
          return { data: existingAfterConflict, error: null };
        }
      }
      if (invoiceData) {
        const { data: existingItems } = await supabase
          .from("invoice_items")
          .select("*")
          .eq("invoice_id", invoiceData.id);
        return {
          data: {
            invoice: invoiceData,
            items: Array.isArray(existingItems) ? existingItems : [],
            alreadyExists: true,
          },
          error: null,
        };
      }
      return {
        data: { invoice: invoicePayload, items: [], alreadyExists: true },
        error: null,
      };
    }

    const invoiceId = invoiceData.id;

    // 2. إذا كانت هناك بنود، نقوم بربطها بالفاتورة وإدراجها مع UUID صالح أو NULL لـ product_id
    let insertedItems: any[] = [];
    if (items && items.length > 0) {
      const itemsToInsert = items.map((item) => {
        const rawProductId =
          item.product_id || item.inventoryItemId || item.id || null;
        const productId = isValidUuid(rawProductId)
          ? rawProductId.trim()
          : null;
        return {
          id: generateUuid(),
          invoice_id: invoiceId,
          product_id: productId,
          description: item.description || "بند مبيعات",
          quantity: Math.abs(Number(item.quantity) || 1),
          unit_price: Number(item.unit_price) || 0,
          total: round2(Number(item.total) || 0),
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
        alreadyExists: false,
      },
      error: null,
    };
  } catch (err: any) {
    console.error("Unexpected error in createInvoice:", err);
    return { data: null, error: err };
  }
}

interface BalancedJournalLine {
  account_code: string;
  account_name: string;
  debit: number;
  credit: number;
  description: string;
}

async function insertBalancedJournalEntry(params: {
  tenantSlug: string;
  branchId?: string | null;
  entryNumber: string;
  date: string;
  description: string;
  reference: string;
  currency?: string;
  lines: BalancedJournalLine[];
}): Promise<{ entry: any | null; lines: any[]; error: any }> {
  const activeSlug = String(params.tenantSlug || "").trim().toLowerCase();
  const entryNumber = String(params.entryNumber || "").trim();

  if (!activeSlug || !entryNumber) {
    return {
      entry: null,
      lines: [],
      error: new Error("بيانات القيد غير مكتملة (tenant_slug / entry_number)."),
    };
  }

  const normalizedLines = params.lines.map((l) => ({
    account_code: String(l.account_code || "").trim(),
    account_name: String(l.account_name || "").trim(),
    debit: round2(Number(l.debit || 0)),
    credit: round2(Number(l.credit || 0)),
    description: String(l.description || params.description || "").trim(),
  }));

  const totalDebit = round2(normalizedLines.reduce((sum, l) => sum + l.debit, 0));
  const totalCredit = round2(normalizedLines.reduce((sum, l) => sum + l.credit, 0));

  if (
    normalizedLines.length === 0 ||
    totalDebit <= 0 ||
    Math.abs(totalDebit - totalCredit) > 0.001
  ) {
    return {
      entry: null,
      lines: [],
      error: new Error(
        `القيد (${entryNumber}) غير متوازن: مدين (${totalDebit}) ≠ دائن (${totalCredit}). تم إلغاء العملية.`
      ),
    };
  }

  // Idempotency: إعادة القيد الموجود إن وُجد مسبقاً لنفس المنشأة والرقم
  const { data: existingEntry } = await supabase
    .from("journal_entries")
    .select("*")
    .eq("tenant_slug", activeSlug)
    .eq("entry_number", entryNumber)
    .limit(1)
    .maybeSingle();

  if (existingEntry) {
    const { data: existingLines } = await supabase
      .from("journal_lines")
      .select("*")
      .eq("journal_id", existingEntry.id);
    return {
      entry: existingEntry,
      lines: Array.isArray(existingLines) ? existingLines : [],
      error: null,
    };
  }

  const entryId = generateUuid();
  const baseEntryPayload = {
    id: entryId,
    tenant_slug: activeSlug,
    entry_number: entryNumber,
    date: params.date || new Date().toISOString().slice(0, 10),
    description: params.description,
    total_debit: totalDebit,
    total_credit: totalCredit,
    status: "posted",
    reference: params.reference,
    currency: params.currency || "YER_SANAA",
  };

  const entryPayloadWithBranch = params.branchId
    ? { ...baseEntryPayload, branch_id: params.branchId }
    : baseEntryPayload;

  let { data: insertedEntry, error: entryError } = await supabase
    .from("journal_entries")
    .insert([entryPayloadWithBranch])
    .select()
    .single();

  if (entryError && params.branchId && isMissingColumnError(entryError)) {
    const retry = await supabase
      .from("journal_entries")
      .insert([baseEntryPayload])
      .select()
      .single();
    insertedEntry = retry.data;
    entryError = retry.error;
  }

  if (entryError || !insertedEntry) {
    return {
      entry: null,
      lines: [],
      error: entryError || new Error(`فشل إنشاء القيد (${entryNumber})`),
    };
  }

  const linesPayload = normalizedLines.map((l) => ({
    id: generateUuid(),
    journal_id: insertedEntry.id,
    account_code: l.account_code,
    account_name: l.account_name,
    debit: l.debit,
    credit: l.credit,
    description: l.description,
  }));

  const { data: insertedLines, error: linesError } = await supabase
    .from("journal_lines")
    .insert(linesPayload)
    .select();

  if (linesError) {
    return { entry: insertedEntry, lines: [], error: linesError };
  }

  return {
    entry: insertedEntry,
    lines: Array.isArray(insertedLines) ? insertedLines : [],
    error: null,
  };
}

/**
 * إنشاء القيود المحاسبية التلقائية مرة واحدة فقط بعد نجاح إنشاء الفاتورة وخصم المخزون:
 * أ) JE-REV-{invoice_number}: مدين 1110 (الصندوق) أو 1120 (العملاء) / دائن 4110 (إيرادات المبيعات) + تحديث invoices.journal_entry_id
 * ب) JE-COGS-{invoice_number}: مدين 5110 (تكلفة البضاعة المباعة) / دائن 1130 (المخزون)
 */
export async function postInvoiceAccountingJournals(params: {
  tenantSlug: string;
  invoice: {
    id: string;
    invoice_number: string;
    date?: string;
    total_amount: number;
    payment_method?: string | null;
    currency?: string | null;
    branch_id?: string | null;
  };
  items: Array<{
    product_id?: string | null;
    description?: string;
    quantity: number;
    cost_price?: number;
  }>;
  isReturn?: boolean;
}): Promise<{
  revenueEntry: any | null;
  cogsEntry: any | null;
  error: any | null;
}> {
  const activeSlug = String(params.tenantSlug || "").trim().toLowerCase();
  const inv = params.invoice;

  if (!activeSlug || !inv?.id || !inv?.invoice_number) {
    return {
      revenueEntry: null,
      cogsEntry: null,
      error: new Error("بيانات الفاتورة غير مكتملة لترحيل القيود."),
    };
  }

  if (params.isReturn || (params.invoice as any)?.alreadyExists === true) {
    return { revenueEntry: null, cogsEntry: null, error: null };
  }

  const totalAmount = round2(Number(inv.total_amount || 0));
  if (totalAmount <= 0) {
    return {
      revenueEntry: null,
      cogsEntry: null,
      error: new Error("إجمالي الفاتورة يجب أن يكون أكبر من صفر لإنشاء قيد الإيراد."),
    };
  }

  const invoiceDate = inv.date || new Date().toISOString().slice(0, 10);
  const isCash = String(inv.payment_method || "").toUpperCase() === "CASH";

  const revRes = await insertBalancedJournalEntry({
    tenantSlug: activeSlug,
    branchId: inv.branch_id || null,
    entryNumber: `JE-REV-${inv.invoice_number}`,
    date: invoiceDate,
    description: `إيراد مبيعات فاتورة رقم ${inv.invoice_number}`,
    reference: inv.invoice_number,
    currency: inv.currency || "YER_SANAA",
    lines: [
      {
        account_code: isCash ? "1110" : "1120",
        account_name: isCash ? "الصندوق" : "العملاء",
        debit: totalAmount,
        credit: 0,
        description: isCash
          ? `تحصيل نقدي فاتورة ${inv.invoice_number}`
          : `مديونية عميل فاتورة ${inv.invoice_number}`,
      },
      {
        account_code: "4110",
        account_name: "إيرادات المبيعات",
        debit: 0,
        credit: totalAmount,
        description: `إيرادات مبيعات فاتورة ${inv.invoice_number}`,
      },
    ],
  });

  if (revRes.error || !revRes.entry) {
    return {
      revenueEntry: revRes.entry,
      cogsEntry: null,
      error: revRes.error || new Error("تعذر إنشاء قيد الإيراد."),
    };
  }

  const { error: updateInvErr } = await supabase
    .from("invoices")
    .update({ journal_entry_id: revRes.entry.id })
    .eq("id", inv.id)
    .eq("tenant_slug", activeSlug);

  if (updateInvErr) {
    console.warn(
      "[invoiceService] Failed to update invoices.journal_entry_id:",
      updateInvErr.message
    );
  }

  let totalCogs = 0;
  for (const item of params.items || []) {
    const qty = Math.abs(Number(item?.quantity) || 0);
    if (qty <= 0) continue;

    let costPrice = Number(item?.cost_price ?? 0) || 0;
    if (costPrice <= 0 && isValidUuid(item?.product_id)) {
      const { data: invRow } = await supabase
        .from("inventory")
        .select("id, cost_price")
        .eq("id", item.product_id.trim())
        .eq("tenant_slug", activeSlug)
        .maybeSingle();
      if (invRow) {
        costPrice = Number((invRow as any).cost_price ?? 0) || 0;
      }
    }

    if (costPrice > 0) {
      totalCogs += qty * costPrice;
    }
  }

  totalCogs = round2(totalCogs);
  let cogsEntry: any | null = null;
  if (totalCogs > 0) {
    const cogsRes = await insertBalancedJournalEntry({
      tenantSlug: activeSlug,
      branchId: inv.branch_id || null,
      entryNumber: `JE-COGS-${inv.invoice_number}`,
      date: invoiceDate,
      description: `تكلفة البضاعة المباعة فاتورة رقم ${inv.invoice_number}`,
      reference: inv.invoice_number,
      currency: inv.currency || "YER_SANAA",
      lines: [
        {
          account_code: "5110",
          account_name: "تكلفة البضاعة المباعة",
          debit: totalCogs,
          credit: 0,
          description: `تكلفة بضاعة مباعة فاتورة ${inv.invoice_number}`,
        },
        {
          account_code: "1130",
          account_name: "المخزون",
          debit: 0,
          credit: totalCogs,
          description: `صرف مخزون فاتورة ${inv.invoice_number}`,
        },
      ],
    });

    if (cogsRes.error) {
      return {
        revenueEntry: revRes.entry,
        cogsEntry: cogsRes.entry,
        error: cogsRes.error,
      };
    }
    cogsEntry = cogsRes.entry;
  }

  return {
    revenueEntry: revRes.entry,
    cogsEntry,
    error: null,
  };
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
  generateNextInvoiceNumber,
  postInvoiceAccountingJournals,
  fetchInvoices,
  fetchInvoiceById,
};

export default invoiceService;
