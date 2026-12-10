import { supabase } from "../lib/supabaseClient";
import { createJournalEntry } from "./journalService";
import { createVoucher } from "./voucherService";

export interface PharmacyAccountingSyncResult {
  synced: boolean;
  entryNumber?: string;
  journalId?: string;
  error?: string;
}

export interface LinkedJournalEntrySummary {
  id: string;
  entry_number: string;
  date: string;
  description: string;
  total_debit: number;
  total_credit: number;
  status: string;
  reference: string | null;
  currency: string;
  created_at?: string;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function resolveDebitAccountForPayment(paymentMethod: string, customerName: string) {
  const normalized = String(paymentMethod || "CASH").toUpperCase();
  switch (normalized) {
    case "WALLET_JAWWALI":
    case "JAWALI":
      return { code: "110205", name: "محفظة جوالي الإلكترونية (Jawali)" };
    case "WALLET_JEEB":
    case "JAIB":
      return { code: "110206", name: "محفظة جيب الإلكترونية (Jaib)" };
    case "WALLET_ONECASH":
    case "WALLET_CASH":
    case "ONECASH":
      return { code: "110207", name: "محفظة كاش / ون كاش (OneCash)" };
    case "WALLET_FLOUSAK":
    case "FLOOSAK":
      return { code: "110208", name: "محفظة فلوسك الإلكترونية (Floosak)" };
    case "WALLET_PAYPAL":
    case "PAYPAL":
      return { code: "110209", name: "محفظة باي بال (PayPal)" };
    case "WALLET_APPLE_PAY":
    case "APPLE_PAY":
      return { code: "110210", name: "محفظة أبل باي / باي (Apple Pay)" };
    case "WALLET_MFLOOS":
    case "MFLOOS":
      return { code: "110211", name: "محفظة إم فلوس / محفظتي (M-Floos)" };
    case "EXCHANGE_ALNAJM":
    case "ALNAJM":
      return { code: "110212", name: "صرافة النجم (حساب التحويلات والمقاصة)" };
    case "EXCHANGE_ALANWA":
    case "ALANWA":
      return { code: "110213", name: "صرافة العنوة (حساب التحويلات والمقاصة)" };
    case "EXCHANGE_OTHER":
      return { code: "110214", name: "صرافات وتحويلات محلية أخرى" };
    case "CARD":
    case "TRANSFER":
    case "BANK_TRANSFER":
    case "CHECK":
      return {
        code: "110201",
        name: "البنك / الشبكة والحوالات (المنشأة)",
      };
    case "CREDIT":
      return {
        code: "110301",
        name: `ذمم العملاء - ${customerName || "عميل آجل"}`,
      };
    case "CASH":
    default:
      return {
        code: "110101",
        name: "الصندوق الرئيسي / الخزينة النقدية",
      };
  }
}

/**
 * ترحيل فاتورة مبيعات المنشأة (POS) آلياً إلى دفتر اليومية والصندوق العام
 * بدون أي تعديل على App.tsx — مع عزل كامل عبر tenant_slug
 */
export async function syncPharmacySaleToAccounting(params: {
  tenantSlug: string;
  invoiceNumber: string;
  totalAmount: number;
  cogsAmount?: number;
  discount: number;
  paymentMethod: string;
  customerName: string;
  currency: string;
}): Promise<PharmacyAccountingSyncResult> {
  const { tenantSlug, invoiceNumber, totalAmount, cogsAmount, paymentMethod, customerName, currency } = params;
  const amount = Math.max(0, Number(totalAmount) || 0);
  const cogs = Math.max(0, Number(cogsAmount) || 0);
  if (amount <= 0) {
    return { synced: false, error: "مبلغ الفاتورة يساوي صفراً" };
  }

  try {
    const entryNumber = `JE-${invoiceNumber}`;
    const debitAcc = resolveDebitAccountForPayment(paymentMethod, customerName);
    const description = `ترحيل مبيعات المنشأة (${invoiceNumber}) - العميل: ${customerName || "عميل نقدي"}`;
    const totalBalanced = amount + cogs;

    const lines = [
      {
        account_code: debitAcc.code,
        account_name: debitAcc.name,
        debit: amount,
        credit: 0,
        description,
      },
      {
        account_code: "410101",
        account_name: "إيرادات مبيعات المنشأة",
        debit: 0,
        credit: amount,
        description,
      },
      ...(cogs > 0
        ? [
            {
              account_code: "510101",
              account_name: "تكلفة البضاعة المباعة - المنشأة",
              debit: cogs,
              credit: 0,
              description: `إثبات تكلفة مبيعات (${invoiceNumber})`,
            },
            {
              account_code: "110401",
              account_name: "مخزون الأصناف والبضائع",
              debit: 0,
              credit: cogs,
              description: `صرف مخزون مبيعات (${invoiceNumber})`,
            },
          ]
        : []),
    ];

    const journalRes = await createJournalEntry(
      {
        tenant_slug: tenantSlug,
        entry_number: entryNumber,
        date: todayISO(),
        description,
        total_debit: totalBalanced,
        total_credit: totalBalanced,
        status: "posted",
        reference: invoiceNumber,
        currency: currency || "YER_SANAA",
      },
      lines
    );

    // إذا كانت العملية نقدية أو شبكة/حوالة، نسجل أيضاً سند قبض آلياً في جدول vouchers العام لحركة الصندوق
    if (paymentMethod !== "CREDIT") {
      await createVoucher({
        tenant_slug: tenantSlug,
        voucherNumber: `RCP-${invoiceNumber}`,
        documentType: "RECEIPT",
        date: todayISO(),
        partyName: customerName || "عميل نقدي",
        amount,
        paymentMethod: paymentMethod || "CASH",
        notes: `قبض مبيعات نقطة بيع المنشأة - فاتورة ${invoiceNumber}`,
        status: "POSTED",
      });
    }

    if (journalRes.error) {
      return {
        synced: false,
        entryNumber,
        error: journalRes.error?.message || "تعذر ترحيل القيد لدفتر اليومية العام",
      };
    }

    return {
      synced: true,
      entryNumber,
      journalId: journalRes.data?.entry?.id ? String(journalRes.data.entry.id) : undefined,
    };
  } catch (err: any) {
    return {
      synced: false,
      error: err?.message || "تعذر الاتصال بدفتر اليومية العام",
    };
  }
}

/**
 * ترحيل مرتجع مبيعات المنشأة كقيد عكسي في دفتر اليومية العام
 */
export async function syncPharmacyReturnToAccounting(params: {
  tenantSlug: string;
  invoiceNumber: string;
  totalAmount: number;
  paymentMethod: string;
  customerName: string;
  currency: string;
}): Promise<PharmacyAccountingSyncResult> {
  const { tenantSlug, invoiceNumber, totalAmount, paymentMethod, customerName, currency } = params;
  const amount = Math.max(0, Number(totalAmount) || 0);
  if (amount <= 0) return { synced: false };

  try {
    const entryNumber = `JE-RET-${invoiceNumber}`;
    const creditAcc = resolveDebitAccountForPayment(paymentMethod, customerName);
    const description = `قيد عكسي: مرتجع مبيعات المنشأة (${invoiceNumber}) - ${customerName || "عميل نقدي"}`;

    const journalRes = await createJournalEntry(
      {
        tenant_slug: tenantSlug,
        entry_number: entryNumber,
        date: todayISO(),
        description,
        total_debit: amount,
        total_credit: amount,
        status: "posted",
        reference: `RET-${invoiceNumber}`,
        currency: currency || "YER_SANAA",
      },
      [
        {
          account_code: "410102",
          account_name: "مردودات مبيعات المنشأة",
          debit: amount,
          credit: 0,
          description,
        },
        {
          account_code: creditAcc.code,
          account_name: creditAcc.name,
          debit: 0,
          credit: amount,
          description,
        },
      ]
    );

    if (journalRes.error) {
      return { synced: false, entryNumber, error: journalRes.error?.message };
    }

    return {
      synced: true,
      entryNumber,
      journalId: journalRes.data?.entry?.id ? String(journalRes.data.entry.id) : undefined,
    };
  } catch (err: any) {
    return { synced: false, error: err?.message };
  }
}

/**
 * ترحيل فاتورة شراء / توريد أصناف إلى دفتر اليومية العام
 */
export async function syncPharmacyPurchaseToAccounting(params: {
  tenantSlug: string;
  referenceNumber: string;
  totalCost: number;
  supplierName: string;
  paymentMethod?: string;
  date: string;
  currency: string;
}): Promise<PharmacyAccountingSyncResult> {
  const { tenantSlug, referenceNumber, totalCost, supplierName, paymentMethod = "CREDIT", date, currency } = params;
  const amount = Math.max(0, Number(totalCost) || 0);
  if (amount <= 0) return { synced: false };

  try {
    const entryNumber = `JE-${referenceNumber}`;
    const effectiveDate = date || todayISO();
    const normalizedMethod = String(paymentMethod || "CREDIT").toUpperCase();
    const creditAcc =
      normalizedMethod === "CREDIT"
        ? { code: "2101", name: `ذمم الموردين - ${supplierName}` }
        : resolveDebitAccountForPayment(normalizedMethod, supplierName);
    const description = `توريد ومشتريات أصناف (${referenceNumber}) - المورد: ${supplierName}`;

    const journalRes = await createJournalEntry(
      {
        tenant_slug: tenantSlug,
        entry_number: entryNumber,
        date: effectiveDate,
        description,
        total_debit: amount,
        total_credit: amount,
        status: "posted",
        reference: referenceNumber,
        currency: currency || "YER_SANAA",
      },
      [
        {
          account_code: "110401",
          account_name: "مخزون الأصناف والبضائع",
          debit: amount,
          credit: 0,
          description,
        },
        {
          account_code: creditAcc.code,
          account_name: creditAcc.name,
          debit: 0,
          credit: amount,
          description,
        },
      ]
    );

    if (normalizedMethod !== "CREDIT") {
      await createVoucher({
        tenant_slug: tenantSlug,
        voucherNumber: `PAY-${referenceNumber}`,
        documentType: "PAYMENT",
        date: effectiveDate,
        partyName: supplierName,
        amount,
        paymentMethod: normalizedMethod,
        notes: `صرف قيمة فاتورة مشتريات المنشأة ${referenceNumber}`,
        status: "POSTED",
      });
    }

    if (journalRes.error) {
      return { synced: false, entryNumber, error: journalRes.error?.message };
    }

    return {
      synced: true,
      entryNumber,
      journalId: journalRes.data?.entry?.id ? String(journalRes.data.entry.id) : undefined,
    };
  } catch (err: any) {
    return { synced: false, error: err?.message };
  }
}

/**
 * ترحيل سند قبض أو صرف من المنشأة إلى السندات العامة والصندوق ودفتر اليومية
 */
export async function syncPharmacyVoucherToAccounting(params: {
  tenantSlug: string;
  voucherType: "RECEIPT" | "PAYMENT";
  amount: number;
  partyName: string;
  date: string;
  notes?: string;
  currency: string;
}): Promise<PharmacyAccountingSyncResult> {
  const { tenantSlug, voucherType, amount, partyName, date, notes, currency } = params;
  const numericAmount = Math.max(0, Number(amount) || 0);
  if (numericAmount <= 0) return { synced: false };

  try {
    const refNo = `PHV-${Date.now().toString().slice(-6)}`;
    const entryNumber = `JE-${refNo}`;
    const isReceipt = voucherType === "RECEIPT";
    const description = `${isReceipt ? "سند قبض المنشأة من" : "سند صرف المنشأة إلى"} (${partyName})${notes ? ` - ${notes}` : ""}`;

    await createVoucher({
      tenant_slug: tenantSlug,
      voucherNumber: refNo,
      documentType: voucherType,
      date: date || todayISO(),
      partyName,
      amount: numericAmount,
      paymentMethod: "CASH",
      notes: description,
      status: "POSTED",
    });

    const lines = isReceipt
      ? [
          {
            account_code: "110101",
            account_name: "الصندوق الرئيسي / الخزينة النقدية",
            debit: numericAmount,
            credit: 0,
            description,
          },
          {
            account_code: "110301",
            account_name: `ذمم العملاء - ${partyName}`,
            debit: 0,
            credit: numericAmount,
            description,
          },
        ]
      : [
          {
            account_code: "210101",
            account_name: `ذمم الموردين - ${partyName}`,
            debit: numericAmount,
            credit: 0,
            description,
          },
          {
            account_code: "110101",
            account_name: "الصندوق الرئيسي / الخزينة النقدية",
            debit: 0,
            credit: numericAmount,
            description,
          },
        ];

    const journalRes = await createJournalEntry(
      {
        tenant_slug: tenantSlug,
        entry_number: entryNumber,
        date: date || todayISO(),
        description,
        total_debit: numericAmount,
        total_credit: numericAmount,
        status: "posted",
        reference: refNo,
        currency: currency || "YER_SANAA",
      },
      lines
    );

    if (journalRes.error) {
      return { synced: false, entryNumber, error: journalRes.error?.message };
    }

    return {
      synced: true,
      entryNumber,
      journalId: journalRes.data?.entry?.id ? String(journalRes.data.entry.id) : undefined,
    };
  } catch (err: any) {
    return { synced: false, error: err?.message };
  }
}

/**
 * جلب آخر القيود المرحّلة من المنشأة في جدول journal_entries للمنشأة النشطة
 */
export async function fetchPharmacyLinkedJournalEntries(
  tenantSlug: string
): Promise<{ entries: LinkedJournalEntrySummary[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from("journal_entries")
      .select("id, entry_number, date, description, total_debit, total_credit, status, reference, currency, created_at")
      .eq("tenant_slug", tenantSlug)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      return { entries: [], error: error.message };
    }

    const mapped: LinkedJournalEntrySummary[] = (Array.isArray(data) ? data : []).map((r: any) => ({
      id: String(r.id),
      entry_number: String(r.entry_number || ""),
      date: String(r.date || ""),
      description: String(r.description || ""),
      total_debit: Number(r.total_debit) || 0,
      total_credit: Number(r.total_credit) || 0,
      status: String(r.status || "posted"),
      reference: r.reference ? String(r.reference) : null,
      currency: String(r.currency || "YER_SANAA"),
      created_at: r.created_at ? String(r.created_at) : undefined,
    }));

    return { entries: mapped };
  } catch (err: any) {
    return { entries: [], error: err?.message || "تعذر جلب القيود العامة" };
  }
}
