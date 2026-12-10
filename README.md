
---

```markdown
# MeDo ERP SaaS & Enterprise Platform (v6.0.2026)

نظام محاسبي وإداري متكامل (ERP) مصمم خصيصاً للشركات والمؤسسات التجارية، مدعوم ببنية تحتية سحابية متقدمة لإدارة المنشآت والاشتراكات (Multi-Tenant Cloud ERP).

**ترقية خدمة عزل المنشآت إلى الإصدار 6.0 (Clean & Minimal Architecture)**

---

## 🎯 المشروع والبيئة الرسمية المعتمدة (Production Master)

* **اسم المشروع المعتمد (Vercel)**: `MeDo ERP Cloud (medo-erp-cloud)`
* **الرابط الرسمي المعتمد (Live Production)**: [https://medo-erp-cloud.vercel.app](https://medo-erp-cloud.vercel.app)
* **نقطة دخول تطبيق ERP**: `https://medo-erp-cloud.vercel.app/erp/`
* **النطاق السيادي المخصص (Custom Domain)**: [https://medo-erp.us.ci](https://medo-erp.us.ci)
* **مستودع الأكواد (GitHub)**: `https://github.com/zyadbdr662-maker/Mdanmedo-erp-sap-s-4hana-6103.ai.studio`
* **حالة النشر التلقائي**: ✅ مفعّل تلقائياً (AI Studio ➔ GitHub `main` ➔ Vercel Auto-Deploy)
* **قاعدة بيانات العزل**: Vercel KV (Upstash Redis) — `medo-tenants-kv`

---

## 🏢 المنشآت المعتمدة حالياً (Active Tenants)

بعد عملية التنظيف الشاملة (Cleanup)، أصبح النظام يعتمد على المنشآت الحقيقية التالية فقط:

| # | اسم المنشأة | المعرّف (Slug) | الحالة |
|---|---|---|---|
| 1 | ميدو تك للحلول البرمجية السحابية | `medo-tech` | ACTIVE (المنشأة الأم) |
| 2 | مجموعة بن زياد التجارية | `bdr-zyad-mjly` | ACTIVE (VIP) |
| 3 | الزرقاء النبيلة | `alzarqa` | ACTIVE (VIP) |
| 4 | البدر فارما | `albadr-pharma-2026` | ACTIVE (VIP) |

> **ملاحظة:** تم حذف جميع المنشآت الوهمية (company-*, enterprise-*, alakhtbar-*) نهائياً من قاعدة بيانات Redis، ومن الكود المصدري.

---

## 🔗 نماذج الروابط الموحدة للمنشآت والأدوار

### 1. الرابط الرئيسي لأي منشأة (تطبيق ERP):
```

https://medo-erp-cloud.vercel.app/erp/?tenant=[tenant-slug]

```
**أمثلة حقيقية:**
* المنشأة الأم: `https://medo-erp-cloud.vercel.app/erp/?tenant=medo-tech`
* بن زياد: `https://medo-erp-cloud.vercel.app/erp/?tenant=bdr-zyad-mjly`
* الزرقاء: `https://medo-erp-cloud.vercel.app/erp/?tenant=alzarqa`
* البدر فارما: `https://medo-erp-cloud.vercel.app/erp/?tenant=albadr-pharma-2026`

### 2. الروابط الفرعية للأدوار الخمسة المعتمدة:

* **مدير الفرع (MANAGER)**:
  `https://medo-erp-cloud.vercel.app/erp/?tenant=[slug]&role=MANAGER&token=AUTH_MGR_[slug]&path=/employee/manager`

* **المحاسب المالي (ACCOUNTANT)**:
  `https://medo-erp-cloud.vercel.app/erp/?tenant=[slug]&role=ACCOUNTANT&token=AUTH_ACC_[slug]&path=/employee/accountant`

* **أمين الصندوق والكاشير (CASHIER)**:
  `https://medo-erp-cloud.vercel.app/erp/?tenant=[slug]&role=CASHIER&token=AUTH_SALES_[slug]&path=/employee/sales`

* **مسؤول المشتريات والمخازن (PURCHASER)**:
  `https://medo-erp-cloud.vercel.app/erp/?tenant=[slug]&role=PURCHASER&token=AUTH_PUR_[slug]&path=/employee/purchase`

* **المراجع والمدقق الداخلي (AUDITOR)**:
  `https://medo-erp-cloud.vercel.app/erp/?tenant=[slug]&role=AUDITOR&token=AUTH_AUD_[slug]&path=/employee/auditor`

---

## 🏗️ هيكلية النظام (System Architecture)

يعتمد نظام **MeDo ERP** على هيكلية برمجية حديثة ومتكاملة مقسمة إلى الوحدات التالية:

1. **الوحدات المحاسبية والمالية**: دليل الحسابات، قيود اليومية، دفتر الأستاذ، ميزان المراجعة، وقائمة الدخل.
2. **إدارة المخزون والمستودعات**: مراقبة الأصناف، الحركات المخزنية، والتنبيهات.
3. **المبيعات ونقاط البيع POS**: فواتير البيع والشراء، المرتجعات، وتوليد الباركود والفواتير الإلكترونية.
4. **الموارد البشرية والشؤون الإدارية**: إدارة الموظفين، الحضور والانصراف، ورواتب الكادر.
5. **الموقع التسويقي (Marketing Website)**: صفحة تعريفية بالنظام، الأسعار، المدونة، والصفحات القانونية (تظهر على المسار `/`).

---

## 🛡️ سياسة التحكم بالصلاحيات (RBAC)

* **المستخدم والعملاء (`USER` / `CLIENT`)**:
  * واجهة مخصصة بالكامل للمنشأة المحددة مع عزل تام للبيانات المالية والمحاسبية.
* **الأدوار الوظيفية الخمسة (`MANAGER`, `ACCOUNTANT`, `CASHIER`, `PURCHASER`, `AUDITOR`)**:
  * صلاحيات دقيقة محددة ومقيدة بالمسارات والعمليات المصرح بها لكل دور.
* **الإدارة السيادية العليا (`SUPER_ADMIN`)**:
  * تحكم كامل في إدارة المنشآت، ومراقبة الجلسات، وتهيئة النظام.

---

## 🧩 خدمة عزل المنشآت (Tenant Isolation Service) — v6.0

تمت إعادة كتابة خدمة العزل بالكامل لتكون نظيفة وبسيطة، وتحتوي فقط على 5 دوال أساسية:

1. `getTenantIdFromUrl()` — استخراج معرف المنشأة من الرابط.
2. `setActiveTenant(slug)` — تعيين المنشأة النشطة وحفظها في `localStorage`.
3. `purgeTenantSession()` — مسح جلسة المنشأة وبياناتها المعزولة.
4. `fetchTenantDetails(slug)` — جلب تفاصيل المنشأة من الـ API.
5. `getActiveTenant()` — إرجاع المنشأة النشطة حالياً.

**المبادئ المعمارية:**
* ✅ لا يوجد أي منطق للتجارب (Trial) أو الأدوار أو 2FA أو الترخيص داخل الخدمة.
* ✅ الاعتماد فقط على `localStorage` و `fetch`.
* ✅ مسح الجلسة السابقة تلقائياً عند التبديل بين المنشآت.
* ✅ تعطيل Service Worker نهائياً (كان يسبب حذف `?tenant=` من الرابط).

---

## 📁 هيكلية الملفات الأساسية (Core Files)

```

src/
├── data/
│   └── preGeneratedTenants.ts       # سجل المنشآت النظيف (4 منشآت فقط)
├── services/
│   └── tenantIsolationService.ts    # خدمة عزل المنشآت v6.0
├── components/
│   └── marketing/                   # مكونات الموقع التسويقي
├── pages/
│   └── marketing/                   # صفحات الموقع التسويقي
├── App.tsx                          # نقطة دخول تطبيق ERP
└── main.tsx                         # نقطة الدخول الرئيسية + Router + ErrorBoundary

api/
└── tenants.ts                       # API للتعامل مع Vercel KV (Redis)

```

---

## 🏢 الحقوق والملكية

* **تطوير وبرمجة**: ميدو تك (MeDo Tech)
* **إشراف وإدارة**: مجموعة بن زياد التجارية المحدودة (ممثلة بالأستاذ/ بدر عايض محمد).
* **الإصدار**: v6.0.2026 - BUILD-CLEAN-2026
```
