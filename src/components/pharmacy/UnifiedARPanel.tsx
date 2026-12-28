import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Unlock,
  Wallet,
  X,
  Pencil,
  Clock,
  CheckCircle2,
  Users,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import { createJournalEntry } from "../../services/journalService";
import { CustomersReceivablesSuite } from "../ar-suite/CustomersReceivablesSuite";

export interface UnifiedARPanelProps {
  activeSlug: string;
  branchId?: string;
  defaultCurrency?: string;
  onNotify?: (type: "success" | "error" | "info", message: string) => void;
}

interface CustomerArRow {
  id: string;
  tenant_slug: string;
  customer_code: string;
  name_ar: string;
  name_en?: string | null;
  phone_raw?: string | null;
  phone_normalized?: string | null;
  address?: string | null;
  credit_limit: number;
  opening_balance: number;
  current_balance: number;
  currency: string;
  is_credit_blocked: boolean;
  risk_grade: string;
  days_overdue: number;
  source_batch?: string | null;
  branch_id?: string | null;
  created_at?: string;
}

interface JournalEntryMini {
  id: string;
  entry_number: string;
  date: string;
  description: string;
  total_debit: number;
  total_credit: number;
  reference?: string | null;
}

type StatusFilter = "ALL" | "ACTIVE" | "OVERDUE" | "BLOCKED";
type SubView = "LIST" | "AGING" | "ADVANCED_SUITE";

const EMPTY_FORM = {
  id: "",
  customer_code: "",
  name_ar: "",
  name_en: "",
  phone_raw: "",
  address: "",
  credit_limit: "0",
  opening_balance: "0",
  current_balance: "0",
  currency: "YER",
  is_credit_blocked: false,
  risk_grade: "A",
  days_overdue: "0",
  source_batch: "MANUAL",
};

function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, "").trim();
}

