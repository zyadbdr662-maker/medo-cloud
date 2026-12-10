import { supabase } from "../lib/supabaseClient";

export interface SqlExportSummary {
  fileName: string;
  totalTables: number;
  totalRows: number;
  exportedTables: Array<{ table: string; rows: number }>;
}

export interface SqlImportSummary {
  totalStatements: number;
  importedTables: Array<{ table: string; insertedOrSkipped: number; error?: string }>;
  totalRowsProcessed: number;
  extractedLocalPayload: Record<string, any>;
}

type TableScopeMode =
  | "TENANT_SLUG"
  | "PHARMACY_SALE_CHILDREN"
  | "JOURNAL_CHILDREN";

interface ExportTableConfig {
  table: string;
  scope: TableScopeMode;
  ddl: string;
  rlsPolicyName: string;
  customRlsSql?: string;
  conflictTarget?: string;
}

const DEFAULT_TENANT_POLICY_SQL = (table: string, policyName: string) => `
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = '${table}' AND policyname = '${policyName}'
  ) THEN
    CREATE POLICY ${policyName} ON public.${table}
      FOR ALL
      USING (
        tenant_slug = COALESCE(
          NULLIF(current_setting('app.current_tenant', true), ''),
          NULLIF(current_setting('request.jwt.claims', true)::jsonb ->> 'tenant_slug', ''),
          tenant_slug
        )
      )
      WITH CHECK (
        tenant_slug IS NOT NULL AND length(trim(tenant_slug)) > 0
      );
  END IF;
END $$;`.trim();

