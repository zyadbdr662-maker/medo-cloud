import React, { useEffect, useMemo, useState } from "react";
import { ShoppingBag, Store } from "lucide-react";
import { BackButton } from "../components/common/BackButton";
import { OnlineStatusBadge } from "../components/common/OnlineStatusBadge";
import { StoreOrdersManager } from "../components/store/StoreOrdersManager";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { loadERPState } from "../services/erpStorage";
import { InventoryItem, SystemSettings } from "../types/erp";

export const EcommerceStorePage: React.FC = () => {
  const activeSlug = useMemo(() => {
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlSlug =
          params.get("tenant") || params.get("client") || params.get("company");
        if (urlSlug && urlSlug.trim()) {
          return urlSlug.trim().toLowerCase();
        }
      } catch {
        // ignore URL parse error
      }
    }
    return (
      TenantIsolationService.resolveActiveTenant() ||
      (typeof window !== "undefined"
        ? localStorage.getItem("medo_active_tenant_slug")
        : "") ||
      "medo-tech"
    )
      .trim()
      .toLowerCase();
  }, []);

  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | undefined>(
    undefined
  );

  useEffect(() => {
    try {
      const localState = loadERPState(activeSlug);
      if (Array.isArray(localState?.inventoryItems)) {
        setInventoryItems(localState.inventoryItems);
      }
      if (localState?.systemSettings) {
        setSystemSettings(localState.systemSettings);
      }
    } catch {
      // ignore local hydration fallback
    }
  }, [activeSlug]);

  return (
    <div
      className="min-h-screen bg-[#0A192F] text-slate-100 p-4 sm:p-6 lg:p-8"
      dir="rtl"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
                <span>إدارة المتجر الإلكتروني</span>
                <span className="text-xs px-2.5 py-0.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-[#C9A227] font-mono">
                  <Store className="w-3.5 h-3.5 inline ml-1" />
                  {activeSlug}
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                تجهيز المنتجات والأسعار وطلبات الزوار وطلب نشر المتجر الإلكتروني للمنشأة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <OnlineStatusBadge tenantSlug={activeSlug} />
            <BackButton
              fallbackPath="/erp"
              label="العودة للنظام المحاسبي"
              className="min-h-[40px]"
            />
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 sm:p-6 shadow-xl">
          <StoreOrdersManager
            inventoryItems={inventoryItems}
            systemSettings={systemSettings}
          />
        </div>
      </div>
    </div>
  );
};

export default EcommerceStorePage;
