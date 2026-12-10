/**
 * 📁 src/services/fiscalClosingService.ts
 * خدمة إغلاق السنة المالية وتوليد قيود الإقفال المزدوجة في Supabase
 * تتبع نمط supabaseARService مع عزل صارم عبر tenant_slug
 */

import { supabase } from "../lib/supabaseClient";
import { Account, CurrencyCode, JournalEntry } from "../types/erp";

export type ClosingEntryType =
  | "REVENUE_CLOSING"
  | "EXPENSE_CLOSING"
  | "NET_PROFIT_TRANSFER"
  | "OPENING_BALANCE";

export interface ClosingJournalLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  memo?: string;
}

export interface FiscalYearClosingRow {
  id: string;
  tenant_slug: string;
  fiscal_year_label: string;
  period_start: string;
  period_end: string;
  is_closed: boolean;
  status: "DRAFT" | "CLOSED" | "REOPENED";
  total_revenue: number;
  total_expenses: number;
  net_profit: number;
  retained_earnings_account_id: string;
  income_summary_account_id: string;
  currency: string;
  notes: string;
  closed_by: string;
  closing_date: string | null;
  reopened_by?: string;
  reopened_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface FiscalClosingEntryRow {
  id: string;
  tenant_slug: string;
  closing_id: string;
  entry_number: string;
  entry_type: ClosingEntryType;
  entry_date: string;
  description: string;
  total_debit: number;
  total_credit: number;
  is_balanced?: boolean;
  is_locked: boolean;
  lines: ClosingJournalLine[];
  currency: string;
  created_by: string;
  created_at?: string;
}

export interface NominalAccountSummary {
  accountId: string;
  code: string;
  name: string;
  amount: number;
}

export interface FiscalPeriodAnalysis {
  periodEntriesCount: number;
  unbalancedCount: number;
  draftCount: number;
  revenueBreakdown: NominalAccountSummary[];
  expenseBreakdown: NominalAccountSummary[];
  totalRevenue: number;
  totalExpenses: number;
  netProfit: number;
}

export interface ExecuteClosingInput {
  tenantSlug: string;
  periodStart: string;
  periodEnd: string;
  currency: CurrencyCode | string;
  accounts: Account[];
  journalEntries: JournalEntry[];
  incomeSummaryAccountId: string;
  retainedEarningsAccountId: string;
  closedBy: string;
  notes?: string;
}

export interface ExecuteClosingResult {
  ok: boolean;
  closingId?: string;
  closingRecord?: FiscalYearClosingRow;
  entries?: FiscalClosingEntryRow[];
  analysis?: FiscalPeriodAnalysis;
  error?: string;
}

function round4(val: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 10000) / 10000;
}

export function deriveFiscalYearLabel(periodStart: string, periodEnd: string): string {
  const y1 = (periodStart || "").slice(0, 4);
  const y2 = (periodEnd || "").slice(0, 4);
  if (y1 && y2 && y1 !== y2) return `${y1}-${y2}`;
  return y1 || y2 || "FY";
}

export function assertBalancedClosingEntry(entry: FiscalClosingEntryRow): boolean {
  const sumDebit = round4(entry.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0));
  const sumCredit = round4(entry.lines.reduce((s, l) => s + (Number(l.credit) || 0), 0));
  return (
    Math.abs(sumDebit - sumCredit) < 0.001 &&
    Math.abs(sumDebit - round4(entry.total_debit)) < 0.001 &&
    Math.abs(sumCredit - round4(entry.total_credit)) < 0.001
  );
}

/**
 * تحليل الفترة المالية وحساب الإيرادات والمصروفات وصافي الربح
 */
