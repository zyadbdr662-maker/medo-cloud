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

  const activeSlugRef = useRef<string>(cleanSlug);
  const partnersInFlightSlugRef = useRef<string>("");
  const partnersReqIdRef = useRef<number>(0);
  const ledgerInFlightKeyRef = useRef<string>("");
  const ledgerReqIdRef = useRef<number>(0);
  const advancesReqIdRef = useRef<number>(0);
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
  const visibleCapitalEntries = useMemo(
    () =>
      isLedgerSynced
        ? capitalEntries.filter((r) => Boolean(r.tenant_slug) && String(r.tenant_slug).trim().toLowerCase() === cleanSlug)
        : [],
    [isLedgerSynced, capitalEntries, cleanSlug]
  );
  const visibleWithdrawals = useMemo(
    () =>
      isLedgerSynced
        ? dbWithdrawals.filter((r) => Boolean(r.tenant_slug) && String(r.tenant_slug).trim().toLowerCase() === cleanSlug)
        : [],
    [isLedgerSynced, dbWithdrawals, cleanSlug]
  );
  const visibleProfitShares = useMemo(
    () =>
      isLedgerSynced
        ? dbProfitShares.filter((r) => Boolean(r.tenant_slug) && String(r.tenant_slug).trim().toLowerCase() === cleanSlug)
        : [],
    [isLedgerSynced, dbProfitShares, cleanSlug]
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

  const handleRefresh = () => {
    void loadPartners().then(() => {
      if (isPartnersSynced && selectedPartnerName) {
        void loadPartnerLedger(selectedPartnerName);
      }
    });
  };

  const handleExportCSV = () => {
    if (!selectedPartner || !isLedgerSynced) return;
    downloadPartnershipCsv(
      `كشف_حساب_الشريك_${selectedPartner.name}_${cleanSlug}.csv`,
      [
        "التاريخ",
        "السنة المالية",
        "نوع الحركة",
        "البيان والتفاصيل",
        "مدين (مسحوبات)",
        "دائن (مساهمات وأرباح)",
        "الرصيد التراكمي",
      ],
      filteredEntries.map((e) => [
        e.date,
        e.fiscalYear,
        e.typeLabel,
        e.description,
        e.debit,
        e.credit,
        e.balance,
      ])
    );
    setNoticeMessage("تم تصدير كشف الحساب بصيغة CSV بنجاح.");
  };

  const whatsappHref = useMemo(() => {
    if (!selectedPartner || !isLedgerSynced) return null;
    const phone = normalizePhone(selectedPartner.phone);
    if (!phone) return null;
    const fullPhone = phone.startsWith("967") ? phone : `967${phone}`;
    const debtLine =
      totalLoanAmount > 0
        ? `\n- دين منفصل على الشراكة: ${formatYER(totalLoanAmount)} ر.ي (غير مضاف لرصيد الملكية)`
        : "";
    const msg = encodeURIComponent(
      `الأستاذ الشريك المحترم / ${selectedPartner.name}\nالسلام عليكم ورحمة الله وبركاته،\n\nملخص كشف الحساب الجاري (${startDate} إلى ${endDate}):\n- عدد الأسهم: ${selectedPartner.shares} سهم (${formatPercent(selectedSharePercent)})\n- إجمالي الدائن: ${formatYER(totalCredits)} ر.ي\n- إجمالي المدين: ${formatYER(totalDebits)} ر.ي\n- الرصيد الصافي: ${formatYER(finalBalance)} ر.ي${debtLine}\n\nمع التحية،\n${companyName}`
    );
    return `https://wa.me/${fullPhone}?text=${msg}`;
  }, [
    selectedPartner,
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
              {isLedgerSynced ? `${formatYER(totalCredits)} ر.ي` : "—"}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1 font-mono">
              {isLedgerSynced
                ? `مساهمات: ${formatYER(totalCapitalCredit)} · أرباح: ${formatYER(totalProfitCredit)}${totalLoanAmount > 0 ? ` · دين منفصل: ${formatYER(totalLoanAmount)}` : ""}`
                : "جاري المزامنة..."}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">إجمالي المدين (مسحوبات)</span>
            <span className="text-lg font-black text-rose-400 font-mono tabular-nums truncate block">
              {isLedgerSynced ? `${formatYER(totalDebits)} ر.ي` : "—"}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              {isLedgerSynced ? `نقدية وبضاعة (${visibleWithdrawals.length} حركة مسجلة)` : "جاري المزامنة..."}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
            <span className="text-[11px] text-slate-400 block mb-1">الرصيد الصافي (الملكية + الجاري)</span>
            <span className={`text-lg font-black font-mono tabular-nums truncate block ${isLedgerSynced ? (finalBalance >= 0 ? "text-emerald-400" : "text-rose-400") : "text-slate-400"}`}>
              {isLedgerSynced ? `${formatYER(finalBalance)} ر.ي` : "—"}
            </span>
            <span className="text-[10px] text-slate-400 block mt-1">
              {isLedgerSynced ? (finalBalance >= 0 ? "رصيد دائن لصالح الشريك" : "رصيد مدين على الشريك") : "جاري المزامنة..."}
            </span>
          </div>
        </div>
      )}

      {/* Separate Debt Badge (partner_loan excluded from equity balance) */}
      {selectedPartner && loanEntries.length > 0 && (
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
                      {formatYER(ln.amount)} ر.ي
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
              {formatYER(effectiveDebtBadgeAmount || BADR_PARTNERSHIP_DEBT)} ر.ي
            </span>
          </div>
        </div>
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
                <h3 className="text-sm md:text-base font-black text-white">مقدمات على المحل</h3>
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
                    <span className="text-base font-black text-[#C9A227] font-mono tabular-nums">{formatYER(currentInputValidation.total)} ر.ي</span>
                  ) : (
                    <span className="text-xs font-bold text-rose-300">غير مكتمل</span>
                  )}
                  <span className="text-[10px] text-slate-400 mt-0.5">
                    {advancesStatus === "empty" ? "غير محفوظ" : shopAdvancesDirty ? "تعديلات غير محفوظة" : "مطابق للمحفوظ"}
                  </span>
                </div>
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

      {/* Statement Table */}
      {selectedPartner && (
        <div className="border border-[#1E3A8A]/50 rounded-xl bg-[#112240] shadow-lg shadow-black/20 overflow-x-auto">
          <table className="w-full text-right text-xs min-w-[820px]">
            <thead className="bg-[#0A192F] border-b border-[#1E3A8A] text-[#C9A227]">
              <tr>
                <th className="py-3 px-4 whitespace-nowrap">#</th>
                <th className="py-3 px-4 whitespace-nowrap">التاريخ</th>
                <th className="py-3 px-4 whitespace-nowrap">النوع</th>
                <th className="py-3 px-4 whitespace-nowrap">البيان والتفاصيل</th>
                <th className="py-3 px-4 whitespace-nowrap">مدين (مسحوبات)</th>
                <th className="py-3 px-4 whitespace-nowrap">دائن (مساهمات / أرباح)</th>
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
                    <td className="p-3.5 font-mono tabular-nums font-bold text-rose-400 whitespace-nowrap">
                      {e.debit > 0 ? formatYER(e.debit) : "-"}
                    </td>
                    <td className="p-3.5 font-mono tabular-nums font-bold text-emerald-400 whitespace-nowrap">
                      {e.credit > 0 ? formatYER(e.credit) : "-"}
                    </td>
                    <td
                      className={`p-3.5 font-mono tabular-nums font-black whitespace-nowrap ${
                        e.balance >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatYER(e.balance)}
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
                <td className="p-3.5 text-rose-400 font-mono tabular-nums whitespace-nowrap">
                  {formatYER(totalDebits)} ر.ي
                </td>
                <td className="p-3.5 text-emerald-400 font-mono tabular-nums whitespace-nowrap">
                  {formatYER(totalCredits)} ر.ي
                </td>
                <td
                  className={`p-3.5 font-mono tabular-nums whitespace-nowrap ${
                    finalBalance >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatYER(finalBalance)} ر.ي
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Official Print Modal */}
      {isPrintModalOpen && selectedPartner && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="طباعة كشف حساب الشريك"
        >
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

            {loanEntries.length > 0 && (
              <div className="mb-4 p-3 rounded-lg border border-amber-500 bg-amber-50 text-xs text-amber-900">
                <strong>تنبيه:</strong> يوجد دين مستقل على الشراكة بقيمة{" "}
                <strong className="font-mono">{formatYER(totalLoanAmount)} ر.ي</strong>{" "}
                (قرض شريك — غير مضاف لرصيد الملكية أدناه).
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
                  <strong className="text-xs font-black">مذكرة مستقلة: مقدمات على المحل (خارج رصيد الملكية والرصيد التراكمي)</strong>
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
                  <p className="text-[11px]">جاري تحميل سجل «مقدمات على المحل» — لم تُدرج أي أرقام غير مؤكدة.</p>
                ) : advancesStatus === "error" ? (
                  <p className="text-[11px]">تعذرت قراءة سجل «مقدمات على المحل» — لم تُطبع أي أرقام أو قيم افتراضية.</p>
                ) : (
                  <>
                    {advancesStatus === "empty" && (
                      <p className="text-[10px] font-bold text-amber-900 mb-1.5">تحذير: قيم ابتدائية للعرض فقط ولم تُحفظ ولم تُعتمد في DB.</p>
                    )}
                    {advancesStatus === "found" && shopAdvancesDirty && (
                      <p className="text-[10px] font-bold text-amber-900 mb-1.5">تحذير: «القيمة الحالية» تتضمن تعديلات محلية غير محفوظة.</p>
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
                          <th className="border border-slate-300 p-1">الحالة</th>
                          {BADR_ADVANCE_YEARS.map((y) => <th key={y} className="border border-slate-300 p-1 font-mono">{y}</th>)}
                          <th className="border border-slate-300 p-1">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-300 p-1 font-bold text-right pr-2 whitespace-nowrap">القيمة الحالية</td>
                          {BADR_ADVANCE_YEARS.map((y) => {
                            const pc = parseAdvanceAmount(advanceInputs[y]);
                            return (
                              <td key={y} className={`border border-slate-300 p-1 font-mono whitespace-nowrap ${pc.valid ? "" : "text-rose-800 font-bold"}`}>
                                {pc.valid ? formatYER(pc.value) : `غير صالحة: ${formatRawValueForDisplay(advanceInputs[y])}`}
                              </td>
                            );
                          })}
                          <td className="border border-slate-300 p-1 font-mono font-black whitespace-nowrap">
                            {!currentInputValidation.allValid
                              ? "غير مكتمل — غير معتمد"
                              : advancesStatus === "empty"
                              ? `${formatYER(currentInputValidation.total)} ر.ي (غير محفوظ)`
                              : shopAdvancesDirty || saveBlockedByConflict || loadedRowHadDataIssues || shopAdvancesVersion === null || !shopAdvancesDocId
                              ? `${formatYER(currentInputValidation.total)} ر.ي (غير معتمد)`
                              : `${formatYER(currentInputValidation.total)} ر.ي`}
                          </td>
                        </tr>
                        {advancesStatus === "found" && (shopAdvancesDirty || loadedRowHadDataIssues || !currentInputValidation.allValid) && (
                          <tr className="bg-slate-50 text-slate-700">
                            <td className="border border-slate-300 p-1 font-bold text-right pr-2 whitespace-nowrap">الأصل المحفوظ</td>
                            {BADR_ADVANCE_YEARS.map((y) => (
                              <td key={y} className="border border-slate-300 p-1 font-mono whitespace-nowrap break-all">
                                {fieldsDataCorrupted ? "بنية غير صالحة" : formatRawValueForDisplay(rawFieldsData[y])}
                              </td>
                            ))}
                            <td className="border border-slate-300 p-1 font-bold whitespace-nowrap">
                              {shopAdvancesVersion !== null ? `v${shopAdvancesVersion}` : "إصدار غير صالح"}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    <p className="text-[10px] mt-1.5 text-slate-700">مذكرة مستقلة خارج الراتب والمكافأة والمسحوبات والقروض والأرباح ولا تدخل في إجمالي الكشف أدناه.</p>
                  </>
                )}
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
                    <th className="border border-slate-300 p-1.5 md:p-2">مدين</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">دائن</th>
                    <th className="border border-slate-300 p-1.5 md:p-2">الرصيد</th>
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
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-amber-800 whitespace-nowrap">
                        {e.debit > 0 ? formatYER(e.debit) : "-"}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold text-emerald-800 whitespace-nowrap">
                        {e.credit > 0 ? formatYER(e.credit) : "-"}
                      </td>
                      <td className="border border-slate-300 p-1.5 md:p-2 font-mono font-bold whitespace-nowrap">
                        {formatYER(e.balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-100 font-bold">
                  <tr>
                    <td colSpan={4} className="border border-slate-300 p-1.5 md:p-2 text-right pr-2">
                      الإجمالي النهائي
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                      {formatYER(totalDebits)}
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono whitespace-nowrap">
                      {formatYER(totalCredits)}
                    </td>
                    <td className="border border-slate-300 p-1.5 md:p-2 font-mono text-emerald-800 whitespace-nowrap">
                      {formatYER(finalBalance)} ر.ي
                    </td>
                  </tr>
                </tfoot>
              </table>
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
        </div>
      )}
    </div>
  );
};
