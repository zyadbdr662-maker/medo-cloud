import React, { useState } from "react";
import {
  Coins, Percent, Calendar, CheckCircle2, Clock, Printer,
  FileSpreadsheet, Send, AlertCircle, Plus, ShieldCheck, MinusCircle
} from "lucide-react";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import {
  Partner, ProfitDistribution, CurrencyCode, PartnerWithdrawal
} from "../../types/erp";
import { formatMoney } from "../../services/erpStorage";
import { soundService } from "../../services/notificationSoundService";
import { universalPrint } from "../../utils/printHelper";

interface ProfitDistributionTabProps {
  partners: Partner[];
  distributions: ProfitDistribution[];
  withdrawals: PartnerWithdrawal[];
  displayCurrency: CurrencyCode;
  onSaveDistribution: (newDist: ProfitDistribution, autoPostJournal: boolean) => void;
  onMarkSharePaid: (distId: string, partnerId: string) => void;
}

export const ProfitDistributionTab: React.FC<ProfitDistributionTabProps> = ({
  partners,
  distributions,
  withdrawals = [],
  displayCurrency,
  onSaveDistribution,
  onMarkSharePaid,
}) => {
  const [fiscalYear, setFiscalYear] = useState<number>(new Date().getFullYear());
  const [totalProfit, setTotalProfit] = useState<number>(10000000);
  const [reservedPercentage, setReservedPercentage] = useState<number>(20);
  const [notes, setNotes] = useState("توزيع الأرباح السنوية المعتمدة بقرار مجلس الإدارة والجمعية العمومية");
  const [showNewDistForm, setShowNewDistForm] = useState(false);
  const [selectedDistForPrint, setSelectedDistForPrint] = useState<ProfitDistribution | null>(null);

  // Math
  const reservedAmount = (totalProfit * reservedPercentage) / 100;
  const distributableAmount = Math.max(0, totalProfit - reservedAmount);

  // Active partners calculation
  const activePartners = partners.filter((p) => p.isActive);
  const totalShares = Number(activePartners.reduce((s, p) => s + p.sharePercentage, 0).toFixed(2));

  const handleApproveAndPost = () => {
    if (distributableAmount <= 0) {
      alert("يرجى إدخال مبلغ أرباح صحيح قابل للتوزيع");
      return;
    }

    const shares = activePartners.map((p) => {
      // حساب حصة الربح الأساسية
      const rawProfitShare = Math.round((distributableAmount * p.sharePercentage) / 100);
      
      // حساب إجمالي المسحوبات الشخصية للشريك
      const partnerTotalWithdrawals = withdrawals
        .filter((w) => w.partnerId === p.id)
        .reduce((sum, w) => sum + w.amount, 0);

      // الصافي المستحق = الحصة - المسحوبات
      const netPayable = Math.max(0, rawProfitShare - partnerTotalWithdrawals);

      return {
        partnerId: p.id,
        partnerName: p.name,
        sharePercentage: p.sharePercentage,
        profitAmount: netPayable, // نضع الصافي هنا لكي يعتمده النظام
        status: "PENDING" as const,
        notes: partnerTotalWithdrawals > 0 
          ? `الربح الأصلي: ${rawProfitShare.toLocaleString()} - مسحوبات: ${partnerTotalWithdrawals.toLocaleString()}`
          : `حصة الأرباح السنوية لسنة ${fiscalYear}`,
      };
    });

    const newDist: ProfitDistribution = {
      id: `pdist-${fiscalYear}-${Date.now().toString().slice(-4)}`,
      fiscalYear,
      totalProfit,
      reservedPercentage,
      reservedAmount,
      distributableAmount,
      distributionDate: new Date().toISOString().split("T")[0],
      status: "APPROVED",
      createdBy: "الأستاذ بدر عايض محمد",
      notes: notes.trim(),
      shares,
    };

    onSaveDistribution(newDist, true);
    soundService.playSound("ROYAL_BANK_CHIME");
    setShowNewDistForm(false);
  };

  const handleExportCSV = (dist: ProfitDistribution) => {
    const headers = "اسم الشريك,نسبة الحصة,الصافي المستحق (ريال),الحالة,ملاحظات\n";
    const rows = dist.shares
      .map(
        (s) =>
          `"${s.partnerName}","${s.sharePercentage}%","${s.profitAmount}","${s.status === "PAID" ? "مدفوع" : "معتمد"}","${s.notes || ""}"`
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `توزيع_أرباح_سنة_${dist.fiscalYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSendWhatsApp = (partner: Partner, amount: number, year: number) => {
    const phone = partner.phone?.replace(/[^0-9]/g, "");
    if (!phone) {
      alert("لا يوجد رقم هاتف مسجل لهذا الشريك");
      return;
    }
    const msg = encodeURIComponent(
      `السلام عليكم ورحمة الله وبركاته،\nالأستاذ الشريك المحترم / ${partner.name}\n\nنود إحاطتكم بأنه تم اعتماد توزيع أرباح السنة المالية ${year} بنجاح.\nصافي حصتكم المستحقة (بعد خصم المسحوبات): ${amount.toLocaleString()} ريال يمني.\n\nمع خالص التقدير،\nالإدارة المالية`
    );
    window.open(`https://wa.me/${phone.startsWith("967") ? phone : "967" + phone}?text=${msg}`, "_blank");
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Top Banner and New Distribution Toggle */}
      <div className="p-4 md:p-6 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg shadow-black/20">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-bold text-[#C9A227]">
              الوحدة الذكية لتوزيع الأرباح
            </span>
            <span className="text-xs text-slate-400">· سنة مالية مستقلة ومعتمدة</span>
          </div>
          <h2 className="text-lg font-black text-white">
            توزيع الأرباح وحصص الشركاء السنوية
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            حساب حصص الشركاء آلياً، خصم المسحوبات، مع الترحيل التلقائي للقيود المحاسبية
          </p>
        </div>

        <button
          onClick={() => setShowNewDistForm(!showNewDistForm)}
          className="min-h-[40px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{showNewDistForm ? "إخفاء نموذج الإعداد" : "إعداد وتوزيع أرباح جديدة"}</span>
        </button>
      </div>

      {/* New Distribution Wizard Form */}
      {showNewDistForm && (
        <div className="p-4 md:p-6 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 space-y-6 animate-in slide-in-from-top-4">
          <div className="border-b border-[#1E3A8A]/50 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#C9A227] flex items-center gap-2">
              <Coins className="w-4 h-4 shrink-0" />
              <span>إعداد قرار توزيع الأرباح الجديد</span>
            </h3>
            <span className="text-xs text-slate-200 font-mono tabular-nums">
              مجموع حصص الشركاء النشطين: {totalShares}%
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">السنة المالية *</label>
              <select
                value={fiscalYear}
                onChange={(e) => setFiscalYear(parseInt(e.target.value))}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors"
              >
                <option value={new Date().getFullYear()}>{new Date().getFullYear()}</option>
                <option value={new Date().getFullYear() - 1}>{new Date().getFullYear() - 1}</option>
                <option value={new Date().getFullYear() - 2}>{new Date().getFullYear() - 2}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">إجمالي صافي الأرباح السنوية *</label>
              <input
                type="number"
                min="0"
                step="10000"
                value={totalProfit}
                onChange={(e) => setTotalProfit(parseFloat(e.target.value) || 0)}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 font-mono focus:outline-none transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">نسبة الأرباح المحتجزة / الاحتياطي (%)</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={reservedPercentage}
                  onChange={(e) => setReservedPercentage(parseFloat(e.target.value) || 0)}
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 font-mono focus:outline-none transition-colors"
                />
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">%</span>
              </div>
            </div>

            <div className="p-3 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50 flex flex-col justify-center">
              <span className="text-[11px] text-slate-400">الأرباح القابلة للتوزيع</span>
              <span className="text-base font-black text-emerald-400 font-mono tabular-nums">
                {formatMoney(distributableAmount, displayCurrency)}
              </span>
            </div>
          </div>

          {/* Shares Calculation Preview Table */}
          <div>
            <h4 className="text-xs font-bold text-slate-200 mb-2">جدول الحصص المحسوبة تلقائياً (بعد خصم المسحوبات):</h4>
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#112240]">
              <table className="w-full text-right text-xs min-w-[700px]">
                <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
                  <tr>
                    <th className="py-3 px-4 whitespace-nowrap">#</th>
                    <th className="py-3 px-4 whitespace-nowrap">اسم الشريك</th>
                    <th className="py-3 px-4 whitespace-nowrap">نسبة الحصة</th>
                    <th className="py-3 px-4 text-emerald-400 whitespace-nowrap">حصة الربح الأصلية</th>
                    <th className="py-3 px-4 text-rose-400 whitespace-nowrap">المسحوبات المخصومة</th>
                    <th className="py-3 px-4 text-[#C9A227] whitespace-nowrap">الصافي المستحق</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200 bg-[#112240]">
                  {activePartners.map((p, idx) => {
                    const rawProfit = Math.round((distributableAmount * p.sharePercentage) / 100);
                    const partnerWithdrawalsSum = withdrawals.filter(w => w.partnerId === p.id).reduce((sum, w) => sum + w.amount, 0);
                    const netPayable = Math.max(0, rawProfit - partnerWithdrawalsSum);

                    return (
                      <tr key={p.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                        <td className="p-3 text-slate-400 font-mono whitespace-nowrap">{idx + 1}</td>
                        <td className="p-3 font-bold text-white whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{p.name}</span>
                            {p.partnerRole === "MANAGING" && (
                              <span title="شريك مدير" className="inline-flex shrink-0">
                                <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227]" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 font-bold font-mono tabular-nums text-[#C9A227] whitespace-nowrap">{p.sharePercentage}%</td>
                        <td className={`p-3 font-mono tabular-nums whitespace-nowrap ${rawProfit < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(rawProfit, displayCurrency)}</td>
                        <td className={`p-3 font-mono tabular-nums whitespace-nowrap ${partnerWithdrawalsSum > 0 ? "text-rose-400" : "text-slate-200"}`}>
                          {partnerWithdrawalsSum > 0 ? `- ${formatMoney(partnerWithdrawalsSum, displayCurrency)}` : "0"}
                        </td>
                        <td className={`p-3 font-mono tabular-nums font-bold text-sm bg-[#0A192F]/60 whitespace-nowrap ${netPayable < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                          {formatMoney(netPayable, displayCurrency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200 mb-1">ملاحظات قرار مجلس الإدارة</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 focus:outline-none transition-colors"
            />
          </div>

          <div className="pt-3 border-t border-[#1E3A8A]/50 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>سيتم توليد قيد يومية محاسبي تلقائياً بالصافي المستحق</span>
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" onClick={() => setShowNewDistForm(false)} className="min-h-[40px] px-4 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors whitespace-nowrap cursor-pointer">
                إلغاء
              </button>
              <button type="button" onClick={handleApproveAndPost} className="min-h-[40px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>اعتماد التوزيع وترحيل القيد</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Historical Distributions List */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-200">سجل قرارات توزيع الأرباح المعتمدة</h3>

        {distributions.length === 0 ? (
          <div className="p-8 text-center bg-[#112240] border border-[#1E3A8A]/50 rounded-xl text-slate-400 text-xs">
            لا توجد توزيعات أرباح مسجلة بعد. استخدم زر "إعداد وتوزيع أرباح جديدة" بالأعلى للبدء.
          </div>
        ) : (
          distributions.map((dist) => (
            <div key={dist.id} className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl overflow-hidden shadow-lg shadow-black/20 transition-all">
              {/* Card Header */}
              <div className="p-4 md:p-5 border-b border-[#1E3A8A]/50 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#0A192F]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#112240] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] font-black shrink-0">
                    {dist.fiscalYear}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-bold text-white">
                        توزيع أرباح السنة المالية {dist.fiscalYear}
                      </h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 whitespace-nowrap">
                        {dist.status === "PAID" ? "تم الصرف بالكامل ✅" : "معتمد وقيد الصرف ⏳"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      تاريخ الاعتماد: {dist.distributionDate} • المعتمد: {dist.createdBy}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => handleExportCSV(dist)} className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#112240] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>تصدير Excel</span>
                  </button>
                  <button onClick={() => setSelectedDistForPrint(dist)} className="min-h-[40px] px-3 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer">
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>طباعة القرار</span>
                  </button>
                </div>
              </div>

              {/* Financial Summary Row */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-[#0A192F]/50 text-xs border-b border-[#1E3A8A]/50">
                <div>
                  <span className="text-slate-400 block">إجمالي صافي الأرباح:</span>
                  <span className={`font-bold font-mono tabular-nums ${dist.totalProfit < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(dist.totalProfit, displayCurrency)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">المحتجز / الاحتياطي ({dist.reservedPercentage}%):</span>
                  <span className="font-bold font-mono tabular-nums text-slate-200">{formatMoney(dist.reservedAmount, displayCurrency)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">المبلغ الموزع (الصافي):</span>
                  <span className={`font-bold font-mono tabular-nums ${dist.distributableAmount < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(dist.distributableAmount, displayCurrency)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">عدد الشركاء المستفيدين:</span>
                  <span className="font-bold text-white tabular-nums">{dist.shares.length} شركاء</span>
                </div>
              </div>

              {/* Shares Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[700px]">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">#</th>
                      <th className="py-3 px-4 whitespace-nowrap">الشريك</th>
                      <th className="py-3 px-4 whitespace-nowrap">النسبة</th>
                      <th className="py-3 px-4 whitespace-nowrap">الصافي المستحق (بعد المسحوبات)</th>
                      <th className="py-3 px-4 whitespace-nowrap">الحالة</th>
                      <th className="py-3 px-4 whitespace-nowrap">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                    {dist.shares.map((share, idx) => {
                      const partnerObj = partners.find((p) => p.id === share.partnerId);
                      return (
                        <tr key={share.partnerId} className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="p-3 text-slate-400 font-mono whitespace-nowrap">{idx + 1}</td>
                          <td className="p-3 font-bold text-white whitespace-nowrap">{share.partnerName}</td>
                          <td className="p-3 font-mono tabular-nums text-[#C9A227] font-bold whitespace-nowrap">{share.sharePercentage}%</td>
                          <td className={`p-3 font-mono tabular-nums font-bold text-sm ${share.profitAmount < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                            {formatMoney(share.profitAmount, displayCurrency)}
                            {share.notes && <div className="text-[10px] text-slate-400 font-sans mt-0.5">{share.notes}</div>}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            {share.status === "PAID" ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 whitespace-nowrap">مدفوع بالكامل</span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/40 whitespace-nowrap">معتمد وقيد الصرف</span>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              {share.status !== "PAID" && (
                                <button onClick={() => onMarkSharePaid(dist.id, share.partnerId)} className="min-h-[34px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-[#b59020] text-[11px] font-black transition-colors whitespace-nowrap cursor-pointer">
                                  صرف الحصة
                                </button>
                              )}
                              {partnerObj && (
                                <button onClick={() => handleSendWhatsApp(partnerObj, share.profitAmount, dist.fiscalYear)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg bg-[#0A192F] text-emerald-400 border border-[#1E3A8A]/50 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer" title="إرسال إشعار">
                                  <Send className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Printable Modal Decision Document */}
      {selectedDistForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/80 backdrop-blur-sm animate-in fade-in">
          <div id="printable-profit-distribution" className="bg-white text-slate-900 rounded-2xl w-full max-w-2xl p-8 overflow-y-auto max-h-[92vh] shadow-2xl relative font-sans">
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
              <h1 className="text-xl font-black">{TenantIsolationService.getActiveTenantDetails()?.nameAr || "مجموعة بن زياد التجارية"}</h1>
              <p className="text-xs text-slate-600 mt-1">{TenantIsolationService.getActiveTenantDetails()?.address || "الجمهورية اليمنية"} • الإدارة العامة والسيادية</p>
              <h2 className="text-base font-bold text-emerald-800 mt-3">قرار مجلس الإدارة رقم ({selectedDistForPrint.fiscalYear}/01)</h2>
              <p className="text-xs font-semibold text-slate-700">بشأن اعتماد توزيع الأرباح السنوية للسنة المالية {selectedDistForPrint.fiscalYear}م</p>
            </div>

            <div className="space-y-4 text-xs leading-relaxed">
              <p>بناءً على النتائج المالية الختامية للسنة المالية المنتهية في {selectedDistForPrint.fiscalYear}م، وبموافقة الشركاء المؤسسين والجمعية العمومية، تقرر ما يلي:</p>

              <div className="bg-slate-100 p-3 rounded-lg border border-slate-300">
                <p><strong>أولاً:</strong> اعتماد صافي أرباح بمبلغ قدره: <strong>{selectedDistForPrint.totalProfit.toLocaleString()} ريال يمني</strong>.</p>
                <p><strong>ثانياً:</strong> تجنيب نسبة ({selectedDistForPrint.reservedPercentage}%) كأرباح محتجزة واحتياطي قانوني بمبلغ: <strong>{selectedDistForPrint.reservedAmount.toLocaleString()} ريال يمني</strong>.</p>
                <p><strong>ثالثاً:</strong> توزيع المبلغ القابل للتوزيع وقدره: <strong>{selectedDistForPrint.distributableAmount.toLocaleString()} ريال يمني</strong> على الشركاء وفقاً للجدول التالي:</p>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-center text-xs mt-3">
                <thead className="bg-slate-200">
                  <tr>
                    <th className="border border-slate-300 p-2">اسم الشريك</th>
                    <th className="border border-slate-300 p-2">نسبة الحصة</th>
                    <th className="border border-slate-300 p-2">الصافي المستحق (ريال)</th>
                    <th className="border border-slate-300 p-2">حالة الصرف</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedDistForPrint.shares.map((s) => (
                    <tr key={s.partnerId}>
                      <td className="border border-slate-300 p-2 font-bold text-right pr-3">{s.partnerName}</td>
                      <td className="border border-slate-300 p-2">{s.sharePercentage}%</td>
                      <td className="border border-slate-300 p-2 font-mono font-bold">{s.profitAmount.toLocaleString()}</td>
                      <td className="border border-slate-300 p-2">{s.status === "PAID" ? "تم الصرف" : "معتمد"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-8 flex justify-between items-center text-center font-bold">
                <div>
                  <p className="text-slate-600 mb-8">المدير المالي</p>
                  <p className="border-t border-slate-400 pt-1">................................</p>
                </div>
                <div>
                  <p className="text-slate-600 mb-8">رئيس مجلس الإدارة</p>
                  <p className="border-t border-slate-400 pt-1">الأستاذ بدر عايض محمد</p>
                </div>
              </div>
            </div>

            {/* Tenant Isolation Footer */}
            <div className="mt-6 pt-3 border-t border-slate-200 text-center text-[11px] text-slate-500 font-mono">
              🏢 المنشأة: {TenantIsolationService.getActiveTenantDetails()?.nameAr || "المنشأة النشطة"} | 🔢 المعرّف: {TenantIsolationService.resolveActiveTenant()} | 📅 التاريخ: {new Date().toLocaleDateString("ar-SA")}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2 print:hidden">
              <button onClick={() => setSelectedDistForPrint(null)} className="min-h-[40px] px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-200 hover:bg-slate-300 whitespace-nowrap cursor-pointer">إغلاق</button>
              <button onClick={() => universalPrint("printable-profit-distribution")} className="min-h-[40px] px-5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer">
                <Printer className="w-4 h-4 shrink-0" />
                <span>طباعة المستند</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
