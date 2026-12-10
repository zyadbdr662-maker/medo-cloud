import type { VercelRequest, VercelResponse } from "@vercel/node";
import { Client } from "pg";

type CloudProvider = "HUAWEI" | "ALI" | "TENCENT";

interface ExternalDbPayload {
  action?: "test" | "backup";
  cloud_provider?: CloudProvider;
  host?: string;
  port?: number | string;
  database_name?: string;
  username?: string;
  password?: string;
  use_ssl?: boolean;
  sql_dump?: string;
  tenant_slug?: string;
}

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
];

function validateHostAndPort(hostRaw: unknown, portRaw: unknown): { host: string; port: number } {
  const host = String(hostRaw || "").trim();
  if (!host || host.length > 253 || /[\s/\\@?#]/.test(host)) {
    throw new Error("عنوان الخادم (Host) غير صالح.");
  }
  for (const pattern of BLOCKED_HOST_PATTERNS) {
    if (pattern.test(host)) {
      throw new Error("غير مسموح بالاتصال بعناوين محلية أو داخلية (Loopback/Metadata).");
    }
  }

  const portNum = Number(portRaw || 5432);
  if (!Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
    throw new Error("رقم المنفذ (Port) يجب أن يكون بين 1 و 65535.");
  }

  return { host, port: portNum };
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
    // إذا كان الخادم السحابي لا يدعم SSL على المنفذ المحدد، نجرب مرة ثانية بدون SSL إذا لم يُفرض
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

  const body: ExternalDbPayload = (req.body && typeof req.body === "object" ? req.body : {}) as ExternalDbPayload;
  const action = body.action === "backup" ? "backup" : "test";

  let client: Client | null = null;
  try {
    const { host, port } = validateHostAndPort(body.host, body.port);
    const database = String(body.database_name || "").trim();
    const user = String(body.username || "").trim();
    const password = String(body.password || "");
    const preferSsl = body.use_ssl !== false;

    if (!database) {
      return res.status(400).json({ success: false, error: "اسم قاعدة البيانات (Database Name) مطلوب." });
    }
    if (!user) {
      return res.status(400).json({ success: false, error: "اسم المستخدم (Username) مطلوب." });
    }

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
      "SELECT version() AS server_version, current_database() AS db_name, NOW() AS server_time;"
    );
    const row = pingRes.rows?.[0] || {};
    const latencyMs = Date.now() - startedAt;

    if (action === "test") {
      return res.status(200).json({
        success: true,
        action: "test",
        cloud_provider: body.cloud_provider || null,
        serverVersion: String(row.server_version || "PostgreSQL").split(",")[0],
        databaseName: String(row.db_name || database),
        sslActive: connResult.sslActive,
        latencyMs,
        message: "تم التحقق من الاتصال بقاعدة بيانات PostgreSQL الخارجية بنجاح.",
      });
    }

    // action === "backup": رفع وتنفيذ ملف SQL Dump على قاعدة البيانات الخارجية
    const sqlDump = typeof body.sql_dump === "string" ? body.sql_dump.trim() : "";
    if (!sqlDump) {
      return res.status(400).json({ success: false, error: "محتوى SQL Dump فارغ." });
    }
    if (sqlDump.length > 12 * 1024 * 1024) {
      return res.status(413).json({ success: false, error: "حجم ملف SQL Dump يتجاوز الحد الأقصى المسموح (12MB)." });
    }

    const execStart = Date.now();
    await client.query(sqlDump);
    const execMs = Date.now() - execStart;

    return res.status(200).json({
      success: true,
      action: "backup",
      cloud_provider: body.cloud_provider || null,
      databaseName: String(row.db_name || database),
      serverVersion: String(row.server_version || "PostgreSQL").split(",")[0],
      sslActive: connResult.sslActive,
      latencyMs: Date.now() - startedAt,
      executionMs: execMs,
      executedAt: new Date().toISOString(),
      message: "تم رفع وتنفيذ ملف SQL Dump على السحابة الخارجية بنجاح.",
    });
  } catch (err: any) {
    const safeError = String(err?.message || "فشل الاتصال بقاعدة البيانات الخارجية.")
      .replace(/password=[^\s&]+/gi, "password=***");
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
