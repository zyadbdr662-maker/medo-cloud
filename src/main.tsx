import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import App from "./App";
import { AdminGuard } from "./components/admin/AdminGuard";
import { SuperAdminSubscriptions } from "./pages/SuperAdminSubscriptions";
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
import { SharedPartnershipView } from "./pages/SharedPartnershipView";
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
import { sharedSupabaseClient as supabase } from "./lib/supabaseClient";
import {
  APP_LIST,
  AppDefinition,
  buildEncryptedLink,
  clearGeneralSessionKeys,
  getAppByRoute,
  getAppBySuite,
} from "./config/appRegistry";

const SPECIALIZED_ROUTE_COMPONENTS: Record<string, React.ReactNode> = {
  pro_trader: <ProTraderPage />,
  qat_farmer: <QatFarmPage />,
  pharmacy: (
    <PlanProvider defaultCompanyName="نظام المنشأة / الصيدلية">
      <PharmacyAppPage />
    </PlanProvider>
  ),
  civil_defense: (
    <PlanProvider defaultCompanyName="الإنذار المدني">
      <CivilDefenseAppPage />
    </PlanProvider>
  ),
};

const SPECIALIZED_ROUTES = APP_LIST.filter(
  (app: AppDefinition) => app.key !== "tenant" && app.route && SPECIALIZED_ROUTE_COMPONENTS[app.key]
);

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

const isSpecializedAppPath = (pathname: string): boolean => {
  const matched = getAppByRoute(pathname);
  return Boolean(matched && matched.key !== "tenant");
};

const TokenRedirectGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const tokenParam = params.get("token")?.trim();

  if (
    tokenParam &&
    location.pathname !== "/gate" &&
    location.pathname !== "/share" &&
    location.pathname !== "/files-vault" &&
    location.pathname !== "/files" &&
    !isSpecializedAppPath(location.pathname)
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

  const [guardState, setGuardState] = useState<{
    checking: boolean;
    blockedApp: AppDefinition | null;
    redirectUrl: string;
    error: string | null;
  }>({ checking: Boolean(resolvedSlug), blockedApp: null, redirectUrl: "", error: null });

  // الإبقاء على ?tenant= في الرابط (أو استعادته من التخزين المحلي) ليقرأه App.tsx ويبقى محفوظاً عند التحديث
  if (typeof window !== "undefined" && !tenantParam && resolvedSlug) {
    const nextParams = new URLSearchParams(location.search);
    nextParams.set("tenant", resolvedSlug);
    window.history.replaceState(
      {},
      "",
      `${location.pathname}?${nextParams.toString()}`
    );
  }

  useEffect(() => {
    if (!resolvedSlug) return;
    let active = true;
    if (!new URLSearchParams(window.location.search).get("tenant")) {
      const nextParams = new URLSearchParams(window.location.search);
      nextParams.set("tenant", resolvedSlug);
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}?${nextParams.toString()}`
      );
    }
    const verifyGeneralEntity = async () => {
      setGuardState((prev) => ({
        checking: true,
        blockedApp: prev.blockedApp,
        redirectUrl: prev.redirectUrl,
        error: null,
      }));
      try {
        const { data, error } = await supabase
          .from("tenants")
          .select("entity_type, access_token")
          .eq("tenant_slug", resolvedSlug.toLowerCase())
          .maybeSingle();

        if (!active) return;
        if (error) {
          setGuardState({
            checking: false,
            blockedApp: null,
            redirectUrl: "",
            error: `تعذر التحقق من نوع المنشأة: ${error.message}`,
          });
          return;
        }

        const rawEntity = String((data as any)?.entity_type || "tenant").trim().toLowerCase();
        const appDef = getAppBySuite(rawEntity);
        if (appDef && appDef.entityType !== "tenant") {
          const token = String((data as any)?.access_token || "").trim();
          const urlBranch = (searchParams.get("branch") || "main").trim() || "main";
          const link = buildEncryptedLink(appDef.entityType, resolvedSlug, urlBranch, token);
          setGuardState({
            checking: false,
            blockedApp: appDef,
            redirectUrl: link,
            error: null,
          });
          return;
        }

        try {
          localStorage.setItem("medo_active_tenant_slug", resolvedSlug);
          localStorage.setItem("active_tenant", resolvedSlug);
          localStorage.setItem("mdo_active_tenant", resolvedSlug);
          sessionStorage.setItem("medo_tenant_session", resolvedSlug);
        } catch {
          // ignore storage errors
        }
        setGuardState({ checking: false, blockedApp: null, redirectUrl: "", error: null });
      } catch (err: any) {
        if (!active) return;
        setGuardState({
          checking: false,
          blockedApp: null,
          redirectUrl: "",
          error: err?.message || "تعذر التحقق من صلاحية الدخول للنظام العام",
        });
      }
    };
    void verifyGeneralEntity();

    return () => {
      active = false;
    };
  }, [resolvedSlug, searchParams]);

  if (!resolvedSlug) {
    return <Navigate to="/tenant" replace />;
  }

  if (guardState.checking) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0A192F] text-white flex items-center justify-center p-6 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-2xl p-8 max-w-md w-full text-center space-y-3 shadow-2xl">
          <div className="inline-block w-10 h-10 border-4 border-[#C9A227]/30 border-t-[#C9A227] rounded-full animate-spin" />
          <p className="text-sm font-bold text-[#C9A227]">جاري التحقق من عزل المنشأة ونوع النظام...</p>
        </div>
      </div>
    );
  }

  if (guardState.blockedApp) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0A192F] text-white flex items-center justify-center p-6 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border-2 border-[#C9A227]/50 rounded-2xl p-8 max-w-lg w-full text-center space-y-5 shadow-2xl">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-[#0A192F] border border-[#C9A227] flex items-center justify-center text-3xl">
            <span aria-hidden="true">{guardState.blockedApp.emoji}</span>
          </div>
          <h1 className="text-xl font-black text-[#C9A227]">
            هذا الحساب مخصص لتطبيق {guardState.blockedApp.labelAr}
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed">
            افتح رابط تطبيقك المخصص أدناه. تم منع فتح النظام العام حفاظاً على عزل البيانات.
          </p>
          <div className="bg-[#0A192F] border border-[#C9A227]/30 rounded-xl p-3 font-mono text-[11px] text-[#C9A227] break-all" dir="ltr">
            {guardState.redirectUrl}
          </div>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                clearGeneralSessionKeys();
                window.location.assign(guardState.redirectUrl);
              }}
              className="w-full min-h-[48px] bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-black text-sm rounded-xl px-5 py-2.5 cursor-pointer"
            >
              فتح تطبيق {guardState.blockedApp.labelAr}
            </button>
            <button
              type="button"
              onClick={() => {
                clearGeneralSessionKeys();
                window.location.assign("/marketing");
              }}
              className="w-full min-h-[46px] bg-[#0A192F] border border-[#C9A227]/40 hover:border-[#C9A227] text-slate-200 font-bold text-sm rounded-xl px-5 py-2.5 cursor-pointer"
            >
              العودة للموقع التسويقي
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (guardState.error) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#0A192F] text-white flex items-center justify-center p-6 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border-2 border-rose-500/50 rounded-2xl p-8 max-w-md w-full text-center space-y-4 shadow-2xl">
          <div className="text-4xl" aria-hidden="true">⚠️</div>
          <h2 className="text-lg font-black text-rose-300">تعذر التحقق من المنشأة</h2>
          <p className="text-sm text-slate-200">{guardState.error}</p>
          <button
            type="button"
            onClick={() => {
              clearGeneralSessionKeys();
              window.location.assign("/marketing");
            }}
            className="w-full min-h-[46px] bg-[#C9A227] text-[#0A192F] font-black text-sm rounded-xl px-5 py-2.5 cursor-pointer"
          >
            العودة للموقع التسويقي
          </button>
        </div>
      </div>
    );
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

// حارس اعتراض الرابط المشفر قبل أن يصل إلى App.tsx (مع السماح للتطبيقات المتخصصة بالتحقق من token بنفسها)
if (typeof window !== "undefined") {
  const currentSearch = window.location.search;
  const currentPath = window.location.pathname;

  if (
    (currentSearch.includes("token=") || currentSearch.includes("access_token=")) &&
    currentPath !== "/gate" &&
    currentPath !== "/share" &&
    currentPath !== "/files-vault" &&
    currentPath !== "/files" &&
    !isSpecializedAppPath(currentPath)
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
            <Route path="/shared/partnership/:token" element={<SharedPartnershipView />} />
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
            {SPECIALIZED_ROUTES.map((app) => (
              <Route
                key={app.key}
                path={app.route}
                element={
                  <ModuleErrorBoundary moduleName={app.labelAr}>
                    {SPECIALIZED_ROUTE_COMPONENTS[app.key]}
                  </ModuleErrorBoundary>
                }
              />
            ))}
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
            <Route
              path="/admin"
              element={
                <AdminGuard>
                  <SuperAdminSubscriptions />
                </AdminGuard>
              }
            />
            <Route
              path="/admin/*"
              element={
                <AdminGuard>
                  <SuperAdminSubscriptions />
                </AdminGuard>
              }
            />
            <Route path="/owner" element={<Navigate to="/admin" replace />} />
            <Route path="/owner/*" element={<Navigate to="/admin" replace />} />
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
