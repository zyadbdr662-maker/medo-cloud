import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
} from "lucide-react";
import type { ERPUser } from "../../../types/erp";
import {
  APPROVED_2022_BALANCE_SHEET,
  APPROVED_2022_INCOME,
  APPROVED_2022_PARTNERS,
  APPROVED_2022_PERIOD,
  computePartnerCurrentTotals,
  deletePartnerCurrentAccountEntry,
  fetch2022PositionStatements,
  formatYER,
  getPartnerCurrentAccount,
  insertPartnerCurrentAccountEntry,
  syncApproved2022PartnerCurrentAccounts,
  updatePartnerCurrentAccountEntry,
  upsertPartnershipFinancialStatement,
  type PartnerCurrentAccountResult,
  type PartnerCurrentEntryType,
} from "../../../services/partnershipV2Service";
import {
  sendViaSMS,
  sendViaTelegram,
  sendViaWhatsApp,
} from "../../../services/shareService";
import { universalPrint } from "../../../utils/printHelper";

interface PartnershipPosition2022ViewProps {
  activeSlug: string;
  companyName: string;
  currentUser?: ERPUser;
}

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
  approved_2022_baseline: "المرجع المعتمد لسنة 2022 (لم يُرحّل بعد)",
};

type AllowedLedgerEntryType = Exclude<PartnerCurrentEntryType, "OPENING_BALANCE">;

type EditingCellState = {
  table: "income" | "balance_assets" | "balance_liab" | "ledger";
  row: string;
  field: string;
} | null;

interface Income2022Draft {
  sales: number;
  salesReturns: number;
  purchases: number;
  purchaseReturns: number;
  openingInventory: number;
  closingInventory: number;
  opex: number;
  badrSalary: number;
  mgmtFeeOverride: number | null;
}

interface BalanceSheet2022Draft {
  cash: number;
  receivables: number;
  inventory: number;
  decor: number;
  payables: number;
  badrDebt: number;
  capital: number;
  retainedEarnings: number;
}

const DEFAULT_INCOME_DRAFT: Income2022Draft = {
  sales: APPROVED_2022_INCOME[0].amount,
  salesReturns: APPROVED_2022_INCOME[1].amount,
  purchases: APPROVED_2022_INCOME[3].amount,
  purchaseReturns: APPROVED_2022_INCOME[4].amount,
  openingInventory: APPROVED_2022_INCOME[5].amount,
  closingInventory: APPROVED_2022_INCOME[6].amount,
  opex: APPROVED_2022_INCOME[9].amount,
  badrSalary: APPROVED_2022_INCOME[11].amount,
  mgmtFeeOverride: null,
};

