import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Save,
  Printer,
  Copy,
  Check,
  Download,
  Wand2,
  Eraser,
  RotateCcw,
  ChevronDown,
  AlertTriangle,
  Trash2,
} from "lucide-react";
import {
  LegalDocCategory,
  LegalDocDefinition,
  LegalDocField,
  renderLegalDocTemplate,
} from "../../../data/partnershipLegalDocuments";
import {
  LegalDocStatus,
  SavedLegalDocument,
  autoFillFromPartnership,
  deleteDoc,
  saveDoc,
} from "../../../services/partnershipLegalService";
import {
  exportDOCX,
  exportHTML,
  exportMD,
  exportTXT,
  printDoc,
} from "../../../services/legalDocExporter";
import { LegalDocPrintView, SafeMarkdownPreview } from "./LegalDocPrintView";

interface LegalDocEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  docDef: LegalDocDefinition | null;
  savedDoc: SavedLegalDocument | null;
  activeSlug: string;
  companyName: string;
  initialMode?: "view" | "edit";
  isCustomNew?: boolean;
  onSaved: (saved: SavedLegalDocument) => void;
  onDeleted?: (docKey: string) => void;
}

const STATUS_LABELS: Record<LegalDocStatus, string> = {
  draft: "مسودة",
  approved: "معتمدة",
  archived: "مؤرشفة",
};

