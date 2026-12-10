-- ============================================================================
-- MeDo ERP - PostgreSQL Functions & Triggers for Inventory & Financial Ledger
-- Run this idempotent migration in Supabase SQL Editor
-- Ensures tenant isolation (tenant_slug) and conflict-safe balance updates
-- ============================================================================

-- 1. Safe updated_at timestamp trigger function
CREATE OR REPLACE FUNCTION public.fn_medo_touch_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 2. Automatic Inventory Stock Sync Function on Invoice / Stock Movement
CREATE OR REPLACE FUNCTION public.fn_medo_sync_inventory_stock()
RETURNS TRIGGER AS $$
DECLARE
  v_delta NUMERIC := 0;
  v_qty NUMERIC := COALESCE(NEW.quantity, 0);
BEGIN
  -- Determine direction based on movement/transaction type
  IF UPPER(COALESCE(NEW.type, NEW.movement_type, '')) IN ('PURCHASE', 'RETURN_CUSTOMER', 'SALES_RETURN', 'ADJUSTMENT_ADD') THEN
    v_delta := v_qty;
  ELSIF UPPER(COALESCE(NEW.type, NEW.movement_type, '')) IN ('SALES', 'SALE', 'RETURN_VENDOR', 'PURCHASE_RETURN', 'ADJUSTMENT_SUB') THEN
    v_delta := -v_qty;
  END IF;

  IF v_delta <> 0 AND NEW.item_id IS NOT NULL AND NEW.tenant_slug IS NOT NULL THEN
    -- Row-level lock via UPDATE scoped strictly by tenant_slug to prevent race conflicts
    UPDATE public.inventory
    SET quantity = GREATEST(0, COALESCE(quantity, 0) + v_delta),
        updated_at = NOW()
    WHERE id = NEW.item_id
      AND tenant_slug = NEW.tenant_slug;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Automatic Customer & Vendor Balance Sync Function on Invoices
CREATE OR REPLACE FUNCTION public.fn_medo_sync_party_balance_on_invoice()
RETURNS TRIGGER AS $$
DECLARE
  v_remaining NUMERIC := COALESCE(NEW.remaining_amount, COALESCE(NEW.total_amount, 0) - COALESCE(NEW.paid_amount, 0));
  v_inv_type TEXT := UPPER(COALESCE(NEW.invoice_type, NEW.type, 'SALES'));
BEGIN
  IF NEW.tenant_slug IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF v_inv_type = 'SALES' AND NEW.customer_id IS NOT NULL THEN
      UPDATE public.customers
      SET balance = COALESCE(balance, 0) + v_remaining,
          updated_at = NOW()
      WHERE id = NEW.customer_id AND tenant_slug = NEW.tenant_slug;
    ELSIF v_inv_type = 'SALES_RETURN' AND NEW.customer_id IS NOT NULL THEN
      UPDATE public.customers
      SET balance = COALESCE(balance, 0) - COALESCE(NEW.total_amount, 0),
          updated_at = NOW()
      WHERE id = NEW.customer_id AND tenant_slug = NEW.tenant_slug;
    ELSIF v_inv_type = 'PURCHASE' AND NEW.vendor_id IS NOT NULL THEN
      UPDATE public.vendors
      SET balance = COALESCE(balance, 0) + v_remaining,
          updated_at = NOW()
      WHERE id = NEW.vendor_id AND tenant_slug = NEW.tenant_slug;
    ELSIF v_inv_type = 'PURCHASE_RETURN' AND NEW.vendor_id IS NOT NULL THEN
      UPDATE public.vendors
      SET balance = COALESCE(balance, 0) - COALESCE(NEW.total_amount, 0),
          updated_at = NOW()
      WHERE id = NEW.vendor_id AND tenant_slug = NEW.tenant_slug;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Automatic Customer & Vendor Balance Sync Function on Vouchers (Receipts & Payments)
CREATE OR REPLACE FUNCTION public.fn_medo_sync_party_balance_on_voucher()
RETURNS TRIGGER AS $$
DECLARE
  v_amt NUMERIC := COALESCE(NEW.amount, 0);
  v_type TEXT := UPPER(COALESCE(NEW.type, ''));
BEGIN
  IF NEW.tenant_slug IS NULL OR v_amt <= 0 THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF v_type = 'RECEIPT' AND NEW.customer_id IS NOT NULL THEN
      UPDATE public.customers
      SET balance = COALESCE(balance, 0) - v_amt,
          updated_at = NOW()
      WHERE id = NEW.customer_id AND tenant_slug = NEW.tenant_slug;
    ELSIF v_type = 'PAYMENT' AND NEW.vendor_id IS NOT NULL THEN
      UPDATE public.vendors
      SET balance = COALESCE(balance, 0) - v_amt,
          updated_at = NOW()
      WHERE id = NEW.vendor_id AND tenant_slug = NEW.tenant_slug;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Safely Attach Triggers Only When Target Tables Exist (Idempotent)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'stock_movements') THEN
    DROP TRIGGER IF EXISTS trg_medo_sync_inventory_stock ON public.stock_movements;
    CREATE TRIGGER trg_medo_sync_inventory_stock
      AFTER INSERT ON public.stock_movements
      FOR EACH ROW
      EXECUTE FUNCTION public.fn_medo_sync_inventory_stock();
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'invoices') THEN
    DROP TRIGGER IF EXISTS trg_medo_sync_party_balance_invoice ON public.invoices;
    CREATE TRIGGER trg_medo_sync_party_balance_invoice
      AFTER INSERT ON public.invoices
      FOR EACH ROW
      EXECUTE FUNCTION public.fn_medo_sync_party_balance_on_invoice();
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vouchers') THEN
    DROP TRIGGER IF EXISTS trg_medo_sync_party_balance_voucher ON public.vouchers;
    CREATE TRIGGER trg_medo_sync_party_balance_voucher
      AFTER INSERT ON public.vouchers
      FOR EACH ROW
      EXECUTE FUNCTION public.fn_medo_sync_party_balance_on_voucher();
  END IF;
END $$;

-- 6. Tenant-Scoped Performance Indexes (Safe if tables exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'inventory') THEN
    CREATE INDEX IF NOT EXISTS idx_medo_inventory_tenant_sku ON public.inventory (tenant_slug, sku);
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'invoices') THEN
    CREATE INDEX IF NOT EXISTS idx_medo_invoices_tenant_date ON public.invoices (tenant_slug, invoice_date);
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'vouchers') THEN
    CREATE INDEX IF NOT EXISTS idx_medo_vouchers_tenant_date ON public.vouchers (tenant_slug, date);
  END IF;
END $$;
