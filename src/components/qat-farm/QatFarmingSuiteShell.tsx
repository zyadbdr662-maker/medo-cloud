import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { QAT_FARMING_CONFIG } from '../../config/qatFarmingConfig';
import {
  checkQatFarmingEntitlement,
  QatFarmingEntitlement,
} from '../../services/qatFarmingEntitlementService';
import { clearIsolatedSuiteSession } from '../../services/suiteSignupService';
import { useActiveBranch } from '../../hooks/useActiveBranch';
import { FarmerDashboard } from './FarmerDashboard';
import { FarmCyclesView } from './FarmCyclesView';
import { FarmWaterView } from './FarmWaterView';
import { FarmInputsView } from './FarmInputsView';
import { FarmDebtsView } from './FarmDebtsView';
import { FarmWorkersView } from './FarmWorkersView';
import { FarmSalesView } from './FarmSalesView';
import { FarmerCommunityView } from './FarmerCommunityView';
import { QatReportsView } from './QatReportsView';
import { QatCompanionView } from './QatCompanionView';
import { SuiteSettingsView } from '../SuiteSettingsView';
import { PWAInstallButton } from '../PWAInstallButton';

export interface QatFarmingSuiteShellProps {
  packageSlug?: string;
  tenantSlug?: string;
  branchId?: string;
  appMode?: boolean;
}

type QatFarmView =
  | 'dashboard'
  | 'cycles'
  | 'water'
  | 'inputs'
  | 'debts'
  | 'workers'
  | 'sales'
  | 'community'
  | 'companion'
  | 'reports'
  | 'settings';

const VIEW_LABELS: Record<QatFarmView, string> = {
  dashboard: '🌿 لوحة المزرعة',
  cycles: '🌿 دورات الزراعة',
  water: '💧 المياه',
  inputs: '🌱 المدخلات',
  debts: '💰 الديون',
  workers: '👷 العمال والأجور',
  sales: '💵 المبيعات',
  community: '💬 مجتمع المزارعين',
  companion: '⏰ المنبّه والتقويم',
  reports: '📊 التقارير',
  settings: '⚙️ الإعدادات',
};

const DRAWER_ITEM_TO_VIEW: Record<string, QatFarmView> = {
  'لوحة المزرعة': 'dashboard',
  'دورات الزراعة': 'cycles',
  المياه: 'water',
  المدخلات: 'inputs',
  الديون: 'debts',
  'العمال والأجور': 'workers',
  المبيعات: 'sales',
  المسلسلات: 'community',
  الأخبار: 'community',
  'تواصل المزارعين': 'community',
  'المنبّه والتقويم': 'companion',
  'النسخ الاحتياطي': 'reports',
  التقارير: 'reports',
  الإعدادات: 'settings',
};

const resolveView = (raw?: string | null): QatFarmView => {
  const clean = (raw || '').trim().toLowerCase();
  if (
    clean === 'cycles' ||
    clean === 'water' ||
    clean === 'inputs' ||
    clean === 'debts' ||
    clean === 'workers' ||
    clean === 'sales' ||
    clean === 'community' ||
    clean === 'companion' ||
    clean === 'reports' ||
    clean === 'settings'
  ) {
    return clean;
  }
  return 'dashboard';
};

