import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Coins,
  PlusCircle,
  RefreshCw,
  Search,
  History,
  AlertCircle,
  Building2,
  ArrowUpRight,
  ArrowDownLeft,
  Save,
} from "lucide-react";
import { WindowModal } from "../ui/WindowModal";
import {
  addPoints,
  listAllTenantBalances,
  listRecentPointTransactions,
  type TenantPointsBalanceRecord,
  type TenantPointsTransactionRecord,
} from "../../services/pointsService";

interface TenantPointsBalanceTabProps {
  tenants: Array<{ tenant_slug: string; plan_type?: string; status?: string }>;
  onToast: (type: "success" | "error", message: string) => void;
  onAudit?: (action: string, details: string) => Promise<any>;
}

export const TenantPointsBalanceTab: React.FC<TenantPointsBalanceTabProps> = ({
  tenants,
  onToast,
  onAudit,
}) => {
  const [balances, setBalances] = useState<TenantPointsBalanceRecord[]>([]);
  const [transactions, setTransactions] = useState<TenantPointsTransactionRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchTenant, setSearchTenant] = useState<string>("");
  const [txTenantFilter, setTxTenantFilter] = useState<string>("ALL");

  // Add Points WindowModal
  const [addModalOpen, setAddModalOpen] = useState<boolean>(false);
  const [targetTenantSlug, setTargetTenantSlug] = useState<string>("");
  const [addAmount, setAddAmount] = useState<string>("500");
  const [addType, setAddType] = useState<string>("credit");
  const [addReference, setAddReference] = useState<string>("");
  const [addNotes, setAddNotes] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [balRes, txRes] = await Promise.all([
        listAllTenantBalances(),
        listRecentPointTransactions(50),
      ]);

      const errs = [balRes.error, txRes.error].filter(Boolean);
      if (errs.length > 0) {
        setLoadError(errs.join(" | "));
      }

      setBalances(balRes.data);
      setTransactions(txRes.data);
    } catch (err: any) {
      setLoadError(err?.message || "خطأ غير متوقع أثناء جلب أرصدة النقاط");
      setBalances([]);
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // دمج جميع المنشآت (من الاشتراكات + من جدول tenant_points_balance)
  const mergedTenantRows = useMemo(() => {
    const map = new Map<string, { tenant_slug: string; balance: number; plan_type?: string; status?: string }>();

    (Array.isArray(tenants) ? tenants : []).forEach((t) => {
      const slug = String(t.tenant_slug || "").trim().toLowerCase();
      if (!slug) return;
      map.set(slug, {
        tenant_slug: slug,
        balance: 0,
        plan_type: t.plan_type,
        status: t.status,
      });
    });

    balances.forEach((b) => {
      const slug = String(b.tenant_slug || "").trim().toLowerCase();
      if (!slug) return;
      const existing = map.get(slug);
      map.set(slug, {
        tenant_slug: slug,
        balance: b.balance,
        plan_type: existing?.plan_type,
        status: existing?.status,
      });
    });

    return Array.from(map.values()).sort((a, b) => a.tenant_slug.localeCompare(b.tenant_slug));
  }, [tenants, balances]);

  const filteredTenantRows = useMemo(() => {
    const q = searchTenant.trim().toLowerCase();
    if (!q) return mergedTenantRows;
    return mergedTenantRows.filter(
      (r) =>
        r.tenant_slug.includes(q) ||
        (r.plan_type && r.plan_type.toLowerCase().includes(q))
    );
  }, [mergedTenantRows, searchTenant]);

  const filteredTransactions = useMemo(() => {
    if (txTenantFilter === "ALL") return transactions;
    return transactions.filter(
      (tx) => tx.tenant_slug.toLowerCase() === txTenantFilter.toLowerCase()
    );
  }, [transactions, txTenantFilter]);

  const totalBalanceSum = useMemo(
    () => mergedTenantRows.reduce((s, r) => s + (r.balance || 0), 0),
    [mergedTenantRows]
  );

  const openAddPointsModal = (slug?: string) => {
    const defaultSlug = slug || mergedTenantRows[0]?.tenant_slug || "";
    setTargetTenantSlug(defaultSlug);
    setAddAmount("500");
    setAddType("credit");
    setAddReference("");
    setAddNotes("");
    setFormError(null);
    setAddModalOpen(true);
  };

  const handleSubmitAddPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const slug = targetTenantSlug.trim().toLowerCase();
    const numericAmount = Number(addAmount) || 0;

    if (!slug) {
      setFormError("يرجى اختيار المنشأة المستهدفة");
      return;
    }
    if (numericAmount <= 0) {
      setFormError("يجب أن يكون عدد النقاط المضافة أكبر من صفر");
      return;
    }

    setSubmitting(true);
    try {
      const res = await addPoints(
        slug,
        numericAmount,
        addType,
        addReference.trim() || undefined,
        addNotes.trim() || undefined,
        "مالك المنصة"
      );

      if (!res.success) {
        setFormError(res.error || "فشل إضافة النقاط");
        onToast("error", res.error || "فشل إضافة النقاط");
        return;
      }

      onToast(
        "success",
        `تمت إضافة ${numericAmount.toLocaleString()} نقطة إلى "${slug}" (الرصيد الجديد: ${res.balance.toLocaleString()})`
      );
      if (onAudit) {
        await onAudit(
          "add_tenant_points",
          `إضافة ${numericAmount} نقطة للمنشأة (${slug}) - نوع: ${addType}${addNotes ? ` - ملاحظات: ${addNotes}` : ""}`
        );
      }
      setAddModalOpen(false);
      await loadData();
    } catch (err: any) {
      const msg = err?.message || "خطأ غير متوقع أثناء إضافة النقاط";
      setFormError(msg);
      onToast("error", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">رصيد النقاط للمنشآت (tenant_points_balance)</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              متابعة رصيد النقاط الحالي لكل منشأة، شحن النقاط يدوياً، ومراجعة آخر 50 حركة نقاط
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3.5 py-2 text-xs">
            <span className="text-slate-400 ml-1.5">إجمالي أرصدة المنشآت:</span>
            <span className="font-black text-[#C9A227] font-mono">
              {totalBalanceSum.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="min-h-[38px] px-3 bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A5F] rounded-xl text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={() => openAddPointsModal()}
            className="min-h-[38px] px-4 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>إضافة نقاط</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Table 1: Tenant Balances */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#C9A227]" />
            <span>جدول أرصدة المنشآت ({filteredTenantRows.length})</span>
          </h4>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchTenant}
              onChange={(e) => setSearchTenant(e.target.value)}
              placeholder="بحث بمعرّف المنشأة (tenant_slug)..."
              className="w-full min-h-[38px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>
        </div>

        <div className="border border-[#1E3A5F] rounded-xl overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A5F]">
              <tr>
                <th className="p-3.5">المنشأة (tenant_slug)</th>
                <th className="p-3.5 text-center">الباقة</th>
                <th className="p-3.5 text-center">الرصيد الحالي (balance)</th>
                <th className="p-3.5 text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/50">
              {loading && mergedTenantRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-400">
                    جاري تحميل الأرصدة...
                  </td>
                </tr>
              ) : filteredTenantRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-400">
                    لا توجد منشآت مسجلة.
                  </td>
                </tr>
              ) : (
                filteredTenantRows.map((row) => (
                  <tr key={row.tenant_slug} className="hover:bg-[#0A192F]/50 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-white">{row.tenant_slug}</td>
                    <td className="p-3.5 text-center">
                      {row.plan_type ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0A192F] border border-[#1E3A5F] text-slate-300 text-[11px] font-mono">
                          {row.plan_type}
                        </span>
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227]/35 text-[#C9A227] font-black font-mono tabular-nums">
                        <Coins className="w-3.5 h-3.5" />
                        {row.balance.toLocaleString()}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <button
                        type="button"
                        onClick={() => openAddPointsModal(row.tenant_slug)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#C9A227]/15 hover:bg-[#C9A227] text-[#C9A227] hover:text-[#0A192F] border border-[#C9A227]/40 font-black text-[11px] inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>إضافة نقاط</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Table 2: Last 50 Point Transactions */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#C9A227]" />
            <span>آخر 50 حركة نقاط (tenant_points_transactions)</span>
          </h4>
          <select
            value={txTenantFilter}
            onChange={(e) => setTxTenantFilter(e.target.value)}
            className="min-h-[38px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 text-xs text-white"
          >
            <option value="ALL">جميع المنشآت</option>
            {mergedTenantRows.map((r) => (
              <option key={r.tenant_slug} value={r.tenant_slug}>
                {r.tenant_slug}
              </option>
            ))}
          </select>
        </div>

        <div className="border border-[#1E3A5F] rounded-xl overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A5F]">
              <tr>
                <th className="p-3">التاريخ</th>
                <th className="p-3">المنشأة</th>
                <th className="p-3 text-center">نوع الحركة</th>
                <th className="p-3 text-center">المبلغ (نقاط)</th>
                <th className="p-3">الباقة / المرجع</th>
                <th className="p-3">ملاحظات</th>
                <th className="p-3">بواسطة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/50">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    لا توجد حركات نقاط مسجلة حتى الآن.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx, idx) => {
                  const isPositive = tx.amount >= 0;
                  return (
                    <tr key={tx.id || `${tx.tenant_slug}-${idx}`} className="hover:bg-[#0A192F]/50">
                      <td className="p-3 font-mono text-slate-300 whitespace-nowrap">
                        {tx.created_at ? new Date(tx.created_at).toLocaleString("ar-EG") : "—"}
                      </td>
                      <td className="p-3 font-mono font-bold text-white">{tx.tenant_slug}</td>
                      <td className="p-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                            isPositive
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                          }`}
                        >
                          {isPositive ? (
                            <ArrowUpRight className="w-3 h-3" />
                          ) : (
                            <ArrowDownLeft className="w-3 h-3" />
                          )}
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td
                        className={`p-3 text-center font-mono font-black tabular-nums ${
                          isPositive ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        {isPositive ? `+${tx.amount.toLocaleString()}` : tx.amount.toLocaleString()}
                      </td>
                      <td className="p-3 font-mono text-slate-300">
                        {[tx.plan_id, tx.reference].filter(Boolean).join(" • ") || "—"}
                      </td>
                      <td className="p-3 text-slate-300 max-w-xs truncate">{tx.notes || "—"}</td>
                      <td className="p-3 text-slate-400">{tx.created_by || "—"}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Points Modal */}
      <WindowModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="إضافة نقاط للمنشأة"
        subtitle="تحديث tenant_points_balance وتسجيل حركة في tenant_points_transactions"
        icon={<Coins className="w-4 h-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmitAddPoints} className="space-y-4" dir="rtl">
          {formError && (
            <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">المنشأة المستهدفة *</label>
            <select
              value={targetTenantSlug}
              onChange={(e) => setTargetTenantSlug(e.target.value)}
              required
              className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs font-mono text-white"
            >
              <option value="">-- اختر المنشأة --</option>
              {mergedTenantRows.map((r) => (
                <option key={r.tenant_slug} value={r.tenant_slug}>
                  {r.tenant_slug} (الرصيد الحالي: {r.balance.toLocaleString()})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">عدد النقاط (المبلغ) *</label>
              <input
                type="number"
                min={1}
                step="any"
                value={addAmount}
                onChange={(e) => setAddAmount(e.target.value)}
                required
                className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-sm font-black font-mono text-[#C9A227] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">نوع الحركة</label>
              <select
                value={addType}
                onChange={(e) => setAddType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs text-white"
              >
                <option value="credit">شحن رصيد (credit)</option>
                <option value="bonus">منحة / مكافأة (bonus)</option>
                <option value="purchase">شراء نقاط (purchase)</option>
                <option value="adjust">تسوية (adjust)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">المرجع (اختياري)</label>
            <input
              type="text"
              value={addReference}
              onChange={(e) => setAddReference(e.target.value)}
              placeholder="مثال: رقم الحوالة أو السند"
              className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">ملاحظات</label>
            <textarea
              rows={3}
              value={addNotes}
              onChange={(e) => setAddNotes(e.target.value)}
              placeholder="اكتب سبب إضافة النقاط أو تفاصيل الدفعة..."
              className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A5F]">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-xs font-bold text-slate-300 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{submitting ? "جاري التنفيذ..." : "حفظ وإضافة النقاط"}</span>
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default TenantPointsBalanceTab;
