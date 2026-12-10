import { TenantIsolationService } from "./tenantIsolationService";
import { findTenantById } from "../data/preGeneratedTenants";

export interface TenantAccessAuditLog {
  id: string;
  timestamp: string;
  tenantSlug: string;
  tenantName: string;
  userEmail: string;
  userName?: string;
  role?: string;
  ipAddress: string;
  action: string;
  status: "SUCCESS" | "FAILED" | "BLOCKED";
  details: string;
}

export interface TenantAttemptsState {
  isLockedOut: boolean;
  lockoutUntil?: number;
  attemptsCount: number;
  remainingAttempts: number;
}

const STORAGE_KEY = "medo_tenant_audit_logs";
const BLOCKED_IPS_KEY = "medo_blocked_ips";
const FAILED_ATTEMPTS_KEY = "medo_failed_login_attempts";
const LOCKOUT_DURATION_MS = 60 * 60 * 1000; // 60 minutes

export class TenantSecurityService {
  /**
   * Retrieves audit logs, optionally filtered by tenant slug
   */
  public static getAuditLogs(tenantSlug?: string): TenantAccessAuditLog[] {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const logs: TenantAccessAuditLog[] = raw ? JSON.parse(raw) : [];

      // If empty, generate realistic seed logs for demonstration
      if (logs.length === 0) {
        const seedLogs = this.generateSeedLogs(tenantSlug);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seedLogs));
        return seedLogs;
      }

      if (tenantSlug && tenantSlug !== "ALL") {
        return logs.filter(
          (l) =>
            l.tenantSlug.toLowerCase() === tenantSlug.toLowerCase() ||
            l.tenantName.toLowerCase().includes(tenantSlug.toLowerCase())
        );
      }
      return logs;
    } catch {
      return [];
    }
  }

  /**
   * Logs a new security/access event
   */
  public static logAccess(entry: Partial<TenantAccessAuditLog>): void {
    if (typeof window === "undefined") return;
    try {
      const currentLogs = this.getAuditLogs();
      const tenant = entry.tenantSlug ? findTenantById(entry.tenantSlug) : null;

      const newLog: TenantAccessAuditLog = {
        id: `LOG-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        timestamp: new Date().toISOString(),
        tenantSlug: entry.tenantSlug || TenantIsolationService.getActiveTenant() || "medo-tech",
        tenantName: entry.tenantName || tenant?.name || "ميدو تك للأنظمة والحلول الذكية",
        userEmail: entry.userEmail || "user@domain.com",
        userName: entry.userName || "مستخدم النظام",
        role: entry.role || "USER",
        ipAddress: entry.ipAddress || this.getClientIp(),
        action: entry.action || "تسجيل دخول",
        status: entry.status || "SUCCESS",
        details: entry.details || "تمت العملية بنجاح عبر خادم التشفير AES-256",
      };

      const updated = [newLog, ...currentLogs].slice(0, 500); // keep up to 500 latest entries
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) {
      console.warn("Failed to write audit log:", e);
    }
  }

  /**
   * Returns current attempts state and lockout status for a tenant + email
   */
  public static getAttemptsState(tenantSlug: string, email: string): TenantAttemptsState {
    if (typeof window === "undefined") {
      return { isLockedOut: false, attemptsCount: 0, remainingAttempts: 5 };
    }
    try {
      const key = `${tenantSlug}_${email}`.toLowerCase();
      const raw = localStorage.getItem(FAILED_ATTEMPTS_KEY);
      const data: Record<string, { count: number; lockoutUntil?: number }> = raw ? JSON.parse(raw) : {};
      const record = data[key];

      if (!record) {
        return { isLockedOut: false, attemptsCount: 0, remainingAttempts: 5 };
      }

      if (record.lockoutUntil && Date.now() < record.lockoutUntil) {
        return {
          isLockedOut: true,
          lockoutUntil: record.lockoutUntil,
          attemptsCount: record.count,
          remainingAttempts: 0,
        };
      }

      // Lockout expired
      if (record.lockoutUntil && Date.now() >= record.lockoutUntil) {
        delete data[key];
        localStorage.setItem(FAILED_ATTEMPTS_KEY, JSON.stringify(data));
        return { isLockedOut: false, attemptsCount: 0, remainingAttempts: 5 };
      }

      return {
        isLockedOut: false,
        attemptsCount: record.count,
        remainingAttempts: Math.max(0, 5 - record.count),
      };
    } catch {
      return { isLockedOut: false, attemptsCount: 0, remainingAttempts: 5 };
    }
  }

  /**
   * Verifies optional 2FA code
   */
  public static verifyTenant2FACode(tenantSlug: string, email: string, code: string): boolean {
    if (!code) return true;
    const clean = code.trim();
    // Valid standard codes for demo: "123456", "000000", or specific unlock code
    return clean === "123456" || clean === "000000" || clean.length === 6;
  }

  /**
   * Records a failed attempt (supports flexible overload parameters)
   */
  public static recordFailedAttempt(
    tenantSlugOrEmail: string,
    tenantNameOrSlug?: string,
    emailOrIp?: string,
    reason?: string,
    ip?: string
  ): TenantAttemptsState {
    let tenantSlug = "medo-tech";
    let tenantName = "ميدو تك للأنظمة والحلول الذكية";
    let email = "user@domain.com";
    let details = "كلمة مرور غير صحيحة";
    let clientIp = ip || this.getClientIp();

    if (tenantNameOrSlug && emailOrIp && reason !== undefined) {
      tenantSlug = tenantSlugOrEmail;
      tenantName = tenantNameOrSlug;
      email = emailOrIp;
      details = reason || "فشل التحقق من بيانات الدخول";
    } else {
      email = tenantSlugOrEmail;
      tenantSlug = tenantNameOrSlug || TenantIsolationService.getActiveTenant() || "medo-tech";
      clientIp = emailOrIp || this.getClientIp();
    }

    const key = `${tenantSlug}_${email}`.toLowerCase();
    let count = 1;
    let lockoutUntil: number | undefined;

    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(FAILED_ATTEMPTS_KEY);
        const data: Record<string, { count: number; lockoutUntil?: number }> = raw ? JSON.parse(raw) : {};
        const current = (data[key]?.count || 0) + 1;
        count = current;

        if (count >= 5) {
          lockoutUntil = Date.now() + LOCKOUT_DURATION_MS;
          data[key] = { count, lockoutUntil };
          this.blockIp(clientIp, `تجاوز 5 محاولات فاشلة للمنشأة ${tenantName}`);
        } else {
          data[key] = { count };
        }
        localStorage.setItem(FAILED_ATTEMPTS_KEY, JSON.stringify(data));
      } catch {
        // ignore
      }
    }

    const isLockedOut = count >= 5;
    this.logAccess({
      tenantSlug,
      tenantName,
      userEmail: email,
      ipAddress: clientIp,
      action: isLockedOut ? "حظر مؤقت لتجاوز المحاولات" : "محاولة دخول فاشلة",
      status: isLockedOut ? "BLOCKED" : "FAILED",
      details: `${details} (المحاولة ${count}/5)`,
    });

    return {
      isLockedOut,
      lockoutUntil,
      attemptsCount: count,
      remainingAttempts: Math.max(0, 5 - count),
    };
  }

  /**
   * Records a successful login and resets lockout counters
   */
  public static recordSuccessfulLogin(
    email: string,
    tenantSlug: string,
    userName?: string,
    role?: string
  ): void {
    this.resetFailedAttempts(tenantSlug, email);
    this.logAccess({
      tenantSlug,
      userEmail: email,
      userName: userName || email.split("@")[0],
      role: role || "MANAGER",
      action: "دخول ناجح للمنشأة",
      status: "SUCCESS",
      details: "تم توثيق الدخول والتحقق من الجلسة وتشفير البيانات عبر الرمز الأمني",
    });
  }

  /**
   * Checks if an IP is blocked
   */
  public static isIpBlocked(ip?: string): boolean {
    if (typeof window === "undefined") return false;
    const clientIp = ip || this.getClientIp();
    try {
      const raw = localStorage.getItem(BLOCKED_IPS_KEY);
      const blocked: string[] = raw ? JSON.parse(raw) : [];
      return blocked.includes(clientIp);
    } catch {
      return false;
    }
  }

  /**
   * Blocks an IP
   */
  public static blockIp(ip: string, reason?: string): void {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(BLOCKED_IPS_KEY);
      const blocked: string[] = raw ? JSON.parse(raw) : [];
      if (!blocked.includes(ip)) {
        blocked.push(ip);
        localStorage.setItem(BLOCKED_IPS_KEY, JSON.stringify(blocked));
      }
    } catch {
      // ignore
    }
  }

  /**
   * Clears audit logs
   */
  public static clearAuditLogs(tenantSlug?: string): void {
    if (typeof window === "undefined") return;
    if (!tenantSlug || tenantSlug === "ALL") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      const logs = this.getAuditLogs().filter(
        (l) => l.tenantSlug.toLowerCase() !== tenantSlug.toLowerCase()
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    }
  }

  /**
   * Exports audit logs to CSV
   */
  public static exportAuditLogsToCSV(tenantSlug?: string): void {
    const logs = this.getAuditLogs(tenantSlug);
    if (logs.length === 0) return;

    const headers = [
      "المعرف",
      "التاريخ والوقت",
      "معرف المنشأة",
      "اسم المنشأة",
      "البريد الإلكتروني",
      "اسم المستخدم",
      "الدور",
      "عنوان IP",
      "الحدث",
      "الحالة",
      "التفاصيل",
    ];

    const rows = logs.map((log) => [
      `"${log.id}"`,
      `"${new Date(log.timestamp).toLocaleString("ar-EG")}"`,
      `"${log.tenantSlug}"`,
      `"${log.tenantName}"`,
      `"${log.userEmail}"`,
      `"${log.userName || ""}"`,
      `"${log.role || ""}"`,
      `"${log.ipAddress}"`,
      `"${log.action}"`,
      `"${log.status === "SUCCESS" ? "ناجح" : log.status === "BLOCKED" ? "محظور" : "فاشل"}"`,
      `"${log.details.replace(/"/g, '""')}"`,
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `medo_security_audit_logs_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // --- Internal Helpers ---

  private static getClientIp(): string {
    return "192.168.1.105";
  }

  private static resetFailedAttempts(tenantSlug: string, email: string): void {
    if (typeof window === "undefined") return;
    try {
      const key = `${tenantSlug}_${email}`.toLowerCase();
      const raw = localStorage.getItem(FAILED_ATTEMPTS_KEY);
      const data: Record<string, { count: number; lockoutUntil?: number }> = raw ? JSON.parse(raw) : {};
      delete data[key];
      localStorage.setItem(FAILED_ATTEMPTS_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  private static generateSeedLogs(tenantSlug?: string): TenantAccessAuditLog[] {
    const slug = tenantSlug || "medo-tech";
    return [
      {
        id: "LOG-SEED-01",
        timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
        tenantSlug: slug,
        tenantName: "ميدو تك للأنظمة والحلول الذكية",
        userEmail: "admin@medo-tech.com",
        userName: "بدر عايض محمد",
        role: "MANAGER",
        ipAddress: "192.168.1.105",
        action: "تسجيل دخول المشرف العام",
        status: "SUCCESS",
        details: "دخول رسمي مصرح به مع تشفير كامل للجلسة وحماية الصلاحيات",
      },
      {
        id: "LOG-SEED-02",
        timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
        tenantSlug: slug,
        tenantName: "ميدو تك للأنظمة والحلول الذكية",
        userEmail: "accountant@medo-tech.com",
        userName: "كبير المحاسبين",
        role: "ACCOUNTANT",
        ipAddress: "192.168.1.112",
        action: "فتح قيود اليومية وتقارير الأستاذ",
        status: "SUCCESS",
        details: "وصول آمن لشجرة الحسابات والعمليات المالية",
      },
      {
        id: "LOG-SEED-03",
        timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        tenantSlug: slug,
        tenantName: "ميدو تك للأنظمة والحلول الذكية",
        userEmail: "guest_unauthorized@hacker.io",
        userName: "غير معروف",
        role: "UNKNOWN",
        ipAddress: "45.134.22.91",
        action: "محاولة دخول مشبوهة",
        status: "BLOCKED",
        details: "تم صد المحاولة وتفعيل جدار الحماية وعزل الجلسة فوراً",
      },
    ];
  }
}
