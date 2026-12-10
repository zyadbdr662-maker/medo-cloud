-- =========================================================================
-- MeDo ERP Marketing CMS & SaaS Portal Database Schema (SAP Fiori / S/4HANA Theme)
-- =========================================================================

-- 1. Marketing Content (Key-Value general store)
CREATE TABLE IF NOT EXISTS marketing_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key VARCHAR(255) UNIQUE NOT NULL,
  value_ar TEXT NOT NULL,
  value_en TEXT,
  category VARCHAR(100) DEFAULT 'general',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  updated_by VARCHAR(255)
);

-- 2. Marketing Sections (Home sections, features, testimonials)
CREATE TABLE IF NOT EXISTS marketing_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key VARCHAR(100) UNIQUE NOT NULL,
  title_ar VARCHAR(255) NOT NULL,
  title_en VARCHAR(255),
  content_ar TEXT,
  content_en TEXT,
  image_url TEXT,
  display_order INT DEFAULT 0,
  is_visible BOOLEAN DEFAULT TRUE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Marketing Pages (About, Privacy, Terms, Custom Landing Pages)
CREATE TABLE IF NOT EXISTS marketing_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(255) UNIQUE NOT NULL,
  title_ar VARCHAR(255) NOT NULL,
  title_en VARCHAR(255),
  content_ar TEXT,
  content_en TEXT,
  meta_title_ar VARCHAR(255),
  meta_title_en VARCHAR(255),
  meta_desc_ar TEXT,
  meta_desc_en TEXT,
  og_image TEXT,
  is_published BOOLEAN DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Marketing Announcements (Top banner alerts)
CREATE TABLE IF NOT EXISTS marketing_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_ar TEXT NOT NULL,
  message_en TEXT,
  link_url TEXT,
  bg_color VARCHAR(50) DEFAULT '#C9A227',
  text_color VARCHAR(50) DEFAULT '#0A192F',
  is_active BOOLEAN DEFAULT TRUE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  display_order INT DEFAULT 0
);

-- 5. Marketing Versions (Draft-Preview-Publish version history & rollback)
CREATE TABLE IF NOT EXISTS marketing_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(100) NOT NULL, -- e.g., 'page', 'section', 'content'
  entity_id VARCHAR(255) NOT NULL,
  version_number INT NOT NULL,
  snapshot JSONB NOT NULL,
  status VARCHAR(50) DEFAULT 'DRAFT', -- DRAFT, PREVIEWED, PUBLISHED, ARCHIVED
  created_by VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Marketing Analytics Events (Visitor traffic & lead actions)
CREATE TABLE IF NOT EXISTS marketing_analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(100) NOT NULL, -- page_view, click_cta, submit_lead
  page_slug VARCHAR(255),
  ip_hash VARCHAR(255),
  country VARCHAR(100),
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Marketing SEO Settings (General meta & tracking IDs)
CREATE TABLE IF NOT EXISTS marketing_seo_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key VARCHAR(100) UNIQUE NOT NULL,
  setting_value TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =========================================================================
-- Enable Row Level Security (RLS)
-- =========================================================================
ALTER TABLE marketing_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_seo_settings ENABLE ROW LEVEL SECURITY;

-- =========================================================================
-- RLS Policies: Public read, Authenticated/SuperAdmin write
-- =========================================================================
CREATE POLICY "Public read marketing_content" ON marketing_content FOR SELECT USING (true);
CREATE POLICY "Auth write marketing_content" ON marketing_content FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Public read marketing_sections" ON marketing_sections FOR SELECT USING (true);
CREATE POLICY "Auth write marketing_sections" ON marketing_sections FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Public read marketing_pages" ON marketing_pages FOR SELECT USING (is_published = true OR auth.role() = 'authenticated');
CREATE POLICY "Auth write marketing_pages" ON marketing_pages FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Public read marketing_announcements" ON marketing_announcements FOR SELECT USING (is_active = true);
CREATE POLICY "Auth write marketing_announcements" ON marketing_announcements FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Auth read marketing_versions" ON marketing_versions FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Auth write marketing_versions" ON marketing_versions FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Public insert analytics" ON marketing_analytics_events FOR INSERT WITH CHECK (true);
CREATE POLICY "Auth read analytics" ON marketing_analytics_events FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Public read seo" ON marketing_seo_settings FOR SELECT USING (true);
CREATE POLICY "Auth write seo" ON marketing_seo_settings FOR ALL USING (auth.role() = 'authenticated');

-- =========================================================================
-- Initial Seed Data (Extracted from SaaSMarketingPortal.tsx)
-- =========================================================================
INSERT INTO marketing_content (key, value_ar, value_en, category) VALUES
('hero_title', 'نظام MeDo ERP — الموثوقية المؤسسية لعصر S/4HANA', 'MeDo ERP — Enterprise Reliability for S/4HANA Era', 'hero'),
('hero_subtitle', 'نظام تخطيط موارد المؤسسات المتكامل المخصص لأسواق الشرق الأوسط، والمصمم خصيصاً على معايير SAP Fiori لتجربة مستخدم فائقة السرعة.', 'The integrated enterprise resource planning system tailored for Middle East markets, built specifically on SAP Fiori standards for lightning-fast UX.', 'hero'),
('hero_cta_primary', 'ابدأ التجربة المجانية الآن', 'Start Free Trial Now', 'hero'),
('hero_cta_secondary', 'طلب عرض توضيحي خاص', 'Request Private Demo', 'hero')
ON CONFLICT (key) DO UPDATE SET value_ar = EXCLUDED.value_ar, value_en = EXCLUDED.value_en;

INSERT INTO marketing_sections (section_key, title_ar, title_en, content_ar, content_en, display_order) VALUES
('features_main', 'المميزات المؤسسية المتكاملة', 'Integrated Enterprise Features', 'إدارة مالية، مخزون، مبيعات، مشتروات، وأصول ثابتة بمعايير محاسبية دولية ومحلية.', 'Financial management, inventory, sales, purchases, and fixed assets with international and local accounting standards.', 1),
('fiori_design', 'واجهة SAP Fiori Dark Mode', 'SAP Fiori Dark Mode Interface', 'تصميم داكن فاخر يقلل إجهاد العين ويوفر سرعة فائقة في إنجاز العمليات اليومية.', 'Luxurious dark design that reduces eye strain and provides lightning speed in daily operations.', 2)
ON CONFLICT (section_key) DO UPDATE SET title_ar = EXCLUDED.title_ar, content_ar = EXCLUDED.content_ar;

INSERT INTO marketing_announcements (message_ar, message_en, is_active, display_order) VALUES
('🎉 إطلاق الإصدار 4.2 من نظام MeDo ERP مع دعم S/4HANA الكامل وتحديثات SAP Fiori.', '🎉 MeDo ERP v4.2 released with full S/4HANA support and SAP Fiori updates.', true, 1)
ON CONFLICT DO NOTHING;
