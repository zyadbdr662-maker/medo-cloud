import React, { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ModuleApp, getModuleBySlug } from '../../config/moduleAppsRegistry';
import { useActiveBranch } from '../../hooks/useActiveBranch';
import { useAuth, normalizeRoleName } from '../../context/AuthContext';

export interface ModuleAppLoginGateProps {
  module: ModuleApp;
  tenantSlug: string;
  branchId: string;
  children: React.ReactNode;
  onAccessGranted?: () => void;
  onAccessDenied?: (reason: string) => void;
}

interface AccessEvaluation {
  status: 'loading' | 'granted' | 'denied';
  reason: string;
}

export const ModuleAppLoginGate: React.FC<ModuleAppLoginGateProps> = ({
  module,
  tenantSlug,
  branchId,
  children,
  onAccessGranted,
  onAccessDenied,
}) => {
  const navigate = useNavigate();
  const branchCtx = useActiveBranch();
  const authCtx = useAuth();

  const lastNotifiedRef = useRef<string>('');

  const evaluation = useMemo<AccessEvaluation>(() => {
    try {
      if (authCtx.isLoadingPermissions) {
        return { status: 'loading', reason: '' };
      }

      const activeSlug = (branchCtx.activeSlug || '').trim().toLowerCase();
      const targetSlug = (tenantSlug || '').trim().toLowerCase();
      const activeBranchId = (branchCtx.activeBranchId || '').trim();
      const targetBranchId = (branchId || '').trim();
      const isHQ = Boolean(branchCtx.isHQ);

      const user = authCtx.currentUser;
      const isAuthenticated = Boolean(authCtx.isAuthenticated || user);

      // 1. التحقق من الجلسة
      if (!isAuthenticated) {
        return {
          status: 'denied',
          reason: 'يجب تسجيل الدخول أولاً',
        };
      }

      // 2. التحقق من المنشأة (tenantSlug)
      if (targetSlug && activeSlug !== targetSlug) {
        return {
          status: 'denied',
          reason: 'أنت لا تملك صلاحية الوصول لهذه المنشأة',
        };
      }

      // 3. التحقق من الفرع (branchId)
      if (targetBranchId && activeBranchId !== targetBranchId && !isHQ) {
        return {
          status: 'denied',
          reason: 'أنت لا تملك صلاحية الوصول لهذا الفرع',
        };
      }

      // 4. التحقق من صلاحية الوحدة (requiredRole)
      const requiredRoles = Array.isArray(module.requiredRole)
        ? module.requiredRole.map((r) => String(r).trim()).filter(Boolean)
        : [];

      if (requiredRoles.length > 0 && !isHQ) {
        const normalizedUserRole = normalizeRoleName(
          authCtx.userRole || authCtx.rawRole || branchCtx.role
        );
        const rawUserRole = (authCtx.rawRole || '').trim().toLowerCase();
        const rawBranchRole = (branchCtx.role || '').trim().toLowerCase();

        const normalizedRequired = requiredRoles.map(
          (r) => normalizeRoleName(r) || r.toLowerCase()
        );

        const candidateRoles = [normalizedUserRole, rawUserRole, rawBranchRole].filter(
          Boolean
        );

        const hasRoleAccess = candidateRoles.some(
          (candidate) =>
            requiredRoles.some((req) => req.toLowerCase() === candidate) ||
            normalizedRequired.includes(candidate)
        );

        if (!hasRoleAccess) {
          return {
            status: 'denied',
            reason: `الوحدة تتطلب صلاحية: ${requiredRoles.join('، ')}`,
          };
        }
      }

      return { status: 'granted', reason: '' };
    } catch (err: any) {
      return {
        status: 'denied',
        reason: err?.message || 'حدث خطأ أثناء التحقق من الصلاحيات',
      };
    }
  }, [
    authCtx.isLoadingPermissions,
    authCtx.isAuthenticated,
    authCtx.currentUser,
    authCtx.userRole,
    authCtx.rawRole,
    branchCtx.activeSlug,
    branchCtx.activeBranchId,
    branchCtx.role,
    branchCtx.isHQ,
    tenantSlug,
    branchId,
    module.requiredRole,
  ]);

  useEffect(() => {
    if (evaluation.status === 'loading') return;

    const signature = `${evaluation.status}:${evaluation.reason}:${module.id}:${tenantSlug}:${branchId}`;
    if (lastNotifiedRef.current === signature) return;
    lastNotifiedRef.current = signature;

    if (evaluation.status === 'granted') {
      onAccessGranted?.();
    } else if (evaluation.status === 'denied') {
      onAccessDenied?.(evaluation.reason);
    }
  }, [
    evaluation.status,
    evaluation.reason,
    module.id,
    tenantSlug,
    branchId,
    onAccessGranted,
    onAccessDenied,
  ]);

  const handleGoHome = () => {
    if (authCtx.isAuthenticated) {
      navigate('/');
    } else {
      navigate('/login');
    }
  };

  const handleSwitchAccount = () => {
    navigate('/login');
  };

  if (evaluation.status === 'loading') {
    return (
      <div
        dir="rtl"
        className="bg-[#0A192F] min-h-screen flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="inline-block w-12 h-12 border-4 border-[#C9A227]/30 border-t-[#C9A227] rounded-full animate-spin mb-5" />
          <p className="text-lg font-bold text-[#C9A227]">
            ⏳ جاري التحقق من الصلاحيات...
          </p>
          <p className="text-xs text-gray-300 mt-2">
            الوحدة: {module.nameAr}
          </p>
        </div>
      </div>
    );
  }

  if (evaluation.status === 'denied') {
    return (
      <div
        dir="rtl"
        className="bg-[#0A192F] min-h-screen flex items-center justify-center p-4 font-['Cairo','Tajawal',sans-serif]"
      >
        <div className="bg-[#112240] border border-[#C9A227]/30 rounded-xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="text-6xl mb-4" aria-hidden="true">
            🔒
          </div>
          <h1 className="text-2xl font-bold text-[#C9A227] mb-4">
            غير مصرح لك بالدخول
          </h1>
          <p className="text-gray-300 mb-6 text-sm leading-relaxed">
            {evaluation.reason}
          </p>

          <div className="bg-[#0A192F]/70 border border-[#C9A227]/20 rounded-lg p-3 mb-6 text-xs text-gray-300 space-y-1">
            <p>
              <span className="text-gray-400">الوحدة: </span>
              <span className="text-[#C9A227] font-semibold">
                {module.icon} {module.nameAr}
              </span>
            </p>
            {tenantSlug && (
              <p>
                <span className="text-gray-400">المنشأة المطلوبة: </span>
                <span className="font-mono text-gray-200" dir="ltr">
                  {tenantSlug}
                </span>
              </p>
            )}
            {branchId && (
              <p>
                <span className="text-gray-400">الفرع المطلوب: </span>
                <span className="font-mono text-gray-200" dir="ltr">
                  {branchId}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={handleGoHome}
              className="w-full bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 font-bold px-6 py-3 rounded-lg transition-colors cursor-pointer"
            >
              العودة للنظام
            </button>
            <button
              type="button"
              onClick={handleSwitchAccount}
              className="w-full bg-transparent border border-[#C9A227]/40 text-[#C9A227] hover:bg-[#C9A227]/10 font-semibold px-6 py-3 rounded-lg transition-colors cursor-pointer"
            >
              تسجيل الدخول بحساب آخر
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

export function withModuleAuthGate<P extends object>(
  Component: React.ComponentType<P>,
  module: ModuleApp
): React.FC<P> {
  const WrappedComponent: React.FC<P> = (props) => {
    const params = useParams<{
      module?: string;
      tenant?: string;
      branch?: string;
    }>();
    const location = useLocation();
    const searchParams = useMemo(
      () => new URLSearchParams(location.search),
      [location.search]
    );

    const appMode = searchParams.get('app_mode');
    const isIsolatedMode = appMode === '1';

    if (!isIsolatedMode) {
      return <Component {...props} />;
    }

    const moduleSlug = params.module || searchParams.get('module') || '';
    const resolvedModule = (moduleSlug && getModuleBySlug(moduleSlug)) || module;
    const tenantSlug =
      params.tenant || searchParams.get('tenant') || '';
    const branchId =
      params.branch || searchParams.get('branch') || '';

    return (
      <ModuleAppLoginGate
        module={resolvedModule}
        tenantSlug={tenantSlug}
        branchId={branchId}
      >
        <Component {...props} />
      </ModuleAppLoginGate>
    );
  };

  WrappedComponent.displayName = `withModuleAuthGate(${
    Component.displayName || Component.name || 'Component'
  })`;

  return WrappedComponent;
}

export default ModuleAppLoginGate;
