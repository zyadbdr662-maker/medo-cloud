import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabaseClient';
import {
  PrintPortal,
  PrintableInvoiceTemplate,
  triggerPortalPrint,
} from '../common/PrintPortal';
import {
  ProTraderActionToolbar,
  ProTraderParentModal,
} from './ProTraderActionToolbar';

export interface ProTraderReportsViewProps {
  onBack: () => void;
  tenantSlug?: string;
  branchId?: string;
}

interface ReportsSummary {
  invoicesCount: number;
  invoicesTotal: number;
  inventoryCount: number;
  inventoryValue: number;
  customersCount: number;
  customersTotal: number;
  vendorsCount: number;
  vendorsTotal: number;
  journalCount: number;
  cashTotal: number;
}

const EMPTY_SUMMARY: ReportsSummary = {
  invoicesCount: 0,
  invoicesTotal: 0,
  inventoryCount: 0,
  inventoryValue: 0,
  customersCount: 0,
  customersTotal: 0,
  vendorsCount: 0,
  vendorsTotal: 0,
  journalCount: 0,
  cashTotal: 0,
};

export const ProTraderReportsView: React.FC<ProTraderReportsViewProps> = ({
  onBack,
  tenantSlug: propSlug,
  branchId: propBranchId,
}) => {
  const [summary, setSummary] = useState<ReportsSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState<boolean>(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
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
      const [invRes, stockRes, custRes, vendRes, jeRes, walRes] = await Promise.all([
        supabase
          .from('invoices')
          .select('total_amount')
          .eq('tenant_slug', tenantSlug)
          .limit(500),
        supabase
          .from('inventory')
          .select('quantity, cost_price, price')
          .eq('tenant_slug', tenantSlug)
          .limit(500),
        supabase
          .from('customers_ar')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .limit(500),
        supabase
          .from('vendors')
          .select('balance')
          .eq('tenant_slug', tenantSlug)
          .limit(500),
        supabase
          .from('journal_entries')
          .select('id')
          .eq('tenant_slug', tenantSlug)
          .limit(500),
        supabase
          .from('tenant_wallets')
          .select('*')
          .eq('tenant_slug', tenantSlug)
          .limit(200),
      ]);

      const next: ReportsSummary = { ...EMPTY_SUMMARY };

      if (invRes.error) {
        collectedErrors.push(`invoices: ${invRes.error.message}`);
      } else {
        const rows = Array.isArray(invRes.data) ? invRes.data : [];
        next.invoicesCount = rows.length;
        next.invoicesTotal = rows.reduce(
          (sum, r: any) => sum + (Number(r.total_amount ?? 0) || 0),
          0
        );
      }

      if (stockRes.error) {
        collectedErrors.push(`inventory: ${stockRes.error.message}`);
      } else {
        const rows = Array.isArray(stockRes.data) ? stockRes.data : [];
        next.inventoryCount = rows.length;
        next.inventoryValue = rows.reduce((sum, r: any) => {
          const qty = Number(r.quantity ?? 0) || 0;
          const cost = Number(r.cost_price ?? r.price ?? 0) || 0;
          return sum + qty * cost;
        }, 0);
      }

      if (custRes.error) {
        collectedErrors.push(`customers_ar: ${custRes.error.message}`);
      } else {
        const rows = Array.isArray(custRes.data) ? custRes.data : [];
        next.customersCount = rows.length;
        next.customersTotal = rows.reduce(
          (sum, r: any) =>
            sum +
            (Number(
              r.current_balance ?? r.balance ?? r.total_due ?? r.outstanding_balance ?? 0
            ) || 0),
          0
        );
      }

      if (vendRes.error) {
        collectedErrors.push(`vendors: ${vendRes.error.message}`);
      } else {
        const rows = Array.isArray(vendRes.data) ? vendRes.data : [];
        next.vendorsCount = rows.length;
        next.vendorsTotal = rows.reduce(
          (sum, r: any) => sum + (Number(r.balance ?? 0) || 0),
          0
        );
      }

      if (jeRes.error) {
        collectedErrors.push(`journal_entries: ${jeRes.error.message}`);
      } else {
        next.journalCount = Array.isArray(jeRes.data) ? jeRes.data.length : 0;
      }

      if (walRes.error) {
        collectedErrors.push(`tenant_wallets: ${walRes.error.message}`);
      } else {
        const rows = Array.isArray(walRes.data) ? walRes.data : [];
        next.cashTotal = rows.reduce(
          (sum, r: any) =>
            sum + (Number(r.balance ?? r.current_balance ?? r.amount ?? 0) || 0),
          0
        );
      }

      setSummary(next);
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

  const netPosition = summary.cashTotal + summary.customersTotal + summary.inventoryValue - summary.vendorsTotal;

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
            📊 التقارير والملخص المالي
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
          setNotice('التقارير المالية تجميعية للقراءة فقط — يمكنك إضافة المصروفات أو الإيرادات من شاشاتها المخصصة');
        }}
        onEdit={() => {
          setNotice('التقرير تجميعي للقراءة — يمكنك إضافة قيد تسوية عبر زر إضافة');
        }}
        onPrint={() => triggerPortalPrint(setIsPrintMode)}
        onDelete={() => {
          setNotice('لا يمكن حذف ملخص التقارير — التعديل يتم من السجلات المصدرية');
        }}
        hasSelection={false}
        disableEdit={false}
        disableDelete={true}
      />

      {notice && (
        <div className="mb-3 bg-[#112240] border border-[#C9A227]/60 rounded-xl p-2.5 text-xs text-[#C9A227] font-semibold">
          {notice}
        </div>
      )}

      {errors.length > 0 && (
        <div className="mb-4 bg-red-950/70 border border-red-400/50 rounded-xl p-3 text-xs text-red-200 space-y-1">
          {errors.map((err, i) => (
            <p key={i}>{err}</p>
          ))}
        </div>
      )}

      {loading ? (
        <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-10 text-center">
          <p className="text-sm font-bold text-[#C9A227]">جاري تحميل ملخص التقارير...</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-4">
            <p className="text-xs text-[#C9A227] font-semibold">
              صافي المركز التقديري (الصندوق + العملاء + المخزون - الموردون)
            </p>
            <p className="text-2xl font-bold text-white tabular-nums mt-1">
              {netPosition.toLocaleString('en-US')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4">
              <p className="text-xs text-slate-300">🛒 الفواتير ({summary.invoicesCount})</p>
              <p className="text-lg font-bold text-[#C9A227] tabular-nums mt-1">
                {summary.invoicesTotal.toLocaleString('en-US')}
              </p>
            </div>
            <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4">
              <p className="text-xs text-slate-300">📦 المخزون ({summary.inventoryCount})</p>
              <p className="text-lg font-bold text-white tabular-nums mt-1">
                {summary.inventoryValue.toLocaleString('en-US')}
              </p>
            </div>
            <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4">
              <p className="text-xs text-slate-300">👥 العملاء ({summary.customersCount})</p>
              <p className="text-lg font-bold text-emerald-300 tabular-nums mt-1">
                {summary.customersTotal.toLocaleString('en-US')}
              </p>
            </div>
            <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4">
              <p className="text-xs text-slate-300">🏭 الموردون ({summary.vendorsCount})</p>
              <p className="text-lg font-bold text-amber-300 tabular-nums mt-1">
                {summary.vendorsTotal.toLocaleString('en-US')}
              </p>
            </div>
            <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4">
              <p className="text-xs text-slate-300">💰 الصندوق</p>
              <p className="text-lg font-bold text-emerald-300 tabular-nums mt-1">
                {summary.cashTotal.toLocaleString('en-US')}
              </p>
            </div>
            <div className="bg-[#112240] border border-[#C9A227]/25 rounded-xl p-4">
              <p className="text-xs text-slate-300">📘 قيود اليومية</p>
              <p className="text-lg font-bold text-white tabular-nums mt-1">
                {summary.journalCount}
              </p>
            </div>
          </div>
        </div>
      )}

      <ProTraderParentModal
        isOpen={isModalOpen}
        title="📊 ملخص التقارير المالية"
        tenantSlug={tenantSlug}
        branchId={branchId}
        onClose={() => setIsModalOpen(false)}
      >
        <div className="max-w-lg mx-auto p-6 text-center space-y-3">
          <p className="text-sm font-bold text-[#C9A227]">
            التقارير المالية للعرض والطباعة فقط
          </p>
          <p className="text-xs text-slate-300 leading-relaxed">
            لتسجيل حركة جديدة، استخدم شاشة المصروفات أو الإيرادات أو المبيعات داخل نظام التاجر المحترف.
          </p>
          <button
            type="button"
            onClick={() => setIsModalOpen(false)}
            className="px-5 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-bold text-xs cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </ProTraderParentModal>

      <PrintPortal isOpen={isPrintMode} title="التقرير المالي المجمّع">
        <PrintableInvoiceTemplate
          companyName={tenantSlug || 'نظام التاجر المحترف'}
          documentTitle="ملخص المركز المالي"
          invoiceNumber={`SUM-${new Date().toISOString().slice(0, 10)}`}
          partyLabel="المنشأة"
          partyName={tenantSlug}
          date={new Date().toISOString().slice(0, 10)}
          items={[
            {
              name: `الفواتير (${summary.invoicesCount})`,
              quantity: summary.invoicesCount,
              totalPrice: summary.invoicesTotal,
            },
            {
              name: `المخزون (${summary.inventoryCount})`,
              quantity: summary.inventoryCount,
              totalPrice: summary.inventoryValue,
            },
            {
              name: `العملاء (${summary.customersCount})`,
              quantity: summary.customersCount,
              totalPrice: summary.customersTotal,
            },
            {
              name: `الموردون (${summary.vendorsCount})`,
              quantity: summary.vendorsCount,
              totalPrice: summary.vendorsTotal,
            },
            {
              name: 'الصندوق والخزينة',
              quantity: 1,
              totalPrice: summary.cashTotal,
            },
            {
              name: 'قيود اليومية',
              quantity: summary.journalCount,
              totalPrice: summary.journalCount,
            },
          ]}
          totalAmount={netPosition}
        />
      </PrintPortal>
    </div>
  );
};

export default ProTraderReportsView;
