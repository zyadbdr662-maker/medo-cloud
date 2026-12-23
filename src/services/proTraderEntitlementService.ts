import { supabase } from '../lib/supabaseClient';
import {
  PRO_TRADER_CONFIG,
  getProTraderIsolationUrl,
} from '../config/proTraderPackageConfig';

export interface ProTraderEntitlement {
  hasAccess: boolean;
  reason?: string;
  subscription?: any;
  pointsBalance?: number;
  pointsBalanceError?: string;
  daysLeft?: number | null;
  planName?: string;
}

export const checkProTraderEntitlement = async (
  activeSlug: string,
  branchId?: string
): Promise<ProTraderEntitlement> => {
  const cleanSlug = (activeSlug || '').trim().toLowerCase();
  const cleanBranchId = (branchId || '').trim();

  if (!cleanSlug) {
    return { hasAccess: false, reason: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  try {
    // 1) التحقق من الاشتراك النشط
    const { data: subs, error: subsErr } = await supabase
      .from('subscriptions')
      .select(
        'id, plan_type, status, end_date, expires_at, trial_ends_at, points_used, branch_id'
      )
      .eq('tenant_slug', cleanSlug)
      .in('status', ['active', 'trial'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subsErr) throw subsErr;
    if (!subs) {
      return { hasAccess: false, reason: 'لا يوجد اشتراك نشط لهذه المنشأة' };
    }

    // 2) التحقق من أن الباقة هي pro_trader_suite
    const isProTrader = String(subs.plan_type || '')
      .toLowerCase()
      .includes('pro_trader');
    if (!isProTrader) {
      return {
        hasAccess: false,
        reason: 'هذه المنشأة ليست على باقة «نظام التاجر المحترف»',
      };
    }

    // 3) التحقق من الفرع
    if (cleanBranchId && subs.branch_id && String(subs.branch_id).trim() !== cleanBranchId) {
      return { hasAccess: false, reason: 'الباقة مرتبطة بفرع آخر' };
    }

    // 4) التحقق من تاريخ الانتهاء
    const isTrial =
      String(subs.status).toLowerCase() === 'trial' && Boolean(subs.trial_ends_at);
    const endDate = isTrial
      ? new Date(subs.trial_ends_at)
      : subs.end_date
      ? new Date(subs.end_date)
      : subs.expires_at
      ? new Date(subs.expires_at)
      : null;

    if (endDate && !Number.isNaN(endDate.getTime()) && endDate < new Date()) {
      return { hasAccess: false, reason: 'انتهت صلاحية الاشتراك' };
    }

    const daysLeft =
      endDate && !Number.isNaN(endDate.getTime())
        ? Math.max(
            0,
            Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          )
        : null;

    // 5) جلب رصيد النقاط (إن وُجد)
    const { data: balance, error: balanceErr } = await supabase
      .from('tenant_points_balance')
      .select('balance')
      .eq('tenant_slug', cleanSlug)
      .maybeSingle();

    if (balanceErr) {
      console.error('ProTrader points balance fetch error:', balanceErr);
    }

    return {
      hasAccess: true,
      subscription: subs,
      pointsBalance: Math.max(0, Number(balance?.balance ?? 0) || 0),
      pointsBalanceError: balanceErr
        ? `تعذر قراءة رصيد النقاط: ${balanceErr.message}`
        : undefined,
      daysLeft,
      planName: subs.plan_type || PRO_TRADER_CONFIG.packageSlug,
    };
  } catch (err: any) {
    console.error('ProTrader entitlement check error:', err);
    return {
      hasAccess: false,
      reason: `فشل التحقق: ${err?.message || 'خطأ غير متوقع'}`,
    };
  }
};

export const getProTraderSubscriptionUrl = async (
  activeSlug: string,
  branchId: string
): Promise<string> => {
  return getProTraderIsolationUrl(activeSlug, branchId);
};
