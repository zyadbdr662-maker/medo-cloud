import { sharedSupabaseClient } from "../lib/supabaseClient";
import { TenantIsolationService } from "./tenantIsolationService";

/**
 * ============================================================
 * 📁 الملف: src/services/partnershipV2Service.ts
 * الوظيفة: طبقة البيانات والحسابات الموحدة لوحدة الشراكة والموقف المالي (2022–2026)
 * المصدر: Supabase حصراً (بدون أي استخدام لـ localStorage)
 * العزل: كل استعلام يحتوي على .eq("tenant_slug", activeSlug)
 * ============================================================
 */

export const PARTNERSHIP_YEARS = [2022, 2023, 2024, 2025, 2026] as const;
export type PartnershipFiscalYearNumber = (typeof PARTNERSHIP_YEARS)[number];

export const DEFAULT_SHARE_VALUES: Record<number, number> = {
  2022: 1_700_000,
  2023: 4_000_000,
  2024: 4_000_000,
  2025: 5_000_000,
  2026: 5_000_000,
};

export const DEFAULT_SALARY_EXPENSES: Record<number, number> = {
  2022: 1_100_000,
  2023: 1_800_000,
  2024: 2_400_000,
  2025: 3_000_000,
  2026: 3_600_000,
};

export const DEFAULT_RENT_EXPENSE = 300_000;
export const DEFAULT_MANAGEMENT_FEE_PERCENT = 10;
export const BADR_PARTNERSHIP_DEBT = 650_000;
export const SALIM_ADVANCE_RENT_CONTRIBUTION = 5_000_000;
export const ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE = 3_000_000;
export const DEFAULT_TOTAL_SHARES = 7.5;

export type StatementType =
  | "trading"
  | "income"
  | "balance_sheet"
  | "cash_flow"
  | "financial_analysis";

export interface PartnershipFiscalYear {
  id?: string;
  tenant_slug: string;
  fiscal_year: number;
  status: "open" | "closed";
  share_value: number;
  salary_expense: number;
  rent_expense: number;
  management_fee_percent: number;
  management_fee_amount: number;
  opening_retained_earnings: number;
  net_profit: number;
  closing_retained_earnings: number;
  notes?: string | null;
  closed_at?: string | null;
  reopened_at?: string | null;
  reopen_reason?: string | null;
}

export interface PartnershipPartner {
  id?: string;
  tenant_slug: string;
  name: string;
  shares: number;
  join_year: number;
  is_active: boolean;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
}

export interface PartnershipCapitalEntry {
  id?: string;
  tenant_slug: string;
  fiscal_year: number;
  partner_name: string;
  entry_type: string;
  shares: number;
  share_value: number;
  amount: number;
  entry_date?: string | null;
  description?: string | null;
  notes?: string | null;
}

export interface PartnershipWithdrawal {
  id?: string;
  tenant_slug: string;
  fiscal_year: number;
  partner_name: string;
  withdrawal_type: "cash" | "goods";
  amount: number;
  item_name?: string | null;
  qty?: number | null;
  unit?: string | null;
  unit_price?: number | null;
  withdrawal_date: string;
  payment_method?: string | null;
  notes?: string | null;
}

export interface TradingStatementData {
  opening_inventory: number;
  purchases: number;
  purchase_returns: number;
  closing_inventory: number;
  sales: number;
  sales_returns: number;
  // Computed fields stored in JSONB for reports
  net_sales?: number;
  net_purchases?: number;
  cogs?: number;
  gross_profit?: number;
}

export interface ExpenseLineItem {
  id: string;
  label: string;
  amount: number;
}

export interface IncomeStatementData {
  revenues: number;
  other_revenues: number;
  expenses: ExpenseLineItem[];
  salary_expense: number;
  rent_expense: number;
  management_fee_percent: number;
  // Computed fields
  total_operating_expenses?: number;
  profit_before_mgmt_fee?: number;
  management_fee_amount?: number;
  net_profit?: number;
}

export interface PartnerEquityLine {
  partner_name: string;
  amount: number;
}

export interface BalanceSheetData {
  // Assets
  cash: number;
  bank: number;
  inventory: number;
  receivables: number;
  fixed_assets: number;
  other_assets: number;
  // Liabilities
  payables: number;
  badr_debt: number;
  other_liabilities: number;
  // Equity
  partner_capitals: PartnerEquityLine[];
  opening_retained_earnings: number;
  net_profit: number;
  withdrawals_deduction: number;
  other_equity: number;
  // Totals
  total_assets?: number;
  total_liabilities?: number;
  total_equity?: number;
}

export interface CashFlowData {
  operating_inflows: number;
  operating_outflows: number;
  investing_inflows: number;
  investing_outflows: number;
  financing_inflows: number;
  financing_outflows: number;
  opening_cash: number;
  // Computed
  net_operating?: number;
  net_investing?: number;
  net_financing?: number;
  net_change?: number;
  closing_cash?: number;
}

export interface FinancialAnalysisData {
  gross_margin_percent: number;
  net_margin_percent: number;
  current_ratio: number;
  quick_ratio: number;
  debt_ratio_percent: number;
  debt_to_equity_percent: number;
  roe_percent: number;
  roa_percent: number;
  partner_roi: Array<{
    partner_name: string;
    shares: number;
    share_percent: number;
    capital: number;
    profit_share: number;
    roi_percent: number;
  }>;
}

export interface PartnershipFinancialStatement<T = Record<string, any>> {
  id?: string;
  tenant_slug: string;
  fiscal_year: number;
  statement_type: StatementType;
  data: T;
  total_debit: number;
  total_credit: number;
  is_balanced: boolean;
  updated_at?: string;
}

export interface PartnershipProfitShare {
  id?: string;
  tenant_slug: string;
  fiscal_year: number;
  partner_name: string;
  share_percent: number;
  gross_share: number;
  withdrawals_offset: number;
  net_share: number;
  paid: boolean;
  paid_at?: string | null;
}

export interface PartnershipAuditLogEntry {
  id?: string;
  tenant_slug: string;
  table_name?: string | null;
  record_id?: string | null;
  fiscal_year?: number | null;
  action: string;
  actor?: string | null;
  user_email?: string | null;
  old_data?: Record<string, any> | null;
  new_data?: Record<string, any> | null;
  details?: string | Record<string, any> | null;
  created_at?: string | null;
}

export interface PartnerSummaryRow {
  partner: PartnershipPartner;
  shares: number;
  sharePercent: number;
  totalCapital: number;
  capitalEntries: PartnershipCapitalEntry[];
  cashWithdrawals: number;
  goodsWithdrawals: number;
  totalWithdrawals: number;
  withdrawalsList: PartnershipWithdrawal[];
  profitSharesByYear: Array<{
    fiscal_year: number;
    share_percent: number;
    gross_share: number;
    withdrawals_offset: number;
    net_share: number;
    paid: boolean;
    paid_at?: string | null;
    source: "stored" | "computed";
  }>;
  totalGrossProfit: number;
  totalNetProfitShare: number;
  debtOwedByPartnership: number;
  netPosition: number;
  roiPercent: number;
}

export function getActivePartnershipSlug(): string {
  try {
    return (TenantIsolationService.resolveActiveTenant() || "medo-tech")
      .trim()
      .toLowerCase();
  } catch {
    return "medo-tech";
  }
}

export function formatPartnershipError(context: string, error: unknown): string {
  if (!error) return `${context}: خطأ غير معروف.`;
  const errObj = error as { message?: string; details?: string; hint?: string; code?: string };
  const parts = [errObj.message || String(error)];
  if (errObj.code) parts.push(`[${errObj.code}]`);
  if (errObj.details) parts.push(`— ${errObj.details}`);
  if (errObj.hint) parts.push(`(${errObj.hint})`);
  return `${context}: ${parts.join(" ")}`;
}

export function formatYER(value: number | null | undefined, showDecimals = false): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
}

export function formatPercent(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0.00%";
  return `${num.toFixed(2)}%`;
}

// ============================================================================
// Exact Fixed-Point Decimal Helpers (BigInt) — Money (2 dp) & Shares (4 dp)
// ============================================================================
export const MONEY_SCALE = 2;
export const SHARE_SCALE = 4;

function normalizeDecimalString(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  return String(raw)
    .trim()
    .replace(/,/g, "")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function parseStrictDecimalToScaledInt(
  raw: unknown,
  scale: number,
  fieldLabel = "القيمة"
): bigint {
  const cleaned = normalizeDecimalString(raw);
  if (!cleaned) {
    throw new Error(`${fieldLabel} مطلوبة.`);
  }
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) {
    throw new Error(`${fieldLabel} غير صالحة (يجب إدخال رقم عشري صحيح).`);
  }
  const sign = match[1] === "-" ? -1n : 1n;
  const intPart = match[2];
  const fracPart = match[3] || "";
  if (fracPart.length > scale) {
    throw new Error(
      `${fieldLabel} تسمح بحد أقصى ${scale} منازل عشرية فقط.`
    );
  }
  const paddedFrac = fracPart.padEnd(scale, "0");
  const absScaled = BigInt(intPart + paddedFrac);
  return sign * absScaled;
}

export function toScaledIntRounded(value: number | string | null | undefined, scale: number): bigint {
  if (value === null || value === undefined || value === "") return 0n;
  if (typeof value === "string") {
    const cleaned = normalizeDecimalString(value);
    const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(cleaned);
    if (m) {
      const sign = m[1] === "-" ? -1n : 1n;
      const intPart = m[2];
      const fracPart = m[3] || "";
      if (fracPart.length <= scale) {
        return sign * BigInt(intPart + fracPart.padEnd(scale, "0"));
      }
      const keep = fracPart.slice(0, scale);
      const nextDigit = Number(fracPart[scale] || "0");
      let absScaled = BigInt(intPart + keep);
      if (nextDigit >= 5) absScaled += 1n;
      return sign * absScaled;
    }
  }
  const num = Number(value);
  if (!Number.isFinite(num)) return 0n;
  if (num === 0) return 0n;
  const sign = num < 0 ? -1n : 1n;
  // Use fixed string with extra precision to avoid IEEE-754 binary half-way drift (e.g. 1.005)
  const absStr = Math.abs(num).toFixed(scale + 6);
  const [intPart, fracRaw = ""] = absStr.split(".");
  const keep = fracRaw.slice(0, scale).padEnd(scale, "0");
  const nextDigit = Number(fracRaw[scale] || "0");
  let absScaled = BigInt(intPart + keep);
  if (nextDigit >= 5) absScaled += 1n;
  return sign * absScaled;
}

export function formatScaledInt(scaled: bigint, scale: number): string {
  const neg = scaled < 0n;
  const abs = neg ? -scaled : scaled;
  const str = abs.toString().padStart(scale + 1, "0");
  if (scale === 0) return `${neg ? "-" : ""}${str}`;
  const intPart = str.slice(0, str.length - scale);
  const fracPart = str.slice(str.length - scale);
  return `${neg ? "-" : ""}${intPart}.${fracPart}`;
}

export function scaledIntToNumber(scaled: bigint, scale: number): number {
  return Number(formatScaledInt(scaled, scale));
}

export function r2Money(value: number | string | null | undefined): number {
  return scaledIntToNumber(toScaledIntRounded(value, MONEY_SCALE), MONEY_SCALE);
}

export function r4Shares(value: number | string | null | undefined): number {
  return scaledIntToNumber(toScaledIntRounded(value, SHARE_SCALE), SHARE_SCALE);
}

/**
 * توزيع نسبي دقيق باستخدام طريقة البواقي الكبرى (Largest Remainder Method)
 * يضمن أن مجموع الحصص يساوي الإجمالي الموزّع تماماً بدون فروقات تقريب.
 */
export function allocateProportionalScaledInt(
  totalScaled: bigint,
  weights: bigint[]
): bigint[] {
  if (weights.length === 0) return [];
  if (weights.some((w) => w < 0n)) {
    throw new Error("أوزان التوزيع يجب أن تكون غير سالبة.");
  }
  const totalWeight = weights.reduce((s, w) => s + w, 0n);
  if (totalWeight <= 0n) {
    return weights.map(() => 0n);
  }
  const sign = totalScaled < 0n ? -1n : 1n;
  const absTotal = sign * totalScaled;

  const base = weights.map((w, index) => {
    const numerator = absTotal * w;
    const quotient = numerator / totalWeight;
    const remainder = numerator % totalWeight;
    return { index, quotient, remainder };
  });

  const sumQuotient = base.reduce((s, b) => s + b.quotient, 0n);
  let leftover = absTotal - sumQuotient;

  const sortedByRem = [...base].sort((a, b) => {
    if (b.remainder > a.remainder) return 1;
    if (b.remainder < a.remainder) return -1;
    return a.index - b.index;
  });

  const result = base.map((b) => b.quotient);
  let cursor = 0;
  while (leftover > 0n && sortedByRem.length > 0) {
    const target = sortedByRem[cursor % sortedByRem.length];
    result[target.index] += 1n;
    leftover -= 1n;
    cursor += 1;
  }

  return result.map((v) => sign * v);
}

export function isBadrPartnerName(name: string): boolean {
  const clean = String(name || "").trim();
  return clean.includes("بدر");
}

export function isSalimPartnerName(name: string): boolean {
  const clean = String(name || "").trim();
  return clean.includes("سليم") && clean.includes("القلمي");
}

export function isOwnerRole(role?: string | null): boolean {
  const upper = String(role || "").trim().toUpperCase();
  return [
    "OWNER",
    "SUPER_ADMIN",
    "SYSTEM_ADMIN",
    "TENANT_ADMIN",
    "ADMIN",
    "MANAGER",
  ].includes(upper);
}

