import { ERPUser } from "../types/erp";
import { TenantIsolationService } from "./tenantIsolationService";
import { soundService } from "./notificationSoundService";

export type AuditEntityType =
  | "INVOICE"
  | "VOUCHER"
  | "ACCOUNT"
  | "JOURNAL_ENTRY"
  | "CUSTOMER_VENDOR"
  | "INVENTORY"
  | "SYSTEM_SETTINGS"
  | "AUTH_SESSION";

export type AuditActionKind =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "APPROVE"
  | "POST"
  | "VOID"
  | "EXPORT"
  | "RESTORE";

export type AuditSeverity = "INFO" | "NOTICE" | "WARNING" | "CRITICAL";

export interface AuditFieldChange {
  field: string;
  fieldLabel: string;
  oldValue?: string | number | boolean | null;
  newValue?: string | number | boolean | null;
}

export interface CentralAuditLog {
  id: string;
  timestamp: string;
  entityType: AuditEntityType;
  entityId: string;
  entityName: string;
  action: AuditActionKind;
  actionLabelAr: string;
  userId: string;
  userName: string;
  userRole: string;
  amount?: number;
  currency?: string;
  summary: string;
  changes?: AuditFieldChange[];
  metadata?: Record<string, any>;
  ipAddress: string;
  device: string;
  tenantId: string;
  severity: AuditSeverity;
  hash: string;
}

export interface AuditFilterOptions {
  searchTerm?: string;
  entityType?: AuditEntityType | "ALL";
  action?: AuditActionKind | "ALL";
  userRole?: string | "ALL";
  severity?: AuditSeverity | "ALL";
  dateRange?: "ALL" | "TODAY" | "7_DAYS" | "30_DAYS";
  startDate?: string;
  endDate?: string;
}

const STORAGE_KEY_PREFIX = "medo_central_audit_logs_";

export class CentralAuditLogService {
  private static instance: CentralAuditLogService;
  private listeners: Array<() => void> = [];
  private cachedIp: string = "197.230.14.88";

  private constructor() {
    this.initIp();
    this.ensureInitialSeedData();
  }

  public static getInstance(): CentralAuditLogService {
    if (!CentralAuditLogService.instance) {
      CentralAuditLogService.instance = new CentralAuditLogService();
    }
    return CentralAuditLogService.instance;
  }

  private async initIp() {
    if (typeof window === "undefined") return;
    try {
      const res = await fetch("https://api.ipify.org?format=json", { signal: AbortSignal.timeout(2000) });
      if (res.ok) {
        const data = await res.json();
        if (data.ip) this.cachedIp = data.ip;
      }
    } catch {}
  }

