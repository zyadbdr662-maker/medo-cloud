import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileBarChart2,
  Loader2,
  Printer,
  ShieldCheck,
} from "lucide-react";
import {
  YEAR_POSITION_CONFIGS,
  fetchExpenseItemsByYear,
  fetchPositionStatementsByYear,
  verifyShareToken,
  type PartnershipShareReportSnapshot,
  type PositionManagedYear,
} from "../services/partnershipV2Service";

function fmt(n: number): string {
  return (Number(n) || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function r2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export const SharedPartnershipView: React.FC = () => {
  const { token = "" } = useParams<{ token: string }>();

  const [loading, setLoading] = useState(true);
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<PartnershipShareReportSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorReason(null);
      const res = await verifyShareToken(token);
      if (!active) return;

      if (!res.valid) {
        if (res.reason === "expired") setErrorReason("انتهت صلاحية الرابط");
        else if (res.reason === "inactive") setErrorReason("تم إلغاء تفعيل هذا الرابط");
        else setErrorReason("الرابط غير صالح أو انتهت صلاحيته");
        setLoading(false);
        return;
      }

      setExpiresAt(res.expiresAt);

      if (res.reportSnapshot) {
        setSnapshot(res.reportSnapshot);
        setLoading(false);
        return;
      }

      // Fallback: build read-only view from Supabase statements for the verified tenantSlug & fiscalYear
      try {
        const year = (
          [2022, 2023, 2024, 2025, 2026].includes(res.fiscalYear) ? res.fiscalYear : 2022
        ) as PositionManagedYear;
        const cfg = YEAR_POSITION_CONFIGS[year];
        const [statements, expItems] = await Promise.all([
          fetchPositionStatementsByYear(res.tenantSlug, year),
          fetchExpenseItemsByYear(res.tenantSlug, year),
        ]);

        const inc: any = statements.income || cfg.defaultIncome;
        const bal: any = statements.balanceSheet || cfg.defaultBalance;
        const sales = Number(inc.sales ?? cfg.defaultIncome.sales);
        const salesReturns = Number(inc.salesReturns ?? cfg.defaultIncome.salesReturns);
        const openingInventory = Number(inc.openingInventory ?? cfg.defaultIncome.openingInventory);
        const purchases = Number(inc.purchases ?? cfg.defaultIncome.purchases);
        const purchaseReturns = Number(inc.purchaseReturns ?? cfg.defaultIncome.purchaseReturns);
        const closingInventory = Number(inc.closingInventory ?? cfg.defaultIncome.closingInventory);
        const opex = Number(inc.opex ?? cfg.defaultIncome.opex);
        const fuelExpense = Number(inc.fuelExpense ?? 0);
        const rentExpense = Number(inc.rentExpense ?? 0);
        const badrSalary = Number(inc.badrSalary ?? cfg.defaultIncome.badrSalary);

        const netSales = r2(sales - salesReturns);
        const cogs = r2(openingInventory + purchases - purchaseReturns - closingInventory);
        const grossProfit = r2(netSales - cogs);
        const beforeMgmt = r2(grossProfit - opex - fuelExpense - rentExpense - badrSalary);
        const mgmtFee = r2(beforeMgmt > 0 ? beforeMgmt * 0.1 : 0);
        const netProfit = r2(beforeMgmt - mgmtFee);
        const totalDebit = r2(cogs + opex + fuelExpense + rentExpense + badrSalary + mgmtFee + Math.max(0, netProfit));
        const totalCredit = r2(netSales + Math.max(0, -netProfit));

        const cash = Number(bal.cash ?? cfg.defaultBalance.cash);
        const receivables = Number(bal.receivables ?? cfg.defaultBalance.receivables);
        const inventory = Number(bal.inventory ?? cfg.defaultBalance.inventory);
        const decor = Number(bal.decor ?? cfg.defaultBalance.decor);
        const payables = Number(bal.payables ?? cfg.defaultBalance.payables);
        const badrDebt = Number(bal.badrDebt ?? cfg.defaultBalance.badrDebt);
        const capital = Number(bal.capital ?? cfg.defaultBalance.capital);
        const retainedEarnings = Number(bal.retainedEarnings ?? cfg.defaultBalance.retainedEarnings);
        const totalAssets = r2(cash + receivables + inventory + decor);
        const totalLiabEquity = r2(payables + badrDebt + capital + retainedEarnings);
        const diff = r2(totalAssets - totalLiabEquity);

        if (!active) return;
        setSnapshot({
          companyName: res.tenantSlug,
          fiscalYear: year,
          periodStart: cfg.startDate,
          periodEnd: cfg.endDate,
          generatedAt: new Date().toISOString(),
          income: {
            sales,
            salesReturns,
            netSales,
            openingInventory,
            purchases,
            purchaseReturns,
            closingInventory,
            cogs,
            grossProfit,
            opex,
            fuelExpense,
            rentExpense,
            badrSalary,
            mgmtFee,
            netProfit,
            totalDebit,
            totalCredit,
            isBalanced: Math.abs(totalDebit - totalCredit) <= 0.05,
          },
          balanceSheet: {
            cash,
            receivables,
            inventory,
            decor,
            totalAssets,
            payables,
            badrDebt,
            capital,
            retainedEarnings,
            totalLiabEquity,
            diff,
            isBalanced: Math.abs(diff) <= 0.05,
          },
          expenses: {
            items: expItems,
            total: r2(expItems.reduce((s, e) => s + Number(e.amount || 0), 0)),
          },
          partners: [],
        });
      } catch {
        setErrorReason("تعذر تحميل بيانات التقرير المشفر");
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [token]);

  if (loading) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0A192F] text-slate-100 flex items-center justify-center p-6"
      >
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-8 text-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#C9A227]" />
          <p className="text-sm font-bold">جارٍ التحقق من صحة الرابط المشفر...</p>
        </div>
      </div>
    );
  }

  if (errorReason || !snapshot) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0A192F] text-slate-100 flex items-center justify-center p-6"
      >
        <div className="bg-[#112240] border border-rose-500/40 rounded-2xl p-8 max-w-md w-full text-center space-y-3">
          <Clock className="w-10 h-10 mx-auto text-rose-400" />
          <h1 className="text-xl font-black text-rose-300">
            {errorReason || "انتهت صلاحية الرابط"}
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            هذا الرابط المشفر صالح لمدة 7 أيام فقط من تاريخ الإصدار. يرجى التواصل مع إدارة المنشأة لإصدار رابط جديد.
          </p>
        </div>
      </div>
    );
  }

  const allBalanced = snapshot.income.isBalanced && snapshot.balanceSheet.isBalanced;

  return (
    <div dir="rtl" className="min-h-screen bg-[#0A192F] text-slate-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Header */}
        <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-emerald-300 inline-flex items-center gap-1.5 mb-1">
              <ShieldCheck className="w-4 h-4" />
              <span>تقرير مالي مشفر للقراءة فقط</span>
            </div>
            <h1 className="text-xl font-black text-[#C9A227] flex items-center gap-2">
              <FileBarChart2 className="w-5 h-5" />
              <span>{snapshot.companyName} — التقرير الختامي {snapshot.fiscalYear}</span>
            </h1>
            <p className="text-xs text-slate-300 mt-1">
              الفترة: {snapshot.periodStart} إلى {snapshot.periodEnd}
              {expiresAt ? ` • صالح حتى: ${new Date(expiresAt).toLocaleDateString("ar-EG")}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer print:hidden"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
        </div>

        {/* Balance Verification */}
        <div
          className={`rounded-xl px-4 py-3 border text-xs font-bold flex flex-wrap items-center justify-between gap-2 ${
            allBalanced
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
              : "bg-rose-500/15 border-rose-500/40 text-rose-300"
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {allBalanced ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>
              {allBalanced
                ? "التحقق المحاسبي ناجح: مدين = دائن | الأصول = الالتزامات + حقوق الملكية"
                : "تحذير: يوجد اختلال محاسبي في التقرير"}
            </span>
          </span>
          <span className="font-mono tabular-nums">
            فرق الميزانية: {fmt(snapshot.balanceSheet.diff)}
          </span>
        </div>

        {/* Income & Balance Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-2 text-xs">
            <h2 className="text-sm font-black text-[#C9A227] border-b border-[#1E3A8A]/40 pb-2">
              قائمة الأرباح والخسائر (P&L)
            </h2>
            <div className="flex justify-between"><span>المبيعات</span><span className="font-mono tabular-nums">{fmt(snapshot.income.sales)}</span></div>
            <div className="flex justify-between"><span>مردود المبيعات</span><span className="font-mono tabular-nums">{fmt(snapshot.income.salesReturns)}</span></div>
            <div className="flex justify-between font-bold"><span>صافي المبيعات</span><span className="font-mono tabular-nums">{fmt(snapshot.income.netSales)}</span></div>
            <div className="flex justify-between"><span>تكلفة المبيعات (COGS)</span><span className="font-mono tabular-nums">{fmt(snapshot.income.cogs)}</span></div>
            <div className="flex justify-between font-bold"><span>إجمالي الربح</span><span className="font-mono tabular-nums">{fmt(snapshot.income.grossProfit)}</span></div>
            <div className="flex justify-between"><span>مصروفات تشغيلية / بترول / إيجار</span><span className="font-mono tabular-nums">{fmt(snapshot.income.opex + snapshot.income.fuelExpense + snapshot.income.rentExpense)}</span></div>
            <div className="flex justify-between"><span>راتب بدر</span><span className="font-mono tabular-nums">{fmt(snapshot.income.badrSalary)}</span></div>
            <div className="flex justify-between"><span>مكافأة الإدارة 10%</span><span className="font-mono tabular-nums">{fmt(snapshot.income.mgmtFee)}</span></div>
            <div className="flex justify-between font-black text-[#C9A227] border-t border-[#1E3A8A]/40 pt-2">
              <span>صافي الربح النهائي</span><span className="font-mono tabular-nums">{fmt(snapshot.income.netProfit)}</span>
            </div>
          </div>

          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 space-y-2 text-xs">
            <h2 className="text-sm font-black text-[#C9A227] border-b border-[#1E3A8A]/40 pb-2">
              الميزانية العمومية
            </h2>
            <div className="flex justify-between"><span>النقدية</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.cash)}</span></div>
            <div className="flex justify-between"><span>الذمم والعملاء</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.receivables)}</span></div>
            <div className="flex justify-between"><span>المخزون</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.inventory)}</span></div>
            <div className="flex justify-between"><span>الديكور والأصول الثابتة</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.decor)}</span></div>
            <div className="flex justify-between font-black text-emerald-300 border-t border-[#1E3A8A]/40 pt-1">
              <span>إجمالي الأصول</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.totalAssets)}</span>
            </div>
            <div className="flex justify-between"><span>الموردون والتزامات الشركاء</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.payables + snapshot.balanceSheet.badrDebt)}</span></div>
            <div className="flex justify-between"><span>رأس المال والأرباح المحتجزة</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.capital + snapshot.balanceSheet.retainedEarnings)}</span></div>
            <div className="flex justify-between font-black text-[#C9A227] border-t border-[#1E3A8A]/40 pt-1">
              <span>إجمالي الالتزامات وحقوق الملكية</span><span className="font-mono tabular-nums">{fmt(snapshot.balanceSheet.totalLiabEquity)}</span>
            </div>
          </div>
        </div>

        {/* Partners Table */}
        {snapshot.partners.length > 0 && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1E3A8A]/40 text-sm font-black text-[#C9A227]">
              حسابات الشركاء
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="text-right py-2.5 px-3">الشريك</th>
                    <th className="text-center py-2.5 px-3">الأسهم</th>
                    <th className="text-left py-2.5 px-3">رأس المال</th>
                    <th className="text-left py-2.5 px-3">المسحوبات</th>
                    <th className="text-left py-2.5 px-3">السداد</th>
                    <th className="text-left py-2.5 px-3">الأرباح/الراتب</th>
                    <th className="text-left py-2.5 px-3">الصافي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {snapshot.partners.map((p) => (
                    <tr key={p.name}>
                      <td className="py-2 px-3 font-bold">{p.name}</td>
                      <td className="py-2 px-3 text-center">{p.shares}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums">{fmt(p.capital)}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums text-rose-300">{fmt(p.withdrawals)}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums text-emerald-300">{fmt(p.repayments)}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums text-[#C9A227]">{fmt(p.profitsAndSalary)}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums font-bold">{fmt(p.netCurrentBalance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Expenses Table */}
        {snapshot.expenses.items.length > 0 && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#1E3A8A]/40 text-sm font-black text-[#C9A227] flex justify-between">
              <span>كشف المصروفات التفصيلي</span>
              <span className="font-mono tabular-nums">{fmt(snapshot.expenses.total)} ر.ي</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#0A192F] text-slate-300">
                  <tr>
                    <th className="text-right py-2.5 px-3">التاريخ</th>
                    <th className="text-right py-2.5 px-3">البيان</th>
                    <th className="text-center py-2.5 px-3">الفئة</th>
                    <th className="text-left py-2.5 px-3">المبلغ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30">
                  {snapshot.expenses.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 px-3 tabular-nums">{item.date}</td>
                      <td className="py-2 px-3">{item.description}</td>
                      <td className="py-2 px-3 text-center">{item.category}</td>
                      <td className="py-2 px-3 text-left font-mono tabular-nums">{fmt(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
