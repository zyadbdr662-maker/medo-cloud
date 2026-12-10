import React, { useState } from "react";
import {
  Globe,
  LayoutDashboard,
  Home,
  CreditCard,
  FileText,
  BookOpen,
  Megaphone,
  Search,
  Palette,
  BarChart3,
  Users,
  History,
  Save,
  Eye,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  RefreshCw,
  Sparkles,
} from "lucide-react";

export const MarketingAdminView: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<
    | "overview"
    | "homepage"
    | "plans"
    | "pages"
    | "blog"
    | "announcements"
    | "seo"
    | "appearance"
    | "analytics"
    | "leads"
    | "history"
  >("overview");

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="space-y-6 text-slate-100 animate-fadeIn pb-12">
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 p-4 rounded-xl bg-emerald-950 border border-emerald-600/60 text-emerald-100 shadow-2xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="font-bold text-xs">{toast}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div className="p-3.5 rounded-xl bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 shrink-0">
            <Globe className="w-7 h-7" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-100">
                إدارة الموقع التسويقي (Marketing CMS)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 text-xs font-bold font-mono">
                SAP Fiori / S/4HANA Engine
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              تحكم كامل في محتوى الموقع التسويقي، الصفحات، الباقات، الإعلانات، وتحليلات الزوار مع نظام النسخ والمعاينة الفورية.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => showToast("تم حفظ المسودة بنجاح")}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-200 font-bold text-xs flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Save className="w-4 h-4 text-[#C9A227]" />
            <span>حفظ كمسودة (Draft)</span>
          </button>
          <button
            onClick={() => showToast("تم نشر التحديثات على الموقع الحي بنجاح!")}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs flex items-center gap-2 shadow-lg transition-all whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>نشر مباشر (Publish)</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto bg-[#112240] border border-[#1E3A8A]/50 p-2 rounded-xl">
        {[
          { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
          { id: "homepage", label: "الصفحة الرئيسية", icon: Home },
          { id: "plans", label: "الباقات والأسعار", icon: CreditCard },
          { id: "pages", label: "الصفحات الثابتة", icon: FileText },
          { id: "blog", label: "المدونة والمقالات", icon: BookOpen },
          { id: "announcements", label: "الإعلانات والأشرطة", icon: Megaphone },
          { id: "seo", label: "إعدادات SEO", icon: Search },
          { id: "appearance", label: "المظهر والهوية", icon: Palette },
          { id: "analytics", label: "التحليلات والزوار", icon: BarChart3 },
          { id: "leads", label: "طلبات التسجيل", icon: Users },
          { id: "history", label: "سجل التغييرات", icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 whitespace-nowrap ${
                isActive
                  ? "bg-[#1E3A8A] text-[#C9A227] border border-[#C9A227]/40 shadow-md"
                  : "text-slate-400 hover:text-white hover:bg-[#1E3A8A]/30"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-Tab Contents */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 shadow-xl space-y-6">
        {activeSubTab === "overview" && (
          <div className="space-y-6 animate-fadeIn">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 shadow">
                <div className="text-xs text-slate-400 mb-1">إجمالي زيارات الموقع هذا الشهر</div>
                <div className="text-2xl font-black font-mono text-[#C9A227]">24,850</div>
                <div className="text-[11px] text-emerald-400 mt-2">↑ 18.2% عن الشهر السابق</div>
              </div>
              <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 shadow">
                <div className="text-xs text-slate-400 mb-1">طلبات التسجيل الجديدة</div>
                <div className="text-2xl font-black font-mono text-emerald-400">142</div>
                <div className="text-[11px] text-slate-400 mt-2">قيد المراجعة: 12 طلب</div>
              </div>
              <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 shadow">
                <div className="text-xs text-slate-400 mb-1">الصفحات النشطة المنشورة</div>
                <div className="text-2xl font-black font-mono text-sky-400">8 صفحات</div>
                <div className="text-[11px] text-slate-400 mt-2">آخر تحديث: قبل ساعتين</div>
              </div>
              <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 shadow">
                <div className="text-xs text-slate-400 mb-1">حالة النشر والنسخ</div>
                <div className="text-xl font-black font-mono text-emerald-400 flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>متزامن تماماً</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-2">النسخة: v4.2.0-prod</div>
              </div>
            </div>

            <div className="p-5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-4">
              <h3 className="font-bold text-sm text-slate-200 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C9A227]" />
                <span>نصائح سريعة لإدارة المحتوى (SAP Fiori Best Practices):</span>
              </h3>
              <ul className="text-xs text-slate-400 space-y-2 list-disc list-inside">
                <li>استخدم حقول العناوين الوصفية بدقة لتعزيز ظهور الموقع في محركات البحث (SEO).</li>
                <li>جميع التعديلات تُحفظ مبدئياً كمسودات (Drafts) ولا تظهر للمستخدمين إلا بعد الضغط على "نشر مباشر".</li>
                <li>يمكنك دائماً مراجعة سجل التغييرات والرجوع لأي نسخة سابقة في حال دعت الحاجة.</li>
              </ul>
            </div>
          </div>
        )}

        {activeSubTab === "homepage" && (
          <div className="space-y-5 animate-fadeIn">
            <h3 className="font-bold text-sm text-slate-200 border-b border-[#1E3A8A]/50 pb-3">
              تحرير محتوى الصفحة الرئيسية (Hero & Features)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">عنوان الترويسة الرئيسي (عربي):</label>
                <input
                  type="text"
                  defaultValue="نظام MeDo ERP — الموثوقية المؤسسية لعصر S/4HANA"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs focus:border-[#C9A227] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">عنوان الترويسة الرئيسي (إنجليزي):</label>
                <input
                  type="text"
                  defaultValue="MeDo ERP — Enterprise Reliability for S/4HANA Era"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs focus:border-[#C9A227] focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-400 mb-1.5">الوصف التعريفي (النبذة):</label>
                <textarea
                  rows={3}
                  defaultValue="نظام تخطيط موارد المؤسسات المتكامل المخصص لأسواق الشرق الأوسط، والمصمم خصيصاً على معايير SAP Fiori لتجربة مستخدم فائقة السرعة."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg p-3 text-xs focus:border-[#C9A227] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => showToast("تم حفظ محتوى الصفحة الرئيسية")}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs transition-colors"
              >
                حفظ تعديلات الرئيسية
              </button>
            </div>
          </div>
        )}

        {activeSubTab === "plans" && (
          <div className="space-y-5 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
              <h3 className="font-bold text-sm text-slate-200">إدارة الباقات والأسعار (Subscription Plans)</h3>
              <button
                onClick={() => showToast("تمت إضافة باقة جديدة")}
                className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] text-xs font-bold flex items-center gap-1.5 hover:bg-[#1E3A8A]/40"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة باقة جديدة</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {["الباقة الأساسية", "باقة المنيو / الشركات المتوسطة", "باقة S/4HANA المؤسسية"].map((plan, idx) => (
                <div key={idx} className="p-5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3">
                  <div className="flex justify-between items-center">
                    <h4 className="font-bold text-sm text-[#C9A227]">{plan}</h4>
                    <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 text-[10px] font-bold">نشط</span>
                  </div>
                  <p className="text-xs text-slate-400">تعديل الميزات، السعر، والخصائص المتاحة لهذه الباقة.</p>
                  <button
                    onClick={() => showToast(`تم حفظ تعديلات ${plan}`)}
                    className="w-full min-h-[40px] py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold"
                  >
                    تعديل الباقة
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeSubTab === "pages" && (
          <div className="space-y-5 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
              <h3 className="font-bold text-sm text-slate-200">الصفحات الثابتة (About, Privacy, Terms)</h3>
              <button
                onClick={() => showToast("تم إنشاء صفحة جديدة")}
                className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>إنشاء صفحة جديدة</span>
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[#1E3A8A]/50">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3">عنوان الصفحة</th>
                    <th className="p-3">الرابط (Slug)</th>
                    <th className="p-3">الحالة</th>
                    <th className="p-3">آخر تحديث</th>
                    <th className="p-3 text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {[
                    { title: "من نحن", slug: "about", status: "منشور", date: "2026-12-01" },
                    { title: "سياسة الخصوصية", slug: "privacy", status: "منشور", date: "2026-11-15" },
                    { title: "شروط الاستخدام", slug: "terms", status: "منشور", date: "2026-11-15" },
                  ].map((p, i) => (
                    <tr key={i} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="p-3 font-bold text-slate-100">{p.title}</td>
                      <td className="p-3 font-mono text-[#C9A227]">/{p.slug}</td>
                      <td className="p-3 text-emerald-400">{p.status}</td>
                      <td className="p-3 font-mono text-slate-400">{p.date}</td>
                      <td className="p-3 text-center">
                        <button
                          onClick={() => showToast(`جاري تحرير صفحة ${p.title}`)}
                          className="px-3 py-1 rounded bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:bg-[#1E3A8A]/50 text-xs"
                        >
                          تحرير المحتوى
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSubTab === "blog" && (
          <div className="space-y-5 animate-fadeIn">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
              <h3 className="font-bold text-sm text-slate-200">المدونة ومقالات المعرفة (Blog & Articles)</h3>
              <button
                onClick={() => showToast("تمت إضافة مقال جديد")}
                className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>مقال جديد</span>
              </button>
            </div>
            <div className="p-8 text-center text-slate-400 text-xs bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
              لا توجد مقالات منشورة حالياً. انقر على "مقال جديد" لكتابة أول مقال تسويقي.
            </div>
          </div>
        )}

        {activeSubTab === "announcements" && (
          <div className="space-y-5 animate-fadeIn">
            <h3 className="font-bold text-sm text-slate-200 border-b border-[#1E3A8A]/50 pb-3">
              إعلانات الشريط العلوي (Top Announcement Bar)
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">نص الإعلان (عربي):</label>
                <input
                  type="text"
                  defaultValue="🎉 إطلاق الإصدار 4.2 من نظام MeDo ERP مع دعم S/4HANA الكامل وتحديثات SAP Fiori."
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs focus:border-[#C9A227] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded border-slate-700 bg-[#0A192F] text-[#C9A227]" />
                  <span>تفعيل الشريط العلوي في الموقع</span>
                </label>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => showToast("تم تحديث الإعلان العلوي بنجاح")}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs"
              >
                حفظ وتطبيق الإعلان
              </button>
            </div>
          </div>
        )}

        {activeSubTab === "seo" && (
          <div className="space-y-5 animate-fadeIn">
            <h3 className="font-bold text-sm text-slate-200 border-b border-[#1E3A8A]/50 pb-3">
              إعدادات محركات البحث والـ SEO العامة
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">عنوان الموقع الافتراضي (Meta Title):</label>
                <input
                  type="text"
                  defaultValue="MeDo ERP — نظام تخطيط موارد المؤسسات المتكامل"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5">معرف Google Analytics (Measurement ID):</label>
                <input
                  type="text"
                  defaultValue="G-MEDOERP2026"
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-xs font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => showToast("تم حفظ إعدادات الـ SEO")}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs"
              >
                حفظ إعدادات SEO
              </button>
            </div>
          </div>
        )}

        {activeSubTab === "appearance" && (
          <div className="space-y-5 animate-fadeIn">
            <h3 className="font-bold text-sm text-slate-200 border-b border-[#1E3A8A]/50 pb-3">
              المظهر والهوية البصرية (Branding & Logo)
            </h3>
            <div className="p-6 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-xl bg-[#112240] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] font-black text-xl">
                  MeDo
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-100">شعار المنشأة الحالي</div>
                  <div className="text-xs text-slate-400 mt-0.5">PNG, SVG (الحد الأقصى 2MB)</div>
                </div>
              </div>
              <button
                onClick={() => showToast("تم رفع الشعار الجديد بنجاح")}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold"
              >
                تغيير الشعار
              </button>
            </div>
          </div>
        )}

        {activeSubTab === "analytics" && (
          <div className="space-y-5 animate-fadeIn">
            <h3 className="font-bold text-sm text-slate-200 border-b border-[#1E3A8A]/50 pb-3">
              تحليلات الزوار وأداء الصفحات التسويقية
            </h3>
            <div className="p-8 text-center text-slate-400 text-xs bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50 space-y-2">
              <BarChart3 className="w-8 h-8 text-[#C9A227] mx-auto opacity-80" />
              <div className="font-bold text-slate-200">البيانات الإحصائية نشطة ومربطة بقاعدة البيانات</div>
              <p className="text-slate-400 text-[11px]">يتم تسجيل كافة أحداث الزوار (Page Views & CTAs) لحظياً في جدول `marketing_analytics_events`.</p>
            </div>
          </div>
        )}

        {activeSubTab === "leads" && (
          <div className="space-y-5 animate-fadeIn">
            <h3 className="font-bold text-sm text-slate-200 border-b border-[#1E3A8A]/50 pb-3">
              طلبات التسجيل والاستفسارات الواردة من الموقع
            </h3>
            <div className="overflow-x-auto rounded-xl border border-[#1E3A8A]/50">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-3">اسم العميل / المنشأة</th>
                    <th className="p-3">الهاتف والبريد</th>
                    <th className="p-3">الباقة المطلوبة</th>
                    <th className="p-3">التاريخ</th>
                    <th className="p-3 text-center">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                    <td className="p-3 font-bold text-slate-100">مؤسسة الأفق للتجارة</td>
                    <td className="p-3 text-slate-300 font-mono">0967773586047<br/><span className="text-[10px] text-slate-500">info@alufuq.ye</span></td>
                    <td className="p-3 text-amber-400 font-semibold">باقة S/4HANA المؤسسية</td>
                    <td className="p-3 font-mono text-slate-400">2026-12-05</td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => showToast("تم اعتماد الطلب وإرسال بيانات الدخول")}
                        className="px-3 py-1 rounded bg-[#C9A227] text-[#0A192F] font-bold text-xs"
                      >
                        اعتماد وتفعيل
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeSubTab === "history" && (
          <div className="space-y-5 animate-fadeIn">
            <h3 className="font-bold text-sm text-slate-200 border-b border-[#1E3A8A]/50 pb-3">
              سجل التغييرات ونسخ الاسترجاع (Version History & Rollback)
            </h3>
            <div className="space-y-3">
              {[
                { version: "v4.2.0", author: "المالك (SuperAdmin)", time: "منذ ساعة", status: "نشط حالياً" },
                { version: "v4.1.8", author: "المالك (SuperAdmin)", time: "أمس", status: "أرشيف" },
                { version: "v4.1.5", author: "المالك (SuperAdmin)", time: "قبل 3 أيام", status: "أرشيف" },
              ].map((ver, i) => (
                <div key={i} className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="font-bold text-slate-100 flex items-center gap-2">
                      <span className="font-mono text-[#C9A227]">{ver.version}</span>
                      <span className="text-xs text-slate-400">بواسطة {ver.author}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">{ver.time} • {ver.status}</div>
                  </div>
                  <button
                    onClick={() => showToast(`تمت استعادة النسخة ${ver.version} بنجاح`)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    استعادة هذه النسخة (Rollback)
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
