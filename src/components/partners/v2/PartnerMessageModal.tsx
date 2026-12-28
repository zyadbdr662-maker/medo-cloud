import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  MessageSquare,
  Copy,
  Check,
  Printer,
  Send,
  Smartphone,
  RotateCcw,
} from "lucide-react";
import {
  PartnerSummaryRow,
  buildPartnerMessageText,
  DEFAULT_TOTAL_SHARES,
} from "../../../services/partnershipV2Service";
import { universalPrint } from "../../../utils/printHelper";

interface PartnerMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  row: PartnerSummaryRow | null;
  companyName: string;
  totalShares?: number;
}

export const PartnerMessageModal: React.FC<PartnerMessageModalProps> = ({
  isOpen,
  onClose,
  row,
  companyName,
  totalShares = DEFAULT_TOTAL_SHARES,
}) => {
  const defaultMessage = useMemo(() => {
    if (!row) return "";
    return buildPartnerMessageText(row, companyName, totalShares);
  }, [row, companyName, totalShares]);

  const [messageText, setMessageText] = useState<string>("");
  const [phoneInput, setPhoneInput] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && row) {
      setMessageText(defaultMessage);
      setPhoneInput(String(row.partner.phone || "").trim());
      setCopied(false);
      setCopyError(null);
    }
  }, [isOpen, row, defaultMessage]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow || "";
      document.body.style.touchAction = prevTouchAction || "";
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose]);

  const handleCopy = async () => {
    setCopyError(null);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(messageText);
      } else {
        const ta = document.createElement("textarea");
        ta.value = messageText;
        ta.setAttribute("readonly", "true");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      setCopyError(
        `تعذر نسخ النص تلقائياً: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handlePrint = () => {
    universalPrint("partnership-v2-partner-message-print");
  };

  if (!isOpen || !row) return null;

  const cleanPhone = phoneInput.replace(/[^\d]/g, "");
  const encodedText = encodeURIComponent(messageText);
  const whatsappUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(
    "https://medo.erp"
  )}&text=${encodedText}`;
  const smsUrl = cleanPhone
    ? `sms:${cleanPhone}?body=${encodedText}`
    : `sms:?body=${encodedText}`;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 md:p-6 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-message-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="partner-message-modal-title"
                className="text-base md:text-lg font-black text-white truncate"
              >
                رسالة رسمية للشريك: {row.partner.name}
              </h2>
              <p className="text-xs text-slate-400">
                تتضمن رأس المال، المسحوبات، حصص الأرباح، صافي المركز وتوصية الجمعية 2027
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="إغلاق نافذة الرسالة"
            className="min-w-[38px] min-h-[38px] rounded-lg bg-[#112240] hover:bg-rose-500/20 border border-[#1E3A8A] hover:border-rose-500/40 text-slate-300 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-6 space-y-4">
          {copyError && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 font-bold">
              {copyError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
            <div className="space-y-1.5">
              <label
                htmlFor="partner-msg-phone"
                className="block text-xs font-bold text-slate-300"
              >
                رقم هاتف الشريك (اختياري — مع رمز الدولة، مثال: 967770000000)
              </label>
              <input
                id="partner-msg-phone"
                type="tel"
                dir="ltr"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="9677XXXXXXXX"
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-sm text-white font-mono tabular-nums"
              />
            </div>
            <div className="flex items-center justify-start md:justify-end gap-2">
              <button
                type="button"
                onClick={() => setMessageText(defaultMessage)}
                className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>استعادة النص الرسمي</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="partner-msg-body"
              className="block text-xs font-bold text-slate-300"
            >
              نص الرسالة (قابل للتحرير قبل الإرسال أو النسخ)
            </label>
            <textarea
              id="partner-msg-body"
              rows={15}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs md:text-sm text-slate-100 leading-relaxed font-['Cairo','Tajawal',sans-serif] resize-y"
            />
          </div>

          {/* Printable Hidden/Mirror Container */}
          <div id="partnership-v2-partner-message-print" className="hidden print:block p-6">
            <h1 className="text-lg font-black text-slate-900 mb-2">{companyName}</h1>
            <h2 className="text-sm font-bold text-slate-700 mb-4 border-b border-slate-300 pb-2">
              رسالة رسمية للشريك: {row.partner.name}
            </h2>
            <pre className="whitespace-pre-wrap font-['Cairo','Tajawal',sans-serif] text-sm leading-7 text-slate-900">
              {messageText}
            </pre>
          </div>

          {/* Action Channels */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                void handleCopy();
              }}
              className={`min-h-[42px] px-3 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors border ${
                copied
                  ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                  : "bg-[#C9A227] hover:bg-[#b59020] border-[#C9A227] text-[#0A192F]"
              }`}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "تم النسخ" : "نسخ النص"}</span>
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              <span>واتساب</span>
            </a>

            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-3 rounded-xl bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/45 text-sky-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>تيليجرام</span>
            </a>

            <a
              href={smsUrl}
              className="min-h-[42px] px-3 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/45 text-indigo-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              <span>SMS</span>
            </a>

            <button
              type="button"
              onClick={() => handlePrint()}
              className="min-h-[42px] px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors col-span-2 sm:col-span-1"
            >
              <Printer className="w-4 h-4 text-[#C9A227]" />
              <span>طباعة</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#0A192F] border-t border-[#1E3A8A]/70 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={() => onClose()}
            className="min-h-[38px] px-4 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold cursor-pointer transition-colors"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
