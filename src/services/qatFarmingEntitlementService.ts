import { supabase } from '../lib/supabaseClient';
import {
  QAT_FARMING_CONFIG,
  getQatFarmingIsolationUrl,
} from '../config/qatFarmingConfig';

export interface QatFarmingEntitlement {
  hasAccess: boolean;
  reason?: string;
  subscription?: any;
  pointsBalance?: number;
  pointsBalanceError?: string;
  daysLeft?: number | null;
  planName?: string;
}

const resolveCurrentUserRole = async (explicitRole?: string): Promise<string> => {
  if (explicitRole && explicitRole.trim()) {
    return explicitRole.trim().toLowerCase();
  }

  if (typeof window !== 'undefined') {
    try {
      const directRole =
        localStorage.getItem('mdo_user_role') ||
        localStorage.getItem('medo_tenant_role') ||
        localStorage.getItem('medo_user_branch_role') ||
        localStorage.getItem('medo_allowed_modules_role') ||
        '';
      if (directRole.trim()) {
        return directRole.trim().toLowerCase();
      }

      const authUserRaw = localStorage.getItem('medo_auth_user');
      if (authUserRaw) {
        const parsed = JSON.parse(authUserRaw);
        const parsedRole = String(parsed?.role || '').trim().toLowerCase();
        if (parsedRole) {
          return parsedRole;
        }
      }
    } catch {
      // Ignore storage access or JSON parse issues
    }
  }

  try {
    const { data } = await supabase.auth.getUser();
    const metaRole =
      data?.user?.app_metadata?.role || data?.user?.user_metadata?.role || '';
    return String(metaRole).trim().toLowerCase();
  } catch {
    return '';
  }
};

import { verifySuiteAccessAndApproval } from './suiteSignupService';

export const checkQatFarmingEntitlement = async (
  activeSlug: string,
  branchId?: string,
  _userRole?: string
): Promise<QatFarmingEntitlement> => {
  const cleanSlug = (activeSlug || '').trim().toLowerCase();
  const cleanBranchId = (branchId || '').trim();

  if (!cleanSlug) {
    return { hasAccess: false, reason: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  try {
    const verification = await verifySuiteAccessAndApproval('qat_farmer', cleanSlug);
    if (!verification.allowed) {
      return {
        hasAccess: false,
        reason: verification.reason || 'تعذر التحقق من أهلية الدخول لنظام مزارع القات',
      };
    }

    const subs = verification.subscription;

    if (
      cleanBranchId &&
      subs?.branch_id &&
      String(subs.branch_id).trim() !== cleanBranchId
    ) {
      return { hasAccess: false, reason: 'الباقة مرتبطة بفرع آخر' };
    }

    const { data: balance, error: balanceErr } = await supabase
      .from('tenant_points_balance')
      .select('balance')
      .eq('tenant_slug', cleanSlug)
      .maybeSingle();

    if (balanceErr) {
      console.error('QatFarming points balance fetch error:', balanceErr);
    }

    return {
      hasAccess: true,
      subscription: subs,
      pointsBalance: Math.max(0, Number(balance?.balance ?? 0) || 0),
      pointsBalanceError: balanceErr
        ? `تعذر قراءة رصيد النقاط: ${balanceErr.message}`
        : undefined,
      daysLeft: verification.daysLeft ?? null,
      planName: subs?.plan_type || QAT_FARMING_CONFIG.packageSlug,
    };
  } catch (err: any) {
    console.error('QatFarming entitlement check error:', err);
    return {
      hasAccess: false,
      reason: `فشل التحقق: ${err?.message || 'خطأ غير متوقع'}`,
    };
  }
};

export const getQatFarmingSubscriptionUrl = async (
  activeSlug: string,
  branchId: string
): Promise<string> => {
  return getQatFarmingIsolationUrl(activeSlug, branchId);
};
