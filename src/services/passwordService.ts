import { supabase } from "../lib/supabaseClient";
import { hashPassword, verifyPassword } from "../utils/encryption";

export interface PasswordOverrideRecord {
  id: string;
  tenant_slug: string;
  email: string;
  password_hash: string;
  expires_at: string | null;
  is_active: boolean;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  used_at: string | null;
}

export interface CreatePasswordOverrideInput {
  tenantSlug: string;
  email: string;
  tempPassword?: string;
  expiresInHours?: number;
  notes?: string;
  createdBy?: string;
}

const TABLE_NAME = "portal_password_overrides";
const TEMP_PASSWORD_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#";

const normalizeSlug = (slug?: string | null): string => (slug || "").trim().toLowerCase();
const normalizeEmail = (email?: string | null): string => (email || "").trim().toLowerCase();

const isMissingColumnError = (err: any): boolean => {
  const code = String(err?.code || "");
  const msg = String(err?.message || "").toLowerCase();
  return code === "42703" || msg.includes("column") && msg.includes("does not exist");
};

const isMissingTableError = (err: any): boolean => {
  const code = String(err?.code || "");
  const msg = String(err?.message || "").toLowerCase();
  return code === "42P01" || msg.includes("relation") && msg.includes("does not exist");
};

const mapOverrideRow = (row: any): PasswordOverrideRecord => ({
  id: String(row?.id ?? ""),
  tenant_slug: normalizeSlug(row?.tenant_slug),
  email: normalizeEmail(row?.email ?? row?.user_email ?? ""),
  password_hash: String(
    row?.password_hash ??
      row?.temp_password_hash ??
      row?.override_password_hash ??
      row?.password ??
      ""
  ),
  expires_at: row?.expires_at ?? null,
  is_active: row?.is_active !== false,
  notes: row?.notes ?? null,
  created_by: row?.created_by ?? null,
  created_at: String(row?.created_at ?? new Date().toISOString()),
  used_at: row?.used_at ?? null,
});

const getOverrideStatus = (record: PasswordOverrideRecord): "active" | "expired" | "revoked" => {
  if (!record.is_active) return "revoked";
  if (record.expires_at) {
    const expTime = new Date(record.expires_at).getTime();
    if (!Number.isNaN(expTime) && expTime <= Date.now()) {
      return "expired";
    }
  }
  return "active";
};

export { getOverrideStatus };

/**
 * Generates a readable cryptographically random temporary password.
 */
export const generateTempPassword = (length: number = 12): string => {
  const safeLength = Math.max(8, Math.min(32, Math.floor(length) || 12));
  const charsLen = TEMP_PASSWORD_CHARSET.length;
  let result = "";

  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const buffer = new Uint32Array(safeLength);
    window.crypto.getRandomValues(buffer);
    for (let i = 0; i < safeLength; i++) {
      result += TEMP_PASSWORD_CHARSET[buffer[i] % charsLen];
    }
    return result;
  }

  for (let i = 0; i < safeLength; i++) {
    result += TEMP_PASSWORD_CHARSET[i % charsLen];
  }
  return `${result}${Date.now().toString(36).slice(-4)}`;
};

/**
 * Lists temporary password overrides.
 * When tenantSlug is provided, strictly filters by .eq("tenant_slug", cleanSlug).
 */
export const listPasswordOverrides = async (
  tenantSlug?: string
): Promise<{ data: PasswordOverrideRecord[]; error: string | null }> => {
  try {
    const cleanSlug = normalizeSlug(tenantSlug);
    let query = supabase
      .from(TABLE_NAME)
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);

    if (cleanSlug && cleanSlug !== "all") {
      query = query.eq("tenant_slug", cleanSlug);
    }

    const { data, error } = await query;

    if (error) {
      if (isMissingTableError(error)) {
        return {
          data: [],
          error: "جدول portal_password_overrides غير موجود في قاعدة البيانات.",
        };
      }
      return { data: [], error: error.message || "تعذر جلب كلمات المرور المؤقتة." };
    }

    return {
      data: (data || []).map(mapOverrideRow),
      error: null,
    };
  } catch (err: any) {
    return {
      data: [],
      error: err?.message || "خطأ غير متوقع أثناء جلب كلمات المرور المؤقتة.",
    };
  }
};

/**
 * Deactivates existing active overrides for the same tenant + email,
 * then stores a newly hashed temporary password override.
 * Plaintext password is returned ONCE for immediate copying by the platform owner.
 */