export function analyzeFiscalPeriod(params: {
  accounts: Account[];
  journalEntries: JournalEntry[];
  periodStart: string;
  periodEnd: string;
}): FiscalPeriodAnalysis {
  const safeAccounts = Array.isArray(params.accounts) ? params.accounts : [];
  const safeEntries = Array.isArray(params.journalEntries) ? params.journalEntries : [];
  const { periodStart, periodEnd } = params;

  const accountMap = new Map<string, Account>();
  safeAccounts.forEach((acc) => {
    if (acc?.id) accountMap.set(acc.id, acc);
  });

  const periodEntries = safeEntries.filter((entry) => {
    if (!entry || entry.status === "CANCELLED" || !entry.date) return false;
    return entry.date >= periodStart && entry.date <= periodEnd;
  });

  const unbalancedCount = periodEntries.filter(
    (e) => Math.abs((Number(e.totalDebit) || 0) - (Number(e.totalCredit) || 0)) > 0.01
  ).length;

  const draftCount = periodEntries.filter((e) => e.status === "DRAFT").length;

  const revenueMap = new Map<string, NominalAccountSummary>();
  const expenseMap = new Map<string, NominalAccountSummary>();

  periodEntries.forEach((entry) => {
    const lines = Array.isArray(entry.lines) ? entry.lines : [];
    lines.forEach((line) => {
      const acc = accountMap.get(line.accountId);
      if (!acc) return;

      const debit = Number(line.debit) || 0;
      const credit = Number(line.credit) || 0;

      if (acc.category === "REVENUE") {
        const current = revenueMap.get(acc.id) || {
          accountId: acc.id,
          code: acc.code || acc.id,
          name: acc.nameAr || acc.name || acc.code,
          amount: 0,
        };
        current.amount = round4(current.amount + (credit - debit));
        revenueMap.set(acc.id, current);
      } else if (acc.category === "EXPENSE") {
        const current = expenseMap.get(acc.id) || {
          accountId: acc.id,
          code: acc.code || acc.id,
          name: acc.nameAr || acc.name || acc.code,
          amount: 0,
        };
        current.amount = round4(current.amount + (debit - credit));
        expenseMap.set(acc.id, current);
      }
    });
  });

  // مسار احتياطي آمن إذا كانت الأرصدة في شجرة الحسابات بدون قيود مفصلة للفترة
  if (revenueMap.size === 0) {
    safeAccounts
      .filter((a) => a.category === "REVENUE" && !a.isHeader && Math.abs(Number(a.currentBalance) || 0) > 0.001)
      .forEach((a) => {
        revenueMap.set(a.id, {
          accountId: a.id,
          code: a.code || a.id,
          name: a.nameAr || a.name || a.code,
          amount: round4(Number(a.currentBalance) || 0),
        });
      });
  }

  if (expenseMap.size === 0) {
    safeAccounts
      .filter((a) => a.category === "EXPENSE" && !a.isHeader && Math.abs(Number(a.currentBalance) || 0) > 0.001)
      .forEach((a) => {
        expenseMap.set(a.id, {
          accountId: a.id,
          code: a.code || a.id,
          name: a.nameAr || a.name || a.code,
          amount: round4(Number(a.currentBalance) || 0),
        });
      });
  }

  const revenueBreakdown = Array.from(revenueMap.values()).filter((r) => Math.abs(r.amount) > 0.001);
  const expenseBreakdown = Array.from(expenseMap.values()).filter((e) => Math.abs(e.amount) > 0.001);

  const totalRevenue = round4(revenueBreakdown.reduce((s, r) => s + r.amount, 0));
  const totalExpenses = round4(expenseBreakdown.reduce((s, e) => s + e.amount, 0));
  const netProfit = round4(totalRevenue - totalExpenses);

  return {
    periodEntriesCount: periodEntries.length,
    unbalancedCount,
    draftCount,
    revenueBreakdown,
    expenseBreakdown,
    totalRevenue,
    totalExpenses,
    netProfit,
  };
}

/**
 * بناء قيود الإغلاق المزدوجة (إيرادات + مصروفات + ترحيل صافي الربح/الخسارة)
 */