const EXPORT_TABLES: ExportTableConfig[] = [
  {
    table: "tenants",
    scope: "TENANT_SLUG",
    rlsPolicyName: "tenants_isolation_policy",
    conflictTarget: "tenant_slug",
    ddl: `CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL UNIQUE,
  name_ar TEXT,
  name_en TEXT,
  owner_email TEXT,
  phone TEXT,
  access_token TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "subscriptions",
    scope: "TENANT_SLUG",
    rlsPolicyName: "subscriptions_tenant_or_admin_policy",
    conflictTarget: "tenant_slug",
    ddl: `CREATE TABLE IF NOT EXISTS public.subscriptions (
  id BIGSERIAL PRIMARY KEY,
  tenant_slug TEXT NOT NULL UNIQUE,
  plan_type TEXT NOT NULL DEFAULT 'TRIAL',
  status TEXT NOT NULL DEFAULT 'TRIAL',
  trial_ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  expires_at TIMESTAMPTZ,
  max_points INTEGER NOT NULL DEFAULT 5,
  tenant_type TEXT DEFAULT 'GENERAL',
  access_token TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "tenant_users",
    scope: "TENANT_SLUG",
    rlsPolicyName: "tenant_users_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.tenant_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  name TEXT,
  email TEXT NOT NULL,
  password TEXT,
  role TEXT NOT NULL DEFAULT 'USER',
  default_branch_id TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "branches",
    scope: "TENANT_SLUG",
    rlsPolicyName: "branches_tenant_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.branches (
  id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()::text),
  tenant_slug TEXT NOT NULL,
  branch_name TEXT NOT NULL,
  branch_code TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "warehouses",
    scope: "TENANT_SLUG",
    rlsPolicyName: "warehouses_tenant_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT NOT NULL,
  warehouse_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "pharmacy_settings",
    scope: "TENANT_SLUG",
    rlsPolicyName: "pharmacy_settings_tenant_or_admin_policy",
    conflictTarget: "tenant_slug",
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL UNIQUE,
  pharmacy_name TEXT NOT NULL DEFAULT '',
  logo_url TEXT,
  tax_number TEXT,
  phone TEXT,
  address TEXT,
  currency TEXT NOT NULL DEFAULT 'YER_SANAA',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "pharmacy_medicines",
    scope: "TENANT_SLUG",
    rlsPolicyName: "pharmacy_medicines_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_medicines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  barcode TEXT,
  category TEXT,
  purchase_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  selling_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL DEFAULT 0,
  min_quantity INTEGER NOT NULL DEFAULT 0,
  expiry_date TEXT,
  warehouse_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "pharmacy_customers",
    scope: "TENANT_SLUG",
    rlsPolicyName: "pharmacy_customers_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  balance NUMERIC(18, 4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "pharmacy_suppliers",
    scope: "TENANT_SLUG",
    rlsPolicyName: "pharmacy_suppliers_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  balance NUMERIC(18, 4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "pharmacy_vouchers",
    scope: "TENANT_SLUG",
    rlsPolicyName: "pharmacy_vouchers_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_vouchers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  voucher_type TEXT NOT NULL,
  voucher_date TEXT NOT NULL,
  amount NUMERIC(18, 4) NOT NULL DEFAULT 0,
  party_name TEXT NOT NULL,
  party_id TEXT,
  branch_id TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "pharmacy_sales",
    scope: "TENANT_SLUG",
    rlsPolicyName: "pharmacy_sales_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  invoice_number TEXT NOT NULL,
  total_amount NUMERIC(18, 4) NOT NULL DEFAULT 0,
  discount NUMERIC(18, 4) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'CASH',
  customer_name TEXT,
  customer_id TEXT,
  branch_id TEXT,
  status TEXT DEFAULT 'COMPLETED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "pharmacy_sale_items",
    scope: "PHARMACY_SALE_CHILDREN",
    rlsPolicyName: "pharmacy_sale_items_isolation_policy",
    customRlsSql: `
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'pharmacy_sale_items' AND policyname = 'pharmacy_sale_items_isolation_policy'
  ) THEN
    CREATE POLICY pharmacy_sale_items_isolation_policy ON public.pharmacy_sale_items
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;`.trim(),
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID REFERENCES public.pharmacy_sales(id) ON DELETE CASCADE,
  medicine_id UUID,
  quantity NUMERIC(18, 4) NOT NULL DEFAULT 0,
  unit_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  total_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  medicine_name TEXT
);`,
  },
  {
    table: "pharmacy_audit_logs",
    scope: "TENANT_SLUG",
    rlsPolicyName: "pharmacy_audit_logs_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.pharmacy_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  action TEXT NOT NULL,
  details TEXT,
  user_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "inventory",
    scope: "TENANT_SLUG",
    rlsPolicyName: "inventory_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.inventory (
  id TEXT PRIMARY KEY,
  tenant_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  sku TEXT,
  unit TEXT,
  selling_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  cost_price NUMERIC(18, 4) NOT NULL DEFAULT 0,
  quantity NUMERIC(18, 4) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "customers",
    scope: "TENANT_SLUG",
    rlsPolicyName: "customers_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY,
  tenant_slug TEXT NOT NULL,
  name_ar TEXT,
  name_en TEXT,
  code TEXT,
  phone TEXT,
  city TEXT,
  address TEXT,
  credit_limit NUMERIC(18, 4) DEFAULT 0,
  opening_balance NUMERIC(18, 4) DEFAULT 0,
  current_balance NUMERIC(18, 4) DEFAULT 0,
  balance NUMERIC(18, 4) DEFAULT 0,
  gl_account_id TEXT,
  status TEXT DEFAULT 'ACTIVE',
  currency TEXT DEFAULT 'YER_SANAA',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "vendors",
    scope: "TENANT_SLUG",
    rlsPolicyName: "vendors_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.vendors (
  id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()::text),
  tenant_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  code TEXT,
  phone TEXT,
  address TEXT,
  balance NUMERIC(18, 4) DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "invoices",
    scope: "TENANT_SLUG",
    rlsPolicyName: "invoices_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.invoices (
  id TEXT PRIMARY KEY,
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  invoice_number TEXT,
  customer_id TEXT,
  customer_name TEXT,
  vendor_id TEXT,
  type TEXT DEFAULT 'SALES',
  invoice_type TEXT,
  date TEXT,
  invoice_date TEXT,
  total_amount NUMERIC(18, 4) DEFAULT 0,
  paid_amount NUMERIC(18, 4) DEFAULT 0,
  remaining_amount NUMERIC(18, 4) DEFAULT 0,
  status TEXT DEFAULT 'UNPAID',
  currency TEXT DEFAULT 'YER_SANAA',
  notes TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "vouchers",
    scope: "TENANT_SLUG",
    rlsPolicyName: "vouchers_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.vouchers (
  id TEXT PRIMARY KEY,
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  voucher_number TEXT,
  customer_id TEXT,
  vendor_id TEXT,
  type TEXT,
  date TEXT,
  amount NUMERIC(18, 4) DEFAULT 0,
  currency TEXT DEFAULT 'YER_SANAA',
  payment_method TEXT,
  notes TEXT,
  allocations JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "journal_entries",
    scope: "TENANT_SLUG",
    rlsPolicyName: "journal_entries_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  entry_number TEXT NOT NULL,
  date TEXT NOT NULL,
  description TEXT,
  total_debit NUMERIC(18, 4) NOT NULL DEFAULT 0,
  total_credit NUMERIC(18, 4) NOT NULL DEFAULT 0,
  status TEXT DEFAULT 'posted',
  reference TEXT,
  currency TEXT DEFAULT 'YER_SANAA',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "journal_lines",
    scope: "JOURNAL_CHILDREN",
    rlsPolicyName: "journal_lines_isolation_policy",
    customRlsSql: `
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'journal_lines' AND policyname = 'journal_lines_isolation_policy'
  ) THEN
    CREATE POLICY journal_lines_isolation_policy ON public.journal_lines
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;`.trim(),
    ddl: `CREATE TABLE IF NOT EXISTS public.journal_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_id UUID REFERENCES public.journal_entries(id) ON DELETE CASCADE,
  account_code TEXT,
  account_name TEXT,
  debit NUMERIC(18, 4) NOT NULL DEFAULT 0,
  credit NUMERIC(18, 4) NOT NULL DEFAULT 0,
  description TEXT
);`,
  },
  {
    table: "expenses",
    scope: "TENANT_SLUG",
    rlsPolicyName: "expenses_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.expenses (
  id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()::text),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  title TEXT,
  category TEXT,
  amount NUMERIC(18, 4) DEFAULT 0,
  currency TEXT DEFAULT 'YER_SANAA',
  date TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "revenues",
    scope: "TENANT_SLUG",
    rlsPolicyName: "revenues_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.revenues (
  id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()::text),
  tenant_slug TEXT NOT NULL,
  branch_id TEXT,
  title TEXT,
  category TEXT,
  amount NUMERIC(18, 4) DEFAULT 0,
  currency TEXT DEFAULT 'YER_SANAA',
  date TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "payments",
    scope: "TENANT_SLUG",
    rlsPolicyName: "payments_tenant_or_admin_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.payments (
  id BIGSERIAL PRIMARY KEY,
  invoice_number TEXT NOT NULL,
  tenant_slug TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  plan_type TEXT NOT NULL DEFAULT 'SHOP',
  billing_cycle TEXT NOT NULL DEFAULT 'MONTHLY',
  status TEXT NOT NULL DEFAULT 'PENDING',
  valid_until TIMESTAMPTZ,
  transfer_number TEXT,
  transfer_reference TEXT,
  receipt_url TEXT,
  rejection_reason TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "tenant_wallets",
    scope: "TENANT_SLUG",
    rlsPolicyName: "tenant_wallets_isolation_policy",
    ddl: `CREATE TABLE IF NOT EXISTS public.tenant_wallets (
  id TEXT PRIMARY KEY DEFAULT (gen_random_uuid()::text),
  tenant_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  wallet_type TEXT,
  currency TEXT DEFAULT 'YER_SANAA',
  balance NUMERIC(18, 4) DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
  {
    table: "tenant_states",
    scope: "TENANT_SLUG",
    rlsPolicyName: "tenant_states_isolation_policy",
    conflictTarget: "tenant_slug",
    ddl: `CREATE TABLE IF NOT EXISTS public.tenant_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_slug TEXT NOT NULL UNIQUE,
  state_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`,
  },
];

