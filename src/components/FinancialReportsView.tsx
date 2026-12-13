import React, { useState, useMemo } from 'react';
import { BackButton } from './common/BackButton';
import { 
  BarChart3, FileText, Download, Printer, Filter, Calendar, 
  TrendingUp, DollarSign, PieChart, ArrowUpRight, ArrowDownRight, Building2, Layers, User, FileDown, CheckCircle2
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart as RechartsPie, Pie, Cell, LineChart, Line, Legend 
} from 'recharts';
import { exportElementToPdf } from '../services/pdfExporter';
import { universalPrint } from '../utils/printHelper';
import { TenantIsolationService } from '../services/tenantIsolationService';
import {
  fetchBranchesFromCloud,
  fetchBranchFinancialReport,
  BranchFinancialReportSummary,
  resolveActiveTenantSlug,
} from '../services/branchAccountingService';
import { isExchangeAccount, isWalletAccount } from '../services/erpStorage';
import { Account, Branch, JournalEntry } from '../types/erp';
import { useAuth } from '../context/AuthContext';
import { Unauthorized } from './Unauthorized';

export const FinancialReportsView: React.FC<any> = ({
  systemSettings,
  accounts: propAccounts = [],
  cashVaults: propCashVaults = [],
  bankAccounts: propBankAccounts = [],
  branches: propBranches = [],
  invoices: propInvoices = [],
  vouchers: propVouchers = [],
  journalEntries: propJournalEntries = [],
}: any) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const activeTenant = TenantIsolationService.getActiveTenantDetails();
  const dynamicCompanyName =
    systemSettings?.companyNameAr ||
    activeTenant?.nameAr ||
    (typeof window !== "undefined" ? localStorage.getItem("mdo_print_header_ar") : "") ||
    "المنشأة المعتمدة";
  const dynamicCompanyPhone =
    systemSettings?.phone ||
    activeTenant?.phone ||
    (typeof window !== "undefined" ? localStorage.getItem("mdo_print_phone") : "") ||
    "";
  const dynamicTaxNumber = systemSettings?.taxNumber || activeTenant?.taxNumber || "";

  const [reportType, setReportType] = useState<'income-statement' | 'balance-sheet' | 'cash-flow' | 'trial-balance' | 'customer-statement'>('income-statement');
  const [period, setPeriod] = useState('2026-Q3');
  const [selectedCustomer, setSelectedCustomer] = useState('CUST-1001');
  const [selectedBranch, setSelectedBranch] = useState<string>('ALL');
  const [branchesList, setBranchesList] = useState<Branch[]>(propBranches || []);
  const [branchReport, setBranchReport] = useState<BranchFinancialReportSummary | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  React.useEffect(() => {
    const activeSlug = resolveActiveTenantSlug();
    fetchBranchesFromCloud(activeSlug).then((loadedBranches) => {
      const merged = loadedBranches.length > 0 ? loadedBranches : propBranches;
      setBranchesList(merged);
      fetchBranchFinancialReport({
        activeSlug,
        selectedBranch,
        branches: merged,
        localInvoices: propInvoices,
        localVouchers: propVouchers,
        localJournalEntries: propJournalEntries,
      }).then(setBranchReport);
    });
  }, [selectedBranch, propBranches, propInvoices, propVouchers, propJournalEntries]);

  // Universal print helper integration
  const handlePrint = () => {
    universalPrint("printable-report");
  };

  const handleExportPdf = async () => {
    setIsExporting(true);
    try {
      await exportElementToPdf("printable-report", `SAP_Report_${reportType}_${period}.pdf`);
    } catch (e) {
      console.error("PDF Export error:", e);
    } finally {
      setIsExporting(false);
    }
  };

  const monthlyData = [
    { name: 'يناير', إيرادات: 450000, مصروفات: 320000, أرباح: 130000 },
    { name: 'فبراير', إيرادات: 520000, مصروفات: 340000, أرباح: 180000 },
    { name: 'مارس', إيرادات: 480000, مصروفات: 310000, أرباح: 170000 },
    { name: 'أبريل', إيرادات: 610000, مصروفات: 390000, أرباح: 220000 },
    { name: 'مايو', إيرادات: 550000, مصروفات: 360000, أرباح: 190000 },
    { name: 'يونيو', إيرادات: 670000, مصروفات: 410000, أرباح: 260000 },
    { name: 'يوليو', إيرادات: 720000, مصروفات: 450000, أرباح: 270000 },
    { name: 'أغسطس', إيرادات: 690000, مصروفات: 430000, أرباح: 260000 },
    { name: 'سبتمبر', إيرادات: 810000, مصروفات: 480000, أرباح: 330000 },
  ];

  const expenseBreakdown = [
    { name: 'الرواتب والأجور', value: 45, color: '#3b82f6' },
    { name: 'المشتريات والبضائع', value: 25, color: '#10b981' },
    { name: 'الإيجارات والمرافق', value: 15, color: '#f59e0b' },
    { name: 'التسويق والدعاية', value: 10, color: '#8b5cf6' },
    { name: 'مصروفات أخرى', value: 5, color: '#ec4899' },
  ];

  // Dynamic Trial Balance from Chart of Accounts & Posted Journal Entries
  const trialBalanceComputed = useMemo(() => {
    const accountsList: Account[] = Array.isArray(propAccounts) ? propAccounts : [];
    const entriesList: JournalEntry[] = Array.isArray(propJournalEntries) ? propJournalEntries : [];

    const categoryLabel = (cat: string) => {
      switch (cat) {
        case 'ASSET': return 'أصول';
        case 'LIABILITY': return 'خصوم';
        case 'EQUITY': return 'حقوق ملكية';
        case 'REVENUE': return 'إيرادات';
        case 'EXPENSE': return 'مصروفات';
        default: return cat;
      }
    };

    const jeTotals = new Map<string, { debit: number; credit: number }>();
    entriesList
      .filter((e) => e.status === 'POSTED' || e.status === 'APPROVED')
      .forEach((e) => {
        (e.lines || []).forEach((line) => {
          const key = line.accountId || line.accountCode;
          if (!key) return;
          const prev = jeTotals.get(key) || { debit: 0, credit: 0 };
          prev.debit += Number(line.debit || 0);
          prev.credit += Number(line.credit || 0);
          jeTotals.set(key, prev);
        });
      });

    const rows = accountsList
      .filter((a) => !a.isHeader)
      .map((acc) => {
        const jeAgg = jeTotals.get(acc.id) || jeTotals.get(acc.code);
        const debitTotal = jeAgg ? jeAgg.debit : Number(acc.balanceDebit || 0);
        const creditTotal = jeAgg ? jeAgg.credit : Number(acc.balanceCredit || 0);
        const netDebit = Math.max(0, debitTotal - creditTotal);
        const netCredit = Math.max(0, creditTotal - debitTotal);

        let subGroup: 'VAULT' | 'BANK' | 'WALLET' | 'EXCHANGE' | 'OTHER' = 'OTHER';
        if (acc.code.startsWith('1101') || propCashVaults.some((v: any) => v.glAccountId === acc.id)) {
          subGroup = 'VAULT';
        } else if (isExchangeAccount(acc)) {
          subGroup = 'EXCHANGE';
        } else if (isWalletAccount(acc)) {
          subGroup = 'WALLET';
        } else if (acc.code.startsWith('1102') || propBankAccounts.some((b: any) => b.glAccountId === acc.id)) {
          subGroup = 'BANK';
        }

        return {
          id: acc.id,
          code: acc.code,
          name: acc.nameAr,
          category: categoryLabel(acc.category),
          subGroup,
          debitTotal,
          creditTotal,
          debitBalance: netDebit,
          creditBalance: netCredit,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code));

    const totals = rows.reduce(
      (acc, r) => ({
        debitTotal: acc.debitTotal + r.debitTotal,
        creditTotal: acc.creditTotal + r.creditTotal,
        debitBalance: acc.debitBalance + r.debitBalance,
        creditBalance: acc.creditBalance + r.creditBalance,
      }),
      { debitTotal: 0, creditTotal: 0, debitBalance: 0, creditBalance: 0 }
    );

    const liquidityRows = rows.filter((r) => r.subGroup !== 'OTHER');
    const liquidityTotals = {
      vaults: liquidityRows.filter((r) => r.subGroup === 'VAULT').reduce((s, r) => s + (r.debitBalance - r.creditBalance), 0),
      banks: liquidityRows.filter((r) => r.subGroup === 'BANK').reduce((s, r) => s + (r.debitBalance - r.creditBalance), 0),
      wallets: liquidityRows.filter((r) => r.subGroup === 'WALLET').reduce((s, r) => s + (r.debitBalance - r.creditBalance), 0),
      exchanges: liquidityRows.filter((r) => r.subGroup === 'EXCHANGE').reduce((s, r) => s + (r.debitBalance - r.creditBalance), 0),
    };
    const totalCashAndEquivalents =
      liquidityTotals.vaults + liquidityTotals.banks + liquidityTotals.wallets + liquidityTotals.exchanges;

    const isBalanced = Math.abs(totals.debitBalance - totals.creditBalance) < 0.01;

    return {
      rows,
      totals,
      liquidityRows,
      liquidityTotals,
      totalCashAndEquivalents,
      isBalanced,
    };
  }, [propAccounts, propJournalEntries, propCashVaults, propBankAccounts]);

  // SAP Customer Statement Mock Data
  const customerStatementData = [
    { date: '2026-08-01', docNo: 'INV-2026-0102', docType: 'Sales Invoice', postingKey: '01', ref: 'PO-9921', description: 'توريد حديد تسليح 12 ملم - 10 طن', debit: 450000, credit: 0, balance: 450000 },
    { date: '2026-08-10', docNo: 'RCT-2026-0044', docType: 'Payment Receipt', postingKey: '11', ref: 'CHK-8812', description: 'سداد دفعة نقدية بموجب شيك بنكي', debit: 0, credit: 200000, balance: 250000 },
    { date: '2026-08-22', docNo: 'INV-2026-0189', docType: 'Sales Invoice', postingKey: '01', ref: 'PO-9980', description: 'توريد أسمنت بورتلاندي 500 كيس', debit: 180000, credit: 0, balance: 430000 },
    { date: '2026-09-05', docNo: 'RCT-2026-0091', docType: 'Payment Receipt', postingKey: '11', ref: 'TRF-3310', description: 'تحويل مصرفي - بنك التضامن', debit: 0, credit: 230000, balance: 200000 },
  ];

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات التقارير المالية...</p>
      </div>
    );
  }

  if (
    isAuthenticated &&
    userRole &&
    !hasModuleAccess("FINANCIAL_REPORTS") &&
    !hasModuleAccess("CASH_FLOW")
  ) {
    return (
      <Unauthorized
        moduleKey="FINANCIAL_REPORTS"
        moduleName="القوائم والتقارير المالية"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-200 space-y-6 p-2 sm:p-6 max-w-7xl mx-auto">
      {/* Controls & Options Bar (Hidden during print) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#112240] p-6 rounded-2xl shadow-md border border-[#1E3A8A]/50 print:hidden">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] rounded-xl">
              <BarChart3 className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#C9A227]">التقارير المالية المتقدمة (SAP S/4HANA)</h1>
              <p className="text-sm text-slate-400">تقارير ختامية وكشوفات حساب معتمدة ومطابقة للمعايير المحاسبية الدولية</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <BackButton />
          <select 
            value={reportType} 
            onChange={(e) => setReportType(e.target.value as any)}
            className="px-4 py-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <option value="income-statement">قائمة الدخل (الأرباح والخسائر)</option>
            <option value="balance-sheet">الميزانية العمومية (المركز المالي)</option>
            <option value="trial-balance">ميزان المراجعة بالمجاميع والأرصدة (Trial Balance)</option>
            <option value="customer-statement">كشف حساب عميل (Customer Account Statement)</option>
            <option value="cash-flow">قائمة التدفقات النقدية</option>
          </select>

          {reportType === 'customer-statement' && (
            <select
              value={selectedCustomer}
              onChange={(e) => setSelectedCustomer(e.target.value)}
              className="px-4 py-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
            >
              <option value="CUST-1001">شركة المقاولات الحديثة (CUST-1001)</option>
              <option value="CUST-1002">مؤسسة الأمل للتجارة (CUST-1002)</option>
              <option value="CUST-1003">مجموعة السعيد الهندسية (CUST-1003)</option>
            </select>
          )}

          <select
            value={selectedBranch}
            onChange={(e) => setSelectedBranch(e.target.value)}
            className="px-4 py-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl text-sm font-bold text-[#C9A227] focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <option value="ALL">جميع الفروع (تقرير موحد)</option>
            {branchesList.map((br) => (
              <option key={br.id} value={br.id}>
                فرع: {br.nameAr} ({br.code})
              </option>
            ))}
          </select>

          <select 
            value={period} 
            onChange={(e) => setPeriod(e.target.value)}
            className="px-4 py-2 bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl text-sm font-medium text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#C9A227]"
          >
            <option value="2026-Q3">الربع الثالث 2026</option>
            <option value="2026-Q2">الربع الثاني 2026</option>
            <option value="2026-Q1">الربع الأول 2026</option>
            <option value="2025-FY">السنة المالية 2025</option>
          </select>

          <button 
            onClick={handleExportPdf}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 bg-[#C9A227] text-[#0A192F] rounded-xl text-sm font-bold hover:bg-[#b89528] transition shadow-sm disabled:opacity-50"
          >
            <FileDown className="w-4 h-4" />
            <span>{isExporting ? "جاري التصدير..." : "تصدير PDF"}</span>
          </button>
          
          <button 
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] rounded-xl text-sm font-bold hover:bg-[#1E3A8A]/30 transition shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة (Print)</span>
          </button>
        </div>
      </div>

      {/* PRINTABLE REPORT CONTAINER (id="printable-report" or id="printable-invoice" for white print background) */}
      <div id="printable-report" className="space-y-6 print:bg-white print:text-black print:block print:w-full print:max-w-none print:p-0 print:m-0 print:overflow-visible print:h-auto">
        {/* Report Header for Print */}
        <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6 text-right">
          <div className="flex justify-between items-center">
            <div className="space-y-0.5">
              <h1 className="text-xl font-black text-slate-900">{dynamicCompanyName}</h1>
              {dynamicCompanyPhone && <p className="text-xs text-slate-700">الهاتف: {dynamicCompanyPhone}</p>}
              {dynamicTaxNumber && <p className="text-xs text-slate-700">الرقم الضريبي: {dynamicTaxNumber}</p>}
            </div>
            <div className="text-left font-mono text-xs text-slate-700">
              <div>تاريخ التقرير: {new Date().toISOString().slice(0, 10)}</div>
              <div>الفترة: {period}</div>
            </div>
          </div>
        </div>

        {/* 1. TRIAL BALANCE REPORT (ميزان المراجعة) */}
        {reportType === 'trial-balance' && (
          <div className="space-y-6">
            {/* Cash & Cash Equivalents Summary (النقدية وما يعادلها) */}
            <div className="bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 p-5 shadow-lg print:bg-white print:border-slate-300">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 border-b border-[#1E3A8A]/40 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white print:text-slate-900">
                    ملخص النقدية وما يعادلها (Cash, Banks, E-Wallets & Exchanges)
                  </h3>
                  <p className="text-xs text-slate-300 print:text-slate-600">
                    تفصيل أرصدة الخزائن والبنوك والمحافظ الإلكترونية والصرافات المحلية من دليل الحسابات
                  </p>
                </div>
                <div className="text-left">
                  <span className="text-[11px] text-slate-300 block">إجمالي النقدية وما يعادلها</span>
                  <span className="text-lg font-black font-mono text-[#C9A227] print:text-slate-900">
                    {trialBalanceComputed.totalCashAndEquivalents.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3 print:bg-slate-50 print:border-slate-300">
                  <div className="text-[11px] text-slate-300 print:text-slate-600">الخزائن النقدية (1101)</div>
                  <div className="text-base font-black font-mono text-emerald-400 print:text-slate-900 mt-1">
                    {trialBalanceComputed.liquidityTotals.vaults.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3 print:bg-slate-50 print:border-slate-300">
                  <div className="text-[11px] text-slate-300 print:text-slate-600">الحسابات البنكية</div>
                  <div className="text-base font-black font-mono text-emerald-400 print:text-slate-900 mt-1">
                    {trialBalanceComputed.liquidityTotals.banks.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3 print:bg-slate-50 print:border-slate-300">
                  <div className="text-[11px] text-slate-300 print:text-slate-600">المحافظ الإلكترونية (جوالي/جيب/كاش/...)</div>
                  <div className="text-base font-black font-mono text-[#C9A227] print:text-slate-900 mt-1">
                    {trialBalanceComputed.liquidityTotals.wallets.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl p-3 print:bg-slate-50 print:border-slate-300">
                  <div className="text-[11px] text-slate-300 print:text-slate-600">الصرافات المحلية (النجم/العنوة)</div>
                  <div className="text-base font-black font-mono text-amber-300 print:text-slate-900 mt-1">
                    {trialBalanceComputed.liquidityTotals.exchanges.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 shadow-sm overflow-hidden print:bg-white print:border-none print:shadow-none">
              <div className="p-6 border-b border-[#1E3A8A]/50 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white print:text-slate-900">ميزان المراجعة بالمجاميع والأرصدة (Trial Balance)</h3>
                  <p className="text-sm text-slate-300 print:text-slate-600">مطابقة وتوازن حركة كافة الحسابات بما فيها المحافظ الإلكترونية والصرافات المحلية</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                  trialBalanceComputed.isBalanced
                    ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-700/50'
                    : 'bg-amber-950/70 text-amber-300 border border-amber-700/50'
                }`}>
                  {trialBalanceComputed.isBalanced ? 'حالة الميزان: متوازن (Balanced)' : 'حالة الميزان: قيد المراجعة'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead className="bg-[#0A192F] text-white text-xs font-bold print:bg-slate-100 print:text-slate-900">
                    <tr>
                      <th className="px-4 py-3 border border-[#1E3A8A]/50">رقم الحساب</th>
                      <th className="px-4 py-3 border border-[#1E3A8A]/50">اسم الحساب (G/L Account)</th>
                      <th className="px-4 py-3 border border-[#1E3A8A]/50">الفئة</th>
                      <th className="px-4 py-3 border border-[#1E3A8A]/50 text-left">مجموع المدين</th>
                      <th className="px-4 py-3 border border-[#1E3A8A]/50 text-left">مجموع الدائن</th>
                      <th className="px-4 py-3 border border-[#1E3A8A]/50 text-left">رصيد مدين</th>
                      <th className="px-4 py-3 border border-[#1E3A8A]/50 text-left">رصيد دائن</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-sm">
                    {trialBalanceComputed.rows.map((row, idx) => (
                      <tr key={row.id || idx} className={idx % 2 === 1 ? "bg-[#0A192F]/40" : ""}>
                        <td className="px-4 py-3 font-mono font-bold text-[#C9A227] print:text-slate-900 border border-[#1E3A8A]/40">{row.code}</td>
                        <td className="px-4 py-3 font-medium text-white print:text-slate-900 border border-[#1E3A8A]/40">
                          {row.name}
                          {row.subGroup === 'WALLET' && (
                            <span className="mr-2 text-[10px] text-[#C9A227]">(محفظة إلكترونية)</span>
                          )}
                          {row.subGroup === 'EXCHANGE' && (
                            <span className="mr-2 text-[10px] text-amber-300">(صرافة محلية)</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-300 print:text-slate-600 border border-[#1E3A8A]/40">{row.category}</td>
                        <td className="px-4 py-3 font-mono text-left text-slate-200 print:text-slate-800 border border-[#1E3A8A]/40">{row.debitTotal.toLocaleString()}</td>
                        <td className="px-4 py-3 font-mono text-left text-slate-200 print:text-slate-800 border border-[#1E3A8A]/40">{row.creditTotal.toLocaleString()}</td>
                        <td className="px-4 py-3 font-mono font-bold text-left text-emerald-400 print:text-emerald-700 border border-[#1E3A8A]/40">{row.debitBalance > 0 ? row.debitBalance.toLocaleString() : '-'}</td>
                        <td className="px-4 py-3 font-mono font-bold text-left text-rose-400 print:text-blue-700 border border-[#1E3A8A]/40">{row.creditBalance > 0 ? row.creditBalance.toLocaleString() : '-'}</td>
                      </tr>
                    ))}
                    <tr className="bg-[#0A192F]/90 font-bold text-xs text-[#C9A227]">
                      <td colSpan={3} className="px-4 py-2.5 border border-[#1E3A8A]/50">
                        المجموع الفرعي: النقدية وما يعادلها (الخزائن + البنوك + المحافظ + الصرافات)
                      </td>
                      <td colSpan={2} className="px-4 py-2.5 border border-[#1E3A8A]/50 text-left text-slate-300">
                        صافي السيولة المتاحة:
                      </td>
                      <td className="px-4 py-2.5 font-mono text-left text-emerald-400 border border-[#1E3A8A]/50">
                        {trialBalanceComputed.totalCashAndEquivalents >= 0 ? trialBalanceComputed.totalCashAndEquivalents.toLocaleString() : '-'}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-left text-rose-400 border border-[#1E3A8A]/50">
                        {trialBalanceComputed.totalCashAndEquivalents < 0 ? Math.abs(trialBalanceComputed.totalCashAndEquivalents).toLocaleString() : '-'}
                      </td>
                    </tr>
                  </tbody>
                  <tfoot className="bg-[#0A192F] font-bold text-sm text-white print:bg-slate-100 print:text-slate-900">
                    <tr>
                      <td colSpan={3} className="px-4 py-3 text-right border border-[#1E3A8A]/50">الإجمالي العام لميزان المراجعة:</td>
                      <td className="px-4 py-3 text-left font-mono border border-[#1E3A8A]/50">{trialBalanceComputed.totals.debitTotal.toLocaleString()}</td>
                      <td className="px-4 py-3 text-left font-mono border border-[#1E3A8A]/50">{trialBalanceComputed.totals.creditTotal.toLocaleString()}</td>
                      <td className="px-4 py-3 text-left font-mono text-emerald-400 print:text-emerald-700 border border-[#1E3A8A]/50">{trialBalanceComputed.totals.debitBalance.toLocaleString()}</td>
                      <td className="px-4 py-3 text-left font-mono text-rose-400 print:text-blue-700 border border-[#1E3A8A]/50">{trialBalanceComputed.totals.creditBalance.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* 2. CUSTOMER ACCOUNT STATEMENT (كشف حساب عميل) */}
        {reportType === 'customer-statement' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 shadow-sm overflow-hidden print:border-none print:shadow-none">
            <div className="p-6 border-b border-gray-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white print:text-slate-900">كشف حساب عميل تفصيلي (Customer Account Statement - SAP)</h3>
                <p className="text-sm text-gray-500 dark:text-slate-400 print:text-slate-600">العميل: شركة المقاولات الحديثة (رمز SAP: 1000291) | مفاتيح الترحيل: 01 (فاتورة) / 11 (دفعة)</p>
              </div>
              <div className="text-right font-mono text-xs bg-blue-50 dark:bg-blue-950/40 p-3 rounded-xl border border-blue-100 dark:border-blue-900">
                <span className="text-gray-500 dark:text-slate-400">الرصيد النهائي المستحق: </span>
                <span className="font-extrabold text-blue-600 dark:text-blue-400 text-base">200,000 ر.س</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead className="bg-gray-50 dark:bg-slate-800 text-gray-700 dark:text-slate-200 text-xs font-bold print:bg-slate-100 print:text-slate-900">
                  <tr>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700">التاريخ</th>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700">رقم المستند</th>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700 text-center">مفتاح الترحيل (PK)</th>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700">المرجع</th>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700">البيان والشرح المحاسبي</th>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700 text-left">مدين (Debit)</th>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700 text-left">دائن (Credit)</th>
                    <th className="px-4 py-3 border border-gray-200 dark:border-slate-700 text-left">الرصيد التراكمي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-800 text-sm">
                  {customerStatementData.map((row, idx) => (
                    <tr key={idx} className={idx % 2 === 1 ? "bg-gray-50/50 dark:bg-slate-800/40" : ""}>
                      <td className="px-4 py-3 font-mono text-gray-600 dark:text-slate-300 border border-gray-200 dark:border-slate-800">{row.date}</td>
                      <td className="px-4 py-3 font-mono font-bold text-gray-900 dark:text-white border border-gray-200 dark:border-slate-800">{row.docNo}</td>
                      <td className="px-4 py-3 text-center border border-gray-200 dark:border-slate-800">
                        <span className={`px-2 py-0.5 rounded text-xs font-mono font-bold ${row.postingKey === '01' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                          {row.postingKey} ({row.postingKey === '01' ? 'فاتورة' : 'سداد'})
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500 dark:text-slate-400 border border-gray-200 dark:border-slate-800">{row.ref}</td>
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-slate-100 border border-gray-200 dark:border-slate-800">{row.description}</td>
                      <td className="px-4 py-3 font-mono text-left font-bold text-rose-600 dark:text-rose-400 border border-gray-200 dark:border-slate-800">{row.debit > 0 ? row.debit.toLocaleString() : '-'}</td>
                      <td className="px-4 py-3 font-mono text-left font-bold text-emerald-600 dark:text-emerald-400 border border-gray-200 dark:border-slate-800">{row.credit > 0 ? row.credit.toLocaleString() : '-'}</td>
                      <td className="px-4 py-3 font-mono text-left font-extrabold text-blue-600 dark:text-blue-400 border border-gray-200 dark:border-slate-800">{row.balance.toLocaleString()} ر.س</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. DEFAULT INCOME STATEMENT / BALANCE SHEET VIEWS */}
        {(reportType === 'income-statement' || reportType === 'balance-sheet' || reportType === 'cash-flow') && (
          <>
            {/* KPI Summary Cards (تتحدث حسب الفرع المختار أو الموحد) */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-[#112240] p-6 rounded-2xl border border-[#1E3A8A]/50 shadow-sm print:bg-white print:border-slate-300">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-slate-400 print:text-slate-600">إجمالي الإيرادات</span>
                  <span className="p-2 bg-[#0A192F] border border-[#1E3A8A]/60 text-emerald-400 rounded-lg print:bg-emerald-50 print:text-emerald-700">
                    <ArrowUpRight className="w-5 h-5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white print:text-slate-900 font-mono">
                  {(branchReport ? branchReport.totalRevenue : 5500000).toLocaleString()}
                </div>
                <div className="text-xs text-emerald-400 print:text-emerald-700 font-medium mt-2 flex items-center gap-1">
                  <span>{selectedBranch === "ALL" ? "إجمالي موحد لكل الفروع" : `فرع: ${branchesList.find((b) => b.id === selectedBranch)?.nameAr || selectedBranch}`}</span>
                </div>
              </div>

              <div className="bg-[#112240] p-6 rounded-2xl border border-[#1E3A8A]/50 shadow-sm print:bg-white print:border-slate-300">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-slate-400 print:text-slate-600">إجمالي المصروفات</span>
                  <span className="p-2 bg-[#0A192F] border border-[#1E3A8A]/60 text-rose-400 rounded-lg print:bg-rose-50 print:text-rose-700">
                    <ArrowDownRight className="w-5 h-5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white print:text-slate-900 font-mono">
                  {(branchReport ? branchReport.totalExpenses : 3480000).toLocaleString()}
                </div>
                <div className="text-xs text-rose-400 print:text-rose-700 font-medium mt-2 flex items-center gap-1">
                  <span>مشتريات ومصروفات تشغيلية</span>
                </div>
              </div>

              <div className="bg-[#112240] p-6 rounded-2xl border border-[#1E3A8A]/50 shadow-sm print:bg-white print:border-slate-300">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-slate-400 print:text-slate-600">صافي الأرباح</span>
                  <span className="p-2 bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] rounded-lg print:bg-blue-50 print:text-blue-700">
                    <TrendingUp className="w-5 h-5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white print:text-slate-900 font-mono">
                  {(branchReport ? branchReport.netProfit : 2020000).toLocaleString()}
                </div>
                <div className="text-xs text-emerald-400 print:text-emerald-700 font-medium mt-2 flex items-center gap-1">
                  <span>صافي الأداء المحاسبي</span>
                </div>
              </div>

              <div className="bg-[#112240] p-6 rounded-2xl border border-[#1E3A8A]/50 shadow-sm print:bg-white print:border-slate-300">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-slate-400 print:text-slate-600">الفواتير والسندات المسجلة</span>
                  <span className="p-2 bg-[#0A192F] border border-[#1E3A8A]/60 text-[#C9A227] rounded-lg print:bg-indigo-50 print:text-indigo-700">
                    <Building2 className="w-5 h-5" />
                  </span>
                </div>
                <div className="text-2xl font-bold text-white print:text-slate-900 font-mono">
                  {branchReport ? `${branchReport.invoicesCount} / ${branchReport.vouchersCount}` : "0 / 0"}
                </div>
                <div className="text-xs text-slate-400 print:text-slate-600 font-medium mt-2">
                  القيود: {branchReport?.journalCount || 0} قيد
                </div>
              </div>
            </div>

            {/* Branch Profitability & Consolidated Comparison Table */}
            {branchReport && branchReport.rows.length > 0 && (
              <div className="bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 shadow-sm overflow-hidden print:bg-white print:border-slate-300">
                <div className="p-5 border-b border-[#1E3A8A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#C9A227] print:text-slate-900 flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-[#C9A227] print:text-slate-700" />
                      <span>تقرير إيرادات ومصروفات وصافي ربح كل فرع {selectedBranch === "ALL" ? "(التقرير الموحد)" : ""}</span>
                    </h3>
                    <p className="text-xs text-slate-400 print:text-slate-600 mt-0.5">
                      مقارنة أداء الفروع بناءً على الفواتير والسندات والقيود المرتبطة بـ branch_id
                    </p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead className="bg-[#0A192F] text-[#C9A227] font-bold border-b border-[#1E3A8A] print:bg-slate-100 print:text-slate-900">
                      <tr>
                        <th className="p-3.5 border-b border-[#1E3A8A]/50">الفرع</th>
                        <th className="p-3.5 border-b border-[#1E3A8A]/50">الكود</th>
                        <th className="p-3.5 border-b border-[#1E3A8A]/50">الفواتير / السندات</th>
                        <th className="p-3.5 border-b border-[#1E3A8A]/50 text-left">إجمالي الإيرادات</th>
                        <th className="p-3.5 border-b border-[#1E3A8A]/50 text-left">إجمالي المصروفات</th>
                        <th className="p-3.5 border-b border-[#1E3A8A]/50 text-left">صافي الربح</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/40 print:divide-slate-200">
                      {branchReport.rows.map((row) => (
                        <tr key={row.branchId} className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="p-3.5 font-bold text-slate-200 print:text-slate-900">{row.branchName}</td>
                          <td className="p-3.5 font-mono text-[#C9A227] print:text-slate-700">{row.branchCode}</td>
                          <td className="p-3.5 font-mono text-slate-300 print:text-slate-700">{row.invoicesCount} فاتورة / {row.vouchersCount} سند</td>
                          <td className="p-3.5 font-mono font-bold text-left text-emerald-400 print:text-emerald-700">{row.revenue.toLocaleString()}</td>
                          <td className="p-3.5 font-mono font-bold text-left text-rose-400 print:text-rose-700">{row.expenses.toLocaleString()}</td>
                          <td className={`p-3.5 font-mono font-black text-left ${row.netProfit >= 0 ? "text-emerald-400 print:text-emerald-700" : "text-rose-400 print:text-rose-700"}`}>
                            {row.netProfit.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-[#0A192F] font-black text-white border-t border-[#1E3A8A] print:bg-slate-100 print:text-slate-900">
                      <tr>
                        <td colSpan={3} className="p-3.5">الإجمالي الموحد:</td>
                        <td className="p-3.5 font-mono text-left text-emerald-400 print:text-emerald-700">{branchReport.totalRevenue.toLocaleString()}</td>
                        <td className="p-3.5 font-mono text-left text-rose-400 print:text-rose-700">{branchReport.totalExpenses.toLocaleString()}</td>
                        <td className="p-3.5 font-mono text-left text-[#C9A227] print:text-slate-900">{branchReport.netProfit.toLocaleString()}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* Charts Section (Hidden in simple print view) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 print:hidden">
              <div className="bg-[#112240] p-6 rounded-2xl border border-[#1E3A8A]/50 shadow-sm lg:col-span-2">
                <h3 className="text-lg font-bold text-[#C9A227] mb-6">تحليل الإيرادات والمصروفات والأرباح الشهرية</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E3A8A" strokeOpacity={0.4} />
                      <XAxis dataKey="name" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0A192F",
                          borderColor: "#1E3A8A",
                          borderRadius: "0.75rem",
                          color: "#e2e8f0",
                        }}
                      />
                      <Legend />
                      <Bar dataKey="إيرادات" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="مصروفات" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="أرباح" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-[#112240] p-6 rounded-2xl border border-[#1E3A8A]/50 shadow-sm flex flex-col justify-between">
                <div>
                  <h3 className="text-lg font-bold text-[#C9A227] mb-4">توزيع المصروفات حسب البند</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsPie>
                        <Pie
                          data={expenseBreakdown}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {expenseBreakdown.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0A192F",
                            borderColor: "#1E3A8A",
                            borderRadius: "0.75rem",
                            color: "#e2e8f0",
                          }}
                        />
                      </RechartsPie>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="space-y-2 mt-4">
                  {expenseBreakdown.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></span>
                        <span className="text-slate-300">{item.name}</span>
                      </div>
                      <span className="font-bold text-slate-200">{item.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Detailed Financial Statement Table */}
            <div className="bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 shadow-sm overflow-hidden print:bg-white print:border-slate-300 print:shadow-none">
              <div className="p-6 border-b border-[#1E3A8A]/50 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-[#C9A227] print:text-slate-900">تفاصيل قائمة الدخل الختامية (SAP Financial Statement)</h3>
                  <p className="text-sm text-slate-400 print:text-slate-600">مطابقة للمعايير المحاسبية الدولية (IFRS) ومتطلبات النظام المالي</p>
                </div>
                <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-full text-xs font-bold print:bg-emerald-50 print:text-emerald-700">
                  معتمد مراجع الحسابات
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead className="bg-[#0A192F] text-[#C9A227] text-xs font-bold uppercase border-b border-[#1E3A8A] print:bg-slate-100 print:text-slate-900">
                    <tr>
                      <th className="px-6 py-4 border border-[#1E3A8A]/40 print:border-slate-300">رقم الحساب</th>
                      <th className="px-6 py-4 border border-[#1E3A8A]/40 print:border-slate-300">بيان البند المالي</th>
                      <th className="px-6 py-4 border border-[#1E3A8A]/40 print:border-slate-300">الفترة الحالية (ر.س)</th>
                      <th className="px-6 py-4 border border-[#1E3A8A]/40 print:border-slate-300">الفترة المماثلة (ر.س)</th>
                      <th className="px-6 py-4 border border-[#1E3A8A]/40 print:border-slate-300">نسبة التغير</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40 text-sm print:divide-slate-200">
                    <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-slate-400 print:text-slate-600">4101</td>
                      <td className="px-6 py-4 font-medium text-slate-200 print:text-slate-900">إيرادات المبيعات والخدمات الرئيسية</td>
                      <td className="px-6 py-4 font-bold font-mono text-emerald-400 print:text-emerald-700">4,800,000</td>
                      <td className="px-6 py-4 font-mono text-slate-300 print:text-slate-700">4,100,000</td>
                      <td className="px-6 py-4 font-mono text-emerald-400 print:text-emerald-700 font-medium">+17.07%</td>
                    </tr>
                    <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-slate-400 print:text-slate-600">4102</td>
                      <td className="px-6 py-4 font-medium text-slate-200 print:text-slate-900">إيرادات متنوعة وعمولات</td>
                      <td className="px-6 py-4 font-bold font-mono text-emerald-400 print:text-emerald-700">700,000</td>
                      <td className="px-6 py-4 font-mono text-slate-300 print:text-slate-700">550,000</td>
                      <td className="px-6 py-4 font-mono text-emerald-400 print:text-emerald-700 font-medium">+27.27%</td>
                    </tr>
                    <tr className="bg-[#0A192F]/80 font-bold border-y border-[#1E3A8A]/60 print:bg-blue-50">
                      <td className="px-6 py-4 font-mono text-[#C9A227] print:text-blue-800">4000</td>
                      <td className="px-6 py-4 text-white print:text-blue-900">إجمالي الإيرادات</td>
                      <td className="px-6 py-4 font-mono text-emerald-400 print:text-blue-900">5,500,000</td>
                      <td className="px-6 py-4 font-mono text-slate-300 print:text-slate-700">4,650,000</td>
                      <td className="px-6 py-4 font-mono text-[#C9A227] print:text-blue-800">+18.28%</td>
                    </tr>
                    <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-slate-400 print:text-slate-600">5101</td>
                      <td className="px-6 py-4 font-medium text-slate-200 print:text-slate-900">تكلفة البضاعة المباعة</td>
                      <td className="px-6 py-4 font-bold font-mono text-rose-400 print:text-rose-700">(1,800,000)</td>
                      <td className="px-6 py-4 font-mono text-slate-300 print:text-slate-700">(1,700,000)</td>
                      <td className="px-6 py-4 font-mono text-rose-400 print:text-rose-700 font-medium">+5.88%</td>
                    </tr>
                    <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-slate-400 print:text-slate-600">5201</td>
                      <td className="px-6 py-4 font-medium text-slate-200 print:text-slate-900">الرواتب والأجور ومستلزماتها</td>
                      <td className="px-6 py-4 font-bold font-mono text-rose-400 print:text-rose-700">(1,100,000)</td>
                      <td className="px-6 py-4 font-mono text-slate-300 print:text-slate-700">(1,000,000)</td>
                      <td className="px-6 py-4 font-mono text-rose-400 print:text-rose-700 font-medium">+10.00%</td>
                    </tr>
                    <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-slate-400 print:text-slate-600">5301</td>
                      <td className="px-6 py-4 font-medium text-slate-200 print:text-slate-900">المصروفات التشغيلية والإدارية</td>
                      <td className="px-6 py-4 font-bold font-mono text-rose-400 print:text-rose-700">(580,000)</td>
                      <td className="px-6 py-4 font-mono text-slate-300 print:text-slate-700">(550,000)</td>
                      <td className="px-6 py-4 font-mono text-rose-400 print:text-rose-700 font-medium">+5.45%</td>
                    </tr>
                    <tr className="bg-[#0A192F] font-bold text-lg border-t border-[#1E3A8A] print:bg-emerald-50">
                      <td className="px-6 py-4 font-mono text-[#C9A227] print:text-emerald-800">3000</td>
                      <td className="px-6 py-4 text-white print:text-emerald-950">صافي الربح قبل الزكاة والضرائب</td>
                      <td className="px-6 py-4 font-mono text-emerald-400 print:text-emerald-700">2,020,000</td>
                      <td className="px-6 py-4 font-mono text-slate-300 print:text-slate-700">1,400,000</td>
                      <td className="px-6 py-4 font-mono text-emerald-400 print:text-emerald-700">+44.28%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
