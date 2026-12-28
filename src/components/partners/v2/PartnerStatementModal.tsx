import React, { useEffect, useMemo } from "react";
import { X, Printer, Download, FileText, TrendingUp, AlertCircle } from "lucide-react";
import {
  PartnerSummaryRow,
  formatYER,
  formatPercent,
  downloadPartnershipCsv,
  isSalimPartnerName,
  SALIM_ADVANCE_RENT_CONTRIBUTION,
  DEFAULT_TOTAL_SHARES,
} from "../../../services/partnershipV2Service";
import { universalPrint } from "../../../utils/printHelper";

interface PartnerStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  row: PartnerSummaryRow | null;
  companyName: string;
  totalShares?: number;
}

interface LedgerLine {
  id: string;
  date: string;
  fiscalYear: number;
  category: "CAPITAL" | "PROFIT" | "WITHDRAWAL_CASH" | "WITHDRAWAL_GOODS" | "DEBT";
  categoryLabel: string;
  description: string;
  credit: number; // يزيد مركز الشريك
  debit: number;  // ينقص مركز الشريك
  runningBalance: number;
}

export const PartnerStatementModal: React.FC<PartnerStatementModalProps> = ({
  isOpen,
  onClose,
  row,
  companyName,
  totalShares = DEFAULT_TOTAL_SHARES,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow || "";
      document.body.style.touchAction = prevTouchAction || "";
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose]);

  const ledgerLines = useMemo<LedgerLine[]>(() => {
    if (!row) return [];
    const events: Array<Omit<LedgerLine, "runningBalance">> = [];

    // 1. Capital contributions
    row.capitalEntries.forEach((c, idx) => {
      const amount = Number(c.amount || 0);
      events.push({
        id: `cap-${c.id || idx}`,
        date: c.entry_date || `${c.fiscal_year}-01-01`,
        fiscalYear: Number(c.fiscal_year || 2022),
        category: "CAPITAL",
        categoryLabel: "مساهمة رأس مال",
        description:
          c.description ||
          `${c.entry_type || "إيداع"} — ${c.shares} سهم × ${formatYER(c.share_value)} ر.ي`,
        credit: amount >= 0 ? amount : 0,
        debit: amount < 0 ? Math.abs(amount) : 0,
      });
    });

    // 2. Annual profit shares (gross_share to avoid double deduction with withdrawals)
    row.profitSharesByYear.forEach((y, idx) => {
      const gross = Number(y.gross_share || 0);
      events.push({
        id: `prof-${y.fiscal_year}-${idx}`,
        date: `${y.fiscal_year}-12-31`,
        fiscalYear: Number(y.fiscal_year),
        category: "PROFIT",
        categoryLabel: y.source === "stored" ? "حصة أرباح معتمدة" : "حصة أرباح محسوبة",
        description: `توزيع أرباح سنة ${y.fiscal_year} (${formatPercent(y.share_percent)})${
          y.paid ? " — مصروفة" : " — غير مصروفة"
        }`,
        credit: gross >= 0 ? gross : 0,
        debit: gross < 0 ? Math.abs(gross) : 0,
      });
    });

    // 3. Withdrawals (cash + goods)
    row.withdrawalsList.forEach((w, idx) => {
      const amount = Number(w.amount || 0);
      const isGoods = w.withdrawal_type === "goods";
      const goodsDetail = isGoods
        ? `صنف: ${w.item_name || "بضاعة"} (${w.qty || 1} ${w.unit || "وحدة"} × ${formatYER(
            w.unit_price || amount
          )} ر.ي)`
        : `سحب نقدي (${w.payment_method || "نقداً"})`;
      events.push({
        id: `wd-${w.id || idx}`,
        date: w.withdrawal_date || `${w.fiscal_year}-06-30`,
        fiscalYear: Number(w.fiscal_year),
        category: isGoods ? "WITHDRAWAL_GOODS" : "WITHDRAWAL_CASH",
        categoryLabel: isGoods ? "مسحوبات عينية" : "مسحوبات نقدية",
        description: w.notes ? `${goodsDetail} — ${w.notes}` : goodsDetail,
        credit: 0,
        debit: amount,
      });
    });

    // 4. Badr 650K debt owed by the partnership (grants NO shares)
    if (row.debtOwedByPartnership > 0) {
      events.push({
        id: "badr-debt-650k",
        date: "2022-01-02",
        fiscalYear: 2022,
        category: "DEBT",
        categoryLabel: "دين على الشراكة",
        description: "دين ثابت على الشراكة (650,000 ر.ي) — لا يمنح أسهماً إضافية",
        credit: row.debtOwedByPartnership,
        debit: 0,
      });
    }

    // Sort chronologically
    events.sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.fiscalYear !== b.fiscalYear) return a.fiscalYear - b.fiscalYear;
      const order = { CAPITAL: 1, DEBT: 2, WITHDRAWAL_CASH: 3, WITHDRAWAL_GOODS: 4, PROFIT: 5 };
      return order[a.category] - order[b.category];
    });

    let balance = 0;
    return events.map((ev) => {
      balance += ev.credit - ev.debit;
      return {
        ...ev,
        runningBalance: balance,
      };
    });
  }, [row]);

  const totals = useMemo(() => {
    const totalCredit = ledgerLines.reduce((s, l) => s + l.credit, 0);
    const totalDebit = ledgerLines.reduce((s, l) => s + l.debit, 0);
    return { totalCredit, totalDebit, endingBalance: totalCredit - totalDebit };
  }, [ledgerLines]);

  const handleExportCsv = () => {
    if (!row) return;
    downloadPartnershipCsv(
      `كشف_حساب_${row.partner.name.replace(/\s+/g, "_")}_2022_2026.csv`,
      ["التاريخ", "السنة", "النوع", "البيان", "له (دائن)", "عليه (مدين)", "الرصيد التراكمي"],
      ledgerLines.map((l) => [
        l.date,
        l.fiscalYear,
        l.categoryLabel,
        l.description,
        l.credit,
        l.debit,
        l.runningBalance,
      ])
    );
  };

  const handlePrint = () => {
    universalPrint("partnership-v2-partner-statement-print");
  };

  const getBadgeStyle = (category: LedgerLine["category"]) => {
    switch (category) {
      case "CAPITAL":
        return "bg-emerald-500/15 text-emerald-300 border-emerald-500/40";
      case "PROFIT":
        return "bg-[#C9A227]/15 text-[#C9A227] border-[#C9A227]/40";
      case "DEBT":
        return "bg-sky-500/15 text-sky-300 border-sky-500/40";
      case "WITHDRAWAL_GOODS":
        return "bg-amber-500/15 text-amber-300 border-amber-500/40";
      case "WITHDRAWAL_CASH":
        return "bg-rose-500/15 text-rose-300 border-rose-500/40";
    }
  };

  if (!isOpen || !row) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-statement-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="partner-statement-modal-title"
                className="text-base md:text-lg font-black text-white truncate"
              >
                كشف حساب الشريك: {row.partner.name}
              </h2>
              <p className="text-xs text-slate-400">
                حركات رأس المال، الأرباح، المسحوبات والديون (2022–2026) · {companyName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => handleExportCsv()}
              className="min-h-[38px] px-3 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4 text-[#C9A227]" />
              <span>تصدير CSV</span>
            </button>
            <button
              type="button"
              onClick={() => handlePrint()}
              className="min-h-[38px] px-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة / PDF</span>
            </button>
            <button
              type="button"
              onClick={() => onClose()}
              aria-label="إغلاق كشف الحساب"
              className="min-w-[38px] min-h-[38px] rounded-lg bg-[#112240] hover:bg-rose-500/20 border border-[#1E3A8A] hover:border-rose-500/40 text-slate-300 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-6 space-y-5">
          <div id="partnership-v2-partner-statement-print" className="space-y-5">
            {/* Print-only Header */}
            <div className="hidden print:block border-b-2 border-[#0A192F] pb-3 mb-4 text-right">
              <h1 className="text-xl font-black text-slate-900">{companyName}</h1>
              <h2 className="text-base font-bold text-slate-700 mt-1">
                كشف حساب تفصيلي للشريك: {row.partner.name} (2022–2026)
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                تاريخ الطباعة: {new Date().toISOString().slice(0, 10)} · الأسهم: {row.shares} من{" "}
                {totalShares} ({formatPercent(row.sharePercent)})
              </p>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400">الأسهم والنسبة</div>
                <div className="text-base font-black text-[#C9A227] font-mono tabular-nums mt-1">
                  {row.shares} / {totalShares}
                </div>
                <div className="text-[11px] text-slate-300 font-mono tabular-nums">
                  {formatPercent(row.sharePercent)}
                </div>
              </div>
              <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400">إجمالي المساهمات</div>
                <div className="text-base font-black text-emerald-400 font-mono tabular-nums mt-1">
                  {formatYER(row.totalCapital)}
                </div>
                <div className="text-[10px] text-slate-400">ر.ي</div>
              </div>
              <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400">إجمالي حصة الأرباح</div>
                <div className="text-base font-black text-[#C9A227] font-mono tabular-nums mt-1">
                  {formatYER(row.totalGrossProfit)}
                </div>
                <div className="text-[10px] text-slate-400">
                  الصافي بعد المسحوبات: {formatYER(row.totalNetProfitShare)}
                </div>
              </div>
              <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                <div className="text-[11px] text-slate-400">إجمالي المسحوبات</div>
                <div className="text-base font-black text-rose-400 font-mono tabular-nums mt-1">
                  {formatYER(row.totalWithdrawals)}
                </div>
                <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                  نقد: {formatYER(row.cashWithdrawals)} · عيني: {formatYER(row.goodsWithdrawals)}
                </div>
              </div>
              <div className="bg-[#0A192F] border border-[#C9A227]/50 rounded-xl p-3.5 col-span-2 lg:col-span-1">
                <div className="text-[11px] text-[#C9A227] flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>صافي المركز / ROI</span>
                </div>
                <div
                  className={`text-base font-black font-mono tabular-nums mt-1 ${
                    row.netPosition < 0 ? "text-rose-400" : "text-white"
                  }`}
                >
                  {formatYER(row.netPosition)}
                </div>
                <div className="text-[11px] text-emerald-400 font-bold font-mono tabular-nums">
                  ROI: {formatPercent(row.roiPercent)}
                </div>
              </div>
            </div>

            {isSalimPartnerName(row.partner.name) && (
              <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/35 text-xs text-sky-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>
                  مساهمة الشريك سليم القلمي تتضمن مبلغاً تقديرياً قدره{" "}
                  <strong className="font-mono tabular-nums">
                    {formatYER(SALIM_ADVANCE_RENT_CONTRIBUTION)} ر.ي
                  </strong>{" "}
                  مقابل إيجارات مقدمة = سهم واحد (1).
                </span>
              </div>
            )}

            {row.debtOwedByPartnership > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
                <span>
                  يشمل هذا الكشف ديناً مستحقاً على الشراكة بقيمة{" "}
                  <strong className="font-mono tabular-nums">
                    {formatYER(row.debtOwedByPartnership)} ر.ي
                  </strong>{" "}
                  (لا يمنح أسهماً إضافية في توزيع الأرباح).
                </span>
              </div>
            )}

            {/* Ledger Table */}
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#1E3A8A]/60 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  سجل الحركات التفصيلي ({ledgerLines.length} حركة)
                </h3>
                <span className="text-[11px] text-slate-400">
                  بدون خصم مزدوج: المسحوبات تُخصم مرة واحدة فقط في العمود المدين
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs min-w-[760px]">
                  <thead className="bg-[#112240] text-[#C9A227] border-b border-[#1E3A8A]/70">
                    <tr>
                      <th className="py-3 px-3 whitespace-nowrap">التاريخ</th>
                      <th className="py-3 px-3 whitespace-nowrap">السنة</th>
                      <th className="py-3 px-3 whitespace-nowrap">النوع</th>
                      <th className="py-3 px-3">البيان والتفاصيل</th>
                      <th className="py-3 px-3 whitespace-nowrap">له (دائن)</th>
                      <th className="py-3 px-3 whitespace-nowrap">عليه (مدين)</th>
                      <th className="py-3 px-3 whitespace-nowrap">الرصيد التراكمي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                    {ledgerLines.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-slate-400">
                          لا توجد حركات مسجّلة لهذا الشريك في قاعدة البيانات حتى الآن.
                        </td>
                      </tr>
                    ) : (
                      ledgerLines.map((line) => (
                        <tr key={line.id} className="hover:bg-[#1E3A8A]/20 transition-colors">
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap text-slate-300">
                            {line.date}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {line.fiscalYear}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${getBadgeStyle(
                                line.category
                              )}`}
                            >
                              {line.categoryLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-100 leading-relaxed">
                            {line.description}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400 font-bold whitespace-nowrap">
                            {line.credit > 0 ? formatYER(line.credit) : "—"}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-rose-400 font-bold whitespace-nowrap">
                            {line.debit > 0 ? formatYER(line.debit) : "—"}
                          </td>
                          <td
                            className={`py-2.5 px-3 font-mono tabular-nums font-black whitespace-nowrap ${
                              line.runningBalance < 0 ? "text-rose-400" : "text-[#C9A227]"
                            }`}
                          >
                            {formatYER(line.runningBalance)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {ledgerLines.length > 0 && (
                    <tfoot className="bg-[#112240] border-t-2 border-[#C9A227]/50 font-black">
                      <tr>
                        <td colSpan={4} className="py-3 px-3 text-white">
                          الإجمالي والرصيد الختامي (2022–2026)
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                          {formatYER(totals.totalCredit)}
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-rose-400 whitespace-nowrap">
                          {formatYER(totals.totalDebit)}
                        </td>
                        <td
                          className={`py-3 px-3 font-mono tabular-nums whitespace-nowrap ${
                            totals.endingBalance < 0 ? "text-rose-400" : "text-[#C9A227]"
                          }`}
                        >
                          {formatYER(totals.endingBalance)} ر.ي
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#0A192F] border-t border-[#1E3A8A]/70 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onClose()}
            className="min-h-[38px] px-4 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold cursor-pointer transition-colors"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