// ============================================================================
// CSV Export Helper (UTF-8 BOM + Formula Injection Safe)
// ============================================================================
export function downloadPartnershipCsv(
  fileName: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const escapeCell = (raw: unknown): string => {
    if (raw === null || raw === undefined) return "";
    let s = String(raw).replace(/\0/g, "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName.endsWith(".csv") ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ============================================================================
// Default Statement Builders
// ============================================================================
export function createEmptyTradingData(): TradingStatementData {
  return {
    opening_inventory: 0,
    purchases: 0,
    purchase_returns: 0,
    closing_inventory: 0,
    sales: 0,
    sales_returns: 0,
  };
}

export function createEmptyIncomeData(
  fy?: Partial<PartnershipFiscalYear>,
  grossProfit = 0
): IncomeStatementData {
  const year = fy?.fiscal_year || 2022;
  return {
    revenues: grossProfit,
    other_revenues: 0,
    expenses: [
      { id: "exp_ops", label: "مصروفات تشغيلية وإدارية", amount: 0 },
      { id: "exp_utils", label: "كهرباء ومياه واتصالات", amount: 0 },
      { id: "exp_misc", label: "مصروفات نثرية وأخرى", amount: 0 },
    ],
    salary_expense: Number(fy?.salary_expense ?? DEFAULT_SALARY_EXPENSES[year] ?? 0),
    rent_expense: Number(fy?.rent_expense ?? DEFAULT_RENT_EXPENSE),
    management_fee_percent: Number(
      fy?.management_fee_percent ?? DEFAULT_MANAGEMENT_FEE_PERCENT
    ),
  };
}

export function createEmptyBalanceSheetData(
  partners: PartnershipPartner[],
  capitalEntries: PartnershipCapitalEntry[],
  fiscalYear: number,
  openingRetained = 0,
  netProfit = 0,
  withdrawalsSum = 0
): BalanceSheetData {
  const partnerCapitals: PartnerEquityLine[] = partners.map((p) => {
    const capForPartner = capitalEntries
      .filter((c) => c.partner_name === p.name && Number(c.fiscal_year) <= fiscalYear)
      .reduce((sum, c) => sum + Number(c.amount || 0), 0);
    return {
      partner_name: p.name,
      amount: capForPartner,
    };
  });

  return {
    cash: 0,
    bank: 0,
    inventory: 0,
    receivables: 0,
    fixed_assets: 0,
    other_assets: 0,
    payables: 0,
    badr_debt: BADR_PARTNERSHIP_DEBT,
    other_liabilities: 0,
    partner_capitals: partnerCapitals,
    opening_retained_earnings: openingRetained,
    net_profit: netProfit,
    withdrawals_deduction: withdrawalsSum,
    other_equity: 0,
  };
}

export function createEmptyCashFlowData(): CashFlowData {
  return {
    operating_inflows: 0,
    operating_outflows: 0,
    investing_inflows: 0,
    investing_outflows: 0,
    financing_inflows: 0,
    financing_outflows: 0,
    opening_cash: 0,
  };
}

// ============================================================================
// Pure Accounting Calculation Engines
// ============================================================================
export function computeTradingStatement(input: TradingStatementData) {
  const openingInventory = Number(input.opening_inventory || 0);
  const purchases = Number(input.purchases || 0);
  const purchaseReturns = Number(input.purchase_returns || 0);
  const closingInventory = Number(input.closing_inventory || 0);
  const sales = Number(input.sales || 0);
  const salesReturns = Number(input.sales_returns || 0);

  const netSales = sales - salesReturns;
  const netPurchases = purchases - purchaseReturns;
  const costOfGoodsAvailable = openingInventory + netPurchases;
  const cogs = costOfGoodsAvailable - closingInventory;
  const grossProfit = netSales - cogs;

  const totalDebit = openingInventory + netPurchases + Math.max(0, grossProfit);
  const totalCredit = netSales + closingInventory + Math.max(0, -grossProfit);

  return {
    ...input,
    net_sales: netSales,
    net_purchases: netPurchases,
    cost_of_goods_available: costOfGoodsAvailable,
    cogs,
    gross_profit: grossProfit,
    total_debit: totalDebit,
    total_credit: totalCredit,
    is_balanced: Math.abs(totalDebit - totalCredit) < 0.01,
  };
}

export function computeIncomeStatement(input: IncomeStatementData) {
  const revenues = Number(input.revenues || 0);
  const otherRevenues = Number(input.other_revenues || 0);
  const expenseItems = Array.isArray(input.expenses) ? input.expenses : [];
  const totalOperatingExpenses = expenseItems.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );
  const salaryExpense = Number(input.salary_expense || 0);
  const rentExpense = Number(input.rent_expense || 0);
  const managementFeePercent = Number(
    input.management_fee_percent ?? DEFAULT_MANAGEMENT_FEE_PERCENT
  );

  const totalRevenues = revenues + otherRevenues;
  // الربح قبل مكافأة الإدارة (بعد المصروفات التشغيلية وراتب الشريك بدر والإيجار)
  const profitBeforeMgmtFee =
    totalRevenues - totalOperatingExpenses - salaryExpense - rentExpense;
  // مكافأة الإدارة: 10% من صافي الربح بعد الراتب والمصروفات (تُحسب فقط عند تحقق ربح موجب)
  const managementFeeAmount =
    profitBeforeMgmtFee > 0
      ? Math.round((profitBeforeMgmtFee * managementFeePercent) / 100)
      : 0;
  const netProfit = profitBeforeMgmtFee - managementFeeAmount;
  const totalAllExpenses =
    totalOperatingExpenses + salaryExpense + rentExpense + managementFeeAmount;

  return {
    ...input,
    total_revenues: totalRevenues,
    total_operating_expenses: totalOperatingExpenses,
    profit_before_mgmt_fee: profitBeforeMgmtFee,
    management_fee_amount: managementFeeAmount,
    total_all_expenses: totalAllExpenses,
    net_profit: netProfit,
    total_debit: totalAllExpenses + Math.max(0, netProfit),
    total_credit: totalRevenues + Math.max(0, -netProfit),
    is_balanced: true,
  };
}

export function computeBalanceSheet(input: BalanceSheetData) {
  const cash = Number(input.cash || 0);
  const bank = Number(input.bank || 0);
  const inventory = Number(input.inventory || 0);
  const receivables = Number(input.receivables || 0);
  const fixedAssets = Number(input.fixed_assets || 0);
  const otherAssets = Number(input.other_assets || 0);

  const currentAssets = cash + bank + inventory + receivables;
  const totalAssets = currentAssets + fixedAssets + otherAssets;

  const payables = Number(input.payables || 0);
  const badrDebt = Number(input.badr_debt || 0);
  const otherLiabilities = Number(input.other_liabilities || 0);
  const totalLiabilities = payables + badrDebt + otherLiabilities;

  const partnerCapitals = Array.isArray(input.partner_capitals)
    ? input.partner_capitals
    : [];
  const totalPartnersCapital = partnerCapitals.reduce(
    (sum, line) => sum + Number(line.amount || 0),
    0
  );
  const openingRetained = Number(input.opening_retained_earnings || 0);
  const netProfit = Number(input.net_profit || 0);
  const withdrawalsDeduction = Number(input.withdrawals_deduction || 0);
  const otherEquity = Number(input.other_equity || 0);

  const totalEquity =
    totalPartnersCapital +
    openingRetained +
    netProfit -
    withdrawalsDeduction +
    otherEquity;

  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;
  const diff = totalAssets - totalLiabilitiesAndEquity;
  const isBalanced = Math.abs(diff) < 1;

  return {
    ...input,
    current_assets: currentAssets,
    total_assets: totalAssets,
    total_liabilities: totalLiabilities,
    total_partners_capital: totalPartnersCapital,
    total_equity: totalEquity,
    total_liabilities_and_equity: totalLiabilitiesAndEquity,
    balance_diff: diff,
    total_debit: totalAssets,
    total_credit: totalLiabilitiesAndEquity,
    is_balanced: isBalanced,
  };
}

export function computeCashFlow(input: CashFlowData) {
  const netOperating =
    Number(input.operating_inflows || 0) - Number(input.operating_outflows || 0);
  const netInvesting =
    Number(input.investing_inflows || 0) - Number(input.investing_outflows || 0);
  const netFinancing =
    Number(input.financing_inflows || 0) - Number(input.financing_outflows || 0);
  const netChange = netOperating + netInvesting + netFinancing;
  const closingCash = Number(input.opening_cash || 0) + netChange;
  const totalInflows =
    Number(input.operating_inflows || 0) +
    Number(input.investing_inflows || 0) +
    Number(input.financing_inflows || 0);
  const totalOutflows =
    Number(input.operating_outflows || 0) +
    Number(input.investing_outflows || 0) +
    Number(input.financing_outflows || 0);

  return {
    ...input,
    net_operating: netOperating,
    net_investing: netInvesting,
    net_financing: netFinancing,
    net_change: netChange,
    closing_cash: closingCash,
    total_debit: totalInflows,
    total_credit: totalOutflows + Math.max(0, netChange),
    is_balanced: true,
  };
}

export function computeFinancialAnalysis(params: {
  trading: ReturnType<typeof computeTradingStatement>;
  income: ReturnType<typeof computeIncomeStatement>;
  balance: ReturnType<typeof computeBalanceSheet>;
  partners: PartnershipPartner[];
  capitalEntries: PartnershipCapitalEntry[];
  profitShares: PartnershipProfitShare[];
  fiscalYear: number;
}): FinancialAnalysisData {
  const { trading, income, balance, partners, capitalEntries, profitShares, fiscalYear } =
    params;

  const netSales = trading.net_sales > 0 ? trading.net_sales : income.total_revenues;
  const grossProfit = trading.gross_profit || 0;
  const netProfit = income.net_profit || 0;

  const grossMarginPercent = netSales > 0 ? (grossProfit / netSales) * 100 : 0;
  const netMarginPercent = netSales > 0 ? (netProfit / netSales) * 100 : 0;

  const currentAssets = balance.current_assets || 0;
  const quickAssets = currentAssets - Number(balance.inventory || 0);
  const currentLiabilities = balance.total_liabilities || 0;
  const totalAssets = balance.total_assets || 0;
  const totalEquity = balance.total_equity || 0;

  const currentRatio = currentLiabilities > 0 ? currentAssets / currentLiabilities : 0;
  const quickRatio = currentLiabilities > 0 ? quickAssets / currentLiabilities : 0;
  const debtRatioPercent =
    totalAssets > 0 ? (currentLiabilities / totalAssets) * 100 : 0;
  const debtToEquityPercent =
    totalEquity > 0 ? (currentLiabilities / totalEquity) * 100 : 0;
  const roePercent = totalEquity > 0 ? (netProfit / totalEquity) * 100 : 0;
  const roaPercent = totalAssets > 0 ? (netProfit / totalAssets) * 100 : 0;

  // Shares effective in fiscalYear
  const effectiveSharesMap = getEffectiveSharesMapForYear(
    fiscalYear,
    capitalEntries,
    partners
  );
  const totalYearShares = Array.from(effectiveSharesMap.values()).reduce(
    (s, v) => s + v,
    0
  );

  const partnerRoi = partners.map((p) => {
    const shares = effectiveSharesMap.get(p.name) ?? 0;
    const sharePercent = totalYearShares > 0 ? (shares / totalYearShares) * 100 : 0;
    const capital = capitalEntries
      .filter((c) => c.partner_name === p.name && Number(c.fiscal_year) <= fiscalYear)
      .reduce((sum, c) => sum + Number(c.amount || 0), 0);

    const storedShare = profitShares.find(
      (ps) => ps.fiscal_year === fiscalYear && ps.partner_name === p.name
    );
    const profitShare = storedShare
      ? Number(storedShare.gross_share || 0)
      : totalYearShares > 0
      ? Math.round((netProfit * shares) / totalYearShares)
      : 0;
    const roiPercent = capital > 0 ? (profitShare / capital) * 100 : 0;

    return {
      partner_name: p.name,
      shares,
      share_percent: sharePercent,
      capital,
      profit_share: profitShare,
      roi_percent: roiPercent,
    };
  });

  return {
    gross_margin_percent: Number(grossMarginPercent.toFixed(2)),
    net_margin_percent: Number(netMarginPercent.toFixed(2)),
    current_ratio: Number(currentRatio.toFixed(2)),
    quick_ratio: Number(quickRatio.toFixed(2)),
    debt_ratio_percent: Number(debtRatioPercent.toFixed(2)),
    debt_to_equity_percent: Number(debtToEquityPercent.toFixed(2)),
    roe_percent: Number(roePercent.toFixed(2)),
    roa_percent: Number(roaPercent.toFixed(2)),
    partner_roi: partnerRoi,
  };
}

/**
 * حساب الأسهم الفعلية لكل شريك في سنة معينة:
 * يعتمد أولاً على مجموع `shares > 0` في `partnership_capital_entries` حتى تلك السنة (تراكمي للسنوات <= fiscalYear)،
 * وإذا لم تتوفر أي قيود رأس مال إطلاقاً حتى تلك السنة، يستخدم أسهم الشركاء الذين join_year <= fiscalYear.
 */
export function getEffectiveSharesMapForYear(
  fiscalYear: number,
  capitalEntries: PartnershipCapitalEntry[],
  partners: PartnershipPartner[]
): Map<string, number> {
  const map = new Map<string, number>();

  const positiveEntriesUpToYear = capitalEntries.filter(
    (e) => Number(e.fiscal_year) <= fiscalYear && Number(e.shares || 0) > 0
  );

  if (positiveEntriesUpToYear.length > 0) {
    for (const entry of positiveEntriesUpToYear) {
      const name = String(entry.partner_name || "").trim();
      if (!name) continue;
      map.set(name, (map.get(name) || 0) + Number(entry.shares || 0));
    }
    return map;
  }

  for (const p of partners) {
    if (p.is_active && Number(p.join_year || 2022) <= fiscalYear) {
      map.set(p.name, Number(p.shares || 0));
    }
  }
  return map;
}

// ============================================================================
// Supabase Queries (Strictly filtered by .eq('tenant_slug', activeSlug))
// ============================================================================
export async function fetchPartnershipFiscalYears(
  activeSlug: string
): Promise<PartnershipFiscalYear[]> {
  const { data, error } = await sharedSupabaseClient
    .from("partnership_fiscal_years")
    .select("*")
    .eq("tenant_slug", activeSlug)
    .order("fiscal_year", { ascending: true });

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب السنوات المالية للشراكة", error)
    );
  }
  return (data || []) as PartnershipFiscalYear[];
}

export async function upsertPartnershipFiscalYear(
  activeSlug: string,
  payload: Partial<PartnershipFiscalYear> & { fiscal_year: number }
): Promise<PartnershipFiscalYear> {
  const record = {
    ...payload,
    tenant_slug: activeSlug,
  };
  const { data, error } = await sharedSupabaseClient
    .from("partnership_fiscal_years")
    .upsert(record, { onConflict: "tenant_slug,fiscal_year" })
    .select()
    .single();

  if (error) {
    // Fallback if composite constraint differs
    const { data: existing, error: selErr } = await sharedSupabaseClient
      .from("partnership_fiscal_years")
      .select("id")
      .eq("tenant_slug", activeSlug)
      .eq("fiscal_year", payload.fiscal_year)
      .maybeSingle();

    if (selErr) {
      throw new Error(
        formatPartnershipError("تعذر حفظ السنة المالية للشراكة", error)
      );
    }
    if (existing?.id) {
      const upd = await sharedSupabaseClient
        .from("partnership_fiscal_years")
        .update(record)
        .eq("tenant_slug", activeSlug)
        .eq("fiscal_year", payload.fiscal_year)
        .select()
        .single();
      if (upd.error) {
        throw new Error(
          formatPartnershipError("تعذر تحديث السنة المالية للشراكة", upd.error)
        );
      }
      return upd.data as PartnershipFiscalYear;
    }
    const ins = await sharedSupabaseClient
      .from("partnership_fiscal_years")
      .insert(record)
      .select()
      .single();
    if (ins.error) {
      throw new Error(
        formatPartnershipError("تعذر إنشاء السنة المالية للشراكة", ins.error)
      );
    }
    return ins.data as PartnershipFiscalYear;
  }
  return data as PartnershipFiscalYear;
}

export async function fetchPartnershipPartners(
  activeSlug: string
): Promise<PartnershipPartner[]> {
  const { data, error } = await sharedSupabaseClient
    .from("partnership_partners")
    .select("*")
    .eq("tenant_slug", activeSlug)
    .order("shares", { ascending: false });

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب قائمة الشركاء", error)
    );
  }
  return (data || []) as PartnershipPartner[];
}

export async function fetchPartnershipCapitalEntries(
  activeSlug: string
): Promise<PartnershipCapitalEntry[]> {
  const { data, error } = await sharedSupabaseClient
    .from("partnership_capital_entries")
    .select("*")
    .eq("tenant_slug", activeSlug)
    .order("fiscal_year", { ascending: true });

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب حركات رأس المال", error)
    );
  }
  return (data || []) as PartnershipCapitalEntry[];
}

export async function fetchPartnershipWithdrawals(
  activeSlug: string,
  fiscalYear?: number,
  partnerName?: string
): Promise<PartnershipWithdrawal[]> {
  let query = sharedSupabaseClient
    .from("partnership_withdrawals")
    .select("*")
    .eq("tenant_slug", activeSlug);

  if (fiscalYear) {
    query = query.eq("fiscal_year", fiscalYear);
  }
  if (partnerName && partnerName !== "ALL") {
    query = query.eq("partner_name", partnerName);
  }

  const { data, error } = await query.order("withdrawal_date", {
    ascending: false,
  });

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب سجل المسحوبات", error)
    );
  }
  return (data || []) as PartnershipWithdrawal[];
}

export async function insertPartnershipWithdrawal(
  activeSlug: string,
  withdrawal: Omit<PartnershipWithdrawal, "id" | "tenant_slug">,
  actorName: string
): Promise<PartnershipWithdrawal> {
  const payload = {
    ...withdrawal,
    tenant_slug: activeSlug,
  };

  const { data, error } = await sharedSupabaseClient
    .from("partnership_withdrawals")
    .insert(payload)
    .select()
    .single();

  if (error) {
    throw new Error(
      formatPartnershipError("فشل إضافة حركة المسحوبات", error)
    );
  }

  await logPartnershipAudit(activeSlug, {
    fiscal_year: withdrawal.fiscal_year,
    action: "ADD_WITHDRAWAL",
    actor: actorName,
    details: {
      partner_name: withdrawal.partner_name,
      withdrawal_type: withdrawal.withdrawal_type,
      amount: withdrawal.amount,
      item_name: withdrawal.item_name || null,
    },
  });

  return data as PartnershipWithdrawal;
}

export async function deletePartnershipWithdrawal(
  activeSlug: string,
  withdrawalId: string,
  meta: { fiscal_year: number; partner_name: string; amount: number },
  actorName: string
): Promise<void> {
  const { error } = await sharedSupabaseClient
    .from("partnership_withdrawals")
    .delete()
    .eq("tenant_slug", activeSlug)
    .eq("id", withdrawalId);

  if (error) {
    throw new Error(
      formatPartnershipError("فشل حذف حركة المسحوبات", error)
    );
  }

  await logPartnershipAudit(activeSlug, {
    fiscal_year: meta.fiscal_year,
    action: "DELETE_WITHDRAWAL",
    actor: actorName,
    details: {
      id: withdrawalId,
      partner_name: meta.partner_name,
      amount: meta.amount,
    },
  });
}

export async function fetchPartnershipFinancialStatements(
  activeSlug: string,
  fiscalYear?: number
): Promise<PartnershipFinancialStatement[]> {
  let query = sharedSupabaseClient
    .from("partnership_financial_statements")
    .select("*")
    .eq("tenant_slug", activeSlug);

  if (fiscalYear) {
    query = query.eq("fiscal_year", fiscalYear);
  }

  const { data, error } = await query.order("fiscal_year", { ascending: true });

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب القوائم المالية للشراكة", error)
    );
  }
  return (data || []) as PartnershipFinancialStatement[];
}

export async function upsertPartnershipFinancialStatement<T extends Record<string, any>>(
  activeSlug: string,
  payload: {
    fiscal_year: number;
    statement_type: StatementType;
    data: T;
    total_debit: number;
    total_credit: number;
    is_balanced: boolean;
  },
  actorName: string
): Promise<PartnershipFinancialStatement<T>> {
  const record = {
    tenant_slug: activeSlug,
    fiscal_year: payload.fiscal_year,
    statement_type: payload.statement_type,
    data: payload.data,
    total_debit: Number(payload.total_debit || 0),
    total_credit: Number(payload.total_credit || 0),
    is_balanced: Boolean(payload.is_balanced),
  };

  let saved: PartnershipFinancialStatement<T> | null = null;

  const { data, error } = await sharedSupabaseClient
    .from("partnership_financial_statements")
    .upsert(record, { onConflict: "tenant_slug,fiscal_year,statement_type" })
    .select()
    .single();

  if (!error && data) {
    saved = data as PartnershipFinancialStatement<T>;
  } else {
    // Fallback if composite unique key has different naming/absence
    const { data: existing, error: selErr } = await sharedSupabaseClient
      .from("partnership_financial_statements")
      .select("id")
      .eq("tenant_slug", activeSlug)
      .eq("fiscal_year", payload.fiscal_year)
      .eq("statement_type", payload.statement_type)
      .maybeSingle();

    if (selErr) {
      throw new Error(
        formatPartnershipError(
          `تعذر حفظ قائمة (${payload.statement_type}) للسنة ${payload.fiscal_year}`,
          error
        )
      );
    }

    if (existing?.id) {
      const upd = await sharedSupabaseClient
        .from("partnership_financial_statements")
        .update(record)
        .eq("tenant_slug", activeSlug)
        .eq("id", existing.id)
        .select()
        .single();
      if (upd.error) {
        throw new Error(
          formatPartnershipError(
            `تعذر تحديث قائمة (${payload.statement_type}) للسنة ${payload.fiscal_year}`,
            upd.error
          )
        );
      }
      saved = upd.data as PartnershipFinancialStatement<T>;
    } else {
      const ins = await sharedSupabaseClient
        .from("partnership_financial_statements")
        .insert(record)
        .select()
        .single();
      if (ins.error) {
        throw new Error(
          formatPartnershipError(
            `تعذر إدراج قائمة (${payload.statement_type}) للسنة ${payload.fiscal_year}`,
            ins.error
          )
        );
      }
      saved = ins.data as PartnershipFinancialStatement<T>;
    }
  }

  await logPartnershipAudit(activeSlug, {
    fiscal_year: payload.fiscal_year,
    action: "SAVE_STATEMENT",
    actor: actorName,
    details: {
      statement_type: payload.statement_type,
      total_debit: record.total_debit,
      total_credit: record.total_credit,
      is_balanced: record.is_balanced,
    },
  });

  return saved!;
}

export async function fetchPartnershipProfitShares(
  activeSlug: string,
  fiscalYear?: number
): Promise<PartnershipProfitShare[]> {
  let query = sharedSupabaseClient
    .from("partnership_profit_shares")
    .select("*")
    .eq("tenant_slug", activeSlug);

  if (fiscalYear) {
    query = query.eq("fiscal_year", fiscalYear);
  }

  const { data, error } = await query.order("fiscal_year", { ascending: true });

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب توزيعات أرباح الشركاء", error)
    );
  }
  return (data || []) as PartnershipProfitShare[];
}

