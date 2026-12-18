import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Layers,
  Plus,
  Edit3,
  Power,
  RefreshCw,
  Search,
  AlertCircle,
  CheckCircle2,
  Coins,
  Save,
} from "lucide-react";
import { WindowModal } from "../ui/WindowModal";
import {
  listSystemModules,
  saveSystemModule,
  toggleSystemModuleActive,
  type SystemModuleRecord,
} from "../../services/pointsService";

interface ModulesPointsTabProps {
  onToast: (type: "success" | "error", message: string) => void;
  onAudit?: (action: string, details: string) => Promise<any>;
}

export const ModulesPointsTab: React.FC<ModulesPointsTabProps> = ({ onToast, onAudit }) => {
  const [modules, setModules] = useState<SystemModuleRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // WindowModal Add / Edit state
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formCode, setFormCode] = useState<string>("");
  const [formNameAr, setFormNameAr] = useState<string>("");
  const [formNameEn, setFormNameEn] = useState<string>("");
  const [formPointsCost, setFormPointsCost] = useState<string>("0");
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const loadModules = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await listSystemModules();
      if (res.error) {
        setLoadError(`تعذر جلب وحدات النظام: ${res.error}`);
        setModules([]);
      } else {
        setModules(res.data);
      }
    } catch (err: any) {
      setLoadError(err?.message || "خطأ غير متوقع أثناء جلب الوحدات");
      setModules([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadModules();
  }, [loadModules]);

  const filteredModules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return modules;
    return modules.filter(
      (m) =>
        m.module_key.toLowerCase().includes(q) ||
        m.name_ar.toLowerCase().includes(q) ||
        (m.name_en && m.name_en.toLowerCase().includes(q))
    );
  }, [modules, searchQuery]);

  const openAddModal = () => {
    setEditingId(null);
    setFormCode("");
    setFormNameAr("");
    setFormNameEn("");
    setFormPointsCost("100");
    setFormIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (mod: SystemModuleRecord) => {
    setEditingId(mod.id);
    setFormCode(mod.module_key);
    setFormNameAr(mod.name_ar);
    setFormNameEn(mod.name_en || "");
    setFormPointsCost(String(mod.points_cost ?? 0));
    setFormIsActive(mod.is_active);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanCode = formCode.trim().toUpperCase();
    const cleanNameAr = formNameAr.trim();
    const cost = Math.max(0, Number(formPointsCost) || 0);

    if (!cleanCode) {
      setFormError("يرجى إدخال مفتاح الوحدة الفريد (module_key)");
      return;
    }
    if (!cleanNameAr) {
      setFormError("يرجى إدخال الاسم العربي للوحدة (name_ar)");
      return;
    }

    setSaving(true);
    try {
      const res = await saveSystemModule({
        id: editingId || undefined,
        module_key: cleanCode,
        name_ar: cleanNameAr,
        name_en: formNameEn.trim() || null,
        points_cost: cost,
        is_active: formIsActive,
      });

      if (!res.success) {
        setFormError(res.error || "فشل حفظ الوحدة في قاعدة البيانات");
        onToast("error", res.error || "فشل حفظ الوحدة");
        return;
      }

      onToast("success", editingId ? `تم تعديل الوحدة "${cleanNameAr}" بنجاح` : `تمت إضافة الوحدة "${cleanNameAr}" بنجاح`);
      if (onAudit) {
        await onAudit(
          editingId ? "update_system_module" : "create_system_module",
          `${editingId ? "تعديل" : "إضافة"} وحدة (${cleanCode} - ${cleanNameAr}) بتكلفة ${cost} نقطة`
        );
      }
      setModalOpen(false);
      await loadModules();
    } catch (err: any) {
      const msg = err?.message || "خطأ غير متوقع أثناء الحفظ";
      setFormError(msg);
      onToast("error", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (mod: SystemModuleRecord) => {
    setTogglingId(mod.id);
    const nextState = !mod.is_active;
    try {
      const res = await toggleSystemModuleActive(mod.id, nextState);
      if (!res.success) {
        onToast("error", res.error || "فشل تغيير حالة الوحدة");
        return;
      }
      setModules((prev) =>
        prev.map((m) => (m.id === mod.id ? { ...m, is_active: nextState } : m))
      );
      onToast("success", `تم ${nextState ? "تفعيل" : "إيقاف"} الوحدة "${mod.name_ar}"`);
      if (onAudit) {
        await onAudit(
          "toggle_system_module",
          `${nextState ? "تفعيل" : "إيقاف"} الوحدة (${mod.module_key} - ${mod.name_ar})`
        );
      }
    } catch (err: any) {
      onToast("error", err?.message || "خطأ أثناء تغيير الحالة");
    } finally {
      setTogglingId(null);
    }
  };

  const activeCount = useMemo(() => modules.filter((m) => m.is_active).length, [modules]);
  const totalPointsPool = useMemo(
    () => modules.filter((m) => m.is_active).reduce((s, m) => s + (m.points_cost || 0), 0),
    [modules]
  );

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Header */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-white">الوحدات والنقاط (system_modules)</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              إدارة وحدات النظام وتكلفة النقاط لكل وحدة لاستخدامها في تسعير الباقات تلقائياً
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3.5 py-2 text-xs">
            <span className="text-slate-400 ml-1.5">الوحدات النشطة:</span>
            <span className="font-black text-emerald-400 font-mono">
              {activeCount}/{modules.length}
            </span>
          </div>
          <div className="bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3.5 py-2 text-xs">
            <span className="text-slate-400 ml-1.5">مجموع نقاط النشطة:</span>
            <span className="font-black text-[#C9A227] font-mono">
              {totalPointsPool.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadModules()}
            disabled={loading}
            className="min-h-[38px] px-3 bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A5F] rounded-xl text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="min-h-[38px] px-4 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة وحدة جديدة</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Search & Table */}
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 absolute right-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالكود أو اسم الوحدة..."
            className="w-full min-h-[40px] bg-[#0A192F] border border-[#1E3A5F] rounded-xl pr-10 pl-3 text-xs text-white focus:outline-none focus:border-[#C9A227]"
          />
        </div>

        <div className="border border-[#1E3A5F] rounded-xl overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#0A192F] text-[#C9A227] border-b border-[#1E3A5F]">
              <tr>
                <th className="p-3.5">المفتاح (module_key)</th>
                <th className="p-3.5">اسم الوحدة (name_ar)</th>
                <th className="p-3.5 text-center">تكلفة النقاط (points_cost)</th>
                <th className="p-3.5 text-center">الحالة (is_active)</th>
                <th className="p-3.5 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E3A5F]/50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">
                    جاري تحميل وحدات النظام...
                  </td>
                </tr>
              ) : filteredModules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">
                    لا توجد وحدات مسجلة مطابقة للبحث.
                  </td>
                </tr>
              ) : (
                filteredModules.map((mod) => (
                  <tr key={mod.id} className="hover:bg-[#0A192F]/50 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-[#C9A227]">{mod.module_key}</td>
                    <td className="p-3.5">
                      <div className="font-bold text-white">{mod.name_ar}</div>
                      {mod.name_en && (
                        <div className="text-[11px] text-slate-400 font-mono">{mod.name_en}</div>
                      )}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0A192F] border border-[#C9A227]/30 text-[#C9A227] font-black font-mono tabular-nums">
                        <Coins className="w-3.5 h-3.5" />
                        {mod.points_cost.toLocaleString()}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      {mod.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          نشط
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-bold text-[11px]">
                          موقوف
                        </span>
                      )}
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(mod)}
                          className="px-3 py-1.5 rounded-lg bg-[#0A192F] hover:bg-[#1E3A8A]/60 text-slate-200 border border-[#1E3A5F] font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-[#C9A227]" />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === mod.id}
                          onClick={() => void handleToggleActive(mod)}
                          className={`px-3 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1 border cursor-pointer disabled:opacity-50 ${
                            mod.is_active
                              ? "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30"
                              : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30"
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{mod.is_active ? "إيقاف" : "تفعيل"}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit System Module Modal */}
      <WindowModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "تعديل وحدة نظام" : "إضافة وحدة نظام جديدة"}
        subtitle="جدول system_modules"
        icon={<Layers className="w-4 h-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4" dir="rtl">
          {formError && (
            <div className="bg-rose-950/70 border border-rose-500/40 text-rose-200 px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              مفتاح الوحدة الفريد (module_key) *
            </label>
            <input
              type="text"
              value={formCode}
              onChange={(e) => setFormCode(e.target.value.toUpperCase())}
              placeholder="مثال: INVENTORY أو POS_SYSTEM"
              required
              dir="ltr"
              className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs font-mono text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              الاسم بالعربي (name_ar) *
            </label>
            <input
              type="text"
              value={formNameAr}
              onChange={(e) => setFormNameAr(e.target.value)}
              placeholder="مثال: إدارة المخزون والمستودعات"
              required
              className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              الاسم بالإنجليزية (name_en - اختياري)
            </label>
            <input
              type="text"
              value={formNameEn}
              onChange={(e) => setFormNameEn(e.target.value)}
              placeholder="Inventory Management"
              dir="ltr"
              className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              تكلفة النقاط (points_cost) *
            </label>
            <input
              type="number"
              min={0}
              step="1"
              value={formPointsCost}
              onChange={(e) => setFormPointsCost(e.target.value)}
              required
              className="w-full bg-[#0A192F] border border-[#1E3A5F] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-sm font-black font-mono text-[#C9A227] focus:outline-none"
            />
          </div>

          <label className="flex items-center justify-between gap-2 bg-[#0A192F] border border-[#1E3A5F] rounded-xl px-3.5 py-2.5 cursor-pointer">
            <span className="text-xs font-bold text-slate-200">الوحدة نشطة ومتاحة للباقات</span>
            <input
              type="checkbox"
              checked={formIsActive}
              onChange={(e) => setFormIsActive(e.target.checked)}
              className="w-4 h-4 accent-[#C9A227]"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A5F]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A5F] text-xs font-bold text-slate-300 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-50 text-[#0A192F] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? "جاري الحفظ..." : editingId ? "حفظ التعديلات" : "إضافة الوحدة"}</span>
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default ModulesPointsTab;
