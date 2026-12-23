import React, { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { PRO_TRADER_CONFIG } from '../../config/proTraderPackageConfig';

export interface ProTraderDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  tenantSlug: string;
  branchId: string;
  onNavigate: (route: string) => void;
}

interface TenantHeaderInfo {
  nameAr: string;
  phone: string;
  email: string;
  address: string;
}

interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

const MAIN_MODULE_ITEMS = [
  { id: 'sales', label: 'المبيعات', icon: '🛒', route: '/pro-trader/sales' },
  { id: 'purchases', label: 'المشتريات', icon: '📦', route: '/pro-trader/purchases' },
  { id: 'customers', label: 'العملاء', icon: '👥', route: '/pro-trader/customers' },
  { id: 'suppliers', label: 'الموردون', icon: '🏭', route: '/pro-trader/suppliers' },
  { id: 'cashbox', label: 'الصندوق', icon: '💰', route: '/pro-trader/cashbox' },
  {
    id: 'pnl',
    label: 'الإيرادات والمصروفات والصافي',
    icon: '📊',
    route: '/pro-trader/pnl',
  },
];

const SETUP_ITEMS = [
  { id: 'brief', label: 'شرح مختصر', icon: '💡', route: '/pro-trader/setup/guide' },
  { id: 'add-item', label: 'إضافة صنف', icon: '➕', route: '/pro-trader/setup/add-item' },
  {
    id: 'add-customer',
    label: 'إضافة عميل',
    icon: '👤',
    route: '/pro-trader/setup/add-customer',
  },
  {
    id: 'add-supplier',
    label: 'إضافة مورد',
    icon: '🏢',
    route: '/pro-trader/setup/add-supplier',
  },
];

