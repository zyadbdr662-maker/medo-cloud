import { supabase } from "../lib/supabaseClient";
import { getAppBaseUrl } from "../config/appConfig";
import { TenantIsolationService } from "./tenantIsolationService";
import { generateSecureToken, isValidSecureToken } from "../utils/secureToken";

export type SharedDocumentType = "INVOICE" | "VOUCHER" | "STATEMENT" | "REPORT";

export interface SharedLinkRecord {
  id?: string;
  tenant_slug: string;
  document_type: SharedDocumentType;
  document_id: string;
  token: string;
  metadata?: Record<string, any> | null;
  expires_at: string;
  created_at?: string;
}

const LOCAL_SHARED_LINKS_KEY = "medo_shared_links_cache_v1";

function saveSharedLinkLocally(record: SharedLinkRecord): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(LOCAL_SHARED_LINKS_KEY);
    const list: SharedLinkRecord[] = raw ? JSON.parse(raw) : [];
    const filtered = list.filter((item) => new Date(item.expires_at).getTime() > Date.now()).slice(0, 99);
    filtered.unshift(record);
    localStorage.setItem(LOCAL_SHARED_LINKS_KEY, JSON.stringify(filtered));
  } catch {
    // ignore storage errors
  }
}

function findSharedLinkLocally(token: string): SharedLinkRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LOCAL_SHARED_LINKS_KEY);
    if (!raw) return null;
    const list: SharedLinkRecord[] = JSON.parse(raw);
    return list.find((item) => item.token === token) || null;
  } catch {
    return null;
  }
}

export async function createTemporaryShareLink(params: {
  documentType: SharedDocumentType;
  documentId: string;
  metadata?: Record<string, any>;
  expiryDays?: number;
  tenantSlugOverride?: string;
}): Promise<{ token: string; url: string; expiresAt: string; cloudSaved: boolean }> {
  const {
    documentType,
    documentId,
    metadata,
    expiryDays = 7,
    tenantSlugOverride,
  } = params;

  const activeSlug = (tenantSlugOverride || TenantIsolationService.getActiveTenant() || "medo-tech")
    .trim()
    .toLowerCase();
  const token = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
  const createdAt = new Date().toISOString();

  const record: SharedLinkRecord = {
    tenant_slug: activeSlug,
    document_type: documentType,
    document_id: String(documentId),
    token,
    metadata: metadata || null,
    expires_at: expiresAt,
    created_at: createdAt,
  };

  saveSharedLinkLocally(record);

  let cloudSaved = false;
  try {
    const { error } = await supabase.from("shared_links").insert([record]);
    if (!error) {
      cloudSaved = true;
    }
  } catch {
    // fallback remains saved locally
  }

  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : getAppBaseUrl();

  return {
    token,
    url: `${origin}/share?token=${token}`,
    expiresAt,
    cloudSaved,
  };
}

/**
 * دالة متزامنة لتوليد رابط مشاركة مؤقت بصيغة آمنة فوراً وتسجيله في السحابة بالخلفية
 */
export function issueTemporaryDocumentUrl(
  documentType: SharedDocumentType,
  documentId: string,
  metadata?: Record<string, any>
): string {
  const activeSlug = (TenantIsolationService.getActiveTenant() || "medo-tech")
    .trim()
    .toLowerCase();
  const token = generateSecureToken(32);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  const record: SharedLinkRecord = {
    tenant_slug: activeSlug,
    document_type: documentType,
    document_id: String(documentId),
    token,
    metadata: metadata || null,
    expires_at: expiresAt,
    created_at: new Date().toISOString(),
  };

  saveSharedLinkLocally(record);

  void Promise.resolve(supabase.from("shared_links").insert([record])).catch(() => {
    // ignore background persistence failure if table isn't migrated yet
  });

  const base = getAppBaseUrl();
  return `${base}/share?token=${token}`;
}

export async function resolveSharedLinkToken(token: string): Promise<{
  valid: boolean;
  reason?: "invalid_format" | "not_found" | "expired";
  record?: SharedLinkRecord;
}> {
  const cleanToken = (token || "").trim();
  if (!isValidSecureToken(cleanToken)) {
    return { valid: false, reason: "invalid_format" };
  }

  try {
    const { data, error } = await supabase
      .from("shared_links")
      .select("id, tenant_slug, document_type, document_id, token, metadata, expires_at, created_at")
      .eq("token", cleanToken)
      .maybeSingle();

    if (!error && data) {
      const isExpired = new Date(data.expires_at).getTime() <= Date.now();
      if (isExpired) {
        return { valid: false, reason: "expired", record: data as SharedLinkRecord };
      }
      return { valid: true, record: data as SharedLinkRecord };
    }
  } catch {
    // check local fallback below
  }

  const localMatch = findSharedLinkLocally(cleanToken);
  if (localMatch) {
    const isExpired = new Date(localMatch.expires_at).getTime() <= Date.now();
    if (isExpired) {
      return { valid: false, reason: "expired", record: localMatch };
    }
    return { valid: true, record: localMatch };
  }

  return { valid: false, reason: "not_found" };
}
