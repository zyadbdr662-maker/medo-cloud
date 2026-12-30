import React, { useCallback, useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  Scale,
  Users,
  BookOpen,
  FileSpreadsheet,
  FileText,
  Download,
  Printer,
  Share2,
  Send,
  MessageSquare,
  Contact,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Database,
} from "lucide-react";
import type { ERPUser } from "../../../types/erp";
import {
  APPROVED_2022_BALANCE_SHEET,
  APPROVED_2022_INCOME,
  APPROVED_2022_PARTNERS,
  APPROVED_2022_PERIOD,
  formatYER,
  getPartnerCurrentAccount,
  syncApproved2022PartnerCurrentAccounts,
  type PartnerCurrentAccountResult,
  type PartnerCurrentEntryType,
} from "../../../services/partnershipV2Service";
import {
  sendViaSMS,
  sendViaTelegram,
  sendViaWhatsApp,
} from "../../../services/shareService";
import { universalPrint } from "../../../utils/printHelper";

interface PartnershipPosition2022ViewProps {
  activeSlug: string;
  companyName: string;
  currentUser?: ERPUser;
}

const ENTRY_TYPE_LABELS: Record<PartnerCurrentEntryType, string> = {
  CAPITAL: "رأس مال",
  WITHDRAWAL: "مسحوبات",
  TRANSFER: "تحويل بين شركاء",
  REPAYMENT: "سداد للمحل",
  PROFIT: "أرباح",
  OPENING_BALANCE: "رصيد عند المحل",
};

const SOURCE_LABELS: Record<PartnerCurrentAccountResult["source"], string> = {
  partner_current_account_entries: "Supabase: partner_current_account_entries",
  combined_partnership_tables: "Supabase: جداول الشراكة القائمة",
  approved_2022_baseline: "المرجع المعتمد لسنة 2022 (لم يُرحّل بعد)",
};

