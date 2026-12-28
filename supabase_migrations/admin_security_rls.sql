-- ============================================================================
-- تأمين بوابة المالك (/admin) — جداول الأدوار + سجل التدقيق + سياسات RLS مع MFA (aal2)
-- تشغيل يدوي في Supabase SQL Editor بصلاحية المالك (postgres/service_role)
-- ============================================================================

-- 1) جدول مديري النظام (المصدر الوحيد للحقيقة للتحقق من SUPER_ADMIN)
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'SUPER_ADMIN' check (role in ('SUPER_ADMIN')),
  is_active boolean not null default true,
  mfa_enforced boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) جدول سجل التدقيق الأمني للعمليات الحساسة في بوابة المالك
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null,
  target text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_log_created_at
  on public.admin_audit_log (created_at desc);

create index if not exists idx_admin_audit_log_action
  on public.admin_audit_log (action);

-- 3) دوال مساعدة غير متكررة (SECURITY DEFINER) للتحقق من الصلاحية ومستوى المصادقة aal2
create or replace function public.is_aal2()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
      and au.role = 'SUPER_ADMIN'
      and au.is_active = true
  );
$$;

create or replace function public.is_verified_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin() and public.is_aal2();
$$;

grant execute on function public.is_aal2() to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.is_verified_super_admin() to authenticated;

-- 4) تفعيل RLS على جدول admin_users
alter table public.admin_users enable row level security;

drop policy if exists "admin_users_self_read" on public.admin_users;
create policy "admin_users_self_read"
  on public.admin_users
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_verified_super_admin());

drop policy if exists "admin_users_super_admin_write" on public.admin_users;
create policy "admin_users_super_admin_write"
  on public.admin_users
  for all
  to authenticated
  using (public.is_verified_super_admin())
  with check (public.is_verified_super_admin());

-- 5) تفعيل RLS على جدول admin_audit_log (قراءة وإضافة فقط لـ SUPER_ADMIN بـ aal2، لا تعديل ولا حذف)
alter table public.admin_audit_log enable row level security;

drop policy if exists "admin_audit_log_read_verified_admin" on public.admin_audit_log;
create policy "admin_audit_log_read_verified_admin"
  on public.admin_audit_log
  for select
  to authenticated
  using (public.is_verified_super_admin());

drop policy if exists "admin_audit_log_insert_verified_admin" on public.admin_audit_log;
create policy "admin_audit_log_insert_verified_admin"
  on public.admin_audit_log
  for insert
  to authenticated
  with check (public.is_verified_super_admin() and actor_user_id = auth.uid());

-- 6) تشديد RLS على الجداول الحساسة لبوابة المالك (subscriptions, tenants, store_publish_requests)
-- ملاحظة: تحافظ السياسات التالية على عزل المستأجرين للواجهات الأخرى وتمنح صلاحيات الإدارة الكاملة فقط لـ SUPER_ADMIN مع aal2.

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'subscriptions') then
    execute 'alter table public.subscriptions enable row level security';
    execute 'drop policy if exists "subscriptions_verified_super_admin_all" on public.subscriptions';
    execute $p$
      create policy "subscriptions_verified_super_admin_all"
        on public.subscriptions
        for all
        to authenticated
        using (public.is_verified_super_admin())
        with check (public.is_verified_super_admin())
    $p$;
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'tenants') then
    execute 'alter table public.tenants enable row level security';
    execute 'drop policy if exists "tenants_verified_super_admin_all" on public.tenants';
    execute $p$
      create policy "tenants_verified_super_admin_all"
        on public.tenants
        for all
        to authenticated
        using (public.is_verified_super_admin())
        with check (public.is_verified_super_admin())
    $p$;
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'store_publish_requests') then
    execute 'alter table public.store_publish_requests enable row level security';
    execute 'drop policy if exists "store_publish_requests_verified_super_admin_all" on public.store_publish_requests';
    execute $p$
      create policy "store_publish_requests_verified_super_admin_all"
        on public.store_publish_requests
        for all
        to authenticated
        using (public.is_verified_super_admin())
        with check (public.is_verified_super_admin())
    $p$;
  end if;
end $$;

-- 7) خطوة إعداد المالك الأول (عدّل القيم ونفّذها مرة واحدة فقط):
-- insert into public.admin_users (user_id, email, role, is_active, mfa_enforced)
-- values ('<AUTH_USER_UUID>', 'owner@example.com', 'SUPER_ADMIN', true, true)
-- on conflict (user_id) do update set role = 'SUPER_ADMIN', is_active = true, updated_at = now();

notify pgrst, 'reload schema';
