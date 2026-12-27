import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { QAT_FARMING_CONFIG } from '../../config/qatFarmingConfig';
import { WindowModal } from '../ui/WindowModal';
import { validateQatNumericFields } from '../../utils/qatNumericGuard';

export interface FarmInputsViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

interface FarmInputRow {
  id: string;
  purchase_date: string;
  input_type: string;
  product_name: string;
  supplier_name?: string | null;
  supplier_type?: string | null;
  quantity: number;
  unit?: string | null;
  unit_price: number;
  total_amount: number;
  total_yer: number;
  payment_type: string;
  cycle_id?: string | null;
}

interface CycleOption {
  id: string;
  plot_name: string;
  cycle_type: string;
}

const INPUT_BADGES: Record<string, string> = {
  سماد: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  مبيد: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  مرشة: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  محمية: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  بذور: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  شتلات: 'bg-teal-500/20 text-teal-300 border-teal-500/40',
};

const SUPPLIER_TYPES = [
  'محل أغذية',
  'محل مبيدات',
  'محل أسمدة',
  'مقطورة',
  'عامل',
  'تاجر',
  'أخرى',
];

const FILTERS = ['الكل', 'سماد', 'مبيد', 'مرشة', 'محمية'];
const todayIso = () => new Date().toISOString().slice(0, 10);

