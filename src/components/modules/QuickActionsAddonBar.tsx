import React, { useState, useMemo } from "react";
import {
  Coins,
  PackagePlus,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertCircle,
  ToggleLeft,
  ToggleRight,
  Layers,
  Printer,
  Send,
  MessageCircle,
  Receipt,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CurrencyCode,
  CurrencyInfo,
  Customer,
  InventoryItem,
  Invoice,
  Vendor,
  Voucher,
} from "../../types/erp";
import {
  convertCurrency,
  formatMoney,
  loadERPState,
  saveERPState,
} from "../../services/erpStorage";
import { offlineFirstSync } from "../../services/offlineFirstSupabaseSync";
import { TenantIsolationService } from "../../services/tenantIsolationService";
import { NavTab } from "../Sidebar";
import { universalPrint } from "../../utils/printHelper";

interface QuickActionsAddonBarProps {
  accounts: Account[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  customers: Customer[];
  vendors: Vendor[];
  invoices: Invoice[];
  vouchers: Voucher[];
  cashVaults: CashVaultItem[];
  bankAccounts: BankAccountItem[];
  setActiveTab: (tab: NavTab) => void;
}

export const QuickActionsAddonBar: React.FC<QuickActionsAddonBarProps> = ({
  accounts = [],
  currencies = [],
  displayCurrency = "YER_SANAA",
  customers = [],
  vendors = [],
  invoices = [],
  vouchers = [],
  cashVaults = [],
  bankAccounts = [],
  setActiveTab,
}) => {
  const [activeModal, setActiveModal] = useState<"EXP_REV" | "ITEM" | "STATEMENT" | null>(null);
  const [feedback, setFeedback] = useState<{ type: "SUCCESS" | "ERROR"; text: string } | null>(null);

  const activeTenantSlug =
    (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
    TenantIsolationService.resolveActiveTenant() ||
    "medo-tech";

  // 1. Expense / Revenue Quick Modal State
  const [voucherKind, setVoucherKind] = useState<"EXPENSE" | "REVENUE">("EXPENSE");
  const [expRevForm, setExpRevForm] = useState({
    amount: "",
    currency: displayCurrency as CurrencyCode,
    accountId: "",
    sourceOrDestId: cashVaults[0]?.glAccountId || bankAccounts[0]?.glAccountId || "110101",
    partyName: "",
    notes: "",
    date: new Date().toISOString().slice(0, 10),
  });

  const filteredGlAccounts = useMemo(() => {
    const targetCategory = voucherKind === "EXPENSE" ? "EXPENSE" : "REVENUE";
    return accounts.filter((a) => a.category === targetCategory && !a.isHeader);
  }, [accounts, voucherKind]);

  // 2. Quick Add Inventory Item State
  const [itemForm, setItemForm] = useState({
    code: `INV-${Date.now().toString().slice(-4)}`,
    nameAr: "",
    category: "عام",
    unit: "كرتون",
    subUnit: "شدة",
    subFactor: 12,
    leafUnit: "علبة",
    leafFactor: 10,
    enableMultiUnit: false,
    quantityOnHand: 10,
    minStockThreshold: 5,
    costPrice: 0,
    sellingPrice: 0,
    currency: displayCurrency as CurrencyCode,
    warehouseLocation: "المستودع الرئيسي",
    barcode: "",
  });

  // 3. Detailed Party Statement State
  const [partyKind, setPartyKind] = useState<"CUSTOMER" | "VENDOR">("CUSTOMER");
  const [selectedPartyId, setSelectedPartyId] = useState<string>(customers[0]?.id || vendors[0]?.id || "");
  const [detailedMode, setDetailedMode] = useState<boolean>(false);
  const [expandedInvoiceIds, setExpandedInvoiceIds] = useState<Record<string, boolean>>({});

  const showStatus = (type: "SUCCESS" | "ERROR", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Save Expense / Revenue offline-first
  const handleSaveExpRev = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(expRevForm.amount);
    if (!numericAmount || numericAmount <= 0) {
      showStatus("ERROR", "يرجى إدخال مبلغ صحيح أكبر من صفر.");
      return;
    }

    try {
      const targetAccountId =
        expRevForm.accountId ||
        filteredGlAccounts[0]?.id ||
        (voucherKind === "EXPENSE" ? "5202" : "4102");
      const acc = accounts.find((a) => a.id === targetAccountId);
      const currInfo = currencies.find((c) => c.code === expRevForm.currency) || currencies[0];
      const localAmount = convertCurrency(
        numericAmount,
        expRevForm.currency,
        "YER_SANAA",
        currencies
      );

      const newVoucher: Voucher = {
        id: `vch-qa-${Date.now()}`,
        voucherNumber: `${voucherKind === "EXPENSE" ? "PV" : "RV"}-${Date.now().toString().slice(-6)}`,
        type: voucherKind === "EXPENSE" ? "PAYMENT" : "RECEIPT",
        date: expRevForm.date || new Date().toISOString().slice(0, 10),
        beneficiaryOrPayer:
          expRevForm.partyName.trim() ||
          (voucherKind === "EXPENSE" ? "مصروف تشغيلي سريع" : "تحصيل إيراد سريع"),
        amount: numericAmount,
        currency: expRevForm.currency,
        exchangeRate: currInfo?.exchangeRateToUSD || 1,
        localAmount,
        paymentMethod: "CASH",
        sourceAccountId: expRevForm.sourceOrDestId,
        destinationAccountId: targetAccountId,
        referenceNumber: `QA-${Date.now().toString().slice(-4)}`,
        notes: expRevForm.notes.trim() || `${voucherKind === "EXPENSE" ? "مصروف" : "إيراد"} - ${acc?.nameAr || ""}`,
        status: "POSTED",
        createdByName: "الإجراء السريع",
      };

      const syncRes = await offlineFirstSync.enqueueAndSyncRecord(
        "vouchers",
        "INSERT",
        {
          id: newVoucher.id,
          voucher_number: newVoucher.voucherNumber,
          type: newVoucher.type,
          date: newVoucher.date,
          beneficiary: newVoucher.beneficiaryOrPayer,
          amount: newVoucher.amount,
          currency: newVoucher.currency,
          notes: newVoucher.notes,
        },
        activeTenantSlug
      );

      if (syncRes.error && (typeof navigator === "undefined" || navigator.onLine)) {
        console.error("خطأ الحفظ (QuickActionsAddonBar voucher):", syncRes.error);
        showStatus("ERROR", `فشل الحفظ: ${syncRes.error}`);
        return;
      }

      const currentState = loadERPState(activeTenantSlug);
      saveERPState(
        { vouchers: [newVoucher, ...(currentState.vouchers || [])] },
        activeTenantSlug
      );

      showStatus(
        "SUCCESS",
        syncRes.synced
          ? `✅ تم حفظ وترحيل السند (${newVoucher.voucherNumber}) ومزامنته مع السحابة.`
          : `✅ تم حفظ السند (${newVoucher.voucherNumber}) محلياً (IndexedDB) وسيُزامن تلقائياً عند توفر الاتصال.`
      );
      setActiveModal(null);
      setExpRevForm((prev) => ({ ...prev, amount: "", partyName: "", notes: "" }));
    } catch (err: any) {
      showStatus("ERROR", err?.message || "تعذر حفظ الحركة المالية.");
    }
  };

  // Save Inventory Item offline-first
  const handleSaveQuickItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.nameAr.trim() || !itemForm.code.trim()) {
      showStatus("ERROR", "يرجى إدخال كود واسم الصنف.");
      return;
    }

    try {
      const baseUnit = itemForm.unit.trim() || "قطعة";
      const subFactor = Math.max(1, Number(itemForm.subFactor) || 1);
      const leafFactor = Math.max(1, Number(itemForm.leafFactor) || 1);

      const qaItemId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
              const r = (Math.random() * 16) | 0;
              const v = c === "x" ? r : (r & 0x3) | 0x8;
              return v.toString(16);
            });
      const newItem: InventoryItem = {
        id: qaItemId,
        code: itemForm.code.trim(),
        nameAr: itemForm.nameAr.trim(),
        category: itemForm.category.trim() || "عام",
        unit: baseUnit,
        quantityOnHand: Number(itemForm.quantityOnHand || 0),
        minStockThreshold: Number(itemForm.minStockThreshold || 0),
        costPrice: Number(itemForm.costPrice || 0),
        sellingPrice: Number(itemForm.sellingPrice || 0),
        currency: itemForm.currency,
        warehouseLocation: itemForm.warehouseLocation.trim() || "المستودع الرئيسي",
        totalSalesQty: 0,
        totalReturnsQty: 0,
        barcode: itemForm.barcode.trim(),
        createdAt: new Date().toISOString().slice(0, 10),
        ...(itemForm.enableMultiUnit
          ? {
              unitHierarchy: {
                baseUnit,
                levels: [
                  {
                    id: `lvl-1-${Date.now()}`,
                    level: 1,
                    unitName: baseUnit,
                    conversionFactor: 1,
                    cumulativeFactor: 1,
                    isActive: true,
                  },
                  {
                    id: `lvl-2-${Date.now()}`,
                    level: 2,
                    unitName: itemForm.subUnit.trim() || "شدة",
                    conversionFactor: subFactor,
                    cumulativeFactor: subFactor,
                    isActive: true,
                  },
                  {
                    id: `lvl-3-${Date.now()}`,
                    level: 3,
                    unitName: itemForm.leafUnit.trim() || "علبة",
                    conversionFactor: leafFactor,
                    cumulativeFactor: subFactor * leafFactor,
                    isActive: true,
                  },
                ],
              },
            }
          : {}),
      };

