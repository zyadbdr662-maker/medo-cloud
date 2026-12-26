import React from "react";
import {
  LayoutDashboard,
  FolderTree,
  BookOpenCheck,
  ReceiptText,
  Landmark,
  Users,
  Building2,
  Package,
  PieChart,
  FileSpreadsheet,
  Coins,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  BookOpen,
  Settings,
  Settings2,
  DatabaseBackup,
  ShoppingBag,
  Truck,
  Palette,
  GitBranch,
  Briefcase,
  X,
  Boxes,
  ArrowLeftRight,
  LogOut,
  RotateCcw,
  BookMarked,
  Scale,
  Handshake,
  Calculator,
  Database,
  Lock,
  Crown,
  Activity,
  CloudOff,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useActiveBranch } from "../hooks/useActiveBranch";
import { PWAInstallButton } from "./PWAInstallButton";
import { EdgeSwipeHandler } from "./EdgeSwipeHandler";
import { EdgeHandle } from "./EdgeHandle";
import { MeDoLogo } from "./MeDoLogo";
import { BranchSwitcher } from "./BranchSwitcher";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { usePlan } from "../context/PlanContext";
import { useAuth, normalizeRoleName, getRoleDisplayNameAr } from "../context/AuthContext";
import { useSubscriptionInfo } from "../hooks/useSubscriptionInfo";
import { supabase } from "../lib/supabaseClient";
import {
  PLANS_CONFIG,
  PlanType,
  normalizePlanKey,
  getEffectivePlanConfig,
} from "../config/plans";

const PLAN_MODULES: Record<string, string[]> = {
  SHOP: PLANS_CONFIG.SHOP.allowedTabs,
  TRIAL: PLANS_CONFIG.TRIAL.allowedTabs,
  BASIC: PLANS_CONFIG.BASIC.allowedTabs,
  PRO: PLANS_CONFIG.PRO.allowedTabs,
  ENTERPRISE: PLANS_CONFIG.ENTERPRISE.allowedTabs,
};

export type NavTab =
  | "DASHBOARD" | "USER_MANUAL" | "INTEGRATED_ERP" | "MEDO_BROCHURE"
  | "COLLABORATION" | "CHART_OF_ACCOUNTS" | "JOURNAL_ENTRIES" | "GENERAL_LEDGER"
  | "VOUCHERS" | "CASH_FLOW" | "SALES_RETURNS" | "PURCHASES_RETURNS"
  | "CUSTOMERS_AR" | "CLIENT_EXCHANGE" | "VENDORS_AP" | "CASH_AND_BANK"
  | "INVENTORY" | "BRANCH_MANAGEMENT" | "FIXED_ASSETS" | "COST_CENTERS"
  | "COST_ACCOUNTING" | "PARTNERS" | "EXPENSES_AND_REVENUES" | "HUMAN_RESOURCES"
  | "FINANCIAL_REPORTS" | "THEME_STUDIO" | "CURRENCY_SETTINGS" | "SETTINGS"
  | "SECURITY_AND_ROLES" | "SCHEDULED_BACKUP" | "CLOUD_SYNC" | "TRUST_CENTER"
  | "LEGAL_DOCUMENTS" | "AI_ASSISTANT" | "DATA_MIGRATION"
  | "EXECUTIVE_MASTER_SUITE" | "SUPER_ADMIN_SUBSCRIPTIONS" | "SUBSCRIPTION_PLANS"
  | "SAAS_PLATFORM" | "TEAM_MANAGEMENT" | "SUBSCRIPTION_BILLING"
  | "HUAWEI_CLOUD" | "ALIBABA_CLOUD" | "QQ_CLOUD" | "ECOMMERCE" | "BRANCHES" | "BRANCH_REPORTS";

const EcommerceEmojiIcon: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span
    className={`inline-flex items-center justify-center text-sm leading-none ${className}`}
    aria-hidden="true"
  >
    🛍️
  </span>
);

const BranchesEmojiIcon: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span
    className={`inline-flex items-center justify-center text-sm leading-none ${className}`}
    aria-hidden="true"
  >
    🏢
  </span>
);

const BranchReportsEmojiIcon: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span
    className={`inline-flex items-center justify-center text-sm leading-none ${className}`}
    aria-hidden="true"
  >
    📊
  </span>
);

interface SidebarItemConfig {
  id: NavTab;
  label: string;
  labelEn: string;
  icon: React.ElementType;
  subTab?: "V2_FINANCIAL" | "V2_WITHDRAWALS" | "V2_PARTNERS" | "V2_ASSEMBLY" | "DOCUMENTS";
}

interface SidebarGroupConfig {
  id: string;
  title: string;
  titleEn: string;
  icon: React.ElementType;
  items: SidebarItemConfig[];
}

