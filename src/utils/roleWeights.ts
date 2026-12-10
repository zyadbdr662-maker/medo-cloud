/**
 * SAP FUE (Full Use Equivalent) Role Weights & Licensing Utility
 */

export interface RoleWeight {
  role: string;
  nameAr: string;
  points: number;
}

export const ROLE_WEIGHTS: Record<string, number> = {
  admin: 5,
  manager: 4,
  accountant: 3,
  employee: 1,
  viewer: 1,
};

export const ROLE_NAMES_AR: Record<string, string> = {
  admin: "مدير النظام (Admin)",
  manager: "مدير الفرع / القسم (Manager)",
  accountant: "محاسب أول (Accountant)",
  employee: "موظف / مستخدم قياسي (Employee)",
  viewer: "مشاهد / زائر (Viewer)",
};

/**
 * Checks if a tenant can add a new user based on FUE points limit.
 */
export function canAddUser(currentUsedPoints: number, role: string, maxPoints: number): boolean {
  const roleCost = ROLE_WEIGHTS[role] || 1;
  return (currentUsedPoints + roleCost) <= maxPoints;
}

export function getRoleWeight(role: string): number {
  return ROLE_WEIGHTS[role] || 1;
}
