import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CivilAlertPage } from "../components/civil/CivilAlertPage";
import { SuiteEntryGate } from "../components/SuiteEntryGate";
import { PWAInstallButton } from "../components/PWAInstallButton";
import { PlanProvider } from "../context/PlanContext";

export const CivilDefenseAppPage: React.FC = () => {
  const [searchParams] = useSearchParams();

  const resolveInitialSlug = (): string => {
    const urlTenant = (searchParams.get("tenant") || searchParams.get("client") || "")
      .trim()
      .toLowerCase();
    if (urlTenant) return urlTenant;
    try {
      const stored = (
        localStorage.getItem("civil_defense_activeTenantSlug") ||
        sessionStorage.getItem("civil_defense_activeTenantSlug") ||
        ""
      )
        .trim()
        .toLowerCase();
      if (stored && stored !== "medo-tech") {
        return stored;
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
              localStorage.getItem("civil_defense_activeBranchId") ||
              sessionStorage.getItem("civil_defense_activeBranchId") ||
              ""
            );
          } catch {
            return "";
          }
        })()
      : "");

  // Save URL tenant/branch strictly into civil_defense_* keys without touching general activeTenantSlug
  useEffect(() => {
    const urlTenant = (searchParams.get("tenant") || searchParams.get("client") || "")
      .trim()
      .toLowerCase();
    try {
      if (urlTenant) {
        localStorage.setItem("civil_defense_activeTenantSlug", urlTenant);
        sessionStorage.setItem("civil_defense_activeTenantSlug", urlTenant);
        localStorage.setItem("civil_defense_authenticated", "1");
        sessionStorage.setItem("civil_defense_authenticated", "1");
        setTenantSlug(urlTenant);
      }
      if (urlBranch) {
        localStorage.setItem("civil_defense_activeBranchId", urlBranch);
        sessionStorage.setItem("civil_defense_activeBranchId", urlBranch);
      }
    } catch {
      // ignore storage errors
    }
  }, [searchParams, urlBranch]);

  // Listen for isolated civil_defense logout / show-login event with cleanup
  useEffect(() => {
    const handleCleared = () => {
      setTenantSlug("");
    };
    window.addEventListener("medo:civil_defense_session_cleared", handleCleared);
    return () => {
      window.removeEventListener("medo:civil_defense_session_cleared", handleCleared);
    };
  }, []);

  // Switch document manifest dynamically to /manifest_civil.json while active
  useEffect(() => {
    if (typeof document === "undefined") return;
    let link = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    const prevHref = link?.getAttribute("href") || "/manifest.json";
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    link.setAttribute("href", "/manifest_civil.json");
    return () => {
      if (link) link.setAttribute("href", prevHref);
    };
  }, []);

  const handleShowLogin = () => {
    try {
      localStorage.removeItem("civil_defense_authenticated");
      sessionStorage.removeItem("civil_defense_authenticated");
    } catch {
      // ignore storage errors
    }
    setTenantSlug("");
  };

  if (!tenantSlug) {
    return (
      <div className="min-h-screen bg-[#0A192F]" dir="rtl">
        <div className="max-w-3xl mx-auto px-4 pt-4 flex justify-center">
          <PWAInstallButton variant="banner" />
        </div>
        <SuiteEntryGate
          suiteType="civil_defense"
          onAuthenticated={(slug) => {
            const clean = slug.trim().toLowerCase();
            setTenantSlug(clean);
            try {
              localStorage.setItem("civil_defense_activeTenantSlug", clean);
              sessionStorage.setItem("civil_defense_activeTenantSlug", clean);
              localStorage.setItem("civil_defense_authenticated", "1");
              sessionStorage.setItem("civil_defense_authenticated", "1");
            } catch {
              // ignore storage errors
            }
          }}
        />
      </div>
    );
  }

  return (
    <PlanProvider
      defaultCompanyName="الإنذار المدني"
      tenantSlug={tenantSlug}
      branchId={branchId || undefined}
    >
      <CivilAlertPage
        tenantSlug={tenantSlug}
        branchId={branchId}
        onShowLogin={handleShowLogin}
      />
    </PlanProvider>
  );
};

export default CivilDefenseAppPage;