export const FarmInputsView: React.FC<FarmInputsViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [rows, setRows] = useState<FarmInputRow[]>([]);
  const [cycles, setCycles] = useState<CycleOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [typeFilter, setTypeFilter] = useState<string>('الكل');
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [purchaseDate, setPurchaseDate] = useState<string>(todayIso());
  const [inputType, setInputType] = useState<string>(QAT_FARMING_CONFIG.inputTypes[0]);
  const [productName, setProductName] = useState<string>('');
  const [supplierName, setSupplierName] = useState<string>('');
  const [supplierType, setSupplierType] = useState<string>(SUPPLIER_TYPES[2]);
  const [quantity, setQuantity] = useState<string>('1');
  const [unit, setUnit] = useState<string>('كيس');
  const [unitPrice, setUnitPrice] = useState<string>('0');
  const [currency, setCurrency] = useState<string>('YER');
  const [exchangeRate, setExchangeRate] = useState<string>('1');
  const [paymentType, setPaymentType] = useState<string>('نقد');
  const [cycleId, setCycleId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const totalAmount = (Number(quantity) || 0) * (Number(unitPrice) || 0);
  const totalYer = totalAmount * (Number(exchangeRate) || 1);

  const loadData = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [inputsRes, cyclesRes] = await Promise.all([
        supabase
          .from('farm_inputs')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .order('purchase_date', { ascending: false }),
        supabase
          .from('farm_cycles')
          .select('id, plot_name, cycle_type')
          .eq('tenant_slug', cleanSlug),
      ]);
      if (inputsRes.error) {
        setMessage({ type: 'error', text: `تعذر جلب المدخلات: ${inputsRes.error.message}` });
      } else {
        setRows((inputsRes.data || []) as FarmInputRow[]);
      }
      setCycles((cyclesRes.data || []) as CycleOption[]);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRows = useMemo(() => {
    if (typeFilter === 'الكل') return rows;
    return rows.filter((r) => r.input_type === typeFilter);
  }, [rows, typeFilter]);

  const summary = useMemo(() => {
    const total = rows.reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    const credit = rows
      .filter((r) => r.payment_type === 'آجل')
      .reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    const mortgaged = rows
      .filter((r) => r.payment_type === 'رهن')
      .reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    return { total, credit, mortgaged };
  }, [rows]);

  const handleAddInput = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      setMessage({ type: 'error', text: 'يرجى إدخال اسم المنتج' });
      return;
    }
    const qtyNum = Number(quantity) || 0;
    const unitPriceNum = Number(unitPrice) || 0;
    const rateNum = Number(exchangeRate) || 1;
    const guard = validateQatNumericFields([
      { label: 'الكمية', value: qtyNum },
      { label: 'سعر الوحدة', value: unitPriceNum },
      { label: 'الإجمالي', value: totalAmount },
      { label: 'سعر الصرف', value: rateNum },
      { label: 'الإجمالي بالريال اليمني', value: totalYer },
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
        purchase_date: purchaseDate || todayIso(),
        input_type: inputType,
        product_name: productName.trim(),
        supplier_name: supplierName.trim() || null,
        supplier_type: supplierType,
        quantity: qtyNum,
        unit: unit.trim() || null,
        unit_price: unitPriceNum,
        total_amount: totalAmount,
        currency,
        exchange_rate: rateNum,
        total_yer: totalYer,
        payment_type: paymentType,
        cycle_id: cycleId || null,
        notes: notes.trim() || null,
      };
      const { error } = await supabase.from('farm_inputs').insert([payload]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر إضافة المدخل: ${error.message}` });
        return;
      }
      setIsAddOpen(false);
      setProductName('');
      setSupplierName('');
      setQuantity('1');
      setUnitPrice('0');
      setCycleId('');
      setNotes('');
      setMessage({ type: 'success', text: '✅ تم تسجيل المدخل الزراعي بنجاح' });
      await loadData();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء الحفظ' });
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
      <div className="bg-[#112240] border border-teal-500/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-teal-300">🌱 المدخلات الزراعية</h2>
          <p className="text-xs text-slate-300 mt-1">
            متابعة الأسمدة والمبيدات والمرشات والمحميات والبذور والشتلات
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer"
          >
            🌱 إضافة مدخل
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
        <div className="bg-[#112240] border border-teal-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي المدخلات</div>
          <div className="text-xl font-black font-mono text-teal-300 mt-1">
            {summary.total.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-rose-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي الآجل</div>
          <div className="text-xl font-black font-mono text-rose-300 mt-1">
            {summary.credit.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-purple-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي المرتهن</div>
          <div className="text-xl font-black font-mono text-purple-300 mt-1">
            {summary.mortgaged.toLocaleString()} ر.ي
          </div>
        </div>
      </div>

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
            key={f}
            type="button"
            onClick={() => setTypeFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
              typeFilter === f
                ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                : 'bg-[#112240] text-slate-300 border-[#1E3A5F] hover:border-[#C9A227]/50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl overflow-x-auto shadow-lg">
        <table className="w-full text-right text-xs min-w-[740px]">
          <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A5F]">
            <tr>
              <th className="py-3 px-4 font-bold">النوع</th>
              <th className="py-3 px-4 font-bold">المنتج</th>
              <th className="py-3 px-4 font-bold">المورد</th>
              <th className="py-3 px-4 font-bold">نوع المورد</th>
              <th className="py-3 px-4 font-bold">الكمية</th>
              <th className="py-3 px-4 font-bold">الإجمالي (ر.ي)</th>
              <th className="py-3 px-4 font-bold">طريقة الدفع</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A5F]/60">
            {loading ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-slate-400">
                  ⏳ جاري التحميل...
                </td>
              </tr>
            ) : filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-8 text-slate-400">
                  لا توجد مدخلات مطابقة.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#162D50]/60">
                  <td className="py-3 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        INPUT_BADGES[row.input_type] ||
                        'bg-slate-600/20 text-slate-200 border-slate-500/40'
                      }`}
                    >
                      {row.input_type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-bold text-white">{row.product_name}</td>
                  <td className="py-3 px-4 text-slate-200">{row.supplier_name || '—'}</td>
                  <td className="py-3 px-4 text-slate-300">{row.supplier_type || '—'}</td>
                  <td className="py-3 px-4 font-mono text-white">
                    {row.quantity} {row.unit || ''}
                  </td>
                  <td className="py-3 px-4 font-mono text-[#C9A227]">
                    {(Number(row.total_yer) || 0).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        row.payment_type === 'رهن'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                          : row.payment_type === 'آجل'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {row.payment_type}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Input WindowModal */}
      <WindowModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="🌱 إضافة مدخل زراعي"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddInput} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">التاريخ</label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">نوع المدخل</label>
              <select
                value={inputType}
                onChange={(e) => setInputType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.inputTypes.map((it) => (
                  <option key={it} value={it}>
                    {it}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-300 mb-1">اسم المنتج *</label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم المورد</label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">نوع المورد</label>
              <select
                value={supplierType}
                onChange={(e) => setSupplierType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {SUPPLIER_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الكمية</label>
              <input
                type="number"
                step="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الوحدة</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">سعر الوحدة</label>
              <input
                type="number"
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">طريقة الدفع</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                <option value="نقد">نقد</option>
                <option value="آجل">آجل</option>
                <option value="رهن">رهن</option>
              </select>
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
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">
              ربط بدورة زراعية (اختياري)
            </label>
            <select
              value={cycleId}
              onChange={(e) => setCycleId(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
            >
              <option value="">بدون ربط</option>
              {cycles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.plot_name} — {c.cycle_type}
                </option>
              ))}
            </select>
          </div>
          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg p-3 flex items-center justify-between font-mono">
            <span className="text-slate-300">
              الإجمالي: <strong className="text-white">{totalAmount.toLocaleString()}</strong> {currency}
            </span>
            <span className="text-[#C9A227] font-black">= {totalYer.toLocaleString()} ر.ي</span>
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
              {saving ? 'جاري الحفظ...' : 'حفظ المدخل'}
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default FarmInputsView;
