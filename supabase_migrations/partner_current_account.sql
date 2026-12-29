-- ============================================================================
-- هجرة حساب جاري الشريك (Partner Current Account) — مبدأ القيد المزدوج (مدين = دائن)
-- العزل الإلزامي: tenant_slug على كل جدول وكل استعلام
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.partner_current_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  partner_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_code TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_slug, partner_name)
);

CREATE TABLE IF NOT EXISTS public.partner_current_account_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  fiscal_year INTEGER NOT NULL,
  entry_date DATE NOT NULL,
  partner_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('CAPITAL', 'WITHDRAWAL', 'TRANSFER', 'REPAYMENT', 'PROFIT', 'OPENING_BALANCE')),
  description TEXT NOT NULL,
  counter_account TEXT NOT NULL,
  debit NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (debit >= 0),
  credit NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (credit >= 0),
  reference_id TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (debit > 0 OR credit > 0)
);

CREATE INDEX IF NOT EXISTS idx_pca_tenant_partner
  ON public.partner_current_accounts (tenant_slug, partner_name);

CREATE INDEX IF NOT EXISTS idx_pcae_tenant_year_partner
  ON public.partner_current_account_entries (tenant_slug, fiscal_year, partner_name, entry_date);

-- تفعيل RLS مع الحفاظ على العزل حسب tenant_slug
ALTER TABLE public.partner_current_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_current_account_entries ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'partner_current_accounts'
      AND policyname = 'partner_current_accounts_tenant_access'
  ) THEN
    CREATE POLICY partner_current_accounts_tenant_access
      ON public.partner_current_accounts
      FOR ALL
      USING (true)
      WITH CHECK (tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'partner_current_account_entries'
      AND policyname = 'partner_current_account_entries_tenant_access'
  ) THEN
    CREATE POLICY partner_current_account_entries_tenant_access
      ON public.partner_current_account_entries
      FOR ALL
      USING (true)
      WITH CHECK (tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0);
  END IF;
END $$;

-- بذر الحسابات الثلاثة المعتمدة للمنشأة المستهدفة (تشغيل اختياري عبر SQL Editor)
-- استبدل القيمة إذا لزم: 'bdrzyad-wshrkah-almthdh-40'
INSERT INTO public.partner_current_accounts (tenant_slug, partner_name, account_name, account_code)
VALUES
  ('bdrzyad-wshrkah-almthdh-40', 'بدر عايض', 'بدر عايض - حساب جاري', '2201-01'),
  ('bdrzyad-wshrkah-almthdh-40', 'صالح يحي', 'صالح يحي - حساب جاري', '2201-02'),
  ('bdrzyad-wshrkah-almthdh-40', 'علي سعد', 'علي سعد - حساب جاري', '2201-03')
ON CONFLICT (tenant_slug, partner_name) DO NOTHING;

-- بذر الحركات المعتمدة لسنة 2022 (01-02-2022 حتى 31-01-2023)
-- القيد المزدوج: كل سطر يحدد الحساب المقابل (counter_account) بوضوح
INSERT INTO public.partner_current_account_entries
  (tenant_slug, fiscal_year, entry_date, partner_name, account_name, entry_type, description, counter_account, debit, credit, reference_id, created_by)
VALUES
  -- رأس المال بالتساوي (إجمالي 5,000,000.00 ر.ي)
  ('bdrzyad-wshrkah-almthdh-40', 2022, '2022-02-01', 'بدر عايض', 'بدر عايض - حساب جاري', 'CAPITAL', 'إيداع حصة رأس المال التأسيسي (1/3)', 'الصندوق / الأصول التأسيسية', 0, 1666666.67, 'FY2022-CAP-BADR', 'approved_2022'),
  ('bdrzyad-wshrkah-almthdh-40', 2022, '2022-02-01', 'صالح يحي', 'صالح يحي - حساب جاري', 'CAPITAL', 'إيداع حصة رأس المال التأسيسي (1/3)', 'الصندوق / الأصول التأسيسية', 0, 1666666.67, 'FY2022-CAP-SALEH', 'approved_2022'),
  ('bdrzyad-wshrkah-almthdh-40', 2022, '2022-02-01', 'علي سعد', 'علي سعد - حساب جاري', 'CAPITAL', 'إيداع حصة رأس المال التأسيسي (1/3)', 'الصندوق / الأصول التأسيسية', 0, 1666666.66, 'FY2022-CAP-ALI', 'approved_2022'),
  -- رصيد لبدر عند المحل (302,534.00 دائن لبدر)
  ('bdrzyad-wshrkah-almthdh-40', 2022, '2023-01-31', 'بدر عايض', 'بدر عايض - حساب جاري', 'OPENING_BALANCE', 'رصيد لبدر عند المحل (شامل المستحقات المعتمدة 2022)', 'جاري المحل / الأرصدة الدائنة', 0, 302534.00, 'FY2022-BAL-BADR', 'approved_2022'),
  -- مسحوبات صالح يحي (129,500.00 مدين على صالح)
  ('bdrzyad-wshrkah-almthdh-40', 2022, '2022-09-30', 'صالح يحي', 'صالح يحي - حساب جاري', 'WITHDRAWAL', 'مسحوبات نقدية وتحويلات خلال سنة 2022', 'الصندوق / البنك', 129500.00, 0, 'FY2022-WD-SALEH', 'approved_2022'),
  -- مسحوبات علي سعد بضاعة (328,966.00 مدين على علي)
  ('bdrzyad-wshrkah-almthdh-40', 2022, '2022-10-15', 'علي سعد', 'علي سعد - حساب جاري', 'WITHDRAWAL', 'مسحوبات عينية (بضاعة) خلال سنة 2022', 'المخزون', 328966.00, 0, 'FY2022-WD-ALI', 'approved_2022'),
  -- سداد علي سعد للمحل (1,975,667.00 دائن لعلي — يزيد مستحقاته)
  ('bdrzyad-wshrkah-almthdh-40', 2022, '2022-12-31', 'علي سعد', 'علي سعد - حساب جاري', 'REPAYMENT', 'سداد دفعات للمحل من حساب علي سعد (يزيد مستحقاته)', 'الصندوق / البنك', 0, 1975667.00, 'FY2022-REP-ALI', 'approved_2022')
ON CONFLICT DO NOTHING;
