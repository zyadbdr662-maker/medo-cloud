import { supabase } from "../lib/supabaseClient";
import { generateTenantSQLDumpString } from "./sqlDumpService";

export type CloudDbProvider = "HUAWEI" | "ALI" | "TENCENT";

export interface ExternalDbConnection {
  id?: string;
  tenant_slug: string;
  cloud_provider: CloudDbProvider;
  host: string;
  port: number;
  database_name: string;
  username: string;
  password: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ExternalDbTestResult {
  success: boolean;
  cloud_provider?: CloudDbProvider | null;
  serverVersion?: string;
  databaseName?: string;
  sslActive?: boolean;
  latencyMs?: number;
  message?: string;
  error?: string;
}

export interface ExternalCloudBackupResult {
  success: boolean;
  cloud_provider: CloudDbProvider;
  providerNameAr: string;
  host: string;
  databaseName: string;
  fileName: string;
  totalTables: number;
  totalRows: number;
  serverVersion?: string;
  latencyMs?: number;
  executionMs?: number;
  executedAt?: string;
}

export const CLOUD_PROVIDER_META: Record<
  CloudDbProvider,
  {
    key: CloudDbProvider;
    nameAr: string;
    nameEn: string;
    badge: string;
    hostPlaceholder: string;
    defaultPort: number;
    accentClass: string;
  }
> = {
  HUAWEI: {
    key: "HUAWEI",
    nameAr: "سحابة هواوي (Huawei Cloud RDS)",
    nameEn: "Huawei Cloud PostgreSQL",
    badge: "Huawei RDS",
    hostPlaceholder: "xxxx.rds.myhuaweicloud.com",
    defaultPort: 5432,
    accentClass: "text-rose-300 border-rose-500/40 bg-rose-500/10",
  },
  ALI: {
    key: "ALI",
    nameAr: "سحابة علي بابا (Alibaba Cloud ApsaraDB)",
    nameEn: "Alibaba Cloud PostgreSQL",
    badge: "Alibaba ApsaraDB",
    hostPlaceholder: "pgm-xxxx.pg.rds.aliyuncs.com",
    defaultPort: 5432,
    accentClass: "text-amber-300 border-amber-500/40 bg-amber-500/10",
  },
  TENCENT: {
    key: "TENCENT",
    nameAr: "سحابة تينسنت (Tencent Cloud PostgreSQL)",
    nameEn: "TencentDB for PostgreSQL",
    badge: "TencentDB PG",
    hostPlaceholder: "postgres-xxxx.sql.tencentcdb.com",
    defaultPort: 5432,
    accentClass: "text-sky-300 border-sky-500/40 bg-sky-500/10",
  },
};

export const EXTERNAL_DB_CONNECTIONS_TABLE_SQL = `-- ============================================================================
-- MeDo ERP - جدول إعدادات الاتصال بقواعد بيانات PostgreSQL الخارجية
-- (Huawei Cloud / Alibaba Cloud / Tencent Cloud)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.external_db_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL DEFAULT 'GLOBAL',
  cloud_provider TEXT NOT NULL CHECK (cloud_provider IN ('HUAWEI', 'ALI', 'TENCENT')),
  host TEXT NOT NULL,
  port INTEGER NOT NULL DEFAULT 5432 CHECK (port BETWEEN 1 AND 65535),
  database_name TEXT NOT NULL,
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_external_db_tenant_provider UNIQUE (tenant_slug, cloud_provider)
);

CREATE INDEX IF NOT EXISTS idx_external_db_connections_tenant_active
  ON public.external_db_connections (tenant_slug, is_active);

ALTER TABLE public.external_db_connections ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'external_db_connections'
      AND policyname = 'external_db_connections_tenant_policy'
  ) THEN
    CREATE POLICY external_db_connections_tenant_policy ON public.external_db_connections
      FOR ALL
      USING (true)
      WITH CHECK (
        tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0
      );
  END IF;
END $$;`;

/**
 * بناء نص سلسلة الاتصال (Connection String) مع إخفاء كلمة المرور للعرض الآمن
 */
export function buildPostgresConnectionString(
  conn: Pick<ExternalDbConnection, "host" | "port" | "database_name" | "username" | "password">,
  maskPassword: boolean = true
): string {
  const user = encodeURIComponent((conn.username || "").trim() || "postgres");
  const pass = maskPassword ? "********" : encodeURIComponent(conn.password || "");
  const host = (conn.host || "").trim() || "db.example.com";
  const port = Number(conn.port) || 5432;
  const db = encodeURIComponent((conn.database_name || "").trim() || "postgres");
  return `postgresql://${user}:${pass}@${host}:${port}/${db}?sslmode=require`;
}

/**
 * جلب إعدادات قواعد البيانات الخارجية من Supabase
 */
export async function fetchExternalDbConnections(
  tenantSlug?: string
): Promise<{ connections: ExternalDbConnection[]; tableMissing: boolean; error?: string }> {
  try {
    let query = supabase
      .from("external_db_connections")
      .select("*")
      .order("cloud_provider", { ascending: true });

    if (tenantSlug && tenantSlug !== "ALL") {
      query = query.eq("tenant_slug", tenantSlug);
    }

    const { data, error } = await query;
    if (error) {
      const missing =
        error.code === "42P01" ||
        String(error.message || "").toLowerCase().includes("does not exist");
      return {
        connections: [],
        tableMissing: missing,
        error: error.message,
      };
    }

    return {
      connections: (data || []) as ExternalDbConnection[],
      tableMissing: false,
    };
  } catch (err: any) {
    return {
      connections: [],
      tableMissing: false,
      error: err?.message || "تعذر جلب إعدادات الربط السحابي.",
    };
  }
}

/**
 * حفظ أو تحديث إعدادات الاتصال بالسحابة الخارجية في Supabase
 */
export async function saveExternalDbConnection(
  input: ExternalDbConnection
): Promise<{ data: ExternalDbConnection | null; error?: string; tableMissing?: boolean }> {
  const cleanSlug = (input.tenant_slug || "GLOBAL").trim() || "GLOBAL";
  const payload = {
    tenant_slug: cleanSlug,
    cloud_provider: input.cloud_provider,
    host: input.host.trim(),
    port: Number(input.port) || 5432,
    database_name: input.database_name.trim(),
    username: input.username.trim(),
    password: input.password,
    is_active: Boolean(input.is_active),
    updated_at: new Date().toISOString(),
  };

  try {
    const { data, error } = await supabase
      .from("external_db_connections")
      .upsert(payload, { onConflict: "tenant_slug,cloud_provider" })
      .select()
      .single();

    if (error) {
      const missing =
        error.code === "42P01" ||
        String(error.message || "").toLowerCase().includes("does not exist");
      return {
        data: null,
        tableMissing: missing,
        error: error.message,
      };
    }

    return { data: data as ExternalDbConnection };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || "تعذر حفظ بيانات الاتصال الخارجي.",
    };
  }
}

