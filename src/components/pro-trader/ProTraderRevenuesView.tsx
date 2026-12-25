import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import {
  PrintPortal,
  PrintableInvoiceTemplate,
  triggerPortalPrint,
} from '../common/PrintPortal';
import {
  ProTraderActionToolbar,
  ProTraderDeleteConfirmBar,
  ProTraderParentModal,
} from './ProTraderActionToolbar';

export interface ProTraderRevenuesViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

interface RevenueFormState {
  title: string;
  category: string;
  amount: string;
  currency: string;
  date: string;
  notes: string;
}

const EMPTY_FORM: RevenueFormState = {
  title: '',
  category: 'إيرادات مبيعات',
  amount: '',
  currency: 'YER_SANAA',
  date: new Date().toISOString().slice(0, 10),
  notes: '',
};

const REVENUE_CATEGORIES = [
  'إيرادات مبيعات',
  'إيرادات خدمات',
  'تحصيلات أخرى',
  'أرباح استثمارية',
  'أخرى',
];

export const ProTraderRevenuesView: React.FC<ProTraderRevenuesViewProps> = ({
  onBack,
  tenantSlug: propSlug,
  branchId: propBranchId,
}) => {
  const [revenues, setRevenues] = useState<any[]>([]);
  const [expensesTotal, setExpensesTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<RevenueFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [isPrintMode, setIsPrintMode] = useState<boolean>(false);

  const tenantSlug = (
    propSlug ||
    (typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('tenant')
      : '') ||
    ''
  )
    .trim()
    .toLowerCase();

  const branchId = (
    propBranchId ||
    (typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('branch')
      : '') ||
    ''
  ).trim();

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrors([]);
    if (!tenantSlug) {
      setErrors(['معرّف المنشأة (tenant_slug) مفقود']);
      setLoading(false);
      return;
    }

    const collectedErrors: string[] = [];
    try {
      const [revRes, expRes] = await Promise.all([
        supabase
          .from('revenues')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('expenses')
          .select('amount')
          .eq('tenant_slug', tenantSlug)
          .limit(500),
      ]);

      if (revRes.error) {
        collectedErrors.push(`الإيرادات (revenues): ${revRes.error.message}`);
        setRevenues([]);
      } else {
        setRevenues(Array.isArray(revRes.data) ? revRes.data : []);
      }

      if (expRes.error) {
        collectedErrors.push(`ملخص المصروفات (expenses): ${expRes.error.message}`);
        setExpensesTotal(0);
      } else {
        const rows = Array.isArray(expRes.data) ? expRes.data : [];
        setExpensesTotal(rows.reduce((sum, r: any) => sum + (Number(r.amount) || 0), 0));
      }

      setErrors(collectedErrors);
    } catch (err: any) {
      setErrors([`خطأ غير متوقع: ${err?.message || 'غير معروف'}`]);
      setRevenues([]);
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredRevenues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return revenues;
    return revenues.filter((row) =>
      `${row.title || ''} ${row.category || ''} ${row.notes || ''} ${row.date || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [revenues, searchQuery]);

  const selectedRevenue = useMemo(
    () => revenues.find((r) => String(r.id) === String(selectedId)) || null,
    [revenues, selectedId]
  );

  const totalRevenues = useMemo(
    () => filteredRevenues.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
    [filteredRevenues]
  );

  const netIncome = totalRevenues - expensesTotal;

  const openAddModal = () => {
    setNotice(null);
    setFormError(null);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      date: new Date().toISOString().slice(0, 10),
    });
    setIsModalOpen(true);
  };

  const openEditModal = () => {
    if (!selectedRevenue) {
      setNotice('يرجى تحديد إيراد للتعديل');
      return;
    }
    setNotice(null);
    setFormError(null);
    setEditingId(String(selectedRevenue.id));
    setForm({
      title: String(selectedRevenue.title || ''),
      category: String(selectedRevenue.category || REVENUE_CATEGORIES[0]),
      amount: String(selectedRevenue.amount ?? ''),
      currency: String(selectedRevenue.currency || 'YER_SANAA'),
      date: String(selectedRevenue.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
      notes: String(selectedRevenue.notes || ''),
    });
    setIsModalOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);
    if (!tenantSlug) {
      setFormError('معرّف المنشأة (tenant_slug) مفقود');
      return;
    }
    const cleanTitle = form.title.trim();
    const numericAmount = Number(form.amount);
    if (!cleanTitle) {
      setFormError('يرجى إدخال عنوان أو وصف الإيراد');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('يرجى إدخال مبلغ صحيح أكبر من صفر');
      return;
    }

    setBusy(true);
    try {
      const payload = {
        tenant_slug: tenantSlug,
        branch_id: branchId || null,
        title: cleanTitle,
        category: form.category || REVENUE_CATEGORIES[0],
        amount: numericAmount,
        currency: form.currency || 'YER_SANAA',
        date: form.date || new Date().toISOString().slice(0, 10),
        notes: form.notes.trim() || null,
      };

      const res = editingId
        ? await supabase
            .from('revenues')
            .update(payload)
            .eq('id', editingId)
            .eq('tenant_slug', tenantSlug)
        : await supabase.from('revenues').insert(payload);

      if (res.error) {
        setFormError(`تعذر حفظ الإيراد: ${res.error.message}`);
        return;
      }

      setNotice(editingId ? 'تم تحديث الإيراد بنجاح' : 'تم إضافة الإيراد بنجاح');
      setIsModalOpen(false);
      setEditingId(null);
      await loadData();
    } catch (err: any) {
      setFormError(`خطأ أثناء الحفظ: ${err?.message || 'غير معروف'}`);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedRevenue || !tenantSlug) return;
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from('revenues')
        .delete()
        .eq('id', selectedRevenue.id)
        .eq('tenant_slug', tenantSlug);

      if (error) {
        setErrors([`تعذر حذف الإيراد: ${error.message}`]);
      } else {
        setNotice(`تم حذف الإيراد: ${selectedRevenue.title || selectedRevenue.id}`);
        setSelectedId(null);
        setConfirmDelete(false);
        await loadData();
      }
    } catch (err: any) {
      setErrors([`خطأ أثناء الحذف: ${err?.message || 'غير معروف'}`]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="p-4 pb-20 min-h-screen bg-[#0A192F] text-white font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <div className="flex items-center justify-between gap-3 mb-4 sticky top-0 bg-[#0A192F] py-2 z-10 border-b border-[#C9A227]/25">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onBack()}
            className="px-3 py-2 bg-[#C9A227] text-[#0A192F] rounded-lg font-bold text-xs sm:text-sm hover:bg-yellow-500 cursor-pointer"
          >
            ← رجوع
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#C9A227]">
              📈 الإيرادات والمصروفات والصافي
            </h1>
            <p className="text-[10px] text-slate-400">
              شاشة مستقلة لإدارة الإيرادات ومقارنة الصافي
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="px-3 py-2 bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] rounded-lg text-xs font-bold cursor-pointer"
        >
          تحديث
        </button>
      </div>

      <ProTraderActionToolbar
        onAdd={() => openAddModal()}
        onEdit={() => openEditModal()}
        onPrint={() => triggerPortalPrint(setIsPrintMode)}
        onDelete={() => {
          if (!selectedRevenue) {
            setNotice('يرجى تحديد إيراد للحذف');
            return;
          }
          setConfirmDelete(true);
        }}
        hasSelection={Boolean(selectedRevenue)}
        busy={busy}
      />

      {confirmDelete && selectedRevenue && (
        <ProTraderDeleteConfirmBar
          label={String(selectedRevenue.title || selectedRevenue.id)}
          busy={busy}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setConfirmDelete(false)}
        />
      )}

      {notice && (
        <div className="mb-3 bg-[#112240] border border-[#C9A227]/60 rounded-xl p-2.5 text-xs text-[#C9A227] font-semibold">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="bg-[#112240] border border-emerald-400/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي الإيرادات</p>
          <p className="text-xl font-bold text-emerald-300 tabular-nums">
            {totalRevenues.toLocaleString('en-US')}
          </p>
        </div>
        <div className="bg-[#112240] border border-rose-400/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي المصروفات</p>
          <p className="text-xl font-bold text-rose-300 tabular-nums">
            {expensesTotal.toLocaleString('en-US')}
          </p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-3">
          <p className="text-xs text-slate-300">الصافي (إيرادات - مصروفات)</p>
          <p
            className={`text-xl font-bold tabular-nums ${
              netIncome >= 0 ? 'text-[#C9A227]' : 'text-rose-400'
            }`}
          >
            {netIncome.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      <div className="mb-4">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="🔍 بحث في عنوان الإيراد أو التصنيف أو التاريخ..."
          className="w-full bg-[#112240] border border-[#C9A227]/30 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
        />
      </div>

      {errors.length > 0 && (
        <div className="mb-4 bg-red-950/70 border border-red-400/50 rounded-xl p-3 text-xs text-red-200 space-y-1">
          {errors.map((err, i) => (
            <p key={i}>{err}</p>
          ))}
        </div>
      )}

      <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4 space-y-2.5">
        {loading ? (
          <p className="text-center text-sm text-[#C9A227] py-6">جاري التحميل...</p>
        ) : filteredRevenues.length === 0 ? (
          <p className="text-gray-400 text-center text-sm py-6">
            لا توجد إيرادات مسجلة حالياً — اضغط «إضافة» لتسجيل إيراد جديد
          </p>
        ) : (
          filteredRevenues.map((row) => {
            const dateStr = String(row.date || row.created_at || '').slice(0, 10);
            const isSelected = String(row.id) === String(selectedId);
            const amt = Number(row.amount) || 0;
            return (
              <button
                type="button"
                key={row.id}
                onClick={() => {
                  setSelectedId(String(row.id));
                  setConfirmDelete(false);
                }}
                className={`w-full text-right p-3 rounded-lg flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-colors border ${
                  isSelected
                    ? 'bg-[#112240] border-[#C9A227] ring-1 ring-[#C9A227]/60'
                    : 'bg-[#0A192F] border-[#C9A227]/20 hover:border-[#C9A227]/50'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white truncate">
                    {row.title || 'إيراد'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {row.category || 'عام'} • {dateStr || '—'}
                  </p>
                  {row.notes && (
                    <p className="text-[11px] text-slate-300 truncate mt-0.5">{row.notes}</p>
                  )}
                </div>
                <p className="text-sm font-bold text-emerald-300 tabular-nums">
                  {amt.toLocaleString('en-US')} {row.currency || 'YER'}
                </p>
              </button>
            );
          })
        )}
      </div>

      <ProTraderParentModal
        isOpen={isModalOpen}
        title={editingId ? '📈 تعديل إيراد' : '📈 إضافة إيراد جديد'}
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => setIsModalOpen(false)}
      >
        <div className="max-w-xl mx-auto p-4 sm:p-6 space-y-4">
          {formError && (
            <div className="bg-red-950/70 border border-red-400/50 rounded-xl p-3 text-xs text-red-200 font-semibold">
              {formError}
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">عنوان / وصف الإيراد *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="مثال: مبيعات نقدية يومية"
              className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">التصنيف</label>
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
              >
                {REVENUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">التاريخ</label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">المبلغ *</label>
              <input
                type="number"
                min="0"
                step="any"
                value={form.amount}
                onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                placeholder="0"
                className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">العملة</label>
              <select
                value={form.currency}
                onChange={(e) => setForm((prev) => ({ ...prev, currency: e.target.value }))}
                className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
              >
                <option value="YER_SANAA">ريال يمني (صنعاء)</option>
                <option value="YER_ADEN">ريال يمني (عدن)</option>
                <option value="SAR">ريال سعودي (SAR)</option>
                <option value="USD">دولار أمريكي (USD)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#C9A227]">ملاحظات</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="ملاحظات إضافية (اختياري)"
              className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="flex-1 py-3 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              {busy ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'حفظ الإيراد'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setIsModalOpen(false)}
              className="px-5 py-3 rounded-xl bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] font-bold text-sm cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      </ProTraderParentModal>

      <PrintPortal isOpen={isPrintMode} title="كشف الإيرادات">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle={selectedRevenue ? 'سند إيراد' : 'كشف الإيرادات'}
          invoiceNumber={String(selectedRevenue?.id || 'REV-REPORT')}
          partyLabel="المنشأة"
          partyName={tenantSlug}
          date={new Date().toISOString().slice(0, 10)}
          items={(selectedRevenue ? [selectedRevenue] : filteredRevenues).map((r) => {
            const amt = Number(r.amount) || 0;
            return {
              name: String(r.title || r.category || 'إيراد'),
              quantity: 1,
              unitPrice: amt,
              totalPrice: amt,
            };
          })}
          totalAmount={selectedRevenue ? Number(selectedRevenue.amount) || 0 : totalRevenues}
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderRevenuesView;
