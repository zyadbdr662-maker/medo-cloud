import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  Coins,
  FileText,
  CheckCircle2,
  TrendingUp,
  Scale,
  History,
  DollarSign,
  FileBarChart2,
  Wallet,
  BookOpen,
  Briefcase,
  BarChart3,
  RefreshCw,
  AlertCircle,
  X,
  ChevronDown,
} from "lucide-react";
import {
  Partner,
  PartnerContribution,
  ProfitDistribution,
  PartnerWithdrawal,
  CurrencyCode,
  Account,
  JournalEntry,
  ERPUser,
} from "../../types/erp";
import { soundService } from "../../services/notificationSoundService";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { sharedSupabaseClient } from "../../lib/supabaseClient";
import {
  getActivePartnershipSlug,
  formatPartnershipError,
  formatYER,
  formatPercent,
  isBadrPartnerName,
  isSalimPartnerName,
  type PartnershipPartner,
  type PartnershipCapitalEntry,
  type PartnershipWithdrawal,
  type PartnershipProfitShare,
  type PartnershipFiscalYear,
} from "../../services/partnershipV2Service";
import { PartnersDirectoryTab } from "./PartnersDirectoryTab";
import { ProfitDistributionTab } from "./ProfitDistributionTab";
import { PartnerStatementTab } from "./PartnerStatementTab";
import { PartnerFormModal } from "./PartnerFormModal";
import { PartnerDetailsModal } from "./PartnerDetailsModal";
import { PartnerContributionModal } from "./PartnerContributionModal";
import { PartnerWithdrawalModal } from "./PartnerWithdrawalModal";
import { PartnershipDocuments } from "./PartnershipDocuments";
import { PartnershipHistoryTab } from "./PartnershipHistoryTab";
import { FinancialPositionTab } from "./FinancialPositionTab";
import { PartnershipFinancialPositionView } from "./v2/PartnershipFinancialPositionView";
import { PartnershipWithdrawalsView } from "./v2/PartnershipWithdrawalsView";
import { PartnershipPartnersSummaryView } from "./v2/PartnershipPartnersSummaryView";
import { PartnershipAssemblyReportView } from "./v2/PartnershipAssemblyReportView";
import { PartnershipLegalDocumentsView } from "./v2/PartnershipLegalDocumentsView";
import { PartnershipPosition2022View } from "./v2/PartnershipPosition2022View";
import { PartnershipPositionMultiYearView } from "./v2/PartnershipPositionMultiYearView";
import { PartnershipCapitalManagementView } from "./v2/PartnershipCapitalManagementView";
import { PartnershipPerformanceReportsView } from "./v2/PartnershipPerformanceReportsView";
import { ModuleErrorBoundary } from "../common/ModuleErrorBoundary";
import { BackButton } from "../common/BackButton";

interface PartnersManagementViewProps {
  /** Legacy props kept optional for compatibility — intentionally NOT used as data source */
  partners?: Partner[];
  partnerContributions?: PartnerContribution[];
  profitDistributions?: ProfitDistribution[];
  partnerWithdrawals?: PartnerWithdrawal[];
  accounts: Account[];
  journalEntries: JournalEntry[];
  displayCurrency: CurrencyCode;
  currentUser?: ERPUser;
  onUpdatePartnersState: (data: any) => void;
}

type PartnersViewTab =
  | "V2_FINANCIAL"
  | "V2_POSITION_2022"
  | "V2_WITHDRAWALS"
  | "V2_CAPITAL_MGMT"
  | "V2_PERFORMANCE"
  | "V2_PARTNERS"
  | "V2_ASSEMBLY"
  | "DOCUMENTS"
  | "DIRECTORY"
  | "PROFITS"
  | "STATEMENTS"
  | "ANALYTICS"
  | "HISTORY"
  | "FINANCIALS";

type PartnersNavGroupId =
  | "partners_capital"
  | "accounts_ledger"
  | "profits_performance"
  | "financial_statements"
  | "governance_docs";

interface PartnersNavItem {
  id: PartnersViewTab;
  label: string;
  icon: React.ElementType;
  badgeCount?: boolean;
}

interface PartnersNavGroup {
  id: PartnersNavGroupId;
  label: string;
  icon: React.ElementType;
  items: PartnersNavItem[];
}

const PARTNERS_NAV_GROUPS: PartnersNavGroup[] = [
  {
    id: "partners_capital",
    label: "الشركاء ورأس المال",
    icon: Users,
    items: [
      { id: "DIRECTORY", label: "دليل الشركاء", icon: Users, badgeCount: true },
      { id: "V2_CAPITAL_MGMT", label: "إدارة رأس المال والشركاء", icon: Briefcase },
      { id: "V2_PARTNERS", label: "أرصدة الشركاء", icon: Users },
    ],
  },
  {
    id: "accounts_ledger",
    label: "الحسابات والحركات المالية",
    icon: Wallet,
    items: [
      { id: "STATEMENTS", label: "كشوف حساب الشركاء", icon: FileText },
      { id: "V2_WITHDRAWALS", label: "المسحوبات", icon: Wallet },
      { id: "HISTORY", label: "السجل التاريخي", icon: History },
    ],
  },
  {
    id: "profits_performance",
    label: "الأرباح والأداء",
    icon: TrendingUp,
    items: [
      { id: "PROFITS", label: "توزيع الأرباح", icon: Coins },
      { id: "ANALYTICS", label: "تقارير الأداء والربحية (ROI)", icon: TrendingUp },
      { id: "V2_PERFORMANCE", label: "تقارير الأداء المؤسسي (AI)", icon: BarChart3 },
    ],
  },
  {
    id: "financial_statements",
    label: "القوائم والمراكز المالية",
    icon: Scale,
    items: [
      {
        id: "V2_POSITION_2022",
        label: "المركز المالي السنوي (2022–2026)",
        icon: Scale,
      },
      { id: "FINANCIALS", label: "المركز المالي التفصيلي", icon: DollarSign },
      {
        id: "V2_FINANCIAL",
        label: "المركز المالي 2022 (حساب جاري الشريك)",
        icon: BookOpen,
      },
    ],
  },
  {
    id: "governance_docs",
    label: "الحوكمة والوثائق",
    icon: FileBarChart2,
    items: [
      { id: "V2_ASSEMBLY", label: "تقرير الجمعية العمومية", icon: FileBarChart2 },
      { id: "DOCUMENTS", label: "وثائق الشراكة", icon: BookOpen },
    ],
  },
];

