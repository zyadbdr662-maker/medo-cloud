import { sharedSupabaseClient, isSupabaseConfigured } from '../lib/supabaseClient';

export type CompanionEntityType = 'alarms' | 'appointments' | 'cashflow';

export type AlarmTone = 'siren' | 'bell' | 'beep';
export type AlarmRepeatMode = 'once' | 'daily' | 'weekdays' | 'weekly';
export type AppointmentPartyType = 'تاجر' | 'عامل' | 'مورد' | 'شخصي' | 'أخرى';
export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';
export type CashflowTxType = 'income' | 'expense';
export type CashflowCurrency = 'YER' | 'SAR' | 'USD';

export interface QatAlarm {
  id: string;
  tenant_slug: string;
  branch_id?: string | null;
  time_hhmm: string;
  label: string;
  tone: AlarmTone;
  volume: number;
  repeat_mode: AlarmRepeatMode;
  enabled: boolean;
  created_at?: string;
}

export interface QatAppointment {
  id: string;
  tenant_slug: string;
  branch_id?: string | null;
  party: string;
  party_type: AppointmentPartyType;
  phone: string;
  appt_date: string;
  appt_time: string;
  subject: string;
  status: AppointmentStatus;
  created_at?: string;
}

export interface QatCashflow {
  id: string;
  tenant_slug: string;
  branch_id?: string | null;
  tx_type: CashflowTxType;
  category: string;
  amount: number;
  currency: CashflowCurrency;
  tx_date: string;
  tx_time: string;
  description: string;
  created_at?: string;
}

export interface CompanionQueueItem {
  id: string;
  tenant_slug: string;
  branch_id?: string | null;
  entity_type: CompanionEntityType;
  entity_id: string;
  action: 'upsert' | 'delete';
  payload: any;
  created_at: string;
  last_error?: string;
}

export interface ServiceResult<T = unknown> {
  ok: boolean;
  data?: T;
  queued?: boolean;
  error?: string;
}

const DB_NAME = 'medo_qat_companion_db';
const DB_VERSION = 1;
const STORES: Array<CompanionEntityType | 'queue'> = [
  'alarms',
  'appointments',
  'cashflow',
  'queue',
];

const TABLE_MAP: Record<CompanionEntityType, string> = {
  alarms: 'qat_alarms',
  appointments: 'qat_appointments',
  cashflow: 'qat_cashflow',
};

export const generateCompanionId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

export function normalizeYemeniPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('00967')) {
    return digits.slice(2);
  }
  if (digits.startsWith('967') && digits.length >= 12) {
    return digits.slice(0, 12);
  }
  if (digits.startsWith('07') && digits.length === 10) {
    return `967${digits.slice(1)}`;
  }
  if (digits.startsWith('7') && digits.length === 9) {
    return `967${digits}`;
  }
  if (digits.startsWith('0') && digits.length >= 9) {
    return `967${digits.slice(1)}`;
  }
  if (digits.startsWith('967')) {
    return digits;
  }
  return `967${digits}`;
}

function openCompanionDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('المتصفح لا يدعم IndexedDB'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const storeName of STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, { keyPath: 'id' });
          store.createIndex('tenant_slug', 'tenant_slug', { unique: false });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error('تعذر فتح قاعدة البيانات المحلية IndexedDB'));
  });
}

async function idbGetByTenant<T extends { tenant_slug?: string }>(
  storeName: CompanionEntityType | 'queue',
  tenantSlug: string,
  branchId?: string
): Promise<T[]> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  const cleanBranch = (branchId || '').trim();
  const db = await openCompanionDb();
  try {
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const index = store.index('tenant_slug');
      const req = index.getAll(IDBKeyRange.only(cleanSlug));
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as T[]) : [];
        const filtered =
          cleanBranch && storeName !== 'queue'
            ? rows.filter((r: any) => !r.branch_id || String(r.branch_id).trim() === cleanBranch)
            : rows;
        resolve(filtered);
      };
      req.onerror = () => reject(req.error || new Error(`تعذر القراءة من ${storeName}`));
    });
  } finally {
    db.close();
  }
}

async function idbPutRecord(
  storeName: CompanionEntityType | 'queue',
  record: any
): Promise<void> {
  const db = await openCompanionDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error(`تعذر الحفظ في ${storeName}`));
    });
  } finally {
    db.close();
  }
}

