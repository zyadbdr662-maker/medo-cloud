import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Search,
  Plus,
  BookOpen,
  Pencil,
  Download,
  Printer,
  Copy,
  Check,
  ChevronDown,
} from "lucide-react";
import {
  LEGAL_DOCUMENTS,
  LEGAL_DOC_CATEGORIES,
  LegalDocCategory,
  LegalDocDefinition,
  renderLegalDocTemplate,
} from "../../../data/partnershipLegalDocuments";
import {
  LegalDocStatus,
  SavedLegalDocument,
  listDocs,
} from "../../../services/partnershipLegalService";
import {
  exportDOCX,
  exportHTML,
  exportMD,
  exportTXT,
  printDoc,
} from "../../../services/legalDocExporter";
import { getActivePartnershipSlug } from "../../../services/partnershipV2Service";
import { LegalDocEditorModal } from "./LegalDocEditorModal";
import { LegalDocPrintView } from "./LegalDocPrintView";

interface PartnershipLegalDocumentsViewProps {
  activeSlug?: string;
  companyName?: string;
}

const STATUS_META: Record<
  LegalDocStatus | "template",
  { label: string; cls: string }
> = {
  template: {
    label: "قالب جاهز",
    cls: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  draft: {
    label: "مسودة",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  },
  approved: {
    label: "معتمدة",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  },
  archived: {
    label: "مؤرشفة",
    cls: "bg-slate-500/20 text-slate-300 border-slate-500/40",
  },
};

function createEmptyCustomDocDef(): LegalDocDefinition {
  return {
    key: `custom_${Date.now()}`,
    title: "وثيقة شراكة مخصصة",
    icon: "📄",
    category: "النماذج",
    description: "وثيقة مخصصة منشأة بواسطة المستخدم وقابلة للحفظ والتصدير والطباعة.",
    fields: [
      { key: "company_name", label: "اسم الشركة", type: "text", default: "مجموعة بن زياد التجارية" },
      { key: "doc_date", label: "تاريخ الوثيقة", type: "date" },
      { key: "partners", label: "الشركاء المعنيون", type: "textarea", placeholder: "يُعبّأ تلقائياً..." },
    ],
    template: `# عنوان الوثيقة
**اسم الشركة:** {{company_name}}
**التاريخ:** {{doc_date}}

---

اكتب نص الوثيقة أو الملحق أو القرار هنا...

## الأطراف / الشركاء
{{partners}}

---
**التوقيعات:** __________________`,
  };
}

export const PartnershipLegalDocumentsView: React.FC<
  PartnershipLegalDocumentsViewProps
> = ({ activeSlug: propSlug, companyName = "مجموعة بن زياد التجارية" }) => {
  const activeSlug = propSlug || getActivePartnershipSlug();

  const [savedDocs, setSavedDocs] = useState<SavedLegalDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<LegalDocCategory | "الكل">("الكل");
  const [openExportKey, setOpenExportKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Editor Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeDocDef, setActiveDocDef] = useState<LegalDocDefinition | null>(null);
  const [activeSavedDoc, setActiveSavedDoc] = useState<SavedLegalDocument | null>(null);
  const [modalMode, setModalMode] = useState<"view" | "edit">("edit");
  const [isCustomNew, setIsCustomNew] = useState(false);

  // Quick print payload when modal is closed
  const [quickPrintDoc, setQuickPrintDoc] = useState<{
    title: string;
    category: string;
    contentMd: string;
    version: number;
    statusLabel: string;
    legalRef?: string;
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const loadSavedDocs = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const rows = await listDocs(activeSlug);
      setSavedDocs(rows.filter((r) => r.doc_key !== "badr_shop_advances_memo"));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "تعذر جلب النسخ المحفوظة من جدول partnership_legal_documents."
      );
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadSavedDocs();
  }, [loadSavedDocs]);

  const savedByKey = useMemo(() => {
    const map = new Map<string, SavedLegalDocument>();
    for (const row of savedDocs) {
      map.set(row.doc_key, row);
    }
    return map;
  }, [savedDocs]);

  // Combine 19 built-in templates + any user-created custom docs stored in Supabase
  const combinedDocs = useMemo(() => {
    const builtInKeys = new Set(LEGAL_DOCUMENTS.map((d) => d.key));
    const customDefs: Array<{ def: LegalDocDefinition; saved: SavedLegalDocument }> = savedDocs
      .filter((s) => !builtInKeys.has(s.doc_key) && s.doc_key !== "badr_shop_advances_memo")
      .map((s) => ({
        def: {
          key: s.doc_key,
          title: s.title,
          icon: "📄",
          category: (s.category || "النماذج") as LegalDocCategory,
          description: s.notes || "وثيقة شراكة مخصصة محفوظة في قاعدة البيانات.",
          fields: Object.keys(s.fields_data || {}).map((k) => ({
            key: k,
            label: k,
            type: "text" as const,
            default: s.fields_data[k],
          })),
          template: s.content_md,
        },
        saved: s,
      }));

    return [
      ...LEGAL_DOCUMENTS.map((def) => ({
        def,
        saved: savedByKey.get(def.key) || null,
      })),
      ...customDefs,
    ];
  }, [savedDocs, savedByKey]);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedDocs.filter(({ def, saved }) => {
      const cat = saved?.category || def.category;
      if (selectedCategory !== "الكل" && cat !== selectedCategory) return false;
      if (!q) return true;
      const haystack = `${def.title} ${saved?.title || ""} ${def.description} ${cat} ${def.legalRef || ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [combinedDocs, searchQuery, selectedCategory]);

  const resolveDocContent = (def: LegalDocDefinition, saved: SavedLegalDocument | null): string => {
    if (saved?.content_md) return saved.content_md;
    const defaults: Record<string, string> = {};
    for (const f of def.fields) {
      defaults[f.key] = f.default ?? "";
    }
    return renderLegalDocTemplate(def.template, defaults, def.fields);
  };

  const handleOpenModal = (
    def: LegalDocDefinition,
    saved: SavedLegalDocument | null,
    mode: "view" | "edit",
    customNew = false
  ) => {
    setOpenExportKey(null);
    setActiveDocDef(def);
    setActiveSavedDoc(saved);
    setModalMode(mode);
    setIsCustomNew(customNew);
    setIsModalOpen(true);
  };

  const handleCopyCard = async (def: LegalDocDefinition, saved: SavedLegalDocument | null) => {
    const content = resolveDocContent(def, saved);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(content);
      } else {
        const ta = document.createElement("textarea");
        ta.value = content;
        ta.setAttribute("readonly", "true");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedKey(def.key);
      showToast(`تم نسخ «${saved?.title || def.title}» إلى الحافظة.`);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch (err) {
      setErrorMsg(
        `تعذر النسخ: ${err instanceof Error ? err.message : "خطأ غير معروف"}`
      );
    }
  };

  const handleExportCard = (
    format: "md" | "txt" | "html" | "doc",
    def: LegalDocDefinition,
    saved: SavedLegalDocument | null
  ) => {
    setOpenExportKey(null);
    const title = saved?.title || def.title;
    const content = resolveDocContent(def, saved);
    if (format === "md") exportMD(def.key, content);
    if (format === "txt") exportTXT(def.key, content);
    if (format === "html") exportHTML(def.key, content, title);
    if (format === "doc") exportDOCX(def.key, content, title);
    showToast(`تم تنزيل «${title}» بصيغة .${format}`);
  };

  const handleQuickPrint = (def: LegalDocDefinition, saved: SavedLegalDocument | null) => {
    const statusKey: LegalDocStatus | "template" = saved?.status || "template";
    setQuickPrintDoc({
      title: saved?.title || def.title,
      category: saved?.category || def.category,
      contentMd: resolveDocContent(def, saved),
      version: saved?.version || 1,
      statusLabel: STATUS_META[statusKey].label,
      legalRef: def.legalRef,
    });
    setTimeout(() => {
      printDoc();
    }, 80);
  };

  const handleSavedDoc = (saved: SavedLegalDocument) => {
    setSavedDocs((prev) => {
      const idx = prev.findIndex((r) => r.doc_key === saved.doc_key);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [saved, ...prev];
    });
    setActiveSavedDoc(saved);
    setIsCustomNew(false);
  };

  const handleDeletedDoc = (docKey: string) => {
    setSavedDocs((prev) => prev.filter((r) => r.doc_key !== docKey));
    showToast("تم حذف النسخة المحفوظة من قاعدة البيانات.");
  };

  return (
    <div className="space-y-5 font-['Cairo','Tajawal',sans-serif]" dir="rtl">
      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMsg(null)}
            className="text-emerald-300 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div>تنبيه قاعدة البيانات (Supabase) — تبقى القوالب الـ 19 متاحة للعرض والتنزيل والطباعة:</div>
              <div className="font-normal text-rose-100/90 leading-relaxed">{errorMsg}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadSavedDocs()}
            className="min-h-[34px] px-3 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-100 text-xs shrink-0 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/45 flex items-center justify-center text-xl shrink-0">
            📚
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base md:text-xl font-black text-white">
                وثائق الشراكة
              </h2>
              <span className="px-2.5 py-0.5 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/40 text-xs font-black font-mono tabular-nums text-[#C9A227]">
                {filteredDocs.length} / {combinedDocs.length}
              </span>
              {savedDocs.length > 0 && (
                <span className="text-xs text-emerald-300 font-bold">
                  · {savedDocs.length} محفوظة في DB
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              19 وثيقة قانونية ومالية جاهزة للتعبئة التلقائية والتعديل والتنزيل (.md / .txt / .html / .doc) والطباعة A4
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadSavedDocs()}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>إعادة تحميل</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenModal(createEmptyCustomDocDef(), null, "edit", true)}
            className="min-h-[40px] px-4 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء وثيقة مخصصة</span>
          </button>
        </div>
      </div>

      {/* Search + Category Filter Chips */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الوثيقة، التصنيف، أو المرجع القانوني..."
            className="w-full min-h-[42px] pr-10 pl-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] focus:outline-none text-xs md:text-sm text-white"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {LEGAL_DOC_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                  active
                    ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227] font-black"
                    : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/70 hover:border-[#C9A227]/60 hover:text-white"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredDocs.length === 0 ? (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl py-12 text-center text-sm text-slate-400">
          لا توجد وثائق مطابقة لنتائج البحث أو التصنيف المختار.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocs.map(({ def, saved }) => {
            const statusKey: LegalDocStatus | "template" = saved?.status || "template";
            const statusInfo = STATUS_META[statusKey];
            const displayTitle = saved?.title || def.title;
            const displayCategory = saved?.category || def.category;
            const updatedAt = saved?.updated_at
              ? saved.updated_at.slice(0, 10)
              : null;

            return (
              <article
                key={def.key}
                className="bg-[#112240] border border-[#1E3A8A]/60 hover:border-[#C9A227]/60 rounded-2xl p-4 flex flex-col justify-between gap-4 transition-colors shadow-lg shadow-black/15"
              >
                <div className="space-y-3">
                  {/* Card Top */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="text-2xl leading-none shrink-0 mt-0.5" aria-hidden="true">
                        {def.icon}
                      </span>
                      <h3 className="text-sm font-black text-white leading-snug">
                        {displayTitle}
                      </h3>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${statusInfo.cls}`}
                    >
                      {statusInfo.label}
                    </span>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                    {def.description}
                  </p>

                  {/* Meta */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-[#0A192F] border border-[#1E3A8A]/70 text-[#C9A227] font-bold">
                      {displayCategory}
                    </span>
                    <span className="text-slate-400 font-mono tabular-nums">
                      {def.fields.length} حقل
                    </span>
                    {saved && (
                      <span className="text-emerald-400 font-mono tabular-nums">
                        v{saved.version}
                      </span>
                    )}
                    {updatedAt && (
                      <span className="text-slate-400 font-mono tabular-nums">
                        · {updatedAt}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-[#1E3A8A]/45">
                  <button
                    type="button"
                    onClick={() => handleOpenModal(def, saved, "view")}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/70 border border-[#1E3A8A] text-slate-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>فتح</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenModal(def, saved, "edit")}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#C9A227]/15 hover:bg-[#C9A227]/30 border border-[#C9A227]/45 text-[#C9A227] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenExportKey(openExportKey === def.key ? null : def.key)
                      }
                      className="min-h-[34px] px-2.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/70 border border-[#1E3A8A] text-slate-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-sky-400" />
                      <span>تنزيل</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>
                    {openExportKey === def.key && (
                      <div className="absolute bottom-full left-0 mb-1.5 w-36 bg-[#0A192F] border border-[#C9A227]/50 rounded-xl shadow-2xl overflow-hidden z-20">
                        {(
                          [
                            { fmt: "md", label: ".md" },
                            { fmt: "txt", label: ".txt" },
                            { fmt: "html", label: ".html (A4)" },
                            { fmt: "doc", label: ".doc (Word)" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.fmt}
                            type="button"
                            onClick={() => handleExportCard(opt.fmt, def, saved)}
                            className="w-full text-right px-3 py-2 text-xs font-bold text-slate-100 hover:bg-[#1E3A8A]/60 hover:text-[#C9A227] cursor-pointer block border-b border-[#1E3A8A]/30 last:border-b-0"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleQuickPrint(def, saved)}
                    aria-label="طباعة الوثيقة"
                    title="طباعة / PDF"
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/70 border border-[#1E3A8A] text-slate-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#C9A227]" />
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyCard(def, saved)}
                    aria-label="نسخ النص"
                    title="نسخ إلى الحافظة"
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/70 border border-[#1E3A8A] text-slate-200 inline-flex items-center justify-center cursor-pointer"
                  >
                    {copiedKey === def.key ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-slate-300" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Editor Modal */}
      <LegalDocEditorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        docDef={activeDocDef}
        savedDoc={activeSavedDoc}
        activeSlug={activeSlug}
        companyName={companyName}
        initialMode={modalMode}
        isCustomNew={isCustomNew}
        onSaved={handleSavedDoc}
        onDeleted={handleDeletedDoc}
      />

      {/* Quick Print Area when modal is closed */}
      {!isModalOpen && quickPrintDoc && (
        <LegalDocPrintView
          title={quickPrintDoc.title}
          category={quickPrintDoc.category}
          contentMd={quickPrintDoc.contentMd}
          companyName={companyName}
          version={quickPrintDoc.version}
          statusLabel={quickPrintDoc.statusLabel}
          legalRef={quickPrintDoc.legalRef}
        />
      )}
    </div>
  );
};
