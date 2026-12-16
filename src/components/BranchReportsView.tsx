import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  BarChart3,
  Building2,
  Printer,
  Scale,
  TrendingUp,
  Landmark,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Lock,
  Layers,
} from "lucide-react";
import { BackButton } from "./common/BackButton";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { useActiveBranch } from "../hooks/useActiveBranch";

type ReportTab = "TRIAL_BALANCE" | "INCOME_STATEMENT" | "BALANCE_SHEET";
type AccountCategory = "asset" | "liability" | "equity" | "revenue" | "expense";

interface BranchOption {
  id: string;
  branch_name: string;
  branch_code?: string | null;
}

interface RawJournalLine {
  id?: string;
  account_code: string;
  account_name: string;
  account_type?: string | null;
  branch_id?: string | null;
  debit: number;
  credit: number;
}

interface ChartAccountMeta {
  code: string;
  name: string;
  type: AccountCategory;
}

interface AggregatedRow {
  key: string;
  accountCode: string;
  accountName: string;
  category: AccountCategory;
  branchId: string;
  branchName: string;
  debit: number;
  credit: number;
  balance: number;
}

function resolveActiveSlug(): string {
  try {
    return (
      TenantIsolationService.resolveActiveTenant?.() ||
      TenantIsolationService.getActiveTenant?.() ||
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      "medo-tech"
    )
      .trim()
      .toLowerCase();
  } catch {
    return "medo-tech";
  }
}

function toFiniteNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function formatAmount(value: unknown): string {
  const num = toFiniteNumber(value);
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function inferCategory(
  rawType: unknown,
  accountCode: string,
  accountName: string
): AccountCategory {
  const typeNorm = String(rawType || "").trim().toLowerCase();
  if (
    typeNorm === "asset" ||
    typeNorm === "assets" ||
    typeNorm.includes("أصول") ||
    typeNorm.includes("اصل")
  ) {
    return "asset";
  }
  if (
    typeNorm === "liability" ||
    typeNorm === "liabilities" ||
    typeNorm.includes("خصوم") ||
    typeNorm.includes("التزام")
  ) {
    return "liability";
  }
  if (
    typeNorm === "equity" ||
    typeNorm.includes("حقوق") ||
    typeNorm.includes("رأس المال")
  ) {
    return "equity";
  }
  if (
    typeNorm === "revenue" ||
    typeNorm === "revenues" ||
    typeNorm === "income" ||
    typeNorm.includes("إيراد") ||
    typeNorm.includes("ايراد") ||
    typeNorm.includes("مبيعات")
  ) {
    return "revenue";
  }
  if (
    typeNorm === "expense" ||
    typeNorm === "expenses" ||
    typeNorm === "cogs" ||
    typeNorm.includes("مصروف") ||
    typeNorm.includes("تكلفة")
  ) {
    return "expense";
  }

  const code = String(accountCode || "").trim();
  const firstDigit = code.charAt(0);
  if (firstDigit === "1") return "asset";
  if (firstDigit === "2") return "liability";
  if (firstDigit === "3") return "equity";
  if (firstDigit === "4") return "revenue";
  if (firstDigit === "5" || firstDigit === "6" || firstDigit === "7") return "expense";

  const nameLower = String(accountName || "").toLowerCase();
  if (
    nameLower.includes("مبيعات") ||
    nameLower.includes("إيراد") ||
    nameLower.includes("ايراد") ||
    nameLower.includes("revenue") ||
    nameLower.includes("sales")
  ) {
    return "revenue";
  }
  if (
    nameLower.includes("مصروف") ||
    nameLower.includes("رواتب") ||
    nameLower.includes("إيجار") ||
    nameLower.includes("ايجار") ||
    nameLower.includes("تكلفة") ||
    nameLower.includes("expense")
  ) {
    return "expense";
  }
  if (
    nameLower.includes("دائن") ||
    nameLower.includes("مورد") ||
    nameLower.includes("قرض") ||
    nameLower.includes("ضريب") ||
    nameLower.includes("liability")
  ) {
    return "liability";
  }
  if (
    nameLower.includes("رأس المال") ||
    nameLower.includes("حقوق") ||
    nameLower.includes("أرباح محتجزة") ||
    nameLower.includes("equity")
  ) {
    return "equity";
  }
  return "asset";
}

function isMissingRelationError(err: any): boolean {
  const code = String(err?.code || "").trim();
  const msg = String(err?.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

export const BranchReportsView: React.FC = () => {
  const { activeBranchId, isHQ } = useActiveBranch();
  const [activeSlug] = useState<string>(() => resolveActiveSlug());

  const [activeTab, setActiveTab] = useState<ReportTab>("TRIAL_BALANCE");
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(() =>
    isHQ ? activeBranchId || "" : activeBranchId || ""
  );
  const [rawLines, setRawLines] = useState<RawJournalLine[]>([]);
  const [chartMeta, setChartMeta] = useState<Record<string, ChartAccountMeta>>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // مزامنة الفرع عند تغير الصلاحية أو اختيار المبدّل الجانبي
  useEffect(() => {
    if (!isHQ) {
      setSelectedBranchId(activeBranchId || "");
    } else if (activeBranchId) {
      setSelectedBranchId(activeBranchId);
    }
  }, [activeBranchId, isHQ]);

  // جلب قائمة الفروع النشطة للمنشأة
  const fetchBranches = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("branches")
        .select("id, branch_name, branch_code")
        .eq("tenant_slug", activeSlug)
        .eq("is_active", true);

      if (error || !Array.isArray(data)) {
        setBranches([]);
        return;
      }

      const cleanBranches: BranchOption[] = data.map((row: any) => ({
        id: String(row?.id || "").trim(),
        branch_name: String(row?.branch_name || row?.branch_code || row?.id || "فرع"),
        branch_code: row?.branch_code ? String(row.branch_code) : null,
      }));
      setBranches(cleanBranches);
    } catch {
      setBranches([]);
    }
  }, [activeSlug]);

  // جلب دليل الحسابات لتصنيف الحسابات بدقة
  const fetchChartOfAccounts = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("chart_of_accounts")
        .select("code, account_code, name, account_name, type, account_type")
        .eq("tenant_slug", activeSlug);

      if (error || !Array.isArray(data)) {
        setChartMeta({});
        return;
      }

      const map: Record<string, ChartAccountMeta> = {};
      for (const acc of data as any[]) {
        const code = String(acc?.code || acc?.account_code || "").trim();
        if (!code) continue;
        const name = String(acc?.name || acc?.account_name || code).trim();
        const cat = inferCategory(acc?.type || acc?.account_type, code, name);
        map[code] = { code, name, type: cat };
      }
      setChartMeta(map);
    } catch {
      setChartMeta({});
    }
  }, [activeSlug]);

  // جلب حركات القيود لفرع محدد أو لكل الفروع
  const fetchReportLines = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    const targetBranch = !isHQ
      ? (activeBranchId || "").trim()
      : selectedBranchId.trim();

    if (!isHQ && !targetBranch) {
      setRawLines([]);
      setIsLoading(false);
      return;
    }

    try {
      let query = supabase
        .from("journal_entry_lines")
        .select("*")
        .eq("tenant_slug", activeSlug);

      if (targetBranch) {
        query = query.eq("branch_id", targetBranch);
      }

      const { data, error } = await query;

      if (!error && Array.isArray(data)) {
        const mapped: RawJournalLine[] = data.map((row: any) => ({
          id: row?.id ? String(row.id) : undefined,
          account_code: String(row?.account_code || row?.account_id || "").trim(),
          account_name: String(row?.account_name || row?.account_code || "حساب غير مسمى").trim(),
          account_type: row?.account_type ? String(row.account_type) : null,
          branch_id: row?.branch_id ? String(row.branch_id).trim() : null,
          debit: toFiniteNumber(row?.debit),
          credit: toFiniteNumber(row?.credit),
        }));
        setRawLines(mapped);
        setIsLoading(false);
        return;
      }

      // احتياطي آمن في حال تخزين الأسطر في journal_lines + journal_entries
      if (error && isMissingRelationError(error)) {
        let entriesQuery = supabase
          .from("journal_entries")
          .select("id, branch_id")
          .eq("tenant_slug", activeSlug);

        if (targetBranch) {
          entriesQuery = entriesQuery.eq("branch_id", targetBranch);
        }

        const { data: entriesData, error: entriesError } = await entriesQuery;
        if (entriesError || !Array.isArray(entriesData) || entriesData.length === 0) {
          setRawLines([]);
          setIsLoading(false);
          return;
        }

        const entryBranchMap: Record<string, string | null> = {};
        const entryIds: string[] = [];
        for (const entry of entriesData as any[]) {
          const eid = String(entry?.id || "").trim();
          if (!eid) continue;
          entryIds.push(eid);
          entryBranchMap[eid] = entry?.branch_id ? String(entry.branch_id).trim() : null;
        }

        if (entryIds.length === 0) {
          setRawLines([]);
          setIsLoading(false);
          return;
        }

        const { data: linesData, error: linesError } = await supabase
          .from("journal_lines")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .in("journal_id", entryIds);

        if (!linesError && Array.isArray(linesData)) {
          const fallbackMapped: RawJournalLine[] = (linesData as any[]).map((row) => ({
            id: row?.id ? String(row.id) : undefined,
            account_code: String(row?.account_code || row?.account_id || "").trim(),
            account_name: String(row?.account_name || row?.account_code || "حساب غير مسمى").trim(),
            account_type: row?.account_type ? String(row.account_type) : null,
            branch_id: row?.branch_id
              ? String(row.branch_id).trim()
              : entryBranchMap[String(row?.journal_id || "").trim()] || null,
            debit: toFiniteNumber(row?.debit),
            credit: toFiniteNumber(row?.credit),
          }));
          setRawLines(fallbackMapped);
        } else {
          setRawLines([]);
        }
      } else {
        setRawLines([]);
      }
    } catch {
      setRawLines([]);
      setErrorMessage("تعذر تحميل بيانات التقارير حالياً، يرجى المحاولة لاحقاً.");
    } finally {
      setIsLoading(false);
    }
  }, [activeSlug, activeBranchId, isHQ, selectedBranchId]);

  useEffect(() => {
    void fetchBranches();
    void fetchChartOfAccounts();
  }, [fetchBranches, fetchChartOfAccounts]);

  useEffect(() => {
    void fetchReportLines();
  }, [fetchReportLines]);

  const branchNameById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of Array.isArray(branches) ? branches : []) {
      if (b.id) {
        map[b.id] = b.branch_name || b.id;
      }
    }
    return map;
  }, [branches]);

  const effectiveSelectedBranchId = !isHQ
    ? (activeBranchId || "").trim()
    : selectedBranchId.trim();

  const isConsolidated = isHQ && !effectiveSelectedBranchId;

  const activeBranchDisplayName = useMemo(() => {
    if (isConsolidated) return "كل الفروع (مجمّع)";
    const id = effectiveSelectedBranchId;
    if (!id) return "الفرع النشط غير محدد";
    return branchNameById[id] || id;
  }, [isConsolidated, effectiveSelectedBranchId, branchNameById]);

  // تجميع الحركات حسب الحساب (وعند العرض المجمّع حسب الفرع + الحساب)
  const aggregatedRows = useMemo<AggregatedRow[]>(() => {
    const safeLines = Array.isArray(rawLines) ? rawLines : [];
    const grouped: Record<string, AggregatedRow> = {};

    for (const line of safeLines) {
      const code = String(line.account_code || "").trim() || "—";
      const meta = chartMeta[code];
      const name = String(line.account_name || meta?.name || code).trim() || "حساب";
      const category = meta?.type || inferCategory(line.account_type, code, name);
      const branchId = String(line.branch_id || "").trim() || "UNASSIGNED";
      const branchLabel =
        branchId === "UNASSIGNED"
          ? "غير مصنّف بفرع"
          : branchNameById[branchId] || branchId;

      const key = isConsolidated ? `${branchId}::${code}::${name}` : `${code}::${name}`;
      if (!grouped[key]) {
        grouped[key] = {
          key,
          accountCode: code,
          accountName: name,
          category,
          branchId,
          branchName: branchLabel,
          debit: 0,
          credit: 0,
          balance: 0,
        };
      }
      grouped[key].debit += toFiniteNumber(line.debit);
      grouped[key].credit += toFiniteNumber(line.credit);
      grouped[key].balance = grouped[key].debit - grouped[key].credit;
    }

    return Object.values(grouped).sort((a, b) => {
      const codeCmp = a.accountCode.localeCompare(b.accountCode, "ar");
      if (codeCmp !== 0) return codeCmp;
      return a.branchName.localeCompare(b.branchName, "ar");
    });
  }, [rawLines, chartMeta, branchNameById, isConsolidated]);

  // مجاميع ميزان المراجعة
  const trialBalanceTotals = useMemo(() => {
    const rows = Array.isArray(aggregatedRows) ? aggregatedRows : [];
    const totalDebit = rows.reduce((sum, r) => sum + toFiniteNumber(r.debit), 0);
    const totalCredit = rows.reduce((sum, r) => sum + toFiniteNumber(r.credit), 0);
    const diff = totalDebit - totalCredit;
    return {
      totalDebit,
      totalCredit,
      diff,
      isBalanced: Math.abs(diff) < 0.01,
    };
  }, [aggregatedRows]);

  // حسابات قائمة الدخل
  const incomeStatement = useMemo(() => {
    const rows = Array.isArray(aggregatedRows) ? aggregatedRows : [];
    const revenues = rows
      .filter((r) => r.category === "revenue")
      .map((r) => ({ ...r, netAmount: toFiniteNumber(r.credit) - toFiniteNumber(r.debit) }));
    const expenses = rows
      .filter((r) => r.category === "expense")
      .map((r) => ({ ...r, netAmount: toFiniteNumber(r.debit) - toFiniteNumber(r.credit) }));

    const totalRevenue = revenues.reduce((s, r) => s + r.netAmount, 0);
    const totalExpense = expenses.reduce((s, r) => s + r.netAmount, 0);
    const netProfit = totalRevenue - totalExpense;

    return {
      revenues,
      expenses,
      totalRevenue,
      totalExpense,
      netProfit,
    };
  }, [aggregatedRows]);

  // حسابات الميزانية العمومية + التحقق من التوازن (Document Splitting)
  const balanceSheet = useMemo(() => {
    const rows = Array.isArray(aggregatedRows) ? aggregatedRows : [];
    const assets = rows
      .filter((r) => r.category === "asset")
      .map((r) => ({ ...r, netAmount: toFiniteNumber(r.debit) - toFiniteNumber(r.credit) }));
    const liabilities = rows
      .filter((r) => r.category === "liability")
      .map((r) => ({ ...r, netAmount: toFiniteNumber(r.credit) - toFiniteNumber(r.debit) }));
    const equity = rows
      .filter((r) => r.category === "equity")
      .map((r) => ({ ...r, netAmount: toFiniteNumber(r.credit) - toFiniteNumber(r.debit) }));

    const totalAssets = assets.reduce((s, r) => s + r.netAmount, 0);
    const totalLiabilities = liabilities.reduce((s, r) => s + r.netAmount, 0);
    const totalEquity = equity.reduce((s, r) => s + r.netAmount, 0);
    const netProfit = toFiniteNumber(incomeStatement.netProfit);
    const totalLiabilitiesAndEquity = totalLiabilities + totalEquity + netProfit;
    const difference = totalAssets - totalLiabilitiesAndEquity;
    const isBalanced = Math.abs(difference) < 0.01;

    return {
      assets,
      liabilities,
      equity,
      totalAssets,
      totalLiabilities,
      totalEquity,
      netProfit,
      totalLiabilitiesAndEquity,
      difference,
      isBalanced,
    };
  }, [aggregatedRows, incomeStatement.netProfit]);

  const handlePrint = () => {
    if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
    }
  };

  const hasData = Array.isArray(aggregatedRows) && aggregatedRows.length > 0;

  return (
    <div
      className="min-h-screen bg-[#0A192F] text-slate-100 p-4 md:p-6 space-y-6"
      dir="rtl"
    >
      {/* Header */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="print:hidden">
              <BackButton />
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 flex items-center justify-center shrink-0">
              <BarChart3 className="w-6 h-6 text-[#C9A227]" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-black text-white">
                تقارير الفروع والتقارير المجمّعة
              </h1>
              <p className="text-xs md:text-sm text-slate-400 mt-0.5">
                ميزان المراجعة، قائمة الدخل، والميزانية العمومية وفق معيار تقسيم المستندات (Document Splitting)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <button
              type="button"
              onClick={() => void fetchReportLines()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/70 text-slate-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 text-[#C9A227] ${isLoading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-colors cursor-pointer shadow-sm"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة التقرير</span>
            </button>
          </div>
        </div>

        {/* شريط الفلترة أعلى الشاشة */}
        <div className="mt-5 pt-4 border-t border-[#1E3A8A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#C9A227]">
              <Building2 className="w-4 h-4" />
              <span>نطاق التقرير:</span>
            </div>

            {isHQ ? (
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                aria-label="اختيار الفرع للتقرير"
                className="min-w-[230px] bg-[#0A192F] border border-[#C9A227]/50 focus:border-[#C9A227] rounded-xl px-3 py-2 text-xs font-bold text-white outline-none cursor-pointer"
              >
                <option value="" className="bg-[#0A192F] text-[#C9A227]">
                  كل الفروع (مجمّع)
                </option>
                {(Array.isArray(branches) ? branches : []).map((b) => (
                  <option key={b.id} value={b.id} className="bg-[#0A192F] text-slate-100">
                    {b.branch_name}
                    {b.branch_code ? ` (${b.branch_code})` : ""}
                  </option>
                ))}
              </select>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold">
                <Lock className="w-3.5 h-3.5" />
                <span>{activeBranchDisplayName}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Layers className="w-4 h-4 text-[#C9A227]" />
            <span>النطاق الحالي:</span>
            <span className="font-bold text-white">{activeBranchDisplayName}</span>
          </div>
        </div>
      </div>

      {/* التبويبات الثلاثة */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab("TRIAL_BALANCE")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer border ${
            activeTab === "TRIAL_BALANCE"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] shadow-md"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/60 hover:border-[#C9A227]/50 hover:text-white"
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>ميزان المراجعة</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("INCOME_STATEMENT")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer border ${
            activeTab === "INCOME_STATEMENT"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] shadow-md"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/60 hover:border-[#C9A227]/50 hover:text-white"
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>قائمة الدخل</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("BALANCE_SHEET")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all cursor-pointer border ${
            activeTab === "BALANCE_SHEET"
              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] shadow-md"
              : "bg-[#112240] text-slate-300 border-[#1E3A8A]/60 hover:border-[#C9A227]/50 hover:text-white"
          }`}
        >
          <Landmark className="w-4 h-4" />
          <span>الميزانية العمومية</span>
        </button>
      </div>

      {/* محتوى التقارير */}
      {errorMessage && (
        <div className="bg-amber-950/40 border border-amber-500/40 text-amber-200 rounded-xl p-4 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-10 text-center text-slate-300 text-sm font-bold">
          جاري تحميل البيانات المالية للفرع...
        </div>
      ) : !hasData ? (
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-12 text-center space-y-2">
          <BarChart3 className="w-10 h-10 text-[#C9A227]/60 mx-auto" />
          <p className="text-base font-bold text-white">لا توجد بيانات للفرع المحدد</p>
          <p className="text-xs text-slate-400">
            لم يتم تسجيل حركات قيود محاسبية مرتبطة بهذا النطاق حتى الآن.
          </p>
        </div>
      ) : (
        <>
          {/* 1. ميزان المراجعة */}
          {activeTab === "TRIAL_BALANCE" && (
            <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl overflow-hidden shadow-lg">
              <div className="p-4 border-b border-[#1E3A8A]/60 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-black text-white">ميزان المراجعة</h2>
                  <p className="text-xs text-slate-400">النطاق: {activeBranchDisplayName}</p>
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    trialBalanceTotals.isBalanced
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300"
                      : "bg-rose-950/40 border-rose-500/40 text-rose-300"
                  }`}
                >
                  {trialBalanceTotals.isBalanced ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>الميزان متوازن</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4" />
                      <span>فرق الميزان: {formatAmount(trialBalanceTotals.diff)}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs md:text-sm">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]/60">
                    <tr>
                      <th className="py-3 px-4 font-bold">رقم الحساب</th>
                      <th className="py-3 px-4 font-bold">اسم الحساب</th>
                      {isConsolidated && <th className="py-3 px-4 font-bold">الفرع</th>}
                      <th className="py-3 px-4 font-bold text-left">مدين</th>
                      <th className="py-3 px-4 font-bold text-left">دائن</th>
                      <th className="py-3 px-4 font-bold text-left">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40">
                    {aggregatedRows.map((row) => (
                      <tr key={row.key} className="hover:bg-[#0A192F]/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono text-slate-300">{row.accountCode}</td>
                        <td className="py-2.5 px-4 font-bold text-white">{row.accountName}</td>
                        {isConsolidated && (
                          <td className="py-2.5 px-4 text-xs text-[#C9A227] font-semibold">
                            {row.branchName}
                          </td>
                        )}
                        <td className="py-2.5 px-4 text-left font-mono tabular-nums text-emerald-300">
                          {formatAmount(row.debit)}
                        </td>
                        <td className="py-2.5 px-4 text-left font-mono tabular-nums text-amber-300">
                          {formatAmount(row.credit)}
                        </td>
                        <td className="py-2.5 px-4 text-left font-mono tabular-nums font-bold text-white">
                          {formatAmount(row.balance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#0A192F] border-t-2 border-[#C9A227]/50 font-black">
                    <tr>
                      <td colSpan={isConsolidated ? 3 : 2} className="py-3 px-4 text-[#C9A227]">
                        الإجمالي العام
                      </td>
                      <td className="py-3 px-4 text-left font-mono tabular-nums text-emerald-300">
                        {formatAmount(trialBalanceTotals.totalDebit)}
                      </td>
                      <td className="py-3 px-4 text-left font-mono tabular-nums text-amber-300">
                        {formatAmount(trialBalanceTotals.totalCredit)}
                      </td>
                      <td className="py-3 px-4 text-left font-mono tabular-nums text-white">
                        {formatAmount(trialBalanceTotals.diff)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* 2. قائمة الدخل */}
          {activeTab === "INCOME_STATEMENT" && (
            <div className="space-y-4">
              {/* بطاقات ملخص قائمة الدخل */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-4">
                  <p className="text-xs text-slate-400">إجمالي الإيرادات</p>
                  <p className="text-xl font-black text-emerald-300 font-mono tabular-nums mt-1">
                    {formatAmount(incomeStatement.totalRevenue)}
                  </p>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-4">
                  <p className="text-xs text-slate-400">إجمالي المصروفات</p>
                  <p className="text-xl font-black text-amber-300 font-mono tabular-nums mt-1">
                    {formatAmount(incomeStatement.totalExpense)}
                  </p>
                </div>
                <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-4">
                  <p className="text-xs text-[#C9A227] font-bold">
                    {incomeStatement.netProfit >= 0 ? "صافي الربح" : "صافي الخسارة"}
                  </p>
                  <p
                    className={`text-xl font-black font-mono tabular-nums mt-1 ${
                      incomeStatement.netProfit >= 0 ? "text-emerald-300" : "text-rose-400"
                    }`}
                  >
                    {formatAmount(incomeStatement.netProfit)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* الإيرادات */}
                <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-[#1E3A8A]/60 bg-[#0A192F]/60">
                    <h3 className="text-sm font-black text-emerald-300">الإيرادات (Revenue)</h3>
                  </div>
                  {incomeStatement.revenues.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-400">
                      لا توجد إيرادات مسجلة للفرع المحدد
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-xs md:text-sm">
                        <thead className="bg-[#0A192F] text-[#C9A227]">
                          <tr>
                            <th className="py-2.5 px-4">الحساب</th>
                            {isConsolidated && <th className="py-2.5 px-4">الفرع</th>}
                            <th className="py-2.5 px-4 text-left">المبلغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E3A8A]/40">
                          {incomeStatement.revenues.map((r) => (
                            <tr key={r.key}>
                              <td className="py-2.5 px-4">
                                <span className="font-mono text-slate-400 ml-2">{r.accountCode}</span>
                                <span className="font-bold text-white">{r.accountName}</span>
                              </td>
                              {isConsolidated && (
                                <td className="py-2.5 px-4 text-xs text-[#C9A227]">{r.branchName}</td>
                              )}
                              <td className="py-2.5 px-4 text-left font-mono tabular-nums text-emerald-300 font-bold">
                                {formatAmount(r.netAmount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* المصروفات */}
                <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-[#1E3A8A]/60 bg-[#0A192F]/60">
                    <h3 className="text-sm font-black text-amber-300">المصروفات (Expense)</h3>
                  </div>
                  {incomeStatement.expenses.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-400">
                      لا توجد مصروفات مسجلة للفرع المحدد
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-xs md:text-sm">
                        <thead className="bg-[#0A192F] text-[#C9A227]">
                          <tr>
                            <th className="py-2.5 px-4">الحساب</th>
                            {isConsolidated && <th className="py-2.5 px-4">الفرع</th>}
                            <th className="py-2.5 px-4 text-left">المبلغ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E3A8A]/40">
                          {incomeStatement.expenses.map((r) => (
                            <tr key={r.key}>
                              <td className="py-2.5 px-4">
                                <span className="font-mono text-slate-400 ml-2">{r.accountCode}</span>
                                <span className="font-bold text-white">{r.accountName}</span>
                              </td>
                              {isConsolidated && (
                                <td className="py-2.5 px-4 text-xs text-[#C9A227]">{r.branchName}</td>
                              )}
                              <td className="py-2.5 px-4 text-left font-mono tabular-nums text-amber-300 font-bold">
                                {formatAmount(r.netAmount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 3. الميزانية العمومية */}
          {activeTab === "BALANCE_SHEET" && (
            <div className="space-y-4">
              {/* شريط التحقق من معادلة الميزانية */}
              <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-black text-white">الميزانية العمومية</h2>
                  <p className="text-xs text-slate-400">
                    الأصول = الخصوم + حقوق الملكية + صافي الربح
                  </p>
                </div>
                <div
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                    balanceSheet.isBalanced
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-300"
                      : "bg-rose-950/40 border-rose-500/40 text-rose-300"
                  }`}
                >
                  {balanceSheet.isBalanced ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>الميزانية متوازنة (Document Splitting متوافق)</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-4 h-4" />
                      <span>يوجد فرق توازن: {formatAmount(balanceSheet.difference)}</span>
                    </>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* جانب الأصول */}
                <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-[#1E3A8A]/60 bg-[#0A192F]/60 flex items-center justify-between">
                    <h3 className="text-sm font-black text-[#C9A227]">الأصول</h3>
                    <span className="text-sm font-mono font-black text-white tabular-nums">
                      {formatAmount(balanceSheet.totalAssets)}
                    </span>
                  </div>
                  {balanceSheet.assets.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-400">لا توجد أصول مسجلة</p>
                  ) : (
                    <div className="overflow-x-auto flex-1">
                      <table className="w-full text-right text-xs md:text-sm">
                        <thead className="bg-[#0A192F] text-[#C9A227]">
                          <tr>
                            <th className="py-2.5 px-4">الحساب</th>
                            {isConsolidated && <th className="py-2.5 px-4">الفرع</th>}
                            <th className="py-2.5 px-4 text-left">الرصيد</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E3A8A]/40">
                          {balanceSheet.assets.map((r) => (
                            <tr key={r.key}>
                              <td className="py-2.5 px-4">
                                <span className="font-mono text-slate-400 ml-2">{r.accountCode}</span>
                                <span className="font-bold text-white">{r.accountName}</span>
                              </td>
                              {isConsolidated && (
                                <td className="py-2.5 px-4 text-xs text-[#C9A227]">{r.branchName}</td>
                              )}
                              <td className="py-2.5 px-4 text-left font-mono tabular-nums text-white font-bold">
                                {formatAmount(r.netAmount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* جانب الخصوم وحقوق الملكية وصافي الربح */}
                <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl overflow-hidden flex flex-col">
                  <div className="p-4 border-b border-[#1E3A8A]/60 bg-[#0A192F]/60 flex items-center justify-between">
                    <h3 className="text-sm font-black text-[#C9A227]">
                      الخصوم + حقوق الملكية + صافي الربح
                    </h3>
                    <span className="text-sm font-mono font-black text-white tabular-nums">
                      {formatAmount(balanceSheet.totalLiabilitiesAndEquity)}
                    </span>
                  </div>

                  <div className="p-4 space-y-4 flex-1">
                    {/* الخصوم */}
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
                        <span>الخصوم</span>
                        <span className="font-mono tabular-nums">
                          {formatAmount(balanceSheet.totalLiabilities)}
                        </span>
                      </div>
                      {balanceSheet.liabilities.length === 0 ? (
                        <p className="text-xs text-slate-500">لا توجد خصوم مسجلة</p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-[#1E3A8A]/40">
                          <table className="w-full text-right text-xs">
                            <tbody className="divide-y divide-[#1E3A8A]/40">
                              {balanceSheet.liabilities.map((r) => (
                                <tr key={r.key}>
                                  <td className="py-2 px-3">
                                    <span className="font-mono text-slate-400 ml-1.5">
                                      {r.accountCode}
                                    </span>
                                    <span className="text-white font-semibold">
                                      {r.accountName}
                                    </span>
                                  </td>
                                  {isConsolidated && (
                                    <td className="py-2 px-3 text-[#C9A227]">{r.branchName}</td>
                                  )}
                                  <td className="py-2 px-3 text-left font-mono tabular-nums text-white">
                                    {formatAmount(r.netAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* حقوق الملكية */}
                    <div>
                      <div className="flex items-center justify-between text-xs font-bold text-slate-300 mb-2">
                        <span>حقوق الملكية</span>
                        <span className="font-mono tabular-nums">
                          {formatAmount(balanceSheet.totalEquity)}
                        </span>
                      </div>
                      {balanceSheet.equity.length === 0 ? (
                        <p className="text-xs text-slate-500">لا توجد بنود حقوق ملكية مسجلة</p>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-[#1E3A8A]/40">
                          <table className="w-full text-right text-xs">
                            <tbody className="divide-y divide-[#1E3A8A]/40">
                              {balanceSheet.equity.map((r) => (
                                <tr key={r.key}>
                                  <td className="py-2 px-3">
                                    <span className="font-mono text-slate-400 ml-1.5">
                                      {r.accountCode}
                                    </span>
                                    <span className="text-white font-semibold">
                                      {r.accountName}
                                    </span>
                                  </td>
                                  {isConsolidated && (
                                    <td className="py-2 px-3 text-[#C9A227]">{r.branchName}</td>
                                  )}
                                  <td className="py-2 px-3 text-left font-mono tabular-nums text-white">
                                    {formatAmount(r.netAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* صافي الربح / الخسارة المرحّل */}
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-xs font-bold">
                      <span className="text-[#C9A227]">صافي الربح / الخسارة للفترة</span>
                      <span
                        className={`font-mono tabular-nums ${
                          balanceSheet.netProfit >= 0 ? "text-emerald-300" : "text-rose-400"
                        }`}
                      >
                        {formatAmount(balanceSheet.netProfit)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default BranchReportsView;
