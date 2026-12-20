import React, { useState, useMemo, useCallback, useEffect } from "react";
import { BackButton } from "./common/BackButton";
import {
  Truck,
  Plus,
  Search,
  Printer,
  Calendar,
  DollarSign,
  ArrowUpRight,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Wallet,
  Building2,
  CreditCard,
  Phone,
  Filter,
  Eye,
  FileSpreadsheet,
  BadgeCheck,
  Layers,
  Package,
  Share2,
  FileDown,
  Camera,
  Scan,
  Sparkles,
  Loader2,
  UploadCloud,
} from "lucide-react";
import { exportInvoiceToPdf } from "../services/pdfExporter";
import { supabase } from "../lib/supabaseClient";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CurrencyCode,
  CurrencyInfo,
  Invoice,
  InvoiceItem,
  InvoicePaymentMethod,
  InvoiceType,
  Vendor,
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
import { QuickAddVendorModal, QuickAddItemModal } from "./QuickAddModals";
import { ColumnCustomizer, useColumnVisibility, ColumnDef } from "./ColumnCustomizer";
import { Combobox, ComboboxOption } from "./Combobox";
import { ProcurementCyclePanel, ProcurementSection } from "./procurement/ProcurementCyclePanel";
import { PurchaseOrderRecord } from "../services/procurementService";
import { getUserDefaultBranchId } from "../services/branchAccountingService";
import {
  CameraInvoiceScannerModal,
  compressInvoiceImageToDataUrl,
  type ScannedInvoiceDraft,
} from "./common/CameraInvoiceScannerModal";
import { convertToBaseUnit, formatStockDistribution } from "../utils/unitConversion";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";
import { useActiveBranch } from "../hooks/useActiveBranch";

