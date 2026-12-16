-- ============================================================================
-- MeDo ERP - نظام نقاط الولاء للعملاء (Loyalty Points Ledger & Settings)
-- متوافق مع العزل المتعدد للمنشآت (tenant_slug) وتفعيل سياسات RLS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. جدول سجل حركات النقاط
CREATE TABLE IF NOT EXISTS public.loyalty_points_ledger (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_slug TEXT NOT NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  points INTEGER NOT NULL,
  transaction_type TEXT NOT NULL, -- 'earn', 'redeem', 'expire', 'adjust'
  source_document_type TEXT, -- 'invoice', 'return', 'manual'
  source_document_id TEXT,
  branch_id TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_loyalty_points_ledger_tenant_customer
  ON public.loyalty_points_ledger (tenant_slug, customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_loyalty_points_ledger_tenant_branch
  ON public.loyalty_points_ledger (tenant_slug, branch_id);

ALTER TABLE public.loyalty_points_ledger ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'loyalty_points_ledger'
      AND policyname = 'loyalty_points_ledger_tenant_isolation_policy'
  ) THEN
    CREATE POLICY loyalty_points_ledger_tenant_isolation_policy
      ON public.loyalty_points_ledger
      FOR ALL
      USING (
        tenant_slug = COALESCE(
          NULLIF(current_setting('app.current_tenant', true), ''),
          NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
          tenant_slug
        )
      )
      WITH CHECK (
        tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0
        AND tenant_slug = COALESCE(
          NULLIF(current_setting('app.current_tenant', true), ''),
          NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
          tenant_slug
        )
      );
  END IF;
END $$;

-- 2. جدول إعدادات برنامج النقاط لكل منشأة
CREATE TABLE IF NOT EXISTS public.loyalty_settings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_slug TEXT NOT NULL UNIQUE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  earn_currency_amount NUMERIC NOT NULL DEFAULT 100,
  earn_points_count INTEGER NOT NULL DEFAULT 1,
  redeem_value_per_point NUMERIC NOT NULL DEFAULT 1,
  expiry_days INTEGER NOT NULL DEFAULT 365,
  expense_account_code TEXT NOT NULL DEFAULT '5230',
  liability_account_code TEXT NOT NULL DEFAULT '2140',
  revenue_account_code TEXT NOT NULL DEFAULT '4110',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.loyalty_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'loyalty_settings'
      AND policyname = 'loyalty_settings_tenant_isolation_policy'
  ) THEN
    CREATE POLICY loyalty_settings_tenant_isolation_policy
      ON public.loyalty_settings
      FOR ALL
      USING (
        tenant_slug = COALESCE(
          NULLIF(current_setting('app.current_tenant', true), ''),
          NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
          tenant_slug
        )
      )
      WITH CHECK (
        tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0
        AND tenant_slug = COALESCE(
          NULLIF(current_setting('app.current_tenant', true), ''),
          NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
          tenant_slug
        )
      );
  END IF;
END $$;
