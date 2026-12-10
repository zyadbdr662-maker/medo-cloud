import type { VercelRequest, VercelResponse } from "@vercel/node";
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";

type CloudProvider = "HUAWEI" | "ALI" | "TENCENT";

interface ServerConnectionConfig {
  host?: string;
  port?: number | string;
  database_name?: string;
  username?: string;
  password?: string;
  use_ssl?: boolean;
}

interface UploadBackupRequestBody {
  provider?: CloudProvider;
  cloud_provider?: CloudProvider;
  tenant_slug?: string;
  sqlDump?: string;
  sql_dump?: string;
  sqlDumpContent?: string;
}

const VALID_PROVIDERS = new Set<CloudProvider>(["HUAWEI", "ALI", "TENCENT"]);

const BLOCKED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^169\.254\./,
  /^metadata\.google\.internal$/i,
  /\.local$/i,
  /\.internal$/i,
];

function validateHostAndPort(hostRaw: unknown, portRaw: unknown): { host: string; port: number } {
  const host = String(hostRaw || "").trim();
  if (!host || host.length > 253 || /[\s/\\@?#]/.test(host)) {
    throw new Error("عنوان الخادم (Host) غير صالح.");
  }
  for (const pattern of BLOCKED_HOST_PATTERNS) {
    if (pattern.test(host)) {
      throw new Error("غير مسموح بالاتصال بعناوين محلية أو داخلية.");
    }
  }

  const portNum = Number(portRaw || 5432);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    throw new Error("رقم المنفذ (Port) يجب أن يكون بين 1 و 65535.");
  }

  return { host, port: portNum };
}

function sanitizeTenantSlug(raw: unknown): string {
  const slug = String(raw || "")
    .trim()
    .toLowerCase();
  if (!slug || !/^[a-z0-9_-]{2,80}$/.test(slug)) {
    throw new Error("معرّف المنشأة (tenant_slug) غير صالح.");
  }
  return slug;
}

function getServerSupabaseAdminClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey || url.includes("medo-erp-saas-db.supabase.co")) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function resolveConnectionFromEnv(provider: CloudProvider): ServerConnectionConfig {
  const prefix = provider === "ALI" ? "ALI" : provider === "TENCENT" ? "TENCENT" : "HUAWEI";
  const altPrefix = provider === "ALI" ? "ALIBABA" : prefix;

  const host =
    process.env[`${prefix}_DB_HOST`] ||
    process.env[`${altPrefix}_DB_HOST`] ||
    process.env[`EXTERNAL_DB_${prefix}_HOST`] ||
    "";
  const port =
    process.env[`${prefix}_DB_PORT`] ||
    process.env[`${altPrefix}_DB_PORT`] ||
    process.env[`EXTERNAL_DB_${prefix}_PORT`] ||
    5432;
  const database_name =
    process.env[`${prefix}_DB_NAME`] ||
    process.env[`${altPrefix}_DB_NAME`] ||
    process.env[`EXTERNAL_DB_${prefix}_NAME`] ||
    "";
  const username =
    process.env[`${prefix}_DB_USER`] ||
    process.env[`${altPrefix}_DB_USER`] ||
    process.env[`EXTERNAL_DB_${prefix}_USER`] ||
    "";
  const password =
    process.env[`${prefix}_DB_PASSWORD`] ||
    process.env[`${altPrefix}_DB_PASSWORD`] ||
    process.env[`EXTERNAL_DB_${prefix}_PASSWORD`] ||
    "";

  return {
    host: host.trim() || undefined,
    port,
    database_name: database_name.trim() || undefined,
    username: username.trim() || undefined,
    password: password || undefined,
    use_ssl: true,
  };
}

async function resolveConnectionFromSupabase(
  tenantSlug: string,
  provider: CloudProvider
): Promise<ServerConnectionConfig | null> {
  const sb = getServerSupabaseAdminClient();
  if (!sb) return null;

  const { data, error } = await sb
    .from("external_db_connections")
    .select("tenant_slug, cloud_provider, host, port, database_name, username, password, is_active")
    .in("tenant_slug", [tenantSlug, "GLOBAL"])
    .eq("cloud_provider", provider)
    .eq("is_active", true);

  if (error || !Array.isArray(data) || data.length === 0) {
    return null;
  }

  const exactMatch = data.find((r: any) => r.tenant_slug === tenantSlug);
  const chosen = exactMatch || data[0];
  return {
    host: chosen.host,
    port: chosen.port,
    database_name: chosen.database_name,
    username: chosen.username,
    password: chosen.password,
    use_ssl: true,
  };
}

async function resolveServerConnection(
  tenantSlug: string,
  provider: CloudProvider
): Promise<ServerConnectionConfig> {
  const [dbConn, envConn] = await Promise.all([
    resolveConnectionFromSupabase(tenantSlug, provider),
    Promise.resolve(resolveConnectionFromEnv(provider)),
  ]);

  return {
    host: dbConn?.host || envConn.host,
    port: dbConn?.port || envConn.port || 5432,
    database_name: dbConn?.database_name || envConn.database_name,
    username: dbConn?.username || envConn.username,
    password: envConn.password || dbConn?.password,
    use_ssl: dbConn?.use_ssl ?? envConn.use_ssl ?? true,
  };
}

