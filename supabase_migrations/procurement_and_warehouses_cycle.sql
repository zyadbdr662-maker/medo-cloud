-- ============================================================================
-- MeDo ERP - نظام المخازن والمشتريات المتقدم (الدورة المستندية الكاملة)
-- طلب شراء (PR) <- أمر شراء (PO) <- سند استلام بضاعة (GRN) <- فاتورة مشتريات
-- متوافق مع العزل المتعدد للمنشآت (tenant_slug) وتفعيل سياسات RLS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. جدول المخازن (warehouses)
CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  warehouse_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. جدول طلبات الشراء (purchase_requests)
CREATE TABLE IF NOT EXISTS public.purchase_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  request_number TEXT NOT NULL,
  warehouse_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'APPROVED', 'CONVERTED', 'CANCELLED')),
  notes TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. جدول أوامر الشراء (purchase_orders)
CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  po_number TEXT NOT NULL,
  supplier_id TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  warehouse_id TEXT,
  request_id UUID REFERENCES public.purchase_requests(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED')),
  total_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. جدول بنود أوامر الشراء (purchase_order_items)
CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL DEFAULT 'medo-tech',
  po_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT,
  quantity NUMERIC(18, 4) NOT NULL DEFAULT 0,
  unit_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  received_quantity NUMERIC(18, 4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. جدول سندات استلام البضاعة (goods_receipts - GRN)
CREATE TABLE IF NOT EXISTS public.goods_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  grn_number TEXT NOT NULL,
  po_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  warehouse_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('PARTIAL', 'COMPLETED', 'CANCELLED')),
  notes TEXT,
  journal_entry_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. جدول بنود استلام البضاعة (goods_receipt_items)
CREATE TABLE IF NOT EXISTS public.goods_receipt_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL DEFAULT 'medo-tech',
  grn_id UUID NOT NULL REFERENCES public.goods_receipts(id) ON DELETE CASCADE,
  po_item_id UUID REFERENCES public.purchase_order_items(id) ON DELETE SET NULL,
  product_id TEXT NOT NULL,
  product_name TEXT,
  received_qty NUMERIC(18, 4) NOT NULL DEFAULT 0,
  rejected_qty NUMERIC(18, 4) NOT NULL DEFAULT 0,
  unit_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- الفهارس لتحسين الأداء والعزل حسب المنشأة (tenant_slug)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_warehouses_tenant ON public.warehouses (tenant_slug, branch_id);
CREATE INDEX IF NOT EXISTS idx_purchase_requests_tenant ON public.purchase_requests (tenant_slug, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_tenant ON public.purchase_orders (tenant_slug, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_order_items_po ON public.purchase_order_items (tenant_slug, po_id);
CREATE INDEX IF NOT EXISTS idx_goods_receipts_tenant ON public.goods_receipts (tenant_slug, po_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_goods_receipt_items_grn ON public.goods_receipt_items (tenant_slug, grn_id);

-- ============================================================================
-- تفعيل أمان الصفوف (Row Level Security - RLS) وسياسات العزل
-- ============================================================================
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goods_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goods_receipt_items ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl TEXT;
  pol_name TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'warehouses',
    'purchase_requests',
    'purchase_orders',
    'purchase_order_items',
    'goods_receipts',
    'goods_receipt_items'
  ]
  LOOP
    pol_name := tbl || '_tenant_isolation_policy';
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND policyname = pol_name
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL
         USING (
           tenant_slug = COALESCE(
             NULLIF(current_setting(''app.current_tenant'', true), ''''),
             NULLIF(current_setting(''request.jwt.claims'', true)::jsonb ->> ''tenant_slug'', ''''),
             tenant_slug
           )
         )
         WITH CHECK (
           tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0
           AND tenant_slug = COALESCE(
             NULLIF(current_setting(''app.current_tenant'', true), ''''),
             NULLIF(current_setting(''request.jwt.claims'', true)::jsonb ->> ''tenant_slug'', ''''),
             tenant_slug
           )
         )',
        pol_name, tbl
      );
    END IF;
  END LOOP;
END $$;
