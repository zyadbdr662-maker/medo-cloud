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
    const urlTenant = (searchParams.get("tenant") || searchParams.get("client") || "")
      .trim()
      .toLowerCase();
    if (urlTenant) return urlTenant;
    try {
      const pharmacyStored = (
        localStorage.getItem("pharmacy_activeTenantSlug") ||
        sessionStorage.getItem("pharmacy_activeTenantSlug") ||
        ""
      )
        .trim()
        .toLowerCase();
      const isAuthed =
        localStorage.getItem("pharmacy_authenticated") === "1" ||
        sessionStorage.getItem("pharmacy_authenticated") === "1";
      if (pharmacyStored && pharmacyStored !== "medo-tech" && isAuthed) {
        return pharmacyStored;
      }
      if (pharmacyStored && pharmacyStored !== "medo-tech") {
        return pharmacyStored;
      }
    } catch {
      // ignore storage errors
    }
    return "";
  };

  const [tenantSlug, setTenantSlug] = useState<string>(resolveInitialSlug);
  const urlBranch = (searchParams.get("branch") || "").trim();
  const branchId =
    urlBranch ||
    (typeof window !== "undefined"
      ? (() => {
          try {
            return (
              localStorage.getItem("pharmacy_activeBranchId") ||
              sessionStorage.getItem("pharmacy_activeBranchId") ||
              ""
            );
          } catch {
            return "";
          }
        })()
      : "");

  // Save URL tenant/branch strictly into pharmacy_* keys without touching general activeTenantSlug
  useEffect(() => {
    const urlTenant = (searchParams.get("tenant") || searchParams.get("client") || "")
      .trim()
      .toLowerCase();
    try {
      if (urlTenant) {
        localStorage.setItem("pharmacy_activeTenantSlug", urlTenant);
        sessionStorage.setItem("pharmacy_activeTenantSlug", urlTenant);
        localStorage.setItem("pharmacy_authenticated", "1");
        sessionStorage.setItem("pharmacy_authenticated", "1");
        setTenantSlug(urlTenant);
      }
      if (urlBranch) {
        localStorage.setItem("pharmacy_activeBranchId", urlBranch);
        sessionStorage.setItem("pharmacy_activeBranchId", urlBranch);
      }
    } catch {
      // ignore storage errors
    }
  }, [searchParams, urlBranch]);

  // Listen for isolated pharmacy logout / show-login event with cleanup
  useEffect(() => {
    const handleCleared = () => {
      setTenantSlug("");
    };
    window.addEventListener("medo:pharmacy_session_cleared", handleCleared);
    return () => {
      window.removeEventListener("medo:pharmacy_session_cleared", handleCleared);
    };
  }, []);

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
            const clean = slug.trim().toLowerCase();
            setTenantSlug(clean);
            try {
              localStorage.setItem("pharmacy_activeTenantSlug", clean);
              sessionStorage.setItem("pharmacy_activeTenantSlug", clean);
              localStorage.setItem("pharmacy_authenticated", "1");
              sessionStorage.setItem("pharmacy_authenticated", "1");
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
