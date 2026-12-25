import React, { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';
import {
  checkProTraderEntitlement,
  ProTraderEntitlement,
} from '../../services/proTraderEntitlementService';
import { exportProTraderBackup } from '../../services/proTraderBackupService';
import { UnitsCurrenciesModal } from './UnitsCurrenciesModal';

const INTERNAL_VIEW_MAP: Record<string, string> = {
  sales: 'sales',
  purchases: 'purchases',
  customers: 'customers',
  suppliers: 'suppliers',
  treasury: 'treasury',
  inventory: 'inventory',
  accounting: 'accounting',
  expenses: 'expenses',
  revenues: 'revenues',
  expenses_revenues: 'revenues',
  pnl: 'revenues',
  reports: 'reports',
  financial_reports: 'reports',
  backup: 'reports',
  receipt_voucher: 'treasury',
  payment_voucher: 'treasury',
  sales_return: 'sales',
  purchases_return: 'purchases',
  balance_sheet: 'reports',
  guide: 'reports',
};

export interface ProTraderActivityViewProps {
  activeSlug: string;
  branchId: string;
  onOpenDrawer: () => void;
  onOpenMoreMenu: () => void;
  onOpenUnitsModal?: () => void;
  onOpenBiometric?: () => void;
  onNavigate?: (target: string) => void;
}

interface InventoryRow {
  id: string;
  code: string;
  name: string;
  currency: string;
  stock: number;
  unitCost: number;
  lastPurchase: string;
}

interface ActivityMetrics {
  cashBalance: number;
  customersTotal: number;
  suppliersTotal: number;
  salesTotal: number;
  salesReturnsTotal: number;
  purchasesTotal: number;
  purchasesReturnsTotal: number;
  inventoryValue: number;
  openingInventory: number;
  closingInventory: number;
  profit: number;
  returnOnSales: number;
  revenues: number;
  expenses: number;
  netIncome: number;
}

interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

const DEFAULT_METRICS: ActivityMetrics = {
  cashBalance: 0,
  customersTotal: 0,
  suppliersTotal: 0,
  salesTotal: 0,
  salesReturnsTotal: 0,
  purchasesTotal: 0,
  purchasesReturnsTotal: 0,
  inventoryValue: 0,
  openingInventory: 0,
  closingInventory: 0,
  profit: 0,
  returnOnSales: 0,
  revenues: 0,
  expenses: 0,
  netIncome: 0,
};

const DEFAULT_RATES: Record<string, number> = {
  YER: 1,
  SAR: 140,
  USD: 530,
};

function readExchangeRates(): Record<string, number> {
  if (typeof window === 'undefined') return { ...DEFAULT_RATES };
  try {
    const raw = localStorage.getItem('pro_trader_exchange_rates');
    if (!raw) return { ...DEFAULT_RATES };
    const parsed = JSON.parse(raw);
    return {
      YER: 1,
      SAR: Number(parsed?.SAR) > 0 ? Number(parsed.SAR) : DEFAULT_RATES.SAR,
      USD: Number(parsed?.USD) > 0 ? Number(parsed.USD) : DEFAULT_RATES.USD,
    };
  } catch {
    return { ...DEFAULT_RATES };
  }
}

function toSafeNumber(val: unknown): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : 0;
}

