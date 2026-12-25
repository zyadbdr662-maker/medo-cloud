import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';
import { TenantIsolationService } from '../../services/tenantIsolationService';
import {
  checkProTraderEntitlement,
  ProTraderEntitlement,
} from '../../services/proTraderEntitlementService';
import { useActiveBranch } from '../../hooks/useActiveBranch';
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
import { ProTraderRevenuesView } from './ProTraderRevenuesView';
import { ProTraderReportsView } from './ProTraderReportsView';
import { SuiteSettingsView } from '../SuiteSettingsView';
import { PWAInstallButton } from '../PWAInstallButton';
import { BiometricLoginModal } from './BiometricLoginModal';
import { ProTraderLoginScreen } from './ProTraderLoginScreen';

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
  | 'revenues'
  | 'reports'
  | 'settings';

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
  revenues: 'revenues',
  expenses_revenues: 'revenues',
  pnl: 'revenues',
  reports: 'reports',
  financial_reports: 'reports',
  balance: 'reports',
  balance_sheet: 'reports',
  guide: 'reports',
  backup: 'reports',
  settings: 'settings',
};

const ROUTE_MAP: Record<string, string> = {
  sales: '/sales',
  'sales-returns': '/sales',
  sales_return: '/sales',
  purchases: '/purchases',
  'purchase-returns': '/purchases',
  purchases_return: '/purchases',
  customers: '/customers',
  suppliers: '/suppliers',
  vendors: '/suppliers',
  treasury: '/treasury',
  cashbox: '/treasury',
  receipt: '/treasury',
  payment: '/treasury',
  receipt_voucher: '/treasury',
  payment_voucher: '/treasury',
  inventory: '/inventory',
  accounting: '/accounting',
  expenses: 'expenses',
  expense: 'expenses',
  revenues: 'revenues',
  expenses_revenues: 'revenues',
  pnl: 'revenues',
  reports: 'reports',
  financial_reports: 'reports',
  balance: 'reports',
  balance_sheet: 'reports',
  guide: 'reports',
  backup: '/settings/backup',
  'settings/backup': '/settings/backup',
  settings: 'settings',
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
  revenues: '📈 الإيرادات والمصروفات والصافي',
  reports: '📊 التقارير والميزانية',
  settings: '⚙️ الإعدادات',
};

