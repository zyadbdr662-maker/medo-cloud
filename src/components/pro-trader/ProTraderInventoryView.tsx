import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { INITIAL_CURRENCIES } from '../../data/initialERPData';
import { QuickAddItemModal } from '../QuickAddModals';
import { InventoryView } from '../InventoryView';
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

export interface ProTraderInventoryViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

export const ProTraderInventoryView: React.FC<ProTraderInventoryViewProps> = ({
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
        .from('inventory')
        .select('*')
        .eq('tenant_slug', tenantSlug)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('خطأ المخزون:', error.message);
        setErrorMsg(`تعذر جلب أصناف المخزون: ${error.message}`);
        setData([]);
      } else {
        const rows = (Array.isArray(result) ? result : []).filter(
          (r: any) => r.is_active !== false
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

  const mappedItems = useMemo(
    () =>
      data.map((r: any) => ({
        id: String(r.id),
        code: String(r.sku || r.barcode || r.item_code || ''),
        nameAr: String(r.name || r.item_name || r.product_name || 'صنف'),
        nameEn: String(r.name || r.item_name || ''),
        category: String(r.category || 'عام'),
        unit: String(r.unit || 'وحدة'),
        purchasePrice: Number(r.cost_price ?? 0) || 0,
        costPrice: Number(r.cost_price ?? 0) || 0,
        sellingPrice: Number(r.selling_price ?? r.price ?? 0) || 0,
        lastSellingPrice: Number(r.selling_price ?? r.price ?? 0) || 0,
        quantityOnHand: Number(r.quantity ?? r.stock_qty ?? r.stock ?? 0) || 0,
        minStockThreshold: Number(r.min_stock_threshold ?? 0) || 0,
        currency: 'YER_SANAA' as const,
        warehouseLocation: String(r.warehouse || 'المستودع الرئيسي'),
        totalSalesQty: 0,
        totalReturnsQty: 0,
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
        .from('inventory')
        .update({ is_active: false })
        .eq('id', selectedRow.id)
        .eq('tenant_slug', tenantSlug);

      if (error && String(error.message || '').toLowerCase().includes('is_active')) {
        const hardDel = await supabase
          .from('inventory')
          .delete()
          .eq('id', selectedRow.id)
          .eq('tenant_slug', tenantSlug);
        error = hardDel.error;
      }

      if (error) {
        setErrorMsg(`تعذر حذف الصنف: ${error.message}`);
      } else {
        setNotice(`تم حذف الصنف: ${selectedRow.name || selectedRow.sku || selectedRow.id}`);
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
      const name = String(item.name ?? item.item_name ?? item.product_name ?? '').toLowerCase();
      const sku = String(item.sku ?? item.barcode ?? item.item_code ?? '').toLowerCase();
      return name.includes(q) || sku.includes(q);
    });
  }, [data, search]);

  const totalValue = useMemo(
    () =>
      filtered.reduce((sum, item) => {
        const qty = Number(item.quantity ?? item.stock_qty ?? item.stock ?? 0) || 0;
        const cost = Number(item.cost_price ?? item.unit_cost ?? item.price ?? 0) || 0;
        return sum + qty * cost;
      }, 0),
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
            📦 المخزون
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
            setNotice('يرجى تحديد صنف للحذف');
            return;
          }
          setConfirmDelete(true);
        }}
        hasSelection={Boolean(selectedRow)}
        busy={busy}
      />

      {confirmDelete && selectedRow && (
        <ProTraderDeleteConfirmBar
          label={String(selectedRow.name || selectedRow.sku || selectedRow.id)}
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
          <p className="text-xs text-slate-300">عدد الأصناف</p>
          <p className="text-xl font-bold text-white tabular-nums">{filtered.length}</p>
        </div>
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-3">
          <p className="text-xs text-slate-300">قيمة المخزون</p>
          <p className="text-xl font-bold text-[#C9A227] tabular-nums">
            {totalValue.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 ابحث باسم الصنف أو الباركود..."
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
            const qty = Number(item.quantity ?? item.stock_qty ?? item.stock ?? 0) || 0;
            const cost = Number(item.cost_price ?? item.unit_cost ?? item.price ?? 0) || 0;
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
                    {item.name || item.item_name || item.product_name || 'صنف بدون اسم'}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono" dir="ltr">
                    {item.sku || item.barcode || item.item_code || '—'}
                  </p>
                </div>
                <div className="text-left">
                  <p className="text-sm font-bold text-[#C9A227] tabular-nums">
                    الكمية: {qty}
                  </p>
                  <p className="text-[11px] text-slate-300 tabular-nums">
                    التكلفة: {cost.toLocaleString('en-US')}
                  </p>
                </div>
              </button>
            );
          })
        )}
      </div>

      <QuickAddItemModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        currencies={INITIAL_CURRENCIES}
        existingItems={mappedItems}
        onItemCreated={() => {
          setIsAddOpen(false);
          setNotice('تم إضافة الصنف بنجاح');
          void loadData();
        }}
      />

      <ProTraderParentModal
        isOpen={isEditModalOpen}
        title="📦 إدارة وتعديل المخزون (النظام الأم)"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => {
          setIsEditModalOpen(false);
          void loadData();
        }}
      >
        <InventoryView
          inventoryItems={mappedItems}
          stockMovements={[]}
          currencies={INITIAL_CURRENCIES}
          displayCurrency="YER_SANAA"
          onAddInventoryItem={() => void loadData()}
          onUpdateInventoryItem={() => void loadData()}
          onDeleteInventoryItem={() => void loadData()}
          onImportInventoryItems={() => void loadData()}
          onAddStockMovement={() => void loadData()}
        />
      </ProTraderParentModal>

      <PrintPortal isOpen={isPrintMode} title="تقرير المخزون">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle={selectedRow ? 'بطاقة صنف' : 'كشف المخزون'}
          invoiceNumber={String(selectedRow?.sku || selectedRow?.id || 'INV-REPORT')}
          partyLabel="المنشأة"
          partyName={tenantSlug}
          date={new Date().toISOString().slice(0, 10)}
          items={(selectedRow ? [selectedRow] : filtered).map((item) => {
            const qty = Number(item.quantity ?? item.stock_qty ?? item.stock ?? 0) || 0;
            const cost = Number(item.cost_price ?? item.unit_cost ?? item.price ?? 0) || 0;
            return {
              name: String(item.name || item.item_name || item.product_name || 'صنف'),
              quantity: qty,
              unitPrice: cost,
              totalPrice: qty * cost,
            };
          })}
          totalAmount={
            selectedRow
              ? (Number(selectedRow.quantity ?? 0) || 0) * (Number(selectedRow.cost_price ?? selectedRow.price ?? 0) || 0)
              : totalValue
          }
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderInventoryView;
