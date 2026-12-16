import React, { useState, useMemo, useEffect } from "react";
import { BackButton } from "./common/BackButton";
import {
  Building2, Plus, Search, Printer, Share2, Cloud, Trash2, CheckSquare,
  Phone, MapPin, X, CheckCircle2, ToggleLeft, ToggleRight, ChevronDown, ChevronUp, FileText
} from "lucide-react";
import { TenantIsolationService } from "../services/tenantIsolationService";
import {
  Account, CurrencyCode, CurrencyInfo, Vendor, Invoice, InventoryItem,
} from "../types/erp";
import { formatMoney } from "../services/erpStorage";
import { ColumnCustomizer, useColumnVisibility, ColumnDef } from "./ColumnCustomizer";
import { fetchVendors, createVendor, deleteVendor } from "../services/vendorService";
import { Toast } from "./Toast";
import { supabase } from "../lib/supabaseClient";
import { deductPoints, FUE_POINTS_COST, INSUFFICIENT_POINTS_MESSAGE } from "../services/fuePointsService";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";

function generateSafeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

interface VendorsAndAPViewProps {
  vendors: Vendor[];
  invoices: Invoice[];
  accounts: Account[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  inventoryItems?: InventoryItem[];
  onAddVendor: (vendor: Vendor | Vendor[] | any) => void;
  onSaveInvoice: (invoice: Invoice) => void;
  onPrintDocument: (docType: "INVOICE", data: any) => void;
  onShareDocument?: (data: any) => void;
  onOpenMohasibMigration?: () => void;
}

export const VendorsAndAPView: React.FC<VendorsAndAPViewProps> = ({
  vendors,
  invoices,
  accounts,
  currencies,
  displayCurrency,
  inventoryItems = [],
  onAddVendor,
  onSaveInvoice,
  onPrintDocument,
  onShareDocument,
  onOpenMohasibMigration,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"VENDORS" | "INVOICES" | "STATEMENTS">("VENDORS");
  const [statementVendorId, setStatementVendorId] = useState<string>(vendors[0]?.id || "");
  const [isDetailedVendorStmt, setIsDetailedVendorStmt] = useState<boolean>(false);
  const [expandedStmtRows, setExpandedStmtRows] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);

  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    setToast({ msg, type });
  };

  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [deletedVendorIds, setDeletedVendorIds] = useState<string[]>([]);

  const VENDOR_COLUMNS: ColumnDef[] = [
    { id: "code", label: "رمز المورد", locked: true },
    { id: "nameAr", label: "اسم المورد والشركة" },
    { id: "city", label: "المدينة" },
    { id: "phone", label: "رقم الهاتف" },
    { id: "currentBalance", label: "الرصيد الدائن القائم" },
    { id: "actions", label: "الإجراءات", locked: true },
  ];
  const { visibleColumns: vendVis, updateVisibility: updateVendVis, isVisible: isVendVis } = useColumnVisibility("vendors_list", VENDOR_COLUMNS);

  const INVOICE_COLUMNS: ColumnDef[] = [
    { id: "invoiceNumber", label: "رقم الفاتورة", locked: true },
    { id: "vendorName", label: "المورد" },
    { id: "date", label: "التاريخ" },
    { id: "totalAmount", label: "الإجمالي" },
    { id: "remainingAmount", label: "المتبقي" },
    { id: "status", label: "الحالة" },
    { id: "actions", label: "الإجراءات", locked: true },
  ];
  const { visibleColumns: invVis, updateVisibility: updateInvVis, isVisible: isInvVis } = useColumnVisibility("vendor_invoices_list", INVOICE_COLUMNS);

  React.useEffect(() => {
    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.resolveActiveTenant() ||
      "medo-tech";

    fetchVendors(activeSlug)
      .then((res) => {
        if (res.data && res.data.length > 0) {
          const fetched: Vendor[] = res.data.map((item: any) => ({
            id: item.id || generateSafeUuid(),
            code: item.code || "VEND-0000",
            nameAr: item.name || item.nameAr || "مورد",
            nameEn: item.nameEn || "",
            phone: item.phone || "",
            city: item.address || "صنعاء",
            currency: (item.currency as CurrencyCode) || "YER_SANAA",
            currentBalance: Number(item.balance || item.currentBalance || 0),
            glAccountId: item.glAccountId || "210101",
          }));
          const existingIds = new Set(vendors.map((v) => v.id));
          const newToMerge = fetched.filter((fv) => !existingIds.has(fv.id));
          if (newToMerge.length > 0) {
            onAddVendor(newToMerge);
          }
        }
      })
      .catch((err) => console.warn("Supabase vendors fetch fallback:", err));
  }, []);

