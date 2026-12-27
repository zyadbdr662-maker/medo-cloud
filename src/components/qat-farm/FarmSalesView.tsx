import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { QAT_FARMING_CONFIG } from '../../config/qatFarmingConfig';
import { WindowModal } from '../ui/WindowModal';
import { validateQatNumericFields } from '../../utils/qatNumericGuard';

export interface FarmSalesViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

interface FarmSaleRow {
  id: string;
  sale_date: string;
  sale_channel: string;
  destination?: string | null;
  cycle_type?: string | null;
  grade?: string | null;
  quantity: number;
  unit_type: string;
  quantity_qarf?: number | null;
  price_per_unit: number;
  currency?: string;
  exchange_rate?: number;
  total_amount: number;
  total_yer: number;
  customer_name?: string | null;
  payment_type: string;
  cost_basis?: number;
  profit?: number;
}

const SALE_UNITS = ['قرف', 'ربطة', 'كيس', 'حزمة', 'كرتون'];
const todayIso = () => new Date().toISOString().slice(0, 10);

export const FarmSalesView: React.FC<FarmSalesViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [rows, setRows] = useState<FarmSaleRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [channelFilter, setChannelFilter] = useState<string>('الكل');
  const [destSearch, setDestSearch] = useState<string>('');
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add Sale state
  const [saleDate, setSaleDate] = useState<string>(todayIso());
  const [saleChannel, setSaleChannel] = useState<string>(QAT_FARMING_CONFIG.saleChannels[0]);
  const [destination, setDestination] = useState<string>('');
  const [cycleType, setCycleType] = useState<string>(QAT_FARMING_CONFIG.cycleTypes[0]);
  const [grade, setGrade] = useState<string>('A');
  const [quantity, setQuantity] = useState<string>('1');
  const [unitType, setUnitType] = useState<string>('قرف');
  const [pricePerUnit, setPricePerUnit] = useState<string>('0');
  const [currency, setCurrency] = useState<string>('YER');
  const [exchangeRate, setExchangeRate] = useState<string>('1');
  const [customerName, setCustomerName] = useState<string>('');
  const [paymentType, setPaymentType] = useState<string>('نقد');
  const [costBasis, setCostBasis] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');

  const qtyNum = Number(quantity) || 0;
  const totalAmount = qtyNum * (Number(pricePerUnit) || 0);
  const totalYer = totalAmount * (Number(exchangeRate) || 1);
  const profit = totalYer - (Number(costBasis) || 0);
  const quantityQarf =
    unitType === 'قرف' ? qtyNum : unitType === 'ربطة' ? qtyNum / 8 : null;

  const loadSales = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('farm_sales')
        .select('*')
        .eq('tenant_slug', cleanSlug)
        .order('sale_date', { ascending: false });
      if (error) {
        setMessage({ type: 'error', text: `تعذر جلب المبيعات: ${error.message}` });
        setRows([]);
      } else {
        setRows((data || []) as FarmSaleRow[]);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      const matchChannel =
        channelFilter === 'الكل' || r.sale_channel === channelFilter;
      const matchDest =
        !destSearch.trim() ||
        String(r.destination || '')
          .toLowerCase()
          .includes(destSearch.trim().toLowerCase());
      return matchChannel && matchDest;
    });
  }, [rows, channelFilter, destSearch]);

  const summary = useMemo(() => {
    const totalSales = rows.reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    const totalProfit = rows.reduce((s, r) => s + (Number(r.profit) || 0), 0);
    const localTotal = rows
      .filter((r) => r.sale_channel === 'محلي')
      .reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    const exportTotal = rows
      .filter((r) => r.sale_channel === 'تصدير')
      .reduce((s, r) => s + (Number(r.total_yer) || 0), 0);
    return { totalSales, totalProfit, localTotal, exportTotal };
  }, [rows]);

  const handleAddSale = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(pricePerUnit) || 0;
    const rateNum = Number(exchangeRate) || 1;
    const costNum = Number(costBasis) || 0;
    const guard = validateQatNumericFields([
      { label: 'الكمية', value: qtyNum },
      { label: 'الكمية بالقرف', value: quantityQarf },
      { label: 'سعر الوحدة', value: priceNum },
      { label: 'سعر الصرف', value: rateNum },
      { label: 'الإجمالي', value: totalAmount },
      { label: 'الإجمالي بالريال اليمني', value: totalYer },
      { label: 'التكلفة', value: costNum },
      { label: 'صافي الربح', value: profit, allowNegative: true },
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
        sale_date: saleDate || todayIso(),
        sale_channel: saleChannel,
        destination: destination.trim() || null,
        cycle_type: cycleType,
        grade,
        quantity: qtyNum,
        unit_type: unitType,
        quantity_qarf: quantityQarf,
        price_per_unit: priceNum,
        currency,
        exchange_rate: rateNum,
        total_amount: totalAmount,
        total_yer: totalYer,
        customer_name: customerName.trim() || null,
        payment_type: paymentType,
        cost_basis: costNum,
        profit,
        notes: notes.trim() || null,
      };
      const { error } = await supabase.from('farm_sales').insert([payload]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر تسجيل البيع: ${error.message}` });
        return;
      }
      setIsAddOpen(false);
      setDestination('');
      setQuantity('1');
      setPricePerUnit('0');
      setCostBasis('0');
      setCustomerName('');
      setNotes('');
      setMessage({ type: 'success', text: '✅ تم تسجيل عملية البيع بنجاح' });
      await loadSales();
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
      <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-[#C9A227]">💵 المبيعات المحلية والتصدير</h2>
          <p className="text-xs text-slate-300 mt-1">
            متابعة المبيعات وتحويل القرف/الربط وحساب صافي الربح تلقائياً
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer"
          >
            💵 تسجيل بيع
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

      {/* Price Reminder Card */}
      <div className="bg-[#112240] border border-[#C9A227]/60 rounded-xl p-4 text-xs sm:text-sm font-bold text-[#C9A227] flex items-center gap-2">
        <span>💡</span>
        <span>القرف = 8 ربط | سعر القرف: 300–600 ريال سعودي (حسب المنطقة والموسم)</span>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي المبيعات</div>
          <div className="text-xl font-black font-mono text-[#C9A227] mt-1">
            {summary.totalSales.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-emerald-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي الأرباح</div>
          <div className="text-xl font-black font-mono text-emerald-300 mt-1">
            {summary.totalProfit.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-sky-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">المبيعات المحلية</div>
          <div className="text-xl font-black font-mono text-sky-300 mt-1">
            {summary.localTotal.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-purple-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">مبيعات التصدير</div>
          <div className="text-xl font-black font-mono text-purple-300 mt-1">
            {summary.exportTotal.toLocaleString()} ر.ي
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {['الكل', 'محلي', 'تصدير'].map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                channelFilter === ch
                  ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                  : 'bg-[#112240] text-slate-300 border-[#1E3A5F]'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>
        <input
          type="text"
          value={destSearch}
          onChange={(e) => setDestSearch(e.target.value)}
          placeholder="فلترة حسب الوجهة (صنعاء، ذمار، جيزان...)"
          className="bg-[#112240] border border-[#1E3A5F] rounded-lg px-3 py-1.5 text-xs text-white w-64"
        />
      </div>

      {/* Table */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl overflow-x-auto shadow-lg">
        <table className="w-full text-right text-xs min-w-[820px]">
          <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A5F]">
            <tr>
              <th className="py-3 px-4 font-bold">التاريخ</th>
              <th className="py-3 px-4 font-bold">القناة</th>
              <th className="py-3 px-4 font-bold">الوجهة</th>
              <th className="py-3 px-4 font-bold">النوع</th>
              <th className="py-3 px-4 font-bold">الدرجة</th>
              <th className="py-3 px-4 font-bold">الكمية</th>
              <th className="py-3 px-4 font-bold">الوحدة</th>
              <th className="py-3 px-4 font-bold">الإجمالي (ر.ي)</th>
              <th className="py-3 px-4 font-bold">الربح</th>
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
                  لا توجد مبيعات مطابقة.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#162D50]/60">
                  <td className="py-3 px-4 font-mono text-slate-300">{row.sale_date}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                        row.sale_channel === 'تصدير'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                          : 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                      }`}
                    >
                      {row.sale_channel}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-white font-bold">{row.destination || '—'}</td>
                  <td className="py-3 px-4 text-slate-200">{row.cycle_type || '—'}</td>
                  <td className="py-3 px-4 font-mono text-[#C9A227]">{row.grade || '—'}</td>
                  <td className="py-3 px-4 font-mono text-white">
                    {row.quantity}
                    {row.quantity_qarf ? (
                      <span className="text-[10px] text-slate-400 mr-1">
                        ({Number(row.quantity_qarf).toFixed(2)} قرف)
                      </span>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 text-slate-300">{row.unit_type}</td>
                  <td className="py-3 px-4 font-mono text-[#C9A227]">
                    {(Number(row.total_yer) || 0).toLocaleString()}
                  </td>
                  <td
                    className={`py-3 px-4 font-mono font-bold ${
                      (Number(row.profit) || 0) >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {(Number(row.profit) || 0).toLocaleString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Sale WindowModal */}
      <WindowModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="💵 تسجيل عملية بيع"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddSale} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">التاريخ</label>
              <input
                type="date"
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">قناة البيع</label>
              <select
                value={saleChannel}
                onChange={(e) => setSaleChannel(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.saleChannels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الوجهة</label>
              <input
                type="text"
                placeholder="صنعاء / ذمار / جيزان / نجران / عسير..."
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم العميل</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">نوع الدورة</label>
              <select
                value={cycleType}
                onChange={(e) => setCycleType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.cycleTypes.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الدرجة</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.grades.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الكمية</label>
              <input
                type="number"
                step="0.5"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الوحدة</label>
              <select
                value={unitType}
                onChange={(e) => setUnitType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {SALE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">سعر الوحدة</label>
              <input
                type="number"
                step="0.01"
                value={pricePerUnit}
                onChange={(e) => setPricePerUnit(e.target.value)}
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
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-300 mb-1">التكلفة الأساسية (ر.ي)</label>
              <input
                type="number"
                step="0.01"
                value={costBasis}
                onChange={(e) => setCostBasis(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
          </div>

          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg p-3 space-y-1 font-mono">
            <div className="flex justify-between">
              <span className="text-slate-300">الإجمالي:</span>
              <span className="text-white">
                {totalAmount.toLocaleString()} {currency} = {totalYer.toLocaleString()} ر.ي
              </span>
            </div>
            {quantityQarf !== null && (
              <div className="flex justify-between">
                <span className="text-slate-300">معادل القرف:</span>
                <span className="text-sky-300">{quantityQarf.toFixed(2)} قرف</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-300">صافي الربح:</span>
              <span
                className={profit >= 0 ? 'text-emerald-300 font-black' : 'text-rose-300 font-black'}
              >
                {profit.toLocaleString()} ر.ي
              </span>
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
              {saving ? 'جاري الحفظ...' : 'حفظ البيع'}
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default FarmSalesView;
