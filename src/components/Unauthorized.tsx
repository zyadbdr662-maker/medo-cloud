import React from "react";
import { ShieldAlert, ArrowRight, Home, LogOut, Lock } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  useAuth,
  normalizeRoleName,
  getRoleDisplayNameAr,
} from "../context/AuthContext";

export interface UnauthorizedProps {
  moduleName?: string;
  moduleKey?: string;
  message?: string;
  onNavigateAllowed?: () => void;
  onLogout?: () => void;
}

export const Unauthorized: React.FC<UnauthorizedProps> = ({
  moduleName = "هذه الصفحة",
  moduleKey,
  message,
  onNavigateAllowed,
  onLogout,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, rawRole, userRole, allowedModules, hasModuleAccess } =
    useAuth();

  const effectiveRole = currentUser?.role || rawRole || userRole;
  const normalizedRole = normalizeRoleName(effectiveRole);
  const roleLabelAr = getRoleDisplayNameAr(effectiveRole);

  const handleGoToAllowedPage = () => {
    if (onNavigateAllowed) {
      onNavigateAllowed();
      return;
    }

    const search = typeof window !== "undefined" ? window.location.search : "";

    if (location.pathname.startsWith("/pos")) {
      if (hasModuleAccess("DASHBOARD")) {
        navigate(`/erp${search}`);
      } else {
        navigate(`/tenant${search}`);
      }
      return;
    }

    if (location.pathname.startsWith("/erp")) {
      if (typeof window !== "undefined") {
        window.location.assign(`/erp${search}`);
        return;
      }
    }

    navigate(`/erp${search}`);
  };

  const handleSignOutOrSwitch = () => {
    if (onLogout) {
      onLogout();
      return;
    }
    const search = typeof window !== "undefined" ? window.location.search : "";
    navigate(`/tenant${search}`);
  };

  return (
    <div
      className="min-h-[75vh] w-full bg-[#0A192F] text-slate-100 flex items-center justify-center p-4 sm:p-6"
      dir="rtl"
    >
      <div className="max-w-xl w-full bg-[#112240] border-2 border-[#C9A227]/40 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[#C9A227]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 text-center space-y-5">
          <div className="w-20 h-20 mx-auto rounded-2xl bg-[#0A192F] border-2 border-rose-500/50 flex items-center justify-center shadow-lg">
            <ShieldAlert className="w-10 h-10 text-rose-400" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" />
              <span>403 · غير مصرح بالوصول</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-white">
              عذراً، لا تملك صلاحية الوصول إلى {moduleName}
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed">
              {message ||
                "تم حظر الوصول استناداً إلى صلاحيات الدور الوظيفي المعتمدة لهذه المنشأة. يرجى التواصل مع مدير النظام إذا كنت بحاجة إلى صلاحية إضافية."}
            </p>
          </div>

          <div className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-4 text-right space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">المستخدم الحالي:</span>
              <span className="font-bold text-white truncate">
                {currentUser?.name || currentUser?.email || "مستخدم النظام"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">الدور الوظيفي:</span>
              <span className="px-2.5 py-0.5 rounded-md bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227] font-bold">
                {roleLabelAr}
                {normalizedRole ? ` (${normalizedRole})` : ""}
              </span>
            </div>

            {moduleKey && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">الوحدة المطلوبة:</span>
                <span className="font-mono text-slate-300">{moduleKey}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">الوحدات المصرح بها:</span>
              <span className="font-mono text-emerald-300">
                {allowedModules.includes("*")
                  ? "كافة الوحدات"
                  : allowedModules.length > 0
                  ? `${allowedModules.length} وحدة`
                  : "لا توجد وحدات"}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleGoToAllowedPage}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-sm font-black shadow-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>العودة إلى الصفحة المصرح بها</span>
            </button>

            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/70 text-slate-200 text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>رجوع</span>
            </button>

            <button
              type="button"
              onClick={handleSignOutOrSwitch}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>تبديل الحساب</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;
