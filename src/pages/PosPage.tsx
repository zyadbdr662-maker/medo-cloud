import React, { useEffect, useMemo, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { BackButton } from "../components/common/BackButton";
import { OnlineStatusBadge } from "../components/common/OnlineStatusBadge";
import { SalesAndReturnsView } from "../components/SalesAndReturnsView";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { ERPFullState, loadERPState, saveERPState } from "../services/erpStorage";
import { loadCachedPosCatalog } from "../services/offlinePosStorage";
import { Customer, InventoryItem, Invoice } from "../types/erp";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "../components/Unauthorized";

export const PosPage: React.FC = () => {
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

  const [erpState, setErpState] = useState<ERPFullState>(() => loadERPState(activeSlug));
  const [offlineProducts, setOfflineProducts] = useState<InventoryItem[]>([]);
  const [offlineCustomers, setOfflineCustomers] = useState<Customer[]>([]);

  useEffect(() => {
    let mounted = true;
    loadCachedPosCatalog(activeSlug)
      .then(({ products, customers }) => {
        if (!mounted) return;
        setOfflineProducts(products);
        setOfflineCustomers(customers);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activeSlug]);

  const effectiveProducts =
    erpState.inventoryItems && erpState.inventoryItems.length > 0
      ? erpState.inventoryItems
      : offlineProducts;
  const effectiveCustomers =
    erpState.customers && erpState.customers.length > 0
      ? erpState.customers
      : offlineCustomers;

  const handleSaveInvoice = (invoice: Invoice) => {
    setErpState((prev) => {
      const next: ERPFullState = {
        ...prev,
        invoices: [invoice, ...(prev.invoices || [])],
      };
      saveERPState(next, activeSlug);
      return next;
    });
  };

  const { isAuthenticated, isLoadingPermissions, hasModuleAccess } = useAuth();

  if (isAuthenticated && isLoadingPermissions) {
    return (
      <div
        className="min-h-screen bg-[#0A192F] text-slate-100 flex flex-col items-center justify-center p-6"
        dir="rtl"
      >
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">
          جاري التحقق من صلاحيات نقطة البيع...
        </p>
      </div>
    );
  }

  if (isAuthenticated && !hasModuleAccess("pos")) {
    return (
      <Unauthorized
        moduleKey="pos"
        moduleName="نقطة البيع السريعة (POS)"
      />
    );
  }

  return (
    <div
      className="min-h-screen bg-[#0A192F] text-slate-100 p-3 sm:p-5"
      dir="rtl"
    >
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-black text-white">
                نقطة البيع السريعة (POS) — العمل المتصل والأوفلاين
              </h1>
              <p className="text-xs text-slate-400">
                منشأة: <span className="font-mono text-[#C9A227]">{activeSlug}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <OnlineStatusBadge tenantSlug={activeSlug} />
            <BackButton fallbackPath="/erp" label="العودة للنظام" />
          </div>
        </div>

        <SalesAndReturnsView
          invoices={erpState.invoices || []}
          customers={effectiveCustomers}
          accounts={erpState.accounts || []}
          cashVaults={erpState.cashVaults || []}
          bankAccounts={erpState.bankAccounts || []}
          inventoryItems={effectiveProducts}
          currencies={erpState.currencies || []}
          displayCurrency={
            erpState.selectedDisplayCurrency ||
            erpState.systemSettings?.baseCurrency ||
            "YER_SANAA"
          }
          onSaveInvoice={handleSaveInvoice}
          onPrintDocument={() => window.print()}
        />
      </div>
    </div>
  );
};

export default PosPage;
