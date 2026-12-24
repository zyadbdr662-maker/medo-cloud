import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';
import { TenantIsolationService } from '../../services/tenantIsolationService';
import {
  checkProTraderEntitlement,
  ProTraderEntitlement,
} from '../../services/proTraderEntitlementService';
import { ProTraderActivityView } from './ProTraderActivityView';
import { ProTraderDrawer } from './ProTraderDrawer';
import { ProTraderMoreMenu } from './ProTraderMoreMenu';
import { UnitsCurrenciesModal } from './UnitsCurrenciesModal';
import { ProTraderSalesView } from './ProTraderSalesView';
import { ProTraderPurchasesView } from './ProTraderPurchasesView';
import { ProTraderInventoryView } from './ProTraderInventoryView';
import { ProTraderCustomersView } from './ProTraderCustomersView';
import { ProTraderSuppliersView } from './ProTraderSuppliersView';
import { ProTraderTreasuryView } from './ProTraderTreasuryView';
import { ProTraderAccountingView } from './ProTraderAccountingView';
import { ProTraderExpensesView } from './ProTraderExpensesView';
import { ProTraderReportsView } from './ProTraderReportsView';
import { BiometricLoginModal } from './BiometricLoginModal';

export interface ProTraderSuiteShellProps {
  packageSlug?: string;
  tenantSlug?: string;
  branchId?: string;
  appMode?: boolean;
}

interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

type ProTraderView =
  | 'home'
  | 'sales'
  | 'purchases'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'treasury'
  | 'accounting'
  | 'expenses'
  | 'reports';

const VIEW_ALIASES: Record<string, ProTraderView> = {
  home: 'home',
  activity: 'home',
  sales: 'sales',
  'sales-returns': 'sales',
  sales_return: 'sales',
  purchases: 'purchases',
  'purchase-returns': 'purchases',
  purchases_return: 'purchases',
  inventory: 'inventory',
  customers: 'customers',
  suppliers: 'suppliers',
  vendors: 'suppliers',
  treasury: 'treasury',
  cashbox: 'treasury',
  receipt: 'treasury',
  payment: 'treasury',
  receipt_voucher: 'treasury',
  payment_voucher: 'treasury',
  accounting: 'accounting',
  expenses: 'expenses',
  expense: 'expenses',
  pnl: 'accounting',
  reports: 'reports',
  balance: 'reports',
  balance_sheet: 'reports',
  guide: 'reports',
  backup: 'reports',
};

const VIEW_LABELS_AR: Record<ProTraderView, string> = {
  home: 'تقارير النشاط',
  sales: '🛒 المبيعات',
  purchases: '📦 المشتريات',
  inventory: '📋 المخزون',
  customers: '👥 العملاء',
  suppliers: '🏭 الموردون',
  treasury: '💰 الصندوق والخزينة',
  accounting: '📒 القيود والمحاسبة',
  expenses: '💸 المصروفات',
  reports: '📊 التقارير والميزانية',
};

