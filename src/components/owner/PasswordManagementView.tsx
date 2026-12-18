import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Copy,
  Check,
  ShieldAlert,
  Clock,
  CheckCircle2,
  Ban,
  Building2,
  Mail,
  Wand2,
  AlertCircle,
  Lock,
} from "lucide-react";
import { WindowModal } from "../ui/WindowModal";
import {
  listPasswordOverrides,
  createPasswordOverride,
  revokePasswordOverride,
  generateTempPassword,
  getOverrideStatus,
  type PasswordOverrideRecord,
} from "../../services/passwordService";

interface PasswordManagementViewProps {
  tenants: Array<{ tenant_slug: string; company_name?: string; plan_type?: string; status?: string }>;
  onToast: (type: "success" | "error", message: string) => void;
  onAudit?: (action: string, details: string) => Promise<any>;
}

const EXPIRY_OPTIONS = [
  { label: "6 ساعات", value: 6 },
  { label: "24 ساعة", value: 24 },
  { label: "48 ساعة", value: 48 },
  { label: "72 ساعة (3 أيام)", value: 72 },
  { label: "168 ساعة (أسبوع)", value: 168 },
];

const formatDateTime = (iso?: string | null): string => {
  if (!iso) return "غير محدد";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "غير محدد";
  return d.toLocaleString("ar-SA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const PasswordManagementView: React.FC<PasswordManagementViewProps> = ({
  tenants,
  onToast,
  onAudit,
}) => {
  const [records, setRecords] = useState<PasswordOverrideRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [tenantFilter, setTenantFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "active" | "expired" | "revoked">("ALL");
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Create modal state
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [formTenantSlug, setFormTenantSlug] = useState<string>("");
  const [formEmail, setFormEmail] = useState<string>("");
  const [formTempPassword, setFormTempPassword] = useState<string>("");
  const [formExpiresHours, setFormExpiresHours] = useState<number>(24);
  const [formNotes, setFormNotes] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  // One-time reveal state after creation
  const [createdSecret, setCreatedSecret] = useState<{
    tenantSlug: string;
    email: string;
    tempPassword: string;
    expiresAt: string | null;
  } | null>(null);
  const [copiedSecret, setCopiedSecret] = useState<boolean>(false);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const slugArg = tenantFilter !== "ALL" ? tenantFilter : undefined;
      const res = await listPasswordOverrides(slugArg);
      if (res.error) {
        setLoadError(res.error);
        setRecords([]);
      } else {
        setRecords(res.data);
      }
    } catch (err: any) {
      setLoadError(err?.message || "تعذر تحميل سجل كلمات المرور المؤقتة.");
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [tenantFilter]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const tenantOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ tenant_slug: string; company_name?: string }> = [];
    for (const t of tenants) {
      const slug = (t.tenant_slug || "").trim().toLowerCase();
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      list.push({ tenant_slug: slug, company_name: t.company_name });
    }
    return list;
  }, [tenants]);

  const stats = useMemo(() => {
    let active = 0;
    let expired = 0;
    let revoked = 0;
    for (const r of records) {
      const st = getOverrideStatus(r);
      if (st === "active") active++;
      else if (st === "expired") expired++;
      else revoked++;
    }
    return { total: records.length, active, expired, revoked };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      const st = getOverrideStatus(r);
      if (statusFilter !== "ALL" && st !== statusFilter) return false;
      if (!q) return true;
      return (
        r.tenant_slug.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.notes && r.notes.toLowerCase().includes(q))
      );
    });
  }, [records, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setFormTenantSlug(tenantFilter !== "ALL" ? tenantFilter : tenantOptions[0]?.tenant_slug || "");
    setFormEmail("");
    setFormTempPassword(generateTempPassword(12));
    setFormExpiresHours(24);
    setFormNotes("");
    setFormError(null);
    setCreatedSecret(null);
    setCopiedSecret(false);
    setModalOpen(true);
  };

  const handleGeneratePassword = () => {
    setFormTempPassword(generateTempPassword(12));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTenantSlug.trim()) {
      setFormError("يرجى اختيار المنشأة.");
      return;
    }
    if (!formEmail.trim() || !formEmail.includes("@")) {
      setFormError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    if (formTempPassword.trim().length < 6) {
      setFormError("يجب ألا تقل كلمة المرور المؤقتة عن 6 أحرف.");
      return;
    }

    setSaving(true);
    try {
      const res = await createPasswordOverride({
        tenantSlug: formTenantSlug,
        email: formEmail,
        tempPassword: formTempPassword,
        expiresInHours: formExpiresHours,
        notes: formNotes,
        createdBy: "super_admin",
      });

      if (res.error || !res.record || !res.tempPassword) {
        setFormError(res.error || "تعذر إنشاء كلمة المرور المؤقتة.");
        return;
      }

      setCreatedSecret({
        tenantSlug: res.record.tenant_slug,
        email: res.record.email,
        tempPassword: res.tempPassword,
        expiresAt: res.record.expires_at,
      });

      onToast("success", "تم إنشاء كلمة المرور المؤقتة وحفظها بشكل مشفر بنجاح.");
      if (onAudit) {
        await onAudit(
          "CREATE_TEMP_PASSWORD",
          `إنشاء كلمة مرور مؤقتة للمستخدم ${res.record.email} في المنشأة ${res.record.tenant_slug}`
        );
      }

      await loadRecords();
    } catch (err: any) {
      setFormError(err?.message || "حدث خطأ غير متوقع.");
    } finally {
      setSaving(false);
    }
  };

  const handleCopySecret = async () => {
    if (!createdSecret?.tempPassword) return;
    try {
      await navigator.clipboard.writeText(createdSecret.tempPassword);
      setCopiedSecret(true);
      onToast("success", "تم نسخ كلمة المرور المؤقتة.");
      setTimeout(() => setCopiedSecret(false), 2500);
    } catch {
      onToast("error", "تعذر النسخ التلقائي، يرجى النسخ يدوياً.");
    }
  };

  const handleRevoke = async (record: PasswordOverrideRecord) => {
    setRevokingId(record.id);
    try {
      const res = await revokePasswordOverride(record.id, record.tenant_slug);
      if (!res.success) {
        onToast("error", res.error || "تعذر إلغاء كلمة المرور المؤقتة.");
        return;
      }
      onToast("success", "تم إلغاء كلمة المرور المؤقتة.");
      if (onAudit) {
        await onAudit(
          "REVOKE_TEMP_PASSWORD",
          `إلغاء كلمة مرور مؤقتة للمستخدم ${record.email} في المنشأة ${record.tenant_slug}`
        );
      }
      await loadRecords();
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">إدارة كلمات المرور المؤقتة</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              إصدار كلمات مرور مؤقتة مشفرة ومحدودة الصلاحية لدخول مستخدمي المنشآت بأمان (portal_password_overrides)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadRecords()}
            disabled={loading}
            className="min-h-[38px] px-3 bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A5F] rounded-xl text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[38px] px-4 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إصدار كلمة مرور مؤقتة</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-4">
          <div className="text-[11px] text-slate-400 font-bold mb-1">إجمالي السجلات</div>
          <div className="text-xl font-black text-white font-mono">{stats.total}</div>
        </div>
        <div className="bg-[#112240] border border-emerald-500/30 rounded-2xl p-4">
          <div className="text-[11px] text-emerald-300 font-bold mb-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>نشطة</span>
          </div>
          <div className="text-xl font-black text-emerald-400 font-mono">{stats.active}</div>
        </div>
        <div className="bg-[#112240] border border-amber-500/30 rounded-2xl p-4">
          <div className="text-[11px] text-amber-300 font-bold mb-1 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>منتهية الصلاحية</span>
          </div>
          <div className="text-xl font-black text-amber-400 font-mono">{stats.expired}</div>
        </div>
        <div className="bg-[#112240] border border-rose-500/30 rounded-2xl p-4">
          <div className="text-[11px] text-rose-300 font-bold mb-1 flex items-center gap-1.5">
            <Ban className="w-3.5 h-3.5" />
            <span>ملغاة</span>
          </div>
          <div className="text-xl font-black text-rose-400 font-mono">{stats.revoked}</div>
        </div>
      </div>

      {loadError && (
        <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Filters & Table */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث بالبريد الإلكتروني أو المنشأة أو الملاحظات..."
              className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <select
            value={tenantFilter}
            onChange={(e) => setTenantFilter(e.target.value)}
            className="min-h-[40px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
          >
            <option value="ALL">جميع المنشآت</option>
            {tenantOptions.map((t) => (
              <option key={t.tenant_slug} value={t.tenant_slug}>
                {t.company_name ? `${t.company_name} (${t.tenant_slug})` : t.tenant_slug}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | "active" | "expired" | "revoked")
            }
            className="min-h-[40px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
          >
            <option value="ALL">كل الحالات</option>
            <option value="active">نشطة فقط</option>
            <option value="expired">منتهية الصلاحية</option>
            <option value="revoked">ملغاة</option>
          </select>
        </div>

        <div className="border border-[#1E3A5F] rounded-xl overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A5F]">
              <tr>
                <th className="p-3.5">المنشأة</th>
                <th className="p-3.5">البريد الإلكتروني</th>
                <th className="p-3.5 text-center">الحالة</th>
                <th className="p-3.5">تاريخ الانتهاء</th>
                <th className="p-3.5">آخر استخدام</th>
                <th className="p-3.5">ملاحظات</th>
                <th className="p-3.5 text-center">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    جاري تحميل كلمات المرور المؤقتة...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    لا توجد كلمات مرور مؤقتة مطابقة للبحث.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const status = getOverrideStatus(rec);
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-[#0A192F]/50 transition-colors"
                    >
                      <td className="p-3.5 font-mono text-slate-200 font-bold">
                        {rec.tenant_slug}
                      </td>
                      <td className="p-3.5 font-mono text-slate-300" dir="ltr">
                        {rec.email}
                      </td>
                      <td className="p-3.5 text-center">
                        {status === "active" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold text-[11px]">
                            <CheckCircle2 className="w-3 h-3" />
                            نشطة
                          </span>
                        )}
                        {status === "expired" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold text-[11px]">
                            <Clock className="w-3 h-3" />
                            منتهية
                          </span>
                        )}
                        {status === "revoked" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold text-[11px]">
                            <Ban className="w-3 h-3" />
                            ملغاة
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-slate-300 whitespace-nowrap">
                        {formatDateTime(rec.expires_at)}
                      </td>
                      <td className="p-3.5 text-slate-400 whitespace-nowrap">
                        {rec.used_at ? formatDateTime(rec.used_at) : "لم تُستخدم بعد"}
                      </td>
                      <td className="p-3.5 text-slate-400 max-w-[200px] truncate">
                        {rec.notes || "—"}
                      </td>
                      <td className="p-3.5 text-center">
                        {status === "active" ? (
                          <button
                            type="button"
                            disabled={revokingId === rec.id}
                            onClick={() => void handleRevoke(rec)}
                            className="min-h-[32px] px-3 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <Ban className="w-3 h-3" />
                            <span>{revokingId === rec.id ? "جاري الإلغاء..." : "إلغاء"}</span>
                          </button>
                        ) : (
                          <span className="text-slate-500 text-[11px]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      <WindowModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="إصدار كلمة مرور مؤقتة"
        maxWidthClass="max-w-lg"
      >
        {createdSecret ? (
          <div className="space-y-4 text-right" dir="rtl">
            <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
              <div className="text-xs text-amber-100 leading-relaxed">
                <p className="font-black text-[#C9A227] mb-1">احفظ كلمة المرور المؤقتة الآن!</p>
                <p>
                  يتم تخزين كلمة المرور بشكل مشفّر (PBKDF2) ولن تظهر مرة أخرى بعد إغلاق هذه النافذة.
                </p>
              </div>
            </div>

            <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">المنشأة:</span>
                <span className="font-mono font-bold text-white">{createdSecret.tenantSlug}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">البريد الإلكتروني:</span>
                <span className="font-mono font-bold text-white" dir="ltr">
                  {createdSecret.email}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">صالحة حتى:</span>
                <span className="text-slate-200">{formatDateTime(createdSecret.expiresAt)}</span>
              </div>
              <div className="pt-2 border-t border-[#1E3A5F]">
                <span className="block text-slate-400 mb-1.5">كلمة المرور المؤقتة:</span>
                <div className="flex items-center gap-2">
                  <div
                    className="flex-1 bg-[#112240] border border-[#C9A227]/50 rounded-xl px-3 py-2.5 font-mono text-sm font-black text-[#C9A227] tracking-wider text-center select-all"
                    dir="ltr"
                  >
                    {createdSecret.tempPassword}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopySecret()}
                    className="min-h-[42px] px-3.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedSecret ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedSecret ? "تم النسخ" : "نسخ"}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] px-5 bg-[#112240] hover:bg-[#1E3A5F] border border-[#1E3A5F] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreate} className="space-y-4 text-right" dir="rtl">
            {formError && (
              <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>المنشأة (tenant_slug)</span>
              </label>
              <select
                value={formTenantSlug}
                onChange={(e) => setFormTenantSlug(e.target.value)}
                required
                className="w-full min-h-[42px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                <option value="">اختر المنشأة...</option>
                {tenantOptions.map((t) => (
                  <option key={t.tenant_slug} value={t.tenant_slug}>
                    {t.company_name ? `${t.company_name} (${t.tenant_slug})` : t.tenant_slug}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>البريد الإلكتروني للمستخدم</span>
              </label>
              <input
                type="email"
                required
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                placeholder="user@company.com"
                dir="ltr"
                className="w-full min-h-[42px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>كلمة المرور المؤقتة</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  minLength={6}
                  value={formTempPassword}
                  onChange={(e) => setFormTempPassword(e.target.value)}
                  dir="ltr"
                  className="flex-1 min-h-[42px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 font-mono text-xs text-[#C9A227] focus:outline-none focus:border-[#C9A227]"
                />
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="min-h-[42px] px-3 bg-[#112240] hover:bg-[#1E3A5F] border border-[#C9A227]/40 text-[#C9A227] rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>توليد</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C9A227]" />
                <span>مدة الصلاحية</span>
              </label>
              <select
                value={formExpiresHours}
                onChange={(e) => setFormExpiresHours(Number(e.target.value))}
                className="w-full min-h-[42px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              >
                {EXPIRY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                ملاحظات داخلية (اختياري)
              </label>
              <input
                type="text"
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="سبب الإصدار (مثال: نسيان كلمة المرور، دعم فني...)"
                className="w-full min-h-[42px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[40px] px-4 bg-[#0A192F] hover:bg-[#1E3A5F] border border-[#1E3A5F] text-slate-300 rounded-xl text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[40px] px-5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                <span>{saving ? "جاري الإصدار..." : "إصدار وحفظ"}</span>
              </button>
            </div>
          </form>
        )}
      </WindowModal>
    </div>
  );
};