export function buildClosingEntries(params: {
  closingId: string;
  tenantSlug: string;
  fiscalYearLabel: string;
  periodEnd: string;
  currency: string;
  createdBy: string;
  analysis: FiscalPeriodAnalysis;
  incomeSummaryAccount: { id: string; code: string; name: string };
  retainedEarningsAccount: { id: string; code: string; name: string };
}): FiscalClosingEntryRow[] {
  const {
    closingId,
    tenantSlug,
    fiscalYearLabel,
    periodEnd,
    currency,
    createdBy,
    analysis,
    incomeSummaryAccount,
    retainedEarningsAccount,
  } = params;

  const entries: FiscalClosingEntryRow[] = [];

  // 1) قيد إقفال الإيرادات -> ملخص الدخل
  if (analysis.revenueBreakdown.length > 0 && Math.abs(analysis.totalRevenue) > 0.001) {
    const revLines: ClosingJournalLine[] = analysis.revenueBreakdown.map((r) => ({
      accountId: r.accountId,
      accountCode: r.code,
      accountName: r.name,
      debit: r.amount >= 0 ? round4(r.amount) : 0,
      credit: r.amount < 0 ? round4(Math.abs(r.amount)) : 0,
      memo: `إقفال حساب إيراد ${r.name}`,
    }));

    revLines.push({
      accountId: incomeSummaryAccount.id,
      accountCode: incomeSummaryAccount.code,
      accountName: incomeSummaryAccount.name,
      debit: analysis.totalRevenue < 0 ? round4(Math.abs(analysis.totalRevenue)) : 0,
      credit: analysis.totalRevenue >= 0 ? round4(analysis.totalRevenue) : 0,
      memo: "ترحيل إجمالي الإيرادات إلى ملخص الدخل",
    });

    const totalDebit = round4(revLines.reduce((s, l) => s + l.debit, 0));
    const totalCredit = round4(revLines.reduce((s, l) => s + l.credit, 0));

    entries.push({
      id: `${closingId}-REV`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      entry_number: `CLS-REV-${fiscalYearLabel}`,
      entry_type: "REVENUE_CLOSING",
      entry_date: periodEnd,
      description: `قيد إقفال حسابات الإيرادات للسنة المالية ${fiscalYearLabel}`,
      total_debit: totalDebit,
      total_credit: totalCredit,
      is_locked: true,
      lines: revLines,
      currency,
      created_by: createdBy,
    });
  }

  // 2) قيد إقفال المصروفات -> ملخص الدخل
  if (analysis.expenseBreakdown.length > 0 && Math.abs(analysis.totalExpenses) > 0.001) {
    const expLines: ClosingJournalLine[] = [
      {
        accountId: incomeSummaryAccount.id,
        accountCode: incomeSummaryAccount.code,
        accountName: incomeSummaryAccount.name,
        debit: analysis.totalExpenses >= 0 ? round4(analysis.totalExpenses) : 0,
        credit: analysis.totalExpenses < 0 ? round4(Math.abs(analysis.totalExpenses)) : 0,
        memo: "إقفال إجمالي المصروفات في ملخص الدخل",
      },
      ...analysis.expenseBreakdown.map((ex) => ({
        accountId: ex.accountId,
        accountCode: ex.code,
        accountName: ex.name,
        debit: ex.amount < 0 ? round4(Math.abs(ex.amount)) : 0,
        credit: ex.amount >= 0 ? round4(ex.amount) : 0,
        memo: `إقفال حساب مصروف ${ex.name}`,
      })),
    ];

    const totalDebit = round4(expLines.reduce((s, l) => s + l.debit, 0));
    const totalCredit = round4(expLines.reduce((s, l) => s + l.credit, 0));

    entries.push({
      id: `${closingId}-EXP`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      entry_number: `CLS-EXP-${fiscalYearLabel}`,
      entry_type: "EXPENSE_CLOSING",
      entry_date: periodEnd,
      description: `قيد إقفال حسابات المصروفات للسنة المالية ${fiscalYearLabel}`,
      total_debit: totalDebit,
      total_credit: totalCredit,
      is_locked: true,
      lines: expLines,
      currency,
      created_by: createdBy,
    });
  }

  // 3) قيد ترحيل صافي الربح أو الخسارة -> الأرباح المحتجزة
  if (Math.abs(analysis.netProfit) > 0.001) {
    const absNet = round4(Math.abs(analysis.netProfit));
    const isProfit = analysis.netProfit >= 0;

    const netLines: ClosingJournalLine[] = isProfit
      ? [
          {
            accountId: incomeSummaryAccount.id,
            accountCode: incomeSummaryAccount.code,
            accountName: incomeSummaryAccount.name,
            debit: absNet,
            credit: 0,
            memo: "إقفال صافي ربح السنة المالية",
          },
          {
            accountId: retainedEarningsAccount.id,
            accountCode: retainedEarningsAccount.code,
            accountName: retainedEarningsAccount.name,
            debit: 0,
            credit: absNet,
            memo: "ترحيل صافي الربح إلى الأرباح المحتجزة",
          },
        ]
      : [
          {
            accountId: retainedEarningsAccount.id,
            accountCode: retainedEarningsAccount.code,
            accountName: retainedEarningsAccount.name,
            debit: absNet,
            credit: 0,
            memo: "تحميل صافي خسارة السنة المالية للأرباح المحتجزة",
          },
          {
            accountId: incomeSummaryAccount.id,
            accountCode: incomeSummaryAccount.code,
            accountName: incomeSummaryAccount.name,
            debit: 0,
            credit: absNet,
            memo: "إقفال رصيد ملخص الدخل",
          },
        ];

    entries.push({
      id: `${closingId}-NET`,
      tenant_slug: tenantSlug,
      closing_id: closingId,
      entry_number: `CLS-NET-${fiscalYearLabel}`,
      entry_type: "NET_PROFIT_TRANSFER",
      entry_date: periodEnd,
      description: isProfit
        ? `ترحيل صافي ربح السنة المالية ${fiscalYearLabel} إلى الأرباح المحتجزة`
        : `ترحيل صافي خسارة السنة المالية ${fiscalYearLabel} إلى الأرباح المحتجزة`,
      total_debit: absNet,
      total_credit: absNet,
      is_locked: true,
      lines: netLines,
      currency,
      created_by: createdBy,
    });
  }

  // التحقق الصارم من توازن كل قيد قبل إرجاعه
  for (const entry of entries) {
    if (!assertBalancedClosingEntry(entry)) {
      throw new Error(`قيد الإقفال ${entry.entry_number} غير متوازن محاسبياً.`);
    }
  }

  return entries;
}