export const LegalDocEditorModal: React.FC<LegalDocEditorModalProps> = ({
  isOpen,
  onClose,
  docDef,
  savedDoc,
  activeSlug,
  companyName,
  initialMode = "edit",
  isCustomNew = false,
  onSaved,
  onDeleted,
}) => {
  const [customTitle, setCustomTitle] = useState<string>("");
  const [customCategory, setCustomCategory] = useState<LegalDocCategory>("النماذج");
  const [fieldsData, setFieldsData] = useState<Record<string, string>>({});
  const [contentMd, setContentMd] = useState<string>("");
  const [status, setStatus] = useState<LegalDocStatus>("draft");
  const [notes, setNotes] = useState<string>("");
  const [version, setVersion] = useState<number>(1);

  const [activeSection, setActiveSection] = useState<"edit" | "preview">(
    initialMode === "view" ? "preview" : "edit"
  );
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [autoFilling, setAutoFilling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Initialize state when modal opens or doc changes
  useEffect(() => {
    if (!isOpen || !docDef) return;

    const defaults: Record<string, string> = {};
    for (const f of docDef.fields) {
      defaults[f.key] = f.default ?? "";
    }

    const mergedFields = savedDoc?.fields_data
      ? { ...defaults, ...savedDoc.fields_data }
      : defaults;

    setCustomTitle(savedDoc?.title || docDef.title);
    setCustomCategory(savedDoc?.category || docDef.category);
    setFieldsData(mergedFields);
    setContentMd(
      savedDoc?.content_md
        ? savedDoc.content_md
        : renderLegalDocTemplate(docDef.template, mergedFields, docDef.fields)
    );
    setStatus(savedDoc?.status || "draft");
    setNotes(savedDoc?.notes || "");
    setVersion(savedDoc?.version || 1);
    setActiveSection(initialMode === "view" ? "preview" : "edit");
    setIsExportOpen(false);
    setConfirmRegen(false);
    setConfirmDelete(false);
    setErrorMsg(null);
    setToastMsg(null);
    setCopied(false);
  }, [isOpen, docDef, savedDoc, initialMode]);

  // Body scroll lock with guaranteed cleanup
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
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
      window.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose]);

  const effectiveDocKey = useMemo(() => {
    if (!docDef) return "custom_doc";
    if (isCustomNew && !savedDoc) {
      const clean = customTitle
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06FF]+/g, "_")
        .replace(/^_+|_+$/g, "");
      return clean ? `custom_${clean}` : `custom_${Date.now()}`;
    }
    return docDef.key;
  }, [docDef, isCustomNew, savedDoc, customTitle]);

  const renderedPreview = useMemo(() => {
    if (!docDef) return contentMd;
    // Preview uses live editor content if placeholders exist, substituting current fields
    return renderLegalDocTemplate(contentMd, fieldsData, docDef.fields);
  }, [contentMd, fieldsData, docDef]);

  const handleFieldChange = (fieldKey: string, value: string) => {
    setFieldsData((prev) => ({ ...prev, [fieldKey]: value }));
  };

  const handleAutoFill = async () => {
    if (!docDef) return;
    setAutoFilling(true);
    setErrorMsg(null);
    try {
      const filled = await autoFillFromPartnership(docDef, activeSlug);
      setFieldsData((prev) => ({ ...prev, ...filled }));
      setContentMd(renderLegalDocTemplate(docDef.template, { ...fieldsData, ...filled }, docDef.fields));
      showToast("تمت التعبئة التلقائية من بيانات الشراكة في Supabase بنجاح.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "تعذرت التعبئة التلقائية من Supabase."
      );
    } finally {
      setAutoFilling(false);
    }
  };

  const handleClearFields = () => {
    if (!docDef) return;
    const cleared: Record<string, string> = {};
    for (const f of docDef.fields) {
      cleared[f.key] = "";
    }
    setFieldsData(cleared);
    showToast("تم مسح قيم الحقول.");
  };

  const handleRegenerateFromTemplate = () => {
    if (!docDef) return;
    setContentMd(renderLegalDocTemplate(docDef.template, fieldsData, docDef.fields));
    setConfirmRegen(false);
    showToast("تمت إعادة توليد النص من القالب باستخدام قيم الحقول الحالية.");
  };

  const handleSave = async () => {
    if (!docDef) return;
    if (!customTitle.trim()) {
      setErrorMsg("يرجى إدخال عنوان الوثيقة قبل الحفظ.");
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const saved = await saveDoc(
        {
          docKey: effectiveDocKey,
          title: customTitle.trim(),
          category: customCategory,
          content_md: renderedPreview,
          fields_data: fieldsData,
          status,
          notes: notes.trim() || undefined,
        },
        activeSlug
      );
      setVersion(saved.version);
      onSaved(saved);
      showToast(`تم حفظ الوثيقة بنجاح (الإصدار v${saved.version}).`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "فشل حفظ الوثيقة في قاعدة البيانات."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!savedDoc) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await deleteDoc(savedDoc.doc_key, activeSlug);
      setConfirmDelete(false);
      onDeleted?.(savedDoc.doc_key);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "فشل حذف النسخة المحفوظة."
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(renderedPreview);
      } else {
        const ta = document.createElement("textarea");
        ta.value = renderedPreview;
        ta.setAttribute("readonly", "true");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopied(true);
      showToast("تم نسخ نص الوثيقة إلى الحافظة.");
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      setErrorMsg(
        `تعذر النسخ إلى الحافظة: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handleExport = (format: "md" | "txt" | "html" | "doc") => {
    setIsExportOpen(false);
    const title = customTitle.trim() || docDef?.title || effectiveDocKey;
    if (format === "md") exportMD(effectiveDocKey, renderedPreview);
    if (format === "txt") exportTXT(effectiveDocKey, renderedPreview);
    if (format === "html") exportHTML(effectiveDocKey, renderedPreview, title);
    if (format === "doc") exportDOCX(effectiveDocKey, renderedPreview, title);
    showToast(`تم تنزيل الوثيقة بصيغة .${format}`);
  };

  const handlePrint = () => {
    printDoc(renderedPreview, customTitle.trim() || docDef?.title);
  };

  const renderFieldInput = (field: LegalDocField) => {
    const val = fieldsData[field.key] ?? "";
    const baseCls =
      "w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white";

    if (field.type === "textarea") {
      return (
        <textarea
          rows={3}
          value={val}
          placeholder={field.placeholder}
          onChange={(e) => handleFieldChange(field.key, e.target.value)}
          className={`${baseCls} py-2 leading-relaxed resize-y`}
        />
      );
    }
    if (field.type === "select") {
      return (
        <select
          value={val}
          onChange={(e) => handleFieldChange(field.key, e.target.value)}
          className={baseCls}
        >
          {(field.options || []).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );
    }
    return (
      <input
        type={field.type}
        value={val}
        placeholder={field.placeholder}
        onChange={(e) => handleFieldChange(field.key, e.target.value)}
        className={`${baseCls} ${field.type === "number" || field.type === "date" ? "font-mono tabular-nums" : ""}`}
      />
    );
  };

  if (!isOpen || !docDef) return null;

  const statusBadgeCls =
    status === "approved"
      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
      : status === "archived"
      ? "bg-slate-500/20 text-slate-300 border-slate-500/40"
      : "bg-amber-500/15 text-amber-300 border-amber-500/40";

  return (
    <>
      <div
        className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6 font-['Cairo','Tajawal',sans-serif] print:hidden"
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-doc-editor-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                {docDef.icon}
              </span>
              <div className="min-w-0">
                <h2
                  id="legal-doc-editor-title"
                  className="text-base md:text-lg font-black text-white truncate"
                >
                  {customTitle || docDef.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="px-2 py-0.5 rounded-md bg-[#1E3A8A]/40 border border-[#1E3A8A] text-[11px] font-bold text-[#C9A227]">
                    {customCategory}
                  </span>
                  <span className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${statusBadgeCls}`}>
                    {STATUS_LABELS[status]}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    v{version}
                  </span>
                  {docDef.legalRef && (
                    <span className="text-[11px] text-slate-400 truncate max-w-xs">
                      · {docDef.legalRef}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onClose()}
              aria-label="إغلاق المحرر"
              className="min-w-[38px] min-h-[38px] rounded-lg bg-[#112240] hover:bg-rose-500/20 border border-[#1E3A8A] text-slate-200 hover:text-rose-300 inline-flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-6 space-y-5">
            {toastMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold">
                {toastMsg}
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Custom New Doc Meta */}
            {isCustomNew && (
              <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#C9A227]">عنوان الوثيقة المخصصة</label>
                  <input
                    type="text"
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="مثال: ملحق اتفاقية إيجار..."
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#C9A227]">التصنيف</label>
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as LegalDocCategory)}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-xs text-white"
                  >
                    {(["التأسيس", "القرارات", "اللائحة", "المحاضر", "القوائم", "النماذج", "الإطار القانوني"] as LegalDocCategory[]).map(
                      (cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
            )}

            {/* Section (أ): Fields Form */}
            {docDef.fields.length > 0 && (
              <section className="bg-[#0A192F]/70 border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-[#C9A227]">
                    أ) حقول إدخال الوثيقة ({docDef.fields.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={autoFilling}
                      onClick={() => void handleAutoFill()}
                      className="min-h-[36px] px-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>{autoFilling ? "جاري الجلب..." : "🪄 تعبئة تلقائية من بيانات الشراكة"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleClearFields()}
                      className="min-h-[36px] px-3 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eraser className="w-3.5 h-3.5 text-slate-400" />
                      <span>مسح الحقول</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {docDef.fields.map((field) => (
                    <div
                      key={field.key}
                      className={field.type === "textarea" ? "md:col-span-2 space-y-1" : "space-y-1"}
                    >
                      <label className="block text-xs font-bold text-slate-300">
                        {field.label}
                        <span className="text-[10px] font-mono text-slate-500 mr-1.5">
                          {`{{${field.key}}}`}
                        </span>
                      </label>
                      {renderFieldInput(field)}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Quick Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setActiveSection("preview")}
                  className={`min-h-[36px] px-4 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    activeSection === "preview"
                      ? "bg-[#C9A227] text-[#0A192F] font-black"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  ب) المعاينة الجاهزة
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection("edit")}
                  className={`min-h-[36px] px-4 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    activeSection === "edit"
                      ? "bg-[#C9A227] text-[#0A192F] font-black"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  ج) تحرير النص الحر (Markdown)
                </button>
              </div>

              <button
                type="button"
                onClick={() => setConfirmRegen(true)}
                className="min-h-[36px] px-3 rounded-lg bg-[#0A192F] hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>↺ إعادة توليد من القالب</span>
              </button>
            </div>

            {confirmRegen && (
              <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/45 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-200">
                <span>
                  تحذير: ستُستبدل أي تعديلات حرة في المحرر بالنص المولّد من القالب والحقول الحالية.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmRegen(false)}
                    className="min-h-[32px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold cursor-pointer"
                  >
                    تراجع
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRegenerateFromTemplate()}
                    className="min-h-[32px] px-3 rounded-lg bg-[#C9A227] text-[#0A192F] font-black cursor-pointer"
                  >
                    نعم، أعد التوليد
                  </button>
                </div>
              </div>
            )}

            {/* Section (ب): Preview */}
            {activeSection === "preview" && (
              <section className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-2xl p-5 md:p-6">
                <SafeMarkdownPreview content={renderedPreview} theme="dark" />
              </section>
            )}

            {/* Section (ج): Free Text Editor */}
            {activeSection === "edit" && (
              <section className="space-y-1.5">
                <label
                  htmlFor="legal-doc-md-editor"
                  className="block text-xs font-bold text-slate-300"
                >
                  تحرير النص الحر (Markdown — تُستبدل {`{{المتغيرات}}`} تلقائياً في المعاينة والطباعة والحفظ)
                </label>
                <textarea
                  id="legal-doc-md-editor"
                  rows={14}
                  value={contentMd}
                  onChange={(e) => setContentMd(e.target.value)}
                  className="w-full p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs md:text-sm text-slate-100 font-mono leading-7 resize-y"
                />
              </section>
            )}

            {/* Section (د): Status & Notes */}
            <section className="bg-[#0A192F]/70 border border-[#1E3A8A]/60 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-300">د) حالة الوثيقة</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LegalDocStatus)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-xs font-bold text-white"
                >
                  <option value="draft">مسودة (draft)</option>
                  <option value="approved">معتمدة (approved)</option>
                  <option value="archived">مؤرشفة (archived)</option>
                </select>
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-slate-300">ملاحظات المراجعة والتوقيع</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: روجعت من المستشار القانوني وبانتظار توقيع الشركاء..."
                  className="w-full p-2.5 rounded-lg bg-[#112240] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs text-white"
                />
              </div>
            </section>

            {/* Inline Delete Confirmation */}
            {confirmDelete && savedDoc && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/50 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-200">
                <span>
                  هل أنت متأكد من حذف النسخة المحفوظة في Supabase؟ (سيعود القالب الأصلي متاحاً).
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[32px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleDelete()}
                    className="min-h-[32px] px-3 rounded-lg bg-rose-600 text-white font-black cursor-pointer disabled:opacity-60"
                  >
                    {deleting ? "جاري الحذف..." : "تأكيد الحذف"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="px-4 md:px-6 py-3.5 bg-[#0A192F] border-t border-[#1E3A8A]/70 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2">
              {savedDoc && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="min-h-[40px] px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف النسخة</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-[#C9A227]" />}
                <span>{copied ? "تم النسخ" : "نسخ"}</span>
              </button>

              <button
                type="button"
                onClick={() => handlePrint()}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#C9A227]" />
                <span>طباعة / PDF</span>
              </button>

              {/* Export Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsExportOpen((p) => !p)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A] text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#C9A227]" />
                  <span>تنزيل</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {isExportOpen && (
                  <div className="absolute bottom-full left-0 mb-2 w-44 bg-[#0A192F] border border-[#C9A227]/50 rounded-xl shadow-2xl overflow-hidden z-20">
                    {(
                      [
                        { fmt: "md", label: "Markdown (.md)" },
                        { fmt: "txt", label: "نص عادي (.txt)" },
                        { fmt: "html", label: "صفحة ويب A4 (.html)" },
                        { fmt: "doc", label: "مستند Word (.doc)" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.fmt}
                        type="button"
                        onClick={() => handleExport(item.fmt)}
                        className="w-full text-right px-3.5 py-2.5 text-xs font-bold text-slate-100 hover:bg-[#1E3A8A]/60 hover:text-[#C9A227] cursor-pointer block border-b border-[#1E3A8A]/30 last:border-b-0"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="min-h-[40px] px-5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? "جاري الحفظ..." : "حفظ الوثيقة"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Isolated A4 Print Area */}
      <LegalDocPrintView
        title={customTitle || docDef.title}
        category={customCategory}
        contentMd={renderedPreview}
        companyName={companyName}
        version={version}
        statusLabel={STATUS_LABELS[status]}
        legalRef={docDef.legalRef}
      />
    </>
  );
};
