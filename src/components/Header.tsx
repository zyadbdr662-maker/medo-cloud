import React, { useState, useEffect } from "react";
import {
  Search, Bell, Calendar, Mic, Rocket, Zap, Cloud, 
  Layers, LogOut, ChevronDown, Menu, ShieldCheck, Coins, AlertTriangle
} from "lucide-react";
import { CurrencyCode, CurrencyInfo, ERPUser, CalendarType } from "../types/erp";
import { LocalSyncEngine } from "../services/localSyncEngine";
import { IS_ADMIN_ENV } from "../config/env";
import { SecurityAuditService, SystemAlert } from "../services/securityAuditService";
import { useCalendar } from "../utils/calendarUtils";
import { AnalogClock } from "./AnalogClock";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { NavTab } from "./Sidebar";
import { ModuleErrorBoundary } from "./common/ModuleErrorBoundary";
import { usePlan } from "../context/PlanContext";
import { supabase } from "../lib/supabaseClient";
import { MeDoLogo } from "./MeDoLogo";
import { OnlineStatusBadge } from "./common/OnlineStatusBadge";
import { checkSubscriptionStatus } from "../services/pointsService";

const isValidArabicTenantDisplay = (name: string | null | undefined, slug: string): boolean => {
  const clean = (name || "").trim();
  if (!clean) return false;
  const low = clean.toLowerCase();
  const s = (slug || "").trim().toLowerCase();
  if (s && (low === s || clean === `منشأة ${slug}` || clean === `شركة ${slug}`)) return false;
  if (low.startsWith("tenant-") || low.startsWith("demo-")) return false;
  return true;
};

