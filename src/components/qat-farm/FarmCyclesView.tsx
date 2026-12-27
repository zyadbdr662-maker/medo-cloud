import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { QAT_FARMING_CONFIG } from '../../config/qatFarmingConfig';
import { WindowModal } from '../ui/WindowModal';
import { validateQatNumericFields } from '../../utils/qatNumericGuard';

export interface FarmCyclesViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

interface FarmCycleRow {
  id: string;
  farmer_name: string;
  plot_name: string;
  plot_area_libna?: number | null;
  planting_date?: string | null;
  tree_age_years?: number | null;
  cycle_type: string;
  cycle_number?: number | null;
  expected_harvest_date?: string | null;
  actual_harvest_date?: string | null;
  grade?: string | null;
  harvest_quantity?: number | null;
  harvest_unit?: string | null;
  shelf_life_hours?: number | null;
  status: string;
  cost_total?: number | null;
  notes?: string | null;
}

const CYCLE_BADGE_MAP: Record<string, string> = {
  قطف: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  خلعة: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  مجنونة: 'bg-[#C9A227]/20 text-[#C9A227] border-[#C9A227]/50',
  قديمة: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  بللوط: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
};

const STATUS_LABELS: Record<string, string> = {
  planted: 'مزروعة',
  growing: 'نمو',
  ready: 'جاهزة للقطف',
  harvested: 'محصودة',
  sold: 'مباعة',
};

const STATUS_FILTERS = [
  { key: 'all', label: 'الكل' },
  { key: 'growing', label: 'growing' },
  { key: 'ready', label: 'ready' },
  { key: 'harvested', label: 'harvested' },
  { key: 'sold', label: 'sold' },
];

const todayIso = () => new Date().toISOString().slice(0, 10);

