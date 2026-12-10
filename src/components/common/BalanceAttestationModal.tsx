import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  FileCheck2,
  MessageCircle,
  MessageSquare,
  Printer,
  ShieldCheck,
  Stamp,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { sendViaSMS, sendViaWhatsApp } from "../../services/shareService";
import { universalPrint } from "../../utils/printHelper";

export interface AttestationStatementRow {
  id: string;
  date: string;
  description: string;
  ref?: string;
  debit: number;
  credit: number;
  balance: number;
}

export interface AttestationCustomerInfo {
  id: string;
  name: string;
  phone?: string | null;
  balance: number;
  attestedAt?: string | null;
  attestationStatus?: string | null;
}

interface BalanceAttestationModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: AttestationCustomerInfo | null;
  companyName: string;
  rows: AttestationStatementRow[];
  formatAmount: (value: number) => string;
  tenantSlug?: string;
  targetTable?: "customers" | "pharmacy_customers";
  onStatusUpdated?: (customerId: string, status: string, attestedAt: string) => void;
}

export const LEGAL_ATTESTATION_NOTICE =
  "يعتبر هذا الرصيد صحيحاً ومعتمداً ما لم يتم المراجعة والاعتراض خلال عشرة (10) أيام من تاريخ هذا المستند. بعد هذه المدة، لا يُقبل أي اعتراض على الأرصدة المدرجة.";

