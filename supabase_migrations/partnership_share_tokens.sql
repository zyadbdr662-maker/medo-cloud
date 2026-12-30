-- =====================================================================
-- جدول الروابط المشفرة المؤقتة لمشاركة تقارير الشراكة الختامية
-- الصلاحية الافتراضية: 7 أيام لكل رابط
-- المسار العام: /shared/partnership/:token
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.partnership_share_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT UNIQUE NOT NULL,
  tenant_slug TEXT NOT NULL,
  fiscal_year INTEGER NOT NULL,
  report_snapshot JSONB,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  is_active BOOLEAN DEFAULT true
);

CREATE INDEX IF NOT EXISTS idx_partnership_share_tokens_token
  ON public.partnership_share_tokens(token);

CREATE INDEX IF NOT EXISTS idx_partnership_share_tokens_tenant_year
  ON public.partnership_share_tokens(tenant_slug, fiscal_year);

ALTER TABLE public.partnership_share_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow insert partnership_share_tokens" ON public.partnership_share_tokens;
CREATE POLICY "Allow insert partnership_share_tokens"
  ON public.partnership_share_tokens FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow select active partnership_share_tokens" ON public.partnership_share_tokens;
CREATE POLICY "Allow select active partnership_share_tokens"
  ON public.partnership_share_tokens FOR SELECT
  USING (is_active = true AND expires_at > now());

DROP POLICY IF EXISTS "Allow update partnership_share_tokens snapshot" ON public.partnership_share_tokens;
CREATE POLICY "Allow update partnership_share_tokens snapshot"
  ON public.partnership_share_tokens FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- إضافة اختيارية لقيمة 'expenses' في حال وجود قيد CHECK على statement_type في جدول القوائم المالية
-- ALTER TABLE public.partnership_financial_statements
--   DROP CONSTRAINT IF EXISTS partnership_financial_statements_statement_type_check;
-- ALTER TABLE public.partnership_financial_statements
--   ADD CONSTRAINT partnership_financial_statements_statement_type_check
--   CHECK (statement_type IN ('trading', 'income', 'balance_sheet', 'cash_flow', 'financial_analysis', 'expenses'));
