import React, { useEffect } from 'react';
import { TenantIsolationService } from '../services/tenantIsolationService';

export const DynamicManifestProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    try {
      const searchParams = new URLSearchParams(window.location.search);
      const urlTenant = searchParams.get('tenant') || searchParams.get('client') || searchParams.get('company');
      let sessionTenant: string | null = null;
      try {
        sessionTenant = sessionStorage.getItem('medo_tenant_session');
      } catch {}

      const activeTenant = (
        urlTenant ||
        localStorage.getItem('medo_active_tenant_slug') ||
        sessionTenant ||
        TenantIsolationService.getActiveTenant() ||
        'medo-tech'
      ).toLowerCase().trim();

      if (urlTenant) {
        const cleanSlug = urlTenant.toLowerCase().trim();
        localStorage.setItem('medo_active_tenant_slug', cleanSlug);
        try {
          sessionStorage.setItem('medo_tenant_session', cleanSlug);
        } catch {}
        TenantIsolationService.setActiveTenant(cleanSlug);
      } else if (activeTenant && activeTenant !== 'medo-tech' && !localStorage.getItem('medo_active_tenant_slug')) {
        localStorage.setItem('medo_active_tenant_slug', activeTenant);
      }

      localStorage.removeItem('medo_last_tenant');

      // Create dynamic manifest.json blob URL
      const manifestObj = {
        name: "MeDo ERP - منظومة إدارة المنشآت",
        short_name: "MeDo ERP",
        description: "نظام إدارة الموارد المؤسسية والمالية والمحاسبة المتكامل (النسخة السيادية)",
        start_url: `/erp?source=pwa`,
        scope: "/",
        display: "standalone",
        background_color: "#0A192F",
        theme_color: "#0A192F",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png"
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png"
          }
        ]
      };

      const stringManifest = JSON.stringify(manifestObj);
      const blob = new Blob([stringManifest], { type: 'application/json' });
      const manifestURL = URL.createObjectURL(blob);

      let linkTag = document.querySelector("link[rel='manifest']") as HTMLLinkElement;
      if (!linkTag) {
        linkTag = document.createElement('link');
        linkTag.rel = 'manifest';
        document.head.appendChild(linkTag);
      }
      linkTag.href = manifestURL;

      console.log(`[DynamicManifestProvider] PWA manifest bound to tenant: ${activeTenant}`);
    } catch (e) {
      console.warn('[DynamicManifestProvider] Error setting dynamic manifest:', e);
    }
  }, []);

  return <>{children}</>;
};
