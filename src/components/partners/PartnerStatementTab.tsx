import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Printer,
  FileSpreadsheet,
  Send,
  RefreshCw,
  AlertCircle,
  Search,
  ShieldCheck,
  Scale,
  Users,
  CheckCircle2,
  X,
  Save,
  Lock,
  AlertTriangle,
  Info,
  Wallet,
  Award,
} from "lucide-react";
import {
  Partner,
  PartnerContribution,
  ProfitDistribution,
  PartnerWithdrawal,
  CurrencyCode,
} from "../../types/erp";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  PartnershipPartner,
  PartnershipCapitalEntry,
  PartnershipWithdrawal,
  PartnershipProfitShare,
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
  formatPercent,
  isBadrPartnerName,
  BADR_PARTNERSHIP_DEBT,
  downloadPartnershipCsv,
} from "../../services/partnershipV2Service";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { universalPrint } from "../../utils/printHelper";

interface PartnerStatementTabProps {
  /** Legacy props kept optional for backward compatibility — intentionally ignored in favor of Supabase */
  partners?: Partner[];
  contributions?: PartnerContribution[];
  profitDistributions?: ProfitDistribution[];
  withdrawals?: PartnerWithdrawal[];
  displayCurrency?: CurrencyCode;
  selectedPartnerId?: string;
  activeSlug?: string;
}

type StatementEntryType = "CAPITAL" | "PROFIT" | "WITHDRAWAL";

interface StatementEntry {
  id: string;
  date: string;
  fiscalYear: number;
  type: StatementEntryType;
  typeLabel: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
}

const ENTRY_TYPE_LABELS: Record<string, string> = {
  founding: "مساهمة تأسيسية",
  cash: "مساهمة نقدية",
  prepaid_rent: "إيجار مدفوع مقدماً (حصة عينية)",
  in_kind: "مساهمة عينية",
  partner_loan: "قرض / دين للشريك",
};

const normalizePhone = (phone?: string | null): string =>
  String(phone || "").replace(/[^0-9]/g, "");

function formatExactAmount(value: number | null | undefined): string {
  if (value === null || value === undefined) return "0";
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  if (Object.is(num, -0) || num === 0) return "0";
  const isNeg = num < 0;
  let str = String(Math.abs(num));
  if (/[eE]/.test(str)) {
    const [coef, expStr] = str.toLowerCase().split("e");
    const exp = parseInt(expStr, 10);
    const [intP, fracP = ""] = coef.split(".");
    const digits = intP + fracP;
    const decPos = intP.length + exp;
    if (decPos <= 0) {
      str = `0.${"0".repeat(-decPos)}${digits}`;
    } else if (decPos >= digits.length) {
      str = `${digits}${"0".repeat(decPos - digits.length)}`;
    } else {
      str = `${digits.slice(0, decPos)}.${digits.slice(decPos)}`;
    }
  }
  const [intPart, fracPart] = str.split(".");
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const cleanFrac = fracPart ? fracPart.replace(/0+$/, "") : "";
  return `${isNeg ? "-" : ""}${cleanFrac ? `${groupedInt}.${cleanFrac}` : groupedInt}`;
}

function formatOfficialAmount(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  const scaled = Math.abs(num) * 100;
  if (Math.abs(scaled - Math.round(scaled)) > 0.001) {
    return formatExactAmount(num);
  }
  const fixed = Math.abs(num).toFixed(2);
  const [intPart, fracPart] = fixed.split(".");
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const sign = num < 0 ? "-" : "";
  return `${sign}${groupedInt}.${fracPart}`;
}

const BADR_SHOP_ADVANCES_DOC_KEY = "badr_shop_advances_memo";
const BADR_ADVANCE_YEARS = ["2022", "2023", "2024", "2025", "2026"] as const;
type BadrAdvanceYear = (typeof BADR_ADVANCE_YEARS)[number];
const BADR_SHOP_ADVANCES_INITIAL_VALUES: Record<BadrAdvanceYear, number> = {
  "2022": 780000,
  "2023": 450000,
  "2024": 430000,
  "2025": 0,
  "2026": 0,
};
const BADR_PREPAID_RENT_ANNUAL = 100000;
const BADR_PREPAID_RENT_YEARS = 6.5;
const BADR_PREPAID_RENT_APPROVED_AMOUNT = 650000;
interface BadrPrepaidRentStatementInfo {
  foundInDb: boolean;
  amount: number | null;
  fiscalYear: number | null;
  statementType: string | null;
  fieldKey: string | null;
}
type AdvancesLoadStatus = "idle" | "loading" | "found" | "empty" | "error";
interface BadrAdvanceRow {
  id: string;
  tenant_slug: string;
  doc_key: string;
  fields_data: unknown;
  version: number | null;
  updated_at?: string | null;
}
interface BackgroundSaveOutcome {
  status: "succeeded" | "failed" | "conflict";
  message: string;
}
const createEmptyAdvanceInputs = (): Record<BadrAdvanceYear, string> => ({
  "2022": "",
  "2023": "",
  "2024": "",
  "2025": "",
  "2026": "",
});
const createInitialAdvanceInputs = (): Record<BadrAdvanceYear, string> => ({
  "2022": String(BADR_SHOP_ADVANCES_INITIAL_VALUES["2022"]),
  "2023": String(BADR_SHOP_ADVANCES_INITIAL_VALUES["2023"]),
  "2024": String(BADR_SHOP_ADVANCES_INITIAL_VALUES["2024"]),
  "2025": String(BADR_SHOP_ADVANCES_INITIAL_VALUES["2025"]),
  "2026": String(BADR_SHOP_ADVANCES_INITIAL_VALUES["2026"]),
});
function parsePositiveIntVersion(raw: unknown): number | null {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 1 ? raw : null;
}
function formatRawValueForDisplay(raw: unknown): string {
  if (raw === undefined) return "(غير موجود)";
  if (raw === null) return "(null)";
  if (typeof raw === "string") {
    if (raw === "") return "(نص فارغ)";
    if (raw.trim() === "") return "(مسافات فارغة فقط)";
    return raw;
  }
  if (typeof raw === "number" || typeof raw === "boolean") return String(raw);
  try {
    const s = JSON.stringify(raw);
    return s.length > 400 ? `${s.slice(0, 400)}... (مقتطع)` : s;
  } catch {
    return String(raw);
  }
}
function stringifyRawPreview(raw: unknown): string {
  if (raw === undefined) return "undefined";
  if (raw === null) return "null";
  if (typeof raw === "string") return raw.length > 600 ? `${raw.slice(0, 600)}... (مقتطع)` : raw;
  try {
    const s = JSON.stringify(raw, null, 2);
    return s.length > 600 ? `${s.slice(0, 600)}... (مقتطع)` : s;
  } catch {
    return String(raw);
  }
}
function parseAdvanceAmount(raw: unknown): { valid: boolean; value: number; rawDisplay: string } {
  if (raw === undefined || raw === null) return { valid: false, value: 0, rawDisplay: "" };
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw >= 0
      ? { valid: true, value: raw, rawDisplay: String(raw) }
      : { valid: false, value: 0, rawDisplay: String(raw) };
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed === "") return { valid: false, value: 0, rawDisplay: "" };
    const normalized = trimmed.replace(/,/g, "");
    if (!/^\d+(\.\d+)?$/.test(normalized)) return { valid: false, value: 0, rawDisplay: raw };
    const num = Number(normalized);
    return Number.isFinite(num) && num >= 0
      ? { valid: true, value: num, rawDisplay: trimmed }
      : { valid: false, value: 0, rawDisplay: raw };
  }
  return { valid: false, value: 0, rawDisplay: formatRawValueForDisplay(raw) };
}
function extractRawFieldsMap(raw: unknown): { isValidObject: boolean; map: Record<string, unknown> } {
  return raw !== null && typeof raw === "object" && !Array.isArray(raw)
    ? { isValidObject: true, map: raw as Record<string, unknown> }
    : { isValidObject: false, map: {} };
}
function buildShopAdvancesMarkdown(
  partnerName: string,
  tenantSlug: string,
  values: Record<BadrAdvanceYear, number>,
  total: number
): string {
  const lines = BADR_ADVANCE_YEARS.map((y) => `| ${y} | ${formatYER(values[y])} |`).join("\n");
  return [
    "# مذكرة مستقلة: مقدمات على المحل",
    "",
    `- **الشريك:** ${partnerName}`,
    `- **المنشأة:** ${tenantSlug}`,
    "- **التصنيف المحاسبي:** مذكرة داخلية مستقلة غير مصنّفة كراتب أو مكافأة أو مسحوبات أو قرض أو رأس مال أو ربح، ولا تُرحّل لأي حساب محاسبي.",
    "",
    "| السنة | المبلغ (ر.ي) |",
    "| --- | --- |",
    lines,
    `| **الإجمالي** | **${formatYER(total)}** |`,
  ].join("\n");
}

type BadrRightsLoadStatus = "idle" | "loading" | "ready" | "error";
type RightFieldSource =
  | "both_match"
  | "fiscal_years"
  | "income_salary_expense"
  | "income_badr_salary"
  | "income_mgmt_amount"
  | "income_mgmt_fee"
  | "income_mgmt_fee_override"
  | "conflict"
  | "internal_conflict"
  | "missing";

interface BadrFiscalYearRow {
  id?: string | null;
  tenant_slug: string;
  fiscal_year: number;
  status?: string | null;
  salary_expense?: unknown;
  management_fee_percent?: unknown;
  management_fee_amount?: unknown;
  net_profit?: unknown;
}

interface BadrIncomeStatementRow {
  id?: string | null;
  tenant_slug: string;
  fiscal_year: number;
  statement_type: string;
  data?: unknown;
  updated_at?: string | null;
}

interface BadrCurrentAccountRightRow {
  id?: string | null;
  tenant_slug: string;
  partner_name?: string | null;
  fiscal_year: number;
  entry_date?: string | null;
  entry_type?: string | null;
  description?: string | null;
  counter_account?: string | null;
  debit?: unknown;
  credit?: unknown;
}

interface BadrAnnualRightsRow {
  fiscalYear: number;
  fyStatus: "open" | "closed" | null;
  isFyOnlyYear: boolean;
  fyOnlyUnapproved: boolean;
  hasDuplicateFy: boolean;
  hasDuplicateInc: boolean;
  salaryValue: number | null;
  fySalary: number | null;
  incSalary: number | null;
  incSalaryDetail: string;
  salarySource: RightFieldSource;
  salaryConflict: boolean;
  salaryInternalConflict: boolean;
  mgmtFeePercent: number | null;
  fyMgmtPercent: number | null;
  incMgmtPercent: number | null;
  mgmtFeePercentConflict: boolean;
  mgmtFeeAmount: number | null;
  fyMgmtAmount: number | null;
  incMgmtAmount: number | null;
  incMgmtDetail: string;
  mgmtFeeSource: RightFieldSource;
  mgmtFeeConflict: boolean;
  mgmtFeeInternalConflict: boolean;
  incUpdatedAt: string | null;
}

function parseStoredFiniteNumber(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim().replace(/,/g, "");
    if (trimmed === "") return null;
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}

function extractIncomeStatementRights(incMap: Record<string, unknown>): {
  salaryValue: number | null;
  salaryKey: RightFieldSource;
  salaryInternalConflict: boolean;
  salaryDetail: string;
  mgmtPercentValue: number | null;
  mgmtAmountValue: number | null;
  mgmtAmountKey: RightFieldSource;
  mgmtInternalConflict: boolean;
  mgmtDetail: string;
} {
  // Salary keys: PartnershipFinancialPositionView saves `salary_expense`; PartnershipPositionMultiYearView saves `badrSalary`.
  const snakeSalary = parseStoredFiniteNumber(incMap.salary_expense);
  const camelSalary = parseStoredFiniteNumber(incMap.badrSalary);
  let salaryValue: number | null = null;
  let salaryKey: RightFieldSource = "missing";
  let salaryInternalConflict = false;
  let salaryDetail = "";

  if (snakeSalary !== null && camelSalary !== null) {
    if (Math.abs(snakeSalary - camelSalary) > 0.01) {
      salaryInternalConflict = true;
      salaryKey = "internal_conflict";
      salaryDetail = `salary_expense=${formatYER(snakeSalary)} | badrSalary=${formatYER(camelSalary)}`;
    } else {
      salaryValue = snakeSalary;
      salaryKey = "income_salary_expense";
      salaryDetail = `salary_expense & badrSalary`;
    }
  } else if (snakeSalary !== null) {
    salaryValue = snakeSalary;
    salaryKey = "income_salary_expense";
    salaryDetail = "salary_expense";
  } else if (camelSalary !== null) {
    salaryValue = camelSalary;
    salaryKey = "income_badr_salary";
    salaryDetail = "badrSalary";
  }

  // Management fee keys: `management_fee_amount` (V2) vs `mgmtFee` / `mgmtFeeOverride` (MultiYear).
  const snakeAmt = parseStoredFiniteNumber(incMap.management_fee_amount);
  const camelFee = parseStoredFiniteNumber(incMap.mgmtFee);
  const camelOverride = parseStoredFiniteNumber(incMap.mgmtFeeOverride);
  const mgmtEntries: Array<{ key: RightFieldSource; label: string; val: number }> = [];
  if (snakeAmt !== null) mgmtEntries.push({ key: "income_mgmt_amount", label: "management_fee_amount", val: snakeAmt });
  if (camelOverride !== null) mgmtEntries.push({ key: "income_mgmt_fee_override", label: "mgmtFeeOverride", val: camelOverride });
  if (camelFee !== null) mgmtEntries.push({ key: "income_mgmt_fee", label: "mgmtFee", val: camelFee });

  let mgmtAmountValue: number | null = null;
  let mgmtAmountKey: RightFieldSource = "missing";
  let mgmtInternalConflict = false;
  let mgmtDetail = "";

  if (mgmtEntries.length > 0) {
    const first = mgmtEntries[0];
    const hasDiff = mgmtEntries.some((item) => Math.abs(item.val - first.val) > 0.01);
    if (hasDiff) {
      mgmtInternalConflict = true;
      mgmtAmountKey = "internal_conflict";
      mgmtDetail = mgmtEntries.map((item) => `${item.label}=${formatYER(item.val)}`).join(" | ");
    } else {
      mgmtAmountValue = first.val;
      mgmtAmountKey = first.key;
      mgmtDetail = mgmtEntries.map((item) => item.label).join(" & ");
    }
  }

  return {
    salaryValue,
    salaryKey,
    salaryInternalConflict,
    salaryDetail,
    mgmtPercentValue: parseStoredFiniteNumber(incMap.management_fee_percent),
    mgmtAmountValue,
    mgmtAmountKey,
    mgmtInternalConflict,
    mgmtDetail,
  };
}

function resolveRightField(
  fyVal: number | null,
  incVal: number | null,
  incSourceKey: RightFieldSource = "income_salary_expense",
  incInternalConflict = false
): { value: number | null; source: RightFieldSource; conflict: boolean } {
  if (incInternalConflict) {
    return { value: null, source: "internal_conflict", conflict: true };
  }
  if (fyVal !== null && incVal !== null) {
    if (Math.abs(fyVal - incVal) > 0.01) {
      return { value: null, source: "conflict", conflict: true };
    }
    return { value: fyVal, source: "both_match", conflict: false };
  }
  if (fyVal !== null) return { value: fyVal, source: "fiscal_years", conflict: false };
  if (incVal !== null) return { value: incVal, source: incSourceKey, conflict: false };
  return { value: null, source: "missing", conflict: false };
}

function getRightSourceLabel(source: RightFieldSource): string {
  switch (source) {
    case "both_match":
      return "السنوات المالية وقائمة الدخل (متطابق)";
    case "fiscal_years":
      return "partnership_fiscal_years";
    case "income_salary_expense":
      return "قائمة الدخل (salary_expense)";
    case "income_badr_salary":
      return "قائمة الدخل (badrSalary)";
    case "income_mgmt_amount":
      return "قائمة الدخل (management_fee_amount)";
    case "income_mgmt_fee":
      return "قائمة الدخل (mgmtFee)";
    case "income_mgmt_fee_override":
      return "قائمة الدخل (mgmtFeeOverride)";
    case "internal_conflict":
      return "تعارض داخل قائمة الدخل — لم يُجمع";
    case "conflict":
      return "تعارض بين الجدولين — لم يُجمع";
    default:
      return "غير مسجّل";
  }
}

function isBadrSalaryLedgerEntry(row: BadrCurrentAccountRightRow): boolean {
  const entryType = String(row.entry_type || "").trim().toUpperCase();
  if (entryType === "SALARY") return true;
  const desc = String(row.description || "").trim();
  if (!desc) return false;
  if (/بعد\s+الراتب|قبل\s+الراتب/.test(desc) && !/صرف\s+راتب|قيد\s+راتب|استحقاق\s+راتب|راتب\s+بدر/.test(desc)) {
    return false;
  }
  return /راتب|مرتب|رواتب|مرتبات|\bsalary\b/i.test(desc);
}

function isBadrBonusLedgerEntry(row: BadrCurrentAccountRightRow): boolean {
  const entryType = String(row.entry_type || "").trim().toUpperCase();
  if (entryType === "BONUS" || entryType === "MGMT_FEE" || entryType === "MANAGEMENT_FEE") return true;
  const desc = String(row.description || "").trim();
  if (!desc) return false;
  return /مكافأ|مكافآت|مكافاه|\bbonus\b|management\s+fee/i.test(desc);
}