async function idbDeleteRecord(
  storeName: CompanionEntityType | 'queue',
  id: string
): Promise<void> {
  const db = await openCompanionDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error || new Error(`تعذر الحذف من ${storeName}`));
    });
  } finally {
    db.close();
  }
}

async function idbReplaceTenantStore(
  storeName: CompanionEntityType,
  tenantSlug: string,
  records: any[],
  protectedIds: Set<string>
): Promise<void> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  const db = await openCompanionDb();
  try {
    const existing = await new Promise<any[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const index = tx.objectStore(storeName).index('tenant_slug');
      const req = index.getAll(IDBKeyRange.only(cleanSlug));
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const item of existing) {
        if (!protectedIds.has(String(item.id))) {
          store.delete(item.id);
        }
      }
      for (const row of records) {
        if (!protectedIds.has(String(row.id))) {
          store.put(row);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error(`تعذر تحديث ${storeName}`));
    });
  } finally {
    db.close();
  }
}

async function writeSyncLog(params: {
  tenantSlug: string;
  entityType: CompanionEntityType;
  entityId: string;
  action: 'upsert' | 'delete';
  status: 'synced' | 'error' | 'queued';
  errorMessage?: string;
}): Promise<void> {
  if (!isSupabaseConfigured || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return;
  }
  try {
    await sharedSupabaseClient.from('qat_sync_log').insert({
      id: generateCompanionId(),
      tenant_slug: params.tenantSlug,
      entity_type: params.entityType,
      entity_id: params.entityId,
      action: params.action,
      status: params.status,
      error_message: params.errorMessage || null,
      created_at: new Date().toISOString(),
      synced_at: params.status === 'synced' ? new Date().toISOString() : null,
    });
  } catch {
    // Sync log failures must not block user recovery reporting
  }
}

function sanitizeEntityForSupabase(
  entityType: CompanionEntityType,
  entity: any,
  tenantSlug: string,
  branchId?: string
): Record<string, any> {
  const cleanSlug = tenantSlug.trim().toLowerCase();
  const cleanBranch = (branchId || entity?.branch_id || '').trim() || null;
  const id = String(entity?.id || generateCompanionId());

  if (entityType === 'alarms') {
    return {
      id,
      tenant_slug: cleanSlug,
      branch_id: cleanBranch,
      time_hhmm: String(entity.time_hhmm || '06:00'),
      label: String(entity.label || 'منبّه المزرعة'),
      tone: (entity.tone as AlarmTone) || 'bell',
      volume: Math.min(100, Math.max(0, Number(entity.volume ?? 80))),
      repeat_mode: (entity.repeat_mode as AlarmRepeatMode) || 'daily',
      enabled: Boolean(entity.enabled ?? true),
    };
  }

  if (entityType === 'appointments') {
    return {
      id,
      tenant_slug: cleanSlug,
      branch_id: cleanBranch,
      party: String(entity.party || ''),
      party_type: (entity.party_type as AppointmentPartyType) || 'شخصي',
      phone: normalizeYemeniPhone(String(entity.phone || '')),
      appt_date: String(entity.appt_date || new Date().toISOString().slice(0, 10)),
      appt_time: String(entity.appt_time || '09:00'),
      subject: String(entity.subject || ''),
      status: (entity.status as AppointmentStatus) || 'scheduled',
    };
  }

  return {
    id,
    tenant_slug: cleanSlug,
    branch_id: cleanBranch,
    tx_type: (entity.tx_type as CashflowTxType) || 'expense',
    category: String(entity.category || 'عام'),
    amount: Math.max(0, Number(entity.amount || 0)),
    currency: (entity.currency as CashflowCurrency) || 'YER',
    tx_date: String(entity.tx_date || new Date().toISOString().slice(0, 10)),
    tx_time: String(entity.tx_time || '08:00'),
    description: String(entity.description || ''),
  };
}

export async function listLocalCompanionData(
  tenantSlug: string,
  branchId?: string
): Promise<
  ServiceResult<{
    alarms: QatAlarm[];
    appointments: QatAppointment[];
    cashflow: QatCashflow[];
    pendingQueueCount: number;
  }>
> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return { ok: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }
  try {
    const [alarms, appointments, cashflow, queue] = await Promise.all([
      idbGetByTenant<QatAlarm>('alarms', cleanSlug, branchId),
      idbGetByTenant<QatAppointment>('appointments', cleanSlug, branchId),
      idbGetByTenant<QatCashflow>('cashflow', cleanSlug, branchId),
      idbGetByTenant<CompanionQueueItem>('queue', cleanSlug),
    ]);
    return {
      ok: true,
      data: {
        alarms: alarms.sort((a, b) => a.time_hhmm.localeCompare(b.time_hhmm)),
        appointments: appointments.sort((a, b) =>
          `${b.appt_date} ${b.appt_time}`.localeCompare(`${a.appt_date} ${a.appt_time}`)
        ),
        cashflow: cashflow.sort((a, b) =>
          `${b.tx_date} ${b.tx_time}`.localeCompare(`${a.tx_date} ${a.tx_time}`)
        ),
        pendingQueueCount: queue.length,
      },
    };
  } catch (err: any) {
    return {
      ok: false,
      error: `تعذر قراءة البيانات المحلية: ${err?.message || 'خطأ غير معروف'}`,
    };
  }
}

export async function pushEntity<T extends { id?: string }>(
  entityType: CompanionEntityType,
  entity: T,
  tenantSlug: string,
  branchId?: string,
  action: 'upsert' | 'delete' = 'upsert'
): Promise<ServiceResult<T>> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  const cleanBranch = (branchId || (entity as any)?.branch_id || '').trim();
  if (!cleanSlug) {
    return { ok: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  const normalized = sanitizeEntityForSupabase(entityType, entity, cleanSlug, cleanBranch);
  const entityId = String(normalized.id);

  try {
    if (action === 'delete') {
      await idbDeleteRecord(entityType, entityId);
    } else {
      await idbPutRecord(entityType, {
        ...normalized,
        created_at: (entity as any)?.created_at || new Date().toISOString(),
      });
    }
  } catch (idbErr: any) {
    return {
      ok: false,
      error: `فشل الحفظ المحلي في IndexedDB: ${idbErr?.message || 'خطأ غير متوقع'}`,
    };
  }

  const queueItem: CompanionQueueItem = {
    id: `${entityType}:${entityId}`,
    tenant_slug: cleanSlug,
    branch_id: cleanBranch || null,
    entity_type: entityType,
    entity_id: entityId,
    action,
    payload: normalized,
    created_at: new Date().toISOString(),
  };

  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!isOnline || !isSupabaseConfigured) {
    try {
      await idbPutRecord('queue', queueItem);
      return {
        ok: true,
        queued: true,
        data: normalized as unknown as T,
        error: !isSupabaseConfigured
          ? 'إعدادات Supabase غير متوفرة — تم الحفظ في الطابور المحلي'
          : undefined,
      };
    } catch (qErr: any) {
      return {
        ok: false,
        error: `تعذر إضافة العنصر لطابور المزامنة: ${qErr?.message || 'خطأ محلي'}`,
      };
    }
  }

  const tableName = TABLE_MAP[entityType];
  try {
    if (action === 'delete') {
      let query = sharedSupabaseClient
        .from(tableName)
        .delete()
        .eq('id', entityId)
        .eq('tenant_slug', cleanSlug);
      if (cleanBranch) {
        query = query.eq('branch_id', cleanBranch);
      }
      const { error } = await query;
      if (error) throw new Error(`${error.message}${error.code ? ` (${error.code})` : ''}`);
    } else {
      const { data: existing, error: selErr } = await sharedSupabaseClient
        .from(tableName)
        .select('id')
        .eq('id', entityId)
        .eq('tenant_slug', cleanSlug)
        .maybeSingle();

      if (selErr && selErr.code !== 'PGRST116') {
        throw new Error(`${selErr.message}${selErr.code ? ` (${selErr.code})` : ''}`);
      }

      if (existing) {
        let updQuery = sharedSupabaseClient
          .from(tableName)
          .update(normalized)
          .eq('id', entityId)
          .eq('tenant_slug', cleanSlug);
        if (cleanBranch) {
          updQuery = updQuery.eq('branch_id', cleanBranch);
        }
        const { error: updErr } = await updQuery;
        if (updErr) throw new Error(`${updErr.message}${updErr.code ? ` (${updErr.code})` : ''}`);
      } else {
        const { error: insErr } = await sharedSupabaseClient.from(tableName).insert(normalized);
        if (insErr) throw new Error(`${insErr.message}${insErr.code ? ` (${insErr.code})` : ''}`);
      }
    }

    await idbDeleteRecord('queue', queueItem.id);
    await writeSyncLog({
      tenantSlug: cleanSlug,
      entityType,
      entityId,
      action,
      status: 'synced',
    });

    return { ok: true, queued: false, data: normalized as unknown as T };
  } catch (supaErr: any) {
    const errMsg = supaErr?.message || 'تعذر المزامنة مع Supabase';
    try {
      await idbPutRecord('queue', { ...queueItem, last_error: errMsg });
    } catch {
      // ignore secondary queue failure
    }
    await writeSyncLog({
      tenantSlug: cleanSlug,
      entityType,
      entityId,
      action,
      status: 'error',
      errorMessage: errMsg,
    });
    return {
      ok: false,
      queued: true,
      data: normalized as unknown as T,
      error: `حُفظ محلياً في طابور المزامنة، لكن فشل الرفع إلى Supabase: ${errMsg}`,
    };
  }
}

