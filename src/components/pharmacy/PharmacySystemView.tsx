import React, { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BackButton } from "../common/BackButton";
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Barcode,
  BookOpen,
  BookOpenCheck,
  Boxes,
  Briefcase,
  Building2,
  Calculator,
  CalendarClock,
  Camera,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Cloud,
  Coins,
  Copy,
  CreditCard,
  Database,
  DatabaseBackup,
  DollarSign,
  Download,
  Edit3,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Filter,
  FolderTree,
  GitBranch,
  Handshake,
  History,
  KeyRound,
  Landmark,
  Layers,
  LayoutDashboard,
  Link2,
  Loader2,
  LogOut,
  MessageCircle,
  Minus,
  Package,
  PackageCheck,
  Palette,
  PieChart,
  Pill,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Trash2,
  Truck,
  Upload,
  User,
  Users,
  Wallet,
  Warehouse,
  Wifi,
  WifiOff,
  X,
  XCircle,
  Sparkles,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { pharmacyOfflineSync } from "../../services/pharmacyOfflineSync";
import { hashPassword } from "../../utils/encryption";
import { PlanContext, PlanProvider, usePlan } from "../../context/PlanContext";
import { getEffectivePlanConfig, normalizePlanKey, PLANS_CONFIG, buildWhatsAppUpgradeUrl, ERP_MODULES_CATALOG, type PlanType } from "../../config/plans";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../../services/fuePointsService";
import type { Branch, CurrencyCode, InventoryItem, Vendor } from "../../types/erp";
import { INITIAL_CURRENCIES } from "../../data/initialERPData";
import { fetchBranchesFromCloud } from "../../services/branchAccountingService";
import {
  fetchWarehouses,
  getPharmacyMedicineWarehouseMap,
  setPharmacyMedicineWarehouse,
  type PurchaseOrderRecord,
  type WarehouseRecord,
} from "../../services/procurementService";
import {
  fetchPharmacyLinkedJournalEntries,
  syncPharmacyPurchaseToAccounting,
  syncPharmacyReturnToAccounting,
  syncPharmacySaleToAccounting,
  syncPharmacyVoucherToAccounting,
  type LinkedJournalEntrySummary,
} from "../../services/pharmacyAccountingBridge";
import { ModuleErrorBoundary } from "../common/ModuleErrorBoundary";
import {
  PrintPortal,
  PrintableInvoiceTemplate,
  triggerPortalPrint,
} from "../common/PrintPortal";
import { BalanceAttestationModal } from "../common/BalanceAttestationModal";
import { ClientCorrespondenceModal } from "../common/ClientCorrespondenceModal";
import {
  CameraInvoiceScannerModal,
  type ScannedInvoiceDraft,
} from "../common/CameraInvoiceScannerModal";
import { PharmacyAuthGate, type PharmacyUserAccount } from "./PharmacyAuthGate";
import {
  PharmacyUnitsModal,
  convertUnitQuantity,
  loadMedicineUnitMap,
  loadPharmacyUnits,
  sortUnitsForPurchase,
  sortUnitsForSale,
  type PharmacyUnitDefinition,
} from "./PharmacyUnitsModal";
import {
  PharmacyExpensesRevenuesTab,
  saveExpenseMetaEntry,
} from "./PharmacyExpensesRevenuesTab";
import {
  PharmacyQuickActionsBar,
  type QuickExpensePayload,
} from "./PharmacyQuickActionsBar";
import {
  PharmacyImportModal,
  type ImportEntityTarget,
} from "./PharmacyImportModal";
import { PharmacyBackupPanel } from "./PharmacyBackupPanel";
import { exportBackupBADR } from "../../services/badrBackupService";
import { SuiteSettingsView } from "../SuiteSettingsView";
import { UnifiedARPanel } from "./UnifiedARPanel";
import { PWAInstallButton } from "../PWAInstallButton";
import { WarehousesTab } from "../inventory/WarehousesTab";
import { ProcurementCyclePanel } from "../procurement/ProcurementCyclePanel";
import {
  PharmacyGeneralModulesRenderer,
  GENERAL_MODULE_TABS,
  type PharmacyGeneralModuleTab,
} from "./PharmacyGeneralModulesRenderer";
import {
  buildCustomerStatement,
  buildSaleShareText,
  buildStatementShareText,
  buildSupplierStatement,
  buildVoucherShareText,
  computePharmacyFinancialStatements,
  copyTextToClipboard,
  downloadImportTemplateExcel,
  downloadJsonFile,
  exportHtmlElementToPdf,
  exportMultiSheetExcelBackup,
  exportRowsToExcel,
  extractPaymentMethodFromNotes,
  getSmsShareUrl,
  getTelegramShareUrl,
  getWhatsAppShareUrl,
  type PartyStatementSummary,
} from "./pharmacyUtils";

// ============================================================
// Types
// ============================================================

type PharmacyCoreTab =
  | "DASHBOARD"
  | "POS"
  | "INVENTORY"
  | "WAREHOUSES"
  | "PURCHASES"
  | "PURCHASE_REQUESTS"
  | "PURCHASE_ORDERS"
  | "GOODS_RECEIPTS"
  | "CUSTOMERS"
  | "CUSTOMERS_AR"
  | "SUPPLIERS"
  | "INVOICES"
  | "VOUCHERS"
  | "EXPENSES_REVENUES"
  | "REPORTS"
  | "SETTINGS";

type PharmacyTab = PharmacyCoreTab | PharmacyGeneralModuleTab;

const PHARMACY_TAB_TO_PLAN_MODULES: Record<PharmacyTab, string[]> = {
  DASHBOARD: ["DASHBOARD", "PHARMACY"],
  POS: ["POS", "SALES", "SALES_RETURNS"],
  INVENTORY: ["INVENTORY"],
  WAREHOUSES: ["WAREHOUSES"],
  PURCHASES: ["PURCHASES", "PURCHASES_RETURNS"],
  PURCHASE_REQUESTS: ["PURCHASE_REQUESTS"],
  PURCHASE_ORDERS: ["PURCHASE_ORDERS"],
  GOODS_RECEIPTS: ["GOODS_RECEIPTS"],
  CUSTOMERS: ["CUSTOMERS", "CUSTOMERS_AR"],
  CUSTOMERS_AR: ["CUSTOMERS_AR", "CUSTOMERS"],
  SUPPLIERS: ["SUPPLIERS", "VENDORS_AP"],
  INVOICES: ["INVOICES"],
  VOUCHERS: ["VOUCHERS"],
  EXPENSES_REVENUES: ["EXPENSES_REVENUES", "EXPENSES_AND_REVENUES"],
  REPORTS: ["REPORTS", "FINANCIAL_REPORTS"],
  SETTINGS: ["SETTINGS", "PHARMACY"],
  // وحدات النظام العام المرتبطة بالباقات (تظهر فقط إن كانت ضمن allowed_modules لباقة الصيدلية)
  HUMAN_RESOURCES: ["HR", "HUMAN_RESOURCES", "PAYROLL"],
  TEAM_MANAGEMENT: ["TEAM_MANAGEMENT"],
  FIXED_ASSETS: ["FIXED_ASSETS"],
  COST_CENTERS: ["COST_CENTERS"],
  COST_ACCOUNTING: ["COST_ACCOUNTING"],
  PARTNERS: ["PARTNERS"],
  CHART_OF_ACCOUNTS: ["CHART_OF_ACCOUNTS"],
  JOURNAL_ENTRIES: ["JOURNAL_ENTRIES"],
  GENERAL_LEDGER: ["GENERAL_LEDGER"],
  CASH_AND_BANK: ["CASH_BANK", "CASH_AND_BANK"],
  CASH_FLOW: ["CASH_FLOW"],
  CLIENT_EXCHANGE: ["EXCHANGE", "CLIENT_EXCHANGE"],
  BRANCH_MANAGEMENT: ["BRANCHES", "BRANCH_MANAGEMENT", "BRANCH_ACCOUNTING_ADVANCED"],
  CURRENCY_SETTINGS: ["MULTI_CURRENCY", "CURRENCY_SETTINGS"],
  COLLABORATION: ["COLLABORATION"],
  INTEGRATED_ERP: ["INTEGRATED_ERP"],
  AI_ASSISTANT: ["AI_ASSISTANT"],
  SCHEDULED_BACKUP: ["BACKUP", "SCHEDULED_BACKUP"],
  DATA_MIGRATION: ["DATA_MIGRATION"],
  THEME_STUDIO: ["THEME_STUDIO"],
  CLOUD_SYNC: ["CLOUD_SYNC", "HUAWEI_CLOUD", "ALIBABA_CLOUD", "QQ_CLOUD"],
  TRUST_CENTER: ["TRUST_CENTER"],
  SECURITY_AND_ROLES: ["ADVANCED_PERMISSIONS", "SECURITY_AND_ROLES"],
  USER_MANUAL: ["USER_MANUAL"],
  MEDO_BROCHURE: ["MEDO_BROCHURE"],
  LEGAL_DOCUMENTS: ["LEGAL_DOCUMENTS"],
};

const PHARMACY_CORE_DEFAULT_MODULE_KEYS: string[] = [
  "pharmacy",
  "pos",
  "inventory",
  "purchases",
  "customers",
  "customers_ar",
  "suppliers",
  "vouchers",
  "reports",
];

const PHARMACY_FALLBACK_TABS: PharmacyTab[] = [
  "DASHBOARD",
  "POS",
  "INVENTORY",
  "PURCHASES",
  "CUSTOMERS_AR",
  "SUPPLIERS",
  "VOUCHERS",
  "REPORTS",
  "SETTINGS",
];

// قسم «النظام والإدارة والذكاء» الموحد مع النظام العام (Sidebar.tsx)
const SYSTEM_ADMIN_AI_TABS: PharmacyTab[] = [
  "AI_ASSISTANT",
  "THEME_STUDIO",
  "USER_MANUAL",
  "SCHEDULED_BACKUP",
  "DATA_MIGRATION",
  "INTEGRATED_ERP",
  "COLLABORATION",
];

// تبويبات مخصصة قديمة مخفية من العرض فقط (بدون حذف كودها) بعد توحيدها مع النظام العام
const HIDDEN_CUSTOM_LEGACY_TABS: PharmacyTab[] = [
  "CUSTOMERS",
  "MEDO_BROCHURE",
  "LEGAL_DOCUMENTS",
  "TRUST_CENTER",
];

type PaymentMethod = "CASH" | "CARD" | "TRANSFER" | "CREDIT";
type InventoryFilter = "ALL" | "LOW" | "OUT" | "EXPIRING";
type VoucherType = "RECEIPT" | "PAYMENT";

type StockCategory = "FRONT_STORE" | "CLEARANCE" | "CONSIGNMENT";

export interface PharmacyMedicine {
  id: string;
  tenant_slug: string;
  name: string;
  barcode: string | null;
  category: string | null;
  stock_category?: StockCategory;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  min_quantity: number;
  expiry_date: string | null;
  warehouse_id?: string | null;
  is_published?: boolean;
  created_at?: string;
}

export interface PharmacySaleItem {
  id: string;
  sale_id: string;
  medicine_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  medicine_name?: string;
}

export interface PharmacySale {
  id: string;
  tenant_slug: string;
  invoice_number: string;
  total_amount: number;
  discount: number;
  payment_method: string;
  customer_name: string | null;
  customer_id?: string | null;
  branch_id?: string | null;
  status?: "COMPLETED" | "RETURNED" | string;
  created_at: string;
  items?: PharmacySaleItem[];
}

export interface PharmacyCustomer {
  id: string;
  tenant_slug: string;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number;
  credit_limit?: number;
  credit_hold?: boolean;
  created_at?: string;
}

export interface PharmacySupplier {
  id: string;
  tenant_slug: string;
  name: string;
  phone: string | null;
  address: string | null;
  balance: number;
  created_at?: string;
}

export interface PharmacyVoucher {
  id: string;
  tenant_slug: string;
  voucher_type: VoucherType;
  voucher_date: string;
  amount: number;
  party_name: string;
  party_id?: string | null;
  branch_id?: string | null;
  notes: string | null;
  created_at?: string;
}

export interface PharmacySettingsData {
  id?: string;
  tenant_slug: string;
  pharmacy_name: string;
  logo_url: string;
  tax_number: string;
  phone: string;
  address: string;
  currency: CurrencyCode;
  is_active?: boolean;
  updated_at?: string;
}

export interface PharmacyAuditLog {
  id: string;
  tenant_slug: string;
  action: string;
  details: string | null;
  user_name: string | null;
  created_at: string;
}

interface CartItem {
  medicine: PharmacyMedicine;
  quantity: number;
  unit: string;
}

interface PurchaseLineDraft {
  tempId: string;
  mode: "EXISTING" | "NEW";
  medicineId: string;
  name: string;
  barcode: string;
  category: string;
  unit: string;
  quantity: number;
  purchasePrice: number;
  sellingPrice: number;
  minQuantity: number;
  expiryDate: string;
}

interface PurchaseLogEntry {
  id: string;
  referenceNumber: string;
  date: string;
  supplierId: string;
  supplierName: string;
  branchId?: string;
  itemsCount: number;
  totalUnits: number;
  totalCost: number;
  notes: string;
  lines: {
    medicineName: string;
    quantity: number;
    purchasePrice: number;
    lineTotal: number;
  }[];
  createdAt: string;
}

export interface PharmacySystemViewProps {
  tenantSlug?: string;
  vendors?: Vendor[];
  displayCurrency?: CurrencyCode;
  currentUserName?: string;
}

interface MedicineFormState {
  id?: string;
  name: string;
  barcode: string;
  category: string;
  stock_category: StockCategory;
  purchase_price: string;
  selling_price: string;
  quantity: string;
  min_quantity: string;
  expiry_date: string;
  warehouse_id: string;
  is_published: boolean;
}

interface PartyFormState {
  id?: string;
  name: string;
  phone: string;
  address: string;
  balance: string;
  credit_limit?: string;
  credit_hold?: boolean;
}

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  text: string;
}

// ============================================================
// Constants & Helpers
// ============================================================

const DEFAULT_CATEGORIES = [
  "أصناف رئيسية",
  "منتجات استهلاكية",
  "مستلزمات عامة",
  "عناية ومستحضرات",
  "إكسسوارات",
  "منتجات أطفال",
  "أجهزة ومعدات",
  "أخرى",
];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "نقدي",
  CARD: "بطاقة / شبكة",
  TRANSFER: "حوالة بنكية",
  CREDIT: "آجل",
};

const CURRENCY_LABELS: Record<string, string> = {
  YER_SANAA: "ر.ي (صنعاء)",
  YER_ADEN: "ر.ي (عدن)",
  SAR: "ر.س",
  USD: "$",
  EUR: "€",
};

function formatMoneyValue(amount: number, currency: CurrencyCode = "YER_SANAA"): string {
  const safeVal = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const formatted = safeVal.toLocaleString("en-US", {
    minimumFractionDigits: currency === "USD" || currency === "EUR" || currency === "SAR" ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${CURRENCY_LABELS[currency] || currency}`;
}

function parseAmountRangeQuery(raw: string): { min: number; max: number } | null {
  const m = raw.trim().match(/^(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

function getDaysUntilExpiry(expiryDate?: string | null): number | null {
  if (!expiryDate) return null;
  const parsed = new Date(`${expiryDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function isTodayDate(isoString?: string | null): boolean {
  if (!isoString) return false;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function formatDateTime(isoString?: string | null): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `PH-${y}${m}${d}-${rand}`;
}

function generateSafeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function createEmptyPurchaseLine(defaultUnit = "كرتون"): PurchaseLineDraft {
  return {
    tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    mode: "EXISTING",
    medicineId: "",
    name: "",
    barcode: "",
    category: "مضادات حيوية",
    unit: defaultUnit,
    quantity: 1,
    purchasePrice: 0,
    sellingPrice: 0,
    minQuantity: 10,
    expiryDate: "",
  };
}

// ============================================================
// Component
// ============================================================

interface PharmacyAuthContextValue {
  currentUser: PharmacyUserAccount;
  users: PharmacyUserAccount[];
  logout: () => void;
  saveUsers: (nextUsers: PharmacyUserAccount[]) => void;
}

interface PharmacySystemInnerProps extends PharmacySystemViewProps {
  activeSlug: string;
  defaultTenantName: string;
  auth: PharmacyAuthContextValue;
}

const PharmacySystemInner: React.FC<PharmacySystemInnerProps> = ({
  activeSlug,
  defaultTenantName,
  vendors: propVendors = [],
  displayCurrency = "YER_SANAA",
  currentUserName,
  auth,
}) => {
  const navigate = useNavigate();
  const effectiveOperatorName = auth.currentUser.displayName || currentUserName || "مدير المنشأة";
  const {
    plan: contextPlan,
    planOverrides,
    tenantModuleOverrides,
    currentPoints,
    fueMaxPoints,
    isLowPoints,
    getPlanConfig,
    refreshPlanConfigurations,
  } = usePlan("PharmacySystemInner");
  const [tenantPlanKey, setTenantPlanKey] = useState<string | null>(null);
  const [rawSubscriptionPlanType, setRawSubscriptionPlanType] = useState<string | null>(null);
  const [pharmacyPlanAllowedModules, setPharmacyPlanAllowedModules] = useState<string[] | null>(null);
  const [nonPharmacyPlanType, setNonPharmacyPlanType] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchPharmacySubscriptionPlan = async () => {
      try {
        let { data, error } = await supabase
          .from("subscriptions")
          .select("plan_type, status, expires_at, trial_ends_at")
          .eq("tenant_slug", activeSlug)
          .order("start_date", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error && error.code === "42703") {
          const fallback = await supabase
            .from("subscriptions")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .limit(1)
            .maybeSingle();
          data = fallback.data;
          error = fallback.error;
        }

        if (!mounted) return;
        if (error) {
          console.error("[PharmacySystemView] subscription fetch error:", error.message);
          return;
        }
        if (!data?.plan_type) return;

        const rawPlan = String(data.plan_type).trim();
        setRawSubscriptionPlanType(rawPlan);

        const isPharmacyPlan = /^pharmacy_/i.test(rawPlan);
        if (!isPharmacyPlan) {
          setNonPharmacyPlanType(rawPlan);
          setPharmacyPlanAllowedModules(PHARMACY_CORE_DEFAULT_MODULE_KEYS);
          setTenantPlanKey("TRIAL");
          return;
        }

        setNonPharmacyPlanType(null);
        const expiryRaw = (data as any).expires_at || (data as any).trial_ends_at;
        const isExpired = expiryRaw ? new Date(expiryRaw) < new Date() : false;
        const upperStatus = String(data.status || "").trim().toUpperCase();
        const resolved =
          isExpired || (upperStatus && upperStatus !== "ACTIVE" && upperStatus !== "TRIAL")
            ? "TRIAL"
            : normalizePlanKey(rawPlan.replace(/^pharmacy_/i, ""));
        setTenantPlanKey(resolved);

        // قراءة allowed_modules الفعلية لباقة الصيدلية من plan_configurations
        const { data: planCfg, error: planCfgErr } = await supabase
          .from("plan_configurations")
          .select("allowed_modules")
          .eq("plan_type", rawPlan)
          .maybeSingle();

        if (!mounted) return;
        if (planCfgErr) {
          console.error("[PharmacySystemView] plan_configurations fetch error:", planCfgErr.message);
          setPharmacyPlanAllowedModules(PHARMACY_CORE_DEFAULT_MODULE_KEYS);
          return;
        }

        const rawMods = planCfg?.allowed_modules;
        const parsedMods = Array.isArray(rawMods)
          ? rawMods.map((m) => String(m || "").trim()).filter(Boolean)
          : [];
        setPharmacyPlanAllowedModules(
          parsedMods.length > 0 ? parsedMods : PHARMACY_CORE_DEFAULT_MODULE_KEYS
        );
      } catch (err) {
        console.warn("[PharmacySystemView] subscription plan fetch fallback:", err);
      }
    };

    void fetchPharmacySubscriptionPlan();
    const handlePlanChange = () => void fetchPharmacySubscriptionPlan();
    window.addEventListener("medo:plan_updated", handlePlanChange);
    window.addEventListener("tenant_switched", handlePlanChange);
    return () => {
      mounted = false;
      window.removeEventListener("medo:plan_updated", handlePlanChange);
      window.removeEventListener("tenant_switched", handlePlanChange);
    };
  }, [activeSlug]);

  const effectivePlanKey = normalizePlanKey(tenantPlanKey || contextPlan);
  const effectivePlanConfig =
    getEffectivePlanConfig(effectivePlanKey, planOverrides, tenantModuleOverrides) ||
    getPlanConfig(effectivePlanKey);
  const planDisplayName =
    rawSubscriptionPlanType ||
    effectivePlanConfig?.nameAr ||
    PLANS_CONFIG[effectivePlanKey]?.nameAr ||
    effectivePlanKey ||
    "pharmacy_SHOP";

  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState<boolean>(false);
  const [selectedPlanForUpgrade, setSelectedPlanForUpgrade] = useState<PlanType | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>("محفظة إلكترونية (محفظتي، جوالي، كاش)");
  const [transferReference, setTransferReference] = useState<string>("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [isSubmittingUpgrade, setIsSubmittingUpgrade] = useState<boolean>(false);
  const [upgradeFormError, setUpgradeFormError] = useState<string | null>(null);

  const PHARMACY_EXTRA_MODULE_LABELS: Record<string, string> = useMemo(
    () => ({
      POS: "نقطة البيع السريعة (POS)",
      PURCHASES: "المشتريات والتوريد",
      CUSTOMERS: "حسابات العملاء",
      SUPPLIERS: "حسابات الموردين",
      INVOICES: "الفواتير والمرتجعات",
      EXPENSES_REVENUES: "المصروفات والإيرادات",
      REPORTS: "التقارير المالية والتحليلية",
      SECURITY_AND_ROLES: "الأمان وإدارة الصلاحيات",
      CLOUD_SYNC: "المزامنة السحابية المزدوجة",
      TRUST_CENTER: "مركز الثقة والتدقيق",
      EXECUTIVE_MASTER_SUITE: "الجناح التنفيذي الشامل",
      SAAS_PLATFORM: "منصة الاشتراكات السحابية",
      HUAWEI_CLOUD: "الربط السحابي (Huawei Cloud)",
      ALIBABA_CLOUD: "الربط السحابي (Alibaba Cloud)",
      QQ_CLOUD: "الربط السحابي (QQ Cloud)",
      SUPER_ADMIN_SUBSCRIPTIONS: "إدارة الاشتراكات والباقات",
    }),
    []
  );

  const getModuleLabelAr = useCallback(
    (moduleId: string): string => {
      const fromCatalog = ERP_MODULES_CATALOG.find((item) => item.id === moduleId);
      if (fromCatalog?.labelAr) return fromCatalog.labelAr;
      return PHARMACY_EXTRA_MODULE_LABELS[moduleId] || moduleId;
    },
    [PHARMACY_EXTRA_MODULE_LABELS]
  );

  const PLAN_TIER_ORDER: Record<PlanType, number> = useMemo(
    () => ({
      TRIAL: 0,
      SHOP: 1,
      BASIC: 2,
      PRO: 3,
      ENTERPRISE: 4,
    }),
    []
  );

  const upgradePlansList = useMemo(() => {
    const order: PlanType[] = ["SHOP", "TRIAL", "BASIC", "PRO", "ENTERPRISE"];
    return order.map((tierKey) => getEffectivePlanConfig(tierKey, planOverrides));
  }, [planOverrides]);

  const effectiveAllowedModules = useMemo<string[]>(() => {
    if (Array.isArray(pharmacyPlanAllowedModules) && pharmacyPlanAllowedModules.length > 0) {
      return pharmacyPlanAllowedModules;
    }
    return PHARMACY_CORE_DEFAULT_MODULE_KEYS;
  }, [pharmacyPlanAllowedModules]);

  const [tenantModuleKeys, setTenantModuleKeys] = useState<string[] | null>(null);

  const isPharmacyTabAllowed = useCallback(
    (tabId: PharmacyTab): boolean => {
      if (tabId === "DASHBOARD" || tabId === "SETTINGS") {
        return true;
      }
      const mappedKeys = PHARMACY_TAB_TO_PLAN_MODULES[tabId] || [tabId];
      const normalizedMapped = mappedKeys.map((k) => k.toUpperCase());

      // إذا كانت وحدات باقة الصيدلية أو tenant_modules تحتوي على المفتاح (سواء lowercase أو UPPERCASE)
      const combinedKeys = new Set<string>();
      (effectiveAllowedModules || []).forEach((k) => combinedKeys.add(String(k).toUpperCase()));
      if (Array.isArray(tenantModuleKeys) && tenantModuleKeys.length > 0) {
        tenantModuleKeys.forEach((k) => combinedKeys.add(String(k).toUpperCase()));
      }

      if (combinedKeys.size === 0) {
        return PHARMACY_FALLBACK_TABS.includes(tabId);
      }
      return normalizedMapped.some((key) => combinedKeys.has(key));
    },
    [effectiveAllowedModules, tenantModuleKeys]
  );

  // 2. Core UI & Data State
  const [activeTab, setActiveTab] = useState<PharmacyTab>("DASHBOARD");
  const [navSectionFilter, setNavSectionFilter] = useState<"ALL" | "PHARMACY" | "GENERAL" | "SYSTEM_AI">("ALL");
  const [isMoreModulesOpen, setIsMoreModulesOpen] = useState<boolean>(false);
  const moreModulesDropdownRef = useRef<HTMLDivElement | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(displayCurrency);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [isExportingBadr, setIsExportingBadr] = useState<boolean>(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [medWarehouseMap, setMedWarehouseMap] = useState<Record<string, string>>(() =>
    getPharmacyMedicineWarehouseMap(activeSlug)
  );
  const [saleBranchMap, setSaleBranchMap] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem(`medo_pharmacy_sale_branches_${activeSlug}`);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });
  const [voucherBranchMap, setVoucherBranchMap] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem(`medo_pharmacy_voucher_branches_${activeSlug}`);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  });
  const [medicines, setMedicines] = useState<PharmacyMedicine[]>([]);
  const [sales, setSales] = useState<PharmacySale[]>([]);
  const [customers, setCustomers] = useState<PharmacyCustomer[]>([]);
  const [suppliers, setSuppliers] = useState<PharmacySupplier[]>([]);
  const [vouchers, setVouchers] = useState<PharmacyVoucher[]>([]);
  const [auditLogs, setAuditLogs] = useState<PharmacyAuditLog[]>([]);
  const [settings, setSettings] = useState<PharmacySettingsData>({
    tenant_slug: activeSlug,
    pharmacy_name: defaultTenantName,
    logo_url: "",
    tax_number: "",
    phone: "",
    address: "",
    currency: displayCurrency,
    is_active: true,
  });

  const [isTenantSuspended, setIsTenantSuspended] = useState<boolean>(false);
  const [hasMasterTenantFlag, setHasMasterTenantFlag] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // 3. POS State
  const [posSearch, setPosSearch] = useState<string>("");
  const [posCategory, setPosCategory] = useState<string>("ALL");
  const [posShowClearance, setPosShowClearance] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [posDiscount, setPosDiscount] = useState<string>("0");
  const [posPaymentMethod, setPosPaymentMethod] = useState<PaymentMethod>("CASH");
  const [posCustomerId, setPosCustomerId] = useState<string>("");
  const [posCustomerName, setPosCustomerName] = useState<string>("عميل نقدي");
  const [isSubmittingSale, setIsSubmittingSale] = useState<boolean>(false);
  const [lastCompletedSale, setLastCompletedSale] = useState<PharmacySale | null>(null);
  const [selectedSaleReceipt, setSelectedSaleReceipt] = useState<PharmacySale | null>(null);
  const [isPrintMode, setIsPrintMode] = useState<boolean>(false);
  const [printTarget, setPrintTarget] = useState<
    "RECEIPT" | "PURCHASE" | "CUSTOMER_HISTORY" | "STATEMENT" | "REPORT" | "VOUCHER"
  >("RECEIPT");
  const [selectedVoucherForPrint, setSelectedVoucherForPrint] = useState<PharmacyVoucher | null>(null);
  const [selectedPurchaseForPrint, setSelectedPurchaseForPrint] = useState<PurchaseLogEntry | null>(null);
  const posSearchRef = useRef<HTMLInputElement | null>(null);

  // 4. Inventory State
  const [invSearch, setInvSearch] = useState<string>("");
  const [isSearchingMeds, setIsSearchingMeds] = useState<boolean>(false);
  const [cloudMedSearchIds, setCloudMedSearchIds] = useState<Set<string> | null>(null);
  const invSearchMountedRef = useRef<boolean>(false);
  const [invCategory, setInvCategory] = useState<string>("ALL");
  const [invStatusFilter, setInvStatusFilter] = useState<InventoryFilter>("ALL");
  const [invStockCategoryFilter, setInvStockCategoryFilter] = useState<"ALL" | StockCategory>("ALL");
  const [invPage, setInvPage] = useState<number>(1);
  const INV_PAGE_SIZE = 50;
  const [isMedModalOpen, setIsMedModalOpen] = useState<boolean>(false);
  const [isSavingMed, setIsSavingMed] = useState<boolean>(false);
  const [confirmDeleteMedId, setConfirmDeleteMedId] = useState<string | null>(null);
  const [deletingMedId, setDeletingMedId] = useState<string | null>(null);
  const [medForm, setMedForm] = useState<MedicineFormState>({
    name: "",
    barcode: "",
    category: "أخرى",
    stock_category: "FRONT_STORE",
    purchase_price: "0",
    selling_price: "0",
    quantity: "0",
    min_quantity: "10",
    expiry_date: "",
    warehouse_id: "",
    is_published: false,
  });

  // 5. Purchases State
  const purchasesStorageKey = `medo_pharmacy_purchases_${activeSlug}`;
  const [purchaseLogs, setPurchaseLogs] = useState<PurchaseLogEntry[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(`medo_pharmacy_purchases_${activeSlug}`);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>("");
  const [purchaseRefNumber, setPurchaseRefNumber] = useState<string>(() => `PO-${Date.now().toString().slice(-6)}`);
  const [purchaseDate, setPurchaseDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [purchasePaymentMethod, setPurchasePaymentMethod] = useState<"CREDIT" | "CASH" | "TRANSFER">("CREDIT");
  const [purchaseNotes, setPurchaseNotes] = useState<string>("");
  const [purchaseLines, setPurchaseLines] = useState<PurchaseLineDraft[]>([createEmptyPurchaseLine()]);
  const [isSubmittingPurchase, setIsSubmittingPurchase] = useState<boolean>(false);
  const [purchaseSearch, setPurchaseSearch] = useState<string>("");

  // 6. Customers & Suppliers CRUD State
  const [customerSearch, setCustomerSearch] = useState<string>("");
  const [isSearchingCustomers, setIsSearchingCustomers] = useState<boolean>(false);
  const [cloudCustomerSearchIds, setCloudCustomerSearchIds] = useState<Set<string> | null>(null);
  const customerSearchMountedRef = useRef<boolean>(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState<boolean>(false);
  const [isSavingCustomer, setIsSavingCustomer] = useState<boolean>(false);
  const [confirmDeleteCustomerId, setConfirmDeleteCustomerId] = useState<string | null>(null);
  const [customerForm, setCustomerForm] = useState<PartyFormState>({
    name: "",
    phone: "",
    address: "",
    balance: "0",
    credit_limit: "0",
    credit_hold: false,
  });
  const [viewingCustomerHistory, setViewingCustomerHistory] = useState<PharmacyCustomer | null>(null);
  const [attestationCustomer, setAttestationCustomer] = useState<PharmacyCustomer | null>(null);
  const [correspondenceCustomer, setCorrespondenceCustomer] = useState<PharmacyCustomer | null>(null);
  const [isCameraInvoiceModalOpen, setIsCameraInvoiceModalOpen] = useState<boolean>(false);

  const [supplierSearch, setSupplierSearch] = useState<string>("");
  const [isSearchingSuppliers, setIsSearchingSuppliers] = useState<boolean>(false);
  const [cloudSupplierSearchIds, setCloudSupplierSearchIds] = useState<Set<string> | null>(null);
  const supplierSearchMountedRef = useRef<boolean>(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState<boolean>(false);
  const [isSavingSupplier, setIsSavingSupplier] = useState<boolean>(false);
  const [confirmDeleteSupplierId, setConfirmDeleteSupplierId] = useState<string | null>(null);
  const [supplierForm, setSupplierForm] = useState<PartyFormState>({
    name: "",
    phone: "",
    address: "",
    balance: "0",
  });

  // 7. Vouchers State
  const [voucherType, setVoucherType] = useState<VoucherType>("RECEIPT");
  const [voucherPartyId, setVoucherPartyId] = useState<string>("");
  const [voucherPartyName, setVoucherPartyName] = useState<string>("");
  const [voucherAmount, setVoucherAmount] = useState<string>("");
  const [voucherDate, setVoucherDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [voucherPaymentMethod, setVoucherPaymentMethod] = useState<"CASH" | "CARD" | "TRANSFER">("CASH");
  const [voucherNotes, setVoucherNotes] = useState<string>("");
  const [isSubmittingVoucher, setIsSubmittingVoucher] = useState<boolean>(false);
  const [voucherFilterType, setVoucherFilterType] = useState<"ALL" | VoucherType>("ALL");
  const [voucherSearch, setVoucherSearch] = useState<string>("");
  const [confirmDeleteVoucherId, setConfirmDeleteVoucherId] = useState<string | null>(null);

  // 8. Invoices & Returns State
  const [invoiceSearch, setInvoiceSearch] = useState<string>("");
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<"ALL" | "COMPLETED" | "RETURNED">("ALL");
  const [confirmReturnSaleId, setConfirmReturnSaleId] = useState<string | null>(null);
  const [returningSaleId, setReturningSaleId] = useState<string | null>(null);

  // 9. Settings Save State
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

  // 10. Work Order Extensions (Statements, Reports, Backup/Import, Users, Accounting Link)
  const [viewingPartyStatement, setViewingPartyStatement] = useState<PartyStatementSummary | null>(null);
  const [isDetailedStatement, setIsDetailedStatement] = useState<boolean>(false);
  const [isUnitsModalOpen, setIsUnitsModalOpen] = useState<boolean>(false);
  const [pharmacyUnits, setPharmacyUnits] = useState<PharmacyUnitDefinition[]>(() => loadPharmacyUnits(activeSlug));
  const [medUnitMap, setMedUnitMap] = useState<Record<string, string>>(() => loadMedicineUnitMap(activeSlug));
  const [selectedMedUnit, setSelectedMedUnit] = useState<string>("باكت");
  const [isQuickExpenseModalOpen, setIsQuickExpenseModalOpen] = useState<boolean>(false);
  const [quickExpenseDefaultKind, setQuickExpenseDefaultKind] = useState<"EXPENSE" | "REVENUE">("EXPENSE");
  const [importModalTarget, setImportModalTarget] = useState<ImportEntityTarget | null>(null);
  const [syncStatus, setSyncStatus] = useState<{
    online: boolean;
    pendingCount: number;
    syncing: boolean;
  }>({
    online: typeof navigator !== "undefined" ? navigator.onLine !== false : true,
    pendingCount: 0,
    syncing: false,
  });

  const [reportSubTab, setReportSubTab] = useState<
    "ANALYTICS" | "REVENUES_EXPENSES" | "PROFIT_LOSS" | "INCOME_STATEMENT" | "BALANCE_SHEET"
  >("ANALYTICS");
  const [autoSyncAccounting, setAutoSyncAccounting] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem(`medo_pharmacy_auto_accounting_${activeSlug}`);
    return saved !== "false";
  });
  const [linkedJournalEntries, setLinkedJournalEntries] = useState<LinkedJournalEntrySummary[]>([]);
  const [isLoadingLinkedJournals, setIsLoadingLinkedJournals] = useState<boolean>(false);
  const [importTarget, setImportTarget] = useState<"MEDICINES" | "CUSTOMERS" | "SUPPLIERS">("MEDICINES");
  const [staffDraft, setStaffDraft] = useState<{
    displayName: string;
    username: string;
    password: string;
    role: "ADMIN" | "PHARMACIST";
  }>({ displayName: "", username: "", password: "", role: "PHARMACIST" });
  const [passwordEditDraft, setPasswordEditDraft] = useState<{ userId: string; newPassword: string }>({
    userId: "",
    newPassword: "",
  });

  const receiptPrintRef = useRef<HTMLDivElement | null>(null);
  const statementPrintRef = useRef<HTMLDivElement | null>(null);
  const financialReportPrintRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem(purchasesStorageKey, JSON.stringify(purchaseLogs));
    } catch {
      // Ignore quota errors
    }
  }, [purchaseLogs, purchasesStorageKey]);

  const pushToast = useCallback((type: ToastMessage["type"], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const clearPharmacySessionStorageOnly = useCallback(
    (clearTenantSlug: boolean) => {
      try {
        localStorage.removeItem("pharmacy_authenticated");
        sessionStorage.removeItem("pharmacy_authenticated");
        sessionStorage.removeItem(`medo_pharmacy_session_${activeSlug}`);
        if (clearTenantSlug) {
          localStorage.removeItem("pharmacy_activeTenantSlug");
          sessionStorage.removeItem("pharmacy_activeTenantSlug");
          localStorage.removeItem("pharmacy_activeBranchId");
          sessionStorage.removeItem("pharmacy_activeBranchId");
        }
        window.dispatchEvent(new CustomEvent("medo:pharmacy_session_cleared"));
      } catch {
        // ignore storage errors
      }
    },
    [activeSlug]
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const rootEl = document.getElementById("root");
    htmlEl.style.setProperty("overflow-y", "auto", "important");
    htmlEl.style.setProperty("overflow-x", "hidden", "important");
    htmlEl.style.setProperty("height", "auto", "important");
    htmlEl.style.setProperty("touch-action", "pan-y", "important");
    htmlEl.style.setProperty("-webkit-overflow-scrolling", "touch", "important");
    bodyEl.style.setProperty("overflow-y", "visible", "important");
    bodyEl.style.setProperty("height", "auto", "important");
    bodyEl.style.setProperty("touch-action", "pan-y", "important");
    bodyEl.style.setProperty("-webkit-overflow-scrolling", "touch", "important");
    if (rootEl) {
      rootEl.style.setProperty("overflow", "visible", "important");
      rootEl.style.setProperty("height", "auto", "important");
      rootEl.style.setProperty("touch-action", "pan-y", "important");
    }
    return () => {
      htmlEl.style.removeProperty("overflow-y");
      htmlEl.style.removeProperty("overflow-x");
      htmlEl.style.removeProperty("height");
      htmlEl.style.removeProperty("touch-action");
      htmlEl.style.removeProperty("-webkit-overflow-scrolling");
      bodyEl.style.removeProperty("overflow-y");
      bodyEl.style.removeProperty("height");
      bodyEl.style.removeProperty("touch-action");
      bodyEl.style.removeProperty("-webkit-overflow-scrolling");
      if (rootEl) {
        rootEl.style.removeProperty("overflow");
        rootEl.style.removeProperty("height");
        rootEl.style.removeProperty("touch-action");
      }
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const anyModalOpen =
      isMedModalOpen ||
      isCustomerModalOpen ||
      isSupplierModalOpen ||
      Boolean(viewingCustomerHistory) ||
      Boolean(selectedSaleReceipt) ||
      Boolean(viewingPartyStatement) ||
      isUpgradeModalOpen;
    if (!anyModalOpen) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyTouchAction = document.body.style.touchAction;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";

    return () => {
      document.body.style.overflow = prevBodyOverflow === "hidden" ? "" : prevBodyOverflow;
      document.body.style.touchAction = prevBodyTouchAction === "none" ? "" : prevBodyTouchAction;
      document.documentElement.style.overflow =
        prevHtmlOverflow === "hidden" ? "" : prevHtmlOverflow;
    };
  }, [
    isMedModalOpen,
    isCustomerModalOpen,
    isSupplierModalOpen,
    viewingCustomerHistory,
    selectedSaleReceipt,
    viewingPartyStatement,
    isUpgradeModalOpen,
  ]);

  // تحميل وحدات المنشأة المفعلة من tenant_modules لربط تبويبات النظام والإدارة والذكاء
  useEffect(() => {
    if (!activeSlug) return;
    let isMounted = true;
    const loadTenantModules = async () => {
      try {
        const { data, error } = await supabase
          .from("tenant_modules")
          .select("*")
          .eq("tenant_slug", activeSlug);
        if (!isMounted) return;
        if (error) {
          pushToast("error", `تعذر جلب وحدات المنشأة (tenant_modules): ${error.message}`);
          return;
        }
        const enabledKeys = (Array.isArray(data) ? data : [])
          .filter((row: any) => row?.is_enabled === true || row?.enabled === true)
          .map((row: any) => String(row?.module_key || row?.module_id || "").trim())
          .filter(Boolean);
        setTenantModuleKeys(enabledKeys);
      } catch (err: any) {
        if (!isMounted) return;
        pushToast("error", `خطأ في قراءة وحدات المنشأة: ${err?.message || "غير متوقع"}`);
      }
    };
    void loadTenantModules();
    return () => {
      isMounted = false;
    };
  }, [activeSlug, pushToast]);

  // Audit logger helper (strictly scoped by activeSlug)
  const recordAuditLog = useCallback(
    async (action: string, details: string) => {
      try {
        const { data } = await supabase
          .from("pharmacy_audit_logs")
          .insert([
            {
              tenant_slug: activeSlug,
              action,
              details,
              user_name: effectiveOperatorName,
            },
          ])
          .select()
          .single();

        if (data) {
          setAuditLogs((prev) => [
            {
              id: String(data.id),
              tenant_slug: activeSlug,
              action: String(data.action),
              details: data.details ? String(data.details) : null,
              user_name: data.user_name ? String(data.user_name) : effectiveOperatorName,
              created_at: String(data.created_at || new Date().toISOString()),
            },
            ...prev.slice(0, 99),
          ]);
        }
      } catch {
        // Do not block primary operation on audit log error
      }
    },
    [activeSlug, effectiveOperatorName]
  );

  const handleOpenUpgradeModal = useCallback(() => {
    setSelectedPlanForUpgrade(null);
    setPaymentMethod("محفظة إلكترونية (محفظتي، جوالي، كاش)");
    setTransferReference("");
    setReceiptFile(null);
    setUpgradeFormError(null);
    setIsUpgradeModalOpen(true);
    void refreshPlanConfigurations();
  }, [refreshPlanConfigurations]);

  const handleSubmitUpgrade = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (!activeSlug || !selectedPlanForUpgrade || isSubmittingUpgrade) return;

      const cleanRef = transferReference.trim();
      if (!cleanRef) {
        const msg = "يرجى إدخال رقم المرجع / رقم الحوالة.";
        setUpgradeFormError(msg);
        pushToast("error", msg);
        return;
      }

      if (!paymentMethod.trim()) {
        const msg = "يرجى اختيار وسيلة الدفع.";
        setUpgradeFormError(msg);
        pushToast("error", msg);
        return;
      }

      if (!receiptFile) {
        const msg = "يرجى رفع صورة المستند (حوالة / شيك) لإثبات الدفع.";
        setUpgradeFormError(msg);
        pushToast("error", msg);
        return;
      }

      if (receiptFile.size > 5 * 1024 * 1024) {
        const msg = "حجم ملف المستند يتجاوز الحد المسموح (5 ميجابايت).";
        setUpgradeFormError(msg);
        pushToast("error", msg);
        return;
      }

      const targetCfg = getEffectivePlanConfig(selectedPlanForUpgrade, planOverrides);
      setIsSubmittingUpgrade(true);
      setUpgradeFormError(null);

      try {
        const { data: existingPending } = await supabase
          .from("payments")
          .select("id")
          .eq("tenant_slug", activeSlug)
          .eq("plan_type", selectedPlanForUpgrade)
          .eq("status", "PENDING")
          .limit(1);

        if (Array.isArray(existingPending) && existingPending.length > 0) {
          pushToast("info", `يوجد طلب ترقية قيد الانتظار بالفعل لباقة "${targetCfg.nameAr}".`);
          setIsUpgradeModalOpen(false);
          setSelectedPlanForUpgrade(null);
          return;
        }

        const fileExt = (receiptFile.name.split(".").pop() || "png").replace(/[^a-zA-Z0-9]/g, "") || "png";
        const storagePath = `${activeSlug}/upgrade_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("receipts")
          .upload(storagePath, receiptFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: receiptFile.type || "image/png",
          });

        if (uploadError) {
          throw new Error(`فشل رفع صورة المستند: ${uploadError.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from("receipts")
          .getPublicUrl(storagePath);
        const receiptUrl = publicUrlData?.publicUrl || "";

        if (!receiptUrl) {
          throw new Error("تعذر الحصول على الرابط العام لصورة المستند.");
        }

        const validUntilIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
        const invoiceNumber = `UPG-${Date.now().toString().slice(-6)}`;
        const baseNotes = "طلب ترقية من داخل نظام المنشأة";

        const fullPayload = {
          invoice_number: invoiceNumber,
          tenant_slug: activeSlug,
          amount: Number(targetCfg.priceMonthlyUSD || 0),
          currency: "USD",
          plan_type: selectedPlanForUpgrade,
          billing_cycle: "MONTHLY",
          status: "PENDING",
          valid_until: validUntilIso,
          payment_method: paymentMethod,
          transfer_reference: cleanRef,
          transfer_number: cleanRef,
          receipt_url: receiptUrl,
          notes: baseNotes,
        };

        let { error } = await supabase.from("payments").insert([fullPayload]);

        if (error && error.code === "42703") {
          const fallbackPayload = {
            invoice_number: invoiceNumber,
            tenant_slug: activeSlug,
            amount: Number(targetCfg.priceMonthlyUSD || 0),
            currency: "USD",
            plan_type: selectedPlanForUpgrade,
            billing_cycle: "MONTHLY",
            status: "PENDING",
            valid_until: validUntilIso,
            transfer_reference: cleanRef,
            receipt_url: receiptUrl,
            notes: `${baseNotes} | وسيلة الدفع: ${paymentMethod}`,
          };
          const retry = await supabase.from("payments").insert([fallbackPayload]);
          error = retry.error;
        }

        if (error) {
          throw error;
        }

        await recordAuditLog(
          "request_plan_upgrade",
          `طلب ترقية باقة المنشأة من (${effectivePlanKey}) إلى (${selectedPlanForUpgrade}) - وسيلة الدفع: ${paymentMethod} - المرجع: ${cleanRef}`
        );

        pushToast("success", "تم إرسال طلب الترقية بنجاح، يرجى انتظار موافقة الإدارة.");
        setSelectedPlanForUpgrade(null);
        setTransferReference("");
        setReceiptFile(null);
        setUpgradeFormError(null);
        setIsUpgradeModalOpen(false);
      } catch (err: any) {
        console.error("[PharmacySystemView] upgrade checkout failed:", err);
        const errMsg = `تعذر إرسال طلب الترقية: ${err?.message || "يرجى المحاولة لاحقاً"}`;
        setUpgradeFormError(errMsg);
        pushToast("error", errMsg);
      } finally {
        setIsSubmittingUpgrade(false);
      }
    },
    [
      activeSlug,
      effectivePlanKey,
      isSubmittingUpgrade,
      paymentMethod,
      planOverrides,
      pushToast,
      receiptFile,
      recordAuditLog,
      selectedPlanForUpgrade,
      transferReference,
    ]
  );

  // ============================================================
  // Data Fetching & Smart Cloud Search (Strictly Isolated by activeSlug)
  // ============================================================

  const sanitizeSearchQuery = useCallback((raw: string): string => {
    return raw.replace(/[,()*%]/g, " ").trim();
  }, []);

  const fetchAllTenantRows = useCallback(
    async (
      table: "pharmacy_medicines" | "pharmacy_customers" | "pharmacy_suppliers",
      orderColumn: string,
      ascending: boolean,
      orFilter?: string
    ): Promise<{ data: any[]; error: any }> => {
      const pageSize = 1000;
      const maxRows = 10000;
      const allRows: any[] = [];
      let from = 0;

      while (allRows.length < maxRows) {
        let query = supabase
          .from(table)
          .select("*")
          .eq("tenant_slug", activeSlug);

        if (orFilter) {
          query = query.or(orFilter);
        }

        const to = Math.min(from + pageSize - 1, maxRows - 1);
        const { data, error } = await query
          .order(orderColumn, { ascending })
          .order("id", { ascending: true })
          .range(from, to);

        if (error) {
          return { data: allRows, error };
        }

        const batch = Array.isArray(data) ? data : [];
        allRows.push(...batch);

        if (batch.length < pageSize || allRows.length >= maxRows) {
          break;
        }
        from += pageSize;
      }

      return { data: allRows.slice(0, maxRows), error: null };
    },
    [activeSlug]
  );

  const normalizeMedStockCategory = useCallback((raw?: any): StockCategory => {
    const u = String(raw || "").trim().toUpperCase();
    if (u === "CLEARANCE" || u === "CONSIGNMENT" || u === "FRONT_STORE") return u as StockCategory;
    return "FRONT_STORE";
  }, []);

  const getLocalMedStockCategoryMap = useCallback((): Record<string, StockCategory> => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem(`medo_pharmacy_med_stock_cat_${activeSlug}`);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }, [activeSlug]);

  const saveLocalMedStockCategory = useCallback((medId: string, cat: StockCategory) => {
    if (typeof window === "undefined" || !medId) return;
    try {
      const cur = getLocalMedStockCategoryMap();
      cur[medId] = cat;
      localStorage.setItem(`medo_pharmacy_med_stock_cat_${activeSlug}`, JSON.stringify(cur));
    } catch {
      // ignore storage error
    }
  }, [activeSlug, getLocalMedStockCategoryMap]);

  const mapMedicineRows = useCallback(
    (rows: any[]): { meds: PharmacyMedicine[]; mergedWhMap: Record<string, string> } => {
      const localWhMap = getPharmacyMedicineWarehouseMap(activeSlug);
      const mergedWhMap: Record<string, string> = { ...localWhMap };
      const localStockCatMap = getLocalMedStockCategoryMap();

      const meds: PharmacyMedicine[] = (Array.isArray(rows) ? rows : []).map((m: any) => {
        const medId = String(m.id);
        const resolvedWhId = m.warehouse_id ? String(m.warehouse_id) : localWhMap[medId] || null;
        if (resolvedWhId) {
          mergedWhMap[medId] = resolvedWhId;
        }
        return {
          id: medId,
          tenant_slug: String(m.tenant_slug || activeSlug),
          name: String(m.name || "صنف بدون اسم"),
          barcode: m.barcode ? String(m.barcode) : null,
          category: m.category ? String(m.category) : "أخرى",
          stock_category: normalizeMedStockCategory(m.stock_category ?? localStockCatMap[medId]),
          purchase_price: Number(m.purchase_price) || 0,
          selling_price: Number(m.selling_price) || 0,
          quantity: Number(m.quantity) || 0,
          min_quantity: Number(m.min_quantity ?? 10) || 10,
          expiry_date: m.expiry_date ? String(m.expiry_date) : null,
          warehouse_id: resolvedWhId,
          is_published: Boolean(m.is_published),
          created_at: m.created_at ? String(m.created_at) : undefined,
        };
      });

      return { meds, mergedWhMap };
    },
    [activeSlug, getLocalMedStockCategoryMap, normalizeMedStockCategory]
  );

  const getLocalCustomerCreditMap = useCallback((): Record<string, { credit_limit?: number; credit_hold?: boolean }> => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem(`medo_pharmacy_cust_credit_${activeSlug}`);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }, [activeSlug]);

  const saveLocalCustomerCredit = useCallback((custId: string, creditLimit: number, creditHold: boolean) => {
    if (typeof window === "undefined" || !custId) return;
    try {
      const current = getLocalCustomerCreditMap();
      current[custId] = { credit_limit: creditLimit, credit_hold: creditHold };
      localStorage.setItem(`medo_pharmacy_cust_credit_${activeSlug}`, JSON.stringify(current));
    } catch {
      // ignore storage errors
    }
  }, [activeSlug, getLocalCustomerCreditMap]);

  const mapCustomerRows = useCallback(
    (rows: any[]): PharmacyCustomer[] => {
      const localCreditMap = getLocalCustomerCreditMap();
      return (Array.isArray(rows) ? rows : []).map((c: any) => {
        const custId = String(c.id);
        const localEntry = localCreditMap[custId];
        return {
          id: custId,
          tenant_slug: String(c.tenant_slug || activeSlug),
          name: String(c.name || "عميل"),
          phone: c.phone ? String(c.phone) : null,
          address: c.address ? String(c.address) : null,
          balance: Number(c.balance) || 0,
          credit_limit: Number(c.credit_limit ?? localEntry?.credit_limit ?? 0) || 0,
          credit_hold: Boolean(c.credit_hold ?? localEntry?.credit_hold ?? false),
          created_at: c.created_at ? String(c.created_at) : undefined,
        };
      });
    },
    [activeSlug, getLocalCustomerCreditMap]
  );

  const mapSupplierRows = useCallback(
    (rows: any[]): PharmacySupplier[] =>
      (Array.isArray(rows) ? rows : []).map((sp: any) => ({
        id: String(sp.id),
        tenant_slug: String(sp.tenant_slug || activeSlug),
        name: String(sp.name || "مورد"),
        phone: sp.phone ? String(sp.phone) : null,
        address: sp.address ? String(sp.address) : null,
        balance: Number(sp.balance) || 0,
        created_at: sp.created_at ? String(sp.created_at) : undefined,
      })),
    [activeSlug]
  );

  const mergeRecordsById = useCallback(<T extends { id: string }>(prev: T[], incoming: T[]): T[] => {
    const incomingMap = new Map<string, T>();
    incoming.forEach((item) => incomingMap.set(item.id, item));
    const merged = prev.map((item) => incomingMap.get(item.id) || item);
    const existingIds = new Set(prev.map((item) => item.id));
    incoming.forEach((item) => {
      if (!existingIds.has(item.id)) {
        merged.push(item);
      }
    });
    return merged;
  }, []);

  const handleSearchMedicines = useCallback(
    async (query: string) => {
      const cleanQuery = sanitizeSearchQuery(query);
      if (!cleanQuery) {
        setCloudMedSearchIds(null);
        if (!pharmacyOfflineSync.isOnline()) return;
        setIsSearchingMeds(true);
        try {
          const res = await fetchAllTenantRows("pharmacy_medicines", "created_at", false);
          if (!res.error) {
            const { meds, mergedWhMap } = mapMedicineRows(res.data);
            setMedWarehouseMap((prev) => ({ ...prev, ...mergedWhMap }));
            setMedicines(meds);
          }
        } catch (err) {
          console.error("[PharmacySystemView] reload medicines failed:", err);
        } finally {
          setIsSearchingMeds(false);
        }
        return;
      }

      if (!pharmacyOfflineSync.isOnline()) {
        setCloudMedSearchIds(null);
        return;
      }

      setIsSearchingMeds(true);
      try {
        const orFilter = `name.ilike.%${cleanQuery}%,barcode.ilike.%${cleanQuery}%,category.ilike.%${cleanQuery}%`;
        const res = await fetchAllTenantRows("pharmacy_medicines", "created_at", false, orFilter);
        if (res.error) {
          console.error("[PharmacySystemView] smart search medicines error:", res.error);
          return;
        }
        const { meds, mergedWhMap } = mapMedicineRows(res.data);
        setMedWarehouseMap((prev) => ({ ...prev, ...mergedWhMap }));
        setMedicines((prev) => mergeRecordsById(prev, meds));
        setCloudMedSearchIds(new Set(meds.map((m) => m.id)));
      } catch (err) {
        console.error("[PharmacySystemView] smart search medicines exception:", err);
      } finally {
        setIsSearchingMeds(false);
      }
    },
    [fetchAllTenantRows, mapMedicineRows, mergeRecordsById, sanitizeSearchQuery]
  );

  const handleSearchCustomers = useCallback(
    async (query: string) => {
      const cleanQuery = sanitizeSearchQuery(query);
      if (!cleanQuery) {
        setCloudCustomerSearchIds(null);
        if (!pharmacyOfflineSync.isOnline()) return;
        setIsSearchingCustomers(true);
        try {
          const res = await fetchAllTenantRows("pharmacy_customers", "name", true);
          if (!res.error) {
            setCustomers(mapCustomerRows(res.data));
          }
        } catch (err) {
          console.error("[PharmacySystemView] reload customers failed:", err);
        } finally {
          setIsSearchingCustomers(false);
        }
        return;
      }

      if (!pharmacyOfflineSync.isOnline()) {
        setCloudCustomerSearchIds(null);
        return;
      }

      setIsSearchingCustomers(true);
      try {
        const orFilter = `name.ilike.%${cleanQuery}%,phone.ilike.%${cleanQuery}%`;
        const res = await fetchAllTenantRows("pharmacy_customers", "name", true, orFilter);
        if (res.error) {
          console.error("[PharmacySystemView] smart search customers error:", res.error);
          return;
        }
        const matched = mapCustomerRows(res.data);
        setCustomers((prev) => mergeRecordsById(prev, matched));
        setCloudCustomerSearchIds(new Set(matched.map((c) => c.id)));
      } catch (err) {
        console.error("[PharmacySystemView] smart search customers exception:", err);
      } finally {
        setIsSearchingCustomers(false);
      }
    },
    [fetchAllTenantRows, mapCustomerRows, mergeRecordsById, sanitizeSearchQuery]
  );

  const handleSearchSuppliers = useCallback(
    async (query: string) => {
      const cleanQuery = sanitizeSearchQuery(query);
      if (!cleanQuery) {
        setCloudSupplierSearchIds(null);
        if (!pharmacyOfflineSync.isOnline()) return;
        setIsSearchingSuppliers(true);
        try {
          const res = await fetchAllTenantRows("pharmacy_suppliers", "name", true);
          if (!res.error) {
            setSuppliers(mapSupplierRows(res.data));
          }
        } catch (err) {
          console.error("[PharmacySystemView] reload suppliers failed:", err);
        } finally {
          setIsSearchingSuppliers(false);
        }
        return;
      }

      if (!pharmacyOfflineSync.isOnline()) {
        setCloudSupplierSearchIds(null);
        return;
      }

      setIsSearchingSuppliers(true);
      try {
        const orFilter = `name.ilike.%${cleanQuery}%,phone.ilike.%${cleanQuery}%`;
        const res = await fetchAllTenantRows("pharmacy_suppliers", "name", true, orFilter);
        if (res.error) {
          console.error("[PharmacySystemView] smart search suppliers error:", res.error);
          return;
        }
        const matched = mapSupplierRows(res.data);
        setSuppliers((prev) => mergeRecordsById(prev, matched));
        setCloudSupplierSearchIds(new Set(matched.map((s) => s.id)));
      } catch (err) {
        console.error("[PharmacySystemView] smart search suppliers exception:", err);
      } finally {
        setIsSearchingSuppliers(false);
      }
    },
    [fetchAllTenantRows, mapSupplierRows, mergeRecordsById, sanitizeSearchQuery]
  );

  useEffect(() => {
    if (!invSearchMountedRef.current) {
      invSearchMountedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void handleSearchMedicines(invSearch);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [invSearch, handleSearchMedicines]);

  useEffect(() => {
    if (!customerSearchMountedRef.current) {
      customerSearchMountedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void handleSearchCustomers(customerSearch);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [customerSearch, handleSearchCustomers]);

  useEffect(() => {
    if (!supplierSearchMountedRef.current) {
      supplierSearchMountedRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      void handleSearchSuppliers(supplierSearch);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [supplierSearch, handleSearchSuppliers]);

  const loadPharmacyData = useCallback(
    async (silent = false) => {
      if (silent) setIsRefreshing(true);
      else setIsLoading(true);
      setLoadError(null);

      try {
        const [
          medsRes,
          salesRes,
          customersRes,
          suppliersRes,
          vouchersRes,
          settingsRes,
          tenantStatusRes,
          auditRes,
          cloudBranches,
          cloudWarehouses,
        ] = await Promise.all([
          fetchAllTenantRows("pharmacy_medicines", "created_at", false),
          supabase
            .from("pharmacy_sales")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .order("created_at", { ascending: false })
            .limit(200),
          fetchAllTenantRows("pharmacy_customers", "name", true),
          fetchAllTenantRows("pharmacy_suppliers", "name", true),
          supabase
            .from("pharmacy_vouchers")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .order("created_at", { ascending: false })
            .limit(150),
          supabase
            .from("pharmacy_settings")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .maybeSingle(),
          supabase
            .from("tenants")
            .select("is_active")
            .eq("tenant_slug", activeSlug)
            .maybeSingle(),
          supabase
            .from("pharmacy_audit_logs")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .order("created_at", { ascending: false })
            .limit(100),
          fetchBranchesFromCloud(activeSlug),
          fetchWarehouses(activeSlug),
        ]);

        setBranches(cloudBranches);
        setWarehouses(cloudWarehouses);

        if (medsRes.error) {
          console.error("[PharmacySystemView] pharmacy_medicines fetch error:", medsRes.error);
          throw new Error(`تعذر جلب الأصناف: ${medsRes.error.message}`);
        }
        if (salesRes.error) {
          console.error("[PharmacySystemView] pharmacy_sales fetch error:", salesRes.error);
        }
        if (customersRes.error) console.error("[PharmacySystemView] pharmacy_customers fetch error:", customersRes.error);
        if (suppliersRes.error) console.error("[PharmacySystemView] pharmacy_suppliers fetch error:", suppliersRes.error);
        if (vouchersRes.error) console.error("[PharmacySystemView] pharmacy_vouchers fetch error:", vouchersRes.error);
        if (settingsRes.error) console.error("[PharmacySystemView] pharmacy_settings fetch error:", settingsRes.error);
        if (auditRes.error) console.error("[PharmacySystemView] pharmacy_audit_logs fetch error:", auditRes.error);

        const { meds: loadedMeds, mergedWhMap } = mapMedicineRows(medsRes.data);

        setMedWarehouseMap(mergedWhMap);
        // Apply fresh Supabase inventory immediately so stale IndexedDB cannot override cloud quantities
        setMedicines(loadedMeds);

        const medMap = new Map<string, PharmacyMedicine>();
        loadedMeds.forEach((m) => medMap.set(m.id, m));

        const rawSales = !salesRes.error && Array.isArray(salesRes.data) ? salesRes.data : [];
        const saleIds = rawSales.map((s: any) => String(s.id)).filter(Boolean);

        const itemsBySale = new Map<string, PharmacySaleItem[]>();
        if (saleIds.length > 0) {
          const itemsRes = await supabase
            .from("pharmacy_sale_items")
            .select("*")
            .in("sale_id", saleIds);

          if (itemsRes.error) {
            console.error("[PharmacySystemView] pharmacy_sale_items fetch error:", itemsRes.error);
          } else if (Array.isArray(itemsRes.data)) {
            itemsRes.data.forEach((it: any) => {
              const saleId = String(it.sale_id);
              const med = medMap.get(String(it.medicine_id));
              const mappedItem: PharmacySaleItem = {
                id: String(it.id),
                sale_id: saleId,
                medicine_id: String(it.medicine_id),
                quantity: Number(it.quantity) || 0,
                unit_price: Number(it.unit_price) || 0,
                total_price: Number(it.total_price) || 0,
                medicine_name: med?.name || "صنف",
              };
              const list = itemsBySale.get(saleId) || [];
              list.push(mappedItem);
              itemsBySale.set(saleId, list);
            });
          }
        }

        const loadedSales: PharmacySale[] = rawSales.map((s: any) => ({
          id: String(s.id),
          tenant_slug: String(s.tenant_slug || activeSlug),
          invoice_number: String(s.invoice_number || "—"),
          total_amount: Number(s.total_amount) || 0,
          discount: Number(s.discount) || 0,
          payment_method: String(s.payment_method || "CASH"),
          customer_name: s.customer_name ? String(s.customer_name) : "عميل نقدي",
          customer_id: s.customer_id ? String(s.customer_id) : null,
          branch_id: s.branch_id ? String(s.branch_id) : null,
          status: s.status ? String(s.status) : "COMPLETED",
          created_at: String(s.created_at || new Date().toISOString()),
          items: itemsBySale.get(String(s.id)) || [],
        }));

        if (!salesRes.error) {
          setSales(loadedSales);
        }

        let nextCustomers: PharmacyCustomer[] = [];
        if (!customersRes.error && Array.isArray(customersRes.data)) {
          nextCustomers = mapCustomerRows(customersRes.data);
          setCustomers(nextCustomers);
        }

        const dbSuppliers: PharmacySupplier[] =
          !suppliersRes.error && Array.isArray(suppliersRes.data)
            ? mapSupplierRows(suppliersRes.data)
            : [];
        setSuppliers(dbSuppliers);

        let nextVouchers: PharmacyVoucher[] = [];
        if (!vouchersRes.error && Array.isArray(vouchersRes.data)) {
          nextVouchers = vouchersRes.data.map((v: any) => ({
            id: String(v.id),
            tenant_slug: String(v.tenant_slug || activeSlug),
            voucher_type: (v.voucher_type === "PAYMENT" ? "PAYMENT" : "RECEIPT") as VoucherType,
            voucher_date: String(v.voucher_date || new Date().toISOString().slice(0, 10)),
            amount: Number(v.amount) || 0,
            party_name: String(v.party_name || "غير محدد"),
            party_id: v.party_id ? String(v.party_id) : null,
            branch_id: v.branch_id ? String(v.branch_id) : null,
            notes: v.notes ? String(v.notes) : null,
            created_at: v.created_at ? String(v.created_at) : undefined,
          }));
          setVouchers(nextVouchers);
        }

        let nextSettings: PharmacySettingsData | null = null;
        if (!settingsRes.error && settingsRes.data) {
          const st: any = settingsRes.data;
          const loadedCurrency = (st.currency || displayCurrency) as CurrencyCode;
          nextSettings = {
            id: String(st.id),
            tenant_slug: activeSlug,
            pharmacy_name: st.pharmacy_name ? String(st.pharmacy_name) : defaultTenantName,
            logo_url: st.logo_url ? String(st.logo_url) : "",
            tax_number: st.tax_number ? String(st.tax_number) : "",
            phone: st.phone ? String(st.phone) : "",
            address: st.address ? String(st.address) : "",
            currency: loadedCurrency,
            is_active: st.is_active !== false,
            updated_at: st.updated_at ? String(st.updated_at) : undefined,
          };
          setSettings(nextSettings);
          setSelectedCurrency(loadedCurrency);
        }

        const masterFlag =
          !tenantStatusRes.error &&
          tenantStatusRes.data &&
          typeof (tenantStatusRes.data as any).is_active === "boolean"
            ? (tenantStatusRes.data as any).is_active
            : null;
        setHasMasterTenantFlag(masterFlag !== null);
        setIsTenantSuspended(
          masterFlag === false ||
            (masterFlag === null && nextSettings?.is_active === false)
        );

        let nextAuditLogs: PharmacyAuditLog[] = [];
        if (!auditRes.error && Array.isArray(auditRes.data)) {
          nextAuditLogs = auditRes.data.map((a: any) => ({
            id: String(a.id),
            tenant_slug: String(a.tenant_slug || activeSlug),
            action: String(a.action || "عملية"),
            details: a.details ? String(a.details) : null,
            user_name: a.user_name ? String(a.user_name) : "النظام",
            created_at: String(a.created_at || new Date().toISOString()),
          }));
          setAuditLogs(nextAuditLogs);
        }

        await pharmacyOfflineSync.cacheSnapshot({
          tenant_slug: activeSlug,
          updatedAt: new Date().toISOString(),
          medicines: loadedMeds,
          sales: loadedSales,
          customers: nextCustomers,
          suppliers: dbSuppliers,
          vouchers: nextVouchers,
          settings: nextSettings,
          auditLogs: nextAuditLogs,
        });
      } catch (err: any) {
        const cached = await pharmacyOfflineSync.loadSnapshot(activeSlug);
        if (cached) {
          if (Array.isArray(cached.medicines)) setMedicines(cached.medicines);
          if (Array.isArray(cached.sales)) setSales(cached.sales);
          if (Array.isArray(cached.customers)) setCustomers(cached.customers);
          if (Array.isArray(cached.suppliers)) setSuppliers(cached.suppliers);
          if (Array.isArray(cached.vouchers)) setVouchers(cached.vouchers);
          if (cached.settings) setSettings(cached.settings);
          if (Array.isArray(cached.auditLogs)) setAuditLogs(cached.auditLogs);
          pushToast("info", "وضع العمل دون اتصال: تم تحميل البيانات المخزنة محلياً عبر IndexedDB.");
        } else {
          setLoadError(err?.message || "حدث خطأ غير متوقع أثناء تحميل بيانات المنشأة.");
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [
      activeSlug,
      defaultTenantName,
      displayCurrency,
      fetchAllTenantRows,
      mapCustomerRows,
      mapMedicineRows,
      mapSupplierRows,
      pushToast,
    ]
  );

  useEffect(() => {
    loadPharmacyData(false);
  }, [loadPharmacyData]);

  useEffect(() => {
    if (activeTab === "WAREHOUSES" || activeTab === "BRANCH_MANAGEMENT") return;
    let mounted = true;
    Promise.all([fetchBranchesFromCloud(activeSlug), fetchWarehouses(activeSlug)])
      .then(([brs, whs]) => {
        if (!mounted) return;
        if (brs.length > 0) setBranches(brs);
        if (whs.length > 0) setWarehouses(whs);
      })
      .catch(() => {
        // ignore background refresh error
      });
    return () => {
      mounted = false;
    };
  }, [activeTab, activeSlug]);

  useEffect(() => {
    const unsubscribe = pharmacyOfflineSync.subscribe((st) => {
      setSyncStatus({ online: st.online, pendingCount: st.pendingCount, syncing: st.syncing });
    });
    void pharmacyOfflineSync.refreshPendingCount(activeSlug);
    return unsubscribe;
  }, [activeSlug]);

  useEffect(() => {
    if (syncStatus.online && syncStatus.pendingCount > 0 && !syncStatus.syncing) {
      pharmacyOfflineSync.flushAllPending(activeSlug).then((res) => {
        if (res.processed > 0) {
          pushToast("success", `تمت مزامنة ${res.processed} عملية محلية مع Supabase بنجاح.`);
          void loadPharmacyData(true);
        }
      });
    }
  }, [syncStatus.online, syncStatus.pendingCount, syncStatus.syncing, activeSlug, loadPharmacyData, pushToast]);

  // Include optional fallback prop vendors if no suppliers loaded yet
  const availableSuppliers = useMemo<PharmacySupplier[]>(() => {
    if (suppliers.length > 0) return suppliers;
    return (Array.isArray(propVendors) ? propVendors : []).map((v) => ({
      id: v.id,
      tenant_slug: activeSlug,
      name: v.nameAr || v.name || v.nameEn || "مورد",
      phone: v.phone || null,
      address: v.address || v.city || null,
      balance: Number(v.currentBalance) || 0,
    }));
  }, [suppliers, propVendors, activeSlug]);

  // ============================================================
  // Derived KPIs, Branch Filtering & General Adapters
  // ============================================================

  const warehouseMap = useMemo(() => {
    const map = new Map<string, WarehouseRecord>();
    warehouses.forEach((w) => map.set(w.id, w));
    return map;
  }, [warehouses]);

  const branchNameMap = useMemo(() => {
    const map = new Map<string, string>();
    branches.forEach((b) => map.set(b.id, b.nameAr));
    return map;
  }, [branches]);

  const getMedicineWarehouseInfo = useCallback(
    (med: PharmacyMedicine) => {
      const whId = med.warehouse_id || medWarehouseMap[med.id] || "";
      const wh = whId ? warehouseMap.get(whId) : undefined;
      const brId = wh?.branch_id || "";
      const brName = brId ? branchNameMap.get(brId) || brId : "";
      return {
        warehouseId: whId,
        warehouseName: wh?.warehouse_name || "",
        branchId: brId,
        branchName: brName,
      };
    },
    [medWarehouseMap, warehouseMap, branchNameMap]
  );

  const effectiveActiveBranchId = useMemo(() => {
    if (selectedBranchId !== "ALL") return selectedBranchId;
    return branches[0]?.id || "BR-SANAA-MAIN";
  }, [selectedBranchId, branches]);

  const effectiveActiveWarehouse = useMemo(() => {
    return (
      warehouses.find((w) => w.is_active && w.branch_id === effectiveActiveBranchId) ||
      warehouses.find((w) => w.is_active) ||
      warehouses[0]
    );
  }, [warehouses, effectiveActiveBranchId]);

  const branchScopedMedicines = useMemo(() => {
    if (selectedBranchId === "ALL") return medicines;
    const defaultBranchId = branches[0]?.id;
    return medicines.filter((m) => {
      const { warehouseId, branchId } = getMedicineWarehouseInfo(m);
      if (branchId) return branchId === selectedBranchId;
      if (!warehouseId && defaultBranchId) return selectedBranchId === defaultBranchId;
      return false;
    });
  }, [medicines, selectedBranchId, branches, getMedicineWarehouseInfo]);

  const branchScopedSales = useMemo(() => {
    if (selectedBranchId === "ALL") return sales;
    const defaultBranchId = branches[0]?.id;
    return sales.filter((s) => {
      const tagged = s.branch_id || saleBranchMap[s.id];
      if (tagged) return tagged === selectedBranchId;
      return defaultBranchId ? selectedBranchId === defaultBranchId : true;
    });
  }, [sales, selectedBranchId, branches, saleBranchMap]);

  const branchScopedVouchers = useMemo(() => {
    if (selectedBranchId === "ALL") return vouchers;
    const defaultBranchId = branches[0]?.id;
    return vouchers.filter((v) => {
      const tagged = v.branch_id || voucherBranchMap[v.id];
      if (tagged) return tagged === selectedBranchId;
      return defaultBranchId ? selectedBranchId === defaultBranchId : true;
    });
  }, [vouchers, selectedBranchId, branches, voucherBranchMap]);

  const branchScopedPurchaseLogs = useMemo(() => {
    if (selectedBranchId === "ALL") return purchaseLogs;
    const defaultBranchId = branches[0]?.id;
    return purchaseLogs.filter((log) => {
      if (log.branchId) return log.branchId === selectedBranchId;
      return defaultBranchId ? selectedBranchId === defaultBranchId : true;
    });
  }, [purchaseLogs, selectedBranchId, branches]);

  const adaptedInventoryItems = useMemo<InventoryItem[]>(
    () =>
      medicines.map((m) => {
        const info = getMedicineWarehouseInfo(m);
        return {
          id: m.id,
          code: m.barcode || m.id.slice(0, 8),
          nameAr: m.name,
          category: (m.category as any) || "أخرى",
          unit: medUnitMap[m.id] || "علبة",
          costPrice: Number(m.purchase_price) || 0,
          sellingPrice: Number(m.selling_price) || 0,
          quantityOnHand: Number(m.quantity) || 0,
          minStockThreshold: Number(m.min_quantity) || 10,
          reorderPoint: Number(m.min_quantity) || 10,
          currency: selectedCurrency,
          warehouseLocation: info.warehouseName || "المستودع الرئيسي",
          branchId: info.branchId || branches[0]?.id || "BR-SANAA-MAIN",
          status: "ACTIVE",
          lastUpdated: m.created_at || new Date().toISOString().slice(0, 10),
        };
      }),
    [medicines, getMedicineWarehouseInfo, medUnitMap, branches, selectedCurrency]
  );

  const adaptedVendors = useMemo<Vendor[]>(
    () =>
      availableSuppliers.map((sp) => ({
        id: sp.id,
        code: sp.id.slice(0, 8),
        name: sp.name,
        nameAr: sp.name,
        nameEn: "",
        phone: sp.phone || "",
        address: sp.address || "",
        city: "",
        glAccountId: "210101",
        currentBalance: Number(sp.balance) || 0,
        totalPurchases: 0,
        currency: selectedCurrency,
        status: "ACTIVE",
        createdAt: sp.created_at || new Date().toISOString().slice(0, 10),
      })),
    [availableSuppliers, selectedCurrency]
  );

  const dashboardMetrics = useMemo(() => {
    const completedSales = branchScopedSales.filter((s) => s.status !== "RETURNED");
    const todaySalesList = completedSales.filter((s) => isTodayDate(s.created_at));
    const todaySalesTotal = todaySalesList.reduce((sum, s) => sum + (Number(s.total_amount) || 0), 0);

    const inventoryCostValue = branchScopedMedicines.reduce(
      (sum, m) => sum + (Number(m.quantity) || 0) * (Number(m.purchase_price) || 0),
      0
    );
    const inventorySellValue = branchScopedMedicines.reduce(
      (sum, m) => sum + (Number(m.quantity) || 0) * (Number(m.selling_price) || 0),
      0
    );
    const totalUnits = branchScopedMedicines.reduce((sum, m) => sum + (Number(m.quantity) || 0), 0);

    const lowStockMeds = branchScopedMedicines.filter((m) => m.quantity <= m.min_quantity);
    const outOfStockCount = branchScopedMedicines.filter((m) => m.quantity <= 0).length;

    const expiringMeds = branchScopedMedicines.filter((m) => {
      const days = getDaysUntilExpiry(m.expiry_date);
      return days !== null && days <= 90;
    });
    const expiredCount = branchScopedMedicines.filter((m) => {
      const days = getDaysUntilExpiry(m.expiry_date);
      return days !== null && days < 0;
    }).length;

    const totalCustomerReceivables = customers.reduce((s, c) => s + (Number(c.balance) || 0), 0);
    const totalSupplierPayables = suppliers.reduce((s, sp) => s + (Number(sp.balance) || 0), 0);

    return {
      todaySalesTotal,
      todaySalesCount: todaySalesList.length,
      completedSalesCount: completedSales.length,
      inventoryCostValue,
      inventorySellValue,
      totalUnits,
      lowStockMeds,
      outOfStockCount,
      expiringMeds,
      expiredCount,
      totalCustomerReceivables,
      totalSupplierPayables,
    };
  }, [branchScopedMedicines, branchScopedSales, customers, suppliers]);

  const reportAnalytics = useMemo(() => {
    const completedSales = branchScopedSales.filter((s) => s.status !== "RETURNED");
    const returnedSales = branchScopedSales.filter((s) => s.status === "RETURNED");

    const medMap = new Map<string, PharmacyMedicine>();
    branchScopedMedicines.forEach((m) => medMap.set(m.id, m));

    const salesByMed = new Map<string, { name: string; qty: number; revenue: number; cost: number }>();
    const dailyMap = new Map<string, { date: string; count: number; total: number; discount: number }>();

    let totalRevenue = 0;
    let totalEstimatedCost = 0;

    completedSales.forEach((sale) => {
      const amt = Number(sale.total_amount) || 0;
      const disc = Number(sale.discount) || 0;
      totalRevenue += amt;

      const dayKey = (sale.created_at || "").slice(0, 10) || "غير محدد";
      const existingDay = dailyMap.get(dayKey) || { date: dayKey, count: 0, total: 0, discount: 0 };
      existingDay.count += 1;
      existingDay.total += amt;
      existingDay.discount += disc;
      dailyMap.set(dayKey, existingDay);

      (sale.items || []).forEach((it) => {
        const med = medMap.get(it.medicine_id);
        const unitCost = med ? Number(med.purchase_price) || 0 : 0;
        const lineCost = unitCost * it.quantity;
        totalEstimatedCost += lineCost;

        const prev = salesByMed.get(it.medicine_id) || {
          name: it.medicine_name || med?.name || "صنف",
          qty: 0,
          revenue: 0,
          cost: 0,
        };
        prev.qty += it.quantity;
        prev.revenue += Number(it.total_price) || 0;
        prev.cost += lineCost;
        salesByMed.set(it.medicine_id, prev);
      });
    });

    const topSelling = Array.from(salesByMed.entries())
      .map(([id, val]) => ({ id, ...val, profit: val.revenue - val.cost }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);

    const stagnantMedicines = branchScopedMedicines
      .filter((m) => !salesByMed.has(m.id) && m.quantity > 0)
      .sort((a, b) => b.quantity * b.purchase_price - a.quantity * a.purchase_price);

    const dailySales = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

    const estimatedProfit = totalRevenue - totalEstimatedCost;
    const profitMargin = totalRevenue > 0 ? (estimatedProfit / totalRevenue) * 100 : 0;

    return {
      totalRevenue,
      totalEstimatedCost,
      estimatedProfit,
      profitMargin,
      returnedCount: returnedSales.length,
      returnedTotal: returnedSales.reduce((s, r) => s + (Number(r.total_amount) || 0), 0),
      topSelling,
      stagnantMedicines,
      dailySales,
    };
  }, [branchScopedSales, branchScopedMedicines]);

  const financialStatements = useMemo(
    () =>
      computePharmacyFinancialStatements(
        branchScopedMedicines,
        branchScopedSales,
        branchScopedVouchers,
        customers,
        suppliers,
        branchScopedPurchaseLogs
      ),
    [branchScopedMedicines, branchScopedSales, branchScopedVouchers, customers, suppliers, branchScopedPurchaseLogs]
  );

  const categoriesList = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    medicines.forEach((m) => {
      if (m.category) set.add(m.category);
    });
    return Array.from(set);
  }, [medicines]);

  // ============================================================
  // POS Logic (+ Credit Customer Balance Update)
  // ============================================================

  const posFilteredMedicines = useMemo(() => {
    const q = posSearch.trim().toLowerCase();
    return branchScopedMedicines.filter((m) => {
      const stockCat = normalizeMedStockCategory(m.stock_category);
      if (stockCat === "CONSIGNMENT") return false;
      if (stockCat === "CLEARANCE" && !posShowClearance) return false;
      if (posCategory !== "ALL" && (m.category || "أخرى") !== posCategory) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.barcode || "").toLowerCase().includes(q) ||
        (m.category || "").toLowerCase().includes(q)
      );
    });
  }, [branchScopedMedicines, posSearch, posCategory, posShowClearance, normalizeMedStockCategory]);

  const getCartLinePricing = useCallback(
    (line: CartItem) => {
      const baseUnit = medUnitMap[line.medicine.id] || "باكت";
      const soldUnit = line.unit || baseUnit;
      const ratio = convertUnitQuantity(1, soldUnit, baseUnit, pharmacyUnits);
      const factorToBase = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
      const effectiveUnitPrice = Number((line.medicine.selling_price * factorToBase).toFixed(2));
      const lineTotal = Number((effectiveUnitPrice * line.quantity).toFixed(2));
      const baseQtyNeeded = line.quantity * factorToBase;
      return { baseUnit, soldUnit, factorToBase, effectiveUnitPrice, lineTotal, baseQtyNeeded };
    },
    [medUnitMap, pharmacyUnits]
  );

  const addToCart = useCallback(
    (med: PharmacyMedicine) => {
      if (med.quantity <= 0) {
        pushToast("error", `الصنف "${med.name}" نافد من المخزون حالياً.`);
        return;
      }
      const defaultSaleUnit =
        medUnitMap[med.id] || sortUnitsForSale(pharmacyUnits)[0]?.name || "حبة";
      setCart((prev) => {
        const existing = prev.find((c) => c.medicine.id === med.id);
        if (existing) {
          const baseUnit = medUnitMap[med.id] || "باكت";
          const ratio = convertUnitQuantity(1, existing.unit || baseUnit, baseUnit, pharmacyUnits);
          const factor = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
          if ((existing.quantity + 1) * factor > med.quantity + 0.0001) {
            pushToast("info", `الكمية المتاحة من "${med.name}" هي ${med.quantity} (${baseUnit}) فقط.`);
            return prev;
          }
          return prev.map((c) =>
            c.medicine.id === med.id ? { ...c, medicine: med, quantity: c.quantity + 1 } : c
          );
        }
        return [...prev, { medicine: med, quantity: 1, unit: defaultSaleUnit }];
      });
    },
    [medUnitMap, pharmacyUnits, pushToast]
  );

  const handlePosBarcodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    const code = posSearch.trim().toLowerCase();
    if (!code) return;
    const exactMatch = medicines.find(
      (m) => (m.barcode || "").trim().toLowerCase() === code || m.name.trim().toLowerCase() === code
    );
    if (exactMatch) {
      e.preventDefault();
      const stockCat = normalizeMedStockCategory(exactMatch.stock_category);
      if (stockCat === "CONSIGNMENT") {
        pushToast("error", `الصنف "${exactMatch.name}" مصنف كبضاعة أمانة ولا يُعرض في نقطة البيع.`);
        return;
      }
      if (stockCat === "CLEARANCE" && !posShowClearance) {
        pushToast("info", `الصنف "${exactMatch.name}" ضمن بضاعة التصفية. فعّل زر "عرض بضاعة التصفية" لإضافته.`);
        return;
      }
      addToCart(exactMatch);
      setPosSearch("");
    }
  };

  const updateCartQuantity = (medId: string, nextQty: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.medicine.id !== medId) return c;
          const baseUnit = medUnitMap[c.medicine.id] || "باكت";
          const ratio = convertUnitQuantity(1, c.unit || baseUnit, baseUnit, pharmacyUnits);
          const factor = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
          const maxQtyInUnit = Math.max(0, Math.floor((c.medicine.quantity + 0.0001) / factor));
          const clamped = Math.max(0, Math.min(nextQty, maxQtyInUnit));
          return { ...c, quantity: clamped };
        })
        .filter((c) => c.quantity > 0)
    );
  };

  const updateCartUnit = (medId: string, nextUnit: string) => {
    setCart((prev) =>
      prev.map((c) => {
        if (c.medicine.id !== medId) return c;
        const baseUnit = medUnitMap[c.medicine.id] || "باكت";
        const ratio = convertUnitQuantity(1, nextUnit, baseUnit, pharmacyUnits);
        const factor = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
        const maxQtyInUnit = Math.max(1, Math.floor((c.medicine.quantity + 0.0001) / factor));
        return { ...c, unit: nextUnit, quantity: Math.min(c.quantity, maxQtyInUnit) };
      })
    );
  };

  const posTotals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + getCartLinePricing(item).lineTotal, 0);
    const rawDiscount = Math.max(0, Number(posDiscount) || 0);
    const discount = Math.min(rawDiscount, subtotal);
    const netTotal = Math.max(0, subtotal - discount);
    const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0);
    return { subtotal, discount, netTotal, totalUnits };
  }, [cart, posDiscount, getCartLinePricing]);

  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      pushToast("error", "السلة فارغة. أضف صنفاً واحداً على الأقل لإتمام البيع.");
      return;
    }

    const selectedCustomer = customers.find((c) => c.id === posCustomerId) || null;
    if (selectedCustomer) {
      const localCreditEntry = getLocalCustomerCreditMap()[selectedCustomer.id];
      let effectiveHold = Boolean(selectedCustomer.credit_hold ?? localCreditEntry?.credit_hold ?? false);
      let effectiveLimit = Number(selectedCustomer.credit_limit ?? localCreditEntry?.credit_limit ?? 0) || 0;
      let effectiveBalance = Number(selectedCustomer.balance) || 0;

      if (pharmacyOfflineSync.isOnline()) {
        try {
          const { data: freshCust, error: freshErr } = await supabase
            .from("pharmacy_customers")
            .select("balance, credit_limit, credit_hold")
            .eq("id", selectedCustomer.id)
            .eq("tenant_slug", activeSlug)
            .maybeSingle();

          if (!freshErr && freshCust) {
            if (freshCust.credit_hold !== undefined && freshCust.credit_hold !== null) {
              effectiveHold = Boolean(freshCust.credit_hold);
            }
            if (freshCust.credit_limit !== undefined && freshCust.credit_limit !== null) {
              effectiveLimit = Number(freshCust.credit_limit) || 0;
            }
            if (freshCust.balance !== undefined && freshCust.balance !== null) {
              effectiveBalance = Number(freshCust.balance) || 0;
            }
          }
        } catch {
          // fallback to in-memory state
        }
      }

      if (effectiveHold) {
        pushToast("error", "عذراً، هذا العميل موقوف ائتمانياً.");
        return;
      }

      if (posPaymentMethod === "CREDIT") {
        const projectedBalance = effectiveBalance + posTotals.netTotal;
        if (effectiveLimit > 0 && projectedBalance > effectiveLimit) {
          pushToast(
            "error",
            `تجاوز سقف الائتمان المسموح (${effectiveLimit.toLocaleString()} ريال).`
          );
          return;
        }
      }
    }

    if (posPaymentMethod === "CREDIT" && !selectedCustomer) {
      pushToast("error", "عند البيع الآجل يرجى اختيار العميل المسجل من القائمة لإثبات الدين في رصيده.");
      return;
    }

    for (const line of cart) {
      const { baseQtyNeeded, baseUnit } = getCartLinePricing(line);
      if (line.quantity <= 0 || baseQtyNeeded > line.medicine.quantity + 0.0001) {
        pushToast(
          "error",
          `الكمية المطلوبة من "${line.medicine.name}" تتجاوز الرصيد المتاح (${line.medicine.quantity} ${baseUnit}).`
        );
        return;
      }
    }

    const canDeductSalePoints = await deductPoints(
      activeSlug,
      FUE_POINTS_COST.ISSUE_INVOICE,
      "إصدار فاتورة مبيعات POS"
    );
    if (!canDeductSalePoints) {
      pushToast("error", INSUFFICIENT_POINTS_MESSAGE);
      return;
    }

    setIsSubmittingSale(true);
    const invoiceNumber = generateInvoiceNumber();
    const resolvedCustomerName = selectedCustomer
      ? selectedCustomer.name
      : posCustomerName.trim() || "عميل نقدي";
    const paymentMethodLabel = PAYMENT_METHOD_LABELS[posPaymentMethod] || posPaymentMethod;
    const saleHeaderPayload = {
      tenant_slug: activeSlug,
      invoice_number: invoiceNumber,
      total_amount: posTotals.netTotal,
      discount: posTotals.discount,
      payment_method: posPaymentMethod,
      customer_name: resolvedCustomerName,
      customer_id: selectedCustomer?.id || null,
      branch_id: effectiveActiveBranchId,
      status: "COMPLETED" as const,
    };
    const nextCustomerBalance =
      posPaymentMethod === "CREDIT" && selectedCustomer
        ? (Number(selectedCustomer.balance) || 0) + posTotals.netTotal
        : null;

    const autoReceiptVoucherPayload =
      posPaymentMethod !== "CREDIT" && posTotals.netTotal > 0
        ? {
            tenant_slug: activeSlug,
            voucher_type: "RECEIPT" as const,
            voucher_date: new Date().toISOString().slice(0, 10),
            amount: posTotals.netTotal,
            party_name: resolvedCustomerName,
            party_id: selectedCustomer?.id || null,
            branch_id: effectiveActiveBranchId,
            notes: `سداد فاتورة رقم ${invoiceNumber} بطريقة ${paymentMethodLabel}`,
          }
        : null;

    const finalizeLocalOfflineSale = async () => {
      const offlineSaleId = `offline-sale-${Date.now()}`;
      await pharmacyOfflineSync.enqueueMutation({
        tenant_slug: activeSlug,
        table: "pharmacy_sales",
        operation: "COMPLETE_SALE",
        payload: {
          saleHeader: saleHeaderPayload,
          items: cart.map((line) => {
            const { effectiveUnitPrice, lineTotal } = getCartLinePricing(line);
            return {
              medicine_id: line.medicine.id,
              quantity: Math.max(1, Math.round(line.quantity)),
              unit_price: effectiveUnitPrice,
              total_price: lineTotal,
            };
          }),
          stockUpdates: cart.map((line) => {
            const { baseQtyNeeded } = getCartLinePricing(line);
            return {
              id: line.medicine.id,
              quantity: Math.max(0, Math.round(Number(line.medicine.quantity || 0) - Math.abs(baseQtyNeeded))),
            };
          }),
          customerBalanceUpdate:
            nextCustomerBalance !== null && selectedCustomer
              ? { id: selectedCustomer.id, balance: nextCustomerBalance }
              : null,
        },
      });
      if (autoReceiptVoucherPayload) {
        await pharmacyOfflineSync.enqueueMutation({
          tenant_slug: activeSlug,
          table: "pharmacy_vouchers",
          operation: "INSERT",
          payload: autoReceiptVoucherPayload,
        });
        setVouchers((prev) => [
          { id: `offline-vch-${Date.now()}`, ...autoReceiptVoucherPayload, created_at: new Date().toISOString() },
          ...prev,
        ]);
      }
      const completedOffline: PharmacySale = {
        id: offlineSaleId,
        ...saleHeaderPayload,
        created_at: new Date().toISOString(),
        items: cart.map((line, idx) => {
          const { effectiveUnitPrice, lineTotal, soldUnit } = getCartLinePricing(line);
          return {
            id: `${offlineSaleId}-${idx}`,
            sale_id: offlineSaleId,
            medicine_id: line.medicine.id,
            quantity: line.quantity,
            unit_price: effectiveUnitPrice,
            total_price: lineTotal,
            medicine_name: `${line.medicine.name} (${soldUnit})`,
          };
        }),
      };
      setMedicines((prev) =>
        prev.map((m) => {
          const soldLine = cart.find((c) => c.medicine.id === m.id);
          if (!soldLine) return m;
          const { baseQtyNeeded } = getCartLinePricing(soldLine);
          return { ...m, quantity: Math.max(0, Math.round(Number(m.quantity || 0) - Math.abs(baseQtyNeeded))) };
        })
      );
      if (nextCustomerBalance !== null && selectedCustomer) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === selectedCustomer.id ? { ...c, balance: nextCustomerBalance } : c))
        );
      }
      setSales((prev) => [completedOffline, ...prev]);
      setLastCompletedSale(completedOffline);
      setCart([]);
      setPosDiscount("0");
      setPosCustomerId("");
      setPosCustomerName("عميل نقدي");
      pushToast("info", `حفظ دون اتصال: تم تسجيل الفاتورة ${invoiceNumber} محلياً وستُزامن عند عودة الإنترنت.`);
      posSearchRef.current?.focus();
    };

    try {
      if (!pharmacyOfflineSync.isOnline()) {
        await finalizeLocalOfflineSale();
        return;
      }

      // 1. Insert Sale Header (Strictly Tenant-Scoped, with safe branch_id fallback)
      let { data: saleRow, error: saleErr } = await supabase
        .from("pharmacy_sales")
        .insert([saleHeaderPayload])
        .select()
        .single();

      if (saleErr && (String(saleErr.code || "") === "42703" || /branch_id/i.test(saleErr.message || ""))) {
        const { branch_id: _omitBranchId, ...saleWithoutBranchCol } = saleHeaderPayload;
        const retrySale = await supabase
          .from("pharmacy_sales")
          .insert([saleWithoutBranchCol])
          .select()
          .single();
        saleRow = retrySale.data;
        saleErr = retrySale.error;
      }

      if (saleErr || !saleRow) {
        console.error("[PharmacySystemView] pharmacy_sales insert error:", saleErr);
        throw new Error(saleErr?.message || "فشل حفظ رأس فاتورة المبيعات");
      }

      // 2. Insert Sale Items
      const itemsPayload = cart.map((line) => {
        const { effectiveUnitPrice, lineTotal } = getCartLinePricing(line);
        return {
          sale_id: saleRow.id,
          medicine_id: line.medicine.id,
          quantity: Math.max(1, Math.round(line.quantity)),
          unit_price: effectiveUnitPrice,
          total_price: lineTotal,
        };
      });

      const { data: insertedItems, error: itemsErr } = await supabase
        .from("pharmacy_sale_items")
        .insert(itemsPayload)
        .select();

      if (itemsErr) {
        console.error("[PharmacySystemView] pharmacy_sale_items insert error:", itemsErr);
        throw new Error(`تم حفظ الفاتورة ولكن تعذر حفظ الأصناف: ${itemsErr.message}`);
      }

      // 3. Deduct Medicine Stock (Strictly Tenant-Scoped, integer-safe)
      await Promise.all(
        cart.map(async (line) => {
          const { baseQtyNeeded } = getCartLinePricing(line);
          const nextQty = Math.max(0, Math.round(Number(line.medicine.quantity || 0) - Math.abs(baseQtyNeeded)));
          const { error: stockErr } = await supabase
            .from("pharmacy_medicines")
            .update({ quantity: nextQty })
            .eq("id", line.medicine.id)
            .eq("tenant_slug", activeSlug);

          if (stockErr) {
            console.error("[PharmacySystemView] stock deduction error:", stockErr);
            throw new Error(`تعذر خصم المخزون للصنف "${line.medicine.name}": ${stockErr.message}`);
          }
        })
      );

      // 4. Phase 3 Business Logic: Increment Customer Balance on Credit Sale
      if (posPaymentMethod === "CREDIT" && selectedCustomer && nextCustomerBalance !== null) {
        const { error: custBalErr } = await supabase
          .from("pharmacy_customers")
          .update({ balance: nextCustomerBalance })
          .eq("id", selectedCustomer.id)
          .eq("tenant_slug", activeSlug);

        if (!custBalErr) {
          setCustomers((prev) =>
            prev.map((c) => (c.id === selectedCustomer.id ? { ...c, balance: nextCustomerBalance } : c))
          );
        }
      }

      const completedSale: PharmacySale = {
        id: String(saleRow.id),
        tenant_slug: activeSlug,
        invoice_number: String(saleRow.invoice_number || invoiceNumber),
        total_amount: Number(saleRow.total_amount) || posTotals.netTotal,
        discount: Number(saleRow.discount) || posTotals.discount,
        payment_method: String(saleRow.payment_method || posPaymentMethod),
        customer_name: resolvedCustomerName,
        customer_id: selectedCustomer?.id || null,
        branch_id: saleRow.branch_id ? String(saleRow.branch_id) : effectiveActiveBranchId,
        status: "COMPLETED",
        created_at: String(saleRow.created_at || new Date().toISOString()),
        items: (Array.isArray(insertedItems) ? insertedItems : itemsPayload).map((it: any, idx: number) => {
          const matchedLine = cart.find((c) => c.medicine.id === it.medicine_id);
          const unitLabel = matchedLine?.unit ? ` (${matchedLine.unit})` : "";
          return {
            id: String(it.id || `${saleRow.id}-${idx}`),
            sale_id: String(saleRow.id),
            medicine_id: String(it.medicine_id),
            quantity: Number(it.quantity) || 0,
            unit_price: Number(it.unit_price) || 0,
            total_price: Number(it.total_price) || 0,
            medicine_name: matchedLine ? `${matchedLine.medicine.name}${unitLabel}` : "صنف",
          };
        }),
      };

      // 5. Auto-Create Receipt Voucher in pharmacy_vouchers for paid invoices
      if (autoReceiptVoucherPayload) {
        let { data: voucherRow, error: voucherErr } = await supabase
          .from("pharmacy_vouchers")
          .insert([autoReceiptVoucherPayload])
          .select()
          .single();

        if (voucherErr && (String(voucherErr.code || "") === "42703" || /branch_id/i.test(voucherErr.message || ""))) {
          const { branch_id: _omitVchBranch, ...voucherWithoutBranch } = autoReceiptVoucherPayload;
          const retryVoucher = await supabase
            .from("pharmacy_vouchers")
            .insert([voucherWithoutBranch])
            .select()
            .single();
          voucherRow = retryVoucher.data;
          voucherErr = retryVoucher.error;
        }

        if (voucherErr) {
          console.error("[PharmacySystemView] auto receipt voucher insert error:", voucherErr);
        } else if (voucherRow) {
          const createdReceiptVoucher: PharmacyVoucher = {
            id: String(voucherRow.id),
            tenant_slug: activeSlug,
            voucher_type: "RECEIPT",
            voucher_date: String(voucherRow.voucher_date || autoReceiptVoucherPayload.voucher_date),
            amount: Number(voucherRow.amount) || posTotals.netTotal,
            party_name: String(voucherRow.party_name || resolvedCustomerName),
            party_id: voucherRow.party_id ? String(voucherRow.party_id) : null,
            branch_id: voucherRow.branch_id ? String(voucherRow.branch_id) : effectiveActiveBranchId,
            notes: voucherRow.notes ? String(voucherRow.notes) : autoReceiptVoucherPayload.notes,
            created_at: voucherRow.created_at ? String(voucherRow.created_at) : new Date().toISOString(),
          };
          const nextVchBranches = { ...voucherBranchMap, [createdReceiptVoucher.id]: effectiveActiveBranchId };
          setVoucherBranchMap(nextVchBranches);
          try {
            localStorage.setItem(`medo_pharmacy_voucher_branches_${activeSlug}`, JSON.stringify(nextVchBranches));
          } catch {
            // ignore
          }
          setVouchers((prev) => [createdReceiptVoucher, ...prev]);
        }
      }

      const saleCogsTotal = cart.reduce((sum, line) => {
        const { baseQtyNeeded } = getCartLinePricing(line);
        return sum + (Number(line.medicine.purchase_price) || 0) * baseQtyNeeded;
      }, 0);

      setMedicines((prev) =>
        prev.map((m) => {
          const soldLine = cart.find((c) => c.medicine.id === m.id);
          if (!soldLine) return m;
          const { baseQtyNeeded } = getCartLinePricing(soldLine);
          return { ...m, quantity: Math.max(0, Math.round(Number(m.quantity || 0) - Math.abs(baseQtyNeeded))) };
        })
      );
      const nextSaleBranches = { ...saleBranchMap, [completedSale.id]: effectiveActiveBranchId };
      setSaleBranchMap(nextSaleBranches);
      try {
        localStorage.setItem(`medo_pharmacy_sale_branches_${activeSlug}`, JSON.stringify(nextSaleBranches));
      } catch {
        // ignore
      }
      setSales((prev) => [completedSale, ...prev]);
      setLastCompletedSale(completedSale);
      setCart([]);
      setPosDiscount("0");
      setPosCustomerId("");
      setPosCustomerName("عميل نقدي");

      let accountingNote = "";
      const syncRes = await syncPharmacyOperationToGeneralLedger({
        type: "SALE",
        referenceNumber: completedSale.invoice_number,
        amount: completedSale.total_amount,
        cogsAmount: saleCogsTotal,
        discount: completedSale.discount,
        paymentMethod: completedSale.payment_method,
        partyName: resolvedCustomerName,
        date: new Date().toISOString().slice(0, 10),
      });
      if (syncRes.synced && syncRes.entryNumber) {
        accountingNote = ` وتم ترحيل القيد (${syncRes.entryNumber})`;
      } else if (autoSyncAccounting && !syncRes.synced && syncRes.error) {
        pushToast("error", `تنبيه ربط محاسبي (فاتورة ${completedSale.invoice_number}): ${syncRes.error}`);
      }

      await recordAuditLog(
        "فاتورة مبيعات POS",
        `إصدار الفاتورة ${completedSale.invoice_number} للعميل (${resolvedCustomerName}) بمبلغ ${completedSale.total_amount} (${paymentMethodLabel})${accountingNote}`
      );

      pushToast("success", `تم إتمام البيع وحفظ الفاتورة ${completedSale.invoice_number}${accountingNote} بنجاح.`);
      posSearchRef.current?.focus();
    } catch (err: any) {
      if (!pharmacyOfflineSync.isOnline() || /fetch|network|offline/i.test(err?.message || "")) {
        await finalizeLocalOfflineSale();
      } else {
        pushToast("error", err?.message || "حدث خطأ أثناء إتمام عملية البيع.");
      }
    } finally {
      setIsSubmittingSale(false);
    }
  };

  // ============================================================
  // Inventory CRUD Logic
  // ============================================================

  const filteredInventory = useMemo(() => {
    const q = invSearch.trim().toLowerCase();
    return branchScopedMedicines.filter((m) => {
      if (invCategory !== "ALL" && (m.category || "أخرى") !== invCategory) return false;
      if (invStockCategoryFilter !== "ALL" && normalizeMedStockCategory(m.stock_category) !== invStockCategoryFilter) return false;
      if (invStatusFilter === "LOW" && !(m.quantity > 0 && m.quantity <= m.min_quantity)) return false;
      if (invStatusFilter === "OUT" && m.quantity > 0) return false;
      if (invStatusFilter === "EXPIRING") {
        const days = getDaysUntilExpiry(m.expiry_date);
        if (days === null || days > 90) return false;
      }
      if (!q) return true;
      const whInfo = getMedicineWarehouseInfo(m);
      const localMatches =
        m.name.toLowerCase().includes(q) ||
        (m.barcode || "").toLowerCase().includes(q) ||
        (m.category || "").toLowerCase().includes(q) ||
        whInfo.warehouseName.toLowerCase().includes(q) ||
        whInfo.branchName.toLowerCase().includes(q);
      if (cloudMedSearchIds !== null) {
        return cloudMedSearchIds.has(m.id) || localMatches;
      }
      return localMatches;
    });
  }, [branchScopedMedicines, invSearch, invCategory, invStockCategoryFilter, invStatusFilter, getMedicineWarehouseInfo, cloudMedSearchIds, normalizeMedStockCategory]);

  const invTotalPages = Math.max(1, Math.ceil(filteredInventory.length / INV_PAGE_SIZE));
  const safeInvPage = Math.min(invPage, invTotalPages);
  const paginatedInventory = useMemo(() => {
    const start = (safeInvPage - 1) * INV_PAGE_SIZE;
    return filteredInventory.slice(start, start + INV_PAGE_SIZE);
  }, [filteredInventory, safeInvPage]);

  useEffect(() => {
    setInvPage(1);
  }, [invSearch, invCategory, invStockCategoryFilter, invStatusFilter, selectedBranchId]);

  const openNewMedicineModal = () => {
    const defaultWh =
      warehouses.find(
        (w) => w.is_active && (selectedBranchId === "ALL" || w.branch_id === selectedBranchId)
      ) ||
      warehouses.find((w) => w.is_active) ||
      warehouses[0];
    setMedForm({
      name: "",
      barcode: "",
      category: "أخرى",
      stock_category: "FRONT_STORE",
      purchase_price: "0",
      selling_price: "0",
      quantity: "0",
      min_quantity: "10",
      expiry_date: "",
      warehouse_id: defaultWh?.id || "",
      is_published: false,
    });
    const preferredUnit =
      pharmacyUnits.find((u) => u.name === "باكت")?.name ||
      sortUnitsForSale(pharmacyUnits)[0]?.name ||
      "حبة";
    setSelectedMedUnit(preferredUnit);
    setIsMedModalOpen(true);
  };

  const openEditMedicineModal = (med: PharmacyMedicine) => {
    const currentWhId =
      med.warehouse_id || medWarehouseMap[med.id] || warehouses.find((w) => w.is_active)?.id || warehouses[0]?.id || "";
    setMedForm({
      id: med.id,
      name: med.name,
      barcode: med.barcode || "",
      category: med.category || "أخرى",
      stock_category: normalizeMedStockCategory(med.stock_category),
      purchase_price: String(med.purchase_price),
      selling_price: String(med.selling_price),
      quantity: String(med.quantity),
      min_quantity: String(med.min_quantity),
      expiry_date: med.expiry_date || "",
      warehouse_id: currentWhId,
      is_published: Boolean(med.is_published),
    });
    const preferredUnit =
      medUnitMap[med.id] ||
      pharmacyUnits.find((u) => u.name === "باكت")?.name ||
      sortUnitsForSale(pharmacyUnits)[0]?.name ||
      "حبة";
    setSelectedMedUnit(preferredUnit);
    setIsMedModalOpen(true);
  };

  const persistMedicineUnit = (medId: string, unitName: string) => {
    const next = { ...medUnitMap, [medId]: unitName };
    setMedUnitMap(next);
    try {
      localStorage.setItem(`medo_pharmacy_med_units_${activeSlug}`, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const handleSaveMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = medForm.name.trim();
    if (!trimmedName) {
      pushToast("error", "اسم الصنف حقل إلزامي.");
      return;
    }

    const chosenWarehouseId = medForm.warehouse_id.trim();
    const stockCategoryValue = normalizeMedStockCategory(medForm.stock_category);
    const payload = {
      tenant_slug: activeSlug,
      name: trimmedName,
      barcode: medForm.barcode.trim() || null,
      category: medForm.category.trim() || "أخرى",
      purchase_price: Math.max(0, Number(medForm.purchase_price) || 0),
      selling_price: Math.max(0, Number(medForm.selling_price) || 0),
      quantity: Math.max(0, Math.floor(Number(medForm.quantity) || 0)),
      min_quantity: Math.max(0, Math.floor(Number(medForm.min_quantity) || 10)),
      expiry_date: medForm.expiry_date.trim() || null,
      is_published: Boolean(medForm.is_published),
      stock_category: stockCategoryValue,
    };

    const isExistingEdit = Boolean(medForm.id);
    if (!isExistingEdit) {
      const canDeductMedPoints = await deductPoints(activeSlug, FUE_POINTS_COST.ADD_ITEM, "إضافة صنف");
      if (!canDeductMedPoints) {
        pushToast("error", INSUFFICIENT_POINTS_MESSAGE);
        return;
      }
    }

    const targetId = medForm.id && !medForm.id.startsWith("offline-") ? medForm.id : generateSafeUuid();
    saveLocalMedStockCategory(targetId, stockCategoryValue);
    const upsertPayload = {
      id: targetId,
      ...payload,
      ...(chosenWarehouseId ? { warehouse_id: chosenWarehouseId } : {}),
    };

    setIsSavingMed(true);
    try {
      if (!pharmacyOfflineSync.isOnline()) {
        throw new Error("OFFLINE_MODE");
      }

      let { data, error } = await supabase
        .from("pharmacy_medicines")
        .upsert(upsertPayload, { onConflict: "id" })
        .eq("tenant_slug", activeSlug)
        .select()
        .single();

      // إذا كان عمود warehouse_id أو stock_category أو is_published غير مضاف بعد في الجدول، نحفظ بدونه ثم نحفظ الربط محلياً
      if (error && (String(error.code || "") === "42703" || String(error.code || "") === "PGRST204")) {
        const { stock_category: _ignoredStockCat, ...payloadWithoutStockCat } = payload;
        const retryWh = await supabase
          .from("pharmacy_medicines")
          .upsert({ id: targetId, ...payloadWithoutStockCat, ...(chosenWarehouseId ? { warehouse_id: chosenWarehouseId } : {}) }, { onConflict: "id" })
          .eq("tenant_slug", activeSlug)
          .select()
          .single();
        data = retryWh.data;
        error = retryWh.error;

        if (error && (String(error.code || "") === "42703" || String(error.code || "") === "PGRST204")) {
          const retryRes = await supabase
            .from("pharmacy_medicines")
            .upsert({ id: targetId, ...payloadWithoutStockCat }, { onConflict: "id" })
            .eq("tenant_slug", activeSlug)
            .select()
            .single();
          data = retryRes.data;
          error = retryRes.error;

          if (error && (String(error.code || "") === "42703" || String(error.code || "") === "PGRST204")) {
            const { is_published: _ignoredPub, ...payloadWithoutPublished } = payloadWithoutStockCat;
            const retryLegacyRes = await supabase
              .from("pharmacy_medicines")
              .upsert({ id: targetId, ...payloadWithoutPublished }, { onConflict: "id" })
              .eq("tenant_slug", activeSlug)
              .select()
              .single();
            data = retryLegacyRes.data;
            error = retryLegacyRes.error;
          }
        }
      }

      if (error || !data) {
        console.error("[PharmacySystemView] handleSaveMedicine Supabase error:", error);
        throw new Error(error?.message || "فشل حفظ بيانات الصنف في السحابة.");
      }

      const savedId = String(data.id);
      saveLocalMedStockCategory(savedId, stockCategoryValue);
      const nextWhMap = setPharmacyMedicineWarehouse(activeSlug, savedId, chosenWarehouseId);
      setMedWarehouseMap(nextWhMap);

      const savedMed: PharmacyMedicine = {
        id: savedId,
        tenant_slug: activeSlug,
        name: String(data.name),
        barcode: data.barcode ? String(data.barcode) : null,
        category: data.category ? String(data.category) : "أخرى",
        stock_category: normalizeMedStockCategory(data.stock_category ?? stockCategoryValue),
        purchase_price: Number(data.purchase_price) || 0,
        selling_price: Number(data.selling_price) || 0,
        quantity: Number(data.quantity) || 0,
        min_quantity: Number(data.min_quantity ?? 10) || 10,
        expiry_date: data.expiry_date ? String(data.expiry_date) : null,
        warehouse_id: chosenWarehouseId || (data.warehouse_id ? String(data.warehouse_id) : null),
        is_published: Boolean(data.is_published ?? medForm.is_published),
        created_at: data.created_at,
      };

      persistMedicineUnit(savedMed.id, selectedMedUnit);
      const nextMedicinesList = isExistingEdit
        ? medicines.some((m) => m.id === savedMed.id)
          ? medicines.map((m) => (m.id === savedMed.id ? savedMed : m))
          : [savedMed, ...medicines.filter((m) => m.id !== medForm.id)]
        : [savedMed, ...medicines];
      setMedicines(nextMedicinesList);

      await pharmacyOfflineSync.cacheSnapshot({
        tenant_slug: activeSlug,
        updatedAt: new Date().toISOString(),
        medicines: nextMedicinesList,
        sales,
        customers,
        suppliers,
        vouchers,
        settings,
        auditLogs,
      });

      await recordAuditLog(
        isExistingEdit ? "تعديل صنف" : "إضافة صنف",
        `${isExistingEdit ? "تعديل" : "إضافة"} "${savedMed.name}" (الكمية: ${savedMed.quantity}، البيع: ${savedMed.selling_price})`
      );
      pushToast(
        "success",
        isExistingEdit
          ? `تم تحديث بيانات "${savedMed.name}" وحفظها في السحابة بنجاح.`
          : `تمت إضافة الصنف "${savedMed.name}" وحفظه في السحابة بنجاح.`
      );
      setIsMedModalOpen(false);
    } catch (err: any) {
      if (!pharmacyOfflineSync.isOnline() || err?.message === "OFFLINE_MODE" || /fetch|network/i.test(err?.message || "")) {
        const localId = medForm.id || `offline-med-${Date.now()}`;
        await pharmacyOfflineSync.enqueueMutation({
          tenant_slug: activeSlug,
          table: "pharmacy_medicines",
          operation: medForm.id ? "UPDATE" : "INSERT",
          matchId: medForm.id || undefined,
          payload: { ...payload },
        });
        const nextWhMap = setPharmacyMedicineWarehouse(activeSlug, localId, chosenWarehouseId);
        setMedWarehouseMap(nextWhMap);
        const offlineMed: PharmacyMedicine = {
          id: localId,
          ...payload,
          warehouse_id: chosenWarehouseId || null,
          created_at: new Date().toISOString(),
        };
        persistMedicineUnit(localId, selectedMedUnit);
        setMedicines((prev) =>
          medForm.id ? prev.map((m) => (m.id === localId ? offlineMed : m)) : [offlineMed, ...prev]
        );
        setIsMedModalOpen(false);
        pushToast("info", `حفظ دون اتصال: تم تخزين "${trimmedName}" في IndexedDB وسيُزامن تلقائياً.`);
      } else {
        console.error("[PharmacySystemView] handleSaveMedicine failed:", err);
        pushToast("error", err?.message || "تعذر حفظ بيانات الصنف.");
      }
    } finally {
      setIsSavingMed(false);
    }
  };

  const handleDeleteMedicine = async (medId: string) => {
    const targetMed = medicines.find((m) => m.id === medId);
    setDeletingMedId(medId);
    try {
      const { error } = await supabase
        .from("pharmacy_medicines")
        .delete()
        .eq("id", medId)
        .eq("tenant_slug", activeSlug);

      if (error) throw new Error(error.message || "تعذر حذف الصنف (قد يكون مرتبطاً بفواتير سابقة).");

      setMedicines((prev) => prev.filter((m) => m.id !== medId));
      setCart((prev) => prev.filter((c) => c.medicine.id !== medId));
      setConfirmDeleteMedId(null);
      await recordAuditLog("حذف صنف", `حذف الصنف "${targetMed?.name || medId}" من المخزون`);
      pushToast("success", "تم حذف الصنف من المخزون.");
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر حذف الصنف.");
    } finally {
      setDeletingMedId(null);
    }
  };

  // ============================================================
  // Purchases Logic (+ Supplier Balance Increment)
  // ============================================================

  const triggerRestockForMedicine = (med: PharmacyMedicine) => {
    setPurchaseLines([
      {
        tempId: `${Date.now()}`,
        mode: "EXISTING",
        medicineId: med.id,
        name: med.name,
        barcode: med.barcode || "",
        category: med.category || "أخرى",
        unit: medUnitMap[med.id] || sortUnitsForPurchase(pharmacyUnits)[0]?.name || "كرتون",
        quantity: Math.max(1, med.min_quantity * 2 - med.quantity),
        purchasePrice: med.purchase_price,
        sellingPrice: med.selling_price,
        minQuantity: med.min_quantity,
        expiryDate: med.expiry_date || "",
      },
    ]);
    setActiveTab("PURCHASES");
  };

  const updatePurchaseLine = (tempId: string, patch: Partial<PurchaseLineDraft>) => {
    setPurchaseLines((prev) =>
      prev.map((line) => {
        if (line.tempId !== tempId) return line;
        const next = { ...line, ...patch };
        if (patch.medicineId && next.mode === "EXISTING") {
          const med = medicines.find((m) => m.id === patch.medicineId);
          if (med) {
            const baseUnit = medUnitMap[med.id] || "باكت";
            next.name = med.name;
            next.barcode = med.barcode || "";
            next.category = med.category || "أخرى";
            next.unit = baseUnit;
            next.purchasePrice = med.purchase_price;
            next.sellingPrice = med.selling_price;
            next.minQuantity = med.min_quantity;
            next.expiryDate = med.expiry_date || "";
          }
        }
        return next;
      })
    );
  };

  const purchaseTotalCost = useMemo(() => {
    return purchaseLines.reduce(
      (sum, line) => sum + Math.max(0, Number(line.quantity) || 0) * Math.max(0, Number(line.purchasePrice) || 0),
      0
    );
  }, [purchaseLines]);

  const handleSubmitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const supplier = availableSuppliers.find((s) => s.id === selectedSupplierId);
    if (!supplier) {
      pushToast("error", "يرجى اختيار المورد أولاً من تبويب المشتريات أو إضافة مورد في تبويب الموردين.");
      return;
    }

    const validLines = purchaseLines.filter((line) => {
      if (line.quantity <= 0) return false;
      if (line.mode === "EXISTING") return Boolean(line.medicineId);
      return Boolean(line.name.trim());
    });

    if (validLines.length === 0) {
      pushToast("error", "أضف صنفاً واحداً صحيحاً على الأقل بكمية أكبر من صفر.");
      return;
    }

    setIsSubmittingPurchase(true);
    try {
      const updatedMedMap = new Map<string, PharmacyMedicine>();
      const newlyCreatedMeds: PharmacyMedicine[] = [];
      const receiptLines: PurchaseLogEntry["lines"] = [];

      for (const line of validLines) {
        const qty = Math.max(1, Math.floor(Number(line.quantity) || 0));
        const unitPurchase = Math.max(0, Number(line.purchasePrice) || 0);
        const unitSelling = Math.max(0, Number(line.sellingPrice) || 0);

        if (line.mode === "EXISTING") {
          const existing = updatedMedMap.get(line.medicineId) || medicines.find((m) => m.id === line.medicineId);
          if (!existing) continue;

          const baseUnit = medUnitMap[existing.id] || "باكت";
          const lineUnit = line.unit || baseUnit;
          const ratio = convertUnitQuantity(1, lineUnit, baseUnit, pharmacyUnits);
          const stockQtyToAdd = Math.max(1, Math.round(qty * ratio));
          const baseUnitPurchase = ratio > 0 ? Number((unitPurchase / ratio).toFixed(2)) : unitPurchase;
          const baseUnitSelling =
            unitSelling > 0
              ? ratio > 0
                ? Number((unitSelling / ratio).toFixed(2))
                : unitSelling
              : existing.selling_price;

          const nextQty = existing.quantity + stockQtyToAdd;
          const updatePayload = {
            quantity: nextQty,
            purchase_price: baseUnitPurchase,
            selling_price: baseUnitSelling,
            expiry_date: line.expiryDate.trim() || existing.expiry_date || null,
          };

          const { data, error } = await supabase
            .from("pharmacy_medicines")
            .update(updatePayload)
            .eq("id", existing.id)
            .eq("tenant_slug", activeSlug)
            .select()
            .single();

          if (error || !data) {
            console.error("[PharmacySystemView] purchase stock update error:", error);
            throw new Error(error?.message || `تعذر توريد الصنف "${existing.name}"`);
          }

          updatedMedMap.set(existing.id, {
            ...existing,
            quantity: Number(data.quantity) || nextQty,
            purchase_price: Number(data.purchase_price) || baseUnitPurchase,
            selling_price: Number(data.selling_price) || baseUnitSelling,
            expiry_date: data.expiry_date ? String(data.expiry_date) : updatePayload.expiry_date,
          });

          receiptLines.push({
            medicineName: `${existing.name} (${lineUnit})`,
            quantity: qty,
            purchasePrice: unitPurchase,
            lineTotal: qty * unitPurchase,
          });
        } else {
          const targetWhId = effectiveActiveWarehouse?.id || "";
          const newMedPayload = {
            tenant_slug: activeSlug,
            name: line.name.trim(),
            barcode: line.barcode.trim() || null,
            category: line.category.trim() || "أخرى",
            purchase_price: unitPurchase,
            selling_price: unitSelling,
            quantity: qty,
            min_quantity: Math.max(1, Math.floor(Number(line.minQuantity) || 10)),
            expiry_date: line.expiryDate.trim() || null,
          };

          let { data, error } = await supabase
            .from("pharmacy_medicines")
            .insert([targetWhId ? { ...newMedPayload, warehouse_id: targetWhId } : newMedPayload])
            .select()
            .single();

          if (error && (String(error.code || "") === "42703" || /warehouse_id/i.test(error.message || ""))) {
            const retryMed = await supabase
              .from("pharmacy_medicines")
              .insert([newMedPayload])
              .select()
              .single();
            data = retryMed.data;
            error = retryMed.error;
          }

          if (error || !data) {
            console.error("[PharmacySystemView] purchase new medicine insert error:", error);
            throw new Error(error?.message || `تعذر إضافة الصنف الجديد "${line.name}"`);
          }

          const createdId = String(data.id);
          if (targetWhId) {
            const nextWhMap = setPharmacyMedicineWarehouse(activeSlug, createdId, targetWhId);
            setMedWarehouseMap(nextWhMap);
          }

          const createdMed: PharmacyMedicine = {
            id: createdId,
            tenant_slug: activeSlug,
            name: String(data.name),
            barcode: data.barcode ? String(data.barcode) : null,
            category: data.category ? String(data.category) : "أخرى",
            purchase_price: Number(data.purchase_price) || unitPurchase,
            selling_price: Number(data.selling_price) || unitSelling,
            quantity: Number(data.quantity) || qty,
            min_quantity: Number(data.min_quantity ?? 10) || 10,
            expiry_date: data.expiry_date ? String(data.expiry_date) : null,
            warehouse_id: targetWhId || (data.warehouse_id ? String(data.warehouse_id) : null),
            created_at: data.created_at,
          };

          const chosenUnit = line.unit || sortUnitsForPurchase(pharmacyUnits)[0]?.name || "كرتون";
          persistMedicineUnit(createdMed.id, chosenUnit);
          newlyCreatedMeds.push(createdMed);
          receiptLines.push({
            medicineName: `${createdMed.name} (${chosenUnit})`,
            quantity: qty,
            purchasePrice: unitPurchase,
            lineTotal: qty * unitPurchase,
          });
        }
      }

      // Phase 3 Business Logic: Increment Supplier Balance in pharmacy_suppliers when Credit purchase
      const dbSupplier = suppliers.find((s) => s.id === supplier.id);
      const totalInvoiceCost = receiptLines.reduce((s, l) => s + l.lineTotal, 0);
      if (dbSupplier && purchasePaymentMethod === "CREDIT") {
        const nextBalance = (Number(dbSupplier.balance) || 0) + totalInvoiceCost;
        const { error: supErr } = await supabase
          .from("pharmacy_suppliers")
          .update({ balance: nextBalance })
          .eq("id", dbSupplier.id)
          .eq("tenant_slug", activeSlug);

        if (!supErr) {
          setSuppliers((prev) =>
            prev.map((s) => (s.id === dbSupplier.id ? { ...s, balance: nextBalance } : s))
          );
        }
      }

      setMedicines((prev) => [
        ...newlyCreatedMeds,
        ...prev.map((m) => updatedMedMap.get(m.id) || m),
      ]);

      const logEntry: PurchaseLogEntry = {
        id: `${Date.now()}`,
        referenceNumber: purchaseRefNumber.trim() || `PO-${Date.now().toString().slice(-6)}`,
        date: purchaseDate || new Date().toISOString().slice(0, 10),
        supplierId: supplier.id,
        supplierName: supplier.name,
        branchId: effectiveActiveBranchId,
        itemsCount: receiptLines.length,
        totalUnits: receiptLines.reduce((s, l) => s + l.quantity, 0),
        totalCost: totalInvoiceCost,
        notes: purchaseNotes.trim(),
        lines: receiptLines,
        createdAt: new Date().toISOString(),
      };

      const usedPurchaseMethod = purchasePaymentMethod;
      setPurchaseLogs((prev) => [logEntry, ...prev]);
      setPurchaseLines([createEmptyPurchaseLine(sortUnitsForPurchase(pharmacyUnits)[0]?.name || "كرتون")]);
      setPurchaseRefNumber(`PO-${Date.now().toString().slice(-6)}`);
      setPurchaseNotes("");
      setPurchasePaymentMethod("CREDIT");

      let purchaseAccountingNote = "";
      const purchaseSyncRes = await syncPharmacyOperationToGeneralLedger({
        type: "PURCHASE",
        referenceNumber: logEntry.referenceNumber,
        amount: totalInvoiceCost,
        date: logEntry.date,
        paymentMethod: usedPurchaseMethod,
        partyName: supplier.name,
      });
      if (purchaseSyncRes.synced && purchaseSyncRes.entryNumber) {
        purchaseAccountingNote = ` وتم ترحيل القيد (${purchaseSyncRes.entryNumber})`;
      } else if (autoSyncAccounting && !purchaseSyncRes.synced && purchaseSyncRes.error) {
        pushToast("error", `تنبيه ربط محاسبي (توريد ${logEntry.referenceNumber}): ${purchaseSyncRes.error}`);
      }

      await recordAuditLog(
        "فاتورة توريد ومشتريات",
        `اعتماد فاتورة التوريد ${logEntry.referenceNumber} من المورد (${supplier.name}) بإجمالي ${totalInvoiceCost}${purchaseAccountingNote}`
      );
      pushToast(
        "success",
        `تم اعتماد فاتورة التوريد ${logEntry.referenceNumber} وتحديث المخزون${purchaseAccountingNote}.`
      );
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر تنفيذ فاتورة الشراء.");
    } finally {
      setIsSubmittingPurchase(false);
    }
  };

  const mapScannedDraftToPurchaseLines = (draft: ScannedInvoiceDraft): PurchaseLineDraft[] => {
    const defaultPurchaseUnit = sortUnitsForPurchase(pharmacyUnits)[0]?.name || "كرتون";
    return draft.items.map((it, idx) => {
      const cleanDesc = it.description.trim().toLowerCase();
      const matchedMed = medicines.find(
        (m) =>
          m.name.trim().toLowerCase() === cleanDesc ||
          (cleanDesc && m.name.trim().toLowerCase().includes(cleanDesc)) ||
          (m.barcode && m.barcode.trim().toLowerCase() === cleanDesc)
      );
      if (matchedMed) {
        return {
          tempId: `ocr-${Date.now()}-${idx}`,
          mode: "EXISTING",
          medicineId: matchedMed.id,
          name: matchedMed.name,
          barcode: matchedMed.barcode || "",
          category: matchedMed.category || "أخرى",
          unit: medUnitMap[matchedMed.id] || defaultPurchaseUnit,
          quantity: Math.max(1, Math.round(Number(it.quantity) || 1)),
          purchasePrice: Number(it.unitPrice) || matchedMed.purchase_price || 0,
          sellingPrice: matchedMed.selling_price || Math.round((Number(it.unitPrice) || 0) * 1.25),
          minQuantity: matchedMed.min_quantity || 10,
          expiryDate: matchedMed.expiry_date || "",
        };
      }
      return {
        tempId: `ocr-${Date.now()}-${idx}`,
        mode: "NEW",
        medicineId: "",
        name: it.description.trim() || "صنف جديد",
        barcode: "",
        category: categoriesList[0] || "أخرى",
        unit: defaultPurchaseUnit,
        quantity: Math.max(1, Math.round(Number(it.quantity) || 1)),
        purchasePrice: Number(it.unitPrice) || 0,
        sellingPrice: Number(((Number(it.unitPrice) || 0) * 1.25).toFixed(2)),
        minQuantity: 10,
        expiryDate: "",
      };
    });
  };

  const handleApplyScannedPurchaseToForm = (draft: ScannedInvoiceDraft) => {
    if (draft.vendorId) setSelectedSupplierId(draft.vendorId);
    if (draft.invoiceNumber) setPurchaseRefNumber(draft.invoiceNumber);
    if (draft.date) setPurchaseDate(draft.date);
    setPurchaseNotes(
      draft.notes
        ? `[قراءة بالكاميرا]: ${draft.notes}`
        : `فاتورة مشتريات مقروءة بالكاميرا (${draft.vendorName})`
    );
    setPurchaseLines(mapScannedDraftToPurchaseLines(draft));
    pushToast("info", "تم تعبئة بيانات الفاتورة المصورة في نموذج التوريد للمراجعة.");
  };

  const handleSaveScannedPharmacyPurchase = async (draft: ScannedInvoiceDraft) => {
    const matchedSupplier =
      availableSuppliers.find((s) => s.id === draft.vendorId) ||
      availableSuppliers.find((s) =>
        s.name.trim().toLowerCase().includes(draft.vendorName.trim().toLowerCase())
      );

    if (!matchedSupplier) {
      handleApplyScannedPurchaseToForm(draft);
      pushToast(
        "error",
        "يرجى اختيار المورد من القائمة ثم الضغط على اعتماد فاتورة الشراء."
      );
      return;
    }

    const linesToSave = mapScannedDraftToPurchaseLines(draft);
    const updatedMedMap = new Map<string, PharmacyMedicine>();
    const newlyCreatedMeds: PharmacyMedicine[] = [];
    const receiptLines: PurchaseLogEntry["lines"] = [];

    for (const line of linesToSave) {
      const qty = Math.max(1, Math.floor(Number(line.quantity) || 1));
      const unitPurchase = Math.max(0, Number(line.purchasePrice) || 0);
      const unitSelling = Math.max(0, Number(line.sellingPrice) || 0);

      if (line.mode === "EXISTING" && line.medicineId) {
        const existing =
          updatedMedMap.get(line.medicineId) ||
          medicines.find((m) => m.id === line.medicineId);
        if (!existing) continue;

        const baseUnit = medUnitMap[existing.id] || "باكت";
        const lineUnit = line.unit || baseUnit;
        const ratio = convertUnitQuantity(1, lineUnit, baseUnit, pharmacyUnits);
        const stockQtyToAdd = Math.max(1, Math.round(qty * ratio));
        const baseUnitPurchase =
          ratio > 0 ? Number((unitPurchase / ratio).toFixed(2)) : unitPurchase;

        const nextQty = existing.quantity + stockQtyToAdd;
        const { data, error } = await supabase
          .from("pharmacy_medicines")
          .update({
            quantity: nextQty,
            purchase_price: baseUnitPurchase,
          })
          .eq("id", existing.id)
          .eq("tenant_slug", activeSlug)
          .select()
          .single();

        if (error || !data) {
          throw new Error(error?.message || `تعذر توريد الصنف "${existing.name}"`);
        }

        updatedMedMap.set(existing.id, {
          ...existing,
          quantity: Number(data.quantity) || nextQty,
          purchase_price: Number(data.purchase_price) || baseUnitPurchase,
        });

        receiptLines.push({
          medicineName: `${existing.name} (${lineUnit})`,
          quantity: qty,
          purchasePrice: unitPurchase,
          lineTotal: qty * unitPurchase,
        });
      } else {
        const targetWhId = effectiveActiveWarehouse?.id || "";
        const newMedPayload = {
          tenant_slug: activeSlug,
          name: line.name.trim(),
          barcode: null,
          category: line.category.trim() || "أخرى",
          purchase_price: unitPurchase,
          selling_price: unitSelling,
          quantity: qty,
          min_quantity: 10,
          expiry_date: null,
        };

        let { data, error } = await supabase
          .from("pharmacy_medicines")
          .insert([targetWhId ? { ...newMedPayload, warehouse_id: targetWhId } : newMedPayload])
          .select()
          .single();

        if (
          error &&
          (String(error.code || "") === "42703" || /warehouse_id/i.test(error.message || ""))
        ) {
          const retryMed = await supabase
            .from("pharmacy_medicines")
            .insert([newMedPayload])
            .select()
            .single();
          data = retryMed.data;
          error = retryMed.error;
        }

        if (error || !data) {
          throw new Error(error?.message || `تعذر إضافة الصنف الجديد "${line.name}"`);
        }

        const createdId = String(data.id);
        if (targetWhId) {
          const nextWhMap = setPharmacyMedicineWarehouse(activeSlug, createdId, targetWhId);
          setMedWarehouseMap(nextWhMap);
        }

        const createdMed: PharmacyMedicine = {
          id: createdId,
          tenant_slug: activeSlug,
          name: String(data.name),
          barcode: null,
          category: data.category ? String(data.category) : "أخرى",
          purchase_price: Number(data.purchase_price) || unitPurchase,
          selling_price: Number(data.selling_price) || unitSelling,
          quantity: Number(data.quantity) || qty,
          min_quantity: 10,
          expiry_date: null,
          warehouse_id: targetWhId || null,
          created_at: data.created_at,
        };

        const chosenUnit = line.unit || sortUnitsForPurchase(pharmacyUnits)[0]?.name || "كرتون";
        persistMedicineUnit(createdMed.id, chosenUnit);
        newlyCreatedMeds.push(createdMed);
        receiptLines.push({
          medicineName: `${createdMed.name} (${chosenUnit})`,
          quantity: qty,
          purchasePrice: unitPurchase,
          lineTotal: qty * unitPurchase,
        });
      }
    }

    const totalInvoiceCost = receiptLines.reduce((s, l) => s + l.lineTotal, 0);
    const dbSupplier = suppliers.find((s) => s.id === matchedSupplier.id);
    if (dbSupplier && purchasePaymentMethod === "CREDIT") {
      const nextBalance = (Number(dbSupplier.balance) || 0) + totalInvoiceCost;
      const { error: supErr } = await supabase
        .from("pharmacy_suppliers")
        .update({ balance: nextBalance })
        .eq("id", dbSupplier.id)
        .eq("tenant_slug", activeSlug);

      if (!supErr) {
        setSuppliers((prev) =>
          prev.map((s) => (s.id === dbSupplier.id ? { ...s, balance: nextBalance } : s))
        );
      }
    }

    setMedicines((prev) => [
      ...newlyCreatedMeds,
      ...prev.map((m) => updatedMedMap.get(m.id) || m),
    ]);

    const refNum = draft.invoiceNumber.trim() || `PO-${Date.now().toString().slice(-6)}`;
    const invDate = draft.date || new Date().toISOString().slice(0, 10);
    const logEntry: PurchaseLogEntry = {
      id: `${Date.now()}`,
      referenceNumber: refNum,
      date: invDate,
      supplierId: matchedSupplier.id,
      supplierName: matchedSupplier.name,
      branchId: effectiveActiveBranchId,
      itemsCount: receiptLines.length,
      totalUnits: receiptLines.reduce((s, l) => s + l.quantity, 0),
      totalCost: totalInvoiceCost,
      notes: draft.notes ? `[كاميرا OCR] ${draft.notes}` : "تم التوريد عبر قراءة الفاتورة بالكاميرا",
      lines: receiptLines,
      createdAt: new Date().toISOString(),
    };

    setPurchaseLogs((prev) => [logEntry, ...prev]);

    await syncPharmacyOperationToGeneralLedger({
      type: "PURCHASE",
      referenceNumber: refNum,
      amount: totalInvoiceCost,
      date: invDate,
      paymentMethod: purchasePaymentMethod,
      partyName: matchedSupplier.name,
    });

    await recordAuditLog(
      "فاتورة توريد بالكاميرا (OCR)",
      `حفظ فاتورة مشتريات بالكاميرا ${refNum} من المورد (${matchedSupplier.name}) بإجمالي ${totalInvoiceCost}`
    );
    pushToast("success", `تم حفظ فاتورة المشتريات ${refNum} وتحديث المخزون بنجاح.`);
  };

  // ============================================================
  // Customers CRUD (pharmacy_customers)
  // ============================================================

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) => {
      const localMatches =
        c.name.toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.address || "").toLowerCase().includes(q);
      if (cloudCustomerSearchIds !== null) {
        return cloudCustomerSearchIds.has(c.id) || localMatches;
      }
      return localMatches;
    });
  }, [customers, customerSearch, cloudCustomerSearchIds]);

  const openCustomerModal = (cust?: PharmacyCustomer) => {
    if (cust) {
      const localEntry = getLocalCustomerCreditMap()[cust.id];
      setCustomerForm({
        id: cust.id,
        name: cust.name,
        phone: cust.phone || "",
        address: cust.address || "",
        balance: String(cust.balance ?? 0),
        credit_limit: String(cust.credit_limit ?? localEntry?.credit_limit ?? 0),
        credit_hold: Boolean(cust.credit_hold ?? localEntry?.credit_hold ?? false),
      });
    } else {
      setCustomerForm({ name: "", phone: "", address: "", balance: "0", credit_limit: "0", credit_hold: false });
    }
    setIsCustomerModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = customerForm.name.trim();
    if (!cleanName) {
      pushToast("error", "اسم العميل مطلوب.");
      return;
    }

    if (!customerForm.id) {
      const canDeductCustomerPoints = await deductPoints(
        activeSlug,
        FUE_POINTS_COST.ADD_CUSTOMER,
        "إضافة عميل"
      );
      if (!canDeductCustomerPoints) {
        pushToast("error", INSUFFICIENT_POINTS_MESSAGE);
        return;
      }
    }

    const parsedLimit = Math.max(0, Number(customerForm.credit_limit) || 0);
    const parsedHold = Boolean(customerForm.credit_hold);

    const basePayload = {
      tenant_slug: activeSlug,
      name: cleanName,
      phone: customerForm.phone.trim() || null,
      address: customerForm.address.trim() || null,
      balance: Number(customerForm.balance) || 0,
    };
    const payload = {
      ...basePayload,
      credit_limit: parsedLimit,
      credit_hold: parsedHold,
    };

    setIsSavingCustomer(true);
    try {
      if (!pharmacyOfflineSync.isOnline()) {
        if (customerForm.id) {
          saveLocalCustomerCredit(customerForm.id, parsedLimit, parsedHold);
          await pharmacyOfflineSync.enqueueMutation({
            tenant_slug: activeSlug,
            table: "pharmacy_customers",
            operation: "UPDATE",
            matchId: customerForm.id,
            payload: basePayload,
          });
          setCustomers((prev) => prev.map((c) => (c.id === customerForm.id ? { ...c, ...payload } : c)));
        } else {
          const offlineId = `offline-cust-${Date.now()}`;
          saveLocalCustomerCredit(offlineId, parsedLimit, parsedHold);
          await pharmacyOfflineSync.enqueueMutation({
            tenant_slug: activeSlug,
            table: "pharmacy_customers",
            operation: "INSERT",
            payload: basePayload,
          });
          setCustomers((prev) => [{ id: offlineId, ...payload, created_at: new Date().toISOString() }, ...prev]);
        }
        setIsCustomerModalOpen(false);
        pushToast("info", "حفظ دون اتصال: تم حفظ العميل محلياً وسيُزامن تلقائياً عند الاتصال.");
        return;
      }

      if (customerForm.id) {
        let { data, error } = await supabase
          .from("pharmacy_customers")
          .update(payload)
          .eq("id", customerForm.id)
          .eq("tenant_slug", activeSlug)
          .select()
          .single();

        if (error && (String(error.code || "") === "42703" || String(error.code || "") === "PGRST204" || /credit_limit|credit_hold/i.test(error.message || ""))) {
          const retry = await supabase
            .from("pharmacy_customers")
            .update(basePayload)
            .eq("id", customerForm.id)
            .eq("tenant_slug", activeSlug)
            .select()
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error || !data) throw new Error(error?.message || "فشل تحديث بيانات العميل.");

        saveLocalCustomerCredit(String(data.id), parsedLimit, parsedHold);

        const updated: PharmacyCustomer = {
          id: String(data.id),
          tenant_slug: activeSlug,
          name: String(data.name),
          phone: data.phone ? String(data.phone) : null,
          address: data.address ? String(data.address) : null,
          balance: Number(data.balance) || 0,
          credit_limit: Number(data.credit_limit ?? parsedLimit) || 0,
          credit_hold: Boolean(data.credit_hold ?? parsedHold),
          created_at: data.created_at,
        };
        setCustomers((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        await recordAuditLog("تعديل عميل", `تعديل بيانات العميل "${updated.name}"`);
        pushToast("success", `تم تحديث بيانات العميل "${updated.name}".`);
      } else {
        let { data, error } = await supabase
          .from("pharmacy_customers")
          .insert([payload])
          .select()
          .single();

        if (error && (String(error.code || "") === "42703" || String(error.code || "") === "PGRST204" || /credit_limit|credit_hold/i.test(error.message || ""))) {
          const retry = await supabase
            .from("pharmacy_customers")
            .insert([basePayload])
            .select()
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error || !data) throw new Error(error?.message || "فشل إضافة العميل.");

        saveLocalCustomerCredit(String(data.id), parsedLimit, parsedHold);

        const created: PharmacyCustomer = {
          id: String(data.id),
          tenant_slug: activeSlug,
          name: String(data.name),
          phone: data.phone ? String(data.phone) : null,
          address: data.address ? String(data.address) : null,
          balance: Number(data.balance) || 0,
          credit_limit: Number(data.credit_limit ?? parsedLimit) || 0,
          credit_hold: Boolean(data.credit_hold ?? parsedHold),
          created_at: data.created_at,
        };
        setCustomers((prev) => [created, ...prev]);
        await recordAuditLog("إضافة عميل", `تسجيل عميل جديد "${created.name}"`);
        pushToast("success", `تم تسجيل العميل "${created.name}" بنجاح.`);
      }
      setIsCustomerModalOpen(false);
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر حفظ بيانات العميل.");
    } finally {
      setIsSavingCustomer(false);
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    const target = customers.find((c) => c.id === id);
    try {
      const { error } = await supabase
        .from("pharmacy_customers")
        .delete()
        .eq("id", id)
        .eq("tenant_slug", activeSlug);

      if (error) throw new Error(error.message || "تعذر حذف العميل.");
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      setConfirmDeleteCustomerId(null);
      await recordAuditLog("حذف عميل", `حذف سجل العميل "${target?.name || id}"`);
      pushToast("success", "تم حذف العميل.");
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر حذف العميل.");
    }
  };

  // ============================================================
  // Suppliers CRUD (pharmacy_suppliers)
  // ============================================================

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) => {
      const localMatches =
        s.name.toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q) ||
        (s.address || "").toLowerCase().includes(q);
      if (cloudSupplierSearchIds !== null) {
        return cloudSupplierSearchIds.has(s.id) || localMatches;
      }
      return localMatches;
    });
  }, [suppliers, supplierSearch, cloudSupplierSearchIds]);

  const openSupplierModal = (sup?: PharmacySupplier) => {
    if (sup) {
      setSupplierForm({
        id: sup.id,
        name: sup.name,
        phone: sup.phone || "",
        address: sup.address || "",
        balance: String(sup.balance ?? 0),
      });
    } else {
      setSupplierForm({ name: "", phone: "", address: "", balance: "0" });
    }
    setIsSupplierModalOpen(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = supplierForm.name.trim();
    if (!cleanName) {
      pushToast("error", "اسم المورد / شركة التوريد مطلوب.");
      return;
    }

    if (!supplierForm.id) {
      const canDeductSupplierPoints = await deductPoints(
        activeSlug,
        FUE_POINTS_COST.ADD_SUPPLIER,
        "إضافة مورد"
      );
      if (!canDeductSupplierPoints) {
        pushToast("error", INSUFFICIENT_POINTS_MESSAGE);
        return;
      }
    }

    const payload = {
      tenant_slug: activeSlug,
      name: cleanName,
      phone: supplierForm.phone.trim() || null,
      address: supplierForm.address.trim() || null,
      balance: Number(supplierForm.balance) || 0,
    };

    setIsSavingSupplier(true);
    try {
      if (!pharmacyOfflineSync.isOnline()) {
        if (supplierForm.id) {
          await pharmacyOfflineSync.enqueueMutation({
            tenant_slug: activeSlug,
            table: "pharmacy_suppliers",
            operation: "UPDATE",
            matchId: supplierForm.id,
            payload,
          });
          setSuppliers((prev) => prev.map((s) => (s.id === supplierForm.id ? { ...s, ...payload } : s)));
        } else {
          await pharmacyOfflineSync.enqueueMutation({
            tenant_slug: activeSlug,
            table: "pharmacy_suppliers",
            operation: "INSERT",
            payload,
          });
          const offlineSup: PharmacySupplier = {
            id: `offline-sup-${Date.now()}`,
            ...payload,
            created_at: new Date().toISOString(),
          };
          setSuppliers((prev) => [offlineSup, ...prev]);
          setSelectedSupplierId(offlineSup.id);
        }
        setIsSupplierModalOpen(false);
        pushToast("info", "حفظ دون اتصال: تم حفظ المورد محلياً وسيُزامن تلقائياً عند الاتصال.");
        return;
      }

      if (supplierForm.id) {
        const { data, error } = await supabase
          .from("pharmacy_suppliers")
          .update(payload)
          .eq("id", supplierForm.id)
          .eq("tenant_slug", activeSlug)
          .select()
          .single();

        if (error || !data) throw new Error(error?.message || "فشل تحديث بيانات المورد.");

        const updated: PharmacySupplier = {
          id: String(data.id),
          tenant_slug: activeSlug,
          name: String(data.name),
          phone: data.phone ? String(data.phone) : null,
          address: data.address ? String(data.address) : null,
          balance: Number(data.balance) || 0,
          created_at: data.created_at,
        };
        setSuppliers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        await recordAuditLog("تعديل مورد", `تعديل بيانات المورد "${updated.name}"`);
        pushToast("success", `تم تحديث بيانات المورد "${updated.name}".`);
      } else {
        const { data, error } = await supabase
          .from("pharmacy_suppliers")
          .insert([payload])
          .select()
          .single();

        if (error || !data) throw new Error(error?.message || "فشل إضافة المورد.");

        const created: PharmacySupplier = {
          id: String(data.id),
          tenant_slug: activeSlug,
          name: String(data.name),
          phone: data.phone ? String(data.phone) : null,
          address: data.address ? String(data.address) : null,
          balance: Number(data.balance) || 0,
          created_at: data.created_at,
        };
        setSuppliers((prev) => [created, ...prev]);
        setSelectedSupplierId(created.id);
        await recordAuditLog("إضافة مورد", `تسجيل شركة/مورد جديد "${created.name}"`);
        pushToast("success", `تم تسجيل المورد "${created.name}" بنجاح.`);
      }
      setIsSupplierModalOpen(false);
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر حفظ بيانات المورد.");
    } finally {
      setIsSavingSupplier(false);
    }
  };

  const handleDeleteSupplier = async (id: string) => {
    const target = suppliers.find((s) => s.id === id);
    try {
      const { error } = await supabase
        .from("pharmacy_suppliers")
        .delete()
        .eq("id", id)
        .eq("tenant_slug", activeSlug);

      if (error) throw new Error(error.message || "تعذر حذف المورد.");
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      setConfirmDeleteSupplierId(null);
      await recordAuditLog("حذف مورد", `حذف سجل المورد "${target?.name || id}"`);
      pushToast("success", "تم حذف المورد.");
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر حذف المورد.");
    }
  };

  // ============================================================
  // Vouchers Logic (pharmacy_vouchers + Balance Deduction)
  // ============================================================

  const openVoucherForParty = (type: VoucherType, partyId: string, partyName: string) => {
    setVoucherType(type);
    setVoucherPartyId(partyId);
    setVoucherPartyName(partyName);
    setActiveTab("VOUCHERS");
  };

  const handleSubmitVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(voucherAmount) || 0;
    if (numericAmount <= 0) {
      pushToast("error", "يجب أن يكون مبلغ السند أكبر من صفر.");
      return;
    }

    const matchedParty =
      voucherType === "RECEIPT"
        ? customers.find((c) => c.id === voucherPartyId)
        : suppliers.find((s) => s.id === voucherPartyId);

    const resolvedPartyName = matchedParty?.name || voucherPartyName.trim();
    if (!resolvedPartyName) {
      pushToast("error", "يرجى اختيار الطرف أو كتابة اسم المستفيد/الدافع.");
      return;
    }

    setIsSubmittingVoucher(true);
    const paymentMethodLabel = PAYMENT_METHOD_LABELS[voucherPaymentMethod] || "نقدي";
    const rawVoucherNotes = voucherNotes.trim();
    const notesWithMethod = rawVoucherNotes
      ? `${rawVoucherNotes} (طريقة الدفع: ${paymentMethodLabel})`
      : `طريقة الدفع: ${paymentMethodLabel}`;
    const voucherRowPayload = {
      tenant_slug: activeSlug,
      voucher_type: voucherType,
      voucher_date: voucherDate || new Date().toISOString().slice(0, 10),
      amount: numericAmount,
      party_name: resolvedPartyName,
      party_id: matchedParty?.id || null,
      branch_id: effectiveActiveBranchId,
      notes: notesWithMethod,
    };

    try {
      if (!pharmacyOfflineSync.isOnline()) {
        await pharmacyOfflineSync.enqueueMutation({
          tenant_slug: activeSlug,
          table: "pharmacy_vouchers",
          operation: "INSERT",
          payload: voucherRowPayload,
        });
        if (matchedParty) {
          const nextBalance = Math.max(0, (Number(matchedParty.balance) || 0) - numericAmount);
          await pharmacyOfflineSync.enqueueMutation({
            tenant_slug: activeSlug,
            table: voucherType === "RECEIPT" ? "pharmacy_customers" : "pharmacy_suppliers",
            operation: "UPDATE",
            matchId: matchedParty.id,
            payload: { balance: nextBalance },
          });
          if (voucherType === "RECEIPT") {
            setCustomers((prev) => prev.map((c) => (c.id === matchedParty.id ? { ...c, balance: nextBalance } : c)));
          } else {
            setSuppliers((prev) => prev.map((s) => (s.id === matchedParty.id ? { ...s, balance: nextBalance } : s)));
          }
        }
        setVouchers((prev) => [
          { id: `offline-vch-${Date.now()}`, ...voucherRowPayload, created_at: new Date().toISOString() },
          ...prev,
        ]);
        setVoucherAmount("");
        setVoucherNotes("");
        setVoucherPartyId("");
        setVoucherPartyName("");
        pushToast("info", "حفظ دون اتصال: تم حفظ السند محلياً وتحديث الرصيد وسيُزامن عند عودة الإنترنت.");
        return;
      }

      let { data, error } = await supabase
        .from("pharmacy_vouchers")
        .insert([voucherRowPayload])
        .select()
        .single();

      if (error && (String(error.code || "") === "42703" || /branch_id/i.test(error.message || ""))) {
        const { branch_id: _omitBranch, ...voucherWithoutBranch } = voucherRowPayload;
        const retryVoucher = await supabase
          .from("pharmacy_vouchers")
          .insert([voucherWithoutBranch])
          .select()
          .single();
        data = retryVoucher.data;
        error = retryVoucher.error;
      }

      if (error || !data) throw new Error(error?.message || "تعذر حفظ السند في قاعدة البيانات.");

      // Phase 3 Business Logic: Reduce Customer or Supplier Balance
      if (voucherType === "RECEIPT" && matchedParty) {
        const nextBalance = Math.max(0, (Number(matchedParty.balance) || 0) - numericAmount);
        const { error: custErr } = await supabase
          .from("pharmacy_customers")
          .update({ balance: nextBalance })
          .eq("id", matchedParty.id)
          .eq("tenant_slug", activeSlug);

        if (!custErr) {
          setCustomers((prev) =>
            prev.map((c) => (c.id === matchedParty.id ? { ...c, balance: nextBalance } : c))
          );
        }
      } else if (voucherType === "PAYMENT" && matchedParty) {
        const nextBalance = Math.max(0, (Number(matchedParty.balance) || 0) - numericAmount);
        const { error: supErr } = await supabase
          .from("pharmacy_suppliers")
          .update({ balance: nextBalance })
          .eq("id", matchedParty.id)
          .eq("tenant_slug", activeSlug);

        if (!supErr) {
          setSuppliers((prev) =>
            prev.map((s) => (s.id === matchedParty.id ? { ...s, balance: nextBalance } : s))
          );
        }
      }

      const createdVoucher: PharmacyVoucher = {
        id: String(data.id),
        tenant_slug: activeSlug,
        voucher_type: voucherType,
        voucher_date: String(data.voucher_date || voucherDate),
        amount: Number(data.amount) || numericAmount,
        party_name: resolvedPartyName,
        party_id: matchedParty?.id || null,
        branch_id: data.branch_id ? String(data.branch_id) : effectiveActiveBranchId,
        notes: data.notes ? String(data.notes) : null,
        created_at: data.created_at,
      };

      const nextVchBranches = { ...voucherBranchMap, [createdVoucher.id]: effectiveActiveBranchId };
      setVoucherBranchMap(nextVchBranches);
      try {
        localStorage.setItem(`medo_pharmacy_voucher_branches_${activeSlug}`, JSON.stringify(nextVchBranches));
      } catch {
        // ignore
      }
      setVouchers((prev) => [createdVoucher, ...prev]);
      setVoucherAmount("");
      setVoucherPaymentMethod("CASH");
      setVoucherNotes("");
      setVoucherPartyId("");
      setVoucherPartyName("");

      if (autoSyncAccounting) {
        const voucherSyncRes = await syncPharmacyVoucherToAccounting({
          tenantSlug: activeSlug,
          voucherType,
          amount: numericAmount,
          partyName: resolvedPartyName,
          date: createdVoucher.voucher_date,
          notes: createdVoucher.notes || undefined,
          currency: selectedCurrency,
        });
        if (!voucherSyncRes.synced && voucherSyncRes.error) {
          pushToast("error", `تنبيه ربط محاسبي (سند): ${voucherSyncRes.error}`);
        }
      }

      await recordAuditLog(
        voucherType === "RECEIPT" ? "إصدار سند قبض" : "إصدار سند صرف",
        `${voucherType === "RECEIPT" ? "قبض من" : "صرف إلى"} (${resolvedPartyName}) بمبلغ ${numericAmount}`
      );
      pushToast(
        "success",
        `تم إصدار ${voucherType === "RECEIPT" ? "سند القبض" : "سند الصرف"} وتحديث الرصيد بنجاح.`
      );
    } catch (err: any) {
      pushToast("error", err?.message || "حدث خطأ أثناء حفظ السند.");
    } finally {
      setIsSubmittingVoucher(false);
    }
  };

  const handleDeleteVoucher = async (id: string) => {
    const target = vouchers.find((v) => v.id === id);
    try {
      const { error } = await supabase
        .from("pharmacy_vouchers")
        .delete()
        .eq("id", id)
        .eq("tenant_slug", activeSlug);

      if (error) throw new Error(error.message || "تعذر حذف السند.");
      setVouchers((prev) => prev.filter((v) => v.id !== id));
      setConfirmDeleteVoucherId(null);
      await recordAuditLog("حذف سند", `حذف سند (${target?.party_name || id}) بمبلغ ${target?.amount || 0}`);
      pushToast("success", "تم حذف السند.");
    } catch (err: any) {
      pushToast("error", err?.message || "تعذر حذف السند.");
    }
  };

  const filteredPurchaseLogs = useMemo(() => {
    const q = purchaseSearch.trim().toLowerCase();
    if (!q) return branchScopedPurchaseLogs;
    const range = parseAmountRangeQuery(q);
    return branchScopedPurchaseLogs.filter((log) => {
      if (range) {
        const total = Number(log.totalCost) || 0;
        return total >= range.min && total <= range.max;
      }
      const lineNames = (log.lines || []).map((l) => l.medicineName || "").join(" ").toLowerCase();
      return (
        (log.referenceNumber || "").toLowerCase().includes(q) ||
        (log.supplierName || "").toLowerCase().includes(q) ||
        (log.date || "").toLowerCase().includes(q) ||
        (log.notes || "").toLowerCase().includes(q) ||
        String(log.totalCost).toLowerCase().includes(q) ||
        String(log.itemsCount).includes(q) ||
        lineNames.includes(q)
      );
    });
  }, [branchScopedPurchaseLogs, purchaseSearch]);

  const filteredVouchers = useMemo(() => {
    const q = voucherSearch.trim().toLowerCase();
    const range = q ? parseAmountRangeQuery(q) : null;
    return branchScopedVouchers.filter((v) => {
      if (voucherFilterType !== "ALL" && v.voucher_type !== voucherFilterType) return false;
      if (!q) return true;
      if (range) {
        const amt = Number(v.amount) || 0;
        return amt >= range.min && amt <= range.max;
      }
      const typeLabel = v.voucher_type === "RECEIPT" ? "سند قبض إيراد" : "سند صرف مصروف";
      const methodLabel = extractPaymentMethodFromNotes(v.notes).toLowerCase();
      return (
        v.id.toLowerCase().includes(q) ||
        v.party_name.toLowerCase().includes(q) ||
        (v.notes || "").toLowerCase().includes(q) ||
        v.voucher_date.toLowerCase().includes(q) ||
        typeLabel.includes(q) ||
        methodLabel.includes(q) ||
        String(v.amount).toLowerCase().includes(q)
      );
    });
  }, [branchScopedVouchers, voucherFilterType, voucherSearch]);

  // ============================================================
  // Invoices & Sales Return Logic
  // ============================================================

  const filteredInvoices = useMemo(() => {
    const q = invoiceSearch.trim().toLowerCase();
    const range = q ? parseAmountRangeQuery(q) : null;
    return branchScopedSales.filter((s) => {
      const status = s.status === "RETURNED" ? "RETURNED" : "COMPLETED";
      if (invoiceStatusFilter !== "ALL" && status !== invoiceStatusFilter) return false;
      if (!q) return true;
      if (range) {
        const total = Number(s.total_amount) || 0;
        return total >= range.min && total <= range.max;
      }
      const payLabel = (PAYMENT_METHOD_LABELS[(s.payment_method || "").toUpperCase()] || s.payment_method || "").toLowerCase();
      const statusLabel = status === "RETURNED" ? "مرتجع مرتجعة" : "مكتمل مكتملة";
      const itemNames = (s.items || []).map((it) => it.medicine_name || "").join(" ").toLowerCase();
      return (
        s.invoice_number.toLowerCase().includes(q) ||
        (s.customer_name || "عميل نقدي").toLowerCase().includes(q) ||
        (s.created_at || "").toLowerCase().includes(q) ||
        formatDateTime(s.created_at).toLowerCase().includes(q) ||
        payLabel.includes(q) ||
        statusLabel.includes(q) ||
        String(s.total_amount).toLowerCase().includes(q) ||
        String(s.discount).toLowerCase().includes(q) ||
        itemNames.includes(q)
      );
    });
  }, [branchScopedSales, invoiceSearch, invoiceStatusFilter]);

  const handleReturnInvoice = async (sale: PharmacySale) => {
    if (sale.status === "RETURNED") {
      pushToast("info", "هذه الفاتورة تم إرجاعها مسبقاً.");
      return;
    }

    setReturningSaleId(sale.id);
    try {
      // 1. Mark Invoice as RETURNED in pharmacy_sales (Strictly Tenant-Scoped)
      const { error: saleUpdateErr } = await supabase
        .from("pharmacy_sales")
        .update({ status: "RETURNED" })
        .eq("id", sale.id)
        .eq("tenant_slug", activeSlug);

      if (saleUpdateErr) {
        throw new Error(`تعذر تحديث حالة الفاتورة: ${saleUpdateErr.message}`);
      }

      // 2. Restore each sold medicine's quantity back to pharmacy_medicines
      const restoredUpdates = new Map<string, number>();
      for (const item of sale.items || []) {
        const med = medicines.find((m) => m.id === item.medicine_id);
        if (!med) continue;
        const nextQty = (restoredUpdates.get(med.id) ?? med.quantity) + item.quantity;
        restoredUpdates.set(med.id, nextQty);

        const { error: medErr } = await supabase
          .from("pharmacy_medicines")
          .update({ quantity: nextQty })
          .eq("id", med.id)
          .eq("tenant_slug", activeSlug);

        if (medErr) {
          throw new Error(`تعذر إرجاع كمية "${med.name}" إلى المخزون: ${medErr.message}`);
        }
      }

      // 3. If Credit Sale with linked customer, deduct invoice total from customer's balance
      if (sale.payment_method === "CREDIT" && sale.customer_id) {
        const customer = customers.find((c) => c.id === sale.customer_id);
        if (customer) {
          const nextBalance = Math.max(0, (Number(customer.balance) || 0) - (Number(sale.total_amount) || 0));
          const { error: custErr } = await supabase
            .from("pharmacy_customers")
            .update({ balance: nextBalance })
            .eq("id", customer.id)
            .eq("tenant_slug", activeSlug);

          if (!custErr) {
            setCustomers((prev) =>
              prev.map((c) => (c.id === customer.id ? { ...c, balance: nextBalance } : c))
            );
          }
        }
      }

      setMedicines((prev) =>
        prev.map((m) => (restoredUpdates.has(m.id) ? { ...m, quantity: restoredUpdates.get(m.id)! } : m))
      );
      setSales((prev) => prev.map((s) => (s.id === sale.id ? { ...s, status: "RETURNED" } : s)));
      setConfirmReturnSaleId(null);

      if (autoSyncAccounting) {
        await syncPharmacyReturnToAccounting({
          tenantSlug: activeSlug,
          invoiceNumber: sale.invoice_number,
          totalAmount: Number(sale.total_amount) || 0,
          paymentMethod: sale.payment_method,
          customerName: sale.customer_name || "عميل نقدي",
          currency: selectedCurrency,
        });
      }

      await recordAuditLog(
        "مرتجع مبيعات",
        `إرجاع الفاتورة ${sale.invoice_number} وإعادة ${(sale.items || []).length} صنف للمخزون`
      );
      pushToast("success", `تم اعتماد مرتجع الفاتورة ${sale.invoice_number} وإعادة الكميات للمخزون.`);
    } catch (err: any) {
      pushToast("error", err?.message || "حدث خطأ أثناء تنفيذ مرتجع المبيعات.");
    } finally {
      setReturningSaleId(null);
    }
  };

  // ============================================================
  // Settings Logic (pharmacy_settings)
  // ============================================================

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = settings.pharmacy_name.trim();
    if (!cleanName) {
      pushToast("error", "اسم المنشأة مطلوب.");
      return;
    }

    setIsSavingSettings(true);
    try {
      const payload = {
        tenant_slug: activeSlug,
        pharmacy_name: cleanName,
        logo_url: settings.logo_url.trim() || null,
        tax_number: settings.tax_number.trim() || null,
        phone: settings.phone.trim() || null,
        address: settings.address.trim() || null,
        currency: settings.currency,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("pharmacy_settings")
        .upsert(payload, { onConflict: "tenant_slug" })
        .select()
        .single();

      if (error || !data) throw new Error(error?.message || "تعذر حفظ الإعدادات.");

      setSettings((prev) => ({
        ...prev,
        id: String(data.id),
        pharmacy_name: String(data.pharmacy_name),
        logo_url: data.logo_url ? String(data.logo_url) : "",
        tax_number: data.tax_number ? String(data.tax_number) : "",
        phone: data.phone ? String(data.phone) : "",
        address: data.address ? String(data.address) : "",
        currency: (data.currency || prev.currency) as CurrencyCode,
        updated_at: data.updated_at,
      }));
      setSelectedCurrency(settings.currency);

      await recordAuditLog("تحديث الإعدادات", `تحديث بيانات المنشأة (${cleanName}) وعملة النظام (${settings.currency})`);
      pushToast("success", "تم حفظ إعدادات المنشأة بنجاح.");
    } catch (err: any) {
      pushToast("error", err?.message || "حدث خطأ أثناء حفظ الإعدادات.");
    } finally {
      setIsSavingSettings(false);
    }
  };

  // ============================================================
  // Work Order Helpers: Accounting Sync, Backup/Import, Staff Users, Share/PDF
  // ============================================================

  const loadLinkedJournals = useCallback(async () => {
    setIsLoadingLinkedJournals(true);
    const { entries, error } = await fetchPharmacyLinkedJournalEntries(activeSlug);
    if (!error) {
      setLinkedJournalEntries(entries);
    }
    setIsLoadingLinkedJournals(false);
  }, [activeSlug]);

  useEffect(() => {
    if (activeTab === "SETTINGS" || activeTab === "REPORTS") {
      loadLinkedJournals();
    }
  }, [activeTab, loadLinkedJournals]);

  const syncPharmacyOperationToGeneralLedger = async (params: {
    type: "SALE" | "PURCHASE";
    referenceNumber: string;
    amount: number;
    date?: string;
    paymentMethod: string;
    partyName: string;
    cogsAmount?: number;
    discount?: number;
  }) => {
    if (!autoSyncAccounting || !pharmacyOfflineSync.isOnline()) {
      return { synced: false as const };
    }
    try {
      const res =
        params.type === "SALE"
          ? await syncPharmacySaleToAccounting({
              tenantSlug: activeSlug,
              invoiceNumber: params.referenceNumber,
              totalAmount: params.amount,
              cogsAmount: params.cogsAmount,
              discount: params.discount ?? 0,
              paymentMethod: params.paymentMethod,
              customerName: params.partyName,
              currency: selectedCurrency,
            })
          : await syncPharmacyPurchaseToAccounting({
              tenantSlug: activeSlug,
              referenceNumber: params.referenceNumber,
              totalCost: params.amount,
              supplierName: params.partyName,
              paymentMethod: params.paymentMethod,
              date: params.date || new Date().toISOString().slice(0, 10),
              currency: selectedCurrency,
            });
      if (res.synced) {
        await loadLinkedJournals();
      }
      return res;
    } catch (err: any) {
      return { synced: false as const, error: err?.message || "تعذر الترحيل المحاسبي" };
    }
  };

  const handleToggleAutoSyncAccounting = () => {
    const next = !autoSyncAccounting;
    setAutoSyncAccounting(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(`medo_pharmacy_auto_accounting_${activeSlug}`, String(next));
      } catch {
        // Ignore storage error
      }
    }
    pushToast(
      "info",
      next
        ? "تم تفعيل الربط المحاسبي الآلي مع الصندوق ودفتر اليومية العام."
        : "تم إيقاف الترحيل المحاسبي الآلي مؤقتاً."
    );
  };

  const handleCopyShareText = async (text: string, label = "النص") => {
    const ok = await copyTextToClipboard(text);
    if (ok) pushToast("success", `تم نسخ ${label} للحافظة بنجاح.`);
    else pushToast("error", "تعذر النسخ التلقائي للحافظة.");
  };

  const handleExportFullBackupJSON = () => {
    const backupPayload = {
      exportedAt: new Date().toISOString(),
      tenant_slug: activeSlug,
      settings,
      medicines,
      customers,
      suppliers,
      sales,
      vouchers,
      purchaseLogs,
    };
    downloadJsonFile(
      `pharmacy_backup_${activeSlug}_${new Date().toISOString().slice(0, 10)}.json`,
      backupPayload
    );
    pushToast("success", "تم تحميل النسخة الاحتياطية الكاملة (JSON) بنجاح.");
  };

  const handleExportBackupBADR = async () => {
    if (isExportingBadr) return;
    setIsExportingBadr(true);
    try {
      const res = await exportBackupBADR(
        "pro_trader",
        activeSlug,
        effectiveActiveBranchId || undefined
      );
      if (res.success) {
        const warnNote =
          res.warnings && res.warnings.length > 0
            ? ` (مع ${res.warnings.length} تنبيه)`
            : "";
        pushToast("success", `تم تصدير ${res.filename || ".BADR"}${warnNote}`);
      } else {
        pushToast("error", res.error || "تعذر تصدير النسخة الاحتياطية BADR.");
      }
    } catch (err: any) {
      pushToast("error", err?.message || "حدث خطأ غير متوقع أثناء تصدير نسخة BADR.");
    } finally {
      setIsExportingBadr(false);
    }
  };

  const handleExportFullBackupExcel = () => {
    exportMultiSheetExcelBackup(
      `pharmacy_full_data_${activeSlug}_${new Date().toISOString().slice(0, 10)}.xlsx`,
      [
        {
          name: "المخزون",
          rows: medicines.map((m) => ({
            "اسم الصنف": m.name,
            "الباركود": m.barcode || "",
            "التصنيف": m.category || "",
            "سعر الشراء": m.purchase_price,
            "سعر البيع": m.selling_price,
            "الكمية": m.quantity,
            "حد التنبيه": m.min_quantity,
            "الصلاحية": m.expiry_date || "",
          })),
        },
        {
          name: "العملاء",
          rows: customers.map((c) => ({
            "اسم العميل": c.name,
            "الهاتف": c.phone || "",
            "العنوان": c.address || "",
            "الرصيد": c.balance,
          })),
        },
        {
          name: "الموردين",
          rows: suppliers.map((s) => ({
            "اسم المورد": s.name,
            "الهاتف": s.phone || "",
            "العنوان": s.address || "",
            "الرصيد المستحق": s.balance,
          })),
        },
        {
          name: "المبيعات",
          rows: sales.map((s) => ({
            "رقم الفاتورة": s.invoice_number,
            "التاريخ": formatDateTime(s.created_at),
            "العميل": s.customer_name || "عميل نقدي",
            "طريقة الدفع": PAYMENT_METHOD_LABELS[s.payment_method] || s.payment_method,
            "الخصم": s.discount,
            "الصافي": s.total_amount,
            "الحالة": s.status === "RETURNED" ? "مرتجع" : "مكتملة",
          })),
        },
        {
          name: "السندات",
          rows: vouchers.map((v) => ({
            "النوع": v.voucher_type === "RECEIPT" ? "سند قبض" : "سند صرف",
            "التاريخ": v.voucher_date,
            "الطرف": v.party_name,
            "المبلغ": v.amount,
            "البيان": v.notes || "",
          })),
        },
      ]
    );
    pushToast("success", "تم تصدير كتاب Excel الشامل لبيانات المنشأة.");
  };

  const handleOpenPartyStatement = (
    partyType: "CUSTOMER" | "SUPPLIER",
    partyId: string,
    detailed = false
  ) => {
    setIsDetailedStatement(detailed);
    if (partyType === "CUSTOMER") {
      const cust = customers.find((c) => c.id === partyId);
      if (!cust) {
        pushToast("error", "تعذر العثور على سجل العميل.");
        return;
      }
      setViewingPartyStatement(buildCustomerStatement(cust, sales, vouchers));
    } else {
      const sup = availableSuppliers.find((s) => s.id === partyId);
      if (!sup) {
        pushToast("error", "تعذر العثور على سجل المورد.");
        return;
      }
      setViewingPartyStatement(buildSupplierStatement(sup, purchaseLogs, vouchers));
    }
  };

  const handleSaveQuickExpenseRevenue = async (payload: QuickExpensePayload) => {
    const voucherTypeDb: VoucherType = payload.kind === "REVENUE" ? "RECEIPT" : "PAYMENT";
    const dbRow = {
      tenant_slug: activeSlug,
      voucher_type: voucherTypeDb,
      voucher_date: payload.date,
      amount: payload.amount,
      party_name: payload.partyName,
      party_id: null,
      branch_id: effectiveActiveBranchId,
      notes: payload.notes,
    };

    let createdVoucher: PharmacyVoucher;
    try {
      if (!pharmacyOfflineSync.isOnline()) throw new Error("OFFLINE_MODE");
      let { data, error } = await supabase
        .from("pharmacy_vouchers")
        .insert([dbRow])
        .select()
        .single();
      if (error && (String(error.code || "") === "42703" || /branch_id/i.test(error.message || ""))) {
        const { branch_id: _omitExpBranch, ...dbRowWithoutBranch } = dbRow;
        const retryExp = await supabase
          .from("pharmacy_vouchers")
          .insert([dbRowWithoutBranch])
          .select()
          .single();
        data = retryExp.data;
        error = retryExp.error;
      }
      if (error || !data) throw new Error(error?.message || "تعذر حفظ الحركة في Supabase");

      createdVoucher = {
        id: String(data.id),
        tenant_slug: activeSlug,
        voucher_type: voucherTypeDb,
        voucher_date: String(data.voucher_date || payload.date),
        amount: Number(data.amount) || payload.amount,
        party_name: String(data.party_name || payload.partyName),
        party_id: null,
        branch_id: data.branch_id ? String(data.branch_id) : effectiveActiveBranchId,
        notes: data.notes ? String(data.notes) : payload.notes,
        created_at: data.created_at,
      };
    } catch (err: any) {
      if (!pharmacyOfflineSync.isOnline() || err?.message === "OFFLINE_MODE" || /fetch|network/i.test(err?.message || "")) {
        const offlineId = `offline-vch-${Date.now()}`;
        await pharmacyOfflineSync.enqueueMutation({
          tenant_slug: activeSlug,
          table: "pharmacy_vouchers",
          operation: "INSERT",
          payload: dbRow,
        });
        createdVoucher = {
          id: offlineId,
          ...dbRow,
          created_at: new Date().toISOString(),
        };
        pushToast("info", "حفظ دون اتصال: تم تخزين الحركة المالية محلياً وستُزامن عند عودة الإنترنت.");
      } else {
        throw err;
      }
    }

    saveExpenseMetaEntry(activeSlug, createdVoucher.id, {
      kind: payload.kind,
      category: payload.category,
      accountName: payload.accountName,
      currency: payload.currency,
    });
    const nextVchBranches = { ...voucherBranchMap, [createdVoucher.id]: effectiveActiveBranchId };
    setVoucherBranchMap(nextVchBranches);
    try {
      localStorage.setItem(`medo_pharmacy_voucher_branches_${activeSlug}`, JSON.stringify(nextVchBranches));
    } catch {
      // ignore
    }
    setVouchers((prev) => [createdVoucher, ...prev]);

    if (autoSyncAccounting && pharmacyOfflineSync.isOnline()) {
      await syncPharmacyVoucherToAccounting({
        tenantSlug: activeSlug,
        voucherType: voucherTypeDb,
        amount: payload.amount,
        partyName: payload.partyName,
        date: payload.date,
        notes: `${payload.category} | ${payload.accountName} - ${payload.notes}`,
        currency: payload.currency,
      });
    }

    await recordAuditLog(
      payload.kind === "REVENUE" ? "تسجيل إيراد سريع" : "تسجيل مصروف سريع",
      `${payload.category} (${payload.accountName}) بمبلغ ${payload.amount} ${payload.currency}`
    );
    pushToast(
      "success",
      `تم تسجيل ${payload.kind === "REVENUE" ? "الإيراد" : "المصروف"} (${payload.category}) بنجاح.`
    );
  };

  const handleValidatedBatchImport = async (
    target: ImportEntityTarget,
    validRows: any[],
    fileName: string
  ) => {
    const payloadRows = validRows.map((r) => ({ ...r, tenant_slug: activeSlug }));
    if (target === "MEDICINES") {
      if (!pharmacyOfflineSync.isOnline()) {
        for (const row of payloadRows) {
          await pharmacyOfflineSync.enqueueMutation({
            tenant_slug: activeSlug,
            table: "pharmacy_medicines",
            operation: "INSERT",
            payload: row,
          });
        }
        const offlineMeds: PharmacyMedicine[] = payloadRows.map((r, i) => ({
          id: `offline-imp-${Date.now()}-${i}`,
          ...r,
          created_at: new Date().toISOString(),
        }));
        setMedicines((prev) => [...offlineMeds, ...prev]);
        pushToast("info", `حفظ دون اتصال: تم تجهيز ${offlineMeds.length} صنف للمزامنة التلقائية.`);
        return;
      }
      const { data, error } = await supabase.from("pharmacy_medicines").insert(payloadRows).select();
      if (error) throw new Error(error.message);
      const inserted: PharmacyMedicine[] = (data || []).map((m: any) => ({
        id: String(m.id),
        tenant_slug: activeSlug,
        name: String(m.name),
        barcode: m.barcode ? String(m.barcode) : null,
        category: m.category ? String(m.category) : "أخرى",
        purchase_price: Number(m.purchase_price) || 0,
        selling_price: Number(m.selling_price) || 0,
        quantity: Number(m.quantity) || 0,
        min_quantity: Number(m.min_quantity ?? 10) || 10,
        expiry_date: m.expiry_date ? String(m.expiry_date) : null,
        created_at: m.created_at,
      }));
      setMedicines((prev) => [...inserted, ...prev]);
      await recordAuditLog("استيراد Excel للمخزون", `استيراد ${inserted.length} صنف من (${fileName})`);
      pushToast("success", `تم استيراد ${inserted.length} صنف إلى المخزون بنجاح.`);
    } else if (target === "CUSTOMERS") {
      const { data, error } = await supabase.from("pharmacy_customers").insert(payloadRows).select();
      if (error) throw new Error(error.message);
      const inserted: PharmacyCustomer[] = (data || []).map((c: any) => ({
        id: String(c.id),
        tenant_slug: activeSlug,
        name: String(c.name),
        phone: c.phone ? String(c.phone) : null,
        address: c.address ? String(c.address) : null,
        balance: Number(c.balance) || 0,
        created_at: c.created_at,
      }));
      setCustomers((prev) => [...inserted, ...prev]);
      await recordAuditLog("استيراد Excel للعملاء", `استيراد ${inserted.length} عميل من (${fileName})`);
      pushToast("success", `تم استيراد ${inserted.length} عميل بنجاح.`);
    } else {
      const { data, error } = await supabase.from("pharmacy_suppliers").insert(payloadRows).select();
      if (error) throw new Error(error.message);
      const inserted: PharmacySupplier[] = (data || []).map((sp: any) => ({
        id: String(sp.id),
        tenant_slug: activeSlug,
        name: String(sp.name),
        phone: sp.phone ? String(sp.phone) : null,
        address: sp.address ? String(sp.address) : null,
        balance: Number(sp.balance) || 0,
        created_at: sp.created_at,
      }));
      setSuppliers((prev) => [...inserted, ...prev]);
      await recordAuditLog("استيراد Excel للموردين", `استيراد ${inserted.length} مورد من (${fileName})`);
      pushToast("success", `تم استيراد ${inserted.length} مورد بنجاح.`);
    }
  };

  const handleRestoreBackupJson = async (backupObj: Record<string, any>) => {
    if (Array.isArray(backupObj.medicines)) {
      setMedicines(backupObj.medicines.map((m: any) => ({ ...m, tenant_slug: activeSlug })));
    }
    if (Array.isArray(backupObj.customers)) {
      setCustomers(backupObj.customers.map((c: any) => ({ ...c, tenant_slug: activeSlug })));
    }
    if (Array.isArray(backupObj.suppliers)) {
      setSuppliers(backupObj.suppliers.map((s: any) => ({ ...s, tenant_slug: activeSlug })));
    }
    if (Array.isArray(backupObj.vouchers)) {
      setVouchers(backupObj.vouchers.map((v: any) => ({ ...v, tenant_slug: activeSlug })));
    }
    if (Array.isArray(backupObj.sales)) {
      setSales(backupObj.sales.map((s: any) => ({ ...s, tenant_slug: activeSlug })));
    }
    if (Array.isArray(backupObj.purchaseLogs)) {
      setPurchaseLogs(backupObj.purchaseLogs);
    }
    await pharmacyOfflineSync.cacheSnapshot({
      tenant_slug: activeSlug,
      updatedAt: new Date().toISOString(),
      medicines: Array.isArray(backupObj.medicines) ? backupObj.medicines : medicines,
      sales: Array.isArray(backupObj.sales) ? backupObj.sales : sales,
      customers: Array.isArray(backupObj.customers) ? backupObj.customers : customers,
      suppliers: Array.isArray(backupObj.suppliers) ? backupObj.suppliers : suppliers,
      vouchers: Array.isArray(backupObj.vouchers) ? backupObj.vouchers : vouchers,
      settings: backupObj.settings || settings,
      auditLogs,
    });
    await recordAuditLog("استعادة نسخة احتياطية", `استعادة نسخة JSON محلية للمنشأة (${activeSlug})`);
    pushToast("success", "تمت استعادة بيانات النسخة الاحتياطية للمنشأة بنجاح.");
  };

  const handleAddPharmacyStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = staffDraft.username.trim();
    const d = staffDraft.displayName.trim() || u;
    if (!u || !staffDraft.password) {
      pushToast("error", "اسم المستخدم وكلمة المرور مطلوبان.");
      return;
    }
    if (auth.users.some((acc) => acc.username.toLowerCase() === u.toLowerCase())) {
      pushToast("error", "اسم المستخدم مسجل مسبقاً.");
      return;
    }

    const canDeductStaffPoints = await deductPoints(
      activeSlug,
      FUE_POINTS_COST.ADD_EMPLOYEE,
      "إضافة موظف"
    );
    if (!canDeductStaffPoints) {
      pushToast("error", INSUFFICIENT_POINTS_MESSAGE);
      return;
    }

    const next: PharmacyUserAccount[] = [
      ...auth.users,
      {
        id: `user-${Date.now()}`,
        username: u,
        password: hashPassword(staffDraft.password),
        displayName: d,
        role: staffDraft.role,
      },
    ];
    auth.saveUsers(next);
    setStaffDraft({ displayName: "", username: "", password: "", role: "PHARMACIST" });
    pushToast("success", `تم إنشاء حساب المستخدم "${d}" بنجاح.`);
  };

  const handleUpdateUserPassword = (userId: string) => {
    if (!passwordEditDraft.newPassword.trim()) {
      pushToast("error", "أدخل كلمة المرور الجديدة.");
      return;
    }
    const hashed = hashPassword(passwordEditDraft.newPassword.trim());
    auth.saveUsers(
      auth.users.map((u) =>
        u.id === userId ? { ...u, password: hashed } : u
      )
    );
    setPasswordEditDraft({ userId: "", newPassword: "" });
    pushToast("success", "تم تحديث كلمة المرور بنجاح.");
  };

  const handleDeleteStaffUser = (userId: string) => {
    if (auth.users.length <= 1 || auth.currentUser.id === userId) {
      pushToast("error", "لا يمكن حذف المستخدم النشط أو آخر مستخدم في النظام.");
      return;
    }
    auth.saveUsers(auth.users.filter((u) => u.id !== userId));
    pushToast("success", "تم حذف الحساب.");
  };

  // ============================================================
  // Render Helpers
  // ============================================================

  const getMedStatus = (med: PharmacyMedicine) => {
    const days = getDaysUntilExpiry(med.expiry_date);
    if (days !== null && days < 0) {
      return { label: "منتهي الصلاحية", tone: "bg-red-500/15 text-red-300 border-red-500/40" };
    }
    if (med.quantity <= 0) {
      return { label: "نافد", tone: "bg-red-500/15 text-red-300 border-red-500/40" };
    }
    if (days !== null && days <= 90) {
      return { label: `قريب الانتهاء (${days}ي)`, tone: "bg-amber-500/15 text-amber-300 border-amber-500/40" };
    }
    if (med.quantity <= med.min_quantity) {
      return { label: "مخزون منخفض", tone: "bg-amber-500/15 text-amber-300 border-amber-500/40" };
    }
    return { label: "متوفر", tone: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40" };
  };

  const navTabs: {
    id: PharmacyTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number | string;
    isGeneral?: boolean;
  }[] = useMemo(
    () => [
      { id: "DASHBOARD", label: "لوحة التحكم", icon: LayoutDashboard },
      { id: "POS", label: "نقطة البيع", icon: ShoppingCart, badge: cart.length > 0 ? cart.length : undefined },
      { id: "INVENTORY", label: "المخزون", icon: Package },
      { id: "PURCHASES", label: "المشتريات", icon: Truck },
      { id: "CUSTOMERS_AR", label: "المدينون والذمم (AR)", icon: Users },
      { id: "CUSTOMERS", label: "العملاء", icon: Users },
      { id: "SUPPLIERS", label: "الموردين", icon: Building2 },
      { id: "INVOICES", label: "الفواتير", icon: Receipt },
      { id: "VOUCHERS", label: "السندات", icon: Wallet },
      { id: "EXPENSES_REVENUES", label: "المصروفات والإيرادات", icon: ArrowUpRight },
      { id: "REPORTS", label: "التقارير", icon: BarChart3 },
      { id: "SETTINGS", label: "الإعدادات", icon: Settings },
      // نظام المخازن والمشتريات (الدورة المستندية) والفروع داخل قائمة المزيد / الوحدات المحاسبية
      { id: "WAREHOUSES", label: "المخازن", icon: Warehouse, isGeneral: true },
      { id: "PURCHASE_REQUESTS", label: "طلبات الشراء", icon: ClipboardList, isGeneral: true },
      { id: "PURCHASE_ORDERS", label: "أوامر الشراء", icon: ShoppingCart, isGeneral: true },
      { id: "GOODS_RECEIPTS", label: "استلام البضاعة", icon: PackageCheck, isGeneral: true },
      // وحدات النظام العام المرتبطة بالباقات (تظهر وتختفي تلقائياً حسب باقة الاشتراك)
      { id: "CHART_OF_ACCOUNTS", label: "شجرة الحسابات (FI)", icon: FolderTree, isGeneral: true },
      { id: "JOURNAL_ENTRIES", label: "قيود اليومية", icon: BookOpenCheck, isGeneral: true },
      { id: "GENERAL_LEDGER", label: "دفتر الأستاذ (G/L)", icon: BookOpen, isGeneral: true },
      { id: "CASH_AND_BANK", label: "الخزائن والبنوك", icon: Landmark, isGeneral: true },
      { id: "CASH_FLOW", label: "التدفقات النقدية", icon: Activity, isGeneral: true },
      { id: "CLIENT_EXCHANGE", label: "الصرافة والتحويلات", icon: ArrowLeftRight, isGeneral: true },
      { id: "BRANCH_MANAGEMENT", label: "إدارة الفروع", icon: GitBranch, isGeneral: true },
      { id: "FIXED_ASSETS", label: "الأصول الثابتة (AA)", icon: Building2, isGeneral: true },
      { id: "COST_CENTERS", label: "مراكز التكلفة (CO)", icon: PieChart, isGeneral: true },
      { id: "COST_ACCOUNTING", label: "محاسبة التكاليف", icon: Calculator, isGeneral: true },
      { id: "PARTNERS", label: "الشراكات ورؤوس الأموال", icon: Handshake, isGeneral: true },
      { id: "HUMAN_RESOURCES", label: "الموارد البشرية (HR)", icon: Users, isGeneral: true },
      { id: "TEAM_MANAGEMENT", label: "إدارة الفريق", icon: Users, isGeneral: true },
      { id: "COLLABORATION", label: "التعاون المؤسسي (ECP)", icon: Briefcase, isGeneral: true },
      { id: "INTEGRATED_ERP", label: "المنظومة المتكاملة", icon: Boxes, isGeneral: true },
      { id: "AI_ASSISTANT", label: "المساعد المالي AI", icon: Sparkles, isGeneral: true },
      { id: "CURRENCY_SETTINGS", label: "إدارة العملات", icon: Coins, isGeneral: true },
      { id: "SCHEDULED_BACKUP", label: "النسخ السحابي", icon: DatabaseBackup, isGeneral: true },
      { id: "DATA_MIGRATION", label: "ترحيل البيانات", icon: Database, isGeneral: true },
      { id: "THEME_STUDIO", label: "محرر الثيمات", icon: Palette, isGeneral: true },
      { id: "CLOUD_SYNC", label: "المزامنة السحابية", icon: Cloud, isGeneral: true },
      { id: "TRUST_CENTER", label: "مركز الثقة", icon: ShieldCheck, isGeneral: true },
      { id: "SECURITY_AND_ROLES", label: "الأمان والصلاحيات", icon: KeyRound, isGeneral: true },
      { id: "USER_MANUAL", label: "دليل الاستخدام", icon: FileText, isGeneral: true },
      { id: "MEDO_BROCHURE", label: "كتيب النظام", icon: BookOpen, isGeneral: true },
      { id: "LEGAL_DOCUMENTS", label: "الوثائق القانونية", icon: Scale, isGeneral: true },
    ],
    [cart.length]
  );

  const visibleNavTabs = useMemo(() => {
    const filtered = navTabs.filter(
      (tab) => !HIDDEN_CUSTOM_LEGACY_TABS.includes(tab.id) && isPharmacyTabAllowed(tab.id)
    );
    if (filtered.length <= 1) {
      return navTabs.filter(
        (tab) => !HIDDEN_CUSTOM_LEGACY_TABS.includes(tab.id) && PHARMACY_FALLBACK_TABS.includes(tab.id)
      );
    }
    return filtered;
  }, [navTabs, isPharmacyTabAllowed]);

  const unlockedGeneralTabs = useMemo(
    () => visibleNavTabs.filter((t) => t.isGeneral && !SYSTEM_ADMIN_AI_TABS.includes(t.id)),
    [visibleNavTabs]
  );

  const unlockedSystemAiTabs = useMemo(
    () => visibleNavTabs.filter((t) => SYSTEM_ADMIN_AI_TABS.includes(t.id)),
    [visibleNavTabs]
  );

  const hasUnlockedGeneralTabs = unlockedGeneralTabs.length > 0 || unlockedSystemAiTabs.length > 0;

  const activeGeneralTab = useMemo(
    () =>
      [...unlockedGeneralTabs, ...unlockedSystemAiTabs].find((t) => t.id === activeTab) || null,
    [unlockedGeneralTabs, unlockedSystemAiTabs, activeTab]
  );

  const displayedNavTabs = useMemo(() => {
    if (navSectionFilter === "PHARMACY") return visibleNavTabs.filter((t) => !t.isGeneral);
    if (navSectionFilter === "GENERAL") return unlockedGeneralTabs;
    if (navSectionFilter === "SYSTEM_AI") return unlockedSystemAiTabs;
    return visibleNavTabs;
  }, [navSectionFilter, visibleNavTabs, unlockedGeneralTabs, unlockedSystemAiTabs]);

  useEffect(() => {
    if (!isMoreModulesOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        moreModulesDropdownRef.current &&
        !moreModulesDropdownRef.current.contains(event.target as Node)
      ) {
        setIsMoreModulesOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isMoreModulesOpen]);

  const handleNavigateFromGeneralModule = useCallback(
    (rawTab: string) => {
      const aliasMap: Record<string, PharmacyTab> = {
        SALES_RETURNS: "POS",
        PURCHASES_RETURNS: "PURCHASES",
        CUSTOMERS_AR: "CUSTOMERS_AR",
        VENDORS_AP: "SUPPLIERS",
        EXPENSES_AND_REVENUES: "EXPENSES_REVENUES",
        FINANCIAL_REPORTS: "REPORTS",
      };
      const targetTab = (aliasMap[rawTab] || rawTab) as PharmacyTab;
      if (isPharmacyTabAllowed(targetTab)) {
        setActiveTab(targetTab);
      } else {
        handleOpenUpgradeModal();
        pushToast("info", "هذه الوحدة متاحة في باقة أعلى، يمكنك طلب الترقية الآن.");
      }
    },
    [handleOpenUpgradeModal, isPharmacyTabAllowed, pushToast]
  );

  useEffect(() => {
    if (visibleNavTabs.length > 0 && !visibleNavTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(visibleNavTabs[0].id);
    }
  }, [visibleNavTabs, activeTab]);

  // ============================================================
  // JSX View
  // ============================================================

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full overflow-x-hidden overflow-y-auto bg-[#0A192F] text-slate-100 p-4 md:p-6 space-y-6"
      style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}
    >
      {/* Inline Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-4 left-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-lg border shadow-lg text-sm font-medium ${
                toast.type === "success"
                  ? "bg-[#112240] border-emerald-500/60 text-emerald-200"
                  : toast.type === "error"
                  ? "bg-[#112240] border-red-500/60 text-red-200"
                  : "bg-[#112240] border-[#C9A227]/60 text-amber-100"
              }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : toast.type === "error" ? (
                <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" />
              )}
              <span className="flex-1 leading-relaxed">{toast.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Non-Pharmacy Plan Guard — prevents mixing general SHOP/ERP plans with pharmacy */}
      {nonPharmacyPlanType && (
        <div className="bg-[#112240] border-2 border-[#C9A227]/60 rounded-2xl p-6 space-y-4 shadow-xl">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-[#C9A227] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h2 className="text-lg font-black text-white">
                هذه المنشأة غير مفعّلة على باقة الصيدلية (pharmacy_*)
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                الباقة المسجلة حالياً للمنشأة <strong className="font-mono text-[#C9A227]">{activeSlug}</strong> هي{" "}
                <strong className="font-mono text-sky-300">{nonPharmacyPlanType}</strong>. لحماية عزل الوحدات ومنع خلط وحدات النظام العام مع نظام الصيدلية، يرجى اختيار باقة الصيدلية أو فتح النظام العام للمنشأة.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/marketing/pharmacy")}
              className="px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black cursor-pointer"
            >
              💊 استعراض باقات الصيدلية والترقية
            </button>
            <button
              type="button"
              onClick={() => navigate(`/?tenant=${encodeURIComponent(activeSlug)}`)}
              className="px-4 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-sky-500/40 text-sky-200 text-xs font-bold cursor-pointer"
            >
              🏢 فتح النظام العام للمنشأة
            </button>
            <button
              type="button"
              onClick={() => {
                clearPharmacySessionStorageOnly(true);
                navigate("/pharmacy");
              }}
              className="px-4 py-2 rounded-xl bg-[#0A192F] hover:bg-rose-500/20 border border-[#1E3A8A] text-slate-200 text-xs font-bold cursor-pointer"
            >
              🔐 دخول بمنشأة صيدلية أخرى
            </button>
          </div>
        </div>
      )}

      {/* Top SAP Fiori Header Bar */}
      <header className="bg-[#112240] border border-[#1E3A8A]/70 rounded-xl p-4 md:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            {settings.logo_url ? (
              <>
                <img
                  src={settings.logo_url}
                  alt={settings.pharmacy_name}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    e.currentTarget.nextElementSibling?.classList.remove("hidden");
                  }}
                  className="w-12 h-12 rounded-full object-cover bg-[#0A192F] border border-[#C9A227]/50 shrink-0"
                />
                <div className="hidden w-12 h-12 rounded-full bg-[#C9A227]/20 flex items-center justify-center text-2xl shrink-0">
                  🏢
                </div>
              </>
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#C9A227]/20 flex items-center justify-center text-2xl shrink-0">
                🏢
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">
                  {settings.pharmacy_name || "نظام إدارة المنشأة المتكامل"}
                </h1>
                <span className="text-xs font-mono px-2.5 py-0.5 rounded bg-[#0A192F] border border-[#1E3A8A] text-[#C9A227]">
                  {activeSlug}
                </span>
              </div>
              <p className="text-xs md:text-sm text-slate-300 mt-1">
                نظام MeDo ERP المتكامل • المبيعات، المخزون، العملاء، الموردين، السندات، التقارير والتدقيق
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <BackButton />
            <div className="flex items-center gap-1.5 bg-[#0A192F] border border-[#1E3A8A]/70 rounded-lg px-2.5 py-1.5">
              <DollarSign className="w-4 h-4 text-[#C9A227]" />
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value as CurrencyCode)}
                aria-label="عملة العرض"
                className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none"
              >
                <option value="YER_SANAA" className="bg-[#0A192F]">ريال يمني (صنعاء)</option>
                <option value="YER_ADEN" className="bg-[#0A192F]">ريال يمني (عدن)</option>
                <option value="SAR" className="bg-[#0A192F]">ريال سعودي (SAR)</option>
                <option value="USD" className="bg-[#0A192F]">دولار أمريكي (USD)</option>
                <option value="EUR" className="bg-[#0A192F]">يورو (EUR)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={async () => {
                if (syncStatus.online && syncStatus.pendingCount > 0) {
                  const res = await pharmacyOfflineSync.flushAllPending(activeSlug);
                  if (res.processed > 0) {
                    pushToast("success", `تمت مزامنة ${res.processed} حركة بنجاح.`);
                  }
                }
                void loadPharmacyData(true);
              }}
              title="حالة الاتصال والمزامنة السحابية"
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 ${
                syncStatus.online
                  ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300"
                  : "bg-amber-500/15 border-amber-500/50 text-amber-200"
              }`}
            >
              {syncStatus.online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
              <span>{syncStatus.online ? "متصل" : "دون اتصال (IndexedDB)"}</span>
              {syncStatus.pendingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#C9A227] text-[#0A192F] font-mono text-[10px] font-bold">
                  {syncStatus.pendingCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => loadPharmacyData(true)}
              disabled={isRefreshing || isLoading}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-xs font-semibold text-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${isRefreshing ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>

            <div className="flex items-center gap-1.5 bg-[#0A192F] border border-[#1E3A8A]/70 rounded-lg px-2.5 py-1.5 text-xs text-slate-200">
              <User className="w-3.5 h-3.5 text-[#C9A227]" />
              <span className="font-semibold">{effectiveOperatorName}</span>
            </div>

            {isPharmacyTabAllowed("POS") && (
              <button
                type="button"
                onClick={() => setActiveTab("POS")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>الكاشير السريع</span>
              </button>
            )}

            <button
              type="button"
              disabled={isExportingBadr}
              onClick={() => handleExportBackupBADR()}
              title="تنزيل نسخة احتياطية موحدة (.BADR)"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 disabled:opacity-50 border border-[#C9A227]/50 text-xs font-bold text-[#C9A227] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isExportingBadr ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <DatabaseBackup className="w-3.5 h-3.5 text-[#C9A227]" />
              )}
              <span>{isExportingBadr ? "جاري التصدير..." : "💾 نسخة احتياطية BADR"}</span>
            </button>

            <div
              title="تصفية بيانات المنشأة والمخازن حسب الفرع"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-100 whitespace-nowrap shrink-0"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#C9A227]" />
              <span className="text-slate-400">الفرع:</span>
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#C9A227] focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#0A192F] text-white">
                  كل الفروع ({branches.length})
                </option>
                {branches.map((br) => (
                  <option key={br.id} value={br.id} className="bg-[#0A192F] text-white">
                    {br.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <span
              title={`الباقة الحالية: ${planDisplayName} (${effectivePlanKey})`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold whitespace-nowrap shrink-0"
            >
              <Package className="w-3.5 h-3.5" />
              <span>{planDisplayName || "باقة المحل"}</span>
            </span>

            <button
              type="button"
              onClick={handleOpenUpgradeModal}
              title={
                isLowPoints
                  ? "رصيد النقاط أقل من 10%! اضغط للترقية وشحن الرصيد"
                  : "رصيد نقاط العمليات المتاح (FUE)"
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isLowPoints
                  ? "bg-rose-500/15 border-rose-500/50 text-rose-300 animate-pulse"
                  : "bg-[#0A192F] border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
              }`}
            >
              {isLowPoints ? (
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Coins className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>
                رصيد النقاط: {currentPoints.toLocaleString("en-US")} / {fueMaxPoints.toLocaleString("en-US")}
              </span>
              {isLowPoints && (
                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-black">
                  منخفض! ترقية
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleOpenUpgradeModal}
              title="ترقية الباقة"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors whitespace-nowrap shrink-0 shadow-md cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>ترقية</span>
            </button>

            <PWAInstallButton variant="header" />

            <button
              type="button"
              onClick={() => {
                clearPharmacySessionStorageOnly(true);
                if (typeof window !== "undefined" && window.location.pathname.startsWith("/pharmacy")) {
                  navigate("/pharmacy");
                } else {
                  navigate("/login");
                }
              }}
              title="إظهار شاشة الدخول"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-xs font-bold text-[#C9A227] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>🔐 إظهار شاشة الدخول</span>
            </button>

            <button
              type="button"
              onClick={() => {
                clearPharmacySessionStorageOnly(true);
                auth.logout();
              }}
              title="تسجيل الخروج"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-red-500/20 border border-[#1E3A8A] hover:border-red-400/60 text-xs font-semibold text-red-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs (Filtered by active pharmacy subscription plan with fallback) */}
        <div className="mt-4 pt-3 border-t border-[#1E3A8A]/50 space-y-2">
          {hasUnlockedGeneralTabs && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 bg-[#0A192F] border border-[#1E3A8A]/70 rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setNavSectionFilter("ALL")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      navSectionFilter === "ALL"
                        ? "bg-[#C9A227] text-[#0A192F]"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    كل الوحدات ({visibleNavTabs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavSectionFilter("PHARMACY")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      navSectionFilter === "PHARMACY"
                        ? "bg-[#1E3A8A] text-white"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    وحدات المنشأة ({visibleNavTabs.filter((t) => !t.isGeneral).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNavSectionFilter("GENERAL")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                      navSectionFilter === "GENERAL"
                        ? "bg-[#1E3A8A] text-white"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    الوحدات المحاسبية ({unlockedGeneralTabs.length})
                  </button>
                  {unlockedSystemAiTabs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setNavSectionFilter("SYSTEM_AI")}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                        navSectionFilter === "SYSTEM_AI"
                          ? "bg-[#C9A227] text-[#0A192F]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      🧠 النظام والإدارة والذكاء ({unlockedSystemAiTabs.length})
                    </button>
                  )}
                </div>

                {/* القائمة المنسدلة السريعة للوحدات المحاسبية والإدارية (مثالية للهاتف) */}
                <div className="relative" ref={moreModulesDropdownRef}>
                  <button
                    type="button"
                    onClick={() => setIsMoreModulesOpen((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                      activeGeneralTab
                        ? "bg-[#1E3A8A] border-[#C9A227] text-white"
                        : "bg-[#0A192F] border-[#1E3A8A] text-[#C9A227] hover:bg-[#1E3A8A]/40"
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>
                      {activeGeneralTab
                        ? `الوحدات المحاسبية: ${activeGeneralTab.label}`
                        : `المزيد / الوحدات المحاسبية (${unlockedGeneralTabs.length})`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${isMoreModulesOpen ? "rotate-180" : ""}`}
                    />
                  </button>

                  {isMoreModulesOpen && (
                    <div className="absolute right-0 mt-2 w-72 sm:w-80 max-h-[65vh] overflow-y-auto bg-[#0A192F] border border-[#C9A227]/60 rounded-xl shadow-2xl p-2 z-50 space-y-1">
                      <div className="px-2.5 py-1.5 border-b border-[#1E3A8A]/60 flex items-center justify-between text-[11px] text-slate-400">
                        <span>اختر الوحدة المحاسبية</span>
                        <span className="font-mono text-[#C9A227]">{unlockedGeneralTabs.length} وحدة مفعلة</span>
                      </div>
                      <div className="grid grid-cols-1 gap-1 pt-1">
                        {unlockedGeneralTabs.map((mod) => {
                          const ModIcon = mod.icon;
                          const isCurrent = activeTab === mod.id;
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              onClick={() => {
                                setActiveTab(mod.id);
                                setIsMoreModulesOpen(false);
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-right transition cursor-pointer ${
                                isCurrent
                                  ? "bg-[#1E3A8A] text-white border border-[#C9A227]"
                                  : "text-slate-200 hover:bg-[#112240] hover:text-white"
                              }`}
                            >
                              <span className="inline-flex items-center gap-2">
                                <ModIcon className={`w-4 h-4 ${isCurrent ? "text-[#C9A227]" : "text-slate-400"}`} />
                                <span>{mod.label}</span>
                              </span>
                              {isCurrent && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#C9A227] text-[#0A192F] font-bold">
                                  نشط
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <span className="text-[11px] text-slate-400">
                الوحدات المفعلة حسب باقة: <strong className="text-[#C9A227]">{planDisplayName}</strong>
              </span>
            </div>
          )}

          <nav className="flex items-center gap-2 overflow-x-auto pb-1">
            {displayedNavTabs.map((tab, index) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const prevTab = index > 0 ? displayedNavTabs[index - 1] : null;
              const showGroupDivider = navSectionFilter === "ALL" && tab.isGeneral && prevTab && !prevTab.isGeneral;

              return (
                <React.Fragment key={tab.id}>
                  {showGroupDivider && (
                    <span className="h-6 w-px bg-[#C9A227]/40 mx-1 shrink-0" aria-hidden="true" />
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs md:text-sm font-semibold transition-all whitespace-nowrap shrink-0 border cursor-pointer ${
                      isActive
                        ? "bg-[#1E3A8A] border-[#C9A227] text-white"
                        : tab.isGeneral
                        ? "bg-[#0A192F]/80 border-[#1E3A8A]/60 text-slate-200 hover:text-white hover:border-[#C9A227]/60"
                        : "bg-[#0A192F]/70 border-[#1E3A8A]/40 text-slate-300 hover:text-white hover:border-[#1E3A8A]"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? "text-[#C9A227]" : "text-slate-400"}`} />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#C9A227] text-[#0A192F] font-bold">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Error State Banner */}
      {loadError && (
        <div className="bg-[#112240] border border-red-500/60 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-red-200">تعذر الاتصال بقاعدة بيانات المنشأة</p>
              <p className="text-xs text-red-300/90 mt-0.5">{loadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadPharmacyData(false)}
            className="px-4 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/50 text-xs font-bold text-red-100 whitespace-nowrap shrink-0"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="bg-[#112240] border border-[#1E3A8A]/40 rounded-xl p-5 h-32 flex flex-col justify-between"
            >
              <div className="h-4 w-28 bg-[#1E3A8A]/40 rounded" />
              <div className="h-7 w-40 bg-[#1E3A8A]/50 rounded" />
              <div className="h-3 w-24 bg-[#1E3A8A]/30 rounded" />
            </div>
          ))}
        </div>
      ) : isTenantSuspended || (!hasMasterTenantFlag && settings.is_active === false) ? (
        <div className="bg-[#112240] border-2 border-red-500/60 rounded-2xl p-8 md:p-12 text-center max-w-2xl mx-auto my-8 shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-red-500/15 border border-red-500/40 flex items-center justify-center mx-auto text-red-400">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl md:text-2xl font-black text-white">
              هذه المنشأة موقوفة، يرجى التواصل مع الإدارة
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              تم إيقاف تشغيل حساب المنشأة ({settings.pharmacy_name || activeSlug}) مؤقتاً من لوحة إدارة المالك. يرجى مراجعة الإدارة العليا لإعادة التفعيل.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => loadPharmacyData(true)}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-xs font-bold text-slate-100 transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 text-[#C9A227] ${isRefreshing ? "animate-spin" : ""}`} />
              <span>التحقق من الحالة الآن</span>
            </button>
            <button
              type="button"
              onClick={auth.logout}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* ============================================================
              TAB 1: DASHBOARD (لوحة التحكم)
             ============================================================ */}
          {activeTab === "DASHBOARD" && (
            <div className="space-y-6">
              <ModuleErrorBoundary moduleName="الإجراءات السريعة للمنشأة">
                <PharmacyQuickActionsBar
                  activeSlug={activeSlug}
                  selectedCurrency={selectedCurrency}
                  customers={customers}
                  suppliers={availableSuppliers}
                  isExpenseModalOpen={isQuickExpenseModalOpen}
                  setIsExpenseModalOpen={setIsQuickExpenseModalOpen}
                  defaultExpenseKind={quickExpenseDefaultKind}
                  onSaveExpenseRevenue={handleSaveQuickExpenseRevenue}
                  onOpenAddMedicine={openNewMedicineModal}
                  onOpenPartyStatement={handleOpenPartyStatement}
                  onOpenExpensesScreen={() => setActiveTab("EXPENSES_REVENUES")}
                  canOpenExpenses={isPharmacyTabAllowed("EXPENSES_REVENUES")}
                />
              </ModuleErrorBoundary>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">مبيعات اليوم</span>
                    <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/70 flex items-center justify-center">
                      <ShoppingBag className="w-4 h-4 text-[#C9A227]" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold font-mono tabular-nums text-white">
                      {formatMoneyValue(dashboardMetrics.todaySalesTotal, selectedCurrency)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                      فواتير اليوم: {dashboardMetrics.todaySalesCount} • المكتملة: {dashboardMetrics.completedSalesCount}
                    </p>
                  </div>
                </div>

                <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">قيمة المخزون الحالي</span>
                    <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/70 flex items-center justify-center">
                      <Package className="w-4 h-4 text-emerald-400" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold font-mono tabular-nums text-emerald-300">
                      {formatMoneyValue(dashboardMetrics.inventorySellValue, selectedCurrency)}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                      التكلفة: {formatMoneyValue(dashboardMetrics.inventoryCostValue, selectedCurrency)} • {medicines.length} صنف
                    </p>
                  </div>
                </div>

                <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">نواقص وصلاحية المخزون</span>
                    <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-amber-500/40 flex items-center justify-center">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-2xl font-bold font-mono tabular-nums text-amber-300">
                      {dashboardMetrics.lowStockMeds.length} نواقص / {dashboardMetrics.expiringMeds.length} صلاحية
                    </p>
                    <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                      نافد: {dashboardMetrics.outOfStockCount} • منتهي: {dashboardMetrics.expiredCount}
                    </p>
                  </div>
                </div>

                <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">ملخص الذمم (عملاء / موردون)</span>
                    <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/70 flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-[#C9A227]" />
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-xs font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans">لنا عند العملاء:</span>
                      <span className="text-emerald-300 font-bold">
                        {formatMoneyValue(dashboardMetrics.totalCustomerReceivables, selectedCurrency)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400 font-sans">علينا للموردين:</span>
                      <span className="text-amber-300 font-bold">
                        {formatMoneyValue(dashboardMetrics.totalSupplierPayables, selectedCurrency)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-white">تنبيهات النواقص وانتهاء الصلاحية</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        الأصناف التي وصلت للحد الأدنى أو تنتهي خلال 90 يوماً
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInvStatusFilter("LOW");
                        setActiveTab("INVENTORY");
                      }}
                      className="text-xs font-semibold text-[#C9A227] hover:underline whitespace-nowrap"
                    >
                      عرض في المخزون
                    </button>
                  </div>

                  {dashboardMetrics.lowStockMeds.length === 0 && dashboardMetrics.expiringMeds.length === 0 ? (
                    <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-6 text-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-slate-200">المخزون في وضع آمن تماماً</p>
                      <p className="text-xs text-slate-400 mt-1">لا توجد نواقص أو أصناف قريبة من الانتهاء حالياً.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead>
                          <tr className="border-b border-[#1E3A8A]/50 text-slate-400">
                            <th className="py-2.5 px-2 font-semibold">الصنف</th>
                            <th className="py-2.5 px-2 font-semibold">الرصيد / الحد</th>
                            <th className="py-2.5 px-2 font-semibold">الصلاحية</th>
                            <th className="py-2.5 px-2 font-semibold">الإجراء</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E3A8A]/30">
                          {Array.from(
                            new Map(
                              [...dashboardMetrics.lowStockMeds, ...dashboardMetrics.expiringMeds].map((m) => [m.id, m])
                            ).values()
                          )
                            .slice(0, 8)
                            .map((med) => {
                              const days = getDaysUntilExpiry(med.expiry_date);
                              return (
                                <tr key={med.id} className="hover:bg-[#0A192F]/50">
                                  <td className="py-2.5 px-2 font-medium text-white">
                                    <div>{med.name}</div>
                                    <div className="text-[11px] font-mono text-slate-400">{med.barcode || "بدون باركود"}</div>
                                  </td>
                                  <td className="py-2.5 px-2 font-mono tabular-nums">
                                    <span className={med.quantity <= 0 ? "text-red-400 font-bold" : "text-amber-300 font-bold"}>
                                      {med.quantity}
                                    </span>
                                    <span className="text-slate-500"> / {med.min_quantity}</span>
                                  </td>
                                  <td className="py-2.5 px-2 font-mono tabular-nums">
                                    {med.expiry_date ? (
                                      <span
                                        className={
                                          days !== null && days < 0
                                            ? "text-red-400 font-bold"
                                            : days !== null && days <= 90
                                            ? "text-amber-300"
                                            : "text-slate-300"
                                        }
                                      >
                                        {med.expiry_date}
                                      </span>
                                    ) : (
                                      <span className="text-slate-500">—</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-2">
                                    <button
                                      type="button"
                                      onClick={() => triggerRestockForMedicine(med)}
                                      className="px-2.5 py-1 rounded bg-[#1E3A8A] hover:bg-blue-700 text-white text-[11px] font-semibold whitespace-nowrap"
                                    >
                                      طلب توريد
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-white">أحدث فواتير المبيعات</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        سجل المبيعات المباشر مع حالة الفاتورة
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("INVOICES")}
                      className="text-xs font-semibold text-[#C9A227] hover:underline whitespace-nowrap"
                    >
                      كل الفواتير
                    </button>
                  </div>

                  {sales.length === 0 ? (
                    <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-6 text-center space-y-3">
                      <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                      <div>
                        <p className="text-sm font-semibold text-slate-200">لا توجد فواتير مبيعات مسجلة بعد</p>
                        <p className="text-xs text-slate-400 mt-1">ابدأ أول عملية بيع من شاشة الكاشير.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("POS")}
                        className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold"
                      >
                        الانتقال لنقطة البيع
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead>
                          <tr className="border-b border-[#1E3A8A]/50 text-slate-400">
                            <th className="py-2.5 px-2 font-semibold">رقم الفاتورة</th>
                            <th className="py-2.5 px-2 font-semibold">العميل</th>
                            <th className="py-2.5 px-2 font-semibold">الحالة</th>
                            <th className="py-2.5 px-2 font-semibold">الإجمالي</th>
                            <th className="py-2.5 px-2 font-semibold">معاينة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E3A8A]/30">
                          {sales.slice(0, 8).map((sale) => (
                            <tr key={sale.id} className="hover:bg-[#0A192F]/50">
                              <td className="py-2.5 px-2 font-mono text-[#C9A227] font-semibold">
                                {sale.invoice_number}
                                <div className="text-[10px] text-slate-400 font-normal">
                                  {formatDateTime(sale.created_at)}
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-slate-200">{sale.customer_name || "عميل نقدي"}</td>
                              <td className="py-2.5 px-2">
                                <span
                                  className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                                    sale.status === "RETURNED"
                                      ? "bg-red-500/15 text-red-300 border-red-500/40"
                                      : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                                  }`}
                                >
                                  {sale.status === "RETURNED" ? "مرتجع" : "مكتملة"}
                                </span>
                              </td>
                              <td className="py-2.5 px-2 font-mono tabular-nums font-bold text-emerald-300">
                                {formatMoneyValue(sale.total_amount, selectedCurrency)}
                              </td>
                              <td className="py-2.5 px-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSaleReceipt(sale)}
                                  className="px-2.5 py-1 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 text-[11px] font-semibold"
                                >
                                  معاينة
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ============================================================
              TAB 2: POS (نقطة البيع)
             ============================================================ */}
          {activeTab === "POS" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <section className="lg:col-span-7 xl:col-span-8 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 md:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Barcode className="w-4 h-4 text-[#C9A227] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={posSearchRef}
                      type="text"
                      value={posSearch}
                      onChange={(e) => setPosSearch(e.target.value)}
                      onKeyDown={handlePosBarcodeKeyDown}
                      placeholder="امسح الباركود (Enter للإضافة الفورية) أو ابحث باسم الصنف..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-lg pr-10 pl-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none"
                    />
                  </div>
                  <select
                    value={posCategory}
                    onChange={(e) => setPosCategory(e.target.value)}
                    aria-label="تصفية بالتصنيف"
                    className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="ALL">جميع التصنيفات</option>
                    {categoriesList.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setPosShowClearance((prev) => !prev)}
                    className={`px-3 py-2.5 rounded-lg border text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      posShowClearance
                        ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                        : "bg-[#0A192F] border-[#1E3A8A] text-amber-300 hover:border-[#C9A227]"
                    }`}
                  >
                    {posShowClearance ? "إخفاء بضاعة التصفية" : "عرض بضاعة التصفية"}
                  </button>
                </div>

                {medicines.length === 0 ? (
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-10 text-center space-y-3">
                    <Pill className="w-10 h-10 text-[#C9A227] mx-auto" />
                    <p className="text-base font-bold text-white">لا توجد أصناف مسجلة في المنشأة بعد</p>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("INVENTORY");
                        openNewMedicineModal();
                      }}
                      className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold"
                    >
                      إضافة أول صنف
                    </button>
                  </div>
                ) : posFilteredMedicines.length === 0 ? (
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-xl p-8 text-center">
                    <Search className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-300">لا توجد نتائج مطابقة للبحث</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 lg:max-h-[620px] lg:overflow-y-auto pl-1">
                    {posFilteredMedicines.map((med) => {
                      const outOfStock = med.quantity <= 0;
                      const days = getDaysUntilExpiry(med.expiry_date);
                      const isExpired = days !== null && days < 0;
                      const inCartQty = cart.find((c) => c.medicine.id === med.id)?.quantity || 0;

                      return (
                        <button
                          key={med.id}
                          type="button"
                          disabled={outOfStock}
                          onClick={() => addToCart(med)}
                          className={`text-right p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                            outOfStock
                              ? "bg-[#0A192F]/50 border-slate-800 opacity-55 cursor-not-allowed"
                              : inCartQty > 0
                              ? "bg-[#0A192F] border-[#C9A227] hover:bg-[#0A192F]/90"
                              : "bg-[#0A192F] border-[#1E3A8A]/70 hover:border-[#C9A227]/80"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-sm text-white leading-snug line-clamp-2">
                                {med.name}
                              </span>
                              {inCartQty > 0 && (
                                <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-[#C9A227] text-[#0A192F] font-bold shrink-0">
                                  ×{inCartQty}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>{med.category || "أخرى"}</span>
                              <span className="font-mono">{med.barcode || "—"}</span>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-[#1E3A8A]/40 flex items-center justify-between gap-2">
                            <span className="font-mono tabular-nums font-bold text-sm text-[#C9A227]">
                              {formatMoneyValue(med.selling_price, selectedCurrency)}
                            </span>
                            <div className="text-left">
                              <span
                                className={`text-[11px] font-mono tabular-nums font-semibold ${
                                  outOfStock
                                    ? "text-red-400"
                                    : med.quantity <= med.min_quantity
                                    ? "text-amber-300"
                                    : "text-emerald-300"
                                }`}
                              >
                                {outOfStock ? "نافد" : `متاح: ${med.quantity}`}
                              </span>
                              {isExpired && (
                                <div className="text-[10px] text-red-400 font-semibold">منتهي الصلاحية</div>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              <aside className="lg:col-span-5 xl:col-span-4 bg-[#112240] border border-[#1E3A8A]/80 rounded-xl p-4 md:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="w-5 h-5 text-[#C9A227]" />
                    <h2 className="text-base font-bold text-white">فاتورة البيع الحالية</h2>
                  </div>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-xs text-red-300 hover:text-red-200 font-semibold"
                    >
                      إفراغ السلة
                    </button>
                  )}
                </div>

                {lastCompletedSale && cart.length === 0 && (
                  <div className="bg-[#0A192F] border border-emerald-500/60 rounded-lg p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        تم إصدار الفاتورة بنجاح
                      </span>
                      <span className="font-mono text-xs text-[#C9A227]">
                        {lastCompletedSale.invoice_number}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span>الإجمالي:</span>
                      <span className="font-mono font-bold text-white">
                        {formatMoneyValue(lastCompletedSale.total_amount, selectedCurrency)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSaleReceipt(lastCompletedSale)}
                      className="w-full py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-semibold text-emerald-200 inline-flex items-center justify-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>عرض / طباعة / PDF الإيصال</span>
                    </button>

                    {(() => {
                      const shareText = buildSaleShareText(
                        lastCompletedSale,
                        settings.pharmacy_name || defaultTenantName,
                        selectedCurrency,
                        settings.tax_number
                      );
                      const custPhone = customers.find((c) => c.id === lastCompletedSale.customer_id)?.phone;
                      return (
                        <div className="grid grid-cols-4 gap-1.5 pt-1">
                          <a
                            href={getWhatsAppShareUrl(shareText, custPhone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>واتساب</span>
                          </a>
                          <a
                            href={getTelegramShareUrl(shareText)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>تليجرام</span>
                          </a>
                          <a
                            href={getSmsShareUrl(shareText, custPhone)}
                            className="py-1.5 rounded bg-slate-600 hover:bg-slate-500 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Smartphone className="w-3 h-3" />
                            <span>رسالة</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyShareText(shareText, "الفاتورة")}
                            className="py-1.5 rounded bg-[#112240] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            <span>نسخ</span>
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {cart.length === 0 ? (
                  <div className="bg-[#0A192F]/70 border border-[#1E3A8A]/40 rounded-lg p-6 text-center">
                    <p className="text-sm font-semibold text-slate-300">السلة فارغة</p>
                    <p className="text-xs text-slate-400 mt-1">اختر صنفاً من القائمة أو امسح الباركود لإضافته.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5 lg:max-h-64 lg:overflow-y-auto pl-1">
                    {cart.map((item) => {
                      const { soldUnit, effectiveUnitPrice, lineTotal } = getCartLinePricing(item);
                      const saleUnits = sortUnitsForSale(pharmacyUnits);
                      return (
                        <div
                          key={item.medicine.id}
                          className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold text-white">{item.medicine.name}</p>
                              <p className="text-[11px] font-mono text-slate-400">
                                {formatMoneyValue(effectiveUnitPrice, selectedCurrency)} / {soldUnit} × {item.quantity}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setCart((prev) => prev.filter((c) => c.medicine.id !== item.medicine.id))}
                              aria-label="حذف الصنف"
                              className="text-slate-400 hover:text-red-400 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <select
                                value={soldUnit}
                                onChange={(e) => updateCartUnit(item.medicine.id, e.target.value)}
                                className="bg-[#112240] border border-[#1E3A8A] rounded-md px-2 py-1 text-[11px] text-white focus:outline-none focus:border-[#C9A227]"
                              >
                                {saleUnits.map((u) => (
                                  <option key={u.id} value={u.name}>
                                    {u.name}
                                  </option>
                                ))}
                              </select>
                              <div className="inline-flex items-center border border-[#1E3A8A] rounded-md bg-[#112240]">
                                <button
                                  type="button"
                                  onClick={() => updateCartQuantity(item.medicine.id, item.quantity - 1)}
                                  className="p-1.5 text-slate-200 hover:text-white"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateCartQuantity(item.medicine.id, Math.max(1, Number(e.target.value) || 1))
                                  }
                                  className="w-12 text-center bg-transparent text-xs font-mono tabular-nums text-white focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateCartQuantity(item.medicine.id, item.quantity + 1)}
                                  className="p-1.5 text-slate-200 hover:text-white"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <span className="font-mono tabular-nums text-xs font-bold text-[#C9A227]">
                              {formatMoneyValue(lineTotal, selectedCurrency)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-3 pt-2 border-t border-[#1E3A8A]/50">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      اختر عميل مسجل (مطلوب للبيع الآجل)
                    </label>
                    <select
                      value={posCustomerId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        setPosCustomerId(cid);
                        const found = customers.find((c) => c.id === cid);
                        setPosCustomerName(found ? found.name : "عميل نقدي");
                      }}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    >
                      <option value="">-- عميل نقدي / عابر --</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} (الرصيد: {c.balance}){c.credit_hold ? " [موقوف ائتمانياً]" : ""}
                        </option>
                      ))}
                    </select>
                    {(() => {
                      const sel = customers.find((c) => c.id === posCustomerId);
                      if (!sel) return null;
                      return (
                        <div className={`mt-1.5 px-2.5 py-1.5 rounded-lg text-[11px] flex flex-wrap items-center justify-between gap-2 border ${sel.credit_hold ? "bg-rose-950/60 border-rose-500/40 text-rose-300 font-bold" : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-300"}`}>
                          <span className="font-mono tabular-nums">
                            الرصيد: {formatMoneyValue(sel.balance, selectedCurrency)}
                          </span>
                          {sel.credit_hold ? (
                            <span>موقوف ائتمانياً — البيع محظور</span>
                          ) : (sel.credit_limit || 0) > 0 ? (
                            <span className="font-mono tabular-nums text-[#C9A227]">
                              سقف الائتمان: {formatMoneyValue(sel.credit_limit || 0, selectedCurrency)}
                            </span>
                          ) : (
                            <span className="text-slate-400">سقف مفتوح</span>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {!posCustomerId && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">اسم العميل</label>
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={posCustomerName}
                          onChange={(e) => setPosCustomerName(e.target.value)}
                          placeholder="عميل نقدي"
                          className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">وسيلة الدفع</label>
                      <div className="relative">
                        <CreditCard className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          value={posPaymentMethod}
                          onChange={(e) => setPosPaymentMethod(e.target.value as PaymentMethod)}
                          className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-8 pl-2 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                        >
                          <option value="CASH">نقدي</option>
                          <option value="CARD">بطاقة / شبكة</option>
                          <option value="TRANSFER">حوالة</option>
                          <option value="CREDIT">آجل (ذمة العميل)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">الخصم</label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={posDiscount}
                        onChange={(e) => setPosDiscount(e.target.value)}
                        className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-lg p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-300">
                    <span>الإجمالي الفرعي ({posTotals.totalUnits} وحدة)</span>
                    <span className="font-mono tabular-nums">
                      {formatMoneyValue(posTotals.subtotal, selectedCurrency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-300">
                    <span>الخصم المطبق</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      - {formatMoneyValue(posTotals.discount, selectedCurrency)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#1E3A8A]/50 flex items-center justify-between text-sm font-bold">
                    <span className="text-white">الصافي المطلوب</span>
                    <span className="font-mono tabular-nums text-[#C9A227] text-base">
                      {formatMoneyValue(posTotals.netTotal, selectedCurrency)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={cart.length === 0 || isSubmittingSale}
                  onClick={handleCompleteSale}
                  className="w-full py-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSubmittingSale ? "جاري الحفظ وخصم المخزون..." : "إتمام البيع وحفظ الفاتورة"}</span>
                </button>
              </aside>
            </div>
          )}

          {/* ============================================================
              TAB 3: INVENTORY (المخزون والأصناف)
             ============================================================ */}
          {activeTab === "INVENTORY" && (
            <div className="space-y-4">
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={invSearch}
                      onChange={(e) => setInvSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSearchMedicines(invSearch);
                        }
                      }}
                      placeholder="بحث ذكي باسم الصنف أو الباركود أو التصنيف..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-9 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                    />
                    {isSearchingMeds ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#C9A227] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                    ) : invSearch ? (
                      <button
                        type="button"
                        onClick={() => {
                          setInvSearch("");
                          void handleSearchMedicines("");
                        }}
                        title="مسح البحث"
                        className="text-slate-400 hover:text-white absolute left-2.5 top-1/2 -translate-y-1/2"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2">
                    <Filter className="w-3.5 h-3.5 text-[#C9A227]" />
                    <select
                      value={invCategory}
                      onChange={(e) => setInvCategory(e.target.value)}
                      className="bg-transparent text-xs text-white focus:outline-none"
                    >
                      <option value="ALL" className="bg-[#0A192F]">كل التصنيفات</option>
                      {categoriesList.map((cat) => (
                        <option key={cat} value={cat} className="bg-[#0A192F]">
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <select
                    value={invStatusFilter}
                    onChange={(e) => setInvStatusFilter(e.target.value as InventoryFilter)}
                    className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="ALL">جميع الحالات ({branchScopedMedicines.length})</option>
                    <option value="LOW">مخزون منخفض</option>
                    <option value="OUT">نافد (0)</option>
                    <option value="EXPIRING">قريب الانتهاء / منتهي</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsUnitsModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#C9A227]/60 text-[#C9A227] text-xs font-bold whitespace-nowrap"
                  >
                    <Scale className="w-4 h-4" />
                    <span>إضافة وحدات</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setImportModalTarget("MEDICINES")}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 text-sky-400" />
                    <span>استيراد / قالب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportRowsToExcel(
                        `pharmacy_inventory_${activeSlug}`,
                        "المخزون",
                        filteredInventory.map((m) => ({
                          "اسم الصنف": m.name,
                          "الباركود": m.barcode || "",
                          "التصنيف": m.category || "",
                          "الوحدة": medUnitMap[m.id] || "علبة",
                          "سعر الشراء": m.purchase_price,
                          "سعر البيع": m.selling_price,
                          "الكمية": m.quantity,
                          "حد التنبيه": m.min_quantity,
                          "تاريخ الانتهاء": m.expiry_date || "",
                        }))
                      );
                      pushToast("success", "تم تصدير المخزون إلى ملف Excel.");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>تصدير Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={openNewMedicineModal}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة صنف جديد</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-300">تصنيف المخزون:</span>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "ALL", label: "الكل" },
                      { id: "FRONT_STORE", label: "بضاعة الواجهة" },
                      { id: "CLEARANCE", label: "بضاعة التصفية" },
                      { id: "CONSIGNMENT", label: "بضاعة الأمانة" },
                    ] as Array<{ id: "ALL" | StockCategory; label: string }>
                  ).map((catBtn) => (
                    <button
                      key={catBtn.id}
                      type="button"
                      onClick={() => setInvStockCategoryFilter(catBtn.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border whitespace-nowrap transition-colors cursor-pointer ${
                        invStockCategoryFilter === catBtn.id
                          ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                          : "bg-[#0A192F] text-slate-200 border-[#1E3A8A] hover:border-[#C9A227]"
                      }`}
                    >
                      {catBtn.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl overflow-x-hidden">
                {filteredInventory.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <Package className="w-10 h-10 text-slate-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-200">لا توجد أصناف مطابقة</p>
                    <button
                      type="button"
                      onClick={openNewMedicineModal}
                      className="px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold"
                    >
                      إضافة صنف جديد
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] border-b border-[#1E3A8A]/60 text-slate-300">
                        <tr>
                          <th className="py-3 px-4 font-semibold">الصنف / الباركود</th>
                          <th className="py-3 px-3 font-semibold">التصنيف</th>
                          <th className="py-3 px-3 font-semibold">الرصيد / الحد</th>
                          <th className="py-3 px-3 font-semibold">سعر الشراء</th>
                          <th className="py-3 px-3 font-semibold">سعر البيع</th>
                          <th className="py-3 px-3 font-semibold">تاريخ الصلاحية</th>
                          <th className="py-3 px-3 font-semibold">الحالة</th>
                          <th className="py-3 px-3 font-semibold">النشر في المتجر</th>
                          <th className="py-3 px-4 font-semibold">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/40">
                        {paginatedInventory.map((med) => {
                          const status = getMedStatus(med);
                          const isConfirmingDelete = confirmDeleteMedId === med.id;
                          const stockCat = normalizeMedStockCategory(med.stock_category);
                          return (
                            <tr key={med.id} className="hover:bg-[#0A192F]/50">
                              <td className="py-3 px-4">
                                <div className="font-bold text-white text-sm flex flex-wrap items-center gap-1.5">
                                  <span>{med.name}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#0A192F] border border-[#1E3A8A]/70 text-[10px] font-normal text-[#C9A227]">
                                    {medUnitMap[med.id] || "علبة"}
                                  </span>
                                </div>
                                <div className="text-[11px] font-mono text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                                  <span>{med.barcode || "بدون باركود"}</span>
                                  {(() => {
                                    const whInfo = getMedicineWarehouseInfo(med);
                                    if (!whInfo.warehouseName) return null;
                                    return (
                                      <span className="font-sans px-1.5 py-0.5 rounded bg-teal-950/60 border border-teal-700/50 text-teal-300 text-[10px]">
                                        {whInfo.warehouseName}
                                        {whInfo.branchName ? ` • ${whInfo.branchName}` : ""}
                                      </span>
                                    );
                                  })()}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-slate-300">
                                <div>{med.category || "أخرى"}</div>
                                <span className={`mt-1 inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                                  stockCat === "CLEARANCE"
                                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                    : stockCat === "CONSIGNMENT"
                                    ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                                    : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                }`}>
                                  {stockCat === "CLEARANCE" ? "بضاعة التصفية" : stockCat === "CONSIGNMENT" ? "بضاعة الأمانة" : "بضاعة الواجهة"}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums">
                                <span
                                  className={`font-bold ${
                                    med.quantity <= 0
                                      ? "text-red-400"
                                      : med.quantity <= med.min_quantity
                                      ? "text-amber-300"
                                      : "text-emerald-300"
                                  }`}
                                >
                                  {med.quantity}
                                </span>
                                <span className="text-slate-500"> / {med.min_quantity}</span>
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums text-slate-300">
                                {formatMoneyValue(med.purchase_price, selectedCurrency)}
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums font-bold text-[#C9A227]">
                                {formatMoneyValue(med.selling_price, selectedCurrency)}
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums text-slate-300">
                                {med.expiry_date || "—"}
                              </td>
                              <td className="py-3 px-3">
                                <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${status.tone}`}>
                                  {status.label}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                {med.is_published ? (
                                  <span className="inline-block px-2 py-0.5 rounded border text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border-emerald-500/30">
                                    منشور
                                  </span>
                                ) : (
                                  <span className="inline-block px-2 py-0.5 rounded border text-[11px] font-semibold bg-slate-800 text-slate-400 border-slate-700">
                                    غير منشور
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {isConfirmingDelete ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={deletingMedId === med.id}
                                      onClick={() => handleDeleteMedicine(med.id)}
                                      className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold"
                                    >
                                      {deletingMedId === med.id ? "جاري الحذف..." : "تأكيد الحذف"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteMedId(null)}
                                      className="px-2 py-1 rounded bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-[11px]"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditMedicineModal(med)}
                                      title="تعديل"
                                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => triggerRestockForMedicine(med)}
                                      title="توريد كمية"
                                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-emerald-400 text-emerald-300"
                                    >
                                      <Truck className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteMedId(med.id)}
                                      title="حذف"
                                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-red-400 text-red-300"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {filteredInventory.length > INV_PAGE_SIZE && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[#1E3A8A]/60 bg-[#0A192F] text-xs text-slate-300">
                        <span>
                          عرض {(safeInvPage - 1) * INV_PAGE_SIZE + 1} -{" "}
                          {Math.min(safeInvPage * INV_PAGE_SIZE, filteredInventory.length)} من أصل{" "}
                          <strong className="text-white">{filteredInventory.length}</strong> صنف
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setInvPage((p) => Math.max(1, p - 1))}
                            disabled={safeInvPage <= 1}
                            className="px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white font-bold disabled:opacity-40 cursor-pointer"
                          >
                            السابق
                          </button>
                          <span className="font-mono text-[#C9A227]">
                            {safeInvPage} / {invTotalPages}
                          </span>
                          <button
                            type="button"
                            onClick={() => setInvPage((p) => Math.min(invTotalPages, p + 1))}
                            disabled={safeInvPage >= invTotalPages}
                            className="px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white font-bold disabled:opacity-40 cursor-pointer"
                          >
                            التالي
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================
              TAB 4: PURCHASES (المشتريات والتوريد)
             ============================================================ */}
          {activeTab === "PURCHASES" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSubmitPurchase}
                className="xl:col-span-7 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-white">تسجيل فاتورة مشتريات / توريد مخزني</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      يُحدّث أرصدة المخزون ويزيد رصيد المورد المستحق تلقائياً
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <BackButton />
                    <button
                      type="button"
                      onClick={() => setIsCameraInvoiceModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-xs font-black text-slate-950 shadow cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>قراءة فاتورة المشتريات بالكاميرا</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        openSupplierModal();
                        setActiveTab("SUPPLIERS");
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#C9A227]/60 text-xs font-semibold text-[#C9A227]"
                    >
                      <Building2 className="w-3.5 h-3.5" />
                      <span>إدارة الموردين</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">المورد *</label>
                    <select
                      value={selectedSupplierId}
                      onChange={(e) => setSelectedSupplierId(e.target.value)}
                      required
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    >
                      <option value="">-- اختر المورد --</option>
                      {availableSuppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.phone ? `(${s.phone})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">رقم المرجع / الفاتورة</label>
                    <input
                      type="text"
                      value={purchaseRefNumber}
                      onChange={(e) => setPurchaseRefNumber(e.target.value)}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">تاريخ التوريد</label>
                    <input
                      type="date"
                      value={purchaseDate}
                      onChange={(e) => setPurchaseDate(e.target.value)}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">طريقة سداد المشتريات</label>
                    <select
                      value={purchasePaymentMethod}
                      onChange={(e) => setPurchasePaymentMethod(e.target.value as "CREDIT" | "CASH" | "TRANSFER")}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    >
                      <option value="CREDIT">آجل (على حساب المورد)</option>
                      <option value="CASH">نقدي (من الصندوق الرئيسي)</option>
                      <option value="TRANSFER">حوالة / بنك</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-200">أصناف فاتورة الشراء</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPurchaseLines((prev) => [
                          ...prev,
                          createEmptyPurchaseLine(sortUnitsForPurchase(pharmacyUnits)[0]?.name || "كرتون"),
                        ])
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة سطر</span>
                    </button>
                  </div>

                  {purchaseLines.map((line, index) => (
                    <div
                      key={line.tempId}
                      className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-[#C9A227] font-bold">#{index + 1}</span>
                          <div className="inline-flex rounded-lg border border-[#1E3A8A] overflow-hidden text-[11px]">
                            <button
                              type="button"
                              onClick={() => updatePurchaseLine(line.tempId, { mode: "EXISTING" })}
                              className={`px-2.5 py-1 font-semibold ${
                                line.mode === "EXISTING" ? "bg-[#1E3A8A] text-white" : "text-slate-400"
                              }`}
                            >
                              صنف مسجل
                            </button>
                            <button
                              type="button"
                              onClick={() => updatePurchaseLine(line.tempId, { mode: "NEW", medicineId: "" })}
                              className={`px-2.5 py-1 font-semibold ${
                                line.mode === "NEW" ? "bg-[#C9A227] text-[#0A192F]" : "text-slate-400"
                              }`}
                            >
                              صنف جديد
                            </button>
                          </div>
                        </div>
                        {purchaseLines.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPurchaseLines((prev) => prev.filter((p) => p.tempId !== line.tempId))
                            }
                            className="text-red-400 hover:text-red-300 text-xs flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>إزالة</span>
                          </button>
                        )}
                      </div>

                      {line.mode === "EXISTING" ? (
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">اختر الصنف من المخزون</label>
                          <select
                            value={line.medicineId}
                            onChange={(e) => updatePurchaseLine(line.tempId, { medicineId: e.target.value })}
                            className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                          >
                            <option value="">-- اختر الصنف --</option>
                            {medicines.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} (الرصيد الحالي: {m.quantity})
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <input
                            type="text"
                            value={line.name}
                            onChange={(e) => updatePurchaseLine(line.tempId, { name: e.target.value })}
                            placeholder="اسم الصنف الجديد *"
                            className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                          />
                          <input
                            type="text"
                            value={line.barcode}
                            onChange={(e) => updatePurchaseLine(line.tempId, { barcode: e.target.value })}
                            placeholder="الباركود"
                            className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                          />
                          <select
                            value={line.category}
                            onChange={(e) => updatePurchaseLine(line.tempId, { category: e.target.value })}
                            className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                          >
                            {categoriesList.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">وحدة الشراء (الأكبر أولاً)</label>
                          <select
                            value={line.unit || sortUnitsForPurchase(pharmacyUnits)[0]?.name || "كرتون"}
                            onChange={(e) => updatePurchaseLine(line.tempId, { unit: e.target.value })}
                            className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                          >
                            {sortUnitsForPurchase(pharmacyUnits).map((u) => (
                              <option key={u.id} value={u.name}>
                                {u.name} (1 = {u.factor} {u.baseUnit})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">الكمية الموردة</label>
                          <input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) =>
                              updatePurchaseLine(line.tempId, { quantity: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                          />
                          {line.mode === "EXISTING" && line.medicineId && (() => {
                            const baseUnit = medUnitMap[line.medicineId] || "باكت";
                            const eqQty = Math.round(
                              convertUnitQuantity(line.quantity, line.unit || baseUnit, baseUnit, pharmacyUnits)
                            );
                            return eqQty !== line.quantity ? (
                              <span className="block text-[10px] text-emerald-300 mt-0.5 font-mono">
                                = {eqQty} {baseUnit} بالمخزون
                              </span>
                            ) : null;
                          })()}
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">سعر الشراء</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.purchasePrice}
                            onChange={(e) =>
                              updatePurchaseLine(line.tempId, { purchasePrice: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">سعر البيع</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.sellingPrice}
                            onChange={(e) =>
                              updatePurchaseLine(line.tempId, { sellingPrice: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">تاريخ الصلاحية</label>
                          <input
                            type="date"
                            value={line.expiryDate}
                            onChange={(e) => updatePurchaseLine(line.tempId, { expiryDate: e.target.value })}
                            className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">ملاحظات التوريد</label>
                  <input
                    type="text"
                    value={purchaseNotes}
                    onChange={(e) => setPurchaseNotes(e.target.value)}
                    placeholder="رقم التشغيلة أو شروط التسليم (اختياري)..."
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>

                <div className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <span className="text-xs text-slate-400">إجمالي تكلفة فاتورة التوريد</span>
                    <p className="text-lg font-bold font-mono tabular-nums text-[#C9A227]">
                      {formatMoneyValue(purchaseTotalCost, selectedCurrency)}
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmittingPurchase}
                    className="px-5 py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs whitespace-nowrap disabled:opacity-50"
                  >
                    {isSubmittingPurchase ? "جاري التوريد وتحديث المخزون..." : "اعتماد فاتورة الشراء وتوريد المخزون"}
                  </button>
                </div>
              </form>

              <div className="xl:col-span-5 space-y-6">
                <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white">سجل فواتير التوريد المعتمدة</h3>
                    {purchaseSearch.trim() && (
                      <span className="text-[11px] font-mono text-[#C9A227]">
                        نتائج البحث: {filteredPurchaseLogs.length} من {purchaseLogs.length}
                      </span>
                    )}
                  </div>

                  {purchaseLogs.length > 0 && (
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={purchaseSearch}
                        onChange={(e) => setPurchaseSearch(e.target.value)}
                        placeholder="بحث برقم المرجع، المورد، الصنف، التاريخ، أو نطاق التكلفة (100-500)..."
                        className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-8 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                      />
                      {purchaseSearch && (
                        <button
                          type="button"
                          onClick={() => setPurchaseSearch("")}
                          aria-label="مسح البحث"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  {purchaseLogs.length === 0 ? (
                    <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-6 text-center">
                      <p className="text-xs text-slate-400">لم يتم تسجيل فواتير توريد في هذه الجلسة بعد.</p>
                    </div>
                  ) : filteredPurchaseLogs.length === 0 ? (
                    <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-6 text-center space-y-2">
                      <p className="text-xs text-slate-300 font-semibold">لا توجد فواتير شراء مطابقة للبحث</p>
                      <button
                        type="button"
                        onClick={() => setPurchaseSearch("")}
                        className="px-3 py-1 rounded bg-[#1E3A8A] text-white text-[11px] font-semibold"
                      >
                        مسح البحث
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5 lg:max-h-[520px] lg:overflow-y-auto pl-1">
                      {filteredPurchaseLogs.map((log) => (
                        <div
                          key={log.id}
                          className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3.5 space-y-1.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-[#C9A227]">{log.referenceNumber}</span>
                            <span className="font-mono text-[11px] text-slate-400">{log.date}</span>
                          </div>
                          <div className="flex items-center justify-between text-slate-200">
                            <span>المورد: {log.supplierName}</span>
                            <span className="font-mono font-bold text-emerald-300">
                              {formatMoneyValue(log.totalCost, selectedCurrency)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <p className="text-[11px] text-slate-400">
                              {log.itemsCount} صنف ({log.totalUnits} وحدة)
                              {log.notes ? ` • ${log.notes}` : ""}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPurchaseForPrint(log);
                                setPrintTarget("PURCHASE");
                                triggerPortalPrint(setIsPrintMode);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1E3A8A] hover:bg-blue-700 text-white text-[11px] font-semibold shrink-0"
                            >
                              <Printer className="w-3 h-3 text-[#C9A227]" />
                              <span>طباعة فاتورة مشتريات</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ============================================================
              TAB 5B: UNIFIED ACCOUNTS RECEIVABLE (المدينون والذمم AR)
             ============================================================ */}
          {activeTab === "CUSTOMERS_AR" && (
            <ModuleErrorBoundary moduleName="المدينون والذمم (AR)">
              <UnifiedARPanel
                activeSlug={activeSlug}
                branchId={effectiveActiveBranchId || undefined}
                defaultCurrency={selectedCurrency}
                onNotify={pushToast}
              />
            </ModuleErrorBoundary>
          )}

          {/* ============================================================
              TAB 5: CUSTOMERS (العملاء)
             ============================================================ */}
          {activeTab === "CUSTOMERS" && (
            <div className="space-y-4">
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSearchCustomers(customerSearch);
                        }
                      }}
                      placeholder="بحث ذكي باسم العميل أو رقم الهاتف..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-9 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                    />
                    {isSearchingCustomers ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#C9A227] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                    ) : customerSearch ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerSearch("");
                          void handleSearchCustomers("");
                        }}
                        title="مسح البحث"
                        className="text-slate-400 hover:text-white absolute left-2.5 top-1/2 -translate-y-1/2"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-xs">
                    <span className="text-slate-400 ml-2">إجمالي ذمم العملاء:</span>
                    <span className="font-mono font-bold text-[#C9A227]">
                      {formatMoneyValue(dashboardMetrics.totalCustomerReceivables, selectedCurrency)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setImportModalTarget("CUSTOMERS")}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 text-sky-400" />
                    <span>استيراد / قالب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportRowsToExcel(
                        `pharmacy_customers_${activeSlug}`,
                        "العملاء",
                        filteredCustomers.map((c) => ({
                          "اسم العميل": c.name,
                          "الهاتف": c.phone || "",
                          "العنوان": c.address || "",
                          "الرصيد": c.balance,
                        }))
                      );
                      pushToast("success", "تم تصدير قائمة العملاء إلى Excel.");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>تصدير Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openCustomerModal()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة عميل</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl overflow-x-hidden">
                {filteredCustomers.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <Users className="w-10 h-10 text-slate-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-200">لا يوجد عملاء مسجلون بعد</p>
                    <button
                      type="button"
                      onClick={() => openCustomerModal()}
                      className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold"
                    >
                      إضافة أول عميل
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] border-b border-[#1E3A8A]/60 text-slate-300">
                        <tr>
                          <th className="py-3 px-4 font-semibold">اسم العميل</th>
                          <th className="py-3 px-3 font-semibold">الهاتف</th>
                          <th className="py-3 px-3 font-semibold">العنوان</th>
                          <th className="py-3 px-3 font-semibold">الرصيد المستحق (الذمة)</th>
                          <th className="py-3 px-3 font-semibold">سقف الائتمان / الحالة</th>
                          <th className="py-3 px-3 font-semibold">عدد الفواتير</th>
                          <th className="py-3 px-4 font-semibold">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/40">
                        {filteredCustomers.map((cust) => {
                          const custInvoicesCount = sales.filter(
                            (s) => s.customer_id === cust.id || s.customer_name === cust.name
                          ).length;
                          const isConfirming = confirmDeleteCustomerId === cust.id;

                          return (
                            <tr key={cust.id} className="hover:bg-[#0A192F]/50">
                              <td className="py-3 px-4 font-bold text-white text-sm">{cust.name}</td>
                              <td className="py-3 px-3 font-mono text-slate-300">{cust.phone || "—"}</td>
                              <td className="py-3 px-3 text-slate-300">{cust.address || "—"}</td>
                              <td className="py-3 px-3 font-mono tabular-nums font-bold">
                                <span className={cust.balance > 0 ? "text-amber-300" : "text-emerald-300"}>
                                  {formatMoneyValue(cust.balance, selectedCurrency)}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex flex-col items-start gap-1">
                                  <span className="font-mono tabular-nums text-slate-200">
                                    {(cust.credit_limit || 0) > 0
                                      ? formatMoneyValue(cust.credit_limit || 0, selectedCurrency)
                                      : "مفتوح (0)"}
                                  </span>
                                  {cust.credit_hold && (
                                    <span className="px-2 py-0.5 rounded bg-rose-950/70 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                                      موقوف ائتمانياً
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-300">{custInvoicesCount}</td>
                              <td className="py-3 px-4">
                                {isConfirming ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteCustomer(cust.id)}
                                      className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-bold"
                                    >
                                      تأكيد الحذف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCustomerId(null)}
                                      className="px-2 py-1 rounded bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-[11px]"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => setAttestationCustomer(cust)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500 hover:text-[#0A192F] text-[11px] font-semibold transition cursor-pointer"
                                    >
                                      <FileCheck2 className="w-3 h-3" />
                                      <span>مصادقة الرصيد</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setCorrespondenceCustomer(cust)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300 hover:bg-sky-500 hover:text-[#0A192F] text-[11px] font-semibold transition cursor-pointer"
                                    >
                                      <FileText className="w-3 h-3" />
                                      <span>نماذج المخاطبة</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPartyStatement("CUSTOMER", cust.id, false)}
                                      className="px-2.5 py-1 rounded bg-[#1E3A8A] hover:bg-blue-700 text-white text-[11px] font-semibold"
                                    >
                                      كشف حساب
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openVoucherForParty("RECEIPT", cust.id, cust.name)}
                                      className="px-2.5 py-1 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold"
                                    >
                                      سند قبض
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setViewingCustomerHistory(cust)}
                                      className="px-2.5 py-1 rounded bg-[#0A192F] border border-[#1E3A8A] text-slate-200 text-[11px]"
                                    >
                                      المشتريات
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openCustomerModal(cust)}
                                      title="تعديل"
                                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCustomerId(cust.id)}
                                      title="حذف"
                                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-red-400 text-red-300"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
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
          )}

          {/* ============================================================
              TAB 6: SUPPLIERS (الموردين وشركات التوريد)
             ============================================================ */}
          {activeTab === "SUPPLIERS" && (
            <div className="space-y-4">
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={supplierSearch}
                      onChange={(e) => setSupplierSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleSearchSuppliers(supplierSearch);
                        }
                      }}
                      placeholder="بحث ذكي باسم المورد أو رقم الهاتف..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-9 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                    />
                    {isSearchingSuppliers ? (
                      <Loader2 className="w-3.5 h-3.5 text-[#C9A227] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
                    ) : supplierSearch ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSupplierSearch("");
                          void handleSearchSuppliers("");
                        }}
                        title="مسح البحث"
                        className="text-slate-400 hover:text-white absolute left-2.5 top-1/2 -translate-y-1/2"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : null}
                  </div>
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-xs">
                    <span className="text-slate-400 ml-2">إجمالي مستحقات الموردين:</span>
                    <span className="font-mono font-bold text-[#C9A227]">
                      {formatMoneyValue(dashboardMetrics.totalSupplierPayables, selectedCurrency)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setImportModalTarget("SUPPLIERS")}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 text-sky-400" />
                    <span>استيراد / قالب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      exportRowsToExcel(
                        `pharmacy_suppliers_${activeSlug}`,
                        "الموردين",
                        filteredSuppliers.map((s) => ({
                          "اسم المورد": s.name,
                          "الهاتف": s.phone || "",
                          "العنوان": s.address || "",
                          "الرصيد المستحق": s.balance,
                        }))
                      );
                      pushToast("success", "تم تصدير قائمة الموردين إلى Excel.");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>تصدير Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSupplierModal()}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة مورد / شركة توريد</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl overflow-x-hidden">
                {filteredSuppliers.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <Building2 className="w-10 h-10 text-slate-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-200">لا يوجد موردون مسجلون بعد</p>
                    <button
                      type="button"
                      onClick={() => openSupplierModal()}
                      className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold"
                    >
                      إضافة أول مورد
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] border-b border-[#1E3A8A]/60 text-slate-300">
                        <tr>
                          <th className="py-3 px-4 font-semibold">المورد / الشركة</th>
                          <th className="py-3 px-3 font-semibold">الهاتف</th>
                          <th className="py-3 px-3 font-semibold">العنوان</th>
                          <th className="py-3 px-3 font-semibold">الرصيد المستحق للمورد</th>
                          <th className="py-3 px-3 font-semibold">توريدات الجلسة</th>
                          <th className="py-3 px-4 font-semibold">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/40">
                        {filteredSuppliers.map((sup) => {
                          const supSupplyCount = purchaseLogs.filter((l) => l.supplierId === sup.id).length;
                          const isConfirming = confirmDeleteSupplierId === sup.id;

                          return (
                            <tr key={sup.id} className="hover:bg-[#0A192F]/50">
                              <td className="py-3 px-4 font-bold text-white text-sm">{sup.name}</td>
                              <td className="py-3 px-3 font-mono text-slate-300">{sup.phone || "—"}</td>
                              <td className="py-3 px-3 text-slate-300">{sup.address || "—"}</td>
                              <td className="py-3 px-3 font-mono tabular-nums font-bold">
                                <span className={sup.balance > 0 ? "text-amber-300" : "text-emerald-300"}>
                                  {formatMoneyValue(sup.balance, selectedCurrency)}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-300">{supSupplyCount}</td>
                              <td className="py-3 px-4">
                                {isConfirming ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSupplier(sup.id)}
                                      className="px-2.5 py-1 rounded bg-red-600 text-white text-[11px] font-bold"
                                    >
                                      تأكيد الحذف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteSupplierId(null)}
                                      className="px-2 py-1 rounded bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-[11px]"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPartyStatement("SUPPLIER", sup.id, false)}
                                      className="px-2.5 py-1 rounded bg-[#0A192F] border border-[#C9A227]/60 text-[#C9A227] text-[11px] font-semibold"
                                    >
                                      كشف حساب
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openVoucherForParty("PAYMENT", sup.id, sup.name)}
                                      className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-semibold"
                                    >
                                      سند صرف
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedSupplierId(sup.id);
                                        setActiveTab("PURCHASES");
                                      }}
                                      className="px-2.5 py-1 rounded bg-[#1E3A8A] text-white text-[11px] font-semibold"
                                    >
                                      توريد
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openSupplierModal(sup)}
                                      title="تعديل"
                                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteSupplierId(sup.id)}
                                      title="حذف"
                                      className="p-1.5 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-red-400 text-red-300"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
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
          )}

          {/* ============================================================
              TAB 7: INVOICES & RETURNS (الفواتير والمرتجعات)
             ============================================================ */}
          {activeTab === "INVOICES" && (
            <div className="space-y-4">
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex flex-1 flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[240px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={invoiceSearch}
                      onChange={(e) => setInvoiceSearch(e.target.value)}
                      placeholder="بحث برقم الفاتورة، العميل، الصنف، التاريخ، الدفع، أو المبلغ (100-500)..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-8 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                    />
                    {invoiceSearch && (
                      <button
                        type="button"
                        onClick={() => setInvoiceSearch("")}
                        aria-label="مسح البحث"
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <select
                    value={invoiceStatusFilter}
                    onChange={(e) => setInvoiceStatusFilter(e.target.value as "ALL" | "COMPLETED" | "RETURNED")}
                    className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="ALL">جميع الفواتير ({sales.length})</option>
                    <option value="COMPLETED">فواتير مكتملة</option>
                    <option value="RETURNED">فواتير مرتجعة</option>
                  </select>
                  {(invoiceSearch.trim() || invoiceStatusFilter !== "ALL") && (
                    <span className="text-[11px] font-mono text-[#C9A227] bg-[#0A192F] border border-[#1E3A8A]/70 rounded-lg px-2.5 py-1.5">
                      نتائج البحث: {filteredInvoices.length} من {sales.length}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      exportRowsToExcel(
                        `pharmacy_invoices_${activeSlug}`,
                        "الفواتير",
                        filteredInvoices.map((s) => ({
                          "رقم الفاتورة": s.invoice_number,
                          "التاريخ": formatDateTime(s.created_at),
                          "العميل": s.customer_name || "عميل نقدي",
                          "طريقة الدفع": PAYMENT_METHOD_LABELS[(s.payment_method || "").toUpperCase()] || s.payment_method,
                          "الخصم": s.discount,
                          "الصافي": s.total_amount,
                          "الحالة": s.status === "RETURNED" ? "مرتجع" : "مكتملة",
                        }))
                      );
                      pushToast("success", "تم تصدير جدول الفواتير إلى Excel.");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                    <span>تصدير Excel</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("POS")}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>فاتورة بيع جديدة</span>
                  </button>
                </div>
              </div>

              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl overflow-x-hidden">
                {filteredInvoices.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <Receipt className="w-10 h-10 text-slate-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-200">لا توجد فواتير مطابقة</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] border-b border-[#1E3A8A]/60 text-slate-300">
                        <tr>
                          <th className="py-3 px-4 font-semibold">رقم الفاتورة</th>
                          <th className="py-3 px-3 font-semibold">التاريخ</th>
                          <th className="py-3 px-3 font-semibold">العميل</th>
                          <th className="py-3 px-3 font-semibold">الأصناف</th>
                          <th className="py-3 px-3 font-semibold">الدفع</th>
                          <th className="py-3 px-3 font-semibold">الخصم</th>
                          <th className="py-3 px-3 font-semibold">الصافي</th>
                          <th className="py-3 px-3 font-semibold">الحالة</th>
                          <th className="py-3 px-4 font-semibold">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/40">
                        {filteredInvoices.map((sale) => {
                          const isReturned = sale.status === "RETURNED";
                          const isConfirmingReturn = confirmReturnSaleId === sale.id;
                          return (
                            <tr key={sale.id} className="hover:bg-[#0A192F]/50">
                              <td className="py-3 px-4 font-mono font-bold text-[#C9A227]">
                                {sale.invoice_number}
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-300">
                                {formatDateTime(sale.created_at)}
                              </td>
                              <td className="py-3 px-3 text-white font-medium">{sale.customer_name || "عميل نقدي"}</td>
                              <td className="py-3 px-3 font-mono text-slate-300">
                                {(sale.items || []).length} صنف
                              </td>
                              <td className="py-3 px-3 text-slate-300">
                                {PAYMENT_METHOD_LABELS[(sale.payment_method || "").toUpperCase()] || sale.payment_method}
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums text-amber-300">
                                {formatMoneyValue(sale.discount, selectedCurrency)}
                              </td>
                              <td className="py-3 px-3 font-mono tabular-nums font-bold text-emerald-300">
                                {formatMoneyValue(sale.total_amount, selectedCurrency)}
                              </td>
                              <td className="py-3 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                    isReturned
                                      ? "bg-red-500/15 text-red-300 border-red-500/40"
                                      : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                                  }`}
                                >
                                  {isReturned ? "مرتجع" : "مكتملة"}
                                </span>
                              </td>
                              <td className="py-3 px-4">
                                {isConfirmingReturn ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={returningSaleId === sale.id}
                                      onClick={() => handleReturnInvoice(sale)}
                                      className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold"
                                    >
                                      {returningSaleId === sale.id ? "جاري الإرجاع..." : "تأكيد المرتجع"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmReturnSaleId(null)}
                                      className="px-2 py-1 rounded bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-[11px]"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedSaleReceipt(sale)}
                                        className="px-2.5 py-1 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 text-[11px] font-semibold"
                                      >
                                        معاينة
                                      </button>
                                      {(() => {
                                        const text = buildSaleShareText(
                                          sale,
                                          settings.pharmacy_name || defaultTenantName,
                                          selectedCurrency,
                                          settings.tax_number
                                        );
                                        const custPhone = customers.find((c) => c.id === sale.customer_id)?.phone;
                                        return (
                                          <>
                                            <a
                                              href={getWhatsAppShareUrl(text, custPhone)}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              title="مشاركة عبر واتساب"
                                              className="p-1.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30"
                                            >
                                              <MessageCircle className="w-3.5 h-3.5" />
                                            </a>
                                            <a
                                              href={getTelegramShareUrl(text)}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              title="مشاركة عبر تليجرام"
                                              className="p-1.5 rounded bg-sky-600/20 border border-sky-500/40 text-sky-300 hover:bg-sky-600/30"
                                            >
                                              <Send className="w-3.5 h-3.5" />
                                            </a>
                                            <a
                                              href={getSmsShareUrl(text, custPhone)}
                                              title="إرسال رسالة نصية"
                                              className="p-1.5 rounded bg-slate-600/20 border border-slate-500/40 text-slate-200 hover:bg-slate-600/30"
                                            >
                                              <Smartphone className="w-3.5 h-3.5" />
                                            </a>
                                          </>
                                        );
                                      })()}
                                      {!isReturned && (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmReturnSaleId(sale.id)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 text-[11px] font-semibold"
                                        >
                                          <RotateCcw className="w-3 h-3" />
                                          <span>مرتجع</span>
                                        </button>
                                      )}
                                    </div>
                                )}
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
          )}

          {/* ============================================================
              TAB 8: VOUCHERS (السندات - قبض وصرف)
             ============================================================ */}
          {activeTab === "VOUCHERS" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Issue Voucher Form */}
              <form
                onSubmit={handleSubmitVoucher}
                className="xl:col-span-5 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4"
              >
                <div className="border-b border-[#1E3A8A]/50 pb-3">
                  <h2 className="text-base font-bold text-white">إصدار سند مالي (قبض / صرف)</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    يُحدّث رصيد العميل (في القبض) أو المورد (في الصرف) تلقائياً في قاعدة البيانات
                  </p>
                </div>

                {/* Voucher Type Toggle */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setVoucherType("RECEIPT");
                      setVoucherPartyId("");
                      setVoucherPartyName("");
                    }}
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-xs font-bold transition-colors ${
                      voucherType === "RECEIPT"
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                        : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-400"
                    }`}
                  >
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>سند قبض (من عميل)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVoucherType("PAYMENT");
                      setVoucherPartyId("");
                      setVoucherPartyName("");
                    }}
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-xs font-bold transition-colors ${
                      voucherType === "PAYMENT"
                        ? "bg-amber-500/20 border-amber-400 text-amber-200"
                        : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-400"
                    }`}
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    <span>سند صرف (لمورد)</span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    {voucherType === "RECEIPT" ? "اختر العميل" : "اختر المورد"}
                  </label>
                  <select
                    value={voucherPartyId}
                    onChange={(e) => {
                      const pid = e.target.value;
                      setVoucherPartyId(pid);
                      if (voucherType === "RECEIPT") {
                        const c = customers.find((item) => item.id === pid);
                        if (c) setVoucherPartyName(c.name);
                      } else {
                        const s = suppliers.find((item) => item.id === pid);
                        if (s) setVoucherPartyName(s.name);
                      }
                    }}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="">-- اختيار من القائمة (أو اكتب الاسم يدوياً بالأسفل) --</option>
                    {voucherType === "RECEIPT"
                      ? customers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} (الرصيد: {formatMoneyValue(c.balance, selectedCurrency)})
                          </option>
                        ))
                      : suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} (الرصيد: {formatMoneyValue(s.balance, selectedCurrency)})
                          </option>
                        ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">اسم المستفيد / الدافع *</label>
                  <input
                    type="text"
                    required
                    value={voucherPartyName}
                    onChange={(e) => setVoucherPartyName(e.target.value)}
                    placeholder={voucherType === "RECEIPT" ? "اسم العميل..." : "اسم المورد / الجهة..."}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">المبلغ *</label>
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      required
                      value={voucherAmount}
                      onChange={(e) => setVoucherAmount(e.target.value)}
                      placeholder="0"
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">تاريخ السند</label>
                    <input
                      type="date"
                      value={voucherDate}
                      onChange={(e) => setVoucherDate(e.target.value)}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">طريقة الدفع</label>
                  <select
                    value={voucherPaymentMethod}
                    onChange={(e) => setVoucherPaymentMethod(e.target.value as "CASH" | "CARD" | "TRANSFER")}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="CASH">نقدي</option>
                    <option value="CARD">بطاقة / شبكة</option>
                    <option value="TRANSFER">حوالة بنكية</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">البيان / الملاحظات</label>
                  <textarea
                    rows={2}
                    value={voucherNotes}
                    onChange={(e) => setVoucherNotes(e.target.value)}
                    placeholder="سداد دفعة من الحساب..."
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingVoucher}
                  className="w-full py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs disabled:opacity-50"
                >
                  {isSubmittingVoucher
                    ? "جاري الحفظ..."
                    : voucherType === "RECEIPT"
                    ? "حفظ سند القبض وتخفيض دين العميل"
                    : "حفظ سند الصرف وتخفيض رصيد المورد"}
                </button>
              </form>

              {/* Vouchers Table */}
              <section className="xl:col-span-7 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <BackButton />
                      <h3 className="text-base font-bold text-white">سجل السندات السابقة ({filteredVouchers.length})</h3>
                    </div>
                    {(voucherSearch.trim() || voucherFilterType !== "ALL") && (
                      <span className="text-[11px] font-mono text-[#C9A227]">
                        نتائج البحث: {filteredVouchers.length} من {vouchers.length}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 min-w-[210px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={voucherSearch}
                        onChange={(e) => setVoucherSearch(e.target.value)}
                        placeholder="بحث بالطرف، نوع السند، التاريخ، البيان، أو المبلغ (100-500)..."
                        className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-8 pl-7 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                      />
                      {voucherSearch && (
                        <button
                          type="button"
                          onClick={() => setVoucherSearch("")}
                          aria-label="مسح البحث"
                          className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <select
                      value={voucherFilterType}
                      onChange={(e) => setVoucherFilterType(e.target.value as "ALL" | VoucherType)}
                      className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                    >
                      <option value="ALL">الكل</option>
                      <option value="RECEIPT">سندات القبض</option>
                      <option value="PAYMENT">سندات الصرف</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        exportRowsToExcel(
                          `pharmacy_vouchers_${activeSlug}`,
                          "السندات",
                          filteredVouchers.map((v) => ({
                            "النوع": v.voucher_type === "RECEIPT" ? "سند قبض" : "سند صرف",
                            "التاريخ": v.voucher_date,
                            "الطرف": v.party_name,
                            "المبلغ": v.amount,
                            "البيان": v.notes || "",
                          }))
                        );
                        pushToast("success", "تم تصدير السندات إلى Excel.");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs text-slate-200 hover:border-[#C9A227]"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Excel</span>
                    </button>
                  </div>
                </div>

                {filteredVouchers.length === 0 ? (
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-8 text-center">
                    <Wallet className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">لا توجد سندات مسجلة حتى الآن.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] border-b border-[#1E3A8A]/60 text-slate-300">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">النوع</th>
                          <th className="py-2.5 px-3 font-semibold">التاريخ</th>
                          <th className="py-2.5 px-3 font-semibold">الطرف</th>
                          <th className="py-2.5 px-3 font-semibold">المبلغ</th>
                          <th className="py-2.5 px-3 font-semibold">البيان</th>
                          <th className="py-2.5 px-3 font-semibold">مشاركة وإرسال</th>
                          <th className="py-2.5 px-3 font-semibold">حذف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/40">
                        {filteredVouchers.map((v) => {
                          const isConfirming = confirmDeleteVoucherId === v.id;
                          const voucherShareText = buildVoucherShareText(
                            v,
                            settings.pharmacy_name || defaultTenantName,
                            selectedCurrency
                          );
                          return (
                            <tr key={v.id} className="hover:bg-[#0A192F]/50">
                              <td className="py-2.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${
                                    v.voucher_type === "RECEIPT"
                                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                                      : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                                  }`}
                                >
                                  {v.voucher_type === "RECEIPT" ? "سند قبض" : "سند صرف"}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono text-slate-300">{v.voucher_date}</td>
                              <td className="py-2.5 px-3 font-bold text-white">{v.party_name}</td>
                              <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-[#C9A227]">
                                {formatMoneyValue(v.amount, selectedCurrency)}
                              </td>
                              <td className="py-2.5 px-3 text-slate-300 max-w-[180px] truncate">{v.notes || "—"}</td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-1">
                                  <a
                                    href={getWhatsAppShareUrl(voucherShareText)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="مشاركة عبر واتساب"
                                    className="p-1 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600 hover:text-white"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                  </a>
                                  <a
                                    href={getTelegramShareUrl(voucherShareText)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="مشاركة عبر تليجرام"
                                    className="p-1 rounded bg-sky-600/20 border border-sky-500/40 text-sky-300 hover:bg-sky-600 hover:text-white"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </a>
                                  <a
                                    href={getSmsShareUrl(voucherShareText)}
                                    title="إرسال رسالة نصية SMS"
                                    className="p-1 rounded bg-slate-600/20 border border-slate-500/40 text-slate-300 hover:bg-slate-600 hover:text-white"
                                  >
                                    <Smartphone className="w-3.5 h-3.5" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyShareText(voucherShareText, "بيانات السند")}
                                    title="نسخ النص"
                                    className="p-1 rounded bg-[#0A192F] border border-[#1E3A8A] text-slate-300 hover:border-[#C9A227]"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedVoucherForPrint(v);
                                      setPrintTarget("VOUCHER");
                                      triggerPortalPrint(setIsPrintMode);
                                    }}
                                    title="طباعة السند"
                                    className="p-1 rounded bg-[#0A192F] border border-[#1E3A8A] text-[#C9A227] hover:border-[#C9A227]"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                              <td className="py-2.5 px-3">
                                {isConfirming ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteVoucher(v.id)}
                                      className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-bold"
                                    >
                                      تأكيد
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteVoucherId(null)}
                                      className="px-2 py-1 rounded bg-[#0A192F] text-slate-300 text-[10px]"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteVoucherId(v.id)}
                                    className="p-1 rounded bg-[#0A192F] border border-[#1E3A8A] hover:border-red-400 text-red-300"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ============================================================
              TAB 8B: EXPENSES & REVENUES (المصروفات والإيرادات)
             ============================================================ */}
          {activeTab === "EXPENSES_REVENUES" && (
            <ModuleErrorBoundary moduleName="المصروفات والإيرادات">
              <PharmacyExpensesRevenuesTab
                activeSlug={activeSlug}
                pharmacyName={settings.pharmacy_name || defaultTenantName}
                vouchers={branchScopedVouchers}
                selectedCurrency={selectedCurrency}
                onOpenAddModal={(defaultKind = "EXPENSE") => {
                  setQuickExpenseDefaultKind(defaultKind);
                  setIsQuickExpenseModalOpen(true);
                }}
                onNotify={pushToast}
              />
            </ModuleErrorBoundary>
          )}

          {/* ============================================================
              TAB 9: REPORTS (التقارير التحليلية)
             ============================================================ */}
          {activeTab === "REPORTS" && (
            <div className="space-y-6">
              {/* Sub-Navigation & Print/Export Actions */}
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: "ANALYTICS", label: "التحليلات والمبيعات" },
                    { id: "REVENUES_EXPENSES", label: "الإيرادات والمصروفات" },
                    { id: "PROFIT_LOSS", label: "حساب الأرباح والخسائر" },
                    { id: "INCOME_STATEMENT", label: "قائمة الدخل" },
                    { id: "BALANCE_SHEET", label: "الميزانية العمومية" },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setReportSubTab(item.id as typeof reportSubTab)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        reportSubTab === item.id
                          ? "bg-[#1E3A8A] border-[#C9A227] text-white"
                          : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-300 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintTarget("REPORT");
                      triggerPortalPrint(setIsPrintMode);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-xs font-semibold text-slate-200"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>طباعة</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await exportHtmlElementToPdf(
                        financialReportPrintRef.current,
                        `pharmacy_financial_report_${activeSlug}_${reportSubTab}`
                      );
                      if (ok) pushToast("success", "تم تصدير التقرير بصيغة PDF.");
                      else {
                        setPrintTarget("REPORT");
                        triggerPortalPrint(setIsPrintMode);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-xs font-semibold text-white"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportRowsToExcel(`pharmacy_financial_reports_${activeSlug}`, "القوائم المالية", [
                        { "البند": "إجمالي المبيعات الصافية", "القيمة": financialStatements.netSalesRevenue },
                        { "البند": "الخصومات الممنوحة", "القيمة": financialStatements.salesDiscounts },
                        { "البند": "المرتجعات المستبعدة", "القيمة": financialStatements.returnedSalesTotal },
                        { "البند": "تكلفة البضاعة المباعة (COGS)", "القيمة": financialStatements.estimatedCOGS },
                        { "البند": "مجمل الربح", "القيمة": financialStatements.grossProfit },
                        { "البند": "المصروفات التشغيلية", "القيمة": financialStatements.operatingExpenses },
                        { "البند": "صافي الربح", "القيمة": financialStatements.netProfit },
                        { "البند": "النقدية والبنك التقديرية", "القيمة": financialStatements.estimatedCashAndBank },
                        { "البند": "ذمم العملاء", "القيمة": financialStatements.accountsReceivable },
                        { "البند": "المخزون بالتكلفة", "القيمة": financialStatements.inventoryAtCost },
                        { "البند": "إجمالي الأصول", "القيمة": financialStatements.totalAssets },
                        { "البند": "ذمم الموردين (الالتزامات)", "القيمة": financialStatements.totalLiabilities },
                        { "البند": "صافي حقوق الملكية", "القيمة": financialStatements.netEquity },
                      ]);
                      pushToast("success", "تم تصدير التقارير المالية إلى Excel.");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>تصدير Excel</span>
                  </button>
                </div>
              </div>

              <div ref={financialReportPrintRef} className="space-y-6">
                {reportSubTab === "ANALYTICS" && (
                  <>
                    {/* Profit & Performance Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5">
                        <span className="text-xs text-slate-300">إجمالي المبيعات الصافية</span>
                        <p className="text-2xl font-bold font-mono tabular-nums text-white mt-2">
                          {formatMoneyValue(reportAnalytics.totalRevenue, selectedCurrency)}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          بعد استبعاد المرتجعات ({reportAnalytics.returnedCount})
                        </p>
                      </div>

                      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5">
                        <span className="text-xs text-slate-300">التكلفة التقديرية للمبيعات</span>
                        <p className="text-2xl font-bold font-mono tabular-nums text-slate-200 mt-2">
                          {formatMoneyValue(reportAnalytics.totalEstimatedCost, selectedCurrency)}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">محسوبة بسعر شراء الأصناف المباعة</p>
                      </div>

                      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5">
                        <span className="text-xs text-slate-300">صافي الربح التقديري</span>
                        <p className="text-2xl font-bold font-mono tabular-nums text-emerald-300 mt-2">
                          {formatMoneyValue(reportAnalytics.estimatedProfit, selectedCurrency)}
                        </p>
                        <p className="text-xs text-[#C9A227] mt-1 font-mono tabular-nums">
                          هامش الربح: {reportAnalytics.profitMargin.toFixed(1)}%
                        </p>
                      </div>

                      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5">
                        <span className="text-xs text-slate-300">الأصناف الراكدة (لم تُبع)</span>
                        <p className="text-2xl font-bold font-mono tabular-nums text-amber-300 mt-2">
                          {reportAnalytics.stagnantMedicines.length} صنف
                        </p>
                        <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                          قيمة المرتجعات: {formatMoneyValue(reportAnalytics.returnedTotal, selectedCurrency)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                      {/* Top Selling Medicines */}
                      <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-3">
                        <h3 className="text-base font-bold text-white">الأصناف الأكثر مبيعاً وربحية</h3>
                        {reportAnalytics.topSelling.length === 0 ? (
                          <div className="bg-[#0A192F] rounded-lg p-6 text-center text-xs text-slate-400">
                            لا توجد بيانات مبيعات مكتملة لعرضها بعد.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-right text-xs">
                              <thead>
                                <tr className="border-b border-[#1E3A8A]/50 text-slate-400">
                                  <th className="py-2 px-2">الصنف</th>
                                  <th className="py-2 px-2">الكمية المباعة</th>
                                  <th className="py-2 px-2">الإيراد</th>
                                  <th className="py-2 px-2">الربح التقديري</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#1E3A8A]/30">
                                {reportAnalytics.topSelling.map((row) => (
                                  <tr key={row.id}>
                                    <td className="py-2 px-2 font-bold text-white">{row.name}</td>
                                    <td className="py-2 px-2 font-mono text-[#C9A227]">{row.qty}</td>
                                    <td className="py-2 px-2 font-mono tabular-nums text-slate-200">
                                      {formatMoneyValue(row.revenue, selectedCurrency)}
                                    </td>
                                    <td className="py-2 px-2 font-mono tabular-nums text-emerald-300">
                                      {formatMoneyValue(row.profit, selectedCurrency)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </section>

                      {/* Stagnant Medicines */}
                      <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-3">
                        <h3 className="text-base font-bold text-white">تقرير الأصناف الراكدة (المتوفرة بلا حركة بيع)</h3>
                        {reportAnalytics.stagnantMedicines.length === 0 ? (
                          <div className="bg-[#0A192F] rounded-lg p-6 text-center text-xs text-emerald-300">
                            جميع الأصناف المتوفرة في المخزون عليها حركة بيع نشطة.
                          </div>
                        ) : (
                          <div className="overflow-x-auto lg:max-h-72 lg:overflow-y-auto">
                            <table className="w-full text-right text-xs">
                              <thead>
                                <tr className="border-b border-[#1E3A8A]/50 text-slate-400">
                                  <th className="py-2 px-2">الصنف</th>
                                  <th className="py-2 px-2">الكمية بالمخزون</th>
                                  <th className="py-2 px-2">رأس المال المجمد</th>
                                  <th className="py-2 px-2">الصلاحية</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#1E3A8A]/30">
                                {reportAnalytics.stagnantMedicines.slice(0, 12).map((med) => (
                                  <tr key={med.id}>
                                    <td className="py-2 px-2 font-medium text-white">{med.name}</td>
                                    <td className="py-2 px-2 font-mono text-amber-300">{med.quantity}</td>
                                    <td className="py-2 px-2 font-mono tabular-nums text-slate-200">
                                      {formatMoneyValue(med.quantity * med.purchase_price, selectedCurrency)}
                                    </td>
                                    <td className="py-2 px-2 font-mono text-slate-400">{med.expiry_date || "—"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </section>
                    </div>

                    {/* Daily Sales Report */}
                    <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-3">
                      <h3 className="text-base font-bold text-white">تقرير المبيعات اليومية التفصيلي</h3>
                      {reportAnalytics.dailySales.length === 0 ? (
                        <div className="bg-[#0A192F] rounded-lg p-6 text-center text-xs text-slate-400">
                          لا توجد مبيعات يومية مسجلة حتى الآن.
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-right text-xs">
                            <thead>
                              <tr className="border-b border-[#1E3A8A]/50 text-slate-400">
                                <th className="py-2 px-3">التاريخ</th>
                                <th className="py-2 px-3">عدد الفواتير المكتملة</th>
                                <th className="py-2 px-3">إجمالي الخصومات</th>
                                <th className="py-2 px-3">صافي المبيعات اليومية</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#1E3A8A]/30">
                              {reportAnalytics.dailySales.map((d) => (
                                <tr key={d.date}>
                                  <td className="py-2.5 px-3 font-mono text-[#C9A227]">{d.date}</td>
                                  <td className="py-2.5 px-3 font-mono text-white">{d.count}</td>
                                  <td className="py-2.5 px-3 font-mono tabular-nums text-amber-300">
                                    {formatMoneyValue(d.discount, selectedCurrency)}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono tabular-nums font-bold text-emerald-300">
                                    {formatMoneyValue(d.total, selectedCurrency)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </section>
                  </>
                )}

                {reportSubTab === "REVENUES_EXPENSES" && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <section className="bg-[#112240] border border-emerald-500/40 rounded-xl p-5 space-y-3">
                      <h3 className="text-base font-bold text-emerald-300">حساب الإيرادات والتدفقات الداخلة</h3>
                      <div className="divide-y divide-[#1E3A8A]/40 text-xs">
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">إجمالي المبيعات قبل الخصم</span>
                          <span className="font-mono font-bold text-white">
                            {formatMoneyValue(financialStatements.grossCompletedSales, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">المبيعات النقدية المحصلة</span>
                          <span className="font-mono text-emerald-300">
                            {formatMoneyValue(financialStatements.cashSalesCollected, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">مبيعات الشبكة والحوالات</span>
                          <span className="font-mono text-sky-300">
                            {formatMoneyValue(financialStatements.cardAndTransferCollected, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">تحصيلات سندات القبض من العملاء</span>
                          <span className="font-mono text-emerald-300">
                            {formatMoneyValue(financialStatements.receiptVouchersTotal, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-3 flex justify-between text-sm font-bold bg-[#0A192F] px-3 rounded-lg mt-2">
                          <span className="text-white">صافي إيرادات المبيعات</span>
                          <span className="font-mono text-emerald-300">
                            {formatMoneyValue(financialStatements.netSalesRevenue, selectedCurrency)}
                          </span>
                        </div>
                      </div>
                    </section>

                    <section className="bg-[#112240] border border-red-500/40 rounded-xl p-5 space-y-3">
                      <h3 className="text-base font-bold text-red-300">حساب المصروفات والتكاليف الخارجة</h3>
                      <div className="divide-y divide-[#1E3A8A]/40 text-xs">
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">تكلفة البضاعة المباعة (COGS)</span>
                          <span className="font-mono font-bold text-white">
                            {formatMoneyValue(financialStatements.estimatedCOGS, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">الخصومات الممنوحة للعملاء</span>
                          <span className="font-mono text-amber-300">
                            {formatMoneyValue(financialStatements.salesDiscounts, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">فواتير المشتريات والتوريد المسجلة</span>
                          <span className="font-mono text-slate-200">
                            {formatMoneyValue(financialStatements.purchasesTotal, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-2.5 flex justify-between">
                          <span className="text-slate-300">إجمالي سندات الصرف المدفوعة</span>
                          <span className="font-mono text-red-300">
                            {formatMoneyValue(financialStatements.paymentVouchersTotal, selectedCurrency)}
                          </span>
                        </div>
                        <div className="py-3 flex justify-between text-sm font-bold bg-[#0A192F] px-3 rounded-lg mt-2">
                          <span className="text-white">المصروفات التشغيلية (سندات غير الموردين)</span>
                          <span className="font-mono text-red-300">
                            {formatMoneyValue(financialStatements.operatingExpenses, selectedCurrency)}
                          </span>
                        </div>
                      </div>
                    </section>
                  </div>
                )}

                {reportSubTab === "PROFIT_LOSS" && (
                  <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
                      <h3 className="text-base font-bold text-white">حساب الأرباح والخسائر التفصيلي (P&L)</h3>
                      <span className="font-mono text-xs text-[#C9A227]">{activeSlug}</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                      <div className="bg-[#0A192F] border border-red-500/40 rounded-lg p-4 space-y-2.5">
                        <h4 className="font-bold text-red-300 border-b border-[#1E3A8A]/40 pb-2">الجانب المدين (التكاليف والخسائر)</h4>
                        <div className="flex justify-between">
                          <span>تكلفة المبيعات</span>
                          <span className="font-mono">{formatMoneyValue(financialStatements.estimatedCOGS, selectedCurrency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>المصروفات التشغيلية</span>
                          <span className="font-mono">{formatMoneyValue(financialStatements.operatingExpenses, selectedCurrency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>مردودات المبيعات المستبعدة</span>
                          <span className="font-mono">{formatMoneyValue(financialStatements.returnedSalesTotal, selectedCurrency)}</span>
                        </div>
                        {financialStatements.netProfit > 0 && (
                          <div className="flex justify-between pt-2 border-t border-[#1E3A8A]/40 font-bold text-emerald-300">
                            <span>صافي الربح المرحّل</span>
                            <span className="font-mono">{formatMoneyValue(financialStatements.netProfit, selectedCurrency)}</span>
                          </div>
                        )}
                      </div>

                      <div className="bg-[#0A192F] border border-emerald-500/40 rounded-lg p-4 space-y-2.5">
                        <h4 className="font-bold text-emerald-300 border-b border-[#1E3A8A]/40 pb-2">الجانب الدائن (الإيرادات والأرباح)</h4>
                        <div className="flex justify-between">
                          <span>صافي إيرادات المبيعات</span>
                          <span className="font-mono">{formatMoneyValue(financialStatements.netSalesRevenue, selectedCurrency)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>مجمل الربح التشغيلي</span>
                          <span className="font-mono text-[#C9A227]">{formatMoneyValue(financialStatements.grossProfit, selectedCurrency)}</span>
                        </div>
                        {financialStatements.netProfit < 0 && (
                          <div className="flex justify-between pt-2 border-t border-[#1E3A8A]/40 font-bold text-red-300">
                            <span>صافي الخسارة</span>
                            <span className="font-mono">{formatMoneyValue(Math.abs(financialStatements.netProfit), selectedCurrency)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                )}

                {reportSubTab === "INCOME_STATEMENT" && (
                  <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
                      <h3 className="text-base font-bold text-white">قائمة الدخل (Income Statement)</h3>
                      <span className="font-mono text-xs text-[#C9A227]">
                        صافي الهامش: {financialStatements.netMarginPercent.toFixed(1)}%
                      </span>
                    </div>
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] text-slate-300">
                        <tr>
                          <th className="py-2.5 px-4">البيان المحاسبي</th>
                          <th className="py-2.5 px-4 text-left">المبلغ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/40">
                        <tr>
                          <td className="py-2.5 px-4 text-slate-200">إجمالي المبيعات (قبل الخصم)</td>
                          <td className="py-2.5 px-4 text-left font-mono text-white">
                            {formatMoneyValue(financialStatements.grossCompletedSales, selectedCurrency)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-4 text-amber-300">(-) الخصومات المسموح بها</td>
                          <td className="py-2.5 px-4 text-left font-mono text-amber-300">
                            ({formatMoneyValue(financialStatements.salesDiscounts, selectedCurrency)})
                          </td>
                        </tr>
                        <tr className="bg-[#0A192F]/50 font-bold">
                          <td className="py-2.5 px-4 text-white">صافي المبيعات</td>
                          <td className="py-2.5 px-4 text-left font-mono text-[#C9A227]">
                            {formatMoneyValue(financialStatements.netSalesRevenue, selectedCurrency)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-4 text-red-300">(-) تكلفة البضاعة المباعة (COGS)</td>
                          <td className="py-2.5 px-4 text-left font-mono text-red-300">
                            ({formatMoneyValue(financialStatements.estimatedCOGS, selectedCurrency)})
                          </td>
                        </tr>
                        <tr className="bg-[#0A192F]/50 font-bold">
                          <td className="py-2.5 px-4 text-emerald-300">مجمل الربح ({financialStatements.grossMarginPercent.toFixed(1)}%)</td>
                          <td className="py-2.5 px-4 text-left font-mono text-emerald-300">
                            {formatMoneyValue(financialStatements.grossProfit, selectedCurrency)}
                          </td>
                        </tr>
                        <tr>
                          <td className="py-2.5 px-4 text-red-300">(-) المصروفات التشغيلية والإدارية</td>
                          <td className="py-2.5 px-4 text-left font-mono text-red-300">
                            ({formatMoneyValue(financialStatements.operatingExpenses, selectedCurrency)})
                          </td>
                        </tr>
                        <tr className="bg-[#0A192F] font-bold text-sm">
                          <td className="py-3 px-4 text-white">صافي الربح / الدخل النهائي</td>
                          <td
                            className={`py-3 px-4 text-left font-mono ${
                              financialStatements.netProfit >= 0 ? "text-emerald-300" : "text-red-300"
                            }`}
                          >
                            {formatMoneyValue(financialStatements.netProfit, selectedCurrency)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </section>
                )}

                {reportSubTab === "BALANCE_SHEET" && (
                  <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
                      <h3 className="text-base font-bold text-white">الميزانية العمومية التقديرية (Balance Sheet)</h3>
                      <span className="font-mono text-xs text-[#C9A227]">{new Date().toISOString().slice(0, 10)}</span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                      <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-2.5">
                        <h4 className="font-bold text-[#C9A227] border-b border-[#1E3A8A]/50 pb-2">الأصول (Assets)</h4>
                        <div className="flex justify-between">
                          <span className="text-slate-300">النقدية بالصندوق والبنك (التدفق المقدر)</span>
                          <span className="font-mono text-white">
                            {formatMoneyValue(financialStatements.estimatedCashAndBank, selectedCurrency)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">ذمم العملاء المدينة</span>
                          <span className="font-mono text-amber-300">
                            {formatMoneyValue(financialStatements.accountsReceivable, selectedCurrency)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">مخزون الأصناف والبضائع (بسعر التكلفة)</span>
                          <span className="font-mono text-emerald-300">
                            {formatMoneyValue(financialStatements.inventoryAtCost, selectedCurrency)}
                          </span>
                        </div>
                        <div className="flex justify-between pt-2.5 border-t border-[#1E3A8A]/50 text-sm font-bold">
                          <span className="text-white">إجمالي الأصول</span>
                          <span className="font-mono text-[#C9A227]">
                            {formatMoneyValue(financialStatements.totalAssets, selectedCurrency)}
                          </span>
                        </div>
                      </div>

                      <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 space-y-2.5">
                        <h4 className="font-bold text-sky-300 border-b border-[#1E3A8A]/50 pb-2">
                          الالتزامات وحقوق الملكية (Liabilities & Equity)
                        </h4>
                        <div className="flex justify-between">
                          <span className="text-slate-300">ذمم الموردين وشركات التوريد (الدائنون)</span>
                          <span className="font-mono text-red-300">
                            {formatMoneyValue(financialStatements.accountsPayable, selectedCurrency)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-300">صافي حقوق الملكية ورأس المال العامل</span>
                          <span className="font-mono text-emerald-300">
                            {formatMoneyValue(financialStatements.netEquity, selectedCurrency)}
                          </span>
                        </div>
                        <div className="flex justify-between pt-2.5 border-t border-[#1E3A8A]/50 text-sm font-bold">
                          <span className="text-white">إجمالي الالتزامات وحقوق الملكية</span>
                          <span className="font-mono text-[#C9A227]">
                            {formatMoneyValue(
                              financialStatements.totalLiabilities + financialStatements.netEquity,
                              selectedCurrency
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            </div>
          )}

          {/* ============================================================
              TAB 10: SETTINGS & AUDIT LOGS (الإعدادات وسجل التدقيق)
             ============================================================ */}
          {activeTab === "SETTINGS" && (
            <div className="space-y-6">
              <ModuleErrorBoundary moduleName="الإعدادات الموحدة">
                <SuiteSettingsView
                  suiteType="pharmacy"
                  tenantSlug={activeSlug}
                  branchId={effectiveActiveBranchId || undefined}
                  onBack={() => setActiveTab("DASHBOARD")}
                  onShowLogin={() => {
                    clearPharmacySessionStorageOnly(true);
                    if (typeof window !== "undefined" && window.location.pathname.startsWith("/pharmacy")) {
                      navigate("/pharmacy");
                    } else {
                      navigate("/login");
                    }
                  }}
                  onLogout={() => {
                    clearPharmacySessionStorageOnly(true);
                    auth.logout();
                  }}
                />
              </ModuleErrorBoundary>

              <details className="bg-[#112240]/60 border border-[#1E3A8A]/60 rounded-2xl p-4">
                <summary className="cursor-pointer text-sm font-bold text-[#C9A227] select-none">
                  إعدادات الهوية المتقدمة، المستخدمين وسجل التدقيق
                </summary>
                <div className="mt-4 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Settings Form */}
              <form
                onSubmit={handleSaveSettings}
                className="xl:col-span-6 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center gap-2 border-b border-[#1E3A8A]/50 pb-3">
                  <Settings className="w-5 h-5 text-[#C9A227]" />
                  <div>
                    <h2 className="text-base font-bold text-white">إعدادات المنشأة والهوية</h2>
                    <p className="text-xs text-slate-400">تُحفظ في جدول pharmacy_settings للمنشأة ({activeSlug})</p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">اسم المنشأة *</label>
                  <input
                    type="text"
                    required
                    value={settings.pharmacy_name}
                    onChange={(e) => setSettings((p) => ({ ...p, pharmacy_name: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">الرقم الضريبي</label>
                    <input
                      type="text"
                      value={settings.tax_number}
                      onChange={(e) => setSettings((p) => ({ ...p, tax_number: e.target.value }))}
                      placeholder="300..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">العملة الافتراضية</label>
                    <select
                      value={settings.currency}
                      onChange={(e) => setSettings((p) => ({ ...p, currency: e.target.value as CurrencyCode }))}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    >
                      <option value="YER_SANAA">ريال يمني (صنعاء)</option>
                      <option value="YER_ADEN">ريال يمني (عدن)</option>
                      <option value="SAR">ريال سعودي (SAR)</option>
                      <option value="USD">دولار أمريكي (USD)</option>
                      <option value="EUR">يورو (EUR)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">هاتف المنشأة</label>
                    <input
                      type="text"
                      value={settings.phone}
                      onChange={(e) => setSettings((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">رابط الشعار (Logo URL)</label>
                    <input
                      type="text"
                      value={settings.logo_url}
                      onChange={(e) => setSettings((p) => ({ ...p, logo_url: e.target.value }))}
                      placeholder="https://..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">عنوان المنشأة</label>
                  <input
                    type="text"
                    value={settings.address}
                    onChange={(e) => setSettings((p) => ({ ...p, address: e.target.value }))}
                    placeholder="المدينة - الشارع - الجوار"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingSettings ? "جاري الحفظ..." : "حفظ إعدادات المنشأة"}</span>
                  </button>
                </div>
              </form>

              {/* Audit Logs Panel */}
              <section className="xl:col-span-6 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#C9A227]" />
                    <div>
                      <h3 className="text-base font-bold text-white">سجل التدقيق والمراقبة (Audit Log)</h3>
                      <p className="text-xs text-slate-400">توثيق آلي لكل الحركات الحساسة في النظام</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#C9A227]">{auditLogs.length} حركة</span>
                </div>

                {auditLogs.length === 0 ? (
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-8 text-center">
                    <History className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                    <p className="text-xs text-slate-400">لم تُسجل حركات تدقيق في قاعدة البيانات بعد.</p>
                  </div>
                ) : (
                  <div className="space-y-2 lg:max-h-[430px] lg:overflow-y-auto pl-1">
                    {auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-lg p-3 space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#C9A227]">{log.action}</span>
                          <span className="font-mono text-[11px] text-slate-400">
                            {formatDateTime(log.created_at)}
                          </span>
                        </div>
                        {log.details && <p className="text-slate-200 leading-relaxed">{log.details}</p>}
                        <p className="text-[11px] text-slate-400">المنفذ: {log.user_name || "النظام"}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Task 5: Multi-Destination Backup (BADR / Local / Google Drive / Telegram) + Excel/CSV Import */}
              <section className="xl:col-span-6 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-5">
                <div className="bg-[#0A192F] border border-[#C9A227]/50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <span>💾</span>
                      <span>النسخة الاحتياطية الموحدة (.BADR)</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      تشمل بيانات المنشأة والاشتراك والنقاط والوحدات والفواتير والقيود (مع حفظ نسخة في الخزنة)
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isExportingBadr}
                    onClick={() => handleExportBackupBADR()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] text-xs font-black transition cursor-pointer shrink-0"
                  >
                    {isExportingBadr ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <DatabaseBackup className="w-4 h-4" />
                    )}
                    <span>{isExportingBadr ? "جاري التصدير..." : "نسخة احتياطية BADR"}</span>
                  </button>
                </div>

                <details className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <summary className="cursor-pointer text-xs font-bold text-slate-400 select-none">
                    خيارات النسخ الاحتياطي القديمة (pharmacy_backup / JSON / Excel)
                  </summary>
                  <div className="mt-3">
                    <ModuleErrorBoundary moduleName="النسخ الاحتياطي المتعدد">
                      <PharmacyBackupPanel
                        activeSlug={activeSlug}
                        buildBackupPayload={() => ({
                          exportedAt: new Date().toISOString(),
                          tenant_slug: activeSlug,
                          settings,
                          medicines,
                          customers,
                          suppliers,
                          sales,
                          vouchers,
                          purchaseLogs,
                        })}
                        onExportLocalJson={handleExportFullBackupJSON}
                        onExportLocalExcel={handleExportFullBackupExcel}
                        onRestoreBackupJson={handleRestoreBackupJson}
                        onNotify={pushToast}
                      />
                    </ModuleErrorBoundary>
                  </div>
                </details>

                <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">استيراد بيانات من ملف Excel / CSV</span>
                    <button
                      type="button"
                      onClick={() => downloadImportTemplateExcel(importTarget)}
                      className="text-[11px] text-[#C9A227] hover:underline font-semibold"
                    >
                      تحميل نموذج القالب ({importTarget})
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={importTarget}
                      onChange={(e) => setImportTarget(e.target.value as typeof importTarget)}
                      className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                    >
                      <option value="MEDICINES">استيراد إلى المخزون (الأصناف)</option>
                      <option value="CUSTOMERS">استيراد إلى قائمة العملاء</option>
                      <option value="SUPPLIERS">استيراد إلى قائمة الموردين</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setImportModalTarget(importTarget)}
                      className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      <Upload className="w-4 h-4" />
                      <span>فتح أداة الفحص والاستيراد</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Task 6: Pharmacy Staff Users & Password Management */}
              <section className="xl:col-span-6 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#1E3A8A]/50 pb-3">
                  <KeyRound className="w-5 h-5 text-[#C9A227]" />
                  <div>
                    <h3 className="text-base font-bold text-white">مستخدمو المنشأة وكلمات المرور</h3>
                    <p className="text-xs text-slate-400">إدارة صلاحيات الدخول لشاشة المنشأة ({activeSlug})</p>
                  </div>
                </div>

                <form onSubmit={handleAddPharmacyStaff} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="الاسم الكامل"
                    value={staffDraft.displayName}
                    onChange={(e) => setStaffDraft((p) => ({ ...p, displayName: e.target.value }))}
                    className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs text-white"
                  />
                  <input
                    type="text"
                    placeholder="اسم المستخدم *"
                    value={staffDraft.username}
                    onChange={(e) => setStaffDraft((p) => ({ ...p, username: e.target.value }))}
                    className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs font-mono text-white"
                  />
                  <input
                    type="password"
                    placeholder="كلمة المرور *"
                    value={staffDraft.password}
                    onChange={(e) => setStaffDraft((p) => ({ ...p, password: e.target.value }))}
                    className="bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs font-mono text-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold"
                  >
                    إضافة مستخدم
                  </button>
                </form>

                <div className="space-y-2 lg:max-h-48 lg:overflow-y-auto">
                  {auth.users.map((u) => (
                    <div
                      key={u.id}
                      className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-white">{u.displayName}</span>
                        <span className="font-mono text-[#C9A227] mr-2">@{u.username}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {passwordEditDraft.userId === u.id ? (
                          <>
                            <input
                              type="password"
                              placeholder="كلمة المرور الجديدة"
                              value={passwordEditDraft.newPassword}
                              onChange={(e) =>
                                setPasswordEditDraft({ userId: u.id, newPassword: e.target.value })
                              }
                              className="w-28 bg-[#112240] border border-[#1E3A8A] rounded px-2 py-1 text-[11px] text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateUserPassword(u.id)}
                              className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold"
                            >
                              حفظ
                            </button>
                            <button
                              type="button"
                              onClick={() => setPasswordEditDraft({ userId: "", newPassword: "" })}
                              className="px-2 py-1 rounded bg-[#112240] text-slate-300 text-[11px]"
                            >
                              إلغاء
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setPasswordEditDraft({ userId: u.id, newPassword: "" })}
                              className="px-2 py-1 rounded bg-[#112240] border border-[#1E3A8A] text-slate-200 text-[11px]"
                            >
                              تغيير كلمة المرور
                            </button>
                            {auth.currentUser.id !== u.id && (
                              <button
                                type="button"
                                onClick={() => handleDeleteStaffUser(u.id)}
                                className="p-1 rounded bg-[#112240] border border-red-500/40 text-red-300"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Task 7: Accounting Link Status & Journal Entries */}
              <section className="xl:col-span-12 bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#1E3A8A]/50 pb-3">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-5 h-5 text-[#C9A227]" />
                    <div>
                      <h3 className="text-base font-bold text-white">
                        الربط المحاسبي بالصندوق ودفتر اليومية العام
                      </h3>
                      <p className="text-xs text-slate-400">
                        ترحيل مبيعات POS والمرتجعات والمشتريات والسندات مباشرة إلى جداول Supabase المحاسبية للمنشأة ({activeSlug})
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleAutoSyncAccounting}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                        autoSyncAccounting
                          ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                          : "bg-slate-700/40 border-slate-500 text-slate-300"
                      }`}
                    >
                      {autoSyncAccounting ? "الربط الآلي: مفعل" : "الربط الآلي: متوقف"}
                    </button>
                    <button
                      type="button"
                      onClick={loadLinkedJournals}
                      disabled={isLoadingLinkedJournals}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${isLoadingLinkedJournals ? "animate-spin" : ""}`} />
                      <span>تحديث القيود</span>
                    </button>
                  </div>
                </div>

                {linkedJournalEntries.length === 0 ? (
                  <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-6 text-center text-xs text-slate-400">
                    لا توجد قيود يومية مرحّلة من المنشأة في السجل العام بعد. عند إتمام أي عملية بيع أو سند سيتم ترحيل قيدها آلياً هنا.
                  </div>
                ) : (
                  <div className="overflow-x-auto lg:max-h-64 lg:overflow-y-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="bg-[#0A192F] text-slate-300">
                        <tr>
                          <th className="py-2 px-3">رقم القيد</th>
                          <th className="py-2 px-3">التاريخ</th>
                          <th className="py-2 px-3">المرجع</th>
                          <th className="py-2 px-3">البيان</th>
                          <th className="py-2 px-3">مدين</th>
                          <th className="py-2 px-3">دائن</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/30">
                        {linkedJournalEntries.map((je) => (
                          <tr key={je.id}>
                            <td className="py-2 px-3 font-mono font-bold text-[#C9A227]">{je.entry_number}</td>
                            <td className="py-2 px-3 font-mono text-slate-300">{je.date}</td>
                            <td className="py-2 px-3 font-mono text-slate-400">{je.reference || "—"}</td>
                            <td className="py-2 px-3 text-slate-200">{je.description}</td>
                            <td className="py-2 px-3 font-mono text-emerald-300">
                              {formatMoneyValue(je.total_debit, selectedCurrency)}
                            </td>
                            <td className="py-2 px-3 font-mono text-sky-300">
                              {formatMoneyValue(je.total_credit, selectedCurrency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
                </div>
              </details>
            </div>
          )}

          {/* المخازن والدورة المستندية للمشتريات المرتبطة بالفروع ومخزون المنشأة */}
          {activeTab === "WAREHOUSES" && (
            <ModuleErrorBoundary moduleName="إدارة المخازن">
              <WarehousesTab
                tenantSlug={activeSlug}
                selectedBranchId={selectedBranchId}
                inventoryItems={adaptedInventoryItems}
                onWarehousesUpdated={setWarehouses}
                onNotify={(type, text) => pushToast(type === "SUCCESS" ? "success" : "error", text)}
              />
            </ModuleErrorBoundary>
          )}

          {(activeTab === "PURCHASE_REQUESTS" ||
            activeTab === "PURCHASE_ORDERS" ||
            activeTab === "GOODS_RECEIPTS") && (
            <ModuleErrorBoundary moduleName="الدورة المستندية للمشتريات والتوريد">
              <ProcurementCyclePanel
                tenantSlug={activeSlug}
                selectedBranchId={selectedBranchId}
                section={activeTab}
                onChangeSection={(sec) => setActiveTab(sec)}
                inventoryItems={adaptedInventoryItems}
                vendors={adaptedVendors}
                currencies={INITIAL_CURRENCIES}
                displayCurrency={selectedCurrency}
                onGrnCompleted={() => {
                  setMedWarehouseMap(getPharmacyMedicineWarehouseMap(activeSlug));
                  void loadPharmacyData(true);
                }}
                onConvertPoToInvoice={(po: PurchaseOrderRecord) => {
                  setSelectedSupplierId(po.supplier_id);
                  setPurchaseRefNumber(po.po_number);
                  setPurchaseLines(
                    (po.items || []).map((it) => {
                      const matchedMed = medicines.find((m) => m.id === it.product_id);
                      return {
                        tempId: `po-conv-${it.id}-${Date.now()}`,
                        mode: "EXISTING",
                        medicineId: it.product_id,
                        name: it.product_name || matchedMed?.name || "",
                        barcode: matchedMed?.barcode || "",
                        category: matchedMed?.category || "أخرى",
                        unit: medUnitMap[it.product_id] || "علبة",
                        quantity: Number(it.received_quantity || it.quantity || 1),
                        purchasePrice: Number(it.unit_price || 0),
                        sellingPrice: Number(matchedMed?.selling_price || it.unit_price || 0),
                        minQuantity: Number(matchedMed?.min_quantity ?? 10),
                        expiryDate: matchedMed?.expiry_date || "",
                      };
                    })
                  );
                  setActiveTab("PURCHASES");
                  pushToast("success", `تم تحويل أمر الشراء ${po.po_number} إلى شاشة فواتير المشتريات.`);
                }}
              />
            </ModuleErrorBoundary>
          )}

          {/* General MeDo ERP Modules Integrated into Pharmacy View (Filtered by Plan & Isolated by activeSlug) */}
          {GENERAL_MODULE_TABS.includes(activeTab as PharmacyGeneralModuleTab) && (
            <PharmacyGeneralModulesRenderer
              activeTab={activeTab}
              activeSlug={activeSlug}
              pharmacyName={settings.pharmacy_name || defaultTenantName}
              displayCurrency={selectedCurrency}
              operatorName={effectiveOperatorName}
              onNavigateTab={handleNavigateFromGeneralModule}
              onNotify={pushToast}
            />
          )}
        </>
      )}

      {/* ============================================================
          MODAL: ADD / EDIT MEDICINE
         ============================================================ */}
      {isMedModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <h3 className="text-base font-bold text-white">
                {medForm.id ? "تعديل بيانات الصنف" : "إضافة صنف جديد للمخزون"}
              </h3>
              <button
                type="button"
                onClick={() => setIsMedModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMedicine} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">اسم الصنف / المنتج *</label>
                <input
                  type="text"
                  required
                  value={medForm.name}
                  onChange={(e) => setMedForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="مثال: منتج قياسي / صنف عام"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">الباركود</label>
                  <input
                    type="text"
                    value={medForm.barcode}
                    onChange={(e) => setMedForm((p) => ({ ...p, barcode: e.target.value }))}
                    placeholder="6281000..."
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">التصنيف</label>
                  <select
                    value={medForm.category}
                    onChange={(e) => setMedForm((p) => ({ ...p, category: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    {categoriesList.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">سعر الشراء</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={medForm.purchase_price}
                    onChange={(e) => setMedForm((p) => ({ ...p, purchase_price: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">سعر البيع</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={medForm.selling_price}
                    onChange={(e) => setMedForm((p) => ({ ...p, selling_price: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">وحدة القياس</label>
                  <select
                    value={selectedMedUnit}
                    onChange={(e) => setSelectedMedUnit(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    {sortUnitsForSale(pharmacyUnits).map((u) => (
                      <option key={u.id} value={u.name}>
                        {u.name} (1 = {u.factor} {u.baseUnit})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">الكمية الحالية</label>
                  <input
                    type="number"
                    min={0}
                    value={medForm.quantity}
                    onChange={(e) => setMedForm((p) => ({ ...p, quantity: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">حد التنبيه</label>
                  <input
                    type="number"
                    min={0}
                    value={medForm.min_quantity}
                    onChange={(e) => setMedForm((p) => ({ ...p, min_quantity: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">تاريخ الانتهاء</label>
                  <input
                    type="date"
                    value={medForm.expiry_date}
                    onChange={(e) => setMedForm((p) => ({ ...p, expiry_date: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    تصنيف المخزون (Stock Category)
                  </label>
                  <select
                    value={medForm.stock_category}
                    onChange={(e) => setMedForm((p) => ({ ...p, stock_category: normalizeMedStockCategory(e.target.value) }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="FRONT_STORE">بضاعة الواجهة (FRONT_STORE)</option>
                    <option value="CLEARANCE">بضاعة التصفية (CLEARANCE)</option>
                    <option value="CONSIGNMENT">بضاعة الأمانة (CONSIGNMENT)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    المخزن المرتبط (الفرع)
                  </label>
                  <select
                    value={medForm.warehouse_id}
                    onChange={(e) => setMedForm((p) => ({ ...p, warehouse_id: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="">-- بدون تحديد مخزن --</option>
                    {warehouses
                      .filter((w) => w.is_active || w.id === medForm.warehouse_id)
                      .map((wh) => {
                        const brName = branchNameMap.get(wh.branch_id) || wh.branch_id;
                        return (
                          <option key={wh.id} value={wh.id}>
                            {wh.warehouse_name} ({brName})
                          </option>
                        );
                      })}
                  </select>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/70 cursor-pointer hover:border-[#C9A227]/60 transition">
                <div>
                  <div className="text-xs font-bold text-white">نشر في المتجر الإلكتروني</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">إظهار هذا الصنف تلقائياً للزوار في رابط المتجر</div>
                </div>
                <input
                  type="checkbox"
                  checked={medForm.is_published}
                  onChange={(e) => setMedForm((p) => ({ ...p, is_published: e.target.checked }))}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-[#C9A227] focus:ring-[#C9A227] cursor-pointer"
                />
              </label>

              <div className="pt-3 border-t border-[#1E3A8A]/60 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsMedModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSavingMed}
                  className="px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold disabled:opacity-50"
                >
                  {isSavingMed ? "جاري الحفظ..." : medForm.id ? "حفظ التعديلات" : "إضافة الصنف"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: ADD / EDIT CUSTOMER
         ============================================================ */}
      {isCustomerModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <h3 className="text-base font-bold text-white">
                {customerForm.id ? "تعديل بيانات العميل" : "إضافة عميل جديد"}
              </h3>
              <button
                type="button"
                onClick={() => setIsCustomerModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-300">الاسم الكامل *</label>
                  <button
                    type="button"
                    onClick={async () => {
                      if (typeof navigator !== "undefined" && "contacts" in navigator && typeof (navigator as any).contacts.select === "function") {
                        try {
                          const contacts = await (navigator as any).contacts.select(["name", "tel"], { multiple: false });
                          if (contacts && contacts.length > 0) {
                            const c = contacts[0];
                            const name = c.name && c.name[0] ? c.name[0] : "";
                            const phone = c.tel && c.tel[0] ? c.tel[0] : "";
                            setCustomerForm((p) => ({ ...p, name: name || p.name, phone: phone || p.phone }));
                            pushToast("success", "تم استيراد جهة الاتصال بنجاح.");
                          }
                        } catch (err: any) {
                          pushToast("error", err?.message || "تعذر استيراد جهات الاتصال.");
                        }
                      } else {
                        pushToast("info", "هذه الميزة متاحة على الهواتف الذكية المتوافقة فقط.");
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#1E3A8A] text-[#C9A227] text-[10px] font-bold hover:bg-blue-700 cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    <span>استيراد من جهات الاتصال</span>
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={customerForm.name}
                  onChange={(e) => setCustomerForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={customerForm.phone}
                    onChange={(e) => setCustomerForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">الرصيد الافتتاحي / الحالي</label>
                  <input
                    type="number"
                    step="any"
                    value={customerForm.balance}
                    onChange={(e) => setCustomerForm((p) => ({ ...p, balance: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">العنوان / ملاحظات</label>
                  <input
                    type="text"
                    value={customerForm.address}
                    onChange={(e) => setCustomerForm((p) => ({ ...p, address: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">سقف الائتمان</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={customerForm.credit_limit ?? "0"}
                    onChange={(e) => setCustomerForm((p) => ({ ...p, credit_limit: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/70 cursor-pointer hover:border-rose-500/50 transition">
                <div>
                  <div className="text-xs font-bold text-rose-300">إيقاف الائتمان (Credit Hold)</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">منع أي مبيعات أو فواتير آجلة لهذا العميل في نقطة البيع</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(customerForm.credit_hold)}
                  onChange={(e) => setCustomerForm((p) => ({ ...p, credit_hold: e.target.checked }))}
                  className="w-4 h-4 accent-rose-500 rounded border-slate-600 bg-slate-900 cursor-pointer shrink-0"
                />
              </label>
              <div className="pt-3 border-t border-[#1E3A8A]/60 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomerModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSavingCustomer}
                  className="px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold disabled:opacity-50"
                >
                  {isSavingCustomer ? "جاري الحفظ..." : "حفظ البيانات"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: ADD / EDIT SUPPLIER
         ============================================================ */}
      {isSupplierModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <h3 className="text-base font-bold text-white">
                {supplierForm.id ? "تعديل بيانات المورد" : "إضافة مورد / شركة توريد"}
              </h3>
              <button
                type="button"
                onClick={() => setIsSupplierModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">اسم الشركة / المورد *</label>
                <input
                  type="text"
                  required
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={supplierForm.phone}
                    onChange={(e) => setSupplierForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">الرصيد المستحق له</label>
                  <input
                    type="number"
                    step="any"
                    value={supplierForm.balance}
                    onChange={(e) => setSupplierForm((p) => ({ ...p, balance: e.target.value }))}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">العنوان</label>
                <input
                  type="text"
                  value={supplierForm.address}
                  onChange={(e) => setSupplierForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
              <div className="pt-3 border-t border-[#1E3A8A]/60 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSupplierModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSavingSupplier}
                  className="px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold disabled:opacity-50"
                >
                  {isSavingSupplier ? "جاري الحفظ..." : "حفظ المورد"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: CUSTOMER PURCHASE HISTORY
         ============================================================ */}
      {viewingCustomerHistory && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">سجل مشتريات العميل: {viewingCustomerHistory.name}</h3>
                <p className="text-xs text-[#C9A227] font-mono">
                  الرصيد الحالي: {formatMoneyValue(viewingCustomerHistory.balance, selectedCurrency)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPrintTarget("CUSTOMER_HISTORY");
                    triggerPortalPrint(setIsPrintMode);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold"
                >
                  <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>طباعة كشف الحساب</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingCustomerHistory(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto overscroll-contain space-y-2">
              {sales.filter(
                (s) => s.customer_id === viewingCustomerHistory.id || s.customer_name === viewingCustomerHistory.name
              ).length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">لا توجد فواتير مسجلة لهذا العميل.</p>
              ) : (
                sales
                  .filter(
                    (s) =>
                      s.customer_id === viewingCustomerHistory.id || s.customer_name === viewingCustomerHistory.name
                  )
                  .map((s) => (
                    <div
                      key={s.id}
                      className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-[#C9A227]">{s.invoice_number}</span>
                        <div className="text-[11px] text-slate-400">
                          {formatDateTime(s.created_at)} • {PAYMENT_METHOD_LABELS[(s.payment_method || "").toUpperCase()] || s.payment_method}
                        </div>
                      </div>
                      <span className="font-mono font-bold text-emerald-300">
                        {formatMoneyValue(s.total_amount, selectedCurrency)}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: SALE RECEIPT PREVIEW (With Share + PDF + Print)
         ============================================================ */}
      {selectedSaleReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl w-full max-w-md p-5 space-y-4 max-h-[90vh] overflow-y-auto overscroll-contain my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">إيصال مبيعات منشأة</h3>
                <p className="text-xs font-mono text-[#C9A227]">{selectedSaleReceipt.invoice_number}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSaleReceipt(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div ref={receiptPrintRef} className="space-y-3">
              <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-lg p-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">المنشأة:</span>
                  <span className="text-white font-semibold">{settings.pharmacy_name || defaultTenantName}</span>
                </div>
                {settings.tax_number && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">الرقم الضريبي:</span>
                    <span className="font-mono text-slate-300">{settings.tax_number}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">العميل:</span>
                  <span className="text-slate-200">{selectedSaleReceipt.customer_name || "عميل نقدي"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">طريقة الدفع:</span>
                  <span className="text-slate-200">
                    {PAYMENT_METHOD_LABELS[(selectedSaleReceipt.payment_method || "").toUpperCase()] || selectedSaleReceipt.payment_method}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">التاريخ:</span>
                  <span className="font-mono text-slate-300">{formatDateTime(selectedSaleReceipt.created_at)}</span>
                </div>
              </div>

              {(() => {
                const medMap = new Map(medicines.map((m) => [m.id, m]));
                let totalProfit = 0;
                const itemsWithProfit = (selectedSaleReceipt.items || []).map((it) => {
                  const med = medMap.get(it.medicine_id);
                  const purchasePrice = med ? med.purchase_price : 0;
                  const profit = (it.unit_price - purchasePrice) * it.quantity;
                  totalProfit += profit;
                  return { ...it, profit };
                });
                const netProfit = totalProfit - (selectedSaleReceipt.discount || 0);

                return (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-xs">
                        <thead>
                          <tr className="border-b border-[#1E3A8A]/50 text-slate-400">
                            <th className="py-2">الصنف</th>
                            <th className="py-2 text-center">الكمية</th>
                            <th className="py-2 text-center">الربح</th>
                            <th className="py-2 text-left">الإجمالي</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1E3A8A]/30">
                          {itemsWithProfit.map((it) => (
                            <tr key={it.id}>
                              <td className="py-2 text-slate-100">{it.medicine_name || "صنف"}</td>
                              <td className="py-2 text-center font-mono">{it.quantity}</td>
                              <td className="py-2 text-center font-mono text-emerald-300">
                                {formatMoneyValue(it.profit, selectedCurrency)}
                              </td>
                              <td className="py-2 text-left font-mono text-[#C9A227]">
                                {formatMoneyValue(it.total_price, selectedCurrency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3 space-y-1 text-xs mt-2">
                      <div className="flex justify-between text-slate-300">
                        <span>الخصم:</span>
                        <span className="font-mono">{formatMoneyValue(selectedSaleReceipt.discount, selectedCurrency)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-400 font-semibold">
                        <span>إجمالي الربح المتوقع:</span>
                        <span className="font-mono">{formatMoneyValue(netProfit, selectedCurrency)}</span>
                      </div>
                      <div className="flex justify-between text-sm font-bold text-white pt-1 border-t border-[#1E3A8A]/40">
                        <span>الصافي النهائي:</span>
                        <span className="font-mono text-[#C9A227]">
                          {formatMoneyValue(selectedSaleReceipt.total_amount, selectedCurrency)}
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>

            {(() => {
              const shareText = buildSaleShareText(
                selectedSaleReceipt,
                settings.pharmacy_name || defaultTenantName,
                selectedCurrency,
                settings.tax_number
              );
              const custPhone = customers.find((c) => c.id === selectedSaleReceipt.customer_id)?.phone;
              return (
                <div className="grid grid-cols-4 gap-1.5">
                  <a
                    href={getWhatsAppShareUrl(shareText, custPhone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>واتساب</span>
                  </a>
                  <a
                    href={getTelegramShareUrl(shareText)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>تليجرام</span>
                  </a>
                  <a
                    href={getSmsShareUrl(shareText, custPhone)}
                    className="py-2 rounded-lg bg-slate-600 hover:bg-slate-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>رسالة</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopyShareText(shareText, "تفاصيل الفاتورة")}
                    className="py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] hover:border-[#C9A227] text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ</span>
                  </button>
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  const ok = await exportHtmlElementToPdf(
                    receiptPrintRef.current,
                    `invoice_${selectedSaleReceipt.invoice_number}`
                  );
                  if (ok) pushToast("success", "تم تحميل الفاتورة بصيغة PDF.");
                  else {
                    setPrintTarget("RECEIPT");
                    triggerPortalPrint(setIsPrintMode);
                  }
                }}
                className="px-3.5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrintTarget("RECEIPT");
                  triggerPortalPrint(setIsPrintMode);
                }}
                className="px-4 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedSaleReceipt(null)}
                className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MODAL: PARTY ACCOUNT STATEMENT (كشف حساب عميل / مورد + شارة كشف تفصيلي)
         ============================================================ */}
      {viewingPartyStatement && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl w-full max-w-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto overscroll-contain my-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E3A8A]/60 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  كشف حساب {viewingPartyStatement.partyType === "CUSTOMER" ? "العميل" : "المورد / الشركة"}:{" "}
                  <span className="text-[#C9A227]">{viewingPartyStatement.partyName}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {viewingPartyStatement.phone ? `هاتف: ${viewingPartyStatement.phone}` : ""}
                  {viewingPartyStatement.address ? ` • ${viewingPartyStatement.address}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => setIsDetailedStatement((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-colors ${
                    isDetailedStatement
                      ? "bg-[#C9A227] border-[#C9A227] text-[#0A192F]"
                      : "bg-[#0A192F] border-[#1E3A8A] text-slate-200 hover:border-[#C9A227]"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>كشف تفصيلي {isDetailedStatement ? "✓" : ""}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingPartyStatement(null)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div ref={statementPrintRef} className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3">
                  <span className="text-slate-400">رصيد سابق / افتتاحي</span>
                  <p className="font-mono font-bold text-white mt-1">
                    {formatMoneyValue(viewingPartyStatement.openingBalance, selectedCurrency)}
                  </p>
                </div>
                <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3">
                  <span className="text-slate-400">إجمالي المدين</span>
                  <p className="font-mono font-bold text-amber-300 mt-1">
                    {formatMoneyValue(viewingPartyStatement.totalDebit, selectedCurrency)}
                  </p>
                </div>
                <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg p-3">
                  <span className="text-slate-400">إجمالي الدائن</span>
                  <p className="font-mono font-bold text-emerald-300 mt-1">
                    {formatMoneyValue(viewingPartyStatement.totalCredit, selectedCurrency)}
                  </p>
                </div>
                <div className="bg-[#0A192F] border border-[#C9A227]/60 rounded-lg p-3">
                  <span className="text-slate-400">الرصيد الختامي الحالي</span>
                  <p className="font-mono font-bold text-[#C9A227] mt-1">
                    {formatMoneyValue(viewingPartyStatement.closingBalance, selectedCurrency)}
                  </p>
                </div>
              </div>

              {viewingPartyStatement.rows.length === 0 ? (
                <div className="bg-[#0A192F] border border-[#1E3A8A]/40 rounded-lg p-6 text-center text-xs text-slate-400">
                  لا توجد حركات مالية مسجلة لهذا الحساب حتى الآن.
                </div>
              ) : (
                <div className="overflow-x-auto border border-[#1E3A8A]/50 rounded-lg">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#0A192F] text-slate-300">
                      <tr>
                        <th className="py-2.5 px-3">التاريخ</th>
                        <th className="py-2.5 px-3">المرجع</th>
                        <th className="py-2.5 px-3">البيان</th>
                        <th className="py-2.5 px-3">مدين</th>
                        <th className="py-2.5 px-3">دائن</th>
                        <th className="py-2.5 px-3">الرصيد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30">
                      {viewingPartyStatement.rows.map((row) => (
                        <React.Fragment key={row.id}>
                          <tr className="hover:bg-[#0A192F]/40">
                            <td className="py-2 px-3 font-mono text-slate-300">{row.date}</td>
                            <td className="py-2 px-3 font-mono text-[#C9A227]">{row.reference}</td>
                            <td className="py-2 px-3 text-slate-100">{row.description}</td>
                            <td className="py-2 px-3 font-mono text-amber-300">
                              {row.debit > 0 ? formatMoneyValue(row.debit, selectedCurrency) : "—"}
                            </td>
                            <td className="py-2 px-3 font-mono text-emerald-300">
                              {row.credit > 0 ? formatMoneyValue(row.credit, selectedCurrency) : "—"}
                            </td>
                            <td className="py-2 px-3 font-mono font-bold text-white">
                              {formatMoneyValue(row.runningBalance, selectedCurrency)}
                            </td>
                          </tr>
                          {isDetailedStatement && row.lineItems && row.lineItems.length > 0 && (
                            <tr className="bg-[#0A192F]/70">
                              <td colSpan={6} className="px-4 py-2">
                                <div className="border-r-2 border-[#C9A227] pr-3 space-y-1">
                                  <div className="text-[11px] font-bold text-[#C9A227]">
                                    تفاصيل أصناف الفاتورة ({row.reference}):
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                                    {row.lineItems.map((it, idx) => (
                                      <div
                                        key={`${row.id}-it-${idx}`}
                                        className="flex items-center justify-between bg-[#112240] border border-[#1E3A8A]/50 rounded px-2.5 py-1"
                                      >
                                        <span className="text-slate-200 font-medium">{it.name}</span>
                                        <span className="font-mono text-slate-300">
                                          {it.quantity} × {formatMoneyValue(it.unitPrice, selectedCurrency)} ={" "}
                                          <strong className="text-[#C9A227]">
                                            {formatMoneyValue(it.totalPrice, selectedCurrency)}
                                          </strong>
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {(() => {
              const stmtText = buildStatementShareText(
                viewingPartyStatement,
                settings.pharmacy_name || defaultTenantName,
                selectedCurrency,
                isDetailedStatement
              );
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1E3A8A]/50 print:hidden">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={getWhatsAppShareUrl(stmtText, viewingPartyStatement.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>واتساب</span>
                    </a>
                    <a
                      href={getTelegramShareUrl(stmtText)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>تليجرام</span>
                    </a>
                    <a
                      href={getSmsShareUrl(stmtText, viewingPartyStatement.phone)}
                      className="px-3 py-2 rounded-lg bg-slate-600 hover:bg-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>رسالة</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyShareText(stmtText, "كشف الحساب")}
                      className="px-3 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        exportRowsToExcel(
                          `statement_${viewingPartyStatement.partyName}`,
                          "كشف الحساب",
                          viewingPartyStatement.rows.map((r) => ({
                            "التاريخ": r.date,
                            "المرجع": r.reference,
                            "البيان": r.description,
                            "مدين": r.debit,
                            "دائن": r.credit,
                            "الرصيد": r.runningBalance,
                            "تفاصيل الأصناف":
                              isDetailedStatement && r.lineItems?.length
                                ? r.lineItems.map((i) => `${i.name} (${i.quantity})`).join(" | ")
                                : "",
                          }))
                        );
                        pushToast("success", "تم تصدير كشف الحساب إلى Excel.");
                      }}
                      className="px-3 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await exportHtmlElementToPdf(
                          statementPrintRef.current,
                          `statement_${viewingPartyStatement.partyName}`
                        );
                        if (ok) pushToast("success", "تم تصدير كشف الحساب PDF.");
                        else {
                          setPrintTarget("STATEMENT");
                          triggerPortalPrint(setIsPrintMode);
                        }
                      }}
                      className="px-3 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrintTarget("STATEMENT");
                        triggerPortalPrint(setIsPrintMode);
                      }}
                      className="px-3 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingPartyStatement(null)}
                      className="px-3.5 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Modular Units Manager Modal */}
      <ModuleErrorBoundary moduleName="إدارة وحدات المنشأة">
        <PharmacyUnitsModal
          isOpen={isUnitsModalOpen}
          onClose={() => setIsUnitsModalOpen(false)}
          activeSlug={activeSlug}
          onNotify={pushToast}
          onUnitsUpdated={setPharmacyUnits}
        />
      </ModuleErrorBoundary>

      {/* Modular Import Template & Validation Modal */}
      <ModuleErrorBoundary moduleName="قالب الاستيراد والفحص">
        <PharmacyImportModal
          isOpen={importModalTarget !== null}
          onClose={() => setImportModalTarget(null)}
          defaultTarget={importModalTarget || "MEDICINES"}
          activeSlug={activeSlug}
          onConfirmImport={handleValidatedBatchImport}
        />
      </ModuleErrorBoundary>
      {/* Pharmacy Plan Upgrade Modal (Placed outside PrintPortal so it renders normally on screen) */}
      {isUpgradeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
        >
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-2xl sm:rounded-3xl w-full max-w-5xl max-h-[90vh] overflow-y-auto overscroll-contain p-4 sm:p-6 shadow-2xl space-y-5 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A] pb-3 md:sticky md:top-0 bg-[#112240] z-10">
              <div>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#C9A227]" />
                  <span>ترقية الباقة</span>
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                  استعرض الباقات والوحدات المشمولة وأرسل طلب الترقية ليتم اعتماده من لوحة المالك
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsUpgradeModalOpen(false)}
                className="p-2 rounded-lg bg-[#0A192F] text-slate-300 hover:text-white border border-[#1E3A8A] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Current Plan Summary */}
            <div className="bg-[#0A192F] border border-[#C9A227]/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#C9A227]/20 text-[#C9A227] border border-[#C9A227]/40 text-[11px] font-bold">
                    باقتك الحالية
                  </span>
                  <span className="text-sm sm:text-base font-black text-white">{planDisplayName}</span>
                  <span className="text-xs font-mono text-slate-400">({effectivePlanKey})</span>
                </div>
                <p className="text-xs text-slate-300">
                  الوحدات المفعلة حالياً: <span className="font-bold text-[#C9A227]">{effectiveAllowedModules.length}</span> وحدة
                </p>
              </div>
              <div className="text-xs text-slate-300 font-mono bg-[#112240] px-3 py-2 rounded-xl border border-[#1E3A8A]">
                ${PLANS_CONFIG[effectivePlanKey]?.priceMonthlyUSD ?? 0} / شهرياً
              </div>
            </div>

            {/* Step 1: Plans Grid OR Step 2: Checkout Form */}
            {!selectedPlanForUpgrade ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {upgradePlansList.map((planCfg) => {
                  const isCurrent = planCfg.id === effectivePlanKey;
                  const canUpgrade =
                    (PLAN_TIER_ORDER[planCfg.id] ?? 0) > (PLAN_TIER_ORDER[effectivePlanKey] ?? 0);

                  return (
                    <div
                      key={planCfg.id}
                      className={`rounded-2xl p-4 border flex flex-col justify-between gap-4 transition-all ${
                        isCurrent
                          ? "bg-[#0A192F] border-[#C9A227] shadow-lg shadow-[#C9A227]/10"
                          : planCfg.recommended
                          ? "bg-[#0A192F]/90 border-emerald-500/60"
                          : "bg-[#0A192F]/80 border-[#1E3A8A]"
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h4 className="text-sm sm:text-base font-black text-white">{planCfg.nameAr}</h4>
                            <p className="text-[11px] text-slate-400 font-mono">{planCfg.nameEn}</p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                              isCurrent
                                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                                : planCfg.badgeColor
                            }`}
                          >
                            {isCurrent ? "باقتك الحالية" : planCfg.badge}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-2 border-y border-[#1E3A8A]/60 py-2.5">
                          <span className="text-xl font-black text-[#C9A227] font-mono">
                            ${planCfg.priceMonthlyUSD}
                          </span>
                          <span className="text-xs text-slate-400">/ شهرياً</span>
                          <span className="text-[11px] text-slate-500 mr-auto font-mono">
                            (${planCfg.priceYearlyUSD} سنوياً)
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-slate-300">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-[#C9A227]" />
                            {planCfg.maxUsers >= 999 ? "مستخدمون غير محدودين" : `حتى ${planCfg.maxUsers} مستخدمين`}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-[#C9A227]" />
                            {planCfg.maxBranches >= 99 ? "فروع غير محدودة" : `${planCfg.maxBranches} فرع`}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-[#C9A227]" />
                            <span>الوحدات المشمولة ({planCfg.allowedModules.length}):</span>
                          </p>
                          <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                            {planCfg.allowedModules.map((modId) => (
                              <div
                                key={modId}
                                className="flex items-center gap-1.5 text-[11px] text-slate-300 leading-snug"
                              >
                                <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                                <span>{getModuleLabelAr(modId)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#1E3A8A]/60">
                        {isCurrent ? (
                          <div className="w-full py-2.5 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold text-center">
                            الباقة النشطة حالياً
                          </div>
                        ) : canUpgrade ? (
                          <button
                            type="button"
                            onClick={() => {
                              setUpgradeFormError(null);
                              setSelectedPlanForUpgrade(planCfg.id);
                            }}
                            className="w-full py-2.5 px-3 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>طلب الترقية</span>
                          </button>
                        ) : (
                          <div className="w-full py-2 rounded-xl bg-slate-800/60 text-slate-400 text-[11px] font-semibold text-center">
                            باقة أدنى من باقتك الحالية
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              (() => {
                const chosenPlanCfg = getEffectivePlanConfig(selectedPlanForUpgrade, planOverrides);
                return (
                  <form
                    onSubmit={(e) => void handleSubmitUpgrade(e)}
                    className="bg-[#0A192F] border border-[#C9A227]/60 rounded-2xl p-4 sm:p-6 space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/70 pb-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-xl bg-[#112240] border border-[#C9A227]/50 flex items-center justify-center shrink-0">
                          <CreditCard className="w-5 h-5 text-[#C9A227]" />
                        </div>
                        <div>
                          <h4 className="text-base sm:text-lg font-black text-white">إتمام عملية الدفع</h4>
                          <p className="text-xs text-slate-300">
                            الباقة المختارة: <strong className="text-[#C9A227]">{chosenPlanCfg.nameAr}</strong> • القيمة:{" "}
                            <strong className="font-mono text-emerald-400">${chosenPlanCfg.priceMonthlyUSD}</strong> / شهرياً
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isSubmittingUpgrade}
                        onClick={() => {
                          setUpgradeFormError(null);
                          setSelectedPlanForUpgrade(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-xs font-bold text-slate-200 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>تغيير الباقة</span>
                      </button>
                    </div>

                    {upgradeFormError && (
                      <div className="bg-red-500/15 border border-red-500/50 rounded-xl p-3 flex items-start gap-2 text-xs text-red-200">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        <span>{upgradeFormError}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-200 mb-1.5">
                          وسيلة الدفع *
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          disabled={isSubmittingUpgrade}
                          className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-[#C9A227]"
                        >
                          <option value="محفظة إلكترونية (محفظتي، جوالي، كاش)">
                            محفظة إلكترونية (محفظتي، جوالي، كاش)
                          </option>
                          <option value="حوالة مصرفية / صرافة">
                            حوالة مصرفية / صرافة
                          </option>
                          <option value="حساب بنكي">
                            حساب بنكي
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-200 mb-1.5">
                          رقم المرجع / رقم الحوالة *
                        </label>
                        <input
                          type="text"
                          required
                          disabled={isSubmittingUpgrade}
                          value={transferReference}
                          onChange={(e) => setTransferReference(e.target.value)}
                          placeholder="أدخل رقم الحوالة أو مرجع السداد..."
                          className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-mono text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-200 mb-1.5">
                        رفع صورة المستند (حوالة / شيك) *
                      </label>
                      <label className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#112240] border border-dashed border-[#C9A227]/60 hover:border-[#C9A227] rounded-xl p-4 cursor-pointer transition">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#1E3A8A] flex items-center justify-center shrink-0">
                            {receiptFile ? (
                              <FileText className="w-5 h-5 text-emerald-400" />
                            ) : (
                              <Upload className="w-5 h-5 text-[#C9A227]" />
                            )}
                          </div>
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-white">
                              {receiptFile ? receiptFile.name : "اضغط هنا لاختيار صورة الإشعار أو المستند"}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {receiptFile
                                ? `الحجم: ${(receiptFile.size / 1024).toFixed(1)} KB`
                                : "الصيغ المدعومة: PNG, JPG, JPEG, WEBP, PDF (بحد أقصى 5MB)"}
                            </p>
                          </div>
                        </div>
                        <span className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-[11px] font-bold text-[#C9A227] shrink-0">
                          {receiptFile ? "تغيير الملف" : "اختيار ملف"}
                        </span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          disabled={isSubmittingUpgrade}
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            if (file && file.size > 5 * 1024 * 1024) {
                              setReceiptFile(null);
                              setUpgradeFormError("حجم الملف يتجاوز 5 ميجابايت، يرجى اختيار ملف أصغر.");
                              return;
                            }
                            setReceiptFile(file);
                            setUpgradeFormError(null);
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-[#1E3A8A]/70">
                      <button
                        type="button"
                        disabled={isSubmittingUpgrade}
                        onClick={() => {
                          setUpgradeFormError(null);
                          setSelectedPlanForUpgrade(null);
                        }}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#112240] border border-[#1E3A8A] text-xs font-bold text-slate-200 cursor-pointer disabled:opacity-50"
                      >
                        رجوع للباقات
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingUpgrade}
                        className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] text-xs sm:text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isSubmittingUpgrade ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>جاري رفع المستند وإرسال الطلب...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>تأكيد وإرسال الطلب</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                );
              })()
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-[#1E3A8A]">
              <a
                href={buildWhatsAppUpgradeUrl({
                  companyName: settings.pharmacy_name || defaultTenantName,
                  currentPlan: effectivePlanKey as PlanType,
                  targetPlan: selectedPlanForUpgrade || "PRO",
                  requestedFeature: "ترقية باقة المنشأة",
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg transition flex items-center justify-center gap-2 text-xs cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>تواصل مباشر عبر واتساب (أ. بدر زياد)</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setSelectedPlanForUpgrade(null);
                  setUpgradeFormError(null);
                  setIsUpgradeModalOpen(false);
                }}
                className="px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition text-xs cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Isolated Print Portal for White/Black Clean Invoice, Statement & Report Printing */}
      <PrintPortal isOpen={isPrintMode}>
        {printTarget === "RECEIPT" && selectedSaleReceipt && (
          <PrintableInvoiceTemplate
            companyName={settings.pharmacy_name || defaultTenantName}
            documentTitle="فاتورة مبيعات منشأة"
            invoiceNumber={selectedSaleReceipt.invoice_number}
            partyLabel="العميل"
            partyName={selectedSaleReceipt.customer_name || "عميل نقدي"}
            paymentMethod={
              PAYMENT_METHOD_LABELS[(selectedSaleReceipt.payment_method || "").toUpperCase()] ||
              selectedSaleReceipt.payment_method
            }
            date={formatDateTime(selectedSaleReceipt.created_at)}
            taxNumber={settings.tax_number}
            phone={settings.phone}
            items={(selectedSaleReceipt.items || []).map((it) => ({
              name: it.medicine_name || "صنف",
              quantity: it.quantity,
              unitPrice: formatMoneyValue(it.unit_price, selectedCurrency),
              totalPrice: formatMoneyValue(it.total_price, selectedCurrency),
            }))}
            discount={formatMoneyValue(selectedSaleReceipt.discount, selectedCurrency)}
            totalAmount={formatMoneyValue(selectedSaleReceipt.total_amount, selectedCurrency)}
          />
        )}

        {printTarget === "PURCHASE" && selectedPurchaseForPrint && (
          <div className="max-w-2xl mx-auto bg-white text-black p-4 space-y-4 text-xs" dir="rtl">
            <div className="text-center border-b-2 border-black pb-3 space-y-1">
              <h2 className="text-xl font-bold">{settings.pharmacy_name || defaultTenantName}</h2>
              {settings.phone && <p>الهاتف: {settings.phone}</p>}
              {settings.tax_number && <p>الرقم الضريبي: {settings.tax_number}</p>}
              <p className="text-sm font-bold pt-1">
                فاتورة مشتريات وتوريد مخزني — مرجع: {selectedPurchaseForPrint.referenceNumber}
              </p>
            </div>
            <div className="space-y-1 border-b border-black pb-2">
              <div className="flex justify-between">
                <span>المورد / الشركة الموردة:</span>
                <span className="font-bold">{selectedPurchaseForPrint.supplierName}</span>
              </div>
              <div className="flex justify-between">
                <span>تاريخ التوريد:</span>
                <span className="font-mono">{selectedPurchaseForPrint.date}</span>
              </div>
              <div className="flex justify-between">
                <span>إجمالي الأصناف / الوحدات:</span>
                <span className="font-mono">
                  {selectedPurchaseForPrint.itemsCount} صنف ({selectedPurchaseForPrint.totalUnits} وحدة)
                </span>
              </div>
            </div>
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b-2 border-black">
                  <th className="py-1.5">الصنف</th>
                  <th className="py-1.5 text-center">الكمية الموردة</th>
                  <th className="py-1.5 text-center">تكلفة الوحدة</th>
                  <th className="py-1.5 text-left">إجمالي التكلفة</th>
                </tr>
              </thead>
              <tbody>
                {selectedPurchaseForPrint.lines && selectedPurchaseForPrint.lines.length > 0 ? (
                  selectedPurchaseForPrint.lines.map((line, idx) => (
                    <tr key={`${line.medicineName}-${idx}`} className="border-b border-black/30">
                      <td className="py-1.5">{line.medicineName}</td>
                      <td className="py-1.5 text-center font-mono">{line.quantity}</td>
                      <td className="py-1.5 text-center font-mono">
                        {formatMoneyValue(line.purchasePrice, selectedCurrency)}
                      </td>
                      <td className="py-1.5 text-left font-mono font-semibold">
                        {formatMoneyValue(line.lineTotal, selectedCurrency)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr className="border-b border-black/30">
                    <td className="py-1.5">توريد أصناف معتمدة</td>
                    <td className="py-1.5 text-center font-mono">{selectedPurchaseForPrint.totalUnits}</td>
                    <td className="py-1.5 text-center">-</td>
                    <td className="py-1.5 text-left font-mono font-semibold">
                      {formatMoneyValue(selectedPurchaseForPrint.totalCost, selectedCurrency)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="border-t-2 border-black pt-2 space-y-1">
              <div className="flex justify-between text-base font-bold">
                <span>إجمالي فاتورة المشتريات:</span>
                <span className="font-mono">
                  {formatMoneyValue(selectedPurchaseForPrint.totalCost, selectedCurrency)}
                </span>
              </div>
              {selectedPurchaseForPrint.notes && (
                <p className="pt-1 border-t border-dashed border-black">
                  ملاحظات: {selectedPurchaseForPrint.notes}
                </p>
              )}
            </div>
          </div>
        )}

        {printTarget === "CUSTOMER_HISTORY" && viewingCustomerHistory && (() => {
          const customerStmt = buildCustomerStatement(viewingCustomerHistory, sales, vouchers);
          return (
            <div className="max-w-2xl mx-auto bg-white text-black p-4 space-y-4 text-xs" dir="rtl">
              <div className="text-center border-b-2 border-black pb-3 space-y-1">
                <h2 className="text-xl font-bold">{settings.pharmacy_name || defaultTenantName}</h2>
                {settings.phone && <p>الهاتف: {settings.phone}</p>}
                {settings.tax_number && <p>الرقم الضريبي: {settings.tax_number}</p>}
                <p className="text-sm font-bold pt-1">
                  كشف حساب العميل التفصيلي: {customerStmt.partyName}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border border-black p-2 font-bold">
                <div>العميل: {customerStmt.partyName}</div>
                <div>الهاتف: {customerStmt.phone || "-"}</div>
                <div>إجمالي المدين (عليه): {formatMoneyValue(customerStmt.totalDebit, selectedCurrency)}</div>
                <div>إجمالي الدائن (له): {formatMoneyValue(customerStmt.totalCredit, selectedCurrency)}</div>
              </div>
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b-2 border-black">
                    <th className="py-1.5">التاريخ</th>
                    <th className="py-1.5">البيان</th>
                    <th className="py-1.5">رقم المستند</th>
                    <th className="py-1.5 text-center">مدين (عليه)</th>
                    <th className="py-1.5 text-center">دائن (له)</th>
                    <th className="py-1.5 text-left">الرصيد</th>
                  </tr>
                </thead>
                <tbody>
                  {customerStmt.rows.length === 0 ? (
                    <tr className="border-b border-black/30">
                      <td colSpan={6} className="py-4 text-center">
                        لا توجد حركات مالية مسجلة لهذا العميل.
                      </td>
                    </tr>
                  ) : (
                    customerStmt.rows.map((entry, idx) => (
                      <tr key={`${entry.reference}-${idx}`} className="border-b border-black/30">
                        <td className="py-1.5 font-mono">{entry.date}</td>
                        <td className="py-1.5">{entry.description}</td>
                        <td className="py-1.5 font-mono">{entry.reference}</td>
                        <td className="py-1.5 text-center font-mono">
                          {entry.debit > 0 ? formatMoneyValue(entry.debit, selectedCurrency) : "-"}
                        </td>
                        <td className="py-1.5 text-center font-mono">
                          {entry.credit > 0 ? formatMoneyValue(entry.credit, selectedCurrency) : "-"}
                        </td>
                        <td className="py-1.5 text-left font-mono font-bold">
                          {formatMoneyValue(entry.runningBalance, selectedCurrency)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <div className="border-t-2 border-black pt-2 flex justify-between text-sm font-bold">
                <span>الرصيد النهائي المستحق على العميل:</span>
                <span className="font-mono">
                  {formatMoneyValue(customerStmt.closingBalance, selectedCurrency)}
                </span>
              </div>
            </div>
          );
        })()}

        {printTarget === "STATEMENT" && viewingPartyStatement && (
          <div className="max-w-2xl mx-auto bg-white text-black p-4 space-y-4 text-xs" dir="rtl">
            <div className="text-center border-b-2 border-black pb-3 space-y-1">
              <h2 className="text-xl font-bold">{settings.pharmacy_name || defaultTenantName}</h2>
              {settings.phone && <p>الهاتف: {settings.phone}</p>}
              {settings.tax_number && <p>الرقم الضريبي: {settings.tax_number}</p>}
              <p className="text-sm font-bold pt-1">
                كشف حساب {viewingPartyStatement.partyType === "CUSTOMER" ? "العميل" : "المورد"}:{" "}
                {viewingPartyStatement.partyName}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 border border-black p-2 font-bold">
              <div>
                {viewingPartyStatement.partyType === "CUSTOMER" ? "إجمالي المدين (عليه)" : "إجمالي المدين (سداد)"}:{" "}
                {formatMoneyValue(viewingPartyStatement.totalDebit, selectedCurrency)}
              </div>
              <div>
                {viewingPartyStatement.partyType === "CUSTOMER" ? "إجمالي الدائن (له)" : "إجمالي الدائن (توريد)"}:{" "}
                {formatMoneyValue(viewingPartyStatement.totalCredit, selectedCurrency)}
              </div>
              <div>الرصيد الحالي: {formatMoneyValue(viewingPartyStatement.closingBalance, selectedCurrency)}</div>
            </div>
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b-2 border-black">
                  <th className="py-1.5">التاريخ</th>
                  <th className="py-1.5">البيان</th>
                  <th className="py-1.5">رقم المستند</th>
                  <th className="py-1.5 text-center">
                    {viewingPartyStatement.partyType === "CUSTOMER" ? "مدين (عليه)" : "مدين (سداد)"}
                  </th>
                  <th className="py-1.5 text-center">
                    {viewingPartyStatement.partyType === "CUSTOMER" ? "دائن (له)" : "دائن (توريد)"}
                  </th>
                  <th className="py-1.5 text-left">الرصيد</th>
                </tr>
              </thead>
              <tbody>
                {viewingPartyStatement.rows.map((entry, idx) => (
                  <React.Fragment key={`${entry.reference}-${idx}`}>
                    <tr className="border-b border-black/30">
                      <td className="py-1.5 font-mono">{entry.date}</td>
                      <td className="py-1.5">{entry.description}</td>
                      <td className="py-1.5 font-mono">{entry.reference}</td>
                      <td className="py-1.5 text-center font-mono">
                        {entry.debit > 0 ? formatMoneyValue(entry.debit, selectedCurrency) : "-"}
                      </td>
                      <td className="py-1.5 text-center font-mono">
                        {entry.credit > 0 ? formatMoneyValue(entry.credit, selectedCurrency) : "-"}
                      </td>
                      <td className="py-1.5 text-left font-mono font-bold">
                        {formatMoneyValue(entry.runningBalance, selectedCurrency)}
                      </td>
                    </tr>
                    {isDetailedStatement &&
                      entry.lineItems &&
                      entry.lineItems.length > 0 && (
                        <tr className="border-b border-black/20">
                          <td colSpan={6} className="py-1 pr-4 text-[11px]">
                            تفاصيل الأصناف:{" "}
                            {entry.lineItems
                              .map(
                                (li) =>
                                  `${li.name} (×${li.quantity} = ${formatMoneyValue(
                                    li.totalPrice,
                                    selectedCurrency
                                  )})`
                              )
                              .join(" ، ")}
                          </td>
                        </tr>
                      )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {printTarget === "REPORT" && (
          <div className="max-w-2xl mx-auto bg-white text-black p-4 space-y-4 text-xs" dir="rtl">
            <div className="text-center border-b-2 border-black pb-3 space-y-1">
              <h2 className="text-xl font-bold">{settings.pharmacy_name || defaultTenantName}</h2>
              {settings.phone && <p>الهاتف: {settings.phone}</p>}
              {settings.tax_number && <p>الرقم الضريبي: {settings.tax_number}</p>}
              <p className="text-sm font-bold pt-1">التقرير المالي المعتمد للمنشأة ({reportSubTab})</p>
            </div>
            <table className="w-full text-right border-collapse">
              <tbody>
                <tr className="border-b border-black/30">
                  <td className="py-2 font-semibold">إجمالي المبيعات الصافية</td>
                  <td className="py-2 text-left font-mono font-bold">
                    {formatMoneyValue(financialStatements.netSalesRevenue, selectedCurrency)}
                  </td>
                </tr>
                <tr className="border-b border-black/30">
                  <td className="py-2 font-semibold">تكلفة البضاعة المباعة (COGS)</td>
                  <td className="py-2 text-left font-mono">
                    {formatMoneyValue(financialStatements.estimatedCOGS, selectedCurrency)}
                  </td>
                </tr>
                <tr className="border-b border-black/30">
                  <td className="py-2 font-semibold">مجمل الربح</td>
                  <td className="py-2 text-left font-mono font-bold">
                    {formatMoneyValue(financialStatements.grossProfit, selectedCurrency)}
                  </td>
                </tr>
                <tr className="border-b border-black/30">
                  <td className="py-2 font-semibold">المصروفات التشغيلية</td>
                  <td className="py-2 text-left font-mono">
                    {formatMoneyValue(financialStatements.operatingExpenses, selectedCurrency)}
                  </td>
                </tr>
                <tr className="border-t-2 border-black">
                  <td className="py-2 font-bold text-sm">صافي الربح</td>
                  <td className="py-2 text-left font-mono font-bold text-sm">
                    {formatMoneyValue(financialStatements.netProfit, selectedCurrency)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {printTarget === "VOUCHER" && selectedVoucherForPrint && (
          <div className="max-w-xl mx-auto bg-white text-black p-5 space-y-4 text-xs border-2 border-black" dir="rtl">
            <div className="text-center border-b-2 border-black pb-3 space-y-1">
              <h2 className="text-xl font-bold">{settings.pharmacy_name || defaultTenantName}</h2>
              {settings.phone && <p>الهاتف: {settings.phone}</p>}
              {settings.tax_number && <p>الرقم الضريبي: {settings.tax_number}</p>}
              <p className="text-base font-bold pt-1">
                {selectedVoucherForPrint.voucher_type === "RECEIPT" ? "سند قبض مالي" : "سند صرف مالي"}
              </p>
              <p className="font-mono text-[11px]">
                رقم السند: VCH-{selectedVoucherForPrint.id.slice(0, 8).toUpperCase()}
              </p>
            </div>
            <div className="space-y-2 border-b border-black pb-3">
              <div className="flex justify-between">
                <span>التاريخ:</span>
                <span className="font-mono font-bold">{selectedVoucherForPrint.voucher_date}</span>
              </div>
              <div className="flex justify-between">
                <span>{selectedVoucherForPrint.voucher_type === "RECEIPT" ? "استلمنا من:" : "صرفنا إلى:"}</span>
                <span className="font-bold">{selectedVoucherForPrint.party_name}</span>
              </div>
              <div className="flex justify-between">
                <span>طريقة الدفع:</span>
                <span className="font-bold">{extractPaymentMethodFromNotes(selectedVoucherForPrint.notes)}</span>
              </div>
              <div className="flex justify-between text-sm border-t border-dashed border-black pt-2">
                <span className="font-bold">المبلغ:</span>
                <span className="font-mono font-bold">
                  {formatMoneyValue(selectedVoucherForPrint.amount, selectedCurrency)}
                </span>
              </div>
            </div>
            {selectedVoucherForPrint.notes && (
              <div className="border-b border-black pb-3">
                <span className="font-bold">البيان / الملاحظات: </span>
                <span>{selectedVoucherForPrint.notes}</span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-6 pt-4 text-center">
              <div className="border-t border-black pt-1">توقيع أمين الصندوق / المحاسب</div>
              <div className="border-t border-black pt-1">توقيع المستلم / الطرف</div>
            </div>
          </div>
        )}
      </PrintPortal>

      <BalanceAttestationModal
        isOpen={Boolean(attestationCustomer)}
        onClose={() => setAttestationCustomer(null)}
        customer={
          attestationCustomer
            ? {
                id: attestationCustomer.id,
                name: attestationCustomer.name,
                phone: attestationCustomer.phone,
                balance: Number(attestationCustomer.balance || 0),
                attestedAt: (attestationCustomer as any).attested_at || null,
                attestationStatus: (attestationCustomer as any).attestation_status || null,
              }
            : null
        }
        companyName={settings.pharmacy_name || defaultTenantName}
        rows={
          attestationCustomer
            ? buildCustomerStatement(attestationCustomer, sales, vouchers).rows.map((r) => ({
                id: r.id,
                date: r.date,
                description: r.description,
                ref: r.reference,
                debit: r.debit,
                credit: r.credit,
                balance: r.runningBalance,
              }))
            : []
        }
        formatAmount={(val) => formatMoneyValue(val, selectedCurrency)}
        tenantSlug={activeSlug}
        targetTable="pharmacy_customers"
        onStatusUpdated={(_id, status) => {
          pushToast(
            "success",
            status === "ATTESTED"
              ? "تم اعتماد مصادقة الرصيد وحفظها في قاعدة البيانات."
              : "تم تحديث حالة مصادقة الرصيد."
          );
        }}
      />

      <ClientCorrespondenceModal
        isOpen={Boolean(correspondenceCustomer)}
        onClose={() => setCorrespondenceCustomer(null)}
        customer={
          correspondenceCustomer
            ? {
                id: correspondenceCustomer.id,
                name: correspondenceCustomer.name,
                phone: correspondenceCustomer.phone,
                balance: Number(correspondenceCustomer.balance || 0),
              }
            : null
        }
        companyName={settings.pharmacy_name || defaultTenantName}
        formatAmount={(val) => formatMoneyValue(val, selectedCurrency)}
        tenantSlug={activeSlug}
        onActionComplete={(channel, templateTitle) => {
          pushToast(
            "success",
            channel === "COPY"
              ? `تم نسخ نص (${templateTitle}) بنجاح.`
              : `تم تجهيز إرسال (${templateTitle}) بنجاح.`
          );
        }}
      />

      <CameraInvoiceScannerModal
        isOpen={isCameraInvoiceModalOpen}
        onClose={() => setIsCameraInvoiceModalOpen(false)}
        vendors={availableSuppliers.map((s) => ({
          id: s.id,
          name: s.name,
        }))}
        onSaveAsPurchaseInvoice={handleSaveScannedPharmacyPurchase}
        onApplyToForm={handleApplyScannedPurchaseToForm}
        title="قراءة فاتورة المشتريات بالكاميرا (نظام المنشأة)"
        currencyLabel={CURRENCY_LABELS[selectedCurrency] || selectedCurrency}
      />
    </div>
  );
};

export const PharmacySystemView: React.FC<PharmacySystemViewProps> = (props) => {
  const activeSlug = useMemo(() => {
    const isStandalonePharmacy =
      typeof window !== "undefined" && window.location.pathname.startsWith("/pharmacy");
    const urlSlug =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("tenant") ||
          new URLSearchParams(window.location.search).get("client") ||
          ""
        : "";
    const pharmacyStored =
      typeof window !== "undefined"
        ? localStorage.getItem("pharmacy_activeTenantSlug") ||
          sessionStorage.getItem("pharmacy_activeTenantSlug") ||
          ""
        : "";
    const resolved =
      props.tenantSlug ||
      urlSlug ||
      pharmacyStored ||
      (isStandalonePharmacy
        ? ""
        : TenantIsolationService.resolveActiveTenant() ||
          TenantIsolationService.getActiveTenant() ||
          (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
          "") ||
      "pharmacy";
    return resolved.trim().toLowerCase() || "pharmacy";
  }, [props.tenantSlug]);

  const defaultTenantName = useMemo(() => {
    const details = TenantIsolationService.getActiveTenantDetails(activeSlug);
    return details?.nameAr || `منشأة (${activeSlug})`;
  }, [activeSlug]);

  const existingPlanCtx = useContext(PlanContext);

  const content = (
    <PharmacyAuthGate activeSlug={activeSlug} pharmacyName={defaultTenantName}>
      {(auth) => (
        <PharmacySystemInner
          {...props}
          activeSlug={activeSlug}
          defaultTenantName={defaultTenantName}
          auth={auth}
        />
      )}
    </PharmacyAuthGate>
  );

  if (existingPlanCtx) {
    return content;
  }

  return (
    <PlanProvider defaultCompanyName={defaultTenantName} tenantSlug={activeSlug}>
      {content}
    </PlanProvider>
  );
};

export default PharmacySystemView;
