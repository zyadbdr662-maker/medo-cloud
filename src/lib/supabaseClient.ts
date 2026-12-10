import { createClient } from "@supabase/supabase-js";

/**
 * ============================================================
 * 📁 الملف: src/lib/supabaseClient.ts
 * الوظيفة: إعداد عميل Supabase لإدارة اشتراكات المنظومة السحابية (MeDo ERP SaaS)
 * ============================================================
 */

// استخراج المتغيرات البيئية مع توفير روابط بديلة آمنة لتفادي انهيار التطبيق
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://medo-erp-saas-db.supabase.co";

const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder_anon_key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
