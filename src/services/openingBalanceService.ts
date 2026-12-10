/**
 * 📁 src/services/openingBalanceService.ts
 * خدمة ترحيل الأرصدة الافتتاحية للسنة المالية الجديدة (العملاء، الموردون، الصناديق، البنوك، المخزون، والحسابات الدائمة)
 * تضمن توازن القيد الافتتاحي (Debit === Credit) والعزل الكامل بـ tenant_slug
 */

import { supabase } from "../lib/supabaseClient";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CurrencyCode,
  Customer,
  InventoryItem,
  StockMovement,
  Vendor,
} from "../types/erp";
import {
  assertBalancedClosingEntry,
  ClosingJournalLine,
  FiscalClosingEntryRow,
} from "./fiscalClosingService";

export type OpeningEntityType =
  | "CUSTOMER"
  | "VENDOR"
  | "CASH_VAULT"
  | "BANK_ACCOUNT"
  | "INVENTORY"
  | "GL_ACCOUNT";

export interface FiscalOpeningBalanceRow {
  id: string;
  tenant_slug: string;
  closing_id: string;
  target_fiscal_year_start: string;
  target_fiscal_year_end: string;
  entity_type: OpeningEntityType;
  entity_id: string;
  entity_code: string;
  entity_name: string;
  gl_account_id: string;
  debit_amount: number;
  credit_amount: number;
  net_balance: number;
  currency: string;
  valuation_method: string;
  quantity: number;
  unit_cost: number;
  notes: string;
  created_at?: string;
}

export interface RollForwardInput {
  tenantSlug: string;
  closingId: string;
  targetFiscalYearStart: string;
  targetFiscalYearEnd: string;
  baseCurrency: CurrencyCode | string;
  createdBy: string;
  customers: Customer[];
  vendors: Vendor[];
  cashVaults: CashVaultItem[];
  bankAccounts: BankAccountItem[];
  inventoryItems: InventoryItem[];
  stockMovements?: StockMovement[];
  accounts?: Account[];
  netProfitToRetained?: number;
  retainedEarningsAccountId?: string;
}

export interface RollForwardResult {
  ok: boolean;
  openingBalances: FiscalOpeningBalanceRow[];
  openingEntry?: FiscalClosingEntryRow;
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  error?: string;
}

function round4(val: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 10000) / 10000;
}

/**
 * حساب تكلفة الوحدة وقيمة المخزون وفق سياسة التقييم المعتمدة (FIFO أو المتوسط المرجح)
 */
