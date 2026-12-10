import { TenantStorageAdapter, TenantData } from "./TenantStorageAdapter";
import { FirebaseAdapter } from "./FirebaseAdapter";
import {
  AlibabaCloudAdapter,
  HuaweiCloudAdapter,
  QiniuCloudAdapter,
} from "./CloudProviderAdapters";

/**
 * مدير التخزين متعدد المزودين
 * 
 * الاستراتيجية:
 * - Firebase = Primary (الأساسي)
 * - Alibaba / Huawei / Qiniu = Fallback (احتياطي)
 */
export class TenantStorageManager {
  private primary: TenantStorageAdapter;
  private fallbacks: TenantStorageAdapter[];

  constructor() {
    this.primary = new FirebaseAdapter();
    this.fallbacks = [
      new AlibabaCloudAdapter(),
      new HuaweiCloudAdapter(),
      new QiniuCloudAdapter(),
    ].filter((f) => f.isAvailable());
  }

  async saveTenant(tenantId: string, data: TenantData): Promise<boolean> {
    const primaryResult = await this.primary.saveTenant(tenantId, data);

    if (this.fallbacks.length > 0) {
      Promise.allSettled(
        this.fallbacks.map((f) => f.saveTenant(tenantId, data))
      ).catch(() => {});
    }

    return primaryResult;
  }

  async getTenant(tenantId: string): Promise<TenantData | null> {
    const primaryData = await this.primary.getTenant(tenantId);
    if (primaryData) return primaryData;

    for (const fallback of this.fallbacks) {
      const data = await fallback.getTenant(tenantId);
      if (data) {
        await this.primary.saveTenant(tenantId, data);
        return data;
      }
    }
    return null;
  }

  async deleteTenant(tenantId: string): Promise<boolean> {
    const results = await Promise.allSettled([
      this.primary.deleteTenant(tenantId),
      ...this.fallbacks.map((f) => f.deleteTenant(tenantId)),
    ]);
    return results.some((r) => r.status === "fulfilled" && r.value === true);
  }

  async listTenants(): Promise<TenantData[]> {
    return this.primary.listTenants();
  }

  getActiveProviders(): string[] {
    return [this.primary.getProviderName(), ...this.fallbacks.map((f) => f.getProviderName())];
  }
}

export const tenantStorageManager = new TenantStorageManager();
