/**
 * أدوات توليد والتحقق من الرموز الأمنية العشوائية (Cryptographic Access Tokens)
 */

export function generateSecureToken(length: number = 32): string {
  const safeLength = Math.max(16, Math.min(128, Math.floor(length)));

  try {
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
      const byteLength = Math.ceil(safeLength / 2);
      const bytes = new Uint8Array(byteLength);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
        .join("")
        .slice(0, safeLength);
    }

    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      let combined = "";
      while (combined.length < safeLength) {
        combined += crypto.randomUUID().replace(/-/g, "");
      }
      return combined.slice(0, safeLength);
    }
  } catch {
    // fallback below
  }

  // Fallback only if Web Crypto is unavailable in environment
  const chars = "0123456789abcdef";
  let result = "";
  for (let i = 0; i < safeLength; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function isValidSecureToken(token?: string | null): boolean {
  if (!token || typeof token !== "string") return false;
  return /^[A-Za-z0-9_-]{16,128}$/.test(token.trim());
}

export const TENANT_ACCESS_TOKEN_SQL = `-- 1) إضافة عمود الرمز الأمني المشفر (access_token) لجدولي tenants و subscriptions
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS access_token text UNIQUE;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS access_token text UNIQUE;

CREATE INDEX IF NOT EXISTS idx_tenants_access_token
  ON public.tenants(access_token);

CREATE INDEX IF NOT EXISTS idx_subscriptions_access_token
  ON public.subscriptions(access_token);

-- تعبئة الرموز العشوائية للمنشآت القائمة مسبقاً
UPDATE public.tenants
SET access_token = replace(gen_random_uuid()::text, '-', '')
WHERE access_token IS NULL;

UPDATE public.subscriptions s
SET access_token = COALESCE(t.access_token, replace(gen_random_uuid()::text, '-', ''))
FROM public.tenants t
WHERE s.tenant_slug = t.tenant_slug AND s.access_token IS NULL;`;

export const SHARED_LINKS_TABLE_SQL = `-- 2) إنشاء جدول روابط المشاركة المؤقتة للمستندات (shared_links)
CREATE TABLE IF NOT EXISTS public.shared_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug text NOT NULL,
  document_type text NOT NULL,
  document_id text NOT NULL,
  token text UNIQUE NOT NULL,
  metadata jsonb,
  expires_at timestamptz NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shared_links_token ON public.shared_links(token);
CREATE INDEX IF NOT EXISTS idx_shared_links_tenant_slug ON public.shared_links(tenant_slug);

ALTER TABLE public.shared_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow insert shared_links" ON public.shared_links;
CREATE POLICY "Allow insert shared_links"
  ON public.shared_links FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow select shared_links by token" ON public.shared_links;
CREATE POLICY "Allow select shared_links by token"
  ON public.shared_links FOR SELECT
  USING (true);`;