export async function fetchPartnershipAuditLog(
  activeSlug: string,
  fiscalYear?: number
): Promise<PartnershipAuditLogEntry[]> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const { data, error } = await sharedSupabaseClient
    .from("partnership_audit_log")
    .select(
      "id, tenant_slug, table_name, record_id, action, old_data, new_data, user_email, created_at"
    )
    .eq("tenant_slug", cleanSlug)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر جلب سجل تدقيق الشراكة", error)
    );
  }

  const mapped: PartnershipAuditLogEntry[] = (data || []).map((row: any) => {
    const newDataObj =
      row?.new_data && typeof row.new_data === "object" && !Array.isArray(row.new_data)
        ? (row.new_data as Record<string, any>)
        : null;
    const rawFy = newDataObj?.fiscal_year;
    const parsedFy =
      rawFy !== undefined && rawFy !== null && Number.isFinite(Number(rawFy))
        ? Number(rawFy)
        : null;
    const detailsValue =
      newDataObj && "details" in newDataObj
        ? newDataObj.details
        : newDataObj ?? row?.old_data ?? null;
    const actorValue =
      (typeof newDataObj?.actor === "string" && newDataObj.actor.trim()) ||
      (typeof row?.user_email === "string" && row.user_email.trim()) ||
      "النظام";

    return {
      id: row?.id ? String(row.id) : undefined,
      tenant_slug: String(row?.tenant_slug || cleanSlug),
      table_name: row?.table_name ?? null,
      record_id: row?.record_id ?? null,
      fiscal_year: parsedFy,
      action: String(row?.action || ""),
      actor: actorValue,
      user_email: row?.user_email ?? null,
      old_data: row?.old_data ?? null,
      new_data: newDataObj,
      details: detailsValue,
      created_at: row?.created_at ?? null,
    };
  });

  if (fiscalYear !== undefined && fiscalYear !== null) {
    return mapped.filter((entry) => Number(entry.fiscal_year) === Number(fiscalYear));
  }
  return mapped.slice(0, 50);
}

export async function logPartnershipAudit(
  activeSlug: string,
  entry: {
    fiscal_year?: number | null;
    action: string;
    actor?: string | null;
    details?: Record<string, any> | string | null;
    table_name?: string | null;
    record_id?: string | null;
    old_data?: Record<string, any> | null;
    new_data?: Record<string, any> | null;
  }
): Promise<void> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const actor = String(entry.actor || "النظام").trim() || "النظام";
  const resolvedTable = String(entry.table_name || "partnership").trim() || "partnership";
  const resolvedRecordId = entry.record_id
    ? String(entry.record_id)
    : entry.fiscal_year !== undefined && entry.fiscal_year !== null
      ? `fy-${entry.fiscal_year}`
      : null;

  const newDataPayload: Record<string, any> = {
    ...(entry.new_data && typeof entry.new_data === "object" ? entry.new_data : {}),
    fiscal_year: entry.fiscal_year ?? null,
    actor,
    details: entry.details ?? null,
  };

  const { error } = await sharedSupabaseClient
    .from("partnership_audit_log")
    .insert({
      tenant_slug: cleanSlug,
      table_name: resolvedTable,
      record_id: resolvedRecordId,
      action: entry.action,
      old_data: entry.old_data ?? null,
      new_data: newDataPayload,
      user_email: actor,
    });

  if (error) {
    console.error(formatPartnershipError("فشل تسجيل سجل التدقيق", error));
  }
}

/**
 * إقفال السنة المالية:
 * 1. يحدّث status='closed', closed_at=NOW(), net_profit, closing_retained_earnings
 * 2. يرحّل closing_retained_earnings → opening_retained_earnings للسنة التالية (إن وجدت في PARTNERSHIP_YEARS أو تُنشأ)
 * 3. يسجّل في partnership_audit_log
 */
export async function closePartnershipFiscalYear(params: {
  activeSlug: string;
  fiscalYear: number;
  netProfit: number;
  openingRetainedEarnings: number;
  managementFeeAmount: number;
  salaryExpense: number;
  rentExpense: number;
  managementFeePercent: number;
  shareValue: number;
  actorName: string;
  notes?: string;
}): Promise<{ closedYear: PartnershipFiscalYear; nextYearUpdated: number | null }> {
  const {
    activeSlug,
    fiscalYear,
    netProfit,
    openingRetainedEarnings,
    managementFeeAmount,
    salaryExpense,
    rentExpense,
    managementFeePercent,
    shareValue,
    actorName,
    notes,
  } = params;

  const closingRetainedEarnings = openingRetainedEarnings + netProfit;
  const closedAt = new Date().toISOString();

  const closedYear = await upsertPartnershipFiscalYear(activeSlug, {
    fiscal_year: fiscalYear,
    status: "closed",
    closed_at: closedAt,
    share_value: shareValue,
    salary_expense: salaryExpense,
    rent_expense: rentExpense,
    management_fee_percent: managementFeePercent,
    management_fee_amount: managementFeeAmount,
    opening_retained_earnings: openingRetainedEarnings,
    net_profit: netProfit,
    closing_retained_earnings: closingRetainedEarnings,
    notes: notes ?? null,
  });

  // ترحيل الأرباح المدورة إلى السنة التالية
  let nextYearUpdated: number | null = null;
  const nextYear = fiscalYear + 1;
  if (nextYear <= 2027) {
    const { data: existingNext, error: nextErr } = await sharedSupabaseClient
      .from("partnership_fiscal_years")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .eq("fiscal_year", nextYear)
      .maybeSingle();

    if (nextErr) {
      throw new Error(
        formatPartnershipError(`تعذر التحقق من السنة التالية (${nextYear})`, nextErr)
      );
    }

    if (existingNext) {
      const updNext = await sharedSupabaseClient
        .from("partnership_fiscal_years")
        .update({ opening_retained_earnings: closingRetainedEarnings })
        .eq("tenant_slug", activeSlug)
        .eq("fiscal_year", nextYear);

      if (updNext.error) {
        throw new Error(
          formatPartnershipError(
            `تعذر ترحيل الأرباح المدوّرة للسنة ${nextYear}`,
            updNext.error
          )
        );
      }
      nextYearUpdated = nextYear;
    } else if (PARTNERSHIP_YEARS.includes(nextYear as PartnershipFiscalYearNumber)) {
      await upsertPartnershipFiscalYear(activeSlug, {
        fiscal_year: nextYear,
        status: "open",
        share_value: DEFAULT_SHARE_VALUES[nextYear] ?? shareValue,
        salary_expense: DEFAULT_SALARY_EXPENSES[nextYear] ?? salaryExpense,
        rent_expense: DEFAULT_RENT_EXPENSE,
        management_fee_percent: DEFAULT_MANAGEMENT_FEE_PERCENT,
        management_fee_amount: 0,
        opening_retained_earnings: closingRetainedEarnings,
        net_profit: 0,
        closing_retained_earnings: closingRetainedEarnings,
      });
      nextYearUpdated = nextYear;
    }
  }

  await logPartnershipAudit(activeSlug, {
    fiscal_year: fiscalYear,
    action: "CLOSE_FISCAL_YEAR",
    actor: actorName,
    details: {
      net_profit: netProfit,
      opening_retained_earnings: openingRetainedEarnings,
      closing_retained_earnings: closingRetainedEarnings,
      management_fee_amount: managementFeeAmount,
      carried_forward_to: nextYearUpdated,
      closed_at: closedAt,
    },
  });

  return { closedYear, nextYearUpdated };
}

/**
 * إعادة فتح السنة المالية (للمالك فقط) مع تسجيل السبب في audit_log
 */
export async function reopenPartnershipFiscalYear(params: {
  activeSlug: string;
  fiscalYear: number;
  reason: string;
  actorName: string;
}): Promise<PartnershipFiscalYear> {
  const { activeSlug, fiscalYear, reason, actorName } = params;
  const cleanReason = reason.trim();
  if (!cleanReason) {
    throw new Error("يرجى إدخال سبب واضح لإعادة فتح السنة المالية.");
  }

  const reopenedAt = new Date().toISOString();
  const { data, error } = await sharedSupabaseClient
    .from("partnership_fiscal_years")
    .update({
      status: "open",
      notes: `أُعيد فتح السنة في ${reopenedAt.slice(0, 10)} — السبب: ${cleanReason}`,
    })
    .eq("tenant_slug", activeSlug)
    .eq("fiscal_year", fiscalYear)
    .select()
    .single();

  if (error) {
    throw new Error(
      formatPartnershipError("تعذر إعادة فتح السنة المالية", error)
    );
  }

  await logPartnershipAudit(activeSlug, {
    fiscal_year: fiscalYear,
    action: "REOPEN_FISCAL_YEAR",
    actor: actorName,
    details: {
      reason: cleanReason,
      reopened_at: reopenedAt,
    },
  });

  return data as PartnershipFiscalYear;
}

/**
 * التوزيع التلقائي للأرباح:
 * - يقرأ صافي الربح لكل سنة + الأسهم الفعلية في تلك السنة (من partnership_capital_entries)
 * - يحسب gross_share لكل شريك = (net_profit * share / sum_shares)
 * - يخصم withdrawals السنة (من partnership_withdrawals) → net_share = gross_share - withdrawals_offset (بدون خصم مزدوج)
 * - يكتب في partnership_profit_shares (upsert)
 */
export async function recalculateProfitDistributions(
  activeSlug: string,
  actorName: string,
  targetYear?: number
): Promise<{ updatedCount: number; yearsProcessed: number[]; rows: PartnershipProfitShare[] }> {
  const [fiscalYears, partners, capitalEntries, withdrawals, existingShares] =
    await Promise.all([
      fetchPartnershipFiscalYears(activeSlug),
      fetchPartnershipPartners(activeSlug),
      fetchPartnershipCapitalEntries(activeSlug),
      fetchPartnershipWithdrawals(activeSlug),
      fetchPartnershipProfitShares(activeSlug),
    ]);

  const yearsToProcess = fiscalYears.filter((fy) =>
    targetYear ? fy.fiscal_year === targetYear : true
  );

  if (yearsToProcess.length === 0) {
    throw new Error("لا توجد سنوات مالية مسجّلة في قاعدة البيانات لإعادة حساب التوزيعات.");
  }

  const paidMap = new Map<string, { paid: boolean; paid_at?: string | null }>();
  for (const s of existingShares) {
    paidMap.set(`${s.fiscal_year}__${s.partner_name}`, {
      paid: Boolean(s.paid),
      paid_at: s.paid_at ?? null,
    });
  }

  const upsertRows: PartnershipProfitShare[] = [];
  const yearsProcessed: number[] = [];

  for (const fy of yearsToProcess) {
    const year = fy.fiscal_year;
    const netProfitScaled = toScaledIntRounded(fy.net_profit ?? 0, MONEY_SCALE);
    const sharesMap = getEffectiveSharesMapForYear(year, capitalEntries, partners);

    const activeEntries = Array.from(sharesMap.entries())
      .map(([partnerName, rawShares]) => ({
        partnerName,
        sharesScaled: toScaledIntRounded(rawShares, SHARE_SCALE),
      }))
      .filter((e) => e.sharesScaled > 0n);

    const totalSharesScaled = activeEntries.reduce((s, e) => s + e.sharesScaled, 0n);
    if (totalSharesScaled <= 0n) continue;
    yearsProcessed.push(year);

    const weights = activeEntries.map((e) => e.sharesScaled);
    const allocatedGrossScaled = allocateProportionalScaledInt(netProfitScaled, weights);
    // Distribute 100.0000% (1_000_000n basis points) accurately across partners
    const allocatedPctScaled = allocateProportionalScaledInt(1_000_000n, weights);

    activeEntries.forEach((entry, idx) => {
      const sharePercent = scaledIntToNumber(allocatedPctScaled[idx], 4);
      const grossScaled = allocatedGrossScaled[idx];
      const withdrawalsOffsetScaled = withdrawals
        .filter((w) => w.fiscal_year === year && w.partner_name === entry.partnerName)
        .reduce((sum, w) => sum + toScaledIntRounded(w.amount ?? 0, MONEY_SCALE), 0n);
      const netScaled = grossScaled - withdrawalsOffsetScaled;
      const prevPaid = paidMap.get(`${year}__${entry.partnerName}`);

      upsertRows.push({
        tenant_slug: activeSlug,
        fiscal_year: year,
        partner_name: entry.partnerName,
        share_percent: sharePercent,
        gross_share: scaledIntToNumber(grossScaled, MONEY_SCALE),
        withdrawals_offset: scaledIntToNumber(withdrawalsOffsetScaled, MONEY_SCALE),
        net_share: scaledIntToNumber(netScaled, MONEY_SCALE),
        paid: prevPaid?.paid ?? false,
        paid_at: prevPaid?.paid_at ?? null,
      });
    });
  }

  if (upsertRows.length === 0) {
    throw new Error("لا توجد أسهم فعالة لحساب توزيع الأرباح.");
  }

  const { data, error } = await sharedSupabaseClient
    .from("partnership_profit_shares")
    .upsert(upsertRows, {
      onConflict: "tenant_slug,fiscal_year,partner_name",
    })
    .select();

  if (error) {
    // Fallback row-by-row if unique constraint name differs
    const savedRows: PartnershipProfitShare[] = [];
    for (const row of upsertRows) {
      const { data: existing, error: selErr } = await sharedSupabaseClient
        .from("partnership_profit_shares")
        .select("id")
        .eq("tenant_slug", activeSlug)
        .eq("fiscal_year", row.fiscal_year)
        .eq("partner_name", row.partner_name)
        .maybeSingle();

      if (selErr) {
        throw new Error(
          formatPartnershipError("تعذر إعادة حساب توزيعات الأرباح", error)
        );
      }

      if (existing?.id) {
        const upd = await sharedSupabaseClient
          .from("partnership_profit_shares")
          .update(row)
          .eq("tenant_slug", activeSlug)
          .eq("id", existing.id)
          .select()
          .single();
        if (upd.error) {
          throw new Error(
            formatPartnershipError("تعذر تحديث حصة ربح شريك", upd.error)
          );
        }
        savedRows.push(upd.data as PartnershipProfitShare);
      } else {
        const ins = await sharedSupabaseClient
          .from("partnership_profit_shares")
          .insert(row)
          .select()
          .single();
        if (ins.error) {
          throw new Error(
            formatPartnershipError("تعذر إدراج حصة ربح شريك", ins.error)
          );
        }
        savedRows.push(ins.data as PartnershipProfitShare);
      }
    }

    await logPartnershipAudit(activeSlug, {
      fiscal_year: targetYear ?? null,
      action: "RECALCULATE_PROFIT_SHARES",
      actor: actorName,
      details: { years: yearsProcessed, rows_count: savedRows.length },
    });

    return { updatedCount: savedRows.length, yearsProcessed, rows: savedRows };
  }

  await logPartnershipAudit(activeSlug, {
    fiscal_year: targetYear ?? null,
    action: "RECALCULATE_PROFIT_SHARES",
    actor: actorName,
    details: { years: yearsProcessed, rows_count: upsertRows.length },
  });

  return {
    updatedCount: (data || upsertRows).length,
    yearsProcessed,
    rows: (data || upsertRows) as PartnershipProfitShare[],
  };
}

export async function markProfitSharePaid(
  activeSlug: string,
  share: PartnershipProfitShare,
  paid: boolean,
  actorName: string
): Promise<PartnershipProfitShare> {
  const paidAt = paid ? new Date().toISOString() : null;
  let query = sharedSupabaseClient
    .from("partnership_profit_shares")
    .update({ paid, paid_at: paidAt })
    .eq("tenant_slug", activeSlug)
    .eq("fiscal_year", share.fiscal_year)
    .eq("partner_name", share.partner_name);

  if (share.id) {
    query = query.eq("id", share.id);
  }

  const { data, error } = await query.select().single();
  if (error) {
    throw new Error(
      formatPartnershipError("تعذر تحديث حالة صرف حصة الأرباح", error)
    );
  }

  await logPartnershipAudit(activeSlug, {
    fiscal_year: share.fiscal_year,
    action: paid ? "MARK_PROFIT_PAID" : "MARK_PROFIT_UNPAID",
    actor: actorName,
    details: {
      partner_name: share.partner_name,
      net_share: share.net_share,
    },
  });

  return data as PartnershipProfitShare;
}

/**
 * بناء ملخص شامل لكل شريك (2022–2026) مع عدم الخصم المزدوج:
 * صافي المركز = إجمالي المساهمات + إجمالي حصص الأرباح الإجمالية (gross_share) - إجمالي المسحوبات + الدين على الشراكة (650K لبدر)
 * وبما أن net_share = gross_share - withdrawals لنفس السنة، فالمعادلة متطابقة محاسبياً تماماً!
 */
