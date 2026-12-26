/**
 * ============================================================
 * 📁 الملف: src/data/sessionSummaryData.ts
 * الوظيفة: ملف ملخص جلسة العمل الدائم لبوابة المالك (11 قسماً)
 * ============================================================
 */

export const SESSION_SUMMARY_META = {
  title: "ملخص جلسة العمل — 26 ديسمبر 2026",
  date: "2026-12-26",
  author: "بدر عايض محمد زياد",
  version: "1.0",
};

export interface SessionSummarySection {
  id: number;
  icon: string;
  title: string;
  content: string;
  lineCount: number;
  preview: string;
}

export const SESSION_SUMMARY_MD: string = `# 📋 ملخص جلسة العمل — MeDo Cloud ERP
التاريخ: 26 ديسمبر 2026
المالك: بدر عايض محمد زياد
الإصدار: v1.0

---

## 1) المنتجات الخمسة المستقلة

| المنتج | المسار الرئيسي | الوصف |
| --- | --- | --- |
| النظام العام (MeDo Cloud ERP) | \`/\` | منظومة ERP شاملة للمحاسبة والمخزون والفروع والموارد البشرية |
| نظام التاجر المحترف | \`/pro-trader\` | مبيعات ومشتريات ومخزون ذكي وPOS + QR ونسخ BADR |
| نظام مزارع القات | \`/qat-farm\` | دورات القات (5 أنواع)، المياه، المدخلات، الديون، العمال، المبيعات |
| نظام الصيدليات | \`/pharmacy\` | إدارة الصيدليات والمخزون الدوائي والبيع المباشر |
| نظام الإنذار المدني | \`/civil-defense\` | البلاغات الميدانية والطوارئ والمنشآت الحيوية والعمل Offline |

---

## 2) التسجيل المستقل (SaaS)

- مسار التسجيل المستقل للأنظمة: \`/marketing/signup\`
- ربط نوع المنشأة بعمود \`entity_type\` لتمييز كل منتج عند التسجيل والتفعيل.
- قراءة الوحدات المسموحة (\`allowed_modules\`) والأسعار ديناميكياً من جدول \`plan_configurations\`.
- تحويل طلبات التسجيل الجديدة إلى بوابة المالك \`/owner?tab=app-distribution\` للمراجعة والاعتماد وتوزيع التطبيقات.
- إنشاء/تحديث سجلات المنشأة والوحدات في \`tenants\` و\`tenant_modules\` و\`store_publish_requests\` مع العزل التام بـ \`tenant_slug\`.

---

## 3) لوحة المالك (بوابة /owner)

- **طلبات التسجيل**: مراجعة طلبات المنشآت الجديدة وفرزها حسب \`entity_type\` وحالة الطلب.
- **اعتماد وتوزيع التطبيقات** (\`/owner?tab=app-distribution\`): إدارة طلبات النشر والتوزيع بـ 6 إجراءات أساسية (المعاينة، الاعتماد، الرفض، تفعيل الوحدات من \`plan_configurations\`، ربط روابط APK/PWA، وتحديث حالة الطلب).
- **المستخدمون والأدوار**: مزامنة المستخدمين والأدوار داخل المنشأة مع لوحة المالك.
- **دليل الإنذار المدني** (\`/owner?tab=owner-guide\`): دليل تشغيل واستخدام كامل قابل للفتح والتحرير والتنزيل.
- **ملخص جلسة العمل** (\`/owner?tab=session-summary\`): عرض، نسخ، تعديل مؤقت، تنزيل (.md / .txt / .html / .doc)، وطباعة A4 RTL.

---

## 4) PWA / APK للتطبيقات الخمسة

- ملفات Manifest الخمسة المستقلة داخل \`public/\`:
  - \`manifest_general.json\` — النظام العام
  - \`manifest_pro.json\` — التاجر المحترف
  - \`manifest_qat.json\` — مزارع القات
  - \`manifest_pharmacy.json\` — الصيدليات
  - \`manifest_civil.json\` — الإنذار المدني
- معرّفات حزم Android (APK / TWA) المسجلة في \`public/.well-known/assetlinks.json\`:
  - \`com.medo.cloud.general\`
  - \`com.medo.cloud.pharmacy\`
  - \`com.medo.cloud.qatfarmm\`
  - \`app.vercel.medo_erp_cloud.twa\`
- صفحات دليل بناء APK الخمسة داخل \`public/apk-build/\`:
  - \`/apk-build/general.html\`
  - \`/apk-build/pro_trader.html\`
  - \`/apk-build/qat_farm.html\`
  - \`/apk-build/pharmacy.html\`
  - \`/apk-build/civil_defense.html\`

---

## 5) الإصلاحات الحرجة المُنجزة

1. **إصلاح التمرير (Scroll Lock)**: إضافة تنظيف \`useEffect\` لإعادة \`document.body.style.overflow = ""\` و\`touchAction = ""\` عند إغلاق النوافذ مع \`overscroll-contain\`.
2. **عزل الجلسات والمنشآت**: تطبيق \`.eq("tenant_slug", activeSlug)\` في كافة الاستعلامات الجديدة وعدم الاعتماد على التخزين المحلي لبيانات v2.
3. **إصلاح زر المصروفات**: ضمان وجود \`type="button"\` واستدعاءات \`onClick={() => fn()}\` صريحة في كافة الأزرار.
4. **ربط \`journal_lines.tenant_slug\`**: التحقق من عزل سطور اليومية عند الانضمام والاستعلام لمنع تداخل المنشآت.
5. **توحيد \`PlanProvider\` والباقات**: الاعتماد على مصدر واحد للباقات والوحدات من \`plan_configurations\`.
6. **توحيد مفاتيح Supabase (معالجة Failed to fetch)**: قراءة \`VITE_SUPABASE_URL\` / \`NEXT_PUBLIC_SUPABASE_URL\` ومفاتيح \`ANON\` / \`PUBLISHABLE\` عبر \`sharedSupabaseClient\` في \`src/lib/supabaseClient.ts\` مع إظهار خطأ واضح (No Silent Failure).
7. **مزامنة \`tenant_users ↔ branch_users\`**: توحيد قراءة ومزامنة المستخدمين والأدوار بين الفروع والمنشأة ولوحة المالك.

---

## 6) توحيد الباقات والأسعار

المصدر المعتمد: جدول \`plan_configurations\` (مع القيم المرجعية في \`src/config/plans.ts\` و\`PricingPage.tsx\`):

| الباقة | السعر الشهري ($) | السعر السنوي ($) | النقاط الافتراضية | ملاحظات / الوحدات |
| --- | --- | --- | --- | --- |
| SHOP (باقة المحل) | 5$ | 50$ | 1,000 | فرع واحد، حتى 2 مستخدمين، مبيعات ومشتريات وعملاء وموردين |
| TRIAL (تجريبية 14 يوماً) | 0$ | 0$ | 1,000 | باقة المحل + المخزون والخزائن والبنوك والسندات |
| BASIC (الأساسية) | 25$ | 250$ | 2,500 | 5 مستخدمين، فرعان، شجرة الحسابات واليومية والقوائم المالية |
| PRO (الاحترافية) | 59$ | 590$ | 10,000 | 15 مستخدماً، 5 فروع، HR والرواتب والأصول ومراكز التكلفة |
| ENTERPRISE (المؤسسية) | 120$ | 1,200$ | 100,000 | وصول شامل: الشركاء، تعدد العملات، الفوترة الإلكترونية، الفروع المتقدمة |
| pro_trader_suite | 5$ | 50$ | 10,000 | نظام التاجر المحترف المستقل (\`/pro-trader\`) |
| qat_farming_suite | 5$ | 50$ | 8,000 | نظام مزارع القات المستقل (\`/qat-farm\`) |
| civil_defense_suite | 5$ | 50$ | 5,000 | نظام الإنذار المدني المستقل (\`/civil-defense\`) |

*(بالإضافة إلى باقات الصيدليات في \`PricingPage\`: التأسيسية 29$ / 2,500 نقطة، الاحترافية 79$ / 10,000 نقطة، المؤسسية 199$ / 100,000 نقطة.)*

---

## 7) الشراكة والموقف المالي 2022–2026

- **إجمالي الأسهم**: \`7.5\` سهم (9 شركاء مسجلين في وحدة الشراكة — يُحمَّلون ديناميكياً من جدول \`partnership_partners\` مع \`tenant_slug\`).
- **تطور قيمة السهم**: \`2022 = 1,700,000\` ر.ي | \`2023–2024 = 4,000,000\` ر.ي | \`2025–2026 = 5,000,000\` ر.ي.
- **رأس مال التأسيس (2022)**: \`5,100,000\` ر.ي (3 أسهم × 1,700,000 ر.ي).
- **رواتب الشريك بدر السنوية (إجمالي 11,900,000 ر.ي)**:
  - \`2022\`: \`1,100,000\` ر.ي
  - \`2023\`: \`1,800,000\` ر.ي
  - \`2024\`: \`2,400,000\` ر.ي
  - \`2025\`: \`3,000,000\` ر.ي
  - \`2026\`: \`3,600,000\` ر.ي
- **الإيجار السنوي**: \`300,000\` ر.ي (مع مساهمة تقديرية لسالم بمبلغ \`5,000,000\` ر.ي مقابل إيجارات مقدمة = 1 سهم).
- **مكافأة الإدارة**: \`10%\` من الربح قبل مكافأة الإدارة.
- **دين الشراكة للشريك بدر**: \`650,000\` ر.ي (لا يمنح أسهماً).
- **توصية الجمعية العمومية 2027**: زيادة رأس المال بمبلغ \`3,000,000\` ر.ي لكل سهم.
- **جداول Supabase الثمانية لوحدة الشراكة**:
  1. \`partnership_fiscal_years\`
  2. \`partnership_partners\`
  3. \`partnership_capital_entries\`
  4. \`partnership_withdrawals\`
  5. \`partnership_financial_statements\`
  6. \`partnership_profit_shares\`
  7. \`partnership_audit_log\`
  8. \`partnership_legal_documents\`

---

## 8) الوثائق القانونية (19 وثيقة)

مكتبة كاملة في \`src/data/partnershipLegalDocuments.ts\` + \`src/services/partnershipLegalService.ts\` + \`src/services/legalDocExporter.ts\` (تعبئة تلقائية من قاعدة البيانات + حفظ بإصدارات متزايدة + تعديل + تنزيل \`.md / .txt / .html / .doc\` + طباعة A4 RTL):

1. \`legal_framework\` — الإطار القانوني اليمني
2. \`taadum_foundation\` — عقد تأسيس شركة تضامنية
3. \`llc_foundation\` — عقد تأسيس شركة ذات مسؤولية محدودة
4. \`taadum_manager_decision\` — قرار تعيين مدير عام (تضامن)
5. \`llc_manager_decision\` — قرار تعيين مدير عام (محدودة)
6. \`auditor_decision\` — قرار تعيين محاسب قانوني
7. \`internal_bylaws\` — اللائحة الداخلية المنظمة للعمل
8. \`agm_ordinary_minutes\` — محضر اجتماع عادي (اعتماد الميزانية)
9. \`agm_extraordinary_minutes\` — محضر اجتماع غير عادي (زيادة رأس المال)
10. \`trading_account\` — قائمة المتاجرة
11. \`income_statement\` — قائمة الدخل
12. \`balance_sheet\` — الميزانية العمومية
13. \`cash_flow\` — قائمة التدفقات النقدية
14. \`financial_position\` — قائمة المركز المالي
15. \`financial_analysis\` — التحليل المالي
16. \`partner_statement\` — كشف حساب شريك
17. \`profit_distribution_notice\` — إشعار توزيع أرباح
18. \`capital_increase_2027\` — قرار زيادة رأس المال 2027
19. \`documents_checklist\` — جدول متابعة الوثائق

---

## 9) الدفاع المدني — نظام مستقل

- المسار المستقل: \`/civil-defense\`
- إدارة بلاغات الطوارئ (5 أنواع) وتحديد الموقع (GPS + يدوي) مع حالات التأكيد والحل والرفض.
- إدارة المنشآت الحيوية (اتصال مباشر + خريطة).
- طابور حفظ بدون إنترنت (Offline queue بمفتاح معزول لكل منشأة) مع مزامنة فورية عند عودة الاتصال.
- تصدير CSV + تنبيه صوتي للبلاغات الجديدة.
- جداول Supabase الأساسية: \`civil_alerts\` و\`critical_facilities\` (معزولة بـ \`tenant_slug\`).

---

## 10) الحالة والخطوات التالية

### ✅ مُنجز
- وحدة الموقف المالي للشراكة 2022–2026 (الموقف المالي، المسحوبات، أرصدة الشركاء، الكشوفات، الرسائل، تقرير الجمعية العمومية).
- مكتبة الوثائق القانونية الـ 19 كاملة ومتكاملة مع Supabase والتصدير والطباعة.
- ربط جميع الشاشات في \`PartnersManagementView\` و\`Sidebar\` مع إبقاء التبويبات القديمة (Legacy) دون حذف.
- ملف ملخص جلسة العمل الدائم داخل بوابة المالك (\`/owner?tab=session-summary\`) مع \`sessionSummaryExporter.ts\` وصيغ \`.md / .txt / .html / .doc\` والنسخ والطباعة A4 RTL.
- عدم لمس الملفات المحمية الخمسة: \`App.tsx\`، \`index.css\`، \`types/erp.ts\`، \`tenantIsolationService.ts\`، \`PrintPortal.tsx\`.

### ⏳ تالٍ
- ضبط متغيرات البيئة الفعلية في \`.env\` (\`VITE_SUPABASE_URL\` و\`VITE_SUPABASE_ANON_KEY\`) والتحقق من سياسات RLS للجداول الثمانية.
- اختبار تشغيلي فعلي: تعبئة تلقائية للوثائق القانونية، حفظ نسخة جديدة، والتحقق من تزايد رقم الإصدار.
- مراجعة العقود القانونية لدى مستشار قانوني معتمد قبل التوقيع واعتمادها في الجمعية العمومية 2027.

---

## 11) روابط مهمة

- التطبيق المنشور: \`https://medo-erp-cloud.vercel.app\`
- بوابة المالك: \`/owner\`
- اعتماد وتوزيع التطبيقات: \`/owner?tab=app-distribution\`
- طلبات نشر المتاجر: \`/owner?tab=store_publish_requests\`
- دليل الإنذار المدني: \`/owner?tab=owner-guide\`
- ملخص جلسة العمل: \`/owner?tab=session-summary\`
- التسجيل المستقل: \`/marketing/signup\`
- الباقات والأسعار: \`/pricing\`

MeDo Cloud ERP © 2026`;

