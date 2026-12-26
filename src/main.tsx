import React, { useEffect } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import App from "./App";
import { SaaSAdminPortal } from "./pages/SaaSAdminPortal";
import { TenantLoginPage } from "./pages/TenantLoginPage";
import { SaaSMarketingPortal } from "./pages/SaaSMarketingPortal";
import { AboutPage } from "./pages/marketing/AboutPage";
import { BlogPage } from "./pages/marketing/BlogPage";
import { BlogPostDetail } from "./pages/marketing/BlogPostDetail";
import { ContactPage } from "./pages/marketing/ContactPage";
import { PrivacyPage, TermsPage, DisclaimerPage } from "./pages/marketing/LegalPages";
import { SignupPage } from "./pages/SignupPage";
import { PricingPage } from "./pages/marketing/PricingPage";
import { DownloadPage } from "./pages/marketing/DownloadPage";
import { LanguageProvider } from "./context/LanguageContext";
import { AuthProvider } from "./context/AuthContext";
import { PlanProvider } from "./context/PlanContext";
import "./index.css";

import { DynamicManifestProvider } from "./components/DynamicManifestProvider";
import { SecureGatewayView } from "./pages/SecureGatewayView";
import { FilesVaultPage } from "./pages/FilesVaultPage";
import { IsolatedStorefront } from "./components/store/IsolatedStorefront";
import { StoreOwnerBackoffice } from "./components/store/StoreOwnerBackoffice";
import { EcommerceStorePage } from "./pages/EcommerceStorePage";
import { ECommerceView } from "./components/ECommerceView";
import { BranchesView } from "./components/BranchesView";
import { BranchReportsView } from "./components/BranchReportsView";
import { ModuleErrorBoundary } from "./components/common/ModuleErrorBoundary";
import { PosPage } from "./pages/PosPage";
import ProTraderPage from "./pages/ProTraderPage";
import QatFarmPage from "./pages/QatFarmPage";
import PharmacyAppPage from "./pages/PharmacyAppPage";
import CivilDefenseAppPage from "./pages/CivilDefenseAppPage";
import MarketingHubPage from "./pages/marketing/MarketingHubPage";
import MarketingPharmacyPage from "./pages/marketing/MarketingPharmacyPage";
import MarketingCivilDefensePage from "./pages/marketing/MarketingCivilDefensePage";
import MarketingSignupPage from "./pages/marketing/MarketingSignupPage";
import { UnauthorizedAccessView } from "./components/UnauthorizedAccessView";
import { GlobalWindowControls } from "./components/ui/GlobalWindowControls";

function getStoredTenantSlug(): string {
  if (typeof window === "undefined") return "";
  try {
    return (
      localStorage.getItem("medo_active_tenant_slug") ||
      localStorage.getItem("active_tenant") ||
      localStorage.getItem("mdo_active_tenant") ||
      sessionStorage.getItem("medo_tenant_session") ||
      ""
    ).trim();
  } catch {
    return "";
  }
}

const TokenRedirectGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const tokenParam = params.get("token")?.trim();

  const hasTenantParam = Boolean(params.get("tenant")?.trim());

  if (
    tokenParam &&
    location.pathname !== "/gate" &&
    location.pathname !== "/share" &&
    location.pathname !== "/files-vault" &&
    location.pathname !== "/files" &&
    !(location.pathname.startsWith("/civil-defense") && hasTenantParam)
  ) {
    return <Navigate to={`/gate${location.search}`} replace />;
  }

  return <>{children}</>;
};

const RootRoute: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const tokenParam = searchParams.get("token")?.trim();
  if (tokenParam) {
    return <Navigate to={`/gate${location.search}`} replace />;
  }
  const tenantParam = searchParams.get("tenant") || searchParams.get("client") || searchParams.get("company");
  if (tenantParam) {
    return <Navigate to={`/erp${location.search}`} replace />;
  }
  return <SaaSMarketingPortal />;
};

