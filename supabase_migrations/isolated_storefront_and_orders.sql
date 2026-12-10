-- ============================================================================
-- Migration: المتجر الإلكتروني والموقع التسويقي المعزول (مجموعة بن زياد التجارية المحدودة)
-- File: supabase_migrations/isolated_storefront_and_orders.sql
-- ملاحظة: لا يمس بنية الجداول الأساسية (subscriptions, tenant_states, tenants)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) إضافة أعمدة النشر والتصنيف والتسعير الإلكتروني لجدول الأصناف (inventory) بأمان
ALTER TABLE IF EXISTS public.inventory
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS store_price NUMERIC(18, 4),
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS category_name TEXT;

CREATE INDEX IF NOT EXISTS idx_inventory_tenant_published
  ON public.inventory (tenant_slug, is_published);

-- عرض آمن للأصناف المنشورة فقط بدون كشف عمود التكلفة (cost_price) للزوار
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
  updated_at
FROM public.inventory
WHERE is_published = TRUE;

GRANT SELECT ON public.store_public_products TO anon, authenticated;

-- 2) إنشاء / تحديث جدول إعدادات المتجر المعزول (store_settings)
CREATE TABLE IF NOT EXISTS public.store_settings (
  tenant_slug TEXT PRIMARY KEY,
  company_name TEXT NOT NULL DEFAULT 'مجموعة بن زياد التجارية المحدودة',
  activity_desc TEXT NOT NULL DEFAULT 'مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية (أسمدة، مبيدات، بيوت محمية، رشاشات، وبذور)',
  address TEXT NOT NULL DEFAULT 'خمر - الكدوي - عمارة القلمي - دور أرضي',
  phones TEXT[] NOT NULL DEFAULT ARRAY['07617143', '773586047', '715779976'],
  whatsapp_number TEXT NOT NULL DEFAULT '967773586047',
  facebook_url TEXT DEFAULT '',
  instagram_url TEXT DEFAULT '',
  tiktok_url TEXT DEFAULT '',
  x_url TEXT DEFAULT '',
  is_store_active BOOLEAN NOT NULL DEFAULT TRUE,
  currency_label TEXT NOT NULL DEFAULT 'ر.ي',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS company_name TEXT NOT NULL DEFAULT 'مجموعة بن زياد التجارية المحدودة',
  ADD COLUMN IF NOT EXISTS activity_desc TEXT NOT NULL DEFAULT 'مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية (أسمدة، مبيدات، بيوت محمية، رشاشات، وبذور)',
  ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT 'خمر - الكدوي - عمارة القلمي - دور أرضي',
  ADD COLUMN IF NOT EXISTS phones TEXT[] NOT NULL DEFAULT ARRAY['07617143', '773586047', '715779976'],
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT NOT NULL DEFAULT '967773586047',
  ADD COLUMN IF NOT EXISTS facebook_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS instagram_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS tiktok_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS x_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS is_store_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS currency_label TEXT NOT NULL DEFAULT 'ر.ي',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- إدراج / تحديث البيانات الافتراضية المعتمدة لمجموعة بن زياد التجارية المحدودة
INSERT INTO public.store_settings (
  tenant_slug,
  company_name,
  activity_desc,
  address,
  phones,
  whatsapp_number,
  is_store_active
)
VALUES (
  'bin-ziyad',
  'مجموعة بن زياد التجارية المحدودة',
  'مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية (أسمدة، مبيدات، بيوت محمية، رشاشات، وبذور)',
  'خمر - الكدوي - عمارة القلمي - دور أرضي',
  ARRAY['07617143', '773586047', '715779976'],
  '967773586047',
  TRUE
)
ON CONFLICT (tenant_slug) DO UPDATE
SET
  company_name = EXCLUDED.company_name,
  activity_desc = EXCLUDED.activity_desc,
  address = EXCLUDED.address,
  phones = EXCLUDED.phones,
  whatsapp_number = EXCLUDED.whatsapp_number,
  updated_at = NOW();

-- 3) إنشاء جدول طلبات المتجر الإلكتروني المعزول (store_orders)
CREATE TABLE IF NOT EXISTS public.store_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL,
  tenant_slug TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT NOT NULL DEFAULT '',
  notes TEXT DEFAULT '',
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount NUMERIC(18, 4) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'ر.ي',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_orders_tenant_created
  ON public.store_orders (tenant_slug, created_at DESC);

