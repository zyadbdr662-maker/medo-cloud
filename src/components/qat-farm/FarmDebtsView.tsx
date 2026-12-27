import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { QAT_FARMING_CONFIG } from '../../config/qatFarmingConfig';
import { WindowModal } from '../ui/WindowModal';
import { validateQatNumericFields } from '../../utils/qatNumericGuard';

export interface FarmDebtsViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

interface FarmDebtRow {
  id: string;
  debtor_name: string;
  creditor_name: string;
  creditor_id?: string | null;
  creditor_type: string;
  debt_type: string;
  amount: number;
  currency?: string;
  exchange_rate?: number;
  amount_yer: number;
  due_date?: string | null;
  paid_amount: number;
  remaining: number;
  collateral_type?: string | null;
  collateral_value?: number | null;
  collateral_description?: string | null;
  status: string;
  cycle_id?: string | null;
  notes?: string | null;
}

const STATUS_BADGES: Record<string, string> = {
  open: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  partial: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  paid: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  overdue: 'bg-red-700/30 text-red-200 border-red-500/60',
};

const STATUS_LABELS: Record<string, string> = {
  open: 'مفتوح',
  partial: 'جزئي',
  paid: 'مسدد',
  overdue: 'متأخر',
};

const COLLATERAL_TYPES = ['أرض', 'محصول', 'سيارة', 'معدات'];
const FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'open', label: 'open' },
  { key: 'partial', label: 'partial' },
  { key: 'paid', label: 'paid' },
  { key: 'overdue', label: 'overdue' },
];

