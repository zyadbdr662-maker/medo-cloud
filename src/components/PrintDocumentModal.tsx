import React, { useState, useEffect } from "react";
import {
  Printer,
  X,
  Share2,
  Smartphone,
  Check,
  Copy,
  FileDown,
  Mail,
  Sun,
  Moon,
  FileText,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Table,
  LayoutGrid,
} from "lucide-react";
import { CurrencyCode, CurrencyInfo, SystemSettings } from "../types/erp";
import { formatMoney, formatNumberOnly } from "../services/erpStorage";
import {
  formatInvoiceMessage,
  formatVoucherMessage,
  sendViaWhatsApp,
  sendViaSMS,
  copyShareText,
} from "../services/shareService";
import { exportElementToPdf, getTodayFormattedDate } from "../services/pdfExporter";
import { QRCodeSVG } from "qrcode.react";
import { formatCalendarDate, formatDualDate } from "../utils/calendarUtils";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { universalPrint } from "../utils/printHelper";

interface PrintDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  documentType: "JOURNAL" | "RECEIPT" | "PAYMENT" | "INVOICE" | "STATEMENT" | null;
  documentData: any;
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  onOpenShareModal?: (data: any) => void;
  isDarkMode?: boolean;
  systemSettings?: SystemSettings;
}

