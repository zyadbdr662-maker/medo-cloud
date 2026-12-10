// @ts-nocheck
/**
 * ==============================================================================
 * 📁 Supabase Edge Function: create-tenant
 * مسار الدالة: supabase/functions/create-tenant/index.ts
 *
 * الغرض:
 * 1. إنشاء حساب مدير المنشأة في Supabase Auth (تأكيد البريد تلقائياً)
 * 2. إنشاء سجل اشتراك المنشأة في جدول `subscriptions` باستخدام INSERT فقط
 * 3. ربط المدير في جدول `tenant_users` باستخدام INSERT فقط (تجنب أخطاء 42P10)
 * 4. تعطيل حفظ الجلسات persistSession: false لحماية الـ Admin Client
 * 5. شفافية تامة في طباعة وتمرير كود ورسالة الخطأ الدقيقة
 * ==============================================================================
 */

// إعلان بيئة Deno لتفادي أي تحذيرات أثناء فحص TypeScript
declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE",
};

serve(async (req: Request) => {
  // 1. التعامل مع طلبات Preflight (CORS)
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 2. قراءة مفاتيح السيرفر من متغيرات البيئة السرية (Edge Environment)
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      console.error("[create-tenant] Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
      return new Response(
        JSON.stringify({
          success: false,
          error: "إعدادات الخادم ناقصة: لم يتم العثور على SUPABASE_SERVICE_ROLE_KEY",
          code: "CONFIG_MISSING_KEY",
          step: "ENV_CHECK",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // 3. تهيئة عميل الصلاحيات العليا (Admin Client) مع إجبار persistSession: false
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // 4. قراءة وتدقيق البيانات الواردة في الطلب
    const body = await req.json().catch(() => ({}));
    const { slug, name, email, password, planType, days } = body;

    if (!slug || !email) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "بيانات ناقصة: معرف المنشأة (slug) والبريد الإلكتروني (email) إلزاميان",
          code: "VALIDATION_ERROR",
          step: "INPUT_VALIDATION",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const cleanSlug = String(slug).trim().toLowerCase();
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name || "منشأة جديدة").trim();
    const cleanPassword = String(password || "MeDo@TenantDefault2026!").trim();
    const chosenPlan = planType || "TRIAL";
    const durationDays = Number(days) || 14;

    console.log(`[create-tenant] 🚀 Processing creation for tenant: ${cleanSlug}, Email: ${cleanEmail}`);

    // =========================================================================
    // 5. الخطوة الأولى: إنشاء حساب المستخدم في Supabase Auth (أو جلبه إن كان موجوداً)
    // =========================================================================
    let authUserId: string | null = null;

    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: cleanEmail,
      password: cleanPassword,
      email_confirm: true, // تأكيد فوري لتجاوز خطوة انتظار البريد
      user_metadata: {
        name: cleanName,
        tenant_slug: cleanSlug,
        role: "SYSTEM_ADMIN",
      },
    });

    if (authError) {
      const msg = authError.message.toLowerCase();
      // إذا كان الحساب موجوداً مسبقاً في auth.users، نستمر ونربطه بالمنشأة
      if (msg.includes("already registered") || msg.includes("already been registered")) {
        console.warn(`[create-tenant] User ${cleanEmail} already exists in auth.users. Linking existing user.`);
        // محاولة جلب المستخدم لمعرفة الـ ID
        const { data: userList } = await supabaseAdmin.auth.admin.listUsers();
        const existingAuthUser = userList?.users?.find(
          (u) => u.email?.toLowerCase() === cleanEmail
        );
        if (existingAuthUser) {
          authUserId = existingAuthUser.id;
        }
      } else {
        console.error("[create-tenant] ❌ Auth user creation failed:", authError);
        return new Response(
          JSON.stringify({
            success: false,
            error: `فشل إنشاء حساب المستخدم في Auth: ${authError.message}`,
            code: (authError as any).code || "AUTH_CREATE_USER_FAILED",
            details: authError.message,
            step: "AUTH_CREATE_USER",
          }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    } else if (authData?.user) {
      authUserId = authData.user.id;
      console.log(`[create-tenant] ✓ Auth user created with ID: ${authUserId}`);
    }

    // =========================================================================
    // 6. الخطوة الثانية: التحقق وإدراج سجل الاشتراك في جدول `subscriptions`
    //    🚨 قاعدة صارمة: استخدام insert فقط بدون upsert أو onConflict (تجنب 42P10)
    // =========================================================================
    const trialEndsDate = new Date();
    trialEndsDate.setDate(trialEndsDate.getDate() + durationDays);
    const trialEndsAt = trialEndsDate.toISOString();

    // فحص ما إذا كان هناك اشتراك مسبق لهذه المنشأة
    const { data: existingSub, error: subCheckError } = await supabaseAdmin
      .from("subscriptions")
      .select("id")
      .eq("tenant_slug", cleanSlug)
      .maybeSingle();

    if (subCheckError && subCheckError.code !== "PGRST116") {
      console.warn("[create-tenant] Warning checking subscriptions:", subCheckError);
    }

    if (!existingSub) {
      const subscriptionRecord = {
        tenant_slug: cleanSlug,
        company_name: cleanName,
        plan_type: chosenPlan,
        status: "ACTIVE",
        trial_ends_at: trialEndsAt,
        max_points: 10.0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { error: subInsertError } = await supabaseAdmin
        .from("subscriptions")
        .insert([subscriptionRecord]);

      if (subInsertError) {
        console.error("[create-tenant] ❌ Subscription insert failed:", subInsertError);
        return new Response(
          JSON.stringify({
            success: false,
            error: `فشل إدراج الاشتراك في قاعدة البيانات: ${subInsertError.message}`,
            code: subInsertError.code || "SUBSCRIPTION_INSERT_FAILED",
            details: subInsertError.details || subInsertError.message,
            step: "INSERT_SUBSCRIPTION",
          }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      console.log(`[create-tenant] ✓ Subscription inserted for tenant: ${cleanSlug}`);
    } else {
      console.log(`[create-tenant] ℹ Subscription already exists for tenant: ${cleanSlug}`);
    }

    // =========================================================================
    // 7. الخطوة الثالثة: التحقق وإدراج مدير المنشأة في جدول `tenant_users`
    //    🚨 قاعدة صارمة: استخدام insert فقط بدون upsert أو onConflict
    // =========================================================================
    const { data: existingTenantUser, error: userCheckError } = await supabaseAdmin
      .from("tenant_users")
      .select("id")
      .eq("tenant_slug", cleanSlug)
      .ilike("email", cleanEmail)
      .maybeSingle();

    if (userCheckError && userCheckError.code !== "PGRST116") {
      console.warn("[create-tenant] Warning checking tenant_users:", userCheckError);
    }

    if (!existingTenantUser) {
      const tenantUserRecord = {
        tenant_slug: cleanSlug,
        name: cleanName,
        email: cleanEmail,
        role: "SYSTEM_ADMIN",
        status: "ACTIVE",
        points: 1.0,
        created_at: new Date().toISOString(),
      };

      const { error: userInsertError } = await supabaseAdmin
        .from("tenant_users")
        .insert([tenantUserRecord]);

      if (userInsertError) {
        console.error("[create-tenant] ❌ tenant_users insert failed:", userInsertError);
        return new Response(
          JSON.stringify({
            success: false,
            error: `فشل ربط المستخدم بالمنشأة (tenant_users): ${userInsertError.message}`,
            code: userInsertError.code || "TENANT_USER_INSERT_FAILED",
            details: userInsertError.details || userInsertError.message,
            step: "INSERT_TENANT_USER",
          }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
      console.log(`[create-tenant] ✓ Manager linked in tenant_users for tenant: ${cleanSlug}`);
    } else {
      console.log(`[create-tenant] ℹ User already linked in tenant_users for tenant: ${cleanSlug}`);
    }

    // =========================================================================
    // 8. الاستجابة بنجاح تام وإرجاع البيانات المكتملة
    // =========================================================================
    return new Response(
      JSON.stringify({
        success: true,
        message: `تم إنشاء المنشأة "${cleanSlug}" وربط المدير بنجاح`,
        tenant_slug: cleanSlug,
        email: cleanEmail,
        name: cleanName,
        role: "SYSTEM_ADMIN",
        auth_user_id: authUserId,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err: any) {
    console.error("[create-tenant] ❌ Unexpected fatal exception:", err);
    return new Response(
      JSON.stringify({
        success: false,
        error: `خطأ استثنائي غير متوقع: ${err.message || String(err)}`,
        code: "UNEXPECTED_SERVER_ERROR",
        details: String(err),
        step: "GLOBAL_TRY_CATCH",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