const DEFAULT_BALANCE_DRAFT: BalanceSheet2022Draft = {
  cash: APPROVED_2022_BALANCE_SHEET.assets[0].amount,
  receivables: APPROVED_2022_BALANCE_SHEET.assets[1].amount,
  inventory: APPROVED_2022_BALANCE_SHEET.assets[2].amount,
  decor: APPROVED_2022_BALANCE_SHEET.assets[3].amount,
  payables: APPROVED_2022_BALANCE_SHEET.liabilitiesAndEquity[0].amount,
  badrDebt: APPROVED_2022_BALANCE_SHEET.liabilitiesAndEquity[1].amount,
  capital: APPROVED_2022_BALANCE_SHEET.liabilitiesAndEquity[2].amount,
  retainedEarnings: APPROVED_2022_BALANCE_SHEET.liabilitiesAndEquity[3].amount,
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

function normalizeIncomeDraft(data: Record<string, any> | null): Income2022Draft {
  if (!data) return { ...DEFAULT_INCOME_DRAFT };
  return {
    sales: toFiniteNumber(data.sales, DEFAULT_INCOME_DRAFT.sales),
    salesReturns: toFiniteNumber(data.salesReturns, DEFAULT_INCOME_DRAFT.salesReturns),
    purchases: toFiniteNumber(data.purchases, DEFAULT_INCOME_DRAFT.purchases),
    purchaseReturns: toFiniteNumber(data.purchaseReturns, DEFAULT_INCOME_DRAFT.purchaseReturns),
    openingInventory: toFiniteNumber(data.openingInventory, DEFAULT_INCOME_DRAFT.openingInventory),
    closingInventory: toFiniteNumber(data.closingInventory, DEFAULT_INCOME_DRAFT.closingInventory),
    opex: toFiniteNumber(data.opex, DEFAULT_INCOME_DRAFT.opex),
    badrSalary: toFiniteNumber(data.badrSalary, DEFAULT_INCOME_DRAFT.badrSalary),
    mgmtFeeOverride:
      data.mgmtFeeOverride !== null && data.mgmtFeeOverride !== undefined && Number.isFinite(Number(data.mgmtFeeOverride))
        ? round2(Number(data.mgmtFeeOverride))
        : null,
  };
}

function normalizeBalanceDraft(data: Record<string, any> | null): BalanceSheet2022Draft {
  if (!data) return { ...DEFAULT_BALANCE_DRAFT };
  return {
    cash: toFiniteNumber(data.cash, DEFAULT_BALANCE_DRAFT.cash),
    receivables: toFiniteNumber(data.receivables, DEFAULT_BALANCE_DRAFT.receivables),
    inventory: toFiniteNumber(data.inventory, DEFAULT_BALANCE_DRAFT.inventory),
    decor: toFiniteNumber(data.decor, DEFAULT_BALANCE_DRAFT.decor),
    payables: toFiniteNumber(data.payables, DEFAULT_BALANCE_DRAFT.payables),
    badrDebt: toFiniteNumber(data.badrDebt, DEFAULT_BALANCE_DRAFT.badrDebt),
    capital: toFiniteNumber(data.capital, DEFAULT_BALANCE_DRAFT.capital),
    retainedEarnings: toFiniteNumber(data.retainedEarnings, DEFAULT_BALANCE_DRAFT.retainedEarnings),
  };
}

function recalculateIncome(draft: Income2022Draft) {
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

function recalculateBalance(draft: BalanceSheet2022Draft) {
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

export const PartnershipPosition2022View: React.FC<PartnershipPosition2022ViewProps> = ({
  activeSlug,
  companyName,
  currentUser,
}) => {
  const [selectedPartner, setSelectedPartner] = useState<string>(APPROVED_2022_PARTNERS[0].name);
  const [accountsMap, setAccountsMap] = useState<Record<string, PartnerCurrentAccountResult>>({});
  const [incomeDraft, setIncomeDraft] = useState<Income2022Draft>({ ...DEFAULT_INCOME_DRAFT });
  const [balanceDraft, setBalanceDraft] = useState<BalanceSheet2022Draft>({ ...DEFAULT_BALANCE_DRAFT });
  const savedSnapshotRef = useRef<{
    income: Income2022Draft;
    balance: BalanceSheet2022Draft;
  }>({
    income: { ...DEFAULT_INCOME_DRAFT },
    balance: { ...DEFAULT_BALANCE_DRAFT },
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [editingCell, setEditingCell] = useState<EditingCellState>(null);
  const [editDraftValue, setEditDraftValue] = useState<string>("");
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState<boolean>(false);
  const [showAddEntryRow, setShowAddEntryRow] = useState<boolean>(false);
  const [newEntryDraft, setNewEntryDraft] = useState<{
    entry_date: string;
    entry_type: AllowedLedgerEntryType;
    description: string;
    counter_account: string;
    debit: string;
    credit: string;
  }>({
    entry_date: "2022-12-31",
    entry_type: "WITHDRAWAL",
    description: "",
    counter_account: "الصندوق / البنك",
    debit: "0",
    credit: "0",
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [recipientPhone, setRecipientPhone] = useState<string>("");
  const [recipientName, setRecipientName] = useState<string>("");
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const actorName = currentUser?.name || "الإدارة المعتمدة";

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const [results, statements] = await Promise.all([
        Promise.all(
          APPROVED_2022_PARTNERS.map((p) =>
            getPartnerCurrentAccount(activeSlug, p.name, APPROVED_2022_PERIOD.fiscalYear)
          )
        ),
        fetch2022PositionStatements(activeSlug).catch(() => ({
          income: null,
          balanceSheet: null,
        })),
      ]);
      const nextMap: Record<string, PartnerCurrentAccountResult> = {};
      results.forEach((res) => {
        nextMap[res.partnerName] = res;
      });
      setAccountsMap(nextMap);

      const loadedIncome = normalizeIncomeDraft(statements.income);
      const loadedBalance = normalizeBalanceDraft(statements.balanceSheet);
      setIncomeDraft(loadedIncome);
      setBalanceDraft(loadedBalance);
      savedSnapshotRef.current = {
        income: { ...loadedIncome },
        balance: { ...loadedBalance },
      };
      setHasUnsavedChanges(false);
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر تحميل كشوفات حسابات جاري الشركاء.",
      });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const incomeCalc = useMemo(() => recalculateIncome(incomeDraft), [incomeDraft]);
  const balanceCalc = useMemo(() => recalculateBalance(balanceDraft), [balanceDraft]);

  const incomeRows = useMemo(
    () => [
      { key: "sales", label: "المبيعات", amount: incomeCalc.sales, editable: true },
      { key: "salesReturns", label: "مردود المبيعات", amount: incomeCalc.salesReturns, editable: true },
      { key: "netSales", label: "صافي المبيعات", amount: incomeCalc.netSales, isSubtotal: true, editable: false },
      { key: "purchases", label: "المشتريات", amount: incomeCalc.purchases, editable: true },
      { key: "purchaseReturns", label: "مردود المشتريات", amount: incomeCalc.purchaseReturns, editable: true },
      { key: "openingInventory", label: "بضاعة أول المدة", amount: incomeCalc.openingInventory, editable: true },
      { key: "closingInventory", label: "بضاعة آخر المدة", amount: incomeCalc.closingInventory, editable: true },
      { key: "cogs", label: "تكلفة المبيعات (COGS)", amount: incomeCalc.cogs, isSubtotal: true, editable: false },
      { key: "grossProfit", label: "إجمالي الربح", amount: incomeCalc.grossProfit, isSubtotal: true, editable: false },
      { key: "opex", label: "المصروفات التشغيلية", amount: incomeCalc.opex, editable: true },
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

  const balanceDiff = balanceCalc.balanceDiff;
  const isBalanceSheetBalanced = balanceCalc.isBalanced;

  const totalPartnerCapital = useMemo(
    () =>
      +APPROVED_2022_PARTNERS.reduce(
        (s, p) => s + (accountsMap[p.name]?.totals.capital ?? p.capital),
        0
      ).toFixed(2),
    [accountsMap]
  );

  const activeAccount = accountsMap[selectedPartner] || null;
  const activePartnerSpec = APPROVED_2022_PARTNERS.find((p) => p.name === selectedPartner);

  const persistIncomeStatement = useCallback(
    async (draftToSave: Income2022Draft) => {
      const calc = recalculateIncome(draftToSave);
      await upsertPartnershipFinancialStatement(
        activeSlug,
        {
          fiscal_year: APPROVED_2022_PERIOD.fiscalYear,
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
      );
      savedSnapshotRef.current.income = { ...draftToSave };
    },
    [activeSlug, actorName]
  );

  const persistBalanceStatement = useCallback(
    async (draftToSave: BalanceSheet2022Draft) => {
      const calc = recalculateBalance(draftToSave);
      await upsertPartnershipFinancialStatement(
        activeSlug,
        {
          fiscal_year: APPROVED_2022_PERIOD.fiscalYear,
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
    [activeSlug, actorName]
  );

  const startEdit = (
    table: "income" | "balance_assets" | "balance_liab" | "ledger",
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

    if (table === "income") {
      const parsed = Number(rawVal);
      if (!Number.isFinite(parsed)) return;
      const rounded = round2(parsed);
      const nextDraft: Income2022Draft = { ...incomeDraft };
      if (row === "mgmtFee") {
        nextDraft.mgmtFeeOverride = rounded;
      } else {
        (nextDraft as any)[row] = rounded;
        nextDraft.mgmtFeeOverride = null;
      }
      setIncomeDraft(nextDraft);
      setHasUnsavedChanges(true);
      setSavingKey(cellKey);
      try {
        await persistIncomeStatement(nextDraft);
        setHasUnsavedChanges(false);
        setStatusBanner({ type: "success", text: "تم حفظ تعديل قائمة الدخل وإعادة الحساب تلقائياً." });
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : "تعذر حفظ تعديل قائمة الدخل في Supabase.",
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
      const nextDraft: BalanceSheet2022Draft = { ...balanceDraft, [row]: rounded };
      setBalanceDraft(nextDraft);
      setHasUnsavedChanges(true);
      setSavingKey(cellKey);
      try {
        await persistBalanceStatement(nextDraft);
        setHasUnsavedChanges(false);
        const calc = recalculateBalance(nextDraft);
        setStatusBanner({
          type: calc.isBalanced ? "success" : "info",
          text: calc.isBalanced
            ? "تم حفظ تعديل الميزانية العمومية — الميزانية متزنة (الفرق 0.00)."
            : `تم حفظ التعديل — تنبيه فرق التوازن: ${formatYER(calc.balanceDiff)} ر.ي.`,
        });
      } catch (err) {
        setStatusBanner({
          type: "error",
          text: err instanceof Error ? err.message : "تعذر حفظ تعديل الميزانية العمومية في Supabase.",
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
          text: "يرجى الضغط على «ترحيل إلى Supabase» أولاً لتفعيل تعديل قيود كشف الحساب وحفظها.",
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
        persistIncomeStatement(incomeDraft),
        persistBalanceStatement(balanceDraft),
      ]);
      setHasUnsavedChanges(false);
      setStatusBanner({
        type: "success",
        text: "تم حفظ كافة تعديلات قائمة الدخل والميزانية العمومية في Supabase بنجاح.",
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر حفظ التعديلات في Supabase.",
      });
    } finally {
      setSavingAll(false);
    }
  };

  const handleCancelChanges = () => {
    cancelEdit();
    setIncomeDraft({ ...savedSnapshotRef.current.income });
    setBalanceDraft({ ...savedSnapshotRef.current.balance });
    setHasUnsavedChanges(false);
    setStatusBanner({ type: "info", text: "تم التراجع وإعادة القيم إلى آخر نسخة محفوظة." });
  };

  const handleAddLedgerEntry = async () => {
    if (!activeAccount) return;
    if (activeAccount.source !== "partner_current_account_entries") {
      setStatusBanner({
        type: "info",
        text: "يرجى الضغط على «ترحيل إلى Supabase» أولاً قبل إضافة قيود جديدة لهذا الشريك.",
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
        fiscal_year: APPROVED_2022_PERIOD.fiscalYear,
        partner_name: activeAccount.partnerName,
        account_name: activeAccount.accountName,
        entry_date: newEntryDraft.entry_date || "2022-12-31",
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
        entry_date: "2022-12-31",
        entry_type: "WITHDRAWAL",
        description: "",
        counter_account: "الصندوق / البنك",
        debit: "0",
        credit: "0",
      });
      setStatusBanner({ type: "success", text: "تمت إضافة القيد الجديد وإعادة حساب الرصيد الجاري." });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر إضافة القيد في Supabase.",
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
        text: err instanceof Error ? err.message : "تعذر حذف القيد من Supabase.",
      });
    } finally {
      setSavingKey(null);
    }
  };

  const buildShareText = useCallback((): string => {
    const lines: string[] = [
      `📊 *الموقف المالي للشركاء — سنة 2022*`,
      `المنشأة: ${companyName}`,
      `الفترة: ${APPROVED_2022_PERIOD.label}`,
      ``,
      `📈 *ملخص قائمة الدخل 2022*`,
      `• صافي المبيعات: ${formatYER(incomeCalc.netSales)} ر.ي`,
      `• تكلفة المبيعات: ${formatYER(incomeCalc.cogs)} ر.ي`,
      `• إجمالي الربح: ${formatYER(incomeCalc.grossProfit)} ر.ي`,
      `• المصروفات التشغيلية: ${formatYER(incomeCalc.opex)} ر.ي`,
      `• راتب بدر: ${formatYER(incomeCalc.badrSalary)} ر.ي`,
      `• مكافأة الإدارة (10%): ${formatYER(incomeCalc.mgmtFee)} ر.ي`,
      `• صافي الربح النهائي: ${formatYER(incomeCalc.netProfit)} ر.ي`,
      ``,
      `⚖️ *الميزانية العمومية 2022*`,
      `• إجمالي الأصول: ${formatYER(balanceCalc.totalAssets)} ر.ي`,
      `• إجمالي الالتزامات وحقوق الملكية: ${formatYER(
        balanceCalc.totalLiabilitiesAndEquity
      )} ر.ي`,
      `• رأس المال: ${formatYER(balanceCalc.capital)} ر.ي`,
      `• الأرباح المحتجزة: ${formatYER(balanceCalc.retainedEarnings)} ر.ي`,
      ``,
      `👥 *حساب جاري الشركاء 2022*`,
    ];

    APPROVED_2022_PARTNERS.forEach((p) => {
      const acc = accountsMap[p.name];
      const bal = acc ? acc.totals.netBalance : p.approvedNetBalance;
      const cap = acc ? acc.totals.capital : p.capital;
      const wd = acc ? acc.totals.withdrawals : p.withdrawals;
      const rep = acc ? acc.totals.repayments : p.repayments;
      lines.push(
        `• ${p.name}: رأس المال ${formatYER(cap)} | سحب ${formatYER(
          wd
        )} | سداد ${formatYER(rep)} | الرصيد: ${formatYER(bal)} ر.ي (${
          bal >= 0 ? "له" : "عليه"
        })`
      );
    });

    return lines.join("\n");
  }, [companyName, accountsMap, incomeCalc, balanceCalc]);

  const handleSyncToSupabase = async () => {
    setSyncing(true);
    setStatusBanner(null);
    try {
      const res = await syncApproved2022PartnerCurrentAccounts(activeSlug, actorName);
      await loadAccounts();
      setStatusBanner({
        type: "success",
        text: `تم ترحيل ومزامنة ${res.syncedAccounts} حسابات جارية و${res.syncedEntries} قيود جديدة لسنة 2022 في Supabase بنجاح.`,
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "تعذر الترحيل إلى Supabase. تأكد من تنفيذ ملف supabase_migrations/partner_current_account.sql أولاً.",
      });
    } finally {
      setSyncing(false);
    }
  };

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
          setStatusBanner({
            type: "success",
            text: `تم اختيار جهة الاتصال: ${name || tel}`,
          });
          return;
        }
      }
      setStatusBanner({
        type: "info",
        text: "المتصفح الحالي لا يدعم منتقي جهات الاتصال المباشر؛ يمكنك إدخال رقم الهاتف يدوياً في الحقل المخصص.",
      });
    } catch {
      setStatusBanner({
        type: "info",
        text: "تم إلغاء اختيار جهة الاتصال أو عدم توفر الصلاحية؛ أدخل الرقم يدوياً.",
      });
    }
  };

  const handleShareWhatsApp = () => {
    sendViaWhatsApp(recipientPhone, buildShareText());
  };

  const handleShareTelegram = () => {
    sendViaTelegram(buildShareText());
  };

  const handleShareSms = () => {
    sendViaSMS(recipientPhone, buildShareText());
  };

  const handleDownloadExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      const incomeExportRows = incomeRows.map((item) => ({
        البند: item.label,
        "المبلغ (ر.ي)": item.amount,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(incomeExportRows),
        "قائمة الدخل 2022"
      );

      const bsRows = [
        ...assetRows.map((a) => ({
          الجانب: "الأصول",
          البند: a.label,
          "المبلغ (ر.ي)": a.amount,
        })),
        {
          الجانب: "الأصول",
          البند: "إجمالي الأصول",
          "المبلغ (ر.ي)": balanceCalc.totalAssets,
        },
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
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(bsRows),
        "الميزانية 2022"
      );

      const partnersSummaryRows = APPROVED_2022_PARTNERS.map((p) => {
        const acc = accountsMap[p.name];
        return {
          الشريك: p.name,
          الحساب: p.accountName,
          "رأس المال": p.capital,
          المسحوبات: p.withdrawals,
          السداد: p.repayments,
          "رصيد عند المحل": p.openingShopBalance,
          "صافي الحساب الجاري": acc ? acc.totals.netBalance : p.approvedNetBalance,
          "الصافي المعتمد": p.approvedNetBalance,
          ملاحظة: p.approvedNetNote,
        };
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(partnersSummaryRows),
        "ملخص الشركاء 2022"
      );

      APPROVED_2022_PARTNERS.forEach((p) => {
        const acc = accountsMap[p.name];
        const rows = (acc?.lines || []).map((l) => ({
          التاريخ: l.entry_date,
          "نوع الحركة": ENTRY_TYPE_LABELS[l.entry_type] || l.entry_type,
          البيان: l.description,
          "الحساب المقابل": l.counter_account,
          مدين: l.debit,
          دائن: l.credit,
          الرصيد: l.running_balance,
        }));
        const safeSheetName = p.name.slice(0, 28);
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), safeSheetName);
      });

      XLSX.writeFile(wb, `الموقف-المالي-للشركاء-2022-${activeSlug || "medo"}.xlsx`);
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
        ["القسم", "التاريخ/البند", "البيان/الحساب", "مدين", "دائن", "الرصيد/المبلغ"].map(escape).join(","),
      ];

      incomeRows.forEach((i) => {
        csvRows.push(["قائمة الدخل 2022", i.label, "", "", "", i.amount].map(escape).join(","));
      });
      assetRows.forEach((a) => {
        csvRows.push(["الميزانية - الأصول", a.label, "", "", "", a.amount].map(escape).join(","));
      });
      liabilityRows.forEach((l) => {
        csvRows.push(
          ["الميزانية - الالتزامات وحقوق الملكية", l.label, "", "", "", l.amount]
            .map(escape)
            .join(",")
        );
      });
      APPROVED_2022_PARTNERS.forEach((p) => {
        const acc = accountsMap[p.name];
        (acc?.lines || []).forEach((line) => {
          csvRows.push(
            [
              p.accountName,
              line.entry_date,
              `${line.description} (${line.counter_account})`,
              line.debit,
              line.credit,
              line.running_balance,
            ]
              .map(escape)
              .join(",")
          );
        });
      });

      const blob = new Blob(["\uFEFF" + csvRows.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `الموقف-المالي-للشركاء-2022-${activeSlug || "medo"}.csv`;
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
    const el = document.getElementById("position-2022-printable");
    if (!el) return;
    setExportingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = (html2pdfModule as any).default || html2pdfModule;
      await html2pdf()
        .set({
          margin: 8,
          filename: `الموقف-المالي-للشركاء-2022-${activeSlug || "medo"}.pdf`,
          image: { type: "jpeg", quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#0A192F" },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(el)
        .save();
      setStatusBanner({ type: "success", text: "تم تنزيل ملف PDF بنجاح." });
    } catch (err) {
      setStatusBanner({
        type: "info",
        text: "تعذر توليد PDF مباشرة؛ يمكنك استخدام زر الطباعة وحفظه كـ PDF.",
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    universalPrint("position-2022-printable");
  };

  return (
    <div
      dir="rtl"
      className="space-y-6 text-slate-100"
      style={{ fontFamily: "'Cairo', 'Tajawal', sans-serif" }}
    >
      {/* شريط التحكم والأزرار (مخفي عند الطباعة) */}
      <div className="print:hidden bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#C9A227] shrink-0" />
              <span>الموقف المالي للشركاء 2022 وحساب جاري الشريك</span>
            </h2>
            <p className="text-xs text-slate-300">
              {APPROVED_2022_PERIOD.label} — {companyName}
            </p>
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
              onClick={() => void loadAccounts()}
              disabled={loading}
              className="min-h-[38px] min-w-[84px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] shrink-0 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* اختيار رقم الهاتف + أزرار المشاركة والتنزيل */}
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
              <span>{recipientName ? recipientName : "جهات الاتصال"}</span>
            </button>
          </div>

          <div className="xl:col-span-7 flex flex-wrap items-center gap-2 xl:justify-end">
            <button
              type="button"
              onClick={() => handleShareWhatsApp()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>واتساب</span>
            </button>
            <button
              type="button"
              onClick={() => handleShareTelegram()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>تليجرام</span>
            </button>
            <button
              type="button"
              onClick={() => handleShareSms()}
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
              onClick={() => handlePrint()}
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

      {/* منطقة التقرير القابلة للطباعة والتصدير */}
      <div id="position-2022-printable" className="space-y-6">
        {/* ترويسة التقرير */}
        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#C9A227]">تقرير معتمد — القيد المزدوج (مدين = دائن)</p>
            <h3 className="text-xl font-black text-white mt-0.5">
              الموقف المالي للشركاء 2022 — {companyName}
            </h3>
            <p className="text-xs text-slate-300 mt-1">{APPROVED_2022_PERIOD.label}</p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 py-2">
              <div className="text-slate-400">صافي الربح النهائي</div>
              <div className="text-sm font-black text-emerald-400 tabular-nums">
                {formatYER(incomeCalc.netProfit)} ر.ي
              </div>
            </div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 py-2">
              <div className="text-slate-400">رأس المال المعتمد</div>
              <div className="text-sm font-black text-[#C9A227] tabular-nums">
                {formatYER(balanceCalc.capital)} ر.ي
              </div>
            </div>
          </div>
        </div>

        {/* 1) ملخص الموقف المالي العام (قائمة الدخل 2022) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Scale className="w-4 h-4 shrink-0" />
              <span>1. ملخص الموقف المالي العام (قائمة الدخل — 2022)</span>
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
                {incomeRows.map((row) => {
                  const isTotal = Boolean(row.isTotal);
                  const isSubtotal = Boolean(row.isSubtotal);
                  const isEditing =
                    editingCell?.table === "income" &&
                    editingCell.row === row.key &&
                    editingCell.field === "amount";
                  const isSaving = savingKey === `income:${row.key}:amount`;
                  return (
                    <tr
                      key={row.key}
                      className={
                        isTotal
                          ? "bg-[#C9A227]/15 text-[#C9A227] font-black"
                          : isSubtotal
                            ? "bg-[#172A45]/70 text-white font-bold"
                            : "text-slate-200"
                      }
                    >
                      <td className="py-2.5 px-4">{row.label}</td>
                      <td
                        className={`py-2 px-4 text-left tabular-nums font-mono ${
                          row.editable ? "cursor-pointer hover:bg-[#172A45]/90" : ""
                        }`}
                        onClick={() => {
                          if (row.editable && !isEditing) {
                            startEdit("income", row.key, "amount", row.amount);
                          }
                        }}
                        title={row.editable ? "انقر للتعديل (Enter للحفظ، Escape للإلغاء)" : undefined}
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
                            <span>{formatYER(row.amount)}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2) الميزانية العمومية (2022) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Scale className="w-4 h-4 shrink-0" />
              <span>2. الميزانية العمومية (2022) — رأس المال {formatYER(balanceCalc.capital)} ر.ي</span>
            </h4>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                isBalanceSheetBalanced
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-300"
              }`}
            >
              {isBalanceSheetBalanced
                ? "متزنة تماماً (المدين = الدائن — الفرق 0.00)"
                : `فرق التوازن: ${formatYER(balanceDiff)} ر.ي`}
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
                  {assetRows.map((row) => {
                    const isEditing =
                      editingCell?.table === "balance_assets" &&
                      editingCell.row === row.key &&
                      editingCell.field === "amount";
                    const isSaving = savingKey === `balance_assets:${row.key}:amount`;
                    return (
                      <tr key={row.key} className="text-slate-200">
                        <td className="py-2.5 px-4">{row.label}</td>
                        <td
                          className="py-2 px-4 text-left tabular-nums font-mono cursor-pointer hover:bg-[#172A45]/90"
                          onClick={() => {
                            if (!isEditing) startEdit("balance_assets", row.key, "amount", row.amount);
                          }}
                          title="انقر للتعديل (Enter للحفظ، Escape للإلغاء)"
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
                              <span>{formatYER(row.amount)}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
                  {liabilityRows.map((row) => {
                    const isEditing =
                      editingCell?.table === "balance_liab" &&
                      editingCell.row === row.key &&
                      editingCell.field === "amount";
                    const isSaving = savingKey === `balance_liab:${row.key}:amount`;
                    return (
                      <tr key={row.key} className="text-slate-200">
                        <td className="py-2.5 px-4">{row.label}</td>
                        <td
                          className="py-2 px-4 text-left tabular-nums font-mono cursor-pointer hover:bg-[#172A45]/90"
                          onClick={() => {
                            if (!isEditing) startEdit("balance_liab", row.key, "amount", row.amount);
                          }}
                          title="انقر للتعديل (Enter للحفظ، Escape للإلغاء)"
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
                              <span>{formatYER(row.amount)}</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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

        {/* 3) جدول حساب الشركاء (2022) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Users className="w-4 h-4 shrink-0" />
              <span>3. حساب الشركاء (2022) — توزيع رأس المال بالتساوي</span>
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
                  <th className="py-2.5 px-4 font-bold">رأس المال</th>
                  <th className="py-2.5 px-4 font-bold">المسحوبات / السحب</th>
                  <th className="py-2.5 px-4 font-bold">السداد</th>
                  <th className="py-2.5 px-4 font-bold">الأرباح / الراتب</th>
                  <th className="py-2.5 px-4 font-bold">الصافي (له/عليه)</th>
                  <th className="py-2.5 px-4 font-bold print:hidden">كشف الحساب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {APPROVED_2022_PARTNERS.map((p) => {
                  const live = accountsMap[p.name];
                  const capital = live ? live.totals.capital : p.capital;
                  const withdrawals = live ? live.totals.withdrawals : p.withdrawals;
                  const repayments = live ? live.totals.repayments : p.repayments;
                  const profitsAndBal = live
                    ? live.totals.profits + live.totals.openingBalance
                    : p.openingShopBalance;
                  const netBalance = live ? live.totals.netBalance : p.approvedNetBalance;
                  const isSelected = selectedPartner === p.name;
                  return (
                    <tr
                      key={p.name}
                      className={isSelected ? "bg-[#172A45]" : "text-slate-200"}
                    >
                      <td className="py-3 px-4 font-bold text-white">
                        <div>{p.name}</div>
                        <div className="text-[11px] text-slate-400 font-normal">
                          {live?.accountName || p.accountName} ({live?.accountCode || p.accountCode})
                        </div>
                      </td>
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
                        {formatYER(profitsAndBal)}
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
                <tr className="bg-[#0A192F] font-black text-[#C9A227]">
                  <td className="py-3 px-4">الإجمالي</td>
                  <td className="py-3 px-4 tabular-nums font-mono">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.capital ?? p.capital),
                        0
                      )
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono text-rose-300">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.withdrawals ?? p.withdrawals),
                        0
                      )
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono text-sky-300">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.repayments ?? p.repayments),
                        0
                      )
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono text-amber-300">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce((s, p) => {
                        const live = accountsMap[p.name];
                        return s + (live ? live.totals.profits + live.totals.openingBalance : p.openingShopBalance);
                      }, 0)
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.netBalance ?? p.approvedNetBalance),
                        0
                      )
                    )}
                  </td>
                  <td className="print:hidden" />
                </tr>
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-[#0A192F]/80 border-t border-[#1E3A8A]/40 text-xs text-slate-300 space-y-1">
            <p>
              • مصدر الأرقام: يقرأ الجدول أعلاه مباشرة من <code className="font-mono text-[#C9A227]">partner_current_account_entries</code> عبر <code className="font-mono text-[#C9A227]">getPartnerCurrentAccount(activeSlug, partnerName, 2022)</code>.
            </p>
          </div>
        </section>

        {/* 4) كشف حساب تفصيلي (حساب جاري الشريك) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-[#C9A227]">
                4. كشف حساب تفصيلي — {activeAccount?.accountName || `${selectedPartner} - حساب جاري`}
              </h4>
              <p className="text-[11px] text-slate-300 mt-0.5">
                رمز الحساب: {activeAccount?.accountCode || activePartnerSpec?.accountCode || "—"} |{" "}
                المصدر: {activeAccount ? SOURCE_LABELS[activeAccount.source] : "جارٍ التحميل..."}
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
              {APPROVED_2022_PARTNERS.map((p) => (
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
            <>
              {/* بطاقات ملخص الشريك */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 p-4 bg-[#0A192F]/50 border-b border-[#1E3A8A]/40 text-xs">
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">رأس المال</div>
                  <div className="font-black text-emerald-300 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.capital)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">المسحوبات</div>
                  <div className="font-black text-rose-300 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.withdrawals)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">التحويلات</div>
                  <div className="font-black text-slate-200 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.transfers)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">السداد</div>
                  <div className="font-black text-sky-300 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.repayments)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">الأرباح / رصيد محل</div>
                  <div className="font-black text-amber-300 tabular-nums mt-0.5">
                    {formatYER(
                      activeAccount.totals.profits + activeAccount.totals.openingBalance
                    )}
                  </div>
                </div>
                <div className="bg-[#172A45] border border-[#C9A227]/60 rounded-xl p-3">
                  <div className="text-[#C9A227]">صافي الرصيد</div>
                  <div className="font-black text-white tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.netBalance)}{" "}
                    <span className="text-[10px] text-emerald-300">
                      {activeAccount.totals.netBalance >= 0 ? "له" : "عليه"}
                    </span>
                  </div>
                </div>
              </div>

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
                          لا توجد حركات مسجلة لهذا الشريك في سنة 2022.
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
                              title="انقر لتعديل التاريخ"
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
                                <span className="inline-flex items-center gap-1">
                                  {savingKey === `ledger:${line.id}:entry_date` && (
                                    <Loader2 className="w-3 h-3 animate-spin text-[#C9A227]" />
                                  )}
                                  <span>{line.entry_date}</span>
                                </span>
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
                              title="انقر لتعديل البيان"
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
                                <span className="inline-flex items-center gap-1">
                                  {savingKey === `ledger:${line.id}:description` && (
                                    <Loader2 className="w-3 h-3 animate-spin text-[#C9A227]" />
                                  )}
                                  <span>{line.description}</span>
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-slate-300">{line.counter_account}</td>
                            <td
                              className="py-2 px-4 text-left tabular-nums font-mono text-rose-300 cursor-pointer hover:bg-[#172A45]/80"
                              onClick={() => {
                                if (!isEditingDebit) startEdit("ledger", line.id, "debit", line.debit);
                              }}
                              title="انقر لتعديل المدين"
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
                                <span className="inline-flex items-center gap-1 justify-end">
                                  {savingKey === `ledger:${line.id}:debit` && (
                                    <Loader2 className="w-3 h-3 animate-spin text-[#C9A227]" />
                                  )}
                                  <span>{line.debit > 0 ? formatYER(line.debit) : "—"}</span>
                                </span>
                              )}
                            </td>
                            <td
                              className="py-2 px-4 text-left tabular-nums font-mono text-emerald-300 cursor-pointer hover:bg-[#172A45]/80"
                              onClick={() => {
                                if (!isEditingCredit) startEdit("ledger", line.id, "credit", line.credit);
                              }}
                              title="انقر لتعديل الدائن"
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
                                <span className="inline-flex items-center gap-1 justify-end">
                                  {savingKey === `ledger:${line.id}:credit` && (
                                    <Loader2 className="w-3 h-3 animate-spin text-[#C9A227]" />
                                  )}
                                  <span>{line.credit > 0 ? formatYER(line.credit) : "—"}</span>
                                </span>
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
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default PartnershipPosition2022View;
