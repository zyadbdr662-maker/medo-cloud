import { supabase } from '../lib/supabaseClient';

export type BadrSuiteType = 'pro_trader' | 'qat_farmer';

export interface BadrBackupResult {
  success: boolean;
  filename?: string;
  size?: number;
  warnings?: string[];
  error?: string;
}

const QAT_FARMER_TABLES = [
  'farm_cycles',
  'farm_water',
  'farm_inputs',
  'farm_debts',
  'farm_workers',
  'farm_wages',
  'farm_sales',
] as const;

const PRO_TRADER_DIRECT_TABLES = [
  'invoices',
  'customers_ar',
  'vendors',
  'inventory',
  'journal_entries',
] as const;

function formatTimestampForFilename(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  return `${y}${m}${d}_${hh}${mm}`;
}

function readLocalSettings(suiteType: BadrSuiteType, cleanSlug: string): Record<string, any> {
  if (typeof window === 'undefined') return {};
  const result: Record<string, any> = {};
  try {
    result.activeTenantSlug = localStorage.getItem('activeTenantSlug') || null;
    result.activeBranchId = localStorage.getItem('activeBranchId') || null;
    result.medo_last_tenant = localStorage.getItem('medo_last_tenant') || null;
    const rawSuite = localStorage.getItem(`suite_settings_${suiteType}_${cleanSlug}`);
    if (rawSuite) {
      result.suite_settings = JSON.parse(rawSuite);
    }
    const rawLegacy = localStorage.getItem(`medo_settings_${cleanSlug}`);
    if (rawLegacy) {
      result.legacy_settings = JSON.parse(rawLegacy);
    }
  } catch {
    // ignore localStorage read errors
  }
  return result;
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBackupBADR(
  suiteType: BadrSuiteType,
  tenantSlug: string,
  branchId?: string
): Promise<BadrBackupResult> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  const cleanBranchId = (branchId || '').trim();

  if (!cleanSlug) {
    return { success: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  const now = new Date();
  const exportedAt = now.toISOString();
  const warnings: string[] = [];

  try {
    // 1) البيانات الأساسية للمنشأة والاشتراك والنقاط والوحدات (معزولة بـ tenant_slug)
    const [tenantRes, subRes, balanceRes, txRes, modulesRes] = await Promise.all([
      supabase
        .from('tenants')
        .select('*')
        .eq('tenant_slug', cleanSlug)
        .maybeSingle(),
      supabase
        .from('subscriptions')
        .select('plan_type, status, expires_at, end_date, trial_ends_at')
        .eq('tenant_slug', cleanSlug)
        .maybeSingle(),
      supabase
        .from('tenant_points_balance')
        .select('balance')
        .eq('tenant_slug', cleanSlug)
        .maybeSingle(),
      supabase
        .from('tenant_points_transactions')
        .select('*')
        .eq('tenant_slug', cleanSlug)
        .order('created_at', { ascending: false })
        .limit(500),
      supabase
        .from('tenant_modules')
        .select('*')
        .eq('tenant_slug', cleanSlug),
    ]);

    if (tenantRes.error) warnings.push(`tenants: ${tenantRes.error.message}`);
    if (subRes.error) warnings.push(`subscriptions: ${subRes.error.message}`);
    if (balanceRes.error) warnings.push(`tenant_points_balance: ${balanceRes.error.message}`);
    if (txRes.error) warnings.push(`tenant_points_transactions: ${txRes.error.message}`);
    if (modulesRes.error) warnings.push(`tenant_modules: ${modulesRes.error.message}`);

    // 2) جداول النظام المختار
    const data: Record<string, any[]> = {};

    if (suiteType === 'qat_farmer') {
      const results = await Promise.all(
        QAT_FARMER_TABLES.map((table) =>
          supabase.from(table).select('*').eq('tenant_slug', cleanSlug)
        )
      );
      QAT_FARMER_TABLES.forEach((table, idx) => {
        const res = results[idx];
        if (res.error) {
          warnings.push(`${table}: ${res.error.message}`);
          data[table] = [];
        } else {
          data[table] = Array.isArray(res.data) ? res.data : [];
        }
      });
    } else {
      const results = await Promise.all(
        PRO_TRADER_DIRECT_TABLES.map((table) =>
          supabase.from(table).select('*').eq('tenant_slug', cleanSlug)
        )
      );
      PRO_TRADER_DIRECT_TABLES.forEach((table, idx) => {
        const res = results[idx];
        if (res.error) {
          warnings.push(`${table}: ${res.error.message}`);
          data[table] = [];
        } else {
          data[table] = Array.isArray(res.data) ? res.data : [];
        }
      });

      // بنود الفواتير معزولة عبر معرفات الفواتير التابعة للمنشأة
      const invoiceIds = (data.invoices || [])
        .map((row: any) => row?.id)
        .filter((id: any) => id !== undefined && id !== null && String(id).trim() !== '');

      if (invoiceIds.length > 0) {
        const itemsRes = await supabase
          .from('invoice_items')
          .select('*')
          .in('invoice_id', invoiceIds);
        if (itemsRes.error) {
          warnings.push(`invoice_items: ${itemsRes.error.message}`);
          data.invoice_items = [];
        } else {
          data.invoice_items = Array.isArray(itemsRes.data) ? itemsRes.data : [];
        }
      } else {
        data.invoice_items = [];
      }

      // بنود القيود معزولة عبر معرفات القيود التابعة للمنشأة (بدون journal_lines.tenant_slug)
      const entryIds = (data.journal_entries || [])
        .map((row: any) => row?.id)
        .filter((id: any) => id !== undefined && id !== null && String(id).trim() !== '');

      if (entryIds.length > 0) {
        const linesRes = await supabase
          .from('journal_lines')
          .select('*')
          .in('journal_id', entryIds);
        if (linesRes.error) {
          warnings.push(`journal_lines: ${linesRes.error.message}`);
          data.journal_lines = [];
        } else {
          data.journal_lines = Array.isArray(linesRes.data) ? linesRes.data : [];
        }
      } else {
        data.journal_lines = [];
      }
    }

    // 3) إعدادات محلية
    const settings = readLocalSettings(suiteType, cleanSlug);

    // 4) بناء كائن BADR-1.0
    const payload = {
      meta: {
        format: 'BADR-1.0',
        exported_at: exportedAt,
        suite: suiteType,
        tenant_slug: cleanSlug,
        branch_id: cleanBranchId || null,
        app_version: 'medo-cloud-erp',
      },
      tenant: tenantRes.data || null,
      subscription: subRes.data || null,
      points: {
        balance: Math.max(0, Number(balanceRes.data?.balance ?? 0) || 0),
        transactions: Array.isArray(txRes.data) ? txRes.data : [],
      },
      modules: Array.isArray(modulesRes.data) ? modulesRes.data : [],
      settings,
      data,
    };

    // 5) تحويل لـ JSON و Blob
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const filename = `MedoCloud_${suiteType}_${cleanSlug}_${formatTimestampForFilename(now)}.BADR`;

    // 6) حفظ سجل النسخة في خزنة BADR (localStorage)
    try {
      localStorage.setItem(
        `BADR_VAULT_${cleanSlug}_${Date.now()}`,
        JSON.stringify({
          filename,
          size: blob.size,
          created_at: exportedAt,
          suite: suiteType,
        })
      );
    } catch {
      warnings.push('تعذر حفظ سجل النسخة في التخزين المحلي (BADR_VAULT)');
    }

    // 7) المشاركة عبر Web Share API إن كانت مدعومة، وإلا التنزيل المباشر
    let shared = false;
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof File !== 'undefined'
    ) {
      try {
        const shareFile = new File([blob], filename, { type: 'application/json' });
        if (!navigator.canShare || navigator.canShare({ files: [shareFile] })) {
          await navigator.share({
            title: filename,
            files: [shareFile],
          });
          shared = true;
        }
      } catch (shareErr: any) {
        if (shareErr?.name === 'AbortError') {
          return {
            success: true,
            filename,
            size: blob.size,
            warnings: warnings.length > 0 ? warnings : undefined,
          };
        }
        shared = false;
      }
    }

    if (!shared) {
      triggerFileDownload(blob, filename);
    }

    return {
      success: true,
      filename,
      size: blob.size,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'حدث خطأ غير متوقع أثناء تصدير النسخة الاحتياطية',
    };
  }
}

export default exportBackupBADR;