export const FarmDebtsView: React.FC<FarmDebtsViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [rows, setRows] = useState<FarmDebtRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add debt modal
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [debtorName, setDebtorName] = useState<string>('');
  const [creditorName, setCreditorName] = useState<string>('');
  const [creditorType, setCreditorType] = useState<string>(
    QAT_FARMING_CONFIG.creditorTypes[0]
  );
  const [debtType, setDebtType] = useState<string>(QAT_FARMING_CONFIG.debtTypes[0]);
  const [amount, setAmount] = useState<string>('0');
  const [currency, setCurrency] = useState<string>('YER');
  const [exchangeRate, setExchangeRate] = useState<string>('1');
  const [dueDate, setDueDate] = useState<string>('');
  const [collateralType, setCollateralType] = useState<string>('');
  const [collateralValue, setCollateralValue] = useState<string>('');
  const [collateralDescription, setCollateralDescription] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Payment modal
  const [paymentTarget, setPaymentTarget] = useState<FarmDebtRow | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<string>('');

  const computedAmountYer = (Number(amount) || 0) * (Number(exchangeRate) || 1);

  const loadDebts = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('farm_debts')
        .select('*')
        .eq('tenant_slug', cleanSlug)
        .order('created_at', { ascending: false });

      if (error) {
        setMessage({ type: 'error', text: `تعذر جلب الديون: ${error.message}` });
        setRows([]);
      } else {
        setRows((data || []) as FarmDebtRow[]);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع أثناء جلب الديون' });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadDebts();
  }, [loadDebts]);

  const filteredRows = useMemo(() => {
    if (statusFilter === 'all') return rows;
    return rows.filter((r) => String(r.status || '').toLowerCase() === statusFilter);
  }, [rows, statusFilter]);

  const summary = useMemo(() => {
    const total = rows.reduce((s, r) => s + (Number(r.amount_yer) || 0), 0);
    const paid = rows.reduce((s, r) => s + (Number(r.paid_amount) || 0), 0);
    const remaining = rows.reduce((s, r) => {
      const rem =
        r.remaining !== undefined && r.remaining !== null
          ? Number(r.remaining)
          : (Number(r.amount_yer) || 0) - (Number(r.paid_amount) || 0);
      return s + Math.max(0, rem || 0);
    }, 0);
    return { total, paid, remaining };
  }, [rows]);

  const chartByCreditorType = useMemo(() => {
    const map = new Map<string, number>();
    QAT_FARMING_CONFIG.creditorTypes.forEach((ct) => map.set(ct, 0));
    rows.forEach((r) => {
      const key = r.creditor_type || 'أخرى';
      map.set(key, (map.get(key) || 0) + (Number(r.amount_yer) || 0));
    });
    const list = Array.from(map.entries()).filter(([, v]) => v > 0);
    const maxVal = Math.max(1, ...list.map(([, v]) => v));
    return list.map(([label, value]) => ({
      label,
      value,
      percent: Math.round((value / maxVal) * 100),
    }));
  }, [rows]);

  const handleAddDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtorName.trim() || !creditorName.trim()) {
      setMessage({ type: 'error', text: 'يرجى إدخال اسم المدين واسم الدائن' });
      return;
    }
    const amtNum = Number(amount) || 0;
    const rateNum = Number(exchangeRate) || 1;
    const collatNum = collateralValue ? Number(collateralValue) : null;
    const guard = validateQatNumericFields([
      { label: 'المبلغ', value: amtNum },
      { label: 'سعر الصرف', value: rateNum },
      { label: 'المبلغ بالريال اليمني', value: computedAmountYer },
      { label: 'قيمة الرهن', value: collatNum },
    ]);
    if (!guard.ok) {
      setMessage({ type: 'error', text: guard.error });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const payload = {
        tenant_slug: activeSlug.trim().toLowerCase(),
        branch_id: branchId || null,
        debtor_name: debtorName.trim(),
        creditor_name: creditorName.trim(),
        creditor_type: creditorType,
        debt_type: debtType,
        amount: amtNum,
        currency,
        exchange_rate: rateNum,
        amount_yer: computedAmountYer,
        due_date: dueDate || null,
        paid_amount: 0,
        remaining: computedAmountYer,
        collateral_type: collateralType || null,
        collateral_value: collatNum,
        collateral_description: collateralDescription.trim() || null,
        status: 'open',
        notes: notes.trim() || null,
      };
      const { error } = await supabase.from('farm_debts').insert([payload]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر إضافة الدين: ${error.message}` });
        return;
      }
      setIsAddOpen(false);
      setDebtorName('');
      setCreditorName('');
      setAmount('0');
      setDueDate('');
      setCollateralType('');
      setCollateralValue('');
      setCollateralDescription('');
      setNotes('');
      setMessage({ type: 'success', text: '✅ تمت إضافة الدين بنجاح' });
      await loadDebts();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء الحفظ' });
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    const payVal = Math.max(0, Number(paymentAmount) || 0);
    if (payVal <= 0) {
      setMessage({ type: 'error', text: 'يرجى إدخال مبلغ سداد أكبر من صفر' });
      return;
    }
    const totalYer = Number(paymentTarget.amount_yer) || 0;
    const newPaid = Math.min(totalYer, (Number(paymentTarget.paid_amount) || 0) + payVal);
    const newRemaining = Math.max(0, totalYer - newPaid);
    const guard = validateQatNumericFields([
      { label: 'مبلغ السداد', value: payVal },
      { label: 'إجمالي المسدد', value: newPaid },
      { label: 'المتبقي', value: newRemaining },
    ]);
    if (!guard.ok) {
      setMessage({ type: 'error', text: guard.error });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const newStatus = newRemaining <= 0 ? 'paid' : 'partial';

      const { error } = await supabase
        .from('farm_debts')
        .update({
          paid_amount: newPaid,
          remaining: newRemaining,
          status: newStatus,
        })
        .eq('id', paymentTarget.id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());

      if (error) {
        setMessage({ type: 'error', text: `تعذر تسجيل السداد: ${error.message}` });
        return;
      }
      setPaymentTarget(null);
      setPaymentAmount('');
      setMessage({ type: 'success', text: '✅ تم تسجيل السداد وتحديث حالة الدين' });
      await loadDebts();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء السداد' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="p-4 sm:p-6 pb-20 max-w-7xl mx-auto space-y-5 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      {/* Header */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-[#C9A227]">💰 إدارة الديون والرهونات</h2>
          <p className="text-xs text-slate-300 mt-1">
            متابعة السلف والآجل والرهونات وديون العمالة وتسجيل السدادات
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer"
          >
            💰 إضافة دين
          </button>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-200 text-xs font-bold cursor-pointer"
            >
              رجوع
            </button>
          )}
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي الدين</div>
          <div className="text-xl font-black font-mono text-[#C9A227] mt-1">
            {summary.total.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-rose-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">المتبقي</div>
          <div className="text-xl font-black font-mono text-rose-300 mt-1">
            {summary.remaining.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-emerald-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">المسدد</div>
          <div className="text-xl font-black font-mono text-emerald-300 mt-1">
            {summary.paid.toLocaleString()} ر.ي
          </div>
        </div>
      </div>

      {/* Bar chart by creditor_type */}
      {chartByCreditorType.length > 0 && (
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-black text-[#C9A227]">توزيع الديون حسب نوع الدائن</h3>
          <div className="space-y-2.5">
            {chartByCreditorType.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">{item.label}</span>
                  <span className="font-mono text-rose-300">
                    {item.value.toLocaleString()} ر.ي
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-[#0A192F] overflow-hidden border border-[#1E3A5F]">
                  <div
                    className="h-full bg-gradient-to-l from-rose-500 to-[#C9A227] rounded-full"
                    style={{ width: `${Math.max(4, item.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {message && (
        <div
          className={`fixed bottom-5 left-5 z-[9999] max-w-md shadow-2xl px-4 py-3 rounded-xl text-xs font-bold border flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/60 text-emerald-200'
              : 'bg-rose-950/95 border-rose-500/60 text-rose-200'
          }`}
        >
          <span>{message.text}</span>
          <button
            type="button"
            onClick={() => setMessage(null)}
            className="text-slate-300 hover:text-white mr-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setStatusFilter(f.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
              statusFilter === f.key
                ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                : 'bg-[#112240] text-slate-300 border-[#1E3A5F] hover:border-[#C9A227]/50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl overflow-x-auto shadow-lg">
        <table className="w-full text-right text-xs min-w-[820px]">
          <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A5F]">
            <tr>
              <th className="py-3 px-4 font-bold">المدين</th>
              <th className="py-3 px-4 font-bold">الدائن</th>
              <th className="py-3 px-4 font-bold">نوع الدائن</th>
              <th className="py-3 px-4 font-bold">نوع الدين</th>
              <th className="py-3 px-4 font-bold">المبلغ (ر.ي)</th>
              <th className="py-3 px-4 font-bold">المتبقي</th>
              <th className="py-3 px-4 font-bold">الاستحقاق</th>
              <th className="py-3 px-4 font-bold">الحالة</th>
              <th className="py-3 px-4 font-bold text-center">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A5F]/60">
            {loading ? (
              <tr>
                <td colSpan={9} className="text-center py-8 text-slate-400">
                  ⏳ جاري التحميل...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-8 text-slate-400">
                  لا توجد ديون مسجلة مطابقة.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#162D50]/60">
                  <td className="py-3 px-4 font-bold text-white">{row.debtor_name}</td>
                  <td className="py-3 px-4 text-slate-200">{row.creditor_name}</td>
                  <td className="py-3 px-4 text-slate-300">{row.creditor_type}</td>
                  <td className="py-3 px-4 text-slate-300">{row.debt_type}</td>
                  <td className="py-3 px-4 font-mono text-[#C9A227]">
                    {(Number(row.amount_yer) || 0).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono text-rose-300">
                    {(Number(row.remaining) || 0).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-300">
                    {row.due_date || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        STATUS_BADGES[String(row.status || '').toLowerCase()] ||
                        STATUS_BADGES.open
                      }`}
                    >
                      {STATUS_LABELS[String(row.status || '').toLowerCase()] || row.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {String(row.status || '').toLowerCase() !== 'paid' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentTarget(row);
                          setPaymentAmount(String(row.remaining || 0));
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold cursor-pointer"
                      >
                        تسجيل سداد
                      </button>
                    ) : (
                      <span className="text-emerald-400 text-[11px] font-bold">مكتمل</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Debt WindowModal */}
      <WindowModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="💰 إضافة دين جديد"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddDebt} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم المدين *</label>
              <input
                type="text"
                required
                value={debtorName}
                onChange={(e) => setDebtorName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم الدائن *</label>
              <input
                type="text"
                required
                value={creditorName}
                onChange={(e) => setCreditorName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">نوع الدائن</label>
              <select
                value={creditorType}
                onChange={(e) => setCreditorType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.creditorTypes.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">نوع الدين</label>
              <select
                value={debtType}
                onChange={(e) => setDebtType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.debtTypes.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">المبلغ</label>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">العملة</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.nameAr} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">سعر الصرف</label>
              <input
                type="number"
                step="0.01"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">تاريخ الاستحقاق</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
          </div>

          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg p-3 flex items-center justify-between font-mono">
            <span className="text-slate-300">المعادل بالريال اليمني:</span>
            <span className="text-[#C9A227] font-black">
              {computedAmountYer.toLocaleString()} ر.ي
            </span>
          </div>

          {/* Collateral (Optional) */}
          <div className="border-t border-[#1E3A5F] pt-3 space-y-2">
            <div className="text-[11px] font-bold text-[#C9A227]">بيانات الرهن (اختياري)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-300 mb-1">نوع الرهن</label>
                <select
                  value={collateralType}
                  onChange={(e) => setCollateralType(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                >
                  <option value="">بدون رهن</option>
                  {COLLATERAL_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">قيمة الرهن</label>
                <input
                  type="number"
                  step="0.01"
                  value={collateralValue}
                  onChange={(e) => setCollateralValue(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">وصف الرهن</label>
              <input
                type="text"
                value={collateralDescription}
                onChange={(e) => setCollateralDescription(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-300 mb-1">ملاحظات</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAddOpen(false)}
              className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-300 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ الدين'}
            </button>
          </div>
        </form>
      </WindowModal>

      {/* Record Payment WindowModal */}
      <WindowModal
        isOpen={Boolean(paymentTarget)}
        onClose={() => setPaymentTarget(null)}
        title={`تسجيل سداد: ${paymentTarget?.creditor_name || ''}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg p-3 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">إجمالي الدين:</span>
              <span className="font-mono text-white">
                {(Number(paymentTarget?.amount_yer) || 0).toLocaleString()} ر.ي
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">المسدد سابقاً:</span>
              <span className="font-mono text-emerald-300">
                {(Number(paymentTarget?.paid_amount) || 0).toLocaleString()} ر.ي
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">المتبقي الحالي:</span>
              <span className="font-mono text-rose-300">
                {(Number(paymentTarget?.remaining) || 0).toLocaleString()} ر.ي
              </span>
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">مبلغ السداد (ر.ي)</label>
            <input
              type="number"
              step="0.01"
              required
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPaymentTarget(null)}
              className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-300 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'جاري التحديث...' : 'اعتماد السداد'}
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default FarmDebtsView;
