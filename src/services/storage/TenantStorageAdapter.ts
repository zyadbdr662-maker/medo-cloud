/**
 * واجهة موحدة لتخزين المنشآت
 * كل مزود خدمة يجب أن ينفذ هذه الواجهة
 */
export interface TenantData {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  crNumber?: string;
  vatNumber?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  industry?: string;
  status: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface TenantStorageAdapter {
  saveTenant(tenantId: string, data: TenantData): Promise<boolean>;
  getTenant(tenantId: string): Promise<TenantData | null>;
  updateTenant(tenantId: string, data: Partial<TenantData>): Promise<boolean>;
  deleteTenant(tenantId: string): Promise<boolean>;
  listTenants(): Promise<TenantData[]>;
  getProviderName(): string;
  isAvailable(): boolean;
}