export const PrintDocumentModal: React.FC<PrintDocumentModalProps> = ({
  isOpen,
  onClose,
  documentType,
  documentData,
  currencies,
  displayCurrency,
  onOpenShareModal,
  isDarkMode = true,
  systemSettings,
}) => {
  // Visual preview mode toggle: LIGHT (الوضع المشرق) vs DARK (الوضع الليلي)
  const [previewMode, setPreviewMode] = useState<"LIGHT" | "DARK">(isDarkMode ? "DARK" : "LIGHT");
  const [copied, setCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Zoom & Screen-Fit state for Android, Windows, and browsers
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [fitToScreen, setFitToScreen] = useState<boolean>(true);
  const [mobileItemView, setMobileItemView] = useState<"AUTO" | "CARDS" | "TABLE">("AUTO");

  // Android Hardware Back Button + Browser History + ESC Key Listener
  useEffect(() => {
    if (!isOpen) return;

    // Push history entry so pressing Android back button or gesture closes the modal
    try {
      window.history.pushState({ modal: "print-invoice" }, "");
    } catch (e) {
      console.warn("History push warning:", e);
    }

    const handlePopState = () => {
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Electronic Signature state hooks
  const [sigType, setSigType] = useState<"NONE" | "TEXT" | "IMAGE">(
    () => systemSettings?.signatureType || (localStorage.getItem("mdo_print_sig_type") as "NONE" | "TEXT" | "IMAGE") || "TEXT"
  );
  const [sigText, setSigText] = useState(
    () => systemSettings?.signatureText || localStorage.getItem("mdo_print_sig_text") || "المدير العام: م. زياد بدر"
  );
  const [sigImage, setSigImage] = useState(
    () => systemSettings?.signatureImage || localStorage.getItem("mdo_print_sig_image") || ""
  );
  const [showSigSettings, setShowSigSettings] = useState(false);

  // Dynamic Branch Print & Header/Footer Customizer state
  const [showPrintCustomizer, setShowPrintCustomizer] = useState(false);
  const [paperFormat, setPaperFormat] = useState<"A4" | "THERMAL_80MM">("A4");

  const activeTenantDetails = TenantIsolationService.getActiveTenantDetails();

  const [headerCompanyAr, setHeaderCompanyAr] = useState(() => {
    return localStorage.getItem("mdo_print_header_ar") || systemSettings?.companyNameAr || activeTenantDetails.nameAr;
  });
  const [headerSubtitleAr, setHeaderSubtitleAr] = useState(() => {
    return localStorage.getItem("mdo_print_sub_ar") || "الفرع الرئيسي - قسم التوريدات والخدمات التجارية";
  });
  const [headerCompanyEn, setHeaderCompanyEn] = useState(() => {
    return localStorage.getItem("mdo_print_header_en") || systemSettings?.companyNameEn || activeTenantDetails.nameEn;
  });
  const [headerSubtitleEn, setHeaderSubtitleEn] = useState(() => {
    return localStorage.getItem("mdo_print_sub_en") || "Building Materials & Commercial Supplies";
  });
  const [headerPhone, setHeaderPhone] = useState(() => {
    return localStorage.getItem("mdo_print_phone") || systemSettings?.phone || activeTenantDetails.phone;
  });
  const [headerTaxReg, setHeaderTaxReg] = useState(() => {
    return localStorage.getItem("mdo_print_tax_reg") || `س.ت: ${systemSettings?.commercialRegister || activeTenantDetails.commercialReg} | ضريبي: ${systemSettings?.taxNumber || activeTenantDetails.taxNumber}`;
  });

  const [logoType, setLogoType] = useState<"DEFAULT_CREST" | "CUSTOM_IMAGE" | "TEXT_BADGE">(
    () => (localStorage.getItem("mdo_print_logo_type") as any) || "DEFAULT_CREST"
  );
  const [logoImage, setLogoImage] = useState<string>(
    () => localStorage.getItem("mdo_print_logo_img") || ""
  );
  const [footerTermsAr, setFooterTermsAr] = useState<string>(
    () => localStorage.getItem("mdo_print_footer_terms") || "البضاعة المباعة لا ترد ولا تستبدل إلا وفق الشروط المعتمدة | شكراً لتعاملكم معنا"
  );
  const [showWatermark, setShowWatermark] = useState<boolean>(
    () => localStorage.getItem("mdo_print_watermark_show") !== "false"
  );
  const [watermarkText, setWatermarkText] = useState<string>(
    () => localStorage.getItem("mdo_print_watermark_text") || "مستند معتمد رسمياً"
  );

  // Synchronize dynamic print fields when systemSettings or documentData changes
  useEffect(() => {
    const activeTenantMeta = TenantIsolationService.getActiveTenantDetails();
    const effectiveCompanyAr = systemSettings?.companyNameAr || activeTenantMeta.nameAr;
    const effectiveCompanyEn = systemSettings?.companyNameEn || activeTenantMeta.nameEn;
    const effectivePhone = systemSettings?.phone || activeTenantMeta.phone;
    const effectiveCr = systemSettings?.commercialRegister || activeTenantMeta.commercialReg;
    const effectiveTax = systemSettings?.taxNumber || activeTenantMeta.taxNumber;

    if (effectiveCompanyAr) {
      setHeaderCompanyAr(effectiveCompanyAr);
    }
    if (effectiveCompanyEn) {
      setHeaderCompanyEn(effectiveCompanyEn);
    }
    if (effectivePhone) {
      setHeaderPhone(effectivePhone);
    }
    if (effectiveCr || effectiveTax) {
      setHeaderTaxReg(`س.ت: ${effectiveCr || "---"} | ضريبي: ${effectiveTax || "---"}`);
    }
    if (documentData?.branchName || documentData?.branch) {
      const bName = documentData.branchName || documentData.branch;
      if (bName && typeof bName === "string" && !localStorage.getItem("mdo_print_sub_ar_user")) {
        setHeaderSubtitleAr(`فرع: ${bName} - قسم التوريدات والخدمات`);
      }
    }
  }, [systemSettings, documentData]);

  // Persist print customizer choices to localStorage
  useEffect(() => { localStorage.setItem("mdo_print_header_ar", headerCompanyAr); }, [headerCompanyAr]);
  useEffect(() => { localStorage.setItem("mdo_print_sub_ar", headerSubtitleAr); }, [headerSubtitleAr]);
  useEffect(() => { localStorage.setItem("mdo_print_header_en", headerCompanyEn); }, [headerCompanyEn]);
  useEffect(() => { localStorage.setItem("mdo_print_sub_en", headerSubtitleEn); }, [headerSubtitleEn]);
  useEffect(() => { localStorage.setItem("mdo_print_phone", headerPhone); }, [headerPhone]);
  useEffect(() => { localStorage.setItem("mdo_print_tax_reg", headerTaxReg); }, [headerTaxReg]);
  useEffect(() => { localStorage.setItem("mdo_print_logo_type", logoType); }, [logoType]);
  useEffect(() => {
    if (logoImage) localStorage.setItem("mdo_print_logo_img", logoImage);
    else localStorage.removeItem("mdo_print_logo_img");
  }, [logoImage]);
  useEffect(() => { localStorage.setItem("mdo_print_footer_terms", footerTermsAr); }, [footerTermsAr]);
  useEffect(() => { localStorage.setItem("mdo_print_watermark_show", String(showWatermark)); }, [showWatermark]);
  useEffect(() => { localStorage.setItem("mdo_print_watermark_text", watermarkText); }, [watermarkText]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoImage(reader.result as string);
        setLogoType("CUSTOM_IMAGE");
      };
      reader.readAsDataURL(file);
    }
  };

  // Synchronize when systemSettings changes
  useEffect(() => {
    if (systemSettings) {
      if (systemSettings.signatureType) setSigType(systemSettings.signatureType);
      if (systemSettings.signatureText) setSigText(systemSettings.signatureText);
      if (systemSettings.signatureImage !== undefined) setSigImage(systemSettings.signatureImage || "");
    }
  }, [systemSettings]);

  // Synchronize signature changes to localStorage
  useEffect(() => {
    localStorage.setItem("mdo_print_sig_type", sigType);
  }, [sigType]);

  useEffect(() => {
    localStorage.setItem("mdo_print_sig_text", sigText);
  }, [sigText]);

  useEffect(() => {
    if (sigImage) {
      localStorage.setItem("mdo_print_sig_image", sigImage);
    } else {
      localStorage.removeItem("mdo_print_sig_image");
    }
  }, [sigImage]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSigImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Synchronize with external theme when opening
  useEffect(() => {
    if (isOpen) {
      setPreviewMode(isDarkMode ? "DARK" : "LIGHT");
    }
  }, [isOpen, isDarkMode]);

  if (!isOpen || !documentType || !documentData) return null;

  const isLight = previewMode === "LIGHT";

  // Palette constants according to executive specifications:
  // Light Mode:
  // - Background: #FFFFFF
  // - Border: #E0E6ED
  // - Titles: #0A2540
  // - Body: #1A2B4C
  // - Secondary (dates, meta): #4A5B6F
  // - Table Header: #0A2540 (bg) / #FFFFFF (text)
  // - Table Body: #1A2B4C
  // - Footer: #6B7A8F
  //
  // Dark Mode:
  // - Background: #1E2A3A
  // - Border: #2A3F5F
  // - Titles: #FFFFFF
  // - Body: #E8ECF1
  // - Secondary (dates, meta): #B0C4DE
  // - Table Header: #1A3A6A (bg) / #FFFFFF (text)
  // - Table Body: #E8ECF1
  // - Footer: #8A9BB0

  const colors = {
    canvasBg: isLight ? "#FFFFFF" : "#1E2A3A",
    border: isLight ? "#CBD5E1" : "#2A3F5F",
    cardBg: isLight ? "#F8FAFC" : "#162231",
    title: isLight ? "#0A2540" : "#FFFFFF",
    body: isLight ? "#1A2B4C" : "#E8ECF1",
    secondary: isLight ? "#4A5B6F" : "#B0C4DE",
    thBg: isLight ? "#F8FAFC" : "#1A3A6A",
    thText: isLight ? "#0A2540" : "#FFFFFF",
    tdText: isLight ? "#000000" : "#E8ECF1",
    tdAltBg: isLight ? "#F8FAFC" : "#141D2B",
    tdTotalBg: isLight ? "#F1F5F9" : "#162231",
    signatureText: isLight ? "#0A2540" : "#FFFFFF",
    signatureLine: isLight ? "#4A5B6F" : "#B0C4DE",
    footerText: isLight ? "#6B7A8F" : "#8A9BB0",
  };

  const handlePrint = () => {
    const wasDark = previewMode === "DARK";
    if (wasDark) setPreviewMode("LIGHT");

    setTimeout(() => {
      universalPrint("printable-invoice", undefined, () => {
        if (wasDark) setPreviewMode("DARK");
      });
    }, 100);
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    const canvasEl = document.getElementById("printable-invoice") || document.getElementById("printable-document-canvas");
    const wasDark = previewMode === "DARK";
    if (wasDark) {
      setPreviewMode("LIGHT");
      await new Promise((r) => setTimeout(r, 150));
    }
    if (canvasEl) {
      canvasEl.classList.add("pdf-exporting-official");
    }
    const docNum =
      documentData.invoiceNumber ||
      documentData.voucherNumber ||
      documentData.entryNumber ||
      "001";
    const filename = `مستند_${documentType}_${docNum}_${new Date().toISOString().split("T")[0]}.pdf`;
    try {
      await exportElementToPdf("printable-invoice", filename);
    } finally {
      if (canvasEl) {
        canvasEl.classList.remove("pdf-exporting-official");
      }
      if (wasDark) {
        setPreviewMode("DARK");
      }
      setIsExporting(false);
    }
  };

  const getShareText = (format: "WHATSAPP" | "SMS") => {
    const tenantOverride = systemSettings
      ? {
          nameAr: systemSettings.companyNameAr,
          nameEn: systemSettings.companyNameEn,
          phone: systemSettings.phone,
          address: systemSettings.address,
        }
      : undefined;

    if (documentType === "INVOICE") {
      return formatInvoiceMessage(documentData, currencies, format, tenantOverride);
    }
    if (documentType === "RECEIPT" || documentType === "PAYMENT") {
      return formatVoucherMessage(documentData, currencies, format, tenantOverride);
    }
    const compName = systemSettings?.companyNameAr || activeTenantDetails.nameAr;
    return `${compName} - مستند رسمي رقم ${
      documentData.voucherNumber || documentData.entryNumber || documentData.invoiceNumber
    }`;
  };

  const handleDirectWhatsApp = () => {
    const phone = documentData.customerPhone || documentData.vendorPhone || documentData.phone || "";
    const text = getShareText("WHATSAPP");
    sendViaWhatsApp(phone, text);
  };

  const handleDirectSMS = () => {
    const phone = documentData.customerPhone || documentData.vendorPhone || documentData.phone || "";
    const text = getShareText("SMS");
    sendViaSMS(phone, text);
  };

  const handleDirectEmail = () => {
    const text = getShareText("WHATSAPP");
    const compName = systemSettings?.companyNameAr || activeTenantDetails.nameAr;
    const subject = `مستند رسمي - ${compName}`;
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
      text
    )}`;
  };

  const handleCopyText = async () => {
    const text = getShareText("WHATSAPP");
    const ok = await copyShareText(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const isStatementDoc =
    documentType === "STATEMENT" ||
    documentData?.documentKind === "STATEMENT" ||
    (documentType === "INVOICE" &&
      !Array.isArray(documentData?.items) &&
      (Array.isArray(documentData?.statementRows) || documentData?.currentBalance !== undefined));

  const docNumber =
    documentData.statementNumber ||
    documentData.voucherNumber ||
    documentData.entryNumber ||
    documentData.invoiceNumber ||
    documentData.code ||
    documentData.id ||
    "JV-INV-SALES-2026-0004";

  const rawDate = documentData.date || documentData.issueDate || new Date().toISOString().split("T")[0];
  const docDate = formatCalendarDate(rawDate);
  const docDualTooltip = formatDualDate(rawDate);

  const todayPrintDate = getTodayFormattedDate();

  let docTitle = "سند قيد محاسبي عام (Journal)";
  if (isStatementDoc) {
    docTitle =
      documentData?.partyType === "VENDOR"
        ? "كشف حساب مورد تفصيلي (Vendor Account Statement)"
        : "كشف حساب عميل تفصيلي (Customer Account Statement)";
  } else if (documentType === "JOURNAL") {
    docTitle = "سند قيد محاسبي عام (Journal)";
  } else if (documentType === "RECEIPT") {
    docTitle = "سند قبض مالي رسمي (Receipt Voucher)";
  } else if (documentType === "PAYMENT") {
    docTitle = "سند صرف مالي رسمي (Payment Voucher)";
  } else if (documentType === "INVOICE") {
    if (documentData.type === "SALES_RETURN") {
      docTitle = "فاتورة مرتجع مبيعات رسمية (Sales Return Invoice)";
    } else if (documentData.type === "PURCHASE") {
      docTitle = "فاتورة مشتريات تجارية (Purchase Bill)";
    } else if (documentData.type === "PURCHASE_RETURN") {
      docTitle = "فاتورة مرتجع مشتريات (Purchase Return Invoice)";
    } else {
      docTitle = "فاتورة مبيعات ضريبية (Tax Sales Invoice)";
    }
  }

  const statementDescription =
    documentData.description ||
    documentData.notes ||
    (isStatementDoc
      ? `كشف حركة الحساب التفصيلي للطرف (${documentData.nameAr || documentData.partyName || documentData.customerName || documentData.vendorName || "الطرف"})`
      : documentType === "INVOICE"
      ? `فاتورة مبيعات رقم ${docNumber} للعميل ${documentData.customerName || "العميل النقدي"}`
      : "قيد محاسبي معتمد في نظام المحاسبة والإدارة المتكامل");

  return (
    <div
      data-print-backdrop="true"
      className="fixed inset-0 z-50 flex flex-col items-center justify-start p-1.5 sm:p-4 md:p-6 bg-slate-950/90 backdrop-blur-md overflow-y-auto print:bg-white print:p-0 print:m-0 print:static print:block print:overflow-visible print:border-none print:shadow-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-print-modal="true"
        className="bg-slate-900 border border-slate-800/90 rounded-2xl sm:rounded-3xl w-full max-w-5xl shadow-2xl p-2.5 sm:p-6 text-right my-1 sm:my-4 print:bg-white print:border-none print:shadow-none print:p-0 print:my-0 print:m-0 print:w-full print:max-w-none print:rounded-none relative flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ACTION TOOLBAR (Hidden in Print) */}
        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-2 mb-4 print:hidden">
          {/* Right: Unmistakable Back Button + Document indicator */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {/* PROMINENT BACK BUTTON (زر رجوع أساسي وسهل الوصول في رأس الصفحة) */}
            <button
              id="btn-modal-back-main"
              type="button"
              onClick={onClose}
              className="flex items-center gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-gradient-to-r from-rose-600 via-rose-700 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs sm:text-sm shadow-lg shadow-rose-950/50 border border-rose-400/50 active:scale-95 transition-all cursor-pointer group"
              title="الرجوع إلى النظام وإغلاق الفاتورة (مفتاح Esc أو زر الرجوع بالهاتف)"
            >
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-white rotate-180 group-hover:-translate-x-0.5 transition-transform" />
              <span>الرجوع إلى النظام (إغلاق)</span>
            </button>

            {/* Document Indicator */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/80 text-xs text-slate-300">
              <FileText className="w-4 h-4 text-emerald-400" />
              <span className="font-bold text-white">{docTitle}</span>
              <span className="text-slate-500">|</span>
              <span className="font-mono text-amber-400 font-bold">{docNumber}</span>
            </div>
          </div>

          {/* Center & Left: Screen Adapt & Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Screen Adapt / Auto Fit Toggle for Android, Windows, Tablets */}
            <div className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700 shadow-inner">
              <button
                type="button"
                onClick={() => {
                  setFitToScreen(!fitToScreen);
                  if (!fitToScreen) setZoomLevel(100);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  fitToScreen
                    ? "bg-emerald-600 text-white shadow"
                    : "text-slate-300 hover:text-white"
                }`}
                title="ملائمة عرض الفاتورة تلقائياً مع شاشة الهاتف والكمبيوتر والمتصفح"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">ملائمة الشاشة تلقائياً</span>
                <span className="sm:hidden">ملائمة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFitToScreen(false);
                  setZoomLevel((prev) => Math.max(60, prev - 10));
                }}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 text-xs font-bold transition cursor-pointer"
                title="تصغير (-)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setFitToScreen(false);
                  setZoomLevel(100);
                }}
                className="text-[11px] font-mono text-amber-400 font-bold px-1.5 py-0.5 hover:bg-slate-700/50 rounded transition cursor-pointer select-none"
                title="إعادة تعيين الحجم الطبيعي 100%"
              >
                {fitToScreen ? "متجاوب" : `${zoomLevel}%`}
              </button>

              <button
                type="button"
                onClick={() => {
                  setFitToScreen(false);
                  setZoomLevel((prev) => Math.min(150, prev + 10));
                }}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 text-xs font-bold transition cursor-pointer"
                title="تكبير (+)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mobile View Style Switcher: Cards vs Table */}
            {documentType === "INVOICE" && documentData.items?.length > 0 && (
              <div className="flex sm:hidden items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700">
                <button
                  type="button"
                  onClick={() => setMobileItemView(mobileItemView === "CARDS" ? "TABLE" : "CARDS")}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-purple-600/80 hover:bg-purple-500 text-white transition cursor-pointer"
                  title="التبديل بين عرض الجدول وعرض بطاقات الجوال"
                >
                  {mobileItemView === "CARDS" ? <Table className="w-3 h-3" /> : <LayoutGrid className="w-3 h-3" />}
                  <span>{mobileItemView === "CARDS" ? "عرض جدول" : "عرض بطاقات"}</span>
                </button>
              </div>
            )}

            {/* Light / Dark Mode Toggle */}
            <div className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700 shadow-inner">
              <button
                type="button"
                onClick={() => setPreviewMode("LIGHT")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isLight
                    ? "bg-white text-[#0A2540] shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
                title="معاينة المستند في الوضع المشرق (Light Mode)"
              >
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span className="hidden sm:inline">مشرق</span>
              </button>

              <button
                type="button"
                onClick={() => setPreviewMode("DARK")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  !isLight
                    ? "bg-[#1A3A6A] text-white shadow-md"
                    : "text-slate-400 hover:text-white"
                }`}
                title="معاينة المستند في الوضع الليلي (Dark Mode)"
              >
                <Moon className="w-3.5 h-3.5 text-cyan-300" />
                <span className="hidden sm:inline">ليلي</span>
              </button>
            </div>
          </div>

          {/* Left / Secondary Quick Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Direct WhatsApp Share */}
            <button
              onClick={handleDirectWhatsApp}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-md active:scale-95"
              title="مشاركة سريعة عبر واتساب"
            >
              <span>🟢</span>
              <span className="hidden sm:inline">واتساب</span>
            </button>

            {/* Direct SMS Share */}
            <button
              onClick={handleDirectSMS}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold transition-all shadow-md active:scale-95"
              title="إرسال رسالة SMS"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">SMS</span>
            </button>

            {/* Copy Button */}
            <button
              onClick={handleCopyText}
              className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
              title="نسخ تفاصيل المستند"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? "تم النسخ" : "نسخ"}</span>
            </button>

            {/* Full Share Options */}
            {onOpenShareModal && (
              <button
                onClick={() => {
                  onClose();
                  onOpenShareModal({
                    type:
                      documentType === "INVOICE"
                        ? "INVOICE"
                        : documentType === "RECEIPT" || documentType === "PAYMENT"
                        ? "VOUCHER"
                        : "JOURNAL",
                    data: documentData,
                    recipientName:
                      documentData.customerName ||
                      documentData.vendorName ||
                      documentData.beneficiaryOrPayer,
                    recipientPhone:
                      documentData.customerPhone ||
                      documentData.vendorPhone ||
                      documentData.phone,
                  });
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-800/40 text-xs font-bold transition-colors"
                title="خيارات المشاركة المتقدمة"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">مشاركة</span>
              </button>
            )}

            {/* Export as PDF Button */}
            <button
              onClick={handleExportPdf}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white text-xs font-bold transition-all shadow-md active:scale-95 disabled:opacity-50"
              title="تصدير المستند كملف PDF عالي الدقة"
            >
              <FileDown className="w-4 h-4" />
              <span>{isExporting ? "جاري التصدير..." : "تصدير PDF"}</span>
            </button>

            {/* Custom Header & Logo Settings Button */}
            <button
              onClick={() => {
                setShowPrintCustomizer(!showPrintCustomizer);
                if (showSigSettings) setShowSigSettings(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border shadow-md active:scale-95 ${
                showPrintCustomizer
                  ? "bg-blue-600 border-blue-500 text-white"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
              }`}
              title="تخصيص الهيدر والفوتر والشعار والعلامة المائية للطباعة"
            >
              <span>🎨</span>
              <span>تخصيص الهيدر والشعار</span>
            </button>

            {/* Signature Settings Button */}
            <button
              onClick={() => {
                setShowSigSettings(!showSigSettings);
                if (showPrintCustomizer) setShowPrintCustomizer(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border shadow-md active:scale-95 ${
                showSigSettings
                  ? "bg-amber-600 border-amber-500 text-white"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
              }`}
              title="إعدادات التوقيع الإلكتروني المعتمد للمستند"
            >
              <span>✍️</span>
              <span>تعديل التوقيع</span>
            </button>

            {/* Print Button */}
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md active:scale-95"
              title="طباعة المستند الورقي الرسمي"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة (Print)</span>
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ELECTRONIC SIGNATURE SETTINGS PANEL (Hidden in Print) */}
        {showSigSettings && (
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 mb-6 space-y-4 text-right animate-in slide-in-from-top-3 duration-200 print:hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h4 className="text-xs font-extrabold text-amber-400 flex items-center gap-2">
                <span>✍️</span>
                <span>إعدادات التوقيع الإلكتروني للمسؤول</span>
              </h4>
              <button 
                onClick={() => setShowSigSettings(false)}
                className="text-slate-400 hover:text-white text-xs font-bold"
              >
                إغلاق ✕
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Type Selection */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-300">نوع التوقيع التلقائي:</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSigType("NONE")}
                    className={`py-1 rounded-lg text-[10px] font-bold transition-all ${
                      sigType === "NONE" ? "bg-slate-800 text-white shadow" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    يدوي ورقي
                  </button>
                  <button
                    type="button"
                    onClick={() => setSigType("TEXT")}
                    className={`py-1 rounded-lg text-[10px] font-bold transition-all ${
                      sigType === "TEXT" ? "bg-amber-600 text-white shadow" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    نصي رقمي
                  </button>
                  <button
                    type="button"
                    onClick={() => setSigType("IMAGE")}
                    className={`py-1 rounded-lg text-[10px] font-bold transition-all ${
                      sigType === "IMAGE" ? "bg-cyan-600 text-white shadow" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    صورة توقيع
                  </button>
                </div>
              </div>

              {/* Text Input */}
              {sigType === "TEXT" && (
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-300">الاسم والصفة الوظيفية المعتمدة بالتوقيع:</label>
                  <input
                    type="text"
                    value={sigText}
                    onChange={(e) => setSigText(e.target.value)}
                    placeholder="مثال: المدير العام: م. زياد بدر"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
              )}

              {/* Image Input */}
              {sigType === "IMAGE" && (
                <div className="space-y-1.5 md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-300">رفع صورة توقيع المسؤول (يفضل PNG شفافة):</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="block w-full text-xs text-slate-400 file:mr-4 file:py-1 file:px-2 file:rounded-xl file:border-0 file:text-[10px] file:font-bold file:bg-slate-900 file:text-slate-300 hover:file:bg-slate-800"
                    />
                    {sigImage && (
                      <button
                        onClick={() => setSigImage("")}
                        className="px-2 py-1 bg-red-950/40 border border-red-800/40 text-red-400 text-[10px] rounded-lg hover:bg-red-900/40 whitespace-nowrap"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <p className="text-[10px] text-slate-400">
              * يتم حفظ تفاصيل التوقيع وتحديثها تلقائياً على كافة الفواتير والسندات في هذا المتصفح. ينصح باستخدام توقيع ذو خلفية شفافة للحصول على أفضل جودة طباعة.
            </p>
          </div>
        )}

        {/* DYNAMIC PRINT HEADER / FOOTER & LOGO CUSTOMIZER PANEL (Hidden in Print) */}
        {showPrintCustomizer && (
          <div className="bg-slate-950 border border-blue-900/60 rounded-2xl p-4 mb-6 space-y-4 text-right animate-in slide-in-from-top-3 duration-200 print:hidden">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h4 className="text-xs font-extrabold text-blue-400 flex items-center gap-2">
                <span>🎨</span>
                <span>لوحة تخصيص الهيدر والشعار للطباعة لكل فرع (Dynamic Branch Header/Footer)</span>
              </h4>
              <button 
                onClick={() => setShowPrintCustomizer(false)}
                className="text-slate-400 hover:text-white text-xs font-bold"
              >
                إغلاق ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              {/* Company/Branch Name Arabic */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">اسم المنشأة/الفرع (عربي):</label>
                <input
                  type="text"
                  value={headerCompanyAr}
                  onChange={(e) => setHeaderCompanyAr(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="مجموعة بن زياد التجارية"
                />
              </div>

              {/* Subtitle/Activity Arabic */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">نشاط/عنوان الفرع (عربي):</label>
                <input
                  type="text"
                  value={headerSubtitleAr}
                  onChange={(e) => {
                    setHeaderSubtitleAr(e.target.value);
                    localStorage.setItem("mdo_print_sub_ar_user", "true");
                  }}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="الفرع الرئيسي - الكدوي"
                />
              </div>

              {/* Company/Branch Name English */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">اسم المنشأة/الفرع (بالإنجليزية):</label>
                <input
                  type="text"
                  value={headerCompanyEn}
                  onChange={(e) => setHeaderCompanyEn(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-sans"
                  placeholder="Bin Ziad Commercial Group"
                />
              </div>

              {/* Phone numbers */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">أرقام الهواتف والتواصل:</label>
                <input
                  type="text"
                  value={headerPhone}
                  onChange={(e) => setHeaderPhone(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                  placeholder="+967 773586047 | 715779976"
                />
              </div>

              {/* Tax & CR */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">السجل التجاري والرقم الضريبي:</label>
                <input
                  type="text"
                  value={headerTaxReg}
                  onChange={(e) => setHeaderTaxReg(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                  placeholder="س.ت: 7102030 | ضريبي: 300010020"
                />
              </div>

              {/* Logo Selection Mode */}
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">نمط شعار الهيدر (Logo Style):</label>
                <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setLogoType("DEFAULT_CREST")}
                    className={`py-1 rounded-lg text-[10px] font-bold transition-all ${
                      logoType === "DEFAULT_CREST" ? "bg-blue-600 text-white shadow" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    شعار رسمي
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoType("CUSTOM_IMAGE")}
                    className={`py-1 rounded-lg text-[10px] font-bold transition-all ${
                      logoType === "CUSTOM_IMAGE" ? "bg-amber-600 text-white shadow" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    صورة شعار
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoType("TEXT_BADGE")}
                    className={`py-1 rounded-lg text-[10px] font-bold transition-all ${
                      logoType === "TEXT_BADGE" ? "bg-emerald-600 text-white shadow" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    شارة نصية
                  </button>
                </div>
              </div>

              {/* Custom Logo File Uploader */}
              {logoType === "CUSTOM_IMAGE" && (
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-[11px] font-bold text-slate-300">رفع صورة شعار الفرع (PNG / JPG):</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="block w-full text-xs text-slate-400 file:mr-4 file:py-1 file:px-2 file:rounded-xl file:border-0 file:text-[10px] file:font-bold file:bg-slate-900 file:text-slate-300 hover:file:bg-slate-800"
                    />
                    {logoImage && (
                      <button
                        type="button"
                        onClick={() => { setLogoImage(""); setLogoType("DEFAULT_CREST"); }}
                        className="px-2 py-1 bg-red-950/40 border border-red-800/40 text-red-400 text-[10px] rounded-lg hover:bg-red-900/40 whitespace-nowrap"
                      >
                        حذف الشعار
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Footer Terms */}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-300 mb-1">شروط وملاحظات الفوتر المطبوع:</label>
                <input
                  type="text"
                  value={footerTermsAr}
                  onChange={(e) => setFooterTermsAr(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500"
                  placeholder="البضاعة المباعة لا ترد ولا تستبدل إلا وفق الشروط المعتمدة"
                />
              </div>

              {/* Watermark & Paper size */}
              <div className="flex items-center justify-between sm:col-span-3 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="showWatermarkCheck"
                    checked={showWatermark}
                    onChange={(e) => setShowWatermark(e.target.checked)}
                    className="w-4 h-4 accent-blue-500 rounded cursor-pointer"
                  />
                  <label htmlFor="showWatermarkCheck" className="text-slate-200 text-xs font-bold cursor-pointer">
                    إظهار العلامة المائية الشفافة (Watermark)
                  </label>
                  {showWatermark && (
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-0.5 text-xs text-amber-400 w-44 focus:outline-none"
                    />
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-slate-300 text-xs font-bold">قياس الورق:</span>
                  <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setPaperFormat("A4")}
                      className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                        paperFormat === "A4" ? "bg-blue-600 text-white" : "text-slate-400"
                      }`}
                    >
                      A4 رسمي
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaperFormat("THERMAL_80MM")}
                      className={`px-2.5 py-0.5 rounded text-[10px] font-bold ${
                        paperFormat === "THERMAL_80MM" ? "bg-amber-600 text-white" : "text-slate-400"
                      }`}
                    >
                      حراري POS (80mm)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* DOCUMENT CANVAS CONTAINER (Responsive for Android, Windows, & Web) */}
        {/* ------------------------------------------------------------- */}
        <div className="w-full flex justify-center overflow-x-auto pb-2 sm:pb-4 print:block print:overflow-visible print:p-0 print:m-0 print:w-full print:h-auto print:bg-white">
          <div
            className="w-full transition-all duration-200 print:w-full print:max-w-none print:transform-none print:block print:p-0 print:m-0"
            style={{
              maxWidth: paperFormat === "THERMAL_80MM" ? "380px" : "900px",
              transform: !fitToScreen && zoomLevel !== 100 ? `scale(${zoomLevel / 100})` : undefined,
              transformOrigin: "top center",
            }}
          >
            <div
              id="printable-invoice"
              data-canvas-id="printable-document-canvas"
              className={`doc-canvas doc-font-cairo p-3.5 sm:p-6 md:p-8 rounded-2xl shadow-xl border transition-colors duration-200 space-y-4 sm:space-y-6 relative overflow-hidden w-full bg-white print:block print:p-0 print:m-0 print:border-none print:rounded-none print:shadow-none print:bg-white print:text-black print:w-full print:overflow-visible ${
                isLight ? "doc-mode-light" : "doc-mode-dark"
              } ${paperFormat === "THERMAL_80MM" ? "doc-paper-thermal" : ""}`}
              style={{
                backgroundColor: isLight ? "#ffffff" : colors.canvasBg,
                color: isLight ? "#000000" : colors.body,
                borderColor: colors.border,
                fontFamily: "'Cairo', 'Tajawal', 'Noto Naskh Arabic', 'Amiri', sans-serif",
                WebkitPrintColorAdjust: "exact",
                printColorAdjust: "exact",
              }}
            >
          {/* Status check for watermark display */}
          {(() => {
            const rawStatus = (documentData?.status || "").toString().toUpperCase();
            const isDraftOrPending =
              documentData?.isDraft ||
              rawStatus === "DRAFT" ||
              rawStatus === "PENDING" ||
              rawStatus === "UNPAID" ||
              rawStatus === "DRAFT_PENDING";

            const isPaidStatus = rawStatus === "PAID" || rawStatus === "POSTED" || rawStatus === "APPROVED";

            // Watermark appears ONLY when status is DRAFT or PENDING, and DISAPPEARS COMPLETELY when status is PAID
            const shouldShowWatermark = showWatermark && (isDraftOrPending || (!isPaidStatus && rawStatus !== "PAID"));
            const activeWatermarkText = "مسودة غير رسمية";

            if (!shouldShowWatermark) return null;

            return (
              <>
                <div className="doc-print-watermark hidden print:block pointer-events-none select-none">
                  {activeWatermarkText}
                </div>
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none print:hidden z-10">
                  <div className="text-3xl sm:text-5xl lg:text-6xl font-black text-rose-500/15 border-4 border-rose-500/20 px-6 py-3 rounded-2xl -rotate-12 uppercase tracking-widest text-center">
                    {activeWatermarkText}
                  </div>
                </div>
              </>
            );
          })()}

          {/* 1. Header with Dynamic Branch Branding (Responsive across Android, Windows, and Browser) */}
          <div
            className="flex flex-col sm:flex-row items-center sm:items-start justify-between pb-4 border-b-2 gap-3 text-center sm:text-right"
            style={{ borderColor: "#D4AF37" }}
          >
            {/* Arabic Info */}
            <div className="space-y-1 text-center sm:text-right flex-1 w-full sm:w-auto order-2 sm:order-1">
              <h1
                className="doc-company-title font-extrabold text-base sm:text-lg lg:text-xl"
                style={{ color: colors.title }}
              >
                🏢 {headerCompanyAr}
              </h1>
              <div
                className="doc-secondary-text text-xs sm:text-sm font-bold"
                style={{ color: colors.secondary }}
              >
                {headerSubtitleAr}
              </div>
              <div
                className="doc-meta text-[11px] sm:text-xs"
                style={{ color: colors.secondary }}
              >
                للتواصل: <span dir="ltr" className="font-mono">{headerPhone}</span>
              </div>
              {headerTaxReg && (
                <div
                  className="doc-meta text-[10px] sm:text-xs font-mono"
                  style={{ color: colors.secondary }}
                >
                  {headerTaxReg}
                </div>
              )}
            </div>

            {/* Middle: Dynamic Logo Display */}
            <div className="flex-shrink-0 mx-auto sm:mx-4 flex flex-col items-center justify-center order-1 sm:order-2 mb-1 sm:mb-0">
              {logoType === "CUSTOM_IMAGE" && logoImage ? (
                <img
                  src={logoImage}
                  alt="شعار الفرع المعتمد"
                  className="max-h-16 max-w-[120px] object-contain"
                />
              ) : logoType === "TEXT_BADGE" ? (
                <div className="px-3 py-1.5 rounded-xl bg-[#0A2540] text-[#D4AF37] font-black text-xs border border-[#D4AF37] text-center shadow-md">
                  {headerCompanyAr.slice(0, 16)}
                </div>
              ) : (
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#0A2540] text-[#D4AF37] font-black flex flex-col items-center justify-center border-2 border-[#D4AF37] shadow-md">
                  <span className="text-xs font-mono tracking-tighter">MDOtkBZ</span>
                  <span className="text-[8px] text-[#D4AF37]/90">بن زياد</span>
                </div>
              )}
            </div>

            {/* English Info */}
            <div className="text-center sm:text-left space-y-0.5 flex-1 w-full sm:w-auto order-3" dir="ltr">
              <h2
                className="font-extrabold text-xs sm:text-sm"
                style={{ color: colors.title }}
              >
                {headerCompanyEn}
              </h2>
              <div
                className="text-[10px] sm:text-[11px] font-medium"
                style={{ color: colors.secondary }}
              >
                {headerSubtitleEn}
              </div>
              <div
                className="text-[10px] sm:text-[11px]"
                style={{ color: colors.secondary }}
              >
                {headerPhone}
              </div>
            </div>
          </div>

          {/* 2. Document Title & Reference Bar (Responsive) */}
          <div
            className="p-3 sm:p-3.5 rounded-xl border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 doc-card-bg"
            style={{
              backgroundColor: colors.cardBg,
              borderColor: colors.border,
            }}
          >
            <div>
              <span
                className="text-[11px] sm:text-[12px] block doc-meta"
                style={{ color: colors.secondary }}
              >
                نوع المستند:
              </span>
              <h2
                className="doc-title text-sm sm:text-base font-black mt-0.5"
                style={{ color: colors.title }}
              >
                📄 {docTitle}
              </h2>
            </div>

            <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-1 sm:gap-1 text-xs" dir="ltr">
              <div
                className="doc-number font-mono text-xs sm:text-sm font-bold"
                style={{ color: colors.title }}
              >
                Ref: <b>{docNumber}</b>
              </div>
              <div
                className="doc-date text-right"
                dir="rtl"
                title={docDualTooltip}
                style={{ color: colors.secondary }}
              >
                الإصدار: <b>{docDate}</b>
              </div>
              <div
                className="doc-date text-right"
                dir="rtl"
                style={{ color: colors.secondary }}
              >
                الطباعة: <b>{todayPrintDate}</b>
              </div>
            </div>
          </div>

          {/* 3. General Statement (البيان العام) - 15-16px Regular */}
          <div
            className="p-3.5 rounded-xl border doc-card-bg"
            style={{
              backgroundColor: colors.cardBg,
              borderColor: colors.border,
            }}
          >
            <div
              className="doc-statement"
              style={{ color: colors.body }}
            >
              <span
                className="font-bold ml-1.5"
                style={{ color: colors.title }}
              >
                البيان العام:
              </span>
              <span>{statementDescription}</span>
            </div>
          </div>

          {/* 4. DOCUMENT BODY BASED ON TYPE */}

          {/* 4.1. JOURNAL VOUCHER (سند قيد محاسبي عام) */}
          {documentType === "JOURNAL" && (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <table
                  className="w-full border-collapse text-right doc-table"
                  style={{ borderColor: colors.border }}
                >
                  <thead>
                    <tr>
                      <th
                        className="doc-table-th text-right"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                        }}
                      >
                        رمز الحساب
                      </th>
                      <th
                        className="doc-table-th text-right"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                        }}
                      >
                        اسم الحساب
                      </th>
                      <th
                        className="doc-table-th text-center"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                        }}
                      >
                        مفتاح الترحيل (PK)
                      </th>
                      <th
                        className="doc-table-th text-left"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                        }}
                      >
                        مدين
                      </th>
                      <th
                        className="doc-table-th text-left"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                        }}
                      >
                        دائن
                      </th>
                      <th
                        className="doc-table-th text-right"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                        }}
                      >
                        شرح السطر
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {documentData.lines?.map((line: any, idx: number) => (
                      <tr
                        key={idx}
                        className={idx % 2 === 1 ? "doc-table-tr-alt" : ""}
                      >
                        <td
                          className="doc-table-td font-mono font-bold"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {line.accountCode}
                        </td>
                        <td
                          className="doc-table-td font-semibold"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {line.accountNameAr}
                        </td>
                        <td
                          className="doc-table-td text-center font-mono font-bold"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[11px]">
                            {line.postingKey || (line.debit > 0 ? "40" : "50")}
                          </span>
                        </td>
                        <td
                          className="doc-table-td text-left font-mono font-bold"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {line.debit > 0 ? formatNumberOnly(line.debit) : ""}
                        </td>
                        <td
                          className="doc-table-td text-left font-mono font-bold"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {line.credit > 0 ? formatNumberOnly(line.credit) : ""}
                        </td>
                        <td
                          className="doc-table-td"
                          style={{
                            color: colors.secondary,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {line.memo || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="doc-table-tfoot">
                    <tr>
                      <td
                        colSpan={3}
                        className="doc-table-td font-bold"
                        style={{
                          backgroundColor: colors.tdTotalBg,
                          color: colors.title,
                          borderColor: colors.border,
                        }}
                      >
                        الإجمالي:
                      </td>
                      <td
                        className="doc-table-td text-left font-mono font-bold"
                        style={{
                          backgroundColor: colors.tdTotalBg,
                          color: colors.title,
                          borderColor: colors.border,
                        }}
                      >
                        {formatNumberOnly(documentData.totalDebit)}
                      </td>
                      <td
                        className="doc-table-td text-left font-mono font-bold"
                        style={{
                          backgroundColor: colors.tdTotalBg,
                          color: colors.title,
                          borderColor: colors.border,
                        }}
                      >
                        {formatNumberOnly(documentData.totalCredit)}
                      </td>
                      <td
                        className="doc-table-td"
                        style={{
                          backgroundColor: colors.tdTotalBg,
                          borderColor: colors.border,
                        }}
                      ></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}

          {/* 4.2. STATEMENT (كشف حساب عميل / مورد بأعمدة مدين / دائن / رصيد) */}
          {isStatementDoc && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>
                    {documentData?.partyType === "VENDOR" ? "المورد / الشركة:" : "العميل / الحساب:"}
                  </div>
                  <div className="font-bold text-[14.5px] mt-1" style={{ color: colors.title }}>
                    {documentData.nameAr || documentData.partyName || documentData.customerName || documentData.vendorName || "-"}
                  </div>
                </div>
                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>رقم الهاتف / المدينة:</div>
                  <div className="font-mono font-bold text-[13.5px] mt-1" style={{ color: colors.title }}>
                    {documentData.phone || "-"} {documentData.city ? `• ${documentData.city}` : ""}
                  </div>
                </div>
                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>الرصيد الحالي المستحق:</div>
                  <div className="font-mono font-bold text-[14.5px] mt-1" style={{ color: colors.title }}>
                    {formatMoney(
                      Number(documentData.currentBalance ?? documentData.closingBalance ?? 0),
                      documentData.currency || displayCurrency,
                      currencies
                    )}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-right doc-table" style={{ borderColor: colors.border }}>
                  <thead>
                    <tr>
                      <th className="doc-table-th text-right" style={{ backgroundColor: colors.thBg, color: colors.thText, borderColor: colors.border }}>التاريخ</th>
                      <th className="doc-table-th text-right" style={{ backgroundColor: colors.thBg, color: colors.thText, borderColor: colors.border }}>البيان</th>
                      <th className="doc-table-th text-right" style={{ backgroundColor: colors.thBg, color: colors.thText, borderColor: colors.border }}>رقم المستند</th>
                      <th className="doc-table-th text-center" style={{ backgroundColor: colors.thBg, color: colors.thText, borderColor: colors.border }}>
                        {documentData?.partyType === "VENDOR" ? "مدين (سداد)" : "مدين (عليه)"}
                      </th>
                      <th className="doc-table-th text-center" style={{ backgroundColor: colors.thBg, color: colors.thText, borderColor: colors.border }}>
                        {documentData?.partyType === "VENDOR" ? "دائن (توريد)" : "دائن (له)"}
                      </th>
                      <th className="doc-table-th text-left" style={{ backgroundColor: colors.thBg, color: colors.thText, borderColor: colors.border }}>الرصيد</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.isArray(documentData.statementRows) && documentData.statementRows.length > 0 ? (
                      documentData.statementRows.map((row: any, idx: number) => (
                        <tr key={row.id || idx} className={idx % 2 === 1 ? "doc-table-tr-alt" : ""}>
                          <td className="doc-table-td font-mono" style={{ color: colors.tdText, borderColor: colors.border, backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg }}>
                            {row.date || "-"}
                          </td>
                          <td className="doc-table-td font-medium" style={{ color: colors.tdText, borderColor: colors.border, backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg }}>
                            {row.description || row.type || "-"}
                          </td>
                          <td className="doc-table-td font-mono" style={{ color: colors.tdText, borderColor: colors.border, backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg }}>
                            {row.reference || row.ref || "-"}
                          </td>
                          <td className="doc-table-td text-center font-mono" style={{ color: colors.tdText, borderColor: colors.border, backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg }}>
                            {Number(row.debit || 0) > 0 ? formatNumberOnly(Number(row.debit)) : "-"}
                          </td>
                          <td className="doc-table-td text-center font-mono" style={{ color: colors.tdText, borderColor: colors.border, backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg }}>
                            {Number(row.credit || 0) > 0 ? formatNumberOnly(Number(row.credit)) : "-"}
                          </td>
                          <td className="doc-table-td text-left font-mono font-bold" style={{ color: colors.tdText, borderColor: colors.border, backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg }}>
                            {formatNumberOnly(Number(row.balance ?? row.runningBalance ?? 0))}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="doc-table-td text-center py-4" style={{ color: colors.secondary, borderColor: colors.border }}>
                          لا توجد حركات تفصيلية مسجلة؛ الرصيد الحالي:{" "}
                          {formatMoney(Number(documentData.currentBalance ?? 0), documentData.currency || displayCurrency, currencies)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4.2b. INVOICE (فاتورة مبيعات / مشتريات / مرتجعات) */}
          {documentType === "INVOICE" && !isStatementDoc && (
            <div className="space-y-4">
              {/* Party Information Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>
                    {documentData.type === "PURCHASE" || documentData.type === "PURCHASE_RETURN"
                      ? "المورد / البائع:"
                      : "العميل / المشتري:"}
                  </div>
                  <div
                    className="font-bold text-[14.5px] mt-1"
                    style={{ color: colors.title }}
                  >
                    {documentData.customerName ||
                      documentData.vendorName ||
                      documentData.partyName ||
                      "العميل العام"}
                  </div>
                  {(documentData.soldToPartyId || documentData.payerId || documentData.partyId) && (
                    <div className="text-[10.5px] font-mono mt-1 text-slate-500 flex flex-wrap gap-2">
                      {documentData.soldToPartyId && <span>Sold-to: <b>{documentData.soldToPartyId}</b></span>}
                      {documentData.payerId && <span>Payer: <b>{documentData.payerId}</b></span>}
                    </div>
                  )}
                </div>

                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>
                    طريقة السداد / الحساب:
                  </div>
                  <div
                    className="font-bold text-[14.5px] mt-1"
                    style={{ color: colors.title }}
                  >
                    {documentData.paymentMethod === "CASH"
                      ? "نقداً (الخزينة)"
                      : documentData.paymentMethod === "WALLET"
                      ? `محفظة إلكترونية (${documentData.walletName || "سداد"})`
                      : documentData.paymentMethod === "BANK" || documentData.paymentMethod === "BANK_TRANSFER"
                      ? "تحويل مصرفي"
                      : "آجل (ذمم مدينة/دائنة)"}
                  </div>
                  {documentData.paymentTerms && (
                    <div className="text-[11px] font-medium mt-1 text-amber-600 dark:text-amber-400">
                      شروط الدفع: {documentData.paymentTerms}
                    </div>
                  )}
                </div>

                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>
                    تاريخ الاستحقاق / الفوترة:
                  </div>
                  <div
                    className="font-mono font-bold text-[14.5px] mt-1"
                    style={{ color: colors.title }}
                  >
                    {documentData.dueDate || documentData.billingDate || documentData.date || docDate}
                  </div>
                </div>
              </div>

              {/* Items Section: Mobile Cards View + Responsive Table */}
              {/* Mobile Swipe Hint */}
              <div className="sm:hidden text-center text-[11px] text-slate-400 py-1 flex items-center justify-center gap-1.5 print:hidden">
                <span>👈 اسحب الجدول أفقياً لمشاهدة كافة الأعمدة 👉</span>
              </div>

              {/* Mobile Cards View (Visible on mobile when CARDS mode active, hidden in print) */}
              {mobileItemView === "CARDS" && (
                <div className="space-y-2.5 sm:hidden print:hidden">
                  {documentData.items?.map((item: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border doc-card-bg space-y-1.5 shadow-sm text-right"
                      style={{
                        backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.cardBg,
                        borderColor: colors.border,
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-xs" style={{ color: colors.title }}>
                          #{idx + 1} {item.description || item.itemName}
                        </span>
                        <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                          {formatNumberOnly(item.total)}
                        </span>
                      </div>
                      {(item.materialNumber || item.referenceDocumentNumber) && (
                        <div className="text-[10px] font-mono text-slate-400 flex flex-wrap gap-2">
                          {item.materialNumber && <span>رقم المادة: {item.materialNumber}</span>}
                          {item.referenceDocumentNumber && <span>المرجع: {item.referenceDocumentNumber}</span>}
                        </div>
                      )}
                      <div className="flex items-center justify-between text-[11px]" style={{ color: colors.secondary }}>
                        <span>الكمية: <b>{item.billingQuantity || item.quantity} {item.unit || ""}</b></span>
                        <span>سعر الوحدة: <b>{formatNumberOnly(item.unitPrice)}</b></span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Items Table (Official table: always used in print, and on screen when in TABLE or AUTO mode) */}
              <div className={`overflow-x-auto -mx-1 px-1 sm:mx-0 sm:px-0 ${mobileItemView === "CARDS" ? "hidden sm:block print:block" : "block"}`}>
                <table
                  className="w-full border-collapse text-right doc-table"
                  style={{
                    borderColor: colors.border,
                    tableLayout: "fixed",
                    width: "100%",
                  }}
                >
                  <colgroup>
                    <col style={{ width: "6%" }} />
                    <col style={{ width: "44%" }} />
                    <col style={{ width: "14%" }} />
                    <col style={{ width: "16%" }} />
                    <col style={{ width: "20%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th
                        className="doc-table-th text-center"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                          wordBreak: "break-word",
                          overflowWrap: "break-word",
                        }}
                      >
                        #
                      </th>
                      <th
                        className="doc-table-th text-right"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                          wordBreak: "break-word",
                          overflowWrap: "break-word",
                        }}
                      >
                        بيان الصنف / الخدمة
                      </th>
                      <th
                        className="doc-table-th text-left"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                          wordBreak: "break-word",
                          overflowWrap: "break-word",
                        }}
                      >
                        الكمية
                      </th>
                      <th
                        className="doc-table-th text-left"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                          wordBreak: "break-word",
                          overflowWrap: "break-word",
                        }}
                      >
                        سعر الوحدة
                      </th>
                      <th
                        className="doc-table-th text-left"
                        style={{
                          backgroundColor: colors.thBg,
                          color: colors.thText,
                          borderColor: colors.border,
                          wordBreak: "break-word",
                          overflowWrap: "break-word",
                        }}
                      >
                        الإجمالي
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {documentData.items?.map((item: any, idx: number) => (
                      <tr
                        key={idx}
                        className={idx % 2 === 1 ? "doc-table-tr-alt" : ""}
                      >
                        <td
                          className="doc-table-td text-center font-mono"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          className="doc-table-td font-medium"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          <div>{item.description || item.itemName}</div>
                          {(item.materialNumber || item.referenceDocumentNumber) && (
                            <div className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap gap-2">
                              {item.materialNumber && <span>[صنف: {item.materialNumber}]</span>}
                              {item.referenceDocumentNumber && <span>[مرجع: {item.referenceDocumentNumber}]</span>}
                            </div>
                          )}
                        </td>
                        <td
                          className="doc-table-td text-left font-mono"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {item.quantity} {item.unit || ""}
                        </td>
                        <td
                          className="doc-table-td text-left font-mono"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {formatNumberOnly(item.unitPrice)}
                        </td>
                        <td
                          className="doc-table-td text-left font-mono font-bold"
                          style={{
                            color: colors.tdText,
                            borderColor: colors.border,
                            backgroundColor: idx % 2 === 1 ? colors.tdAltBg : colors.canvasBg,
                          }}
                        >
                          {formatNumberOnly(item.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="doc-table-tfoot">
                    <tr>
                      <td
                        colSpan={4}
                        className="doc-table-td font-bold"
                        style={{
                          backgroundColor: colors.tdTotalBg,
                          color: colors.title,
                          borderColor: colors.border,
                        }}
                      >
                        الإجمالي العام:
                      </td>
                      <td
                        className="doc-table-td text-left font-mono font-bold"
                        style={{
                          backgroundColor: colors.tdTotalBg,
                          color: colors.title,
                          borderColor: colors.border,
                        }}
                      >
                        {formatMoney(
                          documentData.totalAmount || documentData.grandTotal,
                          documentData.currency || displayCurrency,
                          currencies
                        )}
                      </td>
                    </tr>
                    {documentData.paidAmount !== undefined && documentData.paidAmount > 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="doc-table-td font-bold"
                          style={{
                            backgroundColor: isLight ? "#ECFDF5" : "#064E3B/30",
                            color: isLight ? "#065F46" : "#34D399",
                            borderColor: colors.border,
                          }}
                        >
                          المبلغ المدفوع / المسدد:
                        </td>
                        <td
                          className="doc-table-td text-left font-mono font-bold"
                          style={{
                            backgroundColor: isLight ? "#ECFDF5" : "#064E3B/30",
                            color: isLight ? "#065F46" : "#34D399",
                            borderColor: colors.border,
                          }}
                        >
                          {formatMoney(
                            documentData.paidAmount,
                            documentData.currency || displayCurrency,
                            currencies
                          )}
                        </td>
                      </tr>
                    )}
                    {documentData.remainingAmount !== undefined && documentData.remainingAmount > 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="doc-table-td font-bold"
                          style={{
                            backgroundColor: isLight ? "#FFFBEB" : "#78350F/30",
                            color: isLight ? "#92400E" : "#FBBF24",
                            borderColor: colors.border,
                          }}
                        >
                          المبلغ المتبقي (ذمة):
                        </td>
                        <td
                          className="doc-table-td text-left font-mono font-bold"
                          style={{
                            backgroundColor: isLight ? "#FFFBEB" : "#78350F/30",
                            color: isLight ? "#92400E" : "#FBBF24",
                            borderColor: colors.border,
                          }}
                        >
                          {formatMoney(
                            documentData.remainingAmount,
                            documentData.currency || displayCurrency,
                            currencies
                          )}
                        </td>
                      </tr>
                    )}
                  </tfoot>
                </table>
              </div>

              {/* QR Code Section */}
              <div
                className="p-3.5 border rounded-xl flex items-center gap-4 doc-card-bg"
                style={{
                  backgroundColor: colors.cardBg,
                  borderColor: "#D4AF37",
                }}
              >
                <div className="w-[80px] h-[80px] border p-1 rounded bg-white flex-shrink-0 flex items-center justify-center">
                  <QRCodeSVG
                    value={documentData.qrCodeData || `Bin Ziad Group - Invoice: ${docNumber} - Total: ${documentData.totalAmount || documentData.grandTotal} ${documentData.currency}`}
                    size={70}
                    level="M"
                  />
                </div>
                <div>
                  <div
                    className="text-xs font-bold"
                    style={{ color: colors.title }}
                  >
                    رمز الاستجابة السريعة (QR Code) - الفوترة الإلكترونية
                  </div>
                  <div
                    className="text-[11px] mt-0.5"
                    style={{ color: colors.secondary }}
                  >
                    متوافق مع المعايير المحاسبية المعتمدة للفوترة الإلكترونية وتدقيق القيود.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4.3. RECEIPT / PAYMENT VOUCHER (سند قبض / سند صرف) */}
          {(documentType === "RECEIPT" || documentType === "PAYMENT") && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  className="p-3.5 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>
                    {documentType === "RECEIPT"
                      ? "استلمنا من الأخ / السادة:"
                      : "يصرف للأخ / السادة:"}
                  </div>
                  <div
                    className="font-bold text-[15px] mt-1"
                    style={{ color: colors.title }}
                  >
                    {documentData.beneficiaryOrPayer}
                  </div>
                </div>

                <div
                  className="p-3.5 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <div className="text-[12px]" style={{ color: colors.secondary }}>
                    المبلغ الإجمالي بالأرقام:
                  </div>
                  <div
                    className="font-mono font-extrabold text-[18px] mt-1"
                    style={{ color: colors.title }}
                  >
                    {formatMoney(
                      documentData.amount,
                      documentData.currency || displayCurrency,
                      currencies
                    )}
                  </div>
                </div>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]"
              >
                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <span style={{ color: colors.secondary }}>طريقة الدفع: </span>
                  <span
                    className="font-bold"
                    style={{ color: colors.title }}
                  >
                    {documentData.paymentMethod === "CASH"
                      ? "نقداً من الخزينة الرئيسية"
                      : documentData.paymentMethod === "BANK_TRANSFER"
                      ? "تحويل بنكي رسمي"
                      : `شيك مصرفي رقم ${documentData.checkNumber || ""}`}
                  </span>
                </div>

                <div
                  className="p-3 rounded-xl border doc-card-bg"
                  style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
                >
                  <span style={{ color: colors.secondary }}>حالة الترحيل: </span>
                  <span className="font-bold text-emerald-600">
                    مرحل ومقيد في دفتر الأستاذ العام
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 5. Signatures & Official Stamp (14-15px Semi Bold) */}
          <div
            className="pt-6 border-t-2 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center"
            style={{ borderColor: colors.border }}
          >
            {/* Auditor Signature */}
            <div className="space-y-6">
              <div
                className="doc-signature"
                style={{ color: colors.signatureText }}
              >
                المدقق المالي
              </div>
              <div
                className="doc-signature-line pb-1 text-center"
                style={{ color: colors.signatureLine }}
              >
                ___________________
              </div>
            </div>

            {/* Client / Manager Signature */}
            <div className="space-y-4">
              <div
                className="doc-signature"
                style={{ color: colors.signatureText }}
              >
                توقيع العميل / المدير (إلكتروني)
              </div>
              
              {sigType === "NONE" && (
                <div
                  className="doc-signature-line pb-1 text-center font-mono"
                  style={{ color: colors.signatureLine }}
                >
                  ___________________
                </div>
              )}

              {sigType === "TEXT" && (
                <div className="flex flex-col items-center justify-center space-y-1">
                  <div 
                    className="px-3 py-1 rounded bg-slate-100 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 font-mono font-bold text-xs shadow-sm"
                    style={{ color: colors.signatureText }}
                  >
                    {sigText}
                  </div>
                  <div className="text-[9px] text-emerald-600 font-bold flex items-center gap-0.5">
                    <span>🛡️</span>
                    <span>توقيع إلكتروني مؤمن ونشط</span>
                  </div>
                </div>
              )}

              {sigType === "IMAGE" && (
                <div className="flex flex-col items-center justify-center space-y-1">
                  {sigImage ? (
                    <img
                      src={sigImage}
                      alt="التوقيع الإلكتروني للمسؤول"
                      className="max-h-12 max-w-[140px] object-contain mix-blend-multiply dark:mix-blend-normal"
                    />
                  ) : (
                    <div className="px-3 py-1 rounded border border-dashed border-amber-500/50 text-amber-500 font-mono text-[10px] font-bold">
                      يرجى رفع صورة التوقيع
                    </div>
                  )}
                  {sigImage && (
                    <div className="text-[9px] text-emerald-600 font-bold flex items-center gap-0.5">
                      <span>🛡️</span>
                      <span>معتمد وموقع الكترونياً</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Official Enterprise Stamp */}
            <div className="space-y-6">
              <div
                className="doc-signature"
                style={{ color: colors.signatureText }}
              >
                الختم الرسمي للمؤسسة
              </div>
              <div
                className="pb-1 font-bold text-[13px]"
                style={{ color: "#D4AF37" }}
              >
                {headerCompanyAr}
              </div>
            </div>
          </div>

          {/* 6. Dynamic Footer & Terms */}
          <div
            className="pt-4 border-t text-center space-y-1 doc-footer"
            style={{
              borderColor: colors.border,
              color: colors.footerText,
            }}
          >
            {footerTermsAr && (
              <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 border-b border-dashed border-slate-300 dark:border-slate-700 pb-1 mb-1">
                📌 {footerTermsAr}
              </div>
            )}
            <div className="font-semibold text-[11px]">
              جميع الحقوق محفوظة © {headerCompanyEn} | نظام المحاسبة والإدارة المتكامل (ERP)
            </div>
            <div className="text-[10px] text-slate-500">
              طبع بواسطة: {documentData?.printedBy || 'نظام المحاسبة والإدارة المتكامل'} - {todayPrintDate}
            </div>
          </div>
        </div>
      </div>
    </div>

        {/* BOTTOM CONVENIENCE TOOLBAR (Hidden in Print) */}
        <div className="mt-4 sm:mt-6 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm border border-slate-700 active:scale-95 transition-all cursor-pointer shadow-md"
            title="الرجوع إلى النظام وإغلاق الفاتورة"
          >
            <ArrowRight className="w-4 h-4 text-rose-400 rotate-180" />
            <span>الرجوع إلى لوحة التحكم (إغلاق الفاتورة)</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الفاتورة</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs sm:text-sm shadow-md active:scale-95 transition-all cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>تصدير PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* FLOATING ACTION BACK BUTTON FOR MOBILE & DESKTOP (Always visible on screen even when scrolled deep) */}
      <div className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-50 print:hidden flex items-center gap-2 animate-in slide-in-from-bottom-5">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-black text-xs sm:text-sm shadow-[0_8px_30px_rgba(225,29,72,0.6)] border-2 border-rose-300 active:scale-95 transition-all cursor-pointer hover:scale-105"
          title="الرجوع إلى النظام وإغلاق الفاتورة"
        >
          <ArrowRight className="w-4 h-4 text-white rotate-180" />
          <span>زر رجوع</span>
        </button>
      </div>
    </div>
  );
};
