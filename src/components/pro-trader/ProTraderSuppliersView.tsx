import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { INITIAL_CURRENCIES } from '../../data/initialERPData';
import { QuickAddVendorModal } from '../QuickAddModals';
import { VendorsAndAPView } from '../VendorsAndAPView';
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

export interface ProTraderSuppliersViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderSuppliersView: React.FC<ProTraderSuppliersViewProps> = ({
  onBack,
  tenantSlug: propSlug,
  branchId: propBranchId,
}) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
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
    setErrorMsg(null);
    if (!tenantSlug) {
      setErrorMsg('معرّف المنشأة (tenant_slug) مفقود');
      setLoading(false);
      return;
    }
    try {
      const { data: result, error } = await supabase
        .from('vendors')
        .select('id, name, phone, address, balance, code, is_frozen, created_at')
        .eq('tenant_slug', tenantSlug)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('خطأ الموردين:', error.message);
        setErrorMsg(`تعذر جلب الموردين: ${error.message}`);
        setData([]);
      } else {
        setData(Array.isArray(result) ? result : []);
      }
    } catch (err: any) {
      setErrorMsg(`خطأ غير متوقع: ${err?.message || 'غير معروف'}`);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [tenantSlug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedRow = useMemo(
    () => data.find((r) => String(r.id) === String(selectedId)) || null,
    [data, selectedId]
  );

  const mappedVendors = useMemo(
    () =>
      data.map((v: any) => ({
        id: String(v.id),
        code: String(v.code || ''),
        nameAr: String(v.name || 'مورد'),
        nameEn: String(v.name || ''),
        phone: String(v.phone || ''),
        city: 'صنعاء',
        address: String(v.address || ''),
        currency: 'YER_SANAA' as const,
        currentBalance: Number(v.balance ?? 0) || 0,
        glAccountId: '210101',
        status: (v.is_frozen ? 'BLOCKED' : 'ACTIVE') as 'ACTIVE' | 'BLOCKED',
        createdAt: String(v.created_at || '').slice(0, 10),
      })),
    [data]
  );

  const handleConfirmDelete = async () => {
    if (!selectedRow || !tenantSlug) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      let { error } = await supabase
        .from('vendors')
        .update({ is_frozen: true })
        .eq('id', selectedRow.id)
        .eq('tenant_slug', tenantSlug);

      if (error && String(error.message || '').toLowerCase().includes('is_frozen')) {
        const hardDel = await supabase
          .from('vendors')
          .delete()
          .eq('id', selectedRow.id)
          .eq('tenant_slug', tenantSlug);
        error = hardDel.error;
      }

      if (error) {
        setErrorMsg(`تعذر تجميد/حذف المورد: ${error.message}`);
      } else {
        setNotice(`تم تجميد/تعطيل المورد: ${selectedRow.name || selectedRow.id}`);
        setSelectedId(null);
        setConfirmDelete(false);
        await loadData();
      }
    } catch (err: any) {
      setErrorMsg(`خطأ أثناء الحذف: ${err?.message || 'غير معروف'}`);
    } finally {
      setBusy(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data;
    return data.filter((item) => {
      const name = String(item.name ?? '').toLowerCase();
      const phone = String(item.phone ?? '').toLowerCase();
      const code = String(item.code ?? '').toLowerCase();
      return name.includes(q) || phone.includes(q) || code.includes(q);
    });
  }, [data, search]);

  const totalBalance = useMemo(
    () =>
      filtered.reduce((sum, item) => sum + (Number(item.balance ?? 0) || 0), 0),
    [filtered]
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
            🏭 الموردون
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
          setIsAddOpen(true);
        }}
        onEdit={() => {
          setNotice(null);
          setIsEditModalOpen(true);
        }}
        onPrint={() => triggerPortalPrint(setIsPrintMode)}
        onDelete={() => {
          if (!selectedRow) {
            setNotice('يرجى تحديد مورد للحذف/التجميد');
            return;
          }
          setConfirmDelete(true);
        }}
        hasSelection={Boolean(selectedRow)}
        busy={busy}
      />

      {confirmDelete && selectedRow && (
        <ProTraderDeleteConfirmBar
          label={String(selectedRow.name || selectedRow.id)}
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
          <p className="text-xs text-slate-300">عدد الموردين</p>
          <p className="text-xl font-bold text-white tabular-nums">{filtered.length}</p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي الذمم الدائنة (عليك)</p>
          <p className="text-xl font-bold text-amber-300 tabular-nums">
            {totalBalance.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 ابحث باسم المورد أو الهاتف أو الكود..."
        className="w-full mb-4 bg-[#112240] border border-[#C9A227]/30 rounded-lg px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
      />

      {errorMsg && (
        <div className="mb-4 bg-red-950/70 border border-red-400/50 rounded-xl p-3 text-xs text-red-200 font-semibold">
          {errorMsg}
        </div>
      )}

      <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4 space-y-2.5">
        {loading ? (
          <p className="text-center text-sm text-[#C9A227] py-6">جاري التحميل...</p>
        ) : filtered.length === 0 ? (
          <p className="text-gray-400 text-center text-sm py-6">لا توجد بيانات</p>
        ) : (
          filtered.map((item) => {
            const bal = Number(item.balance ?? 0) || 0;
            const isSelected = String(item.id) === String(selectedId);
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => {
                  setSelectedId(String(item.id));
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
                    {item.name || 'مورد بدون اسم'}
                    {item.is_frozen && (
                      <span className="mr-2 text-[10px] px-1.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-500/40">
                        مجمد
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                    {item.phone || '—'}
                    {item.code ? ` • ${item.code}` : ''}
                  </p>
                  {item.address && (
                    <p className="text-[11px] text-slate-400 truncate">{item.address}</p>
                  )}
                </div>
                <div className="text-left">
                  <p
                    className={`text-sm font-bold tabular-nums ${
                      bal >= 0 ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {bal.toLocaleString('en-US')}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {bal >= 0 ? 'عليك' : 'لك'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <QuickAddVendorModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        currencies={INITIAL_CURRENCIES}
        existingVendors={mappedVendors}
        onVendorCreated={() => {
          setIsAddOpen(false);
          setNotice('تم إضافة المورد بنجاح');
          void loadData();
        }}
      />

      <ProTraderParentModal
        isOpen={isEditModalOpen}
        title="🏭 إدارة الموردين والذمم الدائنة (النظام الأم)"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => {
          setIsEditModalOpen(false);
          void loadData();
        }}
      >
        <VendorsAndAPView
          vendors={mappedVendors}
          invoices={[]}
          accounts={[]}
          currencies={INITIAL_CURRENCIES}
          displayCurrency="YER_SANAA"
          onAddVendor={() => void loadData()}
          onSaveInvoice={() => void loadData()}
          onPrintDocument={() => triggerPortalPrint(setIsPrintMode)}
        />
      </ProTraderParentModal>

      <PrintPortal isOpen={isPrintMode} title="كشف الموردين والذمم الدائنة">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle={selectedRow ? 'بيان رصيد مورد' : 'كشف أرصدة الموردين'}
          invoiceNumber={String(selectedRow?.code || selectedRow?.id || 'AP-REPORT')}
          partyLabel="المورد"
          partyName={String(selectedRow?.name || 'جميع الموردين')}
          date={new Date().toISOString().slice(0, 10)}
          items={(selectedRow ? [selectedRow] : filtered).map((item) => {
            const bal = Number(item.balance ?? 0) || 0;
            return {
              name: String(item.name || 'مورد'),
              quantity: 1,
              unitPrice: bal,
              totalPrice: bal,
            };
          })}
          totalAmount={selectedRow ? Number(selectedRow.balance ?? 0) || 0 : totalBalance}
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderSuppliersView;
