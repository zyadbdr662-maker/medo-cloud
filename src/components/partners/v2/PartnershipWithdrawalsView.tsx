import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Download,
  Printer,
  RefreshCw,
  Banknote,
  Package,
  X,
} from "lucide-react";
import {
  PARTNERSHIP_YEARS,
  PartnershipPartner,
  PartnershipWithdrawal,
  getActivePartnershipSlug,
  fetchPartnershipPartners,
  fetchPartnershipWithdrawals,
  insertPartnershipWithdrawal,
  deletePartnershipWithdrawal,
  formatYER,
  downloadPartnershipCsv,
} from "../../../services/partnershipV2Service";
import { universalPrint } from "../../../utils/printHelper";

interface PartnershipWithdrawalsViewProps {
  activeSlug?: string;
  companyName?: string;
  currentUser?: { name?: string; role?: string } | null;
}

export const PartnershipWithdrawalsView: React.FC<PartnershipWithdrawalsViewProps> = ({
  activeSlug: propSlug,
  companyName = "مجموعة بن زياد",
  currentUser,
}) => {
  const activeSlug = propSlug || getActivePartnershipSlug();
  const actorName = currentUser?.name || "إدارة الشراكة";

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [partners, setPartners] = useState<PartnershipPartner[]>([]);
  const [withdrawals, setWithdrawals] = useState<PartnershipWithdrawal[]>([]);

  const [yearFilter, setYearFilter] = useState<number | "ALL">("ALL");
  const [partnerFilter, setPartnerFilter] = useState<string>("ALL");

  // Add Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formYear, setFormYear] = useState<number>(2026);
  const [formPartner, setFormPartner] = useState<string>("");
  const [formType, setFormType] = useState<"cash" | "goods">("cash");
  const [formDate, setFormDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [formAmount, setFormAmount] = useState<number>(0);
  const [formPaymentMethod, setFormPaymentMethod] = useState<string>("نقداً");
  const [formItemName, setFormItemName] = useState<string>("");
  const [formQty, setFormQty] = useState<number>(1);
  const [formUnit, setFormUnit] = useState<string>("قطعة");
  const [formUnitPrice, setFormUnitPrice] = useState<number>(0);
  const [formNotes, setFormNotes] = useState<string>("");

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<PartnershipWithdrawal | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  };

  useEffect(() => {
    if (!isAddOpen && !deleteTarget) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsAddOpen(false);
        setDeleteTarget(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow || "";
      document.body.style.touchAction = prevTouchAction || "";
      window.removeEventListener("keydown", onKey);
    };
  }, [isAddOpen, deleteTarget]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [pRows, wRows] = await Promise.all([
        fetchPartnershipPartners(activeSlug),
        fetchPartnershipWithdrawals(
          activeSlug,
          yearFilter === "ALL" ? undefined : yearFilter,
          partnerFilter
        ),
      ]);
      setPartners(pRows);
      setWithdrawals(wRows);
      if (pRows.length > 0 && !formPartner) {
        setFormPartner(pRows[0].name);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "تعذر جلب سجل المسحوبات.");
    } finally {
      setLoading(false);
    }
  }, [activeSlug, yearFilter, partnerFilter, formPartner]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const effectiveAmount = useMemo(() => {
    if (formType === "goods") {
      return Math.round(Number(formQty || 0) * Number(formUnitPrice || 0));
    }
    return Number(formAmount || 0);
  }, [formType, formQty, formUnitPrice, formAmount]);

  const totals = useMemo(() => {
    const cash = withdrawals
      .filter((w) => w.withdrawal_type === "cash")
      .reduce((s, w) => s + Number(w.amount || 0), 0);
    const goods = withdrawals
      .filter((w) => w.withdrawal_type === "goods")
      .reduce((s, w) => s + Number(w.amount || 0), 0);
    return { cash, goods, grand: cash + goods };
  }, [withdrawals]);

  const perPartnerSummary = useMemo(() => {
    const map = new Map<string, { name: string; cash: number; goods: number; count: number }>();
    for (const w of withdrawals) {
      const entry = map.get(w.partner_name) || {
        name: w.partner_name,
        cash: 0,
        goods: 0,
        count: 0,
      };
      if (w.withdrawal_type === "goods") {
        entry.goods += Number(w.amount || 0);
      } else {
        entry.cash += Number(w.amount || 0);
      }
      entry.count += 1;
      map.set(w.partner_name, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.cash + b.goods - (a.cash + a.goods));
  }, [withdrawals]);

  const resetForm = () => {
    setFormYear(yearFilter === "ALL" ? 2026 : yearFilter);
    setFormType("cash");
    setFormDate(new Date().toISOString().slice(0, 10));
    setFormAmount(0);
    setFormPaymentMethod("نقداً");
    setFormItemName("");
    setFormQty(1);
    setFormUnit("قطعة");
    setFormUnitPrice(0);
    setFormNotes("");
    if (partners.length > 0 && !formPartner) setFormPartner(partners[0].name);
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsAddOpen(true);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formPartner.trim()) {
      setErrorMsg("يرجى اختيار اسم الشريك.");
      return;
    }
    if (effectiveAmount <= 0) {
      setErrorMsg("يجب أن يكون مبلغ المسحوبات أكبر من صفر.");
      return;
    }
    if (formType === "goods" && !formItemName.trim()) {
      setErrorMsg("يرجى إدخال اسم الصنف للمسحوبات العينية.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await insertPartnershipWithdrawal(
        activeSlug,
        {
          fiscal_year: formYear,
          partner_name: formPartner,
          withdrawal_type: formType,
          amount: effectiveAmount,
          item_name: formType === "goods" ? formItemName.trim() : null,
          qty: formType === "goods" ? Number(formQty || 0) : null,
          unit: formType === "goods" ? formUnit.trim() : null,
          unit_price: formType === "goods" ? Number(formUnitPrice || 0) : null,
          withdrawal_date: formDate,
          payment_method: formType === "cash" ? formPaymentMethod : "عيني (بضاعة)",
          notes: formNotes.trim() || null,
        },
        actorName
      );
      setIsAddOpen(false);
      await loadData();
      showToast(
        `تم تسجيل مسحوبات ${formType === "goods" ? "عينية" : "نقدية"} بمبلغ ${formatYER(
          effectiveAmount
        )} ر.ي للشريك ${formPartner}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "فشل حفظ حركة المسحوبات.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await deletePartnershipWithdrawal(
        activeSlug,
        deleteTarget.id,
        {
          fiscal_year: deleteTarget.fiscal_year,
          partner_name: deleteTarget.partner_name,
          amount: deleteTarget.amount,
        },
        actorName
      );
      setDeleteTarget(null);
      await loadData();
      showToast("تم حذف حركة المسحوبات بنجاح.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "فشل حذف حركة المسحوبات.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    downloadPartnershipCsv(
      `مسحوبات_الشركاء_${yearFilter}_${partnerFilter}.csv`,
      [
        "التاريخ",
        "السنة",
        "الشريك",
        "النوع",
        "الصنف",
        "الكمية",
        "الوحدة",
        "سعر الوحدة",
        "المبلغ",
        "طريقة الدفع",
        "ملاحظات",
      ],
      withdrawals.map((w) => [
        w.withdrawal_date,
        w.fiscal_year,
        w.partner_name,
        w.withdrawal_type === "goods" ? "عيني (بضاعة)" : "نقدي",
        w.item_name || "",
        w.qty ?? "",
        w.unit || "",
        w.unit_price ?? "",
        w.amount,
        w.payment_method || "",
        w.notes || "",
      ])
    );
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
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-rose-200 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filters & Action Bar */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full lg:w-auto">
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">تصفية بالسنة</label>
            <select
              value={yearFilter}
              onChange={(e) =>
                setYearFilter(e.target.value === "ALL" ? "ALL" : Number(e.target.value))
              }
              className="w-full min-w-[160px] min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] text-xs font-bold text-white"
            >
              <option value="ALL">جميع السنوات (2022–2026)</option>
              {PARTNERSHIP_YEARS.map((y) => (
                <option key={y} value={y}>
                  سنة {y}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-bold text-slate-400">تصفية بالشريك</label>
            <select
              value={partnerFilter}
              onChange={(e) => setPartnerFilter(e.target.value)}
              className="w-full min-w-[200px] min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] text-xs font-bold text-white"
            >
              <option value="ALL">جميع الشركاء</option>
              {partners.map((p) => (
                <option key={p.id || p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv()}
            className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#C9A227]" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => universalPrint("partnership-v2-withdrawals-print")}
            className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#C9A227]" />
            <span>طباعة / PDF</span>
          </button>
          <button
            type="button"
            onClick={() => handleOpenAdd()}
            className="min-h-[40px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل مسحوبات</span>
          </button>
        </div>
      </div>

      {/* Printable Section */}
      <div id="partnership-v2-withdrawals-print" className="space-y-5">
        <div className="hidden print:block border-b-2 border-[#0A192F] pb-3 text-right">
          <h1 className="text-xl font-black text-slate-900">{companyName}</h1>
          <h2 className="text-base font-bold text-slate-700 mt-1">
            تقرير مسحوبات الشركاء (نقدية + عينية)
          </h2>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4">
            <div className="text-xs text-slate-400">عدد الحركات</div>
            <div className="text-xl font-black font-mono tabular-nums text-white mt-1">
              {withdrawals.length}
            </div>
          </div>
          <div className="bg-[#112240] border border-rose-500/40 rounded-xl p-4">
            <div className="text-xs text-rose-300 flex items-center gap-1.5">
              <Banknote className="w-4 h-4" />
              <span>مسحوبات نقدية</span>
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-rose-400 mt-1">
              {formatYER(totals.cash)}
            </div>
          </div>
          <div className="bg-[#112240] border border-amber-500/40 rounded-xl p-4">
            <div className="text-xs text-amber-300 flex items-center gap-1.5">
              <Package className="w-4 h-4" />
              <span>مسحوبات عينية (بضاعة)</span>
            </div>
            <div className="text-xl font-black font-mono tabular-nums text-amber-400 mt-1">
              {formatYER(totals.goods)}
            </div>
          </div>
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl p-4">
            <div className="text-xs text-[#C9A227]">إجمالي المسحوبات</div>
            <div className="text-xl font-black font-mono tabular-nums text-white mt-1">
              {formatYER(totals.grand)} ر.ي
            </div>
          </div>
        </div>

        {/* Per Partner Summary */}
        {perPartnerSummary.length > 0 && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1E3A8A]/60">
              <h3 className="text-sm font-black text-[#C9A227]">
                ملخص المسحوبات حسب الشريك
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs min-w-[600px]">
                <thead className="bg-[#0A192F] text-[#C9A227]">
                  <tr>
                    <th className="py-2.5 px-3">الشريك</th>
                    <th className="py-2.5 px-3">عدد الحركات</th>
                    <th className="py-2.5 px-3">مسحوبات نقدية</th>
                    <th className="py-2.5 px-3">مسحوبات عينية</th>
                    <th className="py-2.5 px-3">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                  {perPartnerSummary.map((row) => (
                    <tr key={row.name} className="hover:bg-[#1E3A8A]/20">
                      <td className="py-2.5 px-3 font-bold text-white">{row.name}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums">{row.count}</td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-rose-400">
                        {formatYER(row.cash)}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-amber-400">
                        {formatYER(row.goods)}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-black text-white">
                        {formatYER(row.cash + row.goods)} ر.ي
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Withdrawals Table */}
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1E3A8A]/60 flex items-center justify-between">
            <h3 className="text-sm font-black text-white">سجل حركات المسحوبات التفصيلي</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs min-w-[820px]">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  <th className="py-3 px-3 whitespace-nowrap">التاريخ</th>
                  <th className="py-3 px-3 whitespace-nowrap">السنة</th>
                  <th className="py-3 px-3 whitespace-nowrap">الشريك</th>
                  <th className="py-3 px-3 whitespace-nowrap">النوع</th>
                  <th className="py-3 px-3">التفاصيل / الصنف</th>
                  <th className="py-3 px-3 whitespace-nowrap">المبلغ (ر.ي)</th>
                  <th className="py-3 px-3 whitespace-nowrap">ملاحظات</th>
                  <th className="py-3 px-3 whitespace-nowrap print:hidden">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      جاري تحميل السجل من Supabase...
                    </td>
                  </tr>
                ) : withdrawals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      لا توجد مسحوبات مطابقة للفلاتر الحالية.
                    </td>
                  </tr>
                ) : (
                  withdrawals.map((w) => (
                    <tr key={w.id} className="hover:bg-[#1E3A8A]/20 transition-colors">
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap text-slate-300">
                        {w.withdrawal_date}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                        {w.fiscal_year}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-white whitespace-nowrap">
                        {w.partner_name}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                            w.withdrawal_type === "goods"
                              ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/40"
                          }`}
                        >
                          {w.withdrawal_type === "goods" ? "عيني (بضاعة)" : "نقدي"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-100">
                        {w.withdrawal_type === "goods"
                          ? `${w.item_name || "بضاعة"} — ${w.qty || 1} ${w.unit || "وحدة"} × ${formatYER(
                              w.unit_price || w.amount
                            )}`
                          : w.payment_method || "نقداً"}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums font-black text-rose-400 whitespace-nowrap">
                        {formatYER(w.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">{w.notes || "—"}</td>
                      <td className="py-2.5 px-3 print:hidden">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(w)}
                          aria-label="حذف الحركة"
                          className="min-w-[34px] min-h-[34px] rounded-lg text-rose-400 hover:bg-rose-500/20 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Withdrawal Modal */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAddOpen(false);
          }}
        >
          <form
            onSubmit={(e) => void handleAddSubmit(e)}
            className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto overscroll-contain shadow-2xl"
          >
            <div className="px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 flex items-center justify-between">
              <h3 className="text-base font-black text-white">تسجيل حركة مسحوبات جديدة</h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Type Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormType("cash")}
                  className={`min-h-[42px] rounded-xl font-black border inline-flex items-center justify-center gap-2 cursor-pointer ${
                    formType === "cash"
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                      : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]"
                  }`}
                >
                  <Banknote className="w-4 h-4" />
                  <span>مسحوبات نقدية</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFormType("goods")}
                  className={`min-h-[42px] rounded-xl font-black border inline-flex items-center justify-center gap-2 cursor-pointer ${
                    formType === "goods"
                      ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                      : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]"
                  }`}
                >
                  <Package className="w-4 h-4" />
                  <span>مسحوبات عينية (بضاعة)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">الشريك</label>
                  <select
                    value={formPartner}
                    onChange={(e) => setFormPartner(e.target.value)}
                    required
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white"
                  >
                    {partners.length === 0 ? (
                      <option value="">لا يوجد شركاء</option>
                    ) : (
                      partners.map((p) => (
                        <option key={p.id || p.name} value={p.name}>
                          {p.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">السنة المالية</label>
                  <select
                    value={formYear}
                    onChange={(e) => setFormYear(Number(e.target.value))}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white font-mono"
                  >
                    {PARTNERSHIP_YEARS.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="font-bold text-slate-300">تاريخ الحركة</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white font-mono"
                  />
                </div>
              </div>

              {formType === "cash" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-300">المبلغ (ر.ي)</label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      required
                      value={formAmount || ""}
                      onChange={(e) => setFormAmount(Number(e.target.value || 0))}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white font-mono tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-300">طريقة الصرف</label>
                    <select
                      value={formPaymentMethod}
                      onChange={(e) => setFormPaymentMethod(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white"
                    >
                      <option value="نقداً">نقداً (الصندوق)</option>
                      <option value="تحويل بنكي">تحويل بنكي</option>
                      <option value="الكريمي">حوالة / الكريمي</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3.5">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-300">اسم الصنف / البضاعة</label>
                    <input
                      type="text"
                      required
                      value={formItemName}
                      onChange={(e) => setFormItemName(e.target.value)}
                      placeholder="مثال: بطارية / جهاز / بضاعة..."
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-300">الكمية</label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        required
                        value={formQty}
                        onChange={(e) => setFormQty(Number(e.target.value || 0))}
                        className="w-full min-h-[40px] px-2 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white font-mono tabular-nums"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-300">الوحدة</label>
                      <input
                        type="text"
                        value={formUnit}
                        onChange={(e) => setFormUnit(e.target.value)}
                        className="w-full min-h-[40px] px-2 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-slate-300">سعر الوحدة</label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        required
                        value={formUnitPrice || ""}
                        onChange={(e) => setFormUnitPrice(Number(e.target.value || 0))}
                        className="w-full min-h-[40px] px-2 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white font-mono tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#1E3A8A]/40">
                    <span className="text-slate-400">الإجمالي المحسوب تلقائياً:</span>
                    <span className="text-sm font-black font-mono tabular-nums text-[#C9A227]">
                      {formatYER(effectiveAmount)} ر.ي
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-300">ملاحظات (اختياري)</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full p-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[40px] px-5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black cursor-pointer disabled:opacity-60"
                >
                  {submitting ? "جاري الحفظ..." : "حفظ المسحوبات"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal (No window.confirm) */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
          dir="rtl"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div className="bg-[#112240] border border-rose-500/50 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain shadow-2xl">
            <div className="px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/70 flex items-center justify-between">
              <h3 className="text-base font-black text-white">تأكيد حذف حركة المسحوبات</h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-200">
              <p className="leading-relaxed">
                هل أنت متأكد من حذف حركة المسحوبات للشريك{" "}
                <strong className="text-white">{deleteTarget.partner_name}</strong> بمبلغ{" "}
                <strong className="font-mono tabular-nums text-rose-400">
                  {formatYER(deleteTarget.amount)} ر.ي
                </strong>{" "}
                لسنة <strong className="font-mono">{deleteTarget.fiscal_year}</strong>؟
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="min-h-[38px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmDelete()}
                  className="min-h-[38px] px-4 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black cursor-pointer disabled:opacity-60"
                >
                  {submitting ? "جاري الحذف..." : "تأكيد الحذف"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
