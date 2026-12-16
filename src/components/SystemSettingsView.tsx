import React, { useState } from "react";
import {
  Settings,
  Building2,
  Coins,
  ShieldCheck,
  Users,
  Sparkles,
  Database,
  Save,
  CheckCircle2,
  RotateCcw,
  Download,
  Upload,
  Lock,
  Calendar,
  Package,
  Palette,
  Sun,
  Moon,
  Check,
  Sliders,
  Eye,
  LogOut,
  History,
  AlertTriangle,
  Store,
  Award,
  Crown,
} from "lucide-react";
import { BackButton } from "./common/BackButton";
import {
  CurrencyCode,
  CurrencyInfo,
  ERPUser,
  SystemSettings,
  InventoryItem,
  StockMovement,
  UnavailableItemRequest,
  ERPRole,
} from "../types/erp";
import {
  formatGregorianDate,
  formatHijriDate,
  formatDualDate,
  setActiveCalendarType,
} from "../utils/calendarUtils";
import { CurrencySettingsView } from "./CurrencySettingsView";
import { InventorySettingsSubView } from "./InventorySettingsSubView";
import { RoleAndPermissionsManager } from "./RoleAndPermissionsManager";
import { ScheduledBackupView } from "./ScheduledBackupView";
import {
  exportERPDataAsJSON,
  importERPDataFromJSON,
  ERPFullState,
} from "../services/erpStorage";
import { ThemeManager } from "../services/themeManager";
import { PREDEFINED_THEMES, ThemeConfig } from "../types/theme";
import { SecuritySessionsAndAuditView } from "./SecuritySessionsAndAuditView";
import { CentralAuditLogsView } from "./CentralAuditLogsView";
import { CentralAuditLogService } from "../services/centralAuditLogService";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { FiscalYearClosingView } from "./FiscalYearClosingView";
import { StoreOrdersManager } from "./store/StoreOrdersManager";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";
import { LoyaltyProgramsView } from "./LoyaltyProgramsView";
import { TenantPointsSubscriptionView } from "./TenantPointsSubscriptionView";

interface SystemSettingsViewProps {
  systemSettings: SystemSettings;
  onUpdateSystemSettings: (newSettings: SystemSettings) => void;
  currencies: CurrencyInfo[];
  onUpdateCurrencies: (currencies: CurrencyInfo[]) => void;
  currentUser: ERPUser;
  onSwitchUser: (user: ERPUser) => void;
  onResetAllData: () => void;
  fullState: ERPFullState;
  onLogout?: () => void;
  inventoryItems?: InventoryItem[];
  stockMovements?: StockMovement[];
  unavailableRequests?: UnavailableItemRequest[];
  displayCurrency?: CurrencyCode;
  onAddUnavailableRequest?: (req: UnavailableItemRequest) => void;
  onUpdateUnavailableRequest?: (req: UnavailableItemRequest) => void;
  onDeleteUnavailableRequest?: (id: string) => void;
  roles?: ERPRole[];
  usersList?: ERPUser[];
  onUpdateRoles?: (roles: ERPRole[]) => void;
  onUpdateUsersList?: (users: ERPUser[]) => void;
}

const SETTINGS_TABS = [
  { id: "COMPANY", label: "بيانات الشركة", full: "بيانات الشركة والمنشأة", icon: Building2 },
  { id: "CURRENCIES", label: "العملات", full: "إدارة العملات والأسعار", icon: Coins },
  { id: "POLICIES", label: "السياسات", full: "الضوابط والسياسات المحاسبية", icon: ShieldCheck },
  { id: "USERS", label: "المستخدمون", full: "المستخدمين والصلاحيات", icon: Users },
  { id: "AI", label: "الذكاء المالي", full: "إعدادات الذكاء المالي المتقدم", icon: Sparkles },
  { id: "BACKUP", label: "النسخ الاحتياطي", full: "النسخ الاحتياطي والصيانة", icon: Database },
  { id: "INVENTORY_SETTINGS", label: "المخزون", full: "إعدادات وتقارير المخزون", icon: Package },
  { id: "THEME_COLORS", label: "المظهر", full: "المظهر والألوان (SAP Fiori)", icon: Palette },
  { id: "SIGNATURE", label: "التوقيع", full: "إعدادات التوقيع الإلكتروني", icon: Check },
  { id: "SECURITY_AUDIT", label: "الجلسات", full: "مراقبة الجلسات وتدقيق الأمان", icon: ShieldCheck },
  { id: "AUDIT_LOGS", label: "السجلات", full: "سجل تدقيق العمليات (Audit Logs)", icon: History },
  { id: "FISCAL_CLOSING", label: "إغلاق السنة", full: "إغلاق السنة المالية والترحيل", icon: Lock },
  { id: "STORE", label: "المتجر الإلكتروني", full: "إعدادات المتجر الإلكتروني والتواصل الاجتماعي", icon: Store },
  { id: "LOYALTY", label: "نقاط الولاء", full: "نظام نقاط الولاء (FUE) والربط المحاسبي", icon: Award },
  { id: "SUBSCRIPTION", label: "الاشتراك بالنقاط", full: "اشتراك المنشأة بالنقاط وتفعيل الوحدات", icon: Crown },
] as const;

type SettingsTabId = typeof SETTINGS_TABS[number]["id"];