const SECTION_ICONS: Record<number, string> = {
  1: "🚀",
  2: "📝",
  3: "👑",
  4: "📱",
  5: "🛠️",
  6: "💎",
  7: "📊",
  8: "📚",
  9: "🛡️",
  10: "✅",
  11: "🔗",
};

function parseSectionsFromMarkdown(md: string): SessionSummarySection[] {
  const parts = String(md || "").split(/\n(?=## \d+\))/);
  const sections: SessionSummarySection[] = [];

  for (const part of parts) {
    const match = part.match(/^## (\d+)\)\s+(.+)$/m);
    if (!match) continue;
    const id = Number(match[1]);
    const title = match[2].trim();
    const cleanedContent = part.replace(/\n---\s*$/, "").trim();
    const lines = cleanedContent.split("\n");
    const firstUseful =
      lines
        .slice(1)
        .map((l) => l.trim())
        .find((l) => l && l !== "---" && !l.startsWith("| ---")) || title;
    const preview =
      firstUseful.replace(/^[-*|#\s]+/, "").replace(/`/g, "").slice(0, 120) +
      (firstUseful.length > 120 ? "..." : "");

    sections.push({
      id,
      icon: SECTION_ICONS[id] || "📌",
      title,
      content: cleanedContent,
      lineCount: lines.length,
      preview,
    });
  }

  return sections;
}

export const SESSION_SUMMARY_SECTIONS: SessionSummarySection[] =
  parseSectionsFromMarkdown(SESSION_SUMMARY_MD);
