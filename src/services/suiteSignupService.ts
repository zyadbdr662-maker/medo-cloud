import { sharedSupabaseClient as supabase } from '../lib/supabaseClient';
import { TenantIsolationService } from './tenantIsolationService';
import {
  APP_REGISTRY,
  clearGeneralSessionKeys,
  getAppBySuite,
  getSessionKeys,
  isPlanMatchingApp,
} from '../config/appRegistry';

export type IndependentSuiteType =
  | 'tenant'
  | 'pharmacy'
  | 'pro_trader'
  | 'qat_farmer'
  | 'civil_defense';

export const SUITE_PRODUCT_META: Record<
  IndependentSuiteType,
  { labelAr: string; emoji: string; defaultPlan: string; targetRoute: string; priceUsd: number }
> = {
  tenant: {
    labelAr: APP_REGISTRY.tenant.labelAr,
    emoji: APP_REGISTRY.tenant.emoji,
    defaultPlan: APP_REGISTRY.tenant.planType,
    targetRoute: APP_REGISTRY.tenant.route,
    priceUsd: APP_REGISTRY.tenant.price,
  },
  pharmacy: {
    labelAr: APP_REGISTRY.pharmacy.labelAr,
    emoji: APP_REGISTRY.pharmacy.emoji,
    defaultPlan: APP_REGISTRY.pharmacy.planType,
    targetRoute: APP_REGISTRY.pharmacy.route,
    priceUsd: APP_REGISTRY.pharmacy.price,
  },
  pro_trader: {
    labelAr: APP_REGISTRY.pro_trader.labelAr,
    emoji: APP_REGISTRY.pro_trader.emoji,
    defaultPlan: APP_REGISTRY.pro_trader.planType,
    targetRoute: APP_REGISTRY.pro_trader.route,
    priceUsd: APP_REGISTRY.pro_trader.price,
  },
  qat_farmer: {
    labelAr: APP_REGISTRY.qat_farmer.labelAr,
    emoji: APP_REGISTRY.qat_farmer.emoji,
    defaultPlan: APP_REGISTRY.qat_farmer.planType,
    targetRoute: APP_REGISTRY.qat_farmer.route,
    priceUsd: APP_REGISTRY.qat_farmer.price,
  },
  civil_defense: {
    labelAr: APP_REGISTRY.civil_defense.labelAr,
    emoji: APP_REGISTRY.civil_defense.emoji,
    defaultPlan: APP_REGISTRY.civil_defense.planType,
    targetRoute: APP_REGISTRY.civil_defense.route,
    priceUsd: APP_REGISTRY.civil_defense.price,
  },
};

export interface CreateIndependentTenantInput {
  suiteType: IndependentSuiteType;
  planType?: string;
  tenantName: string;
  ownerName: string;
  email: string;
  phone: string;
  country: string;
  currency: 'YER' | 'USD' | 'SAR';
  password: string;
  logoFile?: File | null;
  crNumber?: string;
}

export interface SuiteAuthResult {
  success: boolean;
  tenantSlug?: string;
  error?: string;
}

export interface SuiteStorageKeys {
  tenantSlugKey: string;
  branchIdKey: string;
  authenticatedKey: string;
  sessionClearedEvent: string;
}

export interface SuiteAccessVerification {
  allowed: boolean;
  reason?: string;
  approvalStatus?: string;
  subscription?: any;
  planType?: string;
  entityType?: IndependentSuiteType;
  accessToken?: string;
  daysLeft?: number | null;
}

const QAT_FARMER_MODULE_KEYS = [
  'qat_farming',
  'farm_cycles',
  'farm_water',
  'farm_inputs',
  'farm_debts',
  'farm_workers',
  'farm_wages',
  'farm_sales',
  'farm_community',
  'farm_reports',
];

const PRO_TRADER_MODULE_KEYS = [
  'pro_trader',
  'sales',
  'purchases',
  'inventory',
  'customers',
  'suppliers',
  'treasury',
  'accounting',
  'expenses',
  'revenues',
  'reports',
];