interface HeaderProps {
  currencies: CurrencyInfo[];
  selectedCurrency: CurrencyCode;
  setSelectedCurrency: (c: CurrencyCode) => void;
  currentUser: ERPUser;
  setCurrentUser: (u: ERPUser) => void;
  onOpenAi: () => void;
  onOpenVoiceSearch?: () => void;
  onOpenGlobalSearch?: (initialQ?: string) => void;
  onOpenQuickAction: (actionType: "JOURNAL" | "RECEIPT" | "PAYMENT" | "INVOICE") => void;
  onExportData: () => void;
  onImportData: () => void;
  onResetData: () => void;
  setActiveTab: (tab: NavTab) => void;
  unbalancedJournalsCount: number;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
  onLogout?: () => void;
  onOpenOnboarding?: () => void;
  onOpenSystemUpdate?: () => void;
  onRefreshData?: () => void;
  isRefreshing?: boolean;
  isAdminUnlocked?: boolean;
  onLockAdmin?: () => void;
  onOpenTrialManager?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currencies,
  selectedCurrency,
  setSelectedCurrency,
  currentUser,
  onOpenVoiceSearch,
  onOpenGlobalSearch,
  setActiveTab,
  onLogout,
  onOpenTrialManager,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isToolsOpen, setIsToolsOpen] = useState(false); 
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const { calendarType, setCalendarType } = useCalendar();
  const { currentPoints, fueMaxPoints, isLowPoints, openUpgradeModal } = usePlan();
  const [subExpiredBanner, setSubExpiredBanner] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      const raw = localStorage.getItem("medo_subscription_status");
      if (!raw) return false;
      if (raw.trim().startsWith("{")) {
        const parsed = JSON.parse(raw);
        return parsed?.active === false;
      }
      return raw === "EXPIRED" || raw === "CANCELLED";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let mounted = true;
    const syncSubBannerFromStorageOrCloud = async (explicitSlug?: string) => {
      try {
        const raw = localStorage.getItem("medo_subscription_status");
        if (raw && raw.trim().startsWith("{")) {
          const parsed = JSON.parse(raw);
          if (mounted) setSubExpiredBanner(parsed?.active === false);
        }
        const slug = (
          explicitSlug ||
          TenantIsolationService.resolveActiveTenant() ||
          localStorage.getItem("medo_active_tenant_slug") ||
          ""
        )
          .trim()
          .toLowerCase();
        if (slug) {
          const check = await checkSubscriptionStatus(slug);
          if (mounted) {
            setSubExpiredBanner(!check.active);
          }
          localStorage.setItem(
            "medo_subscription_status",
            JSON.stringify({
              active: check.active,
              planId: check.planId,
              endDate: check.endDate || null,
              daysLeft: check.daysLeft ?? 0,
            })
          );
        }
      } catch {
        // ignore
      }
    };

    void syncSubBannerFromStorageOrCloud();
    const onSubUpdated = (e: any) => {
      if (e?.detail && typeof e.detail.active === "boolean") {
        setSubExpiredBanner(!e.detail.active);
      } else {
        void syncSubBannerFromStorageOrCloud();
      }
    };
    const onTenantSwitch = (e: any) => {
      const nextSlug = e?.detail?.tenantId || e?.detail?.slug;
      void syncSubBannerFromStorageOrCloud(nextSlug);
    };
    window.addEventListener("medo:subscription_updated", onSubUpdated);
    window.addEventListener("tenant_switched", onTenantSwitch);
    window.addEventListener("storage", onSubUpdated);
    return () => {
      mounted = false;
      window.removeEventListener("medo:subscription_updated", onSubUpdated);
      window.removeEventListener("tenant_switched", onTenantSwitch);
      window.removeEventListener("storage", onSubUpdated);
    };
  }, []);
  const [resolvedTenantName, setResolvedTenantName] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    const slug =
      TenantIsolationService.resolveActiveTenant() ||
      localStorage.getItem("medo_active_tenant_slug") ||
      "";
    const stored = localStorage.getItem("medo_active_tenant_name");
    if (isValidArabicTenantDisplay(stored, slug)) return stored!.trim();
    const detailsName = TenantIsolationService.getActiveTenantDetails(slug)?.nameAr;
    if (isValidArabicTenantDisplay(detailsName, slug)) return detailsName!.trim();
    return "";
  });

  useEffect(() => {
    let mounted = true;
    const loadArabicTenantName = async (explicitSlug?: string) => {
      const slug = (
        explicitSlug ||
        TenantIsolationService.resolveActiveTenant() ||
        localStorage.getItem("medo_active_tenant_slug") ||
        ""
      )
        .trim()
        .toLowerCase();
      if (!slug) return;

      const storedName = localStorage.getItem("medo_active_tenant_name");
      if (isValidArabicTenantDisplay(storedName, slug) && mounted) {
        setResolvedTenantName(storedName!.trim());
      }

      try {
        const { data: tenantRow, error: tenantErr } = await supabase
          .from("tenants")
          .select("name_ar")
          .eq("tenant_slug", slug)
          .maybeSingle();

        let cloudName = !tenantErr && tenantRow?.name_ar ? String(tenantRow.name_ar).trim() : "";

        if (!isValidArabicTenantDisplay(cloudName, slug)) {
          const { data: phRow } = await supabase
            .from("pharmacy_settings")
            .select("pharmacy_name")
            .eq("tenant_slug", slug)
            .maybeSingle();
          if (phRow?.pharmacy_name) {
            cloudName = String(phRow.pharmacy_name).trim();
          }
        }

        if (isValidArabicTenantDisplay(cloudName, slug)) {
          localStorage.setItem("medo_active_tenant_name", cloudName);
          if (mounted) setResolvedTenantName(cloudName);
        }
      } catch {
        // graceful fallback
      }
    };

    void loadArabicTenantName();
    const handleTenantUpdate = (e: any) => {
      const nextSlug = e?.detail?.tenantId || e?.detail?.slug;
      void loadArabicTenantName(nextSlug);
    };
    window.addEventListener("tenant_switched", handleTenantUpdate);
    window.addEventListener("tenants_updated", handleTenantUpdate);
    window.addEventListener("storage", handleTenantUpdate);
    return () => {
      mounted = false;
      window.removeEventListener("tenant_switched", handleTenantUpdate);
      window.removeEventListener("tenants_updated", handleTenantUpdate);
      window.removeEventListener("storage", handleTenantUpdate);
    };
  }, []);

  const fallbackSlugOrName = (() => {
    const slug =
      TenantIsolationService.resolveActiveTenant() ||
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      "";
    const detailsName = TenantIsolationService.getActiveTenantDetails(slug)?.nameAr;
    if (isValidArabicTenantDisplay(detailsName, slug)) return detailsName!.trim();
    return slug || "نظام MeDO ERP";
  })();

  return (
    <>
      {subExpiredBanner && (
        <div
          dir="rtl"
          className="w-full bg-[#EF4444]/15 border-b border-[#EF4444]/50 text-white px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0 z-50"
        >
          <div className="flex items-center gap-2 text-rose-200">
            <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span>اشتراكك انتهى - قم بالترقية بالنقاط لإعادة التفعيل</span>
          </div>
          <button
            type="button"
            onClick={() => {
              try {
                sessionStorage.setItem("medo_open_settings_subtab", "SUBSCRIPTION");
              } catch {}
              setActiveTab("SETTINGS");
              window.dispatchEvent(new CustomEvent("medo:open_subscription_tab"));
            }}
            className="px-3.5 py-1.5 rounded-lg bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-black text-[11px] transition cursor-pointer shrink-0"
          >
            الترقية بالنقاط
          </button>
        </div>
      )}
      <header className="min-h-[64px] bg-[#112240] border-b border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 lg:px-6 py-2 shrink-0 shadow-sm relative z-50" dir="rtl">
      
      {/* 1. الجزء الأيمن: زر القائمة العائمة، الشعار واسم المنشأة */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("toggle_sidebar_drawer"))}
          aria-label="فتح القائمة الجانبية"
          title="القائمة الرئيسية"
          className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-sm touch-manipulation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center justify-center rounded-xl bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shadow-inner shrink-0">
          <MeDoLogo variant="cloud" className="h-10 w-10 rounded-lg" />
        </div>
        <div className="hidden md:flex flex-col min-w-0">
          <span className="text-sm font-bold text-slate-100 truncate">
            {resolvedTenantName || fallbackSlugOrName}
          </span>
          <span className="text-[10px] text-slate-400">المنظومة السحابية المتكاملة</span>
        </div>
      </div>

      {/* 2. الجزء الأوسط: البحث الشامل */}
      <div className="flex-1 max-w-xl px-4 hidden lg:block">
        <div className="relative flex items-center group cursor-pointer" onClick={() => onOpenGlobalSearch?.(searchQuery)}>
          <Search className="w-4 h-4 absolute right-3 text-slate-400 group-hover:text-blue-400 transition-colors" />
          <input
            type="text"
            placeholder="ابحث عن فاتورة، عميل، أو حساب..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] bg-[#0A192F] border border-[#1E3A8A]/50 rounded-lg pr-10 pl-12 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all cursor-pointer"
          />
          <kbd className="absolute left-3 text-[10px] font-mono text-slate-500 bg-[#112240] px-1.5 py-0.5 rounded border border-slate-700">⌘K</kbd>
        </div>
      </div>

      {/* 3. الجزء الأيسر: مؤشر الاتصال، الأدوات، النقاط، الإشعارات، والمستخدم */}
      <div className="flex flex-wrap items-center gap-2 lg:gap-3">
        <OnlineStatusBadge
          tenantSlug={
            TenantIsolationService.resolveActiveTenant() ||
            (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") || undefined : undefined)
          }
        />

        {/* مؤشر رصيد نقاط العمليات (FUE) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openUpgradeModal("PRO", "رصيد نقاط العمليات (FUE)")}
            title="اضغط لترقية الباقة أو شحن رصيد النقاط"
            className={`min-h-[40px] flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer touch-manipulation ${
              isLowPoints
                ? "bg-rose-500/15 border-rose-500/40 text-rose-300 animate-pulse"
                : "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
            }`}
          >
            {isLowPoints ? <AlertTriangle size={14} className="text-rose-400 shrink-0" /> : <Coins size={14} className="text-amber-400 shrink-0" />}
            <span>رصيد النقاط: {currentPoints.toLocaleString("en-US")} / {fueMaxPoints.toLocaleString("en-US")}</span>
          </button>

          {isLowPoints && (
            <button
              type="button"
              onClick={() => openUpgradeModal("PRO", "رصيد النقاط منخفض - يرجى الترقية")}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black shadow-lg shadow-rose-600/25 cursor-pointer"
            >
              ترقية عاجلة
            </button>
          )}
        </div>

        {/* قائمة الأدوات المنسدلة */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsToolsOpen(!isToolsOpen)}
            className="min-h-[44px] flex items-center gap-2 px-3 py-2 bg-[#1E3A8A]/30 hover:bg-[#1E3A8A]/50 text-blue-300 rounded-xl text-xs font-bold transition-all cursor-pointer touch-manipulation"
          >
            <Menu size={16} />
            <span className="hidden md:inline">الأدوات السريعة</span>
            <ChevronDown size={14} className={`transition-transform ${isToolsOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* القائمة المنسدلة */}
          {isToolsOpen && (
            <div className="absolute top-full left-0 mt-2 w-56 bg-[#112240] border border-[#1E3A8A]/50 rounded-xl shadow-2xl overflow-hidden py-1 z-50">
              <DropdownItem onClick={() => { window.dispatchEvent(new Event("open_universal_search")); setIsToolsOpen(false); }} icon={<Search size={14}/>} label="البحث الشامل (200+)" />
              <DropdownItem onClick={() => { window.dispatchEvent(new Event("open_instant_deploy")); setIsToolsOpen(false); }} icon={<Rocket size={14}/>} label="🚀 نشر فوري (Vercel)" />
              {IS_ADMIN_ENV && (
                <DropdownItem onClick={() => { window.dispatchEvent(new Event("open_sovereign_rejuvenation")); setIsToolsOpen(false); }} icon={<Zap size={14}/>} label="⚡ إنعاش سيادي" />
              )}
              <div className="h-px bg-[#1E3A8A]/50 my-1"></div>
              <DropdownItem onClick={() => { setActiveTab("SAAS_PLATFORM"); setIsToolsOpen(false); }} icon={<Cloud size={14}/>} label="المنصة السحابية (SaaS)" />
              <DropdownItem onClick={() => { setActiveTab("INTEGRATED_ERP"); setIsToolsOpen(false); }} icon={<Layers size={14}/>} label="المنظومة المتكاملة" />
            </div>
          )}
        </div>

        {/* البحث الصوتي */}
        <button
          type="button"
          onClick={onOpenVoiceSearch}
          className="min-w-[44px] min-h-[44px] p-2 text-emerald-400 hover:bg-emerald-500/10 rounded-xl transition-colors hidden sm:flex items-center justify-center cursor-pointer touch-manipulation"
          title="البحث الصوتي"
        >
          <Mic size={18} />
        </button>

        {/* التقويم */}
        <div className="hidden xl:flex items-center gap-2 bg-[#0A192F] min-h-[44px] px-2.5 py-1.5 rounded-xl border border-[#1E3A8A]/50">
          <Calendar size={14} className="text-slate-400" />
          <select
            value={calendarType}
            onChange={(e) => setCalendarType(e.target.value as CalendarType)}
            className="bg-transparent text-slate-300 text-[11px] outline-none cursor-pointer"
          >
            <option value="GREGORIAN">ميلادي</option>
            <option value="HIJRI">هجري</option>
            <option value="DUAL">مزدوج</option>
          </select>
        </div>

        {/* الإشعارات */}
        <button
          type="button"
          className="relative min-w-[44px] min-h-[44px] p-2 text-slate-400 hover:text-white hover:bg-[#1E3A8A]/30 rounded-xl transition-colors flex items-center justify-center cursor-pointer touch-manipulation"
        >
          <Bell size={18} />
          <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border border-[#112240]"></span>
        </button>

        {/* الملف الشخصي */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
            className="min-h-[44px] flex items-center gap-2 border-r border-[#1E3A8A]/50 pr-3 lg:pr-4 cursor-pointer touch-manipulation"
          >
            <div className="text-left hidden md:block">
              <p className="text-xs font-bold text-slate-100">{currentUser?.name || "المدير العام"}</p>
              <p className="text-[10px] text-slate-400">مدير النظام</p>
            </div>
            <div className="w-9 h-9 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-xs shadow-md">
              {currentUser?.name?.charAt(0) || "أ"}
            </div>
          </button>

          {/* قائمة المستخدم المنسدلة */}
          {isUserMenuOpen && (
            <div className="absolute top-full left-0 mt-2 w-48 bg-[#112240] border border-[#1E3A8A]/50 rounded-xl shadow-2xl overflow-hidden py-1 z-50">
              <button type="button" onClick={() => { setIsUserMenuOpen(false); if(onOpenTrialManager) onOpenTrialManager(); }} className="w-full min-h-[44px] text-right px-4 py-2 text-xs text-slate-300 hover:bg-[#1E3A8A]/40 flex items-center gap-2 cursor-pointer">
                <ShieldCheck size={14} /> إدارة الترخيص
              </button>
              <div className="h-px bg-[#1E3A8A]/50 my-1"></div>
              <button type="button" onClick={() => { setIsUserMenuOpen(false); if(onLogout) onLogout(); }} className="w-full min-h-[44px] text-right px-4 py-2 text-xs text-red-400 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer">
                <LogOut size={14} /> تسجيل الخروج
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
    </>
  );
};

// مكون صغير لبنود القائمة المنسدلة
function DropdownItem({ icon, label, onClick }: { icon: React.ReactNode, label: string, onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="w-full min-h-[44px] text-right px-4 py-2 text-xs text-slate-300 hover:bg-[#1E3A8A]/40 hover:text-white flex items-center gap-2 transition-colors cursor-pointer">
      <span className="text-blue-400">{icon}</span> {label}
    </button>
  );
}