  private getStorageKey(): string {
    const tenant = TenantIsolationService.getActiveTenant() || "default";
    return `${STORAGE_KEY_PREFIX}${tenant}`;
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.push(cb);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== cb);
    };
  }

  private notify() {
    this.listeners.forEach((l) => l());
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("medo_central_audit_updated"));
    }
  }

  private generateHash(data: string): string {
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    return "0x" + Math.abs(hash).toString(16).padStart(12, "0") + "ea9f";
  }

  public getDeviceInfo(): string {
    if (typeof window === "undefined") return "Desktop / Enterprise Client";
    const ua = navigator.userAgent;
    if (ua.includes("Windows")) return "Windows Desktop (Enterprise)";
    if (ua.includes("Mac")) return "macOS Client (Secure)";
    if (ua.includes("Android")) return "Android Mobile / Tablet";
    if (ua.includes("iPhone")) return "iOS Secure Device";
    if (ua.includes("Linux")) return "Linux Workstation";
    return "Web Terminal (Vite/SPA)";
  }

  public getLogs(): CentralAuditLog[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(this.getStorageKey());
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (e) {
      console.error("[CentralAuditLogService] Error reading logs:", e);
    }
    return [];
  }

  public recordLog(entry: {
    entityType: AuditEntityType;
    entityId: string;
    entityName: string;
    action: AuditActionKind;
    actionLabelAr?: string;
    user?: ERPUser | { id?: string; name?: string; role?: string };
    amount?: number;
    currency?: string;
    summary: string;
    changes?: AuditFieldChange[];
    metadata?: Record<string, any>;
    severity?: AuditSeverity;
  }): CentralAuditLog {
    const timestamp = new Date().toISOString();
    const tenant = TenantIsolationService.getActiveTenant() || "default";
    const userName = entry.user?.name || "أ. بدر عايض محمد (المدير العام)";
    const userId = entry.user?.id || "EMP-ADMIN-001";
    const userRole = entry.user?.role || "SYSTEM_ADMIN";

    const defaultLabels: Record<AuditActionKind, string> = {
      CREATE: "إنشاء جديد",
      UPDATE: "تعديل بيانات",
      DELETE: "حذف سجل",
      APPROVE: "اعتماد وتصديق",
      POST: "ترحيل قيود",
      VOID: "إلغاء وإبطال",
      EXPORT: "تصدير وطباعة",
      RESTORE: "استعادة سجل",
    };

    const actionLabelAr = entry.actionLabelAr || defaultLabels[entry.action];
    const logId = `AUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000).toString().padStart(3, "0")}`;
    const rawPayload = `${logId}:${timestamp}:${entry.entityType}:${entry.entityId}:${entry.action}:${userId}:${entry.summary}`;
    const hash = this.generateHash(rawPayload);

    const newLog: CentralAuditLog = {
      id: logId,
      timestamp,
      entityType: entry.entityType,
      entityId: entry.entityId,
      entityName: entry.entityName,
      action: entry.action,
      actionLabelAr,
      userId,
      userName,
      userRole,
      amount: entry.amount,
      currency: entry.currency || "YER_SANAA",
      summary: entry.summary,
      changes: entry.changes,
      metadata: entry.metadata,
      ipAddress: this.cachedIp,
      device: this.getDeviceInfo(),
      tenantId: tenant,
      severity: entry.severity || "INFO",
      hash,
    };

    const currentLogs = this.getLogs();
    const updated = [newLog, ...currentLogs].slice(0, 1000); // keep last 1000 logs

    try {
      localStorage.setItem(this.getStorageKey(), JSON.stringify(updated));
    } catch (err) {
      console.warn("[CentralAuditLogService] Storage limit reached, trimming:", err);
      localStorage.setItem(this.getStorageKey(), JSON.stringify(updated.slice(0, 300)));
    }

    this.notify();
    return newLog;
  }

  // --- Convenience Tracking Helpers ---
  public logInvoiceAction(
    invoiceNumber: string,
    customerOrVendor: string,
    action: AuditActionKind,
    amount: number,
    currency: string,
    user?: ERPUser,
    details?: string
  ) {
    const actionMap: Record<AuditActionKind, string> = {
      CREATE: `تم إنشاء فاتورة جديدة رقم #${invoiceNumber} لصالح (${customerOrVendor}) بمبلغ ${amount.toLocaleString()} ${currency}`,
      UPDATE: `تم تعديل بيانات الفاتورة رقم #${invoiceNumber}`,
      DELETE: `تم حذف الفاتورة رقم #${invoiceNumber}`,
      APPROVE: `تم اعتماد الفاتورة رقم #${invoiceNumber}`,
      POST: `تم ترحيل الفاتورة رقم #${invoiceNumber} إلى حسابات الأستاذ العام والمستودعات`,
      VOID: `تم إلغاء الفاتورة رقم #${invoiceNumber}`,
      EXPORT: `تم تصدير وطباعة الفاتورة رقم #${invoiceNumber}`,
      RESTORE: `تم استعادة الفاتورة رقم #${invoiceNumber}`,
    };

    this.recordLog({
      entityType: "INVOICE",
      entityId: invoiceNumber,
      entityName: `فاتورة #${invoiceNumber} (${customerOrVendor})`,
      action,
      amount,
      currency,
      summary: details || actionMap[action] || `عملية على الفاتورة #${invoiceNumber}`,
      user,
      severity: action === "DELETE" || action === "VOID" ? "WARNING" : "INFO",
    });
  }

  public logVoucherAction(
    voucherNumber: string,
    voucherType: "RECEIPT" | "PAYMENT" | "JOURNAL",
    partyName: string,
    action: AuditActionKind,
    amount: number,
    currency: string,
    user?: ERPUser,
    details?: string
  ) {
    const typeLabel = voucherType === "RECEIPT" ? "سند قبض" : voucherType === "PAYMENT" ? "سند صرف" : "سند قيد";
    this.recordLog({
      entityType: "VOUCHER",
      entityId: voucherNumber,
      entityName: `${typeLabel} #${voucherNumber} (${partyName})`,
      action,
      amount,
      currency,
      summary: details || `تم ${action === "CREATE" ? "إصدار" : action === "POST" ? "ترحيل" : "تعديل"} ${typeLabel} رقم #${voucherNumber} بمبلغ ${amount.toLocaleString()} ${currency} لحساب (${partyName})`,
      user,
      severity: amount > 5000000 ? "NOTICE" : "INFO",
    });
  }

  public logAccountAction(
    accountCode: string,
    accountName: string,
    action: AuditActionKind,
    user?: ERPUser,
    changes?: AuditFieldChange[],
    details?: string
  ) {
    this.recordLog({
      entityType: "ACCOUNT",
      entityId: accountCode,
      entityName: `حساب: ${accountName} (${accountCode})`,
      action,
      summary: details || `تم ${action === "CREATE" ? "إضافة" : action === "UPDATE" ? "تعديل بيانات" : "حذف"} الحساب المالي في دليل الحسابات: ${accountName} [كود: ${accountCode}]`,
      user,
      changes,
      severity: action === "DELETE" ? "CRITICAL" : action === "UPDATE" ? "NOTICE" : "INFO",
    });
  }

  public logSettingsAction(
    section: string,
    action: AuditActionKind,
    user?: ERPUser,
    changes?: AuditFieldChange[],
    details?: string
  ) {
    this.recordLog({
      entityType: "SYSTEM_SETTINGS",
      entityId: `SETT-${section}`,
      entityName: `إعدادات: ${section}`,
      action,
      summary: details || `تم تحديث وحفظ إعدادات المنظومة (${section})`,
      user,
      changes,
      severity: "NOTICE",
    });
  }

  public getStats() {
    const logs = this.getLogs();
    const todayStr = new Date().toISOString().slice(0, 10);

    const total = logs.length;
    const todayLogs = logs.filter((l) => l.timestamp.startsWith(todayStr));
    const invoiceLogs = logs.filter((l) => l.entityType === "INVOICE");
    const voucherLogs = logs.filter((l) => l.entityType === "VOUCHER");
    const accountLogs = logs.filter((l) => l.entityType === "ACCOUNT");
    const settingsLogs = logs.filter((l) => l.entityType === "SYSTEM_SETTINGS" || l.entityType === "AUTH_SESSION");

    const usersMap: Record<string, number> = {};
    logs.forEach((l) => {
      usersMap[l.userName] = (usersMap[l.userName] || 0) + 1;
    });

    const activeUsersCount = Object.keys(usersMap).length;

    return {
      total,
      todayCount: todayLogs.length,
      invoicesCount: invoiceLogs.length,
      vouchersCount: voucherLogs.length,
      accountsCount: accountLogs.length,
      settingsCount: settingsLogs.length,
      activeUsersCount,
      topUsers: Object.entries(usersMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count })),
    };
  }

  public exportAsCSV(logs: CentralAuditLog[]): string {
    const headers = [
      "ID",
      "Timestamp",
      "Entity_Type",
      "Entity_ID",
      "Entity_Name",
      "Action",
      "Action_Label",
      "User_Name",
      "User_Role",
      "Amount",
      "Currency",
      "Summary",
      "IP_Address",
      "Device",
      "Hash",
    ];

    const rows = logs.map((l) => [
      `"${l.id}"`,
      `"${l.timestamp}"`,
      `"${l.entityType}"`,
      `"${l.entityId}"`,
      `"${l.entityName.replace(/"/g, '""')}"`,
      `"${l.action}"`,
      `"${l.actionLabelAr}"`,
      `"${l.userName.replace(/"/g, '""')}"`,
      `"${l.userRole}"`,
      l.amount !== undefined ? l.amount : "",
      `"${l.currency || ""}"`,
      `"${l.summary.replace(/"/g, '""')}"`,
      `"${l.ipAddress}"`,
      `"${l.device}"`,
      `"${l.hash}"`,
    ]);

    return "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  }

  private ensureInitialSeedData() {
    if (typeof window === "undefined") return;
    const existing = localStorage.getItem(this.getStorageKey());
    if (existing) return;

    const now = Date.now();
    const seedLogs: CentralAuditLog[] = [
      {
        id: `AUD-INIT-001`,
        timestamp: new Date(now - 1000 * 60 * 12).toISOString(),
        entityType: "INVOICE",
        entityId: "INV-2026-0089",
        entityName: "فاتورة مبيعات نقدية - شركة النبأ للتجارة",
        action: "POST",
        actionLabelAr: "ترحيل فاتورة مبيعات",
        userId: "EMP-CASHIER-01",
        userName: "أ. محمود صالح يحيى عايض",
        userRole: "CASHIER",
        amount: 345000,
        currency: "YER_SANAA",
        summary: "تم ترحيل الفاتورة رقم #INV-2026-0089 نقدياً وتوليد قيد الإيراد والمخزون التلقائي",
        ipAddress: "197.230.14.88",
        device: "Windows Desktop (Enterprise)",
        tenantId: TenantIsolationService.getActiveTenant() || "default",
        severity: "INFO",
        hash: "0x7f201ab84c9fea9f",
      },
      {
        id: `AUD-INIT-002`,
        timestamp: new Date(now - 1000 * 60 * 35).toISOString(),
        entityType: "VOUCHER",
        entityId: "VCH-RC-2026-041",
        entityName: "سند قبض نقدي - مؤسسة البركة",
        action: "CREATE",
        actionLabelAr: "إصدار سند قبض",
        userId: "EMP-ACC-02",
        userName: "أ. محمد عبد الله العريقي",
        userRole: "ACCOUNTANT",
        amount: 850000,
        currency: "YER_SANAA",
        summary: "تم استلام دفعة نقدية وسند قبض رقم #VCH-RC-2026-041 لحساب الصندوق الرئيسي",
        ipAddress: "197.230.14.88",
        device: "Windows Desktop (Enterprise)",
        tenantId: TenantIsolationService.getActiveTenant() || "default",
        severity: "INFO",
        hash: "0x39a1c890f12bea9f",
      },
      {
        id: `AUD-INIT-003`,
        timestamp: new Date(now - 1000 * 60 * 75).toISOString(),
        entityType: "ACCOUNT",
        entityId: "110103",
        entityName: "حساب: صندوق المبيعات الفرعي (110103)",
        action: "UPDATE",
        actionLabelAr: "تعديل بيانات الحساب المالي",
        userId: "EMP-MANAGER-00",
        userName: "أ. بدر عايض محمد (المدير العام)",
        userRole: "SYSTEM_ADMIN",
        summary: "تعديل الحد الائتماني والعملة الافتراضية لحساب صندوق المبيعات الفرعي وإلزامية مركز التكلفة",
        changes: [
          { field: "currency", fieldLabel: "العملة", oldValue: "YER_SANAA", newValue: "MULTI" },
          { field: "costCenterRequired", fieldLabel: "إلزام مركز التكلفة", oldValue: false, newValue: true },
        ],
        ipAddress: "197.230.14.88",
        device: "macOS Client (Secure)",
        tenantId: TenantIsolationService.getActiveTenant() || "default",
        severity: "NOTICE",
        hash: "0x8849bca093e1ea9f",
      },
      {
        id: `AUD-INIT-004`,
        timestamp: new Date(now - 1000 * 60 * 130).toISOString(),
        entityType: "VOUCHER",
        entityId: "VCH-PY-2026-018",
        entityName: "سند صرف بنكي - إيجار المستودع المركزي",
        action: "APPROVE",
        actionLabelAr: "اعتماد سند صرف",
        userId: "EMP-MANAGER-00",
        userName: "أ. بدر عايض محمد (المدير العام)",
        userRole: "SYSTEM_ADMIN",
        amount: 1200000,
        currency: "YER_SANAA",
        summary: "اعتماد وتوقيع إلكتروني لسند الصرف البنكي #VCH-PY-2026-018 بعد المراجعة المحاسبية",
        ipAddress: "197.230.14.88",
        device: "macOS Client (Secure)",
        tenantId: TenantIsolationService.getActiveTenant() || "default",
        severity: "NOTICE",
        hash: "0x1928374a5b6cea9f",
      },
      {
        id: `AUD-INIT-005`,
        timestamp: new Date(now - 1000 * 60 * 240).toISOString(),
        entityType: "INVOICE",
        entityId: "INV-PUR-2026-0034",
        entityName: "فاتورة مشتريات آجلة - مجموعة الهلال العالمية",
        action: "CREATE",
        actionLabelAr: "إنشاء فاتورة مشتريات",
        userId: "EMP-PURCHASER-01",
        userName: "أ. علي أحمد المخلافي",
        userRole: "DATA_ENTRY",
        amount: 2150000,
        currency: "YER_SANAA",
        summary: "إدخال فاتورة توريد مخزني لمستودع المواد الخام مع تحديث متوسط التكلفة المرجح",
        ipAddress: "197.230.14.88",
        device: "Windows Desktop (Enterprise)",
        tenantId: TenantIsolationService.getActiveTenant() || "default",
        severity: "INFO",
        hash: "0x481029384756ea9f",
      },
      {
        id: `AUD-INIT-006`,
        timestamp: new Date(now - 1000 * 60 * 360).toISOString(),
        entityType: "SYSTEM_SETTINGS",
        entityId: "SETT-BACKUP",
        entityName: "إعدادات: النسخ الاحتياطي المشفر",
        action: "UPDATE",
        actionLabelAr: "تحديث إعدادات النسخ التلقائي",
        userId: "EMP-MANAGER-00",
        userName: "أ. بدر عايض محمد (المدير العام)",
        userRole: "SYSTEM_ADMIN",
        summary: "تفعيل النسخ الاحتياطي التلقائي المشفر بتقنية AES-256 كل 12 ساعة وتوجيه الأرشيف إلى السحابة",
        ipAddress: "197.230.14.88",
        device: "macOS Client (Secure)",
        tenantId: TenantIsolationService.getActiveTenant() || "default",
        severity: "NOTICE",
        hash: "0x9876543210afea9f",
      },
      {
        id: `AUD-INIT-007`,
        timestamp: new Date(now - 1000 * 60 * 500).toISOString(),
        entityType: "ACCOUNT",
        entityId: "410205",
        entityName: "حساب: إيرادات الخدمات الاستشارية والتقنية (410205)",
        action: "CREATE",
        actionLabelAr: "إضافة حساب مالي جديد",
        userId: "EMP-ACC-02",
        userName: "أ. محمد عبد الله العريقي",
        userRole: "ACCOUNTANT",
        summary: "إضافة حساب جديد ضمن شجرة الحسابات تحت بند الإيرادات التشغيلية الأخرى",
        ipAddress: "197.230.14.88",
        device: "Windows Desktop (Enterprise)",
        tenantId: TenantIsolationService.getActiveTenant() || "default",
        severity: "INFO",
        hash: "0xabcdef123456ea9f",
      },
    ];

    try {
      localStorage.setItem(this.getStorageKey(), JSON.stringify(seedLogs));
    } catch {}
  }
}

export const centralAuditLogService = CentralAuditLogService.getInstance();
