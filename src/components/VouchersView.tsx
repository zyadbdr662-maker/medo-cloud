import React, { useState, useMemo, useEffect } from "react";
import { BackButton } from "./common/BackButton";
import {
  ReceiptText,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Printer,
  Cloud,
} from "lucide-react";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CostCenter,
  CurrencyCode,
  CurrencyInfo,
  Voucher,
  Customer,
  Vendor,
  Invoice,
} from "../types/erp";
import { formatMoney, getPaymentInstrumentAccounts, resolvePaymentMethodToGLAccountId } from "../services/erpStorage";
import { formatDate } from "../utils/formatters";
import { supabase } from "../lib/supabaseClient";
import { createVoucher } from "../services/voucherService";
import { getUserDefaultBranchId } from "../services/branchAccountingService";
import { Toast } from "./Toast";
import { Combobox, ComboboxOption } from "./Combobox";
import { WindowModal } from "./ui/WindowModal";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";

interface VouchersViewProps {
  vouchers?: Voucher[];
  accounts?: Account[];
  bankAccounts?: BankAccountItem[];
  cashVaults?: CashVaultItem[];
  costCenters?: CostCenter[];
  currencies?: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  customers?: Customer[];
  vendors?: Vendor[];
  invoices?: Invoice[];
  onSaveVoucher?: (voucher: Voucher) => void;
  onAddAccount?: (account: Account) => void;
  onAddCustomer?: (customer: Customer | Customer[]) => void;
  onAddVendor?: (vendor: Vendor) => void;
  onPrintDocument?: (docType: "RECEIPT" | "PAYMENT", data: any) => void;
  onShareDocument?: (data: any) => void;
}

