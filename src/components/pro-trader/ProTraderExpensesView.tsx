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

export interface ProTraderExpensesViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderExpensesView: React.FC<ProTraderExpensesViewProps> = ({
  onBack,
  tenantSlug: propSlug,
  branchId: propBranchId,
}) => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<'expenses_table' | 'entry_type' | 'description'>('expenses_table');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>('مصروفات تشغيلية');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formCurrency, setFormCurrency] = useState<string>('YER_SANAA');
  const [formDate, setFormDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [formNotes, setFormNotes] = useState<string>('');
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

    try {
      const expRes = await supabase
        .from('expenses')
        .select('*')
        .eq('tenant_slug', tenantSlug)
        .order('created_at', { ascending: false })
        .limit(100);

      if (!expRes.error) {
        setFilterMode('expenses_table');
        setExpenses(Array.isArray(expRes.data) ? expRes.data : []);
        return;
      }

      setErrors([`المصروفات (expenses): ${expRes.error.message}`]);
      setExpenses([]);
    } catch (err: any) {
      setErrors([`خطأ غير متوقع: ${err?.message || 'غير معروف'}`]);
      setExpenses([]);
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return expenses;
    return expenses.filter((row) =>
      `${row.title || ''} ${row.category || ''} ${row.notes || ''} ${row.description || ''} ${row.memo || ''} ${row.entry_number || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [expenses, searchQuery]);

  const selectedExpense = useMemo(
    () => expenses.find((r) => String(r.id) === String(selectedId)) || null,
    [expenses, selectedId]
  );

  const totalExpenses = useMemo(
    () =>
      filteredExpenses.reduce(
        (sum, row) =>
          sum + (Number(row.amount ?? row.total_debit ?? row.total_amount ?? 0) || 0),
        0
      ),
    [filteredExpenses]
  );

  const handleSaveExpense = async () => {
    setFormError(null);
    if (!tenantSlug) {
      setFormError('معرّف المنشأة (tenant_slug) مفقود');
      return;
    }
    const cleanTitle = formTitle.trim();
    const numericAmount = Number(formAmount);
    if (!cleanTitle) {
      setFormError('يرجى إدخال وصف المصروف');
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
        category: formCategory || 'مصروفات تشغيلية',
        amount: numericAmount,
        currency: formCurrency || 'YER_SANAA',
        date: formDate || new Date().toISOString().slice(0, 10),
        notes: formNotes.trim() || null,
      };
      const res = editingId
        ? await supabase
            .from('expenses')
            .update(payload)
            .eq('id', editingId)
            .eq('tenant_slug', tenantSlug)
        : await supabase.from('expenses').insert(payload);

      if (res.error) {
        setFormError(`تعذر حفظ المصروف: ${res.error.message}`);
        return;
      }
      setNotice(editingId ? 'تم تحديث المصروف بنجاح' : 'تم إضافة المصروف بنجاح');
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
    if (!selectedExpense || !tenantSlug) return;
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from('expenses')
        .delete()
        .eq('id', selectedExpense.id)
        .eq('tenant_slug', tenantSlug);
      if (error) {
        setErrors([`تعذر حذف المصروف: ${error.message}`]);
      } else {
        setNotice(`تم حذف المصروف ${selectedExpense.title || selectedExpense.id}`);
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
              💸 المصروفات
            </h1>
            <p className="text-[10px] text-slate-400">
              {filterMode === 'expenses_table'
                ? 'شاشة مستقلة لإدارة المصروفات (جدول expenses)'
                : filterMode === 'entry_type'
                ? 'تصنيف: entry_type = EXPENSE'
                : 'تصنيف بديل: الوصف يحتوي "مصروف" أو "expense"'}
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
        onAdd={() => {
          setNotice(null);
          setFormError(null);
          setEditingId(null);
          setFormTitle('');
          setFormCategory('مصروفات تشغيلية');
          setFormAmount('');
          setFormCurrency('YER_SANAA');
          setFormDate(new Date().toISOString().slice(0, 10));
          setFormNotes('');
          setIsModalOpen(true);
        }}
        onEdit={() => {
          if (!selectedExpense) {
            setNotice('يرجى تحديد مصروف للتعديل');
            return;
          }
          setNotice(null);
          setFormError(null);
          setEditingId(String(selectedExpense.id));
          setFormTitle(String(selectedExpense.title || selectedExpense.description || ''));
          setFormCategory(String(selectedExpense.category || 'مصروفات تشغيلية'));
          setFormAmount(String(selectedExpense.amount ?? selectedExpense.total_debit ?? ''));
          setFormCurrency(String(selectedExpense.currency || 'YER_SANAA'));
          setFormDate(
            String(selectedExpense.date || selectedExpense.entry_date || new Date().toISOString().slice(0, 10)).slice(0, 10)
          );
          setFormNotes(String(selectedExpense.notes || selectedExpense.memo || ''));
          setIsModalOpen(true);
        }}
        onPrint={() => triggerPortalPrint(setIsPrintMode)}
        onDelete={() => {
          if (!selectedExpense) {
            setNotice('يرجى تحديد مصروف للإلغاء');
            return;
          }
          setConfirmDelete(true);
        }}
        hasSelection={Boolean(selectedExpense)}
        busy={busy}
      />

      {confirmDelete && selectedExpense && (
        <ProTraderDeleteConfirmBar
          label={String(selectedExpense.entry_number || selectedExpense.id)}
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

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-[#112240] border border-rose-400/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي المصروفات</p>
          <p className="text-xl font-bold text-rose-300 tabular-nums">
            {totalExpenses.toLocaleString('en-US')}
          </p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">عدد السجلات</p>
          <p className="text-xl font-bold text-[#C9A227] tabular-nums">
            {filteredExpenses.length}
          </p>
        </div>
      </div>

      <div className="mb-4">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="🔍 بحث في وصف المصروف أو الرقم..."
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
        ) : filteredExpenses.length === 0 ? (
          <p className="text-gray-400 text-center text-sm py-6">
            لا توجد مصروفات مسجلة حالياً
          </p>
        ) : (
          filteredExpenses.map((entry) => {
            const dateStr = String(entry.entry_date || entry.created_at || '').slice(0, 10);
            const isSelected = String(entry.id) === String(selectedId);
            const amt =
              Number(entry.total_debit ?? entry.total_amount ?? entry.amount ?? 0) || 0;
            return (
              <button
                type="button"
                key={entry.id}
                onClick={() => {
                  setSelectedId(String(entry.id));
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
                    {entry.title || entry.description || entry.memo || entry.reference || 'مصروف تشغيلي'}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {entry.category || 'مصروفات تشغيلية'} • {String(entry.date || dateStr || '—').slice(0, 10)}
                  </p>
                </div>
                <p className="text-sm font-bold text-rose-300 tabular-nums">
                  {amt.toLocaleString('en-US')}
                </p>
              </button>
            );
          })
        )}
      </div>

      <ProTraderParentModal
        isOpen={isModalOpen}
        title={editingId ? '💸 تعديل مصروف' : '💸 إضافة مصروف جديد'}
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
            <label className="block text-xs font-bold text-[#C9A227]">وصف المصروف *</label>
            <input
              type="text"
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="مثال: إيجار المحل أو كهرباء"
              className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">التصنيف</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
              >
                <option value="مصروفات تشغيلية">مصروفات تشغيلية</option>
                <option value="إيجار">إيجار</option>
                <option value="كهرباء ومياه">كهرباء ومياه</option>
                <option value="رواتب وأجور">رواتب وأجور</option>
                <option value="نقل ومواصلات">نقل ومواصلات</option>
                <option value="أخرى">أخرى</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">التاريخ</label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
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
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#C9A227]">العملة</label>
              <select
                value={formCurrency}
                onChange={(e) => setFormCurrency(e.target.value)}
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
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="ملاحظات إضافية (اختياري)"
              className="w-full bg-[#112240] border border-[#C9A227]/35 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveExpense()}
              className="flex-1 py-3 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              {busy ? 'جاري الحفظ...' : editingId ? 'حفظ التعديلات' : 'حفظ المصروف'}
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

      <PrintPortal isOpen={isPrintMode} title="كشف المصروفات">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle={selectedExpense ? 'سند مصروف' : 'كشف المصروفات'}
          invoiceNumber={String(
            selectedExpense?.entry_number || selectedExpense?.id || 'EXP-REPORT'
          )}
          partyLabel="المنشأة"
          partyName={tenantSlug}
          date={new Date().toISOString().slice(0, 10)}
          items={(selectedExpense ? [selectedExpense] : filteredExpenses).map((e) => {
            const amt = Number(e.total_debit ?? e.total_amount ?? e.amount ?? 0) || 0;
            return {
              name: String(e.description || e.memo || e.entry_number || 'مصروف'),
              quantity: 1,
              unitPrice: amt,
              totalPrice: amt,
            };
          })}
          totalAmount={
            selectedExpense
              ? Number(
                  selectedExpense.total_debit ??
                    selectedExpense.total_amount ??
                    selectedExpense.amount ??
                    0
                ) || 0
              : totalExpenses
          }
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderExpensesView;