function generateCustomerCode(existing: CustomerArRow[]): string {
  let maxNum = 0;
  existing.forEach((c) => {
    const match = String(c.customer_code || "").match(/MEDO-AR-(\d+)/i);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  });
  return `MEDO-AR-${String(maxNum + 1).padStart(4, "0")}`;
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const UnifiedARPanel: React.FC<UnifiedARPanelProps> = ({
  activeSlug,
  branchId,
  defaultCurrency = "YER",
  onNotify,
}) => {
  const cleanSlug = (activeSlug || "").trim().toLowerCase();
  const baseCurrency = defaultCurrency.startsWith("USD")
    ? "USD"
    : defaultCurrency.startsWith("SAR")
    ? "SAR"
    : "YER";

  const [subView, setSubView] = useState<SubView>("LIST");
  const [customers, setCustomers] = useState<CustomerArRow[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  // Modals
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [formState, setFormState] = useState({ ...EMPTY_FORM, currency: baseCurrency });
  const [savingForm, setSavingForm] = useState<boolean>(false);

  const [collectTarget, setCollectTarget] = useState<CustomerArRow | null>(null);
  const [collectAmount, setCollectAmount] = useState<string>("");
  const [collectMethod, setCollectMethod] = useState<"CASH" | "BANK">("CASH");
  const [collectNote, setCollectNote] = useState<string>("");
  const [savingCollect, setSavingCollect] = useState<boolean>(false);

  const [stmtTarget, setStmtTarget] = useState<CustomerArRow | null>(null);
  const [stmtEntries, setStmtEntries] = useState<JournalEntryMini[]>([]);
  const [stmtLoading, setStmtLoading] = useState<boolean>(false);

  const notify = useCallback(
    (type: "success" | "error" | "info", msg: string) => {
      if (onNotify) onNotify(type, msg);
    },
    [onNotify]
  );

  // Close open modals on Escape
  useEffect(() => {
    const isAnyModalOpen = isFormOpen || Boolean(collectTarget) || Boolean(stmtTarget);
    if (!isAnyModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFormOpen(false);
        setCollectTarget(null);
        setStmtTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFormOpen, collectTarget, stmtTarget]);

  const loadCustomers = useCallback(async () => {
    if (!cleanSlug) {
      setErrorMsg("معرّف المنشأة (tenant_slug) مفقود.");
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from("customers_ar")
        .select("*")
        .eq("tenant_slug", cleanSlug)
        .order("customer_code", { ascending: true });

      if (error) {
        setErrorMsg(`تعذر تحميل المدينين (customers_ar): ${error.message}`);
        return;
      }
      const normalized: CustomerArRow[] = (Array.isArray(data) ? data : []).map((row: any) => ({
        id: String(row.id),
        tenant_slug: String(row.tenant_slug || cleanSlug),
        customer_code: String(row.customer_code || ""),
        name_ar: String(row.name_ar || row.name || ""),
        name_en: row.name_en || "",
        phone_raw: row.phone_raw || row.phone || "",
        phone_normalized: row.phone_normalized || "",
        address: row.address || "",
        credit_limit: Number(row.credit_limit ?? 0) || 0,
        opening_balance: Number(row.opening_balance ?? 0) || 0,
        current_balance: Number(row.current_balance ?? row.opening_balance ?? 0) || 0,
        currency: String(row.currency || baseCurrency),
        is_credit_blocked: Boolean(row.is_credit_blocked),
        risk_grade: String(row.risk_grade || "A").toUpperCase(),
        days_overdue: Number(row.days_overdue ?? 0) || 0,
        source_batch: row.source_batch || "",
        branch_id: row.branch_id || null,
        created_at: row.created_at,
      }));
      setCustomers(normalized);
    } catch (err: any) {
      setErrorMsg(`خطأ غير متوقع أثناء تحميل المدينين: ${err?.message || err}`);
    } finally {
      setLoading(false);
    }
  }, [cleanSlug, baseCurrency]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (statusFilter === "BLOCKED" && !c.is_credit_blocked) return false;
      if (statusFilter === "OVERDUE" && c.days_overdue <= 0) return false;
      if (statusFilter === "ACTIVE" && (c.is_credit_blocked || c.days_overdue > 0)) return false;
      if (!q) return true;
      return (
        c.name_ar.toLowerCase().includes(q) ||
        String(c.name_en || "").toLowerCase().includes(q) ||
        c.customer_code.toLowerCase().includes(q) ||
        String(c.phone_raw || "").toLowerCase().includes(q)
      );
    });
  }, [customers, search, statusFilter]);

  const summary = useMemo(() => {
    let totalDebt = 0;
    let overdueCount = 0;
    let blockedCount = 0;
    const aging = { d0_30: 0, d31_60: 0, d61_90: 0, d90_plus: 0 };

    customers.forEach((c) => {
      const bal = Number(c.current_balance) || 0;
      if (bal > 0) {
        totalDebt += bal;
        if (c.days_overdue <= 30) aging.d0_30 += bal;
        else if (c.days_overdue <= 60) aging.d31_60 += bal;
        else if (c.days_overdue <= 90) aging.d61_90 += bal;
        else aging.d90_plus += bal;
      }
      if (c.days_overdue > 0) overdueCount += 1;
      if (c.is_credit_blocked) blockedCount += 1;
    });

    return { totalDebt, overdueCount, blockedCount, activeCount: customers.length - blockedCount, aging };
  }, [customers]);

  const openAddModal = () => {
    setFormState({
      ...EMPTY_FORM,
      customer_code: generateCustomerCode(customers),
      currency: baseCurrency,
    });
    setIsFormOpen(true);
  };

  const openEditModal = (c: CustomerArRow) => {
    setFormState({
      id: c.id,
      customer_code: c.customer_code,
      name_ar: c.name_ar,
      name_en: c.name_en || "",
      phone_raw: c.phone_raw || "",
      address: c.address || "",
      credit_limit: String(c.credit_limit || 0),
      opening_balance: String(c.opening_balance || 0),
      current_balance: String(c.current_balance || 0),
      currency: c.currency || baseCurrency,
      is_credit_blocked: c.is_credit_blocked,
      risk_grade: c.risk_grade || "A",
      days_overdue: String(c.days_overdue || 0),
      source_batch: c.source_batch || "MANUAL",
    });
    setIsFormOpen(true);
  };

  const handleSaveCustomer = async () => {
    if (!formState.name_ar.trim()) {
      setErrorMsg("يرجى إدخال اسم العميل بالعربية.");
      return;
    }
    setSavingForm(true);
    setErrorMsg(null);
    try {
      const payload = {
        tenant_slug: cleanSlug,
        customer_code: formState.customer_code.trim() || generateCustomerCode(customers),
        name_ar: formState.name_ar.trim(),
        name_en: formState.name_en.trim() || null,
        phone_raw: formState.phone_raw.trim() || null,
        phone_normalized: normalizePhone(formState.phone_raw) || null,
        address: formState.address.trim() || null,
        credit_limit: Math.max(0, Number(formState.credit_limit) || 0),
        opening_balance: Number(formState.opening_balance) || 0,
        current_balance: Number(formState.current_balance) || 0,
        currency: formState.currency || baseCurrency,
        is_credit_blocked: Boolean(formState.is_credit_blocked),
        risk_grade: formState.risk_grade || "A",
        days_overdue: Math.max(0, Math.round(Number(formState.days_overdue) || 0)),
        source_batch: formState.source_batch || "MANUAL",
        branch_id: branchId || null,
      };

      if (formState.id) {
        const { error } = await supabase
          .from("customers_ar")
          .update(payload)
          .eq("id", formState.id)
          .eq("tenant_slug", cleanSlug);
        if (error) throw error;
        notify("success", `تم تحديث بيانات العميل (${payload.name_ar}).`);
      } else {
        const { error } = await supabase.from("customers_ar").insert([payload]);
        if (error) throw error;
        notify("success", `تمت إضافة العميل (${payload.customer_code}).`);
      }

      setIsFormOpen(false);
      await loadCustomers();
    } catch (err: any) {
      const msg = `تعذر حفظ بيانات العميل: ${err?.message || err}`;
      setErrorMsg(msg);
      notify("error", msg);
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleBlock = async (c: CustomerArRow) => {
    setErrorMsg(null);
    const nextBlocked = !c.is_credit_blocked;
    try {
      const { error } = await supabase
        .from("customers_ar")
        .update({ is_credit_blocked: nextBlocked })
        .eq("id", c.id)
        .eq("tenant_slug", cleanSlug);
      if (error) throw error;
      setCustomers((prev) =>
        prev.map((row) => (row.id === c.id ? { ...row, is_credit_blocked: nextBlocked } : row))
      );
      notify("success", nextBlocked ? `تم تجميد حساب ${c.name_ar}.` : `تم فك تجميد حساب ${c.name_ar}.`);
    } catch (err: any) {
      const msg = `تعذر تغيير حالة التجميد: ${err?.message || err}`;
      setErrorMsg(msg);
      notify("error", msg);
    }
  };

  const openStatement = async (c: CustomerArRow) => {
    setStmtTarget(c);
    setStmtEntries([]);
    setStmtLoading(true);
    try {
      const { data, error } = await supabase
        .from("journal_entries")
        .select("id, entry_number, date, description, total_debit, total_credit, reference")
        .eq("tenant_slug", cleanSlug)
        .order("date", { ascending: false })
        .limit(100);
      if (error) {
        setErrorMsg(`تعذر تحميل كشف الحساب: ${error.message}`);
        return;
      }
      const keyName = c.name_ar.trim().toLowerCase();
      const keyCode = c.customer_code.trim().toLowerCase();
      const matched = (Array.isArray(data) ? data : []).filter((je: any) => {
        const hay = `${je.description || ""} ${je.reference || ""}`.toLowerCase();
        return (keyName && hay.includes(keyName)) || (keyCode && hay.includes(keyCode));
      });
      setStmtEntries(matched as JournalEntryMini[]);
    } catch (err: any) {
      setErrorMsg(`خطأ في كشف الحساب: ${err?.message || err}`);
    } finally {
      setStmtLoading(false);
    }
  };

  const handleCollectSubmit = async () => {
    if (!collectTarget) return;
    const amt = Number(collectAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg("يرجى إدخال مبلغ تحصيل صحيح أكبر من صفر.");
      return;
    }

    setSavingCollect(true);
    setErrorMsg(null);
    const today = new Date().toISOString().slice(0, 10);
    const entryNum = `AR-RCP-${Date.now().toString().slice(-6)}`;
    const debitAccount =
      collectMethod === "BANK"
        ? { code: "1102", name: "البنك / الحساب الجاري" }
        : { code: "1101", name: "الصندوق الرئيسي" };
    const description = `سند قبض وتحصيل من العميل ${collectTarget.name_ar} (${collectTarget.customer_code})${collectNote.trim() ? ` - ${collectNote.trim()}` : ""}`;

    try {
      // 1) إنشاء قيد محاسبي متوازن (DR: الصندوق/البنك = CR: العملاء)
      const jeRes = await createJournalEntry(
        {
          tenant_slug: cleanSlug,
          entry_number: entryNum,
          date: today,
          description,
          total_debit: amt,
          total_credit: amt,
          status: "posted",
          reference: collectTarget.customer_code,
          currency: collectTarget.currency || baseCurrency,
          branch_id: branchId || undefined,
        },
        [
          {
            account_code: debitAccount.code,
            account_name: debitAccount.name,
            debit: amt,
            credit: 0,
            description,
            branch_id: branchId || undefined,
          },
          {
            account_code: "1103",
            account_name: "المدينون والعملاء (AR)",
            debit: 0,
            credit: amt,
            description,
            branch_id: branchId || undefined,
          },
        ]
      );

      if (jeRes.error) {
        throw new Error(`فشل إنشاء القيد المحاسبي: ${jeRes.error.message || jeRes.error}`);
      }

      // 2) تحديث رصيد العميل في customers_ar
      const nextBalance = Math.max(0, Number(collectTarget.current_balance) - amt);
      const { error: updErr } = await supabase
        .from("customers_ar")
        .update({
          current_balance: nextBalance,
          days_overdue: nextBalance === 0 ? 0 : collectTarget.days_overdue,
        })
        .eq("id", collectTarget.id)
        .eq("tenant_slug", cleanSlug);

      if (updErr) {
        throw new Error(`تم ترحيل القيد (${entryNum}) لكن تعذر تحديث رصيد العميل: ${updErr.message}`);
      }

      notify("success", `تم التحصيل بنجاح وترحيل القيد ${entryNum} (مدين = دائن = ${amt.toLocaleString("en-US")}).`);
      setCollectTarget(null);
      setCollectAmount("");
      setCollectNote("");
      await loadCustomers();
    } catch (err: any) {
      const msg = err?.message || "حدث خطأ أثناء عملية التحصيل.";
      setErrorMsg(msg);
      notify("error", msg);
    } finally {
      setSavingCollect(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "كود العميل",
      "الاسم بالعربية",
      "الجوال",
      "الرصيد الحالي",
      "حد الائتمان",
      "العملة",
      "أيام التأخير",
      "درجة المخاطر",
      "مجمّد",
      "فئة عمر الدين",
    ];
    const rows = customers.map((c) => {
      const bucket =
        c.days_overdue <= 30
          ? "0-30 يوم"
          : c.days_overdue <= 60
          ? "31-60 يوم"
          : c.days_overdue <= 90
          ? "61-90 يوم"
          : "+90 يوم";
      return [
        c.customer_code,
        c.name_ar,
        c.phone_raw || "",
        c.current_balance,
        c.credit_limit,
        c.currency,
        c.days_overdue,
        c.risk_grade,
        c.is_credit_blocked ? "نعم" : "لا",
        bucket,
      ]
        .map(escapeCsvCell)
        .join(",");
    });
    const csv = "\uFEFF" + [header.map(escapeCsvCell).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customers_ar_${cleanSlug}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("success", "تم تصدير تقرير المدينين وأعمار الديون (CSV).");
  };

  return (
    <div
      dir="rtl"
      className="space-y-5 font-['Cairo','Tajawal',sans-serif] text-slate-100"
    >
      {/* Header & Actions */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/50 flex items-center justify-center">
            <Users className="w-6 h-6 text-[#C9A227]" />
          </div>
          <div>
            <h2 className="text-xl font-black text-white">المدينون والذمم (AR)</h2>
            <p className="text-xs text-slate-400">
              موحد على جدول <span className="font-mono text-[#C9A227]">customers_ar</span> للمنشأة ({cleanSlug})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubView("LIST")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subView === "LIST"
                ? "bg-[#C9A227] text-[#0A192F]"
                : "bg-[#0A192F] text-slate-300 border border-[#1E3A8A]/60 hover:text-white"
            }`}
          >
            قائمة العملاء
          </button>
          <button
            type="button"
            onClick={() => setSubView("AGING")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subView === "AGING"
                ? "bg-[#C9A227] text-[#0A192F]"
                : "bg-[#0A192F] text-slate-300 border border-[#1E3A8A]/60 hover:text-white"
            }`}
          >
            أعمار الديون
          </button>
          <button
            type="button"
            onClick={() => setSubView("ADVANCED_SUITE")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subView === "ADVANCED_SUITE"
                ? "bg-[#C9A227] text-[#0A192F]"
                : "bg-[#0A192F] text-slate-300 border border-[#1E3A8A]/60 hover:text-white"
            }`}
          >
            التحصيل المتقدم
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-slate-200 hover:border-[#C9A227]/60 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => loadCustomers()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-slate-200 hover:border-[#C9A227]/60 text-xs font-bold cursor-pointer"
            title="تحديث"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => openAddModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-black cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>عميل جديد</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#112240] border border-[#C9A227]/40 rounded-xl p-4">
          <p className="text-xs text-slate-400">إجمالي المديونية</p>
          <p className="text-2xl font-black text-rose-400 tabular-nums mt-1">
            {summary.totalDebt.toLocaleString("en-US")}
          </p>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4">
          <p className="text-xs text-slate-400">العملاء النشطون</p>
          <p className="text-2xl font-black text-emerald-400 tabular-nums mt-1">
            {summary.activeCount}
          </p>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4">
          <p className="text-xs text-slate-400">العملاء المتأخرون</p>
          <p className="text-2xl font-black text-amber-400 tabular-nums mt-1">
            {summary.overdueCount}
          </p>
        </div>
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-xl p-4">
          <p className="text-xs text-slate-400">العملاء المجمّدون</p>
          <p className="text-2xl font-black text-rose-300 tabular-nums mt-1">
            {summary.blockedCount}
          </p>
        </div>
      </div>

      {/* Error Alert (No Silent Failure) */}
      {errorMsg && (
        <div className="bg-red-950/60 border border-red-500/50 text-red-200 rounded-xl p-3.5 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {subView === "ADVANCED_SUITE" ? (
        <CustomersReceivablesSuite />
      ) : subView === "AGING" ? (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#1E3A8A]/50 pb-3">
            <Clock className="w-5 h-5 text-[#C9A227]" />
            <h3 className="text-base font-black text-white">تقرير أعمار الديون (Aging Report)</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "0 - 30 يوم", value: summary.aging.d0_30, cls: "border-emerald-500/40 text-emerald-300" },
              { label: "31 - 60 يوم", value: summary.aging.d31_60, cls: "border-amber-500/40 text-amber-300" },
              { label: "61 - 90 يوم", value: summary.aging.d61_90, cls: "border-orange-500/40 text-orange-300" },
              { label: "+90 يوم", value: summary.aging.d90_plus, cls: "border-rose-500/50 text-rose-400" },
            ].map((b) => (
              <div key={b.label} className={`bg-[#0A192F] border rounded-xl p-4 ${b.cls}`}>
                <p className="text-xs text-slate-400">{b.label}</p>
                <p className="text-2xl font-black tabular-nums mt-1">
                  {b.value.toLocaleString("en-US")}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 space-y-4">
          {/* Search & Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="بحث بالاسم أو الكود أو الجوال..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-xl pr-9 pl-3 py-2 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "ALL", label: "الكل" },
                  { id: "ACTIVE", label: "نشط" },
                  { id: "OVERDUE", label: "متأخر" },
                  { id: "BLOCKED", label: "مجمّد" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    statusFilter === f.id
                      ? "bg-[#C9A227] text-[#0A192F]"
                      : "bg-[#0A192F] text-slate-300 border border-[#1E3A8A]/60"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Customers Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-[#0A192F] text-[#C9A227] border-b border-[#C9A227]/30">
                  <th className="p-3 font-bold">الكود</th>
                  <th className="p-3 font-bold">الاسم</th>
                  <th className="p-3 font-bold">الجوال</th>
                  <th className="p-3 font-bold">الرصيد الحالي</th>
                  <th className="p-3 font-bold">حد الائتمان</th>
                  <th className="p-3 font-bold">أيام التأخير</th>
                  <th className="p-3 font-bold">المخاطر</th>
                  <th className="p-3 font-bold">الحالة</th>
                  <th className="p-3 font-bold text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/40">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400">
                      جاري تحميل العملاء...
                    </td>
                  </tr>
                ) : filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400">
                      لا يوجد عملاء مطابقون. اضغط «عميل جديد» للإضافة.
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((c) => {
                    const riskCls =
                      c.risk_grade === "A"
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        : c.risk_grade === "B"
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        : "bg-rose-500/15 text-rose-300 border-rose-500/40";
                    return (
                      <tr key={c.id} className="hover:bg-[#1E3A8A]/20">
                        <td className="p-3 font-mono text-[#C9A227]">{c.customer_code}</td>
                        <td className="p-3 font-bold text-white">{c.name_ar}</td>
                        <td className="p-3 font-mono text-slate-300" dir="ltr">
                          {c.phone_raw || "—"}
                        </td>
                        <td
                          className={`p-3 font-black tabular-nums ${
                            c.current_balance > 0 ? "text-rose-400" : "text-emerald-400"
                          }`}
                        >
                          {c.current_balance.toLocaleString("en-US")} {c.currency}
                        </td>
                        <td className="p-3 tabular-nums text-slate-300">
                          {c.credit_limit.toLocaleString("en-US")}
                        </td>
                        <td className="p-3 tabular-nums text-slate-300">{c.days_overdue} يوم</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${riskCls}`}>
                            {c.risk_grade}
                          </span>
                        </td>
                        <td className="p-3">
                          {c.is_credit_blocked ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500/20 text-rose-300 border border-rose-500/40">
                              مجمّد
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">
                              نشط
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setCollectTarget(c);
                                setCollectAmount(c.current_balance > 0 ? String(c.current_balance) : "");
                              }}
                              title="تحصيل (سند قبض)"
                              className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/40 cursor-pointer"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openStatement(c)}
                              title="كشف حساب"
                              className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-sky-300 border border-[#1E3A8A] cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(c)}
                              title={c.is_credit_blocked ? "فك التجميد" : "تجميد"}
                              className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-amber-300 border border-[#1E3A8A] cursor-pointer"
                            >
                              {c.is_credit_blocked ? (
                                <Unlock className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              title="تعديل"
                              className="p-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-[#C9A227] border border-[#1E3A8A] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Customer Modal */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}>
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <h3 className="text-base font-black text-white">
                {formState.id ? "تعديل بيانات عميل" : "إضافة عميل جديد (AR)"}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">كود العميل</label>
                <input
                  type="text"
                  value={formState.customer_code}
                  onChange={(e) => setFormState((p) => ({ ...p, customer_code: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 font-mono text-[#C9A227]"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">درجة المخاطر</label>
                <select
                  value={formState.risk_grade}
                  onChange={(e) => setFormState((p) => ({ ...p, risk_grade: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white"
                >
                  <option value="A">A - ممتاز</option>
                  <option value="B">B - متوسط</option>
                  <option value="C">C - مرتفع</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-300 font-bold block mb-1">الاسم بالعربية *</label>
                <input
                  type="text"
                  value={formState.name_ar}
                  onChange={(e) => setFormState((p) => ({ ...p, name_ar: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">رقم الجوال</label>
                <input
                  type="text"
                  value={formState.phone_raw}
                  onChange={(e) => setFormState((p) => ({ ...p, phone_raw: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">العنوان</label>
                <input
                  type="text"
                  value={formState.address}
                  onChange={(e) => setFormState((p) => ({ ...p, address: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">حد الائتمان</label>
                <input
                  type="number"
                  value={formState.credit_limit}
                  onChange={(e) => setFormState((p) => ({ ...p, credit_limit: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">الرصيد الحالي</label>
                <input
                  type="number"
                  value={formState.current_balance}
                  onChange={(e) => setFormState((p) => ({ ...p, current_balance: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">أيام التأخير</label>
                <input
                  type="number"
                  value={formState.days_overdue}
                  onChange={(e) => setFormState((p) => ({ ...p, days_overdue: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="text-slate-300 font-bold block mb-1">العملة</label>
                <select
                  value={formState.currency}
                  onChange={(e) => setFormState((p) => ({ ...p, currency: e.target.value }))}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white"
                >
                  <option value="YER">YER</option>
                  <option value="USD">USD</option>
                  <option value="SAR">SAR</option>
                </select>
              </div>
              <label className="sm:col-span-2 flex items-center gap-2 text-rose-300 font-bold cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formState.is_credit_blocked}
                  onChange={(e) => setFormState((p) => ({ ...p, is_credit_blocked: e.target.checked }))}
                />
                <span>تجميد البيع الآجل لهذا العميل (is_credit_blocked)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#1E3A8A]/50">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => handleSaveCustomer()}
                className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] text-xs font-black cursor-pointer"
              >
                {savingForm ? "جاري الحفظ..." : "حفظ العميل"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collection / Receipt Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}>
          <div className="bg-[#112240] border border-emerald-500/50 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <h3 className="text-base font-black text-white">تحصيل (سند قبض) — {collectTarget.name_ar}</h3>
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-3">
              <p className="text-slate-300">
                الرصيد الحالي:{" "}
                <strong className="text-rose-400 font-mono">
                  {collectTarget.current_balance.toLocaleString("en-US")} {collectTarget.currency}
                </strong>
              </p>
              <div>
                <label className="block text-slate-300 font-bold mb-1">المبلغ المحصّل *</label>
                <input
                  type="number"
                  value={collectAmount}
                  onChange={(e) => setCollectAmount(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-bold mb-1">حساب الإيداع (مدين)</label>
                <select
                  value={collectMethod}
                  onChange={(e) => setCollectMethod(e.target.value as "CASH" | "BANK")}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white"
                >
                  <option value="CASH">الصندوق الرئيسي (1101)</option>
                  <option value="BANK">البنك / الحساب الجاري (1102)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 font-bold mb-1">ملاحظة</label>
                <input
                  type="text"
                  value={collectNote}
                  onChange={(e) => setCollectNote(e.target.value)}
                  className="w-full bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-white"
                />
              </div>
              <p className="text-[11px] text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 rounded-lg p-2.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>القيد التلقائي: مدين (الصندوق/البنك) = دائن (العملاء 1103)</span>
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#1E3A8A]/50">
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-slate-300 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={savingCollect}
                onClick={() => handleCollectSubmit()}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer"
              >
                {savingCollect ? "جاري الترحيل..." : "تأكيد التحصيل وترحيل القيد"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Statement Modal */}
      {stmtTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y", WebkitOverflowScrolling: "touch" }}>
          <div className="bg-[#112240] border border-[#C9A227]/50 rounded-2xl w-full max-w-2xl p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/60 pb-3">
              <div>
                <h3 className="text-base font-black text-white">كشف حساب — {stmtTarget.name_ar}</h3>
                <p className="text-xs text-[#C9A227] font-mono">{stmtTarget.customer_code}</p>
              </div>
              <button
                type="button"
                onClick={() => setStmtTarget(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-3 text-xs">
              {stmtLoading ? (
                <p className="text-center text-slate-400 py-6">جاري تحميل القيود...</p>
              ) : stmtEntries.length === 0 ? (
                <p className="text-center text-slate-400 py-6">لا توجد قيود يومية مرتبطة بهذا العميل بعد.</p>
              ) : (
                stmtEntries.map((je) => (
                  <div
                    key={je.id}
                    className="bg-[#0A192F] border border-[#1E3A8A]/60 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-white">{je.description}</p>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {je.entry_number} • {je.date}
                      </p>
                    </div>
                    <div className="font-mono text-emerald-300 font-bold">
                      {Number(je.total_debit || 0).toLocaleString("en-US")}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UnifiedARPanel;