/**
 * حذف إعداد اتصال خارجي
 */
export async function deleteExternalDbConnection(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from("external_db_connections")
      .delete()
      .eq("id", id);
    if (error) return { success: false, error: error.message };
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "فشل حذف سجل الاتصال." };
  }
}

/**
 * اختبار الاتصال الفعلي بقاعدة بيانات PostgreSQL الخارجية عبر الخادم (مكتبة pg)
 */
export async function testExternalDbConnection(
  conn: Pick<
    ExternalDbConnection,
    "cloud_provider" | "host" | "port" | "database_name" | "username" | "password"
  >
): Promise<ExternalDbTestResult> {
  try {
    const res = await fetch("/api/external-db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "test",
        cloud_provider: conn.cloud_provider,
        host: conn.host,
        port: Number(conn.port) || 5432,
        database_name: conn.database_name,
        username: conn.username,
        password: conn.password,
      }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      return {
        success: false,
        error: json?.error || `فشل الاتصال (${res.status})`,
      };
    }

    return json as ExternalDbTestResult;
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "تعذر الوصول إلى نقطة اختبار الاتصال بالخادم.",
    };
  }
}

/**
 * جلب الاتصالات النشطة للمنشأة (أو الإعداد العام GLOBAL إذا لم يوجد تخصيص للمنشأة)
 */
