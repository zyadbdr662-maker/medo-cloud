import React, { useMemo, useRef, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  FileSpreadsheet,
  Filter,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Send,
  Smartphone,
  Wallet,
} from "lucide-react";
import type { CurrencyCode } from "../../types/erp";
import type { PharmacyVoucher } from "./PharmacySystemView";
import {
  buildVoucherShareText,
  exportHtmlElementToPdf,
  exportRowsToExcel,
  formatMoneyText,
  getSmsShareUrl,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
} from "./pharmacyUtils";
import { PrintPortal, triggerPortalPrint } from "../common/PrintPortal";

export interface ExpenseRevenueMeta {
  kind: "EXPENSE" | "REVENUE";
  category: string;
  accountName: string;
  currency: CurrencyCode;
}

export function loadExpenseMetaMap(activeSlug: string): Record<string, ExpenseRevenueMeta> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(`medo_pharmacy_expense_meta_${activeSlug}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveExpenseMetaEntry(
  activeSlug: string,
  voucherId: string,
  meta: ExpenseRevenueMeta
): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadExpenseMetaMap(activeSlug);
    current[voucherId] = meta;
    localStorage.setItem(`medo_pharmacy_expense_meta_${activeSlug}`, JSON.stringify(current));
  } catch {
    // Ignore storage error
  }
}

interface PharmacyExpensesRevenuesTabProps {
  activeSlug: string;
  pharmacyName: string;
  vouchers: PharmacyVoucher[];
  selectedCurrency: CurrencyCode;
  onOpenAddModal: (defaultKind?: "EXPENSE" | "REVENUE") => void;
  onNotify: (type: "success" | "error" | "info", text: string) => void;
}

export const PharmacyExpensesRevenuesTab: React.FC<PharmacyExpensesRevenuesTabProps> = ({
  activeSlug,
  pharmacyName,
  vouchers,
  selectedCurrency,
  onOpenAddModal,
  onNotify,
}) => {
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"ALL" | "EXPENSE" | "REVENUE">("ALL");
  const [filterCategory, setFilterCategory] = useState<string>("ALL");
  const [filterCurrency, setFilterCurrency] = useState<string>("ALL");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [isPrintMode, setIsPrintMode] = useState<boolean>(false);
  const printRef = useRef<HTMLDivElement | null>(null);

  const metaMap = useMemo(() => loadExpenseMetaMap(activeSlug), [activeSlug, vouchers]);

  const enrichedRows = useMemo(() => {
    return vouchers.map((v) => {
      const meta = metaMap[v.id];
      const kind: "EXPENSE" | "REVENUE" =
        meta?.kind || (v.voucher_type === "RECEIPT" ? "REVENUE" : "EXPENSE");
      const category =
        meta?.category ||
        (kind === "REVENUE" ? "إيراد / تحصيل" : "مصروف / سداد");
      const accountName = meta?.accountName || "الصندوق الرئيسي";
      const currency: CurrencyCode = meta?.currency || selectedCurrency;
      return {
        voucher: v,
        kind,
        category,
        accountName,
        currency,
      };
    });
  }, [vouchers, metaMap, selectedCurrency]);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>([
      "رواتب وأجور",
      "إيجار المنشأة",
      "كهرباء ومياه وإنترنت",
      "مصاريف تشغيلية ونقل",
      "إيراد / تحصيل",
      "مصروف / سداد",
      "إيرادات أخرى",
    ]);
    enrichedRows.forEach((r) => set.add(r.category));
    return Array.from(set);
  }, [enrichedRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRows.filter((row) => {
      if (filterType !== "ALL" && row.kind !== filterType) return false;
      if (filterCategory !== "ALL" && row.category !== filterCategory) return false;
      if (filterCurrency !== "ALL" && row.currency !== filterCurrency) return false;
      if (dateFrom && row.voucher.voucher_date < dateFrom) return false;
      if (dateTo && row.voucher.voucher_date > dateTo) return false;
      if (!q) return true;
      return (
        row.voucher.party_name.toLowerCase().includes(q) ||
        (row.voucher.notes || "").toLowerCase().includes(q) ||
        row.category.toLowerCase().includes(q) ||
        row.accountName.toLowerCase().includes(q)
      );
    });
  }, [enrichedRows, filterType, filterCategory, filterCurrency, dateFrom, dateTo, search]);

  const totals = useMemo(() => {
    let revenues = 0;
    let expenses = 0;
    filteredRows.forEach((r) => {
      const amt = Number(r.voucher.amount) || 0;
      if (r.kind === "REVENUE") revenues += amt;
      else expenses += amt;
    });
    return {
      revenues,
      expenses,
      net: revenues - expenses,
      count: filteredRows.length,
    };
  }, [filteredRows]);

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header & Actions */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-[#C9A227]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">سجل المصروفات والإيرادات</h2>
            <p className="text-xs text-slate-400">
              متابعة شاملة لجميع حركات المصروفات والإيرادات المالية للمنشأة ({activeSlug})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => onOpenAddModal("EXPENSE")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مصروف / إيراد</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportRowsToExcel(
                `pharmacy_expenses_revenues_${activeSlug}`,
                "المصروفات والإيرادات",
                filteredRows.map((r) => ({
                  "التاريخ": r.voucher.voucher_date,
                  "النوع": r.kind === "REVENUE" ? "إيراد" : "مصروف",
                  "التصنيف": r.category,
                  "الحساب / الصندوق": r.accountName,
                  "الجهة / المستفيد": r.voucher.party_name,
                  "المبلغ": r.voucher.amount,
                  "العملة": r.currency,
                  "البيان": r.voucher.notes || "",
                }))
              );
              onNotify("success", "تم تصدير جدول المصروفات والإيرادات إلى Excel.");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 text-xs font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const ok = await exportHtmlElementToPdf(
                printRef.current,
                `pharmacy_expenses_revenues_${activeSlug}`
              );
              if (ok) onNotify("success", "تم حفظ التقرير بصيغة PDF.");
              else triggerPortalPrint(setIsPrintMode);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => triggerPortalPrint(setIsPrintMode)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 print:hidden">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالبيان، الجهة، التصنيف، أو الحساب..."
            className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
          />
        </div>

        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as typeof filterType)}
          className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
        >
          <option value="ALL">كل الأنواع (مصروف + إيراد)</option>
          <option value="REVENUE">الإيرادات فقط</option>
          <option value="EXPENSE">المصروفات فقط</option>
        </select>

        <div className="flex items-center gap-1 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1.5">
          <Filter className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full bg-transparent text-xs text-white focus:outline-none"
          >
            <option value="ALL" className="bg-[#0A192F]">كل التصنيفات</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c} className="bg-[#0A192F]">
                {c}
              </option>
            ))}
          </select>
        </div>

        <select
          value={filterCurrency}
          onChange={(e) => setFilterCurrency(e.target.value)}
          className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
        >
          <option value="ALL">كل العملات</option>
          <option value="YER_SANAA">ريال يمني (صنعاء)</option>
          <option value="YER_ADEN">ريال يمني (عدن)</option>
          <option value="SAR">ريال سعودي (SAR)</option>
          <option value="USD">دولار أمريكي (USD)</option>
          <option value="EUR">يورو (EUR)</option>
        </select>

        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="من تاريخ"
            className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-[11px] font-mono text-white"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="إلى تاريخ"
            className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-[11px] font-mono text-white"
          />
        </div>
      </div>

      {/* Printable Container */}
      <div ref={printRef} className="space-y-4">
        {/* Totals Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="bg-[#112240] border border-emerald-500/40 rounded-xl p-4">
            <span className="text-xs text-slate-300">إجمالي الإيرادات (المفلترة)</span>
            <p className="text-xl font-mono font-bold text-emerald-300 mt-1.5">
              {formatMoneyText(totals.revenues, selectedCurrency)}
            </p>
          </div>
          <div className="bg-[#112240] border border-amber-500/40 rounded-xl p-4">
            <span className="text-xs text-slate-300">إجمالي المصروفات (المفلترة)</span>
            <p className="text-xl font-mono font-bold text-amber-300 mt-1.5">
              {formatMoneyText(totals.expenses, selectedCurrency)}
            </p>
          </div>
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-xl p-4">
            <span className="text-xs text-slate-300">الصافي المالي</span>
            <p
              className={`text-xl font-mono font-bold mt-1.5 ${
                totals.net >= 0 ? "text-[#C9A227]" : "text-red-300"
              }`}
            >
              {formatMoneyText(totals.net, selectedCurrency)}
            </p>
          </div>
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4">
            <span className="text-xs text-slate-300">عدد الحركات المطابقة</span>
            <p className="text-xl font-mono font-bold text-white mt-1.5">{totals.count} حركة</p>
          </div>
        </div>

        {/* Comprehensive Table */}
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl overflow-x-hidden">
          {filteredRows.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Wallet className="w-10 h-10 text-slate-500 mx-auto" />
              <p className="text-sm font-bold text-slate-200">لا توجد حركات مصروفات أو إيرادات مطابقة</p>
              <button
                type="button"
                onClick={() => onOpenAddModal("EXPENSE")}
                className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold print:hidden"
              >
                تسجيل أول مصروف / إيراد
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto touch-pan-x touch-pan-y">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] border-b border-[#1E3A8A]/60 text-slate-300">
                  <tr>
                    <th className="py-3 px-3 font-semibold">التاريخ</th>
                    <th className="py-3 px-3 font-semibold">النوع</th>
                    <th className="py-3 px-3 font-semibold">التصنيف</th>
                    <th className="py-3 px-3 font-semibold">الحساب / الصندوق</th>
                    <th className="py-3 px-3 font-semibold">الجهة / المستفيد</th>
                    <th className="py-3 px-3 font-semibold">المبلغ</th>
                    <th className="py-3 px-3 font-semibold">البيان</th>
                    <th className="py-3 px-3 font-semibold print:hidden">مشاركة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/40">
                  {filteredRows.map(({ voucher, kind, category, accountName, currency }) => {
                    const shareText = buildVoucherShareText(voucher, pharmacyName, currency);
                    return (
                      <tr key={voucher.id} className="hover:bg-[#0A192F]/50">
                        <td className="py-2.5 px-3 font-mono text-slate-300">{voucher.voucher_date}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                              kind === "REVENUE"
                                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                : "bg-amber-500/15 border-amber-500/40 text-amber-300"
                            }`}
                          >
                            {kind === "REVENUE" ? (
                              <ArrowDownLeft className="w-3 h-3" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            <span>{kind === "REVENUE" ? "إيراد" : "مصروف"}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-200">{category}</td>
                        <td className="py-2.5 px-3 text-slate-300">{accountName}</td>
                        <td className="py-2.5 px-3 font-bold text-white">{voucher.party_name}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#C9A227]">
                          {formatMoneyText(voucher.amount, currency)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 max-w-[200px] truncate">
                          {voucher.notes || "—"}
                        </td>
                        <td className="py-2.5 px-3 print:hidden">
                          <div className="flex items-center gap-1">
                            <a
                              href={getWhatsAppShareUrl(shareText)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="واتساب"
                              className="p-1.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600 hover:text-white"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                            <a
                              href={getTelegramShareUrl(shareText)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="تليجرام"
                              className="p-1.5 rounded bg-sky-600/20 border border-sky-500/40 text-sky-300 hover:bg-sky-600 hover:text-white"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </a>
                            <a
                              href={getSmsShareUrl(shareText)}
                              title="رسالة نصية SMS"
                              className="p-1.5 rounded bg-slate-600/20 border border-slate-500/40 text-slate-300 hover:bg-slate-600 hover:text-white"
                            >
                              <Smartphone className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <PrintPortal isOpen={isPrintMode} title="تقرير المصروفات والإيرادات — المنشأة">
        <div className="space-y-4 text-xs" dir="rtl">
          <div className="grid grid-cols-3 gap-2 border border-black p-2 font-bold">
            <div>إجمالي الإيرادات: {formatMoneyText(totals.revenues, selectedCurrency)}</div>
            <div>إجمالي المصروفات: {formatMoneyText(totals.expenses, selectedCurrency)}</div>
            <div>صافي الحركة: {formatMoneyText(totals.net, selectedCurrency)}</div>
          </div>
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b-2 border-black">
                <th className="py-1.5">التاريخ</th>
                <th className="py-1.5">النوع</th>
                <th className="py-1.5">التصنيف</th>
                <th className="py-1.5">الجهة</th>
                <th className="py-1.5">الحساب</th>
                <th className="py-1.5 text-left">المبلغ</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => (
                <tr key={r.voucher.id} className="border-b border-black/30">
                  <td className="py-1.5 font-mono">{r.voucher.voucher_date}</td>
                  <td className="py-1.5">{r.kind === "REVENUE" ? "إيراد" : "مصروف"}</td>
                  <td className="py-1.5">{r.category}</td>
                  <td className="py-1.5">{r.voucher.party_name}</td>
                  <td className="py-1.5">{r.accountName}</td>
                  <td className="py-1.5 text-left font-mono font-bold">
                    {formatMoneyText(r.voucher.amount, r.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrintPortal>
    </div>
  );
};

export default PharmacyExpensesRevenuesTab;
