import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  MODULE_APPS,
  MODULE_CATEGORIES,
  ModuleApp,
  getModuleIsolationUrl,
} from '../../config/moduleAppsRegistry';
import { triggerModuleInstall } from '../../services/modulePwaService';
import {
  backupModuleData,
  exportModuleBackupJSON,
  downloadJSON,
  getLastBackupTimestamp,
  saveLastBackupTimestamp,
} from '../../services/moduleBackupService';
import { getModuleGuide, ModuleGuide } from '../../services/moduleGuideService';

export interface ModuleAppsManagerProps {
  activeSlug: string;
  activeBranchId?: string;
}

interface ToastState {
  type: 'success' | 'error' | 'info';
  message: string;
}

const ROLE_LABELS_AR: Record<string, string> = {
  admin: 'مدير النظام (admin)',
  accountant: 'محاسب (accountant)',
  cashier: 'كاشير (cashier)',
  branch_manager: 'مدير فرع (branch_manager)',
  branch_accountant: 'محاسب فرع (branch_accountant)',
  branch_viewer: 'مشاهد فقط (branch_viewer)',
};

const formatArabicDateTime = (iso: string | null): string | null => {
  if (!iso) return null;
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return null;
  }
};

export const ModuleAppsManager: React.FC<ModuleAppsManagerProps> = ({
  activeSlug,
  activeBranchId = '',
}) => {
  const tenantSlug = (activeSlug || '').trim().toLowerCase();
  const branchId = (activeBranchId || '').trim();

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('الكل');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [backingUpId, setBackingUpId] = useState<string | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [backupTimestamps, setBackupTimestamps] = useState<Record<string, string | null>>({});

  const [accessModalModule, setAccessModalModule] = useState<ModuleApp | null>(null);
  const [guideModalModule, setGuideModalModule] = useState<ModuleApp | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ type, message });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loadRegistryState = useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    try {
      if (!Array.isArray(MODULE_APPS)) {
        throw new Error('سجل الوحدات غير متاح');
      }
      const timestamps: Record<string, string | null> = {};
      for (const mod of MODULE_APPS) {
        timestamps[mod.id] = getLastBackupTimestamp(mod.id);
      }
      setBackupTimestamps(timestamps);
      setIsLoading(false);
    } catch (err: any) {
      setLoadError(err?.message || 'حدث خطأ أثناء التحميل');
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRegistryState();
  }, [loadRegistryState]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccessModalModule(null);
        setGuideModalModule(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MODULE_APPS.filter((mod) => {
      const matchesCategory =
        selectedCategory === 'الكل' || mod.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        mod.nameAr.toLowerCase().includes(q) ||
        mod.nameEn.toLowerCase().includes(q) ||
        mod.slug.toLowerCase().includes(q) ||
        mod.category.toLowerCase().includes(q) ||
        mod.guideSummary.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  const guideData: ModuleGuide | null = useMemo(() => {
    if (!guideModalModule) return null;
    return getModuleGuide(guideModalModule);
  }, [guideModalModule]);

  const handleOpenModule = (mod: ModuleApp) => {
    try {
      const url = getModuleIsolationUrl(mod, tenantSlug, branchId);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (!win) {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      }
    } catch (err: any) {
      showToast('error', `❌ فشل فتح الوحدة: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  const handleCopyUrl = async (mod: ModuleApp) => {
    const url = getModuleIsolationUrl(mod, tenantSlug, branchId);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(url);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = url;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (!ok) {
          throw new Error('المتصفح لا يدعم النسخ التلقائي');
        }
      }
      showToast('success', '✅ تم نسخ الرابط');
    } catch (err: any) {
      showToast('error', `❌ فشل نسخ الرابط: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  const handleInstallModule = async (mod: ModuleApp) => {
    setInstallingId(mod.id);
    try {
      const result = await triggerModuleInstall(mod, tenantSlug, branchId);
      if (result.method === 'prompt' && result.success) {
        showToast('success', '✅ تم بدء التثبيت');
      } else if (result.method === 'manual' && result.success) {
        showToast('info', '📱 فتح الوحدة — اتبع إرشادات التثبيت');
      } else if (result.method === 'prompt-declined') {
        showToast('info', 'تم إلغاء تثبيت التطبيق');
      } else {
        showToast('error', `❌ فشل التثبيت${result.error ? `: ${result.error}` : ''}`);
      }
    } catch (err: any) {
      showToast('error', `❌ فشل التثبيت: ${err?.message || 'خطأ غير متوقع'}`);
    } finally {
      setInstallingId(null);
    }
  };

  const handleBackupModule = async (mod: ModuleApp) => {
    if (!mod.table || backingUpId === mod.id) return;
    setBackingUpId(mod.id);
    try {
      const result = await backupModuleData(mod, tenantSlug, branchId || null);
      if (!result.success) {
        showToast('error', `❌ فشل: ${result.error || 'تعذر قراءة البيانات'}`);
        return;
      }
      const records = result.data || [];
      const jsonContent = exportModuleBackupJSON(mod, records, tenantSlug);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const filename = `medo-backup-${mod.slug}-${tenantSlug || 'tenant'}-${dateStamp}.json`;
      downloadJSON(filename, jsonContent);
      saveLastBackupTimestamp(mod.id);
      const latestTs = getLastBackupTimestamp(mod.id) || new Date().toISOString();
      setBackupTimestamps((prev) => ({ ...prev, [mod.id]: latestTs }));
      showToast('success', `✅ تم النسخ الاحتياطي (${records.length} سجل)`);
    } catch (err: any) {
      showToast('error', `❌ فشل: ${err?.message || 'خطأ غير متوقع'}`);
    } finally {
      setBackingUpId(null);
    }
  };

  const handleBulkMetadataBackup = () => {
    try {
      const payload = {
        type: 'medo_module_registry_metadata',
        tenant_slug: tenantSlug,
        branch_id: branchId || null,
        exported_at: new Date().toISOString(),
        total_modules: MODULE_APPS.length,
        categories: MODULE_CATEGORIES,
        modules: MODULE_APPS.map((m) => ({
          id: m.id,
          slug: m.slug,
          nameAr: m.nameAr,
          nameEn: m.nameEn,
          category: m.category,
          requiredRole: m.requiredRole,
          route: m.route,
          table: m.table,
          guideSummary: m.guideSummary,
          last_backup_at: backupTimestamps[m.id] || null,
        })),
      };
      const dateStamp = new Date().toISOString().slice(0, 10);
      downloadJSON(
        `medo-modules-registry-${tenantSlug || 'tenant'}-${dateStamp}.json`,
        JSON.stringify(payload, null, 2)
      );
      showToast('success', `✅ تم تصدير بيانات السجل (${MODULE_APPS.length} وحدة)`);
    } catch (err: any) {
      showToast('error', `❌ فشل التصدير الجماعي: ${err?.message || 'خطأ غير متوقع'}`);
    }
  };

  const toastColorClass =
    toast?.type === 'success'
      ? 'bg-emerald-950/95 border border-emerald-400/50 text-emerald-100'
      : toast?.type === 'error'
      ? 'bg-red-950/95 border border-red-400/50 text-red-100'
      : 'bg-[#112240]/95 border border-[#C9A227]/60 text-[#F8FAFC]';

  return (
    <div
      dir="rtl"
      className="min-h-[60vh] bg-[#0A192F] text-slate-100 p-4 sm:p-6 rounded-2xl border border-[#C9A227]/20 font-['Cairo','Tajawal',sans-serif]"
    >
      {/* Internal Auto-Dismissing Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-4 right-4 z-[999] px-4 py-3 rounded-lg shadow-lg text-sm font-semibold max-w-sm ${toastColorClass}`}
        >
          {toast.message}
        </div>
      )}

      {/* Top Header & Controls Bar */}
      <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 sm:p-5 mb-6 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#C9A227] flex items-center gap-2">
              <span>🧩</span>
              <span>إدارة تطبيقات الوحدات المخصصة ({MODULE_APPS.length})</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              {filteredModules.length} من {MODULE_APPS.length} وحدة معروضة
              {tenantSlug ? ` • المنشأة: ${tenantSlug}` : ''}
              {branchId ? ` • الفرع: ${branchId}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={handleBulkMetadataBackup}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C9A227] text-[#0A192F] font-bold text-sm hover:bg-[#d4b038] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>💾</span>
            <span>نسخ احتياطي جماعي</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-2">
            <label htmlFor="module-search-input" className="sr-only">
              بحث في الوحدات
            </label>
            <input
              id="module-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم العربي أو الإنجليزي أو المعرّف..."
              className="w-full bg-[#0A192F] border border-[#C9A227]/30 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div>
            <label htmlFor="module-category-select" className="sr-only">
              تصفية حسب الفئة
            </label>
            <select
              id="module-category-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#C9A227]/30 rounded-lg px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-[#C9A227]"
            >
              <option value="الكل">الكل</option>
              {MODULE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-10 text-center">
          <div className="inline-block w-8 h-8 border-2 border-[#C9A227] border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm text-slate-300">جاري تحميل وحدات النظام...</p>
        </div>
      )}

      {/* Error State */}
      {!isLoading && loadError && (
        <div className="bg-[#112240] border border-red-400/40 rounded-xl p-10 text-center">
          <p className="text-base font-bold text-red-300 mb-2">حدث خطأ أثناء التحميل</p>
          <p className="text-xs text-slate-300 mb-4">{loadError}</p>
          <button
            type="button"
            onClick={loadRegistryState}
            className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] font-bold text-sm hover:bg-[#d4b038] transition-colors cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !loadError && filteredModules.length === 0 && (
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-10 text-center">
          <p className="text-base font-bold text-[#C9A227] mb-2">لا توجد وحدات مطابقة</p>
          <p className="text-xs text-slate-300 mb-4">
            جرّب تعديل كلمة البحث أو اختيار فئة أخرى.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('الكل');
            }}
            className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] text-sm font-semibold hover:bg-[#C9A227]/10 transition-colors cursor-pointer"
          >
            إعادة تعيين التصفية
          </button>
        </div>
      )}

      {/* Modules Responsive Grid */}
      {!isLoading && !loadError && filteredModules.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredModules.map((mod) => {
            const formattedBackup = formatArabicDateTime(backupTimestamps[mod.id] || null);
            const isBackingUp = backingUpId === mod.id;
            const isInstalling = installingId === mod.id;
            const hasTable = Boolean(mod.table);

            return (
              <article
                key={mod.id}
                className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-4 flex flex-col justify-between gap-4 hover:border-[#C9A227]/60 transition-colors shadow-sm"
              >
                {/* Card Top */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className="text-2xl leading-none shrink-0 bg-[#0A192F] border border-[#C9A227]/20 rounded-lg p-2"
                      aria-hidden="true"
                    >
                      {mod.icon}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-base font-bold text-slate-100 truncate">
                        {mod.nameAr}
                      </h3>
                      <p className="text-xs text-slate-400 truncate" dir="ltr">
                        {mod.nameEn}
                      </p>
                    </div>
                  </div>
                  <span className="bg-[#0A192F] text-[#C9A227] text-xs px-2 py-1 rounded-full shrink-0 border border-[#C9A227]/20">
                    {mod.category}
                  </span>
                </div>

                {/* Card Middle */}
                <div className="bg-[#0A192F]/60 border border-slate-700/60 rounded-lg p-3 space-y-1.5">
                  <p className="text-xs text-slate-200 leading-relaxed">{mod.guideSummary}</p>
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400 pt-1 border-t border-slate-700/50">
                    <span>
                      الجدول:{' '}
                      <span className="text-slate-300 font-mono" dir="ltr">
                        {mod.table || '—'}
                      </span>
                    </span>
                    {formattedBackup && (
                      <span className="text-emerald-300">آخر نسخ: {formattedBackup}</span>
                    )}
                  </div>
                </div>

                {/* 6 Action Buttons */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenModule(mod)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] text-xs font-bold hover:bg-[#d4b038] transition-colors cursor-pointer"
                  >
                    <span>🔗</span>
                    <span>فتح</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyUrl(mod)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-slate-100 text-xs font-semibold hover:border-[#C9A227] transition-colors cursor-pointer"
                  >
                    <span>📋</span>
                    <span>نسخ الرابط</span>
                  </button>

                  <button
                    type="button"
                    disabled={isInstalling}
                    onClick={() => handleInstallModule(mod)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-slate-100 text-xs font-semibold hover:border-[#C9A227] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span>📱</span>
                    <span>{isInstalling ? 'جاري...' : 'تنزيل التطبيق'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAccessModalModule(mod)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-slate-100 text-xs font-semibold hover:border-[#C9A227] transition-colors cursor-pointer"
                  >
                    <span>🔐</span>
                    <span>إدارة الدخول</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasTable || isBackingUp}
                    onClick={() => handleBackupModule(mod)}
                    title={
                      hasTable
                        ? `نسخ احتياطي لجدول ${mod.table}`
                        : 'هذه الوحدة لا تحتوي جدول بيانات مستقل'
                    }
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-slate-100 text-xs font-semibold hover:border-[#C9A227] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span>💾</span>
                    <span>{isBackingUp ? 'جاري النسخ...' : 'نسخ احتياطي'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGuideModalModule(mod)}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-[#C9A227] text-xs font-semibold hover:bg-[#C9A227]/10 transition-colors cursor-pointer"
                  >
                    <span>📖</span>
                    <span>دليل التعليمات</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Access Management Modal */}
      {accessModalModule && (
        <div
          className="fixed inset-0 z-[990] bg-black/70 flex items-center justify-center p-4"
          onClick={() => setAccessModalModule(null)}
        >
          <div
            className="w-full max-w-lg bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#C9A227]/20 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#C9A227] flex items-center gap-2">
                  <span>🔐</span>
                  <span>إدارة الدخول — {accessModalModule.nameAr}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5" dir="ltr">
                  {accessModalModule.nameEn} ({accessModalModule.slug})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccessModalModule(null)}
                className="text-slate-300 hover:text-[#C9A227] text-lg leading-none px-2 py-1 cursor-pointer"
                aria-label="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3.5 space-y-2">
              <p className="text-xs font-bold text-[#C9A227]">الأدوار المسموح لها بالدخول:</p>
              <div className="flex flex-wrap gap-2">
                {accessModalModule.requiredRole.map((role) => (
                  <span
                    key={role}
                    className="bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] text-xs px-2.5 py-1 rounded-full font-semibold"
                  >
                    {ROLE_LABELS_AR[role] || role}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-[#0A192F] border border-slate-700/70 rounded-xl p-3.5 space-y-1.5 text-xs text-slate-300">
              <p>
                <span className="text-slate-400">نطاق العزل: </span>
                <span className="font-mono text-slate-100" dir="ltr">
                  tenant_slug = {tenantSlug || 'غير محدد'}
                </span>
              </p>
              <p>
                <span className="text-slate-400">الفرع النشط: </span>
                <span className="font-mono text-slate-100" dir="ltr">
                  {branchId || 'جميع الفروع'}
                </span>
              </p>
              <p className="pt-1 text-slate-400 leading-relaxed">
                بوابة الدخول المستقلة لهذه الوحدة (ModuleAppLoginGate) قيد التجهيز ضمن الدفعة 3 لربط
                التحقق من الصلاحيات ورمز الجلسة تلقائياً.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleCopyUrl(accessModalModule)}
                className="px-4 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] font-bold text-xs hover:bg-[#d4b038] transition-colors cursor-pointer"
              >
                📋 نسخ رابط الوصول
              </button>
              <button
                type="button"
                disabled
                title="سيتم تفعيل بوابة الدخول في الدفعة 3"
                className="px-4 py-2 rounded-lg bg-[#0A192F] border border-slate-600 text-slate-400 font-semibold text-xs opacity-60 cursor-not-allowed"
              >
                تفعيل بوابة الدخول (قريباً)
              </button>
              <button
                type="button"
                onClick={() => setAccessModalModule(null)}
                className="px-4 py-2 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-slate-200 font-semibold text-xs hover:border-[#C9A227] transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guide Modal */}
      {guideModalModule && guideData && (
        <div
          className="fixed inset-0 z-[990] bg-black/70 flex items-center justify-center p-4"
          onClick={() => setGuideModalModule(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#C9A227]/20 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#C9A227] flex items-center gap-2">
                  <span>📖</span>
                  <span>دليل التعليمات — {guideModalModule.nameAr}</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{guideModalModule.guideSummary}</p>
              </div>
              <button
                type="button"
                onClick={() => setGuideModalModule(null)}
                className="text-slate-300 hover:text-[#C9A227] text-lg leading-none px-2 py-1 cursor-pointer"
                aria-label="إغلاق"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Steps */}
              <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3.5 space-y-2 sm:col-span-2">
                <h4 className="text-xs font-bold text-[#C9A227]">خطوات العمل</h4>
                <ol className="list-decimal list-inside space-y-1 text-xs text-slate-200 leading-relaxed">
                  {guideData.steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>

              {/* Shortcuts */}
              <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3.5 space-y-2">
                <h4 className="text-xs font-bold text-[#C9A227]">اختصارات لوحة المفاتيح</h4>
                <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                  {guideData.shortcuts.map((shortcut, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="text-[#C9A227]">•</span>
                      <span>{shortcut}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Constraints */}
              <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3.5 space-y-2">
                <h4 className="text-xs font-bold text-[#C9A227]">القيود والصلاحيات</h4>
                <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                  {guideData.constraints.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="text-[#C9A227]">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Troubleshooting */}
              <div className="bg-[#0A192F] border border-[#C9A227]/20 rounded-xl p-3.5 space-y-2 sm:col-span-2">
                <h4 className="text-xs font-bold text-[#C9A227]">استكشاف الأخطاء وحلها</h4>
                <ul className="space-y-1 text-xs text-slate-200 leading-relaxed">
                  {guideData.troubleshooting.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="text-[#C9A227]">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setGuideModalModule(null)}
                className="px-5 py-2 rounded-lg bg-[#C9A227] text-[#0A192F] font-bold text-xs hover:bg-[#d4b038] transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModuleAppsManager;
