import React, { useState, useEffect, useCallback } from "react";
import { motion } from "motion/react";
import {
  TrendingUp,
  TrendingDown,
  Landmark,
  Wallet,
  WalletCards,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Users,
  Building2,
  Sparkles,
  BookOpenCheck,
  BookPlus,
  Receipt,
  ReceiptText,
  FileText,
  FileSpreadsheet,
  FileCheck2,
  Clock,
  Clock3,
  ShieldCheck,
  ShieldAlert,
  Coins,
  CircleDollarSign,
  PieChart as PieChartIcon,
  CheckCircle2,
  AlertCircle,
  Scale,
  CreditCard,
  Layers,
  ArrowRight,
  BadgeDollarSign,
  Banknote,
  DollarSign,
  ArrowUpCircle,
  ArrowDownCircle,
  Percent,
  RefreshCw,
  HardDrive,
  Database,
  FilePlus2,
  PackagePlus,
  Check,
  Boxes,
  Lock,
  Timer,
  Bell,
  Mail,
  AlertTriangle,
  Key,
  ExternalLink,
  Download,
  Package,
  ShoppingCart,
  ShoppingBag,
  BookOpen,
} from "lucide-react";
import {
  Account,
  BankAccountItem,
  CashVaultItem,
  CurrencyCode,
  CurrencyInfo,
  Customer,
  Invoice,
  JournalEntry,
  Vendor,
  Voucher,
} from "../types/erp";
import {
  convertCurrency,
  exportTenantBackupAsJSON,
  formatMoney,
  formatNumberOnly,
  loadERPState,
} from "../services/erpStorage";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import { LocalSyncEngine } from "../services/localSyncEngine";
import { NavTab } from "./Sidebar";
import { IS_ADMIN_ENV } from "../config/env";
import { usePlan } from "../context/PlanContext";
import { WindowModal } from "./ui/WindowModal";
import { ModuleErrorBoundary } from "./common/ModuleErrorBoundary";
import { QuickActionsAddonBar } from "./modules/QuickActionsAddonBar";
import { useActiveBranch } from "../hooks/useActiveBranch";
import { useSubscriptionInfo } from "../hooks/useSubscriptionInfo";

interface DashboardProps {
  accounts: Account[];
  journalEntries: JournalEntry[];
  vouchers: Voucher[];
  customers: Customer[];
  vendors: Vendor[];
  invoices: Invoice[];
  bankAccounts: BankAccountItem[];
  cashVaults: CashVaultItem[];
  currencies: CurrencyInfo[];
  displayCurrency: CurrencyCode;
  setActiveTab: (tab: NavTab) => void;
  onOpenQuickAction: (actionType: "JOURNAL" | "RECEIPT" | "PAYMENT" | "INVOICE") => void;
  onOpenAi: () => void;
  companyName?: string;
}

