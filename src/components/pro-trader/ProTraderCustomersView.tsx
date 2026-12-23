import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { INITIAL_CURRENCIES } from '../../data/initialERPData';
import { QuickAddCustomerModal } from '../QuickAddModals';
import { CustomersAndARView } from '../CustomersAndARView';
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

export interface ProTraderCustomersViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderCustomersView: React.FC<ProTraderCustomersViewProps> = ({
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
        .from('customers_ar')
        .select('*')
        .eq('tenant_slug', tenantSlug)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('خطأ العملاء:', error.message);
        setErrorMsg(`تعذر جلب العملاء: ${error.message}`);
        setData([]);
      } else {
        const rows = (Array.isArray(result) ? result : []).filter(
          (r: any) => String(r.status || '').toUpperCase() !== 'INACTIVE'
        );
        setData(rows);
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

  const mappedCustomers = useMemo(
    () =>
      data.map((r: any) => ({
        id: String(r.id),
        code: String(r.customer_code || r.code || ''),
        nameAr: String(r.name || r.customer_name || r.name_ar || 'عميل'),
        nameEn: String(r.name_en || r.name || ''),
        phone: String(r.phone || r.mobile || ''),
        city: String(r.city || 'صنعاء'),
        address: String(r.address || ''),
        currency: 'YER_SANAA' as const,
        creditLimit: Number(r.credit_limit ?? 0) || 0,
        currentBalance:
          Number(r.current_balance ?? r.balance ?? r.total_due ?? r.outstanding_balance ?? 0) || 0,
        glAccountId: String(r.gl_account_id || '110301'),
        status: 'ACTIVE' as const,
        createdAt: String(r.created_at || '').slice(0, 10),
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
        .from('customers_ar')
        .update({ status: 'INACTIVE' })
        .eq('id', selectedRow.id)
        .eq('tenant_slug', tenantSlug);

      if (error && String(error.message || '').toLowerCase().includes('status')) {
        const hardDel = await supabase
          .from('customers_ar')
          .delete()
          .eq('id', selectedRow.id)
          .eq('tenant_slug', tenantSlug);
        error = hardDel.error;
      }

      if (error) {
        setErrorMsg(`تعذر حذف العميل: ${error.message}`);
      } else {
        setNotice(`تم تعطيل/حذف العميل: ${selectedRow.name || selectedRow.customer_name || selectedRow.id}`);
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
      const name = String(item.name ?? item.customer_name ?? '').toLowerCase();
      const phone = String(item.phone ?? item.mobile ?? '').toLowerCase();
      const code = String(item.customer_code ?? '').toLowerCase();
      return name.includes(q) || phone.includes(q) || code.includes(q);
    });
  }, [data, search]);

  const totalBalance = useMemo(
    () =>
      filtered.reduce(
        (sum, item) =>
          sum +
          (Number(
            item.current_balance ?? item.balance ?? item.total_due ?? item.outstanding_balance ?? 0
          ) || 0),
        0
      ),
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
            👥 العملاء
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
            setNotice('يرجى تحديد عميل للحذف');
            return;
          }
          setConfirmDelete(true);
        }}
        hasSelection={Boolean(selectedRow)}
        busy={busy}
      />

      {confirmDelete && selectedRow && (
        <ProTraderDeleteConfirmBar
          label={String(selectedRow.name || selectedRow.customer_name || selectedRow.id)}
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
          <p className="text-xs text-slate-300">عدد العملاء</p>
          <p className="text-xl font-bold text-white tabular-nums">{filtered.length}</p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي الذمم المدينة (لك)</p>
          <p className="text-xl font-bold text-emerald-300 tabular-nums">
            {totalBalance.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 ابحث باسم العميل أو الهاتف أو الكود..."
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
            const bal =
              Number(
                item.current_balance ??
                  item.balance ??
                  item.total_due ??
                  item.outstanding_balance ??
                  0
              ) || 0;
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
                    {item.name || item.customer_name || 'عميل بدون اسم'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                    {item.phone || item.mobile || '—'}
                    {item.customer_code ? ` • ${item.customer_code}` : ''}
                  </p>
                </div>
                <div className="text-left">
                  <p
                    className={`text-sm font-bold tabular-nums ${
                      bal >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {bal.toLocaleString('en-US')}
                  </p>
                  <p className="text-[11px] text-slate-400">الرصيد</p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <QuickAddCustomerModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        currencies={INITIAL_CURRENCIES}
        existingCustomers={mappedCustomers}
        onCustomerCreated={() => {
          setIsAddOpen(false);
          setNotice('تم إضافة العميل بنجاح');
          void loadData();
        }}
      />

      <ProTraderParentModal
        isOpen={isEditModalOpen}
        title="👥 إدارة العملاء والذمم المدينة (النظام الأم)"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => {
          setIsEditModalOpen(false);
          void loadData();
        }}
      >
        <CustomersAndARView
          customers={mappedCustomers}
          invoices={[]}
          vouchers={[]}
          accounts={[]}
          currencies={INITIAL_CURRENCIES}
          displayCurrency="YER_SANAA"
          inventoryItems={[]}
          onAddCustomer={() => void loadData()}
          onSaveInvoice={() => void loadData()}
          onPrintDocument={() => triggerPortalPrint(setIsPrintMode)}
          onShareDocument={() => {}}
        />
      </ProTraderParentModal>

      <PrintPortal isOpen={isPrintMode} title="كشف العملاء والذمم المدينة">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle={selectedRow ? 'بيان رصيد عميل' : 'كشف أرصدة العملاء'}
          invoiceNumber={String(selectedRow?.customer_code || selectedRow?.id || 'AR-REPORT')}
          partyLabel="العميل"
          partyName={String(selectedRow?.name || selectedRow?.customer_name || 'جميع العملاء')}
          date={new Date().toISOString().slice(0, 10)}
          items={(selectedRow ? [selectedRow] : filtered).map((item) => {
            const bal =
              Number(
                item.current_balance ??
                  item.balance ??
                  item.total_due ??
                  item.outstanding_balance ??
                  0
              ) || 0;
            return {
              name: String(item.name || item.customer_name || 'عميل'),
              quantity: 1,
              unitPrice: bal,
              totalPrice: bal,
            };
          })}
          totalAmount={
            selectedRow
              ? Number(
                  selectedRow.current_balance ??
                    selectedRow.balance ??
                    selectedRow.total_due ??
                    0
                ) || 0
              : totalBalance
          }
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderCustomersView;
