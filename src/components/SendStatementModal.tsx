import React, { useState, useMemo } from "react";
import {
  X,
  Send,
  Download,
  Share2,
  FileText,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Phone,
  User,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
  Sparkles,
} from "lucide-react";
import {
  generateCustomerStatementPdf,
  StatementCompanyInfo,
} from "../services/statementService";

export interface SendStatementModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: any;
  transactions?: any[];
  companyInfo?: StatementCompanyInfo;
}

/**
 * Normalizes phone numbers for WhatsApp URL (Yemeni & international formats)
 */
function normalizeWhatsAppPhone(phone?: string): string {
  if (!phone) return "";
  let cleaned = phone.replace(/[\s\-\(\)\+]/g, "");

  if (cleaned.startsWith("00")) {
    cleaned = cleaned.substring(2);
  }

  // Yemeni local prefixes: 7xxxxxxxx -> 9677xxxxxxxx
  if (cleaned.startsWith("07") && cleaned.length === 10) {
    cleaned = "967" + cleaned.substring(1);
  } else if (cleaned.startsWith("7") && cleaned.length === 9) {
    cleaned = "967" + cleaned;
  }

  return cleaned;
}

export const SendStatementModal: React.FC<SendStatementModalProps> = ({
  isOpen,
  onClose,
  customer,
  transactions = [],
  companyInfo = {},
}) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const customerName =
    customer?.nameAr ||
    customer?.name ||
    customer?.fullName ||
    customer?.customerName ||
    "العميل المكرم";

  const customerPhone = customer?.phone || customer?.mobile || "";
  const normalizedPhone = useMemo(
    () => normalizeWhatsAppPhone(customerPhone),
    [customerPhone]
  );

  // Compute transactions totals
  const { totalDebit, totalCredit, finalBalance } = useMemo(() => {
    let debit = 0;
    let credit = 0;

    transactions.forEach((tx) => {
      debit += Number(tx.debit || 0);
      credit += Number(tx.credit || 0);
    });

    const computedBalance = debit - credit;
    const providedBalance =
      customer?.balance !== undefined ? Number(customer.balance) : computedBalance;

    return {
      totalDebit: debit,
      totalCredit: credit,
      finalBalance: providedBalance,
    };
  }, [transactions, customer]);

  const currencySymbol = companyInfo?.currencySymbol || "ر.ي";

  // Pre-filled customizable message
  const [customMessage, setCustomMessage] = useState<string>(() => {
    const formattedBalance = Math.abs(finalBalance).toLocaleString("ar-EG", {
      minimumFractionDigits: 2,
    });
    const balanceStatusText =
      finalBalance > 0
        ? `رصيد مدين مستحق بقيمة: ${formattedBalance} ${currencySymbol}`
        : finalBalance < 0
        ? `رصيد دائن لصالحكم بقيمة: ${formattedBalance} ${currencySymbol}`
        : `رصيد متزن (0.00 ${currencySymbol})`;

    const compTitle =
      companyInfo?.nameAr || companyInfo?.companyName || "إدارة الحسابات";

    return `السلام عليكم ورحمة الله وبركاته،\nالأخ/ت الفاضل: ${customerName}\n\nمرفق لكم كشف الحساب التفصيلي المعتمد الصادر من ${compTitle}.\nالحالة: ${balanceStatusText}.\n\nيرجى مراجعة وتأكيد الحساب. شاكرين ومقدرين حسن تعاملكم معنا.`;
  });

  if (!isOpen) return null;

  // Handle PDF Generation and WhatsApp sharing
  const handleSendViaWhatsApp = async () => {
    try {
      setIsGenerating(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      // 1. Generate the accounting-grade PDF File
      const pdfFile = await generateCustomerStatementPdf(
        customerName,
        transactions,
        finalBalance,
        companyInfo
      );

      // 2. Check if Web Share API with files is supported
      const canShareFiles =
        typeof navigator !== "undefined" &&
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [pdfFile] });

      if (canShareFiles) {
        try {
          await navigator.share({
            files: [pdfFile],
            title: `كشف حساب - ${customerName}`,
            text: customMessage,
          });
          setSuccessMessage("تمت مشاركة كشف الحساب بنجاح عبر التطبيق!");
          setIsGenerating(false);
          return;
        } catch (shareErr: any) {
          if (shareErr.name === "AbortError") {
            // User cancelled share picker
            setIsGenerating(false);
            return;
          }
          console.warn("navigator.share failed, using fallback:", shareErr);
        }
      }

      // 3. Fallback: Download the file automatically and open WhatsApp
      const downloadUrl = URL.createObjectURL(pdfFile);
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = pdfFile.name;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      URL.revokeObjectURL(downloadUrl);

      // 4. Open WhatsApp Web or App
      const encodedMsg = encodeURIComponent(
        `${customMessage}\n\n📎 (تم حفظ ملف كشف الحساب "${pdfFile.name}" على جهازك، يرجى إرفاقه في المحادثة).`
      );

      const waUrl = normalizedPhone
        ? `https://wa.me/${normalizedPhone}?text=${encodedMsg}`
        : `https://api.whatsapp.com/send?text=${encodedMsg}`;

      window.open(waUrl, "_blank");

      setSuccessMessage(
        "تم تنزيل ملف كشف الحساب (PDF) وفتح محادثة واتساب بنجاح! يمكنك الآن إرفاق الملف الذي تم تنزيله في المحادثة."
      );
    } catch (err: any) {
      console.error("Error generating or sharing statement:", err);
      setErrorMessage(
        err?.message || "حدث خطأ أثناء إنشاء كشف الحساب، يرجى المحاولة مرة أخرى."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  // Direct download PDF without opening WhatsApp
  const handleDownloadOnly = async () => {
    try {
      setIsGenerating(true);
      setErrorMessage(null);
      setSuccessMessage(null);

      const pdfFile = await generateCustomerStatementPdf(
        customerName,
        transactions,
        finalBalance,
        companyInfo
      );

      const downloadUrl = URL.createObjectURL(pdfFile);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = pdfFile.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);

      setSuccessMessage(`تم تحميل كشف الحساب بنجاح: ${pdfFile.name}`);
    } catch (err: any) {
      console.error("Error downloading statement:", err);
      setErrorMessage("فشل في تحميل ملف كشف الحساب.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100 max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-slate-900 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                مشاركة كشف الحساب عبر واتساب
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-normal">
                  PDF معتمد
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                توليد كشف حساب بتنسيق PDF احترافي وإرساله للعميل مباشرة
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isGenerating}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Customer brief card */}
          <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-200 font-semibold text-sm">
                <User className="w-4 h-4 text-emerald-400" />
                <span>{customerName}</span>
                {customer?.code && (
                  <span className="text-xs bg-slate-700 px-2 py-0.5 rounded text-slate-300">
                    #{customer.code}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                <span dir="ltr">{customerPhone || "بدون رقم مسجل"}</span>
              </div>
            </div>

            {/* Quick Financial Summary */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-700/60">
              <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-700/50 text-center">
                <span className="text-[11px] text-slate-400 block mb-0.5">
                  إجمالي المدين
                </span>
                <span className="text-xs font-bold text-red-400 flex items-center justify-center gap-0.5">
                  <ArrowUpRight className="w-3 h-3" />
                  {totalDebit.toLocaleString("ar-EG")} {currencySymbol}
                </span>
              </div>

              <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-700/50 text-center">
                <span className="text-[11px] text-slate-400 block mb-0.5">
                  إجمالي الدائن
                </span>
                <span className="text-xs font-bold text-emerald-400 flex items-center justify-center gap-0.5">
                  <ArrowDownLeft className="w-3 h-3" />
                  {totalCredit.toLocaleString("ar-EG")} {currencySymbol}
                </span>
              </div>

              <div className="bg-slate-900/80 p-2.5 rounded-lg border border-slate-700/50 text-center">
                <span className="text-[11px] text-slate-400 block mb-0.5">
                  الرصيد الختامي
                </span>
                <span
                  className={`text-xs font-bold flex items-center justify-center gap-0.5 ${
                    finalBalance > 0
                      ? "text-red-400"
                      : finalBalance < 0
                      ? "text-emerald-400"
                      : "text-blue-400"
                  }`}
                >
                  <Scale className="w-3 h-3" />
                  {Math.abs(finalBalance).toLocaleString("ar-EG")}{" "}
                  {currencySymbol}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <span>عدد الحركات المضمنة: {transactions.length} حركة</span>
              <span
                className={`px-2 py-0.5 rounded font-medium ${
                  finalBalance > 0
                    ? "bg-red-500/10 text-red-300 border border-red-500/30"
                    : finalBalance < 0
                    ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/30"
                    : "bg-blue-500/10 text-blue-300 border border-blue-500/30"
                }`}
              >
                {finalBalance > 0
                  ? "مطلوب من العميل (مدين)"
                  : finalBalance < 0
                  ? "مستحق للعميل (دائن)"
                  : "الحساب متزن تماماً"}
              </span>
            </div>
          </div>

          {/* Customizable Message Textarea */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>نص الرسالة المصاحبة لكشف الحساب:</span>
              <span className="text-[11px] text-slate-500">
                يمكنك تعديل الرسالة قبل الإرسال
              </span>
            </label>
            <textarea
              rows={4}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors resize-none leading-relaxed"
            />
          </div>

          {/* Feedback banners */}
          {successMessage && (
            <div className="p-3 bg-emerald-500/15 border border-emerald-500/40 rounded-xl flex items-start gap-2.5 text-xs text-emerald-300 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-red-500/15 border border-red-500/40 rounded-xl flex items-start gap-2.5 text-xs text-red-300 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Helpful Tip */}
          <div className="bg-slate-800/40 border border-slate-700/40 rounded-xl p-3 text-[11px] text-slate-400 flex items-start gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
            <span>
              على أجهزة الكمبيوتر وسطح المكتب، يتم تحميل ملف الـ PDF تلقائياً
              ويفتح تطبيق واتساب ويب لمحادثة العميل، لتتمكن من إرفاق الملف فوراً.
            </span>
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleDownloadOnly}
            disabled={isGenerating}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            {isGenerating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5 text-slate-300" />
            )}
            تحميل PDF فقط
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isGenerating}
              className="px-4 py-2.5 text-slate-400 hover:text-white text-xs font-semibold rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              إلغاء
            </button>

            <button
              type="button"
              onClick={handleSendViaWhatsApp}
              disabled={isGenerating}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-950/40 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  جاري توليد الـ PDF والمشاركة...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-emerald-100" />
                  إرسال كشف الحساب عبر واتساب
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
