export const MAX_QAT_NUMERIC_ABS = 1e13; // < 10^13 to prevent PostgreSQL numeric field overflow (22003)

export interface NumericFieldCheck {
  label: string;
  value: number | null | undefined;
  allowNegative?: boolean;
}

export function validateQatNumericFields(
  fields: NumericFieldCheck[]
): { ok: true } | { ok: false; error: string } {
  for (const field of fields) {
    if (field.value === null || field.value === undefined) continue;
    const n = Number(field.value);
    if (!Number.isFinite(n)) {
      return {
        ok: false,
        error: `قيمة "${field.label}" غير صالحة. يرجى إدخال رقم صحيح.`,
      };
    }
    if (!field.allowNegative && n < 0) {
      return {
        ok: false,
        error: `قيمة "${field.label}" لا يمكن أن تكون سالبة.`,
      };
    }
    if (Math.abs(n) >= MAX_QAT_NUMERIC_ABS) {
      return {
        ok: false,
        error: `قيمة "${field.label}" تتجاوز الحد المسموح به في قاعدة البيانات (يجب أن تكون أقل من 10^13).`,
      };
    }
  }
  return { ok: true };
}

export function clampAlarmVolume(raw: unknown, fallback = 0.8): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(1.0, Math.max(0.1, Number(n.toFixed(2))));
}
