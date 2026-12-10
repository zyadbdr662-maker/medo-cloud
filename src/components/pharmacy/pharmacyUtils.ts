import * as XLSX from "xlsx";
import html2pdf from "html2pdf.js";
import type { CurrencyCode } from "../../types/erp";

// Minimal structural interfaces aligned with PharmacySystemView
export interface ShareableSaleItem {
  medicine_id?: string;
  medicine_name?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface ShareableSale {
  id: string;
  invoice_number: string;
  total_amount: number;
  discount: number;
  payment_method: string;
  customer_name: string | null;
  customer_id?: string | null;
  status?: string;
  created_at: string;
  items?: ShareableSaleItem[];
}

export interface ShareableCustomer {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number;
}

export interface ShareableSupplier {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number;
}

export interface ShareableMedicine {
  id: string;
  name: string;
  barcode: string | null;
  category: string | null;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  min_quantity: number;
  expiry_date: string | null;
}

export interface ShareableVoucher {
  id: string;
  voucher_type: "RECEIPT" | "PAYMENT";
  voucher_date: string;
  amount: number;
  party_name: string;
  party_id?: string | null;
  notes: string | null;
  created_at?: string;
}

export interface ShareablePurchaseLine {
  medicineName: string;
  quantity: number;
  purchasePrice: number;
  lineTotal: number;
}

export interface ShareablePurchaseLog {
  id: string;
  referenceNumber: string;
  date: string;
  supplierId: string;
  supplierName: string;
  itemsCount: number;
  totalUnits: number;
  totalCost: number;
  notes: string;
  lines?: ShareablePurchaseLine[];
  createdAt: string;
}

export interface StatementLineItem {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface StatementLedgerRow {
  id: string;
  date: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  kind: "INVOICE" | "RETURN" | "PURCHASE" | "RECEIPT" | "PAYMENT" | "OPENING";
  lineItems?: StatementLineItem[];
}

export interface PartyStatementSummary {
  partyType: "CUSTOMER" | "SUPPLIER";
  partyId: string;
  partyName: string;
  phone: string | null;
  address: string | null;
  openingBalance: number;
  totalDebit: number;
  totalCredit: number;
  closingBalance: number;
  rows: StatementLedgerRow[];
}

export interface PharmacyFinancialStatements {
  // 1. Revenues & Expenses
  grossCompletedSales: number;
  salesDiscounts: number;
  returnedSalesTotal: number;
  netSalesRevenue: number;
  receiptVouchersTotal: number;
  paymentVouchersTotal: number;
  purchasesTotal: number;
  estimatedCOGS: number;
  // 2. Profit & Loss / Income Statement
  grossProfit: number;
  operatingExpenses: number;
  netProfit: number;
  grossMarginPercent: number;
  netMarginPercent: number;
  // 3. Balance Sheet
  estimatedCashAndBank: number;
  cashSalesCollected: number;
  cardAndTransferCollected: number;
  accountsReceivable: number;
  inventoryAtCost: number;
  totalAssets: number;
  accountsPayable: number;
  totalLiabilities: number;
  netEquity: number;
}

const CURRENCY_TEXT: Record<string, string> = {
  YER_SANAA: "ر.ي (صنعاء)",
  YER_ADEN: "ر.ي (عدن)",
  SAR: "ر.س",
  USD: "$",
  EUR: "€",
};

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "نقدي",
  CARD: "بطاقة / شبكة",
  TRANSFER: "حوالة بنكية",
  CREDIT: "آجل",
};

export function extractPaymentMethodFromNotes(notes?: string | null): string {
  const txt = (notes || "").trim();
  if (!txt) return "نقدي";
  if (/بطاقة|شبكة/i.test(txt)) return "بطاقة / شبكة";
  if (/حوالة|تحويل|بنك|صرافة/i.test(txt)) return "حوالة بنكية";
  if (/آجل|ذمم/i.test(txt)) return "آجل";
  if (/نقدي|كاش/i.test(txt)) return "نقدي";
  return "نقدي";
}

export function formatMoneyText(amount: number, currency: CurrencyCode = "YER_SANAA"): string {
  const safeVal = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const formatted = safeVal.toLocaleString("en-US", {
    minimumFractionDigits: currency === "USD" || currency === "EUR" || currency === "SAR" ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${CURRENCY_TEXT[currency] || currency}`;
}

// ============================================================
// Task 1: Share Helpers (WhatsApp / Telegram / SMS / Clipboard)
// ============================================================

export function normalizePhoneForShare(phone?: string | null, defaultCountryCode = "967"): string {
  if (!phone) return "";
  let cleaned = phone.replace(/[\s\-()+]/g, "");
  if (cleaned.startsWith("00")) cleaned = cleaned.slice(2);
  if (cleaned.startsWith("07") && cleaned.length === 10) {
    cleaned = defaultCountryCode + cleaned.slice(1);
  } else if (cleaned.startsWith("7") && cleaned.length === 9) {
    cleaned = defaultCountryCode + cleaned;
  }
  return cleaned;
}

export function buildSaleShareText(
  sale: ShareableSale,
  pharmacyName: string,
  currency: CurrencyCode,
  taxNumber?: string
): string {
  const lines = (sale.items || []).map(
    (it, idx) =>
      `${idx + 1}. ${it.medicine_name || "صنف"} (${it.quantity} × ${formatMoneyText(it.unit_price, currency)}) = ${formatMoneyText(it.total_price, currency)}`
  );

  const dateText = sale.created_at
    ? new Date(sale.created_at).toLocaleString("en-GB", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

  const statusNote = sale.status === "RETURNED" ? " [مرتجع]" : "";

  return [
    `🏥 ${pharmacyName}`,
    taxNumber ? `الرقم الضريبي: ${taxNumber}` : "",
    `🧾 فاتورة مبيعات رقم: ${sale.invoice_number}${statusNote}`,
    `👤 العميل: ${sale.customer_name || "عميل نقدي"}`,
    `💳 طريقة الدفع: ${PAYMENT_LABELS[(sale.payment_method || "").toUpperCase()] || sale.payment_method}`,
    `📅 التاريخ: ${dateText}`,
    lines.length > 0 ? "-------------------" : "",
    ...lines,
    "-------------------",
    Number(sale.discount) > 0 ? `الخصم: ${formatMoneyText(sale.discount, currency)}` : "",
    `💰 الصافي النهائي: ${formatMoneyText(sale.total_amount, currency)}`,
    `شكراً لتعاملكم معنا`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildStatementShareText(
  statement: PartyStatementSummary,
  pharmacyName: string,
  currency: CurrencyCode,
  detailed = false
): string {
  const roleLabel = statement.partyType === "CUSTOMER" ? "العميل" : "المورد / الشركة";
  const recentRows = statement.rows.slice(-10).map((r) => {
    const move = r.debit > 0 ? `مدين +${formatMoneyText(r.debit, currency)}` : `دائن -${formatMoneyText(r.credit, currency)}`;
    const baseLine = `• ${r.date} | ${r.reference} | ${move} | الرصيد: ${formatMoneyText(r.runningBalance, currency)}`;
    if (detailed && r.lineItems && r.lineItems.length > 0) {
      const itemsText = r.lineItems
        .map((it) => `   - ${it.name}: ${it.quantity} × ${formatMoneyText(it.unitPrice, currency)} = ${formatMoneyText(it.totalPrice, currency)}`)
        .join("\n");
      return `${baseLine}\n${itemsText}`;
    }
    return baseLine;
  });

  return [
    `🏥 ${pharmacyName}`,
    `📄 كشف حساب ${detailed ? "تفصيلي " : ""}${roleLabel}: ${statement.partyName}`,
    `-------------------`,
    `الرصيد الافتتاحي/التعديلي: ${formatMoneyText(statement.openingBalance, currency)}`,
    `إجمالي المدين: ${formatMoneyText(statement.totalDebit, currency)}`,
    `إجمالي الدائن: ${formatMoneyText(statement.totalCredit, currency)}`,
    `💰 الرصيد الختامي الحالي: ${formatMoneyText(statement.closingBalance, currency)}`,
    recentRows.length > 0 ? "-------------------\nآخر الحركات:" : "",
    ...recentRows,
    `-------------------`,
    `تاريخ الإصدار: ${new Date().toISOString().slice(0, 10)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildVoucherShareText(
  voucher: ShareableVoucher,
  pharmacyName: string,
  currency: CurrencyCode
): string {
  const typeLabel = voucher.voucher_type === "RECEIPT" ? "سند قبض / إيراد" : "سند صرف / مصروف";
  return [
    `🏥 ${pharmacyName}`,
    `🧾 ${typeLabel}`,
    `📅 التاريخ: ${voucher.voucher_date}`,
    `👤 الطرف / الجهة: ${voucher.party_name}`,
    `💳 طريقة الدفع: ${extractPaymentMethodFromNotes(voucher.notes)}`,
    `💰 المبلغ: ${formatMoneyText(voucher.amount, currency)}`,
    voucher.notes ? `📝 البيان: ${voucher.notes}` : "",
    `-------------------`,
    `نظام MeDo ERP - المنشأة`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function getWhatsAppShareUrl(text: string, phone?: string | null): string {
  const normalized = normalizePhoneForShare(phone);
  const encoded = encodeURIComponent(text);
  if (normalized) return `https://wa.me/${normalized}?text=${encoded}`;
  return `https://wa.me/?text=${encoded}`;
}

export function getTelegramShareUrl(text: string): string {
  const encoded = encodeURIComponent(text);
  return `https://t.me/share/url?url=${encodeURIComponent("https://medo-erp-cloud.vercel.app")}&text=${encoded}`;
}

export function getSmsShareUrl(text: string, phone?: string | null): string {
  const normalized = normalizePhoneForShare(phone);
  const encoded = encodeURIComponent(text);
  return normalized ? `sms:${normalized}?body=${encoded}` : `sms:?body=${encoded}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

// ============================================================
// Task 2: Customer & Supplier Account Statement Builder
// ============================================================

export function buildCustomerStatement(
  customer: ShareableCustomer,
  sales: ShareableSale[],
  vouchers: ShareableVoucher[]
): PartyStatementSummary {
  const custSales = sales.filter(
    (s) => s.customer_id === customer.id || (s.customer_name || "").trim() === customer.name.trim()
  );
  const settledInvoiceNumbers = new Set(
    custSales
      .filter((s) => (s.payment_method || "").toUpperCase() !== "CREDIT" && s.status !== "RETURNED")
      .map((s) => (s.invoice_number || "").trim())
      .filter(Boolean)
  );
  const custReceipts = vouchers.filter((v) => {
    if (v.voucher_type !== "RECEIPT") return false;
    if (v.party_id !== customer.id && v.party_name.trim() !== customer.name.trim()) return false;
    const autoMatch = (v.notes || "").match(/^سداد فاتورة رقم\s+(\S+)/);
    if (autoMatch && settledInvoiceNumbers.has(autoMatch[1])) return false;
    return true;
  });

  interface RawEvent {
    id: string;
    date: string;
    sortKey: string;
    reference: string;
    description: string;
    debit: number;
    credit: number;
    kind: StatementLedgerRow["kind"];
    lineItems?: StatementLineItem[];
  }

  const events: RawEvent[] = [];

  custSales.forEach((s) => {
    const dt = (s.created_at || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
    const amt = Number(s.total_amount) || 0;
    const normalizedMethod = (s.payment_method || "").toUpperCase();
    const isCredit = normalizedMethod === "CREDIT";
    const isReturned = s.status === "RETURNED";
    const mappedItems: StatementLineItem[] = (s.items || []).map((it) => ({
      name: it.medicine_name || "صنف",
      quantity: Number(it.quantity) || 0,
      unitPrice: Number(it.unit_price) || 0,
      totalPrice: Number(it.total_price) || 0,
    }));

    if (isCredit) {
      events.push({
        id: `sale-${s.id}`,
        date: dt,
        sortKey: s.created_at || dt,
        reference: s.invoice_number,
        description: `فاتورة مبيعات آجل (${mappedItems.length} صنف)`,
        debit: amt,
        credit: 0,
        kind: "INVOICE",
        lineItems: mappedItems,
      });
      if (isReturned) {
        events.push({
          id: `ret-${s.id}`,
          date: dt,
          sortKey: `${s.created_at || dt}-Z`,
          reference: `RET-${s.invoice_number}`,
          description: `مرتجع فاتورة مبيعات (${s.invoice_number})`,
          debit: 0,
          credit: amt,
          kind: "RETURN",
          lineItems: mappedItems,
        });
      }
    } else {
      events.push({
        id: `sale-cash-${s.id}`,
        date: dt,
        sortKey: s.created_at || dt,
        reference: s.invoice_number,
        description: `فاتورة مبيعات (${PAYMENT_LABELS[normalizedMethod] || s.payment_method})${isReturned ? " [مرتجع]" : ""}`,
        debit: amt,
        credit: amt,
        kind: isReturned ? "RETURN" : "INVOICE",
        lineItems: mappedItems,
      });
    }
  });

  custReceipts.forEach((v) => {
    const dt = v.voucher_date || (v.created_at || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
    events.push({
      id: `vch-${v.id}`,
      date: dt,
      sortKey: v.created_at || dt,
      reference: `RCP-${v.id.slice(0, 6)}`,
      description: `سند قبض (${extractPaymentMethodFromNotes(v.notes)})${v.notes ? `: ${v.notes}` : ""}`,
      debit: 0,
      credit: Number(v.amount) || 0,
      kind: "RECEIPT",
    });
  });

  events.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  const movementNet = events.reduce((acc, ev) => acc + ev.debit - ev.credit, 0);
  const currentBalance = Number(customer.balance) || 0;
  const openingBalance = Number((currentBalance - movementNet).toFixed(2));

  let running = openingBalance;
  const rows: StatementLedgerRow[] = [];

  if (Math.abs(openingBalance) > 0.001) {
    rows.push({
      id: "opening",
      date: "—",
      reference: "OPEN",
      description: "رصيد افتتاحي / سابق",
      debit: openingBalance > 0 ? openingBalance : 0,
      credit: openingBalance < 0 ? Math.abs(openingBalance) : 0,
      runningBalance: openingBalance,
      kind: "OPENING",
    });
  }

  let totalDebit = openingBalance > 0 ? openingBalance : 0;
  let totalCredit = openingBalance < 0 ? Math.abs(openingBalance) : 0;

  events.forEach((ev) => {
    running = Number((running + ev.debit - ev.credit).toFixed(2));
    totalDebit += ev.debit;
    totalCredit += ev.credit;
    rows.push({
      id: ev.id,
      date: ev.date,
      reference: ev.reference,
      description: ev.description,
      debit: ev.debit,
      credit: ev.credit,
      runningBalance: running,
      kind: ev.kind,
      lineItems: ev.lineItems,
    });
  });

  return {
    partyType: "CUSTOMER",
    partyId: customer.id,
    partyName: customer.name,
    phone: customer.phone,
    address: customer.address,
    openingBalance,
    totalDebit,
    totalCredit,
    closingBalance: currentBalance,
    rows,
  };
}

export function buildSupplierStatement(
  supplier: ShareableSupplier,
  purchaseLogs: ShareablePurchaseLog[],
  vouchers: ShareableVoucher[]
): PartyStatementSummary {
  const supPurchases = purchaseLogs.filter(
    (p) => p.supplierId === supplier.id || p.supplierName.trim() === supplier.name.trim()
  );
  const supPayments = vouchers.filter(
    (v) =>
      v.voucher_type === "PAYMENT" &&
      (v.party_id === supplier.id || v.party_name.trim() === supplier.name.trim())
  );

  interface RawEvent {
    id: string;
    date: string;
    sortKey: string;
    reference: string;
    description: string;
    debit: number; // تسديد للمورد (يخفض المستحق له)
    credit: number; // توريد مشتريات (يزيد المستحق للمورد)
    kind: StatementLedgerRow["kind"];
    lineItems?: StatementLineItem[];
  }

  const events: RawEvent[] = [];

  supPurchases.forEach((p) => {
    const mappedItems: StatementLineItem[] = (p.lines || []).map((ln) => ({
      name: ln.medicineName || "صنف",
      quantity: Number(ln.quantity) || 0,
      unitPrice: Number(ln.purchasePrice) || 0,
      totalPrice: Number(ln.lineTotal) || 0,
    }));
    events.push({
      id: `po-${p.id}`,
      date: p.date,
      sortKey: p.createdAt || p.date,
      reference: p.referenceNumber,
      description: `فاتورة توريد مشتريات (${p.itemsCount} صنف / ${p.totalUnits} وحدة)${p.notes ? ` - ${p.notes}` : ""}`,
      debit: 0,
      credit: Number(p.totalCost) || 0,
      kind: "PURCHASE",
      lineItems: mappedItems,
    });
  });

  supPayments.forEach((v) => {
    const dt = v.voucher_date || (v.created_at || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
    events.push({
      id: `pay-${v.id}`,
      date: dt,
      sortKey: v.created_at || dt,
      reference: `PAY-${v.id.slice(0, 6)}`,
      description: `سند صرف وسداد للمورد${v.notes ? `: ${v.notes}` : ""}`,
      debit: Number(v.amount) || 0,
      credit: 0,
      kind: "PAYMENT",
    });
  });

  events.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  // بالنسبة للمورد: الرصيد المستحق للمورد = دائن (توريد) - مدين (صرف)
  const movementNetPayable = events.reduce((acc, ev) => acc + ev.credit - ev.debit, 0);
  const currentBalance = Number(supplier.balance) || 0;
  const openingBalance = Number((currentBalance - movementNetPayable).toFixed(2));

  let running = openingBalance;
  const rows: StatementLedgerRow[] = [];

  if (Math.abs(openingBalance) > 0.001) {
    rows.push({
      id: "opening",
      date: "—",
      reference: "OPEN",
      description: "رصيد افتتاحي مستحق للمورد",
      debit: openingBalance < 0 ? Math.abs(openingBalance) : 0,
      credit: openingBalance > 0 ? openingBalance : 0,
      runningBalance: openingBalance,
      kind: "OPENING",
    });
  }

  let totalDebit = openingBalance < 0 ? Math.abs(openingBalance) : 0;
  let totalCredit = openingBalance > 0 ? openingBalance : 0;

  events.forEach((ev) => {
    running = Number((running + ev.credit - ev.debit).toFixed(2));
    totalDebit += ev.debit;
    totalCredit += ev.credit;
    rows.push({
      id: ev.id,
      date: ev.date,
      reference: ev.reference,
      description: ev.description,
      debit: ev.debit,
      credit: ev.credit,
      runningBalance: running,
      kind: ev.kind,
      lineItems: ev.lineItems,
    });
  });

  return {
    partyType: "SUPPLIER",
    partyId: supplier.id,
    partyName: supplier.name,
    phone: supplier.phone,
    address: supplier.address,
    openingBalance,
    totalDebit,
    totalCredit,
    closingBalance: currentBalance,
    rows,
  };
}

// ============================================================
// Task 3: Excel (.xlsx) & PDF Export Helpers
// ============================================================

export function exportRowsToExcel(
  fileName: string,
  sheetName: string,
  rows: Record<string, string | number | null | undefined>[]
): void {
  const safeRows = rows.length > 0 ? rows : [{ ملاحظة: "لا توجد بيانات" }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const cleanName = fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`;
  XLSX.writeFile(wb, cleanName);
}

export function exportMultiSheetExcelBackup(
  fileName: string,
  sheets: { name: string; rows: Record<string, string | number | null | undefined>[] }[]
): void {
  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];

  sheets.forEach((sheet) => {
    const safeRows = sheet.rows.length > 0 ? sheet.rows : [{ ملاحظة: "لا توجد سجلات" }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  });

  XLSX.writeFile(wb, fileName.endsWith(".xlsx") ? fileName : `${fileName}.xlsx`);
}

export async function exportHtmlElementToPdf(element: HTMLElement | null, fileName: string): Promise<boolean> {
  if (!element) return false;
  try {
    const opt = {
      margin: [8, 8, 8, 8] as [number, number, number, number],
      filename: fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`,
      image: { type: "jpeg" as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
      jsPDF: { unit: "mm" as const, format: "a4" as const, orientation: "portrait" as const },
    };
    await html2pdf().set(opt).from(element).save();
    return true;
  } catch {
    return false;
  }
}

// ============================================================
// Task 4: Financial Statements Calculator (Revenues/Expenses, P&L, Income Statement, Balance Sheet)
// ============================================================

export function computePharmacyFinancialStatements(
  medicines: ShareableMedicine[],
  sales: ShareableSale[],
  vouchers: ShareableVoucher[],
  customers: ShareableCustomer[],
  suppliers: ShareableSupplier[],
  purchaseLogs: ShareablePurchaseLog[]
): PharmacyFinancialStatements {
  const medMap = new Map<string, ShareableMedicine>();
  medicines.forEach((m) => medMap.set(m.id, m));

  const completedSales = sales.filter((s) => s.status !== "RETURNED");
  const returnedSales = sales.filter((s) => s.status === "RETURNED");

  let netSalesRevenue = 0;
  let salesDiscounts = 0;
  let estimatedCOGS = 0;
  let cashSalesCollected = 0;
  let cardAndTransferCollected = 0;

  completedSales.forEach((s) => {
    const amt = Number(s.total_amount) || 0;
    const disc = Number(s.discount) || 0;
    netSalesRevenue += amt;
    salesDiscounts += disc;

    const normalizedMethod = (s.payment_method || "").toUpperCase();
    if (normalizedMethod === "CASH") cashSalesCollected += amt;
    else if (normalizedMethod === "CARD" || normalizedMethod === "TRANSFER") cardAndTransferCollected += amt;

    (s.items || []).forEach((it) => {
      const med = it.medicine_id ? medMap.get(it.medicine_id) : undefined;
      const unitCost = med ? Number(med.purchase_price) || 0 : 0;
      estimatedCOGS += unitCost * (Number(it.quantity) || 0);
    });
  });

  const grossCompletedSales = netSalesRevenue + salesDiscounts;
  const returnedSalesTotal = returnedSales.reduce((s, r) => s + (Number(r.total_amount) || 0), 0);

  const receiptVouchersTotal = vouchers
    .filter((v) => v.voucher_type === "RECEIPT" && !/^سداد فاتورة رقم\s+/.test((v.notes || "").trim()))
    .reduce((s, v) => s + (Number(v.amount) || 0), 0);

  const paymentVouchersTotal = vouchers
    .filter((v) => v.voucher_type === "PAYMENT")
    .reduce((s, v) => s + (Number(v.amount) || 0), 0);

  const purchasesTotal = purchaseLogs.reduce((s, p) => s + (Number(p.totalCost) || 0), 0);

  // سندات الصرف غير المرتبطة بمورد مسجل تُعامل كمصروفات تشغيلية، بالإضافة لأي مصروفات
  const supplierNames = new Set(suppliers.map((sp) => sp.name.trim()));
  const operatingExpenses = vouchers
    .filter((v) => v.voucher_type === "PAYMENT" && !v.party_id && !supplierNames.has(v.party_name.trim()))
    .reduce((s, v) => s + (Number(v.amount) || 0), 0);

  const grossProfit = netSalesRevenue - estimatedCOGS;
  const netProfit = grossProfit - operatingExpenses;
  const grossMarginPercent = netSalesRevenue > 0 ? (grossProfit / netSalesRevenue) * 100 : 0;
  const netMarginPercent = netSalesRevenue > 0 ? (netProfit / netSalesRevenue) * 100 : 0;

  const estimatedCashAndBank = Math.max(
    0,
    cashSalesCollected + cardAndTransferCollected + receiptVouchersTotal - paymentVouchersTotal
  );
  const accountsReceivable = customers.reduce((s, c) => s + Math.max(0, Number(c.balance) || 0), 0);
  const inventoryAtCost = medicines.reduce(
    (s, m) => s + Math.max(0, Number(m.quantity) || 0) * Math.max(0, Number(m.purchase_price) || 0),
    0
  );
  const totalAssets = estimatedCashAndBank + accountsReceivable + inventoryAtCost;
  const accountsPayable = suppliers.reduce((s, sp) => s + Math.max(0, Number(sp.balance) || 0), 0);
  const totalLiabilities = accountsPayable;
  const netEquity = totalAssets - totalLiabilities;

  return {
    grossCompletedSales,
    salesDiscounts,
    returnedSalesTotal,
    netSalesRevenue,
    receiptVouchersTotal,
    paymentVouchersTotal,
    purchasesTotal,
    estimatedCOGS,
    grossProfit,
    operatingExpenses,
    netProfit,
    grossMarginPercent,
    netMarginPercent,
    estimatedCashAndBank,
    cashSalesCollected,
    cardAndTransferCollected,
    accountsReceivable,
    inventoryAtCost,
    totalAssets,
    accountsPayable,
    totalLiabilities,
    netEquity,
  };
}

// ============================================================
// Task 5: Backup & Excel/CSV Import Parsers
// ============================================================

export function downloadJsonFile(fileName: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName.endsWith(".json") ? fileName : `${fileName}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadImportTemplateExcel(target: "MEDICINES" | "CUSTOMERS" | "SUPPLIERS"): void {
  if (target === "MEDICINES") {
    exportRowsToExcel("template_facility_items", "Items", [
      {
        "اسم الصنف": "منتج قياسي مثال",
        "الباركود": "6281001234567",
        "التصنيف": "تصنيف عام",
        "سعر الشراء": 800,
        "سعر البيع": 1200,
        "الكمية": 50,
        "حد التنبيه": 10,
        "تاريخ الانتهاء": "2027-12-31",
      },
    ]);
  } else if (target === "CUSTOMERS") {
    exportRowsToExcel("template_facility_customers", "Customers", [
      {
        "اسم العميل": "أحمد محمد علي",
        "رقم الهاتف": "777123456",
        "العنوان": "صنعاء - شارع الستين",
        "الرصيد": 0,
      },
    ]);
  } else {
    exportRowsToExcel("template_facility_suppliers", "Suppliers", [
      {
        "اسم المورد": "شركة التوريد الحديثة",
        "رقم الهاتف": "770998877",
        "العنوان": "صنعاء - التحرير",
        "الرصيد": 0,
      },
    ]);
  }
}

function getFieldByAliases(row: Record<string, any>, aliases: string[]): string {
  const keys = Object.keys(row);
  for (const alias of aliases) {
    const exact = keys.find((k) => k.trim().toLowerCase() === alias.toLowerCase());
    if (exact && row[exact] !== undefined && row[exact] !== null && String(row[exact]).trim() !== "") {
      return String(row[exact]).trim();
    }
  }
  return "";
}

export async function parseSpreadsheetImportFile(
  file: File,
  target: "MEDICINES" | "CUSTOMERS" | "SUPPLIERS"
): Promise<{ rows: any[]; error?: string }> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return { rows: [], error: "الملف لا يحتوي على أي ورقة عمل صالحة." };
    }
    const sheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });
    if (!Array.isArray(rawRows) || rawRows.length === 0) {
      return { rows: [], error: "الملف فارغ ولا يحتوي على صفوف بيانات." };
    }

    if (target === "MEDICINES") {
      const mapped = rawRows
        .map((r) => {
          const name = getFieldByAliases(r, ["اسم الصنف", "اسم المنتج", "الصنف", "المنتج", "اسم الدواء", "الدواء", "الاسم", "name", "medicine_name", "item"]);
          if (!name) return null;
          return {
            name,
            barcode: getFieldByAliases(r, ["الباركود", "barcode", "code"]) || null,
            category: getFieldByAliases(r, ["التصنيف", "القسم", "category"]) || "أخرى",
            purchase_price: Math.max(0, Number(getFieldByAliases(r, ["سعر الشراء", "الشراء", "purchase_price", "cost"])) || 0),
            selling_price: Math.max(0, Number(getFieldByAliases(r, ["سعر البيع", "البيع", "selling_price", "price"])) || 0),
            quantity: Math.max(0, Math.floor(Number(getFieldByAliases(r, ["الكمية", "الرصيد", "quantity", "qty"])) || 0)),
            min_quantity: Math.max(1, Math.floor(Number(getFieldByAliases(r, ["حد التنبيه", "الحد الأدنى", "min_quantity", "min"])) || 10)),
            expiry_date: getFieldByAliases(r, ["تاريخ الانتهاء", "الصلاحية", "expiry_date", "expiry"]) || null,
          };
        })
        .filter(Boolean);
      return { rows: mapped };
    }

    if (target === "CUSTOMERS") {
      const mapped = rawRows
        .map((r) => {
          const name = getFieldByAliases(r, ["اسم العميل", "العميل", "الاسم", "name", "customer_name"]);
          if (!name) return null;
          return {
            name,
            phone: getFieldByAliases(r, ["رقم الهاتف", "الهاتف", "الجوال", "phone", "mobile"]) || null,
            address: getFieldByAliases(r, ["العنوان", "الموقع", "address"]) || null,
            balance: Number(getFieldByAliases(r, ["الرصيد", "الذمة", "balance"])) || 0,
          };
        })
        .filter(Boolean);
      return { rows: mapped };
    }

    const mapped = rawRows
      .map((r) => {
        const name = getFieldByAliases(r, ["اسم المورد", "المورد", "الشركة", "الاسم", "name", "supplier_name"]);
        if (!name) return null;
        return {
          name,
          phone: getFieldByAliases(r, ["رقم الهاتف", "الهاتف", "الجوال", "phone", "mobile"]) || null,
          address: getFieldByAliases(r, ["العنوان", "الموقع", "address"]) || null,
          balance: Number(getFieldByAliases(r, ["الرصيد", "المستحق", "balance"])) || 0,
        };
      })
      .filter(Boolean);
    return { rows: mapped };
  } catch (err: any) {
    return { rows: [], error: err?.message || "تعذر قراءة ملف Excel / CSV." };
  }
}

export interface ImportValidationResult {
  validRows: any[];
  errors: string[];
  warnings: string[];
}

export function validateSpreadsheetImportRows(
  rows: any[],
  target: "MEDICINES" | "CUSTOMERS" | "SUPPLIERS"
): ImportValidationResult {
  const validRows: any[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const seenBarcodes = new Set<string>();

  rows.forEach((row, index) => {
    const rowNum = index + 1;
    const cleanName = String(row?.name || "").trim();
    if (!cleanName) {
      errors.push(`الصف ${rowNum}: الاسم مطلوب ولا يمكن تركه فارغاً.`);
      return;
    }

    if (target === "MEDICINES") {
      const purchase = Number(row.purchase_price);
      const selling = Number(row.selling_price);
      const qty = Number(row.quantity);
      if (!Number.isFinite(purchase) || purchase < 0) {
        errors.push(`الصف ${rowNum} (${cleanName}): سعر الشراء غير صالح.`);
        return;
      }
      if (!Number.isFinite(selling) || selling < 0) {
        errors.push(`الصف ${rowNum} (${cleanName}): سعر البيع غير صالح.`);
        return;
      }
      if (!Number.isFinite(qty) || qty < 0) {
        errors.push(`الصف ${rowNum} (${cleanName}): الكمية غير صالحة.`);
        return;
      }
      if (selling > 0 && purchase > selling) {
        warnings.push(`الصف ${rowNum} (${cleanName}): سعر البيع أقل من سعر الشراء.`);
      }
      const barcode = row.barcode ? String(row.barcode).trim() : "";
      if (barcode) {
        if (seenBarcodes.has(barcode)) {
          warnings.push(`الصف ${rowNum} (${cleanName}): الباركود (${barcode}) مكرر داخل الملف.`);
        }
        seenBarcodes.add(barcode);
      }
      if (row.expiry_date && !/^\d{4}-\d{2}-\d{2}$/.test(String(row.expiry_date).trim())) {
        warnings.push(`الصف ${rowNum} (${cleanName}): يفضل تنسيق تاريخ الانتهاء YYYY-MM-DD.`);
      }
    }

    validRows.push(row);
  });

  return { validRows, errors, warnings };
}

