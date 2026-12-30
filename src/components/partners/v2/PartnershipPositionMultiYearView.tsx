import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  Scale,
  Users,
  BookOpen,
  FileSpreadsheet,
  FileText,
  Download,
  Printer,
  Share2,
  Send,
  MessageSquare,
  Contact,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Database,
  Save,
  X,
  Plus,
  Trash2,
  Loader2,
  Lock,
  ArrowLeftRight,
  LayoutDashboard,
  TrendingUp,
} from "lucide-react";
import type { ERPUser } from "../../../types/erp";
import {
  YEAR_POSITION_CONFIGS,
  closeYearAndOpenNext,
  computePartnerCurrentTotals,
  deletePartnerCurrentAccountEntry,
  fetchPositionStatementsByYear,
  formatYER,
  getPartnerCurrentAccount,
  insertPartnerCurrentAccountEntry,
  syncYearPartnerCurrentAccounts,
  updatePartnerCurrentAccountEntry,
  upsertPartnershipFinancialStatement,
  type PartnerCurrentAccountResult,
  type PartnerCurrentEntryType,
  type PartnershipFiscalYear,
  type PositionManagedYear,
  type PositionYearBalanceDefaults,
  type PositionYearIncomeDefaults,
} from "../../../services/partnershipV2Service";
import {
  sendViaSMS,
  sendViaTelegram,
  sendViaWhatsApp,
} from "../../../services/shareService";
import { universalPrint } from "../../../utils/printHelper";

interface PartnershipPositionMultiYearViewProps {
  activeSlug: string;
  companyName: string;
  currentUser?: ERPUser;
}

const MANAGED_YEARS: PositionManagedYear[] = [2022, 2023, 2024, 2025, 2026];

type AllowedLedgerEntryType = Exclude<PartnerCurrentEntryType, "OPENING_BALANCE">;

type EditingCellState = {
  table: "trading" | "income" | "balance_assets" | "balance_liab" | "ledger";
  row: string;
  field: string;
} | null;

const ENTRY_TYPE_LABELS: Record<PartnerCurrentEntryType, string> = {
  CAPITAL: "رأس مال",
  WITHDRAWAL: "مسحوبات",
  TRANSFER: "تحويل بين شركاء",
  REPAYMENT: "سداد للمحل",
  PROFIT: "أرباح",
  OPENING_BALANCE: "رصيد عند المحل",
};

const SOURCE_LABELS: Record<PartnerCurrentAccountResult["source"], string> = {
  partner_current_account_entries: "Supabase: partner_current_account_entries",
  combined_partnership_tables: "Supabase: جداول الشراكة القائمة",
  approved_2022_baseline: "بيانات مرجعية / تقديرية (لم يُرحّل بعد)",
};

const ALLOWED_ENTRY_TYPES: AllowedLedgerEntryType[] = [
  "CAPITAL",
  "WITHDRAWAL",
  "TRANSFER",
  "REPAYMENT",
  "PROFIT",
];

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function toFiniteNumber(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? round2(n) : fallback;
}

function normalizeIncome(
  data: Record<string, any> | null,
  tradingData: Record<string, any> | null,
  defaults: PositionYearIncomeDefaults
): PositionYearIncomeDefaults {
  const src = data || {};
  const tr = tradingData || {};
  return {
    sales: toFiniteNumber(src.sales ?? tr.sales, defaults.sales),
    salesReturns: toFiniteNumber(src.salesReturns ?? tr.salesReturns, defaults.salesReturns),
    purchases: toFiniteNumber(src.purchases ?? tr.purchases, defaults.purchases),
    purchaseReturns: toFiniteNumber(
      src.purchaseReturns ?? tr.purchaseReturns,
      defaults.purchaseReturns
    ),
    openingInventory: toFiniteNumber(
      src.openingInventory ?? tr.openingInventory,
      defaults.openingInventory
    ),
    closingInventory: toFiniteNumber(
      src.closingInventory ?? tr.closingInventory,
      defaults.closingInventory
    ),
    opex: toFiniteNumber(src.opex, defaults.opex),
    badrSalary: toFiniteNumber(src.badrSalary, defaults.badrSalary),
    mgmtFeeOverride:
      src.mgmtFeeOverride !== null &&
      src.mgmtFeeOverride !== undefined &&
      Number.isFinite(Number(src.mgmtFeeOverride))
        ? round2(Number(src.mgmtFeeOverride))
        : null,
  };
}

function normalizeBalance(
  data: Record<string, any> | null,
  defaults: PositionYearBalanceDefaults
): PositionYearBalanceDefaults {
  if (!data) return { ...defaults };
  return {
    cash: toFiniteNumber(data.cash, defaults.cash),
    receivables: toFiniteNumber(data.receivables, defaults.receivables),
    inventory: toFiniteNumber(data.inventory, defaults.inventory),
    decor: toFiniteNumber(data.decor, defaults.decor),
    payables: toFiniteNumber(data.payables, defaults.payables),
    badrDebt: toFiniteNumber(data.badrDebt, defaults.badrDebt),
    capital: toFiniteNumber(data.capital, defaults.capital),
    retainedEarnings: toFiniteNumber(data.retainedEarnings, defaults.retainedEarnings),
  };
}

function recalculateIncome(draft: PositionYearIncomeDefaults) {
  const netSales = round2(draft.sales - draft.salesReturns);
  const cogs = round2(
    draft.openingInventory + draft.purchases - draft.purchaseReturns - draft.closingInventory
  );
  const grossProfit = round2(netSales - cogs);
  const profitBeforeSalary = round2(grossProfit - draft.opex);
  const profitAfterSalary = round2(profitBeforeSalary - draft.badrSalary);
  const autoMgmtFee = round2(Math.max(0, profitAfterSalary) * 0.1);
  const mgmtFee = draft.mgmtFeeOverride !== null ? round2(draft.mgmtFeeOverride) : autoMgmtFee;
  const netProfit = round2(profitAfterSalary - mgmtFee);
  return {
    ...draft,
    netSales,
    cogs,
    grossProfit,
    profitBeforeSalary,
    profitAfterSalary,
    mgmtFee,
    netProfit,
  };
}

function recalculateBalance(draft: PositionYearBalanceDefaults) {
  const totalAssets = round2(draft.cash + draft.receivables + draft.inventory + draft.decor);
  const totalLiabilitiesAndEquity = round2(
    draft.payables + draft.badrDebt + draft.capital + draft.retainedEarnings
  );
  const balanceDiff = round2(totalAssets - totalLiabilitiesAndEquity);
  return {
    ...draft,
    totalAssets,
    totalLiabilitiesAndEquity,
    balanceDiff,
    isBalanced: Math.abs(balanceDiff) < 0.01,
  };
}

export const PartnershipPositionMultiYearView: React.FC<
  PartnershipPositionMultiYearViewProps
