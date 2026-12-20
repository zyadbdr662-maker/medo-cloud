import { supabase } from "../lib/supabaseClient";
import { journalService } from "./journalService";
import { getUserDefaultBranchId } from "./branchAccountingService";

export type LoyaltyTransactionType = "earn" | "redeem" | "expire" | "adjust";
export type LoyaltySourceDocType = "invoice" | "return" | "manual";

export interface LoyaltySettings {
  tenant_slug: string;
  is_enabled: boolean;
  earn_currency_amount: number;
  earn_points_count: number;
  redeem_value_per_point: number;
  expiry_days: number;
  expense_account_code: string;
  liability_account_code: string;
  revenue_account_code: string;
  updated_at?: string;
}

export interface LoyaltyLedgerRow {
  id: string;
  tenant_slug: string;
  customer_id: string;
  points: number;
  transaction_type: LoyaltyTransactionType;
  source_document_type?: LoyaltySourceDocType | string | null;
  source_document_id?: string | null;
  branch_id?: string | null;
  created_by?: string | null;
  created_at: string;
}

export interface LoyaltyCustomerBalanceRow {
  id: string;
  name: string;
  phone?: string;
  loyalty_points: number;
  branch_id?: string | null;
}

export interface InvoiceLoyaltyProcessResult {
  earnedPoints: number;
  redeemedPoints: number;
  redeemedAmount: number;
  earnedValue: number;
  newBalance: number;
  earnJournalId?: string;
  redeemJournalId?: string;
  errors: string[];
}

const SETTINGS_CACHE_PREFIX = "medo_loyalty_settings_";
const LEDGER_CACHE_PREFIX = "medo_loyalty_ledger_";
const BALANCE_CACHE_PREFIX = "medo_loyalty_cust_bal_";

function normalizeSlug(raw?: string | null): string {
  const clean = String(raw || "").trim().toLowerCase();
  return clean || "medo-tech";
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function isMissingRelationOrColumn(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "42703" ||
    code === "PGRST204" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache") ||
    msg.includes("column")
  );
}

export function getDefaultLoyaltySettings(tenantSlug: string): LoyaltySettings {
  return {
    tenant_slug: normalizeSlug(tenantSlug),
    is_enabled: true,
    earn_currency_amount: 100,
    earn_points_count: 1,
    redeem_value_per_point: 1,
    expiry_days: 365,
    expense_account_code: "5230",
    liability_account_code: "2140",
    revenue_account_code: "4110",
  };
}

