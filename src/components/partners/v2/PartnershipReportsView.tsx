import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  FileBarChart2,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Send,
  Share2,
  Smartphone,
  Trash2,
  Users,
  X,
  Link2,
  TrendingUp,
} from "lucide-react";
import type { ERPUser } from "../../../types/erp";
import {
  EXPENSE_CATEGORIES,
  YEAR_POSITION_CONFIGS,
  computePartnerCurrentTotals,
  deletePartnerCurrentAccountEntry,
  fetchExpenseItemsByYear,
  fetchPositionStatementsByYear,
  generateShareToken,
  getPartnerCurrentAccount,
  insertPartnerCurrentAccountEntry,
  saveExpenseItemsByYear,
  saveShareReportToDB,
  updatePartnerCurrentAccountEntry,
  upsertPartnershipFinancialStatement,
  type ExpenseDetailItem,
  type PartnerCurrentAccountLine,
  type PartnerCurrentEntryType,
  type PartnershipShareReportSnapshot,
  type PositionManagedYear,
  type PositionYearBalanceDefaults,
  type PositionYearIncomeDefaults,
} from "../../../services/partnershipV2Service";

interface PartnershipReportsViewProps {
  activeSlug: string;
  companyName?: string;
  currentUser?: ERPUser;
}

type ReportSubTab = "PL" | "EXPENSES" | "CURRENT_ACCOUNTS";
type AllowedEntryType = Exclude<PartnerCurrentEntryType, "OPENING_BALANCE">;

interface ExtendedIncomeState extends PositionYearIncomeDefaults {
  fuelExpense: number;
  rentExpense: number;
}

interface PartnerSummarySnapshot {
  name: string;
  accountName: string;
  shares: number;
  capital: number;
  withdrawals: number;
  repayments: number;
  profitsAndSalary: number;
  netCurrentBalance: number;
}

const YEARS: PositionManagedYear[] = [2022, 2023, 2024, 2025, 2026];

const ENTRY_TYPE_LABELS: Record<PartnerCurrentEntryType, string> = {
  CAPITAL: "رأس مال",
  WITHDRAWAL: "مسحوبات",
  TRANSFER: "تحويل",
  REPAYMENT: "سداد",
  PROFIT: "أرباح / راتب",
  OPENING_BALANCE: "رصيد افتتاحي",
};

const EDITABLE_ENTRY_TYPES: AllowedEntryType[] = [
  "CAPITAL",
  "WITHDRAWAL",
  "TRANSFER",
  "REPAYMENT",
  "PROFIT",
];

