import { ModuleApp } from '../config/moduleAppsRegistry';

export const buildModuleManifest = (
  module: ModuleApp,
  tenantSlug: string,
  branchId: string
) => {
  const safeTenant = encodeURIComponent((tenantSlug || '').trim().toLowerCase());
  const safeBranch = encodeURIComponent((branchId || '').trim());
  const startUrl = `${module.route}?module=${encodeURIComponent(module.slug)}&tenant=${safeTenant}&branch=${safeBranch}&app_mode=1`;

  return {
    name: `${module.nameAr} - MeDo Cloud`,
    short_name: module.nameAr.substring(0, 12),
    description: module.guideSummary,
    start_url: startUrl,
    scope: module.route,
    display: 'standalone',
    orientation: 'portrait',
    theme_color: '#0A192F',
    background_color: '#0A192F',
    lang: 'ar',
    dir: 'rtl',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
};

export const generateManifestBlobUrl = (manifest: object): string => {
  const blob = new Blob([JSON.stringify(manifest, null, 2)], {
    type: 'application/manifest+json',
  });
  return URL.createObjectURL(blob);
};

export const triggerModuleInstall = async (
  module: ModuleApp,
  tenantSlug: string,
  branchId: string
): Promise<{ success: boolean; method: string; error?: string }> => {
  try {
    const deferredPrompt = (window as any).__medoDeferredPrompt;
    if (deferredPrompt && typeof deferredPrompt.prompt === 'function') {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        return { success: true, method: 'prompt' };
      }
      return { success: false, method: 'prompt-declined' };
    }

    const safeTenant = encodeURIComponent((tenantSlug || '').trim().toLowerCase());
    const safeBranch = encodeURIComponent((branchId || '').trim());
    const url = `${module.route}?module=${encodeURIComponent(module.slug)}&tenant=${safeTenant}&branch=${safeBranch}&app_mode=1`;
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { success: true, method: 'manual' };
  } catch (err: any) {
    const message = err?.message || 'تعذر تشغيل تثبيت تطبيق الوحدة';
    console.error('[modulePwaService] PWA install error:', err);
    return { success: false, method: 'error', error: message };
  }
};