const SIDEBAR_GROUPS: SidebarGroupConfig[] = [
  {
    id: "overview",
    title: "الرئيسية ونظرة عامة",
    titleEn: "Overview",
    icon: LayoutDashboard,
    items: [
      { id: "DASHBOARD", label: "لوحة التحكم التنفيذية", labelEn: "Executive Dashboard", icon: LayoutDashboard },
      { id: "BRANCHES", label: "الفروع", labelEn: "Branches & Audit Trail", icon: BranchesEmojiIcon },
      { id: "BRANCH_REPORTS", label: "تقارير الفروع", labelEn: "Branch Reports", icon: BranchReportsEmojiIcon },
      { id: "USER_MANUAL", label: "دليل الاستخدام المحاسبي", labelEn: "Accounting User Manual", icon: BookMarked },
      { id: "MEDO_BROCHURE", label: "كتيب ودليل النظام", labelEn: "System Product Guide", icon: BookOpen },
      { id: "INTEGRATED_ERP", label: "المنظومة المتكاملة", labelEn: "Integrated ERP Suite", icon: Boxes },
      { id: "COLLABORATION", label: "التعاون المؤسسي (ECP)", labelEn: "Enterprise Collaboration", icon: Briefcase },
    ],
  },
  {
    id: "financial",
    title: "المالية والمحاسبة",
    titleEn: "Finance & Accounting",
    icon: Calculator,
    items: [
      { id: "CHART_OF_ACCOUNTS", label: "شجرة الحسابات (FI)", labelEn: "Chart of Accounts", icon: FolderTree },
      { id: "JOURNAL_ENTRIES", label: "قيود اليومية العامة", labelEn: "Journal Entries", icon: BookOpenCheck },
      { id: "GENERAL_LEDGER", label: "دفتر الأستاذ العام (G/L)", labelEn: "General Ledger", icon: BookOpen },
      { id: "VOUCHERS", label: "سندات القبض والصرف", labelEn: "Receipt & Payment Vouchers", icon: ReceiptText },
      { id: "EXPENSES_AND_REVENUES", label: "المصروفات والإيرادات", labelEn: "Expenses & Revenues", icon: Coins },
      { id: "CASH_AND_BANK", label: "الخزائن والبنوك", labelEn: "Cash & Bank", icon: Landmark },
      { id: "CASH_FLOW", label: "التدفقات النقدية (IAS 7)", labelEn: "Cash Flow Statement", icon: Activity },
      { id: "FINANCIAL_REPORTS", label: "القوائم المالية والتقارير", labelEn: "Financial Reports", icon: FileSpreadsheet },
    ],
  },
  {
    id: "sales",
    title: "المبيعات والذمم المدينة",
    titleEn: "Sales & Receivables",
    icon: ShoppingBag,
    items: [
      { id: "SALES_RETURNS", label: "المبيعات والمرتجعات", labelEn: "Sales & Returns", icon: ShoppingBag },
      { id: "ECOMMERCE", label: "المتجر الإلكتروني", labelEn: "E-Commerce Store", icon: EcommerceEmojiIcon },
      { id: "CUSTOMERS_AR", label: "العملاء والمدينون (AR)", labelEn: "Customers & AR", icon: Users },
      { id: "CLIENT_EXCHANGE", label: "الصرافة والتحويلات", labelEn: "Exchange & Remittances", icon: ArrowLeftRight },
    ],
  },
  {
    id: "purchases",
    title: "المشتريات والذمم الدائنة",
    titleEn: "Purchases & Payables",
    icon: Truck,
    items: [
      { id: "PURCHASES_RETURNS", label: "المشتريات والمرتجعات", labelEn: "Purchases & Returns", icon: Truck },
      { id: "VENDORS_AP", label: "الموردون والدائنون (AP)", labelEn: "Vendors & AP", icon: Building2 },
    ],
  },
  {
    id: "inventory",
    title: "المخزون والأصول والتكاليف",
    titleEn: "Inventory, Assets & CO",
    icon: Package,
    items: [
      { id: "INVENTORY", label: "المخزون والمستودعات", labelEn: "Inventory & Stock", icon: Package },
      { id: "BRANCH_MANAGEMENT", label: "إدارة الفروع", labelEn: "Branch Management", icon: GitBranch },
      { id: "FIXED_ASSETS", label: "الأصول الثابتة (AA)", labelEn: "Fixed Assets", icon: Building2 },
      { id: "COST_CENTERS", label: "مراكز التكلفة (CO)", labelEn: "Cost Centers", icon: PieChart },
      { id: "COST_ACCOUNTING", label: "محاسبة التكاليف", labelEn: "Cost Accounting", icon: Calculator },
    ],
  },
  {
    id: "operations",
    title: "الموارد البشرية والشراكات",
    titleEn: "HR & Partnerships",
    icon: Settings2,
    items: [
      { id: "PARTNERS", label: "الشراكات ورؤوس الأموال", labelEn: "Partners & Equity", icon: Handshake },
      { id: "HUMAN_RESOURCES", label: "الموارد البشرية (HR)", labelEn: "Human Resources", icon: Users },
      { id: "TEAM_MANAGEMENT", label: "إدارة الفريق والموظفين", labelEn: "Team Management", icon: Users },
    ],
  },
  {
    id: "partnership_v2",
    title: "الشراكة والموقف المالي",
    titleEn: "Partnership Financial Suite",
    icon: Scale,
    items: [
      { id: "PARTNERS", subTab: "V2_FINANCIAL", label: "الموقف المالي", labelEn: "Financial Position", icon: Scale },
      { id: "PARTNERS", subTab: "V2_WITHDRAWALS", label: "المسحوبات", labelEn: "Withdrawals", icon: Coins },
      { id: "PARTNERS", subTab: "V2_PARTNERS", label: "أرصدة الشركاء", labelEn: "Partners Balances", icon: Users },
      { id: "PARTNERS", subTab: "V2_ASSEMBLY", label: "تقرير الجمعية العمومية", labelEn: "Assembly Report", icon: FileSpreadsheet },
      { id: "PARTNERS", subTab: "DOCUMENTS", label: "📚 وثائق الشراكة", labelEn: "Legal Documents Library", icon: BookOpen },
    ],
  },
  {
    id: "system",
    title: "النظام والإدارة والذكاء",
    titleEn: "System & Admin",
    icon: Settings,
    items: [
      { id: "AI_ASSISTANT", label: "المساعد المالي MeDo AI", labelEn: "AI Financial Copilot", icon: Sparkles },
      { id: "CURRENCY_SETTINGS", label: "إدارة العملات والصرف", labelEn: "Currency Settings", icon: Coins },
      { id: "SCHEDULED_BACKUP", label: "النسخ الاحتياطي السحابي", labelEn: "Cloud Backup", icon: DatabaseBackup },
      { id: "CLOUD_SYNC", label: "العمل دون اتصال والمزامنة", labelEn: "Offline & Cloud Sync", icon: CloudOff },
      { id: "DATA_MIGRATION", label: "ترحيل بيانات المحاسب", labelEn: "Data Migration", icon: Database },
      { id: "THEME_STUDIO", label: "محرر الثيمات والسمات", labelEn: "Theme Studio", icon: Palette },
      { id: "SECURITY_AND_ROLES", label: "الأمان والصلاحيات", labelEn: "Security & Roles", icon: KeyRound },
      { id: "TRUST_CENTER", label: "مركز الثقة", labelEn: "Trust Center", icon: ShieldCheck },
      { id: "SETTINGS", label: "إعدادات المنشأة والنظام", labelEn: "System Settings", icon: Settings },
      { id: "LEGAL_DOCUMENTS", label: "الوثائق القانونية", labelEn: "Legal Documents", icon: Scale },
    ],
  },
];