export const FarmCyclesView: React.FC<FarmCyclesViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [rows, setRows] = useState<FarmCycleRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Add modal state
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [farmerName, setFarmerName] = useState<string>('');
  const [plotName, setPlotName] = useState<string>('');
  const [plotArea, setPlotArea] = useState<string>('');
  const [plantingDate, setPlantingDate] = useState<string>(todayIso());
  const [cycleType, setCycleType] = useState<string>(QAT_FARMING_CONFIG.cycleTypes[0]);
  const [grade, setGrade] = useState<string>('A');
  const [expectedHarvestDate, setExpectedHarvestDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  // Harvest modal state
  const [harvestTarget, setHarvestTarget] = useState<FarmCycleRow | null>(null);
  const [harvestDate, setHarvestDate] = useState<string>(todayIso());
  const [harvestQuantity, setHarvestQuantity] = useState<string>('');
  const [harvestUnit, setHarvestUnit] = useState<string>(QAT_FARMING_CONFIG.qatUnits[1]);

  // Inline delete confirm state
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const loadCycles = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('farm_cycles')
        .select('*')
        .eq('tenant_slug', cleanSlug)
        .order('created_at', { ascending: false });

      if (error) {
        setMessage({ type: 'error', text: `تعذر جلب الدورات: ${error.message}` });
        setRows([]);
      } else {
        setRows((data || []) as FarmCycleRow[]);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadCycles();
  }, [loadCycles]);

  const filteredRows = useMemo(() => {
    if (statusFilter === 'all') return rows;
    return rows.filter((r) => String(r.status || '').toLowerCase() === statusFilter);
  }, [rows, statusFilter]);

  const summary = useMemo(() => {
    const activeCount = rows.filter((r) =>
      ['planted', 'growing', 'ready'].includes(String(r.status || '').toLowerCase())
    ).length;
    const expectedTotal = rows.reduce(
      (sum, r) => sum + (Number(r.harvest_quantity) || 0),
      0
    );
    return { activeCount, expectedTotal };
  }, [rows]);

  const handleAddCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmerName.trim() || !plotName.trim()) {
      setMessage({ type: 'error', text: 'يرجى إدخال اسم المزارع واسم القطعة' });
      return;
    }
    const areaNum = plotArea ? Number(plotArea) : null;
    const guard = validateQatNumericFields([
      { label: 'المساحة باللبنة', value: areaNum },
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
        farmer_name: farmerName.trim(),
        plot_name: plotName.trim(),
        plot_area_libna: areaNum,
        planting_date: plantingDate || null,
        cycle_type: cycleType,
        grade,
        expected_harvest_date: expectedHarvestDate || null,
        status: 'growing',
        shelf_life_hours: 48,
        notes: notes.trim() || null,
      };
      const { error } = await supabase.from('farm_cycles').insert([payload]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر حفظ الدورة: ${error.message}` });
        return;
      }
      setIsAddOpen(false);
      setFarmerName('');
      setPlotName('');
      setPlotArea('');
      setExpectedHarvestDate('');
      setNotes('');
      setMessage({ type: 'success', text: '✅ تمت إضافة دورة الزراعة بنجاح' });
      await loadCycles();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء الحفظ' });
    } finally {
      setSaving(false);
    }
  };

  const handleRecordHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!harvestTarget) return;
    const harvestQtyNum = Number(harvestQuantity) || 0;
    const guard = validateQatNumericFields([
      { label: 'كمية الحصاد', value: harvestQtyNum },
    ]);
    if (!guard.ok) {
      setMessage({ type: 'error', text: guard.error });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const { error } = await supabase
        .from('farm_cycles')
        .update({
          actual_harvest_date: harvestDate || todayIso(),
          harvest_quantity: harvestQtyNum,
          harvest_unit: harvestUnit,
          status: 'harvested',
        })
        .eq('id', harvestTarget.id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());

      if (error) {
        setMessage({ type: 'error', text: `تعذر تسجيل الحصاد: ${error.message}` });
        return;
      }
      setHarvestTarget(null);
      setHarvestQuantity('');
      setMessage({ type: 'success', text: '✅ تم تسجيل الحصاد وتحديث حالة الدورة' });
      await loadCycles();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء تسجيل الحصاد' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setMessage(null);
    try {
      const { error } = await supabase
        .from('farm_cycles')
        .delete()
        .eq('id', id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());
      if (error) {
        setMessage({ type: 'error', text: `تعذر الحذف: ${error.message}` });
        return;
      }
      setPendingDeleteId(null);
      setMessage({ type: 'success', text: '✅ تم حذف الدورة بنجاح' });
      await loadCycles();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء الحذف' });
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
          <h2 className="text-lg sm:text-xl font-black text-[#C9A227]">🌿 دورات الزراعة</h2>
          <p className="text-xs text-slate-300 mt-1">
            إدارة الدورات الزراعية (قطف / خلعة / مجنونة / قديمة / بللوط) وتسجيل الحصاد
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer"
          >
            🌿 إضافة دورة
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
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-[#112240] border border-emerald-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">عدد الدورات النشطة</div>
          <div className="text-2xl font-black font-mono text-emerald-300 mt-1">
            {summary.activeCount}
          </div>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي الإنتاج المسجل / المتوقع</div>
          <div className="text-2xl font-black font-mono text-[#C9A227] mt-1">
            {summary.expectedTotal.toLocaleString()}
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
        {STATUS_FILTERS.map((f) => (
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
        <table className="w-full text-right text-xs min-w-[720px]">
          <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A5F]">
            <tr>
              <th className="py-3 px-4 font-bold">النوع</th>
              <th className="py-3 px-4 font-bold">القطعة</th>
              <th className="py-3 px-4 font-bold">المزارع</th>
              <th className="py-3 px-4 font-bold">الدرجة</th>
              <th className="py-3 px-4 font-bold">كمية الحصاد</th>
              <th className="py-3 px-4 font-bold">الحالة</th>
              <th className="py-3 px-4 font-bold text-center">إجراءات</th>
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
                  لا توجد دورات زراعية مطابقة.
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr key={row.id} className="hover:bg-[#162D50]/60">
                  <td className="py-3 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        CYCLE_BADGE_MAP[row.cycle_type] ||
                        'bg-slate-600/20 text-slate-200 border-slate-500/40'
                      }`}
                    >
                      {row.cycle_type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-bold text-white">{row.plot_name}</td>
                  <td className="py-3 px-4 text-slate-200">{row.farmer_name}</td>
                  <td className="py-3 px-4 font-mono text-[#C9A227]">{row.grade || '—'}</td>
                  <td className="py-3 px-4 font-mono text-white">
                    {row.harvest_quantity ?? 0} {row.harvest_unit || ''}
                  </td>
                  <td className="py-3 px-4 text-slate-300">
                    {STATUS_LABELS[row.status] || row.status}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setHarvestTarget(row);
                          setHarvestDate(row.actual_harvest_date || todayIso());
                          setHarvestQuantity(String(row.harvest_quantity || ''));
                          setHarvestUnit(
                            row.harvest_unit || QAT_FARMING_CONFIG.qatUnits[1]
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 font-bold cursor-pointer"
                      >
                        تسجيل حصاد
                      </button>
                      {pendingDeleteId === row.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleDelete(row.id)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2 py-1 rounded-lg bg-slate-700 text-slate-200 font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(row.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-bold cursor-pointer"
                        >
                          حذف
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Cycle WindowModal */}
      <WindowModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="🌿 إضافة دورة زراعية جديدة"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddCycle} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم المزارع *</label>
              <input
                type="text"
                required
                value={farmerName}
                onChange={(e) => setFarmerName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">اسم القطعة *</label>
              <input
                type="text"
                required
                value={plotName}
                onChange={(e) => setPlotName(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">المساحة (لبنة)</label>
              <input
                type="number"
                step="0.01"
                value={plotArea}
                onChange={(e) => setPlotArea(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">تاريخ الزراعة</label>
              <input
                type="date"
                value={plantingDate}
                onChange={(e) => setPlantingDate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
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
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">
              تاريخ الحصاد المتوقع
            </label>
            <input
              type="date"
              value={expectedHarvestDate}
              onChange={(e) => setExpectedHarvestDate(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
            />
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
              {saving ? 'جاري الحفظ...' : 'حفظ الدورة'}
            </button>
          </div>
        </form>
      </WindowModal>

      {/* Record Harvest WindowModal */}
      <WindowModal
        isOpen={Boolean(harvestTarget)}
        onClose={() => setHarvestTarget(null)}
        title={`تسجيل حصاد: ${harvestTarget?.plot_name || ''}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRecordHarvest} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">تاريخ الحصاد الفعلي</label>
            <input
              type="date"
              required
              value={harvestDate}
              onChange={(e) => setHarvestDate(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">الكمية المحصودة</label>
              <input
                type="number"
                step="0.01"
                required
                value={harvestQuantity}
                onChange={(e) => setHarvestQuantity(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الوحدة</label>
              <select
                value={harvestUnit}
                onChange={(e) => setHarvestUnit(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {QAT_FARMING_CONFIG.qatUnits.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setHarvestTarget(null)}
              className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-300 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'جاري التحديث...' : 'اعتماد الحصاد'}
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default FarmCyclesView;
