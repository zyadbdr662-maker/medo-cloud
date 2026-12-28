import React, { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from "lucide-react";
import {
  downloadImportTemplateExcel,
  parseSpreadsheetImportFile,
  validateSpreadsheetImportRows,
  type ImportValidationResult,
} from "./pharmacyUtils";

export type ImportEntityTarget = "MEDICINES" | "CUSTOMERS" | "SUPPLIERS";

interface PharmacyImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTarget: ImportEntityTarget;
  activeSlug: string;
  onConfirmImport: (target: ImportEntityTarget, validRows: any[], fileName: string) => Promise<void>;
}

const TARGET_LABELS: Record<ImportEntityTarget, string> = {
  MEDICINES: "الأصناف والمنتجات (المخزون)",
  CUSTOMERS: "العملاء",
  SUPPLIERS: "الموردين وشركات التوريد",
};

export const PharmacyImportModal: React.FC<PharmacyImportModalProps> = ({
  isOpen,
  onClose,
  defaultTarget,
  activeSlug,
  onConfirmImport,
}) => {
  const [target, setTarget] = useState<ImportEntityTarget>(defaultTarget);
  const [fileName, setFileName] = useState<string>("");
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  React.useEffect(() => {
    if (isOpen) {
      setTarget(defaultTarget);
      setFileName("");
      setValidation(null);
      setParseError(null);
    }
  }, [isOpen, defaultTarget]);

  React.useEffect(() => {
    if (!isOpen || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
      document.documentElement.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDownloadCsvTemplate = () => {
    let csvContent = "";
    let fname = "";
    if (target === "MEDICINES") {
      csvContent =
        "\uFEFFاسم الصنف,الباركود,التصنيف,سعر الشراء,سعر البيع,الكمية,حد التنبيه,تاريخ الانتهاء\n" +
        "منتج قياسي مثال,6281001234567,تصنيف عام,800,1200,50,10,2027-12-31\n";
      fname = `template_facility_items_${activeSlug}.csv`;
    } else if (target === "CUSTOMERS") {
      csvContent =
        "\uFEFFاسم العميل,رقم الهاتف,العنوان,الرصيد\nأحمد محمد علي,777123456,صنعاء - شارع الستين,0\n";
      fname = `template_facility_customers_${activeSlug}.csv`;
    } else {
      csvContent =
        "\uFEFFاسم المورد,رقم الهاتف,العنوان,الرصيد\nشركة التوريد الحديثة,770998877,صنعاء - التحرير,0\n";
      fname = `template_facility_suppliers_${activeSlug}.csv`;
    }
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fname;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setParseError(null);
    setValidation(null);
    setFileName(file.name);

    const parsed = await parseSpreadsheetImportFile(file, target);
    if (parsed.error) {
      setParseError(parsed.error);
      return;
    }
    const result = validateSpreadsheetImportRows(parsed.rows, target);
    setValidation(result);
  };

  const handleSaveValidated = async () => {
    if (!validation || validation.validRows.length === 0) return;
    setIsProcessing(true);
    try {
      await onConfirmImport(target, validation.validRows, fileName || "import.xlsx");
      onClose();
    } catch (err: any) {
      setParseError(err?.message || "تعذر حفظ البيانات المستوردة.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
      dir="rtl"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl w-full max-w-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto overscroll-contain my-auto">
        <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#C9A227]" />
            <div>
              <h3 className="text-base font-bold text-white">قالب الاستيراد وفحص البيانات (Excel / CSV)</h3>
              <p className="text-xs text-slate-400">
                تحميل القالب المعتمد والتحقق من صحة الصفوف قبل الحفظ في المنشأة ({activeSlug})
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(["MEDICINES", "CUSTOMERS", "SUPPLIERS"] as ImportEntityTarget[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTarget(t);
                setValidation(null);
                setParseError(null);
              }}
              className={`py-2 px-3 rounded-lg border text-xs font-bold transition-colors ${
                target === t
                  ? "bg-[#1E3A8A] border-[#C9A227] text-white"
                  : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-300"
              }`}
            >
              {TARGET_LABELS[t]}
            </button>
          ))}
        </div>

        <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadImportTemplateExcel(target)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#112240] border border-[#C9A227]/60 text-[#C9A227] hover:bg-[#1E3A8A]/30 text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل قالب Excel</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#112240] border border-[#1E3A8A] text-slate-200 hover:border-[#C9A227] text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل قالب CSV</span>
            </button>
          </div>

          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>اختيار ملف للرفع والفحص</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} className="hidden" />
          </label>
        </div>

        {parseError && (
          <div className="bg-red-500/15 border border-red-500/50 rounded-lg p-3 flex items-start gap-2 text-xs text-red-200">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{parseError}</span>
          </div>
        )}

        {validation && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="bg-[#0A192F] border border-emerald-500/40 rounded-lg p-3">
                <span className="text-slate-400">صفوف صالحة للحفظ</span>
                <p className="text-lg font-mono font-bold text-emerald-300 mt-0.5">{validation.validRows.length}</p>
              </div>
              <div className="bg-[#0A192F] border border-amber-500/40 rounded-lg p-3">
                <span className="text-slate-400">تحذيرات</span>
                <p className="text-lg font-mono font-bold text-amber-300 mt-0.5">{validation.warnings.length}</p>
              </div>
              <div className="bg-[#0A192F] border border-red-500/40 rounded-lg p-3">
                <span className="text-slate-400">أخطاء مرفوضة</span>
                <p className="text-lg font-mono font-bold text-red-300 mt-0.5">{validation.errors.length}</p>
              </div>
            </div>

            {validation.errors.length > 0 && (
              <div className="bg-red-500/10 border border-red-500/40 rounded-lg p-3 max-h-28 overflow-y-auto text-[11px] text-red-200 space-y-1">
                {validation.errors.map((err, i) => (
                  <div key={i}>• {err}</div>
                ))}
              </div>
            )}

            {validation.warnings.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-lg p-3 max-h-24 overflow-y-auto text-[11px] text-amber-200 space-y-1">
                {validation.warnings.map((w, i) => (
                  <div key={i}>• {w}</div>
                ))}
              </div>
            )}

            {validation.validRows.length > 0 && (
              <div className="overflow-x-auto border border-[#1E3A8A]/50 rounded-lg max-h-48 overflow-y-auto">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#0A192F] text-slate-300">
                    <tr>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">الاسم</th>
                      <th className="py-2 px-3">{target === "MEDICINES" ? "الكمية" : "الهاتف"}</th>
                      <th className="py-2 px-3">{target === "MEDICINES" ? "سعر البيع" : "الرصيد"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30">
                    {validation.validRows.slice(0, 15).map((r, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-1.5 px-3 font-semibold text-white">{r.name}</td>
                        <td className="py-1.5 px-3 font-mono text-slate-300">
                          {target === "MEDICINES" ? r.quantity : r.phone || "—"}
                        </td>
                        <td className="py-1.5 px-3 font-mono text-[#C9A227]">
                          {target === "MEDICINES" ? r.selling_price : r.balance}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1E3A8A]/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={!validation || validation.validRows.length === 0 || isProcessing}
            onClick={handleSaveValidated}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold disabled:opacity-40"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isProcessing
                ? "جاري الحفظ..."
                : `اعتماد وحفظ (${validation?.validRows.length || 0} سجل)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default PharmacyImportModal;