function readLocalSettings(activeSlug: string): LoyaltySettings {
  const defaults = getDefaultLoyaltySettings(activeSlug);
  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem(`${SETTINGS_CACHE_PREFIX}${activeSlug}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return {
        ...defaults,
        ...parsed,
        tenant_slug: activeSlug,
        earn_currency_amount: Math.max(1, Number(parsed.earn_currency_amount ?? defaults.earn_currency_amount) || 100),
        earn_points_count: Math.max(0, Math.floor(Number(parsed.earn_points_count ?? defaults.earn_points_count) || 1)),
        redeem_value_per_point: Math.max(0, Number(parsed.redeem_value_per_point ?? defaults.redeem_value_per_point) || 1),
        expiry_days: Math.max(1, Math.floor(Number(parsed.expiry_days ?? defaults.expiry_days) || 365)),
      };
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

function writeLocalSettings(activeSlug: string, settings: LoyaltySettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`${SETTINGS_CACHE_PREFIX}${activeSlug}`, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function readLocalLedger(activeSlug: string): LoyaltyLedgerRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${LEDGER_CACHE_PREFIX}${activeSlug}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalLedger(activeSlug: string, rows: LoyaltyLedgerRow[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`${LEDGER_CACHE_PREFIX}${activeSlug}`, JSON.stringify(rows.slice(0, 500)));
  } catch {
    // ignore storage errors
  }
}

function readLocalBalanceMap(activeSlug: string): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`${BALANCE_CACHE_PREFIX}${activeSlug}`);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeLocalCustomerBalance(activeSlug: string, customerId: string, points: number): void {
  if (typeof window === "undefined" || !customerId) return;
  try {
    const map = readLocalBalanceMap(activeSlug);
    map[customerId] = Math.max(0, Math.floor(points));
    localStorage.setItem(`${BALANCE_CACHE_PREFIX}${activeSlug}`, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function calculateEarnedPoints(amount: number, settings: LoyaltySettings): number {
  if (!settings.is_enabled) return 0;
  const cleanAmount = Math.max(0, Number(amount) || 0);
  const perUnit = Math.max(1, Number(settings.earn_currency_amount) || 100);
  const pts = Math.max(0, Math.floor(Number(settings.earn_points_count) || 0));
  if (cleanAmount <= 0 || pts <= 0) return 0;
  return Math.floor(cleanAmount / perUnit) * pts;
}

export function calculateRedeemValue(points: number, settings: LoyaltySettings): number {
  const cleanPts = Math.max(0, Math.floor(Number(points) || 0));
  const unitVal = Math.max(0, Number(settings.redeem_value_per_point) || 0);
  return round2(cleanPts * unitVal);
}

export async function fetchLoyaltySettings(tenantSlug: string): Promise<LoyaltySettings> {
  const activeSlug = normalizeSlug(tenantSlug);
  const localFallback = readLocalSettings(activeSlug);

  try {
    const { data, error } = await supabase
      .from("loyalty_settings")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .maybeSingle();

    if (!error && data) {
      const merged: LoyaltySettings = {
        tenant_slug: activeSlug,
        is_enabled: Boolean(data.is_enabled ?? true),
        earn_currency_amount: Math.max(1, Number(data.earn_currency_amount ?? 100) || 100),
        earn_points_count: Math.max(0, Math.floor(Number(data.earn_points_count ?? 1) || 1)),
        redeem_value_per_point: Math.max(0, Number(data.redeem_value_per_point ?? 1) || 1),
        expiry_days: Math.max(1, Math.floor(Number(data.expiry_days ?? 365) || 365)),
        expense_account_code: String(data.expense_account_code || "5230"),
        liability_account_code: String(data.liability_account_code || "2140"),
        revenue_account_code: String(data.revenue_account_code || "4110"),
        updated_at: data.updated_at || undefined,
      };
      writeLocalSettings(activeSlug, merged);
      return merged;
    }

    if (error && !isMissingRelationOrColumn(error)) {
      console.warn("[loyaltyPointsService] fetchLoyaltySettings warning:", error.message);
    }
  } catch (err) {
    console.warn("[loyaltyPointsService] fetchLoyaltySettings exception:", err);
  }

  return localFallback;
}

export async function saveLoyaltySettings(
  tenantSlug: string,
  settings: Partial<LoyaltySettings>
): Promise<{ success: boolean; settings: LoyaltySettings; cloudSynced: boolean; error?: string }> {
  const activeSlug = normalizeSlug(tenantSlug);
  const current = readLocalSettings(activeSlug);
  const next: LoyaltySettings = {
    ...current,
    ...settings,
    tenant_slug: activeSlug,
    is_enabled: Boolean(settings.is_enabled ?? current.is_enabled),
    earn_currency_amount: Math.max(1, Number(settings.earn_currency_amount ?? current.earn_currency_amount) || 100),
    earn_points_count: Math.max(0, Math.floor(Number(settings.earn_points_count ?? current.earn_points_count) || 0)),
    redeem_value_per_point: Math.max(0, Number(settings.redeem_value_per_point ?? current.redeem_value_per_point) || 0),
    expiry_days: Math.max(1, Math.floor(Number(settings.expiry_days ?? current.expiry_days) || 365)),
    expense_account_code: String(settings.expense_account_code || current.expense_account_code || "5230").trim(),
    liability_account_code: String(settings.liability_account_code || current.liability_account_code || "2140").trim(),
    revenue_account_code: String(settings.revenue_account_code || current.revenue_account_code || "4110").trim(),
    updated_at: new Date().toISOString(),
  };

  writeLocalSettings(activeSlug, next);

  try {
    const { data: existingRow, error: checkErr } = await supabase
      .from("loyalty_settings")
      .select("id")
      .eq("tenant_slug", activeSlug)
      .maybeSingle();

    if (checkErr && isMissingRelationOrColumn(checkErr)) {
      return { success: true, settings: next, cloudSynced: false };
    }

    if (existingRow?.id) {
      const { error: updErr } = await supabase
        .from("loyalty_settings")
        .update({
          is_enabled: next.is_enabled,
          earn_currency_amount: next.earn_currency_amount,
          earn_points_count: next.earn_points_count,
          redeem_value_per_point: next.redeem_value_per_point,
          expiry_days: next.expiry_days,
          expense_account_code: next.expense_account_code,
          liability_account_code: next.liability_account_code,
          revenue_account_code: next.revenue_account_code,
          updated_at: next.updated_at,
        })
        .eq("tenant_slug", activeSlug);

      if (updErr) {
        return { success: true, settings: next, cloudSynced: false, error: updErr.message };
      }
      return { success: true, settings: next, cloudSynced: true };
    }

    const { error: insErr } = await supabase.from("loyalty_settings").insert([next]);
    if (insErr) {
      return { success: true, settings: next, cloudSynced: false, error: insErr.message };
    }
    return { success: true, settings: next, cloudSynced: true };
  } catch (err: any) {
    return { success: true, settings: next, cloudSynced: false, error: err?.message };
  }
}

export async function fetchCustomerLoyaltyBalances(
  tenantSlug: string,
  branchId?: string | null
): Promise<LoyaltyCustomerBalanceRow[]> {
  const activeSlug = normalizeSlug(tenantSlug);
  const localBalances = readLocalBalanceMap(activeSlug);

  try {
    let q = supabase
      .from("customers")
      .select("id, name, phone, loyalty_points, branch_id")
      .eq("tenant_slug", activeSlug)
      .order("name", { ascending: true });

    if (branchId) {
      q = q.eq("branch_id", branchId);
    }

    let { data, error } = await q;
    if (error && branchId && isMissingRelationOrColumn(error)) {
      const retry = await supabase
        .from("customers")
        .select("id, name, phone, loyalty_points")
        .eq("tenant_slug", activeSlug)
        .order("name", { ascending: true });
      data = retry.data as any;
      error = retry.error;
    }

    if (!error && Array.isArray(data)) {
      return data.map((row: any) => ({
        id: String(row.id),
        name: String(row.name || "عميل"),
        phone: row.phone ? String(row.phone) : undefined,
        loyalty_points:
          typeof row.loyalty_points === "number"
            ? Math.max(0, Math.floor(row.loyalty_points))
            : Math.max(0, Math.floor(localBalances[String(row.id)] ?? 0)),
        branch_id: row.branch_id ? String(row.branch_id) : null,
      }));
    }
  } catch (err) {
    console.warn("[loyaltyPointsService] fetchCustomerLoyaltyBalances warning:", err);
  }

  return [];
}

export async function fetchCustomerSingleBalance(
  tenantSlug: string,
  customerId: string
): Promise<number> {
  const activeSlug = normalizeSlug(tenantSlug);
  if (!customerId || customerId === "WALK_IN") return 0;
  const localBalances = readLocalBalanceMap(activeSlug);

  try {
    const { data, error } = await supabase
      .from("customers")
      .select("loyalty_points")
      .eq("id", customerId)
      .eq("tenant_slug", activeSlug)
      .maybeSingle();

    if (!error && data && typeof data.loyalty_points === "number") {
      const pts = Math.max(0, Math.floor(data.loyalty_points));
      writeLocalCustomerBalance(activeSlug, customerId, pts);
      return pts;
    }
  } catch {
    // ignore
  }

  return Math.max(0, Math.floor(localBalances[customerId] ?? 0));
}

export async function fetchLoyaltyLedger(
  tenantSlug: string,
  customerId?: string | null,
  branchId?: string | null
): Promise<LoyaltyLedgerRow[]> {
  const activeSlug = normalizeSlug(tenantSlug);
  const localRows = readLocalLedger(activeSlug).filter((r) => {
    if (customerId && r.customer_id !== customerId) return false;
    if (branchId && r.branch_id && r.branch_id !== branchId) return false;
    return true;
  });

  try {
    let q = supabase
      .from("loyalty_points_ledger")
      .select("*")
      .eq("tenant_slug", activeSlug)
      .order("created_at", { ascending: false })
      .limit(300);

    if (customerId) {
      q = q.eq("customer_id", customerId);
    }
    if (branchId) {
      q = q.eq("branch_id", branchId);
    }

    const { data, error } = await q;
    if (!error && Array.isArray(data)) {
      const mapped: LoyaltyLedgerRow[] = data.map((r: any) => ({
        id: String(r.id),
        tenant_slug: String(r.tenant_slug || activeSlug),
        customer_id: String(r.customer_id),
        points: Number(r.points) || 0,
        transaction_type: (r.transaction_type || "earn") as LoyaltyTransactionType,
        source_document_type: r.source_document_type || null,
        source_document_id: r.source_document_id || null,
        branch_id: r.branch_id || null,
        created_by: r.created_by || null,
        created_at: String(r.created_at || new Date().toISOString()),
      }));
      if (!customerId && !branchId) {
        writeLocalLedger(activeSlug, mapped);
      }
      return mapped;
    }

    if (error && !isMissingRelationOrColumn(error)) {
      console.warn("[loyaltyPointsService] fetchLoyaltyLedger warning:", error.message);
    }
  } catch (err) {
    console.warn("[loyaltyPointsService] fetchLoyaltyLedger exception:", err);
  }

  return localRows;
}

async function postBalancedLoyaltyJournal(params: {
  tenantSlug: string;
  branchId: string;
  entryNumber: string;
  date: string;
  description: string;
  reference: string;
  currency: string;
  debitAccountCode: string;
  debitAccountName: string;
  creditAccountCode: string;
  creditAccountName: string;
  amount: number;
}): Promise<{ id?: string; error?: string }> {
  const cleanAmount = round2(params.amount);
  if (cleanAmount <= 0) return {};

  const lines = [
    {
      account_code: params.debitAccountCode,
      account_name: params.debitAccountName,
      debit: cleanAmount,
      credit: 0,
      description: params.description,
      branch_id: params.branchId,
    },
    {
      account_code: params.creditAccountCode,
      account_name: params.creditAccountName,
      debit: 0,
      credit: cleanAmount,
      description: params.description,
      branch_id: params.branchId,
    },
  ];

  // التحقق الصارم من توازن القيد (مدين = دائن)
  const totalDebit = round2(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(lines.reduce((s, l) => s + l.credit, 0));
  if (Math.abs(totalDebit - totalCredit) > 0.0001) {
    return { error: "فشل التوازن المحاسبي: مجموع المدين لا يساوي الدائن" };
  }

  const res = await journalService.createJournalEntry(
    {
      tenant_slug: params.tenantSlug,
      branch_id: params.branchId,
      entry_number: params.entryNumber,
      date: params.date,
      description: params.description,
      total_debit: totalDebit,
      total_credit: totalCredit,
      status: "posted",
      reference: params.reference,
      currency: params.currency || "YER_SANAA",
    },
    lines
  );

  if (res.error) {
    return { error: String(res.error?.message || res.error) };
  }

  return { id: res.data?.entry?.id };
}

async function insertLedgerAndUpdateCustomer(params: {
  tenantSlug: string;
  customerId: string;
  pointsDelta: number;
  transactionType: LoyaltyTransactionType;
  sourceDocType: LoyaltySourceDocType;
  sourceDocId: string;
  branchId: string;
  createdBy: string;
}): Promise<{ newBalance: number; error?: string }> {
  const activeSlug = normalizeSlug(params.tenantSlug);
  const currentPts = await fetchCustomerSingleBalance(activeSlug, params.customerId);
  const nextPts = Math.max(0, Math.floor(currentPts + params.pointsDelta));

  const ledgerRow: LoyaltyLedgerRow = {
    id: `loy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    tenant_slug: activeSlug,
    customer_id: params.customerId,
    points: Math.trunc(params.pointsDelta),
    transaction_type: params.transactionType,
    source_document_type: params.sourceDocType,
    source_document_id: params.sourceDocId,
    branch_id: params.branchId || null,
    created_by: params.createdBy || "النظام",
    created_at: new Date().toISOString(),
  };

  // تحديث الكاش المحلي أولاً
  writeLocalCustomerBalance(activeSlug, params.customerId, nextPts);
  const localLedger = readLocalLedger(activeSlug);
  writeLocalLedger(activeSlug, [ledgerRow, ...localLedger]);

  let errorMsg: string | undefined;

  try {
    const { error: ledgerErr } = await supabase.from("loyalty_points_ledger").insert([
      {
        tenant_slug: activeSlug,
        customer_id: params.customerId,
        points: Math.trunc(params.pointsDelta),
        transaction_type: params.transactionType,
        source_document_type: params.sourceDocType,
        source_document_id: params.sourceDocId,
        branch_id: params.branchId || null,
        created_by: params.createdBy || "النظام",
      },
    ]);

    if (ledgerErr && !isMissingRelationOrColumn(ledgerErr)) {
      errorMsg = ledgerErr.message;
    }

    const { error: custErr } = await supabase
      .from("customers")
      .update({ loyalty_points: nextPts })
      .eq("id", params.customerId)
      .eq("tenant_slug", activeSlug);

    if (custErr && !isMissingRelationOrColumn(custErr)) {
      errorMsg = errorMsg ? `${errorMsg} | ${custErr.message}` : custErr.message;
    }
  } catch (err: any) {
    errorMsg = err?.message;
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("medo:loyalty_points_updated", {
        detail: {
          tenantSlug: activeSlug,
          customerId: params.customerId,
          loyaltyPoints: nextPts,
        },
      })
    );
  }

  return { newBalance: nextPts, error: errorMsg };
}