export function computeInventoryOpeningValuation(
  item: InventoryItem,
  movements: StockMovement[] = []
): {
  valuationMethod: string;
  quantity: number;
  unitCost: number;
  totalValue: number;
} {
  const qty = Math.max(0, Number(item.quantityOnHand) || 0);
  const fallbackCost = Math.max(0, Number(item.costPrice ?? item.unitCost) || 0);
  const method = (item.valuationMethod || "WEIGHTED_AVERAGE").toUpperCase();

  if (qty <= 0) {
    return {
      valuationMethod: method,
      quantity: 0,
      unitCost: round4(fallbackCost),
      totalValue: 0,
    };
  }

  const itemInboundMoves = (Array.isArray(movements) ? movements : [])
    .filter((m) => {
      if (!m || m.itemId !== item.id) return false;
      const t = String(m.type || "").toUpperCase();
      return (
        t === "PURCHASE" ||
        t === "IN" ||
        t === "TRANSFER_IN" ||
        t === "ADJUSTMENT_ADD" ||
        t.includes("توريد")
      );
    })
    .filter((m) => Number(m.quantity) > 0 && Number((m as any).unitCost ?? (m as any).costPrice) > 0)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));

  if (itemInboundMoves.length === 0) {
    return {
      valuationMethod: method,
      quantity: round4(qty),
      unitCost: round4(fallbackCost),
      totalValue: round4(qty * fallbackCost),
    };
  }

  if (method === "FIFO") {
    // في FIFO نستهلك الدفعات الأقدم أولاً فتبقى الكمية المتوفرة من أحدث الدفعات
    let remainingToValue = qty;
    let fifoTotal = 0;
    for (let i = itemInboundMoves.length - 1; i >= 0 && remainingToValue > 0; i--) {
      const mv = itemInboundMoves[i] as any;
      const batchQty = Math.min(remainingToValue, Number(mv.quantity) || 0);
      const batchCost = Number(mv.unitCost ?? mv.costPrice) || fallbackCost;
      fifoTotal += batchQty * batchCost;
      remainingToValue -= batchQty;
    }
    if (remainingToValue > 0) {
      fifoTotal += remainingToValue * fallbackCost;
    }
    const effectiveUnitCost = qty > 0 ? fifoTotal / qty : fallbackCost;
    return {
      valuationMethod: "FIFO",
      quantity: round4(qty),
      unitCost: round4(effectiveUnitCost),
      totalValue: round4(fifoTotal),
    };
  }

  // المتوسط المرجح (WEIGHTED_AVERAGE)
  let totalBatchQty = 0;
  let totalBatchCost = 0;
  for (const mv of itemInboundMoves as any[]) {
    const q = Number(mv.quantity) || 0;
    const c = Number(mv.unitCost ?? mv.costPrice) || fallbackCost;
    totalBatchQty += q;
    totalBatchCost += q * c;
  }
  const weightedUnitCost = totalBatchQty > 0 ? totalBatchCost / totalBatchQty : fallbackCost;

  return {
    valuationMethod: method,
    quantity: round4(qty),
    unitCost: round4(weightedUnitCost),
    totalValue: round4(qty * weightedUnitCost),
  };
}

/**
 * بناء صفوف الأرصدة الافتتاحية المجهزة للترحيل للسنة الجديدة
 */
