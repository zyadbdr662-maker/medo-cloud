import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  FileText,
  MessageCircle,
  MessageSquare,
  RotateCcw,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import {
  copyShareText,
  sendViaSMS,
  sendViaWhatsApp,
} from "../../services/shareService";

export interface CorrespondenceCustomerInfo {
  id: string;
  name: string;
  phone?: string | null;
  balance: number;
  code?: string | null;
}

export interface CorrespondenceTemplate {
  key: string;
  title: string;
  body: string;
}

interface ClientCorrespondenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CorrespondenceCustomerInfo | null;
  companyName: string;
  formatAmount: (value: number) => string;
  tenantSlug?: string;
  onActionComplete?: (channel: "COPY" | "WHATSAPP" | "SMS", templateTitle: string) => void;
}

export const DEFAULT_CORRESPONDENCE_TEMPLATES: CorrespondenceTemplate[] = [
  {
    key: "opening_balance",
    title: "نموذج 1: إشعار رصيد افتتاحي",
    body: [
      "السلام عليكم ورحمة الله وبركاته،",
      "الأخ / السادة: {customer_name} المحترمين،",
      "تحية طيبة من {company_name}.",
      "",
      "نود إشعاركم بأن الرصيد الافتتاحي المقيد لحسابكم لدينا بتاريخ {date} هو مبلغ: {balance}.",
      "نرجو منكم مراجعة الرصيد ومطابقته مع سجلاتكم، وإفادتنا بأي ملاحظات خلال عشرة (10) أيام من تاريخه.",
      "",
      "شاكرين لكم حسن تعاونكم وتعاملكم معنا.",
      "مع تحيات الإدارة المالية — {company_name}",
    ].join("\n"),
  },
  {
    key: "payment_claim",
    title: "نموذج 2: مطالبة بسداد رصيد مستحق",
    body: [
      "السلام عليكم ورحمة الله وبركاته،",
      "الأخ / السادة: {customer_name} المحترمين،",
      "تحية طيبة من {company_name}.",
      "",
      "نود تذكيركم بلطف بأن الرصيد المستحق السداد في ذمتكم حتى تاريخ {date} يبلغ: {balance}.",
      "نرجو التكرم بسرعة سداد المبلغ المستحق أو التواصل معنا لترتيب جدول السداد في أقرب وقت ممكن.",
      "",
      "في حال تم السداد مسبقاً يرجى تجاهل هذا الإشعار وموافاتنا بصورة السند.",
      "مع خالص الشكر والتقدير — {company_name}",
    ].join("\n"),
  },
  {
    key: "balance_confirmation",
    title: "نموذج 3: تأكيد مصادقة الرصيد",
    body: [
      "إشعار رسمي بمصادقة الرصيد",
      "الصادر عن: {company_name}",
      "الموجه إلى: {customer_name}",
      "التاريخ: {date}",
      "",
      "نفيدكم بأن رصيد حسابكم القائم والمقيد في دفاترنا حتى تاريخه يبلغ: {balance}.",
      "يعتبر هذا الرصيد صحيحاً ومعتمداً ما لم يتم المراجعة والاعتراض خلال عشرة (10) أيام من تاريخ هذا المستند. بعد هذه المدة، لا يُقبل أي اعتراض على الأرصدة المدرجة.",
      "",
      "الإدارة المالية — {company_name}",
    ].join("\n"),
  },
  {
    key: "final_legal_warning",
    title: "نموذج 4: إنذار نهائي قبل الإجراء القانوني",
    body: [
      "إنذار نهائي بسداد مستحقات مالية",
      "من: {company_name}",
      "إلى: {customer_name}",
      "التاريخ: {date}",
      "",
      "بالإشارة إلى المطالبات السابقة بخصوص المديونية المستحقة عليكم والبالغ قدرها: {balance}،",
      "نحيطكم علماً بأن هذا الإشعار يُعد إنذاراً نهائياً بضرورة سداد كامل المبلغ المستحق خلال مدة أقصاها خمسة (5) أيام عمل من تاريخ استلام هذا الإشعار.",
      "وفي حال عدم السداد أو التسوية خلال المهلة المحددة، ستضطر الإدارة آسفةً إلى اتخاذ كافة الإجراءات القانونية والنظامية اللازمة لتحصيل الحقوق وتحميلكم كافة التبعات والمصاريف.",
      "",
      "الإدارة المالية والقانونية — {company_name}",
    ].join("\n"),
  },
];

