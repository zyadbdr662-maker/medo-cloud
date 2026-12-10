-- ============================================================================
-- MeDo ERP - نظام محاسبة الفروع والتقارير الموحدة (Branch Accounting & Users)
-- متوافق مع العزل المتعدد للمنشآت (tenant_slug) وتفعيل سياسات RLS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. إنشاء جدول الفروع (branches)
CREATE TABLE IF NOT EXISTS public.branches (
  id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()::text),
  tenant_slug TEXT NOT NULL,
  branch_name TEXT NOT NULL,
  branch_code TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_branches_tenant ON public.branches (tenant_slug, branch_code);

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'branches' AND policyname = 'branches_tenant_isolation_policy'
  ) THEN
    CREATE POLICY branches_tenant_isolation_policy ON public.branches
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

-- 2. إضافة عمود branch_id إلى الجداول المالية: (invoices, vouchers, journal_entries, expenses, revenues)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['invoices', 'vouchers', 'journal_entries', 'expenses', 'revenues']
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS branch_id TEXT;', tbl);
      EXECUTE format('CREATE INDEX IF NOT EXISTS idx_%I_tenant_branch ON public.%I (tenant_slug, branch_id);', tbl, tbl);
    END IF;
  END LOOP;
END $$;

-- 3. ربط المستخدمين بالفروع: إضافة عمود default_branch_id في جدول tenant_users
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'tenant_users'
  ) THEN
    ALTER TABLE public.tenant_users
      ADD COLUMN IF NOT EXISTS default_branch_id TEXT;
    CREATE INDEX IF NOT EXISTS idx_tenant_users_default_branch
      ON public.tenant_users (tenant_slug, default_branch_id);
  END IF;
END $$;
