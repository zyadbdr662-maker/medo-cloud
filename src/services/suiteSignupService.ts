import { supabase } from '../lib/supabaseClient';
import { TenantIsolationService } from './tenantIsolationService';

export type IndependentSuiteType = 'pro_trader' | 'qat_farmer';

export interface CreateIndependentTenantInput {
  suiteType: IndependentSuiteType;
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

function saveSuiteSession(
  suiteType: IndependentSuiteType,
  tenantSlug: string,
  currency?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    TenantIsolationService.setActiveTenant(tenantSlug);
    localStorage.setItem('activeTenantSlug', tenantSlug);
    sessionStorage.setItem('activeTenantSlug', tenantSlug);
    localStorage.setItem('medo_last_tenant', tenantSlug);
    localStorage.setItem(
      suiteType === 'qat_farmer' ? 'qat_farmer_authenticated' : 'pro_trader_authenticated',
      '1'
    );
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

export async function createIndependentTenant(
  input: CreateIndependentTenantInput
): Promise<SuiteAuthResult> {
  const cleanEmail = (input.email || '').trim().toLowerCase();
  const cleanName = (input.tenantName || '').trim();
  const cleanOwner = (input.ownerName || '').trim();
  const cleanPhone = (input.phone || '').trim();
  const cleanCr = (input.crNumber || '').trim();
  const suiteType = input.suiteType;
  const planType = suiteType === 'qat_farmer' ? 'qat_farming_suite' : 'pro_trader_suite';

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
      return { success: false, error: 'البريد مستخدم مسبقاً — يرجى تسجيل الدخول' };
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

    const authUserId = authData.user?.id || null;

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

    // 5) INSERT tenants
    const { error: tenantErr } = await supabase.from('tenants').insert({
      tenant_slug: tenantSlug,
      name_ar: cleanName,
      name_en: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      address: cleanCr || input.country || '',
      logo_url: logoUrl,
      current_points: 0,
      max_points: 0,
      is_active: true,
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
      tenant_slug: tenantSlug,
      email: cleanEmail,
      name: cleanOwner,
      role: 'owner',
      status: 'active',
    });

    if (userErr) {
      return { success: false, error: `تعذر تسجيل المالك: ${userErr.message}` };
    }

    // 8) INSERT tenant_modules
    const moduleKeys =
      suiteType === 'qat_farmer' ? QAT_FARMER_MODULE_KEYS : PRO_TRADER_MODULE_KEYS;
    const moduleRows = moduleKeys.map((module_key) => ({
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

    // 10) INSERT store_publish_requests
    const { error: reqErr } = await supabase.from('store_publish_requests').insert({
      tenant_slug: tenantSlug,
      tenant_name: cleanName,
      status: 'pending',
      request_date: nowIso,
      amount_usd: 5,
      entity_type: suiteType === 'qat_farmer' ? 'qat_farmer' : 'pro_trader',
    });
    if (reqErr) {
      return { success: false, error: `تعذر تسجيل طلب المراجعة: ${reqErr.message}` };
    }

    // 11) حفظ الجلسة محلياً
    saveSuiteSession(suiteType, tenantSlug, input.currency);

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
      return { success: false, error: `تعذر جلب بيانات المنشأة: ${userErr.message}` };
    }
    const slug = String(userRow?.tenant_slug || '').trim().toLowerCase();
    if (!slug) {
      return { success: false, error: 'لا توجد منشأة مرتبطة بهذا البريد الإلكتروني' };
    }

    saveSuiteSession(params.suiteType, slug);
    if (userRow?.default_branch_id) {
      try {
        localStorage.setItem('activeBranchId', String(userRow.default_branch_id));
      } catch {
        // ignore storage errors
      }
    }

    return { success: true, tenantSlug: slug };
  } catch (err: any) {
    return { success: false, error: err?.message || 'تعذر تسجيل الدخول' };
  }
}