export const PartnerStatementTab: React.FC<PartnerStatementTabProps> = ({
  selectedPartnerId: initialSelectedId,
  activeSlug,
}) => {
  const cleanSlug = useMemo(
    () => String(activeSlug || getActivePartnershipSlug()).trim().toLowerCase(),
    [activeSlug]
  );

  const [dbPartners, setDbPartners] = useState<PartnershipPartner[]>([]);
  const [selectedPartnerName, setSelectedPartnerName] = useState<string>("");
  const [capitalEntries, setCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [dbWithdrawals, setDbWithdrawals] = useState<PartnershipWithdrawal[]>([]);
  const [dbProfitShares, setDbProfitShares] = useState<PartnershipProfitShare[]>([]);

  const [loadingPartners, setLoadingPartners] = useState<boolean>(true);
  const [loadingLedger, setLoadingLedger] = useState<boolean>(false);
  const [errorState, setErrorState] = useState<{ slug: string; message: string } | null>(null);
  const visibleErrorMessage = errorState && errorState.slug === cleanSlug ? errorState.message : null;
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const [startDate, setStartDate] = useState<string>("2022-01-01");
  const [endDate, setEndDate] = useState<string>(() => {
    const nowYear = Math.max(new Date().getFullYear(), 2026);
    return `${nowYear}-12-31`;
  });
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [statementLayoutMode, setStatementLayoutMode] = useState<"official" | "detailed">("official");

  const [partnersLoadedSlug, setPartnersLoadedSlug] = useState<string | null>(null);
  const [ledgerLoadedKey, setLedgerLoadedKey] = useState<string | null>(null);
  const [advancesStatus, setAdvancesStatus] = useState<AdvancesLoadStatus>("idle");
  const [loadedOwnerKey, setLoadedOwnerKey] = useState<string>("");
  const [advanceInputs, setAdvanceInputs] = useState<Record<BadrAdvanceYear, string>>(createEmptyAdvanceInputs);
  const [rawFieldsData, setRawFieldsData] = useState<Record<string, unknown>>({});
  const [rawFieldsDataPreview, setRawFieldsDataPreview] = useState<string>("");
  const [extraFieldKeys, setExtraFieldKeys] = useState<string[]>([]);
  const [invalidAdvanceYears, setInvalidAdvanceYears] = useState<BadrAdvanceYear[]>([]);
  const [fieldsDataCorrupted, setFieldsDataCorrupted] = useState<boolean>(false);
  const [loadedRowHadDataIssues, setLoadedRowHadDataIssues] = useState<boolean>(false);
  const [confirmCorruptedOverwrite, setConfirmCorruptedOverwrite] = useState<boolean>(false);
  const [shopAdvancesDocId, setShopAdvancesDocId] = useState<string | null>(null);
  const [shopAdvancesVersion, setShopAdvancesVersion] = useState<number | null>(null);
  const [shopAdvancesUpdatedAt, setShopAdvancesUpdatedAt] = useState<string | null>(null);
  const [shopAdvancesDirty, setShopAdvancesDirty] = useState<boolean>(false);
  const [shopAdvancesError, setShopAdvancesError] = useState<string | null>(null);
  const [shopAdvancesNotice, setShopAdvancesNotice] = useState<string | null>(null);
  const [bgSaveNotice, setBgSaveNotice] = useState<string | null>(null);
  const [saveBlockedByConflict, setSaveBlockedByConflict] = useState<boolean>(false);
  const [savingOwnerKeys, setSavingOwnerKeys] = useState<Record<string, boolean>>({});

  const [badrRightsStatus, setBadrRightsStatus] = useState<BadrRightsLoadStatus>("idle");
  const [loadedRightsOwnerKey, setLoadedRightsOwnerKey] = useState<string>("");
  const [badrFyRows, setBadrFyRows] = useState<BadrFiscalYearRow[]>([]);
  const [badrIncRows, setBadrIncRows] = useState<BadrIncomeStatementRow[]>([]);
  const [badrPcaeRows, setBadrPcaeRows] = useState<BadrCurrentAccountRightRow[]>([]);
  const [badrPrepaidRentInfo, setBadrPrepaidRentInfo] = useState<BadrPrepaidRentStatementInfo | null>(null);
  const [badrBsError, setBadrBsError] = useState<string | null>(null);
  const [badrFyError, setBadrFyError] = useState<string | null>(null);
  const [badrIncError, setBadrIncError] = useState<string | null>(null);
  const [badrPcaeError, setBadrPcaeError] = useState<string | null>(null);

  const activeSlugRef = useRef<string>(cleanSlug);
  const partnersInFlightSlugRef = useRef<string>("");
  const partnersReqIdRef = useRef<number>(0);
  const ledgerInFlightKeyRef = useRef<string>("");
  const ledgerReqIdRef = useRef<number>(0);
  const advancesReqIdRef = useRef<number>(0);
  const badrRightsReqIdRef = useRef<number>(0);
  const activeOwnerKeyRef = useRef<string>("");
  const savingInFlightKeysRef = useRef<Set<string>>(new Set());
  const bgSaveOutcomeRef = useRef<Map<string, BackgroundSaveOutcome>>(new Map());
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Debounce search (250ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Auto-dismiss transient notice
  useEffect(() => {
    if (!noticeMessage) return;
    const timer = window.setTimeout(() => setNoticeMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  // Body scroll lock cleanup for print modal
  useEffect(() => {
    if (!isPrintModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
    };
  }, [isPrintModalOpen]);

  const tenantDetails = TenantIsolationService.getActiveTenantDetails(cleanSlug);
  const companyName = tenantDetails?.nameAr || "المنشأة النشطة";

  const loadPartners = useCallback(async () => {
    const reqSlug = cleanSlug;
    if (partnersInFlightSlugRef.current === reqSlug) return;
    const reqId = ++partnersReqIdRef.current;
    partnersInFlightSlugRef.current = reqSlug;
    setLoadingPartners(true);
    setErrorState((prev) => (prev && prev.slug === reqSlug ? null : prev));
    setPartnersLoadedSlug((prev) => (prev === reqSlug ? prev : null));

    try {
      const { data, error } = await sharedSupabaseClient
        .from("partnership_partners")
        .select("*")
        .eq("tenant_slug", reqSlug)
        .order("join_year", { ascending: true });

      if (error) {
        throw new Error(formatPartnershipError("تعذر جلب قائمة الشركاء من Supabase", error));
      }

      if (!isMountedRef.current || partnersReqIdRef.current !== reqId || activeSlugRef.current !== reqSlug) return;
      const rows = ((data || []) as PartnershipPartner[]).sort((a, b) => {
        if ((a.join_year || 0) !== (b.join_year || 0)) {
          return (a.join_year || 0) - (b.join_year || 0);
        }
        return Number(b.shares || 0) - Number(a.shares || 0);
      });
      setDbPartners(rows);
      setPartnersLoadedSlug(reqSlug);

      setSelectedPartnerName((prev) => {
        if (prev && rows.some((r) => r.name === prev)) return prev;
        if (initialSelectedId) {
          const byId = rows.find(
            (r) => String(r.id || "") === initialSelectedId || r.name === initialSelectedId
          );
          if (byId) return byId.name;
        }
        return rows[0]?.name || "";
      });
    } catch (err) {
      if (!isMountedRef.current || partnersReqIdRef.current !== reqId || activeSlugRef.current !== reqSlug) return;
      setErrorState({ slug: reqSlug, message: err instanceof Error ? err.message : String(err) });
      setDbPartners([]);
      setSelectedPartnerName("");
      setPartnersLoadedSlug(null);
    } finally {
      if (partnersInFlightSlugRef.current === reqSlug) partnersInFlightSlugRef.current = "";
      if (isMountedRef.current && partnersReqIdRef.current === reqId) setLoadingPartners(false);
    }
  }, [cleanSlug, initialSelectedId]);

  const loadPartnerLedger = useCallback(
    async (partnerName: string) => {
      const reqSlug = cleanSlug;
      if (!partnerName) {
        setCapitalEntries([]);
        setDbWithdrawals([]);
        setDbProfitShares([]);
        setLedgerLoadedKey(null);
        return;
      }
      const reqKey = `${reqSlug}::${partnerName}`;
      if (ledgerInFlightKeyRef.current === reqKey) return;
      const reqId = ++ledgerReqIdRef.current;
      ledgerInFlightKeyRef.current = reqKey;
      setLoadingLedger(true);
      setLedgerLoadedKey(null);
      setErrorState((prev) => (prev && prev.slug === reqSlug ? null : prev));

      try {
        const [capRes, wdrRes, profRes] = await Promise.all([
          sharedSupabaseClient
            .from("partnership_capital_entries")
            .select("*")
            .eq("tenant_slug", reqSlug)
            .eq("partner_name", partnerName)
            .order("fiscal_year", { ascending: true }),
          sharedSupabaseClient
            .from("partnership_withdrawals")
            .select("*")
            .eq("tenant_slug", reqSlug)
            .eq("partner_name", partnerName)
            .order("withdrawal_date", { ascending: true }),
          sharedSupabaseClient
            .from("partnership_profit_shares")
            .select("*")
            .eq("tenant_slug", reqSlug)
            .eq("partner_name", partnerName)
            .order("fiscal_year", { ascending: true }),
        ]);

        if (capRes.error) {
          throw new Error(formatPartnershipError("تعذر جلب حركات رأس المال للشريك", capRes.error));
        }
        if (wdrRes.error) {
          throw new Error(formatPartnershipError("تعذر جلب مسحوبات الشريك", wdrRes.error));
        }
        if (profRes.error) {
          throw new Error(formatPartnershipError("تعذر جلب حصص أرباح الشريك", profRes.error));
        }

        if (!isMountedRef.current || ledgerReqIdRef.current !== reqId || activeSlugRef.current !== reqSlug) return;
        setCapitalEntries((capRes.data || []) as PartnershipCapitalEntry[]);
        setDbWithdrawals((wdrRes.data || []) as PartnershipWithdrawal[]);
        setDbProfitShares((profRes.data || []) as PartnershipProfitShare[]);
        setLedgerLoadedKey(reqKey);
      } catch (err) {
        if (!isMountedRef.current || ledgerReqIdRef.current !== reqId || activeSlugRef.current !== reqSlug) return;
        setErrorState({ slug: reqSlug, message: err instanceof Error ? err.message : String(err) });
        setCapitalEntries([]);
        setDbWithdrawals([]);
        setDbProfitShares([]);
        setLedgerLoadedKey(null);
      } finally {
        if (ledgerInFlightKeyRef.current === reqKey) ledgerInFlightKeyRef.current = "";
        if (isMountedRef.current && ledgerReqIdRef.current === reqId) setLoadingLedger(false);
      }
    },
    [cleanSlug]
  );

  useEffect(() => {
    activeSlugRef.current = cleanSlug;
    partnersReqIdRef.current += 1;
    ledgerReqIdRef.current += 1;
    partnersInFlightSlugRef.current = "";
    ledgerInFlightKeyRef.current = "";
    setPartnersLoadedSlug(null);
    setLedgerLoadedKey(null);
    setDbPartners([]);
    setSelectedPartnerName("");
    setCapitalEntries([]);
    setDbWithdrawals([]);
    setDbProfitShares([]);
    setLoadingLedger(false);
    setErrorState(null);
    setIsPrintModalOpen(false);
  }, [cleanSlug]);

  useEffect(() => {
    void loadPartners();
  }, [loadPartners]);

  const isPartnersSynced = Boolean(cleanSlug && partnersLoadedSlug === cleanSlug);
  const visiblePartners = useMemo(
    () =>
      isPartnersSynced
        ? dbPartners.filter((p) => Boolean(p.tenant_slug) && String(p.tenant_slug).trim().toLowerCase() === cleanSlug)
        : [],
    [isPartnersSynced, dbPartners, cleanSlug]
  );

  useEffect(() => {
    if (!selectedPartnerName || !isPartnersSynced) return;
    void loadPartnerLedger(selectedPartnerName);
  }, [selectedPartnerName, isPartnersSynced, cleanSlug, loadPartnerLedger]);

  const totalShares = useMemo(
    () => visiblePartners.filter((p) => p.is_active !== false).reduce((sum, p) => sum + Number(p.shares || 0), 0),
    [visiblePartners]
  );
  const selectedPartner = useMemo(() => {
    if (!isPartnersSynced || !selectedPartnerName) return null;
    return visiblePartners.find((p) => p.name === selectedPartnerName) || null;
  }, [isPartnersSynced, visiblePartners, selectedPartnerName]);
  const selectedSharePercent = useMemo(() => {
    if (!selectedPartner || totalShares <= 0) return 0;
    return (Number(selectedPartner.shares || 0) / totalShares) * 100;
  }, [selectedPartner, totalShares]);

  const expectedLedgerKey = selectedPartner ? `${cleanSlug}::${selectedPartner.name}` : "";
  const isLedgerSynced = Boolean(isPartnersSynced && expectedLedgerKey && ledgerLoadedKey === expectedLedgerKey);
  const selectedPartnerNameTrimmed = selectedPartner ? String(selectedPartner.name).trim() : "";
  const visibleCapitalEntries = useMemo(
    () =>
      isLedgerSynced && selectedPartnerNameTrimmed
        ? capitalEntries.filter(
            (r) =>
              Boolean(r.tenant_slug) &&
              String(r.tenant_slug).trim().toLowerCase() === cleanSlug &&
              Boolean(r.partner_name) &&
              String(r.partner_name).trim() === selectedPartnerNameTrimmed
          )
        : [],
    [isLedgerSynced, capitalEntries, cleanSlug, selectedPartnerNameTrimmed]
  );
  const visibleWithdrawals = useMemo(
    () =>
      isLedgerSynced && selectedPartnerNameTrimmed
        ? dbWithdrawals.filter(
            (r) =>
              Boolean(r.tenant_slug) &&
              String(r.tenant_slug).trim().toLowerCase() === cleanSlug &&
              Boolean(r.partner_name) &&
              String(r.partner_name).trim() === selectedPartnerNameTrimmed
          )
        : [],
    [isLedgerSynced, dbWithdrawals, cleanSlug, selectedPartnerNameTrimmed]
  );
  const visibleProfitShares = useMemo(
    () =>
      isLedgerSynced && selectedPartnerNameTrimmed
        ? dbProfitShares.filter(
            (r) =>
              Boolean(r.tenant_slug) &&
              String(r.tenant_slug).trim().toLowerCase() === cleanSlug &&
              Boolean(r.partner_name) &&
              String(r.partner_name).trim() === selectedPartnerNameTrimmed
          )
        : [],
    [isLedgerSynced, dbProfitShares, cleanSlug, selectedPartnerNameTrimmed]
  );

  const verifiedBadrPartner = useMemo(
    () => (selectedPartner && isBadrPartnerName(selectedPartner.name) ? selectedPartner : null),
    [selectedPartner]
  );
  const currentOwnerKey = useMemo(
    () => (verifiedBadrPartner ? `${cleanSlug}::${String(verifiedBadrPartner.id ?? "no-id")}::${verifiedBadrPartner.name}` : ""),
    [cleanSlug, verifiedBadrPartner]
  );

  const loadShopAdvances = useCallback(async (targetSlug: string, targetOwnerKey: string) => {
    const reqId = ++advancesReqIdRef.current;
    setLoadedOwnerKey("");
    setAdvanceInputs(createEmptyAdvanceInputs());
    setRawFieldsData({});
    setRawFieldsDataPreview("");
    setExtraFieldKeys([]);
    setInvalidAdvanceYears([]);
    setFieldsDataCorrupted(false);
    setLoadedRowHadDataIssues(false);
    setConfirmCorruptedOverwrite(false);
    setShopAdvancesDocId(null);
    setShopAdvancesVersion(null);
    setShopAdvancesUpdatedAt(null);
    setShopAdvancesDirty(false);
    setShopAdvancesError(null);
    setShopAdvancesNotice(null);
    setBgSaveNotice(null);
    setSaveBlockedByConflict(false);
    setAdvancesStatus("loading");

    try {
      const { data, error } = await sharedSupabaseClient
        .from("partnership_legal_documents")
        .select("id, tenant_slug, doc_key, fields_data, version, updated_at")
        .eq("tenant_slug", targetSlug)
        .eq("doc_key", BADR_SHOP_ADVANCES_DOC_KEY);
      if (error) throw new Error(formatPartnershipError("تعذر قراءة سجل «مقدمات على المحل»", error));
      if (!isMountedRef.current || advancesReqIdRef.current !== reqId || activeOwnerKeyRef.current !== targetOwnerKey) return;
      if (!Array.isArray(data)) throw new Error("استجابة غير متوقعة عند قراءة سجل «مقدمات على المحل».");

      if (!savingInFlightKeysRef.current.has(targetOwnerKey)) {
        const note = bgSaveOutcomeRef.current.get(targetOwnerKey);
        if (note) {
          bgSaveOutcomeRef.current.delete(targetOwnerKey);
          setBgSaveNotice(note.message);
        }
      }
      if (data.length > 1) {
        setLoadedOwnerKey(targetOwnerKey);
        setAdvancesStatus("error");
        setShopAdvancesError(`تم رصد ${data.length} سجلات مكررة للمفتاح (${BADR_SHOP_ADVANCES_DOC_KEY}). تم إيقاف العرض والتعديل والحفظ.`);
        return;
      }
      if (data.length === 0) {
        setLoadedOwnerKey(targetOwnerKey);
        setAdvanceInputs(createInitialAdvanceInputs());
        setAdvancesStatus("empty");
        return;
      }

      const row = data[0] as BadrAdvanceRow;
      const parsedVersion = parsePositiveIntVersion(row.version);
      const extracted = extractRawFieldsMap(row.fields_data);
      const nextInputs = createEmptyAdvanceInputs();
      const nextInvalid: BadrAdvanceYear[] = [];
      const known = new Set<string>(BADR_ADVANCE_YEARS);
      const foundExtra = extracted.isValidObject ? Object.keys(extracted.map).filter((k) => !known.has(k)) : [];
      if (!extracted.isValidObject) {
        nextInvalid.push(...BADR_ADVANCE_YEARS);
      } else {
        for (const y of BADR_ADVANCE_YEARS) {
          const p = parseAdvanceAmount(extracted.map[y]);
          nextInputs[y] = p.rawDisplay;
          if (!p.valid) nextInvalid.push(y);
        }
      }
      const hasIssues = !extracted.isValidObject || nextInvalid.length > 0 || foundExtra.length > 0;
      setLoadedOwnerKey(targetOwnerKey);
      setAdvanceInputs(nextInputs);
      setRawFieldsData(extracted.map);
      setRawFieldsDataPreview(extracted.isValidObject ? "" : stringifyRawPreview(row.fields_data));
      setExtraFieldKeys(foundExtra);
      setInvalidAdvanceYears(nextInvalid);
      setFieldsDataCorrupted(!extracted.isValidObject);
      setLoadedRowHadDataIssues(hasIssues);
      setShopAdvancesDocId(row.id ? String(row.id) : null);
      setShopAdvancesVersion(parsedVersion);
      setShopAdvancesUpdatedAt(row.updated_at ? String(row.updated_at) : null);
      setAdvancesStatus("found");

      if (parsedVersion === null) {
        setShopAdvancesError("رقم الإصدار (version) في السجل المحفوظ غير صالح؛ تم تعطيل التعديل والحفظ.");
      } else if (!row.id) {
        setShopAdvancesError("معرّف السجل (id) غير صالح؛ تم تعطيل الحفظ.");
      } else if (!extracted.isValidObject) {
        setShopAdvancesError("بنية fields_data غير صالحة. عُرضت القيمة الخام أدناه دون استبدالها بافتراضيات.");
      } else if (nextInvalid.length > 0 || foundExtra.length > 0) {
        const parts: string[] = [];
        if (nextInvalid.length > 0) parts.push(`خانات ناقصة/غير صالحة: ${nextInvalid.join("، ")}`);
        if (foundExtra.length > 0) parts.push(`مفاتيح إضافية: ${foundExtra.join("، ")}`);
        setShopAdvancesError(`السجل يتطلب مراجعة قبل الحفظ (${parts.join(" | ")}).`);
      }
    } catch (err) {
      if (!isMountedRef.current || advancesReqIdRef.current !== reqId || activeOwnerKeyRef.current !== targetOwnerKey) return;
      setLoadedOwnerKey(targetOwnerKey);
      setAdvanceInputs(createEmptyAdvanceInputs());
      setAdvancesStatus("error");
      setShopAdvancesError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    activeOwnerKeyRef.current = currentOwnerKey;
    advancesReqIdRef.current += 1;
    setLoadedOwnerKey("");
    setAdvanceInputs(createEmptyAdvanceInputs());
    setRawFieldsData({});
    setRawFieldsDataPreview("");
    setExtraFieldKeys([]);
    setInvalidAdvanceYears([]);
    setFieldsDataCorrupted(false);
    setLoadedRowHadDataIssues(false);
    setConfirmCorruptedOverwrite(false);
    setShopAdvancesDocId(null);
    setShopAdvancesVersion(null);
    setShopAdvancesUpdatedAt(null);
    setShopAdvancesDirty(false);
    setShopAdvancesError(null);
    setShopAdvancesNotice(null);
    setBgSaveNotice(null);
    setSaveBlockedByConflict(false);
    if (!currentOwnerKey) {
      setAdvancesStatus("idle");
      return;
    }
    void loadShopAdvances(cleanSlug, currentOwnerKey);
  }, [currentOwnerKey, cleanSlug, loadShopAdvances]);

  const loadBadrRights = useCallback(async (targetSlug: string, targetOwnerKey: string, targetPartnerName: string) => {
    const reqId = ++badrRightsReqIdRef.current;
    setLoadedRightsOwnerKey("");
    setBadrFyRows([]);
    setBadrIncRows([]);
    setBadrPcaeRows([]);
    setBadrPrepaidRentInfo(null);
    setBadrBsError(null);
    setBadrFyError(null);
    setBadrIncError(null);
    setBadrPcaeError(null);
    setBadrRightsStatus("loading");

    const [fySettled, incSettled, pcaeSettled, bsSettled] = await Promise.allSettled([
      sharedSupabaseClient
        .from("partnership_fiscal_years")
        .select("id, tenant_slug, fiscal_year, status, salary_expense, management_fee_percent, management_fee_amount, net_profit")
        .eq("tenant_slug", targetSlug)
        .order("fiscal_year", { ascending: true }),
      sharedSupabaseClient
        .from("partnership_financial_statements")
        .select("id, tenant_slug, fiscal_year, statement_type, data, updated_at")
        .eq("tenant_slug", targetSlug)
        .eq("statement_type", "income")
        .order("fiscal_year", { ascending: true }),
      sharedSupabaseClient
        .from("partner_current_account_entries")
        .select("id, tenant_slug, partner_name, fiscal_year, entry_date, entry_type, description, counter_account, debit, credit")
        .eq("tenant_slug", targetSlug)
        .eq("partner_name", targetPartnerName)
        .order("entry_date", { ascending: true }),
      sharedSupabaseClient
        .from("partnership_financial_statements")
        .select("id, tenant_slug, fiscal_year, statement_type, data")
        .eq("tenant_slug", targetSlug)
        .in("statement_type", ["balance_sheet", "financial_position"])
        .order("fiscal_year", { ascending: false }),
    ]);

    if (!isMountedRef.current || badrRightsReqIdRef.current !== reqId || activeOwnerKeyRef.current !== targetOwnerKey) {
      return;
    }

    let fyErrMsg: string | null = null;
    let incErrMsg: string | null = null;
    let pcaeErrMsg: string | null = null;
    let bsErrMsg: string | null = null;
    let nextFy: BadrFiscalYearRow[] = [];
    let nextInc: BadrIncomeStatementRow[] = [];
    let nextPcae: BadrCurrentAccountRightRow[] = [];
    let nextPrepaidInfo: BadrPrepaidRentStatementInfo = {
      foundInDb: false,
      amount: null,
      fiscalYear: null,
      statementType: null,
      fieldKey: null,
    };

    if (fySettled.status === "rejected") {
      fyErrMsg = `تعذر قراءة السنوات المالية: ${fySettled.reason instanceof Error ? fySettled.reason.message : String(fySettled.reason)}`;
    } else if (fySettled.value.error) {
      fyErrMsg = formatPartnershipError("تعذر قراءة السنوات المالية (partnership_fiscal_years)", fySettled.value.error);
    } else if (!Array.isArray(fySettled.value.data)) {
      fyErrMsg = "استجابة غير متوقعة عند قراءة partnership_fiscal_years.";
    } else {
      nextFy = (fySettled.value.data as BadrFiscalYearRow[]).filter(
        (r) => Boolean(r.tenant_slug) && String(r.tenant_slug).trim().toLowerCase() === targetSlug
      );
    }

    if (incSettled.status === "rejected") {
      incErrMsg = `تعذر قراءة قائمة الدخل: ${incSettled.reason instanceof Error ? incSettled.reason.message : String(incSettled.reason)}`;
    } else if (incSettled.value.error) {
      incErrMsg = formatPartnershipError("تعذر قراءة قائمة الدخل (partnership_financial_statements)", incSettled.value.error);
    } else if (!Array.isArray(incSettled.value.data)) {
      incErrMsg = "استجابة غير متوقعة عند قراءة partnership_financial_statements.";
    } else {
      nextInc = (incSettled.value.data as BadrIncomeStatementRow[]).filter(
        (r) => Boolean(r.tenant_slug) && String(r.tenant_slug).trim().toLowerCase() === targetSlug
      );
    }

    if (pcaeSettled.status === "rejected") {
      pcaeErrMsg = `تعذر قراءة حركات جاري الشريك: ${pcaeSettled.reason instanceof Error ? pcaeSettled.reason.message : String(pcaeSettled.reason)}`;
    } else if (pcaeSettled.value.error) {
      pcaeErrMsg = formatPartnershipError("تعذر قراءة مكافآت/مرتبات جاري الشريك (partner_current_account_entries)", pcaeSettled.value.error);
    } else if (!Array.isArray(pcaeSettled.value.data)) {
      pcaeErrMsg = "استجابة غير متوقعة عند قراءة partner_current_account_entries.";
    } else {
      const targetNameTrimmed = targetPartnerName.trim();
      nextPcae = (pcaeSettled.value.data as BadrCurrentAccountRightRow[]).filter(
        (r) =>
          Boolean(r.tenant_slug) &&
          String(r.tenant_slug).trim().toLowerCase() === targetSlug &&
          Boolean(r.partner_name) &&
          String(r.partner_name).trim() === targetNameTrimmed
      );
    }

    if (bsSettled.status === "rejected") {
      bsErrMsg = `تعذر فحص الإيجارات المقدمة في القوائم المالية: ${bsSettled.reason instanceof Error ? bsSettled.reason.message : String(bsSettled.reason)}`;
    } else if (bsSettled.value.error) {
      bsErrMsg = formatPartnershipError("تعذر فحص الإيجارات المقدمة في القوائم المالية", bsSettled.value.error);
    } else if (Array.isArray(bsSettled.value.data)) {
      const bsRows = (bsSettled.value.data as BadrIncomeStatementRow[]).filter(
        (r) => Boolean(r.tenant_slug) && String(r.tenant_slug).trim().toLowerCase() === targetSlug
      );
      const prepaidKeys = ["prepaidRent", "prepaid_rent", "badr_debt"] as const;
      for (const row of bsRows) {
        const extracted = extractRawFieldsMap(row.data);
        if (!extracted.isValidObject) continue;
        let matched = false;
        for (const key of prepaidKeys) {
          const val = parseStoredFiniteNumber(extracted.map[key]);
          if (val !== null && (key !== "badr_debt" || val > 0)) {
            nextPrepaidInfo = {
              foundInDb: true,
              amount: val,
              fiscalYear: Number.isInteger(Number(row.fiscal_year)) ? Number(row.fiscal_year) : null,
              statementType: String(row.statement_type || ""),
              fieldKey: key,
            };
            matched = true;
            break;
          }
        }
        if (matched) break;
      }
    }

    setLoadedRightsOwnerKey(targetOwnerKey);
    setBadrFyRows(nextFy);
    setBadrIncRows(nextInc);
    setBadrPcaeRows(nextPcae);
    setBadrPrepaidRentInfo(nextPrepaidInfo);
    setBadrBsError(bsErrMsg);
    setBadrFyError(fyErrMsg);
    setBadrIncError(incErrMsg);
    setBadrPcaeError(pcaeErrMsg);

    if (fyErrMsg && incErrMsg && pcaeErrMsg) {
      setBadrRightsStatus("error");
    } else {
      setBadrRightsStatus("ready");
    }
  }, []);

  useEffect(() => {
    badrRightsReqIdRef.current += 1;
    setLoadedRightsOwnerKey("");
    setBadrFyRows([]);
    setBadrIncRows([]);
    setBadrPcaeRows([]);
    setBadrPrepaidRentInfo(null);
    setBadrBsError(null);
    setBadrFyError(null);
    setBadrIncError(null);
    setBadrPcaeError(null);
    if (!currentOwnerKey || !verifiedBadrPartner) {
      setBadrRightsStatus("idle");
      return;
    }
    void loadBadrRights(cleanSlug, currentOwnerKey, verifiedBadrPartner.name);
  }, [currentOwnerKey, verifiedBadrPartner, cleanSlug, loadBadrRights]);

  const isBadrRightsSynced = Boolean(
    currentOwnerKey && verifiedBadrPartner && loadedRightsOwnerKey === currentOwnerKey
  );

  const {
    badrAnnualRightsRows,
    badrSalaryLedgerEntries,
    badrBonusLedgerEntries,
    badrRightsSummary,
  } = useMemo(() => {
    if (!isBadrRightsSynced || !cleanSlug) {
      return {
        badrAnnualRightsRows: [] as BadrAnnualRightsRow[],
        badrSalaryLedgerEntries: [] as BadrCurrentAccountRightRow[],
        badrBonusLedgerEntries: [] as BadrCurrentAccountRightRow[],
        badrRightsSummary: {
          recordedSalaryYears: 0,
          totalRecordedSalaries: 0,
          approvedSalaryYears: 0,
          approvedSalariesTotal: 0,
          unapprovedSalaryYears: 0,
          unapprovedSalariesTotal: 0,
          salaryConflictCount: 0,
          recordedMgmtFeeYears: 0,
          totalRecordedMgmtFees: 0,
          approvedMgmtFeeYears: 0,
          approvedMgmtFeesTotal: 0,
          unapprovedMgmtFeeYears: 0,
          unapprovedMgmtFeesTotal: 0,
          mgmtFeeConflictCount: 0,
          totalSalaryLedgerNet: 0,
          totalBonusLedgerNet: 0,
          anyDuplicateYears: false,
        },
      };
    }

    const fyByYear = new Map<number, BadrFiscalYearRow[]>();
    for (const r of badrFyRows) {
      if (!r.tenant_slug || String(r.tenant_slug).trim().toLowerCase() !== cleanSlug) continue;
      const yr = Number(r.fiscal_year);
      if (!Number.isInteger(yr) || yr <= 0) continue;
      const arr = fyByYear.get(yr) || [];
      arr.push(r);
      fyByYear.set(yr, arr);
    }

    const incByYear = new Map<number, BadrIncomeStatementRow[]>();
    for (const r of badrIncRows) {
      if (!r.tenant_slug || String(r.tenant_slug).trim().toLowerCase() !== cleanSlug) continue;
      const yr = Number(r.fiscal_year);
      if (!Number.isInteger(yr) || yr <= 0) continue;
      const arr = incByYear.get(yr) || [];
      arr.push(r);
      incByYear.set(yr, arr);
    }

    const fyOnlyYearsSet = new Set<number>([2025, 2026]);
    const allYears = Array.from(
      new Set<number>([
        ...fyByYear.keys(),
        ...Array.from(incByYear.keys()).filter((y) => !fyOnlyYearsSet.has(y)),
      ])
    ).sort((a, b) => a - b);

    const rows: BadrAnnualRightsRow[] = [];
    let recordedSalaryYears = 0;
    let totalRecordedSalaries = 0;
    let approvedSalaryYears = 0;
    let approvedSalariesTotal = 0;
    let unapprovedSalaryYears = 0;
    let unapprovedSalariesTotal = 0;
    let salaryConflictCount = 0;
    let recordedMgmtFeeYears = 0;
    let totalRecordedMgmtFees = 0;
    let approvedMgmtFeeYears = 0;
    let approvedMgmtFeesTotal = 0;
    let unapprovedMgmtFeeYears = 0;
    let unapprovedMgmtFeesTotal = 0;
    let mgmtFeeConflictCount = 0;
    let anyDuplicateYears = false;

    for (const yr of allYears) {
      const isFyOnlyYear = fyOnlyYearsSet.has(yr);
      const fyList = fyByYear.get(yr) || [];
      const incList = isFyOnlyYear ? [] : incByYear.get(yr) || [];
      const hasDuplicateFy = fyList.length > 1;
      const hasDuplicateInc = incList.length > 1;
      if (hasDuplicateFy || hasDuplicateInc) anyDuplicateYears = true;

      const fy = fyList.length === 1 ? fyList[0] : null;
      const inc = !isFyOnlyYear && incList.length === 1 ? incList[0] : null;
      const incExtracted = extractRawFieldsMap(inc?.data);
      const incMap = incExtracted.isValidObject ? incExtracted.map : {};
      const incRights = extractIncomeStatementRights(incMap);

      const fySalary = fy ? parseStoredFiniteNumber(fy.salary_expense) : null;
      const incSalary = inc ? incRights.salaryValue : null;
      const salaryResolved = isFyOnlyYear
        ? resolveRightField(fySalary, null, "fiscal_years", false)
        : resolveRightField(
            fySalary,
            incSalary,
            incRights.salaryKey,
            Boolean(inc && incRights.salaryInternalConflict)
          );

      const fyMgmtPercent = fy ? parseStoredFiniteNumber(fy.management_fee_percent) : null;
      const incMgmtPercent = inc ? incRights.mgmtPercentValue : null;
      const pctResolved = isFyOnlyYear
        ? resolveRightField(fyMgmtPercent, null, "fiscal_years", false)
        : resolveRightField(fyMgmtPercent, incMgmtPercent, "income_mgmt_amount", false);

      const fyMgmtAmount = fy ? parseStoredFiniteNumber(fy.management_fee_amount) : null;
      const incMgmtAmount = inc ? incRights.mgmtAmountValue : null;
      const mgmtResolved = isFyOnlyYear
        ? resolveRightField(fyMgmtAmount, null, "fiscal_years", false)
        : resolveRightField(
            fyMgmtAmount,
            incMgmtAmount,
            incRights.mgmtAmountKey,
            Boolean(inc && incRights.mgmtInternalConflict)
          );

      const fyStatusValue: "open" | "closed" | null =
        fy?.status === "closed" ? "closed" : fy?.status === "open" ? "open" : null;
      const fyOnlyUnapproved = isFyOnlyYear && fyStatusValue !== "closed";

      if (!hasDuplicateFy && !hasDuplicateInc) {
        if (salaryResolved.conflict) {
          salaryConflictCount += 1;
        } else if (salaryResolved.value !== null) {
          recordedSalaryYears += 1;
          totalRecordedSalaries += salaryResolved.value;
          if (fyOnlyUnapproved) {
            unapprovedSalaryYears += 1;
            unapprovedSalariesTotal += salaryResolved.value;
          } else {
            approvedSalaryYears += 1;
            approvedSalariesTotal += salaryResolved.value;
          }
        }

        if (mgmtResolved.conflict) {
          mgmtFeeConflictCount += 1;
        } else if (mgmtResolved.value !== null) {
          recordedMgmtFeeYears += 1;
          totalRecordedMgmtFees += mgmtResolved.value;
          if (fyOnlyUnapproved) {
            unapprovedMgmtFeeYears += 1;
            unapprovedMgmtFeesTotal += mgmtResolved.value;
          } else {
            approvedMgmtFeeYears += 1;
            approvedMgmtFeesTotal += mgmtResolved.value;
          }
        }
      }

      rows.push({
        fiscalYear: yr,
        fyStatus: fyStatusValue,
        isFyOnlyYear,
        fyOnlyUnapproved,
        hasDuplicateFy,
        hasDuplicateInc,
        salaryValue: hasDuplicateFy || hasDuplicateInc ? null : salaryResolved.value,
        fySalary,
        incSalary,
        incSalaryDetail: inc ? incRights.salaryDetail : "",
        salarySource: salaryResolved.source,
        salaryConflict: salaryResolved.conflict,
        salaryInternalConflict: Boolean(inc && incRights.salaryInternalConflict),
        mgmtFeePercent: hasDuplicateFy || hasDuplicateInc ? null : pctResolved.value,
        fyMgmtPercent,
        incMgmtPercent,
        mgmtFeePercentConflict: pctResolved.conflict,
        mgmtFeeAmount: hasDuplicateFy || hasDuplicateInc ? null : mgmtResolved.value,
        fyMgmtAmount,
        incMgmtAmount,
        incMgmtDetail: inc ? incRights.mgmtDetail : "",
        mgmtFeeSource: mgmtResolved.source,
        mgmtFeeConflict: mgmtResolved.conflict,
        mgmtFeeInternalConflict: Boolean(inc && incRights.mgmtInternalConflict),
        incUpdatedAt: inc?.updated_at ? String(inc.updated_at) : null,
      });
    }

    const activePartnerTrimmed = verifiedBadrPartner ? verifiedBadrPartner.name.trim() : "";
    const strictPcae = badrPcaeRows.filter(
      (r) =>
        Boolean(r.tenant_slug) &&
        String(r.tenant_slug).trim().toLowerCase() === cleanSlug &&
        Boolean(r.partner_name) &&
        String(r.partner_name).trim() === activePartnerTrimmed
    );
    const salaryLedger = strictPcae.filter((r) => isBadrSalaryLedgerEntry(r));
    const bonusLedger = strictPcae.filter((r) => isBadrBonusLedgerEntry(r));

    const totalSalaryLedgerNet = salaryLedger.reduce(
      (s, r) => s + (parseStoredFiniteNumber(r.credit) ?? 0) - (parseStoredFiniteNumber(r.debit) ?? 0),
      0
    );
    const totalBonusLedgerNet = bonusLedger.reduce(
      (s, r) => s + (parseStoredFiniteNumber(r.credit) ?? 0) - (parseStoredFiniteNumber(r.debit) ?? 0),
      0
    );

    return {
      badrAnnualRightsRows: rows,
      badrSalaryLedgerEntries: salaryLedger,
      badrBonusLedgerEntries: bonusLedger,
      badrRightsSummary: {
        recordedSalaryYears,
        totalRecordedSalaries,
        approvedSalaryYears,
        approvedSalariesTotal,
        unapprovedSalaryYears,
        unapprovedSalariesTotal,
        salaryConflictCount,
        recordedMgmtFeeYears,
        totalRecordedMgmtFees,
        approvedMgmtFeeYears,
        approvedMgmtFeesTotal,
        unapprovedMgmtFeeYears,
        unapprovedMgmtFeesTotal,
        mgmtFeeConflictCount,
        totalSalaryLedgerNet,
        totalBonusLedgerNet,
        anyDuplicateYears,
      },
    };
  }, [isBadrRightsSynced, cleanSlug, verifiedBadrPartner, badrFyRows, badrIncRows, badrPcaeRows]);

  const isAdvancesOwnerSynced = Boolean(currentOwnerKey && verifiedBadrPartner && loadedOwnerKey === currentOwnerKey);
  const isSavingCurrentOwner = Boolean(currentOwnerKey && savingOwnerKeys[currentOwnerKey]);
  const currentInputValidation = useMemo(() => {
    const invalidYears: BadrAdvanceYear[] = [];
    const parsedValues: Record<BadrAdvanceYear, number> = { "2022": 0, "2023": 0, "2024": 0, "2025": 0, "2026": 0 };
    let total = 0;
    for (const y of BADR_ADVANCE_YEARS) {
      const r = parseAdvanceAmount(advanceInputs[y]);
      if (!r.valid) invalidYears.push(y);
      else {
        parsedValues[y] = r.value;
        total += r.value;
      }
    }
    return { allValid: invalidYears.length === 0, invalidYears, parsedValues, total };
  }, [advanceInputs]);

  const isRowMetadataValidForEdit =
    advancesStatus === "empty" || (advancesStatus === "found" && Boolean(shopAdvancesDocId) && shopAdvancesVersion !== null);
  const canEditAdvances = isAdvancesOwnerSynced && !isSavingCurrentOwner && !saveBlockedByConflict && isRowMetadataValidForEdit;
  const canSaveShopAdvances =
    canEditAdvances && currentInputValidation.allValid && (!loadedRowHadDataIssues || confirmCorruptedOverwrite);

  const handleAdvanceInputChange = (year: BadrAdvanceYear, nextValue: string) => {
    if (!canEditAdvances) return;
    setAdvanceInputs((prev) => ({ ...prev, [year]: nextValue }));
    setShopAdvancesDirty(true);
    setConfirmCorruptedOverwrite(false);
    setShopAdvancesNotice(null);
  };

  const handleSaveShopAdvances = useCallback(async () => {
    if (!verifiedBadrPartner || !currentOwnerKey || loadedOwnerKey !== currentOwnerKey || saveBlockedByConflict) return;
    if (advancesStatus !== "empty" && advancesStatus !== "found") return;
    if (!currentInputValidation.allValid) {
      setShopAdvancesError(`أدخل أرقاماً صحيحة غير سالبة لجميع السنوات: ${currentInputValidation.invalidYears.join("، ")}.`);
      return;
    }
    if (loadedRowHadDataIssues && !confirmCorruptedOverwrite) {
      setShopAdvancesError("يجب مراجعة القيم الأصلية والمفاتيح الإضافية وتفعيل مربع التأكيد قبل الحفظ.");
      return;
    }
    if (advancesStatus === "found" && (!shopAdvancesDocId || shopAdvancesVersion === null)) {
      setShopAdvancesError("بيانات السجل المحفوظ غير صالحة للتحديث المشروط.");
      return;
    }

    const targetOwnerKey = currentOwnerKey;
    const targetSlug = cleanSlug;
    const targetPartnerName = verifiedBadrPartner.name;
    const reqIdAtStart = advancesReqIdRef.current;
    const statusAtStart = advancesStatus;
    const expectedIdAtStart = shopAdvancesDocId;
    const expectedVersionAtStart = shopAdvancesVersion;

    if (savingInFlightKeysRef.current.has(targetOwnerKey)) return;
    savingInFlightKeysRef.current.add(targetOwnerKey);
    setSavingOwnerKeys((prev) => (prev[targetOwnerKey] ? prev : { ...prev, [targetOwnerKey]: true }));
    setShopAdvancesError(null);
    setShopAdvancesNotice(null);
    setBgSaveNotice(null);

    const fieldsPayload: Record<string, string> = {
      "2022": String(currentInputValidation.parsedValues["2022"]),
      "2023": String(currentInputValidation.parsedValues["2023"]),
      "2024": String(currentInputValidation.parsedValues["2024"]),
      "2025": String(currentInputValidation.parsedValues["2025"]),
      "2026": String(currentInputValidation.parsedValues["2026"]),
    };
    const contentMd = buildShopAdvancesMarkdown(
      targetPartnerName,
      targetSlug,
      currentInputValidation.parsedValues,
      currentInputValidation.total
    );
    const nowIso = new Date().toISOString();
    const memoTitle = "مذكرة مقدمات على المحل — بدر";
    const memoNotes = "سجل مذكرة داخلية مستقل لمقدمات على المحل — لا يؤثر على الراتب أو الأرباح أو المسحوبات أو القروض أو القيود.";

    const isStillExactRequest = () =>
      isMountedRef.current && activeOwnerKeyRef.current === targetOwnerKey && advancesReqIdRef.current === reqIdAtStart;
    const recordDetachedOutcome = (status: BackgroundSaveOutcome["status"], message: string) => {
      if (!isMountedRef.current) return;
      if (activeOwnerKeyRef.current === targetOwnerKey) {
        setBgSaveNotice(message);
        if (status === "succeeded" || status === "conflict") setSaveBlockedByConflict(true);
      } else {
        bgSaveOutcomeRef.current.set(targetOwnerKey, { status, message });
      }
    };

    try {
      const { data: liveRows, error: preErr } = await sharedSupabaseClient
        .from("partnership_legal_documents")
        .select("id, version, updated_at")
        .eq("tenant_slug", targetSlug)
        .eq("doc_key", BADR_SHOP_ADVANCES_DOC_KEY);
      if (preErr) throw new Error(formatPartnershipError("تعذر فحص ما قبل الحفظ", preErr));
      if (!Array.isArray(liveRows)) throw new Error("استجابة غير متوقعة أثناء فحص ما قبل الحفظ.");

      if (liveRows.length > 1) {
        if (isStillExactRequest()) {
          setSaveBlockedByConflict(true);
          setShopAdvancesError(`تم رصد ${liveRows.length} سجلات مكررة. أُوقف الحفظ لحماية البيانات.`);
        } else {
          recordDetachedOutcome("conflict", "انتهت عملية حفظ سابقة بتعارض (سجلات مكررة) — أعد التحميل.");
        }
        return;
      }

      if (statusAtStart === "empty") {
        // NOTE: Pre-write SELECT does NOT prevent concurrent cross-session INSERT races.
        if (liveRows.length === 1) {
          if (isStillExactRequest()) {
            setSaveBlockedByConflict(true);
            setShopAdvancesError("وُجد سجل أُنشئ من جلسة أخرى بعد فتح المسودة. أُوقف الحفظ ولم يُحدَّث السجل؛ أعد التحميل.");
          } else {
            recordDetachedOutcome("conflict", "توقفت عملية حفظ سابقة لظهور سجل جديد — أعد التحميل.");
          }
          return;
        }
        const { data: insRows, error: insErr } = await sharedSupabaseClient
          .from("partnership_legal_documents")
          .insert({
            tenant_slug: targetSlug,
            doc_key: BADR_SHOP_ADVANCES_DOC_KEY,
            title: memoTitle,
            category: "القوائم",
            status: "draft",
            content_md: contentMd,
            notes: memoNotes,
            fields_data: fieldsPayload,
            version: 1,
            updated_at: nowIso,
          })
          .select("id, version, updated_at");
        if (insErr) throw new Error(formatPartnershipError("تعذر حفظ «مقدمات على المحل»", insErr));
        if (!Array.isArray(insRows) || insRows.length !== 1) throw new Error("لم يُرجِع الإدخال صفاً واحداً؛ أعد التحميل للتحقق.");
        if (!isStillExactRequest()) {
          recordDetachedOutcome("succeeded", "اكتمل إدخال جديد سابق بعد انتقالك — أعد التحميل قبل أي حفظ جديد.");
          return;
        }
        const inserted = insRows[0] as { id?: string; version?: number; updated_at?: string };
        setShopAdvancesDocId(inserted.id ? String(inserted.id) : null);
        setShopAdvancesVersion(parsePositiveIntVersion(inserted.version));
        setShopAdvancesUpdatedAt(inserted.updated_at ? String(inserted.updated_at) : nowIso);
        setRawFieldsData(fieldsPayload);
        setRawFieldsDataPreview("");
        setExtraFieldKeys([]);
        setInvalidAdvanceYears([]);
        setFieldsDataCorrupted(false);
        setLoadedRowHadDataIssues(false);
        setConfirmCorruptedOverwrite(false);
        setShopAdvancesDirty(false);
        setSaveBlockedByConflict(false);
        setAdvancesStatus("found");
        setShopAdvancesNotice("تم حفظ مذكرة «مقدمات على المحل» (الإصدار الأول).");
        return;
      }

      if (liveRows.length === 0) {
        if (isStillExactRequest()) {
          setSaveBlockedByConflict(true);
          setShopAdvancesError("السجل لم يعد موجوداً في قاعدة البيانات؛ أُوقف الحفظ دون إنشاء بديل.");
        } else {
          recordDetachedOutcome("conflict", "توقفت عملية حفظ سابقة لحذف السجل — أعد التحميل.");
        }
        return;
      }
      const liveRow = liveRows[0] as { id?: string; version?: number };
      if (String(liveRow.id || "") !== expectedIdAtStart || parsePositiveIntVersion(liveRow.version) !== expectedVersionAtStart) {
        if (isStillExactRequest()) {
          setSaveBlockedByConflict(true);
          setShopAdvancesError("تعدّل السجل من جلسة أخرى. أُوقف الحفظ وبقيت مدخلاتك معروضة؛ أعد التحميل للمقارنة.");
        } else {
          recordDetachedOutcome("conflict", "توقفت عملية حفظ سابقة لتعارض إصدار — أعد التحميل.");
        }
        return;
      }

      const nextVersion = (expectedVersionAtStart as number) + 1;
      const { data: updRows, error: updErr } = await sharedSupabaseClient
        .from("partnership_legal_documents")
        .update({
          title: memoTitle,
          category: "القوائم",
          status: "draft",
          content_md: contentMd,
          notes: memoNotes,
          fields_data: fieldsPayload,
          version: nextVersion,
          updated_at: nowIso,
        })
        .eq("tenant_slug", targetSlug)
        .eq("doc_key", BADR_SHOP_ADVANCES_DOC_KEY)
        .eq("id", expectedIdAtStart as string)
        .eq("version", expectedVersionAtStart as number)
        .select("id, version, updated_at");
      if (updErr) throw new Error(formatPartnershipError("تعذر تحديث «مقدمات على المحل»", updErr));
      if (!Array.isArray(updRows) || updRows.length !== 1 || String((updRows[0] as { id?: string }).id || "") !== expectedIdAtStart) {
        if (isStillExactRequest()) {
          setSaveBlockedByConflict(true);
          setShopAdvancesError("تعذّر تأكيد التحديث لتغيّر السجل أثناء التنفيذ. بقيت مدخلاتك؛ أعد التحميل.");
        } else {
          recordDetachedOutcome("conflict", "تعذّر تأكيد تحديث سابق لتغيّر السجل — أعد التحميل.");
        }
        return;
      }
      if (!isStillExactRequest()) {
        recordDetachedOutcome("succeeded", "اكتمل تحديث سابق بعد انتقالك — أعد التحميل قبل أي حفظ جديد.");
        return;
      }
      const updated = updRows[0] as { version?: number; updated_at?: string };
      setShopAdvancesVersion(parsePositiveIntVersion(updated.version));
      setShopAdvancesUpdatedAt(updated.updated_at ? String(updated.updated_at) : nowIso);
      setRawFieldsData(fieldsPayload);
      setRawFieldsDataPreview("");
      setExtraFieldKeys([]);
      setInvalidAdvanceYears([]);
      setFieldsDataCorrupted(false);
      setLoadedRowHadDataIssues(false);
      setConfirmCorruptedOverwrite(false);
      setShopAdvancesDirty(false);
      setSaveBlockedByConflict(false);
      setShopAdvancesNotice(`تم تحديث مذكرة «مقدمات على المحل» (v${parsePositiveIntVersion(updated.version) ?? nextVersion}).`);
    } catch (err) {
      if (isStillExactRequest()) {
        setShopAdvancesError(err instanceof Error ? err.message : String(err));
      } else {
        recordDetachedOutcome("failed", "انتهت عملية حفظ سابقة بخطأ بعد مغادرتك — أعد التحميل للتحقق.");
      }
    } finally {
      savingInFlightKeysRef.current.delete(targetOwnerKey);
      if (isMountedRef.current) {
        setSavingOwnerKeys((prev) => {
          if (!prev[targetOwnerKey]) return prev;
          const next = { ...prev };
          delete next[targetOwnerKey];
          return next;
        });
      }
    }
  }, [
    verifiedBadrPartner,
    currentOwnerKey,
    loadedOwnerKey,
    saveBlockedByConflict,
    advancesStatus,
    currentInputValidation,
    loadedRowHadDataIssues,
    confirmCorruptedOverwrite,
    shopAdvancesDocId,
    shopAdvancesVersion,
    cleanSlug,
  ]);

  // Separate partner_loan entries from equity capital entries
  const { equityEntries, loanEntries, totalLoanAmount } = useMemo(() => {
    const eq: PartnershipCapitalEntry[] = [];
    const ln: PartnershipCapitalEntry[] = [];
    for (const entry of visibleCapitalEntries) {
      if (String(entry.entry_type || "").toLowerCase() === "partner_loan") {
        ln.push(entry);
      } else {
        eq.push(entry);
      }
    }
    const loanSum = ln.reduce((s, e) => s + Number(e.amount || 0), 0);
    return { equityEntries: eq, loanEntries: ln, totalLoanAmount: loanSum };
  }, [visibleCapitalEntries]);

  const effectiveDebtBadgeAmount = useMemo(() => {
    if (totalLoanAmount > 0) return totalLoanAmount;
    if (selectedPartner && isBadrPartnerName(selectedPartner.name)) {
      return 0; // Show strictly from Supabase records when present
    }
    return 0;
  }, [totalLoanAmount, selectedPartner]);

  // Build chronological equity/current-account statement (partner_loan excluded from balance)
  const allEntries = useMemo<StatementEntry[]>(() => {
    const list: StatementEntry[] = [];

    for (const c of equityEntries) {
      const dateStr =
        (c.entry_date && String(c.entry_date).slice(0, 10)) ||
        `${c.fiscal_year || 2022}-01-01`;
      const typeLabel = ENTRY_TYPE_LABELS[String(c.entry_type || "").toLowerCase()] || "مساهمة رأسمالية";
      const sharesInfo = Number(c.shares || 0) > 0 ? ` (${c.shares} سهم)` : "";
      list.push({
        id: `cap-${c.id || `${c.fiscal_year}-${c.entry_type}-${c.amount}`}`,
        date: dateStr,
        fiscalYear: Number(c.fiscal_year || 0),
        type: "CAPITAL",
        typeLabel,
        description: c.description || `${typeLabel} — سنة ${c.fiscal_year}${sharesInfo}`,
        debit: 0,
        credit: Number(c.amount || 0),
        balance: 0,
      });
    }

    for (const p of visibleProfitShares) {
      const gross = Number(p.gross_share || 0);
      if (gross === 0 && Number(p.net_share || 0) === 0) continue;
      list.push({
        id: `prof-${p.id || p.fiscal_year}`,
        date: `${p.fiscal_year}-12-31`,
        fiscalYear: Number(p.fiscal_year || 0),
        type: "PROFIT",
        typeLabel: p.paid ? "حصة أرباح (مصروفة)" : "حصة أرباح (مستحقة)",
        description: `حصة الأرباح السنوية لسنة ${p.fiscal_year} (${formatPercent(Number(p.share_percent || 0))})${
          p.paid ? " — تم الصرف" : ""
        }`,
        debit: gross < 0 ? Math.abs(gross) : 0,
        credit: gross > 0 ? gross : 0,
        balance: 0,
      });
    }

    for (const w of visibleWithdrawals) {
      const isGoods = w.withdrawal_type === "goods";
      const goodsDetail =
        isGoods && w.item_name
          ? `: ${w.item_name}${w.qty ? ` (${w.qty} ${w.unit || ""})` : ""}`
          : "";
      list.push({
        id: `wdr-${w.id || `${w.withdrawal_date}-${w.amount}`}`,
        date: String(w.withdrawal_date || `${w.fiscal_year}-06-01`).slice(0, 10),
        fiscalYear: Number(w.fiscal_year || 0),
        type: "WITHDRAWAL",
        typeLabel: isGoods ? "مسحوبات عينية (بضاعة)" : "مسحوبات نقدية",
        description: `${isGoods ? "مسحوبات بضاعة" : "مسحوبات نقدية"}${goodsDetail}${
          w.notes ? ` — ${w.notes}` : ""
        }`,
        debit: Number(w.amount || 0),
        credit: 0,
        balance: 0,
      });
    }

    const typeOrder: Record<StatementEntryType, number> = {
      CAPITAL: 1,
      WITHDRAWAL: 2,
      PROFIT: 3,
    };

    list.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return typeOrder[a.type] - typeOrder[b.type];
    });

    let running = 0;
    for (const item of list) {
      running += item.credit - item.debit;
      item.balance = running;
    }

    return list;
  }, [equityEntries, visibleProfitShares, visibleWithdrawals]);

  const filteredEntries = useMemo(() => {
    return allEntries.filter((e) => {
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      if (debouncedSearch) {
        const hay = `${e.date} ${e.typeLabel} ${e.description} ${e.fiscalYear}`.toLowerCase();
        if (!hay.includes(debouncedSearch)) return false;
      }
      return true;
    });
  }, [allEntries, startDate, endDate, debouncedSearch]);

  const totalCapitalCredit = useMemo(
    () =>
      filteredEntries
        .filter((e) => e.type === "CAPITAL")
        .reduce((s, e) => s + e.credit, 0),
    [filteredEntries]
  );
  const totalProfitCredit = useMemo(
    () =>
      filteredEntries
        .filter((e) => e.type === "PROFIT")
        .reduce((s, e) => s + e.credit, 0),
    [filteredEntries]
  );
  const totalCredits = useMemo(
    () => filteredEntries.reduce((s, e) => s + e.credit, 0),
    [filteredEntries]
  );
  const totalDebits = useMemo(
    () => filteredEntries.reduce((s, e) => s + e.debit, 0),
    [filteredEntries]
  );
  const finalBalance = useMemo(() => {
    if (filteredEntries.length === 0) return 0;
    return filteredEntries[filteredEntries.length - 1].balance;
  }, [filteredEntries]);

  const allYearsTotalCredits = useMemo(
    () => allEntries.reduce((s, e) => s + e.credit, 0),
    [allEntries]
  );
  const allYearsTotalDebits = useMemo(
    () => allEntries.reduce((s, e) => s + e.debit, 0),
    [allEntries]
  );
  const allYearsNetEquity = useMemo(
    () => allYearsTotalCredits - allYearsTotalDebits,
    [allYearsTotalCredits, allYearsTotalDebits]
  );
  const isRightsReadyForSummary = Boolean(
    verifiedBadrPartner &&
      isBadrRightsSynced &&
      badrRightsStatus === "ready" &&
      !(badrFyError && badrIncError)
  );
  const hasRightsSummaryCaveat = Boolean(
    badrFyError ||
      badrIncError ||
      badrRightsSummary.salaryConflictCount > 0 ||
      badrRightsSummary.mgmtFeeConflictCount > 0 ||
      badrRightsSummary.anyDuplicateYears
  );
  const isAdvancesSavedValidForSummary = Boolean(
    verifiedBadrPartner &&
      isAdvancesOwnerSynced &&
      advancesStatus === "found" &&
      Boolean(shopAdvancesDocId) &&
      shopAdvancesVersion !== null &&
      !shopAdvancesDirty &&
      !saveBlockedByConflict &&
      !loadedRowHadDataIssues &&
      currentInputValidation.allValid
  );
  const summaryApprovedSalariesValue = isRightsReadyForSummary
    ? badrRightsSummary.approvedSalariesTotal
    : null;
  const summaryUnapprovedSalariesValue = isRightsReadyForSummary
    ? badrRightsSummary.unapprovedSalariesTotal
    : null;
  const summaryApprovedBonusesValue = isRightsReadyForSummary
    ? badrRightsSummary.approvedMgmtFeesTotal
    : null;
  const summaryUnapprovedBonusesValue = isRightsReadyForSummary
    ? badrRightsSummary.unapprovedMgmtFeesTotal
    : null;
  const summaryAdvancesValue = isAdvancesSavedValidForSummary
    ? currentInputValidation.total
    : null;
  const summaryPrepaidRentValue =
    badrPrepaidRentInfo?.foundInDb && badrPrepaidRentInfo.amount !== null
      ? badrPrepaidRentInfo.amount
      : BADR_PREPAID_RENT_APPROVED_AMOUNT;
  const summaryPrepaidRentSourceNote =
    badrPrepaidRentInfo?.foundInDb && badrPrepaidRentInfo.amount !== null
      ? `مسجّل في partnership_financial_statements (${badrPrepaidRentInfo.statementType} · ${badrPrepaidRentInfo.fieldKey})`
      : "مرجع محاسبي معتمد (100,000/سنة × 6.5 سنة — لم يُنشأ مفتاح prepaidRent في financial_statements بعد)";
  const advancesSummaryStatusText = !isAdvancesOwnerSynced || advancesStatus === "loading" || advancesStatus === "idle"
    ? "جاري التحميل"
    : advancesStatus === "error"
    ? "تعذرت القراءة"
    : advancesStatus === "empty"
    ? "غير محفوظة في قاعدة البيانات"
    : saveBlockedByConflict
    ? "تعارض — أعد التحميل"
    : shopAdvancesVersion === null || !shopAdvancesDocId
    ? "معرّف/إصدار غير صالح"
    : shopAdvancesDirty
    ? "تعديلات محلية غير محفوظة"
    : loadedRowHadDataIssues || !currentInputValidation.allValid
    ? "بيانات ناقصة/غير صالحة"
    : "محفوظة";

  const {
    officialTable1Rows,
    officialTable1Totals,
    officialPendingEquityNet,
  } = useMemo(() => {
    const coveredYearTypes = new Set<string>();
    const rawConfirmed: Array<Omit<StatementEntry, "balance">> = [];
    const rawPending: Array<Omit<StatementEntry, "balance">> = [];

    for (const e of allEntries) {
      coveredYearTypes.add(`${e.fiscalYear}::${e.type}`);
      const item: Omit<StatementEntry, "balance"> = {
        id: e.id,
        date: e.date,
        fiscalYear: e.fiscalYear,
        type: e.type,
        typeLabel: e.typeLabel,
        description: e.description,
        debit: e.debit,
        credit: e.credit,
      };
      if (e.fiscalYear >= 2022 && e.fiscalYear <= 2024) {
        rawConfirmed.push(item);
      } else if (e.fiscalYear >= 2025) {
        rawPending.push(item);
      }
    }

    const activePartnerTrimmed = selectedPartner ? String(selectedPartner.name).trim() : "";
    for (const r of badrPcaeRows) {
      if (!r.tenant_slug || String(r.tenant_slug).trim().toLowerCase() !== cleanSlug) continue;
      if (!r.partner_name || String(r.partner_name).trim() !== activePartnerTrimmed) continue;
      if (isBadrSalaryLedgerEntry(r) || isBadrBonusLedgerEntry(r)) continue;
      const rawType = String(r.entry_type || "").trim().toUpperCase();
      if (rawType !== "CAPITAL" && rawType !== "PROFIT" && rawType !== "WITHDRAWAL") continue;
      const yr = Number(r.fiscal_year || 0);
      if (coveredYearTypes.has(`${yr}::${rawType}`)) continue;
      const creditVal = parseStoredFiniteNumber(r.credit) ?? 0;
      const debitVal = parseStoredFiniteNumber(r.debit) ?? 0;
      const item: Omit<StatementEntry, "balance"> = {
        id: `pcae-${r.id || `${yr}-${rawType}-${creditVal}-${debitVal}`}`,
        date: String(r.entry_date || `${yr || 2022}-01-01`).slice(0, 10),
        fiscalYear: yr,
        type: rawType,
        typeLabel:
          rawType === "CAPITAL"
            ? "مساهمة رأسمالية"
            : rawType === "PROFIT"
            ? "حصة أرباح"
            : "مسحوبات",
        description: String(r.description || `${rawType} — ${yr}`),
        debit: debitVal,
        credit: creditVal,
      };
      if (yr >= 2022 && yr <= 2024) {
        rawConfirmed.push(item);
      } else if (yr >= 2025) {
        rawPending.push(item);
      }
    }

    const typeOrder: Record<StatementEntryType, number> = {
      CAPITAL: 1,
      WITHDRAWAL: 2,
      PROFIT: 3,
    };
    const sortFn = (a: Omit<StatementEntry, "balance">, b: Omit<StatementEntry, "balance">) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return typeOrder[a.type] - typeOrder[b.type];
    };
    rawConfirmed.sort(sortFn);
    rawPending.sort(sortFn);

    let running = 0;
    let totalCredit = 0;
    let totalDebit = 0;
    const confirmedRows: StatementEntry[] = rawConfirmed.map((item) => {
      running += item.credit - item.debit;
      totalCredit += item.credit;
      totalDebit += item.debit;
      return { ...item, balance: running };
    });

    const pendingNet = rawPending.reduce((sum, item) => sum + item.credit - item.debit, 0);
    return {
      officialTable1Rows: confirmedRows,
      officialTable1Totals: {
        credit: totalCredit,
        debit: totalDebit,
        balance: totalCredit - totalDebit,
      },
      officialPendingEquityNet: pendingNet,
    };
  }, [allEntries, badrPcaeRows, cleanSlug, selectedPartner]);

  const officialTable2Data = useMemo(() => {
    const approvedRows = badrAnnualRightsRows.filter((r) => !r.fyOnlyUnapproved);
    const pendingRows = badrAnnualRightsRows.filter((r) => r.fyOnlyUnapproved);

    const sumSide = (list: BadrAnnualRightsRow[]) => {
      let salary = 0;
      let bonus = 0;
      for (const r of list) {
        if (!r.hasDuplicateFy && !r.hasDuplicateInc) {
          if (!r.salaryConflict && r.salaryValue !== null) salary += r.salaryValue;
          if (!r.mgmtFeeConflict && r.mgmtFeeAmount !== null) bonus += r.mgmtFeeAmount;
        }
      }
      return { salary, bonus, net: salary + bonus };
    };

    const approved = sumSide(approvedRows);
    const pending = sumSide(pendingRows);
    return {
      approvedRows,
      pendingRows,
      approved,
      pending,
      grand: {
        salary: approved.salary + pending.salary,
        bonus: approved.bonus + pending.bonus,
        net: approved.net + pending.net,
      },
    };
  }, [badrAnnualRightsRows]);

  const officialPrepaidRentDbInfo = useMemo(() => {
    if (badrPrepaidRentInfo?.foundInDb && badrPrepaidRentInfo.amount !== null) {
      return {
        amount: badrPrepaidRentInfo.amount,
        source: `partnership_financial_statements (${badrPrepaidRentInfo.statementType} · ${badrPrepaidRentInfo.fieldKey}${badrPrepaidRentInfo.fiscalYear ? ` · ${badrPrepaidRentInfo.fiscalYear}` : ""})`,
      };
    }
    if (totalLoanAmount > 0) {
      return {
        amount: totalLoanAmount,
        source: "partnership_capital_entries (partner_loan — تصنيف محاسبي: prepaidRent)",
      };
    }
    return {
      amount: null as number | null,
      source: "غير مسجّل في balance_sheet.prepaidRent بقاعدة البيانات",
    };
  }, [badrPrepaidRentInfo, totalLoanAmount]);

  const officialAdvancesDbInfo = useMemo(() => {
    if (
      verifiedBadrPartner &&
      isAdvancesOwnerSynced &&
      advancesStatus === "found" &&
      currentInputValidation.allValid
    ) {
      const years = BADR_ADVANCE_YEARS.map((y) => ({
        year: y,
        amount: currentInputValidation.parsedValues[y],
      }));
      return {
        foundInDb: true,
        total: currentInputValidation.total,
        years,
        source: `partnership_legal_documents (${BADR_SHOP_ADVANCES_DOC_KEY} · v${shopAdvancesVersion ?? "—"})`,
      };
    }
    const ledgerAdv = badrPcaeRows.filter((r) => {
      if (!r.tenant_slug || String(r.tenant_slug).trim().toLowerCase() !== cleanSlug) return false;
      const t = String(r.entry_type || "").toUpperCase();
      const d = String(r.description || "");
      return t === "ADVANCE" || t === "SHOP_ADVANCE" || /مقدمات على المحل|مقدمات نقدية/.test(d);
    });
    if (ledgerAdv.length > 0) {
      const total = ledgerAdv.reduce(
        (s, r) => s + (parseStoredFiniteNumber(r.credit) ?? 0) - (parseStoredFiniteNumber(r.debit) ?? 0),
        0
      );
      return {
        foundInDb: true,
        total,
        years: [] as Array<{ year: string; amount: number }>,
        source: "partner_current_account_entries",
      };
    }
    return {
      foundInDb: false,
      total: null as number | null,
      years: [] as Array<{ year: string; amount: number }>,
      source: advancesSummaryStatusText,
    };
  }, [
    verifiedBadrPartner,
    isAdvancesOwnerSynced,
    advancesStatus,
    currentInputValidation,
    shopAdvancesVersion,
    badrPcaeRows,
    cleanSlug,
    advancesSummaryStatusText,
  ]);

  const officialSharePercentsSummary = useMemo(() => {
    if (visibleProfitShares.length > 0) {
      return visibleProfitShares
        .map((p) => `${p.fiscal_year}: ${formatPercent(Number(p.share_percent || 0))}`)
        .join(" · ");
    }
    if (selectedPartner && totalShares > 0) {
      return `${selectedPartner.shares} سهم من ${totalShares} (${formatPercent(selectedSharePercent)})`;
    }
    return "غير مسجّلة في DB";
  }, [visibleProfitShares, selectedPartner, totalShares, selectedSharePercent]);

  const handleOfficialTwoPagePrint = useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const sourceEl =
      document.getElementById("official-two-page-print-doc") ||
      document.getElementById("official-two-page-screen-doc");
    if (!sourceEl) {
      window.print();
      return;
    }

    const PORTAL_ID = "official-statement-print-portal";
    const STYLE_ID = "official-statement-print-style";

    const cleanup = () => {
      window.removeEventListener("afterprint", cleanup);
      document.getElementById(PORTAL_ID)?.remove();
      document.getElementById(STYLE_ID)?.remove();
    };

    cleanup();

    const styleEl = document.createElement("style");
    styleEl.id = STYLE_ID;
    styleEl.textContent = `
      @media screen {
        #${PORTAL_ID} { display: none !important; }
      }
      @media print {
        @page { size: A4 portrait; margin: 6mm; }
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          background: #ffffff !important;
          height: auto !important;
          overflow: visible !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          font-family: 'Cairo', 'Tajawal', 'Tahoma', sans-serif !important;
        }
        body > #root {
          display: none !important;
        }
        #${PORTAL_ID} {
          display: block !important;
          direction: rtl !important;
          width: 100% !important;
          background: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        #${PORTAL_ID} .badr-a4-page {
          width: 198mm !important;
          min-height: 282mm !important;
          max-height: 284mm !important;
          margin: 0 auto !important;
          padding: 7mm 8mm !important;
          box-sizing: border-box !important;
          box-shadow: none !important;
          border-radius: 0 !important;
          overflow: hidden !important;
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
          background: #ffffff !important;
        }
        #${PORTAL_ID} .badr-a4-page-1 {
          page-break-after: always !important;
          break-after: page !important;
        }
        #${PORTAL_ID} .badr-a4-page-2 {
          page-break-after: auto !important;
          break-after: auto !important;
        }
      }
    `;
    document.head.appendChild(styleEl);

    const portal = document.createElement("div");
    portal.id = PORTAL_ID;
    portal.dir = "rtl";
    const clone = sourceEl.cloneNode(true) as HTMLElement;
    clone.removeAttribute("id");
    portal.appendChild(clone);
    document.body.appendChild(portal);

    window.addEventListener("afterprint", cleanup);
    window.setTimeout(() => {
      try {
        window.print();
      } finally {
        window.setTimeout(cleanup, 4000);
      }
    }, 250);
  }, []);

  const renderOfficialTwoPageDocument = (inModal: boolean) => {
    if (!selectedPartner) return null;
    const docId = inModal ? "official-two-page-print-doc" : "official-two-page-screen-doc";
    const todayDateStr = new Date().toISOString().slice(0, 10);
    const officialHeader = (
      <header className="pb-2.5 border-b-[3px] border-[#0A192F] relative">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-[60px] h-[60px] bg-[#0A192F] border-2 border-[#C9A227] rounded-md flex items-center justify-center shrink-0">
              <span className="text-[28px] font-black text-[#C9A227] leading-none">م</span>
            </div>
            <div>
              <h1 className="text-lg font-black text-[#0A192F] leading-tight">
                {companyName}
              </h1>
              <p className="text-xs font-bold text-[#112240] mt-0.5">
                {tenantDetails?.address || "الإدارة العامة"}
                {tenantDetails?.phone ? ` — هاتف: ${tenantDetails.phone}` : ""}
              </p>
            </div>
          </div>
          <div className="text-left text-[10px] text-[#112240] space-y-0.5">
            <div className="font-bold">المنشأة: <span className="[font-family:'Courier_New',Courier,monospace]">{cleanSlug}</span></div>
            <div>العملة: ريال يمني (ر.ي)</div>
            <div>تاريخ الإعداد: <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] inline-block">{todayDateStr}</span></div>
          </div>
        </div>
        <div className="h-[2px] bg-[#C9A227] mt-2" />
      </header>
    );

    const officialFooter = (pageNum: 1 | 2) => (
      <footer className="pt-2 mt-2 border-t-2 border-[#0A192F] flex items-center justify-between text-[10px] font-bold text-[#112240]">
        <span>{companyName} — كشف حساب الشريك</span>
        <span className="text-[#C9A227] bg-[#0A192F] px-2.5 py-0.5 rounded [font-family:'Courier_New',Courier,monospace] [direction:ltr]">
          Page {pageNum} of 2
        </span>
      </footer>
    );

    const grandConfirmedSettlement =
      officialTable1Totals.balance +
      officialTable2Data.approved.salary +
      officialTable2Data.approved.bonus;
    const grandPendingSettlement =
      officialPendingEquityNet +
      officialTable2Data.pending.salary +
      officialTable2Data.pending.bonus;
    const grandOverallSettlement = grandConfirmedSettlement + grandPendingSettlement;

    return (
      <div
        id={docId}
        dir="rtl"
        className="space-y-6 print:space-y-0 [font-family:'Cairo','Tajawal','Tahoma',sans-serif]"
      >
        {/* PAGE 1 OF 2 */}
        <article className="badr-a4-page badr-a4-page-1 w-full max-w-[210mm] min-h-[297mm] mx-auto bg-white text-[#0f172a] p-5 sm:p-[9mm] rounded-lg border border-[#C9A227]/70 shadow-2xl flex flex-col justify-between">
          <div className="space-y-2.5">
            {officialHeader}

            {/* Title Banner */}
            <div className="bg-gradient-to-l from-[#0A192F] to-[#112240] border-2 border-[#C9A227] rounded-[5px] px-4 py-2 text-center">
              <h2 className="text-sm sm:text-base font-black text-[#C9A227]">
                كشف حساب الشريك الجاري (المعاد هيكلته)
              </h2>
              <p className="text-[11px] font-bold text-white mt-0.5">
                {companyName} — الإدارة العامة
              </p>
            </div>

            {/* Partner Data Card (2 Columns) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 bg-[#f8fafc] border border-[#1E3A8A]/40 border-r-4 border-r-[#C9A227] rounded-[5px] px-3 py-2 text-[11px]">
              <div className="flex justify-between gap-2 border-b border-slate-200 pb-0.5">
                <span className="font-bold text-[#112240]">المنشأة:</span>
                <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] font-bold text-[#0A192F]">{cleanSlug}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-200 pb-0.5">
                <span className="font-bold text-[#112240]">اسم الشريك:</span>
                <span className="font-black text-[#0A192F]">{selectedPartner.name}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-200 pb-0.5">
                <span className="font-bold text-[#112240]">فترة الكشف:</span>
                <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] font-bold text-[#0A192F]">{startDate} → {endDate}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-200 pb-0.5">
                <span className="font-bold text-[#112240]">العملة الموحدة:</span>
                <span className="font-bold text-[#0A192F]">ريال يمني (ر.ي)</span>
              </div>
              <div className="flex justify-between gap-2 pt-0.5">
                <span className="font-bold text-[#112240]">إيجارات مقدمة (أصل للمنشأة):</span>
                <span className="font-bold text-[#0A192F]">
                  {officialPrepaidRentDbInfo.amount !== null ? (
                    <>
                      <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] inline-block">
                        {formatOfficialAmount(officialPrepaidRentDbInfo.amount)}
                      </span>{" "}
                      ر.ي — غير مضافة لمستحقات الشريك
                    </>
                  ) : (
                    "غير مسجّل في DB — غير مضافة لمستحقات الشريك"
                  )}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-0.5">
                <span className="font-bold text-[#112240]">تاريخ الإعداد:</span>
                <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] font-bold text-[#0A192F]">{todayDateStr}</span>
              </div>
            </div>

            {/* Table 1 */}
            <section className="space-y-1">
              <div className="bg-[#0A192F] text-[#C9A227] rounded-[5px] px-3 py-1 text-xs font-black">
                أولاً: حساب رأس المال والأرباح والمسحوبات (2022–2024)
              </div>
              <table className="w-full border-collapse text-[10px] border border-[#1E3A8A]">
                <thead>
                  <tr className="bg-[#112240] text-[#C9A227]">
                    <th className="border border-[#1E3A8A] py-1 px-1.5 text-center w-7">#</th>
                    <th className="border border-[#1E3A8A] py-1 px-1.5 text-center whitespace-nowrap">التاريخ</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-right">البيان</th>
                    <th className="border border-[#1E3A8A] py-1 px-1.5 text-center whitespace-nowrap">له (دائن)</th>
                    <th className="border border-[#1E3A8A] py-1 px-1.5 text-center whitespace-nowrap">عليه (مدين)</th>
                    <th className="border border-[#1E3A8A] py-1 px-1.5 text-center whitespace-nowrap">الرصيد التراكمي</th>
                  </tr>
                </thead>
                <tbody>
                  {!isLedgerSynced || loadingLedger ? (
                    <tr className="bg-white">
                      <td colSpan={6} className="border border-[#1E3A8A]/40 py-2 text-center text-slate-600">
                        جاري قراءة الحركات المعتمدة من قاعدة البيانات...
                      </td>
                    </tr>
                  ) : officialTable1Rows.length === 0 ? (
                    <tr className="bg-white">
                      <td colSpan={6} className="border border-[#1E3A8A]/40 py-2 text-center text-slate-600">
                        لا توجد حركات رأس مال أو أرباح أو مسحوبات مسجّلة في DB للفترة 2022–2024.
                      </td>
                    </tr>
                  ) : (
                    officialTable1Rows.map((row, idx) => (
                      <tr key={row.id} className={idx % 2 === 0 ? "bg-[#f8fafc]" : "bg-white"}>
                        <td className="border border-[#1E3A8A]/35 py-1 px-1.5 text-center [font-family:'Courier_New',Courier,monospace] [direction:ltr]">
                          {idx + 1}
                        </td>
                        <td className="border border-[#1E3A8A]/35 py-1 px-1.5 text-center whitespace-nowrap [font-family:'Courier_New',Courier,monospace] [direction:ltr]">
                          {row.date}
                        </td>
                        <td className="border border-[#1E3A8A]/35 py-1 px-2 text-right font-semibold text-[#0f172a]">
                          {row.description}
                        </td>
                        <td className="border border-[#1E3A8A]/35 py-1 px-1.5 text-left font-bold text-[#16a34a] whitespace-nowrap [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {row.credit > 0 ? formatOfficialAmount(row.credit) : "—"}
                        </td>
                        <td className="border border-[#1E3A8A]/35 py-1 px-1.5 text-left font-bold text-[#dc2626] whitespace-nowrap [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {row.debit > 0 ? formatOfficialAmount(row.debit) : "—"}
                        </td>
                        <td
                          className={`border border-[#1E3A8A]/35 py-1 px-1.5 text-left font-black whitespace-nowrap [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums ${
                            row.balance >= 0 ? "text-[#15803d]" : "text-[#b91c1c]"
                          }`}
                        >
                          {formatOfficialAmount(row.balance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0A192F] text-white font-black">
                    <td colSpan={3} className="border border-[#1E3A8A] py-1 px-2 text-right">
                      إجمالي حساب رأس المال والأرباح والمسحوبات (2022–2024) ({officialTable1Rows.length} حركات)
                    </td>
                    <td className="border border-[#1E3A8A] py-1 px-1.5 text-left whitespace-nowrap [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable1Totals.credit)}
                    </td>
                    <td className="border border-[#1E3A8A] py-1 px-1.5 text-left whitespace-nowrap [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable1Totals.debit)}
                    </td>
                    <td className="border border-[#1E3A8A] py-1 px-1.5 text-left text-[#C9A227] whitespace-nowrap [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable1Totals.balance)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </section>

            {/* Table 2 */}
            <section className="space-y-1">
              <div className="bg-[#0A192F] text-[#C9A227] rounded-[5px] px-3 py-1 text-xs font-black">
                ثانياً: المستحقات الجارية (المرتبات والمكافآت) — مفصولة حسب الاعتماد
              </div>
              <table className="w-full border-collapse text-[10px] border border-[#1E3A8A]">
                <thead>
                  <tr className="bg-[#112240] text-[#C9A227]">
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">السنة</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">حالة السنة</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">المرتبات</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">المكافآت</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">الصافي السنوي</th>
                  </tr>
                </thead>
                <tbody>
                  {!verifiedBadrPartner ? (
                    <tr className="bg-white">
                      <td colSpan={5} className="border border-[#1E3A8A]/40 py-2 text-center text-slate-600">
                        هذا الجدول مخصص لمرتبات ومكافآت الشريك المدير المسجّلة في DB.
                      </td>
                    </tr>
                  ) : !isBadrRightsSynced || badrRightsStatus === "loading" ? (
                    <tr className="bg-white">
                      <td colSpan={5} className="border border-[#1E3A8A]/40 py-2 text-center text-slate-600">
                        جاري قراءة المرتبات والمكافآت من قاعدة البيانات...
                      </td>
                    </tr>
                  ) : (
                    <>
                      {officialTable2Data.approvedRows.map((row, idx) => {
                        const sal = !row.hasDuplicateFy && !row.hasDuplicateInc && !row.salaryConflict ? row.salaryValue : null;
                        const bon = !row.hasDuplicateFy && !row.hasDuplicateInc && !row.mgmtFeeConflict ? row.mgmtFeeAmount : null;
                        const rowNet = (sal ?? 0) + (bon ?? 0);
                        return (
                          <tr key={`t2-app-${row.fiscalYear}`} className={idx % 2 === 0 ? "bg-[#f8fafc]" : "bg-white"}>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-center font-bold [font-family:'Courier_New',Courier,monospace] [direction:ltr]">
                              {row.fiscalYear}
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-center font-bold text-[#15803d]">
                              {row.fyStatus === "closed" ? "مقفلة — معتمدة" : row.fyStatus === "open" ? "مفتوحة — معتمدة" : "معتمدة"}
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold text-[#16a34a] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                              {row.salaryConflict ? "تعارض" : sal !== null ? formatOfficialAmount(sal) : "غير مسجّل"}
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold text-[#16a34a] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                              {row.mgmtFeeConflict ? "تعارض" : bon !== null ? formatOfficialAmount(bon) : "غير مسجّل"}
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-black text-[#15803d] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                              {sal === null && bon === null ? "غير مسجّل" : formatOfficialAmount(rowNet)}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#0A192F] text-white font-black">
                        <td colSpan={2} className="border border-[#1E3A8A] py-1 px-2 text-right">
                          إجمالي (أ): المستحقات المعتمدة ({officialTable2Data.approvedRows.length} سنوات)
                        </td>
                        <td className="border border-[#1E3A8A] py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {formatOfficialAmount(officialTable2Data.approved.salary)}
                        </td>
                        <td className="border border-[#1E3A8A] py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {formatOfficialAmount(officialTable2Data.approved.bonus)}
                        </td>
                        <td className="border border-[#1E3A8A] py-1 px-2 text-left text-[#C9A227] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {formatOfficialAmount(officialTable2Data.approved.net)}
                        </td>
                      </tr>
                      {officialTable2Data.pendingRows.map((row) => {
                        const sal = !row.hasDuplicateFy && !row.hasDuplicateInc && !row.salaryConflict ? row.salaryValue : null;
                        const bon = !row.hasDuplicateFy && !row.hasDuplicateInc && !row.mgmtFeeConflict ? row.mgmtFeeAmount : null;
                        const rowNet = (sal ?? 0) + (bon ?? 0);
                        return (
                          <tr key={`t2-pen-${row.fiscalYear}`} className="bg-[#fef3c7] text-[#92400e] font-bold">
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-center [font-family:'Courier_New',Courier,monospace] [direction:ltr]">
                              {row.fiscalYear} *
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-center">
                              {row.fyStatus === "open" ? "مفتوحة — قيد الاستكمال" : "غير معتمدة — قيد الاستكمال"}
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                              {sal !== null ? formatOfficialAmount(sal) : "غير مسجّل"}
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                              {bon !== null ? formatOfficialAmount(bon) : "0.00"}
                            </td>
                            <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-black [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                              {formatOfficialAmount(rowNet)}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-[#fef3c7] text-[#92400e] font-black">
                        <td colSpan={2} className="border border-[#1E3A8A]/50 py-1 px-2 text-right">
                          إجمالي (ب): المستحقات المعلقة 2025–2026 (قيد الاستكمال)
                        </td>
                        <td className="border border-[#1E3A8A]/50 py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {formatOfficialAmount(officialTable2Data.pending.salary)}
                        </td>
                        <td className="border border-[#1E3A8A]/50 py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {formatOfficialAmount(officialTable2Data.pending.bonus)}
                        </td>
                        <td className="border border-[#1E3A8A]/50 py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {formatOfficialAmount(officialTable2Data.pending.net)}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-[#0A192F] text-white font-black">
                    <td colSpan={2} className="border border-[#1E3A8A] py-1 px-2 text-right">
                      الإجمالي الكلي للمرتبات والمكافآت (أ + ب)
                    </td>
                    <td className="border border-[#1E3A8A] py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.grand.salary)}
                    </td>
                    <td className="border border-[#1E3A8A] py-1 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.grand.bonus)}
                    </td>
                    <td className="border border-[#1E3A8A] py-1 px-2 text-left text-[#C9A227] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.grand.net)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </section>

            {/* Table 3 */}
            <section className="space-y-1">
              <div className="bg-[#0A192F] text-[#C9A227] rounded-[5px] px-3 py-1 text-xs font-black">
                ثالثاً: الملخص النهائي المنصف للتسوية
              </div>
              <table className="w-full border-collapse text-[10px] border border-[#1E3A8A]">
                <thead>
                  <tr className="bg-[#112240] text-[#C9A227]">
                    <th className="border border-[#1E3A8A] py-1 px-2 text-right">البند</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">المؤكد 2022–2024</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">المعلق 2025–2026</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center whitespace-nowrap">الإجمالي الشامل</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-[#f8fafc]">
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-right font-bold">
                      1. صافي حساب رأس المال والأرباح والمسحوبات (أولاً)
                    </td>
                    <td className={`border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums ${officialTable1Totals.balance >= 0 ? "text-[#15803d]" : "text-[#b91c1c]"}`}>
                      {formatOfficialAmount(officialTable1Totals.balance)}
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold text-[#92400e] bg-[#fef3c7] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialPendingEquityNet)}
                    </td>
                    <td className={`border border-[#1E3A8A]/35 py-1 px-2 text-left font-black [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums ${officialTable1Totals.balance + officialPendingEquityNet >= 0 ? "text-[#15803d]" : "text-[#b91c1c]"}`}>
                      {formatOfficialAmount(officialTable1Totals.balance + officialPendingEquityNet)}
                    </td>
                  </tr>
                  <tr className="bg-white">
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-right font-bold">
                      2. المستحقات الجارية — المرتبات (ثانياً)
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold text-[#16a34a] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.approved.salary)}
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold text-[#92400e] bg-[#fef3c7] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.pending.salary)}
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-black text-[#15803d] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.grand.salary)}
                    </td>
                  </tr>
                  <tr className="bg-[#f8fafc]">
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-right font-bold">
                      3. المستحقات الجارية — المكافآت (ثانياً)
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold text-[#16a34a] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.approved.bonus)}
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-bold text-[#92400e] bg-[#fef3c7] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.pending.bonus)}
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-black text-[#15803d] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(officialTable2Data.grand.bonus)}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr className="bg-[#112240] text-[#C9A227] font-black">
                    <td className="border border-[#1E3A8A] py-1.5 px-2 text-right">
                      الإجمالي الشامل المنصف للتسوية (رأس المال والأرباح والمرتبات والمكافآت)
                    </td>
                    <td className="border border-[#1E3A8A] py-1.5 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(grandConfirmedSettlement)}
                    </td>
                    <td className="border border-[#1E3A8A] py-1.5 px-2 text-left [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(grandPendingSettlement)}
                    </td>
                    <td className="border border-[#1E3A8A] py-1.5 px-2 text-left text-white bg-[#0A192F] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {formatOfficialAmount(grandOverallSettlement)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </section>

            {/* Independent Prepaid Rent Table */}
            <section className="space-y-1">
              <div className="bg-[#0A192F] text-[#C9A227] rounded-[5px] px-3 py-1 text-xs font-black">
                بند مستقل — الإيجارات المقدمة لصاحب العمارة (أصل للمنشأة)
              </div>
              <table className="w-full border-collapse text-[10px] border border-[#1E3A8A]">
                <thead>
                  <tr className="bg-[#112240] text-[#C9A227]">
                    <th className="border border-[#1E3A8A] py-1 px-2 text-right">البيان</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center">التصنيف</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-center">المبلغ (ر.ي)</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-right">المصدر في DB</th>
                    <th className="border border-[#1E3A8A] py-1 px-2 text-right">الأثر على الشريك</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-[#f8fafc] font-bold">
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-right">
                      إيجارات مقدمة مدفوعة لصاحب العمارة من حساب المنشأة
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-center [font-family:'Courier_New',Courier,monospace] [direction:ltr] text-[#112240]">
                      prepaidRent
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-left font-black text-[#0A192F] [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                      {officialPrepaidRentDbInfo.amount !== null
                        ? formatOfficialAmount(officialPrepaidRentDbInfo.amount)
                        : "غير مسجّل في DB"}
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-right text-[9px] text-slate-700">
                      {officialPrepaidRentDbInfo.source}
                    </td>
                    <td className="border border-[#1E3A8A]/35 py-1 px-2 text-right text-[#dc2626]">
                      غير مضافة لمستحقات الشريك (ليست قرضاً)
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>

          {officialFooter(1)}
        </article>

        {/* PAGE 2 OF 2 */}
        <article className="badr-a4-page badr-a4-page-2 w-full max-w-[210mm] min-h-[297mm] mx-auto bg-white text-[#0f172a] p-5 sm:p-[9mm] rounded-lg border border-[#C9A227]/70 shadow-2xl flex flex-col justify-between">
          <div className="space-y-4">
            {officialHeader}

            {/* Section 4: Accounting Disclosures */}
            <section className="space-y-2.5">
              <div className="bg-[#0A192F] text-[#C9A227] rounded-[5px] px-3 py-1.5 text-xs font-black">
                رابعاً: إيضاحات محاسبية لحفظ حقوق الطرفين
              </div>

              <div className="bg-[#fefce8] border border-[#facc15] border-r-4 border-r-[#C9A227] rounded-[5px] p-4 space-y-3 text-xs leading-relaxed text-[#0f172a]">
                <div>
                  <strong className="text-[#0A192F]">1. الإيجارات المقدمة (أصل للمنشأة — <span className="[font-family:'Courier_New',Courier,monospace]">prepaidRent</span>):</strong>{" "}
                  <span>
                    المبلغ المسجّل في قاعدة البيانات (
                    <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] inline-block font-black">
                      {officialPrepaidRentDbInfo.amount !== null
                        ? `${formatOfficialAmount(officialPrepaidRentDbInfo.amount)} ر.ي`
                        : "غير مسجّل في DB"}
                    </span>
                    ) يمثل إيجارات مدفوعة مقدماً لصاحب العمارة من أموال وحساب المحل، ويُصنَّف كأصل للمنشأة (
                    <span className="[font-family:'Courier_New',Courier,monospace]">prepaidRent</span>
                    ). هذه المبالغ ليست قرضاً على الشراكة، وليست من حساب الشريك الشخصي، ولا تُضاف ضمن مستحقات بدر أو رصيده التراكمي.
                  </span>
                </div>

                <div>
                  <strong className="text-[#0A192F]">2. المقدمات النقدية (بند مستقل — 5 سنوات):</strong>{" "}
                  <span>
                    {officialAdvancesDbInfo.foundInDb && officialAdvancesDbInfo.total !== null ? (
                      <>
                        إجمالي المقدمات النقدية المحفوظة في DB هو{" "}
                        <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] inline-block font-black">
                          {formatOfficialAmount(officialAdvancesDbInfo.total)} ر.ي
                        </span>{" "}
                        على 5 سنوات (
                        {officialAdvancesDbInfo.years
                          .map((item) => `${item.year}: ${formatOfficialAmount(item.amount)}`)
                          .join(" · ")}
                        ) — المصدر: <span className="[font-family:'Courier_New',Courier,monospace] text-[10px]">{officialAdvancesDbInfo.source}</span>. وتُعرض كمذكرة داخلية مستقلة تماماً لا علاقة لها بالإيجارات المقدمة ولا تُدمج مع رأس المال أو الأرباح أو المرتبات أو المكافآت.
                      </>
                    ) : (
                      <>
                        بند مذكرة مستقلة على 5 سنوات (حالته الحالية في DB: <strong>{officialAdvancesDbInfo.source}</strong>) — ولا يُدمج مع أي حساب مالي أو مع الإيجارات المقدمة.
                      </>
                    )}
                  </span>
                </div>

                <div>
                  <strong className="text-[#0A192F]">3. المكافآت والأرباح المعلقة (*) — 2025 / 2026:</strong>{" "}
                  <span>
                    تخضع مكافأة الإدارة لنسبة الإدارة المحفوظة في DB (10% أو ما يثبته سجل السنة المالية) غير أنها للسنوات المفتوحة غير المقفلة (2025 و2026) تُعرض في خانة «المعلق — قيد الاستكمال» بخلفية تحذيرية صفراء (المكافآت المعلقة المسجّلة: <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] inline-block font-bold">{formatOfficialAmount(officialTable2Data.pending.bonus)} ر.ي</span>، والأرباح المعلقة المسجّلة: <span className="[font-family:'Courier_New',Courier,monospace] [direction:ltr] inline-block font-bold">{formatOfficialAmount(officialPendingEquityNet)} ر.ي</span>) ولا تُعتمد في الصافي المؤكد إلا بعد إقفال القوائم واعتمادها رسمياً.
                  </span>
                </div>

                <div>
                  <strong className="text-[#0A192F]">4. نسبة الأسهم والأرباح:</strong>{" "}
                  <span>
                    تُحتسب حصص الأرباح السنوية ونِسب التملك مباشرةً من قاعدة البيانات وفق حصص الأسهم المعتمدة لكل فترة (مثال: 33.33% عند 3 شركاء في 2022، و25% بعد انضمام الشريك الرابع في 2023–2024). المسجّل فعلياً لهذا الشريك في DB: <span className="[font-family:'Courier_New',Courier,monospace] font-bold">{officialSharePercentsSummary}</span>.
                  </span>
                </div>

                <div>
                  <strong className="text-[#0A192F]">5. تصحيح البيانات والاتساق المحاسبي:</strong>{" "}
                  <span>
                    تم توحيد العملة في جميع السجلات والجداول بالريال اليمني (ر.ي)، وتثبيت التواريخ الزمنية للحركات (<span className="[font-family:'Courier_New',Courier,monospace]">YYYY-MM-DD</span>)، وضبط دقة الأرقام دون تقريب مُخلّ، مع منع تكرار أو تداخل البنود المستقلة في الرصيد التراكمي.
                  </span>
                </div>
              </div>

              {officialAdvancesDbInfo.foundInDb && officialAdvancesDbInfo.years.length > 0 && (
                <div className="pt-1">
                  <table className="w-full border-collapse text-[10px] border border-[#1E3A8A]">
                    <thead>
                      <tr className="bg-[#112240] text-[#C9A227]">
                        <th className="border border-[#1E3A8A] py-1 px-2 text-right">بيان المقدمات النقدية المستقلة (من DB)</th>
                        {officialAdvancesDbInfo.years.map((y) => (
                          <th key={`p2-adv-h-${y.year}`} className="border border-[#1E3A8A] py-1 px-2 text-center [font-family:'Courier_New',Courier,monospace]">
                            {y.year}
                          </th>
                        ))}
                        <th className="border border-[#1E3A8A] py-1 px-2 text-center">الإجمالي المستقل</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-[#f8fafc] font-bold">
                        <td className="border border-[#1E3A8A]/40 py-1 px-2 text-right">مذكرة المقدمات النقدية (خارج التسوية)</td>
                        {officialAdvancesDbInfo.years.map((y) => (
                          <td key={`p2-adv-v-${y.year}`} className="border border-[#1E3A8A]/40 py-1 px-2 text-center [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                            {formatOfficialAmount(y.amount)}
                          </td>
                        ))}
                        <td className="border border-[#1E3A8A]/40 py-1 px-2 text-center bg-[#0A192F] text-[#C9A227] font-black [font-family:'Courier_New',Courier,monospace] [direction:ltr] tabular-nums">
                          {formatOfficialAmount(officialAdvancesDbInfo.total)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className="space-y-4">
            {/* Signatures (3 Boxes) */}
            <section className="grid grid-cols-3 gap-4 pt-4 text-center text-xs">
              <div className="border border-[#1E3A8A]/40 rounded-[5px] bg-[#f8fafc] p-3">
                <p className="font-black text-[#0A192F] mb-8">إعداد المحاسب</p>
                <div className="border-t border-[#112240] pt-1 text-[10px] text-slate-600">الاسم والتوقيع</div>
              </div>
              <div className="border border-[#1E3A8A]/40 rounded-[5px] bg-[#f8fafc] p-3">
                <p className="font-black text-[#0A192F] mb-8">اعتماد الإدارة المالية</p>
                <div className="border-t border-[#112240] pt-1 text-[10px] text-slate-600">الختم والاعتماد</div>
              </div>
              <div className="border border-[#C9A227] rounded-[5px] bg-[#fefce8] p-3">
                <p className="font-black text-[#0A192F] mb-8">توقيع الشريك</p>
                <div className="border-t border-[#112240] pt-1 text-[10px] font-bold text-[#0A192F]">
                  {selectedPartner.name}
                </div>
              </div>
            </section>

            {officialFooter(2)}
          </div>
        </article>
      </div>
    );
  };

  const handleRefresh = () => {
    void loadPartners().then(() => {
      if (isPartnersSynced && selectedPartnerName) {
        void loadPartnerLedger(selectedPartnerName);
      }
    });
    if (currentOwnerKey && verifiedBadrPartner) {
      void loadBadrRights(cleanSlug, currentOwnerKey, verifiedBadrPartner.name);
    }
  };

  const handleExportCSV = () => {
    if (!selectedPartner || !isLedgerSynced) return;
    const csvRows: Array<Array<string | number>> = filteredEntries.map((e, idx) => [
      idx + 1,
      e.date,
      e.typeLabel,
      e.description,
      e.credit > 0 ? formatExactAmount(e.credit) : "",
      e.debit > 0 ? formatExactAmount(e.debit) : "",
      formatExactAmount(e.balance),
    ]);

    csvRows.push([
      "",
      "",
      "إجمالي حركات الفترة المحددة",
      `${filteredEntries.length} حركة`,
      formatExactAmount(totalCredits),
      formatExactAmount(totalDebits),
      formatExactAmount(finalBalance),
    ]);

    if (verifiedBadrPartner) {
      csvRows.push(["", "", "", "", "", "", ""]);
      csvRows.push(["", "مرتبات الشريك بدر", "مستقل — خارج رصيد الملكية", "", "", "", ""]);
      if (isRightsReadyForSummary) {
        csvRows.push(["", "السنة", "الراتب (ر.ي)", "الحالة", "المصدر", "التحقق", ""]);
        for (const r of badrAnnualRightsRows) {
          const valText = r.hasDuplicateFy || r.hasDuplicateInc
            ? "مكرر — لم يُجمع"
            : r.salaryConflict
            ? "تعارض — لم يُجمع"
            : r.salaryValue !== null
            ? formatExactAmount(r.salaryValue)
            : "غير مسجّل";
          const statusText = r.fyOnlyUnapproved
            ? "غير معتمدة — قيد الاستكمال"
            : `معتمدة (${r.fyStatus === "closed" ? "مقفلة" : r.fyStatus === "open" ? "مفتوحة" : "سجل فعلي"})`;
          const sourceText = r.hasDuplicateFy || r.hasDuplicateInc ? "تكرار في السجلات" : getRightSourceLabel(r.salarySource);
          const verifyText = r.hasDuplicateFy || r.hasDuplicateInc
            ? "رُصد أكثر من سجل لنفس السنة المالية؛ أُوقف الجمع"
            : r.salaryInternalConflict
            ? `تعارض داخلي في قائمة الدخل: ${r.incSalaryDetail}`
            : r.salaryConflict
            ? `FY: ${r.fySalary !== null ? formatExactAmount(r.fySalary) : "—"} | الدخل (${r.incSalaryDetail || "—"}): ${r.incSalary !== null ? formatExactAmount(r.incSalary) : "—"}`
            : r.fyOnlyUnapproved
            ? "غير معتمدة — fiscal_years فقط — قيد الاستكمال"
            : r.isFyOnlyYear
            ? "مصدر fiscal_years فقط"
            : r.salarySource === "both_match"
            ? "متطابق"
            : "—";
          csvRows.push(["", r.fiscalYear, valText, statusText, sourceText, verifyText, ""]);
        }
        csvRows.push([
          "",
          `إجمالي المرتبات المعتمدة (2022–2024) (${badrRightsSummary.approvedSalaryYears} سنة)`,
          badrRightsSummary.approvedSalaryYears > 0 ? formatExactAmount(badrRightsSummary.approvedSalariesTotal) : "—",
          "معتمدة",
          "مستقل — خارج رصيد الملكية",
          badrRightsSummary.salaryConflictCount > 0 ? `استُبعدت ${badrRightsSummary.salaryConflictCount} سنة متعارضة` : "دون تكرار",
          "",
        ]);
        csvRows.push([
          "",
          `إجمالي المرتبات غير المعتمدة (2025–2026) (${badrRightsSummary.unapprovedSalaryYears} سنة)`,
          badrRightsSummary.unapprovedSalaryYears > 0 ? formatExactAmount(badrRightsSummary.unapprovedSalariesTotal) : "0",
          "غير معتمدة — قيد الاستكمال",
          "fiscal_years فقط",
          "تنبيه: قيد الاستكمال — غير معتمدة",
          "",
        ]);
        for (const s of badrSalaryLedgerEntries) {
          csvRows.push([
            "",
            s.fiscal_year,
            `له: ${formatExactAmount(parseStoredFiniteNumber(s.credit) ?? 0)} | عليه: ${formatExactAmount(parseStoredFiniteNumber(s.debit) ?? 0)}`,
            s.entry_date || "—",
            "partner_current_account_entries (مستقل — لم يُدمج)",
            s.description || "—",
            "",
          ]);
        }
      } else {
        csvRows.push(["", "", badrRightsStatus === "error" || (badrFyError && badrIncError) ? "تعذرت القراءة" : "جاري التحميل", "", "", "", ""]);
      }

      csvRows.push(["", "", "", "", "", "", ""]);
      csvRows.push(["", "مكافآت الشريك بدر", "مستقل — خارج رصيد الملكية", "", "", "", ""]);
      if (isRightsReadyForSummary) {
        csvRows.push(["", "السنة", "النسبة", "المبلغ (ر.ي)", "الحالة", "المصدر", "التحقق"]);
        for (const r of badrAnnualRightsRows) {
          const pctText = r.hasDuplicateFy || r.hasDuplicateInc
            ? "—"
            : r.mgmtFeePercent !== null
            ? `${r.mgmtFeePercent}%`
            : "غير مسجّل";
          const valText = r.hasDuplicateFy || r.hasDuplicateInc
            ? "مكرر — لم يُجمع"
            : r.mgmtFeeConflict
            ? "تعارض — لم يُجمع"
            : r.mgmtFeeAmount !== null
            ? formatExactAmount(r.mgmtFeeAmount)
            : "غير مسجّل";
          const statusText = r.fyOnlyUnapproved ? "غير معتمدة — قيد الاستكمال" : "معتمدة";
          const sourceText = r.hasDuplicateFy || r.hasDuplicateInc ? "تكرار في السجلات" : getRightSourceLabel(r.mgmtFeeSource);
          const verifyText = r.hasDuplicateFy || r.hasDuplicateInc
            ? "رُصد أكثر من سجل لنفس السنة المالية؛ أُوقف الجمع"
            : r.mgmtFeeInternalConflict
            ? `تعارض داخلي في قائمة الدخل: ${r.incMgmtDetail}`
            : r.mgmtFeeConflict || r.mgmtFeePercentConflict
            ? `FY: ${r.fyMgmtAmount !== null ? formatExactAmount(r.fyMgmtAmount) : "—"} | الدخل (${r.incMgmtDetail || "—"}): ${r.incMgmtAmount !== null ? formatExactAmount(r.incMgmtAmount) : "—"}`
            : r.fyOnlyUnapproved
            ? "غير معتمدة — fiscal_years فقط — قيد الاستكمال"
            : r.isFyOnlyYear
            ? "مصدر fiscal_years فقط"
            : r.mgmtFeeSource === "both_match"
            ? "متطابق"
            : "—";
          csvRows.push(["", r.fiscalYear, pctText, valText, statusText, sourceText, verifyText]);
        }
        csvRows.push([
          "",
          `إجمالي المكافآت المعتمدة (${badrRightsSummary.approvedMgmtFeeYears} سنة)`,
          "",
          badrRightsSummary.approvedMgmtFeeYears > 0 ? formatExactAmount(badrRightsSummary.approvedMgmtFeesTotal) : "0",
          "معتمدة",
          "مستقل — خارج رصيد الملكية",
          badrRightsSummary.mgmtFeeConflictCount > 0 ? `استُبعدت ${badrRightsSummary.mgmtFeeConflictCount} سنة متعارضة` : "دون تكرار",
        ]);
        if (badrRightsSummary.unapprovedMgmtFeeYears > 0) {
          csvRows.push([
            "",
            `إجمالي المكافآت غير المعتمدة (2025–2026) (${badrRightsSummary.unapprovedMgmtFeeYears} سنة)`,
            "",
            formatExactAmount(badrRightsSummary.unapprovedMgmtFeesTotal),
            "غير معتمدة — قيد الاستكمال",
            "fiscal_years فقط",
            "قيد الاستكمال",
          ]);
        }
        for (const b of badrBonusLedgerEntries) {
          csvRows.push([
            "",
            b.fiscal_year,
            "—",
            `له: ${formatExactAmount(parseStoredFiniteNumber(b.credit) ?? 0)} | عليه: ${formatExactAmount(parseStoredFiniteNumber(b.debit) ?? 0)}`,
            "قيد جاري مستقل",
            "partner_current_account_entries (مستقل — لم يُدمج)",
            b.description || "—",
          ]);
        }
      } else {
        csvRows.push(["", "", badrRightsStatus === "error" || (badrFyError && badrIncError) ? "تعذرت القراءة" : "جاري التحميل", "", "", "", ""]);
      }

      csvRows.push(["", "", "", "", "", "", ""]);
      csvRows.push(["", "المقدمات النقدية (على 5 سنوات — بند مستقل)", "لا علاقة لها بالإيجارات المقدمة (650,000)", advancesSummaryStatusText, "", "", ""]);
      if (isAdvancesOwnerSynced && advancesStatus !== "loading" && advancesStatus !== "error") {
        csvRows.push(["", "السنة", "المبلغ (ر.ي)", "الحالة", "المصدر", "", ""]);
        for (const y of BADR_ADVANCE_YEARS) {
          const parsed = parseAdvanceAmount(advanceInputs[y]);
          csvRows.push([
            "",
            y,
            parsed.valid ? formatExactAmount(parsed.value) : `غير صالحة: ${formatRawValueForDisplay(advanceInputs[y])}`,
            advancesSummaryStatusText,
            "partnership_legal_documents (badr_shop_advances_memo)",
            "",
            "",
          ]);
        }
        csvRows.push([
          "",
          "إجمالي المقدمات النقدية",
          currentInputValidation.allValid ? formatExactAmount(currentInputValidation.total) : "غير مكتمل",
          advancesSummaryStatusText,
          "بند مستقل تماماً — لا دمج مع أي بند آخر",
          "",
          "",
        ]);
      } else {
        csvRows.push(["", "", advancesSummaryStatusText, "", "", "", ""]);
      }

      csvRows.push(["", "", "", "", "", "", ""]);
      csvRows.push(["", "الإيجارات المقدمة (بند مستقل — أصل للمنشأة prepaidRent)", "خارج رصيد ملكية الشريك", "", "", "", ""]);
      csvRows.push(["", "المبلغ (ر.ي)", formatExactAmount(summaryPrepaidRentValue), "أصل للمنشأة (prepaidRent)", `${formatExactAmount(BADR_PREPAID_RENT_ANNUAL)}/سنة × ${BADR_PREPAID_RENT_YEARS} سنة`, summaryPrepaidRentSourceNote, ""]);
      csvRows.push(["", "الطبيعة المحاسبية", "دفعه المدير من حساب المحل لصاحب العمارة", "ليست قرضاً", "ليست من حساب بدر الشخصي", "لا تُسجّل في جاري بدر دائناً ولا مديناً", "ممنوع إدخالها في مستحقات بدر أو المقدمات"]);
    }

    csvRows.push(["", "", "", "", "", "", ""]);
    csvRows.push(["", "الملخص النهائي (كل بند بطبيعته ومصدره — لا يُحسب صافي نهائي شامل)", "", "", "", "", ""]);
    csvRows.push(["", "إجمالي له (دائن) لكل السنوات", formatExactAmount(allYearsTotalCredits), "ر.ي", "", "", ""]);
    csvRows.push(["", "إجمالي عليه (مدين) لكل السنوات", formatExactAmount(allYearsTotalDebits), "ر.ي", "", "", ""]);
    csvRows.push(["", "صافي رصيد الملكية لبدر (له − عليه) — من الجدول الرئيسي", formatExactAmount(allYearsNetEquity), "ر.ي", "", "", ""]);
    if (verifiedBadrPartner) {
      csvRows.push([
        "",
        "إجمالي المرتبات المعتمدة (2022–2024)",
        summaryApprovedSalariesValue !== null ? formatExactAmount(summaryApprovedSalariesValue) : "غير متاح",
        hasRightsSummaryCaveat ? "يتضمن نقص/تعارض/تكرار مستبعد" : "معتمدة — خارج الملكية",
        "",
        "",
        "",
      ]);
      csvRows.push([
        "",
        "إجمالي المرتبات غير المعتمدة (2025–2026)",
        summaryUnapprovedSalariesValue !== null ? formatExactAmount(summaryUnapprovedSalariesValue) : "غير متاح",
        "تنبيه: قيد الاستكمال — مصدر fiscal_years فقط",
        "",
        "",
        "",
      ]);
      csvRows.push([
        "",
        "إجمالي المكافآت المعتمدة",
        summaryApprovedBonusesValue !== null ? formatExactAmount(summaryApprovedBonusesValue) : "غير متاح",
        hasRightsSummaryCaveat ? "يتضمن نقص/تعارض/تكرار مستبعد" : "معتمدة — خارج الملكية",
        "",
        "",
        "",
      ]);
      csvRows.push([
        "",
        "إجمالي المقدمات النقدية (على 5 سنوات — بند مستقل)",
        summaryAdvancesValue !== null ? formatExactAmount(summaryAdvancesValue) : `${currentInputValidation.allValid ? `${formatExactAmount(currentInputValidation.total)} (${advancesSummaryStatusText})` : advancesSummaryStatusText}`,
        "بند مستقل تماماً",
        "",
        "",
        "",
      ]);
      csvRows.push([
        "",
        "إجمالي الإيجارات المقدمة (بند مستقل — أصل للمنشأة prepaidRent)",
        formatExactAmount(summaryPrepaidRentValue),
        "أصل للمنشأة — ليست قرضاً ولا ضمن مستحقات بدر أو المقدمات",
        "",
        "",
        "",
      ]);
      csvRows.push([
        "",
        "ملاحظة محاسبية",
        "لا يُحسب صافي نهائي شامل — كل بند بطبيعته ومصدره",
        "ممنوع إدخال 650,000 ضمن مستحقات بدر أو ضمن المقدمات 1,660,000",
        "",
        "",
        "",
      ]);
    }

    downloadPartnershipCsv(
      `كشف_حساب_الشريك_${selectedPartner.name}_${cleanSlug}.csv`,
      [
        "#",
        "التاريخ",
        "النوع",
        "البيان",
        "له (دائن)",
        "عليه (مدين)",
        "الرصيد التراكمي",
      ],
      csvRows
    );
    setNoticeMessage("تم تصدير كشف الحساب بصيغة CSV بنجاح.");
  };

  const whatsappHref = useMemo(() => {
    if (!selectedPartner || !isLedgerSynced) return null;
    const phone = normalizePhone(selectedPartner.phone);
    if (!phone) return null;
    const fullPhone = phone.startsWith("967") ? phone : `967${phone}`;
    const debtLine =
      !verifiedBadrPartner && totalLoanAmount > 0
        ? `\n- دين منفصل على الشراكة: ${formatExactAmount(totalLoanAmount)} ر.ي (غير مضاف لرصيد الملكية)`
        : "";
    const msg = encodeURIComponent(
      `الأستاذ الشريك المحترم / ${selectedPartner.name}\nالسلام عليكم ورحمة الله وبركاته،\n\nملخص كشف الحساب الجاري (${startDate} إلى ${endDate}):\n- عدد الأسهم: ${selectedPartner.shares} سهم (${formatPercent(selectedSharePercent)})\n- إجمالي الدائن: ${formatExactAmount(totalCredits)} ر.ي\n- إجمالي المدين: ${formatExactAmount(totalDebits)} ر.ي\n- الرصيد الصافي: ${formatExactAmount(finalBalance)} ر.ي${debtLine}\n\nمع التحية،\n${companyName}`
    );
    return `https://wa.me/${fullPhone}?text=${msg}`;
  }, [
    selectedPartner,
    verifiedBadrPartner,
    isLedgerSynced,
    startDate,
    endDate,
    selectedSharePercent,
    totalCredits,
    totalDebits,
    finalBalance,
    totalLoanAmount,
    companyName,
  ]);

  return (
    <div className="space-y-6 animate-in fade-in" dir="rtl">
      {/* Error Banner (No Silent Failure) */}
      {visibleErrorMessage && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-950/60 border border-rose-500/60 text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-xs leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <strong className="block text-rose-300 mb-0.5">خطأ في جلب بيانات كشف الحساب من Supabase</strong>
              <span>{visibleErrorMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRefresh()}
            className="min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* Transient Notice Banner */}
      {noticeMessage && (
        <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{noticeMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeMessage(null)}
            className="text-emerald-300 hover:text-white p-1 cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Filter and Partner Picker */}
      <div className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 flex flex-col gap-4 shadow-lg shadow-black/20">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                اختيار الشريك ({visiblePartners.length} شريك):
              </label>
              <select
                value={selectedPartner ? selectedPartnerName : ""}
                onChange={(e) => setSelectedPartnerName(e.target.value)}
                disabled={loadingPartners || !isPartnersSynced || visiblePartners.length === 0}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-xs text-slate-200 font-bold focus:outline-none transition-colors disabled:opacity-50"
              >
                {visiblePartners.length === 0 ? (
                  <option value="">
                    {loadingPartners || !isPartnersSynced ? "جاري تحميل الشركاء..." : "لا يوجد شركاء"}
                  </option>
                ) : (
                  visiblePartners.map((p) => {
                    const pct = totalShares > 0 ? (Number(p.shares || 0) / totalShares) * 100 : 0;
                    return (
                      <option key={p.id || p.name} value={p.name}>
                        {p.name} — {p.shares} سهم ({formatPercent(pct)})
                      </option>
                    );
                  })
                )}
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

            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">بحث في الحركات:</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="وصف، سنة، نوع..."
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg pr-9 pl-3 text-xs text-slate-200 focus:outline-none transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => handleRefresh()}
              disabled={loadingPartners || loadingLedger}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#C9A227] shrink-0 ${
                  loadingPartners || loadingLedger ? "animate-spin" : ""
                }`}
              />
              <span>تحديث</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportCSV()}
              disabled={!selectedPartner || !isLedgerSynced || filteredEntries.length === 0}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>CSV</span>
            </button>

            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-emerald-400 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-emerald-600 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>واتساب</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setNoticeMessage("لا يوجد رقم هاتف مسجل لهذا الشريك في قاعدة البيانات.")
                }
                disabled={!selectedPartner || !isLedgerSynced}
                className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-400 bg-[#0A192F] border border-[#1E3A8A]/50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>واتساب</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsPrintModalOpen(true)}
              disabled={!selectedPartner || !isLedgerSynced}
              className="min-h-[40px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>طباعة</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E3A8A]/40">
          <div className="inline-flex rounded-lg bg-[#0A192F] p-1 border border-[#1E3A8A]/60 gap-1">
            <button
              type="button"
              onClick={() => setStatementLayoutMode("official")}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                statementLayoutMode === "official"
                  ? "bg-[#C9A227] text-[#0A192F]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              العرض الرسمي (صفحتان A4)
            </button>
            <button
              type="button"
              onClick={() => setStatementLayoutMode("detailed")}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                statementLayoutMode === "detailed"
                  ? "bg-[#C9A227] text-[#0A192F]"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              التفاصيل وتعديل المقدمات
            </button>
          </div>
          {statementLayoutMode === "official" && selectedPartner && (
            <button
              type="button"
              onClick={() => handleOfficialTwoPagePrint()}
              disabled={!isLedgerSynced}
              className="min-h-[34px] px-3 rounded-lg text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>طباعة PDF (صفحتان A4)</span>
            </button>
          )}
        </div>
      </div>

      {/* Empty Partners State */}
      {!loadingPartners && isPartnersSynced && visiblePartners.length === 0 && !visibleErrorMessage && (
        <div className="p-10 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 text-center space-y-3">
          <Users className="w-10 h-10 text-[#C9A227]/60 mx-auto" />
          <h3 className="text-sm font-bold text-white">
            لا يوجد شركاء مسجلون لهذه المنشأة ({cleanSlug})
          </h3>
          <p className="text-xs text-slate-400">
            أضف الشركاء في تبويب «دليل الشركاء» لتظهر كشوف حساب الشركاء هنا مباشرةً من Supabase.
          </p>
          <button
            type="button"
            onClick={() => handleRefresh()}
            className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>🔄 تحديث</span>
          </button>
        </div>
      )}

      {/* Official 2-Page A4 View (SAP Fiori Dark) */}
      {selectedPartner && statementLayoutMode === "official" && renderOfficialTwoPageDocument(false)}

      {/* Detailed Interactive & Shop Advances Editor Mode */}
      {selectedPartner && statementLayoutMode === "detailed" && (
        <>
      {/* Summary KPI Cards */}
      {selectedPartner && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">الشريك والحصة</span>
            <span className="text-base font-bold text-white flex items-center gap-1.5 truncate">
              {selectedPartner.name}
              {isBadrPartnerName(selectedPartner.name) && (
                <span title="إدارة الشراكة" className="inline-flex shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                </span>
              )}
            </span>
            <span className="text-xs text-[#C9A227] font-mono font-bold mt-1 block">
              {selectedPartner.shares} سهم من {totalShares} · {formatPercent(selectedSharePercent)}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              سنة الانضمام: {selectedPartner.join_year}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">إجمالي الدائن (مساهمات + أرباح)</span>
            <span className="text-lg font-black text-emerald-400 font-mono tabular-nums truncate block">
              {isLedgerSynced ? `${formatExactAmount(totalCredits)} ر.ي` : "—"}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1 font-mono">
              {isLedgerSynced
                ? `مساهمات: ${formatExactAmount(totalCapitalCredit)} · أرباح: ${formatExactAmount(totalProfitCredit)}${!verifiedBadrPartner && totalLoanAmount > 0 ? ` · دين منفصل: ${formatExactAmount(totalLoanAmount)}` : ""}`
                : "جاري المزامنة..."}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">إجمالي المدين (مسحوبات)</span>
            <span className="text-lg font-black text-rose-400 font-mono tabular-nums truncate block">
              {isLedgerSynced ? `${formatExactAmount(totalDebits)} ر.ي` : "—"}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              {isLedgerSynced ? `نقدية وبضاعة (${visibleWithdrawals.length} حركة مسجلة)` : "جاري المزامنة..."}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">الرصيد الصافي (الملكية + الجاري)</span>
            <span className={`text-lg font-black font-mono tabular-nums truncate block ${isLedgerSynced ? (finalBalance >= 0 ? "text-emerald-400" : "text-rose-400") : "text-slate-400"}`}>
              {isLedgerSynced ? `${formatExactAmount(finalBalance)} ر.ي` : "—"}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              {isLedgerSynced ? (finalBalance >= 0 ? "رصيد دائن لصالح الشريك" : "رصيد مدين على الشريك") : "جاري المزامنة..."}
            </span>
          </div>
        </div>
      )}

      {/* Separate Debt Badge (partner_loan excluded from equity balance; never shown as Badr loan) */}
      {selectedPartner && !verifiedBadrPartner && loanEntries.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-950/35 border border-[#C9A227]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Scale className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-[#C9A227]">
                  دين منفصل على الشراكة (قرض شريك — خارج رصيد الملكية)
                </span>
                <span className="px-2 py-0.5 rounded bg-[#C9A227]/20 text-[#C9A227] border border-[#C9A227]/40 text-[10px] font-bold">
                  partner_loan
                </span>
              </div>
              <div className="text-xs text-slate-300 space-y-0.5">
                {loanEntries.map((ln) => (
                  <div key={ln.id || `${ln.fiscal_year}-${ln.amount}`}>
                    سنة {ln.fiscal_year}:{" "}
                    <strong className="font-mono text-white">
                      {formatExactAmount(ln.amount)} ر.ي
                    </strong>{" "}
                    — {ln.description || "قرض شريك مستحق السداد بشكل مستقل"}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="text-right sm:text-left shrink-0">
            <span className="text-[10px] text-slate-400 block">إجمالي الدين المستقل</span>
            <span className="text-lg font-black font-mono tabular-nums text-[#C9A227]">
              {formatExactAmount(effectiveDebtBadgeAmount || BADR_PARTNERSHIP_DEBT)} ر.ي
            </span>
          </div>
        </div>
      )}

      {verifiedBadrPartner && (
        <section
          aria-label="مرتبات الشريك بدر"
          className={`p-4 md:p-5 rounded-xl bg-[#112240] shadow-lg shadow-black/20 space-y-4 border ${
            badrRightsStatus === "error" || (badrFyError && badrIncError)
              ? "border-rose-500/60"
              : badrFyError || badrIncError || badrRightsSummary.salaryConflictCount > 0 || badrRightsSummary.anyDuplicateYears
              ? "border-amber-500/60"
              : "border-emerald-500/45"
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm md:text-base font-black text-white flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>مرتبات الشريك بدر</span>
                </h3>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                  مستقل — خارج رصيد الملكية
                </span>
                {isBadrRightsSynced && badrRightsSummary.salaryConflictCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                    يوجد تعارض بين الجدولين ({badrRightsSummary.salaryConflictCount})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span>مرتبات الشريك المدير السنوية المسجّلة فعلياً في قاعدة البيانات (partnership_fiscal_years / قائمة الدخل) — معروضة بشكل مستقل دون دمجها مع المكافآت أو «مقدمات على المحل» أو الرصيد التراكمي، ودون أي قيم افتراضية عند غياب السجل.</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadBadrRights(cleanSlug, currentOwnerKey, verifiedBadrPartner.name)}
              disabled={badrRightsStatus === "loading"}
              className="min-h-[36px] px-3 rounded-lg text-xs font-bold text-slate-200 bg-[#0A192F] border border-[#1E3A8A]/60 hover:bg-[#1E3A8A]/60 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${badrRightsStatus === "loading" || !isBadrRightsSynced ? "animate-spin" : ""}`} />
              <span>إعادة تحميل المرتبات</span>
            </button>
          </div>

          {(badrFyError || badrIncError) && (
            <div role="alert" className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/60 text-rose-100 text-xs space-y-1">
              {badrFyError && <div className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /><span>{badrFyError}</span></div>}
              {badrIncError && <div className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /><span>{badrIncError}</span></div>}
            </div>
          )}

          {!isBadrRightsSynced || badrRightsStatus === "loading" ? (
            <div className="p-5 rounded-lg bg-[#0A192F]/70 border border-[#1E3A8A]/40 text-center text-xs text-slate-400">
              جاري تحميل مرتبات الشريك بدر من قاعدة البيانات...
            </div>
          ) : badrRightsStatus === "error" || (badrFyError && badrIncError) ? (
            <div className="p-4 rounded-lg bg-[#0A192F]/70 border border-rose-500/40 text-center text-xs text-rose-200">
              تعذرت قراءة مصادر المرتبات — لم تُعرض أو تُحسب أي قيم افتراضية.
            </div>
          ) : badrAnnualRightsRows.length === 0 && badrSalaryLedgerEntries.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#0A192F]/70 border border-[#1E3A8A]/40 text-center text-xs text-slate-300">
              {badrFyError || badrIncError || badrPcaeError
                ? "لا توجد سجلات مرتبات في المصادر التي نجحت قراءتها — تعذرت قراءة مصدر آخر، لذلك لا يُجزم بعدم وجود سجلات."
                : `لا توجد سجلات مرتبات مسجّلة لبدر في قاعدة البيانات لهذه المنشأة (${cleanSlug}).`}
            </div>
          ) : (
            <div className="space-y-3">
              {badrAnnualRightsRows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[#1E3A8A]/50 bg-[#0A192F]/70">
                  <table className="w-full text-right text-xs min-w-[680px]">
                    <thead className="bg-[#0A192F] text-emerald-300 border-b border-[#1E3A8A]/60">
                      <tr>
                        <th className="py-2.5 px-3 whitespace-nowrap">السنة</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">الراتب (ر.ي)</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">الحالة</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">المصدر</th>
                        <th className="py-2.5 px-3">التحقق</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                      {badrAnnualRightsRows.map((row) => (
                        <tr key={`sal-${row.fiscalYear}`} className="hover:bg-[#1E3A8A]/20">
                          <td className="py-2.5 px-3 font-mono font-bold text-[#C9A227] whitespace-nowrap">{row.fiscalYear}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums font-black text-emerald-400 whitespace-nowrap">
                            {row.hasDuplicateFy || row.hasDuplicateInc
                              ? "مكرر — لم يُجمع"
                              : row.salaryConflict
                              ? <span className="text-amber-300 font-normal">تعارض — لم يُجمع</span>
                              : row.salaryValue !== null
                              ? `${formatExactAmount(row.salaryValue)} ر.ي`
                              : <span className="text-slate-400 font-normal">غير مسجّل</span>}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {row.fyOnlyUnapproved ? (
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                                غير معتمدة — قيد الاستكمال
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[10px] font-bold">
                                معتمدة{row.fyStatus === "closed" ? " (مقفلة)" : row.fyStatus === "open" ? " (مفتوحة)" : ""}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-300">
                            {row.hasDuplicateFy || row.hasDuplicateInc ? "تكرار في السجلات" : getRightSourceLabel(row.salarySource)}
                          </td>
                          <td className="py-2.5 px-3 text-[11px]">
                            {row.hasDuplicateFy || row.hasDuplicateInc ? (
                              <span className="text-rose-300">رُصد أكثر من سجل لنفس السنة المالية؛ أُوقف الجمع لهذه السنة.</span>
                            ) : row.salaryInternalConflict ? (
                              <span className="text-amber-300 font-mono">تعارض داخلي في قائمة الدخل: {row.incSalaryDetail}</span>
                            ) : row.salaryConflict ? (
                              <span className="text-amber-300 font-mono">
                                السنوات المالية: {row.fySalary !== null ? formatExactAmount(row.fySalary) : "—"} | قائمة الدخل ({row.incSalaryDetail || "—"}): {row.incSalary !== null ? formatExactAmount(row.incSalary) : "—"}
                              </span>
                            ) : row.fyOnlyUnapproved ? (
                              <span className="text-amber-300 font-bold">غير معتمدة — fiscal_years فقط — قيد الاستكمال</span>
                            ) : row.isFyOnlyYear ? (
                              <span className="text-slate-300">مصدر fiscal_years فقط</span>
                            ) : row.salarySource === "both_match" ? (
                              <span className="text-emerald-300">متطابق</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-[#0A192F] border-t border-emerald-500/40 font-black divide-y divide-[#1E3A8A]/40">
                      <tr>
                        <td className="py-2.5 px-3 text-emerald-300 whitespace-nowrap">
                          إجمالي المرتبات المعتمدة (2022–2024) ({badrRightsSummary.approvedSalaryYears} سنة)
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                          {badrRightsSummary.approvedSalaryYears > 0 ? `${formatExactAmount(badrRightsSummary.approvedSalariesTotal)} ر.ي` : "0 ر.ي"}
                        </td>
                        <td colSpan={3} className="py-2.5 px-3 text-[10px] font-normal text-slate-400">
                          {badrRightsSummary.salaryConflictCount > 0
                            ? `استُبعدت ${badrRightsSummary.salaryConflictCount} سنة متعارضة من الإجمالي لمنع التقدير أو الازدواجية.`
                            : "مستقل — خارج رصيد الملكية · يجمع كل سنة معتمدة مرة واحدة فقط."}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-3 text-amber-300 whitespace-nowrap">
                          إجمالي المرتبات غير المعتمدة (2025–2026) ({badrRightsSummary.unapprovedSalaryYears} سنة)
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-amber-300 whitespace-nowrap">
                          {badrRightsSummary.unapprovedSalaryYears > 0 ? `${formatExactAmount(badrRightsSummary.unapprovedSalariesTotal)} ر.ي` : "0 ر.ي"}
                        </td>
                        <td colSpan={3} className="py-2.5 px-3 text-[10px] font-bold text-amber-300">
                          تنبيه: قيد الاستكمال — غير معتمدة (مصدر partnership_fiscal_years فقط، لم تُدمج مع المعتمدة).
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}

              {badrPcaeError && (
                <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/40 text-amber-200 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>تعذر فحص قيود الرواتب في جاري الشريك: {badrPcaeError}</span>
                </div>
              )}

              {badrSalaryLedgerEntries.length > 0 && (
                <div className="p-3 rounded-lg bg-[#0A192F]/70 border border-emerald-500/30 space-y-2">
                  <div className="text-[11px] font-bold text-emerald-300">
                    قيود رواتب مسجّلة في جاري الشريك (partner_current_account_entries — للعرض المستقل دون دمج مع الجدول أعلاه):
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-[11px] min-w-[540px]">
                      <thead className="text-slate-400 border-b border-[#1E3A8A]/40">
                        <tr>
                          <th className="py-1.5 px-2">التاريخ</th>
                          <th className="py-1.5 px-2">السنة</th>
                          <th className="py-1.5 px-2">البيان</th>
                          <th className="py-1.5 px-2">دائن (له)</th>
                          <th className="py-1.5 px-2">مدين (عليه)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/25 text-slate-200">
                        {badrSalaryLedgerEntries.map((r, i) => (
                          <tr key={r.id || `sl-${i}`}>
                            <td className="py-1.5 px-2 font-mono whitespace-nowrap">{r.entry_date || "—"}</td>
                            <td className="py-1.5 px-2 font-mono whitespace-nowrap">{r.fiscal_year}</td>
                            <td className="py-1.5 px-2">{r.description || "—"}</td>
                            <td className="py-1.5 px-2 font-mono text-emerald-400 whitespace-nowrap">{parseStoredFiniteNumber(r.credit) ? formatYER(parseStoredFiniteNumber(r.credit) as number) : "—"}</td>
                            <td className="py-1.5 px-2 font-mono text-rose-400 whitespace-nowrap">{parseStoredFiniteNumber(r.debit) ? formatYER(parseStoredFiniteNumber(r.debit) as number) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t border-[#1E3A8A]/50 font-bold">
                        <tr>
                          <td colSpan={3} className="py-1.5 px-2 text-slate-300">صافي قيود الرواتب في جاري الشريك</td>
                          <td colSpan={2} className="py-1.5 px-2 font-mono text-emerald-400 whitespace-nowrap">{formatYER(badrRightsSummary.totalSalaryLedgerNet)} ر.ي</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {verifiedBadrPartner && (
        <section
          aria-label="مكافآت الشريك بدر"
          className={`p-4 md:p-5 rounded-xl bg-[#112240] shadow-lg shadow-black/20 space-y-4 border ${
            badrRightsStatus === "error" || (badrFyError && badrIncError)
              ? "border-rose-500/60"
              : badrFyError || badrIncError || badrRightsSummary.mgmtFeeConflictCount > 0 || badrRightsSummary.anyDuplicateYears
              ? "border-amber-500/60"
              : "border-sky-500/45"
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm md:text-base font-black text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>مكافآت الشريك بدر</span>
                </h3>
                <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/40 text-[10px] font-bold">
                  مستقل — خارج رصيد الملكية
                </span>
                {isBadrRightsSynced && badrRightsSummary.mgmtFeeConflictCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                    يوجد تعارض بين الجدولين ({badrRightsSummary.mgmtFeeConflictCount})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span>مكافأة الإدارة السنوية (10% أو النسبة المحفوظة) وأي مكافآت مسجّلة في جاري الشريك (مثل مكافأة إدارة الشهرة إن وجدت) — معروضة بشكل مستقل دون دمجها مع المرتبات أو «مقدمات على المحل» أو الرصيد التراكمي، ودون أي قيم افتراضية عند غياب السجل.</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadBadrRights(cleanSlug, currentOwnerKey, verifiedBadrPartner.name)}
              disabled={badrRightsStatus === "loading"}
              className="min-h-[36px] px-3 rounded-lg text-xs font-bold text-slate-200 bg-[#0A192F] border border-[#1E3A8A]/60 hover:bg-[#1E3A8A]/60 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-sky-400 ${badrRightsStatus === "loading" || !isBadrRightsSynced ? "animate-spin" : ""}`} />
              <span>إعادة تحميل المكافآت</span>
            </button>
          </div>

          {(badrFyError || badrIncError) && (
            <div role="alert" className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/60 text-rose-100 text-xs space-y-1">
              {badrFyError && <div className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /><span>{badrFyError}</span></div>}
              {badrIncError && <div className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /><span>{badrIncError}</span></div>}
            </div>
          )}

          {!isBadrRightsSynced || badrRightsStatus === "loading" ? (
            <div className="p-5 rounded-lg bg-[#0A192F]/70 border border-[#1E3A8A]/40 text-center text-xs text-slate-400">
              جاري تحميل مكافآت الشريك بدر من قاعدة البيانات...
            </div>
          ) : badrRightsStatus === "error" || (badrFyError && badrIncError) ? (
            <div className="p-4 rounded-lg bg-[#0A192F]/70 border border-rose-500/40 text-center text-xs text-rose-200">
              تعذرت قراءة مصادر المكافآت — لم تُعرض أو تُحسب أي قيم افتراضية.
            </div>
          ) : badrAnnualRightsRows.length === 0 && badrBonusLedgerEntries.length === 0 ? (
            <div className="p-4 rounded-lg bg-[#0A192F]/70 border border-[#1E3A8A]/40 text-center text-xs text-slate-300">
              {badrFyError || badrIncError || badrPcaeError
                ? "لا توجد سجلات مكافآت في المصادر التي نجحت قراءتها — تعذرت قراءة مصدر آخر، لذلك لا يُجزم بعدم وجود سجلات."
                : `لا توجد سجلات مكافآت إدارة أو مكافآت مسجّلة لبدر في قاعدة البيانات لهذه المنشأة (${cleanSlug}).`}
            </div>
          ) : (
            <div className="space-y-3">
              {badrAnnualRightsRows.length > 0 && (
                <div className="overflow-x-auto rounded-lg border border-[#1E3A8A]/50 bg-[#0A192F]/70">
                  <table className="w-full text-right text-xs min-w-[740px]">
                    <thead className="bg-[#0A192F] text-sky-300 border-b border-[#1E3A8A]/60">
                      <tr>
                        <th className="py-2.5 px-3 whitespace-nowrap">السنة</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">النسبة</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">المبلغ (ر.ي)</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">الحالة</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">المصدر</th>
                        <th className="py-2.5 px-3">التحقق</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                      {badrAnnualRightsRows.map((row) => (
                        <tr key={`bon-${row.fiscalYear}`} className="hover:bg-[#1E3A8A]/20">
                          <td className="py-2.5 px-3 font-mono font-bold text-[#C9A227] whitespace-nowrap">{row.fiscalYear}</td>
                          <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                            {row.hasDuplicateFy || row.hasDuplicateInc
                              ? "—"
                              : row.mgmtFeePercent !== null
                              ? `${row.mgmtFeePercent}%`
                              : <span className="text-slate-400">غير مسجّل</span>}
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums font-black text-sky-300 whitespace-nowrap">
                            {row.hasDuplicateFy || row.hasDuplicateInc
                              ? "مكرر — لم يُجمع"
                              : row.mgmtFeeConflict
                              ? <span className="text-amber-300 font-normal">تعارض — لم يُجمع</span>
                              : row.mgmtFeeAmount !== null
                              ? `${formatExactAmount(row.mgmtFeeAmount)} ر.ي`
                              : <span className="text-slate-400 font-normal">غير مسجّل</span>}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {row.fyOnlyUnapproved ? (
                              <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                                غير معتمدة — قيد الاستكمال
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/35 text-[10px] font-bold">
                                معتمدة
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-300">
                            {row.hasDuplicateFy || row.hasDuplicateInc ? "تكرار في السجلات" : getRightSourceLabel(row.mgmtFeeSource)}
                          </td>
                          <td className="py-2.5 px-3 text-[11px]">
                            {row.hasDuplicateFy || row.hasDuplicateInc ? (
                              <span className="text-rose-300">رُصد أكثر من سجل لنفس السنة المالية؛ أُوقف الجمع لهذه السنة.</span>
                            ) : row.mgmtFeeInternalConflict ? (
                              <span className="text-amber-300 font-mono">تعارض داخلي في قائمة الدخل: {row.incMgmtDetail}</span>
                            ) : row.mgmtFeeConflict || row.mgmtFeePercentConflict ? (
                              <span className="text-amber-300 font-mono">
                                {row.mgmtFeeConflict ? `السنوات المالية: ${row.fyMgmtAmount !== null ? formatExactAmount(row.fyMgmtAmount) : "—"} | قائمة الدخل (${row.incMgmtDetail || "—"}): ${row.incMgmtAmount !== null ? formatExactAmount(row.incMgmtAmount) : "—"}` : ""}
                                {row.mgmtFeeConflict && row.mgmtFeePercentConflict ? " · " : ""}
                                {row.mgmtFeePercentConflict ? `النسبة (${row.fyMgmtPercent ?? "—"}% مقابل ${row.incMgmtPercent ?? "—"}%)` : ""}
                              </span>
                            ) : row.fyOnlyUnapproved ? (
                              <span className="text-amber-300 font-bold">غير معتمدة — fiscal_years فقط — قيد الاستكمال</span>
                            ) : row.isFyOnlyYear ? (
                              <span className="text-slate-300">مصدر fiscal_years فقط</span>
                            ) : row.mgmtFeeSource === "both_match" ? (
                              <span className="text-emerald-300">متطابق</span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-[#0A192F] border-t border-sky-500/40 font-black divide-y divide-[#1E3A8A]/40">
                      <tr>
                        <td colSpan={2} className="py-2.5 px-3 text-sky-300 whitespace-nowrap">
                          إجمالي المكافآت المعتمدة ({badrRightsSummary.approvedMgmtFeeYears} سنة)
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums text-sky-300 whitespace-nowrap">
                          {badrRightsSummary.approvedMgmtFeeYears > 0 ? `${formatExactAmount(badrRightsSummary.approvedMgmtFeesTotal)} ر.ي` : "0 ر.ي"}
                        </td>
                        <td colSpan={3} className="py-2.5 px-3 text-[10px] font-normal text-slate-400">
                          {badrRightsSummary.mgmtFeeConflictCount > 0
                            ? `استُبعدت ${badrRightsSummary.mgmtFeeConflictCount} سنة متعارضة من الإجمالي لمنع التقدير أو الازدواجية.`
                            : "مستقل — خارج رصيد الملكية · يجمع كل سنة معتمدة مرة واحدة فقط."}
                        </td>
                      </tr>
                      {badrRightsSummary.unapprovedMgmtFeeYears > 0 && (
                        <tr>
                          <td colSpan={2} className="py-2.5 px-3 text-amber-300 whitespace-nowrap">
                            إجمالي المكافآت غير المعتمدة (2025–2026) ({badrRightsSummary.unapprovedMgmtFeeYears} سنة)
                          </td>
                          <td className="py-2.5 px-3 font-mono tabular-nums text-amber-300 whitespace-nowrap">
                            {formatExactAmount(badrRightsSummary.unapprovedMgmtFeesTotal)} ر.ي
                          </td>
                          <td colSpan={3} className="py-2.5 px-3 text-[10px] font-bold text-amber-300">
                            قيد الاستكمال — غير معتمدة (مصدر partnership_fiscal_years فقط).
                          </td>
                        </tr>
                      )}
                    </tfoot>
                  </table>
                </div>
              )}

              {badrPcaeError && (
                <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/40 text-amber-200 text-[11px] flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>تعذر فحص قيود المكافآت في جاري الشريك: {badrPcaeError}</span>
                </div>
              )}

              {badrBonusLedgerEntries.length > 0 && (
                <div className="p-3 rounded-lg bg-[#0A192F]/70 border border-sky-500/30 space-y-2">
                  <div className="text-[11px] font-bold text-sky-300">
                    مكافآت مسجّلة في جاري الشريك (partner_current_account_entries — للعرض المستقل دون دمج مع مكافأة الإدارة السنوية أعلاه):
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-[11px] min-w-[540px]">
                      <thead className="text-slate-400 border-b border-[#1E3A8A]/40">
                        <tr>
                          <th className="py-1.5 px-2">التاريخ</th>
                          <th className="py-1.5 px-2">السنة</th>
                          <th className="py-1.5 px-2">البيان</th>
                          <th className="py-1.5 px-2">دائن (له)</th>
                          <th className="py-1.5 px-2">مدين (عليه)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/25 text-slate-200">
                        {badrBonusLedgerEntries.map((r, i) => (
                          <tr key={r.id || `bn-${i}`}>
                            <td className="py-1.5 px-2 font-mono whitespace-nowrap">{r.entry_date || "—"}</td>
                            <td className="py-1.5 px-2 font-mono whitespace-nowrap">{r.fiscal_year}</td>
                            <td className="py-1.5 px-2">{r.description || "—"}</td>
                            <td className="py-1.5 px-2 font-mono text-emerald-400 whitespace-nowrap">{parseStoredFiniteNumber(r.credit) ? formatYER(parseStoredFiniteNumber(r.credit) as number) : "—"}</td>
                            <td className="py-1.5 px-2 font-mono text-rose-400 whitespace-nowrap">{parseStoredFiniteNumber(r.debit) ? formatYER(parseStoredFiniteNumber(r.debit) as number) : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t border-[#1E3A8A]/50 font-bold">
                        <tr>
                          <td colSpan={3} className="py-1.5 px-2 text-slate-300">صافي قيود المكافآت في جاري الشريك</td>
                          <td colSpan={2} className="py-1.5 px-2 font-mono text-sky-300 whitespace-nowrap">{formatYER(badrRightsSummary.totalBonusLedgerNet)} ر.ي</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {verifiedBadrPartner && (
        <section
          aria-label="مقدمات على المحل"
          className={`p-4 md:p-5 rounded-xl bg-[#112240] shadow-lg shadow-black/20 space-y-4 border ${
            advancesStatus === "error" || saveBlockedByConflict || (advancesStatus === "found" && (shopAdvancesVersion === null || !shopAdvancesDocId))
              ? "border-rose-500/60"
              : advancesStatus === "empty" || shopAdvancesDirty || loadedRowHadDataIssues
              ? "border-amber-500/60"
              : "border-[#C9A227]/50"
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm md:text-base font-black text-white">المقدمات النقدية (على 5 سنوات — بند مستقل)</h3>
                <span className="px-2 py-0.5 rounded bg-[#C9A227]/15 text-[#C9A227] border border-[#C9A227]/40 text-[10px] font-bold">
                  مستقل — خارج رصيد الملكية
                </span>
                {isAdvancesOwnerSynced && advancesStatus === "empty" && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-bold">قيم ابتدائية غير محفوظة</span>
                )}
                {isAdvancesOwnerSynced && advancesStatus === "found" && !shopAdvancesDirty && !loadedRowHadDataIssues && !saveBlockedByConflict && shopAdvancesDocId && shopAdvancesVersion !== null && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold font-mono">محفوظ · v{shopAdvancesVersion}</span>
                )}
                {isAdvancesOwnerSynced && advancesStatus === "found" && shopAdvancesDirty && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/40 text-[10px] font-bold">تعديلات محلية غير محفوظة</span>
                )}
                {isAdvancesOwnerSynced && advancesStatus === "found" && loadedRowHadDataIssues && (
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/40 text-[10px] font-bold">بيانات محفوظة تتطلب مراجعة</span>
                )}
                {saveBlockedByConflict && (
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/40 text-[10px] font-bold">تعارض / حالة سابقة — أعد التحميل</span>
                )}
                {isAdvancesOwnerSynced && advancesStatus === "error" && (
                  <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/40 text-[10px] font-bold">تعذرت القراءة — الحفظ معطّل</span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed flex items-start gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#C9A227] shrink-0 mt-0.5" />
                <span>بند مذكرة مستقل تماماً خارج الراتب والمكافأة والمسحوبات والقروض والأرباح والرصيد التراكمي، ولا ينشئ قيوداً محاسبية.</span>
              </p>
              {isAdvancesOwnerSynced && advancesStatus === "found" && shopAdvancesUpdatedAt && (
                <p className="text-[10px] text-slate-400 font-mono">آخر تحديث: {shopAdvancesUpdatedAt.slice(0, 19).replace("T", " ")}</p>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => void loadShopAdvances(cleanSlug, currentOwnerKey)}
                disabled={isSavingCurrentOwner || advancesStatus === "loading"}
                className="min-h-[38px] px-3 rounded-lg text-xs font-bold text-slate-200 bg-[#0A192F] border border-[#1E3A8A]/60 hover:bg-[#1E3A8A]/60 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${advancesStatus === "loading" || !isAdvancesOwnerSynced ? "animate-spin" : ""}`} />
                <span>إعادة تحميل البيانات</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSaveShopAdvances()}
                disabled={!canSaveShopAdvances}
                className="min-h-[38px] px-4 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {canSaveShopAdvances ? <Save className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                <span>{isSavingCurrentOwner ? "جاري الحفظ..." : "حفظ المقدمات"}</span>
              </button>
            </div>
          </div>

          {bgSaveNotice && (
            <div className="p-3 rounded-lg bg-sky-950/60 border border-sky-500/50 text-sky-100 text-xs flex items-start gap-2">
              <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>{bgSaveNotice}</span>
            </div>
          )}
          {shopAdvancesError && (
            <div role="alert" className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/60 text-rose-100 text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{shopAdvancesError}</span>
            </div>
          )}
          {shopAdvancesNotice && (
            <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{shopAdvancesNotice}</span>
            </div>
          )}

          {!isAdvancesOwnerSynced || advancesStatus === "loading" ? (
            <div className="p-6 rounded-lg bg-[#0A192F]/70 border border-[#1E3A8A]/40 text-center text-xs text-slate-400">جاري تحميل بيانات «مقدمات على المحل»...</div>
          ) : advancesStatus === "error" ? (
            <div className="p-4 rounded-lg bg-[#0A192F]/70 border border-rose-500/40 text-center text-xs text-rose-200">أُوقف عرض المبالغ والحفظ لتعذر القراءة دون استخدام أي قيم افتراضية.</div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                {BADR_ADVANCE_YEARS.map((year) => {
                  const isRawInvalid = invalidAdvanceYears.includes(year);
                  const isCurrentInvalid = currentInputValidation.invalidYears.includes(year);
                  const originalRaw = fieldsDataCorrupted ? "بنية fields_data غير صالحة" : formatRawValueForDisplay(rawFieldsData[year]);
                  return (
                    <div key={year} className={`p-3 rounded-lg bg-[#0A192F] border ${isCurrentInvalid ? "border-rose-500/70" : "border-[#1E3A8A]/60"}`}>
                      <label htmlFor={`badr-advance-${year}`} className="block text-[11px] font-bold text-[#C9A227] mb-1 font-mono">سنة {year}</label>
                      <input
                        id={`badr-advance-${year}`}
                        type="text"
                        inputMode="decimal"
                        value={advanceInputs[year]}
                        onChange={(e) => handleAdvanceInputChange(year, e.target.value)}
                        disabled={!canEditAdvances}
                        placeholder="أدخل مبلغاً صحيحاً"
                        className="w-full h-[38px] bg-[#112240] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-md px-2.5 text-xs text-white font-mono tabular-nums focus:outline-none disabled:opacity-50"
                      />
                      {isRawInvalid && <span className="block text-[10px] text-rose-300 mt-1 break-all">الأصل: {originalRaw}</span>}
                      {!isRawInvalid && isCurrentInvalid && <span className="block text-[10px] text-rose-300 mt-1">مطلوب رقم غير سالب</span>}
                    </div>
                  );
                })}
                <div className="p-3 rounded-lg bg-[#0A192F] border border-[#C9A227]/60 flex flex-col justify-center">
                  <span className="text-[11px] text-slate-400 block mb-1">إجمالي المقدمات</span>
                  {currentInputValidation.allValid ? (
                    <span className="text-base font-black text-[#C9A227] font-mono tabular-nums">{formatExactAmount(currentInputValidation.total)} ر.ي</span>
                  ) : (
                    <span className="text-xs font-bold text-rose-300">غير مكتمل</span>
                  )}
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    {advancesStatus === "empty" ? "غير محفوظ" : shopAdvancesDirty ? "تعديلات غير محفوظة" : "مطابق للمحفوظ"}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-[#C9A227]/40 bg-[#0A192F]/70">
                <table className="w-full text-right text-xs min-w-[320px]">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#C9A227]/40">
                    <tr>
                      <th className="py-2 px-3 whitespace-nowrap">السنة</th>
                      <th className="py-2 px-3 whitespace-nowrap">المبلغ (ر.ي)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                    {BADR_ADVANCE_YEARS.map((year) => {
                      const parsed = parseAdvanceAmount(advanceInputs[year]);
                      return (
                        <tr key={`adv-row-${year}`}>
                          <td className="py-2 px-3 font-mono font-bold text-[#C9A227] whitespace-nowrap">{year}</td>
                          <td className={`py-2 px-3 font-mono tabular-nums whitespace-nowrap ${parsed.valid ? "text-white font-bold" : "text-rose-300"}`}>
                            {parsed.valid ? `${formatExactAmount(parsed.value)} ر.ي` : `غير صالحة: ${formatRawValueForDisplay(advanceInputs[year])}`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-[#0A192F] border-t border-[#C9A227]/50 font-black">
                    <tr>
                      <td className="py-2.5 px-3 text-slate-200">إجمالي المقدمات</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-[#C9A227] whitespace-nowrap">
                        {currentInputValidation.allValid ? `${formatExactAmount(currentInputValidation.total)} ر.ي` : "غير مكتمل"}
                        <span className="mr-2 text-[10px] font-normal text-slate-400">({advancesSummaryStatusText})</span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {loadedRowHadDataIssues && advancesStatus === "found" && shopAdvancesDocId && shopAdvancesVersion !== null && (
                <div className="p-3.5 rounded-lg bg-amber-950/35 border border-amber-500/50 space-y-3 text-xs text-amber-100">
                  <div className="font-bold text-amber-300">مراجعة البيانات الأصلية قبل تأكيد الاستبدال:</div>
                  {fieldsDataCorrupted ? (
                    <pre className="p-2.5 rounded bg-[#0A192F] border border-rose-500/40 text-[11px] font-mono text-rose-200 whitespace-pre-wrap break-all max-h-40 overflow-y-auto" dir="ltr">{rawFieldsDataPreview}</pre>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-[11px] border border-amber-500/30 bg-[#0A192F]/80">
                        <thead className="bg-[#0A192F] text-amber-300">
                          <tr>
                            <th className="p-2 border-b border-amber-500/30">السنة</th>
                            <th className="p-2 border-b border-amber-500/30">الأصل المحفوظ</th>
                            <th className="p-2 border-b border-amber-500/30">القيمة الجديدة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-500/20 font-mono">
                          {BADR_ADVANCE_YEARS.map((y) => {
                            const pn = parseAdvanceAmount(advanceInputs[y]);
                            return (
                              <tr key={y}>
                                <td className="p-2 text-[#C9A227]">{y}</td>
                                <td className="p-2 text-rose-200 break-all">{formatRawValueForDisplay(rawFieldsData[y])}</td>
                                <td className="p-2 text-emerald-200">{pn.valid ? formatYER(pn.value) : `غير صالحة: ${formatRawValueForDisplay(advanceInputs[y])}`}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {extraFieldKeys.length > 0 && (
                    <div className="p-2.5 rounded bg-rose-950/50 border border-rose-500/40 text-[11px] text-rose-100 space-y-1">
                      <strong className="block text-rose-300">مفاتيح إضافية ستُستبدل عند الحفظ (سيُحتفظ بـ 2022–2026 فقط):</strong>
                      {extraFieldKeys.map((k) => <div key={k} className="font-mono break-all">{k}: {formatRawValueForDisplay(rawFieldsData[k])}</div>)}
                    </div>
                  )}
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmCorruptedOverwrite}
                      onChange={(e) => setConfirmCorruptedOverwrite(e.target.checked)}
                      disabled={!canEditAdvances || !currentInputValidation.allValid}
                      className="mt-0.5 accent-[#C9A227]"
                    />
                    <span>أقرّ بمراجعة القيم الأصلية والمفاتيح أعلاه وأوافق على حفظ القيم الرقمية الصحيحة الجديدة بدلاً منها.</span>
                  </label>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {verifiedBadrPartner && (
        <section
          aria-label="الإيجارات المقدمة"
          className="p-4 md:p-5 rounded-xl bg-[#112240] border border-teal-500/45 shadow-lg shadow-black/20 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm md:text-base font-black text-white">الإيجارات المقدمة — حساب المنشأة</h3>
                <span className="px-2 py-0.5 rounded bg-teal-500/15 text-teal-300 border border-teal-500/40 text-[10px] font-bold font-mono">
                  prepaidRent · أصل للمنشأة
                </span>
                <span className="px-2 py-0.5 rounded bg-slate-700/60 text-slate-200 border border-slate-500/40 text-[10px] font-bold">
                  مستقل — خارج رصيد ملكية الشريك
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                دفعه المدير من حساب المحل لصاحب العمارة ({formatExactAmount(BADR_PREPAID_RENT_ANNUAL)} ر.ي/سنة × {BADR_PREPAID_RENT_YEARS} سنة).
              </p>
            </div>
            <div className="text-right sm:text-left shrink-0 bg-[#0A192F] px-4 py-2.5 rounded-lg border border-teal-500/40">
              <span className="text-[10px] text-slate-400 block">إجمالي الإيجارات المقدمة</span>
              <span className="text-lg font-black font-mono tabular-nums text-teal-300 whitespace-nowrap">
                {formatExactAmount(summaryPrepaidRentValue)} ر.ي
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] bg-[#0A192F]/70 p-3 rounded-lg border border-[#1E3A8A]/50 text-slate-200">
            <div>• <strong>الطبيعة:</strong> إيجارات مقدمة على حساب المحل — أصل للمنشأة (<span className="font-mono text-teal-300">prepaidRent</span>).</div>
            <div>• <strong>ليست قرضاً:</strong> وليست أموالاً دفعها بدر من حسابه الشخصي.</div>
            <div>• <strong>الأثر على الجاري:</strong> لا تُسجّل في جاري بدر دائناً ولا مديناً.</div>
            <div>• <strong>الفصل الإلزامي:</strong> ممنوع إدخالها ضمن مستحقات بدر أو ضمن المقدمات النقدية (1,660,000 ر.ي).</div>
          </div>

          <div className="text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>حالة المصدر في القوائم المالية: {summaryPrepaidRentSourceNote}</span>
            {badrBsError && <span className="text-amber-300">{badrBsError}</span>}
          </div>
        </section>
      )}

      {/* Statement Table */}
      {selectedPartner && (
        <div className="space-y-4">
          <div className="border border-[#1E3A8A]/50 rounded-xl bg-[#112240] shadow-lg shadow-black/20 overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[820px]">
              <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
                <tr>
                  <th className="py-3 px-4 whitespace-nowrap">#</th>
                  <th className="py-3 px-4 whitespace-nowrap">التاريخ</th>
                  <th className="py-3 px-4 whitespace-nowrap">النوع</th>
                  <th className="py-3 px-4 whitespace-nowrap">البيان</th>
                  <th className="py-3 px-4 whitespace-nowrap">له (دائن)</th>
                  <th className="py-3 px-4 whitespace-nowrap">عليه (مدين)</th>
                  <th className="py-3 px-4 whitespace-nowrap">الرصيد التراكمي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                {loadingLedger || !isLedgerSynced ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      جاري تحميل كشف الحساب من Supabase...
                    </td>
                  </tr>
                ) : filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      لا توجد حركات مالية مسجلة لهذا الشريك ضمن النطاق المحدد.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((e, idx) => (
                    <tr key={e.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="p-3.5 text-slate-400 font-mono">{idx + 1}</td>
                      <td className="p-3.5 font-mono text-slate-300 whitespace-nowrap">
                        {e.date}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            e.type === "CAPITAL"
                              ? "bg-sky-500/15 text-sky-300 border-sky-500/40"
                              : e.type === "PROFIT"
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/40"
                          }`}
                        >
                          {e.typeLabel}
                        </span>
                      </td>
                      <td className="p-3.5 font-medium text-white">{e.description}</td>
                      <td className="p-3.5 font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                        {e.credit > 0 ? formatExactAmount(e.credit) : "-"}
                      </td>
                      <td className="p-3.5 font-mono tabular-nums font-bold text-rose-400 whitespace-nowrap">
                        {e.debit > 0 ? formatExactAmount(e.debit) : "-"}
                      </td>
                      <td
                        className={`p-3.5 font-mono tabular-nums font-black whitespace-nowrap ${
                          e.balance >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {formatExactAmount(e.balance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-[#0A192F] border-t border-[#1E3A8A]/50 font-bold text-xs">
                <tr>
                  <td colSpan={4} className="p-3.5 text-slate-200">
                    إجمالي حركات الفترة المحددة ({filteredEntries.length} حركة)
                  </td>
                  <td className="p-3.5 text-emerald-400 font-mono tabular-nums whitespace-nowrap">
                    {formatExactAmount(totalCredits)} ر.ي
                  </td>
                  <td className="p-3.5 text-rose-400 font-mono tabular-nums whitespace-nowrap">
                    {formatExactAmount(totalDebits)} ر.ي
                  </td>
                  <td
                    className={`p-3.5 font-mono tabular-nums whitespace-nowrap ${
                      finalBalance >= 0 ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {formatExactAmount(finalBalance)} ر.ي
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <section
            aria-label="الملخص النهائي"
            className="p-4 md:p-5 rounded-xl bg-[#112240] border border-[#C9A227]/50 shadow-lg shadow-black/20 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-2">
              <h3 className="text-sm md:text-base font-black text-[#C9A227]">الملخص النهائي</h3>
              <span className="text-[10px] text-slate-400">
                كل بند بطبيعته ومصدره المستقل — لا يُحسب صافي نهائي شامل ({allEntries.length} حركة جاري)
              </span>
            </div>
            <div className="divide-y divide-[#1E3A8A]/35 text-xs">
              <div className="py-2 flex items-center justify-between gap-3">
                <span className="text-slate-200">إجمالي له (دائن) لكل السنوات</span>
                <span className="font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                  {isLedgerSynced ? `${formatExactAmount(allYearsTotalCredits)} ر.ي` : "—"}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-3">
                <span className="text-slate-200">إجمالي عليه (مدين) لكل السنوات</span>
                <span className="font-mono tabular-nums font-bold text-rose-400 whitespace-nowrap">
                  {isLedgerSynced ? `${formatExactAmount(allYearsTotalDebits)} ر.ي` : "—"}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between gap-3">
                <span className="text-white font-bold">صافي رصيد الملكية لبدر (له − عليه) — من الجدول الرئيسي</span>
                <span className={`font-mono tabular-nums font-black whitespace-nowrap ${isLedgerSynced ? (allYearsNetEquity >= 0 ? "text-emerald-400" : "text-rose-400") : "text-slate-400"}`}>
                  {isLedgerSynced ? `${formatExactAmount(allYearsNetEquity)} ر.ي` : "—"}
                </span>
              </div>
              {verifiedBadrPartner && (
                <>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-200">إجمالي المرتبات المعتمدة (2022–2024) — خارج الملكية</span>
                    <span className="font-mono tabular-nums font-bold text-emerald-300 whitespace-nowrap">
                      {summaryApprovedSalariesValue !== null ? `${formatExactAmount(summaryApprovedSalariesValue)} ر.ي` : "غير متاح"}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-amber-200">
                      إجمالي المرتبات غير المعتمدة (2025–2026) — <strong className="text-amber-300">تنبيه: قيد الاستكمال</strong>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-amber-300 whitespace-nowrap">
                      {summaryUnapprovedSalariesValue !== null ? `${formatExactAmount(summaryUnapprovedSalariesValue)} ر.ي` : "غير متاح"}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-200">إجمالي المكافآت المعتمدة — خارج الملكية</span>
                    <span className="font-mono tabular-nums font-bold text-sky-300 whitespace-nowrap">
                      {summaryApprovedBonusesValue !== null ? `${formatExactAmount(summaryApprovedBonusesValue)} ر.ي` : "غير متاح"}
                    </span>
                  </div>
                  {summaryUnapprovedBonusesValue !== null && summaryUnapprovedBonusesValue > 0 && (
                    <div className="py-2 flex items-center justify-between gap-3">
                      <span className="text-amber-200">إجمالي المكافآت غير المعتمدة (2025–2026) — قيد الاستكمال</span>
                      <span className="font-mono tabular-nums font-bold text-amber-300 whitespace-nowrap">
                        {formatExactAmount(summaryUnapprovedBonusesValue)} ر.ي
                      </span>
                    </div>
                  )}
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-200">إجمالي المقدمات النقدية (على 5 سنوات — بند مستقل)</span>
                    <span className={`font-mono tabular-nums font-bold whitespace-nowrap ${summaryAdvancesValue !== null ? "text-[#C9A227]" : "text-amber-300"}`}>
                      {summaryAdvancesValue !== null
                        ? `${formatExactAmount(summaryAdvancesValue)} ر.ي`
                        : currentInputValidation.allValid
                        ? `${formatExactAmount(currentInputValidation.total)} ر.ي (${advancesSummaryStatusText})`
                        : advancesSummaryStatusText}
                    </span>
                  </div>
                  <div className="py-2 flex items-center justify-between gap-3">
                    <span className="text-teal-200">إجمالي الإيجارات المقدمة (بند مستقل — أصل للمنشأة prepaidRent)</span>
                    <span className="font-mono tabular-nums font-bold text-teal-300 whitespace-nowrap">
                      {formatExactAmount(summaryPrepaidRentValue)} ر.ي
                    </span>
                  </div>
                  <div className="pt-3 bg-[#0A192F]/80 -mx-2 px-3 py-3 rounded-lg border border-[#C9A227]/40 mt-2 space-y-1">
                    <p className="text-xs font-black text-[#C9A227]">
                      ملاحظة: لا يُحسب صافي نهائي شامل — كل بند بطبيعته ومصدره.
                    </p>
                    <p className="text-[11px] text-slate-300">
                      الإيجارات المقدمة (650,000 ر.ي) أصل للمنشأة مدفوع من حساب المحل لصاحب العمارة، وليست قرضاً ولا ضمن مستحقات بدر ولا ضمن المقدمات النقدية (1,660,000 ر.ي).
                    </p>
                  </div>
                  {hasRightsSummaryCaveat && (
                    <p className="pt-2 text-[11px] text-amber-300 leading-relaxed">
                      تنبيه دقة: توجد مصادر تعذرت قراءتها أو سنوات مكررة/متعارضة استُبعدت من الإجماليات لمنع التقدير أو الازدواجية.
                    </p>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      )}
        </>
      )}

      {/* Official Print Modal */}
      {isPrintModalOpen && selectedPartner && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="طباعة كشف حساب الشريك"
        >
          {statementLayoutMode === "official" ? (
            <div className="bg-[#0A192F] border border-[#C9A227]/60 rounded-2xl w-full max-w-[230mm] p-4 md:p-6 overflow-y-auto max-h-[92vh] shadow-2xl relative my-4 overscroll-contain space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E3A8A] pb-3 print:hidden">
                <div className="text-sm font-black text-[#C9A227]">
                  معاينة الطباعة الرسمية (صفحتان A4 — SAP Fiori Dark)
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsPrintModalOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-200 bg-[#112240] border border-[#1E3A8A] hover:bg-[#1E3A8A]/60 cursor-pointer"
                  >
                    إغلاق
                  </button>
                  <button
                    type="button"
                    onClick={() => universalPrint("official-two-page-print-doc")}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-200 bg-[#112240] border border-[#1E3A8A] hover:bg-[#1E3A8A]/60 cursor-pointer"
                  >
                    طباعة مبسطة (أبيض وأسود)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOfficialTwoPagePrint()}
                    className="px-5 py-2 rounded-xl text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة PDF (صفحتان A4)</span>
                  </button>
                </div>
              </div>
              {renderOfficialTwoPageDocument(true)}
            </div>
          ) : (
          <div
            id="printable-partner-statement"
            className="bg-white text-slate-900 rounded-2xl w-full max-w-3xl p-6 md:p-8 overflow-y-auto max-h-[90vh] shadow-2xl relative font-sans my-8 overscroll-contain"
          >
            <div className="text-center border-b-2 border-slate-900 pb-4 mb-6">
              <h1 className="text-lg md:text-xl font-black">{companyName}</h1>
              <p className="text-xs text-slate-600 mt-0.5">
                {tenantDetails?.address || "الإدارة العامة"}
                {tenantDetails?.phone ? ` • هاتف: ${tenantDetails.phone}` : ""}
              </p>
              <h2 className="text-sm md:text-base font-black text-emerald-800 mt-2">
                كشف حساب الشريك الجاري (مُستخرج مباشرةً من قاعدة البيانات)
              </h2>
              <div className="flex flex-wrap justify-between items-center text-[10px] md:text-xs font-bold text-slate-700 mt-2 gap-2">
                <span>الشريك: {selectedPartner.name}</span>
                <span>
                  الأسهم: {selectedPartner.shares} ({formatPercent(selectedSharePercent)})
                </span>
                <span>
                  الفترة: {startDate} إلى {endDate}
                </span>
              </div>
            </div>

            {!verifiedBadrPartner && loanEntries.length > 0 && (
              <div className="mb-4 p-3 rounded-lg border border-amber-500 bg-amber-50 text-xs text-amber-900">
                <strong>تنبيه:</strong> يوجد دين مستقل على الشراكة بقيمة{" "}
                <strong className="font-mono">{formatExactAmount(totalLoanAmount)} ر.ي</strong>{" "}
                (قرض شريك — غير مضاف لرصيد الملكية أدناه).
              </div>
            )}

            {verifiedBadrPartner && (
              <div className="mb-4 p-3 rounded-lg border border-emerald-500 bg-emerald-50 text-xs text-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <strong className="text-xs font-black text-emerald-900">مرتبات الشريك بدر (مستقل — خارج رصيد الملكية)</strong>
                  <span className="text-[10px] font-bold text-emerald-800">
                    {!isBadrRightsSynced || badrRightsStatus === "loading" || badrRightsStatus === "idle"
                      ? "جاري القراءة — لم تُطبع أرقام"
                      : badrRightsStatus === "error" || (badrFyError && badrIncError)
                      ? "تعذرت القراءة — لم تُطبع أرقام"
                      : `${badrRightsSummary.recordedSalaryYears} سنة مسجّلة`}
                  </span>
                </div>
                {!isBadrRightsSynced || badrRightsStatus === "loading" || badrRightsStatus === "idle" ? (
                  <p className="text-[11px]">جاري تحميل مرتبات الشريك بدر — لم تُدرج أي أرقام غير مؤكدة.</p>
                ) : badrRightsStatus === "error" || (badrFyError && badrIncError) ? (
                  <p className="text-[11px] text-rose-800">تعذرت قراءة مصادر المرتبات من قاعدة البيانات — لم تُطبع أي قيم افتراضية.</p>
                ) : badrAnnualRightsRows.length === 0 && badrSalaryLedgerEntries.length === 0 ? (
                  <p className="text-[11px] text-slate-700">
                    {badrFyError || badrIncError || badrPcaeError
                      ? "لا توجد سجلات مرتبات في المصادر التي نجحت قراءتها — يُرجى مراجعة خطأ القراءة قبل الجزم بعدم وجود سجلات."
                      : "لا توجد سجلات مرتبات مسجّلة لبدر في قاعدة البيانات لهذه المنشأة."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(badrFyError || badrIncError) && (
                      <p className="text-[10px] font-bold text-rose-800">تحذير: تعذرت قراءة أحد المصدرين ({[badrFyError ? "partnership_fiscal_years" : "", badrIncError ? "قائمة الدخل" : ""].filter(Boolean).join("، ")}).</p>
                    )}
                    {badrAnnualRightsRows.length > 0 && (
                      <table className="w-full border-collapse border border-emerald-300 text-center text-[10px] md:text-xs bg-white">
                        <thead className="bg-emerald-100 font-bold">
                          <tr>
                            <th className="border border-emerald-300 p-1">السنة</th>
                            <th className="border border-emerald-300 p-1">الراتب (ر.ي)</th>
                            <th className="border border-emerald-300 p-1">الحالة</th>
                            <th className="border border-emerald-300 p-1">المصدر</th>
                            <th className="border border-emerald-300 p-1">التحقق</th>
                          </tr>
                        </thead>
                        <tbody>
                          {badrAnnualRightsRows.map((row) => (
                            <tr key={`psal-${row.fiscalYear}`}>
                              <td className="border border-emerald-300 p-1 font-mono font-bold">{row.fiscalYear}</td>
                              <td className="border border-emerald-300 p-1 font-mono font-bold">
                                {row.hasDuplicateFy || row.hasDuplicateInc
                                  ? "مكرر — لم يُجمع"
                                  : row.salaryConflict
                                  ? "تعارض — لم يُجمع"
                                  : row.salaryValue !== null
                                  ? `${formatExactAmount(row.salaryValue)} ر.ي`
                                  : "غير مسجّل"}
                              </td>
                              <td className="border border-emerald-300 p-1 font-bold">
                                {row.fyOnlyUnapproved
                                  ? "غير معتمدة — قيد الاستكمال"
                                  : `معتمدة (${row.fyStatus === "closed" ? "مقفلة" : row.fyStatus === "open" ? "مفتوحة" : "سجل فعلي"})`}
                              </td>
                              <td className="border border-emerald-300 p-1 text-[10px]">
                                {row.hasDuplicateFy || row.hasDuplicateInc ? "تكرار في السجلات" : getRightSourceLabel(row.salarySource)}
                              </td>
                              <td className="border border-emerald-300 p-1 text-[10px]">
                                {row.hasDuplicateFy || row.hasDuplicateInc
                                  ? "رُصد أكثر من سجل لنفس السنة المالية؛ أُوقف الجمع"
                                  : row.salaryInternalConflict
                                  ? `تعارض داخلي (${row.incSalaryDetail})`
                                  : row.salaryConflict
                                  ? `تعارض (FY: ${row.fySalary !== null ? formatExactAmount(row.fySalary) : "—"} / الدخل (${row.incSalaryDetail || "—"}): ${row.incSalary !== null ? formatExactAmount(row.incSalary) : "—"})`
                                  : row.fyOnlyUnapproved
                                  ? "غير معتمدة — fiscal_years فقط — قيد الاستكمال"
                                  : row.isFyOnlyYear
                                  ? "مصدر fiscal_years فقط"
                                  : row.salarySource === "both_match"
                                  ? "متطابق"
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-emerald-50 font-black">
                          <tr>
                            <td className="border border-emerald-300 p-1 text-right pr-2">إجمالي المرتبات المعتمدة (2022–2024) ({badrRightsSummary.approvedSalaryYears} سنة)</td>
                            <td className="border border-emerald-300 p-1 font-mono">{badrRightsSummary.approvedSalaryYears > 0 ? `${formatExactAmount(badrRightsSummary.approvedSalariesTotal)} ر.ي` : "0 ر.ي"}</td>
                            <td colSpan={3} className="border border-emerald-300 p-1 text-[10px] font-normal">
                              {badrRightsSummary.salaryConflictCount > 0 ? `استُبعدت ${badrRightsSummary.salaryConflictCount} سنة متعارضة` : "مستقل — خارج رصيد الملكية"}
                            </td>
                          </tr>
                          <tr className="bg-amber-50">
                            <td className="border border-emerald-300 p-1 text-right pr-2 text-amber-900">إجمالي المرتبات غير المعتمدة (2025–2026) ({badrRightsSummary.unapprovedSalaryYears} سنة)</td>
                            <td className="border border-emerald-300 p-1 font-mono text-amber-900">{badrRightsSummary.unapprovedSalaryYears > 0 ? `${formatExactAmount(badrRightsSummary.unapprovedSalariesTotal)} ر.ي` : "0 ر.ي"}</td>
                            <td colSpan={3} className="border border-emerald-300 p-1 text-[10px] font-bold text-amber-900">
                              تنبيه: قيد الاستكمال — غير معتمدة (مصدر fiscal_years فقط)
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    )}
                    {badrSalaryLedgerEntries.length > 0 && (
                      <p className="text-[10px] text-slate-700 font-mono">
                        قيود رواتب إضافية مسجّلة في جاري الشريك ({badrSalaryLedgerEntries.length} قيد — صافي: {formatExactAmount(badrRightsSummary.totalSalaryLedgerNet)} ر.ي — لم تُدمج مع الجدول أعلاه).
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {verifiedBadrPartner && (
              <div className="mb-4 p-3 rounded-lg border border-sky-500 bg-sky-50 text-xs text-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <strong className="text-xs font-black text-sky-900">مكافآت الشريك بدر (مستقل — خارج رصيد الملكية)</strong>
                  <span className="text-[10px] font-bold text-sky-800">
                    {!isBadrRightsSynced || badrRightsStatus === "loading" || badrRightsStatus === "idle"
                      ? "جاري القراءة — لم تُطبع أرقام"
                      : badrRightsStatus === "error" || (badrFyError && badrIncError)
                      ? "تعذرت القراءة — لم تُطبع أرقام"
                      : `${badrRightsSummary.recordedMgmtFeeYears} سنة مسجّلة`}
                  </span>
                </div>
                {!isBadrRightsSynced || badrRightsStatus === "loading" || badrRightsStatus === "idle" ? (
                  <p className="text-[11px]">جاري تحميل مكافآت الشريك بدر — لم تُدرج أي أرقام غير مؤكدة.</p>
                ) : badrRightsStatus === "error" || (badrFyError && badrIncError) ? (
                  <p className="text-[11px] text-rose-800">تعذرت قراءة مصادر المكافآت من قاعدة البيانات — لم تُطبع أي قيم افتراضية.</p>
                ) : badrAnnualRightsRows.length === 0 && badrBonusLedgerEntries.length === 0 ? (
                  <p className="text-[11px] text-slate-700">
                    {badrFyError || badrIncError || badrPcaeError
                      ? "لا توجد سجلات مكافآت في المصادر التي نجحت قراءتها — يُرجى مراجعة خطأ القراءة قبل الجزم بعدم وجود سجلات."
                      : "لا توجد سجلات مكافآت إدارة أو مكافآت مسجّلة لبدر في قاعدة البيانات لهذه المنشأة."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(badrFyError || badrIncError) && (
                      <p className="text-[10px] font-bold text-rose-800">تحذير: تعذرت قراءة أحد المصدرين ({[badrFyError ? "partnership_fiscal_years" : "", badrIncError ? "قائمة الدخل" : ""].filter(Boolean).join("، ")}).</p>
                    )}
                    {badrAnnualRightsRows.length > 0 && (
                      <table className="w-full border-collapse border border-sky-300 text-center text-[10px] md:text-xs bg-white">
                        <thead className="bg-sky-100 font-bold">
                          <tr>
                            <th className="border border-sky-300 p-1">السنة</th>
                            <th className="border border-sky-300 p-1">النسبة</th>
                            <th className="border border-sky-300 p-1">المبلغ (ر.ي)</th>
                            <th className="border border-sky-300 p-1">الحالة</th>
                            <th className="border border-sky-300 p-1">المصدر</th>
                            <th className="border border-sky-300 p-1">التحقق</th>
                          </tr>
                        </thead>
                        <tbody>
                          {badrAnnualRightsRows.map((row) => (
                            <tr key={`pbon-${row.fiscalYear}`}>
                              <td className="border border-sky-300 p-1 font-mono font-bold">{row.fiscalYear}</td>
                              <td className="border border-sky-300 p-1 font-mono">{row.hasDuplicateFy || row.hasDuplicateInc ? "—" : row.mgmtFeePercent !== null ? `${row.mgmtFeePercent}%` : "غير مسجّل"}</td>
                              <td className="border border-sky-300 p-1 font-mono font-bold">
                                {row.hasDuplicateFy || row.hasDuplicateInc
                                  ? "مكرر — لم يُجمع"
                                  : row.mgmtFeeConflict
                                  ? "تعارض — لم يُجمع"
                                  : row.mgmtFeeAmount !== null
                                  ? `${formatExactAmount(row.mgmtFeeAmount)} ر.ي`
                                  : "غير مسجّل"}
                              </td>
                              <td className="border border-sky-300 p-1 font-bold">
                                {row.fyOnlyUnapproved ? "غير معتمدة — قيد الاستكمال" : "معتمدة"}
                              </td>
                              <td className="border border-sky-300 p-1 text-[10px]">
                                {row.hasDuplicateFy || row.hasDuplicateInc ? "تكرار في السجلات" : getRightSourceLabel(row.mgmtFeeSource)}
                              </td>
                              <td className="border border-sky-300 p-1 text-[10px]">
                                {row.hasDuplicateFy || row.hasDuplicateInc
                                  ? "رُصد أكثر من سجل لنفس السنة المالية؛ أُوقف الجمع"
                                  : row.mgmtFeeInternalConflict
                                  ? `تعارض داخلي (${row.incMgmtDetail})`
                                  : row.mgmtFeeConflict
                                  ? `تعارض (FY: ${row.fyMgmtAmount !== null ? formatExactAmount(row.fyMgmtAmount) : "—"} / الدخل (${row.incMgmtDetail || "—"}): ${row.incMgmtAmount !== null ? formatExactAmount(row.incMgmtAmount) : "—"})`
                                  : row.fyOnlyUnapproved
                                  ? "غير معتمدة — fiscal_years فقط — قيد الاستكمال"
                                  : row.isFyOnlyYear
                                  ? "مصدر fiscal_years فقط"
                                  : row.mgmtFeeSource === "both_match"
                                  ? "متطابق"
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-sky-50 font-black">
                          <tr>
                            <td colSpan={2} className="border border-sky-300 p-1 text-right pr-2">إجمالي المكافآت المعتمدة ({badrRightsSummary.approvedMgmtFeeYears} سنة)</td>
                            <td className="border border-sky-300 p-1 font-mono">{badrRightsSummary.approvedMgmtFeeYears > 0 ? `${formatExactAmount(badrRightsSummary.approvedMgmtFeesTotal)} ر.ي` : "0 ر.ي"}</td>
                            <td colSpan={3} className="border border-sky-300 p-1 text-[10px] font-normal">
                              {badrRightsSummary.mgmtFeeConflictCount > 0 ? `استُبعدت ${badrRightsSummary.mgmtFeeConflictCount} سنة متعارضة` : "مستقل — خارج رصيد الملكية"}
                            </td>
                          </tr>
                          {badrRightsSummary.unapprovedMgmtFeeYears > 0 && (
                            <tr className="bg-amber-50">
                              <td colSpan={2} className="border border-sky-300 p-1 text-right pr-2 text-amber-900">إجمالي المكافآت غير المعتمدة (2025–2026)</td>
                              <td className="border border-sky-300 p-1 font-mono text-amber-900">{formatExactAmount(badrRightsSummary.unapprovedMgmtFeesTotal)} ر.ي</td>
                              <td colSpan={3} className="border border-sky-300 p-1 text-[10px] font-bold text-amber-900">قيد الاستكمال — غير معتمدة</td>
                            </tr>
                          )}
                        </tfoot>
                      </table>
                    )}
                    {badrBonusLedgerEntries.length > 0 && (
                      <p className="text-[10px] text-slate-700 font-mono">
                        مكافآت إضافية مسجّلة في جاري الشريك ({badrBonusLedgerEntries.length} قيد — صافي: {formatExactAmount(badrRightsSummary.totalBonusLedgerNet)} ر.ي — لم تُدمج مع الجدول أعلاه).
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {verifiedBadrPartner && (
              <div
                className={`mb-4 p-3 rounded-lg text-xs ${
                  !isAdvancesOwnerSynced || advancesStatus === "loading" || advancesStatus === "idle"
                    ? "border border-slate-400 bg-slate-100 text-slate-800"
                    : advancesStatus === "error" || saveBlockedByConflict || (advancesStatus === "found" && (shopAdvancesVersion === null || !shopAdvancesDocId))
                    ? "border border-rose-500 bg-rose-50 text-rose-900"
                    : advancesStatus === "empty"
                    ? "border-2 border-dashed border-amber-600 bg-amber-50 text-amber-950"
                    : shopAdvancesDirty || loadedRowHadDataIssues || !currentInputValidation.allValid
                    ? "border border-amber-500 bg-amber-50 text-amber-950"
                    : "border border-slate-400 bg-slate-50 text-slate-900"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <strong className="text-xs font-black">المقدمات النقدية (على 5 سنوات — بند مستقل — خارج رصيد الملكية)</strong>
                  <span className="text-[10px] font-bold">
                    {!isAdvancesOwnerSynced || advancesStatus === "loading" || advancesStatus === "idle"
                      ? "القراءة جارية — لم تُطبع أرقام"
                      : advancesStatus === "error"
                      ? "خطأ قراءة — لم تُطبع أرقام"
                      : advancesStatus === "empty"
                      ? "قيم ابتدائية مقترحة — غير محفوظة / غير معتمدة"
                      : saveBlockedByConflict
                      ? "تعارض / حالة سابقة — غير محفوظة"
                      : shopAdvancesVersion === null || !shopAdvancesDocId
                      ? "تعريف السجل غير صالح"
                      : shopAdvancesDirty
                      ? `تعديلات محلية غير محفوظة (آخر محفوظ: v${shopAdvancesVersion})`
                      : loadedRowHadDataIssues || !currentInputValidation.allValid
                      ? `سجل ناقص أو غير صالح (v${shopAdvancesVersion})`
                      : `محفوظ في DB — v${shopAdvancesVersion}${shopAdvancesUpdatedAt ? ` (${shopAdvancesUpdatedAt.slice(0, 10)})` : ""}`}
                  </span>
                </div>

                {!isAdvancesOwnerSynced || advancesStatus === "loading" || advancesStatus === "idle" ? (
                  <p className="text-[11px]">جاري تحميل سجل «المقدمات النقدية» — لم تُدرج أي أرقام غير مؤكدة.</p>
                ) : advancesStatus === "error" ? (
                  <p className="text-[11px]">تعذرت قراءة سجل «المقدمات النقدية» — لم تُطبع أي أرقام أو قيم افتراضية.</p>
                ) : (
                  <>
                    {advancesStatus === "empty" && (
                      <p className="text-[10px] font-bold text-amber-900 mb-1.5">تحذير: قيم ابتدائية للعرض فقط ولم تُحفظ ولم تُعتمد في DB.</p>
                    )}
                    {advancesStatus === "found" && shopAdvancesDirty && (
                      <p className="text-[10px] font-bold text-amber-900 mb-1.5">تحذير: المبالغ الحالية تتضمن تعديلات محلية غير محفوظة.</p>
                    )}
                    {advancesStatus === "found" && saveBlockedByConflict && (
                      <p className="text-[10px] font-bold text-rose-800 mb-1.5">تحذير تعارض: أُوقف الحفظ لتغيّر السجل من جلسة أخرى.</p>
                    )}
                    {advancesStatus === "found" && (shopAdvancesVersion === null || !shopAdvancesDocId) && (
                      <p className="text-[10px] font-bold text-rose-800 mb-1.5">تنبيه: معرّف السجل أو رقم الإصدار غير صالح.</p>
                    )}
                    {advancesStatus === "found" && (loadedRowHadDataIssues || !currentInputValidation.allValid) && (
                      <p className="text-[10px] font-bold text-rose-800 mb-1.5">
                        تنبيه بيانات ناقصة/غير صالحة
                        {fieldsDataCorrupted ? " (تلف fields_data)" : invalidAdvanceYears.length > 0 ? ` بالأصل (${invalidAdvanceYears.join("، ")})` : ""}
                        {currentInputValidation.invalidYears.length > 0 ? ` وبالحالي (${currentInputValidation.invalidYears.join("، ")})` : ""}
                        {extraFieldKeys.length > 0 ? ` ومفاتيح إضافية (${extraFieldKeys.join("، ")})` : ""}.
                      </p>
                    )}
                    <table className="w-full border-collapse border border-slate-300 text-center text-[10px] md:text-xs bg-white">
                      <thead className="bg-slate-200 font-bold">
                        <tr>
                          <th className="border border-slate-300 p-1">السنة</th>
                          <th className="border border-slate-300 p-1">المبلغ (ر.ي)</th>
                          {advancesStatus === "found" && (shopAdvancesDirty || loadedRowHadDataIssues || !currentInputValidation.allValid) && (
                            <th className="border border-slate-300 p-1">الأصل المحفوظ</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {BADR_ADVANCE_YEARS.map((y) => {
                          const pc = parseAdvanceAmount(advanceInputs[y]);
                          return (
                            <tr key={`padv-${y}`}>
                              <td className="border border-slate-300 p-1 font-mono font-bold">{y}</td>
                              <td className={`border border-slate-300 p-1 font-mono whitespace-nowrap ${pc.valid ? "font-bold" : "text-rose-800 font-bold"}`}>
                                {pc.valid ? `${formatExactAmount(pc.value)} ر.ي` : `غير صالحة: ${formatRawValueForDisplay(advanceInputs[y])}`}
                              </td>
                              {advancesStatus === "found" && (shopAdvancesDirty || loadedRowHadDataIssues || !currentInputValidation.allValid) && (
                                <td className="border border-slate-300 p-1 font-mono text-slate-700 break-all">
                                  {fieldsDataCorrupted ? "بنية غير صالحة" : formatRawValueForDisplay(rawFieldsData[y])}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-slate-100 font-black">
                        <tr>
                          <td className="border border-slate-300 p-1">إجمالي المقدمات النقدية</td>
                          <td className="border border-slate-300 p-1 font-mono whitespace-nowrap">
                            {!currentInputValidation.allValid
                              ? "غير مكتمل — غير معتمد"
                              : advancesStatus === "empty"
                              ? `${formatExactAmount(currentInputValidation.total)} ر.ي (غير محفوظ)`
                              : shopAdvancesDirty || saveBlockedByConflict || loadedRowHadDataIssues || shopAdvancesVersion === null || !shopAdvancesDocId
                              ? `${formatExactAmount(currentInputValidation.total)} ر.ي (غير معتمد)`
                              : `${formatExactAmount(currentInputValidation.total)} ر.ي`}
                          </td>
                          {advancesStatus === "found" && (shopAdvancesDirty || loadedRowHadDataIssues || !currentInputValidation.allValid) && (
                            <td className="border border-slate-300 p-1 font-bold whitespace-nowrap">
                              {shopAdvancesVersion !== null ? `v${shopAdvancesVersion}` : "إصدار غير صالح"}
                            </td>
                          )}
                        </tr>
                      </tfoot>
                    </table>
                    <p className="text-[10px] mt-1.5 text-slate-700">بند مستقل تماماً — لا دمج مع أي بند آخر ولا علاقة له بالإيجارات المقدمة (650,000 ر.ي).</p>
                  </>
                )}
              </div>
            )}

            {verifiedBadrPartner && (
              <div className="mb-4 p-3 rounded-lg border border-teal-600 bg-teal-50 text-xs text-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <strong className="text-xs font-black text-teal-950">الإيجارات المقدمة — حساب المنشأة (prepaidRent · بند مستقل)</strong>
                  <strong className="font-mono text-sm text-teal-950">{formatExactAmount(summaryPrepaidRentValue)} ر.ي</strong>
                </div>
                <p className="text-[10px] text-slate-800 leading-relaxed">
                  دفعه المدير من حساب المحل لصاحب العمارة ({formatExactAmount(BADR_PREPAID_RENT_ANNUAL)} ر.ي/سنة × {BADR_PREPAID_RENT_YEARS} سنة) — أصل للمنشأة (prepaidRent). ليست قرضاً وليست من حساب بدر الشخصي، ولا تُسجّل في جاري بدر دائناً ولا مديناً، وممنوع إدخالها ضمن مستحقات بدر أو ضمن المقدمات النقدية (1,660,000 ر.ي).
                </p>
                <p className="text-[9px] text-slate-600 mt-1">المصدر: {summaryPrepaidRentSourceNote}</p>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-center text-[10px] md:text-xs min-w-[600px]">
                <thead className="bg-slate-200 font-bold">
                  <tr>
                    <th className="border border-slate-300 p-1.5 md:p-2">#</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">التاريخ</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">النوع</th>
                    <th className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">البيان</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">له (دائن)</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">عليه (مدين)</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">الرصيد التراكمي</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEntries.map((e, idx) => (
                    <tr key={e.id}>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono">{idx + 1}</td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                        {e.date}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 whitespace-nowrap">
                        {e.typeLabel}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">
                        {e.description}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-emerald-800 whitespace-nowrap">
                        {e.credit > 0 ? formatExactAmount(e.credit) : "-"}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-amber-800 whitespace-nowrap">
                        {e.debit > 0 ? formatExactAmount(e.debit) : "-"}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold whitespace-nowrap">
                        {formatExactAmount(e.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold">
                  <tr>
                    <td colSpan={4} className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">
                      إجمالي حركات الفترة المحددة ({filteredEntries.length} حركة)
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                      {formatExactAmount(totalCredits)} ر.ي
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                      {formatExactAmount(totalDebits)} ر.ي
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono text-emerald-800 whitespace-nowrap">
                      {formatExactAmount(finalBalance)} ر.ي
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="mt-4 p-3 rounded-lg border border-slate-400 bg-slate-50 text-xs text-slate-900">
              <div className="font-black text-slate-900 border-b border-slate-300 pb-1.5 mb-2">
                الملخص النهائي (كل بند بطبيعته ومصدره — لا يُحسب صافي نهائي شامل)
              </div>
              <table className="w-full border-collapse border border-slate-300 text-[10px] md:text-xs bg-white">
                <tbody>
                  <tr>
                    <td className="border border-slate-300 p-1.5 text-right">إجمالي له (دائن) لكل السنوات</td>
                    <td className="border border-slate-300 p-1.5 font-mono font-bold whitespace-nowrap">{formatExactAmount(allYearsTotalCredits)} ر.ي</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 p-1.5 text-right">إجمالي عليه (مدين) لكل السنوات</td>
                    <td className="border border-slate-300 p-1.5 font-mono font-bold whitespace-nowrap">{formatExactAmount(allYearsTotalDebits)} ر.ي</td>
                  </tr>
                  <tr className="bg-slate-100 font-bold">
                    <td className="border border-slate-300 p-1.5 text-right">صافي رصيد الملكية لبدر (له − عليه) — من الجدول الرئيسي</td>
                    <td className="border border-slate-300 p-1.5 font-mono font-black whitespace-nowrap">{formatExactAmount(allYearsNetEquity)} ر.ي</td>
                  </tr>
                  {verifiedBadrPartner && (
                    <>
                      <tr>
                        <td className="border border-slate-300 p-1.5 text-right">إجمالي المرتبات المعتمدة (2022–2024) — خارج الملكية</td>
                        <td className="border border-slate-300 p-1.5 font-mono font-bold whitespace-nowrap">{summaryApprovedSalariesValue !== null ? `${formatExactAmount(summaryApprovedSalariesValue)} ر.ي` : "غير متاح"}</td>
                      </tr>
                      <tr className="bg-amber-50">
                        <td className="border border-slate-300 p-1.5 text-right">إجمالي المرتبات غير المعتمدة (2025–2026) — تنبيه: قيد الاستكمال</td>
                        <td className="border border-slate-300 p-1.5 font-mono font-bold text-amber-900 whitespace-nowrap">{summaryUnapprovedSalariesValue !== null ? `${formatExactAmount(summaryUnapprovedSalariesValue)} ر.ي` : "غير متاح"}</td>
                      </tr>
                      <tr>
                        <td className="border border-slate-300 p-1.5 text-right">إجمالي المكافآت المعتمدة — خارج الملكية</td>
                        <td className="border border-slate-300 p-1.5 font-mono font-bold whitespace-nowrap">{summaryApprovedBonusesValue !== null ? `${formatExactAmount(summaryApprovedBonusesValue)} ر.ي` : "غير متاح"}</td>
                      </tr>
                      {summaryUnapprovedBonusesValue !== null && summaryUnapprovedBonusesValue > 0 && (
                        <tr className="bg-amber-50">
                          <td className="border border-slate-300 p-1.5 text-right">إجمالي المكافآت غير المعتمدة (2025–2026) — قيد الاستكمال</td>
                          <td className="border border-slate-300 p-1.5 font-mono font-bold text-amber-900 whitespace-nowrap">{formatExactAmount(summaryUnapprovedBonusesValue)} ر.ي</td>
                        </tr>
                      )}
                      <tr>
                        <td className="border border-slate-300 p-1.5 text-right">إجمالي المقدمات النقدية (على 5 سنوات — بند مستقل)</td>
                        <td className="border border-slate-300 p-1.5 font-mono font-bold whitespace-nowrap">
                          {summaryAdvancesValue !== null
                            ? `${formatExactAmount(summaryAdvancesValue)} ر.ي`
                            : currentInputValidation.allValid
                            ? `${formatExactAmount(currentInputValidation.total)} ر.ي (${advancesSummaryStatusText})`
                            : advancesSummaryStatusText}
                        </td>
                      </tr>
                      <tr className="bg-teal-50">
                        <td className="border border-slate-300 p-1.5 text-right">إجمالي الإيجارات المقدمة (بند مستقل — أصل للمنشأة prepaidRent)</td>
                        <td className="border border-slate-300 p-1.5 font-mono font-bold text-teal-950 whitespace-nowrap">{formatExactAmount(summaryPrepaidRentValue)} ر.ي</td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
              {verifiedBadrPartner && (
                <p className="text-[10px] font-bold text-slate-800 mt-2">
                  ملاحظة: لا يُحسب صافي نهائي شامل — كل بند بطبيعته ومصدره، وممنوع إدخال 650,000 ضمن مستحقات بدر أو ضمن المقدمات 1,660,000.
                  {hasRightsSummaryCaveat ? " (تنبيه: توجد مصادر تعذرت قراءتها أو سنوات مكررة/متعارضة استُبعدت من الإجماليات)." : ""}
                </p>
              )}
            </div>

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

            <div className="mt-6 pt-3 border-t border-slate-200 text-center text-[9px] md:text-[11px] text-slate-500 font-mono">
              المنشأة: {companyName} ({cleanSlug}) | التاريخ: {new Date().toLocaleDateString("ar-YE")}
            </div>

            <div className="mt-6 md:mt-8 pt-4 border-t border-slate-200 flex items-center justify-end gap-3 print:hidden">
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-200 hover:bg-slate-300 cursor-pointer"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => universalPrint("printable-partner-statement")}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة</span>
              </button>
            </div>
          </div>
          )}
        </div>
      )}
    </div>
  );
};