function interpolateTemplate(
  templateBody: string,
  vars: {
    customerName: string;
    balance: string;
    date: string;
    companyName: string;
  }
): string {
  return templateBody
    .replace(/\{customer_name\}|\[اسم العميل\]/g, vars.customerName)
    .replace(/\{balance\}|\[الرصيد\]/g, vars.balance)
    .replace(/\{date\}|\[التاريخ\]/g, vars.date)
    .replace(/\{company_name\}|\[اسم الشركة\]/g, vars.companyName);
}

export const ClientCorrespondenceModal: React.FC<ClientCorrespondenceModalProps> = ({
  isOpen,
  onClose,
  customer,
  companyName,
  formatAmount,
  tenantSlug,
  onActionComplete,
}) => {
  const [templates, setTemplates] = useState<CorrespondenceTemplate[]>(
    DEFAULT_CORRESPONDENCE_TEMPLATES
  );
  const [selectedKey, setSelectedKey] = useState<string>(
    DEFAULT_CORRESPONDENCE_TEMPLATES[0].key
  );
  const [messageText, setMessageText] = useState<string>("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const todayDate = useMemo(() => new Date().toISOString().split("T")[0], []);

  const formattedBalance = useMemo(() => {
    if (!customer) return "";
    return formatAmount(Number(customer.balance || 0));
  }, [customer, formatAmount]);

  useEffect(() => {
    if (!isOpen || !tenantSlug) return;
    let cancelled = false;

    const loadTemplates = async () => {
      try {
        const { data, error } = await supabase
          .from("client_templates")
          .select("template_key, title, body")
          .eq("tenant_slug", tenantSlug)
          .eq("is_active", true)
          .order("sort_order", { ascending: true });

        if (!cancelled && !error && Array.isArray(data) && data.length > 0) {
          const merged = [...DEFAULT_CORRESPONDENCE_TEMPLATES];
          data.forEach((row: any, idx: number) => {
            const key = String(row.template_key || `custom_${idx}`);
            const item: CorrespondenceTemplate = {
              key,
              title: String(row.title || `نموذج ${idx + 1}`),
              body: String(row.body || ""),
            };
            if (!item.body) return;
            const existingIdx = merged.findIndex((t) => t.key === key);
            if (existingIdx >= 0) {
              merged[existingIdx] = item;
            } else {
              merged.push(item);
            }
          });
          setTemplates(merged);
        }
      } catch {
        // Fallback to built-in templates if table is not created yet
      }
    };

    void loadTemplates();
    return () => {
      cancelled = true;
    };
  }, [isOpen, tenantSlug]);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.key === selectedKey) || templates[0],
    [templates, selectedKey]
  );

  useEffect(() => {
    if (!isOpen || !customer || !activeTemplate) return;
    setMessageText(
      interpolateTemplate(activeTemplate.body, {
        customerName: customer.name || "العميل المحترم",
        balance: formattedBalance,
        date: todayDate,
        companyName: companyName || "المنشأة",
      })
    );
    setFeedback(null);
  }, [isOpen, customer, activeTemplate, formattedBalance, todayDate, companyName]);

  if (!isOpen || !customer) return null;

  const handleResetTemplate = () => {
    if (!activeTemplate) return;
    setMessageText(
      interpolateTemplate(activeTemplate.body, {
        customerName: customer.name || "العميل المحترم",
        balance: formattedBalance,
        date: todayDate,
        companyName: companyName || "المنشأة",
      })
    );
    setFeedback({ type: "success", text: "تمت استعادة النص الافتراضي للنموذج." });
  };

  const handleCopy = async () => {
    if (!messageText.trim()) return;
    const ok = await copyShareText(messageText);
    if (ok) {
      setFeedback({ type: "success", text: "تم نسخ نص المخاطبة بنجاح." });
      onActionComplete?.("COPY", activeTemplate?.title || "");
    } else {
      setFeedback({
        type: "error",
        text: "تعذر النسخ التلقائي، يمكنك تحديد النص ونسخه يدوياً.",
      });
    }
  };

  const handleWhatsApp = () => {
    if (!messageText.trim()) return;
    sendViaWhatsApp(customer.phone || "", messageText);
    setFeedback({ type: "success", text: "تم فتح واتساب بنص المخاطبة بنجاح." });
    onActionComplete?.("WHATSAPP", activeTemplate?.title || "");
  };

  const handleSMS = () => {
    if (!messageText.trim()) return;
    sendViaSMS(customer.phone || "", messageText);
    setFeedback({
      type: "success",
      text: "تم تجهيز الرسالة النصية (SMS) للمشاركة.",
    });
    onActionComplete?.("SMS", activeTemplate?.title || "");
  };

  return (
    <div
      className="fixed inset-0 z-[999999] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden my-4 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#1E3A8A] bg-[#0A192F] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-300">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">
                نماذج المخاطبة الرسمية للعملاء
              </h3>
              <p className="text-xs text-slate-400">
                {customer.name}
                {customer.phone ? (
                  <>
                    {" • "}
                    <span dir="ltr" className="font-mono">
                      {customer.phone}
                    </span>
                  </>
                ) : null}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E3A8A]/40 transition cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-bold border flex items-center gap-2 ${
                feedback.type === "success"
                  ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-200"
                  : "bg-rose-950/60 border-rose-500/40 text-rose-200"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Customer Balance Pill */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5 text-xs">
            <div>
              <span className="text-[11px] text-slate-400 block">اسم العميل</span>
              <span className="font-bold text-white">{customer.name}</span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">الرصيد الحالي</span>
              <span
                dir="ltr"
                className="font-mono font-black text-emerald-400 inline-block"
              >
                {formattedBalance}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">تاريخ المخاطبة</span>
              <span dir="ltr" className="font-mono font-bold text-slate-200 inline-block">
                {todayDate}
              </span>
            </div>
          </div>

          {/* Template Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#C9A227] block">
              اختر نموذج المخاطبة الجاهز:
            </label>
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold text-white focus:outline-none"
            >
              {templates.map((tpl) => (
                <option key={tpl.key} value={tpl.key}>
                  {tpl.title}
                </option>
              ))}
            </select>
          </div>

          {/* Editable Message */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-300">
                نص الرسالة (قابل للتعديل قبل الإرسال):
              </label>
              <button
                type="button"
                onClick={handleResetTemplate}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#C9A227] transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة تعيين</span>
              </button>
            </div>
            <textarea
              rows={9}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl p-3.5 text-xs sm:text-sm text-white leading-relaxed focus:outline-none resize-y"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#1E3A8A] bg-[#0A192F] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A] text-slate-100 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
            >
              <Copy className="w-4 h-4 text-[#C9A227]" />
              <span>نسخ النص</span>
            </button>

            <button
              type="button"
              onClick={handleWhatsApp}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 shadow-lg transition cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال عبر واتساب</span>
            </button>

            <button
              type="button"
              onClick={handleSMS}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A192F] text-xs font-black flex items-center gap-2 shadow-lg transition cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>إرسال عبر رسالة نصية (SMS)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};

export default ClientCorrespondenceModal;
