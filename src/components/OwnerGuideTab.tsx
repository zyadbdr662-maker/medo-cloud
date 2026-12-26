import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  Download,
  Edit3,
  FileText,
  Printer,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";
import { CIVIL_DEFENSE_GUIDE_MD } from "../data/civilDefenseGuide";

interface OwnerGuideTabProps {
  onToast: (type: "success" | "error" | "info", msg: string) => void;
}

const formatTimestampForFilename = (): string => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = now.getFullYear();
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  const hh = pad(now.getHours());
  const min = pad(now.getMinutes());
  return `${yyyy}${mm}${dd}_${hh}${min}`;
};

const renderInlineFormatting = (text: string): React.ReactNode[] => {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={idx}
          dir="ltr"
          className="px-1.5 py-0.5 mx-0.5 rounded bg-[#0A192F] border border-[#1E3A5F] text-[#C9A227] font-mono text-xs inline-block"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={idx} className="font-black text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={idx} className="italic text-amber-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const GuideMarkdownRenderer: React.FC<{ content: string }> = ({ content }) => {
  const lines = useMemo(() => content.split(/\r?\n/), [content]);
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed === "---") {
      elements.push(<hr key={`hr-${i}`} className="border-[#1E3A5F] my-5" />);
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      const startIdx = i;
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      elements.push(
        <pre
          key={`code-${startIdx}`}
          dir="ltr"
          className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 overflow-x-auto text-xs font-mono text-emerald-300 leading-relaxed my-3 text-left"
        >
          {codeLines.join("\n")}
        </pre>
      );
      continue;
    }

    if (trimmed.startsWith("# ")) {
      elements.push(
        <h1
          key={`h1-${i}`}
          className="text-xl sm:text-2xl font-black text-[#C9A227] border-b border-[#C9A227]/30 pb-3 mb-4"
        >
          {renderInlineFormatting(trimmed.slice(2))}
        </h1>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      elements.push(
        <h2
          key={`h2-${i}`}
          className="text-lg sm:text-xl font-black text-white mt-6 mb-3 flex items-center gap-2 border-r-4 border-[#C9A227] pr-3"
        >
          {renderInlineFormatting(trimmed.slice(3))}
        </h2>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      elements.push(
        <h3 key={`h3-${i}`} className="text-sm sm:text-base font-bold text-amber-300 mt-4 mb-2">
          {renderInlineFormatting(trimmed.slice(4))}
        </h3>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      const startIdx = i;
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      elements.push(
        <blockquote
          key={`quote-${startIdx}`}
          className="bg-amber-500/10 border-r-4 border-[#C9A227] rounded-l-xl px-4 py-3 text-xs sm:text-sm text-amber-100 leading-relaxed my-3 space-y-1"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{renderInlineFormatting(ql)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (trimmed.startsWith("|")) {
      const tableLines: string[] = [];
      const startIdx = i;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const rows = tableLines
        .filter((row) => !/^\|[\s:-]+\|/.test(row.replace(/[^|\s:-]/g, "")))
        .map((row) =>
          row
            .replace(/^\|/, "")
            .replace(/\|$/, "")
            .split("|")
            .map((cell) => cell.trim())
        );

      if (rows.length > 0) {
        const [header, ...body] = rows;
        elements.push(
          <div
            key={`table-${startIdx}`}
            className="overflow-x-auto rounded-xl border border-[#1E3A5F] my-3"
          >
            <table className="w-full text-right text-xs sm:text-sm border-collapse">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  {header.map((cell, cIdx) => (
                    <th key={cIdx} className="p-3 font-black border-b border-[#1E3A5F]">
                      {renderInlineFormatting(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A5F]/60 bg-[#112240]/60">
                {body.map((r, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[#0A192F]/50">
                    {r.map((cell, cIdx) => (
                      <td key={cIdx} className="p-3 text-slate-200 align-top leading-relaxed">
                        {renderInlineFormatting(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    if (/^-\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const isOrdered = /^\d+\.\s+/.test(trimmed);
      const listItems: string[] = [];
      const startIdx = i;
      while (
        i < lines.length &&
        (isOrdered ? /^\d+\.\s+/.test(lines[i].trim()) : /^-\s+/.test(lines[i].trim()))
      ) {
        listItems.push(lines[i].trim().replace(isOrdered ? /^\d+\.\s+/ : /^-\s+/, ""));
        i += 1;
      }
      const ListTag = isOrdered ? "ol" : "ul";
      elements.push(
        <ListTag
          key={`list-${startIdx}`}
          className={`${
            isOrdered ? "list-decimal" : "list-disc"
          } list-inside space-y-1.5 bg-[#0A192F]/50 border border-[#1E3A5F]/60 rounded-xl p-4 my-3 text-xs sm:text-sm text-slate-200 leading-relaxed`}
        >
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineFormatting(item)}</li>
          ))}
        </ListTag>
      );
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="text-xs sm:text-sm text-slate-200 leading-relaxed my-2">
        {renderInlineFormatting(trimmed)}
      </p>
    );
    i += 1;
  }

  return <div className="space-y-1">{elements}</div>;
};

export const OwnerGuideTab: React.FC<OwnerGuideTabProps> = ({ onToast }) => {
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"formatted" | "raw">("formatted");
  const [editableText, setEditableText] = useState<string>(CIVIL_DEFENSE_GUIDE_MD);
  const [copied, setCopied] = useState(false);

  const sectionHeadings = useMemo(
    () =>
      CIVIL_DEFENSE_GUIDE_MD.split(/\r?\n/)
        .filter((l) => l.startsWith("## "))
        .map((l) => l.replace(/^##\s+/, "").trim()),
    []
  );

  const guideStats = useMemo(() => {
    const lines = CIVIL_DEFENSE_GUIDE_MD.split(/\r?\n/).length;
    return {
      chars: CIVIL_DEFENSE_GUIDE_MD.length,
      lines,
      sections: sectionHeadings.length,
    };
  }, [sectionHeadings]);

  useEffect(() => {
    if (!isViewModalOpen && !isEditModalOpen) {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsViewModalOpen(false);
        setIsEditModalOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      document.body.classList.remove("printing-owner-guide");
    };
  }, [isViewModalOpen, isEditModalOpen]);

  useEffect(() => {
    const cleanupPrintClass = () => {
      document.body.classList.remove("printing-owner-guide");
    };
    window.addEventListener("afterprint", cleanupPrintClass);
    return () => {
      window.removeEventListener("afterprint", cleanupPrintClass);
      document.body.classList.remove("printing-owner-guide");
    };
  }, []);

  const downloadFile = useCallback(
    (content: string, extension: "md" | "txt") => {
      try {
        const mimeType =
          extension === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8";
        const filename = `civil_defense_guide_${formatTimestampForFilename()}.${extension}`;
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        window.setTimeout(() => {
          URL.revokeObjectURL(url);
        }, 1000);
        onToast("success", `تم تنزيل الملف (${filename}) بنجاح`);
      } catch (err: any) {
        onToast("error", `تعذر تنزيل الملف: ${err?.message || "خطأ غير متوقع"}`);
      }
    },
    [onToast]
  );

  const handleCopyToClipboard = useCallback(
    async (textToCopy: string) => {
      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
          throw new Error("المتصفح لا يدعم النسخ المباشر إلى الحافظة");
        }
        await navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        onToast("success", "تم نسخ الدليل الكامل إلى الحافظة بنجاح");
        window.setTimeout(() => setCopied(false), 2500);
      } catch (err: any) {
        onToast("error", `تعذر النسخ إلى الحافظة: ${err?.message || "صلاحية الحافظة مرفوضة"}`);
      }
    },
    [onToast]
  );

  const handlePrintGuide = useCallback(() => {
    try {
      document.body.classList.add("printing-owner-guide");
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove("printing-owner-guide");
      }, 1500);
    } catch (err: any) {
      document.body.classList.remove("printing-owner-guide");
      onToast("error", `تعذر بدء الطباعة: ${err?.message || "خطأ في نافذة الطباعة"}`);
    }
  }, [onToast]);

  return (
    <div
      dir="rtl"
      className="space-y-6 font-['Cairo','Tajawal',sans-serif] text-slate-100"
    >
      <style>{`
        @media print {
          body.printing-owner-guide * {
            visibility: hidden !important;
          }
          body.printing-owner-guide #owner-guide-print-area,
          body.printing-owner-guide #owner-guide-print-area * {
            visibility: visible !important;
          }
          body.printing-owner-guide #owner-guide-print-area {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            background: #ffffff !important;
            color: #0f172a !important;
            padding: 24px !important;
            border: none !important;
          }
          body.printing-owner-guide #owner-guide-print-area h1,
          body.printing-owner-guide #owner-guide-print-area h2,
          body.printing-owner-guide #owner-guide-print-area h3,
          body.printing-owner-guide #owner-guide-print-area p,
          body.printing-owner-guide #owner-guide-print-area li,
          body.printing-owner-guide #owner-guide-print-area td,
          body.printing-owner-guide #owner-guide-print-area th,
          body.printing-owner-guide #owner-guide-print-area strong,
          body.printing-owner-guide #owner-guide-print-area pre,
          body.printing-owner-guide #owner-guide-print-area code {
            color: #0f172a !important;
            background: transparent !important;
            border-color: #cbd5e1 !important;
          }
        }
      `}</style>

      {/* Header & Top Actions */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              <span>مرجع الإدارة والتشغيل الرسمي</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              📘 دليل تشغيل واستخدام نظام الإنذار المدني
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
              المرجع التشغيلي الكامل لتطبيق الإنذار المدني (التسجيل من الموقع التسويقي، الاعتماد والتوزيع عبر بوابة المالك، إدارة البلاغات والمنشآت الحيوية، العمل دون إنترنت، توليد APK، وقائمة تحقق ما قبل الإنتاج).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 shrink-0">
            <span className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A5F] font-bold">
              {guideStats.sections} قسماً
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A5F] font-mono">
              {guideStats.lines} سطر
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#1E3A5F] font-mono">
              {guideStats.chars.toLocaleString("en-US")} حرف
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#1E3A5F]">
          <button
            type="button"
            onClick={() => setIsViewModalOpen(true)}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] font-black text-xs sm:text-sm transition cursor-pointer shadow-lg"
          >
            <BookOpen className="w-4 h-4" />
            <span>📖 فتح الدليل الكامل</span>
          </button>

          <button
            type="button"
            onClick={() => downloadFile(CIVIL_DEFENSE_GUIDE_MD, "md")}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm transition cursor-pointer shadow-md"
          >
            <Download className="w-4 h-4" />
            <span>📥 تنزيل كملف (.md)</span>
          </button>

          <button
            type="button"
            onClick={() => downloadFile(CIVIL_DEFENSE_GUIDE_MD, "txt")}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A5F] border border-[#1E3A5F] text-slate-100 font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#C9A227]" />
            <span>📥 تنزيل بصيغة .txt</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditableText(CIVIL_DEFENSE_GUIDE_MD);
              setIsEditModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm transition cursor-pointer shadow-md"
          >
            <Edit3 className="w-4 h-4" />
            <span>📝 تحرير قبل التنزيل</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyToClipboard(CIVIL_DEFENSE_GUIDE_MD)}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A5F] border border-[#C9A227]/40 text-[#C9A227] font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "تم النسخ" : "📋 نسخ إلى الحافظة"}</span>
          </button>
        </div>
      </div>

      {/* Quick Index of All Sections */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-6 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base sm:text-lg font-black text-white">
            فهرس أقسام الدليل ({sectionHeadings.length} محوراً)
          </h3>
          <button
            type="button"
            onClick={() => setIsViewModalOpen(true)}
            className="text-xs font-bold text-[#C9A227] hover:underline cursor-pointer"
          >
            استعراض النص الكامل الآن ←
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sectionHeadings.map((heading, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setIsViewModalOpen(true)}
              className="text-right p-3.5 rounded-xl bg-[#0A192F] hover:bg-[#0D213F] border border-[#1E3A5F] hover:border-[#C9A227]/50 transition flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="text-xs sm:text-sm font-bold text-slate-200 truncate">
                {heading}
              </span>
              <span className="text-[11px] font-mono text-[#C9A227] shrink-0">#{idx + 1}</span>
            </button>
          ))}
        </div>
      </div>

      {/* View Full Guide Modal */}
      {isViewModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setIsViewModalOpen(false)}
        >
          <div
            className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-[#0A192F] border-b border-[#1E3A5F] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#C9A227] shrink-0" />
                <h3 className="text-sm sm:text-lg font-black text-white">
                  📘 دليل تشغيل واستخدام نظام الإنذار المدني
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setViewMode((prev) => (prev === "formatted" ? "raw" : "formatted"))
                  }
                  className="px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A5F] text-xs font-bold text-slate-200 hover:border-[#C9A227] cursor-pointer"
                >
                  {viewMode === "formatted" ? "عرض نص خام (<pre>)" : "عرض منسق"}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyToClipboard(CIVIL_DEFENSE_GUIDE_MD)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#112240] border border-[#C9A227]/40 text-xs font-bold text-[#C9A227] hover:bg-[#1E3A5F] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "تم النسخ" : "📋 نسخ إلى الحافظة"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePrintGuide()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A5F] text-xs font-bold text-slate-100 hover:border-[#C9A227] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>🖨️ طباعة</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadFile(CIVIL_DEFENSE_GUIDE_MD, "md")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.md</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadFile(CIVIL_DEFENSE_GUIDE_MD, "txt")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A5F] text-xs font-bold text-slate-100 hover:border-[#C9A227] cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>.txt</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsViewModalOpen(false)}
                  aria-label="إغلاق النافذة"
                  className="p-2 rounded-lg bg-[#112240] border border-[#1E3A5F] text-slate-300 hover:text-white hover:border-rose-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Guide Content */}
            <div
              id="owner-guide-print-area"
              className="p-5 sm:p-8 overflow-y-auto overscroll-contain flex-1 bg-[#0D1E36]"
            >
              {viewMode === "formatted" ? (
                <GuideMarkdownRenderer content={CIVIL_DEFENSE_GUIDE_MD} />
              ) : (
                <pre className="whitespace-pre-wrap break-words font-mono text-xs sm:text-sm text-slate-100 bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-5 leading-relaxed">
                  {CIVIL_DEFENSE_GUIDE_MD}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Before Download Modal */}
      {isEditModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setIsEditModalOpen(false)}
        >
          <div
            className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Editor Header */}
            <div className="p-4 sm:p-5 bg-[#0A192F] border-b border-[#1E3A5F] flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <Edit3 className="w-5 h-5 text-[#C9A227] shrink-0" />
                <div>
                  <h3 className="text-sm sm:text-lg font-black text-white">
                    📝 تحرير الدليل قبل التنزيل
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    عدّل النص بحرية ثم نزّله بصيغة .md أو .txt دون المساس بالنسخة المرجعية
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditableText(CIVIL_DEFENSE_GUIDE_MD);
                    onToast("info", "تمت استعادة النص الأصلي للدليل");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#112240] border border-[#1E3A5F] text-xs font-bold text-slate-200 hover:border-[#C9A227] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>استعادة الأصل</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyToClipboard(editableText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#112240] border border-[#C9A227]/40 text-xs font-bold text-[#C9A227] hover:bg-[#1E3A5F] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ المعدّل</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadFile(editableText, "md")}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#d4b038] text-xs font-black text-[#0A192F] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل (.md)</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadFile(editableText, "txt")}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>تنزيل (.txt)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  aria-label="إغلاق المحرر"
                  className="p-2 rounded-lg bg-[#112240] border border-[#1E3A5F] text-slate-300 hover:text-white hover:border-rose-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Editor Body */}
            <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain flex-1 bg-[#0D1E36] flex flex-col">
              <textarea
                value={editableText}
                onChange={(e) => setEditableText(e.target.value)}
                dir="auto"
                spellCheck={false}
                className="w-full min-h-[60vh] flex-1 bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl p-4 font-mono text-xs sm:text-sm text-slate-100 leading-relaxed focus:outline-none resize-y"
              />
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                <span>UTF-8 Markdown / Plain Text</span>
                <span>{editableText.length.toLocaleString("en-US")} chars</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OwnerGuideTab;
