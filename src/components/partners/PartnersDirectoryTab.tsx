import React, { useState } from "react";
import {
  Users, Plus, Search, Filter, Coins, Percent, FileSpreadsheet,
  Printer, ChevronRight, MoreVertical, CheckCircle2, AlertTriangle,
  ArrowUpRight, CreditCard, Eye, Edit, Trash2, FileText,
  ShieldCheck, Home, Briefcase
} from "lucide-react";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import {
  Partner, PartnerContribution, ProfitDistribution, PartnerWithdrawal, CurrencyCode,
} from "../../types/erp";
import { formatMoney } from "../../services/erpStorage";

interface PartnersDirectoryTabProps {
  partners: Partner[];
  contributions: PartnerContribution[];
  profitDistributions: ProfitDistribution[];
  withdrawals: PartnerWithdrawal[];
  displayCurrency: CurrencyCode;
  onOpenAddPartner: () => void;
  onSelectPartner: (partner: Partner) => void;
  onOpenStatement: (partnerId: string) => void;
  onOpenAddContribution: (partnerId: string) => void;
  onOpenAddWithdrawal: (partnerId: string) => void;
  onEditPartner: (partner: Partner) => void;
  onDeletePartner: (partnerId: string) => void;
  onGoToProfits: () => void;
}

