import React, { useState, useEffect } from "react";
import { Building2, DollarSign, TrendingUp, Wallet, RefreshCw, FileText } from "lucide-react";
import { supabase } from "../lib/supabaseClient";

interface University {
  tenant_slug: string;
  plan_type: string;
  status: string;
  max_points: number;
}

export const MinistryFinancePortal: React.FC = () => {
  const [universities, setUniversities] = useState<University[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUniversities = async () => {
      setLoading(true);
      const { data } = await supabase.from('subscriptions').select('*');
      if (data) setUniversities(data);
      setLoading(false);
    };
    fetchUniversities();
  }, []);

  // حساب الإجماليات (محاكاة للبيانات، يمكنك ربطها بجداول الفواتير لاحقاً)
  const totalUniversities = universities.length;
  const totalRevenue = 5000000; // يمكن جلبها من جدول payments
  const totalExpenses = 2000000; // يمكن جلبها من جدول منصة المالك
  const netBudget = totalRevenue - totalExpenses;

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 shadow-lg flex justify-between items-center">
        <div>
          <h2 className="text-lg font-black text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#C9A227]" />
            بوابة وزارة المالية - الإشراف على الجامعات
          </h2>
          <p className="text-xs text-slate-400 mt-1">متابعة الإيرادات، المصروفات، والميزانيات المعتمدة للجامعات</p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl">
          <p className="text-xs text-slate-400 font-bold mb-1">عدد الجامعات</p>
          <h3 className="text-2xl font-black text-white font-mono">{totalUniversities}</h3>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl">
          <p className="text-xs text-slate-400 font-bold mb-1">إجمالي الإيرادات</p>
          <h3 className="text-2xl font-black text-emerald-400 font-mono">${totalRevenue.toLocaleString()}</h3>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl">
          <p className="text-xs text-slate-400 font-bold mb-1">إجمالي المصروفات</p>
          <h3 className="text-2xl font-black text-rose-400 font-mono">${totalExpenses.toLocaleString()}</h3>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl">
          <p className="text-xs text-slate-400 font-bold mb-1">صافي الميزانية</p>
          <h3 className="text-2xl font-black text-[#C9A227] font-mono">${netBudget.toLocaleString()}</h3>
        </div>
      </div>

      {/* Universities Table */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 bg-[#0A192F] border-b border-[#1E3A8A] flex justify-between items-center">
          <h3 className="font-bold text-white text-sm flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#C9A227]" />
            قائمة الجامعات والميزانيات
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="bg-[#0A192F] text-slate-400 border-b border-[#1E3A8A]">
                <th className="py-3 px-4 font-bold">الجامعة</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
                <th className="py-3 px-4 font-bold">الإيرادات</th>
                <th className="py-3 px-4 font-bold">المصروفات</th>
                <th className="py-3 px-4 font-bold">الميزانية المتبقية</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {loading ? (
                <tr><td colSpan={5} className="text-center py-8 text-slate-400">جاري تحميل البيانات...</td></tr>
              ) : universities.map((uni) => (
                <tr key={uni.tenant_slug} className="hover:bg-[#0A192F]/60">
                  <td className="py-3 px-4 font-bold text-white">{uni.tenant_slug}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-1 rounded text-[10px] font-bold border ${uni.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-rose-500/10 text-rose-400 border-rose-500/30'}`}>
                      {uni.status === 'ACTIVE' ? 'نشطة' : 'موقوفة'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-emerald-400">$100,000</td>
                  <td className="py-3 px-4 font-mono text-rose-400">$40,000</td>
                  <td className="py-3 px-4 font-mono text-[#C9A227] font-bold">$60,000</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
