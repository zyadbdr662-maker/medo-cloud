import React, { useState, useEffect, useRef, lazy, Suspense, useCallback } from "react";
import { Lock, ShieldCheck, KeyRound } from "lucide-react";
import { MobileBottomNav } from "./components/MobileBottomNav";
import { Sidebar, NavTab } from "./components/Sidebar";
import { Header } from "./components/Header";
import { IS_ADMIN_ENV } from "./config/env";
import { Dashboard } from "./components/Dashboard";
import { ChartOfAccountsView } from "./components/ChartOfAccountsView";
import { JournalEntriesView } from "./components/JournalEntriesView";
import { VouchersView } from "./components/VouchersView";
import { CashAndBankView } from "./components/CashAndBankView";
import { CustomersAndARView } from "./components/CustomersAndARView";
import { VendorsAndAPView } from "./components/VendorsAndAPView";
import { SalesAndReturnsView } from "./components/SalesAndReturnsView";
import { PurchasesAndReturnsView } from "./components/PurchasesAndReturnsView";
import { FinancialReportsView } from "./components/FinancialReportsView";
import { CostCentersAndAssetsView } from "./components/CostCentersAndAssetsView";
import { FixedAssetsModule } from "./components/FixedAssetsModule";
import { CostAccountingView } from "./components/CostAccountingView";
import { CurrencySettingsView } from "./components/CurrencySettingsView";
import { GeneralLedgerView } from "./components/GeneralLedgerView";
import { SystemSettingsView } from "./components/SystemSettingsView";
import { ScheduledBackupView } from "./components/ScheduledBackupView";
import { InventoryView } from "./components/InventoryView";
import { HumanResourcesView } from "./components/HumanResourcesView";
import { ExpensesAndRevenuesView } from "./components/ExpensesAndRevenuesView";
import { BranchManagementView } from "./components/BranchManagementView";
import { CloudSyncDashboard } from "./components/CloudSyncDashboard";
import { OfflineSyncCenter } from "./components/OfflineSyncCenter";
import { ThemeStudioView } from "./components/ThemeStudioView";
import { EnterpriseCollaborationView } from "./components/EnterpriseCollaborationView";
import { IntegratedErpSuiteView } from "./components/IntegratedErpSuiteView";
import { ClientExchangeView } from "./components/ClientExchangeView";
import { TrustCenterView } from "./components/TrustCenterView";
import { MedoErpBrochureView } from "./components/MedoErpBrochureView";
import { UserManualView } from "./components/UserManualView";
import { PartnersManagementView } from "./components/partners/PartnersManagementView";
import { SystemFooter } from "./components/SystemFooter"
import { LegalDocumentsPage } from "./components/LegalDocumentsPage";
import { PatentCertificateView } from "./components/PatentCertificateView";
import { ThemeManager } from "./services/themeManager";
import { ScheduledBackupEngine } from "./services/scheduledBackupEngine";
import { LocalSyncEngine } from "./services/localSyncEngine";
import { CentralAuditLogService } from "./services/centralAuditLogService";
import { AiFinancialAdvisorModal } from "./components/AiFinancialAdvisorModal";
import { AiVoiceSearchModal } from "./components/AiVoiceSearchModal";
import { GlobalSearchModal } from "./components/GlobalSearchModal";
import { PrintDocumentModal } from "./components/PrintDocumentModal";
import { ShareDocumentModal, ShareData } from "./components/ShareDocumentModal";
import { MobileTopBar } from "./components/MobileTopBar";
import { MobileHomeHub } from "./components/MobileHomeHub";
import { MobileFloatingActionButton } from "./components/MobileFloatingActionButton";
import { MobileDocumentDetailModal, DetailDocument } from "./components/MobileDocumentDetailModal";
import { MobileNotificationsSheet } from "./components/MobileNotificationsSheet";
import { supabase } from "./lib/supabaseClient";
import { LoginModal } from "./components/LoginModal";
import { CorporateWebsite } from "./components/CorporateWebsite";
import { MarketingLayout } from "./components/marketing/MarketingLayout";
import { SapOnboardingModal } from "./components/SapOnboardingModal";
import { SystemUpdateModal } from "./components/SystemUpdateModal";
import { FirstLoginWelcomeModal } from "./components/FirstLoginWelcomeModal";
import { InstallAppBanner } from "./components/InstallAppBanner";
import { HybridDevicePanel } from "./components/HybridDevicePanel";
import { InstantDeployModal } from "./components/InstantDeployModal";
import { LegalPoliciesModal, LegalPolicyType } from "./components/LegalPoliciesModal";
import { CookieConsentBanner } from "./components/CookieConsentBanner";
import { SapUniversalSearchModal } from "./components/SapUniversalSearchModal";
import { SovereignRejuvenationModal } from "./components/SovereignRejuvenationModal";
import { soundService } from "./services/notificationSoundService";
import { AdminPortalSecurityService } from "./services/adminPortalSecurityService";
import { UnauthorizedAccessView } from "./components/UnauthorizedAccessView";
import { RolesAndPermissionsManagementView } from "./components/RolesAndPermissionsManagementView";
import { RoleSwitchingToolbar } from "./components/RoleSwitchingToolbar";
import { MohasibDataMigrationWizard } from "./components/MohasibDataMigrationWizard";
import { SuperAdminSubscriptions } from "./pages/SuperAdminSubscriptions";
import { SubscriptionPlansView } from "./components/SubscriptionPlansView";
import { UpgradePrompt } from "./components/UpgradePrompt";
import { TeamManagementView } from "./pages/TeamManagementView";
import { PlanProvider } from "./context/PlanContext";
import { OnboardingWizard } from "./components/OnboardingWizard";
import { INITIAL_PARTNERS_SEED } from "./data/partnersSeed";
import { ClientSubscriptionView } from "./components/ClientSubscriptionView";
import { PharmacySystemView } from "./components/pharmacy/PharmacySystemView";
import {
  Account,
  BankAccountItem,
  Branch,
  CashVaultItem,
  CostCenter,
  CurrencyCode,
  CurrencyInfo,
  Customer,
  ERPState,
  ERPUser,
  FixedAsset,
  AssetMaintenanceRecord,
  AssetTransferRecord,
  Invoice,
  JournalEntry,
  SystemSettings,
  Vendor,
  Voucher,
  InventoryItem,
  StockMovement,
  UnavailableItemRequest,
  ERPRole,
  HREmployee,
  HRAdministrativeDecision,
  HRAttendanceRecord,
  HRWorkingShift,
  HRMonthlyPayroll,
  HRLoan,
  CorrespondenceDocument,
  ApprovalRequest,
  AuditLogEntry,
  SystemAlert,
  ChatChannel,
  ChatMessage,
  AdministrativeCircular,
  WorkflowRouteRule,
  ExchangeAccount,
  ExchangeTransaction,
  Partner,
  PartnerContribution,
  ProfitDistribution,
  PartnerWithdrawal,
} from "./types/erp";
import { PostgresRepository } from "./services/postgresRepository";
import { ERPRepository } from "./services/repository";
import { AnalyticsTracker, trackEvent } from "./components/marketing/AnalyticsTracker";
import {
  DEFAULT_SYSTEM_SETTINGS,
  convertCurrency,
  exportERPDataAsJSON,
  importERPDataFromJSON,
  loadERPState,
  recalculateAllAccountBalances,
  resetERPStateToDefault,
  saveERPState,
} from "./services/erpStorage";
import { NotificationSoundService } from "./services/notificationSoundService";
import { TenantIsolationService } from "./services/tenantIsolationService";
import { findTenantById } from "./data/preGeneratedTenants";

const repository: ERPRepository = new PostgresRepository();

export const getRoleLabel = (role?: string | null): string => {
  if (!role) return "المدير العام";
  const r = role.toUpperCase();
  const labels: Record<string, string> = {
    MANAGER: "المدير العام",
    SYSTEM_ADMIN: "المدير العام (إدارة عليا)",
    ADMIN: "مدير النظام",
    SUPER_ADMIN: "المدير التنفيذي العام",
    ACCOUNTANT: "المحاسب المالي العام",
    CASHIER: "مسؤول المبيعات ونقاط البيع (الكاشير)",
    SALES: "مسؤول المبيعات",
    DATA_ENTRY: "مسؤول المشتريات والمخازن",
    PURCHASER: "مسؤول المشتريات والمخازن",
    AUDITOR: "المراجع والمدقق المالي",
    PARTNER: "الشريك المالي",
  };
  return labels[r] || role;
};

export default function App() {
  // 🛡️ نظام استعادة كلمة المرور
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hasResetParam = params.get("reset") === "1";
    const hasRecoveryHash = typeof window !== "undefined" && window.location.hash.includes("type=recovery");
    const hasTenantParam = params.has("tenant");

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        const currentParams = new URLSearchParams(window.location.search);
        const currentHash = window.location.hash;
        if (currentParams.has("tenant") && !currentParams.get("reset") && !currentHash.includes("type=recovery")) {
          return;
        }
        setShowResetPassword(true);
      }
    });

  // ✅ تعديل: لا تفتح نافذة إعادة التعيين إلا إذا كان هناك طلب حقيقي (reset=1 أو حدث Recovery)، وبشرط ألا يكون مجرد رابط منشأة عادي
if (hasResetParam || hasRecoveryHash) {
  if (hasResetParam || hasRecoveryHash) {
    setShowResetPassword(true);
  }
}
    return () => subscription.unsubscribe();
  }, []);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError("");

    if (newPassword.length < 6) {
      setResetError("كلمة المرور يجب أن تكون 6 أحرف على الأقل.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("كلمتا المرور غير متطابقتين.");
      return;
    }

    setResetLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setResetError(`فشل التحديث: ${error.message}`);
      setResetLoading(false);
      return;
    }

    window.history.replaceState({}, document.title, window.location.pathname);
    setNewPassword("");
    setConfirmPassword("");
    setShowResetPassword(false);
    setResetLoading(false);
    alert("✅ تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.");
  };

const [erpState, setErpState] = useState<ERPState>(() => {
  try {
    const loaded = loadERPState();
    if (loaded && loaded.journalEntries && loaded.accounts) {
      // 🟢 فرض الدخول كمدير نظام
loaded.currentUser = {
  id: "EMP-MANAGER-9999",
  name: "أ. بدر عايض محمد (المدير العام)",
  role: "SYSTEM_ADMIN",
  branch: "الفرع الرئيسي - صنعاء",
  status: "ACTIVE",
  avatar: "👑",
};
      // ✅ إذا كان جدول الشركاء فارغاً، نضيف الشركاء المؤسسين تلقائياً
      if (!loaded.partners || loaded.partners.length === 0) {
        loaded.partners = INITIAL_PARTNERS_SEED;
      }
      return loaded;
    }
    const fresh = resetERPStateToDefault();
    fresh.partners = INITIAL_PARTNERS_SEED; // إضافة الشركاء عند الإنشاء الأول
    return fresh;
  } catch {
    const fresh = resetERPStateToDefault();
    fresh.partners = INITIAL_PARTNERS_SEED;
    return fresh;
  }
});  
  const [isRoleSwitching, setIsRoleSwitching] = useState<boolean>(false);
  const [isRoleSwitcherModalOpen, setIsRoleSwitcherModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab | "HOME_HUB">(() => {
    return typeof window !== "undefined" && window.innerWidth < 1024 ? "HOME_HUB" : "DASHBOARD";
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth < 1280;
    }
    return false;
  });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [mobileDetailDoc, setMobileDetailDoc] = useState<DetailDocument | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      // 🚨 التعديل هنا: إذا وُجد tenant في الرابط، نرجع false دائماً لإجبار الشاشة الزرقاء
      const urlTenant = new URLSearchParams(window.location.search).get("tenant");
      if (urlTenant) {
        sessionStorage.removeItem("medo_erp_auth");
        return false;
      }
      return sessionStorage.getItem("medo_erp_auth") === "true";
    }
    return false;
  });
  const [authLoading, setAuthLoading] = useState(true);
const [isLocked, setIsLocked] = useState(false);
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    let tenantFromUrl = urlParams.get("tenant");

    if (tenantFromUrl) {
      localStorage.setItem("medo_last_tenant", tenantFromUrl);
    } else {
      const savedTenant = localStorage.getItem("medo_last_tenant");
      if (savedTenant) {
        window.history.replaceState(null, "", `?tenant=${savedTenant}`);
      }
    }

    let isMounted = true;

    // ⏱️ مؤقت أمان لمدة 3 ثوانٍ فقط: إذا لم يتم التحقق أو استلام رد، إيقاف التحميل فوراً وعرض شاشة الدخول الزرقاء
    const authTimeoutId = setTimeout(() => {
      if (isMounted) {
        console.warn("[AuthGuard] ⚠️ انتهت مهلة الـ 3 ثوانٍ للتحقق من الجلسة. إيقاف التحميل وعرض شاشة تسجيل الدخول.");
        setIsAuthenticated(false);
        setAuthLoading(false);
      }
    }, 3000);

    const verifyAuthSession = async () => {
      try {
        // حماية دالة getSession() بحيث لا تعلق أبداً في حال ضعف الإنترنت أو تلف الجلسة
        const sessionPromise = supabase.auth.getSession();
        const fallbackPromise = new Promise<{ data: { session: null } }>((resolve) =>
          setTimeout(() => resolve({ data: { session: null } }), 2800)
        );

        const { data: { session } } = await Promise.race([sessionPromise, fallbackPromise]);
        
        if (!isMounted) return;

        // 🟢 قراءة المنشأة النشطة
        let activeTenant = TenantIsolationService.getActiveTenant() || localStorage.getItem("medo_last_tenant");        
        // إصلاح حالة الجلسة الفارغة (Null Session): إيقاف التحميل وعرض شاشة تسجيل الدخول الزرقاء
        if (!session) {
          setIsAuthenticated(false);
          sessionStorage.removeItem("medo_erp_auth");
        } else if (session && activeTenant) {
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
        }
      } catch (err) {
        console.warn("[AuthGuard] Verification error:", err);
        if (isMounted) {
          setIsAuthenticated(false);
        }
      } finally {
        if (isMounted) {
          clearTimeout(authTimeoutId);
          setAuthLoading(false);
        }
      }
    };

    void verifyAuthSession();

    return () => {
      isMounted = false;
      clearTimeout(authTimeoutId);
    };
  }, []);
  // 🟢 مراقبة الخمول (قفل الشاشة بعد 10 ثواني)
useEffect(() => {
  if (!isAuthenticated) return;

  let idleTimeout: NodeJS.Timeout;
  const IDLE_TIME = 15 * 60 * 1000; // 15 دقيقة

  const resetTimer = () => {
    if (idleTimeout) clearTimeout(idleTimeout);
    idleTimeout = setTimeout(() => {
      setIsLocked(true);
    }, IDLE_TIME);
  };

  window.addEventListener("mousemove", resetTimer);
  window.addEventListener("keydown", resetTimer);
  window.addEventListener("click", resetTimer);

  resetTimer();

  return () => {
    if (idleTimeout) clearTimeout(idleTimeout);
    window.removeEventListener("mousemove", resetTimer);
    window.removeEventListener("keydown", resetTimer);
    window.removeEventListener("click", resetTimer);
  };
}, [isAuthenticated]);
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("YER_SANAA");
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isVoiceSearchOpen, setIsVoiceSearchOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [globalSearchInitialQuery, setGlobalSearchInitialQuery] = useState("");
  const [highContrast, setHighContrast] = useState<boolean>(() => {
    return ThemeManager.isHighContrast();
  });
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return ThemeManager.isDarkMode();
  });
  const [syncViewTab, setSyncViewTab] = useState<"OFFLINE_LOCAL" | "CLOUD_MONITOR">("OFFLINE_LOCAL");
  const [globalLegalModalOpen, setGlobalLegalModalOpen] = useState(false);
  const [globalLegalPolicy, setGlobalLegalPolicy] = useState<LegalPolicyType>("TRIAL_TERMS");
  const [legalInitialDoc, setLegalInitialDoc] = useState<"TERMS" | "PRIVACY" | "DISCLAIMER" | "REFUND" | "COOKIES">("TERMS");
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("medo_is_new_user") === "true";
    }
    return false;
  });
  const [isSapOnboardingOpen, setIsSapOnboardingOpen] = useState(false);
  const [showPatent, setShowPatent] = useState(false);
  
  const [isUniversalSearchOpen, setIsUniversalSearchOpen] = useState(false);
  const [isInstantDeployOpen, setIsInstantDeployOpen] = useState(false);
  const [isSovereignRejuvenationOpen, setIsSovereignRejuvenationOpen] = useState(false);

  useEffect(() => {
    const handleOpenUniversalSearch = () => {
      setIsUniversalSearchOpen(true);
    };
    const handleOpenPatent = () => {
      setShowPatent(true);
    };
    const handleOpenInstantDeploy = () => {
      setIsInstantDeployOpen(true);
    };
    const handleOpenRejuvenation = () => {
      setIsSovereignRejuvenationOpen(true);
    };
    const handleOpenSapOnboarding = () => {
      setIsSapOnboardingOpen(true);
    };
    const handleOpenLegalDoc = (e: Event) => {
      const customEvt = e as CustomEvent;
      if (customEvt.detail) setLegalInitialDoc(customEvt.detail);
      setActiveTab("LEGAL_DOCUMENTS");
    };
    const handleNavigateTab = (e: Event) => {
      const customEvt = e as CustomEvent;
      if (customEvt.detail) setActiveTab(customEvt.detail as NavTab);
    };
    window.addEventListener("open_universal_search", handleOpenUniversalSearch);
    window.addEventListener("open_patent_certificate", handleOpenPatent);
    window.addEventListener("open_instant_deploy", handleOpenInstantDeploy);
    window.addEventListener("open_sovereign_rejuvenation", handleOpenRejuvenation);
    window.addEventListener("open_sap_onboarding", handleOpenSapOnboarding);
    window.addEventListener("open_legal_document", handleOpenLegalDoc);
    window.addEventListener("navigate_app_tab", handleNavigateTab);
    return () => {
      window.removeEventListener("open_universal_search", handleOpenUniversalSearch);
      window.removeEventListener("open_patent_certificate", handleOpenPatent);
      window.removeEventListener("open_instant_deploy", handleOpenInstantDeploy);
      window.removeEventListener("open_sovereign_rejuvenation", handleOpenRejuvenation);
      window.removeEventListener("open_sap_onboarding", handleOpenSapOnboarding);
      window.removeEventListener("open_legal_document", handleOpenLegalDoc);
      window.removeEventListener("navigate_app_tab", handleNavigateTab);
    };
  }, []);
  const [isSystemUpdateOpen, setIsSystemUpdateOpen] = useState(false);
  const [isRefreshingData, setIsRefreshingData] = useState(false);
  const [refreshSuccessMessage, setRefreshSuccessMessage] = useState<string | null>(null);
  const [activatedLicenseBanner, setActivatedLicenseBanner] = useState<{ companyName: string; user: string } | null>(null);
  const [appVersion, setAppVersion] = useState<string>("V1.2.4");
  const [showWelcomeSplash, setShowWelcomeSplash] = useState<boolean>(false);

  /**
  * [VIP TENANT LOADER & STRICT SESSION ISOLATION]
  * - يقرأ tenantId من URL
  * - يستمع لأحداث tenant_switched و tenant_hydrated و tenant_cleared
  * - يحدّث document.title و erpState تلقائياً
  */
  // 🟢 إخفاء الغلاف الترحيبي بعد 40 ثانية
useEffect(() => {
  const timer = setTimeout(() => {
    setShowWelcomeSplash(false);
  }, 30000); // 30 ثانية
  return () => clearTimeout(timer);
}, []);