async function recordServerAuditLog(params: {
  tenantSlug: string;
  provider: CloudProvider;
  status: "SUCCESS" | "FAILED";
  details: string;
}) {
  const sb = getServerSupabaseAdminClient();
  if (!sb) return;

  const nowIso = new Date().toISOString();
  try {
    const { error } = await sb.from("audit_logs").insert([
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
    // Fallback to pharmacy_audit_logs below
  }

  try {
    await sb.from("pharmacy_audit_logs").insert([
      {
        tenant_slug: params.tenantSlug,
        action: `نسخ احتياطي سحابي (${params.provider}) — ${params.status === "SUCCESS" ? "نجاح" : "فشل"}`,
        details: params.details,
        user_name: "نظام النسخ السحابي",
        created_at: nowIso,
      },
    ]);
  } catch {
    // Ignore if table unavailable
  }
}

async function createPgClient(cfg: {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  useSsl: boolean;
}): Promise<Client> {
  const client = new Client({
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    ssl: cfg.useSsl ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 8000,
    query_timeout: 30000,
    statement_timeout: 30000,
  });
  await client.connect();
  return client;
}

async function connectWithSslFallback(cfg: {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  preferSsl: boolean;
}): Promise<{ client: Client; sslActive: boolean }> {
  try {
    const client = await createPgClient({ ...cfg, useSsl: cfg.preferSsl });
    return { client, sslActive: cfg.preferSsl };
  } catch (firstErr: any) {
    const msg = String(firstErr?.message || "").toLowerCase();
    if (cfg.preferSsl && (msg.includes("does not support ssl") || msg.includes("ssl"))) {
      const client = await createPgClient({ ...cfg, useSsl: false });
      return { client, sslActive: false };
    }
    throw firstErr;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const body = (req.body && typeof req.body === "object" ? req.body : {}) as UploadBackupRequestBody;
  const providerRaw = String(body.provider || body.cloud_provider || "").trim().toUpperCase() as CloudProvider;

  if (!VALID_PROVIDERS.has(providerRaw)) {
    return res.status(400).json({
      success: false,
      error: "مزود السحابة غير مدعوم. المزودون المعتمدون: HUAWEI, ALI, TENCENT.",
    });
  }

  let tenantSlug = "unknown";
  let client: Client | null = null;

  try {
    tenantSlug = sanitizeTenantSlug(body.tenant_slug);

    const sqlDump = String(body.sqlDump || body.sql_dump || body.sqlDumpContent || "").trim();
    if (!sqlDump) {
      return res.status(400).json({ success: false, error: "محتوى SQL Dump فارغ." });
    }
    if (sqlDump.length > 12 * 1024 * 1024) {
      return res.status(413).json({
        success: false,
        error: "حجم ملف SQL Dump يتجاوز الحد الأقصى المسموح (12MB).",
      });
    }

    // Strict server-side resolution only: Supabase Service Role OR Vercel Env Vars (never client credentials)
    const connInput = await resolveServerConnection(tenantSlug, providerRaw);

    if (!connInput.host || !connInput.database_name || !connInput.username || !connInput.password) {
      return res.status(400).json({
        success: false,
        error: `إعدادات الاتصال أو كلمة المرور لمزود ${providerRaw} غير مكتملة على الخادم (تأكد من SUPABASE_SERVICE_ROLE_KEY أو متغيرات البيئة في Vercel).`,
      });
    }

    const { host, port } = validateHostAndPort(connInput.host, connInput.port);
    const database = String(connInput.database_name).trim();
    const user = String(connInput.username).trim();
    const password = String(connInput.password);
    const preferSsl = connInput.use_ssl !== false;

    const startedAt = Date.now();
    const connResult = await connectWithSslFallback({
      host,
      port,
      database,
      user,
      password,
      preferSsl,
    });
    client = connResult.client;

    const pingRes = await client.query(
      "SELECT version() AS server_version, current_database() AS db_name;"
    );
    const pingRow = pingRes.rows?.[0] || {};

    const execStart = Date.now();
    await client.query(sqlDump);
    const executionMs = Date.now() - execStart;
    const latencyMs = Date.now() - startedAt;
    const executedAt = new Date().toISOString();

    await recordServerAuditLog({
      tenantSlug,
      provider: providerRaw,
      status: "SUCCESS",
      details: `تم رفع وتنفيذ SQL Dump على ${providerRaw} (${host}/${database}) خلال ${executionMs}ms.`,
    });

    return res.status(200).json({
      success: true,
      cloud_provider: providerRaw,
      host,
      databaseName: String(pingRow.db_name || database),
      serverVersion: String(pingRow.server_version || "PostgreSQL").split(",")[0],
      sslActive: connResult.sslActive,
      latencyMs,
      executionMs,
      executedAt,
      message: `تم رفع وتنفيذ النسخة الاحتياطية على ${providerRaw} بنجاح.`,
    });
  } catch (err: any) {
    const safeError = String(err?.message || "فشل رفع النسخة الاحتياطية إلى السحابة الخارجية.")
      .replace(/password=[^\s&]+/gi, "password=***");

    if (tenantSlug !== "unknown") {
      await recordServerAuditLog({
        tenantSlug,
        provider: providerRaw,
        status: "FAILED",
        details: `فشل رفع النسخة الاحتياطية إلى ${providerRaw}: ${safeError}`,
      });
    }

    return res.status(400).json({
      success: false,
      error: safeError,
    });
  } finally {
    if (client) {
      try {
        await client.end();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
}
