import React, { useState, useMemo, useCallback, useEffect } from "react";
import { FormNavigationBar } from "./FormNavigationBar";
import { BackButton } from "./common/BackButton";
import { OnlineStatusBadge } from "./common/OnlineStatusBadge";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import {
  OFFLINE_SALES_UPDATED_EVENT,
  cachePosCatalog,
  enqueueOfflineSale,
  getPendingOfflineSales,
  loadCachedPosCatalog,
  syncPendingOfflineSales,
} from "../services/offlinePosStorage";
import { createInvoice, fetchInvoices } from "../services/invoiceService";
import { getUserDefaultBranchId } from "../services/branchAccountingService";
import { supabase } from "../lib/supabaseClient";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../services/fuePointsService";
import { normalizeStockCategory } from "../services/inventoryService";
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
import { ColumnCustomizer, useColumnVisibility, ColumnDef } from "./ColumnCustomizer";
import { Combobox, ComboboxOption } from "./Combobox";
import { WindowModal } from "./ui/WindowModal";
import { convertToBaseUnit, formatStockDistribution } from "../utils/unitConversion";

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
  const [cachedProducts, setCachedProducts] = useState<InventoryItem[]>([]);
  const [cachedCustomers, setCachedCustomers] = useState<Customer[]>([]);
  const [pendingOfflineInvoices, setPendingOfflineInvoices] = useState<Invoice[]>([]);
  const [isSyncingOffline, setIsSyncingOffline] = useState<boolean>(false);
  const [offlineSyncNotice, setOfflineSyncNotice] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const customers = useMemo(() => {
    if (!isOnline && cachedCustomers.length > 0) return cachedCustomers;
    return propCustomers.length > 0 ? propCustomers : cachedCustomers;
  }, [isOnline, propCustomers, cachedCustomers]);

  const inventoryItems = useMemo(() => {
    if (!isOnline && cachedProducts.length > 0) return cachedProducts;
    return propInventoryItems.length > 0 ? propInventoryItems : cachedProducts;
  }, [isOnline, propInventoryItems, cachedProducts]);

  const [activeTab, setActiveTab] = useState<"ALL" | "SALES" | "RETURNS" | "EXPENSES" | "EINVOICE">("ALL");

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
  const [creditControlError, setCreditControlError] = useState<string | null>(null);
  const [selectedInvoiceDetails, setSelectedInvoiceDetails] = useState<Invoice | null>(null);
  const [showQuickAddCustomer, setShowQuickAddCustomer] = useState(false);
  const [showQuickAddItem, setShowQuickAddItem] = useState(false);
  const [activeRowForItemAdd, setActiveRowForItemAdd] = useState<string | null>(null);
  const [barcodeSearchTerm, setBarcodeSearchTerm] = useState("");
  const [showClearanceItems, setShowClearanceItems] = useState(false);

  // New Invoice Form State
  const [invType, setInvType] = useState<"SALES" | "SALES_RETURN">("SALES");
  const [invCustomerId, setInvCustomerId] = useState("");
  const [invOriginalNumber, setInvOriginalNumber] = useState("");
  const [invReturnReason, setInvReturnReason] = useState("عيوب مصنعية / عدم مطابقة للمواصفات");
  const [invDate, setInvDate] = useState(new Date().toISOString().split("T")[0]);
  const [invDueDate, setInvDueDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [invCurrency, setInvCurrency] = useState<CurrencyCode>(displayCurrency || "YER_SANAA");
  const [invExchangeRate, setInvExchangeRate] = useState<number>(1);

  useEffect(() => {
    const found = currencies.find((c) => c.code === invCurrency);
    if (found && found.exchangeRateToUSD) {
      setInvExchangeRate(found.exchangeRateToUSD);
    } else {
      if (invCurrency === "USD") setInvExchangeRate(530);
      else if (invCurrency === "SAR") setInvExchangeRate(140);
      else setInvExchangeRate(1);
    }
  }, [invCurrency, currencies]);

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

  // Items in form
  const [invItems, setInvItems] = useState<InvoiceItem[]>([
    {
      id: "item-1",
      description: "بضاعة / منتجات تجارية",
      quantity: 1,
      unitPrice: 250000,
      taxPercent: 0,
      discount: 0,
      total: 250000,
    },
  ]);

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

  // تخزين المنتجات والعملاء في localforage عند الاتصال، والقراءة منها عند انقطاع الإنترنت
  useEffect(() => {
    const tenantSlug = getActiveTenantSlug();
    if (!tenantSlug) return;
    if (isOnline && (propInventoryItems.length > 0 || propCustomers.length > 0)) {
      void cachePosCatalog(tenantSlug, propInventoryItems, propCustomers);
    }
  }, [isOnline, propInventoryItems, propCustomers, getActiveTenantSlug]);

  useEffect(() => {
    let mounted = true;
    const tenantSlug = getActiveTenantSlug();
    if (!tenantSlug) return;

    const refreshOfflineData = async () => {
      try {
        const [{ products, customers: storedCustomers }, queued] = await Promise.all([
          loadCachedPosCatalog(tenantSlug),
          getPendingOfflineSales(tenantSlug),
        ]);
        if (!mounted) return;
        setCachedProducts(products);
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

    const queued = await getPendingOfflineSales(tenantSlug);
    if (queued.length === 0) return;

    setIsSyncingOffline(true);
    try {
      const result = await syncPendingOfflineSales(tenantSlug);
      const remaining = await getPendingOfflineSales(tenantSlug);
      setPendingOfflineInvoices(remaining.map((r) => r.invoice));

      if (result.syncedCount > 0) {
        const refreshed = await fetchInvoices(tenantSlug).catch(() => ({
          data: null,
          error: null,
        }));
        if (refreshed.data && Array.isArray(refreshed.data)) {
          setCloudInvoices(mapCloudRowsToInvoices(refreshed.data));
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
    } finally {
      setIsSyncingOffline(false);
    }
  }, [getActiveTenantSlug, isOnline, isSyncingOffline, mapCloudRowsToInvoices]);

  // مزامنة تلقائية عند عودة الاتصال بالإنترنت
  useEffect(() => {
    if (!isOnline) return;
    void handleSyncOfflineQueue();
  }, [isOnline, handleSyncOfflineQueue]);

  // جلب الفواتير من Supabase عند تحميل الشاشة (في حالة الاتصال فقط)
  useEffect(() => {
    if (!isOnline) return;
    const tenantSlug = getActiveTenantSlug();
    if (!tenantSlug) return;

    fetchInvoices(tenantSlug)
      .then(({ data, error }) => {
        if (error) {
          console.warn(`⚠️ تعذر جلب الفواتير السحابية للمنشأة [${tenantSlug}]:`, error);
          return;
        }
        if (data && Array.isArray(data)) {
          const mapped = mapCloudRowsToInvoices(data);
          setCloudInvoices(mapped);
          console.log(`✅ تم جلب ${mapped.length} فاتورة بنجاح من Supabase للمنشأة [${tenantSlug}].`);
        }
      })
      .catch((err) => {
        console.warn("⚠️ خطأ في استدعاء fetchInvoices:", err);
      });
  }, [isOnline, getActiveTenantSlug, mapCloudRowsToInvoices]);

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

  // Calculations for Modal
  const invSubtotal = invItems.reduce((sum, item) => sum + item.total, 0);
  const invTaxAmount = (invSubtotal * (invTaxRate || 0)) / 100;
  const rawGrandTotal = invSubtotal + invTaxAmount - (invDiscount || 0) + (Number(invSalesExpense) || 0);
  const invGrandTotal = Math.max(0, rawGrandTotal);
  const invRemainingAmount = Math.max(0, invGrandTotal - (Number(invPaidAmount) || 0));

  // Invoice Profitability & Cost calculations
  const invoiceCOGS = invItems.reduce((sum, item) => {
    const orig = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
    const itemCost = orig ? (orig.costPrice || 0) : 0;
    return sum + (item.quantity * itemCost);
  }, 0);
  const invoiceGrossProfit = invSubtotal - invoiceCOGS;
  const invoiceMarginPercent = invSubtotal > 0 ? (invoiceGrossProfit / invSubtotal) * 100 : 0;

  // Quick helper to fill full payment or clear
  const handleSetPaidQuick = (type: "FULL" | "ZERO" | "HALF") => {
    if (type === "FULL") setInvPaidAmount(invGrandTotal);
    if (type === "ZERO") setInvPaidAmount(0);
    if (type === "HALF") setInvPaidAmount(Math.round(invGrandTotal / 2));
  };

  const handleOpenAddModal = (presetType: "SALES" | "SALES_RETURN" = "SALES") => {
    setInvType(presetType);
    setCreditControlError(null);
    setInvoicePointsError(null);
    const firstInv = inventoryItems && inventoryItems.length > 0 ? inventoryItems[0] : null;
    const firstPricing = firstInv ? getItemPricingDetails(firstInv, invCustomerId) : null;
    const initialPrice = firstPricing ? firstPricing.lastSellingPrice : 250000;

    setInvItems([
      {
        id: `item-${Date.now()}`,
        inventoryItemId: firstInv ? firstInv.id : undefined,
        description: firstInv ? firstInv.nameAr : (presetType === "SALES" ? "توريد بضاعة / خدمات تجارية" : "مردود بضاعة مرتجعة من العميل"),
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
    setInvPaidAmount(initialPrice);
    setInvPaymentMethod(presetType === "SALES" ? "CASH" : "CREDIT");
    setInvPaymentAccountId(presetType === "SALES" ? (cashVaults[0]?.glAccountId || "110101") : "110301");
    setShowAddInvoiceModal(true);
  };

  const addInvoiceItem = () => {
    setInvItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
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
            updated.baseUnitQuantity = qty;
            updated.unitHierarchyBreakdown = `${qty} ${baseUnit}`;
          } else {
            updated.selectedUnit = undefined;
            updated.unitConversionFactor = 1;
            updated.baseUnitQuantity = Number(updated.quantity) || 1;
            updated.unitHierarchyBreakdown = undefined;
          }
        }

        if (field === "selectedUnit" && matchedInv?.unitHierarchy?.levels) {
          const lvl = matchedInv.unitHierarchy.levels.find((l) => l.unitName === val);
          const factor = lvl?.cumulativeFactor || 1;
          updated.selectedUnit = val;
          updated.unitConversionFactor = factor;
          const qty = Number(updated.quantity) || 0;
          const baseUnitName = matchedInv.unitHierarchy.baseUnit || matchedInv.unit || "حبة";
          updated.baseUnitQuantity = convertToBaseUnit(qty, val, baseUnitName, factor);
          updated.unitHierarchyBreakdown = `${qty} ${val} = ${updated.baseUnitQuantity} ${baseUnitName}`;

          // If the selected level has a predefined unit price, auto-populate it
          if (lvl?.defaultSellingPrice && lvl.defaultSellingPrice > 0) {
            updated.unitPrice = lvl.defaultSellingPrice;
          } else if (matchedInv.sellingPrice && factor > 1) {
            updated.unitPrice = matchedInv.sellingPrice * factor;
          }
        }

        if (field === "quantity" || field === "unitPrice" || field === "selectedUnit") {
          const qty = field === "quantity" ? Number(val) : (Number(updated.quantity) || 0);
          const price = field === "unitPrice" ? Number(val) : (Number(updated.unitPrice) || 0);
          updated.total = qty * price;

          const factor = updated.unitConversionFactor || 1;
          const baseUnitName = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || "حبة";
          const currentUnit = updated.selectedUnit || baseUnitName;
          updated.baseUnitQuantity = convertToBaseUnit(qty, currentUnit, baseUnitName, factor);
          if (matchedInv?.unitHierarchy?.baseUnit) {
            updated.unitHierarchyBreakdown = `${qty} ${currentUnit} = ${updated.baseUnitQuantity} ${baseUnitName}`;
          }
        }

        return updated;
      })
    );
  };

  const removeInvoiceItem = (id: string) => {
    if (invItems.length <= 1) return;
    setInvItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleScanOrAddBarcode = (codeToScan?: string) => {
    const term = (codeToScan || barcodeSearchTerm).trim().toLowerCase();
    if (!term) return;

    const matchedItem = visibleInventoryItems?.find(
      (item) =>
        item.code?.toLowerCase() === term ||
        (item as any).barcode?.toLowerCase() === term ||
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
          setCreditControlError(`الصنف "${hiddenMatch.nameAr}" مصنف كبضاعة تصفية؛ فعّل زر "عرض بضاعة التصفية" لإضافته.`);
        }
      }
      return;
    }

    if (matchedItem) {
      const pricing = getItemPricingDetails(matchedItem, invCustomerId);
      const existingLine = invItems.find((i) => i.inventoryItemId === matchedItem.id);

      if (existingLine) {
        updateInvoiceItem(existingLine.id, "quantity", (existingLine.quantity || 1) + 1);
      } else {
        const hasSingleEmptyRow =
          invItems.length === 1 && !invItems[0].inventoryItemId && !invItems[0].description && invItems[0].total === 0;

        const newItem: InvoiceItem = {
          id: `item-${Date.now()}`,
          inventoryItemId: matchedItem.id,
          description: matchedItem.nameAr,
          quantity: 1,
          unitPrice: pricing.lastSellingPrice || matchedItem.sellingPrice || matchedItem.costPrice || 0,
          total: pricing.lastSellingPrice || matchedItem.sellingPrice || matchedItem.costPrice || 0,
        };

        if (hasSingleEmptyRow) {
          setInvItems([newItem]);
        } else {
          setInvItems((prev) => [...prev, newItem]);
        }
      }
      setBarcodeSearchTerm("");
    }
  };

  // Filter all sales & returns
  const salesAndReturns = mergedInvoices.filter(
    (inv) => inv.type === "SALES" || inv.type === "SALES_RETURN"
  );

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

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreditControlError(null);

    if (!invCustomerId) {
      setCreditControlError("⚠️ يرجى اختيار عميل صحيح أولاً قبل الحفظ.");
      return;
    }

    const selectedCust = customers.find((c) => c.id === invCustomerId);
    if (!selectedCust) {
      setCreditControlError("⚠️ يرجى اختيار عميل صحيح أولاً قبل الحفظ.");
      return;
    }

    const isCreditAllowed = await validateCustomerCreditControl(selectedCust);
    if (!isCreditAllowed) {
      return;
    }

    // Check if any items are sold below cost
    const itemsBelowCost = invItems.filter((item) => {
      const originalInvItem = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
      if (!originalInvItem) return false;
      return (item.unitPrice || 0) < (originalInvItem.costPrice || 0);
    });

    if (itemsBelowCost.length > 0) {
      // Trigger guard modal instead of saving immediately
      setShowProfitGuardModal(true);
      return;
    }

    executeSave();
  };

  const executeSave = async () => {
    setInvoicePointsError(null);
    setCreditControlError(null);
    const cust = customers.find((c) => c.id === invCustomerId);
    
    if (!cust) {
      setCreditControlError("⚠️ يرجى اختيار عميل صحيح أولاً قبل الحفظ.");
      return;
    }

    const isCreditAllowed = await validateCustomerCreditControl(cust);
    if (!isCreditAllowed) {
      setShowProfitGuardModal(false);
      return;
    }

    const tenantSlug = getActiveTenantSlug();
    const canDeduct = await deductPoints(tenantSlug, FUE_POINTS_COST.ISSUE_INVOICE, "إصدار فاتورة");
    if (!canDeduct) {
      setInvoicePointsError(INSUFFICIENT_POINTS_MESSAGE);
      return;
    }

    const prefix = invType === "SALES" ? "INV-SALES" : "RET-SALES";
    const nextNum = `${prefix}-${new Date().getFullYear()}-${(salesAndReturns.length + 1).toString().padStart(4, "0")}`;

    const paidVal = Number(invPaidAmount) || 0;
    const remainingVal = Math.max(0, invGrandTotal - paidVal);

    let calculatedStatus: Invoice["status"] = "PENDING";
    if (invType === "SALES_RETURN") {
      calculatedStatus = "RETURNED";
    } else if (remainingVal === 0) {
      calculatedStatus = "PAID";
    } else if (paidVal > 0) {
      calculatedStatus = "PARTIALLY_PAID";
    }

    const defaultBranchId = getUserDefaultBranchId(tenantSlug);

    const newInvoice: Invoice = {
      id: `inv-${Date.now()}`,
      invoiceNumber: nextNum,
      type: invType,
      date: invDate,
      dueDate: invDueDate,
      branchId: defaultBranchId,
      partyId: cust.id,
      partyName: cust.nameAr || cust.name || "عميل عام",
      customerId: cust.id,
      customerName: cust.nameAr || cust.name || "عميل عام",
      currency: invCurrency,
      exchangeRate: invExchangeRate,
      items: invItems,
      subtotal: invSubtotal,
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
      paymentMethod: invPaymentMethod,
      walletName: invPaymentMethod.startsWith("WALLET") ? invWalletName : undefined,
      walletNumber: invPaymentMethod.startsWith("WALLET") ? invWalletNumber : undefined,
      walletEmail: invPaymentMethod.startsWith("WALLET") ? invWalletEmail : undefined,
      paymentAccountId: invPaymentAccountId,
      originalInvoiceNumber: invOriginalNumber || undefined,
      returnReason: invType === "SALES_RETURN" ? invReturnReason : undefined,
      status: calculatedStatus,
      paymentTerms: invTerms,
      notes: invNotes ? `${invNotes} [تجاوز مبيعات: ${overrideReason}]` : `[تجاوز مبيعات تحت التكلفة: ${overrideReason}]`,
      qrCodeData: generateZatcaQr(
        "مجموعة بدر زياد التجارية المحدودة", 
        "300000000000003", 
        new Date().toISOString(), 
        invGrandTotal.toString(), 
        invTaxAmount.toString()
      ),
    };

    // أولاً: حفظ الفاتورة في state_data كما هو معتاد لضمان العمل دون اتصال
    onSaveInvoice(newInvoice);

    // ثانياً: استدعاء دالة createInvoice لحفظ الفاتورة وبنودها في Supabase
    const invoiceData = {
      tenant_slug: tenantSlug,
      branch_id: defaultBranchId,
      customer_id: cust.id,
      invoice_number: nextNum,
      date: invDate,
      due_date: invDueDate || null,
      total_amount: invGrandTotal,
      status: calculatedStatus.toLowerCase(),
      payment_method: invPaymentMethod,
      notes: newInvoice.notes || null,
    };

    const itemsData = (invItems || []).map((item) => ({
      description: item.description || "بند مبيعات",
      quantity: Number(item.quantity) || 1,
      unit_price: Number(item.unitPrice) || 0,
      total: Number(item.total) || 0,
    }));

    // في وضع عدم الاتصال: الحفظ في localforage تحت مفتاح pending_offline_sales
    if (!isOnline) {
      const nextQueue = await enqueueOfflineSale({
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
        text: `تم حفظ الفاتورة (${nextNum}) في الذاكرة المحلية (وضع الأوفلاين) وستُرفع تلقائياً إلى السحابة فور عودة الإنترنت.`,
      });
      setShowAddInvoiceModal(false);
      setShowProfitGuardModal(false);
      setManagerPasscode("");
      setPasscodeError("");
      return;
    }

    // عند الاتصال: الحفظ في Supabase مع احتياطي محلي عند فشل الشبكة
    createInvoice(invoiceData, itemsData)
      .then(async (res) => {
        if (res.error) {
          const nextQueue = await enqueueOfflineSale({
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
            text: `تم حفظ الفاتورة (${nextNum}) محلياً للمزامنة التلقائية بعد تعذر الوصول المؤقت للسحابة.`,
          });
          console.warn("⚠️ تم حفظ الفاتورة محلياً في pending_offline_sales للمزامنة لاحقاً:", res.error);
        } else {
          console.log("✅ تم حفظ الفاتورة وبنودها بنجاح في Supabase:", res.data);
          setCloudInvoices((prev) => [newInvoice, ...prev]);
          setOfflineSyncNotice({
            type: "success",
            text: `تم إصدار ومزامنة الفاتورة (${nextNum}) في السحابة بنجاح.`,
          });

          // إرسال إشعار واتساب تلقائي إن توفر رقم العميل
          const customer = customers.find((c) => c.id === invCustomerId);
          if (customer && customer.phone && customer.phone.trim() !== "") {
            const previousBalance =
              customer.currentBalance !== undefined
                ? customer.currentBalance
                : (customer as any).balance || 0;
            const currentPaid = Number(invPaidAmount) || 0;
            const currentRemaining = Number(invGrandTotal) - currentPaid;
            const remainingBalance = previousBalance + currentRemaining;

            supabase.functions
              .invoke("send-whatsapp", {
                body: {
                  phone: customer.phone,
                  docType: "SALES_INVOICE",
                  docNumber: newInvoice?.invoiceNumber || "جديدة",
                  amount: newInvoice?.totalAmount || 0,
                  partyName: customer.nameAr || customer.name,
                  paymentMethod: newInvoice?.paymentMethod === "CASH" ? "نقدي" : "آجل",
                  date: newInvoice?.date,
                  previousBalance: previousBalance,
                  paidAmount: currentPaid,
                  remainingBalance: remainingBalance,
                },
              })
              .catch((err) => {
                console.error("WhatsApp Error:", err);
              });
          }
        }
      })
      .catch(async (err) => {
        const nextQueue = await enqueueOfflineSale({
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
          text: `تم حفظ الفاتورة (${nextNum}) محلياً للمزامنة التلقائية عند استقرار الاتصال.`,
        });
        console.warn("⚠️ تعذر الاتصال بالسحابة؛ تم حفظ الفاتورة في pending_offline_sales:", err);
      });

    setShowAddInvoiceModal(false);
    setShowProfitGuardModal(false);
    setManagerPasscode("");
    setPasscodeError("");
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

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 space-y-6 animate-in fade-in duration-300 p-1 sm:p-2">
      {/* Top Header & Action */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-[#112240] p-5 rounded-xl border border-[#1E3A8A]/50 shadow-lg shadow-black/20">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227]">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h1 className="page-title text-xl lg:text-2xl font-extrabold text-white flex flex-wrap items-center gap-2">
                فواتير المبيعات ومرتجع المبيعات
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
            className="flex-1 sm:flex-none min-h-[40px] px-4 py-2 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs sm:text-sm font-black shadow-lg transition-all transform active:scale-95 cursor-pointer"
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

          <ElectronicInvoicingModule
            invoices={mergedInvoices}
            customers={customers}
            inventoryItems={inventoryItems}
            currencies={currencies}
            displayCurrency={displayCurrency}
            onOpenCreateInvoice={(type) => handleOpenAddModal(type)}
            onPrintDocument={onPrintDocument}
            onShareDocument={onShareDocument}
            onSaveInvoice={onSaveInvoice}
            onBack={() => setActiveTab("ALL")}
          />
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
              onSave={() => {
                const formEl = document.getElementById("sales-invoice-form") as HTMLFormElement;
                if (formEl) formEl.requestSubmit();
              }}
              onSaveAndPrint={() => {
                const formEl = document.getElementById("sales-invoice-form") as HTMLFormElement;
                if (formEl) formEl.requestSubmit();
              }}
              onSaveAndNew={() => {
                const formEl = document.getElementById("sales-invoice-form") as HTMLFormElement;
                if (formEl) formEl.requestSubmit();
              }}
              hasUnsavedChanges={Boolean(invItems.length > 0 || invNotes.trim() !== "")}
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
                    onChange={(e) => setInvCurrency(e.target.value as CurrencyCode)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono transition-colors"
                  >
                    {currencies.map((c) => (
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
                        setShowQuickAddItem(true);
                      }}
                      className="min-h-[40px] px-3 py-1 text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1 bg-blue-950/50 hover:bg-blue-900/60 rounded-lg border border-blue-800/40 whitespace-nowrap transition-colors"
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
                                  setShowQuickAddItem(true);
                                }}
                                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 bg-blue-950/60 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-800/50 rounded-lg text-xs transition-all shrink-0 self-end sm:self-center"
                                title="إضافة صنف جديد لم يكن مسجلاً (+)"
                              >
                                <Plus className="w-3.5 h-3.5" />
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
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-4 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  onClick={() => setShowAddInvoiceModal(false)}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:text-white hover:bg-[#1E3A8A]/50 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black shadow-lg flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>حفظ وترحيل الفاتورة للقيد المحاسبي</span>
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
          if (activeRowForItemAdd) {
            updateInvoiceItem(activeRowForItemAdd, "inventoryItemId", newItem.id);
            updateInvoiceItem(activeRowForItemAdd, "description", newItem.nameAr);
            updateInvoiceItem(activeRowForItemAdd, "unitPrice", newItem.sellingPrice || newItem.costPrice || 0);
          } else {
            // Append as new invoice line item
            setInvItems((prev) => [
              ...prev,
              {
                id: `item-${Date.now()}`,
                inventoryItemId: newItem.id,
                description: newItem.nameAr,
                quantity: 1,
                unitPrice: newItem.sellingPrice || newItem.costPrice || 0,
                total: newItem.sellingPrice || newItem.costPrice || 0,
                notes: newItem.code,
              },
            ]);
          }
          setActiveRowForItemAdd(null);
        }}
      />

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
              onClick={() => {
                if (managerPasscode === "1234") {
                  executeSave();
                } else {
                  setPasscodeError("❌ رمز المرور غير صحيح! يرجى إدخال رمز المدير المعتمد (1234).");
                }
              }}
              className="flex-1 min-h-[40px] px-3 py-2.5 bg-gradient-to-r from-rose-700 to-red-600 hover:from-rose-600 hover:to-red-500 text-white rounded-xl text-xs font-extrabold shadow-lg whitespace-nowrap transition-all active:scale-95"
            >
              🔓 اعتماد وتجاوز الأمان
            </button>
          </div>
        }
      >
        <div className="space-y-2 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50">
          <div className="text-[10px] text-slate-400 font-bold mb-1">الأصناف المخالفة لسياسة الهامش:</div>
          {invItems.map((item) => {
            const orig = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
            if (!orig || (item.unitPrice || 0) >= (orig.costPrice || 0)) return null;
            const itemDeficit = (orig.costPrice || 0) - (item.unitPrice || 0);
            return (
              <div key={item.id} className="flex justify-between items-center text-[11px] border-b border-[#1E3A8A]/50 last:border-0 pb-1.5 pt-1">
                <span className="text-slate-300 font-medium">{item.description || "صنف غير مسمى"}</span>
                <div className="flex items-center gap-1.5 text-right font-mono">
                  <span className="text-slate-500">التكلفة: {orig.costPrice}</span>
                  <span className="text-rose-400 font-bold">البيع: {item.unitPrice}</span>
                  <span className="text-rose-500 font-bold bg-rose-950/40 px-1 rounded">-{itemDeficit}</span>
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
