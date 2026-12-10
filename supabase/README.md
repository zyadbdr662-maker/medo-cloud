# دوال Supabase Edge Functions لمنظومة MeDo ERP

## 1. دالة إنشاء المنشأة: `create-tenant`
المسار: `supabase/functions/create-tenant/index.ts`

### ما تقوم به الدالة:
1. إنشاء حساب مدير المنشأة في `Supabase Auth` وتأكيد بريده الإلكتروني مباشرة.
2. إنشاء سجل الاشتراك في جدول `subscriptions` باستخدام `insert` فقط وتجنب أخطاء `42P10`.
3. ربط المدير في جدول `tenant_users` بدور `SYSTEM_ADMIN` باستخدام `insert` فقط.
4. تفعيل وضع `persistSession: false` لمنع أي تداخل في الجلسات مع خادم Deno.
5. تمرير تفاصيل الخطأ بدقة متناهية (`code`, `details`, `step`).

### طريقة النشر (Deployment):
```bash
# تسجيل الدخول إلى Supabase
supabase login

# ربط المشروع
supabase link --project-ref <YOUR_PROJECT_REF>

# نشر دالة إنشاء المنشأة
supabase functions deploy create-tenant --no-verify-jwt

# نشر دالة إضافة أعضاء الفريق
supabase functions deploy add-team-member --no-verify-jwt
```

أو يمكنك نسخ الكود الموجود في `supabase/functions/create-tenant/index.ts` مباشرة ولصقه في لوحة تحكم Supabase تحت تبويب **Edge Functions > create-tenant**.