export function prepareOpeningBalanceRows(
  input: RollForwardInput
): FiscalOpeningBalanceRow[] {
  const {
    tenantSlug,
    closingId,
    targetFiscalYearStart,
    targetFiscalYearEnd,
    baseCurrency,
    customers = [],
    vendors = [],
    cashVaults = [],
    bankAccounts = [],
    inventoryItems = [],
    stockMovements = [],
    accounts = [],
    netProfitToRetained = 0,
    retainedEarningsAccountId = "",
  } = input;

  const rows: FiscalOpeningBalanceRow[] = [];
  const defaultCurrency = String(baseCurrency || "YER_SANAA");

  // 1) العملاء (الرصيد الموجب مدين، والسالب دائن كدفعة مقدمة)
  (Array.isArray(customers) ? customers : []).forEach((c) => {
    if (!c?.id) return;
    const bal = round4(Number(c.currentBalance) || 0);
    rows.push({
      id: `${closingId}-CUST-${c.id}`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      target_fiscal_year_start: targetFiscalYearStart,
      target_fiscal_year_end: targetFiscalYearEnd,
      entity_type: "CUSTOMER",
      entity_id: c.id,
      entity_code: c.code || "",
      entity_name: c.nameAr || c.name || "عميل",
      gl_account_id: c.glAccountId || "110301",
      debit_amount: bal >= 0 ? bal : 0,
      credit_amount: bal < 0 ? round4(Math.abs(bal)) : 0,
      net_balance: bal,
      currency: c.currency || defaultCurrency,
      valuation_method: "",
      quantity: 0,
      unit_cost: 0,
      notes: "رصيد عميل مرحّل للسنة المالية الجديدة",
    });
  });

  // 2) الموردون (الرصيد الموجب دائن، والسالب مدين كدفعة مقدمة)
  (Array.isArray(vendors) ? vendors : []).forEach((v) => {
    if (!v?.id) return;
    const bal = round4(Number(v.currentBalance) || 0);
    rows.push({
      id: `${closingId}-VEND-${v.id}`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      target_fiscal_year_start: targetFiscalYearStart,
      target_fiscal_year_end: targetFiscalYearEnd,
      entity_type: "VENDOR",
      entity_id: v.id,
      entity_code: v.code || "",
      entity_name: v.nameAr || v.name || "مورد",
      gl_account_id: v.glAccountId || "210101",
      debit_amount: bal < 0 ? round4(Math.abs(bal)) : 0,
      credit_amount: bal >= 0 ? bal : 0,
      net_balance: bal,
      currency: v.currency || defaultCurrency,
      valuation_method: "",
      quantity: 0,
      unit_cost: 0,
      notes: "رصيد مورد مرحّل للسنة المالية الجديدة",
    });
  });

  // 3) الصناديق النقدية
  (Array.isArray(cashVaults) ? cashVaults : []).forEach((vault) => {
    if (!vault?.id) return;
    const bal = round4(Number(vault.currentBalance) || 0);
    rows.push({
      id: `${closingId}-VAULT-${vault.id}`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      target_fiscal_year_start: targetFiscalYearStart,
      target_fiscal_year_end: targetFiscalYearEnd,
      entity_type: "CASH_VAULT",
      entity_id: vault.id,
      entity_code: vault.code || vault.id,
      entity_name: vault.nameAr || vault.name || "صندوق نقدي",
      gl_account_id: vault.glAccountId || "110101",
      debit_amount: bal >= 0 ? bal : 0,
      credit_amount: bal < 0 ? round4(Math.abs(bal)) : 0,
      net_balance: bal,
      currency: vault.currency || defaultCurrency,
      valuation_method: "",
      quantity: 0,
      unit_cost: 0,
      notes: "رصيد صندوق نقدي مرحّل",
    });
  });

  // 4) الحسابات البنكية
  (Array.isArray(bankAccounts) ? bankAccounts : []).forEach((bank) => {
    if (!bank?.id) return;
    const bal = round4(Number(bank.currentBalance) || 0);
    rows.push({
      id: `${closingId}-BANK-${bank.id}`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      target_fiscal_year_start: targetFiscalYearStart,
      target_fiscal_year_end: targetFiscalYearEnd,
      entity_type: "BANK_ACCOUNT",
      entity_id: bank.id,
      entity_code: bank.accountNumber || bank.id,
      entity_name: bank.bankNameAr || bank.bankName || "حساب بنكي",
      gl_account_id: bank.glAccountId || "110201",
      debit_amount: bal >= 0 ? bal : 0,
      credit_amount: bal < 0 ? round4(Math.abs(bal)) : 0,
      net_balance: bal,
      currency: bank.currency || defaultCurrency,
      valuation_method: "",
      quantity: 0,
      unit_cost: 0,
      notes: "رصيد بنكي مرحّل",
    });
  });

  // 5) المخزون (الكميات × التكلفة حسب سياسة التقييم)
  (Array.isArray(inventoryItems) ? inventoryItems : []).forEach((item) => {
    if (!item?.id) return;
    const val = computeInventoryOpeningValuation(item, stockMovements);
    rows.push({
      id: `${closingId}-INV-${item.id}`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      target_fiscal_year_start: targetFiscalYearStart,
      target_fiscal_year_end: targetFiscalYearEnd,
      entity_type: "INVENTORY",
      entity_id: item.id,
      entity_code: item.code || item.sku || "",
      entity_name: item.nameAr || item.name || "صنف مخزني",
      gl_account_id: "110401",
      debit_amount: val.totalValue >= 0 ? val.totalValue : 0,
      credit_amount: 0,
      net_balance: val.totalValue,
      currency: item.currency || defaultCurrency,
      valuation_method: val.valuationMethod,
      quantity: val.quantity,
      unit_cost: val.unitCost,
      notes: `ترحيل مخزون (${val.valuationMethod})`,
    });
  });

  // 6) الحسابات الدائمة في الميزانية (أصول / التزامات / حقوق ملكية) إن وُجدت
  (Array.isArray(accounts) ? accounts : [])
    .filter(
      (a) =>
        a &&
        !a.isHeader &&
        (a.category === "ASSET" || a.category === "LIABILITY" || a.category === "EQUITY")
    )
    .forEach((acc) => {
      let bal = Number(acc.currentBalance) || 0;
      if (retainedEarningsAccountId && acc.id === retainedEarningsAccountId) {
        bal += Number(netProfitToRetained) || 0;
      }
      bal = round4(bal);
      if (Math.abs(bal) < 0.0001) return;

      const isDebitNormal = acc.category === "ASSET" || acc.nature === "DEBIT";
      const debit =
        (isDebitNormal && bal >= 0) || (!isDebitNormal && bal < 0)
          ? round4(Math.abs(bal))
          : 0;
      const credit =
        (!isDebitNormal && bal >= 0) || (isDebitNormal && bal < 0)
          ? round4(Math.abs(bal))
          : 0;

      rows.push({
        id: `${closingId}-GL-${acc.id}`,
        tenant_slug: tenantSlug,
        closing_id: closingId,
        target_fiscal_year_start: targetFiscalYearStart,
        target_fiscal_year_end: targetFiscalYearEnd,
        entity_type: "GL_ACCOUNT",
        entity_id: acc.id,
        entity_code: acc.code || acc.id,
        entity_name: acc.nameAr || acc.name || acc.code,
        gl_account_id: acc.id,
        debit_amount: debit,
        credit_amount: credit,
        net_balance: bal,
        currency: acc.currency === "MULTI" ? defaultCurrency : acc.currency || defaultCurrency,
        valuation_method: "",
        quantity: 0,
        unit_cost: 0,
        notes: "رصيد ميزانية دائم مرحّل",
      });
    });

  return rows;
}

