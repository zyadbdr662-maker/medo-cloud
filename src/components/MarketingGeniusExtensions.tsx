import React from "react";
import { Sparkles, Calendar, DollarSign, Download, Share2, Mail, CheckCircle2 } from "lucide-react";

export const MarketingGeniusExtensions: React.FC = () => {
  const [toast, setToast] = React.useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  return (
    <div className="space-y-6 text-slate-100 animate-fadeIn">
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 p-4 rounded-xl bg-emerald-950 border border-emerald-600/60 text-emerald-100 shadow-2xl flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="font-bold text-xs">{toast}</span>
        </div>
      )}

      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-6 shadow-xl space-y-4">
        <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#C9A227]" />
          <span>الإضافات العبقرية المتقدمة لنظام التسويق (Genius Extensions)</span>
        </h3>
        <p className="text-xs text-slate-400">
          أدوات ذكية متكاملة لزيادة معدلات التحويل وإدارة الحملات التسويقية بكفاءة مؤسسية.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
          <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3">
            <div className="flex items-center gap-2.5 text-[#C9A227] font-bold text-xs">
              <Calendar className="w-4 h-4" />
              <span>جدولة النشر التلقائي (Scheduled Publish)</span>
            </div>
            <p className="text-[11px] text-slate-400">جدولة تحديثات المحتوى والباقات لتنشر تلقائياً في تواريخ محددة.</p>
            <button
              onClick={() => showToast("تم تفعيل جدول النشر التلقائي بنجاح")}
              className="w-full min-h-[40px] py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold"
            >
              إدارة الجدولة
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3">
            <div className="flex items-center gap-2.5 text-emerald-400 font-bold text-xs">
              <Download className="w-4 h-4" />
              <span>تصدير تقارير الزوار (CSV / PDF)</span>
            </div>
            <p className="text-[11px] text-slate-400">تصدير إحصائيات الزيارات وطلبات التسجيل كتقارير رسمية جاهزة للطباعة.</p>
            <button
              onClick={() => showToast("جاري تحميل تقرير الزوار بصيغة CSV...")}
              className="w-full min-h-[40px] py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold"
            >
              تصدير الآن
            </button>
          </div>

          <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3">
            <div className="flex items-center gap-2.5 text-sky-400 font-bold text-xs">
              <Mail className="w-4 h-4" />
              <span>قوالب البريد الإلكتروني التلقائية</span>
            </div>
            <p className="text-[11px] text-slate-400">تخصيص رسائل الترحيب وإشعارات الاعتماد التلقائية للعملاء الجدد.</p>
            <button
              onClick={() => showToast("تم فتح محرر قوالب البريد")}
              className="w-full min-h-[40px] py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold"
            >
              تعديل القوالب
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
