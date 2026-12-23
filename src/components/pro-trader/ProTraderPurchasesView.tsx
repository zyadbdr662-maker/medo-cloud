import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { INITIAL_CURRENCIES } from '../../data/initialERPData';
import { PurchasesAndReturnsView } from '../PurchasesAndReturnsView';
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

export interface ProTraderPurchasesViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderPurchasesView: React.FC<ProTraderPurchasesViewProps> = ({
  onBack,
  tenantSlug: propSlug,
  branchId: propBranchId,
}) => {
  const [data, setData] = useState<any[]>([]);
  const [vendorsList, setVendorsList] = useState<any[]>([]);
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
      let [invRes, vendRes] = await Promise.all([
        supabase
          .from('invoices')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .eq('invoice_type', 'PURCHASE')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('vendors')
          .select('id, name, phone, address, balance, code')
          .eq('tenant_slug', tenantSlug)
          .limit(200),
      ]);

      if (invRes.error && String(invRes.error.message || '').toLowerCase().includes('invoice_type')) {
        invRes = await supabase
          .from('invoices')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .ilike('invoice_number', 'BILL-PUR%')
          .order('created_at', { ascending: false })
          .limit(50);
      }

      if (invRes.error) {
        console.error('خطأ المشتريات:', invRes.error.message);
        setErrorMsg(`تعذر جلب فواتير المشتريات: ${invRes.error.message}`);
        setData([]);
      } else {
        const rows = (Array.isArray(invRes.data) ? invRes.data : []).filter((row: any) => {
          const st = String(row.status || '').toUpperCase();
          const num = String(row.invoice_number || '').toUpperCase();
          const t = String(row.invoice_type || '').toUpperCase();
          return (
            st !== 'CANCELLED' &&
            st !== 'DELETED' &&
            !t.includes('SALES') &&
            !num.startsWith('INV-SALES')
          );
        });
        setData(rows);
      }

      if (!vendRes.error && Array.isArray(vendRes.data)) {
        setVendorsList(
          vendRes.data.map((v: any) => ({
            id: v.id,
            code: v.code || '',
            nameAr: v.name || 'مورد',
            phone: v.phone || '',
            address: v.address || '',
            currentBalance: Number(v.balance ?? 0) || 0,
            currency: 'YER_SANAA',
            glAccountId: '210101',
            status: 'ACTIVE',
          }))
        );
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
      setNotice('يرجى تحديد فاتورة مشتريات أولاً للطباعة');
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
        setNotice(`تم إلغاء فاتورة المشتريات ${selectedRow.invoice_number || selectedRow.id}`);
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
      const vendor = String(item.vendor_name ?? item.customer_name ?? '').toLowerCase();
      const num = String(item.invoice_number ?? '').toLowerCase();
      return vendor.includes(q) || num.includes(q);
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
            📦 المشتريات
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
            setNotice('يرجى تحديد فاتورة مشتريات للتعديل');
            return;
          }
          setNotice(null);
          setIsModalOpen(true);
        }}
        onPrint={() => handlePrintSelected()}
        onDelete={() => {
          if (!selectedRow) {
            setNotice('يرجى تحديد فاتورة مشتريات للحذف');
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
          <p className="text-xs text-slate-300">عدد السجلات</p>
          <p className="text-xl font-bold text-white tabular-nums">{filtered.length}</p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">إجمالي المشتريات</p>
          <p className="text-xl font-bold text-[#C9A227] tabular-nums">
            {totalAmount.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 ابحث باسم المورد أو رقم الفاتورة..."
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
                    {item.vendor_name || item.customer_name || 'مورد غير محدد'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                    {item.invoice_number || item.id} • {dateStr || '—'}
                  </p>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-[#C9A227] tabular-nums">
                    {amount.toLocaleString('en-US')}
                  </p>
                  <p className="text-[11px] text-amber-300">
                    {item.payment_method || item.invoice_type || 'مشتريات'}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <ProTraderParentModal
        isOpen={isModalOpen}
        title="📦 إدارة فواتير المشتريات (النظام الأم)"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => {
          setIsModalOpen(false);
          void loadData();
        }}
      >
        <PurchasesAndReturnsView
          invoices={data}
          vendors={vendorsList}
          accounts={[]}
          cashVaults={[]}
          bankAccounts={[]}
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

      <PrintPortal isOpen={isPrintMode} title="فاتورة مشتريات">
        {printDoc && (
          <PrintableInvoiceTemplate
            companyName={tenantSlug || 'نظام التاجر المحترف'}
            documentTitle="فاتورة مشتريات"
            invoiceNumber={String(printDoc.invoice_number || printDoc.id || '—')}
            partyLabel="المورد"
            partyName={String(printDoc.vendor_name || printDoc.customer_name || 'مورد غير محدد')}
            paymentMethod={String(printDoc.payment_method || printDoc.status || 'آجل / نقدي')}
            date={String(printDoc.invoice_date || printDoc.created_at || '').slice(0, 10)}
            items={[
              {
                name: String(printDoc.notes || 'إجمالي فاتورة المشتريات'),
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

export default ProTraderPurchasesView;