export const ProTraderSuiteShell: React.FC<ProTraderSuiteShellProps> = (props) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeSlug, activeBranchId } = useActiveBranch();

  const packageSlug =
    props.packageSlug ||
    searchParams.get('package') ||
    PRO_TRADER_CONFIG.packageSlug;
  // Ignore useActiveBranch's hardcoded 'medo-tech' default unless TenantIsolationService has a real tenant
  const contextSlug =
    (activeSlug && activeSlug !== 'medo-tech' ? activeSlug : '') ||
    TenantIsolationService.getActiveTenant() ||
    '';
  const storedTenantSlug =
    typeof window !== 'undefined'
      ? (() => {
          try {
            return (
              localStorage.getItem('activeTenantSlug') ||
              sessionStorage.getItem('activeTenantSlug') ||
              localStorage.getItem('medo_last_tenant') ||
              ''
            );
          } catch {
            return '';
          }
        })()
      : '';
  const storedBranchId =
    typeof window !== 'undefined'
      ? (() => {
          try {
            return localStorage.getItem('activeBranchId') || '';
          } catch {
            return '';
          }
        })()
      : '';
  const tenantSlug = (
    props.tenantSlug ||
    searchParams.get('tenant') ||
    contextSlug ||
    storedTenantSlug ||
    ''
  )
    .trim()
    .toLowerCase();
  const branchId = (
    props.branchId ||
    searchParams.get('branch') ||
    activeBranchId ||
    storedBranchId ||
    ''
  ).trim();
  const appMode =
    props.appMode !== undefined
      ? props.appMode
      : (searchParams.get('app_mode') ?? '1') === '1';

  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState<boolean>(false);
  const [isUnitsModalOpen, setIsUnitsModalOpen] = useState<boolean>(false);
  const [isBiometricModalOpen, setIsBiometricModalOpen] = useState<boolean>(false);
  const [authenticated, setAuthenticated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return (
        localStorage.getItem('pro_trader_authenticated') === '1' ||
        localStorage.getItem('pro_trader_hide_login') === 'true'
      );
    } catch {
      return false;
    }
  });
  const [entitlement, setEntitlement] = useState<ProTraderEntitlement | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<ProTraderView>('home');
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

  // Dynamic PWA manifest for Pro Trader standalone app
  useEffect(() => {
    const existing = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prevHref = existing?.getAttribute('href') || '/manifest_general.json';
    const link = existing || document.createElement('link');
    if (!existing) {
      link.setAttribute('rel', 'manifest');
      document.head.appendChild(link);
    }
    link.setAttribute('href', '/manifest_pro.json');
    return () => {
      if (existing) {
        existing.setAttribute('href', prevHref);
      } else if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
    };
  }, []);

  useEffect(() => {
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const rootEl = document.getElementById('root');

    // Enforce a single native scroll container (documentElement / window) on /pro-trader
    // to eliminate the nested overflow-y:auto + touch-action:pan-y trap from global CSS.
    htmlEl.style.setProperty('overflow-y', 'auto', 'important');
    htmlEl.style.setProperty('overflow-x', 'hidden', 'important');
    htmlEl.style.setProperty('height', 'auto', 'important');
    htmlEl.style.setProperty('touch-action', 'auto', 'important');
    htmlEl.style.setProperty('overscroll-behavior-y', 'auto', 'important');
    htmlEl.style.setProperty('-webkit-overflow-scrolling', 'touch', 'important');

    bodyEl.style.setProperty('overflow', 'visible', 'important');
    bodyEl.style.setProperty('height', 'auto', 'important');
    bodyEl.style.setProperty('min-height', '100vh', 'important');
    bodyEl.style.setProperty('touch-action', 'auto', 'important');
    bodyEl.style.setProperty('overscroll-behavior-y', 'auto', 'important');
    bodyEl.style.setProperty('-webkit-overflow-scrolling', 'touch', 'important');

    if (rootEl) {
      rootEl.style.setProperty('overflow', 'visible', 'important');
      rootEl.style.setProperty('height', 'auto', 'important');
      rootEl.style.setProperty('min-height', '100vh', 'important');
      rootEl.style.setProperty('touch-action', 'auto', 'important');
      rootEl.style.setProperty('overscroll-behavior-y', 'auto', 'important');
    }

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      htmlEl.style.removeProperty('overflow-y');
      htmlEl.style.removeProperty('overflow-x');
      htmlEl.style.removeProperty('height');
      htmlEl.style.removeProperty('touch-action');
      htmlEl.style.removeProperty('overscroll-behavior-y');
      htmlEl.style.removeProperty('-webkit-overflow-scrolling');

      bodyEl.style.removeProperty('overflow');
      bodyEl.style.removeProperty('height');
      bodyEl.style.removeProperty('min-height');
      bodyEl.style.removeProperty('touch-action');
      bodyEl.style.removeProperty('overscroll-behavior-y');
      bodyEl.style.removeProperty('-webkit-overflow-scrolling');

      if (rootEl) {
        rootEl.style.removeProperty('overflow');
        rootEl.style.removeProperty('height');
        rootEl.style.removeProperty('min-height');
        rootEl.style.removeProperty('touch-action');
        rootEl.style.removeProperty('overscroll-behavior-y');
      }
    };
  }, []);

  useEffect(() => {
    if (tenantSlug) {
      TenantIsolationService.setActiveTenant(tenantSlug);
      try {
        localStorage.setItem('medo_last_tenant', tenantSlug);
        localStorage.setItem('activeTenantSlug', tenantSlug);
        sessionStorage.setItem('activeTenantSlug', tenantSlug);
      } catch {
        // ignore storage errors
      }
    }
    if (branchId) {
      try {
        localStorage.setItem('activeBranchId', branchId);
      } catch {
        // ignore storage errors
      }
    }
  }, [tenantSlug, branchId]);

  useEffect(() => {
    if (!tenantSlug) {
      setLoading(false);
      return;
    }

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

  useEffect(() => {
    if (!isDrawerOpen) {
      document.body.style.setProperty('overflow', 'visible', 'important');
    }
    return () => {
      document.body.style.setProperty('overflow', 'visible', 'important');
      document.body.style.setProperty('touch-action', 'auto', 'important');
    };
  }, [isDrawerOpen]);

  const handleNavigate = useCallback(
    (path: string) => {
      setIsDrawerOpen(false);
      setIsMoreMenuOpen(false);
      const raw = (path || '').trim();
      const hasLeadingSlash = raw.startsWith('/');
      const cleaned = raw.toLowerCase().replace(/^\/+/, '').split('?')[0];
      if (!hasLeadingSlash) {
        const internalView = VIEW_ALIASES[cleaned];
        if (internalView) {
          setActiveView(internalView);
          if (typeof window !== 'undefined') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
      }
      const mapped = ROUTE_MAP[cleaned];
      if (mapped && !mapped.startsWith('/') && VIEW_ALIASES[mapped]) {
        setActiveView(VIEW_ALIASES[mapped]);
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      if (!tenantSlug || !branchId) {
        showToast('error', 'تعذر التنقل: معرّف المنشأة أو الفرع غير متوفر');
        return;
      }
      const targetPath = mapped || (hasLeadingSlash ? raw : `/${cleaned}`);
      navigate(
        `${targetPath}?tenant=${encodeURIComponent(tenantSlug)}&branch=${encodeURIComponent(branchId)}`
      );
    },
    [navigate, tenantSlug, branchId, showToast]
  );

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
            handleNavigate('/settings/backup');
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
            setAuthenticated(true);
            showToast('success', '✅ تم إخفاء شاشة الدخول');
            break;
          case 'hide_income_statement':
            localStorage.setItem('pro_trader_hide_income', 'true');
            showToast('success', '✅ تم إخفاء قائمة الدخل');
            break;
          case 'show_instructions':
            handleNavigate('reports');
            break;
          case 'settings':
            handleNavigate('settings');
            break;
          case 'lock_screen':
          case 'logout':
            localStorage.removeItem('pro_trader_authenticated');
            setAuthenticated(false);
            showToast('info', '🔒 تم قفل شاشة التاجر المحترف');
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

  const handleShowLogin = useCallback(() => {
    try {
      localStorage.removeItem('pro_trader_authenticated');
      localStorage.removeItem('pro_trader_hide_login');
      sessionStorage.removeItem('pro_trader_authenticated');
    } catch {
      // ignore storage errors
    }
    setAuthenticated(false);
    setIsMoreMenuOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    try {
      localStorage.removeItem('pro_trader_authenticated');
      localStorage.removeItem('pro_trader_hide_login');
      sessionStorage.removeItem('pro_trader_authenticated');
      localStorage.removeItem('activeTenantSlug');
      sessionStorage.removeItem('activeTenantSlug');
      localStorage.removeItem('activeBranchId');
      localStorage.removeItem('medo_last_tenant');
    } catch {
      // ignore storage errors
    }
    setAuthenticated(false);
    setIsMoreMenuOpen(false);
    setIsDrawerOpen(false);
    navigate('/');
  }, [navigate]);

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
      case 'revenues':
        return (
          <ProTraderRevenuesView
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
      case 'settings':
        return (
          <SuiteSettingsView
            suiteType="pro_trader"
            tenantSlug={tenantSlug}
            branchId={branchId}
            onBack={handleBack}
            onShowLogin={handleShowLogin}
            onLogout={handleLogout}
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

  if (!tenantSlug) {
    return (
      <div
        className="flex items-center justify-center min-h-screen p-6 bg-[#0A192F] font-['Cairo','Tajawal',sans-serif]"
        dir="rtl"
      >
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="text-6xl mb-4" aria-hidden="true">
            🔒
          </div>
          <h2 className="text-2xl font-bold text-[#C9A227] mb-4">
            معرّف المنشأة غير متوفر
          </h2>
          <p className="text-gray-300 mb-6 text-sm leading-relaxed">
            يرجى تسجيل الدخول أولاً للوصول إلى نظام التاجر المحترف
          </p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold px-6 py-3 rounded-lg transition-colors cursor-pointer"
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/10 font-bold px-6 py-3 rounded-lg transition-colors cursor-pointer"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen w-full relative z-10 bg-[#0A192F] text-white font-['Cairo','Tajawal',sans-serif]"
      style={{ overflow: 'visible', touchAction: 'auto' }}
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

      {/* Unified Full-Screen Login (Biometric + Password) */}
      {!loading && entitlement?.hasAccess && !authenticated && (
        <ProTraderLoginScreen
          tenantSlug={tenantSlug}
          branchId={branchId}
          onAuthenticated={() => setAuthenticated(true)}
        />
      )}

      {/* Access Granted — Full Suite (Internal Routing Only) */}
      {!loading && entitlement?.hasAccess && authenticated && (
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
                <PWAInstallButton variant="header" />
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
            onLockScreen={() => {
              try {
                localStorage.removeItem('pro_trader_authenticated');
              } catch {
                // ignore storage errors
              }
              setIsDrawerOpen(false);
              setAuthenticated(false);
            }}
          />

          {/* ProTraderMoreMenu */}
          <ProTraderMoreMenu
            isOpen={isMoreMenuOpen}
            onClose={() => setIsMoreMenuOpen(false)}
            onAction={handleMoreAction}
            onShowLogin={handleShowLogin}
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
              className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-xs font-bold ${toastColorClass}`}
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
          try {
            if (tenantSlug) {
              localStorage.setItem('activeTenantSlug', tenantSlug);
              sessionStorage.setItem('activeTenantSlug', tenantSlug);
              localStorage.setItem('medo_last_tenant', tenantSlug);
            }
            if (branchId) {
              localStorage.setItem('activeBranchId', branchId);
            }
            localStorage.setItem('pro_trader_authenticated', '1');
          } catch {
            // ignore storage errors
          }
          setIsBiometricModalOpen(false);
          setEntitlement({ hasAccess: true });
          setAuthenticated(true);
          showToast('success', '✅ تم التحقق بالبصمة وفتح النظام');
        }}
      />
    </div>
  );
};

export default ProTraderSuiteShell;
