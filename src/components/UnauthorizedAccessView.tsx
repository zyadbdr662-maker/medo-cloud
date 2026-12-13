import React from "react";
import { ShieldAlert, ArrowRight, LogOut, Home } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ERPUser } from "../types/erp";
import { soundService } from "../services/notificationSoundService";
import { useAuth, normalizeRoleName } from "../context/AuthContext";

interface UnauthorizedAccessViewProps {
  currentUser?: ERPUser | null;
  attemptedTabTitle?: string;
  allowedRoles?: string[];
  onNavigateToAllowed?: () => void;
  onLogout?: () => void;
  onSwitchBackToManager?: () => void;
}

export const UnauthorizedAccessView: React.FC<UnauthorizedAccessViewProps> = ({
  currentUser: propUser,
  attemptedTabTitle = "هذه الوحدة أو الصفحة",
  allowedRoles = ["مدير النظام", "صاحب الصلاحية المعتمدة"],
  onNavigateToAllowed,
  onLogout,
  onSwitchBackToManager,
}) => {
  const navigate = useNavigate();
  const { currentUser: authUser, rawRole } = useAuth();
  const effectiveUser = propUser || authUser;
  const effectiveRawRole = effectiveUser?.role || rawRole || "GUEST";
  const normalizedRole = normalizeRoleName(effectiveRawRole);

  let roleTitleAr = "مستخدم مقيد الصلاحيات";
  let defaultAllowedName = "الوحدة المصرح بها";

  if (normalizedRole === "cashier") {
    roleTitleAr = "مسؤول المبيعات ونقاط البيع (CASHIER)";
    defaultAllowedName = "فواتير المبيعات ونقاط البيع (POS)";
  } else if (normalizedRole === "purchaser") {
    roleTitleAr = "مسؤول المشتريات والتوريد (PURCHASER)";
    defaultAllowedName = "فواتير المشتريات والموردين";
  } else if (normalizedRole === "viewer" || normalizedRole === "auditor") {
    roleTitleAr = "المشاهد / المراجع المالي (VIEWER - قراءة فقط)";
    defaultAllowedName = "التقارير والقوائم المالية";
  } else if (normalizedRole === "accountant") {
    roleTitleAr = "المحاسب المالي العام (ACCOUNTANT)";
    defaultAllowedName = "دفتر الأستاذ العام والمحاسبة";
  } else if (normalizedRole === "admin") {
    roleTitleAr = "مدير النظام (ADMIN)";
    defaultAllowedName = "لوحة التحكم الرئيسية";
  }

  const handleGoAllowed = () => {
    soundService.playSound("ROYAL_BANK_CHIME");
    if (onNavigateToAllowed) {
      onNavigateToAllowed();
    } else {
      navigate("/erp");
    }
  };

  const handleLogoutClick = () => {
    soundService.playSound("ROYAL_BANK_CHIME");
    if (onLogout) {
      onLogout();
    } else {
      navigate("/tenant");
    }
  };

  return (
    <div
      className="flex flex-col items-center justify-center min-h-screen bg-[#0A192F] p-6 text-center animate-fadeIn"
      dir="rtl"
    >
      <div className="max-w-xl w-full bg-[#112240] border-2 border-[#C9A227]/40 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[#C9A227]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-20 h-20 mx-auto mb-6 bg-[#0A192F] border-2 border-rose-500/50 rounded-full flex items-center justify-center shadow-lg shadow-rose-500/10">
          <ShieldAlert className="w-10 h-10 text-rose-400 animate-pulse" />
        </div>

        <span className="inline-block px-3 py-1 bg-rose-500/15 text-rose-300 text-xs font-bold rounded-full mb-3 border border-rose-500/30">
          خطأ أمني 403 - وصول غير مصرح به (Access Denied)
        </span>
        <h2 className="text-2xl font-black text-white mb-2">
          عذراً، لا تملك صلاحية الوصول إلى {attemptedTabTitle}
        </h2>
        <p className="text-slate-300 text-sm leading-relaxed mb-6">
          تم تفعيل نظام عزل الصلاحيات الصارم (RBAC). هذا الحساب مقيد بصلاحيات تشغيلية محددة من إدارة المنشأة لحماية البيانات المالية.
        </p>

        <div className="bg-[#0A192F]/80 rounded-xl p-4 border border-[#1E3A8A]/60 text-right mb-6 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">المستخدم الحالي:</span>
            <span className="text-xs font-bold text-white">
              {effectiveUser?.name || effectiveUser?.email || "مستخدم معتمد"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">الدور الوظيفي الفعال:</span>
            <span className="text-xs font-mono font-bold text-[#C9A227] bg-[#C9A227]/10 px-2.5 py-0.5 rounded border border-[#C9A227]/30">
              {roleTitleAr}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">الصلاحيات المصرح لها:</span>
            <span className="text-xs font-medium text-slate-200">
              {allowedRoles.join("، ")}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 justify-center">
          {onSwitchBackToManager && (
            <button
              type="button"
              onClick={() => {
                soundService.playSound("SUCCESS_CHIME");
                onSwitchBackToManager();
              }}
              className="w-full sm:w-auto px-6 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-sm font-black rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>العودة إلى وضع المدير العام</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleGoAllowed}
            className="w-full sm:w-auto px-6 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-sm font-black rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            {onNavigateToAllowed ? (
              <>
                <span>الانتقال إلى {defaultAllowedName}</span>
                <ArrowRight className="w-4 h-4 rotate-180" />
              </>
            ) : (
              <>
                <Home className="w-4 h-4" />
                <span>العودة إلى النظام</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleLogoutClick}
            className="w-full sm:w-auto px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 text-sm font-bold rounded-xl border border-[#1E3A8A]/70 flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{onLogout ? "تسجيل الخروج والتبديل" : "صفحة الدخول"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default UnauthorizedAccessView;
