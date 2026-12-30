-- =====================================================================
-- جداول إدارة أحداث رأس المال والشركاء + تقارير الأداء المؤسسية (AI)
-- العزل الإلزامي عبر tenant_slug
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.partnership_partner_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('ADD', 'SEPARATION', 'DEATH', 'SALE', 'CAPITAL_INCREASE')),
  partner_name TEXT,
  event_date DATE,
  details JSONB,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ppe_tenant_date
  ON public.partnership_partner_events (tenant_slug, event_date DESC);

CREATE TABLE IF NOT EXISTS public.partnership_performance_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  fiscal_year INTEGER NOT NULL,
  period TEXT,
  report_type TEXT,
  data JSONB,
  ai_summary TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ppr_tenant_year
  ON public.partnership_performance_reports (tenant_slug, fiscal_year DESC);

ALTER TABLE public.partnership_partner_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partnership_performance_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "partnership_partner_events_tenant_isolation_select" ON public.partnership_partner_events;
CREATE POLICY "partnership_partner_events_tenant_isolation_select"
  ON public.partnership_partner_events FOR SELECT
  USING (tenant_slug = COALESCE(current_setting('request.jwt.claims', true)::jsonb->>'tenant_slug', tenant_slug));

DROP POLICY IF EXISTS "partnership_partner_events_tenant_isolation_write" ON public.partnership_partner_events;
CREATE POLICY "partnership_partner_events_tenant_isolation_write"
  ON public.partnership_partner_events FOR ALL
  USING (tenant_slug = COALESCE(current_setting('request.jwt.claims', true)::jsonb->>'tenant_slug', tenant_slug))
  WITH CHECK (tenant_slug = COALESCE(current_setting('request.jwt.claims', true)::jsonb->>'tenant_slug', tenant_slug));

DROP POLICY IF EXISTS "partnership_performance_reports_tenant_isolation_select" ON public.partnership_performance_reports;
CREATE POLICY "partnership_performance_reports_tenant_isolation_select"
  ON public.partnership_performance_reports FOR SELECT
  USING (tenant_slug = COALESCE(current_setting('request.jwt.claims', true)::jsonb->>'tenant_slug', tenant_slug));

DROP POLICY IF EXISTS "partnership_performance_reports_tenant_isolation_write" ON public.partnership_performance_reports;
CREATE POLICY "partnership_performance_reports_tenant_isolation_write"
  ON public.partnership_performance_reports FOR ALL
  USING (tenant_slug = COALESCE(current_setting('request.jwt.claims', true)::jsonb->>'tenant_slug', tenant_slug))
  WITH CHECK (tenant_slug = COALESCE(current_setting('request.jwt.claims', true)::jsonb->>'tenant_slug', tenant_slug));