export async function resolveActiveConnectionsForTenant(
  activeSlug: string
): Promise<ExternalDbConnection[]> {
  const cleanSlug = (activeSlug || "").trim().toLowerCase();
  const slugsToCheck = cleanSlug ? [cleanSlug, "GLOBAL"] : ["GLOBAL"];

  const { data, error } = await supabase
    .from("external_db_connections")
    .select("id, tenant_slug, cloud_provider, host, port, database_name, is_active, created_at, updated_at")
    .in("tenant_slug", slugsToCheck)
    .eq("is_active", true);

  if (error || !Array.isArray(data)) {
    return [];
  }

  // إعطاء الأولوية لإعدادات المنشأة الخاصة على الإعداد العام GLOBAL لكل مزود
  const byProvider = new Map<CloudDbProvider, ExternalDbConnection>();
  for (const row of data as any[]) {
    const safeRow: ExternalDbConnection = {
      id: row.id,
      tenant_slug: row.tenant_slug,
      cloud_provider: row.cloud_provider,
      host: row.host,
      port: row.port,
      database_name: row.database_name,
      username: "",
      password: "",
      is_active: row.is_active,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
    const existing = byProvider.get(safeRow.cloud_provider);
    if (!existing || safeRow.tenant_slug === cleanSlug) {
      byProvider.set(safeRow.cloud_provider, safeRow);
    }
  }
  return Array.from(byProvider.values());
}

export const AUDIT_LOGS_TABLE_SQL = `-- ============================================================================
-- MeDo ERP - جدول سجل تدقيق عمليات النسخ الاحتياطي والنظام (audit_logs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  action TEXT NOT NULL,
  provider TEXT,
  status TEXT NOT NULL DEFAULT 'SUCCESS',
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created
  ON public.audit_logs (tenant_slug, created_at DESC);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'audit_logs'
      AND policyname = 'audit_logs_tenant_policy'
  ) THEN
    CREATE POLICY audit_logs_tenant_policy ON public.audit_logs
      FOR ALL
      USING (true)
      WITH CHECK (
        tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0
      );
  END IF;
END $$;`;

async function logCloudBackupAudit(params: {
  tenantSlug: string;
  provider: CloudDbProvider;
  status: "SUCCESS" | "FAILED";
  details: string;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  try {
    const { error } = await supabase.from("audit_logs").insert([
      {
        tenant_slug: params.tenantSlug,
        action: "CLOUD_BACKUP_UPLOAD",
        provider: params.provider,
        status: params.status,
        details: params.details,
        created_at: nowIso,
      },
    ]);
    if (!error) return;
  } catch {
    // Fallback to pharmacy_audit_logs if audit_logs does not exist yet
  }

  try {
    await supabase.from("pharmacy_audit_logs").insert([
      {
        tenant_slug: params.tenantSlug,
        action: `نسخ احتياطي إلى السحابة (${params.provider}) - ${params.status === "SUCCESS" ? "نجاح" : "فشل"}`,
        details: params.details,
        user_name: "نظام النسخ الاحتياطي السحابي",
        created_at: nowIso,
      },
    ]);
  } catch {
    // Never block UI flow on audit log fallback
  }
}

/**
 * رفع وتنفيذ محتوى SQL Dump مباشرة على السحابة المختارة (Huawei / Alibaba / Tencent)
 * مع تسجيل نتيجة الرفع في جدول audit_logs
 */
export async function uploadBackupToCloud(
  provider: CloudDbProvider,
  sqlDumpContent: string,
  activeSlug: string = "GLOBAL"
): Promise<Omit<ExternalCloudBackupResult, "fileName" | "totalTables" | "totalRows">> {
  const cleanSlug = (activeSlug || "GLOBAL").trim().toLowerCase();
  const activeConnections = await resolveActiveConnectionsForTenant(cleanSlug);
  const targetConn = activeConnections.find((c) => c.cloud_provider === provider);
  const meta = CLOUD_PROVIDER_META[provider];

  if (!targetConn) {
    const errMsg = `مزود السحابة (${meta?.nameAr || provider}) غير مفعّل في جدول external_db_connections.`;
    await logCloudBackupAudit({
      tenantSlug: cleanSlug,
      provider,
      status: "FAILED",
      details: errMsg,
    });
    throw new Error(errMsg);
  }

  try {
    const res = await fetch("/api/upload-backup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        tenant_slug: cleanSlug,
        sql_dump: sqlDumpContent,
      }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || `فشل رفع النسخة الاحتياطية إلى السحابة (${res.status})`);
    }

    await logCloudBackupAudit({
      tenantSlug: cleanSlug,
      provider,
      status: "SUCCESS",
      details: `تم رفع وتنفيذ SQL Dump بنجاح على ${meta?.nameAr || provider} (${targetConn.host}/${targetConn.database_name}) في ${json.executionMs ?? 0}ms.`,
    });

    return {
      success: true,
      cloud_provider: provider,
      providerNameAr: meta?.nameAr || provider,
      host: targetConn.host,
      databaseName: String(json.databaseName || targetConn.database_name),
      serverVersion: json.serverVersion,
      latencyMs: json.latencyMs,
      executionMs: json.executionMs,
      executedAt: json.executedAt,
    };
  } catch (err: any) {
    const errMsg = err?.message || "تعذر رفع النسخة الاحتياطية إلى السحابة الخارجية.";
    await logCloudBackupAudit({
      tenantSlug: cleanSlug,
      provider,
      status: "FAILED",
      details: `فشل الرفع إلى ${meta?.nameAr || provider}: ${errMsg}`,
    });
    throw new Error(errMsg);
  }
}

/**
 * توليد ملف SQL Dump ورفعه وتنفيذه مباشرة على قاعدة البيانات السحابية الخارجية
 */
export async function backupTenantSqlDumpToExternalCloud(
  activeSlug: string,
  preferredProvider?: CloudDbProvider,
  localFallbackPayload?: Record<string, any>
): Promise<ExternalCloudBackupResult> {
  const cleanSlug = (activeSlug || "medo-tech").trim().toLowerCase();
  const activeConnections = await resolveActiveConnectionsForTenant(cleanSlug);

  if (activeConnections.length === 0) {
    throw new Error(
      "لا توجد قاعدة بيانات سحابية خارجية مفعّلة. يرجى إعداد وتفعيل الربط من لوحة المالك (تبويب الربط السحابي) أولاً."
    );
  }

  const targetProvider = preferredProvider || activeConnections[0].cloud_provider;

  // 1. توليد ملف SQL Dump الكامل (DDL + INSERT INTO + RLS)
  const { sqlText, summary } = await generateTenantSQLDumpString(cleanSlug, localFallbackPayload);

  // 2. رفعه وتنفيذه عبر /api/upload-backup مع تسجيل audit_logs
  const uploadResult = await uploadBackupToCloud(targetProvider, sqlText, cleanSlug);

  return {
    ...uploadResult,
    fileName: summary.fileName,
    totalTables: summary.totalTables,
    totalRows: summary.totalRows,
  };
}