interface PurchasesAndReturnsViewProps {
  invoices: Invoice[];
  vendors: Vendor[];
  accounts: Account[];
  cashVaults: CashVaultItem[];
  bankAccounts: BankAccountItem[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  inventoryItems?: InventoryItem[];
  onSaveInvoice: (invoice: Invoice) => void;
  onAddVendor?: (vendor: Vendor) => void;
  onAddInventoryItem?: (item: InventoryItem) => void;
  onPrintDocument: (docType: "INVOICE", data: any) => void;
  onShareDocument?: (data: any) => void;
}

export const PurchasesAndReturnsView: React.FC<PurchasesAndReturnsViewProps> = ({
  invoices = [],
  vendors = [],
  accounts = [],
  cashVaults = [],
  bankAccounts = [],
  currencies = [],
  displayCurrency,
  inventoryItems = [],
  onSaveInvoice,
  onAddVendor,
  onAddInventoryItem,
  onPrintDocument,
  onShareDocument,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const { activeBranchId, isHQ, refreshTick } = useActiveBranch();
  const [fallbackMainBranchId, setFallbackMainBranchId] = useState<string>("");
  const [cloudPurchaseInvoices, setCloudPurchaseInvoices] = useState<Invoice[]>([]);
  const [activeTab, setActiveTab] = useState<
    "ALL" | "PURCHASES" | "RETURNS" | "EXPENSES" | "PURCHASE_REQUESTS" | "PURCHASE_ORDERS" | "GOODS_RECEIPTS"
  >("ALL");
  const isProcurementCycleTab =
    activeTab === "PURCHASE_REQUESTS" || activeTab === "PURCHASE_ORDERS" || activeTab === "GOODS_RECEIPTS";

  const PURCHASES_COLUMNS: ColumnDef[] = [
    { id: "invoiceNumber", label: "رقم الفاتورة / المستند", locked: true },
    { id: "type", label: "النوع" },
    { id: "vendorName", label: "المورد" },
    { id: "date", label: "التاريخ" },
    { id: "totalAmount", label: "إجمالي الفاتورة" },
    { id: "purchaseExpenseAmount", label: "مصاريف الشحن والتوريد" },
    { id: "paidAmount", label: "المسدد للمورد" },
    { id: "remainingAmount", label: "المتبقي (الذمة)" },
    { id: "paymentMethod", label: "وسيلة الدفع" },
    { id: "status", label: "الحالة" },
    { id: "actions", label: "إجراءات", locked: true },
  ];
  const { visibleColumns: purVis, updateVisibility: updatePurVis, isVisible: isPurVis } = useColumnVisibility("purchases_and_returns_list", PURCHASES_COLUMNS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVendorFilter, setSelectedVendorFilter] = useState("ALL");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("ALL");
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState("ALL");
  const [showAddPurchaseModal, setShowAddPurchaseModal] = useState(false);
  const [selectedPurchaseDetails, setSelectedPurchaseDetails] = useState<Invoice | null>(null);
  const [showQuickAddVendor, setShowQuickAddVendor] = useState(false);
  const [showQuickAddItem, setShowQuickAddItem] = useState(false);
  const [activeRowForItemAdd, setActiveRowForItemAdd] = useState<string | null>(null);
  const [isSavingPurchase, setIsSavingPurchase] = useState(false);
  const [purchaseSaveError, setPurchaseSaveError] = useState<string | null>(null);

  // Prepare Options for Searchable Selects
  const vendorOptions: ComboboxOption[] = useMemo(() => {
    return vendors.map(v => ({
      id: v.id,
      label: v.nameAr,
      secondaryLabel: v.phone
    }));
  }, [vendors]);

  const inventoryOptions: ComboboxOption[] = useMemo(() => {
    return inventoryItems.map(inv => ({
      id: inv.id,
      label: inv.nameAr,
      secondaryLabel: `${inv.code} | تكلفة: ${inv.costPrice.toLocaleString()}`
    }));
  }, [inventoryItems]);

  // New Purchase Form State
  const [purType, setPurType] = useState<"PURCHASE" | "PURCHASE_RETURN">("PURCHASE");
  const [purVendorId, setPurVendorId] = useState(vendors[0]?.id || "");
  const [purOriginalNumber, setPurOriginalNumber] = useState("");
  const [purReturnReason, setPurReturnReason] = useState("عدم مطابقة للمواصفات / تالف أثناء الشحن");
  const [purDate, setPurDate] = useState(new Date().toISOString().split("T")[0]);
  const [purDueDate, setPurDueDate] = useState(
    new Date(Date.now() + 45 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );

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

  const baseYerCode: CurrencyCode = displayCurrency === "YER_ADEN" ? "YER_ADEN" : "YER_SANAA";

  const getCurrencyToYerRate = useCallback(
    (code: CurrencyCode): number => {
      if (isYerCurrency(code)) return 1;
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
    [availableCurrencies, baseYerCode, isYerCurrency]
  );

  const [purCurrency, setPurCurrency] = useState<CurrencyCode>(displayCurrency || "YER_SANAA");
  const [purExchangeRate, setPurExchangeRate] = useState<number>(() =>
    getCurrencyToYerRate(displayCurrency || "YER_SANAA")
  );

  useEffect(() => {
    setPurExchangeRate(getCurrencyToYerRate(purCurrency));
  }, [purCurrency, getCurrencyToYerRate]);

  const convertAmountToPurchaseCurrency = useCallback(
    (amount: number, sourceCurrency?: CurrencyCode, overrideRate?: number, targetCurrency?: CurrencyCode): number => {
      const target = targetCurrency || purCurrency;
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
    [purCurrency, getCurrencyToYerRate, isYerCurrency]
  );

  const getActiveCurrencySymbol = useCallback(
    (code: CurrencyCode = purCurrency) => {
      const matched = availableCurrencies.find((c) => c.code === code);
      if (matched?.symbol) return matched.symbol;
      if (code === "SAR") return "ر.س";
      if (code === "USD") return "$";
      if (code === "EUR") return "€";
      return "ر.ي";
    },
    [availableCurrencies, purCurrency]
  );

  const [purTaxRate, setPurTaxRate] = useState<number>(0);
  const [purDiscount, setPurDiscount] = useState<number>(0);
  const [purPurchaseExpense, setPurPurchaseExpense] = useState<number>(0);
  const [purPaymentMethod, setPurPaymentMethod] = useState<InvoicePaymentMethod>("BANK_TRANSFER");
  const [purWalletName, setPurWalletName] = useState("محفظة جوالي");
  const [purWalletNumber, setPurWalletNumber] = useState("");
  const [purWalletEmail, setPurWalletEmail] = useState("");
  const [purPaidAmount, setPurPaidAmount] = useState<number>(0);
  const [isManualPaidOverride, setIsManualPaidOverride] = useState<boolean>(false);
  const [purPaymentAccountId, setPurPaymentAccountId] = useState<string>(
    bankAccounts[0]?.glAccountId || "110201"
  );
  const [purNotes, setPurNotes] = useState("");
  const [purTerms, setPurTerms] = useState("اعتماد سداد بعد الفحص والاستلام بالمستودع");
  const [purAttachments, setPurAttachments] = useState<string[]>([]);

  const paymentInstrumentOptions = useMemo(
    () => getPaymentInstrumentAccounts(accounts, cashVaults, bankAccounts),
    [accounts, cashVaults, bankAccounts]
  );

  // OCR Camera & Processing States
  const [isOcrScanning, setIsOcrScanning] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrSuccess, setOcrSuccess] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [showOcrPanel, setShowOcrPanel] = useState(false);
  const [showCameraScannerModal, setShowCameraScannerModal] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

  const startCamera = async () => {
    try {
      setOcrError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false
      });
      setCameraStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setIsCameraActive(true);
    } catch (err: any) {
      console.error("Camera access error:", err);
      setOcrError("تعذر الوصول إلى الكاميرا. يرجى التحقق من الصلاحيات أو رفع ملف صورة بدلاً من ذلك.");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
  };

  const captureAndScan = async () => {
    if (!videoRef.current) return;
    try {
      setIsOcrScanning(true);
      setOcrError(null);
      setOcrSuccess(null);

      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth || 640;
      canvas.height = videoRef.current.videoHeight || 480;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg");
        stopCamera();
        await processOcrImage(dataUrl, "image/jpeg");
      }
    } catch (err: any) {
      console.error("Capture error:", err);
      setOcrError("فشل التقاط الصورة من الكاميرا: " + err.message);
      setIsOcrScanning(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsOcrScanning(true);
    setOcrError(null);
    setOcrSuccess(null);

    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      await processOcrImage(dataUrl, file.type);
    };
    reader.onerror = () => {
      setOcrError("فشل قراءة الملف المرفوع.");
      setIsOcrScanning(false);
    };
    reader.readAsDataURL(file);
  };

  const processOcrImage = async (imageBase64: string, mimeType: string) => {
    try {
      const compressedBase64 = await compressInvoiceImageToDataUrl(imageBase64, 1280, 0.82);
      const res = await fetch("/api/store-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "parse-invoice",
          imageBase64: compressedBase64,
          mimeType,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "فشل الخادم في معالجة الفاتورة.");
      }

      if (data.success && data.invoice) {
        const inv = data.invoice;

        if (inv.invoiceNumber) setPurOriginalNumber(inv.invoiceNumber);
        if (inv.date) setPurDate(inv.date);
        if (inv.dueDate) setPurDueDate(inv.dueDate);
        if (inv.taxRate !== undefined) setPurTaxRate(inv.taxRate);
        if (inv.discount !== undefined) setPurDiscount(inv.discount);

        if (inv.vendorName) {
          const cleanVendor = String(inv.vendorName).toLowerCase();
          const matchedVendor = vendors.find((v) => {
            const vLabel = (v.nameAr || v.name || "").toLowerCase();
            return vLabel && (vLabel.includes(cleanVendor) || cleanVendor.includes(vLabel));
          });
          if (matchedVendor) {
            setPurVendorId(matchedVendor.id);
            setOcrSuccess(
              `تم التعرف على الفاتورة بنجاح ومطابقة المورد: ${matchedVendor.nameAr || matchedVendor.name}`
            );
          } else {
            setOcrSuccess(
              `تم التعرف على الفاتورة بنجاح. المورد المستخرج: "${inv.vendorName}" (يرجى مراجعته وتأكيده).`
            );
          }
        } else {
          setOcrSuccess("تم استخراج بيانات الفاتورة بنجاح تلقائياً!");
        }

        if (inv.currency) {
          const matchedCurrency = currencies.find((c) => c.code === inv.currency);
          if (matchedCurrency) {
            setPurCurrency(matchedCurrency.code);
          }
        }

        if (inv.notes) {
          setPurNotes((prev) =>
            prev ? `${prev}\n[OCR]: ${inv.notes}` : `[OCR]: ${inv.notes}`
          );
        }

        if (Array.isArray(inv.items) && inv.items.length > 0) {
          const mappedItems = inv.items.map((item: any, index: number) => ({
            id: `item-ocr-${Date.now()}-${index}`,
            description: item.description || "صنف مستورد تلقائياً عبر OCR",
            quantity: Number(item.quantity) || 1,
            unitPrice: Number(item.unitPrice) || 0,
            taxPercent: Number(item.taxPercent) || inv.taxRate || 0,
            discount: Number(item.discount) || 0,
            total:
              Number(item.total) ||
              (Number(item.quantity) || 1) * (Number(item.unitPrice) || 0),
          }));
          setPurItems(mappedItems);
        }

        setShowOcrPanel(false);
      } else {
        throw new Error(data?.error || "تنسيق استجابة غير صالح من قارئ الفواتير.");
      }
    } catch (err: any) {
      console.error("OCR API error:", err);
      setOcrError("فشل استخراج البيانات: " + (err.message || "خطأ غير معروف"));
    } finally {
      setIsOcrScanning(false);
    }
  };

  const handleApplyScannedToForm = (draft: ScannedInvoiceDraft) => {
    setPurType("PURCHASE");
    if (draft.vendorId) setPurVendorId(draft.vendorId);
    if (draft.invoiceNumber) setPurOriginalNumber(draft.invoiceNumber);
    if (draft.date) setPurDate(draft.date);
    setPurNotes(
      draft.notes
        ? `[قراءة بالكاميرا]: ${draft.notes}`
        : `فاتورة مورد مقروءة بالكاميرا (${draft.vendorName})`
    );
    const mapped: InvoiceItem[] = draft.items.map((it, idx) => {
      const qty = Number(it.quantity) || 1;
      const price = Number(it.unitPrice) || 0;
      const matchedInv = inventoryItems?.find(
        (inv) => inv.nameAr === it.description || inv.name === it.description
      );
      const baseUnit = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || "حبة";
      return {
        id: `item-cam-${Date.now()}-${idx}`,
        description: it.description,
        inventoryItemId: matchedInv?.id,
        selectedUnit: baseUnit,
        unitConversionFactor: 1,
        baseUnitQuantity: convertToBaseUnit(qty, baseUnit, baseUnit, 1),
        unitHierarchyBreakdown: `${qty} ${baseUnit}`,
        quantity: qty,
        unitPrice: price,
        taxPercent: 0,
        discount: 0,
        total: Number(it.total) || qty * price,
      };
    });
    setPurItems(mapped);
    const totalSum = mapped.reduce((s, x) => s + x.total, 0);
    setIsManualPaidOverride(true);
    setPurPaidAmount(0);
    setPurPaymentMethod("CREDIT");
    setOcrSuccess(
      `تم تعبئة الفاتورة المستخرجة (${mapped.length} صنف بإجمالي ${totalSum.toLocaleString()})`
    );
    setShowAddPurchaseModal(true);
  };

  const handleSaveScannedPurchaseInvoice = (draft: ScannedInvoiceDraft) => {
    const ven =
      vendors.find((v) => v.id === draft.vendorId) ||
      vendors.find((v) =>
        (v.nameAr || v.name || "").toLowerCase().includes(draft.vendorName.toLowerCase())
      );
    const nextNum =
      draft.invoiceNumber.trim() ||
      `BILL-PUR-${new Date().getFullYear()}-${(purchasesAndReturns.length + 1)
        .toString()
        .padStart(4, "0")}`;
    const mappedItems: InvoiceItem[] = draft.items.map((it, idx) => {
      const qty = Number(it.quantity) || 1;
      const price = Number(it.unitPrice) || 0;
      const matchedInv = inventoryItems?.find(
        (inv) => inv.nameAr === it.description || inv.name === it.description
      );
      const baseUnit = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || "حبة";
      return {
        id: `item-cam-${Date.now()}-${idx}`,
        description: it.description,
        inventoryItemId: matchedInv?.id,
        selectedUnit: baseUnit,
        unitConversionFactor: 1,
        baseUnitQuantity: convertToBaseUnit(qty, baseUnit, baseUnit, 1),
        unitHierarchyBreakdown: `${qty} ${baseUnit}`,
        quantity: qty,
        billingQuantity: qty,
        unitPrice: price,
        taxPercent: 0,
        discount: 0,
        total: Number(it.total) || qty * price,
      };
    });
    const subtotal = mappedItems.reduce((s, it) => s + it.total, 0);

    const newInvoice: Invoice = {
      id: `bill-${Date.now()}`,
      invoiceNumber: nextNum,
      type: "PURCHASE",
      date: draft.date || new Date().toISOString().split("T")[0],
      dueDate: draft.date || new Date().toISOString().split("T")[0],
      branchId: activeBranchId || fallbackMainBranchId || getUserDefaultBranchId(),
      partyId: ven?.id,
      partyName: ven?.nameAr || ven?.name || draft.vendorName || "مورد عام",
      vendorId: ven?.id,
      vendorName: ven?.nameAr || ven?.name || draft.vendorName || "مورد عام",
      currency: baseYerCode,
      documentCurrency: displayCurrency,
      exchangeRate: getCurrencyToYerRate(displayCurrency),
      items: mappedItems,
      subtotal,
      discountTotal: 0,
      discountAmount: 0,
      taxTotal: 0,
      taxAmount: 0,
      taxRate: 0,
      purchaseExpenseAmount: 0,
      grandTotal: subtotal,
      totalAmount: subtotal,
      paidAmount: 0,
      remainingAmount: subtotal,
      paymentMethod: "CREDIT",
      paymentAccountId: bankAccounts[0]?.glAccountId || "110201",
      originalInvoiceNumber: draft.invoiceNumber || undefined,
      status: "PENDING",
      paymentTerms: "فاتورة مشتريات مستخرجة بالكاميرا الذكية",
      notes: draft.notes || "تم الاستخراج والحفظ عبر الكاميرا الذكية",
      qrCodeData: generateZatcaQr(
        "مجموعة بن زياد التجارية المتحدة",
        "300000000000003",
        new Date().toISOString(),
        subtotal.toString(),
        "0"
      ),
    };

    onSaveInvoice(newInvoice);
  };

  // Items in form
  const [purItems, setPurItems] = useState<InvoiceItem[]>([
    {
      id: "item-p1",
      description: "توريد بضائع ومعدات من المورد",
      selectedUnit: "حبة",
      unitConversionFactor: 1,
      baseUnitQuantity: 1,
      quantity: 1,
      unitPrice: 1500,
      taxPercent: 0,
      discount: 0,
      total: 1500,
    },
  ]);

  // Calculations (in active invoice currency + Base YER)
  const purSubtotal = purItems.reduce((sum, item) => sum + item.total, 0);
  const purTaxAmount = Math.round(((purSubtotal * (purTaxRate || 0)) / 100) * 100) / 100;
  const rawGrandTotal = purSubtotal + purTaxAmount - (purDiscount || 0) + (Number(purPurchaseExpense) || 0);
  const purGrandTotal = Math.max(0, Math.round(rawGrandTotal * 100) / 100);
  const purRemainingAmount = Math.max(0, Math.round((purGrandTotal - (Number(purPaidAmount) || 0)) * 100) / 100);

  const effectiveRateToYer = isYerCurrency(purCurrency) ? 1 : (Number(purExchangeRate) || 1);
  const toBaseYer = useCallback(
    (amount: number) => Math.round((Number(amount) || 0) * effectiveRateToYer * 100) / 100,
    [effectiveRateToYer]
  );

  const purSubtotalYER = toBaseYer(purSubtotal);
  const purTaxAmountYER = toBaseYer(purTaxAmount);
  const purDiscountYER = toBaseYer(purDiscount || 0);
  const purExpenseYER = toBaseYer(Number(purPurchaseExpense) || 0);
  const purGrandTotalYER = toBaseYer(purGrandTotal);
  const purPaidAmountYER = toBaseYer(Number(purPaidAmount) || 0);
  const purRemainingAmountYER = Math.max(0, Math.round((purGrandTotalYER - purPaidAmountYER) * 100) / 100);

  useEffect(() => {
    if (purPaymentMethod === "CREDIT") {
      setPurPaidAmount(0);
    } else if (!isManualPaidOverride && purType === "PURCHASE") {
      setPurPaidAmount(purGrandTotal);
    }
  }, [purGrandTotal, purPaymentMethod, isManualPaidOverride, purType]);

  const formatItemStockDistribution = useCallback((invItem: InventoryItem): string => {
    const baseUnit = invItem.unitHierarchy?.baseUnit || invItem.unit || "حبة";
    const qty = Number(invItem.quantityOnHand) || 0;
    const levels = invItem.unitHierarchy?.levels || [];
    const largest = [...levels].sort((a, b) => (b.cumulativeFactor || 1) - (a.cumulativeFactor || 1))[0];
    if (largest && (largest.cumulativeFactor || 1) > 1) {
      const factor = largest.cumulativeFactor;
      const dist = formatStockDistribution(qty, factor, baseUnit, largest.unitName);
      const largeUnits = Math.floor(qty / factor);
      if (qty <= 0) return `0 ${largest.unitName} و 0 ${baseUnit}`;
      if (largeUnits === 0) {
        return `0 ${largest.unitName} ${dist}`.trim();
      }
      return dist;
    }
    return `${qty} ${baseUnit}`;
  }, []);

  const getBaseUnitCostYER = useCallback(
    (unitPriceInInvoiceCurr: number, factor: number = 1): number => {
      const safeFactor = factor > 0 ? factor : 1;
      const priceInYer = (Number(unitPriceInInvoiceCurr) || 0) * effectiveRateToYer;
      return Math.round((priceInYer / safeFactor) * 100) / 100;
    },
    [effectiveRateToYer]
  );

  const handleCurrencyChange = (newCurrency: CurrencyCode) => {
    const oldRate = purExchangeRate > 0 ? purExchangeRate : getCurrencyToYerRate(purCurrency);
    const newRate = getCurrencyToYerRate(newCurrency);
    const factor = newRate > 0 ? oldRate / newRate : 1;
    const roundCurr = (val: number) =>
      isYerCurrency(newCurrency) ? Math.round(val) : Math.round(val * 100) / 100;

    setPurCurrency(newCurrency);
    setPurExchangeRate(newRate);

    if (factor !== 1 && purItems.length > 0) {
      setPurItems((prev) =>
        prev.map((it) => {
          const newUnitPrice = roundCurr((Number(it.unitPrice) || 0) * factor);
          return {
            ...it,
            unitPrice: newUnitPrice,
            total: roundCurr((Number(it.quantity) || 0) * newUnitPrice),
          };
        })
      );
      setPurDiscount((prev) => roundCurr((prev || 0) * factor));
      setPurPurchaseExpense((prev) => roundCurr((prev || 0) * factor));
      setPurPaidAmount((prev) => roundCurr((prev || 0) * factor));
    }
  };

  const handleSetPaidQuick = (type: "FULL" | "ZERO" | "HALF") => {
    if (type === "FULL") {
      setIsManualPaidOverride(false);
      setPurPaidAmount(purGrandTotal);
    }
    if (type === "ZERO") {
      setIsManualPaidOverride(true);
      setPurPaidAmount(0);
    }
    if (type === "HALF") {
      setIsManualPaidOverride(true);
      setPurPaidAmount(Math.round((purGrandTotal / 2) * 100) / 100);
    }
  };

  const handleOpenAddModal = (presetType: "PURCHASE" | "PURCHASE_RETURN" = "PURCHASE") => {
    setPurType(presetType);
    const defaultCurrency = displayCurrency || "YER_SANAA";
    setPurCurrency(defaultCurrency);
    setPurExchangeRate(getCurrencyToYerRate(defaultCurrency));
    setPurItems([
      {
        id: `item-${Date.now()}`,
        description: presetType === "PURCHASE" ? "توريد بضائع ومواد للمخازن" : "إرجاع بضائع غير مطابقة للمورد",
        selectedUnit: "حبة",
        unitConversionFactor: 1,
        baseUnitQuantity: 1,
        quantity: 1,
        unitPrice: 1500,
        taxPercent: 0,
        discount: 0,
        total: 1500,
      },
    ]);
    setPurPurchaseExpense(0);
    setPurDiscount(0);
    setPurTaxRate(0);
    setPurAttachments([]);
    setIsManualPaidOverride(presetType !== "PURCHASE");
    setPurPaidAmount(presetType === "PURCHASE" ? 1500 : 0);
    setPurPaymentMethod(presetType === "PURCHASE" ? "BANK_TRANSFER" : "CREDIT");
    setPurPaymentAccountId(presetType === "PURCHASE" ? (bankAccounts[0]?.glAccountId || "110201") : "210101");
    setShowAddPurchaseModal(true);
  };

  const handleCloseModal = () => {
    stopCamera();
    setShowOcrPanel(false);
    setOcrError(null);
    setOcrSuccess(null);
    setShowAddPurchaseModal(false);
  };

  const addPurchaseItem = () => {
    setPurItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}`,
        description: "",
        selectedUnit: "حبة",
        unitConversionFactor: 1,
        baseUnitQuantity: 1,
        quantity: 1,
        unitPrice: 0,
        taxPercent: 0,
        discount: 0,
        total: 0,
      },
    ]);
  };

  const updatePurchaseItem = (id: string, field: keyof InvoiceItem, val: any) => {
    setPurItems((prev) =>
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

            const rawLastBuy =
              (matchedInv as any).last_purchase_price ??
              matchedInv.purchasePrice ??
              (matchedInv as any).cost_price ??
              matchedInv.costPrice ??
              0;
            const convertedPrice = convertAmountToPurchaseCurrency(
              Number(rawLastBuy) || 0,
              matchedInv.currency,
              purExchangeRate,
              purCurrency
            );
            updated.unitPrice = convertedPrice;
            updated.total = Math.round(qty * convertedPrice * 100) / 100;
          } else {
            updated.selectedUnit = "حبة";
            updated.unitConversionFactor = 1;
            updated.baseUnitQuantity = Number(updated.quantity) || 1;
            updated.unitHierarchyBreakdown = undefined;
          }
        }

        if (field === "selectedUnit") {
          if (matchedInv?.unitHierarchy?.levels && matchedInv.unitHierarchy.levels.length > 0) {
            const lvl = matchedInv.unitHierarchy.levels.find((l) => l.unitName === val);
            const factor = lvl?.cumulativeFactor || 1;
            updated.selectedUnit = val;
            updated.unitConversionFactor = factor;
            const qty = Number(updated.quantity) || 0;
            const baseUnitName = matchedInv.unitHierarchy.baseUnit || matchedInv.unit || "حبة";
            updated.baseUnitQuantity = convertToBaseUnit(qty, val, baseUnitName, factor);
            updated.unitHierarchyBreakdown =
              factor > 1 ? `${qty} ${val} = ${updated.baseUnitQuantity} ${baseUnitName}` : `${qty} ${baseUnitName}`;

            const levelPurPrice = (lvl as any)?.defaultPurchasePrice ?? (lvl as any)?.purchasePrice;
            const basePurPrice =
              (matchedInv as any).last_purchase_price ??
              matchedInv.purchasePrice ??
              (matchedInv as any).cost_price ??
              matchedInv.costPrice ??
              0;
            const targetPriceInItemCurr =
              levelPurPrice && levelPurPrice > 0 ? Number(levelPurPrice) : Number(basePurPrice) * factor;
            updated.unitPrice = convertAmountToPurchaseCurrency(
              targetPriceInItemCurr,
              matchedInv.currency,
              purExchangeRate,
              purCurrency
            );
          } else {
            updated.selectedUnit = val;
            updated.unitConversionFactor = 1;
            updated.baseUnitQuantity = Number(updated.quantity) || 0;
          }
        }

        if (field === "quantity" || field === "unitPrice" || field === "selectedUnit") {
          const qty = field === "quantity" ? Number(val) : (Number(updated.quantity) || 0);
          const price = field === "unitPrice" ? Number(val) : (Number(updated.unitPrice) || 0);
          updated.total = Math.round(qty * price * 100) / 100;

          const factor = updated.unitConversionFactor || 1;
          const baseUnitName = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || updated.selectedUnit || "حبة";
          const currentUnit = updated.selectedUnit || baseUnitName;
          updated.baseUnitQuantity = convertToBaseUnit(qty, currentUnit, baseUnitName, factor);
          if (matchedInv) {
            updated.unitHierarchyBreakdown =
              factor > 1 ? `${qty} ${currentUnit} = ${updated.baseUnitQuantity} ${baseUnitName}` : `${qty} ${baseUnitName}`;
          }
        }

        return updated;
      })
    );
  };

  const removePurchaseItem = (id: string) => {
    if (purItems.length <= 1) return;
    setPurItems((prev) => prev.filter((i) => i.id !== id));
  };

  useEffect(() => {
    let mounted = true;
    const loadBranchAndPurchases = async () => {
      let activeSlug = "medo-tech";
      try {
        activeSlug = (localStorage.getItem("medo_active_tenant_slug") || "medo-tech")
          .trim()
          .toLowerCase();
      } catch {
        activeSlug = "medo-tech";
      }

      try {
        const { data: branchRows, error: branchErr } = await supabase
          .from("branches")
          .select("id, branch_name, branch_code")
          .eq("tenant_slug", activeSlug)
          .eq("is_active", true);

        const safeBranches = !branchErr && Array.isArray(branchRows) ? branchRows : [];
        if (mounted && safeBranches.length > 0) {
          const mainRow =
            safeBranches.find(
              (b: any) =>
                /^(main|hq|001)$/i.test(String(b.branch_code || "").trim()) ||
                String(b.branch_name || "").includes("الرئيسي")
            ) || safeBranches[0];
          if (mainRow?.id) {
            setFallbackMainBranchId(String(mainRow.id));
          }
        }
      } catch {
        // الحماية من الانهيار عند جلب الفرع الاحتياطي
      }

      try {
        let query = supabase
          .from("invoices")
          .select("*")
          .eq("tenant_slug", activeSlug);

        if ((!isHQ && activeBranchId) || (isHQ && activeBranchId)) {
          query = query.eq("branch_id", activeBranchId);
        }

        const { data, error } = await query.order("created_at", { ascending: false });
        if (!mounted) return;
        if (error) {
          setCloudPurchaseInvoices([]);
          return;
        }
        const safeRows = Array.isArray(data) ? data : [];
        const mappedCloud: Invoice[] = safeRows
          .filter((row: any) => {
            const t = String(row.type || row.invoice_type || "").toUpperCase();
            const num = String(row.invoice_number || "").toUpperCase();
            return (
              t === "PURCHASE" ||
              t === "PURCHASE_RETURN" ||
              num.startsWith("PUR-") ||
              num.startsWith("BILL-") ||
              num.startsWith("PRET-")
            );
          })
          .map((dbInv: any) => ({
            id: String(dbInv.id || `bill-${dbInv.invoice_number}`),
            invoiceNumber: dbInv.invoice_number || "PUR-CLOUD",
            type:
              String(dbInv.type || dbInv.invoice_type || "").toUpperCase() === "PURCHASE_RETURN" ||
              String(dbInv.invoice_number || "").startsWith("PRET-")
                ? "PURCHASE_RETURN"
                : "PURCHASE",
            date:
              dbInv.date ||
              dbInv.created_at?.split("T")[0] ||
              new Date().toISOString().split("T")[0],
            dueDate: dbInv.due_date || undefined,
            branchId: dbInv.branch_id || undefined,
            vendorId: dbInv.vendor_id || undefined,
            partyId: dbInv.vendor_id || undefined,
            partyName: dbInv.customer_name || "مورد تجاري",
            vendorName: dbInv.customer_name || "مورد تجاري",
            currency: (dbInv.currency || displayCurrency || "YER_SANAA") as CurrencyCode,
            exchangeRate: 1,
            items: [],
            subtotal: Number(dbInv.total_amount) || 0,
            discountTotal: 0,
            discountAmount: 0,
            taxTotal: 0,
            taxAmount: 0,
            taxRate: 0,
            purchaseExpenseAmount: 0,
            grandTotal: Number(dbInv.total_amount) || 0,
            totalAmount: Number(dbInv.total_amount) || 0,
            paidAmount: Number(dbInv.paid_amount) || 0,
            remainingAmount: Number(dbInv.remaining_amount) || 0,
            paymentMethod: (dbInv.payment_method?.toUpperCase() || "CASH") as InvoicePaymentMethod,
            status: (dbInv.status?.toUpperCase() || "PAID") as any,
            notes: dbInv.notes || "",
          }));

        setCloudPurchaseInvoices(mappedCloud);
      } catch {
        if (mounted) setCloudPurchaseInvoices([]);
      }
    };

    void loadBranchAndPurchases();
    return () => {
      mounted = false;
    };
  }, [activeBranchId, isHQ, displayCurrency, refreshTick]);

  // Filter purchases & returns (combining local + cloud with active branch isolation)
  const mergedPurchasesList = useMemo(() => {
    const map = new Map<string, Invoice>();
    const safeLocal = Array.isArray(invoices) ? invoices : [];
    const safeCloud = Array.isArray(cloudPurchaseInvoices) ? cloudPurchaseInvoices : [];
    for (const inv of safeLocal) {
      const key = inv.invoiceNumber || inv.id;
      if (key) map.set(key, inv);
    }
    for (const inv of safeCloud) {
      const key = inv.invoiceNumber || inv.id;
      if (key && !map.has(key)) map.set(key, inv);
    }
    return Array.from(map.values());
  }, [invoices, cloudPurchaseInvoices]);

  const purchasesAndReturns = mergedPurchasesList.filter((inv) => {
    if (inv.type !== "PURCHASE" && inv.type !== "PURCHASE_RETURN") return false;
    if (((!isHQ && activeBranchId) || (isHQ && activeBranchId)) && inv.branchId && inv.branchId !== activeBranchId) {
      return false;
    }
    return true;
  });

  const filteredPurchases = purchasesAndReturns.filter((inv) => {
    if (activeTab === "PURCHASES" && inv.type !== "PURCHASE") return false;
    if (activeTab === "RETURNS" && inv.type !== "PURCHASE_RETURN") return false;
    if (activeTab === "EXPENSES" && (!inv.purchaseExpenseAmount || inv.purchaseExpenseAmount <= 0)) return false;

    if (selectedVendorFilter !== "ALL" && inv.vendorId !== selectedVendorFilter && inv.partyId !== selectedVendorFilter) {
      return false;
    }

    if (selectedStatusFilter !== "ALL" && inv.status !== selectedStatusFilter) {
      return false;
    }

    if (selectedPaymentFilter !== "ALL" && inv.paymentMethod !== selectedPaymentFilter) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const numMatch = inv.invoiceNumber?.toLowerCase().includes(q);
      const nameMatch = (inv.vendorName || inv.partyName || "").toLowerCase().includes(q);
      const notesMatch = (inv.notes || "").toLowerCase().includes(q);
      return numMatch || nameMatch || notesMatch;
    }

    return true;
  });

  // KPIs
  const totalGrossPurchases = purchasesAndReturns
    .filter((i) => i.type === "PURCHASE")
    .reduce((sum, i) => sum + (i.totalAmount || 0), 0);

  const totalPurchaseReturns = purchasesAndReturns
    .filter((i) => i.type === "PURCHASE_RETURN")
    .reduce((sum, i) => sum + (i.totalAmount || 0), 0);

  const totalNetPurchases = totalGrossPurchases - totalPurchaseReturns;

  const totalPaidToVendors = purchasesAndReturns.reduce((sum, i) => {
    const paid = i.paidAmount || (i.status === "PAID" ? i.totalAmount : 0);
    return sum + (i.type === "PURCHASE" ? paid : -paid);
  }, 0);

  const totalPayables = purchasesAndReturns.reduce((sum, i) => {
    const rem = i.remainingAmount !== undefined ? i.remainingAmount : (i.status === "PAID" ? 0 : i.totalAmount);
    return sum + (i.type === "PURCHASE" ? rem : 0);
  }, 0);

  const totalShippingExpenses = purchasesAndReturns.reduce((sum, i) => sum + (i.purchaseExpenseAmount || 0), 0);

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setPurchaseSaveError(null);
    const ven = vendors.find((v) => v.id === purVendorId) || vendors[0];
    const prefix = purType === "PURCHASE" ? "BILL-PUR" : "RET-PUR";
    const nextNum = `${prefix}-${new Date().getFullYear()}-${(purchasesAndReturns.length + 1).toString().padStart(4, "0")}`;

    const normalizedItems: InvoiceItem[] = purItems.map((item) => {
      const matchedInv = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
      const baseUnit = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || item.selectedUnit || "حبة";
      const factor = item.unitConversionFactor || 1;
      const qty = Number(item.quantity) || 1;
      const selectedUnit = item.selectedUnit || baseUnit;
      const baseQty = convertToBaseUnit(qty, selectedUnit, baseUnit, factor);
      const lineTotalInCurrency = Number(item.total) || qty * (Number(item.unitPrice) || 0);
      const lineTotalInYER = toBaseYer(lineTotalInCurrency);
      const baseUnitCostYER = baseQty > 0 ? Math.round((lineTotalInYER / baseQty) * 100) / 100 : 0;

      return {
        ...item,
        selectedUnit,
        unitConversionFactor: factor,
        billingQuantity: qty,
        baseUnitQuantity: baseQty,
        unitHierarchyBreakdown:
          factor > 1 ? `${qty} ${selectedUnit} = ${baseQty} ${baseUnit}` : `${qty} ${baseUnit}`,
        // Normalize quantity & unitPrice to base unit in YER so App.tsx WAC & stock update accurately
        quantity: baseQty,
        unitPrice: baseUnitCostYER,
        total: lineTotalInYER,
      };
    });

    const paidValYER = purPaidAmountYER;
    const remainingValYER = Math.max(0, Math.round((purGrandTotalYER - paidValYER) * 100) / 100);

    let calculatedStatus: Invoice["status"] = "PENDING";
    if (purType === "PURCHASE_RETURN") {
      calculatedStatus = "RETURNED";
    } else if (remainingValYER === 0) {
      calculatedStatus = "PAID";
    } else if (paidValYER > 0) {
      calculatedStatus = "PARTIALLY_PAID";
    }

    const currencyMetaTag = !isYerCurrency(purCurrency)
      ? `[العملة الأصلية: ${purGrandTotal.toLocaleString()} ${purCurrency} | سعر الصرف: ${effectiveRateToYer} | المعادل بالريال: ${purGrandTotalYER.toLocaleString()} YER]`
      : "";
    const combinedNotes = [purNotes?.trim(), currencyMetaTag].filter(Boolean).join(" ");

    const newInvoice: Invoice = {
      id: `bill-${Date.now()}`,
      invoiceNumber: nextNum,
      type: purType,
      date: purDate,
      dueDate: purDueDate,
      branchId: activeBranchId || fallbackMainBranchId || getUserDefaultBranchId(),
      partyId: ven?.id,
      partyName: ven?.nameAr || "مورد تجاري",
      vendorId: ven?.id,
      vendorName: ven?.nameAr || "مورد تجاري",
      currency: baseYerCode,
      documentCurrency: purCurrency,
      exchangeRate: effectiveRateToYer,
      items: normalizedItems,
      subtotal: purSubtotalYER,
      discountTotal: purDiscountYER,
      discountAmount: purDiscountYER,
      taxTotal: purTaxAmountYER,
      taxAmount: purTaxAmountYER,
      taxRate: purTaxRate,
      purchaseExpenseAmount: purExpenseYER,
      grandTotal: purGrandTotalYER,
      totalAmount: purGrandTotalYER,
      paidAmount: paidValYER,
      remainingAmount: remainingValYER,
      paymentMethod: purPaymentMethod,
      walletName: purPaymentMethod.startsWith("WALLET") ? purWalletName : undefined,
      walletNumber: purPaymentMethod.startsWith("WALLET") ? purWalletNumber : undefined,
      walletEmail: purPaymentMethod.startsWith("WALLET") ? purWalletEmail : undefined,
      paymentAccountId: purPaymentAccountId,
      originalInvoiceNumber: purOriginalNumber || undefined,
      returnReason: purType === "PURCHASE_RETURN" ? purReturnReason : undefined,
      status: calculatedStatus,
      paymentTerms: purTerms,
      notes: combinedNotes,
      qrCodeData: generateZatcaQr(
        "مجموعة بن زياد التجارية المتحدة",
        "300000000000003",
        new Date().toISOString(),
        purGrandTotalYER.toString(),
        purTaxAmountYER.toString()
      ),
      attachments: purAttachments.length > 0 ? purAttachments : undefined,
    };

    const tenantSlug =
      (localStorage.getItem("medo_active_tenant_slug") || "medo-tech").toLowerCase().trim() || "medo-tech";
    const isOnline = typeof navigator === "undefined" || navigator.onLine !== false;

    setIsSavingPurchase(true);
    try {
      if (isOnline) {
        const effectiveBranchId =
          activeBranchId || fallbackMainBranchId || getUserDefaultBranchId(tenantSlug);
        const purchaseDbPayload: Record<string, any> = {
          tenant_slug: tenantSlug,
          branch_id: effectiveBranchId,
          invoice_number: newInvoice.invoiceNumber,
          vendor_id: ven?.id || null,
          customer_name: ven?.nameAr || "مورد تجاري",
          type: purType,
          invoice_type: purType,
          date: purDate,
          due_date: purDueDate || null,
          total_amount: purGrandTotalYER,
          paid_amount: paidValYER,
          remaining_amount: remainingValYER,
          status: calculatedStatus.toLowerCase(),
          currency: baseYerCode,
          payment_method: purPaymentMethod,
          notes: combinedNotes || null,
        };

        let { data: insertedPurInv, error: invInsertErr } = await supabase
          .from("invoices")
          .upsert(purchaseDbPayload, {
            onConflict: "tenant_slug,invoice_number",
            ignoreDuplicates: true,
          })
          .select()
          .maybeSingle();

        if (
          invInsertErr &&
          (String(invInsertErr.code || "") === "42703" ||
            String(invInsertErr.code || "") === "PGRST204" ||
            /column|schema cache/i.test(invInsertErr.message || ""))
        ) {
          const compatPayload: Record<string, any> = {
            tenant_slug: tenantSlug,
            branch_id: effectiveBranchId,
            invoice_number: newInvoice.invoiceNumber,
            date: purDate,
            due_date: purDueDate || null,
            total_amount: purGrandTotalYER,
            status: calculatedStatus.toLowerCase(),
            payment_method: purPaymentMethod,
            notes: `[${purType}] [${ven?.nameAr || "مورد تجاري"}] ${combinedNotes}`.trim(),
          };
          const retry = await supabase
            .from("invoices")
            .upsert(compatPayload, {
              onConflict: "tenant_slug,invoice_number",
              ignoreDuplicates: true,
            })
            .select()
            .maybeSingle();
          insertedPurInv = retry.data;
          invInsertErr = retry.error;
        }

        const isPurDupErr =
          invInsertErr &&
          (String(invInsertErr.code || "") === "23505" ||
            /uq_invoices_tenant_number|duplicate key/i.test(
              `${invInsertErr.message || ""} ${invInsertErr.details || ""}`
            ));

        if (isPurDupErr || (!invInsertErr && !insertedPurInv)) {
          setPurchaseSaveError(null);
          return;
        }

        if (invInsertErr) {
          console.error("خطأ الحفظ (PurchasesAndReturnsView invoice):", invInsertErr);
          setPurchaseSaveError(`فشل الحفظ: ${invInsertErr.message || "تعذر حفظ فاتورة المشتريات في قاعدة البيانات"}`);
          return;
        }

        // تحديث جدول المخزون في Supabase بالوحدة الأساسية وتكلفة الحبة/الوحدة الأساسية بالريال اليمني
        for (const normItem of normalizedItems) {
          if (!normItem.inventoryItemId) continue;
          const matchedInv = inventoryItems?.find((inv) => inv.id === normItem.inventoryItemId);
          if (!matchedInv) continue;
          const baseQty = Math.abs(Number(normItem.baseUnitQuantity) || Number(normItem.quantity) || 0);
          if (baseQty <= 0) continue;

          // قراءة أحدث رصيد فعلي من Supabase لتجنب الكتابة برصيد محلي قديم
          const { data: freshInvRow } = await supabase
            .from("inventory")
            .select("id, quantity, branch_id")
            .eq("id", matchedInv.id)
            .eq("tenant_slug", tenantSlug)
            .maybeSingle();

          const currentStock = Number(freshInvRow?.quantity ?? matchedInv.quantityOnHand ?? 0) || 0;
          // الشراء يزيد المخزون (oldQty + qty) ومرتجع الشراء ينقصه (Math.max(0, oldQty - Math.abs(qty)))
          const nextStock =
            purType === "PURCHASE"
              ? currentStock + Math.abs(baseQty)
              : Math.max(0, currentStock - Math.abs(baseQty));
          const baseUnitCostYER = Number(normItem.unitPrice) || 0;
          const nowIso = new Date().toISOString();
          const rowBranchId = freshInvRow?.branch_id ? String(freshInvRow.branch_id).trim() : "";
          const shouldFilterBranch = Boolean(effectiveBranchId && rowBranchId && rowBranchId === effectiveBranchId);

          const updatePayload: Record<string, any> = {
            quantity: nextStock,
            updated_at: nowIso,
          };
          if (purType === "PURCHASE" && baseUnitCostYER > 0) {
            updatePayload.cost_price = baseUnitCostYER;
            updatePayload.last_purchase_price = baseUnitCostYER;
          }

          let invUpdateQuery = supabase
            .from("inventory")
            .update(updatePayload)
            .eq("id", matchedInv.id)
            .eq("tenant_slug", tenantSlug);
          if (shouldFilterBranch) {
            invUpdateQuery = invUpdateQuery.eq("branch_id", effectiveBranchId);
          }
          let { error: invErr } = await invUpdateQuery;

          if (invErr && (invErr.code === "42703" || String(invErr.message || "").includes("last_purchase_price"))) {
            const fallbackPayload: Record<string, any> = {
              quantity: nextStock,
              updated_at: nowIso,
            };
            if (purType === "PURCHASE" && baseUnitCostYER > 0) {
              fallbackPayload.cost_price = baseUnitCostYER;
            }
            let fallbackQuery = supabase
              .from("inventory")
              .update(fallbackPayload)
              .eq("id", matchedInv.id)
              .eq("tenant_slug", tenantSlug);
            if (shouldFilterBranch) {
              fallbackQuery = fallbackQuery.eq("branch_id", effectiveBranchId);
            }
            const fallbackRes = await fallbackQuery;
            invErr = fallbackRes.error;
          }

          if (invErr) {
            console.error("خطأ الحفظ (PurchasesAndReturnsView inventory):", invErr);
            setPurchaseSaveError(`فشل الحفظ أثناء تحديث المخزون: ${invErr.message}`);
            return;
          }
        }
      }

      onSaveInvoice(newInvoice);

      // ✅ إرسال إشعار واتساب تلقائي لفاتورة المشتريات
      const vendorObj = vendors.find((v) => v.id === purVendorId);
      if (vendorObj && vendorObj.phone) {
        const previousBalance = vendorObj.currentBalance !== undefined ? vendorObj.currentBalance : ((vendorObj as any).balance || 0);
        const currentPaid = paidValYER;
        const currentRemaining = purGrandTotalYER - currentPaid;
        const remainingBalance = previousBalance + currentRemaining;

        supabase.functions
          .invoke("send-whatsapp", {
            body: {
              phone: vendorObj.phone,
              docType: "PURCHASE_INVOICE",
              docNumber: newInvoice?.invoiceNumber || "جديدة",
              amount: newInvoice?.totalAmount || 0,
              partyName: vendorObj.nameAr || vendorObj.name,
              paymentMethod: newInvoice?.paymentMethod === "CASH" ? "نقدي" : "آجل",
              date: newInvoice?.date,
              previousBalance: previousBalance,
              paidAmount: currentPaid,
              remainingBalance: remainingBalance,
            },
          })
          .catch((err) => console.warn("WhatsApp Notification Failed:", err));
      }

      setPurchaseSaveError(null);
      handleCloseModal();
    } catch (syncErr: any) {
      console.error("خطأ الحفظ غير المتوقع (PurchasesAndReturnsView):", syncErr);
      setPurchaseSaveError(`فشل الحفظ: ${syncErr?.message || "تعذر حفظ فاتورة المشتريات"}`);
    } finally {
      setIsSavingPurchase(false);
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
      case "WALLET_OTHER":
        return { label: walletName || "محفظة إلكترونية", icon: Wallet, color: "text-purple-400 bg-purple-500/10 border-purple-500/30" };
      case "BANK_TRANSFER":
        return { label: "حوالة مصرفية / بنك", icon: Building2, color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/30" };
      case "CHECK":
        return { label: "شيك بنكي", icon: CreditCard, color: "text-slate-300 bg-slate-700/50 border-slate-600" };
      case "CREDIT":
      default:
        return { label: "آجل (ذمم دائنة)", icon: Clock, color: "text-rose-400 bg-rose-500/10 border-rose-500/30" };
    }
  };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات المشتريات...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("PURCHASES_RETURNS")) {
    return (
      <Unauthorized
        moduleKey="PURCHASES_RETURNS"
        moduleName="المشتريات ومرتجعات المشتريات"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 space-y-6 animate-in fade-in duration-300 p-1 sm:p-2">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-[#112240] p-5 rounded-2xl border border-[#1E3A8A]/50 shadow-xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227]">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex flex-wrap items-center gap-2">
                إدارة المشتريات ومرتجع المشتريات
                <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/60 font-mono">
                  Purchases & AP Hub
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                فواتير الشراء والتوريد للمخازن، إشعارات مرتجع المشتريات المدينة، مصاريف الشحن والاستيراد، وسداد الموردين
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
          <BackButton className="min-h-[40px] px-3 whitespace-nowrap" />
          {/* Main Action Button */}
          <button
            onClick={() => handleOpenAddModal("PURCHASE")}
            className="flex-1 sm:flex-none min-h-[40px] px-4 py-2.5 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] text-sm font-black shadow-lg shadow-[#C9A227]/20 transition-all transform active:scale-95 border border-[#C9A227]/60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء فاتورة مشتريات أو مرتجع</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCameraScannerModal(true)}
            className="min-h-[40px] px-3 py-2.5 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-[#C9A227] border border-[#C9A227]/50 text-sm font-bold transition-all cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>قراءة فاتورة بالكاميرا</span>
          </button>

          <button
            onClick={() => handleOpenAddModal("PURCHASE_RETURN")}
            className="min-h-[40px] px-3 py-2.5 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-amber-950/90 hover:bg-amber-900 text-amber-200 border border-amber-700/70 text-sm font-bold transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>تسجيل مرتجع مشتريات</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-1">
            <span>إجمالي المشتريات</span>
            <Truck className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-blue-400 font-mono tabular-nums">
            {formatMoney(totalGrossPurchases, displayCurrency, currencies)}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">
            {purchasesAndReturns.filter((i) => i.type === "PURCHASE").length} فاتورة شراء
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-1">
            <span>مرتجع المشتريات</span>
            <RotateCcw className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-amber-400 font-mono tabular-nums">
            {formatMoney(totalPurchaseReturns, displayCurrency, currencies)}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">
            {purchasesAndReturns.filter((i) => i.type === "PURCHASE_RETURN").length} إشعار مدين
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-1">
            <span>صافي المشتريات</span>
            <BadgeCheck className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-teal-400 font-mono tabular-nums">
            {formatMoney(totalNetPurchases, displayCurrency, currencies)}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">بعد استبعاد المردودات</div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-1">
            <span>المسدد للموردين</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-emerald-400 font-mono tabular-nums">
            {formatMoney(totalPaidToVendors, displayCurrency, currencies)}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">دفعات محولة للموردين</div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-1">
            <span>الذمم الدائنة المتبقية</span>
            <Clock className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-rose-400 font-mono tabular-nums">
            {formatMoney(totalPayables, displayCurrency, currencies)}
          </div>
          <div className="text-[11px] text-slate-400 font-medium mt-1">مستحقات للموردين</div>
        </div>

        <div className="p-4 rounded-xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold mb-1">
            <span>مصاريف الشحن والاستيراد</span>
            <Package className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-base lg:text-lg font-black text-purple-400 font-mono tabular-nums">
            {formatMoney(totalShippingExpenses, displayCurrency, currencies)}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">تكاليف نقل وتخليص</div>
        </div>
      </div>

      {/* Tabs & Search Filter */}
      <div className="bg-[#112240] p-4 rounded-2xl border border-[#1E3A8A]/50 space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
          <div className="flex flex-wrap items-center gap-2 p-1.5 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50 overflow-x-auto w-full md:w-auto">
            <button
              onClick={() => setActiveTab("ALL")}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === "ALL"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                  : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
              }`}
            >
              جميع العمليات ({purchasesAndReturns.length})
            </button>
            <button
              onClick={() => setActiveTab("PURCHASES")}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === "PURCHASES"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                  : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
              }`}
            >
              فواتير المشتريات والتوريد ({purchasesAndReturns.filter((i) => i.type === "PURCHASE").length})
            </button>
            <button
              onClick={() => setActiveTab("RETURNS")}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === "RETURNS"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                  : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
              }`}
            >
              مرتجع ومردودات المشتريات ({purchasesAndReturns.filter((i) => i.type === "PURCHASE_RETURN").length})
            </button>
            <button
              onClick={() => setActiveTab("EXPENSES")}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === "EXPENSES"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-md font-bold"
                  : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/40"
              }`}
            >
              مصاريف الشحن والتوريد ({purchasesAndReturns.filter((i) => (i.purchaseExpenseAmount || 0) > 0).length})
            </button>
            <button
              onClick={() => setActiveTab("PURCHASE_REQUESTS")}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "PURCHASE_REQUESTS"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-md"
                  : "text-cyan-300 hover:text-white hover:bg-cyan-950/60"
              }`}
            >
              طلبات الشراء
            </button>
            <button
              onClick={() => setActiveTab("PURCHASE_ORDERS")}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "PURCHASE_ORDERS"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-md"
                  : "text-indigo-300 hover:text-white hover:bg-indigo-950/60"
              }`}
            >
              أوامر الشراء
            </button>
            <button
              onClick={() => setActiveTab("GOODS_RECEIPTS")}
              className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === "GOODS_RECEIPTS"
                  ? "bg-[#C9A227] text-[#0A192F] shadow-md"
                  : "text-emerald-300 hover:text-white hover:bg-emerald-950/60"
              }`}
            >
              استلام البضاعة (GRN)
            </button>
          </div>

          {!isProcurementCycleTab && (
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-between md:justify-end">
              <ColumnCustomizer
                tableKey="purchases_and_returns_list"
                columns={PURCHASES_COLUMNS}
                visibleColumns={purVis}
                onChange={updatePurVis}
              />
              <span className="text-xs text-slate-400 whitespace-nowrap">النتائج: {filteredPurchases.length}</span>
            </div>
          )}
        </div>

        {/* Filter Controls */}
        {!isProcurementCycleTab && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#1E3A8A]/50">
          <div className="relative">
            <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث برقم الفاتورة، اسم المورد، البيان..."
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl pr-9 pl-3 py-2 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227] transition-colors"
            />
          </div>

          <select
            value={selectedVendorFilter}
            onChange={(e) => setSelectedVendorFilter(e.target.value)}
            className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
          >
            <option value="ALL">جميع الموردين</option>
            {vendors.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nameAr}
              </option>
            ))}
          </select>

          <select
            value={selectedPaymentFilter}
            onChange={(e) => setSelectedPaymentFilter(e.target.value)}
            className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
          >
            <option value="ALL">جميع وسائل الدفع</option>
            <option value="BANK_TRANSFER">حوالة مصرفية / بنك</option>
            <option value="CASH">نقداً (الخزينة)</option>
            <option value="WALLET_JAWWALI">محفظة جوالي</option>
            <option value="WALLET_JEEB">محفظة جيب</option>
            <option value="WALLET_FLOUSAK">محفظة فلوسك</option>
            <option value="WALLET_ONECASH">محفظة ون كاش</option>
            <option value="CHECK">شيك بنكي</option>
            <option value="CREDIT">آجل / ذمم دائنة</option>
          </select>

          <select
            value={selectedStatusFilter}
            onChange={(e) => setSelectedStatusFilter(e.target.value)}
            className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
          >
            <option value="ALL">جميع الحالات</option>
            <option value="PAID">مسددة بالكامل (Paid)</option>
            <option value="PARTIALLY_PAID">مسددة جزئياً (Partial)</option>
            <option value="PENDING">مستحقة السداد (Pending)</option>
            <option value="RETURNED">مرتجع مرحل (Returned)</option>
          </select>
        </div>
        )}
      </div>

      {isProcurementCycleTab ? (
        <ProcurementCyclePanel
          section={activeTab as ProcurementSection}
          onChangeSection={(sec) => setActiveTab(sec)}
          inventoryItems={inventoryItems}
          vendors={vendors}
          currencies={currencies}
          displayCurrency={displayCurrency}
          onConvertPoToInvoice={(po: PurchaseOrderRecord) => {
            setPurType("PURCHASE");
            setPurVendorId(po.supplier_id);
            setPurOriginalNumber(po.po_number);
            const poCurrency = displayCurrency || "YER_SANAA";
            setPurCurrency(poCurrency);
            setPurExchangeRate(getCurrencyToYerRate(poCurrency));
            setPurItems(
              (po.items || []).map((it, idx) => {
                const qty = Number(it.received_quantity > 0 ? it.received_quantity : it.quantity);
                const price = Number(it.unit_price || 0);
                const matchedInv = inventoryItems?.find((inv) => inv.id === it.product_id);
                const baseUnit = matchedInv?.unitHierarchy?.baseUnit || matchedInv?.unit || "حبة";
                return {
                  id: `item-po-${Date.now()}-${idx}`,
                  description: it.product_name || it.product_id,
                  selectedUnit: baseUnit,
                  unitConversionFactor: 1,
                  baseUnitQuantity: convertToBaseUnit(qty, baseUnit, baseUnit, 1),
                  unitHierarchyBreakdown: `${qty} ${baseUnit}`,
                  quantity: qty,
                  unitPrice: price,
                  taxPercent: 0,
                  discount: 0,
                  total: qty * price,
                  inventoryItemId: it.product_id,
                };
              })
            );
            setPurPurchaseExpense(0);
            setPurDiscount(0);
            setPurTaxRate(0);
            setIsManualPaidOverride(true);
            setPurPaidAmount(0);
            setPurNotes(`فاتورة مشتريات محولة من أمر الشراء ${po.po_number}`);
            setShowAddPurchaseModal(true);
          }}
        />
      ) : (
        <>
      {/* Mobile Card List (Mobile-First UI) */}
      <div className="block lg:hidden space-y-3">
        {filteredPurchases.length === 0 ? (
          <div className="p-8 text-center text-slate-200 bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 shadow-lg">
            <Truck className="w-8 h-8 mx-auto mb-2 opacity-60 text-slate-400" />
            <p className="font-bold text-sm text-slate-200">لا توجد فواتير مشتريات أو مرتجعات مطابقة لمعايير البحث الحالية</p>
          </div>
        ) : (
          filteredPurchases.map((inv) => {
            const isReturn = inv.type === "PURCHASE_RETURN";
            const pMethod = getPaymentMethodLabel(inv.paymentMethod, inv.walletName);
            const PMIcon = pMethod.icon;

            return (
              <div
                key={`mob-purch-${inv.id}`}
                className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md space-y-3 transition-all hover:border-[#C9A227]/40"
              >
                {/* Card Header: Doc Number & Type Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-sm text-slate-100">
                      {inv.invoiceNumber}
                    </span>
                    {inv.originalInvoiceNumber && (
                      <span className="text-[10px] text-slate-400 font-sans">
                        (أصل: {inv.originalInvoiceNumber})
                      </span>
                    )}
                  </div>

                  {isReturn ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-800/60 flex-shrink-0">
                      <RotateCcw className="w-3 h-3" />
                      مردود شراء
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-blue-950/80 text-blue-300 border border-blue-800/60 flex-shrink-0">
                      <Truck className="w-3 h-3" />
                      فاتورة شراء
                    </span>
                  )}
                </div>

                {/* Card Body: Vendor, Date, Payment */}
                <div className="space-y-2 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-slate-400 font-bold text-sm flex-shrink-0">المورد:</span>
                    <span className="font-bold text-base text-slate-100 whitespace-normal break-words text-right min-w-0 flex-1">
                      {inv.vendorName || inv.partyName || "مورد نقدي"}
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
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${pMethod.color}`}
                    >
                      <PMIcon className="w-3.5 h-3.5" />
                      <span>{pMethod.label}</span>
                    </span>
                  </div>

                  {/* Amount and Status Row */}
                  <div className="pt-2 border-t border-[#1E3A8A]/40 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm text-slate-400 font-bold block">إجمالي الفاتورة:</span>
                      <span
                        className={`text-xl font-mono font-black tabular-nums ${
                          isReturn ? "text-amber-400" : "text-blue-400"
                        }`}
                      >
                        {isReturn ? "-" : "+"}
                        {formatMoney(inv.totalAmount, inv.currency, currencies)}
                      </span>
                      {inv.documentCurrency && inv.documentCurrency !== inv.currency && (
                        <span className="block text-[10px] font-mono text-[#C9A227]">
                          عملة المستند: {inv.documentCurrency} (سعر الصرف: {inv.exchangeRate})
                        </span>
                      )}
                    </div>

                    <div className="text-left">
                      {inv.status === "PAID" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                          مسددة بالكامل
                        </span>
                      )}
                      {inv.status === "PARTIALLY_PAID" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-950 text-amber-300 border border-amber-800">
                          سداد جزئي
                        </span>
                      )}
                      {inv.status === "PENDING" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-950 text-rose-300 border border-rose-800">
                          مستحقة السداد
                        </span>
                      )}
                      {inv.status === "RETURNED" && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-950 text-purple-300 border border-purple-800">
                          مرتجع مرحل
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Touch-Friendly Action Buttons */}
                <div className="pt-2 border-t border-[#1E3A8A]/40 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
                  <button
                    onClick={() => setSelectedPurchaseDetails(inv)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 hover:text-white font-bold text-xs active:scale-95 transition-all border border-[#1E3A8A]/60 min-h-[40px] whitespace-nowrap"
                  >
                    <Eye className="w-4 h-4 text-[#C9A227]" />
                    <span>معاينة التفاصيل بالكامل</span>
                  </button>

                  <div className="flex items-center gap-2 justify-end">
                    <button
                      onClick={() => onPrintDocument("INVOICE", inv)}
                      className="min-w-[40px] min-h-[40px] w-11 h-11 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-300 hover:text-[#C9A227] flex items-center justify-center border border-[#1E3A8A]/60 active:scale-95 transition-all flex-shrink-0"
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
                            recipientName: inv.vendorName,
                            recipientPhone: inv.vendorPhone,
                          })
                        }
                        className="min-w-[40px] min-h-[40px] w-11 h-11 rounded-xl bg-emerald-950/80 hover:bg-emerald-900 text-emerald-400 border border-emerald-800/80 flex items-center justify-center active:scale-95 transition-all flex-shrink-0"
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

      {/* Main Table (Only on Large Screens) */}
      <div className="hidden lg:block bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-right text-sm">
            <thead>
              <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold text-sm">
                {isPurVis("invoiceNumber") && <th className="p-3.5 font-bold text-sm whitespace-nowrap">رقم الفاتورة / المستند</th>}
                {isPurVis("type") && <th className="p-3.5 font-bold text-sm whitespace-nowrap">النوع</th>}
                {isPurVis("vendorName") && <th className="p-3.5 font-bold text-sm whitespace-nowrap">المورد</th>}
                {isPurVis("date") && <th className="p-3.5 font-bold text-sm whitespace-nowrap">التاريخ</th>}
                {isPurVis("totalAmount") && <th className="p-3.5 font-bold text-sm text-left whitespace-nowrap">إجمالي الفاتورة</th>}
                {isPurVis("purchaseExpenseAmount") && <th className="p-3.5 font-bold text-sm text-left whitespace-nowrap">مصاريف الشحن والتوريد</th>}
                {isPurVis("paidAmount") && <th className="p-3.5 font-bold text-sm text-left whitespace-nowrap">المسدد للمورد</th>}
                {isPurVis("remainingAmount") && <th className="p-3.5 font-bold text-sm text-left whitespace-nowrap">المتبقي (الذمة)</th>}
                {isPurVis("paymentMethod") && <th className="p-3.5 font-bold text-sm whitespace-nowrap">وسيلة الدفع</th>}
                {isPurVis("status") && <th className="p-3.5 font-bold text-sm whitespace-nowrap">الحالة</th>}
                {isPurVis("actions") && <th className="p-3.5 font-bold text-sm text-center whitespace-nowrap">إجراءات</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan={PURCHASES_COLUMNS.filter((c) => isPurVis(c.id)).length} className="p-8 text-center bg-[#112240]">
                    <Truck className="w-8 h-8 mx-auto mb-2 opacity-60 text-slate-400" />
                    <p className="font-bold text-sm text-slate-300">لا توجد فواتير مشتريات أو مرتجعات مطابقة لمعايير البحث الحالية</p>
                  </td>
                </tr>
              ) : (
                filteredPurchases.map((inv) => {
                  const isReturn = inv.type === "PURCHASE_RETURN";
                  const pMethod = getPaymentMethodLabel(inv.paymentMethod, inv.walletName);
                  const PMIcon = pMethod.icon;

                  return (
                    <tr key={inv.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      {isPurVis("invoiceNumber") && (
                        <td className="p-3.5 font-mono font-bold text-slate-200 tabular-nums">
                          <div className="flex items-center gap-1.5">
                            <span>{inv.invoiceNumber}</span>
                            {inv.originalInvoiceNumber && (
                              <span className="text-[10px] text-slate-400 font-sans">
                                (أصل: {inv.originalInvoiceNumber})
                              </span>
                            )}
                          </div>
                        </td>
                      )}

                      {isPurVis("type") && (
                        <td className="p-3.5">
                          {isReturn ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-amber-950/80 text-amber-300 border border-amber-800/60">
                              <RotateCcw className="w-3 h-3" />
                              مرتجع مشتريات
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-blue-950/80 text-blue-300 border border-blue-800/60">
                              <Truck className="w-3 h-3" />
                              فاتورة مشتريات
                            </span>
                          )}
                        </td>
                      )}

                      {isPurVis("vendorName") && (
                        <td className="p-3.5 font-bold text-base text-slate-200 whitespace-normal break-words min-w-[160px] max-w-xs text-right">
                          {inv.vendorName || inv.partyName || "مورد عام"}
                        </td>
                      )}

                      {isPurVis("date") && (
                        <td className="p-3.5 text-slate-200 font-mono font-medium text-sm tabular-nums" title={formatDualDate(inv.date)}>
                          {formatDate(inv.date)}
                        </td>
                      )}

                      {isPurVis("totalAmount") && (
                        <td className="p-3.5 text-left font-mono font-bold text-base lg:text-lg tabular-nums">
                          <span className={isReturn ? "text-amber-400" : "text-blue-400"}>
                            {isReturn ? "-" : "+"}
                            {formatMoney(inv.totalAmount, inv.currency, currencies)}
                          </span>
                          {inv.documentCurrency && inv.documentCurrency !== inv.currency && (
                            <span className="block text-[10px] text-[#C9A227] font-normal">
                              ({inv.documentCurrency} × {inv.exchangeRate})
                            </span>
                          )}
                        </td>
                      )}

                      {isPurVis("purchaseExpenseAmount") && (
                        <td className="p-3.5 text-left font-mono tabular-nums">
                          {(inv.purchaseExpenseAmount || 0) > 0 ? (
                            <span className="text-purple-400 font-bold text-sm">
                              {formatMoney(inv.purchaseExpenseAmount || 0, inv.currency, currencies)}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium text-sm">-</span>
                          )}
                        </td>
                      )}

                      {isPurVis("paidAmount") && (
                        <td className="p-3.5 text-left font-mono text-emerald-400 font-bold text-sm tabular-nums">
                          {formatMoney(inv.paidAmount || (inv.status === "PAID" ? inv.totalAmount : 0), inv.currency, currencies)}
                        </td>
                      )}

                      {isPurVis("remainingAmount") && (
                        <td className="p-3.5 text-left font-mono tabular-nums">
                          {(inv.remainingAmount || 0) > 0 ? (
                            <span className="text-rose-400 font-bold text-sm">
                              {formatMoney(inv.remainingAmount || 0, inv.currency, currencies)}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-medium text-sm">0.00</span>
                          )}
                        </td>
                      )}

                      {isPurVis("paymentMethod") && (
                        <td className="p-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${pMethod.color}`}
                          >
                            <PMIcon className="w-3.5 h-3.5" />
                            <span>{pMethod.label}</span>
                          </span>
                        </td>
                      )}

                      {isPurVis("status") && (
                        <td className="p-3.5">
                          {inv.status === "PAID" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                              مسددة بالكامل
                            </span>
                          )}
                          {inv.status === "PARTIALLY_PAID" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-950 text-amber-300 border border-amber-800">
                              سداد جزئي
                            </span>
                          )}
                          {inv.status === "PENDING" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-950 text-rose-300 border border-rose-800">
                              مستحقة السداد
                            </span>
                          )}
                          {inv.status === "RETURNED" && (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-purple-950 text-purple-300 border border-purple-800">
                              مرتجع مرحل
                            </span>
                          )}
                        </td>
                      )}

                      {isPurVis("actions") && (
                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {onShareDocument && (
                              <button
                                onClick={() =>
                                  onShareDocument({
                                    type: "INVOICE",
                                    data: inv,
                                    recipientName: inv.vendorName,
                                    recipientPhone: inv.vendorPhone,
                                  })
                                }
                                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-emerald-950/80 text-emerald-400 border border-emerald-800/60 hover:bg-emerald-800 hover:text-white transition-colors"
                                title="مشاركة عبر واتساب / SMS"
                              >
                                <Share2 className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => onPrintDocument("INVOICE", inv)}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-[#C9A227] hover:bg-[#1E3A8A]/40 transition-colors"
                              title="معاينة وطباعة الفاتورة"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setSelectedPurchaseDetails(inv)}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-[#C9A227] hover:bg-[#1E3A8A]/40 transition-colors"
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

      {/* CREATE PURCHASE / RETURN MODAL */}
      {showAddPurchaseModal && (
        <WindowModal
          isOpen={showAddPurchaseModal}
          onClose={() => { setPurchaseSaveError(null); handleCloseModal(); }}
          title={
            purType === "PURCHASE"
              ? "تسجيل فاتورة مشتريات وتوريد جديدة"
              : "تسجيل مرتجع مشتريات (إشعار مدين للمورد)"
          }
          subtitle="إدخال بضائع المورد، مصاريف الشحن والتخليص والاستيراد، وتحديد وسيلة السداد (بنك / نقد / محافظ)"
          icon={
            purType === "PURCHASE" ? (
              <Truck className="w-4 h-4 text-blue-400" />
            ) : (
              <RotateCcw className="w-4 h-4 text-amber-400" />
            )
          }
          maxWidthClass="max-w-5xl"
          bodyClassName="space-y-5 text-right bg-[#0A192F]/30"
          headerActions={
            <div className="flex flex-wrap gap-1 p-1 bg-[#112240] rounded-lg border border-[#C9A227]/40">
              <button
                type="button"
                onClick={() => setPurType("PURCHASE")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  purType === "PURCHASE"
                    ? "bg-[#C9A227] text-[#0A192F] shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                فاتورة مشتريات
              </button>
              <button
                type="button"
                onClick={() => setPurType("PURCHASE_RETURN")}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  purType === "PURCHASE_RETURN"
                    ? "bg-[#C9A227] text-[#0A192F] shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                مرتجع مشتريات
              </button>
            </div>
          }
          footer={
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#0A192F] text-right">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
                <div className="px-3 py-1.5 rounded-xl bg-[#112240] border border-[#1E3A8A]/70">
                  <span className="text-[10px] text-slate-400 block">المجموع</span>
                  <span className="text-xs font-mono font-bold text-slate-100 tabular-nums">
                    {formatMoney(purSubtotal, purCurrency, availableCurrencies)}
                  </span>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#112240] border border-[#1E3A8A]/70">
                  <span className="text-[10px] text-slate-400 block">الخصم</span>
                  <span className="text-xs font-mono font-bold text-rose-400 tabular-nums">
                    -{formatMoney(purDiscount || 0, purCurrency, availableCurrencies)}
                  </span>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#112240] border border-[#1E3A8A]/70">
                  <span className="text-[10px] text-slate-400 block">الضريبة</span>
                  <span className="text-xs font-mono font-bold text-blue-300 tabular-nums">
                    +{formatMoney(purTaxAmount, purCurrency, availableCurrencies)}
                  </span>
                </div>
                <div className="px-3 py-1.5 rounded-xl bg-[#112240] border border-[#C9A227]/60">
                  <span className="text-[10px] text-[#C9A227] font-bold block">الصافي</span>
                  <span className="text-sm font-mono font-black text-[#C9A227] tabular-nums block">
                    {formatMoney(purGrandTotal, purCurrency, availableCurrencies)}
                  </span>
                  {!isYerCurrency(purCurrency) && (
                    <span className="text-[10px] font-mono text-emerald-400 block tabular-nums">
                      ≈ {purGrandTotalYER.toLocaleString()} ر.ي
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { setPurchaseSaveError(null); handleCloseModal(); }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#112240] border border-[#1E3A8A]/70 text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  form="purchase-invoice-form"
                  disabled={isSavingPurchase}
                  className="min-h-[40px] px-5 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] disabled:opacity-60 text-[#0A192F] text-xs font-black shadow-lg shadow-[#C9A227]/25 flex items-center justify-center gap-2 whitespace-nowrap transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSavingPurchase ? "جاري الحفظ..." : "حفظ وترحيل فاتورة المشتريات"}</span>
                </button>
              </div>
            </div>
          }
        >

            {/* القارئ الآلي للفواتير بالذكاء المالي المتقدم (OCR) */}
            <div className="bg-[#0A192F] border border-blue-800/40 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4 text-right">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-900/30 rounded-xl text-blue-400">
                  <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white">القارئ الآلي للفواتير بالذكاء المالي المتقدم (OCR)</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    التقط صورة للفاتورة الورقية عبر الكاميرا أو ارفعها مباشرة ليقوم الذكاء المالي المتقدم باستخراج البنود وتعبئة البيانات في ثوانٍ.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowOcrPanel(!showOcrPanel);
                  if (showOcrPanel) {
                    stopCamera();
                  } else {
                    setOcrError(null);
                    setOcrSuccess(null);
                  }
                }}
                className="min-h-[40px] px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer self-stretch md:self-auto justify-center"
              >
                <Scan className="w-4 h-4 animate-pulse" />
                <span>{showOcrPanel ? "إغلاق نافذة المسح" : "مسح الفاتورة بالكاميرا الذكية"}</span>
              </button>
            </div>

            {showOcrPanel && (
              <div className="bg-[#0A192F]/50 border border-[#1E3A8A]/50 rounded-2xl p-4 space-y-4 animate-in slide-in-from-top duration-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* Camera Section */}
                  <div className="border border-[#1E3A8A]/50 rounded-xl p-3 bg-[#112240] flex flex-col items-center justify-center min-h-[220px] text-center space-y-3 relative overflow-hidden">
                    {isCameraActive ? (
                      <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-black">
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover scale-x-[-1]"
                        />
                        <div className="absolute inset-0 border-2 border-dashed border-amber-500/60 pointer-events-none animate-pulse flex items-center justify-center">
                          <div className="w-32 h-32 border-2 border-amber-500 rounded-xl opacity-30 animate-ping"></div>
                        </div>
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={captureAndScan}
                            disabled={isOcrScanning}
                            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-lg shadow-md flex items-center gap-1.5 transition-all"
                          >
                            {isOcrScanning ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Camera className="w-4 h-4" />
                            )}
                            <span>التقاط ومعالجة</span>
                          </button>
                          <button
                            type="button"
                            onClick={stopCamera}
                            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg transition-all"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-4 space-y-3">
                        <div className="p-3 bg-blue-500/10 rounded-full text-blue-400">
                          <Camera className="w-6 h-6" />
                        </div>
                        <div>
                          <h5 className="text-xs font-bold text-white">التقاط عبر الكاميرا</h5>
                          <p className="text-[11px] text-slate-400 mt-0.5">استخدم الكاميرا الخلفية لمسح الفاتورة الورقية مباشرة</p>
                        </div>
                        <button
                          type="button"
                          onClick={startCamera}
                          disabled={isOcrScanning}
                          className="px-3.5 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 hover:border-blue-500/50 font-bold text-xs rounded-lg transition-all flex items-center gap-1.5"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>تفعيل الكاميرا</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* File Upload Section */}
                  <div className="border border-[#1E3A8A]/50 rounded-xl p-3 bg-[#112240] flex flex-col items-center justify-center min-h-[220px] text-center space-y-3">
                    <div className="p-3 bg-amber-500/10 rounded-full text-amber-400">
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-white">رفع ملف صورة</h5>
                      <p className="text-[11px] text-slate-400 mt-0.5">رفع صورة الفاتورة المخزنة مسبقاً على جهازك</p>
                    </div>
                    <label className="px-3.5 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 border border-amber-500/30 hover:border-amber-500/50 font-bold text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer">
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>اختار صورة الفاتورة</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        disabled={isOcrScanning}
                        className="hidden"
                      />
                    </label>
                  </div>

                </div>

                {isOcrScanning && (
                  <div className="flex items-center justify-center gap-3 py-4 bg-[#0A192F]/80 border border-[#1E3A8A]/50 rounded-xl">
                    <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
                    <span className="text-xs text-slate-300 font-medium animate-pulse">جاري إرسال الفاتورة للذكاء الاصطناعي واستخراج البيانات...</span>
                  </div>
                )}

                {ocrError && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-start gap-2.5 text-right">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-rose-300 font-medium">{ocrError}</p>
                  </div>
                )}

                {ocrSuccess && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-start gap-2.5 text-right animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-emerald-300 font-medium">{ocrSuccess}</p>
                  </div>
                )}
              </div>
            )}

            {ocrError && !showOcrPanel && (
              <div className="p-3 bg-rose-500/15 border border-rose-500/40 rounded-xl flex items-start gap-2.5 text-right">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <p className="text-xs text-rose-200 font-bold">{ocrError}</p>
              </div>
            )}

            {ocrSuccess && !showOcrPanel && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-start gap-2.5 text-right animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-300 font-medium">{ocrSuccess}</p>
              </div>
            )}

            <form id="purchase-invoice-form" onSubmit={handleSaveForm} className="space-y-5">
              {purchaseSaveError && (
                <div className="p-3.5 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold">
                  {purchaseSaveError}
                </div>
              )}
              {/* Top Multi-Currency & Exchange Rate Bar (SAP Fiori) */}
              <div className="p-4 rounded-2xl bg-[#112240] border border-[#C9A227]/40 space-y-3 shadow-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1E3A8A]/60 pb-2">
                  <span className="text-xs font-black text-[#C9A227] flex items-center gap-2">
                    <DollarSign className="w-4 h-4" />
                    <span>إعدادات العملة والتحويل التلقائي (العملة الأساسية: الريال اليمني YER)</span>
                  </span>
                  {!isYerCurrency(purCurrency) && (
                    <span className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-950/70 text-emerald-300 border border-emerald-700/60 font-mono tabular-nums">
                      1 {getActiveCurrencySymbol()} = {effectiveRateToYer.toLocaleString()} ر.ي | المعادل: {purGrandTotalYER.toLocaleString()} ر.ي
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-[#C9A227] mb-1 font-bold">
                      عملة فاتورة المشتريات (YER / USD / SAR)
                    </label>
                    <select
                      value={purCurrency}
                      onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
                      className="w-full min-h-[40px] bg-[#0A192F] border border-[#C9A227]/50 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#C9A227] font-bold cursor-pointer"
                    >
                      {availableCurrencies.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.name} ({c.symbol})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[#C9A227] mb-1 font-bold">
                      سعر الصرف (مقابل الريال اليمني YER)
                    </label>
                    <input
                      type="number"
                      min="0.0001"
                      step="any"
                      value={isYerCurrency(purCurrency) ? 1 : purExchangeRate}
                      disabled={isYerCurrency(purCurrency)}
                      onChange={(e) => setPurExchangeRate(Number(e.target.value) || 1)}
                      className="w-full min-h-[40px] bg-[#0A192F] border border-[#C9A227]/50 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono tabular-nums text-left focus:outline-none focus:border-[#C9A227] font-bold disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1 font-medium">
                      شروط واستحقاق الفاتورة
                    </label>
                    <input
                      type="text"
                      value={purTerms}
                      onChange={(e) => setPurTerms(e.target.value)}
                      placeholder="مثال: اعتماد سداد بعد الفحص..."
                      className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                </div>
              </div>

              {/* Vendor & Dates */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs text-slate-400 font-medium">
                      المورد المعتمد / الداين *
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddVendor(true)}
                      className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 font-bold bg-blue-500/10 hover:bg-blue-500/20 px-2.5 py-1 rounded-md border border-blue-500/30 whitespace-nowrap transition-all"
                      title="إضافة مورد أو داين جديد لم يكن مسجلاً"
                    >
                      <Plus className="w-3 h-3" />
                      <span>إضافة داين/مورد</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      list="vendors-list"
                      value={vendors.find((v) => v.id === purVendorId)?.nameAr || vendors.find((v) => v.id === purVendorId)?.name || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = vendors.find(
                          (v) =>
                            v.nameAr === val ||
                            v.name === val ||
                            v.id === val ||
                            v.code === val ||
                            `[${v.code}] ${v.nameAr}` === val ||
                            `[${v.code}] ${v.name}` === val
                        );
                        if (matched) {
                          setPurVendorId(matched.id);
                        }
                      }}
                      placeholder="ابحث عن مورد (بحث ذكي بالاسم، الرقم، الهاتف)..."
                      className="flex-1 min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-[#C9A227] font-medium"
                    />
                    <datalist id="vendors-list">
                      {vendors.map((v) => (
                        <option key={v.id} value={v.nameAr || v.name}>
                          {v.code ? `[${v.code}] ` : ""}{v.nameAr || v.name} {v.phone ? `(${v.phone})` : ""}
                        </option>
                      ))}
                    </datalist>
                    <button
                      type="button"
                      onClick={() => setShowQuickAddVendor(true)}
                      className="min-w-[32px] min-h-[32px] p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-sm shrink-0 inline-flex items-center justify-center"
                      title="إضافة مورد أو داين جديد (+)"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    تاريخ الفاتورة / التوريد *
                  </label>
                  <input
                    type="date"
                    value={purDate}
                    onChange={(e) => setPurDate(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    تاريخ استحقاق السداد
                  </label>
                  <input
                    type="date"
                    value={purDueDate}
                    onChange={(e) => setPurDueDate(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Extra Return Details */}
              {purType === "PURCHASE_RETURN" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl bg-amber-950/20 border border-amber-900/40">
                  <div>
                    <label className="block text-xs text-amber-300 mb-1 font-medium">
                      رقم فاتورة المشتريات الأصلية
                    </label>
                    <input
                      type="text"
                      value={purOriginalNumber}
                      onChange={(e) => setPurOriginalNumber(e.target.value)}
                      placeholder="مثال: BILL-PUR-2026-0001"
                      className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 font-mono focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-amber-300 mb-1 font-medium">
                      سبب الإرجاع للمورد
                    </label>
                    <input
                      type="text"
                      value={purReturnReason}
                      onChange={(e) => setPurReturnReason(e.target.value)}
                      placeholder="مثال: غير مطابق للمواصفات الفنية..."
                      className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              )}

              {/* Currency & Exchange Rate & Terms */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    عملة فاتورة المشتريات
                  </label>
                  <select
                    value={purCurrency}
                    onChange={(e) => setPurCurrency(e.target.value as CurrencyCode)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 font-mono"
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
                    value={purExchangeRate}
                    onChange={(e) => setPurExchangeRate(Number(e.target.value) || 1)}
                    className="w-full bg-[#0A192F] border border-amber-500/50 rounded-xl px-3 py-2 text-xs text-amber-300 font-mono text-left focus:outline-none focus:border-amber-400 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1 font-medium">
                    شروط واستحقاق الفاتورة
                  </label>
                  <input
                    type="text"
                    value={purTerms}
                    onChange={(e) => setPurTerms(e.target.value)}
                    placeholder="مثال: اعتماد سداد بعد الفحص..."
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="space-y-2 bg-[#112240] p-4 rounded-2xl border border-[#1E3A8A]/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#C9A227]" />
                    <span>بنود المشتريات والوحدات المتدرجة ({purItems.length})</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRowForItemAdd(null);
                        setShowQuickAddItem(true);
                      }}
                      className="min-h-[38px] px-3 py-1 text-xs text-[#C9A227] hover:text-amber-200 font-bold flex items-center gap-1 bg-[#0A192F] hover:bg-[#1E3A8A]/40 rounded-lg border border-[#C9A227]/40 whitespace-nowrap transition-colors cursor-pointer"
                      title="إضافة صنف جديد للمخزون"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة صنف للمخزن (+)</span>
                    </button>
                    <button
                      type="button"
                      onClick={addPurchaseItem}
                      className="min-h-[38px] px-3 py-1 text-xs text-[#0A192F] font-black flex items-center gap-1 bg-[#C9A227] hover:bg-[#d4b038] rounded-lg border border-[#C9A227] whitespace-nowrap transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      سطر مشتريات
                    </button>
                  </div>
                </div>

                <div className="border border-[#C9A227]/30 rounded-xl overflow-x-auto bg-[#0A192F]">
                  <table className="w-full text-right text-xs min-w-[780px]">
                    <thead>
                      <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                        <th className="p-2.5 whitespace-nowrap">بيان الصنف / المخزون والتكلفة</th>
                        <th className="p-2.5 w-32 whitespace-nowrap">وحدة الشراء</th>
                        <th className="p-2.5 w-24 whitespace-nowrap">الكمية</th>
                        <th className="p-2.5 w-36 whitespace-nowrap">سعر الوحدة ({getActiveCurrencySymbol()})</th>
                        <th className="p-2.5 w-32 text-left whitespace-nowrap">الإجمالي</th>
                        <th className="p-2.5 w-12 text-center whitespace-nowrap">حذف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/40 bg-[#112240]/50">
                      {purItems.map((item) => {
                        const selInv = inventoryItems?.find((inv) => inv.id === item.inventoryItemId);
                        const baseUnit = selInv?.unitHierarchy?.baseUnit || selInv?.unit || "حبة";
                        const levels = selInv?.unitHierarchy?.levels && selInv.unitHierarchy.levels.length > 0
                          ? selInv.unitHierarchy.levels
                          : [{ level: 1, unitName: baseUnit, conversionFactor: 1, cumulativeFactor: 1 }];
                        const factor = item.unitConversionFactor || 1;
                        const currentUnit = item.selectedUnit || baseUnit;
                        const qty = Number(item.quantity) || 0;
                        const baseQty = convertToBaseUnit(qty, currentUnit, baseUnit, factor);
                        const baseUnitCostYER = getBaseUnitCostYER(Number(item.unitPrice) || 0, factor);

                        const rawLastBuy = selInv
                          ? Number(
                              (selInv as any).last_purchase_price ??
                                selInv.purchasePrice ??
                                (selInv as any).cost_price ??
                                selInv.costPrice ??
                                0
                            )
                          : 0;
                        const rawCost = selInv
                          ? Number((selInv as any).cost_price ?? selInv.costPrice ?? selInv.purchasePrice ?? 0)
                          : 0;
                        const lastBuyDisplay = selInv
                          ? convertAmountToPurchaseCurrency(rawLastBuy, selInv.currency, purExchangeRate, purCurrency)
                          : 0;
                        const costDisplay = selInv
                          ? convertAmountToPurchaseCurrency(rawCost, selInv.currency, purExchangeRate, purCurrency)
                          : 0;
                        const sym = getActiveCurrencySymbol();

                        return (
                          <tr key={item.id} className="hover:bg-[#1E3A8A]/25 transition-colors align-top">
                            <td className="p-2.5">
                              <div className="flex items-center gap-2">
                                <input
                                  type="text"
                                  list="purchase-inventory-items-list"
                                  value={item.description}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    updatePurchaseItem(item.id, "description", val);
                                    const matchedItem = inventoryItems?.find(
                                      (i) =>
                                        i.nameAr === val ||
                                        i.name === val ||
                                        i.sku === val ||
                                        i.id === val ||
                                        `[${i.sku}] ${i.nameAr}` === val
                                    );
                                    if (matchedItem) {
                                      updatePurchaseItem(item.id, "inventoryItemId", matchedItem.id);
                                      updatePurchaseItem(item.id, "description", matchedItem.nameAr);
                                    }
                                  }}
                                  placeholder="ابحث عن صنف بالمخزون أو اكتب بياناً..."
                                  className="flex-1 bg-[#0A192F] border border-[#C9A227]/40 rounded-lg px-2.5 py-2 text-xs text-slate-100 focus:outline-none focus:border-[#C9A227] font-medium"
                                  required
                                />
                                <datalist id="purchase-inventory-items-list">
                                  {inventoryItems?.map((inv) => (
                                    <option key={inv.id} value={inv.nameAr}>
                                      {inv.sku ? `[${inv.sku}] ` : ""}{inv.nameAr} - آخر شراء: {inv.purchasePrice || inv.costPrice || 0}
                                    </option>
                                  ))}
                                </datalist>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveRowForItemAdd(item.id);
                                    setShowQuickAddItem(true);
                                  }}
                                  className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center p-1.5 bg-[#0A192F] hover:bg-[#C9A227] text-[#C9A227] hover:text-[#0A192F] border border-[#C9A227]/50 rounded-lg text-xs transition-all shrink-0 cursor-pointer"
                                  title="إضافة صنف جديد للمخزون (+)"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* بيانات الصنف الذكية: آخر شراء، التكلفة الحالية، المخزون الحالي، تكلفة الوحدة الأساسية */}
                              <div className="mt-2 p-2 bg-[#0A192F] border border-[#1E3A8A]/70 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                                {selInv ? (
                                  <>
                                    <div
                                      onClick={() => updatePurchaseItem(item.id, "unitPrice", lastBuyDisplay * factor)}
                                      className="bg-[#112240] border border-blue-800/50 p-1.5 rounded cursor-pointer hover:border-[#C9A227] transition-colors"
                                      title="انقر لتطبيق آخر سعر شراء"
                                    >
                                      <span className="text-blue-400 block">آخر شراء:</span>
                                      <strong className="text-blue-200 font-mono tabular-nums block">
                                        {lastBuyDisplay.toLocaleString()} {sym}
                                      </strong>
                                    </div>
                                    <div className="bg-[#112240] border border-amber-800/50 p-1.5 rounded">
                                      <span className="text-amber-400 block">التكلفة الحالية:</span>
                                      <strong className="text-amber-200 font-mono tabular-nums block">
                                        {costDisplay.toLocaleString()} {sym}
                                      </strong>
                                    </div>
                                    <div className="bg-[#112240] border border-emerald-800/50 p-1.5 rounded">
                                      <span className="text-emerald-400 block">المخزون الحالي:</span>
                                      <strong className="text-emerald-200 font-mono tabular-nums block">
                                        {formatItemStockDistribution(selInv)}
                                      </strong>
                                    </div>
                                    <div className="bg-[#112240] border border-[#C9A227]/40 p-1.5 rounded">
                                      <span className="text-[#C9A227] block">تكلفة الوحدة الأساسية:</span>
                                      <strong className="text-[#C9A227] font-mono tabular-nums block">
                                        {baseUnitCostYER.toLocaleString()} ر.ي / {baseUnit}
                                      </strong>
                                    </div>
                                  </>
                                ) : (
                                  <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center justify-between gap-2 px-1 py-0.5 text-slate-400">
                                    <span>بند مخصص (غير مرتبط بصنف مخزون)</span>
                                    <span className="font-mono text-[#C9A227]">
                                      تكلفة الوحدة الأساسية: {baseUnitCostYER.toLocaleString()} ر.ي / {currentUnit}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* وحدة الشراء */}
                            <td className="p-2.5">
                              <select
                                value={currentUnit}
                                onChange={(e) => updatePurchaseItem(item.id, "selectedUnit", e.target.value)}
                                className="w-full min-h-[36px] bg-[#0A192F] border border-[#C9A227]/50 rounded-lg px-2 py-1.5 text-xs text-[#C9A227] font-bold focus:outline-none focus:border-[#C9A227] cursor-pointer text-center"
                                title="اختر وحدة الشراء (كرتون / علبة / حبة)"
                              >
                                {levels.map((lvl) => (
                                  <option key={lvl.level} value={lvl.unitName}>
                                    {lvl.unitName} {lvl.cumulativeFactor > 1 ? `(×${lvl.cumulativeFactor})` : ""}
                                  </option>
                                ))}
                              </select>
                              {factor > 1 && (
                                <div className="mt-1 text-[10px] text-slate-400 text-center font-mono">
                                  1 {currentUnit} = {factor} {baseUnit}
                                </div>
                              )}
                            </td>

                            {/* الكمية */}
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={item.quantity}
                                onChange={(e) => updatePurchaseItem(item.id, "quantity", e.target.value)}
                                className="w-full min-h-[36px] bg-[#0A192F] border border-[#C9A227]/40 rounded-lg px-2 py-1.5 text-xs text-slate-100 font-mono tabular-nums text-center focus:outline-none focus:border-[#C9A227] transition-colors"
                                required
                              />
                              <div className="mt-1 text-[10px] text-emerald-400 font-mono tabular-nums text-center">
                                = {baseQty.toLocaleString()} {baseUnit}
                              </div>
                            </td>

                            {/* سعر التوريد */}
                            <td className="p-2.5">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={item.unitPrice}
                                onChange={(e) => updatePurchaseItem(item.id, "unitPrice", e.target.value)}
                                className="w-full min-h-[36px] bg-[#0A192F] border border-[#C9A227]/40 rounded-lg px-2 py-1.5 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:border-[#C9A227] text-left"
                                required
                              />
                              {!isYerCurrency(purCurrency) && (
                                <div className="mt-1 text-[10px] text-amber-300 font-mono tabular-nums text-left">
                                  ≈ {toBaseYer(item.unitPrice).toLocaleString()} ر.ي
                                </div>
                              )}
                            </td>

                            {/* الإجمالي */}
                            <td className="p-2.5 text-left font-mono tabular-nums">
                              <div className="font-bold text-[#C9A227]">
                                {formatNumberOnly(item.total)} {sym}
                              </div>
                              {!isYerCurrency(purCurrency) && (
                                <div className="mt-1 text-[10px] text-emerald-400">
                                  {toBaseYer(item.total).toLocaleString()} ر.ي
                                </div>
                              )}
                            </td>

                            {/* حذف */}
                            <td className="p-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => removePurchaseItem(item.id)}
                                disabled={purItems.length <= 1}
                                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1 rounded text-rose-400 hover:bg-rose-950/50 disabled:opacity-30 transition-colors cursor-pointer"
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Purchase Expenses, Taxes, Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/60">
                <div className="space-y-3">
                  <span className="text-xs font-bold text-[#C9A227] block border-b border-[#1E3A8A]/60 pb-1.5">
                    مصاريف الشحن والاستيراد والخصومات
                  </span>

                  {/* Purchase Expense / Shipping field */}
                  <div>
                    <label className="block text-xs text-purple-300 mb-1 font-medium flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-purple-400" />
                        <span>مصاريف الشحن والتخليص الجمركي والتوريد</span>
                      </span>
                      <span className="text-[10px] text-slate-400">تضاف لتكلفة الشراء</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={purPurchaseExpense}
                      onChange={(e) => setPurPurchaseExpense(Number(e.target.value) || 0)}
                      placeholder="0.00"
                      className="w-full bg-[#0A192F] border border-[#C9A227]/40 rounded-xl px-3 py-2 text-xs text-purple-200 font-mono tabular-nums focus:outline-none focus:border-[#C9A227] text-left"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">الخصم التجاري المكتسب</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={purDiscount}
                        onChange={(e) => setPurDiscount(Number(e.target.value) || 0)}
                        placeholder="0.00"
                        className="w-full bg-[#0A192F] border border-[#C9A227]/40 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:border-[#C9A227] text-left"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">الضريبة والرسوم %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={purTaxRate}
                        onChange={(e) => setPurTaxRate(Number(e.target.value) || 0)}
                        placeholder="0 %"
                        className="w-full bg-[#0A192F] border border-[#C9A227]/40 rounded-xl px-3 py-2 text-xs text-slate-100 font-mono tabular-nums focus:outline-none focus:border-[#C9A227] text-left"
                      />
                    </div>
                  </div>
                </div>

                {/* Summary Totals */}
                <div className="space-y-2 text-xs bg-[#0A192F] p-3.5 rounded-xl border border-[#C9A227]/40">
                  <div className="flex justify-between text-slate-300">
                    <span>مجموع الأصناف الموردة:</span>
                    <span className="font-mono tabular-nums">{formatMoney(purSubtotal, purCurrency, availableCurrencies)}</span>
                  </div>
                  {purTaxAmount > 0 && (
                    <div className="flex justify-between text-slate-300">
                      <span>الضريبة والرسوم ({purTaxRate}%):</span>
                      <span className="font-mono tabular-nums text-blue-400">+{formatMoney(purTaxAmount, purCurrency, availableCurrencies)}</span>
                    </div>
                  )}
                  {purDiscount > 0 && (
                    <div className="flex justify-between text-slate-300">
                      <span>الخصم المكتسب:</span>
                      <span className="font-mono tabular-nums text-rose-400">-{formatMoney(purDiscount, purCurrency, availableCurrencies)}</span>
                    </div>
                  )}
                  {purPurchaseExpense > 0 && (
                    <div className="flex justify-between text-purple-300 font-medium">
                      <span>مصاريف الشحن والتوريد:</span>
                      <span className="font-mono tabular-nums">+{formatMoney(purPurchaseExpense, purCurrency, availableCurrencies)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-[#1E3A8A]/60 flex justify-between font-bold text-sm text-white">
                    <span>إجمالي استحقاق الفاتورة:</span>
                    <span className="font-mono tabular-nums text-[#C9A227]">
                      {formatMoney(purGrandTotal, purCurrency, availableCurrencies)}
                    </span>
                  </div>
                  {!isYerCurrency(purCurrency) && (
                    <div className="flex justify-between items-center text-[11px] text-emerald-400 font-mono tabular-nums pt-1 border-t border-emerald-900/40">
                      <span>المعادل بالعملة الأساسية (YER):</span>
                      <span className="font-black">{purGrandTotalYER.toLocaleString()} ر.ي</span>
                    </div>
                  )}
                </div>
              </div>

              {/* PAYMENT METHODS & SETTLEMENT */}
              <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#1E3A8A]/50 pb-2">
                  <span className="text-xs font-bold text-blue-400 flex items-center gap-2">
                    <Wallet className="w-4 h-4" />
                    <span>طريقة سداد المورد والحساب المنفذ (Payment Method)</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSetPaidQuick("FULL")}
                      className="text-[11px] px-2.5 py-1 bg-blue-950 text-blue-300 border border-blue-800 rounded hover:bg-blue-900 whitespace-nowrap transition-colors"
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

                {/* Method Pills */}
                <div>
                  <label className="block text-xs text-slate-400 mb-2 font-medium">
                    اختر وسيلة الدفع أو التحويل:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {/* Bank Transfer */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("BANK_TRANSFER");
                        setPurPaymentAccountId(bankAccounts[0]?.glAccountId || "110201");
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "BANK_TRANSFER"
                          ? "bg-indigo-600/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Building2 className="w-4 h-4 text-indigo-400" />
                      <span>حوالة مصرفية / بنك</span>
                    </button>

                    {/* Cash */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("CASH");
                        setPurPaymentAccountId(cashVaults[0]?.glAccountId || "110101");
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "CASH"
                          ? "bg-emerald-600/20 border-emerald-500 text-emerald-300 shadow-md shadow-emerald-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <DollarSign className="w-4 h-4 text-emerald-400" />
                      <span>نقداً (الخزينة)</span>
                    </button>

                    {/* Jawwali Wallet */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("WALLET_JAWWALI");
                        setPurWalletName("محفظة جوالي");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_JAWWALI", accounts, "110205"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_JAWWALI"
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
                        setPurPaymentMethod("WALLET_JEEB");
                        setPurWalletName("محفظة جيب");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_JEEB", accounts, "110206"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_JEEB"
                          ? "bg-blue-600/20 border-blue-500 text-blue-300 shadow-md shadow-blue-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-blue-400" />
                      <span>محفظة جيب</span>
                    </button>

                    {/* Flousak */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("WALLET_FLOUSAK");
                        setPurWalletName("محفظة فلوسك");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_FLOUSAK", accounts, "110208"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_FLOUSAK"
                          ? "bg-teal-600/20 border-teal-500 text-teal-300"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-teal-400" />
                      <span>محفظة فلوسك</span>
                    </button>

                    {/* OneCash */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("WALLET_ONECASH");
                        setPurWalletName("محفظة كاش / ون كاش");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_ONECASH", accounts, "110207"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_ONECASH"
                          ? "bg-cyan-600/20 border-cyan-500 text-cyan-300"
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
                        setPurPaymentMethod("WALLET_MFLOOS");
                        setPurWalletName("إم فلوس / محفظتي");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_MFLOOS", accounts, "110211"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_MFLOOS"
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
                        setPurPaymentMethod("WALLET_PAYPAL");
                        setPurWalletName("PayPal");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_PAYPAL", accounts, "110209"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_PAYPAL"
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
                        setPurPaymentMethod("WALLET_APPLE_PAY");
                        setPurWalletName("Apple Pay");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("WALLET_APPLE_PAY", accounts, "110210"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_APPLE_PAY"
                          ? "bg-slate-800/80 border-[#C9A227] text-slate-100 shadow-md"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Wallet className="w-4 h-4 text-[#C9A227]" />
                      <span>Apple Pay</span>
                    </button>

                    {/* Al-Najm Exchange */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("WALLET_OTHER");
                        setPurWalletName("صرافة النجم");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("EXCHANGE_ALNAJM", accounts, "110212"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_OTHER" && purPaymentAccountId === "110212"
                          ? "bg-amber-600/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Building2 className="w-4 h-4 text-amber-400" />
                      <span>صرافة النجم</span>
                    </button>

                    {/* Al-Anwa Exchange */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("WALLET_OTHER");
                        setPurWalletName("صرافة العنوة");
                        setPurPaymentAccountId(resolvePaymentMethodToGLAccountId("EXCHANGE_ALANWA", accounts, "110213"));
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "WALLET_OTHER" && purPaymentAccountId === "110213"
                          ? "bg-amber-600/20 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Building2 className="w-4 h-4 text-amber-300" />
                      <span>صرافة العنوة</span>
                    </button>

                    {/* Check */}
                    <button
                      type="button"
                      onClick={() => setPurPaymentMethod("CHECK")}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "CHECK"
                          ? "bg-purple-600/20 border-purple-500 text-purple-300"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <CreditCard className="w-4 h-4 text-purple-400" />
                      <span>شيك بنكي</span>
                    </button>

                    {/* Credit */}
                    <button
                      type="button"
                      onClick={() => {
                        setPurPaymentMethod("CREDIT");
                        setIsManualPaidOverride(true);
                        setPurPaidAmount(0);
                      }}
                      className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 transition-all ${
                        purPaymentMethod === "CREDIT"
                          ? "bg-rose-600/20 border-rose-500 text-rose-300 shadow-md shadow-rose-500/10"
                          : "bg-[#112240] border-[#1E3A8A]/50 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Clock className="w-4 h-4 text-rose-400" />
                      <span>آجل (ذمة المورد)</span>
                    </button>
                  </div>
                </div>

                {/* Amounts & Accounts */}
                {purPaymentMethod.startsWith("WALLET") && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 pb-2 border-b border-[#1E3A8A]/50">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">رقم المحفظة / الهاتف</label>
                      <input
                        type="text"
                        value={purWalletNumber}
                        onChange={(e) => setPurWalletNumber(e.target.value)}
                        placeholder="رقم الهاتف أو المحفظة..."
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">البريد الإلكتروني (إن وجد)</label>
                      <input
                        type="email"
                        value={purWalletEmail}
                        onChange={(e) => setPurWalletEmail(e.target.value)}
                        placeholder="email@example.com"
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 text-left"
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      حساب الصرف (بنك / خزينة / محفظة / صرافة)
                    </label>
                    <select
                      value={purPaymentAccountId}
                      onChange={(e) => setPurPaymentAccountId(e.target.value)}
                      className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
                    >
                      <optgroup label="الحسابات البنكية">
                        {paymentInstrumentOptions.filter((o) => o.group === "BANK").map((o) => (
                          <option key={o.id} value={o.id}>
                            [{o.code}] {o.label} ({o.currency})
                          </option>
                        ))}
                      </optgroup>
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
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-emerald-400 mb-1 font-medium">
                      المبلغ المسدد للمورد الآن ({getActiveCurrencySymbol()}) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={purPaidAmount}
                      onChange={(e) => {
                        setIsManualPaidOverride(true);
                        setPurPaidAmount(Number(e.target.value) || 0);
                      }}
                      className="w-full bg-[#0A192F] border border-emerald-500/50 rounded-xl px-3 py-2 text-xs text-emerald-300 font-mono tabular-nums font-bold focus:outline-none focus:border-emerald-400 text-left transition-colors"
                      required
                    />
                    {!isYerCurrency(purCurrency) && (
                      <div className="mt-1 text-[10px] text-emerald-400 font-mono tabular-nums text-left">
                        ≈ {purPaidAmountYER.toLocaleString()} ر.ي
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs text-rose-400 mb-1 font-medium">
                      المبلغ المتبقي (ذمة للمورد)
                    </label>
                    <div className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-rose-400 font-mono tabular-nums font-bold text-left flex items-center justify-between">
                      <span>{formatNumberOnly(purRemainingAmount)} {getActiveCurrencySymbol()}</span>
                      <span className="text-[10px] text-slate-400 font-sans">
                        {purRemainingAmount === 0 ? "مسدد بالكامل" : "مستحق للمورد"}
                      </span>
                    </div>
                    {!isYerCurrency(purCurrency) && purRemainingAmount > 0 && (
                      <div className="mt-1 text-[10px] text-rose-300 font-mono tabular-nums text-left">
                        ≈ {purRemainingAmountYER.toLocaleString()} ر.ي
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Attachments & Notes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">المرفقات والصور (اختياري)</label>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    onChange={(e) => {
                      if (e.target.files) {
                        const filesArray = Array.from(e.target.files).map(f => URL.createObjectURL(f as File));
                        setPurAttachments(prev => [...prev, ...filesArray]);
                      }
                    }}
                    className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-blue-500 file:mr-4 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-900/50 file:text-blue-300 hover:file:bg-blue-900/70 transition-colors"
                  />
                  {purAttachments.length > 0 && (
                    <div className="flex gap-2 mt-2 flex-wrap">
                      {purAttachments.map((url, idx) => (
                        <div key={idx} className="relative group">
                          <img src={url} alt="Attachment" className="w-12 h-12 object-cover rounded border border-[#1E3A8A]/50" />
                          <button
                            type="button"
                            onClick={() => setPurAttachments(prev => prev.filter((_, i) => i !== idx))}
                            className="absolute -top-1 -right-1 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">ملاحظات وبيان الفاتورة</label>
                  <textarea
                    rows={2}
                    value={purNotes}
                    onChange={(e) => setPurNotes(e.target.value)}
                    placeholder="ملاحظات حول الشحنة، سند الاستلام المخزني..."
                    className="w-full bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3 text-xs text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>
              </div>

            </form>
        </WindowModal>
      )}

      {/* DETAILS MODAL */}
      {selectedPurchaseDetails && (
        <WindowModal
          isOpen={true}
          onClose={() => setSelectedPurchaseDetails(null)}
          title={`تفاصيل فاتورة المشتريات: ${selectedPurchaseDetails.invoiceNumber}`}
          icon={<FileSpreadsheet className="w-4 h-4 text-[#C9A227]" />}
          maxWidthClass="max-w-2xl"
          bodyClassName="space-y-4 text-right"
        >

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
                <span className="text-slate-400">المورد:</span>
                <div className="font-bold text-slate-200 mt-1">{selectedPurchaseDetails.vendorName}</div>
              </div>
              <div className="p-3 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
                <span className="text-slate-400">تاريخ التوريد:</span>
                <div className="font-mono font-bold text-blue-400 mt-1 tabular-nums">
                  {formatDate(selectedPurchaseDetails.date)}
                  <div className="text-[10px] text-slate-400 font-normal">
                    {formatDualDate(selectedPurchaseDetails.date)}
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
              <table className="w-full min-w-[520px] text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr>
                    <th className="p-2.5 whitespace-nowrap">البيان</th>
                    <th className="p-2.5 text-center whitespace-nowrap">الكمية</th>
                    <th className="p-2.5 text-left whitespace-nowrap">السعر</th>
                    <th className="p-2.5 text-left whitespace-nowrap">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {selectedPurchaseDetails.items?.map((item, idx) => (
                    <tr key={idx} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="p-2.5 text-slate-200">
                        <div>{item.description}</div>
                        {item.unitHierarchyBreakdown && (
                          <div className="text-[10px] text-emerald-400 font-mono mt-0.5">
                            {item.unitHierarchyBreakdown}
                          </div>
                        )}
                      </td>
                      <td className="p-2.5 text-center font-mono text-slate-200 tabular-nums">
                        {item.billingQuantity ?? item.quantity} {item.selectedUnit || ""}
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

            <div className="p-3.5 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50 space-y-1.5 text-xs">
              {selectedPurchaseDetails.documentCurrency &&
                selectedPurchaseDetails.documentCurrency !== selectedPurchaseDetails.currency && (
                  <div className="flex justify-between text-[#C9A227] pb-1 border-b border-[#1E3A8A]/40">
                    <span>عملة المستند الأصلية / سعر الصرف:</span>
                    <span className="font-mono tabular-nums">
                      {selectedPurchaseDetails.documentCurrency} (×{selectedPurchaseDetails.exchangeRate})
                    </span>
                  </div>
                )}
              <div className="flex justify-between text-slate-400">
                <span>مجموع المواد:</span>
                <span className="font-mono tabular-nums">{formatNumberOnly(selectedPurchaseDetails.subtotal)}</span>
              </div>
              {(selectedPurchaseDetails.purchaseExpenseAmount || 0) > 0 && (
                <div className="flex justify-between text-purple-300">
                  <span>مصاريف الشحن والاستيراد:</span>
                  <span className="font-mono tabular-nums">+{formatNumberOnly(selectedPurchaseDetails.purchaseExpenseAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#C9A227] font-bold pt-1 border-t border-[#1E3A8A]/50">
                <span>الإجمالي الكلي:</span>
                <span className="font-mono tabular-nums">
                  {formatMoney(selectedPurchaseDetails.totalAmount, selectedPurchaseDetails.currency, currencies)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>المسدد للمورد:</span>
                <span className="font-mono tabular-nums">{formatNumberOnly(selectedPurchaseDetails.paidAmount || 0)}</span>
              </div>
              <div className="flex justify-between text-rose-400 font-bold">
                <span>المتبقي ذمة للمورد:</span>
                <span className="font-mono tabular-nums">{formatNumberOnly(selectedPurchaseDetails.remainingAmount || 0)}</span>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:flex-wrap sm:justify-end gap-2 pt-2">
              {onShareDocument && (
                <button
                  onClick={() => {
                    onShareDocument({
                      type: "INVOICE",
                      data: selectedPurchaseDetails,
                      recipientName: selectedPurchaseDetails.vendorName,
                      recipientPhone: selectedPurchaseDetails.vendorPhone,
                    });
                    setSelectedPurchaseDetails(null);
                  }}
                  className="min-h-[40px] px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-md active:scale-95"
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
                      await exportInvoiceToPdf("INVOICE", selectedPurchaseDetails, currencies);
                    } finally {
                      setIsExportingPdf(false);
                    }
                  }, 50);
                }}
                className="min-h-[40px] px-3 py-2 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-md active:scale-95 disabled:opacity-50"
              >
                <FileDown className={`w-4 h-4 ${isExportingPdf ? "animate-pulse" : ""}`} />
                <span>{isExportingPdf ? "جاري التصدير (خلفية)..." : "تصدير كـ PDF"}</span>
              </button>
              <button
                onClick={() => {
                  onPrintDocument("INVOICE", selectedPurchaseDetails);
                  setSelectedPurchaseDetails(null);
                }}
                className="min-h-[40px] px-4 py-2 bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] rounded-xl text-xs font-black flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Printer className="w-4 h-4" />
                طباعة الفاتورة
              </button>
            </div>
        </WindowModal>
      )}

      {/* Modal: Quick Add Vendor / Creditor */}
      <QuickAddVendorModal
        isOpen={showQuickAddVendor}
        onClose={() => setShowQuickAddVendor(false)}
        currencies={currencies}
        existingVendors={vendors}
        onVendorCreated={(newVendor) => {
          onAddVendor?.(newVendor);
          setPurVendorId(newVendor.id);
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
          const convertedCost = convertAmountToPurchaseCurrency(
            Number(newItem.purchasePrice ?? newItem.costPrice ?? 0),
            newItem.currency,
            purExchangeRate,
            purCurrency
          );
          if (activeRowForItemAdd) {
            updatePurchaseItem(activeRowForItemAdd, "description", newItem.nameAr);
            updatePurchaseItem(activeRowForItemAdd, "inventoryItemId", newItem.id);
            updatePurchaseItem(activeRowForItemAdd, "unitPrice", convertedCost);
          } else {
            // Append as new invoice line item
            setPurItems((prev) => [
              ...prev,
              {
                id: `item-${Date.now()}`,
                description: newItem.nameAr,
                selectedUnit: baseUnit,
                unitConversionFactor: 1,
                baseUnitQuantity: convertToBaseUnit(1, baseUnit, baseUnit, 1),
                unitHierarchyBreakdown: `1 ${baseUnit}`,
                quantity: 1,
                unitPrice: convertedCost,
                total: convertedCost,
                inventoryItemId: newItem.id,
                materialNumber: newItem.code,
              },
            ]);
          }
          setActiveRowForItemAdd(null);
        }}
      />

      <CameraInvoiceScannerModal
        isOpen={showCameraScannerModal}
        onClose={() => setShowCameraScannerModal(false)}
        vendors={vendors.map((v) => ({
          id: v.id,
          name: v.nameAr || v.name || "مورد",
        }))}
        onSaveAsPurchaseInvoice={handleSaveScannedPurchaseInvoice}
        onApplyToForm={handleApplyScannedToForm}
        currencyLabel={
          currencies.find((c) => c.code === displayCurrency)?.symbol || displayCurrency
        }
      />
    </div>
  );
};