export function buildPartnersSummaryRows(params: {
  partners: PartnershipPartner[];
  fiscalYears: PartnershipFiscalYear[];
  capitalEntries: PartnershipCapitalEntry[];
  withdrawals: PartnershipWithdrawal[];
  profitShares: PartnershipProfitShare[];
}): { rows: PartnerSummaryRow[]; totalShares: number } {
  const { partners, fiscalYears, capitalEntries, withdrawals, profitShares } = params;
  const activePartners = partners.filter((p) => p.is_active !== false);
  const totalShares = activePartners.reduce((sum, p) => sum + Number(p.shares || 0), 0);

  const sortedYears = [...fiscalYears].sort((a, b) => a.fiscal_year - b.fiscal_year);

  const rows: PartnerSummaryRow[] = partners.map((partner) => {
    const shares = Number(partner.shares || 0);
    const sharePercent = totalShares > 0 ? (shares / totalShares) * 100 : 0;

    const pCapitalEntries = capitalEntries.filter(
      (c) => c.partner_name === partner.name
    );
    const totalCapital = pCapitalEntries.reduce(
      (sum, c) => sum + Number(c.amount || 0),
      0
    );

    const pWithdrawals = withdrawals.filter(
      (w) => w.partner_name === partner.name
    );
    const cashWithdrawals = pWithdrawals
      .filter((w) => w.withdrawal_type === "cash")
      .reduce((sum, w) => sum + Number(w.amount || 0), 0);
    const goodsWithdrawals = pWithdrawals
      .filter((w) => w.withdrawal_type === "goods")
      .reduce((sum, w) => sum + Number(w.amount || 0), 0);
    const totalWithdrawals = cashWithdrawals + goodsWithdrawals;

    // حصة الأرباح لكل سنة (من partnership_profit_shares إن وجدت، أو تلقائياً من السنوات)
    const profitSharesByYear: PartnerSummaryRow["profitSharesByYear"] = [];

    for (const fy of sortedYears) {
      const stored = profitShares.find(
        (ps) => ps.fiscal_year === fy.fiscal_year && ps.partner_name === partner.name
      );
      if (stored) {
        profitSharesByYear.push({
          fiscal_year: fy.fiscal_year,
          share_percent: Number(stored.share_percent || 0),
          gross_share: Number(stored.gross_share || 0),
          withdrawals_offset: Number(stored.withdrawals_offset || 0),
          net_share: Number(stored.net_share || 0),
          paid: Boolean(stored.paid),
          paid_at: stored.paid_at ?? null,
          source: "stored",
        });
      } else {
        const yearSharesMap = getEffectiveSharesMapForYear(
          fy.fiscal_year,
          capitalEntries,
          partners
        );
        const yearSum = Array.from(yearSharesMap.values()).reduce(
          (s, v) => s + v,
          0
        );
        const partnerYearShares = yearSharesMap.get(partner.name) || 0;
        if (partnerYearShares > 0 && yearSum > 0) {
          const pct = (partnerYearShares / yearSum) * 100;
          const gross = Math.round(
            (Number(fy.net_profit || 0) * partnerYearShares) / yearSum
          );
          const yrWithdrawals = pWithdrawals
            .filter((w) => w.fiscal_year === fy.fiscal_year)
            .reduce((s, w) => s + Number(w.amount || 0), 0);
          profitSharesByYear.push({
            fiscal_year: fy.fiscal_year,
            share_percent: Number(pct.toFixed(2)),
            gross_share: gross,
            withdrawals_offset: yrWithdrawals,
            net_share: gross - yrWithdrawals,
            paid: false,
            paid_at: null,
            source: "computed",
          });
        }
      }
    }

    const totalGrossProfit = profitSharesByYear.reduce(
      (sum, y) => sum + Number(y.gross_share || 0),
      0
    );
    // صافي الأرباح المتبقية بعد خصم المسحوبات (بدون خصم مزدوج)
    const totalNetProfitShare = totalGrossProfit - totalWithdrawals;
    const debtOwedByPartnership = isBadrPartnerName(partner.name)
      ? BADR_PARTNERSHIP_DEBT
      : 0;
    const netPosition = totalCapital + totalGrossProfit - totalWithdrawals + debtOwedByPartnership;
    const roiPercent =
      totalCapital > 0 ? Number(((totalGrossProfit / totalCapital) * 100).toFixed(2)) : 0;

    return {
      partner,
      shares,
      sharePercent: Number(sharePercent.toFixed(2)),
      totalCapital,
      capitalEntries: pCapitalEntries,
      cashWithdrawals,
      goodsWithdrawals,
      totalWithdrawals,
      withdrawalsList: pWithdrawals,
      profitSharesByYear,
      totalGrossProfit,
      totalNetProfitShare,
      debtOwedByPartnership,
      netPosition,
      roiPercent,
    };
  });

  return { rows, totalShares };
}

/**
 * بناء نص الرسالة الرسمي الكامل للشريك (للنسخ / واتساب / تيليجرام / SMS / طباعة)
 */
export function buildPartnerMessageText(
  row: PartnerSummaryRow,
  companyName: string,
  totalShares = DEFAULT_TOTAL_SHARES
): string {
  const lines: string[] = [];
  lines.push(`السلام عليكم ورحمة الله وبركاته،`);
  lines.push(`الأستاذ الشريك المحترم / ${row.partner.name}`);
  lines.push(`تحية طيبة من إدارة ${companyName}`);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`📌 ملخص مركزكم المالي في الشراكة (2022–2026)`);
  lines.push(
    `• عدد الأسهم: ${row.shares} سهم من إجمالي ${totalShares} سهم`
  );
  lines.push(`• نسبة الملكية: ${formatPercent(row.sharePercent)}`);
  if (isSalimPartnerName(row.partner.name)) {
    lines.push(
      `• ملاحظة: تشمل مساهمة تقديرية (${formatYER(SALIM_ADVANCE_RENT_CONTRIBUTION)} ر.ي) مقابل إيجارات مقدمة = 1 سهم.`
    );
  }
  lines.push(``);
  lines.push(`💰 أولاً: رأس المال والمساهمات`);
  if (row.capitalEntries.length === 0) {
    lines.push(`• لا توجد قيود مساهمة مسجلة بعد.`);
  } else {
    row.capitalEntries.forEach((c) => {
      lines.push(
        `• سنة ${c.fiscal_year}: ${formatYER(c.amount)} ر.ي (${c.shares} سهم × ${formatYER(c.share_value)} ر.ي)${c.description ? ` — ${c.description}` : ""}`
      );
    });
  }
  lines.push(`إجمالي رأس المال المساهم: ${formatYER(row.totalCapital)} ر.ي`);
  lines.push(``);
  lines.push(`📈 ثانياً: حصة الأرباح السنوية`);
  if (row.profitSharesByYear.length === 0) {
    lines.push(`• لا توجد أرباح موزعة بعد.`);
  } else {
    row.profitSharesByYear.forEach((y) => {
      lines.push(
        `• سنة ${y.fiscal_year}: ${formatYER(y.gross_share)} ر.ي (${formatPercent(y.share_percent)})${y.withdrawals_offset > 0 ? ` — خصم مسحوبات: ${formatYER(y.withdrawals_offset)} ر.ي — الصافي: ${formatYER(y.net_share)} ر.ي` : ""}`
      );
    });
  }
  lines.push(`إجمالي حصص الأرباح: ${formatYER(row.totalGrossProfit)} ر.ي`);
  lines.push(``);
  lines.push(`💸 ثالثاً: المسحوبات`);
  lines.push(`• مسحوبات نقدية: ${formatYER(row.cashWithdrawals)} ر.ي`);
  lines.push(`• مسحوبات عينية (بضاعة): ${formatYER(row.goodsWithdrawals)} ر.ي`);
  lines.push(`إجمالي المسحوبات: ${formatYER(row.totalWithdrawals)} ر.ي`);
  if (row.debtOwedByPartnership > 0) {
    lines.push(``);
    lines.push(`🏦 رابعاً: دين مستحق على الشراكة`);
    lines.push(
      `• مبلغ ${formatYER(row.debtOwedByPartnership)} ر.ي (دين على الشراكة لا يمنح أسهماً)`
    );
  }
  lines.push(``);
  lines.push(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  lines.push(`⚖️ صافي المركز المالي: ${formatYER(row.netPosition)} ر.ي`);
  lines.push(`📊 العائد التراكمي على رأس المال (ROI): ${formatPercent(row.roiPercent)}`);
  lines.push(``);
  lines.push(`📣 توصية الجمعية العمومية لعام 2027:`);
  lines.push(
    `الموافقة على زيادة رأس المال بمبلغ ${formatYER(ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE)} ر.ي لكل سهم، وبذلك تكون الزيادة المقترحة لحصتكم (${row.shares} سهم): ${formatYER(row.shares * ASSEMBLY_2027_CAPITAL_INCREASE_PER_SHARE)} ر.ي.`
  );
  lines.push(``);
  lines.push(`مع خالص التقدير والاحترام،`);
  lines.push(`إدارة ${companyName}`);
  return lines.join("\n");
}

// ============================================================================
// حساب جاري الشريك (Partner Current Account) — القيد المزدوج (مدين = دائن)
// ============================================================================

export type PartnerCurrentEntryType =
  | "CAPITAL"
  | "WITHDRAWAL"
  | "TRANSFER"
  | "REPAYMENT"
  | "PROFIT"
  | "OPENING_BALANCE";

export interface PartnerCurrentAccountLine {
  id: string;
  entry_date: string;
  entry_type: PartnerCurrentEntryType;
  description: string;
  counter_account: string;
  debit: number;
  credit: number;
  running_balance: number; // موجب = له (دائن)، سالب = عليه (مدين)
}

export interface PartnerCurrentAccountResult {
  partnerName: string;
  accountName: string;
  accountCode: string;
  fiscalYear: number;
  lines: PartnerCurrentAccountLine[];
  totals: {
    capital: number;
    withdrawals: number;
    transfers: number;
    repayments: number;
    profits: number;
    openingBalance: number;
    totalDebit: number;
    totalCredit: number;
    netBalance: number;
  };
  source: "partner_current_account_entries" | "combined_partnership_tables" | "approved_2022_baseline";
}

export const APPROVED_2022_PERIOD = {
  fiscalYear: 2022,
  startDate: "2022-02-01",
  endDate: "2023-01-31",
  label: "السنة المالية الأولى (01-02-2022 حتى 31-01-2023)",
} as const;

export const APPROVED_2022_INCOME = [
  { label: "المبيعات", amount: 19271937.44 },
  { label: "مردود المبيعات", amount: 74400.0 },
  { label: "صافي المبيعات", amount: 19197537.44, isSubtotal: true },
  { label: "المشتريات", amount: 20012177.06 },
  { label: "مردود المشتريات", amount: 3297960.0 },
  { label: "بضاعة أول المدة", amount: 2100000.0 },
  { label: "بضاعة آخر المدة", amount: 5319855.2 },
  { label: "تكلفة المبيعات (COGS)", amount: 13494361.86, isSubtotal: true },
  { label: "إجمالي الربح", amount: 5703175.58, isSubtotal: true },
  { label: "المصروفات التشغيلية", amount: 2553700.0 },
  { label: "الربح قبل الراتب", amount: 3149475.58, isSubtotal: true },
  { label: "راتب بدر", amount: 1100000.0 },
  { label: "الربح بعد الراتب", amount: 2049475.58, isSubtotal: true },
  { label: "مكافأة الإدارة 10%", amount: 204947.56 },
  { label: "صافي الربح النهائي", amount: 1844528.02, isTotal: true },
] as const;

export const APPROVED_2022_BALANCE_SHEET = {
  assets: [
    { label: "النقدية", amount: 42481.85 },
    { label: "المدينون (عملاء)", amount: 2661420.8 },
    { label: "المخزون", amount: 5319855.2 },
    { label: "الديكور", amount: 2800000.0 },
  ],
  liabilitiesAndEquity: [
    { label: "الدائنون (موردون)", amount: 2975254.0 },
    { label: "دين لبدر", amount: 450000.0 },
    { label: "رأس المال", amount: 5000000.0 },
    { label: "الأرباح المحتجزة", amount: 2398503.85 },
  ],
  totalAssets: 10823757.85,
  totalLiabilitiesAndEquity: 10823757.85,
} as const;

export interface Approved2022PartnerSpec {
  name: string;
  accountName: string;
  accountCode: string;
  capital: number;
  withdrawals: number;
  withdrawalsNote: string;
  repayments: number;
  repaymentsNote: string;
  openingShopBalance: number;
  approvedNetBalance: number;
  approvedNetNote: string;
  entries: Array<Omit<PartnerCurrentAccountLine, "running_balance">>;
}

export const APPROVED_2022_PARTNERS: Approved2022PartnerSpec[] = [
  {
    name: "بدر عايض",
    accountName: "بدر عايض - حساب جاري",
    accountCode: "2201-01",
    capital: 1666666.67,
    withdrawals: 0,
    withdrawalsNote: "لا توجد مسحوبات",
    repayments: 0,
    repaymentsNote: "لا يوجد سداد",
    openingShopBalance: 302534.0,
    approvedNetBalance: 2002534.0,
    approvedNetNote: "له (شامل 302,534 رصيد عند المحل)",
    entries: [
      {
        id: "FY2022-CAP-BADR",
        entry_date: "2022-02-01",
        entry_type: "CAPITAL",
        description: "إيداع حصة رأس المال التأسيسي (1/3)",
        counter_account: "الصندوق / الأصول التأسيسية",
        debit: 0,
        credit: 1666666.67,
      },
      {
        id: "FY2022-BAL-BADR",
        entry_date: "2023-01-31",
        entry_type: "OPENING_BALANCE",
        description: "رصيد عند المحل (مستحقات لبدر)",
        counter_account: "جاري المحل / الأرصدة الدائنة",
        debit: 0,
        credit: 302534.0,
      },
    ],
  },
  {
    name: "صالح يحي",
    accountName: "صالح يحي - حساب جاري",
    accountCode: "2201-02",
    capital: 1666666.67,
    withdrawals: 129500.0,
    withdrawalsNote: "نقد + تحويلات",
    repayments: 0,
    repaymentsNote: "لا يوجد سداد",
    openingShopBalance: 0,
    approvedNetBalance: 1537166.67,
    approvedNetNote: "له",
    entries: [
      {
        id: "FY2022-CAP-SALEH",
        entry_date: "2022-02-01",
        entry_type: "CAPITAL",
        description: "إيداع حصة رأس المال التأسيسي (1/3)",
        counter_account: "الصندوق / الأصول التأسيسية",
        debit: 0,
        credit: 1666666.67,
      },
      {
        id: "FY2022-WD-SALEH",
        entry_date: "2022-09-30",
        entry_type: "WITHDRAWAL",
        description: "مسحوبات نقدية وتحويلات خلال سنة 2022",
        counter_account: "الصندوق / البنك",
        debit: 129500.0,
        credit: 0,
      },
    ],
  },
  {
    name: "علي سعد",
    accountName: "علي سعد - حساب جاري",
    accountCode: "2201-03",
    capital: 1666666.66,
    withdrawals: 328966.0,
    withdrawalsNote: "بضاعة",
    repayments: 1975667.0,
    repaymentsNote: "سدده علي للمحل (يزيد مستحقاته)",
    openingShopBalance: 0,
    approvedNetBalance: 3313367.66,
    approvedNetNote: "له",
    entries: [
      {
        id: "FY2022-CAP-ALI",
        entry_date: "2022-02-01",
        entry_type: "CAPITAL",
        description: "إيداع حصة رأس المال التأسيسي (1/3)",
        counter_account: "الصندوق / الأصول التأسيسية",
        debit: 0,
        credit: 1666666.66,
      },
      {
        id: "FY2022-WD-ALI",
        entry_date: "2022-10-15",
        entry_type: "WITHDRAWAL",
        description: "مسحوبات عينية (بضاعة) خلال سنة 2022",
        counter_account: "المخزون",
        debit: 328966.0,
        credit: 0,
      },
      {
        id: "FY2022-REP-ALI",
        entry_date: "2022-12-31",
        entry_type: "REPAYMENT",
        description: "سداد دفعات للمحل من علي سعد (دائن لعلي — يزيد مستحقاته)",
        counter_account: "الصندوق / البنك",
        debit: 0,
        credit: 1975667.0,
      },
    ],
  },
];

export function computePartnerCurrentTotals(
  rawLines: Array<Omit<PartnerCurrentAccountLine, "running_balance">>
): {
  lines: PartnerCurrentAccountLine[];
  totals: PartnerCurrentAccountResult["totals"];
} {
  const sorted = [...rawLines].sort((a, b) => a.entry_date.localeCompare(b.entry_date));
  let runningScaled = 0n;
  let capitalScaled = 0n;
  let withdrawalsScaled = 0n;
  let transfersScaled = 0n;
  let repaymentsScaled = 0n;
  let profitsScaled = 0n;
  let openingScaled = 0n;
  let totalDebitScaled = 0n;
  let totalCreditScaled = 0n;

  const lines: PartnerCurrentAccountLine[] = sorted.map((line) => {
    const debitScaled = toScaledIntRounded(line.debit ?? 0, MONEY_SCALE);
    const creditScaled = toScaledIntRounded(line.credit ?? 0, MONEY_SCALE);
    runningScaled += creditScaled - debitScaled;
    totalDebitScaled += debitScaled;
    totalCreditScaled += creditScaled;

    switch (line.entry_type) {
      case "CAPITAL":
        capitalScaled += creditScaled - debitScaled;
        break;
      case "WITHDRAWAL":
        withdrawalsScaled += debitScaled - creditScaled;
        break;
      case "TRANSFER":
        transfersScaled += creditScaled - debitScaled;
        break;
      case "REPAYMENT":
        repaymentsScaled += creditScaled - debitScaled;
        break;
      case "PROFIT":
        profitsScaled += creditScaled - debitScaled;
        break;
      case "OPENING_BALANCE":
        openingScaled += creditScaled - debitScaled;
        break;
    }

    return {
      ...line,
      debit: scaledIntToNumber(debitScaled, MONEY_SCALE),
      credit: scaledIntToNumber(creditScaled, MONEY_SCALE),
      running_balance: scaledIntToNumber(runningScaled, MONEY_SCALE),
    };
  });

  const totals: PartnerCurrentAccountResult["totals"] = {
    capital: scaledIntToNumber(capitalScaled, MONEY_SCALE),
    withdrawals: scaledIntToNumber(withdrawalsScaled, MONEY_SCALE),
    transfers: scaledIntToNumber(transfersScaled, MONEY_SCALE),
    repayments: scaledIntToNumber(repaymentsScaled, MONEY_SCALE),
    profits: scaledIntToNumber(profitsScaled, MONEY_SCALE),
    openingBalance: scaledIntToNumber(openingScaled, MONEY_SCALE),
    totalDebit: scaledIntToNumber(totalDebitScaled, MONEY_SCALE),
    totalCredit: scaledIntToNumber(totalCreditScaled, MONEY_SCALE),
    netBalance: scaledIntToNumber(runningScaled, MONEY_SCALE),
  };

  return { lines, totals };
}

/**
 * استرجاع كشف حساب جاري الشريك لسنة مالية محددة مع عزل صارم عبر tenant_slug.
 * الأولوية:
 * 1) جدول partner_current_account_entries في Supabase
 * 2) جداول الشراكة القائمة (capital_entries + withdrawals + profit_shares)
 * 3) الكشف المعتمد لسنة 2022 في حال عدم بذر الجداول بعد
 */
