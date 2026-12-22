-- ============================================================================
-- MeDo ERP - منظومة العملاء والذمم والتحصيل والمقايضات العينية وجسر دخل الذكاء الاصطناعي
-- الملف: supabase_migrations/customers_ar_recovery_and_barter.sql
-- متوافق مع: customers_medo_13_12_2026.csv و medo_ar_template_55.csv
-- العزل: tenant_slug + branch_id مع تفعيل سياسات RLS دون تعديل جداول النظام الأم
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 0. دوال مساعدة: توحيد الهاتف اليمني وتوليد كود MEDO-AR-XXXX
CREATE OR REPLACE FUNCTION public.normalize_yemeni_phone(p_raw TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_digits TEXT;
BEGIN
  IF p_raw IS NULL OR btrim(p_raw) = '' THEN
    RETURN NULL;
  END IF;

  v_digits := translate(p_raw, '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789');
  v_digits := regexp_replace(v_digits, '[^0-9]', '', 'g');

  IF v_digits = '' THEN
    RETURN NULL;
  END IF;

  IF left(v_digits, 5) = '00967' THEN
    v_digits := substr(v_digits, 6);
  ELSIF left(v_digits, 3) = '967' AND length(v_digits) >= 12 THEN
    v_digits := substr(v_digits, 4);
  ELSIF left(v_digits, 1) = '0' AND length(v_digits) = 10 THEN
    v_digits := substr(v_digits, 2);
  END IF;

  IF length(v_digits) = 9 AND left(v_digits, 1) = '7' THEN
    RETURN '+967' || v_digits;
  END IF;

  IF length(v_digits) BETWEEN 8 AND 15 THEN
    RETURN '+' || v_digits;
  END IF;

  RETURN NULL;
END;
$$;

CREATE TABLE IF NOT EXISTS public.customers_ar_code_seq (
  tenant_slug TEXT PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.customers_ar_code_seq ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'customers_ar_code_seq' AND policyname = 'customers_ar_code_seq_tenant_rls'
  ) THEN
    CREATE POLICY customers_ar_code_seq_tenant_rls ON public.customers_ar_code_seq
      FOR ALL
      USING (
        tenant_slug = COALESCE(
          NULLIF(current_setting('app.current_tenant', true), ''),
          NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
          tenant_slug
        )
      )
      WITH CHECK (
        tenant_slug IS NOT NULL AND length(btrim(tenant_slug)) > 0
        AND tenant_slug = COALESCE(
          NULLIF(current_setting('app.current_tenant', true), ''),
          NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
          tenant_slug
        )
      );
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.generate_medo_ar_code(p_tenant_slug TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slug TEXT := lower(btrim(COALESCE(p_tenant_slug, '')));
  v_next INTEGER;
BEGIN
  IF v_slug = '' THEN
    RAISE EXCEPTION 'tenant_slug مطلوب لتوليد كود العميل MEDO-AR';
  END IF;

  INSERT INTO public.customers_ar_code_seq (tenant_slug, last_number, updated_at)
  VALUES (v_slug, 1, NOW())
  ON CONFLICT (tenant_slug)
  DO UPDATE SET
    last_number = public.customers_ar_code_seq.last_number + 1,
    updated_at = NOW()
  RETURNING last_number INTO v_next;

  RETURN 'MEDO-AR-' || lpad(v_next::text, 4, '0');
END;
$$;

-- 1. جدول العملاء والذمم المدينة (customers_ar)
CREATE TABLE IF NOT EXISTS public.customers_ar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  customer_code TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  name_en TEXT DEFAULT '',
  phone_raw TEXT DEFAULT '',
  phone_normalized TEXT,
  address TEXT DEFAULT '',
  credit_limit NUMERIC(18, 2) NOT NULL DEFAULT 0 CHECK (credit_limit >= 0),
  opening_balance NUMERIC(18, 2) NOT NULL DEFAULT 0,
  current_balance NUMERIC(18, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'YER',
  is_credit_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  risk_grade TEXT NOT NULL DEFAULT 'UNCLASSIFIED'
    CHECK (risk_grade IN ('A', 'B', 'C', 'D', 'UNCLASSIFIED')),
  days_overdue INTEGER NOT NULL DEFAULT 0 CHECK (days_overdue >= 0),
  source_batch TEXT DEFAULT 'MANUAL',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_customers_ar_tenant_code UNIQUE (tenant_slug, customer_code)
);

CREATE INDEX IF NOT EXISTS idx_customers_ar_tenant_branch
  ON public.customers_ar (tenant_slug, branch_id);
CREATE INDEX IF NOT EXISTS idx_customers_ar_phone
  ON public.customers_ar (tenant_slug, phone_normalized);
CREATE INDEX IF NOT EXISTS idx_customers_ar_balance
  ON public.customers_ar (tenant_slug, current_balance);
CREATE INDEX IF NOT EXISTS idx_customers_ar_risk
  ON public.customers_ar (tenant_slug, risk_grade, is_credit_blocked);

CREATE OR REPLACE FUNCTION public.trg_customers_ar_prepare()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.tenant_slug := lower(btrim(COALESCE(NEW.tenant_slug, '')));
  IF NEW.tenant_slug = '' THEN
    RAISE EXCEPTION 'tenant_slug إجباري في جدول customers_ar';
  END IF;

  IF NEW.customer_code IS NULL OR btrim(NEW.customer_code) = '' THEN
    NEW.customer_code := public.generate_medo_ar_code(NEW.tenant_slug);
  END IF;

  NEW.phone_normalized := public.normalize_yemeni_phone(COALESCE(NULLIF(btrim(NEW.phone_normalized), ''), NEW.phone_raw));
  NEW.name_ar := btrim(COALESCE(NEW.name_ar, ''));
  NEW.name_en := btrim(COALESCE(NEW.name_en, ''));
  NEW.address := btrim(COALESCE(NEW.address, ''));
  IF TG_OP = 'INSERT' AND NEW.current_balance IS NULL THEN
    NEW.current_balance := COALESCE(NEW.opening_balance, 0);
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS before_customers_ar_write ON public.customers_ar;
CREATE TRIGGER before_customers_ar_write
  BEFORE INSERT OR UPDATE ON public.customers_ar
  FOR EACH ROW EXECUTE FUNCTION public.trg_customers_ar_prepare();

-- 2. جدول حالات التحصيل وتصنيف المخاطر (collection_cases)
CREATE TABLE IF NOT EXISTS public.collection_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  customer_id UUID NOT NULL REFERENCES public.customers_ar(id) ON DELETE CASCADE,
  risk_grade TEXT NOT NULL DEFAULT 'UNCLASSIFIED'
    CHECK (risk_grade IN ('A', 'B', 'C', 'D', 'UNCLASSIFIED')),
  days_overdue INTEGER NOT NULL DEFAULT 0 CHECK (days_overdue >= 0),
  outstanding_amount NUMERIC(18, 2) NOT NULL DEFAULT 0,
  follow_up_date DATE,
  last_message_template TEXT
    CHECK (
      last_message_template IS NULL OR last_message_template IN (
        'FIRM_REMINDER',
        'CONDITIONAL_SCHEDULE',
        'BARTER_OFFER',
        'CASH_DISCOUNT',
        'FINAL_NOTICE'
      )
    ),
  last_contact_at TIMESTAMPTZ,
  case_status TEXT NOT NULL DEFAULT 'OPEN'
    CHECK (case_status IN ('OPEN', 'PROMISED', 'BARTER_PENDING', 'DOUBTFUL', 'CLOSED', 'WRITTEN_OFF')),
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_collection_cases_tenant_customer UNIQUE (tenant_slug, customer_id)
);

CREATE INDEX IF NOT EXISTS idx_collection_cases_tenant_branch
  ON public.collection_cases (tenant_slug, branch_id, risk_grade);
CREATE INDEX IF NOT EXISTS idx_collection_cases_followup
  ON public.collection_cases (tenant_slug, follow_up_date);

-- 3. جدول المقايضات العينية (barter_settlements)
CREATE TABLE IF NOT EXISTS public.barter_settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  customer_id UUID NOT NULL REFERENCES public.customers_ar(id) ON DELETE RESTRICT,
  asset_type TEXT NOT NULL
    CHECK (asset_type IN ('VEHICLE', 'REAL_ESTATE_SHARE', 'CROP', 'INVENTORY_RETURN')),
  asset_description TEXT NOT NULL,
  fair_value NUMERIC(18, 2) NOT NULL CHECK (fair_value > 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'USD')),
  exchange_rate NUMERIC(18, 6) NOT NULL DEFAULT 1 CHECK (exchange_rate > 0),
  yer_equivalent NUMERIC(18, 2) NOT NULL CHECK (yer_equivalent > 0),
  status TEXT NOT NULL DEFAULT 'POSTED'
    CHECK (status IN ('DRAFT', 'APPROVED', 'POSTED', 'REJECTED')),
  idempotency_key TEXT,
  posted_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_barter_tenant_idempotency UNIQUE (tenant_slug, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_barter_settlements_tenant_branch
  ON public.barter_settlements (tenant_slug, branch_id, customer_id);

-- 4. سجل التدقيق للقيود المزدوجة لاسترداد الذمم (ar_recovery_ledger)
CREATE TABLE IF NOT EXISTS public.ar_recovery_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  customer_id UUID NOT NULL REFERENCES public.customers_ar(id) ON DELETE RESTRICT,
  entry_ref TEXT NOT NULL,
  settlement_type TEXT NOT NULL
    CHECK (settlement_type IN ('CASH_PAYMENT', 'SETTLEMENT_DISCOUNT', 'BARTER', 'DOUBTFUL_DEBT', 'WRITE_OFF')),
  debit_account_code TEXT NOT NULL,
  credit_account_code TEXT NOT NULL,
  debit_amount NUMERIC(18, 2) NOT NULL CHECK (debit_amount >= 0),
  credit_amount NUMERIC(18, 2) NOT NULL CHECK (credit_amount >= 0),
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 15),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'USD')),
  exchange_rate NUMERIC(18, 6) NOT NULL DEFAULT 1 CHECK (exchange_rate > 0),
  barter_settlement_id UUID REFERENCES public.barter_settlements(id) ON DELETE SET NULL,
  idempotency_key TEXT,
  notes TEXT DEFAULT '',
  posted_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ar_recovery_balanced CHECK (debit_amount = credit_amount),
  CONSTRAINT uq_ar_recovery_idempotency UNIQUE (tenant_slug, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_ar_recovery_ledger_tenant_branch
  ON public.ar_recovery_ledger (tenant_slug, branch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ar_recovery_ledger_customer
  ON public.ar_recovery_ledger (tenant_slug, customer_id);

-- 5. مركز ربحية مستقل لجسر دخل الذكاء الاصطناعي (توزيع آلي 50/20/20/10)
CREATE TABLE IF NOT EXISTS public.ai_income_bridge_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  profit_center_code TEXT NOT NULL DEFAULT 'PC-AI-BRIDGE',
  entry_title TEXT NOT NULL,
  gross_amount NUMERIC(18, 2) NOT NULL CHECK (gross_amount > 0),
  currency TEXT NOT NULL DEFAULT 'YER' CHECK (currency IN ('YER', 'SAR', 'USD')),
  debt_repayment_50 NUMERIC(18, 2) NOT NULL,
  energy_internet_20 NUMERIC(18, 2) NOT NULL,
  emergency_reserve_20 NUMERIC(18, 2) NOT NULL,
  growth_marketing_10 NUMERIC(18, 2) NOT NULL,
  notes TEXT DEFAULT '',
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_ai_bridge_exact_split CHECK (
    round(debt_repayment_50 + energy_internet_20 + emergency_reserve_20 + growth_marketing_10, 2) = round(gross_amount, 2)
  )
);

CREATE INDEX IF NOT EXISTS idx_ai_bridge_tenant_branch
  ON public.ai_income_bridge_allocations (tenant_slug, branch_id, created_at DESC);

-- 6. تفعيل RLS وعزل tenant_slug و branch_id
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'customers_ar',
    'collection_cases',
    'barter_settlements',
    'ar_recovery_ledger',
    'ai_income_bridge_allocations'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND policyname = tbl || '_tenant_branch_rls'
    ) THEN
      EXECUTE format(
        $pol$
        CREATE POLICY %I ON public.%I
          FOR ALL
          USING (
            tenant_slug = COALESCE(
              NULLIF(current_setting('app.current_tenant', true), ''),
              NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
              tenant_slug
            )
            AND (
              COALESCE(
                NULLIF(current_setting('app.current_branch', true), ''),
                NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'branch_id', '')
              ) IS NULL
              OR branch_id IS NULL
              OR branch_id = COALESCE(
                NULLIF(current_setting('app.current_branch', true), ''),
                NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'branch_id', '')
              )
            )
          )
          WITH CHECK (
            tenant_slug IS NOT NULL AND length(btrim(tenant_slug)) > 0
            AND tenant_slug = COALESCE(
              NULLIF(current_setting('app.current_tenant', true), ''),
              NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
              tenant_slug
            )
          );
        $pol$,
        tbl || '_tenant_branch_rls',
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- 7. RPC ذري: post_ar_recovery_settlement()
CREATE OR REPLACE FUNCTION public.post_ar_recovery_settlement(
  p_tenant_slug TEXT,
  p_branch_id TEXT,
  p_customer_id UUID,
  p_settlement_type TEXT,
  p_amount NUMERIC,
  p_discount_percent NUMERIC DEFAULT 0,
  p_currency TEXT DEFAULT 'YER',
  p_exchange_rate NUMERIC DEFAULT 1,
  p_barter_asset_type TEXT DEFAULT NULL,
  p_barter_description TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT '',
  p_idempotency_key TEXT DEFAULT NULL,
  p_posted_by TEXT DEFAULT 'SYSTEM'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slug TEXT := lower(btrim(COALESCE(p_tenant_slug, '')));
  v_currency TEXT := upper(btrim(COALESCE(p_currency, 'YER')));
  v_rate NUMERIC(18, 6) := COALESCE(p_exchange_rate, 1);
  v_discount_pct NUMERIC(5, 2) := COALESCE(p_discount_percent, 0);
  v_amount_yer NUMERIC(18, 2);
  v_discount_yer NUMERIC(18, 2) := 0;
  v_customer RECORD;
  v_existing RECORD;
  v_barter_id UUID := NULL;
  v_entry_ref TEXT;
  v_debit_acc TEXT;
  v_credit_acc TEXT := '1120';
  v_new_balance NUMERIC(18, 2);
  v_ledger_id UUID;
BEGIN
  IF v_slug = '' THEN
    RAISE EXCEPTION 'معرّف المنشأة tenant_slug مطلوب';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'مرفوض: لا يُسمح بقيم سالبة أو صفرية في التسوية (المبلغ المُدخل: %)', p_amount;
  END IF;
  IF v_discount_pct < 0 OR v_discount_pct > 15 THEN
    RAISE EXCEPTION 'مرفوض: نسبة خصم التسوية يجب أن تكون بين 0%% و15%% فقط (المُدخل: %%)', v_discount_pct;
  END IF;
  IF v_rate <= 0 THEN
    RAISE EXCEPTION 'مرفوض: سعر الصرف يجب أن يكون أكبر من الصفر';
  END IF;
  IF v_currency NOT IN ('YER', 'SAR', 'USD') THEN
    RAISE EXCEPTION 'مرفوض: العملة غير مدعومة (%). المسموح: YER, SAR, USD', v_currency;
  END IF;
  IF p_settlement_type NOT IN ('CASH_PAYMENT', 'SETTLEMENT_DISCOUNT', 'BARTER', 'DOUBTFUL_DEBT', 'WRITE_OFF') THEN
    RAISE EXCEPTION 'مرفوض: نوع التسوية غير صالح (%)', p_settlement_type;
  END IF;

  IF p_idempotency_key IS NOT NULL AND btrim(p_idempotency_key) <> '' THEN
    SELECT * INTO v_existing
    FROM public.ar_recovery_ledger
    WHERE tenant_slug = v_slug
      AND idempotency_key = btrim(p_idempotency_key)
    LIMIT 1;

    IF FOUND THEN
      SELECT current_balance INTO v_new_balance
      FROM public.customers_ar
      WHERE id = v_existing.customer_id AND tenant_slug = v_slug;

      RETURN jsonb_build_object(
        'success', TRUE,
        'already_exists', TRUE,
        'ledger_id', v_existing.id,
        'entry_ref', v_existing.entry_ref,
        'new_balance', v_new_balance
      );
    END IF;
  END IF;

  SELECT * INTO v_customer
  FROM public.customers_ar
  WHERE id = p_customer_id
    AND tenant_slug = v_slug
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'العميل غير موجود ضمن المنشأة المحددة (%)', v_slug;
  END IF;

  v_amount_yer := round(p_amount * v_rate, 2);
  v_entry_ref := 'AR-REC-' || to_char(NOW(), 'YYYYMMDDHH24MISS') || '-' || substr(gen_random_uuid()::text, 1, 6);

  IF p_settlement_type = 'CASH_PAYMENT' THEN
    v_debit_acc := '1110';
  ELSIF p_settlement_type = 'SETTLEMENT_DISCOUNT' THEN
    v_debit_acc := '5190';
  ELSIF p_settlement_type = 'BARTER' THEN
    IF p_barter_asset_type IS NULL OR p_barter_asset_type NOT IN ('VEHICLE', 'REAL_ESTATE_SHARE', 'CROP', 'INVENTORY_RETURN') THEN
      RAISE EXCEPTION 'مرفوض: يجب تحديد نوع الأصل العيني للمقايضة';
    END IF;
    v_debit_acc := CASE p_barter_asset_type
      WHEN 'INVENTORY_RETURN' THEN '1140'
      ELSE '1210'
    END;

    INSERT INTO public.barter_settlements (
      tenant_slug, branch_id, customer_id, asset_type, asset_description,
      fair_value, currency, exchange_rate, yer_equivalent, status, idempotency_key, posted_by
    ) VALUES (
      v_slug,
      COALESCE(NULLIF(btrim(p_branch_id), ''), v_customer.branch_id),
      v_customer.id,
      p_barter_asset_type,
      COALESCE(NULLIF(btrim(p_barter_description), ''), 'مقايضة عينية لتسوية ذمة'),
      p_amount,
      v_currency,
      v_rate,
      v_amount_yer,
      'POSTED',
      NULLIF(btrim(p_idempotency_key), ''),
      p_posted_by
    )
    RETURNING id INTO v_barter_id;
  ELSIF p_settlement_type = 'DOUBTFUL_DEBT' THEN
    v_debit_acc := '1125';
  ELSE
    v_debit_acc := '5290';
  END IF;

  INSERT INTO public.ar_recovery_ledger (
    tenant_slug, branch_id, customer_id, entry_ref, settlement_type,
    debit_account_code, credit_account_code, debit_amount, credit_amount,
    discount_percent, currency, exchange_rate, barter_settlement_id,
    idempotency_key, notes, posted_by
  ) VALUES (
    v_slug,
    COALESCE(NULLIF(btrim(p_branch_id), ''), v_customer.branch_id),
    v_customer.id,
    v_entry_ref,
    p_settlement_type,
    v_debit_acc,
    v_credit_acc,
    v_amount_yer,
    v_amount_yer,
    v_discount_pct,
    v_currency,
    v_rate,
    v_barter_id,
    NULLIF(btrim(p_idempotency_key), ''),
    COALESCE(p_notes, ''),
    p_posted_by
  )
  RETURNING id INTO v_ledger_id;

  IF p_settlement_type = 'CASH_PAYMENT' AND v_discount_pct > 0 THEN
    v_discount_yer := round(v_amount_yer * (v_discount_pct / 100.0), 2);
    IF v_discount_yer > 0 THEN
      INSERT INTO public.ar_recovery_ledger (
        tenant_slug, branch_id, customer_id, entry_ref, settlement_type,
        debit_account_code, credit_account_code, debit_amount, credit_amount,
        discount_percent, currency, exchange_rate,
        idempotency_key, notes, posted_by
      ) VALUES (
        v_slug,
        COALESCE(NULLIF(btrim(p_branch_id), ''), v_customer.branch_id),
        v_customer.id,
        v_entry_ref || '-DISC',
        'SETTLEMENT_DISCOUNT',
        '5190',
        '1120',
        v_discount_yer,
        v_discount_yer,
        v_discount_pct,
        v_currency,
        v_rate,
        CASE WHEN NULLIF(btrim(p_idempotency_key), '') IS NOT NULL THEN btrim(p_idempotency_key) || '-DISC' ELSE NULL END,
        'خصم تسوية تلقائي بنسبة ' || v_discount_pct || '%',
        p_posted_by
      );
    END IF;
  END IF;

  IF p_settlement_type = 'DOUBTFUL_DEBT' THEN
    v_new_balance := v_customer.current_balance;
  ELSE
    v_new_balance := round(v_customer.current_balance - v_amount_yer - v_discount_yer, 2);
    UPDATE public.customers_ar
    SET current_balance = v_new_balance,
        updated_at = NOW()
    WHERE id = v_customer.id
      AND tenant_slug = v_slug;
  END IF;

  INSERT INTO public.collection_cases (
    tenant_slug, branch_id, customer_id, risk_grade, days_overdue,
    outstanding_amount, case_status, last_contact_at, notes
  ) VALUES (
    v_slug,
    COALESCE(NULLIF(btrim(p_branch_id), ''), v_customer.branch_id),
    v_customer.id,
    v_customer.risk_grade,
    v_customer.days_overdue,
    v_new_balance,
    CASE
      WHEN p_settlement_type = 'WRITE_OFF' THEN 'WRITTEN_OFF'
      WHEN p_settlement_type = 'DOUBTFUL_DEBT' THEN 'DOUBTFUL'
      WHEN v_new_balance <= 0 THEN 'CLOSED'
      ELSE 'OPEN'
    END,
    NOW(),
    COALESCE(p_notes, '')
  )
  ON CONFLICT (tenant_slug, customer_id)
  DO UPDATE SET
    outstanding_amount = EXCLUDED.outstanding_amount,
    case_status = EXCLUDED.case_status,
    last_contact_at = NOW(),
    notes = CASE WHEN btrim(EXCLUDED.notes) <> '' THEN EXCLUDED.notes ELSE public.collection_cases.notes END,
    updated_at = NOW();

  RETURN jsonb_build_object(
    'success', TRUE,
    'already_exists', FALSE,
    'ledger_id', v_ledger_id,
    'barter_settlement_id', v_barter_id,
    'entry_ref', v_entry_ref,
    'amount_yer', v_amount_yer,
    'discount_yer', v_discount_yer,
    'previous_balance', v_customer.current_balance,
    'new_balance', v_new_balance
  );
END;
$$;

-- 8. RPC ذري: توزيع دخل الذكاء الاصطناعي بنسبة 50/20/20/10
CREATE OR REPLACE FUNCTION public.record_ai_income_bridge_entry(
  p_tenant_slug TEXT,
  p_branch_id TEXT,
  p_entry_title TEXT,
  p_gross_amount NUMERIC,
  p_currency TEXT DEFAULT 'YER',
  p_notes TEXT DEFAULT '',
  p_created_by TEXT DEFAULT 'SYSTEM'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slug TEXT := lower(btrim(COALESCE(p_tenant_slug, '')));
  v_gross NUMERIC(18, 2) := round(COALESCE(p_gross_amount, 0), 2);
  v_debt NUMERIC(18, 2);
  v_energy NUMERIC(18, 2);
  v_emergency NUMERIC(18, 2);
  v_growth NUMERIC(18, 2);
  v_id UUID;
BEGIN
  IF v_slug = '' THEN
    RAISE EXCEPTION 'tenant_slug مطلوب';
  END IF;
  IF v_gross <= 0 THEN
    RAISE EXCEPTION 'مبلغ دخل الذكاء الاصطناعي يجب أن يكون أكبر من الصفر';
  END IF;

  v_debt := round(v_gross * 0.50, 2);
  v_energy := round(v_gross * 0.20, 2);
  v_emergency := round(v_gross * 0.20, 2);
  v_growth := round(v_gross - v_debt - v_energy - v_emergency, 2);

  INSERT INTO public.ai_income_bridge_allocations (
    tenant_slug, branch_id, profit_center_code, entry_title, gross_amount,
    currency, debt_repayment_50, energy_internet_20, emergency_reserve_20, growth_marketing_10,
    notes, created_by
  ) VALUES (
    v_slug, NULLIF(btrim(p_branch_id), ''), 'PC-AI-BRIDGE',
    COALESCE(NULLIF(btrim(p_entry_title), ''), 'دخل جسر الذكاء الاصطناعي'),
    v_gross, upper(btrim(COALESCE(p_currency, 'YER'))),
    v_debt, v_energy, v_emergency, v_growth,
    COALESCE(p_notes, ''), p_created_by
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'success', TRUE,
    'id', v_id,
    'gross_amount', v_gross,
    'debt_repayment_50', v_debt,
    'energy_internet_20', v_energy,
    'emergency_reserve_20', v_emergency,
    'growth_marketing_10', v_growth
  );
END;
$$;
