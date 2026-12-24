import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabaseClient';

export interface FarmerDashboardProps {
  activeSlug: string;
  branchId?: string;
  onNavigate?: (view: string) => void;
}

interface DashboardKpis {
  activeCycles: number;
  monthlyWater: number;
  monthlyInputs: number;
  openDebts: number;
  pendingWages: number;
  monthlySalesNet: number;
}

interface DailySummary {
  todayHarvestQty: number;
  todaySalesYer: number;
  todayCollectedDebts: number;
}

const getStartOfMonthIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
};

const getTodayIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const QUICK_NAV_ITEMS = [
  { key: 'cycles', label: '🌿 دورات الزراعة', view: 'cycles' },
  { key: 'water', label: '💧 المياه', view: 'water' },
  { key: 'inputs', label: '🌱 المدخلات', view: 'inputs' },
  { key: 'debts', label: '💰 الديون', view: 'debts' },
  { key: 'workers', label: '👷 العمال', view: 'workers' },
  { key: 'sales', label: '💵 المبيعات', view: 'sales' },
  { key: 'community', label: '💬 المجتمع', view: 'community' },
  { key: 'reports', label: '📊 التقارير', view: 'reports' },
];

export const FarmerDashboard: React.FC<FarmerDashboardProps> = ({
  activeSlug,
  onNavigate,
}) => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [kpis, setKpis] = useState<DashboardKpis>({
    activeCycles: 0,
    monthlyWater: 0,
    monthlyInputs: 0,
    openDebts: 0,
    pendingWages: 0,
    monthlySalesNet: 0,
  });
  const [daily, setDaily] = useState<DailySummary>({
    todayHarvestQty: 0,
    todaySalesYer: 0,
    todayCollectedDebts: 0,
  });

  const loadDashboard = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const monthStart = getStartOfMonthIso();
    const today = getTodayIso();

    try {
      const [
        cyclesRes,
        waterRes,
        inputsRes,
        debtsRes,
        wagesRes,
        salesRes,
        todayCyclesRes,
        todaySalesRes,
      ] = await Promise.all([
        supabase
          .from('farm_cycles')
          .select('id, status')
          .eq('tenant_slug', cleanSlug)
          .in('status', ['growing', 'ready']),
        supabase
          .from('farm_water')
          .select('total_yer')
          .eq('tenant_slug', cleanSlug)
          .gte('purchase_date', monthStart),
        supabase
          .from('farm_inputs')
          .select('total_yer')
          .eq('tenant_slug', cleanSlug)
          .gte('purchase_date', monthStart),
        supabase
          .from('farm_debts')
          .select('remaining_amount, total_amount, paid_amount, status, updated_at')
          .eq('tenant_slug', cleanSlug),
        supabase
          .from('farm_wages')
          .select('net_amount, amount, paid_amount, payment_status')
          .eq('tenant_slug', cleanSlug)
          .in('payment_status', ['آجل', 'جزئي']),
        supabase
          .from('farm_sales')
          .select('net_profit, total_yer, sale_date')
          .eq('tenant_slug', cleanSlug)
          .gte('sale_date', monthStart),
        supabase
          .from('farm_cycles')
          .select('harvest_quantity')
          .eq('tenant_slug', cleanSlug)
          .eq('actual_harvest_date', today),
        supabase
          .from('farm_sales')
          .select('total_yer')
          .eq('tenant_slug', cleanSlug)
          .eq('sale_date', today),
      ]);

      const firstErr =
        cyclesRes.error ||
        waterRes.error ||
        inputsRes.error ||
        salesRes.error;
      if (firstErr && firstErr.code !== '42P01') {
        setError(`تنبيه: ${firstErr.message}`);
      }

      const activeCycles = Array.isArray(cyclesRes.data) ? cyclesRes.data.length : 0;
      const monthlyWater = (waterRes.data || []).reduce(
        (sum: number, row: any) => sum + (Number(row.total_yer) || 0),
        0
      );
      const monthlyInputs = (inputsRes.data || []).reduce(
        (sum: number, row: any) => sum + (Number(row.total_yer) || 0),
        0
      );
      const allDebts = Array.isArray(debtsRes.data) ? debtsRes.data : [];
      const openDebts = allDebts
        .filter((d: any) => String(d.status || '').toLowerCase() === 'open')
        .reduce((sum: number, d: any) => {
          const rem =
            d.remaining_amount !== undefined && d.remaining_amount !== null
              ? Number(d.remaining_amount)
              : (Number(d.total_amount) || 0) - (Number(d.paid_amount) || 0);
          return sum + Math.max(0, rem || 0);
        }, 0);
      const todayCollectedDebts = allDebts
        .filter((d: any) => String(d.updated_at || '').slice(0, 10) === today)
        .reduce((sum: number, d: any) => sum + (Number(d.paid_amount) || 0), 0);

      const pendingWages = (wagesRes.data || []).reduce((sum: number, w: any) => {
        const base = Number(w.net_amount ?? w.amount ?? 0) || 0;
        const paid = Number(w.paid_amount ?? 0) || 0;
        return sum + Math.max(0, base - paid);
      }, 0);

      const monthlySalesNet = (salesRes.data || []).reduce(
        (sum: number, s: any) => sum + (Number(s.net_profit ?? s.total_yer ?? 0) || 0),
        0
      );

      const todayHarvestQty = (todayCyclesRes.data || []).reduce(
        (sum: number, c: any) => sum + (Number(c.harvest_quantity) || 0),
        0
      );
      const todaySalesYer = (todaySalesRes.data || []).reduce(
        (sum: number, s: any) => sum + (Number(s.total_yer) || 0),
        0
      );

      setKpis({
        activeCycles,
        monthlyWater,
        monthlyInputs,
        openDebts,
        pendingWages,
        monthlySalesNet,
      });
      setDaily({
        todayHarvestQty,
        todaySalesYer,
        todayCollectedDebts,
      });
    } catch (err: any) {
      setError(err?.message || 'تعذر تحميل بيانات لوحة المزرعة');
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleGo = (view: string) => {
    if (onNavigate) {
      onNavigate(view);
      return;
    }
    navigate(`/qat-farm?view=${view}`);
  };

  const kpiCards = [
    {
      label: 'دورات نشطة',
      icon: '🌿',
      value: kpis.activeCycles.toLocaleString(),
      suffix: 'دورة',
      accent: 'border-emerald-500/40 text-emerald-300',
      view: 'cycles',
    },
    {
      label: 'مصروف المياه (الشهر)',
      icon: '💧',
      value: kpis.monthlyWater.toLocaleString(),
      suffix: 'ر.ي',
      accent: 'border-sky-500/40 text-sky-300',
      view: 'water',
    },
    {
      label: 'مصروف المدخلات (الشهر)',
      icon: '🌱',
      value: kpis.monthlyInputs.toLocaleString(),
      suffix: 'ر.ي',
      accent: 'border-teal-500/40 text-teal-300',
      view: 'inputs',
    },
    {
      label: 'الديون القائمة',
      icon: '💰',
      value: kpis.openDebts.toLocaleString(),
      suffix: 'ر.ي',
      accent: 'border-rose-500/40 text-rose-300',
      view: 'debts',
    },
    {
      label: 'أجور معلقة',
      icon: '👷',
      value: kpis.pendingWages.toLocaleString(),
      suffix: 'ر.ي',
      accent: 'border-amber-500/40 text-amber-300',
      view: 'workers',
    },
    {
      label: 'صافي أرباح المبيعات (الشهر)',
      icon: '💵',
      value: kpis.monthlySalesNet.toLocaleString(),
      suffix: 'ر.ي',
      accent: 'border-[#C9A227]/60 text-[#C9A227]',
      view: 'sales',
    },
  ];

  return (
    <div
      className="p-4 sm:p-6 pb-20 max-w-7xl mx-auto space-y-6 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      {/* Header */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#C9A227] flex items-center gap-2">
            <span>🌿</span>
            <span>لوحة مزارع القات</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            متابعة الدورات الزراعية والمياه والمدخلات والديون والعمال والمبيعات —{' '}
            <span className="font-mono text-[#C9A227]">{activeSlug}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/15 text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          {loading ? '⏳ جاري التحديث...' : '🔄 تحديث البيانات'}
        </button>
      </div>

      {error && (
        <div className="bg-amber-950/60 border border-amber-500/40 text-amber-200 px-4 py-3 rounded-xl text-xs font-bold">
          {error}
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => handleGo(card.view)}
            className={`bg-[#112240] border ${card.accent} rounded-2xl p-5 text-right shadow-lg hover:scale-[1.01] transition cursor-pointer`}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold text-slate-300">{card.label}</span>
              <span className="text-2xl" aria-hidden="true">
                {card.icon}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black font-mono text-white">
                {loading ? '...' : card.value}
              </span>
              <span className="text-xs text-slate-400 font-bold">{card.suffix}</span>
            </div>
          </button>
        ))}
      </div>

      {/* 8 Quick Navigation Buttons */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-3">
        <h2 className="text-sm font-black text-[#C9A227]">الوصول السريع</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {QUICK_NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleGo(item.view)}
              className="min-h-[48px] px-3 py-3 rounded-xl bg-[#0A192F] hover:bg-[#C9A227] text-[#C9A227] hover:text-[#0A192F] border border-[#C9A227]/40 text-xs sm:text-sm font-bold transition cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Daily Report */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-black text-white">📅 التقرير اليومي السريع</h2>
          <span className="text-[11px] font-mono text-slate-400">{getTodayIso()}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#0A192F] border border-emerald-500/30 rounded-xl p-4">
            <div className="text-xs text-slate-400 mb-1">🌿 قطف اليوم</div>
            <div className="text-xl font-black font-mono text-emerald-300">
              {loading ? '...' : daily.todayHarvestQty.toLocaleString()}{' '}
              <span className="text-xs font-normal text-slate-400">وحدة</span>
            </div>
          </div>
          <div className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl p-4">
            <div className="text-xs text-slate-400 mb-1">💵 بيع اليوم</div>
            <div className="text-xl font-black font-mono text-[#C9A227]">
              {loading ? '...' : daily.todaySalesYer.toLocaleString()}{' '}
              <span className="text-xs font-normal text-slate-400">ر.ي</span>
            </div>
          </div>
          <div className="bg-[#0A192F] border border-sky-500/30 rounded-xl p-4">
            <div className="text-xs text-slate-400 mb-1">💰 تحصيل اليوم</div>
            <div className="text-xl font-black font-mono text-sky-300">
              {loading ? '...' : daily.todayCollectedDebts.toLocaleString()}{' '}
              <span className="text-xs font-normal text-slate-400">ر.ي</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FarmerDashboard;
