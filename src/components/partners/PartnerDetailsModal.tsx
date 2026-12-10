import React, { useState } from "react";
import {
  X,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Percent,
  Coins,
  Shield,
  FileText,
  CreditCard,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Clock,
  Printer,
  Building,
} from "lucide-react";
import {
  Partner,
  PartnerContribution,
  ProfitDistribution,
  PartnerWithdrawal,
  CurrencyCode,
} from "../../types/erp";
import { formatMoney } from "../../services/erpStorage";

interface PartnerDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  partner: Partner | null;
  contributions: PartnerContribution[];
  profitDistributions: ProfitDistribution[];
  withdrawals: PartnerWithdrawal[];
  displayCurrency: CurrencyCode;
  onOpenAddContribution: (partnerId: string) => void;
  onOpenAddWithdrawal: (partnerId: string) => void;
  onOpenStatement: (partnerId: string) => void;
  onEditPartner: (partner: Partner) => void;
}

export const PartnerDetailsModal: React.FC<PartnerDetailsModalProps> = ({
  isOpen,
  onClose,
  partner,
  contributions,
  profitDistributions,
  withdrawals,
  displayCurrency,
  onOpenAddContribution,
  onOpenAddWithdrawal,
  onOpenStatement,
  onEditPartner,
}) => {
  const [activeTab, setActiveTab] = useState<"SUMMARY" | "CONTRIBUTIONS" | "PROFITS" | "WITHDRAWALS">("SUMMARY");

  if (!isOpen || !partner) return null;

  const partnerContribs = contributions.filter((c) => c.partnerId === partner.id);
  const partnerWithdrawals = withdrawals.filter((w) => w.partnerId === partner.id);

  // Extract profit shares for this partner
  const partnerProfits: {
    distributionId: string;
    fiscalYear: number;
    distributionDate: string;
    profitAmount: number;
    status: string;
    paidDate?: string;
  }[] = [];

  profitDistributions.forEach((dist) => {
    const share = dist.shares.find((s) => s.partnerId === partner.id);
    if (share) {
      partnerProfits.push({
        distributionId: dist.id,
        fiscalYear: dist.fiscalYear,
        distributionDate: dist.distributionDate,
        profitAmount: share.profitAmount,
        status: share.status,
        paidDate: share.paidDate,
      });
    }
  });

  const totalContributions = partnerContribs.reduce((sum, c) => sum + c.amount, 0);
  const totalProfits = partnerProfits.reduce((sum, p) => sum + p.profitAmount, 0);
  const totalWithdrawals = partnerWithdrawals.reduce((sum, w) => sum + w.amount, 0);
  const currentNetBalance = partner.paidCapital + totalProfits - totalWithdrawals;

  const getPartnerTypeBadge = (type: string) => {
    switch (type) {
      case "MAIN":
        return <span className="px-2.5 py-1 text-[11px] rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold whitespace-nowrap">شريك رئيسي ومؤسس</span>;
      case "GENERAL":
        return <span className="px-2.5 py-1 text-[11px] rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold whitespace-nowrap">شريك متضامن / عادي</span>;
      case "LIMITED":
        return <span className="px-2.5 py-1 text-[11px] rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/40 font-bold whitespace-nowrap">شريك موصي</span>;
      case "WORKING":
        return <span className="px-2.5 py-1 text-[11px] rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold whitespace-nowrap">شريك عامل</span>;
      case "SILENT":
        return <span className="px-2.5 py-1 text-[11px] rounded-full bg-slate-500/20 text-slate-300 border border-slate-500/40 font-bold whitespace-nowrap">شريك صامت (مستثمر)</span>;
      default:
        return <span className="px-2.5 py-1 text-[11px] rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/40 font-bold whitespace-nowrap">مساهم</span>;
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-5xl overflow-hidden shadow-2xl flex flex-col my-8 max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 md:p-6 border-b border-[#1E3A8A] bg-[#0A192F] flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-xl shrink-0">
              {partner.name.substring(0, 1)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg md:text-xl font-black text-white">{partner.name}</h2>
                {getPartnerTypeBadge(partner.partnerType)}
                {partner.isActive ? (
                  <span className="px-2 py-0.5 text-[10px] rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 whitespace-nowrap">نشط ✅</span>
                ) : (
                  <span className="px-2 py-0.5 text-[10px] rounded bg-rose-500/10 text-rose-400 border border-rose-500/30 whitespace-nowrap">معلق ⏸️</span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                <span>{partner.nameEn || "Partner"}</span>
                <span>•</span>
                <span>تاريخ الانضمام: {partner.joinDate}</span>
                <span>•</span>
                <span className="font-bold text-emerald-400">الحصة: {partner.sharePercentage}%</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              onClick={() => onEditPartner(partner)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-[#1E3A8A]/50 hover:bg-[#1E3A8A] transition-colors whitespace-nowrap"
            >
              تعديل البيانات
            </button>
            <button
              onClick={() => onOpenStatement(partner.id)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors shadow-md flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>كشف الحساب</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-[#1E3A8A] rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation (Scrollable on Mobile) */}
        <div className="flex border-b border-[#1E3A8A] bg-[#0A192F] px-2 md:px-6 gap-1 md:gap-2 pt-2 overflow-x-auto shrink-0">
          <button
            onClick={() => setActiveTab("SUMMARY")}
            className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === "SUMMARY" ? "border-blue-500 text-blue-400" : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <User className="w-4 h-4" />
            <span>نظرة عامة</span>
          </button>
          <button
            onClick={() => setActiveTab("CONTRIBUTIONS")}
            className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === "CONTRIBUTIONS" ? "border-blue-500 text-blue-400" : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>المساهمات ({partnerContribs.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("PROFITS")}
            className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === "PROFITS" ? "border-blue-500 text-blue-400" : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>الأرباح الموزعة ({partnerProfits.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("WITHDRAWALS")}
            className={`pb-3 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
              activeTab === "WITHDRAWALS" ? "border-blue-500 text-blue-400" : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <ArrowDownLeft className="w-4 h-4" />
            <span>المسحوبات ({partnerWithdrawals.length})</span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="p-4 md:p-6 overflow-y-auto flex-1 space-y-6">
          {activeTab === "SUMMARY" && (
            <div className="space-y-6">
              {/* Top Financial Stat Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                <div className="p-3 md:p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-[11px] text-slate-400 block mb-1">نسبة الملكية</span>
                  <span className="text-lg md:text-2xl font-black text-blue-400 font-mono">{partner.sharePercentage}%</span>
                  <span className="text-[10px] text-slate-500 block mt-1">من إجمالي رأس المال</span>
                </div>

                <div className="p-3 md:p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-[11px] text-slate-400 block mb-1">رأس المال المكتتب</span>
                  <span className="text-sm md:text-lg font-black text-white font-mono">{formatMoney(partner.capitalAmount, displayCurrency)}</span>
                  <span className="text-[10px] text-emerald-400 block mt-1">مدفوع: {formatMoney(partner.paidCapital, displayCurrency)}</span>
                </div>

                <div className="p-3 md:p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-[11px] text-slate-400 block mb-1">إجمالي الأرباح</span>
                  <span className="text-sm md:text-lg font-black text-emerald-400 font-mono">{formatMoney(totalProfits, displayCurrency)}</span>
                  <span className="text-[10px] text-slate-500 block mt-1">مستحقات معتمدة ومسددة</span>
                </div>

                <div className="p-3 md:p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50">
                  <span className="text-[11px] text-slate-400 block mb-1">الرصيد الجاري الحالي</span>
                  <span className={`text-sm md:text-lg font-black font-mono ${currentNetBalance >= 0 ? "text-teal-400" : "text-rose-400"}`}>{formatMoney(currentNetBalance, displayCurrency)}</span>
                  <span className="text-[10px] text-slate-500 block mt-1">رأس المال + الأرباح - المسحوبات</span>
                </div>
              </div>

              {/* Personal & Legal Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                <div className="p-4 md:p-5 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3">
                  <h3 className="text-sm font-bold text-white border-b border-[#1E3A8A] pb-2 flex items-center gap-2">
                    <User className="w-4 h-4 text-blue-400" />
                    <span>البيانات الشخصية وجهات الاتصال</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-y-3 text-xs">
                    <div>
                      <span className="text-slate-500 block mb-0.5">رقم الهوية:</span>
                      <span className="text-slate-200 font-mono">{partner.idNumber || "غير محدد"}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block mb-0.5">رقم الجوال:</span>
                      <span className="text-slate-200 font-mono" dir="ltr">{partner.phone || "غير محدد"}</span>
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <span className="text-slate-500 block mb-0.5">البريد الإلكتروني:</span>
                      <span className="text-slate-200 font-mono text-[10px] md:text-xs" dir="ltr">{partner.email || "غير محدد"}</span>
                    </div>
                    <div className="col-span-2 md:col-span-1">
                      <span className="text-slate-500 block mb-0.5">العنوان:</span>
                      <span className="text-slate-200">{partner.address || "غير محدد"}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 md:p-5 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3">
                  <h3 className="text-sm font-bold text-white border-b border-[#1E3A8A] pb-2 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-blue-400" />
                    <span>الشروط والمسؤولية القانونية</span>
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed min-h-[40px]">
                    {partner.notes || "لا توجد شروط خاصة إضافية مسجلة لهذا الشريك."}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => onOpenAddContribution(partner.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-300 hover:text-emerald-200 bg-emerald-950/50 border border-emerald-700/50 flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>مساهمة جديدة</span>
                    </button>
                    <button
                      onClick={() => onOpenAddWithdrawal(partner.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-amber-300 hover:text-amber-200 bg-amber-950/50 border border-amber-700/50 flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>تسجيل مسحوبات</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "CONTRIBUTIONS" && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">سجل مساهمات الشريك وحصص رأس المال</h3>
                  <p className="text-xs text-slate-400">إجمالي المساهمات: {formatMoney(totalContributions, displayCurrency)}</p>
                </div>
                <button
                  onClick={() => onOpenAddContribution(partner.id)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 transition-colors flex items-center gap-2 shadow-md self-start md:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مساهمة</span>
                </button>
              </div>

              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-hidden bg-[#0A192F] overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[600px]">
                  <thead className="bg-[#112240] border-b border-[#1E3A8A]/50 text-slate-400">
                    <tr>
                      <th className="p-3 whitespace-nowrap">التاريخ</th>
                      <th className="p-3 whitespace-nowrap">نوع المساهمة</th>
                      <th className="p-3 whitespace-nowrap">المبلغ</th>
                      <th className="p-3 whitespace-nowrap">الحساب</th>
                      <th className="p-3 whitespace-nowrap">البيان</th>
                      <th className="p-3 whitespace-nowrap">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-300">
                    {partnerContribs.length === 0 ? (
                      <tr><td colSpan={6} className="p-6 text-center text-slate-500">لا توجد مساهمات مسجلة بعد</td></tr>
                    ) : (
                      partnerContribs.map((c) => (
                        <tr key={c.id} className="hover:bg-[#112240]/50">
                          <td className="p-3 font-mono text-slate-400 whitespace-nowrap">{c.date}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px]">
                              {c.contributionType === "CASH" ? "نقدية" : "عينية"}
                            </span>
                          </td>
                          <td className="p-3 font-bold font-mono text-emerald-400 whitespace-nowrap">{formatMoney(c.amount, displayCurrency)}</td>
                          <td className="p-3 font-mono text-slate-400 whitespace-nowrap">{c.referenceAccount || "110101"}</td>
                          <td className="p-3 text-slate-200">{c.description}</td>
                          <td className="p-3 text-emerald-400 font-bold whitespace-nowrap flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> مسددة</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "PROFITS" && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-white">الأرباح الموزعة والمستحقة للشريك</h3>
                <p className="text-xs text-slate-400">إجمالي الأرباح المقررة: {formatMoney(totalProfits, displayCurrency)}</p>
              </div>

              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-hidden bg-[#0A192F] overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[600px]">
                  <thead className="bg-[#112240] border-b border-[#1E3A8A]/50 text-slate-400">
                    <tr>
                      <th className="p-3 whitespace-nowrap">السنة المالية</th>
                      <th className="p-3 whitespace-nowrap">تاريخ الاعتماد</th>
                      <th className="p-3 whitespace-nowrap">حصة الشريك</th>
                      <th className="p-3 whitespace-nowrap">الحالة</th>
                      <th className="p-3 whitespace-nowrap">تاريخ الصرف</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-300">
                    {partnerProfits.length === 0 ? (
                      <tr><td colSpan={5} className="p-6 text-center text-slate-500">لا توجد توزيعات أرباح مسجلة</td></tr>
                    ) : (
                      partnerProfits.map((p, idx) => (
                        <tr key={idx} className="hover:bg-[#112240]/50">
                          <td className="p-3 font-bold text-white whitespace-nowrap">سنة {p.fiscalYear}</td>
                          <td className="p-3 font-mono text-slate-400 whitespace-nowrap">{p.distributionDate}</td>
                          <td className="p-3 font-bold font-mono text-emerald-400 text-sm whitespace-nowrap">{formatMoney(p.profitAmount, displayCurrency)}</td>
                          <td className="p-3 whitespace-nowrap">
                            {p.status === "PAID" ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold">تم الصرف ✅</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold">قيد الصرف ⏳</span>
                            )}
                          </td>
                          <td className="p-3 font-mono text-slate-400 whitespace-nowrap">{p.paidDate || "قيد التسوية"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === "WITHDRAWALS" && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-white">سجل المسحوبات الشخصية للشريك</h3>
                  <p className="text-xs text-slate-400">إجمالي المسحوبات: {formatMoney(totalWithdrawals, displayCurrency)}</p>
                </div>
                <button
                  onClick={() => onOpenAddWithdrawal(partner.id)}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-500 transition-colors flex items-center gap-2 shadow-md self-start md:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  <span>تسجيل سحب</span>
                </button>
              </div>

              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-hidden bg-[#0A192F] overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[600px]">
                  <thead className="bg-[#112240] border-b border-[#1E3A8A]/50 text-slate-400">
                    <tr>
                      <th className="p-3 whitespace-nowrap">التاريخ</th>
                      <th className="p-3 whitespace-nowrap">طريقة الصرف</th>
                      <th className="p-3 whitespace-nowrap">المبلغ</th>
                      <th className="p-3 whitespace-nowrap">البيان</th>
                      <th className="p-3 whitespace-nowrap">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-300">
                    {partnerWithdrawals.length === 0 ? (
                      <tr><td colSpan={5} className="p-6 text-center text-slate-500">لا توجد مسحوبات مسجلة</td></tr>
                    ) : (
                      partnerWithdrawals.map((w) => (
                        <tr key={w.id} className="hover:bg-[#112240]/50">
                          <td className="p-3 font-mono text-slate-400 whitespace-nowrap">{w.date}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[11px]">
                              {w.paymentMethod === "CASH" ? "نقداً" : "بنكي"}
                            </span>
                          </td>
                          <td className="p-3 font-bold font-mono text-amber-400 whitespace-nowrap">{formatMoney(w.amount, displayCurrency)}</td>
                          <td className="p-3 text-slate-200">{w.description}</td>
                          <td className="p-3 text-emerald-400 font-bold whitespace-nowrap">مصروف ✅</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