export const createPasswordOverride = async (
  input: CreatePasswordOverrideInput
): Promise<{
  record: PasswordOverrideRecord | null;
  tempPassword: string | null;
  error: string | null;
}> => {
  const cleanSlug = normalizeSlug(input.tenantSlug);
  const cleanEmail = normalizeEmail(input.email);

  if (!cleanSlug) {
    return { record: null, tempPassword: null, error: "يرجى اختيار المنشأة." };
  }
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { record: null, tempPassword: null, error: "يرجى إدخال بريد إلكتروني صحيح." };
  }

  const plainTempPassword = (input.tempPassword || "").trim() || generateTempPassword(12);
  if (plainTempPassword.length < 6) {
    return {
      record: null,
      tempPassword: null,
      error: "يجب ألا تقل كلمة المرور المؤقتة عن 6 أحرف.",
    };
  }

  const hashedPassword = hashPassword(plainTempPassword);
  const hours = Math.max(1, Math.min(720, Number(input.expiresInHours) || 24));
  const expiresAt = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
  const cleanNotes = (input.notes || "").trim() || null;
  const cleanCreatedBy = (input.createdBy || "").trim() || "platform_owner";

  try {
    // 1. Deactivate previous active overrides for the same tenant + email
    const deactivateAttempt = await supabase
      .from(TABLE_NAME)
      .update({ is_active: false })
      .eq("tenant_slug", cleanSlug)
      .ilike("email", cleanEmail)
      .eq("is_active", true);

    if (deactivateAttempt.error && isMissingColumnError(deactivateAttempt.error)) {
      await supabase
        .from(TABLE_NAME)
        .update({ is_active: false })
        .eq("tenant_slug", cleanSlug)
        .ilike("user_email", cleanEmail)
        .eq("is_active", true);
    }

    // 2. Insert new override (with column-name fallback for schema resilience)
    const payloads = [
      {
        tenant_slug: cleanSlug,
        email: cleanEmail,
        password_hash: hashedPassword,
        expires_at: expiresAt,
        is_active: true,
        notes: cleanNotes,
        created_by: cleanCreatedBy,
      },
      {
        tenant_slug: cleanSlug,
        user_email: cleanEmail,
        password_hash: hashedPassword,
        expires_at: expiresAt,
        is_active: true,
        notes: cleanNotes,
        created_by: cleanCreatedBy,
      },
      {
        tenant_slug: cleanSlug,
        email: cleanEmail,
        temp_password_hash: hashedPassword,
        expires_at: expiresAt,
        is_active: true,
        notes: cleanNotes,
        created_by: cleanCreatedBy,
      },
      {
        tenant_slug: cleanSlug,
        user_email: cleanEmail,
        temp_password_hash: hashedPassword,
        expires_at: expiresAt,
        is_active: true,
        notes: cleanNotes,
        created_by: cleanCreatedBy,
      },
    ];

    let lastError: any = null;
    for (const payload of payloads) {
      const { data, error } = await supabase
        .from(TABLE_NAME)
        .insert(payload)
        .select("*")
        .single();

      if (!error && data) {
        return {
          record: mapOverrideRow(data),
          tempPassword: plainTempPassword,
          error: null,
        };
      }

      lastError = error;
      if (!isMissingColumnError(error)) {
        break;
      }
    }

    if (isMissingTableError(lastError)) {
      return {
        record: null,
        tempPassword: null,
        error: "جدول portal_password_overrides غير موجود في قاعدة البيانات.",
      };
    }

    return {
      record: null,
      tempPassword: null,
      error: lastError?.message || "تعذر إنشاء كلمة المرور المؤقتة.",
    };
  } catch (err: any) {
    return {
      record: null,
      tempPassword: null,
      error: err?.message || "خطأ غير متوقع أثناء إنشاء كلمة المرور المؤقتة.",
    };
  }
};

/**
 * Revokes an active temporary password override scoped to its tenant_slug.
 */
export const revokePasswordOverride = async (
  id: string,
  tenantSlug: string
): Promise<{ success: boolean; error: string | null }> => {
  const cleanId = (id || "").trim();
  const cleanSlug = normalizeSlug(tenantSlug);

  if (!cleanId || !cleanSlug) {
    return { success: false, error: "بيانات السجل غير مكتملة." };
  }

  try {
    const { error } = await supabase
      .from(TABLE_NAME)
      .update({ is_active: false })
      .eq("id", cleanId)
      .eq("tenant_slug", cleanSlug);

    if (error) {
      return { success: false, error: error.message || "تعذر إلغاء كلمة المرور المؤقتة." };
    }

    return { success: true, error: null };
  } catch (err: any) {
    return { success: false, error: err?.message || "خطأ غير متوقع أثناء الإلغاء." };
  }
};

/**
 * Verifies a login attempt against active, non-expired temporary password overrides
 * strictly scoped to (tenant_slug, email).
 */
export const verifyTempPasswordOverride = async (
  tenantSlug: string,
  email: string,
  inputPassword: string
): Promise<{ matched: boolean; record?: PasswordOverrideRecord }> => {
  const cleanSlug = normalizeSlug(tenantSlug);
  const cleanEmail = normalizeEmail(email);
  const cleanPassword = (inputPassword || "").trim();

  if (!cleanSlug || !cleanEmail || !cleanPassword) {
    return { matched: false };
  }

  try {
    let queryRes = await supabase
      .from(TABLE_NAME)
      .select("*")
      .eq("tenant_slug", cleanSlug)
      .ilike("email", cleanEmail)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(5);

    if (queryRes.error && isMissingColumnError(queryRes.error)) {
      queryRes = await supabase
        .from(TABLE_NAME)
        .select("*")
        .eq("tenant_slug", cleanSlug)
        .ilike("user_email", cleanEmail)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(5);
    }

    if (queryRes.error || !queryRes.data || queryRes.data.length === 0) {
      return { matched: false };
    }

    const nowMs = Date.now();
    for (const rawRow of queryRes.data) {
      const record = mapOverrideRow(rawRow);
      if (!record.is_active || !record.password_hash) continue;

      if (record.expires_at) {
        const expMs = new Date(record.expires_at).getTime();
        if (!Number.isNaN(expMs) && expMs <= nowMs) {
          continue;
        }
      }

      if (verifyPassword(cleanPassword, record.password_hash)) {
        return { matched: true, record };
      }
    }

    return { matched: false };
  } catch {
    return { matched: false };
  }
};

/**
 * Marks a temporary password override as used (non-blocking audit timestamp).
 */
export const markOverrideUsed = async (id: string, tenantSlug: string): Promise<void> => {
  const cleanId = (id || "").trim();
  const cleanSlug = normalizeSlug(tenantSlug);
  if (!cleanId || !cleanSlug) return;

  try {
    await supabase
      .from(TABLE_NAME)
      .update({ used_at: new Date().toISOString() })
      .eq("id", cleanId)
      .eq("tenant_slug", cleanSlug);
  } catch {
    // Non-blocking audit update
  }
};
