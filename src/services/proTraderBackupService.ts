import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { encode, decode } from '@msgpack/msgpack';
import { supabase } from '../lib/supabaseClient';

const BACKUP_TABLES = [
  'invoices',
  'inventory',
  'customers_ar',
  'vendors',
  'journal_entries',
] as const;

export interface ProTraderBackupResult {
  success: boolean;
  filename?: string;
  exportedAt?: string;
  warnings?: string[];
  error?: string;
}

export const exportProTraderBackup = async (
  tenantSlug: string,
  branchId: string
): Promise<ProTraderBackupResult> => {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return { success: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  try {
    const exportedAt = new Date().toISOString();
    const data: Record<string, any> = {
      tenant_slug: cleanSlug,
      branch_id: branchId || null,
      exported_at: exportedAt,
    };
    const warnings: string[] = [];

    for (const table of BACKUP_TABLES) {
      const { data: rows, error } = await supabase
        .from(table)
        .select('*')
        .eq('tenant_slug', cleanSlug);
      if (error) {
        console.error(table, error.message);
        warnings.push(`${table}: ${error.message}`);
        data[table] = [];
      } else {
        data[table] = rows || [];
      }
    }

    const zip = zipSync({
      'data.msgpack': encode(data),
      'manifest.json': strToU8(
        JSON.stringify(
          {
            format: 'BADR',
            version: '1.0',
            tenant_slug: cleanSlug,
            branch_id: branchId || null,
            exported_at: exportedAt,
            tables: [...BACKUP_TABLES],
          },
          null,
          2
        )
      ),
    });

    const dateStamp = exportedAt.slice(0, 10);
    const filename = `BACKUP_${cleanSlug}_${dateStamp}.BADR`;
    const zipBuffer = new Uint8Array(zip);
    const blob = new Blob([zipBuffer], { type: 'application/x-badr' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);

    try {
      localStorage.setItem(`medo_backup_${cleanSlug}`, exportedAt);
    } catch {
      // ignore storage quota errors
    }

    return {
      success: true,
      filename,
      exportedAt,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'حدث خطأ غير متوقع أثناء تصدير النسخة',
    };
  }
};

export interface ProTraderRestoreResult {
  success: boolean;
  restoredCounts?: Record<string, number>;
  warnings?: string[];
  error?: string;
}

export const restoreProTraderBackup = async (
  file: File,
  tenantSlug: string
): Promise<ProTraderRestoreResult> => {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return { success: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }
  if (!file) {
    return { success: false, error: 'لم يتم اختيار ملف .BADR' };
  }

  try {
    const buffer = new Uint8Array(await file.arrayBuffer());
    const entries = unzipSync(buffer);

    if (!entries['data.msgpack']) {
      return { success: false, error: 'ملف النسخة الاحتياطية غير صالح (data.msgpack مفقود)' };
    }

    if (entries['manifest.json']) {
      const manifest = JSON.parse(strFromU8(entries['manifest.json']));
      if (manifest?.format && manifest.format !== 'BADR') {
        return { success: false, error: `تنسيق ملف غير مدعوم: ${manifest.format}` };
      }
    }

    const decoded = decode(entries['data.msgpack']) as Record<string, any>;
    const restoredCounts: Record<string, number> = {};
    const warnings: string[] = [];

    for (const table of BACKUP_TABLES) {
      const rawRows = Array.isArray(decoded?.[table]) ? decoded[table] : [];
      if (rawRows.length === 0) {
        restoredCounts[table] = 0;
        continue;
      }

      // Enforce strict tenant isolation on every restored record
      const scopedRows = rawRows.map((row: Record<string, any>) => ({
        ...row,
        tenant_slug: cleanSlug,
      }));

      const { error } = await supabase
        .from(table)
        .upsert(scopedRows, { onConflict: 'id' });

      if (error) {
        console.error(`restore ${table}:`, error.message);
        warnings.push(`${table}: ${error.message}`);
        restoredCounts[table] = 0;
      } else {
        restoredCounts[table] = scopedRows.length;
      }
    }

    return {
      success: warnings.length < BACKUP_TABLES.length,
      restoredCounts,
      warnings: warnings.length > 0 ? warnings : undefined,
      error:
        warnings.length === BACKUP_TABLES.length
          ? `فشل استرجاع الجداول: ${warnings.join(' | ')}`
          : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'تعذرت قراءة ملف .BADR',
    };
  }
};
