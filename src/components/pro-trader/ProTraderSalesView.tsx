import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';

export interface ProTraderSalesViewProps {
  onBack: () => void;
  tenantSlug?: string;
}

export const ProTraderSalesView: React.FC<ProTraderSalesViewProps> = ({
  onBack,
  tenantSlug: propSlug,
}) => {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');

  const tenantSlug = (
    propSlug ||
    (typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('tenant')
      : '') ||
    ''
  )
    .trim()
    .toLowerCase();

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
        .from('invoices')
        .select('*')
        .eq('tenant_slug', tenantSlug)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('خطأ المبيعات:', error.message);
        setErrorMsg(`تعذر جلب فواتير المبيعات: ${error.message}`);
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
            return (
              <div
                key={item.id}
                className="p-3 bg-[#0A192F] border border-[#C9A227]/20 rounded-lg flex flex-wrap items-center justify-between gap-2"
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
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ProTraderSalesView;
