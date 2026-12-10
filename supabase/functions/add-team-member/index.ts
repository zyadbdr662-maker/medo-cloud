// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { tenant_slug, name, email, password, role } = await req.json();
    
    // ✅ التعديل الأهم: إنشاء عميل Admin بشكل صريح مع تعطيل الجلسات
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { 
        auth: { 
          persistSession: false, 
          autoRefreshToken: false 
        } 
      }
    );

    // 1. محاولة إنشاء حساب الموظف في Supabase Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: password,
      email_confirm: true, 
    });

    if (authError) {
      // 🚨 إظهار الخطأ الحقيقي القادم من Supabase
      console.error("Supabase Auth Error:", JSON.stringify(authError, null, 2));
      throw new Error(`فشل إنشاء الحساب: ${authError.message}`);
    }

    // 2. ربط الموظف بالمنشأة في جدول tenant_users
    const { error: userError } = await supabaseAdmin
      .from('tenant_users')
      .insert([{
        id: authData.user.id,
        tenant_slug: tenant_slug,
        email: email,
        name: name,
        role: role,
        status: 'ACTIVE'
      }]);

    if (userError) {
      // 🚨 إظهار الخطأ الحقيقي إذا فشل الربط
      console.error("Database Error:", JSON.stringify(userError, null, 2));
      throw new Error(`فشل ربط الموظف بالمنشأة: ${userError.message} (Code: ${userError.code})`);
    }

    return new Response(JSON.stringify({ success: true, message: "تم إضافة الموظف بنجاح" }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
      status: 200 
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
      status: 400 
    });
  }
})