const ErpRoute: React.FC = () => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const tokenParam = searchParams.get("token")?.trim();

  if (tokenParam) {
    return <Navigate to={`/gate${location.search}`} replace />;
  }

  const tenantParam = (
    searchParams.get("tenant") ||
    searchParams.get("client") ||
    searchParams.get("company") ||
    ""
  ).trim();
  const storedSlug = getStoredTenantSlug();
  const resolvedSlug = tenantParam || storedSlug;

  // تمرير المعرّف لحظياً لـ App.tsx عبر history بدون إعادة تحميل إذا كان محفوظاً في التخزين المحلي
  if (typeof window !== "undefined" && !tenantParam && resolvedSlug) {
    window.history.replaceState(
      {},
      "",
      `${location.pathname}?tenant=${encodeURIComponent(resolvedSlug)}`
    );
  }

  useEffect(() => {
    if (typeof window === "undefined" || !resolvedSlug) return;
    try {
      localStorage.setItem("medo_active_tenant_slug", resolvedSlug);
      localStorage.setItem("active_tenant", resolvedSlug);
      localStorage.setItem("mdo_active_tenant", resolvedSlug);
      sessionStorage.setItem("medo_tenant_session", resolvedSlug);
    } catch {
      // ignore storage errors
    }
    const timer = setTimeout(() => {
      window.history.replaceState({}, "", "/erp");
    }, 350);
    return () => clearTimeout(timer);
  }, [resolvedSlug]);

  if (!resolvedSlug) {
    return <Navigate to="/tenant" replace />;
  }

  return (
    <DynamicManifestProvider>
      <App />
    </DynamicManifestProvider>
  );
};

const ErpTabRedirect: React.FC<{ tab: string }> = ({ tab }) => {
  const [searchParams] = useSearchParams();
  const action = searchParams.get("action") || "";

  useEffect(() => {
    try {
      sessionStorage.setItem("medo_pending_erp_tab", tab);
      if (action) {
        sessionStorage.setItem("medo_pending_erp_action", action);
      }
      const dispatchTab = () => {
        window.dispatchEvent(new CustomEvent("navigate_app_tab", { detail: tab }));
      };
      // لا نلغي المؤقتات عند تفكيك ErpTabRedirect لأن <Navigate to="/erp" /> يفككه فوراً
      window.setTimeout(dispatchTab, 180);
      window.setTimeout(dispatchTab, 500);
      window.setTimeout(dispatchTab, 950);
    } catch {
      // ignore storage/event errors
    }
  }, [tab, action]);

  return <Navigate to="/erp" replace />;
};

// حارس اعتراض الرابط المشفر قبل أن يصل إلى App.tsx
if (typeof window !== "undefined") {
  const currentSearch = window.location.search;
  const currentPath = window.location.pathname;

  if (
    (currentSearch.includes("token=") || currentSearch.includes("access_token=")) &&
    currentPath !== "/gate" &&
    currentPath !== "/share" &&
    currentPath !== "/files-vault" &&
    currentPath !== "/files" &&
    !(currentPath.startsWith("/civil-defense") && currentSearch.includes("tenant="))
  ) {
    const searchObj = new URLSearchParams(currentSearch);
    const tokenParam = searchObj.get("token") || searchObj.get("access_token");
    if (tokenParam) {
      window.location.replace(`/gate?token=${encodeURIComponent(tokenParam.trim())}`);
    }
  }
}

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
);

