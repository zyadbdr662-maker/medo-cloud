import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { QAT_FARMING_CONFIG } from '../../config/qatFarmingConfig';

export interface QatReportsViewProps {
  activeSlug: string;
  branchId: string;
  onBack?: () => void;
}

type PeriodKey = 'today' | 'week' | 'month' | 'year' | 'custom';

const toIsoDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getPeriodDates = (period: PeriodKey, customFrom: string, customTo: string) => {
  const now = new Date();
  const todayStr = toIsoDate(now);
  if (period === 'today') return { from: todayStr, to: todayStr };
  if (period === 'week') {
    const start = new Date(now);
    start.setDate(now.getDate() - 6);
    return { from: toIsoDate(start), to: todayStr };
  }
  if (period === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: toIsoDate(start), to: todayStr };
  }
  if (period === 'year') {
    const start = new Date(now.getFullYear(), 0, 1);
    return { from: toIsoDate(start), to: todayStr };
  }
  return { from: customFrom || todayStr, to: customTo || todayStr };
};

const exportCSV = (rows: Record<string, any>[], filename: string): void => {
  const bom = '\uFEFF';
  if (!rows || rows.length === 0) {
    const blob = new Blob([bom + 'لا توجد بيانات\n'], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return;
  }

  const headers = Object.keys(rows[0]);
  const escapeCell = (val: any) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ];
  const blob = new Blob([bom + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const QatReportsView: React.FC<QatReportsViewProps> = ({
  activeSlug,
  branchId,
  onBack,
}) => {
  const todayStr = useMemo(() => toIsoDate(new Date()), []);
  const monthStartStr = useMemo(() => {
    const now = new Date();
    return toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
  }, []);

  const [period, setPeriod] = useState<PeriodKey>('month');
  const [customFrom, setCustomFrom] = useState<string>(monthStartStr);
  const [customTo, setCustomTo] = useState<string>(todayStr);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [cycles, setCycles] = useState<any[]>([]);
  const [waterRows, setWaterRows] = useState<any[]>([]);
  const [inputRows, setInputRows] = useState<any[]>([]);
  const [debts, setDebts] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [wages, setWages] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);

  // 6-month un-filtered historical slices for monthly chart & daily summary
  const [histSales, setHistSales] = useState<any[]>([]);
  const [histWater, setHistWater] = useState<any[]>([]);
  const [histInputs, setHistInputs] = useState<any[]>([]);
  const [histWages, setHistWages] = useState<any[]>([]);

  const showToast = useCallback((msg: string) => {
    if (toastRef.current) clearTimeout(toastRef.current);
    setToast(msg);
    toastRef.current = setTimeout(() => {
      setToast(null);
      toastRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastRef.current) clearTimeout(toastRef.current);
    };
  }, []);

  const { from: fromDate, to: toDate } = useMemo(
    () => getPeriodDates(period, customFrom, customTo),
    [period, customFrom, customTo]
  );

  const sixMonthsAgoStr = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 5);
    d.setDate(1);
    return toIsoDate(d);
  }, []);

  const loadReports = useCallback(async () => {
    const cleanSlug = (activeSlug || '').trim().toLowerCase();
    if (!cleanSlug) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [
        cyclesRes,
        waterRes,
        inputsRes,
        debtsRes,
        workersRes,
        wagesRes,
        salesRes,
        hSalesRes,
        hWaterRes,
        hInputsRes,
        hWagesRes,
      ] = await Promise.all([
        supabase.from('farm_cycles').select('*').eq('tenant_slug', cleanSlug),
        supabase
          .from('farm_water')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .gte('purchase_date', fromDate)
          .lte('purchase_date', toDate),
        supabase
          .from('farm_inputs')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .gte('purchase_date', fromDate)
          .lte('purchase_date', toDate),
        supabase.from('farm_debts').select('*').eq('tenant_slug', cleanSlug),
        supabase.from('farm_workers').select('*').eq('tenant_slug', cleanSlug),
        supabase
          .from('farm_wages')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .gte('work_date', fromDate)
          .lte('work_date', toDate),
        supabase
          .from('farm_sales')
          .select('*')
          .eq('tenant_slug', cleanSlug)
          .gte('sale_date', fromDate)
          .lte('sale_date', toDate),
        supabase
          .from('farm_sales')
          .select('sale_date, total_yer')
          .eq('tenant_slug', cleanSlug)
          .gte('sale_date', sixMonthsAgoStr),
        supabase
          .from('farm_water')
          .select('purchase_date, total_yer')
          .eq('tenant_slug', cleanSlug)
          .gte('purchase_date', sixMonthsAgoStr),
        supabase
          .from('farm_inputs')
          .select('purchase_date, total_yer')
          .eq('tenant_slug', cleanSlug)
          .gte('purchase_date', sixMonthsAgoStr),
        supabase
          .from('farm_wages')
          .select('work_date, total_wage')
          .eq('tenant_slug', cleanSlug)
          .gte('work_date', sixMonthsAgoStr),
      ]);

      const firstErr =
        cyclesRes.error ||
        waterRes.error ||
        inputsRes.error ||
        debtsRes.error ||
        workersRes.error ||
        wagesRes.error ||
        salesRes.error;
      if (firstErr) {
        setError(`تنبيه أثناء جلب بعض التقارير: ${firstErr.message}`);
      }

      setCycles(cyclesRes.data || []);
      setWaterRows(waterRes.data || []);
      setInputRows(inputsRes.data || []);
      setDebts(debtsRes.data || []);
      setWorkers(workersRes.data || []);
      setWages(wagesRes.data || []);
      setSales(salesRes.data || []);
      setHistSales(hSalesRes.data || []);
      setHistWater(hWaterRes.data || []);
      setHistInputs(hInputsRes.data || []);
      setHistWages(hWagesRes.data || []);
    } catch (err: any) {
      setError(err?.message || 'حدث خطأ غير متوقع أثناء تحميل التقارير');
    } finally {
      setLoading(false);
    }
  }, [activeSlug, fromDate, toDate, sixMonthsAgoStr]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  // Helper to resolve sale profit safely
  const getSaleProfit = (s: any): number => {
    if (s.profit !== undefined && s.profit !== null) return Number(s.profit) || 0;
    if (s.net_profit !== undefined && s.net_profit !== null) return Number(s.net_profit) || 0;
    return (Number(s.total_yer) || 0) - (Number(s.cost_basis) || 0);
  };

  // KPI calculations
  const kpis = useMemo(() => {
    const totalSales = sales.reduce((sum, s) => sum + (Number(s.total_yer) || 0), 0);
    const totalProfit = sales.reduce((sum, s) => sum + getSaleProfit(s), 0);
    const totalWater = waterRows.reduce((sum, w) => sum + (Number(w.total_yer) || 0), 0);
    const totalInputs = inputRows.reduce((sum, i) => sum + (Number(i.total_yer) || 0), 0);
    const totalWages = wages.reduce((sum, w) => sum + (Number(w.total_wage) || 0), 0);
    const totalCosts = totalWater + totalInputs + totalWages;
    const openDebts = debts
      .filter((d) => ['open', 'partial'].includes(String(d.status || '').toLowerCase()))
      .reduce((sum, d) => {
        const rem =
          d.remaining !== undefined && d.remaining !== null
            ? Number(d.remaining)
            : (Number(d.amount_yer) || 0) - (Number(d.paid_amount) || 0);
        return sum + Math.max(0, rem || 0);
      }, 0);
    const totalProduction = cycles
      .filter((c) => String(c.status || '').toLowerCase() === 'harvested')
      .reduce((sum, c) => sum + (Number(c.harvest_quantity) || 0), 0);
    const netProfit = totalSales - totalCosts;

    return {
      totalSales,
      totalProfit,
      totalWater,
      totalInputs,
      totalWages,
      totalCosts,
      openDebts,
      totalProduction,
      netProfit,
    };
  }, [sales, waterRows, inputRows, wages, debts, cycles]);

  // C) Sales grouped by cycle_type + Local vs Export
  const salesByCycleType = useMemo(() => {
    const map = new Map<
      string,
      { cycleType: string; count: number; qarf: number; totalYer: number; profit: number }
    >();
    QAT_FARMING_CONFIG.cycleTypes.forEach((ct) =>
      map.set(ct, { cycleType: ct, count: 0, qarf: 0, totalYer: 0, profit: 0 })
    );
    sales.forEach((s) => {
      const ct = String(s.cycle_type || 'أخرى');
      const cur = map.get(ct) || { cycleType: ct, count: 0, qarf: 0, totalYer: 0, profit: 0 };
      const q =
        s.quantity_qarf !== undefined && s.quantity_qarf !== null
          ? Number(s.quantity_qarf) || 0
          : s.unit_type === 'قرف'
          ? Number(s.quantity) || 0
          : s.unit_type === 'ربطة'
          ? (Number(s.quantity) || 0) / 8
          : 0;
      cur.count += 1;
      cur.qarf += q;
      cur.totalYer += Number(s.total_yer) || 0;
      cur.profit += getSaleProfit(s);
      map.set(ct, cur);
    });
    return Array.from(map.values()).map((r) => ({
      ...r,
      marginPct: r.totalYer > 0 ? Math.round((r.profit / r.totalYer) * 100) : 0,
    }));
  }, [sales]);

  const channelSplit = useMemo(() => {
    const localTotal = sales
      .filter((s) => s.sale_channel === 'محلي')
      .reduce((sum, s) => sum + (Number(s.total_yer) || 0), 0);
    const exportTotal = sales
      .filter((s) => s.sale_channel === 'تصدير')
      .reduce((sum, s) => sum + (Number(s.total_yer) || 0), 0);
    const grand = localTotal + exportTotal;
    return {
      localTotal,
      exportTotal,
      localPct: grand > 0 ? Math.round((localTotal / grand) * 100) : 0,
      exportPct: grand > 0 ? Math.round((exportTotal / grand) * 100) : 0,
    };
  }, [sales]);

  // D) Production report by cycle_type
  const productionByCycleType = useMemo(() => {
    const map = new Map<string, { cycleType: string; count: number; harvest: number; cost: number }>();
    cycles.forEach((c) => {
      const ct = String(c.cycle_type || 'أخرى');
      const cur = map.get(ct) || { cycleType: ct, count: 0, harvest: 0, cost: 0 };
      const cost =
        c.cost_total !== undefined && c.cost_total !== null
          ? Number(c.cost_total) || 0
          : (Number(c.cost_water) || 0) +
            (Number(c.cost_inputs) || 0) +
            (Number(c.cost_labor) || 0);
      cur.count += 1;
      cur.harvest += Number(c.harvest_quantity) || 0;
      cur.cost += cost;
      map.set(ct, cur);
    });
    const list = Array.from(map.values()).map((r) => ({
      ...r,
      avgUnitCost: r.harvest > 0 ? Math.round(r.cost / r.harvest) : 0,
    }));
    const totals = list.reduce(
      (acc, r) => ({
        count: acc.count + r.count,
        harvest: acc.harvest + r.harvest,
        cost: acc.cost + r.cost,
      }),
      { count: 0, harvest: 0, cost: 0 }
    );
    return { list, totals };
  }, [cycles]);

  // E) Costs percentages & Pie chart
  const costsBreakdown = useMemo(() => {
    const total = kpis.totalCosts || 0;
    const waterPct = total > 0 ? Math.round((kpis.totalWater / total) * 100) : 0;
    const inputsPct = total > 0 ? Math.round((kpis.totalInputs / total) * 100) : 0;
    const wagesPct = total > 0 ? Math.max(0, 100 - waterPct - inputsPct) : 0;
    return { total, waterPct, inputsPct, wagesPct };
  }, [kpis.totalCosts, kpis.totalWater, kpis.totalInputs]);

  // F) Debts report by creditor_type + overdue alert
  const debtsReport = useMemo(() => {
    const map = new Map<
      string,
      { creditorType: string; count: number; total: number; paid: number; remaining: number }
    >();
    QAT_FARMING_CONFIG.creditorTypes.forEach((ct) =>
      map.set(ct, { creditorType: ct, count: 0, total: 0, paid: 0, remaining: 0 })
    );
    let overdueCount = 0;
    let overdueAmount = 0;

    debts.forEach((d) => {
      const ct = String(d.creditor_type || 'أخرى');
      const cur = map.get(ct) || { creditorType: ct, count: 0, total: 0, paid: 0, remaining: 0 };
      const total = Number(d.amount_yer) || 0;
      const paid = Number(d.paid_amount) || 0;
      const rem =
        d.remaining !== undefined && d.remaining !== null
          ? Number(d.remaining) || 0
          : Math.max(0, total - paid);
      cur.count += 1;
      cur.total += total;
      cur.paid += paid;
      cur.remaining += rem;
      map.set(ct, cur);

      if (
        d.due_date &&
        String(d.due_date).slice(0, 10) < todayStr &&
        String(d.status || '').toLowerCase() !== 'paid'
      ) {
        overdueCount += 1;
        overdueAmount += rem;
      }
    });

    const list = Array.from(map.values()).map((r) => ({
      ...r,
      paidPct: r.total > 0 ? Math.round((r.paid / r.total) * 100) : 0,
    }));
    return { list, overdueCount, overdueAmount };
  }, [debts, todayStr]);

  // G) Workers report + distribution by worker_type
  const workersReport = useMemo(() => {
    const map = new Map<
      string,
      { workerName: string; days: number; totalWage: number; paid: number; remaining: number }
    >();
    wages.forEach((w) => {
      const name = String(w.worker_name || 'عامل غير محدد');
      const cur = map.get(name) || { workerName: name, days: 0, totalWage: 0, paid: 0, remaining: 0 };
      const total = Number(w.total_wage) || 0;
      const paid =
        w.payment_status === 'مدفوع'
          ? total
          : Number(w.paid_amount) || 0;
      const rem =
        w.remaining !== undefined && w.remaining !== null
          ? Number(w.remaining) || 0
          : Math.max(0, total - paid);
      cur.days += 1;
      cur.totalWage += total;
      cur.paid += paid;
      cur.remaining += rem;
      map.set(name, cur);
    });
    const list = Array.from(map.values());
    const totalWages = list.reduce((s, r) => s + r.totalWage, 0);
    const totalRemaining = list.reduce((s, r) => s + r.remaining, 0);

    const byTypeMap = new Map<string, number>();
    workers.forEach((wk) => {
      const t = String(wk.worker_type || 'أخرى');
      byTypeMap.set(t, (byTypeMap.get(t) || 0) + 1);
    });
    const byType = Array.from(byTypeMap.entries()).map(([type, count]) => ({ type, count }));

    return { list, totalWorkers: workers.length, totalWages, totalRemaining, byType };
  }, [wages, workers]);

  // H) Daily Report (today)
  const dailyReport = useMemo(() => {
    const harvestToday = cycles
      .filter((c) => String(c.actual_harvest_date || '').slice(0, 10) === todayStr)
      .reduce((s, c) => s + (Number(c.harvest_quantity) || 0), 0);
    const salesToday = histSales
      .filter((s) => String(s.sale_date || '').slice(0, 10) === todayStr)
      .reduce((s, x) => s + (Number(x.total_yer) || 0), 0);
    const newDebtsToday = debts.filter(
      (d) => String(d.created_at || '').slice(0, 10) === todayStr
    ).length;
    const wagesToday = histWages
      .filter((w) => String(w.work_date || '').slice(0, 10) === todayStr)
      .reduce((s, w) => s + (Number(w.total_wage) || 0), 0);
    return { harvestToday, salesToday, newDebtsToday, wagesToday };
  }, [cycles, histSales, debts, histWages, todayStr]);

  // I) Monthly Report (last 6 months)
  const monthlySeries = useMemo(() => {
    const months: { key: string; label: string; sales: number; costs: number }[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      months.push({ key, label: key, sales: 0, costs: 0 });
    }
    const idxMap = new Map(months.map((m, idx) => [m.key, idx]));

    histSales.forEach((s) => {
      const k = String(s.sale_date || '').slice(0, 7);
      const idx = idxMap.get(k);
      if (idx !== undefined) months[idx].sales += Number(s.total_yer) || 0;
    });
    histWater.forEach((w) => {
      const k = String(w.purchase_date || '').slice(0, 7);
      const idx = idxMap.get(k);
      if (idx !== undefined) months[idx].costs += Number(w.total_yer) || 0;
    });
    histInputs.forEach((inp) => {
      const k = String(inp.purchase_date || '').slice(0, 7);
      const idx = idxMap.get(k);
      if (idx !== undefined) months[idx].costs += Number(inp.total_yer) || 0;
    });
    histWages.forEach((wg) => {
      const k = String(wg.work_date || '').slice(0, 7);
      const idx = idxMap.get(k);
      if (idx !== undefined) months[idx].costs += Number(wg.total_wage) || 0;
    });

    const maxSales = Math.max(1, ...months.map((m) => m.sales));
    const maxCosts = Math.max(1, ...months.map((m) => m.costs));
    return { months, maxSales, maxCosts };
  }, [histSales, histWater, histInputs, histWages]);

  const handleExportAllCSV = () => {
    try {
      exportCSV(
        salesByCycleType.map((r) => ({
          نوع_الدورة: r.cycleType,
          عدد_الصفقات: r.count,
          الكمية_قرف: r.qarf.toFixed(2),
          الإجمالي_ر_ي: r.totalYer,
          الأرباح: r.profit,
          هامش_الربح_بالمئة: r.marginPct,
        })),
        `qat_sales_report_${fromDate}_${toDate}.csv`
      );
      exportCSV(
        [
          { البند: 'المياه', المبلغ_ر_ي: kpis.totalWater, النسبة_بالمئة: costsBreakdown.waterPct },
          { البند: 'المدخلات', المبلغ_ر_ي: kpis.totalInputs, النسبة_بالمئة: costsBreakdown.inputsPct },
          { البند: 'الأجور', المبلغ_ر_ي: kpis.totalWages, النسبة_بالمئة: costsBreakdown.wagesPct },
          { البند: 'الإجمالي', المبلغ_ر_ي: kpis.totalCosts, النسبة_بالمئة: 100 },
        ],
        `qat_costs_report_${fromDate}_${toDate}.csv`
      );
      exportCSV(
        debtsReport.list.map((d) => ({
          نوع_الدائن: d.creditorType,
          عدد_الديون: d.count,
          الإجمالي: d.total,
          المسدد: d.paid,
          المتبقي: d.remaining,
          نسبة_السداد_بالمئة: d.paidPct,
        })),
        `qat_debts_report_${fromDate}_${toDate}.csv`
      );
      exportCSV(
        workersReport.list.map((w) => ({
          العامل: w.workerName,
          عدد_الأيام: w.days,
          إجمالي_الأجر: w.totalWage,
          المدفوع: w.paid,
          المتبقي: w.remaining,
        })),
        `qat_workers_report_${fromDate}_${toDate}.csv`
      );
      showToast('✅ تم تصدير 4 ملفات CSV بنجاح');
    } catch (err: any) {
      showToast(`❌ تعذر التصدير: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  return (
    <div
      className="p-4 sm:p-6 pb-20 max-w-7xl mx-auto space-y-6 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
      data-branch={branchId || ''}
    >
      {/* Header & Filter Bar */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#C9A227]">
              📊 التقارير الزراعية الشاملة
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              ملخص المبيعات والتكاليف والأرباح والإنتاج والديون والعمال —{' '}
              <span className="font-mono text-[#C9A227]">{fromDate}</span> إلى{' '}
              <span className="font-mono text-[#C9A227]">{toDate}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => void loadReports()}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/15 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              🔄 تحديث
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-white hover:border-[#C9A227]/50 text-xs font-bold cursor-pointer"
            >
              🖨️ طباعة
            </button>
            <button
              type="button"
              onClick={handleExportAllCSV}
              className="px-4 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 text-xs font-black cursor-pointer"
            >
              💾 تصدير CSV
            </button>
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="px-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-slate-200 text-xs font-bold cursor-pointer"
              >
                رجوع
              </button>
            )}
          </div>
        </div>

        {/* Period Buttons */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {[
            { key: 'today', label: 'اليوم' },
            { key: 'week', label: 'هذا الأسبوع' },
            { key: 'month', label: 'هذا الشهر' },
            { key: 'year', label: 'هذا العام' },
            { key: 'custom', label: 'فترة مخصصة' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setPeriod(item.key as PeriodKey)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition ${
                period === item.key
                  ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                  : 'bg-[#0A192F] text-slate-300 border-[#1E3A5F] hover:border-[#C9A227]/40'
              }`}
            >
              {item.label}
            </button>
          ))}
          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 mr-2">
              <label className="text-xs text-slate-300">من:</label>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
              />
              <label className="text-xs text-slate-300">إلى:</label>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="bg-[#0A192F] border border-[#1E3A5F] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
              />
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold">
          {error}
        </div>
      )}

      {loading && (
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 text-center text-sm font-bold text-[#C9A227]">
          ⏳ جاري احتساب التقارير الزراعية...
        </div>
      )}

      {/* B) 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: '💵 إجمالي المبيعات', value: kpis.totalSales, suffix: 'ر.ي', color: 'text-[#10b981]' },
          { label: '📈 إجمالي الأرباح', value: kpis.totalProfit, suffix: 'ر.ي', color: 'text-[#C9A227]' },
          { label: '💧 إجمالي تكاليف المياه', value: kpis.totalWater, suffix: 'ر.ي', color: 'text-[#ef4444]' },
          { label: '🌱 إجمالي تكاليف المدخلات', value: kpis.totalInputs, suffix: 'ر.ي', color: 'text-[#ef4444]' },
          { label: '👷 إجمالي أجور العمال', value: kpis.totalWages, suffix: 'ر.ي', color: 'text-[#ef4444]' },
          { label: '💰 إجمالي الديون القائمة', value: kpis.openDebts, suffix: 'ر.ي', color: 'text-[#F59E0B]' },
          { label: '🌿 إجمالي الإنتاج', value: kpis.totalProduction, suffix: 'وحدة', color: 'text-[#10b981]' },
          {
            label: '📊 صافي الربح',
            value: kpis.netProfit,
            suffix: 'ر.ي',
            color: kpis.netProfit >= 0 ? 'text-[#C9A227]' : 'text-[#ef4444]',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 text-center shadow-lg"
          >
            <div className="text-xs font-bold text-slate-300 mb-2">{card.label}</div>
            <div className={`text-2xl font-bold font-mono ${card.color}`}>
              {card.value.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">{card.suffix}</div>
          </div>
        ))}
      </div>

      {/* C) Sales Report */}
      <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#C9A227]">💵 تقرير المبيعات حسب نوع الدورة</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-white text-right min-w-[640px]">
            <thead className="bg-[#0A192F] text-[#C9A227]">
              <tr>
                <th className="py-2.5 px-3 font-bold">نوع الدورة</th>
                <th className="py-2.5 px-3 font-bold">عدد الصفقات</th>
                <th className="py-2.5 px-3 font-bold">الكمية (قرف)</th>
                <th className="py-2.5 px-3 font-bold">المبلغ (YER)</th>
                <th className="py-2.5 px-3 font-bold">الأرباح</th>
                <th className="py-2.5 px-3 font-bold">هامش الربح %</th>
              </tr>
            </thead>
            <tbody>
              {salesByCycleType.map((r, idx) => (
                <tr key={r.cycleType} className={idx % 2 === 1 ? 'bg-[#0A192F]/40' : ''}>
                  <td className="py-2.5 px-3 font-bold">{r.cycleType}</td>
                  <td className="py-2.5 px-3 font-mono">{r.count}</td>
                  <td className="py-2.5 px-3 font-mono">{r.qarf.toFixed(2)}</td>
                  <td className="py-2.5 px-3 font-mono text-[#10b981]">
                    {r.totalYer.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#C9A227]">
                    {r.profit.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 font-mono">{r.marginPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Local vs Export Bar */}
        <div className="space-y-2 pt-2">
          <div className="flex flex-wrap justify-between text-xs font-bold">
            <span className="text-[#10b981]">
              محلي: {channelSplit.localTotal.toLocaleString()} ر.ي ({channelSplit.localPct}%)
            </span>
            <span className="text-[#C9A227]">
              تصدير: {channelSplit.exportTotal.toLocaleString()} ر.ي ({channelSplit.exportPct}%)
            </span>
          </div>
          <div className="w-full bg-[#0A192F] h-3 rounded-full overflow-hidden flex">
            <div
              className="h-3 bg-[#10b981]"
              style={{ width: `${channelSplit.localPct}%` }}
            />
            <div
              className="h-3 bg-[#C9A227]"
              style={{ width: `${channelSplit.exportPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* D) Production Report */}
      <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#C9A227]">🌿 تقرير الإنتاج (المغارس)</h2>
        {productionByCycleType.list.length === 0 ? (
          <div className="text-xs text-slate-400 py-4 text-center">لا توجد دورات مسجلة.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-white text-right min-w-[600px]">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">نوع الدورة</th>
                  <th className="py-2.5 px-3 font-bold">عدد الدورات</th>
                  <th className="py-2.5 px-3 font-bold">إجمالي الحصاد</th>
                  <th className="py-2.5 px-3 font-bold">إجمالي التكلفة</th>
                  <th className="py-2.5 px-3 font-bold">متوسط تكلفة الوحدة</th>
                </tr>
              </thead>
              <tbody>
                {productionByCycleType.list.map((r, idx) => (
                  <tr key={r.cycleType} className={idx % 2 === 1 ? 'bg-[#0A192F]/40' : ''}>
                    <td className="py-2.5 px-3 font-bold">{r.cycleType}</td>
                    <td className="py-2.5 px-3 font-mono">{r.count}</td>
                    <td className="py-2.5 px-3 font-mono text-[#10b981]">
                      {r.harvest.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#ef4444]">
                      {r.cost.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#C9A227]">
                      {r.avgUnitCost.toLocaleString()}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#0A192F] font-bold border-t border-[#C9A227]/40">
                  <td className="py-2.5 px-3 text-[#C9A227]">الإجمالي</td>
                  <td className="py-2.5 px-3 font-mono">{productionByCycleType.totals.count}</td>
                  <td className="py-2.5 px-3 font-mono text-[#10b981]">
                    {productionByCycleType.totals.harvest.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#ef4444]">
                    {productionByCycleType.totals.cost.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 font-mono">—</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* E) Costs Report + Pie Chart */}
      <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#C9A227]">📉 تقرير التكاليف وتوزيعها</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-3 text-sm">
            {[
              { label: '💧 تكلفة المياه', value: kpis.totalWater, pct: costsBreakdown.waterPct, color: '#38bdf8' },
              { label: '🌱 تكلفة المدخلات', value: kpis.totalInputs, pct: costsBreakdown.inputsPct, color: '#10b981' },
              { label: '👷 تكلفة الأجور', value: kpis.totalWages, pct: costsBreakdown.wagesPct, color: '#ef4444' },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span>{item.label}</span>
                  <span className="font-mono">
                    {item.value.toLocaleString()} ر.ي ({item.pct}%)
                  </span>
                </div>
                <div className="w-full bg-[#0A192F] h-3 rounded-full overflow-hidden">
                  <div
                    className="h-3 rounded-full"
                    style={{ width: `${item.pct}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
            <div className="pt-2 border-t border-[#1E3A5F] flex justify-between font-bold text-[#C9A227]">
              <span>إجمالي التكاليف</span>
              <span className="font-mono">{costsBreakdown.total.toLocaleString()} ر.ي</span>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center gap-3">
            <div
              className="w-40 h-40 rounded-full border-4 border-[#0A192F] shadow-xl"
              style={{
                background:
                  costsBreakdown.total > 0
                    ? `conic-gradient(#38bdf8 0% ${costsBreakdown.waterPct}%, #10b981 ${costsBreakdown.waterPct}% ${
                        costsBreakdown.waterPct + costsBreakdown.inputsPct
                      }%, #ef4444 ${costsBreakdown.waterPct + costsBreakdown.inputsPct}% 100%)`
                    : '#0A192F',
              }}
              aria-label="مخطط دائري لتوزيع التكاليف"
            />
            <div className="flex flex-wrap justify-center gap-3 text-[11px] text-slate-300">
              <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-400 ml-1" />مياه</span>
              <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 ml-1" />مدخلات</span>
              <span><span className="inline-block w-2.5 h-2.5 rounded-full bg-red-500 ml-1" />أجور</span>
            </div>
          </div>
        </div>
      </section>

      {/* F) Debts Report */}
      <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#C9A227]">💰 تقرير الديون (حسب نوع الدائن)</h2>
        {debtsReport.overdueCount > 0 && (
          <div className="bg-[#F59E0B]/15 border border-[#F59E0B]/50 text-[#F59E0B] px-4 py-3 rounded-xl text-xs font-bold">
            ⚠️ تنبيه: يوجد {debtsReport.overdueCount} دين متأخر السداد بإجمالي{' '}
            <span className="font-mono">{debtsReport.overdueAmount.toLocaleString()}</span> ر.ي
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-white text-right min-w-[660px]">
            <thead className="bg-[#0A192F] text-[#C9A227]">
              <tr>
                <th className="py-2.5 px-3 font-bold">نوع الدائن</th>
                <th className="py-2.5 px-3 font-bold">عدد الديون</th>
                <th className="py-2.5 px-3 font-bold">إجمالي المبلغ</th>
                <th className="py-2.5 px-3 font-bold">المسدد</th>
                <th className="py-2.5 px-3 font-bold">المتبقي</th>
                <th className="py-2.5 px-3 font-bold">نسبة السداد</th>
              </tr>
            </thead>
            <tbody>
              {debtsReport.list.map((d, idx) => (
                <tr key={d.creditorType} className={idx % 2 === 1 ? 'bg-[#0A192F]/40' : ''}>
                  <td className="py-2.5 px-3 font-bold">{d.creditorType}</td>
                  <td className="py-2.5 px-3 font-mono">{d.count}</td>
                  <td className="py-2.5 px-3 font-mono">{d.total.toLocaleString()}</td>
                  <td className="py-2.5 px-3 font-mono text-[#10b981]">{d.paid.toLocaleString()}</td>
                  <td className="py-2.5 px-3 font-mono text-[#F59E0B]">
                    {d.remaining.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-3 font-mono">{d.paidPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* G) Workers Report */}
      <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#C9A227]">👷 تقرير العمال والأجور</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-[#0A192F] text-slate-200 font-mono">
              العمال: {workersReport.totalWorkers}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#0A192F] text-[#C9A227] font-mono">
              الأجور: {workersReport.totalWages.toLocaleString()}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#0A192F] text-[#F59E0B] font-mono">
              المتبقي: {workersReport.totalRemaining.toLocaleString()}
            </span>
          </div>
        </div>
        {workersReport.byType.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            {workersReport.byType.map((item) => (
              <span
                key={item.type}
                className="px-3 py-1 rounded-full bg-[#0A192F] border border-[#C9A227]/30 text-slate-200"
              >
                {item.type}: <strong className="text-[#C9A227] font-mono">{item.count}</strong>
              </span>
            ))}
          </div>
        )}
        {workersReport.list.length === 0 ? (
          <div className="text-xs text-slate-400 py-4 text-center">لا توجد أجور خلال هذه الفترة.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-white text-right min-w-[580px]">
              <thead className="bg-[#0A192F] text-[#C9A227]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">اسم العامل</th>
                  <th className="py-2.5 px-3 font-bold">عدد الأيام</th>
                  <th className="py-2.5 px-3 font-bold">إجمالي الأجر</th>
                  <th className="py-2.5 px-3 font-bold">المدفوع</th>
                  <th className="py-2.5 px-3 font-bold">المتبقي</th>
                </tr>
              </thead>
              <tbody>
                {workersReport.list.map((w, idx) => (
                  <tr key={w.workerName} className={idx % 2 === 1 ? 'bg-[#0A192F]/40' : ''}>
                    <td className="py-2.5 px-3 font-bold">{w.workerName}</td>
                    <td className="py-2.5 px-3 font-mono">{w.days}</td>
                    <td className="py-2.5 px-3 font-mono text-[#C9A227]">
                      {w.totalWage.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#10b981]">
                      {w.paid.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#F59E0B]">
                      {w.remaining.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* H) Daily Report */}
      <section className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-5 space-y-4">
        <h2 className="text-base font-bold text-[#C9A227]">
          📅 التقرير اليومي ({todayStr})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0A192F] border border-[#10b981]/30 rounded-xl p-4 text-center">
            <div className="text-xs text-slate-400">🌿 قطف اليوم</div>
            <div className="text-2xl font-bold font-mono text-[#10b981] mt-1">
              {dailyReport.harvestToday.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl p-4 text-center">
            <div className="text-xs text-slate-400">💵 بيع اليوم</div>
            <div className="text-2xl font-bold font-mono text-[#C9A227] mt-1">
              {dailyReport.salesToday.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#0A192F] border border-[#F59E0B]/30 rounded-xl p-4 text-center">
            <div className="text-xs text-slate-400">💰 ديون جديدة اليوم</div>
            <div className="text-2xl font-bold font-mono text-[#F59E0B] mt-1">
              {dailyReport.newDebtsToday}
            </div>
          </div>
          <div className="bg-[#0A192F] border border-[#ef4444]/30 rounded-xl p-4 text-center">
            <div className="text-xs text-slate-400">👷 أجور اليوم</div>
            <div className="text-2xl font-bold font-mono text-[#ef4444] mt-1">
              {dailyReport.wagesToday.toLocaleString()}
            </div>
          </div>
        </div>
      </section>

      {/* I) Monthly Report (last 6 months CSS bar charts) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#112240] border border-[#10b981]/30 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-[#10b981]">📈 المبيعات الشهرية (آخر 6 أشهر)</h2>
          <div className="space-y-2.5">
            {monthlySeries.months.map((m) => (
              <div key={`s-${m.key}`} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-300">{m.label}</span>
                  <span className="text-[#10b981] font-bold">{m.sales.toLocaleString()} ر.ي</span>
                </div>
                <div className="w-full bg-[#0A192F] h-3 rounded-full overflow-hidden">
                  <div
                    className="h-3 bg-[#10b981] rounded-full"
                    style={{
                      width: `${m.sales > 0 ? Math.max(4, Math.round((m.sales / monthlySeries.maxSales) * 100)) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#112240] border border-[#ef4444]/30 rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold text-[#ef4444]">📉 التكاليف الشهرية (آخر 6 أشهر)</h2>
          <div className="space-y-2.5">
            {monthlySeries.months.map((m) => (
              <div key={`c-${m.key}`} className="space-y-1">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-300">{m.label}</span>
                  <span className="text-[#ef4444] font-bold">{m.costs.toLocaleString()} ر.ي</span>
                </div>
                <div className="w-full bg-[#0A192F] h-3 rounded-full overflow-hidden">
                  <div
                    className="h-3 bg-[#ef4444] rounded-full"
                    style={{
                      width: `${m.costs > 0 ? Math.max(4, Math.round((m.costs / monthlySeries.maxCosts) * 100)) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {toast && (
        <div
          role="status"
          className="fixed top-4 left-4 z-50 px-4 py-2.5 rounded-xl bg-[#112240] border border-[#C9A227]/60 text-[#C9A227] text-xs font-bold shadow-2xl print:hidden"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default QatReportsView;
