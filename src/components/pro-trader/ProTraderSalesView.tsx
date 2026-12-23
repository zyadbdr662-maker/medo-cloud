import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { INITIAL_CURRENCIES } from '../../data/initialERPData';
import { SalesAndReturnsView } from '../SalesAndReturnsView';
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

export interface ProTraderSalesViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderSalesView: React.FC<ProTraderSalesViewProps> = ({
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
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [isPrintMode, setIsPrintMode] = useState<boolean>(false);
  const [printDoc, setPrintDoc] = useState<any | null>(null);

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
      let { data: result, error } = await supabase
        .from('invoices')
        .select('*')
        .eq('tenant_slug', tenantSlug)
        .eq('invoice_type', 'SALES')
        .order('created_at', { ascending: false })
        .limit(50);

      if (error && String(error.message || '').toLowerCase().includes('invoice_type')) {
        const fallback = await supabase
          .from('invoices')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .ilike('invoice_number', 'INV-SALES%')
          .order('created_at', { ascending: false })
          .limit(50);
        result = fallback.data;
        error = fallback.error;
      }

      if (error) {
        console.error('خطأ المبيعات:', error.message);
        setErrorMsg(`تعذر جلب فواتير المبيعات: ${error.message}`);
        setData([]);
      } else {
        const rows = (Array.isArray(result) ? result : []).filter((row: any) => {
          const st = String(row.status || '').toUpperCase();
          const num = String(row.invoice_number || '').toUpperCase();
          const t = String(row.invoice_type || '').toUpperCase();
          return (
            st !== 'CANCELLED' &&
            st !== 'DELETED' &&
            !t.includes('PURCHASE') &&
            !num.startsWith('BILL-PUR')
          );
        });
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

  const handlePrintSelected = (docOverride?: any) => {
    const target = docOverride || selectedRow;
    if (!target) {
      setNotice('يرجى تحديد فاتورة مبيعات أولاً للطباعة');
      return;
    }
    setNotice(null);
    setPrintDoc(target);
    triggerPortalPrint(setIsPrintMode);
  };

  const handleConfirmDelete = async () => {
    if (!selectedRow || !tenantSlug) return;
    setBusy(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ status: 'CANCELLED' })
        .eq('id', selectedRow.id)
        .eq('tenant_slug', tenantSlug);
      if (error) {
        setErrorMsg(`تعذر إلغاء/حذف الفاتورة: ${error.message}`);
      } else {
        setNotice(`تم إلغاء الفاتورة ${selectedRow.invoice_number || selectedRow.id}`);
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
      const num = String(item.invoice_number ?? '').toLowerCase();
      const cust = String(item.customer_name ?? '').toLowerCase();
      return num.includes(q) || cust.includes(q);
    });
  }, [data, search]);

  const totalAmount = useMemo(
    () =>
      filtered.reduce(
        (sum, item) => sum + (Number(item.total_amount ?? item.net_total ?? 0) || 0),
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
            🛒 المبيعات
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
          if (!selectedRow) {
            setNotice('يرجى تحديد فاتورة للتعديل');
            return;
          }
          setNotice(null);
          setIsModalOpen(true);
        }}
        onPrint={() => handlePrintSelected()}
        onDelete={() => {
          if (!selectedRow) {
            setNotice('يرجى تحديد فاتورة للحذف');
            return;
          }
          setConfirmDelete(true);
        }}
        hasSelection={Boolean(selectedRow)}
        busy={busy}
      />

      {confirmDelete && selectedRow && (
        <ProTraderDeleteConfirmBar
          label={String(selectedRow.invoice_number || selectedRow.id)}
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
          <p className="text-xs text-slate-300">عدد الفواتير</p>
          <p className="text-xl font-bold text-white tabular-nums">{filtered.length}</p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي المبيعات</p>
          <p className="text-xl font-bold text-[#C9A227] tabular-nums">
            {totalAmount.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 ابحث برقم الفاتورة أو اسم العميل..."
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
            const amount = Number(item.total_amount ?? item.net_total ?? 0) || 0;
            const dateStr = String(item.created_at || item.invoice_date || '').slice(0, 10);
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
                    {item.customer_name || 'عميل نقدي'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                    {item.invoice_number || item.id} • {dateStr || '—'}
                  </p>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-[#C9A227] tabular-nums">
                    {amount.toLocaleString('en-US')}
                  </p>
                  <p className="text-[11px] text-emerald-300">
                    {item.payment_method || item.status || 'نقدي'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <ProTraderParentModal
        isOpen={isModalOpen}
        title="🛒 إدارة فواتير المبيعات (النظام الأم)"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => {
          setIsModalOpen(false);
          void loadData();
        }}
      >
        <SalesAndReturnsView
          invoices={data}
          currencies={INITIAL_CURRENCIES}
          displayCurrency="YER_SANAA"
          onSaveInvoice={() => {
            void loadData();
          }}
          onPrintDocument={(_docType, docData) => {
            handlePrintSelected(docData);
          }}
        />
      </ProTraderParentModal>

      <PrintPortal isOpen={isPrintMode} title="فاتورة مبيعات">
        {printDoc && (
          <PrintableInvoiceTemplate
            companyName={tenantSlug || 'نظام التاجر المحترف'}
            documentTitle="فاتورة مبيعات"
            invoiceNumber={String(printDoc.invoice_number || printDoc.id || '—')}
            partyLabel="العميل"
            partyName={String(printDoc.customer_name || 'عميل نقدي')}
            paymentMethod={String(printDoc.payment_method || printDoc.status || 'نقدي')}
            date={String(printDoc.invoice_date || printDoc.created_at || '').slice(0, 10)}
            items={[
              {
                name: String(printDoc.notes || 'إجمالي فاتورة المبيعات'),
                quantity: 1,
                unitPrice: Number(printDoc.total_amount ?? printDoc.net_total ?? 0) || 0,
                totalPrice: Number(printDoc.total_amount ?? printDoc.net_total ?? 0) || 0,
              },
            ]}
            totalAmount={Number(printDoc.total_amount ?? printDoc.net_total ?? 0) || 0}
            notes={printDoc.notes || null}
          />
        )}
      </PrintPortal>
    </div>
  );
};

export default ProTraderSalesView;