export const PartnersDirectoryTab: React.FC<PartnersDirectoryTabProps> = ({
  partners, contributions, profitDistributions, withdrawals, displayCurrency,
  onOpenAddPartner, onSelectPartner, onOpenStatement, onOpenAddContribution,
  onOpenAddWithdrawal, onEditPartner, onDeletePartner, onGoToProfits,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");

  // Summary Metrics
  const totalCapital = partners.reduce((sum, p) => sum + p.capitalAmount, 0);
  const totalPaidCapital = partners.reduce((sum, p) => sum + p.paidCapital, 0);
  const totalShares = Number(partners.reduce((sum, p) => sum + p.sharePercentage, 0).toFixed(2));
  const totalProfitsDistributed = profitDistributions.reduce((sum, d) => sum + d.distributableAmount, 0);

  // Filter partners
  const filteredPartners = partners.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.nameEn && p.nameEn.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.phone && p.phone.includes(searchTerm)) ||
      (p.idNumber && p.idNumber.includes(searchTerm));

    const matchesType = typeFilter === "ALL" || p.partnerType === typeFilter;
    return matchesSearch && matchesType;
  });

  const getPartnerTypeBadge = (type: string, role?: string) => {
    // 🟢 إضافة whitespace-nowrap لمنع النص من التكسر عمودياً
    const baseClass = "inline-flex items-center gap-1 px-2.5 py-1 text-[11px] rounded-md font-bold whitespace-nowrap shrink-0 border";
    
    if (role === "MANAGING") {
      return <span className={`${baseClass} bg-[#C9A227]/15 text-[#C9A227] border-[#C9A227]/40`}><ShieldCheck className="w-3.5 h-3.5 flex-shrink-0"/> شريك مدير</span>;
    }
    switch (type) {
      case "MAIN": return <span className={`${baseClass} bg-amber-500/15 text-amber-400 border-amber-500/40`}>شريك رئيسي</span>;
      case "GENERAL": return <span className={`${baseClass} bg-emerald-500/15 text-emerald-400 border-emerald-500/40`}>شريك عادي / متضامن</span>;
      case "LIMITED": return <span className={`${baseClass} bg-sky-500/15 text-sky-400 border-sky-500/40`}>شريك موصي</span>;
      case "WORKING": return <span className={`${baseClass} bg-sky-500/15 text-sky-300 border-sky-500/40`}>شريك عامل</span>;
      case "SILENT": return <span className={`${baseClass} bg-[#0A192F] text-slate-300 border-[#1E3A8A]/50`}>شريك صامت</span>;
      default: return <span className={`${baseClass} bg-emerald-500/15 text-emerald-300 border-emerald-500/40`}>مساهم</span>;
    }
  };

  const colors = ["bg-blue-500", "bg-teal-500", "bg-amber-500", "bg-indigo-500", "bg-rose-500", "bg-emerald-500"];

  return (
    <div className="space-y-6 animate-in fade-in" dir="rtl">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">إجمالي رأس المال</span>
            <Coins className="w-4 h-4 text-[#C9A227]" />
          </div>
          <div className="text-xl font-black text-white font-mono tabular-nums">
            {formatMoney(totalCapital, displayCurrency)}
          </div>
          <div className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1 font-mono tabular-nums">
            <span>المدفوع: {formatMoney(totalPaidCapital, displayCurrency)}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">عدد الشركاء المعتمدين</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-xl font-black text-white font-mono tabular-nums">
            {partners.length} <span className="text-xs font-normal text-slate-400">شركاء</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1 truncate">
            {TenantIsolationService.getActiveTenantDetails()?.nameAr || "مجموعة بن زياد"}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">إجمالي الحصص المكتتبة</span>
            <Percent className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-xl font-black text-white font-mono tabular-nums">
            {totalShares}%
          </div>
          <div className={`text-[11px] mt-1 font-mono tabular-nums ${totalShares === 100 ? "text-emerald-400" : "text-amber-400"}`}>
            {totalShares === 100 ? "مكتملة بنسبة 100%" : `متاح للاكتتاب: ${100 - totalShares}%`}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">إجمالي الأرباح الموزعة</span>
            <ArrowUpRight className="w-4 h-4 text-emerald-400" />
          </div>
          <div className={`text-xl font-black font-mono tabular-nums ${totalProfitsDistributed < 0 ? "text-rose-400" : "text-emerald-400"}`}>
            {formatMoney(totalProfitsDistributed, displayCurrency)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            وفق القرارات المعتمدة للجمعية
          </div>
        </div>
      </div>

      {/* Visual Ownership Bar */}
      <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-200">هيكل الملكية ورأس المال (Visual Equity Distribution):</span>
          <span className="font-mono text-emerald-400 font-bold">{totalShares}% مكتمل</span>
        </div>

        <div className="h-4 w-full bg-[#0A192F] rounded-full overflow-hidden flex p-0.5 border border-[#1E3A8A]/50 gap-0.5">
          {partners.map((p, idx) => (
            <div
              key={p.id}
              style={{ width: `${p.sharePercentage}%` }}
              title={`${p.name}: ${p.sharePercentage}%`}
              className={`h-full ${colors[idx % colors.length]} rounded-sm transition-all hover:opacity-90 cursor-pointer`}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
          {partners.map((p, idx) => (
            <div key={p.id} className="flex items-center gap-1.5">
              <span className={`w-3 h-3 rounded-full ${colors[idx % colors.length]}`} />
              <span className="text-slate-200 font-medium">{p.name}</span>
              <span className="font-mono font-bold text-slate-400">({p.sharePercentage}%)</span>
            </div>
          ))}
        </div>
      </div>

      {/* Search, Filter, and Action Bar */}
      <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-lg shadow-black/20">
        <div className="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-3 w-full">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالاسم، رقم الهاتف، أو الهوية..."
              className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg pr-9 pl-3 text-xs text-slate-200 placeholder-slate-400 focus:outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-[#C9A227] shrink-0" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full sm:w-auto h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 focus:outline-none transition-colors"
            >
              <option value="ALL">جميع أنواع الشركاء</option>
              <option value="MAIN">شريك رئيسي</option>
              <option value="GENERAL">شريك عادي / متضامن</option>
              <option value="LIMITED">شريك موصي</option>
              <option value="WORKING">شريك عامل</option>
              <option value="SILENT">شريك صامت</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
          <button
            onClick={onGoToProfits}
            className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-[#C9A227] hover:text-[#0A192F] bg-[#0A192F] border border-[#C9A227]/50 hover:bg-[#C9A227] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Coins className="w-3.5 h-3.5 shrink-0" />
            <span>توزيع أرباح</span>
          </button>

          <button
            onClick={onOpenAddPartner}
            className="min-h-[40px] px-3 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>إضافة شريك جديد</span>
          </button>
        </div>
      </div>

      {/* Partners Table */}
      <div className="border border-[#1E3A8A]/50 rounded-xl bg-[#112240] shadow-lg shadow-black/20 overflow-x-auto">
        <table className="w-full text-right text-xs min-w-[1000px]">
          <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
            <tr>
              <th className="py-3 px-4 whitespace-nowrap">#</th>
              <th className="py-3 px-4 whitespace-nowrap">اسم الشريك</th>
              <th className="py-3 px-4 whitespace-nowrap">نوع الشريك / الصلاحية</th>
              <th className="py-3 px-4 whitespace-nowrap">نوع المساهمة</th>
              <th className="py-3 px-4 whitespace-nowrap">نسبة الحصة</th>
              <th className="py-3 px-4 whitespace-nowrap">رأس المال / علاوة الإصدار</th>
              <th className="py-3 px-4 whitespace-nowrap">أجر الإدارة</th>
              <th className="py-3 px-4 text-center whitespace-nowrap">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
            {filteredPartners.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  لا توجد نتائج مطابقة لخيارات البحث
                </td>
              </tr>
            ) : (
              filteredPartners.map((p, idx) => (
                <tr key={p.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                  <td className="p-3.5 font-mono text-slate-400">{idx + 1}</td>
                  
                  {/* الاسم */}
                  <td className="p-3.5">
                    <button onClick={() => onSelectPartner(p)} className="text-right hover:text-[#C9A227] transition-colors group cursor-pointer">
                      <div className="font-bold text-slate-100 group-hover:text-[#C9A227] flex items-center gap-1.5 whitespace-nowrap">
                        {p.name}
                        {p.partnerRole === "MANAGING" && (
                          <span title="شريك مدير" className="inline-flex shrink-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                          </span>
                        )}
                      </div>
                      {p.nameEn && <div className="text-[11px] text-slate-400 font-sans mt-0.5" dir="ltr">{p.nameEn}</div>}
                    </button>
                  </td>

                  {/* النوع */}
                  <td className="p-3.5">{getPartnerTypeBadge(p.partnerType, p.partnerRole)}</td>

                  {/* نوع المساهمة */}
                  <td className="p-3.5 whitespace-nowrap">
                    {p.contributionType === "IN_KIND" || p.contributionType === "REAL_ESTATE" ? (
                      <span className="text-amber-400 font-bold inline-flex items-center gap-1"><Home className="w-3.5 h-3.5"/> عينية</span>
                    ) : (
                      <span className="text-slate-300 inline-flex items-center gap-1"><Coins className="w-3.5 h-3.5"/> نقدية</span>
                    )}
                  </td>

                  {/* الحصة */}
                  <td className="p-3.5 whitespace-nowrap">
                    <span className="font-mono tabular-nums font-bold text-[#C9A227] text-sm">{p.sharePercentage}%</span>
                  </td>

                  {/* رأس المال والعلاوة */}
                  <td className="p-3.5 whitespace-nowrap">
                    <div className={`font-mono tabular-nums font-bold ${p.capitalAmount < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(p.capitalAmount, displayCurrency)}</div>
                    {(p.sharePremium || 0) > 0 && (
                      <div className="text-[10px] font-mono tabular-nums text-amber-400 mt-0.5">+ علاوة: {formatMoney(p.sharePremium || 0, displayCurrency)}</div>
                    )}
                  </td>

                  {/* أجر الإدارة */}
                  <td className="p-3.5 whitespace-nowrap">
                    {p.partnerRole === "MANAGING" && (p.managementSalary || 0) > 0 ? (
                      <span className="font-mono tabular-nums text-emerald-400 font-bold">{formatMoney(p.managementSalary || 0, displayCurrency)}</span>
                    ) : (
                      <span className="text-slate-400">-</span>
                    )}
                  </td>

                  {/* الإجراءات */}
                  <td className="p-3.5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button onClick={() => onSelectPartner(p)} title="تفاصيل الشريك" className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#1E3A8A]/50 transition-colors cursor-pointer">
                        <Eye className="w-4 h-4" />
                      </button>
                      <button onClick={() => onOpenStatement(p.id)} title="كشف حساب" className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15 transition-colors cursor-pointer">
                        <FileText className="w-4 h-4" />
                      </button>
                      <button onClick={() => onOpenAddContribution(p.id)} title="إضافة مساهمة" className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-sky-400 hover:text-sky-300 hover:bg-sky-500/15 transition-colors cursor-pointer">
                        <Coins className="w-4 h-4" />
                      </button>
                      <button onClick={() => onOpenAddWithdrawal(p.id)} title="تسجيل مسحوبات" className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-amber-400 hover:text-amber-300 hover:bg-amber-500/15 transition-colors cursor-pointer">
                        <CreditCard className="w-4 h-4" />
                      </button>
                      <button onClick={() => onEditPartner(p)} title="تعديل" className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-[#1E3A8A]/50 transition-colors cursor-pointer">
                        <Edit className="w-4 h-4" />
                      </button>
                      <button onClick={() => onDeletePartner(p.id)} title="حذف" className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot className="bg-[#0A192F] border-t border-[#1E3A8A]/50 font-bold text-xs">
            <tr>
              <td colSpan={4} className="p-3.5 text-slate-200 text-left">الإجماليات:</td>
              <td className="p-3.5 font-mono tabular-nums text-[#C9A227]">{totalShares}%</td>
              <td className="p-3.5 font-mono tabular-nums text-emerald-400">{formatMoney(totalCapital, displayCurrency)}</td>
              <td colSpan={2}></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
