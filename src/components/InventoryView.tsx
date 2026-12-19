import React, { useState, useRef, useMemo, useEffect, useCallback } from "react";
import { BackButton } from "./common/BackButton";
import {
  Package, Upload, Download, AlertTriangle, AlertOctagon, History, Plus, Search, Filter, FileSpreadsheet, Printer, Edit, Trash2, TrendingUp, RotateCcw, CheckCircle2, XCircle, X, ArrowDownLeft, ArrowUpRight, Layers, Building, Tag, DollarSign, Barcode, HelpCircle, CheckSquare, Square, AlertCircle, Boxes, Eye, FileText, Scale, Repeat,
} from "lucide-react";
import {
  CurrencyCode, CurrencyInfo, InventoryItem, StockMovement, StockMovementType, JournalEntry, ItemUnitHierarchy,
} from "../types/erp";
import { convertCurrency, formatMoney, formatNumberOnly, getStorageKey } from "../services/erpStorage";
import { InventoryMovementsTab } from "./InventoryMovementsTab";
import { InventoryStocktakeTab } from "./InventoryStocktakeTab";
import { ColumnCustomizer, useColumnVisibility, ColumnDef } from "./ColumnCustomizer";
import { UnitHierarchyModal } from "./inventory/UnitHierarchyModal";
import { MultiUnitInventoryReportModal } from "./inventory/MultiUnitInventoryReportModal";
import { UnitsManagerModal } from "./inventory/UnitsManagerModal";
import { WarehousesTab } from "./inventory/WarehousesTab";
import { InventoryDocumentsPanel } from "./inventory/InventoryDocumentsPanel";
import { StockIssueNoteModal } from "./inventory/StockIssueNoteModal";
import { StockTransferNoteModal } from "./inventory/StockTransferNoteModal";
import { StockAdjustmentModal } from "./inventory/StockAdjustmentModal";
import { StockCountSessionModal } from "./inventory/StockCountSessionModal";
import { fetchInventory, createItem, updateItem, deleteItem, StockCategory, normalizeStockCategory } from "../services/inventoryService";
import { supabase } from "../lib/supabaseClient";
import { useActiveBranch } from "../hooks/useActiveBranch";

type InventoryItemWithCategory = InventoryItem & {
  stockCategory?: StockCategory;
  stock_category?: StockCategory;
};

const STOCK_CATEGORY_LABELS: Record<StockCategory, string> = {
  FRONT_STORE: "بضاعة الواجهة",
  CLEARANCE: "بضاعة التصفية",
  CONSIGNMENT: "بضاعة الأمانة",
};

const STOCK_CATEGORY_STYLES: Record<StockCategory, string> = {
  FRONT_STORE: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  CLEARANCE: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  CONSIGNMENT: "bg-sky-500/15 text-sky-300 border-sky-500/30",
};
import { TenantIsolationService } from "../services/tenantIsolationService";
import { downloadInventoryTemplate, parseInventoryImportFile } from "../services/excelTemplateService";
import { offlineFirstSync } from "../services/offlineFirstSupabaseSync";
import {
  formatHierarchySummary, formatHierarchyEquation, calculateStockInAllUnits,
} from "../utils/unitHierarchyUtils";
import { universalPrint } from "../utils/printHelper";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../services/fuePointsService";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";

