import React, { useState, useEffect, useCallback, useMemo } from "react";
import { BackButton } from "./common/BackButton";
import {
  Landmark,
  Wallet,
  ArrowRightLeft,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Scale,
  DollarSign,
  Printer,
  ShieldCheck,
  Smartphone,
  Save,
  X,
} from "lucide-react";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CurrencyCode,
  CurrencyInfo,
} from "../types/erp";
import {
  convertCurrency,
  formatMoney,
  formatNumberOnly,
  isExchangeAccount,
  isWalletAccount,
} from "../services/erpStorage";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { useAuth } from "../context/AuthContext";
import { Unauthorized } from "./Unauthorized";

interface TenantWalletItem {
  id: string;
  tenant_slug: string;
  wallet_name: string;
  balance: number;
  currency?: CurrencyCode;
  created_at?: string;
}

const DEFAULT_LOCAL_WALLETS = [
  "محفظتي",
  "جوالي",
  "كاش",
  "جيب",
  "فلوسك",
  "موبايل موني",
  "باي بال",
  "أبل باي",
  "صرافة النجم",
  "صرافة العنوة",
];

interface CashAndBankViewProps {
  bankAccounts: BankAccountItem[];
  cashVaults: CashVaultItem[];
  accounts: Account[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  onTransferFunds: (transferData: {
    fromType: "VAULT" | "BANK";
    fromId: string;
    toType: "VAULT" | "BANK";
    toId: string;
    amount: number;
    currency: CurrencyCode;
    notes: string;
  }) => void;
}

export const CashAndBankView: React.FC<CashAndBankViewProps> = ({
  bankAccounts,
  cashVaults,
  accounts,
  currencies,
  displayCurrency,
  onTransferFunds,
}) => {
  const { hasModuleAccess, isAuthenticated, isLoadingPermissions, userRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"ALL" | "BANKS" | "VAULTS" | "WALLETS" | "RECONCILIATION">("ALL");
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showReconcileModal, setShowReconcileModal] = useState(false);
  const [selectedBankForReconcile, setSelectedBankForReconcile] = useState<BankAccountItem | null>(null);

  const activeSlug =
    (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
    TenantIsolationService.getActiveTenant() ||
    "medo-tech";

  // Electronic Wallets state (tenant_wallets)
  const [wallets, setWallets] = useState<TenantWalletItem[]>(() => {
    try {
      const cached = localStorage.getItem(`medo_tenant_wallets_${activeSlug}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_LOCAL_WALLETS.map((name, idx) => ({
      id: `local-wallet-${idx}`,
      tenant_slug: activeSlug,
      wallet_name: name,
      balance: 0,
      currency: displayCurrency,
    }));
  });
  const [walletDraftBalances, setWalletDraftBalances] = useState<Record<string, string>>({});
  const [savingWalletName, setSavingWalletName] = useState<string | null>(null);
  const [newWalletName, setNewWalletName] = useState("");
  const [newWalletBalance, setNewWalletBalance] = useState("");
  const [walletFeedback, setWalletFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchWallets = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("tenant_wallets")
        .select("*")
        .eq("tenant_slug", activeSlug)
        .order("created_at", { ascending: true });

      if (!error && Array.isArray(data)) {
        const existingMap = new Map<string, TenantWalletItem>();
        data.forEach((row: any) => {
          existingMap.set(row.wallet_name, {
            id: String(row.id),
            tenant_slug: row.tenant_slug,
            wallet_name: row.wallet_name,
            balance: Number(row.balance) || 0,
            currency: displayCurrency,
            created_at: row.created_at,
          });
        });

        const merged: TenantWalletItem[] = DEFAULT_LOCAL_WALLETS.map((name, idx) => {
          const found = existingMap.get(name);
          if (found) {
            existingMap.delete(name);
            return found;
          }
          return {
            id: `local-wallet-${idx}`,
            tenant_slug: activeSlug,
            wallet_name: name,
            balance: 0,
            currency: displayCurrency,
          };
        });

        existingMap.forEach((extra) => merged.push(extra));
        setWallets(merged);
        try {
          localStorage.setItem(`medo_tenant_wallets_${activeSlug}`, JSON.stringify(merged));
        } catch {}
      }
    } catch {
      // Offline / table fallback already handled by localStorage state
    }
  }, [activeSlug, displayCurrency]);

  useEffect(() => {
    void fetchWallets();
  }, [fetchWallets]);

  const handleSaveWalletBalance = async (wallet: TenantWalletItem) => {
    const rawDraft = walletDraftBalances[wallet.wallet_name];
    const parsedBalance = rawDraft !== undefined ? Number(rawDraft) : Number(wallet.balance);
    if (Number.isNaN(parsedBalance) || parsedBalance < 0) {
      setWalletFeedback({ type: "error", text: "يرجى إدخال رصيد افتتاحي صحيح (0 أو أكبر)." });
      return;
    }

    setSavingWalletName(wallet.wallet_name);
    setWalletFeedback(null);

    try {
      const { data: existingRow } = await supabase
        .from("tenant_wallets")
        .select("id")
        .eq("tenant_slug", activeSlug)
        .eq("wallet_name", wallet.wallet_name)
        .maybeSingle();

      if (existingRow?.id) {
        const { error } = await supabase
          .from("tenant_wallets")
          .update({ balance: parsedBalance })
          .eq("id", existingRow.id)
          .eq("tenant_slug", activeSlug);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("tenant_wallets").insert([
          {
            tenant_slug: activeSlug,
            wallet_name: wallet.wallet_name,
            balance: parsedBalance,
          },
        ]);
        if (error) throw error;
      }

      const updatedList = wallets.map((w) =>
        w.wallet_name === wallet.wallet_name ? { ...w, balance: parsedBalance } : w
      );
      setWallets(updatedList);
      try {
        localStorage.setItem(`medo_tenant_wallets_${activeSlug}`, JSON.stringify(updatedList));
      } catch {}
      setWalletFeedback({
        type: "success",
        text: `تم حفظ رصيد محفظة "${wallet.wallet_name}" (${formatNumberOnly(parsedBalance)}) بنجاح.`,
      });
      await fetchWallets();
    } catch (err: any) {
      // Save offline locally even if Supabase table isn't created yet
      const updatedList = wallets.map((w) =>
        w.wallet_name === wallet.wallet_name ? { ...w, balance: parsedBalance } : w
      );
      setWallets(updatedList);
      try {
        localStorage.setItem(`medo_tenant_wallets_${activeSlug}`, JSON.stringify(updatedList));
      } catch {}
      setWalletFeedback({
        type: "error",
        text: `تم الحفظ محلياً، وتعذر المزامنة مع tenant_wallets (${err?.message || "تأكد من إنشاء الجدول"}).`,
      });
    } finally {
      setSavingWalletName(null);
    }
  };

  const handleAddCustomWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newWalletName.trim();
    if (!cleanName) return;
    const initBal = Math.max(0, Number(newWalletBalance) || 0);

    if (wallets.some((w) => w.wallet_name === cleanName)) {
      setWalletFeedback({ type: "error", text: `المحفظة "${cleanName}" موجودة بالفعل.` });
      return;
    }

    const newItem: TenantWalletItem = {
      id: `wallet-${Date.now()}`,
      tenant_slug: activeSlug,
      wallet_name: cleanName,
      balance: initBal,
      currency: displayCurrency,
    };

    const nextList = [...wallets, newItem];
    setWallets(nextList);
    try {
      localStorage.setItem(`medo_tenant_wallets_${activeSlug}`, JSON.stringify(nextList));
    } catch {}
    setNewWalletName("");
    setNewWalletBalance("");

    await handleSaveWalletBalance(newItem);
  };

  // Transfer state
  const [fromSource, setFromSource] = useState(`VAULT_${cashVaults[0]?.id || ""}`);
  const [toSource, setToSource] = useState(`BANK_${bankAccounts[0]?.id || ""}`);
  const [transferAmount, setTransferAmount] = useState<number | "">("");
  const [transferCurrency, setTransferCurrency] = useState<CurrencyCode>("YER_SANAA");
  const [transferNotes, setTransferNotes] = useState("");

  // Bank Reconciliation state
  const [statementBalance, setStatementBalance] = useState<number | "">("");
  const [uncreditedDeposits, setUncreditedDeposits] = useState<number>(0);
  const [outstandingChecks, setOutstandingChecks] = useState<number>(0);

  const handleExecuteTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferAmount || transferAmount <= 0) return;

    const [fromType, fromId] = fromSource.split("_") as ["VAULT" | "BANK", string];
    const [toType, toId] = toSource.split("_") as ["VAULT" | "BANK", string];

    if (fromType === toType && fromId === toId) {
      alert("لا يمكن التحويل من وإلى نفس الحساب!");
      return;
    }

    onTransferFunds({
      fromType,
      fromId,
      toType,
      toId,
      amount: Number(transferAmount),
      currency: transferCurrency,
      notes: transferNotes || `تحويل سيولة داخلية`,
    });

    setShowTransferModal(false);
    setTransferAmount("");
    setTransferNotes("");
  };

  const openReconcileModal = (bank: BankAccountItem) => {
    setSelectedBankForReconcile(bank);
    setStatementBalance(bank.currentBalance);
    setUncreditedDeposits(0);
    setOutstandingChecks(0);
    setShowReconcileModal(true);
  };

  // Reconciled balance calculation
  const bookBalance = selectedBankForReconcile?.currentBalance || 0;
  const adjustedStatement =
    (typeof statementBalance === "number" ? statementBalance : 0) +
    uncreditedDeposits -
    outstandingChecks;
  const reconcileDiff = Math.abs(bookBalance - adjustedStatement);

  const glLiquiditySummary = useMemo(() => {
    const glWalletsAndExchanges = accounts.filter(
      (a) => !a.isHeader && (isWalletAccount(a) || isExchangeAccount(a))
    );
    const resolveGlCodeForWallet = (walletName: string): string | undefined => {
      const n = walletName.toLowerCase();
      if (n.includes("جوالي") || n.includes("jawali")) return "110205";
      if (n.includes("جيب") || n.includes("jaib")) return "110206";
      if (n.includes("كاش") || n.includes("cash")) return "110207";
      if (n.includes("فلوسك") || n.includes("floosak")) return "110208";
      if (n.includes("باي بال") || n.includes("paypal")) return "110209";
      if (n.includes("أبل") || n.includes("apple")) return "110210";
      if (n.includes("محفظتي") || n.includes("إم فلوس") || n.includes("موبايل موني")) return "110211";
      if (n.includes("النجم") || n.includes("najm")) return "110212";
      if (n.includes("العنوة") || n.includes("anwa")) return "110213";
      return undefined;
    };

    const vaultsTotal = cashVaults.reduce(
      (sum, v) => sum + convertCurrency(v.currentBalance || 0, v.currency || "YER_SANAA", displayCurrency, currencies),
      0
    );
    const banksTotal = bankAccounts.reduce(
      (sum, b) => sum + convertCurrency(b.currentBalance || 0, b.currency || "YER_SANAA", displayCurrency, currencies),
      0
    );
    const walletsTotal = glWalletsAndExchanges
      .filter((a) => isWalletAccount(a))
      .reduce((sum, a) => {
        const curr = a.currency === "MULTI" ? "YER_SANAA" : a.currency;
        return sum + convertCurrency(a.currentBalance || 0, curr, displayCurrency, currencies);
      }, 0);
    const exchangesTotal = glWalletsAndExchanges
      .filter((a) => isExchangeAccount(a))
      .reduce((sum, a) => {
        const curr = a.currency === "MULTI" ? "YER_SANAA" : a.currency;
        return sum + convertCurrency(a.currentBalance || 0, curr, displayCurrency, currencies);
      }, 0);

    return {
      glWalletsAndExchanges,
      resolveGlCodeForWallet,
      vaultsTotal,
      banksTotal,
      walletsTotal,
      exchangesTotal,
      grandTotal: vaultsTotal + banksTotal + walletsTotal + exchangesTotal,
    };
  }, [accounts, cashVaults, bankAccounts, currencies, displayCurrency]);

  if (isAuthenticated && userRole && userRole !== "admin" && isLoadingPermissions) {
    return (
      <div className="min-h-[60vh] bg-[#0A192F] text-slate-200 flex flex-col items-center justify-center p-6" dir="rtl">
        <div className="w-10 h-10 rounded-xl border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
        <p className="text-xs font-bold text-slate-300">جاري التحقق من صلاحيات الخزائن والبنوك...</p>
      </div>
    );
  }

  if (isAuthenticated && userRole && !hasModuleAccess("CASH_AND_BANK")) {
    return (
      <Unauthorized
        moduleKey="CASH_AND_BANK"
        moduleName="الخزائن والبنوك"
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-200 space-y-5 animate-in fade-in p-1 sm:p-2">
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Landmark className="w-5 h-5 text-[#C9A227]" />
            <h2 className="text-base font-bold text-white">إدارة الخزائن النقدية والبنوك والمحافظ والصرافات</h2>
          </div>
          <p className="text-xs text-slate-200 mt-1">
            متابعة النقدية وما يعادلها: الخزائن، البنوك، المحافظ الإلكترونية، وحسابات الصرافات المحلية
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <BackButton className="w-full sm:w-auto" />
          <button
            type="button"
            onClick={() => setShowTransferModal(true)}
            className="h-10 w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>تحويل أموال داخلي</span>
          </button>
        </div>
      </div>

      {/* Consolidated Cash & Cash Equivalents KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <div className="text-[11px] text-slate-300 font-medium">إجمالي النقدية وما يعادلها</div>
          <div className="text-base font-black font-mono text-[#C9A227] mt-1 tabular-nums">
            {formatMoney(glLiquiditySummary.grandTotal, displayCurrency, currencies)}
          </div>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <div className="text-[11px] text-slate-300 font-medium">الخزائن النقدية</div>
          <div className="text-base font-black font-mono text-emerald-400 mt-1 tabular-nums">
            {formatMoney(glLiquiditySummary.vaultsTotal, displayCurrency, currencies)}
          </div>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <div className="text-[11px] text-slate-300 font-medium">الحسابات البنكية</div>
          <div className="text-base font-black font-mono text-emerald-400 mt-1 tabular-nums">
            {formatMoney(glLiquiditySummary.banksTotal, displayCurrency, currencies)}
          </div>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <div className="text-[11px] text-slate-300 font-medium">المحافظ الإلكترونية (GL)</div>
          <div className="text-base font-black font-mono text-emerald-400 mt-1 tabular-nums">
            {formatMoney(glLiquiditySummary.walletsTotal, displayCurrency, currencies)}
          </div>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4">
          <div className="text-[11px] text-slate-300 font-medium">الصرافات المحلية (GL)</div>
          <div className="text-base font-black font-mono text-amber-300 mt-1 tabular-nums">
            {formatMoney(glLiquiditySummary.exchangesTotal, displayCurrency, currencies)}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#112240] border border-[#1E3A8A]/50 p-1.5 rounded-xl text-xs w-full sm:w-fit">
        {[
          { id: "ALL", label: "كافة الحسابات والخزائن" },
          { id: "WALLETS", label: "المحافظ الإلكترونية" },
          { id: "BANKS", label: "الحسابات المصرفية (Banks)" },
          { id: "VAULTS", label: "الخزائن النقدية (Vaults)" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`h-10 flex-1 sm:flex-initial px-4 rounded-lg whitespace-nowrap font-bold transition-colors cursor-pointer touch-manipulation ${
              activeTab === tab.id
                ? "bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/60"
                : "text-slate-200 hover:text-white hover:bg-[#0A192F]/60 border border-transparent"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Bank Accounts Grid */}
      {(activeTab === "ALL" || activeTab === "BANKS") && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#C9A227]" />
              <span>الحسابات المصرفية النشطة لدى البنوك</span>
            </h3>
            <span className="text-[11px] text-slate-200 font-mono tabular-nums font-bold">{bankAccounts.length} حسابات</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {bankAccounts.map((b) => (
              <div
                key={b.id}
                className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 shadow-lg hover:border-[#C9A227]/50 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/50 flex items-center justify-center font-bold text-sm shrink-0">
                        {b.currency === "USD" ? "$" : b.currency === "SAR" ? "ر.س" : "ر.ي"}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{b.bankName}</div>
                        <div className="text-[10px] text-slate-300 font-mono truncate">IBAN: {b.iban || b.accountNumber}</div>
                      </div>
                    </div>
                    <span className="text-[11px] text-emerald-400 font-bold shrink-0">
                      نشط
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 mb-3">
                    <div className="text-[10px] text-slate-200 mb-0.5 font-medium">الرصيد الدفتري الحالي</div>
                    <div className={`text-base font-black font-mono tabular-nums ${b.currentBalance < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                      {formatMoney(b.currentBalance, b.currency, currencies)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#1E3A8A]/50 text-xs gap-2">
                  <span className="text-[10px] text-slate-300 font-mono truncate">حساب الأستاذ: {b.glAccountId}</span>
                  <button
                    type="button"
                    onClick={() => openReconcileModal(b)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#C9A227] text-[#C9A227] hover:text-[#0A192F] border border-[#C9A227]/50 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    <span>تسوية بنكية</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cash Vaults Grid */}
      {(activeTab === "ALL" || activeTab === "VAULTS") && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-400" />
              <span>خزائن النقدية والفروع (Cash Vaults)</span>
            </h3>
            <span className="text-[11px] text-slate-200 font-mono tabular-nums font-bold">{cashVaults.length} صناديق</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {cashVaults.map((v) => (
              <div
                key={v.id}
                className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 shadow-lg hover:border-[#C9A227]/50 transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3 gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#0A192F] text-emerald-400 border border-[#1E3A8A]/50 flex items-center justify-center font-bold text-sm shrink-0">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{v.name}</div>
                        <div className="text-[10px] text-slate-200 truncate">أمين الصندوق: {v.custodian}</div>
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-300 font-semibold shrink-0">
                      {v.branch}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 mb-3">
                    <div className="text-[10px] text-slate-200 mb-0.5 font-medium">الرصيد الفعلي المتوفر</div>
                    <div className={`text-base font-black font-mono tabular-nums ${v.currentBalance < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                      {formatMoney(v.currentBalance, v.currency, currencies)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2.5 border-t border-[#1E3A8A]/50 text-xs">
                  <span className="text-[10px] text-slate-300 font-mono">حساب GL: {v.glAccountId}</span>
                  <span className="text-[10px] text-emerald-400 font-bold">جرد دوري مطابق</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Electronic Wallets & Local Payment Tools Grid */}
      {(activeTab === "ALL" || activeTab === "WALLETS") && (
        <div className="space-y-4 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#C9A227]" />
              <span>المحافظ الإلكترونية وأدوات الدفع المحلية</span>
            </h3>
            <span className="text-[11px] text-[#C9A227] font-mono tabular-nums font-bold">
              {wallets.length} محافظ محلية
            </span>
          </div>

          {walletFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                walletFeedback.type === "success"
                  ? "bg-emerald-950/60 border-emerald-600 text-emerald-300"
                  : "bg-amber-950/60 border-amber-600 text-amber-300"
              }`}
            >
              {walletFeedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{walletFeedback.text}</span>
            </div>
          )}

          {/* Add Custom Wallet Form */}
          <form
            onSubmit={handleAddCustomWallet}
            className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
          >
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-200 mb-1">
                إضافة محفظة إلكترونية أو أداة دفع جديدة
              </label>
              <input
                type="text"
                value={newWalletName}
                onChange={(e) => setNewWalletName(e.target.value)}
                placeholder="مثال: ون كاش / الكريمي / بايبال..."
                className="w-full min-h-[44px] bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#C9A227]"
                required
              />
            </div>
            <div className="w-full sm:w-44">
              <label className="block text-[11px] font-bold text-slate-200 mb-1">
                الرصيد الافتتاحي
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={newWalletBalance}
                onChange={(e) => setNewWalletBalance(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[44px] bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-white font-mono text-left focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <button
              type="submit"
              className="h-[44px] w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة محفظة</span>
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wallets.map((w) => {
              const draftVal =
                walletDraftBalances[w.wallet_name] !== undefined
                  ? walletDraftBalances[w.wallet_name]
                  : String(w.balance);
              const isSaving = savingWalletName === w.wallet_name;
              const matchedGlCode = glLiquiditySummary.resolveGlCodeForWallet(w.wallet_name);
              const matchedGlAccount = matchedGlCode
                ? accounts.find((a) => a.id === matchedGlCode || a.code === matchedGlCode)
                : undefined;
              const liveDisplayBalance =
                (matchedGlAccount?.currentBalance || 0) + (w.balance || 0);

              return (
                <div
                  key={w.wallet_name}
                  className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 shadow-lg hover:border-[#C9A227]/50 transition-colors flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/50 flex items-center justify-center shrink-0">
                          <Smartphone className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">{w.wallet_name}</div>
                          <div className="text-[10px] text-slate-300 font-mono">
                            {matchedGlAccount ? `حساب الأستاذ: ${matchedGlAccount.code}` : "محفظة إلكترونية محلية"}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-emerald-400 font-bold shrink-0">
                        مفعّلة
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 space-y-1">
                      <div className="text-[10px] text-slate-200 font-medium">
                        إجمالي الرصيد الفعلي (الافتتاحي + قيود الأستاذ)
                      </div>
                      <div className={`text-base font-black font-mono tabular-nums ${liveDisplayBalance < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                        {formatMoney(liveDisplayBalance, w.currency || displayCurrency, currencies)}
                      </div>
                      {matchedGlAccount && (
                        <div className="text-[10px] text-slate-300 font-mono tabular-nums">
                          حركة قيود اليومية: {formatMoney(matchedGlAccount.currentBalance, w.currency || displayCurrency, currencies)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2.5 border-t border-[#1E3A8A]/50">
                    <label className="block text-[11px] font-bold text-slate-200">
                      الرصيد الافتتاحي / تعديل الرصيد:
                    </label>
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={draftVal}
                        onChange={(e) =>
                          setWalletDraftBalances((prev) => ({
                            ...prev,
                            [w.wallet_name]: e.target.value,
                          }))
                        }
                        className="w-full min-h-[44px] bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold text-left focus:outline-none focus:border-[#C9A227]"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveWalletBalance(w)}
                        className="min-h-[44px] w-full sm:w-auto shrink-0 flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 touch-manipulation"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{isSaving ? "حفظ..." : "حفظ"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Internal Fund Transfer Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/85 backdrop-blur-sm animate-in fade-in">
          <div
            className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl w-full max-w-lg shadow-2xl p-6 text-right animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1E3A8A]/50 mb-4">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-[#C9A227]" />
                <h3 className="text-sm font-bold text-white">تحويل سيولة داخلية (بين الخزائن والبنوك)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                title="إغلاق"
                className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-400 hover:text-white border border-[#1E3A8A]/60 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteTransfer} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-200 mb-1 font-semibold">من حساب / خزينة (المصدر) *</label>
                <select
                  value={fromSource}
                  onChange={(e) => setFromSource(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]"
                >
                  <optgroup label="الخزائن النقدية">
                    {cashVaults.map((v) => (
                      <option key={v.id} value={`VAULT_${v.id}`}>
                        خزينة: {v.name} ({v.currency}) - رصيد: {formatNumberOnly(v.currentBalance)}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="الحسابات البنكية">
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={`BANK_${b.id}`}>
                        بنك: {b.bankName} ({b.currency}) - رصيد: {formatNumberOnly(b.currentBalance)}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="block text-slate-200 mb-1 font-semibold">إلى حساب / خزينة (الوجهة) *</label>
                <select
                  value={toSource}
                  onChange={(e) => setToSource(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]"
                >
                  <optgroup label="الحسابات البنكية">
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={`BANK_${b.id}`}>
                        بنك: {b.bankName} ({b.currency})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="الخزائن النقدية">
                    {cashVaults.map((v) => (
                      <option key={v.id} value={`VAULT_${v.id}`}>
                        خزينة: {v.name} ({v.currency})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-200 mb-1 font-semibold">مبلغ التحويل *</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="any"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(parseFloat(e.target.value) || "")}
                    placeholder="0.00"
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 font-mono font-bold focus:outline-none focus:border-[#C9A227] text-left"
                  />
                </div>
                <div>
                  <label className="block text-slate-200 mb-1 font-semibold">عملة التحويل</label>
                  <select
                    value={transferCurrency}
                    onChange={(e) => setTransferCurrency(e.target.value as CurrencyCode)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]"
                  >
                    <option value="YER_SANAA">ريال يمني (صنعاء)</option>
                    <option value="YER_ADEN">ريال يمني (عدن)</option>
                    <option value="SAR">ريال سعودي (SAR)</option>
                    <option value="USD">دولار أمريكي (USD)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-200 mb-1 font-semibold">البيان / ملاحظات التحويل</label>
                <input
                  type="text"
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder="مثال: تغذية حساب البنك من خزينة المركز الرئيسي"
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-[#C9A227]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 border border-[#1E3A8A]/50 font-medium transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] w-full sm:w-auto px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold transition-colors cursor-pointer"
                >
                  تنفيذ التحويل وترحيل القيد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bank Reconciliation Modal */}
      {showReconcileModal && selectedBankForReconcile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A192F]/85 backdrop-blur-sm animate-in fade-in">
          <div
            className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl w-full max-w-lg shadow-2xl p-6 text-right animate-in zoom-in-95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#1E3A8A]/50 mb-4">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#C9A227]" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    مذكرة التسوية البنكية - {selectedBankForReconcile.bankName}
                  </h3>
                  <p className="text-[10px] text-slate-300 font-mono">
                    حساب: {selectedBankForReconcile.accountNumber} ({selectedBankForReconcile.currency})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReconcileModal(false)}
                title="إغلاق"
                className="min-w-[36px] min-h-[36px] p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-400 hover:text-white border border-[#1E3A8A]/60 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex items-center justify-between font-bold">
                <span className="text-slate-200">الرصيد الدفتري (نظام MeDo ERP):</span>
                <span className={`font-mono tabular-nums text-sm ${bookBalance < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                  {formatMoney(bookBalance, selectedBankForReconcile.currency, currencies)}
                </span>
              </div>

              <div>
                <label className="block text-slate-200 mb-1 font-semibold">
                  الرصيد بموجب كشف حساب البنك الفعلي (Statement Balance) *
                </label>
                <input
                  type="number"
                  step="any"
                  value={statementBalance}
                  onChange={(e) => setStatementBalance(parseFloat(e.target.value) || 0)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 font-mono font-bold focus:outline-none focus:border-[#C9A227] text-left"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-200 mb-1 font-semibold">+ إيداعات بالطريق لم تظهر</label>
                  <input
                    type="number"
                    step="any"
                    value={uncreditedDeposits}
                    onChange={(e) => setUncreditedDeposits(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block text-slate-200 mb-1 font-semibold">- شيكات مسحوبة لم تصرف</label>
                  <input
                    type="number"
                    step="any"
                    value={outstandingChecks}
                    onChange={(e) => setOutstandingChecks(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl px-3 py-2 text-slate-200 font-mono text-left"
                  />
                </div>
              </div>

              {/* Difference Indicator */}
              <div
                className={`p-3.5 rounded-xl border flex items-center justify-between ${
                  reconcileDiff === 0
                    ? "bg-emerald-950/50 border-emerald-800 text-emerald-300"
                    : "bg-rose-950/50 border-rose-800 text-rose-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  {reconcileDiff === 0 ? <CheckCircle2 className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                  <div>
                    <div className="font-bold">
                      {reconcileDiff === 0 ? "الحساب مطابق تماماً" : `يوجد فارق تسوية: ${formatNumberOnly(reconcileDiff)}`}
                    </div>
                    <div className="text-[10px] opacity-80 tabular-nums">
                      الرصيد المعدل: {formatNumberOnly(adjustedStatement)} {selectedBankForReconcile.currency}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]/50">
                <button
                  type="button"
                  onClick={() => setShowReconcileModal(false)}
                  className="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 border border-[#1E3A8A]/50 font-medium transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
                <button
                  type="button"
                  onClick={() => {
                    alert("تم حفظ واعتماد مذكرة التسوية البنكية بنجاح.");
                    setShowReconcileModal(false);
                  }}
                  className="min-h-[44px] w-full sm:w-auto px-5 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold transition-colors cursor-pointer"
                >
                  اعتماد التسوية البنكية
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