/**
 * معالجة نقاط الولاء والربط المحاسبي عند حفظ فاتورة بيع أو مرتجع مبيعات
 */
export async function processInvoiceLoyaltyPoints(params: {
  tenantSlug: string;
  customerId?: string | null;
  customerName?: string;
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceTotal: number;
  redeemPoints?: number;
  isReturn?: boolean;
  branchId?: string | null;
  createdBy?: string;
  currency?: string;
}): Promise<InvoiceLoyaltyProcessResult> {
  const activeSlug = normalizeSlug(params.tenantSlug);
  const errors: string[] = [];

  if (!params.customerId || params.customerId === "WALK_IN" || params.customerId.length < 10) {
    return {
      earnedPoints: 0,
      redeemedPoints: 0,
      redeemedAmount: 0,
      earnedValue: 0,
      newBalance: 0,
      errors,
    };
  }

  const settings = await fetchLoyaltySettings(activeSlug);
  const branchId = params.branchId || getUserDefaultBranchId(activeSlug);
  const createdBy = params.createdBy || "نظام المبيعات";
  const currency = params.currency || "YER_SANAA";
  const docDate = params.invoiceDate || new Date().toISOString().slice(0, 10);

  let currentBalance = await fetchCustomerSingleBalance(activeSlug, params.customerId);
  let redeemedPoints = 0;
  let redeemedAmount = 0;
  let earnedPoints = 0;
  let earnedValue = 0;
  let redeemJournalId: string | undefined;
  let earnJournalId: string | undefined;

  if (!settings.is_enabled) {
    return {
      earnedPoints: 0,
      redeemedPoints: 0,
      redeemedAmount: 0,
      earnedValue: 0,
      newBalance: currentBalance,
      errors,
    };
  }

  // 1. استبدال النقاط على فاتورة البيع (إن وُجدت نقاط مستبدلة)
  const requestedRedeem = Math.max(0, Math.floor(Number(params.redeemPoints) || 0));
  if (!params.isReturn && requestedRedeem > 0) {
    redeemedPoints = Math.min(requestedRedeem, currentBalance);
    if (redeemedPoints > 0) {
      redeemedAmount = calculateRedeemValue(redeemedPoints, settings);
      const updRes = await insertLedgerAndUpdateCustomer({
        tenantSlug: activeSlug,
        customerId: params.customerId,
        pointsDelta: -redeemedPoints,
        transactionType: "redeem",
        sourceDocType: "invoice",
        sourceDocId: params.invoiceNumber || params.invoiceId,
        branchId,
        createdBy,
      });
      currentBalance = updRes.newBalance;
      if (updRes.error) errors.push(updRes.error);

      if (redeemedAmount > 0) {
        const jRes = await postBalancedLoyaltyJournal({
          tenantSlug: activeSlug,
          branchId,
          entryNumber: `JE-LOY-RED-${params.invoiceNumber}-${Date.now().toString().slice(-4)}`,
          date: docDate,
          description: `استبدال ${redeemedPoints} نقطة ولاء - فاتورة ${params.invoiceNumber}${params.customerName ? ` (${params.customerName})` : ""}`,
          reference: params.invoiceNumber,
          currency,
          debitAccountCode: settings.liability_account_code || "2140",
          debitAccountName: "التزامات نقاط الولاء المستحقة",
          creditAccountCode: settings.revenue_account_code || "4110",
          creditAccountName: "إيراد المبيعات",
          amount: redeemedAmount,
        });
        redeemJournalId = jRes.id;
        if (jRes.error) errors.push(jRes.error);
      }
    }
  }

  // 2. اكتساب النقاط عند البيع (أو عكس الاكتساب عند مرتجع المبيعات)
  if (params.isReturn) {
    const returnPoints = calculateEarnedPoints(params.invoiceTotal, settings);
    if (returnPoints > 0) {
      const deductedOnReturn = Math.min(returnPoints, currentBalance);
      if (deductedOnReturn > 0) {
        const retVal = calculateRedeemValue(deductedOnReturn, settings);
        const updRes = await insertLedgerAndUpdateCustomer({
          tenantSlug: activeSlug,
          customerId: params.customerId,
          pointsDelta: -deductedOnReturn,
          transactionType: "adjust",
          sourceDocType: "return",
          sourceDocId: params.invoiceNumber || params.invoiceId,
          branchId,
          createdBy,
        });
        currentBalance = updRes.newBalance;
        if (updRes.error) errors.push(updRes.error);

        if (retVal > 0) {
          const jRes = await postBalancedLoyaltyJournal({
            tenantSlug: activeSlug,
            branchId,
            entryNumber: `JE-LOY-RET-${params.invoiceNumber}-${Date.now().toString().slice(-4)}`,
            date: docDate,
            description: `عكس نقاط ولاء لمرتجع مبيعات ${params.invoiceNumber} (${deductedOnReturn} نقطة)`,
            reference: params.invoiceNumber,
            currency,
            debitAccountCode: settings.liability_account_code || "2140",
            debitAccountName: "التزامات نقاط الولاء المستحقة",
            creditAccountCode: settings.expense_account_code || "5230",
            creditAccountName: "مصروف نقاط الولاء (FUE)",
            amount: retVal,
          });
          if (jRes.error) errors.push(jRes.error);
        }
      }
    }
  } else {
    const netEligibleAmount = Math.max(0, Number(params.invoiceTotal || 0) - redeemedAmount);
    earnedPoints = calculateEarnedPoints(netEligibleAmount, settings);
    if (earnedPoints > 0) {
      earnedValue = calculateRedeemValue(earnedPoints, settings);
      const updRes = await insertLedgerAndUpdateCustomer({
        tenantSlug: activeSlug,
        customerId: params.customerId,
        pointsDelta: earnedPoints,
        transactionType: "earn",
        sourceDocType: "invoice",
        sourceDocId: params.invoiceNumber || params.invoiceId,
        branchId,
        createdBy,
      });
      currentBalance = updRes.newBalance;
      if (updRes.error) errors.push(updRes.error);

      if (earnedValue > 0) {
        const jRes = await postBalancedLoyaltyJournal({
          tenantSlug: activeSlug,
          branchId,
          entryNumber: `JE-LOY-ERN-${params.invoiceNumber}-${Date.now().toString().slice(-4)}`,
          date: docDate,
          description: `استحقاق ${earnedPoints} نقطة ولاء - فاتورة ${params.invoiceNumber}${params.customerName ? ` (${params.customerName})` : ""}`,
          reference: params.invoiceNumber,
          currency,
          debitAccountCode: settings.expense_account_code || "5230",
          debitAccountName: "مصروف نقاط الولاء (FUE)",
          creditAccountCode: settings.liability_account_code || "2140",
          creditAccountName: "التزامات نقاط الولاء المستحقة",
          amount: earnedValue,
        });
        earnJournalId = jRes.id;
        if (jRes.error) errors.push(jRes.error);
      }
    }
  }

  return {
    earnedPoints,
    redeemedPoints,
    redeemedAmount,
    earnedValue,
    newBalance: currentBalance,
    earnJournalId,
    redeemJournalId,
    errors,
  };
}