interface SidebarProps {
  activeTab: NavTab | "HOME_HUB";
  setActiveTab: (tab: NavTab | "HOME_HUB") => void;
  collapsed?: boolean;
  setCollapsed?: (c: boolean) => void;
  onToggleCollapse?: () => void;
  pendingApprovalsCount?: number;
  currentUser?: any;
  companyName?: string;
  onOpenAi?: () => void;
  onOpenOnboarding?: () => void;
  onLogout?: () => void;
  onRefreshSystem?: () => void;
  onQuickBackup?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  isAdminUnlocked?: boolean;
  onOpenAdminGateway?: () => void;
  onLockAdmin?: () => void;
  appVersion?: string;
  onVersionClick?: () => void;
  enabledModules?: Record<string, boolean>;
  onOpenInstantDeploy?: () => void;
  onOpenPatent?: () => void;
  onOpenSystemUpdate?: () => void;
  onOpenSapOnboarding?: () => void;
  onOpenUniversalSearch?: () => void;
  onNavigateTab?: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  collapsed: externalCollapsed,
  setCollapsed: externalSetCollapsed,
  onToggleCollapse,
  pendingApprovalsCount = 0,
  currentUser,
  companyName,
  onOpenAi,
  onLogout,
  onRefreshSystem,
  onQuickBackup,
  isMobileOpen = false,
  onCloseMobile,
  appVersion = "V1.2.4",
  onVersionClick,
  enabledModules = {},
  onNavigateTab,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [internalCollapsed, setInternalCollapsed] = React.useState(false);
  const [selectedPartnersV2Tab, setSelectedPartnersV2Tab] = React.useState<string>(() => {
    if (typeof window === "undefined") return "V2_FINANCIAL";
    try {
      return new URLSearchParams(window.location.search).get("v2tab") || "V2_FINANCIAL";
    } catch {
      return "V2_FINANCIAL";
    }
  });

  React.useEffect(() => {
    const syncV2Tab = (ev: Event) => {
      const next = (ev as CustomEvent<{ tab?: string }>).detail?.tab;
      if (next) setSelectedPartnersV2Tab(next);
    };
    window.addEventListener("medo:partners_v2_tab", syncV2Tab);
    return () => window.removeEventListener("medo:partners_v2_tab", syncV2Tab);
  }, []);
  const isCollapsed =
    externalSetCollapsed !== undefined ? Boolean(externalCollapsed) : internalCollapsed;
  const [isFloatingDrawerOpen, setIsFloatingDrawerOpen] = React.useState(false);
  const isDrawerOpen = Boolean(isMobileOpen) || isFloatingDrawerOpen;

  const handleCloseDrawer = React.useCallback(() => {
    setIsFloatingDrawerOpen(false);
    if (onCloseMobile) onCloseMobile();
  }, [onCloseMobile]);

  const [refreshing, setRefreshing] = React.useState(false);
  const [refreshNotice, setRefreshNotice] = React.useState(false);

  const handleSmartRefresh = React.useCallback(() => {
    if (refreshing) return;
    setRefreshing(true);
    setRefreshNotice(true);
    try {
      navigate(location.pathname + location.search, {
        replace: true,
        state: { _refresh: Date.now() },
      });
    } catch {
      // تجاهل أي خطأ في التنقل
    }
    setTimeout(() => setRefreshing(false), 800);
    setTimeout(() => setRefreshNotice(false), 2000);
  }, [refreshing, navigate, location.pathname, location.search]);

  React.useEffect(() => {
    try {
      window.dispatchEvent(
        new CustomEvent("medo-sidebar-state", {
          detail: { isOpen: isDrawerOpen },
        })
      );
    } catch {
      // تجاهل أي خطأ في بث حالة القائمة
    }
  }, [isDrawerOpen]);

