-- ============================================================================
-- MeDo ERP — Pharmacy Stock & Balance Integrity Functions, Constraints & Triggers
-- Multi-Tenant Isolation via tenant_slug + Safe Idempotent Execution
-- Run once in Supabase SQL Editor
-- ============================================================================

-- 1. Non-negative stock quantity & price safety constraints (idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pharmacy_medicines') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_pharmacy_med_qty_non_negative') THEN
      ALTER TABLE public.pharmacy_medicines
        ADD CONSTRAINT chk_pharmacy_med_qty_non_negative CHECK (quantity >= 0) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_pharmacy_med_prices_non_negative') THEN
      ALTER TABLE public.pharmacy_medicines
        ADD CONSTRAINT chk_pharmacy_med_prices_non_negative CHECK (purchase_price >= 0 AND selling_price >= 0) NOT VALID;
    END IF;
  END IF;
END $$;

-- 2. Auto-clamp quantity to >= 0 & enforce tenant_slug presence on pharmacy_medicines
CREATE OR REPLACE FUNCTION public.fn_pharmacy_guard_medicine_row()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tenant_slug IS NULL OR btrim(NEW.tenant_slug) = '' THEN
    RAISE EXCEPTION 'tenant_slug is required for pharmacy_medicines isolation';
  END IF;

  IF NEW.quantity IS NULL OR NEW.quantity < 0 THEN
    NEW.quantity := 0;
  END IF;

  IF NEW.min_quantity IS NULL OR NEW.min_quantity < 0 THEN
    NEW.min_quantity := 0;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pharmacy_medicines') THEN
    DROP TRIGGER IF EXISTS trg_pharmacy_guard_medicine ON public.pharmacy_medicines;
    CREATE TRIGGER trg_pharmacy_guard_medicine
      BEFORE INSERT OR UPDATE ON public.pharmacy_medicines
      FOR EACH ROW
      EXECUTE FUNCTION public.fn_pharmacy_guard_medicine_row();
  END IF;
END $$;

-- 3. Guard tenant_slug isolation across customers, suppliers, vouchers, and sales
CREATE OR REPLACE FUNCTION public.fn_pharmacy_require_tenant_slug()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tenant_slug IS NULL OR btrim(NEW.tenant_slug) = '' THEN
    RAISE EXCEPTION 'tenant_slug is mandatory on table %', TG_TABLE_NAME;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['pharmacy_customers', 'pharmacy_suppliers', 'pharmacy_vouchers', 'pharmacy_sales']
  LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
      EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_require_tenant ON public.%I;', tbl, tbl);
      EXECUTE format(
        'CREATE TRIGGER trg_%s_require_tenant BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.fn_pharmacy_require_tenant_slug();',
        tbl, tbl
      );
    END IF;
  END LOOP;
END $$;

-- 4. Safe Atomic RPC helper for adjusting medicine stock without race conflicts
CREATE OR REPLACE FUNCTION public.rpc_pharmacy_adjust_stock(
  p_tenant_slug TEXT,
  p_medicine_id UUID,
  p_delta INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_next_qty INTEGER;
BEGIN
  UPDATE public.pharmacy_medicines
  SET quantity = GREATEST(0, COALESCE(quantity, 0) + COALESCE(p_delta, 0))
  WHERE id = p_medicine_id
    AND tenant_slug = p_tenant_slug
  RETURNING quantity INTO v_next_qty;

  RETURN COALESCE(v_next_qty, 0);
END;
$$;

-- 5. Performance Indexes scoped by tenant_slug
CREATE INDEX IF NOT EXISTS idx_pharmacy_medicines_tenant ON public.pharmacy_medicines (tenant_slug, name);
CREATE INDEX IF NOT EXISTS idx_pharmacy_sales_tenant_date ON public.pharmacy_sales (tenant_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pharmacy_customers_tenant ON public.pharmacy_customers (tenant_slug, name);
CREATE INDEX IF NOT EXISTS idx_pharmacy_suppliers_tenant ON public.pharmacy_suppliers (tenant_slug, name);
CREATE INDEX IF NOT EXISTS idx_pharmacy_vouchers_tenant_date ON public.pharmacy_vouchers (tenant_slug, voucher_date DESC);
