import React, { useState } from "react";
import {
  FileText, Printer, FileSpreadsheet, Send, Calendar, Filter,
  ArrowUpRight, ArrowDownLeft, CheckCircle2, Building, ShieldCheck
} from "lucide-react";
import {
  Partner, PartnerContribution, ProfitDistribution, PartnerWithdrawal, CurrencyCode,
} from "../../types/erp";
import { formatMoney } from "../../services/erpStorage";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { universalPrint } from "../../utils/printHelper";

interface PartnerStatementTabProps {
  partners: Partner[];
  contributions: PartnerContribution[];
  profitDistributions: ProfitDistribution[];
  withdrawals: PartnerWithdrawal[];
  displayCurrency: CurrencyCode;
  selectedPartnerId?: string;
}

interface StatementEntry {
  id: string;
  date: string;
  type: "INITIAL" | "CONTRIBUTION" | "PROFIT" | "WITHDRAWAL";
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

export const PartnerStatementTab: React.FC<PartnerStatementTabProps> = ({
  partners = [],
  contributions = [],
  profitDistributions = [],
  withdrawals = [],
  displayCurrency,
  selectedPartnerId: initialSelectedId,
}) => {
  const [partnerId, setPartnerId] = useState(initialSelectedId || partners[0]?.id || "");
  const [startDate, setStartDate] = useState("2025-01-01");
  const [endDate, setEndDate] = useState(new Date().toISOString().split("T")[0]);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const selectedPartner = partners.find((p) => p.id === partnerId);
  const tenantDetails = TenantIsolationService.getActiveTenantDetails();

  // Build ledger movements
  const entries: StatementEntry[] = [];

  if (selectedPartner) {
    const partnerContribs = contributions.filter((c) => c.partnerId === selectedPartner.id);
    partnerContribs.forEach((c) => {
      const isInKind = c.contributionType === "IN_KIND" || c.contributionType === "REAL_ESTATE";
      entries.push({
        id: c.id,
        date: c.date,
        type: "CONTRIBUTION",
        description: `${c.description || "مساهمة في رأس المال"} ${isInKind ? " (مساهمة عينية)" : ""}`,
        debit: 0,
        credit: c.amount,
        balance: 0,
      });
    });

    profitDistributions.forEach((dist) => {
      const share = dist.shares.find((s) => s.partnerId === selectedPartner.id);
      if (share) {
        entries.push({
          id: `share-${dist.id}`,
          date: dist.distributionDate,
          type: "PROFIT",
          description: `حصة الأرباح السنوية المعتمدة - سنة ${dist.fiscalYear}`,
          debit: 0,
          credit: share.profitAmount,
          balance: 0,
        });
      }
    });

    const partnerWithdrawals = withdrawals.filter((w) => w.partnerId === selectedPartner.id);
    partnerWithdrawals.forEach((w) => {
      entries.push({
        id: w.id,
        date: w.date,
        type: "WITHDRAWAL",
        description: w.description || "مسحوبات شخصية نقدية على ذمة الأرباح",
        debit: w.amount,
        credit: 0,
        balance: 0,
      });
    });

    entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let runningBalance = 0;
    entries.forEach((e) => {
      runningBalance += e.credit - e.debit;
      e.balance = runningBalance;
    });
  }

  const filteredEntries = entries.filter((e) => e.date >= startDate && e.date <= endDate);
  const totalDebits = filteredEntries.reduce((s, e) => s + e.debit, 0);
  const totalCredits = filteredEntries.reduce((s, e) => s + e.credit, 0);
  const finalBalance = filteredEntries.length > 0 ? filteredEntries[filteredEntries.length - 1].balance : 0;

  const handleExportCSV = () => {
    if (!selectedPartner) return;
    const headers = "التاريخ,البيان,مدين (مسحوبات),دائن (مساهمات وأرباح),الرصيد التراكمي\n";
    const rows = filteredEntries
      .map((e) => `"${e.date}","${e.description}","${e.debit}","${e.credit}","${e.balance}"`)
      .join("\n");
    const blob = new Blob(["\uFEFF" + headers + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `كشف_حساب_الشريك_${selectedPartner.name}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSendWhatsApp = () => {
    if (!selectedPartner) return;
    const phone = selectedPartner.phone?.replace(/[^0-9]/g, "");
    if (!phone) {
      alert("لا يوجد رقم هاتف مسجل لهذا الشريك");
      return;
    }
    const msg = encodeURIComponent(
      `الأستاذ الشريك المحترم / ${selectedPartner.name}\nالسلام عليكم ورحمة الله وبركاته،\n\nنرفق لكم ملخص كشف الحساب الجاري:\n- إجمالي الدائن: ${totalCredits.toLocaleString()} ريال\n- إجمالي المدين: ${totalDebits.toLocaleString()} ريال\n- الرصيد الصافي المستحق: ${finalBalance.toLocaleString()} ريال يمني\n\nمع التحية،\nالإدارة المالية`
    );
    window.open(`https://wa.me/${phone.startsWith("967") ? phone : "967" + phone}?text=${msg}`, "_blank");
  };

  return (
    <div className="space-y-6 animate-in fade-in" dir="rtl">
      {/* Top Filter and Partner Picker */}
      <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 shadow-lg shadow-black/20">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="w-full sm:w-auto">
            <label className="block text-[11px] font-medium text-slate-400 mb-1">اختيار الشريك:</label>
            <select
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="w-full sm:w-auto h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 font-bold focus:outline-none min-w-[200px] transition-colors"
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.sharePercentage}%)</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">من تاريخ:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 font-mono focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">إلى تاريخ:</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 font-mono focus:outline-none transition-colors"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto flex-wrap justify-end">
          <button onClick={handleExportCSV} className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Excel</span>
          </button>
          <button onClick={handleSendWhatsApp} className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-emerald-400 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-emerald-600 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span>واتساب</span>
          </button>
          <button onClick={() => setIsPrintModalOpen(true)} className="min-h-[40px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer">
            <Printer className="w-4 h-4 shrink-0" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      {selectedPartner && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">الشريك والحصة</span>
            <span className="text-base font-bold text-white flex items-center gap-1.5 truncate">
              {selectedPartner.name}
              {selectedPartner.partnerRole === "MANAGING" && (
                <span title="شريك مدير" className="inline-flex shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                </span>
              )}
            </span>
            <span className="text-xs text-[#C9A227] font-mono font-bold mt-1 block">
              نسبة الملكية: {selectedPartner.sharePercentage}%
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">إجمالي الدائن (مساهمات وأرباح)</span>
            <span className="text-lg font-black text-emerald-400 font-mono tabular-nums truncate block">{formatMoney(totalCredits, displayCurrency)}</span>
            <span className="text-[10px] text-slate-400 block mt-1">حساب رأس المال + الأرباح</span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">إجمالي المدين (مسحوبات)</span>
            <span className="text-lg font-black text-rose-400 font-mono tabular-nums truncate block">{formatMoney(totalDebits, displayCurrency)}</span>
            <span className="text-[10px] text-slate-400 block mt-1">مسحوبات نقدية وبنكية</span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">الرصيد الصافي المستحق</span>
            <span className={`text-lg font-black font-mono tabular-nums truncate block ${finalBalance >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {formatMoney(finalBalance, displayCurrency)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              {finalBalance >= 0 ? "رصيد دائن لصالح الشريك" : "رصيد مدين على الشريك"}
            </span>
          </div>
        </div>
      )}

      {/* Statement Table */}
      <div className="border border-[#1E3A8A]/50 rounded-xl bg-[#112240] shadow-lg shadow-black/20 overflow-x-auto">
        <table className="w-full text-right text-xs min-w-[800px]">
          <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
            <tr>
              <th className="py-3 px-4 whitespace-nowrap">#</th>
              <th className="py-3 px-4 whitespace-nowrap">التاريخ</th>
              <th className="py-3 px-4 whitespace-nowrap">البيان والتفاصيل</th>
              <th className="py-3 px-4 whitespace-nowrap">مدين (مسحوبات)</th>
              <th className="py-3 px-4 whitespace-nowrap">دائن (مساهمات / أرباح)</th>
              <th className="py-3 px-4 whitespace-nowrap">الرصيد التراكمي</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
            {filteredEntries.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">لا توجد حركات مالية مسجلة لهذا الشريك خلال الفترة المحددة</td>
              </tr>
            ) : (
              filteredEntries.map((e, idx) => (
                <tr key={e.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                  <td className="p-3.5 text-slate-400 font-mono">{idx + 1}</td>
                  <td className="p-3.5 font-mono text-slate-300 whitespace-nowrap">{e.date}</td>
                  <td className="p-3.5 font-medium text-white">{e.description}</td>
                  <td className="p-3.5 font-mono tabular-nums font-bold text-rose-400 whitespace-nowrap">{e.debit > 0 ? formatMoney(e.debit, displayCurrency) : "-"}</td>
                  <td className="p-3.5 font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">{e.credit > 0 ? formatMoney(e.credit, displayCurrency) : "-"}</td>
                  <td className={`p-3.5 font-mono tabular-nums font-black whitespace-nowrap ${e.balance >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{formatMoney(e.balance, displayCurrency)}</td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot className="bg-[#0A192F] border-t border-[#1E3A8A]/50 font-bold text-xs">
            <tr>
              <td colSpan={3} className="p-3.5 text-slate-200">إجمالي حركات الفترة المحددة</td>
              <td className="p-3.5 text-rose-400 font-mono tabular-nums whitespace-nowrap">{formatMoney(totalDebits, displayCurrency)}</td>
              <td className="p-3.5 text-emerald-400 font-mono tabular-nums whitespace-nowrap">{formatMoney(totalCredits, displayCurrency)}</td>
              <td className={`p-3.5 font-mono tabular-nums whitespace-nowrap ${finalBalance >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{formatMoney(finalBalance, displayCurrency)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Official Print Modal (Light for Printing) */}
      {isPrintModalOpen && selectedPartner && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div id="printable-partner-statement" className="bg-white text-slate-900 rounded-2xl w-full max-w-3xl p-6 md:p-8 overflow-y-auto max-h-[90vh] shadow-2xl relative font-sans my-8">
            
            {/* Header */}
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
              <h1 className="text-lg md:text-xl font-black">{tenantDetails?.nameAr || "مجموعة بن زياد التجارية"}</h1>
              <p className="text-xs text-slate-600 mt-0.5">{tenantDetails?.address || "الإدارة العامة"} {tenantDetails?.phone ? `• هاتف: ${tenantDetails.phone}` : ""}</p>
              <h2 className="text-sm md:text-base font-black text-emerald-800 mt-2">كشف حساب الشريك الجاري</h2>
              <div className="flex flex-wrap justify-between items-center text-[10px] md:text-xs font-bold text-slate-700 mt-2 gap-2">
                <span>اسم الشريك: {selectedPartner.name}</span>
                <span>الحصة: {selectedPartner.sharePercentage}%</span>
                <span>الفترة: من {startDate} إلى {endDate}</span>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-center text-[10px] md:text-xs min-w-[600px]">
                <thead className="bg-slate-200 font-bold">
                  <tr>
                    <th className="border border-slate-300 p-1.5 md:p-2">#</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">التاريخ</th>
                    <th className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">البيان</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">مدين (سحب)</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">دائن (مساهمة/ربح)</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">الرصيد</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((e, idx) => (
                    <tr key={e.id}>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono">{idx + 1}</td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">{e.date}</td>
                      <td className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">{e.description}</td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-amber-700 whitespace-nowrap">{e.debit > 0 ? e.debit.toLocaleString() : "-"}</td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-emerald-800 whitespace-nowrap">{e.credit > 0 ? e.credit.toLocaleString() : "-"}</td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold whitespace-nowrap">{e.balance.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold">
                  <tr>
                    <td colSpan={3} className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">الإجمالي النهائي</td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">{totalDebits.toLocaleString()}</td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">{totalCredits.toLocaleString()}</td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono text-emerald-800 whitespace-nowrap">{finalBalance.toLocaleString()} ريال</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Signature Area */}
            <div className="pt-8 md:pt-10 flex justify-between items-center text-center font-bold text-[10px] md:text-xs">
              <div>
                <p className="text-slate-600 mb-6 md:mb-8">إعداد المحاسب</p>
                <p className="border-t border-slate-400 pt-1">................................</p>
              </div>
              <div>
                <p className="text-slate-600 mb-6 md:mb-8">اعتماد الإدارة المالية</p>
                <p className="border-t border-slate-400 pt-1">................................</p>
              </div>
              <div>
                <p className="text-slate-600 mb-6 md:mb-8">توقيع الشريك</p>
                <p className="border-t border-slate-400 pt-1">{selectedPartner.name}</p>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-6 pt-3 border-t border-slate-200 text-center text-[9px] md:text-[11px] text-slate-500 font-mono">
              🏢 المنشأة: {tenantDetails?.nameAr || "المنشأة النشطة"} | 📅 التاريخ: {new Date().toLocaleDateString("ar-SA")}
            </div>

            {/* Print Modal Buttons */}
            <div className="mt-6 md:mt-8 pt-4 border-t border-slate-200 flex items-center justify-end gap-3 print:hidden">
              <button onClick={() => setIsPrintModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-200 hover:bg-slate-300">إغلاق</button>
              <button onClick={() => universalPrint("printable-partner-statement")} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 flex items-center gap-2">
                <Printer className="w-4 h-4" />
                <span>طباعة</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
