import React, { useEffect, useState } from "react";
import {
  ClipboardList,
  ShoppingCart,
  PackageCheck,
  Plus,
  CheckCircle2,
  Send,
  Truck,
  X,
  Trash2,
  Loader2,
  FileCheck2,
  AlertTriangle,
  Receipt,
} from "lucide-react";
import { Branch, CurrencyCode, CurrencyInfo, InventoryItem, Vendor } from "../../types/erp";
import { formatMoney } from "../../services/erpStorage";
import {
  WarehouseRecord,
  PurchaseRequestRecord,
  PurchaseRequestItem,
  PurchaseOrderRecord,
  GoodsReceiptRecord,
  fetchWarehouses,
  fetchTenantBranches,
  fetchPurchaseRequests,
  createPurchaseRequest,
  approvePurchaseRequest,
  fetchPurchaseOrders,
  createPurchaseOrderFromRequest,
  sendPurchaseOrderToSupplier,
  fetchGoodsReceipts,
  handleCompleteGRN,
  resolveActiveTenantSlug,
} from "../../services/procurementService";

export type ProcurementSection = "PURCHASE_REQUESTS" | "PURCHASE_ORDERS" | "GOODS_RECEIPTS";

interface ProcurementCyclePanelProps {
  section: ProcurementSection;
  onChangeSection: (section: ProcurementSection) => void;
  inventoryItems: InventoryItem[];
  vendors: Vendor[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  tenantSlug?: string;
  selectedBranchId?: string;
  onGrnCompleted?: (info: { grnNumber: string; warehouseId: string; totalReceivedValue: number }) => void;
  onConvertPoToInvoice?: (po: PurchaseOrderRecord) => void;
}

export const ProcurementCyclePanel: React.FC<ProcurementCyclePanelProps> = ({
  section,
  onChangeSection,
  inventoryItems = [],
  vendors = [],
  currencies = [],
  displayCurrency,
  tenantSlug,
  selectedBranchId,
  onGrnCompleted,
  onConvertPoToInvoice,
}) => {
  const resolvedSlug = tenantSlug || resolveActiveTenantSlug();
  const [loading, setLoading] = useState(true);
  const [warehouses, setWarehouses] = useState<WarehouseRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [requests, setRequests] = useState<PurchaseRequestRecord[]>([]);
  const [orders, setOrders] = useState<PurchaseOrderRecord[]>([]);
  const [receipts, setReceipts] = useState<GoodsReceiptRecord[]>([]);
  const [notice, setNotice] = useState<{ type: "SUCCESS" | "ERROR"; text: string } | null>(null);

  // Modal: New Purchase Request
  const [isPrModalOpen, setIsPrModalOpen] = useState(false);
  const [prWarehouseId, setPrWarehouseId] = useState("");
  const [prNotes, setPrNotes] = useState("");
  const [prItems, setPrItems] = useState<PurchaseRequestItem[]>([]);
  const [prSubmitting, setPrSubmitting] = useState(false);

  // Modal: Create Purchase Order from Approved PR
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [poSelectedRequestId, setPoSelectedRequestId] = useState("");
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poBranchId, setPoBranchId] = useState("");
  const [poNotes, setPoNotes] = useState("");
  const [poItemsForm, setPoItemsForm] = useState<
    Array<{ product_id: string; product_name: string; quantity: number; unit_price: number }>
  >([]);
  const [poSubmitting, setPoSubmitting] = useState(false);

  // Modal: Create Goods Receipt (GRN) from Sent / Partially Received PO
  const [isGrnModalOpen, setIsGrnModalOpen] = useState(false);
  const [grnPo, setGrnPo] = useState<PurchaseOrderRecord | null>(null);
  const [grnWarehouseId, setGrnWarehouseId] = useState("");
  const [grnNotes, setGrnNotes] = useState("");
  const [grnLines, setGrnLines] = useState<
    Array<{
      po_item_id: string;
      product_id: string;
      product_name: string;
      ordered_qty: number;
      prev_received: number;
      unit_price: number;
      received_qty: number;
      rejected_qty: number;
    }>
  >([]);
  const [grnSubmitting, setGrnSubmitting] = useState(false);

