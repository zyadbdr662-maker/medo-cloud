# 🗺️ خريطة نظام MeDo ERP — System Documentary Map

> تم التوليد آلياً عبر المسح الكامل لمجلد `src/` بتاريخ `2026-12-05T15:45:20Z` — يشمل جميع الملفات (331 ملف) بدون أي اختصار.

## 📊 إحصائيات عامة | General Statistics

- **Total Files:** 331
- **Total Internal Import Edges:** 964
- **Hub Files (Imported >= 1 time):** 269
- **Protected Files:** 8
- **Component:** 193
- **Page:** 21
- **Service:** 64
- **Util:** 10
- **Config:** 12
- **Context:** 4
- **Hook:** 1
- **Type:** 4
- **Lib:** 4
- **Doc:** 11
- **Asset:** 5
- **Style:** 2

## 🌳 الشجرة الهيكلية | Tree Structure

### 📁 `src/` (4 files)

```text
src/
├── App.tsx
│     - AR: المكون الجذري المركزي لمنظومة MeDo ERP المسؤول عن التوجيه بين الوحدات المحاسبية وإدارة الحالة العامة وعزل المستأجرين.
│     - EN: Root orchestrator component for MeDo ERP managing module navigation, global ERP state, and multi-tenant isolation.
│     - Usage: نقطة التشغيل الرئيسية لجميع تبويبات النظام المحاسبية والإدارية (ملف محمي).
│     - Imports From: [src/components/MobileBottomNav.tsx, src/components/Sidebar.tsx, src/components/Header.tsx, src/config/env.ts, src/components/Dashboard.tsx, src/components/ChartOfAccountsView.tsx, src/components/JournalEntriesView.tsx, src/components/VouchersView.tsx, src/components/CashAndBankView.tsx, src/components/CustomersAndARView.tsx, src/components/VendorsAndAPView.tsx, src/components/SalesAndReturnsView.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/FinancialReportsView.tsx, src/components/CostCentersAndAssetsView.tsx, src/components/FixedAssetsModule.tsx, src/components/CostAccountingView.tsx, src/components/CurrencySettingsView.tsx, src/components/GeneralLedgerView.tsx, src/components/SystemSettingsView.tsx, src/components/ScheduledBackupView.tsx, src/components/InventoryView.tsx, src/components/HumanResourcesView.tsx, src/components/ExpensesAndRevenuesView.tsx, src/components/BranchManagementView.tsx, src/components/CloudSyncDashboard.tsx, src/components/OfflineSyncCenter.tsx, src/components/ThemeStudioView.tsx, src/components/EnterpriseCollaborationView.tsx, src/components/IntegratedErpSuiteView.tsx, src/components/ClientExchangeView.tsx, src/components/TrustCenterView.tsx, src/components/MedoErpBrochureView.tsx, src/components/UserManualView.tsx, src/components/partners/PartnersManagementView.tsx, src/components/SystemFooter.tsx, src/components/LegalDocumentsPage.tsx, src/components/PatentCertificateView.tsx, src/services/themeManager.ts, src/services/scheduledBackupEngine.ts, src/services/localSyncEngine.ts, src/services/centralAuditLogService.ts, src/components/AiFinancialAdvisorModal.tsx, src/components/AiVoiceSearchModal.tsx, src/components/GlobalSearchModal.tsx, src/components/PrintDocumentModal.tsx, src/components/ShareDocumentModal.tsx, src/components/MobileTopBar.tsx, src/components/MobileHomeHub.tsx, src/components/MobileFloatingActionButton.tsx, src/components/MobileDocumentDetailModal.tsx, src/components/MobileNotificationsSheet.tsx, src/lib/supabaseClient.ts, src/components/LoginModal.tsx, src/components/CorporateWebsite.tsx, src/components/marketing/MarketingLayout.tsx, src/components/SapOnboardingModal.tsx, src/components/SystemUpdateModal.tsx, src/components/FirstLoginWelcomeModal.tsx, src/components/InstallAppBanner.tsx, src/components/HybridDevicePanel.tsx, src/components/InstantDeployModal.tsx, src/components/LegalPoliciesModal.tsx, src/components/CookieConsentBanner.tsx, src/components/SapUniversalSearchModal.tsx, src/components/SovereignRejuvenationModal.tsx, src/services/notificationSoundService.ts, src/services/adminPortalSecurityService.ts, src/components/UnauthorizedAccessView.tsx, src/components/RolesAndPermissionsManagementView.tsx, src/components/RoleSwitchingToolbar.tsx, src/components/MohasibDataMigrationWizard.tsx, src/pages/SuperAdminSubscriptions.tsx, src/components/SubscriptionPlansView.tsx, src/components/UpgradePrompt.tsx, src/pages/TeamManagementView.tsx, src/context/PlanContext.tsx, src/components/OnboardingWizard.tsx, src/data/partnersSeed.ts, src/components/ClientSubscriptionView.tsx, src/components/pharmacy/PharmacySystemView.tsx, src/types/erp.ts, src/services/postgresRepository.ts, src/services/repository.ts, src/components/marketing/AnalyticsTracker.tsx, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/data/preGeneratedTenants.ts]
│     - Imported By (2): [src/components/RolesAndPermissionsManagementView.tsx, src/main.tsx]
│     - Category: component
│     - Lines: 4424
├── index.css
│     - AR: ملف التنسيقات العام وقواعد Tailwind CSS وتنسيقات الطباعة واتجاه RTL للنظام.
│     - EN: Global stylesheet containing Tailwind CSS directives, print rules, and RTL layout styles.
│     - Usage: يُستورد في main.tsx لتنسيق كامل الواجهة (ملف محمي).
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: style
│     - Lines: 651
├── main.tsx
│     - AR: نقطة الإقلاع الأولى للتطبيق التي تربط شجرة React بعنصر DOM وتلفها بمزودات السياق العامة.
│     - EN: Application entry point mounting the React component tree with global providers.
│     - Usage: يُنفذ تلقائياً عند تحميل الصفحة عبر index.html.
│     - Imports From: [src/App.tsx, src/pages/SaaSAdminPortal.tsx, src/pages/TenantLoginPage.tsx, src/pages/SaaSMarketingPortal.tsx, src/pages/marketing/AboutPage.tsx, src/pages/marketing/BlogPage.tsx, src/pages/marketing/BlogPostDetail.tsx, src/pages/marketing/ContactPage.tsx, src/pages/marketing/LegalPages.tsx, src/pages/SignupPage.tsx, src/pages/marketing/PricingPage.tsx, src/context/LanguageContext.tsx, src/components/DynamicManifestProvider.tsx, src/pages/SecureGatewayView.tsx, src/pages/FilesVaultPage.tsx, src/components/store/IsolatedStorefront.tsx, src/components/store/StoreOwnerBackoffice.tsx]
│     - Imported By (0): [None]
│     - Category: config
│     - Lines: 194
└── vite-env.d.ts
      - AR: ملف تعريفات TypeScript (vite-env.d.ts) ضمن نواة النظام والملفات الجذرية. يوثق هياكل البيانات والواجهات البرمجية لضمان اتساق النظام وتكامل الوحدات.
      - EN: TypeScript type definitions file (vite-env.d.ts) in Core Application Root. Defines strongly-typed interfaces and contracts shared across ERP modules.
      - Usage: يُستورد على مستوى الأنواع (Types) في المكونات والخدمات.
      - Imports From: [None]
      - Imported By (0): [None]
      - Category: type
      - Lines: 13
```

### 📁 `src/assets/images/` (5 files)

```text
src/assets/images/
├── binziyad_hero_showroom_1795971419619.jpg
│     - AR: ملف صورة ثابت (binziyad_hero_showroom_1795971419619.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية.
│     - EN: Static image asset (binziyad_hero_showroom_1795971419619.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories.
│     - Usage: يُعرض في واجهة المتجر الإلكتروني والتسويق.
│     - Imports From: [None]
│     - Imported By (1): [src/components/store/IsolatedStorefront.tsx]
│     - Category: asset
│     - Lines: 0
├── cat_agricultural_supplies_1795971420951.jpg
│     - AR: ملف صورة ثابت (cat_agricultural_supplies_1795971420951.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية.
│     - EN: Static image asset (cat_agricultural_supplies_1795971420951.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories.
│     - Usage: يُعرض في واجهة المتجر الإلكتروني والتسويق.
│     - Imports From: [None]
│     - Imported By (1): [src/components/store/IsolatedStorefront.tsx]
│     - Category: asset
│     - Lines: 0
├── cat_building_materials_1795971420104.jpg
│     - AR: ملف صورة ثابت (cat_building_materials_1795971420104.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية.
│     - EN: Static image asset (cat_building_materials_1795971420104.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories.
│     - Usage: يُعرض في واجهة المتجر الإلكتروني والتسويق.
│     - Imports From: [None]
│     - Imported By (1): [src/components/store/IsolatedStorefront.tsx]
│     - Category: asset
│     - Lines: 0
├── cat_electrical_supplies_1795971420197.jpg
│     - AR: ملف صورة ثابت (cat_electrical_supplies_1795971420197.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية.
│     - EN: Static image asset (cat_electrical_supplies_1795971420197.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories.
│     - Usage: يُعرض في واجهة المتجر الإلكتروني والتسويق.
│     - Imports From: [None]
│     - Imported By (1): [src/components/store/IsolatedStorefront.tsx]
│     - Category: asset
│     - Lines: 0
└── cat_plumbing_fittings_1795971420781.jpg
      - AR: ملف صورة ثابت (cat_plumbing_fittings_1795971420781.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية.
      - EN: Static image asset (cat_plumbing_fittings_1795971420781.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories.
      - Usage: يُعرض في واجهة المتجر الإلكتروني والتسويق.
      - Imports From: [None]
      - Imported By (1): [src/components/store/IsolatedStorefront.tsx]
      - Category: asset
      - Lines: 0
```

### 📁 `src/components/` (135 files)

```text
src/components/
├── ARAdvancedAnalytics.tsx
│     - AR: مكون واجهة (ARAdvancedAnalytics.tsx) ضمن نواة النظام والملفات الجذرية (المصفوفات الآمنة — تذكير ودي بالدفع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ARAdvancedAnalytics.tsx) in Core Application Root exporting ARAdvancedAnalytics. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر CustomersAndARView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/ARClearingCenter.tsx, src/components/ARPaymentTermsTab.tsx, src/components/ARCreditDebitMemos.tsx, src/components/ARChecksManagement.tsx, src/components/ARExchangeTransfers.tsx, src/components/AREWalletsManagement.tsx]
│     - Imported By (1): [src/components/CustomersAndARView.tsx]
│     - Category: component
│     - Lines: 582
├── ARChecksManagement.tsx
│     - AR: مكون واجهة (ARChecksManagement.tsx) ضمن نواة النظام والملفات الجذرية (برسم التحصيل — يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم الشيك)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ARChecksManagement.tsx) in Core Application Root exporting ARChecksManagement. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARAdvancedAnalytics.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/ARShareModal.tsx, src/components/SmartCustomerSearch.tsx]
│     - Imported By (1): [src/components/ARAdvancedAnalytics.tsx]
│     - Category: component
│     - Lines: 300
├── ARClearingCenter.tsx
│     - AR: مكون واجهة (ARClearingCenter.tsx) ضمن نواة النظام والملفات الجذرية (المصفوفات الآمنة — المصفوفة والتواريخ)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ARClearingCenter.tsx) in Core Application Root exporting ARClearingCenter. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARAdvancedAnalytics.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/SmartCustomerSearch.tsx]
│     - Imported By (1): [src/components/ARAdvancedAnalytics.tsx]
│     - Category: component
│     - Lines: 415
├── ARCreditDebitMemos.tsx
│     - AR: مكون واجهة (ARCreditDebitMemos.tsx) ضمن نواة النظام والملفات الجذرية (حماية المصفوفات — فلترة الإشعارات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ARCreditDebitMemos.tsx) in Core Application Root exporting ARCreditDebitMemos. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARAdvancedAnalytics.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/SmartCustomerSearch.tsx]
│     - Imported By (1): [src/components/ARAdvancedAnalytics.tsx]
│     - Category: component
│     - Lines: 283
├── AREWalletsManagement.tsx
│     - AR: مكون واجهة (AREWalletsManagement.tsx) ضمن نواة النظام والملفات الجذرية (يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم المحفظة) — خصم المبلغ من رصيد العميل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AREWalletsManagement.tsx) in Core Application Root exporting AREWalletsManagement. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARAdvancedAnalytics.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/ARShareModal.tsx, src/components/SmartCustomerSearch.tsx]
│     - Imported By (1): [src/components/ARAdvancedAnalytics.tsx]
│     - Category: component
│     - Lines: 316
├── ARExchangeTransfers.tsx
│     - AR: مكون واجهة (ARExchangeTransfers.tsx) ضمن نواة النظام والملفات الجذرية (الأمين — قيد الانتظار). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ARExchangeTransfers.tsx) in Core Application Root exporting ARExchangeTransfers. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARAdvancedAnalytics.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/ARShareModal.tsx, src/components/SmartCustomerSearch.tsx]
│     - Imported By (1): [src/components/ARAdvancedAnalytics.tsx]
│     - Category: component
│     - Lines: 304
├── ARPaymentTermsTab.tsx
│     - AR: مكون واجهة (ARPaymentTermsTab.tsx) ضمن نواة النظام والملفات الجذرية (خيارات شروط الدفع القياسية — الدفع الفوري (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ARPaymentTermsTab.tsx) in Core Application Root exporting getStoredPaymentTerms, getPaymentTermDaysForCustomer, ARPaymentTermsTab. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARAdvancedAnalytics.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/ARAdvancedAnalytics.tsx]
│     - Category: component
│     - Lines: 315
├── ARShareModal.tsx
│     - AR: مكون واجهة (ARShareModal.tsx) ضمن نواة النظام والملفات الجذرية (الحصول على اسم الشركة العربي — ترجمة كود العملة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ARShareModal.tsx) in Core Application Root exporting ARShareModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARChecksManagement.tsx.
│     - Imports From: [src/services/tenantIsolationService.ts]
│     - Imported By (3): [src/components/ARChecksManagement.tsx, src/components/AREWalletsManagement.tsx, src/components/ARExchangeTransfers.tsx]
│     - Category: component
│     - Lines: 299
├── AccountLedgerModal.tsx
│     - AR: مكون واجهة (AccountLedgerModal.tsx) ضمن نواة النظام والملفات الجذرية (التاريخ — رقم السند / القيد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AccountLedgerModal.tsx) in Core Application Root exporting AccountLedgerModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ChartOfAccountsView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/formatters.ts, src/components/ExportPdfButton.tsx, src/components/ColumnCustomizer.tsx, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/ChartOfAccountsView.tsx]
│     - Category: component
│     - Lines: 426
├── AccountingWorkflowTester.tsx
│     - AR: مكون واجهة (AccountingWorkflowTester.tsx) ضمن نواة النظام والملفات الجذرية (المحاسبة المالية والأستاذ العام ( — فحص تطابق ميزان المراجعة وتوازن دفتر الأستاذ العام وتطبيق قاع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AccountingWorkflowTester.tsx) in Core Application Root exporting AccountingWorkflowTesterProps, TestLogItem, DiagnosticModule. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر IntegratedErpSuiteView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/Sidebar.tsx]
│     - Imported By (1): [src/components/IntegratedErpSuiteView.tsx]
│     - Category: component
│     - Lines: 1769
├── ActiveSessionsView.tsx
│     - AR: مكون واجهة (ActiveSessionsView.tsx) ضمن نواة النظام والملفات الجذرية (هل أنت متأكد من إنهاء هذه الجلسة عن بُعد؟ — الجلسات النشطة الآن (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ActiveSessionsView.tsx) in Core Application Root exporting ActiveSessionsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/registrationRequestsService.ts, src/services/notificationSoundService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 164
├── AdminDeviceManagerView.tsx
│     - AR: مكون واجهة (AdminDeviceManagerView.tsx) ضمن نواة النظام والملفات الجذرية (هل أنت متأكد من رغبتك في إلغاء قفل الحساب للبريد ( — وتصفير عداد المحاولات الخاطئة؟). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AdminDeviceManagerView.tsx) in Core Application Root exporting AdminDeviceManagerView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/adminPortalSecurityService.ts, src/services/securityAuditService.ts, src/services/soundService.ts, src/components/SystemPromptsHistoryDashboard.tsx]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 991
├── AiFinancialAdvisorModal.tsx
│     - AR: مكون واجهة (AiFinancialAdvisorModal.tsx) ضمن نواة النظام والملفات الجذرية (مرحباً بك في — المستشار المالي والرقابي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AiFinancialAdvisorModal.tsx) in Core Application Root exporting AiFinancialAdvisorModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/printHelper.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1321
├── AiVoiceSearchModal.tsx
│     - AR: مكون واجهة (AiVoiceSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (إذن استخدام الميكروفون مرفوض أو غير متاح في هذا البيئة. يمكنك — استخدام الأوامر السريعة أو الكتابة النصية أدناه.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AiVoiceSearchModal.tsx) in Core Application Root exporting AiVoiceSearchModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/Sidebar.tsx, src/types/erp.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 639
├── AnalogClock.tsx
│     - AR: مكون واجهة (AnalogClock.tsx) ضمن نواة النظام والملفات الجذرية (الوقت المعتمد في المنظومة — الساعة التناظرية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AnalogClock.tsx) in Core Application Root exporting AnalogClock. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر Header.tsx.
│     - Imports From: [None]
│     - Imported By (2): [src/components/Header.tsx, src/components/SapEnterpriseLoginPortal.tsx]
│     - Category: component
│     - Lines: 201
├── AssetMonthlyPerformanceReport.tsx
│     - AR: مكون واجهة (AssetMonthlyPerformanceReport.tsx) ضمن نواة النظام والملفات الجذرية (تقرير الأداء الشهري والإهلاك الدوري للأصول الثابتة — تحليل القيمة الدفترية، معدلات الإهلاك المحققة، ومطابقة مراكز). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AssetMonthlyPerformanceReport.tsx) in Core Application Root exporting AssetMonthlyPerformanceReport. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر FixedAssetsModule.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/FixedAssetsModule.tsx]
│     - Category: component
│     - Lines: 282
├── AssetUsefulLifeTimeline.tsx
│     - AR: مكون واجهة (AssetUsefulLifeTimeline.tsx) ضمن نواة النظام والملفات الجذرية (أصل ثابت — المباني والعقارات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AssetUsefulLifeTimeline.tsx) in Core Application Root exporting DetailedAssetLife, AssetUsefulLifeTimeline. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر FixedAssetsModule.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/printHelper.ts, src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/components/FixedAssetsModule.tsx]
│     - Category: component
│     - Lines: 1270
├── BranchManagementView.tsx
│     - AR: مكون واجهة (BranchManagementView.tsx) ضمن نواة النظام والملفات الجذرية (يرجى إدخال اسم الفرع — إدارة الفروع والمواقع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (BranchManagementView.tsx) in Core Application Root exporting BranchManagementView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/common/PrintPortal.tsx, src/services/branchAccountingService.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 463
├── BzmtLogo.tsx
│     - AR: مكون واجهة (BzmtLogo.tsx) ضمن نواة النظام والملفات الجذرية. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (BzmtLogo.tsx) in Core Application Root exporting BzmtLogo. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر CorporateWebsite.tsx.
│     - Imports From: [None]
│     - Imported By (5): [src/components/CorporateWebsite.tsx, src/components/PatentCertificateView.tsx, src/components/SapEnterpriseLoginPortal.tsx, src/components/Sidebar.tsx, src/components/SystemFooter.tsx]
│     - Category: component
│     - Lines: 89
├── CashAndBankView.tsx
│     - AR: مكون واجهة (CashAndBankView.tsx) ضمن نواة النظام والملفات الجذرية (محفظتي — موبايل موني). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CashAndBankView.tsx) in Core Application Root exporting CashAndBankView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/lib/supabaseClient.ts, src/services/tenantIsolationService.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 965
├── CashFlowStatementGenerator.tsx
│     - AR: مكون واجهة (CashFlowStatementGenerator.tsx) ضمن نواة النظام والملفات الجذرية (الطريقة المباشرة) — الطريقة غير المباشرة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CashFlowStatementGenerator.tsx) in Core Application Root exporting CashFlowStatementGenerator. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/types/erp.ts, src/services/cashFlowEngine.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/utils/calendarUtils.ts, src/services/pdfExporter.ts, src/utils/printHelper.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 1182
├── CentralAuditLogsView.tsx
│     - AR: مكون واجهة (CentralAuditLogsView.tsx) ضمن نواة النظام والملفات الجذرية (الفواتير والمبيعات — السندات المالية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CentralAuditLogsView.tsx) in Core Application Root exporting CentralAuditLogsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SystemSettingsView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/centralAuditLogService.ts, src/services/notificationSoundService.ts, src/utils/calendarUtils.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/SystemSettingsView.tsx]
│     - Category: component
│     - Lines: 956
├── ChartOfAccountsView.tsx
│     - AR: مكون واجهة (ChartOfAccountsView.tsx) ضمن نواة النظام والملفات الجذرية (طبيعة مدينة — طبيعة دائنة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ChartOfAccountsView.tsx) in Core Application Root exporting ChartOfAccountsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/AccountLedgerModal.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 507
├── ClientExchangeView.tsx
│     - AR: مكون واجهة (ClientExchangeView.tsx) ضمن نواة النظام والملفات الجذرية (شركة مجموعة بن زياد التجارية المتحدة  عميلنا العزيز — شراء مواد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ClientExchangeView.tsx) in Core Application Root exporting ClientExchangeView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/tenantIsolationService.ts, src/types/erp.ts, src/services/erpStorage.ts, src/components/exchange/ExchangeQuickOps.tsx, src/components/exchange/ExchangeStatement.tsx, src/components/exchange/ExchangeJournal.tsx, src/components/exchange/ExchangeNotificationModal.tsx, src/components/exchange/ExchangeNewAccountModal.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 585
├── ClientSubscriptionView.tsx
│     - AR: مكون واجهة (ClientSubscriptionView.tsx) ضمن نواة النظام والملفات الجذرية (حالات بيانات التحويل — الباقات الأربع (تشمل باقة السوق اليمني)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ClientSubscriptionView.tsx) in Core Application Root exporting ClientSubscriptionView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 276
├── CloudSecurityCenterView.tsx
│     - AR: مكون واجهة (CloudSecurityCenterView.tsx) ضمن نواة النظام والملفات الجذرية (مدير النظام الأعلى — قاعدة جدار حماية مخصصة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CloudSecurityCenterView.tsx) in Core Application Root exporting CloudSecurityCenterView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/cloudSecurityService.ts, src/components/security/BiometricWebAuthnConfigCard.tsx, src/components/security/GeoAccessMapCard.tsx, src/components/security/SecurityAnalyticsDashboard.tsx, src/components/security/GranularSessionManager.tsx, src/components/security/UnencryptedDatabasesAlertBanner.tsx]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 925
├── CloudSyncDashboard.tsx
│     - AR: مكون واجهة (CloudSyncDashboard.tsx) ضمن نواة النظام والملفات الجذرية (مراقبة التزامن السحابي متعدد العقد — إدارة ومراقبة تزامن البيانات عبر خوادم). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CloudSyncDashboard.tsx) in Core Application Root exporting CloudSyncDashboard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [None]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 296
├── ColumnCustomizer.tsx
│     - AR: مكون واجهة (ColumnCustomizer.tsx) ضمن نواة النظام والملفات الجذرية (تخصيص الأعمدة الظاهرة في الجدول — تخصيص الأعمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ColumnCustomizer.tsx) in Core Application Root exporting ColumnDef, useColumnVisibility, ColumnCustomizer. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر AccountLedgerModal.tsx.
│     - Imports From: [None]
│     - Imported By (7): [src/components/AccountLedgerModal.tsx, src/components/GeneralLedgerView.tsx, src/components/InventoryView.tsx, src/components/JournalEntriesView.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/SalesAndReturnsView.tsx, src/components/VendorsAndAPView.tsx]
│     - Category: component
│     - Lines: 241
├── Combobox.tsx
│     - AR: مكون واجهة (Combobox.tsx) ضمن نواة النظام والملفات الجذرية (اختر من القائمة... — زر القائمة المنسدلة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (Combobox.tsx) in Core Application Root exporting ComboboxOption, Combobox. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر GeneralLedgerView.tsx.
│     - Imports From: [None]
│     - Imported By (5): [src/components/GeneralLedgerView.tsx, src/components/JournalEntriesView.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/SalesAndReturnsView.tsx, src/components/VouchersView.tsx]
│     - Category: component
│     - Lines: 165
├── CookieConsentBanner.tsx
│     - AR: مكون واجهة (CookieConsentBanner.tsx) ضمن نواة النظام والملفات الجذرية (إشعار وتفضيلات ملفات تعريف الارتباط — إشعار ملفات تعريف الارتباط (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CookieConsentBanner.tsx) in Core Application Root exporting CookiePreferences, CookieConsentBanner. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [None]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 271
├── CookiesPolicyDocument.tsx
│     - AR: مكون واجهة (CookiesPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (سياسة ملفات تعريف الارتباط — الإصدار 2.0 (13 مادة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CookiesPolicyDocument.tsx) in Core Application Root exporting CookiesPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [src/utils/printHelper.ts]
│     - Imported By (2): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx]
│     - Category: component
│     - Lines: 1207
├── CorporateWebsite.tsx
│     - AR: مكون واجهة (CorporateWebsite.tsx) ضمن نواة النظام والملفات الجذرية (طلب عرض توضيحي — إغلاق النافذة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CorporateWebsite.tsx) in Core Application Root exporting CorporateWebsite. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/LoginModal.tsx, src/components/LegalPoliciesModal.tsx, src/components/InstantDeployModal.tsx, src/types/erp.ts, src/data/blogData.ts, src/components/TrustCenterView.tsx, src/services/notificationSoundService.ts, src/components/BzmtLogo.tsx, src/components/SystemFooter.tsx, src/services/tenantIsolationService.ts, src/components/ShowcaseGallery.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 1726
├── CostAccountingView.tsx
│     - AR: مكون واجهة (CostAccountingView.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد التجارية — مركز خط إنتاج الأسمنت والخرسانة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CostAccountingView.tsx) in Core Application Root exporting CostAccountingView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/costAccounting.ts, src/services/tenantIsolationService.ts, src/utils/printHelper.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 988
├── CostCentersAndAssetsView.tsx
│     - AR: مكون واجهة (CostCentersAndAssetsView.tsx) ضمن نواة النظام والملفات الجذرية (أجهزة ومعدات تقنية — مدير القسم). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CostCentersAndAssetsView.tsx) in Core Application Root exporting CostCentersAndAssetsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/FixedAssetsModule.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 463
├── CurrencySettingsView.tsx
│     - AR: مكون واجهة (CurrencySettingsView.tsx) ضمن نواة النظام والملفات الجذرية (إدارة أسعار الصرف وإعادة تقييم العملات الأجنبية ( — دعم متكامل لازدواج أسعار الصرف في اليمن (صنعاء / عدن) مع معيا). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CurrencySettingsView.tsx) in Core Application Root exporting CurrencySettingsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (3): [src/App.tsx, src/components/SystemSettingsView.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 151
├── CustomersAndARView.tsx
│     - AR: مكون واجهة (CustomersAndARView.tsx) ضمن نواة النظام والملفات الجذرية (حماية البيانات — حالة التحديد المتعدد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CustomersAndARView.tsx) in Core Application Root exporting CustomersAndARView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/lib/supabaseClient.ts, src/components/ARAdvancedAnalytics.tsx, src/services/excelTemplateService.ts, src/services/shareService.ts, src/services/fuePointsService.ts, src/components/common/BalanceAttestationModal.tsx, src/components/common/ClientCorrespondenceModal.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 1992
├── Dashboard.tsx
│     - AR: مكون واجهة (Dashboard.tsx) ضمن نواة النظام والملفات الجذرية (ميدو تك للحلول البرمجية — بنجاح.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (Dashboard.tsx) in Core Application Root exporting Dashboard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/services/localSyncEngine.ts, src/components/Sidebar.tsx, src/config/env.ts, src/context/PlanContext.tsx, src/components/common/ModuleErrorBoundary.tsx, src/components/modules/QuickActionsAddonBar.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 1565
├── DisclaimerDocument.tsx
│     - AR: مكون واجهة (DisclaimerDocument.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة إخلاء المسؤولية القانونية والمحاسبية — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (DisclaimerDocument.tsx) in Core Application Root exporting DisclaimerDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [None]
│     - Imported By (3): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx, src/pages/marketing/LegalPages.tsx]
│     - Category: component
│     - Lines: 746
├── DpaPolicyDocument.tsx
│     - AR: مكون واجهة (DpaPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (اتفاقية معالجة البيانات ( — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (DpaPolicyDocument.tsx) in Core Application Root exporting DpaPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [None]
│     - Imported By (2): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx]
│     - Category: component
│     - Lines: 152
├── DynamicManifestProvider.tsx
│     - AR: مكون واجهة (DynamicManifestProvider.tsx) ضمن نواة النظام والملفات الجذرية (منظومة إدارة المنشآت — نظام إدارة الموارد المؤسسية والمالية والمحاسبة المتكامل (النس). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (DynamicManifestProvider.tsx) in Core Application Root exporting DynamicManifestProvider. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر main.tsx.
│     - Imports From: [src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: component
│     - Lines: 80
├── ElectronicInvoicingModule.tsx
│     - AR: مكون واجهة (ElectronicInvoicingModule.tsx) ضمن نواة النظام والملفات الجذرية (اسم المورد / المنشأة ( — الرقم الضريبي للمنشأة (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ElectronicInvoicingModule.tsx) in Core Application Root exporting decodeZatcaTlv, generateUbl21Xml, ElectronicInvoicingModule. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SalesAndReturnsView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/zatca.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/SalesAndReturnsView.tsx]
│     - Category: component
│     - Lines: 1786
├── EmployeeAccessControlView.tsx
│     - AR: مكون واجهة (EmployeeAccessControlView.tsx) ضمن نواة النظام والملفات الجذرية (مدير النظام الأعلى ( — الإدارة العليا والأمن السيبراني). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (EmployeeAccessControlView.tsx) in Core Application Root exporting EmployeeAccessControlView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/cloudSecurityService.ts, src/services/notificationSoundService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 648
├── EnterpriseCollaborationView.tsx
│     - AR: مكون واجهة (EnterpriseCollaborationView.tsx) ضمن نواة النظام والملفات الجذرية (د. طارق المنصوري — المدير العام والمدير المالي التنفيذي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (EnterpriseCollaborationView.tsx) in Core Application Root exporting EnterpriseCollaborationView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/data/initialERPData.ts, src/utils/formatters.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 4045
├── ExpensesAndRevenuesView.tsx
│     - AR: مكون واجهة (ExpensesAndRevenuesView.tsx) ضمن نواة النظام والملفات الجذرية (رواتب وأجور ومزايا العاملين — إيجارات ومصروفات المقرات والفروع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ExpensesAndRevenuesView.tsx) in Core Application Root exporting convertCurrency, ExpensesAndRevenuesView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/utils/printHelper.ts, src/types/erp.ts, src/components/QuickAddModals.tsx, src/services/offlineFirstSupabaseSync.ts, src/services/tenantIsolationService.ts, src/services/branchAccountingService.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 1647
├── ExportPdfButton.tsx
│     - AR: مكون واجهة (ExportPdfButton.tsx) ضمن نواة النظام والملفات الجذرية (تقرير مالي وتوثيق مؤسسي — تصدير الجدول الحالي لملف). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ExportPdfButton.tsx) in Core Application Root exporting ExportPdfButton. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر AccountLedgerModal.tsx.
│     - Imports From: [src/services/pdfExporter.ts, src/utils/printHelper.ts]
│     - Imported By (4): [src/components/AccountLedgerModal.tsx, src/components/GeneralLedgerView.tsx, src/components/JournalEntriesView.tsx, src/components/ZatcaVatReturnGenerator.tsx]
│     - Category: component
│     - Lines: 117
├── FinancialGovernanceReportsView.tsx
│     - AR: مكون واجهة (FinancialGovernanceReportsView.tsx) ضمن نواة النظام والملفات الجذرية (د. طارق المنصوري (كبير المدققين) — وتوثيقها في سجل الحوكمة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (FinancialGovernanceReportsView.tsx) in Core Application Root exporting FinancialGovernanceReportsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/types/erp.ts, src/services/cloudSecurityService.ts, src/services/notificationSoundService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 644
├── FinancialReportsView.tsx
│     - AR: مكون واجهة (FinancialReportsView.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة المعتمدة — إيرادات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (FinancialReportsView.tsx) in Core Application Root exporting FinancialReportsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/pdfExporter.ts, src/utils/printHelper.ts, src/services/tenantIsolationService.ts, src/services/branchAccountingService.ts, src/services/erpStorage.ts, src/types/erp.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 761
├── FirstLoginWelcomeModal.tsx
│     - AR: مكون واجهة (FirstLoginWelcomeModal.tsx) ضمن نواة النظام والملفات الجذرية (أ. بدر عايض محمد — مرحباً بك في سحابة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (FirstLoginWelcomeModal.tsx) in Core Application Root exporting FirstLoginWelcomeModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/notificationSoundService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 207
├── FiscalYearClosingView.tsx
│     - AR: مكون واجهة (FiscalYearClosingView.tsx) ضمن نواة النظام والملفات الجذرية (أرباح محتجزة — الأرباح المبقاة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (FiscalYearClosingView.tsx) in Core Application Root exporting FiscalYearClosingRecord, FiscalClosingEntryRecord, FiscalOpeningBalanceRecord. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SystemSettingsView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/centralAuditLogService.ts, src/services/fiscalClosingService.ts, src/services/openingBalanceService.ts, src/services/fiscalLockService.ts]
│     - Imported By (1): [src/components/SystemSettingsView.tsx]
│     - Category: component
│     - Lines: 1219
├── FixedAssetsModule.tsx
│     - AR: مكون واجهة (FixedAssetsModule.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة — المركز الرئيسي -). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (FixedAssetsModule.tsx) in Core Application Root exporting FixedAssetsModule. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/AssetUsefulLifeTimeline.tsx, src/components/AssetMonthlyPerformanceReport.tsx, src/components/common/PrintPortal.tsx, src/services/tenantIsolationService.ts]
│     - Imported By (3): [src/App.tsx, src/components/CostCentersAndAssetsView.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1522
├── FormNavigationBar.tsx
│     - AR: مكون واجهة (FormNavigationBar.tsx) ضمن نواة النظام والملفات الجذرية (الرئيسية ( — رجوع (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (FormNavigationBar.tsx) in Core Application Root exporting FormNavigationBar. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر JournalEntriesView.tsx.
│     - Imports From: [src/services/notificationSoundService.ts]
│     - Imported By (2): [src/components/JournalEntriesView.tsx, src/components/SalesAndReturnsView.tsx]
│     - Category: component
│     - Lines: 210
├── GeneralLedgerView.tsx
│     - AR: مكون واجهة (GeneralLedgerView.tsx) ضمن نواة النظام والملفات الجذرية (الرصيد — رقم القيد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (GeneralLedgerView.tsx) in Core Application Root exporting GeneralLedgerView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/formatters.ts, src/components/ExportPdfButton.tsx, src/components/ColumnCustomizer.tsx, src/components/Combobox.tsx, src/utils/printHelper.ts, src/components/accounting/BalanceReconciliationForm.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 596
├── GlobalSearchModal.tsx
│     - AR: مكون واجهة (GlobalSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (فاتورة مبيعات — مردود مبيعات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (GlobalSearchModal.tsx) in Core Application Root exporting SearchCategory, GlobalSearchModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/Sidebar.tsx, src/types/erp.ts, src/utils/formatters.ts, src/config/env.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 827
├── Header.tsx
│     - AR: مكون واجهة (Header.tsx) ضمن نواة النظام والملفات الجذرية (الجزء الأيمن — الشعار واسم المنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (Header.tsx) in Core Application Root exporting Header. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/localSyncEngine.ts, src/config/env.ts, src/services/securityAuditService.ts, src/utils/calendarUtils.ts, src/components/AnalogClock.tsx, src/services/tenantIsolationService.ts, src/components/Sidebar.tsx, src/components/common/ModuleErrorBoundary.tsx, src/context/PlanContext.tsx, src/lib/supabaseClient.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 323
├── HumanResourcesView.tsx
│     - AR: مكون واجهة (HumanResourcesView.tsx) ضمن نواة النظام والملفات الجذرية (الإدارة المالية والحسابات — المركز الرئيسي - صنعاء). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (HumanResourcesView.tsx) in Core Application Root exporting HumanResourcesView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/common/PrintPortal.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 2235
├── HybridDevicePanel.tsx
│     - AR: مكون واجهة (HybridDevicePanel.tsx) ضمن نواة النظام والملفات الجذرية (الفرع الرئيسي - صنعاء — فاتورة مبيعات معتمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (HybridDevicePanel.tsx) in Core Application Root exporting HybridDevicePanel. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/notificationSoundService.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 362
├── ImmutableAuditTrailView.tsx
│     - AR: مكون واجهة (ImmutableAuditTrailView.tsx) ضمن نواة النظام والملفات الجذرية (مدير النظام الأعلى — غير محدد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ImmutableAuditTrailView.tsx) in Core Application Root exporting ImmutableAuditTrailView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/cloudSecurityService.ts, src/services/notificationSoundService.ts, src/components/security/GeoAccessMapCard.tsx]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 506
├── InstallAppBanner.tsx
│     - AR: مكون واجهة (InstallAppBanner.tsx) ضمن نواة النظام والملفات الجذرية (ثبّت تطبيق — على جوالك). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (InstallAppBanner.tsx) in Core Application Root exporting InstallAppBanner. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/notificationSoundService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 184
├── InstantDeployModal.tsx
│     - AR: مكون واجهة (InstantDeployModal.tsx) ضمن نواة النظام والملفات الجذرية (الرابط الرسمي المعتمد محدث ومتطابق 100 — نظام النشر والمزامنة الفورية (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (InstantDeployModal.tsx) in Core Application Root exporting InstantDeployModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/liveDeploymentSyncService.ts, src/config/appConfig.ts]
│     - Imported By (2): [src/App.tsx, src/components/CorporateWebsite.tsx]
│     - Category: component
│     - Lines: 217
├── IntegratedErpSuiteView.tsx
│     - AR: مكون واجهة (IntegratedErpSuiteView.tsx) ضمن نواة النظام والملفات الجذرية (مكيف سبلت 24 وحدة — عميل نقدي - اختبار المنظومة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (IntegratedErpSuiteView.tsx) in Core Application Root exporting IntegratedErpSuiteView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/Sidebar.tsx, src/components/AccountingWorkflowTester.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1102
├── InventoryMovementsTab.tsx
│     - AR: مكون واجهة (InventoryMovementsTab.tsx) ضمن نواة النظام والملفات الجذرية (توريد مشتريات ( — صرف مبيعات (-)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (InventoryMovementsTab.tsx) in Core Application Root exporting InventoryMovementsTab. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر InventoryView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/InventoryView.tsx]
│     - Category: component
│     - Lines: 171
├── InventorySettingsSubView.tsx
│     - AR: مكون واجهة (InventorySettingsSubView.tsx) ضمن نواة النظام والملفات الجذرية (أجهزة طاقة شمسية — البضاعة المتوفرة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (InventorySettingsSubView.tsx) in Core Application Root exporting InventorySettingsSubView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SystemSettingsView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/SystemSettingsView.tsx]
│     - Category: component
│     - Lines: 743
├── InventoryStocktakeTab.tsx
│     - AR: مكون واجهة (InventoryStocktakeTab.tsx) ضمن نواة النظام والملفات الجذرية (يرجى تحديد صنف وإدخال كمية جرد فعلية تختلف عن رصيد النظام — تسوية جرد فعلي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (InventoryStocktakeTab.tsx) in Core Application Root exporting InventoryStocktakeTab. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر InventoryView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/InventoryView.tsx]
│     - Category: component
│     - Lines: 276
├── InventoryView.tsx
│     - AR: مكون واجهة (InventoryView.tsx) ضمن نواة النظام والملفات الجذرية (كود الصنف / — بيانات الصنف والباركود). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (InventoryView.tsx) in Core Application Root exporting InventoryView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/components/InventoryMovementsTab.tsx, src/components/InventoryStocktakeTab.tsx, src/components/ColumnCustomizer.tsx, src/components/inventory/UnitHierarchyModal.tsx, src/components/inventory/MultiUnitInventoryReportModal.tsx, src/components/inventory/UnitsManagerModal.tsx, src/components/inventory/WarehousesTab.tsx, src/services/inventoryService.ts, src/services/tenantIsolationService.ts, src/services/excelTemplateService.ts, src/services/offlineFirstSupabaseSync.ts, src/utils/unitHierarchyUtils.ts, src/utils/printHelper.ts, src/services/fuePointsService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 1244
├── JournalEntriesView.tsx
│     - AR: مكون واجهة (JournalEntriesView.tsx) ضمن نواة النظام والملفات الجذرية (حالة الإشعارات ( — حالات التحديد والحذف الجماعي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (JournalEntriesView.tsx) in Core Application Root exporting JournalEntriesView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/FormNavigationBar.tsx, src/types/erp.ts, src/services/erpStorage.ts, src/utils/formatters.ts, src/components/SmartAiJournalModal.tsx, src/components/security/BiometricApprovalModal.tsx, src/services/cloudSecurityService.ts, src/components/ExportPdfButton.tsx, src/components/ColumnCustomizer.tsx, src/components/Combobox.tsx, src/services/journalService.ts, src/services/branchAccountingService.ts, src/services/tenantIsolationService.ts, src/components/Toast.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1074
├── LegalDocumentsPage.tsx
│     - AR: مكون واجهة (LegalDocumentsPage.tsx) ضمن نواة النظام والملفات الجذرية (الأحكام العامة والتعريفات — التعريفات والمصطلحات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (LegalDocumentsPage.tsx) in Core Application Root exporting LegalDocumentsPage. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/TermsOfServiceDocument.tsx, src/components/PrivacyPolicyDocument.tsx, src/components/DisclaimerDocument.tsx, src/components/RefundPolicyDocument.tsx, src/components/CookiesPolicyDocument.tsx, src/components/DpaPolicyDocument.tsx, src/components/SlaPolicyDocument.tsx, src/components/SubscriptionContractDocument.tsx, src/components/UserManualDocument.tsx, src/components/SystemFooter.tsx, src/utils/printHelper.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 884
├── LegalPoliciesModal.tsx
│     - AR: مكون واجهة (LegalPoliciesModal.tsx) ضمن نواة النظام والملفات الجذرية (الوثائق والسياسات القانونية ( — معايير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (LegalPoliciesModal.tsx) in Core Application Root exporting LegalPolicyType, LegalPoliciesModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/TermsOfServiceDocument.tsx, src/components/PrivacyPolicyDocument.tsx, src/components/DisclaimerDocument.tsx, src/components/RefundPolicyDocument.tsx, src/components/CookiesPolicyDocument.tsx, src/components/DpaPolicyDocument.tsx, src/components/SlaPolicyDocument.tsx, src/components/SubscriptionContractDocument.tsx, src/components/UserManualDocument.tsx, src/utils/printHelper.ts]
│     - Imported By (4): [src/App.tsx, src/components/CorporateWebsite.tsx, src/components/SapEnterpriseLoginPortal.tsx, src/components/TrustCenterView.tsx]
│     - Category: component
│     - Lines: 934
├── LoginModal.tsx
│     - AR: مكون واجهة (LoginModal.tsx) ضمن نواة النظام والملفات الجذرية (قراءة رسالة الخطأ المحفوظة (إن وجدت) عند تحميل الشاشة   // هذ — ا يضمن ظهور الرسالة حتى لو قام النظام بعمل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (LoginModal.tsx) in Core Application Root exporting LoginModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/auth/SignupForm.tsx, src/types/erp.ts, src/lib/supabaseClient.ts, src/services/tenantIsolationService.ts, src/services/registrationRequestsService.ts, src/utils/encryption.ts]
│     - Imported By (2): [src/App.tsx, src/components/CorporateWebsite.tsx]
│     - Category: component
│     - Lines: 512
├── MasterSupportCommunicationView.tsx
│     - AR: مكون واجهة (MasterSupportCommunicationView.tsx) ضمن نواة النظام والملفات الجذرية (التعميم الإداري — الإشعار الجماعي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MasterSupportCommunicationView.tsx) in Core Application Root exporting MasterSupportCommunicationView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/masterTasksService.ts, src/services/notificationSoundService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 338
├── MedoErpBrochureView.tsx
│     - AR: مكون واجهة (MedoErpBrochureView.tsx) ضمن نواة النظام والملفات الجذرية (المؤسسة النشطة — الحل التقني الموحد لإدارة شركتك بالكامل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MedoErpBrochureView.tsx) in Core Application Root exporting MedoErpBrochureView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/utils/printHelper.ts, src/services/tenantIsolationService.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1130
├── MinistryFinancePortal.tsx
│     - AR: مكون واجهة (MinistryFinancePortal.tsx) ضمن نواة النظام والملفات الجذرية (حساب الإجماليات (محاكاة للبيانات، يمكنك ربطها بجداول الفواتير — لاحقاً)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MinistryFinancePortal.tsx) in Core Application Root exporting MinistryFinancePortal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 106
├── MobileBottomNav.tsx
│     - AR: مكون واجهة (MobileBottomNav.tsx) ضمن نواة النظام والملفات الجذرية. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MobileBottomNav.tsx) in Core Application Root exporting MobileBottomNav. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/Sidebar.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 13
├── MobileDocumentDetailModal.tsx
│     - AR: مكون واجهة (MobileDocumentDetailModal.tsx) ضمن نواة النظام والملفات الجذرية (الرجوع — إشعار دائن / مرتجع مبيعات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MobileDocumentDetailModal.tsx) in Core Application Root exporting DetailDocument, MobileDocumentDetailModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 480
├── MobileFloatingActionButton.tsx
│     - AR: مكون واجهة (MobileFloatingActionButton.tsx) ضمن نواة النظام والملفات الجذرية (فاتورة مبيعات جديدة — قيد يومية محاسبي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MobileFloatingActionButton.tsx) in Core Application Root exporting MobileFloatingActionButton. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/Sidebar.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 136
├── MobileHomeHub.tsx
│     - AR: مكون واجهة (MobileHomeHub.tsx) ضمن نواة النظام والملفات الجذرية (لوحة التحكم الرئيسية — لوحة التحكم). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MobileHomeHub.tsx) in Core Application Root exporting MobileHomeHub. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/Sidebar.tsx, src/types/erp.ts, src/services/erpStorage.ts, src/context/PlanContext.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 494
├── MobileNotificationsSheet.tsx
│     - AR: مكون واجهة (MobileNotificationsSheet.tsx) ضمن نواة النظام والملفات الجذرية (مركز الإشعارات والتنبيهات الرقابية — تنبيه تدقيق محاسبي فوري). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MobileNotificationsSheet.tsx) in Core Application Root exporting MobileNotificationsSheet. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/Sidebar.tsx, src/types/erp.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 153
├── MobileTopBar.tsx
│     - AR: مكون واجهة (MobileTopBar.tsx) ضمن نواة النظام والملفات الجذرية (للسماح بتمرير أي خصائص أخرى دون أخطاء — القائمة الرئيسية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MobileTopBar.tsx) in Core Application Root exporting MobileTopBar. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/Sidebar.tsx, src/types/erp.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 102
├── MohasibDataMigrationWizard.tsx
│     - AR: مكون واجهة (MohasibDataMigrationWizard.tsx) ضمن نواة النظام والملفات الجذرية (تعذر قراءة ملف النسخة الاحتياطية. يرجى التأكد من صيغة الملف. — حدث خطأ أثناء ترحيل البيانات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MohasibDataMigrationWizard.tsx) in Core Application Root exporting MohasibDataMigrationWizard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/mohasibMigrationService.ts, src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1032
├── OfflineSyncCenter.tsx
│     - AR: مكون واجهة (OfflineSyncCenter.tsx) ضمن نواة النظام والملفات الجذرية (بدء الاتصال بخادم السحابة وفحص التوافق... — فاتورة مبيعات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (OfflineSyncCenter.tsx) in Core Application Root exporting OfflineSyncCenter. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/localSyncEngine.ts, src/components/PWAInstallButton.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1237
├── OnboardingWizard.tsx
│     - AR: مكون واجهة (OnboardingWizard.tsx) ضمن نواة النظام والملفات الجذرية (حالات استيراد ملف الحسابات — تقسيم النص إلى أسطر وأعمدة (يدعم الفاصلة أو الفاصلة المنقوطة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (OnboardingWizard.tsx) in Core Application Root exporting OnboardingWizard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [None]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 208
├── PWAInstallButton.tsx
│     - AR: مكون واجهة (PWAInstallButton.tsx) ضمن نواة النظام والملفات الجذرية (يعمل كتطبيق سطح مكتب / هاتف مستقل ( — كتطبيق مستقل يعمل بدون إنترنت). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PWAInstallButton.tsx) in Core Application Root exporting PWAInstallButton. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر OfflineSyncCenter.tsx.
│     - Imports From: [src/hooks/usePWAInstall.ts]
│     - Imported By (2): [src/components/OfflineSyncCenter.tsx, src/components/Sidebar.tsx]
│     - Category: component
│     - Lines: 187
├── PatentCertificateView.tsx
│     - AR: مكون واجهة (PatentCertificateView.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة براءة الاختراع الرسمية رقم (6) — شهادة براءة الاختراع والابتكار السيادي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PatentCertificateView.tsx) in Core Application Root exporting PatentCertificateView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/BzmtLogo.tsx, src/utils/printHelper.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 149
├── PrintDocumentModal.tsx
│     - AR: مكون واجهة (PrintDocumentModal.tsx) ضمن نواة النظام والملفات الجذرية (الوضع المشرق) — الوضع الليلي)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PrintDocumentModal.tsx) in Core Application Root exporting PrintDocumentModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/shareService.ts, src/services/pdfExporter.ts, src/utils/calendarUtils.ts, src/services/tenantIsolationService.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 2130
├── PrivacyPolicyDocument.tsx
│     - AR: مكون واجهة (PrivacyPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (سياسة الخصوصية وسرية البيانات — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PrivacyPolicyDocument.tsx) in Core Application Root exporting PrivacyPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [None]
│     - Imported By (3): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx, src/pages/marketing/LegalPages.tsx]
│     - Category: component
│     - Lines: 836
├── PurchasesAndReturnsView.tsx
│     - AR: مكون واجهة (PurchasesAndReturnsView.tsx) ضمن نواة النظام والملفات الجذرية (رقم الفاتورة / المستند — المورد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PurchasesAndReturnsView.tsx) in Core Application Root exporting PurchasesAndReturnsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/pdfExporter.ts, src/lib/supabaseClient.ts, src/types/erp.ts, src/services/erpStorage.ts, src/utils/formatters.ts, src/utils/zatca.ts, src/components/QuickAddModals.tsx, src/components/ColumnCustomizer.tsx, src/components/Combobox.tsx, src/components/procurement/ProcurementCyclePanel.tsx, src/services/procurementService.ts, src/services/branchAccountingService.ts, src/components/common/CameraInvoiceScannerModal.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 2603
├── QuickAddModals.tsx
│     - AR: مكون واجهة (QuickAddModals.tsx) ضمن نواة النظام والملفات الجذرية (إضافة عميل سريع) // — غير مسجل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (QuickAddModals.tsx) in Core Application Root exporting QuickAddCustomerModal, QuickAddVendorModal, QuickAddItemModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ExpensesAndRevenuesView.tsx.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (3): [src/components/ExpensesAndRevenuesView.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/SalesAndReturnsView.tsx]
│     - Category: component
│     - Lines: 898
├── RefundPolicyDocument.tsx
│     - AR: مكون واجهة (RefundPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة سياسة الاسترداد الرسمية ( — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (RefundPolicyDocument.tsx) in Core Application Root exporting RefundPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [None]
│     - Imported By (2): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx]
│     - Category: component
│     - Lines: 926
├── RegistrationRequestsView.tsx
│     - AR: مكون واجهة (RegistrationRequestsView.tsx) ضمن نواة النظام والملفات الجذرية (الأساسية (150 — ريال سنوياً)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (RegistrationRequestsView.tsx) in Core Application Root exporting RegistrationRequestsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/registrationRequestsService.ts, src/services/notificationSoundService.ts, src/services/notificationService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 444
├── RoleAndPermissionsManager.tsx
│     - AR: مكون واجهة (RoleAndPermissionsManager.tsx) ضمن نواة النظام والملفات الجذرية (المركز الرئيسي - صنعاء — يرجى إدخال مسمى الدور الوظيفي بالعربية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (RoleAndPermissionsManager.tsx) in Core Application Root exporting RoleAndPermissionsManager. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SystemSettingsView.tsx.
│     - Imports From: [src/types/erp.ts, src/data/initialERPData.ts, src/services/fuePointsService.ts, src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/components/SystemSettingsView.tsx]
│     - Category: component
│     - Lines: 872
├── RoleSwitchingToolbar.tsx
│     - AR: مكون واجهة (RoleSwitchingToolbar.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة المعتمدة — المدير العام (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (RoleSwitchingToolbar.tsx) in Core Application Root exporting RoleSwitchingToolbar. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/components/Sidebar.tsx, src/services/notificationSoundService.ts, src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 413
├── RolesAndPermissionsManagementView.tsx
│     - AR: مكون واجهة (RolesAndPermissionsManagementView.tsx) ضمن نواة النظام والملفات الجذرية (المدير العام (الإدارة العليا) — كامل الصلاحيات والتحكم السيادي بجميع مفاصل المنشأة، التقارير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (RolesAndPermissionsManagementView.tsx) in Core Application Root exporting RolePermissionConfig, RoleSwitchAuditLogEntry, RolesAndPermissionsManagementView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/components/Sidebar.tsx, src/services/tenantIsolationService.ts, src/App.tsx, src/utils/printHelper.ts, src/services/branchAccountingService.ts, src/services/fuePointsService.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1472
├── SalesAndReturnsView.tsx
│     - AR: مكون واجهة (SalesAndReturnsView.tsx) ضمن نواة النظام والملفات الجذرية (رقم الفاتورة / المستند — العميل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SalesAndReturnsView.tsx) in Core Application Root exporting SalesAndReturnsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/FormNavigationBar.tsx, src/services/invoiceService.ts, src/services/branchAccountingService.ts, src/lib/supabaseClient.ts, src/services/fuePointsService.ts, src/services/pdfExporter.ts, src/types/erp.ts, src/services/erpStorage.ts, src/utils/formatters.ts, src/utils/zatca.ts, src/components/QuickAddModals.tsx, src/components/ElectronicInvoicingModule.tsx, src/components/ColumnCustomizer.tsx, src/components/Combobox.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 2838
├── SapComplianceReportModal.tsx
│     - AR: مكون واجهة (SapComplianceReportModal.tsx) ضمن نواة النظام والملفات الجذرية (إدارة النسخة التجريبية والتراخيص ( — مدة تجربة 30 يوماً مع قفل آمن، ترخيص أحادي المستخدم، شروط موث). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SapComplianceReportModal.tsx) in Core Application Root exporting SapComplianceReportModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SapEnterpriseLoginPortal.tsx.
│     - Imports From: [src/utils/printHelper.ts]
│     - Imported By (2): [src/components/SapEnterpriseLoginPortal.tsx, src/components/TrustCenterView.tsx]
│     - Category: component
│     - Lines: 374
├── SapEnterpriseLoginPortal.tsx
│     - AR: مكون واجهة (SapEnterpriseLoginPortal.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد المتحدة للتجارة — بيئة الإنتاج الفعلي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SapEnterpriseLoginPortal.tsx) in Core Application Root exporting SapClientOption, SAP_CLIENTS, SapWarehouseOption. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SapUniversalSearchModal.tsx.
│     - Imports From: [src/services/firebase.ts, src/services/recaptcha.ts, src/services/securityAuditService.ts, src/components/LegalPoliciesModal.tsx, src/components/SapComplianceReportModal.tsx, src/services/erpStorage.ts, src/components/SapUniversalSearchModal.tsx, src/data/preGeneratedTenants.ts, src/services/notificationSoundService.ts, src/services/tenantIsolationService.ts, src/components/SovereignAdminGuardView.tsx, src/services/adminPortalSecurityService.ts, src/services/tenantSecurityService.ts, src/components/TenantAuditLogModal.tsx, src/components/AnalogClock.tsx, src/types/erp.ts, src/components/BzmtLogo.tsx, src/components/ShowcaseGallery.tsx]
│     - Imported By (1): [src/components/SapUniversalSearchModal.tsx]
│     - Category: component
│     - Lines: 1930
├── SapOnboardingModal.tsx
│     - AR: مكون واجهة (SapOnboardingModal.tsx) ضمن نواة النظام والملفات الجذرية (عمليات — استكشاف شجرة الحسابات والدليل المالي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SapOnboardingModal.tsx) in Core Application Root exporting SapOnboardingModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [None]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 852
├── SapUniversalSearchModal.tsx
│     - AR: مكون واجهة (SapUniversalSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (عميل مؤسسي رئيسي ( — مجموعة تجارية / تصنيع / تقنية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SapUniversalSearchModal.tsx) in Core Application Root exporting SearchResultItem, SapUniversalSearchModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/data/preGeneratedTenants.ts, src/components/SapEnterpriseLoginPortal.tsx, src/services/notificationSoundService.ts]
│     - Imported By (2): [src/App.tsx, src/components/SapEnterpriseLoginPortal.tsx]
│     - Category: component
│     - Lines: 575
├── ScheduledBackupView.tsx
│     - AR: مكون واجهة (ScheduledBackupView.tsx) ضمن نواة النظام والملفات الجذرية (يرجى توليد مفتاح التشفير أولاً. — متغيرات البيئة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ScheduledBackupView.tsx) in Core Application Root exporting ScheduledBackupView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/cryptoBackup.ts, src/services/sqlDumpService.ts]
│     - Imported By (3): [src/App.tsx, src/components/SystemSettingsView.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 308
├── SecuritySessionsAndAuditView.tsx
│     - AR: مكون واجهة (SecuritySessionsAndAuditView.tsx) ضمن نواة النظام والملفات الجذرية (وإلغاء صلاحيتها فوراً. — طبقة تشفير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SecuritySessionsAndAuditView.tsx) in Core Application Root exporting SecuritySessionsAndAuditView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SystemSettingsView.tsx.
│     - Imports From: [src/services/securityAuditService.ts, src/services/localSyncEngine.ts, src/types/erp.ts]
│     - Imported By (1): [src/components/SystemSettingsView.tsx]
│     - Category: component
│     - Lines: 576
├── SendStatementModal.tsx
│     - AR: مكون واجهة (SendStatementModal.tsx) ضمن نواة النظام والملفات الجذرية (العميل المكرم — رصيد مدين مستحق بقيمة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SendStatementModal.tsx) in Core Application Root exporting SendStatementModalProps, SendStatementModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/statementService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 432
├── ShareDocumentModal.tsx
│     - AR: مكون واجهة (ShareDocumentModal.tsx) ضمن نواة النظام والملفات الجذرية (اليمن ( — السعودية (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ShareDocumentModal.tsx) in Core Application Root exporting ShareData, ShareDocumentModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/shareService.ts, src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 499
├── ShowcaseGallery.tsx
│     - AR: مكون واجهة (ShowcaseGallery.tsx) ضمن نواة النظام والملفات الجذرية (شاهد قوة منظومة — الشاشة الرسمية المعتمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ShowcaseGallery.tsx) in Core Application Root exporting ShowcaseGallery. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر CorporateWebsite.tsx.
│     - Imports From: [src/data/showcaseGalleryData.ts, src/components/ShowcaseSnapshotVisualizer.tsx, src/services/notificationSoundService.ts]
│     - Imported By (2): [src/components/CorporateWebsite.tsx, src/components/SapEnterpriseLoginPortal.tsx]
│     - Category: component
│     - Lines: 558
├── ShowcaseSnapshotVisualizer.tsx
│     - AR: مكون واجهة (ShowcaseSnapshotVisualizer.tsx) ضمن نواة النظام والملفات الجذرية (حالة السجل / المستند — معتمد ومرحل آلياً). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ShowcaseSnapshotVisualizer.tsx) in Core Application Root exporting ShowcaseSnapshotVisualizer. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ShowcaseGallery.tsx.
│     - Imports From: [src/data/showcaseGalleryData.ts]
│     - Imported By (1): [src/components/ShowcaseGallery.tsx]
│     - Category: component
│     - Lines: 228
├── Sidebar.tsx
│     - AR: القائمة الجانبية التفاعلية للنظام التي تعرض الأقسام والوحدات المحاسبية وتتحقق من صلاحيات الباقة وتعرض اسم المنشأة الفعلي.
│     - EN: Interactive collapsible navigation sidebar grouping ERP modules, validating subscription plan access, and displaying active tenant info.
│     - Usage: يُعرض بجانب المحتوى الرئيسي للتنقل السريع بين كافة وحدات النظام.
│     - Imports From: [src/components/PWAInstallButton.tsx, src/components/BzmtLogo.tsx, src/config/env.ts, src/services/tenantIsolationService.ts, src/context/PlanContext.tsx, src/lib/supabaseClient.ts, src/config/plans.ts]
│     - Imported By (17): [src/App.tsx, src/components/AccountingWorkflowTester.tsx, src/components/AiVoiceSearchModal.tsx, src/components/Dashboard.tsx, src/components/GlobalSearchModal.tsx, src/components/Header.tsx, src/components/IntegratedErpSuiteView.tsx, src/components/MobileBottomNav.tsx (+9 more)]
│     - Category: component
│     - Lines: 623
├── SlaPolicyDocument.tsx
│     - AR: مكون واجهة (SlaPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (اتفاقية مستوى الخدمة ( — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SlaPolicyDocument.tsx) in Core Application Root exporting SlaPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [None]
│     - Imported By (2): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx]
│     - Category: component
│     - Lines: 200
├── SmartAiJournalModal.tsx
│     - AR: مكون واجهة (SmartAiJournalModal.tsx) ضمن نواة النظام والملفات الجذرية (سداد إيجار فرع صنعاء بمبلغ 450 — ريال يمني نقداً من الخزينة الرئيسية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SmartAiJournalModal.tsx) in Core Application Root exporting SmartAiJournalModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر JournalEntriesView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/JournalEntriesView.tsx]
│     - Category: component
│     - Lines: 336
├── SmartCustomerSearch.tsx
│     - AR: مكون واجهة (SmartCustomerSearch.tsx) ضمن نواة النظام والملفات الجذرية (ابحث عن العميل بالاسم، الهاتف، أو الكود... — ميزة دفتر الاتصالات غير مدعومة في هذا المتصفح. يمكنك البحث با). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SmartCustomerSearch.tsx) in Core Application Root exporting SmartCustomerSearch. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر ARChecksManagement.tsx.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (5): [src/components/ARChecksManagement.tsx, src/components/ARClearingCenter.tsx, src/components/ARCreditDebitMemos.tsx, src/components/AREWalletsManagement.tsx, src/components/ARExchangeTransfers.tsx]
│     - Category: component
│     - Lines: 196
├── SovereignAdminGuardView.tsx
│     - AR: مكون واجهة (SovereignAdminGuardView.tsx) ضمن نواة النظام والملفات الجذرية (دقيقة قفل — يرجى إدخال بيانات الدخول السيادية.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SovereignAdminGuardView.tsx) in Core Application Root exporting SovereignAdminGuardView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SapEnterpriseLoginPortal.tsx.
│     - Imports From: [src/services/adminPortalSecurityService.ts, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/components/SapEnterpriseLoginPortal.tsx]
│     - Category: component
│     - Lines: 154
├── SovereignRejuvenationModal.tsx
│     - AR: مكون واجهة (SovereignRejuvenationModal.tsx) ضمن نواة النظام والملفات الجذرية (مركز الإنعاش والتطهير السيادي السحابي — تفريغ الذاكرة، تسريع الـ). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SovereignRejuvenationModal.tsx) in Core Application Root exporting SovereignRejuvenationModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/sovereignRejuvenationService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 273
├── StrictIsolationManager.tsx
│     - AR: مكون واجهة (StrictIsolationManager.tsx) ضمن نواة النظام والملفات الجذرية (ميدو تك للحلول البرمجية السحابية — بدر عايض محمد (المؤسس)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (StrictIsolationManager.tsx) in Core Application Root exporting ActiveSessionRecord, LeakScanResult, StrictIsolationManager. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/tenantIsolationService.ts, src/services/notificationSoundService.ts, src/utils/printHelper.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 859
├── StrictSessionIsolationView.tsx
│     - AR: مكون واجهة (StrictSessionIsolationView.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد التجارية — الزرقاء النبيلة (ش.م.ي)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (StrictSessionIsolationView.tsx) in Core Application Root exporting StrictSessionIsolationView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/tenantIsolationService.ts, src/services/notificationSoundService.ts, src/utils/printHelper.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 433
├── SubscriptionContractDocument.tsx
│     - AR: مكون واجهة (SubscriptionContractDocument.tsx) ضمن نواة النظام والملفات الجذرية (شركة النخبة للتجارة والاستيراد — أحمد محمد عبد الله). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SubscriptionContractDocument.tsx) in Core Application Root exporting SubscriptionContractDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [None]
│     - Imported By (2): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx]
│     - Category: component
│     - Lines: 775
├── SubscriptionPlansView.tsx
│     - AR: مكون واجهة (SubscriptionPlansView.tsx) ضمن نواة النظام والملفات الجذرية (الشروط والأحكام — فشل تحديث الباقة، يرجى المحاولة مرة أخرى.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SubscriptionPlansView.tsx) in Core Application Root exporting SubscriptionPlansView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/context/PlanContext.tsx, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 302
├── SyncStatusIndicator.tsx
│     - AR: مكون واجهة (SyncStatusIndicator.tsx) ضمن نواة النظام والملفات الجذرية (جاري الاتصال بالسحابة وفحص التوافق... — المزامنة عند الشحن فقط). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SyncStatusIndicator.tsx) in Core Application Root exporting SyncStatusIndicator. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/localSyncEngine.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 611
├── SystemAlertCenterView.tsx
│     - AR: مكون واجهة (SystemAlertCenterView.tsx) ضمن نواة النظام والملفات الجذرية (نغمة البنك الملكية ( — رنين تتابعي نقي مستوحى من البنوك السويسرية الفاخرة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SystemAlertCenterView.tsx) in Core Application Root exporting SystemAlertCenterView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/notificationSoundService.ts, src/services/cloudSecurityService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 600
├── SystemAuditReportView.tsx
│     - AR: مكون واجهة (SystemAuditReportView.tsx) ضمن نواة النظام والملفات الجذرية (الأستاذ بدر عايض محمد — المرحلة الأولى). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SystemAuditReportView.tsx) in Core Application Root exporting SystemAuditReportView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/pdfExporter.ts, src/services/tenantIsolationService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 400
├── SystemDeployCard.tsx
│     - AR: مكون واجهة (SystemDeployCard.tsx) ضمن نواة النظام والملفات الجذرية (معلومات الإصدار والنشر الرسمي المعتمد — السحابي الموحد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SystemDeployCard.tsx) in Core Application Root exporting FullVersionDeployCard, ClientIconsOnlyDeployStatus, SystemDeployCard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SystemFooter.tsx.
│     - Imports From: [src/config/appConfig.ts, src/utils/authUtils.ts]
│     - Imported By (1): [src/components/SystemFooter.tsx]
│     - Category: component
│     - Lines: 408
├── SystemFooter.tsx
│     - AR: مكون واجهة (SystemFooter.tsx) ضمن نواة النظام والملفات الجذرية (معلومات الإصدار والنشر الرسمي المعتمد ( — حالة النشر). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SystemFooter.tsx) in Core Application Root exporting LegalDocTab, DeploymentMetadataCard, SystemFooter. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/BzmtLogo.tsx, src/config/appConfig.ts, src/services/liveDeploymentSyncService.ts, src/components/SystemDeployCard.tsx]
│     - Imported By (5): [src/App.tsx, src/components/CorporateWebsite.tsx, src/components/LegalDocumentsPage.tsx, src/components/UserManualView.tsx, src/components/marketing/MarketingLayout.tsx]
│     - Category: component
│     - Lines: 489
├── SystemPromptsHistoryDashboard.tsx
│     - AR: مكون واجهة (SystemPromptsHistoryDashboard.tsx) ضمن نواة النظام والملفات الجذرية (المسؤول التنفيذي ( — إلى الحافظة بنجاح). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SystemPromptsHistoryDashboard.tsx) in Core Application Root exporting SystemPromptsHistoryDashboard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر AdminDeviceManagerView.tsx.
│     - Imports From: [src/services/systemPromptsHistoryService.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/AdminDeviceManagerView.tsx]
│     - Category: component
│     - Lines: 883
├── SystemSettingsView.tsx
│     - AR: مكون واجهة (SystemSettingsView.tsx) ضمن نواة النظام والملفات الجذرية (بيانات الشركة — بيانات الشركة والمنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SystemSettingsView.tsx) in Core Application Root exporting SystemSettingsView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/utils/calendarUtils.ts, src/components/CurrencySettingsView.tsx, src/components/InventorySettingsSubView.tsx, src/components/RoleAndPermissionsManager.tsx, src/components/ScheduledBackupView.tsx, src/services/erpStorage.ts, src/services/themeManager.ts, src/types/theme.ts, src/components/SecuritySessionsAndAuditView.tsx, src/components/CentralAuditLogsView.tsx, src/services/centralAuditLogService.ts, src/lib/supabaseClient.ts, src/services/tenantIsolationService.ts, src/components/FiscalYearClosingView.tsx, src/components/store/StoreOrdersManager.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 1385
├── SystemUpdateModal.tsx
│     - AR: مكون واجهة (SystemUpdateModal.tsx) ضمن نواة النظام والملفات الجذرية (إعادة تعيين الحالة (تُستخدم عند الإغلاق بعد التحديث الناجح) — إغلاق آمن). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SystemUpdateModal.tsx) in Core Application Root exporting SystemUpdateModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/localSyncEngine.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 330
├── TasksManagementView.tsx
│     - AR: مكون واجهة (TasksManagementView.tsx) ضمن نواة النظام والملفات الجذرية (بدر (مدير المنصة) — بدر عايض زياد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (TasksManagementView.tsx) in Core Application Root exporting TasksManagementView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/masterTasksService.ts, src/services/notificationSoundService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 706
├── TenantAuditLogModal.tsx
│     - AR: مكون واجهة (TenantAuditLogModal.tsx) ضمن نواة النظام والملفات الجذرية (سجل التدقيق الأمني - بوابة المنشآت والعملاء — توثيق كافة عمليات الدخول، وفشل التحقق، والحظر التلقائي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (TenantAuditLogModal.tsx) in Core Application Root exporting TenantAuditLogModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر SapEnterpriseLoginPortal.tsx.
│     - Imports From: [src/services/tenantSecurityService.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/SapEnterpriseLoginPortal.tsx]
│     - Category: component
│     - Lines: 244
├── TermsOfServiceDocument.tsx
│     - AR: مكون واجهة (TermsOfServiceDocument.tsx) ضمن نواة النظام والملفات الجذرية (شروط استخدام منصة — آخر تحديث). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (TermsOfServiceDocument.tsx) in Core Application Root exporting TermsOfServiceDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [src/utils/printHelper.ts]
│     - Imported By (3): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx, src/pages/marketing/LegalPages.tsx]
│     - Category: component
│     - Lines: 928
├── ThemeStudioView.tsx
│     - AR: مكون واجهة (ThemeStudioView.tsx) ضمن نواة النظام والملفات الجذرية (فشل في قراءة ملف الثيم — الرمز المدخل لا يمثل ملف ثيم صالح). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ThemeStudioView.tsx) in Core Application Root exporting ThemeStudioView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/tenantIsolationService.ts, src/types/theme.ts, src/services/themeManager.ts, src/types/erp.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 1899
├── TimelinesScheduleView.tsx
│     - AR: مكون واجهة (TimelinesScheduleView.tsx) ضمن نواة النظام والملفات الجذرية (بدر عايض زياد — المرحلة الأولى). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (TimelinesScheduleView.tsx) in Core Application Root exporting TimelinesScheduleView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/masterTasksService.ts, src/services/notificationSoundService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 384
├── Toast.tsx
│     - AR: مكون واجهة (Toast.tsx) ضمن نواة النظام والملفات الجذرية. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (Toast.tsx) in Core Application Root exporting ToastProps, Toast. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر JournalEntriesView.tsx.
│     - Imports From: [None]
│     - Imported By (3): [src/components/JournalEntriesView.tsx, src/components/VendorsAndAPView.tsx, src/components/VouchersView.tsx]
│     - Category: component
│     - Lines: 64
├── TrialExpiredScreen.tsx
│     - AR: مكون واجهة (TrialExpiredScreen.tsx) ضمن نواة النظام والملفات الجذرية (مرحباً، أريد الاشتراك في نظام — انتهت الفترة التجريبية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (TrialExpiredScreen.tsx) in Core Application Root exporting TrialExpiredScreen. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 71
├── TrustCenterView.tsx
│     - AR: مكون واجهة (TrustCenterView.tsx) ضمن نواة النظام والملفات الجذرية (مركز الثقة والأمان المؤسسي ( — معايير الأمان، الامتثال والخصوصية في). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (TrustCenterView.tsx) in Core Application Root exporting TrustCenterView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/components/LegalPoliciesModal.tsx, src/components/SapComplianceReportModal.tsx]
│     - Imported By (3): [src/App.tsx, src/components/CorporateWebsite.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 401
├── UnauthorizedAccessView.tsx
│     - AR: مكون واجهة (UnauthorizedAccessView.tsx) ضمن نواة النظام والملفات الجذرية (هذه الوحدة المحاسبية — مدير النظام). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (UnauthorizedAccessView.tsx) in Core Application Root exporting UnauthorizedAccessView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 129
├── UpgradePrompt.tsx
│     - AR: مكون واجهة (UpgradePrompt.tsx) ضمن نواة النظام والملفات الجذرية (ترقية الباقة مطلوبة — غير متاحة في باقتك الحالية.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (UpgradePrompt.tsx) in Core Application Root exporting UpgradePrompt. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/context/PlanContext.tsx, src/config/plans.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 92
├── UserManualDocument.tsx
│     - AR: مكون واجهة (UserManualDocument.tsx) ضمن نواة النظام والملفات الجذرية (دليل المستخدم النهائي — آخر تحديث). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (UserManualDocument.tsx) in Core Application Root exporting UserManualDocument. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر LegalDocumentsPage.tsx.
│     - Imports From: [src/utils/printHelper.ts]
│     - Imported By (2): [src/components/LegalDocumentsPage.tsx, src/components/LegalPoliciesModal.tsx]
│     - Category: component
│     - Lines: 296
├── UserManualView.tsx
│     - AR: مكون واجهة (UserManualView.tsx) ضمن نواة النظام والملفات الجذرية (شركة البدر للأدوية والمستلزمات الطبية — كافة الوحدات (الكل)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (UserManualView.tsx) in Core Application Root exporting UserManualView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/utils/printHelper.ts, src/components/Sidebar.tsx, src/types/erp.ts, src/components/SystemFooter.tsx, src/services/pdfExporter.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 2077
├── VendorsAndAPView.tsx
│     - AR: مكون واجهة (VendorsAndAPView.tsx) ضمن نواة النظام والملفات الجذرية (رمز المورد — اسم المورد والشركة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (VendorsAndAPView.tsx) in Core Application Root exporting VendorsAndAPView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/services/tenantIsolationService.ts, src/types/erp.ts, src/services/erpStorage.ts, src/components/ColumnCustomizer.tsx, src/services/vendorService.ts, src/components/Toast.tsx, src/lib/supabaseClient.ts, src/services/fuePointsService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 798
├── VouchersView.tsx
│     - AR: مكون واجهة (VouchersView.tsx) ضمن نواة النظام والملفات الجذرية (جلب الفواتير من السحابة عند فتح النافذة — بدون مركز تكلفة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (VouchersView.tsx) in Core Application Root exporting VouchersView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/formatters.ts, src/lib/supabaseClient.ts, src/services/voucherService.ts, src/services/branchAccountingService.ts, src/components/Toast.tsx, src/components/Combobox.tsx]
│     - Imported By (1): [src/App.tsx]
│     - Category: component
│     - Lines: 644
└── ZatcaVatReturnGenerator.tsx
      - AR: مكون واجهة (ZatcaVatReturnGenerator.tsx) ضمن نواة النظام والملفات الجذرية (إقرار ضريبة القيمة المضافة — للسنة المالية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (ZatcaVatReturnGenerator.tsx) in Core Application Root exporting ZatcaVatReturnGenerator. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل نواة النظام والملفات الجذرية أو يُستدعى عبر التوجيه الداخلي.
      - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/components/ExportPdfButton.tsx]
      - Imported By (0): [None]
      - Category: component
      - Lines: 204
```

### 📁 `src/components/accounting/` (1 files)

```text
src/components/accounting/
└── BalanceReconciliationForm.tsx
      - AR: مكون واجهة (BalanceReconciliationForm.tsx) ضمن وحدة المحاسبة والمطابقات المالية (خمر - عمران — نموذج مصادقة ومطابقة رصيد رسمي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (BalanceReconciliationForm.tsx) in Accounting & Balance Reconciliation Module exporting BalanceReconciliationForm. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة المحاسبة والمطابقات المالية أو يُستدعى عبر GeneralLedgerView.tsx.
      - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts]
      - Imported By (1): [src/components/GeneralLedgerView.tsx]
      - Category: component
      - Lines: 576
```

### 📁 `src/components/auth/` (1 files)

```text
src/components/auth/
└── SignupForm.tsx
      - AR: مكون واجهة (SignupForm.tsx) ضمن وحدة التسجيل والمصادقة (تجارة عامة واستيراد — يرجى كتابة اسم المنشأة أو الشركة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (SignupForm.tsx) in Authentication & Registration Module exporting SignupForm. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة التسجيل والمصادقة أو يُستدعى عبر LoginModal.tsx.
      - Imports From: [src/data/preGeneratedTenants.ts, src/services/tenantIsolationService.ts]
      - Imported By (1): [src/components/LoginModal.tsx]
      - Category: component
      - Lines: 277
```

### 📁 `src/components/common/` (6 files)

```text
src/components/common/
├── BalanceAttestationModal.tsx
│     - AR: مكون واجهة (BalanceAttestationModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (يعتبر هذا الرصيد صحيحاً ومعتمداً ما لم يتم المراجعة والاعتراض — خلال عشرة (10) أيام من تاريخ هذا المستند. بعد هذه المدة، لا ي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (BalanceAttestationModal.tsx) in Shared UI, Printing & Document Utilities exporting AttestationStatementRow, AttestationCustomerInfo, LEGAL_ATTESTATION_NOTICE. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل المكونات المشتركة والطباعة والمستندات أو يُستدعى عبر CustomersAndARView.tsx.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/shareService.ts, src/utils/printHelper.ts]
│     - Imported By (2): [src/components/CustomersAndARView.tsx, src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 527
├── CameraInvoiceScannerModal.tsx
│     - AR: مكون واجهة (CameraInvoiceScannerModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (تعذر قراءة ملف الصورة. — قراءة فاتورة المشتريات بالكاميرا (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (CameraInvoiceScannerModal.tsx) in Shared UI, Printing & Document Utilities exporting ScannedInvoiceItem, ScannedInvoiceDraft, ScannerVendorOption. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل المكونات المشتركة والطباعة والمستندات أو يُستدعى عبر PurchasesAndReturnsView.tsx.
│     - Imports From: [None]
│     - Imported By (2): [src/components/PurchasesAndReturnsView.tsx, src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 604
├── ClientCorrespondenceModal.tsx
│     - AR: مكون واجهة (ClientCorrespondenceModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (نموذج 1 — إشعار رصيد افتتاحي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ClientCorrespondenceModal.tsx) in Shared UI, Printing & Document Utilities exporting CorrespondenceCustomerInfo, CorrespondenceTemplate, DEFAULT_CORRESPONDENCE_TEMPLATES. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل المكونات المشتركة والطباعة والمستندات أو يُستدعى عبر CustomersAndARView.tsx.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/shareService.ts]
│     - Imported By (2): [src/components/CustomersAndARView.tsx, src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 420
├── ModuleErrorBoundary.tsx
│     - AR: مكون واجهة (ModuleErrorBoundary.tsx) ضمن المكونات المشتركة والطباعة والمستندات (خطأ غير متوقع في الوحدة — تعذر عرض). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ModuleErrorBoundary.tsx) in Shared UI, Printing & Document Utilities exporting ModuleErrorBoundary. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل المكونات المشتركة والطباعة والمستندات أو يُستدعى عبر Dashboard.tsx.
│     - Imports From: [None]
│     - Imported By (4): [src/components/Dashboard.tsx, src/components/Header.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx, src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 99
├── PrintPortal.tsx
│     - AR: بوابة الطباعة المعزولة عبر React Portal لتنسيق وطباعة الفواتير والتقارير بدقة على الجوال وسطح المكتب.
│     - EN: Isolated React Portal print wrapper ensuring clean A4/thermal printing across desktop and mobile browsers.
│     - Usage: يُستخدم في وحدات الفواتير والأصول والسندات والتقارير الرسمية (ملف محمي).
│     - Imports From: [None]
│     - Imported By (5): [src/components/BranchManagementView.tsx, src/components/FixedAssetsModule.tsx, src/components/HumanResourcesView.tsx, src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx, src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 234
└── SystemClockWidget.tsx
      - AR: مكون واجهة (SystemClockWidget.tsx) ضمن المكونات المشتركة والطباعة والمستندات (التاريخ الميلادي — الهجري). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (SystemClockWidget.tsx) in Shared UI, Printing & Document Utilities exporting SystemClockWidget. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل المكونات المشتركة والطباعة والمستندات أو يُستدعى عبر التوجيه الداخلي.
      - Imports From: [src/services/offlineFirstSupabaseSync.ts]
      - Imported By (0): [None]
      - Category: component
      - Lines: 140
```

### 📁 `src/components/documents/` (1 files)

```text
src/components/documents/
└── SapInvoiceTemplate.tsx
      - AR: مكون واجهة (SapInvoiceTemplate.tsx) ضمن قوالب المستندات والفواتير الرسمية (استرجاع اسم الشركة الحقيقي من — تحت المفتاح). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (SapInvoiceTemplate.tsx) in Official Invoice & Document Templates exporting SapInvoiceTemplateProps, SapInvoiceTemplate. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل قوالب المستندات والفواتير الرسمية أو يُستدعى عبر InvoicePreviewPage.tsx.
      - Imports From: [None]
      - Imported By (1): [src/pages/InvoicePreviewPage.tsx]
      - Category: component
      - Lines: 226
```

### 📁 `src/components/exchange/` (5 files)

```text
src/components/exchange/
├── ExchangeJournal.tsx
│     - AR: مكون واجهة (ExchangeJournal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (رقم العملية — التاريخ). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ExchangeJournal.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeJournal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصرافة والحوالات وودائع العملاء أو يُستدعى عبر ClientExchangeView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/ClientExchangeView.tsx]
│     - Category: component
│     - Lines: 344
├── ExchangeNewAccountModal.tsx
│     - AR: مكون واجهة (ExchangeNewAccountModal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (المركز الرئيسي — فتح حساب صرافة وأمانات جديد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ExchangeNewAccountModal.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeNewAccountModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصرافة والحوالات وودائع العملاء أو يُستدعى عبر ClientExchangeView.tsx.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (1): [src/components/ClientExchangeView.tsx]
│     - Category: component
│     - Lines: 195
├── ExchangeNotificationModal.tsx
│     - AR: مكون واجهة (ExchangeNotificationModal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (شركة مجموعة بن زياد التجارية المتحدة  عميلنا العزيز — من حساب الصرافة الخاص بكم.  الرصيد الحالي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ExchangeNotificationModal.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeNotificationModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصرافة والحوالات وودائع العملاء أو يُستدعى عبر ClientExchangeView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/ClientExchangeView.tsx]
│     - Category: component
│     - Lines: 189
├── ExchangeQuickOps.tsx
│     - AR: مكون واجهة (ExchangeQuickOps.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (الخزينة الرئيسية — الكمية المطلوبة (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (ExchangeQuickOps.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeQuickOps. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصرافة والحوالات وودائع العملاء أو يُستدعى عبر ClientExchangeView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/ClientExchangeView.tsx]
│     - Category: component
│     - Lines: 968
└── ExchangeStatement.tsx
      - AR: مكون واجهة (ExchangeStatement.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (اختر حساب العميل المطلوب إصدار كشف الحساب له — طباعة كشف الحساب الرسمي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (ExchangeStatement.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeStatement. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة الصرافة والحوالات وودائع العملاء أو يُستدعى عبر ClientExchangeView.tsx.
      - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/utils/printHelper.ts]
      - Imported By (1): [src/components/ClientExchangeView.tsx]
      - Category: component
      - Lines: 413
```

### 📁 `src/components/inventory/` (4 files)

```text
src/components/inventory/
├── MultiUnitInventoryReportModal.tsx
│     - AR: مكون واجهة (MultiUnitInventoryReportModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (شركة الزرقاء النبيلة — كود الصنف). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MultiUnitInventoryReportModal.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting MultiUnitInventoryReportModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة المخزون والوحدات الهرمية والمستودعات أو يُستدعى عبر InventoryView.tsx.
│     - Imports From: [src/types/erp.ts, src/utils/unitHierarchyUtils.ts, src/services/erpStorage.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/InventoryView.tsx]
│     - Category: component
│     - Lines: 350
├── UnitHierarchyModal.tsx
│     - AR: مكون واجهة (UnitHierarchyModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (نصف كيلو — كرتون -). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (UnitHierarchyModal.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting UnitHierarchyModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة المخزون والوحدات الهرمية والمستودعات أو يُستدعى عبر InventoryView.tsx.
│     - Imports From: [src/types/erp.ts, src/utils/unitHierarchyUtils.ts]
│     - Imported By (1): [src/components/InventoryView.tsx]
│     - Category: component
│     - Lines: 566
├── UnitsManagerModal.tsx
│     - AR: مكون واجهة (UnitsManagerModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (وحدة صغرى — ربع كيلو). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (UnitsManagerModal.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting ManagedUnitDefinition, UnitsManagerModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة المخزون والوحدات الهرمية والمستودعات أو يُستدعى عبر InventoryView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/components/InventoryView.tsx]
│     - Category: component
│     - Lines: 302
└── WarehousesTab.tsx
      - AR: مكون واجهة (WarehousesTab.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (يرجى إدخال اسم المخزن واختيار الفرع المرتبط. — المخزن). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (WarehousesTab.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting WarehousesTab. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة المخزون والوحدات الهرمية والمستودعات أو يُستدعى عبر InventoryView.tsx.
      - Imports From: [src/types/erp.ts, src/services/procurementService.ts]
      - Imported By (2): [src/components/InventoryView.tsx, src/components/pharmacy/PharmacySystemView.tsx]
      - Category: component
      - Lines: 341
```

### 📁 `src/components/marketing/` (2 files)

```text
src/components/marketing/
├── AnalyticsTracker.tsx
│     - AR: مكون واجهة (AnalyticsTracker.tsx) ضمن مكونات البوابة التسويقية والتحليلات. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (AnalyticsTracker.tsx) in Marketing Portal & Analytics Components exporting trackEvent, AnalyticsTracker. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل مكونات البوابة التسويقية والتحليلات أو يُستدعى عبر App.tsx.
│     - Imports From: [None]
│     - Imported By (3): [src/App.tsx, src/components/marketing/MarketingLayout.tsx, src/pages/marketing/HomePage.tsx]
│     - Category: component
│     - Lines: 106
└── MarketingLayout.tsx
      - AR: مكون واجهة (MarketingLayout.tsx) ضمن مكونات البوابة التسويقية والتحليلات (الرئيسية — عن المنظومة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (MarketingLayout.tsx) in Marketing Portal & Analytics Components exporting MarketingLayout. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل مكونات البوابة التسويقية والتحليلات أو يُستدعى عبر App.tsx.
      - Imports From: [src/context/LanguageContext.tsx, src/components/marketing/AnalyticsTracker.tsx, src/components/SystemFooter.tsx]
      - Imported By (1): [src/App.tsx]
      - Category: component
      - Lines: 147
```

### 📁 `src/components/modules/` (2 files)

```text
src/components/modules/
├── QuickActionsAddonBar.tsx
│     - AR: مكون واجهة (QuickActionsAddonBar.tsx) ضمن الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي (المستودع الرئيسي — يرجى إدخال مبلغ صحيح أكبر من صفر.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (QuickActionsAddonBar.tsx) in Add-on Quick Actions & Backup Modules exporting QuickActionsAddonBar. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي أو يُستدعى عبر Dashboard.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/offlineFirstSupabaseSync.ts, src/services/tenantIsolationService.ts, src/components/Sidebar.tsx, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/Dashboard.tsx]
│     - Category: component
│     - Lines: 1003
└── SystemBackupPanel.tsx
      - AR: مكون واجهة (SystemBackupPanel.tsx) ضمن الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي (جدول المنشآت ( — جدول الاشتراكات (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (SystemBackupPanel.tsx) in Add-on Quick Actions & Backup Modules exporting SystemBackupPanelProps, SystemBackupPanel. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي أو يُستدعى عبر SuperAdminSubscriptions.tsx.
      - Imports From: [src/services/cryptoBackup.ts, src/services/sqlDumpService.ts]
      - Imported By (1): [src/pages/SuperAdminSubscriptions.tsx]
      - Category: component
      - Lines: 1477
```

### 📁 `src/components/partners/` (11 files)

```text
src/components/partners/
├── FinancialPositionTab.tsx
│     - AR: مكون واجهة (FinancialPositionTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (البيانات المالية التاريخية (يمكنك تعديلها لاحقاً) — حالات تخصيص الأعمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (FinancialPositionTab.tsx) in Partners, Equity & Profit Distribution Module exporting FinancialPositionTab. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/services/notificationSoundService.ts, src/utils/printHelper.ts, src/types/erp.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 314
├── PartnerContributionModal.tsx
│     - AR: مكون واجهة (PartnerContributionModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (صندوق المركز الرئيسي — يرجى اختيار الشريك). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnerContributionModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerContributionModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 253
├── PartnerDetailsModal.tsx
│     - AR: مكون واجهة (PartnerDetailsModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (شريك رئيسي ومؤسس — شريك متضامن / عادي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnerDetailsModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerDetailsModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 442
├── PartnerFormModal.tsx
│     - AR: مكون واجهة (PartnerFormModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (الحالات الأساسية — صنعاء - الجمهورية اليمنية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnerFormModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerFormModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 268
├── PartnerStatementTab.tsx
│     - AR: مكون واجهة (PartnerStatementTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (مساهمة في رأس المال — مساهمة عينية)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnerStatementTab.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerStatementTab. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/utils/printHelper.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 363
├── PartnerWithdrawalModal.tsx
│     - AR: مكون واجهة (PartnerWithdrawalModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (يرجى تحديد الشريك — يرجى إدخال مبلغ سحب صحيح أكبر من الصفر). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnerWithdrawalModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerWithdrawalModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 229
├── PartnersDirectoryTab.tsx
│     - AR: مكون واجهة (PartnersDirectoryTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (لمنع النص من التكسر عمودياً — شريك مدير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnersDirectoryTab.tsx) in Partners, Equity & Profit Distribution Module exporting PartnersDirectoryTab. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/services/tenantIsolationService.ts, src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 326
├── PartnersManagementView.tsx
│     - AR: مكون واجهة (PartnersManagementView.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (تمت إضافة الشريك الجديد ( — بنجاح بنسبة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnersManagementView.tsx) in Partners, Equity & Profit Distribution Module exporting PartnersManagementView. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر App.tsx.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/notificationSoundService.ts, src/services/tenantIsolationService.ts, src/components/partners/PartnersDirectoryTab.tsx, src/components/partners/ProfitDistributionTab.tsx, src/components/partners/PartnerStatementTab.tsx, src/components/partners/PartnerFormModal.tsx, src/components/partners/PartnerDetailsModal.tsx, src/components/partners/PartnerContributionModal.tsx, src/components/partners/PartnerWithdrawalModal.tsx, src/components/partners/PartnershipDocuments.tsx, src/components/partners/PartnershipHistoryTab.tsx, src/components/partners/FinancialPositionTab.tsx]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: component
│     - Lines: 335
├── PartnershipDocuments.tsx
│     - AR: مكون واجهة (PartnershipDocuments.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (مجموعة بن زياد التجارية المحدودة — البيانات المحدثة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnershipDocuments.tsx) in Partners, Equity & Profit Distribution Module exporting PartnershipDocuments. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [src/services/tenantIsolationService.ts, src/types/erp.ts]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 383
├── PartnershipHistoryTab.tsx
│     - AR: مكون واجهة (PartnershipHistoryTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (السجل التاريخي وتطور رأس المال ( — توثيق كامل لمراحل تأسيس الشركة، ضخ رؤوس الأموال، ودخول الشركا). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PartnershipHistoryTab.tsx) in Partners, Equity & Profit Distribution Module exporting PartnershipHistoryTab. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
│     - Imports From: [None]
│     - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
│     - Category: component
│     - Lines: 151
└── ProfitDistributionTab.tsx
      - AR: مكون واجهة (ProfitDistributionTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (توزيع الأرباح السنوية المعتمدة بقرار مجلس الإدارة والجمعية ال — عمومية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (ProfitDistributionTab.tsx) in Partners, Equity & Profit Distribution Module exporting ProfitDistributionTab. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة الشركاء ورأس المال وتوزيع الأرباح أو يُستدعى عبر PartnersManagementView.tsx.
      - Imports From: [src/services/tenantIsolationService.ts, src/types/erp.ts, src/services/erpStorage.ts, src/services/notificationSoundService.ts, src/utils/printHelper.ts]
      - Imported By (1): [src/components/partners/PartnersManagementView.tsx]
      - Category: component
      - Lines: 482
```

### 📁 `src/components/pharmacy/` (10 files)

```text
src/components/pharmacy/
├── PharmacyAuthGate.tsx
│     - AR: مكون واجهة (PharmacyAuthGate.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (مدير المنشأة — اسم المستخدم أو كلمة المرور غير صحيحة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacyAuthGate.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyUserAccount, getPharmacyUsersStorageKey, getPharmacySessionStorageKey. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر PharmacySystemView.tsx.
│     - Imports From: [src/utils/encryption.ts]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 332
├── PharmacyBackupPanel.tsx
│     - AR: مكون واجهة (PharmacyBackupPanel.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (إعدادات التشفير والأمان — إعدادات السحابات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacyBackupPanel.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyBackupPanelProps, PharmacyBackupPanel. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر PharmacySystemView.tsx.
│     - Imports From: [src/services/cryptoBackup.ts, src/services/sqlDumpService.ts, src/services/externalCloudDbService.ts]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 1463
├── PharmacyExpensesRevenuesTab.tsx
│     - AR: مكون واجهة (PharmacyExpensesRevenuesTab.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (إيراد / تحصيل — مصروف / سداد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacyExpensesRevenuesTab.tsx) in Pharmacy & Medical Inventory Module exporting ExpenseRevenueMeta, loadExpenseMetaMap, saveExpenseMetaEntry. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر PharmacySystemView.tsx.
│     - Imports From: [src/types/erp.ts, src/components/pharmacy/PharmacySystemView.tsx, src/components/pharmacy/pharmacyUtils.ts, src/components/common/PrintPortal.tsx]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 472
├── PharmacyGeneralModulesRenderer.tsx
│     - AR: مكون واجهة (PharmacyGeneralModulesRenderer.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (ضمان عزل المنشأة في التخزين المحلي وجلب قيود اليومية السحابية — الخاصة بالمنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacyGeneralModulesRenderer.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyGeneralModuleTab, GENERAL_MODULE_TABS, PharmacyGeneralModulesRenderer. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر PharmacySystemView.tsx.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/journalService.ts, src/services/erpStorage.ts, src/services/themeManager.ts, src/types/erp.ts, src/components/common/ModuleErrorBoundary.tsx, src/components/UserManualView.tsx, src/components/MedoErpBrochureView.tsx, src/components/EnterpriseCollaborationView.tsx, src/components/IntegratedErpSuiteView.tsx, src/components/ChartOfAccountsView.tsx, src/components/JournalEntriesView.tsx, src/components/GeneralLedgerView.tsx, src/components/CashAndBankView.tsx, src/components/FinancialReportsView.tsx, src/components/ClientExchangeView.tsx, src/components/BranchManagementView.tsx, src/components/FixedAssetsModule.tsx, src/components/CostCentersAndAssetsView.tsx, src/components/CostAccountingView.tsx, src/components/partners/PartnersManagementView.tsx, src/components/HumanResourcesView.tsx, src/pages/TeamManagementView.tsx, src/components/CurrencySettingsView.tsx, src/components/ScheduledBackupView.tsx, src/components/MohasibDataMigrationWizard.tsx, src/components/ThemeStudioView.tsx, src/components/LegalDocumentsPage.tsx, src/components/AiFinancialAdvisorModal.tsx, src/components/OfflineSyncCenter.tsx, src/components/CloudSyncDashboard.tsx, src/components/TrustCenterView.tsx, src/components/RolesAndPermissionsManagementView.tsx, src/components/Sidebar.tsx]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 876
├── PharmacyImportModal.tsx
│     - AR: مكون واجهة (PharmacyImportModal.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (الأصناف والمنتجات (المخزون) — العملاء). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacyImportModal.tsx) in Pharmacy & Medical Inventory Module exporting ImportEntityTarget, PharmacyImportModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر PharmacySystemView.tsx.
│     - Imports From: [src/components/pharmacy/pharmacyUtils.ts]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 275
├── PharmacyQuickActionsBar.tsx
│     - AR: مكون واجهة (PharmacyQuickActionsBar.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (الصندوق الرئيسي (الكاش) — خزينة الكاشير (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacyQuickActionsBar.tsx) in Pharmacy & Medical Inventory Module exporting QuickExpensePayload, PharmacyQuickActionsBar. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر PharmacySystemView.tsx.
│     - Imports From: [src/types/erp.ts, src/components/pharmacy/PharmacySystemView.tsx, src/components/pharmacy/pharmacyUtils.ts]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 488
├── PharmacySettings.tsx
│     - AR: مكون واجهة (PharmacySettings.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (خطأ في الحفظ — إعدادات المنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacySettings.tsx) in Pharmacy & Medical Inventory Module exporting PharmacySettings. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 148
├── PharmacySystemView.tsx
│     - AR: مكون واجهة (PharmacySystemView.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (وحدات النظام العام المرتبطة بالباقات ( — أصناف رئيسية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacySystemView.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyMedicine, PharmacySaleItem, PharmacySale. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر App.tsx.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/tenantIsolationService.ts, src/services/pharmacyOfflineSync.ts, src/utils/encryption.ts, src/context/PlanContext.tsx, src/config/plans.ts, src/services/fuePointsService.ts, src/types/erp.ts, src/data/initialERPData.ts, src/services/branchAccountingService.ts, src/services/procurementService.ts, src/services/pharmacyAccountingBridge.ts, src/components/common/ModuleErrorBoundary.tsx, src/components/common/PrintPortal.tsx, src/components/common/BalanceAttestationModal.tsx, src/components/common/ClientCorrespondenceModal.tsx, src/components/common/CameraInvoiceScannerModal.tsx, src/components/pharmacy/PharmacyAuthGate.tsx, src/components/pharmacy/PharmacyUnitsModal.tsx, src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx, src/components/pharmacy/PharmacyQuickActionsBar.tsx, src/components/pharmacy/PharmacyImportModal.tsx, src/components/pharmacy/PharmacyBackupPanel.tsx, src/components/inventory/WarehousesTab.tsx, src/components/procurement/ProcurementCyclePanel.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx, src/components/pharmacy/pharmacyUtils.ts]
│     - Imported By (3): [src/App.tsx, src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx, src/components/pharmacy/PharmacyQuickActionsBar.tsx]
│     - Category: component
│     - Lines: 10187
├── PharmacyUnitsModal.tsx
│     - AR: مكون واجهة (PharmacyUnitsModal.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (كيس 50 كيلو — كيس 1 كيلو). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (PharmacyUnitsModal.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyUnitDefinition, LOGICAL_UNIT_ORDER, getUnitSmallestMultiplier. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الصيدليات والمستودعات الدوائية أو يُستدعى عبر PharmacySystemView.tsx.
│     - Imports From: [None]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: component
│     - Lines: 358
└── pharmacyUtils.ts
      - AR: مكتبة أدوات مساعدة (pharmacyUtils.ts) ضمن وحدة الصيدليات والمستودعات الدوائية (ر.ي (صنعاء) — ر.ي (عدن)). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
      - EN: Utility module (pharmacyUtils.ts) in Pharmacy & Medical Inventory Module exporting ShareableSaleItem, ShareableSale, ShareableCustomer. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
      - Usage: تُستورد في 4 وحدة لتسريع العمليات المشتركة.
      - Imports From: [src/types/erp.ts]
      - Imported By (4): [src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx, src/components/pharmacy/PharmacyImportModal.tsx, src/components/pharmacy/PharmacyQuickActionsBar.tsx, src/components/pharmacy/PharmacySystemView.tsx]
      - Category: util
      - Lines: 967
```

### 📁 `src/components/procurement/` (1 files)

```text
src/components/procurement/
└── ProcurementCyclePanel.tsx
      - AR: مكون واجهة (ProcurementCyclePanel.tsx) ضمن وحدة دورة المشتريات والتوريد (المستودع الرئيسي — يرجى اختيار المخزن وإضافة صنف واحد على الأقل بكمية صحيحة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (ProcurementCyclePanel.tsx) in Procurement & Purchasing Cycle Module exporting ProcurementSection, ProcurementCyclePanel. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة دورة المشتريات والتوريد أو يُستدعى عبر PurchasesAndReturnsView.tsx.
      - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/procurementService.ts]
      - Imported By (2): [src/components/PurchasesAndReturnsView.tsx, src/components/pharmacy/PharmacySystemView.tsx]
      - Category: component
      - Lines: 1175
```

### 📁 `src/components/security/` (8 files)

```text
src/components/security/
├── BiometricApprovalModal.tsx
│     - AR: مكون واجهة (BiometricApprovalModal.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (المسؤول المالي — فشلت المصادقة البيومترية.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (BiometricApprovalModal.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting BiometricApprovalModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر JournalEntriesView.tsx.
│     - Imports From: [src/services/cloudSecurityService.ts, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/components/JournalEntriesView.tsx]
│     - Category: component
│     - Lines: 288
├── BiometricWebAuthnConfigCard.tsx
│     - AR: مكون واجهة (BiometricWebAuthnConfigCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — فشل التحقق). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (BiometricWebAuthnConfigCard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting BiometricWebAuthnConfigCard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر CloudSecurityCenterView.tsx.
│     - Imports From: [src/services/cloudSecurityService.ts]
│     - Imported By (1): [src/components/CloudSecurityCenterView.tsx]
│     - Category: component
│     - Lines: 375
├── GeoAccessMapCard.tsx
│     - AR: مكون واجهة (GeoAccessMapCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — جاري فحص الإحداثيات الجغرافية عبر السحابة السيادية...). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (GeoAccessMapCard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting GeoAccessMapCard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر CloudSecurityCenterView.tsx.
│     - Imports From: [src/services/cloudSecurityService.ts]
│     - Imported By (2): [src/components/CloudSecurityCenterView.tsx, src/components/ImmutableAuditTrailView.tsx]
│     - Category: component
│     - Lines: 593
├── GranularSessionManager.tsx
│     - AR: مكون واجهة (GranularSessionManager.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — دقيقة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (GranularSessionManager.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting GranularSessionManager. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر CloudSecurityCenterView.tsx.
│     - Imports From: [src/services/cloudSecurityService.ts]
│     - Imported By (1): [src/components/CloudSecurityCenterView.tsx]
│     - Category: component
│     - Lines: 250
├── MonthlySecurityReportsCard.tsx
│     - AR: مكون واجهة (MonthlySecurityReportsCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام — سبتمبر 2026). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (MonthlySecurityReportsCard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting MonthlySecurityReportsCard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/cloudSecurityService.ts, src/utils/printHelper.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 743
├── SecurityAnalyticsDashboard.tsx
│     - AR: مكون واجهة (SecurityAnalyticsDashboard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (محاولات الدخول الفاشلة (24 ساعة) — هجوم قاموس تم صده). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (SecurityAnalyticsDashboard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting SecurityAnalyticsDashboard. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر CloudSecurityCenterView.tsx.
│     - Imports From: [src/services/cloudSecurityService.ts]
│     - Imported By (1): [src/components/CloudSecurityCenterView.tsx]
│     - Category: component
│     - Lines: 359
├── UnencryptedDatabaseListener.tsx
│     - AR: مكون واجهة (UnencryptedDatabaseListener.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام — بنجاح وإلغاء الإنذار الأمني.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (UnencryptedDatabaseListener.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting UnencryptedDatabaseListener. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [src/services/cloudSecurityService.ts, src/services/notificationSoundService.ts]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 217
└── UnencryptedDatabasesAlertBanner.tsx
      - AR: مكون واجهة (UnencryptedDatabasesAlertBanner.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — مستمع الرقابة اللحظي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (UnencryptedDatabasesAlertBanner.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting UnencryptedDatabasesAlertBanner. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق أو يُستدعى عبر CloudSecurityCenterView.tsx.
      - Imports From: [src/services/cloudSecurityService.ts]
      - Imported By (1): [src/components/CloudSecurityCenterView.tsx]
      - Category: component
      - Lines: 168
```

### 📁 `src/components/store/` (4 files)

```text
src/components/store/
├── IsolatedStorefront.tsx
│     - AR: مكون واجهة (IsolatedStorefront.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مواد البناء — الإسمنت والحديد وأدوات الإنشاء المعتمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (IsolatedStorefront.tsx) in Isolated Storefront & Order Management Module exporting IsolatedStorefront. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة المتجر الإلكتروني المعزول وإدارة الطلبات أو يُستدعى عبر main.tsx.
│     - Imports From: [src/assets/images/binziyad_hero_showroom_1795971419619.jpg, src/assets/images/cat_building_materials_1795971420104.jpg, src/assets/images/cat_electrical_supplies_1795971420197.jpg, src/assets/images/cat_plumbing_fittings_1795971420781.jpg, src/assets/images/cat_agricultural_supplies_1795971420951.jpg, src/services/storefrontService.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: component
│     - Lines: 1386
├── StoreAIStudioModal.tsx
│     - AR: مكون واجهة (StoreAIStudioModal.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (يرجى رفع صورة للمنتج أولاً قبل التحسين. — يرجى رفع ملف صورة مباشرة من الهاتف أو الاستوديو لتحسينها.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (StoreAIStudioModal.tsx) in Isolated Storefront & Order Management Module exporting StoreAIStudioModal. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة المتجر الإلكتروني المعزول وإدارة الطلبات أو يُستدعى عبر StoreOrdersManager.tsx.
│     - Imports From: [src/services/storefrontService.ts]
│     - Imported By (2): [src/components/store/StoreOrdersManager.tsx, src/components/store/StoreOwnerBackoffice.tsx]
│     - Category: component
│     - Lines: 572
├── StoreOrdersManager.tsx
│     - AR: مكون واجهة (StoreOrdersManager.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مجموعة بن زياد التجارية المحدودة — دمج أصناف). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (StoreOrdersManager.tsx) in Isolated Storefront & Order Management Module exporting StoreOrdersManager. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل وحدة المتجر الإلكتروني المعزول وإدارة الطلبات أو يُستدعى عبر SystemSettingsView.tsx.
│     - Imports From: [src/types/erp.ts, src/services/tenantIsolationService.ts, src/services/storefrontService.ts, src/components/store/StoreAIStudioModal.tsx]
│     - Imported By (1): [src/components/SystemSettingsView.tsx]
│     - Category: component
│     - Lines: 811
└── StoreOwnerBackoffice.tsx
      - AR: مكون واجهة (StoreOwnerBackoffice.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مواد البناء — تعذر جلب أصناف المتجر). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (StoreOwnerBackoffice.tsx) in Isolated Storefront & Order Management Module exporting StoreOwnerBackoffice. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل وحدة المتجر الإلكتروني المعزول وإدارة الطلبات أو يُستدعى عبر main.tsx.
      - Imports From: [src/lib/supabaseClient.ts, src/services/storefrontService.ts, src/components/store/StoreAIStudioModal.tsx]
      - Imported By (1): [src/main.tsx]
      - Category: component
      - Lines: 679
```

### 📁 `src/components/ui/` (2 files)

```text
src/components/ui/
├── DraggableFabBar.tsx
│     - AR: مكون واجهة (DraggableFabBar.tsx) ضمن عناصر واجهة المستخدم التفاعلية (اسحب للتحريك أو انقر للطي/التوسيع — طي القائمة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
│     - EN: UI component (DraggableFabBar.tsx) in Interactive UI Controls exporting DraggableFabBar. Renders interactive views and handles user workflows scoped to the active tenant.
│     - Usage: يُعرض داخل عناصر واجهة المستخدم التفاعلية أو يُستدعى عبر التوجيه الداخلي.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: component
│     - Lines: 173
└── ZoomControls.tsx
      - AR: مكون واجهة (ZoomControls.tsx) ضمن عناصر واجهة المستخدم التفاعلية (تطبيق التكبير على الـ — تصغير الخط). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة.
      - EN: UI component (ZoomControls.tsx) in Interactive UI Controls exporting ZoomControls. Renders interactive views and handles user workflows scoped to the active tenant.
      - Usage: يُعرض داخل عناصر واجهة المستخدم التفاعلية أو يُستدعى عبر التوجيه الداخلي.
      - Imports From: [None]
      - Imported By (0): [None]
      - Category: component
      - Lines: 71
```

### 📁 `src/config/` (4 files)

```text
src/config/
├── appConfig.ts
│     - AR: ملف إعدادات وتكوين (appConfig.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات. يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (appConfig.ts) in System Configuration, Plans & Role Weights exporting VERCEL_PROJECT_NAME, OFFICIAL_APP_DOMAIN, VERCEL_APP_DOMAIN. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [None]
│     - Imported By (6): [src/components/InstantDeployModal.tsx, src/components/SystemDeployCard.tsx, src/components/SystemFooter.tsx, src/services/liveDeploymentSyncService.ts, src/services/shareService.ts, src/services/sharedLinksService.ts]
│     - Category: config
│     - Lines: 71
├── env.ts
│     - AR: ملف إعدادات وتكوين (env.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات. يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (env.ts) in System Configuration, Plans & Role Weights exporting IS_ADMIN_ENV. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [None]
│     - Imported By (5): [src/App.tsx, src/components/Dashboard.tsx, src/components/GlobalSearchModal.tsx, src/components/Header.tsx, src/components/Sidebar.tsx]
│     - Category: config
│     - Lines: 10
├── plans.ts
│     - AR: ملف إعدادات وتكوين (plans.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات (لوحة التحكم التنفيذية — الرئيسية ونظرة عامة). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (plans.ts) in System Configuration, Plans & Role Weights exporting PlanType, PlanConfig, TenantModuleOverrides. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [None]
│     - Imported By (10): [src/components/Sidebar.tsx, src/components/UpgradePrompt.tsx, src/components/pharmacy/PharmacySystemView.tsx, src/context/PlanContext.tsx, src/pages/SaaSMarketingPortal.tsx, src/pages/SignupPage.tsx, src/pages/SuperAdminSubscriptions.tsx, src/pages/marketing/PricingPage.tsx (+2 more)]
│     - Category: config
│     - Lines: 516
└── roleWeights.ts
      - AR: ملف إعدادات وتكوين (roleWeights.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات (مدير النظام — صلاحيات كاملة على كل الوحدات والإعدادات). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
      - EN: Configuration/seed module (roleWeights.ts) in System Configuration, Plans & Role Weights exporting RoleKey, RoleConfig, ROLE_WEIGHTS. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
      - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
      - Imports From: [None]
      - Imported By (2): [src/pages/SuperAdminSubscriptions.tsx, src/services/tenantIsolationService.ts]
      - Category: config
      - Lines: 103
```

### 📁 `src/context/` (4 files)

```text
src/context/
├── LanguageContext.tsx
│     - AR: مزود سياق React (LanguageContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق.
│     - EN: React Context provider (LanguageContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting LanguageProvider, useLanguage. Distributes reactive global state and configuration across the component tree.
│     - Usage: يُستخدم لتغليف المكونات وتمرير الحالة عبر خطافات السياق.
│     - Imports From: [None]
│     - Imported By (8): [src/components/marketing/MarketingLayout.tsx, src/main.tsx, src/pages/marketing/AboutPage.tsx, src/pages/marketing/BlogPage.tsx, src/pages/marketing/BlogPostDetail.tsx, src/pages/marketing/ContactPage.tsx, src/pages/marketing/HomePage.tsx, src/pages/marketing/SystemPage.tsx]
│     - Category: context
│     - Lines: 18
├── PlanContext.tsx
│     - AR: مزود سياق React (PlanContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات) (بيانات الاشتراك — دوال المزامنة). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق.
│     - EN: React Context provider (PlanContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting SubscriptionStatus, PlanContextType, PlanProvider. Distributes reactive global state and configuration across the component tree.
│     - Usage: يُستخدم لتغليف المكونات وتمرير الحالة عبر خطافات السياق.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/tenantIsolationService.ts, src/config/plans.ts, src/services/fuePointsService.ts]
│     - Imported By (8): [src/App.tsx, src/components/Dashboard.tsx, src/components/Header.tsx, src/components/MobileHomeHub.tsx, src/components/Sidebar.tsx, src/components/SubscriptionPlansView.tsx, src/components/UpgradePrompt.tsx, src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: context
│     - Lines: 453
├── TenantSettingsContext.tsx
│     - AR: مزود سياق React (TenantSettingsContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات) (تعذر جلب إعدادات المنشأة من السحابة — الحفظ المباشر أولاً في جدول). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق.
│     - EN: React Context provider (TenantSettingsContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting TenantCloudSettings, TenantSettingsProvider, useTenantSettings. Distributes reactive global state and configuration across the component tree.
│     - Usage: يُستخدم لتغليف المكونات وتمرير الحالة عبر خطافات السياق.
│     - Imports From: [src/lib/supabaseClient.ts, src/types/erp.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts]
│     - Imported By (0): [None]
│     - Category: context
│     - Lines: 296
└── ThemeContext.tsx
      - AR: مزود سياق React (ThemeContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق.
      - EN: React Context provider (ThemeContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting ThemeProvider, useTheme. Distributes reactive global state and configuration across the component tree.
      - Usage: يُستخدم لتغليف المكونات وتمرير الحالة عبر خطافات السياق.
      - Imports From: [None]
      - Imported By (0): [None]
      - Category: context
      - Lines: 46
```

### 📁 `src/data/` (7 files)

```text
src/data/
├── blogData.ts
│     - AR: ملف إعدادات وتكوين (blogData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (قصص نجاح — شريك البناء والذكاء المالي). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (blogData.ts) in Seed Data, Pre-generated Tenants & Content exporting BlogArticle, BlogData, blogData. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [None]
│     - Imported By (3): [src/components/CorporateWebsite.tsx, src/pages/marketing/BlogPage.tsx, src/pages/marketing/BlogPostDetail.tsx]
│     - Category: config
│     - Lines: 276
├── initialERPData.ts
│     - AR: ملف إعدادات وتكوين (initialERPData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (الفرع الرئيسي - صنعاء — شارع حدة - البرج التجاري). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (initialERPData.ts) in Seed Data, Pre-generated Tenants & Content exporting INITIAL_BRANCHES, ALL_SYSTEM_PERMISSIONS, INITIAL_ROLES. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (4): [src/components/EnterpriseCollaborationView.tsx, src/components/RoleAndPermissionsManager.tsx, src/components/pharmacy/PharmacySystemView.tsx, src/services/erpStorage.ts]
│     - Category: config
│     - Lines: 3400
├── initialPartnersData.ts
│     - AR: ملف إعدادات وتكوين (initialPartnersData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (عوض يحيى ناشر الهباء — صنعاء - الجمهورية اليمنية). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (initialPartnersData.ts) in Seed Data, Pre-generated Tenants & Content exporting INITIAL_PARTNERS, INITIAL_PARTNER_CONTRIBUTIONS, INITIAL_PROFIT_DISTRIBUTIONS. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (1): [src/services/erpStorage.ts]
│     - Category: config
│     - Lines: 77
├── partnersSeed.ts
│     - AR: ملف إعدادات وتكوين (partnersSeed.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (بدر عايض محمد زياد — صنعاء - اليمن). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (partnersSeed.ts) in Seed Data, Pre-generated Tenants & Content exporting INITIAL_PARTNERS_SEED. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: config
│     - Lines: 203
├── preGeneratedTenants.ts
│     - AR: ملف إعدادات وتكوين (preGeneratedTenants.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (الوظيفة — سجل المنشآت النظيف (). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (preGeneratedTenants.ts) in Seed Data, Pre-generated Tenants & Content exporting TenantRoleCredentials, PreGeneratedTenant, RegisterTenantInput. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [None]
│     - Imported By (9): [src/App.tsx, src/components/SapEnterpriseLoginPortal.tsx, src/components/SapUniversalSearchModal.tsx, src/components/auth/SignupForm.tsx, src/services/erpStorage.ts, src/services/notificationService.ts, src/services/tenantIsolationService.ts, src/services/tenantSecurityService.ts (+1 more)]
│     - Category: config
│     - Lines: 304
├── showcaseGalleryData.ts
│     - AR: ملف إعدادات وتكوين (showcaseGalleryData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (جميع الصور (90) — المبيعات والفوترة (6)). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
│     - EN: Configuration/seed module (showcaseGalleryData.ts) in Seed Data, Pre-generated Tenants & Content exporting ShowcaseItem, showcaseCategories, showcaseItemsData. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
│     - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
│     - Imports From: [None]
│     - Imported By (2): [src/components/ShowcaseGallery.tsx, src/components/ShowcaseSnapshotVisualizer.tsx]
│     - Category: config
│     - Lines: 1239
└── statdata.json
      - AR: ملف إعدادات وتكوين (statdata.json) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات. يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام.
      - EN: Configuration/seed module (statdata.json) in Seed Data, Pre-generated Tenants & Content. Defines system constants, subscription tiers, permission weights, or initial ERP datasets.
      - Usage: يُقرأ عند تهيئة النظام والتحقق من الباقات والصلاحيات.
      - Imports From: [None]
      - Imported By (1): [src/pages/marketing/BlogPostDetail.tsx]
      - Category: config
      - Lines: 50
```

### 📁 `src/db/` (3 files)

```text
src/db/
├── db.ts
│     - AR: ملف تهيئة وقاعدة بيانات (db.ts) ضمن إعدادات ومخطط قاعدة البيانات (Drizzle ORM / Postgres). يوفر عميل الاتصال السحابي أو مخطط الجداول ومجمع اتصالات PostgreSQL.
│     - EN: Core library/database module (db.ts) in Database Connection & Schema (Drizzle ORM / Postgres). Provides client SDK initialization, Drizzle schema definitions, or database pooling.
│     - Usage: يُستخدم كطبقة أساسية من قبل الخدمات ومسارات البيانات.
│     - Imports From: [src/db/schema.ts]
│     - Imported By (0): [None]
│     - Category: lib
│     - Lines: 28
├── drizzle.config.ts
│     - AR: ملف تهيئة وقاعدة بيانات (drizzle.config.ts) ضمن إعدادات ومخطط قاعدة البيانات (Drizzle ORM / Postgres). يوفر عميل الاتصال السحابي أو مخطط الجداول ومجمع اتصالات PostgreSQL.
│     - EN: Core library/database module (drizzle.config.ts) in Database Connection & Schema (Drizzle ORM / Postgres). Provides client SDK initialization, Drizzle schema definitions, or database pooling.
│     - Usage: يُستخدم كطبقة أساسية من قبل الخدمات ومسارات البيانات.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: lib
│     - Lines: 38
└── schema.ts
      - AR: ملف تهيئة وقاعدة بيانات (schema.ts) ضمن إعدادات ومخطط قاعدة البيانات (Drizzle ORM / Postgres). يوفر عميل الاتصال السحابي أو مخطط الجداول ومجمع اتصالات PostgreSQL.
      - EN: Core library/database module (schema.ts) in Database Connection & Schema (Drizzle ORM / Postgres). Provides client SDK initialization, Drizzle schema definitions, or database pooling.
      - Usage: يُستخدم كطبقة أساسية من قبل الخدمات ومسارات البيانات.
      - Imports From: [None]
      - Imported By (1): [src/db/db.ts]
      - Category: lib
      - Lines: 72
```

### 📁 `src/docs/` (11 files)

```text
src/docs/
├── ANALYTICS_GUIDE.md
│     - AR: وثيقة توثيقية بصيغة Markdown (ANALYTICS_GUIDE.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (MeDo ERP - Analytics & Monitoring Documentation). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (ANALYTICS_GUIDE.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 36
├── COOKIES_POLICY.md
│     - AR: وثيقة توثيقية بصيغة Markdown (COOKIES_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (سياسة ملفات تعريف الارتباط (Cookies Policy)). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (COOKIES_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 351
├── DISCLAIMER.md
│     - AR: وثيقة توثيقية بصيغة Markdown (DISCLAIMER.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (إخلاء المسؤولية - منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (DISCLAIMER.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 330
├── DPA_POLICY.md
│     - AR: وثيقة توثيقية بصيغة Markdown (DPA_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (اتفاقية معالجة البيانات (Data Processing Agreement - DPA)). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (DPA_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 30
├── PRIVACY_POLICY.md
│     - AR: وثيقة توثيقية بصيغة Markdown (PRIVACY_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (سياسة الخصوصية - منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (PRIVACY_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 366
├── REFUND_POLICY.md
│     - AR: وثيقة توثيقية بصيغة Markdown (REFUND_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (سياسة الاسترداد - منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (REFUND_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 318
├── SLA_POLICY.md
│     - AR: وثيقة توثيقية بصيغة Markdown (SLA_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (اتفاقية مستوى الخدمة (Service Level Agreement - SLA)). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (SLA_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 339
├── SUBSCRIPTION_CONTRACT.md
│     - AR: وثيقة توثيقية بصيغة Markdown (SUBSCRIPTION_CONTRACT.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (نموذج عقد اشتراك في منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (SUBSCRIPTION_CONTRACT.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 502
├── SYSTEM_AUDIT_REPORT.md
│     - AR: وثيقة توثيقية بصيغة Markdown (SYSTEM_AUDIT_REPORT.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (📊 تقرير المراجعة الشامل والتدقيق الفني النهائي لنظام MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (SYSTEM_AUDIT_REPORT.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 131
├── TERMS_OF_SERVICE.md
│     - AR: وثيقة توثيقية بصيغة Markdown (TERMS_OF_SERVICE.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (شروط استخدام منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
│     - EN: Markdown documentation file (TERMS_OF_SERVICE.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
│     - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: doc
│     - Lines: 612
└── USER_MANUAL.md
      - AR: وثيقة توثيقية بصيغة Markdown (USER_MANUAL.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (دليل المستخدم النهائي). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام.
      - EN: Markdown documentation file (USER_MANUAL.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content.
      - Usage: تُعرض أو تُرجع كمرجع نصي داخل بوابة الوثائق القانونية ومركز الثقة.
      - Imports From: [None]
      - Imported By (0): [None]
      - Category: doc
      - Lines: 601
```

### 📁 `src/hooks/` (1 files)

```text
src/hooks/
└── usePWAInstall.ts
      - AR: خطاف React مخصص (usePWAInstall.ts) لتغليف المنطق التفاعلي والحالة القابلة لإعادة الاستخدام. يسهل ربط المكونات بقدرات المتصفح والتطبيق مثل التثبيت PWA.
      - EN: Custom React hook (usePWAInstall.ts) encapsulating reusable stateful browser/app logic. Simplifies integrating features such as PWA installation prompts into UI components.
      - Usage: يُستدعى داخل مكونات الواجهة (مثل أزرار التثبيت والشريط العلوي).
      - Imports From: [None]
      - Imported By (1): [src/components/PWAInstallButton.tsx]
      - Category: hook
      - Lines: 62
```

### 📁 `src/lib/` (1 files)

```text
src/lib/
└── supabaseClient.ts
      - AR: تهيئة عميل Supabase المعتمد للاتصال بقاعدة البيانات السحابية والمصادقة وتنفيذ الاستعلامات المعزولة.
      - EN: Initializes and exports the singleton Supabase client for database queries, RPC calls, and cloud storage.
      - Usage: يُستورد من كافة خدمات المزامنة والفواتير والقيود والمستأجرين.
      - Imports From: [None]
      - Imported By (55): [src/App.tsx, src/components/CashAndBankView.tsx, src/components/ClientSubscriptionView.tsx, src/components/CustomersAndARView.tsx, src/components/Header.tsx, src/components/LoginModal.tsx, src/components/MinistryFinancePortal.tsx, src/components/PurchasesAndReturnsView.tsx (+47 more)]
      - Category: lib
      - Lines: 24
```

### 📁 `src/pages/` (13 files)

```text
src/pages/
├── AboutPage.tsx
│     - AR: صفحة عرض مستقلة (AboutPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (AboutPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/pages/marketing/AboutPage.tsx]
│     - Imported By (0): [None]
│     - Category: page
│     - Lines: 1
├── BlogPage.tsx
│     - AR: صفحة عرض مستقلة (BlogPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (BlogPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/pages/marketing/BlogPage.tsx]
│     - Imported By (0): [None]
│     - Category: page
│     - Lines: 1
├── BlogPostPage.tsx
│     - AR: صفحة عرض مستقلة (BlogPostPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (BlogPostPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/pages/marketing/BlogPostDetail.tsx]
│     - Imported By (0): [None]
│     - Category: page
│     - Lines: 1
├── ContactPage.tsx
│     - AR: صفحة عرض مستقلة (ContactPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (ContactPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/pages/marketing/ContactPage.tsx]
│     - Imported By (0): [None]
│     - Category: page
│     - Lines: 1
├── FilesVaultPage.tsx
│     - AR: صفحة عرض مستقلة (FilesVaultPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (جدول بيانات — نسخة احتياطية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (FilesVaultPage.tsx) in Application Pages & Access Portals exporting FilesVaultPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/services/filesVaultService.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: page
│     - Lines: 2049
├── InvoicePreviewPage.tsx
│     - AR: صفحة عرض مستقلة (InvoicePreviewPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (ميدو تك للحلول البرمجية — صنعاء - اليمن). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (InvoicePreviewPage.tsx) in Application Pages & Access Portals exporting InvoicePreviewPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/components/documents/SapInvoiceTemplate.tsx]
│     - Imported By (0): [None]
│     - Category: page
│     - Lines: 34
├── SaaSAdminPortal.tsx
│     - AR: صفحة عرض مستقلة (SaaSAdminPortal.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (النطاق الرسمي الثابت لمنظومة — السحابية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (SaaSAdminPortal.tsx) in Application Pages & Access Portals exporting BASE_URL, getTenantLoginUrl, getTenantErpUrl. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/pages/SuperAdminSubscriptions.tsx, src/lib/supabaseClient.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: page
│     - Lines: 362
├── SaaSMarketingPortal.tsx
│     - AR: صفحة عرض مستقلة (SaaSMarketingPortal.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (مرحباً، أرغب في طلب عرض سعر مخصص لباقات منظومة — السحابية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (SaaSMarketingPortal.tsx) in Application Pages & Access Portals exporting SaaSMarketingPortal. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/lib/supabaseClient.ts, src/config/plans.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: page
│     - Lines: 800
├── SecureGatewayView.tsx
│     - AR: صفحة عرض مستقلة (SecureGatewayView.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (الرمز غير صالح أو منتهي الصلاحية — إذا كان المسار /). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (SecureGatewayView.tsx) in Application Pages & Access Portals exporting SecureGatewayView. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/lib/supabaseClient.ts, src/utils/secureToken.ts, src/services/sharedLinksService.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: page
│     - Lines: 317
├── SignupPage.tsx
│     - AR: صفحة عرض مستقلة (SignupPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (يرجى إدخال اسم المنشأة. — يرجى إدخال اسم المدير المسؤول.). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (SignupPage.tsx) in Application Pages & Access Portals exporting SignupPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/lib/supabaseClient.ts, src/config/plans.ts, src/services/registrationRequestsService.ts, src/utils/encryption.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: page
│     - Lines: 559
├── SuperAdminSubscriptions.tsx
│     - AR: صفحة عرض مستقلة (SuperAdminSubscriptions.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (الواجهات والأنواع المشتركة ( — الثوابت وإعدادات الباقات (). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (SuperAdminSubscriptions.tsx) in Application Pages & Access Portals exporting PlanType, SubscriptionStatus, SubscriptionItem. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/lib/supabaseClient.ts, src/components/modules/SystemBackupPanel.tsx, src/config/roleWeights.ts, src/services/tenantIsolationService.ts, src/utils/printHelper.ts, src/config/plans.ts, src/services/registrationRequestsService.ts, src/utils/secureToken.ts, src/utils/encryption.ts, src/services/externalCloudDbService.ts, src/services/filesVaultService.ts]
│     - Imported By (2): [src/App.tsx, src/pages/SaaSAdminPortal.tsx]
│     - Category: page
│     - Lines: 8203
├── TeamManagementView.tsx
│     - AR: صفحة عرض مستقلة (TeamManagementView.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (حالة النافذة المنبثقة — حقول الموظف الجديد). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (TeamManagementView.tsx) in Application Pages & Access Portals exporting TeamManagementView. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/fuePointsService.ts]
│     - Imported By (2): [src/App.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: page
│     - Lines: 204
└── TenantLoginPage.tsx
      - AR: صفحة عرض مستقلة (TenantLoginPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (يرجى إدخال البريد الإلكتروني — مسح الجلسة القديمة وتحديد المنشأة المستهدفة (إن وجدت)). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
      - EN: Standalone page (TenantLoginPage.tsx) in Application Pages & Access Portals exporting TenantUser, handleLogin, handleForgotPassword. Provides a dedicated route view for portals, onboarding, marketing, or administration.
      - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
      - Imports From: [src/lib/supabaseClient.ts, src/services/registrationRequestsService.ts, src/utils/encryption.ts]
      - Imported By (1): [src/main.tsx]
      - Category: page
      - Lines: 647
```

### 📁 `src/pages/marketing/` (8 files)

```text
src/pages/marketing/
├── AboutPage.tsx
│     - AR: صفحة عرض مستقلة (AboutPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (الابتكار التقني — نتبنى أحدث معايير الحوسبة السحابية والذكاء المالي لتقديم حلول). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (AboutPage.tsx) in Marketing Website Pages exporting AboutPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/context/LanguageContext.tsx]
│     - Imported By (2): [src/main.tsx, src/pages/AboutPage.tsx]
│     - Category: page
│     - Lines: 216
├── BlogPage.tsx
│     - AR: صفحة عرض مستقلة (BlogPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (قراءة في — الرئيسية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (BlogPage.tsx) in Marketing Website Pages exporting BlogPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/context/LanguageContext.tsx, src/data/blogData.ts]
│     - Imported By (2): [src/main.tsx, src/pages/BlogPage.tsx]
│     - Category: page
│     - Lines: 370
├── BlogPostDetail.tsx
│     - AR: صفحة عرض مستقلة (BlogPostDetail.tsx) ضمن صفحات الموقع التسويقي التعريفي (تمت استعادة نسخة المقال ( — المؤرخة في). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (BlogPostDetail.tsx) in Marketing Website Pages exporting BlogPostDetail. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/context/LanguageContext.tsx, src/data/blogData.ts, src/data/statdata.json]
│     - Imported By (2): [src/main.tsx, src/pages/BlogPostPage.tsx]
│     - Category: page
│     - Lines: 405
├── ContactPage.tsx
│     - AR: صفحة عرض مستقلة (ContactPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (مرحباً، — الاستفسار). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (ContactPage.tsx) in Marketing Website Pages exporting ContactPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/context/LanguageContext.tsx, src/lib/supabaseClient.ts]
│     - Imported By (2): [src/main.tsx, src/pages/ContactPage.tsx]
│     - Category: page
│     - Lines: 392
├── HomePage.tsx
│     - AR: صفحة عرض مستقلة (HomePage.tsx) ضمن صفحات الموقع التسويقي التعريفي (المحاسبة والمالية (مستوى بنكي) — دليل حسابات شجري متكامل، قيود يومية آلية، وتقارير مالية فورية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (HomePage.tsx) in Marketing Website Pages exporting HomePage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/context/LanguageContext.tsx, src/components/marketing/AnalyticsTracker.tsx]
│     - Imported By (0): [None]
│     - Category: page
│     - Lines: 270
├── LegalPages.tsx
│     - AR: صفحة عرض مستقلة (LegalPages.tsx) ضمن صفحات الموقع التسويقي التعريفي. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (LegalPages.tsx) in Marketing Website Pages exporting PrivacyPage, TermsPage, DisclaimerPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/components/PrivacyPolicyDocument.tsx, src/components/TermsOfServiceDocument.tsx, src/components/DisclaimerDocument.tsx]
│     - Imported By (1): [src/main.tsx]
│     - Category: page
│     - Lines: 28
├── PricingPage.tsx
│     - AR: صفحة عرض مستقلة (PricingPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (نقاط البيع والمبيعات والمرتجعات — المخزون السلعي وحركة الأصناف). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
│     - EN: Standalone page (PricingPage.tsx) in Marketing Website Pages exporting PricingPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
│     - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
│     - Imports From: [src/lib/supabaseClient.ts, src/config/plans.ts]
│     - Imported By (1): [src/main.tsx]
│     - Category: page
│     - Lines: 319
└── SystemPage.tsx
      - AR: صفحة عرض مستقلة (SystemPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (المحاسبة والمالية (مستوى بنكي) — شجرة حسابات قياسية متعددة المستويات، قيود يومية آلية، مراكز ت). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية.
      - EN: Standalone page (SystemPage.tsx) in Marketing Website Pages exporting SystemPage. Provides a dedicated route view for portals, onboarding, marketing, or administration.
      - Usage: تُعرض كصفحة كاملة عبر موجه الصفحات أو الروابط المباشرة.
      - Imports From: [src/context/LanguageContext.tsx]
      - Imported By (0): [None]
      - Category: page
      - Lines: 239
```

### 📁 `src/services/` (60 files)

```text
src/services/
├── adminPortalSecurityService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (adminPortalSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بدر عايض محمد — الحفاظ على). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (adminPortalSecurityService.ts) in Business Logic & Cloud Integration Services exporting AuthorizedDevice, AdminAccessAuditLog, AdminPortalSecurityState. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/notificationSoundService.ts, src/services/securityAuditService.ts]
│     - Imported By (4): [src/App.tsx, src/components/AdminDeviceManagerView.tsx, src/components/SapEnterpriseLoginPortal.tsx, src/components/SovereignAdminGuardView.tsx]
│     - Category: service
│     - Lines: 983
├── branchAccountingService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (branchAccountingService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إرجاع الفرع الافتراضي للمستخدم النشط حالياً (من — أو الإعدادات)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (branchAccountingService.ts) in Business Logic & Cloud Integration Services exporting TenantUserBranchRecord, BranchFinancialRow, BranchFinancialReportSummary. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 12 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/types/erp.ts]
│     - Imported By (12): [src/components/BranchManagementView.tsx, src/components/ExpensesAndRevenuesView.tsx, src/components/FinancialReportsView.tsx, src/components/JournalEntriesView.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/RolesAndPermissionsManagementView.tsx, src/components/SalesAndReturnsView.tsx, src/components/VouchersView.tsx (+4 more)]
│     - Category: service
│     - Lines: 552
├── cashFlowEngine.ts
│     - AR: خدمة منطق أعمال وربط سحابي (cashFlowEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الخزائن، البنوك، الشيكات تحت التحصيل) — الصندوق والخزائن). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (cashFlowEngine.ts) in Business Logic & Cloud Integration Services exporting CashMovementLine, CashFlowCategorySummary, WorkingCapitalChange. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts]
│     - Imported By (1): [src/components/CashFlowStatementGenerator.tsx]
│     - Category: service
│     - Lines: 655
├── centralAuditLogService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (centralAuditLogService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (أ. بدر عايض محمد (المدير العام) — إنشاء جديد). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (centralAuditLogService.ts) in Business Logic & Cloud Integration Services exporting AuditEntityType, AuditActionKind, AuditSeverity. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/tenantIsolationService.ts, src/services/notificationSoundService.ts]
│     - Imported By (4): [src/App.tsx, src/components/CentralAuditLogsView.tsx, src/components/FiscalYearClosingView.tsx, src/components/SystemSettingsView.tsx]
│     - Category: service
│     - Lines: 547
├── cloudSecurityService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (cloudSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سبتمبر 2026 — نطاق شبكة المقر الرئيسي والألياف البصرية - صنعاء). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (cloudSecurityService.ts) in Business Logic & Cloud Integration Services exporting IpRule, FirewallConfig, EnterpriseDatabaseEncryptionStatus. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 14 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (14): [src/components/CloudSecurityCenterView.tsx, src/components/EmployeeAccessControlView.tsx, src/components/FinancialGovernanceReportsView.tsx, src/components/ImmutableAuditTrailView.tsx, src/components/JournalEntriesView.tsx, src/components/SystemAlertCenterView.tsx, src/components/security/BiometricApprovalModal.tsx, src/components/security/BiometricWebAuthnConfigCard.tsx (+6 more)]
│     - Category: service
│     - Lines: 2606
├── connectionManager.ts
│     - AR: خدمة منطق أعمال وربط سحابي (connectionManager.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (connectionManager.ts) in Business Logic & Cloud Integration Services exporting connectionManager. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 39
├── cryptoAES256.ts
│     - AR: خدمة منطق أعمال وربط سحابي (cryptoAES256.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (cryptoAES256.ts) in Business Logic & Cloud Integration Services exporting CryptoAES256Service. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (1): [src/services/localSyncEngine.ts]
│     - Category: service
│     - Lines: 180
├── cryptoBackup.ts
│     - AR: خدمة منطق أعمال وربط سحابي (cryptoBackup.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (فشل التحقق من بصمة البيانات ( — الملف قد يكون معدلاً أو تالفاً.). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (cryptoBackup.ts) in Business Logic & Cloud Integration Services exporting EncryptedPackage, calculateSHA256, encryptBackupData. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (4): [src/components/ScheduledBackupView.tsx, src/components/modules/SystemBackupPanel.tsx, src/components/pharmacy/PharmacyBackupPanel.tsx, src/services/scheduledBackupEngine.ts]
│     - Category: service
│     - Lines: 159
├── customerService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (customerService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إنشاء عميل جديد — لا نرسل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (customerService.ts) in Business Logic & Cloud Integration Services exporting createCustomer, fetchCustomers, updateCustomer. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 128
├── emailService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (emailService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (المنشأة الجديدة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (emailService.ts) in Business Logic & Cloud Integration Services exporting SendOtpOptions, EmailDispatchResult, EmailService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 124
├── erpStorage.ts
│     - AR: طبقة التخزين والتنسيق المالي (formatMoney، formatNumberOnly، الإعدادات الافتراضية، وإدارة الحالة المحلية المعزولة).
│     - EN: Core ERP storage and monetary formatting service providing currency formatters and isolated tenant persistence.
│     - Usage: ثاني أكثر ملف استيراداً في المشروع عبر المكونات المحاسبية والتقارير.
│     - Imports From: [src/types/erp.ts, src/data/initialERPData.ts, src/data/initialPartnersData.ts, src/services/tenantIsolationService.ts, src/data/preGeneratedTenants.ts]
│     - Imported By (75): [src/App.tsx, src/components/ARAdvancedAnalytics.tsx, src/components/ARChecksManagement.tsx, src/components/ARClearingCenter.tsx, src/components/ARCreditDebitMemos.tsx, src/components/AREWalletsManagement.tsx, src/components/ARExchangeTransfers.tsx, src/components/ARPaymentTermsTab.tsx (+67 more)]
│     - Category: service
│     - Lines: 1214
├── excelTemplateService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (excelTemplateService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (كود الصنف ( — اسم الصنف بالعربي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (excelTemplateService.ts) in Business Logic & Cloud Integration Services exporting downloadInventoryTemplate, parseInventoryImportFile, downloadCustomerTemplate. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (2): [src/components/CustomersAndARView.tsx, src/components/InventoryView.tsx]
│     - Category: service
│     - Lines: 253
├── externalCloudDbService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (externalCloudDbService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سحابة هواوي ( — سحابة علي بابا (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (externalCloudDbService.ts) in Business Logic & Cloud Integration Services exporting CloudDbProvider, ExternalDbConnection, ExternalDbTestResult. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/sqlDumpService.ts]
│     - Imported By (2): [src/components/pharmacy/PharmacyBackupPanel.tsx, src/pages/SuperAdminSubscriptions.tsx]
│     - Category: service
│     - Lines: 510
├── filesVaultService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (filesVaultService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إدارة الروابط المعزولة والتحقق من — الدفتر الشخصي يتطلب تعيين رمز). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (filesVaultService.ts) in Business Logic & Cloud Integration Services exporting VAULT_BUCKET_NAME, PERSONAL_VAULT_SLUG, isPersonalVaultSlug. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/utils/secureToken.ts, src/utils/encryption.ts]
│     - Imported By (2): [src/pages/FilesVaultPage.tsx, src/pages/SuperAdminSubscriptions.tsx]
│     - Category: service
│     - Lines: 837
├── firebase.ts
│     - AR: خدمة منطق أعمال وربط سحابي (firebase.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (firebase.ts) in Business Logic & Cloud Integration Services exporting app, db, auth. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 3 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (3): [src/components/SapEnterpriseLoginPortal.tsx, src/services/recaptcha.ts, src/services/sovereignRejuvenationService.ts]
│     - Category: service
│     - Lines: 8
├── fiscalClosingService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (fiscalClosingService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة إغلاق السنة المالية وتوليد قيود الإقفال المزدوجة في — تتبع نمط). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (fiscalClosingService.ts) in Business Logic & Cloud Integration Services exporting ClosingEntryType, ClosingJournalLine, FiscalYearClosingRow. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/types/erp.ts]
│     - Imported By (2): [src/components/FiscalYearClosingView.tsx, src/services/openingBalanceService.ts]
│     - Category: service
│     - Lines: 649
├── fiscalLockService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (fiscalLockService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة قفل السنوات المالية السابقة وفرض وضع القراءة فقط ( — تعتمد على حقل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (fiscalLockService.ts) in Business Logic & Cloud Integration Services exporting ClosedPeriodSummary, LockValidationResult, fetchClosedFiscalPeriods. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (1): [src/components/FiscalYearClosingView.tsx]
│     - Category: service
│     - Lines: 242
├── fuePointsService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (fuePointsService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (رصيد النقاط غير كافٍ — خصم نقاط العمليات (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (fuePointsService.ts) in Business Logic & Cloud Integration Services exporting FUE_POINTS_COST, PLAN_FUE_QUOTA, INSUFFICIENT_POINTS_MESSAGE. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 9 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/config/plans.ts]
│     - Imported By (9): [src/components/CustomersAndARView.tsx, src/components/InventoryView.tsx, src/components/RoleAndPermissionsManager.tsx, src/components/RolesAndPermissionsManagementView.tsx, src/components/SalesAndReturnsView.tsx, src/components/VendorsAndAPView.tsx, src/components/pharmacy/PharmacySystemView.tsx, src/context/PlanContext.tsx (+1 more)]
│     - Category: service
│     - Lines: 222
├── idbBackupStorage.ts
│     - AR: خدمة منطق أعمال وربط سحابي (idbBackupStorage.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (idbBackupStorage.ts) in Business Logic & Cloud Integration Services exporting IDBBackupPayload, saveBackupToIDB, getBackupFromIDB. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (2): [src/services/multiDestinationBackupService.ts, src/services/scheduledBackupEngine.ts]
│     - Category: service
│     - Lines: 121
├── inventoryService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (inventoryService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (صنف جديد — جلب الدفعات المتبقية على مجموعات متوازية (4 طلبات لكل مجموعة)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (inventoryService.ts) in Business Logic & Cloud Integration Services exporting createItem, fetchInventory, updateItem. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (1): [src/components/InventoryView.tsx]
│     - Category: service
│     - Lines: 273
├── invoiceService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (invoiceService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الوظيفة — طبقة خدمات الفواتير (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (invoiceService.ts) in Business Logic & Cloud Integration Services exporting InvoiceInput, InvoiceItemInput, InvoiceWithItems. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/branchAccountingService.ts]
│     - Imported By (1): [src/components/SalesAndReturnsView.tsx]
│     - Category: service
│     - Lines: 217
├── journalService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (journalService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (قيد يومية عام — حذف قيد وبنوده (مع حماية القيود المرحلة)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (journalService.ts) in Business Logic & Cloud Integration Services exporting JournalEntryInput, JournalLineInput, createJournalEntry. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/branchAccountingService.ts]
│     - Imported By (4): [src/components/JournalEntriesView.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx, src/services/pharmacyAccountingBridge.ts, src/services/procurementService.ts]
│     - Category: service
│     - Lines: 237
├── liveDeploymentSyncService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (liveDeploymentSyncService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الآن (منذ لحظات) — منذ دقيقة واحدة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (liveDeploymentSyncService.ts) in Business Logic & Cloud Integration Services exporting LiveDeploymentStatus, liveDeploymentSyncService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/config/appConfig.ts]
│     - Imported By (2): [src/components/InstantDeployModal.tsx, src/components/SystemFooter.tsx]
│     - Category: service
│     - Lines: 166
├── localStorageRepository.ts
│     - AR: خدمة منطق أعمال وربط سحابي (localStorageRepository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (localStorageRepository.ts) in Business Logic & Cloud Integration Services exporting LocalStorageRepository. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/erpStorage.ts, src/services/repository.ts]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 12
├── localSyncEngine.ts
│     - AR: خدمة منطق أعمال وربط سحابي (localSyncEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (فاتورة مبيعات نقدية - فرع صنعاء (مركز الأدوية) — الفرع الرئيسي - صنعاء). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (localSyncEngine.ts) in Business Logic & Cloud Integration Services exporting LocalSyncEngine. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 7 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/cryptoAES256.ts, src/services/securityAuditService.ts]
│     - Imported By (7): [src/App.tsx, src/components/Dashboard.tsx, src/components/Header.tsx, src/components/OfflineSyncCenter.tsx, src/components/SecuritySessionsAndAuditView.tsx, src/components/SyncStatusIndicator.tsx, src/components/SystemUpdateModal.tsx]
│     - Category: service
│     - Lines: 864
├── masterTasksService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (masterTasksService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إصلاح عزل الجلسات الصارم وتطهير الكاشات — تطبيق حظر تداخل الجلسات بين المنشآت وضمان فتح لوحة الإدارة ال). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (masterTasksService.ts) in Business Logic & Cloud Integration Services exporting MasterTask, MasterProject, TenantConversation. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 3 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (3): [src/components/MasterSupportCommunicationView.tsx, src/components/TasksManagementView.tsx, src/components/TimelinesScheduleView.tsx]
│     - Category: service
│     - Lines: 454
├── mohasibMigrationService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (mohasibMigrationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (العملاء / المدينون) — العميل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (mohasibMigrationService.ts) in Business Logic & Cloud Integration Services exporting MohasibAccount, MohasibCustomer, MohasibVendor. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (1): [src/components/MohasibDataMigrationWizard.tsx]
│     - Category: service
│     - Lines: 1066
├── multiCloudDatabaseService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (multiCloudDatabaseService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (كيوكيو — علي بابا كلاود (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (multiCloudDatabaseService.ts) in Business Logic & Cloud Integration Services exporting CloudDatabaseStatus, CloudSyncLog, MultiCloudDatabaseService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 270
├── multiDestinationBackupService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (multiDestinationBackupService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (رمز الوصول ( — الخاص بـ). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (multiDestinationBackupService.ts) in Business Logic & Cloud Integration Services exporting LocalVaultSnapshot, LocalBackupSnapshot, MultiDestinationBackupService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/erpStorage.ts, src/services/idbBackupStorage.ts]
│     - Imported By (1): [src/services/scheduledBackupEngine.ts]
│     - Category: service
│     - Lines: 534
├── notificationService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (notificationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (متصفح الويب الآمن — منشأة جديدة سجلت في). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (notificationService.ts) in Business Logic & Cloud Integration Services exporting MASTER_ADMIN_PRIMARY_EMAIL, MASTER_ADMIN_BACKUP_EMAIL, MASTER_ADMIN_WHATSAPP. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/data/preGeneratedTenants.ts, src/services/securityAuditService.ts]
│     - Imported By (2): [src/components/RegistrationRequestsView.tsx, src/services/tenantTestHelper.ts]
│     - Category: service
│     - Lines: 188
├── notificationSoundService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (notificationSoundService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سندات الصرف والمدفوعات المالية — تشغيل نغمة الخزينة عند إصدار أو اعتماد سند صرف نقدي أو بنكي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (notificationSoundService.ts) in Business Logic & Cloud Integration Services exporting SoundType, WhatsAppNotificationPayload, FinancialMovementEventType. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 41 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (41): [src/App.tsx, src/components/ActiveSessionsView.tsx, src/components/CentralAuditLogsView.tsx, src/components/CorporateWebsite.tsx, src/components/EmployeeAccessControlView.tsx, src/components/FinancialGovernanceReportsView.tsx, src/components/FirstLoginWelcomeModal.tsx, src/components/FormNavigationBar.tsx (+33 more)]
│     - Category: service
│     - Lines: 464
├── offlineDb.ts
│     - AR: خدمة منطق أعمال وربط سحابي (offlineDb.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (offlineDb.ts) in Business Logic & Cloud Integration Services exporting initOfflineDb, enqueueMutation, getMutationQueue. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (2): [src/services/offlineFirstSupabaseSync.ts, src/services/syncEngine.ts]
│     - Category: service
│     - Lines: 80
├── offlineFirstSupabaseSync.ts
│     - AR: خدمة منطق أعمال وربط سحابي (offlineFirstSupabaseSync.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (تعذر مزامنة بعض السجلات — تعذر مزامنة السجل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (offlineFirstSupabaseSync.ts) in Business Logic & Cloud Integration Services exporting OfflineSyncStatus, offlineFirstSync. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/offlineDb.ts, src/services/tenantIsolationService.ts]
│     - Imported By (4): [src/components/ExpensesAndRevenuesView.tsx, src/components/InventoryView.tsx, src/components/common/SystemClockWidget.tsx, src/components/modules/QuickActionsAddonBar.tsx]
│     - Category: service
│     - Lines: 306
├── openingBalanceService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (openingBalanceService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة ترحيل الأرصدة الافتتاحية للسنة المالية الجديدة (العملاء، — الموردون، الصناديق، البنوك، المخزون، والحسابات الدائمة)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (openingBalanceService.ts) in Business Logic & Cloud Integration Services exporting OpeningEntityType, FiscalOpeningBalanceRow, RollForwardInput. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/types/erp.ts, src/services/fiscalClosingService.ts]
│     - Imported By (1): [src/components/FiscalYearClosingView.tsx]
│     - Category: service
│     - Lines: 578
├── pdfExporter.ts
│     - AR: خدمة منطق أعمال وربط سحابي (pdfExporter.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سند قيد محاسبي عام ( — سند قبض مالي رسمي (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (pdfExporter.ts) in Business Logic & Cloud Integration Services exporting exportElementToPdf, getTodayFormattedDate, exportInvoiceToPdf. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 8 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/utils/calendarUtils.ts, src/utils/printHelper.ts]
│     - Imported By (8): [src/components/CashFlowStatementGenerator.tsx, src/components/ExportPdfButton.tsx, src/components/FinancialReportsView.tsx, src/components/PrintDocumentModal.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/SalesAndReturnsView.tsx, src/components/SystemAuditReportView.tsx, src/components/UserManualView.tsx]
│     - Category: service
│     - Lines: 991
├── pharmacyAccountingBridge.ts
│     - AR: خدمة منطق أعمال وربط سحابي (pharmacyAccountingBridge.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (محفظة جوالي الإلكترونية ( — محفظة جيب الإلكترونية (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (pharmacyAccountingBridge.ts) in Business Logic & Cloud Integration Services exporting PharmacyAccountingSyncResult, LinkedJournalEntrySummary, syncPharmacySaleToAccounting. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/journalService.ts, src/services/voucherService.ts]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: service
│     - Lines: 477
├── pharmacyOfflineSync.ts
│     - AR: خدمة منطق أعمال وربط سحابي (pharmacyOfflineSync.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (pharmacyOfflineSync.ts) in Business Logic & Cloud Integration Services exporting PharmacySyncTable, PharmacyQueuedMutation, PharmacyOfflineSnapshot. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (1): [src/components/pharmacy/PharmacySystemView.tsx]
│     - Category: service
│     - Lines: 394
├── postgresRepository.ts
│     - AR: خدمة منطق أعمال وربط سحابي (postgresRepository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (postgresRepository.ts) in Business Logic & Cloud Integration Services exporting PostgresRepository. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/erpStorage.ts, src/services/repository.ts, src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: service
│     - Lines: 92
├── procurementService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (procurementService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إدارة المخازن ( — المستودع الرئيسي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (procurementService.ts) in Business Logic & Cloud Integration Services exporting WarehouseRecord, PurchaseRequestItem, PurchaseRequestStatus. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/services/journalService.ts, src/services/erpStorage.ts, src/services/tenantIsolationService.ts, src/types/erp.ts]
│     - Imported By (4): [src/components/PurchasesAndReturnsView.tsx, src/components/inventory/WarehousesTab.tsx, src/components/pharmacy/PharmacySystemView.tsx, src/components/procurement/ProcurementCyclePanel.tsx]
│     - Category: service
│     - Lines: 1080
├── recaptcha.ts
│     - AR: خدمة منطق أعمال وربط سحابي (recaptcha.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بنجاح (مستوى الأمان). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (recaptcha.ts) in Business Logic & Cloud Integration Services exporting RECAPTCHA_SITE_KEY, initFirebaseAppCheck, loadRecaptchaScript. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/firebase.ts]
│     - Imported By (1): [src/components/SapEnterpriseLoginPortal.tsx]
│     - Category: service
│     - Lines: 134
├── registrationRequestsService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (registrationRequestsService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (شركة إبراهيم كراع للتجارة والاستيراد — صنعاء - شارع حدة التجاري). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (registrationRequestsService.ts) in Business Logic & Cloud Integration Services exporting RegistrationRequest, ActiveSessionItem, CloudRegistrationInput. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 6 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/config/plans.ts, src/utils/encryption.ts]
│     - Imported By (6): [src/components/ActiveSessionsView.tsx, src/components/LoginModal.tsx, src/components/RegistrationRequestsView.tsx, src/pages/SignupPage.tsx, src/pages/SuperAdminSubscriptions.tsx, src/pages/TenantLoginPage.tsx]
│     - Category: service
│     - Lines: 842
├── repository.ts
│     - AR: خدمة منطق أعمال وربط سحابي (repository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (repository.ts) in Business Logic & Cloud Integration Services exporting ERPRepository. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 3 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/erpStorage.ts]
│     - Imported By (3): [src/App.tsx, src/services/localStorageRepository.ts, src/services/postgresRepository.ts]
│     - Category: service
│     - Lines: 6
├── scheduledBackupEngine.ts
│     - AR: خدمة منطق أعمال وربط سحابي (scheduledBackupEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (نسخة آلية مشفرة ومحفوظة عبر قنوات النسخ الاحتياطي المتعددة بن — مرفوع لسحابة هواوي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (scheduledBackupEngine.ts) in Business Logic & Cloud Integration Services exporting ScheduledBackupEngine. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/services/cryptoBackup.ts, src/services/multiDestinationBackupService.ts, src/services/idbBackupStorage.ts, src/lib/supabaseClient.ts, src/services/tenantIsolationService.ts]
│     - Imported By (1): [src/App.tsx]
│     - Category: service
│     - Lines: 507
├── securityAuditService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (securityAuditService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (صنعاء، اليمن — كمبيوتر مكتبي (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (securityAuditService.ts) in Business Logic & Cloud Integration Services exporting ActiveSession, AuditActionType, AuditRiskLevel. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 8 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/notificationSoundService.ts]
│     - Imported By (8): [src/components/AdminDeviceManagerView.tsx, src/components/Header.tsx, src/components/SapEnterpriseLoginPortal.tsx, src/components/SecuritySessionsAndAuditView.tsx, src/services/adminPortalSecurityService.ts, src/services/localSyncEngine.ts, src/services/notificationService.ts, src/services/sovereignRejuvenationService.ts]
│     - Category: service
│     - Lines: 626
├── shareService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (shareService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للحلول البرمجية — المركز الرئيسي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (shareService.ts) in Business Logic & Cloud Integration Services exporting TenantDetailsOverride, ShareDocumentPayload, normalizePhoneNumber. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 5 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/erp.ts, src/services/erpStorage.ts, src/config/appConfig.ts, src/services/tenantIsolationService.ts, src/services/sharedLinksService.ts]
│     - Imported By (5): [src/components/CustomersAndARView.tsx, src/components/PrintDocumentModal.tsx, src/components/ShareDocumentModal.tsx, src/components/common/BalanceAttestationModal.tsx, src/components/common/ClientCorrespondenceModal.tsx]
│     - Category: service
│     - Lines: 483
├── sharedLinksService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (sharedLinksService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (دالة متزامنة لتوليد رابط مشاركة مؤقت بصيغة آمنة فوراً وتسجيله — في السحابة بالخلفية). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (sharedLinksService.ts) in Business Logic & Cloud Integration Services exporting SharedDocumentType, SharedLinkRecord, createTemporaryShareLink. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/config/appConfig.ts, src/services/tenantIsolationService.ts, src/utils/secureToken.ts]
│     - Imported By (2): [src/pages/SecureGatewayView.tsx, src/services/shareService.ts]
│     - Category: service
│     - Lines: 175
├── soundService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (soundService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (soundService.ts) in Business Logic & Cloud Integration Services. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/notificationSoundService.ts]
│     - Imported By (1): [src/components/AdminDeviceManagerView.tsx]
│     - Category: service
│     - Lines: 7
├── sovereignRejuvenationService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (sovereignRejuvenationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة الإنعاش والتطهير السيادي السحابي الشاملة لـ — تقوم هذه الخدمة بأقوى وسائل إنعاش النظام). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (sovereignRejuvenationService.ts) in Business Logic & Cloud Integration Services exporting RejuvenationPhase, RejuvenationResult, sovereignRejuvenationService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/firebase.ts, src/services/notificationSoundService.ts, src/services/securityAuditService.ts]
│     - Imported By (1): [src/components/SovereignRejuvenationModal.tsx]
│     - Category: service
│     - Lines: 304
├── sqlDumpService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (sqlDumpService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الهروب الآمن من النصوص والقيم بصيغة — القياسية). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (sqlDumpService.ts) in Business Logic & Cloud Integration Services exporting SqlExportSummary, SqlImportSummary, escapeSqlValue. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (4): [src/components/ScheduledBackupView.tsx, src/components/modules/SystemBackupPanel.tsx, src/components/pharmacy/PharmacyBackupPanel.tsx, src/services/externalCloudDbService.ts]
│     - Category: service
│     - Lines: 1478
├── statementService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (statementService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للحلول البرمجية والمحاسبية — المركز الرئيسي - صنعاء). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (statementService.ts) in Business Logic & Cloud Integration Services exporting StatementTransaction, StatementCompanyInfo, generateCustomerStatementPdf. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (1): [src/components/SendStatementModal.tsx]
│     - Category: service
│     - Lines: 316
├── storefrontService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (storefrontService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (مجموعة بن زياد التجارية المحدودة — مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية (أسمدة،). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (storefrontService.ts) in Business Logic & Cloud Integration Services exporting DEFAULT_STORE_COMPANY_NAME, DEFAULT_STORE_ACTIVITY, DEFAULT_STORE_ADDRESS. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (4): [src/components/store/IsolatedStorefront.tsx, src/components/store/StoreAIStudioModal.tsx, src/components/store/StoreOrdersManager.tsx, src/components/store/StoreOwnerBackoffice.tsx]
│     - Category: service
│     - Lines: 1285
├── supabaseARService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (supabaseARService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة مزامنة وحدة العملاء والذمم مع — العملاء (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (supabaseARService.ts) in Business Logic & Cloud Integration Services exporting fetchCustomers, upsertCustomer, bulkUpsertCustomers. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts, src/types/erp.ts]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 349
├── syncEngine.ts
│     - AR: خدمة منطق أعمال وربط سحابي (syncEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (syncEngine.ts) in Business Logic & Cloud Integration Services exporting syncEngine. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/offlineDb.ts, src/lib/supabaseClient.ts]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 69
├── systemPromptsHistoryService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (systemPromptsHistoryService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (تأسيس المعمارية والهيكل المالي الشجري — تأسيس نظام محاسبي وإداري متكامل (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (systemPromptsHistoryService.ts) in Business Logic & Cloud Integration Services exporting SystemPromptRecord, SystemPromptsHistoryService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (1): [src/components/SystemPromptsHistoryDashboard.tsx]
│     - Category: service
│     - Lines: 200
├── tenantIsolationService.ts
│     - AR: خدمة العزل الصارم للمنشآت (Multi-Tenant Isolation) وإدارة المعرف النشط activeSlug وبيانات الشركة المعزولة.
│     - EN: Strict multi-tenant isolation service resolving the active tenant slug, isolated storage keys, and company metadata.
│     - Usage: تُستخدم في كل وحدة وخدمة لضمان فصل بيانات كل منشأة عن الأخرى (ملف محمي).
│     - Imports From: [src/data/preGeneratedTenants.ts, src/config/roleWeights.ts, src/lib/supabaseClient.ts]
│     - Imported By (59): [src/App.tsx, src/components/ARShareModal.tsx, src/components/AssetUsefulLifeTimeline.tsx, src/components/CashAndBankView.tsx, src/components/CashFlowStatementGenerator.tsx, src/components/ClientExchangeView.tsx, src/components/CorporateWebsite.tsx, src/components/CostAccountingView.tsx (+51 more)]
│     - Category: service
│     - Lines: 519
├── tenantSecurityService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (tenantSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للأنظمة والحلول الذكية — مستخدم النظام). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (tenantSecurityService.ts) in Business Logic & Cloud Integration Services exporting TenantAccessAuditLog, TenantAttemptsState, TenantSecurityService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/tenantIsolationService.ts, src/data/preGeneratedTenants.ts]
│     - Imported By (2): [src/components/SapEnterpriseLoginPortal.tsx, src/components/TenantAuditLogModal.tsx]
│     - Category: service
│     - Lines: 390
├── tenantTestHelper.ts
│     - AR: خدمة منطق أعمال وربط سحابي (tenantTestHelper.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (شركة سبأ الذهبية للتجارة العامة والاستيراد — تجارة عامة واستيراد وتصدير). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (tenantTestHelper.ts) in Business Logic & Cloud Integration Services exporting TestTenantSeedData, SEED_TEST_TENANTS, generate10TestTenantsHelper. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/data/preGeneratedTenants.ts, src/services/notificationService.ts]
│     - Imported By (0): [None]
│     - Category: service
│     - Lines: 187
├── themeManager.ts
│     - AR: خدمة منطق أعمال وربط سحابي (themeManager.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بنية ملف الثيم غير متوافقة مع معايير — ثيم مستورد مخصص). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (themeManager.ts) in Business Logic & Cloud Integration Services exporting ThemeManager. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 4 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/types/theme.ts]
│     - Imported By (4): [src/App.tsx, src/components/SystemSettingsView.tsx, src/components/ThemeStudioView.tsx, src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx]
│     - Category: service
│     - Lines: 499
├── vendorService.ts
│     - AR: خدمة منطق أعمال وربط سحابي (vendorService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (مورد جديد — نُعيد الخطأ بصيغة مقروءة لكي نعرضه في التنبيه). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (vendorService.ts) in Business Logic & Cloud Integration Services exporting createVendor, fetchVendors, deleteVendor. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/lib/supabaseClient.ts]
│     - Imported By (1): [src/components/VendorsAndAPView.tsx]
│     - Category: service
│     - Lines: 79
└── voucherService.ts
      - AR: خدمة منطق أعمال وربط سحابي (voucherService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (غير محدد — سند مالي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
      - EN: Business logic and integration service (voucherService.ts) in Business Logic & Cloud Integration Services exporting createVoucher, fetchVouchers, voucherService. Handles data persistence, cloud synchronization, security checks, or domain calculations.
      - Usage: تُستورد في 2 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
      - Imports From: [src/lib/supabaseClient.ts, src/services/branchAccountingService.ts]
      - Imported By (2): [src/components/VouchersView.tsx, src/services/pharmacyAccountingBridge.ts]
      - Category: service
      - Lines: 45
```

### 📁 `src/services/storage/` (4 files)

```text
src/services/storage/
├── CloudProviderAdapters.ts
│     - AR: خدمة منطق أعمال وربط سحابي (CloudProviderAdapters.ts) ضمن محولات التخزين السحابي متعدد المزودين (قاعدة مشتركة لكل مزودي السحابة ( — ملاحظة مهمة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (CloudProviderAdapters.ts) in Multi-Cloud Tenant Storage Adapters exporting AlibabaCloudAdapter, HuaweiCloudAdapter, QiniuCloudAdapter. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/storage/TenantStorageAdapter.ts]
│     - Imported By (1): [src/services/storage/TenantStorageManager.ts]
│     - Category: service
│     - Lines: 104
├── FirebaseAdapter.ts
│     - AR: خدمة منطق أعمال وربط سحابي (FirebaseAdapter.ts) ضمن محولات التخزين السحابي متعدد المزودين. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (FirebaseAdapter.ts) in Multi-Cloud Tenant Storage Adapters exporting FirebaseAdapter. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 1 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [src/services/storage/TenantStorageAdapter.ts]
│     - Imported By (1): [src/services/storage/TenantStorageManager.ts]
│     - Category: service
│     - Lines: 90
├── TenantStorageAdapter.ts
│     - AR: خدمة منطق أعمال وربط سحابي (TenantStorageAdapter.ts) ضمن محولات التخزين السحابي متعدد المزودين (واجهة موحدة لتخزين المنشآت — كل مزود خدمة يجب أن ينفذ هذه الواجهة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
│     - EN: Business logic and integration service (TenantStorageAdapter.ts) in Multi-Cloud Tenant Storage Adapters exporting TenantData, TenantStorageAdapter. Handles data persistence, cloud synchronization, security checks, or domain calculations.
│     - Usage: تُستورد في 3 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
│     - Imports From: [None]
│     - Imported By (3): [src/services/storage/CloudProviderAdapters.ts, src/services/storage/FirebaseAdapter.ts, src/services/storage/TenantStorageManager.ts]
│     - Category: service
│     - Lines: 30
└── TenantStorageManager.ts
      - AR: خدمة منطق أعمال وربط سحابي (TenantStorageManager.ts) ضمن محولات التخزين السحابي متعدد المزودين (مدير التخزين متعدد المزودين — الاستراتيجية). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام.
      - EN: Business logic and integration service (TenantStorageManager.ts) in Multi-Cloud Tenant Storage Adapters exporting TenantStorageManager, tenantStorageManager. Handles data persistence, cloud synchronization, security checks, or domain calculations.
      - Usage: تُستورد في 0 ملفات لتنفيذ العمليات الخلفية ومعالجة البيانات.
      - Imports From: [src/services/storage/TenantStorageAdapter.ts, src/services/storage/FirebaseAdapter.ts, src/services/storage/CloudProviderAdapters.ts]
      - Imported By (0): [None]
      - Category: service
      - Lines: 72
```

### 📁 `src/styles/` (1 files)

```text
src/styles/
└── theme.css
      - AR: ملف أنماط CSS (theme.css) لتحديد المتغيرات البصرية وخصائص المظهر الداكن والفاتح. ينسق الألوان والخطوط والانتقالات على مستوى التطبيق.
      - EN: CSS stylesheet (theme.css) defining visual tokens, color variables, and typography rules. Controls consistent styling and theme rendering across the application.
      - Usage: يُحمّل ضمن حزمة الأنماط الأساسية للتطبيق.
      - Imports From: [None]
      - Imported By (0): [None]
      - Category: style
      - Lines: 128
```

### 📁 `src/types/` (3 files)

```text
src/types/
├── costAccounting.ts
│     - AR: ملف تعريفات TypeScript (costAccounting.ts) ضمن تعريفات الأنواع البرمجية (TypeScript Interfaces). يوثق هياكل البيانات والواجهات البرمجية لضمان اتساق النظام وتكامل الوحدات.
│     - EN: TypeScript type definitions file (costAccounting.ts) in TypeScript Domain Type Definitions. Defines strongly-typed interfaces and contracts shared across ERP modules.
│     - Usage: يُستورد على مستوى الأنواع (Types) في المكونات والخدمات.
│     - Imports From: [None]
│     - Imported By (1): [src/components/CostAccountingView.tsx]
│     - Category: type
│     - Lines: 103
├── erp.ts
│     - AR: المرجع الأساسي لتعريفات TypeScript الخاصة بالنظام المحاسبي (الحسابات، القيود، الفواتير، الأصول، الفروع، الصناديق).
│     - EN: Core TypeScript definitions for all ERP entities including accounts, journal entries, invoices, assets, branches, and vaults.
│     - Usage: يُستورد في أغلب مكونات وخدمات النظام لضمان سلامة الأنواع (ملف محمي).
│     - Imports From: [None]
│     - Imported By (121): [src/App.tsx, src/components/ARAdvancedAnalytics.tsx, src/components/ARChecksManagement.tsx, src/components/ARClearingCenter.tsx, src/components/ARCreditDebitMemos.tsx, src/components/AREWalletsManagement.tsx, src/components/ARExchangeTransfers.tsx, src/components/ARPaymentTermsTab.tsx (+113 more)]
│     - Category: type
│     - Lines: 1459
└── theme.ts
      - AR: ملف تعريفات TypeScript (theme.ts) ضمن تعريفات الأنواع البرمجية (TypeScript Interfaces). يوثق هياكل البيانات والواجهات البرمجية لضمان اتساق النظام وتكامل الوحدات.
      - EN: TypeScript type definitions file (theme.ts) in TypeScript Domain Type Definitions. Defines strongly-typed interfaces and contracts shared across ERP modules.
      - Usage: يُستورد على مستوى الأنواع (Types) في المكونات والخدمات.
      - Imports From: [None]
      - Imported By (3): [src/components/SystemSettingsView.tsx, src/components/ThemeStudioView.tsx, src/services/themeManager.ts]
      - Category: type
      - Lines: 1504
```

### 📁 `src/utils/` (9 files)

```text
src/utils/
├── authUtils.ts
│     - AR: مكتبة أدوات مساعدة (authUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
│     - EN: Utility module (authUtils.ts) in Formatting, Encryption & Print Utilities exporting UserSessionData, checkAdminPrivileges, checkTenantSession. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
│     - Usage: تُستورد في 1 وحدة لتسريع العمليات المشتركة.
│     - Imports From: [None]
│     - Imported By (1): [src/components/SystemDeployCard.tsx]
│     - Category: util
│     - Lines: 91
├── calendarUtils.ts
│     - AR: مكتبة أدوات مساعدة (calendarUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (ربيع الأول — ربيع الآخر). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
│     - EN: Utility module (calendarUtils.ts) in Formatting, Encryption & Print Utilities exporting HIJRI_MONTH_NAMES_AR, GREGORIAN_MONTH_NAMES_AR, ARABIC_WEEKDAYS. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
│     - Usage: تُستورد في 7 وحدة لتسريع العمليات المشتركة.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (7): [src/components/CashFlowStatementGenerator.tsx, src/components/CentralAuditLogsView.tsx, src/components/Header.tsx, src/components/PrintDocumentModal.tsx, src/components/SystemSettingsView.tsx, src/services/pdfExporter.ts, src/utils/formatters.ts]
│     - Category: util
│     - Lines: 372
├── encryption.ts
│     - AR: مكتبة أدوات مساعدة (encryption.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
│     - EN: Utility module (encryption.ts) in Formatting, Encryption & Print Utilities exporting getAdminEncryptionKey, getTenantEncryptionKey, getSessionEncryptionKey. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
│     - Usage: تُستورد في 8 وحدة لتسريع العمليات المشتركة.
│     - Imports From: [None]
│     - Imported By (8): [src/components/LoginModal.tsx, src/components/pharmacy/PharmacyAuthGate.tsx, src/components/pharmacy/PharmacySystemView.tsx, src/pages/SignupPage.tsx, src/pages/SuperAdminSubscriptions.tsx, src/pages/TenantLoginPage.tsx, src/services/filesVaultService.ts, src/services/registrationRequestsService.ts]
│     - Category: util
│     - Lines: 216
├── formatters.ts
│     - AR: مكتبة أدوات مساعدة (formatters.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
│     - EN: Utility module (formatters.ts) in Formatting, Encryption & Print Utilities exporting formatNumber, formatCurrency, formatDate. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
│     - Usage: تُستورد في 8 وحدة لتسريع العمليات المشتركة.
│     - Imports From: [src/utils/calendarUtils.ts, src/types/erp.ts]
│     - Imported By (8): [src/components/AccountLedgerModal.tsx, src/components/EnterpriseCollaborationView.tsx, src/components/GeneralLedgerView.tsx, src/components/GlobalSearchModal.tsx, src/components/JournalEntriesView.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/SalesAndReturnsView.tsx, src/components/VouchersView.tsx]
│     - Category: util
│     - Lines: 44
├── printHelper.ts
│     - AR: أداة مساعدة للطباعة الشاملة (universalPrint) وتجهيز العناصر للطباعة المباشرة وحفظ PDF.
│     - EN: Universal print helper utility handling clean DOM printing and PDF output formatting.
│     - Usage: يُستدعى من شاشات التقارير المالية والفواتير والسندات.
│     - Imports From: [None]
│     - Imported By (39): [src/components/AccountLedgerModal.tsx, src/components/AiFinancialAdvisorModal.tsx, src/components/AssetUsefulLifeTimeline.tsx, src/components/CashFlowStatementGenerator.tsx, src/components/CentralAuditLogsView.tsx, src/components/CookiesPolicyDocument.tsx, src/components/CostAccountingView.tsx, src/components/ElectronicInvoicingModule.tsx (+31 more)]
│     - Category: util
│     - Lines: 108
├── roleWeights.ts
│     - AR: مكتبة أدوات مساعدة (roleWeights.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (مدير النظام ( — مدير الفرع / القسم (). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
│     - EN: Utility module (roleWeights.ts) in Formatting, Encryption & Print Utilities exporting RoleWeight, ROLE_WEIGHTS, ROLE_NAMES_AR. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
│     - Usage: تُستورد في 0 وحدة لتسريع العمليات المشتركة.
│     - Imports From: [None]
│     - Imported By (0): [None]
│     - Category: util
│     - Lines: 37
├── secureToken.ts
│     - AR: مكتبة أدوات مساعدة (secureToken.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (أدوات توليد والتحقق من الرموز الأمنية العشوائية ( — إضافة عمود الرمز الأمني المشفر (). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
│     - EN: Utility module (secureToken.ts) in Formatting, Encryption & Print Utilities exporting generateSecureToken, isValidSecureToken, TENANT_ACCESS_TOKEN_SQL. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
│     - Usage: تُستورد في 4 وحدة لتسريع العمليات المشتركة.
│     - Imports From: [None]
│     - Imported By (4): [src/pages/SecureGatewayView.tsx, src/pages/SuperAdminSubscriptions.tsx, src/services/filesVaultService.ts, src/services/sharedLinksService.ts]
│     - Category: util
│     - Lines: 91
├── unitHierarchyUtils.ts
│     - AR: مكتبة أدوات مساعدة (unitHierarchyUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (القوالب التجارية الشائعة والجاهزة في السوق اليمني — الأكثر شيوعاً للمواد الغذائية والمنظفات والبسكويت والمعلبات). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
│     - EN: Utility module (unitHierarchyUtils.ts) in Formatting, Encryption & Print Utilities exporting YemeniUnitTemplate, YEMENI_UNIT_TEMPLATES, recalculateLevels. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
│     - Usage: تُستورد في 3 وحدة لتسريع العمليات المشتركة.
│     - Imports From: [src/types/erp.ts]
│     - Imported By (3): [src/components/InventoryView.tsx, src/components/inventory/MultiUnitInventoryReportModal.tsx, src/components/inventory/UnitHierarchyModal.tsx]
│     - Category: util
│     - Lines: 396
└── zatca.ts
      - AR: مكتبة أدوات مساعدة (zatca.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات.
      - EN: Utility module (zatca.ts) in Formatting, Encryption & Print Utilities exporting generateZatcaQr. Provides reusable pure helpers for formatting, cryptography, validation, or calculations.
      - Usage: تُستورد في 3 وحدة لتسريع العمليات المشتركة.
      - Imports From: [None]
      - Imported By (3): [src/components/ElectronicInvoicingModule.tsx, src/components/PurchasesAndReturnsView.tsx, src/components/SalesAndReturnsView.tsx]
      - Category: util
      - Lines: 38
```

## 🕸️ خريطة الروابط | Network Map

إجمالي الروابط المسجلة (Import/Export Edges): **964**

| # | Source | Target | Relationship | Purpose |
|---|--------|--------|--------------|---------|
| 1 | `src/App.tsx` | `src/components/MobileBottomNav.tsx` | `import` | Component imports Component |
| 2 | `src/App.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 3 | `src/App.tsx` | `src/components/Header.tsx` | `import` | Component imports Component |
| 4 | `src/App.tsx` | `src/config/env.ts` | `import` | Component imports Config |
| 5 | `src/App.tsx` | `src/components/Dashboard.tsx` | `import` | Component imports Component |
| 6 | `src/App.tsx` | `src/components/ChartOfAccountsView.tsx` | `import` | Component imports Component |
| 7 | `src/App.tsx` | `src/components/JournalEntriesView.tsx` | `import` | Component imports Component |
| 8 | `src/App.tsx` | `src/components/VouchersView.tsx` | `import` | Component imports Component |
| 9 | `src/App.tsx` | `src/components/CashAndBankView.tsx` | `import` | Component imports Component |
| 10 | `src/App.tsx` | `src/components/CustomersAndARView.tsx` | `import` | Component imports Component |
| 11 | `src/App.tsx` | `src/components/VendorsAndAPView.tsx` | `import` | Component imports Component |
| 12 | `src/App.tsx` | `src/components/SalesAndReturnsView.tsx` | `import` | Component imports Component |
| 13 | `src/App.tsx` | `src/components/PurchasesAndReturnsView.tsx` | `import` | Component imports Component |
| 14 | `src/App.tsx` | `src/components/FinancialReportsView.tsx` | `import` | Component imports Component |
| 15 | `src/App.tsx` | `src/components/CostCentersAndAssetsView.tsx` | `import` | Component imports Component |
| 16 | `src/App.tsx` | `src/components/FixedAssetsModule.tsx` | `import` | Component imports Component |
| 17 | `src/App.tsx` | `src/components/CostAccountingView.tsx` | `import` | Component imports Component |
| 18 | `src/App.tsx` | `src/components/CurrencySettingsView.tsx` | `import` | Component imports Component |
| 19 | `src/App.tsx` | `src/components/GeneralLedgerView.tsx` | `import` | Component imports Component |
| 20 | `src/App.tsx` | `src/components/SystemSettingsView.tsx` | `import` | Component imports Component |
| 21 | `src/App.tsx` | `src/components/ScheduledBackupView.tsx` | `import` | Component imports Component |
| 22 | `src/App.tsx` | `src/components/InventoryView.tsx` | `import` | Component imports Component |
| 23 | `src/App.tsx` | `src/components/HumanResourcesView.tsx` | `import` | Component imports Component |
| 24 | `src/App.tsx` | `src/components/ExpensesAndRevenuesView.tsx` | `import` | Component imports Component |
| 25 | `src/App.tsx` | `src/components/BranchManagementView.tsx` | `import` | Component imports Component |
| 26 | `src/App.tsx` | `src/components/CloudSyncDashboard.tsx` | `import` | Component imports Component |
| 27 | `src/App.tsx` | `src/components/OfflineSyncCenter.tsx` | `import` | Component imports Component |
| 28 | `src/App.tsx` | `src/components/ThemeStudioView.tsx` | `import` | Component imports Component |
| 29 | `src/App.tsx` | `src/components/EnterpriseCollaborationView.tsx` | `import` | Component imports Component |
| 30 | `src/App.tsx` | `src/components/IntegratedErpSuiteView.tsx` | `import` | Component imports Component |
| 31 | `src/App.tsx` | `src/components/ClientExchangeView.tsx` | `import` | Component imports Component |
| 32 | `src/App.tsx` | `src/components/TrustCenterView.tsx` | `import` | Component imports Component |
| 33 | `src/App.tsx` | `src/components/MedoErpBrochureView.tsx` | `import` | Component imports Component |
| 34 | `src/App.tsx` | `src/components/UserManualView.tsx` | `import` | Component imports Component |
| 35 | `src/App.tsx` | `src/components/partners/PartnersManagementView.tsx` | `import` | Component imports Component |
| 36 | `src/App.tsx` | `src/components/SystemFooter.tsx` | `import` | Component imports Component |
| 37 | `src/App.tsx` | `src/components/LegalDocumentsPage.tsx` | `import` | Component imports Component |
| 38 | `src/App.tsx` | `src/components/PatentCertificateView.tsx` | `import` | Component imports Component |
| 39 | `src/App.tsx` | `src/services/themeManager.ts` | `import` | Component imports Service |
| 40 | `src/App.tsx` | `src/services/scheduledBackupEngine.ts` | `import` | Component imports Service |
| 41 | `src/App.tsx` | `src/services/localSyncEngine.ts` | `import` | Component imports Service |
| 42 | `src/App.tsx` | `src/services/centralAuditLogService.ts` | `import` | Component imports Service |
| 43 | `src/App.tsx` | `src/components/AiFinancialAdvisorModal.tsx` | `import` | Component imports Component |
| 44 | `src/App.tsx` | `src/components/AiVoiceSearchModal.tsx` | `import` | Component imports Component |
| 45 | `src/App.tsx` | `src/components/GlobalSearchModal.tsx` | `import` | Component imports Component |
| 46 | `src/App.tsx` | `src/components/PrintDocumentModal.tsx` | `import` | Component imports Component |
| 47 | `src/App.tsx` | `src/components/ShareDocumentModal.tsx` | `import` | Component imports Component |
| 48 | `src/App.tsx` | `src/components/MobileTopBar.tsx` | `import` | Component imports Component |
| 49 | `src/App.tsx` | `src/components/MobileHomeHub.tsx` | `import` | Component imports Component |
| 50 | `src/App.tsx` | `src/components/MobileFloatingActionButton.tsx` | `import` | Component imports Component |
| 51 | `src/App.tsx` | `src/components/MobileDocumentDetailModal.tsx` | `import` | Component imports Component |
| 52 | `src/App.tsx` | `src/components/MobileNotificationsSheet.tsx` | `import` | Component imports Component |
| 53 | `src/App.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 54 | `src/App.tsx` | `src/components/LoginModal.tsx` | `import` | Component imports Component |
| 55 | `src/App.tsx` | `src/components/CorporateWebsite.tsx` | `import` | Component imports Component |
| 56 | `src/App.tsx` | `src/components/marketing/MarketingLayout.tsx` | `import` | Component imports Component |
| 57 | `src/App.tsx` | `src/components/SapOnboardingModal.tsx` | `import` | Component imports Component |
| 58 | `src/App.tsx` | `src/components/SystemUpdateModal.tsx` | `import` | Component imports Component |
| 59 | `src/App.tsx` | `src/components/FirstLoginWelcomeModal.tsx` | `import` | Component imports Component |
| 60 | `src/App.tsx` | `src/components/InstallAppBanner.tsx` | `import` | Component imports Component |
| 61 | `src/App.tsx` | `src/components/HybridDevicePanel.tsx` | `import` | Component imports Component |
| 62 | `src/App.tsx` | `src/components/InstantDeployModal.tsx` | `import` | Component imports Component |
| 63 | `src/App.tsx` | `src/components/LegalPoliciesModal.tsx` | `import` | Component imports Component |
| 64 | `src/App.tsx` | `src/components/CookieConsentBanner.tsx` | `import` | Component imports Component |
| 65 | `src/App.tsx` | `src/components/SapUniversalSearchModal.tsx` | `import` | Component imports Component |
| 66 | `src/App.tsx` | `src/components/SovereignRejuvenationModal.tsx` | `import` | Component imports Component |
| 67 | `src/App.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 68 | `src/App.tsx` | `src/services/adminPortalSecurityService.ts` | `import` | Component imports Service |
| 69 | `src/App.tsx` | `src/components/UnauthorizedAccessView.tsx` | `import` | Component imports Component |
| 70 | `src/App.tsx` | `src/components/RolesAndPermissionsManagementView.tsx` | `import` | Component imports Component |
| 71 | `src/App.tsx` | `src/components/RoleSwitchingToolbar.tsx` | `import` | Component imports Component |
| 72 | `src/App.tsx` | `src/components/MohasibDataMigrationWizard.tsx` | `import` | Component imports Component |
| 73 | `src/App.tsx` | `src/pages/SuperAdminSubscriptions.tsx` | `import` | Component imports Page |
| 74 | `src/App.tsx` | `src/components/SubscriptionPlansView.tsx` | `import` | Component imports Component |
| 75 | `src/App.tsx` | `src/components/UpgradePrompt.tsx` | `import` | Component imports Component |
| 76 | `src/App.tsx` | `src/pages/TeamManagementView.tsx` | `import` | Component imports Page |
| 77 | `src/App.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 78 | `src/App.tsx` | `src/components/OnboardingWizard.tsx` | `import` | Component imports Component |
| 79 | `src/App.tsx` | `src/data/partnersSeed.ts` | `import` | Component imports Config |
| 80 | `src/App.tsx` | `src/components/ClientSubscriptionView.tsx` | `import` | Component imports Component |
| 81 | `src/App.tsx` | `src/components/pharmacy/PharmacySystemView.tsx` | `import` | Component imports Component |
| 82 | `src/App.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 83 | `src/App.tsx` | `src/services/postgresRepository.ts` | `import` | Component imports Service |
| 84 | `src/App.tsx` | `src/services/repository.ts` | `import` | Component imports Service |
| 85 | `src/App.tsx` | `src/components/marketing/AnalyticsTracker.tsx` | `import` | Component imports Component |
| 86 | `src/App.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 87 | `src/App.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 88 | `src/App.tsx` | `src/data/preGeneratedTenants.ts` | `import` | Component imports Config |
| 89 | `src/main.tsx` | `src/App.tsx` | `import` | Config imports Component |
| 90 | `src/main.tsx` | `src/pages/SaaSAdminPortal.tsx` | `import` | Config imports Page |
| 91 | `src/main.tsx` | `src/pages/TenantLoginPage.tsx` | `import` | Config imports Page |
| 92 | `src/main.tsx` | `src/pages/SaaSMarketingPortal.tsx` | `import` | Config imports Page |
| 93 | `src/main.tsx` | `src/pages/marketing/AboutPage.tsx` | `import` | Config imports Page |
| 94 | `src/main.tsx` | `src/pages/marketing/BlogPage.tsx` | `import` | Config imports Page |
| 95 | `src/main.tsx` | `src/pages/marketing/BlogPostDetail.tsx` | `import` | Config imports Page |
| 96 | `src/main.tsx` | `src/pages/marketing/ContactPage.tsx` | `import` | Config imports Page |
| 97 | `src/main.tsx` | `src/pages/marketing/LegalPages.tsx` | `import` | Config imports Page |
| 98 | `src/main.tsx` | `src/pages/SignupPage.tsx` | `import` | Config imports Page |
| 99 | `src/main.tsx` | `src/pages/marketing/PricingPage.tsx` | `import` | Config imports Page |
| 100 | `src/main.tsx` | `src/context/LanguageContext.tsx` | `import` | Config imports Context |
| 101 | `src/main.tsx` | `src/components/DynamicManifestProvider.tsx` | `import` | Config imports Component |
| 102 | `src/main.tsx` | `src/pages/SecureGatewayView.tsx` | `import` | Config imports Page |
| 103 | `src/main.tsx` | `src/pages/FilesVaultPage.tsx` | `import` | Config imports Page |
| 104 | `src/main.tsx` | `src/components/store/IsolatedStorefront.tsx` | `import` | Config imports Component |
| 105 | `src/main.tsx` | `src/components/store/StoreOwnerBackoffice.tsx` | `import` | Config imports Component |
| 106 | `src/components/ARAdvancedAnalytics.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 107 | `src/components/ARAdvancedAnalytics.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 108 | `src/components/ARAdvancedAnalytics.tsx` | `src/components/ARClearingCenter.tsx` | `import` | Component imports Component |
| 109 | `src/components/ARAdvancedAnalytics.tsx` | `src/components/ARPaymentTermsTab.tsx` | `import` | Component imports Component |
| 110 | `src/components/ARAdvancedAnalytics.tsx` | `src/components/ARCreditDebitMemos.tsx` | `import` | Component imports Component |
| 111 | `src/components/ARAdvancedAnalytics.tsx` | `src/components/ARChecksManagement.tsx` | `import` | Component imports Component |
| 112 | `src/components/ARAdvancedAnalytics.tsx` | `src/components/ARExchangeTransfers.tsx` | `import` | Component imports Component |
| 113 | `src/components/ARAdvancedAnalytics.tsx` | `src/components/AREWalletsManagement.tsx` | `import` | Component imports Component |
| 114 | `src/components/ARChecksManagement.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 115 | `src/components/ARChecksManagement.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 116 | `src/components/ARChecksManagement.tsx` | `src/components/ARShareModal.tsx` | `import` | Component imports Component |
| 117 | `src/components/ARChecksManagement.tsx` | `src/components/SmartCustomerSearch.tsx` | `import` | Component imports Component |
| 118 | `src/components/ARClearingCenter.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 119 | `src/components/ARClearingCenter.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 120 | `src/components/ARClearingCenter.tsx` | `src/components/SmartCustomerSearch.tsx` | `import` | Component imports Component |
| 121 | `src/components/ARCreditDebitMemos.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 122 | `src/components/ARCreditDebitMemos.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 123 | `src/components/ARCreditDebitMemos.tsx` | `src/components/SmartCustomerSearch.tsx` | `import` | Component imports Component |
| 124 | `src/components/AREWalletsManagement.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 125 | `src/components/AREWalletsManagement.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 126 | `src/components/AREWalletsManagement.tsx` | `src/components/ARShareModal.tsx` | `import` | Component imports Component |
| 127 | `src/components/AREWalletsManagement.tsx` | `src/components/SmartCustomerSearch.tsx` | `import` | Component imports Component |
| 128 | `src/components/ARExchangeTransfers.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 129 | `src/components/ARExchangeTransfers.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 130 | `src/components/ARExchangeTransfers.tsx` | `src/components/ARShareModal.tsx` | `import` | Component imports Component |
| 131 | `src/components/ARExchangeTransfers.tsx` | `src/components/SmartCustomerSearch.tsx` | `import` | Component imports Component |
| 132 | `src/components/ARPaymentTermsTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 133 | `src/components/ARPaymentTermsTab.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 134 | `src/components/ARShareModal.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 135 | `src/components/AccountLedgerModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 136 | `src/components/AccountLedgerModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 137 | `src/components/AccountLedgerModal.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 138 | `src/components/AccountLedgerModal.tsx` | `src/components/ExportPdfButton.tsx` | `import` | Component imports Component |
| 139 | `src/components/AccountLedgerModal.tsx` | `src/components/ColumnCustomizer.tsx` | `import` | Component imports Component |
| 140 | `src/components/AccountLedgerModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 141 | `src/components/AccountingWorkflowTester.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 142 | `src/components/AccountingWorkflowTester.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 143 | `src/components/AccountingWorkflowTester.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 144 | `src/components/ActiveSessionsView.tsx` | `src/services/registrationRequestsService.ts` | `import` | Component imports Service |
| 145 | `src/components/ActiveSessionsView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 146 | `src/components/AdminDeviceManagerView.tsx` | `src/services/adminPortalSecurityService.ts` | `import` | Component imports Service |
| 147 | `src/components/AdminDeviceManagerView.tsx` | `src/services/securityAuditService.ts` | `import` | Component imports Service |
| 148 | `src/components/AdminDeviceManagerView.tsx` | `src/services/soundService.ts` | `import` | Component imports Service |
| 149 | `src/components/AdminDeviceManagerView.tsx` | `src/components/SystemPromptsHistoryDashboard.tsx` | `import` | Component imports Component |
| 150 | `src/components/AiFinancialAdvisorModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 151 | `src/components/AiFinancialAdvisorModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 152 | `src/components/AiFinancialAdvisorModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 153 | `src/components/AiVoiceSearchModal.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 154 | `src/components/AiVoiceSearchModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 155 | `src/components/AssetMonthlyPerformanceReport.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 156 | `src/components/AssetMonthlyPerformanceReport.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 157 | `src/components/AssetUsefulLifeTimeline.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 158 | `src/components/AssetUsefulLifeTimeline.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 159 | `src/components/AssetUsefulLifeTimeline.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 160 | `src/components/AssetUsefulLifeTimeline.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 161 | `src/components/BranchManagementView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 162 | `src/components/BranchManagementView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 163 | `src/components/BranchManagementView.tsx` | `src/components/common/PrintPortal.tsx` | `import` | Component imports Component |
| 164 | `src/components/BranchManagementView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 165 | `src/components/CashAndBankView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 166 | `src/components/CashAndBankView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 167 | `src/components/CashAndBankView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 168 | `src/components/CashAndBankView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 169 | `src/components/CashFlowStatementGenerator.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 170 | `src/components/CashFlowStatementGenerator.tsx` | `src/services/cashFlowEngine.ts` | `import` | Component imports Service |
| 171 | `src/components/CashFlowStatementGenerator.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 172 | `src/components/CashFlowStatementGenerator.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 173 | `src/components/CashFlowStatementGenerator.tsx` | `src/utils/calendarUtils.ts` | `import` | Component imports Util |
| 174 | `src/components/CashFlowStatementGenerator.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 175 | `src/components/CashFlowStatementGenerator.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 176 | `src/components/CentralAuditLogsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 177 | `src/components/CentralAuditLogsView.tsx` | `src/services/centralAuditLogService.ts` | `import` | Component imports Service |
| 178 | `src/components/CentralAuditLogsView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 179 | `src/components/CentralAuditLogsView.tsx` | `src/utils/calendarUtils.ts` | `import` | Component imports Util |
| 180 | `src/components/CentralAuditLogsView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 181 | `src/components/ChartOfAccountsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 182 | `src/components/ChartOfAccountsView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 183 | `src/components/ChartOfAccountsView.tsx` | `src/components/AccountLedgerModal.tsx` | `import` | Component imports Component |
| 184 | `src/components/ClientExchangeView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 185 | `src/components/ClientExchangeView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 186 | `src/components/ClientExchangeView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 187 | `src/components/ClientExchangeView.tsx` | `src/components/exchange/ExchangeQuickOps.tsx` | `import` | Component imports Component |
| 188 | `src/components/ClientExchangeView.tsx` | `src/components/exchange/ExchangeStatement.tsx` | `import` | Component imports Component |
| 189 | `src/components/ClientExchangeView.tsx` | `src/components/exchange/ExchangeJournal.tsx` | `import` | Component imports Component |
| 190 | `src/components/ClientExchangeView.tsx` | `src/components/exchange/ExchangeNotificationModal.tsx` | `import` | Component imports Component |
| 191 | `src/components/ClientExchangeView.tsx` | `src/components/exchange/ExchangeNewAccountModal.tsx` | `import` | Component imports Component |
| 192 | `src/components/ClientSubscriptionView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 193 | `src/components/CloudSecurityCenterView.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 194 | `src/components/CloudSecurityCenterView.tsx` | `src/components/security/BiometricWebAuthnConfigCard.tsx` | `import` | Component imports Component |
| 195 | `src/components/CloudSecurityCenterView.tsx` | `src/components/security/GeoAccessMapCard.tsx` | `import` | Component imports Component |
| 196 | `src/components/CloudSecurityCenterView.tsx` | `src/components/security/SecurityAnalyticsDashboard.tsx` | `import` | Component imports Component |
| 197 | `src/components/CloudSecurityCenterView.tsx` | `src/components/security/GranularSessionManager.tsx` | `import` | Component imports Component |
| 198 | `src/components/CloudSecurityCenterView.tsx` | `src/components/security/UnencryptedDatabasesAlertBanner.tsx` | `import` | Component imports Component |
| 199 | `src/components/CookiesPolicyDocument.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 200 | `src/components/CorporateWebsite.tsx` | `src/components/LoginModal.tsx` | `import` | Component imports Component |
| 201 | `src/components/CorporateWebsite.tsx` | `src/components/LegalPoliciesModal.tsx` | `import` | Component imports Component |
| 202 | `src/components/CorporateWebsite.tsx` | `src/components/InstantDeployModal.tsx` | `import` | Component imports Component |
| 203 | `src/components/CorporateWebsite.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 204 | `src/components/CorporateWebsite.tsx` | `src/data/blogData.ts` | `import` | Component imports Config |
| 205 | `src/components/CorporateWebsite.tsx` | `src/components/TrustCenterView.tsx` | `import` | Component imports Component |
| 206 | `src/components/CorporateWebsite.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 207 | `src/components/CorporateWebsite.tsx` | `src/components/BzmtLogo.tsx` | `import` | Component imports Component |
| 208 | `src/components/CorporateWebsite.tsx` | `src/components/SystemFooter.tsx` | `import` | Component imports Component |
| 209 | `src/components/CorporateWebsite.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 210 | `src/components/CorporateWebsite.tsx` | `src/components/ShowcaseGallery.tsx` | `import` | Component imports Component |
| 211 | `src/components/CostAccountingView.tsx` | `src/types/costAccounting.ts` | `import` | Component imports Type |
| 212 | `src/components/CostAccountingView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 213 | `src/components/CostAccountingView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 214 | `src/components/CostCentersAndAssetsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 215 | `src/components/CostCentersAndAssetsView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 216 | `src/components/CostCentersAndAssetsView.tsx` | `src/components/FixedAssetsModule.tsx` | `import` | Component imports Component |
| 217 | `src/components/CurrencySettingsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 218 | `src/components/CurrencySettingsView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 219 | `src/components/CustomersAndARView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 220 | `src/components/CustomersAndARView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 221 | `src/components/CustomersAndARView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 222 | `src/components/CustomersAndARView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 223 | `src/components/CustomersAndARView.tsx` | `src/components/ARAdvancedAnalytics.tsx` | `import` | Component imports Component |
| 224 | `src/components/CustomersAndARView.tsx` | `src/services/excelTemplateService.ts` | `import` | Component imports Service |
| 225 | `src/components/CustomersAndARView.tsx` | `src/services/shareService.ts` | `import` | Component imports Service |
| 226 | `src/components/CustomersAndARView.tsx` | `src/services/fuePointsService.ts` | `import` | Component imports Service |
| 227 | `src/components/CustomersAndARView.tsx` | `src/components/common/BalanceAttestationModal.tsx` | `import` | Component imports Component |
| 228 | `src/components/CustomersAndARView.tsx` | `src/components/common/ClientCorrespondenceModal.tsx` | `import` | Component imports Component |
| 229 | `src/components/Dashboard.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 230 | `src/components/Dashboard.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 231 | `src/components/Dashboard.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 232 | `src/components/Dashboard.tsx` | `src/services/localSyncEngine.ts` | `import` | Component imports Service |
| 233 | `src/components/Dashboard.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 234 | `src/components/Dashboard.tsx` | `src/config/env.ts` | `import` | Component imports Config |
| 235 | `src/components/Dashboard.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 236 | `src/components/Dashboard.tsx` | `src/components/common/ModuleErrorBoundary.tsx` | `import` | Component imports Component |
| 237 | `src/components/Dashboard.tsx` | `src/components/modules/QuickActionsAddonBar.tsx` | `import` | Component imports Component |
| 238 | `src/components/DynamicManifestProvider.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 239 | `src/components/ElectronicInvoicingModule.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 240 | `src/components/ElectronicInvoicingModule.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 241 | `src/components/ElectronicInvoicingModule.tsx` | `src/utils/zatca.ts` | `import` | Component imports Util |
| 242 | `src/components/ElectronicInvoicingModule.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 243 | `src/components/EmployeeAccessControlView.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 244 | `src/components/EmployeeAccessControlView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 245 | `src/components/EnterpriseCollaborationView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 246 | `src/components/EnterpriseCollaborationView.tsx` | `src/data/initialERPData.ts` | `import` | Component imports Config |
| 247 | `src/components/EnterpriseCollaborationView.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 248 | `src/components/ExpensesAndRevenuesView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 249 | `src/components/ExpensesAndRevenuesView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 250 | `src/components/ExpensesAndRevenuesView.tsx` | `src/components/QuickAddModals.tsx` | `import` | Component imports Component |
| 251 | `src/components/ExpensesAndRevenuesView.tsx` | `src/services/offlineFirstSupabaseSync.ts` | `import` | Component imports Service |
| 252 | `src/components/ExpensesAndRevenuesView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 253 | `src/components/ExpensesAndRevenuesView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 254 | `src/components/ExpensesAndRevenuesView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 255 | `src/components/ExportPdfButton.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 256 | `src/components/ExportPdfButton.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 257 | `src/components/FinancialGovernanceReportsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 258 | `src/components/FinancialGovernanceReportsView.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 259 | `src/components/FinancialGovernanceReportsView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 260 | `src/components/FinancialReportsView.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 261 | `src/components/FinancialReportsView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 262 | `src/components/FinancialReportsView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 263 | `src/components/FinancialReportsView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 264 | `src/components/FinancialReportsView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 265 | `src/components/FinancialReportsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 266 | `src/components/FirstLoginWelcomeModal.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 267 | `src/components/FiscalYearClosingView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 268 | `src/components/FiscalYearClosingView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 269 | `src/components/FiscalYearClosingView.tsx` | `src/services/centralAuditLogService.ts` | `import` | Component imports Service |
| 270 | `src/components/FiscalYearClosingView.tsx` | `src/services/fiscalClosingService.ts` | `import` | Component imports Service |
| 271 | `src/components/FiscalYearClosingView.tsx` | `src/services/openingBalanceService.ts` | `import` | Component imports Service |
| 272 | `src/components/FiscalYearClosingView.tsx` | `src/services/fiscalLockService.ts` | `import` | Component imports Service |
| 273 | `src/components/FixedAssetsModule.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 274 | `src/components/FixedAssetsModule.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 275 | `src/components/FixedAssetsModule.tsx` | `src/components/AssetUsefulLifeTimeline.tsx` | `import` | Component imports Component |
| 276 | `src/components/FixedAssetsModule.tsx` | `src/components/AssetMonthlyPerformanceReport.tsx` | `import` | Component imports Component |
| 277 | `src/components/FixedAssetsModule.tsx` | `src/components/common/PrintPortal.tsx` | `import` | Component imports Component |
| 278 | `src/components/FixedAssetsModule.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 279 | `src/components/FormNavigationBar.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 280 | `src/components/GeneralLedgerView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 281 | `src/components/GeneralLedgerView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 282 | `src/components/GeneralLedgerView.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 283 | `src/components/GeneralLedgerView.tsx` | `src/components/ExportPdfButton.tsx` | `import` | Component imports Component |
| 284 | `src/components/GeneralLedgerView.tsx` | `src/components/ColumnCustomizer.tsx` | `import` | Component imports Component |
| 285 | `src/components/GeneralLedgerView.tsx` | `src/components/Combobox.tsx` | `import` | Component imports Component |
| 286 | `src/components/GeneralLedgerView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 287 | `src/components/GeneralLedgerView.tsx` | `src/components/accounting/BalanceReconciliationForm.tsx` | `import` | Component imports Component |
| 288 | `src/components/GlobalSearchModal.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 289 | `src/components/GlobalSearchModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 290 | `src/components/GlobalSearchModal.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 291 | `src/components/GlobalSearchModal.tsx` | `src/config/env.ts` | `import` | Component imports Config |
| 292 | `src/components/Header.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 293 | `src/components/Header.tsx` | `src/services/localSyncEngine.ts` | `import` | Component imports Service |
| 294 | `src/components/Header.tsx` | `src/config/env.ts` | `import` | Component imports Config |
| 295 | `src/components/Header.tsx` | `src/services/securityAuditService.ts` | `import` | Component imports Service |
| 296 | `src/components/Header.tsx` | `src/utils/calendarUtils.ts` | `import` | Component imports Util |
| 297 | `src/components/Header.tsx` | `src/components/AnalogClock.tsx` | `import` | Component imports Component |
| 298 | `src/components/Header.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 299 | `src/components/Header.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 300 | `src/components/Header.tsx` | `src/components/common/ModuleErrorBoundary.tsx` | `import` | Component imports Component |
| 301 | `src/components/Header.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 302 | `src/components/Header.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 303 | `src/components/HumanResourcesView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 304 | `src/components/HumanResourcesView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 305 | `src/components/HumanResourcesView.tsx` | `src/components/common/PrintPortal.tsx` | `import` | Component imports Component |
| 306 | `src/components/HybridDevicePanel.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 307 | `src/components/HybridDevicePanel.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 308 | `src/components/ImmutableAuditTrailView.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 309 | `src/components/ImmutableAuditTrailView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 310 | `src/components/ImmutableAuditTrailView.tsx` | `src/components/security/GeoAccessMapCard.tsx` | `import` | Component imports Component |
| 311 | `src/components/InstallAppBanner.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 312 | `src/components/InstantDeployModal.tsx` | `src/services/liveDeploymentSyncService.ts` | `import` | Component imports Service |
| 313 | `src/components/InstantDeployModal.tsx` | `src/config/appConfig.ts` | `import` | Component imports Config |
| 314 | `src/components/IntegratedErpSuiteView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 315 | `src/components/IntegratedErpSuiteView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 316 | `src/components/IntegratedErpSuiteView.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 317 | `src/components/IntegratedErpSuiteView.tsx` | `src/components/AccountingWorkflowTester.tsx` | `import` | Component imports Component |
| 318 | `src/components/InventoryMovementsTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 319 | `src/components/InventoryMovementsTab.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 320 | `src/components/InventorySettingsSubView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 321 | `src/components/InventorySettingsSubView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 322 | `src/components/InventorySettingsSubView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 323 | `src/components/InventoryStocktakeTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 324 | `src/components/InventoryStocktakeTab.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 325 | `src/components/InventoryView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 326 | `src/components/InventoryView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 327 | `src/components/InventoryView.tsx` | `src/components/InventoryMovementsTab.tsx` | `import` | Component imports Component |
| 328 | `src/components/InventoryView.tsx` | `src/components/InventoryStocktakeTab.tsx` | `import` | Component imports Component |
| 329 | `src/components/InventoryView.tsx` | `src/components/ColumnCustomizer.tsx` | `import` | Component imports Component |
| 330 | `src/components/InventoryView.tsx` | `src/components/inventory/UnitHierarchyModal.tsx` | `import` | Component imports Component |
| 331 | `src/components/InventoryView.tsx` | `src/components/inventory/MultiUnitInventoryReportModal.tsx` | `import` | Component imports Component |
| 332 | `src/components/InventoryView.tsx` | `src/components/inventory/UnitsManagerModal.tsx` | `import` | Component imports Component |
| 333 | `src/components/InventoryView.tsx` | `src/components/inventory/WarehousesTab.tsx` | `import` | Component imports Component |
| 334 | `src/components/InventoryView.tsx` | `src/services/inventoryService.ts` | `import` | Component imports Service |
| 335 | `src/components/InventoryView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 336 | `src/components/InventoryView.tsx` | `src/services/excelTemplateService.ts` | `import` | Component imports Service |
| 337 | `src/components/InventoryView.tsx` | `src/services/offlineFirstSupabaseSync.ts` | `import` | Component imports Service |
| 338 | `src/components/InventoryView.tsx` | `src/utils/unitHierarchyUtils.ts` | `import` | Component imports Util |
| 339 | `src/components/InventoryView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 340 | `src/components/InventoryView.tsx` | `src/services/fuePointsService.ts` | `import` | Component imports Service |
| 341 | `src/components/JournalEntriesView.tsx` | `src/components/FormNavigationBar.tsx` | `import` | Component imports Component |
| 342 | `src/components/JournalEntriesView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 343 | `src/components/JournalEntriesView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 344 | `src/components/JournalEntriesView.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 345 | `src/components/JournalEntriesView.tsx` | `src/components/SmartAiJournalModal.tsx` | `import` | Component imports Component |
| 346 | `src/components/JournalEntriesView.tsx` | `src/components/security/BiometricApprovalModal.tsx` | `import` | Component imports Component |
| 347 | `src/components/JournalEntriesView.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 348 | `src/components/JournalEntriesView.tsx` | `src/components/ExportPdfButton.tsx` | `import` | Component imports Component |
| 349 | `src/components/JournalEntriesView.tsx` | `src/components/ColumnCustomizer.tsx` | `import` | Component imports Component |
| 350 | `src/components/JournalEntriesView.tsx` | `src/components/Combobox.tsx` | `import` | Component imports Component |
| 351 | `src/components/JournalEntriesView.tsx` | `src/services/journalService.ts` | `import` | Component imports Service |
| 352 | `src/components/JournalEntriesView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 353 | `src/components/JournalEntriesView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 354 | `src/components/JournalEntriesView.tsx` | `src/components/Toast.tsx` | `import` | Component imports Component |
| 355 | `src/components/LegalDocumentsPage.tsx` | `src/components/TermsOfServiceDocument.tsx` | `import` | Component imports Component |
| 356 | `src/components/LegalDocumentsPage.tsx` | `src/components/PrivacyPolicyDocument.tsx` | `import` | Component imports Component |
| 357 | `src/components/LegalDocumentsPage.tsx` | `src/components/DisclaimerDocument.tsx` | `import` | Component imports Component |
| 358 | `src/components/LegalDocumentsPage.tsx` | `src/components/RefundPolicyDocument.tsx` | `import` | Component imports Component |
| 359 | `src/components/LegalDocumentsPage.tsx` | `src/components/CookiesPolicyDocument.tsx` | `import` | Component imports Component |
| 360 | `src/components/LegalDocumentsPage.tsx` | `src/components/DpaPolicyDocument.tsx` | `import` | Component imports Component |
| 361 | `src/components/LegalDocumentsPage.tsx` | `src/components/SlaPolicyDocument.tsx` | `import` | Component imports Component |
| 362 | `src/components/LegalDocumentsPage.tsx` | `src/components/SubscriptionContractDocument.tsx` | `import` | Component imports Component |
| 363 | `src/components/LegalDocumentsPage.tsx` | `src/components/UserManualDocument.tsx` | `import` | Component imports Component |
| 364 | `src/components/LegalDocumentsPage.tsx` | `src/components/SystemFooter.tsx` | `import` | Component imports Component |
| 365 | `src/components/LegalDocumentsPage.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 366 | `src/components/LegalPoliciesModal.tsx` | `src/components/TermsOfServiceDocument.tsx` | `import` | Component imports Component |
| 367 | `src/components/LegalPoliciesModal.tsx` | `src/components/PrivacyPolicyDocument.tsx` | `import` | Component imports Component |
| 368 | `src/components/LegalPoliciesModal.tsx` | `src/components/DisclaimerDocument.tsx` | `import` | Component imports Component |
| 369 | `src/components/LegalPoliciesModal.tsx` | `src/components/RefundPolicyDocument.tsx` | `import` | Component imports Component |
| 370 | `src/components/LegalPoliciesModal.tsx` | `src/components/CookiesPolicyDocument.tsx` | `import` | Component imports Component |
| 371 | `src/components/LegalPoliciesModal.tsx` | `src/components/DpaPolicyDocument.tsx` | `import` | Component imports Component |
| 372 | `src/components/LegalPoliciesModal.tsx` | `src/components/SlaPolicyDocument.tsx` | `import` | Component imports Component |
| 373 | `src/components/LegalPoliciesModal.tsx` | `src/components/SubscriptionContractDocument.tsx` | `import` | Component imports Component |
| 374 | `src/components/LegalPoliciesModal.tsx` | `src/components/UserManualDocument.tsx` | `import` | Component imports Component |
| 375 | `src/components/LegalPoliciesModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 376 | `src/components/LoginModal.tsx` | `src/components/auth/SignupForm.tsx` | `import` | Component imports Component |
| 377 | `src/components/LoginModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 378 | `src/components/LoginModal.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 379 | `src/components/LoginModal.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 380 | `src/components/LoginModal.tsx` | `src/services/registrationRequestsService.ts` | `import` | Component imports Service |
| 381 | `src/components/LoginModal.tsx` | `src/utils/encryption.ts` | `import` | Component imports Util |
| 382 | `src/components/MasterSupportCommunicationView.tsx` | `src/services/masterTasksService.ts` | `import` | Component imports Service |
| 383 | `src/components/MasterSupportCommunicationView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 384 | `src/components/MedoErpBrochureView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 385 | `src/components/MedoErpBrochureView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 386 | `src/components/MinistryFinancePortal.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 387 | `src/components/MobileBottomNav.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 388 | `src/components/MobileDocumentDetailModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 389 | `src/components/MobileDocumentDetailModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 390 | `src/components/MobileFloatingActionButton.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 391 | `src/components/MobileHomeHub.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 392 | `src/components/MobileHomeHub.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 393 | `src/components/MobileHomeHub.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 394 | `src/components/MobileHomeHub.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 395 | `src/components/MobileNotificationsSheet.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 396 | `src/components/MobileNotificationsSheet.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 397 | `src/components/MobileTopBar.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 398 | `src/components/MobileTopBar.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 399 | `src/components/MohasibDataMigrationWizard.tsx` | `src/services/mohasibMigrationService.ts` | `import` | Component imports Service |
| 400 | `src/components/MohasibDataMigrationWizard.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 401 | `src/components/MohasibDataMigrationWizard.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 402 | `src/components/OfflineSyncCenter.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 403 | `src/components/OfflineSyncCenter.tsx` | `src/services/localSyncEngine.ts` | `import` | Component imports Service |
| 404 | `src/components/OfflineSyncCenter.tsx` | `src/components/PWAInstallButton.tsx` | `import` | Component imports Component |
| 405 | `src/components/PWAInstallButton.tsx` | `src/hooks/usePWAInstall.ts` | `import` | Component imports Hook |
| 406 | `src/components/PatentCertificateView.tsx` | `src/components/BzmtLogo.tsx` | `import` | Component imports Component |
| 407 | `src/components/PatentCertificateView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 408 | `src/components/PrintDocumentModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 409 | `src/components/PrintDocumentModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 410 | `src/components/PrintDocumentModal.tsx` | `src/services/shareService.ts` | `import` | Component imports Service |
| 411 | `src/components/PrintDocumentModal.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 412 | `src/components/PrintDocumentModal.tsx` | `src/utils/calendarUtils.ts` | `import` | Component imports Util |
| 413 | `src/components/PrintDocumentModal.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 414 | `src/components/PrintDocumentModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 415 | `src/components/PurchasesAndReturnsView.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 416 | `src/components/PurchasesAndReturnsView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 417 | `src/components/PurchasesAndReturnsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 418 | `src/components/PurchasesAndReturnsView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 419 | `src/components/PurchasesAndReturnsView.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 420 | `src/components/PurchasesAndReturnsView.tsx` | `src/utils/zatca.ts` | `import` | Component imports Util |
| 421 | `src/components/PurchasesAndReturnsView.tsx` | `src/components/QuickAddModals.tsx` | `import` | Component imports Component |
| 422 | `src/components/PurchasesAndReturnsView.tsx` | `src/components/ColumnCustomizer.tsx` | `import` | Component imports Component |
| 423 | `src/components/PurchasesAndReturnsView.tsx` | `src/components/Combobox.tsx` | `import` | Component imports Component |
| 424 | `src/components/PurchasesAndReturnsView.tsx` | `src/components/procurement/ProcurementCyclePanel.tsx` | `import` | Component imports Component |
| 425 | `src/components/PurchasesAndReturnsView.tsx` | `src/services/procurementService.ts` | `import` | Component imports Service |
| 426 | `src/components/PurchasesAndReturnsView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 427 | `src/components/PurchasesAndReturnsView.tsx` | `src/components/common/CameraInvoiceScannerModal.tsx` | `import` | Component imports Component |
| 428 | `src/components/QuickAddModals.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 429 | `src/components/RegistrationRequestsView.tsx` | `src/services/registrationRequestsService.ts` | `import` | Component imports Service |
| 430 | `src/components/RegistrationRequestsView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 431 | `src/components/RegistrationRequestsView.tsx` | `src/services/notificationService.ts` | `import` | Component imports Service |
| 432 | `src/components/RoleAndPermissionsManager.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 433 | `src/components/RoleAndPermissionsManager.tsx` | `src/data/initialERPData.ts` | `import` | Component imports Config |
| 434 | `src/components/RoleAndPermissionsManager.tsx` | `src/services/fuePointsService.ts` | `import` | Component imports Service |
| 435 | `src/components/RoleAndPermissionsManager.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 436 | `src/components/RoleSwitchingToolbar.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 437 | `src/components/RoleSwitchingToolbar.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 438 | `src/components/RoleSwitchingToolbar.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 439 | `src/components/RoleSwitchingToolbar.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 440 | `src/components/RolesAndPermissionsManagementView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 441 | `src/components/RolesAndPermissionsManagementView.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 442 | `src/components/RolesAndPermissionsManagementView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 443 | `src/components/RolesAndPermissionsManagementView.tsx` | `src/App.tsx` | `import` | Component imports Component |
| 444 | `src/components/RolesAndPermissionsManagementView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 445 | `src/components/RolesAndPermissionsManagementView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 446 | `src/components/RolesAndPermissionsManagementView.tsx` | `src/services/fuePointsService.ts` | `import` | Component imports Service |
| 447 | `src/components/SalesAndReturnsView.tsx` | `src/components/FormNavigationBar.tsx` | `import` | Component imports Component |
| 448 | `src/components/SalesAndReturnsView.tsx` | `src/services/invoiceService.ts` | `import` | Component imports Service |
| 449 | `src/components/SalesAndReturnsView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 450 | `src/components/SalesAndReturnsView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 451 | `src/components/SalesAndReturnsView.tsx` | `src/services/fuePointsService.ts` | `import` | Component imports Service |
| 452 | `src/components/SalesAndReturnsView.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 453 | `src/components/SalesAndReturnsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 454 | `src/components/SalesAndReturnsView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 455 | `src/components/SalesAndReturnsView.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 456 | `src/components/SalesAndReturnsView.tsx` | `src/utils/zatca.ts` | `import` | Component imports Util |
| 457 | `src/components/SalesAndReturnsView.tsx` | `src/components/QuickAddModals.tsx` | `import` | Component imports Component |
| 458 | `src/components/SalesAndReturnsView.tsx` | `src/components/ElectronicInvoicingModule.tsx` | `import` | Component imports Component |
| 459 | `src/components/SalesAndReturnsView.tsx` | `src/components/ColumnCustomizer.tsx` | `import` | Component imports Component |
| 460 | `src/components/SalesAndReturnsView.tsx` | `src/components/Combobox.tsx` | `import` | Component imports Component |
| 461 | `src/components/SapComplianceReportModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 462 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/firebase.ts` | `import` | Component imports Service |
| 463 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/recaptcha.ts` | `import` | Component imports Service |
| 464 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/securityAuditService.ts` | `import` | Component imports Service |
| 465 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/LegalPoliciesModal.tsx` | `import` | Component imports Component |
| 466 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/SapComplianceReportModal.tsx` | `import` | Component imports Component |
| 467 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 468 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/SapUniversalSearchModal.tsx` | `import` | Component imports Component |
| 469 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/data/preGeneratedTenants.ts` | `import` | Component imports Config |
| 470 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 471 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 472 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/SovereignAdminGuardView.tsx` | `import` | Component imports Component |
| 473 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/adminPortalSecurityService.ts` | `import` | Component imports Service |
| 474 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/services/tenantSecurityService.ts` | `import` | Component imports Service |
| 475 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/TenantAuditLogModal.tsx` | `import` | Component imports Component |
| 476 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/AnalogClock.tsx` | `import` | Component imports Component |
| 477 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 478 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/BzmtLogo.tsx` | `import` | Component imports Component |
| 479 | `src/components/SapEnterpriseLoginPortal.tsx` | `src/components/ShowcaseGallery.tsx` | `import` | Component imports Component |
| 480 | `src/components/SapUniversalSearchModal.tsx` | `src/data/preGeneratedTenants.ts` | `import` | Component imports Config |
| 481 | `src/components/SapUniversalSearchModal.tsx` | `src/components/SapEnterpriseLoginPortal.tsx` | `import` | Component imports Component |
| 482 | `src/components/SapUniversalSearchModal.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 483 | `src/components/ScheduledBackupView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 484 | `src/components/ScheduledBackupView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 485 | `src/components/ScheduledBackupView.tsx` | `src/services/cryptoBackup.ts` | `import` | Component imports Service |
| 486 | `src/components/ScheduledBackupView.tsx` | `src/services/sqlDumpService.ts` | `import` | Component imports Service |
| 487 | `src/components/SecuritySessionsAndAuditView.tsx` | `src/services/securityAuditService.ts` | `import` | Component imports Service |
| 488 | `src/components/SecuritySessionsAndAuditView.tsx` | `src/services/localSyncEngine.ts` | `import` | Component imports Service |
| 489 | `src/components/SecuritySessionsAndAuditView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 490 | `src/components/SendStatementModal.tsx` | `src/services/statementService.ts` | `import` | Component imports Service |
| 491 | `src/components/ShareDocumentModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 492 | `src/components/ShareDocumentModal.tsx` | `src/services/shareService.ts` | `import` | Component imports Service |
| 493 | `src/components/ShareDocumentModal.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 494 | `src/components/ShowcaseGallery.tsx` | `src/data/showcaseGalleryData.ts` | `import` | Component imports Config |
| 495 | `src/components/ShowcaseGallery.tsx` | `src/components/ShowcaseSnapshotVisualizer.tsx` | `import` | Component imports Component |
| 496 | `src/components/ShowcaseGallery.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 497 | `src/components/ShowcaseSnapshotVisualizer.tsx` | `src/data/showcaseGalleryData.ts` | `import` | Component imports Config |
| 498 | `src/components/Sidebar.tsx` | `src/components/PWAInstallButton.tsx` | `import` | Component imports Component |
| 499 | `src/components/Sidebar.tsx` | `src/components/BzmtLogo.tsx` | `import` | Component imports Component |
| 500 | `src/components/Sidebar.tsx` | `src/config/env.ts` | `import` | Component imports Config |
| 501 | `src/components/Sidebar.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 502 | `src/components/Sidebar.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 503 | `src/components/Sidebar.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 504 | `src/components/Sidebar.tsx` | `src/config/plans.ts` | `import` | Component imports Config |
| 505 | `src/components/SmartAiJournalModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 506 | `src/components/SmartAiJournalModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 507 | `src/components/SmartCustomerSearch.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 508 | `src/components/SovereignAdminGuardView.tsx` | `src/services/adminPortalSecurityService.ts` | `import` | Component imports Service |
| 509 | `src/components/SovereignAdminGuardView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 510 | `src/components/SovereignRejuvenationModal.tsx` | `src/services/sovereignRejuvenationService.ts` | `import` | Component imports Service |
| 511 | `src/components/StrictIsolationManager.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 512 | `src/components/StrictIsolationManager.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 513 | `src/components/StrictIsolationManager.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 514 | `src/components/StrictSessionIsolationView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 515 | `src/components/StrictSessionIsolationView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 516 | `src/components/StrictSessionIsolationView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 517 | `src/components/SubscriptionPlansView.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 518 | `src/components/SubscriptionPlansView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 519 | `src/components/SyncStatusIndicator.tsx` | `src/services/localSyncEngine.ts` | `import` | Component imports Service |
| 520 | `src/components/SystemAlertCenterView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 521 | `src/components/SystemAlertCenterView.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 522 | `src/components/SystemAuditReportView.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 523 | `src/components/SystemAuditReportView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 524 | `src/components/SystemDeployCard.tsx` | `src/config/appConfig.ts` | `import` | Component imports Config |
| 525 | `src/components/SystemDeployCard.tsx` | `src/utils/authUtils.ts` | `import` | Component imports Util |
| 526 | `src/components/SystemFooter.tsx` | `src/components/BzmtLogo.tsx` | `import` | Component imports Component |
| 527 | `src/components/SystemFooter.tsx` | `src/config/appConfig.ts` | `import` | Component imports Config |
| 528 | `src/components/SystemFooter.tsx` | `src/services/liveDeploymentSyncService.ts` | `import` | Component imports Service |
| 529 | `src/components/SystemFooter.tsx` | `src/components/SystemDeployCard.tsx` | `import` | Component imports Component |
| 530 | `src/components/SystemPromptsHistoryDashboard.tsx` | `src/services/systemPromptsHistoryService.ts` | `import` | Component imports Service |
| 531 | `src/components/SystemPromptsHistoryDashboard.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 532 | `src/components/SystemSettingsView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 533 | `src/components/SystemSettingsView.tsx` | `src/utils/calendarUtils.ts` | `import` | Component imports Util |
| 534 | `src/components/SystemSettingsView.tsx` | `src/components/CurrencySettingsView.tsx` | `import` | Component imports Component |
| 535 | `src/components/SystemSettingsView.tsx` | `src/components/InventorySettingsSubView.tsx` | `import` | Component imports Component |
| 536 | `src/components/SystemSettingsView.tsx` | `src/components/RoleAndPermissionsManager.tsx` | `import` | Component imports Component |
| 537 | `src/components/SystemSettingsView.tsx` | `src/components/ScheduledBackupView.tsx` | `import` | Component imports Component |
| 538 | `src/components/SystemSettingsView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 539 | `src/components/SystemSettingsView.tsx` | `src/services/themeManager.ts` | `import` | Component imports Service |
| 540 | `src/components/SystemSettingsView.tsx` | `src/types/theme.ts` | `import` | Component imports Type |
| 541 | `src/components/SystemSettingsView.tsx` | `src/components/SecuritySessionsAndAuditView.tsx` | `import` | Component imports Component |
| 542 | `src/components/SystemSettingsView.tsx` | `src/components/CentralAuditLogsView.tsx` | `import` | Component imports Component |
| 543 | `src/components/SystemSettingsView.tsx` | `src/services/centralAuditLogService.ts` | `import` | Component imports Service |
| 544 | `src/components/SystemSettingsView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 545 | `src/components/SystemSettingsView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 546 | `src/components/SystemSettingsView.tsx` | `src/components/FiscalYearClosingView.tsx` | `import` | Component imports Component |
| 547 | `src/components/SystemSettingsView.tsx` | `src/components/store/StoreOrdersManager.tsx` | `import` | Component imports Component |
| 548 | `src/components/SystemUpdateModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 549 | `src/components/SystemUpdateModal.tsx` | `src/services/localSyncEngine.ts` | `import` | Component imports Service |
| 550 | `src/components/SystemUpdateModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 551 | `src/components/TasksManagementView.tsx` | `src/services/masterTasksService.ts` | `import` | Component imports Service |
| 552 | `src/components/TasksManagementView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 553 | `src/components/TenantAuditLogModal.tsx` | `src/services/tenantSecurityService.ts` | `import` | Component imports Service |
| 554 | `src/components/TenantAuditLogModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 555 | `src/components/TermsOfServiceDocument.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 556 | `src/components/ThemeStudioView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 557 | `src/components/ThemeStudioView.tsx` | `src/types/theme.ts` | `import` | Component imports Type |
| 558 | `src/components/ThemeStudioView.tsx` | `src/services/themeManager.ts` | `import` | Component imports Service |
| 559 | `src/components/ThemeStudioView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 560 | `src/components/TimelinesScheduleView.tsx` | `src/services/masterTasksService.ts` | `import` | Component imports Service |
| 561 | `src/components/TimelinesScheduleView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 562 | `src/components/TrustCenterView.tsx` | `src/components/LegalPoliciesModal.tsx` | `import` | Component imports Component |
| 563 | `src/components/TrustCenterView.tsx` | `src/components/SapComplianceReportModal.tsx` | `import` | Component imports Component |
| 564 | `src/components/UnauthorizedAccessView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 565 | `src/components/UnauthorizedAccessView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 566 | `src/components/UpgradePrompt.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 567 | `src/components/UpgradePrompt.tsx` | `src/config/plans.ts` | `import` | Component imports Config |
| 568 | `src/components/UserManualDocument.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 569 | `src/components/UserManualView.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 570 | `src/components/UserManualView.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 571 | `src/components/UserManualView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 572 | `src/components/UserManualView.tsx` | `src/components/SystemFooter.tsx` | `import` | Component imports Component |
| 573 | `src/components/UserManualView.tsx` | `src/services/pdfExporter.ts` | `import` | Component imports Service |
| 574 | `src/components/VendorsAndAPView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 575 | `src/components/VendorsAndAPView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 576 | `src/components/VendorsAndAPView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 577 | `src/components/VendorsAndAPView.tsx` | `src/components/ColumnCustomizer.tsx` | `import` | Component imports Component |
| 578 | `src/components/VendorsAndAPView.tsx` | `src/services/vendorService.ts` | `import` | Component imports Service |
| 579 | `src/components/VendorsAndAPView.tsx` | `src/components/Toast.tsx` | `import` | Component imports Component |
| 580 | `src/components/VendorsAndAPView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 581 | `src/components/VendorsAndAPView.tsx` | `src/services/fuePointsService.ts` | `import` | Component imports Service |
| 582 | `src/components/VouchersView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 583 | `src/components/VouchersView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 584 | `src/components/VouchersView.tsx` | `src/utils/formatters.ts` | `import` | Component imports Util |
| 585 | `src/components/VouchersView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 586 | `src/components/VouchersView.tsx` | `src/services/voucherService.ts` | `import` | Component imports Service |
| 587 | `src/components/VouchersView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 588 | `src/components/VouchersView.tsx` | `src/components/Toast.tsx` | `import` | Component imports Component |
| 589 | `src/components/VouchersView.tsx` | `src/components/Combobox.tsx` | `import` | Component imports Component |
| 590 | `src/components/ZatcaVatReturnGenerator.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 591 | `src/components/ZatcaVatReturnGenerator.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 592 | `src/components/ZatcaVatReturnGenerator.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 593 | `src/components/ZatcaVatReturnGenerator.tsx` | `src/components/ExportPdfButton.tsx` | `import` | Component imports Component |
| 594 | `src/components/accounting/BalanceReconciliationForm.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 595 | `src/components/accounting/BalanceReconciliationForm.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 596 | `src/components/accounting/BalanceReconciliationForm.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 597 | `src/components/auth/SignupForm.tsx` | `src/data/preGeneratedTenants.ts` | `import` | Component imports Config |
| 598 | `src/components/auth/SignupForm.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 599 | `src/components/common/BalanceAttestationModal.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 600 | `src/components/common/BalanceAttestationModal.tsx` | `src/services/shareService.ts` | `import` | Component imports Service |
| 601 | `src/components/common/BalanceAttestationModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 602 | `src/components/common/ClientCorrespondenceModal.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 603 | `src/components/common/ClientCorrespondenceModal.tsx` | `src/services/shareService.ts` | `import` | Component imports Service |
| 604 | `src/components/common/SystemClockWidget.tsx` | `src/services/offlineFirstSupabaseSync.ts` | `import` | Component imports Service |
| 605 | `src/components/exchange/ExchangeJournal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 606 | `src/components/exchange/ExchangeJournal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 607 | `src/components/exchange/ExchangeNewAccountModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 608 | `src/components/exchange/ExchangeNotificationModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 609 | `src/components/exchange/ExchangeNotificationModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 610 | `src/components/exchange/ExchangeQuickOps.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 611 | `src/components/exchange/ExchangeQuickOps.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 612 | `src/components/exchange/ExchangeStatement.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 613 | `src/components/exchange/ExchangeStatement.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 614 | `src/components/exchange/ExchangeStatement.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 615 | `src/components/inventory/MultiUnitInventoryReportModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 616 | `src/components/inventory/MultiUnitInventoryReportModal.tsx` | `src/utils/unitHierarchyUtils.ts` | `import` | Component imports Util |
| 617 | `src/components/inventory/MultiUnitInventoryReportModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 618 | `src/components/inventory/MultiUnitInventoryReportModal.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 619 | `src/components/inventory/UnitHierarchyModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 620 | `src/components/inventory/UnitHierarchyModal.tsx` | `src/utils/unitHierarchyUtils.ts` | `import` | Component imports Util |
| 621 | `src/components/inventory/UnitsManagerModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 622 | `src/components/inventory/UnitsManagerModal.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 623 | `src/components/inventory/WarehousesTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 624 | `src/components/inventory/WarehousesTab.tsx` | `src/services/procurementService.ts` | `import` | Component imports Service |
| 625 | `src/components/marketing/MarketingLayout.tsx` | `src/context/LanguageContext.tsx` | `import` | Component imports Context |
| 626 | `src/components/marketing/MarketingLayout.tsx` | `src/components/marketing/AnalyticsTracker.tsx` | `import` | Component imports Component |
| 627 | `src/components/marketing/MarketingLayout.tsx` | `src/components/SystemFooter.tsx` | `import` | Component imports Component |
| 628 | `src/components/modules/QuickActionsAddonBar.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 629 | `src/components/modules/QuickActionsAddonBar.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 630 | `src/components/modules/QuickActionsAddonBar.tsx` | `src/services/offlineFirstSupabaseSync.ts` | `import` | Component imports Service |
| 631 | `src/components/modules/QuickActionsAddonBar.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 632 | `src/components/modules/QuickActionsAddonBar.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 633 | `src/components/modules/QuickActionsAddonBar.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 634 | `src/components/modules/SystemBackupPanel.tsx` | `src/services/cryptoBackup.ts` | `import` | Component imports Service |
| 635 | `src/components/modules/SystemBackupPanel.tsx` | `src/services/sqlDumpService.ts` | `import` | Component imports Service |
| 636 | `src/components/partners/FinancialPositionTab.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 637 | `src/components/partners/FinancialPositionTab.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 638 | `src/components/partners/FinancialPositionTab.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 639 | `src/components/partners/FinancialPositionTab.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 640 | `src/components/partners/FinancialPositionTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 641 | `src/components/partners/PartnerContributionModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 642 | `src/components/partners/PartnerContributionModal.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 643 | `src/components/partners/PartnerDetailsModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 644 | `src/components/partners/PartnerDetailsModal.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 645 | `src/components/partners/PartnerFormModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 646 | `src/components/partners/PartnerFormModal.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 647 | `src/components/partners/PartnerStatementTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 648 | `src/components/partners/PartnerStatementTab.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 649 | `src/components/partners/PartnerStatementTab.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 650 | `src/components/partners/PartnerStatementTab.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 651 | `src/components/partners/PartnerWithdrawalModal.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 652 | `src/components/partners/PartnerWithdrawalModal.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 653 | `src/components/partners/PartnersDirectoryTab.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 654 | `src/components/partners/PartnersDirectoryTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 655 | `src/components/partners/PartnersDirectoryTab.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 656 | `src/components/partners/PartnersManagementView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 657 | `src/components/partners/PartnersManagementView.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 658 | `src/components/partners/PartnersManagementView.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 659 | `src/components/partners/PartnersManagementView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 660 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnersDirectoryTab.tsx` | `import` | Component imports Component |
| 661 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/ProfitDistributionTab.tsx` | `import` | Component imports Component |
| 662 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnerStatementTab.tsx` | `import` | Component imports Component |
| 663 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnerFormModal.tsx` | `import` | Component imports Component |
| 664 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnerDetailsModal.tsx` | `import` | Component imports Component |
| 665 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnerContributionModal.tsx` | `import` | Component imports Component |
| 666 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnerWithdrawalModal.tsx` | `import` | Component imports Component |
| 667 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnershipDocuments.tsx` | `import` | Component imports Component |
| 668 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/PartnershipHistoryTab.tsx` | `import` | Component imports Component |
| 669 | `src/components/partners/PartnersManagementView.tsx` | `src/components/partners/FinancialPositionTab.tsx` | `import` | Component imports Component |
| 670 | `src/components/partners/PartnershipDocuments.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 671 | `src/components/partners/PartnershipDocuments.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 672 | `src/components/partners/ProfitDistributionTab.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 673 | `src/components/partners/ProfitDistributionTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 674 | `src/components/partners/ProfitDistributionTab.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 675 | `src/components/partners/ProfitDistributionTab.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 676 | `src/components/partners/ProfitDistributionTab.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 677 | `src/components/pharmacy/PharmacyAuthGate.tsx` | `src/utils/encryption.ts` | `import` | Component imports Util |
| 678 | `src/components/pharmacy/PharmacyBackupPanel.tsx` | `src/services/cryptoBackup.ts` | `import` | Component imports Service |
| 679 | `src/components/pharmacy/PharmacyBackupPanel.tsx` | `src/services/sqlDumpService.ts` | `import` | Component imports Service |
| 680 | `src/components/pharmacy/PharmacyBackupPanel.tsx` | `src/services/externalCloudDbService.ts` | `import` | Component imports Service |
| 681 | `src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 682 | `src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx` | `src/components/pharmacy/PharmacySystemView.tsx` | `import` | Component imports Component |
| 683 | `src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx` | `src/components/pharmacy/pharmacyUtils.ts` | `import` | Component imports Util |
| 684 | `src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx` | `src/components/common/PrintPortal.tsx` | `import` | Component imports Component |
| 685 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 686 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/services/journalService.ts` | `import` | Component imports Service |
| 687 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 688 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/services/themeManager.ts` | `import` | Component imports Service |
| 689 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 690 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/common/ModuleErrorBoundary.tsx` | `import` | Component imports Component |
| 691 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/UserManualView.tsx` | `import` | Component imports Component |
| 692 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/MedoErpBrochureView.tsx` | `import` | Component imports Component |
| 693 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/EnterpriseCollaborationView.tsx` | `import` | Component imports Component |
| 694 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/IntegratedErpSuiteView.tsx` | `import` | Component imports Component |
| 695 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/ChartOfAccountsView.tsx` | `import` | Component imports Component |
| 696 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/JournalEntriesView.tsx` | `import` | Component imports Component |
| 697 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/GeneralLedgerView.tsx` | `import` | Component imports Component |
| 698 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/CashAndBankView.tsx` | `import` | Component imports Component |
| 699 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/FinancialReportsView.tsx` | `import` | Component imports Component |
| 700 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/ClientExchangeView.tsx` | `import` | Component imports Component |
| 701 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/BranchManagementView.tsx` | `import` | Component imports Component |
| 702 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/FixedAssetsModule.tsx` | `import` | Component imports Component |
| 703 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/CostCentersAndAssetsView.tsx` | `import` | Component imports Component |
| 704 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/CostAccountingView.tsx` | `import` | Component imports Component |
| 705 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/partners/PartnersManagementView.tsx` | `import` | Component imports Component |
| 706 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/HumanResourcesView.tsx` | `import` | Component imports Component |
| 707 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/pages/TeamManagementView.tsx` | `import` | Component imports Page |
| 708 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/CurrencySettingsView.tsx` | `import` | Component imports Component |
| 709 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/ScheduledBackupView.tsx` | `import` | Component imports Component |
| 710 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/MohasibDataMigrationWizard.tsx` | `import` | Component imports Component |
| 711 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/ThemeStudioView.tsx` | `import` | Component imports Component |
| 712 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/LegalDocumentsPage.tsx` | `import` | Component imports Component |
| 713 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/AiFinancialAdvisorModal.tsx` | `import` | Component imports Component |
| 714 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/OfflineSyncCenter.tsx` | `import` | Component imports Component |
| 715 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/CloudSyncDashboard.tsx` | `import` | Component imports Component |
| 716 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/TrustCenterView.tsx` | `import` | Component imports Component |
| 717 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/RolesAndPermissionsManagementView.tsx` | `import` | Component imports Component |
| 718 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `src/components/Sidebar.tsx` | `import` | Component imports Component |
| 719 | `src/components/pharmacy/PharmacyImportModal.tsx` | `src/components/pharmacy/pharmacyUtils.ts` | `import` | Component imports Util |
| 720 | `src/components/pharmacy/PharmacyQuickActionsBar.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 721 | `src/components/pharmacy/PharmacyQuickActionsBar.tsx` | `src/components/pharmacy/PharmacySystemView.tsx` | `import` | Component imports Component |
| 722 | `src/components/pharmacy/PharmacyQuickActionsBar.tsx` | `src/components/pharmacy/pharmacyUtils.ts` | `import` | Component imports Util |
| 723 | `src/components/pharmacy/PharmacySettings.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 724 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 725 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 726 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/services/pharmacyOfflineSync.ts` | `import` | Component imports Service |
| 727 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/utils/encryption.ts` | `import` | Component imports Util |
| 728 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/context/PlanContext.tsx` | `import` | Component imports Context |
| 729 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/config/plans.ts` | `import` | Component imports Config |
| 730 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/services/fuePointsService.ts` | `import` | Component imports Service |
| 731 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 732 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/data/initialERPData.ts` | `import` | Component imports Config |
| 733 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/services/branchAccountingService.ts` | `import` | Component imports Service |
| 734 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/services/procurementService.ts` | `import` | Component imports Service |
| 735 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/services/pharmacyAccountingBridge.ts` | `import` | Component imports Service |
| 736 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/common/ModuleErrorBoundary.tsx` | `import` | Component imports Component |
| 737 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/common/PrintPortal.tsx` | `import` | Component imports Component |
| 738 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/common/BalanceAttestationModal.tsx` | `import` | Component imports Component |
| 739 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/common/ClientCorrespondenceModal.tsx` | `import` | Component imports Component |
| 740 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/common/CameraInvoiceScannerModal.tsx` | `import` | Component imports Component |
| 741 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/PharmacyAuthGate.tsx` | `import` | Component imports Component |
| 742 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/PharmacyUnitsModal.tsx` | `import` | Component imports Component |
| 743 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx` | `import` | Component imports Component |
| 744 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/PharmacyQuickActionsBar.tsx` | `import` | Component imports Component |
| 745 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/PharmacyImportModal.tsx` | `import` | Component imports Component |
| 746 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/PharmacyBackupPanel.tsx` | `import` | Component imports Component |
| 747 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/inventory/WarehousesTab.tsx` | `import` | Component imports Component |
| 748 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/procurement/ProcurementCyclePanel.tsx` | `import` | Component imports Component |
| 749 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | `import` | Component imports Component |
| 750 | `src/components/pharmacy/PharmacySystemView.tsx` | `src/components/pharmacy/pharmacyUtils.ts` | `import` | Component imports Util |
| 751 | `src/components/pharmacy/pharmacyUtils.ts` | `src/types/erp.ts` | `import` | Util imports Type |
| 752 | `src/components/procurement/ProcurementCyclePanel.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 753 | `src/components/procurement/ProcurementCyclePanel.tsx` | `src/services/erpStorage.ts` | `import` | Component imports Service |
| 754 | `src/components/procurement/ProcurementCyclePanel.tsx` | `src/services/procurementService.ts` | `import` | Component imports Service |
| 755 | `src/components/security/BiometricApprovalModal.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 756 | `src/components/security/BiometricApprovalModal.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 757 | `src/components/security/BiometricWebAuthnConfigCard.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 758 | `src/components/security/GeoAccessMapCard.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 759 | `src/components/security/GranularSessionManager.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 760 | `src/components/security/MonthlySecurityReportsCard.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 761 | `src/components/security/MonthlySecurityReportsCard.tsx` | `src/utils/printHelper.ts` | `import` | Component imports Util |
| 762 | `src/components/security/SecurityAnalyticsDashboard.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 763 | `src/components/security/UnencryptedDatabaseListener.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 764 | `src/components/security/UnencryptedDatabaseListener.tsx` | `src/services/notificationSoundService.ts` | `import` | Component imports Service |
| 765 | `src/components/security/UnencryptedDatabasesAlertBanner.tsx` | `src/services/cloudSecurityService.ts` | `import` | Component imports Service |
| 766 | `src/components/store/IsolatedStorefront.tsx` | `src/assets/images/binziyad_hero_showroom_1795971419619.jpg` | `import` | Component imports Asset |
| 767 | `src/components/store/IsolatedStorefront.tsx` | `src/assets/images/cat_building_materials_1795971420104.jpg` | `import` | Component imports Asset |
| 768 | `src/components/store/IsolatedStorefront.tsx` | `src/assets/images/cat_electrical_supplies_1795971420197.jpg` | `import` | Component imports Asset |
| 769 | `src/components/store/IsolatedStorefront.tsx` | `src/assets/images/cat_plumbing_fittings_1795971420781.jpg` | `import` | Component imports Asset |
| 770 | `src/components/store/IsolatedStorefront.tsx` | `src/assets/images/cat_agricultural_supplies_1795971420951.jpg` | `import` | Component imports Asset |
| 771 | `src/components/store/IsolatedStorefront.tsx` | `src/services/storefrontService.ts` | `import` | Component imports Service |
| 772 | `src/components/store/StoreAIStudioModal.tsx` | `src/services/storefrontService.ts` | `import` | Component imports Service |
| 773 | `src/components/store/StoreOrdersManager.tsx` | `src/types/erp.ts` | `import` | Component imports Type |
| 774 | `src/components/store/StoreOrdersManager.tsx` | `src/services/tenantIsolationService.ts` | `import` | Component imports Service |
| 775 | `src/components/store/StoreOrdersManager.tsx` | `src/services/storefrontService.ts` | `import` | Component imports Service |
| 776 | `src/components/store/StoreOrdersManager.tsx` | `src/components/store/StoreAIStudioModal.tsx` | `import` | Component imports Component |
| 777 | `src/components/store/StoreOwnerBackoffice.tsx` | `src/lib/supabaseClient.ts` | `import` | Component imports Lib |
| 778 | `src/components/store/StoreOwnerBackoffice.tsx` | `src/services/storefrontService.ts` | `import` | Component imports Service |
| 779 | `src/components/store/StoreOwnerBackoffice.tsx` | `src/components/store/StoreAIStudioModal.tsx` | `import` | Component imports Component |
| 780 | `src/context/PlanContext.tsx` | `src/lib/supabaseClient.ts` | `import` | Context imports Lib |
| 781 | `src/context/PlanContext.tsx` | `src/services/tenantIsolationService.ts` | `import` | Context imports Service |
| 782 | `src/context/PlanContext.tsx` | `src/config/plans.ts` | `import` | Context imports Config |
| 783 | `src/context/PlanContext.tsx` | `src/services/fuePointsService.ts` | `import` | Context imports Service |
| 784 | `src/context/TenantSettingsContext.tsx` | `src/lib/supabaseClient.ts` | `import` | Context imports Lib |
| 785 | `src/context/TenantSettingsContext.tsx` | `src/types/erp.ts` | `import` | Context imports Type |
| 786 | `src/context/TenantSettingsContext.tsx` | `src/services/erpStorage.ts` | `import` | Context imports Service |
| 787 | `src/context/TenantSettingsContext.tsx` | `src/services/tenantIsolationService.ts` | `import` | Context imports Service |
| 788 | `src/data/initialERPData.ts` | `src/types/erp.ts` | `import` | Config imports Type |
| 789 | `src/data/initialPartnersData.ts` | `src/types/erp.ts` | `import` | Config imports Type |
| 790 | `src/data/partnersSeed.ts` | `src/types/erp.ts` | `import` | Config imports Type |
| 791 | `src/db/db.ts` | `src/db/schema.ts` | `import` | Lib imports Lib |
| 792 | `src/pages/AboutPage.tsx` | `src/pages/marketing/AboutPage.tsx` | `import` | Page imports Page |
| 793 | `src/pages/BlogPage.tsx` | `src/pages/marketing/BlogPage.tsx` | `import` | Page imports Page |
| 794 | `src/pages/BlogPostPage.tsx` | `src/pages/marketing/BlogPostDetail.tsx` | `import` | Page imports Page |
| 795 | `src/pages/ContactPage.tsx` | `src/pages/marketing/ContactPage.tsx` | `import` | Page imports Page |
| 796 | `src/pages/FilesVaultPage.tsx` | `src/services/filesVaultService.ts` | `import` | Page imports Service |
| 797 | `src/pages/InvoicePreviewPage.tsx` | `src/components/documents/SapInvoiceTemplate.tsx` | `import` | Page imports Component |
| 798 | `src/pages/SaaSAdminPortal.tsx` | `src/pages/SuperAdminSubscriptions.tsx` | `import` | Page imports Page |
| 799 | `src/pages/SaaSAdminPortal.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 800 | `src/pages/SaaSMarketingPortal.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 801 | `src/pages/SaaSMarketingPortal.tsx` | `src/config/plans.ts` | `import` | Page imports Config |
| 802 | `src/pages/SecureGatewayView.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 803 | `src/pages/SecureGatewayView.tsx` | `src/utils/secureToken.ts` | `import` | Page imports Util |
| 804 | `src/pages/SecureGatewayView.tsx` | `src/services/sharedLinksService.ts` | `import` | Page imports Service |
| 805 | `src/pages/SignupPage.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 806 | `src/pages/SignupPage.tsx` | `src/config/plans.ts` | `import` | Page imports Config |
| 807 | `src/pages/SignupPage.tsx` | `src/services/registrationRequestsService.ts` | `import` | Page imports Service |
| 808 | `src/pages/SignupPage.tsx` | `src/utils/encryption.ts` | `import` | Page imports Util |
| 809 | `src/pages/SuperAdminSubscriptions.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 810 | `src/pages/SuperAdminSubscriptions.tsx` | `src/components/modules/SystemBackupPanel.tsx` | `import` | Page imports Component |
| 811 | `src/pages/SuperAdminSubscriptions.tsx` | `src/config/roleWeights.ts` | `import` | Page imports Config |
| 812 | `src/pages/SuperAdminSubscriptions.tsx` | `src/services/tenantIsolationService.ts` | `import` | Page imports Service |
| 813 | `src/pages/SuperAdminSubscriptions.tsx` | `src/utils/printHelper.ts` | `import` | Page imports Util |
| 814 | `src/pages/SuperAdminSubscriptions.tsx` | `src/config/plans.ts` | `import` | Page imports Config |
| 815 | `src/pages/SuperAdminSubscriptions.tsx` | `src/services/registrationRequestsService.ts` | `import` | Page imports Service |
| 816 | `src/pages/SuperAdminSubscriptions.tsx` | `src/utils/secureToken.ts` | `import` | Page imports Util |
| 817 | `src/pages/SuperAdminSubscriptions.tsx` | `src/utils/encryption.ts` | `import` | Page imports Util |
| 818 | `src/pages/SuperAdminSubscriptions.tsx` | `src/services/externalCloudDbService.ts` | `import` | Page imports Service |
| 819 | `src/pages/SuperAdminSubscriptions.tsx` | `src/services/filesVaultService.ts` | `import` | Page imports Service |
| 820 | `src/pages/TeamManagementView.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 821 | `src/pages/TeamManagementView.tsx` | `src/services/fuePointsService.ts` | `import` | Page imports Service |
| 822 | `src/pages/TenantLoginPage.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 823 | `src/pages/TenantLoginPage.tsx` | `src/services/registrationRequestsService.ts` | `import` | Page imports Service |
| 824 | `src/pages/TenantLoginPage.tsx` | `src/utils/encryption.ts` | `import` | Page imports Util |
| 825 | `src/pages/marketing/AboutPage.tsx` | `src/context/LanguageContext.tsx` | `import` | Page imports Context |
| 826 | `src/pages/marketing/BlogPage.tsx` | `src/context/LanguageContext.tsx` | `import` | Page imports Context |
| 827 | `src/pages/marketing/BlogPage.tsx` | `src/data/blogData.ts` | `import` | Page imports Config |
| 828 | `src/pages/marketing/BlogPostDetail.tsx` | `src/context/LanguageContext.tsx` | `import` | Page imports Context |
| 829 | `src/pages/marketing/BlogPostDetail.tsx` | `src/data/blogData.ts` | `import` | Page imports Config |
| 830 | `src/pages/marketing/BlogPostDetail.tsx` | `src/data/statdata.json` | `import` | Page imports Config |
| 831 | `src/pages/marketing/ContactPage.tsx` | `src/context/LanguageContext.tsx` | `import` | Page imports Context |
| 832 | `src/pages/marketing/ContactPage.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 833 | `src/pages/marketing/HomePage.tsx` | `src/context/LanguageContext.tsx` | `import` | Page imports Context |
| 834 | `src/pages/marketing/HomePage.tsx` | `src/components/marketing/AnalyticsTracker.tsx` | `import` | Page imports Component |
| 835 | `src/pages/marketing/LegalPages.tsx` | `src/components/PrivacyPolicyDocument.tsx` | `import` | Page imports Component |
| 836 | `src/pages/marketing/LegalPages.tsx` | `src/components/TermsOfServiceDocument.tsx` | `import` | Page imports Component |
| 837 | `src/pages/marketing/LegalPages.tsx` | `src/components/DisclaimerDocument.tsx` | `import` | Page imports Component |
| 838 | `src/pages/marketing/PricingPage.tsx` | `src/lib/supabaseClient.ts` | `import` | Page imports Lib |
| 839 | `src/pages/marketing/PricingPage.tsx` | `src/config/plans.ts` | `import` | Page imports Config |
| 840 | `src/pages/marketing/SystemPage.tsx` | `src/context/LanguageContext.tsx` | `import` | Page imports Context |
| 841 | `src/services/adminPortalSecurityService.ts` | `src/services/notificationSoundService.ts` | `import` | Service imports Service |
| 842 | `src/services/adminPortalSecurityService.ts` | `src/services/securityAuditService.ts` | `import` | Service imports Service |
| 843 | `src/services/branchAccountingService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 844 | `src/services/branchAccountingService.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 845 | `src/services/branchAccountingService.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 846 | `src/services/branchAccountingService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 847 | `src/services/cashFlowEngine.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 848 | `src/services/cashFlowEngine.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 849 | `src/services/centralAuditLogService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 850 | `src/services/centralAuditLogService.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 851 | `src/services/centralAuditLogService.ts` | `src/services/notificationSoundService.ts` | `import` | Service imports Service |
| 852 | `src/services/cloudSecurityService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 853 | `src/services/cloudSecurityService.ts` | `src/services/notificationSoundService.ts` | `import` | Service imports Service |
| 854 | `src/services/customerService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 855 | `src/services/erpStorage.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 856 | `src/services/erpStorage.ts` | `src/data/initialERPData.ts` | `import` | Service imports Config |
| 857 | `src/services/erpStorage.ts` | `src/data/initialPartnersData.ts` | `import` | Service imports Config |
| 858 | `src/services/erpStorage.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 859 | `src/services/erpStorage.ts` | `src/data/preGeneratedTenants.ts` | `import` | Service imports Config |
| 860 | `src/services/excelTemplateService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 861 | `src/services/externalCloudDbService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 862 | `src/services/externalCloudDbService.ts` | `src/services/sqlDumpService.ts` | `import` | Service imports Service |
| 863 | `src/services/filesVaultService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 864 | `src/services/filesVaultService.ts` | `src/utils/secureToken.ts` | `import` | Service imports Util |
| 865 | `src/services/filesVaultService.ts` | `src/utils/encryption.ts` | `import` | Service imports Util |
| 866 | `src/services/fiscalClosingService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 867 | `src/services/fiscalClosingService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 868 | `src/services/fiscalLockService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 869 | `src/services/fuePointsService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 870 | `src/services/fuePointsService.ts` | `src/config/plans.ts` | `import` | Service imports Config |
| 871 | `src/services/inventoryService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 872 | `src/services/invoiceService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 873 | `src/services/invoiceService.ts` | `src/services/branchAccountingService.ts` | `import` | Service imports Service |
| 874 | `src/services/journalService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 875 | `src/services/journalService.ts` | `src/services/branchAccountingService.ts` | `import` | Service imports Service |
| 876 | `src/services/liveDeploymentSyncService.ts` | `src/config/appConfig.ts` | `import` | Service imports Config |
| 877 | `src/services/localStorageRepository.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 878 | `src/services/localStorageRepository.ts` | `src/services/repository.ts` | `import` | Service imports Service |
| 879 | `src/services/localSyncEngine.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 880 | `src/services/localSyncEngine.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 881 | `src/services/localSyncEngine.ts` | `src/services/cryptoAES256.ts` | `import` | Service imports Service |
| 882 | `src/services/localSyncEngine.ts` | `src/services/securityAuditService.ts` | `import` | Service imports Service |
| 883 | `src/services/mohasibMigrationService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 884 | `src/services/mohasibMigrationService.ts` | `src/services/notificationSoundService.ts` | `import` | Service imports Service |
| 885 | `src/services/multiDestinationBackupService.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 886 | `src/services/multiDestinationBackupService.ts` | `src/services/idbBackupStorage.ts` | `import` | Service imports Service |
| 887 | `src/services/notificationService.ts` | `src/data/preGeneratedTenants.ts` | `import` | Service imports Config |
| 888 | `src/services/notificationService.ts` | `src/services/securityAuditService.ts` | `import` | Service imports Service |
| 889 | `src/services/offlineFirstSupabaseSync.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 890 | `src/services/offlineFirstSupabaseSync.ts` | `src/services/offlineDb.ts` | `import` | Service imports Service |
| 891 | `src/services/offlineFirstSupabaseSync.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 892 | `src/services/openingBalanceService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 893 | `src/services/openingBalanceService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 894 | `src/services/openingBalanceService.ts` | `src/services/fiscalClosingService.ts` | `import` | Service imports Service |
| 895 | `src/services/pdfExporter.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 896 | `src/services/pdfExporter.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 897 | `src/services/pdfExporter.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 898 | `src/services/pdfExporter.ts` | `src/utils/calendarUtils.ts` | `import` | Service imports Util |
| 899 | `src/services/pdfExporter.ts` | `src/utils/printHelper.ts` | `import` | Service imports Util |
| 900 | `src/services/pharmacyAccountingBridge.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 901 | `src/services/pharmacyAccountingBridge.ts` | `src/services/journalService.ts` | `import` | Service imports Service |
| 902 | `src/services/pharmacyAccountingBridge.ts` | `src/services/voucherService.ts` | `import` | Service imports Service |
| 903 | `src/services/pharmacyOfflineSync.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 904 | `src/services/postgresRepository.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 905 | `src/services/postgresRepository.ts` | `src/services/repository.ts` | `import` | Service imports Service |
| 906 | `src/services/postgresRepository.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 907 | `src/services/procurementService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 908 | `src/services/procurementService.ts` | `src/services/journalService.ts` | `import` | Service imports Service |
| 909 | `src/services/procurementService.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 910 | `src/services/procurementService.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 911 | `src/services/procurementService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 912 | `src/services/recaptcha.ts` | `src/services/firebase.ts` | `import` | Service imports Service |
| 913 | `src/services/registrationRequestsService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 914 | `src/services/registrationRequestsService.ts` | `src/config/plans.ts` | `import` | Service imports Config |
| 915 | `src/services/registrationRequestsService.ts` | `src/utils/encryption.ts` | `import` | Service imports Util |
| 916 | `src/services/repository.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 917 | `src/services/scheduledBackupEngine.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 918 | `src/services/scheduledBackupEngine.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 919 | `src/services/scheduledBackupEngine.ts` | `src/services/cryptoBackup.ts` | `import` | Service imports Service |
| 920 | `src/services/scheduledBackupEngine.ts` | `src/services/multiDestinationBackupService.ts` | `import` | Service imports Service |
| 921 | `src/services/scheduledBackupEngine.ts` | `src/services/idbBackupStorage.ts` | `import` | Service imports Service |
| 922 | `src/services/scheduledBackupEngine.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 923 | `src/services/scheduledBackupEngine.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 924 | `src/services/securityAuditService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 925 | `src/services/securityAuditService.ts` | `src/services/notificationSoundService.ts` | `import` | Service imports Service |
| 926 | `src/services/shareService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 927 | `src/services/shareService.ts` | `src/services/erpStorage.ts` | `import` | Service imports Service |
| 928 | `src/services/shareService.ts` | `src/config/appConfig.ts` | `import` | Service imports Config |
| 929 | `src/services/shareService.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 930 | `src/services/shareService.ts` | `src/services/sharedLinksService.ts` | `import` | Service imports Service |
| 931 | `src/services/sharedLinksService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 932 | `src/services/sharedLinksService.ts` | `src/config/appConfig.ts` | `import` | Service imports Config |
| 933 | `src/services/sharedLinksService.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 934 | `src/services/sharedLinksService.ts` | `src/utils/secureToken.ts` | `import` | Service imports Util |
| 935 | `src/services/soundService.ts` | `src/services/notificationSoundService.ts` | `import` | Service imports Service |
| 936 | `src/services/sovereignRejuvenationService.ts` | `src/services/firebase.ts` | `import` | Service imports Service |
| 937 | `src/services/sovereignRejuvenationService.ts` | `src/services/notificationSoundService.ts` | `import` | Service imports Service |
| 938 | `src/services/sovereignRejuvenationService.ts` | `src/services/securityAuditService.ts` | `import` | Service imports Service |
| 939 | `src/services/sqlDumpService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 940 | `src/services/storefrontService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 941 | `src/services/supabaseARService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 942 | `src/services/supabaseARService.ts` | `src/types/erp.ts` | `import` | Service imports Type |
| 943 | `src/services/syncEngine.ts` | `src/services/offlineDb.ts` | `import` | Service imports Service |
| 944 | `src/services/syncEngine.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 945 | `src/services/tenantIsolationService.ts` | `src/data/preGeneratedTenants.ts` | `import` | Service imports Config |
| 946 | `src/services/tenantIsolationService.ts` | `src/config/roleWeights.ts` | `import` | Service imports Config |
| 947 | `src/services/tenantIsolationService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 948 | `src/services/tenantSecurityService.ts` | `src/services/tenantIsolationService.ts` | `import` | Service imports Service |
| 949 | `src/services/tenantSecurityService.ts` | `src/data/preGeneratedTenants.ts` | `import` | Service imports Config |
| 950 | `src/services/tenantTestHelper.ts` | `src/data/preGeneratedTenants.ts` | `import` | Service imports Config |
| 951 | `src/services/tenantTestHelper.ts` | `src/services/notificationService.ts` | `import` | Service imports Service |
| 952 | `src/services/themeManager.ts` | `src/types/theme.ts` | `import` | Service imports Type |
| 953 | `src/services/vendorService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 954 | `src/services/voucherService.ts` | `src/lib/supabaseClient.ts` | `import` | Service imports Lib |
| 955 | `src/services/voucherService.ts` | `src/services/branchAccountingService.ts` | `import` | Service imports Service |
| 956 | `src/services/storage/CloudProviderAdapters.ts` | `src/services/storage/TenantStorageAdapter.ts` | `import` | Service imports Service |
| 957 | `src/services/storage/FirebaseAdapter.ts` | `src/services/storage/TenantStorageAdapter.ts` | `import` | Service imports Service |
| 958 | `src/services/storage/TenantStorageManager.ts` | `src/services/storage/TenantStorageAdapter.ts` | `import` | Service imports Service |
| 959 | `src/services/storage/TenantStorageManager.ts` | `src/services/storage/FirebaseAdapter.ts` | `import` | Service imports Service |
| 960 | `src/services/storage/TenantStorageManager.ts` | `src/services/storage/CloudProviderAdapters.ts` | `import` | Service imports Service |
| 961 | `src/utils/calendarUtils.ts` | `src/types/erp.ts` | `import` | Util imports Type |
| 962 | `src/utils/formatters.ts` | `src/utils/calendarUtils.ts` | `import` | Util imports Util |
| 963 | `src/utils/formatters.ts` | `src/types/erp.ts` | `import` | Util imports Type |
| 964 | `src/utils/unitHierarchyUtils.ts` | `src/types/erp.ts` | `import` | Util imports Type |

## 📚 فهرس الملفات | Files Index

### Component (193 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/App.tsx` | المكون الجذري المركزي لمنظومة MeDo ERP المسؤول عن التوجيه بين الوحدات المحاسبية وإدارة الحالة العامة وعزل المستأجرين. | Root orchestrator component for MeDo ERP managing module navigation, global ERP state, and multi-tenant isolation. | Component | 88 out / 2 in | 4424 |
| 2 | `src/components/ARAdvancedAnalytics.tsx` | مكون واجهة (ARAdvancedAnalytics.tsx) ضمن نواة النظام والملفات الجذرية (المصفوفات الآمنة — تذكير ودي بالدفع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ARAdvancedAnalytics.tsx) in Core Application Root exporting ARAdvancedAnalytics. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 8 out / 1 in | 582 |
| 3 | `src/components/ARChecksManagement.tsx` | مكون واجهة (ARChecksManagement.tsx) ضمن نواة النظام والملفات الجذرية (برسم التحصيل — يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم الشيك)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ARChecksManagement.tsx) in Core Application Root exporting ARChecksManagement. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 300 |
| 4 | `src/components/ARClearingCenter.tsx` | مكون واجهة (ARClearingCenter.tsx) ضمن نواة النظام والملفات الجذرية (المصفوفات الآمنة — المصفوفة والتواريخ)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ARClearingCenter.tsx) in Core Application Root exporting ARClearingCenter. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 415 |
| 5 | `src/components/ARCreditDebitMemos.tsx` | مكون واجهة (ARCreditDebitMemos.tsx) ضمن نواة النظام والملفات الجذرية (حماية المصفوفات — فلترة الإشعارات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ARCreditDebitMemos.tsx) in Core Application Root exporting ARCreditDebitMemos. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 283 |
| 6 | `src/components/AREWalletsManagement.tsx` | مكون واجهة (AREWalletsManagement.tsx) ضمن نواة النظام والملفات الجذرية (يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم المحفظة) — خصم المبلغ من رصيد العميل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AREWalletsManagement.tsx) in Core Application Root exporting AREWalletsManagement. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 316 |
| 7 | `src/components/ARExchangeTransfers.tsx` | مكون واجهة (ARExchangeTransfers.tsx) ضمن نواة النظام والملفات الجذرية (الأمين — قيد الانتظار). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ARExchangeTransfers.tsx) in Core Application Root exporting ARExchangeTransfers. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 304 |
| 8 | `src/components/ARPaymentTermsTab.tsx` | مكون واجهة (ARPaymentTermsTab.tsx) ضمن نواة النظام والملفات الجذرية (خيارات شروط الدفع القياسية — الدفع الفوري (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ARPaymentTermsTab.tsx) in Core Application Root exporting getStoredPaymentTerms, getPaymentTermDaysForCustomer, ARPaymentTermsTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 315 |
| 9 | `src/components/ARShareModal.tsx` | مكون واجهة (ARShareModal.tsx) ضمن نواة النظام والملفات الجذرية (الحصول على اسم الشركة العربي — ترجمة كود العملة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ARShareModal.tsx) in Core Application Root exporting ARShareModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 3 in | 299 |
| 10 | `src/components/AccountLedgerModal.tsx` | مكون واجهة (AccountLedgerModal.tsx) ضمن نواة النظام والملفات الجذرية (التاريخ — رقم السند / القيد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AccountLedgerModal.tsx) in Core Application Root exporting AccountLedgerModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 1 in | 426 |
| 11 | `src/components/AccountingWorkflowTester.tsx` | مكون واجهة (AccountingWorkflowTester.tsx) ضمن نواة النظام والملفات الجذرية (المحاسبة المالية والأستاذ العام ( — فحص تطابق ميزان المراجعة وتوازن دفتر الأستاذ العام وتطبيق قاع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AccountingWorkflowTester.tsx) in Core Application Root exporting AccountingWorkflowTesterProps, TestLogItem, DiagnosticModule. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 1769 |
| 12 | `src/components/ActiveSessionsView.tsx` | مكون واجهة (ActiveSessionsView.tsx) ضمن نواة النظام والملفات الجذرية (هل أنت متأكد من إنهاء هذه الجلسة عن بُعد؟ — الجلسات النشطة الآن (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ActiveSessionsView.tsx) in Core Application Root exporting ActiveSessionsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 164 |
| 13 | `src/components/AdminDeviceManagerView.tsx` | مكون واجهة (AdminDeviceManagerView.tsx) ضمن نواة النظام والملفات الجذرية (هل أنت متأكد من رغبتك في إلغاء قفل الحساب للبريد ( — وتصفير عداد المحاولات الخاطئة؟). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AdminDeviceManagerView.tsx) in Core Application Root exporting AdminDeviceManagerView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 0 in | 991 |
| 14 | `src/components/AiFinancialAdvisorModal.tsx` | مكون واجهة (AiFinancialAdvisorModal.tsx) ضمن نواة النظام والملفات الجذرية (مرحباً بك في — المستشار المالي والرقابي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AiFinancialAdvisorModal.tsx) in Core Application Root exporting AiFinancialAdvisorModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 1321 |
| 15 | `src/components/AiVoiceSearchModal.tsx` | مكون واجهة (AiVoiceSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (إذن استخدام الميكروفون مرفوض أو غير متاح في هذا البيئة. يمكنك — استخدام الأوامر السريعة أو الكتابة النصية أدناه.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AiVoiceSearchModal.tsx) in Core Application Root exporting AiVoiceSearchModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 639 |
| 16 | `src/components/AnalogClock.tsx` | مكون واجهة (AnalogClock.tsx) ضمن نواة النظام والملفات الجذرية (الوقت المعتمد في المنظومة — الساعة التناظرية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AnalogClock.tsx) in Core Application Root exporting AnalogClock. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 2 in | 201 |
| 17 | `src/components/AssetMonthlyPerformanceReport.tsx` | مكون واجهة (AssetMonthlyPerformanceReport.tsx) ضمن نواة النظام والملفات الجذرية (تقرير الأداء الشهري والإهلاك الدوري للأصول الثابتة — تحليل القيمة الدفترية، معدلات الإهلاك المحققة، ومطابقة مراكز). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AssetMonthlyPerformanceReport.tsx) in Core Application Root exporting AssetMonthlyPerformanceReport. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 282 |
| 18 | `src/components/AssetUsefulLifeTimeline.tsx` | مكون واجهة (AssetUsefulLifeTimeline.tsx) ضمن نواة النظام والملفات الجذرية (أصل ثابت — المباني والعقارات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AssetUsefulLifeTimeline.tsx) in Core Application Root exporting DetailedAssetLife, AssetUsefulLifeTimeline. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 1270 |
| 19 | `src/components/BranchManagementView.tsx` | مكون واجهة (BranchManagementView.tsx) ضمن نواة النظام والملفات الجذرية (يرجى إدخال اسم الفرع — إدارة الفروع والمواقع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (BranchManagementView.tsx) in Core Application Root exporting BranchManagementView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 2 in | 463 |
| 20 | `src/components/BzmtLogo.tsx` | مكون واجهة (BzmtLogo.tsx) ضمن نواة النظام والملفات الجذرية. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (BzmtLogo.tsx) in Core Application Root exporting BzmtLogo. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 5 in | 89 |
| 21 | `src/components/CashAndBankView.tsx` | مكون واجهة (CashAndBankView.tsx) ضمن نواة النظام والملفات الجذرية (محفظتي — موبايل موني). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CashAndBankView.tsx) in Core Application Root exporting CashAndBankView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 2 in | 965 |
| 22 | `src/components/CashFlowStatementGenerator.tsx` | مكون واجهة (CashFlowStatementGenerator.tsx) ضمن نواة النظام والملفات الجذرية (الطريقة المباشرة) — الطريقة غير المباشرة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CashFlowStatementGenerator.tsx) in Core Application Root exporting CashFlowStatementGenerator. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 7 out / 0 in | 1182 |
| 23 | `src/components/CentralAuditLogsView.tsx` | مكون واجهة (CentralAuditLogsView.tsx) ضمن نواة النظام والملفات الجذرية (الفواتير والمبيعات — السندات المالية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CentralAuditLogsView.tsx) in Core Application Root exporting CentralAuditLogsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 5 out / 1 in | 956 |
| 24 | `src/components/ChartOfAccountsView.tsx` | مكون واجهة (ChartOfAccountsView.tsx) ضمن نواة النظام والملفات الجذرية (طبيعة مدينة — طبيعة دائنة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ChartOfAccountsView.tsx) in Core Application Root exporting ChartOfAccountsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 507 |
| 25 | `src/components/ClientExchangeView.tsx` | مكون واجهة (ClientExchangeView.tsx) ضمن نواة النظام والملفات الجذرية (شركة مجموعة بن زياد التجارية المتحدة  عميلنا العزيز — شراء مواد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ClientExchangeView.tsx) in Core Application Root exporting ClientExchangeView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 8 out / 2 in | 585 |
| 26 | `src/components/ClientSubscriptionView.tsx` | مكون واجهة (ClientSubscriptionView.tsx) ضمن نواة النظام والملفات الجذرية (حالات بيانات التحويل — الباقات الأربع (تشمل باقة السوق اليمني)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ClientSubscriptionView.tsx) in Core Application Root exporting ClientSubscriptionView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 276 |
| 27 | `src/components/CloudSecurityCenterView.tsx` | مكون واجهة (CloudSecurityCenterView.tsx) ضمن نواة النظام والملفات الجذرية (مدير النظام الأعلى — قاعدة جدار حماية مخصصة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CloudSecurityCenterView.tsx) in Core Application Root exporting CloudSecurityCenterView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 0 in | 925 |
| 28 | `src/components/CloudSyncDashboard.tsx` | مكون واجهة (CloudSyncDashboard.tsx) ضمن نواة النظام والملفات الجذرية (مراقبة التزامن السحابي متعدد العقد — إدارة ومراقبة تزامن البيانات عبر خوادم). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CloudSyncDashboard.tsx) in Core Application Root exporting CloudSyncDashboard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 2 in | 296 |
| 29 | `src/components/ColumnCustomizer.tsx` | مكون واجهة (ColumnCustomizer.tsx) ضمن نواة النظام والملفات الجذرية (تخصيص الأعمدة الظاهرة في الجدول — تخصيص الأعمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ColumnCustomizer.tsx) in Core Application Root exporting ColumnDef, useColumnVisibility, ColumnCustomizer. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 7 in | 241 |
| 30 | `src/components/Combobox.tsx` | مكون واجهة (Combobox.tsx) ضمن نواة النظام والملفات الجذرية (اختر من القائمة... — زر القائمة المنسدلة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (Combobox.tsx) in Core Application Root exporting ComboboxOption, Combobox. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 5 in | 165 |
| 31 | `src/components/CookieConsentBanner.tsx` | مكون واجهة (CookieConsentBanner.tsx) ضمن نواة النظام والملفات الجذرية (إشعار وتفضيلات ملفات تعريف الارتباط — إشعار ملفات تعريف الارتباط (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CookieConsentBanner.tsx) in Core Application Root exporting CookiePreferences, CookieConsentBanner. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 1 in | 271 |
| 32 | `src/components/CookiesPolicyDocument.tsx` | مكون واجهة (CookiesPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (سياسة ملفات تعريف الارتباط — الإصدار 2.0 (13 مادة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CookiesPolicyDocument.tsx) in Core Application Root exporting CookiesPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 2 in | 1207 |
| 33 | `src/components/CorporateWebsite.tsx` | مكون واجهة (CorporateWebsite.tsx) ضمن نواة النظام والملفات الجذرية (طلب عرض توضيحي — إغلاق النافذة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CorporateWebsite.tsx) in Core Application Root exporting CorporateWebsite. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 11 out / 1 in | 1726 |
| 34 | `src/components/CostAccountingView.tsx` | مكون واجهة (CostAccountingView.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد التجارية — مركز خط إنتاج الأسمنت والخرسانة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CostAccountingView.tsx) in Core Application Root exporting CostAccountingView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 988 |
| 35 | `src/components/CostCentersAndAssetsView.tsx` | مكون واجهة (CostCentersAndAssetsView.tsx) ضمن نواة النظام والملفات الجذرية (أجهزة ومعدات تقنية — مدير القسم). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CostCentersAndAssetsView.tsx) in Core Application Root exporting CostCentersAndAssetsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 463 |
| 36 | `src/components/CurrencySettingsView.tsx` | مكون واجهة (CurrencySettingsView.tsx) ضمن نواة النظام والملفات الجذرية (إدارة أسعار الصرف وإعادة تقييم العملات الأجنبية ( — دعم متكامل لازدواج أسعار الصرف في اليمن (صنعاء / عدن) مع معيا). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CurrencySettingsView.tsx) in Core Application Root exporting CurrencySettingsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 3 in | 151 |
| 37 | `src/components/CustomersAndARView.tsx` | مكون واجهة (CustomersAndARView.tsx) ضمن نواة النظام والملفات الجذرية (حماية البيانات — حالة التحديد المتعدد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CustomersAndARView.tsx) in Core Application Root exporting CustomersAndARView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 10 out / 1 in | 1992 |
| 38 | `src/components/Dashboard.tsx` | مكون واجهة (Dashboard.tsx) ضمن نواة النظام والملفات الجذرية (ميدو تك للحلول البرمجية — بنجاح.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (Dashboard.tsx) in Core Application Root exporting Dashboard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 9 out / 1 in | 1565 |
| 39 | `src/components/DisclaimerDocument.tsx` | مكون واجهة (DisclaimerDocument.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة إخلاء المسؤولية القانونية والمحاسبية — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (DisclaimerDocument.tsx) in Core Application Root exporting DisclaimerDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 3 in | 746 |
| 40 | `src/components/DpaPolicyDocument.tsx` | مكون واجهة (DpaPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (اتفاقية معالجة البيانات ( — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (DpaPolicyDocument.tsx) in Core Application Root exporting DpaPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 2 in | 152 |
| 41 | `src/components/DynamicManifestProvider.tsx` | مكون واجهة (DynamicManifestProvider.tsx) ضمن نواة النظام والملفات الجذرية (منظومة إدارة المنشآت — نظام إدارة الموارد المؤسسية والمالية والمحاسبة المتكامل (النس). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (DynamicManifestProvider.tsx) in Core Application Root exporting DynamicManifestProvider. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 80 |
| 42 | `src/components/ElectronicInvoicingModule.tsx` | مكون واجهة (ElectronicInvoicingModule.tsx) ضمن نواة النظام والملفات الجذرية (اسم المورد / المنشأة ( — الرقم الضريبي للمنشأة (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ElectronicInvoicingModule.tsx) in Core Application Root exporting decodeZatcaTlv, generateUbl21Xml, ElectronicInvoicingModule. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 1786 |
| 43 | `src/components/EmployeeAccessControlView.tsx` | مكون واجهة (EmployeeAccessControlView.tsx) ضمن نواة النظام والملفات الجذرية (مدير النظام الأعلى ( — الإدارة العليا والأمن السيبراني). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (EmployeeAccessControlView.tsx) in Core Application Root exporting EmployeeAccessControlView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 648 |
| 44 | `src/components/EnterpriseCollaborationView.tsx` | مكون واجهة (EnterpriseCollaborationView.tsx) ضمن نواة النظام والملفات الجذرية (د. طارق المنصوري — المدير العام والمدير المالي التنفيذي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (EnterpriseCollaborationView.tsx) in Core Application Root exporting EnterpriseCollaborationView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 4045 |
| 45 | `src/components/ExpensesAndRevenuesView.tsx` | مكون واجهة (ExpensesAndRevenuesView.tsx) ضمن نواة النظام والملفات الجذرية (رواتب وأجور ومزايا العاملين — إيجارات ومصروفات المقرات والفروع). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ExpensesAndRevenuesView.tsx) in Core Application Root exporting convertCurrency, ExpensesAndRevenuesView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 7 out / 1 in | 1647 |
| 46 | `src/components/ExportPdfButton.tsx` | مكون واجهة (ExportPdfButton.tsx) ضمن نواة النظام والملفات الجذرية (تقرير مالي وتوثيق مؤسسي — تصدير الجدول الحالي لملف). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ExportPdfButton.tsx) in Core Application Root exporting ExportPdfButton. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 4 in | 117 |
| 47 | `src/components/FinancialGovernanceReportsView.tsx` | مكون واجهة (FinancialGovernanceReportsView.tsx) ضمن نواة النظام والملفات الجذرية (د. طارق المنصوري (كبير المدققين) — وتوثيقها في سجل الحوكمة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (FinancialGovernanceReportsView.tsx) in Core Application Root exporting FinancialGovernanceReportsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 0 in | 644 |
| 48 | `src/components/FinancialReportsView.tsx` | مكون واجهة (FinancialReportsView.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة المعتمدة — إيرادات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (FinancialReportsView.tsx) in Core Application Root exporting FinancialReportsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 2 in | 761 |
| 49 | `src/components/FirstLoginWelcomeModal.tsx` | مكون واجهة (FirstLoginWelcomeModal.tsx) ضمن نواة النظام والملفات الجذرية (أ. بدر عايض محمد — مرحباً بك في سحابة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (FirstLoginWelcomeModal.tsx) in Core Application Root exporting FirstLoginWelcomeModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 207 |
| 50 | `src/components/FiscalYearClosingView.tsx` | مكون واجهة (FiscalYearClosingView.tsx) ضمن نواة النظام والملفات الجذرية (أرباح محتجزة — الأرباح المبقاة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (FiscalYearClosingView.tsx) in Core Application Root exporting FiscalYearClosingRecord, FiscalClosingEntryRecord, FiscalOpeningBalanceRecord. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 1 in | 1219 |
| 51 | `src/components/FixedAssetsModule.tsx` | مكون واجهة (FixedAssetsModule.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة — المركز الرئيسي -). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (FixedAssetsModule.tsx) in Core Application Root exporting FixedAssetsModule. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 3 in | 1522 |
| 52 | `src/components/FormNavigationBar.tsx` | مكون واجهة (FormNavigationBar.tsx) ضمن نواة النظام والملفات الجذرية (الرئيسية ( — رجوع (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (FormNavigationBar.tsx) in Core Application Root exporting FormNavigationBar. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 2 in | 210 |
| 53 | `src/components/GeneralLedgerView.tsx` | مكون واجهة (GeneralLedgerView.tsx) ضمن نواة النظام والملفات الجذرية (الرصيد — رقم القيد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (GeneralLedgerView.tsx) in Core Application Root exporting GeneralLedgerView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 8 out / 2 in | 596 |
| 54 | `src/components/GlobalSearchModal.tsx` | مكون واجهة (GlobalSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (فاتورة مبيعات — مردود مبيعات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (GlobalSearchModal.tsx) in Core Application Root exporting SearchCategory, GlobalSearchModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 827 |
| 55 | `src/components/Header.tsx` | مكون واجهة (Header.tsx) ضمن نواة النظام والملفات الجذرية (الجزء الأيمن — الشعار واسم المنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (Header.tsx) in Core Application Root exporting Header. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 11 out / 1 in | 323 |
| 56 | `src/components/HumanResourcesView.tsx` | مكون واجهة (HumanResourcesView.tsx) ضمن نواة النظام والملفات الجذرية (الإدارة المالية والحسابات — المركز الرئيسي - صنعاء). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (HumanResourcesView.tsx) in Core Application Root exporting HumanResourcesView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 2235 |
| 57 | `src/components/HybridDevicePanel.tsx` | مكون واجهة (HybridDevicePanel.tsx) ضمن نواة النظام والملفات الجذرية (الفرع الرئيسي - صنعاء — فاتورة مبيعات معتمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (HybridDevicePanel.tsx) in Core Application Root exporting HybridDevicePanel. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 362 |
| 58 | `src/components/ImmutableAuditTrailView.tsx` | مكون واجهة (ImmutableAuditTrailView.tsx) ضمن نواة النظام والملفات الجذرية (مدير النظام الأعلى — غير محدد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ImmutableAuditTrailView.tsx) in Core Application Root exporting ImmutableAuditTrailView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 0 in | 506 |
| 59 | `src/components/InstallAppBanner.tsx` | مكون واجهة (InstallAppBanner.tsx) ضمن نواة النظام والملفات الجذرية (ثبّت تطبيق — على جوالك). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (InstallAppBanner.tsx) in Core Application Root exporting InstallAppBanner. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 184 |
| 60 | `src/components/InstantDeployModal.tsx` | مكون واجهة (InstantDeployModal.tsx) ضمن نواة النظام والملفات الجذرية (الرابط الرسمي المعتمد محدث ومتطابق 100 — نظام النشر والمزامنة الفورية (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (InstantDeployModal.tsx) in Core Application Root exporting InstantDeployModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 2 in | 217 |
| 61 | `src/components/IntegratedErpSuiteView.tsx` | مكون واجهة (IntegratedErpSuiteView.tsx) ضمن نواة النظام والملفات الجذرية (مكيف سبلت 24 وحدة — عميل نقدي - اختبار المنظومة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (IntegratedErpSuiteView.tsx) in Core Application Root exporting IntegratedErpSuiteView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 2 in | 1102 |
| 62 | `src/components/InventoryMovementsTab.tsx` | مكون واجهة (InventoryMovementsTab.tsx) ضمن نواة النظام والملفات الجذرية (توريد مشتريات ( — صرف مبيعات (-)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (InventoryMovementsTab.tsx) in Core Application Root exporting InventoryMovementsTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 171 |
| 63 | `src/components/InventorySettingsSubView.tsx` | مكون واجهة (InventorySettingsSubView.tsx) ضمن نواة النظام والملفات الجذرية (أجهزة طاقة شمسية — البضاعة المتوفرة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (InventorySettingsSubView.tsx) in Core Application Root exporting InventorySettingsSubView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 743 |
| 64 | `src/components/InventoryStocktakeTab.tsx` | مكون واجهة (InventoryStocktakeTab.tsx) ضمن نواة النظام والملفات الجذرية (يرجى تحديد صنف وإدخال كمية جرد فعلية تختلف عن رصيد النظام — تسوية جرد فعلي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (InventoryStocktakeTab.tsx) in Core Application Root exporting InventoryStocktakeTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 276 |
| 65 | `src/components/InventoryView.tsx` | مكون واجهة (InventoryView.tsx) ضمن نواة النظام والملفات الجذرية (كود الصنف / — بيانات الصنف والباركود). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (InventoryView.tsx) in Core Application Root exporting InventoryView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 16 out / 1 in | 1244 |
| 66 | `src/components/JournalEntriesView.tsx` | مكون واجهة (JournalEntriesView.tsx) ضمن نواة النظام والملفات الجذرية (حالة الإشعارات ( — حالات التحديد والحذف الجماعي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (JournalEntriesView.tsx) in Core Application Root exporting JournalEntriesView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 14 out / 2 in | 1074 |
| 67 | `src/components/LegalDocumentsPage.tsx` | مكون واجهة (LegalDocumentsPage.tsx) ضمن نواة النظام والملفات الجذرية (الأحكام العامة والتعريفات — التعريفات والمصطلحات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (LegalDocumentsPage.tsx) in Core Application Root exporting LegalDocumentsPage. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 11 out / 2 in | 884 |
| 68 | `src/components/LegalPoliciesModal.tsx` | مكون واجهة (LegalPoliciesModal.tsx) ضمن نواة النظام والملفات الجذرية (الوثائق والسياسات القانونية ( — معايير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (LegalPoliciesModal.tsx) in Core Application Root exporting LegalPolicyType, LegalPoliciesModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 10 out / 4 in | 934 |
| 69 | `src/components/LoginModal.tsx` | مكون واجهة (LoginModal.tsx) ضمن نواة النظام والملفات الجذرية (قراءة رسالة الخطأ المحفوظة (إن وجدت) عند تحميل الشاشة   // هذ — ا يضمن ظهور الرسالة حتى لو قام النظام بعمل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (LoginModal.tsx) in Core Application Root exporting LoginModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 2 in | 512 |
| 70 | `src/components/MasterSupportCommunicationView.tsx` | مكون واجهة (MasterSupportCommunicationView.tsx) ضمن نواة النظام والملفات الجذرية (التعميم الإداري — الإشعار الجماعي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MasterSupportCommunicationView.tsx) in Core Application Root exporting MasterSupportCommunicationView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 338 |
| 71 | `src/components/MedoErpBrochureView.tsx` | مكون واجهة (MedoErpBrochureView.tsx) ضمن نواة النظام والملفات الجذرية (المؤسسة النشطة — الحل التقني الموحد لإدارة شركتك بالكامل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MedoErpBrochureView.tsx) in Core Application Root exporting MedoErpBrochureView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 2 in | 1130 |
| 72 | `src/components/MinistryFinancePortal.tsx` | مكون واجهة (MinistryFinancePortal.tsx) ضمن نواة النظام والملفات الجذرية (حساب الإجماليات (محاكاة للبيانات، يمكنك ربطها بجداول الفواتير — لاحقاً)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MinistryFinancePortal.tsx) in Core Application Root exporting MinistryFinancePortal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 0 in | 106 |
| 73 | `src/components/MobileBottomNav.tsx` | مكون واجهة (MobileBottomNav.tsx) ضمن نواة النظام والملفات الجذرية. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MobileBottomNav.tsx) in Core Application Root exporting MobileBottomNav. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 13 |
| 74 | `src/components/MobileDocumentDetailModal.tsx` | مكون واجهة (MobileDocumentDetailModal.tsx) ضمن نواة النظام والملفات الجذرية (الرجوع — إشعار دائن / مرتجع مبيعات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MobileDocumentDetailModal.tsx) in Core Application Root exporting DetailDocument, MobileDocumentDetailModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 480 |
| 75 | `src/components/MobileFloatingActionButton.tsx` | مكون واجهة (MobileFloatingActionButton.tsx) ضمن نواة النظام والملفات الجذرية (فاتورة مبيعات جديدة — قيد يومية محاسبي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MobileFloatingActionButton.tsx) in Core Application Root exporting MobileFloatingActionButton. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 136 |
| 76 | `src/components/MobileHomeHub.tsx` | مكون واجهة (MobileHomeHub.tsx) ضمن نواة النظام والملفات الجذرية (لوحة التحكم الرئيسية — لوحة التحكم). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MobileHomeHub.tsx) in Core Application Root exporting MobileHomeHub. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 494 |
| 77 | `src/components/MobileNotificationsSheet.tsx` | مكون واجهة (MobileNotificationsSheet.tsx) ضمن نواة النظام والملفات الجذرية (مركز الإشعارات والتنبيهات الرقابية — تنبيه تدقيق محاسبي فوري). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MobileNotificationsSheet.tsx) in Core Application Root exporting MobileNotificationsSheet. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 153 |
| 78 | `src/components/MobileTopBar.tsx` | مكون واجهة (MobileTopBar.tsx) ضمن نواة النظام والملفات الجذرية (للسماح بتمرير أي خصائص أخرى دون أخطاء — القائمة الرئيسية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MobileTopBar.tsx) in Core Application Root exporting MobileTopBar. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 102 |
| 79 | `src/components/MohasibDataMigrationWizard.tsx` | مكون واجهة (MohasibDataMigrationWizard.tsx) ضمن نواة النظام والملفات الجذرية (تعذر قراءة ملف النسخة الاحتياطية. يرجى التأكد من صيغة الملف. — حدث خطأ أثناء ترحيل البيانات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MohasibDataMigrationWizard.tsx) in Core Application Root exporting MohasibDataMigrationWizard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 1032 |
| 80 | `src/components/OfflineSyncCenter.tsx` | مكون واجهة (OfflineSyncCenter.tsx) ضمن نواة النظام والملفات الجذرية (بدء الاتصال بخادم السحابة وفحص التوافق... — فاتورة مبيعات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (OfflineSyncCenter.tsx) in Core Application Root exporting OfflineSyncCenter. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 1237 |
| 81 | `src/components/OnboardingWizard.tsx` | مكون واجهة (OnboardingWizard.tsx) ضمن نواة النظام والملفات الجذرية (حالات استيراد ملف الحسابات — تقسيم النص إلى أسطر وأعمدة (يدعم الفاصلة أو الفاصلة المنقوطة)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (OnboardingWizard.tsx) in Core Application Root exporting OnboardingWizard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 1 in | 208 |
| 82 | `src/components/PWAInstallButton.tsx` | مكون واجهة (PWAInstallButton.tsx) ضمن نواة النظام والملفات الجذرية (يعمل كتطبيق سطح مكتب / هاتف مستقل ( — كتطبيق مستقل يعمل بدون إنترنت). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PWAInstallButton.tsx) in Core Application Root exporting PWAInstallButton. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 2 in | 187 |
| 83 | `src/components/PatentCertificateView.tsx` | مكون واجهة (PatentCertificateView.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة براءة الاختراع الرسمية رقم (6) — شهادة براءة الاختراع والابتكار السيادي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PatentCertificateView.tsx) in Core Application Root exporting PatentCertificateView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 149 |
| 84 | `src/components/PrintDocumentModal.tsx` | مكون واجهة (PrintDocumentModal.tsx) ضمن نواة النظام والملفات الجذرية (الوضع المشرق) — الوضع الليلي)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PrintDocumentModal.tsx) in Core Application Root exporting PrintDocumentModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 7 out / 1 in | 2130 |
| 85 | `src/components/PrivacyPolicyDocument.tsx` | مكون واجهة (PrivacyPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (سياسة الخصوصية وسرية البيانات — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PrivacyPolicyDocument.tsx) in Core Application Root exporting PrivacyPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 3 in | 836 |
| 86 | `src/components/PurchasesAndReturnsView.tsx` | مكون واجهة (PurchasesAndReturnsView.tsx) ضمن نواة النظام والملفات الجذرية (رقم الفاتورة / المستند — المورد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PurchasesAndReturnsView.tsx) in Core Application Root exporting PurchasesAndReturnsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 13 out / 1 in | 2603 |
| 87 | `src/components/QuickAddModals.tsx` | مكون واجهة (QuickAddModals.tsx) ضمن نواة النظام والملفات الجذرية (إضافة عميل سريع) // — غير مسجل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (QuickAddModals.tsx) in Core Application Root exporting QuickAddCustomerModal, QuickAddVendorModal, QuickAddItemModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 3 in | 898 |
| 88 | `src/components/RefundPolicyDocument.tsx` | مكون واجهة (RefundPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة سياسة الاسترداد الرسمية ( — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (RefundPolicyDocument.tsx) in Core Application Root exporting RefundPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 2 in | 926 |
| 89 | `src/components/RegistrationRequestsView.tsx` | مكون واجهة (RegistrationRequestsView.tsx) ضمن نواة النظام والملفات الجذرية (الأساسية (150 — ريال سنوياً)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (RegistrationRequestsView.tsx) in Core Application Root exporting RegistrationRequestsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 0 in | 444 |
| 90 | `src/components/RoleAndPermissionsManager.tsx` | مكون واجهة (RoleAndPermissionsManager.tsx) ضمن نواة النظام والملفات الجذرية (المركز الرئيسي - صنعاء — يرجى إدخال مسمى الدور الوظيفي بالعربية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (RoleAndPermissionsManager.tsx) in Core Application Root exporting RoleAndPermissionsManager. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 872 |
| 91 | `src/components/RoleSwitchingToolbar.tsx` | مكون واجهة (RoleSwitchingToolbar.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة المعتمدة — المدير العام (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (RoleSwitchingToolbar.tsx) in Core Application Root exporting RoleSwitchingToolbar. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 413 |
| 92 | `src/components/RolesAndPermissionsManagementView.tsx` | مكون واجهة (RolesAndPermissionsManagementView.tsx) ضمن نواة النظام والملفات الجذرية (المدير العام (الإدارة العليا) — كامل الصلاحيات والتحكم السيادي بجميع مفاصل المنشأة، التقارير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (RolesAndPermissionsManagementView.tsx) in Core Application Root exporting RolePermissionConfig, RoleSwitchAuditLogEntry, RolesAndPermissionsManagementView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 7 out / 2 in | 1472 |
| 93 | `src/components/SalesAndReturnsView.tsx` | مكون واجهة (SalesAndReturnsView.tsx) ضمن نواة النظام والملفات الجذرية (رقم الفاتورة / المستند — العميل). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SalesAndReturnsView.tsx) in Core Application Root exporting SalesAndReturnsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 14 out / 1 in | 2838 |
| 94 | `src/components/SapComplianceReportModal.tsx` | مكون واجهة (SapComplianceReportModal.tsx) ضمن نواة النظام والملفات الجذرية (إدارة النسخة التجريبية والتراخيص ( — مدة تجربة 30 يوماً مع قفل آمن، ترخيص أحادي المستخدم، شروط موث). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SapComplianceReportModal.tsx) in Core Application Root exporting SapComplianceReportModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 2 in | 374 |
| 95 | `src/components/SapEnterpriseLoginPortal.tsx` | مكون واجهة (SapEnterpriseLoginPortal.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد المتحدة للتجارة — بيئة الإنتاج الفعلي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SapEnterpriseLoginPortal.tsx) in Core Application Root exporting SapClientOption, SAP_CLIENTS, SapWarehouseOption. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 18 out / 1 in | 1930 |
| 96 | `src/components/SapOnboardingModal.tsx` | مكون واجهة (SapOnboardingModal.tsx) ضمن نواة النظام والملفات الجذرية (عمليات — استكشاف شجرة الحسابات والدليل المالي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SapOnboardingModal.tsx) in Core Application Root exporting SapOnboardingModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 1 in | 852 |
| 97 | `src/components/SapUniversalSearchModal.tsx` | مكون واجهة (SapUniversalSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (عميل مؤسسي رئيسي ( — مجموعة تجارية / تصنيع / تقنية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SapUniversalSearchModal.tsx) in Core Application Root exporting SearchResultItem, SapUniversalSearchModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 575 |
| 98 | `src/components/ScheduledBackupView.tsx` | مكون واجهة (ScheduledBackupView.tsx) ضمن نواة النظام والملفات الجذرية (يرجى توليد مفتاح التشفير أولاً. — متغيرات البيئة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ScheduledBackupView.tsx) in Core Application Root exporting ScheduledBackupView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 3 in | 308 |
| 99 | `src/components/SecuritySessionsAndAuditView.tsx` | مكون واجهة (SecuritySessionsAndAuditView.tsx) ضمن نواة النظام والملفات الجذرية (وإلغاء صلاحيتها فوراً. — طبقة تشفير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SecuritySessionsAndAuditView.tsx) in Core Application Root exporting SecuritySessionsAndAuditView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 576 |
| 100 | `src/components/SendStatementModal.tsx` | مكون واجهة (SendStatementModal.tsx) ضمن نواة النظام والملفات الجذرية (العميل المكرم — رصيد مدين مستحق بقيمة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SendStatementModal.tsx) in Core Application Root exporting SendStatementModalProps, SendStatementModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 0 in | 432 |
| 101 | `src/components/ShareDocumentModal.tsx` | مكون واجهة (ShareDocumentModal.tsx) ضمن نواة النظام والملفات الجذرية (اليمن ( — السعودية (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ShareDocumentModal.tsx) in Core Application Root exporting ShareData, ShareDocumentModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 499 |
| 102 | `src/components/ShowcaseGallery.tsx` | مكون واجهة (ShowcaseGallery.tsx) ضمن نواة النظام والملفات الجذرية (شاهد قوة منظومة — الشاشة الرسمية المعتمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ShowcaseGallery.tsx) in Core Application Root exporting ShowcaseGallery. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 558 |
| 103 | `src/components/ShowcaseSnapshotVisualizer.tsx` | مكون واجهة (ShowcaseSnapshotVisualizer.tsx) ضمن نواة النظام والملفات الجذرية (حالة السجل / المستند — معتمد ومرحل آلياً). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ShowcaseSnapshotVisualizer.tsx) in Core Application Root exporting ShowcaseSnapshotVisualizer. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 228 |
| 104 | `src/components/Sidebar.tsx` | القائمة الجانبية التفاعلية للنظام التي تعرض الأقسام والوحدات المحاسبية وتتحقق من صلاحيات الباقة وتعرض اسم المنشأة الفعلي. | Interactive collapsible navigation sidebar grouping ERP modules, validating subscription plan access, and displaying active tenant info. | Component | 7 out / 17 in | 623 |
| 105 | `src/components/SlaPolicyDocument.tsx` | مكون واجهة (SlaPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (اتفاقية مستوى الخدمة ( — الإصدار 2.0 المعتمد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SlaPolicyDocument.tsx) in Core Application Root exporting SlaPolicyDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 2 in | 200 |
| 106 | `src/components/SmartAiJournalModal.tsx` | مكون واجهة (SmartAiJournalModal.tsx) ضمن نواة النظام والملفات الجذرية (سداد إيجار فرع صنعاء بمبلغ 450 — ريال يمني نقداً من الخزينة الرئيسية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SmartAiJournalModal.tsx) in Core Application Root exporting SmartAiJournalModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 336 |
| 107 | `src/components/SmartCustomerSearch.tsx` | مكون واجهة (SmartCustomerSearch.tsx) ضمن نواة النظام والملفات الجذرية (ابحث عن العميل بالاسم، الهاتف، أو الكود... — ميزة دفتر الاتصالات غير مدعومة في هذا المتصفح. يمكنك البحث با). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SmartCustomerSearch.tsx) in Core Application Root exporting SmartCustomerSearch. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 5 in | 196 |
| 108 | `src/components/SovereignAdminGuardView.tsx` | مكون واجهة (SovereignAdminGuardView.tsx) ضمن نواة النظام والملفات الجذرية (دقيقة قفل — يرجى إدخال بيانات الدخول السيادية.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SovereignAdminGuardView.tsx) in Core Application Root exporting SovereignAdminGuardView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 154 |
| 109 | `src/components/SovereignRejuvenationModal.tsx` | مكون واجهة (SovereignRejuvenationModal.tsx) ضمن نواة النظام والملفات الجذرية (مركز الإنعاش والتطهير السيادي السحابي — تفريغ الذاكرة، تسريع الـ). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SovereignRejuvenationModal.tsx) in Core Application Root exporting SovereignRejuvenationModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 273 |
| 110 | `src/components/StrictIsolationManager.tsx` | مكون واجهة (StrictIsolationManager.tsx) ضمن نواة النظام والملفات الجذرية (ميدو تك للحلول البرمجية السحابية — بدر عايض محمد (المؤسس)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (StrictIsolationManager.tsx) in Core Application Root exporting ActiveSessionRecord, LeakScanResult, StrictIsolationManager. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 0 in | 859 |
| 111 | `src/components/StrictSessionIsolationView.tsx` | مكون واجهة (StrictSessionIsolationView.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد التجارية — الزرقاء النبيلة (ش.م.ي)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (StrictSessionIsolationView.tsx) in Core Application Root exporting StrictSessionIsolationView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 0 in | 433 |
| 112 | `src/components/SubscriptionContractDocument.tsx` | مكون واجهة (SubscriptionContractDocument.tsx) ضمن نواة النظام والملفات الجذرية (شركة النخبة للتجارة والاستيراد — أحمد محمد عبد الله). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SubscriptionContractDocument.tsx) in Core Application Root exporting SubscriptionContractDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 2 in | 775 |
| 113 | `src/components/SubscriptionPlansView.tsx` | مكون واجهة (SubscriptionPlansView.tsx) ضمن نواة النظام والملفات الجذرية (الشروط والأحكام — فشل تحديث الباقة، يرجى المحاولة مرة أخرى.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SubscriptionPlansView.tsx) in Core Application Root exporting SubscriptionPlansView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 302 |
| 114 | `src/components/SyncStatusIndicator.tsx` | مكون واجهة (SyncStatusIndicator.tsx) ضمن نواة النظام والملفات الجذرية (جاري الاتصال بالسحابة وفحص التوافق... — المزامنة عند الشحن فقط). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SyncStatusIndicator.tsx) in Core Application Root exporting SyncStatusIndicator. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 0 in | 611 |
| 115 | `src/components/SystemAlertCenterView.tsx` | مكون واجهة (SystemAlertCenterView.tsx) ضمن نواة النظام والملفات الجذرية (نغمة البنك الملكية ( — رنين تتابعي نقي مستوحى من البنوك السويسرية الفاخرة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemAlertCenterView.tsx) in Core Application Root exporting SystemAlertCenterView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 600 |
| 116 | `src/components/SystemAuditReportView.tsx` | مكون واجهة (SystemAuditReportView.tsx) ضمن نواة النظام والملفات الجذرية (الأستاذ بدر عايض محمد — المرحلة الأولى). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemAuditReportView.tsx) in Core Application Root exporting SystemAuditReportView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 400 |
| 117 | `src/components/SystemDeployCard.tsx` | مكون واجهة (SystemDeployCard.tsx) ضمن نواة النظام والملفات الجذرية (معلومات الإصدار والنشر الرسمي المعتمد — السحابي الموحد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemDeployCard.tsx) in Core Application Root exporting FullVersionDeployCard, ClientIconsOnlyDeployStatus, SystemDeployCard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 408 |
| 118 | `src/components/SystemFooter.tsx` | مكون واجهة (SystemFooter.tsx) ضمن نواة النظام والملفات الجذرية (معلومات الإصدار والنشر الرسمي المعتمد ( — حالة النشر). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemFooter.tsx) in Core Application Root exporting LegalDocTab, DeploymentMetadataCard, SystemFooter. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 5 in | 489 |
| 119 | `src/components/SystemPromptsHistoryDashboard.tsx` | مكون واجهة (SystemPromptsHistoryDashboard.tsx) ضمن نواة النظام والملفات الجذرية (المسؤول التنفيذي ( — إلى الحافظة بنجاح). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemPromptsHistoryDashboard.tsx) in Core Application Root exporting SystemPromptsHistoryDashboard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 883 |
| 120 | `src/components/SystemSettingsView.tsx` | مكون واجهة (SystemSettingsView.tsx) ضمن نواة النظام والملفات الجذرية (بيانات الشركة — بيانات الشركة والمنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemSettingsView.tsx) in Core Application Root exporting SystemSettingsView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 16 out / 1 in | 1385 |
| 121 | `src/components/SystemUpdateModal.tsx` | مكون واجهة (SystemUpdateModal.tsx) ضمن نواة النظام والملفات الجذرية (إعادة تعيين الحالة (تُستخدم عند الإغلاق بعد التحديث الناجح) — إغلاق آمن). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemUpdateModal.tsx) in Core Application Root exporting SystemUpdateModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 330 |
| 122 | `src/components/TasksManagementView.tsx` | مكون واجهة (TasksManagementView.tsx) ضمن نواة النظام والملفات الجذرية (بدر (مدير المنصة) — بدر عايض زياد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (TasksManagementView.tsx) in Core Application Root exporting TasksManagementView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 706 |
| 123 | `src/components/TenantAuditLogModal.tsx` | مكون واجهة (TenantAuditLogModal.tsx) ضمن نواة النظام والملفات الجذرية (سجل التدقيق الأمني - بوابة المنشآت والعملاء — توثيق كافة عمليات الدخول، وفشل التحقق، والحظر التلقائي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (TenantAuditLogModal.tsx) in Core Application Root exporting TenantAuditLogModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 244 |
| 124 | `src/components/TermsOfServiceDocument.tsx` | مكون واجهة (TermsOfServiceDocument.tsx) ضمن نواة النظام والملفات الجذرية (شروط استخدام منصة — آخر تحديث). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (TermsOfServiceDocument.tsx) in Core Application Root exporting TermsOfServiceDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 3 in | 928 |
| 125 | `src/components/ThemeStudioView.tsx` | مكون واجهة (ThemeStudioView.tsx) ضمن نواة النظام والملفات الجذرية (فشل في قراءة ملف الثيم — الرمز المدخل لا يمثل ملف ثيم صالح). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ThemeStudioView.tsx) in Core Application Root exporting ThemeStudioView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 2 in | 1899 |
| 126 | `src/components/TimelinesScheduleView.tsx` | مكون واجهة (TimelinesScheduleView.tsx) ضمن نواة النظام والملفات الجذرية (بدر عايض زياد — المرحلة الأولى). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (TimelinesScheduleView.tsx) in Core Application Root exporting TimelinesScheduleView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 384 |
| 127 | `src/components/Toast.tsx` | مكون واجهة (Toast.tsx) ضمن نواة النظام والملفات الجذرية. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (Toast.tsx) in Core Application Root exporting ToastProps, Toast. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 3 in | 64 |
| 128 | `src/components/TrialExpiredScreen.tsx` | مكون واجهة (TrialExpiredScreen.tsx) ضمن نواة النظام والملفات الجذرية (مرحباً، أريد الاشتراك في نظام — انتهت الفترة التجريبية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (TrialExpiredScreen.tsx) in Core Application Root exporting TrialExpiredScreen. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 0 in | 71 |
| 129 | `src/components/TrustCenterView.tsx` | مكون واجهة (TrustCenterView.tsx) ضمن نواة النظام والملفات الجذرية (مركز الثقة والأمان المؤسسي ( — معايير الأمان، الامتثال والخصوصية في). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (TrustCenterView.tsx) in Core Application Root exporting TrustCenterView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 3 in | 401 |
| 130 | `src/components/UnauthorizedAccessView.tsx` | مكون واجهة (UnauthorizedAccessView.tsx) ضمن نواة النظام والملفات الجذرية (هذه الوحدة المحاسبية — مدير النظام). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UnauthorizedAccessView.tsx) in Core Application Root exporting UnauthorizedAccessView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 129 |
| 131 | `src/components/UpgradePrompt.tsx` | مكون واجهة (UpgradePrompt.tsx) ضمن نواة النظام والملفات الجذرية (ترقية الباقة مطلوبة — غير متاحة في باقتك الحالية.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UpgradePrompt.tsx) in Core Application Root exporting UpgradePrompt. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 92 |
| 132 | `src/components/UserManualDocument.tsx` | مكون واجهة (UserManualDocument.tsx) ضمن نواة النظام والملفات الجذرية (دليل المستخدم النهائي — آخر تحديث). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UserManualDocument.tsx) in Core Application Root exporting UserManualDocument. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 2 in | 296 |
| 133 | `src/components/UserManualView.tsx` | مكون واجهة (UserManualView.tsx) ضمن نواة النظام والملفات الجذرية (شركة البدر للأدوية والمستلزمات الطبية — كافة الوحدات (الكل)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UserManualView.tsx) in Core Application Root exporting UserManualView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 5 out / 2 in | 2077 |
| 134 | `src/components/VendorsAndAPView.tsx` | مكون واجهة (VendorsAndAPView.tsx) ضمن نواة النظام والملفات الجذرية (رمز المورد — اسم المورد والشركة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (VendorsAndAPView.tsx) in Core Application Root exporting VendorsAndAPView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 8 out / 1 in | 798 |
| 135 | `src/components/VouchersView.tsx` | مكون واجهة (VouchersView.tsx) ضمن نواة النظام والملفات الجذرية (جلب الفواتير من السحابة عند فتح النافذة — بدون مركز تكلفة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (VouchersView.tsx) in Core Application Root exporting VouchersView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 8 out / 1 in | 644 |
| 136 | `src/components/ZatcaVatReturnGenerator.tsx` | مكون واجهة (ZatcaVatReturnGenerator.tsx) ضمن نواة النظام والملفات الجذرية (إقرار ضريبة القيمة المضافة — للسنة المالية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ZatcaVatReturnGenerator.tsx) in Core Application Root exporting ZatcaVatReturnGenerator. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 0 in | 204 |
| 137 | `src/components/accounting/BalanceReconciliationForm.tsx` | مكون واجهة (BalanceReconciliationForm.tsx) ضمن وحدة المحاسبة والمطابقات المالية (خمر - عمران — نموذج مصادقة ومطابقة رصيد رسمي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (BalanceReconciliationForm.tsx) in Accounting & Balance Reconciliation Module exporting BalanceReconciliationForm. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 576 |
| 138 | `src/components/auth/SignupForm.tsx` | مكون واجهة (SignupForm.tsx) ضمن وحدة التسجيل والمصادقة (تجارة عامة واستيراد — يرجى كتابة اسم المنشأة أو الشركة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SignupForm.tsx) in Authentication & Registration Module exporting SignupForm. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 277 |
| 139 | `src/components/common/BalanceAttestationModal.tsx` | مكون واجهة (BalanceAttestationModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (يعتبر هذا الرصيد صحيحاً ومعتمداً ما لم يتم المراجعة والاعتراض — خلال عشرة (10) أيام من تاريخ هذا المستند. بعد هذه المدة، لا ي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (BalanceAttestationModal.tsx) in Shared UI, Printing & Document Utilities exporting AttestationStatementRow, AttestationCustomerInfo, LEGAL_ATTESTATION_NOTICE. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 527 |
| 140 | `src/components/common/CameraInvoiceScannerModal.tsx` | مكون واجهة (CameraInvoiceScannerModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (تعذر قراءة ملف الصورة. — قراءة فاتورة المشتريات بالكاميرا (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (CameraInvoiceScannerModal.tsx) in Shared UI, Printing & Document Utilities exporting ScannedInvoiceItem, ScannedInvoiceDraft, ScannerVendorOption. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 2 in | 604 |
| 141 | `src/components/common/ClientCorrespondenceModal.tsx` | مكون واجهة (ClientCorrespondenceModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (نموذج 1 — إشعار رصيد افتتاحي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ClientCorrespondenceModal.tsx) in Shared UI, Printing & Document Utilities exporting CorrespondenceCustomerInfo, CorrespondenceTemplate, DEFAULT_CORRESPONDENCE_TEMPLATES. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 2 in | 420 |
| 142 | `src/components/common/ModuleErrorBoundary.tsx` | مكون واجهة (ModuleErrorBoundary.tsx) ضمن المكونات المشتركة والطباعة والمستندات (خطأ غير متوقع في الوحدة — تعذر عرض). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ModuleErrorBoundary.tsx) in Shared UI, Printing & Document Utilities exporting ModuleErrorBoundary. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 4 in | 99 |
| 143 | `src/components/common/PrintPortal.tsx` | بوابة الطباعة المعزولة عبر React Portal لتنسيق وطباعة الفواتير والتقارير بدقة على الجوال وسطح المكتب. | Isolated React Portal print wrapper ensuring clean A4/thermal printing across desktop and mobile browsers. | Component | 0 out / 5 in | 234 |
| 144 | `src/components/common/SystemClockWidget.tsx` | مكون واجهة (SystemClockWidget.tsx) ضمن المكونات المشتركة والطباعة والمستندات (التاريخ الميلادي — الهجري). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemClockWidget.tsx) in Shared UI, Printing & Document Utilities exporting SystemClockWidget. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 0 in | 140 |
| 145 | `src/components/documents/SapInvoiceTemplate.tsx` | مكون واجهة (SapInvoiceTemplate.tsx) ضمن قوالب المستندات والفواتير الرسمية (استرجاع اسم الشركة الحقيقي من — تحت المفتاح). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SapInvoiceTemplate.tsx) in Official Invoice & Document Templates exporting SapInvoiceTemplateProps, SapInvoiceTemplate. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 1 in | 226 |
| 146 | `src/components/exchange/ExchangeJournal.tsx` | مكون واجهة (ExchangeJournal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (رقم العملية — التاريخ). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ExchangeJournal.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeJournal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 344 |
| 147 | `src/components/exchange/ExchangeNewAccountModal.tsx` | مكون واجهة (ExchangeNewAccountModal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (المركز الرئيسي — فتح حساب صرافة وأمانات جديد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ExchangeNewAccountModal.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeNewAccountModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 195 |
| 148 | `src/components/exchange/ExchangeNotificationModal.tsx` | مكون واجهة (ExchangeNotificationModal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (شركة مجموعة بن زياد التجارية المتحدة  عميلنا العزيز — من حساب الصرافة الخاص بكم.  الرصيد الحالي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ExchangeNotificationModal.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeNotificationModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 189 |
| 149 | `src/components/exchange/ExchangeQuickOps.tsx` | مكون واجهة (ExchangeQuickOps.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (الخزينة الرئيسية — الكمية المطلوبة (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ExchangeQuickOps.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeQuickOps. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 968 |
| 150 | `src/components/exchange/ExchangeStatement.tsx` | مكون واجهة (ExchangeStatement.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (اختر حساب العميل المطلوب إصدار كشف الحساب له — طباعة كشف الحساب الرسمي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ExchangeStatement.tsx) in Exchange, Remittances & Client Deposits Module exporting ExchangeStatement. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 413 |
| 151 | `src/components/inventory/MultiUnitInventoryReportModal.tsx` | مكون واجهة (MultiUnitInventoryReportModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (شركة الزرقاء النبيلة — كود الصنف). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MultiUnitInventoryReportModal.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting MultiUnitInventoryReportModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 350 |
| 152 | `src/components/inventory/UnitHierarchyModal.tsx` | مكون واجهة (UnitHierarchyModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (نصف كيلو — كرتون -). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UnitHierarchyModal.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting UnitHierarchyModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 566 |
| 153 | `src/components/inventory/UnitsManagerModal.tsx` | مكون واجهة (UnitsManagerModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (وحدة صغرى — ربع كيلو). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UnitsManagerModal.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting ManagedUnitDefinition, UnitsManagerModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 302 |
| 154 | `src/components/inventory/WarehousesTab.tsx` | مكون واجهة (WarehousesTab.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (يرجى إدخال اسم المخزن واختيار الفرع المرتبط. — المخزن). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (WarehousesTab.tsx) in Inventory, Multi-Unit Hierarchy & Warehouses Module exporting WarehousesTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 2 in | 341 |
| 155 | `src/components/marketing/AnalyticsTracker.tsx` | مكون واجهة (AnalyticsTracker.tsx) ضمن مكونات البوابة التسويقية والتحليلات. يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (AnalyticsTracker.tsx) in Marketing Portal & Analytics Components exporting trackEvent, AnalyticsTracker. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 3 in | 106 |
| 156 | `src/components/marketing/MarketingLayout.tsx` | مكون واجهة (MarketingLayout.tsx) ضمن مكونات البوابة التسويقية والتحليلات (الرئيسية — عن المنظومة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MarketingLayout.tsx) in Marketing Portal & Analytics Components exporting MarketingLayout. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 147 |
| 157 | `src/components/modules/QuickActionsAddonBar.tsx` | مكون واجهة (QuickActionsAddonBar.tsx) ضمن الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي (المستودع الرئيسي — يرجى إدخال مبلغ صحيح أكبر من صفر.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (QuickActionsAddonBar.tsx) in Add-on Quick Actions & Backup Modules exporting QuickActionsAddonBar. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 1 in | 1003 |
| 158 | `src/components/modules/SystemBackupPanel.tsx` | مكون واجهة (SystemBackupPanel.tsx) ضمن الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي (جدول المنشآت ( — جدول الاشتراكات (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SystemBackupPanel.tsx) in Add-on Quick Actions & Backup Modules exporting SystemBackupPanelProps, SystemBackupPanel. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 1477 |
| 159 | `src/components/partners/FinancialPositionTab.tsx` | مكون واجهة (FinancialPositionTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (البيانات المالية التاريخية (يمكنك تعديلها لاحقاً) — حالات تخصيص الأعمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (FinancialPositionTab.tsx) in Partners, Equity & Profit Distribution Module exporting FinancialPositionTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 5 out / 1 in | 314 |
| 160 | `src/components/partners/PartnerContributionModal.tsx` | مكون واجهة (PartnerContributionModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (صندوق المركز الرئيسي — يرجى اختيار الشريك). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnerContributionModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerContributionModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 253 |
| 161 | `src/components/partners/PartnerDetailsModal.tsx` | مكون واجهة (PartnerDetailsModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (شريك رئيسي ومؤسس — شريك متضامن / عادي). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnerDetailsModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerDetailsModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 442 |
| 162 | `src/components/partners/PartnerFormModal.tsx` | مكون واجهة (PartnerFormModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (الحالات الأساسية — صنعاء - الجمهورية اليمنية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnerFormModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerFormModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 268 |
| 163 | `src/components/partners/PartnerStatementTab.tsx` | مكون واجهة (PartnerStatementTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (مساهمة في رأس المال — مساهمة عينية)). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnerStatementTab.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerStatementTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 363 |
| 164 | `src/components/partners/PartnerWithdrawalModal.tsx` | مكون واجهة (PartnerWithdrawalModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (يرجى تحديد الشريك — يرجى إدخال مبلغ سحب صحيح أكبر من الصفر). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnerWithdrawalModal.tsx) in Partners, Equity & Profit Distribution Module exporting PartnerWithdrawalModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 229 |
| 165 | `src/components/partners/PartnersDirectoryTab.tsx` | مكون واجهة (PartnersDirectoryTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (لمنع النص من التكسر عمودياً — شريك مدير). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnersDirectoryTab.tsx) in Partners, Equity & Profit Distribution Module exporting PartnersDirectoryTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 326 |
| 166 | `src/components/partners/PartnersManagementView.tsx` | مكون واجهة (PartnersManagementView.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (تمت إضافة الشريك الجديد ( — بنجاح بنسبة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnersManagementView.tsx) in Partners, Equity & Profit Distribution Module exporting PartnersManagementView. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 14 out / 2 in | 335 |
| 167 | `src/components/partners/PartnershipDocuments.tsx` | مكون واجهة (PartnershipDocuments.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (مجموعة بن زياد التجارية المحدودة — البيانات المحدثة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnershipDocuments.tsx) in Partners, Equity & Profit Distribution Module exporting PartnershipDocuments. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 383 |
| 168 | `src/components/partners/PartnershipHistoryTab.tsx` | مكون واجهة (PartnershipHistoryTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (السجل التاريخي وتطور رأس المال ( — توثيق كامل لمراحل تأسيس الشركة، ضخ رؤوس الأموال، ودخول الشركا). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PartnershipHistoryTab.tsx) in Partners, Equity & Profit Distribution Module exporting PartnershipHistoryTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 1 in | 151 |
| 169 | `src/components/partners/ProfitDistributionTab.tsx` | مكون واجهة (ProfitDistributionTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (توزيع الأرباح السنوية المعتمدة بقرار مجلس الإدارة والجمعية ال — عمومية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ProfitDistributionTab.tsx) in Partners, Equity & Profit Distribution Module exporting ProfitDistributionTab. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 5 out / 1 in | 482 |
| 170 | `src/components/pharmacy/PharmacyAuthGate.tsx` | مكون واجهة (PharmacyAuthGate.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (مدير المنشأة — اسم المستخدم أو كلمة المرور غير صحيحة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacyAuthGate.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyUserAccount, getPharmacyUsersStorageKey, getPharmacySessionStorageKey. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 332 |
| 171 | `src/components/pharmacy/PharmacyBackupPanel.tsx` | مكون واجهة (PharmacyBackupPanel.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (إعدادات التشفير والأمان — إعدادات السحابات). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacyBackupPanel.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyBackupPanelProps, PharmacyBackupPanel. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 1463 |
| 172 | `src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx` | مكون واجهة (PharmacyExpensesRevenuesTab.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (إيراد / تحصيل — مصروف / سداد). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacyExpensesRevenuesTab.tsx) in Pharmacy & Medical Inventory Module exporting ExpenseRevenueMeta, loadExpenseMetaMap, saveExpenseMetaEntry. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 472 |
| 173 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | مكون واجهة (PharmacyGeneralModulesRenderer.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (ضمان عزل المنشأة في التخزين المحلي وجلب قيود اليومية السحابية — الخاصة بالمنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacyGeneralModulesRenderer.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyGeneralModuleTab, GENERAL_MODULE_TABS, PharmacyGeneralModulesRenderer. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 34 out / 1 in | 876 |
| 174 | `src/components/pharmacy/PharmacyImportModal.tsx` | مكون واجهة (PharmacyImportModal.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (الأصناف والمنتجات (المخزون) — العملاء). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacyImportModal.tsx) in Pharmacy & Medical Inventory Module exporting ImportEntityTarget, PharmacyImportModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 275 |
| 175 | `src/components/pharmacy/PharmacyQuickActionsBar.tsx` | مكون واجهة (PharmacyQuickActionsBar.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (الصندوق الرئيسي (الكاش) — خزينة الكاشير (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacyQuickActionsBar.tsx) in Pharmacy & Medical Inventory Module exporting QuickExpensePayload, PharmacyQuickActionsBar. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 488 |
| 176 | `src/components/pharmacy/PharmacySettings.tsx` | مكون واجهة (PharmacySettings.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (خطأ في الحفظ — إعدادات المنشأة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacySettings.tsx) in Pharmacy & Medical Inventory Module exporting PharmacySettings. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 0 in | 148 |
| 177 | `src/components/pharmacy/PharmacySystemView.tsx` | مكون واجهة (PharmacySystemView.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (وحدات النظام العام المرتبطة بالباقات ( — أصناف رئيسية). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacySystemView.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyMedicine, PharmacySaleItem, PharmacySale. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 27 out / 3 in | 10187 |
| 178 | `src/components/pharmacy/PharmacyUnitsModal.tsx` | مكون واجهة (PharmacyUnitsModal.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (كيس 50 كيلو — كيس 1 كيلو). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (PharmacyUnitsModal.tsx) in Pharmacy & Medical Inventory Module exporting PharmacyUnitDefinition, LOGICAL_UNIT_ORDER, getUnitSmallestMultiplier. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 1 in | 358 |
| 179 | `src/components/procurement/ProcurementCyclePanel.tsx` | مكون واجهة (ProcurementCyclePanel.tsx) ضمن وحدة دورة المشتريات والتوريد (المستودع الرئيسي — يرجى اختيار المخزن وإضافة صنف واحد على الأقل بكمية صحيحة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ProcurementCyclePanel.tsx) in Procurement & Purchasing Cycle Module exporting ProcurementSection, ProcurementCyclePanel. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 2 in | 1175 |
| 180 | `src/components/security/BiometricApprovalModal.tsx` | مكون واجهة (BiometricApprovalModal.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (المسؤول المالي — فشلت المصادقة البيومترية.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (BiometricApprovalModal.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting BiometricApprovalModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 1 in | 288 |
| 181 | `src/components/security/BiometricWebAuthnConfigCard.tsx` | مكون واجهة (BiometricWebAuthnConfigCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — فشل التحقق). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (BiometricWebAuthnConfigCard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting BiometricWebAuthnConfigCard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 375 |
| 182 | `src/components/security/GeoAccessMapCard.tsx` | مكون واجهة (GeoAccessMapCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — جاري فحص الإحداثيات الجغرافية عبر السحابة السيادية...). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (GeoAccessMapCard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting GeoAccessMapCard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 2 in | 593 |
| 183 | `src/components/security/GranularSessionManager.tsx` | مكون واجهة (GranularSessionManager.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — دقيقة.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (GranularSessionManager.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting GranularSessionManager. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 250 |
| 184 | `src/components/security/MonthlySecurityReportsCard.tsx` | مكون واجهة (MonthlySecurityReportsCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام — سبتمبر 2026). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (MonthlySecurityReportsCard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting MonthlySecurityReportsCard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 743 |
| 185 | `src/components/security/SecurityAnalyticsDashboard.tsx` | مكون واجهة (SecurityAnalyticsDashboard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (محاولات الدخول الفاشلة (24 ساعة) — هجوم قاموس تم صده). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (SecurityAnalyticsDashboard.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting SecurityAnalyticsDashboard. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 359 |
| 186 | `src/components/security/UnencryptedDatabaseListener.tsx` | مكون واجهة (UnencryptedDatabaseListener.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام — بنجاح وإلغاء الإنذار الأمني.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UnencryptedDatabaseListener.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting UnencryptedDatabaseListener. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 2 out / 0 in | 217 |
| 187 | `src/components/security/UnencryptedDatabasesAlertBanner.tsx` | مكون واجهة (UnencryptedDatabasesAlertBanner.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — مستمع الرقابة اللحظي (). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (UnencryptedDatabasesAlertBanner.tsx) in Cybersecurity, Biometric WebAuthn & Audit Module exporting UnencryptedDatabasesAlertBanner. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 1 in | 168 |
| 188 | `src/components/store/IsolatedStorefront.tsx` | مكون واجهة (IsolatedStorefront.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مواد البناء — الإسمنت والحديد وأدوات الإنشاء المعتمدة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (IsolatedStorefront.tsx) in Isolated Storefront & Order Management Module exporting IsolatedStorefront. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 6 out / 1 in | 1386 |
| 189 | `src/components/store/StoreAIStudioModal.tsx` | مكون واجهة (StoreAIStudioModal.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (يرجى رفع صورة للمنتج أولاً قبل التحسين. — يرجى رفع ملف صورة مباشرة من الهاتف أو الاستوديو لتحسينها.). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (StoreAIStudioModal.tsx) in Isolated Storefront & Order Management Module exporting StoreAIStudioModal. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 1 out / 2 in | 572 |
| 190 | `src/components/store/StoreOrdersManager.tsx` | مكون واجهة (StoreOrdersManager.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مجموعة بن زياد التجارية المحدودة — دمج أصناف). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (StoreOrdersManager.tsx) in Isolated Storefront & Order Management Module exporting StoreOrdersManager. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 4 out / 1 in | 811 |
| 191 | `src/components/store/StoreOwnerBackoffice.tsx` | مكون واجهة (StoreOwnerBackoffice.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مواد البناء — تعذر جلب أصناف المتجر). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (StoreOwnerBackoffice.tsx) in Isolated Storefront & Order Management Module exporting StoreOwnerBackoffice. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 3 out / 1 in | 679 |
| 192 | `src/components/ui/DraggableFabBar.tsx` | مكون واجهة (DraggableFabBar.tsx) ضمن عناصر واجهة المستخدم التفاعلية (اسحب للتحريك أو انقر للطي/التوسيع — طي القائمة). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (DraggableFabBar.tsx) in Interactive UI Controls exporting DraggableFabBar. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 0 in | 173 |
| 193 | `src/components/ui/ZoomControls.tsx` | مكون واجهة (ZoomControls.tsx) ضمن عناصر واجهة المستخدم التفاعلية (تطبيق التكبير على الـ — تصغير الخط). يدير العرض التفاعلي والعمليات المرتبطة بهذا الجزء وفق بيانات المنشأة النشطة. | UI component (ZoomControls.tsx) in Interactive UI Controls exporting ZoomControls. Renders interactive views and handles user workflows scoped to the active tenant. | Component | 0 out / 0 in | 71 |

### Page (21 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/pages/AboutPage.tsx` | صفحة عرض مستقلة (AboutPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (AboutPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 0 in | 1 |
| 2 | `src/pages/BlogPage.tsx` | صفحة عرض مستقلة (BlogPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (BlogPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 0 in | 1 |
| 3 | `src/pages/BlogPostPage.tsx` | صفحة عرض مستقلة (BlogPostPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (BlogPostPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 0 in | 1 |
| 4 | `src/pages/ContactPage.tsx` | صفحة عرض مستقلة (ContactPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (ContactPage.tsx) in Application Pages & Access Portals. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 0 in | 1 |
| 5 | `src/pages/FilesVaultPage.tsx` | صفحة عرض مستقلة (FilesVaultPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (جدول بيانات — نسخة احتياطية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (FilesVaultPage.tsx) in Application Pages & Access Portals exporting FilesVaultPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 1 in | 2049 |
| 6 | `src/pages/InvoicePreviewPage.tsx` | صفحة عرض مستقلة (InvoicePreviewPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (ميدو تك للحلول البرمجية — صنعاء - اليمن). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (InvoicePreviewPage.tsx) in Application Pages & Access Portals exporting InvoicePreviewPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 0 in | 34 |
| 7 | `src/pages/SaaSAdminPortal.tsx` | صفحة عرض مستقلة (SaaSAdminPortal.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (النطاق الرسمي الثابت لمنظومة — السحابية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (SaaSAdminPortal.tsx) in Application Pages & Access Portals exporting BASE_URL, getTenantLoginUrl, getTenantErpUrl. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 2 out / 1 in | 362 |
| 8 | `src/pages/SaaSMarketingPortal.tsx` | صفحة عرض مستقلة (SaaSMarketingPortal.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (مرحباً، أرغب في طلب عرض سعر مخصص لباقات منظومة — السحابية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (SaaSMarketingPortal.tsx) in Application Pages & Access Portals exporting SaaSMarketingPortal. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 2 out / 1 in | 800 |
| 9 | `src/pages/SecureGatewayView.tsx` | صفحة عرض مستقلة (SecureGatewayView.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (الرمز غير صالح أو منتهي الصلاحية — إذا كان المسار /). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (SecureGatewayView.tsx) in Application Pages & Access Portals exporting SecureGatewayView. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 3 out / 1 in | 317 |
| 10 | `src/pages/SignupPage.tsx` | صفحة عرض مستقلة (SignupPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (يرجى إدخال اسم المنشأة. — يرجى إدخال اسم المدير المسؤول.). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (SignupPage.tsx) in Application Pages & Access Portals exporting SignupPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 4 out / 1 in | 559 |
| 11 | `src/pages/SuperAdminSubscriptions.tsx` | صفحة عرض مستقلة (SuperAdminSubscriptions.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (الواجهات والأنواع المشتركة ( — الثوابت وإعدادات الباقات (). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (SuperAdminSubscriptions.tsx) in Application Pages & Access Portals exporting PlanType, SubscriptionStatus, SubscriptionItem. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 11 out / 2 in | 8203 |
| 12 | `src/pages/TeamManagementView.tsx` | صفحة عرض مستقلة (TeamManagementView.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (حالة النافذة المنبثقة — حقول الموظف الجديد). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (TeamManagementView.tsx) in Application Pages & Access Portals exporting TeamManagementView. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 2 out / 2 in | 204 |
| 13 | `src/pages/TenantLoginPage.tsx` | صفحة عرض مستقلة (TenantLoginPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (يرجى إدخال البريد الإلكتروني — مسح الجلسة القديمة وتحديد المنشأة المستهدفة (إن وجدت)). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (TenantLoginPage.tsx) in Application Pages & Access Portals exporting TenantUser, handleLogin, handleForgotPassword. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 3 out / 1 in | 647 |
| 14 | `src/pages/marketing/AboutPage.tsx` | صفحة عرض مستقلة (AboutPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (الابتكار التقني — نتبنى أحدث معايير الحوسبة السحابية والذكاء المالي لتقديم حلول). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (AboutPage.tsx) in Marketing Website Pages exporting AboutPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 2 in | 216 |
| 15 | `src/pages/marketing/BlogPage.tsx` | صفحة عرض مستقلة (BlogPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (قراءة في — الرئيسية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (BlogPage.tsx) in Marketing Website Pages exporting BlogPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 2 out / 2 in | 370 |
| 16 | `src/pages/marketing/BlogPostDetail.tsx` | صفحة عرض مستقلة (BlogPostDetail.tsx) ضمن صفحات الموقع التسويقي التعريفي (تمت استعادة نسخة المقال ( — المؤرخة في). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (BlogPostDetail.tsx) in Marketing Website Pages exporting BlogPostDetail. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 3 out / 2 in | 405 |
| 17 | `src/pages/marketing/ContactPage.tsx` | صفحة عرض مستقلة (ContactPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (مرحباً، — الاستفسار). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (ContactPage.tsx) in Marketing Website Pages exporting ContactPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 2 out / 2 in | 392 |
| 18 | `src/pages/marketing/HomePage.tsx` | صفحة عرض مستقلة (HomePage.tsx) ضمن صفحات الموقع التسويقي التعريفي (المحاسبة والمالية (مستوى بنكي) — دليل حسابات شجري متكامل، قيود يومية آلية، وتقارير مالية فورية). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (HomePage.tsx) in Marketing Website Pages exporting HomePage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 2 out / 0 in | 270 |
| 19 | `src/pages/marketing/LegalPages.tsx` | صفحة عرض مستقلة (LegalPages.tsx) ضمن صفحات الموقع التسويقي التعريفي. توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (LegalPages.tsx) in Marketing Website Pages exporting PrivacyPage, TermsPage, DisclaimerPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 3 out / 1 in | 28 |
| 20 | `src/pages/marketing/PricingPage.tsx` | صفحة عرض مستقلة (PricingPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (نقاط البيع والمبيعات والمرتجعات — المخزون السلعي وحركة الأصناف). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (PricingPage.tsx) in Marketing Website Pages exporting PricingPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 2 out / 1 in | 319 |
| 21 | `src/pages/marketing/SystemPage.tsx` | صفحة عرض مستقلة (SystemPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (المحاسبة والمالية (مستوى بنكي) — شجرة حسابات قياسية متعددة المستويات، قيود يومية آلية، مراكز ت). توفر تجربة مستخدم متكاملة للتسجيل أو الإدارة أو بوابات النظام الخارجية. | Standalone page (SystemPage.tsx) in Marketing Website Pages exporting SystemPage. Provides a dedicated route view for portals, onboarding, marketing, or administration. | Page | 1 out / 0 in | 239 |

### Service (64 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/services/adminPortalSecurityService.ts` | خدمة منطق أعمال وربط سحابي (adminPortalSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بدر عايض محمد — الحفاظ على). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (adminPortalSecurityService.ts) in Business Logic & Cloud Integration Services exporting AuthorizedDevice, AdminAccessAuditLog, AdminPortalSecurityState. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 4 in | 983 |
| 2 | `src/services/branchAccountingService.ts` | خدمة منطق أعمال وربط سحابي (branchAccountingService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إرجاع الفرع الافتراضي للمستخدم النشط حالياً (من — أو الإعدادات)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (branchAccountingService.ts) in Business Logic & Cloud Integration Services exporting TenantUserBranchRecord, BranchFinancialRow, BranchFinancialReportSummary. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 4 out / 12 in | 552 |
| 3 | `src/services/cashFlowEngine.ts` | خدمة منطق أعمال وربط سحابي (cashFlowEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الخزائن، البنوك، الشيكات تحت التحصيل) — الصندوق والخزائن). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (cashFlowEngine.ts) in Business Logic & Cloud Integration Services exporting CashMovementLine, CashFlowCategorySummary, WorkingCapitalChange. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 1 in | 655 |
| 4 | `src/services/centralAuditLogService.ts` | خدمة منطق أعمال وربط سحابي (centralAuditLogService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (أ. بدر عايض محمد (المدير العام) — إنشاء جديد). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (centralAuditLogService.ts) in Business Logic & Cloud Integration Services exporting AuditEntityType, AuditActionKind, AuditSeverity. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 4 in | 547 |
| 5 | `src/services/cloudSecurityService.ts` | خدمة منطق أعمال وربط سحابي (cloudSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سبتمبر 2026 — نطاق شبكة المقر الرئيسي والألياف البصرية - صنعاء). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (cloudSecurityService.ts) in Business Logic & Cloud Integration Services exporting IpRule, FirewallConfig, EnterpriseDatabaseEncryptionStatus. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 14 in | 2606 |
| 6 | `src/services/connectionManager.ts` | خدمة منطق أعمال وربط سحابي (connectionManager.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (connectionManager.ts) in Business Logic & Cloud Integration Services exporting connectionManager. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 0 in | 39 |
| 7 | `src/services/cryptoAES256.ts` | خدمة منطق أعمال وربط سحابي (cryptoAES256.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (cryptoAES256.ts) in Business Logic & Cloud Integration Services exporting CryptoAES256Service. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 1 in | 180 |
| 8 | `src/services/cryptoBackup.ts` | خدمة منطق أعمال وربط سحابي (cryptoBackup.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (فشل التحقق من بصمة البيانات ( — الملف قد يكون معدلاً أو تالفاً.). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (cryptoBackup.ts) in Business Logic & Cloud Integration Services exporting EncryptedPackage, calculateSHA256, encryptBackupData. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 4 in | 159 |
| 9 | `src/services/customerService.ts` | خدمة منطق أعمال وربط سحابي (customerService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إنشاء عميل جديد — لا نرسل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (customerService.ts) in Business Logic & Cloud Integration Services exporting createCustomer, fetchCustomers, updateCustomer. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 0 in | 128 |
| 10 | `src/services/emailService.ts` | خدمة منطق أعمال وربط سحابي (emailService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (المنشأة الجديدة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (emailService.ts) in Business Logic & Cloud Integration Services exporting SendOtpOptions, EmailDispatchResult, EmailService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 0 in | 124 |
| 11 | `src/services/erpStorage.ts` | طبقة التخزين والتنسيق المالي (formatMoney، formatNumberOnly، الإعدادات الافتراضية، وإدارة الحالة المحلية المعزولة). | Core ERP storage and monetary formatting service providing currency formatters and isolated tenant persistence. | Service | 5 out / 75 in | 1214 |
| 12 | `src/services/excelTemplateService.ts` | خدمة منطق أعمال وربط سحابي (excelTemplateService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (كود الصنف ( — اسم الصنف بالعربي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (excelTemplateService.ts) in Business Logic & Cloud Integration Services exporting downloadInventoryTemplate, parseInventoryImportFile, downloadCustomerTemplate. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 2 in | 253 |
| 13 | `src/services/externalCloudDbService.ts` | خدمة منطق أعمال وربط سحابي (externalCloudDbService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سحابة هواوي ( — سحابة علي بابا (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (externalCloudDbService.ts) in Business Logic & Cloud Integration Services exporting CloudDbProvider, ExternalDbConnection, ExternalDbTestResult. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 2 in | 510 |
| 14 | `src/services/filesVaultService.ts` | خدمة منطق أعمال وربط سحابي (filesVaultService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إدارة الروابط المعزولة والتحقق من — الدفتر الشخصي يتطلب تعيين رمز). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (filesVaultService.ts) in Business Logic & Cloud Integration Services exporting VAULT_BUCKET_NAME, PERSONAL_VAULT_SLUG, isPersonalVaultSlug. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 2 in | 837 |
| 15 | `src/services/firebase.ts` | خدمة منطق أعمال وربط سحابي (firebase.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (firebase.ts) in Business Logic & Cloud Integration Services exporting app, db, auth. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 3 in | 8 |
| 16 | `src/services/fiscalClosingService.ts` | خدمة منطق أعمال وربط سحابي (fiscalClosingService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة إغلاق السنة المالية وتوليد قيود الإقفال المزدوجة في — تتبع نمط). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (fiscalClosingService.ts) in Business Logic & Cloud Integration Services exporting ClosingEntryType, ClosingJournalLine, FiscalYearClosingRow. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 2 in | 649 |
| 17 | `src/services/fiscalLockService.ts` | خدمة منطق أعمال وربط سحابي (fiscalLockService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة قفل السنوات المالية السابقة وفرض وضع القراءة فقط ( — تعتمد على حقل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (fiscalLockService.ts) in Business Logic & Cloud Integration Services exporting ClosedPeriodSummary, LockValidationResult, fetchClosedFiscalPeriods. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 242 |
| 18 | `src/services/fuePointsService.ts` | خدمة منطق أعمال وربط سحابي (fuePointsService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (رصيد النقاط غير كافٍ — خصم نقاط العمليات (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (fuePointsService.ts) in Business Logic & Cloud Integration Services exporting FUE_POINTS_COST, PLAN_FUE_QUOTA, INSUFFICIENT_POINTS_MESSAGE. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 9 in | 222 |
| 19 | `src/services/idbBackupStorage.ts` | خدمة منطق أعمال وربط سحابي (idbBackupStorage.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (idbBackupStorage.ts) in Business Logic & Cloud Integration Services exporting IDBBackupPayload, saveBackupToIDB, getBackupFromIDB. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 2 in | 121 |
| 20 | `src/services/inventoryService.ts` | خدمة منطق أعمال وربط سحابي (inventoryService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (صنف جديد — جلب الدفعات المتبقية على مجموعات متوازية (4 طلبات لكل مجموعة)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (inventoryService.ts) in Business Logic & Cloud Integration Services exporting createItem, fetchInventory, updateItem. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 273 |
| 21 | `src/services/invoiceService.ts` | خدمة منطق أعمال وربط سحابي (invoiceService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الوظيفة — طبقة خدمات الفواتير (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (invoiceService.ts) in Business Logic & Cloud Integration Services exporting InvoiceInput, InvoiceItemInput, InvoiceWithItems. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 1 in | 217 |
| 22 | `src/services/journalService.ts` | خدمة منطق أعمال وربط سحابي (journalService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (قيد يومية عام — حذف قيد وبنوده (مع حماية القيود المرحلة)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (journalService.ts) in Business Logic & Cloud Integration Services exporting JournalEntryInput, JournalLineInput, createJournalEntry. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 4 in | 237 |
| 23 | `src/services/liveDeploymentSyncService.ts` | خدمة منطق أعمال وربط سحابي (liveDeploymentSyncService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الآن (منذ لحظات) — منذ دقيقة واحدة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (liveDeploymentSyncService.ts) in Business Logic & Cloud Integration Services exporting LiveDeploymentStatus, liveDeploymentSyncService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 2 in | 166 |
| 24 | `src/services/localStorageRepository.ts` | خدمة منطق أعمال وربط سحابي (localStorageRepository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (localStorageRepository.ts) in Business Logic & Cloud Integration Services exporting LocalStorageRepository. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 0 in | 12 |
| 25 | `src/services/localSyncEngine.ts` | خدمة منطق أعمال وربط سحابي (localSyncEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (فاتورة مبيعات نقدية - فرع صنعاء (مركز الأدوية) — الفرع الرئيسي - صنعاء). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (localSyncEngine.ts) in Business Logic & Cloud Integration Services exporting LocalSyncEngine. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 4 out / 7 in | 864 |
| 26 | `src/services/masterTasksService.ts` | خدمة منطق أعمال وربط سحابي (masterTasksService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إصلاح عزل الجلسات الصارم وتطهير الكاشات — تطبيق حظر تداخل الجلسات بين المنشآت وضمان فتح لوحة الإدارة ال). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (masterTasksService.ts) in Business Logic & Cloud Integration Services exporting MasterTask, MasterProject, TenantConversation. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 3 in | 454 |
| 27 | `src/services/mohasibMigrationService.ts` | خدمة منطق أعمال وربط سحابي (mohasibMigrationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (العملاء / المدينون) — العميل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (mohasibMigrationService.ts) in Business Logic & Cloud Integration Services exporting MohasibAccount, MohasibCustomer, MohasibVendor. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 1 in | 1066 |
| 28 | `src/services/multiCloudDatabaseService.ts` | خدمة منطق أعمال وربط سحابي (multiCloudDatabaseService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (كيوكيو — علي بابا كلاود (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (multiCloudDatabaseService.ts) in Business Logic & Cloud Integration Services exporting CloudDatabaseStatus, CloudSyncLog, MultiCloudDatabaseService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 0 in | 270 |
| 29 | `src/services/multiDestinationBackupService.ts` | خدمة منطق أعمال وربط سحابي (multiDestinationBackupService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (رمز الوصول ( — الخاص بـ). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (multiDestinationBackupService.ts) in Business Logic & Cloud Integration Services exporting LocalVaultSnapshot, LocalBackupSnapshot, MultiDestinationBackupService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 1 in | 534 |
| 30 | `src/services/notificationService.ts` | خدمة منطق أعمال وربط سحابي (notificationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (متصفح الويب الآمن — منشأة جديدة سجلت في). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (notificationService.ts) in Business Logic & Cloud Integration Services exporting MASTER_ADMIN_PRIMARY_EMAIL, MASTER_ADMIN_BACKUP_EMAIL, MASTER_ADMIN_WHATSAPP. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 2 in | 188 |
| 31 | `src/services/notificationSoundService.ts` | خدمة منطق أعمال وربط سحابي (notificationSoundService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سندات الصرف والمدفوعات المالية — تشغيل نغمة الخزينة عند إصدار أو اعتماد سند صرف نقدي أو بنكي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (notificationSoundService.ts) in Business Logic & Cloud Integration Services exporting SoundType, WhatsAppNotificationPayload, FinancialMovementEventType. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 41 in | 464 |
| 32 | `src/services/offlineDb.ts` | خدمة منطق أعمال وربط سحابي (offlineDb.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (offlineDb.ts) in Business Logic & Cloud Integration Services exporting initOfflineDb, enqueueMutation, getMutationQueue. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 2 in | 80 |
| 33 | `src/services/offlineFirstSupabaseSync.ts` | خدمة منطق أعمال وربط سحابي (offlineFirstSupabaseSync.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (تعذر مزامنة بعض السجلات — تعذر مزامنة السجل). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (offlineFirstSupabaseSync.ts) in Business Logic & Cloud Integration Services exporting OfflineSyncStatus, offlineFirstSync. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 4 in | 306 |
| 34 | `src/services/openingBalanceService.ts` | خدمة منطق أعمال وربط سحابي (openingBalanceService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة ترحيل الأرصدة الافتتاحية للسنة المالية الجديدة (العملاء، — الموردون، الصناديق، البنوك، المخزون، والحسابات الدائمة)). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (openingBalanceService.ts) in Business Logic & Cloud Integration Services exporting OpeningEntityType, FiscalOpeningBalanceRow, RollForwardInput. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 1 in | 578 |
| 35 | `src/services/pdfExporter.ts` | خدمة منطق أعمال وربط سحابي (pdfExporter.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سند قيد محاسبي عام ( — سند قبض مالي رسمي (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (pdfExporter.ts) in Business Logic & Cloud Integration Services exporting exportElementToPdf, getTodayFormattedDate, exportInvoiceToPdf. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 5 out / 8 in | 991 |
| 36 | `src/services/pharmacyAccountingBridge.ts` | خدمة منطق أعمال وربط سحابي (pharmacyAccountingBridge.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (محفظة جوالي الإلكترونية ( — محفظة جيب الإلكترونية (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (pharmacyAccountingBridge.ts) in Business Logic & Cloud Integration Services exporting PharmacyAccountingSyncResult, LinkedJournalEntrySummary, syncPharmacySaleToAccounting. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 1 in | 477 |
| 37 | `src/services/pharmacyOfflineSync.ts` | خدمة منطق أعمال وربط سحابي (pharmacyOfflineSync.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (pharmacyOfflineSync.ts) in Business Logic & Cloud Integration Services exporting PharmacySyncTable, PharmacyQueuedMutation, PharmacyOfflineSnapshot. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 394 |
| 38 | `src/services/postgresRepository.ts` | خدمة منطق أعمال وربط سحابي (postgresRepository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (postgresRepository.ts) in Business Logic & Cloud Integration Services exporting PostgresRepository. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 1 in | 92 |
| 39 | `src/services/procurementService.ts` | خدمة منطق أعمال وربط سحابي (procurementService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إدارة المخازن ( — المستودع الرئيسي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (procurementService.ts) in Business Logic & Cloud Integration Services exporting WarehouseRecord, PurchaseRequestItem, PurchaseRequestStatus. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 5 out / 4 in | 1080 |
| 40 | `src/services/recaptcha.ts` | خدمة منطق أعمال وربط سحابي (recaptcha.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بنجاح (مستوى الأمان). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (recaptcha.ts) in Business Logic & Cloud Integration Services exporting RECAPTCHA_SITE_KEY, initFirebaseAppCheck, loadRecaptchaScript. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 134 |
| 41 | `src/services/registrationRequestsService.ts` | خدمة منطق أعمال وربط سحابي (registrationRequestsService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (شركة إبراهيم كراع للتجارة والاستيراد — صنعاء - شارع حدة التجاري). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (registrationRequestsService.ts) in Business Logic & Cloud Integration Services exporting RegistrationRequest, ActiveSessionItem, CloudRegistrationInput. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 6 in | 842 |
| 42 | `src/services/repository.ts` | خدمة منطق أعمال وربط سحابي (repository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (repository.ts) in Business Logic & Cloud Integration Services exporting ERPRepository. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 3 in | 6 |
| 43 | `src/services/scheduledBackupEngine.ts` | خدمة منطق أعمال وربط سحابي (scheduledBackupEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (نسخة آلية مشفرة ومحفوظة عبر قنوات النسخ الاحتياطي المتعددة بن — مرفوع لسحابة هواوي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (scheduledBackupEngine.ts) in Business Logic & Cloud Integration Services exporting ScheduledBackupEngine. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 7 out / 1 in | 507 |
| 44 | `src/services/securityAuditService.ts` | خدمة منطق أعمال وربط سحابي (securityAuditService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (صنعاء، اليمن — كمبيوتر مكتبي (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (securityAuditService.ts) in Business Logic & Cloud Integration Services exporting ActiveSession, AuditActionType, AuditRiskLevel. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 8 in | 626 |
| 45 | `src/services/shareService.ts` | خدمة منطق أعمال وربط سحابي (shareService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للحلول البرمجية — المركز الرئيسي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (shareService.ts) in Business Logic & Cloud Integration Services exporting TenantDetailsOverride, ShareDocumentPayload, normalizePhoneNumber. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 5 out / 5 in | 483 |
| 46 | `src/services/sharedLinksService.ts` | خدمة منطق أعمال وربط سحابي (sharedLinksService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (دالة متزامنة لتوليد رابط مشاركة مؤقت بصيغة آمنة فوراً وتسجيله — في السحابة بالخلفية). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (sharedLinksService.ts) in Business Logic & Cloud Integration Services exporting SharedDocumentType, SharedLinkRecord, createTemporaryShareLink. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 4 out / 2 in | 175 |
| 47 | `src/services/soundService.ts` | خدمة منطق أعمال وربط سحابي (soundService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (soundService.ts) in Business Logic & Cloud Integration Services. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 7 |
| 48 | `src/services/sovereignRejuvenationService.ts` | خدمة منطق أعمال وربط سحابي (sovereignRejuvenationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة الإنعاش والتطهير السيادي السحابي الشاملة لـ — تقوم هذه الخدمة بأقوى وسائل إنعاش النظام). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (sovereignRejuvenationService.ts) in Business Logic & Cloud Integration Services exporting RejuvenationPhase, RejuvenationResult, sovereignRejuvenationService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 1 in | 304 |
| 49 | `src/services/sqlDumpService.ts` | خدمة منطق أعمال وربط سحابي (sqlDumpService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الهروب الآمن من النصوص والقيم بصيغة — القياسية). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (sqlDumpService.ts) in Business Logic & Cloud Integration Services exporting SqlExportSummary, SqlImportSummary, escapeSqlValue. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 4 in | 1478 |
| 50 | `src/services/statementService.ts` | خدمة منطق أعمال وربط سحابي (statementService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للحلول البرمجية والمحاسبية — المركز الرئيسي - صنعاء). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (statementService.ts) in Business Logic & Cloud Integration Services exporting StatementTransaction, StatementCompanyInfo, generateCustomerStatementPdf. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 1 in | 316 |
| 51 | `src/services/storefrontService.ts` | خدمة منطق أعمال وربط سحابي (storefrontService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (مجموعة بن زياد التجارية المحدودة — مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية (أسمدة،). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (storefrontService.ts) in Business Logic & Cloud Integration Services exporting DEFAULT_STORE_COMPANY_NAME, DEFAULT_STORE_ACTIVITY, DEFAULT_STORE_ADDRESS. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 4 in | 1285 |
| 52 | `src/services/supabaseARService.ts` | خدمة منطق أعمال وربط سحابي (supabaseARService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة مزامنة وحدة العملاء والذمم مع — العملاء (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (supabaseARService.ts) in Business Logic & Cloud Integration Services exporting fetchCustomers, upsertCustomer, bulkUpsertCustomers. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 0 in | 349 |
| 53 | `src/services/syncEngine.ts` | خدمة منطق أعمال وربط سحابي (syncEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (syncEngine.ts) in Business Logic & Cloud Integration Services exporting syncEngine. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 0 in | 69 |
| 54 | `src/services/systemPromptsHistoryService.ts` | خدمة منطق أعمال وربط سحابي (systemPromptsHistoryService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (تأسيس المعمارية والهيكل المالي الشجري — تأسيس نظام محاسبي وإداري متكامل (). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (systemPromptsHistoryService.ts) in Business Logic & Cloud Integration Services exporting SystemPromptRecord, SystemPromptsHistoryService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 1 in | 200 |
| 55 | `src/services/tenantIsolationService.ts` | خدمة العزل الصارم للمنشآت (Multi-Tenant Isolation) وإدارة المعرف النشط activeSlug وبيانات الشركة المعزولة. | Strict multi-tenant isolation service resolving the active tenant slug, isolated storage keys, and company metadata. | Service | 3 out / 59 in | 519 |
| 56 | `src/services/tenantSecurityService.ts` | خدمة منطق أعمال وربط سحابي (tenantSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للأنظمة والحلول الذكية — مستخدم النظام). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (tenantSecurityService.ts) in Business Logic & Cloud Integration Services exporting TenantAccessAuditLog, TenantAttemptsState, TenantSecurityService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 2 in | 390 |
| 57 | `src/services/tenantTestHelper.ts` | خدمة منطق أعمال وربط سحابي (tenantTestHelper.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (شركة سبأ الذهبية للتجارة العامة والاستيراد — تجارة عامة واستيراد وتصدير). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (tenantTestHelper.ts) in Business Logic & Cloud Integration Services exporting TestTenantSeedData, SEED_TEST_TENANTS, generate10TestTenantsHelper. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 0 in | 187 |
| 58 | `src/services/themeManager.ts` | خدمة منطق أعمال وربط سحابي (themeManager.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بنية ملف الثيم غير متوافقة مع معايير — ثيم مستورد مخصص). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (themeManager.ts) in Business Logic & Cloud Integration Services exporting ThemeManager. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 4 in | 499 |
| 59 | `src/services/vendorService.ts` | خدمة منطق أعمال وربط سحابي (vendorService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (مورد جديد — نُعيد الخطأ بصيغة مقروءة لكي نعرضه في التنبيه). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (vendorService.ts) in Business Logic & Cloud Integration Services exporting createVendor, fetchVendors, deleteVendor. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 79 |
| 60 | `src/services/voucherService.ts` | خدمة منطق أعمال وربط سحابي (voucherService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (غير محدد — سند مالي). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (voucherService.ts) in Business Logic & Cloud Integration Services exporting createVoucher, fetchVouchers, voucherService. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 2 out / 2 in | 45 |
| 61 | `src/services/storage/CloudProviderAdapters.ts` | خدمة منطق أعمال وربط سحابي (CloudProviderAdapters.ts) ضمن محولات التخزين السحابي متعدد المزودين (قاعدة مشتركة لكل مزودي السحابة ( — ملاحظة مهمة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (CloudProviderAdapters.ts) in Multi-Cloud Tenant Storage Adapters exporting AlibabaCloudAdapter, HuaweiCloudAdapter, QiniuCloudAdapter. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 104 |
| 62 | `src/services/storage/FirebaseAdapter.ts` | خدمة منطق أعمال وربط سحابي (FirebaseAdapter.ts) ضمن محولات التخزين السحابي متعدد المزودين. تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (FirebaseAdapter.ts) in Multi-Cloud Tenant Storage Adapters exporting FirebaseAdapter. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 1 out / 1 in | 90 |
| 63 | `src/services/storage/TenantStorageAdapter.ts` | خدمة منطق أعمال وربط سحابي (TenantStorageAdapter.ts) ضمن محولات التخزين السحابي متعدد المزودين (واجهة موحدة لتخزين المنشآت — كل مزود خدمة يجب أن ينفذ هذه الواجهة). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (TenantStorageAdapter.ts) in Multi-Cloud Tenant Storage Adapters exporting TenantData, TenantStorageAdapter. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 0 out / 3 in | 30 |
| 64 | `src/services/storage/TenantStorageManager.ts` | خدمة منطق أعمال وربط سحابي (TenantStorageManager.ts) ضمن محولات التخزين السحابي متعدد المزودين (مدير التخزين متعدد المزودين — الاستراتيجية). تتولى المعالجة والاتصال بقاعدة البيانات أو التخزين الآمن وحسابات النظام. | Business logic and integration service (TenantStorageManager.ts) in Multi-Cloud Tenant Storage Adapters exporting TenantStorageManager, tenantStorageManager. Handles data persistence, cloud synchronization, security checks, or domain calculations. | Service | 3 out / 0 in | 72 |

### Util (10 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/components/pharmacy/pharmacyUtils.ts` | مكتبة أدوات مساعدة (pharmacyUtils.ts) ضمن وحدة الصيدليات والمستودعات الدوائية (ر.ي (صنعاء) — ر.ي (عدن)). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (pharmacyUtils.ts) in Pharmacy & Medical Inventory Module exporting ShareableSaleItem, ShareableSale, ShareableCustomer. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 1 out / 4 in | 967 |
| 2 | `src/utils/authUtils.ts` | مكتبة أدوات مساعدة (authUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (authUtils.ts) in Formatting, Encryption & Print Utilities exporting UserSessionData, checkAdminPrivileges, checkTenantSession. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 0 out / 1 in | 91 |
| 3 | `src/utils/calendarUtils.ts` | مكتبة أدوات مساعدة (calendarUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (ربيع الأول — ربيع الآخر). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (calendarUtils.ts) in Formatting, Encryption & Print Utilities exporting HIJRI_MONTH_NAMES_AR, GREGORIAN_MONTH_NAMES_AR, ARABIC_WEEKDAYS. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 1 out / 7 in | 372 |
| 4 | `src/utils/encryption.ts` | مكتبة أدوات مساعدة (encryption.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (encryption.ts) in Formatting, Encryption & Print Utilities exporting getAdminEncryptionKey, getTenantEncryptionKey, getSessionEncryptionKey. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 0 out / 8 in | 216 |
| 5 | `src/utils/formatters.ts` | مكتبة أدوات مساعدة (formatters.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (formatters.ts) in Formatting, Encryption & Print Utilities exporting formatNumber, formatCurrency, formatDate. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 2 out / 8 in | 44 |
| 6 | `src/utils/printHelper.ts` | أداة مساعدة للطباعة الشاملة (universalPrint) وتجهيز العناصر للطباعة المباشرة وحفظ PDF. | Universal print helper utility handling clean DOM printing and PDF output formatting. | Util | 0 out / 39 in | 108 |
| 7 | `src/utils/roleWeights.ts` | مكتبة أدوات مساعدة (roleWeights.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (مدير النظام ( — مدير الفرع / القسم (). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (roleWeights.ts) in Formatting, Encryption & Print Utilities exporting RoleWeight, ROLE_WEIGHTS, ROLE_NAMES_AR. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 0 out / 0 in | 37 |
| 8 | `src/utils/secureToken.ts` | مكتبة أدوات مساعدة (secureToken.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (أدوات توليد والتحقق من الرموز الأمنية العشوائية ( — إضافة عمود الرمز الأمني المشفر (). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (secureToken.ts) in Formatting, Encryption & Print Utilities exporting generateSecureToken, isValidSecureToken, TENANT_ACCESS_TOKEN_SQL. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 0 out / 4 in | 91 |
| 9 | `src/utils/unitHierarchyUtils.ts` | مكتبة أدوات مساعدة (unitHierarchyUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (القوالب التجارية الشائعة والجاهزة في السوق اليمني — الأكثر شيوعاً للمواد الغذائية والمنظفات والبسكويت والمعلبات). توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (unitHierarchyUtils.ts) in Formatting, Encryption & Print Utilities exporting YemeniUnitTemplate, YEMENI_UNIT_TEMPLATES, recalculateLevels. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 1 out / 3 in | 396 |
| 10 | `src/utils/zatca.ts` | مكتبة أدوات مساعدة (zatca.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. توفر دوالاً قابلة لإعادة الاستخدام للتنسيق أو التشفير أو التحقق أو الحسابات. | Utility module (zatca.ts) in Formatting, Encryption & Print Utilities exporting generateZatcaQr. Provides reusable pure helpers for formatting, cryptography, validation, or calculations. | Util | 0 out / 3 in | 38 |

### Config (12 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/main.tsx` | نقطة الإقلاع الأولى للتطبيق التي تربط شجرة React بعنصر DOM وتلفها بمزودات السياق العامة. | Application entry point mounting the React component tree with global providers. | Config | 17 out / 0 in | 194 |
| 2 | `src/config/appConfig.ts` | ملف إعدادات وتكوين (appConfig.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات. يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (appConfig.ts) in System Configuration, Plans & Role Weights exporting VERCEL_PROJECT_NAME, OFFICIAL_APP_DOMAIN, VERCEL_APP_DOMAIN. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 6 in | 71 |
| 3 | `src/config/env.ts` | ملف إعدادات وتكوين (env.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات. يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (env.ts) in System Configuration, Plans & Role Weights exporting IS_ADMIN_ENV. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 5 in | 10 |
| 4 | `src/config/plans.ts` | ملف إعدادات وتكوين (plans.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات (لوحة التحكم التنفيذية — الرئيسية ونظرة عامة). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (plans.ts) in System Configuration, Plans & Role Weights exporting PlanType, PlanConfig, TenantModuleOverrides. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 10 in | 516 |
| 5 | `src/config/roleWeights.ts` | ملف إعدادات وتكوين (roleWeights.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات (مدير النظام — صلاحيات كاملة على كل الوحدات والإعدادات). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (roleWeights.ts) in System Configuration, Plans & Role Weights exporting RoleKey, RoleConfig, ROLE_WEIGHTS. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 2 in | 103 |
| 6 | `src/data/blogData.ts` | ملف إعدادات وتكوين (blogData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (قصص نجاح — شريك البناء والذكاء المالي). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (blogData.ts) in Seed Data, Pre-generated Tenants & Content exporting BlogArticle, BlogData, blogData. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 3 in | 276 |
| 7 | `src/data/initialERPData.ts` | ملف إعدادات وتكوين (initialERPData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (الفرع الرئيسي - صنعاء — شارع حدة - البرج التجاري). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (initialERPData.ts) in Seed Data, Pre-generated Tenants & Content exporting INITIAL_BRANCHES, ALL_SYSTEM_PERMISSIONS, INITIAL_ROLES. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 1 out / 4 in | 3400 |
| 8 | `src/data/initialPartnersData.ts` | ملف إعدادات وتكوين (initialPartnersData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (عوض يحيى ناشر الهباء — صنعاء - الجمهورية اليمنية). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (initialPartnersData.ts) in Seed Data, Pre-generated Tenants & Content exporting INITIAL_PARTNERS, INITIAL_PARTNER_CONTRIBUTIONS, INITIAL_PROFIT_DISTRIBUTIONS. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 1 out / 1 in | 77 |
| 9 | `src/data/partnersSeed.ts` | ملف إعدادات وتكوين (partnersSeed.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (بدر عايض محمد زياد — صنعاء - اليمن). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (partnersSeed.ts) in Seed Data, Pre-generated Tenants & Content exporting INITIAL_PARTNERS_SEED. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 1 out / 1 in | 203 |
| 10 | `src/data/preGeneratedTenants.ts` | ملف إعدادات وتكوين (preGeneratedTenants.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (الوظيفة — سجل المنشآت النظيف (). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (preGeneratedTenants.ts) in Seed Data, Pre-generated Tenants & Content exporting TenantRoleCredentials, PreGeneratedTenant, RegisterTenantInput. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 9 in | 304 |
| 11 | `src/data/showcaseGalleryData.ts` | ملف إعدادات وتكوين (showcaseGalleryData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (جميع الصور (90) — المبيعات والفوترة (6)). يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (showcaseGalleryData.ts) in Seed Data, Pre-generated Tenants & Content exporting ShowcaseItem, showcaseCategories, showcaseItemsData. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 2 in | 1239 |
| 12 | `src/data/statdata.json` | ملف إعدادات وتكوين (statdata.json) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات. يحدد الثوابت أو خطط الاشتراك أو مصفوفة الصلاحيات أو البيانات التأسيسية للنظام. | Configuration/seed module (statdata.json) in Seed Data, Pre-generated Tenants & Content. Defines system constants, subscription tiers, permission weights, or initial ERP datasets. | Config | 0 out / 1 in | 50 |

### Context (4 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/context/LanguageContext.tsx` | مزود سياق React (LanguageContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق. | React Context provider (LanguageContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting LanguageProvider, useLanguage. Distributes reactive global state and configuration across the component tree. | Context | 0 out / 8 in | 18 |
| 2 | `src/context/PlanContext.tsx` | مزود سياق React (PlanContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات) (بيانات الاشتراك — دوال المزامنة). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق. | React Context provider (PlanContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting SubscriptionStatus, PlanContextType, PlanProvider. Distributes reactive global state and configuration across the component tree. | Context | 4 out / 8 in | 453 |
| 3 | `src/context/TenantSettingsContext.tsx` | مزود سياق React (TenantSettingsContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات) (تعذر جلب إعدادات المنشأة من السحابة — الحفظ المباشر أولاً في جدول). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق. | React Context provider (TenantSettingsContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting TenantCloudSettings, TenantSettingsProvider, useTenantSettings. Distributes reactive global state and configuration across the component tree. | Context | 4 out / 0 in | 296 |
| 4 | `src/context/ThemeContext.tsx` | مزود سياق React (ThemeContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات). يشارك الحالة العامة والإعدادات اللحظية عبر شجرة مكونات التطبيق. | React Context provider (ThemeContext.tsx) in React Context Providers (Plan, Language, Theme, Settings) exporting ThemeProvider, useTheme. Distributes reactive global state and configuration across the component tree. | Context | 0 out / 0 in | 46 |

### Hook (1 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/hooks/usePWAInstall.ts` | خطاف React مخصص (usePWAInstall.ts) لتغليف المنطق التفاعلي والحالة القابلة لإعادة الاستخدام. يسهل ربط المكونات بقدرات المتصفح والتطبيق مثل التثبيت PWA. | Custom React hook (usePWAInstall.ts) encapsulating reusable stateful browser/app logic. Simplifies integrating features such as PWA installation prompts into UI components. | Hook | 0 out / 1 in | 62 |

### Type (4 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/vite-env.d.ts` | ملف تعريفات TypeScript (vite-env.d.ts) ضمن نواة النظام والملفات الجذرية. يوثق هياكل البيانات والواجهات البرمجية لضمان اتساق النظام وتكامل الوحدات. | TypeScript type definitions file (vite-env.d.ts) in Core Application Root. Defines strongly-typed interfaces and contracts shared across ERP modules. | Type | 0 out / 0 in | 13 |
| 2 | `src/types/costAccounting.ts` | ملف تعريفات TypeScript (costAccounting.ts) ضمن تعريفات الأنواع البرمجية (TypeScript Interfaces). يوثق هياكل البيانات والواجهات البرمجية لضمان اتساق النظام وتكامل الوحدات. | TypeScript type definitions file (costAccounting.ts) in TypeScript Domain Type Definitions. Defines strongly-typed interfaces and contracts shared across ERP modules. | Type | 0 out / 1 in | 103 |
| 3 | `src/types/erp.ts` | المرجع الأساسي لتعريفات TypeScript الخاصة بالنظام المحاسبي (الحسابات، القيود، الفواتير، الأصول، الفروع، الصناديق). | Core TypeScript definitions for all ERP entities including accounts, journal entries, invoices, assets, branches, and vaults. | Type | 0 out / 121 in | 1459 |
| 4 | `src/types/theme.ts` | ملف تعريفات TypeScript (theme.ts) ضمن تعريفات الأنواع البرمجية (TypeScript Interfaces). يوثق هياكل البيانات والواجهات البرمجية لضمان اتساق النظام وتكامل الوحدات. | TypeScript type definitions file (theme.ts) in TypeScript Domain Type Definitions. Defines strongly-typed interfaces and contracts shared across ERP modules. | Type | 0 out / 3 in | 1504 |

### Lib (4 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/db/db.ts` | ملف تهيئة وقاعدة بيانات (db.ts) ضمن إعدادات ومخطط قاعدة البيانات (Drizzle ORM / Postgres). يوفر عميل الاتصال السحابي أو مخطط الجداول ومجمع اتصالات PostgreSQL. | Core library/database module (db.ts) in Database Connection & Schema (Drizzle ORM / Postgres). Provides client SDK initialization, Drizzle schema definitions, or database pooling. | Lib | 1 out / 0 in | 28 |
| 2 | `src/db/drizzle.config.ts` | ملف تهيئة وقاعدة بيانات (drizzle.config.ts) ضمن إعدادات ومخطط قاعدة البيانات (Drizzle ORM / Postgres). يوفر عميل الاتصال السحابي أو مخطط الجداول ومجمع اتصالات PostgreSQL. | Core library/database module (drizzle.config.ts) in Database Connection & Schema (Drizzle ORM / Postgres). Provides client SDK initialization, Drizzle schema definitions, or database pooling. | Lib | 0 out / 0 in | 38 |
| 3 | `src/db/schema.ts` | ملف تهيئة وقاعدة بيانات (schema.ts) ضمن إعدادات ومخطط قاعدة البيانات (Drizzle ORM / Postgres). يوفر عميل الاتصال السحابي أو مخطط الجداول ومجمع اتصالات PostgreSQL. | Core library/database module (schema.ts) in Database Connection & Schema (Drizzle ORM / Postgres). Provides client SDK initialization, Drizzle schema definitions, or database pooling. | Lib | 0 out / 1 in | 72 |
| 4 | `src/lib/supabaseClient.ts` | تهيئة عميل Supabase المعتمد للاتصال بقاعدة البيانات السحابية والمصادقة وتنفيذ الاستعلامات المعزولة. | Initializes and exports the singleton Supabase client for database queries, RPC calls, and cloud storage. | Lib | 0 out / 55 in | 24 |

### Doc (11 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/docs/ANALYTICS_GUIDE.md` | وثيقة توثيقية بصيغة Markdown (ANALYTICS_GUIDE.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (MeDo ERP - Analytics & Monitoring Documentation). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (ANALYTICS_GUIDE.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 36 |
| 2 | `src/docs/COOKIES_POLICY.md` | وثيقة توثيقية بصيغة Markdown (COOKIES_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (سياسة ملفات تعريف الارتباط (Cookies Policy)). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (COOKIES_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 351 |
| 3 | `src/docs/DISCLAIMER.md` | وثيقة توثيقية بصيغة Markdown (DISCLAIMER.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (إخلاء المسؤولية - منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (DISCLAIMER.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 330 |
| 4 | `src/docs/DPA_POLICY.md` | وثيقة توثيقية بصيغة Markdown (DPA_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (اتفاقية معالجة البيانات (Data Processing Agreement - DPA)). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (DPA_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 30 |
| 5 | `src/docs/PRIVACY_POLICY.md` | وثيقة توثيقية بصيغة Markdown (PRIVACY_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (سياسة الخصوصية - منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (PRIVACY_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 366 |
| 6 | `src/docs/REFUND_POLICY.md` | وثيقة توثيقية بصيغة Markdown (REFUND_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (سياسة الاسترداد - منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (REFUND_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 318 |
| 7 | `src/docs/SLA_POLICY.md` | وثيقة توثيقية بصيغة Markdown (SLA_POLICY.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (اتفاقية مستوى الخدمة (Service Level Agreement - SLA)). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (SLA_POLICY.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 339 |
| 8 | `src/docs/SUBSCRIPTION_CONTRACT.md` | وثيقة توثيقية بصيغة Markdown (SUBSCRIPTION_CONTRACT.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (نموذج عقد اشتراك في منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (SUBSCRIPTION_CONTRACT.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 502 |
| 9 | `src/docs/SYSTEM_AUDIT_REPORT.md` | وثيقة توثيقية بصيغة Markdown (SYSTEM_AUDIT_REPORT.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (📊 تقرير المراجعة الشامل والتدقيق الفني النهائي لنظام MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (SYSTEM_AUDIT_REPORT.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 131 |
| 10 | `src/docs/TERMS_OF_SERVICE.md` | وثيقة توثيقية بصيغة Markdown (TERMS_OF_SERVICE.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (شروط استخدام منصة MeDo ERP). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (TERMS_OF_SERVICE.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 612 |
| 11 | `src/docs/USER_MANUAL.md` | وثيقة توثيقية بصيغة Markdown (USER_MANUAL.md) ضمن الوثائق القانونية وأدلة الاستخدام بصيغة Markdown (دليل المستخدم النهائي). تحتوي على النصوص القانونية أو اتفاقيات الاستخدام أو أدلة النظام. | Markdown documentation file (USER_MANUAL.md) in Legal Policies & User Manuals (Markdown). Contains legal policies, service agreements, audit reports, or user manual content. | Doc | 0 out / 0 in | 601 |

### Asset (5 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/assets/images/binziyad_hero_showroom_1795971419619.jpg` | ملف صورة ثابت (binziyad_hero_showroom_1795971419619.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية. | Static image asset (binziyad_hero_showroom_1795971419619.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories. | Asset | 0 out / 1 in | 0 |
| 2 | `src/assets/images/cat_agricultural_supplies_1795971420951.jpg` | ملف صورة ثابت (cat_agricultural_supplies_1795971420951.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية. | Static image asset (cat_agricultural_supplies_1795971420951.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories. | Asset | 0 out / 1 in | 0 |
| 3 | `src/assets/images/cat_building_materials_1795971420104.jpg` | ملف صورة ثابت (cat_building_materials_1795971420104.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية. | Static image asset (cat_building_materials_1795971420104.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories. | Asset | 0 out / 1 in | 0 |
| 4 | `src/assets/images/cat_electrical_supplies_1795971420197.jpg` | ملف صورة ثابت (cat_electrical_supplies_1795971420197.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية. | Static image asset (cat_electrical_supplies_1795971420197.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories. | Asset | 0 out / 1 in | 0 |
| 5 | `src/assets/images/cat_plumbing_fittings_1795971420781.jpg` | ملف صورة ثابت (cat_plumbing_fittings_1795971420781.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. يُستخدم كصورة عرض للمتجر الإلكتروني والتصنيفات التجارية. | Static image asset (cat_plumbing_fittings_1795971420781.jpg) in Static Visual Assets & Showroom Images. Used as visual media for the storefront hero banner and product categories. | Asset | 0 out / 1 in | 0 |

### Style (2 files)

| # | File | AR Description | EN Description | Category | Imports | Lines |
|---|------|----------------|----------------|----------|---------|-------|
| 1 | `src/index.css` | ملف التنسيقات العام وقواعد Tailwind CSS وتنسيقات الطباعة واتجاه RTL للنظام. | Global stylesheet containing Tailwind CSS directives, print rules, and RTL layout styles. | Style | 0 out / 0 in | 651 |
| 2 | `src/styles/theme.css` | ملف أنماط CSS (theme.css) لتحديد المتغيرات البصرية وخصائص المظهر الداكن والفاتح. ينسق الألوان والخطوط والانتقالات على مستوى التطبيق. | CSS stylesheet (theme.css) defining visual tokens, color variables, and typography rules. Controls consistent styling and theme rendering across the application. | Style | 0 out / 0 in | 128 |

## 🔗 الملفات المحورية | Hub Files (Most Imported)

| Rank | File | Imported By Count | Category | Lines | Role |
|------|------|-------------------|----------|-------|------|
| 1 | `src/types/erp.ts` | **121** | Type | 1459 | المرجع الأساسي لتعريفات TypeScript الخاصة بالنظام المحاسبي (الحسابات، القيود، الفواتير، الأصول، الفروع، الصناديق). |
| 2 | `src/services/erpStorage.ts` | **75** | Service | 1214 | طبقة التخزين والتنسيق المالي (formatMoney، formatNumberOnly، الإعدادات الافتراضية، وإدارة الحالة المحلية المعزولة). |
| 3 | `src/services/tenantIsolationService.ts` | **59** | Service | 519 | خدمة العزل الصارم للمنشآت (Multi-Tenant Isolation) وإدارة المعرف النشط activeSlug وبيانات الشركة المعزولة. |
| 4 | `src/lib/supabaseClient.ts` | **55** | Lib | 24 | تهيئة عميل Supabase المعتمد للاتصال بقاعدة البيانات السحابية والمصادقة وتنفيذ الاستعلامات المعزولة. |
| 5 | `src/services/notificationSoundService.ts` | **41** | Service | 464 | خدمة منطق أعمال وربط سحابي (notificationSoundService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سندات الصرف والمدفوعات المالية — تشغيل نغمة الخزينة عند إصدار أو اعتماد سند صرف نقدي أو بنكي). |
| 6 | `src/utils/printHelper.ts` | **39** | Util | 108 | أداة مساعدة للطباعة الشاملة (universalPrint) وتجهيز العناصر للطباعة المباشرة وحفظ PDF. |
| 7 | `src/components/Sidebar.tsx` | **17** | Component | 623 | القائمة الجانبية التفاعلية للنظام التي تعرض الأقسام والوحدات المحاسبية وتتحقق من صلاحيات الباقة وتعرض اسم المنشأة الفعلي. |
| 8 | `src/services/cloudSecurityService.ts` | **14** | Service | 2606 | خدمة منطق أعمال وربط سحابي (cloudSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سبتمبر 2026 — نطاق شبكة المقر الرئيسي والألياف البصرية - صنعاء). |
| 9 | `src/services/branchAccountingService.ts` | **12** | Service | 552 | خدمة منطق أعمال وربط سحابي (branchAccountingService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إرجاع الفرع الافتراضي للمستخدم النشط حالياً (من — أو الإعدادات)). |
| 10 | `src/config/plans.ts` | **10** | Config | 516 | ملف إعدادات وتكوين (plans.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات (لوحة التحكم التنفيذية — الرئيسية ونظرة عامة). |
| 11 | `src/data/preGeneratedTenants.ts` | **9** | Config | 304 | ملف إعدادات وتكوين (preGeneratedTenants.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (الوظيفة — سجل المنشآت النظيف (). |
| 12 | `src/services/fuePointsService.ts` | **9** | Service | 222 | خدمة منطق أعمال وربط سحابي (fuePointsService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (رصيد النقاط غير كافٍ — خصم نقاط العمليات (). |
| 13 | `src/services/pdfExporter.ts` | **8** | Service | 991 | خدمة منطق أعمال وربط سحابي (pdfExporter.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سند قيد محاسبي عام ( — سند قبض مالي رسمي (). |
| 14 | `src/services/securityAuditService.ts` | **8** | Service | 626 | خدمة منطق أعمال وربط سحابي (securityAuditService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (صنعاء، اليمن — كمبيوتر مكتبي (). |
| 15 | `src/context/PlanContext.tsx` | **8** | Context | 453 | مزود سياق React (PlanContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات) (بيانات الاشتراك — دوال المزامنة). |
| 16 | `src/utils/encryption.ts` | **8** | Util | 216 | مكتبة أدوات مساعدة (encryption.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. |
| 17 | `src/utils/formatters.ts` | **8** | Util | 44 | مكتبة أدوات مساعدة (formatters.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. |
| 18 | `src/context/LanguageContext.tsx` | **8** | Context | 18 | مزود سياق React (LanguageContext.tsx) ضمن سياقات الحالة العامة (الباقات، اللغة، الثيم، الإعدادات). |
| 19 | `src/services/localSyncEngine.ts` | **7** | Service | 864 | خدمة منطق أعمال وربط سحابي (localSyncEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (فاتورة مبيعات نقدية - فرع صنعاء (مركز الأدوية) — الفرع الرئيسي - صنعاء). |
| 20 | `src/utils/calendarUtils.ts` | **7** | Util | 372 | مكتبة أدوات مساعدة (calendarUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (ربيع الأول — ربيع الآخر). |
| 21 | `src/components/ColumnCustomizer.tsx` | **7** | Component | 241 | مكون واجهة (ColumnCustomizer.tsx) ضمن نواة النظام والملفات الجذرية (تخصيص الأعمدة الظاهرة في الجدول — تخصيص الأعمدة). |
| 22 | `src/services/registrationRequestsService.ts` | **6** | Service | 842 | خدمة منطق أعمال وربط سحابي (registrationRequestsService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (شركة إبراهيم كراع للتجارة والاستيراد — صنعاء - شارع حدة التجاري). |
| 23 | `src/config/appConfig.ts` | **6** | Config | 71 | ملف إعدادات وتكوين (appConfig.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات. |
| 24 | `src/components/SystemFooter.tsx` | **5** | Component | 489 | مكون واجهة (SystemFooter.tsx) ضمن نواة النظام والملفات الجذرية (معلومات الإصدار والنشر الرسمي المعتمد ( — حالة النشر). |
| 25 | `src/services/shareService.ts` | **5** | Service | 483 | خدمة منطق أعمال وربط سحابي (shareService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للحلول البرمجية — المركز الرئيسي). |
| 26 | `src/components/common/PrintPortal.tsx` | **5** | Component | 234 | بوابة الطباعة المعزولة عبر React Portal لتنسيق وطباعة الفواتير والتقارير بدقة على الجوال وسطح المكتب. |
| 27 | `src/components/SmartCustomerSearch.tsx` | **5** | Component | 196 | مكون واجهة (SmartCustomerSearch.tsx) ضمن نواة النظام والملفات الجذرية (ابحث عن العميل بالاسم، الهاتف، أو الكود... — ميزة دفتر الاتصالات غير مدعومة في هذا المتصفح. يمكنك البحث با). |
| 28 | `src/components/Combobox.tsx` | **5** | Component | 165 | مكون واجهة (Combobox.tsx) ضمن نواة النظام والملفات الجذرية (اختر من القائمة... — زر القائمة المنسدلة). |
| 29 | `src/components/BzmtLogo.tsx` | **5** | Component | 89 | مكون واجهة (BzmtLogo.tsx) ضمن نواة النظام والملفات الجذرية. |
| 30 | `src/config/env.ts` | **5** | Config | 10 | ملف إعدادات وتكوين (env.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات. |
| 31 | `src/data/initialERPData.ts` | **4** | Config | 3400 | ملف إعدادات وتكوين (initialERPData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (الفرع الرئيسي - صنعاء — شارع حدة - البرج التجاري). |
| 32 | `src/services/sqlDumpService.ts` | **4** | Service | 1478 | خدمة منطق أعمال وربط سحابي (sqlDumpService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الهروب الآمن من النصوص والقيم بصيغة — القياسية). |
| 33 | `src/services/storefrontService.ts` | **4** | Service | 1285 | خدمة منطق أعمال وربط سحابي (storefrontService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (مجموعة بن زياد التجارية المحدودة — مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية (أسمدة،). |
| 34 | `src/services/procurementService.ts` | **4** | Service | 1080 | خدمة منطق أعمال وربط سحابي (procurementService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إدارة المخازن ( — المستودع الرئيسي). |
| 35 | `src/services/adminPortalSecurityService.ts` | **4** | Service | 983 | خدمة منطق أعمال وربط سحابي (adminPortalSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بدر عايض محمد — الحفاظ على). |
| 36 | `src/components/pharmacy/pharmacyUtils.ts` | **4** | Util | 967 | مكتبة أدوات مساعدة (pharmacyUtils.ts) ضمن وحدة الصيدليات والمستودعات الدوائية (ر.ي (صنعاء) — ر.ي (عدن)). |
| 37 | `src/components/LegalPoliciesModal.tsx` | **4** | Component | 934 | مكون واجهة (LegalPoliciesModal.tsx) ضمن نواة النظام والملفات الجذرية (الوثائق والسياسات القانونية ( — معايير). |
| 38 | `src/services/centralAuditLogService.ts` | **4** | Service | 547 | خدمة منطق أعمال وربط سحابي (centralAuditLogService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (أ. بدر عايض محمد (المدير العام) — إنشاء جديد). |
| 39 | `src/services/themeManager.ts` | **4** | Service | 499 | خدمة منطق أعمال وربط سحابي (themeManager.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بنية ملف الثيم غير متوافقة مع معايير — ثيم مستورد مخصص). |
| 40 | `src/services/offlineFirstSupabaseSync.ts` | **4** | Service | 306 | خدمة منطق أعمال وربط سحابي (offlineFirstSupabaseSync.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (تعذر مزامنة بعض السجلات — تعذر مزامنة السجل). |
| 41 | `src/services/journalService.ts` | **4** | Service | 237 | خدمة منطق أعمال وربط سحابي (journalService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (قيد يومية عام — حذف قيد وبنوده (مع حماية القيود المرحلة)). |
| 42 | `src/services/cryptoBackup.ts` | **4** | Service | 159 | خدمة منطق أعمال وربط سحابي (cryptoBackup.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (فشل التحقق من بصمة البيانات ( — الملف قد يكون معدلاً أو تالفاً.). |
| 43 | `src/components/ExportPdfButton.tsx` | **4** | Component | 117 | مكون واجهة (ExportPdfButton.tsx) ضمن نواة النظام والملفات الجذرية (تقرير مالي وتوثيق مؤسسي — تصدير الجدول الحالي لملف). |
| 44 | `src/components/common/ModuleErrorBoundary.tsx` | **4** | Component | 99 | مكون واجهة (ModuleErrorBoundary.tsx) ضمن المكونات المشتركة والطباعة والمستندات (خطأ غير متوقع في الوحدة — تعذر عرض). |
| 45 | `src/utils/secureToken.ts` | **4** | Util | 91 | مكتبة أدوات مساعدة (secureToken.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (أدوات توليد والتحقق من الرموز الأمنية العشوائية ( — إضافة عمود الرمز الأمني المشفر (). |
| 46 | `src/components/pharmacy/PharmacySystemView.tsx` | **3** | Component | 10187 | مكون واجهة (PharmacySystemView.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (وحدات النظام العام المرتبطة بالباقات ( — أصناف رئيسية). |
| 47 | `src/components/FixedAssetsModule.tsx` | **3** | Component | 1522 | مكون واجهة (FixedAssetsModule.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة — المركز الرئيسي -). |
| 48 | `src/types/theme.ts` | **3** | Type | 1504 | ملف تعريفات TypeScript (theme.ts) ضمن تعريفات الأنواع البرمجية (TypeScript Interfaces). |
| 49 | `src/components/TermsOfServiceDocument.tsx` | **3** | Component | 928 | مكون واجهة (TermsOfServiceDocument.tsx) ضمن نواة النظام والملفات الجذرية (شروط استخدام منصة — آخر تحديث). |
| 50 | `src/components/QuickAddModals.tsx` | **3** | Component | 898 | مكون واجهة (QuickAddModals.tsx) ضمن نواة النظام والملفات الجذرية (إضافة عميل سريع) |
| 51 | `src/components/PrivacyPolicyDocument.tsx` | **3** | Component | 836 | مكون واجهة (PrivacyPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (سياسة الخصوصية وسرية البيانات — الإصدار 2.0 المعتمد). |
| 52 | `src/components/DisclaimerDocument.tsx` | **3** | Component | 746 | مكون واجهة (DisclaimerDocument.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة إخلاء المسؤولية القانونية والمحاسبية — الإصدار 2.0 المعتمد). |
| 53 | `src/services/masterTasksService.ts` | **3** | Service | 454 | خدمة منطق أعمال وربط سحابي (masterTasksService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إصلاح عزل الجلسات الصارم وتطهير الكاشات — تطبيق حظر تداخل الجلسات بين المنشآت وضمان فتح لوحة الإدارة ال). |
| 54 | `src/components/TrustCenterView.tsx` | **3** | Component | 401 | مكون واجهة (TrustCenterView.tsx) ضمن نواة النظام والملفات الجذرية (مركز الثقة والأمان المؤسسي ( — معايير الأمان، الامتثال والخصوصية في). |
| 55 | `src/utils/unitHierarchyUtils.ts` | **3** | Util | 396 | مكتبة أدوات مساعدة (unitHierarchyUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة (القوالب التجارية الشائعة والجاهزة في السوق اليمني — الأكثر شيوعاً للمواد الغذائية والمنظفات والبسكويت والمعلبات). |
| 56 | `src/components/ScheduledBackupView.tsx` | **3** | Component | 308 | مكون واجهة (ScheduledBackupView.tsx) ضمن نواة النظام والملفات الجذرية (يرجى توليد مفتاح التشفير أولاً. — متغيرات البيئة). |
| 57 | `src/components/ARShareModal.tsx` | **3** | Component | 299 | مكون واجهة (ARShareModal.tsx) ضمن نواة النظام والملفات الجذرية (الحصول على اسم الشركة العربي — ترجمة كود العملة). |
| 58 | `src/data/blogData.ts` | **3** | Config | 276 | ملف إعدادات وتكوين (blogData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (قصص نجاح — شريك البناء والذكاء المالي). |
| 59 | `src/components/CurrencySettingsView.tsx` | **3** | Component | 151 | مكون واجهة (CurrencySettingsView.tsx) ضمن نواة النظام والملفات الجذرية (إدارة أسعار الصرف وإعادة تقييم العملات الأجنبية ( — دعم متكامل لازدواج أسعار الصرف في اليمن (صنعاء / عدن) مع معيا). |
| 60 | `src/components/marketing/AnalyticsTracker.tsx` | **3** | Component | 106 | مكون واجهة (AnalyticsTracker.tsx) ضمن مكونات البوابة التسويقية والتحليلات. |
| 61 | `src/components/Toast.tsx` | **3** | Component | 64 | مكون واجهة (Toast.tsx) ضمن نواة النظام والملفات الجذرية. |
| 62 | `src/utils/zatca.ts` | **3** | Util | 38 | مكتبة أدوات مساعدة (zatca.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. |
| 63 | `src/services/storage/TenantStorageAdapter.ts` | **3** | Service | 30 | خدمة منطق أعمال وربط سحابي (TenantStorageAdapter.ts) ضمن محولات التخزين السحابي متعدد المزودين (واجهة موحدة لتخزين المنشآت — كل مزود خدمة يجب أن ينفذ هذه الواجهة). |
| 64 | `src/services/firebase.ts` | **3** | Service | 8 | خدمة منطق أعمال وربط سحابي (firebase.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 65 | `src/services/repository.ts` | **3** | Service | 6 | خدمة منطق أعمال وربط سحابي (repository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 66 | `src/pages/SuperAdminSubscriptions.tsx` | **2** | Page | 8203 | صفحة عرض مستقلة (SuperAdminSubscriptions.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (الواجهات والأنواع المشتركة ( — الثوابت وإعدادات الباقات (). |
| 67 | `src/App.tsx` | **2** | Component | 4424 | المكون الجذري المركزي لمنظومة MeDo ERP المسؤول عن التوجيه بين الوحدات المحاسبية وإدارة الحالة العامة وعزل المستأجرين. |
| 68 | `src/components/EnterpriseCollaborationView.tsx` | **2** | Component | 4045 | مكون واجهة (EnterpriseCollaborationView.tsx) ضمن نواة النظام والملفات الجذرية (د. طارق المنصوري — المدير العام والمدير المالي التنفيذي). |
| 69 | `src/components/HumanResourcesView.tsx` | **2** | Component | 2235 | مكون واجهة (HumanResourcesView.tsx) ضمن نواة النظام والملفات الجذرية (الإدارة المالية والحسابات — المركز الرئيسي - صنعاء). |
| 70 | `src/components/UserManualView.tsx` | **2** | Component | 2077 | مكون واجهة (UserManualView.tsx) ضمن نواة النظام والملفات الجذرية (شركة البدر للأدوية والمستلزمات الطبية — كافة الوحدات (الكل)). |
| 71 | `src/components/ThemeStudioView.tsx` | **2** | Component | 1899 | مكون واجهة (ThemeStudioView.tsx) ضمن نواة النظام والملفات الجذرية (فشل في قراءة ملف الثيم — الرمز المدخل لا يمثل ملف ثيم صالح). |
| 72 | `src/components/RolesAndPermissionsManagementView.tsx` | **2** | Component | 1472 | مكون واجهة (RolesAndPermissionsManagementView.tsx) ضمن نواة النظام والملفات الجذرية (المدير العام (الإدارة العليا) — كامل الصلاحيات والتحكم السيادي بجميع مفاصل المنشأة، التقارير). |
| 73 | `src/components/AiFinancialAdvisorModal.tsx` | **2** | Component | 1321 | مكون واجهة (AiFinancialAdvisorModal.tsx) ضمن نواة النظام والملفات الجذرية (مرحباً بك في — المستشار المالي والرقابي). |
| 74 | `src/data/showcaseGalleryData.ts` | **2** | Config | 1239 | ملف إعدادات وتكوين (showcaseGalleryData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (جميع الصور (90) — المبيعات والفوترة (6)). |
| 75 | `src/components/OfflineSyncCenter.tsx` | **2** | Component | 1237 | مكون واجهة (OfflineSyncCenter.tsx) ضمن نواة النظام والملفات الجذرية (بدء الاتصال بخادم السحابة وفحص التوافق... — فاتورة مبيعات). |
| 76 | `src/components/CookiesPolicyDocument.tsx` | **2** | Component | 1207 | مكون واجهة (CookiesPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (سياسة ملفات تعريف الارتباط — الإصدار 2.0 (13 مادة)). |
| 77 | `src/components/procurement/ProcurementCyclePanel.tsx` | **2** | Component | 1175 | مكون واجهة (ProcurementCyclePanel.tsx) ضمن وحدة دورة المشتريات والتوريد (المستودع الرئيسي — يرجى اختيار المخزن وإضافة صنف واحد على الأقل بكمية صحيحة.). |
| 78 | `src/components/MedoErpBrochureView.tsx` | **2** | Component | 1130 | مكون واجهة (MedoErpBrochureView.tsx) ضمن نواة النظام والملفات الجذرية (المؤسسة النشطة — الحل التقني الموحد لإدارة شركتك بالكامل). |
| 79 | `src/components/IntegratedErpSuiteView.tsx` | **2** | Component | 1102 | مكون واجهة (IntegratedErpSuiteView.tsx) ضمن نواة النظام والملفات الجذرية (مكيف سبلت 24 وحدة — عميل نقدي - اختبار المنظومة). |
| 80 | `src/components/JournalEntriesView.tsx` | **2** | Component | 1074 | مكون واجهة (JournalEntriesView.tsx) ضمن نواة النظام والملفات الجذرية (حالة الإشعارات ( — حالات التحديد والحذف الجماعي). |
| 81 | `src/components/MohasibDataMigrationWizard.tsx` | **2** | Component | 1032 | مكون واجهة (MohasibDataMigrationWizard.tsx) ضمن نواة النظام والملفات الجذرية (تعذر قراءة ملف النسخة الاحتياطية. يرجى التأكد من صيغة الملف. — حدث خطأ أثناء ترحيل البيانات). |
| 82 | `src/components/CostAccountingView.tsx` | **2** | Component | 988 | مكون واجهة (CostAccountingView.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد التجارية — مركز خط إنتاج الأسمنت والخرسانة). |
| 83 | `src/components/CashAndBankView.tsx` | **2** | Component | 965 | مكون واجهة (CashAndBankView.tsx) ضمن نواة النظام والملفات الجذرية (محفظتي — موبايل موني). |
| 84 | `src/components/RefundPolicyDocument.tsx` | **2** | Component | 926 | مكون واجهة (RefundPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة سياسة الاسترداد الرسمية ( — الإصدار 2.0 المعتمد). |
| 85 | `src/components/LegalDocumentsPage.tsx` | **2** | Component | 884 | مكون واجهة (LegalDocumentsPage.tsx) ضمن نواة النظام والملفات الجذرية (الأحكام العامة والتعريفات — التعريفات والمصطلحات). |
| 86 | `src/services/filesVaultService.ts` | **2** | Service | 837 | خدمة منطق أعمال وربط سحابي (filesVaultService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (إدارة الروابط المعزولة والتحقق من — الدفتر الشخصي يتطلب تعيين رمز). |
| 87 | `src/components/SubscriptionContractDocument.tsx` | **2** | Component | 775 | مكون واجهة (SubscriptionContractDocument.tsx) ضمن نواة النظام والملفات الجذرية (شركة النخبة للتجارة والاستيراد — أحمد محمد عبد الله). |
| 88 | `src/components/FinancialReportsView.tsx` | **2** | Component | 761 | مكون واجهة (FinancialReportsView.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة المعتمدة — إيرادات). |
| 89 | `src/services/fiscalClosingService.ts` | **2** | Service | 649 | خدمة منطق أعمال وربط سحابي (fiscalClosingService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة إغلاق السنة المالية وتوليد قيود الإقفال المزدوجة في — تتبع نمط). |
| 90 | `src/components/common/CameraInvoiceScannerModal.tsx` | **2** | Component | 604 | مكون واجهة (CameraInvoiceScannerModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (تعذر قراءة ملف الصورة. — قراءة فاتورة المشتريات بالكاميرا (). |
| 91 | `src/components/GeneralLedgerView.tsx` | **2** | Component | 596 | مكون واجهة (GeneralLedgerView.tsx) ضمن نواة النظام والملفات الجذرية (الرصيد — رقم القيد). |
| 92 | `src/components/security/GeoAccessMapCard.tsx` | **2** | Component | 593 | مكون واجهة (GeoAccessMapCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — جاري فحص الإحداثيات الجغرافية عبر السحابة السيادية...). |
| 93 | `src/components/ClientExchangeView.tsx` | **2** | Component | 585 | مكون واجهة (ClientExchangeView.tsx) ضمن نواة النظام والملفات الجذرية (شركة مجموعة بن زياد التجارية المتحدة |
| 94 | `src/components/SapUniversalSearchModal.tsx` | **2** | Component | 575 | مكون واجهة (SapUniversalSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (عميل مؤسسي رئيسي ( — مجموعة تجارية / تصنيع / تقنية). |
| 95 | `src/components/store/StoreAIStudioModal.tsx` | **2** | Component | 572 | مكون واجهة (StoreAIStudioModal.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (يرجى رفع صورة للمنتج أولاً قبل التحسين. — يرجى رفع ملف صورة مباشرة من الهاتف أو الاستوديو لتحسينها.). |
| 96 | `src/components/ShowcaseGallery.tsx` | **2** | Component | 558 | مكون واجهة (ShowcaseGallery.tsx) ضمن نواة النظام والملفات الجذرية (شاهد قوة منظومة — الشاشة الرسمية المعتمدة). |
| 97 | `src/components/common/BalanceAttestationModal.tsx` | **2** | Component | 527 | مكون واجهة (BalanceAttestationModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (يعتبر هذا الرصيد صحيحاً ومعتمداً ما لم يتم المراجعة والاعتراض — خلال عشرة (10) أيام من تاريخ هذا المستند. بعد هذه المدة، لا ي). |
| 98 | `src/components/LoginModal.tsx` | **2** | Component | 512 | مكون واجهة (LoginModal.tsx) ضمن نواة النظام والملفات الجذرية (قراءة رسالة الخطأ المحفوظة (إن وجدت) عند تحميل الشاشة |
| 99 | `src/services/externalCloudDbService.ts` | **2** | Service | 510 | خدمة منطق أعمال وربط سحابي (externalCloudDbService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (سحابة هواوي ( — سحابة علي بابا (). |
| 100 | `src/components/ChartOfAccountsView.tsx` | **2** | Component | 507 | مكون واجهة (ChartOfAccountsView.tsx) ضمن نواة النظام والملفات الجذرية (طبيعة مدينة — طبيعة دائنة). |
| 101 | `src/components/BranchManagementView.tsx` | **2** | Component | 463 | مكون واجهة (BranchManagementView.tsx) ضمن نواة النظام والملفات الجذرية (يرجى إدخال اسم الفرع — إدارة الفروع والمواقع). |
| 102 | `src/components/CostCentersAndAssetsView.tsx` | **2** | Component | 463 | مكون واجهة (CostCentersAndAssetsView.tsx) ضمن نواة النظام والملفات الجذرية (أجهزة ومعدات تقنية — مدير القسم). |
| 103 | `src/components/common/ClientCorrespondenceModal.tsx` | **2** | Component | 420 | مكون واجهة (ClientCorrespondenceModal.tsx) ضمن المكونات المشتركة والطباعة والمستندات (نموذج 1 — إشعار رصيد افتتاحي). |
| 104 | `src/pages/marketing/BlogPostDetail.tsx` | **2** | Page | 405 | صفحة عرض مستقلة (BlogPostDetail.tsx) ضمن صفحات الموقع التسويقي التعريفي (تمت استعادة نسخة المقال ( — المؤرخة في). |
| 105 | `src/pages/marketing/ContactPage.tsx` | **2** | Page | 392 | صفحة عرض مستقلة (ContactPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (مرحباً، — الاستفسار). |
| 106 | `src/services/tenantSecurityService.ts` | **2** | Service | 390 | خدمة منطق أعمال وربط سحابي (tenantSecurityService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للأنظمة والحلول الذكية — مستخدم النظام). |
| 107 | `src/components/SapComplianceReportModal.tsx` | **2** | Component | 374 | مكون واجهة (SapComplianceReportModal.tsx) ضمن نواة النظام والملفات الجذرية (إدارة النسخة التجريبية والتراخيص ( — مدة تجربة 30 يوماً مع قفل آمن، ترخيص أحادي المستخدم، شروط موث). |
| 108 | `src/pages/marketing/BlogPage.tsx` | **2** | Page | 370 | صفحة عرض مستقلة (BlogPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (قراءة في — الرئيسية). |
| 109 | `src/components/inventory/WarehousesTab.tsx` | **2** | Component | 341 | مكون واجهة (WarehousesTab.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (يرجى إدخال اسم المخزن واختيار الفرع المرتبط. — المخزن). |
| 110 | `src/components/partners/PartnersManagementView.tsx` | **2** | Component | 335 | مكون واجهة (PartnersManagementView.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (تمت إضافة الشريك الجديد ( — بنجاح بنسبة). |
| 111 | `src/components/CloudSyncDashboard.tsx` | **2** | Component | 296 | مكون واجهة (CloudSyncDashboard.tsx) ضمن نواة النظام والملفات الجذرية (مراقبة التزامن السحابي متعدد العقد — إدارة ومراقبة تزامن البيانات عبر خوادم). |
| 112 | `src/components/UserManualDocument.tsx` | **2** | Component | 296 | مكون واجهة (UserManualDocument.tsx) ضمن نواة النظام والملفات الجذرية (دليل المستخدم النهائي — آخر تحديث). |
| 113 | `src/services/excelTemplateService.ts` | **2** | Service | 253 | خدمة منطق أعمال وربط سحابي (excelTemplateService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (كود الصنف ( — اسم الصنف بالعربي). |
| 114 | `src/components/InstantDeployModal.tsx` | **2** | Component | 217 | مكون واجهة (InstantDeployModal.tsx) ضمن نواة النظام والملفات الجذرية (الرابط الرسمي المعتمد محدث ومتطابق 100 — نظام النشر والمزامنة الفورية (). |
| 115 | `src/pages/marketing/AboutPage.tsx` | **2** | Page | 216 | صفحة عرض مستقلة (AboutPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (الابتكار التقني — نتبنى أحدث معايير الحوسبة السحابية والذكاء المالي لتقديم حلول). |
| 116 | `src/components/FormNavigationBar.tsx` | **2** | Component | 210 | مكون واجهة (FormNavigationBar.tsx) ضمن نواة النظام والملفات الجذرية (الرئيسية ( — رجوع (). |
| 117 | `src/pages/TeamManagementView.tsx` | **2** | Page | 204 | صفحة عرض مستقلة (TeamManagementView.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (حالة النافذة المنبثقة — حقول الموظف الجديد). |
| 118 | `src/components/AnalogClock.tsx` | **2** | Component | 201 | مكون واجهة (AnalogClock.tsx) ضمن نواة النظام والملفات الجذرية (الوقت المعتمد في المنظومة — الساعة التناظرية). |
| 119 | `src/components/SlaPolicyDocument.tsx` | **2** | Component | 200 | مكون واجهة (SlaPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (اتفاقية مستوى الخدمة ( — الإصدار 2.0 المعتمد). |
| 120 | `src/services/notificationService.ts` | **2** | Service | 188 | خدمة منطق أعمال وربط سحابي (notificationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (متصفح الويب الآمن — منشأة جديدة سجلت في). |
| 121 | `src/components/PWAInstallButton.tsx` | **2** | Component | 187 | مكون واجهة (PWAInstallButton.tsx) ضمن نواة النظام والملفات الجذرية (يعمل كتطبيق سطح مكتب / هاتف مستقل ( — كتطبيق مستقل يعمل بدون إنترنت). |
| 122 | `src/services/sharedLinksService.ts` | **2** | Service | 175 | خدمة منطق أعمال وربط سحابي (sharedLinksService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (دالة متزامنة لتوليد رابط مشاركة مؤقت بصيغة آمنة فوراً وتسجيله — في السحابة بالخلفية). |
| 123 | `src/services/liveDeploymentSyncService.ts` | **2** | Service | 166 | خدمة منطق أعمال وربط سحابي (liveDeploymentSyncService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الآن (منذ لحظات) — منذ دقيقة واحدة). |
| 124 | `src/components/DpaPolicyDocument.tsx` | **2** | Component | 152 | مكون واجهة (DpaPolicyDocument.tsx) ضمن نواة النظام والملفات الجذرية (اتفاقية معالجة البيانات ( — الإصدار 2.0 المعتمد). |
| 125 | `src/services/idbBackupStorage.ts` | **2** | Service | 121 | خدمة منطق أعمال وربط سحابي (idbBackupStorage.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 126 | `src/config/roleWeights.ts` | **2** | Config | 103 | ملف إعدادات وتكوين (roleWeights.ts) ضمن ملفات الإعدادات وصلاحيات الأدوار والباقات (مدير النظام — صلاحيات كاملة على كل الوحدات والإعدادات). |
| 127 | `src/services/offlineDb.ts` | **2** | Service | 80 | خدمة منطق أعمال وربط سحابي (offlineDb.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 128 | `src/services/voucherService.ts` | **2** | Service | 45 | خدمة منطق أعمال وربط سحابي (voucherService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (غير محدد — سند مالي). |
| 129 | `src/components/SalesAndReturnsView.tsx` | **1** | Component | 2838 | مكون واجهة (SalesAndReturnsView.tsx) ضمن نواة النظام والملفات الجذرية (رقم الفاتورة / المستند — العميل). |
| 130 | `src/components/PurchasesAndReturnsView.tsx` | **1** | Component | 2603 | مكون واجهة (PurchasesAndReturnsView.tsx) ضمن نواة النظام والملفات الجذرية (رقم الفاتورة / المستند — المورد). |
| 131 | `src/components/PrintDocumentModal.tsx` | **1** | Component | 2130 | مكون واجهة (PrintDocumentModal.tsx) ضمن نواة النظام والملفات الجذرية (الوضع المشرق) — الوضع الليلي)). |
| 132 | `src/pages/FilesVaultPage.tsx` | **1** | Page | 2049 | صفحة عرض مستقلة (FilesVaultPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (جدول بيانات — نسخة احتياطية). |
| 133 | `src/components/CustomersAndARView.tsx` | **1** | Component | 1992 | مكون واجهة (CustomersAndARView.tsx) ضمن نواة النظام والملفات الجذرية (حماية البيانات — حالة التحديد المتعدد). |
| 134 | `src/components/SapEnterpriseLoginPortal.tsx` | **1** | Component | 1930 | مكون واجهة (SapEnterpriseLoginPortal.tsx) ضمن نواة النظام والملفات الجذرية (مجموعة بن زياد المتحدة للتجارة — بيئة الإنتاج الفعلي (). |
| 135 | `src/components/ElectronicInvoicingModule.tsx` | **1** | Component | 1786 | مكون واجهة (ElectronicInvoicingModule.tsx) ضمن نواة النظام والملفات الجذرية (اسم المورد / المنشأة ( — الرقم الضريبي للمنشأة (). |
| 136 | `src/components/AccountingWorkflowTester.tsx` | **1** | Component | 1769 | مكون واجهة (AccountingWorkflowTester.tsx) ضمن نواة النظام والملفات الجذرية (المحاسبة المالية والأستاذ العام ( — فحص تطابق ميزان المراجعة وتوازن دفتر الأستاذ العام وتطبيق قاع). |
| 137 | `src/components/CorporateWebsite.tsx` | **1** | Component | 1726 | مكون واجهة (CorporateWebsite.tsx) ضمن نواة النظام والملفات الجذرية (طلب عرض توضيحي — إغلاق النافذة). |
| 138 | `src/components/ExpensesAndRevenuesView.tsx` | **1** | Component | 1647 | مكون واجهة (ExpensesAndRevenuesView.tsx) ضمن نواة النظام والملفات الجذرية (رواتب وأجور ومزايا العاملين — إيجارات ومصروفات المقرات والفروع). |
| 139 | `src/components/Dashboard.tsx` | **1** | Component | 1565 | مكون واجهة (Dashboard.tsx) ضمن نواة النظام والملفات الجذرية (ميدو تك للحلول البرمجية — بنجاح.). |
| 140 | `src/components/modules/SystemBackupPanel.tsx` | **1** | Component | 1477 | مكون واجهة (SystemBackupPanel.tsx) ضمن الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي (جدول المنشآت ( — جدول الاشتراكات (). |
| 141 | `src/components/pharmacy/PharmacyBackupPanel.tsx` | **1** | Component | 1463 | مكون واجهة (PharmacyBackupPanel.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (إعدادات التشفير والأمان — إعدادات السحابات). |
| 142 | `src/components/store/IsolatedStorefront.tsx` | **1** | Component | 1386 | مكون واجهة (IsolatedStorefront.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مواد البناء — الإسمنت والحديد وأدوات الإنشاء المعتمدة). |
| 143 | `src/components/SystemSettingsView.tsx` | **1** | Component | 1385 | مكون واجهة (SystemSettingsView.tsx) ضمن نواة النظام والملفات الجذرية (بيانات الشركة — بيانات الشركة والمنشأة). |
| 144 | `src/components/AssetUsefulLifeTimeline.tsx` | **1** | Component | 1270 | مكون واجهة (AssetUsefulLifeTimeline.tsx) ضمن نواة النظام والملفات الجذرية (أصل ثابت — المباني والعقارات). |
| 145 | `src/components/InventoryView.tsx` | **1** | Component | 1244 | مكون واجهة (InventoryView.tsx) ضمن نواة النظام والملفات الجذرية (كود الصنف / — بيانات الصنف والباركود). |
| 146 | `src/components/FiscalYearClosingView.tsx` | **1** | Component | 1219 | مكون واجهة (FiscalYearClosingView.tsx) ضمن نواة النظام والملفات الجذرية (أرباح محتجزة — الأرباح المبقاة). |
| 147 | `src/services/mohasibMigrationService.ts` | **1** | Service | 1066 | خدمة منطق أعمال وربط سحابي (mohasibMigrationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (العملاء / المدينون) — العميل). |
| 148 | `src/components/modules/QuickActionsAddonBar.tsx` | **1** | Component | 1003 | مكون واجهة (QuickActionsAddonBar.tsx) ضمن الوحدات الإضافية والإجراءات السريعة والنسخ الاحتياطي (المستودع الرئيسي — يرجى إدخال مبلغ صحيح أكبر من صفر.). |
| 149 | `src/components/exchange/ExchangeQuickOps.tsx` | **1** | Component | 968 | مكون واجهة (ExchangeQuickOps.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (الخزينة الرئيسية — الكمية المطلوبة (). |
| 150 | `src/components/CentralAuditLogsView.tsx` | **1** | Component | 956 | مكون واجهة (CentralAuditLogsView.tsx) ضمن نواة النظام والملفات الجذرية (الفواتير والمبيعات — السندات المالية). |
| 151 | `src/components/SystemPromptsHistoryDashboard.tsx` | **1** | Component | 883 | مكون واجهة (SystemPromptsHistoryDashboard.tsx) ضمن نواة النظام والملفات الجذرية (المسؤول التنفيذي ( — إلى الحافظة بنجاح). |
| 152 | `src/components/pharmacy/PharmacyGeneralModulesRenderer.tsx` | **1** | Component | 876 | مكون واجهة (PharmacyGeneralModulesRenderer.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (ضمان عزل المنشأة في التخزين المحلي وجلب قيود اليومية السحابية — الخاصة بالمنشأة). |
| 153 | `src/components/RoleAndPermissionsManager.tsx` | **1** | Component | 872 | مكون واجهة (RoleAndPermissionsManager.tsx) ضمن نواة النظام والملفات الجذرية (المركز الرئيسي - صنعاء — يرجى إدخال مسمى الدور الوظيفي بالعربية). |
| 154 | `src/components/SapOnboardingModal.tsx` | **1** | Component | 852 | مكون واجهة (SapOnboardingModal.tsx) ضمن نواة النظام والملفات الجذرية (عمليات — استكشاف شجرة الحسابات والدليل المالي (). |
| 155 | `src/components/GlobalSearchModal.tsx` | **1** | Component | 827 | مكون واجهة (GlobalSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (فاتورة مبيعات — مردود مبيعات). |
| 156 | `src/components/store/StoreOrdersManager.tsx` | **1** | Component | 811 | مكون واجهة (StoreOrdersManager.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مجموعة بن زياد التجارية المحدودة — دمج أصناف). |
| 157 | `src/pages/SaaSMarketingPortal.tsx` | **1** | Page | 800 | صفحة عرض مستقلة (SaaSMarketingPortal.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (مرحباً، أرغب في طلب عرض سعر مخصص لباقات منظومة — السحابية). |
| 158 | `src/components/VendorsAndAPView.tsx` | **1** | Component | 798 | مكون واجهة (VendorsAndAPView.tsx) ضمن نواة النظام والملفات الجذرية (رمز المورد — اسم المورد والشركة). |
| 159 | `src/components/InventorySettingsSubView.tsx` | **1** | Component | 743 | مكون واجهة (InventorySettingsSubView.tsx) ضمن نواة النظام والملفات الجذرية (أجهزة طاقة شمسية — البضاعة المتوفرة)). |
| 160 | `src/components/store/StoreOwnerBackoffice.tsx` | **1** | Component | 679 | مكون واجهة (StoreOwnerBackoffice.tsx) ضمن وحدة المتجر الإلكتروني المعزول وإدارة الطلبات (مواد البناء — تعذر جلب أصناف المتجر). |
| 161 | `src/services/cashFlowEngine.ts` | **1** | Service | 655 | خدمة منطق أعمال وربط سحابي (cashFlowEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الخزائن، البنوك، الشيكات تحت التحصيل) — الصندوق والخزائن). |
| 162 | `src/pages/TenantLoginPage.tsx` | **1** | Page | 647 | صفحة عرض مستقلة (TenantLoginPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (يرجى إدخال البريد الإلكتروني — مسح الجلسة القديمة وتحديد المنشأة المستهدفة (إن وجدت)). |
| 163 | `src/components/VouchersView.tsx` | **1** | Component | 644 | مكون واجهة (VouchersView.tsx) ضمن نواة النظام والملفات الجذرية (جلب الفواتير من السحابة عند فتح النافذة — بدون مركز تكلفة). |
| 164 | `src/components/AiVoiceSearchModal.tsx` | **1** | Component | 639 | مكون واجهة (AiVoiceSearchModal.tsx) ضمن نواة النظام والملفات الجذرية (إذن استخدام الميكروفون مرفوض أو غير متاح في هذا البيئة. يمكنك — استخدام الأوامر السريعة أو الكتابة النصية أدناه.). |
| 165 | `src/components/ARAdvancedAnalytics.tsx` | **1** | Component | 582 | مكون واجهة (ARAdvancedAnalytics.tsx) ضمن نواة النظام والملفات الجذرية (المصفوفات الآمنة — تذكير ودي بالدفع). |
| 166 | `src/services/openingBalanceService.ts` | **1** | Service | 578 | خدمة منطق أعمال وربط سحابي (openingBalanceService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة ترحيل الأرصدة الافتتاحية للسنة المالية الجديدة (العملاء، — الموردون، الصناديق، البنوك، المخزون، والحسابات الدائمة)). |
| 167 | `src/components/SecuritySessionsAndAuditView.tsx` | **1** | Component | 576 | مكون واجهة (SecuritySessionsAndAuditView.tsx) ضمن نواة النظام والملفات الجذرية (وإلغاء صلاحيتها فوراً. — طبقة تشفير). |
| 168 | `src/components/accounting/BalanceReconciliationForm.tsx` | **1** | Component | 576 | مكون واجهة (BalanceReconciliationForm.tsx) ضمن وحدة المحاسبة والمطابقات المالية (خمر - عمران — نموذج مصادقة ومطابقة رصيد رسمي (). |
| 169 | `src/components/inventory/UnitHierarchyModal.tsx` | **1** | Component | 566 | مكون واجهة (UnitHierarchyModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (نصف كيلو — كرتون -). |
| 170 | `src/pages/SignupPage.tsx` | **1** | Page | 559 | صفحة عرض مستقلة (SignupPage.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (يرجى إدخال اسم المنشأة. — يرجى إدخال اسم المدير المسؤول.). |
| 171 | `src/services/multiDestinationBackupService.ts` | **1** | Service | 534 | خدمة منطق أعمال وربط سحابي (multiDestinationBackupService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (رمز الوصول ( — الخاص بـ). |
| 172 | `src/services/scheduledBackupEngine.ts` | **1** | Service | 507 | خدمة منطق أعمال وربط سحابي (scheduledBackupEngine.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (نسخة آلية مشفرة ومحفوظة عبر قنوات النسخ الاحتياطي المتعددة بن — مرفوع لسحابة هواوي). |
| 173 | `src/components/ShareDocumentModal.tsx` | **1** | Component | 499 | مكون واجهة (ShareDocumentModal.tsx) ضمن نواة النظام والملفات الجذرية (اليمن ( — السعودية (). |
| 174 | `src/components/MobileHomeHub.tsx` | **1** | Component | 494 | مكون واجهة (MobileHomeHub.tsx) ضمن نواة النظام والملفات الجذرية (لوحة التحكم الرئيسية — لوحة التحكم). |
| 175 | `src/components/pharmacy/PharmacyQuickActionsBar.tsx` | **1** | Component | 488 | مكون واجهة (PharmacyQuickActionsBar.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (الصندوق الرئيسي (الكاش) — خزينة الكاشير (). |
| 176 | `src/components/partners/ProfitDistributionTab.tsx` | **1** | Component | 482 | مكون واجهة (ProfitDistributionTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (توزيع الأرباح السنوية المعتمدة بقرار مجلس الإدارة والجمعية ال — عمومية). |
| 177 | `src/components/MobileDocumentDetailModal.tsx` | **1** | Component | 480 | مكون واجهة (MobileDocumentDetailModal.tsx) ضمن نواة النظام والملفات الجذرية (الرجوع — إشعار دائن / مرتجع مبيعات). |
| 178 | `src/services/pharmacyAccountingBridge.ts` | **1** | Service | 477 | خدمة منطق أعمال وربط سحابي (pharmacyAccountingBridge.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (محفظة جوالي الإلكترونية ( — محفظة جيب الإلكترونية (). |
| 179 | `src/components/pharmacy/PharmacyExpensesRevenuesTab.tsx` | **1** | Component | 472 | مكون واجهة (PharmacyExpensesRevenuesTab.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (إيراد / تحصيل — مصروف / سداد). |
| 180 | `src/components/partners/PartnerDetailsModal.tsx` | **1** | Component | 442 | مكون واجهة (PartnerDetailsModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (شريك رئيسي ومؤسس — شريك متضامن / عادي). |
| 181 | `src/components/AccountLedgerModal.tsx` | **1** | Component | 426 | مكون واجهة (AccountLedgerModal.tsx) ضمن نواة النظام والملفات الجذرية (التاريخ — رقم السند / القيد). |
| 182 | `src/components/ARClearingCenter.tsx` | **1** | Component | 415 | مكون واجهة (ARClearingCenter.tsx) ضمن نواة النظام والملفات الجذرية (المصفوفات الآمنة — المصفوفة والتواريخ)). |
| 183 | `src/components/RoleSwitchingToolbar.tsx` | **1** | Component | 413 | مكون واجهة (RoleSwitchingToolbar.tsx) ضمن نواة النظام والملفات الجذرية (المنشأة المعتمدة — المدير العام (). |
| 184 | `src/components/exchange/ExchangeStatement.tsx` | **1** | Component | 413 | مكون واجهة (ExchangeStatement.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (اختر حساب العميل المطلوب إصدار كشف الحساب له — طباعة كشف الحساب الرسمي). |
| 185 | `src/components/SystemDeployCard.tsx` | **1** | Component | 408 | مكون واجهة (SystemDeployCard.tsx) ضمن نواة النظام والملفات الجذرية (معلومات الإصدار والنشر الرسمي المعتمد — السحابي الموحد). |
| 186 | `src/services/pharmacyOfflineSync.ts` | **1** | Service | 394 | خدمة منطق أعمال وربط سحابي (pharmacyOfflineSync.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 187 | `src/components/partners/PartnershipDocuments.tsx` | **1** | Component | 383 | مكون واجهة (PartnershipDocuments.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (مجموعة بن زياد التجارية المحدودة — البيانات المحدثة). |
| 188 | `src/components/security/BiometricWebAuthnConfigCard.tsx` | **1** | Component | 375 | مكون واجهة (BiometricWebAuthnConfigCard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — فشل التحقق). |
| 189 | `src/components/partners/PartnerStatementTab.tsx` | **1** | Component | 363 | مكون واجهة (PartnerStatementTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (مساهمة في رأس المال — مساهمة عينية)). |
| 190 | `src/components/HybridDevicePanel.tsx` | **1** | Component | 362 | مكون واجهة (HybridDevicePanel.tsx) ضمن نواة النظام والملفات الجذرية (الفرع الرئيسي - صنعاء — فاتورة مبيعات معتمدة). |
| 191 | `src/pages/SaaSAdminPortal.tsx` | **1** | Page | 362 | صفحة عرض مستقلة (SaaSAdminPortal.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (النطاق الرسمي الثابت لمنظومة — السحابية). |
| 192 | `src/components/security/SecurityAnalyticsDashboard.tsx` | **1** | Component | 359 | مكون واجهة (SecurityAnalyticsDashboard.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (محاولات الدخول الفاشلة (24 ساعة) — هجوم قاموس تم صده). |
| 193 | `src/components/pharmacy/PharmacyUnitsModal.tsx` | **1** | Component | 358 | مكون واجهة (PharmacyUnitsModal.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (كيس 50 كيلو — كيس 1 كيلو). |
| 194 | `src/components/inventory/MultiUnitInventoryReportModal.tsx` | **1** | Component | 350 | مكون واجهة (MultiUnitInventoryReportModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (شركة الزرقاء النبيلة — كود الصنف). |
| 195 | `src/components/exchange/ExchangeJournal.tsx` | **1** | Component | 344 | مكون واجهة (ExchangeJournal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (رقم العملية — التاريخ). |
| 196 | `src/components/SmartAiJournalModal.tsx` | **1** | Component | 336 | مكون واجهة (SmartAiJournalModal.tsx) ضمن نواة النظام والملفات الجذرية (سداد إيجار فرع صنعاء بمبلغ 450 — ريال يمني نقداً من الخزينة الرئيسية). |
| 197 | `src/components/pharmacy/PharmacyAuthGate.tsx` | **1** | Component | 332 | مكون واجهة (PharmacyAuthGate.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (مدير المنشأة — اسم المستخدم أو كلمة المرور غير صحيحة.). |
| 198 | `src/components/SystemUpdateModal.tsx` | **1** | Component | 330 | مكون واجهة (SystemUpdateModal.tsx) ضمن نواة النظام والملفات الجذرية (إعادة تعيين الحالة (تُستخدم عند الإغلاق بعد التحديث الناجح) — إغلاق آمن). |
| 199 | `src/components/partners/PartnersDirectoryTab.tsx` | **1** | Component | 326 | مكون واجهة (PartnersDirectoryTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (لمنع النص من التكسر عمودياً — شريك مدير). |
| 200 | `src/components/Header.tsx` | **1** | Component | 323 | مكون واجهة (Header.tsx) ضمن نواة النظام والملفات الجذرية (الجزء الأيمن — الشعار واسم المنشأة). |
| 201 | `src/pages/marketing/PricingPage.tsx` | **1** | Page | 319 | صفحة عرض مستقلة (PricingPage.tsx) ضمن صفحات الموقع التسويقي التعريفي (نقاط البيع والمبيعات والمرتجعات — المخزون السلعي وحركة الأصناف). |
| 202 | `src/pages/SecureGatewayView.tsx` | **1** | Page | 317 | صفحة عرض مستقلة (SecureGatewayView.tsx) ضمن صفحات التطبيق الرئيسية وبوابات الدخول (الرمز غير صالح أو منتهي الصلاحية — إذا كان المسار /). |
| 203 | `src/components/AREWalletsManagement.tsx` | **1** | Component | 316 | مكون واجهة (AREWalletsManagement.tsx) ضمن نواة النظام والملفات الجذرية (يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم المحفظة) — خصم المبلغ من رصيد العميل). |
| 204 | `src/services/statementService.ts` | **1** | Service | 316 | خدمة منطق أعمال وربط سحابي (statementService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (ميدو تك للحلول البرمجية والمحاسبية — المركز الرئيسي - صنعاء). |
| 205 | `src/components/ARPaymentTermsTab.tsx` | **1** | Component | 315 | مكون واجهة (ARPaymentTermsTab.tsx) ضمن نواة النظام والملفات الجذرية (خيارات شروط الدفع القياسية — الدفع الفوري (). |
| 206 | `src/components/partners/FinancialPositionTab.tsx` | **1** | Component | 314 | مكون واجهة (FinancialPositionTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (البيانات المالية التاريخية (يمكنك تعديلها لاحقاً) — حالات تخصيص الأعمدة). |
| 207 | `src/components/ARExchangeTransfers.tsx` | **1** | Component | 304 | مكون واجهة (ARExchangeTransfers.tsx) ضمن نواة النظام والملفات الجذرية (الأمين — قيد الانتظار). |
| 208 | `src/services/sovereignRejuvenationService.ts` | **1** | Service | 304 | خدمة منطق أعمال وربط سحابي (sovereignRejuvenationService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة الإنعاش والتطهير السيادي السحابي الشاملة لـ — تقوم هذه الخدمة بأقوى وسائل إنعاش النظام). |
| 209 | `src/components/SubscriptionPlansView.tsx` | **1** | Component | 302 | مكون واجهة (SubscriptionPlansView.tsx) ضمن نواة النظام والملفات الجذرية (الشروط والأحكام — فشل تحديث الباقة، يرجى المحاولة مرة أخرى.). |
| 210 | `src/components/inventory/UnitsManagerModal.tsx` | **1** | Component | 302 | مكون واجهة (UnitsManagerModal.tsx) ضمن وحدة المخزون والوحدات الهرمية والمستودعات (وحدة صغرى — ربع كيلو). |
| 211 | `src/components/ARChecksManagement.tsx` | **1** | Component | 300 | مكون واجهة (ARChecksManagement.tsx) ضمن نواة النظام والملفات الجذرية (برسم التحصيل — يرجى إكمال الحقول الأساسية (العميل، المبلغ، رقم الشيك)). |
| 212 | `src/components/security/BiometricApprovalModal.tsx` | **1** | Component | 288 | مكون واجهة (BiometricApprovalModal.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (المسؤول المالي — فشلت المصادقة البيومترية.). |
| 213 | `src/components/ARCreditDebitMemos.tsx` | **1** | Component | 283 | مكون واجهة (ARCreditDebitMemos.tsx) ضمن نواة النظام والملفات الجذرية (حماية المصفوفات — فلترة الإشعارات). |
| 214 | `src/components/AssetMonthlyPerformanceReport.tsx` | **1** | Component | 282 | مكون واجهة (AssetMonthlyPerformanceReport.tsx) ضمن نواة النظام والملفات الجذرية (تقرير الأداء الشهري والإهلاك الدوري للأصول الثابتة — تحليل القيمة الدفترية، معدلات الإهلاك المحققة، ومطابقة مراكز). |
| 215 | `src/components/auth/SignupForm.tsx` | **1** | Component | 277 | مكون واجهة (SignupForm.tsx) ضمن وحدة التسجيل والمصادقة (تجارة عامة واستيراد — يرجى كتابة اسم المنشأة أو الشركة). |
| 216 | `src/components/ClientSubscriptionView.tsx` | **1** | Component | 276 | مكون واجهة (ClientSubscriptionView.tsx) ضمن نواة النظام والملفات الجذرية (حالات بيانات التحويل — الباقات الأربع (تشمل باقة السوق اليمني)). |
| 217 | `src/components/InventoryStocktakeTab.tsx` | **1** | Component | 276 | مكون واجهة (InventoryStocktakeTab.tsx) ضمن نواة النظام والملفات الجذرية (يرجى تحديد صنف وإدخال كمية جرد فعلية تختلف عن رصيد النظام — تسوية جرد فعلي (). |
| 218 | `src/components/pharmacy/PharmacyImportModal.tsx` | **1** | Component | 275 | مكون واجهة (PharmacyImportModal.tsx) ضمن وحدة الصيدليات والمستودعات الدوائية (الأصناف والمنتجات (المخزون) — العملاء). |
| 219 | `src/components/SovereignRejuvenationModal.tsx` | **1** | Component | 273 | مكون واجهة (SovereignRejuvenationModal.tsx) ضمن نواة النظام والملفات الجذرية (مركز الإنعاش والتطهير السيادي السحابي — تفريغ الذاكرة، تسريع الـ). |
| 220 | `src/services/inventoryService.ts` | **1** | Service | 273 | خدمة منطق أعمال وربط سحابي (inventoryService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (صنف جديد — جلب الدفعات المتبقية على مجموعات متوازية (4 طلبات لكل مجموعة)). |
| 221 | `src/components/CookieConsentBanner.tsx` | **1** | Component | 271 | مكون واجهة (CookieConsentBanner.tsx) ضمن نواة النظام والملفات الجذرية (إشعار وتفضيلات ملفات تعريف الارتباط — إشعار ملفات تعريف الارتباط (). |
| 222 | `src/components/partners/PartnerFormModal.tsx` | **1** | Component | 268 | مكون واجهة (PartnerFormModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (الحالات الأساسية — صنعاء - الجمهورية اليمنية). |
| 223 | `src/components/partners/PartnerContributionModal.tsx` | **1** | Component | 253 | مكون واجهة (PartnerContributionModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (صندوق المركز الرئيسي — يرجى اختيار الشريك). |
| 224 | `src/components/security/GranularSessionManager.tsx` | **1** | Component | 250 | مكون واجهة (GranularSessionManager.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — دقيقة.). |
| 225 | `src/components/TenantAuditLogModal.tsx` | **1** | Component | 244 | مكون واجهة (TenantAuditLogModal.tsx) ضمن نواة النظام والملفات الجذرية (سجل التدقيق الأمني - بوابة المنشآت والعملاء — توثيق كافة عمليات الدخول، وفشل التحقق، والحظر التلقائي). |
| 226 | `src/services/fiscalLockService.ts` | **1** | Service | 242 | خدمة منطق أعمال وربط سحابي (fiscalLockService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (خدمة قفل السنوات المالية السابقة وفرض وضع القراءة فقط ( — تعتمد على حقل). |
| 227 | `src/components/partners/PartnerWithdrawalModal.tsx` | **1** | Component | 229 | مكون واجهة (PartnerWithdrawalModal.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (يرجى تحديد الشريك — يرجى إدخال مبلغ سحب صحيح أكبر من الصفر). |
| 228 | `src/components/ShowcaseSnapshotVisualizer.tsx` | **1** | Component | 228 | مكون واجهة (ShowcaseSnapshotVisualizer.tsx) ضمن نواة النظام والملفات الجذرية (حالة السجل / المستند — معتمد ومرحل آلياً). |
| 229 | `src/components/documents/SapInvoiceTemplate.tsx` | **1** | Component | 226 | مكون واجهة (SapInvoiceTemplate.tsx) ضمن قوالب المستندات والفواتير الرسمية (استرجاع اسم الشركة الحقيقي من — تحت المفتاح). |
| 230 | `src/services/invoiceService.ts` | **1** | Service | 217 | خدمة منطق أعمال وربط سحابي (invoiceService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (الوظيفة — طبقة خدمات الفواتير (). |
| 231 | `src/components/OnboardingWizard.tsx` | **1** | Component | 208 | مكون واجهة (OnboardingWizard.tsx) ضمن نواة النظام والملفات الجذرية (حالات استيراد ملف الحسابات — تقسيم النص إلى أسطر وأعمدة (يدعم الفاصلة أو الفاصلة المنقوطة)). |
| 232 | `src/components/FirstLoginWelcomeModal.tsx` | **1** | Component | 207 | مكون واجهة (FirstLoginWelcomeModal.tsx) ضمن نواة النظام والملفات الجذرية (أ. بدر عايض محمد — مرحباً بك في سحابة). |
| 233 | `src/data/partnersSeed.ts` | **1** | Config | 203 | ملف إعدادات وتكوين (partnersSeed.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (بدر عايض محمد زياد — صنعاء - اليمن). |
| 234 | `src/services/systemPromptsHistoryService.ts` | **1** | Service | 200 | خدمة منطق أعمال وربط سحابي (systemPromptsHistoryService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (تأسيس المعمارية والهيكل المالي الشجري — تأسيس نظام محاسبي وإداري متكامل (). |
| 235 | `src/components/exchange/ExchangeNewAccountModal.tsx` | **1** | Component | 195 | مكون واجهة (ExchangeNewAccountModal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (المركز الرئيسي — فتح حساب صرافة وأمانات جديد). |
| 236 | `src/components/exchange/ExchangeNotificationModal.tsx` | **1** | Component | 189 | مكون واجهة (ExchangeNotificationModal.tsx) ضمن وحدة الصرافة والحوالات وودائع العملاء (شركة مجموعة بن زياد التجارية المتحدة |
| 237 | `src/components/InstallAppBanner.tsx` | **1** | Component | 184 | مكون واجهة (InstallAppBanner.tsx) ضمن نواة النظام والملفات الجذرية (ثبّت تطبيق — على جوالك). |
| 238 | `src/services/cryptoAES256.ts` | **1** | Service | 180 | خدمة منطق أعمال وربط سحابي (cryptoAES256.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 239 | `src/components/InventoryMovementsTab.tsx` | **1** | Component | 171 | مكون واجهة (InventoryMovementsTab.tsx) ضمن نواة النظام والملفات الجذرية (توريد مشتريات ( — صرف مبيعات (-)). |
| 240 | `src/components/security/UnencryptedDatabasesAlertBanner.tsx` | **1** | Component | 168 | مكون واجهة (UnencryptedDatabasesAlertBanner.tsx) ضمن وحدة الأمن السيبراني والمصادقة البيومترية والتدقيق (مدير النظام الأعلى — مستمع الرقابة اللحظي (). |
| 241 | `src/components/SovereignAdminGuardView.tsx` | **1** | Component | 154 | مكون واجهة (SovereignAdminGuardView.tsx) ضمن نواة النظام والملفات الجذرية (دقيقة قفل — يرجى إدخال بيانات الدخول السيادية.). |
| 242 | `src/components/MobileNotificationsSheet.tsx` | **1** | Component | 153 | مكون واجهة (MobileNotificationsSheet.tsx) ضمن نواة النظام والملفات الجذرية (مركز الإشعارات والتنبيهات الرقابية — تنبيه تدقيق محاسبي فوري). |
| 243 | `src/components/partners/PartnershipHistoryTab.tsx` | **1** | Component | 151 | مكون واجهة (PartnershipHistoryTab.tsx) ضمن وحدة الشركاء ورأس المال وتوزيع الأرباح (السجل التاريخي وتطور رأس المال ( — توثيق كامل لمراحل تأسيس الشركة، ضخ رؤوس الأموال، ودخول الشركا). |
| 244 | `src/components/PatentCertificateView.tsx` | **1** | Component | 149 | مكون واجهة (PatentCertificateView.tsx) ضمن نواة النظام والملفات الجذرية (وثيقة براءة الاختراع الرسمية رقم (6) — شهادة براءة الاختراع والابتكار السيادي). |
| 245 | `src/components/marketing/MarketingLayout.tsx` | **1** | Component | 147 | مكون واجهة (MarketingLayout.tsx) ضمن مكونات البوابة التسويقية والتحليلات (الرئيسية — عن المنظومة). |
| 246 | `src/components/MobileFloatingActionButton.tsx` | **1** | Component | 136 | مكون واجهة (MobileFloatingActionButton.tsx) ضمن نواة النظام والملفات الجذرية (فاتورة مبيعات جديدة — قيد يومية محاسبي). |
| 247 | `src/services/recaptcha.ts` | **1** | Service | 134 | خدمة منطق أعمال وربط سحابي (recaptcha.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (بنجاح (مستوى الأمان). |
| 248 | `src/components/UnauthorizedAccessView.tsx` | **1** | Component | 129 | مكون واجهة (UnauthorizedAccessView.tsx) ضمن نواة النظام والملفات الجذرية (هذه الوحدة المحاسبية — مدير النظام). |
| 249 | `src/services/storage/CloudProviderAdapters.ts` | **1** | Service | 104 | خدمة منطق أعمال وربط سحابي (CloudProviderAdapters.ts) ضمن محولات التخزين السحابي متعدد المزودين (قاعدة مشتركة لكل مزودي السحابة ( — ملاحظة مهمة). |
| 250 | `src/types/costAccounting.ts` | **1** | Type | 103 | ملف تعريفات TypeScript (costAccounting.ts) ضمن تعريفات الأنواع البرمجية (TypeScript Interfaces). |
| 251 | `src/components/MobileTopBar.tsx` | **1** | Component | 102 | مكون واجهة (MobileTopBar.tsx) ضمن نواة النظام والملفات الجذرية (للسماح بتمرير أي خصائص أخرى دون أخطاء — القائمة الرئيسية). |
| 252 | `src/components/UpgradePrompt.tsx` | **1** | Component | 92 | مكون واجهة (UpgradePrompt.tsx) ضمن نواة النظام والملفات الجذرية (ترقية الباقة مطلوبة — غير متاحة في باقتك الحالية.). |
| 253 | `src/services/postgresRepository.ts` | **1** | Service | 92 | خدمة منطق أعمال وربط سحابي (postgresRepository.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 254 | `src/utils/authUtils.ts` | **1** | Util | 91 | مكتبة أدوات مساعدة (authUtils.ts) ضمن الأدوات المساعدة والتنسيق والتشفير والطباعة. |
| 255 | `src/services/storage/FirebaseAdapter.ts` | **1** | Service | 90 | خدمة منطق أعمال وربط سحابي (FirebaseAdapter.ts) ضمن محولات التخزين السحابي متعدد المزودين. |
| 256 | `src/components/DynamicManifestProvider.tsx` | **1** | Component | 80 | مكون واجهة (DynamicManifestProvider.tsx) ضمن نواة النظام والملفات الجذرية (منظومة إدارة المنشآت — نظام إدارة الموارد المؤسسية والمالية والمحاسبة المتكامل (النس). |
| 257 | `src/services/vendorService.ts` | **1** | Service | 79 | خدمة منطق أعمال وربط سحابي (vendorService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال (مورد جديد — نُعيد الخطأ بصيغة مقروءة لكي نعرضه في التنبيه). |
| 258 | `src/data/initialPartnersData.ts` | **1** | Config | 77 | ملف إعدادات وتكوين (initialPartnersData.ts) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات (عوض يحيى ناشر الهباء — صنعاء - الجمهورية اليمنية). |
| 259 | `src/db/schema.ts` | **1** | Lib | 72 | ملف تهيئة وقاعدة بيانات (schema.ts) ضمن إعدادات ومخطط قاعدة البيانات (Drizzle ORM / Postgres). |
| 260 | `src/hooks/usePWAInstall.ts` | **1** | Hook | 62 | خطاف React مخصص (usePWAInstall.ts) لتغليف المنطق التفاعلي والحالة القابلة لإعادة الاستخدام. |
| 261 | `src/data/statdata.json` | **1** | Config | 50 | ملف إعدادات وتكوين (statdata.json) ضمن البيانات التأسيسية وقوالب المنشآت والمقالات. |
| 262 | `src/pages/marketing/LegalPages.tsx` | **1** | Page | 28 | صفحة عرض مستقلة (LegalPages.tsx) ضمن صفحات الموقع التسويقي التعريفي. |
| 263 | `src/components/MobileBottomNav.tsx` | **1** | Component | 13 | مكون واجهة (MobileBottomNav.tsx) ضمن نواة النظام والملفات الجذرية. |
| 264 | `src/services/soundService.ts` | **1** | Service | 7 | خدمة منطق أعمال وربط سحابي (soundService.ts) ضمن طبقة الخدمات والربط السحابي ومنطق الأعمال. |
| 265 | `src/assets/images/binziyad_hero_showroom_1795971419619.jpg` | **1** | Asset | 0 | ملف صورة ثابت (binziyad_hero_showroom_1795971419619.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. |
| 266 | `src/assets/images/cat_agricultural_supplies_1795971420951.jpg` | **1** | Asset | 0 | ملف صورة ثابت (cat_agricultural_supplies_1795971420951.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. |
| 267 | `src/assets/images/cat_building_materials_1795971420104.jpg` | **1** | Asset | 0 | ملف صورة ثابت (cat_building_materials_1795971420104.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. |
| 268 | `src/assets/images/cat_electrical_supplies_1795971420197.jpg` | **1** | Asset | 0 | ملف صورة ثابت (cat_electrical_supplies_1795971420197.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. |
| 269 | `src/assets/images/cat_plumbing_fittings_1795971420781.jpg` | **1** | Asset | 0 | ملف صورة ثابت (cat_plumbing_fittings_1795971420781.jpg) ضمن الأصول الرسومية وصور المتجر والمعارض. |

## ⚠️ الملفات المحمية | Protected Files

| # | File | Protection Reason |
|---|------|-------------------|
| 1 | `src/App.tsx` | المكون الجذري لتشغيل التطبيق؛ أي تعديل غير منضبط قد يكسر التوجيه والحالة العامة لكامل ERP. |
| 2 | `src/index.css` | الأنماط العامة وقواعد الطباعة وTailwind الأساسية؛ تغييره يؤثر على جميع الشاشات والطباعة. |
| 3 | `src/types/erp.ts` | المصدر الموحد للواجهات والأنواع (121 استيراداً)؛ تعديله يكسر التوافق عبر عشرات الوحدات. |
| 4 | `src/services/tenantIsolationService.ts` | صمام أمان عزل بيانات المستأجرين (Multi-Tenant Isolation) ومنع تسرب البيانات بين الشركات. |
| 5 | `src/components/common/PrintPortal.tsx` | بوابة الطباعة المعزولة المعتمدة؛ تعديلها قد يعطل طباعة الفواتير والسندات والتقارير. |
| 6 | `src/lib/supabaseClient.ts` | نقطة الاتصال السحابية الموحدة بقاعدة Supabase لـ 55 وحدة وخدمة. |
| 7 | `package.json` | ملف الاعتماديات وسكربتات البناء والتشغيل. |
| 8 | `vite.config.ts` | إعدادات المجمّع (Vite) وخادم التطوير والمنفذ 3000. |
