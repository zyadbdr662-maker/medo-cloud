import React, { useState } from "react";
import {
  X, MessageCircle, Send, Mail, Printer, Share2, CheckCircle2
} from "lucide-react";
import { TenantIsolationService } from "../services/tenantIsolationService";

interface ShareData {
  customerName?: string;
  phone?: string;
  email?: string;
  amount?: number;
  currency?: string;
  date?: string;
  reference?: string;
  status?: string;
  notes?: string;
  previousBalance?: number;
  remainingBalance?: number;
  extraFields?: Array<{ label: string; value: string }>;
  companyName?: string;
}

interface ARShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  shareData?: ShareData;
  shareText?: string;
}

export const ARShareModal: React.FC<ARShareModalProps> = ({
  isOpen,
  onClose,
  title,
  shareData = {},
  shareText,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // 🟢 الحصول على اسم الشركة العربي
  const getCompanyName = (): string => {
    if (shareData?.companyName) return shareData.companyName;
    try {
      const tenantDetails = TenantIsolationService.getActiveTenantDetails();
      if (tenantDetails?.nameAr) return tenantDetails.nameAr;
    } catch (e) {
      console.warn("Tenant Error in ShareModal:", e);
    }
    return "MeDo ERP";
  };

  const companyName = getCompanyName();

  // 🟢 ترجمة كود العملة
  const getCurrencyLabel = (curr?: string) => {
    if (!curr) return "ريال يمني";
    if (curr === "YER_SANAA" || curr === "YER") return "ريال يمني";
    if (curr === "USD") return "دولار أمريكي";
    if (curr === "SAR") return "ريال سعودي";
    return curr;
  };

  const currencyName = getCurrencyLabel(shareData?.currency);
  const fmt = (val?: number) => (Number(val) || 0).toLocaleString();

  // 🟢 دالة التفقيط (تحويل الأرقام إلى حروف عربية)
  const numberToArabicWords = (num: number): string => {
    if (!num || num === 0) return "صفر";
    
    const ones = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
    const tens = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
    const hundreds = ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];

    const convertGroup = (n: number): string => {
      let res = "";
      const h = Math.floor(n / 100);
      const t = Math.floor((n % 100) / 10);
      const o = n % 10;

      if (h > 0) res += hundreds[h];
      if (t > 1) {
        if (o > 0) res += (res ? " و" : "") + ones[o];
        res += (res ? " و" : "") + tens[t];
      } else if (t === 1) {
        res += (res ? " و" : "") + ones[10 + o];
      } else if (o > 0) {
        res += (res ? " و" : "") + ones[o];
      }
      return res;
    };

    const parts: string[] = [];
    const millions = Math.floor(num / 1000000);
    const thousands = Math.floor((num % 1000000) / 1000);
    const remainder = num % 1000;

    if (millions > 0) {
      if (millions === 1) parts.push("مليون");
      else if (millions === 2) parts.push("مليونان");
      else if (millions <= 10) parts.push(convertGroup(millions) + " ملايين");
      else parts.push(convertGroup(millions) + " مليون");
    }
    if (thousands > 0) {
      if (thousands === 1) parts.push("ألف");
      else if (thousands === 2) parts.push("ألفان");
      else if (thousands <= 10) parts.push(convertGroup(thousands) + " آلاف");
      else parts.push(convertGroup(thousands) + " ألف");
    }
    if (remainder > 0) {
      parts.push(convertGroup(remainder));
    }

    return parts.join(" و");
  };

  // 🟢 توليد النص
  const defaultText = (): string => {
    const safeData = shareData || {};
    
    // حساب التفقيط للمبلغ المتبقي
    const remainingInWords = typeof safeData.remainingBalance === "number" && safeData.remainingBalance > 0
      ? numberToArabicWords(safeData.remainingBalance)
      : "";

    const lines: string[] = [
      `🧾 *إيصال مالي - ${companyName}*`,
      `━━━━━━━━━━━━━━━━`,
      `👤 *العميل:* ${safeData.customerName || "عميل"}`,
      `🔖 *المرجع:* ${safeData.reference || "-"}`,
      `📅 *التاريخ:* ${safeData.date || "-"}`,
    ];

    if (typeof safeData.previousBalance === "number" || typeof safeData.amount === "number") {
      lines.push(`\n💰 *تفاصيل الحساب:*`);
      if (typeof safeData.previousBalance === "number") {
        lines.push(`▫️ الرصيد السابق: ${fmt(safeData.previousBalance)} ${currencyName}`);
      }
      if (typeof safeData.amount === "number") {
        lines.push(`🟢 المسدد: ${fmt(safeData.amount)} ${currencyName}`);
      }
      if (typeof safeData.remainingBalance === "number") {
        lines.push(`🔴 الرصيد المتبقي: ${fmt(safeData.remainingBalance)} ${currencyName}`);
        if (remainingInWords) {
          lines.push(`📝 *فقط:* ${remainingInWords} ${currencyName} لا غير`);
        }
      }
      lines.push(`━━━━━━━━━━━━━━━━`);
    }

    if (safeData.status) lines.push(`📌 *الحالة:* ${safeData.status}`);
    if (safeData.notes) lines.push(`📝 *ملاحظات:* ${safeData.notes}`);
    
    (safeData.extraFields || []).forEach(f => {
      if (f?.label && f?.value) lines.push(`• ${f.label}: ${f.value}`);
    });
    
    lines.push(`\n🔗 تم التوليد من نظام ${companyName}`);
    return lines.join("\n");
  };

  const finalText = shareText || defaultText();

  const handleWhatsApp = () => {
    const phone = shareData?.phone?.replace(/[^0-9]/g, "");
    if (!phone) { alert("لا يوجد رقم هاتف مسجل"); return; }
    const waPhone = phone.startsWith("967") ? phone : `967${phone}`;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(finalText)}`, "_blank");
  };

  const handleSMS = () => {
    const phone = shareData?.phone?.replace(/[^0-9]/g, "");
    if (!phone) { alert("لا يوجد رقم هاتف مسجل"); return; }
    window.location.href = `sms:${phone}?body=${encodeURIComponent(finalText)}`;
  };

  const handleEmail = () => {
    const email = shareData?.email || "";
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(title || "إيصال مالي")}&body=${encodeURIComponent(finalText)}`;
  };

  // 🟢 الطباعة (تم ضبط الخط إلى 8pt وتنسيق الكاشير)
  const handlePrint = () => {
    const win = window.open("", "_blank");
    if (win) {
      win.document.write(`
        <html dir="rtl">
          <head>
            <title>${title || "طباعة"}</title>
            <style>
              @page { margin: 0; }
              body { 
                font-family: 'Cairo', 'Tajawal', sans-serif; 
                padding: 20px; 
                line-height: 1.6; 
                color: #000; 
                background: #fff;
                font-size: 8pt; /* 🟢 حجم الخط 8 كما طلبت */
                font-weight: bold;
              }
              h1 { 
                font-size: 12pt; 
                color: #1E3A8A; 
                border-bottom: 2px solid #C9A227; 
                padding-bottom: 5px; 
                margin-bottom: 15px; 
                text-align: center;
              }
              pre { 
                white-space: pre-wrap; 
                font-family: inherit; 
                font-size: 8pt;
                margin: 0;
              }
              .footer { 
                margin-top: 15px; 
                padding-top: 10px; 
                border-top: 1px dashed #999; 
                font-size: 7pt; 
                color: #666; 
                text-align: center;
              }
            </style>
          </head>
          <body>
            <h1>${title || ""}</h1>
            <pre>${finalText}</pre>
            <div class="footer">تم التوليد بواسطة ${companyName}</div>
          </body>
        </html>
      `);
      win.document.close();
      setTimeout(() => win.print(), 500);
    }
  };

  const handleCopy = () => {
    try {
      navigator.clipboard.writeText(finalText).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }).catch(() => {
        alert("فشل النسخ، حاول يدوياً.");
      });
    } catch {
      alert("فشل النسخ، حاول يدوياً.");
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-md shadow-2xl my-8">
        <div className="p-4 border-b border-[#1E3A8A] flex justify-between items-center bg-[#0A192F]">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-400" /> {title || "مشاركة بيانات"}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="bg-[#0A192F] border border-[#1E3A8A] rounded-xl p-3 max-h-64 overflow-y-auto">
            <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed font-mono">
              {finalText}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button onClick={handleWhatsApp} className="py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-emerald-900/30">
              <MessageCircle className="w-4 h-4" /> واتساب
            </button>
            <button onClick={handleSMS} className="py-3 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-amber-900/30">
              <Send className="w-4 h-4" /> SMS
            </button>
            <button onClick={handleEmail} className="py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-rose-900/30">
              <Mail className="w-4 h-4" /> إيميل
            </button>
            <button onClick={handlePrint} className="py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-blue-900/30">
              <Printer className="w-4 h-4" /> طباعة
            </button>
          </div>

          <button onClick={handleCopy} className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors">
            {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
            {copied ? "تم النسخ!" : "نسخ النص"}
          </button>
        </div>

        <div className="p-4 border-t border-[#1E3A8A] flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-[#0A192F] text-slate-300 rounded-xl text-xs font-bold hover:bg-[#112240]">
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