  React.useEffect(() => {
    const onOpen = () => setIsFloatingDrawerOpen(true);
    const onClose = () => handleCloseDrawer();
    const onToggle = () => {
      if (isMobileOpen) {
        if (onCloseMobile) onCloseMobile();
        setIsFloatingDrawerOpen(false);
      } else {
        setIsFloatingDrawerOpen((prev) => !prev);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (isFloatingDrawerOpen || isMobileOpen)) {
        handleCloseDrawer();
      }
    };

    try {
      window.addEventListener("open_sidebar_drawer", onOpen);
      window.addEventListener("medo-sidebar-open", onOpen);
      window.addEventListener("close_sidebar_drawer", onClose);
      window.addEventListener("toggle_sidebar_drawer", onToggle);
      window.addEventListener("keydown", onKeyDown);
    } catch {
      return;
    }
    return () => {
      try {
        window.removeEventListener("open_sidebar_drawer", onOpen);
        window.removeEventListener("medo-sidebar-open", onOpen);
        window.removeEventListener("close_sidebar_drawer", onClose);
        window.removeEventListener("toggle_sidebar_drawer", onToggle);
        window.removeEventListener("keydown", onKeyDown);
      } catch {
        // ignore cleanup errors
      }
    };
  }, [handleCloseDrawer, isFloatingDrawerOpen, isMobileOpen, onCloseMobile]);