export const QatFarmingSuiteShell: React.FC<QatFarmingSuiteShellProps> = (props) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeSlug, activeBranchId } = useActiveBranch();

  const packageSlug =
    props.packageSlug ||
    searchParams.get('package') ||
    QAT_FARMING_CONFIG.packageSlug;

  const contextSlug =
    activeSlug && activeSlug !== 'medo-tech' ? activeSlug : '';
  const storedTenantSlug =
    typeof window !== 'undefined'
      ? (() => {
          try {
            return (
              localStorage.getItem('qat_farmer_activeTenantSlug') ||
              sessionStorage.getItem('qat_farmer_activeTenantSlug') ||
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
            return (
              localStorage.getItem('qat_farmer_activeBranchId') ||
              sessionStorage.getItem('qat_farmer_activeBranchId') ||
              ''
            );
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

  const activeView = resolveView(searchParams.get('view'));

  const [entitlement, setEntitlement] = useState<QatFarmingEntitlement | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [isMoreOpen, setIsMoreOpen] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  // Dynamic PWA manifest for Qat Farm standalone app
  useEffect(() => {
    const existing = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const prevHref = existing?.getAttribute('href') || '/manifest_general.json';
    const link = existing || document.createElement('link');
    if (!existing) {
      link.setAttribute('rel', 'manifest');
      document.head.appendChild(link);
    }
    link.setAttribute('href', '/manifest_qat.json');
    return () => {
      if (existing) {
        existing.setAttribute('href', prevHref);
      } else if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
    };
  }, []);

  // Ensure smooth page scrolling (no overflow-hidden or h-screen trap)
  useEffect(() => {
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const rootEl = document.getElementById('root');

    htmlEl.style.overflow = '';
    htmlEl.style.setProperty('overflow-y', 'auto', 'important');
    htmlEl.style.setProperty('height', 'auto', 'important');
    htmlEl.style.setProperty('touch-action', 'auto', 'important');

    bodyEl.style.overflow = '';
    bodyEl.style.setProperty('overflow', 'visible', 'important');
    bodyEl.style.setProperty('height', 'auto', 'important');
    bodyEl.style.setProperty('min-height', '100vh', 'important');
    bodyEl.style.setProperty('touch-action', 'auto', 'important');

    if (rootEl) {
      rootEl.style.setProperty('overflow', 'visible', 'important');
      rootEl.style.setProperty('height', 'auto', 'important');
      rootEl.style.setProperty('min-height', '100vh', 'important');
    }

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      htmlEl.style.removeProperty('overflow-y');
      htmlEl.style.removeProperty('height');
      htmlEl.style.removeProperty('touch-action');
      bodyEl.style.overflow = '';
      bodyEl.style.removeProperty('overflow');
      bodyEl.style.removeProperty('height');
      bodyEl.style.removeProperty('min-height');
      bodyEl.style.removeProperty('touch-action');
      if (rootEl) {
        rootEl.style.removeProperty('overflow');
        rootEl.style.removeProperty('height');
        rootEl.style.removeProperty('min-height');
      }
    };
  }, []);

  useEffect(() => {
    if (tenantSlug) {
      try {
        localStorage.setItem('qat_farmer_activeTenantSlug', tenantSlug);
        sessionStorage.setItem('qat_farmer_activeTenantSlug', tenantSlug);
      } catch {
        // ignore storage errors
      }
    }
    if (branchId) {
      try {
        localStorage.setItem('qat_farmer_activeBranchId', branchId);
        sessionStorage.setItem('qat_farmer_activeBranchId', branchId);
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
    const verify = async () => {
      setLoading(true);
      try {
        const res = await checkQatFarmingEntitlement(
          tenantSlug,
          branchId || undefined
        );
        if (mounted) setEntitlement(res);
      } catch (err: any) {
        if (mounted) {
          setEntitlement({
            hasAccess: false,
            reason: `فشل التحقق: ${err?.message || 'خطأ غير متوقع'}`,
          });
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void verify();
    return () => {
      mounted = false;
    };
  }, [tenantSlug, branchId]);

  const handleNavigateView = useCallback(
    (view: string) => {
      const target = resolveView(view);
      setIsDrawerOpen(false);
      setIsMoreOpen(false);
      const next = new URLSearchParams(searchParams);
      if (target === 'dashboard') {
        next.delete('view');
      } else {
        next.set('view', target);
      }
      const query = next.toString();
      navigate(query ? `/qat-farm?${query}` : '/qat-farm');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [navigate, searchParams]
  );

  const handleMoreAction = (action: string) => {
    setIsMoreOpen(false);
    if (action === 'reports' || action === 'backup') {
      handleNavigateView('reports');
      return;
    }
    if (action === 'settings') {
      handleNavigateView('settings');
      return;
    }
    if (action === 'logout') {
      clearIsolatedSuiteSession('qat_farmer');
      navigate('/marketing');
      return;
    }
    showToast(`ℹ️ ${action}`);
  };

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
            يرجى تسجيل الدخول أولاً للوصول إلى نظام مزارع القات
          </p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold px-6 py-3 rounded-lg transition cursor-pointer"
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="w-full bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/10 font-bold px-6 py-3 rounded-lg transition cursor-pointer"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    );
  }

  const renderPlaceholderView = (view: QatFarmView) => (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-2xl p-8 text-center space-y-4">
        <h2 className="text-xl font-black text-[#C9A227]">{VIEW_LABELS[view]}</h2>
        <p className="text-sm text-slate-300">
          هذه الشاشة جاهزة للربط في الدفعة التالية من نظام مزارع القات.
        </p>
        <button
          type="button"
          onClick={() => handleNavigateView('dashboard')}
          className="px-5 py-2.5 rounded-xl bg-[#C9A227] text-[#0A192F] font-black text-xs cursor-pointer"
        >
          العودة للوحة المزرعة
        </button>
      </div>
    </div>
  );

  const hasCompanionAccess = Boolean(entitlement?.hasCompanionAccess);

  const renderContent = () => {
    switch (activeView) {
      case 'cycles':
        return (
          <FarmCyclesView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'water':
        return (
          <FarmWaterView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'inputs':
        return (
          <FarmInputsView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'debts':
        return (
          <FarmDebtsView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'workers':
        return (
          <FarmWorkersView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'sales':
        return (
          <FarmSalesView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'community':
        return (
          <FarmerCommunityView
            activeSlug={tenantSlug}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'companion':
        return hasCompanionAccess ? (
          <QatCompanionView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        ) : (
          <div className="p-6 max-w-2xl mx-auto">
            <div className="bg-[#112240] border border-amber-500/40 rounded-2xl p-6 text-center space-y-3">
              <h2 className="text-lg font-black text-[#C9A227]">وحدة المنبّه والتقويم غير مفعّلة</h2>
              <p className="text-xs text-slate-300">
                {entitlement?.modulesError ||
                  'تتطلب هذه الوحدة تفعيل qat_companion في tenant_modules لهذه المنشأة.'}
              </p>
              <button
                type="button"
                onClick={() => handleNavigateView('dashboard')}
                className="px-5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] font-black text-xs cursor-pointer"
              >
                العودة للوحة المزرعة
              </button>
            </div>
          </div>
        );
      case 'reports':
        return (
          <QatReportsView
            activeSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
          />
        );
      case 'settings':
        return (
          <SuiteSettingsView
            suiteType="qat_farmer"
            tenantSlug={tenantSlug}
            branchId={branchId}
            onBack={() => handleNavigateView('dashboard')}
            onShowLogin={() => {
              clearIsolatedSuiteSession('qat_farmer');
              showToast('🔐 تم مسح حالة الدخول — أعد تسجيل الدخول');
            }}
            onLogout={() => {
              clearIsolatedSuiteSession('qat_farmer');
              navigate('/marketing');
            }}
          />
        );
      case 'dashboard':
      default:
        return (
          <FarmerDashboard
            activeSlug={tenantSlug}
            branchId={branchId}
            onNavigate={handleNavigateView}
          />
        );
    }
  };

  const internalNavTabs: Array<{ id: QatFarmView; label: string }> = [
    { id: 'dashboard', label: '🌿 المزرعة' },
    { id: 'cycles', label: '🌱 الدورات' },
    { id: 'water', label: '💧 المياه' },
    { id: 'inputs', label: '🧪 المدخلات' },
    { id: 'debts', label: '💰 الديون' },
    { id: 'workers', label: '👷 العمال' },
    { id: 'sales', label: '💵 المبيعات' },
    { id: 'community', label: '💬 المجتمع' },
    ...(hasCompanionAccess ? [{ id: 'companion' as const, label: '⏰ المنبّه والتقويم' }] : []),
    { id: 'reports', label: '📊 التقارير' },
  ];

  return (
    <div
      className="min-h-screen w-full pb-24 touch-pan-y bg-[#0A192F] text-white font-['Cairo','Tajawal',sans-serif]"
      style={{ overflow: 'visible' }}
      dir="rtl"
      data-package={packageSlug}
      data-app-mode={appMode ? '1' : '0'}
    >
      {loading && (
        <div className="flex items-center justify-center min-h-screen p-6">
          <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 max-w-md w-full text-center shadow-2xl">
            <div className="inline-block w-12 h-12 border-4 border-[#C9A227]/30 border-t-[#C9A227] rounded-full animate-spin mb-4" />
            <p className="text-lg font-bold text-[#C9A227]">⏳ جاري التحقق...</p>
          </div>
        </div>
      )}

      {!loading && (!entitlement || !entitlement.hasAccess) && (
        <div className="flex items-center justify-center min-h-screen p-6">
          <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 max-w-md w-full text-center shadow-2xl space-y-4">
            <div className="text-6xl" aria-hidden="true">
              🔒
            </div>
            <h2 className="text-2xl font-bold text-[#C9A227]">غير مصرح</h2>
            <p className="text-sm text-gray-300 leading-relaxed">
              {entitlement?.reason || 'تعذر التحقق من صلاحية الوصول لنظام مزارع القات'}
            </p>
            <button
              type="button"
              onClick={() => navigate('/marketing')}
              className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold px-6 py-3 rounded-lg cursor-pointer"
            >
              العودة للموقع التسويقي
            </button>
            <button
              type="button"
              onClick={() => clearIsolatedSuiteSession('qat_farmer')}
              className="w-full bg-[#0A192F] border border-[#C9A227]/50 text-[#C9A227] hover:bg-[#C9A227]/10 font-bold px-6 py-3 rounded-lg cursor-pointer"
            >
              تسجيل الدخول بحساب آخر
            </button>
          </div>
        </div>
      )}

      {!loading && entitlement?.hasAccess && (
        <>
          {/* Top Bar */}
          <header className="sticky top-0 z-30 bg-[#112240] border-b border-[#C9A227]/30 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                aria-label="فتح القائمة الجانبية"
                className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 font-bold cursor-pointer shrink-0"
              >
                ☰
              </button>
              <div className="min-w-0">
                <div className="text-sm font-black text-[#C9A227] truncate">
                  {VIEW_LABELS[activeView]}
                </div>
                <div className="text-[10px] text-slate-400 font-mono truncate">
                  {QAT_FARMING_CONFIG.packageNameAr} • {tenantSlug}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton variant="header" />
              {activeView !== 'dashboard' && (
                <button
                  type="button"
                  onClick={() => handleNavigateView('dashboard')}
                  className="px-3 py-2 rounded-lg bg-[#0A192F] border border-[#1E3A5F] text-slate-200 hover:border-[#C9A227]/50 text-xs font-bold cursor-pointer"
                >
                  الرئيسية
                </button>
              )}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsMoreOpen((prev) => !prev)}
                  aria-label="المزيد"
                  className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/15 font-bold cursor-pointer"
                >
                  ⋮
                </button>
                {isMoreOpen && (
                  <div className="absolute left-0 top-12 w-52 bg-[#112240] border border-[#C9A227]/40 rounded-xl shadow-2xl p-1.5 z-50 space-y-0.5">
                    {QAT_FARMING_CONFIG.moreMenuItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleMoreAction(item.action)}
                        className="w-full text-right px-3 py-2 rounded-lg hover:bg-[#C9A227]/15 text-xs font-bold text-slate-100 flex items-center gap-2 cursor-pointer"
                      >
                        <span>{item.icon}</span>
                        <span>{item.labelAr}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Internal Horizontal Navigation Bar */}
          <nav
            aria-label="أقسام نظام مزارع القات"
            className="bg-[#0A192F] border-b border-[#1E3A5F] px-3 sm:px-4 py-2 overflow-x-auto overscroll-x-contain touch-pan-x"
          >
            <div className="flex items-center gap-2 max-w-7xl mx-auto">
              {internalNavTabs.map((tab) => {
                const isActive = activeView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleNavigateView(tab.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 border ${
                      isActive
                        ? 'bg-[#C9A227] text-[#0A192F] border-[#C9A227]'
                        : 'bg-[#112240] text-slate-200 border-[#1E3A5F] hover:border-[#C9A227]/50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Main View Content */}
          <main>{renderContent()}</main>

          {/* Drawer (only mounted when open so nothing blocks touch/scroll) */}
          {isDrawerOpen && (
            <>
              <div
                onClick={() => setIsDrawerOpen(false)}
                className="fixed inset-0 bg-black/60 z-40"
              />
              <aside className="fixed top-0 right-0 bottom-0 w-72 max-w-[85vw] bg-[#112240] border-l border-[#C9A227]/40 z-50 flex flex-col shadow-2xl">
                <div className="p-4 border-b border-[#C9A227]/30 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-black text-[#C9A227]">
                      🌿 {QAT_FARMING_CONFIG.packageNameAr}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400">{tenantSlug}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="w-8 h-8 rounded-lg bg-[#0A192F] text-slate-300 hover:text-white cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
                  {QAT_FARMING_CONFIG.drawerSections
                    .filter((sec) => sec.items.length > 0)
                    .map((sec) => (
                      <div key={sec.id} className="space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-400 px-2">
                          {sec.title}
                        </div>
                        {sec.items.map((item) => {
                          const targetView = DRAWER_ITEM_TO_VIEW[item] || 'dashboard';
                          const isActive = activeView === targetView;
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => handleNavigateView(targetView)}
                              className={`w-full text-right px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                                isActive
                                  ? 'bg-[#C9A227] text-[#0A192F]'
                                  : 'bg-[#0A192F]/60 text-slate-100 hover:bg-[#C9A227]/15'
                              }`}
                            >
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  {hasCompanionAccess && (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-slate-400 px-2">
                        التقويم والمنبّه
                      </div>
                      <button
                        type="button"
                        onClick={() => handleNavigateView('companion')}
                        className={`w-full text-right px-3 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          activeView === 'companion'
                            ? 'bg-[#C9A227] text-[#0A192F]'
                            : 'bg-[#0A192F]/60 text-slate-100 hover:bg-[#C9A227]/15'
                        }`}
                      >
                        ⏰ المنبّه والتقويم
                      </button>
                    </div>
                  )}
                </div>
                <div className="p-3 border-t border-[#1E3A5F]">
                  <button
                    type="button"
                    onClick={() => navigate('/marketing')}
                    className="w-full py-2.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] text-xs font-bold cursor-pointer"
                  >
                    العودة للموقع التسويقي
                  </button>
                </div>
              </aside>
            </>
          )}

          {toast && (
            <div
              role="status"
              className="fixed top-4 left-4 z-50 px-4 py-2.5 rounded-xl bg-[#112240] border border-[#C9A227]/60 text-[#C9A227] text-xs font-bold shadow-2xl"
            >
              {toast}
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default QatFarmingSuiteShell;