const TENANT_SCOPED_TABLES = new Set(
  EXPORT_TABLES.filter((t) => t.scope === "TENANT_SLUG").map((t) => t.table)
);

const TABLE_CONFIG_MAP = new Map(EXPORT_TABLES.map((t) => [t.table, t]));

/**
 * الهروب الآمن من النصوص والقيم بصيغة PostgreSQL القياسية
 */
export function escapeSqlValue(val: unknown): string {
  if (val === null || val === undefined) {
    return "NULL";
  }
  if (typeof val === "boolean") {
    return val ? "TRUE" : "FALSE";
  }
  if (typeof val === "number") {
    return Number.isFinite(val) ? String(val) : "NULL";
  }
  if (typeof val === "object") {
    const json = JSON.stringify(val).replace(/\0/g, "").replace(/'/g, "''");
    return `'${json}'::jsonb`;
  }
  const str = String(val).replace(/\0/g, "").replace(/'/g, "''");
  return `'${str}'`;
}

function quoteIdent(ident: string): string {
  const clean = ident.replace(/[^a-zA-Z0-9_]/g, "");
  return `"${clean}"`;
}

function buildInsertStatement(table: string, row: Record<string, any>): string {
  const keys = Object.keys(row).filter((k) => row[k] !== undefined);
  if (keys.length === 0) return "";
  const colsSql = keys.map(quoteIdent).join(", ");
  const valsSql = keys.map((k) => escapeSqlValue(row[k])).join(", ");
  return `INSERT INTO public.${quoteIdent(table)} (${colsSql}) VALUES (${valsSql}) ON CONFLICT DO NOTHING;`;
}

async function fetchAllTenantRows(table: string, activeSlug: string): Promise<Record<string, any>[]> {
  const pageSize = 1000;
  let from = 0;
  const allRows: Record<string, any>[] = [];

  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("tenant_slug", activeSlug)
      .range(from, from + pageSize - 1);

    if (error) {
      return allRows;
    }

    const batch = Array.isArray(data) ? data : [];
    allRows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  return allRows;
}

async function fetchChildRowsByParentIds(
  table: string,
  fkColumn: string,
  parentIds: string[]
): Promise<Record<string, any>[]> {
  if (parentIds.length === 0) return [];
  const allRows: Record<string, any>[] = [];
  const chunkSize = 150;

  for (let i = 0; i < parentIds.length; i += chunkSize) {
    const chunk = parentIds.slice(i, i + chunkSize);
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .in(fkColumn, chunk);
    if (!error && Array.isArray(data)) {
      allRows.push(...data);
    }
  }
  return allRows;
}

function triggerSqlFileDownload(content: string, fileName: string): void {
  const bom = "\uFEFF";
  const blob = new Blob([bom + content], { type: "application/sql;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * تصدير كافة بيانات المنشأة وهيكل الجداول وتفعيل RLS بصيغة PostgreSQL SQL Dump
 * (بديل عملي لـ Oracle DMP وقابل للتحويل عبر ora2pg أو الاستيراد المباشر في PostgreSQL / Supabase)
 */
export async function generateTenantSQLDumpString(
  activeSlug: string,
  localFallbackPayload?: Record<string, any>
): Promise<{ sqlText: string; summary: SqlExportSummary }> {
  const cleanSlug = (activeSlug || "medo-tech").trim().toLowerCase();
  const safeSlugForFile = cleanSlug.replace(/[^a-z0-9_-]/gi, "_");
  const dateStr = new Date().toISOString().slice(0, 10);
  const fileName = `medo_backup_${safeSlugForFile}_${dateStr}.sql`;

  const lines: string[] = [];
  lines.push("-- ============================================================================");
  lines.push("-- MeDo ERP Cloud — PostgreSQL / Supabase Full SQL Dump (Oracle DMP Alternative)");
  lines.push(`-- Tenant Slug : ${cleanSlug}`);
  lines.push(`-- Exported At : ${new Date().toISOString()}`);
  lines.push("-- Notes       : Compatible with PostgreSQL, Supabase SQL Editor, psql, & ora2pg");
  lines.push("-- ============================================================================");
  lines.push("");
  lines.push("SET statement_timeout = 0;");
  lines.push("SET lock_timeout = 0;");
  lines.push("SET client_encoding = 'UTF8';");
  lines.push("SET standard_conforming_strings = on;");
  lines.push("");
  lines.push("BEGIN;");
  lines.push("CREATE EXTENSION IF NOT EXISTS pgcrypto;");
  lines.push("");

  // 1) قسم تعريف الجداول (DDL - CREATE TABLE)
  lines.push("-- ============================================================================");
  lines.push("-- 1. هيكل الجداول (DDL - CREATE TABLE)");
  lines.push("-- ============================================================================");
  for (const cfg of EXPORT_TABLES) {
    lines.push(cfg.ddl);
    lines.push("");
  }

  // 2) جلب وتصدير البيانات (DML - INSERT INTO)
  lines.push("-- ============================================================================");
  lines.push("-- 2. بيانات المنشأة (DML - INSERT INTO)");
  lines.push("-- ============================================================================");

  let pharmacySaleIds: string[] = [];
  let journalEntryIds: string[] = [];
  const exportedTables: Array<{ table: string; rows: number }> = [];
  let totalRows = 0;

  for (const cfg of EXPORT_TABLES) {
    let rows: Record<string, any>[] = [];

    if (cfg.scope === "TENANT_SLUG") {
      rows = await fetchAllTenantRows(cfg.table, cleanSlug);
    } else if (cfg.scope === "PHARMACY_SALE_CHILDREN") {
      rows = await fetchChildRowsByParentIds(cfg.table, "sale_id", pharmacySaleIds);
    } else if (cfg.scope === "JOURNAL_CHILDREN") {
      rows = await fetchChildRowsByParentIds(cfg.table, "journal_id", journalEntryIds);
    }

    // خطة احتياطية ذكية من الذاكرة المحلية إذا كان الجدول السحابي غير متاح مؤقتاً
    if (rows.length === 0 && localFallbackPayload) {
      rows = getLocalFallbackRowsForTable(cfg.table, cleanSlug, localFallbackPayload);
    }

    if (cfg.table === "pharmacy_sales") {
      pharmacySaleIds = rows.map((r) => String(r.id)).filter(Boolean);
    }
    if (cfg.table === "journal_entries") {
      journalEntryIds = rows.map((r) => String(r.id)).filter(Boolean);
    }

    if (rows.length > 0) {
      lines.push(`-- Table: public.${cfg.table} (${rows.length} rows)`);
      for (const row of rows) {
        const stmt = buildInsertStatement(cfg.table, row);
        if (stmt) lines.push(stmt);
      }
      lines.push("");
      exportedTables.push({ table: cfg.table, rows: rows.length });
      totalRows += rows.length;
    } else {
      lines.push(`-- Table: public.${cfg.table} (0 rows)`);
      lines.push("");
    }
  }

  // 3) إعادة تفعيل أمان الصفوف (Row Level Security)
  lines.push("-- ============================================================================");
  lines.push("-- 3. تفعيل أمان الصفوف وسياسات العزل (Row Level Security)");
  lines.push("-- ============================================================================");
  for (const cfg of EXPORT_TABLES) {
    lines.push(`ALTER TABLE IF EXISTS public.${cfg.table} ENABLE ROW LEVEL SECURITY;`);
    lines.push(cfg.customRlsSql || DEFAULT_TENANT_POLICY_SQL(cfg.table, cfg.rlsPolicyName));
    lines.push("");
  }

  lines.push("COMMIT;");
  lines.push("");

  const finalSql = lines.join("\n");
  const summary: SqlExportSummary = {
    fileName,
    totalTables: exportedTables.length,
    totalRows,
    exportedTables,
  };

  return { sqlText: finalSql, summary };
}

/**
 * تصدير كافة بيانات المنشأة وهيكل الجداول وتفعيل RLS بصيغة PostgreSQL SQL Dump وتنزيل الملف
 */
export async function exportTenantDataAsSQL(
  activeSlug: string,
  localFallbackPayload?: Record<string, any>
): Promise<SqlExportSummary> {
  const { sqlText, summary } = await generateTenantSQLDumpString(activeSlug, localFallbackPayload);
  triggerSqlFileDownload(sqlText, summary.fileName);
  return summary;
}

// ============================================================================
// الخطوة 4: محلل واستيراد ملفات SQL Dump بأمان (مع منع التكرار وعزل المنشأة)
// ============================================================================

function splitSqlStatements(sqlText: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inSingleQuote = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sqlText.length; i++) {
    const ch = sqlText[i];
    const next = sqlText[i + 1] || "";

    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      continue;
    }

    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }

    if (!inSingleQuote) {
      if (ch === "-" && next === "-") {
        inLineComment = true;
        i++;
        continue;
      }
      if (ch === "/" && next === "*") {
        inBlockComment = true;
        i++;
        continue;
      }
    }

    if (ch === "'") {
      current += ch;
      if (inSingleQuote && next === "'") {
        current += next;
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }

    if (ch === ";" && !inSingleQuote) {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
      continue;
    }

    current += ch;
  }

  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

function splitTupleTokens(tupleBody: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inSingleQuote = false;

  for (let i = 0; i < tupleBody.length; i++) {
    const ch = tupleBody[i];
    const next = tupleBody[i + 1] || "";

    if (ch === "'") {
      current += ch;
      if (inSingleQuote && next === "'") {
        current += next;
        i++;
      } else {
        inSingleQuote = !inSingleQuote;
      }
      continue;
    }

    if (ch === "," && !inSingleQuote) {
      tokens.push(current.trim());
      current = "";
      continue;
    }

    current += ch;
  }

  if (current.trim() !== "") {
    tokens.push(current.trim());
  }
  return tokens;
}

function parseSqlValueToken(rawToken: string): any {
  const token = rawToken.trim();
  if (!token || /^NULL$/i.test(token)) return null;
  if (/^TRUE$/i.test(token)) return true;
  if (/^FALSE$/i.test(token)) return false;

  // Handle '<json>'::jsonb or '<text>'::text
  const castMatch = token.match(/^'([\s\S]*)'::(jsonb|json|text|uuid|timestamptz|numeric)$/i);
  if (castMatch) {
    const unescaped = castMatch[1].replace(/''/g, "'");
    if (castMatch[2].toLowerCase() === "jsonb" || castMatch[2].toLowerCase() === "json") {
      try {
        return JSON.parse(unescaped);
      } catch {
        return unescaped;
      }
    }
    return unescaped;
  }

  if (token.startsWith("'") && token.endsWith("'") && token.length >= 2) {
    return token.slice(1, -1).replace(/''/g, "'");
  }

  if (/^-?\d+(\.\d+)?$/.test(token)) {
    return Number(token);
  }

  return token;
}

function parseInsertStatement(stmt: string): { table: string; row: Record<string, any> } | null {
  const match = stmt.match(
    /^INSERT\s+INTO\s+(?:(?:"?public"?)\.)?"?([a-zA-Z0-9_]+)"?\s*\(([^)]+)\)\s*VALUES\s*\(([\s\S]+?)\)(?:\s+ON\s+CONFLICT[\s\S]*)?$/i
  );
  if (!match) return null;

  const table = match[1].trim().toLowerCase();
  const columns = match[2]
    .split(",")
    .map((c) => c.trim().replace(/^"|"$/g, ""));
  const valueTokens = splitTupleTokens(match[3]);

  if (columns.length === 0 || columns.length !== valueTokens.length) {
    return null;
  }

  const row: Record<string, any> = {};
  for (let i = 0; i < columns.length; i++) {
    row[columns[i]] = parseSqlValueToken(valueTokens[i]);
  }
  return { table, row };
}

/**
 * استيراد ملف .sql إلى جداول Supabase للمنشأة النشطة مع تجنب التكرار (ON CONFLICT / ignoreDuplicates)
 */
export async function importTenantDataFromSQL(
  sqlText: string,
  activeSlug: string
): Promise<SqlImportSummary> {
  const cleanSlug = (activeSlug || "medo-tech").trim().toLowerCase();
  const statements = splitSqlStatements(sqlText);

  const groupedRows: Record<string, Record<string, any>[]> = {};
  let totalInsertStatements = 0;

  for (const stmt of statements) {
    if (!/^INSERT\s+INTO/i.test(stmt)) continue;
    const parsed = parseInsertStatement(stmt);
    if (!parsed) continue;

    // التحقق أن الجدول من الجداول المعروفة لتجنب استيراد غير مصرح به
    if (!TABLE_CONFIG_MAP.has(parsed.table)) continue;

    const row = { ...parsed.row };
    if (TENANT_SCOPED_TABLES.has(parsed.table)) {
      row.tenant_slug = cleanSlug;
    }

    if (!groupedRows[parsed.table]) {
      groupedRows[parsed.table] = [];
    }
    groupedRows[parsed.table].push(row);
    totalInsertStatements++;
  }

  if (totalInsertStatements === 0) {
    throw new Error("لم يتم العثور على أوامر INSERT INTO صالحة داخل ملف SQL المحدد.");
  }

  const importedTables: Array<{ table: string; insertedOrSkipped: number; error?: string }> = [];
  let totalRowsProcessed = 0;

  // الحفاظ على ترتيب الجداول الأب ثم الأبناء عند الإدراج
  const orderedTables = EXPORT_TABLES.map((t) => t.table).filter(
    (tbl) => Array.isArray(groupedRows[tbl]) && groupedRows[tbl].length > 0
  );

  for (const table of orderedTables) {
    const rows = groupedRows[table];
    const cfg = TABLE_CONFIG_MAP.get(table);
    const conflictTarget = cfg?.conflictTarget || "id";

    // إزالة التكرار داخل الملف نفسه قبل الإرسال
    const dedupMap = new Map<string, Record<string, any>>();
    const rowsWithoutKey: Record<string, any>[] = [];
    for (const r of rows) {
      const keyVal = r[conflictTarget];
      if (keyVal !== undefined && keyVal !== null && keyVal !== "") {
        dedupMap.set(String(keyVal), r);
      } else {
        rowsWithoutKey.push(r);
      }
    }
    const cleanRows = [...dedupMap.values(), ...rowsWithoutKey];

    let tableSuccessCount = 0;
    let tableErrorMsg: string | undefined;

    const chunkSize = 200;
    for (let i = 0; i < cleanRows.length; i += chunkSize) {
      const chunk = cleanRows.slice(i, i + chunkSize);
      try {
        const { error } = await supabase
          .from(table)
          .upsert(chunk, { onConflict: conflictTarget, ignoreDuplicates: true });

        if (error) {
          // خطة بديلة: الإدراج صفاً بصف مع تجاهل التكرار (23505)
          for (const singleRow of chunk) {
            const { error: singleErr } = await supabase.from(table).insert([singleRow]);
            if (!singleErr || singleErr.code === "23505") {
              tableSuccessCount++;
            } else {
              tableErrorMsg = singleErr.message;
            }
          }
        } else {
          tableSuccessCount += chunk.length;
        }
      } catch (err: any) {
        tableErrorMsg = err?.message || "تعذر الاستيراد في هذا الجدول";
      }
    }

    totalRowsProcessed += tableSuccessCount;
    importedTables.push({
      table,
      insertedOrSkipped: tableSuccessCount,
      ...(tableErrorMsg ? { error: tableErrorMsg } : {}),
    });
  }

  // تجهيز حزمة محلية لتحديث واجهة الصيدلية فوراً دون الحاجة لإعادة تحميل الصفحة
  const extractedLocalPayload: Record<string, any> = {};
  if (groupedRows.pharmacy_medicines?.length) {
    extractedLocalPayload.medicines = groupedRows.pharmacy_medicines;
  }
  if (groupedRows.pharmacy_customers?.length) {
    extractedLocalPayload.customers = groupedRows.pharmacy_customers;
  }
  if (groupedRows.pharmacy_suppliers?.length) {
    extractedLocalPayload.suppliers = groupedRows.pharmacy_suppliers;
  }
  if (groupedRows.pharmacy_vouchers?.length) {
    extractedLocalPayload.vouchers = groupedRows.pharmacy_vouchers;
  }
  if (groupedRows.pharmacy_sales?.length) {
    const itemsBySaleId = new Map<string, any[]>();
    for (const item of groupedRows.pharmacy_sale_items || []) {
      const sid = String(item.sale_id || "");
      if (!sid) continue;
      if (!itemsBySaleId.has(sid)) itemsBySaleId.set(sid, []);
      itemsBySaleId.get(sid)!.push(item);
    }
    extractedLocalPayload.sales = groupedRows.pharmacy_sales.map((s) => ({
      ...s,
      items: itemsBySaleId.get(String(s.id)) || [],
    }));
  }
  if (groupedRows.pharmacy_settings?.length) {
    extractedLocalPayload.settings = groupedRows.pharmacy_settings[0];
  }

  return {
    totalStatements: totalInsertStatements,
    importedTables,
    totalRowsProcessed,
    extractedLocalPayload,
  };
}

// ============================================================================
// تصدير الجداول بصيغة CSV متوافقة مع Excel (ملف منفصل لكل جدول)
// ============================================================================

export interface CsvExportTableOption {
  table: string;
  labelAr: string;
}

export interface CsvExportSummary {
  exportedFiles: Array<{
    table: string;
    labelAr: string;
    fileName: string;
    rows: number;
  }>;
  totalRows: number;
}

export const CSV_EXPORT_TABLES: CsvExportTableOption[] = [
  { table: "pharmacy_medicines", labelAr: "المخزون (الأدوية والأصناف)" },
  { table: "pharmacy_customers", labelAr: "العملاء (الصيدلية)" },
  { table: "pharmacy_suppliers", labelAr: "الموردين (الصيدلية)" },
  { table: "pharmacy_sales", labelAr: "فواتير المبيعات (الصيدلية)" },
  { table: "pharmacy_vouchers", labelAr: "السندات (الصيدلية)" },
  { table: "inventory", labelAr: "المخزون (النظام العام)" },
  { table: "customers", labelAr: "العملاء (النظام العام)" },
  { table: "vendors", labelAr: "الموردين (النظام العام)" },
  { table: "invoices", labelAr: "الفواتير (النظام العام)" },
  { table: "vouchers", labelAr: "السندات (النظام العام)" },
  { table: "journal_entries", labelAr: "القيود المحاسبية" },
  { table: "journal_lines", labelAr: "بنود القيود المحاسبية" },
  { table: "tenants", labelAr: "بيانات المنشأة" },
];

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str =
    typeof value === "object"
      ? JSON.stringify(value)
      : String(value);
  str = str.replace(/\0/g, "");
  // Prevent CSV formula injection when opened in Excel
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function convertRowsToCsv(rows: Record<string, any>[]): string {
  if (rows.length === 0) return "";
  const columnSet = new Set<string>();
  for (const row of rows) {
    Object.keys(row).forEach((key) => {
      if (row[key] !== undefined) columnSet.add(key);
    });
  }
  const columns = Array.from(columnSet);
  const headerLine = columns.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col])).join(",")
  );
  return [headerLine, ...dataLines].join("\r\n");
}