const PHARMACY_MODULE_KEYS = [
  'pharmacy',
  'pos',
  'inventory',
  'purchases',
  'customers',
  'customers_ar',
  'suppliers',
  'vouchers',
  'reports',
];

const GENERAL_TENANT_MODULE_KEYS = [
  'DASHBOARD',
  'SALES_RETURNS',
  'PURCHASES_RETURNS',
  'INVENTORY',
  'CUSTOMERS_AR',
  'VENDORS_AP',
  'CASH_AND_BANK',
  'VOUCHERS',
  'FINANCIAL_REPORTS',
];

const CIVIL_DEFENSE_MODULE_KEYS = [
  'civil_alerts',
  'civil_facilities',
  'settings',
];

function slugifyTenantName(name: string): string {
  const ascii = (name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const base = ascii || 'tenant';
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base}-${suffix}`;
}

export function getIsolatedSuiteKeys(suiteType: IndependentSuiteType): SuiteStorageKeys {
  const keys = getSessionKeys(suiteType);
  return {
    tenantSlugKey: keys.tenant,
    branchIdKey: keys.branch,
    authenticatedKey: keys.auth,
    sessionClearedEvent: keys.sessionClearedEvent,
  };
}

export function isPlanMatchingSuite(
  suiteType: IndependentSuiteType,
  rawPlanType: string | null | undefined
): boolean {
  return isPlanMatchingApp(suiteType, rawPlanType);
}

export function clearIsolatedSuiteSession(suiteType: IndependentSuiteType): void {
  if (typeof window === 'undefined') return;
  const keys = getIsolatedSuiteKeys(suiteType);
  try {
    localStorage.removeItem(keys.tenantSlugKey);
    sessionStorage.removeItem(keys.tenantSlugKey);
    localStorage.removeItem(keys.branchIdKey);
    sessionStorage.removeItem(keys.branchIdKey);
    localStorage.removeItem(keys.authenticatedKey);
    sessionStorage.removeItem(keys.authenticatedKey);
    if (suiteType === 'qat_farmer') {
      localStorage.removeItem('qat_farm_authenticated');
      sessionStorage.removeItem('qat_farm_authenticated');
    }
    if (suiteType === 'tenant') {
      localStorage.removeItem('medo_active_tenant_slug');
      localStorage.removeItem('medo_last_tenant');
    }
    window.dispatchEvent(new CustomEvent(keys.sessionClearedEvent));
  } catch {
    // ignore storage errors
  }
}

function saveSuiteSession(
  suiteType: IndependentSuiteType,
  tenantSlug: string,
  currency?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    const keys = getIsolatedSuiteKeys(suiteType);
    if (suiteType === 'tenant') {
      TenantIsolationService.setActiveTenant(tenantSlug);
      localStorage.setItem('medo_active_tenant_slug', tenantSlug);
      localStorage.setItem('medo_last_tenant', tenantSlug);
    } else {
      // منع تسرب الجلسة العامة عند الدخول لتطبيق متخصص
      clearGeneralSessionKeys();
    }
    localStorage.setItem(keys.tenantSlugKey, tenantSlug);
    sessionStorage.setItem(keys.tenantSlugKey, tenantSlug);
    localStorage.setItem(keys.authenticatedKey, '1');
    sessionStorage.setItem(keys.authenticatedKey, '1');
    if (currency) {
      const settingsKey = `suite_settings_${suiteType}_${tenantSlug}`;
      localStorage.setItem(
        settingsKey,
        JSON.stringify({
          defaultCurrency: currency,
          usdRate: '530',
          sarRate: '140',
          defaultUnit: suiteType === 'qat_farmer' ? 'قرف' : 'قطعة',
        })
      );
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function verifySuiteAccessAndApproval(
  suiteType: IndependentSuiteType,
  tenantSlug: string,
  expectedAccessToken?: string | null
): Promise<SuiteAccessVerification> {
  const cleanSlug = String(tenantSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return { allowed: false, reason: 'معرّف المنشأة مفقود — يرجى تسجيل الدخول أولاً' };
  }

  try {
    // 0) التحقق من tenants.entity_type و tenants.access_token
    const { data: tenantRow, error: tenantErr } = await supabase
      .from('tenants')
      .select('entity_type, is_active, access_token')
      .eq('tenant_slug', cleanSlug)
      .maybeSingle();

    if (tenantErr) {
      return {
        allowed: false,
        reason: `تعذر التحقق من بيانات المنشأة: ${tenantErr.message}`,
      };
    }

    const storedToken = String((tenantRow as any)?.access_token || '').trim();
    const cleanExpectedToken = String(expectedAccessToken || '').trim();
    if (cleanExpectedToken && (!storedToken || storedToken !== cleanExpectedToken)) {
      return {
        allowed: false,
        reason: 'الرابط غير صالح أو منتهي',
      };
    }

    const rawEntityType = String((tenantRow as any)?.entity_type || '').trim().toLowerCase();
    const resolvedEntityDef = rawEntityType ? getAppBySuite(rawEntityType) : null;
    if (resolvedEntityDef && resolvedEntityDef.entityType !== suiteType) {
      return {
        allowed: false,
        entityType: resolvedEntityDef.entityType,
        accessToken: storedToken || undefined,
        reason: `هذا الحساب مخصص لتطبيق ${resolvedEntityDef.labelAr} ولا يمكن فتحه داخل ${getAppBySuite(suiteType)?.labelAr || suiteType}.`,
      };
    }

    // 1) التحقق الإلزامي من اعتماد المالك في store_publish_requests
    const { data: reqRow, error: reqErr } = await supabase
      .from('store_publish_requests')
      .select('status, entity_type')
      .eq('tenant_slug', cleanSlug)
      .order('request_date', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (reqErr) {
      return {
        allowed: false,
        reason: `تعذر التحقق من حالة الاعتماد: ${reqErr.message}`,
      };
    }

    const approvalStatus = String(reqRow?.status || '').trim().toLowerCase();
    if (!reqRow || approvalStatus !== 'approved') {
      if (approvalStatus === 'rejected') {
        return {
          allowed: false,
          approvalStatus,
          reason: 'تم رفض طلب هذه المنشأة من الإدارة — يرجى التواصل مع الدعم.',
        };
      }
      return {
        allowed: false,
        approvalStatus: approvalStatus || 'pending',
        reason: 'بانتظار اعتماد الإدارة من بوابة المالك قبل السماح بالدخول.',
      };
    }

    // 2) التحقق من مطابقة باقة الاشتراك للتطبيق المفتوح وحالته
    const { data: subRow, error: subErr } = await supabase
      .from('subscriptions')
      .select('id, plan_type, status, end_date, expires_at, trial_ends_at, branch_id')
      .eq('tenant_slug', cleanSlug)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subErr) {
      return {
        allowed: false,
        reason: `تعذر التحقق من اشتراك المنشأة: ${subErr.message}`,
      };
    }
    if (!subRow) {
      return { allowed: false, reason: 'لا يوجد اشتراك مسجل لهذه المنشأة.' };
    }

    if (!isPlanMatchingSuite(suiteType, subRow.plan_type)) {
      return {
        allowed: false,
        planType: subRow.plan_type,
        entityType: resolvedEntityDef?.entityType,
        accessToken: storedToken || undefined,
        reason: 'هذه المنشأة غير مشتركة في هذا التطبيق',
      };
    }

    const subStatus = String(subRow.status || '').trim().toLowerCase();
    if (subStatus !== 'active' && subStatus !== 'trial') {
      return {
        allowed: false,
        reason:
          subStatus === 'pending'
            ? 'اشتراك المنشأة بانتظار التفعيل والاعتماد من بوابة المالك.'
            : 'انتهت صلاحية الاشتراك أو تم إيقافه.',
      };
    }

    const rawEnd =
      subStatus === 'trial' && subRow.trial_ends_at
        ? subRow.trial_ends_at
        : subRow.end_date || subRow.expires_at || subRow.trial_ends_at || null;
    const endDate = rawEnd ? new Date(rawEnd) : null;
    if (endDate && !Number.isNaN(endDate.getTime()) && endDate < new Date()) {
      return { allowed: false, reason: 'انتهت صلاحية الاشتراك لهذه المنشأة.' };
    }

    const daysLeft =
      endDate && !Number.isNaN(endDate.getTime())
        ? Math.max(0, Math.ceil((endDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : null;

    return {
      allowed: true,
      approvalStatus: 'approved',
      subscription: subRow,
      planType: subRow.plan_type,
      entityType: resolvedEntityDef?.entityType || suiteType,
      accessToken: storedToken || undefined,
      daysLeft,
    };
  } catch (err: any) {
    return {
      allowed: false,
      reason: err?.message || 'تعذر التحقق من صلاحية الدخول للتطبيق',
    };
  }
}

export async function createIndependentTenant(
  input: CreateIndependentTenantInput
): Promise<SuiteAuthResult> {
  const cleanEmail = (input.email || '').trim().toLowerCase();
  const cleanName = (input.tenantName || '').trim();
  const cleanOwner = (input.ownerName || '').trim();
  const cleanPhone = (input.phone || '').trim();
  const cleanCr = (input.crNumber || '').trim();
  const suiteType = input.suiteType;
  const appDef = getAppBySuite(suiteType) || APP_REGISTRY.tenant;
  const requestedPlan = (input.planType || '').trim();
  const planType =
    requestedPlan && isPlanMatchingSuite(appDef.entityType, requestedPlan)
      ? requestedPlan
      : appDef.planType;

  // منع إنشاء اشتراك عام لتطبيق متخصص
  if (appDef.entityType !== 'tenant' && !isPlanMatchingApp(appDef.entityType, planType)) {
    return {
      success: false,
      error: `الباقة "${planType}" لا تطابق التطبيق "${appDef.labelAr}"`,
    };
  }

  if (!cleanName || !cleanOwner || !cleanEmail || !cleanPhone) {
    return { success: false, error: 'يرجى تعبئة جميع الحقول الإلزامية' };
  }
  if ((input.password || '').length < 6) {
    return { success: false, error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف أو أرقام' };
  }

  try {
    // 1) تحقق من البريد غير مستخدم
    const { data: existingUser, error: existingErr } = await supabase
      .from('tenant_users')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (existingErr) {
      return { success: false, error: `تعذر التحقق من البريد: ${existingErr.message}` };
    }
    if (existingUser) {
      return { success: false, error: 'البريد مستخدم' };
    }

    // 2) إنشاء حساب Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: cleanEmail,
      password: input.password,
      options: {
        data: {
          name: cleanOwner,
          suite_type: suiteType,
        },
      },
    });

    if (authError) {
      return { success: false, error: `تعذر إنشاء الحساب: ${authError.message}` };
    }

    const authUserId = authData.user?.id;
    if (!authUserId) {
      return { success: false, error: 'فشل إنشاء المستخدم' };
    }
    if (Array.isArray(authData.user?.identities) && authData.user.identities.length === 0) {
      return { success: false, error: 'البريد مستخدم' };
    }

    // 3) توليد tenant_slug فريد
    const tenantSlug = slugifyTenantName(cleanName);

    // 4) رفع الشعار إن وُجد إلى Storage bucket tenant-logos
    let logoUrl: string | null = null;
    if (input.logoFile) {
      const ext = (input.logoFile.name.split('.').pop() || 'png')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');
      const storagePath = `${tenantSlug}/${Date.now()}.${ext || 'png'}`;
      const { error: uploadErr } = await supabase.storage
        .from('tenant-logos')
        .upload(storagePath, input.logoFile, { upsert: true });

      if (uploadErr) {
        return { success: false, error: `تعذر رفع شعار المنشأة: ${uploadErr.message}` };
      }

      const { data: publicData } = supabase.storage
        .from('tenant-logos')
        .getPublicUrl(storagePath);
      logoUrl = publicData?.publicUrl || null;
    }

    const nowDate = new Date();
    const nowIso = nowDate.toISOString();
    const trialEndsIso = new Date(
      nowDate.getTime() + 14 * 24 * 60 * 60 * 1000
    ).toISOString();

    // 5) INSERT tenants مع فرض entity_type الصحيح من APP_REGISTRY
    const { error: tenantErr } = await supabase.from('tenants').insert({
      tenant_slug: tenantSlug,
      name_ar: cleanName,
      name_en: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      address: cleanCr || input.country || '',
      logo_url: logoUrl,
      entity_type: appDef.entityType,
      current_points: 0,
      max_points: 0,
      is_active: false,
      module_overrides: {},
    });

    if (tenantErr) {
      return { success: false, error: `تعذر إنشاء المنشأة: ${tenantErr.message}` };
    }

    // 6) INSERT subscriptions (status lowercase: 'trial', no updated_at)
    const { error: subErr } = await supabase.from('subscriptions').insert({
      tenant_slug: tenantSlug,
      plan_type: planType,
      plan_id: planType,
      status: 'trial',
      start_date: nowIso,
      trial_ends_at: trialEndsIso,
      expires_at: trialEndsIso,
      billing_cycle: 'monthly',
      created_by: authUserId,
    });

    if (subErr) {
      return { success: false, error: `تعذر تفعيل الفترة التجريبية: ${subErr.message}` };
    }

    // 7) INSERT tenant_users (بدون حفظ كلمة مرور نصية — Auth يتولى)
    const { error: userErr } = await supabase.from('tenant_users').insert({
      id: authUserId,
      tenant_slug: tenantSlug,
      email: cleanEmail,
      name: cleanOwner,
      role: 'owner',
      status: 'active',
    });

    if (userErr) {
      return { success: false, error: `تعذر تسجيل المالك: ${userErr.message}` };
    }

    // 8) قراءة allowed_modules والسعر ديناميكياً من plan_configurations وإدراجها في tenant_modules
    const { data: planConfig, error: planConfigErr } = await supabase
      .from('plan_configurations')
      .select('allowed_modules, price_usd, price')
      .eq('plan_type', planType)
      .maybeSingle();

    if (planConfigErr) {
      return {
        success: false,
        error: `تعذر قراءة وحدات الباقة من plan_configurations: ${planConfigErr.message}`,
      };
    }

    const rawAllowed = planConfig?.allowed_modules;
    let dynamicModules: string[] = [];
    if (Array.isArray(rawAllowed)) {
      dynamicModules = rawAllowed
        .map((m) => String(m || '').trim())
        .filter(Boolean);
    } else if (typeof rawAllowed === 'string' && rawAllowed.trim()) {
      try {
        const parsed = JSON.parse(rawAllowed);
        if (Array.isArray(parsed)) {
          dynamicModules = parsed
            .map((m) => String(m || '').trim())
            .filter(Boolean);
        }
      } catch {
        dynamicModules = rawAllowed
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean);
      }
    }

    const moduleKeys = Array.from(new Set(dynamicModules));
    if (moduleKeys.length === 0) {
      return {
        success: false,
        error: `لا توجد وحدات مفعلة (allowed_modules) للباقة "${planType}" في جدول plan_configurations`,
      };
    }

    const createUuid = (): string =>
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });

    const moduleRows = moduleKeys.map((module_key) => ({
      id: createUuid(),
      tenant_slug: tenantSlug,
      module_key,
      is_enabled: true,
    }));
    const { error: modulesErr } = await supabase.from('tenant_modules').insert(moduleRows);
    if (modulesErr) {
      return { success: false, error: `تعذر تفعيل الوحدات: ${modulesErr.message}` };
    }

    // 9) INSERT tenant_points_balance
    const { error: balanceErr } = await supabase.from('tenant_points_balance').insert({
      tenant_slug: tenantSlug,
      balance: 0,
    });
    if (balanceErr) {
      return { success: false, error: `تعذر تهيئة رصيد النقاط: ${balanceErr.message}` };
    }

    // 10) INSERT store_publish_requests مع السعر الفعلي والباقة المطلوبة
    const rawPlanPrice = Number((planConfig as any)?.price_usd ?? (planConfig as any)?.price);
    const resolvedAmountUsd =
      Number.isFinite(rawPlanPrice) && rawPlanPrice >= 0
        ? rawPlanPrice
        : appDef.price;

    const publishReqBase = {
      tenant_slug: tenantSlug,
      tenant_name: cleanName,
      status: 'pending',
      request_date: nowIso,
      amount_usd: resolvedAmountUsd,
      entity_type: appDef.entityType,
    };

    let { error: reqErr } = await supabase
      .from('store_publish_requests')
      .insert({ ...publishReqBase, plan_type: planType });

    if (
      reqErr &&
      (String(reqErr.code || '') === '42703' ||
        String(reqErr.code || '') === 'PGRST204' ||
        String(reqErr.message || '').toLowerCase().includes('plan_type'))
    ) {
      const retry = await supabase.from('store_publish_requests').insert(publishReqBase);
      reqErr = retry.error;
    }

    if (reqErr) {
      return { success: false, error: `تعذر تسجيل طلب المراجعة: ${reqErr.message}` };
    }

    // 11) لا يتم تسجيل الدخول التلقائي — يُنتظر اعتماد المالك من بوابة المالك أولاً
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore signOut cleanup error
    }

    // 12) نجاح
    return { success: true, tenantSlug };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'حدث خطأ غير متوقع أثناء إنشاء المنشأة',
    };
  }
}

export async function signInIndependentSuite(params: {
  suiteType: IndependentSuiteType;
  email: string;
  password: string;
}): Promise<SuiteAuthResult> {
  const cleanEmail = (params.email || '').trim().toLowerCase();
  if (!cleanEmail || !params.password) {
    return { success: false, error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' };
  }

  try {
    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: params.password,
    });
    if (authErr) {
      return { success: false, error: `بيانات الدخول غير صحيحة: ${authErr.message}` };
    }

    const { data: userRow, error: userErr } = await supabase
      .from('tenant_users')
      .select('tenant_slug, default_branch_id')
      .eq('email', cleanEmail)
      .maybeSingle();

    if (userErr) {
      await supabase.auth.signOut();
      return { success: false, error: `تعذر جلب بيانات المنشأة: ${userErr.message}` };
    }
    const slug = String(userRow?.tenant_slug || '').trim().toLowerCase();
    if (!slug) {
      await supabase.auth.signOut();
      return { success: false, error: 'لا توجد منشأة مرتبطة بهذا البريد الإلكتروني' };
    }

    const accessCheck = await verifySuiteAccessAndApproval(params.suiteType, slug);
    if (!accessCheck.allowed) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: accessCheck.reason || 'تعذر التحقق من اعتماد المنشأة للدخول لهذا التطبيق',
      };
    }

    saveSuiteSession(params.suiteType, slug);
    if (userRow?.default_branch_id) {
      try {
        const keys = getIsolatedSuiteKeys(params.suiteType);
        localStorage.setItem(keys.branchIdKey, String(userRow.default_branch_id));
        sessionStorage.setItem(keys.branchIdKey, String(userRow.default_branch_id));
      } catch {
        // ignore storage errors
      }
    }

    return { success: true, tenantSlug: slug };
  } catch (err: any) {
    return { success: false, error: err?.message || 'تعذر تسجيل الدخول' };
  }
}
