import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PharmacySystemView } from "../components/pharmacy/PharmacySystemView";
import { SuiteEntryGate } from "../components/SuiteEntryGate";
import { PWAInstallButton } from "../components/PWAInstallButton";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { PlanProvider } from "../context/PlanContext";

export const PharmacyAppPage: React.FC = () => {
  const [searchParams] = useSearchParams();

  const resolveInitialSlug = (): string => {
    const urlTenant = searchParams.get("tenant") || searchParams.get("client") || "";
    if (urlTenant.trim()) return urlTenant.trim().toLowerCase();
    try {
      const fromIsolation = TenantIsolationService.getActiveTenant();
      if (fromIsolation && fromIsolation !== "medo-tech") return fromIsolation.trim().toLowerCase();
      const stored =
        localStorage.getItem("activeTenantSlug") ||
        sessionStorage.getItem("activeTenantSlug") ||
        localStorage.getItem("medo_last_tenant") ||
        "";
      if (stored && stored !== "medo-tech") return stored.trim().toLowerCase();
    } catch {
      // ignore storage errors
    }
    return "";
  };

  const [tenantSlug, setTenantSlug] = useState<string>(resolveInitialSlug);
  const branchId =
    (searchParams.get("branch") || "").trim() ||
    (typeof window !== "undefined"
      ? (() => {
          try {
            return localStorage.getItem("activeBranchId") || "";
          } catch {
            return "";
          }
        })()
      : "");

  // Switch document manifest to Pharmacy standalone PWA manifest while active
  useEffect(() => {
    if (typeof document === "undefined") return;
    let link = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    const prevHref = link?.getAttribute("href") || "/manifest.json";
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    link.setAttribute("href", "/manifest_pharmacy.json");
    return () => {
      if (link) link.setAttribute("href", prevHref);
    };
  }, []);

  if (!tenantSlug) {
    return (
      <div className="min-h-screen bg-[#0A192F]" dir="rtl">
        <div className="max-w-3xl mx-auto px-4 pt-4 flex justify-center">
          <PWAInstallButton variant="banner" />
        </div>
        <SuiteEntryGate
          suiteType="pharmacy"
          onAuthenticated={(slug) => {
            setTenantSlug(slug);
            try {
              TenantIsolationService.setActiveTenant(slug);
              localStorage.setItem("activeTenantSlug", slug);
              sessionStorage.setItem("activeTenantSlug", slug);
              localStorage.setItem("medo_last_tenant", slug);
            } catch {
              // ignore storage errors
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F]" dir="rtl">
      <div className="bg-[#071324] border-b border-[#1E3A8A]/50 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#C9A227]">
          💊 تطبيق الصيدلية والمنشأة المستقل ({tenantSlug})
        </span>
        <PWAInstallButton variant="header" />
      </div>
      <PlanProvider
        defaultCompanyName="نظام المنشأة / الصيدلية"
        tenantSlug={tenantSlug}
        branchId={branchId || undefined}
      >
        <PharmacySystemView tenantSlug={tenantSlug} />
      </PlanProvider>
    </div>
  );
};

export default PharmacyAppPage;