export const SystemSettingsView: React.FC<SystemSettingsViewProps> = ({
  systemSettings,
  onUpdateSystemSettings,
  currencies,
  onUpdateCurrencies,
  currentUser,
  onSwitchUser,
  onResetAllData,
  fullState,
  onLogout,
  inventoryItems = [],
  stockMovements = [],
  unavailableRequests = [],
  displayCurrency = "YER_SANAA",
  onAddUnavailableRequest = () => {},
  onUpdateUnavailableRequest = () => {},
  onDeleteUnavailableRequest = () => {},
  roles = fullState.roles || [],
  usersList = fullState.usersList || [],
  onUpdateRoles = () => {},
  onUpdateUsersList = () => {},
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const resolveActiveSlug = React.useCallback(() => {
    try {
      const fromService =
        TenantIsolationService.resolveActiveTenant() || TenantIsolationService.getActiveTenant();
      if (fromService && fromService.trim()) return fromService.trim().toLowerCase();
    } catch {}
    return localStorage.getItem("medo_active_tenant_slug") || "al-slam-con";
  }, []);

  const [activeTab, setActiveTab] = useState<SettingsTabId>(() => {
    if (typeof window !== "undefined") {
      try {
        if (sessionStorage.getItem("medo_open_settings_subtab") === "SUBSCRIPTION") {
          sessionStorage.removeItem("medo_open_settings_subtab");
          return "SUBSCRIPTION";
        }
      } catch {}
    }
    return "COMPANY";
  });

  React.useEffect(() => {
    const handleOpenSub = () => setActiveTab("SUBSCRIPTION");
    window.addEventListener("medo:open_subscription_tab", handleOpenSub);
    return () => window.removeEventListener("medo:open_subscription_tab", handleOpenSub);
  }, []);
  const [formData, setFormData] = useState<SystemSettings>(() => {
    try {
      const slug =
        TenantIsolationService.resolveActiveTenant() ||
        TenantIsolationService.getActiveTenant() ||
        localStorage.getItem("medo_active_tenant_slug") ||
        "al-slam-con";
      const rawCache = localStorage.getItem(`medo_tenant_settings_${slug}`);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (parsed && typeof parsed === "object") {
          const { _savedAt, ...cleanCached } = parsed;
          return { ...systemSettings, ...cleanCached };
        }
      }
    } catch {}
    return { ...systemSettings };
  });
  const hasHydratedFromCloudRef = React.useRef(false);

  React.useEffect(() => {
    if (!hasHydratedFromCloudRef.current) {
      setFormData((prev) => ({ ...systemSettings, ...prev }));
    }
  }, [systemSettings]);

  // 🟢 جلب إعدادات المنشأة من السحابة أولاً (جدول tenants ثم tenant_states)، واستخدام localStorage فقط كاحتياط
  React.useEffect(() => {
    let isCancelled = false;
    const fetchTenantSettings = async () => {
      const activeSlug = resolveActiveSlug();
      let cachedClean: Partial<SystemSettings> = {};
      try {
        const rawCache = localStorage.getItem(`medo_tenant_settings_${activeSlug}`);
        if (rawCache) {
          const parsed = JSON.parse(rawCache);
          if (parsed && typeof parsed === "object") {
            const { _savedAt, ...rest } = parsed;
            cachedClean = rest;
          }
        }
      } catch {}

      try {
        const [tenantRes, stateRes] = await Promise.all([
          supabase
            .from("tenants")
            .select("name_ar, name_en, phone, email, address, updated_at")
            .eq("tenant_slug", activeSlug)
            .maybeSingle(),
          supabase
            .from("tenant_states")
            .select("state_data, updated_at")
            .eq("tenant_slug", activeSlug)
            .maybeSingle(),
        ]);

        if (isCancelled) return;

        if (tenantRes.error) {
          console.error("[SystemSettingsView] tenants fetch error:", tenantRes.error);
        }
        if (stateRes.error) {
          console.error("[SystemSettingsView] tenant_states fetch error:", stateRes.error);
        }

        const tenantRow: any = !tenantRes.error && tenantRes.data ? tenantRes.data : null;
        const cloudSettings: any =
          !stateRes.error && stateRes.data?.state_data?.systemSettings
            ? stateRes.data.state_data.systemSettings
            : null;

        const hasCloudData = Boolean(tenantRow || cloudSettings);
        const baseSnapshot = { ...systemSettings };

        // إذا وُجدت بيانات في السحابة، نملأ الحقول بها أولاً؛ وإذا لم توجد، نستخدم localStorage كاحتياط
        const merged: SystemSettings = hasCloudData
          ? {
              ...baseSnapshot,
              ...(cloudSettings || {}),
              companyNameAr:
                tenantRow?.name_ar || cloudSettings?.companyNameAr || baseSnapshot.companyNameAr,
              companyNameEn:
                tenantRow?.name_en || cloudSettings?.companyNameEn || baseSnapshot.companyNameEn,
              phone: tenantRow?.phone ?? cloudSettings?.phone ?? baseSnapshot.phone,
              email: tenantRow?.email ?? cloudSettings?.email ?? baseSnapshot.email,
              address: tenantRow?.address ?? cloudSettings?.address ?? baseSnapshot.address,
              commercialRegister:
                cloudSettings?.commercialRegister ||
                tenantRow?.commercial_reg ||
                baseSnapshot.commercialRegister,
              taxNumber:
                cloudSettings?.taxNumber ||
                tenantRow?.tax_number ||
                baseSnapshot.taxNumber,
            }
          : {
              ...baseSnapshot,
              ...cachedClean,
            };

        hasHydratedFromCloudRef.current = true;
        setFormData(merged);

        if (hasCloudData) {
          try {
            localStorage.setItem(
              `medo_tenant_settings_${activeSlug}`,
              JSON.stringify({
                ...merged,
                _savedAt: tenantRow?.updated_at || cloudSettings?.updatedAt || new Date().toISOString(),
              })
            );
            if (merged.companyNameAr?.trim()) {
              localStorage.setItem("medo_active_tenant_name", merged.companyNameAr.trim());
            }
          } catch {}
        }

        const hasDiff =
          merged.companyNameAr !== systemSettings.companyNameAr ||
          merged.companyNameEn !== systemSettings.companyNameEn ||
          merged.phone !== systemSettings.phone ||
          merged.email !== systemSettings.email ||
          merged.address !== systemSettings.address ||
          merged.commercialRegister !== systemSettings.commercialRegister ||
          merged.taxNumber !== systemSettings.taxNumber;

        if (hasDiff) {
          onUpdateSystemSettings(merged);
        }
      } catch (err) {
        console.warn("[SystemSettingsView] Failed to fetch tenant settings, using localStorage fallback:", err);
        if (!isCancelled && Object.keys(cachedClean).length > 0) {
          hasHydratedFromCloudRef.current = true;
          setFormData({ ...systemSettings, ...cachedClean });
        }
      }
    };
    fetchTenantSettings();
    return () => {
      isCancelled = true;
    };
  }, [resolveActiveSlug]);

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [cloudSyncWarning, setCloudSyncWarning] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [fiscalValidationError, setFiscalValidationError] = useState<string | null>(null);
  const [fiscalStatus, setFiscalStatus] = useState<"OPEN" | "CLOSED" | "REOPENED" | "LOADING">("OPEN");
  const [fiscalClosingsList, setFiscalClosingsList] = useState<any[]>([]);

  React.useEffect(() => {
    let isCancelled = false;
    const loadFiscalClosingStatus = async () => {
      const start = formData.fiscalYearStart;
      const end = formData.fiscalYearEnd;
      if (!start || !end) return;

      setFiscalStatus("LOADING");
      try {
        const activeSlug = localStorage.getItem("medo_active_tenant_slug") || "al-slam-con";
        const { data, error } = await supabase
          .from("fiscal_year_closings")
          .select("*")
          .eq("tenant_slug", activeSlug)
          .order("period_end", { ascending: false });

        if (!isCancelled && !error && Array.isArray(data)) {
          setFiscalClosingsList(data);
          const matched = data.find(
            (row: any) => row.period_start === start && row.period_end === end
          );
          if (matched?.is_closed) {
            setFiscalStatus("CLOSED");
          } else if (matched?.status === "REOPENED") {
            setFiscalStatus("REOPENED");
          } else {
            setFiscalStatus("OPEN");
          }
        } else if (!isCancelled) {
          setFiscalStatus("OPEN");
        }
      } catch {
        if (!isCancelled) setFiscalStatus("OPEN");
      }
    };

    loadFiscalClosingStatus();
    return () => {
      isCancelled = true;
    };
  }, [formData.fiscalYearStart, formData.fiscalYearEnd, activeTab]);

  const [activeTheme, setActiveTheme] = useState<ThemeConfig>(() => ThemeManager.getActiveTheme());
  const [themeColors, setThemeColors] = useState({
    primaryColor: activeTheme.colors.primaryColor,
    secondaryColor: activeTheme.colors.secondaryColor,
    backgroundColor: activeTheme.colors.backgroundColor,
    cardBackgroundColor: activeTheme.colors.cardBackgroundColor,
    textColor: activeTheme.colors.textColor,
    borderColor: activeTheme.colors.borderColor,
  });
  const [themeChangeSuccess, setThemeChangeSuccess] = useState(false);

  const handleSelectPredefinedTheme = (themeId: string) => {
    const selected = PREDEFINED_THEMES.find((t) => t.id === themeId);
    if (selected) {
      ThemeManager.applyTheme(selected, true);
      setActiveTheme(selected);
      setThemeColors({
        primaryColor: selected.colors.primaryColor,
        secondaryColor: selected.colors.secondaryColor,
        backgroundColor: selected.colors.backgroundColor,
        cardBackgroundColor: selected.colors.cardBackgroundColor,
        textColor: selected.colors.textColor,
        borderColor: selected.colors.borderColor,
      });
      setThemeChangeSuccess(true);
      setTimeout(() => setThemeChangeSuccess(false), 3000);
    }
  };

  const handleSaveCustomColors = (e: React.FormEvent) => {
    e.preventDefault();
    const updatedTheme: ThemeConfig = {
      ...activeTheme,
      id: `custom_${Date.now()}`,
      nameAr: "ثيم مخصص (لوحة الإعدادات)",
      isCustom: true,
      colors: {
        ...activeTheme.colors,
        primaryColor: themeColors.primaryColor,
        secondaryColor: themeColors.secondaryColor,
        backgroundColor: themeColors.backgroundColor,
        cardBackgroundColor: themeColors.cardBackgroundColor,
        textColor: themeColors.textColor,
        borderColor: themeColors.borderColor,
      },
      updatedAt: new Date().toISOString(),
    };
    ThemeManager.saveCustomTheme(updatedTheme);
    ThemeManager.applyTheme(updatedTheme, true);
    setActiveTheme(updatedTheme);
    setThemeChangeSuccess(true);
    setTimeout(() => setThemeChangeSuccess(false), 3000);
  };

  const handleResetToHorizon = () => {
    const horizon = PREDEFINED_THEMES[0];
    ThemeManager.applyTheme(horizon, true);
    setActiveTheme(horizon);
    setThemeColors({
      primaryColor: horizon.colors.primaryColor,
      secondaryColor: horizon.colors.secondaryColor,
      backgroundColor: horizon.colors.backgroundColor,
      cardBackgroundColor: horizon.colors.cardBackgroundColor,
      textColor: horizon.colors.textColor,
      borderColor: horizon.colors.borderColor,
    });
    setThemeChangeSuccess(true);
    setTimeout(() => setThemeChangeSuccess(false), 3000);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFiscalValidationError(null);
    setCloudSyncWarning(null);

    if (formData.fiscalYearStart && formData.fiscalYearEnd && formData.fiscalYearStart >= formData.fiscalYearEnd) {
      setFiscalValidationError("تاريخ بداية السنة المالية يجب أن يكون أقدم من تاريخ نهاية السنة المالية.");
      return;
    }

    const activeSlug = resolveActiveSlug();
    const savedAt = new Date().toISOString();
    const settingsToPersist: SystemSettings & { updatedAt?: string } = {
      ...formData,
      updatedAt: savedAt,
    };

    const cloudErrors: string[] = [];
    let tenantsSaved = false;

    // 1. الحفظ المزدوج في جدول tenants أولاً (مع onConflict: 'tenant_slug')
    try {
      const { data: tenantUpsertData, error: tenantUpsertError } = await supabase
        .from('tenants')
        .upsert(
          {
            tenant_slug: activeSlug,
            name_ar: formData.companyNameAr,
            name_en: formData.companyNameEn,
            phone: formData.phone,
            email: formData.email,
            address: formData.address,
            updated_at: savedAt,
          },
          { onConflict: 'tenant_slug' }
        )
        .select('tenant_slug');

      if (tenantUpsertError) {
        console.error("[SystemSettings] tenants upsert error:", tenantUpsertError);
        cloudErrors.push(`tenants: ${tenantUpsertError.message}`);
      } else if (!tenantUpsertData || tenantUpsertData.length === 0) {
        console.error("[SystemSettings] tenants upsert returned empty data (possible RLS restriction)");
        cloudErrors.push("tenants: لم يتم تأكيد الحفظ (تحقق من سياسة RLS)");
      } else {
        tenantsSaved = true;
      }
    } catch (err: any) {
      console.error("[SystemSettings] Failed to upsert tenants row to Supabase:", err);
      cloudErrors.push(`tenants: ${err?.message || "خطأ اتصال"}`);
    }

    // 2. مزامنة باقي الإعدادات مع tenant_states
    try {
      const { data: existingStateRow, error: stateReadError } = await supabase
        .from('tenant_states')
        .select('state_data')
        .eq('tenant_slug', activeSlug)
        .maybeSingle();

      if (stateReadError) {
        console.error("[SystemSettings] tenant_states read error:", stateReadError);
      }

      const baseStateData =
        existingStateRow?.state_data && typeof existingStateRow.state_data === 'object'
          ? existingStateRow.state_data
          : fullState || {};

      const nextStateData = {
        ...baseStateData,
        systemSettings: {
          ...(baseStateData.systemSettings || {}),
          ...settingsToPersist,
        },
      };

      const { data: stateUpsertData, error: stateError } = await supabase
        .from('tenant_states')
        .upsert(
          {
            tenant_slug: activeSlug,
            state_data: nextStateData,
            updated_at: savedAt,
          },
          { onConflict: 'tenant_slug' }
        )
        .select('tenant_slug');

      if (stateError) {
        console.error("[SystemSettings] Error saving tenant_states to Supabase:", stateError);
        cloudErrors.push(`tenant_states: ${stateError.message}`);
      } else if (!stateUpsertData || stateUpsertData.length === 0) {
        console.error("[SystemSettings] tenant_states upsert returned empty data (possible RLS restriction)");
        cloudErrors.push("tenant_states: لم يتم تأكيد الحفظ (تحقق من سياسة RLS)");
      }
    } catch (err: any) {
      console.error("[SystemSettings] Failed to connect to Supabase tenant_states:", err);
      cloudErrors.push(`tenant_states: ${err?.message || "خطأ اتصال"}`);
    }

    // 3. حفظ الذاكرة المحلية وتحديث App.tsx فقط بعد إتمام الحفظ في Supabase لتجنب سباق البيانات
    try {
      localStorage.setItem(
        `medo_tenant_settings_${activeSlug}`,
        JSON.stringify({ ...settingsToPersist, _savedAt: savedAt })
      );
      localStorage.setItem(
        `medo_fiscal_period_${activeSlug}`,
        JSON.stringify({
          fiscalYearStart: formData.fiscalYearStart,
          fiscalYearEnd: formData.fiscalYearEnd,
          baseCurrency: formData.baseCurrency,
          updatedAt: savedAt,
        })
      );
    } catch {}

    if (tenantsSaved) {
      onUpdateSystemSettings(settingsToPersist);
    } else if (cloudErrors.length > 0) {
      setCloudSyncWarning(`⚠️ تعذر تأكيد الحفظ في السحابة (${cloudErrors.join(" | ")}).`);
    }

    if (formData.companyNameAr && formData.companyNameAr.trim()) {
      const cleanName = formData.companyNameAr.trim();
      localStorage.setItem("medo_active_tenant_name", cleanName);
      try {
        window.dispatchEvent(
          new CustomEvent("tenant_switched", {
            detail: { tenantName: cleanName },
          })
        );
      } catch {}
    }

    if (formData.calendarType) {
      setActiveCalendarType(formData.calendarType);
    }

    CentralAuditLogService.getInstance().logSettingsAction(
      "بيانات المنشأة والسياسات",
      "UPDATE",
      currentUser,
      undefined,
      `تم تحديث وحفظ بيانات المنشأة (${formData.companyNameAr}) والفترة المالية (${formData.fiscalYearStart} إلى ${formData.fiscalYearEnd}) بنجاح`
    );
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const importedState = await importERPDataFromJSON(file);
      if (importedState) {
        if ((importedState as any).systemSettings) {
          setFormData((prev) => ({ ...prev, ...(importedState as any).systemSettings }));
          onUpdateSystemSettings((importedState as any).systemSettings);
        }
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      } else {
        setCloudSyncWarning("ملف النسخة الاحتياطية غير صالح أو تالف.");
      }
    } catch (err) {
      console.error("[SystemSettings] Backup import failed:", err);
      setCloudSyncWarning("حدث خطأ أثناء قراءة ملف النسخة الاحتياطية.");
    } finally {
      setImporting(false);
    }
  };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات الإعدادات...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("SETTINGS")) {
    return (
      <Unauthorized
        moduleKey="SETTINGS"
        moduleName="إعدادات المنشأة والنظام"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 space-y-4 p-2 sm:p-4" dir="rtl">

      {/* 🟢 Toast Notification */}
      {saveSuccess && !cloudSyncWarning && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2 bg-emerald-600 border-2 border-emerald-400 text-white px-6 py-3 rounded-2xl text-sm font-bold shadow-2xl animate-in slide-in-from-top-3">
          <CheckCircle2 className="w-5 h-5" />
          <span>تم حفظ الإعدادات محلياً وسحابياً بنجاح!</span>
        </div>
      )}

      {cloudSyncWarning && (
        <div className="bg-amber-950/90 border border-amber-500/60 text-amber-200 px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{cloudSyncWarning}</span>
          </div>
          <button
            type="button"
            onClick={() => setCloudSyncWarning(null)}
            className="text-amber-300 hover:text-white px-2 py-0.5 rounded bg-amber-900/50"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 p-5 rounded-2xl shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1E3A8A] to-[#0A192F] flex items-center justify-center text-[#C9A227] shadow-lg shadow-[#1E3A8A]/40 border border-[#C9A227]/30">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-white">إعدادات النظام الشاملة</h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C9A227]/20 text-[#C9A227] border border-[#C9A227]/40">
                SAP Fiori Dark
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">تهيئة المنشأة، السياسات، الصلاحيات والنسخ الاحتياطي</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onLogout && (
            <button
              onClick={onLogout}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-lg shadow-rose-600/30 transition-all shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          )}
          <BackButton variant="close" />
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-2 rounded-2xl sticky top-2 z-20 shadow-lg shadow-black/50">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'thin' }}>
          {SETTINGS_TABS.map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                title={tab.full}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                  isActive
                    ? "bg-[#1E3A8A] text-white shadow-md shadow-[#1E3A8A]/50 border border-[#C9A227]/30"
                    : "text-slate-400 hover:bg-[#0A192F] hover:text-white"
                }`}
              >
                <TabIcon className={`w-4 h-4 ${isActive ? 'text-[#C9A227]' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===== TAB: COMPANY ===== */}
      {activeTab === "COMPANY" && (
        <form onSubmit={handleSaveSettings} className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#C9A227]" />
                معلومات وبيانات المنشأة التجارية
              </h3>
              <p className="text-xs text-slate-400">تظهر هذه البيانات في ترويسات التقارير والسندات المطبوعة</p>
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs shadow-lg shadow-[#1E3A8A]/40 transition-all shrink-0 border border-[#C9A227]/30"
            >
              <Save className="w-4 h-4 text-[#C9A227]" />
              حفظ التغييرات
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">اسم المنشأة باللغة العربية *</label>
              <input
                type="text"
                value={formData.companyNameAr}
                onChange={(e) => setFormData({ ...formData, companyNameAr: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">اسم المنشأة بالإنجليزية</label>
              <input
                type="text"
                value={formData.companyNameEn}
                onChange={(e) => setFormData({ ...formData, companyNameEn: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227] dir-ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">الرقم الضريبي</label>
              <input
                type="text"
                value={formData.taxNumber}
                onChange={(e) => setFormData({ ...formData, taxNumber: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-mono font-bold text-[#C9A227] focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">رقم السجل التجاري</label>
              <input
                type="text"
                value={formData.commercialRegister}
                onChange={(e) => setFormData({ ...formData, commercialRegister: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">هاتف التواصل</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#C9A227] dir-ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">البريد الإلكتروني</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#C9A227] dir-ltr"
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-slate-300">العنوان والفرع الرئيسي</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          <div className="border-t border-[#1E3A8A]/50 pt-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#C9A227]" />
                  إعدادات السنة المالية والعملة الأساسية
                </h4>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    fiscalStatus === "CLOSED"
                      ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                      : fiscalStatus === "REOPENED"
                      ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                      : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                  }`}
                >
                  {fiscalStatus === "LOADING"
                    ? "جاري التحقق..."
                    : fiscalStatus === "CLOSED"
                    ? "فترة مالية مغلقة"
                    : fiscalStatus === "REOPENED"
                    ? "مُعاد فتحها"
                    : "فترة مالية مفتوحة"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("FISCAL_CLOSING")}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-[#C9A227] to-[#b08c1e] hover:brightness-110 text-[#0A192F] font-black rounded-xl text-xs shadow-lg shadow-[#C9A227]/20 transition-all shrink-0"
              >
                <Lock className="w-4 h-4" />
                <span>إغلاق السنة المالية</span>
              </button>
            </div>

            {fiscalValidationError && (
              <div className="flex items-center gap-2 bg-rose-500/15 border border-rose-500/40 text-rose-300 px-4 py-2.5 rounded-xl text-xs font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{fiscalValidationError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">العملة الأساسية</label>
                <select
                  value={formData.baseCurrency}
                  onChange={(e) => setFormData({ ...formData, baseCurrency: e.target.value as CurrencyCode })}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-bold text-[#C9A227] focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="YER_SANAA">ريال يمني - صنعاء</option>
                  <option value="YER_ADEN">ريال يمني - عدن</option>
                  <option value="USD">دولار أمريكي</option>
                  <option value="SAR">ريال سعودي</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">بداية السنة المالية</label>
                <input
                  type="date"
                  value={formData.fiscalYearStart}
                  onChange={(e) => {
                    setFiscalValidationError(null);
                    setFormData({ ...formData, fiscalYearStart: e.target.value });
                  }}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">نهاية السنة المالية</label>
                <input
                  type="date"
                  value={formData.fiscalYearEnd}
                  onChange={(e) => {
                    setFiscalValidationError(null);
                    setFormData({ ...formData, fiscalYearEnd: e.target.value });
                  }}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-[#1E3A8A]/50 bg-[#0A192F] p-4 rounded-2xl border border-[#1E3A8A]/30 space-y-3">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#C9A227]" />
                نظام التقويم وعرض التواريخ
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, calendarType: "GREGORIAN" })}
                  className={`p-3 rounded-xl border text-right transition-all ${
                    (formData.calendarType || "GREGORIAN") === "GREGORIAN"
                      ? "bg-[#1E3A8A]/50 border-[#C9A227] text-white ring-1 ring-[#C9A227]/40"
                      : "bg-[#112240] border-[#1E3A8A] text-slate-300 hover:border-[#C9A227]/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Sun className="w-4 h-4 text-[#C9A227]" />
                      ميلادي
                    </span>
                    {(formData.calendarType || "GREGORIAN") === "GREGORIAN" && (
                      <CheckCircle2 className="w-4 h-4 text-[#C9A227]" />
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-[#C9A227] mt-1">
                    {formatGregorianDate(new Date(), "full")}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, calendarType: "HIJRI" })}
                  className={`p-3 rounded-xl border text-right transition-all ${
                    formData.calendarType === "HIJRI"
                      ? "bg-[#1E3A8A]/50 border-[#C9A227] text-white ring-1 ring-[#C9A227]/40"
                      : "bg-[#112240] border-[#1E3A8A] text-slate-300 hover:border-[#C9A227]/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <Moon className="w-4 h-4 text-[#C9A227]" />
                      هجري
                    </span>
                    {formData.calendarType === "HIJRI" && (
                      <CheckCircle2 className="w-4 h-4 text-[#C9A227]" />
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-[#C9A227] mt-1">
                    {formatHijriDate(new Date(), "full")}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, calendarType: "DUAL" })}
                  className={`p-3 rounded-xl border text-right transition-all ${
                    formData.calendarType === "DUAL"
                      ? "bg-[#1E3A8A]/50 border-[#C9A227] text-white ring-1 ring-[#C9A227]/40"
                      : "bg-[#112240] border-[#1E3A8A] text-slate-300 hover:border-[#C9A227]/40"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      🌓 مزدوج
                    </span>
                    {formData.calendarType === "DUAL" && (
                      <CheckCircle2 className="w-4 h-4 text-[#C9A227]" />
                    )}
                  </div>
                  <div className="text-[10px] font-mono text-[#C9A227] mt-1">
                    {formatDualDate(new Date(), "compact")}
                  </div>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ===== TAB: CURRENCIES ===== */}
      {activeTab === "CURRENCIES" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <CurrencySettingsView
            currencies={currencies}
            onUpdateExchangeRate={(code, newRate) => {
              const updated = currencies.map((c) =>
                c.code === code ? { ...c, exchangeRateToUSD: newRate } : c
              );
              onUpdateCurrencies(updated);
            }}
            onExecuteForexRevaluation={() => {}}
          />
        </div>
      )}

      {/* ===== TAB: POLICIES ===== */}
      {activeTab === "POLICIES" && (
        <form onSubmit={handleSaveSettings} className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#C9A227]" />
                الضوابط والسياسات المحاسبية
              </h3>
              <p className="text-xs text-slate-400">تطبيق معايير المراجعة الداخلية</p>
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs shadow-lg shadow-[#1E3A8A]/40 transition-all shrink-0 border border-[#C9A227]/30"
            >
              <Save className="w-4 h-4 text-[#C9A227]" />
              حفظ السياسات
            </button>
          </div>

          <div className="space-y-3">
            {[
              { key: "preventUnbalancedJournals", title: "منع ترحيل القيود غير المتوازنة", desc: "يرفض النظام أي قيد غير متوازن." },
              { key: "autoPostApprovedVouchers", title: "الترحيل الآلي للسندات المعتمدة", desc: "توليد قيد يومية تلقائياً." },
              { key: "requireCostCenterForExpenses", title: "ربط مراكز التكلفة إجبارياً", desc: "يلزم باختيار مركز تكلفة عند إدخال مصروف." },
              { key: "allowNegativeCash", title: "السماح بالرصيد السالب للصناديق", desc: "يسمح بالسحب على المكشوف." },
            ].map((policy) => (
              <label
                key={policy.key}
                className="flex items-start gap-3 bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] cursor-pointer hover:border-[#C9A227]/40 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={(formData as any)[policy.key]}
                  onChange={(e) => setFormData({ ...formData, [policy.key]: e.target.checked })}
                  className="mt-1 w-4 h-4 accent-[#C9A227] rounded"
                />
                <div>
                  <div className="text-sm font-bold text-white">{policy.title}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{policy.desc}</div>
                </div>
              </label>
            ))}

            <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] space-y-2">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-[#C9A227]" />
                تاريخ القفل المحاسبي:
              </label>
              <input
                type="date"
                value={formData.closingDate || ""}
                onChange={(e) => setFormData({ ...formData, closingDate: e.target.value })}
                className="w-full md:w-64 bg-[#112240] border border-[#1E3A8A] rounded-xl px-4 py-2 text-xs font-bold text-[#C9A227] focus:outline-none focus:border-[#C9A227]"
              />
              <p className="text-[11px] text-slate-400">يمنع تعديل أي قيود بتاريخ سابق لهذا التاريخ.</p>
            </div>
          </div>
        </form>
      )}

      {/* ===== TAB: USERS ===== */}
      {activeTab === "USERS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <RoleAndPermissionsManager
            roles={roles}
            usersList={usersList}
            currentUser={currentUser}
            onUpdateRoles={onUpdateRoles}
            onUpdateUsersList={onUpdateUsersList}
            onSwitchUser={onSwitchUser}
          />
        </div>
      )}

      {/* ===== TAB: AI ===== */}
      {activeTab === "AI" && (
        <form onSubmit={handleSaveSettings} className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#C9A227]" />
                إعدادات الذكاء المالي
              </h3>
              <p className="text-xs text-slate-400">ضبط نموذج Google Gemini</p>
            </div>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs shadow-lg shadow-[#1E3A8A]/40 transition-all shrink-0 border border-[#C9A227]/30"
            >
              <Save className="w-4 h-4 text-[#C9A227]" />
              حفظ
            </button>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">نموذج الذكاء المالي</label>
              <select
                value={formData.aiModel}
                onChange={(e) => setFormData({ ...formData, aiModel: e.target.value })}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs font-bold text-[#C9A227] focus:outline-none focus:border-[#C9A227]"
              >
                <option value="gemini-3.7-flash">Gemini 3.7 Flash (سريع)</option>
                <option value="gemini-3.5-pro">Gemini 3.5 Pro (عميق)</option>
              </select>
            </div>

            <label className="flex items-start gap-3 bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] cursor-pointer hover:border-[#C9A227]/40">
              <input
                type="checkbox"
                checked={formData.aiAutoValidation}
                onChange={(e) => setFormData({ ...formData, aiAutoValidation: e.target.checked })}
                className="mt-1 w-4 h-4 accent-[#C9A227] rounded"
              />
              <div>
                <div className="text-sm font-bold text-white">التصحيح التلقائي للقيود</div>
                <div className="text-xs text-slate-400 mt-0.5">توجيه المحاسب عند صياغة أي قيد.</div>
              </div>
            </label>
          </div>
        </form>
      )}

      {/* ===== TAB: BACKUP ===== */}
      {activeTab === "BACKUP" && (
        <div className="space-y-6">
          <ScheduledBackupView
            systemSettings={systemSettings}
            onUpdateSystemSettings={onUpdateSystemSettings}
            fullState={fullState}
          />

          <div className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl space-y-6">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-[#C9A227]" />
              تصدير واستعادة البيانات
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] space-y-3">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                  <Download className="w-4 h-4" /> تصدير JSON
                </div>
                <p className="text-xs text-slate-400">ملف شامل بجميع البيانات.</p>
                <button
                  onClick={() => exportERPDataAsJSON(fullState)}
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5"
                >
                  <Download className="w-4 h-4" /> تحميل
                </button>
              </div>

              <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] space-y-3">
                <div className="flex items-center gap-2 text-blue-400 font-bold text-sm">
                  <Upload className="w-4 h-4" /> استعادة
                </div>
                <p className="text-xs text-slate-400">رفع ملف JSON تم تصديره سابقاً.</p>
                <label className="w-full py-2 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 cursor-pointer border border-[#C9A227]/30">
                  <Upload className="w-4 h-4" />
                  {importing ? "جاري الرفع..." : "اختيار ملف"}
                  <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>

              <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] space-y-3">
                <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                  <RotateCcw className="w-4 h-4" /> إعادة ضبط
                </div>
                <p className="text-xs text-slate-400">مسح كل البيانات والعودة للافتراضي.</p>
                <button
                  onClick={onResetAllData}
                  className="w-full py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 font-bold rounded-xl text-xs transition-all"
                >
                  إعادة ضبط النظام
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB: INVENTORY_SETTINGS ===== */}
      {activeTab === "INVENTORY_SETTINGS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <InventorySettingsSubView
            inventoryItems={inventoryItems}
            stockMovements={stockMovements}
            unavailableRequests={unavailableRequests}
            currencies={currencies}
            displayCurrency={displayCurrency}
            onAddUnavailableRequest={onAddUnavailableRequest}
            onUpdateUnavailableRequest={onUpdateUnavailableRequest}
            onDeleteUnavailableRequest={onDeleteUnavailableRequest}
          />
        </div>
      )}

      {/* ===== TAB: LOYALTY ===== */}
      {activeTab === "LOYALTY" && (
        <LoyaltyProgramsView defaultSubTab="SETTINGS" />
      )}

      {/* ===== TAB: SUBSCRIPTION ===== */}
      {activeTab === "SUBSCRIPTION" && (
        <TenantPointsSubscriptionView
          tenantSlug={resolveActiveSlug()}
          userId={currentUser?.email || currentUser?.name || "مدير المنشأة"}
        />
      )}

      {/* ===== TAB: THEME_COLORS ===== */}
      {activeTab === "THEME_COLORS" && (
        <div className="space-y-6">
          {themeChangeSuccess && (
            <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-2 bg-emerald-600 border-2 border-emerald-400 text-white px-6 py-3 rounded-2xl text-sm font-bold shadow-2xl animate-in slide-in-from-top-3">
              <CheckCircle2 className="w-5 h-5" />
              <span>تم تطبيق الألوان بنجاح!</span>
            </div>
          )}

          <div className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#C9A227]" />
                الثيمات المعتمدة (SAP Fiori)
              </h3>
              <button
                type="button"
                onClick={handleResetToHorizon}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#0A192F] hover:bg-[#1E3A8A] text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#C9A227]" />
                استعادة الافتراضي
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {PREDEFINED_THEMES.map((theme) => {
                const isSelected = activeTheme.id === theme.id;
                return (
                  <div
                    key={theme.id}
                    onClick={() => handleSelectPredefinedTheme(theme.id)}
                    className={`cursor-pointer p-4 rounded-2xl border transition-all space-y-3 ${
                      isSelected
                        ? "bg-[#0A192F] border-[#C9A227] ring-2 ring-[#C9A227]/30"
                        : "bg-[#0A192F]/60 border-[#1E3A8A] hover:border-[#C9A227]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white flex items-center gap-1.5">
                        {theme.mode === "dark" ? <Moon className="w-4 h-4 text-[#C9A227]" /> : <Sun className="w-4 h-4 text-[#C9A227]" />}
                        {theme.nameAr}
                      </span>
                      {isSelected && <Check className="w-4 h-4 text-[#C9A227]" />}
                    </div>
                    <p className="text-[11px] text-slate-400">{theme.descriptionAr}</p>
                    <div className="flex items-center gap-1.5 pt-2 border-t border-[#1E3A8A]/50">
                      <span className="w-5 h-5 rounded-full border border-[#1E3A8A]" style={{ backgroundColor: theme.colors.primaryColor }} />
                      <span className="w-5 h-5 rounded-full border border-[#1E3A8A]" style={{ backgroundColor: theme.colors.secondaryColor }} />
                      <span className="w-5 h-5 rounded-full border border-[#1E3A8A]" style={{ backgroundColor: theme.colors.backgroundColor }} />
                      <span className="w-5 h-5 rounded-full border border-[#1E3A8A]" style={{ backgroundColor: theme.colors.cardBackgroundColor }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSaveCustomColors} className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Sliders className="w-5 h-5 text-[#C9A227]" />
                تخصيص الألوان
              </h3>
              <button
                type="submit"
                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs shadow-lg shadow-[#1E3A8A]/40 shrink-0 border border-[#C9A227]/30"
              >
                <Save className="w-4 h-4 text-[#C9A227]" />
                حفظ وتطبيق
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { key: "primaryColor", label: "اللون الأساسي" },
                { key: "secondaryColor", label: "لون الهوية" },
                { key: "backgroundColor", label: "الخلفية العامة" },
                { key: "cardBackgroundColor", label: "خلفية البطاقات" },
                { key: "textColor", label: "لون النصوص" },
                { key: "borderColor", label: "لون الحدود" },
              ].map((colorField) => (
                <div key={colorField.key} className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] space-y-2">
                  <label className="text-xs font-bold text-slate-200 flex items-center justify-between">
                    {colorField.label}
                    <span className="w-4 h-4 rounded-full border border-[#1E3A8A]" style={{ backgroundColor: (themeColors as any)[colorField.key] }} />
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={(themeColors as any)[colorField.key]}
                      onChange={(e) => setThemeColors((prev) => ({ ...prev, [colorField.key]: e.target.value }))}
                      className="w-10 h-10 p-0.5 rounded-lg bg-[#112240] border border-[#1E3A8A] cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      value={(themeColors as any)[colorField.key]}
                      onChange={(e) => setThemeColors((prev) => ({ ...prev, [colorField.key]: e.target.value }))}
                      className="w-full min-w-0 bg-[#112240] border border-[#1E3A8A] rounded-xl px-2 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#C9A227]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-[#0A192F] p-4 rounded-xl border border-[#1E3A8A] space-y-3">
              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#C9A227]" />
                معاينة مباشرة:
              </div>
              <div
                className="p-4 rounded-xl border"
                style={{
                  backgroundColor: themeColors.cardBackgroundColor,
                  borderColor: themeColors.borderColor,
                  color: themeColors.textColor,
                }}
              >
                <div className="flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: themeColors.borderColor }}>
                  <div className="text-sm font-bold">مجموعة بن زياد التجارية</div>
                  <button
                    type="button"
                    className="px-3 py-1 rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: themeColors.primaryColor }}
                  >
                    زر رئيسي
                  </button>
                </div>
                <div className="mt-2 text-xs">هذا نموذج لمعاينة الألوان قبل الحفظ.</div>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ===== TAB: SIGNATURE ===== */}
      {activeTab === "SIGNATURE" && (
        <form onSubmit={handleSaveSettings} className="bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              ✍️ إعدادات التوقيع الإلكتروني
            </h3>
            <button
              type="submit"
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white font-bold rounded-xl text-xs shadow-lg shadow-[#1E3A8A]/40 shrink-0 border border-[#C9A227]/30"
            >
              <Save className="w-4 h-4 text-[#C9A227]" />
              حفظ التوقيع
            </button>
          </div>

          <div className="space-y-4">
            <label className="text-xs font-bold text-slate-300">نوع التوقيع:</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: "NONE", label: "يدوي ورقي" },
                { id: "TEXT", label: "نصي رقمي" },
                { id: "IMAGE", label: "صورة توقيع" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, signatureType: opt.id as any })}
                  className={`p-3 rounded-xl border text-xs font-bold transition-all ${
                    (formData.signatureType || "TEXT") === opt.id
                      ? "bg-[#1E3A8A]/40 border-[#C9A227] text-[#C9A227]"
                      : "bg-[#0A192F] border-[#1E3A8A] text-slate-400 hover:border-[#C9A227]/40"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {(formData.signatureType || "TEXT") === "TEXT" && (
              <input
                type="text"
                value={formData.signatureText || ""}
                onChange={(e) => setFormData({ ...formData, signatureText: e.target.value })}
                placeholder="مثال: المدير العام: م. زياد بدر"
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            )}

            {(formData.signatureType || "TEXT") === "IMAGE" && (
              <div className="space-y-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => setFormData({ ...formData, signatureImage: reader.result as string });
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="block w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0A192F] file:text-slate-300"
                />
                {formData.signatureImage && (
                  <img src={formData.signatureImage} alt="توقيع" className="max-h-20 bg-white p-2 rounded-lg" />
                )}
              </div>
            )}
          </div>
        </form>
      )}

      {/* ===== TAB: SECURITY_AUDIT ===== */}
      {activeTab === "SECURITY_AUDIT" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <SecuritySessionsAndAuditView currentUser={currentUser} />
        </div>
      )}

      {/* ===== TAB: AUDIT_LOGS ===== */}
      {activeTab === "AUDIT_LOGS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <CentralAuditLogsView
            currentUser={currentUser}
            systemSettings={systemSettings}
          />
        </div>
      )}

      {/* ===== TAB: FISCAL_CLOSING ===== */}
      {activeTab === "FISCAL_CLOSING" && (
        <FiscalYearClosingView
          systemSettings={formData}
          fullState={fullState}
          currentUser={currentUser}
          onBack={() => setActiveTab("COMPANY")}
          onYearClosed={({ nextYearStart, nextYearEnd }) => {
            const updated: SystemSettings = {
              ...formData,
              closingDate: formData.fiscalYearEnd || formData.closingDate,
              fiscalYearStart: nextYearStart,
              fiscalYearEnd: nextYearEnd,
            };
            setFormData(updated);
            onUpdateSystemSettings(updated);
            setFiscalStatus("OPEN");
          }}
        />
      )}

      {/* ===== TAB: STORE ===== */}
      {activeTab === "STORE" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5">
          <StoreOrdersManager
            inventoryItems={inventoryItems}
            systemSettings={formData}
          />
        </div>
      )}
    </div>
  );
};
