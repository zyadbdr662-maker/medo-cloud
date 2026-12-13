import React, { useState, useMemo } from "react";
import {
  Scale,
  Printer,
  Download,
  X,
  FileText,
  Calendar,
  Building2,
  Phone,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { Account, JournalEntry, CurrencyCode, CurrencyInfo } from "../../types/erp";
import { formatMoney } from "../../services/erpStorage";
import { TenantIsolationService } from "../../services/tenantIsolationService";

interface BalanceReconciliationFormProps {
  isOpen: boolean;
  onClose: () => void;
  accounts: Account[];
  journalEntries: JournalEntry[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
}

interface AdjustmentRow {
  id: string;
  description: string;
  docNumber: string;
  date: string;
  type: "addition" | "deduction";
  amount: number;
}

export const BalanceReconciliationForm: React.FC<BalanceReconciliationFormProps> = ({
  isOpen,
  onClose,
  accounts = [],
  journalEntries = [],
  currencies = [],
  displayCurrency = "YER_SANAA",
}) => {
  const activeTenantSlug = TenantIsolationService.getActiveTenant() || "badr-ayed-partners";
  
  // State for selected account
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || "");
  const [counterpartyName, setCounterpartyName] = useState<string>("");
  const [counterpartyPhone, setCounterpartyPhone] = useState<string>("");
  const [counterpartyAddress, setCounterpartyAddress] = useState<string>("خمر - عمران");
  const [fromDate, setFromDate] = useState<string>("2026-01-01");
  const [toDate, setToDate] = useState<string>(new Date().toISOString().split("T")[0]);

  // Balance according to counterparty records (input)
  const [counterpartyBookBalance, setCounterpartyBookBalance] = useState<number>(0);

  // Adjustments rows
  const [adjustments, setAdjustments] = useState<AdjustmentRow[]>([]);
  const [newDesc, setNewDesc] = useState<string>("");
  const [newDocNum, setNewDocNum] = useState<string>("");
  const [newDate, setNewDate] = useState<string>(new Date().toISOString().split("T")[0]);
  const [newType, setNewType] = useState<"addition" | "deduction">("addition");
  const [newAmount, setNewAmount] = useState<number>(0);

  // Reference number
  const refNumber = useMemo(() => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `REC-2026-${rand}`;
  }, [isOpen, selectedAccountId]);

  // Selected account object
  const currentAccount = useMemo(() => {
    return accounts.find((a) => a.id === selectedAccountId) || accounts[0];
  }, [accounts, selectedAccountId]);

  // Compute facility balance from journal entries for this account and date range
  const facilityBalanceData = useMemo(() => {
    if (!currentAccount) return { debit: 0, credit: 0, net: 0 };

    let totalDebit = 0;
    let totalCredit = 0;

    journalEntries.forEach((entry) => {
      // Check tenant isolation if tenantSlug exists on entry
      const entryTenantSlug = (entry as any).tenantSlug;
      if (entryTenantSlug && entryTenantSlug !== activeTenantSlug) return;
      if (entry.status && entry.status !== "POSTED") return;

      const entryDate = entry.date || "";
      if (fromDate && entryDate && entryDate < fromDate) return;
      if (toDate && entryDate && entryDate > toDate) return;

      if (entry.lines && Array.isArray(entry.lines)) {
        entry.lines.forEach((line) => {
          if (line.accountId === currentAccount.id || line.accountId === currentAccount.code) {
            totalDebit += Number(line.debit || 0);
            totalCredit += Number(line.credit || 0);
          }
        });
      }
    });

    const net = totalDebit - totalCredit;
    const fallbackBalance =
      currentAccount.currentBalance !== undefined
        ? Number(currentAccount.currentBalance)
        : (currentAccount as any).balance !== undefined
          ? Number((currentAccount as any).balance)
          : net;
    return {
      debit: totalDebit,
      credit: totalCredit,
      net: fallbackBalance,
    };
  }, [currentAccount, journalEntries, fromDate, toDate, activeTenantSlug]);

  const facilityNetBalance = facilityBalanceData.net;

  // Compute adjustments totals
  const totalAdditions = useMemo(() => {
    return adjustments
      .filter((a) => a.type === "addition")
      .reduce((sum, a) => sum + Number(a.amount || 0), 0);
  }, [adjustments]);

  const totalDeductions = useMemo(() => {
    return adjustments
      .filter((a) => a.type === "deduction")
      .reduce((sum, a) => sum + Number(a.amount || 0), 0);
  }, [adjustments]);

  // Adjusted facility balance
  const adjustedFacilityBalance = facilityNetBalance + totalAdditions - totalDeductions;

  // Difference calculation
  const difference = facilityNetBalance - counterpartyBookBalance;
  const isMatched = Math.abs(difference) < 0.01;

  const handleAddAdjustment = () => {
    if (!newDesc.trim() || newAmount <= 0) return;
    setAdjustments((prev) => [
      ...prev,
      {
        id: `adj-${Date.now()}`,
        description: newDesc.trim(),
        docNumber: newDocNum.trim() || "-",
        date: newDate,
        type: newType,
        amount: Number(newAmount),
      },
    ]);
    setNewDesc("");
    setNewDocNum("");
    setNewAmount(0);
  };

  const handleRemoveAdjustment = (id: string) => {
    setAdjustments((prev) => prev.filter((a) => a.id !== id));
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto"
    >
      <div className="relative w-full max-w-4xl bg-[#0b1329] border border-[#1e3a8a] rounded-2xl shadow-2xl overflow-hidden flex flex-col text-slate-100 max-h-[96vh]">
        
        {/* Top Control Bar (Hidden when printing) */}
        <div className="no-print px-5 py-3.5 bg-[#112240] border-b border-[#1e3a8a] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#c9a227]/20 border border-[#c9a227]/40 flex items-center justify-center text-[#c9a227]">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                نموذج مصادقة ومطابقة رصيد رسمي (A4)
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono">
                  معتمد محاسبياً
                </span>
              </h2>
              <p className="text-[11px] text-slate-400">
                منشأة بدر عايض وشركاه للتجارة العامة · معرّف العزل: {activeTenantSlug}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-[#c9a227] hover:bg-[#b5901f] text-[#0b1329] text-xs font-bold rounded-xl flex items-center gap-1.5 transition shadow-lg cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة مستند A4</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl bg-[#0a192f] border border-[#1e3a8a] transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 bg-slate-950/40 print:bg-white print:text-slate-900 print:p-0">
          
          {/* Printable A4 Sheet */}
          <div className="max-w-3xl mx-auto bg-[#112240] border border-[#1e3a8a] rounded-2xl p-6 sm:p-10 space-y-6 shadow-xl print:bg-white print:border-none print:shadow-none print:rounded-none print:p-0 print:text-slate-900">
            
            {/* 1. Official Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#1e3a8a] pb-5 print:border-slate-300">
              {/* Right: Company Info */}
              <div className="space-y-1">
                <h1 className="text-base sm:text-lg font-black text-white print:text-slate-900">
                  بدر عايض وشركاه للتجارة العامة
                </h1>
                <p className="text-xs text-[#c9a227] font-semibold print:text-amber-800">
                  تجارة مواد البناء، الكهرباء، السباكة، والمستلزمات الزراعية
                </p>
                <p className="text-[11px] text-slate-300 print:text-slate-600">
                  الجمهورية اليمنية · خمر - عمران · هاتف: 773586047
                </p>
              </div>

              {/* Center/Top Title */}
              <div className="text-center bg-[#0b1329] border border-[#1e3a8a] rounded-xl px-4 py-2 print:bg-slate-100 print:border-slate-300">
                <h2 className="text-sm sm:text-base font-black text-white print:text-slate-900">
                  نموذج مصادقة ومطابقة رصيد رسمي
                </h2>
                <p className="text-[11px] font-mono text-[#c9a227] print:text-slate-700">
                  المرجع: {refNumber}
                </p>
              </div>

              {/* Left: Date & Currency */}
              <div className="text-left sm:text-right space-y-1 text-xs text-slate-300 print:text-slate-700">
                <div><strong className="text-white print:text-slate-900">تاريخ الإصدار:</strong> {toDate}</div>
                <div><strong className="text-white print:text-slate-900">فترة المطابقة:</strong> من {fromDate} إلى {toDate}</div>
                <div><strong className="text-white print:text-slate-900">العملة:</strong> <span dir="ltr">{displayCurrency}</span></div>
              </div>
            </div>

            {/* 2. Counterparty Details (Editable Form / View) */}
            <div className="bg-[#0b1329] border border-[#1e3a8a] rounded-xl p-4 sm:p-5 space-y-4 print:bg-slate-50 print:border-slate-300">
              <h3 className="text-xs font-bold text-[#c9a227] uppercase tracking-wider flex items-center gap-1.5 print:text-amber-900">
                <Building2 className="w-4 h-4" />
                <span>بيانات الحساب والطرف المصادِق</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1 print:text-slate-700">
                    اختر الحساب المحاسبي (من الدليل):
                  </label>
                  <select
                    value={selectedAccountId}
                    onChange={(e) => {
                      setSelectedAccountId(e.target.value);
                      const acc = accounts.find((a) => a.id === e.target.value);
                      if (acc) {
                        setCounterpartyName(acc.nameAr || acc.name || "");
                      }
                    }}
                    className="no-print w-full bg-[#112240] border border-[#1e3a8a] rounded-xl px-3 py-2 text-white outline-none focus:border-[#c9a227]"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        [{acc.code}] {acc.nameAr || acc.name} ({acc.type})
                      </option>
                    ))}
                  </select>
                  <div className="hidden print:block font-bold text-slate-900">
                    {currentAccount ? `[${currentAccount.code}] ${currentAccount.nameAr || currentAccount.name}` : "-"}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1 print:text-slate-700">
                    اسم الطرف الآخر (العميل / المورد / الجهة):
                  </label>
                  <input
                    type="text"
                    value={counterpartyName}
                    onChange={(e) => setCounterpartyName(e.target.value)}
                    placeholder="اسم العميل أو المورد الكريم..."
                    className="no-print w-full bg-[#112240] border border-[#1e3a8a] rounded-xl px-3 py-2 text-white outline-none focus:border-[#c9a227]"
                  />
                  <div className="hidden print:block font-bold text-slate-900">
                    {counterpartyName || "غير محدد"}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1 print:text-slate-700">
                    رقم الهاتف / الجوال:
                  </label>
                  <input
                    type="text"
                    value={counterpartyPhone}
                    onChange={(e) => setCounterpartyPhone(e.target.value)}
                    placeholder="773XXXXXX"
                    className="no-print w-full bg-[#112240] border border-[#1e3a8a] rounded-xl px-3 py-2 text-white outline-none focus:border-[#c9a227]"
                  />
                  <div className="hidden print:block text-slate-900" dir="ltr">
                    {counterpartyPhone || "-"}
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1 print:text-slate-700">
                    العنوان:
                  </label>
                  <input
                    type="text"
                    value={counterpartyAddress}
                    onChange={(e) => setCounterpartyAddress(e.target.value)}
                    className="no-print w-full bg-[#112240] border border-[#1e3a8a] rounded-xl px-3 py-2 text-white outline-none focus:border-[#c9a227]"
                  />
                  <div className="hidden print:block text-slate-900">
                    {counterpartyAddress}
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Reconciliation Summary Table */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider print:text-slate-800">
                ملخص الأرصدة والمطابقة المالية
              </h3>

              <div className="overflow-x-auto rounded-xl border border-[#1e3a8a] print:border-slate-300">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#0b1329] text-slate-300 font-bold print:bg-slate-200 print:text-slate-900">
                    <tr>
                      <th className="py-3 px-4">بيان الرصيد</th>
                      <th className="py-3 px-4 text-center">طبيعة الحساب</th>
                      <th className="py-3 px-4 text-left">المبلغ (<span dir="ltr">{displayCurrency}</span>)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e3a8a]/50 text-slate-200 print:divide-slate-300 print:text-slate-900">
                    <tr>
                      <td className="py-3 px-4 font-bold">1. الرصيد حسب دفاتر المنشأة (بدر عايض وشركاه)</td>
                      <td className="py-3 px-4 text-center font-mono">
                        {facilityNetBalance >= 0 ? "مدين (لنا / علينا)" : "دائن"}
                      </td>
                      <td className="py-3 px-4 text-left font-mono font-bold text-emerald-400 print:text-emerald-800" dir="ltr">
                        {formatMoney(Math.abs(facilityNetBalance))} {displayCurrency}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-4 font-bold">
                        2. الرصيد حسب سجلات الطرف الآخر (العميل / المورد)
                      </td>
                      <td className="py-3 px-4 text-center">
                        <input
                          type="number"
                          value={counterpartyBookBalance}
                          onChange={(e) => setCounterpartyBookBalance(Number(e.target.value) || 0)}
                          className="no-print w-32 bg-[#0b1329] border border-[#1e3a8a] rounded-lg px-2 py-1 text-center font-mono text-white text-xs outline-none focus:border-[#c9a227]"
                        />
                        <span className="hidden print:inline font-mono">مطابق للإقرار</span>
                      </td>
                      <td className="py-3 px-4 text-left font-mono font-bold text-blue-400 print:text-blue-800" dir="ltr">
                        {formatMoney(Math.abs(counterpartyBookBalance))} {displayCurrency}
                      </td>
                    </tr>
                    <tr className="bg-[#0b1329]/60 print:bg-slate-100 font-black">
                      <td className="py-3.5 px-4 text-white print:text-slate-900">
                        3. صافي الفرق (دفاتر المنشأة - سجلات الطرف الآخر)
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-300 print:text-slate-700">
                        {isMatched ? "مطابق تماماً ✓" : "يوجد فرق بحاجة لتسوية"}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-left font-mono ${
                          isMatched ? "text-emerald-400 print:text-emerald-800" : "text-amber-400 print:text-amber-800"
                        }`}
                        dir="ltr"
                      >
                        {formatMoney(difference)} {displayCurrency}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* 4. Adjustments Table (Optional when difference exists) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider print:text-slate-800">
                  جدول تسوية الفروقات (فواتير بالطريق، شيكات تحت التحصيل، مردودات)
                </h3>
                <span className="text-[11px] text-slate-400">اختياري</span>
              </div>

              {/* Add adjustment input row (Hidden when printing) */}
              <div className="no-print bg-[#0b1329] border border-[#1e3a8a] rounded-xl p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs">
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="سبب الفرق (مثل: شيك رقم ... تحت التحصيل)"
                    className="w-full bg-[#112240] border border-[#1e3a8a] rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    value={newDocNum}
                    onChange={(e) => setNewDocNum(e.target.value)}
                    placeholder="رقم المستند"
                    className="w-full bg-[#112240] border border-[#1e3a8a] rounded-lg px-2.5 py-1.5 text-white outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as any)}
                    className="w-full bg-[#112240] border border-[#1e3a8a] rounded-lg px-2 py-1.5 text-white outline-none"
                  >
                    <option value="addition">إضافة (+) يضاف لصالحه</option>
                    <option value="deduction">خصم (-) يُحسم عليه</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="number"
                    value={newAmount || ""}
                    onChange={(e) => setNewAmount(Number(e.target.value) || 0)}
                    placeholder="المبلغ"
                    className="w-full bg-[#112240] border border-[#1e3a8a] rounded-lg px-2.5 py-1.5 text-white outline-none font-mono"
                  />
                </div>
                <div className="sm:col-span-1">
                  <button
                    type="button"
                    onClick={handleAddAdjustment}
                    className="w-full py-1.5 bg-[#c9a227] hover:bg-[#b5901f] text-[#0b1329] font-bold rounded-lg flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Adjustments list table */}
              <div className="overflow-x-auto rounded-xl border border-[#1e3a8a] print:border-slate-300">
                <table className="w-full text-right text-xs">
                  <thead className="bg-[#0b1329] text-slate-300 font-bold print:bg-slate-200 print:text-slate-900">
                    <tr>
                      <th className="py-2.5 px-3">بيان التسوية</th>
                      <th className="py-2.5 px-3">رقم المستند</th>
                      <th className="py-2.5 px-3">التاريخ</th>
                      <th className="py-2.5 px-3">النوع</th>
                      <th className="py-2.5 px-3 text-left">المبلغ</th>
                      <th className="no-print py-2.5 px-3 text-center">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e3a8a]/50 text-slate-200 print:divide-slate-300 print:text-slate-900">
                    {adjustments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-4 text-center text-slate-400 print:text-slate-600">
                          لا توجد فروق مسجلة أو تسويات إضافية.
                        </td>
                      </tr>
                    ) : (
                      adjustments.map((adj) => (
                        <tr key={adj.id}>
                          <td className="py-2.5 px-3 font-semibold">{adj.description}</td>
                          <td className="py-2.5 px-3 font-mono">{adj.docNumber}</td>
                          <td className="py-2.5 px-3 font-mono">{adj.date}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                adj.type === "addition"
                                  ? "bg-emerald-500/20 text-emerald-300"
                                  : "bg-amber-500/20 text-amber-300"
                              }`}
                            >
                              {adj.type === "addition" ? "إضافة (+)" : "خصم (-)"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-left font-mono font-bold" dir="ltr">
                            {formatMoney(adj.amount)} {displayCurrency}
                          </td>
                          <td className="no-print py-2.5 px-3 text-center">
                            <button
                              onClick={() => handleRemoveAdjustment(adj.id)}
                              className="text-red-400 hover:text-red-300 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Final Adjusted Balance */}
              <div className="bg-[#0b1329] border border-[#c9a227]/40 rounded-xl p-4 flex items-center justify-between print:bg-slate-100 print:border-slate-400">
                <div>
                  <div className="text-sm font-black text-white print:text-slate-900">
                    الرصيد النهائي المعدّل (بعد التسويات):
                  </div>
                  <div className="text-[11px] text-slate-400 print:text-slate-600">
                    (رصيد الدفاتر + الإضافات - الخصومات)
                  </div>
                </div>
                <div className="text-base sm:text-lg font-black text-[#c9a227] font-mono print:text-slate-900" dir="ltr">
                  {formatMoney(adjustedFacilityBalance)} {displayCurrency}
                </div>
              </div>
            </div>

            {/* 5. Legal Attestation Text */}
            <div className="bg-[#0b1329]/80 border border-[#1e3a8a] rounded-xl p-4 text-xs text-slate-300 leading-relaxed print:bg-slate-50 print:border-slate-300 print:text-slate-800">
              <strong className="text-white print:text-slate-900 block mb-1">إقرار قانوني ومحاسبي معتمد:</strong>
              "نصادق نحن الموقعون أدناه على صحة الرصيد الموضح أعلاه والمطابق لسجلاتنا المحاسبية حتى تاريخه، ويُعتبر هذا المستند إقراراً رسمياً ملزماً ما لم يُبدَ أي اعتراض خطي مدعوم بالمستندات خلال (15) يوماً من تاريخ الاستلام."
            </div>

            {/* 6. 3-Column Signatures & Stamps Block */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-[#1e3a8a] text-center text-xs print:border-slate-300">
              {/* Col 1 */}
              <div className="space-y-8 bg-[#0b1329] border border-[#1e3a8a] rounded-xl p-4 print:bg-white print:border-slate-300">
                <div className="font-bold text-slate-300 print:text-slate-800">
                  إعداد المحاسب المختص
                </div>
                <div className="space-y-1 text-slate-400 text-[11px] print:text-slate-600">
                  <div>الاسم: ....................................</div>
                  <div>التوقيع: ...................................</div>
                  <div>التاريخ: {toDate}</div>
                </div>
              </div>

              {/* Col 2 */}
              <div className="space-y-8 bg-[#0b1329] border border-[#1e3a8a] rounded-xl p-4 print:bg-white print:border-slate-300">
                <div className="font-bold text-[#c9a227] print:text-amber-900">
                  اعتماد المدير المالي / الإدارة
                </div>
                <div className="space-y-1 text-slate-400 text-[11px] print:text-slate-600">
                  <div>الاسم: بدر عايض / الإدارة</div>
                  <div>التوقيع والختم الرسمي:</div>
                  <div className="h-6"></div>
                </div>
              </div>

              {/* Col 3 */}
              <div className="space-y-8 bg-[#0b1329] border border-[#1e3a8a] rounded-xl p-4 print:bg-white print:border-slate-300">
                <div className="font-bold text-slate-300 print:text-slate-800">
                  مصادقة الطرف الآخر (العميل / المورد)
                </div>
                <div className="space-y-1 text-slate-400 text-[11px] print:text-slate-600">
                  <div>الاسم والصفة: {counterpartyName || "........................"}</div>
                  <div>التوقيع والختم: .......................</div>
                  <div>التاريخ: ...................................</div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};

export default BalanceReconciliationForm;