export async function pullEntities(
  tenantSlug: string,
  branchId?: string
): Promise<
  ServiceResult<{
    alarms: QatAlarm[];
    appointments: QatAppointment[];
    cashflow: QatCashflow[];
    pendingQueueCount: number;
  }>
> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  const cleanBranch = (branchId || '').trim();
  if (!cleanSlug) {
    return { ok: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  const localResult = await listLocalCompanionData(cleanSlug, cleanBranch);
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ok: true,
      queued: true,
      data: localResult.data,
    };
  }

  try {
    let alarmsQuery = sharedSupabaseClient
      .from('qat_alarms')
      .select('id, tenant_slug, branch_id, time_hhmm, label, tone, volume, repeat_mode, enabled')
      .eq('tenant_slug', cleanSlug);
    let apptQuery = sharedSupabaseClient
      .from('qat_appointments')
      .select('id, tenant_slug, branch_id, party, party_type, phone, appt_date, appt_time, subject, status')
      .eq('tenant_slug', cleanSlug);
    let cashQuery = sharedSupabaseClient
      .from('qat_cashflow')
      .select('id, tenant_slug, branch_id, tx_type, category, amount, currency, tx_date, tx_time, description')
      .eq('tenant_slug', cleanSlug);

    if (cleanBranch) {
      alarmsQuery = alarmsQuery.eq('branch_id', cleanBranch);
      apptQuery = apptQuery.eq('branch_id', cleanBranch);
      cashQuery = cashQuery.eq('branch_id', cleanBranch);
    }

    const [alarmsRes, apptRes, cashRes, queueItems] = await Promise.all([
      alarmsQuery,
      apptQuery,
      cashQuery,
      idbGetByTenant<CompanionQueueItem>('queue', cleanSlug),
    ]);

    const firstErr = alarmsRes.error || apptRes.error || cashRes.error;
    if (firstErr) {
      return {
        ok: false,
        data: localResult.data,
        error: `خطأ جلب بيانات Supabase: ${firstErr.message}${firstErr.code ? ` (${firstErr.code})` : ''}`,
      };
    }

    const protectedAlarms = new Set(
      queueItems.filter((q) => q.entity_type === 'alarms').map((q) => q.entity_id)
    );
    const protectedAppts = new Set(
      queueItems.filter((q) => q.entity_type === 'appointments').map((q) => q.entity_id)
    );
    const protectedCash = new Set(
      queueItems.filter((q) => q.entity_type === 'cashflow').map((q) => q.entity_id)
    );

    await Promise.all([
      idbReplaceTenantStore('alarms', cleanSlug, alarmsRes.data || [], protectedAlarms),
      idbReplaceTenantStore('appointments', cleanSlug, apptRes.data || [], protectedAppts),
      idbReplaceTenantStore('cashflow', cleanSlug, cashRes.data || [], protectedCash),
    ]);

    const refreshed = await listLocalCompanionData(cleanSlug, cleanBranch);
    return {
      ok: refreshed.ok,
      data: refreshed.data,
      error: refreshed.error,
    };
  } catch (err: any) {
    return {
      ok: false,
      data: localResult.data,
      error: `تعذر جلب البيانات من Supabase: ${err?.message || 'خطأ شبكة'}`,
    };
  }
}

