import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { WindowModal } from '../ui/WindowModal';
import { validateQatNumericFields } from '../../utils/qatNumericGuard';

export interface FarmWorkersViewProps {
  activeSlug: string;
  branchId?: string;
  onBack?: () => void;
}

interface FarmWorkerRow {
  id: string;
  name: string;
  phone?: string | null;
  worker_type: string;
  daily_wage: number;
  wage_per_unit: number;
  unit_type: string;
  is_active: boolean;
}

interface FarmWageRow {
  id: string;
  worker_id?: string | null;
  worker_name: string;
  work_date: string;
  work_type: string;
  quantity: number;
  unit_type?: string | null;
  wage_per_unit: number;
  daily_wage: number;
  total_wage: number;
  payment_status: string;
  paid_amount?: number;
  remaining?: number;
}

const WORKER_TYPES = ['قطاف', 'عامل', 'مراقب', 'ناقل', 'أخرى'];
const WORK_TYPES = ['قطف', 'تنظيف', 'ري', 'نقل', 'حراسة'];
const UNIT_TYPES = ['كيس', 'ربطة', 'حزمة', 'قرف'];
const todayIso = () => new Date().toISOString().slice(0, 10);

export const FarmWorkersView: React.FC<FarmWorkersViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<'workers' | 'wages'>('workers');
  const [workers, setWorkers] = useState<FarmWorkerRow[]>([]);
  const [wages, setWages] = useState<FarmWageRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Worker modal
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState<boolean>(false);
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [wName, setWName] = useState<string>('');
  const [wPhone, setWPhone] = useState<string>('');
  const [wType, setWType] = useState<string>(WORKER_TYPES[0]);
  const [wDailyWage, setWDailyWage] = useState<string>('1000');
  const [wWagePerUnit, setWWagePerUnit] = useState<string>('20');
  const [wUnitType, setWUnitType] = useState<string>(UNIT_TYPES[1]);
  const [pendingDeleteWorkerId, setPendingDeleteWorkerId] = useState<string | null>(null);

  // Wage modal
  const [isWageModalOpen, setIsWageModalOpen] = useState<boolean>(false);
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>('');
  const [workDate, setWorkDate] = useState<string>(todayIso());
  const [workType, setWorkType] = useState<string>(WORK_TYPES[0]);
  const [wageMode, setWageMode] = useState<'unit' | 'daily'>('unit');
  const [quantity, setQuantity] = useState<string>('0');
  const [wageUnitType, setWageUnitType] = useState<string>(UNIT_TYPES[1]);
  const [wagePerUnit, setWagePerUnit] = useState<string>('20');
  const [dailyWage, setDailyWage] = useState<string>('1000');
  const [paymentStatus, setPaymentStatus] = useState<string>('مدفوع');
  const [paidAmount, setPaidAmount] = useState<string>('0');
  const [wageNotes, setWageNotes] = useState<string>('');

  const computedTotalWage =
    wageMode === 'daily'
      ? Number(dailyWage) || 0
      : (Number(quantity) || 0) * (Number(wagePerUnit) || 0);

  const loadAll = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [workersRes, wagesRes] = await Promise.all([
        supabase
          .from('farm_workers')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .order('created_at', { ascending: false }),
        supabase
          .from('farm_wages')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .order('work_date', { ascending: false }),
      ]);
      if (workersRes.error) {
        setMessage({ type: 'error', text: `تعذر جلب العمال: ${workersRes.error.message}` });
      } else {
        setWorkers((workersRes.data || []) as FarmWorkerRow[]);
      }
      if (wagesRes.error) {
        setMessage({ type: 'error', text: `تعذر جلب الأجور: ${wagesRes.error.message}` });
      } else {
        setWages((wagesRes.data || []) as FarmWageRow[]);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activeWorkers = useMemo(() => workers.filter((w) => w.is_active !== false), [workers]);

  const wageSummary = useMemo(() => {
    let pending = 0;
    let paid = 0;
    wages.forEach((w) => {
      const total = Number(w.total_wage) || 0;
      if (w.payment_status === 'مدفوع') {
        paid += total;
      } else if (w.payment_status === 'آجل' || w.payment_status === 'جزئي') {
        const rem =
          w.remaining !== undefined && w.remaining !== null
            ? Number(w.remaining)
            : Math.max(0, total - (Number(w.paid_amount) || 0));
        pending += rem;
        paid += Number(w.paid_amount) || 0;
      }
    });
    return { pending, paid };
  }, [wages]);

  const openAddWorker = () => {
    setEditingWorkerId(null);
    setWName('');
    setWPhone('');
    setWType(WORKER_TYPES[0]);
    setWDailyWage('1000');
    setWWagePerUnit('20');
    setWUnitType(UNIT_TYPES[1]);
    setIsWorkerModalOpen(true);
  };

  const openEditWorker = (w: FarmWorkerRow) => {
    setEditingWorkerId(w.id);
    setWName(w.name);
    setWPhone(w.phone || '');
    setWType(w.worker_type || WORKER_TYPES[0]);
    setWDailyWage(String(w.daily_wage ?? 1000));
    setWWagePerUnit(String(w.wage_per_unit ?? 20));
    setWUnitType(w.unit_type || UNIT_TYPES[1]);
    setIsWorkerModalOpen(true);
  };

  const handleSaveWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim()) {
      setMessage({ type: 'error', text: 'يرجى إدخال اسم العامل' });
      return;
    }
    const dailyWageNum = Number(wDailyWage) || 1000;
    const wagePerUnitNum = Number(wWagePerUnit) || 20;
    const guard = validateQatNumericFields([
      { label: 'الأجر اليومي', value: dailyWageNum },
      { label: 'الأجر بالوحدة', value: wagePerUnitNum },
    ]);
    if (!guard.ok) {
      setMessage({ type: 'error', text: guard.error });
      return;
    }
    setSaving(true);
    setMessage(null);
    const cleanSlug = activeSlug.trim().toLowerCase();
    try {
      const payload = {
        tenant_slug: cleanSlug,
        branch_id: branchId || null,
        name: wName.trim(),
        phone: wPhone.trim() || null,
        worker_type: wType,
        daily_wage: dailyWageNum,
        wage_per_unit: wagePerUnitNum,
        unit_type: wUnitType,
        is_active: true,
      };
      const res = editingWorkerId
        ? await supabase
            .from('farm_workers')
            .update(payload)
            .eq('id', editingWorkerId)
            .eq('tenant_slug', cleanSlug)
        : await supabase.from('farm_workers').insert([payload]);

      if (res.error) {
        setMessage({ type: 'error', text: `تعذر حفظ العامل: ${res.error.message}` });
        return;
      }
      setIsWorkerModalOpen(false);
      setMessage({
        type: 'success',
        text: editingWorkerId ? '✅ تم تحديث بيانات العامل' : '✅ تمت إضافة العامل بنجاح',
      });
      await loadAll();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ أثناء الحفظ' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleWorker = async (w: FarmWorkerRow) => {
    setMessage(null);
    try {
      const { error } = await supabase
        .from('farm_workers')
        .update({ is_active: !w.is_active })
        .eq('id', w.id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());
      if (error) {
        setMessage({ type: 'error', text: `تعذر تحديث الحالة: ${error.message}` });
        return;
      }
      await loadAll();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    }
  };

  const handleDeleteWorker = async (id: string) => {
    setMessage(null);
    try {
      const { error } = await supabase
        .from('farm_workers')
        .delete()
        .eq('id', id)
        .eq('tenant_slug', activeSlug.trim().toLowerCase());
      if (error) {
        setMessage({ type: 'error', text: `تعذر حذف العامل: ${error.message}` });
        return;
      }
      setPendingDeleteWorkerId(null);
      setMessage({ type: 'success', text: '✅ تم حذف العامل' });
      await loadAll();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'خطأ غير متوقع' });
    }
  };

  const handleAddWage = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = activeWorkers.find((w) => w.id === selectedWorkerId);
    if (!chosen) {
      setMessage({ type: 'error', text: 'يرجى اختيار عامل نشط' });
      return;
    }
    const qtyNum = wageMode === 'unit' ? Number(quantity) || 0 : 0;
    const wagePerUnitNum = Number(wagePerUnit) || 20;
    const dailyWageNum = Number(dailyWage) || 1000;
    const finalPaid =
      paymentStatus === 'مدفوع'
        ? computedTotalWage
        : paymentStatus === 'آجل'
        ? 0
        : Math.min(computedTotalWage, Math.max(0, Number(paidAmount) || 0));
    const finalRemaining = Math.max(0, computedTotalWage - finalPaid);
    const guard = validateQatNumericFields([
      { label: 'الكمية', value: qtyNum },
      { label: 'الأجر بالوحدة', value: wagePerUnitNum },
      { label: 'الأجر اليومي', value: dailyWageNum },
      { label: 'إجمالي الأجر', value: computedTotalWage },
      { label: 'المدفوع', value: finalPaid },
      { label: 'المتبقي', value: finalRemaining },
    ]);
    if (!guard.ok) {
      setMessage({ type: 'error', text: guard.error });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const { error } = await supabase.from('farm_wages').insert([
        {
          tenant_slug: activeSlug.trim().toLowerCase(),
          worker_id: chosen.id,
          worker_name: chosen.name,
          work_date: workDate || todayIso(),
          work_type: workType,
          quantity: qtyNum,
          unit_type: wageUnitType,
          wage_per_unit: wagePerUnitNum,
          daily_wage: dailyWageNum,
          total_wage: computedTotalWage,
          payment_status: paymentStatus,
          paid_amount: finalPaid,
          remaining: finalRemaining,
          notes: wageNotes.trim() || null,
        },
      ]);
      if (error) {
        setMessage({ type: 'error', text: `تعذر تسجيل الأجر: ${error.message}` });
        return;
      }
      setIsWageModalOpen(false);
      setQuantity('0');
      setPaidAmount('0');
      setWageNotes('');
      setMessage({ type: 'success', text: '✅ تم تسجيل الأجر بنجاح' });
      await loadAll();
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
      <div className="bg-[#112240] border border-amber-500/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-[#C9A227]">👷 العمال والأجور</h2>
          <p className="text-xs text-slate-300 mt-1">
            إدارة فريق العمل واحتساب الأجور اليومية أو بالوحدة
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openAddWorker}
            className="px-4 py-2.5 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-xs cursor-pointer"
          >
            👷 إضافة عامل
          </button>
          <button
            type="button"
            onClick={() => {
              const first = activeWorkers[0];
              setSelectedWorkerId(first?.id || '');
              setWagePerUnit(String(first?.wage_per_unit ?? 20));
              setDailyWage(String(first?.daily_wage ?? 1000));
              setWageUnitType(first?.unit_type || UNIT_TYPES[1]);
              setIsWageModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs cursor-pointer"
          >
            تسجيل أجر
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
        <div className="bg-[#112240] border border-amber-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي أجور معلقة (آجل + جزئي)</div>
          <div className="text-xl font-black font-mono text-amber-300 mt-1">
            {wageSummary.pending.toLocaleString()} ر.ي
          </div>
        </div>
        <div className="bg-[#112240] border border-emerald-500/30 rounded-xl p-4">
          <div className="text-xs text-slate-400">إجمالي مدفوع</div>
          <div className="text-xl font-black font-mono text-emerald-300 mt-1">
            {wageSummary.paid.toLocaleString()} ر.ي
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

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('workers')}
          className={`px-4 py-2 rounded-xl text-xs font-black border cursor-pointer ${
            activeTab === 'workers'
              ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
              : 'bg-[#112240] text-slate-300 border-[#1E3A5F]'
          }`}
        >
          العمال ({workers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('wages')}
          className={`px-4 py-2 rounded-xl text-xs font-black border cursor-pointer ${
            activeTab === 'wages'
              ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
              : 'bg-[#112240] text-slate-300 border-[#1E3A5F]'
          }`}
        >
          الأجور ({wages.length})
        </button>
      </div>

      {/* Workers Table */}
      {activeTab === 'workers' ? (
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl overflow-x-auto shadow-lg">
          <table className="w-full text-right text-xs min-w-[720px]">
            <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A5F]">
              <tr>
                <th className="py-3 px-4 font-bold">الاسم</th>
                <th className="py-3 px-4 font-bold">الهاتف</th>
                <th className="py-3 px-4 font-bold">النوع</th>
                <th className="py-3 px-4 font-bold">الأجر اليومي</th>
                <th className="py-3 px-4 font-bold">أجر الوحدة</th>
                <th className="py-3 px-4 font-bold">الوحدة</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
                <th className="py-3 px-4 font-bold text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400">
                    ⏳ جاري التحميل...
                  </td>
                </tr>
              ) : workers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400">
                    لا يوجد عمال مسجلون.
                  </td>
                </tr>
              ) : (
                workers.map((w) => (
                  <tr key={w.id} className="hover:bg-[#162D50]/60">
                    <td className="py-3 px-4 font-bold text-white">{w.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-300">{w.phone || '—'}</td>
                    <td className="py-3 px-4 text-slate-200">{w.worker_type}</td>
                    <td className="py-3 px-4 font-mono text-[#C9A227]">
                      {(Number(w.daily_wage) || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-mono text-sky-300">
                      {(Number(w.wage_per_unit) || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-slate-300">{w.unit_type}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          w.is_active !== false
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-slate-600/20 text-slate-300 border-slate-500/40'
                        }`}
                      >
                        {w.is_active !== false ? 'نشط' : 'موقوف'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => openEditWorker(w)}
                          className="px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-200 font-bold cursor-pointer"
                        >
                          تعديل
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleWorker(w)}
                          className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold cursor-pointer"
                        >
                          {w.is_active !== false ? 'إيقاف' : 'تفعيل'}
                        </button>
                        {pendingDeleteWorkerId === w.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleDeleteWorker(w.id)}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteWorkerId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-700 text-slate-200 font-bold cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteWorkerId(w.id)}
                            className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold cursor-pointer"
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
      ) : (
        /* Wages Table */
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl overflow-x-auto shadow-lg">
          <table className="w-full text-right text-xs min-w-[700px]">
            <thead className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A5F]">
              <tr>
                <th className="py-3 px-4 font-bold">التاريخ</th>
                <th className="py-3 px-4 font-bold">العامل</th>
                <th className="py-3 px-4 font-bold">نوع العمل</th>
                <th className="py-3 px-4 font-bold">الكمية</th>
                <th className="py-3 px-4 font-bold">الوحدة</th>
                <th className="py-3 px-4 font-bold">إجمالي الأجر</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400">
                    ⏳ جاري التحميل...
                  </td>
                </tr>
              ) : wages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400">
                    لا توجد أجور مسجلة.
                  </td>
                </tr>
              ) : (
                wages.map((w) => (
                  <tr key={w.id} className="hover:bg-[#162D50]/60">
                    <td className="py-3 px-4 font-mono text-slate-300">{w.work_date}</td>
                    <td className="py-3 px-4 font-bold text-white">{w.worker_name}</td>
                    <td className="py-3 px-4 text-slate-200">{w.work_type}</td>
                    <td className="py-3 px-4 font-mono text-sky-300">{w.quantity ?? 0}</td>
                    <td className="py-3 px-4 text-slate-300">{w.unit_type || '—'}</td>
                    <td className="py-3 px-4 font-mono text-[#C9A227]">
                      {(Number(w.total_wage) || 0).toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          w.payment_status === 'مدفوع'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : w.payment_status === 'جزئي'
                            ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                            : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        }`}
                      >
                        {w.payment_status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Worker WindowModal */}
      <WindowModal
        isOpen={isWorkerModalOpen}
        onClose={() => setIsWorkerModalOpen(false)}
        title={editingWorkerId ? 'تعديل بيانات عامل' : '👷 إضافة عامل جديد'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveWorker} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-300 mb-1">الاسم *</label>
            <input
              type="text"
              required
              value={wName}
              onChange={(e) => setWName(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">الهاتف</label>
              <input
                type="text"
                value={wPhone}
                onChange={(e) => setWPhone(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">النوع</label>
              <select
                value={wType}
                onChange={(e) => setWType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {WORKER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">الأجر اليومي</label>
              <input
                type="number"
                value={wDailyWage}
                onChange={(e) => setWDailyWage(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">أجر الوحدة</label>
              <input
                type="number"
                value={wWagePerUnit}
                onChange={(e) => setWWagePerUnit(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">الوحدة الافتراضية</label>
            <select
              value={wUnitType}
              onChange={(e) => setWUnitType(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
            >
              {UNIT_TYPES.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsWorkerModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-300 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ العامل'}
            </button>
          </div>
        </form>
      </WindowModal>

      {/* Wage WindowModal */}
      <WindowModal
        isOpen={isWageModalOpen}
        onClose={() => setIsWageModalOpen(false)}
        title="تسجيل أجر عامل"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddWage} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-300 mb-1">العامل النشط *</label>
              <select
                required
                value={selectedWorkerId}
                onChange={(e) => {
                  setSelectedWorkerId(e.target.value);
                  const found = activeWorkers.find((x) => x.id === e.target.value);
                  if (found) {
                    setWagePerUnit(String(found.wage_per_unit ?? 20));
                    setDailyWage(String(found.daily_wage ?? 1000));
                    setWageUnitType(found.unit_type || UNIT_TYPES[1]);
                  }
                }}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                <option value="">اختر عاملاً</option>
                {activeWorkers.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.worker_type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">التاريخ</label>
              <input
                type="date"
                value={workDate}
                onChange={(e) => setWorkDate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">نوع العمل</label>
              <select
                value={workType}
                onChange={(e) => setWorkType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                {WORK_TYPES.map((wt) => (
                  <option key={wt} value={wt}>
                    {wt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-300 mb-1">طريقة الاحتساب</label>
              <select
                value={wageMode}
                onChange={(e) => setWageMode(e.target.value as 'unit' | 'daily')}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                <option value="unit">بالوحدة (كمية × أجر الوحدة)</option>
                <option value="daily">يومي</option>
              </select>
            </div>
            {wageMode === 'unit' ? (
              <>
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
                    value={wageUnitType}
                    onChange={(e) => setWageUnitType(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
                  >
                    {UNIT_TYPES.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">أجر الوحدة</label>
                  <input
                    type="number"
                    value={wagePerUnit}
                    onChange={(e) => setWagePerUnit(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block font-bold text-slate-300 mb-1">الأجر اليومي</label>
                <input
                  type="number"
                  value={dailyWage}
                  onChange={(e) => setDailyWage(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
            )}
            <div>
              <label className="block font-bold text-slate-300 mb-1">حالة الدفع</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
              >
                <option value="مدفوع">مدفوع</option>
                <option value="آجل">آجل</option>
                <option value="جزئي">جزئي</option>
              </select>
            </div>
            {paymentStatus === 'جزئي' && (
              <div>
                <label className="block font-bold text-slate-300 mb-1">المبلغ المدفوع</label>
                <input
                  type="number"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
            )}
          </div>
          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg p-3 flex items-center justify-between font-mono">
            <span className="text-slate-300">إجمالي الأجر المحسوب:</span>
            <span className="text-[#C9A227] font-black">
              {computedTotalWage.toLocaleString()} ر.ي
            </span>
          </div>
          <div>
            <label className="block font-bold text-slate-300 mb-1">ملاحظات</label>
            <textarea
              rows={2}
              value={wageNotes}
              onChange={(e) => setWageNotes(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-3 py-2 text-white"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsWageModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-300 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0A192F] font-black cursor-pointer disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ الأجر'}
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default FarmWorkersView;