const ALL_TAB_IDS: PartnersViewTab[] = PARTNERS_NAV_GROUPS.flatMap((g) =>
  g.items.map((item) => item.id)
);

function findGroupIdForTab(tab: PartnersViewTab): PartnersNavGroupId {
  const match = PARTNERS_NAV_GROUPS.find((g) => g.items.some((i) => i.id === tab));
  return match?.id ?? "financial_statements";
}

function readInitialPartnersV2Tab(): PartnersViewTab {
  if (typeof window === "undefined") return "V2_POSITION_2022";
  try {
    const param = new URLSearchParams(window.location.search).get("v2tab");
    if (param && ALL_TAB_IDS.includes(param as PartnersViewTab)) {
      return param as PartnersViewTab;
    }
  } catch {
    // ignore URL read errors
  }
  return "V2_POSITION_2022";
}

function normalizePartnerKey(name?: string | null): string {
  return String(name || "").trim().replace(/\s+/g, " ");
}

export const PartnersManagementView: React.FC<PartnersManagementViewProps> = ({
  accounts,
  journalEntries,
  displayCurrency,
  currentUser,
  onUpdatePartnersState,
}) => {
  const [activeTab, setActiveTab] = useState<PartnersViewTab>(readInitialPartnersV2Tab);
  const [expandedGroupId, setExpandedGroupId] = useState<PartnersNavGroupId | null>(() =>
    findGroupIdForTab(readInitialPartnersV2Tab())
  );

  useEffect(() => {
    setExpandedGroupId(findGroupIdForTab(activeTab));
  }, [activeTab]);

  const handleSelectTab = useCallback((nextTab: PartnersViewTab) => {
    setActiveTab(nextTab);
    setExpandedGroupId(findGroupIdForTab(nextTab));
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("v2tab", nextTab);
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      window.dispatchEvent(
        new CustomEvent("medo:partners_v2_tab", {
          detail: { tab: nextTab },
        })
      );
    } catch {
      // ignore URL update errors
    }
  }, []);

  const activeSlug = useMemo(() => getActivePartnershipSlug(), []);
  const activeCompanyName =
    TenantIsolationService.getActiveTenantDetails()?.nameAr || "المنشأة النشطة";
  const actorName = currentUser?.name || "الإدارة المعتمدة";

  // Supabase-authoritative state
  const [dbPartners, setDbPartners] = useState<PartnershipPartner[]>([]);
  const [dbCapitalEntries, setDbCapitalEntries] = useState<PartnershipCapitalEntry[]>([]);
  const [dbWithdrawals, setDbWithdrawals] = useState<PartnershipWithdrawal[]>([]);
  const [dbProfitShares, setDbProfitShares] = useState<PartnershipProfitShare[]>([]);
  const [dbFiscalYears, setDbFiscalYears] = useState<PartnershipFiscalYear[]>([]);
  const [loadingSupabase, setLoadingSupabase] = useState<boolean>(true);
  const [supabaseError, setSupabaseError] = useState<string | null>(null);

  const inFlightRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadSupabaseSummary = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setLoadingSupabase(true);
    setSupabaseError(null);

    try {
      const [pRes, cRes, wRes, sRes, fyRes] = await Promise.all([
        sharedSupabaseClient
          .from("partnership_partners")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("join_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_capital_entries")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("fiscal_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_withdrawals")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("withdrawal_date", { ascending: false }),
        sharedSupabaseClient
          .from("partnership_profit_shares")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("fiscal_year", { ascending: true }),
        sharedSupabaseClient
          .from("partnership_fiscal_years")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("fiscal_year", { ascending: true }),
      ]);

      if (pRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب قائمة الشركاء", pRes.error));
      }
      if (cRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب مساهمات رأس المال", cRes.error));
      }
      if (wRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب مسحوبات الشركاء", wRes.error));
      }
      if (sRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب حصص الأرباح", sRes.error));
      }
      if (fyRes.error) {
        throw new Error(formatPartnershipError("تعذر جلب السنوات المالية", fyRes.error));
      }

      if (!isMountedRef.current) return;
      const sortedPartners = ((pRes.data || []) as PartnershipPartner[]).sort((a, b) => {
        if ((a.join_year || 0) !== (b.join_year || 0)) {
          return (a.join_year || 0) - (b.join_year || 0);
        }
        return Number(b.shares || 0) - Number(a.shares || 0);
      });
      setDbPartners(sortedPartners);
      setDbCapitalEntries((cRes.data || []) as PartnershipCapitalEntry[]);
      setDbWithdrawals((wRes.data || []) as PartnershipWithdrawal[]);
      setDbProfitShares((sRes.data || []) as PartnershipProfitShare[]);
      setDbFiscalYears((fyRes.data || []) as PartnershipFiscalYear[]);
    } catch (err) {
      if (!isMountedRef.current) return;
      setSupabaseError(err instanceof Error ? err.message : String(err));
    } finally {
      inFlightRef.current = false;
      if (isMountedRef.current) setLoadingSupabase(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadSupabaseSummary();
  }, [loadSupabaseSummary]);

  // Sync tab selection from Sidebar custom event
  useEffect(() => {
    const handleSidebarV2Tab = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: string }>).detail;
      const requested = detail?.tab;
      if (requested && ALL_TAB_IDS.includes(requested as PartnersViewTab)) {
        setActiveTab(requested as PartnersViewTab);
      }
    };
    window.addEventListener("medo:partners_v2_tab", handleSidebarV2Tab);
    return () => window.removeEventListener("medo:partners_v2_tab", handleSidebarV2Tab);
  }, []);

  // Compute authoritative equity / debt totals from Supabase
  const { totalShares, totalEquityCapital, totalPartnerLoans, roiRows } = useMemo(() => {
    const activeRows = dbPartners.filter((p) => p.is_active !== false);
    const sharesSum = Number(
      activeRows.reduce((s, p) => s + Number(p.shares || 0), 0).toFixed(4)
    );

    const equityMap = new Map<string, number>();
    const loanMap = new Map<string, number>();
    const prepaidRentSet = new Set<string>();
    let eqTotal = 0;
    let loanTotal = 0;

    for (const c of dbCapitalEntries) {
      const key = normalizePartnerKey(c.partner_name);
      const amt = Number(c.amount || 0);
      const type = String(c.entry_type || "").toLowerCase();
      if (type === "partner_loan") {
        loanTotal += amt;
        loanMap.set(key, (loanMap.get(key) || 0) + amt);
      } else {
        eqTotal += amt;
        equityMap.set(key, (equityMap.get(key) || 0) + amt);
        if (type === "prepaid_rent" || type === "in_kind") {
          prepaidRentSet.add(key);
        }
      }
    }

    const profitMap = new Map<string, number>();
    for (const ps of dbProfitShares) {
      const key = normalizePartnerKey(ps.partner_name);
      profitMap.set(key, (profitMap.get(key) || 0) + Number(ps.gross_share || 0));
    }

    const withdrawalMap = new Map<string, number>();
    for (const w of dbWithdrawals) {
      const key = normalizePartnerKey(w.partner_name);
      withdrawalMap.set(key, (withdrawalMap.get(key) || 0) + Number(w.amount || 0));
    }

    const rows = dbPartners.map((p) => {
      const key = normalizePartnerKey(p.name);
      const sharesNum = Number(p.shares || 0);
      const sharePercent = sharesSum > 0 ? (sharesNum / sharesSum) * 100 : 0;
      const paidCapital = equityMap.get(key) || 0;
      const partnerLoan = loanMap.get(key) || 0;
      const totalProfits = profitMap.get(key) || 0;
      const totalWithdrawals = withdrawalMap.get(key) || 0;
      const currentBalance = paidCapital + totalProfits - totalWithdrawals;
      const roi = paidCapital > 0 ? (totalProfits / paidCapital) * 100 : 0;

      let partnerRoleLabel = "شريك";
      if (isBadrPartnerName(p.name)) {
        partnerRoleLabel = "شريك مؤسس ومدير";
      } else if (Number(p.join_year) === 2022) {
        partnerRoleLabel = "شريك مؤسس";
      } else if (prepaidRentSet.has(key) || isSalimPartnerName(p.name)) {
        partnerRoleLabel = "شريك عيني (إيجار مقدم)";
      } else {
        partnerRoleLabel = `شريك منضم (${p.join_year})`;
      }

      return {
        partner: p,
        partnerRoleLabel,
        sharesNum,
        sharePercent,
        paidCapital,
        partnerLoan,
        totalProfits,
        totalWithdrawals,
        currentBalance,
        roi,
      };
    });

    return {
      totalShares: sharesSum,
      totalEquityCapital: eqTotal,
      totalPartnerLoans: loanTotal,
      roiRows: rows,
    };
  }, [dbPartners, dbCapitalEntries, dbProfitShares, dbWithdrawals]);

  // Map Supabase partners into ERP Partner[] shape strictly for legacy modals
  const supabasePartnersAsErp = useMemo<Partner[]>(() => {
    return roiRows.map((row) => ({
      id: String(row.partner.id || row.partner.name),
      name: row.partner.name,
      idNumber: "",
      address: "",
      partnerType: isBadrPartnerName(row.partner.name) ? "MAIN" : "GENERAL",
      partnerRole: isBadrPartnerName(row.partner.name) ? "MANAGING" : "SILENT",
      sharePercentage: Number(row.sharePercent.toFixed(2)),
      capitalAmount: row.paidCapital,
      paidCapital: row.paidCapital,
      remainingCapital: 0,
      phone: row.partner.phone || "",
      email: row.partner.email || "",
      notes: row.partner.notes || "",
      joinDate: `${row.partner.join_year || 2022}-01-01`,
      isActive: row.partner.is_active !== false,
      createdAt: `${row.partner.join_year || 2022}-01-01T00:00:00.000Z`,
    }));
  }, [roiRows]);

  // Modals state
  const [isAddPartnerOpen, setIsAddPartnerOpen] = useState<boolean>(false);
  const [partnerToEdit, setPartnerToEdit] = useState<Partner | null>(null);
  const [selectedPartnerDetails, setSelectedPartnerDetails] = useState<Partner | null>(null);
  const [isContributionOpen, setIsContributionOpen] = useState<boolean>(false);
  const [contributionPartnerId, setContributionPartnerId] = useState<string | undefined>(undefined);
  const [isWithdrawalOpen, setIsWithdrawalOpen] = useState<boolean>(false);
  const [withdrawalPartnerId, setWithdrawalPartnerId] = useState<string | undefined>(undefined);
  const [statementPartnerId, setStatementPartnerId] = useState<string | undefined>(undefined);
  const [isDocsOpen, setIsDocsOpen] = useState<boolean>(false);
  const [partnerToDelete, setPartnerToDelete] = useState<Partner | null>(null);

  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setSuccessBanner(msg);
    window.setTimeout(() => setSuccessBanner(null), 4500);
  }, []);

  // Scroll-lock cleanup for delete confirmation modal
  useEffect(() => {
    if (!partnerToDelete) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
    };
  }, [partnerToDelete]);

  // Save / Edit Partner directly into Supabase
  const handleSavePartner = async (data: Omit<Partner, "id" | "createdAt">, editId?: string) => {
    setSupabaseError(null);
    try {
      const sharesEstimate =
        totalShares > 0
          ? Number(((Number(data.sharePercentage || 0) / 100) * totalShares).toFixed(2))
          : 0;
      const joinYear = data.joinDate
        ? parseInt(String(data.joinDate).slice(0, 4), 10) || new Date().getFullYear()
        : new Date().getFullYear();

      if (editId) {
        const { error } = await sharedSupabaseClient
          .from("partnership_partners")
          .update({
            name: data.name.trim(),
            shares: sharesEstimate > 0 ? sharesEstimate : 0.5,
            join_year: joinYear,
            is_active: data.isActive !== false,
            phone: data.phone || null,
            email: data.email || null,
            notes: data.notes || null,
          })
          .eq("tenant_slug", activeSlug)
          .eq("id", editId);
        if (error) {
          throw new Error(formatPartnershipError("تعذر تحديث بيانات الشريك", error));
        }
        showToast(`تم تحديث بيانات الشريك (${data.name}) في Supabase بنجاح`);
      } else {
        const { error } = await sharedSupabaseClient
          .from("partnership_partners")
          .insert({
            tenant_slug: activeSlug,
            name: data.name.trim(),
            shares: sharesEstimate > 0 ? sharesEstimate : 0.5,
            join_year: joinYear,
            is_active: data.isActive !== false,
            phone: data.phone || null,
            email: data.email || null,
            notes: data.notes || null,
          });
        if (error) {
          throw new Error(formatPartnershipError("تعذر إضافة الشريك الجديد", error));
        }
        showToast(`تمت إضافة الشريك الجديد (${data.name}) في Supabase بنجاح`);
      }
      setPartnerToEdit(null);
      await loadSupabaseSummary();
    } catch (err) {
      setSupabaseError(err instanceof Error ? err.message : String(err));
    }
  };

  // Delete Partner confirmation (no window.confirm)
  const requestDeletePartner = (id: string) => {
    const found = supabasePartnersAsErp.find((p) => p.id === id) || null;
    if (found) setPartnerToDelete(found);
  };

  const confirmDeletePartner = async () => {
    if (!partnerToDelete) return;
    const target = partnerToDelete;
    setPartnerToDelete(null);
    setSupabaseError(null);
    try {
      const { error } = await sharedSupabaseClient
        .from("partnership_partners")
        .delete()
        .eq("tenant_slug", activeSlug)
        .eq("id", target.id);
      if (error) {
        throw new Error(formatPartnershipError("تعذر حذف الشريك", error));
      }
      showToast(`تم حذف الشريك (${target.name}) من Supabase`);
      try {
        soundService.playSound("CASH_FLOW_PULSE");
      } catch {
        // ignore audio errors
      }
      await loadSupabaseSummary();
    } catch (err) {
      setSupabaseError(err instanceof Error ? err.message : String(err));
    }
  };

  // Save Contribution directly into Supabase + optional journal entry
  const handleSaveContribution = async (
    contribData: Omit<PartnerContribution, "id">,
    createJournalEntry: boolean
  ) => {
    setSupabaseError(null);
    try {
      const fiscalYear =
        parseInt(String(contribData.date || "").slice(0, 4), 10) ||
        new Date().getFullYear();
      const entryType =
        contribData.contributionType === "IN_KIND" ||
        contribData.contributionType === "REAL_ESTATE"
          ? "in_kind"
          : "cash";

      const { error } = await sharedSupabaseClient
        .from("partnership_capital_entries")
        .insert({
          tenant_slug: activeSlug,
          fiscal_year: fiscalYear,
          partner_name: contribData.partnerName,
          entry_type: entryType,
          shares: 0,
          share_value: 0,
          amount: Number(contribData.amount || 0),
          entry_date: contribData.date || null,
          description: contribData.description || "مساهمة رأسمالية",
        });

      if (error) {
        throw new Error(formatPartnershipError("تعذر حفظ مساهمة رأس المال", error));
      }

      if (createJournalEntry) {
        const jeNumber = `JE-CAPITAL-${Date.now().toString().slice(-5)}`;
        const newJE: JournalEntry = {
          id: `je-${Date.now()}`,
          entryNumber: jeNumber,
          date: contribData.date,
          period: contribData.date.slice(0, 7),
          type: "STANDARD",
          currency: "YER_SANAA",
          description: `إيداع حصة رأس المال - الشريك ${contribData.partnerName} (${contribData.description})`,
          lines: [
            {
              id: `line-1-${Date.now()}`,
              accountId: contribData.referenceAccount || "110101",
              accountCode: contribData.referenceAccount || "110101",
              accountNameAr: "الصندوق الرئيسي / البنك",
              accountName: "الصندوق الرئيسي / البنك",
              debit: contribData.amount,
              credit: 0,
              currency: "YER_SANAA",
              exchangeRate: 1,
              memo: `إيداع نقدي لحصة رأس المال - ${contribData.partnerName}`,
            },
            {
              id: `line-2-${Date.now()}`,
              accountId: "310101",
              accountCode: "310101",
              accountNameAr: `رأس المال المدفوع - الشريك ${contribData.partnerName}`,
              accountName: `رأس المال المدفوع - الشريك ${contribData.partnerName}`,
              debit: 0,
              credit: contribData.amount,
              currency: "YER_SANAA",
              exchangeRate: 1,
              memo: `حصة رأس مال الشريك ${contribData.partnerName}`,
            },
          ],
          totalDebit: contribData.amount,
          totalCredit: contribData.amount,
          isBalanced: true,
          status: "POSTED",
          createdBy: actorName,
          createdAt: new Date().toISOString(),
          branchId: activeSlug,
        };
        onUpdatePartnersState({ journalEntries: [newJE, ...journalEntries] });
      }

      showToast(
        `تم قيد المساهمة بمبلغ ${formatYER(contribData.amount)} ر.ي في Supabase بنجاح`
      );
      await loadSupabaseSummary();
    } catch (err) {
      setSupabaseError(err instanceof Error ? err.message : String(err));
    }
  };

  // Save Withdrawal directly into Supabase + optional journal entry
  const handleSaveWithdrawal = async (
    withdrawalData: Omit<PartnerWithdrawal, "id">,
    createJournalEntry: boolean
  ) => {
    setSupabaseError(null);
    try {
      const fiscalYear =
        parseInt(String(withdrawalData.date || "").slice(0, 4), 10) ||
        new Date().getFullYear();

      const { error } = await sharedSupabaseClient
        .from("partnership_withdrawals")
        .insert({
          tenant_slug: activeSlug,
          fiscal_year: fiscalYear,
          partner_name: withdrawalData.partnerName,
          withdrawal_type: "cash",
          amount: Number(withdrawalData.amount || 0),
          withdrawal_date: withdrawalData.date || new Date().toISOString().slice(0, 10),
          payment_method: withdrawalData.paymentMethod || "CASH",
          notes: withdrawalData.description || null,
        });

      if (error) {
        throw new Error(formatPartnershipError("تعذر حفظ مسحوبات الشريك", error));
      }

      if (createJournalEntry) {
        const jeNumber = `JE-DRAWING-${Date.now().toString().slice(-5)}`;
        const paymentAcc = withdrawalData.paymentMethod === "BANK" ? "110201" : "110101";
        const newJE: JournalEntry = {
          id: `je-${Date.now()}`,
          entryNumber: jeNumber,
          date: withdrawalData.date,
          period: withdrawalData.date.slice(0, 7),
          type: "STANDARD",
          currency: "YER_SANAA",
          description: `مسحوبات شخصية جارية - الشريك ${withdrawalData.partnerName} (${withdrawalData.description})`,
          lines: [
            {
              id: `line-1-${Date.now()}`,
              accountId: "310201",
              accountCode: "310201",
              accountNameAr: `جاري الشريك (مسحوبات) - ${withdrawalData.partnerName}`,
              accountName: `جاري الشريك (مسحوبات) - ${withdrawalData.partnerName}`,
              debit: withdrawalData.amount,
              credit: 0,
              currency: "YER_SANAA",
              exchangeRate: 1,
              memo: `مسحوبات شخصية - الشريك ${withdrawalData.partnerName}`,
            },
            {
              id: `line-2-${Date.now()}`,
              accountId: paymentAcc,
              accountCode: paymentAcc,
              accountNameAr:
                withdrawalData.paymentMethod === "BANK"
                  ? "البنك"
                  : "الصندوق الرئيسي / الخزينة",
              accountName:
                withdrawalData.paymentMethod === "BANK"
                  ? "البنك"
                  : "الصندوق الرئيسي / الخزينة",
              debit: 0,
              credit: withdrawalData.amount,
              currency: "YER_SANAA",
              exchangeRate: 1,
              memo: "صرف مسحوبات شخصية",
            },
          ],
          totalDebit: withdrawalData.amount,
          totalCredit: withdrawalData.amount,
          isBalanced: true,
          status: "POSTED",
          createdBy: actorName,
          createdAt: new Date().toISOString(),
          branchId: activeSlug,
        };
        onUpdatePartnersState({ journalEntries: [newJE, ...journalEntries] });
      }

      showToast(
        `تم تسجيل مسحوبات الشريك بمبلغ ${formatYER(withdrawalData.amount)} ر.ي في Supabase بنجاح`
      );
      await loadSupabaseSummary();
    } catch (err) {
      setSupabaseError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <>
      <div
        className="p-4 md:p-6 space-y-6 w-full animate-in fade-in duration-300 min-h-screen bg-[#0A192F] text-slate-100"
        dir="rtl"
      >
        {/* Supabase Error Banner (No Silent Failure) */}
        {supabaseError && (
          <div
            role="alert"
            className="p-4 bg-rose-950/60 border border-rose-500/60 rounded-xl text-xs text-rose-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-rose-300 mb-0.5">
                  خطأ في الاتصال بجداول الشراكة على Supabase
                </strong>
                <span>{supabaseError}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadSupabaseSummary()}
              className="min-h-[36px] px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        )}

        {/* Toast Banner */}
        {successBanner && (
          <div className="p-4 bg-emerald-500/15 border border-emerald-500/40 rounded-xl text-xs font-bold text-emerald-300 flex items-center justify-between gap-3 shadow-lg shadow-black/20 animate-in slide-in-from-top-3">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>{successBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-emerald-400 hover:bg-emerald-500/20 hover:text-white transition-colors cursor-pointer"
              aria-label="إغلاق التنبيه"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Module Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 md:p-6 shadow-lg shadow-black/20">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0A192F] flex items-center justify-center text-[#C9A227] border border-[#1E3A8A]/50 font-black shrink-0">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl md:text-2xl font-black text-white">
                  إدارة الشراكات والشركاء وتوزيع الأرباح
                </h1>
                <span className="text-xs font-bold text-[#C9A227]">
                  · {activeCompanyName}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                <span>مصدر البيانات: Supabase مباشرةً ({activeSlug})</span>
                {!loadingSupabase && (
                  <span className="text-[#C9A227] font-mono font-bold">
                    · {dbPartners.length} شريك · {totalShares} سهم · رأس المال{" "}
                    {formatYER(totalEquityCapital)} ر.ي
                    {totalPartnerLoans > 0
                      ? ` + دين ${formatYER(totalPartnerLoans)} ر.ي`
                      : ""}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              type="button"
              onClick={() => void loadSupabaseSummary()}
              disabled={loadingSupabase}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#C9A227] shrink-0 ${
                  loadingSupabase ? "animate-spin" : ""
                }`}
              />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDocsOpen(true)}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-slate-200 hover:text-white bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
              <span>عرض سريع للوثائق</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setContributionPartnerId(undefined);
                setIsContributionOpen(true);
              }}
              className="min-h-[40px] px-3 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>مساهمة رأس مال</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWithdrawalPartnerId(undefined);
                setIsWithdrawalOpen(true);
              }}
              className="min-h-[40px] px-3 rounded-lg text-xs font-bold text-rose-400 hover:text-rose-200 bg-rose-500/15 border border-rose-500/40 hover:bg-rose-500/25 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>مسحوبات جارية</span>
            </button>
            <BackButton variant="close" />
          </div>
        </div>

        {/* Unified 5-Group Collapsible Navigation (All 100% Supabase-backed) */}
        <nav aria-label="قائمة وحدة الشراكة" className="space-y-2.5">
          {/* Desktop: 5 group triggers in a unified responsive grid */}
          <div className="hidden lg:grid lg:grid-cols-5 gap-2">
            {PARTNERS_NAV_GROUPS.map((group) => {
              const isExpanded = expandedGroupId === group.id;
              const hasActiveItem = group.items.some((item) => item.id === activeTab);
              const GroupIcon = group.icon;
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedGroupId((prev) => (prev === group.id ? null : group.id))
                  }
                  className={`min-h-[48px] px-3 py-2.5 rounded-xl border text-right transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    hasActiveItem
                      ? "bg-[#172A45] border-[#C9A227] text-white shadow-md shadow-black/20"
                      : isExpanded
                        ? "bg-[#112240] border-[#1E3A8A] text-white"
                        : "bg-[#112240] border-[#1E3A8A]/50 text-slate-200 hover:border-[#C9A227]/50 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <GroupIcon
                      className={`w-4 h-4 shrink-0 ${
                        hasActiveItem || isExpanded ? "text-[#C9A227]" : "text-slate-400"
                      }`}
                    />
                    <span className="text-xs font-black leading-snug break-words">
                      {group.label}
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 text-[#C9A227] transition-transform duration-200 ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Desktop: Collapsible submenu bar for expanded group */}
          {expandedGroupId && (() => {
            const activeGroup = PARTNERS_NAV_GROUPS.find((g) => g.id === expandedGroupId);
            if (!activeGroup) return null;
            return (
              <div className="hidden lg:flex flex-wrap items-center gap-2 bg-[#112240] border border-[#1E3A8A]/60 p-2 rounded-xl shadow-md shadow-black/15">
                <span className="text-[11px] font-bold text-[#C9A227] px-2 border-l border-[#1E3A8A]/60 whitespace-nowrap">
                  {activeGroup.label}
                </span>
                {activeGroup.items.map((item) => {
                  const isActive = activeTab === item.id;
                  const ItemIcon = item.icon;
                  const labelText =
                    item.badgeCount && dbPartners.length > 0
                      ? `${item.label} (${dbPartners.length})`
                      : item.label;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`min-h-[38px] inline-flex items-center gap-2 px-3.5 rounded-lg text-xs border transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                          : "bg-[#0A192F]/60 text-slate-200 border-[#1E3A8A]/50 font-bold hover:bg-[#0A192F] hover:text-white hover:border-[#C9A227]/40"
                      }`}
                    >
                      <ItemIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? "text-[#0A192F]" : "text-[#C9A227]"
                        }`}
                      />
                      <span>{labelText}</span>
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {/* Mobile & Tablet: Vertical collapsible accordion (zero overlap or truncation) */}
          <div className="lg:hidden space-y-2">
            {PARTNERS_NAV_GROUPS.map((group) => {
              const isExpanded = expandedGroupId === group.id;
              const hasActiveItem = group.items.some((item) => item.id === activeTab);
              const GroupIcon = group.icon;
              return (
                <div
                  key={group.id}
                  className={`rounded-xl border overflow-hidden transition-colors ${
                    hasActiveItem
                      ? "bg-[#112240] border-[#C9A227]/80"
                      : "bg-[#112240] border-[#1E3A8A]/50"
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedGroupId((prev) => (prev === group.id ? null : group.id))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-right cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <GroupIcon
                        className={`w-4 h-4 shrink-0 ${
                          hasActiveItem || isExpanded ? "text-[#C9A227]" : "text-slate-400"
                        }`}
                      />
                      <span className="text-xs font-black text-white leading-snug break-words">
                        {group.label}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#C9A227] transition-transform duration-200 ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isExpanded && (
                    <div className="p-2 pt-0 border-t border-[#1E3A8A]/40 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-[#0A192F]/40">
                      {group.items.map((item) => {
                        const isActive = activeTab === item.id;
                        const ItemIcon = item.icon;
                        const labelText =
                          item.badgeCount && dbPartners.length > 0
                            ? `${item.label} (${dbPartners.length})`
                            : item.label;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelectTab(item.id)}
                            className={`w-full min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-lg text-xs border text-right transition-colors cursor-pointer ${
                              isActive
                                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                                : "bg-[#112240] text-slate-200 border-[#1E3A8A]/50 font-bold hover:text-white"
                            }`}
                          >
                            <ItemIcon
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isActive ? "text-[#0A192F]" : "text-[#C9A227]"
                              }`}
                            />
                            <span className="leading-snug break-words">{labelText}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </nav>

        {/* v2 Supabase-backed Tabs */}
        {activeTab === "V2_FINANCIAL" && (
          <ModuleErrorBoundary moduleName="المركز المالي 2022 (حساب جاري الشريك)">
            <PartnershipPosition2022View
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_POSITION_2022" && (
          <ModuleErrorBoundary moduleName="المركز المالي السنوي (2022–2026)">
            <PartnershipPositionMultiYearView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_WITHDRAWALS" && (
          <ModuleErrorBoundary moduleName="المسحوبات">
            <PartnershipWithdrawalsView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_CAPITAL_MGMT" && (
          <ModuleErrorBoundary moduleName="إدارة رأس المال والشركاء">
            <PartnershipCapitalManagementView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_PERFORMANCE" && (
          <ModuleErrorBoundary moduleName="تقارير الأداء المؤسسي (AI)">
            <PartnershipPerformanceReportsView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_PARTNERS" && (
          <ModuleErrorBoundary moduleName="أرصدة الشركاء">
            <PartnershipPartnersSummaryView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "V2_ASSEMBLY" && (
          <ModuleErrorBoundary moduleName="تقرير الجمعية العمومية">
            <PartnershipAssemblyReportView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
            />
          </ModuleErrorBoundary>
        )}
        {activeTab === "DOCUMENTS" && (
          <ModuleErrorBoundary moduleName="وثائق الشراكة">
            <PartnershipLegalDocumentsView
              activeSlug={activeSlug}
              companyName={activeCompanyName}
            />
          </ModuleErrorBoundary>
        )}

        {/* Detailed Supabase-backed Tabs (no legacy erpState props passed) */}
        {activeTab === "DIRECTORY" && (
          <PartnersDirectoryTab
            activeSlug={activeSlug}
            displayCurrency={displayCurrency}
            onOpenAddPartner={() => {
              setPartnerToEdit(null);
              setIsAddPartnerOpen(true);
            }}
            onSelectPartner={(p) => setSelectedPartnerDetails(p)}
            onOpenStatement={(id) => {
              setStatementPartnerId(id);
              handleSelectTab("STATEMENTS");
            }}
            onOpenAddContribution={(id) => {
              setContributionPartnerId(id);
              setIsContributionOpen(true);
            }}
            onOpenAddWithdrawal={(id) => {
              setWithdrawalPartnerId(id);
              setIsWithdrawalOpen(true);
            }}
            onEditPartner={(p) => {
              setPartnerToEdit(p);
              setIsAddPartnerOpen(true);
            }}
            onDeletePartner={(id) => requestDeletePartner(id)}
            onGoToProfits={() => handleSelectTab("PROFITS")}
          />
        )}

        {activeTab === "PROFITS" && (
          <ProfitDistributionTab
            activeSlug={activeSlug}
            currentUser={currentUser}
            displayCurrency={displayCurrency}
          />
        )}

        {activeTab === "STATEMENTS" && (
          <PartnerStatementTab
            activeSlug={activeSlug}
            displayCurrency={displayCurrency}
            selectedPartnerId={statementPartnerId}
          />
        )}

        {/* ROI & Equity Matrix — 100% from Supabase */}
        {activeTab === "ANALYTICS" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50">
                <span className="text-[11px] text-slate-400 block mb-1">عدد الشركاء (Supabase)</span>
                <span className="text-xl font-black text-white font-mono">
                  {dbPartners.length} شريك
                </span>
                <span className="text-[10px] text-[#C9A227] block mt-1 font-mono">
                  إجمالي الأسهم: {totalShares} سهم
                </span>
              </div>
              <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50">
                <span className="text-[11px] text-slate-400 block mb-1">
                  رأس المال المدفوع (بدون قروض)
                </span>
                <span className="text-xl font-black text-emerald-400 font-mono">
                  {formatYER(totalEquityCapital)} ر.ي
                </span>
                <span className="text-[10px] text-slate-400 block mt-1 font-mono">
                  إجمالي مع القروض: {formatYER(totalEquityCapital + totalPartnerLoans)} ر.ي
                </span>
              </div>
              <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50">
                <span className="text-[11px] text-slate-400 block mb-1">
                  قروض / ديون الشركاء (منفصلة)
                </span>
                <span className="text-xl font-black text-[#C9A227] font-mono">
                  {formatYER(totalPartnerLoans)} ر.ي
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  خارج حقوق الملكية (partner_loan)
                </span>
              </div>
              <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50">
                <span className="text-[11px] text-slate-400 block mb-1">
                  إجمالي الأرباح المسجلة ({dbFiscalYears.length} سنوات)
                </span>
                <span className="text-xl font-black text-sky-400 font-mono">
                  {formatYER(
                    dbProfitShares.reduce((s, r) => s + Number(r.gross_share || 0), 0)
                  )}{" "}
                  ر.ي
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">
                  من partnership_profit_shares
                </span>
              </div>
            </div>

            <div className="p-4 md:p-6 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 space-y-4 shadow-lg shadow-black/20">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-[#C9A227]" />
                    <span>تقارير الأداء والربحية (ROI)</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    مصفوفة العائد على استثمار الشركاء (ROI & Equity Matrix) — محسوب 100% من Supabase (`partnership_partners` + `partnership_capital_entries` + `partnership_profit_shares` + `partnership_withdrawals`).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadSupabaseSummary()}
                  disabled={loadingSupabase}
                  className="min-h-[36px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-xs font-bold text-slate-200 hover:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 text-[#C9A227] ${
                      loadingSupabase ? "animate-spin" : ""
                    }`}
                  />
                  <span>تحديث</span>
                </button>
              </div>

              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto bg-[#112240]">
                <table className="w-full text-right text-xs min-w-[960px]">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                    <tr>
                      <th className="py-3 px-4 whitespace-nowrap">#</th>
                      <th className="py-3 px-4 whitespace-nowrap">الشريك</th>
                      <th className="py-3 px-4 whitespace-nowrap">النوع / الصفة</th>
                      <th className="py-3 px-4 whitespace-nowrap">الأسهم</th>
                      <th className="py-3 px-4 whitespace-nowrap">النسبة %</th>
                      <th className="py-3 px-4 whitespace-nowrap">رأس المال المدفوع</th>
                      <th className="py-3 px-4 whitespace-nowrap">دين منفصل</th>
                      <th className="py-3 px-4 whitespace-nowrap">إجمالي الأرباح</th>
                      <th className="py-3 px-4 whitespace-nowrap">إجمالي المسحوبات</th>
                      <th className="py-3 px-4 whitespace-nowrap">صافي الرصيد الجاري</th>
                      <th className="py-3 px-4 whitespace-nowrap">معدل العائد (ROI)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                    {loadingSupabase ? (
                      <tr>
                        <td colSpan={11} className="p-8 text-center text-slate-400">
                          جاري تحميل مصفوفة الشركاء من Supabase...
                        </td>
                      </tr>
                    ) : roiRows.length === 0 ? (
                      <tr>
                        <td colSpan={11} className="p-8 text-center text-slate-400">
                          لا يوجد شركاء مسجلون في Supabase لهذه المنشأة ({activeSlug}).
                        </td>
                      </tr>
                    ) : (
                      roiRows.map((row, idx) => (
                        <tr
                          key={row.partner.id || row.partner.name}
                          className="hover:bg-[#1E3A8A]/30 transition-colors"
                        >
                          <td className="p-3.5 text-slate-400 font-mono">{idx + 1}</td>
                          <td className="p-3.5 font-bold text-white whitespace-nowrap">
                            {row.partner.name}
                          </td>
                          <td className="p-3.5 text-slate-300 whitespace-nowrap">
                            {row.partnerRoleLabel}
                          </td>
                          <td className="p-3.5 font-mono tabular-nums text-white whitespace-nowrap">
                            {row.sharesNum}
                          </td>
                          <td className="p-3.5 font-bold font-mono tabular-nums text-[#C9A227] whitespace-nowrap">
                            {formatPercent(row.sharePercent)}
                          </td>
                          <td className="p-3.5 font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                            {formatYER(row.paidCapital)}
                          </td>
                          <td className="p-3.5 font-mono tabular-nums text-[#C9A227] whitespace-nowrap">
                            {row.partnerLoan > 0 ? formatYER(row.partnerLoan) : "-"}
                          </td>
                          <td className="p-3.5 font-mono tabular-nums text-sky-400 font-bold whitespace-nowrap">
                            {formatYER(row.totalProfits)}
                          </td>
                          <td
                            className={`p-3.5 font-mono tabular-nums whitespace-nowrap ${
                              row.totalWithdrawals > 0 ? "text-rose-400" : "text-slate-400"
                            }`}
                          >
                            {row.totalWithdrawals > 0 ? formatYER(row.totalWithdrawals) : "0"}
                          </td>
                          <td
                            className={`p-3.5 font-mono tabular-nums font-bold whitespace-nowrap ${
                              row.currentBalance < 0 ? "text-rose-400" : "text-emerald-400"
                            }`}
                          >
                            {formatYER(row.currentBalance)}
                          </td>
                          <td
                            className={`p-3.5 font-mono tabular-nums font-black text-sm whitespace-nowrap ${
                              row.roi < 0 ? "text-rose-400" : "text-emerald-400"
                            }`}
                          >
                            {row.roi.toFixed(2)}%
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {roiRows.length > 0 && (
                    <tfoot className="bg-[#0A192F] border-t border-[#1E3A8A] font-black text-xs">
                      <tr>
                        <td colSpan={3} className="p-3.5 text-white">
                          الإجمالي ({roiRows.length} شركاء)
                        </td>
                        <td className="p-3.5 font-mono text-white">{totalShares}</td>
                        <td className="p-3.5 font-mono text-[#C9A227]">100.00%</td>
                        <td className="p-3.5 font-mono text-emerald-400">
                          {formatYER(totalEquityCapital)}
                        </td>
                        <td className="p-3.5 font-mono text-[#C9A227]">
                          {formatYER(totalPartnerLoans)}
                        </td>
                        <td className="p-3.5 font-mono text-sky-400">
                          {formatYER(
                            roiRows.reduce((s, r) => s + r.totalProfits, 0)
                          )}
                        </td>
                        <td className="p-3.5 font-mono text-rose-400">
                          {formatYER(
                            roiRows.reduce((s, r) => s + r.totalWithdrawals, 0)
                          )}
                        </td>
                        <td className="p-3.5 font-mono text-emerald-400">
                          {formatYER(
                            roiRows.reduce((s, r) => s + r.currentBalance, 0)
                          )}
                        </td>
                        <td className="p-3.5 font-mono text-slate-300">-</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "HISTORY" && <PartnershipHistoryTab activeSlug={activeSlug} />}

        {activeTab === "FINANCIALS" && (
          <ModuleErrorBoundary moduleName="المركز المالي التفصيلي">
            <FinancialPositionTab
              activeSlug={activeSlug}
              displayCurrency={displayCurrency}
              onUpdatePartnersState={onUpdatePartnersState}
              journalEntries={journalEntries}
              currentUser={currentUser}
            />
          </ModuleErrorBoundary>
        )}
      </div>

      {/* Delete Confirmation Modal (replaces forbidden window.confirm) */}
      {partnerToDelete && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف الشريك"
        >
          <div className="bg-[#112240] border border-rose-500/60 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <h3 className="text-sm font-black text-rose-400">تأكيد حذف الشريك</h3>
            <p className="text-xs text-slate-200 leading-relaxed">
              هل أنت متأكد من حذف الشريك{" "}
              <strong className="text-white">({partnerToDelete.name})</strong> من قاعدة
              البيانات؟
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPartnerToDelete(null)}
                className="min-h-[38px] px-4 rounded-lg text-xs font-bold bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => void confirmDeletePartner()}
                className="min-h-[38px] px-4 rounded-lg text-xs font-black bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals fed exclusively by Supabase partners */}
      <PartnerFormModal
        isOpen={isAddPartnerOpen}
        onClose={() => {
          setIsAddPartnerOpen(false);
          setPartnerToEdit(null);
        }}
        onSave={(data, editId) => void handleSavePartner(data, editId)}
        partnerToEdit={partnerToEdit}
        existingPartners={supabasePartnersAsErp}
      />
      <PartnerDetailsModal
        isOpen={Boolean(selectedPartnerDetails)}
        onClose={() => setSelectedPartnerDetails(null)}
        partner={selectedPartnerDetails}
        contributions={[]}
        profitDistributions={[]}
        withdrawals={[]}
        displayCurrency={displayCurrency}
        onOpenAddContribution={(id) => {
          setSelectedPartnerDetails(null);
          setContributionPartnerId(id);
          setIsContributionOpen(true);
        }}
        onOpenAddWithdrawal={(id) => {
          setSelectedPartnerDetails(null);
          setWithdrawalPartnerId(id);
          setIsWithdrawalOpen(true);
        }}
        onOpenStatement={(id) => {
          setSelectedPartnerDetails(null);
          setStatementPartnerId(id);
          handleSelectTab("STATEMENTS");
        }}
        onEditPartner={(p) => {
          setSelectedPartnerDetails(null);
          setPartnerToEdit(p);
          setIsAddPartnerOpen(true);
        }}
      />
      <PartnerContributionModal
        isOpen={isContributionOpen}
        onClose={() => setIsContributionOpen(false)}
        partners={supabasePartnersAsErp}
        accounts={accounts}
        preSelectedPartnerId={contributionPartnerId}
        onSaveContribution={(data, createJE) => void handleSaveContribution(data, createJE)}
      />
      <PartnerWithdrawalModal
        isOpen={isWithdrawalOpen}
        onClose={() => setIsWithdrawalOpen(false)}
        partners={supabasePartnersAsErp}
        accounts={accounts}
        preSelectedPartnerId={withdrawalPartnerId}
        onSaveWithdrawal={(data, createJE) => void handleSaveWithdrawal(data, createJE)}
      />
      <PartnershipDocuments
        isOpen={isDocsOpen}
        onClose={() => setIsDocsOpen(false)}
        activeSlug={activeSlug}
      />
    </>
  );
};
