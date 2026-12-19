import React, { useEffect, useMemo, useRef, useState } from "react";
import { ShoppingBag } from "lucide-react";
import { BackButton } from "../components/common/BackButton";
import { OnlineStatusBadge } from "../components/common/OnlineStatusBadge";
import { SalesAndReturnsView } from "../components/SalesAndReturnsView";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { ERPFullState, loadERPState, saveERPState } from "../services/erpStorage";
import { loadCachedPosCatalog } from "../services/offlinePosStorage";
import {
  getProducts,
  isServiceWorkerSupported,
  saveProducts,
} from "../utils/offlineStorage";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { supabase } from "../lib/supabaseClient";
import { Customer, InventoryItem, Invoice } from "../types/erp";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "../components/Unauthorized";

export const PosPage: React.FC = () => {
  const isOnline = useOnlineStatus();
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
  const [posNotice, setPosNotice] = useState<string | null>(null);
  const savedInvoiceKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    // تحقق آمن من دعم Service Worker دون تعطيل شاشة الكاشير
    isServiceWorkerSupported();
  }, []);

  useEffect(() => {
    let mounted = true;
    const syncProductsCatalog = async () => {
      try {
        const [{ products: cachedCatalogProducts, customers }, storedProducts] =
          await Promise.all([
            loadCachedPosCatalog(activeSlug),
            getProducts(activeSlug),
          ]);
        if (!mounted) return;
        setOfflineCustomers(customers);
        const initialProducts =
          storedProducts.length > 0 ? storedProducts : cachedCatalogProducts;
        if (initialProducts.length > 0) {
          setOfflineProducts(initialProducts);
        }

        if (isOnline) {
          const { data, error } = await supabase
            .from("inventory")
            .select("*")
            .eq("tenant_slug", activeSlug);

          if (!error && Array.isArray(data) && data.length > 0) {
            const mapped: InventoryItem[] = data.map((row: any) => {
              const costVal = Number(row.cost_price ?? row.purchase_price ?? 0) || 0;
              return {
                id: String(row.id),
                code: String(row.sku || row.code || row.id),
                sku: String(row.sku || row.code || ""),
                nameAr: String(row.name_ar || row.name || "صنف"),
                nameEn: String(row.name_en || row.name || ""),
                name: String(row.name || row.name_ar || "صنف"),
                category: String(row.category_name || row.category || "عام"),
                unit: String(row.unit || "حبة"),
                purchasePrice: costVal,
                costPrice: costVal,
                sellingPrice: Number(row.selling_price ?? row.sale_price ?? 0) || 0,
                quantityOnHand: Number(row.quantity ?? row.quantity_on_hand ?? 0) || 0,
                minStockThreshold: Number(row.min_stock_threshold ?? row.reorder_level ?? 5) || 5,
                currency: (row.currency || "YER_SANAA") as any,
                warehouseLocation: String(row.warehouse_location || "المستودع الرئيسي"),
                status: row.is_active === false ? "INACTIVE" : "ACTIVE",
              };
            });
            await saveProducts(mapped, activeSlug);
            if (mounted) {
              setOfflineProducts(mapped);
              setErpState((prev) => {
                const existing = prev.inventoryItems || [];
                if (existing.length === 0) return prev;
                const cloudMap = new Map(mapped.map((m) => [m.id, m]));
                let changed = false;
                const syncedItems = existing.map((it) => {
                  const cloudMatch = cloudMap.get(it.id);
                  if (cloudMatch && cloudMatch.quantityOnHand !== it.quantityOnHand) {
                    changed = true;
                    return { ...it, quantityOnHand: cloudMatch.quantityOnHand };
                  }
                  return it;
                });
                if (!changed) return prev;
                const next = { ...prev, inventoryItems: syncedItems };
                saveERPState(next, activeSlug);
                return next;
              });
            }
          } else if (
            erpState.inventoryItems &&
            erpState.inventoryItems.length > 0
          ) {
            await saveProducts(erpState.inventoryItems, activeSlug);
          }
        }
      } catch {
        // الحماية من الانهيار: الاعتماد على البيانات المحلية عند أي فشل
        try {
          const fallbackProducts = await getProducts(activeSlug);
          if (mounted && fallbackProducts.length > 0) {
            setOfflineProducts(fallbackProducts);
          }
        } catch {
          // ignore
        }
      }
    };

    void syncProductsCatalog();
    return () => {
      mounted = false;
    };
  }, [activeSlug, isOnline]);

  const effectiveProducts = isOnline
    ? offlineProducts.length > 0
      ? offlineProducts
      : erpState.inventoryItems || []
    : offlineProducts.length > 0
    ? offlineProducts
    : erpState.inventoryItems || [];
  const effectiveCustomers =
    erpState.customers && erpState.customers.length > 0
      ? erpState.customers
      : offlineCustomers;

  const handleSaveInvoice = (invoice: Invoice) => {
    if (
      !invoice.items ||
      invoice.items.length === 0 ||
      Number(invoice.totalAmount || invoice.grandTotal || 0) <= 0
    ) {
      return;
    }

    // منع تحديث المخزون أو تكرار الفاتورة محلياً لنفس المعرف أو الرقم خلال التكرار السريع
    const idKey = `id:${invoice.id}`;
    const numKey = invoice.invoiceNumber ? `num:${invoice.invoiceNumber}` : "";
    if (
      savedInvoiceKeysRef.current.has(idKey) ||
      (numKey && savedInvoiceKeysRef.current.has(numKey))
    ) {
      setPosNotice(`الفاتورة مسجلة مسبقاً${invoice.invoiceNumber ? ` (${invoice.invoiceNumber})` : ""}`);
      return;
    }

    const existsBeforeUpdate = (erpState.invoices || []).some(
      (inv) =>
        inv.id === invoice.id ||
        (invoice.invoiceNumber && inv.invoiceNumber === invoice.invoiceNumber)
    );
    if (existsBeforeUpdate) {
      savedInvoiceKeysRef.current.add(idKey);
      if (numKey) savedInvoiceKeysRef.current.add(numKey);
      setPosNotice(`الفاتورة مسجلة مسبقاً${invoice.invoiceNumber ? ` (${invoice.invoiceNumber})` : ""}`);
      return;
    }

    savedInvoiceKeysRef.current.add(idKey);
    if (numKey) savedInvoiceKeysRef.current.add(numKey);
    setPosNotice(null);

    const isSales = invoice.type === "SALES";
    const isSalesReturn = invoice.type === "SALES_RETURN";
    const isPurchase = invoice.type === "PURCHASE";
    const isPurchaseReturn = invoice.type === "PURCHASE_RETURN";

    const applyStockSign = (itemsList: InventoryItem[]): InventoryItem[] =>
      (itemsList || []).map((invItem) => {
        const matched = (invoice.items || []).find(
          (i) =>
            i.inventoryItemId === invItem.id ||
            (i.description && i.description.trim() === (invItem.nameAr || "").trim())
        );
        if (!matched) return invItem;
        const oldQty = Number(invItem.quantityOnHand || 0);
        const qty = Math.abs(Number(matched.baseUnitQuantity || matched.quantity) || 0);
        if (qty <= 0) return invItem;

        if (isSales || isPurchaseReturn) {
          return { ...invItem, quantityOnHand: Math.max(0, oldQty - Math.abs(qty)) };
        }
        if (isSalesReturn || isPurchase) {
          return { ...invItem, quantityOnHand: oldQty + Math.abs(qty) };
        }
        return invItem;
      });

    setErpState((prev) => {
      const existsInState = (prev.invoices || []).some(
        (inv) =>
          inv.id === invoice.id ||
          (invoice.invoiceNumber && inv.invoiceNumber === invoice.invoiceNumber)
      );
      if (existsInState) {
        return prev;
      }
      const next: ERPFullState = {
        ...prev,
        invoices: [invoice, ...(prev.invoices || [])],
        inventoryItems: applyStockSign(prev.inventoryItems || []),
      };
      saveERPState(next, activeSlug);
      return next;
    });
    setOfflineProducts((prev) => applyStockSign(prev));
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

        {posNotice && (
          <div className="bg-[#112240] border border-[#C9A227]/70 text-[#C9A227] rounded-xl px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2 shadow">
            <span>{posNotice}</span>
            <button
              type="button"
              onClick={() => setPosNotice(null)}
              className="text-slate-300 hover:text-white cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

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