export async function getPartnerCurrentAccount(
  activeSlug: string,
  partnerName: string,
  fiscalYear: number
): Promise<PartnerCurrentAccountResult> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const cleanPartner = String(partnerName || "").trim();
  const spec = APPROVED_2022_PARTNERS.find((p) => p.name === cleanPartner);
  const accountName = spec?.accountName || `${cleanPartner} - حساب جاري`;
  const accountCode = spec?.accountCode || "2201-00";

  // 1. القراءة من جدول حركات جاري الشريك
  try {
    const { data: ledgerRows, error: ledgerErr } = await sharedSupabaseClient
      .from("partner_current_account_entries")
      .select("*")
      .eq("tenant_slug", cleanSlug)
      .eq("fiscal_year", fiscalYear)
      .eq("partner_name", cleanPartner)
      .order("entry_date", { ascending: true });

    if (!ledgerErr && Array.isArray(ledgerRows) && ledgerRows.length > 0) {
      const raw: Array<Omit<PartnerCurrentAccountLine, "running_balance">> = ledgerRows.map(
        (r: any, idx: number) => ({
          id: String(r.id || `pcae-${idx}`),
          entry_date: String(r.entry_date || `${fiscalYear}-02-01`),
          entry_type: (String(r.entry_type || "CAPITAL").toUpperCase() as PartnerCurrentEntryType),
          description: String(r.description || ""),
          counter_account: String(r.counter_account || ""),
          debit: Number(r.debit || 0),
          credit: Number(r.credit || 0),
        })
      );
      const computed = computePartnerCurrentTotals(raw);
      return {
        partnerName: cleanPartner,
        accountName,
        accountCode,
        fiscalYear,
        lines: computed.lines,
        totals: computed.totals,
        source: "partner_current_account_entries",
      };
    }
  } catch {
    // fallback to combined partnership tables
  }

  // 2. القراءة من جداول الشراكة القائمة مع .eq("tenant_slug", cleanSlug)
  try {
    const [capRes, wdRes, psRes] = await Promise.all([
      sharedSupabaseClient
        .from("partnership_capital_entries")
        .select("*")
        .eq("tenant_slug", cleanSlug)
        .eq("fiscal_year", fiscalYear)
        .eq("partner_name", cleanPartner),
      sharedSupabaseClient
        .from("partnership_withdrawals")
        .select("*")
        .eq("tenant_slug", cleanSlug)
        .eq("fiscal_year", fiscalYear)
        .eq("partner_name", cleanPartner),
      sharedSupabaseClient
        .from("partnership_profit_shares")
        .select("*")
        .eq("tenant_slug", cleanSlug)
        .eq("fiscal_year", fiscalYear)
        .eq("partner_name", cleanPartner),
    ]);

    const raw: Array<Omit<PartnerCurrentAccountLine, "running_balance">> = [];
    (capRes.data || []).forEach((c: any, i: number) => {
      const amt = Number(c.amount || 0);
      raw.push({
        id: `cap-${c.id || i}`,
        entry_date: String(c.entry_date || `${fiscalYear}-02-01`),
        entry_type: "CAPITAL",
        description: String(c.description || "إيداع حصة رأس مال"),
        counter_account: "الصندوق / الأصول",
        debit: amt < 0 ? Math.abs(amt) : 0,
        credit: amt >= 0 ? amt : 0,
      });
    });
    (wdRes.data || []).forEach((w: any, i: number) => {
      const amt = Number(w.amount || 0);
      raw.push({
        id: `wd-${w.id || i}`,
        entry_date: String(w.withdrawal_date || `${fiscalYear}-06-30`),
        entry_type: "WITHDRAWAL",
        description: String(w.notes || w.item_name || "مسحوبات الشريك"),
        counter_account: w.withdrawal_type === "goods" ? "المخزون" : "الصندوق / البنك",
        debit: amt,
        credit: 0,
      });
    });
    (psRes.data || []).forEach((p: any, i: number) => {
      const amt = Number(p.gross_share || 0);
      raw.push({
        id: `pr-${p.id || i}`,
        entry_date: `${fiscalYear}-12-31`,
        entry_type: "PROFIT",
        description: `حصة أرباح سنة ${fiscalYear}`,
        counter_account: "الأرباح المحتجزة",
        debit: amt < 0 ? Math.abs(amt) : 0,
        credit: amt >= 0 ? amt : 0,
      });
    });

    if (raw.length > 0) {
      const computed = computePartnerCurrentTotals(raw);
      return {
        partnerName: cleanPartner,
        accountName,
        accountCode,
        fiscalYear,
        lines: computed.lines,
        totals: computed.totals,
        source: "combined_partnership_tables",
      };
    }
  } catch {
    // fallback to approved 2022 baseline when DB not yet seeded or offline
  }

  // 3. المرجع المعتمد لسنة 2022
  const baselineEntries = fiscalYear === 2022 && spec ? spec.entries : [];
  const computed = computePartnerCurrentTotals(baselineEntries);
  return {
    partnerName: cleanPartner,
    accountName,
    accountCode,
    fiscalYear,
    lines: computed.lines,
    totals: computed.totals,
    source: "approved_2022_baseline",
  };
}

/**
 * مزامنة وبذر حركات حساب جاري الشريك المعتمدة لسنة 2022 في Supabase (مع عزل tenant_slug)
 */
export async function syncApproved2022PartnerCurrentAccounts(
  activeSlug: string,
  actorName: string
): Promise<{ syncedAccounts: number; syncedEntries: number }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  if (!cleanSlug) throw new Error("معرف المنشأة (tenant_slug) غير متوفر.");

  const accountRows = APPROVED_2022_PARTNERS.map((p) => ({
    tenant_slug: cleanSlug,
    partner_name: p.name,
    account_name: p.accountName,
    account_code: p.accountCode,
    is_active: true,
  }));

  const { error: accErr } = await sharedSupabaseClient
    .from("partner_current_accounts")
    .upsert(accountRows, { onConflict: "tenant_slug,partner_name" });

  if (accErr) {
    throw new Error(formatPartnershipError("تعذر حفظ حسابات جاري الشركاء", accErr));
  }

  const entryRows = APPROVED_2022_PARTNERS.flatMap((p) =>
    p.entries.map((e) => ({
      tenant_slug: cleanSlug,
      fiscal_year: 2022,
      entry_date: e.entry_date,
      partner_name: p.name,
      account_name: p.accountName,
      entry_type: e.entry_type,
      description: e.description,
      counter_account: e.counter_account,
      debit: e.debit,
      credit: e.credit,
      reference_id: e.id,
      created_by: actorName || "approved_2022",
    }))
  );

  // منع التكرار: فحص المراجع الموجودة لهذه المنشأة وسنة 2022 قبل الإدراج
  const { data: existingRows, error: exErr } = await sharedSupabaseClient
    .from("partner_current_account_entries")
    .select("reference_id")
    .eq("tenant_slug", cleanSlug)
    .eq("fiscal_year", 2022);

  if (exErr) {
    throw new Error(formatPartnershipError("تعذر قراءة قيود جاري الشركاء", exErr));
  }

  const existingRefs = new Set(
    (existingRows || []).map((r: any) => String(r.reference_id || ""))
  );
  const newRows = entryRows.filter((row) => !existingRefs.has(row.reference_id));

  if (newRows.length > 0) {
    const { error: insErr } = await sharedSupabaseClient
      .from("partner_current_account_entries")
      .insert(newRows);

    if (insErr) {
      throw new Error(formatPartnershipError("تعذر ترحيل قيود جاري الشركاء", insErr));
    }
  }

  return {
    syncedAccounts: accountRows.length,
    syncedEntries: newRows.length,
  };
}

export type PositionManagedYear = 2022 | 2023 | 2024 | 2025 | 2026;

export interface PositionYearIncomeDefaults {
  sales: number;
  salesReturns: number;
  purchases: number;
  purchaseReturns: number;
  openingInventory: number;
  closingInventory: number;
  opex: number;
  badrSalary: number;
  mgmtFeeOverride: number | null;
}

export interface PositionYearBalanceDefaults {
  cash: number;
  receivables: number;
  inventory: number;
  decor: number;
  payables: number;
  badrDebt: number;
  capital: number;
  retainedEarnings: number;
}

export interface PositionYearPartnerSpec {
  name: string;
  accountName: string;
  accountCode: string;
  shares: number;
  capital: number;
  note: string;
}

export interface PositionYearConfig {
  fiscalYear: PositionManagedYear;
  startDate: string;
  endDate: string;
  label: string;
  isEstimated: boolean;
  statusNote: string;
  defaultIncome: PositionYearIncomeDefaults;
  defaultBalance: PositionYearBalanceDefaults;
  openingRetainedEarningsDefault: number;
  partners: PositionYearPartnerSpec[];
}

const PARTNERS_2022: PositionYearPartnerSpec[] = [
  {
    name: "بدر عايض",
    accountName: "بدر عايض - حساب جاري",
    accountCode: "2201-01",
    shares: 1,
    capital: 1666666.67,
    note: "شريك مؤسس (1/3)",
  },
  {
    name: "صالح يحي",
    accountName: "صالح يحي - حساب جاري",
    accountCode: "2201-02",
    shares: 1,
    capital: 1666666.67,
    note: "شريك مؤسس (1/3)",
  },
  {
    name: "علي سعد",
    accountName: "علي سعد - حساب جاري",
    accountCode: "2201-03",
    shares: 1,
    capital: 1666666.66,
    note: "شريك مؤسس (1/3)",
  },
];

const PARTNERS_2023_2024: PositionYearPartnerSpec[] = [
  {
    name: "بدر عايض",
    accountName: "بدر عايض - حساب جاري",
    accountCode: "2201-01",
    shares: 1,
    capital: 1700000,
    note: "شريك مؤسس",
  },
  {
    name: "صالح يحي",
    accountName: "صالح يحي - حساب جاري",
    accountCode: "2201-02",
    shares: 1,
    capital: 1700000,
    note: "شريك مؤسس",
  },
  {
    name: "علي سعد",
    accountName: "علي سعد - حساب جاري",
    accountCode: "2201-03",
    shares: 1,
    capital: 1700000,
    note: "شريك مؤسس",
  },
  {
    name: "يونس",
    accountName: "يونس - حساب جاري",
    accountCode: "2201-04",
    shares: 1,
    capital: 4000000,
    note: "الشريك الرابع — مساهمة نقدية 4,000,000 ر.ي",
  },
];

const PARTNERS_2025_2026: PositionYearPartnerSpec[] = [
  ...PARTNERS_2023_2024,
  {
    name: "بكر",
    accountName: "بكر - حساب جاري",
    accountCode: "2201-05",
    shares: 0.5,
    capital: 0,
    note: "شريك جديد 2025 (0.5 سهم)",
  },
  {
    name: "عثمان",
    accountName: "عثمان - حساب جاري",
    accountCode: "2201-06",
    shares: 0.5,
    capital: 0,
    note: "شريك جديد 2025 (0.5 سهم)",
  },
  {
    name: "زوجة مقبل",
    accountName: "زوجة مقبل - حساب جاري",
    accountCode: "2201-07",
    shares: 0.5,
    capital: 0,
    note: "شريك جديد 2025 (0.5 سهم)",
  },
];

export const YEAR_POSITION_CONFIGS: Record<PositionManagedYear, PositionYearConfig> = {
  2022: {
    fiscalYear: 2022,
    startDate: "2022-02-01",
    endDate: "2023-01-31",
    label: "السنة المالية الأولى (01-02-2022 حتى 31-01-2023)",
    isEstimated: false,
    statusNote:
      "الأرقام المعتمدة النهائية لسنة 2022 (رأس المال 5,000,000 ر.ي بالتساوي بين الشركاء الثلاثة، الميزانية متزنة 10,823,757.85 ر.ي).",
    defaultIncome: {
      sales: 19271937.44,
      salesReturns: 74400.0,
      purchases: 20012177.06,
      purchaseReturns: 3297960.0,
      openingInventory: 2100000.0,
      closingInventory: 5319855.2,
      opex: 2553700.0,
      badrSalary: 1100000.0,
      mgmtFeeOverride: null,
    },
    defaultBalance: {
      cash: 42481.85,
      receivables: 2661420.8,
      inventory: 5319855.2,
      decor: 2800000.0,
      payables: 2975254.0,
      badrDebt: 450000.0,
      capital: 5000000.0,
      retainedEarnings: 2398503.85,
    },
    openingRetainedEarningsDefault: 0,
    partners: PARTNERS_2022,
  },
  2023: {
    fiscalYear: 2023,
    startDate: "2023-02-01",
    endDate: "2024-01-31",
    label: "السنة المالية الثانية (01-02-2023 حتى 31-01-2024)",
    isEstimated: false,
    statusNote:
      "بيانات 2023/2024 (دخول الشريك الرابع يونس بمبلغ 4,000,000 ر.ي — بضاعة أول المدة مُرحّلة من مخزون آخر 2022، الميزانية متزنة 17,448,140.91 ر.ي).",
    defaultIncome: {
      sales: 27710300.15,
      salesReturns: 0,
      purchases: 5555826.0,
      purchaseReturns: 0,
      openingInventory: 5319855.2,
      closingInventory: 4983152.39,
      opex: 300000.0,
      badrSalary: 1800000.0,
      mgmtFeeOverride: null,
    },
    defaultBalance: {
      cash: 4000000.0,
      receivables: 5664988.52,
      inventory: 4983152.39,
      decor: 2800000.0,
      payables: 4597499.0,
      badrDebt: 450000.0,
      capital: 9100000.0,
      retainedEarnings: 3300641.91,
    },
    openingRetainedEarningsDefault: 2398503.85,
    partners: PARTNERS_2023_2024,
  },
  2024: {
    fiscalYear: 2024,
    startDate: "2024-02-01",
    endDate: "2025-01-31",
    label: "السنة المالية الثالثة (01-02-2024 حتى 31-01-2025)",
    isEstimated: true,
    statusNote:
      "تقديري — بضاعة أول المدة مُرحّلة من مخزون آخر 2023 (4,983,152.39 ر.ي)، راتب بدر 2,400,000 ر.ي، إيجار 300,000 ر.ي.",
    defaultIncome: {
      sales: 0,
      salesReturns: 0,
      purchases: 0,
      purchaseReturns: 0,
      openingInventory: 4983152.39,
      closingInventory: 4983152.39,
      opex: 300000.0,
      badrSalary: 2400000.0,
      mgmtFeeOverride: null,
    },
    defaultBalance: {
      cash: 4000000.0,
      receivables: 5664988.52,
      inventory: 4983152.39,
      decor: 2800000.0,
      payables: 4597499.0,
      badrDebt: 450000.0,
      capital: 9100000.0,
      retainedEarnings: 3300641.91,
    },
    openingRetainedEarningsDefault: 3300641.91,
    partners: PARTNERS_2023_2024,
  },
  2025: {
    fiscalYear: 2025,
    startDate: "2025-02-01",
    endDate: "2026-01-31",
    label: "السنة المالية الرابعة (01-02-2025 حتى 31-01-2026)",
    isEstimated: true,
    statusNote:
      "تقديري — دخول شركاء جدد (بكر، عثمان، زوجة مقبل — 0.5 سهم لكل منهم = 1.5 سهم)، راتب بدر 3,000,000 ر.ي، إيجار 300,000 ر.ي.",
    defaultIncome: {
      sales: 0,
      salesReturns: 0,
      purchases: 0,
      purchaseReturns: 0,
      openingInventory: 4983152.39,
      closingInventory: 4983152.39,
      opex: 300000.0,
      badrSalary: 3000000.0,
      mgmtFeeOverride: null,
    },
    defaultBalance: {
      cash: 4000000.0,
      receivables: 5664988.52,
      inventory: 4983152.39,
      decor: 2800000.0,
      payables: 4597499.0,
      badrDebt: 450000.0,
      capital: 9100000.0,
      retainedEarnings: 3300641.91,
    },
    openingRetainedEarningsDefault: 3300641.91,
    partners: PARTNERS_2025_2026,
  },
  2026: {
    fiscalYear: 2026,
    startDate: "2026-02-01",
    endDate: "2027-01-31",
    label: "السنة المالية الخامسة (01-02-2026 حتى 31-01-2027)",
    isEstimated: true,
    statusNote:
      "تقديري — استمرار رأس المال الأساسي (9,100,000 ر.ي)، راتب بدر 3,600,000 ر.ي، إيجار 300,000 ر.ي.",
    defaultIncome: {
      sales: 0,
      salesReturns: 0,
      purchases: 0,
      purchaseReturns: 0,
      openingInventory: 4983152.39,
      closingInventory: 4983152.39,
      opex: 300000.0,
      badrSalary: 3600000.0,
      mgmtFeeOverride: null,
    },
    defaultBalance: {
      cash: 4000000.0,
      receivables: 5664988.52,
      inventory: 4983152.39,
      decor: 2800000.0,
      payables: 4597499.0,
      badrDebt: 450000.0,
      capital: 9100000.0,
      retainedEarnings: 3300641.91,
    },
    openingRetainedEarningsDefault: 3300641.91,
    partners: PARTNERS_2025_2026,
  },
};

export async function fetchPositionStatementsByYear(
  activeSlug: string,
  fiscalYear: number
): Promise<{
  income: Record<string, any> | null;
  balanceSheet: Record<string, any> | null;
  trading: Record<string, any> | null;
  fiscalYearRecord: PartnershipFiscalYear | null;
}> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const [stmtRes, fyRes] = await Promise.all([
    sharedSupabaseClient
      .from("partnership_financial_statements")
      .select("statement_type, data")
      .eq("tenant_slug", cleanSlug)
      .eq("fiscal_year", fiscalYear)
      .in("statement_type", ["income", "balance_sheet", "trading"]),
    sharedSupabaseClient
      .from("partnership_fiscal_years")
      .select("*")
      .eq("tenant_slug", cleanSlug)
      .eq("fiscal_year", fiscalYear)
      .maybeSingle(),
  ]);

  if (stmtRes.error) {
    throw new Error(
      formatPartnershipError(`تعذر جلب قوائم سنة ${fiscalYear} المالية`, stmtRes.error)
    );
  }

  let income: Record<string, any> | null = null;
  let balanceSheet: Record<string, any> | null = null;
  let trading: Record<string, any> | null = null;
  (stmtRes.data || []).forEach((row: any) => {
    if (row.statement_type === "income") income = row.data || null;
    if (row.statement_type === "balance_sheet") balanceSheet = row.data || null;
    if (row.statement_type === "trading") trading = row.data || null;
  });

  return {
    income,
    balanceSheet,
    trading,
    fiscalYearRecord: (fyRes.data as PartnershipFiscalYear | null) || null,
  };
}

export async function updatePartnerCurrentAccountEntry(
  activeSlug: string,
  entryId: string,
  patch: Partial<{
    entry_date: string;
    entry_type: Exclude<PartnerCurrentEntryType, "OPENING_BALANCE">;
    description: string;
    counter_account: string;
    debit: number;
    credit: number;
  }>
): Promise<void> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const { error } = await sharedSupabaseClient
    .from("partner_current_account_entries")
    .update(patch)
    .eq("tenant_slug", cleanSlug)
    .eq("id", entryId);

  if (error) {
    throw new Error(formatPartnershipError("تعذر تحديث قيد جاري الشريك", error));
  }
}

export async function insertPartnerCurrentAccountEntry(
  activeSlug: string,
  payload: {
    fiscal_year: number;
    partner_name: string;
    account_name: string;
    entry_date: string;
    entry_type: Exclude<PartnerCurrentEntryType, "OPENING_BALANCE">;
    description: string;
    counter_account: string;
    debit: number;
    credit: number;
    created_by: string;
  }
): Promise<PartnerCurrentAccountLine> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const { data, error } = await sharedSupabaseClient
    .from("partner_current_account_entries")
    .insert({ tenant_slug: cleanSlug, ...payload })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(formatPartnershipError("تعذر إضافة قيد جاري الشريك", error));
  }
  return {
    id: String(data.id),
    entry_date: String(data.entry_date),
    entry_type: String(data.entry_type).toUpperCase() as PartnerCurrentEntryType,
    description: String(data.description || ""),
    counter_account: String(data.counter_account || ""),
    debit: Number(data.debit || 0),
    credit: Number(data.credit || 0),
    running_balance: 0,
  };
}

