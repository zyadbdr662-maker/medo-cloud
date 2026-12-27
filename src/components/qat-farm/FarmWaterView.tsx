import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { QAT_FARMING_CONFIG } from '../../config/qatFarmingConfig';
import { WindowModal } from '../ui/WindowModal';
import { validateQatNumericFields } from '../../utils/qatNumericGuard';

export interface FarmWaterViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

interface FarmWaterRow {
  id: string;
  purchase_date: string;
  source_type: string;
  supplier_name?: string | null;
  quantity_tank: number;
  unit_price: number;
  total_amount: number;
  currency?: string;
  exchange_rate?: number;
  total_yer: number;
  diesel_cost?: number;
  irrigation_method?: string;
  payment_type: string;
  cycle_id?: string | null;
}

interface CycleOption {
  id: string;
  plot_name: string;
  cycle_type: string;
}

const IRRIGATION_METHODS = ['ديزل', 'شمسي', 'أمطار', 'مختلط'];
const todayIso = () => new Date().toISOString().slice(0, 10);

export const FarmWaterView: React.FC<FarmWaterViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [rows, setRows] = useState<FarmWaterRow[]>([]);
  const [cycles, setCycles] = useState<CycleOption[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const [purchaseDate, setPurchaseDate] = useState<string>(todayIso());
  const [sourceType, setSourceType] = useState<string>(QAT_FARMING_CONFIG.waterSources[0]);
  const [supplierName, setSupplierName] = useState<string>('');
  const [quantityTank, setQuantityTank] = useState<string>('1');
  const [unitPrice, setUnitPrice] = useState<string>('0');
  const [currency, setCurrency] = useState<string>('YER');
  const [exchangeRate, setExchangeRate] = useState<string>('1');
  const [dieselCost, setDieselCost] = useState<string>('0');
  const [irrigationMethod, setIrrigationMethod] = useState<string>(IRRIGATION_METHODS[0]);
  const [paymentType, setPaymentType] = useState<string>('نقد');
  const [cycleId, setCycleId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const computedTotalAmount =
    (Number(quantityTank) || 0) * (Number(unitPrice) || 0);
  const computedTotalYer =
    computedTotalAmount * (Number(exchangeRate) || 1);

  const loadData = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [waterRes, cyclesRes] = await Promise.all([
        supabase
          .from('farm_water')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .order('purchase_date', { ascending: false }),
        supabase
          .from('farm_cycles')
          .select('id, plot_name, cycle_type')
          .eq('tenant_slug', cleanSlug),
      ]);

      if (waterRes.error) {
        setMessage({ type: 'error', text: `تعذر جلب سجلات المياه: ${waterRes.error.message}` });
      } else {
        setRows((waterRes.data || []) as FarmWaterRow[]);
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

  const summary = useMemo(() => {
    const totalWaterYer = rows.reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    const totalDiesel = rows.reduce((s, r) => s + (Number(r.diesel_cost) || 0), 0);
    const totalTanks = rows.reduce((s, r) => s + (Number(r.quantity_tank) || 0), 0);
    const pendingCredit = rows
      .filter((r) => r.payment_type === 'آجل')
      .reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    return { totalWaterYer, totalDiesel, totalTanks, pendingCredit };
  }, [rows]);

  const chartBySource = useMemo(() => {
    const map = new Map<string, number>();
    QAT_FARMING_CONFIG.waterSources.forEach((src) => map.set(src, 0));
    rows.forEach((r) => {
      const src = r.source_type || 'أخرى';
      map.set(src, (map.get(src) || 0) + (Number(r.total_yer) || 0));
    });
    const entries = Array.from(map.entries());
    const maxVal = Math.max(1, ...entries.map(([, v]) => v));
    return entries.map(([source, value]) => ({
      source,
      value,
      percent: Math.round((value / maxVal) * 100),
    }));
  }, [rows]);

  const handleAddWater = async (e: React.FormEvent) => {
    e.preventDefault();
    const qtyTankNum = Number(quantityTank) || 0;
    const unitPriceNum = Number(unitPrice) || 0;
    const rateNum = Number(exchangeRate) || 1;
    const dieselNum = Number(dieselCost) || 0;
    const guard = validateQatNumericFields([
      { label: 'عدد الوايتات / الكمية', value: qtyTankNum },
      { label: 'سعر الوحدة', value: unitPriceNum },
      { label: 'الإجمالي', value: computedTotalAmount },
      { label: 'سعر الصرف', value: rateNum },
      { label: 'الإجمالي بالريال اليمني', value: computedTotalYer },
      { label: 'تكلفة الديزل', value: dieselNum },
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
        source_type: sourceType,
        supplier_name: supplierName.trim() || null,
        quantity_tank: qtyTankNum,
        unit_price: unitPriceNum,
        total_amount: computedTotalAmount,
        currency,
        exchange_rate: rateNum,
        total_yer: computedTotalYer,
        diesel_cost: dieselNum,
        irrigation_method: irrigationMethod,
        payment_type: paymentType,
        cycle_id: cycleId || null,
        notes: notes.trim() || null,
      };
      const { error } = await supabase.from('farm_water').insert([payload]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر حفظ شراء الماء: ${error.message}` });
        return;
      }
      setIsAddOpen(false);
      setSupplierName('');
      setQuantityTank('1');
      setUnitPrice('0');
      setDieselCost('0');
      setCycleId('');
      setNotes('');
      setMessage({ type: 'success', text: '✅ تم تسجيل شراء الماء بنجاح' });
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
      <div className="bg-[#112240] border border-sky-500/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-sky-300">💧 إدارة المياه</h2>
          <p className="text-xs text-slate-300 mt-1">
            تسجيل مشتريات المياه والديزل وحساب التكلفة بالريال اليمني تلقائياً
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer"
          >
            💧 شراء ماء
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#112240] border border-sky-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي مصروف المياه</div>
          <div className="text-xl font-black font-mono text-sky-300 mt-1">
            {summary.totalWaterYer.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-amber-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">مصروف الديزل</div>
          <div className="text-xl font-black font-mono text-amber-300 mt-1">
            {summary.totalDiesel.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">عدد الصهاريج</div>
          <div className="text-xl font-black font-mono text-[#C9A227] mt-1">
            {summary.totalTanks.toLocaleString()}
          </div>
        </div>
        <div className="bg-[#112240] border border-rose-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي المياه المعلقة (آجل)</div>
          <div className="text-xl font-black font-mono text-rose-300 mt-1">
            {summary.pendingCredit.toLocaleString()} ر.ي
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

      {/* Horizontal Bar Chart by source_type */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-black text-[#C9A227]">توزيع مصروف المياه حسب المصدر</h3>
        <div className="space-y-2.5">
          {chartBySource.map((item) => (
            <div key={item.source} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">{item.source}</span>
                <span className="font-mono text-sky-300">
                  {item.value.toLocaleString()} ر.ي
                </span>
              </div>
              <div className="w-full h-3 rounded-full bg-[#0A192F] overflow-hidden border border-[#1E3A5F]">
                <div
                  className="h-full bg-gradient-to-l from-sky-400 to-[#C9A227] rounded-full transition-all"
                  style={{ width: `${item.value > 0 ? Math.max(4, item.percent) : 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl overflow-x-auto shadow-lg">
        <table className="w-full text-right text-xs min-w-[680px]">
          <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A5F]">
            <tr>
              <th className="py-3 px-4 font-bold">التاريخ</th>
              <th className="py-3 px-4 font-bold">المصدر</th>
              <th className="py-3 px-4 font-bold">عدد الصهاريج</th>
              <th className="py-3 px-4 font-bold">الإجمالي (ر.ي)</th>
              <th className="py-3 px-4 font-bold">طريقة الدفع</th>
              <th className="py-3 px-4 font-bold">طريقة الري</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A5F]/60">
            {loading ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-slate-400">
                  ⏳ جاري التحميل...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-slate-400">
                  لا توجد مشتريات مياه مسجلة.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-[#162D50]/60">
                  <td className="py-3 px-4 font-mono text-slate-200">{row.purchase_date}</td>
                  <td className="py-3 px-4 font-bold text-white">{row.source_type}</td>
                  <td className="py-3 px-4 font-mono text-sky-300">{row.quantity_tank}</td>
                  <td className="py-3 px-4 font-mono text-[#C9A227]">
                    {(Number(row.total_yer) || 0).toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        row.payment_type === 'آجل'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {row.payment_type}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    {row.irrigation_method || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Water WindowModal */}
      <WindowModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="💧 تسجيل شراء ماء"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddWater} className="space-y-3 text-xs">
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
              <label className="block font-bold text-slate-300 mb-1">المصدر</label>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.waterSources.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">المورد</label>
              <input
                type="text"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">طريقة الري</label>
              <select
                value={irrigationMethod}
                onChange={(e) => setIrrigationMethod(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {IRRIGATION_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">عدد الصهاريج</label>
              <input
                type="number"
                step="0.5"
                value={quantityTank}
                onChange={(e) => setQuantityTank(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">سعر الصهريج</label>
              <input
                type="number"
                step="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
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
              <label className="block font-bold text-slate-300 mb-1">تكلفة الديزل</label>
              <input
                type="number"
                step="0.01"
                value={dieselCost}
                onChange={(e) => setDieselCost(e.target.value)}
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
              </select>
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
              الإجمالي: <strong className="text-white">{computedTotalAmount.toLocaleString()}</strong> {currency}
            </span>
            <span className="text-[#C9A227] font-black">
              = {computedTotalYer.toLocaleString()} ر.ي
            </span>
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
              {saving ? 'جاري الحفظ...' : 'حفظ شراء الماء'}
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default FarmWaterView;