/**
 * بناء القيد الافتتاحي المتوازن (Debit === Credit) للسنة المالية الجديدة
 */
export function buildOpeningJournalEntry(params: {
  tenantSlug: string;
  closingId: string;
  targetFiscalYearStart: string;
  currency: string;
  createdBy: string;
  rows: FiscalOpeningBalanceRow[];
}): FiscalClosingEntryRow {
  const { tenantSlug, closingId, targetFiscalYearStart, currency, createdBy, rows } = params;

  // نفضّل الحسابات الدائمة في الأستاذ العام إذا كانت متوفرة، وإلا نبني من الأرصدة الفرعية
  const glRows = rows.filter((r) => r.entity_type === "GL_ACCOUNT");
  const sourceRows =
    glRows.length > 0
      ? glRows
      : rows.filter((r) => r.debit_amount > 0 || r.credit_amount > 0);

  const lines: ClosingJournalLine[] = sourceRows
    .filter((r) => r.debit_amount > 0 || r.credit_amount > 0)
    .map((r) => ({
      accountId: r.gl_account_id || r.entity_id,
      accountCode: r.entity_code || r.entity_id,
      accountName: r.entity_name,
      debit: round4(r.debit_amount),
      credit: round4(r.credit_amount),
      memo: r.notes,
    }));

  let totalDebit = round4(lines.reduce((s, l) => s + l.debit, 0));
  let totalCredit = round4(lines.reduce((s, l) => s + l.credit, 0));
  const diff = round4(totalDebit - totalCredit);

  // ضمان توازن القيد الافتتاحي رياضياً عبر حساب تسوية الأرصدة الافتتاحية عند وجود فرق فرعي
  if (Math.abs(diff) >= 0.0001) {
    lines.push({
      accountId: "399999",
      accountCode: "399999",
      accountName: "حساب تسوية الأرصدة الافتتاحية (رأس المال العامل)",
      debit: diff < 0 ? round4(Math.abs(diff)) : 0,
      credit: diff > 0 ? round4(diff) : 0,
      memo: "توازن القيد الافتتاحي للسنة المالية الجديدة",
    });
    totalDebit = round4(lines.reduce((s, l) => s + l.debit, 0));
    totalCredit = round4(lines.reduce((s, l) => s + l.credit, 0));
  }

  const targetYear = (targetFiscalYearStart || "").slice(0, 4) || "NEW";

  const entry: FiscalClosingEntryRow = {
    id: `${closingId}-OPEN`,
    tenant_slug: tenantSlug,
    closing_id: closingId,
    entry_number: `OPEN-${targetYear}`,
    entry_type: "OPENING_BALANCE",
    entry_date: targetFiscalYearStart,
    description: `القيد الافتتاحي للسنة المالية الجديدة (${targetFiscalYearStart})`,
    total_debit: totalDebit,
    total_credit: totalCredit,
    is_locked: false,
    lines,
    currency,
    created_by: createdBy || "المدير العام",
  };

  if (!assertBalancedClosingEntry(entry)) {
    throw new Error("القيد الافتتاحي غير متوازن (Debit !== Credit).");
  }

  return entry;
}