export const VouchersView: React.FC<VouchersViewProps> = ({
  vouchers = [],
  accounts = [],
  bankAccounts = [],
  cashVaults = [],
  costCenters = [],
  currencies = [],
  displayCurrency,
  customers = [],
  vendors = [],
  invoices = [],
  onSaveVoucher,
  onPrintDocument,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const [voucherTypeTab, setVoucherTypeTab] = useState<"ALL" | "RECEIPT" | "PAYMENT">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [cloudInvoices, setCloudInvoices] = useState<any[]>([]);

  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" | "info" } | null>(null);
  const showToast = (msg: string, type: "success" | "error" | "info" = "info") => {
    setToast({ msg, type });
  };

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createType, setCreateType] = useState<"RECEIPT" | "PAYMENT">("RECEIPT");
  const [isSavingVoucher, setIsSavingVoucher] = useState(false);
  const [voucherModalError, setVoucherModalError] = useState<string | null>(null);

  // Form State
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [beneficiaryOrPayer, setBeneficiaryOrPayer] = useState("");
  const [amount, setAmount] = useState<number | "">("");
  const [currency, setCurrency] = useState<CurrencyCode>("YER_SANAA");
  const [paymentMethod, setPaymentMethod] = useState<string>("CASH");
  const [sourceAccountId, setSourceAccountId] = useState(cashVaults[0]?.glAccountId || "110101");
  const [destinationAccountId, setDestinationAccountId] = useState("110301");
  const [costCenterId, setCostCenterId] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [checkNumber, setCheckNumber] = useState("");
  const [checkDate, setCheckDate] = useState("");
  const [bankName, setBankName] = useState("");
  const [notes, setNotes] = useState("");
  const [invoiceId, setInvoiceId] = useState<string>("");

  const nonHeaderAccounts = accounts.filter((a) => !a.isHeader);

  // 🟢 جلب الفواتير من السحابة عند فتح النافذة
  useEffect(() => {
    const fetchCloudInvoices = async () => {
      if (!showCreateModal) return;
      
      const urlParams = new URLSearchParams(window.location.search);
      const activeSlug = urlParams.get("tenant") || localStorage.getItem("medo_active_tenant_slug") || "al-slam-company";

      const { data, error } = await supabase.from('invoices').select('*').eq('tenant_slug', activeSlug);
      if (!error && data) {
        setCloudInvoices(data);
        console.log("✅ تم جلب الفواتير من السحابة:", data);
      }
    };
    fetchCloudInvoices();
  }, [showCreateModal]);

  const paymentInstrumentOptions = useMemo(
    () => getPaymentInstrumentAccounts(accounts, cashVaults, bankAccounts),
    [accounts, cashVaults, bankAccounts]
  );

  const sourceAccountOptions: ComboboxOption[] = useMemo(() => {
    return paymentInstrumentOptions.map((opt) => ({
      id: opt.id,
      label: opt.label,
      secondaryLabel: `${opt.groupLabel} | ${opt.code} | ${opt.currency}`,
    }));
  }, [paymentInstrumentOptions]);

  const destinationAccountOptions: ComboboxOption[] = useMemo(() => {
    return nonHeaderAccounts.map(a => ({
      id: a.id,
      label: a.nameAr,
      secondaryLabel: a.code
    }));
  }, [nonHeaderAccounts]);

  const costCenterOptions: ComboboxOption[] = useMemo(() => {
    return [
      { id: "", label: "بدون مركز تكلفة" },
      ...costCenters.map(cc => ({ id: cc.id, label: cc.nameAr, secondaryLabel: cc.code }))
    ];
  }, [costCenters]);

  // 🟢 فلترة فواتير العميل غير المسددة
  const customerUnpaidInvoices = useMemo(() => {
    if (createType !== "RECEIPT" || !beneficiaryOrPayer) return [];
    
    const searchStr = beneficiaryOrPayer.trim().toLowerCase();
    
    const matchedCustomer = customers.find(c => 
      (c.nameAr || "").toLowerCase().includes(searchStr) || 
      (c.name || "").toLowerCase().includes(searchStr) || 
      (c.code || "").toLowerCase() === searchStr ||
      (c.phone || "").includes(searchStr)
    );

    if (!matchedCustomer) return [];

    const allInvoices = [...invoices, ...cloudInvoices];

    return allInvoices.filter((inv: any) => {
      const invCustId = inv.customerId || inv.customer_id;
      const invRemaining = inv.remainingAmount !== undefined ? inv.remainingAmount : inv.remaining_amount;
      return invCustId === matchedCustomer.id && invRemaining > 0;
    });
  }, [createType, beneficiaryOrPayer, customers, invoices, cloudInvoices]);

  // 🟢 فلترة فواتير المورد غير المسددة (جديد)
  const vendorUnpaidInvoices = useMemo(() => {
    if (createType !== "PAYMENT" || !beneficiaryOrPayer) return [];
    
    const searchStr = beneficiaryOrPayer.trim().toLowerCase();
    
    const matchedVendor = vendors.find(c => 
      (c.nameAr || "").toLowerCase().includes(searchStr) || 
      (c.phone || "").includes(searchStr)
    );

    if (!matchedVendor) return [];

    const allInvoices = [...invoices, ...cloudInvoices];

    return allInvoices.filter((inv: any) => {
      const invVendId = inv.vendorId || inv.vendor_id;
      const invRemaining = inv.remainingAmount !== undefined ? inv.remainingAmount : inv.remaining_amount;
      const invType = inv.type || inv.invoice_type;
      return invVendId === matchedVendor.id && invRemaining > 0 && invType === "PURCHASE";
    });
  }, [createType, beneficiaryOrPayer, vendors, invoices, cloudInvoices]);

  const openCreateModal = (typeToCreate: "RECEIPT" | "PAYMENT") => {
    setCreateType(typeToCreate);
    setVoucherModalError(null);
    setDate(new Date().toISOString().split("T")[0]);
    setAmount("");
    setBeneficiaryOrPayer("");
    setNotes("");
    setReferenceNumber("");
    setCheckNumber("");
    setBankName("");
    setPaymentMethod("CASH");
    setSourceAccountId(cashVaults[0]?.glAccountId || "110101");
    setInvoiceId("");
    if (typeToCreate === "RECEIPT") {
      setDestinationAccountId("110301");
    } else {
      const apAcc = accounts.find((a) => !a.isHeader && (a.id === "2101" || a.code === "2101"));
      setDestinationAccountId(apAcc ? apAcc.id : "5201");
    }
    setShowCreateModal(true);
  };

  const handlePaymentMethodChange = (selectedMethod: string) => {
    setPaymentMethod(selectedMethod);
    const resolvedId = resolvePaymentMethodToGLAccountId(
      selectedMethod,
      accounts,
      cashVaults[0]?.glAccountId || "110101"
    );
    if (resolvedId) setSourceAccountId(resolvedId);
  };

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherModalError(null);
    if (!amount || amount <= 0 || !beneficiaryOrPayer.trim()) {
      const msg = "يرجى إدخال المبلغ واسم المستفيد / المستلم";
      setVoucherModalError(msg);
      showToast(msg, "error");
      return;
    }

    const prefix = createType === "RECEIPT" ? "RV" : "PV";
    const nextNum = `${prefix}-2026-${(vouchers.length + 1).toString().padStart(4, "0")}`;

    const activeSlug =
      (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
      "medo-tech";
    const defaultBranchId = getUserDefaultBranchId(activeSlug);

    const partyList = createType === "RECEIPT" ? (customers || []) : (vendors || []);
    const searchStr = beneficiaryOrPayer.trim().toLowerCase();
    const matchedParty = partyList.find((c) => {
      const cNameAr = (c.nameAr || "").toLowerCase();
      const cNameEn = (c.name || "").toLowerCase();
      const cCode = (c.code || "").toLowerCase();
      const cId = (c.id || "").toLowerCase();
      return (
        cId === searchStr || cCode === searchStr || cNameAr === searchStr || cNameEn === searchStr || cNameAr.includes(searchStr)
      );
    });
    const resolvedPartyName = matchedParty?.nameAr || beneficiaryOrPayer.trim();

    const normalizedVoucherMethod: "CASH" | "BANK_TRANSFER" | "CHECK" | "ONLINE" =
      paymentMethod === "CASH"
        ? "CASH"
        : paymentMethod === "CHECK"
        ? "CHECK"
        : paymentMethod === "BANK_TRANSFER" || paymentMethod.startsWith("EXCHANGE_")
        ? "BANK_TRANSFER"
        : "ONLINE";

    const selectedInstrument = paymentInstrumentOptions.find((opt) => opt.id === sourceAccountId);

    const newVoucher: any = {
      id: `vch-${Date.now()}`,
      voucherNumber: nextNum,
      type: createType,
      date,
      branchId: defaultBranchId,
      beneficiaryOrPayer: resolvedPartyName,
      amount: Number(amount),
      currency,
      exchangeRate: 1,
      localAmount: Number(amount),
      paymentMethod: normalizedVoucherMethod,
      sourceAccountId,
      destinationAccountId,
      costCenterId: costCenterId || undefined,
      referenceNumber: referenceNumber || undefined,
      checkNumber: checkNumber || undefined,
      checkDate: checkDate || undefined,
      bankName: bankName || selectedInstrument?.label || undefined,
      notes:
        notes ||
        `${createType === "RECEIPT" ? `استلام من ${resolvedPartyName}` : `صرف لـ ${resolvedPartyName}`}${
          selectedInstrument ? ` (${selectedInstrument.label})` : ""
        }`,
      status: "POSTED",
      createdByName: "أ. محمد عبد الرقيب",
      invoiceId: invoiceId || undefined,
    };

    setIsSavingVoucher(true);
    try {
      // 1. الحفظ الصارم في السحابة أولاً والتحقق من عدم وجود خطأ
      const res = await createVoucher({
        ...newVoucher,
        paymentMethod,
        tenant_slug: activeSlug,
        branch_id: defaultBranchId,
        documentType: newVoucher.type,
      });

      if (res.error) {
        console.error("خطأ الحفظ (VouchersView):", res.error);
        const errMsg = `فشل الحفظ: ${res.error.message || "تعذر حفظ السند في قاعدة البيانات"}`;
        setVoucherModalError(errMsg);
        showToast(errMsg, "error");
        return;
      }

      const savedVoucher = res.data?.id ? { ...newVoucher, id: res.data.id } : newVoucher;

      // 2. التحديث المحلي بعد تأكيد الحفظ في السحابة
      if (onSaveVoucher) onSaveVoucher(savedVoucher);
      showToast("✅ تم حفظ السند في السحابة بنجاح", "success");

      // 3. إرسال إشعار الواتساب التلقائي
      const beneficiary = matchedParty;
      if (beneficiary && beneficiary.phone) {
        const previousBalance = beneficiary.currentBalance !== undefined ? beneficiary.currentBalance : ((beneficiary as any).balance || 0);
        const currentPaid = Number(amount) || 0;
        const remainingBalance = createType === "RECEIPT" ? previousBalance - currentPaid : previousBalance + currentPaid;

        supabase.functions
          .invoke("send-whatsapp", {
            body: {
              phone: beneficiary.phone,
              docType: createType,
              docNumber: nextNum,
              amount: currentPaid,
              partyName: beneficiary.nameAr || beneficiary.name,
              description: createType === "RECEIPT" ? "سند قبض - استلام دفعة" : "سند صرف - تسديد دفعة",
              date: date,
              previousBalance: previousBalance,
              paidAmount: currentPaid,
              remainingBalance: remainingBalance,
            },
          })
          .catch((err) => console.error("WhatsApp Error:", err));
      }

      setShowCreateModal(false);
      setVoucherModalError(null);
    } catch (err: any) {
      console.error("خطأ الحفظ غير المتوقع (VouchersView):", err);
      const errMsg = `فشل الحفظ: ${err?.message || "خطأ في الاتصال بقاعدة البيانات"}`;
      setVoucherModalError(errMsg);
      showToast(errMsg, "error");
    } finally {
      setIsSavingVoucher(false);
    }
  };

  const filteredVouchers = vouchers.filter((v) => {
    if (voucherTypeTab !== "ALL" && v.type !== voucherTypeTab) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        v.voucherNumber.toLowerCase().includes(q) ||
        v.beneficiaryOrPayer.toLowerCase().includes(q) ||
        (v.notes && v.notes.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const modalPartyList = createType === "RECEIPT" ? (customers || []) : (vendors || []);

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات السندات...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("VOUCHERS")) {
    return (
      <Unauthorized
        moduleKey="VOUCHERS"
        moduleName="سندات القبض والصرف"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-200 space-y-5 animate-in fade-in p-1 sm:p-2 rounded-2xl" dir="rtl">
      
      {/* Header - SAP Fiori Dark Mode */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-[#C9A227]" />
            <h2 className="text-base font-bold text-[#C9A227]">إدارة سندات القبض والصرف</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">توثيق المقبوضات والمدفوعات مع توليد قيود اليومية آلياً</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <BackButton />
          <button 
            onClick={() => openCreateModal("RECEIPT")} 
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#C9A227] hover:bg-[#b89528] text-[#0A192F] text-xs font-bold shadow-md transition-colors"
          >
            <ArrowDownLeft className="w-4 h-4" /><span>سند قبض جديد</span>
          </button>
          <button 
            onClick={() => openCreateModal("PAYMENT")} 
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#C9A227] hover:bg-[#b89528] text-[#0A192F] text-xs font-bold shadow-md transition-colors"
          >
            <ArrowUpRight className="w-4 h-4" /><span>سند صرف جديد</span>
          </button>
        </div>
      </div>

      {/* Tabs & Search - SAP Fiori Dark Mode */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#112240] border border-[#1E3A8A]/50 p-1 rounded-xl text-xs">
          {[{ id: "ALL", label: "كافة السندات" }, { id: "RECEIPT", label: "سندات القبض" }, { id: "PAYMENT", label: "سندات الصرف" }].map((tab) => (
            <button 
              key={tab.id} 
              onClick={() => setVoucherTypeTab(tab.id as any)} 
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${voucherTypeTab === tab.id ? "bg-[#C9A227] text-[#0A192F] font-black shadow-sm" : "text-slate-400 hover:text-slate-200 hover:bg-[#1E3A8A]/30"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text" 
            placeholder="بحث..." 
            value={searchQuery} 
            onChange={(e) => setSearchQuery(e.target.value)} 
            className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl pr-9 pl-3 py-1.5 text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-[#C9A227] transition-colors" 
          />
        </div>
      </div>

      {/* Mobile Cards - SAP Fiori Dark Mode */}
      <div className="block xl:hidden space-y-3">
        {filteredVouchers.map((vch) => {
          const isReceipt = vch.type === "RECEIPT";
          return (
            <div key={vch.id} className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/50 shadow-md space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-black text-sm text-[#C9A227] flex items-center gap-1.5">
                  📜 {vch.voucherNumber}
                  <span title="محفوظ سحابياً" className="inline-flex"><Cloud className="w-3.5 h-3.5 text-emerald-400" /></span>
                </span>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold border ${isReceipt ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-rose-500/10 text-rose-400 border-rose-500/30"}`}>
                  {isReceipt ? "قبض" : "صرف"}
                </span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-slate-400 font-bold">الطرف:</span><span className="font-bold text-slate-200 truncate">{vch.beneficiaryOrPayer}</span></div>
                <div className="flex justify-between"><span className="text-slate-400 font-bold">التاريخ:</span><span className="font-mono text-slate-300">{formatDate(vch.date)}</span></div>
                <div className="pt-2 border-t border-[#1E3A8A]/50 flex justify-between">
                  <span className="text-xs text-slate-400 font-bold">المبلغ:</span>
                  <span className={`text-base font-mono font-black ${isReceipt ? "text-emerald-400" : "text-rose-400"}`}>{formatMoney(vch.amount, vch.currency, currencies)}</span>
                </div>
              </div>
              <div className="pt-2 border-t border-[#1E3A8A]/50 flex gap-2">
                <button onClick={() => onPrintDocument && onPrintDocument(vch.type, vch)} className="flex-1 flex justify-center py-2.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A] text-slate-200 text-xs font-black transition-colors">
                  <Printer className="w-4 h-4 text-[#C9A227] mr-1.5" />طباعة السند
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table - SAP Fiori Dark Mode */}
      <div className="hidden xl:block bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl shadow-xl overflow-hidden">
        <table className="w-full text-right text-sm text-slate-200">
          <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
            <tr>
              <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227]">رقم السند</th>
              <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227]">النوع</th>
              <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227]">التاريخ</th>
              <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227]">الطرف</th>
              <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-left">المبلغ</th>
              <th className="py-4 px-4 text-xs font-extrabold text-[#C9A227] text-center">الإجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E3A8A]/40">
            {filteredVouchers.map((vch) => {
              const isReceipt = vch.type === "RECEIPT";
              return (
                <tr key={vch.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                  <td className="py-4 px-4 font-mono font-black text-[#C9A227] text-sm">
                    <div className="flex items-center gap-1.5">{vch.voucherNumber}<span title="محفوظ سحابياً" className="inline-flex"><Cloud className="w-3.5 h-3.5 text-emerald-400" /></span></div>
                  </td>
                  <td className="py-4 px-4"><span className={`text-xs px-2.5 py-1 rounded-md font-bold border ${isReceipt ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-rose-500/10 text-rose-400 border-rose-500/30"}`}>{isReceipt ? "قبض" : "صرف"}</span></td>
                  <td className="py-4 px-4 text-slate-400 font-medium">{formatDate(vch.date)}</td>
                  <td className="py-4 px-4 text-slate-200 font-bold">{vch.beneficiaryOrPayer}</td>
                  <td className={`py-4 px-4 text-left font-mono font-black text-base ${isReceipt ? "text-emerald-400" : "text-rose-400"}`}>{isReceipt ? "+" : "-"}{formatMoney(vch.amount, vch.currency, currencies)}</td>
                  <td className="py-4 px-4 text-center">
                    <button onClick={() => onPrintDocument && onPrintDocument(vch.type, vch)} className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A] text-[#C9A227] hover:text-amber-300 transition-colors">
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Modal - SAP Fiori Dark Mode */}
      <WindowModal
        isOpen={showCreateModal}
        onClose={() => { setShowCreateModal(false); setVoucherModalError(null); }}
        title={createType === "RECEIPT" ? "إنشاء سند قبض جديد" : "إنشاء سند صرف جديد"}
        icon={<ReceiptText className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
        bodyClassName="text-right"
      >
             <form onSubmit={handleSaveVoucher} className="space-y-4">
                {voucherModalError && (
                  <div className="p-3 bg-rose-500/15 border border-rose-500/40 text-rose-200 rounded-xl text-xs font-bold">
                    {voucherModalError}
                  </div>
                )}
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">
                      {createType === "RECEIPT" ? "العميل (المستلم منه) *" : "المورد (المصروف له) *"}
                    </label>
                    <datalist id="parties-list">
                      {modalPartyList.map(p => (
                        <option key={p.id} value={p.nameAr || p.name}>{p.code} - {p.nameAr}</option>
                      ))}
                    </datalist>
                    <input 
                      type="text" 
                      list="parties-list"
                      placeholder="ابحث أو اختر الاسم..." 
                      value={beneficiaryOrPayer} 
                      onChange={e => setBeneficiaryOrPayer(e.target.value)} 
                      className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors" 
                      required 
                    />
                    <p className="text-[10px] text-slate-400 mt-1">* اختر الاسم من القائمة ليتم إرسال إشعار الواتساب تلقائياً.</p>
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">التاريخ *</label>
                    <input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 font-mono focus:outline-none focus:border-[#C9A227] transition-colors" required />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">المبلغ *</label>
                    <input type="number" placeholder="0.00" value={amount} onChange={e => setAmount(Number(e.target.value))} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 font-mono font-bold focus:outline-none focus:border-[#C9A227] transition-colors" required />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">العملة</label>
                    <select value={currency} onChange={e => setCurrency(e.target.value as CurrencyCode)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors">
                      <option value="YER_SANAA">ريال يمني (صنعاء)</option>
                      <option value="YER_ADEN">ريال يمني (عدن)</option>
                      <option value="SAR">ريال سعودي (SAR)</option>
                      <option value="USD">دولار أمريكي (USD)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">أداة الدفع / التحصيل</label>
                    <select value={paymentMethod} onChange={e => handlePaymentMethodChange(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors">
                      <optgroup label="النقدية والبنوك">
                        <option value="CASH">نقدي (الخزينة)</option>
                        <option value="BANK_TRANSFER">تحويل بنكي</option>
                        <option value="CHECK">شيك بنكي</option>
                      </optgroup>
                      <optgroup label="المحافظ الإلكترونية">
                        <option value="WALLET_JAWWALI">محفظة جوالي</option>
                        <option value="WALLET_JEEB">محفظة جيب</option>
                        <option value="WALLET_ONECASH">محفظة كاش / ون كاش</option>
                        <option value="WALLET_FLOUSAK">محفظة فلوسك</option>
                        <option value="WALLET_PAYPAL">باي بال (PayPal)</option>
                        <option value="WALLET_APPLE_PAY">أبل باي (Apple Pay)</option>
                        <option value="WALLET_MFLOOS">إم فلوس / محفظتي</option>
                      </optgroup>
                      <optgroup label="الصرافات المحلية">
                        <option value="EXCHANGE_ALNAJM">صرافة النجم</option>
                        <option value="EXCHANGE_ALANWA">صرافة العنوة</option>
                        <option value="EXCHANGE_OTHER">صرافات وتحويلات أخرى</option>
                      </optgroup>
                    </select>
                  </div>
                </div>

                {createType === "RECEIPT" && (
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">ربط بفاتورة (اختياري)</label>
                    <select 
                      value={invoiceId} 
                      onChange={e => setInvoiceId(e.target.value)} 
                      className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
                    >
                      <option value="">-- بدون ربط بفاتورة (دفعة على الحساب) --</option>
                      {customerUnpaidInvoices.map((inv: any) => (
                        <option key={inv.id} value={inv.id}>
                          فاتورة {inv.invoiceNumber || inv.invoice_number} - متبقي: {inv.remainingAmount || inv.remaining_amount}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1">اختر الفاتورة لخصم المبلغ من متبقيها تلقائياً.</p>
                  </div>
                )}

                {/* 🟢 حقل ربط فاتورة المشتريات (يظهر فقط لسندات الصرف) */}
                {createType === "PAYMENT" && (
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">ربط بفاتورة مشتريات (اختياري)</label>
                    <select 
                      value={invoiceId} 
                      onChange={e => setInvoiceId(e.target.value)} 
                      className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors"
                    >
                      <option value="">-- بدون ربط بفاتورة (دفعة على الحساب) --</option>
                      {vendorUnpaidInvoices.map((inv: any) => (
                        <option key={inv.id} value={inv.id}>
                          فاتورة {inv.invoiceNumber || inv.invoice_number} - متبقي: {inv.remainingAmount || inv.remaining_amount}
                        </option>
                      ))}
                    </select>
                    <p className="text-[10px] text-slate-400 mt-1">اختر الفاتورة لخصم المبلغ من متبقيها تلقائياً.</p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">حساب النقدية / المحفظة / الصرافة (المصدر)</label>
                    <Combobox options={sourceAccountOptions} value={sourceAccountId} onChange={setSourceAccountId} placeholder="اختر الخزينة أو المحفظة أو الصرافة..." />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">الحساب المقابل (العميل / المورد / المصروف)</label>
                    <Combobox options={destinationAccountOptions} value={destinationAccountId} onChange={setDestinationAccountId} placeholder="اختر الحساب..." />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">مركز التكلفة</label>
                    <Combobox options={costCenterOptions} value={costCenterId} onChange={setCostCenterId} placeholder="بدون مركز تكلفة" />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1 font-semibold text-xs">رقم المرجع / الشيك</label>
                    <input type="text" placeholder="اختياري..." value={referenceNumber} onChange={e => setReferenceNumber(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors" />
                  </div>
                </div>

                {paymentMethod === "CHECK" && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3 bg-[#0A192F] rounded-xl border border-[#1E3A8A]/50">
                    <div>
                      <label className="block text-slate-400 mb-1 font-semibold text-xs">رقم الشيك</label>
                      <input type="text" value={checkNumber} onChange={e => setCheckNumber(e.target.value)} className="w-full bg-[#112240] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]" />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-semibold text-xs">تاريخ الشيك</label>
                      <input type="date" value={checkDate} onChange={e => setCheckDate(e.target.value)} className="w-full bg-[#112240] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 font-mono focus:outline-none focus:border-[#C9A227]" />
                    </div>
                    <div>
                      <label className="block text-slate-400 mb-1 font-semibold text-xs">اسم البنك</label>
                      <input type="text" value={bankName} onChange={e => setBankName(e.target.value)} className="w-full bg-[#112240] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]" />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-slate-400 mb-1 font-semibold text-xs">البيان / ملاحظات</label>
                  <input type="text" placeholder="اختياري..." value={notes} onChange={e => setNotes(e.target.value)} className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227] transition-colors" />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                  <button type="button" onClick={() => { setShowCreateModal(false); setVoucherModalError(null); }} className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:bg-[#1E3A8A]/30 transition-colors">إلغاء</button>
                  <button type="submit" disabled={isSavingVoucher} className="px-5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] font-bold shadow-md hover:bg-[#b89528] disabled:opacity-60 transition-colors">
                    {isSavingVoucher ? "جاري الحفظ..." : "حفظ واعتماد السند"}
                  </button>
                </div>
             </form>
      </WindowModal>

      {toast && <Toast message={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
};