  const [expandedGroups, setExpandedGroups] = React.useState<string[]>([
    "overview",
    "financial",
    "sales",
    "partnership_v2",
  ]);

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  };

  const {
    plan,
    currentPlanConfig,
    planOverrides,
    tenantModuleOverrides,
    isTabUnlocked,
    openUpgradeModal,
    getMinimumPlanForTab,
    trialDaysRemaining,
  } = usePlan();

  const { info: subscriptionInfo } = useSubscriptionInfo();

  const [realPlan, setRealPlan] = React.useState<string | null>(null);

  const handleToggleCollapse = () => {
    if (typeof externalSetCollapsed === "function") {
      externalSetCollapsed(!isCollapsed);
    } else if (typeof onToggleCollapse === "function") {
      onToggleCollapse();
    } else {
      setInternalCollapsed((prev) => !prev);
    }
  };

  const userRole = currentUser?.role;
  const {
    hasModuleAccess,
    syncRole,
    userRole: authRole,
    allowedModules,
    isAuthenticated,
    isLoadingPermissions,
  } = useAuth();
  const effectiveRole = userRole || authRole;
  const normalizedEffectiveRole = normalizeRoleName(effectiveRole);
  const { activeBranchId, activeSlug: branchActiveSlug } = useActiveBranch();
  const isProTraderOwnerOrAdmin =
    normalizedEffectiveRole === "admin" ||
    allowedModules.includes("*");
  const canAccessAdminBilling =
    !normalizedEffectiveRole ||
    normalizedEffectiveRole === "admin" ||
    hasModuleAccess("SETTINGS", effectiveRole);
  const canAccessQuickBackup =
    !normalizedEffectiveRole ||
    normalizedEffectiveRole === "admin" ||
    hasModuleAccess("SCHEDULED_BACKUP", effectiveRole);

  React.useEffect(() => {
    if (userRole) {
      syncRole(userRole);
    }
  }, [userRole, syncRole]);

  const getSlugFromUrl = (): string => {
    if (typeof window === "undefined") return "";
    try {
      const params = new URLSearchParams(window.location.search);
      const urlTenant =
        params.get("tenant") || params.get("client") || params.get("company");
      return urlTenant ? urlTenant.toLowerCase().trim() : "";
    } catch {
      return "";
    }
  };

  const urlSlug = getSlugFromUrl();
  const storedSlug =
    typeof window !== "undefined"
      ? localStorage.getItem("medo_active_tenant_slug")
      : null;
  const activeTenantSlug = urlSlug || storedSlug || "";

  const activeTenantDetails =
    TenantIsolationService.getActiveTenantDetails(activeTenantSlug);

  const [kvTenantName, setKvTenantName] = React.useState<string>("");
  const [hasProTraderModule, setHasProTraderModule] = React.useState<boolean>(false);
  const [hasQatFarmingModule, setHasQatFarmingModule] = React.useState<boolean>(false);

  React.useEffect(() => {
    const fetchRealPlan = async () => {
      if (!activeTenantSlug) {
        setRealPlan(null);
        setHasProTraderModule(false);
        setHasQatFarmingModule(false);
        return;
      }
      try {
        const [{ data }, { data: modData }, { data: qatModData }] = await Promise.all([
          supabase
            .from("subscriptions")
            .select("plan_type")
            .eq("tenant_slug", activeTenantSlug)
            .maybeSingle(),
          supabase
            .from("tenant_modules")
            .select("is_enabled")
            .eq("tenant_slug", activeTenantSlug)
            .eq("module_key", "pro_trader")
            .maybeSingle(),
          supabase
            .from("tenant_modules")
            .select("is_enabled")
            .eq("tenant_slug", activeTenantSlug)
            .eq("module_key", "qat_farming")
            .maybeSingle(),
        ]);
        if (data?.plan_type) {
          setRealPlan(data.plan_type.toUpperCase());
        }
        setHasProTraderModule(Boolean(modData?.is_enabled));
        setHasQatFarmingModule(Boolean(qatModData?.is_enabled));
      } catch (err) {
        console.warn("Real plan fetch failed:", err);
      }
    };
    fetchRealPlan();
    const handlePlanRefresh = () => fetchRealPlan();
    window.addEventListener("medo:plan_updated", handlePlanRefresh);
    window.addEventListener("tenant_switched", handlePlanRefresh);
    return () => {
      window.removeEventListener("medo:plan_updated", handlePlanRefresh);
      window.removeEventListener("tenant_switched", handlePlanRefresh);
    };
  }, [activeTenantSlug]);

  const isRealArabicTenantName = React.useCallback(
    (name: string | null | undefined, slug: string): boolean => {
      const clean = (name || "").trim();
      if (!clean) return false;
      const low = clean.toLowerCase();
      const s = (slug || "").trim().toLowerCase();
      if (s && (low === s || clean === `منشأة ${slug}` || clean === `شركة ${slug}`))
        return false;
      if (low.startsWith("tenant-") || low.startsWith("demo-")) return false;
      return true;
    },
    []
  );

  const fetchTenantName = React.useCallback(
    async (explicitSlug?: string) => {
      const slug = (
        explicitSlug ||
        getSlugFromUrl() ||
        (typeof window !== "undefined"
          ? localStorage.getItem("medo_active_tenant_slug")
          : null) ||
        ""
      )
        .trim()
        .toLowerCase();
      if (!slug) {
        setKvTenantName("");
        return;
      }

      try {
        const storedArabicName = localStorage.getItem("medo_active_tenant_name");
        if (isRealArabicTenantName(storedArabicName, slug)) {
          setKvTenantName(storedArabicName!.trim());
        } else {
          const cachedTenant = JSON.parse(
            localStorage.getItem("currentTenant") || "{}"
          );
          const cachedName =
            cachedTenant?.nameAr || cachedTenant?.companyNameAr || cachedTenant?.name;
          if (isRealArabicTenantName(cachedName, slug)) {
            setKvTenantName(String(cachedName).trim());
          }
        }
      } catch {}

      try {
        const { data: tenantRow, error: tenantErr } = await supabase
          .from("tenants")
          .select("name_ar")
          .eq("tenant_slug", slug)
          .maybeSingle();

        let cloudName =
          !tenantErr && tenantRow?.name_ar ? String(tenantRow.name_ar).trim() : "";

        if (!isRealArabicTenantName(cloudName, slug)) {
          const { data: phRow } = await supabase
            .from("pharmacy_settings")
            .select("pharmacy_name")
            .eq("tenant_slug", slug)
            .maybeSingle();
          if (phRow?.pharmacy_name) {
            cloudName = String(phRow.pharmacy_name).trim();
          }
        }

        if (isRealArabicTenantName(cloudName, slug)) {
          localStorage.setItem("medo_active_tenant_name", cloudName);
          setKvTenantName(cloudName);
          return;
        }
      } catch {}

      try {
        const res = await fetch(`/api/tenants?slug=${encodeURIComponent(slug)}`);
        if (res.ok) {
          const contentType = res.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const data = await res.json();
            const realName =
              data?.nameAr || data?.companyNameAr || data?.name_ar || data?.name;
            if (isRealArabicTenantName(realName, slug)) {
              const cleanReal = String(realName).trim();
              localStorage.setItem("medo_active_tenant_name", cleanReal);
              setKvTenantName(cleanReal);
            }
          }
        }
      } catch {}
    },
    [isRealArabicTenantName]
  );

  React.useEffect(() => {
    fetchTenantName();
    const handleRefresh = (e?: any) => {
      const customSlug = e?.detail?.slug || e?.detail?.tenantId;
      fetchTenantName(customSlug);
    };
    window.addEventListener("medo:refresh-sidebar", handleRefresh);
    window.addEventListener("tenant_switched", handleRefresh);
    window.addEventListener("tenants_updated", handleRefresh);
    window.addEventListener("storage", handleRefresh);
    return () => {
      window.removeEventListener("medo:refresh-sidebar", handleRefresh);
      window.removeEventListener("tenant_switched", handleRefresh);
      window.removeEventListener("tenants_updated", handleRefresh);
      window.removeEventListener("storage", handleRefresh);
    };
  }, [fetchTenantName]);

  const validPropName = isRealArabicTenantName(companyName, activeTenantSlug)
    ? companyName!.trim()
    : "";
  const storedTenantArabicName =
    typeof window !== "undefined"
      ? localStorage.getItem("medo_active_tenant_name")
      : "";
  const validStoredName = isRealArabicTenantName(
    storedTenantArabicName,
    activeTenantSlug
  )
    ? storedTenantArabicName!.trim()
    : "";
  const validCacheName = isRealArabicTenantName(
    activeTenantDetails?.nameAr,
    activeTenantSlug
  )
    ? activeTenantDetails.nameAr!.trim()
    : "";
  const isAlnahj = activeTenantSlug === "alnahj-alakhir";

  const displayCompanyName =
    validPropName ||
    validStoredName ||
    kvTenantName ||
    validCacheName ||
    (isAlnahj ? "شركة النهج الأخير" : "") ||
    (activeTenantSlug && activeTenantSlug !== "medo-tech"
      ? activeTenantSlug
      : "SAP/MeDO ERP");

  // Auto-expand the group containing the currently active tab
  React.useEffect(() => {
    const matchingGroup = SIDEBAR_GROUPS.find((g) =>
      g.items.some((item) => item.id === activeTab)
    );
    if (matchingGroup) {
      setExpandedGroups((prev) =>
        prev.includes(matchingGroup.id) ? prev : [...prev, matchingGroup.id]
      );
    }
  }, [activeTab]);

  const activeEffectivePlanKey: PlanType = normalizePlanKey(realPlan || plan);
  const effectivePlanConfig =
    getEffectivePlanConfig(
      activeEffectivePlanKey,
      planOverrides,
      tenantModuleOverrides
    ) || currentPlanConfig;
  const resolvedAllowedModules: string[] =
    Array.isArray(effectivePlanConfig?.allowedModules) &&
    effectivePlanConfig.allowedModules.length > 0
      ? effectivePlanConfig.allowedModules
      : PLAN_MODULES[activeEffectivePlanKey] || PLANS_CONFIG.TRIAL.allowedTabs;

  const filteredGroups = SIDEBAR_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      const requiresRbacCheck =
        normalizedEffectiveRole !== "admin" &&
        (Boolean(normalizedEffectiveRole) || isAuthenticated);
      if (requiresRbacCheck) {
        if (!hasModuleAccess(item.id, effectiveRole)) {
          return false;
        }
      }
      if (item.id === "ECOMMERCE" || item.id === "BRANCHES" || item.id === "BRANCH_REPORTS") return true;
      if (enabledModules && enabledModules[item.id] === false) return false;
      if (item.id === "DASHBOARD") return true;
      return resolvedAllowedModules.includes(item.id);
    }),
  })).filter((group) => group.items.length > 0);

  const handleTabChange = (
    id: NavTab,
    label: string,
    subTab?: SidebarItemConfig["subTab"]
  ) => {
    if (
      normalizedEffectiveRole !== "admin" &&
      (Boolean(normalizedEffectiveRole) || isAuthenticated) &&
      !hasModuleAccess(id, effectiveRole)
    ) {
      navigate("/unauthorized");
      handleCloseDrawer();
      return;
    }

    if (id === "ECOMMERCE") {
      navigate("/ecommerce");
      handleCloseDrawer();
      return;
    }

    if (id === "BRANCHES") {
      navigate("/branches");
      handleCloseDrawer();
      return;
    }

    if (id === "BRANCH_REPORTS") {
      navigate("/branch-reports");
      handleCloseDrawer();
      return;
    }

    const isUnlocked =
      id === "DASHBOARD" ||
      resolvedAllowedModules.includes(id) ||
      isTabUnlocked(id);

    if (!isUnlocked) {
      const minPlan = getMinimumPlanForTab(id);
      openUpgradeModal(minPlan, label || id);
      handleCloseDrawer();
      return;
    }

    if (subTab) {
      setSelectedPartnersV2Tab(subTab);
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("v2tab", subTab);
        window.history.replaceState({}, "", url.pathname + url.search + url.hash);
        window.dispatchEvent(
          new CustomEvent("medo:partners_v2_tab", { detail: { tab: subTab } })
        );
      } catch {
        // ignore URL/event sync errors
      }
    }

    if (id === "AI_ASSISTANT" && onOpenAi) {
      onOpenAi();
    } else if (onNavigateTab) {
      onNavigateTab(id);
    } else {
      setActiveTab(id);
    }

    handleCloseDrawer();
  };

  const effectivePlanName =
    subscriptionInfo?.state === "no_subscription"
      ? "بدون باقة"
      : subscriptionInfo?.planName || effectivePlanConfig.nameAr || "بدون باقة";
  const effectivePlanBadge =
    subscriptionInfo?.state === "no_subscription"
      ? "لا يوجد اشتراك نشط"
      : subscriptionInfo?.daysLeft !== null && subscriptionInfo?.daysLeft !== undefined
      ? `متبقي ${subscriptionInfo.daysLeft} يوم`
      : activeEffectivePlanKey === "TRIAL"
      ? `متبقي ${trialDaysRemaining} يوماً`
      : effectivePlanConfig.badge;

  const renderSidebarContent = (forceExpanded: boolean = false) => {
    const isActuallyCollapsed = forceExpanded ? false : isCollapsed;

    return (
      <div
        className="flex flex-col h-full bg-[#0A192F] text-slate-300 w-full select-none"
        dir="rtl"
      >
        {/* Header (SAP Fiori Horizon Style) */}
        <div className="p-4 border-b border-[#1E3A8A]/50 bg-gradient-to-b from-[#112240]/50 to-transparent shrink-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <MeDoLogo variant="cloud" className="h-10 w-10 rounded-xl bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shrink-0" />
              {!isActuallyCollapsed && (
                <div className="min-w-0 flex-1">
                  <h2
                    className="text-sm font-bold text-white truncate"
                    title={displayCompanyName}
                  >
                    {displayCompanyName}
                  </h2>
                  <p className="text-[11px] text-slate-400 truncate">
                    {normalizedEffectiveRole === "cashier"
                      ? "بوابة المبيعات والكاشير"
                      : normalizedEffectiveRole === "purchaser"
                      ? "بوابة المشتريات والتوريدات"
                      : normalizedEffectiveRole === "accountant"
                      ? "بوابة المحاسبة والتقارير"
                      : normalizedEffectiveRole === "viewer" || normalizedEffectiveRole === "auditor"
                      ? "بوابة التقارير والمراجعة (قراءة فقط)"
                      : "منظومة الإدارة والمحاسبة"}
                  </p>
                </div>
              )}
            </div>

            {forceExpanded ? (
              <button
                type="button"
                onClick={handleCloseDrawer}
                aria-label="إغلاق القائمة الجانبية"
                title="إغلاق القائمة"
                className="p-2 rounded-lg text-slate-300 hover:text-white bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/35 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4 text-[#C9A227]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleToggleCollapse}
                aria-label={isActuallyCollapsed ? "توسيع القائمة" : "طي القائمة"}
                className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/50 cursor-pointer transition-colors"
              >
                {isActuallyCollapsed ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {/* شارة الدور والباقة + زر الترقية */}
          {!isActuallyCollapsed ? (
            <div className="space-y-2">
              {normalizedEffectiveRole && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/70 text-[11px]">
                  <span className="text-slate-400 truncate">الصلاحية:</span>
                  <span className="font-bold text-[#C9A227] truncate">
                    {isLoadingPermissions
                      ? "جاري التحقق..."
                      : `${getRoleDisplayNameAr(effectiveRole)}${
                          allowedModules.includes("*")
                            ? ""
                            : ` (${allowedModules.length})`
                        }`}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1 px-2.5 py-1.5 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227]">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-bold truncate">{effectivePlanName}</span>
                    {subscriptionInfo?.isTrial && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/25 border border-[#C9A227]/50 text-[9px] font-black text-[#C9A227]">
                        تجريبي
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-[#C9A227]/80 truncate">
                    {effectivePlanBadge}
                  </div>
                </div>
                {canAccessAdminBilling && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("SUBSCRIPTION_BILLING" as any);
                      handleCloseDrawer();
                    }}
                    title="ترقية الباقة"
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>ترقية</span>
                  </button>
                )}
              </div>
              <BranchSwitcher />
            </div>
          ) : canAccessAdminBilling ? (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("SUBSCRIPTION_BILLING" as any);
                  handleCloseDrawer();
                }}
                className="w-9 h-9 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] hover:bg-[#C9A227]/25 transition-colors cursor-pointer"
                title={`الباقة: ${effectivePlanName}`}
              >
                <Crown className="w-4 h-4" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Collapsible Navigation Groups (SAP Fiori) */}
        <nav
          className="flex-1 p-2 space-y-1 overflow-y-auto custom-scrollbar"
          dir="rtl"
          aria-label="القائمة الرئيسية للوحدات"
        >
          {filteredGroups.map((group) => {
            const GroupIcon = group.icon;
            const isExpanded = isActuallyCollapsed
              ? true
              : expandedGroups.includes(group.id);
            const hasActiveItem = group.items.some(
              (item) => item.id === activeTab
            );

            return (
              <div key={group.id} className="mb-1">
                {!isActuallyCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isExpanded}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg transition-colors cursor-pointer min-h-[44px] ${
                      hasActiveItem || isExpanded
                        ? "bg-[#112240]/60 text-[#C9A227]"
                        : "text-slate-300 hover:bg-[#1E3A8A]/30 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GroupIcon
                        className={`w-4 h-4 shrink-0 ${
                          hasActiveItem || isExpanded
                            ? "text-[#C9A227]"
                            : "text-slate-400"
                        }`}
                      />
                      <span className="text-sm font-bold truncate">
                        {group.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {group.items.length}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>
                )}

                {isExpanded && (
                  <div
                    className={`space-y-0.5 ${
                      !isActuallyCollapsed
                        ? "mt-1 mr-3 pr-2 border-r border-[#1E3A8A]/40 animate-in slide-in-from-top-2"
                        : "space-y-1"
                    }`}
                  >
                    {group.items.map((item) => {
                      const ItemIcon = item.icon;
                      const isActive =
                        item.id === "ECOMMERCE"
                          ? location.pathname === "/ecommerce"
                          : item.id === "BRANCHES"
                          ? location.pathname === "/branches"
                          : item.id === "BRANCH_REPORTS"
                          ? location.pathname === "/branch-reports"
                          : item.subTab
                          ? activeTab === item.id && selectedPartnersV2Tab === item.subTab
                          : activeTab === item.id;
                      const isUnlocked =
                        item.id === "DASHBOARD" ||
                        item.id === "ECOMMERCE" ||
                        item.id === "BRANCHES" ||
                        item.id === "BRANCH_REPORTS" ||
                        resolvedAllowedModules.includes(item.id) ||
                        isTabUnlocked(item.id);
                      const badgeCount =
                        item.id === "JOURNAL_ENTRIES" && pendingApprovalsCount > 0
                          ? pendingApprovalsCount
                          : null;

                      return (
                        <button
                          key={item.subTab ? `${item.id}_${item.subTab}` : item.id}
                          type="button"
                          onClick={() => handleTabChange(item.id, item.label, item.subTab)}
                          title={
                            !isUnlocked
                              ? `${item.label} (يتطلب ترقية الباقة)`
                              : isActuallyCollapsed
                              ? item.label
                              : undefined
                          }
                          className={`group w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all min-h-[44px] cursor-pointer ${
                            item.id === "ECOMMERCE"
                              ? isActive
                                ? "bg-[#C9A227] text-[#0A192F] font-bold"
                                : "bg-[#112240] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F]"
                              : isActive
                              ? "bg-[#1E3A8A] text-[#C9A227] border-r-2 border-[#C9A227]"
                              : !isUnlocked
                              ? "opacity-60 text-slate-500 hover:bg-[#1E3A8A]/20 hover:text-slate-300"
                              : "text-slate-300 hover:bg-[#1E3A8A]/30 hover:text-white"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ItemIcon
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                isActive
                                  ? "text-[#C9A227]"
                                  : "text-slate-400 group-hover:text-white"
                              }`}
                            />
                            {!isActuallyCollapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </div>

                          {!isActuallyCollapsed && (
                            <div className="flex items-center gap-1 shrink-0">
                              {!isUnlocked ? (
                                <Lock className="w-3.5 h-3.5 text-[#C9A227]" />
                              ) : badgeCount !== null ? (
                                <span className="px-2 py-0.5 rounded bg-[#C9A227] text-[#0A192F] text-xs font-bold font-mono tabular-nums">
                                  {badgeCount}
                                </span>
                              ) : null}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-[#1E3A8A]/50 space-y-2 bg-[#071324]/80 shrink-0">
          <PWAInstallButton variant="sidebar" />

          <div className="border-t border-[#C9A227]/20 my-2 pt-2">
            <button
              type="button"
              disabled={refreshing}
              onClick={handleSmartRefresh}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#112240] text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] disabled:opacity-60 disabled:cursor-not-allowed border border-[#C9A227]/30 rounded-lg py-2 px-3 text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
              title="تحديث البيانات"
            >
              <span aria-hidden="true" className={refreshing ? "inline-block animate-spin" : ""}>
                🔄
              </span>
              {!isActuallyCollapsed && (
                <span>{refreshing ? "جاري التحديث..." : "تحديث البيانات"}</span>
              )}
            </button>
            {refreshNotice && !isActuallyCollapsed && (
              <div className="mt-1.5 text-center text-[11px] font-bold text-[#C9A227]">
                ✅ جاري التحديث...
              </div>
            )}
          </div>

          {onRefreshSystem && (
            <button
              type="button"
              onClick={() => {
                onRefreshSystem();
                handleCloseDrawer();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-200 text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
              title="تحديث النظام"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#C9A227]" />
              {!isActuallyCollapsed && <span>تحديث النظام</span>}
            </button>
          )}

          {onQuickBackup && canAccessQuickBackup && (
            <button
              type="button"
              onClick={() => {
                onQuickBackup();
                handleCloseDrawer();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-200 text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
              title="النسخ الاحتياطي"
            >
              <DatabaseBackup className="w-3.5 h-3.5 text-slate-300" />
              {!isActuallyCollapsed && <span>النسخ الاحتياطي</span>}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem("activeTenantSlug");
                sessionStorage.removeItem("activeTenantSlug");
                localStorage.removeItem("pro_trader_authenticated");
                sessionStorage.removeItem("pro_trader_authenticated");
              } catch {
                // ignore storage errors
              }
              handleCloseDrawer();
              navigate("/login");
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
            title="إظهار شاشة الدخول"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {!isActuallyCollapsed && <span>🔐 إظهار شاشة الدخول</span>}
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={() => {
                handleCloseDrawer();
                onLogout();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-bold transition-colors cursor-pointer min-h-[40px]"
              title="تسجيل الخروج"
            >
              <LogOut className="w-3.5 h-3.5" />
              {!isActuallyCollapsed && <span>تسجيل الخروج</span>}
            </button>
          )}

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={onVersionClick}
              className="text-[11px] text-slate-400 hover:text-slate-200 font-mono tabular-nums transition-colors cursor-pointer"
              title="إصدار النظام"
            >
              {!isActuallyCollapsed ? `MeDo ERP · ${appVersion}` : appVersion}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <EdgeSwipeHandler />
      <EdgeHandle />
      {/* زر فتح القائمة العائمة من يمين الشاشة */}
      {!isDrawerOpen && (
        <button
          type="button"
          onClick={() => setIsFloatingDrawerOpen(true)}
          aria-label="فتح القائمة الجانبية العائمة"
          title="القائمة الرئيسية"
          className="hidden lg:flex fixed top-24 right-0 z-[60] items-center gap-1.5 pl-3 pr-2 py-2.5 rounded-l-2xl bg-[#112240]/95 hover:bg-[#1E3A8A] border border-r-0 border-[#C9A227]/50 text-[#C9A227] shadow-2xl shadow-black/50 backdrop-blur-md transition-all cursor-pointer group"
        >
          <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span className="text-xs font-black tracking-wide">القائمة</span>
        </button>
      )}

      {/* القائمة الجانبية العائمة (Floating Drawer) من يمين الشاشة */}
      <div
        className={`fixed inset-0 z-[70] transition-opacity duration-300 ${
          isDrawerOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        }`}
        dir="rtl"
        aria-hidden={!isDrawerOpen}
      >
        {/* خلفية التعتيم */}
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
          onClick={handleCloseDrawer}
          aria-hidden="true"
        />

        {/* الدرج العائم المنزلق من يمين الشاشة */}
        <aside
          className={`fixed top-0 right-0 bottom-0 z-[71] w-80 max-w-[88vw] h-full bg-[#0A192F] border-l border-[#C9A227]/35 shadow-2xl shadow-black/70 flex flex-col transform transition-transform duration-300 ease-out ${
            isDrawerOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          {renderSidebarContent(true)}
        </aside>
      </div>
    </>
  );
};