export async function flushQueue(
  tenantSlug: string
): Promise<ServiceResult<{ flushed: number; remaining: number }>> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return { ok: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const queue = await idbGetByTenant<CompanionQueueItem>('queue', cleanSlug);
    return {
      ok: false,
      data: { flushed: 0, remaining: queue.length },
      error: 'الجهاز غير متصل بالإنترنت حالياً',
    };
  }

  try {
    const queue = await idbGetByTenant<CompanionQueueItem>('queue', cleanSlug);
    const fifo = [...queue].sort((a, b) => a.created_at.localeCompare(b.created_at));
    let flushed = 0;
    const errors: string[] = [];

    for (const item of fifo) {
      const tableName = TABLE_MAP[item.entity_type];
      const itemBranch = String(item.branch_id || item.payload?.branch_id || '').trim();
      try {
        if (item.action === 'delete') {
          let delQuery = sharedSupabaseClient
            .from(tableName)
            .delete()
            .eq('id', item.entity_id)
            .eq('tenant_slug', cleanSlug);
          if (itemBranch) {
            delQuery = delQuery.eq('branch_id', itemBranch);
          }
          const { error } = await delQuery;
          if (error) throw new Error(`${error.message}${error.code ? ` (${error.code})` : ''}`);
        } else {
          const { data: existing, error: selErr } = await sharedSupabaseClient
            .from(tableName)
            .select('id')
            .eq('id', item.entity_id)
            .eq('tenant_slug', cleanSlug)
            .maybeSingle();

          if (selErr && selErr.code !== 'PGRST116') {
            throw new Error(`${selErr.message}${selErr.code ? ` (${selErr.code})` : ''}`);
          }

          if (existing) {
            let updQuery = sharedSupabaseClient
              .from(tableName)
              .update(item.payload)
              .eq('id', item.entity_id)
              .eq('tenant_slug', cleanSlug);
            if (itemBranch) {
              updQuery = updQuery.eq('branch_id', itemBranch);
            }
            const { error: updErr } = await updQuery;
            if (updErr) {
              throw new Error(`${updErr.message}${updErr.code ? ` (${updErr.code})` : ''}`);
            }
          } else {
            const { error: insErr } = await sharedSupabaseClient
              .from(tableName)
              .insert(item.payload);
            if (insErr) {
              throw new Error(`${insErr.message}${insErr.code ? ` (${insErr.code})` : ''}`);
            }
          }
        }

        await idbDeleteRecord('queue', item.id);
        await writeSyncLog({
          tenantSlug: cleanSlug,
          entityType: item.entity_type,
          entityId: item.entity_id,
          action: item.action,
          status: 'synced',
        });
        flushed += 1;
      } catch (itemErr: any) {
        const msg = itemErr?.message || 'خطأ مزامنة';
        errors.push(`${item.entity_type}/${item.entity_id}: ${msg}`);
        await writeSyncLog({
          tenantSlug: cleanSlug,
          entityType: item.entity_type,
          entityId: item.entity_id,
          action: item.action,
          status: 'error',
          errorMessage: msg,
        });
      }
    }

    const remaining = (await idbGetByTenant<CompanionQueueItem>('queue', cleanSlug)).length;
    if (errors.length > 0) {
      return {
        ok: false,
        data: { flushed, remaining },
        error: `تعذرت مزامنة ${errors.length} عنصر: ${errors[0]}`,
      };
    }

    return { ok: true, data: { flushed, remaining } };
  } catch (err: any) {
    return {
      ok: false,
      error: `فشل إفراغ طابور المزامنة: ${err?.message || 'خطأ غير متوقع'}`,
    };
  }
}

export async function exportToJSON(
  tenantSlug: string,
  branchId?: string
): Promise<ServiceResult<string>> {
  const res = await listLocalCompanionData(tenantSlug, branchId);
  if (!res.ok || !res.data) {
    return { ok: false, error: res.error || 'تعذر قراءة البيانات للتصدير' };
  }
  const payload = {
    version: 1,
    exported_at: new Date().toISOString(),
    tenant_slug: tenantSlug.trim().toLowerCase(),
    branch_id: branchId || null,
    alarms: res.data.alarms,
    appointments: res.data.appointments,
    cashflow: res.data.cashflow,
  };
  return { ok: true, data: JSON.stringify(payload, null, 2) };
}