// =========================================================================
// 🟢 دوال Supabase المعزولة بـ tenant_slug
// =========================================================================

export async function fetchFiscalClosings(tenantSlug: string): Promise<FiscalYearClosingRow[]> {
  try {
    const { data, error } = await supabase
      .from("fiscal_year_closings")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .order("period_end", { ascending: false });

    if (error || !Array.isArray(data)) {
      if (error) console.error("[FiscalClosingService] fetchFiscalClosings error:", error);
      return [];
    }
    return data as FiscalYearClosingRow[];
  } catch (err) {
    console.error("[FiscalClosingService] fetchFiscalClosings failed:", err);
    return [];
  }
}

export async function fetchClosingByPeriod(
  tenantSlug: string,
  periodStart: string,
  periodEnd: string
): Promise<FiscalYearClosingRow | null> {
  try {
    const { data, error } = await supabase
      .from("fiscal_year_closings")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .eq("period_start", periodStart)
      .eq("period_end", periodEnd)
      .maybeSingle();

    if (error || !data) return null;
    return data as FiscalYearClosingRow;
  } catch {
    return null;
  }
}

export async function fetchClosingEntries(
  tenantSlug: string,
  closingId: string
): Promise<FiscalClosingEntryRow[]> {
  try {
    const { data, error } = await supabase
      .from("fiscal_closing_entries")
      .select("*")
      .eq("tenant_slug", tenantSlug)
      .eq("closing_id", closingId)
      .order("created_at", { ascending: true });

    if (error || !Array.isArray(data)) return [];
    return data as FiscalClosingEntryRow[];
  } catch {
    return [];
  }
}

/**
 * تنفيذ إغلاق السنة المالية وحفظ السجل وقيود الإقفال في Supabase
 */
