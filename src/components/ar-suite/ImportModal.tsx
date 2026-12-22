import React, { useState, useRef } from "react";
import {
  X,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  FileJson,
  Loader2,
} from "lucide-react";
import {
  AR_BENCHMARK,
  bulkImportCustomersAr,
  downloadUnifiedArTemplateCsv,
  exportArBackupJson,
  exportArCustomersToCsvBom,
  parseArCustomersImportFile,
} from "../../services/customersArSuiteService";
import {
  ArImportQualityReport,
  CustomerArRecord,
  ParsedArCustomerRow,
} from "./types";

export interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeSlug: string;
  branchId: string | null;
  existingCustomers: CustomerArRecord[];
  onImported: (insertedCount: number) => void;
}

const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  activeSlug,
  branchId,
  existingCustomers,
  onImported,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedArCustomerRow[]>([]);
  const [report, setReport] = useState<ArImportQualityReport | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsParsing(true);
    try {
      const result = await parseArCustomersImportFile(file, existingCustomers);
      setRows(result.rows);
      setReport(result.report);
      if (result.report.errors.length > 0 && result.rows.length === 0) {
        setErrorMsg(result.report.errors.slice(0, 3).join(" | "));
      }
    } catch (err: any) {
      setErrorMsg(`تعذر قراءة الملف: ${err?.message || String(err)}`);
    } finally {
      setIsParsing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleCommitImport = async () => {
    if (rows.length === 0) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsImporting(true);
    try {
      const { inserted, error } = await bulkImportCustomersAr(
        activeSlug,
        branchId,
        rows,
        skipDuplicates,
        report?.fileName || "CSV_IMPORT"
      );
      if (error) {
        setErrorMsg(error);
        return;
      }
      setSuccessMsg(`تم استيراد ${inserted.toLocaleString("en-US")} عميل بنجاح إلى جدول customers_ar.`);
      onImported(inserted);
      setRows([]);
      setReport(null);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[99998] bg-[#0A192F]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#112240] border border-[#C9A227]/50 rounded-2xl shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/60">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[#C9A227]" />
              استيراد وتصدير ومطابقة العملاء (CSV / XLSX)
            </h2>
            <p className="text-[11px] text-slate-300 mt-0.5">
              يدعم الملف الأم العربي (customers_medo_13_12_2026.csv) والقالب الإنجليزي (medo_ar_template_55.csv)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:bg-[#1E3A8A]/40 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={downloadUnifiedArTemplateCsv}
              className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-100 hover:border-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C9A227]" />
              قالب CSV (UTF-8 BOM)
            </button>
            <button
              type="button"
              onClick={() =>
                exportArCustomersToCsvBom(
                  existingCustomers,
                  `medo_ar_${activeSlug}_utf8_bom.csv`
                )
              }
              className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-100 hover:border-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              تصدير CSV (UTF-8 BOM)
            </button>
            <button
              type="button"
              onClick={() =>
                exportArBackupJson(
                  {
                    exported_at: new Date().toISOString(),
                    tenant_slug: activeSlug,
                    branch_id: branchId,
                    count: existingCustomers.length,
                    customers_ar: existingCustomers,
                  },
                  `medo_ar_${activeSlug}_backup.json`
                )
              }
              className="min-h-[38px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-100 hover:border-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileJson className="w-4 h-4 text-sky-400" />
              نسخة احتياطية JSON
            </button>
          </div>

          <div className="p-6 rounded-xl border-2 border-dashed border-[#C9A227]/50 bg-[#0A192F]/70 text-center space-y-3">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <Upload className="w-8 h-8 text-[#C9A227] mx-auto" />
            <div className="text-sm font-bold text-white">
              اختر ملف العملاء (CSV / XLSX / XLS) للفحص وإصدار تقرير الجودة والمطابقة
            </div>
            <p className="text-[11px] text-slate-400">
              يُحوّل الأرقام العربية والفواصل تلقائياً، يحفظ إشارة الرصيد (موجب/سالب/صفري)، ولا يُسقط الصف عند فراغ الاسم الإنجليزي أو العنوان.
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={isParsing}
              className="min-h-[40px] px-5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              {isParsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {isParsing ? "جاري التحليل والفحص..." : "اختيار ملف للفحص"}
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {report && (
            <div className="space-y-4 bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#C9A227]">
                  تقرير الجودة والمطابقة قبل الاعتماد — {report.fileName}
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#112240] text-slate-200 border border-[#1E3A8A]">
                  الصيغة المكتشفة:{" "}
                  {report.detectedFormat === "MOTHER_AR"
                    ? "الملف الأم العربي"
                    : report.detectedFormat === "TEMPLATE_EN"
                    ? "القالب الإنجليزي"
                    : "مختلط"}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#112240] border border-[#1E3A8A]/50">
                  <div className="text-slate-400">إجمالي السجلات</div>
                  <div className="text-lg font-black text-white font-mono tabular-nums">
                    {report.totalRows.toLocaleString("en-US")}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#112240] border border-emerald-500/40">
                  <div className="text-emerald-300">الذمم الموجبة ({report.positiveCount})</div>
                  <div className="text-base font-black text-emerald-400 font-mono tabular-nums">
                    {fmt(report.positiveSum)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#112240] border border-sky-500/40">
                  <div className="text-sky-300">السالبة المعزولة ({report.negativeCount})</div>
                  <div className="text-base font-black text-sky-400 font-mono tabular-nums">
                    {fmt(report.negativeSum)}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#112240] border border-[#C9A227]/50">
                  <div className="text-[#C9A227]">صافي الرصيد</div>
                  <div className="text-base font-black text-[#C9A227] font-mono tabular-nums">
                    {fmt(report.netBalance)}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#112240] border border-[#1E3A8A]/60 space-y-1.5 text-xs">
                <div className="font-bold text-slate-200 mb-1">
                  مطابقة معيار الملف الأم (customers_medo_13_12_2026.csv):
                </div>
                <div className="flex flex-wrap gap-4">
                  <span className={report.benchmarkCheck.matchesExpectedCount1335 ? "text-emerald-400 font-bold" : "text-amber-300"}>
                    {report.benchmarkCheck.matchesExpectedCount1335 ? "✅" : "⚠️"} العدد: {report.totalRows} / {AR_BENCHMARK.EXPECTED_COUNT}
                  </span>
                  <span className={report.benchmarkCheck.matchesExpectedNet15677344 ? "text-emerald-400 font-bold" : "text-amber-300"}>
                    {report.benchmarkCheck.matchesExpectedNet15677344 ? "✅" : "⚠️"} الصافي: {fmt(report.netBalance)} / {fmt(AR_BENCHMARK.EXPECTED_NET)}
                  </span>
                  <span className={report.benchmarkCheck.matchesExpectedNegative40 ? "text-emerald-400 font-bold" : "text-amber-300"}>
                    {report.benchmarkCheck.matchesExpectedNegative40 ? "✅" : "⚠️"} السالبة المعزولة: {report.negativeCount} / {AR_BENCHMARK.EXPECTED_NEGATIVE_COUNT}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 pt-1">
                  صفري: {report.zeroCount} · مكرر: {report.duplicateRows} · بدون هاتف: {report.missingPhoneRows} · بدون اسم إنجليزي (محتفظ بها): {report.missingEnglishNameRows} · بدون عنوان (محتفظ بها): {report.missingAddressRows}
                </div>
              </div>

              {report.errors.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-950/50 border border-amber-500/40 text-amber-200 text-[11px] max-h-28 overflow-y-auto space-y-0.5">
                  {report.errors.map((err, i) => (
                    <div key={i}>• {err}</div>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto rounded-lg border border-[#1E3A8A]/50 max-h-56">
                <table className="w-full text-right text-[11px]">
                  <thead className="bg-[#112240] text-[#C9A227] sticky top-0">
                    <tr>
                      <th className="p-2">#</th>
                      <th className="p-2">الاسم بالعربي</th>
                      <th className="p-2">الهاتف الموحد</th>
                      <th className="p-2">الرصيد الافتتاحي</th>
                      <th className="p-2">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30">
                    {rows.slice(0, 20).map((r) => (
                      <tr key={r.rowNumber} className={r.isDuplicate ? "bg-amber-950/25" : ""}>
                        <td className="p-2 font-mono">{r.rowNumber}</td>
                        <td className="p-2 font-bold text-white">{r.name_ar}</td>
                        <td className="p-2 font-mono text-slate-300" dir="ltr">
                          {r.phone_normalized || r.phone_raw || "—"}
                        </td>
                        <td
                          className={`p-2 font-mono font-bold tabular-nums ${
                            r.opening_balance < 0
                              ? "text-sky-300"
                              : r.opening_balance > 0
                              ? "text-emerald-400"
                              : "text-slate-400"
                          }`}
                        >
                          {fmt(r.opening_balance)}
                        </td>
                        <td className="p-2">
                          {r.isDuplicate ? (
                            <span className="text-amber-300 font-bold">{r.duplicateReason}</span>
                          ) : r.opening_balance < 0 ? (
                            <span className="text-sky-300">رصيد دائن / سلفة</span>
                          ) : (
                            <span className="text-emerald-400">جاهز</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                    className="w-4 h-4 accent-[#C9A227]"
                  />
                  استبعاد السجلات المكررة تلقائياً ({report.duplicateRows})
                </label>

                <button
                  type="button"
                  onClick={handleCommitImport}
                  disabled={isImporting || rows.length === 0}
                  className="min-h-[40px] px-5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  {isImporting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  {isImporting
                    ? "جاري الاعتماد والحفظ..."
                    : `اعتماد واستيراد ${(skipDuplicates ? report.validRows : report.totalRows).toLocaleString("en-US")} سجل`}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
