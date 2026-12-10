/**
 * 📁 src/services/fiscalLockService.ts
 * خدمة قفل السنوات المالية السابقة وفرض وضع القراءة فقط (Read-Only)
 * تعتمد على حقل is_closed في جدول fiscal_year_closings و is_locked في fiscal_closing_entries
 * معزولة كلياً بـ tenant_slug بدون تعديل أي جداول أو ملفات حالية
 */

import { supabase } from "../lib/supabaseClient";

export interface ClosedPeriodSummary {
  id: string;
  tenant_slug: string;
  fiscal_year_label: string;
  period_start: string;
  period_end: string;
  is_closed: boolean;
  status: string;
  closing_date?: string | null;
  closed_by?: string;
}

export interface LockValidationResult {
  allowed: boolean;
  isReadOnly: boolean;
  reason?: string;
  closedPeriod?: ClosedPeriodSummary;
}

const memoryClosedCache = new Map<string, ClosedPeriodSummary[]>();

function getCacheKey(tenantSlug: string): string {
  return `medo_closed_fiscal_periods_${tenantSlug}`;
}

function readLocalClosedPeriods(tenantSlug: string): ClosedPeriodSummary[] {
  const inMem = memoryClosedCache.get(tenantSlug);
  if (inMem) return inMem;

  try {
    const raw = localStorage.getItem(getCacheKey(tenantSlug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      memoryClosedCache.set(tenantSlug, parsed);
      return parsed;
    }
  } catch {
    // تجاهل أي خطأ في التخزين المحلي
  }
  return [];
}

function writeLocalClosedPeriods(tenantSlug: string, periods: ClosedPeriodSummary[]): void {
  const safe = Array.isArray(periods) ? periods : [];
  memoryClosedCache.set(tenantSlug, safe);
  try {
    localStorage.setItem(getCacheKey(tenantSlug), JSON.stringify(safe));
  } catch {
    // تجاهل امتلاء التخزين المحلي
  }
}

/**
 * جلب جميع السنوات المالية المغلقة (is_closed = true) لمنشأة محددة وتحديث الكاش
 */
export async function fetchClosedFiscalPeriods(
  tenantSlug: string
): Promise<ClosedPeriodSummary[]> {
  if (!tenantSlug) return [];

  try {
    const { data, error } = await supabase
      .from("fiscal_year_closings")
      .select("id, tenant_slug, fiscal_year_label, period_start, period_end, is_closed, status, closing_date, closed_by")
      .eq("tenant_slug", tenantSlug)
      .eq("is_closed", true)
      .order("period_end", { ascending: false });

    if (error || !Array.isArray(data)) {
      return readLocalClosedPeriods(tenantSlug);
    }

    const normalized = data as ClosedPeriodSummary[];
    writeLocalClosedPeriods(tenantSlug, normalized);
    return normalized;
  } catch {
    return readLocalClosedPeriods(tenantSlug);
  }
}

/**
 * فحص متزامن (فوري) لمعرفة ما إذا كان التاريخ يقع ضمن سنة مالية مغلقة
 */
export function isDateInClosedFiscalYear(
  transactionDate: string,
  closedPeriods: ClosedPeriodSummary[],
  policyClosingDate?: string
): LockValidationResult {
  const dateOnly = String(transactionDate || "").slice(0, 10);
  if (!dateOnly) {
    return { allowed: true, isReadOnly: false };
  }

  const safePeriods = Array.isArray(closedPeriods) ? closedPeriods : [];
  const matched = safePeriods.find(
    (p) =>
      p?.is_closed === true &&
      Boolean(p.period_start) &&
      Boolean(p.period_end) &&
      dateOnly >= p.period_start &&
      dateOnly <= p.period_end
  );

  if (matched) {
    return {
      allowed: false,
      isReadOnly: true,
      closedPeriod: matched,
      reason: `مرفوض: التاريخ (${dateOnly}) يقع ضمن السنة المالية المغلقة "${matched.fiscal_year_label}" (${matched.period_start} ← ${matched.period_end}). السجلات في وضع القراءة فقط.`,
    };
  }

  if (policyClosingDate && dateOnly <= policyClosingDate.slice(0, 10)) {
    return {
      allowed: false,
      isReadOnly: true,
      reason: `مرفوض: التاريخ (${dateOnly}) يسبق أو يساوي تاريخ القفل المحاسبي المعتمد (${policyClosingDate}).`,
    };
  }

  return { allowed: true, isReadOnly: false };
}

/**
 * تحقق غير متزامن شامل من السماح بإنشاء أو تعديل أو حذف أو ترحيل مستند بتاريخ محدد
 */
export async function assertTransactionDateAllowed(params: {
  tenantSlug: string;
  transactionDate: string;
  actionLabel?: string;
  policyClosingDate?: string;
  forceRefresh?: boolean;
}): Promise<LockValidationResult> {
  const {
    tenantSlug,
    transactionDate,
    actionLabel = "تنفيذ العملية",
    policyClosingDate,
    forceRefresh = false,
  } = params;

  const periods =
    forceRefresh || !memoryClosedCache.has(tenantSlug)
      ? await fetchClosedFiscalPeriods(tenantSlug)
      : readLocalClosedPeriods(tenantSlug);

  const result = isDateInClosedFiscalYear(transactionDate, periods, policyClosingDate);
  if (!result.allowed && result.reason) {
    return {
      ...result,
      reason: `تعذر ${actionLabel}: ${result.reason}`,
    };
  }
  return result;
}

/**
 * التحقق من أن قيد الإغلاق مقفل (is_locked = true) ومنع تعديله أو حذفه
 */
export async function assertClosingEntryNotLocked(
  tenantSlug: string,
  entryId: string
): Promise<{ locked: boolean; reason?: string }> {
  if (!tenantSlug || !entryId) return { locked: false };

  try {
    const { data, error } = await supabase
      .from("fiscal_closing_entries")
      .select("id, entry_number, is_locked")
      .eq("tenant_slug", tenantSlug)
      .eq("id", entryId)
      .maybeSingle();

    if (!error && data?.is_locked) {
      return {
        locked: true,
        reason: `القيد (${data.entry_number}) قيد إقفال سنوي مقفل نهائياً ولا يمكن تعديله أو حذفه.`,
      };
    }
    return { locked: false };
  } catch {
    return { locked: false };
  }
}

/**
 * فحص ما إذا كانت الفترة في وضع القراءة فقط (Read-Only) للواجهات
 */
export function isFiscalPeriodReadOnly(
  periodStart: string,
  periodEnd: string,
  closedPeriods: ClosedPeriodSummary[]
): boolean {
  if (!periodStart || !periodEnd || !Array.isArray(closedPeriods)) return false;
  return closedPeriods.some(
    (p) =>
      p?.is_closed === true &&
      p.period_start === periodStart &&
      p.period_end === periodEnd
  );
}

/**
 * اشتقاق صلاحيات الإجراءات في الواجهات بناءً على حالة قفل السنة المالية
 */
export function getFiscalPeriodPermissions(isReadOnly: boolean): {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPost: boolean;
  canApprove: boolean;
  modeLabel: string;
} {
  if (isReadOnly) {
    return {
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canPost: false,
      canApprove: false,
      modeLabel: "وضع القراءة فقط (سنة مالية مغلقة)",
    };
  }
  return {
    canCreate: true,
    canEdit: true,
    canDelete: true,
    canPost: true,
    canApprove: true,
    modeLabel: "فترة مفتوحة للتعديل والترحيل",
  };
}
