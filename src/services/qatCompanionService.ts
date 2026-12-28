import { sharedSupabaseClient } from '../lib/supabaseClient';
import {
  clampAlarmVolume,
  validateQatNumericFields,
} from '../utils/qatNumericGuard';

export type CompanionSoundType = 'bell' | 'chime' | 'adhan' | 'soft';
export type AppointmentChannel = 'whatsapp' | 'telegram' | 'sms' | 'in_person';
export type CashflowEntryType = 'expense' | 'income';

export interface QatAlarm {
  id: string;
  tenant_slug: string;
  branch_id?: string | null;
  title: string;
  alarm_time: string; // HH:MM
  repeat_days: number[]; // 0=Sun..6=Sat
  sound_type: CompanionSoundType;
  volume: number; // 0.1..1.0
  is_enabled: boolean;
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface QatAppointment {
  id: string;
  tenant_slug: string;
  branch_id?: string | null;
  title: string;
  appointment_date: string; // YYYY-MM-DD
  appointment_time: string; // HH:MM
  contact_name?: string | null;
  contact_phone?: string | null;
  channel: AppointmentChannel;
  reminder_minutes: number;
  auto_alarm: boolean;
  status: 'pending' | 'done' | 'cancelled';
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface QatCashflow {
  id: string;
  tenant_slug: string;
  branch_id?: string | null;
  entry_date: string; // YYYY-MM-DD
  entry_type: CashflowEntryType;
  category: string;
  title: string;
  amount: number;
  currency: 'YER' | 'SAR' | 'USD';
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
}

interface QueuedMutation {
  id: string;
  table: 'qat_alarms' | 'qat_appointments' | 'qat_cashflow';
  action: 'upsert' | 'delete';
  payload: any;
  tenant_slug: string;
  branch_id?: string | null;
  created_at: string;
}

export interface CompanionBundleResult {
  alarms: QatAlarm[];
  appointments: QatAppointment[];
  cashflow: QatCashflow[];
  pendingQueueCount: number;
  syncError?: string;
}

const IDB_NAME = 'medo_qat_companion_db';
const IDB_VERSION = 1;
const STORE_ALARMS = 'alarms';
const STORE_APPOINTMENTS = 'appointments';
const STORE_CASHFLOW = 'cashflow';
const STORE_QUEUE = 'queue';
const VALID_COMPANION_TABLES = new Set([
  'qat_alarms',
  'qat_appointments',
  'qat_cashflow',
]);

function openCompanionDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB غير متاح في هذا المتصفح'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ALARMS)) {
        db.createObjectStore(STORE_ALARMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_APPOINTMENTS)) {
        db.createObjectStore(STORE_APPOINTMENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CASHFLOW)) {
        db.createObjectStore(STORE_CASHFLOW, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('فشل فتح IndexedDB'));
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openCompanionDb();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []) as T[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPut<T>(storeName: string, item: T): Promise<void> {
  const db = await openCompanionDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, id: string): Promise<void> {
  const db = await openCompanionDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbReplaceTenantRows<T extends { id: string; tenant_slug: string }>(
  storeName: string,
  tenantSlug: string,
  rows: T[]
): Promise<void> {
  const db = await openCompanionDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const getAllReq = store.getAll();
    getAllReq.onsuccess = () => {
      const existing = (getAllReq.result || []) as T[];
      existing.forEach((item) => {
        if (String(item.tenant_slug || '').toLowerCase() === tenantSlug) {
          store.delete(item.id);
        }
      });
      rows.forEach((row) => store.put(row));
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function createCompanionUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function normalizeYemeniPhone(raw?: string | null): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00967')) return digits.slice(2);
  if (digits.startsWith('967')) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `967${digits.slice(1)}`;
  if (digits.length === 9 && digits.startsWith('7')) return `967${digits}`;
  return digits;
}

function cleanScope(activeSlug: string, branchId?: string) {
  return {
    tenantSlug: (activeSlug || '').trim().toLowerCase(),
    branchId: (branchId || '').trim() || null,
  };
}

function applyTenantBranchEq(query: any, tenantSlug: string, branchId: string | null) {
  let q = query.eq('tenant_slug', tenantSlug);
  if (branchId) {
    q = q.eq('branch_id', branchId);
  }
  return q;
}

function isSchemaOrColumnError(err: any): boolean {
  const code = String(err?.code || '');
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'PGRST204' ||
    code === '42703' ||
    msg.includes('schema cache') ||
    msg.includes('could not find the') ||
    (msg.includes('column') &&
      (msg.includes('does not exist') || msg.includes('not found')))
  );
}

function validateRecordForTable(
  table: 'qat_alarms' | 'qat_appointments' | 'qat_cashflow',
  payload: any
): { ok: true; sanitized: any } | { ok: false; error: string } {
  if (table === 'qat_alarms') {
    const volume = clampAlarmVolume(payload.volume, 0.8);
    const guard = validateQatNumericFields([{ label: 'مستوى الصوت', value: volume }]);
    if (!guard.ok) return guard;
    const rawDays = Array.isArray(payload.repeat_days)
      ? payload.repeat_days
      : Array.isArray(payload.days_of_week)
      ? payload.days_of_week
      : [0, 1, 2, 3, 4, 5, 6];
    const repeat_days = rawDays
      .map((d: any) => Number(d))
      .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6);
    const { days_of_week: _legacyDays, ...rest } = payload || {};
    return {
      ok: true,
      sanitized: {
        ...rest,
        sound_type: payload.sound_type || 'bell',
        volume,
        repeat_days: repeat_days.length > 0 ? repeat_days : [0, 1, 2, 3, 4, 5, 6],
        notes: payload.notes ? String(payload.notes) : null,
      },
    };
  }

  if (table === 'qat_cashflow') {
    const amountNum = Number(payload.amount);
    const guard = validateQatNumericFields([{ label: 'المبلغ', value: amountNum }]);
    if (!guard.ok) return guard;
    return {
      ok: true,
      sanitized: {
        ...payload,
        amount: amountNum,
      },
    };
  }

  const reminderNum = Number(payload.reminder_minutes ?? 15);
  const guard = validateQatNumericFields([
    { label: 'دقائق التذكير', value: reminderNum },
  ]);
  if (!guard.ok) return guard;
  return {
    ok: true,
    sanitized: {
      ...payload,
      appointment_date: payload.appointment_date || new Date().toISOString().slice(0, 10),
      appointment_time: payload.appointment_time || '09:00',
      reminder_minutes: reminderNum,
      channel: payload.channel || 'whatsapp',
      auto_alarm: Boolean(payload.auto_alarm),
    },
  };
}

export async function flushCompanionQueue(
  activeSlug: string,
  branchId?: string
): Promise<{ flushed: number; remaining: number; error?: string }> {
  const { tenantSlug } = cleanScope(activeSlug, branchId);
  if (!tenantSlug) return { flushed: 0, remaining: 0, error: 'tenant_slug مفقود' };

  const allQueue = await idbGetAll<QueuedMutation>(STORE_QUEUE);
  const myQueue = allQueue
    .filter((q) => String(q.tenant_slug || '').toLowerCase() === tenantSlug)
    .sort((a, b) => a.created_at.localeCompare(b.created_at));

  let flushed = 0;
  let lastError: string | undefined;

  for (const item of myQueue) {
    const tableName = typeof item?.table === 'string' ? item.table.trim() : '';
    if (!tableName || typeof item.table !== 'string' || !VALID_COMPANION_TABLES.has(tableName)) {
      lastError = 'اسم الجدول غير صالح';
      await idbDelete(STORE_QUEUE, item.id);
      continue;
    }

    if (item.action === 'upsert') {
      const check = validateRecordForTable(tableName as 'qat_alarms' | 'qat_appointments' | 'qat_cashflow', item.payload);
      if (!check.ok) {
        lastError = check.error;
        await idbDelete(STORE_QUEUE, item.id);
        continue;
      }
      const { error } = await sharedSupabaseClient
        .from(tableName)
        .upsert(check.sanitized, { onConflict: 'id' });
      if (error) {
        lastError = `${tableName}: ${error.message}`;
        break;
      }
      await idbDelete(STORE_QUEUE, item.id);
      flushed += 1;
    } else if (item.action === 'delete') {
      const q = applyTenantBranchEq(
        sharedSupabaseClient.from(tableName).delete().eq('id', item.payload.id),
        item.tenant_slug,
        item.branch_id || null
      );
      const { error } = await q;
      if (error) {
        lastError = `${tableName}: ${error.message}`;
        break;
      }
      await idbDelete(STORE_QUEUE, item.id);
      flushed += 1;
    }
  }

  const remainingAll = await idbGetAll<QueuedMutation>(STORE_QUEUE);
  const remaining = remainingAll.filter(
    (q) => String(q.tenant_slug || '').toLowerCase() === tenantSlug
  ).length;

  return { flushed, remaining, error: lastError };
}

export async function loadCompanionBundle(
  activeSlug: string,
  branchId?: string
): Promise<CompanionBundleResult> {
  const { tenantSlug, branchId: cleanBranch } = cleanScope(activeSlug, branchId);
  if (!tenantSlug) {
    return {
      alarms: [],
      appointments: [],
      cashflow: [],
      pendingQueueCount: 0,
      syncError: 'معرّف المنشأة غير متوفر',
    };
  }

  const [localAlarms, localAppts, localCash, queueItems] = await Promise.all([
    idbGetAll<QatAlarm>(STORE_ALARMS),
    idbGetAll<QatAppointment>(STORE_APPOINTMENTS),
    idbGetAll<QatCashflow>(STORE_CASHFLOW),
    idbGetAll<QueuedMutation>(STORE_QUEUE),
  ]);

  const filterLocal = <T extends { tenant_slug: string; branch_id?: string | null }>(
    items: T[]
  ) =>
    items.filter(
      (i) =>
        String(i.tenant_slug || '').toLowerCase() === tenantSlug &&
        (!cleanBranch || !i.branch_id || String(i.branch_id) === cleanBranch)
    );

  const pendingQueueCount = queueItems.filter(
    (q) => String(q.tenant_slug || '').toLowerCase() === tenantSlug
  ).length;

  try {
    await flushCompanionQueue(tenantSlug, cleanBranch || undefined);

    const alarmsQ = applyTenantBranchEq(
      sharedSupabaseClient.from('qat_alarms').select('*'),
      tenantSlug,
      cleanBranch
    ).order('alarm_time', { ascending: true });

    const apptsQ = applyTenantBranchEq(
      sharedSupabaseClient.from('qat_appointments').select('*'),
      tenantSlug,
      cleanBranch
    ).order('appointment_date', { ascending: true });

    const cashQ = applyTenantBranchEq(
      sharedSupabaseClient.from('qat_cashflow').select('*'),
      tenantSlug,
      cleanBranch
    ).order('entry_date', { ascending: false });

    const [alarmsRes, apptsRes, cashRes] = await Promise.all([alarmsQ, apptsQ, cashQ]);

    const errs: string[] = [];
    if (alarmsRes.error) errs.push(`المنبهات: ${alarmsRes.error.message}`);
    if (apptsRes.error) errs.push(`المواعيد: ${apptsRes.error.message}`);
    if (cashRes.error) errs.push(`المصاريف: ${cashRes.error.message}`);

    const alarms = alarmsRes.error
      ? filterLocal(localAlarms).map((a: any) => ({
          ...a,
          repeat_days: Array.isArray(a.repeat_days)
            ? a.repeat_days
            : Array.isArray(a.days_of_week)
            ? a.days_of_week
            : [0, 1, 2, 3, 4, 5, 6],
          volume: clampAlarmVolume(a.volume, 0.8),
        }))
      : ((alarmsRes.data || []) as any[]).map((a) => ({
          ...a,
          repeat_days: Array.isArray(a.repeat_days)
            ? a.repeat_days
            : Array.isArray(a.days_of_week)
            ? a.days_of_week
            : [0, 1, 2, 3, 4, 5, 6],
          volume: clampAlarmVolume(a.volume, 0.8),
        }));
    const appointments = apptsRes.error
      ? filterLocal(localAppts).map((p: any) => ({
          ...p,
          auto_alarm: Boolean(p.auto_alarm),
        }))
      : ((apptsRes.data || []) as any[]).map((p) => ({
          ...p,
          auto_alarm: Boolean(p.auto_alarm),
        }));
    const cashflow = cashRes.error
      ? filterLocal(localCash)
      : ((cashRes.data || []) as QatCashflow[]);

    if (!alarmsRes.error) await idbReplaceTenantRows(STORE_ALARMS, tenantSlug, alarms);
    if (!apptsRes.error)
      await idbReplaceTenantRows(STORE_APPOINTMENTS, tenantSlug, appointments);
    if (!cashRes.error) await idbReplaceTenantRows(STORE_CASHFLOW, tenantSlug, cashflow);

    const freshQueue = await idbGetAll<QueuedMutation>(STORE_QUEUE);
    const freshPending = freshQueue.filter(
      (q) => String(q.tenant_slug || '').toLowerCase() === tenantSlug
    ).length;

    return {
      alarms,
      appointments,
      cashflow,
      pendingQueueCount: freshPending,
      syncError: errs.length > 0 ? errs.join(' | ') : undefined,
    };
  } catch (err: any) {
    return {
      alarms: filterLocal(localAlarms),
      appointments: filterLocal(localAppts),
      cashflow: filterLocal(localCash),
      pendingQueueCount,
      syncError: `تعذر الاتصال بالخادم (تم تحميل النسخة المحلية): ${
        err?.message || 'خطأ شبكة'
      }`,
    };
  }
}

async function saveCompanionRow<T extends { id: string }>(
  table: 'qat_alarms' | 'qat_appointments' | 'qat_cashflow',
  storeName: string,
  row: T,
  activeSlug: string,
  branchId?: string
): Promise<
  | { ok: true; data: T; queuedOffline?: boolean }
  | { ok: false; error: string; savedLocally?: boolean; data?: T }
> {
  const tableName = typeof table === 'string' ? table.trim() : '';
  if (!tableName || typeof table !== 'string' || !VALID_COMPANION_TABLES.has(tableName)) {
    return { ok: false, error: 'اسم الجدول غير صالح' };
  }

  const { tenantSlug, branchId: cleanBranch } = cleanScope(activeSlug, branchId);
  if (!tenantSlug) return { ok: false, error: 'معرّف المنشأة (tenant_slug) مفقود' };

  const scopedRow = {
    ...row,
    tenant_slug: tenantSlug,
    branch_id: cleanBranch,
    updated_at: new Date().toISOString(),
  };

  const validation = validateRecordForTable(
    tableName as 'qat_alarms' | 'qat_appointments' | 'qat_cashflow',
    scopedRow
  );
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const sanitized = validation.sanitized as T;

  const queueLocally = async () => {
    await idbPut(storeName, sanitized);
    await idbPut<QueuedMutation>(STORE_QUEUE, {
      id: createCompanionUuid(),
      table: tableName as 'qat_alarms' | 'qat_appointments' | 'qat_cashflow',
      action: 'upsert',
      payload: sanitized,
      tenant_slug: tenantSlug,
      branch_id: cleanBranch,
      created_at: new Date().toISOString(),
    });
  };

  try {
    const { data, error } = await sharedSupabaseClient
      .from(tableName)
      .upsert(sanitized, { onConflict: 'id' })
      .select()
      .maybeSingle();

    if (error) {
      if (isSchemaOrColumnError(error)) {
        await queueLocally();
        return {
          ok: false,
          savedLocally: true,
          data: sanitized,
          error: `تعذر مزامنة ${tableName} بسبب نقص عمود أو تحديث Schema Cache (${error.message}) — تم حفظ القيد محلياً في طابور المزامنة.`,
        };
      }
      return { ok: false, error: `تعذر الحفظ في ${tableName}: ${error.message}` };
    }

    const saved = (data || sanitized) as T;
    await idbPut(storeName, saved);
    return { ok: true, data: saved };
  } catch (err: any) {
    const msg = String(err?.message || '');
    const isNetwork =
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      msg.toLowerCase().includes('fetch') ||
      msg.toLowerCase().includes('network');

    if (isNetwork || isSchemaOrColumnError(err)) {
      await queueLocally();
      return {
        ok: false,
        savedLocally: true,
        data: sanitized,
        error: isNetwork
          ? `انقطع الاتصال بالشبكة (${tableName}) — تم حفظ القيد محلياً في طابور المزامنة وسيتم رفعه تلقائياً عند الاتصال.`
          : `تعذر مزامنة ${tableName} (${msg}) — تم حفظ القيد محلياً في طابور المزامنة.`,
      };
    }

    return { ok: false, error: msg || `خطأ غير متوقع أثناء الحفظ في ${tableName}` };
  }
}

async function deleteCompanionRow(
  table: 'qat_alarms' | 'qat_appointments' | 'qat_cashflow',
  storeName: string,
  id: string,
  activeSlug: string,
  branchId?: string
): Promise<{ ok: true; queuedOffline?: boolean } | { ok: false; error: string }> {
  const tableName = typeof table === 'string' ? table.trim() : '';
  if (!tableName || typeof table !== 'string' || !VALID_COMPANION_TABLES.has(tableName)) {
    return { ok: false, error: 'اسم الجدول غير صالح' };
  }

  const { tenantSlug, branchId: cleanBranch } = cleanScope(activeSlug, branchId);
  if (!tenantSlug) return { ok: false, error: 'معرّف المنشأة مفقود' };

  try {
    const q = applyTenantBranchEq(
      sharedSupabaseClient.from(tableName).delete().eq('id', id),
      tenantSlug,
      cleanBranch
    );
    const { error } = await q;
    if (error) {
      return { ok: false, error: `تعذر الحذف من ${tableName}: ${error.message}` };
    }
    await idbDelete(storeName, id);
    return { ok: true };
  } catch (err: any) {
    const msg = String(err?.message || '');
    const isNetwork =
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      msg.toLowerCase().includes('fetch') ||
      msg.toLowerCase().includes('network');

    if (isNetwork) {
      await idbDelete(storeName, id);
      await idbPut<QueuedMutation>(STORE_QUEUE, {
        id: createCompanionUuid(),
        table: tableName as 'qat_alarms' | 'qat_appointments' | 'qat_cashflow',
        action: 'delete',
        payload: { id },
        tenant_slug: tenantSlug,
        branch_id: cleanBranch,
        created_at: new Date().toISOString(),
      });
      return { ok: true, queuedOffline: true };
    }

    return { ok: false, error: msg || `خطأ أثناء الحذف من ${tableName}` };
  }
}

export const saveQatAlarm = (
  alarm: QatAlarm,
  activeSlug: string,
  branchId?: string
) => saveCompanionRow('qat_alarms', STORE_ALARMS, alarm, activeSlug, branchId);

export const deleteQatAlarm = (id: string, activeSlug: string, branchId?: string) =>
  deleteCompanionRow('qat_alarms', STORE_ALARMS, id, activeSlug, branchId);

export const saveQatAppointment = (
  appt: QatAppointment,
  activeSlug: string,
  branchId?: string
) =>
  saveCompanionRow(
    'qat_appointments',
    STORE_APPOINTMENTS,
    appt,
    activeSlug,
    branchId
  );

export const deleteQatAppointment = (
  id: string,
  activeSlug: string,
  branchId?: string
) =>
  deleteCompanionRow(
    'qat_appointments',
    STORE_APPOINTMENTS,
    id,
    activeSlug,
    branchId
  );

export const saveQatCashflow = (
  entry: QatCashflow,
  activeSlug: string,
  branchId?: string
) =>
  saveCompanionRow('qat_cashflow', STORE_CASHFLOW, entry, activeSlug, branchId);

export const deleteQatCashflow = (
  id: string,
  activeSlug: string,
  branchId?: string
) => deleteCompanionRow('qat_cashflow', STORE_CASHFLOW, id, activeSlug, branchId);

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

function toUtf8BomCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export function exportCompanionJson(
  activeSlug: string,
  alarms: QatAlarm[],
  appointments: QatAppointment[],
  cashflow: QatCashflow[]
) {
  const payload = {
    exported_at: new Date().toISOString(),
    tenant_slug: activeSlug,
    alarms,
    appointments,
    cashflow,
  };
  const dateTag = new Date().toISOString().slice(0, 10);
  triggerDownload(
    `qat_companion_${activeSlug}_${dateTag}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

export function exportCompanionCsvs(
  activeSlug: string,
  alarms: QatAlarm[],
  appointments: QatAppointment[],
  cashflow: QatCashflow[]
) {
  const dateTag = new Date().toISOString().slice(0, 10);

  const alarmsCsv = toUtf8BomCsv(
    ['المعرف', 'العنوان', 'الوقت', 'أيام_التكرار', 'النغمة', 'الصوت', 'مفعل', 'ملاحظات'],
    alarms.map((a) => [
      a.id,
      a.title,
      a.alarm_time,
      (a.repeat_days || []).join('|'),
      a.sound_type,
      a.volume,
      a.is_enabled ? 'نعم' : 'لا',
      a.notes || '',
    ])
  );
  triggerDownload(
    `qat_alarms_${activeSlug}_${dateTag}.csv`,
    alarmsCsv,
    'text/csv;charset=utf-8'
  );

  const apptsCsv = toUtf8BomCsv(
    [
      'المعرف',
      'العنوان',
      'التاريخ',
      'الوقت',
      'الاسم',
      'الهاتف',
      'القناة',
      'التذكير_بالدقائق',
      'منبّه_تلقائي',
      'الحالة',
      'ملاحظات',
    ],
    appointments.map((p) => [
      p.id,
      p.title,
      p.appointment_date,
      p.appointment_time,
      p.contact_name || '',
      p.contact_phone || '',
      p.channel,
      p.reminder_minutes,
      p.auto_alarm ? 'نعم' : 'لا',
      p.status,
      p.notes || '',
    ])
  );
  triggerDownload(
    `qat_appointments_${activeSlug}_${dateTag}.csv`,
    apptsCsv,
    'text/csv;charset=utf-8'
  );

  const cashCsv = toUtf8BomCsv(
    ['المعرف', 'التاريخ', 'النوع', 'التصنيف', 'الوصف', 'المبلغ', 'العملة', 'ملاحظات'],
    cashflow.map((c) => [
      c.id,
      c.entry_date,
      c.entry_type === 'income' ? 'دخل' : 'مصروف',
      c.category,
      c.title,
      c.amount,
      c.currency,
      c.notes || '',
    ])
  );
  triggerDownload(
    `qat_cashflow_${activeSlug}_${dateTag}.csv`,
    cashCsv,
    'text/csv;charset=utf-8'
  );
}