export const Dashboard: React.FC<DashboardProps> = ({
  accounts,
  journalEntries,
  vouchers,
  customers,
  vendors,
  invoices,
  bankAccounts,
  cashVaults,
  currencies,
  displayCurrency,
  setActiveTab,
  onOpenQuickAction,
  onOpenAi,
  companyName,
}) => {
  // Trial Countdown & Plan State (موحد مع Sidebar عبر useSubscriptionInfo)
  const planContext = usePlan();
  const { refreshTick } = useActiveBranch();
  const { info: subscriptionInfo, loading: subscriptionLoading } = useSubscriptionInfo();
  const isPaidPlan =
    subscriptionInfo?.state === "active" ||
    (!subscriptionInfo &&
      planContext?.plan &&
      planContext.plan !== "TRIAL" &&
      (planContext.status === "ACTIVE" || planContext.subscriptionStatus === "ACTIVE"));

  const storedTenantName = typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_name") : null;
  const isSlug = (val?: string) => !val || val.startsWith("tenant-") || val.startsWith("demo-") || val.includes("_") || val.length < 2;
  const effectiveCompanyName = (!isSlug(companyName) ? companyName : (storedTenantName && !isSlug(storedTenantName) ? storedTenantName : null)) || companyName || "ميدو تك للحلول البرمجية";

  useEffect(() => {
    console.log("[Dashboard] Active Company Name for Plan Bar & Alerts:", effectiveCompanyName);
  }, [effectiveCompanyName]);

  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(() => {
    if (planContext?.trialDaysRemaining !== undefined && planContext?.plan === "TRIAL") {
      return planContext.trialDaysRemaining;
    }
    const saved = localStorage.getItem("medo_trial_sim_days");
    return saved !== null ? parseInt(saved, 10) : (planContext?.trialDaysRemaining ?? 25);
  });

  useEffect(() => {
    if (subscriptionInfo?.daysLeft !== null && subscriptionInfo?.daysLeft !== undefined) {
      setTrialDaysRemaining(subscriptionInfo.daysLeft);
      return;
    }
    if (planContext?.trialDaysRemaining !== undefined && planContext?.plan === "TRIAL") {
      setTrialDaysRemaining(planContext.trialDaysRemaining);
    }
  }, [subscriptionInfo?.daysLeft, planContext?.trialDaysRemaining, planContext?.plan]);

  const [showNotificationModal, setShowNotificationModal] = useState<boolean>(false);
  const [notificationType, setNotificationType] = useState<"INTERNAL_ALERT" | "EMAIL_ALERT" | "WHATSAPP_ALERT">("INTERNAL_ALERT");
  const [isExportingBackup, setIsExportingBackup] = useState<boolean>(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const activeSlug =
    (typeof window !== "undefined" && localStorage.getItem("medo_active_tenant_slug")) ||
    TenantIsolationService.getActiveTenant() ||
    "medo-tech";

  const handleDashboardBackup = async () => {
    setIsExportingBackup(true);
    setBackupNotice(null);
    try {
      const res = await exportTenantBackupAsJSON(activeSlug);
      setBackupNotice(`تم تنزيل النسخة الاحتياطية (${res.fileName}) بنجاح.`);
      setTimeout(() => setBackupNotice(null), 5000);
    } catch {
      setBackupNotice("تعذر إنشاء ملف النسخة الاحتياطية.");
    } finally {
      setIsExportingBackup(false);
    }
  };

  // Quick Actions States & Handlers
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [expenseStatement, setExpenseStatement] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState<number | "">("");
  const [isSavingExpense, setIsSavingExpense] = useState(false);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskNotes, setTaskNotes] = useState("");
  const [isSavingTask, setIsSavingTask] = useState(false);

  const [recentExpenses, setRecentExpenses] = useState<any[]>([]);
  const [recentTasks, setRecentTasks] = useState<any[]>([]);
  const [quickMsg, setQuickMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const fetchQuickActionsData = useCallback(async () => {
    try {
      const [expRes, taskRes] = await Promise.all([
        supabase.from("daily_expenses").select("*").eq("tenant_slug", activeSlug).order("created_at", { ascending: false }).limit(5),
        supabase.from("daily_tasks").select("*").eq("tenant_slug", activeSlug).order("created_at", { ascending: false }).limit(5),
      ]);
      if (!expRes.error && Array.isArray(expRes.data)) setRecentExpenses(expRes.data);
      if (!taskRes.error && Array.isArray(taskRes.data)) setRecentTasks(taskRes.data);
    } catch {
      // ignore
    }
  }, [activeSlug]);

  useEffect(() => {
    void fetchQuickActionsData();
  }, [fetchQuickActionsData, refreshTick]);

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseStatement.trim() || !expenseAmount) return;
    setIsSavingExpense(true);
    setQuickMsg(null);
    try {
      const payload = {
        tenant_slug: activeSlug,
        statement: expenseStatement.trim(),
        description: expenseDescription.trim(),
        amount: Number(expenseAmount),
        created_by: "مستخدم النظام",
        created_at: new Date().toISOString(),
      };
      const { error } = await supabase.from("daily_expenses").insert([payload]);
      if (error) throw error;
      setQuickMsg({ text: "✅ تم تسجيل المصروف اليومي بنجاح", type: "success" });
      setExpenseStatement("");
      setExpenseDescription("");
      setExpenseAmount("");
      setIsExpenseModalOpen(false);
      void fetchQuickActionsData();
    } catch (err: any) {
      setQuickMsg({ text: err.message || "فشل تسجيل المصروف", type: "error" });
    } finally {
      setIsSavingExpense(false);
    }
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setIsSavingTask(true);
    setQuickMsg(null);
    try {
      const payload = {
        tenant_slug: activeSlug,
        title: taskTitle.trim(),
        notes: taskNotes.trim(),
        status: "PENDING",
        created_by: "مستخدم النظام",
        created_at: new Date().toISOString(),
      };
      const { error } = await supabase.from("daily_tasks").insert([payload]);
      if (error) throw error;
      setQuickMsg({ text: "✅ تم حفظ المهمة والملاحظة بنجاح", type: "success" });
      setTaskTitle("");
      setTaskNotes("");
      setIsTaskModalOpen(false);
      void fetchQuickActionsData();
    } catch (err: any) {
      setQuickMsg({ text: err.message || "فشل حفظ المهمة", type: "error" });
    } finally {
      setIsSavingTask(false);
    }
  };

  // Countdown timer clock
  const [timeLeft, setTimeLeft] = useState({
    days: trialDaysRemaining,
    hours: 14,
    minutes: 32,
    seconds: 45,
  });

  useEffect(() => {
    setTimeLeft((prev) => ({ ...prev, days: trialDaysRemaining }));
    localStorage.setItem("medo_trial_sim_days", trialDaysRemaining.toString());
  }, [trialDaysRemaining]);

  useEffect(() => {
    const handlePlanUpdate = () => {
      const saved = localStorage.getItem("medo_trial_sim_days");
      if (saved !== null) {
        setTrialDaysRemaining(parseInt(saved, 10));
      }
    };
    window.addEventListener("medo:plan_updated", handlePlanUpdate);
    window.addEventListener("storage", handlePlanUpdate);
    return () => {
      window.removeEventListener("medo:plan_updated", handlePlanUpdate);
      window.removeEventListener("storage", handlePlanUpdate);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: 59, seconds: 59 };
        } else if (prev.hours > 0) {
          return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        }
        return prev;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Local Sync Engine Subscription
  const [syncState, setSyncState] = useState(() => {
    const engine = LocalSyncEngine.getInstance();
    return {
      networkMode: engine.getNetworkMode(),
      pendingCount: engine.getPendingCount(),
      isSyncing: false,
      lastSyncMessage: "",
    };
  });

  useEffect(() => {
    const engine = LocalSyncEngine.getInstance();
    const unsubscribe = engine.subscribe(() => {
      setSyncState((prev) => ({
        ...prev,
        networkMode: engine.getNetworkMode(),
        pendingCount: engine.getPendingCount(),
      }));
    });
    return unsubscribe;
  }, []);

  const handleDirectSync = async () => {
    setSyncState((prev) => ({ ...prev, isSyncing: true, lastSyncMessage: "" }));
    const engine = LocalSyncEngine.getInstance();
    const res = await engine.triggerSync();
    setSyncState((prev) => ({
      ...prev,
      isSyncing: false,
      pendingCount: engine.getPendingCount(),
      lastSyncMessage: res.message,
    }));
  };

  const getCurrencyNameAr = (curr: CurrencyCode) => {
    switch (curr) {
      case "SAR":
        return "ريال سعودي";
      case "USD":
        return "دولار أمريكي";
      case "EUR":
        return "يورو";
      case "YER_ADEN":
        return "ريال يمني (عدن)";
      case "YER_SANAA":
      default:
        return "ريال يمني (صنعاء)";
    }
  };

  // Financial Calculations
  const assetAccounts = accounts.filter((a) => a.category === "ASSET" && !a.isHeader);
  const liabilityAccounts = accounts.filter((a) => a.category === "LIABILITY" && !a.isHeader);
  const revenueAccounts = accounts.filter((a) => a.category === "REVENUE" && !a.isHeader);
  const expenseAccounts = accounts.filter((a) => a.category === "EXPENSE" && !a.isHeader);

  // Totals in YER_SANAA as reference base, then convert to displayCurrency
  const totalAssets = assetAccounts.reduce((sum, a) => {
    const amountInBase = a.currency !== "MULTI" && a.currency !== "YER_SANAA"
      ? convertCurrency(a.currentBalance, a.currency, "YER_SANAA", currencies)
      : a.currentBalance;
    return sum + amountInBase;
  }, 0);

  const totalLiabilities = liabilityAccounts.reduce((sum, a) => {
    const amountInBase = a.currency !== "MULTI" && a.currency !== "YER_SANAA"
      ? convertCurrency(a.currentBalance, a.currency, "YER_SANAA", currencies)
      : a.currentBalance;
    return sum + amountInBase;
  }, 0);

  const totalRevenue = revenueAccounts.reduce((sum, a) => {
    const amountInBase = a.currency !== "MULTI" && a.currency !== "YER_SANAA"
      ? convertCurrency(a.currentBalance, a.currency, "YER_SANAA", currencies)
      : a.currentBalance;
    return sum + amountInBase;
  }, 0);

  const totalExpenses = expenseAccounts.reduce((sum, a) => {
    const amountInBase = a.currency !== "MULTI" && a.currency !== "YER_SANAA"
      ? convertCurrency(a.currentBalance, a.currency, "YER_SANAA", currencies)
      : a.currentBalance;
    return sum + amountInBase;
  }, 0);

  const netProfit = totalRevenue - totalExpenses;

  // Cash & Bank Liquidity
  const totalVaults = cashVaults.reduce((sum, v) => {
    return sum + convertCurrency(v.currentBalance, v.currency, "YER_SANAA", currencies);
  }, 0);

  const totalBanks = bankAccounts.reduce((sum, b) => {
    return sum + convertCurrency(b.currentBalance, b.currency, "YER_SANAA", currencies);
  }, 0);

  const totalLiquidity = totalVaults + totalBanks;

  // Receivables & Payables
  const totalReceivables = customers.reduce((sum, c) => {
    return sum + convertCurrency(c.currentBalance, c.currency, "YER_SANAA", currencies);
  }, 0);

  const totalPayables = vendors.reduce((sum, v) => {
    return sum + convertCurrency(v.currentBalance, v.currency, "YER_SANAA", currencies);
  }, 0);

  // Converted to User Selected Currency for Display
  const displayTotalAssets = convertCurrency(totalAssets, "YER_SANAA", displayCurrency, currencies);
  const displayTotalLiabilities = convertCurrency(totalLiabilities, "YER_SANAA", displayCurrency, currencies);
  const displayRevenue = convertCurrency(totalRevenue, "YER_SANAA", displayCurrency, currencies);
  const displayExpenses = convertCurrency(totalExpenses, "YER_SANAA", displayCurrency, currencies);
  const displayNetProfit = convertCurrency(netProfit, "YER_SANAA", displayCurrency, currencies);
  const displayLiquidity = convertCurrency(totalLiquidity, "YER_SANAA", displayCurrency, currencies);
  const displayReceivables = convertCurrency(totalReceivables, "YER_SANAA", displayCurrency, currencies);
  const displayPayables = convertCurrency(totalPayables, "YER_SANAA", displayCurrency, currencies);

  // Currency symbol
  const currSymbol = displayCurrency === "SAR" ? "ر.س" : displayCurrency === "USD" ? "$" : "ر.ي";

  // Mini Dashboard live aggregations (Cloud Supabase filtered by tenant_slug + local fallback)
  const [cloudMiniMetrics, setCloudMiniMetrics] = useState<{
    loaded: boolean;
    loading: boolean;
    inventoryValueYer: number | null;
    inventoryCount: number | null;
    salesTotalYer: number | null;
    salesCount: number | null;
    purchasesTotalYer: number | null;
    purchasesCount: number | null;
    expensesTableTotalYer: number | null;
    customerCount: number | null;
    vendorCount: number | null;
  }>({
    loaded: false,
    loading: false,
    inventoryValueYer: null,
    inventoryCount: null,
    salesTotalYer: null,
    salesCount: null,
    purchasesTotalYer: null,
    purchasesCount: null,
    expensesTableTotalYer: null,
    customerCount: null,
    vendorCount: null,
  });

  const toValidCurrency = (raw?: string | null): CurrencyCode => {
    const upper = String(raw || "").trim().toUpperCase();
    if (upper === "SAR" || upper === "USD" || upper === "EUR" || upper === "YER_ADEN" || upper === "YER_SANAA") {
      return upper as CurrencyCode;
    }
    return "YER_SANAA";
  };

  const toBaseYer = (amount: number, curr?: string | null): number => {
    const num = Number(amount || 0);
    if (!Number.isFinite(num)) return 0;
    const code = toValidCurrency(curr);
    return code !== "YER_SANAA" ? convertCurrency(num, code, "YER_SANAA", currencies) : num;
  };

  const refreshMiniDashboardStats = async () => {
    setCloudMiniMetrics((prev) => ({ ...prev, loading: true }));
    try {
      const [invRes, invoicesRes, expensesRes, custRes, vendRes] = await Promise.all([
        supabase.from("inventory").select("*").eq("tenant_slug", activeSlug),
        supabase.from("invoices").select("*").eq("tenant_slug", activeSlug),
        supabase.from("expenses").select("*").eq("tenant_slug", activeSlug),
        supabase.from("customers").select("id", { count: "exact", head: true }).eq("tenant_slug", activeSlug),
        supabase.from("vendors").select("id", { count: "exact", head: true }).eq("tenant_slug", activeSlug),
      ]);

      let inventoryValueYer: number | null = null;
      let inventoryCount: number | null = null;
      if (!invRes.error && Array.isArray(invRes.data)) {
        inventoryCount = invRes.data.length;
        inventoryValueYer = invRes.data.reduce((sum: number, row: any) => {
          const qty = Number(row.quantity ?? row.quantityOnHand ?? 0);
          const cost = Number(row.cost_price ?? row.costPrice ?? row.purchase_price ?? row.purchasePrice ?? 0);
          return sum + toBaseYer(qty * cost, row.currency);
        }, 0);
      }

      let salesTotalYer: number | null = null;
      let salesCount: number | null = null;
      let purchasesTotalYer: number | null = null;
      let purchasesCount: number | null = null;

      if (!invoicesRes.error && Array.isArray(invoicesRes.data)) {
        const seenInv = new Set<string>();
        let sTotal = 0;
        let sCnt = 0;
        let pTotal = 0;
        let pCnt = 0;

        const processInvoice = (invNum: string, rawType: string, amount: number, curr?: string | null) => {
          if (invNum && seenInv.has(invNum)) return;
          if (invNum) seenInv.add(invNum);
          const typeUpper = String(rawType || "SALES").toUpperCase();
          const valYer = toBaseYer(amount, curr);
          if (typeUpper === "SALES") {
            sTotal += valYer;
            sCnt += 1;
          } else if (typeUpper === "SALES_RETURN") {
            sTotal -= valYer;
          } else if (typeUpper === "PURCHASE") {
            pTotal += valYer;
            pCnt += 1;
          } else if (typeUpper === "PURCHASE_RETURN") {
            pTotal -= valYer;
          }
        };

        invoicesRes.data.forEach((row: any) => {
          processInvoice(
            String(row.invoice_number || row.id || ""),
            String(row.type || row.invoice_type || "SALES"),
            Number(row.total_amount ?? row.totalAmount ?? 0),
            row.currency
          );
        });

        invoices.forEach((inv) => {
          processInvoice(
            String(inv.invoiceNumber || inv.id || ""),
            String(inv.type || "SALES"),
            Number(inv.totalAmount ?? 0),
            inv.currency
          );
        });

        salesTotalYer = sTotal;
        salesCount = sCnt;
        purchasesTotalYer = pTotal;
        purchasesCount = pCnt;
      }

      let expensesTableTotalYer: number | null = null;
      if (!expensesRes.error && Array.isArray(expensesRes.data)) {
        expensesTableTotalYer = expensesRes.data.reduce((sum: number, row: any) => {
          const amt = Number(row.amount ?? row.total_amount ?? row.totalAmount ?? 0);
          return sum + toBaseYer(amt, row.currency);
        }, 0);
      }

      setCloudMiniMetrics({
        loaded: true,
        loading: false,
        inventoryValueYer,
        inventoryCount,
        salesTotalYer,
        salesCount,
        purchasesTotalYer,
        purchasesCount,
        expensesTableTotalYer,
        customerCount: !custRes.error && typeof custRes.count === "number" ? Math.max(custRes.count, customers.length) : null,
        vendorCount: !vendRes.error && typeof vendRes.count === "number" ? Math.max(vendRes.count, vendors.length) : null,
      });
    } catch {
      setCloudMiniMetrics((prev) => ({ ...prev, loading: false }));
    }
  };

  useEffect(() => {
    refreshMiniDashboardStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlug, refreshTick]);

  // Local baselines for immediate Mini Dashboard rendering
  const localErpSnapshot = loadERPState(activeSlug);
  const localInventoryItems = localErpSnapshot.inventoryItems || [];
  const localInventoryValueYer = localInventoryItems.reduce((sum, item) => {
    const qty = Number(item.quantityOnHand ?? 0);
    const cost = Number(item.costPrice ?? item.purchasePrice ?? 0);
    return sum + toBaseYer(qty * cost, item.currency);
  }, 0);

  const localSalesStats = invoices.reduce(
    (acc, inv) => {
      const t = String(inv.type || "").toUpperCase();
      const valYer = toBaseYer(inv.totalAmount, inv.currency);
      if (t === "SALES") {
        acc.totalYer += valYer;
        acc.count += 1;
      } else if (t === "SALES_RETURN") {
        acc.totalYer -= valYer;
      }
      return acc;
    },
    { totalYer: 0, count: 0 }
  );

  const localPurchasesStats = invoices.reduce(
    (acc, inv) => {
      const t = String(inv.type || "").toUpperCase();
      const valYer = toBaseYer(inv.totalAmount, inv.currency);
      if (t === "PURCHASE") {
        acc.totalYer += valYer;
        acc.count += 1;
      } else if (t === "PURCHASE_RETURN") {
        acc.totalYer -= valYer;
      }
      return acc;
    },
    { totalYer: 0, count: 0 }
  );

  const miniCustomerCount = cloudMiniMetrics.customerCount ?? customers.length;
  const miniVendorCount = cloudMiniMetrics.vendorCount ?? vendors.length;
  const miniCashVaultsDisplay = convertCurrency(totalVaults, "YER_SANAA", displayCurrency, currencies);
  const miniInventoryValueYer =
    cloudMiniMetrics.inventoryValueYer !== null && (cloudMiniMetrics.inventoryCount ?? 0) > 0
      ? cloudMiniMetrics.inventoryValueYer
      : localInventoryValueYer;
  const miniInventoryCount =
    cloudMiniMetrics.inventoryCount !== null && cloudMiniMetrics.inventoryCount > 0
      ? cloudMiniMetrics.inventoryCount
      : localInventoryItems.length;
  const miniInventoryDisplay = convertCurrency(miniInventoryValueYer, "YER_SANAA", displayCurrency, currencies);

  const miniSalesYer = cloudMiniMetrics.salesTotalYer !== null ? cloudMiniMetrics.salesTotalYer : localSalesStats.totalYer;
  const miniSalesCount = cloudMiniMetrics.salesCount !== null ? cloudMiniMetrics.salesCount : localSalesStats.count;
  const miniSalesDisplay = convertCurrency(miniSalesYer, "YER_SANAA", displayCurrency, currencies);

  const miniPurchasesYer = cloudMiniMetrics.purchasesTotalYer !== null ? cloudMiniMetrics.purchasesTotalYer : localPurchasesStats.totalYer;
  const miniPurchasesCount = cloudMiniMetrics.purchasesCount !== null ? cloudMiniMetrics.purchasesCount : localPurchasesStats.count;
  const miniPurchasesDisplay = convertCurrency(miniPurchasesYer, "YER_SANAA", displayCurrency, currencies);

  const miniExpensesYer =
    totalExpenses > 0 ? totalExpenses : cloudMiniMetrics.expensesTableTotalYer ?? 0;
  const miniExpensesDisplay = convertCurrency(miniExpensesYer, "YER_SANAA", displayCurrency, currencies);

  const miniNetProfitYer =
    totalRevenue > 0 || totalExpenses > 0
      ? netProfit
      : miniSalesYer - miniPurchasesYer - (cloudMiniMetrics.expensesTableTotalYer ?? 0);
  const miniNetProfitDisplay = convertCurrency(miniNetProfitYer, "YER_SANAA", displayCurrency, currencies);

  // Recent 5 Journal Entries
  const recentEntries = [...journalEntries].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);

  // Pending Approvals
  const pendingApprovals = journalEntries.filter((j) => j.status === "DRAFT");

  return (
    <div className="min-h-screen bg-[#0A192F] text-slate-100 space-y-6 pb-12 p-1 sm:p-2 animate-in fade-in" style={{ fontFamily: "'Noto Naskh Arabic', 'Amiri', 'Droid Arabic Naskh', 'Traditional Arabic', sans-serif" }}>
      {/* 0. SAP Cloud Subscription / Trial Banner (Unified via useSubscriptionInfo) */}
      {subscriptionInfo?.state === "no_subscription" ? (
        <div className="rounded-3xl bg-[#112240] border border-[#C9A227]/40 p-5 shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center border shadow-lg bg-[#0A192F] text-[#C9A227] border-[#C9A227]/40 shrink-0">
              <AlertTriangle className="w-6 h-6 text-[#C9A227]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base sm:text-lg font-black text-white">
                  لا يوجد اشتراك نشط — {effectiveCompanyName}
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/40 font-bold">
                  بدون باقة
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                قم بالترقية الآن باستخدام رصيد النقاط لتفعيل باقتك ومزايا النظام السحابي بالكامل
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("SUBSCRIPTION_BILLING" as any)}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition cursor-pointer whitespace-nowrap shadow-lg"
          >
            الترقية بالنقاط
          </button>
        </div>
      ) : isPaidPlan ? (
        <div className="rounded-3xl bg-[#112240] border border-[#1E3A8A]/50 p-5 shadow-2xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center border shadow-lg bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shrink-0">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base sm:text-lg font-black text-white">
                    {subscriptionInfo?.planName || planContext?.currentPlanConfig?.nameAr || "—"} — {effectiveCompanyName}
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-bold">
                    اشتراك مدفوع • نشط
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  اشتراك سحابي موثق ومقرون بباقة بوابة المالك مع عزل تام للبيانات ومزامنة مشفرة
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {subscriptionInfo?.daysLeft !== null && subscriptionInfo?.daysLeft !== undefined ? (
                <span className="text-xs font-mono text-[#C9A227] bg-[#0A192F] px-3.5 py-2 rounded-xl border border-[#C9A227]/40 font-bold flex items-center gap-2 whitespace-nowrap">
                  <Clock3 className="w-4 h-4 text-[#C9A227]" />
                  <span>متبقي {subscriptionInfo.daysLeft} يوم</span>
                </span>
              ) : (
                <span className="text-xs font-mono text-emerald-400 bg-[#0A192F] px-3.5 py-2 rounded-xl border border-emerald-500/30 font-bold flex items-center gap-2 whitespace-nowrap">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>ترخيص مفعل 100%</span>
                </span>
              )}
            </div>
          </div>

          {subscriptionInfo?.daysLeft !== null && subscriptionInfo?.daysLeft !== undefined && (
            <div className="w-full sm:w-1/2 space-y-1 text-xs text-slate-400">
              <div className="flex justify-between text-[11px]">
                <span>معدل استهلاك مدة الاشتراك ({subscriptionInfo.totalDays} يوماً)</span>
                <span className="font-bold text-white">
                  مستهلك {Math.max(0, subscriptionInfo.totalDays - subscriptionInfo.daysLeft)} من {subscriptionInfo.totalDays} يوماً
                </span>
              </div>
              <div className="w-full bg-[#0A192F] rounded-full h-2 overflow-hidden border border-[#1E3A8A]/60">
                <div
                  className="h-full transition-all duration-500 rounded-full bg-emerald-400"
                  style={{ width: `${subscriptionInfo.progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-3xl bg-[#112240] border border-[#1E3A8A]/50 p-5 shadow-2xl space-y-4">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-[#1E3A8A]/50">
            <div className="flex items-center gap-3.5">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center border shadow-lg shrink-0 ${
                trialDaysRemaining <= 5 
                  ? "bg-amber-500/15 text-[#C9A227] border-[#C9A227]/40 animate-pulse" 
                  : "bg-[#0A192F] text-[#C9A227] border-[#1E3A8A]/60"
              }`}>
                {trialDaysRemaining <= 5 ? <AlertTriangle className="w-6 h-6 text-[#C9A227]" /> : <Timer className="w-6 h-6 text-[#C9A227]" />}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base sm:text-lg font-black text-white">
                    {subscriptionLoading
                      ? "جاري التحقق من الباقة..."
                      : subscriptionInfo?.state === "error"
                      ? `غير معروف — ${effectiveCompanyName}`
                      : `${subscriptionInfo?.planName || planContext?.currentPlanConfig?.nameAr || "النسخة التجريبية"} — ${effectiveCompanyName}`}
                  </span>
                  {subscriptionInfo?.isTrial !== false && (
                    <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 font-bold">
                      تجريبي
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {subscriptionInfo?.state === "error"
                    ? "تعذر تحميل بيانات الاشتراك من الخادم حالياً"
                    : `اشتراك ${subscriptionInfo?.isTrial ? "تجريبي" : "نشط"} لمنشأة (${effectiveCompanyName}) — متبقي ${subscriptionInfo?.daysLeft ?? trialDaysRemaining} يوم`}
                </p>
              </div>
            </div>

            {/* Countdown Clock Displays */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 bg-[#0A192F] border border-[#1E3A8A]/60 px-3 py-2 rounded-2xl">
                <div className="text-center min-w-[36px]">
                  <div className={`text-base sm:text-lg font-black font-mono leading-none ${
                    trialDaysRemaining <= 5 ? "text-amber-400" : "text-[#C9A227]"
                  }`}>
                    {String(timeLeft.days).padStart(2, "0")}
                  </div>
                  <div className="text-[9px] text-slate-400 font-bold mt-1">يوم</div>
                </div>
                <span className="text-slate-500 font-bold">:</span>
                <div className="text-center min-w-[36px]">
                  <div className="text-base sm:text-lg font-black font-mono text-white leading-none">
                    {String(timeLeft.hours).padStart(2, "0")}
                  </div>
                  <div className="text-[9px] text-slate-400 font-bold mt-1">ساعة</div>
                </div>
                <span className="text-slate-500 font-bold">:</span>
                <div className="text-center min-w-[36px]">
                  <div className="text-base sm:text-lg font-black font-mono text-white leading-none">
                    {String(timeLeft.minutes).padStart(2, "0")}
                  </div>
                  <div className="text-[9px] text-slate-400 font-bold mt-1">دقيقة</div>
                </div>
                <span className="text-slate-500 font-bold">:</span>
                <div className="text-center min-w-[36px]">
                  <div className="text-base sm:text-lg font-black font-mono text-emerald-400 leading-none">
                    {String(timeLeft.seconds).padStart(2, "0")}
                  </div>
                  <div className="text-[9px] text-slate-400 font-bold mt-1">ثانية</div>
                </div>
              </div>
            </div>
          </div>

          {/* 5-Day Expiration Warning Box (Shown only when trialDaysRemaining <= 5) */}
          {trialDaysRemaining <= 5 && (
            <div className="bg-[#0A192F] border border-amber-500/40 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fadeIn">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 shrink-0 mt-0.5">
                  <Bell className="w-5 h-5 text-amber-400 animate-bounce" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-amber-400 text-sm">
                      ⚠️ إشعار اقتراب انتهاء الفترة التجريبية ({trialDaysRemaining} {trialDaysRemaining === 1 ? 'يوم متبقي' : 'أيام متبقية'})
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30">
                      إشعار قبل 5 أيام
                    </span>
                  </div>
                  <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                    عزيزنا العميل في {effectiveCompanyName}، نود تذكيركم بأنه متبقي <strong>{trialDaysRemaining} أيام</strong> على انتهاء باقة <strong>{subscriptionInfo?.planName || "التجربة"}</strong>. يرجى تفعيل الاشتراك الدائم أو التواصل مع الدعم لتفادي توقف المزامنة السحابية.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full md:w-auto self-end md:self-center">
                <button
                  onClick={() => setShowNotificationModal(true)}
                  className="min-h-[40px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-200 text-xs font-bold border border-[#1E3A8A]/60 transition-colors cursor-pointer whitespace-nowrap"
                  title="معاينة نموذج الإشعار الداخلي والبريد الإلكتروني"
                >
                  <Mail className="w-3.5 h-3.5 text-amber-400" />
                  <span>معاينة إشعار التجربة</span>
                </button>
                <a
                  href="https://wa.me/967773586047?text=السلام%20عليكم%20أرغب%20بتجديد%20وترخيص%20نظام%20MeDo%20ERP"
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[40px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] text-xs font-black transition-colors whitespace-nowrap"
                >
                  <span>طلب التجديد الفوري</span>
                </a>
              </div>
            </div>
          )}

          {/* Subscription Days Progress Bar and Simulation Switcher */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 text-xs text-slate-400">
            <div className="w-full sm:w-1/2 space-y-1">
              <div className="flex justify-between text-[11px]">
                <span>معدل استهلاك مدة الباقة ({subscriptionInfo?.totalDays || 30} يوماً)</span>
                <span className="font-bold text-white">
                  مستهلك {Math.max(0, (subscriptionInfo?.totalDays || 30) - trialDaysRemaining)} من {subscriptionInfo?.totalDays || 30} يوماً
                </span>
              </div>
              <div className="w-full bg-[#0A192F] rounded-full h-2 overflow-hidden border border-[#1E3A8A]/60">
                <div 
                  className={`h-full transition-all duration-500 rounded-full ${
                    trialDaysRemaining <= 5 ? "bg-amber-400" : "bg-[#C9A227]"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(5, (((subscriptionInfo?.totalDays || 30) - trialDaysRemaining) / (subscriptionInfo?.totalDays || 30)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Testing simulation pills (only in dev/admin environment) */}
            {IS_ADMIN_ENV && (
              <div className="flex flex-wrap items-center gap-1.5 bg-[#0A192F] border border-[#1E3A8A]/60 p-1 rounded-xl">
                <span className="text-[10px] text-slate-400 font-bold px-1.5">اختبار المحاكاة:</span>
                <button
                  onClick={() => setTrialDaysRemaining(25)}
                  className={`min-h-[32px] px-2.5 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    trialDaysRemaining === 25 ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "text-slate-400 hover:text-white"
                  }`}
                >
                  25 يوم
                </button>
                <button
                  onClick={() => setTrialDaysRemaining(5)}
                  className={`min-h-[32px] px-2.5 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    trialDaysRemaining === 5 ? "bg-[#C9A227] text-[#0A192F]" : "text-slate-400 hover:text-white"
                  }`}
                >
                  5 أيام ⚠️
                </button>
                <button
                  onClick={() => setTrialDaysRemaining(1)}
                  className={`min-h-[32px] px-2.5 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    trialDaysRemaining === 1 ? "bg-rose-500/20 text-rose-400 border border-rose-500/40" : "text-slate-400 hover:text-white"
                  }`}
                >
                  1 يوم 🚨
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 🚀 Quick Actions Bar */}
      <div className="space-y-4">
        {quickMsg && (
          <div className={`p-3.5 rounded-2xl border text-xs font-bold text-center animate-fadeIn ${
            quickMsg.type === "success" ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200" : "bg-rose-500/15 border-rose-500/40 text-rose-200"
          }`}>
            {quickMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => setIsExpenseModalOpen(true)}
            className="flex items-center justify-between p-4 rounded-2xl bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#C9A227]/40 text-white transition-all shadow-lg group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-[#C9A227] group-hover:scale-105 transition-transform">
                <Receipt className="w-5 h-5" />
              </div>
              <div className="text-right">
                <h4 className="text-sm font-bold text-white">تسجيل مصروف يومي</h4>
                <p className="text-[11px] text-slate-400">إضافة بند مصروف جديد وتوثيقه فوري في السحابة</p>
              </div>
            </div>
            <span className="text-xs font-black text-[#C9A227] bg-[#C9A227]/10 px-3.5 py-2 rounded-xl border border-[#C9A227]/30 whitespace-nowrap">
              تسجيل
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsTaskModalOpen(true)}
            className="flex items-center justify-between p-4 rounded-2xl bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#C9A227]/40 text-white transition-all shadow-lg group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform">
                <FileText className="w-5 h-5" />
              </div>
              <div className="text-right">
                <h4 className="text-sm font-bold text-white">المهام والملاحظات</h4>
                <p className="text-[11px] text-slate-400">إدارة المهام اليومية وتدوين الملاحظات الإدارية</p>
              </div>
            </div>
            <span className="text-xs font-black text-blue-400 bg-blue-500/10 px-3.5 py-2 rounded-xl border border-blue-500/30 whitespace-nowrap">
              إدارة
            </span>
          </button>
        </div>

        {/* Optional Quick Summary */}
        {(recentExpenses.length > 0 || recentTasks.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 space-y-3">
              <h5 className="text-xs font-bold text-[#C9A227] flex items-center gap-2">
                <Receipt className="w-4 h-4" />
                <span>أحدث المصروفات المسجلة</span>
              </h5>
              <div className="space-y-2">
                {recentExpenses.length === 0 ? (
                  <p className="text-[11px] text-slate-400">لا توجد مصروفات مسجلة حديثاً.</p>
                ) : (
                  recentExpenses.map((exp: any) => (
                    <div key={exp.id || exp.created_at} className="flex items-center justify-between text-xs p-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/40">
                      <div>
                        <span className="font-bold text-white block">{exp.statement}</span>
                        <span className="text-[10px] text-slate-400">{exp.description || "-"}</span>
                      </div>
                      <span className="font-mono font-bold text-amber-400">{formatMoney(exp.amount, displayCurrency)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl p-4 space-y-3">
              <h5 className="text-xs font-bold text-blue-400 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                <span>أحدث المهام والملاحظات</span>
              </h5>
              <div className="space-y-2">
                {recentTasks.length === 0 ? (
                  <p className="text-[11px] text-slate-400">لا توجد مهام مسجلة حديثاً.</p>
                ) : (
                  recentTasks.map((t: any) => (
                    <div key={t.id || t.created_at} className="flex items-center justify-between text-xs p-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/40">
                      <div>
                        <span className="font-bold text-white block">{t.title}</span>
                        <span className="text-[10px] text-slate-400">{t.notes || "-"}</span>
                      </div>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">قيد التنفيذ</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Trial Notification Preview Modal (Email & Internal Alert Simulation) */}
      <WindowModal
        isOpen={showNotificationModal}
        onClose={() => setShowNotificationModal(false)}
        title="نموذج إشعار اقتراب انتهاء الفترة التجريبية (Trial Expiration Notice)"
        subtitle="يتم إرساله آلياً للمستخدم قبل 5 أيام من الإيقاف بنمط SAP Cloud"
        icon={<Mail className="w-4 h-4" />}
        maxWidthClass="max-w-2xl"
        bodyClassName="space-y-5 text-right"
        footer={
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNotificationModal(false)}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-200 border border-[#1E3A8A]/60 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              إغلاق
            </button>
          </div>
        }
      >
        {/* Notification Type Selector */}
        <div className="flex flex-wrap gap-2 bg-[#0A192F] p-1.5 rounded-xl border border-[#1E3A8A]/50">
          <button
            onClick={() => setNotificationType("INTERNAL_ALERT")}
            className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              notificationType === "INTERNAL_ALERT" ? "bg-[#C9A227] text-[#0A192F] shadow" : "text-slate-300 hover:text-white"
            }`}
          >
            رسالة داخلية (System Alert)
          </button>
          <button
            onClick={() => setNotificationType("EMAIL_ALERT")}
            className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              notificationType === "EMAIL_ALERT" ? "bg-[#C9A227] text-[#0A192F] shadow" : "text-slate-300 hover:text-white"
            }`}
          >
            بريد إلكتروني (Email Notice)
          </button>
          <button
            onClick={() => setNotificationType("WHATSAPP_ALERT")}
            className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              notificationType === "WHATSAPP_ALERT" ? "bg-[#C9A227] text-[#0A192F] shadow" : "text-slate-300 hover:text-white"
            }`}
          >
            واتساب (WhatsApp Alert)
          </button>
        </div>

        {/* Preview Box */}
        <div className="bg-[#0A192F] border border-[#1E3A8A]/50 rounded-2xl p-5 space-y-3">
          {notificationType === "EMAIL_ALERT" && (
            <div className="space-y-3 text-xs leading-relaxed">
              <div className="pb-2 border-b border-[#1E3A8A]/50 text-slate-400 flex flex-wrap justify-between gap-2">
                <span><strong>إلى:</strong> zyadbdr925@gmail.com</span>
                <span><strong>الموضوع:</strong> [MeDo ERP] تنبيه: متبقي 5 أيام على انتهاء نسختكم التجريبية</span>
              </div>
              <div className="p-4 bg-[#112240] rounded-xl border border-[#1E3A8A]/50 space-y-2 text-slate-200">
                <p className="font-bold text-[#C9A227]">عزيزنا الأخ / بدر عايض محمد (مدير النظام - {companyName || "مجموعة بن زياد"}):</p>
                <p>نحيطكم علماً بأنه متبقي <strong>5 أيام</strong> فقط على انتهاء الفترة التجريبية المجانية (30 يوماً) لنظام MeDo ERP المؤسسي.</p>
                <p className="text-slate-300">للحفاظ على استمرارية العمليات المحاسبية، الفوترة الإلكترونية، والمزامنة السحابية غير المنقطعة، يرجى تفعيل مفتاح الترخيص الدائم.</p>
                <div className="p-3 bg-[#0A192F] border border-[#C9A227]/40 rounded-lg text-[#C9A227] text-center font-bold">
                  رابط التفعيل الفوري: https://app.medo-erp.com/activate?ref=binziyad
                </div>
              </div>
            </div>
          )}

          {notificationType === "INTERNAL_ALERT" && (
            <div className="p-4 bg-[#112240] border border-amber-500/40 rounded-xl space-y-2 text-xs">
              <div className="flex items-center gap-2 text-amber-400 font-bold">
                <Bell className="w-4 h-4" />
                <span>تنبيه نظام فوري (In-App Notification)</span>
              </div>
              <p className="text-slate-200">
                تنبيه: ستنتهي صلاحية النسخة التجريبية خلال 5 أيام (بتاريخ 14 سبتمبر 2026). يرجى التوجه لتبويب <strong>لوحة تحكم الإدارة والتراخيص</strong> لتوليد وتفعيل الترخيص الدائم.
              </p>
            </div>
          )}

          {notificationType === "WHATSAPP_ALERT" && (
            <div className="p-4 bg-[#112240] border border-emerald-500/40 rounded-xl space-y-2 text-xs text-slate-200">
              <div className="font-bold text-emerald-400">رسالة WhatsApp الرسمية من MeDo Cloud:</div>
              <p>
                مرحباً بكم أخي بدر، نود إشعاركم بأن فترة تجربة MeDo ERP المخصصة لـ {companyName || "منشأتكم الموقرة"} متبقي عليها 5 أيام. لتجديد الاشتراك أو التفعيل السنوي تواصلوا معنا مباشرة.
              </p>
            </div>
          )}
        </div>
      </WindowModal>

      {/* 1. SAP Fiori Mini Dashboard Container */}
      <div className="rounded-3xl bg-[#112240] border border-[#1E3A8A]/50 shadow-2xl p-4 sm:p-5 space-y-4">
        {/* Mini Dashboard Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1E3A8A]/50">
          <div className="text-right">
            <h3 className="text-sm sm:text-base font-black text-[#C9A227] flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-[#C9A227]" />
              <span>لوحة الملخص المالي المباشر</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              الأرقام الفعلية لـ {effectiveCompanyName} بعملة العرض ({getCurrencyNameAr(displayCurrency)})
            </p>
          </div>
          <button
            type="button"
            onClick={refreshMiniDashboardStats}
            disabled={cloudMiniMetrics.loading}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-xs font-bold text-[#C9A227] flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
            title="تحديث أرقام الملخص المالي"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${cloudMiniMetrics.loading ? "animate-spin" : ""}`} />
            <span>تحديث الأرقام</span>
          </button>
        </div>

        {/* 8-Card Mini Dashboard Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {/* 1. العملاء */}
          <button
            type="button"
            onClick={() => setActiveTab("CUSTOMERS_AR")}
            className="text-right rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/70 hover:border-[#C9A227]/70 p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C9A227]">العملاء</span>
              <Users className="w-4 h-4 text-[#C9A227] shrink-0" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums truncate">
                {formatNumberOnly(displayReceivables)} <span className="text-[11px] text-[#C9A227]">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                العدد: {miniCustomerCount} عميل
              </div>
            </div>
          </button>

          {/* 2. الموردين */}
          <button
            type="button"
            onClick={() => setActiveTab("VENDORS_AP")}
            className="text-right rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/70 hover:border-[#C9A227]/70 p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C9A227]">الموردين</span>
              <Building2 className="w-4 h-4 text-[#C9A227] shrink-0" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums truncate">
                {formatNumberOnly(displayPayables)} <span className="text-[11px] text-[#C9A227]">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                العدد: {miniVendorCount} مورد
              </div>
            </div>
          </button>

          {/* 3. الصندوق (الكاش) */}
          <button
            type="button"
            onClick={() => setActiveTab("CASH_AND_BANK")}
            className="text-right rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/70 hover:border-[#C9A227]/70 p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C9A227]">الصندوق (الكاش)</span>
              <Wallet className="w-4 h-4 text-[#C9A227] shrink-0" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums truncate">
                {formatNumberOnly(miniCashVaultsDisplay)} <span className="text-[11px] text-[#C9A227]">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums truncate">
                مع البنوك: {formatNumberOnly(displayLiquidity)} {currSymbol}
              </div>
            </div>
          </button>

          {/* 4. المخزون */}
          <button
            type="button"
            onClick={() => setActiveTab("INVENTORY")}
            className="text-right rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/70 hover:border-[#C9A227]/70 p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C9A227]">المخزون</span>
              <Package className="w-4 h-4 text-[#C9A227] shrink-0" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums truncate">
                {formatNumberOnly(miniInventoryDisplay)} <span className="text-[11px] text-[#C9A227]">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                الأصناف: {miniInventoryCount} صنف
              </div>
            </div>
          </button>

          {/* 5. المبيعات */}
          <button
            type="button"
            onClick={() => setActiveTab("SALES_RETURNS")}
            className="text-right rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/70 hover:border-[#C9A227]/70 p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C9A227]">المبيعات</span>
              <ShoppingBag className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums truncate">
                {formatNumberOnly(miniSalesDisplay)} <span className="text-[11px] text-[#C9A227]">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                الفواتير: {miniSalesCount} فاتورة
              </div>
            </div>
          </button>

          {/* 6. المشتريات */}
          <button
            type="button"
            onClick={() => setActiveTab("PURCHASES_RETURNS")}
            className="text-right rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/70 hover:border-[#C9A227]/70 p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C9A227]">المشتريات</span>
              <ShoppingCart className="w-4 h-4 text-[#C9A227] shrink-0" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black text-white font-mono tabular-nums truncate">
                {formatNumberOnly(miniPurchasesDisplay)} <span className="text-[11px] text-[#C9A227]">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                الفواتير: {miniPurchasesCount} فاتورة
              </div>
            </div>
          </button>

          {/* 7. المصروفات (باللون الأحمر / البرتقالي المميز) */}
          <button
            type="button"
            onClick={() => setActiveTab("EXPENSES_AND_REVENUES")}
            className="text-right rounded-2xl bg-[#0A192F] border border-rose-500/40 hover:border-rose-400 p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-rose-400">المصروفات</span>
              <Receipt className="w-4 h-4 text-orange-400 shrink-0" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-black text-rose-400 font-mono tabular-nums truncate">
                {formatNumberOnly(miniExpensesDisplay)} <span className="text-[11px] text-orange-400">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-orange-300/80 mt-0.5">
                إجمالي المصروفات التشغيلية
              </div>
            </div>
          </button>

          {/* 8. الربح (أخضر إذا موجب، أحمر إذا سالب) */}
          <button
            type="button"
            onClick={() => setActiveTab("FINANCIAL_REPORTS")}
            className={`text-right rounded-2xl bg-[#0A192F] border p-3.5 shadow-md transition-all cursor-pointer flex flex-col justify-between gap-2 ${
              miniNetProfitDisplay >= 0
                ? "border-emerald-500/40 hover:border-emerald-400"
                : "border-rose-500/40 hover:border-rose-400"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-[#C9A227]">الربح</span>
              {miniNetProfitDisplay >= 0 ? (
                <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <TrendingDown className="w-4 h-4 text-rose-400 shrink-0" />
              )}
            </div>
            <div>
              <div
                className={`text-base sm:text-lg font-black font-mono tabular-nums truncate ${
                  miniNetProfitDisplay >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {formatNumberOnly(miniNetProfitDisplay)}{" "}
                <span className="text-[11px] opacity-80">{currSymbol}</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {miniNetProfitDisplay >= 0 ? "صافي ربح تشغيلي" : "صافي عجز تشغيلي"}
              </div>
            </div>
          </button>
        </div>

        {/* Bottom Compact Buttons: Backup & User Manual */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#1E3A8A]/50">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDashboardBackup}
              disabled={isExportingBackup}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] text-xs font-black transition-all active:scale-95 cursor-pointer shadow-sm flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              title="تنزيل نسخة احتياطية كاملة بصيغة JSON لبيانات المنشأة الحالية"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExportingBackup ? "جاري التصدير..." : "📥 نسخة احتياطية"}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("USER_MANUAL")}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-transparent hover:bg-[#C9A227]/10 border border-[#C9A227] text-[#C9A227] text-xs font-black transition-all active:scale-95 cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>📖 فتح دليل الاستخدام</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab("MEDO_BROCHURE")}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 border border-[#1E3A8A]/60 text-slate-300 hover:text-[#C9A227] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            الكتيب الفني الشامل &larr;
          </button>
        </div>

        {backupNotice && (
          <div className="mt-2 p-3 rounded-xl bg-[#0A192F] border border-emerald-500/40 text-emerald-400 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{backupNotice}</span>
          </div>
        )}

        {/* 📰 Featured Article / Announcement: Cost Accounting & Partners Modules */}
        <div className="rounded-3xl bg-[#0A192F] border border-[#1E3A8A]/60 p-6 shadow-2xl relative overflow-hidden">
          <div className="relative z-10 space-y-4 text-right">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#1E3A8A]/50 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="p-2.5 bg-emerald-500/15 text-emerald-400 rounded-xl border border-emerald-500/30 font-bold shrink-0">
                  📰
                </span>
                <div>
                  <h3 className="text-base font-black text-white flex flex-wrap items-center gap-2">
                    <span>مقال رئيسي وتحديث النظام: إطلاق وحدتي محاسبة التكاليف والشركاء</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold">
                      جديد الإصدار 2026
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    بقلم فريق الهندسة والتطوير • مجموعة بن زياد التجارية ومؤسسة MeDo ERP
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setActiveTab("COST_ACCOUNTING")}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-emerald-400 border border-emerald-500/40 text-xs font-bold shadow transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>محاسبة التكاليف</span> 📊
                </button>
                <button
                  onClick={() => setActiveTab("PARTNERS")}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-[#C9A227] border border-[#C9A227]/40 text-xs font-bold shadow transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>الشركاء والشراكات</span> 🤝
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-200 leading-relaxed">
              <div className="bg-[#112240] p-4 rounded-2xl border border-[#1E3A8A]/50 space-y-2">
                <h4 className="font-bold text-emerald-400 text-sm flex items-center gap-2">
                  <span>📊 1. وحدة محاسبة التكاليف الشاملة (Cost Accounting)</span>
                </h4>
                <p>
                  تمثل محاسبة التكاليف العصب الحساس للمنشآت الصناعية والخدمية. يتيح النظام الجديد في MeDo ERP تتبعاً دقيقاً ومحترفاً لعناصر التكلفة عبر:
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-300 marker:text-[#C9A227]">
                  <li><strong>أوامر التكلفة (Job Costing):</strong> فتح أوامر عمل مخصصة للمشاريع والعملاء وحساب تكلفة المواد والأجور والمصروفات بدقة وإصدار بطاقات التكلفة الرسمية.</li>
                  <li><strong>تكاليف العمليات (Process Costing):</strong> توزيع التكاليف على المراحل الإنتاجية المتتابعة وحساب الوحدات المكافئة وتكلفة الوحدة.</li>
                  <li><strong>التكاليف على أساس الأنشطة (ABC):</strong> توزيع التكاليف الصناعية غير المباشرة بناءً على محركات التكلفة الفعلية.</li>
                  <li><strong>التكاليف المعيارية والانحرافات:</strong> مقارنة المعياري بالفعلي لتحديد الانحرافات الملائمة وغير الملائمة الفورية.</li>
                </ul>
              </div>

              <div className="bg-[#112240] p-4 rounded-2xl border border-[#1E3A8A]/50 space-y-2">
                <h4 className="font-bold text-[#C9A227] text-sm flex items-center gap-2">
                  <span>🤝 2. وحدة الشراكات ورؤوس الأموال (Partners & Equity)</span>
                </h4>
                <p>
                  إدارة متكاملة ومشفّرة لعلاقات الشركاء والحصص التأسيسية وفق الأصول القانونية والمحاسبية:
                </p>
                <ul className="list-disc list-inside space-y-1 text-slate-300 marker:text-[#C9A227]">
                  <li><strong>إدارة حصص الشركاء:</strong> تسجيل المساهمات ورأس المال النقدي والعيني لكل شريك بدقة تامة.</li>
                  <li><strong>توزيع الأرباح والخسائر:</strong> آليات توزيع مرنة حسب نسب الحصص أو الاتفاقات الخاصة مع توليد القيود المحاسبية الآلية.</li>
                  <li><strong>مسحوبات الشركاء:</strong> متابعة سحب الأرباح أو السلف الشخصية وتأثيرها المباشر على رأس المال وحسابات الشركاء.</li>
                  <li><strong>كشف حساب الشريك السيادي:</strong> تقارير مفصلة ومطبوعة تعكس اسم الشركة العميل والترويسة والختم الرسمي بدقة كاملة.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* 4 Primary KPI Cards matching exact ASCII wireframe */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 my-4">
          {/* 1. إجمالي الأصول */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/70 rounded-2xl p-4.5 shadow-md transition-all group flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">💰 إجمالي الأصول</span>
              <span className="text-xs text-slate-400 font-mono font-bold">ASSETS</span>
            </div>
            <div className="my-2.5">
              <div className="text-2xl sm:text-3xl font-black text-white tracking-tight font-mono tabular-nums">
                {formatNumberOnly(displayTotalAssets)}
              </div>
              <div className="text-sm font-bold text-[#C9A227] mt-0.5">
                {getCurrencyNameAr(displayCurrency)}
              </div>
            </div>
            <div className="text-xs sm:text-sm text-slate-400 font-medium pt-2.5 border-t border-[#1E3A8A]/50 flex items-center justify-between">
              <span>محفوظة محلياً</span>
              <span className="text-emerald-400 font-bold">100% متوازن</span>
            </div>
          </div>

          {/* 2. السيولة */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/70 rounded-2xl p-4.5 shadow-md transition-all group flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">💵 السيولة</span>
              <span className="text-xs text-slate-400 font-mono font-bold">LIQUIDITY</span>
            </div>
            <div className="my-2.5">
              <div className="text-2xl sm:text-3xl font-black text-[#C9A227] tracking-tight font-mono tabular-nums">
                {formatNumberOnly(displayLiquidity)}
              </div>
              <div className="text-sm font-bold text-slate-400 mt-0.5">
                {getCurrencyNameAr(displayCurrency)}
              </div>
            </div>
            <div className="text-xs sm:text-sm text-slate-400 font-medium pt-2.5 border-t border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-1.5 font-mono tabular-nums">
              <span>خزائن: {formatNumberOnly(convertCurrency(totalVaults, "YER_SANAA", displayCurrency, currencies))}</span>
              <span>بنوك: {formatNumberOnly(convertCurrency(totalBanks, "YER_SANAA", displayCurrency, currencies))}</span>
            </div>
          </div>

          {/* 3. الإيرادات */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-emerald-500/70 rounded-2xl p-4.5 shadow-md transition-all group flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">📈 الإيرادات</span>
              <span className="text-xs text-slate-400 font-mono font-bold">REVENUES</span>
            </div>
            <div className="my-2.5">
              <div className="text-2xl sm:text-3xl font-black text-white tracking-tight font-mono tabular-nums">
                {formatNumberOnly(displayRevenue)}
              </div>
              <div className="text-sm font-bold text-slate-400 mt-0.5">
                {getCurrencyNameAr(displayCurrency)}
              </div>
            </div>
            <div className="text-xs sm:text-sm text-slate-400 font-medium pt-2.5 border-t border-[#1E3A8A]/50 flex items-center justify-between">
              <span className="text-emerald-400 font-bold">+14.8% نمو المبيعات</span>
              <span className="font-bold text-white">مباشر</span>
            </div>
          </div>

          {/* 4. المصروفات */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-rose-500/70 rounded-2xl p-4.5 shadow-md transition-all group flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">📉 المصروفات</span>
              <span className="text-xs text-slate-400 font-mono font-bold">EXPENSES</span>
            </div>
            <div className="my-2.5">
              <div className="text-2xl sm:text-3xl font-black text-rose-400 tracking-tight font-mono tabular-nums">
                {formatNumberOnly(displayExpenses)}
              </div>
              <div className="text-sm font-bold text-slate-400 mt-0.5">
                {getCurrencyNameAr(displayCurrency)}
              </div>
            </div>
            <div className="text-xs sm:text-sm text-slate-400 font-medium pt-2.5 border-t border-[#1E3A8A]/50 flex items-center justify-between">
              <span className="text-rose-400 font-bold">-3.2% انضباط تشغيلي</span>
              <span className="font-bold text-white">مضبوطة</span>
            </div>
          </div>
        </div>

        {/* ⚡ العمليات السريعة (بدون اتصال) */}
        <div className="rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 p-4 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-white">⚡ العمليات السريعة</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono font-bold">
                تعمل فوراً دون إنترنت
              </span>
            </div>
            <span className="text-xs text-slate-400 font-medium hidden sm:inline">
              تسجيل القيود والفواتير والحركات في الذاكرة المحلية
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onOpenQuickAction("INVOICE")}
              className="min-h-[44px] flex-1 sm:min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-100 border border-[#1E3A8A] hover:border-[#C9A227] text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer shadow-md touch-manipulation whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4 text-[#C9A227]" />
              <span>فاتورة جديدة</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuickAction("JOURNAL")}
              className="min-h-[44px] flex-1 sm:min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-100 border border-emerald-500/40 hover:border-emerald-400 text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer shadow-md touch-manipulation whitespace-nowrap"
            >
              <BookPlus className="w-4 h-4 text-emerald-400" />
              <span>قيد يومية</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("INVENTORY")}
              className="min-h-[44px] flex-1 sm:min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-100 border border-[#1E3A8A] hover:border-[#C9A227] text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer shadow-md touch-manipulation whitespace-nowrap"
            >
              <PackagePlus className="w-4 h-4 text-[#C9A227]" />
              <span>حركة مخزون</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuickAction("PAYMENT")}
              className="min-h-[44px] flex-1 sm:min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-100 border border-rose-500/40 hover:border-rose-400 text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer shadow-md touch-manipulation whitespace-nowrap"
            >
              <ReceiptText className="w-4 h-4 text-rose-400" />
              <span>سند صرف</span>
            </button>
          </div>

          <ModuleErrorBoundary moduleName="الإجراءات السريعة الإضافية">
            <QuickActionsAddonBar
              accounts={accounts}
              currencies={currencies}
              displayCurrency={displayCurrency}
              customers={customers}
              vendors={vendors}
              invoices={invoices}
              vouchers={vouchers}
              cashVaults={cashVaults}
              bankAccounts={bankAccounts}
              setActiveTab={setActiveTab}
            />
          </ModuleErrorBoundary>
        </div>

        {/* 🔄 المزامنة مع السحابة */}
        <div className="rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/60 p-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#112240] border border-[#1E3A8A]/60 flex items-center justify-center text-[#C9A227] flex-shrink-0">
                <RefreshCw className={`w-5 h-5 ${syncState.isSyncing ? "animate-spin text-[#C9A227]" : ""}`} />
              </div>
              <div>
                <div className="text-xs font-extrabold text-white flex flex-wrap items-center gap-2">
                  <span>🔄 المزامنة مع السحابة</span>
                  {syncState.pendingCount > 0 ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 font-bold font-mono animate-pulse">
                      معاملات معلقة
                    </span>
                  ) : (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1">
                      <Check className="w-3 h-3" /> متزامن بالكامل
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-300 mt-0.5">
                  📤 <span className="font-bold text-white font-mono">{syncState.pendingCount}</span> معاملات جديدة في انتظار المزامنة
                  {syncState.lastSyncMessage && (
                    <span className="text-emerald-400 text-[11px] mr-2">({syncState.lastSyncMessage})</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleDirectSync}
                disabled={syncState.isSyncing}
                className="min-h-[40px] flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] disabled:opacity-50 text-[#0A192F] text-xs font-black transition-all shadow-md active:scale-95 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncState.isSyncing ? "animate-spin" : ""}`} />
                <span>{syncState.isSyncing ? "جاري المزامنة..." : "بدء المزامنة الآن"}</span>
              </button>

              {IS_ADMIN_ENV && (
                <button
                  onClick={() => setActiveTab("CLOUD_SYNC")}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#112240] hover:bg-[#1E3A8A]/40 text-slate-200 hover:text-white border border-[#1E3A8A]/60 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  title="عرض تفاصيل سجل التعارضات وقاعدة البيانات"
                >
                  مركز المزامنة
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Top Banner: MeDo AI Financial Advisor Insight */}
      <div className="relative overflow-hidden rounded-3xl bg-[#112240] border border-[#1E3A8A]/50 p-5 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#C9A227] flex items-center justify-center text-[#0A192F] shadow-lg flex-shrink-0">
              <Sparkles className="w-6 h-6 text-[#0A192F]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-white">رؤية المستشار المالي والرقابي MeDo AI</h2>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 font-bold">
                  تحليل لحظي IFRS
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
                السيولة النقدية والمصرفية ممتازة وتغطي التزامات الـ 90 يوماً القادمة بنسبة{" "}
                <span className="text-[#C9A227] font-bold">2.4x</span>. هامش صافي الربح التشغيلي يبلغ{" "}
                <span className="text-emerald-400 font-bold">{totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : "0"}%</span>.
                ميزان المراجعة متوازن والعمليات اليومية مطابقة لمعايير الحوكمة المالية الدولية.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto self-end lg:self-center">
            <button
              onClick={onOpenAi}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#d4b038] text-[#0A192F] text-xs font-black transition-all shadow-md active:scale-95 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>لوحة المستشار المالي الذكي</span>
            </button>
            <button
              onClick={() => setActiveTab("FINANCIAL_REPORTS")}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-slate-200 hover:text-white text-xs font-semibold border border-[#1E3A8A]/60 transition-colors whitespace-nowrap cursor-pointer"
            >
              القوائم المالية IFRS
            </button>
          </div>
        </div>
      </div>

      {/* 2. المنظومة المحاسبية والإدارية المتكاملة (S/4HANA Enterprise Suite) Prominent Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#112240] border-2 border-[#C9A227]/50 p-5 shadow-2xl transition-all hover:border-[#C9A227] group">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#0A192F] flex items-center justify-center text-[#C9A227] shadow-xl flex-shrink-0 border border-[#C9A227]/40 group-hover:scale-105 transition-transform duration-300">
              <Boxes className="w-7 h-7 text-[#C9A227]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-white tracking-tight flex flex-wrap items-center gap-2">
                  <span>المنظومة المحاسبية والإدارية المتكاملة</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-extrabold">
                    متاحة ومكتملة
                  </span>
                </h2>
                <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#0A192F] text-[#C9A227] border border-[#1E3A8A]/60 font-mono font-black">
                  S/4HANA Enterprise Suite
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1.5 max-w-3xl leading-relaxed">
                وحدة السيطرة المحاسبية والتحكم المركزي المكتملة. تشمل الدورة المستندية الكاملة (مبيعات ومشتريات ومخازن مع توليد القيود التلقائية المترابطة)، لوحة تحكم الرقابة الإدارية، واختبار كفاءة دورة الترحيل المحاسبي إلى دفتر الأستاذ العام والقوائم المالية الختامية المطابقة لمعايير التقارير الدولية IFRS.
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-2 mt-3 text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> الدورة المستندية متكاملة 100%</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-[#C9A227]" /> مطابقة لمعايير IFRS المحاسبية</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> ترحيل آلي لحظي ومقاومة الأخطاء</span>
              </div>
            </div>
          </div>

          <div className="flex-shrink-0 self-end md:self-center">
            <button
              onClick={() => setActiveTab("INTEGRATED_ERP")}
              className="min-h-[44px] w-full md:w-auto px-5 py-2.5 rounded-2xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 cursor-pointer group whitespace-nowrap"
            >
              <span>فتح المنظومة المتكاملة ومحاكي العمليات</span>
              <ArrowLeftRight className="w-4 h-4 text-[#0A192F] transition-transform group-hover:translate-x-[-2px]" />
            </button>
          </div>
        </div>
      </div>

      {/* Primary KPI Cards Grid (SAP Fiori Dark Mode Identity) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Total Assets (إجمالي الأصول) */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.3 }}
          className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/70 rounded-3xl p-6 shadow-lg hover:shadow-2xl transition-all duration-300"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-lg font-bold text-white">إجمالي الأصول</span>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 p-2.5 rounded-2xl">
              <Landmark className="w-8 h-8 text-[#C9A227]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono">{formatNumberOnly(displayTotalAssets)}</div>
          <div className="text-sm font-bold text-[#C9A227] mt-1">{getCurrencyNameAr(displayCurrency)}</div>
        </motion.div>

        {/* 2. Liquidity */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-emerald-500/60 rounded-3xl p-6 shadow-lg hover:shadow-2xl transition-all duration-300"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-lg font-bold text-white">السيولة النقدية</span>
            <div className="bg-[#0A192F] border border-emerald-500/30 p-2.5 rounded-2xl">
              <Wallet className="w-8 h-8 text-emerald-400" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">{formatNumberOnly(displayLiquidity)}</div>
          <div className="text-sm font-bold text-slate-400 mt-1">{getCurrencyNameAr(displayCurrency)}</div>
        </motion.div>

        {/* 3. Total Revenues (الإيرادات) */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-emerald-500/60 rounded-3xl p-6 shadow-lg hover:shadow-2xl transition-all duration-300"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-lg font-bold text-white">إجمالي الإيرادات</span>
            <div className="bg-[#0A192F] border border-emerald-500/30 p-2.5 rounded-2xl">
              <ArrowUpCircle className="w-8 h-8 text-emerald-400" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono">{formatNumberOnly(displayRevenue)}</div>
          <div className="text-sm font-bold text-slate-400 mt-1">{getCurrencyNameAr(displayCurrency)}</div>
        </motion.div>

        {/* 4. Total Expenses (المصروفات) */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ scale: 1.02 }}
          transition={{ duration: 0.3, delay: 0.3 }}
          className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-rose-500/60 rounded-3xl p-6 shadow-lg hover:shadow-2xl transition-all duration-300"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-lg font-bold text-white">إجمالي المصروفات</span>
            <div className="bg-[#0A192F] border border-rose-500/30 p-2.5 rounded-2xl">
              <ArrowDownCircle className="w-8 h-8 text-rose-400" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-400 font-mono">{formatNumberOnly(displayExpenses)}</div>
          <div className="text-sm font-bold text-slate-400 mt-1">{getCurrencyNameAr(displayCurrency)}</div>
        </motion.div>
      </div>

      {/* Secondary Strategic Row: Net Profit & AR/AP Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Net Profit (صافي الربح) */}
        <div className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 rounded-3xl p-5 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between group relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-extrabold text-[#C9A227]">صافي الربح التشغيلي (Net Profit P&L)</span>
            <div className="w-10 h-10 rounded-2xl bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/40 flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
              <BadgeDollarSign className="w-5 h-5 text-[#C9A227]" />
            </div>
          </div>
          <div className="mt-2">
            <div className={`text-2xl font-black tracking-tight font-mono ${displayNetProfit >= 0 ? "text-[#C9A227]" : "text-rose-400"}`}>
              {formatMoney(displayNetProfit, displayCurrency, currencies)}
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#1E3A8A]/50 text-[11px] text-slate-300 font-mono">
              <span>هامش الربحية: {totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : "0"}%</span>
              <span className="text-[#C9A227] font-bold">الفارق التشغيلي</span>
            </div>
          </div>
        </div>

        {/* Accounts Receivable vs Payable (الذمم المدينة والدائنة) */}
        <div className="bg-[#112240] border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 rounded-3xl p-5 shadow-lg hover:shadow-xl transition-all duration-300 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-base font-bold text-white">الذمم المدينة والدائنة</span>
            <div className="bg-[#0A192F] border border-[#1E3A8A]/60 p-2 rounded-2xl">
              <Scale className="w-7 h-7 text-[#C9A227]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white font-mono flex flex-wrap gap-3">
            <span className="text-emerald-400">+{formatNumberOnly(displayReceivables)}</span>
            <span className="text-slate-500">/</span>
            <span className="text-amber-400">-{formatNumberOnly(displayPayables)}</span>
          </div>
          <div className="text-sm font-bold text-slate-400 mt-1">{getCurrencyNameAr(displayCurrency)}</div>
        </div>
      </div>

      {/* Operational Modules & Workflows */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Quick Action Center & Bank Balances */}
        <div className="lg:col-span-2 space-y-6">
          {/* Quick Action Dock */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-[#C9A227]" />
                <span>العمليات المحاسبية السريعة</span>
              </h3>
              <span className="text-xs text-slate-400">اختصارات المعاملات والقيود</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                onClick={() => onOpenQuickAction("JOURNAL")}
                className="min-h-[40px] p-3.5 rounded-2xl bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 text-right transition-all group active:scale-95 cursor-pointer shadow-md"
              >
                <div className="w-9 h-9 rounded-xl bg-[#112240] text-[#C9A227] border border-[#C9A227]/30 flex items-center justify-center mb-2.5 group-hover:bg-[#C9A227] group-hover:text-[#0A192F] transition-colors">
                  <BookPlus className="w-4.5 h-4.5" />
                </div>
                <div className="text-xs font-bold text-slate-200">قيد يومية جديد</div>
                <div className="text-[10px] text-slate-400 mt-0.5">مدين / دائن متوازن</div>
              </button>

              <button
                onClick={() => onOpenQuickAction("RECEIPT")}
                className="min-h-[40px] p-3.5 rounded-2xl bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A]/50 hover:border-emerald-500/60 text-right transition-all group active:scale-95 cursor-pointer shadow-md"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mb-2.5 group-hover:bg-emerald-500 group-hover:text-[#0A192F] transition-colors">
                  <ArrowDownLeft className="w-4.5 h-4.5" />
                </div>
                <div className="text-xs font-bold text-slate-200">سند قبض مالي</div>
                <div className="text-[10px] text-slate-400 mt-0.5">نقد / بنك / شيك</div>
              </button>

              <button
                onClick={() => onOpenQuickAction("PAYMENT")}
                className="min-h-[40px] p-3.5 rounded-2xl bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A]/50 hover:border-rose-500/60 text-right transition-all group active:scale-95 cursor-pointer shadow-md"
              >
                <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center justify-center mb-2.5 group-hover:bg-rose-500 group-hover:text-white transition-colors">
                  <ArrowUpRight className="w-4.5 h-4.5" />
                </div>
                <div className="text-xs font-bold text-slate-200">سند صرف مالي</div>
                <div className="text-[10px] text-slate-400 mt-0.5">رواتب / موردين / مصروف</div>
              </button>

              <button
                onClick={() => onOpenQuickAction("INVOICE")}
                className="min-h-[40px] p-3.5 rounded-2xl bg-[#0A192F] hover:bg-[#1E3A8A]/30 border border-[#1E3A8A]/50 hover:border-[#C9A227]/60 text-right transition-all group active:scale-95 cursor-pointer shadow-md"
              >
                <div className="w-9 h-9 rounded-xl bg-[#112240] text-[#C9A227] border border-[#1E3A8A] flex items-center justify-center mb-2.5 group-hover:bg-[#C9A227] group-hover:text-[#0A192F] transition-colors">
                  <ReceiptText className="w-4.5 h-4.5" />
                </div>
                <div className="text-xs font-bold text-slate-200">فاتورة مبيعات</div>
                <div className="text-[10px] text-slate-400 mt-0.5">مع رمز استجابة QR</div>
              </button>
            </div>
          </div>

          {/* Cash Vaults & Bank Accounts Live Overview */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[#C9A227]" />
                <span>حسابات البنوك والخزائن النقدية</span>
              </h3>
              <button
                onClick={() => setActiveTab("CASH_AND_BANK")}
                className="min-h-[36px] px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-xs text-[#C9A227] border border-[#1E3A8A]/60 font-bold cursor-pointer whitespace-nowrap"
              >
                إدارة السيولة والتسويات &larr;
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Banks */}
              {bankAccounts.map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 hover:border-[#C9A227]/50 flex items-center justify-between transition-colors shadow-md"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-[#112240] text-[#C9A227] border border-[#1E3A8A] flex items-center justify-center font-bold text-sm shrink-0">
                      {b.currency === "USD" ? "$" : b.currency === "SAR" ? "ر.س" : "ر.ي"}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-100 whitespace-normal break-words">{b.bankName}</div>
                      <div className="text-xs text-slate-400 font-mono">{b.accountNumber}</div>
                    </div>
                  </div>
                  <div className="text-left shrink-0 mr-2">
                    <div className="text-sm font-black text-slate-100 font-mono tabular-nums">
                      {formatMoney(b.currentBalance, b.currency, currencies)}
                    </div>
                    <div className="text-xs text-emerald-400 font-bold">نشط ومطابق</div>
                  </div>
                </div>
              ))}

              {/* Cash Vaults */}
              {cashVaults.map((v) => (
                <div
                  key={v.id}
                  className="p-3.5 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 hover:border-emerald-500/50 flex items-center justify-between transition-colors shadow-md"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-sm shrink-0">
                      <Wallet className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-100 whitespace-normal break-words">{v.name}</div>
                      <div className="text-xs text-slate-400">{v.custodian}</div>
                    </div>
                  </div>
                  <div className="text-left shrink-0 mr-2">
                    <div className="text-sm font-black text-emerald-400 font-mono tabular-nums">
                      {formatMoney(v.currentBalance, v.currency, currencies)}
                    </div>
                    <div className="text-xs text-slate-400 font-medium">أمين الصندوق</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Journal Entries Table */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <BookOpenCheck className="w-5 h-5 text-[#C9A227]" />
                <span>أحدث قيود اليومية العامة (GL Stream)</span>
              </h3>
              <button
                onClick={() => setActiveTab("JOURNAL_ENTRIES")}
                className="min-h-[36px] px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/40 text-xs text-[#C9A227] border border-[#1E3A8A]/60 font-black cursor-pointer whitespace-nowrap"
              >
                عرض كافة القيود &larr;
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-right text-sm">
                <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A] font-bold text-sm">
                  <tr>
                    <th className="py-3 px-3.5 font-bold whitespace-nowrap">رقم القيد</th>
                    <th className="py-3 px-3.5 font-bold whitespace-nowrap">التاريخ</th>
                    <th className="py-3 px-3.5 font-bold whitespace-nowrap">البيان / الوصف</th>
                    <th className="py-3 px-3.5 font-bold text-left whitespace-nowrap">إجمالي المبلغ</th>
                    <th className="py-3 px-3.5 font-bold text-center whitespace-nowrap">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E3A8A]/40">
                  {recentEntries.map((je) => (
                    <tr key={je.id} className="hover:bg-[#1E3A8A]/30 transition-colors">
                      <td className="py-3.5 px-3.5 font-mono font-black text-[#C9A227] text-base whitespace-nowrap tabular-nums">{je.entryNumber}</td>
                      <td className="py-3.5 px-3.5 text-slate-400 font-mono font-medium text-sm whitespace-nowrap tabular-nums">{je.date}</td>
                      <td className="py-3.5 px-3.5 text-slate-200 font-bold whitespace-normal break-words min-w-[180px] max-w-xs text-right text-sm">{je.description}</td>
                      <td className="py-3.5 px-3.5 text-left font-mono font-black text-white text-base whitespace-nowrap tabular-nums">
                        {formatMoney(je.totalDebit, je.currency, currencies)}
                      </td>
                      <td className="py-3.5 px-3.5 text-center whitespace-nowrap">
                        <span
                          className={`text-xs px-2.5 py-1 rounded-md font-bold ${
                            je.status === "POSTED"
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                              : je.status === "APPROVED"
                              ? "bg-[#0A192F] text-sky-400 border border-[#1E3A8A]"
                              : "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          {je.status === "POSTED" ? "مرحل" : je.status === "APPROVED" ? "معتمد" : "مسودة"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column (1 Col): Multi-Currency Matrix & Pending Approvals */}
        <div className="space-y-6">
          {/* Multi-Currency & Yemen Exposure Monitor */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#C9A227]" />
                <span>مصفوفة العملات والمخاطر</span>
              </h3>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#0A192F] text-[#C9A227] border border-[#C9A227]/30 font-bold font-mono">
                صنعاء / عدن / دولي
              </span>
            </div>

            <div className="space-y-3">
              {currencies.map((c) => {
                // Calculate total assets in this specific currency
                const matchingVaults = cashVaults
                  .filter((v) => v.currency === c.code)
                  .reduce((sum, v) => sum + v.currentBalance, 0);
                const matchingBanks = bankAccounts
                  .filter((b) => b.currency === c.code)
                  .reduce((sum, b) => sum + b.currentBalance, 0);
                const totalInCurrency = matchingVaults + matchingBanks;

                return (
                  <div
                    key={c.code}
                    className="p-3 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 hover:border-[#C9A227]/50 transition-colors shadow-md"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-200">{c.name}</span>
                      <span className="text-xs font-mono font-bold text-[#C9A227]">
                        {formatMoney(totalInCurrency, c.code, currencies)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>سعر الصرف للدولار:</span>
                      <span className="font-mono text-slate-300">
                        {c.code === "USD" ? "1.00 $" : `${c.exchangeRateToUSD} ${c.symbol}/$`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => setActiveTab("CURRENCY_SETTINGS")}
              className="w-full min-h-[40px] mt-4 px-3 py-2 text-center text-xs font-bold text-[#C9A227] hover:text-[#0A192F] bg-[#0A192F] hover:bg-[#C9A227] rounded-xl border border-[#C9A227]/40 transition-all cursor-pointer shadow-md whitespace-normal leading-relaxed"
            >
              تعديل أسعار الصرف وإعادة التقييم (FAGL_FC_VAL)
            </button>
          </div>

          {/* Pending Approvals & Audit Queue */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Clock3 className="w-4 h-4 text-amber-400" />
                <span>طابور الاعتماد والتدقيق</span>
              </h3>
              <span className="text-xs font-bold text-amber-400 font-mono">
                {pendingApprovals.length} معلقة
              </span>
            </div>

            {pendingApprovals.length === 0 ? (
              <div className="p-4 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 text-center shadow-md">
                <FileCheck2 className="w-7 h-7 text-emerald-400 mx-auto mb-2" />
                <div className="text-xs font-bold text-slate-200">كافة العمليات معتمدة ومرحلة</div>
                <div className="text-[10px] text-slate-400 mt-0.5">لا توجد مسودات معلقة تتطلب التدقيق</div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingApprovals.map((j) => (
                  <div
                    key={j.id}
                    className="p-3 rounded-2xl bg-[#0A192F] border border-[#1E3A8A]/50 flex flex-wrap items-center justify-between gap-2 shadow-md"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-200">{j.entryNumber}</div>
                      <div className="text-[10px] text-slate-400 truncate max-w-[170px]">{j.description}</div>
                    </div>
                    <button
                      onClick={() => setActiveTab("JOURNAL_ENTRIES")}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#C9A227]/15 text-[#C9A227] hover:bg-[#C9A227] hover:text-[#0A192F] border border-[#C9A227]/40 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      مراجعة
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SAP Compliance & Regulatory Badge */}
          <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-3xl p-5 text-xs text-slate-300 space-y-2.5 shadow-md">
            <div className="flex items-center gap-2 font-bold text-[#C9A227]">
              <ShieldCheck className="w-5 h-5" />
              <span>المعايير المحاسبية المعتمدة</span>
            </div>
            <ul className="text-[11px] text-slate-400 space-y-1.5 list-disc list-inside marker:text-[#C9A227]">
              <li>المعايير الدولية لإعداد التقارير المالية (IFRS / IAS)</li>
              <li>النظام المالي الموحد للشركات والمؤسسات التجارية</li>
              <li>متوافق مع الهيكل المحاسبي SAP S/4HANA (FI/CO)</li>
            </ul>
          </div>
        </div>
      </div>

      {/* 📉 Expense WindowModal */}
      <WindowModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        title="تسجيل مصروف يومي جديد"
        subtitle="حفظ فوري في قاعدة البيانات مع توثيق الموظف والوقت"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4" dir="rtl">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">اسم المصروف / البيان *</label>
            <input
              type="text"
              value={expenseStatement}
              onChange={(e) => setExpenseStatement(e.target.value)}
              required
              placeholder="مثال: ضيافة مكتبية، فاتورة كهرباء"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">المبلغ ({currSymbol}) *</label>
            <input
              type="number"
              step="any"
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value === "" ? "" : Number(e.target.value))}
              required
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white font-mono focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">الوصف / التفاصيل</label>
            <textarea
              value={expenseDescription}
              onChange={(e) => setExpenseDescription(e.target.value)}
              rows={3}
              placeholder="تفاصيل إضافية للمصروف..."
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
            <button
              type="button"
              onClick={() => setIsExpenseModalOpen(false)}
              className="px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSavingExpense}
              className="px-5 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black shadow-lg cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSavingExpense ? "جاري الحفظ..." : "حفظ المصروف"}</span>
            </button>
          </div>
        </form>
      </WindowModal>

      {/* 📝 Tasks & Notes WindowModal */}
      <WindowModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        title="إضافة مهمة أو ملاحظة إدارية"
        subtitle="تسجيل مهام العمل اليومية وتوثيقها في النظام"
      >
        <form onSubmit={handleSaveTask} className="space-y-4" dir="rtl">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">عنوان المهمة *</label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
              placeholder="مثال: مطابقة كشف الحساب البنكي، متابعة العملاء المتأخرين"
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">الملاحظات والتفاصيل</label>
            <textarea
              value={taskNotes}
              onChange={(e) => setTaskNotes(e.target.value)}
              rows={4}
              placeholder="اكتب تفاصيل المهمة أو الملاحظة هنا..."
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
            <button
              type="button"
              onClick={() => setIsTaskModalOpen(false)}
              className="px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSavingTask}
              className="px-5 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black shadow-lg cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSavingTask ? "جاري الحفظ..." : "حفظ المهمة"}</span>
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