  // جلب الفواتير والسندات من السحابة
  const [cloudInvoices, setCloudInvoices] = useState<any[]>([]);
  const [cloudVouchers, setCloudVouchers] = useState<any[]>([]);

  useEffect(() => {
    const fetchCloudData = async () => {
      const activeSlug =
        (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
        TenantIsolationService.resolveActiveTenant() ||
        "medo-tech";

      const { data: invData } = await supabase
        .from('invoices')
        .select('*')
        .eq('tenant_slug', activeSlug);
      if (invData) setCloudInvoices(invData);

      const { data: vchData } = await supabase
        .from('vouchers')
        .select('*')
        .eq('tenant_slug', activeSlug);
      if (vchData) setCloudVouchers(vchData);
    };
    fetchCloudData();
  }, []);

  const [vendNameAr, setVendNameAr] = useState("");
  const [vendNameEn, setVendNameEn] = useState("");
  const [vendPhone, setVendPhone] = useState("");
  const [vendCity, setVendCity] = useState("صنعاء");
  const [vendCurrency, setVendCurrency] = useState<CurrencyCode>("YER_SANAA");
  const [isSavingVendor, setIsSavingVendor] = useState(false);
  const [vendorModalError, setVendorModalError] = useState<string | null>(null);

  const handleSaveNewVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setVendorModalError(null);
    if (!vendNameAr.trim()) {
      const msg = "يرجى إدخال اسم المورد";
      setVendorModalError(msg);
      showToast(msg, "error");
      return;
    }

    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      TenantIsolationService.resolveActiveTenant() ||
      "medo-tech";

    setIsSavingVendor(true);
    try {
      const canDeduct = await deductPoints(activeSlug, FUE_POINTS_COST.ADD_SUPPLIER, "إضافة مورد");
      if (!canDeduct) {
        setVendorModalError(INSUFFICIENT_POINTS_MESSAGE);
        showToast(INSUFFICIENT_POINTS_MESSAGE, "error");
        return;
      }

      const nextCode = `VEND-${(vendors.length + 1).toString().padStart(4, "0")}`;
      const newVendor: Vendor = {
        id: generateSafeUuid(),
        code: nextCode,
        nameAr: vendNameAr.trim(),
        nameEn: vendNameEn.trim(),
        phone: vendPhone.trim(),
        city: vendCity,
        currency: vendCurrency,
        currentBalance: 0,
        glAccountId: "210101",
        createdAt: new Date().toISOString().slice(0, 10),
      };

      const res = await createVendor({ ...newVendor, tenant_slug: activeSlug });
      if (res.error) {
        console.error("خطأ الحفظ (VendorsAndAPView):", res.error);
        const errMsg = `فشل الحفظ: ${res.error.message || "تعذر حفظ المورد في قاعدة البيانات"}`;
        setVendorModalError(errMsg);
        showToast(errMsg, "error");
        return;
      }

      const savedVendor: Vendor = res.data?.id
        ? { ...newVendor, id: res.data.id, code: res.data.code || newVendor.code }
        : newVendor;

      onAddVendor(savedVendor);
      showToast("✅ تم حفظ المورد في السحابة بنجاح", "success");

      setShowAddVendorModal(false);
      setVendorModalError(null);
      setVendNameAr("");
      setVendNameEn("");
      setVendPhone("");
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (VendorsAndAPView):", err);
      const errMsg = `فشل الحفظ: ${err?.message || "خطأ في الاتصال بقاعدة البيانات"}`;
      setVendorModalError(errMsg);
      showToast(errMsg, "error");
    } finally {
      setIsSavingVendor(false);
    }
  };