      const syncRes = await offlineFirstSync.enqueueAndSyncRecord(
        "inventory",
        "INSERT",
        {
          id: newItem.id,
          name: newItem.nameAr,
          sku: newItem.code,
          unit: newItem.unit,
          selling_price: newItem.sellingPrice,
          cost_price: newItem.costPrice,
          quantity: newItem.quantityOnHand,
        },
        activeTenantSlug
      );

      if (syncRes.error && (typeof navigator === "undefined" || navigator.onLine)) {
        console.error("خطأ الحفظ (QuickActionsAddonBar item):", syncRes.error);
        showStatus("ERROR", `فشل الحفظ: ${syncRes.error}`);
        return;
      }

      const currentState = loadERPState(activeTenantSlug);
      saveERPState(
        { inventoryItems: [newItem, ...(currentState.inventoryItems || [])] },
        activeTenantSlug
      );

      showStatus(
        "SUCCESS",
        syncRes.synced
          ? `✅ تم إضافة الصنف (${newItem.nameAr}) ومزامنته مع السحابة.`
          : `✅ تم حفظ الصنف (${newItem.nameAr}) محلياً وسيُزامن فور عودة الإنترنت.`
      );
      setActiveModal(null);
      setItemForm((prev) => ({
        ...prev,
        code: `INV-${Date.now().toString().slice(-4)}`,
        nameAr: "",
        barcode: "",
      }));
    } catch (err: any) {
      showStatus("ERROR", err?.message || "تعذر حفظ الصنف الجديد.");
    }
  };

  // Party Statement Computation
  const partyList = partyKind === "CUSTOMER" ? customers : vendors;
  const activeParty =
    partyList.find((p) => p.id === selectedPartyId) || partyList[0] || null;

  const partyLedgerRows = useMemo(() => {
    if (!activeParty) return [];
    const matchedInvoices = invoices
      .filter((inv) =>
        partyKind === "CUSTOMER"
          ? inv.customerId === activeParty.id || inv.partyId === activeParty.id
          : inv.vendorId === activeParty.id || inv.partyId === activeParty.id
      )
      .map((inv) => ({
        id: inv.id,
        kind: "INVOICE" as const,
        date: inv.date || "",
        ref: inv.invoiceNumber,
        label:
          inv.type === "SALES"
            ? "فاتورة مبيعات"
            : inv.type === "SALES_RETURN"
            ? "مرتجع مبيعات"
            : inv.type === "PURCHASE"
            ? "فاتورة مشتريات"
            : "مرتجع مشتريات",
        debit:
          partyKind === "CUSTOMER"
            ? inv.type === "SALES"
              ? inv.totalAmount || 0
              : 0
            : inv.type === "PURCHASE_RETURN"
            ? inv.totalAmount || 0
            : 0,
        credit:
          partyKind === "CUSTOMER"
            ? inv.type === "SALES_RETURN"
              ? inv.totalAmount || 0
              : 0
            : inv.type === "PURCHASE"
            ? inv.totalAmount || 0
            : 0,
        currency: inv.currency || displayCurrency,
        items: Array.isArray(inv.items) ? inv.items : [],
      }));

    const matchedVouchers = vouchers
      .filter((v) =>
        partyKind === "CUSTOMER"
          ? v.customerId === activeParty.id || v.beneficiaryOrPayer === activeParty.nameAr
          : (v as any).vendorId === activeParty.id || v.beneficiaryOrPayer === activeParty.nameAr
      )
      .map((v) => ({
        id: v.id,
        kind: "VOUCHER" as const,
        date: v.date || "",
        ref: v.voucherNumber,
        label: v.type === "RECEIPT" ? "سند قبض" : "سند صرف",
        debit: partyKind === "VENDOR" && v.type === "PAYMENT" ? v.amount || 0 : 0,
        credit: partyKind === "CUSTOMER" && v.type === "RECEIPT" ? v.amount || 0 : 0,
        currency: v.currency || displayCurrency,
        items: [],
      }));

    const combined = [...matchedInvoices, ...matchedVouchers].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    let running = 0;
    return combined.map((row) => {
      running += partyKind === "CUSTOMER" ? row.debit - row.credit : row.credit - row.debit;
      return { ...row, running };
    });
  }, [activeParty, partyKind, invoices, vouchers, displayCurrency]);

  const buildShareText = () => {
    if (!activeParty) return "";
    const lines = [
      `📄 كشف حساب ${partyKind === "CUSTOMER" ? "عميل" : "مورد"} (${detailedMode ? "تفصيلي" : "مختصر"})`,
      `👤 الاسم: ${activeParty.nameAr}`,
      `💰 الرصيد الحالي: ${formatMoney(activeParty.currentBalance || 0, activeParty.currency || displayCurrency, currencies)}`,
      `📊 عدد الحركات: ${partyLedgerRows.length}`,
    ];
    if (detailedMode) {
      partyLedgerRows.slice(0, 10).forEach((r) => {
        lines.push(`• ${r.date} | ${r.label} (${r.ref}) | مدين: ${r.debit} | دائن: ${r.credit}`);
        r.items.forEach((it: any) => {
          lines.push(`   - ${it.description} × ${it.quantity} = ${it.total}`);
        });
      });
    }
    return lines.join("\n");
  };

  const whatsappHref = activeParty
    ? `https://wa.me/${(activeParty.phone || "").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(buildShareText())}`
    : "#";
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent("https://medo-erp.cloud")}&text=${encodeURIComponent(buildShareText())}`;

  return (
    <div className="mt-3 pt-3 border-t border-slate-800/80 space-y-2.5" dir="rtl">
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold border ${
            feedback.type === "SUCCESS"
              ? "bg-emerald-950/80 text-emerald-300 border-emerald-500/40"
              : "bg-rose-950/80 text-rose-300 border-rose-500/40"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "SUCCESS" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Modular Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveModal("EXP_REV")}
          className="min-h-[44px] flex-1 sm:min-w-[180px] flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-100 border border-[#C9A227]/40 hover:border-[#C9A227] text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer shadow-md touch-manipulation whitespace-nowrap"
        >
          <Coins className="w-4 h-4 text-[#C9A227]" />
          <span>+ إضافة مصروف / إيراد</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveModal("ITEM")}
          className="min-h-[44px] flex-1 sm:min-w-[180px] flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-100 border border-[#1E3A8A] hover:border-[#C9A227] text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer shadow-md touch-manipulation whitespace-nowrap"
        >
          <PackagePlus className="w-4 h-4 text-[#C9A227]" />
          <span>+ إضافة صنف مخزني</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (!selectedPartyId) {
              setSelectedPartyId(customers[0]?.id || vendors[0]?.id || "");
            }
            setActiveModal("STATEMENT");
          }}
          className="min-h-[44px] flex-1 sm:min-w-[180px] flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] border border-[#C9A227]/60 text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer shadow-md touch-manipulation whitespace-nowrap"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#0A192F]" />
          <span>كشف حساب عميل / مورد</span>
        </button>
      </div>

      {/* Modal 1: Add Expense / Revenue */}
      {activeModal === "EXP_REV" && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A] flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <Receipt className="w-5 h-5 text-amber-400" />
                <span>تسجيل حركة مالية سريعة (مصروف / إيراد)</span>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpRev} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-[#0A192F] p-1 rounded-xl border border-[#1E3A8A]/60">
                <button
                  type="button"
                  onClick={() => setVoucherKind("EXPENSE")}
                  className={`py-2 rounded-lg font-bold transition ${
                    voucherKind === "EXPENSE" ? "bg-rose-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  مصروف (سند صرف)
                </button>
                <button
                  type="button"
                  onClick={() => setVoucherKind("REVENUE")}
                  className={`py-2 rounded-lg font-bold transition ${
                    voucherKind === "REVENUE" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"
                  }`}
                >
                  إيراد (سند قبض)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">المبلغ *</label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={expRevForm.amount}
                    onChange={(e) => setExpRevForm({ ...expRevForm, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">العملة *</label>
                  <select
                    value={expRevForm.currency}
                    onChange={(e) => setExpRevForm({ ...expRevForm, currency: e.target.value as CurrencyCode })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  >
                    {currencies.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">
                    {voucherKind === "EXPENSE" ? "حساب المصروف" : "حساب الإيراد"}
                  </label>
                  <select
                    value={expRevForm.accountId || filteredGlAccounts[0]?.id || ""}
                    onChange={(e) => setExpRevForm({ ...expRevForm, accountId: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                  >
                    {filteredGlAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        [{a.code}] {a.nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">التاريخ</label>
                  <input
                    type="date"
                    value={expRevForm.date}
                    onChange={(e) => setExpRevForm({ ...expRevForm, date: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">
                  {voucherKind === "EXPENSE" ? "الجهة المستفيدة" : "الجهة الدافعة"}
                </label>
                <input
                  type="text"
                  value={expRevForm.partyName}
                  onChange={(e) => setExpRevForm({ ...expRevForm, partyName: e.target.value })}
                  placeholder="مثال: مصروف كهرباء / تحصيل عميل..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">البيان والتفاصيل</label>
                <textarea
                  rows={2}
                  value={expRevForm.notes}
                  onChange={(e) => setExpRevForm({ ...expRevForm, notes: e.target.value })}
                  placeholder="وصف الحركة المالية..."
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-[#1E3A8A]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    setActiveTab("EXPENSES_AND_REVENUES");
                  }}
                  className="min-h-[40px] text-[#C9A227] hover:text-amber-300 underline font-bold cursor-pointer text-right sm:text-center"
                >
                  فتح شاشة المصروفات والإيرادات الكاملة
                </button>
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="min-h-[40px] flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] font-black cursor-pointer"
                  >
                    حفظ وترحيل
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Quick Add Inventory Item */}
      {activeModal === "ITEM" && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A] flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-bold text-sm">
                <PackagePlus className="w-5 h-5 text-cyan-400" />
                <span>إضافة صنف جديد للمخزون</span>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuickItem} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">كود الصنف (SKU) *</label>
                  <input
                    type="text"
                    value={itemForm.code}
                    onChange={(e) => setItemForm({ ...itemForm, code: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">اسم الصنف *</label>
                  <input
                    type="text"
                    value={itemForm.nameAr}
                    onChange={(e) => setItemForm({ ...itemForm, nameAr: e.target.value })}
                    placeholder="مثال: بن يافعي فاخر"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">الفئة</label>
                  <input
                    type="text"
                    value={itemForm.category}
                    onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">الوحدة الأساسية</label>
                  <input
                    type="text"
                    value={itemForm.unit}
                    onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                    placeholder="كرتون / كيس / كيلو"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">الكمية الافتتاحية</label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.quantityOnHand}
                    onChange={(e) => setItemForm({ ...itemForm, quantityOnHand: Number(e.target.value) || 0 })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">سعر التكلفة</label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.costPrice}
                    onChange={(e) => setItemForm({ ...itemForm, costPrice: Number(e.target.value) || 0 })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">سعر البيع</label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.sellingPrice}
                    onChange={(e) => setItemForm({ ...itemForm, sellingPrice: Number(e.target.value) || 0 })}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl px-3 py-2 text-white font-mono"
                  />
                </div>
              </div>

              {/* Multi-Unit Conversion Toggle */}
              <div className="p-3 rounded-xl bg-[#0A192F] border border-amber-500/30 space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-1.5 font-bold text-amber-300">
                    <Layers className="w-4 h-4" />
                    <span>تفعيل تعدد الوحدات ومعاملات التحويل</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={itemForm.enableMultiUnit}
                    onChange={(e) => setItemForm({ ...itemForm, enableMultiUnit: e.target.checked })}
                    className="w-4 h-4 accent-amber-400"
                  />
                </label>
                {itemForm.enableMultiUnit && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    <div>
                      <span className="text-[10px] text-slate-400 block">الوحدة الفرعية</span>
                      <input
                        type="text"
                        value={itemForm.subUnit}
                        onChange={(e) => setItemForm({ ...itemForm, subUnit: e.target.value })}
                        className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">تحتوي ({itemForm.unit})</span>
                      <input
                        type="number"
                        min="1"
                        value={itemForm.subFactor}
                        onChange={(e) => setItemForm({ ...itemForm, subFactor: Number(e.target.value) || 1 })}
                        className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-white font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">أصغر وحدة</span>
                      <input
                        type="text"
                        value={itemForm.leafUnit}
                        onChange={(e) => setItemForm({ ...itemForm, leafUnit: e.target.value })}
                        className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-white"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">داخل الفرعية</span>
                      <input
                        type="number"
                        min="1"
                        value={itemForm.leafFactor}
                        onChange={(e) => setItemForm({ ...itemForm, leafFactor: Number(e.target.value) || 1 })}
                        className="w-full bg-[#112240] border border-[#1E3A8A] rounded-lg px-2 py-1.5 text-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-[#1E3A8A]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    setActiveTab("INVENTORY");
                  }}
                  className="min-h-[40px] text-[#C9A227] hover:text-amber-300 underline font-bold cursor-pointer text-right sm:text-center"
                >
                  فتح شاشة المخزون والوحدات
                </button>
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="min-h-[40px] flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60 text-slate-300 hover:text-white hover:bg-[#1E3A8A]/40 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] font-black cursor-pointer"
                  >
                    حفظ الصنف
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Customer / Vendor Statement with "كشف تفصيلي" Badge/Toggle */}
      {activeModal === "STATEMENT" && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div id="printable-quick-party-statement" className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden my-6">
            <div className="px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-white font-bold text-sm">
                <FileSpreadsheet className="w-5 h-5 text-amber-400" />
                <span>كشف حساب عميل / مورد</span>
                {/* Detailed Toggle Badge */}
                <button
                  type="button"
                  onClick={() => setDetailedMode((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black border transition cursor-pointer ${
                    detailedMode
                      ? "bg-amber-500 text-slate-950 border-amber-300 shadow"
                      : "bg-slate-800 text-slate-300 border-slate-600 hover:text-white"
                  }`}
                >
                  {detailedMode ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                  <span>كشف تفصيلي</span>
                </button>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0A192F] p-3 rounded-xl border border-[#1E3A8A]/70">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPartyKind("CUSTOMER");
                      setSelectedPartyId(customers[0]?.id || "");
                    }}
                    className={`px-3 py-1.5 rounded-lg font-bold transition ${
                      partyKind === "CUSTOMER" ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    العملاء ({customers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPartyKind("VENDOR");
                      setSelectedPartyId(vendors[0]?.id || "");
                    }}
                    className={`px-3 py-1.5 rounded-lg font-bold transition ${
                      partyKind === "VENDOR" ? "bg-amber-600 text-slate-950" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    الموردين ({vendors.length})
                  </button>

                  <select
                    value={activeParty?.id || ""}
                    onChange={(e) => setSelectedPartyId(e.target.value)}
                    className="bg-[#112240] border border-[#1E3A8A] rounded-lg px-3 py-1.5 text-white min-w-[190px]"
                  >
                    {partyList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                {activeParty && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-slate-400">الرصيد الحالي:</span>
                    <span className="font-mono font-black text-emerald-400 text-sm">
                      {formatMoney(activeParty.currentBalance || 0, activeParty.currency || displayCurrency, currencies)}
                    </span>
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-emerald-950 text-emerald-300 border border-emerald-700/50 hover:bg-emerald-700 hover:text-white"
                      title="مشاركة واتساب"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </a>
                    <a
                      href={telegramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-sky-950 text-sky-300 border border-sky-700/50 hover:bg-sky-700 hover:text-white"
                      title="مشاركة تليجرام"
                    >
                      <Send className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => universalPrint("printable-quick-party-statement")}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>طباعة</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="border border-[#1E3A8A] rounded-xl overflow-x-auto max-h-[52vh] overflow-y-auto">
                <table className="w-full min-w-[640px] text-right text-xs">
                  <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] sticky top-0">
                    <tr>
                      <th className="p-3">التاريخ</th>
                      <th className="p-3">نوع المستند</th>
                      <th className="p-3">المرجع</th>
                      <th className="p-3">مدين</th>
                      <th className="p-3">دائن</th>
                      <th className="p-3">الرصيد التراكمي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E3A8A]/40">
                    {partyLedgerRows.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-400">
                          لا توجد حركات مسجلة لهذا الحساب حتى الآن.
                        </td>
                      </tr>
                    ) : (
                      partyLedgerRows.map((row) => {
                        const showItems =
                          detailedMode || Boolean(expandedInvoiceIds[row.id]);
                        return (
                          <React.Fragment key={row.id}>
                            <tr className="hover:bg-[#0A192F]/60">
                              <td className="p-3 font-mono text-slate-300">{row.date}</td>
                              <td className="p-3 font-bold text-white">
                                <div className="flex items-center gap-1.5">
                                  <span>{row.label}</span>
                                  {row.items.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedInvoiceIds((prev) => ({
                                          ...prev,
                                          [row.id]: !prev[row.id],
                                        }))
                                      }
                                      className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-flex items-center gap-0.5"
                                    >
                                      <span>{row.items.length} أصناف</span>
                                      {showItems ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="p-3 font-mono text-amber-300">{row.ref}</td>
                              <td className="p-3 font-mono text-rose-400">
                                {row.debit > 0 ? formatMoney(row.debit, row.currency, currencies) : "-"}
                              </td>
                              <td className="p-3 font-mono text-emerald-400">
                                {row.credit > 0 ? formatMoney(row.credit, row.currency, currencies) : "-"}
                              </td>
                              <td className="p-3 font-mono font-bold text-white">
                                {formatMoney(row.running, row.currency, currencies)}
                              </td>
                            </tr>
                            {showItems && row.items.length > 0 && (
                              <tr className="bg-[#0A192F]/90">
                                <td colSpan={6} className="px-6 py-2.5">
                                  <div className="rounded-lg border border-[#1E3A8A]/60 overflow-hidden">
                                    <table className="w-full text-[11px] text-right">
                                      <thead className="bg-slate-950 text-slate-400">
                                        <tr>
                                          <th className="px-3 py-1.5">الصنف / البيان</th>
                                          <th className="px-3 py-1.5">الكمية</th>
                                          <th className="px-3 py-1.5">سعر الوحدة</th>
                                          <th className="px-3 py-1.5">الإجمالي</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-800 text-slate-200">
                                        {row.items.map((it: any, i: number) => (
                                          <tr key={i}>
                                            <td className="px-3 py-1.5 font-semibold">{it.description}</td>
                                            <td className="px-3 py-1.5 font-mono">{it.quantity}</td>
                                            <td className="px-3 py-1.5 font-mono">
                                              {formatMoney(it.unitPrice || 0, row.currency, currencies)}
                                            </td>
                                            <td className="px-3 py-1.5 font-mono font-bold text-amber-300">
                                              {formatMoney(it.total || 0, row.currency, currencies)}
                                            </td>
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
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default QuickActionsAddonBar;