/**
 * تسوية أو استبدال أو انتهاء صلاحية يدوي من شاشة عرض النقاط
 */
export async function manualLoyaltyTransaction(params: {
  tenantSlug: string;
  customerId: string;
  customerName?: string;
  points: number;
  transactionType: LoyaltyTransactionType;
  branchId?: string | null;
  createdBy?: string;
  note?: string;
  currency?: string;
}): Promise<{ success: boolean; newBalance: number; error?: string }> {
  const activeSlug = normalizeSlug(params.tenantSlug);
  const absPts = Math.max(0, Math.floor(Math.abs(Number(params.points) || 0)));
  if (absPts <= 0) {
    return { success: false, newBalance: 0, error: "يجب إدخال عدد نقاط أكبر من صفر" };
  }

  const settings = await fetchLoyaltySettings(activeSlug);
  const branchId = params.branchId || getUserDefaultBranchId(activeSlug);
  const createdBy = params.createdBy || "المسؤول المالي";
  const currentPts = await fetchCustomerSingleBalance(activeSlug, params.customerId);

  let signedDelta = absPts;
  if (params.transactionType === "redeem" || params.transactionType === "expire") {
    if (absPts > currentPts) {
      return {
        success: false,
        newBalance: currentPts,
        error: `رصيد العميل الحالي (${currentPts} نقطة) لا يكفي للخصم.`,
      };
    }
    signedDelta = -absPts;
  } else if (params.transactionType === "adjust") {
    signedDelta = Number(params.points) < 0 ? -Math.min(absPts, currentPts) : absPts;
  }

  const refDoc = params.note?.trim() || `LOY-MAN-${Date.now().toString().slice(-6)}`;
  const updRes = await insertLedgerAndUpdateCustomer({
    tenantSlug: activeSlug,
    customerId: params.customerId,
    pointsDelta: signedDelta,
    transactionType: params.transactionType,
    sourceDocType: "manual",
    sourceDocId: refDoc,
    branchId,
    createdBy,
  });

  const valueAmount = calculateRedeemValue(Math.abs(signedDelta), settings);
  const today = new Date().toISOString().slice(0, 10);

  if (valueAmount > 0) {
    if (params.transactionType === "earn" || (params.transactionType === "adjust" && signedDelta > 0)) {
      await postBalancedLoyaltyJournal({
        tenantSlug: activeSlug,
        branchId,
        entryNumber: `JE-LOY-MAN-${Date.now().toString().slice(-6)}`,
        date: today,
        description: `إضافة/تسوية ${Math.abs(signedDelta)} نقطة ولاء للعميل ${params.customerName || ""}`.trim(),
        reference: refDoc,
        currency: params.currency || "YER_SANAA",
        debitAccountCode: settings.expense_account_code || "5230",
        debitAccountName: "مصروف نقاط الولاء (FUE)",
        creditAccountCode: settings.liability_account_code || "2140",
        creditAccountName: "التزامات نقاط الولاء المستحقة",
        amount: valueAmount,
      });
    } else if (params.transactionType === "redeem") {
      await postBalancedLoyaltyJournal({
        tenantSlug: activeSlug,
        branchId,
        entryNumber: `JE-LOY-RED-${Date.now().toString().slice(-6)}`,
        date: today,
        description: `استبدال ${Math.abs(signedDelta)} نقطة ولاء للعميل ${params.customerName || ""}`.trim(),
        reference: refDoc,
        currency: params.currency || "YER_SANAA",
        debitAccountCode: settings.liability_account_code || "2140",
        debitAccountName: "التزامات نقاط الولاء المستحقة",
        creditAccountCode: settings.revenue_account_code || "4110",
        creditAccountName: "إيراد المبيعات",
        amount: valueAmount,
      });
    } else if (params.transactionType === "expire" || (params.transactionType === "adjust" && signedDelta < 0)) {
      await postBalancedLoyaltyJournal({
        tenantSlug: activeSlug,
        branchId,
        entryNumber: `JE-LOY-EXP-${Date.now().toString().slice(-6)}`,
        date: today,
        description: `إلغاء/انتهاء صلاحية ${Math.abs(signedDelta)} نقطة ولاء للعميل ${params.customerName || ""}`.trim(),
        reference: refDoc,
        currency: params.currency || "YER_SANAA",
        debitAccountCode: settings.liability_account_code || "2140",
        debitAccountName: "التزامات نقاط الولاء المستحقة",
        creditAccountCode: settings.expense_account_code || "5230",
        creditAccountName: "مصروف نقاط الولاء (FUE)",
        amount: valueAmount,
      });
    }
  }

  return { success: true, newBalance: updRes.newBalance, error: updRes.error };
}