export const ProTraderActivityView: React.FC<ProTraderActivityViewProps> = ({
  activeSlug,
  branchId,
  onOpenDrawer,
  onOpenMoreMenu,
  onOpenUnitsModal,
  onOpenBiometric,
  onNavigate,
}) => {
  const cleanSlug = (activeSlug || '').trim().toLowerCase();
  const cleanBranchId = (branchId || '').trim();

  const [isUnitsModalOpen, setIsUnitsModalOpen] = useState<boolean>(false);
  const [selectedCurrency, setSelectedCurrency] = useState<string>(
    PRO_TRADER_CONFIG.defaultCurrency
  );
  const [exchangeRates, setExchangeRates] = useState<Record<string, number>>(() =>
    readExchangeRates()
  );
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [backingUp, setBackingUp] = useState<boolean>(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<ActivityMetrics>(DEFAULT_METRICS);
  const [inventoryRows, setInventoryRows] = useState<InventoryRow[]>([]);
  const [entitlement, setEntitlement] = useState<ProTraderEntitlement | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleRatesUpdated = () => {
      setExchangeRates(readExchangeRates());
    };
    window.addEventListener('medo-pro-trader-rates-updated', handleRatesUpdated);
    return () => {
      window.removeEventListener('medo-pro-trader-rates-updated', handleRatesUpdated);
    };
  }, []);

  const loadActivityData = useCallback(async () => {
    if (!cleanSlug) {
      setLoading(false);
      setErrors(['معرّف المنشأة (tenant_slug) غير محدد']);
      return;
    }

    setLoading(true);
    const collectedErrors: string[] = [];

    try {
      const [
        entRes,
        walletsRes,
        customersRes,
        suppliersRes,
        inventoryRes,
        invoicesRes,
        purchasesRes,
      ] = await Promise.all([
        checkProTraderEntitlement(cleanSlug, cleanBranchId || undefined),
        supabase
          .from('tenant_wallets')
          .select('*')
          .eq('tenant_slug', cleanSlug),
        supabase
          .from('customers_ar')
          .select('*')
          .eq('tenant_slug', cleanSlug),
        supabase
          .from('vendors')
          .select('id, name, balance, phone, address')
          .eq('tenant_slug', cleanSlug),
        supabase
          .from('inventory')
          .select('*')
          .eq('tenant_slug', cleanSlug),
        supabase
          .from('invoices')
          .select('*')
          .eq('tenant_slug', cleanSlug),
        supabase
          .from('purchase_orders')
          .select('*')
          .eq('tenant_slug', cleanSlug),
      ]);

      setEntitlement(entRes);
      if (entRes.pointsBalanceError) {
        collectedErrors.push(entRes.pointsBalanceError);
      }

      // 1) Cashbox (tenant_wallets)
      let cashBalance = 0;
      if (walletsRes.error) {
        collectedErrors.push(`الصندوق (tenant_wallets): ${walletsRes.error.message}`);
      } else {
        const walletRows = Array.isArray(walletsRes.data) ? walletsRes.data : [];
        cashBalance = walletRows.reduce(
          (sum, row: any) =>
            sum + toSafeNumber(row.balance ?? row.current_balance ?? row.amount),
          0
        );
      }

      // 2) Customers AR
      let customersTotal = 0;
      if (customersRes.error) {
        collectedErrors.push(`العملاء (customers_ar): ${customersRes.error.message}`);
      } else {
        const rows = Array.isArray(customersRes.data) ? customersRes.data : [];
        customersTotal = rows.reduce(
          (sum, row: any) =>
            sum +
            toSafeNumber(
              row.current_balance ?? row.balance ?? row.total_due ?? row.outstanding_balance
            ),
          0
        );
      }

      // 3) Vendors AP (suppliers table replaced with vendors)
      let suppliersTotal = 0;
      if (suppliersRes.error) {
        collectedErrors.push(`الموردون (vendors): ${suppliersRes.error.message}`);
      } else {
        const rows = Array.isArray(suppliersRes.data) ? suppliersRes.data : [];
        suppliersTotal = rows.reduce(
          (sum, vendor: any) => sum + toSafeNumber(vendor.balance),
          0
        );
      }

      // 4) Inventory
      let mappedInventory: InventoryRow[] = [];
      let inventoryValue = 0;
      if (inventoryRes.error) {
        collectedErrors.push(`المخزون (inventory): ${inventoryRes.error.message}`);
      } else {
        const rows = Array.isArray(inventoryRes.data) ? inventoryRes.data : [];
        const scopedRows = cleanBranchId
          ? rows.filter(
              (r: any) => !r.branch_id || String(r.branch_id).trim() === cleanBranchId
            )
          : rows;

        mappedInventory = scopedRows.map((row: any, idx: number) => {
          const stock = toSafeNumber(
            row.quantity ?? row.stock_qty ?? row.current_stock ?? row.stock
          );
          const unitCost = toSafeNumber(
            row.cost_price ?? row.purchase_price ?? row.unit_cost ?? row.price
          );
          inventoryValue += stock * unitCost;
          const rawDate = row.last_purchase_date || row.updated_at || row.created_at || '';
          const formattedDate = rawDate
            ? String(rawDate).slice(0, 10)
            : '—';

          return {
            id: String(row.id ?? idx),
            code: String(row.sku ?? row.item_code ?? row.barcode ?? row.id ?? idx + 1),
            name: String(row.name ?? row.item_name ?? row.product_name ?? 'صنف بدون اسم'),
            currency: String(row.currency ?? PRO_TRADER_CONFIG.defaultCurrency),
            stock,
            unitCost,
            lastPurchase: formattedDate,
          };
        });
      }

      // 5) Sales & Sales Returns (invoices)
      let salesTotal = 0;
      let salesReturnsTotal = 0;
      if (invoicesRes.error) {
        collectedErrors.push(`المبيعات (invoices): ${invoicesRes.error.message}`);
      } else {
        const rows = Array.isArray(invoicesRes.data) ? invoicesRes.data : [];
        const scopedRows = cleanBranchId
          ? rows.filter(
              (r: any) => !r.branch_id || String(r.branch_id).trim() === cleanBranchId
            )
          : rows;

        for (const inv of scopedRows) {
          const amount = toSafeNumber(inv.total_amount ?? inv.net_total ?? inv.grand_total);
          const typeStr = String(inv.invoice_type ?? inv.type ?? '').toLowerCase();
          if (typeStr.includes('return') || typeStr.includes('مرتجع')) {
            salesReturnsTotal += amount;
          } else {
            salesTotal += amount;
          }
        }
      }

      // 6) Purchases & Purchase Returns (purchase_orders)
      let purchasesTotal = 0;
      let purchasesReturnsTotal = 0;
      if (purchasesRes.error) {
        collectedErrors.push(`المشتريات (purchase_orders): ${purchasesRes.error.message}`);
      } else {
        const rows = Array.isArray(purchasesRes.data) ? purchasesRes.data : [];
        const scopedRows = cleanBranchId
          ? rows.filter(
              (r: any) => !r.branch_id || String(r.branch_id).trim() === cleanBranchId
            )
          : rows;

        for (const po of scopedRows) {
          const amount = toSafeNumber(po.total_amount ?? po.net_total ?? po.grand_total);
          const statusStr = String(po.order_type ?? po.type ?? po.status ?? '').toLowerCase();
          if (statusStr.includes('return') || statusStr.includes('مرتجع')) {
            purchasesReturnsTotal += amount;
          } else {
            purchasesTotal += amount;
          }
        }
      }

      const netSales = salesTotal - salesReturnsTotal;
      const netPurchases = purchasesTotal - purchasesReturnsTotal;
      const profit = netSales - netPurchases;
      const returnOnSales = netSales > 0 ? (profit / netSales) * 100 : 0;
      const revenues = netSales;
      const expenses = netPurchases;
      const netIncome = revenues - expenses;

      setInventoryRows(mappedInventory);
      setMetrics({
        cashBalance,
        customersTotal,
        suppliersTotal,
        salesTotal,
        salesReturnsTotal,
        purchasesTotal,
        purchasesReturnsTotal,
        inventoryValue,
        openingInventory: 0,
        closingInventory: inventoryValue,
        profit,
        returnOnSales,
        revenues,
        expenses,
        netIncome,
      });
      setErrors(collectedErrors);
    } catch (err: any) {
      const msg = err?.message || 'حدث خطأ غير متوقع أثناء جلب البيانات';
      console.error('[ProTraderActivityView] load error:', err);
      setErrors([msg]);
    } finally {
      setLoading(false);
    }
  }, [cleanSlug, cleanBranchId]);

  useEffect(() => {
    void loadActivityData();
  }, [loadActivityData]);

  const activeCurrencyMeta = useMemo(
    () =>
      PRO_TRADER_CONFIG.currencies.find((c) => c.code === selectedCurrency) ||
      PRO_TRADER_CONFIG.currencies[0],
    [selectedCurrency]
  );

  const convertAmount = useCallback(
    (amountInYer: number): number => {
      const rate =
        selectedCurrency === 'YER'
          ? 1
          : exchangeRates[selectedCurrency] || DEFAULT_RATES[selectedCurrency] || 1;
      return rate > 0 ? amountInYer / rate : amountInYer;
    },
    [selectedCurrency, exchangeRates]
  );

  const formatMoney = useCallback(
    (amountInYer: number): string => {
      const converted = convertAmount(amountInYer);
      return `${converted.toLocaleString('en-US', {
        minimumFractionDigits: selectedCurrency === 'YER' ? 0 : 2,
        maximumFractionDigits: selectedCurrency === 'YER' ? 0 : 2,
      })} ${activeCurrencyMeta.symbol}`;
    },
    [convertAmount, selectedCurrency, activeCurrencyMeta.symbol]
  );

  const filteredInventory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return inventoryRows.slice(0, 20);
    return inventoryRows
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.currency.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [inventoryRows, searchQuery]);

  const handleQuickBackup = async () => {
    if (backingUp) return;
    setBackingUp(true);
    try {
      const result = await exportProTraderBackup(cleanSlug, cleanBranchId);
      if (result.success && result.filename) {
        try {
          localStorage.setItem(
            `medo_pro_trader_backup_${cleanSlug || 'default'}`,
            result.exportedAt || new Date().toISOString()
          );
        } catch {
          // ignore storage quota errors
        }
        showToast('success', `✅ تم: ${result.filename}`);
      } else {
        showToast('error', `❌ ${result.error || 'فشل تصدير النسخة الاحتياطية'}`);
      }
    } catch (err: any) {
      showToast('error', `❌ فشل النسخ الاحتياطي: ${err?.message || 'خطأ غير متوقع'}`);
    } finally {
      setBackingUp(false);
    }
  };

  const handleQuickAction = (action: string) => {
    const target = INTERNAL_VIEW_MAP[action] || action;
    if (onNavigate && target) {
      onNavigate(target);
    } else {
      showToast('info', `الإجراء: ${action}`);
    }
  };

  const daysLeft = entitlement?.daysLeft ?? null;
  const pointsBalance = entitlement?.pointsBalance ?? null;

  return (
    <div
      dir="rtl"
      className="p-4 pb-24 w-full relative z-10 text-white font-['Cairo','Tajawal',sans-serif]"
      style={{ WebkitOverflowScrolling: 'touch', touchAction: 'auto' }}
    >
      {/* Internal Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 left-4 z-50 px-4 py-3 rounded-lg shadow-xl text-xs font-bold border ${
            toast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-400/60 text-emerald-100'
              : toast.type === 'error'
              ? 'bg-red-950/95 border-red-400/60 text-red-100'
              : 'bg-[#112240]/95 border-[#C9A227]/60 text-white'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* أ) الشريط العلوي (Top Bar) */}
      <header className="sticky top-0 z-30 bg-[#112240]/95 backdrop-blur border-b border-[#C9A227]/30 px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenDrawer()}
              aria-label="فتح القائمة الجانبية"
              className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 flex items-center justify-center text-lg font-bold cursor-pointer"
            >
              ☰
            </button>
            <div>
              <h1 className="text-[#C9A227] text-lg font-bold leading-tight">
                تقارير النشاط
              </h1>
              <p className="text-[11px] text-slate-300">
                {PRO_TRADER_CONFIG.packageNameAr}
                {cleanSlug ? ` • ${cleanSlug}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Subscription / Points Warning Badges */}
            {daysLeft === 0 && (
              <span className="px-2.5 py-1 rounded-full bg-red-950/80 border border-red-400/50 text-red-200 text-xs font-bold">
                🔴 انتهى الاشتراك
              </span>
            )}
            {daysLeft !== null && daysLeft > 0 && daysLeft < 7 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-950/80 border border-amber-400/50 text-amber-200 text-xs font-bold">
                ⚠️ الاشتراك ينتهي قريباً ({daysLeft} يوم)
              </span>
            )}
            {pointsBalance !== null && pointsBalance < 1000 && (
              <span className="px-2.5 py-1 rounded-full bg-amber-950/80 border border-amber-400/50 text-amber-200 text-xs font-bold">
                ⚠️ النقاط منخفضة ({pointsBalance})
              </span>
            )}

            {onOpenBiometric && (
              <button
                type="button"
                onClick={() => onOpenBiometric()}
                className="px-3 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/15 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                🔐 البصمة
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (onOpenUnitsModal) {
                  onOpenUnitsModal();
                } else {
                  setIsUnitsModalOpen(true);
                }
              }}
              className="px-3 py-2 rounded-lg bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              ⚙️ الوحدات والعملات
            </button>

            <button
              type="button"
              onClick={() => onOpenMoreMenu()}
              aria-label="المزيد"
              className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 flex items-center justify-center text-lg font-bold cursor-pointer"
            >
              ⋮
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-5 space-y-5">
        {/* Error Banner (No Silent Failure) */}
        {errors.length > 0 && (
          <div className="bg-red-950/60 border border-red-400/40 rounded-xl p-3.5 text-xs text-red-200 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-red-300">
                تنبيه: تعذر جلب بعض البيانات من السحابة
              </p>
              <button
                type="button"
                onClick={() => void loadActivityData()}
                className="px-2.5 py-1 rounded-md bg-red-900/70 border border-red-400/40 text-white font-semibold cursor-pointer"
              >
                إعادة المحاولة
              </button>
            </div>
            <ul className="list-disc list-inside space-y-0.5">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* ب) شريط الأزرار السريع (Quick Actions) */}
        <section className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleQuickAction('sales')}
              className="bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors cursor-pointer"
            >
              🛒 المبيعات
            </button>
            <button
              type="button"
              disabled={backingUp}
              onClick={() => void handleQuickBackup()}
              className="bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 font-bold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors cursor-pointer disabled:opacity-55"
            >
              {backingUp ? '⏳ جاري التصدير...' : '💾 نسخة بدر (.BADR)'}
            </button>
            <button
              type="button"
              onClick={() => handleQuickAction('purchases')}
              className="bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 font-bold text-xs sm:text-sm px-4 py-2 rounded-lg transition-colors cursor-pointer"
            >
              📦 المشتريات
            </button>

            <div className="flex-1 min-w-[200px]">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="🔍 بحث (الصنف / العميل / المورد)..."
                className="w-full bg-[#0A192F] border border-[#C9A227]/30 rounded-lg px-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#C9A227] font-bold">💱</span>
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                aria-label="تحديد العملة"
                className="bg-[#0A192F] border border-[#C9A227]/40 rounded-lg px-3 py-2 text-xs sm:text-sm font-bold text-white focus:outline-none focus:border-[#C9A227]"
              >
                {PRO_TRADER_CONFIG.currencies.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.nameAr}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Loading State */}
        {loading ? (
          <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-10 text-center">
            <div className="inline-block w-9 h-9 border-3 border-[#C9A227]/30 border-t-[#C9A227] rounded-full animate-spin mb-3" />
            <p className="text-sm font-bold text-[#C9A227]">جاري تحميل تقارير النشاط...</p>
          </div>
        ) : (
          <>
            {/* ج) بطاقات الصندوق والعملاء والموردين (KPI Cards) */}
            <section className="space-y-3">
              <h2 className="text-[#C9A227] text-lg font-bold">
                الصندوق والذمم الرئيسية
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 space-y-1">
                  <p className="text-xs text-slate-300 font-semibold">💰 الصندوق</p>
                  <p className="text-2xl font-bold text-white tabular-nums">
                    {formatMoney(metrics.cashBalance)}
                  </p>
                </div>

                <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 space-y-1">
                  <p className="text-xs text-slate-300 font-semibold">👥 العملاء (لك)</p>
                  <p className="text-2xl font-bold text-emerald-300 tabular-nums">
                    {formatMoney(metrics.customersTotal)}
                  </p>
                </div>

                <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 space-y-1">
                  <p className="text-xs text-slate-300 font-semibold">🏭 الموردون (عليك)</p>
                  <p className="text-2xl font-bold text-amber-300 tabular-nums">
                    {formatMoney(metrics.suppliersTotal)}
                  </p>
                </div>

                <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 grid grid-cols-2 gap-2 content-center">
                  <button
                    type="button"
                    onClick={() => handleQuickAction('receipt_voucher')}
                    className="px-2 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 text-[11px] font-bold cursor-pointer"
                  >
                    📥 سند قبض
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAction('payment_voucher')}
                    className="px-2 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 text-[11px] font-bold cursor-pointer"
                  >
                    📤 سند صرف
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAction('sales_return')}
                    className="px-2 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-white hover:border-[#C9A227] text-[11px] font-semibold cursor-pointer"
                  >
                    ↩️ مرتجع مبيعات
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickAction('purchases_return')}
                    className="px-2 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-white hover:border-[#C9A227] text-[11px] font-semibold cursor-pointer"
                  >
                    ↩️ مرتجع مشتريات
                  </button>
                </div>
              </div>
            </section>

            {/* د) جدول/بطاقات الجرد والمطابقة */}
            <section className="space-y-3">
              <h2 className="text-[#C9A227] text-lg font-bold">الجرد والمطابقة</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: '📊 الربح', value: formatMoney(metrics.profit) },
                  { label: '📦 المخزون', value: formatMoney(metrics.inventoryValue) },
                  { label: '📅 بضاعة أول المدة', value: formatMoney(metrics.openingInventory) },
                  { label: '📅 بضاعة آخر المدة', value: formatMoney(metrics.closingInventory) },
                  { label: '🛒 المشتريات', value: formatMoney(metrics.purchasesTotal) },
                  { label: '💵 المبيعات', value: formatMoney(metrics.salesTotal) },
                  { label: '↩️ مردود المشتريات', value: formatMoney(metrics.purchasesReturnsTotal) },
                  { label: '↩️ مردود المبيعات', value: formatMoney(metrics.salesReturnsTotal) },
                  {
                    label: '💰 العائد',
                    value: `${metrics.returnOnSales.toFixed(1)}%`,
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4"
                  >
                    <p className="text-xs text-slate-300 mb-1">{card.label}</p>
                    <p className="text-lg font-bold text-white tabular-nums">{card.value}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* هـ) قسم الإيرادات والمصروفات والصافي */}
            <section className="space-y-3">
              <h2 className="text-[#C9A227] text-lg font-bold">
                الإيرادات والمصروفات والصافي
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => handleQuickAction('revenues')}
                  className="bg-[#112240] border border-emerald-400/30 hover:border-emerald-400 rounded-xl p-4 text-right cursor-pointer transition-colors"
                >
                  <p className="text-xs text-emerald-300 font-semibold mb-1">📈 الإيرادات</p>
                  <p className="text-2xl font-bold text-white tabular-nums">
                    {formatMoney(metrics.revenues)}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickAction('expenses')}
                  className="bg-[#112240] border border-rose-400/30 hover:border-rose-400 rounded-xl p-4 text-right cursor-pointer transition-colors"
                >
                  <p className="text-xs text-rose-300 font-semibold mb-1">📉 المصروفات</p>
                  <p className="text-2xl font-bold text-white tabular-nums">
                    {formatMoney(metrics.expenses)}
                  </p>
                </button>
                <div className="bg-[#112240] border border-[#C9A227]/50 rounded-xl p-4">
                  <p className="text-xs text-[#C9A227] font-semibold mb-1">💰 الصافي</p>
                  <p
                    className={`text-2xl font-bold tabular-nums ${
                      metrics.netIncome >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {formatMoney(metrics.netIncome)}
                  </p>
                </div>
              </div>
            </section>

            {/* و) جدول المخزون */}
            <section className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[#C9A227] text-lg font-bold">
                  جدول المخزون ({filteredInventory.length})
                </h2>
                <button
                  type="button"
                  onClick={() => void loadActivityData()}
                  className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#C9A227]/35 text-[#C9A227] text-xs font-bold hover:bg-[#C9A227]/10 cursor-pointer"
                >
                  تحديث البيانات
                </button>
              </div>

              <div
                className="overflow-x-auto rounded-lg border border-[#C9A227]/20"
                style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-x pan-y' }}
              >
                <table className="w-full text-right text-xs sm:text-sm">
                  <thead className="sticky top-0 bg-[#0A192F] text-[#C9A227] border-b border-[#C9A227]/30">
                    <tr>
                      <th className="py-2.5 px-3 whitespace-nowrap">رقم الصنف</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">اسم الصنف</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">العملة</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">المخزون</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">تكلفة الوحدة</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">آخر شراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/40">
                    {filteredInventory.map((item) => (
                      <tr key={item.id} className="hover:bg-[#0A192F]/50">
                        <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                          {item.code}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-white">
                          {item.name}
                        </td>
                        <td className="py-2.5 px-3 text-[#C9A227] font-mono">
                          {item.currency}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums font-bold text-white">
                          {item.stock}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-slate-200 whitespace-nowrap">
                          {formatMoney(item.unitCost)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-300 whitespace-nowrap">
                          {item.lastPurchase}
                        </td>
                      </tr>
                    ))}
                    {filteredInventory.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-xs text-slate-400"
                        >
                          لا توجد أصناف مطابقة لعرضها في جدول المخزون
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Units & Currencies Modal (fallback when parent does not manage it) */}
      {!onOpenUnitsModal && (
        <UnitsCurrenciesModal
          isOpen={isUnitsModalOpen}
          onClose={() => setIsUnitsModalOpen(false)}
          activeSlug={cleanSlug}
        />
      )}
    </div>
  );
};

export default ProTraderActivityView;