export async function deletePartnerCurrentAccountEntry(
  activeSlug: string,
  entryId: string
): Promise<void> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const { error } = await sharedSupabaseClient
    .from("partner_current_account_entries")
    .delete()
    .eq("tenant_slug", cleanSlug)
    .eq("id", entryId);

  if (error) {
    throw new Error(formatPartnershipError("تعذر حذف قيد جاري الشريك", error));
  }
}

export async function syncYearPartnerCurrentAccounts(
  activeSlug: string,
  fiscalYear: PositionManagedYear,
  actorName: string
): Promise<{ syncedAccounts: number; syncedEntries: number }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  if (!cleanSlug) throw new Error("معرف المنشأة (tenant_slug) غير متوفر.");
  const cfg = YEAR_POSITION_CONFIGS[fiscalYear];

  const accountRows = cfg.partners.map((p) => ({
    tenant_slug: cleanSlug,
    partner_name: p.name,
    account_name: p.accountName,
    account_code: p.accountCode,
    is_active: true,
  }));

  const { error: accErr } = await sharedSupabaseClient
    .from("partner_current_accounts")
    .upsert(accountRows, { onConflict: "tenant_slug,partner_name" });

  if (accErr) {
    throw new Error(formatPartnershipError("تعذر حفظ حسابات جاري الشركاء", accErr));
  }

  const entryRows =
    fiscalYear === 2022
      ? APPROVED_2022_PARTNERS.flatMap((p) =>
          p.entries.map((e) => ({
            tenant_slug: cleanSlug,
            fiscal_year: 2022,
            entry_date: e.entry_date,
            partner_name: p.name,
            account_name: p.accountName,
            entry_type:
              e.entry_type === "OPENING_BALANCE" ? ("PROFIT" as const) : e.entry_type,
            description: e.description,
            counter_account: e.counter_account,
            debit: e.debit,
            credit: e.credit,
            reference_id: e.id,
            created_by: actorName || "approved_2022",
          }))
        )
      : cfg.partners
          .filter((p) => p.capital > 0)
          .map((p) => ({
            tenant_slug: cleanSlug,
            fiscal_year: fiscalYear,
            entry_date: cfg.startDate,
            partner_name: p.name,
            account_name: p.accountName,
            entry_type: "CAPITAL" as const,
            description: `رأس مال الشريك الافتتاحي لسنة ${fiscalYear} (${p.note})`,
            counter_account: "الصندوق / الأصول التأسيسية",
            debit: 0,
            credit: p.capital,
            reference_id: `FY${fiscalYear}-CAP-${p.accountCode}`,
            created_by: actorName || `approved_${fiscalYear}`,
          }));

  // حذف القيود القديمة لنفس (tenant_slug + fiscal_year + partner_name) قبل الإدراج لمنع التكرار
  for (const partner of cfg.partners) {
    const { error: delErr } = await sharedSupabaseClient
      .from("partner_current_account_entries")
      .delete()
      .eq("tenant_slug", cleanSlug)
      .eq("fiscal_year", fiscalYear)
      .eq("partner_name", partner.name);

    if (delErr) {
      throw new Error(
        formatPartnershipError(
          `تعذر حذف القيود القديمة للشريك (${partner.name}) لسنة ${fiscalYear}`,
          delErr
        )
      );
    }
  }

  if (entryRows.length > 0) {
    const { error: insErr } = await sharedSupabaseClient
      .from("partner_current_account_entries")
      .insert(entryRows);

    if (insErr) {
      throw new Error(
        formatPartnershipError(`تعذر ترحيل قيود جاري الشركاء لسنة ${fiscalYear}`, insErr)
      );
    }
  }

  return {
    syncedAccounts: accountRows.length,
    syncedEntries: entryRows.length,
  };
}

/**
 * الربط المحاسبي بين السنوات (Year Rollover):
 * إغلاق السنة المالية الحالية (status = 'closed') وإنشاء/تحديث السنة التالية (status = 'open')
 * مع ترحيل closing_retained_earnings وبضاعة أول المدة = مخزون آخر المدة وأرصدة الميزانية الافتتاحية.
 */
export async function closeYearAndOpenNext(
  activeSlug: string,
  closingYear: number,
  options?: {
    actorName?: string;
    openingRetainedEarnings?: number;
    netProfit?: number;
    mgmtFeeAmount?: number;
    salaryExpense?: number;
    closingBalance?: PositionYearBalanceDefaults;
    closingInventory?: number;
  }
): Promise<{
  closedYear: number;
  nextYear: number;
  closingRetainedEarnings: number;
  rolledBalance: PositionYearBalanceDefaults;
}> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  if (!cleanSlug) throw new Error("معرف المنشأة (tenant_slug) غير متوفر.");

  const actor = options?.actorName || "الإدارة المعتمدة";
  const currentData = await fetchPositionStatementsByYear(cleanSlug, closingYear);
  const cfg = YEAR_POSITION_CONFIGS[closingYear as PositionManagedYear];
  const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

  const openingRetained = r2(
    options?.openingRetainedEarnings ??
      currentData.fiscalYearRecord?.opening_retained_earnings ??
      cfg?.openingRetainedEarningsDefault ??
      0
  );

  const netProfit = r2(
    options?.netProfit ??
      Number(currentData.income?.netProfit ?? currentData.fiscalYearRecord?.net_profit ?? 0)
  );

  const closingRetainedEarnings = r2(openingRetained + netProfit);

  const baseBalance: PositionYearBalanceDefaults = options?.closingBalance
    ? { ...options.closingBalance }
    : {
        cash: Number(currentData.balanceSheet?.cash ?? cfg?.defaultBalance.cash ?? 0),
        receivables: Number(
          currentData.balanceSheet?.receivables ?? cfg?.defaultBalance.receivables ?? 0
        ),
        inventory: Number(
          currentData.balanceSheet?.inventory ?? cfg?.defaultBalance.inventory ?? 0
        ),
        decor: Number(currentData.balanceSheet?.decor ?? cfg?.defaultBalance.decor ?? 0),
        payables: Number(
          currentData.balanceSheet?.payables ?? cfg?.defaultBalance.payables ?? 0
        ),
        badrDebt: Number(
          currentData.balanceSheet?.badrDebt ?? cfg?.defaultBalance.badrDebt ?? 0
        ),
        capital: Number(currentData.balanceSheet?.capital ?? cfg?.defaultBalance.capital ?? 0),
        retainedEarnings: closingRetainedEarnings,
      };

  const rolledBalance: PositionYearBalanceDefaults = {
    ...baseBalance,
    retainedEarnings: closingRetainedEarnings,
  };

  const totalAssets = r2(
    rolledBalance.cash +
      rolledBalance.receivables +
      rolledBalance.inventory +
      rolledBalance.decor
  );
  const totalLiabEq = r2(
    rolledBalance.payables +
      rolledBalance.badrDebt +
      rolledBalance.capital +
      rolledBalance.retainedEarnings
  );

  const closingInventory = r2(
    options?.closingInventory ??
      currentData.income?.closingInventory ??
      rolledBalance.inventory
  );

  const closedAt = new Date().toISOString();

  await upsertPartnershipFiscalYear(cleanSlug, {
    fiscal_year: closingYear,
    status: "closed",
    closed_at: closedAt,
    share_value: DEFAULT_SHARE_VALUES[closingYear] ?? 4_000_000,
    salary_expense:
      options?.salaryExpense ??
      DEFAULT_SALARY_EXPENSES[closingYear] ??
      currentData.fiscalYearRecord?.salary_expense ??
      0,
    rent_expense: currentData.fiscalYearRecord?.rent_expense ?? DEFAULT_RENT_EXPENSE,
    management_fee_percent:
      currentData.fiscalYearRecord?.management_fee_percent ?? DEFAULT_MANAGEMENT_FEE_PERCENT,
    management_fee_amount:
      options?.mgmtFeeAmount ?? currentData.fiscalYearRecord?.management_fee_amount ?? 0,
    opening_retained_earnings: openingRetained,
    net_profit: netProfit,
    closing_retained_earnings: closingRetainedEarnings,
    notes: `تم إغلاق سنة ${closingYear} وترحيل الأرصدة الافتتاحية إلى سنة ${closingYear + 1}`,
  });

  const nextYear = closingYear + 1;
  const nextYearData = await fetchPositionStatementsByYear(cleanSlug, nextYear);

  await upsertPartnershipFiscalYear(cleanSlug, {
    fiscal_year: nextYear,
    status: nextYearData.fiscalYearRecord?.status === "closed" ? "closed" : "open",
    share_value:
      nextYearData.fiscalYearRecord?.share_value ?? DEFAULT_SHARE_VALUES[nextYear] ?? 4_000_000,
    salary_expense:
      nextYearData.fiscalYearRecord?.salary_expense ?? DEFAULT_SALARY_EXPENSES[nextYear] ?? 0,
    rent_expense: nextYearData.fiscalYearRecord?.rent_expense ?? DEFAULT_RENT_EXPENSE,
    management_fee_percent:
      nextYearData.fiscalYearRecord?.management_fee_percent ?? DEFAULT_MANAGEMENT_FEE_PERCENT,
    management_fee_amount: nextYearData.fiscalYearRecord?.management_fee_amount ?? 0,
    opening_retained_earnings: closingRetainedEarnings,
    net_profit: nextYearData.fiscalYearRecord?.net_profit ?? 0,
    closing_retained_earnings: r2(
      closingRetainedEarnings + Number(nextYearData.fiscalYearRecord?.net_profit ?? 0)
    ),
    notes: `أرصدة افتتاحية مُرحّلة من إقفال سنة ${closingYear}`,
  });

  await upsertPartnershipFinancialStatement(
    cleanSlug,
    {
      fiscal_year: nextYear,
      statement_type: "balance_sheet",
      data: {
        ...rolledBalance,
        totalAssets,
        totalLiabilitiesAndEquity: totalLiabEq,
        balanceDiff: r2(totalAssets - totalLiabEq),
        openingRolledFrom: closingYear,
      },
      total_debit: totalAssets,
      total_credit: totalLiabEq,
      is_balanced: Math.abs(totalAssets - totalLiabEq) < 0.01,
    },
    actor
  );

  const nextIncomeCfg = YEAR_POSITION_CONFIGS[nextYear as PositionManagedYear]?.defaultIncome;
  const existingNextIncome = nextYearData.income || {};
  const nextIncomeData = {
    sales: Number(existingNextIncome.sales ?? nextIncomeCfg?.sales ?? 0),
    salesReturns: Number(
      existingNextIncome.salesReturns ?? nextIncomeCfg?.salesReturns ?? 0
    ),
    purchases: Number(existingNextIncome.purchases ?? nextIncomeCfg?.purchases ?? 0),
    purchaseReturns: Number(
      existingNextIncome.purchaseReturns ?? nextIncomeCfg?.purchaseReturns ?? 0
    ),
    openingInventory: closingInventory,
    closingInventory: Number(
      existingNextIncome.closingInventory ?? nextIncomeCfg?.closingInventory ?? closingInventory
    ),
    opex: Number(existingNextIncome.opex ?? nextIncomeCfg?.opex ?? DEFAULT_RENT_EXPENSE),
    badrSalary: Number(
      existingNextIncome.badrSalary ??
        nextIncomeCfg?.badrSalary ??
        DEFAULT_SALARY_EXPENSES[nextYear] ??
        0
    ),
    mgmtFeeOverride: existingNextIncome.mgmtFeeOverride ?? null,
    openingRolledFrom: closingYear,
  };

  await upsertPartnershipFinancialStatement(
    cleanSlug,
    {
      fiscal_year: nextYear,
      statement_type: "income",
      data: nextIncomeData,
      total_debit: 0,
      total_credit: nextIncomeData.sales,
      is_balanced: true,
    },
    actor
  );

  await upsertPartnershipFinancialStatement(
    cleanSlug,
    {
      fiscal_year: nextYear,
      statement_type: "trading",
      data: {
        openingInventory: closingInventory,
        purchases: nextIncomeData.purchases,
        purchaseReturns: nextIncomeData.purchaseReturns,
        closingInventory: nextIncomeData.closingInventory,
        sales: nextIncomeData.sales,
        salesReturns: nextIncomeData.salesReturns,
        openingRolledFrom: closingYear,
      },
      total_debit: r2(
        closingInventory + nextIncomeData.purchases - nextIncomeData.purchaseReturns
      ),
      total_credit: r2(
        nextIncomeData.sales - nextIncomeData.salesReturns + nextIncomeData.closingInventory
      ),
      is_balanced: true,
    },
    actor
  );

  await logPartnershipAudit(cleanSlug, {
    fiscal_year: closingYear,
    action: "CLOSE_AND_ROLLOVER_YEAR",
    actor,
    details: {
      closingYear,
      nextYear,
      openingRetainedEarnings: openingRetained,
      netProfit,
      closingRetainedEarnings,
      closingInventory,
      rolledBalance,
      closedAt,
    },
  });

  return {
    closedYear: closingYear,
    nextYear,
    closingRetainedEarnings,
    rolledBalance,
  };
}

// ============================================================
// إدارة رأس المال والشركاء + الشهرة التلقائية + تقارير الأداء (AI)
// ============================================================

export type PartnershipEventType =
  | "ADD"
  | "SEPARATION"
  | "DEATH"
  | "SALE"
  | "CAPITAL_INCREASE";

export interface CapitalJournalLine {
  account: string;
  debit: number;
  credit: number;
}

export interface GoodwillCalculationResult {
  fairValue: number;
  bookEquity: number;
  goodwill: number;
  newPartnerPaid: number;
  newPartnerBookShare: number;
  sharePremium: number;
  managementBonusPercent: number;
  managementBonus: number;
  entries: CapitalJournalLine[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
}

// r2Money & r4Shares are exported at the top using BigInt fixed-point arithmetic

export function calculateGoodwill(params: {
  fairValue: number;
  bookEquity: number;
  newPartnerPaid?: number;
  newPartnerBookShare?: number;
  managementBonusOverride?: number | null;
}): GoodwillCalculationResult {
  const fairValue = r2Money(params.fairValue);
  const bookEquity = r2Money(params.bookEquity);
  const goodwill = r2Money(fairValue - bookEquity);
  const newPartnerPaid = r2Money(params.newPartnerPaid || 0);
  const newPartnerBookShare = r2Money(params.newPartnerBookShare || 0);
  const sharePremium =
    newPartnerPaid > 0 || newPartnerBookShare > 0
      ? r2Money(newPartnerPaid - newPartnerBookShare)
      : 0;
  const managementBonusPercent = 40;
  const autoBonus = goodwill > 0 ? r2Money(goodwill * 0.4) : 0;
  const managementBonus =
    params.managementBonusOverride !== undefined &&
    params.managementBonusOverride !== null
      ? r2Money(params.managementBonusOverride)
      : autoBonus;

  const entries: CapitalJournalLine[] = [];
  if (goodwill > 0) {
    entries.push(
      { account: "الشهرة (Goodwill)", debit: goodwill, credit: 0 },
      { account: "احتياطي إعادة تقييم", debit: 0, credit: goodwill }
    );
  } else if (goodwill < 0) {
    const abs = Math.abs(goodwill);
    entries.push(
      { account: "احتياطي إعادة تقييم", debit: abs, credit: 0 },
      { account: "الشهرة / تعديل قيمة عادلة", debit: 0, credit: abs }
    );
  }
  if (managementBonus > 0) {
    entries.push(
      { account: "أرباح محتجزة (توزيع مكافأة إدارة 40%)", debit: managementBonus, credit: 0 },
      { account: "جاري الشريك المدير", debit: 0, credit: managementBonus }
    );
  }

  const totalDebit = r2Money(entries.reduce((s, e) => s + e.debit, 0));
  const totalCredit = r2Money(entries.reduce((s, e) => s + e.credit, 0));

  return {
    fairValue,
    bookEquity,
    goodwill,
    newPartnerPaid,
    newPartnerBookShare,
    sharePremium,
    managementBonusPercent,
    managementBonus,
    entries,
    totalDebit,
    totalCredit,
    isBalanced: Math.abs(totalDebit - totalCredit) <= 0.05,
  };
}

async function recordPartnerLifecycleEvent(
  activeSlug: string,
  payload: {
    event_type: PartnershipEventType;
    partner_name?: string | null;
    event_date: string;
    details: Record<string, any>;
    created_by: string;
  }
): Promise<boolean> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  try {
    const { error } = await sharedSupabaseClient
      .from("partnership_partner_events")
      .insert({
        tenant_slug: cleanSlug,
        event_type: payload.event_type,
        partner_name: payload.partner_name || null,
        event_date: payload.event_date,
        details: payload.details,
        created_by: payload.created_by,
      });
    if (error) {
      console.warn("partnership_partner_events insert warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("partnership_partner_events insert error:", err);
    return false;
  }
}

export async function fetchPartnerLifecycleEvents(
  activeSlug: string
): Promise<Array<Record<string, any>>> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const { data, error } = await sharedSupabaseClient
    .from("partnership_partner_events")
    .select("*")
    .eq("tenant_slug", cleanSlug)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.warn("fetchPartnerLifecycleEvents fallback:", error.message);
    return [];
  }
  return (data || []) as Array<Record<string, any>>;
}

