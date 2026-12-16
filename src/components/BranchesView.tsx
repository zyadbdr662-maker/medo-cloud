import React, { useState, useEffect, useMemo, useCallback } from "react";
import { BackButton } from "./common/BackButton";
import {
  Building2,
  Plus,
  Search,
  MapPin,
  Phone,
  User,
  CheckCircle2,
  X,
  FileText,
  DollarSign,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Layers,
  ShieldCheck,
  Activity,
} from "lucide-react";
import { WindowModal } from "./ui/WindowModal";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { formatMoney } from "../services/erpStorage";
import { Branch, Invoice, JournalEntry, CurrencyCode } from "../types/erp";

interface BranchesViewProps {
  branches?: Branch[];
  invoices?: Invoice[];
  journalEntries?: JournalEntry[];
  displayCurrency?: CurrencyCode;
  onSaveBranch?: (branch: Branch) => void;
}

interface AuditRecord {
  id: string;
  timestamp: string;
  type: "SALES" | "PURCHASE" | "JOURNAL_ENTRY";
  typeLabelAr: string;
  employee: string;
  documentNo: string;
  amount: number;
}

export const BranchesView: React.FC<BranchesViewProps> = ({
  branches: propBranches = [],
  invoices: propInvoices = [],
  journalEntries: propJournalEntries = [],
  displayCurrency = "YER_SANAA",
  onSaveBranch,
}) => {
  const [activeSlug, setActiveSlug] = useState<string>(() => {
    return (
      TenantIsolationService.resolveActiveTenant() ||
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      "medo-tech"
    ).trim().toLowerCase();
  });

  const [branches, setBranches] = useState<Branch[]>(propBranches);
  const [invoices, setInvoices] = useState<Invoice[]>(propInvoices);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(propJournalEntries);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBranchForDetails, setSelectedBranchForDetails] = useState<Branch | null>(null);

  // Add Branch Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchCity, setNewBranchCity] = useState("");
  const [newBranchAddress, setNewBranchAddress] = useState("");
  const [newBranchPhone, setNewBranchPhone] = useState("");
  const [newBranchManager, setNewBranchManager] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch branches & transactions from Supabase securely with tenant_slug filter
  const fetchBranchData = useCallback(async () => {
    try {
      const slug = activeSlug;
      if (!slug) return;

      const { data: bData } = await supabase
        .from("branches")
        .select("*")
        .eq("tenant_slug", slug);

      if (bData && bData.length > 0) {
        const mappedBranches: Branch[] = bData.map((b: any) => ({
          id: b.id || b.branch_id || `br-${Math.random()}`,
          code: b.branch_code || b.code || `BR-${b.id || "1"}`,
          nameAr: b.branch_name || b.name_ar || b.nameAr || "فرع رئيسي",
          nameEn: b.name_en || b.nameEn || b.branch_name || "",
          city: b.city || "",
          address: b.address || "",
          phone: b.phone || "",
          managerName: b.manager_name || b.managerName || "",
          currency: (b.currency as Branch["currency"]) || "YER_SANAA",
          status: b.status || (b.is_active === false ? "INACTIVE" : "ACTIVE"),
        }));
        setBranches(mappedBranches);
      }

      const { data: invData } = await supabase
        .from("invoices")
        .select("*")
        .eq("tenant_slug", slug)
        .order("created_at", { ascending: false })
        .limit(200);

      if (invData && invData.length > 0) {
        const mappedInvoices: Invoice[] = invData.map((inv: any) => ({
          id: inv.id,
          invoiceNumber: inv.invoice_number || inv.invoiceNumber || `INV-${inv.id}`,
          type: inv.type || "SALES",
          date: inv.date || inv.created_at?.slice(0, 10) || new Date().toISOString().slice(0, 10),
          customerName: inv.customer_name || inv.vendor_name || "عميل عام",
          currency: (inv.currency as Invoice["currency"]) || "YER_SANAA",
          exchangeRate: Number(inv.exchange_rate || inv.exchangeRate || 1),
          items: Array.isArray(inv.items) ? inv.items : [],
          subtotal: Number(inv.subtotal || inv.total_amount || inv.totalAmount || 0),
          totalAmount: Number(inv.total_amount || inv.totalAmount || 0),
          paidAmount: Number(inv.paid_amount || inv.paidAmount || 0),
          remainingAmount: Number(inv.remaining_amount || inv.remainingAmount || 0),
          status: inv.status || "PAID",
          branchId: inv.branch_id || inv.branchId || "branch-main",
        }));
        setInvoices(mappedInvoices);
      }
    } catch (err) {
      console.warn("Failed to fetch branch data from Supabase:", err);
    }
  }, [activeSlug]);

  useEffect(() => {
    void fetchBranchData();
  }, [fetchBranchData]);

  const filteredBranches = useMemo(() => {
    return branches.filter(
      (b) =>
        (b.nameAr || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.city || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.code || "").toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [branches, searchQuery]);

  // Calculate totals per branch
  const branchMetrics = useMemo(() => {
    const map: Record<string, { salesTotal: number; purchaseTotal: number; count: number }> = {};
    branches.forEach((b) => {
      map[b.id] = { salesTotal: 0, purchaseTotal: 0, count: 0 };
    });

    invoices.forEach((inv) => {
      const bId = inv.branchId || "branch-main";
      if (!map[bId]) {
        map[bId] = { salesTotal: 0, purchaseTotal: 0, count: 0 };
      }
      map[bId].count += 1;
      if (inv.type === "SALES" || inv.type === "SALES_RETURN") {
        map[bId].salesTotal += inv.totalAmount || 0;
      } else if (inv.type === "PURCHASE" || inv.type === "PURCHASE_RETURN") {
        map[bId].purchaseTotal += inv.totalAmount || 0;
      }
    });

    return map;
  }, [branches, invoices]);

  // Handle adding new branch
  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranchName.trim()) {
      setFormError("يرجى إدخال اسم الفرع");
      return;
    }
    setFormError(null);
    setIsSaving(true);

    try {
      const newBranch: Branch = {
        id: `br-${Date.now()}`,
        code: `BR-${branches.length + 1}`,
        nameAr: newBranchName.trim(),
        nameEn: newBranchName.trim(),
        city: newBranchCity.trim(),
        address: newBranchAddress.trim(),
        phone: newBranchPhone.trim(),
        managerName: newBranchManager.trim(),
        currency: "YER_SANAA",
        status: "ACTIVE",
      };

      // Save to Supabase with strict error verification
      const standardBranchPayload = {
        id: newBranch.id,
        tenant_slug: activeSlug,
        branch_name: newBranch.nameAr,
        branch_code: newBranch.code,
        address: [newBranch.city, newBranch.address].filter(Boolean).join(" - ") || null,
        phone: newBranch.phone || null,
        is_active: true,
      };

      let { data, error } = await supabase
        .from("branches")
        .insert([standardBranchPayload])
        .select()
        .single();

      if (error && (String(error.code || "") === "42703" || String(error.code || "") === "PGRST204" || /column|schema cache/i.test(error.message || ""))) {
        const legacyRetry = await supabase
          .from("branches")
          .insert([
            {
              id: newBranch.id,
              tenant_slug: activeSlug,
              code: newBranch.code,
              name_ar: newBranch.nameAr,
              city: newBranch.city,
              address: newBranch.address,
              phone: newBranch.phone,
              manager_name: newBranch.managerName,
              status: "ACTIVE",
              is_active: true,
            },
          ])
          .select()
          .single();
        data = legacyRetry.data;
        error = legacyRetry.error;
      }

      if (error) {
        console.error("خطأ الحفظ (Branches):", error);
        setFormError(`فشل الحفظ: ${error.message || "تعذر حفظ الفرع في قاعدة البيانات"}`);
        return;
      }

      const savedBranch: Branch = data
        ? {
            ...newBranch,
            id: data.id || newBranch.id,
            code: data.branch_code || data.code || newBranch.code,
            nameAr: data.branch_name || data.name_ar || newBranch.nameAr,
          }
        : newBranch;

      setBranches((prev) => [savedBranch, ...prev]);
      if (onSaveBranch) onSaveBranch(savedBranch);

      // Reset form
      setNewBranchName("");
      setNewBranchCity("");
      setNewBranchAddress("");
      setNewBranchPhone("");
      setNewBranchManager("");
      setIsAddModalOpen(false);
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (Branches):", err);
      setFormError(`فشل الحفظ: ${err?.message || "فشل حفظ الفرع الجديد في قاعدة البيانات"}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Branch Audit Trail records for selected branch
  const selectedBranchAuditTrail = useMemo<AuditRecord[]>(() => {
    if (!selectedBranchForDetails) return [];
    const bId = selectedBranchForDetails.id;

    const matchedInvoices = invoices.filter(
      (inv) => inv.branchId === bId || !inv.branchId
    );

    const records: AuditRecord[] = matchedInvoices.slice(0, 50).map((inv, idx) => {
      const isSales = inv.type === "SALES" || inv.type === "SALES_RETURN";
      return {
        id: inv.id || `aud-${idx}`,
        timestamp: (inv as any).date || new Date().toISOString().slice(0, 19).replace("T", " "),
        type: isSales ? "SALES" : "PURCHASE",
        typeLabelAr: isSales ? "فاتورة مبيعات" : "فاتورة مشتريات",
        employee: (inv as any).employeeName || (inv as any).createdBy || "مدير الفرع",
        documentNo: inv.invoiceNumber || `DOC-${idx}`,
        amount: inv.totalAmount || 0,
      };
    });

    return records;
  }, [selectedBranchForDetails, invoices]);

  return (
    <div className="w-full min-h-screen bg-[#0A192F] text-slate-100 p-4 md:p-6 space-y-6 animate-in fade-in" dir="rtl">
      {/* Top Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shadow-inner">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">إدارة الفروع وسجل العمليات (SAP FI/CO)</h1>
            <p className="text-xs text-slate-400 mt-1">متابعة الأداء المالي لكل فرع، وحركات الأستاذ وسجل التدقيق الفوري</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsAddModalOpen(true);
            }}
            className="px-4 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-black rounded-xl text-xs flex items-center gap-2 transition-all shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة فرع جديد</span>
          </button>
          <BackButton variant="close" />
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي الفروع المسجلة</span>
            <span className="text-2xl font-black text-white">{branches.length} <span className="text-xs font-normal text-slate-400">فرع</span></span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227]">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي مبيعات الفروع</span>
            <span className="text-2xl font-black text-emerald-400">
              {formatMoney(
                Object.values(branchMetrics).reduce((acc, m) => acc + m.salesTotal, 0),
                displayCurrency
              )}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <ArrowUpRight className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#112240] border border-[#1E3A8A]/50 p-4 rounded-2xl flex items-center justify-between shadow-md">
          <div>
            <span className="text-xs font-bold text-slate-400 block mb-1">إجمالي مشتريات الفروع</span>
            <span className="text-2xl font-black text-[#C9A227]">
              {formatMoney(
                Object.values(branchMetrics).reduce((acc, m) => acc + m.purchaseTotal, 0),
                displayCurrency
              )}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227]">
            <ArrowDownLeft className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="بحث في الفروع حسب الاسم أو المدينة..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[#112240] border border-[#1E3A8A] rounded-xl pr-10 pl-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#C9A227] placeholder:text-slate-500 font-medium"
        />
      </div>

      {/* Branches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredBranches.map((branch) => {
          const metrics = branchMetrics[branch.id] || { salesTotal: 0, purchaseTotal: 0, count: 0 };
          const isActive = branch.status !== "INACTIVE";

          return (
            <div
              key={branch.id}
              className="bg-[#112240] border border-[#1E3A8A]/70 hover:border-[#C9A227]/50 rounded-2xl p-5 space-y-4 shadow-xl transition-all flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227] shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-base">{branch.nameAr}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-mono text-[#C9A227] bg-[#C9A227]/10 px-2 py-0.5 rounded border border-[#C9A227]/30">
                          {branch.code}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isActive
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                          }`}
                        >
                          {isActive ? "نشط" : "موقوف"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-300 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/50">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{branch.city ? `${branch.city} - ` : ""}{branch.address || "العنوان غير مسجل"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">المدير: {branch.managerName || "غير محدد"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono" dir="ltr">{branch.phone || "-"}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="p-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/40 text-center">
                    <span className="text-[10px] text-slate-400 block mb-0.5">مبيعات الفرع</span>
                    <span className="text-xs font-black text-emerald-400">{formatMoney(metrics.salesTotal, displayCurrency)}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/40 text-center">
                    <span className="text-[10px] text-slate-400 block mb-0.5">مشتريات الفرع</span>
                    <span className="text-xs font-black text-amber-400">{formatMoney(metrics.purchaseTotal, displayCurrency)}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedBranchForDetails(branch)}
                className="w-full mt-3 py-2.5 bg-gradient-to-r from-[#C9A227] to-amber-600 hover:from-[#b59020] hover:to-amber-700 text-[#0A192F] text-xs font-black rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>عرض تفاصيل الفرع وسجل العمليات</span>
                <ArrowUpRight className="w-4 h-4 rotate-45" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Add Branch WindowModal */}
      <WindowModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="إضافة فرع تشغيلي جديد"
      >
        <form onSubmit={handleCreateBranch} className="space-y-4" dir="rtl">
          {formError && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold text-center">
              {formError}
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">اسم الفرع *</label>
            <input
              type="text"
              value={newBranchName}
              onChange={(e) => setNewBranchName(e.target.value)}
              required
              placeholder="مثال: فرع صنعاء - الحصبة"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300 block">المدينة</label>
              <input
                type="text"
                value={newBranchCity}
                onChange={(e) => setNewBranchCity(e.target.value)}
                placeholder="صنعاء"
                className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300 block">رقم الهاتف</label>
              <input
                type="text"
                value={newBranchPhone}
                onChange={(e) => setNewBranchPhone(e.target.value)}
                placeholder="01 000 000"
                className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
                dir="ltr"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">العنوان التفصيلي</label>
            <input
              type="text"
              value={newBranchAddress}
              onChange={(e) => setNewBranchAddress(e.target.value)}
              placeholder="شارع الدائرة - بجوار..."
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">مدير الفرع</label>
            <input
              type="text"
              value={newBranchManager}
              onChange={(e) => setNewBranchManager(e.target.value)}
              placeholder="اسم المسؤول المعتمد"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black shadow-lg cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? "جاري الحفظ..." : "حفظ الفرع"}</span>
            </button>
          </div>
        </form>
      </WindowModal>

      {/* Branch Details & Audit Trail Modal/View */}
      {selectedBranchForDetails && (
        <WindowModal
          isOpen={Boolean(selectedBranchForDetails)}
          onClose={() => setSelectedBranchForDetails(null)}
          title={`تفاصيل الفرع وسجل العمليات: ${selectedBranchForDetails.nameAr}`}
        >
          <div className="space-y-5" dir="rtl">
            {/* Top Quick Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                <span className="text-[11px] text-slate-400 block">إجمالي مبيعات الفرع</span>
                <span className="text-sm font-black text-emerald-400">
                  {formatMoney(branchMetrics[selectedBranchForDetails.id]?.salesTotal || 0, displayCurrency)}
                </span>
              </div>
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                <span className="text-[11px] text-slate-400 block">إجمالي مشتريات الفرع</span>
                <span className="text-sm font-black text-amber-400">
                  {formatMoney(branchMetrics[selectedBranchForDetails.id]?.purchaseTotal || 0, displayCurrency)}
                </span>
              </div>
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A] rounded-xl">
                <span className="text-[11px] text-slate-400 block">عدد الحركات المسجلة</span>
                <span className="text-sm font-black text-[#C9A227]">
                  {selectedBranchAuditTrail.length} حركة
                </span>
              </div>
            </div>

            {/* Audit Trail Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#C9A227]" />
                  <span>سجل عمليات الفرع (Audit Trail - آخر 50 حركة)</span>
                </h4>
                <span className="text-[10px] text-slate-400 font-mono">Tenant: {activeSlug}</span>
              </div>

              <div className="overflow-x-auto border border-[#1E3A8A] rounded-xl bg-[#0A192F]">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E3A8A] bg-[#112240] text-slate-300 text-[11px]">
                      <th className="p-2.5">الوقت والتاريخ</th>
                      <th className="p-2.5">نوع العملية</th>
                      <th className="p-2.5">الموظف المسؤول</th>
                      <th className="p-2.5">رقم المستند</th>
                      <th className="p-2.5 text-left">المبلغ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/50 text-xs">
                    {selectedBranchAuditTrail.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400">
                          لا توجد حركات مسجلة لهذا الفرع حالياً.
                        </td>
                      </tr>
                    ) : (
                      selectedBranchAuditTrail.map((item) => (
                        <tr key={item.id} className="hover:bg-[#1E3A8A]/20 transition-colors">
                          <td className="p-2.5 font-mono text-slate-300 text-[11px]">{item.timestamp}</td>
                          <td className="p-2.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                item.type === "SALES"
                                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                              }`}
                            >
                              {item.typeLabelAr}
                            </span>
                          </td>
                          <td className="p-2.5 text-slate-200">{item.employee}</td>
                          <td className="p-2.5 font-mono text-[#C9A227]">{item.documentNo}</td>
                          <td className="p-2.5 text-left font-mono font-bold text-white">
                            {formatMoney(item.amount, displayCurrency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setSelectedBranchForDetails(null)}
                className="px-5 py-2.5 bg-[#1E3A8A] hover:bg-[#2d4d8a] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                إغلاق التفاصيل
              </button>
            </div>
          </div>
        </WindowModal>
      )}
    </div>
  );
};

export default BranchesView;