export const ProTraderSuiteShell: React.FC<ProTraderSuiteShellProps> = (props) => {

  const urlParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();

  const packageSlug =
    props.packageSlug ||
    urlParams.get('package') ||
    PRO_TRADER_CONFIG.packageSlug;
  const tenantSlug = (
    props.tenantSlug ||
    urlParams.get('tenant') ||
    TenantIsolationService.getActiveTenant() ||
    ''
  )
    .trim()
    .toLowerCase();
  const branchId = (
    props.branchId ||
    urlParams.get('branch') ||
    ''
  ).trim();
  const appMode =
    props.appMode !== undefined
      ? props.appMode
      : urlParams.get('app_mode') === '1';

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);
  const [isUnitsModalOpen, setIsUnitsModalOpen] = useState<boolean>(false);
  const [isBiometricModalOpen, setIsBiometricModalOpen] = useState<boolean>(false);
  const [isLoginGatePassed, setIsLoginGatePassed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('pro_trader_hide_login') === 'true';
    } catch {
      return false;
    }
  });
  const [skipLoginNextTime, setSkipLoginNextTime] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('pro_trader_hide_login') === 'true';
    } catch {
      return false;
    }
  });
  const [entitlement, setEntitlement] = useState<ProTraderEntitlement | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ProTraderView>('home');
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasAutoOpenedBiometricRef = useRef<boolean>(false);

  useEffect(() => {
    if (
      !loading &&
      entitlement?.hasAccess &&
      !isLoginGatePassed &&
      !hasAutoOpenedBiometricRef.current
    ) {
      hasAutoOpenedBiometricRef.current = true;
      setIsBiometricModalOpen(true);
    }
  }, [loading, entitlement?.hasAccess, isLoginGatePassed]);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    document.body.style.overflow = 'auto';
    document.documentElement.style.overflow = 'auto';
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    if (tenantSlug) {
      TenantIsolationService.setActiveTenant(tenantSlug);
    }
  }, [tenantSlug]);

  useEffect(() => {
    let mounted = true;

    const verifyAccess = async () => {
      setLoading(true);
      try {
        const result = await checkProTraderEntitlement(
          tenantSlug,
          branchId || undefined
        );
        if (!mounted) return;
        setEntitlement(result);
      } catch (err: any) {
        if (!mounted) return;
        setEntitlement({
          hasAccess: false,
          reason: `فشل التحقق من الصلاحيات: ${err?.message || 'خطأ غير متوقع'}`,
        });
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void verifyAccess();
    return () => {
      mounted = false;
    };
  }, [tenantSlug, branchId]);

  const handleNavigate = useCallback((target: string) => {
    const cleaned = (target || '').trim().toLowerCase().replace(/^\//, '').split('?')[0];
    const resolved = VIEW_ALIASES[cleaned] || 'home';
    setIsDrawerOpen(false);
    setIsMoreMenuOpen(false);
    setActiveView(resolved);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleBack = useCallback(() => {
    setActiveView('home');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleMoreAction = useCallback(
    (action: string) => {
      setIsMoreMenuOpen(false);
      try {
        switch (action) {
          case 'restore_backup':
            handleNavigate('reports');
            showToast('info', 'يمكنك مراجعة التقارير والنسخ الاحتياطي من القائمة الجانبية');
            break;
          case 'set_tax_discount':
            showToast('info', 'الإعدادات الضريبية والخصم — قريباً');
            break;
          case 'year_end_close':
            handleNavigate('accounting');
            break;
          case 'change_password':
            showToast('info', 'تغيير كلمة المرور — قريباً');
            break;
          case 'hide_login':
            localStorage.setItem('pro_trader_hide_login', 'true');
            setSkipLoginNextTime(true);
            setIsLoginGatePassed(true);
            showToast('success', '✅ تم إخفاء شاشة الدخول');
            break;
          case 'hide_income_statement':
            localStorage.setItem('pro_trader_hide_income', 'true');
            showToast('success', '✅ تم إخفاء قائمة الدخل');
            break;
          case 'show_instructions':
            handleNavigate('reports');
            break;
          case 'logout':
            setIsLoginGatePassed(false);
            showToast('info', 'تم قفل شاشة التاجر المحترف');
            break;
          default:
            showToast('info', `الإجراء: ${action}`);
        }
      } catch (err: any) {
        showToast('error', `تعذر تنفيذ الإجراء: ${err?.message || 'خطأ غير متوقع'}`);
      }
    },
    [handleNavigate, showToast]
  );

  const renderView = () => {
    switch (activeView) {
      case 'sales':
        return (
          <ProTraderSalesView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'purchases':
        return (
          <ProTraderPurchasesView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'inventory':
        return (
          <ProTraderInventoryView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'customers':
        return (
          <ProTraderCustomersView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'suppliers':
        return (
          <ProTraderSuppliersView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'treasury':
        return (
          <ProTraderTreasuryView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'accounting':
        return (
          <ProTraderAccountingView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'expenses':
        return (
          <ProTraderExpensesView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'reports':
        return (
          <ProTraderReportsView
            onBack={handleBack}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />
        );
      case 'home':
      default:
        return (
          <ProTraderActivityView
            activeSlug={tenantSlug}
            branchId={branchId}
            onOpenDrawer={() => setIsDrawerOpen(true)}
            onOpenMoreMenu={() => setIsMoreMenuOpen((prev) => !prev)}
            onOpenUnitsModal={() => setIsUnitsModalOpen(true)}
            onOpenBiometric={() => setIsBiometricModalOpen(true)}
            onNavigate={handleNavigate}
          />
        );
    }
  };

  const toastColorClass =
    toast?.type === 'success'
      ? 'bg-emerald-950/95 border border-emerald-400/60 text-emerald-100'
      : toast?.type === 'error'
      ? 'bg-red-950/95 border border-red-400/60 text-red-100'
      : 'bg-[#112240]/95 border border-[#C9A227]/60 text-white';

  return (
    <div
      className="min-h-screen bg-[#0A192F] text-white font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
      data-package={packageSlug}
      data-app-mode={appMode ? '1' : '0'}
    >
      {/* Loading State */}
      {loading && (
        <div className="flex items-center justify-center min-h-screen p-6">
          <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 max-w-md w-full text-center shadow-2xl">
            <div className="inline-block w-12 h-12 border-4 border-[#C9A227]/30 border-t-[#C9A227] rounded-full animate-spin mb-4" />
            <p className="text-lg font-bold text-[#C9A227]">
              ⏳ جاري التحقق من الصلاحيات...
            </p>
            <p className="text-xs text-slate-300 mt-2">
              {PRO_TRADER_CONFIG.packageNameAr}
            </p>
          </div>
        </div>
      )}

      {/* Access Denied */}
      {!loading && (!entitlement || !entitlement.hasAccess) && (
        <div className="flex items-center justify-center min-h-screen p-6">
          <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 max-w-md w-full text-center shadow-2xl">
            <div className="text-6xl mb-4" aria-hidden="true">
              🔒
            </div>
            <h2 className="text-2xl font-bold text-[#C9A227] mb-4">
              غير مصرح لك بالدخول
            </h2>
            <p className="text-gray-300 mb-6 text-sm leading-relaxed">
              {entitlement?.reason || 'تعذر التحقق من صلاحية الوصول لباقة نظام التاجر المحترف'}
            </p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setIsBiometricModalOpen(true)}
                className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold px-6 py-3 rounded-lg transition-colors cursor-pointer"
              >
                🔐 الدخول بالبصمة
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = '/';
                }}
                className="w-full bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/10 font-bold px-6 py-3 rounded-lg transition-colors cursor-pointer"
              >
                العودة للنظام
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = '/login';
                }}
                className="w-full bg-transparent border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 font-semibold px-6 py-3 rounded-lg transition-colors cursor-pointer"
              >
                تسجيل الدخول بحساب آخر
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pro Trader Welcome & Biometric Login Screen */}
      {!loading && entitlement?.hasAccess && !isLoginGatePassed && (
        <div className="flex items-center justify-center min-h-screen p-6">
          <div className="bg-[#112240] border-2 border-[#C9A227]/50 rounded-2xl p-7 max-w-md w-full text-center shadow-2xl space-y-5">
            <div className="mx-auto w-20 h-20 rounded-2xl bg-[#0A192F] border-2 border-[#C9A227] flex items-center justify-center text-4xl shadow-inner">
              🔐
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold tracking-wide text-[#C9A227]">
                MeDo Cloud • البوابة المعزولة
              </p>
              <h1 className="text-2xl font-bold text-white">
                {PRO_TRADER_CONFIG.packageNameAr}
              </h1>
              {tenantSlug && (
                <p className="text-xs text-slate-300 font-mono" dir="ltr">
                  {tenantSlug}
                </p>
              )}
            </div>

            <div className="bg-[#0A192F]/80 border border-[#C9A227]/25 rounded-xl p-3 text-xs text-slate-300 leading-relaxed">
              سجّل دخولك بالبصمة (WebAuthn) أو ادخل مباشرة إلى تقارير النشاط والنسخ الاحتياطي <span className="font-mono text-[#C9A227]">.BADR</span>.
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setIsBiometricModalOpen(true)}
                className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold px-6 py-3 rounded-xl transition-colors cursor-pointer text-sm shadow-lg"
              >
                🔐 الدخول بالبصمة
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem(
                      'pro_trader_hide_login',
                      skipLoginNextTime ? 'true' : 'false'
                    );
                  } catch {
                    // ignore storage error
                  }
                  setIsLoginGatePassed(true);
                }}
                className="w-full bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/10 font-bold px-6 py-3 rounded-xl transition-colors cursor-pointer text-sm"
              >
                🚀 الدخول إلى تقارير النشاط
              </button>
            </div>

            <label className="flex items-center justify-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={skipLoginNextTime}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSkipLoginNextTime(checked);
                  try {
                    localStorage.setItem(
                      'pro_trader_hide_login',
                      checked ? 'true' : 'false'
                    );
                  } catch {
                    // ignore storage error
                  }
                }}
                className="accent-[#C9A227] w-4 h-4 rounded"
              />
              <span>تخطي شاشة الدخول في المرات القادمة</span>
            </label>
          </div>
        </div>
      )}

      {/* Access Granted — Full Suite (Internal Routing Only) */}
      {!loading && entitlement?.hasAccess && isLoginGatePassed && (
        <>
          {activeView !== 'home' && (
            <div className="bg-[#112240] border-b border-[#C9A227]/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 max-w-7xl mx-auto">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(true)}
                  aria-label="فتح القائمة الجانبية"
                  className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 flex items-center justify-center text-base font-bold cursor-pointer"
                >
                  ☰
                </button>
                <span className="text-xs sm:text-sm font-bold text-[#C9A227]">
                  {VIEW_LABELS_AR[activeView]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsBiometricModalOpen(true)}
                  aria-label="البصمة"
                  className="px-2.5 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 flex items-center justify-center text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  🔐 البصمة
                </button>
                <button
                  type="button"
                  onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                  aria-label="المزيد"
                  className="w-9 h-9 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 flex items-center justify-center text-base font-bold cursor-pointer"
                >
                  ⋮
                </button>
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 text-xs font-bold cursor-pointer"
                >
                  العودة لتقارير النشاط
                </button>
              </div>
            </div>
          )}

          {/* Active Internal View */}
          {renderView()}

          {/* ProTraderDrawer */}
          <ProTraderDrawer
            isOpen={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
            tenantSlug={tenantSlug}
            branchId={branchId}
            onNavigate={handleNavigate}
            onOpenBiometric={() => setIsBiometricModalOpen(true)}
          />

          {/* ProTraderMoreMenu */}
          <ProTraderMoreMenu
            isOpen={isMoreMenuOpen}
            onClose={() => setIsMoreMenuOpen(false)}
            onAction={handleMoreAction}
            tenantSlug={tenantSlug}
            branchId={branchId}
          />

          {/* UnitsCurrenciesModal */}
          <UnitsCurrenciesModal
            isOpen={isUnitsModalOpen}
            onClose={() => setIsUnitsModalOpen(false)}
            activeSlug={tenantSlug}
          />

          {/* Toast */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`fixed top-4 right-4 z-[999] px-4 py-3 rounded-lg shadow-lg text-xs font-bold ${toastColorClass}`}
            >
              {toast.message}
            </div>
          )}
        </>
      )}

      {/* Biometric Login Modal (available pre-gate and inside suite) */}
      <BiometricLoginModal
        isOpen={isBiometricModalOpen}
        onClose={() => setIsBiometricModalOpen(false)}
        tenantSlug={tenantSlug}
        onSuccess={() => {
          setIsBiometricModalOpen(false);
          setEntitlement({ hasAccess: true });
          setIsLoginGatePassed(true);
          showToast('success', '✅ تم التحقق بالبصمة وفتح النظام');
        }}
      />
    </div>
  );
};

export default ProTraderSuiteShell;