export async function increaseCapital(
  activeSlug: string,
  params: {
    fiscalYear: number;
    amount: number;
    source: "cash" | "in_kind" | "reserves";
    fairValue: number;
    bookEquity: number;
    managementBonusOverride?: number | null;
    entryDate: string;
    partnerName?: string;
    notes?: string;
    actorName: string;
  }
): Promise<{
  entries: CapitalJournalLine[];
  goodwill: GoodwillCalculationResult;
  eventRecorded: boolean;
}> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  if (!Number.isFinite(Number(params.amount))) {
    throw new Error("قيمة زيادة رأس المال غير صالحة");
  }
  const amountScaled = parseStrictDecimalToScaledInt(
    params.amount,
    MONEY_SCALE,
    "مبلغ زيادة رأس المال"
  );
  if (amountScaled <= 0n) {
    throw new Error("يجب إدخال مبلغ زيادة رأس مال أكبر من الصفر");
  }
  const amount = scaledIntToNumber(amountScaled, MONEY_SCALE);

  const debitAccount =
    params.source === "cash"
      ? "النقدية / الصندوق"
      : params.source === "in_kind"
        ? "الأصول العينية"
        : "الاحتياطيات / الأرباح المحتجزة";

  const entries: CapitalJournalLine[] = [
    { account: debitAccount, debit: amount, credit: 0 },
    { account: "رأس المال", debit: 0, credit: amount },
  ];

  const goodwill = calculateGoodwill({
    fairValue: params.fairValue,
    bookEquity: params.bookEquity,
    managementBonusOverride: params.managementBonusOverride,
  });

  const { data: insertedCap, error: capError } = await sharedSupabaseClient
    .from("partnership_capital_entries")
    .insert({
      tenant_slug: cleanSlug,
      fiscal_year: params.fiscalYear,
      partner_name: params.partnerName || "الشراكة — زيادة رأس مال",
      entry_type: "capital_increase",
      shares: 0,
      share_value: DEFAULT_SHARE_VALUES[params.fiscalYear] || 4_000_000,
      amount,
      entry_date: params.entryDate,
      description: `زيادة رأس مال (${params.source === "cash" ? "نقدي" : params.source === "in_kind" ? "عيني" : "احتياطيات"})`,
      notes: params.notes || null,
    })
    .select("id")
    .single();

  if (capError || !insertedCap?.id) {
    throw new Error(
      formatPartnershipError(
        "تعذر تسجيل قيد زيادة رأس المال — لم يتم اعتماد العملية",
        capError || new Error("لم يتم إرجاع معرف القيد")
      )
    );
  }
  const insertedCapId = String(insertedCap.id);

  // Update balance sheet capital smoothly if exists
  const { data: bsRow } = await sharedSupabaseClient
    .from("partnership_financial_statements")
    .select("data")
    .eq("tenant_slug", cleanSlug)
    .eq("fiscal_year", params.fiscalYear)
    .eq("statement_type", "balance_sheet")
    .maybeSingle();

  const prevBs = (bsRow?.data as Record<string, any>) || {};
  const baseCfg = YEAR_POSITION_CONFIGS[params.fiscalYear as PositionManagedYear]?.defaultBalance;
  const nextCapital = r2Money(Number(prevBs.capital ?? baseCfg?.capital ?? 0) + amount);
  const nextCash =
    params.source === "cash"
      ? r2Money(Number(prevBs.cash ?? baseCfg?.cash ?? 0) + amount)
      : Number(prevBs.cash ?? baseCfg?.cash ?? 0);
  const nextDecor =
    params.source === "in_kind"
      ? r2Money(Number(prevBs.decor ?? baseCfg?.decor ?? 0) + amount)
      : Number(prevBs.decor ?? baseCfg?.decor ?? 0);
  const nextRetained =
    params.source === "reserves"
      ? r2Money(Number(prevBs.retainedEarnings ?? baseCfg?.retainedEarnings ?? 0) - amount)
      : Number(prevBs.retainedEarnings ?? baseCfg?.retainedEarnings ?? 0);

  const nextAssets = r2Money(
    nextCash +
      Number(prevBs.receivables ?? baseCfg?.receivables ?? 0) +
      Number(prevBs.inventory ?? baseCfg?.inventory ?? 0) +
      nextDecor
  );
  const nextLiabEq = r2Money(
    Number(prevBs.payables ?? baseCfg?.payables ?? 0) +
      Number(prevBs.badrDebt ?? baseCfg?.badrDebt ?? 0) +
      nextCapital +
      nextRetained
  );

  try {
    await upsertPartnershipFinancialStatement(
      cleanSlug,
      {
        fiscal_year: params.fiscalYear,
        statement_type: "balance_sheet",
        data: {
          ...prevBs,
          cash: nextCash,
          receivables: Number(prevBs.receivables ?? baseCfg?.receivables ?? 0),
          inventory: Number(prevBs.inventory ?? baseCfg?.inventory ?? 0),
          decor: nextDecor,
          payables: Number(prevBs.payables ?? baseCfg?.payables ?? 0),
          badrDebt: Number(prevBs.badrDebt ?? baseCfg?.badrDebt ?? 0),
          capital: nextCapital,
          retainedEarnings: nextRetained,
          goodwill: goodwill.goodwill,
          managementBonus: goodwill.managementBonus,
        },
        total_debit: nextAssets,
        total_credit: nextLiabEq,
        is_balanced: Math.abs(nextAssets - nextLiabEq) <= 0.05,
      },
      params.actorName
    );
  } catch (bsErr) {
    // Roll back capital entry to keep ledger consistent
    const { error: rbErr } = await sharedSupabaseClient
      .from("partnership_capital_entries")
      .delete()
      .eq("tenant_slug", cleanSlug)
      .eq("id", insertedCapId);
    if (rbErr) {
      console.error("Rollback failed for capital entry", insertedCapId, rbErr.message);
      throw new Error(
        `فشل تحديث الميزانية وتعذر التراجع التلقائي عن قيد رأس المال (${insertedCapId}): ${
          (bsErr as Error)?.message || String(bsErr)
        }`
      );
    }
    throw bsErr;
  }

  const eventRecorded = await recordPartnerLifecycleEvent(cleanSlug, {
    event_type: "CAPITAL_INCREASE",
    partner_name: params.partnerName || "الشراكة",
    event_date: params.entryDate,
    details: {
      fiscalYear: params.fiscalYear,
      amount,
      source: params.source,
      goodwill,
      entries,
      notes: params.notes || "",
    },
    created_by: params.actorName,
  });

  await logPartnershipAudit(cleanSlug, {
    fiscal_year: params.fiscalYear,
    action: "CAPITAL_INCREASE",
    actor: params.actorName,
    details: { amount, source: params.source, goodwill: goodwill.goodwill },
  });

  return { entries, goodwill, eventRecorded };
}

export async function approveGoodwillRevaluation(
  activeSlug: string,
  params: {
    fiscalYear: number;
    fairValue: number;
    bookEquity: number;
    newPartnerPaid?: number;
    newPartnerBookShare?: number;
    managementBonusOverride?: number | null;
    managerPartnerName: string;
    entryDate: string;
    actorName: string;
  }
): Promise<{ result: GoodwillCalculationResult; eventRecorded: boolean }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const result = calculateGoodwill({
    fairValue: params.fairValue,
    bookEquity: params.bookEquity,
    newPartnerPaid: params.newPartnerPaid,
    newPartnerBookShare: params.newPartnerBookShare,
    managementBonusOverride: params.managementBonusOverride,
  });

  if (result.managementBonus > 0) {
    await insertPartnerCurrentAccountEntry(cleanSlug, {
      fiscal_year: params.fiscalYear,
      partner_name: params.managerPartnerName,
      account_name: `جاري ${params.managerPartnerName}`,
      entry_date: params.entryDate,
      entry_type: "PROFIT",
      description: `مكافأة إدارة 40% من الشهرة (${r2Money(result.goodwill).toLocaleString("en-US")})`,
      counter_account: "أرباح محتجزة",
      debit: 0,
      credit: result.managementBonus,
      created_by: params.actorName,
    });
  }

  const eventRecorded = await recordPartnerLifecycleEvent(cleanSlug, {
    event_type: "CAPITAL_INCREASE",
    partner_name: params.managerPartnerName,
    event_date: params.entryDate,
    details: {
      kind: "GOODWILL_APPROVAL",
      fiscalYear: params.fiscalYear,
      ...result,
    },
    created_by: params.actorName,
  });

  return { result, eventRecorded };
}

export async function addPartner(
  activeSlug: string,
  params: {
    fiscalYear: number;
    name: string;
    shares: number;
    agreedAmount: number;
    paidAmount: number;
    remainingAmount: number;
    entryDate: string;
    phone?: string;
    email?: string;
    notes?: string;
    actorName: string;
  }
): Promise<{ eventRecorded: boolean }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const cleanName = params.name.trim();
  if (!cleanName) throw new Error("اسم الشريك مطلوب");

  const sharesScaled = parseStrictDecimalToScaledInt(
    params.shares,
    SHARE_SCALE,
    "عدد الأسهم"
  );
  if (sharesScaled <= 0n) {
    throw new Error("أدخل عدد أسهم أكبر من الصفر");
  }
  const agreedScaled = parseStrictDecimalToScaledInt(
    params.agreedAmount,
    MONEY_SCALE,
    "قيمة الحصة المتفق عليها"
  );
  if (agreedScaled <= 0n) {
    throw new Error("أدخل قيمة حصة متفق عليها أكبر من الصفر");
  }
  const paidScaled = parseStrictDecimalToScaledInt(
    params.paidAmount,
    MONEY_SCALE,
    "المبلغ المدفوع"
  );
  if (paidScaled < 0n) {
    throw new Error("المبلغ المدفوع لا يمكن أن يكون سالباً");
  }
  if (paidScaled > agreedScaled) {
    throw new Error("المبلغ المدفوع لا يمكن أن يتجاوز قيمة الحصة المتفق عليها");
  }

  const shares = scaledIntToNumber(sharesScaled, SHARE_SCALE);
  const agreed = scaledIntToNumber(agreedScaled, MONEY_SCALE);
  const paid = scaledIntToNumber(paidScaled, MONEY_SCALE);
  const remaining = scaledIntToNumber(agreedScaled - paidScaled, MONEY_SCALE);

  const { data: insertedPartner, error: pErr } = await sharedSupabaseClient
    .from("partnership_partners")
    .insert({
      tenant_slug: cleanSlug,
      name: cleanName,
      shares,
      join_year: params.fiscalYear,
      is_active: true,
      phone: params.phone?.trim() || null,
      email: params.email?.trim() || null,
      notes: params.notes?.trim() || null,
    })
    .select("id")
    .single();

  if (pErr || !insertedPartner?.id) {
    throw new Error(
      formatPartnershipError(
        "تعذر إضافة الشريك في جدول الشركاء",
        pErr || new Error("لم يتم إرجاع معرف الشريك")
      )
    );
  }
  const partnerId = String(insertedPartner.id);

  const { data: insertedCap, error: cErr } = await sharedSupabaseClient
    .from("partnership_capital_entries")
    .insert({
      tenant_slug: cleanSlug,
      fiscal_year: params.fiscalYear,
      partner_name: cleanName,
      entry_type: "new_partner",
      shares,
      share_value: r2Money(agreed / shares),
      amount: agreed,
      entry_date: params.entryDate,
      description: `دخول شريك جديد (${cleanName}) — مدفوع ${paid} / متبقي ${remaining}`,
      notes: params.notes?.trim() || null,
    })
    .select("id")
    .single();

  if (cErr || !insertedCap?.id) {
    // Roll back partner insert so no orphan partner record remains
    const { error: rbPartnerErr } = await sharedSupabaseClient
      .from("partnership_partners")
      .delete()
      .eq("tenant_slug", cleanSlug)
      .eq("id", partnerId);
    if (rbPartnerErr) {
      console.error("Rollback failed for partner", partnerId, rbPartnerErr.message);
      throw new Error(
        `فشل تسجيل قيد رأس المال وتعذر التراجع عن الشريك (${cleanName}): ${
          cErr?.message || "خطأ غير معروف"
        }`
      );
    }
    throw new Error(
      formatPartnershipError(
        "تعذر تسجيل قيد رأس المال للشريك الجديد — تم التراجع عن إضافة الشريك",
        cErr || new Error("لم يتم إرجاع معرف قيد رأس المال")
      )
    );
  }
  const capId = String(insertedCap.id);

  if (paid > 0) {
    try {
      await insertPartnerCurrentAccountEntry(cleanSlug, {
        fiscal_year: params.fiscalYear,
        partner_name: cleanName,
        account_name: `جاري ${cleanName}`,
        entry_date: params.entryDate,
        entry_type: "CAPITAL",
        description: `سداد حصة دخول الشريك الجديد ${cleanName}`,
        counter_account: "النقدية / الصندوق",
        debit: 0,
        credit: paid,
        created_by: params.actorName,
      });
    } catch (caErr) {
      // Roll back both capital entry and partner row
      await sharedSupabaseClient
        .from("partnership_capital_entries")
        .delete()
        .eq("tenant_slug", cleanSlug)
        .eq("id", capId);
      await sharedSupabaseClient
        .from("partnership_partners")
        .delete()
        .eq("tenant_slug", cleanSlug)
        .eq("id", partnerId);
      throw new Error(
        `تعذر تسجيل قيد جاري الشريك وتم التراجع عن إضافة الشريك (${cleanName}): ${
          (caErr as Error)?.message || String(caErr)
        }`
      );
    }
  }

  const eventRecorded = await recordPartnerLifecycleEvent(cleanSlug, {
    event_type: "ADD",
    partner_name: cleanName,
    event_date: params.entryDate,
    details: {
      fiscalYear: params.fiscalYear,
      shares,
      agreedAmount: agreed,
      paidAmount: paid,
      remainingAmount: remaining,
      notes: params.notes || "",
    },
    created_by: params.actorName,
  });

  await logPartnershipAudit(cleanSlug, {
    fiscal_year: params.fiscalYear,
    table_name: "partnership_partners",
    record_id: partnerId,
    action: "ADD_PARTNER",
    actor: params.actorName,
    details: { partnerName: cleanName, shares, agreedAmount: agreed, paidAmount: paid },
  });

  return { eventRecorded };
}

export async function separatePartner(
  activeSlug: string,
  params: {
    fiscalYear: number;
    partnerName: string;
    eventDate: string;
    reason: string;
    settlementAmount: number;
    actorName: string;
  }
): Promise<{ eventRecorded: boolean }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const cleanName = params.partnerName.trim();
  const settlement = r2Money(Math.abs(params.settlementAmount));

  const { error: uErr } = await sharedSupabaseClient
    .from("partnership_partners")
    .update({ is_active: false, notes: `انفصال بتاريخ ${params.eventDate}: ${params.reason}` })
    .eq("tenant_slug", cleanSlug)
    .eq("name", cleanName);

  if (uErr) {
    throw new Error(formatPartnershipError("تعذر تحديث حالة الشريك عند الانفصال", uErr));
  }

  if (settlement > 0) {
    // Uses 'TRANSFER' (allowed by DB CHECK constraint instead of 'EXIT')
    await insertPartnerCurrentAccountEntry(cleanSlug, {
      fiscal_year: params.fiscalYear,
      partner_name: cleanName,
      account_name: `جاري ${cleanName}`,
      entry_date: params.eventDate,
      entry_type: "TRANSFER",
      description: `EXIT — تسوية انفصال الشريك ${cleanName}: ${params.reason}`,
      counter_account: "النقدية / الصندوق",
      debit: settlement,
      credit: 0,
      created_by: params.actorName,
    });
  }

  const eventRecorded = await recordPartnerLifecycleEvent(cleanSlug, {
    event_type: "SEPARATION",
    partner_name: cleanName,
    event_date: params.eventDate,
    details: {
      fiscalYear: params.fiscalYear,
      reason: params.reason,
      settlementAmount: settlement,
      entryCode: "EXIT",
      journal: [
        { account: `جاري ${cleanName}`, debit: settlement, credit: 0 },
        { account: "النقدية / الصندوق", debit: 0, credit: settlement },
      ],
    },
    created_by: params.actorName,
  });

  await logPartnershipAudit(cleanSlug, {
    fiscal_year: params.fiscalYear,
    action: "SEPARATE_PARTNER",
    actor: params.actorName,
    details: { partnerName: cleanName, settlement, reason: params.reason },
  });

  return { eventRecorded };
}

export async function deathOfPartner(
  activeSlug: string,
  params: {
    fiscalYear: number;
    partnerName: string;
    eventDate: string;
    shareValueAmount: number;
    heirs: Array<{ name: string; percent: number }>;
    actorName: string;
  }
): Promise<{ eventRecorded: boolean; totalPercent: number }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const cleanName = params.partnerName.trim();
  if (!cleanName) throw new Error("اسم الشريك المتوفى مطلوب");
  if (!Array.isArray(params.heirs) || params.heirs.length === 0) {
    throw new Error("يجب إدخال وريث واحد على الأقل");
  }

  const shareValueScaled = parseStrictDecimalToScaledInt(
    Math.abs(params.shareValueAmount),
    MONEY_SCALE,
    "قيمة حصة الشريك المتوفى"
  );
  const shareValueAmount = scaledIntToNumber(shareValueScaled, MONEY_SCALE);

  const normalizedHeirs = params.heirs.map((h) => {
    const heirName = String(h.name || "").trim();
    if (!heirName) {
      throw new Error("اسم كل وريث مطلوب");
    }
    const pctScaled = parseStrictDecimalToScaledInt(
      h.percent,
      SHARE_SCALE,
      `نسبة الوريث (${heirName})`
    );
    if (pctScaled <= 0n) {
      throw new Error(`نسبة الوريث (${heirName}) يجب أن تكون أكبر من الصفر`);
    }
    return { name: heirName, percentScaled: pctScaled, percent: scaledIntToNumber(pctScaled, SHARE_SCALE) };
  });

  const totalPercentScaled = normalizedHeirs.reduce((s, h) => s + h.percentScaled, 0n);
  const expectedHundredScaled = 100n * (10n ** BigInt(SHARE_SCALE));
  const totalPercent = scaledIntToNumber(totalPercentScaled, SHARE_SCALE);
  // Allow 0.01% (100n at SHARE_SCALE=4) tolerance only for human entry like 33.33+33.33+33.34
  const diffHundred = totalPercentScaled - expectedHundredScaled;
  if ((diffHundred < 0n ? -diffHundred : diffHundred) > 100n) {
    throw new Error(`مجموع نسب الورثة يجب أن يساوي 100% (الحالي: ${totalPercent}%)`);
  }

  const { data: updatedPartner, error: uErr } = await sharedSupabaseClient
    .from("partnership_partners")
    .update({ is_active: false, notes: `وفاة بتاريخ ${params.eventDate} — توزيع على ${normalizedHeirs.length} ورثة` })
    .eq("tenant_slug", cleanSlug)
    .eq("name", cleanName)
    .select("id");

  if (uErr) {
    throw new Error(formatPartnershipError("تعذر تحديث حالة الشريك المتوفى", uErr));
  }
  if (!updatedPartner || updatedPartner.length === 0) {
    throw new Error(`لم يتم العثور على الشريك (${cleanName}) لتسجيل الوفاة`);
  }

  if (shareValueScaled > 0n) {
    await insertPartnerCurrentAccountEntry(cleanSlug, {
      fiscal_year: params.fiscalYear,
      partner_name: cleanName,
      account_name: `جاري ${cleanName}`,
      entry_date: params.eventDate,
      entry_type: "TRANSFER",
      description: `EXIT — قفل حصة الشريك المتوفى ${cleanName} وتوزيعها على الورثة`,
      counter_account: "حسابات الورثة",
      debit: shareValueAmount,
      credit: 0,
      created_by: params.actorName,
    });

    const allocatedHeirAmounts = allocateProportionalScaledInt(
      shareValueScaled,
      normalizedHeirs.map((h) => h.percentScaled)
    );

    for (let i = 0; i < normalizedHeirs.length; i++) {
      const heir = normalizedHeirs[i];
      const heirAmountScaled = allocatedHeirAmounts[i];
      if (heirAmountScaled > 0n) {
        const heirAmount = scaledIntToNumber(heirAmountScaled, MONEY_SCALE);
        await insertPartnerCurrentAccountEntry(cleanSlug, {
          fiscal_year: params.fiscalYear,
          partner_name: heir.name,
          account_name: `جاري الوريث — ${heir.name}`,
          entry_date: params.eventDate,
          entry_type: "TRANSFER",
          description: `نصيب الوريث ${heir.name} (${heir.percent}%) من حصة ${cleanName}`,
          counter_account: `رأس مال ${cleanName}`,
          debit: 0,
          credit: heirAmount,
          created_by: params.actorName,
        });
      }
    }
  }

  const eventRecorded = await recordPartnerLifecycleEvent(cleanSlug, {
    event_type: "DEATH",
    partner_name: cleanName,
    event_date: params.eventDate,
    details: {
      fiscalYear: params.fiscalYear,
      shareValueAmount,
      heirs: normalizedHeirs.map((h) => ({ name: h.name, percent: h.percent })),
      entryCode: "EXIT",
    },
    created_by: params.actorName,
  });

  await logPartnershipAudit(cleanSlug, {
    fiscal_year: params.fiscalYear,
    table_name: "partnership_partners",
    record_id: String(updatedPartner[0]?.id || cleanName),
    action: "DEATH_OF_PARTNER",
    actor: params.actorName,
    details: { partnerName: cleanName, shareValueAmount, heirsCount: normalizedHeirs.length },
  });

  return { eventRecorded, totalPercent };
}

