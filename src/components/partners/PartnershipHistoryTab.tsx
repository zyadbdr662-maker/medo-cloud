import React from "react";
import { Calendar, Coins, TrendingUp, Building, Users, ArrowUpRight, ArrowDownLeft, ShieldCheck, Landmark } from "lucide-react";

export const PartnershipHistoryTab: React.FC = () => {
  return (
    <div className="space-y-8 animate-in fade-in duration-300 text-slate-100" dir="rtl">
      
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl shadow-lg">
        <h2 className="text-xl font-black text-white flex items-center gap-3">
          <Calendar className="w-7 h-7 text-[#C9A227]" />
          السجل التاريخي وتطور رأس المال (Company Timeline)
        </h2>
        <p className="text-sm text-slate-400 mt-2">
          توثيق كامل لمراحل تأسيس الشركة، ضخ رؤوس الأموال، ودخول الشركاء الجدد على مر السنين.
        </p>
      </div>

      <div className="relative border-r-2 border-[#1E3A8A] pr-6 md:pr-8 space-y-8 ml-4 md:ml-6">
        
        {/* 🟢 2022 */}
        <div className="relative">
          <div className="absolute -right-[35px] md:-right-[43px] top-1 w-6 h-6 rounded-full bg-blue-600 border-4 border-[#0A192F] shadow-[0_0_15px_rgba(37,99,235,0.5)]"></div>
          
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 md:p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4 mb-4">
              <div>
                <span className="px-3 py-1 bg-blue-500/20 text-blue-400 text-xs font-bold rounded-lg border border-blue-500/30">السنة الأولى</span>
                <h3 className="text-lg font-black text-white mt-2">التأسيس والانطلاقة (2022)</h3>
                <p className="text-xs text-slate-400">الشركاء المؤسسون: بدر، صالح، علي</p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 block">رأس المال التأسيسي</span>
                <span className="text-xl font-black font-mono text-emerald-400">5,000,000 <span className="text-xs font-normal">ر.ي</span></span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2"><ArrowDownLeft className="w-4 h-4 text-rose-400" /> أوجه الإنفاق والاستثمار:</h4>
                <div className="bg-[#0A192F] rounded-xl p-3 border border-[#1E3A8A]/40 space-y-2 text-xs">
                  <div className="flex justify-between items-center"><span className="text-slate-400">شراء المحل من التاجر (إيجار سابق)</span><span className="font-mono font-bold text-white">2,800,000</span></div>
                  <div className="flex justify-between items-center"><span className="text-slate-400">تجهيزات وأثاث</span><span className="font-mono font-bold text-white">250,000</span></div>
                  <div className="flex justify-between items-center"><span className="text-slate-400">شراء بضاعة أولية</span><span className="font-mono font-bold text-white">2,000,000</span></div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-bold text-slate-300 flex items-center gap-2"><ArrowUpRight className="w-4 h-4 text-emerald-400" /> الإيرادات والأرباح:</h4>
                <div className="bg-[#0A192F] rounded-xl p-3 border border-[#1E3A8A]/40 space-y-2 text-xs">
                  <div className="flex justify-between items-center"><span className="text-slate-400">مبيعات النصف الأول (6 أشهر)</span><span className="font-mono font-bold text-white">700,000</span></div>
                  <div className="flex justify-between items-center"><span className="text-slate-400">مبيعات النصف الثاني (6 أشهر)</span><span className="font-mono font-bold text-white">22,000,000</span></div>
                  <div className="flex justify-between items-center border-t border-[#1E3A8A]/50 pt-2 mt-2">
                    <span className="text-slate-300 font-bold">إجمالي المبيعات السنوية</span>
                    <span className="font-mono font-bold text-emerald-400">22,700,000</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-300 font-bold">صافي الربح التقريبي (10%)</span>
                    <span className="font-mono font-bold text-emerald-400">2,270,000</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 🟡 2023 */}
        <div className="relative">
          <div className="absolute -right-[35px] md:-right-[43px] top-1 w-6 h-6 rounded-full bg-[#C9A227] border-4 border-[#0A192F] shadow-[0_0_15px_rgba(201,162,39,0.5)]"></div>
          
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 md:p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4 mb-4">
              <div>
                <span className="px-3 py-1 bg-amber-500/20 text-amber-400 text-xs font-bold rounded-lg border border-amber-500/30">السنة الثانية</span>
                <h3 className="text-lg font-black text-white mt-2">دخول شريك جديد (2023)</h3>
                <p className="text-xs text-slate-400">انضم شريك جديد لتعزيز السيولة والتوسع</p>
              </div>
            </div>

            <div className="bg-[#0A192F] rounded-xl p-4 border border-amber-500/30">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold"><Users className="w-5 h-5" /></div>
                <div>
                  <h4 className="text-sm font-bold text-white">انضمام الشريك: يونس أحمد عبد الله الدعوس</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    دفع مساهمة نقدية بقيمة <strong className="text-amber-400">25,000 ريال سعودي</strong> (ما يعادل 3,500,000 ريال يمني) لدخول الشراكة.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 🔵 2024 */}
        <div className="relative">
          <div className="absolute -right-[35px] md:-right-[43px] top-1 w-6 h-6 rounded-full bg-teal-600 border-4 border-[#0A192F]"></div>
          
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 md:p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4 mb-4">
              <div>
                <span className="px-3 py-1 bg-teal-500/20 text-teal-400 text-xs font-bold rounded-lg border border-teal-500/30">السنة الثالثة</span>
                <h3 className="text-lg font-black text-white mt-2">مرحلة النمو والتوسع (2024)</h3>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              استمرار العمليات التجارية، تعزيز الأرباح المبقاة، وزيادة حجم المخزون لتلبية الطلب المتزايد في السوق.
            </p>
          </div>
        </div>

        {/* 🔴 2025 */}
        <div className="relative">
          <div className="absolute -right-[35px] md:-right-[43px] top-1 w-6 h-6 rounded-full bg-purple-600 border-4 border-[#0A192F] shadow-[0_0_15px_rgba(168,85,247,0.5)]"></div>
          
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 md:p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4 mb-4">
              <div>
                <span className="px-3 py-1 bg-purple-500/20 text-purple-400 text-xs font-bold rounded-lg border border-purple-500/30">السنة الرابعة</span>
                <h3 className="text-lg font-black text-white mt-2">الشراكة الكبرى والتحول المؤسسي (2025)</h3>
                <p className="text-xs text-slate-400">دخول 5 شركاء جدد وتقييم الشركة</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#0A192F] rounded-xl p-4 border border-purple-500/30 space-y-3">
                <h4 className="text-sm font-bold text-purple-300 flex items-center gap-2"><Coins className="w-4 h-4" /> المساهمات النقدية الجديدة:</h4>
                <ul className="text-xs space-y-2 text-slate-300">
                  <li className="flex justify-between"><span>بكر خالد راشد العسودي</span><span className="font-mono text-white">5,000,000 ر.ي</span></li>
                  <li className="flex justify-between"><span>عائشة سعد علي الهباء</span><span className="font-mono text-white">2,500,000 ر.ي</span></li>
                  <li className="flex justify-between"><span>عثمان عايض صالح زياد</span><span className="font-mono text-white">2,500,000 ر.ي</span></li>
                  <li className="flex justify-between"><span>عوض يحيى ناشر الهباء</span><span className="font-mono text-white">2,500,000 ر.ي</span></li>
                </ul>
              </div>

              <div className="bg-[#0A192F] rounded-xl p-4 border border-[#C9A227]/30 space-y-3">
                <h4 className="text-sm font-bold text-[#C9A227] flex items-center gap-2"><Building className="w-4 h-4" /> المساهمة العينية الكبرى:</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  انضمام الشريك <strong>سليم علي محمد القلمي</strong> بمساهمة عينية (عقار المحل والشقة) بقيمة <strong>5,000,000 ريال يمني</strong>، مع توقيع عقد إيجار سنوي قيمته 400,000 ريال.
                </p>
                <div className="mt-2 text-xs font-bold text-amber-400 bg-amber-950/40 p-2 rounded-lg border border-amber-900/50 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" /> إجمالي رأس المال بعد التقييم: 26,000,000 ر.ي
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