function triggerCsvFileDownload(csvContent: string, fileName: string): void {
  const bom = "\uFEFF";
  const blob = new Blob([bom + csvContent], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function isPharmacyFallbackPayload(payload?: Record<string, any>): boolean {
  if (!payload || typeof payload !== "object") return false;
  if (
    Array.isArray(payload.medicines) ||
    Array.isArray(payload.sales) ||
    Array.isArray(payload.suppliers)
  ) {
    return true;
  }
  if (
    payload.settings &&
    typeof payload.settings === "object" &&
    "pharmacy_name" in payload.settings
  ) {
    return true;
  }
  return false;
}

function isGeneralErpFallbackPayload(payload?: Record<string, any>): boolean {
  if (!payload || typeof payload !== "object" || isPharmacyFallbackPayload(payload)) {
    return false;
  }
  return (
    Array.isArray(payload.accounts) ||
    Array.isArray(payload.inventoryItems) ||
    Array.isArray(payload.customers) ||
    Array.isArray(payload.vendors) ||
    Array.isArray(payload.invoices) ||
    Array.isArray(payload.vouchers) ||
    Array.isArray(payload.journalEntries) ||
    Boolean(payload.systemSettings)
  );
}

function toDeterministicUuid(seed: string): string {
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRe.test(seed)) return seed.toLowerCase();
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const p1 = ((h1 >>> 0) ^ (h2 >>> 0)).toString(16).padStart(8, "0").slice(0, 8);
  const p2 = ((h1 >>> 16) & 0xffff).toString(16).padStart(4, "0");
  const p3 = (0x4000 | ((h2 >>> 16) & 0x0fff)).toString(16).padStart(4, "0");
  const p4 = (0x8000 | ((h1 ^ h2) & 0x3fff)).toString(16).padStart(4, "0");
  let tail = "";
  for (let i = 0; i < seed.length && tail.length < 12; i++) {
    tail += seed.charCodeAt(i).toString(16).padStart(2, "0");
  }
  const p5 = (tail + p1 + p2).slice(0, 12).padEnd(12, "0");
  return `${p1}-${p2}-${p3}-${p4}-${p5}`;
}

function getLocalFallbackRowsForTable(
  table: string,
  cleanSlug: string,
  localFallbackPayload?: Record<string, any>
): Record<string, any>[] {
  if (!localFallbackPayload) return [];

  // 1) بيانات نظام الصيدلية
  if (isPharmacyFallbackPayload(localFallbackPayload)) {
    if (table === "pharmacy_medicines" && Array.isArray(localFallbackPayload.medicines)) {
      return localFallbackPayload.medicines.map((m: any) => ({ ...m, tenant_slug: cleanSlug }));
    }
    if (table === "pharmacy_customers" && Array.isArray(localFallbackPayload.customers)) {
      return localFallbackPayload.customers.map((c: any) => ({ ...c, tenant_slug: cleanSlug }));
    }
    if (table === "pharmacy_suppliers" && Array.isArray(localFallbackPayload.suppliers)) {
      return localFallbackPayload.suppliers.map((s: any) => ({ ...s, tenant_slug: cleanSlug }));
    }
    if (table === "pharmacy_vouchers" && Array.isArray(localFallbackPayload.vouchers)) {
      return localFallbackPayload.vouchers.map((v: any) => ({ ...v, tenant_slug: cleanSlug }));
    }
    if (table === "pharmacy_sales" && Array.isArray(localFallbackPayload.sales)) {
      return localFallbackPayload.sales.map(({ items: _items, ...rest }: any) => ({
        ...rest,
        tenant_slug: cleanSlug,
      }));
    }
    if (table === "pharmacy_sale_items" && Array.isArray(localFallbackPayload.sales)) {
      const items: Record<string, any>[] = [];
      for (const sale of localFallbackPayload.sales) {
        if (Array.isArray(sale?.items)) {
          for (const it of sale.items) {
            items.push({
              ...it,
              sale_id: it.sale_id || sale.id,
            });
          }
        }
      }
      return items;
    }
    if (
      table === "pharmacy_settings" &&
      localFallbackPayload.settings &&
      typeof localFallbackPayload.settings === "object"
    ) {
      return [{ ...localFallbackPayload.settings, tenant_slug: cleanSlug }];
    }
    return [];
  }

  // 2) بيانات النظام العام (ERPFullState)
  if (!isGeneralErpFallbackPayload(localFallbackPayload)) {
    return [];
  }

  if (table === "tenants" && localFallbackPayload.systemSettings) {
    const s = localFallbackPayload.systemSettings;
    return [
      {
        tenant_slug: cleanSlug,
        name_ar: s.companyNameAr || cleanSlug,
        name_en: s.companyNameEn || cleanSlug,
        owner_email: s.email || null,
        phone: s.phone || null,
        is_active: true,
      },
    ];
  }

  if (table === "branches" && Array.isArray(localFallbackPayload.branches)) {
    return localFallbackPayload.branches.map((b: any) => ({
      id: b.id,
      tenant_slug: cleanSlug,
      branch_name: b.nameAr || b.nameEn || b.code || "فرع",
      branch_code: b.code || b.id,
      address: b.address || b.city || null,
      phone: b.phone || null,
      is_active: b.status !== "INACTIVE",
    }));
  }

  if (table === "inventory" && Array.isArray(localFallbackPayload.inventoryItems)) {
    return localFallbackPayload.inventoryItems.map((item: any) => ({
      id: item.id,
      tenant_slug: cleanSlug,
      name: item.nameAr || item.name || item.nameEn || item.code || "صنف",
      sku: item.sku || item.code || null,
      unit: item.unit || null,
      selling_price: Number(item.sellingPrice ?? item.salePrice ?? 0),
      cost_price: Number(item.costPrice ?? item.unitCost ?? 0),
      quantity: Number(item.quantityOnHand ?? 0),
    }));
  }

  if (table === "customers" && Array.isArray(localFallbackPayload.customers)) {
    return localFallbackPayload.customers.map((c: any) => ({
      id: c.id,
      tenant_slug: cleanSlug,
      name_ar: c.nameAr || c.name || "",
      name_en: c.nameEn || null,
      code: c.code || null,
      phone: c.phone || null,
      city: c.city || null,
      address: c.address || null,
      credit_limit: Number(c.creditLimit ?? 0),
      opening_balance: Number(c.openingBalance ?? 0),
      current_balance: Number(c.currentBalance ?? 0),
      balance: Number(c.currentBalance ?? 0),
      gl_account_id: c.glAccountId || null,
      status: c.status || "ACTIVE",
      currency: c.currency || "YER_SANAA",
    }));
  }

  if (table === "vendors" && Array.isArray(localFallbackPayload.vendors)) {
    return localFallbackPayload.vendors.map((v: any) => ({
      id: v.id,
      tenant_slug: cleanSlug,
      name: v.nameAr || v.name || v.nameEn || "",
      code: v.code || null,
      phone: v.phone || null,
      address: v.address || v.city || null,
      balance: Number(v.currentBalance ?? 0),
    }));
  }

  if (table === "invoices") {
    const allInvoices = [
      ...(Array.isArray(localFallbackPayload.invoices) ? localFallbackPayload.invoices : []),
      ...(Array.isArray(localFallbackPayload.bills) ? localFallbackPayload.bills : []),
    ];
    const seen = new Set<string>();
    const deduped = allInvoices.filter((inv: any) => {
      const key = String(inv?.id || inv?.invoiceNumber || "");
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return deduped.map((inv: any) => ({
      id: inv.id,
      tenant_slug: cleanSlug,
      branch_id: inv.branchId || null,
      invoice_number: inv.invoiceNumber || null,
      customer_id:
        inv.customerId ||
        (inv.type === "SALES" || inv.type === "SALES_RETURN" ? inv.partyId || null : null),
      customer_name: inv.customerName || inv.partyName || null,
      vendor_id:
        inv.vendorId ||
        (inv.type === "PURCHASE" || inv.type === "PURCHASE_RETURN" ? inv.partyId || null : null),
      type: inv.type || "SALES",
      invoice_type: inv.type || "SALES",
      date: inv.date || null,
      invoice_date: inv.billingDate || inv.date || null,
      total_amount: Number(inv.totalAmount ?? inv.grandTotal ?? 0),
      paid_amount: Number(inv.paidAmount ?? 0),
      remaining_amount: Number(inv.remainingAmount ?? 0),
      status: inv.status || "UNPAID",
      currency: inv.currency || "YER_SANAA",
      notes: inv.notes || null,
      reason: inv.returnReason || null,
    }));
  }

  if (table === "vouchers" && Array.isArray(localFallbackPayload.vouchers)) {
    return localFallbackPayload.vouchers.map((v: any) => ({
      id: v.id,
      tenant_slug: cleanSlug,
      branch_id: v.branchId || null,
      voucher_number: v.voucherNumber || null,
      customer_id: v.customerId || null,
      vendor_id: v.vendorId || null,
      type: v.type || null,
      date: v.date || null,
      amount: Number(v.amount ?? 0),
      currency: v.currency || "YER_SANAA",
      payment_method: v.paymentMethod || null,
      notes: v.notes || v.description || null,
      allocations: Array.isArray(v.allocations) ? v.allocations : [],
    }));
  }

  if (table === "journal_entries" && Array.isArray(localFallbackPayload.journalEntries)) {
    return localFallbackPayload.journalEntries.map((je: any, idx: number) => ({
      id: toDeterministicUuid(String(je.id || je.entryNumber || `je-${idx}`)),
      tenant_slug: cleanSlug,
      branch_id: je.branchId || null,
      entry_number: je.entryNumber || `JE-${idx + 1}`,
      date: je.date || "",
      description: je.description || null,
      total_debit: Number(je.totalDebit ?? 0),
      total_credit: Number(je.totalCredit ?? 0),
      status: String(je.status || "posted").toLowerCase(),
      reference: je.reference || null,
      currency: je.currency || "YER_SANAA",
    }));
  }

  if (table === "journal_lines" && Array.isArray(localFallbackPayload.journalEntries)) {
    const flatLines: Record<string, any>[] = [];
    localFallbackPayload.journalEntries.forEach((je: any, jeIdx: number) => {
      const journalUuid = toDeterministicUuid(String(je.id || je.entryNumber || `je-${jeIdx}`));
      const jeLines = Array.isArray(je.lines) ? je.lines : [];
      jeLines.forEach((ln: any, lnIdx: number) => {
        flatLines.push({
          id: toDeterministicUuid(String(ln.id || `${journalUuid}-line-${lnIdx}`)),
          journal_id: journalUuid,
          account_code: ln.accountCode || ln.accountId || null,
          account_name: ln.accountNameAr || ln.accountName || null,
          debit: Number(ln.debit ?? 0),
          credit: Number(ln.credit ?? 0),
          description: ln.memo || ln.description || null,
        });
      });
    });
    return flatLines;
  }

  if (table === "expenses" && Array.isArray(localFallbackPayload.expenses)) {
    return localFallbackPayload.expenses.map((e: any) => ({ ...e, tenant_slug: cleanSlug }));
  }

  if (table === "revenues" && Array.isArray(localFallbackPayload.revenues)) {
    return localFallbackPayload.revenues.map((r: any) => ({ ...r, tenant_slug: cleanSlug }));
  }

  if (table === "tenant_states") {
    return [
      {
        tenant_slug: cleanSlug,
        state_data: localFallbackPayload,
      },
    ];
  }

  return [];
}

/**
 * تصدير جدول محدد أو جميع الجداول للمنشأة النشطة بصيغة CSV منفصلة (متوافقة مع Excel)
 */
export async function exportTenantDataAsCSV(
  activeSlug: string,
  targetTable: string = "ALL",
  localFallbackPayload?: Record<string, any>
): Promise<CsvExportSummary> {
  const cleanSlug = (activeSlug || "medo-tech").trim().toLowerCase();
  const safeSlugForFile = cleanSlug.replace(/[^a-z0-9_-]/gi, "_");
  const dateStr = new Date().toISOString().slice(0, 10);

  const tablesToExport =
    targetTable === "ALL"
      ? CSV_EXPORT_TABLES
      : CSV_EXPORT_TABLES.filter((t) => t.table === targetTable);

  if (tablesToExport.length === 0) {
    throw new Error("الجدول المحدد للتصدير غير مدعوم.");
  }

  let cachedJournalEntryIds: string[] | null = null;
  const exportedFiles: CsvExportSummary["exportedFiles"] = [];
  let totalRows = 0;

  for (const item of tablesToExport) {
    let rows: Record<string, any>[] = [];

    if (item.table === "journal_lines") {
      if (cachedJournalEntryIds === null) {
        const journalRows = await fetchAllTenantRows("journal_entries", cleanSlug);
        cachedJournalEntryIds = journalRows.map((r) => String(r.id)).filter(Boolean);
      }
      rows = await fetchChildRowsByParentIds("journal_lines", "journal_id", cachedJournalEntryIds);
    } else {
      rows = await fetchAllTenantRows(item.table, cleanSlug);
      if (item.table === "journal_entries") {
        cachedJournalEntryIds = rows.map((r) => String(r.id)).filter(Boolean);
      }
    }

    if (rows.length === 0) {
      rows = getLocalFallbackRowsForTable(item.table, cleanSlug, localFallbackPayload);
    }

    if (rows.length === 0) {
      if (targetTable !== "ALL") {
        throw new Error(`لا توجد سجلات في جدول (${item.labelAr}) لتصديرها.`);
      }
      continue;
    }

    const csvText = convertRowsToCsv(rows);
    const fileName = `medo_${item.table}_${safeSlugForFile}_${dateStr}.csv`;
    triggerCsvFileDownload(csvText, fileName);

    exportedFiles.push({
      table: item.table,
      labelAr: item.labelAr,
      fileName,
      rows: rows.length,
    });
    totalRows += rows.length;

    if (tablesToExport.length > 1) {
      await new Promise((resolve) => setTimeout(resolve, 180));
    }
  }

  if (exportedFiles.length === 0) {
    throw new Error("لا توجد بيانات متاحة للتصدير بصيغة CSV حالياً.");
  }

  return { exportedFiles, totalRows };
}