root.render(
  <React.StrictMode>
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <TokenRedirectGuard>
            <Routes>
            {/* 1. مسارات الموقع التسويقي (Marketing) وبوابة المنشأة المخصصة */}
            <Route path="/" element={<RootRoute />} />
            <Route path="/gate" element={<SecureGatewayView />} />
            <Route path="/share" element={<SecureGatewayView />} />
            <Route path="/files-vault" element={<FilesVaultPage />} />
            <Route path="/files" element={<FilesVaultPage />} />
            <Route path="/shop/:tenantSlug" element={<IsolatedStorefront />} />
            <Route path="/store/:tenantSlug" element={<IsolatedStorefront />} />
            <Route path="/store-admin" element={<StoreOwnerBackoffice />} />
            <Route path="/store-admin/:tenantSlug" element={<StoreOwnerBackoffice />} />
            <Route path="/backoffice" element={<StoreOwnerBackoffice />} />
            <Route path="/backoffice/:tenantSlug" element={<StoreOwnerBackoffice />} />
            <Route
              path="/ecommerce"
              element={
                <ModuleErrorBoundary moduleName="المتجر الإلكتروني">
                  <ECommerceView />
                </ModuleErrorBoundary>
              }
            />
            <Route path="/ecommerce-orders" element={<EcommerceStorePage />} />
            <Route
              path="/branches"
              element={
                <ModuleErrorBoundary moduleName="إدارة الفروع">
                  <BranchesView />
                </ModuleErrorBoundary>
              }
            />
            <Route
              path="/branch-reports"
              element={
                <ModuleErrorBoundary moduleName="تقارير الفروع">
                  <BranchReportsView />
                </ModuleErrorBoundary>
              }
            />
            <Route path="/pos" element={<PosPage />} />
            <Route
              path="/pro-trader"
              element={
                <ModuleErrorBoundary moduleName="نظام التاجر المحترف">
                  <ProTraderPage />
                </ModuleErrorBoundary>
              }
            />
            <Route
              path="/qat-farm"
              element={
                <ModuleErrorBoundary moduleName="نظام مزارع القات">
                  <QatFarmPage />
                </ModuleErrorBoundary>
              }
            />
            <Route
              path="/pharmacy"
              element={
                <ModuleErrorBoundary moduleName="تطبيق الصيدلية والمنشأة">
                  <PlanProvider defaultCompanyName="نظام المنشأة / الصيدلية">
                    <PharmacyAppPage />
                  </PlanProvider>
                </ModuleErrorBoundary>
              }
            />
            <Route
              path="/civil-defense"
              element={
                <ModuleErrorBoundary moduleName="الإنذار المدني">
                  <PlanProvider defaultCompanyName="الإنذار المدني">
                    <CivilDefenseAppPage />
                  </PlanProvider>
                </ModuleErrorBoundary>
              }
            />
            <Route path="/marketing" element={<MarketingHubPage />} />
            <Route path="/marketing/signup" element={<MarketingSignupPage />} />
            <Route path="/marketing/pharmacy" element={<MarketingPharmacyPage />} />
            <Route path="/marketing/civil-defense" element={<MarketingCivilDefensePage />} />
            <Route path="/marketing/general" element={<PricingPage />} />
            <Route path="/sales" element={<ErpTabRedirect tab="SALES_RETURNS" />} />
            <Route path="/sales/returns" element={<ErpTabRedirect tab="SALES_RETURNS" />} />
            <Route path="/purchases" element={<ErpTabRedirect tab="PURCHASES_RETURNS" />} />
            <Route path="/purchases/returns" element={<ErpTabRedirect tab="PURCHASES_RETURNS" />} />
            <Route path="/customers" element={<ErpTabRedirect tab="CUSTOMERS_AR" />} />
            <Route path="/suppliers" element={<ErpTabRedirect tab="VENDORS_AP" />} />
            <Route path="/treasury" element={<ErpTabRedirect tab="CASH_AND_BANK" />} />
            <Route path="/inventory" element={<ErpTabRedirect tab="INVENTORY" />} />
            <Route path="/accounting" element={<ErpTabRedirect tab="JOURNAL_ENTRIES" />} />
            <Route path="/accounting/balance-sheet" element={<ErpTabRedirect tab="FINANCIAL_REPORTS" />} />
            <Route path="/reports" element={<ErpTabRedirect tab="FINANCIAL_REPORTS" />} />
            <Route path="/vouchers/receipt" element={<ErpTabRedirect tab="VOUCHERS" />} />
            <Route path="/vouchers/payment" element={<ErpTabRedirect tab="VOUCHERS" />} />
            <Route path="/settings/backup" element={<ErpTabRedirect tab="SCHEDULED_BACKUP" />} />
            <Route path="/help" element={<ErpTabRedirect tab="USER_MANUAL" />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/blog" element={<BlogPage />} />
            <Route path="/blog/:id" element={<BlogPostDetail />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/product" element={<SaaSMarketingPortal />} />
            <Route path="/product/*" element={<SaaSMarketingPortal />} />
            <Route path="/solutions" element={<SaaSMarketingPortal />} />
            <Route path="/solutions/*" element={<SaaSMarketingPortal />} />
            <Route path="/customers" element={<SaaSMarketingPortal />} />
            <Route path="/customers/*" element={<SaaSMarketingPortal />} />
            <Route path="/compare" element={<SaaSMarketingPortal />} />
            <Route path="/resources" element={<SaaSMarketingPortal />} />
            <Route path="/resources/*" element={<SaaSMarketingPortal />} />
            <Route path="/articles" element={<SaaSMarketingPortal />} />
            <Route path="/articles/*" element={<SaaSMarketingPortal />} />
            <Route path="/download" element={<DownloadPage />} />

            {/* الصفحات القانونية */}
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/security" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/sla" element={<TermsPage />} />
            <Route path="/disclaimer" element={<DisclaimerPage />} />

            {/* 2. مسارات النظام المحاسبي (ERP) وبوابة المالك ودخول المنشأة */}
            <Route path="/login" element={<TenantLoginPage />} />
            <Route path="/tenant" element={<TenantLoginPage />} />
            <Route path="/erp" element={<ErpRoute />} />
            <Route path="/app" element={<ErpRoute />} />
            <Route path="/admin" element={<SaaSAdminPortal />} />
            <Route path="/unauthorized" element={<UnauthorizedAccessView />} />

            {/* 3. أي رابط آخر يعيد التوجيه للرئيسية */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </TokenRedirectGuard>
          <GlobalWindowControls />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
    <Analytics />
  </React.StrictMode>
);
