// src/config/roleWeights.ts

export type RoleKey = "SYSTEM_ADMIN" | "ACCOUNTANT" | "DATA_ENTRY" | "CASHIER" | "AUDITOR" | "VIEWER";

export interface RoleConfig {
  key: RoleKey;
  nameAr: string;
  nameEn: string;
  weight: number;
  description: string;
  allowedTabs: string[];
}

export const ROLE_WEIGHTS: Record<RoleKey, RoleConfig> = {
  SYSTEM_ADMIN: {
    key: "SYSTEM_ADMIN",
    nameAr: "مدير النظام",
    nameEn: "System Admin",
    weight: 1.0,
    description: "صلاحيات كاملة على كل الوحدات والإعدادات",
    allowedTabs: ["*"],
  },
  ACCOUNTANT: {
    key: "ACCOUNTANT",
    nameAr: "محاسب",
    nameEn: "Accountant",
    weight: 0.5,
    description: "القيود، التقارير، الحسابات",
    allowedTabs: [
      "DASHBOARD", "CHART_OF_ACCOUNTS", "JOURNAL_ENTRIES", "GENERAL_LEDGER",
      "VOUCHERS", "FINANCIAL_REPORTS", "CASH_FLOW", "CUSTOMERS_AR", "VENDORS_AP",
    ],
  },
  DATA_ENTRY: {
    key: "DATA_ENTRY",
    nameAr: "مدخل بيانات",
    nameEn: "Data Entry",
    weight: 0.3,
    description: "المشتريات، المخزون، إدخال البيانات",
    allowedTabs: [
      "PURCHASES_RETURNS", "INVENTORY", "VENDORS_AP", "VOUCHERS", "USER_MANUAL",
    ],
  },
  CASHIER: {
    key: "CASHIER",
    nameAr: "كاشير",
    nameEn: "Cashier",
    weight: 0.1,
    description: "المبيعات السريعة فقط",
    allowedTabs: ["SALES_RETURNS", "CUSTOMERS_AR", "USER_MANUAL"],
  },
  AUDITOR: {
    key: "AUDITOR",
    nameAr: "مراجع مالي",
    nameEn: "Auditor",
    weight: 0.2,
    description: "عرض التقارير والتدقيق دون تعديل",
    allowedTabs: [
      "DASHBOARD", "FINANCIAL_REPORTS", "GENERAL_LEDGER",
      "JOURNAL_ENTRIES", "CHART_OF_ACCOUNTS", "CASH_FLOW",
    ],
  },
  VIEWER: {
    key: "VIEWER",
    nameAr: "مشاهد",
    nameEn: "Viewer",
    weight: 0.05,
    description: "قراءة فقط للتقارير",
    allowedTabs: ["DASHBOARD", "FINANCIAL_REPORTS"],
  },
};

/**
 * حساب إجمالي النقاط المستهلكة من قبل المستخدمين
 */
export function calculateUsedPoints(users: { role: RoleKey }[]): number {
  return users.reduce((sum, user) => {
    const weight = ROLE_WEIGHTS[user.role]?.weight || 0;
    return sum + weight;
  }, 0);
}

/**
 * التحقق مما إذا كان يمكن إضافة مستخدم جديد ضمن رصيد النقاط
 */
export function canAddUser(
  currentUsedPoints: number,
  maxPointsAllowed: number,
  newRole: RoleKey
): { allowed: boolean; reason?: string; remaining?: number } {
  const newWeight = ROLE_WEIGHTS[newRole]?.weight || 0;
  const remaining = maxPointsAllowed - currentUsedPoints;

  if (newWeight > remaining) {
    return {
      allowed: false,
      reason: `الرصيد غير كافٍ. يحتاج ${newWeight} نقطة والمتبقي ${remaining.toFixed(2)} فقط.`,
      remaining,
    };
  }

  return { allowed: true, remaining: remaining - newWeight };
}
