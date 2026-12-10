import React from "react";
import ReactMarkdown from "react-markdown";
import { BookOpen, Printer, Share2, HelpCircle } from "lucide-react";
import { universalPrint } from "../utils/printHelper";

export const UserManualDocument: React.FC = () => {
  const manualContent = `# دليل المستخدم النهائي
## منصة MeDo ERP

**آخر تحديث:** 18 سبتمبر 2026
**الإصدار:** 2.0
**الجهة المُصدرة:** ميدو تك للحلول البرمجية

---

## مرحباً بك في منصة MeDo ERP

نظامك المحاسبي والإداري السحابي المتكامل
**دقة محاسبية بمستوى SAP .. ذكاء اصطناعي مالي .. ومرونة تفهم واقعك المحلي**

---

## الفهرس

### القسم الأول: البدء
1. مقدمة
2. متطلبات التشغيل
3. تسجيل الدخول
4. الإعدادات الأولية

### القسم الثاني: الوحدات الأساسية
5. إدارة المبيعات والعملاء
6. إدارة المشتريات والموردين
7. إدارة المخزون والمستودعات
8. إدارة الخزينة والمحافظ
9. المحاسبة والأستاذ العام
10. التقارير المالية
11. الموارد البشرية
12. الأصول الثابتة

### القسم الثالث: الميزات المتقدمة
13. الذكاء المالي المتقدم
14. الفوترة الإلكترونية
15. محرر الثيمات
16. إدارة الفروع
17. الإشعارات والموافقات

### القسم الرابع: الإدارة
18. إعدادات المنشأة
19. إدارة المستخدمين
20. الصلاحيات والأدوار

### القسم الخامس: المساعدة
21. الأسئلة الشائعة
22. استكشاف الأخطاء
23. التواصل والدعم

---

# القسم الأول: البدء

## 1. مقدمة

### 1.1. ما هو MeDo ERP؟
منصة محاسبية وإدارية سحابية متكاملة، مصممة لخدمة المؤسسات والشركات بمختلف أحجامها.

### 1.2. الميزات الرئيسية
- ✅ **سحابي بالكامل**: يعمل من أي متصفح.
- ✅ **ذكاء اصطناعي**: تحليل وتوصيات فورية.
- ✅ **فروع غير محدودة**: إدارة متعددة الفروع.
- ✅ **فوارق العملة**: دعم صنعاء وعدن.
- ✅ **محافظ إلكترونية**: جوالي، جيب، فلوسك.
- ✅ **نسخ احتياطي**: بضغطة زر.
- ✅ **واجهات SAP Fiori**: عصرية وأنيقة.

### 1.3. الباقات المتاحة
| الباقة | الميزات |
|--------|---------|
| **التجريبية** | 30 يوماً، 50 عملية |
| **الأساسية** | 3 مستخدمين، 5 فروع |
| **المتقدمة** | 10 مستخدمين، 15 فرع |
| **المؤسسية** | غير محدود، دعم مخصص |

---

## 2. متطلبات التشغيل

### 2.1. الأجهزة المدعومة
- **جوال** (Android، iOS).
- **جهاز لوحي** (Android، iOS).
- **كمبيوتر** (Windows، macOS، Linux).

### 2.2. المتصفحات المدعومة
- Chrome (موصى به).
- Edge.
- Firefox.
- Safari.

### 2.3. الاتصال بالإنترنت
- **الحد الأدنى**: 1 Mbps.
- **الموصى به**: 5 Mbps.
- **العمل دون اتصال**: متوفر.

---

## 3. تسجيل الدخول

### 3.1. الخطوة الأولى: فتح الرابط
افتح المتصفح واكتب الرابط الخاص بمنصتك.

### 3.2. الخطوة الثانية: إدخال البيانات
- **البريد الإلكتروني**: [بريدك]
- **كلمة المرور**: [كلمة المرور]

### 3.3. الخطوة الثالثة: النقر على "تسجيل الدخول"

### 3.4. إذا نسيت كلمة المرور
1. اضغط "هل نسيت كلمة المرور؟".
2. أدخل بريدك الإلكتروني.
3. ستصلك رسالة برمز تحقق (7 أرقام).
4. أدخل الرمز.
5. عيّن كلمة مرور جديدة.

---

## 4. الإعدادات الأولية

### 4.1. إعداد بيانات المنشأة
1. اذهب إلى **الإعدادات**.
2. اختر **بيانات المنشأة**.
3. أدخل البيانات المطلوبة ثم اضغط **حفظ**.

---

# القسم الثاني: الوحدات الأساسية

## 5. إدارة المبيعات والعملاء

### 5.1. إضافة عميل جديد
1. اذهب إلى **وحدة المبيعات** -> **العملاء**.
2. اضغط **"إضافة عميل جديد"**.

### 5.2. إنشاء فاتورة مبيعات
1. اذهب إلى **وحدة المبيعات** -> **فاتورة جديدة**.

---

## 6. إدارة المشتريات والموردين

### 6.1. إضافة مورد جديد
1. اذهب إلى **وحدة المشتريات** -> **الموردون**.
2. اضغط **"إضافة مورد جديد"**.

---

## 7. إدارة المخزون والمستودعات

### 7.1. إضافة صنف جديد
1. اذهب إلى **وحدة المخزون** -> **إضافة صنف جديد**.

---

## 8. إدارة الخزينة والمحافظ

### 8.1. إنشاء سند قبض
1. اذهب إلى **وحدة الخزينة** -> **سند قبض جديد**.

---

## 9. المحاسبة والأستاذ العام

### 9.1. عرض دليل الحسابات
1. اذهب إلى **وحدة المحاسبة** -> **دليل الحسابات**.

---

## 10. التقارير المالية

### 10.1. قائمة الدخل والميزانية
1. اذهب إلى **التقارير**.

---

## 11. الموارد البشرية

### 11.1. إضافة موظف ومسير الرواتب
1. اذهب إلى **الموارد البشرية**.

---

## 12. الأصول الثابتة

### 12.1. إضافة أصل وإهلاك
1. اذهب إلى **الأصول الثابتة**.

---

# القسم الثالث: الميزات المتقدمة

## 13. الذكاء المالي المتقدم
- تحليل الأداء وتوليد القيود ذكياً.

---

## 14. الفوترة الإلكترونية
- توليد QR Code متوافق مع المعايير.

---

## 21. الأسئلة الشائعة
- البيانات آمنة، مشفرة، وتعمل على جميع الأجهزة.

---

## 23. التواصل والدعم
📧 support@medo-erp.com
📞 +0967773586047

**© 2026 — جميع الحقوق محفوظة**`;

  return (
    <div id="printable-user-manual-doc" className="space-y-6 text-right font-sans bg-[#0A192F] p-1 rounded-2xl print:bg-white print:text-black" dir="rtl">
      {/* Header Banner */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden print:bg-white print:border-slate-300">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs px-3 py-1 rounded-lg bg-[#C9A227] text-[#0A192F] font-black flex items-center gap-1.5 shadow-sm print:bg-slate-200 print:text-black">
                <BookOpen className="w-3.5 h-3.5" />
                الدليل الرسمي المعتمد
              </span>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/60 font-mono print:bg-slate-100 print:text-black">
                الإصدار: 2.0
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white flex items-center gap-3 print:text-black">
              <HelpCircle className="w-8 h-8 text-[#C9A227] shrink-0" />
              <span>دليل المستخدم النهائي - MeDo ERP</span>
            </h1>

            <p className="text-sm text-slate-200 max-w-2xl leading-relaxed print:text-slate-700">
              مرجعك الشامل لإتقان العمل على منصة MeDo ERP وإدارة منشأتك باحترافية عالية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => universalPrint("printable-user-manual-doc")}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs shadow-lg transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الدليل</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 sm:p-10 shadow-xl overflow-hidden print:bg-white print:border-slate-300 print:text-black">
        <div className="prose prose-invert max-w-none prose-h1:text-white prose-h2:text-[#C9A227] prose-h3:text-[#C9A227] prose-p:text-slate-200 prose-li:text-slate-300 marker:text-[#C9A227] prose-headings:font-black prose-a:text-[#C9A227] prose-strong:text-white prose-hr:border-[#1E3A8A]/50 prose-th:bg-[#0A192F] prose-th:text-[#C9A227] prose-td:text-slate-200 prose-tr:border-[#1E3A8A]/40 print:prose-headings:text-black print:prose-p:text-black print:prose-li:text-black print:prose-strong:text-black">
          <ReactMarkdown>{manualContent}</ReactMarkdown>
        </div>
      </div>

      {/* Footer Contact */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl">
            <Share2 className="w-6 h-6 text-[#C9A227]" />
          </div>
          <div>
            <h4 className="text-white font-bold">هل تحتاج إلى مساعدة إضافية؟</h4>
            <p className="text-xs text-slate-400">فريق الدعم الفني جاهز للرد على استفساراتكم 24/7</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="mailto:support@medo-erp.com"
            className="min-h-[40px] px-3 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-xs text-slate-200 hover:bg-[#1E3A8A]/30 transition-all inline-flex items-center whitespace-nowrap"
          >
            support@medo-erp.com
          </a>
          <a
            href="https://wa.me/967773586047"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-400 hover:bg-emerald-500/25 transition-all inline-flex items-center whitespace-nowrap font-bold"
          >
            واتساب: +967773586047
          </a>
        </div>
      </div>
    </div>
  );
};