export const BalanceAttestationModal: React.FC<BalanceAttestationModalProps> = ({
  isOpen,
  onClose,
  customer,
  companyName,
  rows,
  formatAmount,
  tenantSlug,
  targetTable = "customers",
  onStatusUpdated,
}) => {
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const attestationDate = useMemo(
    () => new Date().toISOString().split("T")[0],
    []
  );

  const statementPeriod = useMemo(() => {
    const dated = rows
      .map((r) => (r.date || "").trim())
      .filter(Boolean)
      .sort();
    if (dated.length === 0) {
      return { from: attestationDate, to: attestationDate };
    }
    return { from: dated[0], to: attestationDate };
  }, [rows, attestationDate]);

  const totals = useMemo(() => {
    return rows.reduce(
      (acc, r) => {
        acc.debit += Number(r.debit || 0);
        acc.credit += Number(r.credit || 0);
        return acc;
      },
      { debit: 0, credit: 0 }
    );
  }, [rows]);

  if (!isOpen || !customer) return null;

  const formattedBalance = formatAmount(Number(customer.balance || 0));
  const docRefNumber = `ATT-${attestationDate.replace(/-/g, "")}-${
    String(customer.id || "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(-4)
      .toUpperCase() || "0001"
  }`;

  const persistAttestationStatus = async (status: "SENT" | "ATTESTED") => {
    setIsUpdating(true);
    const nowIso = new Date().toISOString();
    try {
      const updateQuery = supabase
        .from(targetTable)
        .update({
          attested_at: nowIso,
          attestation_status: status,
        })
        .eq("id", customer.id);

      const { error } = tenantSlug
        ? await updateQuery.eq("tenant_slug", tenantSlug)
        : await updateQuery;

      if (error) {
        if (
          error.code !== "42703" &&
          !/attested_at|attestation_status/i.test(error.message || "")
        ) {
          console.warn("[BalanceAttestationModal] update status warning:", error.message);
        }
      } else {
        onStatusUpdated?.(customer.id, status, nowIso);
      }
    } catch (err) {
      console.warn("[BalanceAttestationModal] Supabase update skipped:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  const buildWhatsAppMessage = () => {
    const recent = rows.slice(-6).map((r) => {
      const amt =
        r.debit > 0
          ? `مدين ${formatAmount(r.debit)}`
          : `دائن ${formatAmount(r.credit)}`;
      return `• ${r.date || "-"} | ${r.description}${r.ref ? ` (${r.ref})` : ""} | ${amt} | الرصيد: ${formatAmount(r.balance)}`;
    });

    return [
      `🏢 *${companyName}*`,
      `📄 *مستند مصادقة ومطابقة الرصيد الرسمي (معتمد)*`,
      `🔢 *رقم المستند:* ${docRefNumber}`,
      `━━━━━━━━━━━━━━━━━━━━`,
      `👤 *العميل:* ${customer.name}`,
      `📅 *فترة الكشف:* من ${statementPeriod.from} إلى ${statementPeriod.to}`,
      `💰 *الرصيد الختامي المستحق:* *${formattedBalance}*`,
      recent.length > 0
        ? `━━━━━━━━━━━━━━━━━━━━\n📊 *آخر الحركات المقيدة:*\n${recent.join("\n")}`
        : "",
      `━━━━━━━━━━━━━━━━━━━━`,
      `⚖️ *إقرار قانوني:*`,
      LEGAL_ATTESTATION_NOTICE,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const buildSMSMessage = () => {
    return [
      `${companyName} - مستند مصادقة رصيد رسمي (${docRefNumber})`,
      `العميل: ${customer.name}`,
      `الفترة: ${statementPeriod.from} إلى ${statementPeriod.to}`,
      `الرصيد المستحق: ${formattedBalance}`,
      LEGAL_ATTESTATION_NOTICE,
    ].join("\n");
  };

  const handleSendWhatsApp = async () => {
    setFeedback(null);
    await persistAttestationStatus("SENT");
    sendViaWhatsApp(customer.phone || "", buildWhatsAppMessage());
    setFeedback({
      type: "success",
      text: "تم فتح واتساب بنص مستند مصادقة الرصيد الرسمي بنجاح.",
    });
  };

  const handleSendSMS = async () => {
    setFeedback(null);
    await persistAttestationStatus("SENT");
    sendViaSMS(customer.phone || "", buildSMSMessage());
    setFeedback({
      type: "success",
      text: "تم تجهيز رسالة مصادقة الرصيد النصية (SMS) بنجاح.",
    });
  };

  const handlePrintDocument = () => {
    universalPrint("printable-balance-attestation");
  };

  const handleMarkAttested = async () => {
    setFeedback(null);
    await persistAttestationStatus("ATTESTED");
    setFeedback({
      type: "success",
      text: `تم اعتماد مصادقة رصيد العميل "${customer.name}" بتاريخ اليوم.`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[999999] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
      dir="rtl"
    >
      <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden my-4 flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-[#1E3A8A] bg-[#0A192F] flex items-center justify-between gap-3 shrink-0 no-print">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-[#C9A227]">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-white">
                نموذج مصادقة الرصيد الرسمي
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
              className={`p-3 rounded-xl text-xs font-bold border flex items-center gap-2 no-print ${
                feedback.type === "success"
                  ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-200"
                  : "bg-rose-950/60 border-rose-500/40 text-rose-200"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Official Printable Document Card */}
          <div
            id="printable-balance-attestation"
            className="bg-[#0A192F] border-2 border-[#C9A227]/50 rounded-2xl p-4 sm:p-6 space-y-5 relative overflow-hidden"
          >
            {/* Official Header */}
            <div className="border-b-2 border-[#C9A227]/40 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-[#C9A227] tracking-wide block">
                  {companyName}
                </span>
                <h4 className="text-base sm:text-lg font-black text-white">
                  مستند مصادقة ومطابقة رصيد رسمي
                </h4>
                <p className="text-[11px] text-slate-400">
                  الإدارة المالية والمراجعة الداخلية • رقم المرجع:{" "}
                  <span dir="ltr" className="font-mono text-slate-200 font-bold">
                    {docRefNumber}
                  </span>
                </p>
              </div>

              {/* Official "معتمد" Stamp Badge */}
              <div className="flex items-center gap-2 self-start sm:self-center">
                <div className="px-3.5 py-2 rounded-xl border-2 border-emerald-400/70 bg-emerald-500/15 text-emerald-300 flex items-center gap-2 shadow-sm">
                  <Stamp className="w-4 h-4 shrink-0" />
                  <div className="text-right">
                    <span className="text-xs font-black block leading-tight">
                      معتمد
                    </span>
                    <span className="text-[10px] text-emerald-200/80 block">
                      وثيقة محاسبية رسمية
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Customer & Period Meta Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#112240] border border-[#1E3A8A]/70 rounded-xl p-3.5">
              <div>
                <span className="text-[11px] text-slate-400 block">اسم العميل</span>
                <span className="text-xs sm:text-sm font-black text-white">
                  {customer.name}
                </span>
                {customer.phone && (
                  <span
                    dir="ltr"
                    className="block text-[11px] font-mono text-slate-400 mt-0.5"
                  >
                    {customer.phone}
                  </span>
                )}
              </div>

              <div>
                <span className="text-[11px] text-slate-400 block">فترة الكشف</span>
                <span
                  dir="ltr"
                  className="text-xs font-bold font-mono text-slate-200 inline-block mt-0.5"
                >
                  {statementPeriod.from} → {statementPeriod.to}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-slate-400 block">
                  الرصيد الختامي للمصادقة
                </span>
                <span
                  dir="ltr"
                  className="text-base sm:text-lg font-black font-mono text-emerald-400 inline-block mt-0.5"
                >
                  {formattedBalance}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-slate-400 block">حالة المصادقة</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 mt-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {customer.attestationStatus === "ATTESTED"
                    ? "تمت المصادقة"
                    : customer.attestationStatus === "SENT"
                    ? "تم الإرسال للعميل"
                    : "معتمد للإصدار"}
                </span>
              </div>
            </div>

            {/* Statement Transactions Table */}
            <div className="border border-[#1E3A8A]/70 rounded-xl overflow-hidden bg-[#112240]/50">
              <div className="px-4 py-2.5 border-b border-[#1E3A8A]/60 bg-[#112240] flex items-center justify-between">
                <span className="text-xs font-bold text-slate-200">
                  تفاصيل كشف الحساب ({rows.length} حركة)
                </span>
                <span dir="ltr" className="text-[11px] font-mono text-slate-400">
                  {attestationDate}
                </span>
              </div>

              <div className="overflow-x-auto max-h-64 overflow-y-auto print:max-h-none print:overflow-visible">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#0A192F] text-slate-300 sticky top-0">
                    <tr>
                      <th className="p-2.5 font-bold">التاريخ</th>
                      <th className="p-2.5 font-bold">البيان / المرجع</th>
                      <th className="p-2.5 font-bold">مدين</th>
                      <th className="p-2.5 font-bold">دائن</th>
                      <th className="p-2.5 font-bold">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-5 text-center text-slate-300">
                          الرصيد الختامي القائم والمعتمد حتى تاريخه:{" "}
                          <span dir="ltr" className="font-mono font-bold text-emerald-400">
                            {formattedBalance}
                          </span>
                        </td>
                      </tr>
                    ) : (
                      rows.map((row) => (
                        <tr key={row.id} className="hover:bg-[#112240]/60">
                          <td
                            dir="ltr"
                            className="p-2.5 font-mono text-slate-300 whitespace-nowrap text-right"
                          >
                            {row.date || "—"}
                          </td>
                          <td className="p-2.5 text-white font-medium">
                            {row.description}
                            {row.ref && (
                              <span
                                dir="ltr"
                                className="block text-[10px] font-mono text-slate-400"
                              >
                                {row.ref}
                              </span>
                            )}
                          </td>
                          <td dir="ltr" className="p-2.5 font-mono text-amber-300 text-right">
                            {row.debit > 0 ? formatAmount(row.debit) : "—"}
                          </td>
                          <td dir="ltr" className="p-2.5 font-mono text-emerald-300 text-right">
                            {row.credit > 0 ? formatAmount(row.credit) : "—"}
                          </td>
                          <td
                            dir="ltr"
                            className="p-2.5 font-mono font-bold text-white text-right"
                          >
                            {formatAmount(row.balance)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {rows.length > 0 && (
                    <tfoot className="bg-[#0A192F] border-t border-[#1E3A8A]">
                      <tr>
                        <td colSpan={2} className="p-2.5 font-black text-[#C9A227]">
                          الإجمالي والرصيد الختامي
                        </td>
                        <td dir="ltr" className="p-2.5 font-mono font-bold text-amber-300 text-right">
                          {formatAmount(totals.debit)}
                        </td>
                        <td dir="ltr" className="p-2.5 font-mono font-bold text-emerald-300 text-right">
                          {formatAmount(totals.credit)}
                        </td>
                        <td dir="ltr" className="p-2.5 font-mono font-black text-emerald-400 text-right">
                          {formattedBalance}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Prominent Legal Notice */}
            <div className="bg-amber-500/10 border-2 border-[#C9A227]/60 rounded-xl p-4">
              <p className="text-xs sm:text-sm font-black text-amber-200 leading-relaxed text-center">
                {LEGAL_ATTESTATION_NOTICE}
              </p>
            </div>

            {/* Official Signatures */}
            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#1E3A8A]/50 text-center text-[11px] text-slate-400">
              <div className="space-y-6">
                <span className="font-bold text-slate-300 block">
                  اعتماد الإدارة المالية ({companyName})
                </span>
                <div className="border-t border-dashed border-slate-500/60 mx-6 pt-1">
                  التوقيع والختم الرسمي
                </div>
              </div>
              <div className="space-y-6">
                <span className="font-bold text-slate-300 block">
                  مصادقة العميل ({customer.name})
                </span>
                <div className="border-t border-dashed border-slate-500/60 mx-6 pt-1">
                  التوقيع / الختم بالموافقة
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#1E3A8A] bg-[#0A192F] flex flex-wrap items-center justify-between gap-2 shrink-0 no-print">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintDocument}
              className="px-4 py-2.5 rounded-xl bg-[#1E3A8A] hover:bg-blue-700 border border-[#C9A227]/40 text-white text-xs font-black flex items-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#C9A227]" />
              <span>طباعة المستند</span>
            </button>

            <button
              type="button"
              disabled={isUpdating}
              onClick={handleSendWhatsApp}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-50"
            >
              <MessageCircle className="w-4 h-4" />
              <span>إرسال عبر واتساب</span>
            </button>

            <button
              type="button"
              disabled={isUpdating}
              onClick={handleSendSMS}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0A192F] text-xs font-black flex items-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-50"
            >
              <MessageSquare className="w-4 h-4" />
              <span>إرسال عبر رسالة نصية (SMS)</span>
            </button>

            <button
              type="button"
              disabled={isUpdating}
              onClick={handleMarkAttested}
              className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>اعتماد المصادقة</span>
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

export default BalanceAttestationModal;
