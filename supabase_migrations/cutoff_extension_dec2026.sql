-- =====================================================================
-- تمديد فترة الإقفال الميلادي (ديسمبر 2026) بأثر رجعي
-- المنشأة: bdrzyad-wshrkah-almthdh-40 | المالك: بدر عايض محمد زياد
-- تاريخ القرار: 2027-01-01
-- =====================================================================

-- 1) فحص وجود سنة 2026 في partnership_fiscal_years (إن لم توجد → أنشئها status='open')
SELECT id, tenant_slug, fiscal_year, status, notes
FROM public.partnership_fiscal_years
WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
  AND fiscal_year = 2026;

INSERT INTO public.partnership_fiscal_years (
  tenant_slug,
  fiscal_year,
  status,
  share_value,
  salary_expense,
  rent_expense,
  management_fee_percent,
  management_fee_amount,
  opening_retained_earnings,
  net_profit,
  closing_retained_earnings,
  notes
)
SELECT
  'bdrzyad-wshrkah-almthdh-40',
  2026,
  'open',
  5000000,
  3600000,
  300000,
  10,
  0,
  0,
  0,
  0,
  'قرار المالك (2027-01-01): اعتماد 01-10 يناير 2027 امتداداً لـ 21-31 ديسمبر 2026 — بأثر رجعي — لأغراض الإقفال الميلادي والجرد الفعلي وتصحيح الحسابات.'
WHERE NOT EXISTS (
  SELECT 1
  FROM public.partnership_fiscal_years
  WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
    AND fiscal_year = 2026
);

-- SELECT تحقق بعد الخطوة 1
SELECT id, tenant_slug, fiscal_year, status, notes
FROM public.partnership_fiscal_years
WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
  AND fiscal_year = 2026;


-- 2) تحديث notes لسنة 2026 بالنص المعتمد (مع بقاء status='open')
UPDATE public.partnership_fiscal_years
SET
  notes = 'قرار المالك (2027-01-01): اعتماد 01-10 يناير 2027 امتداداً لـ 21-31 ديسمبر 2026 — بأثر رجعي — لأغراض الإقفال الميلادي والجرد الفعلي وتصحيح الحسابات.',
  status = 'open'
WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
  AND fiscal_year = 2026;

-- SELECT تحقق بعد الخطوة 2
SELECT id, tenant_slug, fiscal_year, status, notes
FROM public.partnership_fiscal_years
WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
  AND fiscal_year = 2026;


-- 3) تسجيل القرار في audit_logs (وضمان وجود عمود description إن لزم)
ALTER TABLE IF EXISTS public.audit_logs
  ADD COLUMN IF NOT EXISTS description TEXT;

INSERT INTO public.audit_logs (
  tenant_slug,
  action,
  provider,
  status,
  description,
  details,
  created_at
)
SELECT
  'bdrzyad-wshrkah-almthdh-40',
  'CUTOFF_EXTENSION',
  'OWNER_DECISION',
  'SUCCESS',
  'تمديد فترة الإقفال الميلادي — 01-10 يناير 2027 = 21-31 ديسمبر 2026',
  'قرار المالك (بدر عايض محمد زياد) بتاريخ 2027-01-01: اعتماد 01-10 يناير 2027 امتداداً لـ 21-31 ديسمبر 2026 بأثر رجعي.',
  '2027-01-01T00:00:00Z'::timestamptz
WHERE NOT EXISTS (
  SELECT 1
  FROM public.audit_logs
  WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
    AND action = 'CUTOFF_EXTENSION'
    AND created_at::date = DATE '2027-01-01'
);

-- SELECT تحقق بعد الخطوة 3
SELECT id, tenant_slug, action, description, details, status, created_at
FROM public.audit_logs
WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
  AND action = 'CUTOFF_EXTENSION'
ORDER BY created_at DESC;


-- 4) توثيق الجرد الفعلي في جدول inventory (العدّ 01-10 يناير 2027 = جرد 31-12-2026)
ALTER TABLE IF EXISTS public.inventory
  ADD COLUMN IF NOT EXISTS notes TEXT;

UPDATE public.inventory
SET notes = CONCAT(
  COALESCE(NULLIF(TRIM(notes), '') || ' | ', ''),
  'جرد فعلي بتاريخ العدّ 01-10 يناير 2027 — يُعتمد كجرد ختامي لتاريخ 31-12-2026 (قرار المالك 2027-01-01)'
)
WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
  AND COALESCE(notes, '') NOT LIKE '%31-12-2026%';

-- SELECT تحقق بعد الخطوة 4
SELECT id, tenant_slug, name, quantity, cost_price, notes, updated_at
FROM public.inventory
WHERE tenant_slug = 'bdrzyad-wshrkah-almthdh-40'
LIMIT 20;