  const notify = (type: "SUCCESS" | "ERROR", text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const loadAll = async () => {
    setLoading(true);
    const [whList, brList, prList, poList, grnList] = await Promise.all([
      fetchWarehouses(resolvedSlug),
      fetchTenantBranches(resolvedSlug),
      fetchPurchaseRequests(resolvedSlug),
      fetchPurchaseOrders(resolvedSlug),
      fetchGoodsReceipts(resolvedSlug),
    ]);
    setWarehouses(whList);
    setBranches(brList);
    setRequests(prList);
    setOrders(poList);
    setReceipts(grnList);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
  }, [resolvedSlug]);

  const getWarehouseName = (id: string) =>
    warehouses.find((w) => w.id === id)?.warehouse_name || id || "المستودع الرئيسي";

  const getSupplierName = (id: string) =>
    vendors.find((v) => v.id === id)?.nameAr || vendors.find((v) => v.id === id)?.name || id;

  const getBranchName = (id: string) =>
    branches.find((b) => b.id === id)?.nameAr || id;

  const branchWarehouseIds = new Set(
    warehouses
      .filter((w) => !selectedBranchId || selectedBranchId === "ALL" || w.branch_id === selectedBranchId)
      .map((w) => w.id)
  );
  const visibleRequests =
    selectedBranchId && selectedBranchId !== "ALL"
      ? requests.filter((r) => branchWarehouseIds.has(r.warehouse_id))
      : requests;
  const visibleOrders =
    selectedBranchId && selectedBranchId !== "ALL"
      ? orders.filter(
          (o) =>
            o.branch_id === selectedBranchId ||
            (o.warehouse_id ? branchWarehouseIds.has(o.warehouse_id) : false)
        )
      : orders;
  const visibleReceipts =
    selectedBranchId && selectedBranchId !== "ALL"
      ? receipts.filter((grn) => branchWarehouseIds.has(grn.warehouse_id))
      : receipts;

  // -------------------- PR Handlers --------------------
  const openCreatePrModal = () => {
    const activeWh =
      warehouses.find(
        (w) => w.is_active && (!selectedBranchId || selectedBranchId === "ALL" || w.branch_id === selectedBranchId)
      ) ||
      warehouses.find((w) => w.is_active) ||
      warehouses[0];
    setPrWarehouseId(activeWh?.id || "");
    setPrNotes("");
    const firstItem = inventoryItems[0];
    setPrItems(
      firstItem
        ? [
            {
              product_id: firstItem.id,
              product_name: firstItem.nameAr,
              code: firstItem.code,
              unit: firstItem.unit,
              quantity: 1,
              estimated_price: firstItem.costPrice || 0,
            },
          ]
        : []
    );
    setIsPrModalOpen(true);
  };

  const handleAddPrRow = () => {
    const firstItem = inventoryItems[0];
    setPrItems((prev) => [
      ...prev,
      {
        product_id: firstItem?.id || "",
        product_name: firstItem?.nameAr || "",
        code: firstItem?.code || "",
        unit: firstItem?.unit || "حبة",
        quantity: 1,
        estimated_price: firstItem?.costPrice || 0,
      },
    ]);
  };

