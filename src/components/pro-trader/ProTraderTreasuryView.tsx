import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { INITIAL_CURRENCIES } from '../../data/initialERPData';
import { QuickAddAccountModal } from '../QuickAddModals';
import { VouchersView } from '../VouchersView';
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

export interface ProTraderTreasuryViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderTreasuryView: React.FC<ProTraderTreasuryViewProps> = ({
  onBack,
  tenantSlug: propSlug,
  branchId: propBranchId,
}) => {
  const [wallets, setWallets] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [isAddAccountOpen, setIsAddAccountOpen] = useState<boolean>(false);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState<boolean>(false);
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
      const [walletsRes, entriesRes] = await Promise.all([
        supabase
          .from('tenant_wallets')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .limit(50),
        supabase
          .from('journal_entries')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      if (walletsRes.error) {
        collectedErrors.push(`الخزنة (tenant_wallets): ${walletsRes.error.message}`);
        setWallets([]);
      } else {
        setWallets(Array.isArray(walletsRes.data) ? walletsRes.data : []);
      }

      if (entriesRes.error) {
        collectedErrors.push(`حركات الصندوق (journal_entries): ${entriesRes.error.message}`);
        setEntries([]);
      } else {
        const rows = (Array.isArray(entriesRes.data) ? entriesRes.data : []).filter(
          (r: any) => String(r.status || '').toLowerCase() !== 'cancelled'
        );
        setEntries(rows);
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
    () => entries.find((r) => String(r.id) === String(selectedEntryId)) || null,
    [entries, selectedEntryId]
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
        setNotice(`تم إلغاء الحركة ${selectedEntry.entry_number || selectedEntry.id}`);
        setSelectedEntryId(null);
        setConfirmDelete(false);
        await loadData();
      }
    } catch (err: any) {
      setErrors([`خطأ أثناء الحذف: ${err?.message || 'غير معروف'}`]);
    } finally {
      setBusy(false);
    }
  };

  const totalBalance = useMemo(
    () =>
      wallets.reduce(
        (sum, w) => sum + (Number(w.balance ?? w.current_balance ?? w.amount ?? 0) || 0),
        0
      ),
    [wallets]
  );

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
            💰 الصندوق والخزنة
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
          setIsVoucherModalOpen(true);
        }}
        onEdit={() => {
          setNotice(null);
          setIsAddAccountOpen(true);
        }}
        onPrint={() => triggerPortalPrint(setIsPrintMode)}
        onDelete={() => {
          if (!selectedEntry) {
            setNotice('يرجى تحديد حركة/قيد من القائمة أدناه للإلغاء');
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

      <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-4 mb-4">
        <p className="text-xs text-slate-300">إجمالي رصيد الصندوق والخزائن</p>
        <p className="text-2xl font-bold text-[#C9A227] tabular-nums mt-1">
          {totalBalance.toLocaleString('en-US')}
        </p>
      </div>

      {errors.length > 0 && (
        <div className="mb-4 bg-red-950/70 border border-red-400/50 rounded-xl p-3 text-xs text-red-200 space-y-1">
          {errors.map((err, i) => (
            <p key={i}>{err}</p>
          ))}
        </div>
      )}

      <div className="space-y-4">
        <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-[#C9A227]">الحسابات والخزائن ({wallets.length})</h2>
          {loading ? (
            <p className="text-center text-sm text-[#C9A227] py-4">جاري التحميل...</p>
          ) : wallets.length === 0 ? (
            <p className="text-gray-400 text-center text-sm py-4">لا توجد بيانات</p>
          ) : (
            wallets.map((w) => {
              const bal = Number(w.balance ?? w.current_balance ?? w.amount ?? 0) || 0;
              return (
                <div
                  key={w.id}
                  className="p-3 bg-[#0A192F] border border-[#C9A227]/20 rounded-lg flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-bold text-white">
                      {w.name || w.wallet_name || w.account_name || 'خزنة'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {w.type || w.wallet_type || 'نقدي'}
                      {w.currency ? ` • ${w.currency}` : ''}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-emerald-300 tabular-nums">
                    {bal.toLocaleString('en-US')}
                  </p>
                </div>
              );
            })
          )}
        </div>

        <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4 space-y-2.5">
          <h2 className="text-sm font-bold text-[#C9A227]">
            أحدث القيود والحركات ({entries.length})
          </h2>
          {loading ? (
            <p className="text-center text-sm text-[#C9A227] py-4">جاري التحميل...</p>
          ) : entries.length === 0 ? (
            <p className="text-gray-400 text-center text-sm py-4">لا توجد بيانات</p>
          ) : (
            entries.map((entry) => {
              const dateStr = String(entry.entry_date || entry.created_at || '').slice(0, 10);
              const isSelected = String(entry.id) === String(selectedEntryId);
              return (
                <button
                  type="button"
                  key={entry.id}
                  onClick={() => {
                    setSelectedEntryId(String(entry.id));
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
                      {entry.description || entry.memo || entry.reference || 'قيد يومية'}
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
          )}
        </div>
      </div>

      <QuickAddAccountModal
        isOpen={isAddAccountOpen}
        onClose={() => setIsAddAccountOpen(false)}
        currencies={INITIAL_CURRENCIES}
        existingAccounts={[]}
        defaultType="ASSET"
        title="إضافة حساب صندوق / خزنة"
        onAccountCreated={() => {
          setIsAddAccountOpen(false);
          setNotice('تم إضافة الحساب بنجاح');
          void loadData();
        }}
      />

      <ProTraderParentModal
        isOpen={isVoucherModalOpen}
        title="💰 سندات القبض والصرف والخزينة (النظام الأم)"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => {
          setIsVoucherModalOpen(false);
          void loadData();
        }}
      >
        <VouchersView
          currencies={INITIAL_CURRENCIES}
          displayCurrency="YER_SANAA"
          onSaveVoucher={() => void loadData()}
        />
      </ProTraderParentModal>

      <PrintPortal isOpen={isPrintMode} title="كشف الصندوق والخزينة">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle={selectedEntry ? 'سند / قيد خزينة' : 'كشف أرصدة الصندوق والخزينة'}
          invoiceNumber={String(selectedEntry?.entry_number || selectedEntry?.id || 'CASH-REPORT')}
          partyLabel="المنشأة"
          partyName={tenantSlug}
          date={new Date().toISOString().slice(0, 10)}
          items={
            selectedEntry
              ? [
                  {
                    name: String(selectedEntry.description || 'حركة خزينة'),
                    quantity: 1,
                    unitPrice: Number(selectedEntry.total_debit ?? selectedEntry.amount ?? 0) || 0,
                    totalPrice: Number(selectedEntry.total_debit ?? selectedEntry.amount ?? 0) || 0,
                  },
                ]
              : wallets.map((w) => {
                  const bal = Number(w.balance ?? w.current_balance ?? w.amount ?? 0) || 0;
                  return {
                    name: String(w.name || w.wallet_name || 'خزنة'),
                    quantity: 1,
                    unitPrice: bal,
                    totalPrice: bal,
                  };
                })
          }
          totalAmount={
            selectedEntry
              ? Number(selectedEntry.total_debit ?? selectedEntry.amount ?? 0) || 0
              : totalBalance
          }
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderTreasuryView;