export async function sellPartnerShares(
  activeSlug: string,
  params: {
    fiscalYear: number;
    sellerName: string;
    buyerName: string;
    sharesSold: number;
    salePrice: number;
    bookValue: number;
    eventDate: string;
    actorName: string;
  }
): Promise<{ diff: number; eventRecorded: boolean }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const sharesSold = Number(params.sharesSold || 0);
  const salePrice = r2Money(params.salePrice);
  const bookValue = r2Money(params.bookValue);
  const diff = r2Money(salePrice - bookValue);

  if (sharesSold <= 0 || salePrice <= 0) {
    throw new Error("أدخل عدد الأسهم وسعر البيع بشكل صحيح");
  }
  if (params.sellerName.trim() === params.buyerName.trim()) {
    throw new Error("يجب أن يكون المشتري مختلفاً عن البائع");
  }

  // Update shares on partnership_partners
  const { data: sellerRow } = await sharedSupabaseClient
    .from("partnership_partners")
    .select("shares")
    .eq("tenant_slug", cleanSlug)
    .eq("name", params.sellerName.trim())
    .maybeSingle();

  const { data: buyerRow } = await sharedSupabaseClient
    .from("partnership_partners")
    .select("shares")
    .eq("tenant_slug", cleanSlug)
    .eq("name", params.buyerName.trim())
    .maybeSingle();

  if (sellerRow) {
    const nextSellerShares = Math.max(0, r2Money(Number(sellerRow.shares || 0) - sharesSold));
    await sharedSupabaseClient
      .from("partnership_partners")
      .update({ shares: nextSellerShares })
      .eq("tenant_slug", cleanSlug)
      .eq("name", params.sellerName.trim());
  }
  if (buyerRow) {
    const nextBuyerShares = r2Money(Number(buyerRow.shares || 0) + sharesSold);
    await sharedSupabaseClient
      .from("partnership_partners")
      .update({ shares: nextBuyerShares })
      .eq("tenant_slug", cleanSlug)
      .eq("name", params.buyerName.trim());
  }

  // Double-entry TRANSFER in partner_current_account_entries
  await insertPartnerCurrentAccountEntry(cleanSlug, {
    fiscal_year: params.fiscalYear,
    partner_name: params.sellerName.trim(),
    account_name: `جاري ${params.sellerName.trim()}`,
    entry_date: params.eventDate,
    entry_type: "TRANSFER",
    description: `TRANSFER — بيع ${sharesSold} سهم إلى ${params.buyerName.trim()}`,
    counter_account: `جاري ${params.buyerName.trim()}`,
    debit: salePrice,
    credit: 0,
    created_by: params.actorName,
  });

  await insertPartnerCurrentAccountEntry(cleanSlug, {
    fiscal_year: params.fiscalYear,
    partner_name: params.buyerName.trim(),
    account_name: `جاري ${params.buyerName.trim()}`,
    entry_date: params.eventDate,
    entry_type: "TRANSFER",
    description: `TRANSFER — شراء ${sharesSold} سهم من ${params.sellerName.trim()}`,
    counter_account: `جاري ${params.sellerName.trim()}`,
    debit: 0,
    credit: salePrice,
    created_by: params.actorName,
  });

  const eventRecorded = await recordPartnerLifecycleEvent(cleanSlug, {
    event_type: "SALE",
    partner_name: params.sellerName.trim(),
    event_date: params.eventDate,
    details: {
      fiscalYear: params.fiscalYear,
      sellerName: params.sellerName.trim(),
      buyerName: params.buyerName.trim(),
      sharesSold,
      salePrice,
      bookValue,
      diff,
      entryCode: "TRANSFER",
    },
    created_by: params.actorName,
  });

  await logPartnershipAudit(cleanSlug, {
    fiscal_year: params.fiscalYear,
    action: "SELL_PARTNER_SHARES",
    actor: params.actorName,
    details: { seller: params.sellerName, buyer: params.buyerName, sharesSold, salePrice, diff },
  });

  return { diff, eventRecorded };
}

export interface PerformanceReportMetrics {
  netSales: number;
  cogs: number;
  grossProfit: number;
  netProfit: number;
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  currentAssets: number;
  currentLiabilities: number;
  inventory: number;
  receivables: number;
  netMarginPercent: number;
  roePercent: number;
  roaPercent: number;
  currentRatio: number;
  debtToEquity: number;
  inventoryTurnover: number;
  receivablesTurnover: number;
}

export interface GeneratedPerformanceReport {
  fiscalYear: number;
  period: string;
  reportType: string;
  metrics: PerformanceReportMetrics;
  aiSummary: string;
  aiAvailable: boolean;
  generatedAt: string;
}

export async function generatePerformanceReport(
  activeSlug: string,
  params: {
    fiscalYear: number;
    period: string;
    reportType: string;
    companyName: string;
  }
): Promise<GeneratedPerformanceReport> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const year = params.fiscalYear as PositionManagedYear;
  const statements = await fetchPositionStatementsByYear(cleanSlug, year);
  const cfg = YEAR_POSITION_CONFIGS[year];
  const fallbackIncome: PositionYearIncomeDefaults = cfg?.defaultIncome ?? {
    sales: 0,
    salesReturns: 0,
    openingInventory: 0,
    purchases: 0,
    purchaseReturns: 0,
    closingInventory: 0,
    opex: 0,
    badrSalary: 0,
    mgmtFeeOverride: null,
  };
  const fallbackBalance: PositionYearBalanceDefaults = cfg?.defaultBalance ?? {
    cash: 0,
    receivables: 0,
    inventory: 0,
    decor: 0,
    payables: 0,
    badrDebt: 0,
    capital: 0,
    retainedEarnings: 0,
  };

  const inc: any = statements.income || fallbackIncome;
  const bal: any = statements.balanceSheet || fallbackBalance;

  const sales = Number(inc.sales ?? fallbackIncome.sales);
  const salesReturns = Number(inc.salesReturns ?? fallbackIncome.salesReturns);
  const openInv = Number(inc.openingInventory ?? fallbackIncome.openingInventory);
  const purchases = Number(inc.purchases ?? fallbackIncome.purchases);
  const purchRet = Number(inc.purchaseReturns ?? fallbackIncome.purchaseReturns);
  const closeInv = Number(inc.closingInventory ?? fallbackIncome.closingInventory);
  const opex = Number(inc.opex ?? fallbackIncome.opex);
  const badrSalary = Number(inc.badrSalary ?? fallbackIncome.badrSalary);

  const netSales = r2Money(sales - salesReturns);
  const cogs = r2Money(openInv + purchases - purchRet - closeInv);
  const grossProfit = r2Money(netSales - cogs);
  const beforeMgmt = r2Money(grossProfit - opex - badrSalary);
  const mgmtFee = r2Money(beforeMgmt > 0 ? beforeMgmt * 0.1 : 0);
  const netProfit = r2Money(
    inc.netProfit !== undefined ? Number(inc.netProfit) : beforeMgmt - mgmtFee
  );

  const cash = Number(bal.cash ?? fallbackBalance.cash);
  const receivables = Number(bal.receivables ?? fallbackBalance.receivables);
  const inventory = Number(bal.inventory ?? fallbackBalance.inventory);
  const decor = Number(bal.decor ?? fallbackBalance.decor);
  const payables = Number(bal.payables ?? fallbackBalance.payables);
  const badrDebt = Number(bal.badrDebt ?? fallbackBalance.badrDebt);
  const capital = Number(bal.capital ?? fallbackBalance.capital);
  const retainedEarnings = Number(bal.retainedEarnings ?? fallbackBalance.retainedEarnings);

  const currentAssets = r2Money(cash + receivables + inventory);
  const totalAssets = r2Money(currentAssets + decor);
  const currentLiabilities = r2Money(payables + badrDebt);
  const totalLiabilities = currentLiabilities;
  const totalEquity = r2Money(capital + retainedEarnings);

  const metrics: PerformanceReportMetrics = {
    netSales,
    cogs,
    grossProfit,
    netProfit,
    totalAssets,
    totalLiabilities,
    totalEquity,
    currentAssets,
    currentLiabilities,
    inventory,
    receivables,
    netMarginPercent: netSales > 0 ? r2Money((netProfit / netSales) * 100) : 0,
    roePercent: totalEquity > 0 ? r2Money((netProfit / totalEquity) * 100) : 0,
    roaPercent: totalAssets > 0 ? r2Money((netProfit / totalAssets) * 100) : 0,
    currentRatio: currentLiabilities > 0 ? r2Money(currentAssets / currentLiabilities) : 0,
    debtToEquity: totalEquity > 0 ? r2Money(totalLiabilities / totalEquity) : 0,
    inventoryTurnover: inventory > 0 ? r2Money(cogs / inventory) : 0,
    receivablesTurnover: receivables > 0 ? r2Money(netSales / receivables) : 0,
  };

  const prompt = `محلل مالي خبير — أمامك بيانات قائمة الدخل والميزانية والنسب المالية لمنشأة "${params.companyName}" للسنة المالية ${params.fiscalYear} (${params.period} — ${params.reportType}). اكتب تقريراً مؤسسياً احترافياً باللغة العربية يشمل: ملخص تنفيذي، تحليل نقاط القوة والضعف، توصيات عملية، وأهم المخاطر. لا تتجاوز 400 كلمة.`;

  let aiSummary = "";
  let aiAvailable = false;

  try {
    const res = await fetch("/api/gemini/advisor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        context: {
          companyName: params.companyName,
          fiscalYear: params.fiscalYear,
          period: params.period,
          reportType: params.reportType,
          metrics,
        },
        conversationHistory: [],
      }),
    });
    const payload = await res.json().catch(() => ({}));
    if (res.ok && typeof payload?.reply === "string" && payload.reply.trim()) {
      aiSummary = payload.reply.trim();
      aiAvailable = true;
    } else {
      aiSummary =
        payload?.reply ||
        "خدمة التحليل بالذكاء الاصطناعي غير متاحة حالياً (تأكد من ضبط GEMINI_API_KEY على الخادم). تم احتساب جميع النسب المالية برمجياً بدقة.";
    }
  } catch {
    aiSummary =
      "تعذر الاتصال بخدمة التحليل الذكي حالياً (/api/gemini/advisor). تم عرض النسب المالية المحسوبة برمجياً.";
  }

  return {
    fiscalYear: params.fiscalYear,
    period: params.period,
    reportType: params.reportType,
    metrics,
    aiSummary,
    aiAvailable,
    generatedAt: new Date().toISOString(),
  };
}

export async function savePerformanceReportToDB(
  activeSlug: string,
  report: GeneratedPerformanceReport,
  actorName: string
): Promise<{ saved: boolean; error?: string }> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const { error } = await sharedSupabaseClient
    .from("partnership_performance_reports")
    .insert({
      tenant_slug: cleanSlug,
      fiscal_year: report.fiscalYear,
      period: report.period,
      report_type: report.reportType,
      data: report.metrics,
      ai_summary: report.aiSummary,
      created_by: actorName,
    });

  if (error) {
    return { saved: false, error: formatPartnershipError("تعذر حفظ تقرير الأداء", error) };
  }
  return { saved: true };
}

export async function fetchPerformanceReportsFromDB(
  activeSlug: string
): Promise<Array<Record<string, any>>> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();
  const { data, error } = await sharedSupabaseClient
    .from("partnership_performance_reports")
    .select("*")
    .eq("tenant_slug", cleanSlug)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    console.warn("fetchPerformanceReportsFromDB fallback:", error.message);
    return [];
  }
  return (data || []) as Array<Record<string, any>>;
}

// ============================================================
// السياسة المحاسبية لتمديد فترة الإقفال الميلادي (ديسمبر 2026) بأثر رجعي
// المنشأة: bdrzyad-wshrkah-almthdh-40 | تاريخ القرار: 2027-01-01
// ============================================================

export const DECEMBER_2026_CUTOFF_EXTENSION_POLICY = {
  tenantSlug: "bdrzyad-wshrkah-almthdh-40",
  decisionDate: "2027-01-01",
  ownerName: "بدر عايض محمد زياد",
  windowStart: "2027-01-01",
  windowEnd: "2027-01-10",
  targetFiscalYear: 2026,
  effectiveAccountingDate: "2026-12-31",
  fiscalYearNote:
    "قرار المالك (2027-01-01): اعتماد 01-10 يناير 2027 امتداداً لـ 21-31 ديسمبر 2026 — بأثر رجعي — لأغراض الإقفال الميلادي والجرد الفعلي وتصحيح الحسابات.",
  auditAction: "CUTOFF_EXTENSION",
  auditDescription:
    "تمديد فترة الإقفال الميلادي — 01-10 يناير 2027 = 21-31 ديسمبر 2026",
  inventoryCountNote:
    "جرد فعلي بتاريخ العدّ 01-10 يناير 2027 — يُعتمد كجرد ختامي لتاريخ 31-12-2026 (قرار المالك 2027-01-01)",
} as const;

export function resolveCutoffFiscalYear(params: {
  tenantSlug: string;
  transactionDate: string;
  belongsToDecember2026Cutoff?: boolean;
}): { fiscalYear: number; effectiveAccountingDate: string; isCutoffExtended: boolean } {
  const cleanSlug = String(params.tenantSlug || "").trim().toLowerCase();
  const dateStr = String(params.transactionDate || "").slice(0, 10);
  const parsedYear = Number(dateStr.slice(0, 4)) || new Date().getFullYear();

  const inExtendedWindow =
    cleanSlug === DECEMBER_2026_CUTOFF_EXTENSION_POLICY.tenantSlug &&
    dateStr >= DECEMBER_2026_CUTOFF_EXTENSION_POLICY.windowStart &&
    dateStr <= DECEMBER_2026_CUTOFF_EXTENSION_POLICY.windowEnd &&
    Boolean(params.belongsToDecember2026Cutoff);

  if (inExtendedWindow) {
    return {
      fiscalYear: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.targetFiscalYear,
      effectiveAccountingDate:
        DECEMBER_2026_CUTOFF_EXTENSION_POLICY.effectiveAccountingDate,
      isCutoffExtended: true,
    };
  }

  return {
    fiscalYear: parsedYear,
    effectiveAccountingDate: dateStr || `${parsedYear}-12-31`,
    isCutoffExtended: false,
  };
}

export function formatDecemberCutoffInventoryNote(
  existingNote?: string | null
): string {
  const clean = String(existingNote || "").trim();
  const tag = DECEMBER_2026_CUTOFF_EXTENSION_POLICY.inventoryCountNote;
  if (!clean) return tag;
  if (clean.includes("31-12-2026")) return clean;
  return `${clean} | ${tag}`;
}

export async function applyDecember2026CutoffExtensionToSupabase(
  activeSlug: string
): Promise<{
  fiscalYearUpdated: boolean;
  auditLogged: boolean;
}> {
  const cleanSlug = String(activeSlug || "").trim().toLowerCase();

  const existingFy = await sharedSupabaseClient
    .from("partnership_fiscal_years")
    .select("id, status")
    .eq("tenant_slug", cleanSlug)
    .eq("fiscal_year", 2026)
    .maybeSingle();

  let fiscalYearUpdated = false;
  if (existingFy.data?.id) {
    const upd = await sharedSupabaseClient
      .from("partnership_fiscal_years")
      .update({
        status: "open",
        notes: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.fiscalYearNote,
      })
      .eq("tenant_slug", cleanSlug)
      .eq("fiscal_year", 2026);
    fiscalYearUpdated = !upd.error;
  } else {
    const ins = await sharedSupabaseClient
      .from("partnership_fiscal_years")
      .insert({
        tenant_slug: cleanSlug,
        fiscal_year: 2026,
        status: "open",
        share_value: DEFAULT_SHARE_VALUES[2026] || 5_000_000,
        salary_expense: DEFAULT_SALARY_EXPENSES[2026] || 3_600_000,
        rent_expense: DEFAULT_RENT_EXPENSE,
        management_fee_percent: DEFAULT_MANAGEMENT_FEE_PERCENT,
        management_fee_amount: 0,
        opening_retained_earnings: 0,
        net_profit: 0,
        closing_retained_earnings: 0,
        notes: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.fiscalYearNote,
      });
    fiscalYearUpdated = !ins.error;
  }

  let auditLogged = false;
  try {
    const auditRes = await sharedSupabaseClient.from("audit_logs").insert({
      tenant_slug: cleanSlug,
      action: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.auditAction,
      provider: "OWNER_DECISION",
      status: "SUCCESS",
      description: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.auditDescription,
      details: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.fiscalYearNote,
      created_at: "2027-01-01T00:00:00Z",
    });
    auditLogged = !auditRes.error;
  } catch {
    auditLogged = false;
  }

  await logPartnershipAudit(cleanSlug, {
    fiscal_year: 2026,
    action: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.auditAction,
    actor: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.ownerName,
    details: {
      decisionDate: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.decisionDate,
      window: "2027-01-01..2027-01-10",
      description: DECEMBER_2026_CUTOFF_EXTENSION_POLICY.auditDescription,
    },
  });

  return { fiscalYearUpdated, auditLogged };
}



