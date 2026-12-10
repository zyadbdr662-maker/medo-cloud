import { TenantStorageAdapter, TenantData } from "./TenantStorageAdapter";

/**
 * قاعدة مشتركة لكل مزودي السحابة (Alibaba, Huawei, Qiniu)
 * 
 * ⚠️ ملاحظة مهمة:
 * هذه المزودات تحتاج Backend API وسيط،
 * لأن مفاتيحها السرية لا يجوز كشفها في المتصفح.
 */

abstract class BaseCloudAdapter implements TenantStorageAdapter {
  protected abstract getApiEndpoint(): string;
  protected abstract getProviderNameAr(): string;

  protected async callApi(
    path: string,
    method: string,
    body?: any
  ): Promise<any> {
    const endpoint = this.getApiEndpoint();
    if (!endpoint) return null;

    try {
      const res = await fetch(`${endpoint}${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (err) {
      console.error(`[${this.getProviderName()}] API call failed:`, err);
      return null;
    }
  }

  async saveTenant(tenantId: string, data: TenantData): Promise<boolean> {
    const result = await this.callApi("/tenants", "POST", { tenantId, data });
    return result !== null;
  }

  async getTenant(tenantId: string): Promise<TenantData | null> {
    return await this.callApi(`/tenants/${tenantId}`, "GET");
  }

  async updateTenant(tenantId: string, data: Partial<TenantData>): Promise<boolean> {
    const result = await this.callApi(`/tenants/${tenantId}`, "PUT", data);
    return result !== null;
  }

  async deleteTenant(tenantId: string): Promise<boolean> {
    const result = await this.callApi(`/tenants/${tenantId}`, "DELETE");
    return result !== null;
  }

  async listTenants(): Promise<TenantData[]> {
    const result = await this.callApi("/tenants", "GET");
    return Array.isArray(result) ? result : [];
  }

  getProviderName(): string {
    return this.getProviderNameAr();
  }

  isAvailable(): boolean {
    return !!this.getApiEndpoint();
  }
}

// ============================================
// Alibaba Cloud Adapter
// ============================================
export class AlibabaCloudAdapter extends BaseCloudAdapter {
  protected getApiEndpoint(): string {
    return import.meta.env.VITE_ALIBABA_API_ENDPOINT || "";
  }
  protected getProviderNameAr(): string {
    return "Alibaba Cloud";
  }
}

// ============================================
// Huawei Cloud Adapter
// ============================================
export class HuaweiCloudAdapter extends BaseCloudAdapter {
  protected getApiEndpoint(): string {
    return import.meta.env.VITE_HUAWEI_API_ENDPOINT || "";
  }
  protected getProviderNameAr(): string {
    return "Huawei Cloud";
  }
}

// ============================================
// Qiniu Cloud Adapter
// ============================================
export class QiniuCloudAdapter extends BaseCloudAdapter {
  protected getApiEndpoint(): string {
    return import.meta.env.VITE_QINIU_API_ENDPOINT || "";
  }
  protected getProviderNameAr(): string {
    return "Qiniu Cloud";
  }
}