/**
 * تنفيذ ترحيل الأرصدة الافتتاحية وحفظها في Supabase معزولة بـ tenant_slug
 */
export async function rollForwardOpeningBalances(
  input: RollForwardInput
): Promise<RollForwardResult> {
  if (!input.tenantSlug) {
    return {
      ok: false,
      openingBalances: [],
      totalDebit: 0,
      totalCredit: 0,
      isBalanced: false,
      error: "معرف المنشأة (tenant_slug) مفقود.",
    };
  }

  try {
    const openingBalances = prepareOpeningBalanceRows(input);
    const openingEntry = buildOpeningJournalEntry({
      tenantSlug: input.tenantSlug,
      closingId: input.closingId,
      targetFiscalYearStart: input.targetFiscalYearStart,
      currency: String(input.baseCurrency || "YER_SANAA"),
      createdBy: input.createdBy,
      rows: openingBalances,
    });

    // تنظيف أي أرصدة افتتاحية قديمة لنفس الإغلاق عند إعادة الترحيل
    await supabase
      .from("fiscal_opening_balances")
      .delete()
      .eq("tenant_slug", input.tenantSlug)
      .eq("closing_id", input.closingId);

    await supabase
      .from("fiscal_closing_entries")
      .delete()
      .eq("tenant_slug", input.tenantSlug)
      .eq("closing_id", input.closingId)
      .eq("entry_type", "OPENING_BALANCE");

    if (openingBalances.length > 0) {
      const { error: obErr } = await supabase
        .from("fiscal_opening_balances")
        .insert(openingBalances);
      if (obErr) {
        return {
          ok: false,
          openingBalances: [],
          totalDebit: openingEntry.total_debit,
          totalCredit: openingEntry.total_credit,
          isBalanced: false,
          error: obErr.message,
        };
      }
    }

    if (openingEntry.lines.length > 0) {
      const { error: entErr } = await supabase
        .from("fiscal_closing_entries")
        .insert([openingEntry]);
      if (entErr) {
        return {
          ok: false,
          openingBalances,
          totalDebit: openingEntry.total_debit,
          totalCredit: openingEntry.total_credit,
          isBalanced: false,
          error: entErr.message,
        };
      }
    }

    return {
      ok: true,
      openingBalances,
      openingEntry,
      totalDebit: openingEntry.total_debit,
      totalCredit: openingEntry.total_credit,
      isBalanced: Math.abs(openingEntry.total_debit - openingEntry.total_credit) < 0.001,
    };
  } catch (err: any) {
    return {
      ok: false,
      openingBalances: [],
      totalDebit: 0,
      totalCredit: 0,
      isBalanced: false,
      error: err?.message || "فشل ترحيل الأرصدة الافتتاحية للسنة الجديدة.",
    };
  }
}

/**
 * جلب الأرصدة الافتتاحية المرحّلة من Supabase
 */
export async function fetchOpeningBalances(
  tenantSlug: string,
  closingId?: string
): Promise<FiscalOpeningBalanceRow[]> {
  try {
    let query = supabase
      .from("fiscal_opening_balances")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("entity_type", { ascending: true });

    if (closingId) {
      query = query.eq("closing_id", closingId);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data)) return [];
    return data as FiscalOpeningBalanceRow[];
  } catch {
    return [];
  }
}
