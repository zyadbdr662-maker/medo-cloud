import React, { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { FormNavigationBar } from "./FormNavigationBar";
import { BackButton } from "./common/BackButton";
import { OnlineStatusBadge } from "./common/OnlineStatusBadge";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { useActiveBranch } from "../hooks/useActiveBranch";
import {
  OFFLINE_SALES_UPDATED_EVENT,
  cachePosCatalog,
  loadCachedPosCatalog,
} from "../services/offlinePosStorage";
import {
  getPendingSales,
  getProducts,
  isServiceWorkerSupported,
  savePendingSale,
  saveProducts,
  syncPendingSalesWithSupabase,
} from "../utils/offlineStorage";
import {
  createInvoice,
  fetchInvoices,
  generateNextInvoiceNumber,
  generateUuid,
  isDuplicateInvoiceError,
  isValidUuid,
  postInvoiceAccountingJournals,
} from "../services/invoiceService";
import { getUserDefaultBranchId } from "../services/branchAccountingService";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../services/fuePointsService";
import { normalizeStockCategory } from "../services/inventoryService";
import { syncInventoryStockQuantity } from "../services/inventoryDocumentService";
import {
  fetchLoyaltySettings,
  fetchCustomerSingleBalance,
  calculateEarnedPoints,
  calculateRedeemValue,
  processInvoiceLoyaltyPoints,
  getDefaultLoyaltySettings,
  type LoyaltySettings,
} from "../services/loyaltyPointsService";
import {
  ShoppingBag,
  Plus,
  Search,
  Printer,
  Calendar,
  DollarSign,
  ArrowDownLeft,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Wallet,
  Building,
  CreditCard,
  Truck,
  Phone,
  Filter,
  Eye,
  FileText,
  BadgeCheck,
  ChevronDown,
  Layers,
  Share2,
  FileDown,
  ArrowLeftRight,
  QrCode,
  Barcode,
  ShieldCheck,
  Sparkles,
  Menu,
  Trash2,
  BarChart3,
  Lock,
  Zap,
  X,
  UserPlus,
  Award,
} from "lucide-react";
import { exportInvoiceToPdf } from "../services/pdfExporter";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CurrencyCode,
  CurrencyInfo,
  Customer,
  Invoice,
  InvoiceItem,
  InvoicePaymentMethod,
  InvoiceType,
  InventoryItem,
} from "../types/erp";
import {
  formatMoney,
  formatNumberOnly,
  getPaymentInstrumentAccounts,
  resolvePaymentMethodToGLAccountId,
} from "../services/erpStorage";
import { formatDate, formatDualDate } from "../utils/formatters";
import { generateZatcaQr } from "../utils/zatca";
import { QuickAddCustomerModal, QuickAddItemModal } from "./QuickAddModals";
import { ElectronicInvoicingModule } from "./ElectronicInvoicingModule";
import { ErrorBoundary } from "./ErrorBoundary";
import { ColumnCustomizer, useColumnVisibility, ColumnDef } from "./ColumnCustomizer";
import { Combobox, ComboboxOption } from "./Combobox";
import { WindowModal } from "./ui/WindowModal";
import { convertToBaseUnit, formatStockDistribution } from "../utils/unitConversion";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";

interface SalesAndReturnsViewProps {
  invoices?: Invoice[];
  customers?: Customer[];
  accounts?: Account[];
  cashVaults?: CashVaultItem[];
  bankAccounts?: BankAccountItem[];
  inventoryItems?: InventoryItem[];
  currencies?: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  onSaveInvoice: (invoice: Invoice) => void;
  onAddCustomer?: (customer: Customer) => void;
  onAddInventoryItem?: (item: InventoryItem) => void;
  onPrintDocument: (docType: "INVOICE", data: any) => void;
  onShareDocument?: (data: any) => void;
}

