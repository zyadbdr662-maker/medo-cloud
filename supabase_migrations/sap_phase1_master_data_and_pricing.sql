-- ============================================================================
-- Migration: المرحلة 1 من خطة محاكاة SAP للمتجر الإلكتروني متعدد القطاعات
-- File: supabase_migrations/sap_phase1_master_data_and_pricing.sql
-- يشمل:
--   1) Flexible Master Data: إضافة attributes (JSONB) و is_published (BOOLEAN)
--   2) Pricing Conditions: إنشاء جدول شروط التسعير pricing_conditions مع RLS
--   3) ربط منشأتي "السلام كمباني" (al-slam-company) و "بدر عايض" (badr-ayed-trading)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- الخطوة 1: تحديث هيكل المنتجات (Flexible Master Data)
-- ----------------------------------------------------------------------------
ALTER TABLE IF EXISTS public.inventory
  ADD COLUMN IF NOT EXISTS attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS category_name TEXT,
  ADD COLUMN IF NOT EXISTS store_price NUMERIC(18, 4),
  ADD COLUMN IF NOT EXISTS image_url TEXT;

CREATE INDEX IF NOT EXISTS idx_inventory_attributes_gin
  ON public.inventory USING GIN (attributes);

CREATE INDEX IF NOT EXISTS idx_inventory_tenant_published_cat
  ON public.inventory (tenant_slug, is_published, category_name);

-- دعم جدول pharmacy_medicines أيضاً في حال استخدامه لبعض المنشآت
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'pharmacy_medicines'
  ) THEN
    ALTER TABLE public.pharmacy_medicines
      ADD COLUMN IF NOT EXISTS attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE;
  END IF;
END $$;

-- تحديث العرض العام للأصناف المنشورة ليشمل المواصفات الفنية attributes دون كشف cost_price
CREATE OR REPLACE VIEW public.store_public_products AS
SELECT
  id,
  tenant_slug,
  name,
  sku,
  unit,
  selling_price,
  store_price,
  COALESCE(store_price, selling_price) AS effective_price,
  quantity,
  is_published,
  image_url,
  category_name,
  attributes,
  updated_at
FROM public.inventory
WHERE is_published = TRUE;

GRANT SELECT ON public.store_public_products TO anon, authenticated;
GRANT SELECT ON public.inventory TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- الخطوة 2: بناء جدول شروط التسعير (Pricing Conditions) مع RLS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pricing_conditions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  product_id TEXT NOT NULL,
  condition_type TEXT NOT NULL DEFAULT 'قائمة'
    CHECK (condition_type IN ('قائمة', 'جملة', 'مشروع', 'LIST', 'WHOLESALE', 'PROJECT')),
  price NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (price >= 0),
  min_quantity NUMERIC(18, 4) NOT NULL DEFAULT 1 CHECK (min_quantity >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pricing_conditions_lookup
  ON public.pricing_conditions (tenant_slug, product_id, min_quantity);

ALTER TABLE public.pricing_conditions ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.pricing_conditions TO anon, authenticated;

DROP POLICY IF EXISTS "pricing_conditions_public_read" ON public.pricing_conditions;
CREATE POLICY "pricing_conditions_public_read"
  ON public.pricing_conditions
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "pricing_conditions_manage_policy" ON public.pricing_conditions;
CREATE POLICY "pricing_conditions_manage_policy"
  ON public.pricing_conditions
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- الخطوة 4: ربط منشأتي "السلام كمباني" و "بدر عايض" في جدول tenants و store_settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL UNIQUE,
  name_ar TEXT,
  name_en TEXT,
  owner_email TEXT,
  phone TEXT,
  access_token TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

GRANT SELECT ON public.tenants TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'tenants' AND policyname = 'tenants_store_public_read'
  ) THEN
    CREATE POLICY tenants_store_public_read
      ON public.tenants
      FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;
END $$;

INSERT INTO public.tenants (tenant_slug, name_ar, name_en, is_active, updated_at)
VALUES
  ('al-slam-company', 'السلام كمباني', 'Al-Slam Company', TRUE, NOW()),
  ('badr-ayed-trading', 'شركة بدر عايض التجارية', 'Badr Ayed Trading', TRUE, NOW()),
  ('bin-ziyad', 'مجموعة بن زياد التجارية المحدودة', 'Bin Ziyad Trading Group', TRUE, NOW())
ON CONFLICT (tenant_slug) DO UPDATE
SET
  name_ar = COALESCE(NULLIF(public.tenants.name_ar, ''), EXCLUDED.name_ar),
  name_en = COALESCE(NULLIF(public.tenants.name_en, ''), EXCLUDED.name_en),
  is_active = TRUE,
  updated_at = NOW();

-- إدراج إعدادات المتجر الافتراضية للمنشآت الثلاث إذا وُجد جدول store_settings
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'store_settings'
  ) THEN
    INSERT INTO public.store_settings (
      tenant_slug,
      company_name,
      activity_desc,
      is_store_active
    )
    VALUES
      (
        'al-slam-company',
        'السلام كمباني',
        'منصة متكاملة لتوريد مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية',
        TRUE
      ),
      (
        'badr-ayed-trading',
        'شركة بدر عايض التجارية',
        'توريد مواد البناء، الأدوات الكهربائية، مستلزمات السباكة، والقطاع الزراعي',
        TRUE
      )
    ON CONFLICT (tenant_slug) DO UPDATE
    SET
      is_store_active = TRUE,
      updated_at = NOW();
  END IF;
END $$;
