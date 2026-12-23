import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  Lock,
  MessageCircle,
  MessageSquareText,
  RefreshCw,
  Scale,
  Search,
  Send,
  Unlock,
  Upload,
  Users,
  X,
} from "lucide-react";
import { useActiveBranch } from "../../hooks/useActiveBranch";
import {
  WHATSAPP_TEMPLATES,
  buildShareLinks,
  buildWhatsAppUrl,
  exportArBackupJson,
  exportArCustomersToCsvBom,
  fetchCustomersArData,
  normalizePhoneForShareLinks,
  recordAiIncomeBridgeAllocation,
  recordWhatsAppTemplateContact,
  toggleCustomerArCreditBlock,
} from "../../services/customersArSuiteService";
import {
  MEDO_AR_OUTBOX_UPDATED_EVENT,
  countArOutboxByTenant,
  registerMedoArServiceWorker,
  triggerMedoArSync,
} from "../../services/medoArOfflineOutbox";
import { ImportModal } from "./ImportModal";
import { KpiRibbon } from "./KpiRibbon";
import { SettlementModal } from "./SettlementModal";
import {
  AiIncomeBridgeRecord,
  ArCurrency,
  ArRecoveryLedgerRecord,
  BarterSettlementRecord,
  CollectionCaseRecord,
  CustomerArRecord,
  WhatsAppTemplateKey,
} from "./types";

type SuiteSubTab =
  | "POSITIVE_AR"
  | "NEGATIVE_CREDITS"
  | "COLLECTION_CASES"
  | "BARTER"
  | "LEDGER"
  | "AI_BRIDGE";

const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const SETTLEMENT_LABELS: Record<string, string> = {
  CASH_PAYMENT: "سداد نقدي",
  SETTLEMENT_DISCOUNT: "خصم تسوية",
  BARTER: "مقايضة عينية",
  DOUBTFUL_DEBT: "دين مشكوك فيه",
  WRITE_OFF: "إعدام دين",
};

const ASSET_TYPE_LABELS: Record<string, string> = {
  VEHICLE: "مركبة",
  REAL_ESTATE_SHARE: "حصة عقارية",
  CROP: "محصول زراعي",
  INVENTORY_RETURN: "مرتجع مخزون",
};