export const ProTraderDrawer: React.FC<ProTraderDrawerProps> = ({
  isOpen,
  onClose,
  tenantSlug,
  branchId,
  onNavigate,
}) => {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  const cleanBranchId = (branchId || '').trim();
  const networkOnline = useOnlineStatus();

  const [manualOffline, setManualOffline] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('medo_pro_trader_conn_mode') === 'offline';
    } catch {
      return false;
    }
  });

  const isOnlineActive = networkOnline && !manualOffline;

  const [tenantInfo, setTenantInfo] = useState<TenantHeaderInfo>(() => {
    let fallbackName = PRO_TRADER_CONFIG.packageNameAr;
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('medo_active_tenant_name');
        if (stored && stored.trim()) fallbackName = stored.trim();
      } catch {
        // ignore storage read error
      }
    }
    return {
      nameAr: fallbackName,
      phone: '',
      email: '',
      address: '',
    };
  });
  const [tenantFetchError, setTenantFetchError] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState<boolean>(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => {
    if (typeof window === 'undefined' || !cleanSlug) return null;
    try {
      return localStorage.getItem(`medo_pro_trader_backup_${cleanSlug}`);
    } catch {
      return null;
    }
  });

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

  // Fetch tenant profile strictly isolated by tenant_slug
  useEffect(() => {
    if (!cleanSlug) return;
    let mounted = true;

    const loadTenantHeader = async () => {
      setTenantFetchError(null);
      try {
        const { data, error } = await supabase
          .from('tenants')
          .select('name_ar, phone, email, address')
          .eq('tenant_slug', cleanSlug)
          .maybeSingle();

        if (!mounted) return;
        if (error) {
          console.error('[ProTraderDrawer] tenants fetch error:', error);
          setTenantFetchError(`تعذر جلب بيانات المنشأة: ${error.message}`);
          return;
        }
        if (data) {
          setTenantInfo({
            nameAr: String(data.name_ar || '').trim() || PRO_TRADER_CONFIG.packageNameAr,
            phone: String(data.phone || '').trim(),
            email: String(data.email || '').trim(),
            address: String(data.address || '').trim(),
          });
        }
      } catch (err: any) {
        if (!mounted) return;
        const msg = err?.message || 'خطأ غير متوقع';
        console.error('[ProTraderDrawer] tenants exception:', err);
        setTenantFetchError(`تعذر جلب بيانات المنشأة: ${msg}`);
      }
    };

    void loadTenantHeader();
    return () => {
      mounted = false;
    };
  }, [cleanSlug]);

  // Listen for medo-sidebar-state and Escape key
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleSidebarState = (event: Event) => {
      try {
        const customEvt = event as CustomEvent<{ isOpen?: boolean; source?: string }>;
        if (
          customEvt?.detail?.source !== 'pro-trader-drawer' &&
          customEvt?.detail?.isOpen === false &&
          isOpen
        ) {
          onClose();
        }
      } catch {
        // ignore malformed custom event
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    window.addEventListener('medo-sidebar-state', handleSidebarState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('medo-sidebar-state', handleSidebarState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Sync sidebar open state event for EdgeHandle
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(
        new CustomEvent('medo-sidebar-state', {
          detail: { isOpen, source: 'pro-trader-drawer' },
        })
      );
    } catch {
      // ignore dispatch errors
    }
  }, [isOpen]);

  // Manage body scroll lock safely with cleanup
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const handleSetConnectionMode = (mode: 'online' | 'offline') => {
    const goOffline = mode === 'offline';
    setManualOffline(goOffline);
    try {
      localStorage.setItem('medo_pro_trader_conn_mode', mode);
    } catch {
      // ignore storage quota errors
    }
    showToast(
      'info',
      goOffline
        ? 'تم التبديل إلى وضع الأوفلاين (محلي)'
        : networkOnline
        ? 'تم التبديل إلى وضع الأونلاين'
        : 'تم اختيار الأونلاين — لا يوجد اتصال بالإنترنت حالياً'
    );
  };

  const handleNavigateAndClose = (route: string) => {
    onNavigate(route);
    onClose();
  };

  const handleBackup = async () => {
    if (backingUp) return;
    setBackingUp(true);
    try {
      const backupPayload: Record<string, any> = {
        package: PRO_TRADER_CONFIG.packageSlug,
        tenant_slug: cleanSlug,
        branch_id: cleanBranchId || null,
        exported_at: new Date().toISOString(),
        connection_mode: isOnlineActive ? 'online' : 'offline',
        shop: tenantInfo,
        tables: {} as Record<string, any[]>,
        warnings: [] as string[],
      };

      if (cleanSlug && isOnlineActive) {
        const coreTables = ['invoices', 'customers', 'suppliers', 'inventory'];
        for (const table of coreTables) {
          try {
            let query = supabase
              .from(table)
              .select('*')
              .eq('tenant_slug', cleanSlug);
            if (cleanBranchId && table !== 'customers' && table !== 'suppliers') {
              query = query.eq('branch_id', cleanBranchId);
            }
            const { data, error } = await query;
            if (error) {
              backupPayload.warnings.push(`${table}: ${error.message}`);
            } else {
              backupPayload.tables[table] = data || [];
            }
          } catch (tblErr: any) {
            backupPayload.warnings.push(`${table}: ${tblErr?.message || 'خطأ غير متوقع'}`);
          }
        }
      }

      const content = '\ufeff' + JSON.stringify(backupPayload, null, 2);
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const dateStamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `pro-trader-backup-${cleanSlug || 'shop'}-${dateStamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);

      const savedIso = new Date().toISOString();
      setLastBackupAt(savedIso);
      try {
        localStorage.setItem(`medo_pro_trader_backup_${cleanSlug || 'default'}`, savedIso);
        const logKey = `medo_pro_trader_backup_history_${cleanSlug || 'default'}`;
        const prevRaw = localStorage.getItem(logKey);
        const prevList = prevRaw ? JSON.parse(prevRaw) : [];
        const nextList = [
          {
            at: savedIso,
            branch_id: cleanBranchId || null,
            mode: isOnlineActive ? 'online' : 'offline',
            warningsCount: backupPayload.warnings.length,
          },
          ...(Array.isArray(prevList) ? prevList.slice(0, 9) : []),
        ];
        localStorage.setItem(logKey, JSON.stringify(nextList));
      } catch {
        // ignore storage quota errors
      }

      if (backupPayload.warnings.length > 0) {
        showToast(
          'info',
          `تم تصدير النسخة مع ${backupPayload.warnings.length} تحذير`
        );
      } else {
        showToast('success', '✅ تم عمل وحفظ النسخة الاحتياطية بنجاح');
      }
    } catch (err: any) {
      showToast('error', `❌ فشل النسخ الاحتياطي: ${err?.message || 'خطأ غير متوقع'}`);
    } finally {
      setBackingUp(false);
    }
  };

  const formattedLastBackup = (() => {
    if (!lastBackupAt) return null;
    try {
      const d = new Date(lastBackupAt);
      if (Number.isNaN(d.getTime())) return null;
      return d.toLocaleString('ar-EG', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return null;
    }
  })();

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[99]"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 left-4 z-[200] px-4 py-3 rounded-lg shadow-xl text-xs font-bold border font-['Cairo','Tajawal',sans-serif] ${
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

      {/* Drawer Panel */}
      <aside
        dir="rtl"
        aria-label="قائمة نظام التاجر المحترف"
        className={`fixed top-0 right-0 h-full w-80 max-w-[90vw] bg-[#112240] text-white z-[100] shadow-2xl border-l border-[#C9A227]/30 flex flex-col transform transition-transform duration-300 font-['Cairo','Tajawal',sans-serif] ${
          isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none invisible'
        }`}
      >
        {/* Top Close Bar + أ) Shop Header */}
        <div className="bg-[#0A192F] p-4 border-b border-[#C9A227]/30 relative shrink-0">
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="إغلاق القائمة"
            className="absolute top-3 left-3 w-8 h-8 rounded-lg bg-[#112240] border border-[#C9A227]/30 text-[#C9A227] hover:bg-[#C9A227]/15 flex items-center justify-center text-sm font-bold cursor-pointer"
          >
            ✕
          </button>

          <div className="flex items-center gap-3 pl-9">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#C9A227] to-amber-600 text-[#0A192F] flex items-center justify-center font-black text-base shadow-lg shrink-0">
              MT
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#C9A227] tracking-wide">
                MeDo Tech
              </p>
              <h2 className="text-sm font-bold text-white truncate">
                {tenantInfo.nameAr}
              </h2>
              {cleanSlug && (
                <p className="text-[10px] text-slate-400 font-mono truncate" dir="ltr">
                  {cleanSlug}
                </p>
              )}
            </div>
          </div>

          {(tenantInfo.phone || tenantInfo.email || tenantInfo.address) && (
            <div className="mt-3 pt-2.5 border-t border-[#C9A227]/20 space-y-1 text-[11px] text-slate-300">
              {tenantInfo.phone && (
                <p className="truncate" dir="ltr">
                  📞 {tenantInfo.phone}
                </p>
              )}
              {tenantInfo.email && (
                <p className="truncate" dir="ltr">
                  ✉️ {tenantInfo.email}
                </p>
              )}
              {tenantInfo.address && (
                <p className="truncate">📍 {tenantInfo.address}</p>
              )}
            </div>
          )}

          {tenantFetchError && (
            <p className="mt-2 text-[10px] text-red-300 bg-red-950/60 border border-red-500/40 rounded-md px-2 py-1">
              {tenantFetchError}
            </p>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* ب) دليل الاستخدام */}
          <button
            type="button"
            onClick={() => handleNavigateAndClose('/pro-trader/guide')}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 hover:border-[#C9A227] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <span aria-hidden="true">📖</span>
              <span>دليل الاستخدام</span>
            </span>
            <span className="text-[#C9A227] text-xs">‹</span>
          </button>

          {/* ج) وضع الاتصال */}
          <div className="bg-[#0A192F] border border-[#C9A227]/25 rounded-xl p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-[#C9A227]">وضع الاتصال</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  isOnlineActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-red-500/20 text-red-300 border border-red-500/40'
                }`}
              >
                {isOnlineActive ? 'متصل حالياً' : 'غير متصل'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSetConnectionMode('online')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                  !manualOffline
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-[#112240] border-slate-600/60 text-slate-300 hover:border-emerald-500/60'
                }`}
              >
                ● أونلاين
              </button>
              <button
                type="button"
                onClick={() => handleSetConnectionMode('offline')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                  manualOffline
                    ? 'bg-red-600 border-red-400 text-white'
                    : 'bg-[#112240] border-slate-600/60 text-slate-300 hover:border-red-500/60'
                }`}
              >
                ● أوفلاين
              </button>
            </div>
          </div>

          {/* د) الوحدات الرئيسية (6 عناصر) */}
          <div>
            <p className="text-xs font-bold text-[#C9A227] px-1 mb-2">
              الوحدات الرئيسية
            </p>
            <nav className="space-y-1.5">
              {MAIN_MODULE_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateAndClose(item.route)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[#0A192F]/70 hover:bg-[#0A192F] border border-transparent hover:border-[#C9A227]/35 text-right text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <span className="text-base shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* هـ) خط فاصل */}
          <div className="border-b border-[#C9A227]/30" />

          {/* و) تهيئة النظام */}
          <div>
            <p className="text-xs font-bold text-[#C9A227] px-1 mb-2">
              تهيئة النظام
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SETUP_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigateAndClose(item.route)}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-lg bg-[#0A192F]/80 border border-[#C9A227]/25 hover:border-[#C9A227] text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ز) الميزانية العمومية */}
          <button
            type="button"
            onClick={() => handleNavigateAndClose('/pro-trader/balance-sheet')}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 hover:border-[#C9A227] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5">
              <span aria-hidden="true">📊</span>
              <span>الميزانية العمومية</span>
            </span>
            <span className="text-[#C9A227] text-xs">‹</span>
          </button>
        </div>

        {/* ح) عمل نسخة احتياطية */}
        <div className="p-3 bg-[#0A192F] border-t border-[#C9A227]/30 shrink-0 space-y-1.5">
          <button
            type="button"
            disabled={backingUp}
            onClick={handleBackup}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold text-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-lg"
          >
            <span aria-hidden="true">💾</span>
            <span>{backingUp ? 'جاري عمل النسخة...' : 'عمل نسخة احتياطية'}</span>
          </button>
          {formattedLastBackup && (
            <p className="text-[10px] text-center text-emerald-300">
              آخر نسخة محفوظة: {formattedLastBackup}
            </p>
          )}
        </div>
      </aside>
    </>
  );
};

export default ProTraderDrawer;