> = ({ activeSlug, companyName, currentUser }) => {
  const navigate = useNavigate();
  const [activeYear, setActiveYear] = useState<PositionManagedYear>(2022);
  const config = YEAR_POSITION_CONFIGS[activeYear];
  const printableId = `position-multi-${activeYear}-printable`;

  const [selectedPartner, setSelectedPartner] = useState<string>(config.partners[0].name);
  const [accountsMap, setAccountsMap] = useState<Record<string, PartnerCurrentAccountResult>>({});
  const [fiscalYearRecord, setFiscalYearRecord] = useState<PartnershipFiscalYear | null>(null);
  const [incomeDraft, setIncomeDraft] = useState<PositionYearIncomeDefaults>({
    ...config.defaultIncome,
  });
  const [balanceDraft, setBalanceDraft] = useState<PositionYearBalanceDefaults>({
    ...config.defaultBalance,
  });
  const savedSnapshotRef = useRef<{
    income: PositionYearIncomeDefaults;
    balance: PositionYearBalanceDefaults;
  }>({
    income: { ...config.defaultIncome },
    balance: { ...config.defaultBalance },
  });

  const [editingCell, setEditingCell] = useState<EditingCellState>(null);
  const [editDraftValue, setEditDraftValue] = useState<string>("");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState<boolean>(false);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [showAddEntryRow, setShowAddEntryRow] = useState<boolean>(false);
  const [isCloseModalOpen, setIsCloseModalOpen] = useState<boolean>(false);
  const [rollingOver, setRollingOver] = useState<boolean>(false);
  const [recipientPhone, setRecipientPhone] = useState<string>("");
  const [recipientName, setRecipientName] = useState<string>("");
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [newEntryDraft, setNewEntryDraft] = useState<{
    entry_date: string;
    entry_type: AllowedLedgerEntryType;
    description: string;
    counter_account: string;
    debit: string;
    credit: string;
  }>({
    entry_date: config.endDate,
    entry_type: "WITHDRAWAL",
    description: "",
    counter_account: "الصندوق / البنك",
    debit: "0",
    credit: "0",
  });

  const actorName = currentUser?.name || "الإدارة المعتمدة";

  useEffect(() => {
    setSelectedPartner(config.partners[0].name);
    setShowAddEntryRow(false);
    setEditingCell(null);
    setNewEntryDraft((prev) => ({ ...prev, entry_date: config.endDate }));
  }, [activeYear, config.endDate, config.partners]);

  const loadYearData = useCallback(
    async (targetYear: PositionManagedYear) => {
      const targetCfg = YEAR_POSITION_CONFIGS[targetYear];
      setLoading(true);
      try {
        const [results, statements] = await Promise.all([
          Promise.all(
            targetCfg.partners.map((p) =>
              getPartnerCurrentAccount(activeSlug, p.name, targetYear)
            )
          ),
          fetchPositionStatementsByYear(activeSlug, targetYear).catch(() => ({
            income: null,
            balanceSheet: null,
            trading: null,
            fiscalYearRecord: null,
          })),
        ]);

        const nextMap: Record<string, PartnerCurrentAccountResult> = {};
        results.forEach((res) => {
          nextMap[res.partnerName] = res;
        });
        setAccountsMap(nextMap);
        setFiscalYearRecord(statements.fiscalYearRecord);

        const loadedIncome = normalizeIncome(
          statements.income,
          statements.trading,
          targetCfg.defaultIncome
        );
        const loadedBalance = normalizeBalance(
          statements.balanceSheet,
          targetCfg.defaultBalance
        );
        setIncomeDraft(loadedIncome);
        setBalanceDraft(loadedBalance);
        savedSnapshotRef.current = {
          income: { ...loadedIncome },
          balance: { ...loadedBalance },
        };
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : `تعذر تحميل بيانات سنة ${targetYear}.`,
        });
      } finally {
        setLoading(false);
      }
    },
    [activeSlug]
  );

  useEffect(() => {
    void loadYearData(activeYear);
  }, [activeYear, loadYearData]);

  const incomeCalc = useMemo(() => recalculateIncome(incomeDraft), [incomeDraft]);
  const balanceCalc = useMemo(() => recalculateBalance(balanceDraft), [balanceDraft]);

  const openingRetainedEarnings = round2(
    fiscalYearRecord?.opening_retained_earnings ?? config.openingRetainedEarningsDefault
  );
  const projectedClosingRetainedEarnings = round2(
    openingRetainedEarnings + incomeCalc.netProfit
  );

  const tradingRows = useMemo(
    () => [
      { key: "openingInventory", label: "بضاعة أول المدة", amount: incomeCalc.openingInventory, editable: true },
      { key: "purchases", label: "المشتريات", amount: incomeCalc.purchases, editable: true },
      { key: "purchaseReturns", label: "مردود المشتريات", amount: incomeCalc.purchaseReturns, editable: true },
      { key: "closingInventory", label: "بضاعة آخر المدة", amount: incomeCalc.closingInventory, editable: true },
      { key: "cogs", label: "تكلفة المبيعات (COGS)", amount: incomeCalc.cogs, isSubtotal: true, editable: false },
      { key: "sales", label: "إجمالي المبيعات", amount: incomeCalc.sales, editable: true },
      { key: "salesReturns", label: "مردود المبيعات", amount: incomeCalc.salesReturns, editable: true },
      { key: "netSales", label: "صافي المبيعات", amount: incomeCalc.netSales, isSubtotal: true, editable: false },
      { key: "grossProfit", label: "مجمل الربح (نتيجة المتاجرة)", amount: incomeCalc.grossProfit, isTotal: true, editable: false },
    ],
    [incomeCalc]
  );

  const incomeRows = useMemo(
    () => [
      { key: "sales", label: "المبيعات", amount: incomeCalc.sales, editable: true },
      { key: "salesReturns", label: "مردود المبيعات", amount: incomeCalc.salesReturns, editable: true },
      { key: "netSales", label: "صافي المبيعات", amount: incomeCalc.netSales, isSubtotal: true, editable: false },
      { key: "cogs", label: "تكلفة المبيعات (COGS)", amount: incomeCalc.cogs, isSubtotal: true, editable: false },
      { key: "grossProfit", label: "إجمالي الربح", amount: incomeCalc.grossProfit, isSubtotal: true, editable: false },
      { key: "opex", label: "المصروفات التشغيلية / الإيجار", amount: incomeCalc.opex, editable: true },
      { key: "profitBeforeSalary", label: "الربح قبل الراتب", amount: incomeCalc.profitBeforeSalary, isSubtotal: true, editable: false },
      { key: "badrSalary", label: "راتب بدر", amount: incomeCalc.badrSalary, editable: true },
      { key: "profitAfterSalary", label: "الربح بعد الراتب", amount: incomeCalc.profitAfterSalary, isSubtotal: true, editable: false },
      { key: "mgmtFee", label: "مكافأة الإدارة 10%", amount: incomeCalc.mgmtFee, editable: true },
      { key: "netProfit", label: "صافي الربح النهائي", amount: incomeCalc.netProfit, isTotal: true, editable: false },
    ],
    [incomeCalc]
  );

  const assetRows = useMemo(
    () => [
      { key: "cash" as const, label: "النقدية", amount: balanceCalc.cash },
      { key: "receivables" as const, label: "المدينون (عملاء)", amount: balanceCalc.receivables },
      { key: "inventory" as const, label: "المخزون", amount: balanceCalc.inventory },
      { key: "decor" as const, label: "الديكور", amount: balanceCalc.decor },
    ],
    [balanceCalc]
  );

  const liabilityRows = useMemo(
    () => [
      { key: "payables" as const, label: "الدائنون (موردون)", amount: balanceCalc.payables },
      { key: "badrDebt" as const, label: "دين لبدر", amount: balanceCalc.badrDebt },
      { key: "capital" as const, label: "رأس المال", amount: balanceCalc.capital },
      { key: "retainedEarnings" as const, label: "الأرباح المحتجزة", amount: balanceCalc.retainedEarnings },
    ],
    [balanceCalc]
  );

  const activeAccount = accountsMap[selectedPartner] || null;
  const activePartnerSpec = config.partners.find((p) => p.name === selectedPartner);
  const totalPartnerCapital = useMemo(
    () =>
      round2(
        config.partners.reduce(
          (s, p) => s + (accountsMap[p.name]?.totals.capital || p.capital),
          0
        )
      ),
    [accountsMap, config.partners]
  );

  const isClosed = fiscalYearRecord?.status === "closed";

  const persistTradingAndIncome = useCallback(
    async (draftToSave: PositionYearIncomeDefaults) => {
      const calc = recalculateIncome(draftToSave);
      await Promise.all([
        upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: activeYear,
            statement_type: "trading",
            data: {
              openingInventory: draftToSave.openingInventory,
              purchases: draftToSave.purchases,
              purchaseReturns: draftToSave.purchaseReturns,
              closingInventory: draftToSave.closingInventory,
              sales: draftToSave.sales,
              salesReturns: draftToSave.salesReturns,
              cogs: calc.cogs,
              netSales: calc.netSales,
              grossProfit: calc.grossProfit,
            },
            total_debit: round2(
              draftToSave.openingInventory + draftToSave.purchases - draftToSave.purchaseReturns
            ),
            total_credit: round2(calc.netSales + draftToSave.closingInventory),
            is_balanced: true,
          },
          actorName
        ),
        upsertPartnershipFinancialStatement(
          activeSlug,
          {
            fiscal_year: activeYear,
            statement_type: "income",
            data: {
              ...draftToSave,
              netSales: calc.netSales,
              cogs: calc.cogs,
              grossProfit: calc.grossProfit,
              profitBeforeSalary: calc.profitBeforeSalary,
              profitAfterSalary: calc.profitAfterSalary,
              mgmtFee: calc.mgmtFee,
              netProfit: calc.netProfit,
            },
            total_debit: round2(calc.cogs + calc.opex + calc.badrSalary + calc.mgmtFee),
            total_credit: calc.netSales,
            is_balanced: true,
          },
          actorName
        ),
      ]);
      savedSnapshotRef.current.income = { ...draftToSave };
    },
    [activeSlug, activeYear, actorName]
  );

  const persistBalanceStatement = useCallback(
    async (draftToSave: PositionYearBalanceDefaults) => {
      const calc = recalculateBalance(draftToSave);
      await upsertPartnershipFinancialStatement(
        activeSlug,
        {
          fiscal_year: activeYear,
          statement_type: "balance_sheet",
          data: {
            ...draftToSave,
            totalAssets: calc.totalAssets,
            totalLiabilitiesAndEquity: calc.totalLiabilitiesAndEquity,
            balanceDiff: calc.balanceDiff,
          },
          total_debit: calc.totalAssets,
          total_credit: calc.totalLiabilitiesAndEquity,
          is_balanced: calc.isBalanced,
        },
        actorName
      );
      savedSnapshotRef.current.balance = { ...draftToSave };
    },
    [activeSlug, activeYear, actorName]
  );

  const startEdit = (
    table: "trading" | "income" | "balance_assets" | "balance_liab" | "ledger",
    row: string,
    field: string,
    currentValue: string | number
  ) => {
    setEditingCell({ table, row, field });
    setEditDraftValue(String(currentValue ?? ""));
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditDraftValue("");
  };

  const commitEdit = async () => {
    if (!editingCell) return;
    const { table, row, field } = editingCell;
    const rawVal = editDraftValue;
    const cellKey = `${table}:${row}:${field}`;
    setEditingCell(null);
    setEditDraftValue("");

    if (table === "trading" || table === "income") {
      const parsed = Number(rawVal);
      if (!Number.isFinite(parsed)) return;
      const rounded = round2(parsed);
      const nextDraft: PositionYearIncomeDefaults = { ...incomeDraft };
      if (row === "mgmtFee") {
        nextDraft.mgmtFeeOverride = rounded;
      } else {
        (nextDraft as any)[row] = rounded;
        nextDraft.mgmtFeeOverride = null;
      }
      setIncomeDraft(nextDraft);
      setSavingKey(cellKey);
      try {
        await persistTradingAndIncome(nextDraft);
        setStatusBanner({
          type: "success",
          text: `تم حفظ تعديل سنة ${activeYear} وإعادة الحساب تلقائياً في Supabase.`,
        });
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : "تعذر حفظ التعديل في Supabase.",
        });
      } finally {
        setSavingKey(null);
      }
      return;
    }

    if (table === "balance_assets" || table === "balance_liab") {
      const parsed = Number(rawVal);
      if (!Number.isFinite(parsed)) return;
      const rounded = round2(parsed);
      const nextDraft: PositionYearBalanceDefaults = { ...balanceDraft, [row]: rounded };
      setBalanceDraft(nextDraft);
      setSavingKey(cellKey);
      try {
        await persistBalanceStatement(nextDraft);
        const calc = recalculateBalance(nextDraft);
        setStatusBanner({
          type: calc.isBalanced ? "success" : "info",
          text: calc.isBalanced
            ? `تم حفظ تعديل ميزانية ${activeYear} — متزنة تماماً (الفرق 0.00).`
            : `تم حفظ التعديل — فرق التوازن: ${formatYER(calc.balanceDiff)} ر.ي.`,
        });
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : "تعذر حفظ تعديل الميزانية في Supabase.",
        });
      } finally {
        setSavingKey(null);
      }
      return;
    }

    if (table === "ledger" && activeAccount) {
      if (activeAccount.source !== "partner_current_account_entries") {
        setStatusBanner({
          type: "info",
          text: "يرجى الضغط على «ترحيل إلى Supabase» أولاً لتفعيل تعديل قيود كشف الحساب.",
        });
        return;
      }
      const existingLine = activeAccount.lines.find((l) => l.id === row);
      if (!existingLine) return;

      const patch: Record<string, any> = {};
      if (field === "debit" || field === "credit") {
        const parsed = Number(rawVal);
        if (!Number.isFinite(parsed) || parsed < 0) return;
        patch[field] = round2(parsed);
        if (existingLine[field] === patch[field]) return;
      } else if (field === "entry_date" || field === "description") {
        const trimmed = rawVal.trim();
        if (!trimmed || existingLine[field] === trimmed) return;
        patch[field] = trimmed;
      } else {
        return;
      }

      setSavingKey(cellKey);
      try {
        await updatePartnerCurrentAccountEntry(activeSlug, row, patch);
        const updatedRaw = activeAccount.lines.map((l) =>
          l.id === row ? { ...l, ...patch } : l
        );
        const computed = computePartnerCurrentTotals(updatedRaw);
        setAccountsMap((prev) => ({
          ...prev,
          [activeAccount.partnerName]: {
            ...activeAccount,
            lines: computed.lines,
            totals: computed.totals,
          },
        }));
        setStatusBanner({ type: "success", text: "تم حفظ تعديل القيد وإعادة حساب الرصيد الجاري." });
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : "تعذر تحديث قيد جاري الشريك.",
        });
      } finally {
        setSavingKey(null);
      }
    }
  };

  const handleSaveAll = async () => {
    setSavingAll(true);
    setStatusBanner(null);
    try {
      await Promise.all([
        persistTradingAndIncome(incomeDraft),
        persistBalanceStatement(balanceDraft),
      ]);
      setStatusBanner({
        type: "success",
        text: `تم حفظ قوائم المتاجرة والدخل والميزانية لسنة ${activeYear} في Supabase بنجاح.`,
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر حفظ البيانات في Supabase.",
      });
    } finally {
      setSavingAll(false);
    }
  };

  const handleCancelChanges = () => {
    cancelEdit();
    setIncomeDraft({ ...savedSnapshotRef.current.income });
    setBalanceDraft({ ...savedSnapshotRef.current.balance });
    setStatusBanner({ type: "info", text: "تم إلغاء التعديلات وإعادة القيم المحفوظة." });
  };

  const handleSyncToSupabase = async () => {
    setSyncing(true);
    setStatusBanner(null);
    try {
      const res = await syncYearPartnerCurrentAccounts(activeSlug, activeYear, actorName);
      await loadYearData(activeYear);
      setStatusBanner({
        type: "success",
        text: `تم ترحيل ${res.syncedAccounts} حسابات جارية و${res.syncedEntries} قيود لسنة ${activeYear} بنجاح.`,
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : `تعذر ترحيل بيانات سنة ${activeYear}.`,
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleConfirmCloseAndRollover = async () => {
    setRollingOver(true);
    setStatusBanner(null);
    try {
      const result = await closeYearAndOpenNext(activeSlug, activeYear, {
        actorName,
        openingRetainedEarnings,
        netProfit: incomeCalc.netProfit,
        mgmtFeeAmount: incomeCalc.mgmtFee,
        salaryExpense: incomeCalc.badrSalary,
        closingBalance: balanceDraft,
        closingInventory: incomeCalc.closingInventory,
      });
      setIsCloseModalOpen(false);
      const nextManagedYear = MANAGED_YEARS.includes(result.nextYear as PositionManagedYear)
        ? (result.nextYear as PositionManagedYear)
        : activeYear;
      setActiveYear(nextManagedYear);
      setStatusBanner({
        type: "success",
        text: `تم إغلاق سنة ${result.closedYear} وفتح سنة ${result.nextYear} مع ترحيل الأرباح المحتجزة (${formatYER(
          result.closingRetainedEarnings
        )} ر.ي) وبضاعة أول المدة (${formatYER(incomeCalc.closingInventory)} ر.ي).`,
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : `تعذر إغلاق سنة ${activeYear}.`,
      });
    } finally {
      setRollingOver(false);
    }
  };

  const handleAddLedgerEntry = async () => {
    if (!activeAccount) return;
    if (activeAccount.source !== "partner_current_account_entries") {
      setStatusBanner({
        type: "info",
        text: "يرجى الضغط على «ترحيل إلى Supabase» أولاً قبل إضافة قيود جديدة.",
      });
      return;
    }
    const debit = round2(Number(newEntryDraft.debit || 0));
    const credit = round2(Number(newEntryDraft.credit || 0));
    const desc = newEntryDraft.description.trim();
    if (!desc) {
      setStatusBanner({ type: "error", text: "يرجى إدخال بيان القيد قبل الحفظ." });
      return;
    }
    if (debit <= 0 && credit <= 0) {
      setStatusBanner({ type: "error", text: "يرجى إدخال مبلغ في خانة مدين أو دائن." });
      return;
    }

    setSavingKey("ledger:new");
    try {
      const inserted = await insertPartnerCurrentAccountEntry(activeSlug, {
        fiscal_year: activeYear,
        partner_name: activeAccount.partnerName,
        account_name: activeAccount.accountName,
        entry_date: newEntryDraft.entry_date || config.endDate,
        entry_type: newEntryDraft.entry_type,
        description: desc,
        counter_account: newEntryDraft.counter_account.trim() || "الصندوق / البنك",
        debit: Math.max(0, debit),
        credit: Math.max(0, credit),
        created_by: actorName,
      });
      const computed = computePartnerCurrentTotals([...activeAccount.lines, inserted]);
      setAccountsMap((prev) => ({
        ...prev,
        [activeAccount.partnerName]: {
          ...activeAccount,
          lines: computed.lines,
          totals: computed.totals,
        },
      }));
      setShowAddEntryRow(false);
      setNewEntryDraft({
        entry_date: config.endDate,
        entry_type: "WITHDRAWAL",
        description: "",
        counter_account: "الصندوق / البنك",
        debit: "0",
        credit: "0",
      });
      setStatusBanner({ type: "success", text: "تمت إضافة القيد وإعادة حساب الرصيد الجاري." });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر إضافة القيد.",
      });
    } finally {
      setSavingKey(null);
    }
  };

  const handleDeleteLedgerEntry = async (entryId: string) => {
    if (!activeAccount) return;
    if (activeAccount.source !== "partner_current_account_entries") {
      setStatusBanner({
        type: "info",
        text: "يرجى الضغط على «ترحيل إلى Supabase» أولاً قبل حذف القيود.",
      });
      return;
    }
    setSavingKey(`ledger:del:${entryId}`);
    try {
      await deletePartnerCurrentAccountEntry(activeSlug, entryId);
      const remaining = activeAccount.lines.filter((l) => l.id !== entryId);
      const computed = computePartnerCurrentTotals(remaining);
      setAccountsMap((prev) => ({
        ...prev,
        [activeAccount.partnerName]: {
          ...activeAccount,
          lines: computed.lines,
          totals: computed.totals,
        },
      }));
      setStatusBanner({ type: "success", text: "تم حذف القيد وإعادة حساب الرصيد الجاري." });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر حذف القيد.",
      });
    } finally {
      setSavingKey(null);
    }
  };

  const buildShareText = useCallback((): string => {
    return [
      `📊 *الموقف المالي للشركاء — سنة ${activeYear}*`,
      `المنشأة: ${companyName}`,
      `الفترة: ${config.label}`,
      `• صافي المبيعات: ${formatYER(incomeCalc.netSales)} ر.ي`,
      `• تكلفة المبيعات: ${formatYER(incomeCalc.cogs)} ر.ي`,
      `• إجمالي الربح: ${formatYER(incomeCalc.grossProfit)} ر.ي`,
      `• صافي الربح النهائي: ${formatYER(incomeCalc.netProfit)} ر.ي`,
      `• إجمالي الأصول: ${formatYER(balanceCalc.totalAssets)} ر.ي`,
      `• إجمالي الالتزامات وحقوق الملكية: ${formatYER(balanceCalc.totalLiabilitiesAndEquity)} ر.ي`,
      `• الأرباح المحتجزة الختامية: ${formatYER(projectedClosingRetainedEarnings)} ر.ي`,
    ].join("\n");
  }, [activeYear, balanceCalc, companyName, config.label, incomeCalc, projectedClosingRetainedEarnings]);

  const handlePickContact = async () => {
    try {
      const nav = navigator as any;
      if (nav?.contacts && typeof nav.contacts.select === "function") {
        const picked = await nav.contacts.select(["name", "tel"], { multiple: false });
        if (Array.isArray(picked) && picked.length > 0) {
          const item = picked[0];
          const tel = Array.isArray(item?.tel) ? String(item.tel[0] || "") : "";
          const name = Array.isArray(item?.name) ? String(item.name[0] || "") : "";
          if (tel) setRecipientPhone(tel);
          if (name) setRecipientName(name);
          setStatusBanner({ type: "success", text: `تم اختيار جهة الاتصال: ${name || tel}` });
          return;
        }
      }
      setStatusBanner({
        type: "info",
        text: "المتصفح الحالي لا يدعم منتقي جهات الاتصال؛ أدخل رقم الهاتف يدوياً.",
      });
    } catch {
      setStatusBanner({
        type: "info",
        text: "تم إلغاء اختيار جهة الاتصال؛ يمكنك إدخال الرقم يدوياً.",
      });
    }
  };

  const handleDownloadExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(tradingRows.map((i) => ({ البند: i.label, "المبلغ (ر.ي)": i.amount }))),
        `المتاجرة ${activeYear}`
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(incomeRows.map((i) => ({ البند: i.label, "المبلغ (ر.ي)": i.amount }))),
        `قائمة الدخل ${activeYear}`
      );
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet([
          ...assetRows.map((a) => ({ الجانب: "الأصول", البند: a.label, "المبلغ (ر.ي)": a.amount })),
          { الجانب: "الأصول", البند: "إجمالي الأصول", "المبلغ (ر.ي)": balanceCalc.totalAssets },
          ...liabilityRows.map((l) => ({
            الجانب: "الالتزامات وحقوق الملكية",
            البند: l.label,
            "المبلغ (ر.ي)": l.amount,
          })),
          {
            الجانب: "الالتزامات وحقوق الملكية",
            البند: "إجمالي الالتزامات وحقوق الملكية",
            "المبلغ (ر.ي)": balanceCalc.totalLiabilitiesAndEquity,
          },
        ]),
        `الميزانية ${activeYear}`
      );
      XLSX.writeFile(wb, `الموقف-المالي-الموحد-${activeYear}-${activeSlug || "medo"}.xlsx`);
      setStatusBanner({ type: "success", text: "تم تنزيل ملف Excel بنجاح." });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر إنشاء ملف Excel.",
      });
    }
  };

  const handleDownloadCsv = () => {
    try {
      const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csvRows: string[] = [
        ["القسم", "البند", "المبلغ (ر.ي)"].map(escape).join(","),
        ...tradingRows.map((t) => [`المتاجرة ${activeYear}`, t.label, t.amount].map(escape).join(",")),
        ...incomeRows.map((i) => [`الدخل ${activeYear}`, i.label, i.amount].map(escape).join(",")),
        ...assetRows.map((a) => ["الميزانية - الأصول", a.label, a.amount].map(escape).join(",")),
        ...liabilityRows.map((l) =>
          ["الميزانية - الالتزامات وحقوق الملكية", l.label, l.amount].map(escape).join(",")
        ),
      ];
      const blob = new Blob(["\uFEFF" + csvRows.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `الموقف-المالي-الموحد-${activeYear}-${activeSlug || "medo"}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusBanner({ type: "success", text: "تم تنزيل ملف CSV بنجاح." });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر إنشاء ملف CSV.",
      });
    }
  };

  const handleDownloadPdf = async () => {
    const el = document.getElementById(printableId);
    if (!el) return;
    setExportingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = (html2pdfModule as any).default || html2pdfModule;
      await html2pdf()
        .set({
          margin: 8,
          filename: `الموقف-المالي-الموحد-${activeYear}-${activeSlug || "medo"}.pdf`,
          image: { type: "jpeg", quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#0A192F" },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(el)
        .save();
      setStatusBanner({ type: "success", text: "تم تنزيل ملف PDF بنجاح." });
    } catch {
      setStatusBanner({
        type: "info",
        text: "تعذر توليد PDF مباشرة؛ استخدم زر الطباعة وحفظه كـ PDF.",
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const renderEditableAmountCell = (
    table: "trading" | "income" | "balance_assets" | "balance_liab",
    rowKey: string,
    amount: number,
    editable: boolean
  ) => {
    const isEditing =
      editingCell?.table === table && editingCell.row === rowKey && editingCell.field === "amount";
    const isSaving = savingKey === `${table}:${rowKey}:amount`;
    return (
      <td
        className={`py-2 px-4 text-left tabular-nums font-mono ${
          editable ? "cursor-pointer hover:bg-[#172A45]/90" : ""
        }`}
        onClick={() => {
          if (editable && !isEditing) startEdit(table, rowKey, "amount", amount);
        }}
        title={editable ? "انقر للتعديل (Enter للحفظ، Escape للإلغاء)" : undefined}
      >
        {isEditing ? (
          <input
            type="number"
            step="0.01"
            autoFocus
            value={editDraftValue}
            onChange={(e) => setEditDraftValue(e.target.value)}
            onBlur={() => void commitEdit()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void commitEdit();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelEdit();
              }
            }}
            className="w-36 px-2 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227] text-left text-white font-mono text-xs focus:outline-none"
          />
        ) : (
          <span className="inline-flex items-center gap-1.5 justify-end">
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C9A227]" />}
            <span>{formatYER(amount)}</span>
          </span>
        )}
      </td>
    );
  };

  return (
    <div
      dir="rtl"
      className="space-y-6 text-slate-100"
      style={{ fontFamily: "'Cairo', 'Tajawal', sans-serif" }}
    >
      {/* شريط التبويبات الموحدة (2022–2026) وأزرار التحكم */}
      <div className="print:hidden bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black text-white flex flex-wrap items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#C9A227] shrink-0" />
              <span>الموقف المالي الموحد (2022–2026)</span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${
                  isClosed
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                    : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                }`}
              >
                {isClosed ? `سنة ${activeYear} مغلقة` : `سنة ${activeYear} مفتوحة`}
              </span>
            </h2>
            <p className="text-xs text-slate-300">
              {config.label} — {companyName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsCloseModalOpen(true)}
              disabled={rollingOver}
              className="min-h-[38px] min-w-[214px] px-3 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>إغلاق السنة الحالية وفتح التالية</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin")}
              className="min-h-[38px] min-w-[162px] px-3 rounded-xl text-xs font-black bg-[#0A192F] hover:bg-[#172A45] border border-[#C9A227]/60 text-[#C9A227] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span>العودة إلى لوحة الإدارة</span>
            </button>
          </div>
        </div>

        {/* 5 تبويبات السنوات (2022 / 2023 / 2024 / 2025 / 2026) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#1E3A8A]/40">
          <div className="bg-[#0A192F] border border-[#1E3A8A]/60 p-1 rounded-xl flex flex-wrap gap-1.5">
            {MANAGED_YEARS.map((yr) => {
              const selected = activeYear === yr;
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setActiveYear(yr)}
                  className={`min-h-[36px] min-w-[74px] px-3.5 rounded-lg text-xs font-black border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                      : "bg-transparent text-slate-200 border-transparent hover:bg-[#172A45] hover:text-white"
                  }`}
                >
                  {yr}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleSaveAll()}
              disabled={savingAll}
              className="min-h-[38px] min-w-[106px] px-3 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {savingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Save className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{savingAll ? "جارٍ الحفظ..." : "حفظ الكل"}</span>
            </button>
            <button
              type="button"
              onClick={() => handleCancelChanges()}
              disabled={savingAll}
              className="min-h-[38px] min-w-[78px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-rose-950/60 border border-rose-500/40 text-rose-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>إلغاء</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSyncToSupabase()}
              disabled={syncing}
              className="min-h-[38px] min-w-[152px] px-3 rounded-xl text-xs font-black bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>{syncing ? "جارٍ الترحيل..." : "ترحيل إلى Supabase"}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadYearData(activeYear)}
              disabled={loading}
              className="min-h-[38px] min-w-[84px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#C9A227] shrink-0 ${loading ? "animate-spin" : ""}`}
              />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* المشاركة والتنزيل والطباعة */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 pt-3 border-t border-[#1E3A8A]/40">
          <div className="xl:col-span-5 flex flex-col sm:flex-row gap-2">
            <input
              type="tel"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="رقم هاتف المستلم (مثال: 777123456)"
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#C9A227]"
            />
            <button
              type="button"
              onClick={() => void handlePickContact()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/40 text-[#C9A227] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Contact className="w-3.5 h-3.5 shrink-0" />
              <span>{recipientName || "جهات الاتصال"}</span>
            </button>
          </div>
          <div className="xl:col-span-7 flex flex-wrap items-center gap-2 xl:justify-end">
            <button
              type="button"
              onClick={() => sendViaWhatsApp(recipientPhone, buildShareText())}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>واتساب</span>
            </button>
            <button
              type="button"
              onClick={() => sendViaTelegram(buildShareText())}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>تليجرام</span>
            </button>
            <button
              type="button"
              onClick={() => sendViaSMS(recipientPhone, buildShareText())}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>SMS</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadExcel()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-emerald-500/40 text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={exportingPdf}
              className="min-h-[38px] min-w-[104px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-rose-500/40 text-rose-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{exportingPdf ? "جارٍ التصدير..." : "PDF"}</span>
            </button>
            <button
              type="button"
              onClick={() => universalPrint(printableId)}
              className="min-h-[38px] min-w-[82px] px-3 rounded-xl text-xs font-black bg-[#0A192F] hover:bg-[#172A45] border border-[#C9A227]/60 text-[#C9A227] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>طباعة</span>
            </button>
          </div>
        </div>

        {statusBanner && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 ${
              statusBanner.type === "success"
                ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
                : statusBanner.type === "error"
                  ? "bg-rose-950/50 border-rose-500/40 text-rose-200"
                  : "bg-sky-950/50 border-sky-500/40 text-sky-200"
            }`}
          >
            {statusBanner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
        )}
      </div>

      {/* Modal تأكيد إغلاق السنة الحالية وفتح التالية (مخصص بدون confirm) */}
      {isCloseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/80 backdrop-blur-sm print:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-[#112240] border border-[#C9A227]/60 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-black text-[#C9A227] flex items-center gap-2">
                  <ArrowLeftRight className="w-5 h-5 shrink-0" />
                  <span>تأكيد إغلاق سنة {activeYear} وفتح سنة {activeYear + 1}</span>
                </h3>
                <p className="text-xs text-slate-300">
                  سيتم تنفيذ الربط المحاسبي (Year Rollover) وتحديث `partnership_fiscal_years` و`partnership_financial_statements` في Supabase:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCloseModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#172A45] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">حالة سنة {activeYear}:</span>
                <span className="font-bold text-amber-300">closed (مغلقة)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">حالة سنة {activeYear + 1}:</span>
                <span className="font-bold text-emerald-300">open (مفتوحة)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">الأرباح المحتجزة الافتتاحية:</span>
                <span className="font-mono text-white">{formatYER(openingRetainedEarnings)} ر.ي</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">صافي ربح سنة {activeYear}:</span>
                <span className="font-mono text-emerald-300">{formatYER(incomeCalc.netProfit)} ر.ي</span>
              </div>
              <div className="flex justify-between border-t border-[#1E3A8A]/40 pt-2">
                <span className="text-[#C9A227] font-bold">الأرباح المحتجزة المرحلة إلى {activeYear + 1}:</span>
                <span className="font-mono font-black text-[#C9A227]">
                  {formatYER(projectedClosingRetainedEarnings)} ر.ي
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">بضاعة أول المدة لسنة {activeYear + 1}:</span>
                <span className="font-mono text-sky-300">{formatYER(incomeCalc.closingInventory)} ر.ي</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCloseModalOpen(false)}
                disabled={rollingOver}
                className="min-h-[38px] min-w-[84px] px-4 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCloseAndRollover()}
                disabled={rollingOver}
                className="min-h-[38px] min-w-[168px] px-4 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {rollingOver && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>{rollingOver ? "جارٍ الإغلاق..." : "تأكيد الإغلاق والترحيل"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* منطقة التقرير القابلة للطباعة */}
      <div id={printableId} className="space-y-6">
        {/* ترويسة التقرير ومؤشر الترحيل */}
        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#C9A227]">
                القيد المزدوج (مدين = دائن) — {config.statusNote}
              </p>
              <h3 className="text-xl font-black text-white mt-0.5">
                الموقف المالي للشركاء {activeYear} — {companyName}
              </h3>
              <p className="text-xs text-slate-300 mt-1">{config.label}</p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 py-2">
                <div className="text-slate-400">صافي الربح النهائي</div>
                <div className="text-sm font-black text-emerald-400 tabular-nums">
                  {formatYER(incomeCalc.netProfit)} ر.ي
                </div>
              </div>
              <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 py-2">
                <div className="text-slate-400">رأس المال</div>
                <div className="text-sm font-black text-[#C9A227] tabular-nums">
                  {formatYER(balanceCalc.capital)} ر.ي
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs pt-3 border-t border-[#1E3A8A]/40">
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3.5 py-2">
              <div className="text-slate-400">
                أرباح محتجزة افتتاحية {activeYear > 2022 ? `(من ${activeYear - 1})` : "(تأسيسية)"}
              </div>
              <div className="font-black text-sky-300 tabular-nums mt-0.5">
                {formatYER(openingRetainedEarnings)} ر.ي
              </div>
            </div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3.5 py-2">
              <div className="text-slate-400">+ صافي ربح سنة {activeYear}</div>
              <div className="font-black text-emerald-300 tabular-nums mt-0.5">
                {formatYER(incomeCalc.netProfit)} ر.ي
              </div>
            </div>
            <div className="bg-[#172A45] border border-[#C9A227]/50 rounded-xl px-3.5 py-2">
              <div className="text-[#C9A227]">= الأرباح المحتجزة الختامية (تُرحّل إلى {activeYear + 1})</div>
              <div className="font-black text-white tabular-nums mt-0.5">
                {formatYER(projectedClosingRetainedEarnings)} ر.ي
              </div>
            </div>
          </div>
        </div>

        {/* 1) قائمة المتاجرة */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 shrink-0" />
              <span>1. قائمة المتاجرة — سنة {activeYear}</span>
            </h4>
            <span className="text-[11px] font-bold text-slate-300">انقر على أي مبلغ لتعديله مباشرة</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-[#0A192F] text-slate-300">
                <tr>
                  <th className="py-2.5 px-4 font-bold">البند</th>
                  <th className="py-2.5 px-4 font-bold text-left">المبلغ (ر.ي)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {tradingRows.map((row) => (
                  <tr
                    key={row.key}
                    className={
                      row.isTotal
                        ? "bg-[#C9A227]/15 text-[#C9A227] font-black"
                        : row.isSubtotal
                          ? "bg-[#172A45]/70 text-white font-bold"
                          : "text-slate-200"
                    }
                  >
                    <td className="py-2.5 px-4">{row.label}</td>
                    {renderEditableAmountCell("trading", row.key, row.amount, row.editable)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2) قائمة الدخل */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Scale className="w-4 h-4 shrink-0" />
              <span>2. قائمة الدخل — سنة {activeYear}</span>
            </h4>
            <span className="text-[11px] font-bold text-slate-300">العملة: ريال يمني (ر.ي)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-[#0A192F] text-slate-300">
                <tr>
                  <th className="py-2.5 px-4 font-bold">البند</th>
                  <th className="py-2.5 px-4 font-bold text-left">المبلغ (ر.ي)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {incomeRows.map((row) => (
                  <tr
                    key={row.key}
                    className={
                      row.isTotal
                        ? "bg-[#C9A227]/15 text-[#C9A227] font-black"
                        : row.isSubtotal
                          ? "bg-[#172A45]/70 text-white font-bold"
                          : "text-slate-200"
                    }
                  >
                    <td className="py-2.5 px-4">{row.label}</td>
                    {renderEditableAmountCell("income", row.key, row.amount, row.editable)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3) الميزانية العمومية + مؤشر التوازن */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Scale className="w-4 h-4 shrink-0" />
              <span>3. الميزانية العمومية ({activeYear}) — رأس المال {formatYER(balanceCalc.capital)} ر.ي</span>
            </h4>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                balanceCalc.isBalanced
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-300"
              }`}
            >
              {balanceCalc.isBalanced
                ? "متزنة تماماً (المدين = الدائن — الفرق 0.00)"
                : `فرق التوازن: ${formatYER(balanceCalc.balanceDiff)} ر.ي`}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#1E3A8A]/40">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">الأصول</th>
                    <th className="py-2.5 px-4 font-bold text-left">المبلغ (ر.ي)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {assetRows.map((row) => (
                    <tr key={row.key} className="text-slate-200">
                      <td className="py-2.5 px-4">{row.label}</td>
                      {renderEditableAmountCell("balance_assets", row.key, row.amount, true)}
                    </tr>
                  ))}
                  <tr className="bg-[#C9A227]/15 text-[#C9A227] font-black">
                    <td className="py-3 px-4">الإجمالي</td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono">
                      {formatYER(balanceCalc.totalAssets)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">الالتزامات وحقوق الملكية</th>
                    <th className="py-2.5 px-4 font-bold text-left">المبلغ (ر.ي)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {liabilityRows.map((row) => (
                    <tr key={row.key} className="text-slate-200">
                      <td className="py-2.5 px-4">{row.label}</td>
                      {renderEditableAmountCell("balance_liab", row.key, row.amount, true)}
                    </tr>
                  ))}
                  <tr className="bg-[#C9A227]/15 text-[#C9A227] font-black">
                    <td className="py-3 px-4">الإجمالي</td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono">
                      {formatYER(balanceCalc.totalLiabilitiesAndEquity)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 4) حساب الشركاء */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Users className="w-4 h-4 shrink-0" />
              <span>4. حساب الشركاء — سنة {activeYear}</span>
            </h4>
            <span className="text-[11px] font-bold text-slate-300">
              مجموع رأس المال: {formatYER(totalPartnerCapital)} ر.ي
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-[#0A192F] text-slate-300">
                <tr>
                  <th className="py-2.5 px-4 font-bold">الشريك</th>
                  <th className="py-2.5 px-4 font-bold">الأسهم</th>
                  <th className="py-2.5 px-4 font-bold">رأس المال</th>
                  <th className="py-2.5 px-4 font-bold">المسحوبات</th>
                  <th className="py-2.5 px-4 font-bold">السداد</th>
                  <th className="py-2.5 px-4 font-bold">الأرباح / الراتب</th>
                  <th className="py-2.5 px-4 font-bold">الصافي (له/عليه)</th>
                  <th className="py-2.5 px-4 font-bold print:hidden">كشف الحساب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {config.partners.map((p) => {
                  const live = accountsMap[p.name];
                  const capital = live?.lines.length ? live.totals.capital : p.capital;
                  const withdrawals = live ? live.totals.withdrawals : 0;
                  const repayments = live ? live.totals.repayments : 0;
                  const profits = live ? live.totals.profits + live.totals.openingBalance : 0;
                  const netBalance = live?.lines.length ? live.totals.netBalance : p.capital;
                  const isSelected = selectedPartner === p.name;
                  return (
                    <tr key={p.name} className={isSelected ? "bg-[#172A45]" : "text-slate-200"}>
                      <td className="py-3 px-4 font-bold text-white">
                        <div>{p.name}</div>
                        <div className="text-[11px] text-slate-400 font-normal">
                          {p.note} ({p.accountCode})
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-slate-200">{p.shares}</td>
                      <td className="py-3 px-4 tabular-nums font-mono text-emerald-300">
                        {formatYER(capital)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-rose-300">
                        {formatYER(withdrawals)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-sky-300">
                        {formatYER(repayments)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-amber-300">
                        {formatYER(profits)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono font-black text-[#C9A227]">
                        <div>{formatYER(netBalance)}</div>
                        <div className="text-[11px] text-emerald-300 font-sans font-bold">
                          {netBalance >= 0 ? "له" : "عليه"}
                        </div>
                      </td>
                      <td className="py-3 px-4 print:hidden">
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(p.name)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                            isSelected
                              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                              : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:border-[#C9A227]/60"
                          }`}
                        >
                          {isSelected ? "معروض أدناه" : "عرض الكشف"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 5) كشف حساب جاري الشريك */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-[#C9A227]">
                5. كشف حساب جاري الشريك — {activePartnerSpec?.accountName || `${selectedPartner} - حساب جاري`}
              </h4>
              <p className="text-[11px] text-slate-300 mt-0.5">
                رمز الحساب: {activePartnerSpec?.accountCode || "—"} | المصدر:{" "}
                {activeAccount ? SOURCE_LABELS[activeAccount.source] : "جارٍ التحميل..."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 print:hidden">
              <button
                type="button"
                onClick={() => setShowAddEntryRow((v) => !v)}
                className="min-h-[34px] min-w-[104px] px-3 rounded-lg text-xs font-black bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>إضافة قيد</span>
              </button>
              {config.partners.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setSelectedPartner(p.name)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedPartner === p.name
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                      : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:border-[#C9A227]/60"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {activeAccount && (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">التاريخ</th>
                    <th className="py-2.5 px-4 font-bold">النوع</th>
                    <th className="py-2.5 px-4 font-bold">البيان</th>
                    <th className="py-2.5 px-4 font-bold">الحساب المقابل</th>
                    <th className="py-2.5 px-4 font-bold text-left">مدين</th>
                    <th className="py-2.5 px-4 font-bold text-left">دائن</th>
                    <th className="py-2.5 px-4 font-bold text-left">الرصيد</th>
                    <th className="py-2.5 px-3 font-bold text-center print:hidden">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {showAddEntryRow && (
                    <tr className="bg-emerald-950/30 print:hidden">
                      <td className="py-2 px-3">
                        <input
                          type="date"
                          value={newEntryDraft.entry_date}
                          onChange={(e) =>
                            setNewEntryDraft((d) => ({ ...d, entry_date: e.target.value }))
                          }
                          className="w-full min-w-[125px] px-2 py-1 rounded-lg bg-[#0A192F] border border-emerald-500/40 text-xs text-white focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={newEntryDraft.entry_type}
                          onChange={(e) =>
                            setNewEntryDraft((d) => ({
                              ...d,
                              entry_type: e.target.value as AllowedLedgerEntryType,
                            }))
                          }
                          className="w-full min-w-[110px] px-2 py-1 rounded-lg bg-[#0A192F] border border-emerald-500/40 text-xs text-white focus:outline-none"
                        >
                          {ALLOWED_ENTRY_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {ENTRY_TYPE_LABELS[t]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          placeholder="بيان القيد"
                          value={newEntryDraft.description}
                          onChange={(e) =>
                            setNewEntryDraft((d) => ({ ...d, description: e.target.value }))
                          }
                          className="w-full min-w-[160px] px-2 py-1 rounded-lg bg-[#0A192F] border border-emerald-500/40 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          placeholder="الحساب المقابل"
                          value={newEntryDraft.counter_account}
                          onChange={(e) =>
                            setNewEntryDraft((d) => ({ ...d, counter_account: e.target.value }))
                          }
                          className="w-full min-w-[120px] px-2 py-1 rounded-lg bg-[#0A192F] border border-emerald-500/40 text-xs text-white placeholder:text-slate-400 focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newEntryDraft.debit}
                          onChange={(e) =>
                            setNewEntryDraft((d) => ({ ...d, debit: e.target.value }))
                          }
                          className="w-24 px-2 py-1 rounded-lg bg-[#0A192F] border border-emerald-500/40 text-left text-xs text-rose-200 font-mono focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={newEntryDraft.credit}
                          onChange={(e) =>
                            setNewEntryDraft((d) => ({ ...d, credit: e.target.value }))
                          }
                          className="w-24 px-2 py-1 rounded-lg bg-[#0A192F] border border-emerald-500/40 text-left text-xs text-emerald-200 font-mono focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3 text-left text-xs text-slate-400">—</td>
                      <td className="py-2 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleAddLedgerEntry()}
                            disabled={savingKey === "ledger:new"}
                            className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-60"
                            title="حفظ القيد"
                          >
                            {savingKey === "ledger:new" ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowAddEntryRow(false)}
                            className="p-1.5 rounded-lg bg-[#172A45] hover:bg-rose-950/60 text-slate-200 cursor-pointer"
                            title="إلغاء"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                  {activeAccount.lines.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 px-4 text-center text-slate-400">
                        لا توجد حركات مسجلة لهذا الشريك في سنة {activeYear}. اضغط «ترحيل إلى Supabase» أو «إضافة قيد».
                      </td>
                    </tr>
                  ) : (
                    activeAccount.lines.map((line) => {
                      const isEditingDate =
                        editingCell?.table === "ledger" &&
                        editingCell.row === line.id &&
                        editingCell.field === "entry_date";
                      const isEditingDesc =
                        editingCell?.table === "ledger" &&
                        editingCell.row === line.id &&
                        editingCell.field === "description";
                      const isEditingDebit =
                        editingCell?.table === "ledger" &&
                        editingCell.row === line.id &&
                        editingCell.field === "debit";
                      const isEditingCredit =
                        editingCell?.table === "ledger" &&
                        editingCell.row === line.id &&
                        editingCell.field === "credit";
                      const isDeleting = savingKey === `ledger:del:${line.id}`;
                      return (
                        <tr key={line.id} className="text-slate-200">
                          <td
                            className="py-2 px-4 font-mono whitespace-nowrap cursor-pointer hover:bg-[#172A45]/80"
                            onClick={() => {
                              if (!isEditingDate) startEdit("ledger", line.id, "entry_date", line.entry_date);
                            }}
                          >
                            {isEditingDate ? (
                              <input
                                type="date"
                                autoFocus
                                value={editDraftValue}
                                onChange={(e) => setEditDraftValue(e.target.value)}
                                onBlur={() => void commitEdit()}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitEdit();
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    cancelEdit();
                                  }
                                }}
                                className="px-2 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227] text-white font-mono text-xs focus:outline-none"
                              />
                            ) : (
                              <span>{line.entry_date}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap text-[#C9A227] font-bold">
                            {ENTRY_TYPE_LABELS[line.entry_type] || line.entry_type}
                          </td>
                          <td
                            className="py-2 px-4 cursor-pointer hover:bg-[#172A45]/80"
                            onClick={() => {
                              if (!isEditingDesc) startEdit("ledger", line.id, "description", line.description);
                            }}
                          >
                            {isEditingDesc ? (
                              <input
                                type="text"
                                autoFocus
                                value={editDraftValue}
                                onChange={(e) => setEditDraftValue(e.target.value)}
                                onBlur={() => void commitEdit()}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitEdit();
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    cancelEdit();
                                  }
                                }}
                                className="w-full min-w-[160px] px-2 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227] text-white text-xs focus:outline-none"
                              />
                            ) : (
                              <span>{line.description}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-300">{line.counter_account}</td>
                          <td
                            className="py-2 px-4 text-left tabular-nums font-mono text-rose-300 cursor-pointer hover:bg-[#172A45]/80"
                            onClick={() => {
                              if (!isEditingDebit) startEdit("ledger", line.id, "debit", line.debit);
                            }}
                          >
                            {isEditingDebit ? (
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                autoFocus
                                value={editDraftValue}
                                onChange={(e) => setEditDraftValue(e.target.value)}
                                onBlur={() => void commitEdit()}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitEdit();
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    cancelEdit();
                                  }
                                }}
                                className="w-28 px-2 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227] text-left text-white font-mono text-xs focus:outline-none"
                              />
                            ) : (
                              <span>{line.debit > 0 ? formatYER(line.debit) : "—"}</span>
                            )}
                          </td>
                          <td
                            className="py-2 px-4 text-left tabular-nums font-mono text-emerald-300 cursor-pointer hover:bg-[#172A45]/80"
                            onClick={() => {
                              if (!isEditingCredit) startEdit("ledger", line.id, "credit", line.credit);
                            }}
                          >
                            {isEditingCredit ? (
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                autoFocus
                                value={editDraftValue}
                                onChange={(e) => setEditDraftValue(e.target.value)}
                                onBlur={() => void commitEdit()}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitEdit();
                                  } else if (e.key === "Escape") {
                                    e.preventDefault();
                                    cancelEdit();
                                  }
                                }}
                                className="w-28 px-2 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227] text-left text-white font-mono text-xs focus:outline-none"
                              />
                            ) : (
                              <span>{line.credit > 0 ? formatYER(line.credit) : "—"}</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-left tabular-nums font-mono font-bold text-white">
                            {formatYER(line.running_balance)}{" "}
                            <span className="text-[10px] font-sans text-slate-300">
                              {line.running_balance >= 0 ? "له" : "عليه"}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-center print:hidden">
                            <button
                              type="button"
                              onClick={() => void handleDeleteLedgerEntry(line.id)}
                              disabled={isDeleting}
                              className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-rose-950/60 border border-rose-500/30 text-rose-300 cursor-pointer disabled:opacity-50"
                              title="حذف القيد"
                            >
                              {isDeleting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                  <tr className="bg-[#0A192F] font-black text-[#C9A227]">
                    <td colSpan={4} className="py-3 px-4">
                      الإجمالي
                    </td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono text-rose-300">
                      {formatYER(activeAccount.totals.totalDebit)}
                    </td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono text-emerald-300">
                      {formatYER(activeAccount.totals.totalCredit)}
                    </td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono">
                      {formatYER(activeAccount.totals.netBalance)}{" "}
                      <span className="text-[10px] font-sans">
                        {activeAccount.totals.netBalance >= 0 ? "له" : "عليه"}
                      </span>
                    </td>
                    <td className="print:hidden" />
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default PartnershipPositionMultiYearView;
