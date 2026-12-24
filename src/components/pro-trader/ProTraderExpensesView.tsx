import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { INITIAL_CURRENCIES } from '../../data/initialERPData';
import { JournalEntriesView } from '../JournalEntriesView';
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
  const [filterMode, setFilterMode] = useState<'entry_type' | 'description'>('entry_type');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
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
      let queryRes = await supabase
        .from('journal_entries')
        .select('*')
        .eq('tenant_slug', tenantSlug)
        .eq('entry_type', 'EXPENSE')
        .order('created_at', { ascending: false })
        .limit(100);

      if (queryRes.error) {
        const msg = String(queryRes.error.message || '').toLowerCase();
        if (msg.includes('entry_type') || msg.includes('column') || queryRes.error.code === '42703') {
          setFilterMode('description');
          queryRes = await supabase
            .from('journal_entries')
            .select('*')
            .eq('tenant_slug', tenantSlug)
            .or('description.ilike.%مصروف%,description.ilike.%expense%')
            .order('created_at', { ascending: false })
            .limit(100);
        }
      } else {
        setFilterMode('entry_type');
      }

      if (queryRes.error) {
        setErrors([`المصروفات (journal_entries): ${queryRes.error.message}`]);
        setExpenses([]);
      } else {
        const rows = (Array.isArray(queryRes.data) ? queryRes.data : []).filter(
          (r: any) => String(r.status || '').toLowerCase() !== 'cancelled'
        );
        setExpenses(rows);
      }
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
      `${row.description || ''} ${row.memo || ''} ${row.entry_number || ''} ${row.reference || ''}`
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
          sum + (Number(row.total_debit ?? row.total_amount ?? row.amount ?? 0) || 0),
        0
      ),
    [filteredExpenses]
  );

  const handleConfirmDelete = async () => {
    if (!selectedExpense || !tenantSlug) return;
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from('journal_entries')
        .update({ status: 'cancelled' })
        .eq('id', selectedExpense.id)
        .eq('tenant_slug', tenantSlug);
      if (error) {
        setErrors([`تعذر إلغاء المصروف: ${error.message}`]);
      } else {
        setNotice(`تم إلغاء المصروف ${selectedExpense.entry_number || selectedExpense.id}`);
        setSelectedId(null);
        setConfirmDelete(false);
        await loadData();
      }
    } catch (err: any) {
      setErrors([`خطأ أثناء الإلغاء: ${err?.message || 'غير معروف'}`]);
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
              {filterMode === 'entry_type'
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
          setIsModalOpen(true);
        }}
        onEdit={() => {
          setNotice(null);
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
                    {entry.description || entry.memo || entry.reference || 'مصروف تشغيلي'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                    {entry.entry_number || entry.id} • {dateStr || '—'}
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
        title="💸 تسجيل / تعديل مصروف (النظام الأم)"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => {
          setIsModalOpen(false);
          void loadData();
        }}
      >
        <JournalEntriesView
          journalEntries={[]}
          accounts={[]}
          costCenters={[]}
          currencies={INITIAL_CURRENCIES}
          displayCurrency="YER_SANAA"
          onSaveJournalEntry={() => void loadData()}
          onPostJournalEntry={() => void loadData()}
          onPrintDocument={() => triggerPortalPrint(setIsPrintMode)}
          onOpenAi={() => {}}
        />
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