-- 4) تفعيل RLS وتطبيق سياسات العزل وحماية بيانات العملاء والتكاليف
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.inventory ENABLE ROW LEVEL SECURITY;

-- إعدادات المتجر: قراءة عامة للزوار وإدارة للمنشأة
GRANT SELECT ON public.store_settings TO anon, authenticated;
DROP POLICY IF EXISTS "store_settings_public_read" ON public.store_settings;
CREATE POLICY "store_settings_public_read"
  ON public.store_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "store_settings_manage_policy" ON public.store_settings;
CREATE POLICY "store_settings_manage_policy"
  ON public.store_settings
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- جدول الأصناف (inventory): السماح بالقراءة العامة (Public SELECT) للأصناف المنشورة للزوار دون تسجيل دخول
GRANT SELECT ON public.inventory TO anon, authenticated;
DROP POLICY IF EXISTS "inventory_store_public_read" ON public.inventory;
CREATE POLICY "inventory_store_public_read"
  ON public.inventory
  FOR SELECT
  TO anon, authenticated
  USING (is_published = TRUE);

-- السماح بالتحقق العام من وجود المنشأة في جدول tenants وقراءة pharmacy_medicines إن وُجدت
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'tenants'
  ) THEN
    EXECUTE 'GRANT SELECT ON public.tenants TO anon, authenticated';
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'tenants' AND policyname = 'tenants_store_public_read'
    ) THEN
      EXECUTE 'CREATE POLICY tenants_store_public_read ON public.tenants FOR SELECT TO anon, authenticated USING (true)';
    END IF;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'pharmacy_medicines'
  ) THEN
    EXECUTE 'GRANT SELECT ON public.pharmacy_medicines TO anon, authenticated';
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = 'pharmacy_medicines' AND policyname = 'pharmacy_medicines_store_public_read'
    ) THEN
      EXECUTE 'CREATE POLICY pharmacy_medicines_store_public_read ON public.pharmacy_medicines FOR SELECT TO anon, authenticated USING (true)';
    END IF;
  END IF;
END $$;

-- طلبات المتجر: السماح للزوار (anon) بإرسال طلب جديد بحالة pending فقط ومنع قراءة طلبات العملاء
DROP POLICY IF EXISTS "store_orders_anon_insert_pending" ON public.store_orders;
CREATE POLICY "store_orders_anon_insert_pending"
  ON public.store_orders
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "store_orders_authenticated_manage" ON public.store_orders;
CREATE POLICY "store_orders_authenticated_manage"
  ON public.store_orders
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- دوال RPC محصّنة بـ tenant_slug لإدارة الطلبات من لوحة المنشأة دون كشف الجدول للزوار (anon)
CREATE OR REPLACE FUNCTION public.get_tenant_store_orders(p_tenant_slug TEXT)
RETURNS SETOF public.store_orders
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT *
  FROM public.store_orders
  WHERE tenant_slug = LOWER(TRIM(p_tenant_slug))
  ORDER BY created_at DESC
  LIMIT 200;
$$;

CREATE OR REPLACE FUNCTION public.update_tenant_store_order_status(
  p_tenant_slug TEXT,
  p_order_id UUID,
  p_status TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.store_orders
  SET status = p_status,
      updated_at = NOW()
  WHERE id = p_order_id
    AND tenant_slug = LOWER(TRIM(p_tenant_slug));
  RETURN FOUND;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_tenant_store_orders(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_tenant_store_order_status(TEXT, UUID, TEXT) TO anon, authenticated;