  const handleSavePr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prWarehouseId || prItems.length === 0 || prItems.some((i) => !i.product_id || i.quantity <= 0)) {
      notify("ERROR", "يرجى اختيار المخزن وإضافة صنف واحد على الأقل بكمية صحيحة.");
      return;
    }
    setPrSubmitting(true);
    try {
      const { data } = await createPurchaseRequest(
        {
          warehouse_id: prWarehouseId,
          notes: prNotes,
          items: prItems,
        },
        resolvedSlug
      );
      setRequests((prev) => [data, ...prev]);
      setIsPrModalOpen(false);
      notify("SUCCESS", `✅ تم إنشاء طلب الشراء (${data.request_number}) بنجاح.`);
    } finally {
      setPrSubmitting(false);
    }
  };

  const handleApprovePr = async (pr: PurchaseRequestRecord) => {
    await approvePurchaseRequest(pr.id, resolvedSlug);
    setRequests((prev) =>
      prev.map((item) => (item.id === pr.id ? { ...item, status: "APPROVED" } : item))
    );
    notify("SUCCESS", `✅ تم اعتماد طلب الشراء (${pr.request_number}) وتغيير حالته إلى APPROVED.`);
  };

  // -------------------- PO Handlers --------------------
  const approvedRequests = requests.filter((r) => r.status === "APPROVED");

  const applyRequestToPoForm = (prId: string) => {
    setPoSelectedRequestId(prId);
    const pr = requests.find((r) => r.id === prId);
    if (!pr) return;
    const wh = warehouses.find((w) => w.id === pr.warehouse_id);
    if (wh?.branch_id) setPoBranchId(wh.branch_id);
    setPoItemsForm(
      (pr.items || []).map((it) => {
        const inv = inventoryItems.find((x) => x.id === it.product_id);
        return {
          product_id: it.product_id,
          product_name: it.product_name || inv?.nameAr || "صنف",
          quantity: Number(it.quantity || 1),
          unit_price: Number(it.estimated_price || inv?.costPrice || 0),
        };
      })
    );
  };

  const openCreatePoModal = (preselectedRequest?: PurchaseRequestRecord) => {
    const targetPr = preselectedRequest || approvedRequests[0];
    setPoSupplierId(vendors[0]?.id || "");
    setPoBranchId(branches[0]?.id || "BR-SANAA-MAIN");
    setPoNotes("");
    if (targetPr) {
      applyRequestToPoForm(targetPr.id);
    } else {
      setPoSelectedRequestId("");
      setPoItemsForm([]);
    }
    setIsPoModalOpen(true);
  };

  const handleSavePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poSelectedRequestId || !poSupplierId || !poBranchId || poItemsForm.length === 0) {
      notify("ERROR", "يرجى اختيار طلب شراء معتمد والمورد والفرع.");
      return;
    }
    const pr = requests.find((r) => r.id === poSelectedRequestId);
    setPoSubmitting(true);
    try {
      const { data } = await createPurchaseOrderFromRequest(
        {
          supplier_id: poSupplierId,
          branch_id: poBranchId,
          warehouse_id: pr?.warehouse_id,
          request_id: poSelectedRequestId,
          notes: poNotes,
          items: poItemsForm,
        },
        resolvedSlug
      );
      setOrders((prev) => [data, ...prev]);
      setRequests((prev) =>
        prev.map((r) => (r.id === poSelectedRequestId ? { ...r, status: "CONVERTED" } : r))
      );
      setIsPoModalOpen(false);
      onChangeSection("PURCHASE_ORDERS");
      notify("SUCCESS", `✅ تم إنشاء أمر الشراء (${data.po_number}) بنجاح.`);
    } finally {
      setPoSubmitting(false);
    }
  };

  const handleSendPo = async (po: PurchaseOrderRecord) => {
    await sendPurchaseOrderToSupplier(po.id, resolvedSlug);
    setOrders((prev) => prev.map((p) => (p.id === po.id ? { ...p, status: "SENT" } : p)));
    notify("SUCCESS", `✅ تم إرسال أمر الشراء (${po.po_number}) للمورد وتحديث حالته إلى SENT.`);
  };

  // -------------------- GRN Handlers --------------------
  const receivableOrders = visibleOrders.filter(
    (o) => o.status === "SENT" || o.status === "PARTIALLY_RECEIVED"
  );

  const openCreateGrnModal = (preselectedPo?: PurchaseOrderRecord) => {
    const targetPo = preselectedPo || receivableOrders[0];
    if (!targetPo) {
      notify("ERROR", "لا توجد أوامر شراء مرسلة (SENT) جاهزة للاستلام حالياً.");
      return;
    }
    setGrnPo(targetPo);
    const defaultWh =
      targetPo.warehouse_id ||
      warehouses.find((w) => w.branch_id === targetPo.branch_id)?.id ||
      warehouses[0]?.id ||
      "";
    setGrnWarehouseId(defaultWh);
    setGrnNotes("");
    setGrnLines(
      (targetPo.items || []).map((it) => {
        const remaining = Math.max(0, Number(it.quantity || 0) - Number(it.received_quantity || 0));
        return {
          po_item_id: it.id,
          product_id: it.product_id,
          product_name: it.product_name || inventoryItems.find((x) => x.id === it.product_id)?.nameAr || it.product_id,
          ordered_qty: Number(it.quantity || 0),
          prev_received: Number(it.received_quantity || 0),
          unit_price: Number(it.unit_price || 0),
          received_qty: remaining,
          rejected_qty: 0,
        };
      })
    );
    setIsGrnModalOpen(true);
  };

  const handleSubmitGrn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grnPo || !grnWarehouseId) {
      notify("ERROR", "يرجى تحديد أمر الشراء والمخزن المستلم.");
      return;
    }
    const totalEntered = grnLines.reduce((s, l) => s + l.received_qty + l.rejected_qty, 0);
    if (totalEntered <= 0) {
      notify("ERROR", "يرجى إدخال كمية مستلمة أو مرفوضة أكبر من صفر.");
      return;
    }

    setGrnSubmitting(true);
    try {
      const result = await handleCompleteGRN(
        {
          po: grnPo,
          warehouse_id: grnWarehouseId,
          supplierName: getSupplierName(grnPo.supplier_id),
          currency: displayCurrency,
          notes: grnNotes,
          lines: grnLines.map((l) => ({
            po_item_id: l.po_item_id,
            product_id: l.product_id,
            product_name: l.product_name,
            unit_price: l.unit_price,
            received_qty: l.received_qty,
            rejected_qty: l.rejected_qty,
          })),
        },
        resolvedSlug
      );

      setReceipts((prev) => [result.grn, ...prev]);
      setOrders((prev) =>
        prev.map((po) =>
          po.id === grnPo.id
            ? {
                ...po,
                status: result.updatedPoStatus,
                items: po.items.map((it) => {
                  const line = grnLines.find((l) => l.po_item_id === it.id);
                  return line
                    ? { ...it, received_quantity: it.received_quantity + line.received_qty }
                    : it;
                }),
              }
            : po
        )
      );
      onGrnCompleted?.({
        grnNumber: result.grn.grn_number,
        warehouseId: grnWarehouseId,
        totalReceivedValue: result.totalReceivedValue,
      });
      setIsGrnModalOpen(false);
      notify(
        "SUCCESS",
        `✅ تم إتمام سند الاستلام (${result.grn.grn_number})، تحديث المخزون، وترحيل القيد المحاسبي (${result.journalEntryNumber || "بدون قيمة"}) بنجاح.`
      );
    } finally {
      setGrnSubmitting(false);
    }
  };

  const poTotalPreview = poItemsForm.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.unit_price || 0), 0);

  return (
    <div className="space-y-4">
      {/* Sub-navigation bar for documentary cycle */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 p-3.5 rounded-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeSection("PURCHASE_REQUESTS")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              section === "PURCHASE_REQUESTS"
                ? "bg-cyan-600 text-white shadow-md"
                : "bg-[#0A192F] text-slate-300 hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>1. طلبات الشراء ({visibleRequests.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSection("PURCHASE_ORDERS")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              section === "PURCHASE_ORDERS"
                ? "bg-indigo-600 text-white shadow-md"
                : "bg-[#0A192F] text-slate-300 hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>2. أوامر الشراء ({visibleOrders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSection("GOODS_RECEIPTS")}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              section === "GOODS_RECEIPTS"
                ? "bg-emerald-600 text-white shadow-md"
                : "bg-[#0A192F] text-slate-300 hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/50"
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            <span>3. استلام البضاعة GRN ({visibleReceipts.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {section === "PURCHASE_REQUESTS" && (
            <button
              type="button"
              onClick={openCreatePrModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء طلب شراء جديد</span>
            </button>
          )}
          {section === "PURCHASE_ORDERS" && (
            <button
              type="button"
              onClick={() => openCreatePoModal()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إنشاء أمر شراء من طلب معتمد</span>
            </button>
          )}
          {section === "GOODS_RECEIPTS" && (
            <button
              type="button"
              onClick={() => openCreateGrnModal()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل سند استلام بضاعة (GRN)</span>
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border flex items-center justify-between ${
            notice.type === "SUCCESS"
              ? "bg-emerald-950/80 text-emerald-300 border-emerald-500/40"
              : "bg-rose-950/80 text-rose-300 border-rose-500/40"
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12 bg-[#112240] rounded-2xl border border-[#1E3A8A]/50 text-slate-300 gap-2 text-xs">
          <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
          <span>جاري تحميل بيانات الدورة المستندية...</span>
        </div>
      ) : (
        <>
          {/* SECTION 1: PURCHASE REQUESTS */}
          {section === "PURCHASE_REQUESTS" && (
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden">
              {visibleRequests.length === 0 ? (
                <div className="p-10 text-center text-slate-400 text-xs space-y-2">
                  <ClipboardList className="w-10 h-10 mx-auto opacity-50 text-cyan-400" />
                  <p className="font-bold text-slate-200">لا توجد طلبات شراء مسجلة بعد</p>
                  <p>ابدأ بإنشاء طلب شراء لتحديد المخزن والأصناف والكميات المطلوبة.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]/50 font-bold">
                        <th className="p-3.5">رقم الطلب</th>
                        <th className="p-3.5">المخزن الطالب</th>
                        <th className="p-3.5">الأصناف والكميات</th>
                        <th className="p-3.5">ملاحظات</th>
                        <th className="p-3.5">الحالة</th>
                        <th className="p-3.5 text-center">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30">
                      {visibleRequests.map((pr) => (
                        <tr key={pr.id} className="hover:bg-[#1E3A8A]/20">
                          <td className="p-3.5 font-mono font-bold text-cyan-300">{pr.request_number}</td>
                          <td className="p-3.5 font-bold text-slate-100">{getWarehouseName(pr.warehouse_id)}</td>
                          <td className="p-3.5">
                            <div className="space-y-1">
                              {(pr.items || []).map((it, idx) => (
                                <div key={idx} className="text-[11px] text-slate-200">
                                  • {it.product_name} <span className="font-mono text-cyan-400 font-bold">({it.quantity} {it.unit || "حبة"})</span>
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="p-3.5 text-slate-400">{pr.notes || "-"}</td>
                          <td className="p-3.5">
                            {pr.status === "DRAFT" && (
                              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">مسودة (DRAFT)</span>
                            )}
                            {pr.status === "APPROVED" && (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">معتمد (APPROVED)</span>
                            )}
                            {pr.status === "CONVERTED" && (
                              <span className="px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-bold">محوّل لأمر شراء</span>
                            )}
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-2">
                              {pr.status === "DRAFT" && (
                                <button
                                  type="button"
                                  onClick={() => handleApprovePr(pr)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>اعتماد</span>
                                </button>
                              )}
                              {pr.status === "APPROVED" && (
                                <button
                                  type="button"
                                  onClick={() => openCreatePoModal(pr)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition cursor-pointer"
                                >
                                  <ShoppingCart className="w-3.5 h-3.5" />
                                  <span>إصدار أمر شراء</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SECTION 2: PURCHASE ORDERS */}
          {section === "PURCHASE_ORDERS" && (
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden">
              {visibleOrders.length === 0 ? (
                <div className="p-10 text-center text-slate-400 text-xs space-y-2">
                  <ShoppingCart className="w-10 h-10 mx-auto opacity-50 text-indigo-400" />
                  <p className="font-bold text-slate-200">لا توجد أوامر شراء مسجلة بعد</p>
                  <p>اعتمد طلب شراء أولاً ثم أصدر أمر شراء للمورد مع تسعير البنود.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]/50 font-bold">
                        <th className="p-3.5">رقم أمر الشراء</th>
                        <th className="p-3.5">المورد</th>
                        <th className="p-3.5">الفرع</th>
                        <th className="p-3.5">البنود والكمية المستلمة</th>
                        <th className="p-3.5">الإجمالي</th>
                        <th className="p-3.5">الحالة</th>
                        <th className="p-3.5 text-center">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30">
                      {visibleOrders.map((po) => (
                        <tr key={po.id} className="hover:bg-[#1E3A8A]/20">
                          <td className="p-3.5 font-mono font-bold text-indigo-300">{po.po_number}</td>
                          <td className="p-3.5 font-bold text-slate-100">{getSupplierName(po.supplier_id)}</td>
                          <td className="p-3.5 text-slate-300">{getBranchName(po.branch_id)}</td>
                          <td className="p-3.5">
                            <div className="space-y-1">
                              {(po.items || []).map((it) => (
                                <div key={it.id} className="text-[11px] text-slate-200">
                                  • {it.product_name || it.product_id}: <span className="font-mono text-indigo-300">{it.received_quantity}/{it.quantity}</span> × {formatMoney(it.unit_price, displayCurrency, currencies)}
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className="p-3.5 font-mono font-bold text-emerald-400">
                            {formatMoney(po.total_amount, displayCurrency, currencies)}
                          </td>
                          <td className="p-3.5">
                            {po.status === "DRAFT" && (
                              <span className="px-2.5 py-1 rounded-full bg-slate-700/60 text-slate-200 border border-slate-600 font-bold">مسودة (DRAFT)</span>
                            )}
                            {po.status === "SENT" && (
                              <span className="px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-300 border border-blue-500/30 font-bold">مرسل للمورد (SENT)</span>
                            )}
                            {po.status === "PARTIALLY_RECEIVED" && (
                              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-bold">استلام جزئي</span>
                            )}
                            {po.status === "RECEIVED" && (
                              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">تم الاستلام بالكامل</span>
                            )}
                          </td>
                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-2 flex-wrap">
                              {po.status === "DRAFT" && (
                                <button
                                  type="button"
                                  onClick={() => handleSendPo(po)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold transition cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  <span>إرسال للمورد</span>
                                </button>
                              )}
                              {(po.status === "SENT" || po.status === "PARTIALLY_RECEIVED") && (
                                <button
                                  type="button"
                                  onClick={() => openCreateGrnModal(po)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition cursor-pointer"
                                >
                                  <PackageCheck className="w-3.5 h-3.5" />
                                  <span>استلام بضاعة</span>
                                </button>
                              )}
                              {(po.status === "RECEIVED" || po.status === "PARTIALLY_RECEIVED") && onConvertPoToInvoice && (
                                <button
                                  type="button"
                                  onClick={() => onConvertPoToInvoice(po)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold transition cursor-pointer"
                                >
                                  <Receipt className="w-3.5 h-3.5" />
                                  <span>تحويل لفاتورة</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: GOODS RECEIPTS (GRN) */}
          {section === "GOODS_RECEIPTS" && (
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl overflow-hidden">
              {visibleReceipts.length === 0 ? (
                <div className="p-10 text-center text-slate-400 text-xs space-y-2">
                  <PackageCheck className="w-10 h-10 mx-auto opacity-50 text-emerald-400" />
                  <p className="font-bold text-slate-200">لا توجد سندات استلام بضاعة (GRN) بعد</p>
                  <p>عند استلام أمر شراء مرسل سيتم تحديث المخزون وإنشاء القيد المحاسبي تلقائياً.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="bg-[#0A192F] text-slate-300 border-b border-[#1E3A8A]/50 font-bold">
                        <th className="p-3.5">رقم سند الاستلام</th>
                        <th className="p-3.5">أمر الشراء</th>
                        <th className="p-3.5">المخزن المستلم</th>
                        <th className="p-3.5">تفاصيل المستلم / المرفوض</th>
                        <th className="p-3.5">القيد المحاسبي الآلي</th>
                        <th className="p-3.5">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E3A8A]/30">
                      {visibleReceipts.map((grn) => {
                        const linkedPo = orders.find((o) => o.id === grn.po_id);
                        return (
                          <tr key={grn.id} className="hover:bg-[#1E3A8A]/20">
                            <td className="p-3.5 font-mono font-bold text-emerald-300">{grn.grn_number}</td>
                            <td className="p-3.5 font-mono text-indigo-300">{linkedPo?.po_number || grn.po_id}</td>
                            <td className="p-3.5 font-bold text-slate-100">{getWarehouseName(grn.warehouse_id)}</td>
                            <td className="p-3.5">
                              <div className="space-y-1">
                                {(grn.items || []).map((it) => (
                                  <div key={it.id} className="text-[11px] text-slate-200">
                                    • {it.product_name || it.product_id}: <span className="text-emerald-400 font-bold">مستلم {it.received_qty}</span>
                                    {it.rejected_qty > 0 && (
                                      <span className="text-rose-400 font-bold mr-2">| مرفوض {it.rejected_qty}</span>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="p-3.5">
                              {grn.journal_entry_id ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-950 text-teal-300 border border-teal-700/60 font-mono font-bold">
                                  <FileCheck2 className="w-3.5 h-3.5" />
                                  <span>{grn.journal_entry_id}</span>
                                </span>
                              ) : (
                                <span className="text-slate-500">-</span>
                              )}
                            </td>
                            <td className="p-3.5">
                              <span
                                className={`px-2.5 py-1 rounded-full font-bold border ${
                                  grn.status === "COMPLETED"
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                    : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                }`}
                              >
                                {grn.status === "COMPLETED" ? "مكتمل" : "استلام جزئي"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* MODAL 1: CREATE PURCHASE REQUEST */}
      {isPrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/50">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-cyan-400" />
                <span>إنشاء طلب شراء جديد (Purchase Request)</span>
              </h3>
              <button type="button" onClick={() => setIsPrModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePr} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">المخزن الطالب للبضاعة *</label>
                <select
                  value={prWarehouseId}
                  onChange={(e) => setPrWarehouseId(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                  required
                >
                  <option value="">-- اختر المخزن --</option>
                  {warehouses.filter((w) => w.is_active).map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      {wh.warehouse_name} ({getBranchName(wh.branch_id)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-slate-300 font-bold">الأصناف والكميات المطلوبة:</label>
                  <button
                    type="button"
                    onClick={handleAddPrRow}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600/20 text-cyan-300 border border-cyan-500/40 font-bold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة صنف</span>
                  </button>
                </div>
                {prItems.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#0A192F] p-2.5 rounded-xl border border-[#1E3A8A]/40">
                    <div className="col-span-7">
                      <select
                        value={row.product_id}
                        onChange={(e) => {
                          const inv = inventoryItems.find((x) => x.id === e.target.value);
                          setPrItems((prev) =>
                            prev.map((p, i) =>
                              i === idx
                                ? {
                                    ...p,
                                    product_id: e.target.value,
                                    product_name: inv?.nameAr || "",
                                    code: inv?.code || "",
                                    unit: inv?.unit || "حبة",
                                    estimated_price: inv?.costPrice || 0,
                                  }
                                : p
                            )
                          );
                        }}
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 text-white rounded-lg p-2"
                        required
                      >
                        <option value="">-- اختر الصنف --</option>
                        {inventoryItems.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.nameAr} ({inv.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4">
                      <input
                        type="number"
                        min={1}
                        value={row.quantity}
                        onChange={(e) => {
                          const qty = Math.max(1, Number(e.target.value) || 0);
                          setPrItems((prev) => prev.map((p, i) => (i === idx ? { ...p, quantity: qty } : p)));
                        }}
                        placeholder="الكمية"
                        className="w-full bg-[#112240] border border-[#1E3A8A]/50 text-white rounded-lg p-2 font-mono font-bold"
                        required
                      />
                    </div>
                    <div className="col-span-1 text-center">
                      <button
                        type="button"
                        onClick={() => setPrItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-rose-400 hover:bg-rose-950 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">ملاحظات الطلب</label>
                <textarea
                  rows={2}
                  value={prNotes}
                  onChange={(e) => setPrNotes(e.target.value)}
                  placeholder="سبب الطلب أو الأولوية..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button type="button" onClick={() => setIsPrModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">
                  إلغاء
                </button>
                <button type="submit" disabled={prSubmitting} className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold">
                  {prSubmitting ? "جاري الحفظ..." : "حفظ طلب الشراء"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CREATE PURCHASE ORDER FROM APPROVED REQUEST */}
      {isPoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/50">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-indigo-400" />
                <span>إنشاء أمر شراء من طلب معتمد (Purchase Order)</span>
              </h3>
              <button type="button" onClick={() => setIsPoModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePo} className="p-5 space-y-4 text-xs">
              {approvedRequests.length === 0 ? (
                <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-700/50 text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>لا توجد طلبات شراء بحالة APPROVED حالياً. اعتمد طلب شراء أولاً.</span>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-300 font-bold mb-1">طلب الشراء المعتمد *</label>
                      <select
                        value={poSelectedRequestId}
                        onChange={(e) => applyRequestToPoForm(e.target.value)}
                        className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                        required
                      >
                        {approvedRequests.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.request_number} - {getWarehouseName(r.warehouse_id)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-300 font-bold mb-1">المورد (Supplier) *</label>
                      <select
                        value={poSupplierId}
                        onChange={(e) => setPoSupplierId(e.target.value)}
                        className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                        required
                      >
                        <option value="">-- اختر المورد --</option>
                        {vendors.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.nameAr || v.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-300 font-bold mb-1">الفرع *</label>
                      <select
                        value={poBranchId}
                        onChange={(e) => setPoBranchId(e.target.value)}
                        className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                        required
                      >
                        {branches.map((br) => (
                          <option key={br.id} value={br.id}>
                            {br.nameAr}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="border border-[#1E3A8A]/50 rounded-xl overflow-hidden">
                    <table className="w-full text-right">
                      <thead className="bg-[#0A192F] text-slate-300">
                        <tr>
                          <th className="p-2.5">الصنف</th>
                          <th className="p-2.5">الكمية</th>
                          <th className="p-2.5">سعر الشراء للوحدة</th>
                          <th className="p-2.5">الإجمالي</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E3A8A]/30">
                        {poItemsForm.map((it, idx) => (
                          <tr key={idx}>
                            <td className="p-2.5 font-bold text-white">{it.product_name}</td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={1}
                                value={it.quantity}
                                onChange={(e) => {
                                  const qty = Math.max(1, Number(e.target.value) || 0);
                                  setPoItemsForm((prev) => prev.map((p, i) => (i === idx ? { ...p, quantity: qty } : p)));
                                }}
                                className="w-24 bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-lg p-1.5 font-mono"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={it.unit_price}
                                onChange={(e) => {
                                  const price = Math.max(0, Number(e.target.value) || 0);
                                  setPoItemsForm((prev) => prev.map((p, i) => (i === idx ? { ...p, unit_price: price } : p)));
                                }}
                                className="w-32 bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-lg p-1.5 font-mono"
                                required
                              />
                            </td>
                            <td className="p-2.5 font-mono font-bold text-emerald-400">
                              {formatMoney(it.quantity * it.unit_price, displayCurrency, currencies)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/40">
                    <span className="text-slate-300 font-bold">إجمالي أمر الشراء:</span>
                    <span className="text-base font-mono font-black text-emerald-400">
                      {formatMoney(poTotalPreview, displayCurrency, currencies)}
                    </span>
                  </div>
                </>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button type="button" onClick={() => setIsPoModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">
                  إلغاء
                </button>
                {approvedRequests.length > 0 && (
                  <button type="submit" disabled={poSubmitting} className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold">
                    {poSubmitting ? "جاري الإنشاء..." : "إنشاء أمر الشراء"}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CREATE GOODS RECEIPT (GRN) */}
      {isGrnModalOpen && grnPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A192F]/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A]/50 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/50">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-emerald-400" />
                  <span>سند استلام بضاعة (GRN) لأمر الشراء {grnPo.po_number}</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">المورد: {getSupplierName(grnPo.supplier_id)}</p>
              </div>
              <button type="button" onClick={() => setIsGrnModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitGrn} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">أمر الشراء المرسل *</label>
                  <select
                    value={grnPo.id}
                    onChange={(e) => {
                      const nextPo = receivableOrders.find((o) => o.id === e.target.value);
                      if (nextPo) openCreateGrnModal(nextPo);
                    }}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                  >
                    {receivableOrders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.po_number} - {getSupplierName(o.supplier_id)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">المخزن المستلم للبضاعة *</label>
                  <select
                    value={grnWarehouseId}
                    onChange={(e) => setGrnWarehouseId(e.target.value)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                    required
                  >
                    <option value="">-- اختر المخزن --</option>
                    {warehouses.filter((w) => w.is_active).map((wh) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.warehouse_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
                <table className="w-full text-right">
                  <thead className="bg-[#0A192F] text-slate-300">
                    <tr>
                      <th className="p-2.5">الصنف</th>
                      <th className="p-2.5">المطلوب</th>
                      <th className="p-2.5">مستلم سابقاً</th>
                      <th className="p-2.5">الكمية المستلمة فعلياً</th>
                      <th className="p-2.5">الكمية المرفوضة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/30">
                    {grnLines.map((line, idx) => (
                      <tr key={line.po_item_id}>
                        <td className="p-2.5 font-bold text-white">{line.product_name}</td>
                        <td className="p-2.5 font-mono text-slate-300">{line.ordered_qty}</td>
                        <td className="p-2.5 font-mono text-cyan-400">{line.prev_received}</td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.received_qty}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setGrnLines((prev) => prev.map((l, i) => (i === idx ? { ...l, received_qty: val } : l)));
                            }}
                            className="w-28 bg-[#0A192F] border border-emerald-500/40 text-emerald-300 rounded-lg p-1.5 font-mono font-bold"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={line.rejected_qty}
                            onChange={(e) => {
                              const val = Math.max(0, Number(e.target.value) || 0);
                              setGrnLines((prev) => prev.map((l, i) => (i === idx ? { ...l, rejected_qty: val } : l)));
                            }}
                            className="w-28 bg-[#0A192F] border border-rose-500/40 text-rose-300 rounded-lg p-1.5 font-mono font-bold"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">ملاحظات الفحص والاستلام</label>
                <input
                  type="text"
                  value={grnNotes}
                  onChange={(e) => setGrnNotes(e.target.value)}
                  placeholder="حالة الطرود أو سبب الرفض إن وجد..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 text-white rounded-xl p-2.5"
                />
              </div>

              <div className="p-3 rounded-xl bg-teal-950/40 border border-teal-700/40 text-[11px] text-teal-300">
                عند الحفظ سيتم: (1) زيادة رصيد الأصناف بالمخزون، (2) تحديث الكمية المستلمة وحالة أمر الشراء، (3) إنشاء قيد محاسبي آلي (من حـ/ المخزون إلى حـ/ المورد).
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button type="button" onClick={() => setIsGrnModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">
                  إلغاء
                </button>
                <button type="submit" disabled={grnSubmitting} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold">
                  {grnSubmitting ? "جاري الترحيل..." : "تأكيد الاستلام والترحيل"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