export const PartnershipPosition2022View: React.FC<PartnershipPosition2022ViewProps> = ({
  activeSlug,
  companyName,
  currentUser,
}) => {
  const [selectedPartner, setSelectedPartner] = useState<string>(APPROVED_2022_PARTNERS[0].name);
  const [accountsMap, setAccountsMap] = useState<Record<string, PartnerCurrentAccountResult>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);
  const [recipientPhone, setRecipientPhone] = useState<string>("");
  const [recipientName, setRecipientName] = useState<string>("");
  const [statusBanner, setStatusBanner] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const actorName = currentUser?.name || "الإدارة المعتمدة";

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.all(
        APPROVED_2022_PARTNERS.map((p) =>
          getPartnerCurrentAccount(activeSlug, p.name, APPROVED_2022_PERIOD.fiscalYear)
        )
      );
      const nextMap: Record<string, PartnerCurrentAccountResult> = {};
      results.forEach((res) => {
        nextMap[res.partnerName] = res;
      });
      setAccountsMap(nextMap);
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر تحميل كشوفات حسابات جاري الشركاء.",
      });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const balanceDiff = useMemo(
    () =>
      +(
        APPROVED_2022_BALANCE_SHEET.totalAssets -
        APPROVED_2022_BALANCE_SHEET.totalLiabilitiesAndEquity
      ).toFixed(2),
    []
  );

  const isBalanceSheetBalanced = Math.abs(balanceDiff) < 0.01;

  const totalPartnerCapital = useMemo(
    () =>
      +APPROVED_2022_PARTNERS.reduce((s, p) => s + p.capital, 0).toFixed(2),
    []
  );

  const activeAccount = accountsMap[selectedPartner] || null;
  const activePartnerSpec = APPROVED_2022_PARTNERS.find((p) => p.name === selectedPartner);

  const buildShareText = useCallback((): string => {
    const lines: string[] = [
      `📊 *الموقف المالي للشركاء — سنة 2022*`,
      `المنشأة: ${companyName}`,
      `الفترة: ${APPROVED_2022_PERIOD.label}`,
      ``,
      `📈 *ملخص قائمة الدخل 2022*`,
      `• صافي المبيعات: ${formatYER(19197537.44)} ر.ي`,
      `• تكلفة المبيعات: ${formatYER(13494361.86)} ر.ي`,
      `• إجمالي الربح: ${formatYER(5703175.58)} ر.ي`,
      `• المصروفات التشغيلية: ${formatYER(2553700.0)} ر.ي`,
      `• راتب بدر: ${formatYER(1100000.0)} ر.ي`,
      `• مكافأة الإدارة (10%): ${formatYER(204947.56)} ر.ي`,
      `• صافي الربح النهائي: ${formatYER(1844528.02)} ر.ي`,
      ``,
      `⚖️ *الميزانية العمومية 2022*`,
      `• إجمالي الأصول: ${formatYER(APPROVED_2022_BALANCE_SHEET.totalAssets)} ر.ي`,
      `• إجمالي الالتزامات وحقوق الملكية: ${formatYER(
        APPROVED_2022_BALANCE_SHEET.totalLiabilitiesAndEquity
      )} ر.ي`,
      `• رأس المال: ${formatYER(5000000.0)} ر.ي (بالتساوي بين الشركاء الثلاثة)`,
      `• الأرباح المحتجزة: ${formatYER(2398503.85)} ر.ي`,
      ``,
      `👥 *حساب جاري الشركاء 2022*`,
    ];

    APPROVED_2022_PARTNERS.forEach((p) => {
      const acc = accountsMap[p.name];
      const bal = acc ? acc.totals.netBalance : p.approvedNetBalance;
      lines.push(
        `• ${p.name}: رأس المال ${formatYER(p.capital)} | سحب ${formatYER(
          p.withdrawals
        )} | سداد ${formatYER(p.repayments)} | الرصيد: ${formatYER(bal)} ر.ي (${
          bal >= 0 ? "له" : "عليه"
        })`
      );
    });

    return lines.join("\n");
  }, [companyName, accountsMap]);

  const handleSyncToSupabase = async () => {
    setSyncing(true);
    setStatusBanner(null);
    try {
      const res = await syncApproved2022PartnerCurrentAccounts(activeSlug, actorName);
      await loadAccounts();
      setStatusBanner({
        type: "success",
        text: `تم ترحيل ومزامنة ${res.syncedAccounts} حسابات جارية و${res.syncedEntries} قيود جديدة لسنة 2022 في Supabase بنجاح.`,
      });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "تعذر الترحيل إلى Supabase. تأكد من تنفيذ ملف supabase_migrations/partner_current_account.sql أولاً.",
      });
    } finally {
      setSyncing(false);
    }
  };

  const handlePickContact = async () => {
    try {
      const nav = navigator as any;
      if (nav?.contacts && typeof nav.contacts.select === "function") {
        const picked = await nav.contacts.select(["name", "tel"], { multiple: false });
        if (Array.isArray(picked) && picked.length > 0) {
          const item = picked[0];
          const tel = Array.isArray(item?.tel) ? String(item.tel[0] || "") : "";
          const name = Array.isArray(item?.name) ? String(item.name[0] || "") : "";
          if (tel) setRecipientPhone(tel);
          if (name) setRecipientName(name);
          setStatusBanner({
            type: "success",
            text: `تم اختيار جهة الاتصال: ${name || tel}`,
          });
          return;
        }
      }
      setStatusBanner({
        type: "info",
        text: "المتصفح الحالي لا يدعم منتقي جهات الاتصال المباشر؛ يمكنك إدخال رقم الهاتف يدوياً في الحقل المخصص.",
      });
    } catch {
      setStatusBanner({
        type: "info",
        text: "تم إلغاء اختيار جهة الاتصال أو عدم توفر الصلاحية؛ أدخل الرقم يدوياً.",
      });
    }
  };

  const handleShareWhatsApp = () => {
    sendViaWhatsApp(recipientPhone, buildShareText());
  };

  const handleShareTelegram = () => {
    sendViaTelegram(buildShareText());
  };

  const handleShareSms = () => {
    sendViaSMS(recipientPhone, buildShareText());
  };

  const handleDownloadExcel = () => {
    try {
      const wb = XLSX.utils.book_new();

      const incomeRows = APPROVED_2022_INCOME.map((item) => ({
        البند: item.label,
        "المبلغ (ر.ي)": item.amount,
      }));
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(incomeRows),
        "قائمة الدخل 2022"
      );

      const bsRows = [
        ...APPROVED_2022_BALANCE_SHEET.assets.map((a) => ({
          الجانب: "الأصول",
          البند: a.label,
          "المبلغ (ر.ي)": a.amount,
        })),
        {
          الجانب: "الأصول",
          البند: "إجمالي الأصول",
          "المبلغ (ر.ي)": APPROVED_2022_BALANCE_SHEET.totalAssets,
        },
        ...APPROVED_2022_BALANCE_SHEET.liabilitiesAndEquity.map((l) => ({
          الجانب: "الالتزامات وحقوق الملكية",
          البند: l.label,
          "المبلغ (ر.ي)": l.amount,
        })),
        {
          الجانب: "الالتزامات وحقوق الملكية",
          البند: "إجمالي الالتزامات وحقوق الملكية",
          "المبلغ (ر.ي)": APPROVED_2022_BALANCE_SHEET.totalLiabilitiesAndEquity,
        },
      ];
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(bsRows),
        "الميزانية 2022"
      );

      const partnersSummaryRows = APPROVED_2022_PARTNERS.map((p) => {
        const acc = accountsMap[p.name];
        return {
          الشريك: p.name,
          الحساب: p.accountName,
          "رأس المال": p.capital,
          المسحوبات: p.withdrawals,
          السداد: p.repayments,
          "رصيد عند المحل": p.openingShopBalance,
          "صافي الحساب الجاري": acc ? acc.totals.netBalance : p.approvedNetBalance,
          "الصافي المعتمد": p.approvedNetBalance,
          ملاحظة: p.approvedNetNote,
        };
      });
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(partnersSummaryRows),
        "ملخص الشركاء 2022"
      );

      APPROVED_2022_PARTNERS.forEach((p) => {
        const acc = accountsMap[p.name];
        const rows = (acc?.lines || []).map((l) => ({
          التاريخ: l.entry_date,
          "نوع الحركة": ENTRY_TYPE_LABELS[l.entry_type] || l.entry_type,
          البيان: l.description,
          "الحساب المقابل": l.counter_account,
          مدين: l.debit,
          دائن: l.credit,
          الرصيد: l.running_balance,
        }));
        const safeSheetName = p.name.slice(0, 28);
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), safeSheetName);
      });

      XLSX.writeFile(wb, `الموقف-المالي-للشركاء-2022-${activeSlug || "medo"}.xlsx`);
      setStatusBanner({ type: "success", text: "تم تنزيل ملف Excel بنجاح." });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر إنشاء ملف Excel.",
      });
    }
  };

  const handleDownloadCsv = () => {
    try {
      const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csvRows: string[] = [
        ["القسم", "التاريخ/البند", "البيان/الحساب", "مدين", "دائن", "الرصيد/المبلغ"].map(escape).join(","),
      ];

      APPROVED_2022_INCOME.forEach((i) => {
        csvRows.push(["قائمة الدخل 2022", i.label, "", "", "", i.amount].map(escape).join(","));
      });
      APPROVED_2022_BALANCE_SHEET.assets.forEach((a) => {
        csvRows.push(["الميزانية - الأصول", a.label, "", "", "", a.amount].map(escape).join(","));
      });
      APPROVED_2022_BALANCE_SHEET.liabilitiesAndEquity.forEach((l) => {
        csvRows.push(
          ["الميزانية - الالتزامات وحقوق الملكية", l.label, "", "", "", l.amount]
            .map(escape)
            .join(",")
        );
      });
      APPROVED_2022_PARTNERS.forEach((p) => {
        const acc = accountsMap[p.name];
        (acc?.lines || []).forEach((line) => {
          csvRows.push(
            [
              p.accountName,
              line.entry_date,
              `${line.description} (${line.counter_account})`,
              line.debit,
              line.credit,
              line.running_balance,
            ]
              .map(escape)
              .join(",")
          );
        });
      });

      const blob = new Blob(["\uFEFF" + csvRows.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `الموقف-المالي-للشركاء-2022-${activeSlug || "medo"}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusBanner({ type: "success", text: "تم تنزيل ملف CSV بنجاح." });
    } catch (err) {
      setStatusBanner({
        type: "error",
        text: err instanceof Error ? err.message : "تعذر إنشاء ملف CSV.",
      });
    }
  };

  const handleDownloadPdf = async () => {
    const el = document.getElementById("position-2022-printable");
    if (!el) return;
    setExportingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = (html2pdfModule as any).default || html2pdfModule;
      await html2pdf()
        .set({
          margin: 8,
          filename: `الموقف-المالي-للشركاء-2022-${activeSlug || "medo"}.pdf`,
          image: { type: "jpeg", quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#0A192F" },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(el)
        .save();
      setStatusBanner({ type: "success", text: "تم تنزيل ملف PDF بنجاح." });
    } catch (err) {
      setStatusBanner({
        type: "info",
        text: "تعذر توليد PDF مباشرة؛ يمكنك استخدام زر الطباعة وحفظه كـ PDF.",
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    universalPrint("position-2022-printable");
  };

  return (
    <div
      dir="rtl"
      className="space-y-6 text-slate-100"
      style={{ fontFamily: "'Cairo', 'Tajawal', sans-serif" }}
    >
      {/* شريط التحكم والأزرار (مخفي عند الطباعة) */}
      <div className="print:hidden bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#C9A227] shrink-0" />
              <span>الموقف المالي للشركاء 2022 وحساب جاري الشريك</span>
            </h2>
            <p className="text-xs text-slate-300">
              {APPROVED_2022_PERIOD.label} — {companyName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleSyncToSupabase()}
              disabled={syncing}
              className="min-h-[38px] min-w-[152px] px-3 rounded-xl text-xs font-black bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5 shrink-0" />
              <span>{syncing ? "جارٍ الترحيل..." : "ترحيل إلى Supabase"}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAccounts()}
              disabled={loading}
              className="min-h-[38px] min-w-[84px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] shrink-0 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
          </div>
        </div>

        {/* اختيار رقم الهاتف + أزرار المشاركة والتنزيل */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 pt-3 border-t border-[#1E3A8A]/40">
          <div className="xl:col-span-5 flex flex-col sm:flex-row gap-2">
            <input
              type="tel"
              value={recipientPhone}
              onChange={(e) => setRecipientPhone(e.target.value)}
              placeholder="رقم هاتف المستلم (مثال: 777123456)"
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#C9A227]"
            />
            <button
              type="button"
              onClick={() => void handlePickContact()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/40 text-[#C9A227] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Contact className="w-3.5 h-3.5 shrink-0" />
              <span>{recipientName ? recipientName : "جهات الاتصال"}</span>
            </button>
          </div>

          <div className="xl:col-span-7 flex flex-wrap items-center gap-2 xl:justify-end">
            <button
              type="button"
              onClick={() => handleShareWhatsApp()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" />
              <span>واتساب</span>
            </button>
            <button
              type="button"
              onClick={() => handleShareTelegram()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>تليجرام</span>
            </button>
            <button
              type="button"
              onClick={() => handleShareSms()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>SMS</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadExcel()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-emerald-500/40 text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCsv()}
              className="min-h-[38px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/60 text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void handleDownloadPdf()}
              disabled={exportingPdf}
              className="min-h-[38px] min-w-[104px] px-3 rounded-xl text-xs font-bold bg-[#172A45] hover:bg-[#1E3A8A]/60 border border-rose-500/40 text-rose-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{exportingPdf ? "جارٍ التصدير..." : "PDF"}</span>
            </button>
            <button
              type="button"
              onClick={() => handlePrint()}
              className="min-h-[38px] min-w-[82px] px-3 rounded-xl text-xs font-black bg-[#0A192F] hover:bg-[#172A45] border border-[#C9A227]/60 text-[#C9A227] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span>طباعة</span>
            </button>
          </div>
        </div>

        {statusBanner && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 ${
              statusBanner.type === "success"
                ? "bg-emerald-950/50 border-emerald-500/40 text-emerald-200"
                : statusBanner.type === "error"
                  ? "bg-rose-950/50 border-rose-500/40 text-rose-200"
                  : "bg-sky-950/50 border-sky-500/40 text-sky-200"
            }`}
          >
            {statusBanner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
        )}
      </div>

      {/* منطقة التقرير القابلة للطباعة والتصدير */}
      <div id="position-2022-printable" className="space-y-6">
        {/* ترويسة التقرير */}
        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#C9A227]">تقرير معتمد — القيد المزدوج (مدين = دائن)</p>
            <h3 className="text-xl font-black text-white mt-0.5">
              الموقف المالي للشركاء 2022 — {companyName}
            </h3>
            <p className="text-xs text-slate-300 mt-1">{APPROVED_2022_PERIOD.label}</p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 py-2">
              <div className="text-slate-400">صافي الربح النهائي</div>
              <div className="text-sm font-black text-emerald-400 tabular-nums">
                {formatYER(1844528.02)} ر.ي
              </div>
            </div>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3.5 py-2">
              <div className="text-slate-400">رأس المال المعتمد</div>
              <div className="text-sm font-black text-[#C9A227] tabular-nums">
                {formatYER(5000000.0)} ر.ي
              </div>
            </div>
          </div>
        </div>

        {/* 1) ملخص الموقف المالي العام (قائمة الدخل 2022) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Scale className="w-4 h-4 shrink-0" />
              <span>1. ملخص الموقف المالي العام (قائمة الدخل — 2022)</span>
            </h4>
            <span className="text-[11px] font-bold text-slate-300">العملة: ريال يمني (ر.ي)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-[#0A192F] text-slate-300">
                <tr>
                  <th className="py-2.5 px-4 font-bold">البند</th>
                  <th className="py-2.5 px-4 font-bold text-left">المبلغ (ر.ي)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {APPROVED_2022_INCOME.map((row) => {
                  const isTotal = "isTotal" in row && row.isTotal;
                  const isSubtotal = "isSubtotal" in row && row.isSubtotal;
                  return (
                    <tr
                      key={row.label}
                      className={
                        isTotal
                          ? "bg-[#C9A227]/15 text-[#C9A227] font-black"
                          : isSubtotal
                            ? "bg-[#172A45]/70 text-white font-bold"
                            : "text-slate-200"
                      }
                    >
                      <td className="py-2.5 px-4">{row.label}</td>
                      <td className="py-2.5 px-4 text-left tabular-nums font-mono">
                        {formatYER(row.amount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2) الميزانية العمومية (2022) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Scale className="w-4 h-4 shrink-0" />
              <span>2. الميزانية العمومية (2022) — رأس المال 5,000,000 ر.ي</span>
            </h4>
            <span
              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${
                isBalanceSheetBalanced
                  ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                  : "bg-rose-500/15 border-rose-500/40 text-rose-300"
              }`}
            >
              {isBalanceSheetBalanced
                ? "متزنة تماماً (المدين = الدائن — الفرق 0.00)"
                : `فرق التوازن: ${formatYER(balanceDiff)} ر.ي`}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#1E3A8A]/40">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">الأصول</th>
                    <th className="py-2.5 px-4 font-bold text-left">المبلغ (ر.ي)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {APPROVED_2022_BALANCE_SHEET.assets.map((row) => (
                    <tr key={row.label} className="text-slate-200">
                      <td className="py-2.5 px-4">{row.label}</td>
                      <td className="py-2.5 px-4 text-left tabular-nums font-mono">
                        {formatYER(row.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#C9A227]/15 text-[#C9A227] font-black">
                    <td className="py-3 px-4">الإجمالي</td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono">
                      {formatYER(APPROVED_2022_BALANCE_SHEET.totalAssets)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs sm:text-sm">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">الالتزامات وحقوق الملكية</th>
                    <th className="py-2.5 px-4 font-bold text-left">المبلغ (ر.ي)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {APPROVED_2022_BALANCE_SHEET.liabilitiesAndEquity.map((row) => (
                    <tr key={row.label} className="text-slate-200">
                      <td className="py-2.5 px-4">{row.label}</td>
                      <td className="py-2.5 px-4 text-left tabular-nums font-mono">
                        {formatYER(row.amount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-[#C9A227]/15 text-[#C9A227] font-black">
                    <td className="py-3 px-4">الإجمالي</td>
                    <td className="py-3 px-4 text-left tabular-nums font-mono">
                      {formatYER(APPROVED_2022_BALANCE_SHEET.totalLiabilitiesAndEquity)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 3) جدول حساب الشركاء (2022) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Users className="w-4 h-4 shrink-0" />
              <span>3. حساب الشركاء (2022) — توزيع رأس المال بالتساوي</span>
            </h4>
            <span className="text-[11px] font-bold text-slate-300">
              مجموع رأس المال: {formatYER(totalPartnerCapital)} ر.ي
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs sm:text-sm">
              <thead className="bg-[#0A192F] text-slate-300">
                <tr>
                  <th className="py-2.5 px-4 font-bold">الشريك</th>
                  <th className="py-2.5 px-4 font-bold">رأس المال</th>
                  <th className="py-2.5 px-4 font-bold">المسحوبات / السحب</th>
                  <th className="py-2.5 px-4 font-bold">السداد</th>
                  <th className="py-2.5 px-4 font-bold">الأرباح / الراتب</th>
                  <th className="py-2.5 px-4 font-bold">الصافي (له/عليه)</th>
                  <th className="py-2.5 px-4 font-bold print:hidden">كشف الحساب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {APPROVED_2022_PARTNERS.map((p) => {
                  const live = accountsMap[p.name];
                  const capital = live ? live.totals.capital : p.capital;
                  const withdrawals = live ? live.totals.withdrawals : p.withdrawals;
                  const repayments = live ? live.totals.repayments : p.repayments;
                  const profitsAndBal = live
                    ? live.totals.profits + live.totals.openingBalance
                    : p.openingShopBalance;
                  const netBalance = live ? live.totals.netBalance : p.approvedNetBalance;
                  const isSelected = selectedPartner === p.name;
                  return (
                    <tr
                      key={p.name}
                      className={isSelected ? "bg-[#172A45]" : "text-slate-200"}
                    >
                      <td className="py-3 px-4 font-bold text-white">
                        <div>{p.name}</div>
                        <div className="text-[11px] text-slate-400 font-normal">
                          {live?.accountName || p.accountName} ({live?.accountCode || p.accountCode})
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-emerald-300">
                        {formatYER(capital)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-rose-300">
                        {formatYER(withdrawals)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-sky-300">
                        {formatYER(repayments)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono text-amber-300">
                        {formatYER(profitsAndBal)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-mono font-black text-[#C9A227]">
                        <div>{formatYER(netBalance)}</div>
                        <div className="text-[11px] text-emerald-300 font-sans font-bold">
                          {netBalance >= 0 ? "له" : "عليه"}
                        </div>
                      </td>
                      <td className="py-3 px-4 print:hidden">
                        <button
                          type="button"
                          onClick={() => setSelectedPartner(p.name)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border cursor-pointer whitespace-nowrap ${
                            isSelected
                              ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                              : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:border-[#C9A227]/60"
                          }`}
                        >
                          {isSelected ? "معروض أدناه" : "عرض الكشف"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-[#0A192F] font-black text-[#C9A227]">
                  <td className="py-3 px-4">الإجمالي</td>
                  <td className="py-3 px-4 tabular-nums font-mono">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.capital ?? p.capital),
                        0
                      )
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono text-rose-300">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.withdrawals ?? p.withdrawals),
                        0
                      )
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono text-sky-300">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.repayments ?? p.repayments),
                        0
                      )
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono text-amber-300">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce((s, p) => {
                        const live = accountsMap[p.name];
                        return s + (live ? live.totals.profits + live.totals.openingBalance : p.openingShopBalance);
                      }, 0)
                    )}
                  </td>
                  <td className="py-3 px-4 tabular-nums font-mono">
                    {formatYER(
                      APPROVED_2022_PARTNERS.reduce(
                        (s, p) => s + (accountsMap[p.name]?.totals.netBalance ?? p.approvedNetBalance),
                        0
                      )
                    )}
                  </td>
                  <td className="print:hidden" />
                </tr>
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-[#0A192F]/80 border-t border-[#1E3A8A]/40 text-xs text-slate-300 space-y-1">
            <p>
              • مصدر الأرقام: يقرأ الجدول أعلاه مباشرة من <code className="font-mono text-[#C9A227]">partner_current_account_entries</code> عبر <code className="font-mono text-[#C9A227]">getPartnerCurrentAccount(activeSlug, partnerName, 2022)</code>.
            </p>
          </div>
        </section>

        {/* 4) كشف حساب تفصيلي (حساب جاري الشريك) */}
        <section className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 bg-[#172A45] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-black text-[#C9A227]">
                4. كشف حساب تفصيلي — {activeAccount?.accountName || `${selectedPartner} - حساب جاري`}
              </h4>
              <p className="text-[11px] text-slate-300 mt-0.5">
                رمز الحساب: {activeAccount?.accountCode || activePartnerSpec?.accountCode || "—"} |{" "}
                المصدر: {activeAccount ? SOURCE_LABELS[activeAccount.source] : "جارٍ التحميل..."}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 print:hidden">
              {APPROVED_2022_PARTNERS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setSelectedPartner(p.name)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                    selectedPartner === p.name
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                      : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:border-[#C9A227]/60"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          {activeAccount && (
            <>
              {/* بطاقات ملخص الشريك */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 p-4 bg-[#0A192F]/50 border-b border-[#1E3A8A]/40 text-xs">
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">رأس المال</div>
                  <div className="font-black text-emerald-300 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.capital)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">المسحوبات</div>
                  <div className="font-black text-rose-300 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.withdrawals)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">التحويلات</div>
                  <div className="font-black text-slate-200 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.transfers)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">السداد</div>
                  <div className="font-black text-sky-300 tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.repayments)}
                  </div>
                </div>
                <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-slate-400">الأرباح / رصيد محل</div>
                  <div className="font-black text-amber-300 tabular-nums mt-0.5">
                    {formatYER(
                      activeAccount.totals.profits + activeAccount.totals.openingBalance
                    )}
                  </div>
                </div>
                <div className="bg-[#172A45] border border-[#C9A227]/60 rounded-xl p-3">
                  <div className="text-[#C9A227]">صافي الرصيد</div>
                  <div className="font-black text-white tabular-nums mt-0.5">
                    {formatYER(activeAccount.totals.netBalance)}{" "}
                    <span className="text-[10px] text-emerald-300">
                      {activeAccount.totals.netBalance >= 0 ? "له" : "عليه"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs sm:text-sm">
                  <thead className="bg-[#0A192F] text-slate-300">
                    <tr>
                      <th className="py-2.5 px-4 font-bold">التاريخ</th>
                      <th className="py-2.5 px-4 font-bold">النوع</th>
                      <th className="py-2.5 px-4 font-bold">البيان</th>
                      <th className="py-2.5 px-4 font-bold">الحساب المقابل</th>
                      <th className="py-2.5 px-4 font-bold text-left">مدين</th>
                      <th className="py-2.5 px-4 font-bold text-left">دائن</th>
                      <th className="py-2.5 px-4 font-bold text-left">الرصيد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30">
                    {activeAccount.lines.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 px-4 text-center text-slate-400">
                          لا توجد حركات مسجلة لهذا الشريك في سنة 2022.
                        </td>
                      </tr>
                    ) : (
                      activeAccount.lines.map((line) => (
                        <tr key={line.id} className="text-slate-200">
                          <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                            {line.entry_date}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap text-[#C9A227] font-bold">
                            {ENTRY_TYPE_LABELS[line.entry_type] || line.entry_type}
                          </td>
                          <td className="py-2.5 px-4">{line.description}</td>
                          <td className="py-2.5 px-4 text-slate-300">{line.counter_account}</td>
                          <td className="py-2.5 px-4 text-left tabular-nums font-mono text-rose-300">
                            {line.debit > 0 ? formatYER(line.debit) : "—"}
                          </td>
                          <td className="py-2.5 px-4 text-left tabular-nums font-mono text-emerald-300">
                            {line.credit > 0 ? formatYER(line.credit) : "—"}
                          </td>
                          <td className="py-2.5 px-4 text-left tabular-nums font-mono font-bold text-white">
                            {formatYER(line.running_balance)}{" "}
                            <span className="text-[10px] font-sans text-slate-300">
                              {line.running_balance >= 0 ? "له" : "عليه"}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                    <tr className="bg-[#0A192F] font-black text-[#C9A227]">
                      <td colSpan={4} className="py-3 px-4">
                        الإجمالي
                      </td>
                      <td className="py-3 px-4 text-left tabular-nums font-mono text-rose-300">
                        {formatYER(activeAccount.totals.totalDebit)}
                      </td>
                      <td className="py-3 px-4 text-left tabular-nums font-mono text-emerald-300">
                        {formatYER(activeAccount.totals.totalCredit)}
                      </td>
                      <td className="py-3 px-4 text-left tabular-nums font-mono">
                        {formatYER(activeAccount.totals.netBalance)}{" "}
                        <span className="text-[10px] font-sans">
                          {activeAccount.totals.netBalance >= 0 ? "له" : "عليه"}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default PartnershipPosition2022View;
