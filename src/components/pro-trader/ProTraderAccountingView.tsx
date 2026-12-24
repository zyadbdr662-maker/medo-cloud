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

export interface ProTraderAccountingViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderAccountingView: React.FC<ProTraderAccountingViewProps> = ({
  onBack,
  tenantSlug: propSlug,
  branchId: propBranchId,
}) => {
  const [entries, setEntries] = useState<any[]>([]);
  const [lines, setLines] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<'entries' | 'lines'>('entries');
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

    const collectedErrors: string[] = [];
    try {
      const entriesRes = await supabase
        .from('journal_entries')
        .select('*')
        .eq('tenant_slug', tenantSlug)
        .order('created_at', { ascending: false })
        .limit(50);

      let validEntryIds: string[] = [];
      if (entriesRes.error) {
        collectedErrors.push(`قيود اليومية (journal_entries): ${entriesRes.error.message}`);
        setEntries([]);
      } else {
        const rows = (Array.isArray(entriesRes.data) ? entriesRes.data : []).filter(
          (r: any) => String(r.status || '').toLowerCase() !== 'cancelled'
        );
        setEntries(rows);
        validEntryIds = rows.map((r: any) => String(r.id)).filter(Boolean);
      }

      if (validEntryIds.length > 0) {
        const linesRes = await supabase
          .from('journal_lines')
          .select('*')
          .in('journal_id', validEntryIds)
          .limit(200);

        if (linesRes.error) {
          collectedErrors.push(`بنود القيود (journal_lines): ${linesRes.error.message}`);
          setLines([]);
        } else {
          setLines(Array.isArray(linesRes.data) ? linesRes.data : []);
        }
      } else {
        setLines([]);
      }

      setErrors(collectedErrors);
    } catch (err: any) {
      setErrors([`خطأ غير متوقع: ${err?.message || 'غير معروف'}`]);
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedEntry = useMemo(
    () => entries.find((r) => String(r.id) === String(selectedId)) || null,
    [entries, selectedId]
  );

  const handleConfirmDelete = async () => {
    if (!selectedEntry || !tenantSlug) return;
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await supabase
        .from('journal_entries')
        .update({ status: 'cancelled' })
        .eq('id', selectedEntry.id)
        .eq('tenant_slug', tenantSlug);
      if (error) {
        setErrors([`تعذر إلغاء القيد: ${error.message}`]);
      } else {
        setNotice(`تم إلغاء القيد ${selectedEntry.entry_number || selectedEntry.id}`);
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

  const totals = useMemo(() => {
    let debit = 0;
    let credit = 0;
    for (const line of lines) {
      debit += Number(line.debit ?? 0) || 0;
      credit += Number(line.credit ?? 0) || 0;
    }
    return { debit, credit };
  }, [lines]);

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
          <h1 className="text-lg sm:text-xl font-bold text-[#C9A227]">
            📘 المحاسبة والقيود
          </h1>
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
          if (!selectedEntry) {
            setNotice('يرجى تحديد قيد يومية للإلغاء');
            return;
          }
          setConfirmDelete(true);
        }}
        hasSelection={Boolean(selectedEntry)}
        busy={busy}
      />

      {confirmDelete && selectedEntry && (
        <ProTraderDeleteConfirmBar
          label={String(selectedEntry.entry_number || selectedEntry.id)}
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
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي المدين</p>
          <p className="text-xl font-bold text-emerald-300 tabular-nums">
            {totals.debit.toLocaleString('en-US')}
          </p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي الدائن</p>
          <p className="text-xl font-bold text-amber-300 tabular-nums">
            {totals.credit.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 mb-4 bg-[#112240] p-1 rounded-xl border border-[#C9A227]/25">
        <button
          type="button"
          onClick={() => setTab('entries')}
          className={`py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
            tab === 'entries'
              ? 'bg-[#C9A227] text-[#0A192F]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          القيود ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('lines')}
          className={`py-2 rounded-lg text-xs sm:text-sm font-bold cursor-pointer ${
            tab === 'lines'
              ? 'bg-[#C9A227] text-[#0A192F]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          البنود ({lines.length})
        </button>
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
        ) : tab === 'entries' ? (
          entries.length === 0 ? (
            <p className="text-gray-400 text-center text-sm py-6">لا توجد بيانات</p>
          ) : (
            entries.map((entry) => {
              const dateStr = String(entry.entry_date || entry.created_at || '').slice(0, 10);
              const isSelected = String(entry.id) === String(selectedId);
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
                      {entry.description || entry.memo || entry.reference || 'قيد محاسبي'}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                      {entry.entry_number || entry.id} • {dateStr || '—'}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-[#C9A227] tabular-nums">
                    {(
                      Number(entry.total_debit ?? entry.total_amount ?? entry.amount ?? 0) || 0
                    ).toLocaleString('en-US')}
                  </p>
                </button>
              );
            })
          )
        ) : lines.length === 0 ? (
          <p className="text-gray-400 text-center text-sm py-6">لا توجد بيانات</p>
        ) : (
          lines.map((line) => (
            <div
              key={line.id}
              className="p-3 bg-[#0A192F] border border-[#C9A227]/20 rounded-lg flex flex-wrap items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {line.account_name || line.account_code || 'حساب'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {line.description || line.memo || '—'}
                </p>
              </div>
              <div className="text-left text-xs font-bold tabular-nums space-y-0.5">
                <p className="text-emerald-300">
                  مدين: {(Number(line.debit ?? 0) || 0).toLocaleString('en-US')}
                </p>
                <p className="text-amber-300">
                  دائن: {(Number(line.credit ?? 0) || 0).toLocaleString('en-US')}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <ProTraderParentModal
        isOpen={isModalOpen}
        title="📘 القيود اليومية والمحاسبة (النظام الأم)"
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

      <PrintPortal isOpen={isPrintMode} title="كشف القيود المحاسبية">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle={selectedEntry ? 'سند قيد يومية' : 'كشف قيود اليومية'}
          invoiceNumber={String(selectedEntry?.entry_number || selectedEntry?.id || 'JV-REPORT')}
          partyLabel="المنشأة"
          partyName={tenantSlug}
          date={new Date().toISOString().slice(0, 10)}
          items={(selectedEntry ? [selectedEntry] : entries).map((e) => {
            const amt = Number(e.total_debit ?? e.total_amount ?? e.amount ?? 0) || 0;
            return {
              name: String(e.description || e.memo || e.entry_number || 'قيد يومية'),
              quantity: 1,
              unitPrice: amt,
              totalPrice: amt,
            };
          })}
          totalAmount={
            selectedEntry
              ? Number(selectedEntry.total_debit ?? selectedEntry.total_amount ?? 0) || 0
              : totals.debit
          }
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderAccountingView;
