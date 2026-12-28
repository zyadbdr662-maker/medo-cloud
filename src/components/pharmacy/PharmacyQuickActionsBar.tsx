import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  Pill,
  Plus,
  Search,
  UserCheck,
  Building2,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import type { CurrencyCode } from "../../types/erp";
import type { PharmacyCustomer, PharmacySupplier } from "./PharmacySystemView";
import { formatMoneyText } from "./pharmacyUtils";

export interface QuickExpensePayload {
  kind: "EXPENSE" | "REVENUE";
  amount: number;
  currency: CurrencyCode;
  accountName: string;
  category: string;
  partyName: string;
  notes: string;
  date: string;
}

interface PharmacyQuickActionsBarProps {
  activeSlug: string;
  selectedCurrency: CurrencyCode;
  customers: PharmacyCustomer[];
  suppliers: PharmacySupplier[];
  isExpenseModalOpen: boolean;
  setIsExpenseModalOpen: (open: boolean) => void;
  defaultExpenseKind?: "EXPENSE" | "REVENUE";
  onSaveExpenseRevenue: (payload: QuickExpensePayload) => Promise<void>;
  onOpenAddMedicine: () => void;
  onOpenPartyStatement: (partyType: "CUSTOMER" | "SUPPLIER", partyId: string, detailed: boolean) => void;
  onOpenExpensesScreen: () => void;
  canOpenExpenses?: boolean;
}

const DEFAULT_ACCOUNTS = [
  "الصندوق الرئيسي (الكاش)",
  "خزينة الكاشير (POS)",
  "الحساب البنكي / الشبكة",
  "حساب الصرافة والحوالات",
];

const EXPENSE_CATEGORIES = [
  "رواتب وأجور",
  "إيجار المنشأة",
  "كهرباء ومياه وإنترنت",
  "مصاريف تشغيلية ونقل",
  "صيانة وتجهيزات",
  "مصروفات متنوعة",
];

const REVENUE_CATEGORIES = [
  "إيراد خدمات متنوعة",
  "تحصيل إيراد إضافي",
  "عمولات ومكافآت شركات",
  "إيرادات أخرى",
];

