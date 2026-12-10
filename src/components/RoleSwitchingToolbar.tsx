import React, { useState } from "react";
import {
  ShieldCheck,
  RotateCcw,
  LogOut,
  Home,
  Settings,
  UserCheck,
  Sparkles,
  ChevronUp,
  X,
  CheckCircle2,
  Users,
  Briefcase,
  Lock,
  Database,
} from "lucide-react";
import { ERPUser } from "../types/erp";
import { NavTab } from "./Sidebar";
import { soundService } from "../services/notificationSoundService";
import { TenantIsolationService } from "../services/tenantIsolationService";

interface RoleSwitchingToolbarProps {
  currentUser: ERPUser | null;
  activeTab: string;
  setActiveTab: (tab: any) => void;
  onLogout: () => void;
  onSwitchBackToManager: () => void;
  onSwitchRole: (targetRole: "SYSTEM_ADMIN" | "MANAGER" | "ACCOUNTANT" | "PURCHASER" | "CASHIER" | "AUDITOR") => void;
  hasOriginalManagerSession: boolean;
  companyName?: string;
  isModalOpen?: boolean;
  setIsModalOpen?: (open: boolean) => void;
}

export const RoleSwitchingToolbar: React.FC<RoleSwitchingToolbarProps> = ({
  currentUser,
  activeTab,
  setActiveTab,
  onLogout,
  onSwitchBackToManager,
  onSwitchRole,
  hasOriginalManagerSession,
  companyName,
  isModalOpen: externalIsModalOpen,
  setIsModalOpen: externalSetIsModalOpen,
}) => {
  const [internalModalOpen, setInternalModalOpen] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);

  const isModalOpen = externalIsModalOpen !== undefined ? externalIsModalOpen : internalModalOpen;
  const setIsModalOpen = externalSetIsModalOpen || setInternalModalOpen;
  const activeDetails = TenantIsolationService.getActiveTenantDetails();
  const effectiveCompanyName = companyName || activeDetails?.nameAr || "المنشأة المعتمدة";

  const currentRole = currentUser?.role || "CASHIER";
  const isManagerCurrently = currentRole === "SYSTEM_ADMIN" || currentRole === "ADMIN" || currentRole === "SUPER_ADMIN";

  const getRoleTitleAr = (role: string) => {
    switch (role) {
      case "SYSTEM_ADMIN":
        return "المدير العام (MANAGER)";
      case "CASHIER":
      case "SALES":
        return "مسؤول المبيعات ونقاط البيع (CASHIER)";
      case "ACCOUNTANT":
        return "المحاسب المالي العام (ACCOUNTANT)";
      case "DATA_ENTRY":
      case "PURCHASER":
        return "مسؤول المشتريات والتوريد (PURCHASER)";
      case "AUDITOR":
        return "المراجع والمدقق المالي (AUDITOR)";
      default:
        return "موظف معتمد";
    }
  };

  return (
    <>
      {/* 1. TOP FLOATING ALERT BANNER (Shows when testing another role with active Manager session) */}
      {hasOriginalManagerSession && !isManagerCurrently && (
        <div className="w-full sticky top-0 z-30 bg-gradient-to-r from-[#06182a] via-[#0a2540] to-[#06182a] border-b-2 border-[#d4af37] text-white px-3 sm:px-4 py-2 sm:py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-2 text-xs font-bold dir-rtl animate-in slide-in-from-top-3">
          <div className="flex items-center gap-2 min-w-0 max-w-full">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#d4af37]"></span>
            </span>
            <div className="truncate text-[11px] sm:text-xs">
              <span className="text-amber-300">وضع تجربة الدور:</span>{" "}
              <span className="text-white font-black underline decoration-[#d4af37] underline-offset-4">
                {getRoleTitleAr(currentRole)}
              </span>
              <span className="text-slate-400 text-[10px] sm:text-xs hidden md:inline mr-2">
                ({effectiveCompanyName})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              id="top-switch-back-to-manager-btn"
              type="button"
              onClick={() => {
                soundService.playSound("SUCCESS_CHIME");
                onSwitchBackToManager();
              }}
              className="px-3 py-1.5 bg-gradient-to-r from-[#d4af37] to-[#f1c40f] hover:brightness-110 text-[#0a2540] font-black rounded-xl shadow-lg border border-amber-300 transition-all flex items-center gap-1.5 cursor-pointer text-[11px] sm:text-xs active:scale-95"
              title="العودة المباشرة إلى حساب المدير العام واستعادة كامل الصلاحيات"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#0a2540] animate-spin-slow" />
              <span>العودة لوضع المدير 👑</span>
            </button>

            <button
              onClick={() => {
                soundService.playSound("ROYAL_BANK_CHIME");
                onLogout();
              }}
              className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-600 text-rose-200 hover:text-white rounded-xl border border-rose-500/40 transition-all flex items-center gap-1 text-[11px] sm:text-xs cursor-pointer font-bold"
              title="تسجيل الخروج والعودة لشاشة الدخول"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. EXPANDABLE FLOATING ACTION BUTTON (EXPANDABLE FAB) */}
      {/* Backdrop for outside click */}
      {isFabOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm transition-opacity animate-fadeIn"
          onClick={() => setIsFabOpen(false)}
        />
      )}

      <div className="fixed bottom-6 left-6 sm:left-8 z-50 dir-rtl flex flex-col items-center">
        {/* Expanded Sub-Buttons */}
        {isFabOpen && (
          <div className="flex flex-col items-center gap-3 mb-3.5 animate-in slide-in-from-bottom-5 duration-200">
            {/* Button 1: Home / الرئيسية */}
            <div className="flex items-center gap-2.5 group">
              <span className="px-3 py-1.5 rounded-xl bg-[#06182a]/95 border border-[#d4af37]/70 text-white font-bold text-xs shadow-xl backdrop-blur-md whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity">
                الرئيسية 🏠
              </span>
              <button
                onClick={() => {
                  soundService.playSound("SUCCESS_CHIME");
                  setActiveTab(isManagerCurrently ? "DASHBOARD" : "SALES_RETURNS");
                  setIsFabOpen(false);
                }}
                className={`w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-[0_8px_25px_rgba(0,0,0,0.6)] active:scale-90 transition-all duration-200 cursor-pointer ${
                  activeTab === "DASHBOARD" || activeTab === "SALES_RETURNS"
                    ? "bg-[#d4af37] text-[#0a2540] border-[#f1c40f] ring-2 ring-[#d4af37]/40"
                    : "bg-[#06182a] border-[#d4af37]/80 text-[#d4af37] hover:bg-[#d4af37] hover:text-[#0a2540]"
                }`}
                title="العودة للشاشة الرئيسية"
              >
                <Home className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Button 2: Settings / الإعدادات */}
            <div className="flex items-center gap-2.5 group">
              <span className="px-3 py-1.5 rounded-xl bg-[#06182a]/95 border border-[#d4af37]/70 text-white font-bold text-xs shadow-xl backdrop-blur-md whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity">
                الإعدادات ⚙️
              </span>
              <button
                onClick={() => {
                  soundService.playSound("SUCCESS_CHIME");
                  setActiveTab("SETTINGS");
                  setIsFabOpen(false);
                }}
                className={`w-12 h-12 rounded-full border-2 flex items-center justify-center shadow-[0_8px_25px_rgba(0,0,0,0.6)] active:scale-90 transition-all duration-200 cursor-pointer ${
                  activeTab === "SETTINGS"
                    ? "bg-[#d4af37] text-[#0a2540] border-[#f1c40f] ring-2 ring-[#d4af37]/40"
                    : "bg-[#06182a] border-[#d4af37]/80 text-[#d4af37] hover:bg-[#d4af37] hover:text-[#0a2540]"
                }`}
                title="إعدادات النظام والشركة"
              >
                <Settings className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Button 3: Role Switching / تبديل الدور */}
            <div className="flex items-center gap-2.5 group">
              <span className="px-3 py-1.5 rounded-xl bg-[#06182a]/95 border border-amber-400/70 text-amber-300 font-bold text-xs shadow-xl backdrop-blur-md whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity">
                تبديل الدور 🛡️
              </span>
              <button
                onClick={() => {
                  soundService.playSound("SUCCESS_CHIME");
                  setIsModalOpen(true);
                  setIsFabOpen(false);
                }}
                className="w-12 h-12 rounded-full bg-[#06182a] border-2 border-amber-400/80 text-amber-300 hover:bg-amber-400 hover:text-slate-950 flex items-center justify-center shadow-[0_8px_25px_rgba(0,0,0,0.6)] active:scale-90 transition-all duration-200 cursor-pointer"
                title="تبديل الدور الوظيفي"
              >
                <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* Button 4: Logout / الخروج */}
            <div className="flex items-center gap-2.5 group">
              <span className="px-3 py-1.5 rounded-xl bg-[#06182a]/95 border border-rose-500/70 text-rose-200 font-bold text-xs shadow-xl backdrop-blur-md whitespace-nowrap opacity-90 group-hover:opacity-100 transition-opacity">
                تسجيل الخروج ↪
              </span>
              <button
                onClick={() => {
                  soundService.playSound("ROYAL_BANK_CHIME");
                  onLogout();
                  setIsFabOpen(false);
                }}
                className="w-12 h-12 rounded-full bg-[#06182a] border-2 border-rose-500/80 text-rose-400 hover:bg-rose-600 hover:text-white flex items-center justify-center shadow-[0_8px_25px_rgba(0,0,0,0.6)] active:scale-90 transition-all duration-200 cursor-pointer"
                title="تسجيل الخروج والعودة لبوابة الدخول"
              >
                <LogOut className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>
        )}

        {/* Primary Main Floating Orange Button */}
        <button
          onClick={() => {
            soundService.playSound("SUCCESS_CHIME");
            setIsFabOpen(!isFabOpen);
          }}
          aria-label="القائمة العائمة للنظام"
          title="القائمة العائمة للنظام"
          className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-amber-500 via-amber-600 to-yellow-500 text-slate-950 border-2 border-[#d4af37] shadow-[0_0_30px_rgba(212,175,55,0.5)] flex items-center justify-center active:scale-90 transition-all duration-300 cursor-pointer ring-4 ring-amber-500/20 ${
            isFabOpen ? "rotate-90 !from-rose-600 !via-rose-500 !to-rose-600 text-white border-rose-300 ring-rose-500/30" : ""
          }`}
        >
          {isFabOpen ? (
            <X className="w-7 h-7 stroke-[3] text-white" />
          ) : (
            <ShieldCheck className="w-8 h-8 stroke-[2.5] text-slate-950 animate-pulse" />
          )}
        </button>
      </div>

      {/* 3. QUICK ROLE SWITCHER MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md dir-rtl animate-in fade-in">
          <div className="bg-[#081b2e] border-2 border-[#d4af37]/60 rounded-3xl max-w-lg w-full p-6 shadow-2xl text-white space-y-5 relative">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 left-4 p-2 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-full transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-right space-y-1 border-b border-blue-900/80 pb-4">
              <div className="flex items-center gap-2 text-[#d4af37]">
                <ShieldCheck className="w-6 h-6" />
                <h3 className="text-lg font-black text-white">تبديل واستعراض الأدوار الوظيفية</h3>
              </div>
              <p className="text-xs text-slate-300">
                يمكنك تبديل الدور لاختبار صلاحيات الموظفين، ويتم حفظ الجلسة الأصلية للمدير العام للعودة في أي وقت.
              </p>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {/* SYSTEM_ADMIN ROLE */}
              <button
                onClick={() => {
                  onSwitchRole("SYSTEM_ADMIN");
                  setIsModalOpen(false);
                }}
                className={`w-full p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                  isManagerCurrently
                    ? "bg-[#d4af37]/20 border-[#d4af37] text-white"
                    : "bg-[#0a2540] hover:bg-blue-900/60 border-blue-900 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#d4af37] text-[#0a2540] font-black flex items-center justify-center text-lg">
                    🛡️
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-white">المدير العام (SYSTEM_ADMIN)</h4>
                    <p className="text-xs text-slate-300">صلاحيات سيادية كاملة على كافة الوحدات المالية والإدارية</p>
                  </div>
                </div>
                {isManagerCurrently && <CheckCircle2 className="w-5 h-5 text-[#d4af37]" />}
              </button>

              {/* CASHIER / SALES ROLE */}
              <button
                onClick={() => {
                  onSwitchRole("CASHIER");
                  setIsModalOpen(false);
                }}
                className={`w-full p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                  currentRole === "CASHIER"
                    ? "bg-emerald-500/20 border-emerald-500 text-white"
                    : "bg-[#0a2540] hover:bg-blue-900/60 border-blue-900 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white font-black flex items-center justify-center text-lg">
                    🏷️
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-white">مسؤول المبيعات والكاشير (CASHIER / POS)</h4>
                    <p className="text-xs text-slate-300">فواتير المبيعات ونقاط البيع وعروض الأسعار والعملاء فقط</p>
                  </div>
                </div>
                {currentRole === "CASHIER" && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
              </button>

              {/* ACCOUNTANT ROLE */}
              <button
                onClick={() => {
                  onSwitchRole("ACCOUNTANT");
                  setIsModalOpen(false);
                }}
                className={`w-full p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                  currentRole === "ACCOUNTANT"
                    ? "bg-sky-500/20 border-sky-500 text-white"
                    : "bg-[#0a2540] hover:bg-blue-900/60 border-blue-900 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-sky-500 text-white font-black flex items-center justify-center text-lg">
                    📊
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-white">المحاسب المالي العام (ACCOUNTANT)</h4>
                    <p className="text-xs text-slate-300">قيود اليومية، شجرة الحسابات، التسويات، وميزان المراجعة</p>
                  </div>
                </div>
                {currentRole === "ACCOUNTANT" && <CheckCircle2 className="w-5 h-5 text-sky-400" />}
              </button>

              {/* PURCHASER ROLE */}
              <button
                onClick={() => {
                  onSwitchRole("PURCHASER");
                  setIsModalOpen(false);
                }}
                className={`w-full p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                  currentRole === "DATA_ENTRY" || currentRole === "PURCHASER"
                    ? "bg-amber-500/20 border-amber-500 text-white"
                    : "bg-[#0a2540] hover:bg-blue-900/60 border-blue-900 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-white font-black flex items-center justify-center text-lg">
                    📦
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-white">مسؤول المشتريات والمخازن (PURCHASER)</h4>
                    <p className="text-xs text-slate-300">أوامر الشراء، فواتير الموردين، وإدخال الشحنات المخزنية</p>
                  </div>
                </div>
                {(currentRole === "DATA_ENTRY" || currentRole === "PURCHASER") && (
                  <CheckCircle2 className="w-5 h-5 text-amber-400" />
                )}
              </button>

              {/* AUDITOR ROLE */}
              <button
                onClick={() => {
                  onSwitchRole("AUDITOR");
                  setIsModalOpen(false);
                }}
                className={`w-full p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between cursor-pointer ${
                  currentRole === "AUDITOR"
                    ? "bg-purple-500/20 border-purple-500 text-white"
                    : "bg-[#0a2540] hover:bg-blue-900/60 border-blue-900 text-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500 text-white font-black flex items-center justify-center text-lg">
                    🔍
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-white">المراجع والمدقق المالي (AUDITOR)</h4>
                    <p className="text-xs text-slate-300">استعراض التقارير المالية والتحقق من القوائم والحركات الحسابية</p>
                  </div>
                </div>
                {currentRole === "AUDITOR" && <CheckCircle2 className="w-5 h-5 text-purple-400" />}
              </button>
            </div>

            <div className="pt-2 border-t border-blue-900/80 flex items-center justify-between">
              <button
                onClick={() => {
                  onSwitchBackToManager();
                  setIsModalOpen(false);
                }}
                className="px-4 py-2 bg-gradient-to-r from-[#d4af37] to-[#f1c40f] hover:brightness-110 text-[#0a2540] font-black rounded-xl text-xs transition flex items-center gap-1.5 cursor-pointer shadow"
              >
                <RotateCcw className="w-4 h-4" />
                <span>استعادة حساب المدير العام فوراً</span>
              </button>

              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs transition font-bold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
