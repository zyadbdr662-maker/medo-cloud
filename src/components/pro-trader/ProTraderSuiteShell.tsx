import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';
import {
  checkProTraderEntitlement,
  ProTraderEntitlement,
} from '../../services/proTraderEntitlementService';
import { ProTraderActivityView } from './ProTraderActivityView';
import { ProTraderDrawer } from './ProTraderDrawer';
import { ProTraderMoreMenu } from './ProTraderMoreMenu';
import { UnitsCurrenciesModal } from './UnitsCurrenciesModal';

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
  | 'activity'
  | 'guide'
  | 'balance'
  | 'backup'
  | 'sales'
  | 'purchases'
  | 'customers'
  | 'suppliers'
  | 'cashbox'
  | 'pnl'
  | 'receipt'
  | 'payment'
  | 'sales-returns'
  | 'purchase-returns';

const VIEW_LABELS_AR: Record<ProTraderView, string> = {
  activity: 'تقارير النشاط',
  guide: '📖 دليل الاستخدام',
  balance: '📊 الميزانية العمومية',
  backup: '💾 النسخ الاحتياطي',
  sales: '🛒 المبيعات',
  purchases: '📦 المشتريات',
  customers: '👥 العملاء',
  suppliers: '🏭 الموردون',
  cashbox: '💰 الصندوق',
  pnl: '📊 الإيرادات والمصروفات والصافي',
  receipt: '📥 سند قبض (تحصيل عملاء)',
  payment: '📤 سند صرف (سداد موردين)',
  'sales-returns': '↩️ مرتجع مبيعات',
  'purchase-returns': '↩️ مرتجع مشتريات',
};

export const ProTraderSuiteShell: React.FC<ProTraderSuiteShellProps> = (props) => {
  const navigate = useNavigate();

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
  const [entitlement, setEntitlement] = useState<ProTraderEntitlement | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [currentView, setCurrentView] = useState<ProTraderView>('activity');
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
      document.body.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    if (isDrawerOpen || isUnitsModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isDrawerOpen, isUnitsModalOpen]);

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

  const handleNavigate = useCallback(
    (route: string) => {
      setIsDrawerOpen(false);
      const cleanRoute = (route || '').toLowerCase();
      let nextView: ProTraderView = 'activity';

      if (cleanRoute.includes('sales-returns') || cleanRoute.includes('sales_return')) {
        nextView = 'sales-returns';
      } else if (cleanRoute.includes('purchase-returns') || cleanRoute.includes('purchase_return')) {
        nextView = 'purchase-returns';
      } else if (cleanRoute.includes('sales')) {
        nextView = 'sales';
      } else if (cleanRoute.includes('purchases')) {
        nextView = 'purchases';
      } else if (cleanRoute.includes('customers')) {
        nextView = 'customers';
      } else if (cleanRoute.includes('suppliers') || cleanRoute.includes('vendors')) {
        nextView = 'suppliers';
      } else if (cleanRoute.includes('cashbox')) {
        nextView = 'cashbox';
      } else if (cleanRoute.includes('pnl')) {
        nextView = 'pnl';
      } else if (cleanRoute.includes('receipt')) {
        nextView = 'receipt';
      } else if (cleanRoute.includes('payment')) {
        nextView = 'payment';
      } else if (cleanRoute.includes('guide')) {
        nextView = 'guide';
      } else if (cleanRoute.includes('balance')) {
        nextView = 'balance';
      } else if (cleanRoute.includes('backup')) {
        nextView = 'backup';
      } else {
        nextView = 'activity';
      }

      setCurrentView(nextView);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      if (nextView !== 'activity') {
        showToast('info', `تم فتح قسم: ${VIEW_LABELS_AR[nextView]}`);
      } else if (cleanRoute && cleanRoute !== '/pro-trader') {
        showToast('info', `القسم المحدد: ${route}`);
      }
    },
    [showToast]
  );

  const handleMoreAction = useCallback(
    (action: string) => {
      setIsMoreMenuOpen(false);
      try {
        switch (action) {
          case 'restore_backup':
            showToast('info', 'استرجاع النسخة الاحتياطية — قريباً');
            break;
          case 'set_tax_discount':
            showToast('info', 'الإعدادات الضريبية والخصم — قريباً');
            break;
          case 'year_end_close':
            showToast('info', 'الإغلاق السنوي — قريباً');
            break;
          case 'change_password':
            showToast('info', 'تغيير كلمة المرور — قريباً');
            break;
          case 'hide_login':
            localStorage.setItem('pro_trader_hide_login', 'true');
            showToast('success', '✅ تم إخفاء شاشة الدخول');
            break;
          case 'hide_income_statement':
            localStorage.setItem('pro_trader_hide_income', 'true');
            showToast('success', '✅ تم إخفاء قائمة الدخل');
            break;
          case 'show_instructions':
            setCurrentView('guide');
            break;
          case 'logout':
            navigate('/login');
            break;
          default:
            showToast('info', `الإجراء: ${action}`);
        }
      } catch (err: any) {
        showToast('error', `تعذر تنفيذ الإجراء: ${err?.message || 'خطأ غير متوقع'}`);
      }
    },
    [navigate, showToast]
  );

  const toastColorClass =
    toast?.type === 'success'
      ? 'bg-emerald-950/95 border border-emerald-400/60 text-emerald-100'
      : toast?.type === 'error'
      ? 'bg-red-950/95 border border-red-400/60 text-red-100'
      : 'bg-[#112240]/95 border border-[#C9A227]/60 text-white';

  return (
    <div
      className="min-h-screen overflow-y-auto bg-[#0A192F] text-white font-['Cairo','Tajawal',sans-serif]"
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
                onClick={() => navigate('/')}
                className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold px-6 py-3 rounded-lg transition-colors cursor-pointer"
              >
                العودة للنظام
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full bg-transparent border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 font-semibold px-6 py-3 rounded-lg transition-colors cursor-pointer"
              >
                تسجيل الدخول بحساب آخر
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Access Granted — Full Suite */}
      {!loading && entitlement?.hasAccess && (
        <>
          {currentView !== 'activity' && (
            <div className="bg-[#112240] border-b border-[#C9A227]/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 max-w-7xl mx-auto">
              <span className="text-xs font-bold text-[#C9A227]">
                {VIEW_LABELS_AR[currentView]}
              </span>
              <div className="flex items-center gap-2">
                {tenantSlug && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/erp?tenant=${encodeURIComponent(tenantSlug)}`)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 text-xs font-bold cursor-pointer"
                  >
                    فتح في النظام الكامل
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCurrentView('activity')}
                  className="px-3 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 text-xs font-bold cursor-pointer"
                >
                  العودة لتقارير النشاط
                </button>
              </div>
            </div>
          )}

          {/* ProTraderActivityView */}
          <ProTraderActivityView
            activeSlug={tenantSlug}
            branchId={branchId}
            onOpenDrawer={() => setIsDrawerOpen(true)}
            onOpenMoreMenu={() => setIsMoreMenuOpen((prev) => !prev)}
            onOpenUnitsModal={() => setIsUnitsModalOpen(true)}
            onNavigate={handleNavigate}
          />

          {/* ProTraderDrawer */}
          <ProTraderDrawer
            isOpen={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
            tenantSlug={tenantSlug}
            branchId={branchId}
            onNavigate={handleNavigate}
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
    </div>
  );
};

export default ProTraderSuiteShell;
