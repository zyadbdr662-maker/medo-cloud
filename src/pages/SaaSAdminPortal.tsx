import React from 'react';
import { AdminGuard } from '../components/admin/AdminGuard';
import { SuperAdminSubscriptions } from './SuperAdminSubscriptions';

// النطاق الرسمي الثابت لمنظومة MeDo ERP السحابية
export const BASE_URL = 'https://medo-erp-cloud.vercel.app';

/**
 * دالة إنشاء رابط الدخول الرسمي للمنشأة
 */
export const getTenantLoginUrl = (slug: string): string => {
  const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  return `${BASE_URL}/?tenant=${cleanSlug}`;
};

/**
 * دالة إنشاء رابط النظام المحاسبي الرسمي للمنشأة
 */
export const getTenantErpUrl = (slug: string): string => {
  const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  return `${BASE_URL}/erp/?tenant=${cleanSlug}`;
};

/**
 * غلاف آمن متوافق مع الاستيرادات القديمة — يفرض حراسة AdminGuard (Supabase Auth + SUPER_ADMIN + MFA aal2).
 */
export const SaaSAdminPortal: React.FC = () => {
  return (
    <AdminGuard>
      <SuperAdminSubscriptions />
    </AdminGuard>
  );
};

export default SaaSAdminPortal;