interface InventoryViewProps {
  inventoryItems: InventoryItem[];
  stockMovements: StockMovement[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  onAddInventoryItem: (item: InventoryItem) => void;
  onUpdateInventoryItem: (item: InventoryItem) => void;
  onDeleteInventoryItem: (id: string) => void;
  onBulkDeleteInventoryItems?: (ids: string[]) => void;
  onClearAllInventoryItems?: (warehouse?: string) => void;
  onImportInventoryItems: (items: InventoryItem[]) => void;
  onAddStockMovement: (movement: StockMovement, updatedItemQty?: number) => void;
  onSaveJournalEntry?: (entry: JournalEntry) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  inventoryItems: rawInventoryItems = [], stockMovements: rawStockMovements = [], currencies = [], displayCurrency = "YER_SANAA",
  onAddInventoryItem, onUpdateInventoryItem, onDeleteInventoryItem, onBulkDeleteInventoryItems, onClearAllInventoryItems, onImportInventoryItems, onAddStockMovement, onSaveJournalEntry,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const { activeBranchId, refreshTick } = useActiveBranch();
  const [isInventoryBranchColumnMissing, setIsInventoryBranchColumnMissing] = useState(false);
  const propInventoryItems = useMemo(
    () => (Array.isArray(rawInventoryItems) ? rawInventoryItems.filter(Boolean) : []),
    [rawInventoryItems]
  );
  const rawFilteredMovements = Array.isArray(rawStockMovements) ? rawStockMovements.filter(Boolean) : [];
  const stockMovements = useMemo(() => {
    if (!activeBranchId || isInventoryBranchColumnMissing) return rawFilteredMovements;
    return rawFilteredMovements.filter((mv: any) => !mv?.branchId || mv.branchId === activeBranchId);
  }, [rawFilteredMovements, activeBranchId, isInventoryBranchColumnMissing]);

  const [activeTab, setActiveTab] = useState<"ITEMS" | "MOVEMENTS" | "STOCKTAKE" | "WAREHOUSES" | "DOCUMENTS">("ITEMS");
  
  const INVENTORY_COLUMNS: ColumnDef[] = [
    { id: "code", label: "كود الصنف / SKU", locked: true },
    { id: "nameAr", label: "بيانات الصنف والباركود" },
    { id: "category", label: "الفئة والمستودع" },
    { id: "quantity", label: "الكمية المتوفرة / الحد الأدنى" },
    { id: "status", label: "حالة المخزون" },
    { id: "costPrice", label: "سعر التكلفة" },
    { id: "sellingPrice", label: "سعر البيع / الهامش" },
    { id: "salesReturns", label: "المبيعات / المرتجعات" },
    { id: "isPublished", label: "النشر في المتجر" },
    { id: "actions", label: "الإجراءات", locked: true },
  ];
  const { visibleColumns, updateVisibility, isVisible } = useColumnVisibility("inventory_items", INVENTORY_COLUMNS);

  const [searchTerm, setSearchTerm] = useState("");
  const [publishedStatusMap, setPublishedStatusMap] = useState<Record<string, boolean>>({});
  const [cloudInventoryItems, setCloudInventoryItems] = useState<InventoryItem[]>([]);
  const [deletedItemIds, setDeletedItemIds] = useState<string[]>([]);
  const [isSavingItem, setIsSavingItem] = useState(false);
  const [itemModalError, setItemModalError] = useState<string | null>(null);

  const resolveActiveSlug = useCallback((): string => {
    const raw =
      (typeof window !== "undefined" &&
        (localStorage.getItem("medo_active_tenant_slug") ||
          localStorage.getItem("active_tenant"))) ||
      TenantIsolationService.resolveActiveTenant() ||
      "medo-tech";
    return String(raw).trim().toLowerCase() || "medo-tech";
  }, []);

  const syncLocalBackup = useCallback(
    (itemsList: InventoryItem[], slugOverride?: string) => {
      if (typeof window === "undefined") return;
      try {
        const slug = slugOverride || resolveActiveSlug();
        localStorage.setItem(getStorageKey("INVENTORY_ITEMS", slug), JSON.stringify(itemsList));
      } catch {
        // Ignore storage quota issues safely
      }
    },
    [resolveActiveSlug]
  );

  const propInventoryItemsRef = useRef<InventoryItem[]>(propInventoryItems);
  propInventoryItemsRef.current = propInventoryItems;
  const onImportRef = useRef(onImportInventoryItems);
  onImportRef.current = onImportInventoryItems;

  // دمج أصناف السحابة (Supabase) مع أصناف الحالة المحلية بحيث لا تختفي الأصناف عند التحديث (F5)
  const inventoryItems = useMemo(() => {
    const deletedSet = new Set(deletedItemIds);
    const mergedMap = new Map<string, InventoryItem>();

    propInventoryItems.forEach((item) => {
      if (!item || !item.id || deletedSet.has(item.id)) return;
      const itemBranchId = (item as any).branchId || (item as any).branch_id;
      if (activeBranchId && !isInventoryBranchColumnMissing && itemBranchId && itemBranchId !== activeBranchId) {
        return;
      }
      mergedMap.set(item.id, item);
    });

    cloudInventoryItems.forEach((cloudItem) => {
      if (!cloudItem || !cloudItem.id || deletedSet.has(cloudItem.id)) return;
      const cloudBranchId = (cloudItem as any).branchId || (cloudItem as any).branch_id;
      if (activeBranchId && !isInventoryBranchColumnMissing && cloudBranchId && cloudBranchId !== activeBranchId) {
        return;
      }
      const existing = mergedMap.get(cloudItem.id);
      mergedMap.set(cloudItem.id, existing ? { ...existing, ...cloudItem } : cloudItem);
    });

    return Array.from(mergedMap.values());
  }, [propInventoryItems, cloudInventoryItems, deletedItemIds, activeBranchId, isInventoryBranchColumnMissing]);

  const loadInventory = useCallback(async () => {
    const activeSlug = resolveActiveSlug();
    try {
      let rawRows: any[] | null = null;
      if (activeBranchId && !isInventoryBranchColumnMissing && (typeof navigator === "undefined" || navigator.onLine !== false)) {
        try {
          const { data: branchRows, error: branchErr } = await supabase
            .from("inventory")
            .select("*")
            .eq("tenant_slug", activeSlug)
            .eq("branch_id", activeBranchId)
            .order("name", { ascending: true });

          if (branchErr) {
            const errText = `${branchErr.code || ""} ${branchErr.message || ""}`;
            if (/42703|PGRST204|column|schema cache/i.test(errText)) {
              console.warn("[InventoryView] branch_id column not found on inventory, disabling branch filter:", branchErr.message);
              setIsInventoryBranchColumnMissing(true);
            } else {
              console.warn("[InventoryView] branch inventory fetch warning:", branchErr.message);
            }
          } else {
            rawRows = Array.isArray(branchRows) ? branchRows : [];
          }
        } catch (branchFetchErr) {
          console.warn("[InventoryView] Supabase branch inventory fallback:", branchFetchErr);
        }
      }

      if (rawRows === null) {
        const res = await fetchInventory(activeSlug);
        rawRows = res.data && Array.isArray(res.data) ? res.data : [];
      }

      if (Array.isArray(rawRows)) {
        const nextPubMap: Record<string, boolean> = {};
        const fetched: InventoryItem[] = rawRows.map((item: any) => {
          const id = String(
            item.id ||
              (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
                ? crypto.randomUUID()
                : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
                    const r = (Math.random() * 16) | 0;
                    const v = c === "x" ? r : (r & 0x3) | 0x8;
                    return v.toString(16);
                  }))
          );
          const isPub = Boolean(item.is_published);
          nextPubMap[id] = isPub;
          return {
            id,
            code: item.sku || item.code || "SKU-0000",
            sku: item.sku || item.code || "SKU-0000",
            nameAr: item.name || item.nameAr || "صنف مخزون",
            category: item.category_name || item.category || "عام",
            unit: item.unit || "حبة",
            quantityOnHand: Number(item.quantity ?? item.quantityOnHand ?? 0),
            minStockThreshold: Number(item.minStockThreshold ?? 5),
            costPrice: Number(item.cost_price ?? item.costPrice ?? 0),
            sellingPrice: Number(item.selling_price ?? item.sellingPrice ?? 0),
            currency: displayCurrency || "YER_SANAA",
            warehouseLocation: item.warehouseLocation || "المستودع الرئيسي",
            branchId: item.branch_id || item.branchId || undefined,
            isPublished: isPub,
            stockCategory: normalizeStockCategory(item.stock_category ?? item.stockCategory),
          } as InventoryItemWithCategory;
        });

        setPublishedStatusMap((prev) => ({ ...prev, ...nextPubMap }));
        setCloudInventoryItems(fetched);

        const currentProps = propInventoryItemsRef.current;
        // تحديث النسخة الاحتياطية في localStorage ببيانات السحابة المدمجة مع أي أصناف محلية غير متزامنة
        const cloudIds = new Set(fetched.map((fi) => fi.id));
        const localOnly = currentProps.filter((li) => li && li.id && !cloudIds.has(li.id));
        syncLocalBackup([...fetched, ...localOnly], activeSlug);

        // مزامنة الأصناف الجديدة دفعة واحدة مع الحالة الأب لتفادي فقدان الأصناف أثناء الحلقات
        const existingIds = new Set(currentProps.map((i) => i.id));
        const existingCodes = new Set(currentProps.map((i) => i.code));
        const newToMerge = fetched.filter(
          (fi) => !existingIds.has(fi.id) && !existingCodes.has(fi.code)
        );
        if (newToMerge.length > 0) {
          onImportRef.current(newToMerge);
        }
      }
    } catch (err) {
      console.warn("Supabase inventory fetch fallback:", err);
      setCloudInventoryItems([]);
    }
  }, [resolveActiveSlug, displayCurrency, syncLocalBackup, activeBranchId, isInventoryBranchColumnMissing]);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory, refreshTick]);

  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedWarehouse, setSelectedWarehouse] = useState<string>("ALL");
  const [stockStatusFilter, setStockStatusFilter] = useState<"ALL" | "OUT_OF_STOCK" | "LOW_STOCK" | "WITH_RETURNS">("ALL");
  const [stockCategoryFilter, setStockCategoryFilter] = useState<"ALL" | StockCategory>("ALL");

  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [itemToDelete, setItemToDelete] = useState<InventoryItem | null>(null);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [clearScope, setClearScope] = useState<"SELECTED" | "ZERO_STOCK" | "WAREHOUSE" | "ALL">("SELECTED");
  const [clearConfirmText, setClearConfirmText] = useState("");
  const [clearTargetWarehouse, setClearTargetWarehouse] = useState<string>("ALL");

  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importPreviewData, setImportPreviewData] = useState<InventoryItem[]>([]);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedMovementItem, setSelectedMovementItem] = useState<InventoryItem | null>(null);
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [isNewMovementModalOpen, setIsNewMovementModalOpen] = useState(false);

  const [isUnitHierarchyModalOpen, setIsUnitHierarchyModalOpen] = useState(false);
  const [isUnitsManagerOpen, setIsUnitsManagerOpen] = useState(false);
  const [isMultiUnitReportOpen, setIsMultiUnitReportOpen] = useState(false);
  const [activePreviewHierarchyItem, setActivePreviewHierarchyItem] = useState<InventoryItem | null>(null);
  const [isIssueNoteOpen, setIsIssueNoteOpen] = useState(false);
  const [isTransferNoteOpen, setIsTransferNoteOpen] = useState(false);
  const [isStockAdjustmentOpen, setIsStockAdjustmentOpen] = useState(false);
  const [isCountSessionOpen, setIsCountSessionOpen] = useState(false);
  const [toastNotice, setToastNotice] = useState<{ type: "SUCCESS" | "ERROR"; text: string } | null>(null);

  const notifyUser = (type: "SUCCESS" | "ERROR", text: string) => {
    setToastNotice({ type, text });
    setTimeout(() => setToastNotice(null), 4500);
  };

  const handleDocumentItemUpdated = useCallback(
    (updatedItem: InventoryItem) => {
      onUpdateInventoryItem(updatedItem);
      setCloudInventoryItems((prev) => {
        const exists = prev.some((i) => i.id === updatedItem.id);
        return exists
          ? prev.map((i) => (i.id === updatedItem.id ? updatedItem : i))
          : [updatedItem, ...prev];
      });
      syncLocalBackup(
        inventoryItems.map((i) => (i.id === updatedItem.id ? updatedItem : i)),
        resolveActiveSlug()
      );
    },
    [inventoryItems, onUpdateInventoryItem, resolveActiveSlug, syncLocalBackup]
  );

  const handleDocumentItemAdded = useCallback(
    (newItem: InventoryItem) => {
      onAddInventoryItem(newItem);
      setCloudInventoryItems((prev) => [newItem, ...prev.filter((i) => i.id !== newItem.id)]);
      syncLocalBackup([newItem, ...inventoryItems], resolveActiveSlug());
    },
    [inventoryItems, onAddInventoryItem, resolveActiveSlug, syncLocalBackup]
  );

  const [itemFormData, setItemFormData] = useState<Partial<InventoryItemWithCategory> & { isPublished?: boolean }>({
    code: "", nameAr: "", category: "أجهزة طاقة شمسية", unit: "قطعة", quantityOnHand: 10, minStockThreshold: 5,
    costPrice: 1000, sellingPrice: 1500, currency: displayCurrency, warehouseLocation: "المستودع الرئيسي", barcode: "", description: "", isPublished: false, stockCategory: "FRONT_STORE",
  });

  const [movementFormData, setMovementFormData] = useState<{ type: StockMovementType; quantity: number; unitPrice: number; referenceNumber: string; notes: string; }>({
    type: "PURCHASE", quantity: 1, unitPrice: 0, referenceNumber: `DOC-${Date.now().toString().slice(-6)}`, notes: "",
  });

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 30;

  const categories = useMemo(() => Array.from(new Set(inventoryItems.map((item) => (item?.category || "عمومي").trim()))).filter(Boolean), [inventoryItems]);
  const warehouses = useMemo(() => Array.from(new Set(inventoryItems.map((item) => (item?.warehouseLocation || "المستودع الرئيسي").trim()))).filter(Boolean), [inventoryItems]);

  const outOfStockItems = useMemo(() => inventoryItems.filter((item) => (item?.quantityOnHand ?? 0) <= 0), [inventoryItems]);
  const lowStockItems = useMemo(() => inventoryItems.filter((item) => (item?.quantityOnHand ?? 0) > 0 && (item?.quantityOnHand ?? 0) <= (item?.minStockThreshold ?? 5)), [inventoryItems]);
  const returnedItems = useMemo(() => inventoryItems.filter((item) => (item?.totalReturnsQty || 0) > 0), [inventoryItems]);
  const zeroStockItems = useMemo(() => inventoryItems.filter((item) => (item?.quantityOnHand ?? 0) <= 0), [inventoryItems]);

  const filteredItems = useMemo(() => {
    const searchLower = (searchTerm || "").trim().toLowerCase();
    return inventoryItems.filter((item) => {
      if (!item) return false;
      const name = (item.nameAr || "").toLowerCase();
      const code = (item.code || "").toLowerCase();
      const barcode = (item.barcode || "").toLowerCase();
      const matchesSearch = !searchLower || name.includes(searchLower) || code.includes(searchLower) || barcode.includes(searchLower);
      const itemCat = item.category || "عمومي";
      const itemWh = item.warehouseLocation || "المستودع الرئيسي";
      const matchesCategory = selectedCategory === "ALL" || itemCat === selectedCategory;
      const matchesWarehouse = selectedWarehouse === "ALL" || itemWh === selectedWarehouse;
      const itemStockCat = normalizeStockCategory((item as InventoryItemWithCategory).stockCategory ?? (item as InventoryItemWithCategory).stock_category);
      const matchesStockCategory = stockCategoryFilter === "ALL" || itemStockCat === stockCategoryFilter;
      const qty = item.quantityOnHand ?? 0;
      const minThreshold = item.minStockThreshold ?? 0;
      let matchesStatus = true;
      if (stockStatusFilter === "OUT_OF_STOCK") matchesStatus = qty <= 0;
      else if (stockStatusFilter === "LOW_STOCK") matchesStatus = qty > 0 && qty <= minThreshold;
      else if (stockStatusFilter === "WITH_RETURNS") matchesStatus = (item.totalReturnsQty || 0) > 0;
      return matchesSearch && matchesCategory && matchesWarehouse && matchesStockCategory && matchesStatus;
    });
  }, [inventoryItems, searchTerm, selectedCategory, selectedWarehouse, stockCategoryFilter, stockStatusFilter]);

  const totalPages = Math.ceil(filteredItems.length / pageSize) || 1;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  useMemo(() => { setCurrentPage(1); }, [searchTerm, selectedCategory, selectedWarehouse, stockCategoryFilter, stockStatusFilter]);

  const handleConfirmSingleDelete = async () => {
    if (!itemToDelete) return;
    const activeSlug = resolveActiveSlug();
    const targetId = itemToDelete.id;
    onDeleteInventoryItem(targetId);
    setDeletedItemIds((prev) => [...prev, targetId]);
    setCloudInventoryItems((prev) => prev.filter((i) => i.id !== targetId));
    syncLocalBackup(inventoryItems.filter((i) => i.id !== targetId), activeSlug);
    setSelectedItemIds((prev) => prev.filter((id) => id !== targetId));
    setItemToDelete(null);
    await deleteItem(targetId, activeSlug);
  };

  const handleExecuteClearItems = () => {
    const activeSlug = resolveActiveSlug();
    let idsToRemove: string[] = [];
    if (clearScope === "SELECTED") {
      if (selectedItemIds.length === 0) return;
      idsToRemove = [...selectedItemIds];
      if (onBulkDeleteInventoryItems) onBulkDeleteInventoryItems(selectedItemIds);
      else selectedItemIds.forEach((id) => onDeleteInventoryItem(id));
      setSelectedItemIds([]); setIsClearModalOpen(false);
    } else if (clearScope === "ZERO_STOCK") {
      const zeroIds = zeroStockItems.map((it) => it.id);
      if (zeroIds.length === 0) { setIsClearModalOpen(false); return; }
      idsToRemove = [...zeroIds];
      if (onBulkDeleteInventoryItems) onBulkDeleteInventoryItems(zeroIds);
      else zeroIds.forEach((id) => onDeleteInventoryItem(id));
      setSelectedItemIds((prev) => prev.filter((id) => !zeroIds.includes(id))); setIsClearModalOpen(false);
    } else if (clearScope === "WAREHOUSE") {
      const targetWh = clearTargetWarehouse !== "ALL" ? clearTargetWarehouse : selectedWarehouse !== "ALL" ? selectedWarehouse : warehouses[0] || "المستودع الرئيسي";
      if (!targetWh || targetWh === "ALL") { notifyUser("ERROR", "يرجى اختيار المستودع المراد مسح أصنافه"); return; }
      idsToRemove = inventoryItems.filter((it) => (it.warehouseLocation || "المستودع الرئيسي") === targetWh).map((it) => it.id);
      if (onClearAllInventoryItems) onClearAllInventoryItems(targetWh);
      else idsToRemove.forEach((id) => onDeleteInventoryItem(id));
      setSelectedItemIds([]); setIsClearModalOpen(false);
    } else if (clearScope === "ALL") {
      if (clearConfirmText.trim() !== "تأكيد" && clearConfirmText.trim() !== "مسح") { notifyUser("ERROR", "يرجى كتابة كلمة 'تأكيد' أو 'مسح' للمتابعة في تصفير سجل المخزون بالكامل"); return; }
      idsToRemove = inventoryItems.map((it) => it.id);
      if (onClearAllInventoryItems) onClearAllInventoryItems("ALL");
      else inventoryItems.forEach((it) => onDeleteInventoryItem(it.id));
      setSelectedItemIds([]); setClearConfirmText(""); setIsClearModalOpen(false);
    }
    if (idsToRemove.length > 0) {
      const removeSet = new Set(idsToRemove);
      setDeletedItemIds((prev) => Array.from(new Set([...prev, ...idsToRemove])));
      setCloudInventoryItems((prev) => prev.filter((i) => !removeSet.has(i.id)));
      syncLocalBackup(inventoryItems.filter((i) => !removeSet.has(i.id)), activeSlug);
      void Promise.all(idsToRemove.map((id) => deleteItem(id, activeSlug)));
    }
  };

  const totalInventoryCostValue = inventoryItems.reduce((acc, item) => {
    if (!item) return acc;
    const cost = Number(item.costPrice || 0); const qty = Number(item.quantityOnHand || 0); const itemCurr = item.currency || displayCurrency || "YER_SANAA";
    try { const costInDisplay = convertCurrency(cost * qty, itemCurr, displayCurrency, currencies); return acc + (isNaN(costInDisplay) ? 0 : costInDisplay); } catch { return acc + (cost * qty); }
  }, 0);

  const totalInventorySalesValue = inventoryItems.reduce((acc, item) => {
    if (!item) return acc;
    const sell = Number(item.sellingPrice || 0); const qty = Number(item.quantityOnHand || 0); const itemCurr = item.currency || displayCurrency || "YER_SANAA";
    try { const salesInDisplay = convertCurrency(sell * qty, itemCurr, displayCurrency, currencies); return acc + (isNaN(salesInDisplay) ? 0 : salesInDisplay); } catch { return acc + (sell * qty); }
  }, 0);

  const totalReturnQuantity = inventoryItems.reduce((acc, item) => acc + (Number(item?.totalReturnsQty) || 0), 0);

  const handleOpenAddItem = () => {
    setEditingItem(null);
    const nextSku = `INV-${1000 + inventoryItems.length + 1}`;
    setItemFormData({ code: nextSku, nameAr: "", category: categories[0] || "عمومي", unit: "قطعة", quantityOnHand: 10, minStockThreshold: 5, costPrice: 100, sellingPrice: 140, currency: displayCurrency, warehouseLocation: "مستودع صنعاء المركز", totalSalesQty: 0, totalReturnsQty: 0, barcode: `${Math.floor(100000000000 + Math.random() * 900000000000)}`, description: "", isPublished: false, stockCategory: "FRONT_STORE" });
    setIsItemModalOpen(true);
  };

  const handleOpenEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    const withCat = item as InventoryItemWithCategory;
    setItemFormData({
      ...withCat,
      isPublished: Boolean((item as any).isPublished ?? publishedStatusMap[item.id] ?? false),
      stockCategory: normalizeStockCategory(withCat.stockCategory ?? withCat.stock_category),
    });
    setIsItemModalOpen(true);
  };

  const handleTogglePublishItem = async (item: InventoryItem) => {
    const activeSlug = resolveActiveSlug();
    const currentState = Boolean((item as any).isPublished ?? publishedStatusMap[item.id] ?? false);
    const nextState = !currentState;
    const updatedItem = { ...item, isPublished: nextState } as InventoryItem;
    const isOnline = typeof navigator === "undefined" || navigator.onLine !== false;

    if (isOnline) {
      const res = await createItem({
        ...updatedItem,
        tenant_slug: activeSlug,
        ...(activeBranchId ? { branch_id: activeBranchId, branchId: activeBranchId } : {}),
        is_published: nextState,
      });

      if (res.error) {
        console.error("خطأ الحفظ (handleTogglePublish):", res.error);
        notifyUser("ERROR", `فشل الحفظ: ${res.error.message || "تعذر تحديث حالة النشر في قاعدة البيانات"}`);
        return;
      }
      if (activeBranchId && !isInventoryBranchColumnMissing) {
        try {
          const { error: branchUpdErr } = await supabase
            .from("inventory")
            .update({ branch_id: activeBranchId, tenant_slug: activeSlug })
            .eq("id", updatedItem.id)
            .eq("tenant_slug", activeSlug);
          if (branchUpdErr && /42703|PGRST204|column|schema cache/i.test(String(branchUpdErr.code || branchUpdErr.message || ""))) {
            setIsInventoryBranchColumnMissing(true);
            console.warn("[InventoryView] branch_id column not found on inventory update:", branchUpdErr.message);
          }
        } catch {}
      }
    } else {
      void offlineFirstSync.enqueueAndSyncRecord(
        "inventory",
        "UPDATE",
        {
          id: updatedItem.id,
          tenant_slug: activeSlug,
          ...(activeBranchId ? { branch_id: activeBranchId } : {}),
          name: updatedItem.nameAr,
          sku: updatedItem.code,
          unit: updatedItem.unit,
          selling_price: updatedItem.sellingPrice,
          cost_price: updatedItem.costPrice,
          quantity: updatedItem.quantityOnHand,
          is_published: nextState,
          category_name: updatedItem.category,
        },
        activeSlug
      );
    }

    setPublishedStatusMap((prev) => ({ ...prev, [item.id]: nextState }));
    setCloudInventoryItems((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      return exists ? prev.map((i) => (i.id === item.id ? updatedItem : i)) : [updatedItem, ...prev];
    });
    onUpdateInventoryItem(updatedItem);
    syncLocalBackup(
      inventoryItems.map((i) => (i.id === item.id ? updatedItem : i)),
      activeSlug
    );

    notifyUser(
      "SUCCESS",
      nextState
        ? `✅ تم نشر "${item.nameAr}" في المتجر الإلكتروني`
        : `تم إلغاء نشر "${item.nameAr}" من المتجر الإلكتروني`
    );
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setItemModalError(null);
    if (!itemFormData.nameAr?.trim() || !itemFormData.code?.trim()) {
      const msg = "يرجى إدخال كود واسم الصنف";
      setItemModalError(msg);
      notifyUser("ERROR", msg);
      return;
    }
    const activeSlug = resolveActiveSlug();
    const isPublishedFlag = Boolean(itemFormData.isPublished);
    const stockCategoryValue = normalizeStockCategory(itemFormData.stockCategory ?? itemFormData.stock_category);
    const isOnline = typeof navigator === "undefined" || navigator.onLine !== false;
    setIsSavingItem(true);

    try {
      if (editingItem) {
        const updated = {
          ...editingItem,
          ...(itemFormData as InventoryItem),
          ...(activeBranchId ? { branchId: activeBranchId } : {}),
          isPublished: isPublishedFlag,
          stockCategory: stockCategoryValue,
        } as InventoryItemWithCategory;

        if (isOnline) {
          const res = await createItem({
            ...updated,
            id:
              typeof updated.id === "string" &&
              /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(updated.id.trim())
                ? updated.id.trim()
                : undefined,
            tenant_slug: activeSlug,
            ...(activeBranchId ? { branch_id: activeBranchId } : {}),
            is_published: isPublishedFlag,
            stock_category: stockCategoryValue,
          });

          if (res.error) {
            console.error("خطأ الحفظ (handleSaveItem edit):", res.error);
            const msg = `فشل الحفظ: ${res.error.message || "تعذر تحديث بيانات الصنف في قاعدة البيانات"}`;
            setItemModalError(msg);
            notifyUser("ERROR", msg);
            return;
          }

          if (activeBranchId && !isInventoryBranchColumnMissing) {
            try {
              const { error: branchUpdErr } = await supabase
                .from("inventory")
                .update({ branch_id: activeBranchId, tenant_slug: activeSlug })
                .eq("id", updated.id)
                .eq("tenant_slug", activeSlug);
              if (branchUpdErr && /42703|PGRST204|column|schema cache/i.test(String(branchUpdErr.code || branchUpdErr.message || ""))) {
                setIsInventoryBranchColumnMissing(true);
                console.warn("[InventoryView] branch_id column not found on inventory edit:", branchUpdErr.message);
              }
            } catch {}
          }
        } else {
          void offlineFirstSync.enqueueAndSyncRecord(
            "inventory",
            "UPDATE",
            {
              id: updated.id,
              tenant_slug: activeSlug,
              ...(activeBranchId ? { branch_id: activeBranchId } : {}),
              name: updated.nameAr,
              sku: updated.code,
              unit: updated.unit,
              selling_price: updated.sellingPrice,
              cost_price: updated.costPrice,
              quantity: updated.quantityOnHand,
              is_published: isPublishedFlag,
              category_name: updated.category,
            },
            activeSlug
          );
        }

        setPublishedStatusMap((prev) => ({ ...prev, [updated.id]: isPublishedFlag }));
        setCloudInventoryItems((prev) => {
          const exists = prev.some((i) => i.id === updated.id);
          return exists ? prev.map((i) => (i.id === updated.id ? updated : i)) : [updated, ...prev];
        });
        onUpdateInventoryItem(updated);
        syncLocalBackup(
          inventoryItems.map((i) => (i.id === updated.id ? updated : i)),
          activeSlug
        );
        notifyUser(
          "SUCCESS",
          isOnline
            ? `✅ تم حفظ وتحديث بيانات الصنف في السحابة: ${updated.nameAr}`
            : `✅ تم حفظ تعديلات الصنف (${updated.nameAr}) محلياً للمزامنة عند عودة الاتصال`
        );
      } else {
        const canDeduct = await deductPoints(activeSlug, FUE_POINTS_COST.ADD_ITEM, "إضافة صنف");
        if (!canDeduct) {
          setItemModalError(INSUFFICIENT_POINTS_MESSAGE);
          notifyUser("ERROR", INSUFFICIENT_POINTS_MESSAGE);
          return;
        }

        const newItemId =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
                const r = (Math.random() * 16) | 0;
                const v = c === "x" ? r : (r & 0x3) | 0x8;
                return v.toString(16);
              });

        const newItem = {
          id: newItemId, code: itemFormData.code.trim(), nameAr: itemFormData.nameAr.trim(), nameEn: itemFormData.nameEn || "",
          category: itemFormData.category || "عام", unit: itemFormData.unit || "حبة", quantityOnHand: Number(itemFormData.quantityOnHand || 0),
          minStockThreshold: Number(itemFormData.minStockThreshold || 0), costPrice: Number(itemFormData.costPrice || 0),
          sellingPrice: Number(itemFormData.sellingPrice || 0), currency: itemFormData.currency || displayCurrency,
          warehouseLocation: itemFormData.warehouseLocation || "المستودع الرئيسي",
          ...(activeBranchId ? { branchId: activeBranchId } : {}),
          totalSalesQty: 0, totalReturnsQty: 0,
          barcode: itemFormData.barcode || "", description: itemFormData.description || "", createdAt: new Date().toISOString().slice(0, 10), unitHierarchy: itemFormData.unitHierarchy,
          isPublished: isPublishedFlag,
          stockCategory: stockCategoryValue,
        } as InventoryItemWithCategory;

        if (isOnline) {
          const res = await createItem({
            ...newItem,
            tenant_slug: activeSlug,
            ...(activeBranchId ? { branch_id: activeBranchId } : {}),
            is_published: isPublishedFlag,
            stock_category: stockCategoryValue,
          });
          if (res.error) {
            console.error("خطأ الحفظ (handleSaveItem create):", res.error);
            const msg = `فشل الحفظ: ${res.error.message || "تعذر حفظ الصنف في قاعدة البيانات"}`;
            setItemModalError(msg);
            notifyUser("ERROR", msg);
            return;
          }
          if (res.data?.id) {
            newItem.id = String(res.data.id);
          }
          if (activeBranchId && !isInventoryBranchColumnMissing) {
            try {
              const { error: branchUpdErr } = await supabase
                .from("inventory")
                .update({ branch_id: activeBranchId, tenant_slug: activeSlug })
                .eq("id", res.data?.id || newItem.id)
                .eq("tenant_slug", activeSlug);
              if (branchUpdErr && /42703|PGRST204|column|schema cache/i.test(String(branchUpdErr.code || branchUpdErr.message || ""))) {
                setIsInventoryBranchColumnMissing(true);
                console.warn("[InventoryView] branch_id column not found on inventory create:", branchUpdErr.message);
              }
            } catch {}
          }
        } else {
          void offlineFirstSync.enqueueAndSyncRecord(
            "inventory",
            "INSERT",
            {
              id: newItem.id,
              tenant_slug: activeSlug,
              ...(activeBranchId ? { branch_id: activeBranchId } : {}),
              name: newItem.nameAr,
              sku: newItem.code,
              unit: newItem.unit,
              selling_price: newItem.sellingPrice,
              cost_price: newItem.costPrice,
              quantity: newItem.quantityOnHand,
              is_published: isPublishedFlag,
              category_name: newItem.category,
            },
            activeSlug
          );
        }

        setPublishedStatusMap((prev) => ({ ...prev, [newItem.id]: isPublishedFlag }));
        setCloudInventoryItems((prev) => [newItem, ...prev]);
        onAddInventoryItem(newItem);
        syncLocalBackup([newItem, ...inventoryItems], activeSlug);

        notifyUser(
          "SUCCESS",
          isOnline
            ? `✅ تم حفظ الصنف (${newItem.nameAr}) في قاعدة البيانات السحابية بنجاح`
            : `✅ تم حفظ الصنف (${newItem.nameAr}) محلياً وجدولة مزامنته السحابية`
        );
      }
      setIsItemModalOpen(false);
      setItemModalError(null);
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (handleSaveItem):", err);
      const msg = `فشل الحفظ: ${err?.message || "خطأ في الاتصال بقاعدة البيانات"}`;
      setItemModalError(msg);
      notifyUser("ERROR", msg);
    } finally {
      setIsSavingItem(false);
    }
  };

  const handleDownloadCsvTemplate = () => {
    downloadInventoryTemplate("xlsx");
    notifyUser("SUCCESS", "✅ تم تحميل قالب استيراد الأصناف (Excel) بنجاح.");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    try {
      const { items, errors } = await parseInventoryImportFile(file, displayCurrency);
      if (items.length === 0 && errors.length === 0) {
        notifyUser("ERROR", "الملف فارغ أو لا يحتوي على بيانات أسطر أصناف صالحة.");
        return;
      }
      setImportPreviewData(items);
      setImportErrors(errors);
      setIsImportModalOpen(true);
    } catch (err) {
      console.error("Import Read Error", err);
      notifyUser("ERROR", "فشل قراءة الملف، تأكد من أنه بصيغة Excel (.xlsx) أو CSV صالحة.");
    } finally {
      e.target.value = "";
    }
  };

  const handleConfirmImport = async () => {
    if (importPreviewData.length === 0) return;
    const activeSlug = resolveActiveSlug();
    const toImport = [...importPreviewData];

    const results = await Promise.all(
      toImport.map((item) =>
        createItem({ ...item, tenant_slug: activeSlug, is_published: Boolean((item as any).isPublished) })
      )
    );
    const failedResults = results.filter((r) => r.error);
    if (failedResults.length > 0) {
      console.error("خطأ الحفظ (استيراد الأصناف):", failedResults[0].error);
      notifyUser(
        "ERROR",
        `فشل الحفظ لـ ${failedResults.length} صنف: ${failedResults[0].error?.message || "تعذر الحفظ في قاعدة البيانات"}`
      );
      return;
    }

    onImportInventoryItems(toImport);
    setCloudInventoryItems((prev) => [...toImport, ...prev]);
    syncLocalBackup([...toImport, ...inventoryItems], activeSlug);
    setIsImportModalOpen(false);
    const count = toImport.length;
    setImportPreviewData([]);
    notifyUser("SUCCESS", `✅ تم استيراد وحفظ ${count} صنف في قاعدة البيانات السحابية!`);
  };

  const handleOpenMovementModal = (item: InventoryItem) => { setSelectedMovementItem(item); setIsMovementModalOpen(true); };
  const handleOpenNewMovementForm = () => {
    if (!selectedMovementItem) return;
    setMovementFormData({ type: "PURCHASE", quantity: 1, unitPrice: selectedMovementItem.costPrice, referenceNumber: `SM-${Date.now().toString().slice(-6)}`, notes: "" });
    setIsNewMovementModalOpen(true);
  };

  const handleSaveStockMovement = (e: React.FormEvent) => {
    e.preventDefault(); if (!selectedMovementItem) return;
    const rawQty = Number(movementFormData.quantity || 0); if (rawQty <= 0) { notifyUser("ERROR", "يرجى إدخال كمية صحيحة أكبر من صفر"); return; }
    const qty = Math.abs(rawQty);
    let newQty = Number(selectedMovementItem.quantityOnHand || 0); let returnsAdd = selectedMovementItem.totalReturnsQty || 0; let salesAdd = selectedMovementItem.totalSalesQty || 0;
    if (movementFormData.type === "PURCHASE" || movementFormData.type === "ADJUSTMENT_ADD") newQty += qty;
    else if (movementFormData.type === "SALES" || movementFormData.type === "ADJUSTMENT_SUB") { newQty = Math.max(0, newQty - qty); if (movementFormData.type === "SALES") salesAdd += qty; }
    else if (movementFormData.type === "RETURN_CUSTOMER") { newQty += qty; returnsAdd += qty; }
    else if (movementFormData.type === "RETURN_VENDOR") { newQty = Math.max(0, newQty - qty); returnsAdd += qty; }
    const newMovement: StockMovement = {
      id:
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              const v = c === "x" ? r : (r & 0x3) | 0x8;
              return v.toString(16);
            }),
      itemId: selectedMovementItem.id, itemCode: selectedMovementItem.code, itemNameAr: selectedMovementItem.nameAr,
      type: movementFormData.type, quantity: qty, unitPrice: Number(movementFormData.unitPrice || 0), totalAmount: qty * Number(movementFormData.unitPrice || 0),
      date: new Date().toISOString().slice(0, 10), referenceNumber: movementFormData.referenceNumber, notes: movementFormData.notes || "حركة ترحيل مخزني", createdBy: "المحاسب الحالي",
    };
    onAddStockMovement(newMovement, Math.max(0, newQty));
    const updatedItem = { ...selectedMovementItem, quantityOnHand: Math.max(0, newQty), totalReturnsQty: returnsAdd, totalSalesQty: salesAdd };
    setSelectedMovementItem(updatedItem);
    onUpdateInventoryItem(updatedItem);
    setCloudInventoryItems((prev) => prev.map((i) => (i.id === updatedItem.id ? updatedItem : i)));
    const activeSlug = resolveActiveSlug();
    syncLocalBackup(
      inventoryItems.map((i) => (i.id === updatedItem.id ? updatedItem : i)),
      activeSlug
    );
    void updateItem(updatedItem.id, { quantity: updatedItem.quantityOnHand }, activeSlug);
    setIsNewMovementModalOpen(false);
  };

  const handlePrintStock = () => { universalPrint("inventory-stock-printable"); };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات المخزون...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("INVENTORY")) {
    return (
      <Unauthorized
        moduleKey="INVENTORY"
        moduleName="المخزون والمستودعات"
      />
    );
  }

  return (
    <div id="inventory-stock-printable" className="min-h-screen bg-[#0A192F] text-slate-100 space-y-6 p-1 sm:p-2">
      {/* Top Banner & Title */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#112240] border border-[#1E3A8A]/50 p-6 rounded-2xl shadow-xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-xl">
              <Package className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-black text-white tracking-tight">إدارة المخزون السلعي وتتبع الحركة (SAP MM)</h1>
                <span className="text-xs px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 font-bold">نظام المستودعات v2.6</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">إدارة الأصناف، تتبع الكميات بالرموز الشريطية، كشوف الحركة والعائد، واستيراد الأصناف عبر Excel/CSV.</p>
            </div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <BackButton className="min-h-[40px] px-3 whitespace-nowrap" />
          <button onClick={handleDownloadCsvTemplate} className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 text-xs font-bold border border-[#1E3A8A]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer" title="تحميل قالب Excel لتعبئة الأصناف واستيرادها">
            <Download className="w-4 h-4 text-sky-400" /><span>قالب Excel</span>
          </button>
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx, .xls, .csv, .txt" className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 text-xs font-bold border border-[#1E3A8A]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            <Upload className="w-4 h-4 text-emerald-400" /><span>استيراد Excel / CSV</span>
          </button>
          <button onClick={() => setIsUnitsManagerOpen(true)} className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 text-xs font-bold border border-[#1E3A8A]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer" title="إدارة وحدات القياس ومعاملات التحويل (كرتون، شدة، علبة، كيس، كيلو، ربع كيلو)">
            <Scale className="w-4 h-4 text-[#C9A227]" /><span>إدارة الوحدات</span>
          </button>
          <button onClick={handleOpenAddItem} className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            <Plus className="w-4 h-4" /><span>إضافة صنف جديد</span>
          </button>
          <button onClick={() => setIsMultiUnitReportOpen(true)} className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 text-xs font-bold border border-[#1E3A8A]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer" title="استعراض تقرير المخزون الشامل بجميع مستويات الوحدات">
            <Boxes className="w-4 h-4 text-amber-400" /><span>تقرير كل الوحدات</span>
          </button>
          <button onClick={() => { if (selectedItemIds.length > 0) setClearScope("SELECTED"); else setClearScope("ALL"); setClearConfirmText(""); setIsClearModalOpen(true); }} className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 hover:text-rose-200 text-xs font-bold border border-rose-500/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer" title="مسح وتفريغ الأصناف من المخزون والمستودعات">
            <Trash2 className="w-4 h-4 text-rose-400" /><span>مسح الأصناف {selectedItemIds.length > 0 ? `(${selectedItemIds.length})` : ""}</span>
          </button>
          <button onClick={handlePrintStock} className="min-h-[40px] inline-flex items-center justify-center gap-2 px-3 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 text-xs font-bold border border-[#1E3A8A]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
            <Printer className="w-4 h-4 text-slate-300" /><span>طباعة الكشف</span>
          </button>
        </div>
      </div>

      {toastNotice && (
        <div className={`px-4 py-3 rounded-xl text-xs font-bold border flex items-center justify-between ${toastNotice.type === "SUCCESS" ? "bg-emerald-950/80 text-emerald-300 border-emerald-500/40" : "bg-rose-950/80 text-rose-300 border-rose-500/40"}`}>
          <span>{toastNotice.text}</span>
          <button type="button" onClick={() => setToastNotice(null)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-[#112240] border border-[#1E3A8A]/50 p-1.5 rounded-xl w-full lg:w-fit">
        {[
          { id: "ITEMS", label: "قائمة الأصناف (Item Master)" },
          { id: "WAREHOUSES", label: "المخازن والفروع (Warehouses)" },
          { id: "MOVEMENTS", label: "حركات المخزون (Material Ledger)" },
          { id: "STOCKTAKE", label: "تسوية الجرد (Physical Count)" },
          { id: "DOCUMENTS", label: "الدورة المستندية (SAP Documents)" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`min-h-[40px] px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === tab.id
                ? "bg-[#C9A227] text-[#0A192F]"
                : "text-slate-200 hover:text-white hover:bg-[#0A192F]/60 border border-transparent"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "ITEMS" && (
        <>
          {/* Alert Filter Toolbar (أزرار التنبيهات) */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <button type="button" onClick={() => setStockStatusFilter("ALL")} className={`flex items-center justify-between p-4 rounded-xl bg-[#112240] border transition-colors text-right cursor-pointer ${stockStatusFilter === "ALL" ? "border-[#C9A227] ring-1 ring-[#C9A227]/40" : "border-[#1E3A8A]/50 hover:border-[#1E3A8A]"}`}>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30"><Layers className="w-5 h-5" /></div>
                <div>
                  <div className="text-xs font-bold text-white">جميع الأصناف</div>
                  <div className="text-[11px] text-slate-300">إجمالي سجل المخزون</div>
                </div>
              </div>
              <span className="text-lg font-black text-white tabular-nums px-2.5 py-0.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50">{inventoryItems.length}</span>
            </button>
            <button type="button" onClick={() => setStockStatusFilter("OUT_OF_STOCK")} className={`flex items-center justify-between p-4 rounded-xl bg-[#112240] border transition-colors text-right cursor-pointer ${stockStatusFilter === "OUT_OF_STOCK" ? "border-[#C9A227] ring-1 ring-[#C9A227]/40" : "border-[#1E3A8A]/50 hover:border-[#1E3A8A]"}`}>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30"><AlertOctagon className="w-5 h-5" /></div>
                <div>
                  <div className="text-xs font-bold text-white">أصناف منتهية</div>
                  <div className="text-[11px] text-slate-300">كمية صفرية في المستودع</div>
                </div>
              </div>
              <span className={`text-lg font-black tabular-nums px-2.5 py-0.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50 ${outOfStockItems.length > 0 ? "text-rose-400" : "text-slate-300"}`}>{outOfStockItems.length}</span>
            </button>
            <button type="button" onClick={() => setStockStatusFilter("LOW_STOCK")} className={`flex items-center justify-between p-4 rounded-xl bg-[#112240] border transition-colors text-right cursor-pointer ${stockStatusFilter === "LOW_STOCK" ? "border-[#C9A227] ring-1 ring-[#C9A227]/40" : "border-[#1E3A8A]/50 hover:border-[#1E3A8A]"}`}>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30"><AlertTriangle className="w-5 h-5" /></div>
                <div>
                  <div className="text-xs font-bold text-white">حد الخطر / الأدنى</div>
                  <div className="text-[11px] text-slate-300">وصلت إلى أو أقل من حد الطلب</div>
                </div>
              </div>
              <span className={`text-lg font-black tabular-nums px-2.5 py-0.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50 ${lowStockItems.length > 0 ? "text-amber-400" : "text-slate-300"}`}>{lowStockItems.length}</span>
            </button>
            <button type="button" onClick={() => setStockStatusFilter("WITH_RETURNS")} className={`flex items-center justify-between p-4 rounded-xl bg-[#112240] border transition-colors text-right cursor-pointer ${stockStatusFilter === "WITH_RETURNS" ? "border-[#C9A227] ring-1 ring-[#C9A227]/40" : "border-[#1E3A8A]/50 hover:border-[#1E3A8A]"}`}>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"><RotateCcw className="w-5 h-5" /></div>
                <div>
                  <div className="text-xs font-bold text-white">المرتجعات والعائد</div>
                  <div className="text-[11px] text-slate-300">أصناف بها حركات عائد</div>
                </div>
              </div>
              <span className={`text-lg font-black tabular-nums px-2.5 py-0.5 rounded-lg bg-[#0A192F] border border-[#1E3A8A]/50 ${returnedItems.length > 0 ? "text-emerald-400" : "text-slate-300"}`}>{returnedItems.length}</span>
            </button>
          </div>

          {/* Metric Cards Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400 font-medium">قيمة المخزون بسعر التكلفة</div>
                <div className="text-lg font-black text-white mt-1">{formatMoney(totalInventoryCostValue, displayCurrency, currencies)}</div>
              </div>
              <div className="p-3 bg-teal-500/10 text-teal-400 rounded-xl border border-teal-500/20"><DollarSign className="w-5 h-5" /></div>
            </div>
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400 font-medium">قيمة المبيعات المتوقعة</div>
                <div className="text-lg font-black text-emerald-400 mt-1">{formatMoney(totalInventorySalesValue, displayCurrency, currencies)}</div>
              </div>
              <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20"><TrendingUp className="w-5 h-5" /></div>
            </div>
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400 font-medium">إجمالي التنبيهات الحرجة</div>
                <div className="text-lg font-black text-rose-400 mt-1">{outOfStockItems.length + lowStockItems.length} صنف يتطلب إجراء</div>
              </div>
              <div className="p-3 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20"><AlertTriangle className="w-5 h-5" /></div>
            </div>
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-xl p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400 font-medium">إجمالي القطع المرتجعة والعائد</div>
                <div className="text-lg font-black text-purple-400 mt-1">{totalReturnQuantity} قطعة مرتجعة</div>
              </div>
              <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl border border-purple-500/20"><RotateCcw className="w-5 h-5" /></div>
            </div>
          </div>

          {/* Search and Filters Bar */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[#112240] border border-[#1E3A8A]/50 p-3.5 rounded-xl">
            <div className="relative w-full md:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="بحث بالكود، الاسم، الرمز الشريط (الباركود)..." className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 text-xs rounded-xl pr-10 pl-4 py-2 focus:outline-none focus:border-[#C9A227] transition" />
            </div>
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
              <div className="flex items-center gap-2 text-xs text-slate-400"><Filter className="w-4 h-4 text-slate-400" /><span>الفئة:</span></div>
              <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-[#C9A227]">
                <option value="ALL">جميع الفئات ({categories.length})</option>
                {categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
              <div className="flex items-center gap-2 text-xs text-slate-400 mr-1"><Building className="w-4 h-4 text-slate-400" /><span>المستودع:</span></div>
              <select value={selectedWarehouse} onChange={(e) => setSelectedWarehouse(e.target.value)} className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-[#C9A227]">
                <option value="ALL">جميع المستودعات ({warehouses.length})</option>
                {warehouses.map((wh) => <option key={wh} value={wh}>{wh}</option>)}
              </select>
              <ColumnCustomizer tableKey="inventory_items" columns={INVENTORY_COLUMNS} visibleColumns={visibleColumns} onChange={updateVisibility} />
            </div>
          </div>

          {/* Stock Category Segmented Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#112240] border border-[#1E3A8A]/50 px-3.5 py-2.5 rounded-xl">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <Tag className="w-4 h-4 text-[#C9A227]" />
              <span>تصنيف المخزون:</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "ALL", label: "الكل" },
                  { id: "FRONT_STORE", label: "بضاعة الواجهة" },
                  { id: "CLEARANCE", label: "بضاعة التصفية" },
                  { id: "CONSIGNMENT", label: "بضاعة الأمانة" },
                ] as Array<{ id: "ALL" | StockCategory; label: string }>
              ).map((catTab) => {
                const isActive = stockCategoryFilter === catTab.id;
                return (
                  <button
                    key={catTab.id}
                    type="button"
                    onClick={() => setStockCategoryFilter(catTab.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer border ${
                      isActive
                        ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                        : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:border-[#C9A227]/60 hover:text-white"
                    }`}
                  >
                    {catTab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Items Bulk Action Bar */}
          {selectedItemIds.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 p-3.5 bg-rose-950/50 border border-rose-800/60 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center gap-2.5 text-xs text-rose-200">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400 animate-ping shrink-0" />
                <span className="font-bold">تم تحديد <span className="font-mono text-white text-sm px-2 py-0.5 rounded bg-rose-900/80 border border-rose-700/50">{selectedItemIds.length}</span> صنف من المخزون والمستودعات</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => { setClearScope("SELECTED"); setIsClearModalOpen(true); }} className="min-h-[40px] px-3 whitespace-nowrap flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-950/40 transition">
                  <Trash2 className="w-3.5 h-3.5" /><span>مسح الأصناف المحددة ({selectedItemIds.length})</span>
                </button>
                <button onClick={() => setSelectedItemIds([])} className="min-h-[40px] px-3 whitespace-nowrap rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-200 text-xs font-medium border border-[#1E3A8A]/60 transition">إلغاء التحديد</button>
              </div>
            </div>
          )}

          {/* SAP Fiori Stock Document Cycle Action Toolbar */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-3 bg-[#112240] border border-[#1E3A8A]/50 p-3.5 rounded-xl shadow-md">
            <div className="flex items-center gap-2.5 text-xs">
              <div className="p-2 rounded-lg bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#C9A227]">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white">عمليات الدورة المستندية والربط المحاسبي (SAP MM / FI)</div>
                <div className="text-[11px] text-slate-400">إصدار أذونات الصرف، التحويل بين المخازن، وتسوية الجرد مع قيود آلية متوازنة</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsIssueNoteOpen(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>إذن صرف</span>
              </button>
              <button
                type="button"
                onClick={() => setIsTransferNoteOpen(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Repeat className="w-4 h-4" />
                <span>تحويل مخزني</span>
              </button>
              <button
                type="button"
                onClick={() => setIsStockAdjustmentOpen(true)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Scale className="w-4 h-4" />
                <span>تسوية جرد</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCountSessionOpen(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-[#C9A227] border border-[#C9A227]/50 text-xs font-bold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <CheckSquare className="w-4 h-4" />
                <span>محضر جرد</span>
              </button>
            </div>
          </div>

          {/* Main Inventory Items Table */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden shadow-xl doc-canvas">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                  <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold text-sm">
                    <th className="px-3 py-3.5 w-10 text-center">
                      <input type="checkbox" checked={filteredItems.length > 0 && filteredItems.every((it) => selectedItemIds.includes(it.id))} onChange={(e) => { if (e.target.checked) { const visibleIds = filteredItems.map((it) => it.id); setSelectedItemIds(Array.from(new Set([...selectedItemIds, ...visibleIds]))); } else { const visibleIds = new Set(filteredItems.map((it) => it.id)); setSelectedItemIds(selectedItemIds.filter((id) => !visibleIds.has(id))); } }} className="w-4 h-4 rounded border-[#1E3A8A] bg-[#0A192F] text-[#C9A227] focus:ring-[#C9A227] cursor-pointer" title="تحديد كل الأصناف المعروضة" />
                    </th>
                    {isVisible("code") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">كود الصنف / SKU</th>}
                    {isVisible("nameAr") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">بيانات الصنف والباركود</th>}
                    {isVisible("category") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">الفئة والمستودع</th>}
                    {isVisible("quantity") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">الكمية المتوفرة / الحد الأدنى</th>}
                    {isVisible("status") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">حالة المخزون</th>}
                    {isVisible("costPrice") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">سعر التكلفة</th>}
                    {isVisible("sellingPrice") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">سعر البيع / الهامش</th>}
                    {isVisible("salesReturns") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">المبيعات / المرتجعات</th>}
                    {isVisible("isPublished") && <th className="px-4 py-3.5 font-bold text-sm text-[#C9A227] whitespace-nowrap">النشر في المتجر</th>}
                    {isVisible("actions") && <th className="px-4 py-3.5 text-center font-bold text-sm text-[#C9A227] whitespace-nowrap">الإجراءات</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                  {paginatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={1 + INVENTORY_COLUMNS.filter((c) => isVisible(c.id)).length} className="text-center py-12 text-slate-200 font-bold bg-[#112240]">
                        <Package className="w-10 h-10 mx-auto mb-3 opacity-60 text-slate-400" />
                        <div>لا توجد أصناف مخزنية تطابق معايير البحث والفلترة.</div>
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((item) => {
                      const isOut = item.quantityOnHand <= 0;
                      const isLow = item.quantityOnHand > 0 && item.quantityOnHand <= item.minStockThreshold;
                      const costFormatted = formatMoney(item.costPrice, item.currency, currencies);
                      const sellFormatted = formatMoney(item.sellingPrice, item.currency, currencies);
                      const marginPercent = item.costPrice > 0 ? Math.round(((item.sellingPrice - item.costPrice) / item.costPrice) * 100) : 0;
                      return (
                        <tr key={item.id} className={`hover:bg-[#1E3A8A]/30 transition ${selectedItemIds.includes(item.id) ? "bg-rose-950/20" : ""}`}>
                          <td className="px-3 py-4 text-center">
                            <input type="checkbox" checked={selectedItemIds.includes(item.id)} onChange={(e) => { if (e.target.checked) setSelectedItemIds([...selectedItemIds, item.id]); else setSelectedItemIds(selectedItemIds.filter((id) => id !== item.id)); }} className="w-4 h-4 rounded border-[#1E3A8A] bg-[#0A192F] text-[#C9A227] focus:ring-[#C9A227] cursor-pointer" />
                          </td>
                          {isVisible("code") && <td className="px-4 py-3.5 font-mono font-bold text-base text-slate-200">{item.code}</td>}
                          {isVisible("nameAr") && (
                            <td className="px-4 py-3.5 whitespace-normal break-words min-w-[180px] max-w-xs text-right">
                              <div className="font-bold text-white text-base">{item.nameAr}</div>
                              {item.nameEn && <div className="text-xs text-slate-400 font-mono">{item.nameEn}</div>}
                              {item.barcode && <div className="flex items-center gap-1.5 text-xs text-slate-300 mt-1"><Barcode className="w-3.5 h-3.5 text-slate-400" /><span className="font-mono">{item.barcode}</span></div>}
                            </td>
                          )}
                          {isVisible("category") && (() => {
                            const itemStockCat = normalizeStockCategory((item as InventoryItemWithCategory).stockCategory ?? (item as InventoryItemWithCategory).stock_category);
                            return (
                              <td className="px-4 py-3.5">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                  <span className="inline-block px-2.5 py-1 rounded-lg bg-[#0A192F] text-slate-200 font-bold text-xs border border-[#1E3A8A]/50">{item.category}</span>
                                  <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${STOCK_CATEGORY_STYLES[itemStockCat]}`}>
                                    {STOCK_CATEGORY_LABELS[itemStockCat]}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-300 flex items-center gap-1"><Building className="w-3.5 h-3.5 text-slate-400" /><span>{item.warehouseLocation}</span></div>
                              </td>
                            );
                          })()}
                          {isVisible("quantity") && (
                            <td className="px-4 py-3.5 font-bold">
                              <div className="text-base text-white">{formatNumberOnly(item.quantityOnHand)} <span className="text-xs text-slate-400 font-normal">{item.unit}</span></div>
                              <div className="text-xs text-slate-400 font-normal mt-0.5">الحد الأدنى: {item.minStockThreshold} {item.unit}</div>
                              {item.unitHierarchy?.levels && item.unitHierarchy.levels.length > 1 && (
                                <div className="mt-1.5 space-y-1">
                                  <button type="button" onClick={() => setActivePreviewHierarchyItem(item)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-950/80 hover:bg-amber-900 border border-amber-600/40 text-xs text-amber-300 font-mono font-bold transition cursor-pointer" title="عرض تفكيك الرصيد بجميع الوحدات"><Layers className="w-3.5 h-3.5 text-amber-400" /><span>{formatHierarchySummary(item.unitHierarchy)}</span></button>
                                  <div className="text-xs text-emerald-400 font-mono font-bold flex flex-wrap gap-1">{calculateStockInAllUnits(item.quantityOnHand, item.unitHierarchy).map((s) => `${s.quantity.toLocaleString()} ${s.unitName}`).join(" = ")}</div>
                                </div>
                              )}
                            </td>
                          )}
                          {isVisible("status") && (
                            <td className="px-4 py-3.5">
                              {isOut ? <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-bold text-xs animate-pulse"><AlertOctagon className="w-3.5 h-3.5" /><span>منتهية (0) 🚨</span></span>
                              : isLow ? <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold text-xs"><AlertTriangle className="w-3.5 h-3.5" /><span>حد الخطر ⚠️</span></span>
                              : <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 font-bold text-xs"><CheckCircle2 className="w-3.5 h-3.5" /><span>متوفر 🟢</span></span>}
                            </td>
                          )}
                          {isVisible("costPrice") && <td className="px-4 py-3.5 font-mono font-bold text-base text-slate-200">{costFormatted}</td>}
                          {isVisible("sellingPrice") && (
                            <td className="px-4 py-3.5">
                              <div className="font-mono font-bold text-base text-emerald-400">{sellFormatted}</div>
                              <div className="text-xs text-teal-300 font-mono font-bold">هامش الربح: +{marginPercent}%</div>
                            </td>
                          )}
                          {isVisible("salesReturns") && (
                            <td className="px-4 py-3.5">
                              <div className="text-xs text-slate-200">مبيعات: <span className="font-bold text-blue-400">{item.totalSalesQty || 0}</span></div>
                              <div className="text-xs text-purple-300 font-bold mt-0.5">عائد/مرتجع: <span className="font-bold">{item.totalReturnsQty || 0}</span></div>
                            </td>
                          )}
                          {isVisible("isPublished") && (
                            <td className="px-4 py-3.5">
                              <button
                                type="button"
                                onClick={() => void handleTogglePublishItem(item)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-xs transition cursor-pointer ${
                                  Boolean((item as any).isPublished ?? publishedStatusMap[item.id])
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 font-bold hover:bg-emerald-500/25"
                                    : "bg-slate-800 text-slate-400 border-slate-700 font-semibold hover:text-white hover:border-slate-500"
                                }`}
                                title="انقر لتبديل حالة النشر في المتجر الإلكتروني"
                              >
                                {Boolean((item as any).isPublished ?? publishedStatusMap[item.id])
                                  ? "منشور في المتجر"
                                  : "غير منشور"}
                              </button>
                            </td>
                          )}
                          {isVisible("actions") && (
                            <td className="px-4 py-3.5">
                              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                <button onClick={() => handleOpenMovementModal(item)} className="min-h-[40px] px-3 whitespace-nowrap flex items-center justify-center gap-1.5 rounded-lg bg-[#0A192F] text-[#C9A227] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-xs font-bold transition" title="عرض كشف حركة الصنف والعائد"><History className="w-4 h-4" /><span>كشف الحركة</span></button>
                                <button onClick={() => handleOpenEditItem(item)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 transition border border-[#1E3A8A]/60" title="تعديل بيانات الصنف"><Edit className="w-3.5 h-3.5" /></button>
                                <button onClick={() => setItemToDelete(item)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-400 border border-rose-800/40 transition" title="مسح الصنف"><Trash2 className="w-3.5 h-3.5" /></button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-6 py-4 bg-[#0A192F] border-t border-[#1E3A8A]/50 text-xs text-slate-300">
                <div>عرض الصفحة <span className="font-bold text-white">{currentPage}</span> من <span className="font-bold text-white">{totalPages}</span> (إجمالي الأصناف المطابقة: {filteredItems.length})</div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1} className="min-h-[40px] px-3 whitespace-nowrap rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 text-slate-200 border border-[#1E3A8A]/60 disabled:opacity-40 transition cursor-pointer font-bold">السابق</button>
                  <button type="button" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="min-h-[40px] px-3 whitespace-nowrap rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 text-slate-200 border border-[#1E3A8A]/60 disabled:opacity-40 transition cursor-pointer font-bold">التالي</button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === "MOVEMENTS" && (
        <InventoryMovementsTab stockMovements={stockMovements} currencies={currencies} displayCurrency={displayCurrency} />
      )}
      
      {activeTab === "STOCKTAKE" && (
        <InventoryStocktakeTab inventoryItems={inventoryItems} currencies={currencies} displayCurrency={displayCurrency} onAddStockMovement={onAddStockMovement} onUpdateInventoryItem={onUpdateInventoryItem} onSaveJournalEntry={onSaveJournalEntry} />
      )}

      {activeTab === "WAREHOUSES" && (
        <WarehousesTab inventoryItems={inventoryItems} onNotify={notifyUser} />
      )}

      {activeTab === "DOCUMENTS" && (
        <InventoryDocumentsPanel
          inventoryItems={inventoryItems}
          tenantSlug={resolveActiveSlug()}
          displayCurrency={displayCurrency}
          currencies={currencies}
          notifyUser={notifyUser}
          onUpdateInventoryItem={handleDocumentItemUpdated}
          onAddStockMovement={onAddStockMovement}
          onSaveJournalEntry={onSaveJournalEntry}
        />
      )}

      {/* Stock Movement Ledger Modal (كشف حركة الصنف والعائد) */}
      <WindowModal
        isOpen={Boolean(isMovementModalOpen && selectedMovementItem)}
        onClose={() => setIsMovementModalOpen(false)}
        title="كشف حركة الصنف وتحليل العائد"
        subtitle={
          selectedMovementItem
            ? `${selectedMovementItem.code} - ${selectedMovementItem.nameAr}`
            : ""
        }
        icon={<History className="w-4 h-4 text-teal-400" />}
        maxWidthClass="max-w-4xl"
        headerActions={
          <button
            type="button"
            onClick={handleOpenNewMovementForm}
            className="min-h-[32px] px-3 whitespace-nowrap flex items-center justify-center gap-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold shadow-md transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة حركة مخزنية</span>
          </button>
        }
        bodyClassName="space-y-5"
      >
        {selectedMovementItem && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-[#0A192F]/60 p-4 rounded-xl border border-[#1E3A8A]/40">
                <div><span className="text-[11px] text-slate-400">الكمية الحالية بالمستودع:</span><div className="text-lg font-black text-white mt-0.5">{formatNumberOnly(selectedMovementItem.quantityOnHand)} {selectedMovementItem.unit}</div></div>
                <div><span className="text-[11px] text-slate-400">سعر التكلفة للوحدة:</span><div className="text-sm font-mono font-bold text-slate-200 mt-0.5">{formatMoney(selectedMovementItem.costPrice, selectedMovementItem.currency, currencies)}</div></div>
                <div><span className="text-[11px] text-slate-400">إجمالي كمية المبيعات:</span><div className="text-sm font-mono font-bold text-blue-400 mt-0.5">{selectedMovementItem.totalSalesQty || 0} {selectedMovementItem.unit}</div></div>
                <div><span className="text-[11px] text-slate-400">إجمالي المرتجعات والعائد:</span><div className="text-sm font-mono font-bold text-purple-400 mt-0.5">{selectedMovementItem.totalReturnsQty || 0} {selectedMovementItem.unit}</div></div>
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-300 mb-2 flex items-center gap-1.5"><Layers className="w-4 h-4 text-teal-400" /><span>جدول السجل التاريخي للحركات والوثائق:</span></h4>
                <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                      <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold text-[11px]">
                        <th className="px-3 py-3 whitespace-nowrap">التاريخ</th><th className="px-3 py-3 whitespace-nowrap">نوع الحركة</th><th className="px-3 py-3 whitespace-nowrap">رقم المستند / القيد</th><th className="px-3 py-3 whitespace-nowrap">الكمية</th><th className="px-3 py-3 whitespace-nowrap">سعر الوحدة</th><th className="px-3 py-3 whitespace-nowrap">إجمالي القيمة</th><th className="px-3 py-3 whitespace-nowrap">ملاحظات والتفاصيل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                      {stockMovements.filter((m) => m.itemId === selectedMovementItem.id).length === 0 ? (
                        <tr><td colSpan={7} className="text-center py-6 text-slate-400">لا توجد حركات مخزنية مسجلة لهذا الصنف بعد.</td></tr>
                      ) : (
                        stockMovements.filter((m) => m.itemId === selectedMovementItem.id).map((mv) => {
                          let badgeClass = "bg-slate-800 text-slate-300"; let badgeLabel = mv.type;
                          if (mv.type === "PURCHASE") { badgeClass = "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"; badgeLabel = "توريد مشتريات (+)"; }
                          else if (mv.type === "SALES") { badgeClass = "bg-blue-500/20 text-blue-400 border border-blue-500/30"; badgeLabel = "صرف مبيعات (-)"; }
                          else if (mv.type === "RETURN_CUSTOMER") { badgeClass = "bg-purple-500/20 text-purple-300 border border-purple-500/30"; badgeLabel = "مرتجع من عميل (+)"; }
                          else if (mv.type === "RETURN_VENDOR") { badgeClass = "bg-amber-500/20 text-amber-300 border border-amber-500/30"; badgeLabel = "مرتجع لمورد (-)"; }
                          else if (mv.type === "ADJUSTMENT_ADD") { badgeClass = "bg-teal-500/20 text-teal-300 border border-teal-500/30"; badgeLabel = "تسوية إضافة (+)"; }
                          else if (mv.type === "ADJUSTMENT_SUB") { badgeClass = "bg-rose-500/20 text-rose-300 border border-rose-500/30"; badgeLabel = "تسوية خصم (-)"; }
                          return (
                            <tr key={mv.id} className="hover:bg-[#1E3A8A]/30">
                              <td className="px-3 py-3 font-mono text-slate-400">{mv.date}</td>
                              <td className="px-3 py-3"><span className={`px-2 py-0.5 rounded text-[10px] font-bold ${badgeClass}`}>{badgeLabel}</span></td>
                              <td className="px-3 py-3 font-mono text-slate-200">{mv.referenceNumber}</td>
                              <td className="px-3 py-3 font-bold font-mono text-white">{mv.quantity}</td>
                              <td className="px-3 py-3 font-mono">{formatMoney(mv.unitPrice, selectedMovementItem.currency, currencies)}</td>
                              <td className="px-3 py-3 font-mono font-bold text-emerald-400">{formatMoney(mv.totalAmount, selectedMovementItem.currency, currencies)}</td>
                              <td className="px-3 py-3 text-slate-400">{mv.notes}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
        )}
      </WindowModal>

      {/* New Stock Movement Modal Form */}
      <WindowModal
        isOpen={Boolean(isNewMovementModalOpen && selectedMovementItem)}
        onClose={() => setIsNewMovementModalOpen(false)}
        title="تسجيل حركة مخزنية جديدة"
        subtitle={selectedMovementItem ? `${selectedMovementItem.code} - ${selectedMovementItem.nameAr}` : ""}
        icon={<History className="w-4 h-4" />}
        maxWidthClass="max-w-md"
      >
        {selectedMovementItem && (
            <form onSubmit={handleSaveStockMovement} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">نوع الحركة المخزنية:</label>
                <select value={movementFormData.type} onChange={(e) => setMovementFormData({ ...movementFormData, type: e.target.value as StockMovementType })} className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-xl p-2.5 focus:border-[#C9A227]">
                  <option value="PURCHASE">توريد بضاعة / مشتريات (+)</option>
                  <option value="SALES">صرف بضاعة / مبيعات (-)</option>
                  <option value="RETURN_CUSTOMER">مرتجع من عميل / عائد (+)</option>
                  <option value="RETURN_VENDOR">مرتجع إلى مورد / عائد (-)</option>
                  <option value="ADJUSTMENT_ADD">تسوية جردية - إضافة (+)</option>
                  <option value="ADJUSTMENT_SUB">تسوية جردية - خصم (-)</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="block text-slate-300 font-semibold mb-1">الكمية:</label><input type="number" min="1" value={movementFormData.quantity} onChange={(e) => setMovementFormData({ ...movementFormData, quantity: parseFloat(e.target.value) || 0 })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-xl p-2.5 font-bold focus:border-[#C9A227]" required /></div>
                <div><label className="block text-slate-300 font-semibold mb-1">سعر الوحدة:</label><input type="number" value={movementFormData.unitPrice} onChange={(e) => setMovementFormData({ ...movementFormData, unitPrice: parseFloat(e.target.value) || 0 })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-xl p-2.5 font-bold focus:border-[#C9A227]" required /></div>
              </div>
              <div><label className="block text-slate-300 font-semibold mb-1">رقم المستند / الفاتورة:</label><input type="text" value={movementFormData.referenceNumber} onChange={(e) => setMovementFormData({ ...movementFormData, referenceNumber: e.target.value })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-xl p-2.5 font-mono focus:border-[#C9A227]" required /></div>
              <div><label className="block text-slate-300 font-semibold mb-1">شرح وملاحظات الحركة:</label><textarea rows={2} value={movementFormData.notes} onChange={(e) => setMovementFormData({ ...movementFormData, notes: e.target.value })} placeholder="سبب الحركة أو التفاصيل الإضافية..." className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 rounded-xl p-2.5 focus:border-[#C9A227]"></textarea></div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button type="button" onClick={() => setIsNewMovementModalOpen(false)} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:bg-[#1E3A8A]/50">إلغاء</button>
                <button type="submit" className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold">حفظ الحركة والتحديث</button>
              </div>
            </form>
        )}
      </WindowModal>

      {/* Add / Edit Inventory Item Modal */}
      <WindowModal
        isOpen={isItemModalOpen}
        onClose={() => { setIsItemModalOpen(false); setItemModalError(null); }}
        title={editingItem ? "تعديل بيانات الصنف المخزني" : "إضافة صنف مخزني جديد"}
        icon={<Package className="w-4 h-4" />}
        maxWidthClass="max-w-xl"
      >
            <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
              {itemModalError && (
                <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold">
                  {itemModalError}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-slate-300 font-semibold mb-1">كود الصنف (SKU): *</label><input type="text" value={itemFormData.code} onChange={(e) => setItemFormData({ ...itemFormData, code: e.target.value })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 font-mono focus:border-blue-500" required /></div>
                <div><label className="block text-slate-300 font-semibold mb-1">اسم الصنف بالعربية: *</label><input type="text" value={itemFormData.nameAr} onChange={(e) => setItemFormData({ ...itemFormData, nameAr: e.target.value })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 focus:border-blue-500" required /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-slate-300 font-semibold mb-1">فئة الصنف:</label><input type="text" value={itemFormData.category} onChange={(e) => setItemFormData({ ...itemFormData, category: e.target.value })} placeholder="مثال: أجهزة طاقة شمسية" className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 focus:border-blue-500" /></div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-300 font-semibold">وحدة القياس: *</label>
                    <button type="button" onClick={() => setIsUnitHierarchyModalOpen(true)} className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-amber-500/20 to-emerald-500/20 hover:from-amber-500/30 hover:to-emerald-500/30 text-amber-300 border border-amber-500/40 text-[11px] font-bold transition shadow-sm hover:scale-[1.02] cursor-pointer" title="إضافة وتعديل التوزيعات الهرمية (كرتون ← شدة ← حبة)"><Layers className="w-3.5 h-3.5 text-amber-400" /><span>{itemFormData.unitHierarchy?.levels && itemFormData.unitHierarchy.levels.length > 1 ? `🗂️ التوزيعات (${itemFormData.unitHierarchy.levels.length} مستويات)` : "+ إضافة توزيعات هرمية"}</span></button>
                  </div>
                  <input type="text" value={itemFormData.unit || ""} onChange={(e) => { const newUnit = e.target.value; setItemFormData({ ...itemFormData, unit: newUnit, unitHierarchy: itemFormData.unitHierarchy ? { ...itemFormData.unitHierarchy, baseUnit: newUnit, levels: itemFormData.unitHierarchy.levels.map((lvl, idx) => idx === 0 ? { ...lvl, unitName: newUnit } : lvl) } : undefined }); }} placeholder="طقم / حبة / لفة / كرتون" className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 focus:border-blue-500" required />
                  {itemFormData.unitHierarchy?.levels && itemFormData.unitHierarchy.levels.length > 1 && (
                    <div className="mt-1.5 p-2 bg-[#0A192F]/90 border border-amber-500/40 rounded-xl flex items-center justify-between text-[11px] text-amber-300 font-mono animate-fade-in shadow-inner">
                      <div className="flex items-center gap-1.5 overflow-hidden"><Layers className="w-3.5 h-3.5 text-amber-400 shrink-0" /><span className="font-bold truncate" title={formatHierarchyEquation(itemFormData.unitHierarchy)}>{formatHierarchyEquation(itemFormData.unitHierarchy)}</span></div>
                      <button type="button" onClick={() => setIsUnitHierarchyModalOpen(true)} className="text-[11px] text-amber-400 hover:text-white underline font-sans mr-2 shrink-0 cursor-pointer">تعديل</button>
                    </div>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-slate-300 font-semibold mb-1">الكمية الافتتاحية بالحساب:</label><input type="number" value={itemFormData.quantityOnHand} onChange={(e) => setItemFormData({ ...itemFormData, quantityOnHand: parseFloat(e.target.value) || 0 })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 font-bold focus:border-blue-500" /></div>
                <div><label className="block text-slate-300 font-semibold mb-1">حد الخطر / الحد الأدنى:</label><input type="number" value={itemFormData.minStockThreshold} onChange={(e) => setItemFormData({ ...itemFormData, minStockThreshold: parseFloat(e.target.value) || 0 })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 font-bold focus:border-blue-500" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-slate-300 font-semibold mb-1">سعر التكلفة:</label><input type="number" value={itemFormData.costPrice} onChange={(e) => setItemFormData({ ...itemFormData, costPrice: parseFloat(e.target.value) || 0 })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 font-mono focus:border-blue-500" /></div>
                <div><label className="block text-slate-300 font-semibold mb-1">سعر البيع:</label><input type="number" value={itemFormData.sellingPrice} onChange={(e) => setItemFormData({ ...itemFormData, sellingPrice: parseFloat(e.target.value) || 0 })} className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 font-mono focus:border-blue-500" /></div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-slate-300 font-semibold mb-1">المستودع / الرف:</label><input type="text" value={itemFormData.warehouseLocation} onChange={(e) => setItemFormData({ ...itemFormData, warehouseLocation: e.target.value })} placeholder="مستودع صنعاء - الرف A1" className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 focus:border-blue-500" /></div>
                <div><label className="block text-slate-300 font-semibold mb-1">الرمز الشريط (Barcode):</label><input type="text" value={itemFormData.barcode} onChange={(e) => setItemFormData({ ...itemFormData, barcode: e.target.value })} placeholder="693847291001" className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 font-mono focus:border-blue-500" /></div>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">تصنيف المخزون (Stock Category):</label>
                  <select
                    value={normalizeStockCategory(itemFormData.stockCategory ?? itemFormData.stock_category)}
                    onChange={(e) => setItemFormData({ ...itemFormData, stockCategory: normalizeStockCategory(e.target.value) })}
                    className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5 text-xs focus:border-[#C9A227]"
                  >
                    <option value="FRONT_STORE">بضاعة الواجهة (FRONT_STORE)</option>
                    <option value="CLEARANCE">بضاعة التصفية (CLEARANCE)</option>
                    <option value="CONSIGNMENT">بضاعة الأمانة (CONSIGNMENT)</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 cursor-pointer hover:border-[#C9A227]/60 transition">
                <div>
                  <div className="text-xs font-bold text-white">نشر في المتجر الإلكتروني</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">إظهار الصنف للعملاء في رابط المتجر الإلكتروني المعزول</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(itemFormData.isPublished)}
                  onChange={(e) => setItemFormData({ ...itemFormData, isPublished: e.target.checked })}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-900 text-[#C9A227] focus:ring-[#C9A227] cursor-pointer"
                />
              </label>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button type="button" onClick={() => setIsItemModalOpen(false)} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:bg-[#1E3A8A]/50">إلغاء</button>
                <button type="submit" disabled={isSavingItem} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] font-bold">{isSavingItem ? "جاري الحفظ..." : "حفظ البيانات"}</button>
              </div>
            </form>
      </WindowModal>

      {/* CSV Import Preview Modal */}
      <WindowModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="معاينة استيراد الأصناف عبر Excel / CSV"
        icon={<FileSpreadsheet className="w-4 h-4 text-teal-400" />}
        maxWidthClass="max-w-3xl"
      >
            <div className="space-y-4 text-xs">
              <div className="bg-teal-950/40 border border-teal-800/50 p-3 rounded-xl text-teal-300">تم استخراج <strong>{importPreviewData.length}</strong> صنف جاهز للاستيراد وتحديث قاعدة البيانات.</div>
              {importErrors.length > 0 && (
                <div className="bg-rose-950/40 border border-rose-800/50 p-3 rounded-xl text-rose-300 space-y-1">
                  <div className="font-bold flex items-center gap-1"><AlertTriangle className="w-4 h-4" /><span>تحذيرات الأسطر المرفوضة:</span></div>
                  {importErrors.map((err, idx) => <div key={idx}>• {err}</div>)}
                </div>
              )}
              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto max-h-60">
                <table className="w-full text-right">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]"><tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]"><th className="px-3 py-2 whitespace-nowrap">كود الصنف</th><th className="px-3 py-2 whitespace-nowrap">اسم الصنف</th><th className="px-3 py-2 whitespace-nowrap">الفئة</th><th className="px-3 py-2 whitespace-nowrap">الكمية</th><th className="px-3 py-2 whitespace-nowrap">الحد الأدنى</th><th className="px-3 py-2 whitespace-nowrap">التكلفة</th><th className="px-3 py-2 whitespace-nowrap">البيع</th></tr></thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                    {importPreviewData.map((item, i) => (
                      <tr key={i} className="hover:bg-[#1E3A8A]/30"><td className="px-3 py-2 font-mono">{item.code}</td><td className="px-3 py-2 font-bold">{item.nameAr}</td><td className="px-3 py-2">{item.category}</td><td className="px-3 py-2 font-bold">{item.quantityOnHand}</td><td className="px-3 py-2 text-slate-400">{item.minStockThreshold}</td><td className="px-3 py-2 font-mono">{item.costPrice}</td><td className="px-3 py-2 font-mono">{item.sellingPrice}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button type="button" onClick={() => setIsImportModalOpen(false)} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-200 hover:bg-[#1E3A8A]/50">إلغاء</button>
                <button type="button" onClick={handleConfirmImport} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold">تأكيد الاستيراد الحفظ النهائي</button>
              </div>
            </div>
      </WindowModal>

      {/* Delete Single Item Modal */}
      <WindowModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        title="تأكيد مسح الصنف من المخزون والمستودعات"
        icon={<Trash2 className="w-4 h-4 text-rose-400" />}
        maxWidthClass="max-w-md"
      >
        {itemToDelete && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-2 text-xs">
                <div className="flex justify-between items-center text-slate-400 pb-1 border-b border-[#1E3A8A]/50"><span>اسم الصنف:</span><span className="font-bold text-white text-sm">{itemToDelete.nameAr}</span></div>
                <div className="flex justify-between items-center text-slate-400"><span>كود الصنف (SKU):</span><span className="font-mono text-blue-400 font-bold">{itemToDelete.code}</span></div>
                <div className="flex justify-between items-center text-slate-400"><span>الفئة:</span><span className="text-slate-200">{itemToDelete.category}</span></div>
                <div className="flex justify-between items-center text-slate-400"><span>المستودع:</span><span className="text-slate-200">{itemToDelete.warehouseLocation || "المستودع الرئيسي"}</span></div>
                <div className="flex justify-between items-center text-slate-400 pt-1 border-t border-[#1E3A8A]/50"><span>الكمية الحالية في الرصيد:</span><span className="font-bold text-amber-400 font-mono text-sm">{itemToDelete.quantityOnHand} {itemToDelete.unit || "قطعة"}</span></div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs"><AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" /><div>هل أنت متأكد من مسح وحذف هذا الصنف؟ سيتم حذفه من سجلات المخزون والمستودعات بشكل نهائي.</div></div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                <button type="button" onClick={() => setItemToDelete(null)} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 hover:bg-[#1E3A8A]/50 text-slate-200 text-xs font-semibold transition">إلغاء</button>
                <button type="button" onClick={handleConfirmSingleDelete} className="min-h-[40px] px-3 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-950/50 transition"><Trash2 className="w-4 h-4" /><span>تأكيد مسح الصنف</span></button>
              </div>
            </div>
        )}
      </WindowModal>

      {/* Bulk / Clear Items Modal */}
      <WindowModal
        isOpen={isClearModalOpen}
        onClose={() => { setIsClearModalOpen(false); setClearConfirmText(""); }}
        title="مسح وتفريغ الأصناف من المخزون والمستودعات"
        subtitle="اختر نطاق المسح المطلوب لمعالجة بيانات الأصناف والمستودعات"
        icon={<Trash2 className="w-4 h-4 text-rose-400" />}
        maxWidthClass="max-w-lg"
      >
            <div className="space-y-4">
              <div className="space-y-2.5">
                <label onClick={() => setClearScope("SELECTED")} className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${clearScope === "SELECTED" ? "bg-rose-950/30 border-rose-600/70 shadow-sm" : "bg-[#0A192F]/70 border-[#1E3A8A]/50 hover:border-[#1E3A8A]"} ${selectedItemIds.length === 0 ? "opacity-60" : ""}`}>
                  <input type="radio" name="clearScope" checked={clearScope === "SELECTED"} onChange={() => setClearScope("SELECTED")} className="mt-1 text-rose-600 focus:ring-rose-500" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between"><span className="text-xs font-bold text-white">مسح الأصناف المحددة</span><span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-mono font-bold">{selectedItemIds.length} صنف محدد</span></div>
                    <p className="text-[11px] text-slate-400 mt-0.5">مسح وحذف الأصناف التي قمت بوضع علامة الاختيار عليها في جدول المخزون.</p>
                  </div>
                </label>
                <label onClick={() => setClearScope("ZERO_STOCK")} className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${clearScope === "ZERO_STOCK" ? "bg-rose-950/30 border-rose-600/70 shadow-sm" : "bg-[#0A192F]/70 border-[#1E3A8A]/50 hover:border-[#1E3A8A]"}`}>
                  <input type="radio" name="clearScope" checked={clearScope === "ZERO_STOCK"} onChange={() => setClearScope("ZERO_STOCK")} className="mt-1 text-rose-600 focus:ring-rose-500" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between"><span className="text-xs font-bold text-white">مسح الأصناف الصفرية ومنتهية الرصيد</span><span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono font-bold">{zeroStockItems.length} صنف رصيده 0</span></div>
                    <p className="text-[11px] text-slate-400 mt-0.5">تنظيف المخزون عبر مسح جميع الأصناف التي كميتها صفر أو أقل.</p>
                  </div>
                </label>
                <label onClick={() => setClearScope("WAREHOUSE")} className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${clearScope === "WAREHOUSE" ? "bg-rose-950/30 border-rose-600/70 shadow-sm" : "bg-[#0A192F]/70 border-[#1E3A8A]/50 hover:border-[#1E3A8A]"}`}>
                  <input type="radio" name="clearScope" checked={clearScope === "WAREHOUSE"} onChange={() => setClearScope("WAREHOUSE")} className="mt-1 text-rose-600 focus:ring-rose-500" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between"><span className="text-xs font-bold text-white">مسح أصناف مستودع محدد</span><span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-bold">تفريغ مستودع</span></div>
                    <p className="text-[11px] text-slate-400 mt-0.5">مسح كافة الأصناف المرتبطة بمستودع أو موقع تخزين معين.</p>
                    {clearScope === "WAREHOUSE" && (
                      <div className="mt-3 pt-2.5 border-t border-[#1E3A8A]/50">
                        <label className="block text-[11px] text-slate-300 mb-1.5 font-medium">اختر المستودع المراد مسح أصنافه:</label>
                        <select value={clearTargetWarehouse} onChange={(e) => setClearTargetWarehouse(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-rose-500">
                          <option value="ALL">-- اختر المستودع --</option>
                          {warehouses.map((wh) => { const countInWh = inventoryItems.filter((it) => (it.warehouseLocation || "المستودع الرئيسي") === wh).length; return <option key={wh} value={wh}>{wh} ({countInWh} صنف)</option>; })}
                        </select>
                      </div>
                    )}
                  </div>
                </label>
                <label onClick={() => setClearScope("ALL")} className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${clearScope === "ALL" ? "bg-rose-950/40 border-rose-500 shadow-md" : "bg-[#0A192F]/70 border-[#1E3A8A]/50 hover:border-[#1E3A8A]"}`}>
                  <input type="radio" name="clearScope" checked={clearScope === "ALL"} onChange={() => setClearScope("ALL")} className="mt-1 text-rose-600 focus:ring-rose-500" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between"><span className="text-xs font-black text-rose-300">مسح وتصفير سجل المخزون بالكامل</span><span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-600/30 text-rose-200 font-mono font-bold">كافة الأصناف ({inventoryItems.length})</span></div>
                    <p className="text-[11px] text-slate-400 mt-0.5">مسح شامل لجميع الأصناف من كافة المستودعات وتفريغ السجل تماماً.</p>
                    {clearScope === "ALL" && (
                      <div className="mt-3 pt-2.5 border-t border-rose-800/40 space-y-2">
                        <div className="text-[11px] text-rose-300 font-semibold">⚠️ إجراء حساس: لتأكيد مسح كافة الأصناف ({inventoryItems.length} صنف)، يرجى كتابة كلمة <strong className="text-white bg-rose-950 px-1.5 py-0.5 rounded border border-rose-700">تأكيد</strong> أو <strong className="text-white bg-rose-950 px-1.5 py-0.5 rounded border border-rose-700">مسح</strong> أدناه:</div>
                        <input type="text" value={clearConfirmText} onChange={(e) => setClearConfirmText(e.target.value)} placeholder="اكتب تأكيد أو مسح هنا..." className="w-full bg-[#0A192F] border border-rose-800 text-white text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-rose-400" />
                      </div>
                    )}
                  </div>
                </label>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button type="button" onClick={() => { setIsClearModalOpen(false); setClearConfirmText(""); }} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 hover:bg-[#1E3A8A]/50 text-slate-200 text-xs font-semibold transition">إلغاء</button>
                <button type="button" onClick={handleExecuteClearItems} disabled={(clearScope === "SELECTED" && selectedItemIds.length === 0) || (clearScope === "ZERO_STOCK" && zeroStockItems.length === 0) || (clearScope === "WAREHOUSE" && (clearTargetWarehouse === "ALL" || !clearTargetWarehouse)) || (clearScope === "ALL" && clearConfirmText.trim() !== "تأكيد" && clearConfirmText.trim() !== "مسح")} className="min-h-[40px] px-3 whitespace-nowrap flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold shadow-lg shadow-rose-950/50 transition"><Trash2 className="w-4 h-4" /><span>تنفيذ مسح الأصناف</span></button>
              </div>
            </div>
      </WindowModal>

      {/* Unit Hierarchy Builder / Editor Modal */}
      <UnitHierarchyModal isOpen={isUnitHierarchyModalOpen} onClose={() => setIsUnitHierarchyModalOpen(false)} initialHierarchy={itemFormData.unitHierarchy} baseUnit={itemFormData.unit || "حبة"} itemName={itemFormData.nameAr || "الصنف المخزني"} itemCode={itemFormData.code} itemSellingPrice={Number(itemFormData.sellingPrice) || 0} itemCostPrice={Number(itemFormData.costPrice) || 0} currency={itemFormData.currency || displayCurrency} onSave={(hierarchy) => { setItemFormData((prev) => ({ ...prev, unit: hierarchy.baseUnit || prev.unit, unitHierarchy: hierarchy })); setIsUnitHierarchyModalOpen(false); }} />

      {/* Comprehensive Multi-Unit Inventory Report Modal */}
      <MultiUnitInventoryReportModal isOpen={isMultiUnitReportOpen} onClose={() => setIsMultiUnitReportOpen(false)} inventoryItems={inventoryItems} currencies={currencies} companyName="شركة الزرقاء النبيلة" />

      {/* Quick Unit Breakdown Preview Modal for a specific Item */}
      <WindowModal
        isOpen={Boolean(activePreviewHierarchyItem && activePreviewHierarchyItem.unitHierarchy)}
        onClose={() => setActivePreviewHierarchyItem(null)}
        title={
          activePreviewHierarchyItem
            ? `توزيعات ووحدات: ${activePreviewHierarchyItem.nameAr}`
            : "توزيعات ووحدات الصنف"
        }
        subtitle={
          activePreviewHierarchyItem
            ? `${activePreviewHierarchyItem.code} | ${activePreviewHierarchyItem.category}`
            : ""
        }
        icon={<Layers className="w-4 h-4" />}
        maxWidthClass="max-w-lg"
        bodyClassName="space-y-4 text-right"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button type="button" onClick={() => setActivePreviewHierarchyItem(null)} className="min-h-[40px] px-3 whitespace-nowrap rounded-xl bg-[#112240] border border-[#1E3A8A]/60 hover:bg-[#1E3A8A]/50 text-slate-200 text-xs font-semibold">إغلاق</button>
          </div>
        }
      >
        {activePreviewHierarchyItem && activePreviewHierarchyItem.unitHierarchy && (
          <>
            <div className="p-3 bg-amber-950/40 border border-amber-700/50 rounded-xl text-xs text-amber-300 font-mono text-center">معادلة الصنف: {formatHierarchyEquation(activePreviewHierarchyItem.unitHierarchy)}</div>
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-300">الرصيد الفعلي المتوفر بالمستودع بجميع الوحدات:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {calculateStockInAllUnits(activePreviewHierarchyItem.quantityOnHand, activePreviewHierarchyItem.unitHierarchy).map((stk, idx) => (
                  <div key={idx} className={`p-3 rounded-xl border flex items-center justify-between ${stk.isBase ? "bg-amber-950/70 border-amber-600/50 text-amber-200" : "bg-[#0A192F] border-[#1E3A8A]/50 text-slate-200"}`}>
                    <div><div className="font-bold text-sm text-white">{stk.quantity.toLocaleString()} {stk.unitName}</div><div className="text-[10px] text-slate-400">{stk.isBase ? "الوحدة الأساسية الصغرى" : `معامل التحويل: ×${stk.cumulativeFactor}`}</div></div>
                    {stk.isBase && <span className="px-2 py-0.5 rounded text-[10px] bg-amber-900/60 border border-amber-500/40 text-amber-300 font-bold">الأساس</span>}
                  </div>
                ))}
              </div>
            </div>
            <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A192F] text-[#C9A227] font-semibold border-b border-[#1E3A8A]"><tr><th className="p-2.5 whitespace-nowrap">المستوى</th><th className="p-2.5 whitespace-nowrap">اسم الوحدة</th><th className="p-2.5 text-center whitespace-nowrap">المعامل</th><th className="p-2.5 text-left whitespace-nowrap">سعر البيع المقترح</th></tr></thead>
                <tbody className="divide-y divide-[#1E3A8A]/30 bg-[#0A192F]/40 text-slate-200">
                  {activePreviewHierarchyItem.unitHierarchy.levels.map((lvl) => (
                    <tr key={lvl.level} className="hover:bg-[#1E3A8A]/30"><td className="p-2.5 text-slate-400 font-mono">م{lvl.level}</td><td className="p-2.5 font-bold text-slate-200">{lvl.unitName}</td><td className="p-2.5 text-center font-mono text-amber-400">= {lvl.cumulativeFactor} {activePreviewHierarchyItem.unit}</td><td className="p-2.5 text-left font-mono text-emerald-400 font-bold">{lvl.defaultSellingPrice ? formatMoney(lvl.defaultSellingPrice, activePreviewHierarchyItem.currency, currencies) : "-"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </WindowModal>

      {/* Units Manager Modal (إدارة الوحدات ومعاملات التحويل) */}
      <UnitsManagerModal
        isOpen={isUnitsManagerOpen}
        onClose={() => setIsUnitsManagerOpen(false)}
        inventoryItems={inventoryItems}
        onApplyHierarchyToItem={(item, hierarchy) => {
          onUpdateInventoryItem({ ...item, unit: hierarchy.baseUnit, unitHierarchy: hierarchy });
          notifyUser("SUCCESS", `✅ تم تحديث وحدات القياس للصنف: ${item.nameAr}`);
        }}
      />

      {/* Inventory Document Modals with Automated Balanced Accounting */}
      <StockIssueNoteModal
        isOpen={isIssueNoteOpen}
        onClose={() => setIsIssueNoteOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={resolveActiveSlug()}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onUpdateInventoryItem={handleDocumentItemUpdated}
        onAddStockMovement={onAddStockMovement}
        onSaveJournalEntry={onSaveJournalEntry}
        notifyUser={notifyUser}
      />
      <StockTransferNoteModal
        isOpen={isTransferNoteOpen}
        onClose={() => setIsTransferNoteOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={resolveActiveSlug()}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onUpdateInventoryItem={handleDocumentItemUpdated}
        onAddInventoryItem={handleDocumentItemAdded}
        onAddStockMovement={onAddStockMovement}
        onSaveJournalEntry={onSaveJournalEntry}
        notifyUser={notifyUser}
      />
      <StockAdjustmentModal
        isOpen={isStockAdjustmentOpen}
        onClose={() => setIsStockAdjustmentOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={resolveActiveSlug()}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onUpdateInventoryItem={handleDocumentItemUpdated}
        onAddStockMovement={onAddStockMovement}
        onSaveJournalEntry={onSaveJournalEntry}
        onDocumentSaved={() => {}}
        notifyUser={notifyUser}
      />
      <StockCountSessionModal
        isOpen={isCountSessionOpen}
        onClose={() => setIsCountSessionOpen(false)}
        inventoryItems={inventoryItems}
        tenantSlug={resolveActiveSlug()}
        displayCurrency={displayCurrency}
        currencies={currencies}
        onOpenAdjustment={() => setIsStockAdjustmentOpen(true)}
        notifyUser={notifyUser}
      />
    </div>
  );
};
