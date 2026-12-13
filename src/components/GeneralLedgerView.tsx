import React, { useState, useMemo } from "react";
import { BackButton } from "./common/BackButton";
import {
  BookOpen,
  Search,
  Calendar,
  Filter,
  Printer,
  Download,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  FileText,
  Building2,
  Layers,
  ChevronDown,
  Sparkles,
  Eye,
  Scale,
} from "lucide-react";
import { Account, CurrencyCode, CurrencyInfo, JournalEntry } from "../types/erp";
import { formatMoney, formatNumberOnly } from "../services/erpStorage";
import { formatDate, formatDualDate } from "../utils/formatters";
import { ExportPdfButton } from "./ExportPdfButton";
import { ColumnCustomizer, useColumnVisibility, ColumnDef } from "./ColumnCustomizer";
import { Combobox, ComboboxOption } from "./Combobox";
import { universalPrint } from "../utils/printHelper";
import { BalanceReconciliationForm } from "./accounting/BalanceReconciliationForm";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";

interface GeneralLedgerViewProps {
  accounts: Account[];
  journalEntries: JournalEntry[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  initialAccountId?: string;
  onSelectAccount?: (acc: Account) => void;
}

export const GeneralLedgerView: React.FC<GeneralLedgerViewProps> = ({
  accounts,
  journalEntries,
  currencies,
  displayCurrency,
  initialAccountId,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const nonHeaders = accounts.filter((a) => !a.isHeader);
  const defaultAcc = nonHeaders.find((a) => a.id === initialAccountId) || nonHeaders[0] || accounts[0];

  const [selectedAccountId, setSelectedAccountId] = useState<string>(defaultAcc?.id || "");
  const [startDate, setStartDate] = useState("2026-01-01");
  const [isReconciliationOpen, setIsReconciliationOpen] = useState(false);

  const accountOptions: ComboboxOption[] = useMemo(() => {
    return nonHeaders.map((acc) => ({
      id: acc.id,
      label: `[${acc.code}] ${acc.nameAr}`,
      secondaryLabel: `الرصيد: ${formatNumberOnly(acc.currentBalance)} ${acc.currency || displayCurrency}`,
    }));
  }, [nonHeaders, displayCurrency]);
  const [endDate, setEndDate] = useState("2026-12-31");
  const [searchFilter, setSearchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "POSTED" | "DRAFT">("POSTED");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedEntryModal, setSelectedEntryModal] = useState<JournalEntry | null>(null);

  const GL_COLUMNS: ColumnDef[] = [
    { id: "entryNumber", label: "رقم القيد", locked: true },
    { id: "date", label: "التاريخ" },
    { id: "reference", label: "المرجع" },
    { id: "description", label: "البيان والشرح" },
    { id: "debit", label: "مدين (Debit)" },
    { id: "credit", label: "دائن (Credit)" },
    { id: "runningBalance", label: "الرصيد الجاري" },
    { id: "status", label: "الحالة" },
    { id: "actions", label: "إجراءات", locked: true },
  ];
  const { visibleColumns, updateVisibility, isVisible } = useColumnVisibility("general_ledger", GL_COLUMNS);

  const currentAccount = accounts.find((a) => a.id === selectedAccountId) || defaultAcc;

  // Ledger Movement calculation
  interface LedgerMovement {
    id: string;
    entryId: string;
    entryNumber: string;
    date: string;
    reference?: string;
    description: string;
    memo?: string;
    debit: number;
    credit: number;
    currency: CurrencyCode;
    runningBalance: number;
    status: string;
    entry: JournalEntry;
  }

  const sortedEntries = [...journalEntries]
    .filter((je) => statusFilter === "ALL" || je.status === statusFilter)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let currentRunning = 0;
  const allMovements: LedgerMovement[] = [];

  sortedEntries.forEach((je) => {
    je.lines.forEach((line) => {
      if (line.accountId === currentAccount?.id || line.accountCode === currentAccount?.code) {
        const debit = Number(line.debit) || 0;
        const credit = Number(line.credit) || 0;

        if (currentAccount?.nature === "DEBIT") {
          currentRunning += debit - credit;
        } else {
          currentRunning += credit - debit;
        }

        allMovements.push({
          id: `${je.id}-${line.id}`,
          entryId: je.id,
          entryNumber: je.entryNumber,
          date: je.date,
          reference: je.reference,
          description: line.memo || je.description,
          memo: line.memo,
          debit,
          credit,
          currency: line.currency || je.currency,
          runningBalance: currentRunning,
          status: je.status,
          entry: je,
        });
      }
    });
  });

  const filteredMovements = allMovements.filter((m) => {
    if (startDate && m.date < startDate) return false;
    if (endDate && m.date > endDate) return false;
    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase();
      return (
        m.entryNumber.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        (m.reference && m.reference.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const totalDebit = filteredMovements.reduce((sum, m) => sum + m.debit, 0);
  const totalCredit = filteredMovements.reduce((sum, m) => sum + m.credit, 0);
  const netMovement =
    currentAccount?.nature === "DEBIT" ? totalDebit - totalCredit : totalCredit - totalDebit;

  const handleExportCSV = () => {
    if (!currentAccount) return;
    const headers = ["رقم القيد", "التاريخ", "المرجع", "البيان والوصف", "مدين", "دائن", "الرصيد التراكمي"];
    const rows = filteredMovements.map((m) => [
      m.entryNumber,
      m.date,
      m.reference || "",
      `"${m.description.replace(/"/g, '""')}"`,
      m.debit,
      m.credit,
      m.runningBalance,
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `دفتر_الأستاذ_${currentAccount.code}_${currentAccount.nameAr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    universalPrint("general-ledger-table-container");
  };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات دفتر الأستاذ العام...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("GENERAL_LEDGER")) {
    return (
      <Unauthorized
        moduleKey="GENERAL_LEDGER"
        moduleName="دفتر الأستاذ العام"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-200 space-y-6 p-1 sm:p-2 rounded-2xl">
      {/* Top Title Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 p-5 rounded-2xl shadow-xl">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shadow-lg shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-black text-[#C9A227]">
                دفتر الأستاذ العام (General Ledger - SAP FAGLL03)
              </h1>
              <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 whitespace-nowrap">
                FI-GL Module
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              كشف حركة الحسابات التفصيلي وتتبع الأرصدة التراكمية المعتمدة
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
          <BackButton className="w-full sm:w-auto" />
          <ExportPdfButton
            targetId="general-ledger-table-container"
            reportTitle={`كشف حساب دفتر الأستاذ العام - ${currentAccount?.code || ''} ${currentAccount?.nameAr || ''}`}
            filename={`دفتر_الأستاذ_${currentAccount?.code || 'GL'}.pdf`}
            label="تصدير كشف الحساب PDF"
            className="min-h-[40px] py-2.5 px-3.5 whitespace-nowrap justify-center w-full sm:w-auto"
          />
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[40px] whitespace-nowrap bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 border border-[#1E3A8A]/60 rounded-xl text-xs font-bold transition-all cursor-pointer w-full sm:w-auto"
          >
            <Download className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>تصدير Excel / CSV</span>
          </button>
          <button
            type="button"
            onClick={() => setIsReconciliationOpen(true)}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[40px] whitespace-nowrap bg-[#C9A227] hover:bg-[#b89528] text-[#0A192F] rounded-xl text-xs font-black transition-all shadow-md shadow-[#C9A227]/20 cursor-pointer w-full sm:w-auto"
          >
            <Scale className="w-4 h-4 text-[#0A192F] shrink-0" />
            <span>نموذج مصادقة رصيد رسمي (A4)</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[40px] whitespace-nowrap bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 border border-[#1E3A8A]/60 rounded-xl text-xs font-bold transition-all cursor-pointer w-full sm:w-auto"
          >
            <Printer className="w-4 h-4 text-[#C9A227] shrink-0" />
            <span>طباعة الكشف</span>
          </button>
        </div>
      </div>

      {/* Account Selector & Filters Bar */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl space-y-4 shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Account Picker Dropdown */}
          <div className="md:col-span-2 space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
              <span>اختر الحساب المحاسبي المراد عرض كشف حسابه:</span>
            </label>
            <div>
              <Combobox
                options={accountOptions}
                value={selectedAccountId}
                onChange={(val) => {
                  if (val) setSelectedAccountId(val);
                }}
                placeholder="ابحث عن الحساب برقم الكود، الاسم أو الرصيد (بحث ذكي)..."
              />
            </div>
          </div>

          {/* Quick Search inside movements */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
              <span>بحث بالوصف أو رقم القيد:</span>
            </label>
            <div className="relative">
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="ابحث في الكشف..."
                className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 placeholder-slate-400 rounded-xl pr-9 pl-3 py-2 text-xs font-medium focus:outline-none focus:border-[#C9A227]"
              />
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Date Filters & Status Filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-3 border-t border-[#1E3A8A]/50">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold">
              <Calendar className="w-4 h-4 text-[#C9A227] shrink-0" />
              <span>الفترة من:</span>
            </div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold focus:outline-none focus:border-[#C9A227]"
            />
            <span className="text-slate-400 text-xs font-bold">إلى:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-xl px-3 py-2 text-xs font-mono font-semibold focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          {/* Status Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
            <span className="text-xs text-slate-400 font-bold whitespace-nowrap">حالة القيود:</span>
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#0A192F] p-1.5 border border-[#1E3A8A]/60 text-xs font-semibold w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setStatusFilter("POSTED")}
                className={`px-3 py-2.5 min-h-[40px] whitespace-nowrap rounded-lg transition-all cursor-pointer flex-1 sm:flex-initial text-center ${
                  statusFilter === "POSTED"
                    ? "bg-[#C9A227] text-[#0A192F] font-black shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/30"
                }`}
              >
                المرحلة فقط
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("DRAFT")}
                className={`px-3 py-2.5 min-h-[40px] whitespace-nowrap rounded-lg transition-all cursor-pointer flex-1 sm:flex-initial text-center ${
                  statusFilter === "DRAFT"
                    ? "bg-[#C9A227] text-[#0A192F] font-black shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/30"
                }`}
              >
                المسودات
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`px-3 py-2.5 min-h-[40px] whitespace-nowrap rounded-lg transition-all cursor-pointer flex-1 sm:flex-initial text-center ${
                  statusFilter === "ALL"
                    ? "bg-[#C9A227] text-[#0A192F] font-black shadow-sm"
                    : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/30"
                }`}
              >
                الكل
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Account Info Cards */}
      {currentAccount && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl shadow-md">
            <span className="text-[11px] font-bold text-slate-400">رمز وطبيعة الحساب</span>
            <div className="flex items-center justify-between gap-2 mt-1">
              <span className="text-lg font-black text-[#C9A227] font-mono">[{currentAccount.code}]</span>
              <span
                className={`px-2.5 py-0.5 rounded-md text-xs font-bold whitespace-nowrap ${
                  currentAccount.nature === "DEBIT"
                    ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                    : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                }`}
              >
                {currentAccount.nature === "DEBIT" ? "مدين (Debit)" : "دائن (Credit)"}
              </span>
            </div>
            <p className="text-xs font-bold text-slate-200 mt-1.5 truncate">{currentAccount.nameAr}</p>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl shadow-md">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>إجمالي الحركات المدينة (Period Debit)</span>
            </span>
            <div className="text-lg font-black text-rose-400 font-mono mt-1">
              {formatMoney(totalDebit, displayCurrency, currencies)}
            </div>
            <span className="text-[11px] text-slate-400 font-medium">إجمالي الجانب المدين للفترة</span>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl shadow-md">
            <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>إجمالي الحركات الدائنة (Period Credit)</span>
            </span>
            <div className="text-lg font-black text-emerald-400 font-mono mt-1">
              {formatMoney(totalCredit, displayCurrency, currencies)}
            </div>
            <span className="text-[11px] text-slate-400 font-medium">إجمالي الجانب الدائن للفترة</span>
          </div>

          <div className="bg-[#112240] border border-[#C9A227]/40 p-4 rounded-2xl shadow-md">
            <span className="text-[11px] font-bold text-slate-400">الرصيد التراكمي النهائي</span>
            <div
              className={`text-xl font-black font-mono mt-1 ${
                currentAccount.nature === "DEBIT" ? "text-rose-400" : "text-emerald-400"
              }`}
            >
              {formatMoney(currentAccount.currentBalance, displayCurrency, currencies)}
            </div>
            <span className="text-[11px] text-slate-400 font-medium">
              صافي الحركة: {formatMoney(netMovement, displayCurrency, currencies)}
            </span>
          </div>
        </div>
      )}

      {/* Movements Table */}
      <div id="general-ledger-table-container" className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden shadow-xl doc-canvas">
        <div className="px-5 py-4 border-b border-[#1E3A8A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <FileText className="w-4 h-4 text-[#C9A227] shrink-0" />
            <h3 className="text-sm font-bold text-[#C9A227]">تفاصيل حركة الحساب (Ledger Entries)</h3>
            <span className="text-xs px-2.5 py-0.5 rounded-md bg-[#0A192F] text-slate-200 font-bold border border-[#1E3A8A]/60 tabular-nums">
              {filteredMovements.length} حركة
            </span>
          </div>
          <ColumnCustomizer
            tableKey="general_ledger"
            columns={GL_COLUMNS}
            visibleColumns={visibleColumns}
            onChange={updateVisibility}
            className="w-full sm:w-auto"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm text-slate-200">
            <thead className="bg-[#0A192F] text-[#C9A227] font-bold border-b border-[#1E3A8A] text-sm">
              <tr>
                {isVisible("entryNumber") && <th className="py-3.5 px-4 font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">رقم القيد</th>}
                {isVisible("date") && <th className="py-3.5 px-4 font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">التاريخ</th>}
                {isVisible("reference") && <th className="py-3.5 px-4 font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">المرجع</th>}
                {isVisible("description") && <th className="py-3.5 px-4 font-bold text-xs sm:text-sm text-[#C9A227]">البيان والشرح</th>}
                {isVisible("debit") && <th className="py-3.5 px-4 text-left font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">مدين (Debit)</th>}
                {isVisible("credit") && <th className="py-3.5 px-4 text-left font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">دائن (Credit)</th>}
                {isVisible("runningBalance") && <th className="py-3.5 px-4 text-left font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">الرصيد الجاري</th>}
                {isVisible("status") && <th className="py-3.5 px-4 text-center font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">الحالة</th>}
                {isVisible("actions") && <th className="py-3.5 px-4 text-center font-bold text-xs sm:text-sm text-[#C9A227] whitespace-nowrap">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/40 font-medium text-slate-200">
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={GL_COLUMNS.filter((c) => isVisible(c.id)).length} className="py-12 text-center text-slate-400 font-bold bg-[#112240]">
                    لا توجد حركات محاسبية مسجلة لهذا الحساب خلال الفترة المحددة
                  </td>
                </tr>
              ) : (
                filteredMovements.map((mov) => (
                  <tr key={mov.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                    {isVisible("entryNumber") && (
                      <td className="py-3.5 px-4 font-mono font-bold text-[#C9A227] text-sm sm:text-base dir-ltr text-right whitespace-nowrap">
                        {mov.entryNumber}
                      </td>
                    )}
                    {isVisible("date") && (
                      <td className="py-3.5 px-4 text-slate-200 font-mono font-medium text-sm whitespace-nowrap" title={formatDualDate(mov.date)}>
                        {formatDate(mov.date)}
                      </td>
                    )}
                    {isVisible("reference") && (
                      <td className="py-3.5 px-4 text-slate-400 font-mono font-medium text-sm whitespace-nowrap">{mov.reference || "-"}</td>
                    )}
                    {isVisible("description") && (
                      <td className="py-3.5 px-4 text-slate-200 whitespace-normal break-words min-w-[200px] max-w-sm text-right font-medium text-sm" title={mov.description}>
                        {mov.description}
                      </td>
                    )}
                    {isVisible("debit") && (
                      <td className="py-3.5 px-4 text-left font-mono font-bold text-rose-400 text-sm sm:text-base dir-ltr whitespace-nowrap">
                        {mov.debit > 0 ? formatNumberOnly(mov.debit) : "-"}
                      </td>
                    )}
                    {isVisible("credit") && (
                      <td className="py-3.5 px-4 text-left font-mono font-bold text-emerald-400 text-sm sm:text-base dir-ltr whitespace-nowrap">
                        {mov.credit > 0 ? formatNumberOnly(mov.credit) : "-"}
                      </td>
                    )}
                    {isVisible("runningBalance") && (
                      <td className="py-3.5 px-4 text-left font-mono font-black text-[#C9A227] text-sm sm:text-base dir-ltr whitespace-nowrap">
                        {formatNumberOnly(mov.runningBalance)}
                      </td>
                    )}
                    {isVisible("status") && (
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-md text-xs font-bold ${
                            mov.status === "POSTED"
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {mov.status === "POSTED" ? "مرحّل" : "مسودة"}
                        </span>
                      </td>
                    )}
                    {isVisible("actions") && (
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setSelectedEntryModal(mov.entry)}
                            className="p-1.5 min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-[#C9A227] hover:text-amber-300 transition-colors border border-[#1E3A8A]/60 cursor-pointer"
                            title="عرض تفاصيل القيد"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
            {filteredMovements.length > 0 && (
              <tfoot className="bg-[#0A192F] font-black border-t-2 border-[#1E3A8A] text-slate-200">
                <tr>
                  <td colSpan={["entryNumber", "date", "reference", "description"].filter((c) => isVisible(c)).length} className="py-3.5 px-4 text-slate-300">
                    الإجمالي للفترة المحددة:
                  </td>
                  {isVisible("debit") && (
                    <td className="py-3.5 px-4 text-left text-rose-400 dir-ltr font-mono whitespace-nowrap">
                      {formatNumberOnly(totalDebit)}
                    </td>
                  )}
                  {isVisible("credit") && (
                    <td className="py-3.5 px-4 text-left text-emerald-400 dir-ltr font-mono whitespace-nowrap">
                      {formatNumberOnly(totalCredit)}
                    </td>
                  )}
                  {isVisible("runningBalance") && (
                    <td className="py-3.5 px-4 text-left text-[#C9A227] dir-ltr font-mono whitespace-nowrap">
                      صافي الحركة: {formatNumberOnly(netMovement)}
                    </td>
                  )}
                  {["status", "actions"].filter((c) => isVisible(c)).length > 0 && (
                    <td colSpan={["status", "actions"].filter((c) => isVisible(c)).length}></td>
                  )}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Entry Details Modal */}
      {selectedEntryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#0A192F]/85 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 sm:px-5 py-4 border-b border-[#1E3A8A]/50 flex items-center justify-between gap-3 bg-[#0A192F]">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-5 h-5 text-[#C9A227] shrink-0" />
                <h3 className="font-extrabold text-[#C9A227] text-sm sm:text-base truncate">
                  تفاصيل القيد المحاسبي: {selectedEntryModal.entryNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntryModal(null)}
                className="min-w-[40px] min-h-[40px] px-3 py-2 inline-flex items-center justify-center whitespace-nowrap text-slate-300 hover:text-white font-bold text-xs rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 transition-colors shrink-0 cursor-pointer"
              >
                إغلاق ✕
              </button>
            </div>
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#0A192F] p-3.5 rounded-xl border border-[#1E3A8A]/50">
                <div>
                  <span className="text-slate-400 font-semibold">التاريخ: </span>
                  <span className="text-slate-200 font-bold font-mono">{selectedEntryModal.date}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold">المرجع: </span>
                  <span className="text-slate-200 font-bold font-mono">{selectedEntryModal.reference || "بدون"}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-slate-400 font-semibold">البيان: </span>
                  <span className="text-slate-200 font-bold">{selectedEntryModal.description}</span>
                </div>
              </div>

              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold">
                      <tr>
                        <th className="py-2.5 px-3 whitespace-nowrap">رقم الحساب</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">اسم الحساب</th>
                        <th className="py-2.5 px-3 text-left whitespace-nowrap">مدين</th>
                        <th className="py-2.5 px-3 text-left whitespace-nowrap">دائن</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/40 text-slate-200 font-medium">
                      {selectedEntryModal.lines.map((l, idx) => (
                        <tr key={idx} className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-[#C9A227] font-bold whitespace-nowrap">{l.accountCode}</td>
                          <td className="py-2.5 px-3 text-slate-200">{l.accountNameAr}</td>
                          <td className="py-2.5 px-3 text-left font-bold font-mono text-rose-400 whitespace-nowrap">
                            {l.debit > 0 ? formatNumberOnly(l.debit) : "-"}
                          </td>
                          <td className="py-2.5 px-3 text-left font-bold font-mono text-emerald-400 whitespace-nowrap">
                            {l.credit > 0 ? formatNumberOnly(l.credit) : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="px-4 sm:px-5 py-3.5 border-t border-[#1E3A8A]/50 bg-[#0A192F]/60 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 w-full">
              <button
                type="button"
                onClick={() => setSelectedEntryModal(null)}
                className="px-4 py-2.5 min-h-[40px] whitespace-nowrap w-full sm:w-auto rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold transition-colors flex items-center justify-center cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {isReconciliationOpen && (
        <BalanceReconciliationForm
          isOpen={isReconciliationOpen}
          onClose={() => setIsReconciliationOpen(false)}
          accounts={accounts}
          journalEntries={journalEntries}
          currencies={currencies}
          displayCurrency={displayCurrency}
        />
      )}
    </div>
  );
};
