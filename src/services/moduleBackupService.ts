import { supabase } from '../lib/supabaseClient';
import { ModuleApp } from '../config/moduleAppsRegistry';

export const backupModuleData = async (
  module: ModuleApp,
  tenantSlug: string,
  branchId: string | null
): Promise<{ success: boolean; data?: any[]; error?: string }> => {
  if (!module?.table || typeof module.table !== 'string' || !module.table.trim()) {
    return { success: false, error: 'اسم الجدول غير صالح' };
  }
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return { success: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  try {
    let query = supabase
      .from(module.table)
      .select('*')
      .eq('tenant_slug', cleanSlug);

    if (branchId && module.table !== 'customers' && module.table !== 'suppliers') {
      query = query.eq('branch_id', branchId);
    }

    const { data, error } = await query;
    if (error) {
      const code = error.code ? `[${error.code}] ` : '';
      return {
        success: false,
        error: `فشل نسخ جدول ${module.table}: ${code}${error.message}`,
      };
    }

    return { success: true, data: data || [] };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'فشل النسخ الاحتياطي بسبب خطأ غير متوقع',
    };
  }
};

export const exportModuleBackupJSON = (
  module: ModuleApp,
  data: any[],
  tenantSlug: string
): string => {
  const backup = {
    module: { id: module.id, slug: module.slug, nameAr: module.nameAr },
    tenant_slug: (tenantSlug || '').trim().toLowerCase(),
    exported_at: new Date().toISOString(),
    record_count: data.length,
    records: data,
  };
  return JSON.stringify(backup, null, 2);
};

export const downloadJSON = (filename: string, content: string): void => {
  const blob = new Blob(['\ufeff' + content], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const getLastBackupTimestamp = (moduleId: string): string | null => {
  try {
    return localStorage.getItem(`medo_backup_${moduleId}`);
  } catch {
    return null;
  }
};

export const saveLastBackupTimestamp = (moduleId: string): void => {
  try {
    localStorage.setItem(`medo_backup_${moduleId}`, new Date().toISOString());
  } catch {
    // ignore storage quota errors
  }
};
