import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Download,
  FileText,
  FileCode2,
  Globe,
  Copy,
  Check,
  Printer,
  Pencil,
  RotateCcw,
  RefreshCw,
  Eye,
  X,
} from "lucide-react";
import {
  SESSION_SUMMARY_META,
  SESSION_SUMMARY_MD,
  SESSION_SUMMARY_SECTIONS,
  type SessionSummarySection,
} from "../data/sessionSummaryData";
import {
  exportMD,
  exportTXT,
  exportHTML,
  exportDOC,
  printSummary,
  copyToClipboard,
} from "../services/sessionSummaryExporter";
import { SafeMarkdownPreview } from "./partners/v2/LegalDocPrintView";

interface OwnerSessionSummaryViewProps {
  onToast: (type: "success" | "error", msg: string) => void;
}

export const OwnerSessionSummaryView: React.FC<OwnerSessionSummaryViewProps> = ({
  onToast,
}) => {
  const [contentMd, setContentMd] = useState<string>(SESSION_SUMMARY_MD);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isFullModalOpen, setIsFullModalOpen] = useState<boolean>(false);
  const [selectedSection, setSelectedSection] =
    useState<SessionSummarySection | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const isModalOpen = isFullModalOpen || selectedSection !== null;

  // Body scroll lock for modal (with guaranteed cleanup)
  useEffect(() => {
    if (!isModalOpen) return;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullModalOpen(false);
        setSelectedSection(null);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => {
      window.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      document.documentElement.style.overflow = "";
    };
  }, [isModalOpen]);

  const totalLines = useMemo(
    () => String(contentMd || "").split("\n").length,
    [contentMd]
  );

  const activeModalTitle = selectedSection
    ? `${selectedSection.icon} ${selectedSection.id}) ${selectedSection.title}`
    : `📋 ${SESSION_SUMMARY_META.title}`;

  const activeModalContent = selectedSection
    ? selectedSection.content
    : contentMd;

  const closeModal = () => {
    setIsFullModalOpen(false);
    setSelectedSection(null);
    if (typeof document !== "undefined") {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      document.documentElement.style.overflow = "";
    }
  };

  const handleOpenFullModal = () => {
    setSelectedSection(null);
    setIsFullModalOpen(true);
  };

  const handleOpenSectionModal = (section: SessionSummarySection) => {
    setIsFullModalOpen(false);
    setSelectedSection(section);
  };

  const handleReload = () => {
    setContentMd(SESSION_SUMMARY_MD);
    setIsEditing(false);
    setSelectedSection(null);
    onToast("success", "تمت إعادة تحميل النسخة الأصلية لملخص الجلسة.");
  };

  const handleDownloadMd = () => {
    try {
      exportMD(contentMd, "medo_session_summary");
      onToast("success", "تم تنزيل ملخص الجلسة بصيغة .md");
    } catch (err) {
      onToast(
        "error",
        `تعذر تنزيل ملف .md: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handleDownloadTxt = () => {
    try {
      exportTXT(contentMd, "medo_session_summary");
      onToast("success", "تم تنزيل ملخص الجلسة بصيغة .txt");
    } catch (err) {
      onToast(
        "error",
        `تعذر تنزيل ملف .txt: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handleDownloadHtml = () => {
    try {
      exportHTML(contentMd, SESSION_SUMMARY_META.title, "medo_session_summary");
      onToast("success", "تم تنزيل ملخص الجلسة بصيغة .html (جاهز للطباعة A4)");
    } catch (err) {
      onToast(
        "error",
        `تعذر تنزيل ملف .html: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handleDownloadDoc = () => {
    try {
      exportDOC(contentMd, SESSION_SUMMARY_META.title, "medo_session_summary");
      onToast("success", "تم تنزيل ملخص الجلسة بصيغة .doc (Word)");
    } catch (err) {
      onToast(
        "error",
        `تعذر تنزيل ملف .doc: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handleCopy = async (textToCopy?: string) => {
    try {
      const ok = await copyToClipboard(textToCopy ?? contentMd);
      if (!ok) {
        onToast("error", "تعذر نسخ النص إلى الحافظة في هذا المتصفح.");
        return;
      }
      setCopied(true);
      onToast("success", "تم نسخ ملخص الجلسة إلى الحافظة.");
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      onToast(
        "error",
        `تعذر نسخ النص: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handlePrint = () => {
    try {
      printSummary(contentMd, SESSION_SUMMARY_META.title);
    } catch (err) {
      onToast(
        "error",
        `تعذر بدء الطباعة: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  return (
    <div
      className="space-y-5 font-['Cairo','Tajawal',sans-serif] text-slate-100"
      dir="rtl"
    >
      {/* Header Card */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 md:p-6 space-y-4 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/45 flex items-center justify-center text-2xl shrink-0">
              📋
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg md:text-2xl font-black text-white">
                  ملخص جلسة العمل
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-[#C9A227]/20 border border-[#C9A227]/50 text-[#C9A227] text-xs font-black">
                  {SESSION_SUMMARY_SECTIONS.length} قسماً
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-[11px] font-mono font-bold">
                  v{SESSION_SUMMARY_META.version}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                التاريخ:{" "}
                <span className="font-mono text-[#C9A227]">
                  {SESSION_SUMMARY_META.date}
                </span>{" "}
                · إعداد:{" "}
                <span className="text-slate-200 font-bold">
                  {SESSION_SUMMARY_META.author}
                </span>{" "}
                · إجمالي الأسطر:{" "}
                <span className="font-mono text-slate-200">{totalLines}</span> سطر
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleReload()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer self-start md:self-auto"
          >
            <RefreshCw className="w-4 h-4 text-[#C9A227]" />
            <span>إعادة تحميل</span>
          </button>
        </div>

        {/* Action Buttons Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#1E3A8A]/45">
          <button
            type="button"
            onClick={() => handleOpenFullModal()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>عرض كامل</span>
          </button>

          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
              isEditing
                ? "bg-amber-500/20 border-[#C9A227] text-[#C9A227]"
                : "bg-[#0A192F] hover:bg-[#1E3A8A]/60 border-[#1E3A8A] text-slate-100"
            }`}
          >
            <Pencil className="w-4 h-4 text-[#C9A227]" />
            <span>{isEditing ? "إخفاء المحرر" : "تعديل"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadMd()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تنزيل .md</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadTxt()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-sky-400" />
            <span>تنزيل .txt</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadHtml()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Globe className="w-4 h-4 text-[#C9A227]" />
            <span>تنزيل .html</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadDoc()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileCode2 className="w-4 h-4 text-indigo-400" />
            <span>تنزيل .doc</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Copy className="w-4 h-4 text-[#C9A227]" />
            )}
            <span>{copied ? "تم النسخ" : "نسخ"}</span>
          </button>

          <button
            type="button"
            onClick={() => handlePrint()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#C9A227]" />
            <span>طباعة / PDF</span>
          </button>
        </div>
      </div>

      {/* Temporary Editor Panel (No DB write) */}
      {isEditing && (
        <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-4 md:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#C9A227]">
                محرر مؤقت قبل التنزيل أو النسخ أو الطباعة
              </h3>
              <p className="text-xs text-slate-400">
                التعديلات هنا مؤقتة في جلسة المتصفح فقط ولا تُكتب إلى قاعدة البيانات.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleReload()}
              className="min-h-[34px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#C9A227]" />
              <span>استعادة النص الأصلي</span>
            </button>
          </div>
          <textarea
            rows={18}
            value={contentMd}
            onChange={(e) => setContentMd(e.target.value)}
            aria-label="محرر ملخص جلسة العمل"
            className="w-full p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs md:text-sm text-slate-100 font-mono leading-7 resize-y"
          />
        </div>
      )}

      {/* 11 Summary Section Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {SESSION_SUMMARY_SECTIONS.map((section) => (
          <article
            key={section.id}
            className="bg-[#112240] border border-[#1E3A8A]/60 hover:border-[#C9A227]/50 rounded-2xl p-4 flex flex-col justify-between gap-3 transition-colors shadow-lg shadow-black/15"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl leading-none shrink-0" aria-hidden="true">
                    {section.icon}
                  </span>
                  <h3 className="text-sm font-black text-white leading-snug">
                    {section.id}) {section.title}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-[#0A192F] border border-[#C9A227]/40 text-[11px] font-mono font-black text-[#C9A227] shrink-0">
                  {section.id}
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                {section.preview}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#1E3A8A]/45">
              <span className="text-[11px] font-mono text-slate-400">
                {section.lineCount} سطر
              </span>
              <button
                type="button"
                onClick={() => handleOpenSectionModal(section)}
                className="min-h-[34px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#C9A227] hover:text-[#0A192F] border border-[#C9A227]/45 text-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>عرض</span>
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Full / Section View Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 flex items-center justify-center p-3 md:p-6 font-['Cairo','Tajawal',sans-serif] print:hidden overflow-y-auto overscroll-contain"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-summary-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 shrink-0">
              <div className="min-w-0">
                <h2
                  id="session-summary-modal-title"
                  className="text-base md:text-lg font-black text-white truncate"
                >
                  {activeModalTitle}
                </h2>
                <p className="text-xs text-slate-400">
                  التاريخ: {SESSION_SUMMARY_META.date} · {SESSION_SUMMARY_META.author} · v
                  {SESSION_SUMMARY_META.version}
                  {selectedSection ? ` · ${selectedSection.lineCount} سطر` : ` · ${totalLines} سطر`}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {selectedSection && (
                  <button
                    type="button"
                    onClick={() => handleOpenFullModal()}
                    className="min-h-[36px] px-3 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>عرض الملخص كاملاً</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handlePrint()}
                  className="min-h-[36px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة</span>
                </button>
                <button
                  type="button"
                  onClick={() => closeModal()}
                  aria-label="إغلاق النافذة"
                  className="min-w-[36px] min-h-[36px] rounded-lg bg-[#112240] hover:bg-rose-500/20 border border-[#1E3A8A] text-slate-200 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-5 md:p-6 bg-[#0A192F]/70">
              <SafeMarkdownPreview content={activeModalContent} theme="dark" />
            </div>

            <div className="px-5 py-3 bg-[#0A192F] border-t border-[#1E3A8A]/70 flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopy(activeModalContent)}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#112240] border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>نسخ</span>
              </button>
              <button
                type="button"
                onClick={() => closeModal()}
                className="min-h-[38px] px-4 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Isolated A4 Print Area */}
      <div
        id="owner-session-summary-print-area"
        className="hidden print:block bg-white text-slate-900 font-['Cairo','Tajawal',sans-serif]"
        dir="rtl"
      >
        <style>{`
          @media print {
            @page {
              size: A4;
              margin: 1.5cm;
            }
            #owner-session-summary-print-area {
              direction: rtl;
              text-align: right;
              font-family: 'Cairo', 'Tajawal', Arial, sans-serif;
              background: #ffffff !important;
              color: #0f172a !important;
            }
          }
        `}</style>
        <div className="border-b-2 border-[#0A192F] pb-3 mb-4">
          <h1 className="text-xl font-black text-[#0A192F]">
            {SESSION_SUMMARY_META.title}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            التاريخ: {SESSION_SUMMARY_META.date} · إعداد: {SESSION_SUMMARY_META.author} · v
            {SESSION_SUMMARY_META.version} · MeDo Cloud ERP
          </p>
        </div>
        <SafeMarkdownPreview content={contentMd} theme="print" />
      </div>
    </div>
  );
};