useEffect(() => {
  const applyTenantToState = async (slug: string) => {
    if (!slug) return;
    try {
      const details = await TenantIsolationService.getActiveTenantDetailsAsync(slug);
      document.title = `${details.nameAr} - منظومة MeDo ERP السحابية السيادية`;

      // ☁️ جلب البيانات من السحابة أولاً
      const { data: cloudData } = await supabase
        .from('tenant_states')
        .select('state_data')
        .eq('tenant_slug', slug)
        .maybeSingle();

      // إذا وجدنا بيانات في السحابة نستخدمها، وإلا نستخدم البيانات المحلية أو الافتراضية
      const freshState = cloudData?.state_data || loadERPState(slug) || resetERPStateToDefault();

      // 🚨 إذا كانت المنشأة جديدة (لا يوجد بها قيود)، نفتح شاشة التهيئة فوراً
      if (!freshState.journalEntries || freshState.journalEntries.length === 0) {
        setIsOnboardingOpen(true);
      }

  setErpState({
  ...freshState,
  systemSettings: {
    ...(freshState?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
    // ✅ الأولوية لما حفظه المستخدم في (freshState)، ثم الاسم الافتراضي (details)، ثم نص فارغ
    companyNameAr: freshState?.systemSettings?.companyNameAr || details.nameAr || "المنشأة",
    companyNameEn: freshState?.systemSettings?.companyNameEn || details.nameEn || "",
    commercialRegister: freshState?.systemSettings?.commercialRegister || details.commercialReg || "",
    taxNumber: freshState?.systemSettings?.taxNumber || details.taxNumber || "",
    phone: freshState?.systemSettings?.phone || details.phone || "",
    email: (freshState?.systemSettings as any)?.email || (details as any)?.email || "", 
    address: freshState?.systemSettings?.address || details.address || "",
  },
});
    } catch (err) {
      console.warn("[App] applyTenantToState failed, using fallback for slug:", slug);
      document.title = `${slug} - منظومة MeDo ERP السحابية`;
      let cloudFallbackData = null;
      try {
        const { data: cloudData } = await supabase
          .from('tenant_states')
          .select('state_data')
          .eq('tenant_slug', slug)
          .maybeSingle();
        cloudFallbackData = cloudData?.state_data;
      } catch (_) {}

      const freshState = cloudFallbackData || loadERPState(slug) || resetERPStateToDefault();
      if (!freshState.journalEntries || freshState.journalEntries.length === 0) {
        setIsOnboardingOpen(true);
      }
      setErpState((prev) => ({
        ...(prev || {}),
        ...freshState,
        systemSettings: {
          ...(freshState?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
          companyNameAr: freshState?.systemSettings?.companyNameAr || slug,
        },
      }));
    }
  };

  // 1. قراءة tenantId أو token من URL عند التحميل
  const initTenant = async () => {
    const searchParams = new URLSearchParams(window.location.search);
    const tokenParam = searchParams.get("token");
    const tenantParam = searchParams.get("tenant") || searchParams.get("client") || searchParams.get("company");
    
    let resolvedTenant = tenantParam;
    
    // 🚨 التحقق من التوكن المشفر أولاً
    if (tokenParam) {
      resolvedTenant = await TenantIsolationService.getTenantByToken(tokenParam);
      if (!resolvedTenant) {
        console.warn("Invalid token. Redirecting to marketing site.");
        if (typeof window !== "undefined") {
          window.location.href = "/";
        }
        return;
      }
    }

    if (resolvedTenant) {
      const matched = findTenantById(resolvedTenant);
      const targetSlug = matched ? matched.id : resolvedTenant.toLowerCase().trim();
      const storedSlug = localStorage.getItem("medo_active_tenant_slug");
      const currentTenantRaw = localStorage.getItem("currentTenant");

      localStorage.setItem("medo_active_tenant_slug", targetSlug);
      TenantIsolationService.setActiveTenant(targetSlug);

      let isMismatch = storedSlug && storedSlug !== targetSlug;
      if (!isMismatch && currentTenantRaw) {
        try {
          const current = JSON.parse(currentTenantRaw);
          if (current.id !== targetSlug && current.slug !== targetSlug) {
            isMismatch = true;
          }
        } catch (e) {}
      }

      localStorage.removeItem("tenantName");
      localStorage.removeItem("companyName");
      localStorage.removeItem("mdo_print_header_ar");
      localStorage.removeItem("mdo_print_header_en");
      localStorage.removeItem("mdo_print_phone");
      localStorage.removeItem("mdo_print_tax_reg");

      if (isMismatch) {
        console.log(`[IsolationGuard] Tenant mismatch: active ${storedSlug} vs requested ${targetSlug}. Purging...`);
        localStorage.removeItem("currentSession");
        localStorage.removeItem("medo_erp_state_v1");
        localStorage.removeItem("medo_erp_current_user_v1");
        localStorage.removeItem("medo_original_manager_session");
        localStorage.removeItem("medo_erp_auth");
        try {
          sessionStorage.clear();
        } catch (e) {}
      }

      if (matched) {
        localStorage.setItem("currentTenant", JSON.stringify(matched));
      }

      void applyTenantToState(targetSlug);
    } else {
      // 🚨 لا يوجد توكن ولا tenant — التوجيه للموقع التسويقي فوراً
      console.warn("No valid token or tenant. Redirecting to marketing site.");
      if (typeof window !== "undefined") {
        window.location.href = "/";
      }
    }
  };

  void initTenant();

  // 2. الاستماع لأحداث التبديل
  const handleSwitch = (e: Event) => {
    const customEvent = e as CustomEvent;
    const slug = customEvent.detail?.tenantId || TenantIsolationService.getActiveTenant();
    if (slug) void applyTenantToState(slug);
  };

  const handleHydrated = (e: Event) => {
    const customEvent = e as CustomEvent;
    const slug = customEvent.detail?.tenantId || TenantIsolationService.getActiveTenant();
    if (slug) void applyTenantToState(slug);
  };

  const handleCleared = () => {
    document.title = "MeDo ERP - منظومة إدارة المنشآت السحابية السيادية";
  };

  window.addEventListener("tenant_switched", handleSwitch);
  window.addEventListener("tenant_hydrated", handleHydrated);
  window.addEventListener("tenant_cleared", handleCleared);

  return () => {
    window.removeEventListener("tenant_switched", handleSwitch);
    window.removeEventListener("tenant_hydrated", handleHydrated);
    window.removeEventListener("tenant_cleared", handleCleared);
  };
}, []);  // Sovereign Admin Security Engine States & Dedicated License Activation
  const [isAdminSessionUnlocked, setIsAdminSessionUnlocked] = useState<boolean>(() => {
    return AdminPortalSecurityService.isAdminSessionActive();
  });
  const [isWelcomeModalOpen, setIsWelcomeModalOpen] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("medo_first_login_welcome") !== "done";
    }
    return false;
  });
  const [showSplash, setShowSplash] = useState(true);
    
  const [isHybridPanelOpen, setIsHybridPanelOpen] = useState(false);
  
// ✅ ضع سطر الحالة الجديد هنا (بشكل مستقل قبل الـ useEffect)
const [enabledModules, setEnabledModules] = useState<Record<string, boolean>>({});

// 🛡️ جلب الوحدات المصرح بها لهذه المنشأة من Supabase
useEffect(() => {
  const fetchEnabledModules = async () => {
    try {
      const activeSlug = TenantIsolationService.getActiveTenant() || "medo-tech";
      const { data } = await supabase
        .from('tenant_modules')
        .select('module_key, is_enabled')
        .eq('tenant_slug', activeSlug);

      const modMap: Record<string, boolean> = {};
      if (data && data.length > 0) {
        data.forEach(m => { modMap[m.module_key] = m.is_enabled; });
      } else {
        modMap['ALL'] = true; 
      }
      setEnabledModules(modMap);
    } catch (err) {
      console.warn("Failed to fetch tenant modules:", err);
    }
  };
  void fetchEnabledModules();
}, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleResize = () => {
      if (window.innerWidth < 1280) {
        setSidebarCollapsed(true);
      } else {
        setSidebarCollapsed(false);
      }
    };
    window.addEventListener("resize", handleResize);
    handleResize(); // trigger initially

    const handleOpenSaas = () => {
      setActiveTab("SUBSCRIPTION_PLANS");
    };
    window.addEventListener("open_saas_platform", handleOpenSaas);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("open_saas_platform", handleOpenSaas);
    };
  }, []);
// دالة التحقق من صلاحية الوحدة
const isModuleEnabled = (tab: NavTab | "HOME_HUB"): boolean => {
  if (enabledModules['ALL']) return true;

  // ✅ إضافة استثناء صفحة الدفع لتجاوز حارس الوحدات
  if (tab === ("SUBSCRIPTION_BILLING" as any)) return true;

  const moduleMap: Partial<Record<NavTab | "HOME_HUB", string>> = {
    HUMAN_RESOURCES: "hr",
    FIXED_ASSETS: "assets",
    INVENTORY: "inventory",
    PURCHASES_RETURNS: "purchases",
    SALES_RETURNS: "sales",
    FINANCIAL_REPORTS: "reports",
    COST_CENTERS: "cost_centers",
    PARTNERS: "partners",
  };

  const moduleKey = moduleMap[tab];
  if (!moduleKey) return true;

  return enabledModules[moduleKey] === true;
};// 🛡️ حارس التوجيه التلقائي لمنع الدخول للوحدات غير المصرح بها
useEffect(() => {
  if (activeTab === ("SUBSCRIPTION_BILLING" as any)) return;
  if (isAuthenticated && !isModuleEnabled(activeTab)) {
    console.warn(`[Module Guard] Access denied to ${activeTab}`);
    setActiveTab("DASHBOARD");
  }
}, [activeTab, enabledModules, isAuthenticated]);
  /**
   * Central Authentication & Token Security Guard
   * Validates token authenticity, role matching, and isolates permissions before modules load
   */
  const checkAuthAccess = useCallback((): {
    isAuthenticated: boolean;
    user: ERPUser | null;
    role: "SYSTEM_ADMIN" | "ACCOUNTANT" | "DATA_ENTRY" | "AUDITOR" | "CASHIER" | null;
    initialTab: NavTab | "HOME_HUB";
  } => {
    const empFromUrl = TenantIsolationService.parseEmployeeFromUrl();
    if (!empFromUrl) {
      const savedSwitchedUserRaw = sessionStorage.getItem("medo_switched_user") || localStorage.getItem("medo_switched_user");
      const savedSwitchedTab = sessionStorage.getItem("medo_switched_tab") || localStorage.getItem("medo_switched_tab");
      
      if (savedSwitchedUserRaw && sessionStorage.getItem("medo_erp_auth") === "true") {
        try {
          const savedUser = JSON.parse(savedSwitchedUserRaw) as ERPUser;
          
          // Actually update React state to restore the switched role upon F5 reload/re-render!
          setIsAuthenticated(true);
          sessionStorage.setItem("medo_erp_auth", "true");
          
          if (savedSwitchedTab) {
            setActiveTab(savedSwitchedTab as NavTab);
          }
          
          if (erpState && erpState.currentUser?.role !== savedUser.role) {
            setErpState((prev) => prev ? ({
              ...prev,
              currentUser: savedUser,
            }) : null);
          }

          return {
            isAuthenticated: true,
            user: savedUser,
            role: savedUser.role as any,
            initialTab: (savedSwitchedTab as any) || activeTab,
          };
        } catch (e) {}
      }

      return {
        isAuthenticated: sessionStorage.getItem("medo_erp_auth") === "true",
        user: erpState?.currentUser || null,
        role: (erpState?.currentUser?.role as any) || null,
        initialTab: activeTab,
      };
    }

    const isTokenValid = TenantIsolationService.validateTokenForRole(empFromUrl.token, empFromUrl.role);
    if (!isTokenValid) {
      console.warn("⛔ checkAuthAccess: Invalid or mismatched Token for role:", empFromUrl);
      sessionStorage.removeItem("medo_erp_auth");
      localStorage.removeItem("medo_erp_admin_mode");
      setIsAuthenticated(false);
      setIsAdminSessionUnlocked(false);
      return {
        isAuthenticated: false,
        user: null,
        role: null,
        initialTab: "SALES_RETURNS",
      };
    }

    let mappedRole: "SYSTEM_ADMIN" | "ACCOUNTANT" | "DATA_ENTRY" | "AUDITOR" | "CASHIER" = "CASHIER";
    let startTab: NavTab = "SALES_RETURNS";

    if (empFromUrl.role === "MANAGER" || empFromUrl.role === "SYSTEM_ADMIN" || empFromUrl.role === "ADMIN") {
      mappedRole = "SYSTEM_ADMIN";
      startTab = "DASHBOARD";
    } else if (empFromUrl.role === "SALES" || empFromUrl.role === "CASHIER" || empFromUrl.role === "POS") {
      mappedRole = "CASHIER";
      startTab = "SALES_RETURNS";
    } else if (empFromUrl.role === "PURCHASER" || empFromUrl.role === "DATA_ENTRY" || empFromUrl.role === "PURCHASES") {
      mappedRole = "DATA_ENTRY";
      startTab = "PURCHASES_RETURNS";
    } else if (empFromUrl.role === "AUDITOR") {
      mappedRole = "AUDITOR";
      startTab = "FINANCIAL_REPORTS";
    } else if (empFromUrl.role === "ACCOUNTANT") {
      mappedRole = "ACCOUNTANT";
      startTab = "GENERAL_LEDGER";
    }

    const employeeUser: ERPUser = {
      id: `EMP-${empFromUrl.role}-${Date.now().toString().slice(-4)}`,
      name: empFromUrl.employeeName,
      role: mappedRole,
      branch: "الفرع الرئيسي - صنعاء",
      status: "ACTIVE",
      avatar: empFromUrl.role.slice(0, 2),
    };

    setIsAuthenticated(true);
    sessionStorage.setItem("medo_erp_auth", "true");
    setActiveTab(startTab);

    // Retrieve company metadata from active tenant
    const activeSlug = TenantIsolationService.getActiveTenant();
    const activeTenantDetails = TenantIsolationService.getActiveTenantDetails(activeSlug);

    setErpState((prev) => {
      const base = prev || loadERPState();
      return {
        ...base,
        currentUser: employeeUser,
        systemSettings: {
          ...(base?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
          companyNameAr: activeTenantDetails.nameAr,
          companyNameEn: activeTenantDetails.nameEn,
          commercialRegister: activeTenantDetails.commercialReg,
          taxNumber: activeTenantDetails.taxNumber,
          phone: activeTenantDetails.phone,
          address: activeTenantDetails.address,
        },
      };
    });

    // Role authorization isolation
    if (mappedRole === "SYSTEM_ADMIN") {
      setIsAdminSessionUnlocked(true);
      localStorage.setItem("medo_erp_admin_mode", "true");
      const mgrSession = {
        isManager: true,
        managerName: employeeUser.name || "أ. بدر عايض محمد (المدير العام)",
        tenantSlug: empFromUrl.tenantSlug || TenantIsolationService.resolveActiveTenant() || "binziyad",
        token: empFromUrl.token || "AUTH_MGR_AUTO",
        timestamp: Date.now()
      };
      sessionStorage.setItem("medo_original_manager_session", JSON.stringify(mgrSession));
      localStorage.setItem("medo_original_manager_session", JSON.stringify(mgrSession));
    } else {
      setIsAdminSessionUnlocked(false);
      localStorage.removeItem("medo_erp_admin_mode");
    }

    return {
      isAuthenticated: true,
      user: employeeUser,
      role: mappedRole,
      initialTab: startTab,
    };
  }, []);

  // Manager Original Session Tracking State
  const [hasOriginalManagerSession, setHasOriginalManagerSession] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return Boolean(
      sessionStorage.getItem("medo_original_manager_session") ||
      localStorage.getItem("medo_original_manager_session")
    );
  });

  useEffect(() => {
    const checkSession = () => {
      const sessionExists = Boolean(
        sessionStorage.getItem("medo_original_manager_session") ||
        localStorage.getItem("medo_original_manager_session")
      );
      setHasOriginalManagerSession(sessionExists);
    };
    checkSession();
    window.addEventListener("storage", checkSession);
    return () => window.removeEventListener("storage", checkSession);
  }, [erpState?.currentUser]);

const handleLogout = useCallback(() => {
  sessionStorage.removeItem("medo_erp_auth");
  // ... (باقي أوامر المسح) ...
  localStorage.removeItem("medo_original_manager_session");
  setIsLocked(true); // 👈 أضف هذا السطر لكي تظهر الشاشة الزرقاء فوراً
  setIsAuthenticated(false);
  setIsAdminSessionUnlocked(false);
  setHasOriginalManagerSession(false);    setErpState((prev) => prev ? ({
      ...prev,
      currentUser: {
        id: "GUEST",
        name: "زائر غير مسجل",
        role: "CASHIER",
        branch: "الفرع الرئيسي",
        status: "ACTIVE",
        avatar: "🚪",
      }
    }) : null);

    // ✅ التوجيه الإجباري للشاشة الزرقاء مع الحفاظ على اسم المنشأة
      // ✅ حفظ اسم المنشأة لكي تظهر في الشاشة الزرقاء
  const urlParams = new URLSearchParams(window.location.search);
  let tenant = urlParams.get("tenant") || localStorage.getItem("medo_active_tenant_slug");
  
  if (!tenant) {
    try {
      const currentTenantRaw = localStorage.getItem("currentTenant");
      if (currentTenantRaw) {
        const parsed = JSON.parse(currentTenantRaw);
        tenant = parsed.slug || parsed.id;
      }
    } catch(e) {}
  }

  if (tenant) {
    localStorage.setItem("medo_last_tenant", tenant);
  }

  soundService.playSound("ROYAL_BANK_CHIME");
  setTimeout(() => setRefreshSuccessMessage(null), 4000);
}, []);
  // Handler to Return Back to Manager Mode
  const handleSwitchBackToManager = useCallback(() => {
    const currentTenant = TenantIsolationService.resolveActiveTenant() || "binziyad";
    const tenantName = TenantIsolationService.getTenantName(currentTenant) || "بن زياد";
    console.log('🎯 Switching role to: MANAGER');
    console.log('📋 Current page / active tab:', activeTab);
    console.log('🏢 Tenant:', currentTenant, `(${tenantName})`);
    console.log('🎯 Redirecting to: DASHBOARD');

    setIsRoleSwitching(true);

    let mgrSessionRaw = sessionStorage.getItem("medo_original_manager_session") || localStorage.getItem("medo_original_manager_session");
    let mgrSession: any = null;
    if (mgrSessionRaw) {
      try { mgrSession = JSON.parse(mgrSessionRaw); } catch (e) {}
    }

    const managerUser: ERPUser = {
      id: "EMP-MANAGER-9999",
      name: mgrSession?.managerName || "أ. بدر عايض محمد (المدير العام)",
      role: "SYSTEM_ADMIN",
      branch: "الفرع الرئيسي - صنعاء",
      status: "ACTIVE",
      avatar: "👑",
    };

    setIsAdminSessionUnlocked(true);
    localStorage.setItem("medo_erp_admin_mode", "true");
    setIsAuthenticated(true);
    sessionStorage.setItem("medo_erp_auth", "true");

    // Clear switched role storage keys
    sessionStorage.removeItem("medo_switched_user");
    localStorage.removeItem("medo_switched_user");
    sessionStorage.removeItem("medo_switched_tab");
    localStorage.removeItem("medo_switched_tab");

    setErpState((prev) => prev ? ({
      ...prev,
      currentUser: managerUser,
    }) : null);

    setActiveTab("DASHBOARD");

    const tenant = mgrSession?.tenantSlug || currentTenant;
    const token = mgrSession?.token || "AUTH_MGR_AUTO";
    const newUrl = `${window.location.pathname}?tenant=${tenant}&role=MANAGER&token=${token}&path=/employee/manager`;
    window.history.pushState({}, "", newUrl);

    setRefreshSuccessMessage("👑 تم العودة بنجاح إلى وضع المدير العام واستعادة كامل الصلاحيات الإدارية والمالية!");
    soundService.playSound("ROYAL_BANK_CHIME");
    setTimeout(() => setRefreshSuccessMessage(null), 5000);
    setTimeout(() => setIsRoleSwitching(false), 200);
  }, [activeTab]);

  // Handler to Switch to Test Role safely
  const handleSwitchRole = useCallback((targetRole: "SYSTEM_ADMIN" | "MANAGER" | "ACCOUNTANT" | "PURCHASER" | "CASHIER" | "AUDITOR") => {
    if (targetRole === "SYSTEM_ADMIN" || targetRole === "MANAGER") {
      handleSwitchBackToManager();
      return;
    }

    const currentTenant = TenantIsolationService.resolveActiveTenant() || "binziyad";
    const tenantName = TenantIsolationService.getTenantName(currentTenant) || "بن زياد";
    console.log('🎯 Switching role to:', targetRole);
    console.log('📋 Current page / active tab:', activeTab);
    console.log('🏢 Tenant:', currentTenant, `(${tenantName})`);

    setIsRoleSwitching(true);

    if (erpState?.currentUser?.role === "SYSTEM_ADMIN" || erpState?.currentUser?.role === "ADMIN") {
      const mgrSession = {
        isManager: true,
        managerName: erpState.currentUser.name || "أ. بدر عايض محمد (المدير العام)",
        tenantSlug: currentTenant,
        token: "AUTH_MGR_AUTO",
        timestamp: Date.now()
      };
      sessionStorage.setItem("medo_original_manager_session", JSON.stringify(mgrSession));
      localStorage.setItem("medo_original_manager_session", JSON.stringify(mgrSession));
      setHasOriginalManagerSession(true);
    }

    let mappedRole: "SYSTEM_ADMIN" | "ACCOUNTANT" | "DATA_ENTRY" | "AUDITOR" | "CASHIER" = "CASHIER";
    let startTab: NavTab = "SALES_RETURNS";
    let empName = "أ. محمود صالح يحيى عايض (مسؤول المبيعات ونقاط البيع)";
    let roleTitleAr = "مسؤول المبيعات ونقاط البيع";

    if (targetRole === "CASHIER") {
      mappedRole = "CASHIER";
      startTab = "SALES_RETURNS";
      empName = "أ. محمود صالح يحيى عايض (مسؤول المبيعات ونقاط البيع)";
      roleTitleAr = "مسؤول المبيعات ونقاط البيع";
    } else if (targetRole === "ACCOUNTANT") {
      mappedRole = "ACCOUNTANT";
      startTab = "GENERAL_LEDGER";
      empName = "أ. محمد عبد الله العريقي (المحاسب المالي العام)";
      roleTitleAr = "المحاسب المالي العام";
    } else if (targetRole === "PURCHASER") {
      mappedRole = "DATA_ENTRY";
      startTab = "PURCHASES_RETURNS";
      empName = "أ. علي أحمد المخلافي (مسؤول المشتريات والمخازن)";
      roleTitleAr = "مسؤول المشتريات والمخازن";
    } else if (targetRole === "AUDITOR") {
      mappedRole = "AUDITOR";
      startTab = "FINANCIAL_REPORTS";
      empName = "أ. سامي عبد الرحمن الحكيمي (المراجع والمدقق المالي)";
      roleTitleAr = "المراجع والمدقق المالي";
    }

    console.log('🎯 Redirecting to:', startTab);

    const newEmpUser: ERPUser = {
      id: `EMP-${targetRole}-${Date.now().toString().slice(-4)}`,
      name: empName,
      role: mappedRole,
      branch: "الفرع الرئيسي - صنعاء",
      status: "ACTIVE",
      avatar: targetRole.slice(0, 2),
    };

    setIsAdminSessionUnlocked(false);
    localStorage.removeItem("medo_erp_admin_mode");

    // Save switched role in storage to survive page reloads and iframe proxy stripping!
    sessionStorage.setItem("medo_switched_user", JSON.stringify(newEmpUser));
    localStorage.setItem("medo_switched_user", JSON.stringify(newEmpUser));
    sessionStorage.setItem("medo_switched_tab", startTab);
    localStorage.setItem("medo_switched_tab", startTab);

    setErpState((prev) => prev ? ({
      ...prev,
      currentUser: newEmpUser,
    }) : null);

    setActiveTab(startTab);

    const newUrl = `${window.location.pathname}?tenant=${currentTenant}&role=${targetRole}&token=AUTH_${targetRole}_AUTO&path=/employee/${targetRole.toLowerCase()}`;
    window.history.pushState({}, "", newUrl);
    
    setRefreshSuccessMessage(`🔄 تم التبديل التجريبي الفوري والآمن إلى دور (${roleTitleAr}). يمكنك العودة لوضع المدير العام في أي وقت!`);
    soundService.playSound("SUCCESS_CHIME");
    setTimeout(() => setRefreshSuccessMessage(null), 5000);
    setTimeout(() => setIsRoleSwitching(false), 200);
  }, [erpState?.currentUser, handleSwitchBackToManager, activeTab]);

  // 🔄 Role Change & Tenant Sync Observer
  useEffect(() => {
    const currentRole = erpState?.currentUser?.role || "SYSTEM_ADMIN";
    const currentTenant = TenantIsolationService.resolveActiveTenant() || "binziyad";
    const tenantName = TenantIsolationService.getTenantName(currentTenant) || "بن زياد";
    
    console.log(`🔄 Role changed to: ${currentRole} (${getRoleLabel(currentRole)})`);
    console.log(`🏢 Tenant: ${currentTenant} (${tenantName})`);
    console.log(`📋 Current View Tab: ${activeTab}`);
  }, [erpState?.currentUser?.role]);

  // 🛡️ Auto-route Guard when role changes
  useEffect(() => {
    const role = erpState?.currentUser?.role;
    if (!role) return;

    if (!TenantIsolationService.isTabAllowedForRole(role, activeTab)) {
      const defaultTabs: Record<string, NavTab> = {
        SYSTEM_ADMIN: "DASHBOARD",
        ADMIN: "DASHBOARD",
        MANAGER: "DASHBOARD",
        ACCOUNTANT: "GENERAL_LEDGER",
        CASHIER: "SALES_RETURNS",
        DATA_ENTRY: "PURCHASES_RETURNS",
        PURCHASER: "PURCHASES_RETURNS",
        AUDITOR: "FINANCIAL_REPORTS",
      };
      const fallbackTab = defaultTabs[role] || "DASHBOARD";
      console.log(`🛡️ [Role Guard] activeTab (${activeTab}) not allowed for role (${role}). Redirecting to: ${fallbackTab}`);
      setActiveTab(fallbackTab);
    }
  }, [erpState?.currentUser?.role, activeTab]);

  // ⚡ Priority #1: Central Auth & Token Access Verification Hook (Executes before module load)
  useEffect(() => {
    const authResult = checkAuthAccess();
    if (authResult.isAuthenticated && authResult.user) {
      setRefreshSuccessMessage(`🔒 تم التحقق الأمني من الـ Token والصلاحية (${authResult.user.name}) - الوحدة المصرح بها: ${authResult.initialTab}`);
      setTimeout(() => setRefreshSuccessMessage(null), 4000);
    }
  }, [checkAuthAccess]);