  const filteredVendors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vendors
      .filter((v) => !deletedVendorIds.includes(v.id))
      .filter((v) => !q || v.nameAr.toLowerCase().includes(q) || v.code.toLowerCase().includes(q));
  }, [vendors, searchQuery, deletedVendorIds]);

  const purchaseInvoices = useMemo(() => {
    // دمج فواتير المتصفح مع فواتير السحابة
    const allInvoices = [...invoices, ...cloudInvoices];
    return allInvoices
      .filter((i) => i.type === "PURCHASE" || i.invoice_type === "PURCHASE")
      .map((inv: any) => ({
        ...inv,
        invoiceNumber: inv.invoiceNumber || inv.invoice_number,
        partyName: inv.partyName || inv.vendor_name || inv.customer_name,
        totalAmount: inv.totalAmount || inv.total_amount,
        remainingAmount: inv.remainingAmount || inv.remaining_amount,
        date: inv.date || inv.invoice_date,
        currency: inv.currency || 'YER_SANAA',
        status: inv.status || (inv.remaining_amount === 0 ? "PAID" : "UNPAID"),
      }));
  }, [invoices, cloudInvoices]);

  const getVendorStatementRows = (vendor: Vendor) => {
    const vInvoices = purchaseInvoices
      .filter((inv: any) => inv.vendorId === vendor.id || inv.partyId === vendor.id || inv.partyName === vendor.nameAr)
      .map((inv: any) => ({
        id: inv.id,
        date: inv.date || "",
        description: "فاتورة مشتريات",
        reference: inv.invoiceNumber,
        debit: 0,
        credit: Number(inv.totalAmount || 0),
      }));
    const vVouchers = cloudVouchers
      .filter((v: any) => v.vendor_id === vendor.id || v.beneficiary === vendor.nameAr)
      .map((v: any) => ({
        id: v.id,
        date: v.date || "",
        description: "سند صرف",
        reference: v.voucher_number || v.id,
        debit: Number(v.amount || 0),
        credit: 0,
      }));
    let running = 0;
    return [...vInvoices, ...vVouchers]
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .map((r) => {
        running += r.credit - r.debit;
        return { ...r, balance: running };
      });
  };

  const toggleSelectVendor = (id: string) => {
    setSelectedVendorIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedVendorIds.length === filteredVendors.length && filteredVendors.length > 0) {
      setSelectedVendorIds([]);
    } else {
      setSelectedVendorIds(filteredVendors.map((v) => v.id));
    }
  };

  const handleDeleteVendor = async (vendor: Vendor) => {
    const hasInvoices = invoices.some((i) => i.partyId === vendor.id || (i as any).vendorId === vendor.id);
    if (hasInvoices) {
      showToast(`لا يمكن حذف "${vendor.nameAr}" لوجود فواتير مسجلة باسمه`, "error");
      return;
    }
    const confirmed = window.confirm(`هل أنت متأكد من حذف المورد "${vendor.nameAr}" نهائياً؟`);
    if (!confirmed) return;

    try {
      const res = await deleteVendor(vendor.id);
      if (res?.error) {
        showToast("فشل الحذف من السحابة", "error");
        return;
      }
      setDeletedVendorIds((prev) => [...prev, vendor.id]);
      showToast(`✅ تم حذف المورد "${vendor.nameAr}" بنجاح`, "success");
    } catch {
      showToast("خطأ في الاتصال أثناء الحذف", "error");
    }
  };

  const handleBulkDelete = async () => {
    if (selectedVendorIds.length === 0) return;
    const confirmed = window.confirm(
      `هل أنت متأكد من حذف ${selectedVendorIds.length} مورد نهائياً؟\n⚠️ سيتم تخطي أي مورد لديه فواتير مسجلة.`
    );
    if (!confirmed) return;

    let successCount = 0;
    let failCount = 0;
    const idsToRemove: string[] = [];

    for (const id of selectedVendorIds) {
      const hasInvoices = invoices.some((i) => i.partyId === id || (i as any).vendorId === id);
      if (hasInvoices) {
        failCount++;
        continue;
      }
      try {
        const res = await deleteVendor(id);
        if (res?.error) failCount++;
        else {
          successCount++;
          idsToRemove.push(id);
        }
      } catch {
        failCount++;
      }
    }

    setDeletedVendorIds((prev) => [...prev, ...idsToRemove]);
    setSelectedVendorIds([]);

    if (successCount > 0) {
      showToast(`✅ تم حذف ${successCount} مورد بنجاح${failCount > 0 ? ` (تخطي ${failCount})` : ""}`, "success");
    } else {
      showToast(`تم تخطي ${failCount} مورد لوجود فواتير أو خطأ في الاتصال`, "error");
    }
  };

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات الموردين...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("VENDORS_AP")) {
    return (
      <Unauthorized
        moduleKey="VENDORS_AP"
        moduleName="الموردين والذمم الدائنة"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 space-y-5 animate-in fade-in p-1 sm:p-2" dir="rtl">
      
      {/* Header Bar */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#C9A227]" />
            <h2 className="text-base font-bold text-white">إدارة الموردين وحسابات الدائنين (AP)</h2>
          </div>
          <p className="text-xs text-slate-200 mt-1">دليل الموردين، فواتير المشتريات، والأرصدة الدائنة</p>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          <BackButton className="min-h-[40px] px-3 whitespace-nowrap" />
          <button
            onClick={() => setShowAddVendorModal(true)}
            className="min-h-[40px] flex items-center justify-center gap-1.5 px-3 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مورد جديد</span>
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 bg-[#112240] border border-[#1E3A8A]/50 p-1.5 rounded-xl text-xs">
          {[
            { id: "VENDORS", label: "دليل الموردين" },
            { id: "INVOICES", label: "فواتير المشتريات" },
            { id: "STATEMENTS", label: "كشوفات الحساب" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`min-h-[40px] px-3 rounded-lg whitespace-nowrap font-bold transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#C9A227] text-[#0A192F] border border-[#C9A227]"
                  : "text-slate-200 hover:text-white hover:bg-[#0A192F]/60 border border-transparent"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <ColumnCustomizer
            tableKey="vendors_list"
            columns={VENDOR_COLUMNS}
            visibleColumns={vendVis}
            onChange={updateVendVis}
          />
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="بحث بالاسم أو الكود..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl pr-9 pl-3 py-1.5 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227] transition-colors"
            />
          </div>
        </div>
      </div>

      {/* VENDORS TABLE */}
      {activeTab === "VENDORS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl shadow-xl overflow-hidden">
          <div className="overflow-x-auto min-w-0">
            <table className="min-w-[900px] text-right text-sm text-slate-200 bg-[#112240]">
              <thead>
                <tr className="text-[#C9A227] border-b border-[#1E3A8A] bg-[#0A192F] font-bold">
                  <th className="py-4 px-2 text-center w-10">
                    <input
                      type="checkbox"
                      checked={filteredVendors.length > 0 && selectedVendorIds.length === filteredVendors.length}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 rounded bg-slate-800 border-slate-600 accent-[#C9A227] cursor-pointer"
                      title="تحديد الكل"
                    />
                  </th>
                  {isVendVis("code") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] whitespace-nowrap">رمز المورد</th>}
                  {isVendVis("nameAr") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] whitespace-nowrap">اسم المورد</th>}
                  {isVendVis("city") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] whitespace-nowrap">المدينة</th>}
                  {isVendVis("phone") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] whitespace-nowrap">الهاتف</th>}
                  {isVendVis("currentBalance") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-left whitespace-nowrap">الرصيد الدائن القائم</th>}
                  {isVendVis("actions") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-center whitespace-nowrap">الإجراءات</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {filteredVendors.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">لا يوجد موردون مطابقون</td>
                  </tr>
                ) : (
                  filteredVendors.map((v) => (
                    <tr key={v.id} className="hover:bg-[#1E3A8A]/30 transition-colors bg-[#112240]">
                      <td className="py-4 px-2 text-center">
                        <input
                          type="checkbox"
                          checked={selectedVendorIds.includes(v.id)}
                          onChange={() => toggleSelectVendor(v.id)}
                          className="w-4 h-4 rounded bg-slate-800 border-slate-600 accent-[#C9A227] cursor-pointer"
                        />
                      </td>
                      {isVendVis("code") && <td className="py-4 px-4 font-mono font-bold text-[#C9A227] text-sm">{v.code}</td>}
                      {isVendVis("nameAr") && (
                        <td className="py-4 px-4 text-slate-100 font-semibold">
                          <div className="flex items-center gap-1.5">
                            {v.nameAr}
                            <span title="محفوظ سحابياً">
                              <Cloud className="w-3.5 h-3.5 text-emerald-500" />
                            </span>
                          </div>
                        </td>
                      )}
                      {isVendVis("city") && <td className="py-4 px-4 text-slate-200">{v.city}</td>}
                      {isVendVis("phone") && <td className="py-4 px-4 font-mono text-slate-200">{v.phone || "-"}</td>}
                      {isVendVis("currentBalance") && (
                        <td className={`py-4 px-4 text-left font-mono tabular-nums font-bold ${(v.currentBalance || 0) < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                          {formatMoney(v.currentBalance || 0, v.currency, currencies)}
                        </td>
                      )}
                      {isVendVis("actions") && (
                        <td className="py-4 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            {onShareDocument && (
                              <button
                                onClick={() => onShareDocument({ type: "VOUCHER", data: v, recipientName: v.nameAr })}
                                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-[#0A192F] text-emerald-400 border border-[#1E3A8A]/50 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                                title="مشاركة كشف الحساب"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() =>
                                onPrintDocument("INVOICE", {
                                  ...v,
                                  documentKind: "STATEMENT",
                                  partyType: "VENDOR",
                                  statementRows: getVendorStatementRows(v),
                                })
                              }
                              className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                              title="كشف حساب المورد"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>كشف حساب</span>
                            </button>
                            <button
                              onClick={() => handleDeleteVendor(v)}
                              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                              title="حذف المورد"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INVOICES TABLE */}
      {activeTab === "INVOICES" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl shadow-xl overflow-hidden">
          <div className="overflow-x-auto min-w-0">
            <table className="min-w-[900px] text-right text-sm text-slate-200 bg-[#112240]">
              <thead>
                <tr className="text-[#C9A227] border-b border-[#1E3A8A] bg-[#0A192F] font-bold">
                  {isInvVis("invoiceNumber") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] whitespace-nowrap">رقم الفاتورة</th>}
                  {isInvVis("vendorName") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] whitespace-nowrap">المورد</th>}
                  {isInvVis("date") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] whitespace-nowrap">التاريخ</th>}
                  {isInvVis("totalAmount") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-left whitespace-nowrap">الإجمالي</th>}
                  {isInvVis("remainingAmount") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-left whitespace-nowrap">المتبقي</th>}
                  {isInvVis("status") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-center whitespace-nowrap">الحالة</th>}
                  {isInvVis("actions") && <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-center whitespace-nowrap">الإجراءات</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {purchaseInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400 font-medium">لا توجد فواتير مشتريات مسجلة</td>
                  </tr>
                ) : (
                  purchaseInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-[#1E3A8A]/30 transition-colors bg-[#112240]">
                      {isInvVis("invoiceNumber") && <td className="py-4 px-4 font-mono font-bold text-[#C9A227] text-sm">{inv.invoiceNumber}</td>}
                      {isInvVis("vendorName") && <td className="py-4 px-4 text-slate-100 font-semibold">{inv.partyName || "مورد"}</td>}
                      {isInvVis("date") && <td className="py-4 px-4 text-slate-300">{inv.date}</td>}
                      {isInvVis("totalAmount") && <td className="py-4 px-4 text-left font-mono tabular-nums font-bold text-slate-200">{formatMoney(inv.totalAmount, inv.currency, currencies)}</td>}
                      {isInvVis("remainingAmount") && <td className={`py-4 px-4 text-left font-mono tabular-nums font-bold ${(inv.remainingAmount || 0) > 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(inv.remainingAmount, inv.currency, currencies)}</td>}
                      {isInvVis("status") && (
                        <td className="py-4 px-4 text-center">
                          <span className={`text-xs px-2.5 py-1 rounded-md font-bold ${inv.status === "PAID" ? "bg-emerald-950/60 text-emerald-400 border border-emerald-600/50" : "bg-amber-950/60 text-amber-400 border border-amber-600/50"}`}>
                            {inv.status === "PAID" ? "مدفوعة" : "غير مدفوعة"}
                          </span>
                        </td>
                      )}
                      {isInvVis("actions") && (
                        <td className="py-4 px-4 text-center">
                          <button onClick={() => onPrintDocument("INVOICE", inv)} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-[#0A192F] text-slate-300 hover:text-white transition-colors">
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VENDOR STATEMENTS TAB */}
      {activeTab === "STATEMENTS" && (
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl shadow-xl p-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#C9A227]" />
                <span>اختر المورد:</span>
              </label>
              <select
                value={statementVendorId}
                onChange={(e) => setStatementVendorId(e.target.value)}
                className="min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-4 py-2 text-xs text-slate-200 min-w-[210px] focus:outline-none focus:border-[#C9A227]"
              >
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nameAr}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setIsDetailedVendorStmt((prev) => !prev)}
                className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition whitespace-nowrap cursor-pointer ${
                  isDetailedVendorStmt
                    ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                    : "bg-[#0A192F] text-slate-200 border-[#1E3A8A]/60 hover:text-white"
                }`}
              >
                {isDetailedVendorStmt ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                <span>كشف تفصيلي</span>
              </button>
            </div>

            {(() => {
              const selectedVendor = vendors.find((v) => v.id === statementVendorId) || vendors[0];
              if (!selectedVendor) return null;
              const bal = Number(selectedVendor.currentBalance || 0);
              return (
                <div className="flex flex-wrap items-center gap-2 text-xs bg-[#0A192F] px-3 py-2 rounded-xl border border-[#1E3A8A]/50">
                  <span className="text-slate-200">الرصيد الدائن:</span>
                  <span className={`font-mono font-bold tabular-nums ${bal < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                    {formatMoney(bal, selectedVendor.currency || displayCurrency, currencies)}
                  </span>
                  {onShareDocument && (
                    <button
                      type="button"
                      onClick={() => onShareDocument({ type: "STATEMENT", data: selectedVendor, recipientName: selectedVendor.nameAr })}
                      className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center p-1.5 rounded-lg bg-[#112240] text-emerald-400 border border-[#1E3A8A]/50 hover:bg-emerald-600 hover:text-white transition-colors"
                      title="مشاركة كشف الحساب"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onPrintDocument("INVOICE", {
                        ...selectedVendor,
                        documentKind: "STATEMENT",
                        partyType: "VENDOR",
                        statementRows: getVendorStatementRows(selectedVendor),
                      })
                    }
                    className="min-h-[40px] px-3 py-1.5 bg-[#C9A227] text-[#0A192F] rounded-lg hover:bg-[#b59020] flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> طباعة
                  </button>
                </div>
              );
            })()}
          </div>

          <div className="border border-[#1E3A8A]/50 rounded-xl overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3 whitespace-nowrap">التاريخ</th>
                  <th className="p-3 whitespace-nowrap">نوع الحركة</th>
                  <th className="p-3 whitespace-nowrap">المرجع</th>
                  <th className="p-3 whitespace-nowrap">مدين (سداد)</th>
                  <th className="p-3 whitespace-nowrap">دائن (فاتورة شراء)</th>
                  <th className="p-3 whitespace-nowrap">الرصيد التراكمي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {(() => {
                  const selectedVendor = vendors.find((v) => v.id === statementVendorId) || vendors[0];
                  if (!selectedVendor) {
                    return <tr><td colSpan={6} className="p-8 text-center text-slate-400">لا يوجد موردون</td></tr>;
                  }
                  const vInvoices = purchaseInvoices
                    .filter((inv: any) => inv.vendorId === selectedVendor.id || inv.partyId === selectedVendor.id || inv.partyName === selectedVendor.nameAr)
                    .map((inv: any) => ({
                      id: inv.id,
                      date: inv.date || "",
                      type: "فاتورة مشتريات",
                      ref: inv.invoiceNumber,
                      debit: 0,
                      credit: Number(inv.totalAmount || 0),
                      items: Array.isArray(inv.items) ? inv.items : [],
                    }));
                  const vVouchers = cloudVouchers
                    .filter((v: any) => v.vendor_id === selectedVendor.id || v.beneficiary === selectedVendor.nameAr)
                    .map((v: any) => ({
                      id: v.id,
                      date: v.date || "",
                      type: "سند صرف",
                      ref: v.voucher_number || v.id,
                      debit: Number(v.amount || 0),
                      credit: 0,
                      items: [],
                    }));
                  const rows = [...vInvoices, ...vVouchers].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                  if (rows.length === 0) {
                    return <tr><td colSpan={6} className="p-8 text-center text-slate-400">لا توجد حركات مسجلة لهذا المورد</td></tr>;
                  }
                  let running = 0;
                  return rows.map((row: any) => {
                    running += row.credit - row.debit;
                    const showItems = isDetailedVendorStmt || Boolean(expandedStmtRows[row.id]);
                    return (
                      <React.Fragment key={row.id}>
                        <tr className="hover:bg-[#1E3A8A]/30 transition-colors">
                          <td className="p-3 text-slate-300 font-mono">{row.date}</td>
                          <td className="p-3 font-bold text-white">
                            <div className="flex items-center gap-1.5">
                              <span>{row.type}</span>
                              {row.items.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setExpandedStmtRows((prev) => ({ ...prev, [row.id]: !prev[row.id] }))}
                                  className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-flex items-center gap-0.5"
                                >
                                  <span>{row.items.length} أصناف</span>
                                  {showItems ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="p-3 font-mono text-amber-300">{row.ref}</td>
                          <td className="p-3 font-mono tabular-nums text-emerald-400">{row.debit > 0 ? formatMoney(row.debit, displayCurrency, currencies) : "-"}</td>
                          <td className="p-3 font-mono tabular-nums text-rose-400">{row.credit > 0 ? formatMoney(row.credit, displayCurrency, currencies) : "-"}</td>
                          <td className={`p-3 font-mono tabular-nums font-bold ${running < 0 ? "text-rose-400" : "text-emerald-400"}`}>{formatMoney(running, displayCurrency, currencies)}</td>
                        </tr>
                        {showItems && row.items.length > 0 && (
                          <tr className="bg-[#0A192F]/90">
                            <td colSpan={6} className="px-6 py-2.5">
                              <div className="rounded-lg border border-[#1E3A8A]/50 overflow-x-auto">
                                <table className="w-full text-[11px] text-right">
                                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                                    <tr>
                                      <th className="px-3 py-1.5 whitespace-nowrap">الصنف</th>
                                      <th className="px-3 py-1.5 whitespace-nowrap">الكمية</th>
                                      <th className="px-3 py-1.5 whitespace-nowrap">سعر الوحدة</th>
                                      <th className="px-3 py-1.5 whitespace-nowrap">الإجمالي</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-[#1E3A8A]/30 text-slate-200">
                                    {row.items.map((it: any, i: number) => (
                                      <tr key={i} className="hover:bg-[#1E3A8A]/30 transition-colors">
                                        <td className="px-3 py-1.5 font-semibold">{it.description}</td>
                                        <td className="px-3 py-1.5 font-mono">{it.quantity}</td>
                                        <td className="px-3 py-1.5 font-mono">{formatMoney(it.unitPrice || 0, displayCurrency, currencies)}</td>
                                        <td className="px-3 py-1.5 font-mono font-bold text-amber-300">{formatMoney(it.total || 0, displayCurrency, currencies)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Floating Bulk Action Bar */}
      {selectedVendorIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] flex flex-wrap items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#112240] border border-rose-500/50 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-5" dir="rtl">
          <CheckSquare className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-bold text-white">تم تحديد {selectedVendorIds.length} مورد</span>
          <button onClick={handleBulkDelete} className="min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md active:scale-95 whitespace-nowrap transition-all">
            <Trash2 className="w-4 h-4" /><span>حذف المحدد</span>
          </button>
          <button onClick={() => setSelectedVendorIds([])} className="min-h-[40px] px-3 py-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-bold whitespace-nowrap transition-colors">إلغاء</button>
        </div>
      )}

      {/* Modal: Add Vendor */}
      <WindowModal
        isOpen={showAddVendorModal}
        onClose={() => {
          setShowAddVendorModal(false);
          setVendorModalError(null);
        }}
        title="إضافة مورد جديد"
        icon={<Building2 className="w-4 h-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveNewVendor} className="space-y-3">
          {vendorModalError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold">
              {vendorModalError}
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">اسم المورد *</label>
            <input
              type="text"
              placeholder="مثال: شركة الفا للتوريدات"
              value={vendNameAr}
              onChange={e => setVendNameAr(e.target.value)}
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">رقم الهاتف</label>
            <input
              type="text"
              placeholder="777123456"
              value={vendPhone}
              onChange={e => setVendPhone(e.target.value)}
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
              dir="ltr"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">المدينة</label>
            <input
              type="text"
              placeholder="صنعاء"
              value={vendCity}
              onChange={e => setVendCity(e.target.value)}
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
            <button type="button" onClick={() => { setShowAddVendorModal(false); setVendorModalError(null); }} className="min-h-[40px] px-3 py-2 rounded-lg bg-[#0A192F] text-slate-200 border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/40 whitespace-nowrap transition-colors">إلغاء</button>
            <button type="submit" disabled={isSavingVendor} className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors">
              <CheckCircle2 className="w-4 h-4" /> {isSavingVendor ? "جاري الحفظ..." : "حفظ المورد"}
            </button>
          </div>
        </form>
      </WindowModal>

      {/* Toast */}
      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};