export async function executeFiscalYearClosing(
  input: ExecuteClosingInput
): Promise<ExecuteClosingResult> {
  const {
    tenantSlug,
    periodStart,
    periodEnd,
    currency,
    accounts,
    journalEntries,
    incomeSummaryAccountId,
    retainedEarningsAccountId,
    closedBy,
    notes,
  } = input;

  if (!tenantSlug) {
    return { ok: false, error: "معرف المنشأة (tenant_slug) مفقود." };
  }
  if (!periodStart || !periodEnd || periodStart >= periodEnd) {
    return { ok: false, error: "تواريخ بداية ونهاية السنة المالية غير صالحة." };
  }

  try {
    const existing = await fetchClosingByPeriod(tenantSlug, periodStart, periodEnd);
    if (existing?.is_closed) {
      return {
        ok: false,
        error: `السنة المالية (${periodStart} ← ${periodEnd}) مغلقة بالفعل ولا يمكن تكرار إقفالها.`,
      };
    }

    const analysis = analyzeFiscalPeriod({
      accounts,
      journalEntries,
      periodStart,
      periodEnd,
    });

    if (analysis.unbalancedCount > 0) {
      return {
        ok: false,
        error: `يوجد ${analysis.unbalancedCount} قيد غير متوازن داخل الفترة المالية. يرجى معالجتها أولاً.`,
      };
    }

    const fiscalYearLabel = deriveFiscalYearLabel(periodStart, periodEnd);
    const closingId = existing?.id || `FYC-${tenantSlug}-${fiscalYearLabel}-${Date.now()}`;
    const nowIso = new Date().toISOString();

    const safeAccounts = Array.isArray(accounts) ? accounts : [];
    const summaryAcc = safeAccounts.find((a) => a.id === incomeSummaryAccountId);
    const retainedAcc = safeAccounts.find((a) => a.id === retainedEarningsAccountId);

    const entries = buildClosingEntries({
      closingId,
      tenantSlug,
      fiscalYearLabel,
      periodEnd,
      currency: String(currency || "YER_SANAA"),
      createdBy: closedBy || "المدير العام",
      analysis,
      incomeSummaryAccount: {
        id: incomeSummaryAccountId || "390101",
        code: summaryAcc?.code || "390101",
        name: summaryAcc?.nameAr || "ملخص الدخل",
      },
      retainedEarningsAccount: {
        id: retainedEarningsAccountId || "320101",
        code: retainedAcc?.code || "320101",
        name: retainedAcc?.nameAr || "الأرباح المحتجزة",
      },
    });

    const closingRecord: FiscalYearClosingRow = {
      id: closingId,
      tenant_slug: tenantSlug,
      fiscal_year_label: fiscalYearLabel,
      period_start: periodStart,
      period_end: periodEnd,
      is_closed: true,
      status: "CLOSED",
      total_revenue: analysis.totalRevenue,
      total_expenses: analysis.totalExpenses,
      net_profit: analysis.netProfit,
      retained_earnings_account_id: retainedEarningsAccountId,
      income_summary_account_id: incomeSummaryAccountId,
      currency: String(currency || "YER_SANAA"),
      notes: notes?.trim() || `إغلاق السنة المالية ${fiscalYearLabel}`,
      closed_by: closedBy || "المدير العام",
      closing_date: nowIso,
      updated_at: nowIso,
    };

    const { error: closingError } = await supabase
      .from("fiscal_year_closings")
      .upsert(closingRecord, { onConflict: "tenant_slug,period_start,period_end" });

    if (closingError) {
      return { ok: false, error: closingError.message };
    }

    // في حال إعادة إغلاق فترة معاد فتحها، ننظف القيود القديمة لنفس closing_id أولاً
    if (existing?.id) {
      await supabase
        .from("fiscal_closing_entries")
        .delete()
        .eq("tenant_slug", tenantSlug)
        .eq("closing_id", closingId)
        .neq("entry_type", "OPENING_BALANCE");
    }

    if (entries.length > 0) {
      const { error: entriesError } = await supabase
        .from("fiscal_closing_entries")
        .insert(entries);

      if (entriesError) {
        return { ok: false, error: entriesError.message };
      }
    }

    return {
      ok: true,
      closingId,
      closingRecord,
      entries,
      analysis,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || "حدث خطأ غير متوقع أثناء تنفيذ إغلاق السنة المالية.",
    };
  }
}

/**
 * إعادة فتح سنة مالية مغلقة للمراجعة الإدارية الاستثنائية
 */
export async function reopenFiscalYear(params: {
  tenantSlug: string;
  closingId: string;
  reopenedBy: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const nowIso = new Date().toISOString();
    const { error } = await supabase
      .from("fiscal_year_closings")
      .update({
        is_closed: false,
        status: "REOPENED",
        reopened_by: params.reopenedBy,
        reopened_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", params.closingId)
      .eq("tenant_slug", params.tenantSlug);

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || "فشل إعادة فتح السنة المالية." };
  }
}
