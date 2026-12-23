import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '../../lib/supabaseClient';

export interface ProTraderCustomersViewProps {
  onBack: () => void;
  tenantSlug?: string;
}

export const ProTraderCustomersView: React.FC<ProTraderCustomersViewProps> = ({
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
            return (
              <div
                key={item.id}
                className="p-3 bg-[#0A192F] border border-[#C9A227]/20 rounded-lg flex flex-wrap items-center justify-between gap-2"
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
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default ProTraderCustomersView;
