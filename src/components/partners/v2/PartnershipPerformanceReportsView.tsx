import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Download,
  Loader2,
  Printer,
  Save,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import type { ERPUser } from "../../../types/erp";
import {
  fetchPerformanceReportsFromDB,
  generatePerformanceReport,
  savePerformanceReportToDB,
  type GeneratedPerformanceReport,
  type PositionManagedYear,
} from "../../../services/partnershipV2Service";

interface PartnershipPerformanceReportsViewProps {
  activeSlug: string;
  companyName?: string;
  currentUser?: ERPUser;
}

const YEARS: PositionManagedYear[] = [2022, 2023, 2024, 2025, 2026];
const PERIODS = ["سنوي", "نصف سنوي (النصف الأول)", "نصف سنوي (النصف الثاني)", "ربع سنوي"];
const REPORT_TYPES = [
  "تقرير الأداء المالي الشامل",
  "تحليل الربحية والسيولة",
  "تقرير مخاطر الملاءة المالية",
];

function fmt(n: number): string {
  return (Number(n) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const PartnershipPerformanceReportsView: React.FC<
  PartnershipPerformanceReportsViewProps
> = ({ activeSlug, companyName = "المنشأة النشطة", currentUser }) => {
  const actorName = currentUser?.name || "الإدارة المعتمدة";

  const [fiscalYear, setFiscalYear] = useState<PositionManagedYear>(2022);
  const [period, setPeriod] = useState<string>(PERIODS[0]);
  const [reportType, setReportType] = useState<string>(REPORT_TYPES[0]);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [report, setReport] = useState<GeneratedPerformanceReport | null>(null);
  const [history, setHistory] = useState<Array<Record<string, any>>>([]);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const showNotice = useCallback((type: "ok" | "err", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const loadHistory = useCallback(async () => {
    if (!activeSlug) return;
    const rows = await fetchPerformanceReportsFromDB(activeSlug);
    setHistory(rows);
  }, [activeSlug]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await generatePerformanceReport(activeSlug, {
        fiscalYear,
        period,
        reportType,
        companyName,
      });
      setReport(res);
      showNotice(
        "ok",
        res.aiAvailable
          ? "تم توليد التقرير المؤسسي عبر Gemini AI بنجاح"
          : "تم حساب النسب المالية برمجياً (خدمة AI غير مهيأة على الخادم)"
      );
    } catch (err) {
      showNotice("err", `تعذر توليد التقرير: ${(err as Error).message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!report) return;
    setSaving(true);
    try {
      const res = await savePerformanceReportToDB(activeSlug, report, actorName);
      if (res.saved) {
        showNotice("ok", "تم حفظ التقرير في partnership_performance_reports");
        await loadHistory();
      } else {
        showNotice("err", res.error || "تعذر حفظ التقرير — نفّذ SQL أولاً");
      }
    } finally {
      setSaving(false);
    }
  };

  const escapeHtml = (value: unknown): string =>
    String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const handleExportPdf = async () => {
    if (!report) return;
    try {
      const html2pdfMod = await import("html2pdf.js");
      const html2pdf = (html2pdfMod as any).default || html2pdfMod;
      const m = report.metrics;
      const node = document.createElement("div");
      node.setAttribute("dir", "rtl");
      node.style.padding = "24px";
      node.style.fontFamily = "sans-serif";
      node.style.color = "#0f172a";
      node.innerHTML = `
        <h2 style="color:#0A192F;margin-bottom:4px;">${escapeHtml(report.reportType)} — ${escapeHtml(companyName)}</h2>
        <p style="font-size:11px;color:#475569;margin-bottom:14px;">السنة المالية: ${escapeHtml(report.fiscalYear)} • الفترة: ${escapeHtml(report.period)}</p>
        <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:16px;">
          <tr><td style="border:1px solid #cbd5e1;padding:6px;">هامش صافي الربح</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:left;">${escapeHtml(m.netMarginPercent)}%</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px;">العائد على حقوق الملكية (ROE)</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:left;">${escapeHtml(m.roePercent)}%</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px;">العائد على الأصول (ROA)</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:left;">${escapeHtml(m.roaPercent)}%</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px;">النسبة الجارية</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:left;">${escapeHtml(m.currentRatio)}</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px;">الدين إلى حقوق الملكية (D/E)</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:left;">${escapeHtml(m.debtToEquity)}</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px;">دوران المخزون</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:left;">${escapeHtml(m.inventoryTurnover)}x</td></tr>
          <tr><td style="border:1px solid #cbd5e1;padding:6px;">دوران المدينين</td><td style="border:1px solid #cbd5e1;padding:6px;text-align:left;">${escapeHtml(m.receivablesTurnover)}x</td></tr>
        </table>
        <div style="font-size:12px;line-height:1.8;white-space:pre-wrap;border-top:2px solid #C9A227;padding-top:10px;">${escapeHtml(report.aiSummary)}</div>
      `;
      await html2pdf()
        .set({
          margin: 10,
          filename: `Performance_Report_${report.fiscalYear}.pdf`,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2 },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(node)
        .save();
      showNotice("ok", "تم تصدير تقرير الأداء بصيغة PDF");
    } catch {
      showNotice("err", "تعذر تصدير PDF");
    }
  };

  const handleShare = async () => {
    if (!report) return;
    const m = report.metrics;
    const text = [
      `📊 ${report.reportType} — ${companyName} (${report.fiscalYear} / ${report.period})`,
      `• هامش صافي: ${m.netMarginPercent}% | ROE: ${m.roePercent}% | ROA: ${m.roaPercent}%`,
      `• النسبة الجارية: ${m.currentRatio} | D/E: ${m.debtToEquity}`,
      `• دوران المخزون: ${m.inventoryTurnover}x | دوران المدينين: ${m.receivablesTurnover}x`,
      `──────────────────`,
      report.aiSummary.slice(0, 700),
    ].join("\n");

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: report.reportType, text });
        return;
      } catch {
        // user cancelled or unavailable
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showNotice("ok", "تم نسخ ملخص التقرير للمشاركة");
    } catch {
      showNotice("err", "تعذر النسخ التلقائي");
    }
  };

  return (
    <div dir="rtl" className="space-y-4 text-slate-100">
      {/* Controls */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-4">
        <div>
          <h2 className="text-lg font-black text-[#C9A227] flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            <span>تقارير الأداء المؤسسية (AI) — {companyName}</span>
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            نسب مالية محسوبة برمجياً + تحليل تنفيذي ذكي عبر Gemini API (/api/gemini/advisor)
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-300">السنة المالية</span>
            <select
              value={fiscalYear}
              onChange={(e) => setFiscalYear(Number(e.target.value) as PositionManagedYear)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-300">الفترة</span>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
            >
              {PERIODS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-300">نوع التقرير</span>
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2 text-slate-100"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt} value={rt}>
                  {rt}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={generating}
              className="w-full min-h-[38px] rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>توليد التقرير</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Toast */}
      {toast && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-bold border flex items-center justify-between ${
            toast.type === "ok"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
              : "bg-rose-500/15 border-rose-500/40 text-rose-200"
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Results Area */}
      {report && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="min-h-[36px] px-3.5 rounded-lg bg-emerald-600/20 border border-emerald-500/50 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>حفظ التقرير</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#172A45] border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#172A45] border border-[#1E3A8A]/60 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>مشاركة</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#172A45] border border-[#1E3A8A]/60 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة</span>
            </button>
          </div>

          {/* Computed Financial Ratios */}
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1E3A8A]/50 text-sm font-black text-[#C9A227]">
              النسب والمؤشرات المالية المحسوبة برمجياً — {report.fiscalYear}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 text-xs">
              {[
                { label: "هامش صافي الربح", val: `${report.metrics.netMarginPercent}%`, cls: "text-emerald-300" },
                { label: "العائد على حقوق الملكية (ROE)", val: `${report.metrics.roePercent}%`, cls: "text-[#C9A227]" },
                { label: "العائد على الأصول (ROA)", val: `${report.metrics.roaPercent}%`, cls: "text-sky-300" },
                { label: "النسبة الجارية", val: `${report.metrics.currentRatio}`, cls: "text-white" },
                { label: "الدين / حقوق الملكية (D/E)", val: `${report.metrics.debtToEquity}`, cls: "text-amber-300" },
                { label: "دوران المخزون", val: `${report.metrics.inventoryTurnover}x`, cls: "text-purple-300" },
                { label: "دوران المدينين", val: `${report.metrics.receivablesTurnover}x`, cls: "text-cyan-300" },
                { label: "صافي الربح", val: fmt(report.metrics.netProfit), cls: "text-emerald-300" },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3">
                  <div className="text-[11px] text-slate-400">{kpi.label}</div>
                  <div className={`text-base font-black font-mono tabular-nums mt-1 ${kpi.cls}`}>
                    {kpi.val}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Executive Summary & AI Analysis */}
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-5 space-y-2">
            <h3 className="text-sm font-black text-[#C9A227] inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>الملخص التنفيذي والتحليل المؤسسي (AI)</span>
            </h3>
            <div className="text-xs leading-7 text-slate-100 whitespace-pre-wrap">
              {report.aiSummary}
            </div>
          </div>
        </div>
      )}

      {/* Saved Reports History */}
      {history.length > 0 && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-black text-[#C9A227]">
            التقارير المحفوظة ({history.length})
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
            {history.map((row) => (
              <div
                key={String(row.id)}
                className="flex flex-wrap items-center justify-between gap-2 bg-[#0A192F] rounded-lg px-3 py-2"
              >
                <span className="font-bold text-slate-100">
                  {String(row.report_type || "تقرير أداء")} — {String(row.fiscal_year)}
                </span>
                <span className="text-slate-400">{String(row.period || "")}</span>
                <button
                  type="button"
                  onClick={() =>
                    setReport({
                      fiscalYear: Number(row.fiscal_year),
                      period: String(row.period || ""),
                      reportType: String(row.report_type || ""),
                      metrics: row.data,
                      aiSummary: String(row.ai_summary || ""),
                      aiAvailable: true,
                      generatedAt: String(row.created_at || ""),
                    })
                  }
                  className="text-[#C9A227] font-bold hover:underline cursor-pointer"
                >
                  عرض
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