export const PharmacyQuickActionsBar: React.FC<PharmacyQuickActionsBarProps> = ({
  activeSlug,
  selectedCurrency,
  customers,
  suppliers,
  isExpenseModalOpen,
  setIsExpenseModalOpen,
  defaultExpenseKind = "EXPENSE",
  onSaveExpenseRevenue,
  onOpenAddMedicine,
  onOpenPartyStatement,
  onOpenExpensesScreen,
  canOpenExpenses = true,
}) => {
  // Quick Expense/Revenue form state
  const [kind, setKind] = useState<"EXPENSE" | "REVENUE">(defaultExpenseKind);
  const [amount, setAmount] = useState<string>("");
  const [currency, setCurrency] = useState<CurrencyCode>(selectedCurrency);
  const [accountName, setAccountName] = useState<string>(DEFAULT_ACCOUNTS[0]);
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [partyName, setPartyName] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Quick Party Statement Picker Modal state
  const [isStatementPickerOpen, setIsStatementPickerOpen] = useState<boolean>(false);
  const [pickerType, setPickerType] = useState<"CUSTOMER" | "SUPPLIER">("CUSTOMER");
  const [pickerSearch, setPickerSearch] = useState<string>("");
  const [openDetailedByDefault, setOpenDetailedByDefault] = useState<boolean>(true);

  React.useEffect(() => {
    if (isExpenseModalOpen) {
      setKind(defaultExpenseKind);
      setCategory(defaultExpenseKind === "REVENUE" ? REVENUE_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setCurrency(selectedCurrency);
      setFormError(null);
    }
  }, [isExpenseModalOpen, defaultExpenseKind, selectedCurrency]);

  React.useEffect(() => {
    if ((!isExpenseModalOpen && !isStatementPickerOpen) || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "pan-y";
    return () => {
      document.body.style.overflow = prevOverflow === "hidden" ? "" : prevOverflow;
      document.body.style.touchAction = prevTouchAction === "none" ? "" : prevTouchAction;
      document.documentElement.style.overflow = "";
    };
  }, [isExpenseModalOpen, isStatementPickerOpen]);

  const filteredParties = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const list = pickerType === "CUSTOMER" ? customers : suppliers;
    if (!q) return list;
    return list.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.phone || "").toLowerCase().includes(q)
    );
  }, [pickerType, pickerSearch, customers, suppliers]);

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("يرجى إدخال مبلغ صحيح أكبر من صفر.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      await onSaveExpenseRevenue({
        kind,
        amount: numericAmount,
        currency,
        accountName,
        category,
        partyName: partyName.trim() || category,
        notes: notes.trim() || `${category} (${accountName})`,
        date: date || new Date().toISOString().slice(0, 10),
      });
      setAmount("");
      setPartyName("");
      setNotes("");
      setIsExpenseModalOpen(false);
    } catch (err: any) {
      setFormError(err?.message || "تعذر تسجيل الحركة المالية.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <section className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/60 flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4 text-[#C9A227]" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">الإجراءات السريعة للمنشأة</h2>
            <p className="text-[11px] text-slate-400">
              تسجيل المصروفات والإيرادات، إضافة الأصناف، وكشف الحساب التفصيلي ({activeSlug})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsExpenseModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors"
          >
            <Wallet className="w-4 h-4" />
            <span>إضافة مصروف / إيراد</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddMedicine}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E3A8A] hover:bg-blue-700 text-white text-xs font-bold transition-colors"
          >
            <Pill className="w-4 h-4 text-[#C9A227]" />
            <span>إضافة صنف</span>
          </button>

          <button
            type="button"
            onClick={() => setIsStatementPickerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#C9A227]/60 text-slate-100 text-xs font-bold transition-colors"
          >
            <FileText className="w-4 h-4 text-[#C9A227]" />
            <span>كشف حساب عميل ومورد</span>
          </button>

          {canOpenExpenses && (
            <button
              type="button"
              onClick={onOpenExpensesScreen}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A] text-slate-200 text-xs font-semibold transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>سجل المصروفات والإيرادات</span>
            </button>
          )}
        </div>
      </section>

      {/* Modal: Quick Add Expense / Revenue */}
      {isExpenseModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto overscroll-contain p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <h3 className="text-base font-bold text-white">تسجيل مصروف / إيراد سريع</h3>
              <button
                type="button"
                onClick={() => setIsExpenseModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="bg-red-500/15 border border-red-500/50 rounded-lg px-3 py-2 text-xs text-red-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmitExpense} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setKind("EXPENSE");
                    setCategory(EXPENSE_CATEGORIES[0]);
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-xs font-bold ${
                    kind === "EXPENSE"
                      ? "bg-amber-500/20 border-amber-400 text-amber-200"
                      : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-400"
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>مصروف (صرف)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKind("REVENUE");
                    setCategory(REVENUE_CATEGORIES[0]);
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg border text-xs font-bold ${
                    kind === "REVENUE"
                      ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                      : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-400"
                  }`}
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>إيراد (قبض)</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">المبلغ *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">العملة</label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="YER_SANAA">ريال يمني (صنعاء)</option>
                    <option value="YER_ADEN">ريال يمني (عدن)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="USD">دولار أمريكي (USD)</option>
                    <option value="EUR">يورو (EUR)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">الحساب / الصندوق</label>
                  <select
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    {DEFAULT_ACCOUNTS.map((acc) => (
                      <option key={acc} value={acc}>
                        {acc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">التصنيف</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  >
                    {(kind === "REVENUE" ? REVENUE_CATEGORIES : EXPENSE_CATEGORIES).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">الجهة / المستفيد</label>
                  <input
                    type="text"
                    value={partyName}
                    onChange={(e) => setPartyName(e.target.value)}
                    placeholder="اختياري (مثال: شركة الكهرباء / موظف...)"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">البيان والتفاصيل *</label>
                <textarea
                  rows={2}
                  required
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="وصف واضح للحركة المالية..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-xs font-semibold text-slate-200"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold disabled:opacity-50"
                >
                  {isSaving ? "جاري الحفظ..." : "حفظ الحركة المالية"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Quick Party Statement Picker */}
      {isStatementPickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          dir="rtl"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl w-full max-w-lg p-5 space-y-4 max-h-[90vh] overflow-y-auto overscroll-contain flex flex-col my-auto">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <h3 className="text-base font-bold text-white">كشف حساب عميل ومورد</h3>
              <button
                type="button"
                onClick={() => setIsStatementPickerOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPickerType("CUSTOMER")}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-bold ${
                  pickerType === "CUSTOMER"
                    ? "bg-[#1E3A8A] border-[#C9A227] text-white"
                    : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-300"
                }`}
              >
                <UserCheck className="w-4 h-4 text-[#C9A227]" />
                <span>العملاء ({customers.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setPickerType("SUPPLIER")}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg border text-xs font-bold ${
                  pickerType === "SUPPLIER"
                    ? "bg-[#1E3A8A] border-[#C9A227] text-white"
                    : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-300"
                }`}
              >
                <Building2 className="w-4 h-4 text-[#C9A227]" />
                <span>الموردون ({suppliers.length})</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-lg px-3 py-2">
              <span className="text-xs text-slate-200 font-semibold">تفعيل شارة «كشف تفصيلي» للأصناف والكميات</span>
              <button
                type="button"
                onClick={() => setOpenDetailedByDefault((v) => !v)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
                  openDetailedByDefault
                    ? "bg-[#C9A227] border-[#C9A227] text-[#0A192F]"
                    : "bg-[#112240] border-[#1E3A8A] text-slate-300"
                }`}
              >
                {openDetailedByDefault ? "كشف تفصيلي: مفعل" : "كشف ملخص"}
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="ابحث بالاسم أو رقم الهاتف..."
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg pr-9 pl-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 max-h-72">
              {filteredParties.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  لا توجد أسماء مطابقة في القائمة.
                </div>
              ) : (
                filteredParties.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setIsStatementPickerOpen(false);
                      onOpenPartyStatement(pickerType, p.id, openDetailedByDefault);
                    }}
                    className="w-full text-right bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A]/60 hover:border-[#C9A227] rounded-lg p-3 flex items-center justify-between transition-colors"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{p.name}</p>
                      <p className="text-[11px] font-mono text-slate-400">{p.phone || "بدون هاتف"}</p>
                    </div>
                    <div className="text-left">
                      <span className="text-[10px] text-slate-400 block">الرصيد الحالي</span>
                      <span className="text-xs font-mono font-bold text-[#C9A227]">
                        {formatMoneyText(p.balance, selectedCurrency)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PharmacyQuickActionsBar;