export const CustomersReceivablesSuite: React.FC = () => {
  const { activeBranchId, activeSlug, refreshTick } = useActiveBranch();

  const [subTab, setSubTab] = useState<SuiteSubTab>("POSITIVE_AR");
  const [customers, setCustomers] = useState<CustomerArRecord[]>([]);
  const [cases, setCases] = useState<CollectionCaseRecord[]>([]);
  const [barters, setBarters] = useState<BarterSettlementRecord[]>([]);
  const [ledger, setLedger] = useState<ArRecoveryLedgerRecord[]>([]);
  const [aiBridge, setAiBridge] = useState<AiIncomeBridgeRecord[]>([]);
  const [dbErrors, setDbErrors] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ type: "SUCCESS" | "ERROR" | "INFO"; text: string } | null>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [riskFilter, setRiskFilter] = useState<"ALL" | "AB" | "A" | "B" | "C" | "D" | "UNCLASSIFIED" | "BLOCKED">("ALL");

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [settlementCustomer, setSettlementCustomer] = useState<CustomerArRecord | null>(null);
  const [expandedWaCustomerId, setExpandedWaCustomerId] = useState<string | null>(null);
  const [selectedShareTemplateKey, setSelectedShareTemplateKey] = useState<WhatsAppTemplateKey>("BARTER_OFFER");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const [aiTitle, setAiTitle] = useState("");
  const [aiAmount, setAiAmount] = useState("");
  const [aiCurrency, setAiCurrency] = useState<ArCurrency>("YER");
  const [aiNotes, setAiNotes] = useState("");
  const [isSavingAi, setIsSavingAi] = useState(false);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchCustomersArData(activeSlug, activeBranchId);
      setCustomers(data.customers);
      setCases(data.cases);
      setBarters(data.barters);
      setLedger(data.ledger);
      setAiBridge(data.aiBridge);
      setDbErrors(data.errors);
    } catch (err: any) {
      setDbErrors([`خطأ غير متوقع أثناء جلب البيانات: ${err?.message || String(err)}`]);
    } finally {
      setIsLoading(false);
    }
  }, [activeSlug, activeBranchId]);

  const refreshOutboxCount = useCallback(async () => {
    const count = await countArOutboxByTenant(activeSlug);
    setPendingSyncCount(count);
  }, [activeSlug]);

  useEffect(() => {
    void loadAll();
    void refreshOutboxCount();
  }, [loadAll, refreshOutboxCount, refreshTick]);

  useEffect(() => {
    void registerMedoArServiceWorker();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onLocalOutboxEvent = () => void refreshOutboxCount();

    const onSwMessage = (event: MessageEvent) => {
      const msg = event.data || {};
      if (msg.type === "MEDO_AR_OUTBOX_UPDATED") {
        void refreshOutboxCount();
      } else if (msg.type === "MEDO_AR_SYNC_STATUS") {
        if (typeof msg.pendingCount === "number") {
          setPendingSyncCount(msg.pendingCount);
        } else {
          void refreshOutboxCount();
        }
        if (msg.status === "SYNCING") {
          setIsSyncing(true);
        } else if (msg.status === "DONE") {
          setIsSyncing(false);
          setNotice({
            type: "SUCCESS",
            text: `اكتملت المزامنة: تم ترحيل ${msg.synced || 0} عملية معلّقة.`,
          });
          void loadAll();
        } else if (msg.status === "PARTIAL_ERROR") {
          setIsSyncing(false);
          setNotice({
            type: "ERROR",
            text: `مزامنة جزئية: نجح ${msg.synced || 0}، فشل ${msg.failed || 0}. ${(msg.errors || []).slice(0, 2).join(" | ")}`,
          });
          void loadAll();
        }
      }
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(MEDO_AR_OUTBOX_UPDATED_EVENT, onLocalOutboxEvent);
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onSwMessage);
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(MEDO_AR_OUTBOX_UPDATED_EVENT, onLocalOutboxEvent);
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onSwMessage);
      }
    };
  }, [loadAll, refreshOutboxCount]);

  const handleSyncNow = async () => {
    setIsSyncing(true);
    setNotice(null);
    try {
      const res = await triggerMedoArSync(activeSlug);
      setPendingSyncCount(res.pendingCount);
      if (res.dispatchedToSw) {
        setNotice({
          type: "INFO",
          text: "تم إرسال أمر TRIGGER_MEDO_AR_SYNC إلى عامل الخدمة (Service Worker)...",
        });
        setTimeout(() => setIsSyncing(false), 3000);
      } else {
        setIsSyncing(false);
        if (res.failed > 0) {
          setNotice({
            type: "ERROR",
            text: `فشل مزامنة ${res.failed} عملية: ${res.errors.slice(0, 2).join(" | ")}`,
          });
        } else {
          setNotice({
            type: "SUCCESS",
            text:
              res.synced > 0
                ? `تمت مزامنة ${res.synced} عملية معلّقة بنجاح.`
                : "لا توجد عمليات معلّقة للمزامنة حالياً.",
          });
        }
        if (res.synced > 0) void loadAll();
      }
    } catch (err: any) {
      setIsSyncing(false);
      setNotice({ type: "ERROR", text: `تعذر تشغيل المزامنة: ${err?.message || String(err)}` });
    }
  };

  const kpis = useMemo(() => {
    let positiveArTotal = 0;
    let positiveArCount = 0;
    let negativeAdvancesTotal = 0;
    let negativeAdvancesCount = 0;
    let recoveryABTotal = 0;
    let recoveryABCount = 0;
    let creditBlockedCount = 0;
    let unclassifiedCount = 0;
    let unclassifiedTotal = 0;

    customers.forEach((c) => {
      const bal = Number(c.current_balance || 0);
      if (bal > 0) {
        positiveArTotal += bal;
        positiveArCount += 1;
      } else if (bal < 0) {
        negativeAdvancesTotal += bal;
        negativeAdvancesCount += 1;
      }
      if (bal > 0 && (c.risk_grade === "A" || c.risk_grade === "B")) {
        recoveryABTotal += bal;
        recoveryABCount += 1;
      }
      if (c.is_credit_blocked) creditBlockedCount += 1;
      if (c.risk_grade === "UNCLASSIFIED" && bal !== 0) {
        unclassifiedCount += 1;
        unclassifiedTotal += bal;
      }
    });

    return {
      positiveArTotal,
      positiveArCount,
      negativeAdvancesTotal,
      negativeAdvancesCount,
      recoveryABTotal,
      recoveryABCount,
      creditBlockedCount,
      unclassifiedCount,
      unclassifiedTotal,
    };
  }, [customers]);

  const caseByCustomerId = useMemo(() => {
    const map = new Map<string, CollectionCaseRecord>();
    cases.forEach((cs) => map.set(cs.customer_id, cs));
    return map;
  }, [cases]);

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return customers.filter((c) => {
      const bal = Number(c.current_balance || 0);
      if (subTab === "POSITIVE_AR" && bal < 0) return false;
      if (subTab === "NEGATIVE_CREDITS" && bal >= 0) return false;

      if (riskFilter === "AB" && c.risk_grade !== "A" && c.risk_grade !== "B") return false;
      if (["A", "B", "C", "D", "UNCLASSIFIED"].includes(riskFilter) && c.risk_grade !== riskFilter)
        return false;
      if (riskFilter === "BLOCKED" && !c.is_credit_blocked) return false;

      if (!q) return true;
      return (
        String(c.name_ar || "").toLowerCase().includes(q) ||
        String(c.name_en || "").toLowerCase().includes(q) ||
        String(c.customer_code || "").toLowerCase().includes(q) ||
        String(c.phone_raw || "").toLowerCase().includes(q) ||
        String(c.phone_normalized || "").toLowerCase().includes(q)
      );
    });
  }, [customers, subTab, riskFilter, searchTerm]);

  const handleToggleBlock = async (customer: CustomerArRecord) => {
    const next = !customer.is_credit_blocked;
    const { error } = await toggleCustomerArCreditBlock(activeSlug, customer.id, next);
    if (error) {
      setNotice({ type: "ERROR", text: error });
      return;
    }
    setCustomers((prev) =>
      prev.map((c) => (c.id === customer.id ? { ...c, is_credit_blocked: next } : c))
    );
    setNotice({
      type: "SUCCESS",
      text: next
        ? `تم قفل الائتمان للعميل (${customer.name_ar}).`
        : `تم فك القفل الائتماني عن العميل (${customer.name_ar}).`,
    });
  };

  const handleSendWhatsApp = async (customer: CustomerArRecord, templateKey: WhatsAppTemplateKey) => {
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl) return;
    const links = buildShareLinks(customer.phone_normalized || customer.phone_raw, tpl.buildMessage(customer));
    if (!links.whatsappUrl) {
      setNotice({
        type: "ERROR",
        text: `لا يمكن الإرسال عبر واتساب للعميل (${customer.name_ar}) لعدم توفر رقم هاتف يمني صالح — يمكنك نسخ الرسالة أو المشاركة العامة عبر تيليجرام.`,
      });
      return;
    }
    // فتح واتساب مباشرة ومزامنة الحدث قبل أي await لمنع حظر النافذة أو التعليق
    const opened = window.open(links.whatsappUrl, "_blank", "noopener,noreferrer");
    if (!opened) {
      const link = document.createElement("a");
      link.href = links.whatsappUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    const { error } = await recordWhatsAppTemplateContact(
      activeSlug,
      activeBranchId,
      customer,
      templateKey
    );
    if (error) {
      setNotice({ type: "ERROR", text: error });
    } else {
      void loadAll();
    }
  };

  const handleShareTelegram = (customer: CustomerArRecord, templateKey: WhatsAppTemplateKey) => {
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl) return;
    const links = buildShareLinks(customer.phone_normalized || customer.phone_raw, tpl.buildMessage(customer));
    const targetUrl = links.telegramShareUrl;
    const opened = window.open(targetUrl, "_blank", "noopener,noreferrer");
    if (!opened) {
      const link = document.createElement("a");
      link.href = targetUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    setNotice({ type: "INFO", text: `تم تجهيز مشاركة قالب (${tpl.shortLabel}) عبر تيليجرام.` });
  };

  const handleSendSms = (customer: CustomerArRecord, templateKey: WhatsAppTemplateKey) => {
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl) return;
    const links = buildShareLinks(customer.phone_normalized || customer.phone_raw, tpl.buildMessage(customer));
    if (!links.smsUrl) {
      setNotice({
        type: "ERROR",
        text: `لا يمكن فتح الرسائل النصية (SMS) للعميل (${customer.name_ar}) لعدم توفر رقم هاتف صالح.`,
      });
      return;
    }
    const link = document.createElement("a");
    link.href = links.smsUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    void recordWhatsAppTemplateContact(activeSlug, activeBranchId, customer, templateKey).then(({ error }) => {
      if (error) setNotice({ type: "ERROR", text: error });
    });
  };

  const handleCopyTemplateText = async (customer: CustomerArRecord, templateKey: WhatsAppTemplateKey) => {
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.key === templateKey);
    if (!tpl) return;
    const message = tpl.buildMessage(customer);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(message);
      } else {
        const ta = document.createElement("textarea");
        ta.value = message;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      const key = `${customer.id}:${templateKey}`;
      setCopiedKey(key);
      setNotice({ type: "SUCCESS", text: `تم نسخ نص قالب (${tpl.shortLabel}) للعميل (${customer.name_ar}).` });
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2500);
    } catch (err: any) {
      setNotice({ type: "ERROR", text: `تعذر نسخ النص تلقائياً: ${err?.message || String(err)}` });
    }
  };

  const handleSaveAiBridge = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(aiAmount || 0);
    if (!Number.isFinite(num) || num <= 0) {
      setNotice({ type: "ERROR", text: "أدخل مبلغاً موجباً صحيحاً لدخل الذكاء الاصطناعي." });
      return;
    }
    setIsSavingAi(true);
    setNotice(null);
    try {
      const { error } = await recordAiIncomeBridgeAllocation({
        activeSlug,
        branchId: activeBranchId,
        entryTitle: aiTitle,
        grossAmount: num,
        currency: aiCurrency,
        notes: aiNotes,
      });
      if (error) {
        setNotice({ type: "ERROR", text: error });
        return;
      }
      setNotice({
        type: "SUCCESS",
        text: "تم توزيع دخل جسر الذكاء الاصطناعي آلياً بنسبة 50% / 20% / 20% / 10%.",
      });
      setAiTitle("");
      setAiAmount("");
      setAiNotes("");
      void loadAll();
    } finally {
      setIsSavingAi(false);
    }
  };

  const aiPreviewNum = Number(aiAmount || 0);
  const aiPreviewValid = Number.isFinite(aiPreviewNum) && aiPreviewNum > 0;
  const aiTotals = useMemo(
    () =>
      aiBridge.reduce(
        (acc, r) => ({
          gross: acc.gross + Number(r.gross_amount || 0),
          debt: acc.debt + Number(r.debt_repayment_50 || 0),
          energy: acc.energy + Number(r.energy_internet_20 || 0),
          emergency: acc.emergency + Number(r.emergency_reserve_20 || 0),
          growth: acc.growth + Number(r.growth_marketing_10 || 0),
        }),
        { gross: 0, debt: 0, energy: 0, emergency: 0, growth: 0 }
      ),
    [aiBridge]
  );

  return (
    <div className="w-full space-y-5 font-['Cairo','Tajawal',sans-serif] text-slate-100" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-2xl bg-[#0A192F] border border-[#C9A227]/40">
        <div>
          <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#C9A227]" />
            منظومة التحصيل والمقايضات العينية وجسر دخل الذكاء الاصطناعي
          </h2>
          <p className="text-[11px] text-slate-300 mt-0.5 font-mono">
            المنشأة: {activeSlug} · الفرع: {activeBranchId || "المركز الرئيسي / الكل"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={isLoading}
            className="min-h-[38px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-slate-200 hover:text-white hover:border-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            تحديث
          </button>
          <button
            type="button"
            onClick={() => exportArCustomersToCsvBom(customers, `medo_ar_${activeSlug}_utf8_bom.csv`)}
            className="min-h-[38px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-slate-200 hover:text-white hover:border-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            تصدير BOM
          </button>
          <button
            type="button"
            onClick={() =>
              exportArBackupJson(
                {
                  exported_at: new Date().toISOString(),
                  tenant_slug: activeSlug,
                  branch_id: activeBranchId,
                  customers_ar: customers,
                  collection_cases: cases,
                  barter_settlements: barters,
                  ar_recovery_ledger: ledger,
                  ai_income_bridge_allocations: aiBridge,
                },
                `medo_ar_full_backup_${activeSlug}.json`
              )
            }
            className="min-h-[38px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-slate-200 hover:text-white hover:border-[#C9A227] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            JSON
          </button>
          <button
            type="button"
            onClick={() => setIsImportOpen(true)}
            className="min-h-[38px] px-4 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            استيراد ومطابقة CSV/XLSX
          </button>
        </div>
      </div>

      {dbErrors.length > 0 && (
        <div className="p-4 rounded-xl bg-rose-950/85 border border-rose-500/60 text-rose-100 text-xs space-y-1">
          <div className="font-black flex items-center gap-2 text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            تنبيه أخطاء قاعدة البيانات (Supabase) — يرجى التأكد من تنفيذ هجرة SQL (customers_ar_recovery_and_barter.sql):
          </div>
          {dbErrors.map((err, idx) => (
            <div key={idx} className="font-mono text-[11px] pr-6 break-all">
              • {err}
            </div>
          ))}
        </div>
      )}

      {notice && (
        <div
          className={`p-3 rounded-xl text-xs font-bold border flex items-center justify-between gap-2 ${
            notice.type === "SUCCESS"
              ? "bg-emerald-950/80 border-emerald-500/50 text-emerald-200"
              : notice.type === "ERROR"
              ? "bg-rose-950/80 border-rose-500/50 text-rose-200"
              : "bg-[#112240] border-[#C9A227]/60 text-[#C9A227]"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === "SUCCESS" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <KpiRibbon
        positiveArTotal={kpis.positiveArTotal}
        positiveArCount={kpis.positiveArCount}
        negativeAdvancesTotal={kpis.negativeAdvancesTotal}
        negativeAdvancesCount={kpis.negativeAdvancesCount}
        recoveryOpportunityABTotal={kpis.recoveryABTotal}
        recoveryOpportunityABCount={kpis.recoveryABCount}
        creditBlockedCount={kpis.creditBlockedCount}
        unclassifiedCount={kpis.unclassifiedCount}
        unclassifiedTotal={kpis.unclassifiedTotal}
        pendingSyncCount={pendingSyncCount}
        isSyncing={isSyncing}
        isOnline={isOnline}
        onSyncNow={() => void handleSyncNow()}
        onOpenNegativeTab={() => {
          setSubTab("NEGATIVE_CREDITS");
          setRiskFilter("ALL");
        }}
        onFilterRisk={(r) => {
          setSubTab("POSITIVE_AR");
          setRiskFilter(r === "POSITIVE" ? "ALL" : r);
        }}
      />

      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/60">
        {[
          { id: "POSITIVE_AR" as SuiteSubTab, label: `الذمم المدينة (${kpis.positiveArCount})`, icon: Users },
          { id: "NEGATIVE_CREDITS" as SuiteSubTab, label: `الدائنة/السلف المعزولة (${kpis.negativeAdvancesCount})`, icon: ArrowDownCircle },
          { id: "COLLECTION_CASES" as SuiteSubTab, label: `حالات التحصيل (${cases.length})`, icon: MessageCircle },
          { id: "BARTER" as SuiteSubTab, label: `المقايضات العينية (${barters.length})`, icon: Scale },
          { id: "LEDGER" as SuiteSubTab, label: `سجل التدقيق المزدوج (${ledger.length})`, icon: BookOpen },
          { id: "AI_BRIDGE" as SuiteSubTab, label: "جسر الذكاء 50/20/20/10", icon: Cpu },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                active ? "bg-[#C9A227] text-[#0A192F]" : "text-slate-200 hover:bg-[#112240] hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {(subTab === "POSITIVE_AR" || subTab === "NEGATIVE_CREDITS") && (
        <div className="space-y-3">
          {subTab === "NEGATIVE_CREDITS" && (
            <div className="p-3 rounded-xl bg-sky-950/50 border border-sky-500/40 text-sky-200 text-xs font-bold">
              تبويب عزل للمراجعة المحاسبية: جميع الأرصدة السالبة (سلف/أرصدة دائنة للعملاء) معزولة عن الذمم المدينة الموجبة.
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="بحث بالاسم العربي/الإنجليزي، الكود، أو الهاتف..."
                className="w-full min-h-[40px] pr-10 pl-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/70 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as any)}
              className="min-h-[40px] px-3 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/70 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            >
              <option value="ALL">جميع التصنيفات</option>
              <option value="AB">فرصة التحصيل (A + B)</option>
              <option value="A">فئة A</option>
              <option value="B">فئة B</option>
              <option value="C">فئة C</option>
              <option value="D">فئة D</option>
              <option value="UNCLASSIFIED">غير مصنف (UNCLASSIFIED)</option>
              <option value="BLOCKED">مقفلة ائتمانياً</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#1E3A8A]/60 bg-[#112240]">
            <table className="w-full text-right text-xs min-w-[920px]">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3">الكود / العميل</th>
                  <th className="p-3">الهاتف الموحد</th>
                  <th className="p-3">الرصيد الحالي</th>
                  <th className="p-3">المخاطر / التأخير</th>
                  <th className="p-3">قوالب واتساب (5)</th>
                  <th className="p-3 text-center">إجراءات التسوية والائتمان</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      لا توجد سجلات مطابقة في جدول <span className="font-mono text-slate-300">customers_ar</span>. يمكنك استيراد الملف عبر زر «استيراد ومطابقة CSV/XLSX».
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.slice(0, 150).map((c) => {
                    const cleanedSharePhone = normalizePhoneForShareLinks(c.phone_normalized || c.phone_raw);
                    const hasPhone = Boolean(cleanedSharePhone);
                    const cs = caseByCustomerId.get(c.id);
                    const isWaOpen = expandedWaCustomerId === c.id;
                    return (
                      <React.Fragment key={c.id}>
                        <tr className="hover:bg-[#1E3A8A]/20">
                          <td className="p-3">
                            <div className="font-bold text-white flex items-center gap-1.5">
                              {c.name_ar}
                              {c.is_credit_blocked && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px]">
                                  مقفل
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {c.customer_code} {c.name_en ? `· ${c.name_en}` : ""}
                            </div>
                          </td>
                          <td className="p-3 font-mono" dir="ltr">
                            {hasPhone ? (
                              <span className="text-emerald-300">{c.phone_normalized}</span>
                            ) : (
                              <span className="text-rose-300 inline-flex items-center gap-1" dir="rtl">
                                <AlertTriangle className="w-3.5 h-3.5" /> مفقود
                              </span>
                            )}
                          </td>
                          <td
                            className={`p-3 font-mono font-black tabular-nums ${
                              c.current_balance < 0
                                ? "text-sky-300"
                                : c.current_balance > 0
                                ? "text-emerald-400"
                                : "text-slate-400"
                            }`}
                          >
                            {fmt(c.current_balance)}
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-amber-300">
                              {c.risk_grade}
                              {cs?.last_message_template && (
                                <span className="mr-1.5 text-[10px] text-slate-400 font-normal">
                                  ({cs.last_message_template})
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400">تأخير: {c.days_overdue} يوم</div>
                          </td>
                          <td className="p-3">
                            <div className="flex flex-col gap-1">
                              <button
                                type="button"
                                title={
                                  hasPhone
                                    ? "فتح قوالب المقايضة والتحصيل وأزرار المشاركة الفورية"
                                    : "رقم الهاتف مفقود — يمكنك النسخ أو المشاركة العامة عبر تيليجرام"
                                }
                                onClick={() => setExpandedWaCustomerId(isWaOpen ? null : c.id)}
                                className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 w-fit cursor-pointer transition-colors ${
                                  hasPhone
                                    ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60"
                                    : "bg-[#0A192F] border-amber-500/40 text-amber-200 hover:border-[#C9A227]"
                                }`}
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                قوالب المشاركة (5)
                              </button>
                              {!hasPhone && (
                                <span className="text-[10px] text-rose-300">واتساب/SMS معطّل: هاتف مفقود</span>
                              )}
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSettlementCustomer(c)}
                                className="min-h-[32px] px-2.5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Scale className="w-3.5 h-3.5" />
                                تسوية / مقايضة
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleBlock(c)}
                                title={c.is_credit_blocked ? "فك القفل الائتماني" : "قفل ائتماني"}
                                className={`min-h-[32px] px-2 rounded-lg border text-[11px] font-bold inline-flex items-center cursor-pointer ${
                                  c.is_credit_blocked
                                    ? "bg-emerald-950/60 border-emerald-500/40 text-emerald-300"
                                    : "bg-rose-950/60 border-rose-500/40 text-rose-300"
                                }`}
                              >
                                {c.is_credit_blocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isWaOpen && (() => {
                          const activeTpl =
                            WHATSAPP_TEMPLATES.find((t) => t.key === selectedShareTemplateKey) ||
                            WHATSAPP_TEMPLATES[2];
                          const previewMessage = activeTpl.buildMessage(c);
                          const isCopiedHere = copiedKey === `${c.id}:${activeTpl.key}`;
                          return (
                            <tr className="bg-[#0A192F]">
                              <td colSpan={6} className="p-3 sm:p-4 space-y-3">
                                {!hasPhone && (
                                  <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/40 text-rose-200 text-[11px] font-bold flex items-center gap-2">
                                    <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                                    <span>
                                      تنبيه: رقم الهاتف مفقود أو غير صالح — تم تعطيل الإرسال المباشر (واتساب / SMS). يمكنك استخدام «تيليجرام (مشاركة عامة)» أو «نسخ النص».
                                    </span>
                                  </div>
                                )}

                                {/* اختيار القالب من القوالب الخمسة */}
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-bold text-[#C9A227] ml-1">
                                    اختر القالب {hasPhone ? `(+${cleanedSharePhone})` : "(بدون رقم)"}:
                                  </span>
                                  {WHATSAPP_TEMPLATES.map((tpl) => {
                                    const isSelected = tpl.key === activeTpl.key;
                                    return (
                                      <button
                                        key={tpl.key}
                                        type="button"
                                        onClick={() => setSelectedShareTemplateKey(tpl.key)}
                                        className={`min-h-[34px] px-3 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                                          isSelected
                                            ? "bg-[#C9A227] text-[#0A192F] border-[#C9A227]"
                                            : `bg-[#112240] ${tpl.toneClass}`
                                        }`}
                                      >
                                        {tpl.label}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* معاينة سريعة للرسالة */}
                                <div className="p-2.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/60 text-[11px] text-slate-200 whitespace-pre-line leading-relaxed">
                                  {previewMessage}
                                </div>

                                {/* شريط أزرار المشاركة الفورية بضغطة زر */}
                                <div className="flex flex-wrap gap-2" dir="rtl">
                                  <button
                                    type="button"
                                    disabled={!hasPhone}
                                    onClick={() => void handleSendWhatsApp(c, activeTpl.key)}
                                    className={`min-h-[40px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                                      hasPhone
                                        ? "bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/50 cursor-pointer"
                                        : "bg-slate-800/70 text-slate-500 border border-slate-700 cursor-not-allowed"
                                    }`}
                                  >
                                    <MessageCircle className="w-4 h-4" />
                                    <span>واتساب مباشر</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleShareTelegram(c, activeTpl.key)}
                                    className="min-h-[40px] px-4 rounded-lg bg-sky-600/25 hover:bg-sky-600/40 text-sky-200 border border-sky-400/50 text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                                  >
                                    <Send className="w-4 h-4" />
                                    <span>{hasPhone ? "تيليجرام" : "تيليجرام (مشاركة عامة)"}</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={!hasPhone}
                                    onClick={() => handleSendSms(c, activeTpl.key)}
                                    className={`min-h-[40px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors ${
                                      hasPhone
                                        ? "bg-[#112240] hover:bg-[#1E3A8A]/40 text-[#C9A227] border border-[#C9A227] cursor-pointer"
                                        : "bg-slate-800/70 text-slate-500 border border-slate-700 cursor-not-allowed"
                                    }`}
                                  >
                                    <MessageSquareText className="w-4 h-4" />
                                    <span>رسالة نصية (SMS)</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => void handleCopyTemplateText(c, activeTpl.key)}
                                    className="min-h-[40px] px-3.5 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/30 text-slate-200 border border-[#1E3A8A] text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                                  >
                                    {isCopiedHere ? (
                                      <>
                                        <Check className="w-4 h-4 text-emerald-400" />
                                        <span className="text-emerald-300">تم النسخ</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-4 h-4 text-[#C9A227]" />
                                        <span>نسخ النص</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })()}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "COLLECTION_CASES" && (
        <div className="overflow-x-auto rounded-2xl border border-[#1E3A8A]/60 bg-[#112240]">
          <table className="w-full text-right text-xs min-w-[720px]">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3">معرّف العميل</th>
                <th className="p-3">التصنيف</th>
                <th className="p-3">أيام التأخير</th>
                <th className="p-3">الرصيد المتبقي</th>
                <th className="p-3">آخر قالب رسالة</th>
                <th className="p-3">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {cases.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-400">لا توجد حالات تحصيل مسجلة بعد.</td></tr>
              ) : (
                cases.map((cs) => (
                  <tr key={cs.id} className="hover:bg-[#1E3A8A]/20">
                    <td className="p-3 font-mono text-slate-300">{cs.customer_id.slice(0, 8)}...</td>
                    <td className="p-3 font-bold text-[#C9A227]">{cs.risk_grade}</td>
                    <td className="p-3 font-mono">{cs.days_overdue} يوم</td>
                    <td className="p-3 font-mono font-bold text-emerald-400">{fmt(cs.outstanding_amount)}</td>
                    <td className="p-3 text-slate-200">{cs.last_message_template || "—"}</td>
                    <td className="p-3 font-bold text-sky-300">{cs.case_status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === "BARTER" && (
        <div className="overflow-x-auto rounded-2xl border border-[#1E3A8A]/60 bg-[#112240]">
          <table className="w-full text-right text-xs min-w-[780px]">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3">نوع الأصل</th>
                <th className="p-3">الوصف</th>
                <th className="p-3">القيمة العادلة</th>
                <th className="p-3">سعر الصرف</th>
                <th className="p-3">المعادل (YER)</th>
                <th className="p-3">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {barters.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-slate-400">لا توجد مقايضات عينية مسجلة بعد.</td></tr>
              ) : (
                barters.map((b) => (
                  <tr key={b.id} className="hover:bg-[#1E3A8A]/20">
                    <td className="p-3 font-bold text-purple-300">{ASSET_TYPE_LABELS[b.asset_type] || b.asset_type}</td>
                    <td className="p-3 text-white">{b.asset_description}</td>
                    <td className="p-3 font-mono">{fmt(b.fair_value)} {b.currency}</td>
                    <td className="p-3 font-mono text-slate-300">{b.exchange_rate}</td>
                    <td className="p-3 font-mono font-bold text-emerald-400">{fmt(b.yer_equivalent)}</td>
                    <td className="p-3 font-bold text-[#C9A227]">{b.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === "LEDGER" && (
        <div className="overflow-x-auto rounded-2xl border border-[#1E3A8A]/60 bg-[#112240]">
          <table className="w-full text-right text-xs min-w-[850px]">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
              <tr>
                <th className="p-3">المرجع</th>
                <th className="p-3">النوع</th>
                <th className="p-3">مدين</th>
                <th className="p-3">دائن</th>
                <th className="p-3">المبلغ (متوازن)</th>
                <th className="p-3">نسبة الخصم</th>
                <th className="p-3">ملاحظات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A8A]/30">
              {ledger.length === 0 ? (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">سجل التدقيق المزدوج فارغ حالياً.</td></tr>
              ) : (
                ledger.map((row) => (
                  <tr key={row.id} className="hover:bg-[#1E3A8A]/20">
                    <td className="p-3 font-mono text-slate-200">{row.entry_ref}</td>
                    <td className="p-3 font-bold text-amber-300">{SETTLEMENT_LABELS[row.settlement_type] || row.settlement_type}</td>
                    <td className="p-3 font-mono text-emerald-300">{row.debit_account_code}</td>
                    <td className="p-3 font-mono text-sky-300">{row.credit_account_code}</td>
                    <td className="p-3 font-mono font-black text-white">{fmt(row.debit_amount)}</td>
                    <td className="p-3 font-mono text-[#C9A227]">{row.discount_percent}%</td>
                    <td className="p-3 text-slate-300">{row.notes || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === "AI_BRIDGE" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-[#0A192F] border border-emerald-500/40">
              <div className="text-[11px] font-bold text-emerald-300">50% سداد ديون</div>
              <div className="text-xl font-black font-mono text-emerald-400 mt-1">{fmt(aiTotals.debt)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#0A192F] border border-sky-500/40">
              <div className="text-[11px] font-bold text-sky-300">20% طاقة وإنترنت</div>
              <div className="text-xl font-black font-mono text-sky-400 mt-1">{fmt(aiTotals.energy)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#0A192F] border border-amber-500/40">
              <div className="text-[11px] font-bold text-amber-300">20% طوارئ</div>
              <div className="text-xl font-black font-mono text-amber-400 mt-1">{fmt(aiTotals.emergency)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#0A192F] border border-[#C9A227]/50">
              <div className="text-[11px] font-bold text-[#C9A227]">10% تطوير وتسويق</div>
              <div className="text-xl font-black font-mono text-[#C9A227] mt-1">{fmt(aiTotals.growth)}</div>
            </div>
          </div>

          <form
            onSubmit={handleSaveAiBridge}
            className="p-4 rounded-2xl bg-[#112240] border border-[#1E3A8A]/60 space-y-3 text-xs"
          >
            <h3 className="text-sm font-black text-[#C9A227] flex items-center gap-2">
              <Cpu className="w-4 h-4" />
              مركز الربحية المستقل — جسر دخل الذكاء الاصطناعي (PC-AI-BRIDGE)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={aiTitle}
                onChange={(e) => setAiTitle(e.target.value)}
                placeholder="بيان الدخل (مثال: عقد أتمتة ذكية)"
                className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white md:col-span-2 focus:outline-none focus:border-[#C9A227]"
              />
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={aiAmount}
                onChange={(e) => setAiAmount(e.target.value)}
                placeholder="المبلغ الإجمالي"
                className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
              <select
                value={aiCurrency}
                onChange={(e) => setAiCurrency(e.target.value as ArCurrency)}
                className="min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white focus:outline-none focus:border-[#C9A227]"
              >
                <option value="YER">YER</option>
                <option value="SAR">SAR</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <input
              type="text"
              value={aiNotes}
              onChange={(e) => setAiNotes(e.target.value)}
              placeholder="ملاحظات اختيارية..."
              className="w-full min-h-[38px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white focus:outline-none focus:border-[#C9A227]"
            />
            {aiPreviewValid && (
              <div className="p-2.5 rounded-lg bg-[#0A192F] border border-[#C9A227]/40 flex flex-wrap gap-4 font-mono text-[11px]">
                <span className="text-emerald-400">سداد ديون 50%: {fmt(aiPreviewNum * 0.5)}</span>
                <span className="text-sky-400">طاقة وإنترنت 20%: {fmt(aiPreviewNum * 0.2)}</span>
                <span className="text-amber-400">طوارئ 20%: {fmt(aiPreviewNum * 0.2)}</span>
                <span className="text-[#C9A227]">تطوير وتسويق 10%: {fmt(aiPreviewNum * 0.1)}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={isSavingAi}
              className="min-h-[40px] px-5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold cursor-pointer"
            >
              {isSavingAi ? "جاري التوزيع والحفظ..." : "تسجيل وتوزيع تلقائي 50/20/20/10"}
            </button>
          </form>

          <div className="overflow-x-auto rounded-2xl border border-[#1E3A8A]/60 bg-[#112240]">
            <table className="w-full text-right text-xs min-w-[780px]">
              <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A8A]">
                <tr>
                  <th className="p-3">البيان</th>
                  <th className="p-3">الإجمالي</th>
                  <th className="p-3">50% ديون</th>
                  <th className="p-3">20% طاقة/نت</th>
                  <th className="p-3">20% طوارئ</th>
                  <th className="p-3">10% تطوير/تسويق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/30">
                {aiBridge.length === 0 ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">لا توجد قيود توزيع مسجلة في مركز ربحية جسر الذكاء الاصطناعي.</td></tr>
                ) : (
                  aiBridge.map((row) => (
                    <tr key={row.id} className="hover:bg-[#1E3A8A]/20 font-mono">
                      <td className="p-3 font-sans font-bold text-white">{row.entry_title}</td>
                      <td className="p-3 font-black text-white">{fmt(row.gross_amount)} {row.currency}</td>
                      <td className="p-3 text-emerald-400">{fmt(row.debt_repayment_50)}</td>
                      <td className="p-3 text-sky-400">{fmt(row.energy_internet_20)}</td>
                      <td className="p-3 text-amber-400">{fmt(row.emergency_reserve_20)}</td>
                      <td className="p-3 text-[#C9A227]">{fmt(row.growth_marketing_10)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        activeSlug={activeSlug}
        branchId={activeBranchId}
        existingCustomers={customers}
        onImported={(count) => {
          setNotice({ type: "SUCCESS", text: `تم استيراد ${count.toLocaleString("en-US")} عميل بنجاح وتحديث اللوحة.` });
          void loadAll();
        }}
      />

      <SettlementModal
        isOpen={Boolean(settlementCustomer)}
        onClose={() => setSettlementCustomer(null)}
        customer={settlementCustomer}
        activeSlug={activeSlug}
        branchId={activeBranchId}
        onSettled={({ queuedOffline, message }) => {
          setNotice({ type: queuedOffline ? "INFO" : "SUCCESS", text: message });
          void refreshOutboxCount();
          if (!queuedOffline) void loadAll();
        }}
      />
    </div>
  );
};

export default CustomersReceivablesSuite;
