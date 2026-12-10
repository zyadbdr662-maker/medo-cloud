import { getApps, getApp } from "firebase/app";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  collection,
  getDocs,
} from "firebase/firestore";
import { TenantStorageAdapter, TenantData } from "./TenantStorageAdapter";

export class FirebaseAdapter implements TenantStorageAdapter {
  private getDb() {
    const apps = getApps();
    if (!apps.length) return null;
    return getFirestore(getApp());
  }

  async saveTenant(tenantId: string, data: TenantData): Promise<boolean> {
    const db = this.getDb();
    if (!db) return false;

    try {
      await setDoc(doc(db, "tenants", tenantId), {
        ...data,
        updatedAt: new Date().toISOString(),
        createdAt: data.createdAt || new Date().toISOString(),
      });
      return true;
    } catch (err) {
      console.error("[FirebaseAdapter] saveTenant failed:", err);
      return false;
    }
  }

  async getTenant(tenantId: string): Promise<TenantData | null> {
    const db = this.getDb();
    if (!db) return null;

    try {
      const snap = await getDoc(doc(db, "tenants", tenantId));
      if (!snap.exists()) return null;
      return { id: tenantId, ...snap.data() } as TenantData;
    } catch (err) {
      console.error("[FirebaseAdapter] getTenant failed:", err);
      return null;
    }
  }

  async updateTenant(tenantId: string, data: Partial<TenantData>): Promise<boolean> {
    const existing = await this.getTenant(tenantId);
    if (!existing) return false;
    return this.saveTenant(tenantId, { ...existing, ...data });
  }

  async deleteTenant(tenantId: string): Promise<boolean> {
    const db = this.getDb();
    if (!db) return false;

    try {
      await deleteDoc(doc(db, "tenants", tenantId));
      return true;
    } catch (err) {
      console.error("[FirebaseAdapter] deleteTenant failed:", err);
      return false;
    }
  }

  async listTenants(): Promise<TenantData[]> {
    const db = this.getDb();
    if (!db) return [];

    try {
      const snap = await getDocs(collection(db, "tenants"));
      return snap.docs.map((d) => ({ id: d.id, ...d.data() } as TenantData));
    } catch (err) {
      console.error("[FirebaseAdapter] listTenants failed:", err);
      return [];
    }
  }

  getProviderName(): string {
    return "Firebase";
  }

  isAvailable(): boolean {
    return getApps().length > 0;
  }
}