const isMasterAdminActive = Boolean(IS_ADMIN_ENV || isAdminSessionUnlocked);
  const handleGlobalRefresh = () => {
    setIsRefreshingData(true);
    soundService.playSound("SUCCESS_CHIME");

    setTimeout(async () => {
      try {
        const loaded = await repository.loadState();
        const urlSlug = TenantIsolationService.getTenantIdFromUrl();
        const storedSlug = localStorage.getItem("medo_active_tenant_slug");
        const targetSlug = urlSlug || storedSlug || TenantIsolationService.getActiveTenant() || "medo-tech";
        const activeTenantDetails = await TenantIsolationService.getActiveTenantDetailsAsync(targetSlug);

        const base = loaded || loadERPState(targetSlug);
        const resolvedState: ERPState = {
  ...base,
  systemSettings: {
    ...(base?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
    companyNameAr: base?.systemSettings?.companyNameAr || activeTenantDetails.nameAr || "المنشأة",
    companyNameEn: base?.systemSettings?.companyNameEn || activeTenantDetails.nameEn || "",
    commercialRegister: base?.systemSettings?.commercialRegister || activeTenantDetails.commercialReg || "",
    taxNumber: base?.systemSettings?.taxNumber || activeTenantDetails.taxNumber || "",
    phone: base?.systemSettings?.phone || activeTenantDetails.phone || "",
    email: (base?.systemSettings as any)?.email || (activeTenantDetails as any).email || "",
    address: base?.systemSettings?.address || activeTenantDetails.address || "",
  },
};

        updateStateWithRecalculatedGL(resolvedState);
        setIsRefreshingData(false);
        setRefreshSuccessMessage("✨ تم تحديث ومزامنة كافة الوحدات المحاسبية والمستودعات وإلغاء القيود المعلقة وحل التعليقات بنجاح!");
        setTimeout(() => setRefreshSuccessMessage(null), 4500);
      } catch (err) {
        const targetSlug = TenantIsolationService.getActiveTenant() || "medo-tech";
        const fresh = loadERPState(targetSlug);
        updateStateWithRecalculatedGL(fresh);
        setIsRefreshingData(false);
        setRefreshSuccessMessage("✨ تم تحديث ومزامنة كافة الوحدات المحاسبية بنجاح!");
        setTimeout(() => setRefreshSuccessMessage(null), 4000);
      }
    }, 600);
  };

  const erpStateRef = useRef<ERPState | null>(erpState);
  erpStateRef.current = erpState;

  useEffect(() => {
    const active = ThemeManager.getActiveTheme();
    ThemeManager.applyTheme(active, false);
    setIsDarkMode(active.mode !== "light");
    setHighContrast(ThemeManager.isHighContrast());

    // ✅ استخدم loadAndApply بدلاً من sync
    const loadAndApply = async () => {
      try {
        const loaded = await repository.loadState();
        
        // الحصول على slug من URL أو localStorage
        const urlSlug = TenantIsolationService.getTenantIdFromUrl();
        const storedSlug = localStorage.getItem("medo_active_tenant_slug");
        const targetSlug = urlSlug || storedSlug || "medo-tech";

        // ✅ استخدم النسخة async التي تقرأ من KV
        const activeTenantDetails = await TenantIsolationService.getActiveTenantDetailsAsync(targetSlug);

        // ☁️ جلب العملاء من Supabase
let cloudCustomers: any[] = [];
try {
  const { data: custData, error: custError } = await supabase
    .from('customers')
    .select('*')
    .eq('tenant_slug', targetSlug);
    
  if (!custError && custData && custData.length > 0) {
    cloudCustomers = custData.map((c: any) => ({
      id: c.id,
      code: c.code || c.id,
      nameAr: c.name || "عميل بدون اسم",
      nameEn: c.name_en || "",
      phone: c.phone || "",
      email: c.email || "",
      address: c.address || "",
      taxNumber: c.tax_number || "",
      creditLimit: c.credit_limit || 0,
      openingBalance: c.opening_balance || 0,
      currentBalance: c.balance || 0,
      currency: c.currency || 'YER_SANAA',
      status: c.status || 'ACTIVE',
    }));
  }
} catch (e) {
  console.warn('[Cloud] Failed to fetch customers:', e);
}
// ☁️ جلب الفواتير من Supabase
let cloudInvoices: any[] = [];
try {
  const { data: invData } = await supabase
    .from('invoices')
    .select('*')
    .eq('tenant_slug', targetSlug);
  if (invData && invData.length > 0) {
    cloudInvoices = invData.map((i: any) => ({
      id: i.id,
      invoiceNumber: i.invoice_number,
      type: i.invoice_type,
      date: i.invoice_date,
      customerId: i.customer_id,
      customerName: i.customer_name,
      vendorId: i.vendor_id,
      vendorName: i.vendor_name,
      currency: i.currency,
      exchangeRate: i.exchange_rate,
      totalAmount: i.total_amount,
      paidAmount: i.paid_amount || 0,
      remainingAmount: i.remaining_amount || 0,
      paymentAccountId: i.payment_account_id,
      notes: i.notes,
    }));
  }
} catch (e) { console.warn('Cloud invoices fetch failed'); }

// ☁️ جلب السندات من Supabase
let cloudVouchers: any[] = [];
try {
  const { data: vchData } = await supabase
    .from('vouchers')
    .select('*')
    .eq('tenant_slug', targetSlug);
  if (vchData && vchData.length > 0) {
    cloudVouchers = vchData.map((v: any) => ({
      id: v.id,
      voucherNumber: v.voucher_number,
      type: v.voucher_type,
      date: v.voucher_date,
      amount: v.amount,
      currency: v.currency,
      exchangeRate: v.exchange_rate,
      beneficiaryOrPayer: v.beneficiary_or_payer,
      sourceAccountId: v.source_account_id,
      destinationAccountId: v.destination_account_id,
      notes: v.notes,
      createdByName: v.created_by,
    }));
  }
} catch (e) { console.warn('Cloud vouchers fetch failed'); }
const base = loaded || loadERPState(targetSlug);
const resolvedState: ERPState = {
  ...base,
  customers: Array.from(new Map([...(base.customers || []), ...cloudCustomers].map(c => [c.id, c])).values()),
invoices: Array.from(new Map([...(base.invoices || []), ...cloudInvoices].map(i => [i.id, i])).values()),
vouchers: Array.from(new Map([...(base.vouchers || []), ...cloudVouchers].map(v => [v.id, v])).values()),  systemSettings: {
    ...(base?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
    companyNameAr: activeTenantDetails.nameAr,
    companyNameEn: activeTenantDetails.nameEn,
    commercialRegister: activeTenantDetails.commercialReg,
    taxNumber: activeTenantDetails.taxNumber,
    phone: activeTenantDetails.phone,
    address: activeTenantDetails.address,
  },
};

        // Ensure scheduled backup is fully active by default
        if (resolvedState && (!resolvedState.systemSettings?.scheduledBackup || resolvedState.systemSettings.scheduledBackup.enabled === false)) {
          const activeBackupSettings = {
            ...(resolvedState.systemSettings?.scheduledBackup || {
              frequency: "EVERY_12_HOURS" as const,
              scheduledTime: "02:00",
              autoEncrypt: true,
              encryptionKey: "MeDo-SAP-EncKey-9F2kL8xA3p",
              uploadToCloud: true,
              cloudStoragePath: "cloud_backups",
              keepMaxBackups: 15,
              lastBackupStatus: "SUCCESS" as const,
              lastBackupMessage: "تم تفعيل النسخ الاحتياطي التلقائي المتعدد بنجاح",
            }),
            enabled: true,
            nextScheduledAt: new Date(Date.now() + 3600000 * 6).toISOString(),
          };
          const updatedState: ERPState = {
            ...resolvedState,
            systemSettings: {
              ...(resolvedState?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
              scheduledBackup: activeBackupSettings,
            },
          };
          setErpState(updatedState);
          repository.saveState(updatedState);
        } else {
          setErpState(resolvedState);
        }
      } catch (err) {
        console.error("[App] loadAndApply failed:", err);
      }
    };

    void loadAndApply();

  // 🔐 التحقق الصارم من جلسة Supabase الحقيقية وفرض الشاشة الزرقاء للروابط المنفصلة
  const sessionSafetyTimer = setTimeout(() => {
    setAuthLoading(false);
  }, 3000);

  const checkSupabaseSession = async () => {
    try {
      const searchParams = new URLSearchParams(window.location.search);
      const tenantParam = searchParams.get("tenant") || searchParams.get("client") || searchParams.get("company");
      const tokenParam = searchParams.get("token");
      let resolvedTenant = tenantParam;

      if (tokenParam) {
        resolvedTenant = await TenantIsolationService.getTenantByToken(tokenParam);
        if (!resolvedTenant) {
          alert("رابط الدخول غير صالح أو منتهي الصلاحية.");
          window.location.href = "/";
          return;
        }
        TenantIsolationService.setActiveTenant(resolvedTenant);
      }

      if (resolvedTenant) {
        try {
          await Promise.race([
            supabase.auth.signOut(),
            new Promise((resolve) => setTimeout(resolve, 1500))
          ]);
        } catch (e) {
          console.warn("Sign out timeout/error:", e);
        }
        sessionStorage.removeItem("medo_erp_auth");
        setIsAuthenticated(false);
        setAuthLoading(false);
        return;
      }

      const sessionPromise = supabase.auth.getSession();
      const fallbackPromise = new Promise<{ data: { session: null } }>((resolve) =>
        setTimeout(() => resolve({ data: { session: null } }), 2800)
      );
      const { data: { session } } = await Promise.race([sessionPromise, fallbackPromise]);

      if (session) {
        setIsAuthenticated(true);
        sessionStorage.setItem("medo_erp_auth", "true");
      } else {
        setIsAuthenticated(false);
        sessionStorage.removeItem("medo_erp_auth");
      }
    } catch (err) {
      console.warn("[App] Supabase session check error:", err);
      setIsAuthenticated(false);
    } finally {
      clearTimeout(sessionSafetyTimer);
      setAuthLoading(false);
    }
  };
  void checkSupabaseSession();

  const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
    if (session?.user) {
      setIsAuthenticated(true);
      sessionStorage.setItem("medo_erp_auth", "true");
      trackEvent('login', { method: 'supabase' });
    } else {
      setIsAuthenticated(false);
      sessionStorage.removeItem("medo_erp_auth");
    }
    setAuthLoading(false);
  });

  // ✅ إضافة دالة التنظيف
  return () => {
    clearTimeout(sessionSafetyTimer);
    subscription.unsubscribe();
  };
}, []);  
  // Role-Based Tab Guard & Auto-Redirect
  useEffect(() => {
    // 🚨 استثناء صفحة الاشتراكات من حماية الوحدات
    if (activeTab === ("SUBSCRIPTION_BILLING" as any)) {
      return;
    }

    const role = erpState?.currentUser?.role;
    if (role === "CASHIER") {
      const allowedSalesTabs: (NavTab | "HOME_HUB")[] = [
        "SALES_RETURNS",
        "CUSTOMERS_AR",
        "INVENTORY",
        "CASH_AND_BANK",
        "USER_MANUAL",
        "MEDO_BROCHURE",
        "AI_ASSISTANT",
        "COLLABORATION",
      ];
      if (!allowedSalesTabs.includes(activeTab)) {
        setActiveTab("SALES_RETURNS");
      }
    } else if (role === "DATA_ENTRY") {
      const allowedProcurementTabs: (NavTab | "HOME_HUB")[] = [
        "PURCHASES_RETURNS",
        "VENDORS_AP",
        "INVENTORY",
        "VOUCHERS",
        "USER_MANUAL",
        "MEDO_BROCHURE",
        "AI_ASSISTANT",
        "COLLABORATION",
      ];
      if (!allowedProcurementTabs.includes(activeTab)) {
        setActiveTab("PURCHASES_RETURNS");
      }
    } else if (role === "AUDITOR") {
      const allowedAuditorTabs: (NavTab | "HOME_HUB")[] = [
        "DASHBOARD",
        "FINANCIAL_REPORTS",
        "GENERAL_LEDGER",
        "JOURNAL_ENTRIES",
        "CHART_OF_ACCOUNTS",
        "CASH_FLOW",
        "FIXED_ASSETS",
        "COST_CENTERS",
        "CUSTOMERS_AR",
        "VENDORS_AP",
        "INVENTORY",
        "CASH_AND_BANK",
        "USER_MANUAL",
        "MEDO_BROCHURE",
        "AI_ASSISTANT",
        "COLLABORATION",
      ];
      if (!allowedAuditorTabs.includes(activeTab)) {
        setActiveTab("FINANCIAL_REPORTS");
      }
    }
  }, [erpState?.currentUser?.role, activeTab]);

  // Background Scheduled Backup Engine Initialization (Always active & reactive)
  useEffect(() => {
    if (erpState) {
      const backupEngine = ScheduledBackupEngine.getInstance();
      backupEngine.startBackgroundScheduler(
        () => erpStateRef.current || erpState,
        (updatedSettings) => {
          setErpState((prev) => (prev ? { ...prev, systemSettings: updatedSettings } : prev));
        }
      );
      return () => {
        backupEngine.stopBackgroundScheduler();
      };
    }
  }, [
    erpState?.systemSettings?.scheduledBackup?.enabled,
    erpState?.systemSettings?.scheduledBackup?.frequency,
    erpState?.systemSettings?.scheduledBackup?.scheduledTime,
  ]);

  // Global Keyboard Shortcut for Smart Search (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsGlobalSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Toggle High Contrast
  const handleToggleHighContrast = () => {
    const newTheme = ThemeManager.toggleHighContrast();
    const isHC = ThemeManager.isHighContrast();
    setHighContrast(isHC);
    setIsDarkMode(newTheme.mode !== "light");
  };

  // Toggle Light/Dark Mode
  const handleToggleDarkMode = () => {
    const newTheme = ThemeManager.toggleDarkLightMode();
    setIsDarkMode(newTheme.mode !== "light");
  };

  // Document Print Modal
  const [printDocType, setPrintDocType] = useState<"JOURNAL" | "RECEIPT" | "PAYMENT" | "INVOICE" | null>(null);
  const [printDocData, setPrintDocData] = useState<any>(null);

  // Document Share Modal (WhatsApp / SMS)
  const [shareData, setShareData] = useState<ShareData | null>(null);

  const handleOpenShareDoc = (data: ShareData) => {
    setShareData(data);
  };

  // Auto-persist state changes with debounce to prevent UI freezing and rate-limiting
  useEffect(() => {
    if (!erpState) return;
    const timer = setTimeout(async () => {
      try {
        saveERPState(erpState); // local backup
        LocalSyncEngine.getInstance().saveSnapshot(erpState); // encrypted local snapshot
        repository.saveState(erpState); // postgres sync

        // ☁️ حفظ سحابي في Supabase
        const activeSlug = TenantIsolationService.getActiveTenant();
        if (activeSlug) {
          await supabase.from('tenant_states').upsert(
            {
              tenant_slug: activeSlug,
              state_data: erpState,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'tenant_slug' }
          );
        }
      } catch (err) {
        console.error("Persistence error:", err);
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [erpState]);

  // Recalculate GL balances when transactions change
  const updateStateWithRecalculatedGL = (newState: Partial<ERPState> | ((prev: ERPState) => Partial<ERPState>)) => {
    setErpState((prev) => {
      const safePrev = prev || ({} as ERPState);
      const partial = typeof newState === "function" ? newState(safePrev) : newState;
      const merged: ERPState = { ...safePrev, ...partial };
      const updatedAccounts = recalculateAllAccountBalances(
        merged.accounts || [],
        merged.journalEntries || [],
        merged.currencies || []
      );
      return { ...merged, accounts: updatedAccounts };
    });
  };

  // --- Handlers ---

  // Operation execution guard
  const checkAndRegisterTrialOperation = (_actionName: string): boolean => {
    return true;
  };

  // Add Account to COA
  const handleAddAccount = (newAcc: Account) => {
    if (!checkAndRegisterTrialOperation("إضافة حساب بدليل الحسابات")) return;
    const updated = [...erpState.accounts, newAcc];
    updateStateWithRecalculatedGL({ accounts: updated });
    LocalSyncEngine.getInstance().addToOutbox("ACCOUNT", newAcc.id, "CREATE", newAcc);
    CentralAuditLogService.getInstance().logAccountAction(
      newAcc.code,
      newAcc.nameAr,
      "CREATE",
      erpState?.currentUser,
      undefined,
      `تم إضافة حساب جديد في شجرة الحسابات: ${newAcc.nameAr} (${newAcc.code}) بطبيعة ${newAcc.nature === "DEBIT" ? "مدين" : "دائن"}`
    );
  };

  // Save Journal Entry
  const handleSaveJournalEntry = (entry: JournalEntry) => {
    if (!checkAndRegisterTrialOperation("ترحيل قيد يومية محاسبي")) return;
    const updatedEntries = [entry, ...erpState.journalEntries.filter((e) => e.id !== entry.id)];
    updateStateWithRecalculatedGL({ journalEntries: updatedEntries });
    LocalSyncEngine.getInstance().addToOutbox("JOURNAL_ENTRY", entry.id, "CREATE", entry);
    CentralAuditLogService.getInstance().recordLog({
      entityType: "JOURNAL_ENTRY",
      entityId: entry.entryNumber,
      entityName: `قيد محاسبي #${entry.entryNumber}`,
      action: "POST",
      amount: entry.totalDebit,
      currency: entry.currency,
      summary: entry.description || `ترحيل قيد يومية محاسبي رقم #${entry.entryNumber}`,
      user: erpState?.currentUser,
      severity: entry.totalDebit > 1000000 ? "NOTICE" : "INFO",
    });

    // Audio & WhatsApp Instant Alert for large transaction
    const threshold = soundService.getConfig().largeTxThreshold;
    if (entry.totalDebit >= threshold || entry.status === "DRAFT") {
      soundService.notifyLargeFinancialTransaction(
        "قيد يومية عام",
        entry.totalDebit,
        entry.currency,
        entry.entryNumber,
        entry.description,
        erpState.currentUser?.name || "مدير النظام",
        entry.status === "DRAFT"
      );
    }
  };

  // Post Journal Entry
  const handlePostJournalEntry = (entryId: string) => {
    let postedEntry: JournalEntry | undefined;
    const updatedEntries = erpState.journalEntries.map((e) => {
      if (e.id === entryId) {
        postedEntry = {
          ...e,
          status: "POSTED" as const,
          approvedBy: "د. طارق المنصوري",
          approvedAt: new Date().toISOString().slice(0, 10),
        };
        return postedEntry;
      }
      return e;
    });
    updateStateWithRecalculatedGL({ journalEntries: updatedEntries });
    LocalSyncEngine.getInstance().addToOutbox("JOURNAL_ENTRY", entryId, "UPDATE", { id: entryId, status: "POSTED" });

    if (postedEntry && postedEntry.totalDebit >= soundService.getConfig().largeTxThreshold) {
      soundService.notifyLargeFinancialTransaction(
        "اعتماد قيد يومية",
        postedEntry.totalDebit,
        postedEntry.currency,
        postedEntry.entryNumber,
        postedEntry.description,
        erpState.currentUser?.name || "مدير النظام",
        false
      );
    }
  };

  // Save Voucher (Receipt / Payment) and auto-generate corresponding Journal Entry
  const handleSaveVoucher = (voucher: Voucher) => {
    const isReceipt = voucher.type === "RECEIPT";
    if (!checkAndRegisterTrialOperation(isReceipt ? "إنشاء سند قبض مالي" : "إنشاء سند صرف مالي")) return;
    const jvNumber = `JV-${voucher.voucherNumber}`;

    // Trigger Audio & WhatsApp alert if amount is large
    if (voucher.amount >= soundService.getConfig().largeTxThreshold) {
      soundService.notifyLargeFinancialTransaction(
        isReceipt ? "سند قبض نقدي/بنكي" : "سند صرف نقدي/بنكي",
        voucher.amount,
        voucher.currency,
        voucher.voucherNumber,
        voucher.notes,
        erpState.currentUser?.name || "أمين الصندوق",
        false
      );
    }

    // Create balanced GL journal lines
    const debitAccId = isReceipt ? voucher.sourceAccountId : voucher.destinationAccountId;
    const creditAccId = isReceipt ? voucher.destinationAccountId : voucher.sourceAccountId;

    const debitAcc = erpState.accounts.find((a) => a.id === debitAccId) || erpState.accounts[0];
    const creditAcc = erpState.accounts.find((a) => a.id === creditAccId) || erpState.accounts[1];

    const autoEntry: JournalEntry = {
      id: `je-auto-${voucher.id}`,
      entryNumber: jvNumber,
      date: voucher.date,
      period: voucher.date.slice(0, 7),
      type: isReceipt ? "RECEIPT" : "PAYMENT",
      reference: voucher.voucherNumber,
      description: voucher.notes,
      status: "POSTED",
      currency: voucher.currency,
      totalDebit: voucher.amount,
      totalCredit: voucher.amount,
      lines: [
        {
          id: `l-deb-${Date.now()}`,
          accountId: debitAcc.id,
          accountCode: debitAcc.code,
          accountNameAr: debitAcc.nameAr,
          debit: voucher.amount,
          credit: 0,
          currency: voucher.currency,
          exchangeRate: voucher.exchangeRate,
          memo: voucher.notes,
        },
        {
          id: `l-crd-${Date.now()}`,
          accountId: creditAcc.id,
          accountCode: creditAcc.code,
          accountNameAr: creditAcc.nameAr,
          debit: 0,
          credit: voucher.amount,
          currency: voucher.currency,
          exchangeRate: voucher.exchangeRate,
          memo: voucher.notes,
        },
      ],
      createdBy: voucher.createdByName,
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
      approvedBy: "د. طارق المنصوري",
      approvedAt: voucher.date,
    };

    // Also update bank/vault balance directly if matching
    const updatedVaults = erpState.cashVaults.map((v) => {
      if (v.glAccountId === voucher.sourceAccountId) {
        return {
          ...v,
          currentBalance: isReceipt ? v.currentBalance + voucher.amount : v.currentBalance - voucher.amount,
        };
      }
      return v;
    });

    const updatedBanks = erpState.bankAccounts.map((b) => {
      if (b.glAccountId === voucher.sourceAccountId) {
        return {
          ...b,
          currentBalance: isReceipt ? b.currentBalance + voucher.amount : b.currentBalance - voucher.amount,
        };
      }
      return b;
    });

    // Update customer / vendor balance if applicable
    const updatedCustomers = erpState.customers.map((c) => {
      if (c.nameAr === voucher.beneficiaryOrPayer && isReceipt) {
        return { ...c, currentBalance: Math.max(0, c.currentBalance - voucher.amount) };
      }
      return c;
    });
      // 🟢 ربط سند القبض بالفاتورة المحددة
    let updatedInvoices = erpState.invoices;
     const targetInvoiceId = (voucher as any).invoiceId; 

    if (isReceipt && targetInvoiceId) {
    updatedInvoices = erpState.invoices.map((inv) => {
    if (inv.id === targetInvoiceId) {
      const newPaid = (inv.paidAmount || 0) + voucher.amount;
      const newRemaining = Math.max(0, inv.totalAmount - newPaid);
      return {
        ...inv,
        paidAmount: newPaid,
        remainingAmount: newRemaining,
        status: newRemaining === 0 ? "PAID" : "PARTIALLY_PAID",
      };
    }
    return inv;
  });
}
    const updatedVendors = erpState.vendors.map((v) => {
      if (v.nameAr === voucher.beneficiaryOrPayer && !isReceipt) {
        return { ...v, currentBalance: Math.max(0, v.currentBalance - voucher.amount) };
      }
      return v;
    });

    const updatedVouchers = [voucher, ...erpState.vouchers.filter((v) => v.id !== voucher.id)];
    const updatedEntries = [autoEntry, ...erpState.journalEntries];

    updateStateWithRecalculatedGL({
      vouchers: updatedVouchers,
      journalEntries: updatedEntries,
      cashVaults: updatedVaults,
      bankAccounts: updatedBanks,
      customers: updatedCustomers,
      vendors: updatedVendors,
      invoices: updatedInvoices,
    });
    LocalSyncEngine.getInstance().addToOutbox("VOUCHER", voucher.id, "CREATE", voucher);
    CentralAuditLogService.getInstance().logVoucherAction(
      voucher.voucherNumber,
      voucher.type,
      voucher.beneficiaryOrPayer,
      "CREATE",
      voucher.amount,
      voucher.currency,
      erpState?.currentUser,
      `تم إصدار ${isReceipt ? "سند قبض" : "سند صرف"} رقم #${voucher.voucherNumber} بمبلغ ${voucher.amount.toLocaleString()} ${voucher.currency} لصالح (${voucher.beneficiaryOrPayer})`
    );
      trackEvent('voucher_created', { type: voucher.type, amount: voucher.amount });

     // ☁️ الحفظ في Supabase
  const urlParams = new URLSearchParams(window.location.search);
  const activeSlug = urlParams.get("tenant") || TenantIsolationService.resolveActiveTenant() || TenantIsolationService.getActiveTenant() || localStorage.getItem("medo_active_tenant_slug");  if (activeSlug) {
    supabase.from('vouchers').insert({
      tenant_slug: activeSlug,
      voucher_number: voucher.voucherNumber,
      voucher_type: voucher.type,
      voucher_date: voucher.date,
      amount: voucher.amount,
      currency: voucher.currency,
      exchange_rate: voucher.exchangeRate || 1,
      beneficiary_or_payer: voucher.beneficiaryOrPayer,
      source_account_id: voucher.sourceAccountId,
      destination_account_id: voucher.destinationAccountId,
      notes: voucher.notes || null,
      created_by: voucher.createdByName || null,
      journal_entry_id: `je-auto-${voucher.id}`, 
    }).then(({ error }) => {
      if (error) console.error('Supabase voucher insert error:', error);
      else console.log('✅ Voucher saved to Supabase:', voucher.voucherNumber);
      // 🟢 تحديث الفاتورة في Supabase (إذا تم ربط السند بفاتورة)
  if (isReceipt && targetInvoiceId) {
  const targetInvoice = erpState.invoices.find(inv => inv.id === targetInvoiceId);
  if (targetInvoice) {
    const newPaid = (targetInvoice.paidAmount || 0) + voucher.amount;
    const newRemaining = Math.max(0, targetInvoice.totalAmount - newPaid);
    
    supabase.from('invoices')
      .update({ 
        paid_amount: newPaid, 
        remaining_amount: newRemaining 
      })
      .eq('id', targetInvoiceId)
      .then(({ error }) => {
        if (error) console.error('Supabase invoice update error:', error);
        else console.log('✅ Invoice updated in Supabase:', targetInvoiceId);
      });
  }
}
    });
  }
};

  const handleAddCustomer = (customerOrCustomers: Customer | Customer[]) => {
  if (!checkAndRegisterTrialOperation("إضافة عميل جديد")) return;
  
  const newCustomers = Array.isArray(customerOrCustomers) 
    ? customerOrCustomers 
    : [customerOrCustomers];

  updateStateWithRecalculatedGL((prev) => {
    return {
      customers: [...(prev.customers || []), ...newCustomers],
    };
  });

  // ☁️ الحفظ في Supabase
  const activeSlug = TenantIsolationService.getActiveTenant();
  if (activeSlug) {
    newCustomers.forEach((cust) => {
      supabase.from('customers').insert({
        tenant_slug: activeSlug,
        code: cust.code || cust.id || `CUST-${Date.now()}`,
        name: cust.nameAr,
        name_en: cust.nameEn || null,
        phone: cust.phone || null,
        email: cust.email || null,
        address: cust.address || null,
        tax_number: cust.taxNumber || null,
        credit_limit: cust.creditLimit || 0,
        opening_balance: cust.openingBalance || 0,
        balance: cust.currentBalance || 0,
        currency: cust.currency || 'YER_SANAA',
        status: cust.status || 'ACTIVE',
      }).then(({ error }) => {
        if (error) console.error('Supabase customer insert error:', error);
      });
    });
  }
};

  const handleAddVendor = (vendorOrVendors: Vendor | Vendor[]) => {
    if (!checkAndRegisterTrialOperation("إضافة مورد جديد")) return;
    
    updateStateWithRecalculatedGL((prev) => {
      const newVendors = Array.isArray(vendorOrVendors) 
        ? vendorOrVendors 
        : [vendorOrVendors];
        
      return {
        vendors: [...(prev.vendors || []), ...newVendors],
      };
    });
  };

  // Update Exchange Accounts & Transactions
  const handleUpdateExchangeAccounts = (accounts: ExchangeAccount[]) => {
    updateStateWithRecalculatedGL({ exchangeAccounts: accounts });
    saveERPState({ exchangeAccounts: accounts });
    LocalSyncEngine.getInstance().addToOutbox("EXCHANGE_ACCOUNT", "batch", "UPDATE", accounts);
  };

  const handleUpdateExchangeTransactions = (transactions: ExchangeTransaction[]) => {
    updateStateWithRecalculatedGL({ exchangeTransactions: transactions });
    saveERPState({ exchangeTransactions: transactions });
    LocalSyncEngine.getInstance().addToOutbox("EXCHANGE_TRANSACTION", "batch", "UPDATE", transactions);
  };

  // Save Invoice (Sales, Sales Returns, Purchases, Purchase Returns)
  const handleSaveInvoice = (invoice: Invoice) => {
    const isSales = invoice.type === "SALES";
    const isSalesReturn = invoice.type === "SALES_RETURN";
    const isPurchase = invoice.type === "PURCHASE";
    const isPurchaseReturn = invoice.type === "PURCHASE_RETURN";

    if (!checkAndRegisterTrialOperation(`إصدار فاتورة ${isSales ? "مبيعات" : isPurchase ? "مشتريات" : "مرتجع"}`)) return;

    const jvNumber = `JV-${invoice.invoiceNumber}`;
    const paid = invoice.paidAmount || 0;
    const remaining = invoice.remainingAmount !== undefined ? invoice.remainingAmount : (invoice.totalAmount - paid);

    let desc = "";
    if (isSales) desc = `فاتورة مبيعات رقم ${invoice.invoiceNumber} للعميل ${invoice.customerName || invoice.partyName || "عميل عام"}`;
    else if (isSalesReturn) desc = `مرتجع مبيعات رقم ${invoice.invoiceNumber} للعميل ${invoice.customerName || invoice.partyName || "عميل عام"}`;
    else if (isPurchase) desc = `فاتورة مشتريات رقم ${invoice.invoiceNumber} من المورد ${invoice.vendorName || invoice.partyName || "مورد عام"}`;
    else if (isPurchaseReturn) desc = `مرتجع مشتريات رقم ${invoice.invoiceNumber} للمورد ${invoice.vendorName || invoice.partyName || "مورد عام"}`;

    // Create balanced invoice entry lines
    let entryLines: any[] = [];

    if (isSales) {
      // Debit: Receivables (AR) or Cash/Vault/Wallet + Credit: Sales Revenue
      if (paid > 0 && remaining > 0) {
        entryLines = [
          {
            id: `l-deb-cash-${Date.now()}`,
            accountId: invoice.paymentAccountId || "110101",
            accountCode: "110101",
            accountNameAr: `النقدية / المحافظ - ${invoice.walletName || "نقد"}`,
            debit: paid,
            credit: 0,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
          {
            id: `l-deb-ar-${Date.now() + 1}`,
            accountId: "110301",
            accountCode: "110301",
            accountNameAr: "العملاء والمدينون التجاريون (الذمة المتبقية)",
            debit: remaining,
            credit: 0,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
          {
            id: `l-crd-rev-${Date.now() + 2}`,
            accountId: "4101",
            accountCode: "4101",
            accountNameAr: "إيرادات المبيعات والخدمات",
            debit: 0,
            credit: invoice.totalAmount,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
        ];
      } else if (paid > 0 && remaining <= 0) {
        entryLines = [
          {
            id: `l-deb-cash-${Date.now()}`,
            accountId: invoice.paymentAccountId || "110101",
            accountCode: "110101",
            accountNameAr: `النقدية والمحافظ - ${invoice.walletName || "نقد"}`,
            debit: invoice.totalAmount,
            credit: 0,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
          {
            id: `l-crd-rev-${Date.now() + 1}`,
            accountId: "4101",
            accountCode: "4101",
            accountNameAr: "إيرادات المبيعات والخدمات",
            debit: 0,
            credit: invoice.totalAmount,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
        ];
      } else {
        entryLines = [
          {
            id: `l-deb-ar-${Date.now()}`,
            accountId: "110301",
            accountCode: "110301",
            accountNameAr: "العملاء والمدينون التجاريون",
            debit: invoice.totalAmount,
            credit: 0,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
          {
            id: `l-crd-rev-${Date.now() + 1}`,
            accountId: "4101",
            accountCode: "4101",
            accountNameAr: "إيرادات المبيعات والخدمات",
            debit: 0,
            credit: invoice.totalAmount,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
        ];
      }
    } else if (isSalesReturn) {
      // Debit: Sales Returns / Allowances (410102) + Credit: Cash refunded or AR reduced
      entryLines = [
        {
          id: `l-deb-ret-${Date.now()}`,
          accountId: "410102",
          accountCode: "410102",
          accountNameAr: "مردودات ومسموحات المبيعات",
          debit: invoice.totalAmount,
          credit: 0,
          currency: invoice.currency,
          exchangeRate: invoice.exchangeRate || 1,
        },
        {
          id: `l-crd-party-${Date.now() + 1}`,
          accountId: paid > 0 ? (invoice.paymentAccountId || "110101") : "110301",
          accountCode: paid > 0 ? "110101" : "110301",
          accountNameAr: paid > 0 ? "الصندوق / المحفظة المستردة" : "العملاء والمدينون التجاريون",
          debit: 0,
          credit: invoice.totalAmount,
          currency: invoice.currency,
          exchangeRate: invoice.exchangeRate || 1,
        },
      ];
    } else if (isPurchase) {
      // Debit: Inventory / Cost of Goods + Credit: AP or Cash
      if (paid > 0 && remaining > 0) {
        entryLines = [
          {
            id: `l-deb-cogs-${Date.now()}`,
            accountId: "5101",
            accountCode: "5101",
            accountNameAr: "تكلفة المبيعات والبضاعة المشتراة",
            debit: invoice.totalAmount,
            credit: 0,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
          {
            id: `l-crd-cash-${Date.now() + 1}`,
            accountId: invoice.paymentAccountId || "110101",
            accountCode: "110101",
            accountNameAr: `النقدية / المحافظ المسددة - ${invoice.walletName || "نقد"}`,
            debit: 0,
            credit: paid,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
          {
            id: `l-crd-ap-${Date.now() + 2}`,
            accountId: "210101",
            accountCode: "210101",
            accountNameAr: "الموردون والدائنون التجاريون (المتبقي)",
            debit: 0,
            credit: remaining,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
        ];
      } else {
        entryLines = [
          {
            id: `l-deb-cogs-${Date.now()}`,
            accountId: "5101",
            accountCode: "5101",
            accountNameAr: "تكلفة المبيعات والبضاعة المشتراة",
            debit: invoice.totalAmount,
            credit: 0,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
          {
            id: `l-crd-ap-${Date.now() + 1}`,
            accountId: paid > 0 ? (invoice.paymentAccountId || "110101") : "210101",
            accountCode: paid > 0 ? "110101" : "210101",
            accountNameAr: paid > 0 ? "الصندوق / البنك المسدد منه" : "الموردون والدائنون التجاريون",
            debit: 0,
            credit: invoice.totalAmount,
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate || 1,
          },
        ];
      }
    } else {
      // PURCHASE_RETURN
      entryLines = [
        {
          id: `l-deb-party-${Date.now()}`,
          accountId: paid > 0 ? (invoice.paymentAccountId || "110101") : "210101",
          accountCode: paid > 0 ? "110101" : "210101",
          accountNameAr: paid > 0 ? "الصندوق / المحفظة المستلمة" : "الموردون والدائنون التجاريون",
          debit: invoice.totalAmount,
          credit: 0,
          currency: invoice.currency,
          exchangeRate: invoice.exchangeRate || 1,
        },
        {
          id: `l-crd-ret-${Date.now() + 1}`,
          accountId: "5101",
          accountCode: "5101",
          accountNameAr: "مردودات ومسموحات المشتريات",
          debit: 0,
          credit: invoice.totalAmount,
          currency: invoice.currency,
          exchangeRate: invoice.exchangeRate || 1,
        },
      ];
    }

    const autoEntry: JournalEntry = {
      id: `je-inv-${invoice.id}`,
      entryNumber: jvNumber,
      date: invoice.date,
      period: invoice.date.slice(0, 7),
      type: isSalesReturn || isPurchaseReturn ? "ADJUSTMENT" : "STANDARD",
      reference: invoice.invoiceNumber,
      description: desc,
      status: "POSTED",
      currency: invoice.currency,
      totalDebit: invoice.totalAmount,
      totalCredit: invoice.totalAmount,
      lines: entryLines,
      createdBy: "أ. محمد عبد الرقيب",
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
      approvedBy: "د. طارق المنصوري",
      approvedAt: invoice.date,
    };

    // Update customer / vendor current balance
    const custId = invoice.customerId || invoice.partyId;
    const vendId = invoice.vendorId || invoice.partyId;

    const updatedCustomers = erpState.customers.map((c) => {
      if (c.id === custId) {
        if (isSales) return { ...c, currentBalance: c.currentBalance + remaining };
        if (isSalesReturn) return { ...c, currentBalance: Math.max(0, c.currentBalance - invoice.totalAmount) };
      }
      return c;
    });

    const updatedVendors = erpState.vendors.map((v) => {
      if (v.id === vendId) {
        if (isPurchase) return { ...v, currentBalance: v.currentBalance + remaining };
        if (isPurchaseReturn) return { ...v, currentBalance: Math.max(0, v.currentBalance - invoice.totalAmount) };
      }
      return v;
    });

    // Update vaults or banks if paid immediately
    const updatedVaults = erpState.cashVaults.map((vault) => {
      if (vault.id === invoice.paymentAccountId || vault.glAccountId === invoice.paymentAccountId) {
        if (isSales) return { ...vault, currentBalance: vault.currentBalance + paid };
        if (isSalesReturn) return { ...vault, currentBalance: Math.max(0, vault.currentBalance - paid) };
        if (isPurchase) return { ...vault, currentBalance: Math.max(0, vault.currentBalance - paid) };
        if (isPurchaseReturn) return { ...vault, currentBalance: vault.currentBalance + paid };
      }
      return vault;
    });

    const updatedBanks = erpState.bankAccounts.map((bank) => {
      if (bank.id === invoice.paymentAccountId || bank.glAccountId === invoice.paymentAccountId) {
        if (isSales) return { ...bank, currentBalance: bank.currentBalance + paid };
        if (isSalesReturn) return { ...bank, currentBalance: Math.max(0, bank.currentBalance - paid) };
        if (isPurchase) return { ...bank, currentBalance: Math.max(0, bank.currentBalance - paid) };
        if (isPurchaseReturn) return { ...bank, currentBalance: bank.currentBalance + paid };
      }
      return bank;
    });

    // Update inventory levels and prices if items are linked
    const updatedInventoryItems = (erpState.inventoryItems || []).map((invItem) => {
      const matchedInvoiceItem = invoice.items.find(
        (i) => i.inventoryItemId === invItem.id || (i.description && i.description.trim() === invItem.nameAr.trim())
      );
      if (matchedInvoiceItem) {
        if (isPurchase) {
          const newQty = invItem.quantityOnHand + matchedInvoiceItem.quantity;
          const newPurchasePrice = matchedInvoiceItem.unitPrice || invItem.purchasePrice || invItem.costPrice;
          // Weighted Average Cost (WAC)
          const currentTotalCost = invItem.quantityOnHand * (invItem.costPrice || newPurchasePrice);
          const incomingTotalCost = matchedInvoiceItem.quantity * newPurchasePrice;
          const weightedCost = newQty > 0 ? (currentTotalCost + incomingTotalCost) / newQty : newPurchasePrice;

          return {
            ...invItem,
            quantityOnHand: newQty,
            purchasePrice: newPurchasePrice,
            costPrice: Math.round(weightedCost),
          };
        } else if (isPurchaseReturn) {
          return {
            ...invItem,
            quantityOnHand: Math.max(0, invItem.quantityOnHand - matchedInvoiceItem.quantity),
          };
        } else if (isSales) {
          return {
            ...invItem,
            quantityOnHand: Math.max(0, invItem.quantityOnHand - matchedInvoiceItem.quantity),
            totalSalesQty: (invItem.totalSalesQty || 0) + matchedInvoiceItem.quantity,
            lastSellingPrice: matchedInvoiceItem.unitPrice || invItem.lastSellingPrice || invItem.sellingPrice,
          };
        } else if (isSalesReturn) {
          return {
            ...invItem,
            quantityOnHand: invItem.quantityOnHand + matchedInvoiceItem.quantity,
            totalReturnsQty: (invItem.totalReturnsQty || 0) + matchedInvoiceItem.quantity,
          };
        }
      }
      return invItem;
    });

    const updatedInvoices = [invoice, ...erpState.invoices.filter((i) => i.id !== invoice.id)];
    const updatedBills = isPurchase || isPurchaseReturn
      ? [invoice, ...(erpState.bills || []).filter((b) => b.id !== invoice.id)]
      : (erpState.bills || []);
    const updatedEntries = [autoEntry, ...erpState.journalEntries];

    updateStateWithRecalculatedGL({
      invoices: updatedInvoices,
      bills: updatedBills,
      journalEntries: updatedEntries,
      customers: updatedCustomers,
      vendors: updatedVendors,
      cashVaults: updatedVaults,
      bankAccounts: updatedBanks,
      inventoryItems: updatedInventoryItems,
    });
    LocalSyncEngine.getInstance().addToOutbox("INVOICE", invoice.id, "CREATE", invoice);
    CentralAuditLogService.getInstance().logInvoiceAction(
      invoice.invoiceNumber,
      invoice.customerName || invoice.vendorName || invoice.partyName || "عميل عام",
      "CREATE",
      invoice.totalAmount,
      invoice.currency,
      erpState?.currentUser,
      desc
    );
        trackEvent('invoice_created', { type: invoice.type, total: invoice.totalAmount });

  // ☁️ الحفظ في Supabase
  const urlParams = new URLSearchParams(window.location.search);
  const activeSlug = urlParams.get("tenant") || TenantIsolationService.resolveActiveTenant() || TenantIsolationService.getActiveTenant() || localStorage.getItem("medo_active_tenant_slug");

  if (!activeSlug) {
    alert("❌ خطأ: لم يتم التعرف على المنشأة. يرجى تحديث الصفحة أو الدخول من الرابط الصحيح.");
    return;
  }

  supabase.from('invoices').insert({
    tenant_slug: activeSlug,
    invoice_number: invoice.invoiceNumber,
    invoice_type: invoice.type,
    invoice_date: invoice.date,
    customer_id: (invoice.customerId && invoice.customerId.length > 20) ? invoice.customerId : null,
    customer_name: invoice.customerName || invoice.partyName || null,
    vendor_id: (invoice.vendorId && invoice.vendorId.length > 20) ? invoice.vendorId : null,
    vendor_name: invoice.vendorName || null,
    currency: invoice.currency,
    exchange_rate: invoice.exchangeRate || 1,
    subtotal: invoice.subtotal || invoice.totalAmount,
    discount: invoice.discountAmount ?? invoice.discountTotal ?? 0,
    tax: invoice.taxAmount ?? invoice.taxTotal ?? 0,
    total_amount: invoice.totalAmount,
    paid_amount: invoice.paidAmount || 0,
    remaining_amount: invoice.remainingAmount || 0,
    payment_account_id: invoice.paymentAccountId || null,
    notes: invoice.notes || null,
    journal_entry_id: `je-inv-${invoice.id}`, 
  }).then(({ error }) => {
    if (error) {
      console.error('❌ Supabase invoice insert error:', error);
      alert(`❌ فشل حفظ الفاتورة في السحابة: ${error.message}`);
    } else {
      console.log('✅ Invoice saved to Supabase:', invoice.invoiceNumber);
      alert(`✅ تم حفظ الفاتورة ${invoice.invoiceNumber} في السحابة بنجاح`);
    }
  });
};
  // Transfer funds between vaults and banks
  const handleTransferFunds = (data: {
    fromType: "VAULT" | "BANK";
    fromId: string;
    toType: "VAULT" | "BANK";
    toId: string;
    amount: number;
    currency: CurrencyCode;
    notes: string;
  }) => {
    let fromAccId = "110101";
    let toAccId = "110201";

    const updatedVaults = erpState.cashVaults.map((v) => {
      if (data.fromType === "VAULT" && v.id === data.fromId) {
        fromAccId = v.glAccountId;
        return { ...v, currentBalance: v.currentBalance - data.amount };
      }
      if (data.toType === "VAULT" && v.id === data.toId) {
        toAccId = v.glAccountId;
        return { ...v, currentBalance: v.currentBalance + data.amount };
      }
      return v;
    });

    const updatedBanks = erpState.bankAccounts.map((b) => {
      if (data.fromType === "BANK" && b.id === data.fromId) {
        fromAccId = b.glAccountId;
        return { ...b, currentBalance: b.currentBalance - data.amount };
      }
      if (data.toType === "BANK" && b.id === data.toId) {
        toAccId = b.glAccountId;
        return { ...b, currentBalance: b.currentBalance + data.amount };
      }
      return b;
    });

    const fromAcc = erpState.accounts.find((a) => a.id === fromAccId) || erpState.accounts[0];
    const toAcc = erpState.accounts.find((a) => a.id === toAccId) || erpState.accounts[1];

    const trfEntry: JournalEntry = {
      id: `je-trf-${Date.now()}`,
      entryNumber: `JV-TRF-${(erpState.journalEntries.length + 1).toString().padStart(4, "0")}`,
      date: new Date().toISOString().slice(0, 10),
      period: new Date().toISOString().slice(0, 7),
      type: "STANDARD",
      description: data.notes,
      status: "POSTED",
      currency: data.currency,
      totalDebit: data.amount,
      totalCredit: data.amount,
      lines: [
        {
          id: `l-deb-${Date.now()}`,
          accountId: toAcc.id,
          accountCode: toAcc.code,
          accountNameAr: toAcc.nameAr,
          debit: data.amount,
          credit: 0,
          currency: data.currency,
          exchangeRate: 1,
        },
        {
          id: `l-crd-${Date.now()}`,
          accountId: fromAcc.id,
          accountCode: fromAcc.code,
          accountNameAr: fromAcc.nameAr,
          debit: 0,
          credit: data.amount,
          currency: data.currency,
          exchangeRate: 1,
        },
      ],
      createdBy: "أ. محمد عبد الرقيب",
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
      approvedBy: "د. طارق المنصوري",
      approvedAt: new Date().toISOString().slice(0, 10),
    };

    updateStateWithRecalculatedGL({
      cashVaults: updatedVaults,
      bankAccounts: updatedBanks,
      journalEntries: [trfEntry, ...erpState.journalEntries],
    });
  };

  // Add Cost Center & Fixed Asset
  const handleUpdatePartnersState = (data: {
    partners?: Partner[];
    partnerContributions?: PartnerContribution[];
    profitDistributions?: ProfitDistribution[];
    partnerWithdrawals?: PartnerWithdrawal[];
    journalEntries?: JournalEntry[];
  }) => {
    updateStateWithRecalculatedGL(data);
  };

  const handleAddCostCenter = (cc: CostCenter) => {
    updateStateWithRecalculatedGL({ costCenters: [...erpState.costCenters, cc] });
  };

  const handleAddFixedAsset = (asset: FixedAsset) => {
    if (!checkAndRegisterTrialOperation("تسجيل أصل ثابت جديد")) return;
    updateStateWithRecalculatedGL({ fixedAssets: [...erpState.fixedAssets, asset] });
  };

  const handleUpdateFixedAsset = (updatedAsset: FixedAsset) => {
    const updated = erpState.fixedAssets.map((a) => (a.id === updatedAsset.id ? updatedAsset : a));
    updateStateWithRecalculatedGL({ fixedAssets: updated });
  };

  const handleDeleteFixedAsset = (assetId: string) => {
    const updated = erpState.fixedAssets.filter((a) => a.id !== assetId);
    updateStateWithRecalculatedGL({ fixedAssets: updated });
  };

  const handleTransferFixedAsset = (
    assetId: string,
    toCostCenterId: string,
    toCostCenterName: string,
    reason: string
  ) => {
    const asset = erpState.fixedAssets.find((a) => a.id === assetId);
    if (!asset) return;

    const transferRecord: AssetTransferRecord = {
      id: `tr-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      fromCostCenterId: asset.costCenterId || "",
      fromCostCenterName: asset.costCenterName || "المركز السابق",
      toCostCenterId,
      toCostCenterName,
      transferredBy: erpState.currentUser?.name || "د. طارق المنصوري",
      reason,
    };

    const updated = erpState.fixedAssets.map((a) => {
      if (a.id === assetId) {
        return {
          ...a,
          costCenterId: toCostCenterId,
          costCenterName: toCostCenterName,
          transferRecords: [...(a.transferRecords || []), transferRecord],
        };
      }
      return a;
    });

    updateStateWithRecalculatedGL({ fixedAssets: updated });
  };

  const handleAddAssetMaintenance = (assetId: string, record: AssetMaintenanceRecord) => {
    const updated = erpState.fixedAssets.map((a) => {
      if (a.id === assetId) {
        return {
          ...a,
          maintenanceRecords: [...(a.maintenanceRecords || []), record],
        };
      }
      return a;
    });
    updateStateWithRecalculatedGL({ fixedAssets: updated });
  };

  const handleDisposeFixedAsset = (
    assetId: string,
    saleAmount: number,
    disposalDate: string,
    notes: string
  ) => {
    const asset = erpState.fixedAssets.find((a) => a.id === assetId);
    if (!asset) return;

    const currentBookVal =
      asset.bookValue ||
      (asset.purchaseCost || asset.cost || 0) - (asset.accumulatedDepreciation || 0);
    const gainOrLoss = saleAmount - currentBookVal;

    const jvNumber = `JV-DISP-${(erpState.journalEntries.length + 1).toString().padStart(4, "0")}`;
    const dispLines = [
      {
        id: `l-deb-acc-${Date.now()}`,
        accountId: asset.accumulatedDepGlAccount || "1209",
        accountCode: asset.accumulatedDepGlAccount || "1209",
        accountNameAr: `إقفال مجمع إهلاك - ${asset.nameAr || asset.name}`,
        debit: asset.accumulatedDepreciation || 0,
        credit: 0,
        currency: asset.currency,
        exchangeRate: 1,
      },
      ...(saleAmount > 0
        ? [
            {
              id: `l-deb-cash-${Date.now() + 1}`,
              accountId: "110101",
              accountCode: "110101",
              accountNameAr: "الصندوق الرئيسي / محصلات بيع الأصل",
              debit: saleAmount,
              credit: 0,
              currency: asset.currency,
              exchangeRate: 1,
            },
          ]
        : []),
      ...(gainOrLoss < 0
        ? [
            {
              id: `l-deb-loss-${Date.now() + 2}`,
              accountId: "5204",
              accountCode: "5204",
              accountNameAr: "خسائر استبعاد وتخريد أصول ثابتة",
              debit: Math.abs(gainOrLoss),
              credit: 0,
              currency: asset.currency,
              exchangeRate: 1,
            },
          ]
        : []),
      ...(gainOrLoss > 0
        ? [
            {
              id: `l-crd-gain-${Date.now() + 3}`,
              accountId: "4201",
              accountCode: "4201",
              accountNameAr: "أرباح فروق تقييم أسعار الصرف",
              debit: 0,
              credit: gainOrLoss,
              currency: asset.currency,
              exchangeRate: 1,
            },
          ]
        : []),
      {
        id: `l-crd-asset-${Date.now() + 4}`,
        accountId: asset.assetGlAccount || "1202",
        accountCode: asset.assetGlAccount || "1202",
        accountNameAr: `استبعاد التكلفة التاريخية - ${asset.nameAr || asset.name}`,
        debit: 0,
        credit: asset.purchaseCost || asset.cost || 0,
        currency: asset.currency,
        exchangeRate: 1,
      },
    ];

    const totalDeb = dispLines.reduce((s, l) => s + (l.debit || 0), 0);
    const totalCrd = dispLines.reduce((s, l) => s + (l.credit || 0), 0);

    const disposalEntry: JournalEntry = {
      id: `je-disp-${Date.now()}`,
      entryNumber: jvNumber,
      date: disposalDate,
      period: disposalDate.slice(0, 7),
      type: "ADJUSTMENT",
      reference: asset.code || asset.assetCode,
      description: `استبعاد وتكهين الأصل: ${asset.nameAr || asset.name} | ${notes}`,
      status: "POSTED",
      currency: asset.currency,
      totalDebit: totalDeb,
      totalCredit: totalCrd,
      lines: dispLines,
      createdBy: "أ. محمد عبد الرقيب",
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
      approvedBy: "د. طارق المنصوري",
      approvedAt: disposalDate,
    };

    const updated = erpState.fixedAssets.map((a) => {
      if (a.id === assetId) {
        return {
          ...a,
          status: "DISPOSED" as const,
          bookValue: 0,
        };
      }
      return a;
    });

    updateStateWithRecalculatedGL({
      fixedAssets: updated,
      journalEntries: [disposalEntry, ...erpState.journalEntries],
    });
  };

  // Run Periodic Depreciation Auto Entry (IAS 16)
  const handleRunDepreciation = (
    period: "MONTHLY" | "QUARTERLY" | "ANNUAL" = "MONTHLY",
    customDate?: string
  ) => {
    if (erpState.fixedAssets.length === 0) return;

    const multiplier = period === "MONTHLY" ? 1 : period === "QUARTERLY" ? 3 : 12;
    const periodLabel = period === "MONTHLY" ? "الشهري" : period === "QUARTERLY" ? "الربع سنوي" : "السنوي";
    const runDate = customDate
      ? customDate.length === 7
        ? `${customDate}-28`
        : customDate
      : new Date().toISOString().slice(0, 10);
    const periodStr = runDate.slice(0, 7);

    let totalDepAmount = 0;
    const lines: any[] = [];

    erpState.fixedAssets
      .filter((a) => a.status === "ACTIVE" && (a.bookValue === undefined || a.bookValue > (a.salvageValue || 0)))
      .forEach((asset, idx) => {
        const annualDep = asset.annualDepreciation || 0;
        const currentBook =
          asset.bookValue ??
          ((asset.purchaseCost || asset.cost || 0) - (asset.accumulatedDepreciation || 0));
        const salvage = asset.salvageValue || 0;
        const maxDeprec = Math.max(0, currentBook - salvage);
        const depAmt = Math.min(maxDeprec, (annualDep / 12) * multiplier);

        if (depAmt > 0) {
          totalDepAmount += depAmt;

          // Debit Line (Expense by Cost Center)
          lines.push({
            id: `l-deb-${asset.id}-${Date.now()}-${idx}`,
            accountId: asset.depExpenseGlAccount || "5204",
            accountCode: asset.depExpenseGlAccount || "5204",
            accountNameAr: `مصروف إهلاك: ${asset.nameAr || asset.name} [${asset.costCenterName || (erpState?.systemSettings?.companyNameAr || TenantIsolationService.getActiveTenantDetails()?.nameAr || "المركز الرئيسي")}]`,
            debit: depAmt,
            credit: 0,
            currency: asset.currency || "YER_SANAA",
            exchangeRate: 1,
          });

          // Credit Line (Accumulated Depreciation)
          lines.push({
            id: `l-crd-${asset.id}-${Date.now()}-${idx}`,
            accountId: asset.accumulatedDepGlAccount || "1209",
            accountCode: asset.accumulatedDepGlAccount || "1209",
            accountNameAr: `مجمع إهلاك: ${asset.nameAr || asset.name}`,
            debit: 0,
            credit: depAmt,
            currency: asset.currency || "YER_SANAA",
            exchangeRate: 1,
          });
        }
      });

    if (totalDepAmount === 0) {
      alert("جميع الأصول مستهلكة بالكامل أو لا يوجد قسط إهلاك مستحق لهذه الفترة.");
      return;
    }

    const jvNumber = `JV-DEP-${(erpState.journalEntries.length + 1).toString().padStart(4, "0")}`;

    const depEntry: JournalEntry = {
      id: `je-dep-${Date.now()}`,
      entryNumber: jvNumber,
      date: runDate,
      period: periodStr,
      type: "DEPRECIATION",
      description: `قيد إهلاك الأصول الثابتة ${periodLabel} الدوري لـ (${erpState?.systemSettings?.companyNameAr || TenantIsolationService.getActiveTenantDetails()?.nameAr || "المنشأة المعتمدة"}) وفق المعيار IAS 16`,
      status: "POSTED",
      currency: "YER_SANAA",
      totalDebit: totalDepAmount,
      totalCredit: totalDepAmount,
      lines: lines,
      createdBy: "أ. محمد عبد الرقيب",
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
      approvedBy: "د. طارق المنصوري",
      approvedAt: runDate,
    };

    const updatedAssets = erpState.fixedAssets.map((asset) => {
      if (asset.status !== "ACTIVE") return asset;
      const annualDep = asset.annualDepreciation || 0;
      const currentBook =
        asset.bookValue ??
        ((asset.purchaseCost || asset.cost || 0) - (asset.accumulatedDepreciation || 0));
      const salvage = asset.salvageValue || 0;
      const maxDeprec = Math.max(0, currentBook - salvage);
      const depAmt = Math.min(maxDeprec, (annualDep / 12) * multiplier);

      if (depAmt <= 0) return asset;

      return {
        ...asset,
        accumulatedDepreciation: (asset.accumulatedDepreciation || 0) + depAmt,
        bookValue: Math.max(salvage, currentBook - depAmt),
        lastDepreciationDate: runDate,
      };
    });

    updateStateWithRecalculatedGL({
      journalEntries: [depEntry, ...erpState.journalEntries],
      fixedAssets: updatedAssets,
    });

    alert(
      `تم احتساب وترحيل قيد إهلاك الفترة بنجاح (${jvNumber}) بمبلغ ${totalDepAmount.toLocaleString()} ر.ي`
    );
  };

// Update Exchange Rate
const handleUpdateExchangeRate = (currencyCode: CurrencyCode, newRateToUSD: number) => {
  const updatedCurrencies = erpState.currencies.map((c) => {
    if (c.code === currencyCode) {
      return {
        ...c,
        exchangeRateToUSD: newRateToUSD,
        lastUpdated: new Date().toISOString().slice(0, 10),
      };
    }
    return c;
  });
  updateStateWithRecalculatedGL({ currencies: updatedCurrencies });
};

   const handleUpdateSystemSettings = (newSettings: SystemSettings) => {
  // 1. تحديث الاسم العربي في الذاكرة المحلية
  if (newSettings?.companyNameAr?.trim()) {
    const cleanName = newSettings.companyNameAr.trim();
    localStorage.setItem("medo_active_tenant_name", cleanName);
  }

  // 2. تحديث الحالة العامة
  updateStateWithRecalculatedGL((prev) => ({
    systemSettings: {
      ...(prev?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
      ...newSettings,
    },
  }));

  // 3. الحفظ المحلي
  try {
    const currentState = erpStateRef.current || erpState;
    saveERPState({
      ...currentState,
      systemSettings: {
        ...(currentState?.systemSettings || DEFAULT_SYSTEM_SETTINGS),
        ...newSettings,
      }
    });
  } catch (err) {
    console.error("[Settings] Persistence error:", err);
  }
}; // 👈 هذا القوس الأخير ضروري جداً
 
    const handleExecuteForexRevaluation = () => {
    const revalAmount = 1850000;
    const revalEntry: JournalEntry = {
      id: `je-reval-${Date.now()}`,
      entryNumber: `JV-FX-${(erpState.journalEntries.length + 1).toString().padStart(4, "0")}`,
      date: new Date().toISOString().slice(0, 10),
      period: new Date().toISOString().slice(0, 7),
      type: "REVALUATION",
      description: `قيد إعادة تقييم أرصدة العملات الأجنبية (FAGL_FC_VAL - IAS 21)`,
      status: "POSTED",
      currency: "YER_SANAA",
      totalDebit: revalAmount,
      totalCredit: revalAmount,
      lines: [
        {
          id: `l-deb-${Date.now()}`,
          accountId: "110202",
          accountCode: "110202",
          accountNameAr: "بنك التضامن الإسلامي - دولار",
          debit: revalAmount,
          credit: 0,
          currency: "YER_SANAA",
          exchangeRate: 1,
        },
        {
          id: `l-crd-${Date.now()}`,
          accountId: "4201",
          accountCode: "4201",
          accountNameAr: "أرباح فروق تقييم أسعار الصرف",
          debit: 0,
          credit: revalAmount,
          currency: "YER_SANAA",
          exchangeRate: 1,
        },
      ],
      createdBy: "أ. محمد عبد الرقيب",
      createdAt: new Date().toISOString().replace("T", " ").slice(0, 16),
      approvedBy: "د. طارق المنصوري",
      approvedAt: new Date().toISOString().slice(0, 10),
    };

    updateStateWithRecalculatedGL({
      journalEntries: [revalEntry, ...erpState.journalEntries],
    });
    alert(`تم تنفيذ إعادة التقييم وترحيل قيد فروق العملة بمبلغ ${revalAmount.toLocaleString()} ر.ي`);
  };

  // Print Document Trigger
  const handleOpenPrintDoc = (docType: "JOURNAL" | "RECEIPT" | "PAYMENT" | "INVOICE", data: any) => {
    setPrintDocType(docType);
    setPrintDocData(data);
  };

  // Quick action from header
  const handleQuickAction = (actionType: "JOURNAL" | "RECEIPT" | "PAYMENT" | "INVOICE") => {
    if (actionType === "JOURNAL") setActiveTab("JOURNAL_ENTRIES");
    if (actionType === "RECEIPT" || actionType === "PAYMENT") setActiveTab("VOUCHERS");
    if (actionType === "INVOICE") setActiveTab("SALES_RETURNS");
  };

  // Reset demo
  const handleResetData = () => {
    if (confirm("هل أنت متأكد من رغبتك في إعادة تعيين كافة البيانات إلى الحالة الافتراضية؟")) {
      const reset = resetERPStateToDefault();
      setErpState(reset);
    }
  };

  const handleExportData = () => {
    exportERPDataAsJSON(erpState);
  };

  const handleImportData = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (file) {
        const imported = await importERPDataFromJSON(file);
        if (imported) setErpState(imported);
      }
    };
    input.click();
  };

 
  const handleUpdateCurrenciesList = (newCurrencies: CurrencyInfo[]) => {
    updateStateWithRecalculatedGL({ currencies: newCurrencies });
  };

  const handleSwitchUser = (user: ERPUser) => {
    updateStateWithRecalculatedGL({ currentUser: user });
  };

  const handleAddInventoryItem = (newItem: InventoryItem) => {
    if (!checkAndRegisterTrialOperation("إضافة صنف مخزني جديد")) return;
    const updated = [newItem, ...(erpState.inventoryItems || [])];
    updateStateWithRecalculatedGL({ inventoryItems: updated });
    LocalSyncEngine.getInstance().addToOutbox("INVENTORY_ITEM", newItem.id, "CREATE", newItem);
    trackEvent('new_item', { category: newItem.category });
  };

  const handleUpdateInventoryItem = (updatedItem: InventoryItem) => {
    const updated = (erpState.inventoryItems || []).map((item) =>
      item.id === updatedItem.id ? updatedItem : item
    );
    updateStateWithRecalculatedGL({ inventoryItems: updated });
    LocalSyncEngine.getInstance().addToOutbox("INVENTORY_ITEM", updatedItem.id, "UPDATE", updatedItem);
  };

  const handleDeleteInventoryItem = (id: string) => {
    const updated = (erpState.inventoryItems || []).filter((item) => item.id !== id);
    updateStateWithRecalculatedGL({ inventoryItems: updated });
    LocalSyncEngine.getInstance().addToOutbox("INVENTORY_ITEM", id, "DELETE", { id });
  };

  const handleBulkDeleteInventoryItems = (ids: string[]) => {
    const idSet = new Set(ids);
    const updated = (erpState.inventoryItems || []).filter((item) => !idSet.has(item.id));
    updateStateWithRecalculatedGL({ inventoryItems: updated });
    ids.forEach((id) => {
      LocalSyncEngine.getInstance().addToOutbox("INVENTORY_ITEM", id, "DELETE", { id });
    });
  };

  const handleClearAllInventoryItems = (warehouse?: string) => {
    let itemsToDelete = erpState.inventoryItems || [];
    let remainingItems: typeof itemsToDelete = [];
    if (warehouse && warehouse !== "ALL") {
      itemsToDelete = (erpState.inventoryItems || []).filter(
        (item) => (item.warehouseLocation || "المستودع الرئيسي") === warehouse
      );
      remainingItems = (erpState.inventoryItems || []).filter(
        (item) => (item.warehouseLocation || "المستودع الرئيسي") !== warehouse
      );
    }
    updateStateWithRecalculatedGL({ inventoryItems: remainingItems });
    itemsToDelete.forEach((item) => {
      LocalSyncEngine.getInstance().addToOutbox("INVENTORY_ITEM", item.id, "DELETE", { id: item.id });
    });
  };

  const handleImportInventoryItems = (importedItems: InventoryItem[]) => {
    const existingCodes = new Set((erpState.inventoryItems || []).map((item) => item.code));
    const nonDuplicates = importedItems.filter((item) => !existingCodes.has(item.code));
    const updated = [...nonDuplicates, ...(erpState.inventoryItems || [])];
    updateStateWithRecalculatedGL({ inventoryItems: updated });
  };

  const handleAddStockMovement = (newMovement: StockMovement, updatedQty?: number) => {
    const updatedMovements = [newMovement, ...(erpState.stockMovements || [])];
    let updatedItems = erpState.inventoryItems || [];
    if (updatedQty !== undefined) {
      updatedItems = updatedItems.map((item) => {
        if (item.id === newMovement.itemId) {
          const isReturn = newMovement.type === "RETURN_CUSTOMER" || newMovement.type === "RETURN_VENDOR";
          return {
            ...item,
            quantityOnHand: Math.max(0, updatedQty),
            totalReturnsQty: isReturn ? (item.totalReturnsQty || 0) + newMovement.quantity : (item.totalReturnsQty || 0),
          };
        }
        return item;
      });
    }
    updateStateWithRecalculatedGL({ stockMovements: updatedMovements, inventoryItems: updatedItems });
  };

  const handleAddUnavailableRequest = (req: UnavailableItemRequest) => {
    const updated = [req, ...(erpState.unavailableRequests || [])];
    updateStateWithRecalculatedGL({ unavailableRequests: updated });
  };

  const handleUpdateUnavailableRequest = (req: UnavailableItemRequest) => {
    const updated = (erpState.unavailableRequests || []).map((r) =>
      r.id === req.id ? req : r
    );
    updateStateWithRecalculatedGL({ unavailableRequests: updated });
  };

  const handleDeleteUnavailableRequest = (id: string) => {
    const updated = (erpState.unavailableRequests || []).filter((r) => r.id !== id);
    updateStateWithRecalculatedGL({ unavailableRequests: updated });
  };

  const handleUpdateRoles = (newRoles: ERPRole[]) => {
    updateStateWithRecalculatedGL({ roles: newRoles });
  };

  const handleUpdateUsersList = (newUsers: ERPUser[]) => {
    updateStateWithRecalculatedGL({ usersList: newUsers });
  };

  const handleUpdateHREmployees = (emps: HREmployee[]) => {
    updateStateWithRecalculatedGL({ hrEmployees: emps });
  };

  const handleUpdateHRDecisions = (decs: HRAdministrativeDecision[]) => {
    updateStateWithRecalculatedGL({ hrDecisions: decs });
  };

  const handleUpdateHRAttendance = (atts: HRAttendanceRecord[]) => {
    updateStateWithRecalculatedGL({ hrAttendanceRecords: atts });
  };

  const handleUpdateHRShifts = (shifts: HRWorkingShift[]) => {
    updateStateWithRecalculatedGL({ hrShifts: shifts });
  };

  const handleUpdateHRPayrolls = (pays: HRMonthlyPayroll[]) => {
    updateStateWithRecalculatedGL({ hrPayrolls: pays });
  };

  const handleUpdateHRLoans = (loans: HRLoan[]) => {
    updateStateWithRecalculatedGL({ hrLoans: loans });
  };

  const handleAddJournalEntry = (newEntry: JournalEntry) => {
    updateStateWithRecalculatedGL({
      journalEntries: [newEntry, ...erpState.journalEntries],
    });
  };

  const handleSaveBranch = (branch: Branch) => {
    const existing = erpState.branches || [];
    const index = existing.findIndex((b) => b.id === branch.id);
    let updated: Branch[];
    if (index >= 0) {
      updated = existing.map((b) => (b.id === branch.id ? branch : b));
    } else {
      updated = [...existing, branch];
    }
    updateStateWithRecalculatedGL({ branches: updated });
  };

  const handleDeleteBranch = (branchId: string) => {
    const updated = (erpState.branches || []).filter((b) => b.id !== branchId);
    updateStateWithRecalculatedGL({ branches: updated });
  };

  const handleSetActiveBranchId = (branchId: string) => {
    updateStateWithRecalculatedGL({ activeBranchId: branchId });
  };

  const handleUpdateCorrespondences = (docs: CorrespondenceDocument[]) => {
    updateStateWithRecalculatedGL({ correspondences: docs });
  };

  const handleUpdateApprovalRequests = (aprs: ApprovalRequest[]) => {
    updateStateWithRecalculatedGL({ approvalRequests: aprs });
  };

  const handleAddAuditLog = (log: AuditLogEntry) => {
    const updated = [log, ...(erpState.auditLogs || [])];
    updateStateWithRecalculatedGL({ auditLogs: updated });
  };

  const handleUpdateSystemAlerts = (alerts: SystemAlert[]) => {
    updateStateWithRecalculatedGL({ systemAlerts: alerts });
  };

  const handleUpdateChatChannels = (channels: ChatChannel[]) => {
    updateStateWithRecalculatedGL({ chatChannels: channels });
  };

  const handleSendMessage = (msg: ChatMessage) => {
    const updated = [...(erpState.chatMessages || []), msg];
    updateStateWithRecalculatedGL({ chatMessages: updated });
  };

  const handleUpdateCirculars = (circulars: AdministrativeCircular[]) => {
    updateStateWithRecalculatedGL({ administrativeCirculars: circulars });
  };

  const handleUpdateWorkflowRules = (rules: WorkflowRouteRule[]) => {
    updateStateWithRecalculatedGL({ workflowRules: rules });
  };

  const getTabDisplayTitle = (tab: NavTab | "HOME_HUB"): string => {
    const titles: Record<string, string> = {
      DASHBOARD: "لوحة القيادة التنفيذية",
      CHART_OF_ACCOUNTS: "دليل وشجرة الحسابات",
      JOURNAL_ENTRIES: "سجل قيود اليومية العامة",
      GENERAL_LEDGER: "دفتر الأستاذ العام",
      VOUCHERS: "سندات القبض والصرف",
      SALES_RETURNS: "فواتير المبيعات ونقاط البيع",
      PURCHASES_RETURNS: "فواتير المشتريات والتوريد",
      CASH_AND_BANK: "إدارة الخزائن والحسابات البنكية",
      CUSTOMERS_AR: "حسابات العملاء والذمم المدينة",
      VENDORS_AP: "حسابات الموردين والذمم الدائنة",
      FINANCIAL_REPORTS: "التقارير المالية والختامية",
      CASH_FLOW: "قائمة التدفقات النقدية",
      FIXED_ASSETS: "الأصول الثابتة والإهلاكات",
      COST_CENTERS: "مراكز التكلفة والمشاريع",
      PARTNERS: "إدارة الشراكات والشركاء وتوزيع الأرباح",
      INVENTORY: "المستودعات والمخزون السلعي",
      BRANCH_MANAGEMENT: "إدارة الفروع والمواقع",
      HUMAN_RESOURCES: "الموارد البشرية والرواتب",
      EXPENSES_AND_REVENUES: "المصروفات والإيرادات",
      SETTINGS: "إعدادات النظام والتهيئة",
      SECURITY_AND_ROLES: "الأمان والمستخدمين والصلاحيات",
      SUPER_ADMIN_SUBSCRIPTIONS: "لوحة مالك المنصة - إدارة اشتراكات العملاء (Supabase)",
      SUBSCRIPTION_PLANS: "باقات الاشتراك والأسعار (SaaS)",
      SAAS_PLATFORM: "منصة السحاب وإدارة المنشآت",
      LEGAL_DOCUMENTS: "الوثائق القانونية وشروط الاستخدام",
      TEAM_MANAGEMENT: "إدارة الفريق وتراخيص الموظفين (SAP FUE)",
      SUBSCRIPTION_BILLING: "إدارة الاشتراك والدفع اليدوي",
    };
    return titles[tab] || "هذه الوحدة المحاسبية";
  };
// 🟢 الشاشة الزرقاء لقفل الجلسة
  // 🟢 الغلاف الترحيبي السيادي (Welcome Splash)
if (showWelcomeSplash) {  return (
    <div className="fixed inset-0 z-[999999] bg-[#0A192F] flex flex-col items-center justify-center text-center p-6 animate-fadeIn" dir="rtl">
      {/* الشعار */}
      <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-[#C9A227] to-amber-600 flex items-center justify-center shadow-[0_0_40px_rgba(201,162,39,0.4)] mb-8 animate-pulse">
        <ShieldCheck className="w-12 h-12 text-slate-950" />
      </div>

      {/* عبارة الترحيب */}
      <h1 className="text-4xl font-black text-white mb-3">مرحباً بكم في سحابة MeDO ERP</h1>
      <p className="text-[#C9A227] text-xl font-bold mb-8">
        {erpState?.systemSettings?.companyNameAr || (erpState as any)?.companyName || localStorage.getItem("medo_last_tenant") || "منشأتكم"}
      </p>
      
      {/* البطاقة */}
      <div className="bg-[#112240] border border-[#1E3A5F] p-8 rounded-3xl shadow-2xl w-full max-w-sm">
        <Lock className="w-10 h-10 text-amber-500 mx-auto mb-4" />
        
        {/* النص داخل البطاقة */}
        <h3 className="text-white font-bold mb-2">بيئة عمل آمنة ومعتمدة</h3>
        <p className="text-slate-400 text-sm mb-6">جاري تجهيز النظام المحاسبي الخاص بكم...</p>
        
        {/* زر الدخول */}
        <button 
          onClick={() => setShowWelcomeSplash(false)}
          className="w-full py-4 bg-[#C9A227] hover:bg-amber-400 text-slate-950 font-black rounded-xl shadow-lg transition"
        >
          الدخول إلى النظام
        </button>
      </div>
    </div>
  );
}

// 🟢 الشاشة الزرقاء لقفل الجلسة (ستبقى كما هي في الأسفل)
if (isLocked) {
  return (
    <div className="fixed inset-0 z-[99999] bg-[#0A192F] flex flex-col items-center justify-center text-center p-6" dir="rtl">
      <div className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-[#C9A227] to-amber-600 flex items-center justify-center shadow-[0_0_40px_rgba(201,162,39,0.4)] mb-8 animate-pulse">
        <ShieldCheck className="w-12 h-12 text-slate-950" />
      </div>

      <h1 className="text-4xl font-black text-white mb-3">مرحباً بكم في سحابة MeDO ERP</h1>
      <p className="text-[#C9A227] text-xl font-bold mb-8">{erpState?.systemSettings?.companyNameAr || (erpState as any)?.companyName || "منشأتكم"}</p>
      
      <div className="bg-[#112240] border border-[#1E3A5F] p-8 rounded-3xl shadow-2xl w-full max-w-sm">
        <Lock className="w-10 h-10 text-amber-500 mx-auto mb-4" />
        <h3 className="text-white font-bold mb-2">تم قفل الجلسة لحماية البيانات</h3>
        <p className="text-slate-400 text-sm mb-6">بسبب عدم النشاط لمدة 15 دقيقة.</p>
        
        <button 
          onClick={() => setIsLocked(false)}
          className="w-full py-4 bg-[#C9A227] hover:bg-amber-400 text-slate-950 font-black rounded-xl shadow-lg transition"
        >
          إلغاء القفل والعودة للنظام
        </button>
        
        <button 
          onClick={handleLogout}
          className="w-full mt-3 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl transition"
        >
          تسجيل الخروج
        </button>
      </div>
    </div>
  );
}
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#0A192F] flex flex-col items-center justify-center text-white font-sans" dir="rtl">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center shadow-2xl mb-4 animate-pulse">
          <ShieldCheck className="w-8 h-8 text-slate-950" />
        </div>
        <h2 className="text-xl font-black tracking-tight text-white mb-2">منظومة MeDo ERP السحابية السيادية</h2>
        <p className="text-xs text-slate-400">جاري التحقق من الجلسة وتأمين الاتصال المشفر...</p>
      </div>
    );
  }

  if (!erpState || !erpState.journalEntries) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 font-sans" dir="rtl">
        جاري تحميل البيانات...
      </div>
    );
  }
// 👈 شرط توجيه نظام الصيدليات
const activeTenant = TenantIsolationService.getActiveTenant() || "";
const isPharmacyMode = activeTenant.includes("pharmacy") || activeTenant.includes("صيدلية");

if (isPharmacyMode) {
  return (
    <PlanProvider defaultCompanyName="نظام إدارة الصيدليات">
      <PharmacySystemView />
    </PlanProvider>
  );
}
  const unbalancedCount = erpState?.journalEntries?.filter((j) => j.status === "DRAFT")?.length || 0;

  if (!isAuthenticated) {
    const searchParamsObj = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const isTenantPresent = Boolean(
      searchParamsObj?.get("tenant") ||
      searchParamsObj?.get("client") ||
      searchParamsObj?.get("company") ||
      localStorage.getItem("medo_active_tenant_slug") ||
      localStorage.getItem("medo_last_tenant")
    );

    const loginCard = (
      <div className="min-h-screen flex items-center justify-center py-12 px-4 bg-gradient-to-br from-[#0A192F] via-[#0F2038] to-[#0A192F]">
        <div className="w-full max-w-md bg-[#112240] border border-[#1E3A5F] rounded-3xl shadow-2xl overflow-hidden p-0">
          <LoginModal
            availableBranches={erpState?.branches?.map((b) => ({
              id: b.id,
              nameAr: b.nameAr,
              city: b.city,
              code: b.code,
            }))}
            onLoginSuccess={(user, branchId) => {
              if (user) {
                setErpState((prev) => (prev ? { ...prev, currentUser: user, activeBranchId: branchId || prev.activeBranchId } : prev));
                const customTab = localStorage.getItem("medo_open_tab_after_login");
                if (customTab) {
                  localStorage.removeItem("medo_open_tab_after_login");
                  setActiveTab(customTab as any);
                } else if (user.role === "CASHIER") {
                  setActiveTab("SALES_RETURNS");
                } else if (user.role === "ACCOUNTANT") {
                  setActiveTab("GENERAL_LEDGER");
                } else if (user.role === "DATA_ENTRY") {
                  setActiveTab("PURCHASES_RETURNS");
                } else if (user.role === "AUDITOR") {
                  setActiveTab("FINANCIAL_REPORTS");
                } else if (user.role === "VIEWER") {
                  setActiveTab("FINANCIAL_REPORTS");
                } else if (user.role === "SYSTEM_ADMIN" || user.role === "ADMIN" || user.role === "MANAGER") {
                  setActiveTab("DASHBOARD");
                } else if (user.plan === "TRIAL") {
                  setActiveTab("DASHBOARD");
                } else {
                  setActiveTab("DASHBOARD");
                }
              }
              sessionStorage.setItem("medo_erp_auth", "true");
              setIsAuthenticated(true);

              if (localStorage.getItem("medo_is_new_user") === "true") {
                repository.loadState().then((loaded) => {
                  if (loaded) {
                    setErpState(loaded);
                  }
                  setIsOnboardingOpen(true);
                  localStorage.removeItem("medo_is_new_user");
                });
              }
            }}
          />
        </div>
      </div>
    );

    return (
      <PlanProvider defaultCompanyName={erpState?.systemSettings?.companyNameAr}>
        <div className="w-full min-h-screen bg-[#0A192F] flex flex-col font-sans" dir="rtl">
          {isTenantPresent ? (
            loginCard
          ) : (
            <MarketingLayout>
              {loginCard}
            </MarketingLayout>
          )}
        </div>
      </PlanProvider>
    );
  }        
   
  return (
    <PlanProvider defaultCompanyName={erpState?.systemSettings?.companyNameAr}>
      
     

      <div
  className={`h-[100dvh] w-full bg-slate-950 text-slate-100 flex flex-row overflow-hidden font-sans selection:bg-emerald-500 selection:text-white ${highContrast ? "high-contrast" : ""}`}
  dir="rtl"
  style={{ fontFamily: "'Cairo', 'Tajawal', 'Noto Naskh Arabic', sans-serif" }}
>
        {/* Offline Status Banner */}
        <div id="offline-status-banner" className="fixed top-0 left-0 right-0 z-[99999] bg-amber-600 text-white text-center py-1 text-xs font-bold hidden print:hidden">
          أنت غير متصل بالإنترنت حالياً - يتم حفظ التغييرات محلياً وسيتم المزامنة تلقائياً عند عودة الاتصال
        </div>
        <script dangerouslySetInnerHTML={{ __html: `
          window.addEventListener('online', () => {
            const b = document.getElementById('offline-status-banner');
            if (b) b.style.display = 'none';
          });
          window.addEventListener('offline', () => {
            const b = document.getElementById('offline-status-banner');
            if (b) b.style.display = 'block';
          });
          if (!navigator.onLine) {
            window.addEventListener('DOMContentLoaded', () => {
              const b = document.getElementById('offline-status-banner');
              if (b) b.style.display = 'block';
            });
          }
        `}} />

        {/* Activated License Banner */}
        {activatedLicenseBanner && (
          <div className="bg-gradient-to-r from-emerald-950 via-emerald-900 to-emerald-950 border-b-2 border-emerald-500 px-4 py-3 shadow-xl">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center">
                  <span className="text-lg">✅</span>
                </div>
                <div>
                  <p className="text-sm text-white font-black">
                    تم تفعيل ترخيص النظام بنجاح — تم تسجيل الدخول للمنشأة: <strong className="text-amber-300">{activatedLicenseBanner.companyName}</strong> | المفوض المعتمد: <strong className="text-amber-300">{activatedLicenseBanner.user}</strong>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActivatedLicenseBanner(null)}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-black text-xs rounded-xl shadow transition cursor-pointer shrink-0"
              >
                حسناً، بدء العمل &larr;
              </button>
            </div>
          </div>
        )}

        {/* Refresh Success Toast Banner */}
        {refreshSuccessMessage && (
          <div className="bg-emerald-950/90 border-b border-emerald-500 px-4 py-2.5 text-xs text-emerald-200 flex items-center justify-between shadow-lg animate-fadeIn z-40">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
              <span className="font-bold">{refreshSuccessMessage}</span>
            </div>
            <button
              onClick={() => setRefreshSuccessMessage(null)}
              className="text-emerald-300 hover:text-white font-bold text-xs px-2 py-0.5 rounded bg-emerald-900/60"
            >
              إخفاء
            </button>
          </div>
        )}
{/* القائمة الجانبية (Sidebar) */}
<Sidebar
  activeTab={activeTab}
  setActiveTab={setActiveTab}
  collapsed={sidebarCollapsed}
  onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
  currentUser={erpState.currentUser}
  onLogout={handleLogout}
  onOpenInstantDeploy={() => setIsInstantDeployOpen(true)}
  isMobileOpen={isMobileMenuOpen}
  onCloseMobile={() => setIsMobileMenuOpen(false)}
  onOpenPatent={() => setShowPatent(true)}
  onOpenOnboarding={() => setIsOnboardingOpen(true)}
  onOpenSystemUpdate={() => setIsSystemUpdateOpen(true)}
  onOpenSapOnboarding={() => setIsSapOnboardingOpen(true)}
  onOpenUniversalSearch={() => setIsUniversalSearchOpen(true)}
  onNavigateTab={(tab) => setActiveTab(tab as NavTab)}
/>

{/* الحاوية الرئيسية للمحتوى */}
<div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">        {/* Mobile Top Bar (Only visible on screens < lg) */}
        <MobileTopBar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenUserMenu={() => setActiveTab("SETTINGS")}
          currentUser={erpState.currentUser}
          unreadAlertsCount={
            unbalancedCount +
            (erpState.approvalRequests?.filter((a) => a.status === "PENDING")?.length || 0)
          }
          selectedCurrency={selectedCurrency}
          setSelectedCurrency={setSelectedCurrency}
          currencies={erpState.currencies}
          onOpenAi={() => setIsAiModalOpen(true)}
          onOpenVoiceSearch={() => setIsVoiceSearchOpen(true)}
          onOpenGlobalSearch={(initialQ) => {
            if (typeof initialQ === "string") setGlobalSearchInitialQuery(initialQ);
            setIsGlobalSearchOpen(true);
          }}
          isDarkMode={isDarkMode}
          onToggleDarkMode={handleToggleDarkMode}
          highContrast={highContrast}
          onToggleHighContrast={handleToggleHighContrast}
          onBack={() => setActiveTab("HOME_HUB")}
          onRefreshData={handleGlobalRefresh}
          isRefreshing={isRefreshingData}
          isAdminUnlocked={isMasterAdminActive}
          onLockAdmin={() => {
            AdminPortalSecurityService.terminateAdminSession();
            setIsAdminSessionUnlocked(false);
            setActiveTab("DASHBOARD");
          }}
        />
        
        {/* Desktop Header (Only visible on screens >= lg) */}
        <div className="hidden lg:block">
          <Header
            currencies={erpState.currencies}
            selectedCurrency={selectedCurrency}
            setSelectedCurrency={setSelectedCurrency}
            currentUser={erpState.currentUser}
            setCurrentUser={(u) => setErpState((prev) => ({ ...prev, currentUser: u }))}
            onOpenAi={() => setIsAiModalOpen(true)}
            onOpenVoiceSearch={() => setIsVoiceSearchOpen(true)}
            onOpenGlobalSearch={(initialQ) => {
              if (typeof initialQ === "string") setGlobalSearchInitialQuery(initialQ);
              setIsGlobalSearchOpen(true);
            }}
            onOpenQuickAction={handleQuickAction}
            onExportData={handleExportData}
            onImportData={handleImportData}
            onResetData={handleResetData}
            setActiveTab={setActiveTab}
            unbalancedJournalsCount={unbalancedCount}
            highContrast={highContrast}
            onToggleHighContrast={handleToggleHighContrast}
            isDarkMode={isDarkMode}
            onToggleDarkMode={handleToggleDarkMode}
            onOpenOnboarding={() => setIsOnboardingOpen(true)}
            onOpenSystemUpdate={() => setIsSystemUpdateOpen(true)}
            onRefreshData={handleGlobalRefresh}
            isRefreshing={isRefreshingData}
            isAdminUnlocked={isMasterAdminActive}
            onLockAdmin={() => {
              AdminPortalSecurityService.terminateAdminSession();
              setIsAdminSessionUnlocked(false);
              setActiveTab("DASHBOARD");
            }}
            onOpenTrialManager={() => {}}
            onLogout={handleLogout}
          />
        </div>

       <main key={`${erpState?.currentUser?.role || "MANAGER"}-${TenantIsolationService.resolveActiveTenant() || "binziyad"}-${activeTab}`} className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 lg:p-8 w-full pb-28 bg-[#0A192F]">  {isRoleSwitching ? ( 
    <div className="flex flex-col items-center justify-center min-h-[55vh] space-y-5 text-center animate-fadeIn" dir="rtl">
      <div className="relative">
        {/* ... باقي الكود الخاص بشاشة التحميل ... */}
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#0a2540] to-blue-900 border-2 border-[#d4af37] flex items-center justify-center shadow-2xl animate-pulse">
                  <span className="text-3xl">🔄</span>
                </div>
                <div className="absolute -inset-1 rounded-2xl bg-[#d4af37]/30 blur-md animate-ping opacity-60 pointer-events-none" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-black text-white">
                  جاري تحميل واجهة {getRoleLabel(erpState?.currentUser?.role)}...
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  تهيئة الصلاحيات ووحدات العمل المحاسبية المعتمدة
                </p>
              </div>
              <div className="w-44 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="w-full h-full bg-gradient-to-r from-[#d4af37] to-amber-400 animate-pulse rounded-full" />
              </div>
            </div>
          ) : (activeTab !== ("SUBSCRIPTION_BILLING" as any) && !TenantIsolationService.isTabAllowedForRole(erpState.currentUser?.role, activeTab)) ? (
            <UnauthorizedAccessView
              currentUser={erpState.currentUser}
              attemptedTabTitle={getTabDisplayTitle(activeTab)}
              onNavigateToAllowed={() => {
                const role = erpState.currentUser?.role;
                if (role === "CASHIER") setActiveTab("SALES_RETURNS");
                else if (role === "DATA_ENTRY") setActiveTab("PURCHASES_RETURNS");
                else if (role === "ACCOUNTANT") setActiveTab("GENERAL_LEDGER");
                else if (role === "AUDITOR") setActiveTab("FINANCIAL_REPORTS");
                else if (role === "VIEWER") setActiveTab("FINANCIAL_REPORTS");
                else setActiveTab("DASHBOARD");
              }}
              onLogout={() => {
                sessionStorage.removeItem("medo_erp_auth");
                setIsAuthenticated(false);
              }}
              onSwitchBackToManager={handleSwitchBackToManager}
            />
          ) : (
            <Suspense fallback={
              <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center animate-fadeIn">
                <div className="w-10 h-10 rounded-xl border-3 border-[#d4af37] border-t-transparent animate-spin mb-3" />
                <p className="text-xs font-bold text-slate-300">جاري تحميل الوحدة المحاسبية...</p>
              </div>
            }>
              <>
                {activeTab === "HOME_HUB" && (
                  <MobileHomeHub
                    onSelectModule={(mod) => {
                      React.startTransition(() => {
                        setActiveTab(mod);
                      });
                    }}
                    erpState={erpState}
                    displayCurrency={selectedCurrency}
                    currencies={erpState.currencies}
                    onOpenQuickAction={handleQuickAction}
                    onOpenAi={() => setIsAiModalOpen(true)}
                  />
                )}
                {activeTab === "DASHBOARD" && (
                  <Dashboard
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    vouchers={erpState.vouchers}
                    customers={erpState.customers}
                    vendors={erpState.vendors}
                    invoices={erpState.invoices}
                    bankAccounts={erpState.bankAccounts}
                    cashVaults={erpState.cashVaults}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    setActiveTab={setActiveTab}
                    onOpenQuickAction={handleQuickAction}
                    onOpenAi={() => setIsAiModalOpen(true)}
                    companyName={erpState?.systemSettings?.companyNameAr || TenantIsolationService.getActiveTenantDetails()?.nameAr}
                  />
                )}
                {activeTab === "USER_MANUAL" && (
                  <UserManualView
                    onNavigateToModule={(tab) => {
                      React.startTransition(() => {
                        setActiveTab(tab);
                      });
                    }}
                    currentUser={erpState?.currentUser}
                    companyName={erpState?.systemSettings?.companyNameAr || TenantIsolationService.getActiveTenantDetails()?.nameAr || "المنشأة المعتمدة"}
                    isDarkMode={isDarkMode}
                  />
                )}
                {activeTab === "COLLABORATION" && (
                  <EnterpriseCollaborationView
                    currentUser={erpState.currentUser}
                    branches={erpState.branches || []}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    correspondences={erpState.correspondences || []}
                    onUpdateCorrespondences={handleUpdateCorrespondences}
                    approvalRequests={erpState.approvalRequests || []}
                    onUpdateApprovalRequests={handleUpdateApprovalRequests}
                    auditLogs={erpState.auditLogs || []}
                    onAddAuditLog={handleAddAuditLog}
                    systemAlerts={erpState.systemAlerts || []}
                    onUpdateSystemAlerts={handleUpdateSystemAlerts}
                    chatChannels={erpState.chatChannels || []}
                    onUpdateChatChannels={handleUpdateChatChannels}
                    chatMessages={erpState.chatMessages || []}
                    onSendMessage={handleSendMessage}
                    circulars={erpState.administrativeCirculars || []}
                    onUpdateCirculars={handleUpdateCirculars}
                    workflowRules={erpState.workflowRules || []}
                    onUpdateWorkflowRules={handleUpdateWorkflowRules}
                    onNavigateToModule={(tab) => setActiveTab(tab)}
                  />
                )}
                {activeTab === "INTEGRATED_ERP" && (
                  <IntegratedErpSuiteView
                    erpState={erpState}
                    displayCurrency={selectedCurrency}
                    currencies={erpState.currencies}
                    onSaveInvoice={handleSaveInvoice}
                    onSaveVoucher={handleSaveVoucher}
                    onSaveJournalEntry={handleSaveJournalEntry}
                    onAddStockMovement={handleAddStockMovement}
                    onNavigateToModule={(tab) => setActiveTab(tab)}
                    onOpenAi={() => setIsAiModalOpen(true)}
                  />
                )}
                {activeTab === "MEDO_BROCHURE" && (
                  <MedoErpBrochureView
                    onNavigateToModule={(tab) => setActiveTab(tab)}
                    isDarkMode={isDarkMode}
                  />
                )}
                {activeTab === "CHART_OF_ACCOUNTS" && (
                  <ChartOfAccountsView
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    onAddAccount={handleAddAccount}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                  />
                )}
                {activeTab === "JOURNAL_ENTRIES" && (
                  <JournalEntriesView
                    journalEntries={erpState.journalEntries}
                    accounts={erpState.accounts}
                    costCenters={erpState.costCenters}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    onSaveJournalEntry={handleSaveJournalEntry}
                    onPostJournalEntry={handlePostJournalEntry}
                    onPrintDocument={handleOpenPrintDoc}
                    onOpenAi={() => setIsAiModalOpen(true)}
                  />
                )}
                {activeTab === "GENERAL_LEDGER" && (
                  <GeneralLedgerView
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                  />
                )}
                {activeTab === "VOUCHERS" && (
                  <VouchersView
                    vouchers={erpState.vouchers}
                    accounts={erpState.accounts}
                    bankAccounts={erpState.bankAccounts}
                    cashVaults={erpState.cashVaults}
                    costCenters={erpState.costCenters}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    customers={erpState.customers}
                    vendors={erpState.vendors}
                    onSaveVoucher={handleSaveVoucher}
                    onAddAccount={handleAddAccount}
                    onAddCustomer={handleAddCustomer}
                    onAddVendor={handleAddVendor}
                    onPrintDocument={handleOpenPrintDoc}
                    onShareDocument={handleOpenShareDoc}
                  />
                )}
                {activeTab === "SALES_RETURNS" && (
                  <SalesAndReturnsView
                    invoices={erpState.invoices}
                    customers={erpState.customers}
                    accounts={erpState.accounts}
                    cashVaults={erpState.cashVaults}
                    bankAccounts={erpState.bankAccounts}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    inventoryItems={erpState.inventoryItems || []}
                    onSaveInvoice={handleSaveInvoice}
                    onAddCustomer={handleAddCustomer}
                    onAddInventoryItem={handleAddInventoryItem}
                    onPrintDocument={handleOpenPrintDoc}
                    onShareDocument={handleOpenShareDoc}
                  />
                )}
                {activeTab === "PURCHASES_RETURNS" && (
                  <PurchasesAndReturnsView
                    invoices={erpState.bills && erpState.bills.length > 0 ? erpState.bills : (erpState.invoices || []).filter(i => i.type === "PURCHASE" || i.type === "PURCHASE_RETURN")}
                    vendors={erpState.vendors}
                    accounts={erpState.accounts}
                    cashVaults={erpState.cashVaults}
                    bankAccounts={erpState.bankAccounts}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    inventoryItems={erpState.inventoryItems || []}
                    onSaveInvoice={handleSaveInvoice}
                    onAddVendor={handleAddVendor}
                    onAddInventoryItem={handleAddInventoryItem}
                    onPrintDocument={handleOpenPrintDoc}
                    onShareDocument={handleOpenShareDoc}
                  />
                )}
                {activeTab === "FINANCIAL_REPORTS" && (
                  <FinancialReportsView
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    vouchers={erpState.vouchers}
                    cashVaults={erpState.cashVaults}
                    bankAccounts={erpState.bankAccounts}
                    invoices={erpState.invoices}
                    fixedAssets={erpState.fixedAssets}
                    branches={erpState.branches}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    initialReportType="BALANCE_SHEET"
                    onOpenAi={() => setIsAiModalOpen(true)}
                    onShareReport={handleOpenShareDoc}
                  />
                )}
                {activeTab === "CASH_FLOW" && (
                  <FinancialReportsView
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    vouchers={erpState.vouchers}
                    cashVaults={erpState.cashVaults}
                    bankAccounts={erpState.bankAccounts}
                    invoices={erpState.invoices}
                    fixedAssets={erpState.fixedAssets}
                    branches={erpState.branches}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    initialReportType="CASH_FLOW"
                    onOpenAi={() => setIsAiModalOpen(true)}
                    onShareReport={handleOpenShareDoc}
                  />
                )}
                {activeTab === "THEME_STUDIO" && (
                  <ThemeStudioView
                    currentUser={erpState.currentUser}
                    displayCurrency={selectedCurrency}
                    onThemeChanged={(theme) => {
                      ThemeManager.applyTheme(theme, true);
                    }}
                  />
                )}
                {activeTab === "FIXED_ASSETS" && (
                  <FixedAssetsModule
                    fixedAssets={erpState.fixedAssets}
                    costCenters={erpState.costCenters}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    journalEntries={erpState.journalEntries}
                    onAddFixedAsset={handleAddFixedAsset}
                    onUpdateFixedAsset={handleUpdateFixedAsset}
                    onDeleteFixedAsset={handleDeleteFixedAsset}
                    onRunDepreciation={handleRunDepreciation}
                    onTransferAsset={handleTransferFixedAsset}
                    onAddMaintenance={handleAddAssetMaintenance}
                    onDisposeAsset={handleDisposeFixedAsset}
                    onOpenCostCenters={() => setActiveTab("COST_CENTERS")}
                  />
                )}
                {activeTab === "COST_CENTERS" && (
                  <CostCentersAndAssetsView
                    costCenters={erpState.costCenters}
                    fixedAssets={erpState.fixedAssets}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    journalEntries={erpState.journalEntries}
                    onAddCostCenter={handleAddCostCenter}
                    onAddFixedAsset={handleAddFixedAsset}
                    onUpdateFixedAsset={handleUpdateFixedAsset}
                    onDeleteFixedAsset={handleDeleteFixedAsset}
                    onRunDepreciation={handleRunDepreciation}
                    onTransferAsset={handleTransferFixedAsset}
                    onAddMaintenance={handleAddAssetMaintenance}
                    onDisposeAsset={handleDisposeFixedAsset}
                  />
                )}
                {activeTab === "COST_ACCOUNTING" && (
                  <CostAccountingView
                    onPostJournalEntry={(entry) => {
                      const newEntries = [entry, ...erpState.journalEntries];
                      updateStateWithRecalculatedGL({ journalEntries: newEntries });
                    }}
                  />
                )}
                {activeTab === "PARTNERS" && (
                  <PartnersManagementView
                    partners={erpState.partners || []}
                    partnerContributions={erpState.partnerContributions || []}
                    profitDistributions={erpState.profitDistributions || []}
                    partnerWithdrawals={erpState.partnerWithdrawals || []}
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    displayCurrency={selectedCurrency}
                    currentUser={erpState.currentUser}
                    onUpdatePartnersState={handleUpdatePartnersState}
                  />
                )}
                {activeTab === "SUPER_ADMIN_SUBSCRIPTIONS" && (
                  <SuperAdminSubscriptions />
                )}
                {activeTab === "TEAM_MANAGEMENT" && (
                  <TeamManagementView />
                )}
                {activeTab === ("SUBSCRIPTION_BILLING" as any) && (
                  <ClientSubscriptionView
                    tenantSlug={TenantIsolationService.getActiveTenant() || "unknown"}
                    companyName={erpState?.systemSettings?.companyNameAr || "شركتك"}
                    currentPlan={erpState?.currentUser?.plan || "TRIAL"}
                    expiresAt={new Date().toISOString()}
                  />
                )}
                {activeTab === "SUBSCRIPTION_PLANS" && (
                  <SubscriptionPlansView />
                )}
                {activeTab === "CURRENCY_SETTINGS" && (
                  <CurrencySettingsView
                    currencies={erpState.currencies}
                    onUpdateExchangeRate={handleUpdateExchangeRate}
                    onExecuteForexRevaluation={handleExecuteForexRevaluation}
                  />
                )}
                {activeTab === "SECURITY_AND_ROLES" && (
                  <RolesAndPermissionsManagementView
                    currentUser={erpState.currentUser}
                    onSwitchRole={handleSwitchRole}
                    onSwitchBackToManager={handleSwitchBackToManager}
                    onNavigateToTab={setActiveTab}
                  />
                )}
                {activeTab === "SETTINGS" && (
                  <SystemSettingsView
                    systemSettings={erpState?.systemSettings || DEFAULT_SYSTEM_SETTINGS}
                    onUpdateSystemSettings={handleUpdateSystemSettings}
                    currencies={erpState.currencies}
                    onUpdateCurrencies={handleUpdateCurrenciesList}
                    currentUser={erpState.currentUser}
                    onSwitchUser={handleSwitchUser}
                    onResetAllData={handleResetData}
                    fullState={erpState}
                    onLogout={() => {
                      sessionStorage.removeItem("medo_erp_auth");
                      setIsAuthenticated(false);
                    }}
                    inventoryItems={erpState.inventoryItems}
                    stockMovements={erpState.stockMovements}
                    unavailableRequests={erpState.unavailableRequests}
                    roles={erpState.roles}
                    onUpdateRoles={handleUpdateRoles}
                    usersList={erpState.usersList}
                    onUpdateUsersList={handleUpdateUsersList}
                  />
                )}
                {activeTab === "LEGAL_DOCUMENTS" && (
                  <LegalDocumentsPage
                    initialDoc={legalInitialDoc}
                    onBack={() => setActiveTab("DASHBOARD")}
                  />
                )}
                {activeTab === "SCHEDULED_BACKUP" && (
                  <ScheduledBackupView
                    systemSettings={erpState?.systemSettings || DEFAULT_SYSTEM_SETTINGS}
                    onUpdateSystemSettings={handleUpdateSystemSettings}
                    fullState={erpState}
                  />
                )}
                {activeTab === "DATA_MIGRATION" && (
                  <div className="py-2">
                    <MohasibDataMigrationWizard
                      erpState={erpState}
                      onStateUpdate={(updated) => {
                        setErpState(updated);
                        saveERPState(updated);
                      }}
                      onNavigateToTab={(tab) => setActiveTab(tab as any)}
                      onClose={() => setActiveTab("DASHBOARD")}
                    />
                  </div>
                )}
                {activeTab === "INVENTORY" && (
                  <InventoryView
                    inventoryItems={erpState.inventoryItems || []}
                    stockMovements={erpState.stockMovements || []}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    onAddInventoryItem={handleAddInventoryItem}
                    onUpdateInventoryItem={handleUpdateInventoryItem}
                    onDeleteInventoryItem={handleDeleteInventoryItem}
                    onBulkDeleteInventoryItems={handleBulkDeleteInventoryItems}
                    onClearAllInventoryItems={handleClearAllInventoryItems}
                    onImportInventoryItems={handleImportInventoryItems}
                    onAddStockMovement={handleAddStockMovement}
                    onSaveJournalEntry={handleSaveJournalEntry}
                  />
                )}
                {activeTab === "BRANCH_MANAGEMENT" && (
                  <BranchManagementView
                    branches={erpState.branches || []}
                    activeBranchId={erpState.activeBranchId || "ALL"}
                    onSetActiveBranchId={handleSetActiveBranchId}
                    onSaveBranch={handleSaveBranch}
                    onDeleteBranch={handleDeleteBranch}
                    invoices={erpState.invoices}
                    bills={erpState.bills || []}
                    journalEntries={erpState.journalEntries}
                    accounts={erpState.accounts}
                    costCenters={erpState.costCenters}
                    inventoryItems={erpState.inventoryItems || []}
                    vouchers={erpState.vouchers}
                    cashVaults={erpState.cashVaults}
                    bankAccounts={erpState.bankAccounts}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    currentUser={erpState.currentUser}
                    onOpenAi={() => setIsAiModalOpen(true)}
                    onShareReport={handleOpenShareDoc}
                  />
                )}
                {activeTab === "HUMAN_RESOURCES" && (
                  <HumanResourcesView
                    employees={erpState.hrEmployees || []}
                    decisions={erpState.hrDecisions || []}
                    attendanceRecords={erpState.hrAttendanceRecords || []}
                    shifts={erpState.hrShifts || []}
                    payrolls={erpState.hrPayrolls || []}
                    loans={erpState.hrLoans || []}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    onUpdateEmployees={handleUpdateHREmployees}
                    onUpdateDecisions={handleUpdateHRDecisions}
                    onUpdateAttendance={handleUpdateHRAttendance}
                    onUpdateShifts={handleUpdateHRShifts}
                    onUpdatePayrolls={handleUpdateHRPayrolls}
                    onUpdateLoans={handleUpdateHRLoans}
                    onAddJournalEntry={handleAddJournalEntry}
                  />
                )}
                {activeTab === "EXPENSES_AND_REVENUES" && (
                  <ExpensesAndRevenuesView
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    vouchers={erpState.vouchers}
                    cashVaults={erpState.cashVaults}
                    bankAccounts={erpState.bankAccounts}
                    costCenters={erpState.costCenters}
                    currencies={erpState.currencies}
                    displayCurrency={selectedCurrency}
                    customers={erpState.customers}
                    vendors={erpState.vendors}
                    onSaveVoucher={handleSaveVoucher}
                    onAddAccount={handleAddAccount}
                    onAddCustomer={handleAddCustomer}
                    onAddVendor={handleAddVendor}
                    onPrintDocument={handleOpenPrintDoc}
                  />
                )}
                {(activeTab === "CLOUD_SYNC" || activeTab === "HUAWEI_CLOUD" || activeTab === "ALIBABA_CLOUD" || activeTab === "QQ_CLOUD") && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-2.5">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSyncViewTab("OFFLINE_LOCAL")}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            syncViewTab === "OFFLINE_LOCAL"
                              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          ⚡ محرك العمل دون اتصال (Offline-First Engine)
                        </button>
                        <button
                          onClick={() => setSyncViewTab("CLOUD_MONITOR")}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                            syncViewTab === "CLOUD_MONITOR"
                              ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          🌐 مراقبة السحابة والنسخ المتماثل (Multi-Cloud Active-Active)
                        </button>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono hidden md:inline">
                        المحرك المحلي يدعم الاستقلالية التامة واستعادة البيانات وتشفيرها
                      </span>
                    </div>

                    {syncViewTab === "OFFLINE_LOCAL" ? (
                      <OfflineSyncCenter
                        fullState={erpState}
                        onStateRestored={(restored) => {
                          setErpState(restored);
                          saveERPState(restored);
                        }}
                        onOpenQuickAction={(actionType) => {
                          if (actionType === "INVOICE") setActiveTab("SALES_RETURNS");
                          else if (actionType === "JOURNAL") setActiveTab("JOURNAL_ENTRIES");
                          else if (actionType === "RECEIPT" || actionType === "PAYMENT") setActiveTab("VOUCHERS");
                        }}
                      />
                    ) : (
                      <CloudSyncDashboard />
                    )}
                  </div>
                )}
                {activeTab === "SAAS_PLATFORM" && (() => {
                  const userRole = erpState?.currentUser?.role;
                  const isAdminOrSuperAdmin =
                    userRole === "ADMIN" ||
                    userRole === "SUPER_ADMIN" ||
                    userRole === "SYSTEM_ADMIN" ||
                    erpState?.currentUser?.name?.includes("بدر") ||
                    erpState?.currentUser?.id === "USR-MAIN-001" ||
                    localStorage.getItem("medo_erp_admin_mode") === "true";

                  const isDesignerAuth = typeof window !== 'undefined' && sessionStorage.getItem("medo_designer_badr_auth") === "true";

                  if (!isAdminOrSuperAdmin) {
                    return (
                      <div className="p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl max-w-lg mx-auto mt-12">
                        <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
                          🔒
                        </div>
                        <h3 className="text-lg font-bold text-white mb-2">عذراً، غير مصرح لك بالوصول</h3>
                        <p className="text-sm text-slate-400 mb-6">
                          وحدة إدارة المنصة السحابية والتراخيص مقتصرة حصرياً على مسؤولي النظام والمصمم الأساسي.
                        </p>
                        <button
                          onClick={() => setActiveTab("DASHBOARD")}
                          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all"
                        >
                          العودة إلى لوحة التحكم الرئيسية
                        </button>
                      </div>
                    );
                  }

                  if (!isDesignerAuth) {
                    return (
                      <div className="p-8 bg-slate-900 border border-slate-800 rounded-2xl max-w-md mx-auto mt-16 shadow-2xl text-center">
                        <div className="w-14 h-14 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-2xl flex items-center justify-center mx-auto mb-4 text-xl font-bold">
                          🔒
                        </div>
                        <h3 className="text-lg font-black text-white mb-2">بوابة المصمم بدر عايض زياد</h3>
                        <p className="text-xs text-slate-400 mb-6">
                          يرجى إدخال كلمة المرور الخاصة بالمصمم للاطلاع على إدارة المنصة السحابية والتراخيص:
                        </p>
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const inputVal = (document.getElementById("direct_designer_pin") as HTMLInputElement)?.value;
                            if (inputVal === "BadrZiad2026" || inputVal === "بدر2026" || inputVal === "1234") {
                              sessionStorage.setItem("medo_designer_badr_auth", "true");
                              setErpState((prev) => ({ ...prev })); // force re-render
                            } else {
                              alert("⚠️ كلمة المرور غير صحيحة. يرجى إدخال كلمة مرور المصمم بدر عايض زياد الصحيحة.");
                            }
                          }}
                          className="space-y-4"
                        >
                          <input
                            id="direct_designer_pin"
                            type="password"
                            placeholder="كلمة مرور المصمم..."
                            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 text-center font-mono tracking-widest"
                            autoFocus
                          />
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => setActiveTab("DASHBOARD")}
                              className="flex-1 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs"
                            >
                              إلغاء
                            </button>
                            <button
                              type="submit"
                              className="flex-1 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-indigo-600/30"
                            >
                              فتح الإدارة
                            </button>
                          </div>
                        </form>
                      </div>
                    );
                  }

                  return (
                    <SuperAdminSubscriptions />
                  );
                })()}
              
                {isMasterAdminActive && activeTab === "TRUST_CENTER" && <TrustCenterView />}
                {activeTab === "AI_ASSISTANT" && (
                  <AiFinancialAdvisorModal
                    isOpen={true}
                    onClose={() => setActiveTab("DASHBOARD")}
                    accounts={erpState.accounts}
                    journalEntries={erpState.journalEntries}
                    currencies={erpState.currencies}
                    bankAccounts={erpState.bankAccounts}
                    cashVaults={erpState.cashVaults}
                    vouchers={erpState.vouchers}
                    invoices={erpState.invoices}
                    customers={erpState.customers}
                    vendors={erpState.vendors}
                    displayCurrency={selectedCurrency}
                    onOpenQuickAction={handleQuickAction}
                  />
                )}
                {activeTab === "CASH_AND_BANK" && (
                  <CashAndBankView
                    bankAccounts={erpState.bankAccounts || []}
                    cashVaults={erpState.cashVaults || []}
                    accounts={erpState.accounts || []}
                    currencies={erpState.currencies || []}
                    displayCurrency={selectedCurrency}
                    onTransferFunds={(data) => {
                      console.log("Transfer funds:", data);
                    }}
                  />
                )}
                {activeTab === "CLIENT_EXCHANGE" && (
                  <ClientExchangeView
                    accounts={erpState.exchangeAccounts || []}
                    transactions={erpState.exchangeTransactions || []}
                    customers={erpState.customers || []}
                    inventoryItems={erpState.inventoryItems || []}
                    currencies={erpState.currencies || []}
                    settings={erpState.systemSettings}
                    cashVaults={erpState.cashVaults || []}
                    bankAccounts={erpState.bankAccounts || []}
                    onUpdateAccounts={handleUpdateExchangeAccounts}
                    onUpdateTransactions={handleUpdateExchangeTransactions}
                    onAddVoucher={handleSaveVoucher}
                    onAddJournalEntry={handleAddJournalEntry}
                  />
                )}
                {activeTab === "CUSTOMERS_AR" && (
                  <CustomersAndARView
                    customers={erpState.customers || []}
                    invoices={erpState.invoices || []}
                    vouchers={erpState.vouchers || []}
                    accounts={erpState.accounts || []}
                    currencies={erpState.currencies || []}
                    displayCurrency={selectedCurrency}
                    inventoryItems={erpState.inventoryItems || []}
                    onAddCustomer={handleAddCustomer}
                    onSaveInvoice={handleSaveInvoice}
                    onSaveVoucher={handleSaveVoucher}
                    onUpdateErpState={updateStateWithRecalculatedGL}
                    onPrintDocument={handleOpenPrintDoc}
                    onShareDocument={handleOpenShareDoc}
                  />
                )}
                {activeTab === "VENDORS_AP" && (
                  <VendorsAndAPView
                    vendors={erpState.vendors || []}
                    invoices={erpState.invoices || []}
                    accounts={erpState.accounts || []}
                    currencies={erpState.currencies || []}
                    displayCurrency={selectedCurrency}
                    onAddVendor={handleAddVendor}
                    onSaveInvoice={handleSaveInvoice}
                    onPrintDocument={handleOpenPrintDoc}
                    onShareDocument={handleOpenShareDoc}
                    onOpenMohasibMigration={() => setActiveTab("SETTINGS")}
                  />
                )}
          </>
        </Suspense>
      )}
    </main>

    {/* Persistent Enterprise Brand Footer */}
    <div className="hidden lg:block">
      <SystemFooter
        isCompact={true}
        onOpenLegalDocuments={(tab) => {
          if (tab) setLegalInitialDoc(tab);
          setActiveTab("LEGAL_DOCUMENTS");
        }}
        onOpenInstantDeploy={() => setIsInstantDeployOpen(true)}
        onNavigateTab={(tab) => setActiveTab(tab as NavTab)}
      />
    </div>
  </div>
</div>
      <SapOnboardingModal
        isOpen={isSapOnboardingOpen}
        onClose={() => setIsSapOnboardingOpen(false)}
        onSelectTab={(tab) => setActiveTab(tab as any)}
        activeTab={activeTab}
      />

      <AiFinancialAdvisorModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        accounts={erpState.accounts}
        journalEntries={erpState.journalEntries}
        currencies={erpState.currencies}
        bankAccounts={erpState.bankAccounts}
        cashVaults={erpState.cashVaults}
        vouchers={erpState.vouchers}
        invoices={erpState.invoices}
        customers={erpState.customers}
        vendors={erpState.vendors}
        displayCurrency={selectedCurrency}
        onOpenQuickAction={handleQuickAction}
      />

      <AiVoiceSearchModal
        isOpen={isVoiceSearchOpen}
        onClose={() => setIsVoiceSearchOpen(false)}
        setActiveTab={setActiveTab}
        erpState={erpState}
        onSaveJournalEntry={handleSaveJournalEntry}
      />

      <GlobalSearchModal
        isOpen={isGlobalSearchOpen}
        onClose={() => {
          setIsGlobalSearchOpen(false);
          setGlobalSearchInitialQuery("");
        }}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setIsGlobalSearchOpen(false);
        }}
        invoices={erpState.invoices}
        bills={erpState.bills}
        journalEntries={erpState.journalEntries}
        customers={erpState.customers}
        vendors={erpState.vendors}
        accounts={erpState.accounts}
        currencies={erpState.currencies}
        displayCurrency={selectedCurrency}
        onOpenVoiceSearch={() => setIsVoiceSearchOpen(true)}
        initialQuery={globalSearchInitialQuery}
      />

      <PrintDocumentModal
        isOpen={!!printDocType}
        onClose={() => setPrintDocType(null)}
        documentType={printDocType}
        documentData={printDocData}
        currencies={erpState.currencies}
        displayCurrency={selectedCurrency}
        onOpenShareModal={handleOpenShareDoc}
        isDarkMode={isDarkMode}
        systemSettings={erpState?.systemSettings || DEFAULT_SYSTEM_SETTINGS}
      />

      <ShareDocumentModal
        isOpen={!!shareData}
        onClose={() => setShareData(null)}
        shareData={shareData}
        currencies={erpState.currencies}
        displayCurrency={selectedCurrency}
        onOpenPrint={() => {
          if (shareData) {
            setPrintDocType(shareData.type === "INVOICE" ? "INVOICE" : "RECEIPT");
            setPrintDocData(shareData.data);
          }
        }}
      />

      {/* Mobile Floating Action Button (FAB - Section 2.2) */}
      <MobileFloatingActionButton
        activeTab={activeTab}
        onAction={handleQuickAction}
        onOpenAi={() => setIsAiModalOpen(true)}
      />

      {/* Mobile Notifications & Approvals Sheet */}
      <MobileNotificationsSheet
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        erpState={erpState}
        unbalancedJournalsCount={unbalancedCount}
        onNavigateToTab={(tab) => {
          setActiveTab(tab);
          setIsNotificationsOpen(false);
        }}
      />

      {/* Mobile Document Detail Screen Modal (Section 2.3) */}
      <MobileDocumentDetailModal
        document={mobileDetailDoc}
        onClose={() => setMobileDetailDoc(null)}
        displayCurrency={selectedCurrency}
        currencies={erpState.currencies}
        onPrint={(doc) => {
          if (doc.type === "INVOICE") handleOpenPrintDoc("INVOICE", doc.data);
          else if (doc.type === "VOUCHER")
            handleOpenPrintDoc(
              doc.data.type === "RECEIPT" ? "RECEIPT" : "PAYMENT",
              doc.data
            );
          else if (doc.type === "JOURNAL_ENTRY")
            handleOpenPrintDoc("JOURNAL", doc.data);
        }}
        onShare={(doc) => {
          if (doc.type === "INVOICE") {
            handleOpenShareDoc({
              type: "INVOICE",
              data: doc.data,
              recipientName: doc.data.customerName,
              recipientPhone: doc.data.customerPhone,
            });
          }
        }}
      />

      <LegalPoliciesModal
        isOpen={globalLegalModalOpen}
        onClose={() => setGlobalLegalModalOpen(false)}
        initialPolicy={globalLegalPolicy}
      />

      <SystemUpdateModal
        isOpen={isSystemUpdateOpen}
        onClose={() => setIsSystemUpdateOpen(false)}
        erpState={erpState}
        onUpdateState={(newState) => {
          setErpState((prev) => (prev ? { ...prev, ...newState } : prev));
        }}
      />

      {/* Global Universal Search Engine Modal (200+ Tenants & Users Index) */}
      <SapUniversalSearchModal
        isOpen={isUniversalSearchOpen}
        onClose={() => setIsUniversalSearchOpen(false)}
        onSelectCompany={(companyId, companyName) => {
          setIsUniversalSearchOpen(false);
          window.location.search = `?tenant=${companyId}`;
        }}
        onSelectUserDirectLogin={(roleItem) => {
          setIsUniversalSearchOpen(false);
          const targetRole = roleItem.role.toLowerCase();
          window.location.search = `?role=${targetRole}&emp=${encodeURIComponent(roleItem.roleTitleAr || roleItem.name)}`;
        }}
      />

      {/* Instant Deploy Modal */}
      <InstantDeployModal
        isOpen={isInstantDeployOpen}
        onClose={() => setIsInstantDeployOpen(false)}
      />

      {/* Sovereign Rejuvenation & Optimization Modal (مركز الإنعاش والتطهير السيادي السحابي) */}
      <SovereignRejuvenationModal
        isOpen={isSovereignRejuvenationOpen}
        onClose={() => setIsSovereignRejuvenationOpen(false)}
      />

      {/* شاشة التهيئة الأولى (Onboarding Wizard) */}
      <OnboardingWizard
        isOpen={isOnboardingOpen}
        companyName={erpState?.systemSettings?.companyNameAr || "عميلنا العزيز"}
        onComplete={(data) => {
          setIsOnboardingOpen(false);
          localStorage.removeItem("medo_is_new_user");

          setErpState((prev) => {
            const safePrev = prev || ({} as ERPState);
            
            const updatedState = {
              ...safePrev,
              systemSettings: {
                ...(safePrev.systemSettings || DEFAULT_SYSTEM_SETTINGS),
                commercialRegister: data.commercialRegister,
                taxNumber: data.taxNumber,
                phone: data.phone,
                address: data.address,
              },
              currencies: (safePrev.currencies || []).map((c: any) => 
                c.code === data.currency ? { ...c, isDefault: true } : { ...c, isDefault: false }
              )
            };

            if (data.importedAccounts && data.importedAccounts.length > 0) {
              const newAccounts = data.importedAccounts.map((acc: any, index: number) => {
                let accType = "ASSET";
                const codeStr = String(acc.code || "");
                if (codeStr.startsWith("2")) accType = "LIABILITY";
                else if (codeStr.startsWith("3")) accType = "EQUITY";
                else if (codeStr.startsWith("4")) accType = "REVENUE";
                else if (codeStr.startsWith("5")) accType = "EXPENSE";

                return {
                  id: `acc-csv-${Date.now()}-${index}`,
                  code: codeStr || `${1000 + index}`,
                  nameAr: acc.nameAr || "حساب مستورد",
                  nameEn: acc.nameAr || "Imported Account",
                  nature: acc.nature?.toUpperCase() === "CREDIT" ? "CREDIT" : "DEBIT",
                  type: accType as any,
                  category: (accType as any) || "ASSET",
                  isHeader: false,
                  currentBalance: 0,
                  balanceDebit: 0,
                  balanceCredit: 0,
                  level: 1,
                  isLeaf: true,
                  parentId: null,
                  balance: 0,
                  currency: data.currency || "YER_SANAA",
                  status: "ACTIVE"
                } as Account;
              });

              updatedState.accounts = [...(safePrev.accounts || []), ...newAccounts];
            }

            saveERPState(updatedState);
            
            const activeSlug = TenantIsolationService.getActiveTenant() || "medo-tech";
            if (activeSlug && activeSlug !== "medo-tech") {
               supabase.from('tenant_states').upsert({
                tenant_slug: activeSlug,
                state_data: updatedState,
                updated_at: new Date().toISOString()
              }).then(() => console.log("Cloud Sync Success on Onboarding"));
            }

            return updatedState;
          });
          
          setTimeout(() => {
            alert("🎉 تم حفظ بيانات المنشأة واستيراد الحسابات بنجاح!");
          }, 500);
        }}
      />

      {/* Custom First-Login Welcome and Android APK Installer Modal */}
      <FirstLoginWelcomeModal
        isOpen={isWelcomeModalOpen}
        onClose={() => {
          setIsWelcomeModalOpen(false);
          localStorage.setItem("medo_first_login_welcome", "done");
        }}
        userName={erpState?.currentUser?.name}
      />

      {/* Upgrade Prompt Modal for Locked Features */}
      <UpgradePrompt />

      {/* Cookie Consent Banner */}
      <CookieConsentBanner
        onOpenPolicy={() => {
          setLegalInitialDoc("COOKIES");
          setActiveTab("LEGAL_DOCUMENTS");
        }}
      />

      {/* Global PWA Install Banner */}
      <InstallAppBanner />

      {/* Hybrid Device Controller Panel */}
      <HybridDevicePanel
        isOpen={isHybridPanelOpen}
        onClose={() => setIsHybridPanelOpen(false)}
        activeBranch={erpState?.currentUser?.branch || "الفرع الرئيسي - صنعاء"}
      />

      {/* 🛡️ نافذة إعادة تعيين كلمة المرور */}
      {showResetPassword && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" dir="rtl">
          <div className="w-full max-w-md bg-[#112240] text-slate-100 rounded-2xl p-8 border border-[#1E3A5F] shadow-2xl space-y-5">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-600 mx-auto flex items-center justify-center shadow-xl border border-amber-400/40 font-bold">
                <KeyRound className="w-6 h-6 text-white" />
              </div>
              <h2 className="text-xl font-bold text-white">تعيين كلمة مرور جديدة</h2>
              <p className="text-xs text-slate-400">أدخل كلمة المرور الجديدة لحسابك</p>
            </div>

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              {resetError && (
                <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs text-center font-bold">
                  {resetError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 block">كلمة المرور الجديدة</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-4 py-2.5 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  placeholder="••••••••"
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 block">تأكيد كلمة المرور</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-4 py-2.5 bg-[#0A192F] border border-[#1E3A5F] rounded-xl text-sm text-white focus:outline-none focus:border-blue-500"
                  placeholder="••••••••"
                  dir="ltr"
                />
              </div>

              <button
                type="submit"
                disabled={resetLoading}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-[#0A6ED1] hover:from-blue-500 hover:to-blue-600 text-white font-bold rounded-xl transition disabled:opacity-50"
              >
                {resetLoading ? "جاري الحفظ..." : "حفظ كلمة المرور الجديدة"}
              </button>
            </form>
          </div>
        </div>
      )}
        </PlanProvider>
    ); 
  } 