function escapeCsvField(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function rowsToBomCsv(headers: string[], rows: any[][]): string {
  const BOM = '\uFEFF';
  const lines = [
    headers.map(escapeCsvField).join(','),
    ...rows.map((r) => r.map(escapeCsvField).join(',')),
  ];
  return `${BOM}${lines.join('\r\n')}`;
}

export async function exportToCSV(
  tenantSlug: string,
  branchId?: string
): Promise<
  ServiceResult<{
    alarms: string;
    appointments: string;
    cashflow: string;
  }>
> {
  const res = await listLocalCompanionData(tenantSlug, branchId);
  if (!res.ok || !res.data) {
    return { ok: false, error: res.error || 'تعذر قراءة البيانات لتصدير CSV' };
  }

  const alarmsCsv = rowsToBomCsv(
    ['id', 'tenant_slug', 'branch_id', 'time_hhmm', 'label', 'tone', 'volume', 'repeat_mode', 'enabled'],
    res.data.alarms.map((a) => [
      a.id,
      a.tenant_slug,
      a.branch_id || '',
      a.time_hhmm,
      a.label,
      a.tone,
      a.volume,
      a.repeat_mode,
      a.enabled ? 'true' : 'false',
    ])
  );

  const appointmentsCsv = rowsToBomCsv(
    ['id', 'tenant_slug', 'branch_id', 'party', 'party_type', 'phone', 'appt_date', 'appt_time', 'subject', 'status'],
    res.data.appointments.map((ap) => [
      ap.id,
      ap.tenant_slug,
      ap.branch_id || '',
      ap.party,
      ap.party_type,
      ap.phone,
      ap.appt_date,
      ap.appt_time,
      ap.subject,
      ap.status,
    ])
  );

  const cashflowCsv = rowsToBomCsv(
    ['id', 'tenant_slug', 'branch_id', 'tx_type', 'category', 'amount', 'currency', 'tx_date', 'tx_time', 'description'],
    res.data.cashflow.map((c) => [
      c.id,
      c.tenant_slug,
      c.branch_id || '',
      c.tx_type,
      c.category,
      c.amount,
      c.currency,
      c.tx_date,
      c.tx_time,
      c.description,
    ])
  );

  return {
    ok: true,
    data: {
      alarms: alarmsCsv,
      appointments: appointmentsCsv,
      cashflow: cashflowCsv,
    },
  };
}

export async function importFromJSON(
  text: string,
  tenantSlug: string,
  branchId?: string
): Promise<ServiceResult<{ importedCount: number; syncWarnings: string[] }>> {
  const cleanSlug = (tenantSlug || '').trim().toLowerCase();
  if (!cleanSlug) {
    return { ok: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(text);
  } catch (err: any) {
    return { ok: false, error: `ملف JSON غير صالح: ${err?.message || 'صيغة غير صحيحة'}` };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'بنية ملف JSON غير صالحة' };
  }

  const alarms = Array.isArray(parsed.alarms) ? parsed.alarms : [];
  const appointments = Array.isArray(parsed.appointments) ? parsed.appointments : [];
  const cashflow = Array.isArray(parsed.cashflow) ? parsed.cashflow : [];

  let importedCount = 0;
  const syncWarnings: string[] = [];

  for (const row of alarms) {
    const res = await pushEntity('alarms', row, cleanSlug, branchId, 'upsert');
    if (res.ok || res.queued) importedCount += 1;
    if (!res.ok && res.error) syncWarnings.push(res.error);
  }
  for (const row of appointments) {
    const res = await pushEntity('appointments', row, cleanSlug, branchId, 'upsert');
    if (res.ok || res.queued) importedCount += 1;
    if (!res.ok && res.error) syncWarnings.push(res.error);
  }
  for (const row of cashflow) {
    const res = await pushEntity('cashflow', row, cleanSlug, branchId, 'upsert');
    if (res.ok || res.queued) importedCount += 1;
    if (!res.ok && res.error) syncWarnings.push(res.error);
  }

  if (syncWarnings.length > 0) {
    return {
      ok: false,
      data: { importedCount, syncWarnings },
      error: `تم استيراد ${importedCount} سجل محلياً مع تنبيه مزامنة: ${syncWarnings[0]}`,
    };
  }

  return { ok: true, data: { importedCount, syncWarnings: [] } };
}