function r2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function fmt(n: number): string {
  return (Number(n) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function parseNumeric(raw: string): number {
  const cleaned = String(raw || "").replace(/,/g, "").trim();
  const val = Number(cleaned);
  return Number.isFinite(val) ? r2(val) : 0;
}

function buildIncomeFromConfig(year: PositionManagedYear, saved?: Record<string, any> | null): ExtendedIncomeState {
  const def = YEAR_POSITION_CONFIGS[year].defaultIncome;
  return {
    sales: saved?.sales !== undefined ? Number(saved.sales) : def.sales,
    salesReturns: saved?.salesReturns !== undefined ? Number(saved.salesReturns) : def.salesReturns,
    purchases: saved?.purchases !== undefined ? Number(saved.purchases) : def.purchases,
    purchaseReturns: saved?.purchaseReturns !== undefined ? Number(saved.purchaseReturns) : def.purchaseReturns,
    openingInventory: saved?.openingInventory !== undefined ? Number(saved.openingInventory) : def.openingInventory,
    closingInventory: saved?.closingInventory !== undefined ? Number(saved.closingInventory) : def.closingInventory,
    opex: saved?.opex !== undefined ? Number(saved.opex) : def.opex,
    fuelExpense: saved?.fuelExpense !== undefined ? Number(saved.fuelExpense) : 0,
    rentExpense: saved?.rentExpense !== undefined ? Number(saved.rentExpense) : 0,
    badrSalary: saved?.badrSalary !== undefined ? Number(saved.badrSalary) : def.badrSalary,
    mgmtFeeOverride:
      saved && "mgmtFeeOverride" in saved
        ? saved.mgmtFeeOverride === null
          ? null
          : Number(saved.mgmtFeeOverride)
        : def.mgmtFeeOverride,
  };
}

function buildBalanceFromConfig(year: PositionManagedYear, saved?: Record<string, any> | null): PositionYearBalanceDefaults {
  const def = YEAR_POSITION_CONFIGS[year].defaultBalance;
  return {
    cash: saved?.cash !== undefined ? Number(saved.cash) : def.cash,
    receivables: saved?.receivables !== undefined ? Number(saved.receivables) : def.receivables,
    inventory: saved?.inventory !== undefined ? Number(saved.inventory) : def.inventory,
    decor: saved?.decor !== undefined ? Number(saved.decor) : def.decor,
    payables: saved?.payables !== undefined ? Number(saved.payables) : def.payables,
    badrDebt: saved?.badrDebt !== undefined ? Number(saved.badrDebt) : def.badrDebt,
    capital: saved?.capital !== undefined ? Number(saved.capital) : def.capital,
    retainedEarnings: saved?.retainedEarnings !== undefined ? Number(saved.retainedEarnings) : def.retainedEarnings,
  };
}

function openExternalLink(url: string): void {
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } catch (err) {
    console.warn("External link navigation fallback:", err);
  }
}

export const PartnershipReportsView: React.FC<PartnershipReportsViewProps> = ({
  activeSlug,
  companyName = "المنشأة النشطة",
  currentUser,
}) => {
  const actorName = currentUser?.name || "الإدارة المعتمدة";

  const [activeYear, setActiveYear] = useState<PositionManagedYear>(2022);
  const [subTab, setSubTab] = useState<ReportSubTab>("PL");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Statements state
  const [income, setIncome] = useState<ExtendedIncomeState>(() => buildIncomeFromConfig(2022));
  const [balance, setBalance] = useState<PositionYearBalanceDefaults>(() => buildBalanceFromConfig(2022));
  const [expenses, setExpenses] = useState<ExpenseDetailItem[]>([]);

  // Inline editing for P&L
  const [editingPlField, setEditingPlField] = useState<keyof ExtendedIncomeState | null>(null);
  const [editingPlDraft, setEditingPlDraft] = useState("");

  // Expenses editing
  const [newExpDate, setNewExpDate] = useState(`${2022}-12-31`);
  const [newExpDesc, setNewExpDesc] = useState("");
  const [newExpCat, setNewExpCat] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [newExpAmount, setNewExpAmount] = useState("");
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [editingExpDraft, setEditingExpDraft] = useState<ExpenseDetailItem | null>(null);

  // Partner current accounts
  const [selectedPartnerName, setSelectedPartnerName] = useState<string>(
    YEAR_POSITION_CONFIGS[2022].partners[0]?.name || ""
  );
  const [partnerLines, setPartnerLines] = useState<PartnerCurrentAccountLine[]>([]);
  const [partnerSummaries, setPartnerSummaries] = useState<PartnerSummarySnapshot[]>([]);
  const [loadingPartner, setLoadingPartner] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [entryDraft, setEntryDraft] = useState<{
    entry_date: string;
    entry_type: AllowedEntryType;
    description: string;
    debit: string;
    credit: string;
  } | null>(null);
  const [newEntry, setNewEntry] = useState<{
    entry_date: string;
    entry_type: AllowedEntryType;
    description: string;
    counter_account: string;
    debit: string;
    credit: string;
  }>({
    entry_date: `${2022}-12-31`,
    entry_type: "WITHDRAWAL",
    description: "",
    counter_account: "الصندوق",
    debit: "",
    credit: "",
  });

  // Modals: Comprehensive Report & Smart Share
  const [showComprehensiveModal, setShowComprehensiveModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [generatedShare, setGeneratedShare] = useState<{
    token: string;
    url: string;
    expiresAt: string;
    cloudSaved: boolean;
  } | null>(null);

  const showNotice = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const config = YEAR_POSITION_CONFIGS[activeYear];

  const computeTotalsFromLines = useCallback((lines: PartnerCurrentAccountLine[]) => {
    let capital = 0;
    let withdrawals = 0;
    let repayments = 0;
    let profitsAndSalary = 0;
    let totalDebit = 0;
    let totalCredit = 0;

    lines.forEach((line) => {
      const dr = Number(line.debit || 0);
      const cr = Number(line.credit || 0);
      totalDebit += dr;
      totalCredit += cr;
      if (line.entry_type === "CAPITAL") capital += cr - dr;
      else if (line.entry_type === "WITHDRAWAL" || line.entry_type === "TRANSFER") withdrawals += dr - cr;
      else if (line.entry_type === "REPAYMENT") repayments += cr - dr;
      else if (line.entry_type === "PROFIT" || line.entry_type === "OPENING_BALANCE") {
        profitsAndSalary += cr - dr;
      }
    });

    return {
      capital: r2(capital),
      withdrawals: r2(withdrawals),
      repayments: r2(repayments),
      profitsAndSalary: r2(profitsAndSalary),
      totalDebit: r2(totalDebit),
      totalCredit: r2(totalCredit),
      netCurrentBalance: r2(totalCredit - totalDebit),
    };
  }, []);

  const loadPartnerLedger = useCallback(
    async (year: PositionManagedYear, partnerName: string) => {
      if (!activeSlug || !partnerName) return;
      setLoadingPartner(true);
      try {
        const res = await getPartnerCurrentAccount(activeSlug, partnerName, year);
        const computed = computePartnerCurrentTotals(res.lines || []);
        setPartnerLines(computed.lines);
      } catch (err) {
        console.warn("loadPartnerLedger error:", err);
        setPartnerLines([]);
      } finally {
        setLoadingPartner(false);
      }
    },
    [activeSlug]
  );

  const loadAllPartnerSummaries = useCallback(
    async (year: PositionManagedYear) => {
      const specs = YEAR_POSITION_CONFIGS[year].partners;
      const list: PartnerSummarySnapshot[] = [];
      for (const p of specs) {
        try {
          const res = await getPartnerCurrentAccount(activeSlug, p.name, year);
          const t = computeTotalsFromLines(res.lines || []);
          list.push({
            name: p.name,
            accountName: p.accountName,
            shares: p.shares,
            capital: t.capital || p.capital,
            withdrawals: t.withdrawals,
            repayments: t.repayments,
            profitsAndSalary: t.profitsAndSalary,
            netCurrentBalance: t.netCurrentBalance,
          });
        } catch {
          list.push({
            name: p.name,
            accountName: p.accountName,
            shares: p.shares,
            capital: p.capital,
            withdrawals: 0,
            repayments: 0,
            profitsAndSalary: 0,
            netCurrentBalance: p.capital,
          });
        }
      }
      setPartnerSummaries(list);
    },
    [activeSlug, computeTotalsFromLines]
  );

  const loadYearData = useCallback(
    async (year: PositionManagedYear) => {
      if (!activeSlug) return;
      setLoading(true);
      try {
        const [statements, expItems] = await Promise.all([
          fetchPositionStatementsByYear(activeSlug, year),
          fetchExpenseItemsByYear(activeSlug, year),
        ]);

        const nextIncome = buildIncomeFromConfig(year, statements.income);
        const nextBalance = buildBalanceFromConfig(year, statements.balanceSheet);
        setIncome(nextIncome);
        setBalance(nextBalance);

        // Fallback to income.detailedExpenses if dedicated statement_type='expenses' wasn't stored
        const fallbackExp = Array.isArray((statements.income as any)?.detailedExpenses)
          ? ((statements.income as any).detailedExpenses as ExpenseDetailItem[])
          : [];
        setExpenses(expItems.length > 0 ? expItems : fallbackExp);

        setNewExpDate(`${year}-12-31`);
        setNewEntry((prev) => ({ ...prev, entry_date: `${year}-12-31` }));

        const firstPartner = YEAR_POSITION_CONFIGS[year].partners[0]?.name || "";
        const targetPartner = YEAR_POSITION_CONFIGS[year].partners.some(
          (p) => p.name === selectedPartnerName
        )
          ? selectedPartnerName
          : firstPartner;
        setSelectedPartnerName(targetPartner);

        await Promise.all([
          loadPartnerLedger(year, targetPartner),
          loadAllPartnerSummaries(year),
        ]);
      } catch (err) {
        showNotice("err", `تعذر تحميل بيانات سنة ${year}`);
        console.warn("loadYearData error:", err);
      } finally {
        setLoading(false);
      }
    },
    [activeSlug, selectedPartnerName, loadPartnerLedger, loadAllPartnerSummaries, showNotice]
  );

  useEffect(() => {
    void loadYearData(activeYear);
    setGeneratedShare(null);
  }, [activeYear, activeSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  // Computed Income Statement (Double-Entry)
  const incomeComputed = useMemo(() => {
    const netSales = r2(income.sales - income.salesReturns);
    const cogs = r2(
      income.openingInventory + income.purchases - income.purchaseReturns - income.closingInventory
    );
    const grossProfit = r2(netSales - cogs);
    const totalOperatingExpenses = r2(income.opex + income.fuelExpense + income.rentExpense);
    const profitBeforeMgmt = r2(grossProfit - totalOperatingExpenses - income.badrSalary);
    const mgmtFee = r2(
      income.mgmtFeeOverride !== null
        ? income.mgmtFeeOverride
        : profitBeforeMgmt > 0
          ? profitBeforeMgmt * 0.1
          : 0
    );
    const netProfit = r2(profitBeforeMgmt - mgmtFee);

    // Double-entry check for P&L account:
    // Debit side = COGS + Opex + Fuel + Rent + Badr Salary + Mgmt Fee + max(0, Net Profit)
    // Credit side = Net Sales + max(0, -Net Profit)
    const totalDebit = r2(cogs + totalOperatingExpenses + income.badrSalary + mgmtFee + Math.max(0, netProfit));
    const totalCredit = r2(netSales + Math.max(0, -netProfit));
    const diff = r2(totalDebit - totalCredit);
    return {
      netSales,
      cogs,
      grossProfit,
      totalOperatingExpenses,
      profitBeforeMgmt,
      mgmtFee,
      netProfit,
      totalDebit,
      totalCredit,
      diff,
      isBalanced: Math.abs(diff) <= 0.05,
    };
  }, [income]);

  // Computed Balance Sheet (Accounting Equation: Assets = Liabilities + Equity)
  const balanceComputed = useMemo(() => {
    const totalAssets = r2(balance.cash + balance.receivables + balance.inventory + balance.decor);
    const totalLiabEquity = r2(
      balance.payables + balance.badrDebt + balance.capital + balance.retainedEarnings
    );
    const diff = r2(totalAssets - totalLiabEquity);
    return {
      totalAssets,
      totalLiabEquity,
      diff,
      isBalanced: Math.abs(diff) <= 0.05,
    };
  }, [balance]);

  // Expenses totals
  const expensesTotal = useMemo(
    () => r2(expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0)),
    [expenses]
  );

  // Selected partner totals
  const selectedPartnerTotals = useMemo(
    () => computeTotalsFromLines(partnerLines),
    [partnerLines, computeTotalsFromLines]
  );

  // Save Income Statement automatically to Supabase
  const persistIncomeStatement = useCallback(
    async (next: ExtendedIncomeState) => {
      setSaving(true);
      try {
        const netSales = r2(next.sales - next.salesReturns);
        const cogs = r2(
          next.openingInventory + next.purchases - next.purchaseReturns - next.closingInventory
        );
        const grossProfit = r2(netSales - cogs);
        const totalOp = r2(next.opex + next.fuelExpense + next.rentExpense);
        const profitBeforeMgmt = r2(grossProfit - totalOp - next.badrSalary);
        const mgmtFee = r2(
          next.mgmtFeeOverride !== null
            ? next.mgmtFeeOverride
            : profitBeforeMgmt > 0
              ? profitBeforeMgmt * 0.1
              : 0
        );
        const netProfit = r2(profitBeforeMgmt - mgmtFee);
        const totalDebit = r2(cogs + totalOp + next.badrSalary + mgmtFee + Math.max(0, netProfit));
        const totalCredit = r2(netSales + Math.max(0, -netProfit));

        await upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: activeYear,
            statement_type: "income",
            data: {
              ...next,
              netSales,
              cogs,
              grossProfit,
              mgmtFee,
              netProfit,
              detailedExpenses: expenses,
              detailedExpensesTotal: expensesTotal,
            },
            total_debit: totalDebit,
            total_credit: totalCredit,
            is_balanced: Math.abs(totalDebit - totalCredit) <= 0.05,
          },
          actorName
        );
        showNotice("ok", `تم حفظ قائمة الأرباح والخسائر لسنة ${activeYear} في Supabase`);
      } catch (err) {
        showNotice("err", `تعذر حفظ قائمة الأرباح والخسائر: ${(err as Error).message}`);
      } finally {
        setSaving(false);
      }
    },
    [activeSlug, activeYear, actorName, expenses, expensesTotal, showNotice]
  );

  const commitPlEdit = async () => {
    if (!editingPlField) return;
    const val = parseNumeric(editingPlDraft);
    const next: ExtendedIncomeState = {
      ...income,
      [editingPlField]: val,
    };
    setIncome(next);
    setEditingPlField(null);
    setEditingPlDraft("");
    await persistIncomeStatement(next);
  };

  // Expenses CRUD
  const handleAddExpense = async () => {
    const desc = newExpDesc.trim();
    const amount = parseNumeric(newExpAmount);
    if (!desc || amount <= 0) {
      showNotice("err", "أدخل بيان المصروف ومبلغاً أكبر من الصفر");
      return;
    }
    const nextItem: ExpenseDetailItem = {
      id: `exp-${activeYear}-${Date.now()}`,
      date: newExpDate || `${activeYear}-12-31`,
      description: desc,
      category: newExpCat || "يومية",
      amount,
    };
    const nextList = [...expenses, nextItem];
    setExpenses(nextList);
    setNewExpDesc("");
    setNewExpAmount("");
    setSaving(true);
    try {
      const res = await saveExpenseItemsByYear(activeSlug, activeYear, nextList, actorName);
      showNotice(
        "ok",
        res.savedTo === "expenses"
          ? `تم إضافة بند المصروف وحفظه (${res.count} بنود)`
          : "تم الحفظ ضمن بيانات قائمة الدخل (تحقق من قيد CHECK لـ statement_type)"
      );
    } catch (err) {
      showNotice("err", `تعذر حفظ بند المصروف: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExpenseEdit = async () => {
    if (!editingExpDraft) return;
    const nextList = expenses.map((row) =>
      row.id === editingExpDraft.id
        ? { ...editingExpDraft, amount: r2(Number(editingExpDraft.amount) || 0) }
        : row
    );
    setExpenses(nextList);
    setEditingExpId(null);
    setEditingExpDraft(null);
    setSaving(true);
    try {
      await saveExpenseItemsByYear(activeSlug, activeYear, nextList, actorName);
      showNotice("ok", "تم تحديث بند المصروف في Supabase");
    } catch (err) {
      showNotice("err", `تعذر تحديث بند المصروف: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    const nextList = expenses.filter((row) => row.id !== id);
    setExpenses(nextList);
    setSaving(true);
    try {
      await saveExpenseItemsByYear(activeSlug, activeYear, nextList, actorName);
      showNotice("ok", "تم حذف بند المصروف");
    } catch (err) {
      showNotice("err", `تعذر حذف بند المصروف: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  // Partner Current Account CRUD
  const handleSelectPartner = async (name: string) => {
    setSelectedPartnerName(name);
    setEditingEntryId(null);
    setEntryDraft(null);
    await loadPartnerLedger(activeYear, name);
  };

  const handleAddPartnerEntry = async () => {
    const desc = newEntry.description.trim();
    const debit = parseNumeric(newEntry.debit);
    const credit = parseNumeric(newEntry.credit);
    if (!selectedPartnerName || !desc || (debit <= 0 && credit <= 0)) {
      showNotice("err", "أدخل بيان القيد ومبلغ مدين أو دائن");
      return;
    }
    const spec = config.partners.find((p) => p.name === selectedPartnerName);
    setSaving(true);
    try {
      await insertPartnerCurrentAccountEntry(activeSlug, {
        fiscal_year: activeYear,
        partner_name: selectedPartnerName,
        account_name: spec?.accountName || `جاري ${selectedPartnerName}`,
        entry_date: newEntry.entry_date || `${activeYear}-12-31`,
        entry_type: newEntry.entry_type,
        description: desc,
        counter_account: newEntry.counter_account.trim() || "الصندوق",
        debit,
        credit,
        created_by: actorName,
      });
      setNewEntry((prev) => ({ ...prev, description: "", debit: "", credit: "" }));
      await Promise.all([
        loadPartnerLedger(activeYear, selectedPartnerName),
        loadAllPartnerSummaries(activeYear),
      ]);
      showNotice("ok", "تم إضافة القيد إلى كشف جاري الشريك");
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEntryEdit = async () => {
    if (!editingEntryId || !entryDraft) return;
    setSaving(true);
    try {
      await updatePartnerCurrentAccountEntry(activeSlug, editingEntryId, {
        entry_date: entryDraft.entry_date,
        entry_type: entryDraft.entry_type,
        description: entryDraft.description.trim(),
        debit: parseNumeric(entryDraft.debit),
        credit: parseNumeric(entryDraft.credit),
      });
      setEditingEntryId(null);
      setEntryDraft(null);
      await Promise.all([
        loadPartnerLedger(activeYear, selectedPartnerName),
        loadAllPartnerSummaries(activeYear),
      ]);
      showNotice("ok", "تم تحديث القيد بنجاح");
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    setSaving(true);
    try {
      await deletePartnerCurrentAccountEntry(activeSlug, entryId);
      await Promise.all([
        loadPartnerLedger(activeYear, selectedPartnerName),
        loadAllPartnerSummaries(activeYear),
      ]);
      showNotice("ok", "تم حذف القيد من كشف جاري الشريك");
    } catch (err) {
      showNotice("err", (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // Build snapshot object for Comprehensive Report & Smart Share
  const buildReportSnapshot = useCallback((): PartnershipShareReportSnapshot => {
    return {
      companyName,
      fiscalYear: activeYear,
      periodStart: config.startDate,
      periodEnd: config.endDate,
      generatedAt: new Date().toISOString(),
      income: {
        sales: income.sales,
        salesReturns: income.salesReturns,
        netSales: incomeComputed.netSales,
        openingInventory: income.openingInventory,
        purchases: income.purchases,
        purchaseReturns: income.purchaseReturns,
        closingInventory: income.closingInventory,
        cogs: incomeComputed.cogs,
        grossProfit: incomeComputed.grossProfit,
        opex: income.opex,
        fuelExpense: income.fuelExpense,
        rentExpense: income.rentExpense,
        badrSalary: income.badrSalary,
        mgmtFee: incomeComputed.mgmtFee,
        netProfit: incomeComputed.netProfit,
        totalDebit: incomeComputed.totalDebit,
        totalCredit: incomeComputed.totalCredit,
        isBalanced: incomeComputed.isBalanced,
      },
      balanceSheet: {
        cash: balance.cash,
        receivables: balance.receivables,
        inventory: balance.inventory,
        decor: balance.decor,
        totalAssets: balanceComputed.totalAssets,
        payables: balance.payables,
        badrDebt: balance.badrDebt,
        capital: balance.capital,
        retainedEarnings: balance.retainedEarnings,
        totalLiabEquity: balanceComputed.totalLiabEquity,
        diff: balanceComputed.diff,
        isBalanced: balanceComputed.isBalanced,
      },
      expenses: {
        items: expenses,
        total: expensesTotal,
      },
      partners: partnerSummaries,
    };
  }, [
    companyName,
    activeYear,
    config,
    income,
    incomeComputed,
    balance,
    balanceComputed,
    expenses,
    expensesTotal,
    partnerSummaries,
  ]);

  const buildShareText = useCallback(
    (linkUrl?: string) => {
      const snap = buildReportSnapshot();
      const lines = [
        `📊 التقرير المالي الختامي — ${snap.companyName}`,
        `📅 السنة المالية: ${snap.fiscalYear} (${snap.periodStart} إلى ${snap.periodEnd})`,
        `──────────────────`,
        `• صافي المبيعات: ${fmt(snap.income.netSales)}`,
        `• تكلفة المبيعات (COGS): ${fmt(snap.income.cogs)}`,
        `• إجمالي الربح: ${fmt(snap.income.grossProfit)}`,
        `• إجمالي المصروفات والرواتب: ${fmt(
          snap.income.opex + snap.income.fuelExpense + snap.income.rentExpense + snap.income.badrSalary + snap.income.mgmtFee
        )}`,
        `• صافي الربح النهائي: ${fmt(snap.income.netProfit)}`,
        `• إجمالي الأصول / الميزانية: ${fmt(snap.balanceSheet.totalAssets)}`,
        `• إجمالي المصروفات التفصيلية: ${fmt(snap.expenses.total)}`,
        `• التحقق المحاسبي: ${snap.income.isBalanced && snap.balanceSheet.isBalanced ? "✅ متزن (مدين = دائن)" : "⚠️ يوجد فرق يحتاج مراجعة"}`,
      ];
      if (linkUrl) {
        lines.push(`──────────────────`, `🔐 رابط التقرير المشفر (صالح 7 أيام):`, linkUrl);
      }
      return lines.join("\n");
    },
    [buildReportSnapshot]
  );

  const handleOpenSmartShare = async () => {
    setShowShareModal(true);
    setShareBusy(true);
    try {
      const snapshot = buildReportSnapshot();
      const tokenRes = await generateShareToken(activeSlug, activeYear, snapshot);
      setGeneratedShare(tokenRes);
      await saveShareReportToDB(activeSlug, activeYear, snapshot, tokenRes.token);
      if (tokenRes.cloudSaved) {
        showNotice("ok", "تم توليد رابط مشفر صالح لمدة 7 أيام وحفظ التقرير في Supabase");
      } else {
        showNotice("err", "تم توليد الرابط محلياً — يرجى تنفيذ partnership_share_tokens.sql في Supabase");
      }
    } catch (err) {
      showNotice("err", `تعذر توليد رابط المشاركة: ${(err as Error).message}`);
    } finally {
      setShareBusy(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!generatedShare?.url) return;
    try {
      await navigator.clipboard.writeText(generatedShare.url);
      showNotice("ok", "تم نسخ الرابط المشفر إلى الحافظة");
    } catch {
      showNotice("err", "تعذر النسخ التلقائي — انسخ الرابط يدوياً");
    }
  };

  const handleNativeWebShare = async () => {
    const shareUrl = generatedShare?.url || "";
    const text = buildShareText(shareUrl);
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `التقرير المالي الختامي ${activeYear} — ${companyName}`,
          text,
          url: shareUrl || undefined,
        });
        showNotice("ok", "تمت المشاركة عبر قائمة الجهاز");
      } catch {
        // user cancelled share sheet
      }
    } else {
      showNotice("err", "المتصفح لا يدعم Web Share API — استخدم أزرار واتساب/تليجرام أو نسخ الرابط");
    }
  };

  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(buildShareText(generatedShare?.url));
    openExternalLink(`https://wa.me/?text=${text}`);
  };

  const handleTelegramShare = () => {
    const link = encodeURIComponent(generatedShare?.url || "https://medo-erp-cloud.vercel.app");
    const text = encodeURIComponent(buildShareText());
    openExternalLink(`https://t.me/share/url?url=${link}&text=${text}`);
  };

  const handleSmsShare = () => {
    const text = encodeURIComponent(buildShareText(generatedShare?.url));
    window.location.href = `sms:?body=${text}`;
  };

  const plRows: Array<{
    key?: keyof ExtendedIncomeState;
    label: string;
    value: number;
    kind: "input" | "subtotal" | "total" | "auto";
    hint?: string;
  }> = [
    { key: "sales", label: "إجمالي المبيعات", value: income.sales, kind: "input" },
    { key: "salesReturns", label: "مردود المبيعات (-)", value: income.salesReturns, kind: "input" },
    { label: "صافي المبيعات", value: incomeComputed.netSales, kind: "subtotal" },
    { key: "openingInventory", label: "بضاعة أول المدة (+)", value: income.openingInventory, kind: "input" },
    { key: "purchases", label: "المشتريات (+)", value: income.purchases, kind: "input" },
    { key: "purchaseReturns", label: "مردود المشتريات (-)", value: income.purchaseReturns, kind: "input" },
    { key: "closingInventory", label: "بضاعة آخر المدة (-)", value: income.closingInventory, kind: "input" },
    { label: "تكلفة المبيعات (COGS)", value: incomeComputed.cogs, kind: "subtotal" },
    { label: "إجمالي الربح (مجمل الربح)", value: incomeComputed.grossProfit, kind: "subtotal" },
    { key: "opex", label: "مصروفات تشغيلية عامة (-)", value: income.opex, kind: "input" },
    { key: "fuelExpense", label: "مصروفات بترول (-)", value: income.fuelExpense, kind: "input" },
    { key: "rentExpense", label: "مصروف إيجار (-)", value: income.rentExpense, kind: "input" },
    { key: "badrSalary", label: "راتب بدر (-)", value: income.badrSalary, kind: "input" },
    { label: "مكافأة الإدارة 10% (-)", value: incomeComputed.mgmtFee, kind: "auto", hint: "محسوبة تلقائياً 10%" },
    { label: "صافي الربح النهائي", value: incomeComputed.netProfit, kind: "total" },
  ];

  const isGlobalBalanced = incomeComputed.isBalanced && balanceComputed.isBalanced;

  return (
    <div dir="rtl" className="space-y-4 text-slate-100">
      {/* Header & Controls */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-[#C9A227] flex items-center gap-2">
              <FileBarChart2 className="w-5 h-5" />
              <span>الحسابات الختامية والمشاركة الذكية — {companyName}</span>
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              الفترة المالية {activeYear}: {config.startDate} إلى {config.endDate} — القيد المزدوج (مدين = دائن)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadYearData(activeYear)}
              disabled={loading || saving}
              className="min-h-[38px] px-3 rounded-lg text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={() => setShowComprehensiveModal(true)}
              className="min-h-[38px] px-3 rounded-lg text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileBarChart2 className="w-3.5 h-3.5" />
              <span>التقرير الشامل</span>
            </button>
            <button
              type="button"
              onClick={() => void handleOpenSmartShare()}
              className="min-h-[38px] px-3.5 rounded-lg text-xs font-black bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة ذكية (رابط مشفر)</span>
            </button>
          </div>
        </div>

        {/* Year selector + Global Balance Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 bg-[#0A192F] p-1 rounded-xl border border-[#1E3A8A]/50">
            {YEARS.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setActiveYear(y)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeYear === y
                    ? "bg-[#C9A227] text-[#0A192F] font-black"
                    : "text-slate-300 hover:bg-[#172A45]"
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <div
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 ${
              isGlobalBalanced
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                : "bg-rose-500/15 border-rose-500/40 text-rose-300"
            }`}
          >
            {isGlobalBalanced ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>
              {isGlobalBalanced
                ? `متزن — الميزانية: ${fmt(balanceComputed.totalAssets)} | الدخل (مدين = دائن): ${fmt(incomeComputed.totalDebit)}`
                : `اختلال محاسبي — فرق الدخل: ${fmt(incomeComputed.diff)} | فرق الميزانية: ${fmt(balanceComputed.diff)}`}
            </span>
          </div>
        </div>

        {/* 3 Internal Report Tabs */}
        <div className="flex flex-wrap gap-2 pt-1 border-t border-[#1E3A8A]/40">
          {[
            { id: "PL" as ReportSubTab, label: "الأرباح والخسائر (P&L)", icon: TrendingUp },
            { id: "EXPENSES" as ReportSubTab, label: "المصروفات التفصيلية", icon: Receipt },
            { id: "CURRENT_ACCOUNTS" as ReportSubTab, label: "حساب جاري الشركاء", icon: Users },
          ].map((t) => {
            const active = subTab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                  active
                    ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                    : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:bg-[#172A45]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
          {saving && (
            <span className="text-xs text-[#C9A227] inline-flex items-center gap-1.5 mr-auto">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>جارٍ الحفظ في Supabase...</span>
            </span>
          )}
        </div>
      </div>

      {/* Inline Toast */}
      {toast && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold border flex items-center justify-between ${
            toast.type === "ok"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
              : "bg-rose-500/15 border-rose-500/40 text-rose-200"
          }`}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-current opacity-80 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB A: P&L (Inline Editable) */}
      {subTab === "PL" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#C9A227]">
                حساب الأرباح والخسائر ({activeYear}) — تعديل مباشر وحفظ تلقائي
              </h3>
              <p className="text-xs text-slate-400">
                اضغط على أي مبلغ لفتحه وتعديله ثم Enter للحفظ أو Escape للإلغاء
              </p>
            </div>
            <div
              className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                incomeComputed.isBalanced
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-300"
              }`}
            >
              مدين: {fmt(incomeComputed.totalDebit)} | دائن: {fmt(incomeComputed.totalCredit)} | الفرق: {fmt(incomeComputed.diff)}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#0A192F] text-slate-300 text-xs">
                <tr>
                  <th className="text-right py-3 px-4 font-bold">البند</th>
                  <th className="text-left py-3 px-4 font-bold w-60">المبلغ (ر.ي)</th>
                  <th className="text-center py-3 px-4 font-bold w-32">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {plRows.map((row) => {
                  const isEditing = row.key && editingPlField === row.key;
                  const rowBg =
                    row.kind === "total"
                      ? "bg-[#C9A227]/15 font-black text-[#C9A227]"
                      : row.kind === "subtotal"
                        ? "bg-[#172A45]/80 font-bold text-slate-100"
                        : "hover:bg-[#172A45]/40 text-slate-200";
                  return (
                    <tr key={row.label} className={rowBg}>
                      <td className="py-2.5 px-4">{row.label}</td>
                      <td className="py-2.5 px-4 text-left tabular-nums font-mono">
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={editingPlDraft}
                            onChange={(e) => setEditingPlDraft(e.target.value)}
                            onBlur={() => void commitPlEdit()}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") void commitPlEdit();
                              if (e.key === "Escape") {
                                setEditingPlField(null);
                                setEditingPlDraft("");
                              }
                            }}
                            className="w-44 bg-[#0A192F] border border-[#C9A227] rounded px-2 py-1 text-left text-slate-100 focus:outline-none"
                          />
                        ) : row.kind === "input" && row.key ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPlField(row.key!);
                              setEditingPlDraft(String(row.value));
                            }}
                            className="inline-flex items-center gap-1.5 text-slate-100 hover:text-[#C9A227] cursor-pointer"
                          >
                            <span>{fmt(row.value)}</span>
                            <Pencil className="w-3.5 h-3.5 opacity-60" />
                          </button>
                        ) : (
                          <span>{fmt(row.value)}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-center text-xs text-slate-400">
                        {row.kind === "input" ? "قابل للتعديل" : row.hint || "محسوب تلقائياً"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB B: Detailed Expenses (Add / Inline Edit / Delete) */}
      {subTab === "EXPENSES" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden space-y-4">
          <div className="p-4 border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#C9A227]">
                كشف المصروفات التفصيلي ({activeYear})
              </h3>
              <p className="text-xs text-slate-400">
                إجمالي البنود: <span className="text-emerald-300 font-bold tabular-nums">{fmt(expensesTotal)}</span> ({expenses.length} بند) — محفوظ في Supabase
              </p>
            </div>
            <div className="px-3 py-1 rounded-lg text-xs font-bold border bg-emerald-500/15 border-emerald-500/40 text-emerald-300">
              مدين (مصروفات): {fmt(expensesTotal)} = دائن (الصندوق/البنك): {fmt(expensesTotal)}
            </div>
          </div>

          {/* Add New Expense Row */}
          <div className="px-4 grid grid-cols-1 md:grid-cols-12 gap-2">
            <input
              type="date"
              value={newExpDate}
              onChange={(e) => setNewExpDate(e.target.value)}
              className="md:col-span-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              placeholder="البيان (مثال: تعبئة ديزل للمولد)"
              value={newExpDesc}
              onChange={(e) => setNewExpDesc(e.target.value)}
              className="md:col-span-4 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-2 text-xs text-slate-100"
            />
            <select
              value={newExpCat}
              onChange={(e) => setNewExpCat(e.target.value)}
              className="md:col-span-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-2 text-xs text-slate-100"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              placeholder="المبلغ"
              value={newExpAmount}
              onChange={(e) => setNewExpAmount(e.target.value)}
              className="md:col-span-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-2 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => void handleAddExpense()}
              disabled={saving}
              className="md:col-span-2 min-h-[36px] rounded-lg text-xs font-black bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة بند</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0A192F] text-slate-300">
                <tr>
                  <th className="text-right py-3 px-4">التاريخ</th>
                  <th className="text-right py-3 px-4">البيان</th>
                  <th className="text-center py-3 px-4">الفئة</th>
                  <th className="text-left py-3 px-4">المبلغ (ر.ي)</th>
                  <th className="text-center py-3 px-4 w-28">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      لا توجد بنود مصروفات تفصيلية مسجلة لسنة {activeYear}. أضف أول بند من النموذج أعلاه.
                    </td>
                  </tr>
                ) : (
                  expenses.map((item) => {
                    const editing = editingExpId === item.id && editingExpDraft;
                    return (
                      <tr key={item.id} className="hover:bg-[#172A45]/40">
                        <td className="py-2.5 px-4 tabular-nums">
                          {editing ? (
                            <input
                              type="date"
                              value={editingExpDraft.date}
                              onChange={(e) =>
                                setEditingExpDraft({ ...editingExpDraft, date: e.target.value })
                              }
                              className="bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-slate-100"
                            />
                          ) : (
                            item.date
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          {editing ? (
                            <input
                              type="text"
                              value={editingExpDraft.description}
                              onChange={(e) =>
                                setEditingExpDraft({ ...editingExpDraft, description: e.target.value })
                              }
                              className="w-full bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-slate-100"
                            />
                          ) : (
                            item.description
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          {editing ? (
                            <select
                              value={editingExpDraft.category}
                              onChange={(e) =>
                                setEditingExpDraft({ ...editingExpDraft, category: e.target.value })
                              }
                              className="bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-slate-100"
                            >
                              {EXPENSE_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-[#172A45] text-[#C9A227] border border-[#1E3A8A]/50">
                              {item.category}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-left tabular-nums font-mono font-bold">
                          {editing ? (
                            <input
                              type="number"
                              step="0.01"
                              value={editingExpDraft.amount}
                              onChange={(e) =>
                                setEditingExpDraft({
                                  ...editingExpDraft,
                                  amount: parseNumeric(e.target.value),
                                })
                              }
                              className="w-28 bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-left text-slate-100"
                            />
                          ) : (
                            fmt(item.amount)
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            {editing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleSaveExpenseEdit()}
                                  className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  حفظ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExpId(null);
                                    setEditingExpDraft(null);
                                  }}
                                  className="px-2 py-1 rounded bg-slate-600 text-white text-[11px] cursor-pointer"
                                >
                                  إلغاء
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingExpId(item.id);
                                    setEditingExpDraft({ ...item });
                                  }}
                                  className="p-1.5 rounded hover:bg-[#1E3A8A]/50 text-slate-300 hover:text-[#C9A227] cursor-pointer"
                                  title="تعديل"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteExpense(item.id)}
                                  className="p-1.5 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                                  title="حذف"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {expenses.length > 0 && (
                <tfoot className="bg-[#0A192F] font-black text-[#C9A227]">
                  <tr>
                    <td colSpan={3} className="py-3 px-4">
                      إجمالي المصروفات التفصيلية
                    </td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono">{fmt(expensesTotal)}</td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* TAB C: Partner Current Accounts */}
      {subTab === "CURRENT_ACCOUNTS" && (
        <div className="space-y-4">
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {config.partners.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => void handleSelectPartner(p.name)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      selectedPartnerName === p.name
                        ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                        : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:bg-[#172A45]"
                    }`}
                  >
                    {p.name} ({p.shares} سهم)
                  </button>
                ))}
              </div>
              <div className="px-3 py-1 rounded-lg text-xs font-bold border bg-emerald-500/15 border-emerald-500/40 text-emerald-300">
                دائن: {fmt(selectedPartnerTotals.totalCredit)} | مدين: {fmt(selectedPartnerTotals.totalDebit)} | الصافي: {fmt(selectedPartnerTotals.netCurrentBalance)}
              </div>
            </div>

            {/* Partner Totals Cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
              {[
                { label: "رأس المال", value: selectedPartnerTotals.capital, cls: "text-sky-300" },
                { label: "المسحوبات", value: selectedPartnerTotals.withdrawals, cls: "text-rose-300" },
                { label: "السداد", value: selectedPartnerTotals.repayments, cls: "text-emerald-300" },
                { label: "الأرباح والرواتب", value: selectedPartnerTotals.profitsAndSalary, cls: "text-[#C9A227]" },
                { label: "صافي الجاري", value: selectedPartnerTotals.netCurrentBalance, cls: "text-white" },
              ].map((card) => (
                <div key={card.label} className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">{card.label}</div>
                  <div className={`text-sm font-black tabular-nums font-mono mt-1 ${card.cls}`}>
                    {fmt(card.value)}
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Current Account Entry */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2 border-t border-[#1E3A8A]/40">
              <input
                type="date"
                value={newEntry.entry_date}
                onChange={(e) => setNewEntry({ ...newEntry, entry_date: e.target.value })}
                className="md:col-span-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2 py-2 text-xs text-slate-100"
              />
              <select
                value={newEntry.entry_type}
                onChange={(e) =>
                  setNewEntry({ ...newEntry, entry_type: e.target.value as AllowedEntryType })
                }
                className="md:col-span-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2 py-2 text-xs text-slate-100"
              >
                {EDITABLE_ENTRY_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {ENTRY_TYPE_LABELS[tp]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="بيان القيد"
                value={newEntry.description}
                onChange={(e) => setNewEntry({ ...newEntry, description: e.target.value })}
                className="md:col-span-3 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2 py-2 text-xs text-slate-100"
              />
              <input
                type="number"
                step="0.01"
                placeholder="مدين"
                value={newEntry.debit}
                onChange={(e) => setNewEntry({ ...newEntry, debit: e.target.value })}
                className="md:col-span-1 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2 py-2 text-xs text-slate-100"
              />
              <input
                type="number"
                step="0.01"
                placeholder="دائن"
                value={newEntry.credit}
                onChange={(e) => setNewEntry({ ...newEntry, credit: e.target.value })}
                className="md:col-span-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2 py-2 text-xs text-slate-100"
              />
              <button
                type="button"
                onClick={() => void handleAddPartnerEntry()}
                disabled={saving}
                className="md:col-span-2 min-h-[36px] rounded-lg text-xs font-black bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة قيد</span>
              </button>
            </div>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="text-right py-3 px-3">التاريخ</th>
                    <th className="text-right py-3 px-3">البيان</th>
                    <th className="text-center py-3 px-3">النوع</th>
                    <th className="text-left py-3 px-3">مدين</th>
                    <th className="text-left py-3 px-3">دائن</th>
                    <th className="text-left py-3 px-3">الرصيد التراكمي</th>
                    <th className="text-center py-3 px-3 w-24">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {loadingPartner ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-300">
                        <Loader2 className="w-5 h-5 animate-spin inline ml-2" />
                        جارٍ تحميل كشف {selectedPartnerName}...
                      </td>
                    </tr>
                  ) : partnerLines.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        لا توجد قيود مسجلة للشريك {selectedPartnerName} في سنة {activeYear}.
                      </td>
                    </tr>
                  ) : (
                    partnerLines.map((line) => {
                      const isEditing = editingEntryId === line.id && entryDraft;
                      return (
                        <tr key={line.id} className="hover:bg-[#172A45]/40">
                          <td className="py-2.5 px-3 tabular-nums">
                            {isEditing ? (
                              <input
                                type="date"
                                value={entryDraft.entry_date}
                                onChange={(e) =>
                                  setEntryDraft({ ...entryDraft, entry_date: e.target.value })
                                }
                                className="bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-slate-100"
                              />
                            ) : (
                              line.entry_date
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {isEditing ? (
                              <input
                                type="text"
                                value={entryDraft.description}
                                onChange={(e) =>
                                  setEntryDraft({ ...entryDraft, description: e.target.value })
                                }
                                className="w-full bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-slate-100"
                              />
                            ) : (
                              line.description
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            {isEditing ? (
                              <select
                                value={entryDraft.entry_type}
                                onChange={(e) =>
                                  setEntryDraft({
                                    ...entryDraft,
                                    entry_type: e.target.value as AllowedEntryType,
                                  })
                                }
                                className="bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-slate-100"
                              >
                                {EDITABLE_ENTRY_TYPES.map((tp) => (
                                  <option key={tp} value={tp}>
                                    {ENTRY_TYPE_LABELS[tp]}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              ENTRY_TYPE_LABELS[line.entry_type] || line.entry_type
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-left tabular-nums font-mono text-rose-300">
                            {isEditing ? (
                              <input
                                type="number"
                                step="0.01"
                                value={entryDraft.debit}
                                onChange={(e) =>
                                  setEntryDraft({ ...entryDraft, debit: e.target.value })
                                }
                                className="w-24 bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-left text-slate-100"
                              />
                            ) : (
                              fmt(line.debit)
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-left tabular-nums font-mono text-emerald-300">
                            {isEditing ? (
                              <input
                                type="number"
                                step="0.01"
                                value={entryDraft.credit}
                                onChange={(e) =>
                                  setEntryDraft({ ...entryDraft, credit: e.target.value })
                                }
                                className="w-24 bg-[#0A192F] border border-[#C9A227] rounded px-1.5 py-1 text-left text-slate-100"
                              />
                            ) : (
                              fmt(line.credit)
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-left tabular-nums font-mono font-bold text-[#C9A227]">
                            {fmt(line.running_balance)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <div className="inline-flex items-center gap-1">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleSaveEntryEdit()}
                                    className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    حفظ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingEntryId(null);
                                      setEntryDraft(null);
                                    }}
                                    className="px-2 py-1 rounded bg-slate-600 text-white text-[10px] cursor-pointer"
                                  >
                                    إلغاء
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const safeType: AllowedEntryType =
                                        line.entry_type === "OPENING_BALANCE"
                                          ? "PROFIT"
                                          : line.entry_type;
                                      setEditingEntryId(line.id);
                                      setEntryDraft({
                                        entry_date: line.entry_date,
                                        entry_type: safeType,
                                        description: line.description,
                                        debit: String(line.debit),
                                        credit: String(line.credit),
                                      });
                                    }}
                                    className="p-1 rounded hover:bg-[#1E3A8A]/50 text-slate-300 hover:text-[#C9A227] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteEntry(line.id)}
                                    className="p-1 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Comprehensive Report Modal */}
      {showComprehensiveModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div
            dir="rtl"
            className="bg-[#0A192F] border border-[#C9A227]/60 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-5 text-slate-100"
          >
            <div className="flex items-start justify-between border-b border-[#1E3A8A]/60 pb-4">
              <div>
                <h3 className="text-lg font-black text-[#C9A227]">
                  التقرير المالي الشامل — {companyName}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  السنة المالية: {activeYear} ({config.startDate} إلى {config.endDate}) — تاريخ الإصدار:{" "}
                  {new Date().toISOString().slice(0, 10)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowComprehensiveModal(false)}
                className="p-2 rounded-lg bg-[#112240] hover:bg-[#172A45] text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Accounting Verification Banner */}
            <div
              className={`rounded-xl p-3 border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
                isGlobalBalanced
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-300"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                {isGlobalBalanced ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertTriangle className="w-4 h-4" />
                )}
                <span>
                  {isGlobalBalanced
                    ? "التحقق المحاسبي ناجح: مدين = دائن | الأصول = الالتزامات + حقوق الملكية"
                    : "يوجد اختلال محاسبي يحتاج مراجعة"}
                </span>
              </span>
              <span className="tabular-nums">
                فرق الدخل: {fmt(incomeComputed.diff)} | فرق الميزانية: {fmt(balanceComputed.diff)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Income Summary */}
              <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 space-y-2 text-xs">
                <h4 className="font-black text-[#C9A227] border-b border-[#1E3A8A]/40 pb-2">
                  ملخص قائمة الدخل (P&L)
                </h4>
                <div className="flex justify-between"><span>صافي المبيعات</span><span className="font-mono tabular-nums">{fmt(incomeComputed.netSales)}</span></div>
                <div className="flex justify-between"><span>تكلفة المبيعات (COGS)</span><span className="font-mono tabular-nums">{fmt(incomeComputed.cogs)}</span></div>
                <div className="flex justify-between font-bold"><span>إجمالي الربح</span><span className="font-mono tabular-nums">{fmt(incomeComputed.grossProfit)}</span></div>
                <div className="flex justify-between"><span>المصروفات التشغيلية والبترول والإيجار</span><span className="font-mono tabular-nums">{fmt(incomeComputed.totalOperatingExpenses)}</span></div>
                <div className="flex justify-between"><span>راتب بدر</span><span className="font-mono tabular-nums">{fmt(income.badrSalary)}</span></div>
                <div className="flex justify-between"><span>مكافأة الإدارة 10%</span><span className="font-mono tabular-nums">{fmt(incomeComputed.mgmtFee)}</span></div>
                <div className="flex justify-between font-black text-[#C9A227] border-t border-[#1E3A8A]/40 pt-2">
                  <span>صافي الربح النهائي</span>
                  <span className="font-mono tabular-nums">{fmt(incomeComputed.netProfit)}</span>
                </div>
              </div>

              {/* Balance Sheet Summary */}
              <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 space-y-2 text-xs">
                <h4 className="font-black text-[#C9A227] border-b border-[#1E3A8A]/40 pb-2">
                  ملخص الميزانية العمومية
                </h4>
                <div className="flex justify-between"><span>النقدية</span><span className="font-mono tabular-nums">{fmt(balance.cash)}</span></div>
                <div className="flex justify-between"><span>العملاء / الذمم</span><span className="font-mono tabular-nums">{fmt(balance.receivables)}</span></div>
                <div className="flex justify-between"><span>المخزون</span><span className="font-mono tabular-nums">{fmt(balance.inventory)}</span></div>
                <div className="flex justify-between"><span>الأصول الثابتة والديكور</span><span className="font-mono tabular-nums">{fmt(balance.decor)}</span></div>
                <div className="flex justify-between font-black text-emerald-300 border-t border-[#1E3A8A]/40 pt-1">
                  <span>إجمالي الأصول</span><span className="font-mono tabular-nums">{fmt(balanceComputed.totalAssets)}</span>
                </div>
                <div className="flex justify-between"><span>الموردون والالتزامات</span><span className="font-mono tabular-nums">{fmt(balance.payables + balance.badrDebt)}</span></div>
                <div className="flex justify-between"><span>رأس المال + الأرباح المحتجزة</span><span className="font-mono tabular-nums">{fmt(balance.capital + balance.retainedEarnings)}</span></div>
                <div className="flex justify-between font-black text-[#C9A227] border-t border-[#1E3A8A]/40 pt-1">
                  <span>إجمالي الالتزامات وحقوق الملكية</span><span className="font-mono tabular-nums">{fmt(balanceComputed.totalLiabEquity)}</span>
                </div>
              </div>
            </div>

            {/* Partners Summary */}
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-[#1E3A8A]/40 font-black text-xs text-[#C9A227]">
                حسابات الشركاء ({partnerSummaries.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#0A192F] text-slate-300">
                    <tr>
                      <th className="text-right py-2 px-3">الشريك</th>
                      <th className="text-center py-2 px-3">الأسهم</th>
                      <th className="text-left py-2 px-3">رأس المال</th>
                      <th className="text-left py-2 px-3">المسحوبات</th>
                      <th className="text-left py-2 px-3">السداد</th>
                      <th className="text-left py-2 px-3">الأرباح/الراتب</th>
                      <th className="text-left py-2 px-3">الصافي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30">
                    {partnerSummaries.map((p) => (
                      <tr key={p.name}>
                        <td className="py-2 px-3 font-bold">{p.name}</td>
                        <td className="py-2 px-3 text-center">{p.shares}</td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums">{fmt(p.capital)}</td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums text-rose-300">{fmt(p.withdrawals)}</td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums text-emerald-300">{fmt(p.repayments)}</td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums text-[#C9A227]">{fmt(p.profitsAndSalary)}</td>
                        <td className="py-2 px-3 text-left font-mono tabular-nums font-bold">{fmt(p.netCurrentBalance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Expenses Summary */}
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-200">
                إجمالي بنود كشف المصروفات التفصيلي ({expenses.length} بند):
              </span>
              <span className="font-mono tabular-nums font-black text-[#C9A227]">
                {fmt(expensesTotal)} ر.ي
              </span>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[#1E3A8A]/50">
              <button
                type="button"
                onClick={() => {
                  setShowComprehensiveModal(false);
                  void handleOpenSmartShare();
                }}
                className="min-h-[38px] px-4 rounded-lg text-xs font-black bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>مشاركة ذكية</span>
              </button>
              <button
                type="button"
                onClick={() => setShowComprehensiveModal(false)}
                className="min-h-[38px] px-4 rounded-lg text-xs font-bold bg-[#172A45] text-slate-200 border border-[#1E3A8A]/60 cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Share Modal (Encrypted 7-day link + WhatsApp/Telegram/SMS/Web Share/Clipboard) */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div
            dir="rtl"
            className="bg-[#0A192F] border border-[#C9A227]/60 rounded-2xl w-full max-w-lg p-5 space-y-4 text-slate-100"
          >
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
              <h3 className="text-base font-black text-[#C9A227] inline-flex items-center gap-2">
                <Link2 className="w-5 h-5" />
                <span>مشاركة ذكية — رابط مشفر (صالح 7 أيام)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1.5 rounded-lg bg-[#112240] text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {shareBusy ? (
              <div className="py-8 text-center text-xs text-slate-300">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#C9A227]" />
                جارٍ توليد الرابط المشفر وحفظ لقطة التقرير...
              </div>
            ) : (
              <>
                <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-3 space-y-2">
                  <div className="text-[11px] text-slate-400">
                    الرابط المشفر ({generatedShare?.cloudSaved ? "محفوظ سحابياً في Supabase" : "بانتظار إنشاء الجدول في Supabase"}):
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedShare?.url || ""}
                      className="flex-1 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2.5 py-2 text-xs font-mono text-emerald-300"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="min-h-[36px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>
                  </div>
                  {generatedShare?.expiresAt && (
                    <div className="text-[11px] text-slate-400">
                      ينتهي في: {new Date(generatedShare.expiresAt).toLocaleString("ar-EG")}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppShare}
                    className="min-h-[42px] rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>واتساب</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTelegramShare}
                    className="min-h-[42px] rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/50 text-sky-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>تليجرام</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSmsShare}
                    className="min-h-[42px] rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/50 text-indigo-200 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>رسالة SMS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleNativeWebShare()}
                    className="min-h-[42px] rounded-xl bg-[#C9A227]/20 hover:bg-[#C9A227]/30 border border-[#C9A227]/60 text-[#C9A227] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>مشاركة الجهاز</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
