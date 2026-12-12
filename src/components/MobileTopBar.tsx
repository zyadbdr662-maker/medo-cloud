import React from "react";
import { Menu, Bell, User, ArrowRight } from "lucide-react";
import { NavTab } from "./Sidebar";
import { ERPUser } from "../types/erp";
import { MeDoLogo } from "./MeDoLogo";
import { OnlineStatusBadge } from "./common/OnlineStatusBadge";

interface MobileTopBarProps {
  activeTab: NavTab | "HOME_HUB";
  setActiveTab: (tab: NavTab | "HOME_HUB") => void;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onOpenUserMenu: () => void;
  currentUser?: ERPUser;
  unreadAlertsCount?: number;
  [key: string]: any; // للسماح بتمرير أي خصائص أخرى دون أخطاء
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({
  activeTab,
  setActiveTab,
  onOpenMobileMenu,
  onOpenNotifications,
  onOpenUserMenu,
  currentUser,
  unreadAlertsCount = 0,
}) => {
  const isDashboard = activeTab === "HOME_HUB" || activeTab === "DASHBOARD";

  const getModuleTitle = () => {
    switch (activeTab) {
      case "HOME_HUB":
      case "DASHBOARD": return "لوحة التحكم";
      case "CASH_AND_BANK": return "الخزائن والبنوك";
      case "SALES_RETURNS": return "المبيعات والعملاء";
      case "PURCHASES_RETURNS": return "المشتريات والموردين";
      case "INVENTORY": return "إدارة المخزون";
      default: return "نظام MeDo ERP";
    }
  };

  return (
    <div className="lg:hidden sticky top-0 z-40 bg-[#112240] border-b border-[#1E3A8A]/50 shadow-md">
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5" dir="rtl">
        
        {/* الجزء الأيمن: زر القائمة الجانبية (3 خطوط) + زر العودة للوحة التحكم + الشعار */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="فتح القائمة الجانبية"
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50 text-slate-200 flex items-center justify-center shrink-0 touch-manipulation cursor-pointer transition-colors"
          >
            <Menu className="w-5 h-5 text-[#C9A227]" />
          </button>

          {!isDashboard && (
            <button
              type="button"
              onClick={() => setActiveTab("DASHBOARD")}
              aria-label="العودة إلى لوحة التحكم"
              className="min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 touch-manipulation cursor-pointer transition-colors"
            >
              <ArrowRight className="w-4 h-4 text-slate-300" />
            </button>
          )}

          {/* الشعار */}
          <div className="flex items-center gap-2 min-w-0">
            <MeDoLogo variant="cloud" className="h-9 w-9 rounded-lg bg-[#0A192F] p-0.5 border border-[#C9A227]/40 shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="font-black text-white text-sm truncate">
                {isDashboard ? "MeDo ERP" : getModuleTitle()}
              </span>
              <span className="text-[10px] text-slate-400 truncate">
                {isDashboard ? "المنظومة السحابية" : "وحدة محاسبية"}
              </span>
            </div>
          </div>
        </div>

        {/* الجزء الأيسر: حالة الاتصال، الإشعارات والمستخدم */}
        <div className="flex items-center gap-2 shrink-0">
          <OnlineStatusBadge compact />
          <button
            type="button"
            onClick={onOpenNotifications}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center relative text-slate-200 touch-manipulation cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-black flex items-center justify-center">
                {unreadAlertsCount > 9 ? "9+" : unreadAlertsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenUserMenu}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-blue-800 text-white font-black text-xs flex items-center justify-center border border-blue-400/30 touch-manipulation cursor-pointer"
          >
            {currentUser?.name?.charAt(0) || <User className="w-4 h-4" />}
          </button>
        </div>

      </div>
    </div>
  );
};
