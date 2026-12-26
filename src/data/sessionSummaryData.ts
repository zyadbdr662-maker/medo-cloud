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
};

export interface SessionSummarySection {
  id: number;
  icon: string;
  title: string;
  summary: string;
  items: string[];
}

export const SESSION_SUMMARY_SECTIONS: SessionSummarySection[] = [
  {
    id: 1,
    icon: "🎯",
    title: "نظرة عامة وأهداف الجلسة",
    summary: "استكمال تطوير وتوحيد منظومة MeDo Cloud ERP مع الالتزام التام بالخطوط الحمراء والعزل متعدد المنشآت.",
    items: [
      "بناء وحدة «الموقف المالي للشراكة 2022–2026» المتكاملة مع Supabase.",
      "بناء «مكتبة وثائق الشراكة القانونية» بـ 19 وثيقة جاهزة للتعديل والتنزيل والطباعة.",
      "إضافة «ملخص جلسة العمل» كملف دائم في بوابة المالك.",
      "التحقق من سلامة خادم التطوير وحزمة البناء دون لمس أي ملف محمي.",
    ],
  },
  {
    id: 2,
    icon: "🛡️",
    title: "الخطوط الحمراء والملفات المحمية",
    summary: "تم التحقق الكامل من عدم تعديل أو حذف أي من الملفات المحمية أو الكود القديم (Legacy).",
    items: [
      "الملفات المحمية غير الملموسة: App.tsx، index.css، types/erp.ts، tenantIsolationService.ts، PrintPortal.tsx.",
      "ممنوعات محترمة بالكامل: reload()، alert()، confirm()، prompt()، window.open()، Git.",
      "جميع الأزرار الجديدة تحتوي على type=\"button\" (أو type=\"submit\" داخل النماذج).",
      "جميع النوافذ المنبثقة (Modals) مشروطة بـ {isOpen && (...)} مع تنظيف body.style.overflow و touchAction.",
    ],
  },
  {
    id: 3,
    icon: "🔌",
    title: "توحيد عميل Supabase والعزل بين المنشآت",
    summary: "إلغاء الاعتماد على التخزين المحلي في وحدات v2 والعمل مباشرة عبر sharedSupabaseClient.",
    items: [
      "تصدير sharedSupabaseClient من src/lib/supabaseClient.ts.",
      "دعم قراءة VITE_SUPABASE_* و NEXT_PUBLIC_SUPABASE_* عبر vite.config.ts.",
      "تطبيق .eq('tenant_slug', activeSlug) على كل استعلام في الخدمات الجديدة.",
      "تطبيق مبدأ No Silent Failure بإظهار رسائل الخطأ العربية الصريحة عند فشل الاتصال أو غياب .env.",
    ],
  },
  {
    id: 4,
    icon: "📊",
    title: "وحدة الموقف المالي للشراكة (2022–2026)",
    summary: "واجهة مالية شاملة لخمس سنوات مالية مع الإقفال وإعادة الفتح وسجل التدقيق.",
    items: [
      "ملف الخدمة الموحد: src/services/partnershipV2Service.ts.",
      "شاشة الموقف المالي: src/components/partners/v2/PartnershipFinancialPositionView.tsx.",
      "5 قوائم مالية: المتاجرة، الأرباح والخسائر، الميزانية العمومية، التدفقات النقدية، والتحليل المالي.",
      "تضمين الثوابت المحاسبية: 7.5 أسهم، قيم السهم 2022–2026، رواتب بدر، إيجار 300,000، مكافأة إدارة 10%، دين بدر 650,000.",
      "دعم إقفال السنة وترحيل الأرباح المدوّرة للسنة التالية، وإعادة الفتح للمالك مع توثيق السبب.",
    ],
  },
  {
    id: 5,
    icon: "💸",
    title: "وحدة المسحوبات وأرصدة الشركاء",
    summary: "إدارة المسحوبات النقدية والعينية وحساب صافي مركز كل شريك بدون خصم مزدوج.",
    items: [
      "شاشة المسحوبات: src/components/partners/v2/PartnershipWithdrawalsView.tsx (نقدي وعيني بالأصناف والكميات).",
      "شاشة أرصدة الشركاء: src/components/partners/v2/PartnershipPartnersSummaryView.tsx.",
      "زر «إعادة حساب التوزيعات» ومقاصة المسحوبات مرة واحدة فقط (net_share = gross_share - withdrawals_offset).",
      "إمكانية تبديل حالة الصرف (مصروفة / غير مصروفة) للتوزيعات المحفوظة في قاعدة البيانات.",
    ],
  },
  {
    id: 6,
    icon: "🧾",
    title: "كشف الحساب والرسائل وتقرير الجمعية العمومية",
    summary: "مخرجات تنفيذية جاهزة للعرض والمشاركة الرسمية مع الشركاء.",
    items: [
      "PartnerStatementModal.tsx: حركات 2022–2026، الرصيد التراكمي، ROI، تصدير CSV وطباعة PDF.",
      "PartnerMessageModal.tsx: نص رسمي قابل للتعديل، نسخ، واتساب (wa.me)، تيليجرام، SMS، وطباعة.",
      "PartnershipAssemblyReportView.tsx: ملخص تنفيذي، تطور رأس المال، مصفوفة القوائم والنسب، وتوصية 2027 (3,000,000 ر.ي للسهم).",
    ],
  },
  {
    id: 7,
    icon: "📚",
    title: "مكتبة وثائق الشراكة القانونية (19 وثيقة)",
    summary: "مكتبة شاملة متوافقة مع قانون الشركات التجارية اليمني وقابلة للتعبئة التلقائية والحفظ.",
    items: [
      "البيانات والقوالب: src/data/partnershipLegalDocuments.ts (19 وثيقة فريدة بـ placeholders).",
      "خدمة Supabase: src/services/partnershipLegalService.ts (listDocs / loadDoc / saveDoc / deleteDoc / autoFillFromPartnership).",
      "المصدّر: src/services/legalDocExporter.ts (.md / .txt / .html A4 / .doc Word / طباعة A4 RTL).",
      "المكونات: PartnershipLegalDocumentsView.tsx، LegalDocEditorModal.tsx، LegalDocPrintView.tsx.",
    ],
  },
  {
    id: 8,
    icon: "🧭",
    title: "التكامل مع القائمة الجانبية وبوابة المالك",
    summary: "ربط جميع الشاشات الجديدة دون لمس App.tsx مع الحفاظ الكامل على تبويبات Legacy.",
    items: [
      "إضافة مجموعة «الشراكة والموقف المالي» في src/components/Sidebar.tsx بـ 5 روابط فرعية (بما فيها 📚 وثائق الشراكة).",
      "إضافة تبويبات V2_* و DOCUMENTS في src/components/partners/PartnersManagementView.tsx خلف ModuleErrorBoundary.",
      "إبقاء التبويبات القديمة الستة ونافذة PartnershipDocuments.tsx سليمة خلف زر «عرض الأرشيف المحلي (Legacy)».",
      "مزامنة التبويبات عبر ?v2tab= وحدث medo:partners_v2_tab بدون localStorage.",
    ],
  },
  {
    id: 9,
    icon: "📋",
    title: "ملف ملخص جلسة العمل في بوابة المالك",
    summary: "حفظ هذا الملخص كمرجع دائم داخل لوحة المالك مع العرض والنسخ والتعديل المؤقت والتنزيل والطباعة.",
    items: [
      "ملف البيانات: src/data/sessionSummaryData.ts.",
      "الواجهة: src/components/OwnerSessionSummaryView.tsx.",
      "التبويب في لوحة المالك: /owner?tab=session-summary داخل SuperAdminSubscriptions.tsx.",
      "صيغ التنزيل: medo_session_summary_YYYYMMDD.md و .txt و .html (A4 print-ready).",
    ],
  },
  {
    id: 10,
    icon: "✅",
    title: "نتائج الفحص والتحقق الفني",
    summary: "اجتياز جميع الفحوصات البرمجية والتجميعية وحالة خادم التطوير.",
    items: [
      "عدد الوثائق القانونية: 19/19 فريدة وصحيحة.",
      "فحص الأنماط المحظورة: نظيف تماماً (صفر استخدامات محظورة).",
      "فحص الأزرار: جميع أزرار المكونات الجديدة مزوّدة بـ type=\"button\".",
      "فحص الحزم (esbuild): ESBUILD_OK بدون أي خطأ في الملفات المضافة أو المعدلة.",
      "فحص TypeScript: صفر أخطاء جديدة (الخطأ السابق الوحيد في src/services/passwordService.ts:241 تُرك دون لمس).",
      "خادم التطوير يعمل على المنفذ 3000 ويستجيب على /api/health بـ status: ok و / بـ HTTP 200.",
    ],
  },
  {
    id: 11,
    icon: "🚀",
    title: "الخطوات القادمة وملاحظات التشغيل",
    summary: "إجراءات تكميلية مقترحة لتفعيل التشغيل السحابي الكامل.",
    items: [
      "ضبط متغيرات البيئة الفعلية في ملف .env (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY) وإعادة تشغيل الخادم.",
      "التحقق من وجود جدول partnership_legal_documents في Supabase مع سياسات RLS وعمود tenant_slug.",
      "إجراء اختبار تشغيلي فعلي: تعبئة تلقائية للوثائق، حفظ نسخة جديدة، التحقق من تزايد رقم الإصدار version++.",
      "مراجعة العقود القانونية لدى مستشار قانوني معتمد قبل التوقيع الرسمي واعتمادها في الجمعية العمومية 2027.",
    ],
  },
];

export const SESSION_SUMMARY_MD: string = `# ${SESSION_SUMMARY_META.title}

- **التاريخ:** ${SESSION_SUMMARY_META.date}
- **إعداد / اعتماد:** ${SESSION_SUMMARY_META.author}
- **النظام:** MeDo Cloud ERP

---

${SESSION_SUMMARY_SECTIONS.map(
  (s) => `## ${s.id}. ${s.icon} ${s.title}

${s.summary}

${s.items.map((item) => `- ${item}`).join("\n")}`
).join("\n\n---\n\n")}

---

*تم توثيق هذا الملخص كمرجع دائم داخل بوابة المالك (\`/owner?tab=session-summary\`).*`;
