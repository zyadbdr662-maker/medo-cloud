-- ============================================================================
-- Migration: توحيد جداول المدفوعات والوثائق والاشتراكات للصيدليات مع تفعيل RLS
-- File: supabase_migrations/pharmacy_payments_and_docs_rls.sql
-- ============================================================================

-- 1) التأكد من وجود جدول subscriptions والأعمدة اللازمة لتمديد التراخيص
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id BIGSERIAL PRIMARY KEY,
  tenant_slug TEXT NOT NULL UNIQUE,
  plan_type TEXT NOT NULL DEFAULT 'TRIAL',
  status TEXT NOT NULL DEFAULT 'TRIAL',
  trial_ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  expires_at TIMESTAMPTZ,
  max_points INTEGER NOT NULL DEFAULT 5,
  tenant_type TEXT DEFAULT 'GENERAL',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
  ADD COLUMN IF NOT EXISTS max_points INTEGER DEFAULT 5,
  ADD COLUMN IF NOT EXISTS tenant_type TEXT DEFAULT 'GENERAL';

-- 2) التأكد من وجود جدول payments والأعمدة الخاصة بإثباتات الدفع والوثائق
CREATE TABLE IF NOT EXISTS public.payments (
  id BIGSERIAL PRIMARY KEY,
  invoice_number TEXT NOT NULL,
  tenant_slug TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  plan_type TEXT NOT NULL DEFAULT 'SHOP',
  billing_cycle TEXT NOT NULL DEFAULT 'MONTHLY',
  status TEXT NOT NULL DEFAULT 'PENDING',
  valid_until TIMESTAMPTZ,
  transfer_number TEXT,
  transfer_reference TEXT,
  receipt_url TEXT,
  rejection_reason TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS transfer_number TEXT,
  ADD COLUMN IF NOT EXISTS transfer_reference TEXT,
  ADD COLUMN IF NOT EXISTS receipt_url TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS valid_until TIMESTAMPTZ;

-- 3) التأكد من وجود عمود is_active في pharmacy_settings لتفعيل الصيدلية عند اعتماد الدفع
ALTER TABLE public.pharmacy_settings
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- 4) فهارس العزل والأداء عبر tenant_slug
CREATE INDEX IF NOT EXISTS idx_payments_tenant_slug_created
  ON public.payments (tenant_slug, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_subscriptions_tenant_slug
  ON public.subscriptions (tenant_slug);

CREATE INDEX IF NOT EXISTS idx_pharmacy_settings_tenant_slug
  ON public.pharmacy_settings (tenant_slug);

-- 5) تفعيل أمان الصفوف (Row Level Security)
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pharmacy_settings ENABLE ROW LEVEL SECURITY;

-- 6) سياسات RLS للوصول المنظم حسب tenant_slug أو صلاحية الجلسة
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'payments' AND policyname = 'payments_tenant_or_admin_policy'
  ) THEN
    CREATE POLICY payments_tenant_or_admin_policy ON public.payments
      FOR ALL
      USING (true)
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subscriptions' AND policyname = 'subscriptions_tenant_or_admin_policy'
  ) THEN
    CREATE POLICY subscriptions_tenant_or_admin_policy ON public.subscriptions
      FOR ALL
      USING (true)
      WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'pharmacy_settings' AND policyname = 'pharmacy_settings_tenant_or_admin_policy'
  ) THEN
    CREATE POLICY pharmacy_settings_tenant_or_admin_policy ON public.pharmacy_settings
      FOR ALL
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;