export const SalesAndReturnsView: React.FC<SalesAndReturnsViewProps> = ({
  invoices = [],
  customers: propCustomers = [],
  accounts = [],
  cashVaults = [],
  bankAccounts = [],
  inventoryItems: propInventoryItems = [],
  currencies = [],
  displayCurrency,
  onSaveInvoice,
  onAddCustomer,
  onAddInventoryItem,
  onPrintDocument,
  onShareDocument,
}) => {
  const isOnline = useOnlineStatus();
  const { activeBranchId, isHQ, refreshTick } = useActiveBranch();
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const [fallbackMainBranchId, setFallbackMainBranchId] = useState<string>("");
  const [cachedProducts, setCachedProducts] = useState<InventoryItem[]>([]);
  const [cachedCustomers, setCachedCustomers] = useState<Customer[]>([]);
  const [pendingOfflineInvoices, setPendingOfflineInvoices] = useState<Invoice[]>([]);
  const [isSyncingOffline, setIsSyncingOffline] = useState<boolean>(false);
  const [offlineSyncNotice, setOfflineSyncNotice] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const [fastAddedProducts, setFastAddedProducts] = useState<InventoryItem[]>([]);

  const customers = useMemo(() => {
    const safePropCustomers = Array.isArray(propCustomers) ? propCustomers : [];
    const safeCachedCustomers = Array.isArray(cachedCustomers) ? cachedCustomers : [];
    if (!isOnline && safeCachedCustomers.length > 0) return safeCachedCustomers;
    return safePropCustomers.length > 0 ? safePropCustomers : safeCachedCustomers;
  }, [isOnline, propCustomers, cachedCustomers]);

  const inventoryItems = useMemo(() => {
    const safePropItems = Array.isArray(propInventoryItems) ? propInventoryItems : [];
    const safeCachedItems = Array.isArray(cachedProducts) ? cachedProducts : [];
    const safeFastItems = Array.isArray(fastAddedProducts) ? fastAddedProducts : [];

    const baseList =
      !isOnline && safeCachedItems.length > 0
        ? safeCachedItems
        : safePropItems.length > 0
        ? safePropItems
        : safeCachedItems;

    if (safeFastItems.length === 0) return baseList;
    const map = new Map<string, InventoryItem>();
    safeFastItems.forEach((it) => {
      if (it?.id) map.set(it.id, it);
    });
    baseList.forEach((it) => {
      if (it?.id && !map.has(it.id)) map.set(it.id, it);
    });
    return Array.from(map.values());
  }, [isOnline, propInventoryItems, cachedProducts, fastAddedProducts]);

  const [viewMode, setViewMode] = useState<"POS" | "REPORTS">("POS");
  const [activeTab, setActiveTab] = useState<"ALL" | "SALES" | "RETURNS" | "EXPENSES" | "EINVOICE">("ALL");
  const [showTopMenu, setShowTopMenu] = useState(false);
  const [showPaymentToolsModal, setShowPaymentToolsModal] = useState(false);
  const [showPrintSettingsModal, setShowPrintSettingsModal] = useState(false);
  const [showShiftCloseModal, setShowShiftCloseModal] = useState(false);
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const [printPaperSize, setPrintPaperSize] = useState<"THERMAL_80MM" | "A4">("THERMAL_80MM");
  const [autoPrintOnSave, setAutoPrintOnSave] = useState(false);
  const [printShowQr, setPrintShowQr] = useState(true);
  const [posToastNotice, setPosToastNotice] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [isManualPaidOverride, setIsManualPaidOverride] = useState(false);

  const SALES_COLUMNS: ColumnDef[] = [
    { id: "invoiceNumber", label: "رقم الفاتورة / المستند", locked: true },
    { id: "type", label: "النوع" },
    { id: "customerName", label: "العميل" },
    { id: "date", label: "التاريخ" },
    { id: "totalAmount", label: "إجمالي الفاتورة" },
    { id: "salesExpenseAmount", label: "مصروفات المبيعات" },
    { id: "paidAmount", label: "المدفوع" },
    { id: "remainingAmount", label: "المتبقي (الذمة)" },
    { id: "paymentMethod", label: "وسيلة الدفع" },
    { id: "status", label: "الحالة" },
    { id: "actions", label: "إجراءات", locked: true },
  ];
  const { visibleColumns: salesVis, updateVisibility: updateSalesVis, isVisible: isSalesVis } = useColumnVisibility("sales_and_returns_list", SALES_COLUMNS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCustomerFilter, setSelectedCustomerFilter] = useState("ALL");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("ALL");
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState("ALL");
  const [showAddInvoiceModal, setShowAddInvoiceModal] = useState(false);
  const [invoicePointsError, setInvoicePointsError] = useState<string | null>(null);
  const [isSavingInvoice, setIsSavingInvoice] = useState(false);
  const [isInvoiceSaved, setIsInvoiceSaved] = useState(false);
  const [savedInvoiceId, setSavedInvoiceId] = useState<string | null>(null);
  const [lastSavedInvoice, setLastSavedInvoice] = useState<Invoice | null>(null);
  const [showResetSavedConfirm, setShowResetSavedConfirm] = useState(false);
  const submittingRef = useRef(false);
  const [invoiceSaveError, setInvoiceSaveError] = useState<string | null>(null);
  const [creditControlError, setCreditControlError] = useState<string | null>(null);
  const [selectedInvoiceDetails, setSelectedInvoiceDetails] = useState<Invoice | null>(null);
  const [showQuickAddCustomer, setShowQuickAddCustomer] = useState(false);
  const [showQuickAddItem, setShowQuickAddItem] = useState(false);
  const [activeRowForItemAdd, setActiveRowForItemAdd] = useState<string | null>(null);
  const [barcodeSearchTerm, setBarcodeSearchTerm] = useState("");
  const [showClearanceItems, setShowClearanceItems] = useState(false);

  // Fast Add Item Modal State (إضافة صنف جديد سريع من سطر الفاتورة/الكاشير)
  const [showFastAddItemModal, setShowFastAddItemModal] = useState(false);
  const [fastItemName, setFastItemName] = useState("");
  const [fastItemBarcode, setFastItemBarcode] = useState("");
  const [fastItemUnit, setFastItemUnit] = useState("حبة");
  const [fastItemSellingPrice, setFastItemSellingPrice] = useState("");
  const [fastItemCostPrice, setFastItemCostPrice] = useState("");
  const [fastItemStock, setFastItemStock] = useState("");
  const [isSavingFastItem, setIsSavingFastItem] = useState(false);
  const [fastItemError, setFastItemError] = useState<string | null>(null);

  // New Invoice / POS Form State
  const [invType, setInvType] = useState<"SALES" | "SALES_RETURN">("SALES");
  const [invCustomerId, setInvCustomerId] = useState("");
  const [invOriginalNumber, setInvOriginalNumber] = useState("");
  const [invReturnReason, setInvReturnReason] = useState("عيوب مصنعية / عدم مطابقة للمواصفات");
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings>(() => getDefaultLoyaltySettings("medo-tech"));
  const [selectedCustomerLoyaltyPoints, setSelectedCustomerLoyaltyPoints] = useState<number>(0);
  const [invRedeemPoints, setInvRedeemPoints] = useState<number>(0);
  const [invDate, setInvDate] = useState(new Date().toISOString().split("T")[0]);
  const [invDueDate, setInvDueDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [invCurrency, setInvCurrency] = useState<CurrencyCode>(displayCurrency || "YER_SANAA");

  const availableCurrencies = useMemo<CurrencyInfo[]>(() => {
    if (currencies && currencies.length > 0) return currencies;
    return [
      { code: "YER_SANAA", name: "ريال يمني (صنعاء)", symbol: "ر.ي", exchangeRateToUSD: 530, isLocal: true, isBase: true },
      { code: "YER_ADEN", name: "ريال يمني (عدن)", symbol: "ر.ي (ع)", exchangeRateToUSD: 1920, isLocal: true },
      { code: "SAR", name: "ريال سعودي", symbol: "ر.س", exchangeRateToUSD: 3.75, isLocal: false },
      { code: "USD", name: "دولار أمريكي", symbol: "$", exchangeRateToUSD: 1, isLocal: false },
    ];
  }, [currencies]);

  const isYerCurrency = useCallback((code?: CurrencyCode) => {
    return !code || code === "YER_SANAA" || code === "YER_ADEN";
  }, []);

  const getCurrencyToYerRate = useCallback(
    (code: CurrencyCode): number => {
      if (isYerCurrency(code)) return 1;
      const baseYerCode: CurrencyCode = displayCurrency === "YER_ADEN" ? "YER_ADEN" : "YER_SANAA";
      const baseYerToUsd =
        availableCurrencies.find((c) => c.code === baseYerCode)?.exchangeRateToUSD ||
        (baseYerCode === "YER_ADEN" ? 1920 : 530);
      if (code === "USD") return baseYerToUsd;
      const targetToUsd = availableCurrencies.find((c) => c.code === code)?.exchangeRateToUSD;
      if (targetToUsd && targetToUsd > 0) {
        return Number((baseYerToUsd / targetToUsd).toFixed(2));
      }
      if (code === "SAR") return Number((baseYerToUsd / 3.75).toFixed(2));
      if (code === "EUR") return Number((baseYerToUsd / 0.92).toFixed(2));
      return 1;
    },
    [availableCurrencies, displayCurrency, isYerCurrency]
  );

  const [invExchangeRate, setInvExchangeRate] = useState<number>(() =>
    getCurrencyToYerRate(displayCurrency || "YER_SANAA")
  );

  useEffect(() => {
    setInvExchangeRate(getCurrencyToYerRate(invCurrency));
  }, [invCurrency, getCurrencyToYerRate]);

  const convertAmountToInvoiceCurrency = useCallback(
    (amount: number, sourceCurrency?: CurrencyCode, overrideRate?: number, targetCurrency?: CurrencyCode): number => {
      const target = targetCurrency || invCurrency;
      const src = sourceCurrency || "YER_SANAA";
      if (src === target || (isYerCurrency(src) && isYerCurrency(target))) {
        return amount;
      }
      const srcToYer = getCurrencyToYerRate(src);
      const targetToYer = overrideRate && overrideRate > 0 ? overrideRate : getCurrencyToYerRate(target);
      const amountInYer = amount * srcToYer;
      const converted = targetToYer > 0 ? amountInYer / targetToYer : amountInYer;
      return isYerCurrency(target) ? Math.round(converted) : Math.round(converted * 100) / 100;
    },
    [invCurrency, getCurrencyToYerRate, isYerCurrency]
  );

  const [invTaxRate, setInvTaxRate] = useState<number>(0);
  const [invDiscount, setInvDiscount] = useState<number>(0);
  const [invSalesExpense, setInvSalesExpense] = useState<number>(0); // مصروفات المبيعات والشحن
  const [invPaymentMethod, setInvPaymentMethod] = useState<InvoicePaymentMethod>("CASH");
  const [invWalletName, setInvWalletName] = useState("محفظة جوالي");
  const [invWalletNumber, setInvWalletNumber] = useState("");
  const [invWalletEmail, setInvWalletEmail] = useState("");
  const [invPaidAmount, setInvPaidAmount] = useState<number>(0);
  const [invPaymentAccountId, setInvPaymentAccountId] = useState<string>(
    cashVaults[0]?.glAccountId || "110101"
  );
  const [invNotes, setInvNotes] = useState("");
  const [invTerms, setInvTerms] = useState("السداد خلال المدة المحددة بالفاتورة");

  const paymentInstrumentOptions = useMemo(
    () => getPaymentInstrumentAccounts(accounts, cashVaults, bankAccounts),
    [accounts, cashVaults, bankAccounts]
  );

  // ✅ اختيار أول عميل تلقائياً بمجرد تحميل قائمة العملاء
  useEffect(() => {
    if (customers && customers.length > 0) {
      const exists = customers.some(c => c.id === invCustomerId);
      if (!invCustomerId || !exists) {
        setInvCustomerId(customers[0].id);
      }
    }
  }, [customers, invCustomerId]);

  // Items in POS Cart / Invoice Form (starts empty for clean POS empty state)
  const [invItems, setInvItems] = useState<InvoiceItem[]>([]);

  // --- Supabase Cloud Invoices Integration ---
  const [cloudInvoices, setCloudInvoices] = useState<Invoice[]>([]);

  const getActiveTenantSlug = useCallback((): string => {
    if (typeof window === "undefined") return "medo-tech";
    try {
      const params = new URLSearchParams(window.location.search);
      const urlTenant = params.get("tenant") || params.get("client") || params.get("company");
      if (urlTenant) return urlTenant.toLowerCase().trim();
    } catch {}
    return localStorage.getItem("medo_active_tenant_slug") || "medo-tech";
  }, []);

  useEffect(() => {
    let mounted = true;
    const resolveFallbackBranch = async () => {
      const tenantSlug = getActiveTenantSlug();
      if (!tenantSlug) return;
      try {
        const { data, error } = await supabase
          .from("branches")
          .select("id, branch_name, branch_code")
          .eq("tenant_slug", tenantSlug)
          .eq("is_active", true);

        const safeBranches = !error && Array.isArray(data) ? data : [];
        if (mounted && safeBranches.length > 0) {
          const mainBranch =
            safeBranches.find(
              (b: any) =>
                /^(main|hq|001)$/i.test(String(b.branch_code || "").trim()) ||
                String(b.branch_name || "").includes("الرئيسي")
            ) || safeBranches[0];
          if (mainBranch?.id) {
            setFallbackMainBranchId(String(mainBranch.id));
          }
        }
      } catch {
        // الحماية من الانهيار عند تعذر جلب الفرع الرئيسي
      }
    };
    void resolveFallbackBranch();
    return () => {
      mounted = false;
    };
  }, [getActiveTenantSlug]);

  // تخزين المنتجات والعملاء في localforage عند الاتصال، والقراءة منها عند انقطاع الإنترنت
  useEffect(() => {
    isServiceWorkerSupported();
    const tenantSlug = getActiveTenantSlug();
    if (!tenantSlug) return;

    let mounted = true;
    const syncCatalog = async () => {
      try {
        if (isOnline) {
          if (propInventoryItems.length > 0 || propCustomers.length > 0) {
            await Promise.all([
              saveProducts(propInventoryItems, tenantSlug),
              cachePosCatalog(tenantSlug, propInventoryItems, propCustomers),
            ]);
          }
          const { data, error } = await supabase
            .from("inventory")
            .select("*")
            .eq("tenant_slug", tenantSlug);

          if (!error && Array.isArray(data) && data.length > 0) {
            const mappedProducts: InventoryItem[] = data.map((row: any) => {
              const costVal = Number(row.cost_price ?? row.purchase_price ?? 0) || 0;
              return {
                id: String(row.id),
                code: String(row.sku || row.code || row.id),
                sku: String(row.sku || row.code || ""),
                nameAr: String(row.name_ar || row.name || "صنف"),
                nameEn: String(row.name_en || row.name || ""),
                name: String(row.name || row.name_ar || "صنف"),
                category: String(row.category_name || row.category || "عام"),
                unit: String(row.unit || "حبة"),
                purchasePrice: costVal,
                costPrice: costVal,
                sellingPrice: Number(row.selling_price ?? row.sale_price ?? 0) || 0,
                quantityOnHand: Number(row.quantity ?? row.quantity_on_hand ?? 0) || 0,
                minStockThreshold: Number(row.min_stock_threshold ?? row.reorder_level ?? 5) || 5,
                currency: (row.currency || "YER_SANAA") as any,
                warehouseLocation: String(row.warehouse_location || "المستودع الرئيسي"),
                status: row.is_active === false ? "INACTIVE" : "ACTIVE",
              };
            });
            await saveProducts(mappedProducts, tenantSlug);
            if (mounted && propInventoryItems.length === 0) {
              setCachedProducts(mappedProducts);
            }
          }
        } else {
          const offlineList = await getProducts(tenantSlug);
          if (mounted && offlineList.length > 0) {
            setCachedProducts(offlineList);
          }
        }
      } catch {
        // الحماية من الانهيار عند فشل التخزين أو الشبكة
      }
    };

    void syncCatalog();
    return () => {
      mounted = false;
    };
  }, [isOnline, propInventoryItems, propCustomers, getActiveTenantSlug, refreshTick]);

  useEffect(() => {
    let mounted = true;
    const tenantSlug = getActiveTenantSlug();
    if (!tenantSlug) return;

    const refreshOfflineData = async () => {
      try {
        const [{ products, customers: storedCustomers }, storedProducts, queued] =
          await Promise.all([
            loadCachedPosCatalog(tenantSlug),
            getProducts(tenantSlug),
            getPendingSales(tenantSlug),
          ]);
        if (!mounted) return;
        setCachedProducts(storedProducts.length > 0 ? storedProducts : products);
        setCachedCustomers(storedCustomers);
        setPendingOfflineInvoices(queued.map((q) => q.invoice));
      } catch {
        // ignore localforage read failure
      }
    };

    void refreshOfflineData();
    const handleQueueUpdate = () => {
      void refreshOfflineData();
    };
    window.addEventListener(OFFLINE_SALES_UPDATED_EVENT, handleQueueUpdate);
    return () => {
      mounted = false;
      window.removeEventListener(OFFLINE_SALES_UPDATED_EVENT, handleQueueUpdate);
    };
  }, [getActiveTenantSlug, isOnline]);

  const mapCloudRowsToInvoices = useCallback(
    (data: any[]): Invoice[] =>
      data.map((dbInv: any) => ({
        id: dbInv.id || `inv-${dbInv.invoice_number}`,
        invoiceNumber: dbInv.invoice_number || "INV-CLOUD",
        type:
          dbInv.invoice_number?.startsWith("RET-") || dbInv.status === "returned"
            ? "SALES_RETURN"
            : "SALES",
        date:
          dbInv.date ||
          dbInv.created_at?.split("T")[0] ||
          new Date().toISOString().split("T")[0],
        dueDate: dbInv.due_date || undefined,
        branchId: dbInv.branch_id || undefined,
        customerId: dbInv.customer_id || undefined,
        partyId: dbInv.customer_id || undefined,
        partyName:
          customers.find((c) => c.id === dbInv.customer_id)?.nameAr || "عميل عام",
        customerName:
          customers.find((c) => c.id === dbInv.customer_id)?.nameAr || "عميل عام",
        currency: displayCurrency || "YER_SANAA",
        exchangeRate: 1,
        items: [],
        subtotal: Number(dbInv.total_amount) || 0,
        discountTotal: 0,
        discountAmount: 0,
        taxTotal: 0,
        taxAmount: 0,
        taxRate: 0,
        salesExpenseAmount: 0,
        grandTotal: Number(dbInv.total_amount) || 0,
        totalAmount: Number(dbInv.total_amount) || 0,
        paidAmount:
          dbInv.status === "paid" || dbInv.status === "PAID"
            ? Number(dbInv.total_amount)
            : 0,
        remainingAmount:
          dbInv.status === "paid" || dbInv.status === "PAID"
            ? 0
            : Number(dbInv.total_amount),
        paymentMethod: (dbInv.payment_method?.toUpperCase() ||
          "CASH") as InvoicePaymentMethod,
        status: (dbInv.status?.toUpperCase() || "PAID") as any,
        notes: dbInv.notes || "",
      })),
    [customers, displayCurrency]
  );

  const handleSyncOfflineQueue = useCallback(async () => {
    if (!isOnline || isSyncingOffline) return;
    const tenantSlug = getActiveTenantSlug();
    if (!tenantSlug) return;

    try {
      const queued = await getPendingSales(tenantSlug);
      if (queued.length === 0) return;

      setIsSyncingOffline(true);
      const result = await syncPendingSalesWithSupabase(tenantSlug);
      const remaining = await getPendingSales(tenantSlug);
      setPendingOfflineInvoices(remaining.map((r) => r.invoice));

      if (result.syncedCount > 0) {
        let refreshedData: any[] | null = null;
        try {
          let refreshQuery = supabase
            .from("invoices")
            .select("*")
            .eq("tenant_slug", tenantSlug);
          if ((!isHQ && activeBranchId) || (isHQ && activeBranchId)) {
            refreshQuery = refreshQuery.eq("branch_id", activeBranchId);
          }
          const refreshed = await refreshQuery.order("created_at", { ascending: false });
          if (!refreshed.error && Array.isArray(refreshed.data)) {
            refreshedData = refreshed.data;
          }
        } catch {
          refreshedData = null;
        }
        if (refreshedData && Array.isArray(refreshedData)) {
          setCloudInvoices(mapCloudRowsToInvoices(refreshedData));
        } else {
          setCloudInvoices((prev) => [...result.syncedInvoices, ...prev]);
        }
        setOfflineSyncNotice({
          type: "success",
          text: `تمت مزامنة ${result.syncedCount} فاتورة أوفلاين إلى السحابة وتنظيف الذاكرة المحلية بنجاح.`,
        });
      } else if (result.errors.length > 0) {
        setOfflineSyncNotice({
          type: "warning",
          text: `تعذر مزامنة بعض الفواتير (${result.errors[0]}). ستتم إعادة المحاولة تلقائياً.`,
        });
      }
    } catch {
      // لا توقف التطبيق عند فشل المزامنة
    } finally {
      setIsSyncingOffline(false);
    }
  }, [getActiveTenantSlug, isOnline, isSyncingOffline, mapCloudRowsToInvoices, activeBranchId, isHQ]);

  // مزامنة تلقائية عند عودة الاتصال بالإنترنت
  useEffect(() => {
    if (isOnline) {
      void handleSyncOfflineQueue();
    }
    const onBackOnline = () => {
      void handleSyncOfflineQueue();
    };
    window.addEventListener("online", onBackOnline);
    return () => {
      window.removeEventListener("online", onBackOnline);
    };
  }, [isOnline, handleSyncOfflineQueue]);

  // جلب الفواتير من Supabase عند تحميل الشاشة (في حالة الاتصال فقط) مع فلترة الفرع النشط
  useEffect(() => {
    if (!isOnline) return;
    const tenantSlug = getActiveTenantSlug();
    if (!tenantSlug) return;

    let mounted = true;
    const loadBranchInvoices = async () => {
      try {
        let query = supabase
          .from("invoices")
          .select("*")
          .eq("tenant_slug", tenantSlug);

        if ((!isHQ && activeBranchId) || (isHQ && activeBranchId)) {
          query = query.eq("branch_id", activeBranchId);
        }

        const { data, error } = await query.order("created_at", { ascending: false });
        if (!mounted) return;
        if (error) {
          console.warn(`⚠️ تعذر جلب الفواتير السحابية للمنشأة [${tenantSlug}]:`, error);
          return;
        }
        const safeList = Array.isArray(data) ? data : [];
        const mapped = mapCloudRowsToInvoices(safeList);
        setCloudInvoices(mapped);
        console.log(`✅ تم جلب ${mapped.length} فاتورة بنجاح من Supabase للمنشأة [${tenantSlug}].`);
      } catch (err) {
        console.warn("⚠️ خطأ في استدعاء جلب الفواتير:", err);
        if (mounted) setCloudInvoices([]);
      }
    };

    void loadBranchInvoices();
    return () => {
      mounted = false;
    };
  }, [isOnline, getActiveTenantSlug, mapCloudRowsToInvoices, activeBranchId, isHQ, refreshTick]);

  // دمج فواتير الأوفلاين و state_data المحلية مع فواتير Supabase السحابية لضمان عدم فقدان أي بيانات
  const mergedInvoices = useMemo(() => {
    const map = new Map<string, Invoice>();
    for (const inv of pendingOfflineInvoices) {
      const key = inv.invoiceNumber || inv.id;
      if (key) map.set(key, inv);
    }
    for (const inv of invoices) {
      const key = inv.invoiceNumber || inv.id;
      if (key && !map.has(key)) map.set(key, inv);
    }
    for (const inv of cloudInvoices) {
      const key = inv.invoiceNumber || inv.id;
      if (key && !map.has(key)) {
        map.set(key, inv);
      }
    }
    return Array.from(map.values());
  }, [pendingOfflineInvoices, invoices, cloudInvoices]);

  // --- High-Performance Eager Pricing Index (O(M) single-pass indexing, O(1) instant lookups) ---
  const pricingIndex = useMemo(() => {
    const latestSales = new Map<string, { price: number; date: string; customerName: string }>();
    const customerSales = new Map<string, { price: number; date: string; customerName: string }>();
    const latestPurchases = new Map<string, { price: number; date: string; vendorName: string }>();

    if (!mergedInvoices || mergedInvoices.length === 0) {
      return { latestSales, customerSales, latestPurchases };
    }

    // Sort invoices once by date descending
    const sorted = [...mergedInvoices].sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    for (const inv of sorted) {
      if (!inv.items || inv.items.length === 0) continue;
      const isSale = inv.type === "SALES" || (inv.type as string) === "FINAL";
      const isPurchase = inv.type === "PURCHASE";
      const cId = inv.customerId || inv.partyId;

      for (const it of inv.items) {
        if (!it.unitPrice) continue;
        const key = it.inventoryItemId || it.description?.trim();
        if (!key) continue;

        if (isSale) {
          if (!latestSales.has(key)) {
            latestSales.set(key, { price: it.unitPrice, date: inv.date, customerName: inv.partyName || "" });
          }
          if (cId) {
            const custKey = `${cId}::${key}`;
            if (!customerSales.has(custKey)) {
              customerSales.set(custKey, { price: it.unitPrice, date: inv.date, customerName: inv.partyName || "" });
            }
          }
        } else if (isPurchase) {
          if (!latestPurchases.has(key)) {
            latestPurchases.set(key, { price: it.unitPrice, date: inv.date, vendorName: inv.partyName || "" });
          }
        }
      }
    }

    return { latestSales, customerSales, latestPurchases };
  }, [mergedInvoices]);

  // Helper to extract pricing details in O(1) time
  const getItemPricingDetails = useCallback((item: InventoryItem, forCustomerId?: string) => {
    const currencySymbol = invCurrency === "SAR" ? "ر.س" : invCurrency === "USD" ? "$" : "ر.ي";
    const key = item.id;
    const nameKey = item.nameAr?.trim();

    let lastSellingPrice: number | null = item.lastSellingPrice || null;
    let lastSellingDate: string | null = null;
    let lastCustomerName: string | null = null;

    if (forCustomerId) {
      const custEntry = pricingIndex.customerSales.get(`${forCustomerId}::${key}`) ||
                        (nameKey ? pricingIndex.customerSales.get(`${forCustomerId}::${nameKey}`) : undefined);
      if (custEntry) {
        lastSellingPrice = custEntry.price;
        lastSellingDate = custEntry.date;
        lastCustomerName = custEntry.customerName;
      }
    }

    if (!lastSellingPrice) {
      const genEntry = pricingIndex.latestSales.get(key) || (nameKey ? pricingIndex.latestSales.get(nameKey) : undefined);
      if (genEntry) {
        lastSellingPrice = genEntry.price;
        lastSellingDate = genEntry.date;
        lastCustomerName = genEntry.customerName;
      }
    }

    if (!lastSellingPrice) {
      lastSellingPrice = item.sellingPrice || 0;
    }

    // Purchase price
    let purchasePrice: number | null = item.purchasePrice || null;
    let lastPurchaseDate: string | null = null;
    let lastVendorName: string | null = null;

    const purEntry = pricingIndex.latestPurchases.get(key) || (nameKey ? pricingIndex.latestPurchases.get(nameKey) : undefined);
    if (purEntry) {
      purchasePrice = purEntry.price;
      lastPurchaseDate = purEntry.date;
      lastVendorName = purEntry.vendorName;
    }

    if (!purchasePrice) {
      purchasePrice = item.purchasePrice || item.costPrice || 0;
    }

    const costPrice = item.costPrice || purchasePrice || 0;
    const standardSellingPrice = item.sellingPrice || 0;

    return {
      lastSellingPrice,
      lastSellingDate,
      lastCustomerName,
      purchasePrice,
      lastPurchaseDate,
      lastVendorName,
      costPrice,
      standardSellingPrice,
      currencySymbol,
    };
  }, [pricingIndex, invCurrency]);

  // Prepare Options for Searchable Selects
  const customerOptions: ComboboxOption[] = useMemo(() => {
    return customers.map(c => ({
      id: c.id,
      label: c.nameAr || c.name || "عميل بدون اسم",
      secondaryLabel: c.phone || ""
    }));
  }, [customers]);

  const visibleInventoryItems = useMemo(() => {
    if (invType === "SALES_RETURN") return inventoryItems;
    return inventoryItems.filter((inv) => {
      const cat = normalizeStockCategory((inv as any).stockCategory ?? (inv as any).stock_category);
      if (cat === "FRONT_STORE") return true;
      if (showClearanceItems && cat === "CLEARANCE") return true;
      return false;
    });
  }, [inventoryItems, invType, showClearanceItems]);

  const inventoryOptions: ComboboxOption[] = useMemo(() => {
    return visibleInventoryItems.map(inv => {
      const p = getItemPricingDetails(inv, invCustomerId);
      return {
        id: inv.id,
        label: inv.nameAr,
        secondaryLabel: `${inv.code} | بيع: ${p.lastSellingPrice.toLocaleString()} | تكلفة: ${p.costPrice.toLocaleString()}`
      };
    });
  }, [visibleInventoryItems, invCustomerId, getItemPricingDetails]);

  // Calculations for POS & Modal
  const invSubtotal = invItems.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  const invTaxAmount = (invSubtotal * (invTaxRate || 0)) / 100;
  const loyaltyRedeemValue =
    invType === "SALES" && loyaltySettings.is_enabled && invRedeemPoints > 0
      ? calculateRedeemValue(Math.min(invRedeemPoints, selectedCustomerLoyaltyPoints), loyaltySettings)
      : 0;
  const rawGrandTotal = invSubtotal + invTaxAmount - (invDiscount || 0) - loyaltyRedeemValue + (Number(invSalesExpense) || 0);
  const invGrandTotal = Math.max(0, Math.round(rawGrandTotal * 100) / 100);
  const baseGrandTotalYER = Math.round(invGrandTotal * (invExchangeRate || 1) * 100) / 100;
  const previewEarnedLoyaltyPoints =
    invType === "SALES" && invCustomerId && invCustomerId !== "WALK_IN"
      ? calculateEarnedPoints(baseGrandTotalYER, loyaltySettings)
      : 0;

  useEffect(() => {
    if (!isManualPaidOverride && invPaymentMethod !== "CREDIT") {
      setInvPaidAmount(invGrandTotal);
    }
  }, [invGrandTotal, invPaymentMethod, isManualPaidOverride]);

  const invRemainingAmount = Math.max(0, Math.round((invGrandTotal - (Number(invPaidAmount) || 0)) * 100) / 100);

  const getItemUnitCostInInvoiceCurrency = useCallback(
    (invItem: InventoryItem | undefined, factor: number = 1, unitName?: string): number => {
      if (!invItem) return 0;
      const pricing = getItemPricingDetails(invItem, invCustomerId);
      const lvl = invItem.unitHierarchy?.levels?.find((l) => l.unitName === unitName);
      const baseCost =
        lvl?.defaultCostPrice && lvl.defaultCostPrice > 0
          ? lvl.defaultCostPrice
          : pricing.costPrice * factor;
      return convertAmountToInvoiceCurrency(baseCost, invItem.currency);
    },
    [getItemPricingDetails, invCustomerId, convertAmountToInvoiceCurrency]
  );

  const formatItemAvailableStock = useCallback((invItem: InventoryItem): string => {
    const baseUnit = invItem.unitHierarchy?.baseUnit || invItem.unit || "حبة";
    const levels = invItem.unitHierarchy?.levels || [];
    const largest = [...levels].sort((a, b) => (b.cumulativeFactor || 1) - (a.cumulativeFactor || 1))[0];
    if (largest && (largest.cumulativeFactor || 1) > 1) {
      return formatStockDistribution(
        invItem.quantityOnHand || 0,
        largest.cumulativeFactor,
        baseUnit,
        largest.unitName
      ).replace(/^و\s+/, "");
    }
    return `${invItem.quantityOnHand || 0} ${baseUnit}`;
  }, []);

  // Invoice Profitability & Cost calculations (respecting unit hierarchy & currency)
  const invoiceCOGS = invItems.reduce((sum, item) => {
    const orig = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
    if (!orig) return sum;
    const baseUnit = orig.unitHierarchy?.baseUnit || orig.unit || "حبة";
    const factor = item.unitConversionFactor || 1;
    const baseQty =
      item.baseUnitQuantity ??
      convertToBaseUnit(Number(item.quantity) || 0, item.selectedUnit || baseUnit, baseUnit, factor);
    const baseUnitCostInCurr = convertAmountToInvoiceCurrency(orig.costPrice || 0, orig.currency);
    return sum + baseQty * baseUnitCostInCurr;
  }, 0);
  const invoiceGrossProfit = invSubtotal - invoiceCOGS;
  const invoiceMarginPercent = invSubtotal > 0 ? (invoiceGrossProfit / invSubtotal) * 100 : 0;

  const handleCurrencyChange = (newCurrency: CurrencyCode) => {
    const oldRate = invExchangeRate > 0 ? invExchangeRate : getCurrencyToYerRate(invCurrency);
    const newRate = getCurrencyToYerRate(newCurrency);
    const factor = newRate > 0 ? oldRate / newRate : 1;
    const roundCurr = (val: number) =>
      isYerCurrency(newCurrency) ? Math.round(val) : Math.round(val * 100) / 100;

    setInvCurrency(newCurrency);
    setInvExchangeRate(newRate);

    if (factor !== 1 && invItems.length > 0) {
      setInvItems((prev) =>
        prev.map((it) => {
          const newUnitPrice = roundCurr((Number(it.unitPrice) || 0) * factor);
          return {
            ...it,
            unitPrice: newUnitPrice,
            total: roundCurr((Number(it.quantity) || 0) * newUnitPrice),
          };
        })
      );
      setInvDiscount((prev) => roundCurr((prev || 0) * factor));
      setInvSalesExpense((prev) => roundCurr((prev || 0) * factor));
      setInvPaidAmount((prev) => roundCurr((prev || 0) * factor));
    }
  };

  // Quick helper to fill full payment or clear
  const handleSetPaidQuick = (type: "FULL" | "ZERO" | "HALF") => {
    if (type === "FULL") {
      setIsManualPaidOverride(false);
      setInvPaidAmount(invGrandTotal);
    }
    if (type === "ZERO") {
      setIsManualPaidOverride(true);
      setInvPaidAmount(0);
    }
    if (type === "HALF") {
      setIsManualPaidOverride(true);
      setInvPaidAmount(Math.round((invGrandTotal / 2) * 100) / 100);
    }
  };

  const handleNewInvoice = useCallback(() => {
    setInvType("SALES");
    setInvItems([]);
    setInvSalesExpense(0);
    setInvDiscount(0);
    setInvTaxRate(0);
    setInvPaidAmount(0);
    setIsManualPaidOverride(false);
    setInvPaymentMethod("CASH");
    setInvPaymentAccountId(cashVaults[0]?.glAccountId || "110101");
    setInvNotes("");
    setInvOriginalNumber("");
    setBarcodeSearchTerm("");
    setShowSearchSuggestions(false);
    setCreditControlError(null);
    setInvoicePointsError(null);
    setInvRedeemPoints(0);
    setInvDate(new Date().toISOString().split("T")[0]);
    setIsInvoiceSaved(false);
    setSavedInvoiceId(null);
    setLastSavedInvoice(null);
    setShowResetSavedConfirm(false);
  }, [cashVaults]);

  useEffect(() => {
    let mounted = true;
    const slug = getActiveTenantSlug();
    void fetchLoyaltySettings(slug).then((s) => {
      if (mounted) setLoyaltySettings(s);
    });
    return () => {
      mounted = false;
    };
  }, [getActiveTenantSlug]);

  useEffect(() => {
    let mounted = true;
    const slug = getActiveTenantSlug();
    setInvRedeemPoints(0);
    if (!invCustomerId || invCustomerId === "WALK_IN") {
      setSelectedCustomerLoyaltyPoints(0);
      return;
    }
    void fetchCustomerSingleBalance(slug, invCustomerId).then((pts) => {
      if (mounted) setSelectedCustomerLoyaltyPoints(pts);
    });
    return () => {
      mounted = false;
    };
  }, [invCustomerId, getActiveTenantSlug]);

  const handleOpenAddModal = (presetType: "SALES" | "SALES_RETURN" = "SALES") => {
    setInvType(presetType);
    setCreditControlError(null);
    setInvoicePointsError(null);
    setInvRedeemPoints(0);
    setIsInvoiceSaved(false);
    setSavedInvoiceId(null);
    setLastSavedInvoice(null);
    setShowResetSavedConfirm(false);
    setIsManualPaidOverride(presetType !== "SALES");
    const firstInv = inventoryItems && inventoryItems.length > 0 ? inventoryItems[0] : null;
    const firstPricing = firstInv ? getItemPricingDetails(firstInv, invCustomerId) : null;
    const initialYerPrice = firstPricing ? firstPricing.lastSellingPrice : 250000;
    const initialPrice = firstInv
      ? convertAmountToInvoiceCurrency(initialYerPrice, firstInv.currency)
      : convertAmountToInvoiceCurrency(initialYerPrice, "YER_SANAA");
    const baseUnit = firstInv?.unitHierarchy?.baseUnit || firstInv?.unit || "حبة";

    setInvItems([
      {
        id: generateUuid(),
        inventoryItemId: firstInv ? firstInv.id : undefined,
        description: firstInv ? firstInv.nameAr : (presetType === "SALES" ? "توريد بضاعة / خدمات تجارية" : "مردود بضاعة مرتجعة من العميل"),
        selectedUnit: firstInv ? baseUnit : undefined,
        unitConversionFactor: 1,
        baseUnitQuantity: convertToBaseUnit(1, baseUnit, baseUnit, 1),
        unitHierarchyBreakdown: firstInv ? `1 ${baseUnit}` : undefined,
        quantity: 1,
        unitPrice: initialPrice,
        taxPercent: 0,
        discount: 0,
        total: initialPrice,
      },
    ]);
    setInvSalesExpense(0);
    setInvDiscount(0);
    setInvTaxRate(0);
    setInvPaidAmount(presetType === "SALES" ? initialPrice : 0);
    setInvPaymentMethod(presetType === "SALES" ? "CASH" : "CREDIT");
    setInvPaymentAccountId(presetType === "SALES" ? (cashVaults[0]?.glAccountId || "110101") : "110301");
    setShowAddInvoiceModal(true);
  };

  const addInvoiceItem = () => {
    setInvItems((prev) => [
      ...prev,
      {
        id: generateUuid(),
        description: "",
        quantity: 1,
        unitPrice: 0,
        taxPercent: 0,
        discount: 0,
        total: 0,
      },
    ]);
  };

  const updateInvoiceItem = (id: string, field: keyof InvoiceItem, val: any) => {
    setInvItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated: InvoiceItem = { ...item, [field]: val };

        const currentItemId = field === "inventoryItemId" ? val : updated.inventoryItemId;
        const matchedInv = inventoryItems?.find((inv) => inv.id === currentItemId);

        if (field === "inventoryItemId") {
          if (matchedInv) {
            const hierarchy = matchedInv.unitHierarchy;
            const baseUnit = hierarchy?.baseUnit || matchedInv.unit || "حبة";
            updated.selectedUnit = baseUnit;
            updated.unitConversionFactor = 1;
            const qty = Number(updated.quantity) || 1;
            updated.baseUnitQuantity = convertToBaseUnit(qty, baseUnit, baseUnit, 1);
            updated.unitHierarchyBreakdown = `${qty} ${baseUnit}`;
          } else {
            updated.selectedUnit = undefined;
            updated.unitConversionFactor = 1;
            updated.baseUnitQuantity = Number(updated.quantity) || 1;
            updated.unitHierarchyBreakdown = undefined;
          }
        }

        if (field === "selectedUnit" && matchedInv) {
          const levels = matchedInv.unitHierarchy?.levels || [];
          const lvl = levels.find((l) => l.unitName === val);
          const factor = lvl?.cumulativeFactor || 1;
          updated.selectedUnit = val;
          updated.unitConversionFactor = factor;
          const qty = Number(updated.quantity) || 0;
          const baseUnitName = matchedInv.unitHierarchy?.baseUnit || matchedInv.unit || "حبة";
          updated.baseUnitQuantity = convertToBaseUnit(qty, val, baseUnitName, factor);
          updated.unitHierarchyBreakdown = `${qty} ${val} = ${updated.baseUnitQuantity} ${baseUnitName}`;

          // Auto-recalculate selling price from unitHierarchy settings & convert to active invoice currency
          const rawUnitPrice =
            lvl?.defaultSellingPrice && lvl.defaultSellingPrice > 0
              ? lvl.defaultSellingPrice
              : lvl?.sellingPrice && lvl.sellingPrice > 0
              ? lvl.sellingPrice
              : (matchedInv.sellingPrice || matchedInv.costPrice || 0) * factor;
          updated.unitPrice = convertAmountToInvoiceCurrency(rawUnitPrice, matchedInv.currency);
        }

        if (field === "quantity" || field === "unitPrice" || field === "selectedUnit") {
          const rawQty = field === "quantity" ? Number(val) : (Number(updated.quantity) || 0);
          const qty = Math.abs(rawQty || 0);
          if (field === "quantity" && rawQty < 0) {
            updated.quantity = qty;
          }
          const price = Math.abs(field === "unitPrice" ? Number(val) : (Number(updated.unitPrice) || 0));
          updated.total = Math.round(qty * price * 100) / 100;

          const factor = updated.unitConversionFactor || 1;
          const baseUnitName = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || "حبة";
          const currentUnit = updated.selectedUnit || baseUnitName;
          updated.baseUnitQuantity = Math.abs(convertToBaseUnit(qty, currentUnit, baseUnitName, factor));
          if (matchedInv) {
            updated.unitHierarchyBreakdown =
              factor > 1
                ? `${qty} ${currentUnit} = ${updated.baseUnitQuantity} ${baseUnitName}`
                : `${qty} ${currentUnit}`;
          }
        }

        return updated;
      })
    );
  };

  const removeInvoiceItem = (id: string) => {
    setInvItems((prev) => prev.filter((i) => i.id !== id));
  };

  const addInventoryItemToCart = useCallback(
    (matchedItem: InventoryItem) => {
      setCreditControlError(null);
      const pricing = getItemPricingDetails(matchedItem, invCustomerId);
      const baseUnit = matchedItem.unitHierarchy?.baseUnit || matchedItem.unit || "حبة";
      const existingLine = invItems.find(
        (i) => i.inventoryItemId === matchedItem.id && (!i.selectedUnit || i.selectedUnit === baseUnit)
      );

      if (existingLine) {
        updateInvoiceItem(existingLine.id, "quantity", (Number(existingLine.quantity) || 1) + 1);
      } else {
        const rawBasePrice = pricing.lastSellingPrice || matchedItem.sellingPrice || matchedItem.costPrice || 0;
        const unitPriceInCurr = convertAmountToInvoiceCurrency(rawBasePrice, matchedItem.currency);
        const baseQty = convertToBaseUnit(1, baseUnit, baseUnit, 1);

        const newItem: InvoiceItem = {
          id: generateUuid(),
          inventoryItemId: matchedItem.id,
          materialNumber: matchedItem.code || matchedItem.sku,
          description: matchedItem.nameAr,
          selectedUnit: baseUnit,
          unitConversionFactor: 1,
          baseUnitQuantity: baseQty,
          unitHierarchyBreakdown: `1 ${baseUnit}`,
          quantity: 1,
          unitPrice: unitPriceInCurr,
          total: unitPriceInCurr,
        };

        const hasSingleEmptyRow =
          invItems.length === 1 && !invItems[0].inventoryItemId && !invItems[0].description && invItems[0].total === 0;

        if (hasSingleEmptyRow) {
          setInvItems([newItem]);
        } else {
          setInvItems((prev) => [...prev, newItem]);
        }
      }
      setBarcodeSearchTerm("");
      setShowSearchSuggestions(false);
    },
    [getItemPricingDetails, invCustomerId, invItems, convertAmountToInvoiceCurrency]
  );

  const handleScanOrAddBarcode = (codeToScan?: string) => {
    const term = (codeToScan || barcodeSearchTerm).trim().toLowerCase();
    if (!term) return;

    const matchedItem = visibleInventoryItems?.find(
      (item) =>
        item.code?.toLowerCase() === term ||
        (item as any).barcode?.toLowerCase() === term ||
        item.sku?.toLowerCase() === term ||
        item.id.toLowerCase() === term ||
        item.nameAr.toLowerCase().includes(term)
    );

    if (!matchedItem) {
      const hiddenMatch = inventoryItems?.find(
        (item) =>
          item.code?.toLowerCase() === term ||
          (item as any).barcode?.toLowerCase() === term ||
          item.id.toLowerCase() === term
      );
      if (hiddenMatch) {
        const cat = normalizeStockCategory((hiddenMatch as any).stockCategory ?? (hiddenMatch as any).stock_category);
        if (cat === "CONSIGNMENT") {
          setCreditControlError(`الصنف "${hiddenMatch.nameAr}" مصنف كبضاعة أمانة ولا يُعرض في نقطة البيع.`);
        } else if (cat === "CLEARANCE" && !showClearanceItems) {
          setCreditControlError(`الصنف "${hiddenMatch.nameAr}" مصنف كبضاعة تصفية؛ فعّل زر "بضاعة التصفية" لإضافته.`);
        }
      }
      return;
    }

    addInventoryItemToCart(matchedItem);
  };

  const smartSearchMatches = useMemo(() => {
    const q = barcodeSearchTerm.trim().toLowerCase();
    if (!q) return [];
    return visibleInventoryItems
      .filter(
        (item) =>
          item.nameAr?.toLowerCase().includes(q) ||
          item.nameEn?.toLowerCase().includes(q) ||
          item.code?.toLowerCase().includes(q) ||
          item.sku?.toLowerCase().includes(q) ||
          (item as any).barcode?.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [barcodeSearchTerm, visibleInventoryItems]);

  // Filter all sales & returns (including active branch isolation)
  const salesAndReturns = (Array.isArray(mergedInvoices) ? mergedInvoices : []).filter((inv) => {
    if (inv.type !== "SALES" && inv.type !== "SALES_RETURN") return false;
    if (((!isHQ && activeBranchId) || (isHQ && activeBranchId)) && inv.branchId && inv.branchId !== activeBranchId) {
      return false;
    }
    return true;
  });

  const filteredInvoices = salesAndReturns.filter((inv) => {
    // Tab filter
    if (activeTab === "SALES" && inv.type !== "SALES") return false;
    if (activeTab === "RETURNS" && inv.type !== "SALES_RETURN") return false;
    if (activeTab === "EXPENSES" && (!inv.salesExpenseAmount || inv.salesExpenseAmount <= 0)) return false;

    // Customer filter
    if (selectedCustomerFilter !== "ALL" && inv.customerId !== selectedCustomerFilter && inv.partyId !== selectedCustomerFilter) {
      return false;
    }

    // Status filter
    if (selectedStatusFilter !== "ALL" && inv.status !== selectedStatusFilter) {
      return false;
    }

    // Payment method filter
    if (selectedPaymentFilter !== "ALL" && inv.paymentMethod !== selectedPaymentFilter) {
      return false;
    }

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const numMatch = inv.invoiceNumber?.toLowerCase().includes(q);
      const nameMatch = (inv.customerName || inv.partyName || "").toLowerCase().includes(q);
      const notesMatch = (inv.notes || "").toLowerCase().includes(q);
      return numMatch || nameMatch || notesMatch;
    }

    return true;
  });

  // Calculate high-level KPIs
  const totalGrossSales = salesAndReturns
    .filter((i) => i.type === "SALES")
    .reduce((sum, i) => sum + (i.totalAmount || 0), 0);

  const totalSalesReturns = salesAndReturns
    .filter((i) => i.type === "SALES_RETURN")
    .reduce((sum, i) => sum + (i.totalAmount || 0), 0);

  const totalNetSales = totalGrossSales - totalSalesReturns;

  const totalCollected = salesAndReturns.reduce((sum, i) => {
    const paid = i.paidAmount || (i.status === "PAID" ? i.totalAmount : 0);
    return sum + (i.type === "SALES" ? paid : -paid);
  }, 0);

  const totalReceivables = salesAndReturns.reduce((sum, i) => {
    const rem = i.remainingAmount !== undefined ? i.remainingAmount : (i.status === "PAID" ? 0 : i.totalAmount);
    return sum + (i.type === "SALES" ? rem : 0);
  }, 0);

  const totalSalesExpenses = salesAndReturns.reduce((sum, i) => sum + (i.salesExpenseAmount || 0), 0);

  // Profitability Guard & Cost States
  const [showProfitGuardModal, setShowProfitGuardModal] = useState(false);
  const [managerPasscode, setManagerPasscode] = useState("");
  const [passcodeError, setPasscodeError] = useState("");
  const [overrideReason, setOverrideReason] = useState("تخفيضات خاصة بالعميل وتصفية كميات بموافقة الإدارة");
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const validateCustomerCreditControl = useCallback(async (cust: Customer): Promise<boolean> => {
    setCreditControlError(null);
    if (invType !== "SALES") return true;

    const tenantSlug = getActiveTenantSlug();
    let isCreditHold = Boolean((cust as any).creditHold ?? (cust as any).credit_hold);
    let creditLimit = Number(cust.creditLimit ?? (cust as any).credit_limit ?? 0) || 0;
    let currentBalance = Number(cust.currentBalance ?? (cust as any).balance ?? 0) || 0;

    try {
      const rawHoldMap = localStorage.getItem(`medo_customer_credit_hold_${tenantSlug}`);
      if (rawHoldMap) {
        const parsed = JSON.parse(rawHoldMap);
        if (parsed && typeof parsed === "object" && cust.id in parsed) {
          isCreditHold = Boolean(parsed[cust.id]);
        }
      }
    } catch {
      // ignore local fallback error
    }

    try {
      const isCustUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        String(cust.id || "")
      );
      const { data: freshCust, error: freshErr } = await supabase
        .from("customers")
        .select("credit_limit, credit_hold, current_balance")
        .eq(isCustUuid ? "id" : "code", cust.id)
        .eq("tenant_slug", tenantSlug)
        .maybeSingle();

      if (!freshErr && freshCust) {
        if (freshCust.credit_hold !== undefined && freshCust.credit_hold !== null) {
          isCreditHold = Boolean(freshCust.credit_hold);
        }
        if (freshCust.credit_limit !== undefined && freshCust.credit_limit !== null) {
          creditLimit = Number(freshCust.credit_limit) || 0;
        }
        if (freshCust.current_balance !== undefined && freshCust.current_balance !== null) {
          currentBalance = Number(freshCust.current_balance) || 0;
        }
      }
    } catch {
      // fallback silently to state values if offline or missing column
    }

    if (isCreditHold) {
      setCreditControlError("عذراً، هذا العميل موقوف ائتمانياً.");
      return false;
    }

    const isCreditSale = invPaymentMethod === "CREDIT" || invRemainingAmount > 0;
    if (isCreditSale && creditLimit > 0) {
      const creditExposure = invRemainingAmount > 0 ? invRemainingAmount : invGrandTotal;
      const projectedBalance = currentBalance + creditExposure;
      if (projectedBalance > creditLimit) {
        setCreditControlError(
          `تجاوز سقف الائتمان المسموح (${creditLimit.toLocaleString()} ريال). الرصيد الحالي: ${currentBalance.toLocaleString()} والمبلغ المطلوب: ${creditExposure.toLocaleString()}.`
        );
        return false;
      }
    }

    return true;
  }, [invType, getActiveTenantSlug, invPaymentMethod, invRemainingAmount, invGrandTotal]);

  const [liveNextInvoiceNumber, setLiveNextInvoiceNumber] = useState<string>("");

  const nextInvoiceNumberPreview = useMemo(() => {
    const prefix = invType === "SALES" ? "INV-SALES" : "RET-SALES";
    const year = new Date().getFullYear();
    const basePrefix = `${prefix}-${year}-`;
    let maxSeq = 0;
    for (const inv of salesAndReturns) {
      const rawNum = String(inv?.invoiceNumber || "").trim();
      if (!rawNum.startsWith(basePrefix)) continue;
      const match = rawNum.slice(basePrefix.length).match(/^(\d+)/);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (!Number.isNaN(parsed) && parsed > maxSeq) maxSeq = parsed;
      }
    }
    return `${basePrefix}${String(maxSeq + 1).padStart(4, "0")}`;
  }, [invType, salesAndReturns]);

  useEffect(() => {
    let active = true;
    const prefix = invType === "SALES" ? "INV-SALES" : "RET-SALES";
    if (!isOnline) {
      setLiveNextInvoiceNumber(nextInvoiceNumberPreview);
      return;
    }
    const tenantSlug = getActiveTenantSlug();
    void generateNextInvoiceNumber(tenantSlug, prefix, 0).then((num) => {
      if (active && num) {
        setLiveNextInvoiceNumber(num);
      }
    });
    return () => {
      active = false;
    };
  }, [invType, isOnline, salesAndReturns.length, refreshTick, getActiveTenantSlug, nextInvoiceNumberPreview]);

  const validateBeforeSave = useCallback(
    async (opts?: { quickWalkIn?: boolean }): Promise<{ ok: boolean; cust?: Customer }> => {
      setCreditControlError(null);
      setInvoicePointsError(null);

      if (invItems.length === 0 || invItems.every((i) => !i.description?.trim())) {
        setCreditControlError("يرجى إضافة صنف واحد على الأقل إلى السلة قبل الحفظ.");
        return { ok: false };
      }

      const fallbackWalkIn: Customer = {
        id: customers[0]?.id || "WALK_IN",
        code: customers[0]?.code || "CASH-POS",
        nameAr: "عميل نقدي (بيع سريع)",
        nameEn: "Walk-in Cash Customer",
        phone: "",
        city: "",
        currentBalance: 0,
        currency: invCurrency,
        glAccountId: "110101",
      };

      const selectedCust = opts?.quickWalkIn
        ? (customers.find((c) => c.id === invCustomerId) || fallbackWalkIn)
        : customers.find((c) => c.id === invCustomerId);

      if (!selectedCust) {
        setCreditControlError("⚠️ يرجى اختيار عميل صحيح أولاً قبل الحفظ.");
        return { ok: false };
      }

      if (!opts?.quickWalkIn && selectedCust.id !== "WALK_IN") {
        const isCreditAllowed = await validateCustomerCreditControl(selectedCust);
        if (!isCreditAllowed) return { ok: false };
      }

      const itemsBelowCost = invItems.filter((item) => {
        const originalInvItem = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
        if (!originalInvItem) return false;
        const unitCost = getItemUnitCostInInvoiceCurrency(
          originalInvItem,
          item.unitConversionFactor || 1,
          item.selectedUnit
        );
        return (item.unitPrice || 0) < unitCost;
      });

      if (itemsBelowCost.length > 0) {
        setShowProfitGuardModal(true);
        return { ok: false };
      }

      return { ok: true, cust: selectedCust };
    },
    [
      invItems,
      customers,
      invCurrency,
      invCustomerId,
      validateCustomerCreditControl,
      inventoryItems,
      getItemUnitCostInInvoiceCurrency,
    ]
  );

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSavingInvoice || isInvoiceSaved) return;
    const check = await validateBeforeSave({ quickWalkIn: false });
    if (!check.ok) return;
    await executeSave({ quickWalkIn: false, fromProfitOverride: false });
  };

  const handleQuickCashSale = async () => {
    if (submittingRef.current || isSavingInvoice || isInvoiceSaved) return;
    const check = await validateBeforeSave({ quickWalkIn: true });
    if (!check.ok) return;
    await executeSave({ quickWalkIn: true, fromProfitOverride: false });
  };

  const handleCancelInvoiceForm = (closeModal = false) => {
    if (isInvoiceSaved) {
      setShowResetSavedConfirm(true);
      return;
    }
    handleNewInvoice();
    if (closeModal) {
      setShowAddInvoiceModal(false);
    }
  };

  const confirmStartNewInvoice = (closeModal = false) => {
    setShowResetSavedConfirm(false);
    handleNewInvoice();
    if (closeModal) {
      setShowAddInvoiceModal(false);
    }
  };

  const executeSave = async (opts?: {
    quickWalkIn?: boolean;
    fromProfitOverride?: boolean;
    printAfterSave?: boolean;
  }) => {
    if (submittingRef.current || isInvoiceSaved) return;
    submittingRef.current = true;
    setIsSavingInvoice(true);
    try {
    setInvoicePointsError(null);
    setCreditControlError(null);
    setInvoiceSaveError(null);

    const isQuick = Boolean(opts?.quickWalkIn);
    const fallbackWalkIn: Customer = {
      id: customers[0]?.id || "WALK_IN",
      code: customers[0]?.code || "CASH-POS",
      nameAr: "عميل نقدي (بيع سريع)",
      nameEn: "Walk-in Cash Customer",
      phone: "",
      city: "",
      currentBalance: 0,
      currency: invCurrency,
      glAccountId: "110101",
    };

    const cust = isQuick
      ? customers.find((c) => c.id === invCustomerId) || fallbackWalkIn
      : customers.find((c) => c.id === invCustomerId);

    if (!cust) {
      setCreditControlError("⚠️ يرجى اختيار عميل صحيح أولاً قبل الحفظ.");
      return;
    }

    if (!isQuick && cust.id !== "WALK_IN") {
      const isCreditAllowed = await validateCustomerCreditControl(cust);
      if (!isCreditAllowed) {
        setShowProfitGuardModal(false);
        return;
      }
    }

    if (!Array.isArray(invItems) || invItems.length === 0 || Number(invGrandTotal || 0) <= 0) {
      setCreditControlError("يرجى إضافة صنف واحد على الأقل بقيمة إجمالية أكبر من صفر قبل الحفظ.");
      return;
    }

    const tenantSlug = getActiveTenantSlug();
    const canDeduct = await deductPoints(tenantSlug, FUE_POINTS_COST.ISSUE_INVOICE, "إصدار فاتورة");
    if (!canDeduct) {
      setInvoicePointsError(INSUFFICIENT_POINTS_MESSAGE);
      return;
    }

    const prefix = invType === "SALES" ? "INV-SALES" : "RET-SALES";
    const year = new Date().getFullYear();
    const basePrefix = `${prefix}-${year}-`;
    let localMaxSeq = 0;
    for (const inv of salesAndReturns) {
      const rawNum = String(inv?.invoiceNumber || "").trim();
      if (!rawNum.startsWith(basePrefix)) continue;
      const match = rawNum.slice(basePrefix.length).match(/^(\d+)/);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (!Number.isNaN(parsed) && parsed > localMaxSeq) localMaxSeq = parsed;
      }
    }
    let nextNum = isOnline
      ? await generateNextInvoiceNumber(tenantSlug, prefix, localMaxSeq)
      : `${basePrefix}${String(localMaxSeq + 1).padStart(4, "0")}`;

    const effectivePaymentMethod: InvoicePaymentMethod = isQuick ? "CASH" : invPaymentMethod;
    const effectivePaymentAccount = isQuick ? (cashVaults[0]?.glAccountId || "110101") : invPaymentAccountId;
    const paidVal = isQuick ? invGrandTotal : Number(invPaidAmount) || 0;
    const remainingVal = Math.max(0, Math.round((invGrandTotal - paidVal) * 100) / 100);

    let calculatedStatus: Invoice["status"] = "PENDING";
    if (invType === "SALES_RETURN") {
      calculatedStatus = "RETURNED";
    } else if (remainingVal === 0) {
      calculatedStatus = "PAID";
    } else if (paidVal > 0) {
      calculatedStatus = "PARTIALLY_PAID";
    }

    const normalizedItems: InvoiceItem[] = invItems.map((item) => {
      const matchedInv = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
      const baseUnit = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || item.selectedUnit || "حبة";
      const factor = item.unitConversionFactor || 1;
      const qty = Math.abs(Number(item.quantity) || 1);
      const baseQty = Math.abs(convertToBaseUnit(qty, item.selectedUnit || baseUnit, baseUnit, factor));
      return {
        ...item,
        quantity: qty,
        billingQuantity: qty,
        selectedUnit: item.selectedUnit || baseUnit,
        unitConversionFactor: factor,
        baseUnitQuantity: baseQty,
        unitHierarchyBreakdown:
          factor > 1 ? `${qty} ${item.selectedUnit || baseUnit} = ${baseQty} ${baseUnit}` : `${qty} ${baseUnit}`,
      };
    });

    const baseTotalYER = Math.round(invGrandTotal * (invExchangeRate || 1) * 100) / 100;
    const currencyMetaNote = !isYerCurrency(invCurrency)
      ? `[عملة: ${invCurrency} | سعر الصرف: ${invExchangeRate} | المعادل الأساسي YER: ${baseTotalYER.toLocaleString()}]`
      : "";
    const quickSaleTag = isQuick ? "[بيع سريع - بدون فاتورة]" : "";
    const overrideTag = opts?.fromProfitOverride ? `[تجاوز مبيعات تحت التكلفة: ${overrideReason}]` : "";
    const combinedNotes = [invNotes?.trim(), quickSaleTag, currencyMetaNote, overrideTag]
      .filter(Boolean)
      .join(" ");

    const defaultBranchId =
      activeBranchId || fallbackMainBranchId || getUserDefaultBranchId(tenantSlug);

    const generatedInvoiceId = generateUuid();

    const newInvoice: Invoice = {
      id: generatedInvoiceId,
      invoiceNumber: nextNum,
      type: invType,
      date: invDate,
      billingDate: invDate,
      dueDate: invDueDate,
      branchId: defaultBranchId,
      partyId: cust.id,
      partyName: cust.nameAr || cust.name || "عميل عام",
      customerId: cust.id,
      customerName: cust.nameAr || cust.name || "عميل عام",
      currency: invCurrency,
      documentCurrency: invCurrency,
      exchangeRate: invExchangeRate || 1,
      items: normalizedItems,
      subtotal: invSubtotal,
      netValue: invSubtotal - invDiscount,
      discountTotal: invDiscount,
      discountAmount: invDiscount,
      taxTotal: invTaxAmount,
      taxAmount: invTaxAmount,
      taxRate: invTaxRate,
      salesExpenseAmount: Number(invSalesExpense) || 0,
      grandTotal: invGrandTotal,
      totalAmount: invGrandTotal,
      paidAmount: paidVal,
      remainingAmount: remainingVal,
      paymentMethod: effectivePaymentMethod,
      walletName: effectivePaymentMethod.startsWith("WALLET") ? invWalletName : undefined,
      walletNumber: effectivePaymentMethod.startsWith("WALLET") ? invWalletNumber : undefined,
      walletEmail: effectivePaymentMethod.startsWith("WALLET") ? invWalletEmail : undefined,
      paymentAccountId: effectivePaymentAccount,
      originalInvoiceNumber: invOriginalNumber || undefined,
      returnReason: invType === "SALES_RETURN" ? invReturnReason : undefined,
      status: calculatedStatus,
      paymentTerms: invTerms,
      notes: combinedNotes || undefined,
      qrCodeData: generateZatcaQr(
        TenantIsolationService.getActiveTenantDetails(tenantSlug)?.nameAr || tenantSlug || "",
        "300000000000003",
        new Date().toISOString(),
        invGrandTotal.toString(),
        invTaxAmount.toString()
      ),
    };

    // تجهيز بيانات الفاتورة وبنودها لـ Supabase / RPC الذرية
    const invoiceData = {
      id: generatedInvoiceId,
      tenant_slug: tenantSlug,
      branch_id: defaultBranchId,
      customer_id: cust.id !== "WALK_IN" && isValidUuid(cust.id) ? cust.id.trim() : null,
      customer_name: cust.nameAr || cust.name || "عميل نقدي",
      invoice_type: invType,
      invoice_number: nextNum,
      date: invDate,
      due_date: invDueDate || null,
      total_amount: baseTotalYER,
      status: calculatedStatus.toLowerCase(),
      payment_method: effectivePaymentMethod,
      notes: newInvoice.notes || null,
    };

    const itemsData = (normalizedItems || []).map((item) => {
      const rawPid = item.inventoryItemId || (item as any).product_id || null;
      return {
        product_id: isValidUuid(rawPid) ? rawPid.trim() : null,
        description: item.description || "بند مبيعات",
        quantity: Math.abs(Number(item.baseUnitQuantity || item.quantity) || 1),
        unit_price: Number(item.unitPrice) || 0,
        total: Number(item.total) || 0,
      };
    });

    const journalCostItems = (normalizedItems || []).map((item) => {
      const matchedInv = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
      const rawPid = item.inventoryItemId || (item as any).product_id || null;
      const baseQty = Math.abs(Number(item.baseUnitQuantity || item.quantity) || 0);
      const baseCostPrice =
        Number(matchedInv?.costPrice ?? matchedInv?.purchasePrice ?? (item as any).costPrice ?? 0) || 0;
      return {
        product_id: isValidUuid(rawPid) ? rawPid.trim() : null,
        description: item.description || "بند مبيعات",
        quantity: baseQty,
        cost_price: baseCostPrice,
      };
    });

    const finalizeUiAfterSave = (
      noticeText: string,
      type: "success" | "warning",
      docInvoice?: Invoice
    ) => {
      const resolvedDoc = docInvoice || newInvoice;
      setPosToastNotice({ type, text: noticeText });
      setIsInvoiceSaved(true);
      setSavedInvoiceId(resolvedDoc.id);
      setLastSavedInvoice(resolvedDoc);
      setShowResetSavedConfirm(false);
      if (autoPrintOnSave || opts?.printAfterSave) {
        onPrintDocument("INVOICE", resolvedDoc);
      }
      setShowProfitGuardModal(false);
      setInvoiceSaveError(null);
      setManagerPasscode("");
      setPasscodeError("");
      if (viewMode === "POS" && !showAddInvoiceModal) {
        handleNewInvoice();
      }
    };

    const applyLocalCachedStockUpdate = (lines: Array<{ itemId?: string; itemNameAr?: string; quantity: number }>) => {
      if (lines.length === 0) return;
      setCachedProducts((prev) => {
        const updated = prev.map((prod) => {
          const matched = lines.find(
            (l) => l.itemId === prod.id || (l.itemNameAr && l.itemNameAr.trim() === (prod.nameAr || "").trim())
          );
          if (!matched) return prod;
          const oldQty = Number(prod.quantityOnHand || 0);
          const soldOrReturnedQty = Math.abs(Number(matched.quantity) || 0);
          // البيع يطرح دائماً: newQty = Math.max(0, oldQty - Math.abs(soldQty))
          // مرتجع البيع يضيف دائماً: newQty = oldQty + Math.abs(returnedQty)
          // اختبار: شراء 25 -> بيع 5 = 20 | بيع 3 مرات (5+5+5) = 10 | مرتجع بيع 2 = 12
          const newQty =
            invType === "SALES"
              ? Math.max(0, oldQty - soldOrReturnedQty)
              : oldQty + soldOrReturnedQty;
          return { ...prod, quantityOnHand: newQty };
        });
        void saveProducts(updated, tenantSlug);
        return updated;
      });
    };

    const offlineStockLines = (normalizedItems || [])
      .filter((it) => Boolean(it.inventoryItemId || it.description))
      .map((it) => ({
        itemId: it.inventoryItemId,
        itemNameAr: it.description,
        quantity: Math.abs(Number(it.baseUnitQuantity || it.quantity) || 0),
      }))
      .filter((it) => it.quantity > 0);

    // في وضع عدم الاتصال: الحفظ في localforage تحت مفتاح pending_offline_sales
    if (!isOnline) {
      onSaveInvoice(newInvoice);
      applyLocalCachedStockUpdate(offlineStockLines);
      const nextQueue = await savePendingSale({
        tenant_slug: tenantSlug,
        invoice: newInvoice,
        invoiceData,
        itemsData,
      });
      setPendingOfflineInvoices(
        nextQueue
          .filter((item) => item.tenant_slug === tenantSlug.toLowerCase().trim())
          .map((item) => item.invoice)
      );
      setOfflineSyncNotice({
        type: "warning",
        text: `تم الحفظ محلياً، ستُزامن تلقائياً (${nextNum}).`,
      });
      finalizeUiAfterSave(`تم الحفظ محلياً، ستُزامن تلقائياً (${nextNum}).`, "warning");
      return;
    }

    // عند الاتصال: إن كان هناك savedInvoiceId نُحدّث السجل الحالي بدلاً من INSERT لمنع تكرار uq_invoices_tenant_number
    try {
      if (savedInvoiceId) {
        const { error: updErr } = await supabase
          .from("invoices")
          .update({
            customer_name: cust.nameAr || cust.name || "عميل نقدي",
            total_amount: baseTotalYER,
            payment_method: effectivePaymentMethod,
            notes: newInvoice.notes || null,
          })
          .eq("id", savedInvoiceId)
          .eq("tenant_slug", tenantSlug);
        if (updErr) {
          throw updErr;
        }
        setIsInvoiceSaved(true);
        const existingDoc = lastSavedInvoice || { ...newInvoice, id: savedInvoiceId };
        if (opts?.printAfterSave) {
          onPrintDocument("INVOICE", existingDoc);
        }
        setPosToastNotice({
          type: "success",
          text: `✅ تم حفظ وتحديث الفاتورة (${existingDoc.invoiceNumber}) بنجاح`,
        });
        return;
      }

      let effectiveInvoiceData = { ...invoiceData, invoice_number: nextNum };
      let effectiveNewInvoice: Invoice = { ...newInvoice, invoiceNumber: nextNum };
      let res = await createInvoice(effectiveInvoiceData as any, itemsData);

      // إذا عاد تعارض برقم فاتورة قديم يخص فاتورة أخرى (وليس إعادة إرسال لنفس العملية)، ولّد رقماً جديداً وأعد المحاولة مرة واحدة فقط
      const returnedExistingId = res.data?.invoice?.id;
      const isSameRetry =
        res.data?.alreadyExists &&
        returnedExistingId &&
        returnedExistingId === generatedInvoiceId;

      if (
        (res.data?.alreadyExists && !isSameRetry) ||
        isDuplicateInvoiceError(res.error)
      ) {
        const regenerated = await generateNextInvoiceNumber(tenantSlug, prefix, localMaxSeq + 1);
        const retryInvoiceNumber =
          regenerated && regenerated !== nextNum
            ? regenerated
            : `${prefix}-${year}-${String(localMaxSeq + 2).padStart(4, "0")}-${generateUuid().slice(0, 4).toUpperCase()}`;
        nextNum = retryInvoiceNumber;
        effectiveInvoiceData = { ...effectiveInvoiceData, invoice_number: retryInvoiceNumber };
        effectiveNewInvoice = { ...effectiveNewInvoice, invoiceNumber: retryInvoiceNumber };
        res = await createInvoice(effectiveInvoiceData as any, itemsData);
      }

      if (res.error) {
        if (isDuplicateInvoiceError(res.error)) {
          setOfflineSyncNotice({
            type: "success",
            text: `الفاتورة مسجلة مسبقاً (${nextNum})`,
          });
          finalizeUiAfterSave(
            `الفاتورة مسجلة مسبقاً (${nextNum})`,
            "success",
            effectiveNewInvoice
          );
          return;
        }
        const errMsgText = String(res.error?.message || res.error || "");
        const isPureNetworkOutage =
          (typeof navigator !== "undefined" && !navigator.onLine) ||
          /failed to fetch|networkerror|err_internet_disconnected/i.test(errMsgText);

        if (isPureNetworkOutage) {
          onSaveInvoice(effectiveNewInvoice);
          applyLocalCachedStockUpdate(offlineStockLines);
          const nextQueue = await savePendingSale({
            tenant_slug: tenantSlug,
            invoice: effectiveNewInvoice,
            invoiceData: effectiveInvoiceData,
            itemsData,
          });
          setPendingOfflineInvoices(
            nextQueue
              .filter((item) => item.tenant_slug === tenantSlug.toLowerCase().trim())
              .map((item) => item.invoice)
          );
          setOfflineSyncNotice({
            type: "warning",
            text: `تم الحفظ محلياً، ستُزامن تلقائياً (${nextNum}).`,
          });
          finalizeUiAfterSave(
            `تم الحفظ محلياً، ستُزامن تلقائياً (${nextNum}).`,
            "warning",
            effectiveNewInvoice
          );
          return;
        }

        console.error("خطأ الحفظ (SalesAndReturnsView):", res.error);
        const strictErrMsg = `فشل الحفظ: ${errMsgText || "تعذر حفظ الفاتورة في قاعدة البيانات"}`;
        setInvoiceSaveError(strictErrMsg);
        setPosToastNotice({ type: "error", text: strictErrMsg });
        setOfflineSyncNotice({ type: "error", text: strictErrMsg });
        return;
      }

      const savedInvoice: Invoice = res.data?.invoice?.id
        ? {
            ...effectiveNewInvoice,
            id: res.data.invoice.id,
            invoiceNumber: res.data.invoice.invoice_number || nextNum,
          }
        : effectiveNewInvoice;

      // نجاح صامت عند إعادة الإرسال المكررة: لا نخصم مخزوناً إضافياً ولا نرحّل قيوداً ولا نستدعي onSaveInvoice (تجنب الإدراج المكرر)
      if (res.data?.alreadyExists) {
        setCloudInvoices((prev) =>
          prev.some(
            (inv) =>
              inv.id === savedInvoice.id ||
              (savedInvoice.invoiceNumber && inv.invoiceNumber === savedInvoice.invoiceNumber)
          )
            ? prev
            : [savedInvoice, ...prev]
        );
        setOfflineSyncNotice({
          type: "success",
          text: `الفاتورة مسجلة مسبقاً (${savedInvoice.invoiceNumber}) دون تكرار أو خصم إضافي.`,
        });
        finalizeUiAfterSave(
          `الفاتورة مسجلة مسبقاً (${savedInvoice.invoiceNumber})`,
          "success",
          savedInvoice
        );
        return;
      }

      setCloudInvoices((prev) => [savedInvoice, ...prev]);

      // ✅ 1. تحديث أرصدة المخزون (تُخصم ذرياً داخل RPC إن كانت atomicHandled === true، ونُحدّث الكاش المحلي فقط)
      const stockUpdateLines = offlineStockLines;
      const handledAtomically = Boolean(res.data?.atomicHandled);

      if (stockUpdateLines.length > 0) {
        if (!handledAtomically) {
          await syncInventoryStockQuantity({
            tenantSlug,
            branchId: defaultBranchId,
            mode: invType === "SALES" ? "DECREASE" : "INCREASE",
            items: stockUpdateLines,
          });
        }

        applyLocalCachedStockUpdate(stockUpdateLines);
      }

      // ✅ 2. ترحيل القيود المحاسبية (تُرحّل ذرياً داخل RPC إن كانت atomicHandled === true)
      if (!handledAtomically) {
        const journalRes = await postInvoiceAccountingJournals({
          tenantSlug,
          invoice: {
            id: savedInvoice.id,
            invoice_number: savedInvoice.invoiceNumber,
            date: invDate,
            total_amount: baseTotalYER,
            payment_method: effectivePaymentMethod,
            currency: invCurrency,
            branch_id: defaultBranchId,
          },
          items: journalCostItems,
          isReturn: invType === "SALES_RETURN",
        });

        if (journalRes.error) {
          console.error("خطأ ترحيل القيود المحاسبية (SalesAndReturnsView):", journalRes.error);
          setOfflineSyncNotice({
            type: "warning",
            text: `تم حفظ الفاتورة (${nextNum}) لكن تعذر ترحيل القيد المحاسبي: ${journalRes.error?.message || "خطأ غير معروف"}`,
          });
        }
      }

      // ✅ 3. معالجة نقاط الولاء (FUE) + سجل النقاط
      let loyaltySummaryMsg = "";
      if (cust.id !== "WALK_IN") {
        const loyRes = await processInvoiceLoyaltyPoints({
          tenantSlug,
          customerId: cust.id,
          customerName: cust.nameAr || cust.name,
          invoiceId: savedInvoice.id,
          invoiceNumber: nextNum,
          invoiceDate: invDate,
          invoiceTotal: baseTotalYER,
          redeemPoints: invType === "SALES" ? invRedeemPoints : 0,
          isReturn: invType === "SALES_RETURN",
          branchId: defaultBranchId,
          createdBy: "نظام المبيعات",
          currency: invCurrency,
        });
        setSelectedCustomerLoyaltyPoints(loyRes.newBalance);
        if (loyRes.earnedPoints > 0 || loyRes.redeemedPoints > 0) {
          const parts: string[] = [];
          if (loyRes.earnedPoints > 0) parts.push(`+${loyRes.earnedPoints} نقطة مكتسبة`);
          if (loyRes.redeemedPoints > 0) parts.push(`-${loyRes.redeemedPoints} نقطة مستبدلة`);
          loyaltySummaryMsg = ` | نقاط الولاء: ${parts.join("، ")} (الرصيد: ${loyRes.newBalance})`;
        }
      }

      setOfflineSyncNotice({
        type: "success",
        text: `تم إصدار ومزامنة الفاتورة (${nextNum}) في السحابة بنجاح${loyaltySummaryMsg}`,
      });

      // إرسال إشعار واتساب تلقائي إن توفر رقم العميل
      const customer = customers.find((c) => c.id === cust.id);
      if (customer && customer.phone && customer.phone.trim() !== "") {
        const previousBalance =
          customer.currentBalance !== undefined
            ? customer.currentBalance
            : (customer as any).balance || 0;
        const currentPaid = paidVal;
        const currentRemaining = Number(invGrandTotal) - currentPaid;
        const remainingBalance = previousBalance + currentRemaining;

        supabase.functions
          .invoke("send-whatsapp", {
            body: {
              phone: customer.phone,
              docType: "SALES_INVOICE",
              docNumber: savedInvoice?.invoiceNumber || "جديدة",
              amount: savedInvoice?.totalAmount || 0,
              partyName: customer.nameAr || customer.name,
              paymentMethod: savedInvoice?.paymentMethod === "CASH" ? "نقدي" : "آجل",
              date: savedInvoice?.date,
              previousBalance: previousBalance,
              paidAmount: currentPaid,
              remainingBalance: remainingBalance,
            },
          })
          .catch((err) => {
            console.error("WhatsApp Error:", err);
          });
      }

      finalizeUiAfterSave(
        isQuick
          ? `تم تنفيذ البيع السريع (${savedInvoice.invoiceNumber}) بنجاح${loyaltySummaryMsg}`
          : `تم حفظ وترحيل الفاتورة (${savedInvoice.invoiceNumber}) بنجاح${loyaltySummaryMsg}`,
        "success",
        savedInvoice
      );
      onSaveInvoice(savedInvoice);
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (SalesAndReturnsView):", err);
      const strictErrMsg = `فشل الحفظ: ${err?.message || "خطأ غير متوقع أثناء حفظ الفاتورة"}`;
      setInvoiceSaveError(strictErrMsg);
      setPosToastNotice({ type: "error", text: strictErrMsg });
      setOfflineSyncNotice({ type: "error", text: strictErrMsg });
    } finally {
      submittingRef.current = false;
      setIsSavingInvoice(false);
    }
    } finally {
      submittingRef.current = false;
      setIsSavingInvoice(false);
    }
  };

  const getPaymentMethodLabel = (method?: InvoicePaymentMethod, walletName?: string) => {
    switch (method) {
      case "CASH":
        return { label: "نقداً (الخزينة)", icon: DollarSign, color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" };
      case "WALLET_JAWWALI":
        return { label: "محفظة جوالي", icon: Wallet, color: "text-amber-400 bg-amber-500/10 border-amber-500/30" };
      case "WALLET_JEEB":
        return { label: "محفظة جيب", icon: Wallet, color: "text-blue-400 bg-blue-500/10 border-blue-500/30" };
      case "WALLET_FLOUSAK":
        return { label: "محفظة فلوسك", icon: Wallet, color: "text-teal-400 bg-teal-500/10 border-teal-500/30" };
      case "WALLET_ONECASH":
        return { label: "محفظة ون كاش", icon: Wallet, color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30" };
      case "WALLET_CASH":
        return { label: "محفظة كاش", icon: Wallet, color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30" };
      case "WALLET_MFLOOS":
        return { label: "إم فلوس", icon: Wallet, color: "text-emerald-300 bg-emerald-500/10 border-emerald-500/30" };
      case "WALLET_PAYPAL":
        return { label: "PayPal", icon: Wallet, color: "text-blue-500 bg-blue-500/10 border-blue-500/30" };
      case "WALLET_STRIPE":
        return { label: "Stripe", icon: Wallet, color: "text-indigo-500 bg-indigo-500/10 border-indigo-500/30" };
      case "WALLET_APPLE_PAY":
        return { label: "Apple Pay", icon: Wallet, color: "text-slate-200 bg-slate-800/70 border-slate-500/50" };
      case "WALLET_GOOGLE_PAY":
        return { label: "Google Pay", icon: Wallet, color: "text-blue-400 bg-blue-500/10 border-blue-500/30" };
      case "WALLET_OTHER":
        return { label: walletName || "محفظة إلكترونية", icon: Wallet, color: "text-purple-400 bg-purple-500/10 border-purple-500/30" };
      case "BANK_TRANSFER":
        return { label: "حوالة مصرفية / بنك", icon: Building, color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/30" };
      case "CHECK":
        return { label: "شيك بنكي", icon: CreditCard, color: "text-slate-300 bg-[#0A192F] border-[#1E3A8A]/60" };
      case "CREDIT":
      default:
        return { label: "آجل (ذمم مدينة)", icon: Clock, color: "text-rose-400 bg-rose-500/10 border-rose-500/30" };
    }
  };

  const todayShiftStats = useMemo(() => {
    const todayOps = salesAndReturns.filter((inv) => inv.date === invDate);
    const sales = todayOps.filter((i) => i.type === "SALES");
    const returns = todayOps.filter((i) => i.type === "SALES_RETURN");
    const grossSales = sales.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const totalRet = returns.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const cashCollected = sales.reduce(
      (s, i) => s + (i.paidAmount !== undefined ? i.paidAmount : i.status === "PAID" ? i.totalAmount : 0),
      0
    );
    const creditRemaining = sales.reduce((s, i) => s + (i.remainingAmount || 0), 0);
    return {
      count: todayOps.length,
      salesCount: sales.length,
      returnsCount: returns.length,
      grossSales,
      totalRet,
      netSales: grossSales - totalRet,
      cashCollected,
      creditRemaining,
    };
  }, [salesAndReturns, invDate]);

  const activePaymentSummary = getPaymentMethodLabel(invPaymentMethod, invWalletName);
  const ActivePaymentIcon = activePaymentSummary.icon;

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات المبيعات ونقطة البيع...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("SALES_RETURNS")) {
    return (
      <Unauthorized
        moduleKey="SALES_RETURNS"
        moduleName="المبيعات والمرتجعات ونقطة البيع"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 space-y-4 animate-in fade-in duration-300 p-1 sm:p-2" dir="rtl">
      {viewMode === "POS" ? (
        <div className="flex flex-col min-h-[calc(100vh-2rem)] max-w-6xl mx-auto w-full gap-3.5 pb-4">
          {/* 1. SAP FIORI TOP BAR */}
          <header className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-3 sm:p-4 shadow-xl space-y-3 relative z-30">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              {/* Right Side: Hamburger Menu & POS Mode Title */}
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowTopMenu((prev) => !prev)}
                    aria-label="قائمة أدوات الكاشير"
                    className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#C9A227]/60 text-[#C9A227] flex items-center justify-center gap-2 font-bold text-sm transition-colors cursor-pointer"
                  >
                    <Menu className="w-5 h-5" />
                    <span className="hidden sm:inline text-xs">القائمة</span>
                  </button>

                  {showTopMenu && (
                    <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#112240] border border-[#C9A227]/50 shadow-2xl py-1.5 z-50">
                      <button
                        type="button"
                        onClick={() => {
                          setShowTopMenu(false);
                          setShowPaymentToolsModal(true);
                        }}
                        className="w-full min-h-[42px] px-4 py-2 text-right text-xs font-bold text-slate-100 hover:bg-[#1E3A8A]/50 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Wallet className="w-4 h-4 text-[#C9A227]" />
                        <span>أدوات الدفع والمحافظ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowTopMenu(false);
                          setActiveTab("ALL");
                          setViewMode("REPORTS");
                        }}
                        className="w-full min-h-[42px] px-4 py-2 text-right text-xs font-bold text-slate-100 hover:bg-[#1E3A8A]/50 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <BarChart3 className="w-4 h-4 text-cyan-400" />
                        <span>تقارير المبيعات</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowTopMenu(false);
                          setActiveTab("EINVOICE");
                          setViewMode("REPORTS");
                        }}
                        className="w-full min-h-[42px] px-4 py-2 text-right text-xs font-bold text-slate-100 hover:bg-[#1E3A8A]/50 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <QrCode className="w-4 h-4 text-purple-400" />
                        <span>الفاتورة الإلكترونية (ZATCA)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowTopMenu(false);
                          setShowPrintSettingsModal(true);
                        }}
                        className="w-full min-h-[42px] px-4 py-2 text-right text-xs font-bold text-slate-100 hover:bg-[#1E3A8A]/50 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Printer className="w-4 h-4 text-emerald-400" />
                        <span>إعدادات الطباعة</span>
                      </button>

                      <div className="my-1 border-t border-[#1E3A8A]/50" />

                      <button
                        type="button"
                        onClick={() => {
                          setShowTopMenu(false);
                          setShowShiftCloseModal(true);
                        }}
                        className="w-full min-h-[42px] px-4 py-2 text-right text-xs font-bold text-rose-300 hover:bg-rose-500/15 flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Lock className="w-4 h-4 text-rose-400" />
                        <span>إغلاق الوردية</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Sale / Return Type Switch */}
                <div className="flex items-center p-1 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/60">
                  <button
                    type="button"
                    onClick={() => {
                      setInvType("SALES");
                      setInvPaymentMethod("CASH");
                      setIsManualPaidOverride(false);
                    }}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      invType === "SALES"
                        ? "bg-[#C9A227] text-[#0A192F] font-black"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    بيع
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInvType("SALES_RETURN");
                      setInvPaymentMethod("CREDIT");
                      setIsManualPaidOverride(true);
                      setInvPaidAmount(0);
                    }}
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      invType === "SALES_RETURN"
                        ? "bg-rose-500 text-white font-black"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    مرتجع
                  </button>
                </div>
              </div>

              {/* Center / Metadata: Invoice Number, Date, Currency */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="px-3 py-1.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 flex items-center gap-2 min-h-[40px]">
                  <span className="text-[11px] text-slate-400 font-bold">رقم الفاتورة:</span>
                  <span className="text-xs sm:text-sm font-mono tabular-nums font-black text-[#C9A227]">
                    {liveNextInvoiceNumber || nextInvoiceNumberPreview}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 min-h-[40px]">
                  <Calendar className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                  <input
                    type="date"
                    value={invDate}
                    onChange={(e) => setInvDate(e.target.value)}
                    aria-label="تاريخ الفاتورة"
                    className="bg-transparent text-xs font-mono tabular-nums text-slate-100 focus:outline-none cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    value={invCurrency}
                    onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                    aria-label="العملة"
                    className="min-h-[40px] bg-[#0A192F] border border-[#C9A227]/60 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#C9A227] focus:outline-none focus:border-[#C9A227] cursor-pointer"
                  >
                    {availableCurrencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.symbol})
                      </option>
                    ))}
                  </select>

                  {!isYerCurrency(invCurrency) && (
                    <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#0A192F] border border-amber-500/50 min-h-[40px]">
                      <span className="text-[10px] text-amber-300 font-bold whitespace-nowrap">الصرف:</span>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        value={invExchangeRate}
                        onChange={(e) => setInvExchangeRate(Number(e.target.value) || 1)}
                        aria-label="سعر الصرف مقابل الريال اليمني"
                        className="w-16 bg-transparent text-xs font-mono tabular-nums font-bold text-amber-300 text-center focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Left Side: Online badge & Back */}
              <div className="flex items-center gap-2">
                <OnlineStatusBadge tenantSlug={getActiveTenantSlug()} className="min-h-[40px]" />
                <BackButton className="min-h-[40px] px-3 whitespace-nowrap" />
              </div>
            </div>

            {/* Customer & Payment Trigger Strip */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-[#1E3A8A]/40">
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <div className="flex-1 min-w-0">
                  <Combobox
                    options={customerOptions}
                    value={invCustomerId}
                    onChange={(val) => {
                      setInvCustomerId(val);
                      setCreditControlError(null);
                    }}
                    placeholder="اختر العميل أو ابحث بالاسم / الهاتف..."
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickAddCustomer(true)}
                  title="إضافة عميل جديد"
                  className="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#C9A227]/50 text-[#C9A227] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowPaymentToolsModal(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/70 text-slate-100 text-xs font-bold flex items-center justify-between sm:justify-center gap-2 transition-colors cursor-pointer shrink-0"
              >
                <span className="flex items-center gap-1.5">
                  <ActivePaymentIcon className="w-4 h-4 text-[#C9A227]" />
                  <span>{activePaymentSummary.label}</span>
                </span>
                <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                  {invRemainingAmount === 0 ? "مسدد" : `متبقي: ${formatNumberOnly(invRemainingAmount)}`}
                </span>
              </button>
            </div>

            {invType === "SALES_RETURN" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-rose-500/30">
                <input
                  type="text"
                  value={invOriginalNumber}
                  onChange={(e) => setInvOriginalNumber(e.target.value)}
                  placeholder="رقم الفاتورة الأصلية (اختياري)..."
                  className="min-h-[40px] bg-[#0A192F] border border-rose-500/40 rounded-xl px-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-rose-400"
                />
                <input
                  type="text"
                  value={invReturnReason}
                  onChange={(e) => setInvReturnReason(e.target.value)}
                  placeholder="سبب المرتجع..."
                  className="min-h-[40px] bg-[#0A192F] border border-rose-500/40 rounded-xl px-3 text-xs text-slate-100 focus:outline-none focus:border-rose-400"
                />
              </div>
            )}
          </header>

          {/* 2. SMART SEARCH BAR WITH + ADD BUTTON */}
          <div className="relative z-20">
            <div className="flex items-center gap-2 bg-[#112240] border-2 border-[#C9A227]/70 focus-within:border-[#C9A227] rounded-2xl p-1.5 shadow-lg">
              <div className="flex items-center gap-2.5 flex-1 min-w-0 pr-2">
                <Barcode className="w-5 h-5 text-[#C9A227] shrink-0" />
                <input
                  type="text"
                  value={barcodeSearchTerm}
                  onFocus={() => setShowSearchSuggestions(true)}
                  onChange={(e) => {
                    setBarcodeSearchTerm(e.target.value);
                    setShowSearchSuggestions(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleScanOrAddBarcode();
                    } else if (e.key === "Escape") {
                      setShowSearchSuggestions(false);
                    }
                  }}
                  placeholder="البحث الذكي: اكتب اسم الصنف أو امسح الباركود لإضافته..."
                  className="flex-1 min-h-[42px] bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
                />
                {barcodeSearchTerm && (
                  <button
                    type="button"
                    onClick={() => {
                      setBarcodeSearchTerm("");
                      setShowSearchSuggestions(false);
                    }}
                    className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="مسح البحث"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {invType === "SALES" && (
                <button
                  type="button"
                  onClick={() => setShowClearanceItems((prev) => !prev)}
                  title="عرض أو إخفاء بضاعة التصفية"
                  className={`hidden sm:flex min-h-[42px] px-3 rounded-xl text-xs font-bold items-center gap-1.5 border transition-colors cursor-pointer ${
                    showClearanceItems
                      ? "bg-[#C9A227]/20 text-[#C9A227] border-[#C9A227]"
                      : "bg-[#0A192F] text-slate-300 border-[#1E3A8A]/60 hover:text-white"
                  }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>التصفية</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveRowForItemAdd(null);
                  setFastItemName("");
                  setFastItemBarcode(barcodeSearchTerm.trim());
                  setFastItemUnit("حبة");
                  setFastItemSellingPrice("");
                  setFastItemCostPrice("");
                  setFastItemStock("");
                  setFastItemError(null);
                  setShowFastAddItemModal(true);
                }}
                title="إضافة صنف جديد للمخزون (+)"
                aria-label="إضافة صنف جديد"
                className="min-w-[44px] min-h-[44px] px-3.5 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] font-black text-base flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <Plus className="w-5 h-5 stroke-[2.5]" />
                <span className="hidden sm:inline text-xs font-black">صنف جديد</span>
              </button>
            </div>

            {/* Smart Search Instant Dropdown */}
            {showSearchSuggestions && barcodeSearchTerm.trim() !== "" && (
              <div className="absolute left-0 right-0 mt-1.5 bg-[#112240] border border-[#C9A227]/60 rounded-2xl shadow-2xl overflow-hidden max-h-80 overflow-y-auto z-40 divide-y divide-[#1E3A8A]/40">
                {smartSearchMatches.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400 flex flex-col sm:flex-row items-center justify-center gap-2">
                    <span>لا توجد أصناف مطابقة لـ "{barcodeSearchTerm}"</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSearchSuggestions(false);
                        setActiveRowForItemAdd(null);
                        setFastItemName(barcodeSearchTerm.trim());
                        setFastItemBarcode("");
                        setFastItemUnit("حبة");
                        setFastItemSellingPrice("");
                        setFastItemCostPrice("");
                        setFastItemStock("");
                        setFastItemError(null);
                        setShowFastAddItemModal(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] font-bold text-xs cursor-pointer"
                    >
                      + إضافة كصنف جديد
                    </button>
                  </div>
                ) : (
                  smartSearchMatches.map((item) => {
                    const p = getItemPricingDetails(item, invCustomerId);
                    const priceInCurr = convertAmountToInvoiceCurrency(p.lastSellingPrice, item.currency);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => addInventoryItemToCart(item)}
                        className="w-full px-4 py-3 text-right hover:bg-[#1E3A8A]/40 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm text-white truncate">{item.nameAr}</div>
                          <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                            {item.code || item.sku} · المتوفر: {formatItemAvailableStock(item)}
                          </div>
                        </div>
                        <div className="text-left shrink-0">
                          <div className="font-mono tabular-nums font-black text-sm text-[#C9A227]">
                            {formatMoney(priceInCurr, invCurrency, availableCurrencies)}
                          </div>
                          <div className="text-[10px] text-slate-400">اضغط للإضافة</div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Notices & Alerts */}
          {(creditControlError || invoicePointsError || posToastNotice || pendingOfflineInvoices.length > 0 || !isOnline) && (
            <div className="space-y-2">
              {creditControlError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{creditControlError}</span>
                  </span>
                  <button type="button" onClick={() => setCreditControlError(null)} className="text-rose-300 hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {invoicePointsError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{invoicePointsError}</span>
                </div>
              )}

              {posToastNotice && (
                <div
                  className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
                    posToastNotice.type === "success"
                      ? "bg-[#112240] border-[#C9A227]/70 text-[#C9A227]"
                      : posToastNotice.type === "warning"
                      ? "bg-[#112240] border-amber-500/60 text-amber-200"
                      : "bg-rose-500/15 border-rose-500/50 text-rose-200"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{posToastNotice.text}</span>
                  </span>
                  <button type="button" onClick={() => setPosToastNotice(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {(pendingOfflineInvoices.length > 0 || !isOnline) && (
                <div className="p-2.5 rounded-xl bg-[#112240] border border-amber-500/40 text-amber-200 text-xs font-bold flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      {!isOnline
                        ? "وضع عدم الاتصال: تحفظ الفواتير محلياً وتتم مزامنتها تلقائياً عند عودة الشبكة."
                        : `توجد ${pendingOfflineInvoices.length} فاتورة أوفلاين بانتظار المزامنة.`}
                    </span>
                  </span>
                  {pendingOfflineInvoices.length > 0 && isOnline && (
                    <button
                      type="button"
                      disabled={isSyncingOffline}
                      onClick={handleSyncOfflineQueue}
                      className="px-3 py-1 rounded-lg bg-[#C9A227] text-[#0A192F] font-black text-[11px] cursor-pointer disabled:opacity-60"
                    >
                      {isSyncingOffline ? "جاري المزامنة..." : "مزامنة الآن"}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. CART ITEMS AREA (EMPTY STATE OR 2-ROW CARDS) */}
          <div className="flex-1 space-y-2.5">
            {invItems.length === 0 ? (
              <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-6 sm:p-10 text-center space-y-5 shadow-lg">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] flex items-center justify-center">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <h2 className="text-base sm:text-lg font-black text-white">
                    نقطة البيع جاهزة لبدء عملية جديدة
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400">
                    امسح الباركود أو ابحث عن الصنف في الشريط العلوي لإضافته، أو أضف صنفاً جديداً عبر زر (+).
                  </p>
                </div>

                {visibleInventoryItems.length > 0 && (
                  <div className="pt-3 border-t border-[#1E3A8A]/40 space-y-2.5">
                    <div className="text-xs font-bold text-slate-300">إضافة سريعة من الأصناف المتوفرة:</div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {visibleInventoryItems.slice(0, 6).map((quickItem) => {
                        const qPrice = convertAmountToInvoiceCurrency(
                          getItemPricingDetails(quickItem, invCustomerId).lastSellingPrice,
                          quickItem.currency
                        );
                        return (
                          <button
                            key={quickItem.id}
                            type="button"
                            onClick={() => addInventoryItemToCart(quickItem)}
                            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/70 hover:border-[#C9A227]/60 text-right transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-bold text-slate-100">{quickItem.nameAr}</div>
                            <div className="text-[11px] font-mono tabular-nums text-[#C9A227]">
                              {formatMoney(qPrice, invCurrency, availableCurrencies)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              invItems.map((item) => {
                const selInv = inventoryItems.find((inv) => inv.id === item.inventoryItemId);
                const pricing = selInv ? getItemPricingDetails(selInv, invCustomerId) : null;
                const baseUnit = selInv?.unitHierarchy?.baseUnit || selInv?.unit || "حبة";
                const factor = item.unitConversionFactor || 1;
                const levels =
                  selInv?.unitHierarchy?.levels && selInv.unitHierarchy.levels.length > 0
                    ? selInv.unitHierarchy.levels
                    : [{ level: 1, unitName: baseUnit, cumulativeFactor: 1 }];

                const unitCost = selInv
                  ? getItemUnitCostInInvoiceCurrency(selInv, factor, item.selectedUnit)
                  : 0;
                const currentPrice = Number(item.unitPrice) || 0;
                const profitDiff = currentPrice - unitCost;
                const profitPercent = unitCost > 0 ? (profitDiff / unitCost) * 100 : 0;
                const isLoss = selInv && unitCost > 0 && currentPrice < unitCost;

                const lastPurchaseInUnit = pricing
                  ? convertAmountToInvoiceCurrency(pricing.purchasePrice * factor, selInv?.currency)
                  : 0;
                const lastSaleInUnit = pricing
                  ? convertAmountToInvoiceCurrency(pricing.lastSellingPrice * factor, selInv?.currency)
                  : 0;

                const baseQtyNeeded =
                  item.baseUnitQuantity ??
                  convertToBaseUnit(Number(item.quantity) || 0, item.selectedUnit || baseUnit, baseUnit, factor);
                const exceedsStock = Boolean(selInv && invType === "SALES" && baseQtyNeeded > (selInv.quantityOnHand || 0));

                return (
                  <div
                    key={item.id}
                    className={`bg-[#112240] rounded-2xl p-3 sm:p-4 border transition-colors shadow-md space-y-2 ${
                      isLoss
                        ? "border-rose-500/70"
                        : "border-[#1E3A8A]/60 hover:border-[#C9A227]/50"
                    }`}
                  >
                    {/* ROW 1: Name | Qty + Unit | Price | Line Total + Delete */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-sm sm:text-base text-white truncate">
                          {item.description || "صنف"}
                        </div>
                        {selInv?.code && (
                          <div className="text-[11px] font-mono text-slate-400">
                            {selInv.code}
                            {factor > 1 && (
                              <span className="text-[#C9A227] mr-2">
                                (= {baseQtyNeeded} {baseUnit})
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Quantity + Unit Selector */}
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => updateInvoiceItem(item.id, "quantity", e.target.value)}
                            aria-label="الكمية"
                            className="w-18 sm:w-20 min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl px-2 text-xs sm:text-sm font-mono tabular-nums font-bold text-white text-center focus:outline-none focus:border-[#C9A227]"
                          />
                          {selInv ? (
                            <select
                              value={item.selectedUnit || baseUnit}
                              onChange={(e) => updateInvoiceItem(item.id, "selectedUnit", e.target.value)}
                              aria-label="وحدة البيع"
                              className="min-h-[40px] bg-[#0A192F] border border-[#C9A227]/60 rounded-xl px-2.5 text-xs font-bold text-[#C9A227] focus:outline-none focus:border-[#C9A227] cursor-pointer"
                            >
                              {levels.map((lvl) => (
                                <option key={`${lvl.level}-${lvl.unitName}`} value={lvl.unitName}>
                                  {lvl.unitName}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-400 px-2">{item.selectedUnit || "وحدة"}</span>
                          )}
                        </div>

                        {/* Unit Price */}
                        <div className="flex items-center gap-1">
                          <span className="text-[11px] text-slate-400 sm:hidden">السعر:</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.unitPrice}
                            onChange={(e) => updateInvoiceItem(item.id, "unitPrice", e.target.value)}
                            aria-label="سعر الوحدة"
                            className="w-24 sm:w-28 min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl px-2.5 text-xs sm:text-sm font-mono tabular-nums font-bold text-slate-100 text-left focus:outline-none focus:border-[#C9A227]"
                          />
                        </div>

                        {/* Line Total */}
                        <div className="min-w-[84px] text-left font-mono tabular-nums font-black text-sm sm:text-base text-[#C9A227]">
                          {formatNumberOnly(item.total)}
                        </div>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => removeInvoiceItem(item.id)}
                          aria-label="حذف الصنف"
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-[#0A192F] hover:bg-rose-500/20 border border-[#1E3A8A]/60 hover:border-rose-500/50 text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* ROW 2: Profit % · Available Stock · Cost · Last Purchase · Last Sale */}
                    {selInv && (
                      <div className="pt-2 border-t border-[#1E3A8A]/40 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            isLoss ? "text-rose-400" : "text-emerald-400"
                          }`}
                        >
                          الربح: {profitPercent >= 0 ? "+" : ""}
                          {profitPercent.toFixed(1)}%
                        </span>
                        <span className="text-slate-600">·</span>
                        <span
                          className={`font-medium tabular-nums ${
                            exceedsStock ? "text-amber-400 font-bold" : "text-slate-300"
                          }`}
                        >
                          المتوفر: {formatItemAvailableStock(selInv)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400 font-mono tabular-nums">
                          التكلفة: {formatNumberOnly(unitCost)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400 font-mono tabular-nums">
                          آخر شراء: {formatNumberOnly(lastPurchaseInUnit)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <button
                          type="button"
                          onClick={() => updateInvoiceItem(item.id, "unitPrice", lastSaleInUnit)}
                          title="انقر لتطبيق آخر سعر بيع"
                          className="text-slate-300 hover:text-[#C9A227] font-mono tabular-nums underline-offset-2 hover:underline cursor-pointer"
                        >
                          آخر بيع: {formatNumberOnly(lastSaleInUnit)}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* 4. STICKY FOOTER (#0A192F + #C9A227 BORDER) */}
          <footer className="sticky bottom-0 z-30 bg-[#0A192F]/95 backdrop-blur-md border-t-2 border-[#C9A227] rounded-2xl p-3 sm:p-4 shadow-2xl space-y-3">
            {/* Totals Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4 items-center text-xs">
              <div className="bg-[#112240] rounded-xl px-3 py-2 border border-[#1E3A8A]/50 flex items-center justify-between">
                <span className="text-slate-400 font-bold">المجموع</span>
                <span className="font-mono tabular-nums font-bold text-slate-100">
                  {formatNumberOnly(invSubtotal)}
                </span>
              </div>

              <div className="bg-[#112240] rounded-xl px-3 py-1.5 border border-[#1E3A8A]/50 flex items-center justify-between gap-2">
                <span className="text-slate-400 font-bold shrink-0">الخصم</span>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={invDiscount}
                  onChange={(e) => setInvDiscount(Number(e.target.value) || 0)}
                  aria-label="الخصم"
                  className="w-20 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-2 py-1 text-xs font-mono tabular-nums font-bold text-rose-300 text-left focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="bg-[#112240] rounded-xl px-3 py-1.5 border border-[#1E3A8A]/50 flex items-center justify-between gap-2">
                <span className="text-slate-400 font-bold shrink-0">الضريبة</span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={invTaxRate}
                    onChange={(e) => setInvTaxRate(Number(e.target.value) || 0)}
                    aria-label="نسبة الضريبة"
                    className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-1.5 py-1 text-[11px] font-mono text-slate-200 focus:outline-none cursor-pointer"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={15}>15%</option>
                  </select>
                  <span className="font-mono tabular-nums font-bold text-emerald-400">
                    {formatNumberOnly(invTaxAmount)}
                  </span>
                </div>
              </div>

              <div className="bg-[#112240] rounded-xl px-3 py-2 border border-[#C9A227]/60 flex items-center justify-between gap-2">
                <span className="text-[#C9A227] font-black">الصافي</span>
                <div className="text-left">
                  <div className="font-mono tabular-nums font-black text-sm sm:text-base text-[#C9A227]">
                    {formatMoney(invGrandTotal, invCurrency, availableCurrencies)}
                  </div>
                  {!isYerCurrency(invCurrency) && (
                    <div className="text-[10px] font-mono tabular-nums text-slate-300">
                      ≈ {baseGrandTotalYER.toLocaleString()} ر.ي
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                disabled={isSavingInvoice || isInvoiceSaved}
                onClick={async () => {
                  if (submittingRef.current || isSavingInvoice || isInvoiceSaved) return;
                  const check = await validateBeforeSave({ quickWalkIn: false });
                  if (check.ok) {
                    await executeSave({ quickWalkIn: false, fromProfitOverride: false });
                  }
                }}
                className="min-h-[44px] px-6 py-3 rounded-lg bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] text-xs sm:text-sm font-bold shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isSavingInvoice
                    ? "⏳ جاري الحفظ..."
                    : isInvoiceSaved
                    ? "✅ تم الحفظ والترحيل"
                    : invType === "SALES_RETURN"
                    ? "💾 حفظ وترحيل المرتجع"
                    : "💾 حفظ وترحيل الفاتورة"}
                </span>
              </button>

              <button
                type="button"
                disabled={isSavingInvoice}
                onClick={async () => {
                  if (isInvoiceSaved && lastSavedInvoice) {
                    onPrintDocument("INVOICE", lastSavedInvoice);
                    return;
                  }
                  if (submittingRef.current || isSavingInvoice) return;
                  const check = await validateBeforeSave({ quickWalkIn: false });
                  if (check.ok) {
                    await executeSave({
                      quickWalkIn: false,
                      fromProfitOverride: false,
                      printAfterSave: true,
                    });
                  }
                }}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/70 text-slate-200 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Printer className="w-4 h-4 text-[#C9A227]" />
                <span>{isInvoiceSaved ? "🖨️ طباعة" : "🖨️ حفظ وطباعة"}</span>
              </button>

              <button
                type="button"
                disabled={isSavingInvoice}
                onClick={() => handleCancelInvoiceForm(false)}
                className="min-h-[44px] px-4 py-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-4 h-4" />
                <span>🗑️ إلغاء / فاتورة جديدة</span>
              </button>
            </div>
            {showResetSavedConfirm && (
              <div className="mt-2 p-3 rounded-xl bg-[#112240] border border-[#C9A227]/60 text-xs font-bold text-slate-100 flex flex-wrap items-center justify-between gap-2">
                <span>الفاتورة محفوظة. هل تريد بدء فاتورة جديدة؟</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowResetSavedConfirm(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmStartNewInvoice(false)}
                    className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] font-black cursor-pointer"
                  >
                    نعم، فاتورة جديدة
                  </button>
                </div>
              </div>
            )}
          </footer>
        </div>
      ) : (
        <>
      {/* Top Header & Action (Reports & Archive View) */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-[#112240] p-5 rounded-xl border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227]">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h1 className="page-title text-xl lg:text-2xl font-extrabold text-white flex flex-wrap items-center gap-2">
                تقارير وفواتير المبيعات والمرتجعات
                <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/60 font-mono">
                  Sales & Returns Hub
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                إصدار ومتابعة فواتير المبيعات، إشعارات المرتجع الدائنة، مصروفات الشحن والتسليم، وتنوع وسائل الدفع المحلية
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setViewMode("POS")}
            className="min-h-[40px] px-4 py-2 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs sm:text-sm font-black shadow-lg transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>العودة إلى نقطة البيع (POS)</span>
          </button>
          <OnlineStatusBadge tenantSlug={getActiveTenantSlug()} className="min-h-[40px] justify-center" />
          <BackButton className="min-h-[40px] px-3 whitespace-nowrap" />
          {/* Electronic Invoicing & Barcode Quick Button */}
          <button
            onClick={() => setActiveTab("EINVOICE")}
            className={`min-h-[40px] px-3.5 whitespace-nowrap flex items-center justify-center gap-2 py-2 rounded-xl font-bold text-xs sm:text-sm transition-all border shadow-md cursor-pointer ${
              activeTab === "EINVOICE"
                ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                : "bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 border-[#1E3A8A]/60"
            }`}
          >
            <QrCode className="w-4 h-4 text-[#C9A227]" />
            <span>منظومة الفاتورة الإلكترونية والباركود</span>
          </button>

          {/* Main Prominent Action Button */}
          <button
            onClick={() => handleOpenAddModal("SALES")}
            className="flex-1 sm:flex-none min-h-[40px] px-4 py-2 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-[#C9A227] border border-[#C9A227]/60 text-xs sm:text-sm font-black shadow-lg transition-all transform active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء فاتورة مبيعات أو مرتجع</span>
          </button>

          <button
            onClick={() => handleOpenAddModal("SALES_RETURN")}
            className="min-h-[40px] px-3.5 py-2 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/40 text-xs sm:text-sm font-bold transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>تسجيل مرتجع مبيعات</span>
          </button>
        </div>
      </div>

      {/* إشعار حالة المزامنة والعمل دون اتصال */}
      {(offlineSyncNotice || pendingOfflineInvoices.length > 0 || !isOnline) && (
        <div
          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-bold ${
            offlineSyncNotice?.type === "success"
              ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-300"
              : !isOnline || offlineSyncNotice?.type === "warning"
              ? "bg-amber-500/10 border-amber-500/40 text-amber-200"
              : "bg-[#112240] border-[#1E3A8A] text-slate-200"
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {offlineSyncNotice?.text ||
                (!isOnline
                  ? "أنت تعمل الآن دون اتصال بالإنترنت — يتم استخدام المنتجات والعملاء المخزنة محلياً وحفظ الفواتير للمزامنة التلقائية."
                  : `توجد ${pendingOfflineInvoices.length} فاتورة أوفلاين بانتظار المزامنة مع السحابة.`)}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {pendingOfflineInvoices.length > 0 && isOnline && (
              <button
                type="button"
                disabled={isSyncingOffline}
                onClick={handleSyncOfflineQueue}
                className="px-3.5 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black text-[11px] cursor-pointer disabled:opacity-60"
              >
                {isSyncingOffline ? "جاري المزامنة..." : "مزامنة الفواتير الآن"}
              </button>
            )}
            {offlineSyncNotice && (
              <button
                type="button"
                onClick={() => setOfflineSyncNotice(null)}
                className="px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-300 hover:text-white text-[11px] cursor-pointer"
              >
                إخفاء
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 text-xs sm:text-sm font-bold mb-1">
            <span>إجمالي المبيعات</span>
            <ShoppingBag className="w-4 h-4 text-[#C9A227]" />
          </div>
          <div className="text-base lg:text-lg font-black text-slate-100 font-mono tabular-nums">
            {formatMoney(totalGrossSales, displayCurrency, currencies)}
          </div>
          <div className="text-xs text-slate-400 font-medium mt-1">
            {salesAndReturns.filter((i) => i.type === "SALES").length} فاتورة مصدرة
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 text-xs sm:text-sm font-bold mb-1">
            <span>مرتجع المبيعات</span>
            <RotateCcw className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-rose-400 font-mono tabular-nums">
            {formatMoney(totalSalesReturns, displayCurrency, currencies)}
          </div>
          <div className="text-xs text-slate-400 font-medium mt-1">
            {salesAndReturns.filter((i) => i.type === "SALES_RETURN").length} إشعار دائن
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 text-xs sm:text-sm font-bold mb-1">
            <span>صافي المبيعات</span>
            <BadgeCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-emerald-400 font-mono tabular-nums">
            {formatMoney(totalNetSales, displayCurrency, currencies)}
          </div>
          <div className="text-xs text-slate-400 font-medium mt-1">المبيعات بعد خصم المرتجعات</div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 text-xs sm:text-sm font-bold mb-1">
            <span>المحصل (نقد/محافظ)</span>
            <DollarSign className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-cyan-400 font-mono tabular-nums">
            {formatMoney(totalCollected, displayCurrency, currencies)}
          </div>
          <div className="text-xs text-slate-400 font-medium mt-1">مدفوعات مستلمة فعلياً</div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 text-xs sm:text-sm font-bold mb-1">
            <span>الذمم المتبقية</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-amber-400 font-mono tabular-nums">
            {formatMoney(totalReceivables, displayCurrency, currencies)}
          </div>
          <div className="text-xs text-slate-400 font-medium mt-1">مستحقات قيد التحصيل</div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-1">
            <span>مصروفات المبيعات</span>
            <Truck className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-blue-400 font-mono tabular-nums">
            {formatMoney(totalSalesExpenses, displayCurrency, currencies)}
          </div>
          <div className="text-xs text-slate-400 font-medium mt-1">شحن، توصيل، خدمات</div>
        </div>
      </div>

      {/* When activeTab is EINVOICE, render the full Electronic Invoicing Module */}
      {activeTab === "EINVOICE" ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center justify-between gap-2 p-3 bg-[#112240] rounded-xl border border-[#1E3A8A]/50">
            <button
              onClick={() => setActiveTab("ALL")}
              className="min-h-[40px] px-3 whitespace-nowrap flex items-center gap-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 border border-[#1E3A8A]/60 text-xs font-bold transition-all cursor-pointer"
            >
              <span>← العودة إلى جدول العمليات والمبيعات العامة</span>
            </button>
            <span className="text-xs text-purple-400 font-bold">
              الوضع النشط: الفاتورة الإلكترونية والباركود (ZATCA Phase 1 & 2 / Fatoora)
            </span>
          </div>

          <ErrorBoundary>
            <ElectronicInvoicingModule
              invoices={Array.isArray(mergedInvoices) ? mergedInvoices : []}
              customers={Array.isArray(customers) ? customers : []}
              inventoryItems={Array.isArray(inventoryItems) ? inventoryItems : []}
              currencies={Array.isArray(currencies) ? currencies : []}
              displayCurrency={displayCurrency}
              onOpenCreateInvoice={(type) => handleOpenAddModal(type)}
              onPrintDocument={onPrintDocument}
              onShareDocument={onShareDocument}
              onSaveInvoice={onSaveInvoice}
              onBack={() => setActiveTab("ALL")}
            />
          </ErrorBoundary>
        </div>
      ) : (
        <>
          {/* Tabs & Search & Filter Bar */}
          <div className="bg-[#112240] p-4 rounded-2xl border border-[#1E3A8A]/50 space-y-4">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
              {/* Sub Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-2 w-full overflow-x-auto p-1.5 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
                <button
                  onClick={() => setActiveTab("ALL")}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === "ALL"
                      ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
                  }`}
                >
                  جميع العمليات ({salesAndReturns.length})
                </button>
                <button
                  onClick={() => setActiveTab("SALES")}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === "SALES"
                      ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
                  }`}
                >
                  فواتير المبيعات ({salesAndReturns.filter((i) => i.type === "SALES").length})
                </button>
                <button
                  onClick={() => setActiveTab("RETURNS")}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === "RETURNS"
                      ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
                  }`}
                >
                  مرتجع المبيعات والإشعارات الدائنة ({salesAndReturns.filter((i) => i.type === "SALES_RETURN").length})
                </button>
                <button
                  onClick={() => setActiveTab("EXPENSES")}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeTab === "EXPENSES"
                      ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
                  }`}
                >
                  مصروفات المبيعات والشحن ({salesAndReturns.filter((i) => (i.salesExpenseAmount || 0) > 0).length})
                </button>
                <button
                  onClick={() => setActiveTab("EINVOICE")}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                    (activeTab as string) === "EINVOICE"
                      ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                      : "text-[#C9A227] hover:text-white hover:bg-[#1E3A8A]/40"
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>الفاتورة الإلكترونية والباركود (ZATCA)</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
                <ColumnCustomizer
                  tableKey="sales_and_returns_list"
                  columns={SALES_COLUMNS}
                  visibleColumns={salesVis}
                  onChange={updateSalesVis}
                />
                <span className="text-xs text-slate-400 whitespace-nowrap">عدد النتائج: {filteredInvoices.length}</span>
              </div>
            </div>

            {/* Filter Controls Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#1E3A8A]/50">
              {/* Search Box */}
              <div className="relative">
                <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث برقم الفاتورة، اسم العميل، البيان..."
                  className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227] transition-colors"
                />
              </div>

              {/* Customer Filter */}
              <select
                value={selectedCustomerFilter}
                onChange={(e) => setSelectedCustomerFilter(e.target.value)}
                className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
              >
                <option value="ALL">جميع العملاء</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameAr}
                  </option>
                ))}
              </select>

              {/* Payment Method Filter */}
              <select
                value={selectedPaymentFilter}
                onChange={(e) => setSelectedPaymentFilter(e.target.value)}
                className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
              >
                <option value="ALL">جميع وسائل الدفع</option>
                <option value="CASH">نقداً (الخزينة)</option>
                <option value="WALLET_JAWWALI">محفظة جوالي</option>
                <option value="WALLET_JEEB">محفظة جيب</option>
                <option value="WALLET_FLOUSAK">محفظة فلوسك</option>
                <option value="WALLET_ONECASH">محفظة ون كاش</option>
                <option value="BANK_TRANSFER">حوالة مصرفية / بنك</option>
                <option value="CHECK">شيك بنكي</option>
                <option value="CREDIT">آجل / ذمم مدينة</option>
              </select>

              {/* Status Filter */}
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
              >
                <option value="ALL">جميع الحالات</option>
                <option value="PAID">مسددة بالكامل (Paid)</option>
                <option value="PARTIALLY_PAID">مسددة جزئياً (Partial)</option>
                <option value="PENDING">معلقة / مستحقة (Pending)</option>
                <option value="RETURNED">مرتجع مبيعات (Returned)</option>
              </select>
            </div>
          </div>

      {/* Mobile Card List (Mobile Screens) */}
      <div className="flex flex-col lg:hidden space-y-3.5 w-full min-w-full">
        {filteredInvoices.length === 0 ? (
          <div className="p-8 text-center text-slate-200 bg-[#112240] rounded-xl border border-[#1E3A8A]/50 w-full shadow-lg">
            <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-60 text-slate-400" />
            <p className="font-bold text-sm text-slate-200">لا توجد فواتير أو مرتجعات مطابقة لمعايير البحث الحالية</p>
          </div>
        ) : (
          filteredInvoices.map((inv) => {
            const isReturn = inv.type === "SALES_RETURN";
            const pMethod = getPaymentMethodLabel(inv.paymentMethod, inv.walletName);
            const PMIcon = pMethod.icon;

            return (
              <div
                key={`mob-inv-${inv.id}`}
                className="w-full min-w-full p-4 sm:p-5 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-lg shadow-black/20 space-y-3 transition-all hover:border-[#C9A227]/40 box-border flex flex-col"
              >
                {/* Card Header: Doc Number & Type Badge */}
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="font-bold text-base text-slate-100 truncate font-mono tabular-nums">
                      {inv.invoiceNumber}
                    </span>
                    {inv.originalInvoiceNumber && (
                      <span className="text-xs text-slate-400 font-sans shrink-0">
                        (أصل: {inv.originalInvoiceNumber})
                      </span>
                    )}
                  </div>

                  {isReturn ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/40 flex-shrink-0">
                      <RotateCcw className="w-3.5 h-3.5" />
                      مرتجع
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 flex-shrink-0">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      فاتورة بيع
                    </span>
                  )}
                </div>

                {/* Card Body: Customer, Date, Payment */}
                <div className="space-y-2 text-sm w-full">
                  <div className="flex items-start justify-between gap-2 w-full">
                    <span className="text-slate-400 font-bold text-sm shrink-0">العميل:</span>
                    <span className="font-bold text-base text-slate-100 whitespace-normal break-words min-w-0 flex-1 text-right">
                      {inv.customerName || inv.partyName || "عميل نقدي"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-bold text-sm">التاريخ:</span>
                    <span className="font-mono font-bold text-slate-200 text-sm tabular-nums" title={formatDualDate(inv.date)}>
                      {formatDate(inv.date)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-bold text-sm">طريقة السداد:</span>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ${pMethod.color}`}
                    >
                      <PMIcon className="w-3.5 h-3.5" />
                      <span>{pMethod.label}</span>
                    </span>
                  </div>

                  {/* Amount and Status Row */}
                  <div className="pt-2.5 border-t border-[#1E3A8A]/40 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs text-slate-400 font-bold block">إجمالي المبلغ:</span>
                      <span
                        className={`text-lg font-mono font-black tabular-nums ${
                          isReturn ? "text-rose-400" : "text-slate-100"
                        }`}
                      >
                        {isReturn ? "-" : "+"}
                        {formatMoney(inv.totalAmount, inv.currency, currencies)}
                      </span>
                    </div>

                    <div className="text-left">
                      {inv.status === "PAID" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 whitespace-nowrap">
                          معتمدة / مسددة
                        </span>
                      )}
                      {inv.status === "PARTIALLY_PAID" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/40 whitespace-nowrap">
                          سداد جزئي
                        </span>
                      )}
                      {inv.status === "PENDING" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/40 whitespace-nowrap">
                          آجل مستحقة
                        </span>
                      )}
                      {inv.status === "RETURNED" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-500/15 text-purple-300 border border-purple-500/40 whitespace-nowrap">
                          مرتجع مرحل
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Touch-Friendly Action Buttons */}
                <div className="pt-2.5 border-t border-[#1E3A8A]/40 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                  <button
                    onClick={() => setSelectedInvoiceDetails(inv)}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 hover:text-white font-semibold text-sm active:scale-95 transition-all border border-[#1E3A8A]/60 min-h-[40px] whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-[#C9A227]" />
                    <span>معاينة التفاصيل بالكامل</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onPrintDocument("INVOICE", inv)}
                      className="flex-1 sm:flex-none min-w-[40px] min-h-[40px] px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 hover:text-white flex items-center justify-center border border-[#1E3A8A]/60 active:scale-95 transition-all cursor-pointer"
                      title="طباعة الفاتورة"
                      aria-label="طباعة الفاتورة"
                    >
                      <Printer className="w-4 h-4" />
                    </button>

                    {onShareDocument && (
                      <button
                        onClick={() =>
                          onShareDocument({
                            type: "INVOICE",
                            data: inv,
                            recipientName: inv.customerName,
                            recipientPhone: inv.customerPhone,
                          })
                        }
                        className="flex-1 sm:flex-none min-w-[40px] min-h-[40px] px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/40 flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                        title="مشاركة"
                        aria-label="مشاركة"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Main Table List */}
      <div className="hidden lg:block bg-[#112240] rounded-xl border border-[#1E3A8A]/50 overflow-hidden shadow-lg shadow-black/20">
        <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-right text-sm">
            <thead>
              <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold text-sm">
                {isSalesVis("invoiceNumber") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">رقم الفاتورة / المستند</th>}
                {isSalesVis("type") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">النوع</th>}
                {isSalesVis("customerName") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">العميل</th>}
                {isSalesVis("date") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">التاريخ</th>}
                {isSalesVis("totalAmount") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap text-left">إجمالي الفاتورة</th>}
                {isSalesVis("salesExpenseAmount") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap text-left">مصروفات المبيعات</th>}
                {isSalesVis("paidAmount") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap text-left">المدفوع</th>}
                {isSalesVis("remainingAmount") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap text-left">المتبقي (الذمة)</th>}
                {isSalesVis("paymentMethod") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">وسيلة الدفع</th>}
                {isSalesVis("status") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">الحالة</th>}
                {isSalesVis("actions") && <th className="p-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap text-center">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={SALES_COLUMNS.filter((c) => isSalesVis(c.id)).length} className="p-8 text-center bg-[#112240]">
                    <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-60 text-slate-500" />
                    <p className="font-bold text-sm text-slate-300">لا توجد فواتير أو مرتجعات مطابقة لمعايير البحث الحالية</p>
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const isReturn = inv.type === "SALES_RETURN";
                  const pMethod = getPaymentMethodLabel(inv.paymentMethod, inv.walletName);
                  const PMIcon = pMethod.icon;

                  return (
                    <tr key={inv.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      {isSalesVis("invoiceNumber") && (
                        <td className="p-3.5 font-semibold text-sm text-slate-200 font-mono tabular-nums whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span>{inv.invoiceNumber}</span>
                            {inv.originalInvoiceNumber && (
                              <span className="text-xs text-slate-400 font-sans">
                                (أصل: {inv.originalInvoiceNumber})
                              </span>
                            )}
                          </div>
                        </td>
                      )}

                      {isSalesVis("type") && (
                        <td className="p-3.5 whitespace-nowrap">
                          {isReturn ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/40">
                              <RotateCcw className="w-3.5 h-3.5" />
                              مرتجع مبيعات
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40">
                              <ShoppingBag className="w-3.5 h-3.5" />
                              فاتورة مبيعات
                            </span>
                          )}
                        </td>
                      )}

                      {isSalesVis("customerName") && (
                        <td className="p-3.5 font-bold text-sm text-slate-200 whitespace-normal break-words min-w-[160px] max-w-xs text-right">
                          {inv.customerName || inv.partyName || "عميل نقدي"}
                        </td>
                      )}

                      {isSalesVis("date") && (
                        <td className="p-3.5 text-slate-200 font-mono font-medium text-sm tabular-nums whitespace-nowrap" title={formatDualDate(inv.date)}>
                          {formatDate(inv.date)}
                        </td>
                      )}

                      {isSalesVis("totalAmount") && (
                        <td className="p-3.5 text-left font-mono font-bold text-sm lg:text-base tabular-nums whitespace-nowrap">
                          <span className={isReturn ? "text-rose-400" : "text-slate-100"}>
                            {isReturn ? "-" : "+"}
                            {formatMoney(inv.totalAmount, inv.currency, currencies)}
                          </span>
                        </td>
                      )}

                      {isSalesVis("salesExpenseAmount") && (
                        <td className="p-3.5 text-left font-mono tabular-nums whitespace-nowrap">
                          {(inv.salesExpenseAmount || 0) > 0 ? (
                            <span className="text-blue-400 font-bold text-sm">
                              {formatMoney(inv.salesExpenseAmount || 0, inv.currency, currencies)}
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                      )}

                      {isSalesVis("paidAmount") && (
                        <td className="p-3.5 text-left font-mono text-emerald-400 font-bold text-sm tabular-nums whitespace-nowrap">
                          {formatMoney(inv.paidAmount || (inv.status === "PAID" ? inv.totalAmount : 0), inv.currency, currencies)}
                        </td>
                      )}

                      {isSalesVis("remainingAmount") && (
                        <td className="p-3.5 text-left font-mono tabular-nums whitespace-nowrap">
                          {(inv.remainingAmount || 0) > 0 ? (
                            <span className="text-amber-400 font-bold text-sm">
                              {formatMoney(inv.remainingAmount || 0, inv.currency, currencies)}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium text-sm">0.00</span>
                          )}
                        </td>
                      )}

                      {isSalesVis("paymentMethod") && (
                        <td className="p-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${pMethod.color}`}
                          >
                            <PMIcon className="w-3.5 h-3.5" />
                            <span>{pMethod.label}</span>
                          </span>
                        </td>
                      )}

                      {isSalesVis("status") && (
                        <td className="p-3.5 whitespace-nowrap">
                          {inv.status === "PAID" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/40">
                              مسددة بالكامل
                            </span>
                          )}
                          {inv.status === "PARTIALLY_PAID" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/40">
                              سداد جزئي
                            </span>
                          )}
                          {inv.status === "PENDING" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/40">
                              آجل (مستحقة)
                            </span>
                          )}
                          {inv.status === "RETURNED" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-500/15 text-purple-300 border border-purple-500/40">
                              مرتجع مرحل
                            </span>
                          )}
                        </td>
                      )}

                      {isSalesVis("actions") && (
                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {onShareDocument && (
                              <button
                                onClick={() =>
                                  onShareDocument({
                                    type: "INVOICE",
                                    data: inv,
                                    recipientName: inv.customerName,
                                    recipientPhone: inv.customerPhone,
                                  })
                                }
                                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                                title="مشاركة عبر واتساب / SMS"
                              >
                                <Share2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => onPrintDocument("INVOICE", inv)}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:text-white hover:bg-[#1E3A8A]/50 transition-colors cursor-pointer"
                              title="معاينة وطباعة الفاتورة"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setSelectedInvoiceDetails(inv)}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] hover:bg-[#1E3A8A]/50 transition-colors cursor-pointer"
                              title="تفاصيل البنود والمصروفات"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
      </>
      )}

      {/* CREATE INVOICE OR RETURN MODAL */}
      <WindowModal
        isOpen={showAddInvoiceModal}
        onClose={() => setShowAddInvoiceModal(false)}
        title={invType === "SALES" ? "إنشاء فاتورة مبيعات جديدة (Sales Invoice)" : "تسجيل مرتجع مبيعات (Sales Return)"}
        icon={<ShoppingBag className="w-4 h-4" />}
        maxWidthClass="max-w-4xl"
        bodyClassName="p-0 flex flex-col text-right"
      >
            <FormNavigationBar
              title={invType === "SALES" ? "إنشاء فاتورة مبيعات جديدة (Sales Invoice)" : "تسجيل مرتجع مبيعات (Sales Return)"}
              onBack={() => setShowAddInvoiceModal(false)}
              isSaving={isSavingInvoice}
              isSaved={isInvoiceSaved}
              hideSaveAndNew={true}
              hideCloseButton={true}
              saveLabel="💾 حفظ وترحيل الفاتورة"
              savedLabel="✅ تم الحفظ والترحيل"
              onSave={async () => {
                if (submittingRef.current || isSavingInvoice || isInvoiceSaved) return;
                const check = await validateBeforeSave({ quickWalkIn: false });
                if (check.ok) {
                  await executeSave({ quickWalkIn: false, fromProfitOverride: false });
                }
              }}
              onSaveAndPrint={async () => {
                if (isInvoiceSaved && lastSavedInvoice) {
                  onPrintDocument("INVOICE", lastSavedInvoice);
                  return;
                }
                if (submittingRef.current || isSavingInvoice) return;
                const check = await validateBeforeSave({ quickWalkIn: false });
                if (check.ok) {
                  await executeSave({
                    quickWalkIn: false,
                    fromProfitOverride: false,
                    printAfterSave: true,
                  });
                }
              }}
              onCancel={() => handleCancelInvoiceForm(true)}
              hasUnsavedChanges={!isInvoiceSaved && Boolean(invItems.length > 0 || invNotes.trim() !== "")}
              customActions={
                <div className="flex flex-wrap gap-1.5 p-1 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
                  <button
                    type="button"
                    onClick={() => setInvType("SALES")}
                    className={`min-h-[40px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                      invType === "SALES"
                        ? "bg-[#C9A227] text-[#0A192F] shadow-md"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    فاتورة مبيعات
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvType("SALES_RETURN")}
                    className={`min-h-[40px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                      invType === "SALES_RETURN"
                        ? "bg-[#C9A227] text-[#0A192F] shadow-md"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    مرتجع مبيعات
                  </button>
                </div>
              }
            />

            <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
              <form id="sales-invoice-form" onSubmit={handleSaveForm} className="space-y-5">
              {invoiceSaveError && (
                <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold">
                  {invoiceSaveError}
                </div>
              )}
              {posToastNotice && (
                <div
                  className={`p-3 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
                    posToastNotice.type === "success"
                      ? "bg-[#112240] border-[#C9A227]/70 text-[#C9A227]"
                      : posToastNotice.type === "warning"
                      ? "bg-[#112240] border-amber-500/60 text-amber-200"
                      : "bg-rose-500/15 border-rose-500/50 text-rose-200"
                  }`}
                >
                  <span>{posToastNotice.text}</span>
                  <button
                    type="button"
                    onClick={() => setPosToastNotice(null)}
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
              {/* Customer & Main Meta */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs text-slate-400 font-medium">
                      العميل / المستفيد *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddCustomer(true)}
                      className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 font-bold bg-blue-500/10 hover:bg-blue-500/20 px-2.5 py-1 rounded-md border border-blue-500/30 whitespace-nowrap transition-all"
                      title="إضافة عميل جديد لم يكن مسجلاً"
                    >
                      <Plus className="w-3 h-3" />
                      <span>إضافة عميل</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1">
                      <Combobox
                        options={customerOptions}
                        value={invCustomerId}
                        onChange={(val) => {
                          setInvCustomerId(val);
                          setCreditControlError(null);
                        }}
                        placeholder="ابحث عن عميل..."
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddCustomer(true)}
                      className="min-w-[32px] min-h-[32px] p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm shrink-0 inline-flex items-center justify-center"
                      title="إضافة عميل جديد (+)"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  {(() => {
                    const selCust = customers.find((c) => c.id === invCustomerId) as any;
                    if (!selCust || invType !== "SALES") return null;
                    const isHold = Boolean(selCust.creditHold ?? selCust.credit_hold);
                    const limit = Number(selCust.creditLimit ?? selCust.credit_limit ?? 0);
                    const bal = Number(selCust.currentBalance ?? selCust.balance ?? 0);
                    return (
                      <div className={`mt-1.5 px-2.5 py-1 rounded-lg text-[11px] flex flex-wrap items-center justify-between gap-2 border ${isHold ? "bg-rose-950/60 border-rose-500/40 text-rose-300 font-bold" : "bg-[#0A192F] border-[#1E3A8A]/40 text-slate-300"}`}>
                        <span className="font-mono tabular-nums">الرصيد: {bal.toLocaleString()}</span>
                        {isHold ? (
                          <span>موقوف ائتمانياً</span>
                        ) : limit > 0 ? (
                          <span className="font-mono tabular-nums text-[#C9A227]">سقف الائتمان: {limit.toLocaleString()}</span>
                        ) : (
                          <span className="text-slate-400">سقف مفتوح</span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    تاريخ الفاتورة *
                  </label>
                  <input
                    type="date"
                    value={invDate}
                    onChange={(e) => setInvDate(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-blue-500 transition-colors"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    تاريخ الاستحقاق
                  </label>
                  <input
                    type="date"
                    value={invDueDate}
                    onChange={(e) => setInvDueDate(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

              {/* Extra Return Details if Return */}
              {invType === "SALES_RETURN" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-rose-950/20 border border-rose-900/40">
                  <div>
                    <label className="block text-xs text-rose-300 mb-1 font-medium">
                      رقم فاتورة المبيعات الأصلية (المرتجعة)
                    </label>
                    <input
                      type="text"
                      value={invOriginalNumber}
                      onChange={(e) => setInvOriginalNumber(e.target.value)}
                      placeholder="مثال: INV-SALES-2026-0001"
                      className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-rose-500 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-rose-300 mb-1 font-medium">
                      سبب الإرجاع وملاحظات الفحص
                    </label>
                    <input
                      type="text"
                      value={invReturnReason}
                      onChange={(e) => setInvReturnReason(e.target.value)}
                      placeholder="مثال: عيوب مصنعية، أو طلب العميل إلغاء البند..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-rose-500 transition-colors"
                    />
                  </div>
                </div>
              )}

              {/* Currency & Exchange Rate & Terms */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    عملة الفاتورة
                  </label>
                  <select
                    value={invCurrency}
                    onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono transition-colors"
                  >
                    {availableCurrencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-amber-400 mb-1 font-medium">
                    سعر الصرف (مقابل العملة الأساسية YER)
                  </label>
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={invExchangeRate}
                    onChange={(e) => setInvExchangeRate(Number(e.target.value) || 1)}
                    className="w-full bg-[#0A192F] border border-amber-500/50 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono text-left focus:outline-none focus:border-amber-400 font-bold transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    شروط السداد المعتمدة
                  </label>
                  <input
                    type="text"
                    value={invTerms}
                    onChange={(e) => setInvTerms(e.target.value)}
                    placeholder="مثال: نقداً فور الاستلام..."
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="space-y-2">
                {/* Barcode Fast Scan / Input Bar */}
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 p-2 bg-[#0A192F] rounded-xl border border-blue-900/60 shadow-inner">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Barcode className="w-5 h-5 text-blue-400 shrink-0" />
                    <input
                      type="text"
                      value={barcodeSearchTerm}
                      onChange={(e) => setBarcodeSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleScanOrAddBarcode();
                        }
                      }}
                      placeholder="مسح الباركود بقارئ الليزر (Scanner) أو إدخال كود الصنف / SKU والضغط على Enter لإضافته فوراً..."
                      className="flex-1 min-h-[40px] bg-transparent border-none text-xs text-blue-200 placeholder-slate-400 focus:outline-none font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleScanOrAddBarcode()}
                    className="min-h-[40px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-sm shrink-0 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة بالباركود</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-blue-400" />
                    <span>بنود الأصناف والخدمات ({invItems.length})</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {invType === "SALES" && (
                      <button
                        type="button"
                        onClick={() => setShowClearanceItems((prev) => !prev)}
                        className={`min-h-[40px] px-3 py-1 text-xs font-bold flex items-center gap-1.5 rounded-lg border whitespace-nowrap transition-colors cursor-pointer ${
                          showClearanceItems
                            ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                            : "bg-[#0A192F] text-amber-300 border-amber-500/40 hover:bg-[#1E3A8A]/40"
                        }`}
                      >
                        <Filter className="w-3.5 h-3.5" />
                        <span>{showClearanceItems ? "إخفاء بضاعة التصفية" : "عرض بضاعة التصفية"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRowForItemAdd(null);
                        setFastItemName("");
                        setFastItemBarcode("");
                        setFastItemUnit("حبة");
                        setFastItemSellingPrice("");
                        setFastItemCostPrice("");
                        setFastItemStock("");
                        setFastItemError(null);
                        setShowFastAddItemModal(true);
                      }}
                      className="min-h-[40px] px-3 py-1 text-xs bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] font-black flex items-center gap-1 rounded-lg shadow-sm whitespace-nowrap transition-colors cursor-pointer"
                      title="إضافة صنف جديد لم يكن مسجلاً في المخزون"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة صنف جديد (+)</span>
                    </button>
                    <button
                      type="button"
                      onClick={addInvoiceItem}
                      className="min-h-[40px] px-3 py-1 text-xs text-slate-300 hover:text-white font-semibold flex items-center gap-1 bg-slate-800 hover:bg-slate-700 rounded-lg border border-slate-700 whitespace-nowrap transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      سطر جديد
                    </button>
                  </div>
                </div>

                <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
                  <table className="w-full text-right text-xs min-w-[750px]">
                    <thead>
                      <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                        <th className="p-2.5 min-w-[360px] whitespace-nowrap">الصنف من المخزون / بيان الخدمة</th>
                        <th className="p-2.5 w-24 whitespace-nowrap">الكمية</th>
                        <th className="p-2.5 w-32 whitespace-nowrap">سعر الوحدة</th>
                        <th className="p-2.5 w-32 text-left whitespace-nowrap">الإجمالي</th>
                        <th className="p-2.5 w-12 text-center whitespace-nowrap">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30 bg-[#0A192F]/40">
                      {invItems.map((item, idx) => (
                        <tr key={item.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="p-2">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                              <input
                                type="text"
                                list="inventory-items-list"
                                value={item.description}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  updateInvoiceItem(item.id, "description", val);
                                  const matched = visibleInventoryItems?.find(
                                    (inv) =>
                                      inv.nameAr === val ||
                                      inv.name === val ||
                                      inv.sku === val ||
                                      inv.id === val ||
                                      `[${inv.sku}] ${inv.nameAr}` === val
                                  );
                                  if (matched) {
                                    const pricing = getItemPricingDetails(matched, invCustomerId);
                                    updateInvoiceItem(item.id, "inventoryItemId", matched.id);
                                    updateInvoiceItem(item.id, "description", matched.nameAr);
                                    updateInvoiceItem(
                                      item.id,
                                      "unitPrice",
                                      pricing.lastSellingPrice || matched.sellingPrice || matched.costPrice || 0
                                    );
                                    if (matched.unit || (matched as any).baseUnit) {
                                      updateInvoiceItem(item.id, "selectedUnit", matched.unit || (matched as any).baseUnit);
                                    }
                                  }
                                }}
                                placeholder="ابحث عن الصنف بالمخزون أو اكتب بياناً (بحث ذكي)..."
                                className="flex-1 bg-[#112240] border border-[#1E3A8A]/50 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-medium transition-colors"
                                required
                              />
                              <datalist id="inventory-items-list">
                                {visibleInventoryItems?.map((inv) => (
                                  <option key={inv.id} value={inv.nameAr}>
                                    {inv.sku ? `[${inv.sku}] ` : ""}{inv.nameAr} - السعر: {inv.sellingPrice || inv.costPrice || 0} ({inv.unit || "حبة"})
                                  </option>
                                ))}
                              </datalist>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveRowForItemAdd(item.id);
                                  setFastItemName(item.description?.trim() || "");
                                  setFastItemBarcode("");
                                  setFastItemUnit(item.selectedUnit || "حبة");
                                  setFastItemSellingPrice(
                                    item.unitPrice ? String(item.unitPrice) : ""
                                  );
                                  setFastItemCostPrice("");
                                  setFastItemStock("");
                                  setFastItemError(null);
                                  setShowFastAddItemModal(true);
                                }}
                                className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center px-2 py-1.5 bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] font-black rounded-lg text-sm shadow-sm transition-all shrink-0 self-end sm:self-center cursor-pointer"
                                title="إضافة صنف جديد لم يكن مسجلاً (+)"
                                aria-label="إضافة صنف جديد سريع"
                              >
                                +
                              </button>
                            </div>
                            {/* Selected Item Price & Cost Info Banner */}
                            {(() => {
                              const selInv = inventoryItems.find((inv) => inv.id === item.inventoryItemId);
                              if (!selInv) return null;
                              const pricing = getItemPricingDetails(selInv, invCustomerId);
                              const currentPrice = item.unitPrice || 0;
                              const margin = currentPrice - pricing.costPrice;
                              const marginPercent = pricing.costPrice > 0 ? ((margin / pricing.costPrice) * 100).toFixed(1) : "0";

                              return (
                                <div className="mt-2 p-2.5 bg-[#112240]/95 border border-blue-800/40 rounded-xl space-y-2 text-xs animate-fade-in shadow-md">
                                  {/* Header info */}
                                  <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-1.5 flex-wrap gap-2">
                                    <div className="flex items-center gap-2">
                                      <span className="w-2.5 h-2.5 rounded-full bg-blue-400 animate-pulse"></span>
                                      <span className="font-bold text-slate-100 text-sm">{selInv.nameAr}</span>
                                      <span className="text-[11px] text-slate-400 font-mono">({selInv.code})</span>
                                      <span className="text-[11px] px-2 py-0.5 rounded bg-[#0A192F] text-slate-300 font-medium">
                                        المتوفر: {selInv.quantityOnHand || 0} {selInv.unit || "وحدة"}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1 text-[11px]">
                                      <span className="text-slate-400">هامش الربح للفاتورة:</span>
                                      <span className={`font-mono font-bold px-2 py-0.5 rounded ${margin >= 0 ? "bg-emerald-950 text-emerald-300 border border-emerald-800/50" : "bg-rose-950 text-rose-300 border border-rose-800/50"}`}>
                                        {margin >= 0 ? "+" : ""}{margin.toLocaleString()} {pricing.currencySymbol} ({marginPercent}%)
                                      </span>
                                    </div>
                                  </div>

                                  {/* Grid of the 4 requested price metrics */}
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                    {/* 1. اسم الصنف ورمزه */}
                                    <div className="bg-[#0A192F]/80 border border-[#1E3A8A]/50 p-2 rounded-lg">
                                      <div className="text-slate-400 text-[10px] mb-0.5">اسم الصنف والتصنيف</div>
                                      <div className="font-bold text-slate-200 truncate" title={selInv.nameAr}>{selInv.nameAr}</div>
                                      <div className="text-[10px] text-slate-400 truncate">{selInv.category} - {selInv.unit}</div>
                                    </div>

                                    {/* 2. آخر سعر بيع */}
                                    <div 
                                      onClick={() => updateInvoiceItem(item.id, "unitPrice", pricing.lastSellingPrice)}
                                      className="bg-emerald-950/40 border border-emerald-800/50 p-2 rounded-lg hover:border-emerald-400 cursor-pointer transition-all"
                                      title="انقر لتطبيق آخر سعر بيع على السطر"
                                    >
                                      <div className="text-emerald-400 font-semibold text-[10px] mb-0.5 flex items-center justify-between">
                                        <span>آخر سعر بيع</span>
                                        {pricing.lastSellingDate && <span className="text-[9px] text-slate-400 font-mono">{pricing.lastSellingDate}</span>}
                                      </div>
                                      <div className="font-black text-emerald-300 text-sm font-mono">
                                        {pricing.lastSellingPrice.toLocaleString()} <span className="text-[10px] font-normal">{pricing.currencySymbol}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-400 truncate">
                                        {pricing.lastCustomerName ? `للعميل: ${pricing.lastCustomerName}` : `سعر البيع المعتمد`}
                                      </div>
                                    </div>

                                    {/* 3. سعر الشراء */}
                                    <div className="bg-blue-950/40 border border-blue-800/50 p-2 rounded-lg">
                                      <div className="text-blue-400 font-semibold text-[10px] mb-0.5 flex items-center justify-between">
                                        <span>سعر الشراء</span>
                                        {pricing.lastPurchaseDate && <span className="text-[9px] text-slate-400 font-mono">{pricing.lastPurchaseDate}</span>}
                                      </div>
                                      <div className="font-black text-blue-300 text-sm font-mono">
                                        {pricing.purchasePrice.toLocaleString()} <span className="text-[10px] font-normal">{pricing.currencySymbol}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-400 truncate">
                                        {pricing.lastVendorName ? `من: ${pricing.lastVendorName}` : "سعر التوريد من المورد"}
                                      </div>
                                    </div>

                                    {/* 4. سعر التكلفة */}
                                    <div className="bg-amber-950/40 border border-amber-800/50 p-2 rounded-lg">
                                      <div className="text-amber-400 font-semibold text-[10px] mb-0.5">سعر التكلفة المخزنية</div>
                                      <div className="font-black text-amber-300 text-sm font-mono">
                                        {pricing.costPrice.toLocaleString()} <span className="text-[10px] font-normal">{pricing.currencySymbol}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-400">متوسط التكلفة المرجح (WAC)</div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()}
                          </td>
                          <td className="p-2">
                            {(() => {
                              const selItem = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
                              const hasHierarchy = selItem?.unitHierarchy?.levels && selItem.unitHierarchy.levels.length > 1;

                              return (
                                <div className="space-y-1">
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    value={item.quantity}
                                    onChange={(e) => updateInvoiceItem(item.id, "quantity", e.target.value)}
                                    className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-lg px-2 py-1.5 text-xs text-slate-200 font-mono text-center focus:outline-none focus:border-blue-500 transition-colors"
                                    required
                                  />
                                  {hasHierarchy ? (
                                    <div className="space-y-0.5">
                                      <select
                                        value={item.selectedUnit || selItem.unitHierarchy?.baseUnit || selItem.unit}
                                        onChange={(e) => updateInvoiceItem(item.id, "selectedUnit", e.target.value)}
                                        className="w-full bg-[#0A192F] border border-amber-500/50 rounded-md px-1 py-1 text-[11px] text-amber-300 font-bold focus:outline-none focus:border-amber-400 cursor-pointer text-center transition-colors"
                                        title="اختر وحدة البيع من مستويات التوزيع الهرمي"
                                      >
                                        {selItem.unitHierarchy?.levels.map((lvl) => (
                                          <option key={lvl.level} value={lvl.unitName}>
                                            {lvl.unitName} (×{lvl.cumulativeFactor})
                                          </option>
                                        ))}
                                      </select>
                                      {item.unitConversionFactor && item.unitConversionFactor > 1 && (
                                        <div
                                          className="text-[10px] text-emerald-400 font-mono text-center"
                                          title="الكمية الإجمالية المحسوبة بالوحدة الأساسية"
                                        >
                                          = {((Number(item.quantity) || 0) * item.unitConversionFactor).toLocaleString()} {selItem.unitHierarchy?.baseUnit || selItem.unit}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-[10px] text-slate-400 text-center font-sans">
                                      {selItem?.unit || "وحدة"}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="p-2">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.unitPrice}
                              onChange={(e) => updateInvoiceItem(item.id, "unitPrice", e.target.value)}
                              className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-lg px-2 py-1.5 text-xs text-slate-200 font-mono focus:outline-none focus:border-blue-500 text-left transition-colors"
                              required
                            />
                          </td>
                          <td className="p-2 text-left font-mono font-bold text-slate-200">
                            {formatNumberOnly(item.total)}
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeInvoiceItem(item.id)}
                              disabled={invItems.length <= 1}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1 rounded text-rose-400 hover:bg-rose-950/50 disabled:opacity-30 transition-colors"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Financial Totals, Sales Expenses, Taxes & Discounts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-slate-300 block border-b border-[#1E3A8A]/50 pb-1.5">
                    المصروفات الإضافية والخصومات
                  </span>

                  {/* Sales Expense / Shipping field requested by user */}
                  <div>
                    <label className="block text-xs text-purple-300 mb-1 font-medium flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-purple-400" />
                        <span>مصروفات المبيعات / الشحن والتسليم</span>
                      </span>
                      <span className="text-[10px] text-slate-500">تضاف لإجمالي الفاتورة</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={invSalesExpense}
                      onChange={(e) => setInvSalesExpense(Number(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-full bg-[#112240] border border-purple-900/50 rounded-xl px-3 py-2 text-xs text-purple-200 font-mono focus:outline-none focus:border-purple-500 text-left transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">الخصم الممنوح</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={invDiscount}
                        onChange={(e) => setInvDiscount(Number(e.target.value) || 0)}
                        placeholder="0.00"
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono text-left transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">ضريبة القيمة المضافة %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={invTaxRate}
                        onChange={(e) => setInvTaxRate(Number(e.target.value) || 0)}
                        placeholder="0 %"
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono text-left transition-colors"
                      />
                    </div>
                  </div>

                  {invType === "SALES" && loyaltySettings.is_enabled && invCustomerId && invCustomerId !== "WALK_IN" && (
                    <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#C9A227] flex items-center gap-1.5">
                          <Award className="w-3.5 h-3.5" />
                          نقاط ولاء العميل: {selectedCustomerLoyaltyPoints.toLocaleString()} نقطة
                        </span>
                        {previewEarnedLoyaltyPoints > 0 && (
                          <span className="text-[11px] text-emerald-400 font-bold">
                            سيكتسب: +{previewEarnedLoyaltyPoints} نقطة
                          </span>
                        )}
                      </div>
                      {selectedCustomerLoyaltyPoints > 0 && (
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] text-slate-300 shrink-0">استبدال نقاط:</label>
                          <input
                            type="number"
                            min={0}
                            max={selectedCustomerLoyaltyPoints}
                            value={invRedeemPoints}
                            onChange={(e) =>
                              setInvRedeemPoints(
                                Math.max(0, Math.min(selectedCustomerLoyaltyPoints, Math.floor(Number(e.target.value) || 0)))
                              )
                            }
                            className="w-24 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2 py-1 text-xs font-mono text-[#C9A227]"
                          />
                          {loyaltyRedeemValue > 0 && (
                            <span className="text-[11px] text-emerald-400 font-mono">
                              (-{formatNumberOnly(loyaltyRedeemValue)})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Summary Totals */}
                <div className="space-y-2 text-xs bg-[#112240] p-3.5 rounded-xl border border-[#1E3A8A]/50">
                  <div className="flex justify-between text-slate-400">
                    <span>مجموع البنود (Subtotal):</span>
                    <span className="font-mono">{formatNumberOnly(invSubtotal)}</span>
                  </div>
                  {invTaxAmount > 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>الضريبة ({invTaxRate}%):</span>
                      <span className="font-mono text-emerald-400">+{formatNumberOnly(invTaxAmount)}</span>
                    </div>
                  )}
                  {invDiscount > 0 && (
                    <div className="flex justify-between text-slate-400">
                      <span>الخصم الممنوح:</span>
                      <span className="font-mono text-rose-400">-{formatNumberOnly(invDiscount)}</span>
                    </div>
                  )}
                  {loyaltyRedeemValue > 0 && (
                    <div className="flex justify-between text-[#C9A227]">
                      <span>خصم استبدال نقاط الولاء ({invRedeemPoints} نقطة):</span>
                      <span className="font-mono">-{formatNumberOnly(loyaltyRedeemValue)}</span>
                    </div>
                  )}
                  {invSalesExpense > 0 && (
                    <div className="flex justify-between text-purple-300 font-medium">
                      <span>مصروفات المبيعات والشحن:</span>
                      <span className="font-mono">+{formatNumberOnly(invSalesExpense)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#1E3A8A]/50 flex justify-between font-bold text-sm text-white">
                    <span>الإجمالي المستحق:</span>
                    <span className="font-mono text-blue-400">
                      {formatMoney(invGrandTotal, invCurrency, currencies)}
                    </span>
                  </div>
                </div>

                {/* FEATURE 3: Invoice Profitability & Tax Analytics Drawer */}
                <div className="p-3.5 rounded-xl border border-[#1E3A8A]/50 bg-[#112240] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-blue-400" />
                      <span>تحليل ربحية الفاتورة والضرائب (Profitability Analytics)</span>
                    </span>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      invoiceMarginPercent < 0 
                        ? "bg-rose-950 text-rose-300 border border-rose-800/40" 
                        : invoiceMarginPercent < 15 
                          ? "bg-amber-950 text-amber-300 border border-amber-800/40" 
                          : "bg-emerald-950 text-emerald-300 border border-emerald-800/40"
                    }`}>
                      {invoiceMarginPercent < 0 ? "⚠️ بيع بالخسارة" : invoiceMarginPercent < 15 ? "📊 ربحية منخفضة" : "🟢 ربحية ممتازة"}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-[#0A192F] p-2 rounded-lg border border-[#1E3A8A]/50">
                      <div className="text-[9px] text-slate-400 mb-0.5">تكلفة المشتريات (COGS)</div>
                      <div className="text-xs font-mono font-bold text-amber-500">{invoiceCOGS.toLocaleString()}</div>
                    </div>
                    <div className="bg-[#0A192F] p-2 rounded-lg border border-[#1E3A8A]/50">
                      <div className="text-[9px] text-slate-400 mb-0.5">صافي الربح المتوقع</div>
                      <div className={`text-xs font-mono font-bold ${invoiceGrossProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                        {invoiceGrossProfit.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-[#0A192F] p-2 rounded-lg border border-[#1E3A8A]/50">
                      <div className="text-[9px] text-slate-400 mb-0.5">هامش الربح %</div>
                      <div className={`text-xs font-mono font-bold ${invoiceMarginPercent >= 15 ? "text-emerald-400" : invoiceMarginPercent >= 0 ? "text-amber-400" : "text-rose-400"}`}>
                        {invoiceMarginPercent.toFixed(1)}%
                      </div>
                    </div>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="space-y-1">
                    <div className="w-full h-1.5 bg-[#0A192F] rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${
                          invoiceMarginPercent < 0 
                            ? "bg-rose-500" 
                            : invoiceMarginPercent < 15 
                              ? "bg-amber-500" 
                              : "bg-emerald-500"
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, invoiceMarginPercent))}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[8px] text-slate-500">
                      <span>0% تكلفة</span>
                      <span>هامش الربح الحالي</span>
                      <span>100% حد أقصى</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* PAYMENT METHODS & SETTLEMENT SECTION */}
              <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-2">
                  <span className="text-xs font-bold text-blue-400 flex items-center gap-2">
                    <Wallet className="w-4 h-4" />
                    <span>تنوع وسائل الدفع وحساب السداد (Payment & E-Wallets)</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSetPaidQuick("FULL")}
                      className="text-[11px] px-2.5 py-1 bg-emerald-950 text-emerald-300 border border-emerald-800 rounded hover:bg-emerald-900 whitespace-nowrap transition-colors"
                    >
                      سداد كامل (100%)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetPaidQuick("HALF")}
                      className="text-[11px] px-2.5 py-1 bg-amber-950 text-amber-300 border border-amber-800 rounded hover:bg-amber-900 whitespace-nowrap transition-colors"
                    >
                      سداد 50%
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetPaidQuick("ZERO")}
                      className="text-[11px] px-2.5 py-1 bg-[#112240] text-slate-300 border border-[#1E3A8A]/50 rounded hover:bg-slate-800 whitespace-nowrap transition-colors"
                    >
                      آجل بالكامل (0%)
                    </button>
                  </div>
                </div>

                {/* Payment Method Selector Grid */}
                <div>
                  <label className="block text-xs text-slate-400 mb-2 font-medium">
                    اختر وسيلة الدفع أو المحفظة الإلكترونية:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {/* Cash */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("CASH");
                        setInvPaymentAccountId(cashVaults[0]?.glAccountId || "110101");
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "CASH"
                          ? "bg-blue-600/20 border-blue-500 text-blue-300 shadow-md shadow-blue-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <DollarSign className="w-4 h-4 text-blue-400" />
                      <span>نقداً (الخزينة)</span>
                    </button>

                    {/* Jawwali Wallet */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_JAWWALI");
                        setInvWalletName("محفظة جوالي");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_JAWWALI", accounts, "110205"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_JAWWALI"
                          ? "bg-amber-600/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-amber-400" />
                      <span>محفظة جوالي</span>
                    </button>

                    {/* Jeeb Wallet */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_JEEB");
                        setInvWalletName("محفظة جيب");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_JEEB", accounts, "110206"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_JEEB"
                          ? "bg-blue-600/20 border-blue-500 text-blue-300 shadow-md shadow-blue-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-blue-400" />
                      <span>محفظة جيب</span>
                    </button>

                    {/* Flousak Wallet */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_FLOUSAK");
                        setInvWalletName("محفظة فلوسك");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_FLOUSAK", accounts, "110208"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_FLOUSAK"
                          ? "bg-teal-600/20 border-teal-500 text-teal-300 shadow-md shadow-teal-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-teal-400" />
                      <span>محفظة فلوسك</span>
                    </button>

                    {/* OneCash / Cash Wallet */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_ONECASH");
                        setInvWalletName("محفظة كاش / ون كاش");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_ONECASH", accounts, "110207"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_ONECASH"
                          ? "bg-cyan-600/20 border-cyan-500 text-cyan-300 shadow-md shadow-cyan-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-cyan-400" />
                      <span>كاش / ون كاش</span>
                    </button>

                    {/* M-Floos */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_MFLOOS");
                        setInvWalletName("إم فلوس / محفظتي");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_MFLOOS", accounts, "110211"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_MFLOOS"
                          ? "bg-emerald-600/20 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-emerald-300" />
                      <span>إم فلوس / محفظتي</span>
                    </button>

                    {/* PayPal */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_PAYPAL");
                        setInvWalletName("PayPal");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_PAYPAL", accounts, "110209"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_PAYPAL"
                          ? "bg-blue-600/20 border-blue-500 text-blue-300 shadow-md shadow-blue-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-blue-500" />
                      <span>PayPal</span>
                    </button>

                    {/* Apple Pay */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_APPLE_PAY");
                        setInvWalletName("Apple Pay");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_APPLE_PAY", accounts, "110210"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_APPLE_PAY"
                          ? "bg-slate-800/80 border-[#C9A227] text-slate-100 shadow-md"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-slate-200" />
                      <span>Apple Pay</span>
                    </button>

                    {/* Al-Najm Exchange */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_OTHER");
                        setInvWalletName("صرافة النجم");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("EXCHANGE_ALNAJM", accounts, "110212"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_OTHER" && invPaymentAccountId === "110212"
                          ? "bg-amber-600/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <ArrowLeftRight className="w-4 h-4 text-amber-400" />
                      <span>صرافة النجم</span>
                    </button>

                    {/* Al-Anwa Exchange */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("WALLET_OTHER");
                        setInvWalletName("صرافة العنوة");
                        setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("EXCHANGE_ALANWA", accounts, "110213"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "WALLET_OTHER" && invPaymentAccountId === "110213"
                          ? "bg-amber-600/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <ArrowLeftRight className="w-4 h-4 text-amber-300" />
                      <span>صرافة العنوة</span>
                    </button>

                    {/* Bank Transfer */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("BANK_TRANSFER");
                        setInvPaymentAccountId(bankAccounts[0]?.glAccountId || "110201");
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "BANK_TRANSFER"
                          ? "bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Building className="w-4 h-4 text-indigo-400" />
                      <span>حوالة / بنك</span>
                    </button>

                    {/* Client Exchange Deposit Account */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("EXCHANGE_BALANCE" as any);
                        setInvWalletName("رصيد حساب الصرافة (أمانات العميل)");
                        setInvPaymentAccountId("2104");
                        setInvPaidAmount(invGrandTotal);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        (invPaymentMethod as any) === "EXCHANGE_BALANCE"
                          ? "bg-amber-600/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <ArrowLeftRight className="w-4 h-4 text-amber-400" />
                      <span>رصيد الصرافة (أمانات)</span>
                    </button>

                    {/* Bank Check */}
                    <button
                      type="button"
                      onClick={() => setInvPaymentMethod("CHECK")}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "CHECK"
                          ? "bg-purple-600/20 border-purple-500 text-purple-300"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <CreditCard className="w-4 h-4 text-purple-400" />
                      <span>شيك بنكي</span>
                    </button>

                    {/* Credit (On Account) */}
                    <button
                      type="button"
                      onClick={() => {
                        setInvPaymentMethod("CREDIT");
                        setInvPaidAmount(0);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        invPaymentMethod === "CREDIT"
                          ? "bg-rose-600/20 border-rose-500 text-rose-300 shadow-md shadow-rose-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Clock className="w-4 h-4 text-rose-400" />
                      <span>آجل (ذمة العميل)</span>
                    </button>
                  </div>
                </div>

                {/* Paid & Remaining Amounts */}
                {invPaymentMethod.startsWith("WALLET") && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 pb-2 border-b border-[#1E3A8A]/50">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">رقم المحفظة / الهاتف</label>
                      <input
                        type="text"
                        value={invWalletNumber}
                        onChange={(e) => setInvWalletNumber(e.target.value)}
                        placeholder="رقم هاتف العميل أو رقم المحفظة..."
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">البريد الإلكتروني (إن وجد)</label>
                      <input
                        type="email"
                        value={invWalletEmail}
                        onChange={(e) => setInvWalletEmail(e.target.value)}
                        placeholder="paypal@example.com"
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 text-left transition-colors"
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      حساب الإيداع (خزينة / محفظة / صرافة / بنك)
                    </label>
                    <select
                      value={invPaymentAccountId}
                      onChange={(e) => setInvPaymentAccountId(e.target.value)}
                      className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
                    >
                      <optgroup label="الخزائن النقدية">
                        {paymentInstrumentOptions.filter((o) => o.group === "VAULT").map((o) => (
                          <option key={o.id} value={o.id}>
                            [{o.code}] {o.label} ({o.currency})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="المحافظ الإلكترونية">
                        {paymentInstrumentOptions.filter((o) => o.group === "WALLET").map((o) => (
                          <option key={o.id} value={o.id}>
                            [{o.code}] {o.label} ({o.currency})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="الصرافات المحلية">
                        {paymentInstrumentOptions.filter((o) => o.group === "EXCHANGE").map((o) => (
                          <option key={o.id} value={o.id}>
                            [{o.code}] {o.label} ({o.currency})
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="الحسابات البنكية">
                        {paymentInstrumentOptions.filter((o) => o.group === "BANK").map((o) => (
                          <option key={o.id} value={o.id}>
                            [{o.code}] {o.label} ({o.currency})
                          </option>
                        ))}
                      </optgroup>
                      <option value="2104">[2104] أمانات ودفعات مقدمة من العملاء</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-cyan-400 mb-1 font-medium">
                      المبلغ المدفوع (المحصل الآن) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={invPaidAmount}
                      onChange={(e) => setInvPaidAmount(Number(e.target.value) || 0)}
                      className="w-full bg-[#112240] border border-cyan-500/50 rounded-xl px-3 py-2 text-xs text-cyan-300 font-mono font-bold focus:outline-none focus:border-cyan-400 text-left transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-amber-400 mb-1 font-medium">
                      المبلغ المتبقي (ذمة على العميل)
                    </label>
                    <div className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-amber-400 font-mono font-bold text-left flex items-center justify-between">
                      <span>{formatNumberOnly(invRemainingAmount)}</span>
                      <span className="text-[10px] text-slate-500 font-sans">
                        {invRemainingAmount === 0 ? "مسدد بالكامل" : "ذمة مستحقة"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs text-slate-400 mb-1">ملاحظات وبيان إضافي</label>
                <textarea
                  rows={2}
                  value={invNotes}
                  onChange={(e) => setInvNotes(e.target.value)}
                  placeholder="أي ملاحظات أو بنود خاصة بالفاتورة..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              {creditControlError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{creditControlError}</span>
                </div>
              )}

              {invoicePointsError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{invoicePointsError}</span>
                </div>
              )}

              {/* Modal Actions */}
              {showResetSavedConfirm && (
                <div className="p-3 rounded-xl bg-[#112240] border border-[#C9A227]/60 text-xs font-bold text-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span>الفاتورة محفوظة. هل تريد بدء فاتورة جديدة؟</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowResetSavedConfirm(false)}
                      className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 cursor-pointer"
                    >
                      بقاء
                    </button>
                    <button
                      type="button"
                      onClick={() => confirmStartNewInvoice(false)}
                      className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] font-black cursor-pointer"
                    >
                      نعم، فاتورة جديدة
                    </button>
                  </div>
                </div>
              )}
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  disabled={isSavingInvoice}
                  onClick={() => handleCancelInvoiceForm(true)}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
                >
                  🗑️ {isInvoiceSaved ? "إلغاء / فاتورة جديدة" : "إلغاء"}
                </button>
                <button
                  type="button"
                  disabled={isSavingInvoice}
                  onClick={async () => {
                    if (isInvoiceSaved && lastSavedInvoice) {
                      onPrintDocument("INVOICE", lastSavedInvoice);
                      return;
                    }
                    if (submittingRef.current || isSavingInvoice) return;
                    const check = await validateBeforeSave({ quickWalkIn: false });
                    if (check.ok) {
                      await executeSave({
                        quickWalkIn: false,
                        fromProfitOverride: false,
                        printAfterSave: true,
                      });
                    }
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Printer className="w-4 h-4 text-[#C9A227]" />
                  <span>{isInvoiceSaved ? "🖨️ طباعة" : "🖨️ حفظ وطباعة"}</span>
                </button>
                <button
                  type="submit"
                  disabled={isSavingInvoice || isInvoiceSaved}
                  className="bg-[#C9A227] text-[#0A192F] font-bold px-6 py-3 rounded-lg hover:bg-yellow-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-xs sm:text-sm shadow-lg whitespace-nowrap transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {isSavingInvoice
                      ? "⏳ جاري الحفظ..."
                      : isInvoiceSaved
                      ? "✅ تم الحفظ والترحيل"
                      : "💾 حفظ وترحيل الفاتورة"}
                  </span>
                </button>
              </div>
            </form>
            </div>
      </WindowModal>

      {/* DETAILS MODAL */}
      <WindowModal
        isOpen={Boolean(selectedInvoiceDetails)}
        onClose={() => setSelectedInvoiceDetails(null)}
        title={
          selectedInvoiceDetails
            ? `تفاصيل الفاتورة: ${selectedInvoiceDetails.invoiceNumber}`
            : "تفاصيل الفاتورة"
        }
        icon={<FileText className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
        bodyClassName="space-y-4 text-right"
      >
        {selectedInvoiceDetails && (
          <>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
                <span className="text-slate-400">العميل:</span>
                <div className="font-bold text-slate-200 mt-1">{selectedInvoiceDetails.customerName}</div>
              </div>
              <div className="p-3 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
                <span className="text-slate-400">تاريخ الفاتورة:</span>
                <div className="font-mono font-bold text-[#C9A227] mt-1 tabular-nums">
                  {formatDate(selectedInvoiceDetails.date)}
                  <div className="text-[10px] text-slate-400 font-normal">
                    {formatDualDate(selectedInvoiceDetails.date)}
                  </div>
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-2.5 whitespace-nowrap">البيان</th>
                    <th className="p-2.5 text-center whitespace-nowrap">الكمية</th>
                    <th className="p-2.5 text-left whitespace-nowrap">السعر</th>
                    <th className="p-2.5 text-left whitespace-nowrap">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {selectedInvoiceDetails.items?.map((item, idx) => (
                    <tr key={idx} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="p-2.5 text-slate-200">
                        <div>{item.description}</div>
                        {item.unitHierarchyBreakdown && (
                          <div className="text-[10px] text-amber-400 font-mono mt-0.5">
                            {item.unitHierarchyBreakdown}
                          </div>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-mono text-slate-200 tabular-nums">
                        <div>
                          {item.quantity} <span className="text-[11px] text-slate-400">{item.selectedUnit || ""}</span>
                        </div>
                        {item.unitConversionFactor && item.unitConversionFactor > 1 && (
                          <div className="text-[10px] text-emerald-400 font-mono">
                            (= {item.baseUnitQuantity || item.quantity * item.unitConversionFactor} أساسي)
                          </div>
                        )}
                      </td>
                      <td className="p-2.5 text-left font-mono text-slate-200 tabular-nums">{formatNumberOnly(item.unitPrice)}</td>
                      <td className="p-2.5 text-left font-mono font-bold text-slate-200 tabular-nums">
                        {formatNumberOnly(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Breakdown */}
            <div className="p-3.5 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>مجموع البنود:</span>
                <span className="font-mono tabular-nums">{formatNumberOnly(selectedInvoiceDetails.subtotal)}</span>
              </div>
              {(selectedInvoiceDetails.salesExpenseAmount || 0) > 0 && (
                <div className="flex justify-between text-blue-300">
                  <span>مصروفات المبيعات والشحن:</span>
                  <span className="font-mono tabular-nums">+{formatNumberOnly(selectedInvoiceDetails.salesExpenseAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#C9A227] font-bold pt-1 border-t border-[#1E3A8A]/50">
                <span>الإجمالي الكلي:</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(selectedInvoiceDetails.totalAmount, selectedInvoiceDetails.currency, currencies)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>المبلغ المدفوع:</span>
                <span className="font-mono tabular-nums">{formatNumberOnly(selectedInvoiceDetails.paidAmount || 0)}</span>
              </div>
              <div className="flex justify-between text-amber-400 font-bold">
                <span>المتبقي (ذمة):</span>
                <span className="font-mono tabular-nums">{formatNumberOnly(selectedInvoiceDetails.remainingAmount || 0)}</span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2 pt-2">
              {onShareDocument && (
                <button
                  onClick={() => {
                    onShareDocument({
                      type: "INVOICE",
                      data: selectedInvoiceDetails,
                      recipientName: selectedInvoiceDetails.customerName,
                      recipientPhone: selectedInvoiceDetails.customerPhone,
                    });
                    setSelectedInvoiceDetails(null);
                  }}
                  className="min-h-[40px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  مشاركة
                </button>
              )}
              <button
                disabled={isExportingPdf}
                onClick={async () => {
                  setIsExportingPdf(true);
                  setTimeout(async () => {
                    try {
                      await exportInvoiceToPdf("INVOICE", selectedInvoiceDetails, currencies);
                    } finally {
                      setIsExportingPdf(false);
                    }
                  }, 50);
                }}
                className="min-h-[40px] px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
              >
                <FileDown className={`w-4 h-4 ${isExportingPdf ? "animate-pulse" : ""}`} />
                <span>{isExportingPdf ? "جاري التصدير (خلفية)..." : "تصدير كـ PDF"}</span>
              </button>
              <button
                onClick={() => {
                  onPrintDocument("INVOICE", selectedInvoiceDetails);
                  setSelectedInvoiceDetails(null);
                }}
                className="min-h-[40px] px-4 py-2 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                طباعة الفاتورة
              </button>
            </div>
          </>
        )}
      </WindowModal>

      {/* Modal: Quick Add Customer */}
      <QuickAddCustomerModal
        isOpen={showQuickAddCustomer}
        onClose={() => setShowQuickAddCustomer(false)}
        currencies={currencies}
        existingCustomers={customers}
        onCustomerCreated={(newCust) => {
          onAddCustomer?.(newCust);
          setInvCustomerId(newCust.id);
        }}
      />

      {/* Modal: Quick Add Item */}
      <QuickAddItemModal
        isOpen={showQuickAddItem}
        onClose={() => {
          setShowQuickAddItem(false);
          setActiveRowForItemAdd(null);
        }}
        currencies={currencies}
        existingItems={inventoryItems}
        defaultCategory="مواد بناء وأسمنت"
        onItemCreated={(newItem) => {
          onAddInventoryItem?.(newItem);
          const baseUnit = newItem.unitHierarchy?.baseUnit || newItem.unit || "حبة";
          const convertedPrice = convertAmountToInvoiceCurrency(
            newItem.sellingPrice || newItem.costPrice || 0,
            newItem.currency
          );
          if (activeRowForItemAdd) {
            updateInvoiceItem(activeRowForItemAdd, "inventoryItemId", newItem.id);
            updateInvoiceItem(activeRowForItemAdd, "description", newItem.nameAr);
            updateInvoiceItem(activeRowForItemAdd, "unitPrice", convertedPrice);
          } else {
            // Append as new invoice line item
            setInvItems((prev) => [
              ...prev,
              {
                id: generateUuid(),
                inventoryItemId: newItem.id,
                materialNumber: newItem.code,
                description: newItem.nameAr,
                selectedUnit: baseUnit,
                unitConversionFactor: 1,
                baseUnitQuantity: convertToBaseUnit(1, baseUnit, baseUnit, 1),
                unitHierarchyBreakdown: `1 ${baseUnit}`,
                quantity: 1,
                unitPrice: convertedPrice,
                total: convertedPrice,
                notes: newItem.code,
              },
            ]);
          }
          setActiveRowForItemAdd(null);
        }}
      />

      {/* Modal: Fast Add Item (SAP Fiori + Direct Supabase inventory Insert) */}
      <WindowModal
        isOpen={showFastAddItemModal}
        onClose={() => {
          setShowFastAddItemModal(false);
          setActiveRowForItemAdd(null);
          setFastItemError(null);
        }}
        title="إضافة صنف جديد (سريع)"
        subtitle="حفظ فوري في جدول المخزون وإضافته لسطر الفاتورة"
        icon={<Plus className="w-4 h-4 text-[#C9A227]" />}
        maxWidthClass="max-w-lg"
        zIndexClass="z-[90]"
        bodyClassName="text-right"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (isSavingFastItem) return;
            const cleanName = fastItemName.trim();
            if (!cleanName) {
              setFastItemError("يرجى إدخال اسم الصنف.");
              return;
            }

            setFastItemError(null);
            setIsSavingFastItem(true);

            const activeSlug = getActiveTenantSlug();
            const newId =
              typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
                    const r = (Math.random() * 16) | 0;
                    const v = c === "x" ? r : (r & 0x3) | 0x8;
                    return v.toString(16);
                  });
            const cleanUnit = fastItemUnit.trim() || "حبة";
            const sellingPriceNum = Number(fastItemSellingPrice) || 0;
            const costPriceNum = Number(fastItemCostPrice) || 0;
            const openingStockNum = Number(fastItemStock) || 0;
            const skuVal =
              fastItemBarcode.trim() || `SKU-${newId.slice(0, 6).toUpperCase()}`;

            const insertPayload = {
              id: newId,
              tenant_slug: activeSlug,
              name: cleanName,
              sku: skuVal,
              unit: cleanUnit,
              selling_price: sellingPriceNum,
              cost_price: costPriceNum,
              quantity: openingStockNum,
            };

            try {
              const { data, error } = await supabase
                .from("inventory")
                .insert([insertPayload])
                .select()
                .maybeSingle();

              if (error) {
                setFastItemError(
                  `فشل الحفظ في قاعدة البيانات: ${error.message || "خطأ غير معروف"}`
                );
                return;
              }

              const savedId = String(data?.id || newId);
              const newItem: InventoryItem = {
                id: savedId,
                code: skuVal,
                sku: skuVal,
                nameAr: cleanName,
                nameEn: cleanName,
                name: cleanName,
                category: "عام",
                unit: cleanUnit,
                purchasePrice: costPriceNum,
                costPrice: costPriceNum,
                sellingPrice: sellingPriceNum,
                quantityOnHand: openingStockNum,
                minStockThreshold: 5,
                currency: invCurrency || displayCurrency || "YER_SANAA",
                warehouseLocation: "المستودع الرئيسي",
                status: "ACTIVE",
              };

              setFastAddedProducts((prev) => [
                newItem,
                ...(Array.isArray(prev) ? prev : []),
              ]);
              setCachedProducts((prev) => {
                const next = [newItem, ...(Array.isArray(prev) ? prev : [])];
                void saveProducts(next, activeSlug);
                return next;
              });
              onAddInventoryItem?.(newItem);

              const convertedPrice = convertAmountToInvoiceCurrency(
                newItem.sellingPrice || newItem.costPrice || 0,
                newItem.currency
              );

              if (activeRowForItemAdd) {
                updateInvoiceItem(activeRowForItemAdd, "inventoryItemId", newItem.id);
                updateInvoiceItem(activeRowForItemAdd, "description", newItem.nameAr);
                updateInvoiceItem(activeRowForItemAdd, "selectedUnit", cleanUnit);
                updateInvoiceItem(activeRowForItemAdd, "unitPrice", convertedPrice);
              } else {
                const newLine: InvoiceItem = {
                  id: generateUuid(),
                  inventoryItemId: newItem.id,
                  materialNumber: newItem.code,
                  description: newItem.nameAr,
                  selectedUnit: cleanUnit,
                  unitConversionFactor: 1,
                  baseUnitQuantity: convertToBaseUnit(1, cleanUnit, cleanUnit, 1),
                  unitHierarchyBreakdown: `1 ${cleanUnit}`,
                  quantity: 1,
                  unitPrice: convertedPrice,
                  total: convertedPrice,
                };
                setInvItems((prev) => {
                  const safePrev = Array.isArray(prev) ? prev : [];
                  const emptyIdx = safePrev.findIndex(
                    (row) => !row.inventoryItemId && !row.description?.trim()
                  );
                  if (emptyIdx >= 0) {
                    return safePrev.map((row, idx) =>
                      idx === emptyIdx ? { ...newLine, id: row.id } : row
                    );
                  }
                  return [...safePrev, newLine];
                });
              }

              setShowFastAddItemModal(false);
              setActiveRowForItemAdd(null);
              setFastItemName("");
              setFastItemBarcode("");
              setFastItemUnit("حبة");
              setFastItemSellingPrice("");
              setFastItemCostPrice("");
              setFastItemStock("");
              setFastItemError(null);
              setPosToastNotice({ type: "success", text: "✅ تم إضافة الصنف" });
            } catch (err: any) {
              console.error("Error inserting inventory item:", err);
              setFastItemError(
                `فشل الحفظ: ${err?.message || "حدث خطأ غير متوقع أثناء الحفظ"}`
              );
            } finally {
              setIsSavingFastItem(false);
            }
          }}
          className="space-y-4 text-xs"
        >
          {fastItemError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{fastItemError}</span>
            </div>
          )}

          <div>
            <label className="block text-slate-300 mb-1 font-bold">
              اسم الصنف <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={fastItemName}
              onChange={(e) => setFastItemName(e.target.value)}
              placeholder="مثال: شاحن سريع أصلي"
              className="w-full bg-[#0A192F] border border-[#1E3A8A]/70 focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1 font-semibold">
                الباركود (اختياري)
              </label>
              <input
                type="text"
                value={fastItemBarcode}
                onChange={(e) => setFastItemBarcode(e.target.value)}
                placeholder="امسح أو اكتب الباركود"
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/70 focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-white font-mono placeholder-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-semibold">
                الوحدة الأساسية
              </label>
              <input
                type="text"
                value={fastItemUnit}
                onChange={(e) => setFastItemUnit(e.target.value)}
                placeholder="حبة"
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/70 focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 mb-1 font-semibold">
                سعر البيع
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={fastItemSellingPrice}
                onChange={(e) => setFastItemSellingPrice(e.target.value)}
                placeholder="0"
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/70 focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-[#C9A227] font-mono font-bold placeholder-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-semibold">
                سعر الشراء / التكلفة
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={fastItemCostPrice}
                onChange={(e) => setFastItemCostPrice(e.target.value)}
                placeholder="0"
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/70 focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-slate-100 font-mono placeholder-slate-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1 font-semibold">
                المخزون الافتتاحي (اختياري)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={fastItemStock}
                onChange={(e) => setFastItemStock(e.target.value)}
                placeholder="0"
                className="w-full bg-[#0A192F] border border-[#1E3A8A]/70 focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-slate-100 font-mono placeholder-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
            <button
              type="button"
              onClick={() => {
                setShowFastAddItemModal(false);
                setActiveRowForItemAdd(null);
                setFastItemError(null);
              }}
              className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/70 hover:bg-[#1E3A8A]/40 text-slate-300 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSavingFastItem}
              className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] font-black shadow-md disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{isSavingFastItem ? "جاري الحفظ..." : "حفظ وإضافة للفاتورة"}</span>
            </button>
          </div>
        </form>
      </WindowModal>

      {/* POS PAYMENT TOOLS MODAL */}
      <WindowModal
        isOpen={showPaymentToolsModal}
        onClose={() => setShowPaymentToolsModal(false)}
        title="أدوات الدفع والسداد والمحافظ"
        subtitle="اختر وسيلة السداد، الحساب المودع فيه، والمبلغ المحصل"
        icon={<Wallet className="w-4 h-4 text-[#C9A227]" />}
        maxWidthClass="max-w-2xl"
        bodyClassName="space-y-4 text-right"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPaymentToolsModal(false)}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] text-xs font-black cursor-pointer"
            >
              اعتماد وسيلة الدفع
            </button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#1E3A8A]/50">
          <span className="text-xs font-bold text-slate-300">خيارات التحصيل السريع:</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleSetPaidQuick("FULL")}
              className="min-h-[36px] text-xs px-3 py-1 bg-emerald-950 text-emerald-300 border border-emerald-700 rounded-lg hover:bg-emerald-900 font-bold cursor-pointer"
            >
              سداد كامل (100%)
            </button>
            <button
              type="button"
              onClick={() => handleSetPaidQuick("HALF")}
              className="min-h-[36px] text-xs px-3 py-1 bg-amber-950 text-amber-300 border border-amber-700 rounded-lg hover:bg-amber-900 font-bold cursor-pointer"
            >
              سداد 50%
            </button>
            <button
              type="button"
              onClick={() => {
                setInvPaymentMethod("CREDIT");
                handleSetPaidQuick("ZERO");
              }}
              className="min-h-[36px] text-xs px-3 py-1 bg-[#0A192F] text-rose-300 border border-rose-500/50 rounded-lg hover:bg-rose-950/50 font-bold cursor-pointer"
            >
              آجل بالكامل (0%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setInvPaymentMethod("CASH");
              setInvPaymentAccountId(cashVaults[0]?.glAccountId || "110101");
              setIsManualPaidOverride(false);
              setInvPaidAmount(invGrandTotal);
            }}
            className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              invPaymentMethod === "CASH"
                ? "bg-[#C9A227]/20 border-[#C9A227] text-[#C9A227]"
                : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>نقداً (الخزينة)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInvPaymentMethod("CREDIT");
              setIsManualPaidOverride(true);
              setInvPaidAmount(0);
            }}
            className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              invPaymentMethod === "CREDIT"
                ? "bg-rose-500/20 border-rose-500 text-rose-300"
                : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>آجل (ذمة العميل)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInvPaymentMethod("BANK_TRANSFER");
              setInvPaymentAccountId(bankAccounts[0]?.glAccountId || "110201");
              setIsManualPaidOverride(false);
              setInvPaidAmount(invGrandTotal);
            }}
            className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              invPaymentMethod === "BANK_TRANSFER"
                ? "bg-indigo-500/20 border-indigo-400 text-indigo-300"
                : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
            }`}
          >
            <Building className="w-4 h-4" />
            <span>حوالة / بنك</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInvPaymentMethod("WALLET_JAWWALI");
              setInvWalletName("محفظة جوالي");
              setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_JAWWALI", accounts, "110205"));
              setIsManualPaidOverride(false);
              setInvPaidAmount(invGrandTotal);
            }}
            className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              invPaymentMethod === "WALLET_JAWWALI"
                ? "bg-amber-500/20 border-amber-400 text-amber-300"
                : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>محفظة جوالي</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInvPaymentMethod("WALLET_JEEB");
              setInvWalletName("محفظة جيب");
              setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_JEEB", accounts, "110206"));
              setIsManualPaidOverride(false);
              setInvPaidAmount(invGrandTotal);
            }}
            className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              invPaymentMethod === "WALLET_JEEB"
                ? "bg-blue-500/20 border-blue-400 text-blue-300"
                : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>محفظة جيب</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInvPaymentMethod("WALLET_ONECASH");
              setInvWalletName("محفظة ون كاش");
              setInvPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_ONECASH", accounts, "110207"));
              setIsManualPaidOverride(false);
              setInvPaidAmount(invGrandTotal);
            }}
            className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              invPaymentMethod === "WALLET_ONECASH"
                ? "bg-cyan-500/20 border-cyan-400 text-cyan-300"
                : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300 hover:text-white"
            }`}
          >
            <Wallet className="w-4 h-4" />
            <span>ون كاش / فلوسك</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div>
            <label className="block text-xs text-slate-400 mb-1">حساب الإيداع</label>
            <select
              value={invPaymentAccountId}
              onChange={(e) => setInvPaymentAccountId(e.target.value)}
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]"
            >
              {paymentInstrumentOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  [{o.code}] {o.label}
                </option>
              ))}
              <option value="2104">[2104] أمانات ودفعات مقدمة</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-cyan-400 mb-1 font-bold">المبلغ المدفوع الآن</label>
            <input
              type="number"
              min="0"
              step="any"
              value={invPaidAmount}
              onChange={(e) => {
                setIsManualPaidOverride(true);
                setInvPaidAmount(Number(e.target.value) || 0);
              }}
              className="w-full min-h-[40px] bg-[#0A192F] border border-cyan-500/50 rounded-xl px-3 py-2 text-xs text-cyan-300 font-mono tabular-nums font-bold text-left focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs text-amber-400 mb-1 font-bold">المتبقي (ذمة)</label>
            <div className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-amber-400 font-mono tabular-nums font-bold flex items-center justify-between">
              <span>{formatNumberOnly(invRemainingAmount)}</span>
              <span className="text-[10px] text-slate-400">{invRemainingAmount === 0 ? "مسدد" : "مستحق"}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div>
            <label className="block text-xs text-slate-400 mb-1">مصروفات المبيعات / الشحن</label>
            <input
              type="number"
              min="0"
              step="any"
              value={invSalesExpense}
              onChange={(e) => setInvSalesExpense(Number(e.target.value) || 0)}
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono tabular-nums text-left"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">ملاحظات الفاتورة</label>
            <input
              type="text"
              value={invNotes}
              onChange={(e) => setInvNotes(e.target.value)}
              placeholder="ملاحظات إضافية..."
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200"
            />
          </div>
        </div>
      </WindowModal>

      {/* POS PRINT SETTINGS MODAL */}
      <WindowModal
        isOpen={showPrintSettingsModal}
        onClose={() => setShowPrintSettingsModal(false)}
        title="إعدادات الطباعة والفوترة"
        icon={<Printer className="w-4 h-4 text-[#C9A227]" />}
        maxWidthClass="max-w-md"
        bodyClassName="space-y-4 text-right"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            {salesAndReturns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onPrintDocument("INVOICE", salesAndReturns[0]);
                  setShowPrintSettingsModal(false);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/70 text-slate-100 text-xs font-bold cursor-pointer"
              >
                طباعة آخر فاتورة
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPrintSettingsModal(false)}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] text-xs font-black cursor-pointer"
            >
              حفظ الإعدادات
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">حجم ورق الطباعة:</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPrintPaperSize("THERMAL_80MM")}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  printPaperSize === "THERMAL_80MM"
                    ? "bg-[#C9A227]/20 border-[#C9A227] text-[#C9A227]"
                    : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300"
                }`}
              >
                طابعة كاشير حرارية (80mm)
              </button>
              <button
                type="button"
                onClick={() => setPrintPaperSize("A4")}
                className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  printPaperSize === "A4"
                    ? "bg-[#C9A227]/20 border-[#C9A227] text-[#C9A227]"
                    : "bg-[#0A192F] border-[#1E3A8A]/60 text-slate-300"
                }`}
              >
                ورق رسمي (A4)
              </button>
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 cursor-pointer">
            <span className="text-xs font-bold text-slate-200">طباعة الفاتورة تلقائياً بعد الحفظ</span>
            <input
              type="checkbox"
              checked={autoPrintOnSave}
              onChange={(e) => setAutoPrintOnSave(e.target.checked)}
              className="w-4 h-4 accent-[#C9A227]"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 cursor-pointer">
            <span className="text-xs font-bold text-slate-200">إظهار رمز QR للفاتورة الإلكترونية</span>
            <input
              type="checkbox"
              checked={printShowQr}
              onChange={(e) => setPrintShowQr(e.target.checked)}
              className="w-4 h-4 accent-[#C9A227]"
            />
          </label>
        </div>
      </WindowModal>

      {/* POS SHIFT CLOSE MODAL */}
      <WindowModal
        isOpen={showShiftCloseModal}
        onClose={() => setShowShiftCloseModal(false)}
        title="ملخص وإغلاق الوردية (Shift Closing)"
        subtitle={`تاريخ الوردية: ${invDate}`}
        icon={<Lock className="w-4 h-4 text-rose-400" />}
        maxWidthClass="max-w-lg"
        bodyClassName="space-y-4 text-right"
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowShiftCloseModal(false)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => {
                handleNewInvoice();
                setShowShiftCloseModal(false);
                setPosToastNotice({
                  type: "success",
                  text: `تم إغلاق وترحيل وردية ${invDate} (${todayShiftStats.salesCount} فاتورة بيع) بنجاح.`,
                });
              }}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] text-xs font-black cursor-pointer"
            >
              تأكيد إغلاق الوردية
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60">
            <div className="text-slate-400">عدد عمليات اليوم</div>
            <div className="text-lg font-mono tabular-nums font-black text-white mt-1">
              {todayShiftStats.count}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              مبيعات: {todayShiftStats.salesCount} · مرتجع: {todayShiftStats.returnsCount}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60">
            <div className="text-slate-400">صافي المبيعات</div>
            <div className="text-lg font-mono tabular-nums font-black text-[#C9A227] mt-1">
              {formatMoney(todayShiftStats.netSales, displayCurrency, availableCurrencies)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0A192F] border border-emerald-500/40">
            <div className="text-slate-400">النقد والمحصل بالصندوق</div>
            <div className="text-lg font-mono tabular-nums font-black text-emerald-400 mt-1">
              {formatMoney(todayShiftStats.cashCollected, displayCurrency, availableCurrencies)}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0A192F] border border-amber-500/40">
            <div className="text-slate-400">الذمم والآجل</div>
            <div className="text-lg font-mono tabular-nums font-black text-amber-400 mt-1">
              {formatMoney(todayShiftStats.creditRemaining, displayCurrency, availableCurrencies)}
            </div>
          </div>
        </div>
      </WindowModal>

      {/* FEATURE 1: Modal: Profitability Guard Override Warning */}
      <WindowModal
        isOpen={showProfitGuardModal}
        onClose={() => {
          setShowProfitGuardModal(false);
          setManagerPasscode("");
          setPasscodeError("");
        }}
        title="درع حماية الأمان والربحية 🚨"
        subtitle="تم رصد أصناف مسعرة بأقل من تكلفة الشراء الفعلية!"
        icon={<AlertCircle className="w-4 h-4 text-rose-400" />}
        maxWidthClass="max-w-md"
        zIndexClass="z-[70]"
        bodyClassName="space-y-4"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowProfitGuardModal(false);
                setManagerPasscode("");
                setPasscodeError("");
              }}
              className="min-h-[40px] px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-medium whitespace-nowrap transition-colors"
            >
              إلغاء وتعديل
            </button>
            <button
              type="button"
              disabled={isSavingInvoice}
              onClick={() => {
                if (submittingRef.current || isSavingInvoice) return;
                if (managerPasscode === "1234") {
                  executeSave({ quickWalkIn: false, fromProfitOverride: true });
                } else {
                  setPasscodeError("❌ رمز المرور غير صحيح! يرجى إدخال رمز المدير المعتمد (1234).");
                }
              }}
              className="flex-1 min-h-[40px] px-3 py-2.5 bg-gradient-to-r from-rose-700 to-red-600 hover:from-rose-600 hover:to-red-500 text-white rounded-xl text-xs font-extrabold shadow-lg whitespace-nowrap transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSavingInvoice ? "جاري الحفظ..." : "🔓 اعتماد وتجاوز الأمان"}
            </button>
          </div>
        }
      >
        <div className="space-y-2 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50">
          <div className="text-[10px] text-slate-400 font-bold mb-1">الأصناف المخالفة لسياسة الهامش:</div>
          {invItems.map((item) => {
            const orig = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
            if (!orig) return null;
            const unitCost = getItemUnitCostInInvoiceCurrency(orig, item.unitConversionFactor || 1, item.selectedUnit);
            if ((item.unitPrice || 0) >= unitCost) return null;
            const itemDeficit = unitCost - (item.unitPrice || 0);
            return (
              <div key={item.id} className="flex justify-between items-center text-[11px] border-b border-[#1E3A8A]/50 last:border-0 pb-1.5 pt-1">
                <span className="text-slate-300 font-medium">{item.description || "صنف غير مسمى"}</span>
                <div className="flex items-center gap-1.5 text-right font-mono tabular-nums">
                  <span className="text-slate-400">التكلفة: {formatNumberOnly(unitCost)}</span>
                  <span className="text-rose-400 font-bold">البيع: {formatNumberOnly(item.unitPrice)}</span>
                  <span className="text-rose-500 font-bold bg-rose-950/40 px-1 rounded">-{formatNumberOnly(itemDeficit)}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">سبب الاستثناء (البيع بالخسارة):</label>
            <select
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 transition-colors"
            >
              <option value="تخفيضات خاصة بالعميل وتصفية كميات بموافقة الإدارة">تخفيضات خاصة بالعميل وتصفية كميات بموافقة الإدارة</option>
              <option value="بيع عينات ترويجية للعملاء">بيع عينات ترويجية للعملاء</option>
              <option value="تلف جزئي أو تاريخ صلاحية قريب">تلف جزئي أو تاريخ صلاحية قريب</option>
              <option value="اتفاقية تجارية متبادلة مع المورد">اتفاقية تجارية متبادلة مع المورد</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">رمز التحقق لتجاوز المدير (Supervisor Passcode):</label>
            <input
              type="password"
              placeholder="أدخل الرمز لتأكيد الإذن (الافتراضي: 1234)"
              value={managerPasscode}
              onChange={(e) => {
                setManagerPasscode(e.target.value);
                setPasscodeError("");
              }}
              className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs font-mono text-center text-white transition-colors"
            />
            {passcodeError && (
              <p className="text-[10px] text-rose-400 mt-1">{passcodeError}</p>
            )}
          </div>
        </div>
      </WindowModal>
    </div>
  );
};
