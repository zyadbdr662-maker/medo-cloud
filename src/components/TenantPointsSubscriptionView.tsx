import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Crown,
  Coins,
  CheckCircle2,
  AlertCircle,
  Clock,
  Layers,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
  Sparkles,
} from "lucide-react";
import { WindowModal } from "./ui/WindowModal";
import { TenantIsolationService } from "../services/tenantIsolationService";
import {
  getActivePlans,
  getTenantBalance,
  checkSubscriptionStatus,
  subscribeToPlan,
  getTenantModulesWithStatus,
  requestPointsRecharge,
  type ActivePlanWithModules,
  type SubscriptionStatusResult,
  type TenantModuleWithStatus,
} from "../services/pointsService";

interface TenantPointsSubscriptionViewProps {
  tenantSlug?: string;
  userId?: string;
}

function resolveSlug(propSlug?: string): string {
  if (propSlug && propSlug.trim()) return propSlug.trim().toLowerCase();
  try {
    const fromSvc =
      TenantIsolationService.resolveActiveTenant() || TenantIsolationService.getActiveTenant();
    if (fromSvc && fromSvc.trim()) return fromSvc.trim().toLowerCase();
    if (typeof window !== "undefined") {
      const ls = localStorage.getItem("medo_active_tenant_slug");
      if (ls && ls.trim()) return ls.trim().toLowerCase();
    }
  } catch {
    // ignore
  }
  return "medo-tech";
}

export const TenantPointsSubscriptionView: React.FC<TenantPointsSubscriptionViewProps> = ({
  tenantSlug: propSlug,
  userId = "مدير المنشأة",
}) => {
  const navigate = useNavigate();
  const [activeSlug] = useState<string>(() => resolveSlug(propSlug));
  const [balance, setBalance] = useState<number>(0);
  const [subStatus, setSubStatus] = useState<SubscriptionStatusResult>({
    active: false,
    planId: null,
    endDate: null,
    daysLeft: 0,
  });
  const [plans, setPlans] = useState<ActivePlanWithModules[]>([]);
  const [tenantModules, setTenantModules] = useState<TenantModuleWithStatus[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [subscribingPlanId, setSubscribingPlanId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // طلب شحن نقاط WindowModal
  const [rechargeModalOpen, setRechargeModalOpen] = useState<boolean>(false);
  const [rechargeNotes, setRechargeNotes] = useState<string>("");
  const [sendingRecharge, setSendingRecharge] = useState<boolean>(false);
  const [rechargeError, setRechargeError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bal, statusRes, activePlans, modsWithStatus] = await Promise.all([
        getTenantBalance(activeSlug),
        checkSubscriptionStatus(activeSlug),
        getActivePlans(),
        getTenantModulesWithStatus(activeSlug),
      ]);

      setBalance(bal);
      setSubStatus(statusRes);
      setPlans(activePlans);
      setTenantModules(modsWithStatus);

      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(
            "medo_subscription_status",
            JSON.stringify({
              active: statusRes.active,
              planId: statusRes.planId,
              endDate: statusRes.endDate || null,
              daysLeft: statusRes.daysLeft ?? 0,
            })
          );
          window.dispatchEvent(new CustomEvent("medo:subscription_updated", { detail: statusRes }));
        } catch {
          // ignore storage errors
        }
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "تعذر تحميل بيانات الاشتراك والنقاط",
      });
    } finally {
      setLoading(false);
    }
  }, [activeSlug]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSubscribe = async (plan: ActivePlanWithModules) => {
    setFeedback(null);
    setSubscribingPlanId(plan.id);
    try {
      const res = await subscribeToPlan({
        tenantSlug: activeSlug,
        planId: plan.id,
        userId,
      });

      setBalance(res.newBalance);
      if (typeof window !== "undefined" && activeSlug) {
        try {
          localStorage.setItem("medo_last_tenant", activeSlug);
        } catch {
          // ignore storage errors
        }
      }
      setFeedback({
        type: "success",
        text: `تم تفعيل باقة "${plan.name_ar}" بنجاح لمدة ${res.daysLeft} يوماً! تم خصم ${res.pointsUsed.toLocaleString()} نقطة وتفعيل الوحدات المشمولة.`,
      });
      await loadAll();
      const planKeyLower = String(plan.plan_type || plan.id || "")
        .trim()
        .toLowerCase();
      if (planKeyLower.includes("pro_trader")) {
        navigate("/pro-trader");
      } else if (planKeyLower.includes("qat_farming")) {
        navigate("/qat-farm");
      } else if (planKeyLower.includes("civil_defense")) {
        navigate("/civil-defense");
      }
    } catch (err: any) {
      setFeedback({
        type: "error",
        text: err?.message || "فشلت عملية الترقية بالنقاط",
      });
    } finally {
      setSubscribingPlanId(null);
    }
  };

  const handleSubscribeSuite = (suiteType: string) => {
    if (suiteType === "pro_trader_suite") {
      navigate("/marketing/signup?suite=pro_trader&plan=pro_trader_suite");
    } else if (suiteType === "qat_farming_suite") {
      navigate("/marketing/signup?suite=qat_farmer&plan=qat_farming_suite");
    } else if (suiteType === "civil_defense_suite") {
      navigate("/marketing/signup?suite=civil_defense&plan=civil_defense_suite");
    }
  };

  const getSuiteMeta = (
    suiteKey: "pro_trader_suite" | "qat_farming_suite" | "civil_defense_suite",
    defaultPrice: number,
    defaultPoints: number
  ): { priceUsd: number; pointsCost: number } => {
    const matched = plans.find(
      (p) => String(p.plan_type || p.id || "").trim().toLowerCase() === suiteKey
    );
    const rawPrice = Number(matched?.price_usd);
    const rawPoints = Number(matched?.points_price);
    return {
      priceUsd: Number.isFinite(rawPrice) && rawPrice >= 0 ? rawPrice : defaultPrice,
      pointsCost: Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : defaultPoints,
    };
  };
  const proTraderMeta = getSuiteMeta("pro_trader_suite", 5, 10000);
  const qatFarmMeta = getSuiteMeta("qat_farming_suite", 5, 10000);
  const civilDefenseMeta = getSuiteMeta("civil_defense_suite", 5, 10000);

  const handleSendRechargeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRechargeError(null);
    setSendingRecharge(true);
    try {
      const res = await requestPointsRecharge({
        tenantSlug: activeSlug,
        notes: rechargeNotes.trim() || "طلب شحن رصيد نقاط من إعدادات المنشأة",
        userId,
      });
      if (!res.success) {
        setRechargeError(res.error || "تعذر إرسال الطلب");
        return;
      }
      setRechargeModalOpen(false);
      setRechargeNotes("");
      setFeedback({
        type: "success",
        text: "تم تسجيل طلب شحن النقاط وإرساله للإدارة بنجاح.",
      });
    } catch (err: any) {
      setRechargeError(err?.message || "خطأ غير متوقع أثناء إرسال الطلب");
    } finally {
      setSendingRecharge(false);
    }
  };

  // شارة الحالة بالألوان المعتمدة (#10B981 أخضر، #F59E0B أصفر، #EF4444 أحمر)
  const renderDaysBadge = () => {
    if (!subStatus.active) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40">
          <XCircle className="w-3.5 h-3.5" />
          منتهي / غير مفعّل
        </span>
      );
    }

    const days = subStatus.daysLeft ?? 0;
    if (days > 7) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40">
          <CheckCircle2 className="w-3.5 h-3.5" />
          نشط • متبقي {days} يوم
        </span>
      );
    }
    if (days >= 1) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/40">
          <Clock className="w-3.5 h-3.5" />
          ينتهي قريباً • متبقي {days} يوم
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40">
        <XCircle className="w-3.5 h-3.5" />
        منتهي
      </span>
    );
  };

  const activePlanObj = plans.find(
    (p) =>
      p.id === subStatus.planId ||
      (subStatus.planType && p.plan_type === subStatus.planType.toUpperCase())
  );

  return (
    <div className="space-y-6 text-slate-100" dir="rtl">
      {feedback && (
        <div
          className={`px-4 py-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2.5 shadow-lg ${
            feedback.type === "success"
              ? "bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]"
              : "bg-[#EF4444]/15 border-[#EF4444]/40 text-[#EF4444]"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* القسم 1 & 2: حالة الاشتراك الحالي + رصيد النقاط */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* حالة الاشتراك الحالي */}
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">حالة الاشتراك الحالي</h3>
                <p className="text-[11px] text-slate-400 font-mono">{activeSlug}</p>
              </div>
            </div>
            {renderDaysBadge()}
          </div>

          {!subStatus.active ? (
            <div className="bg-[#0A192F] border border-[#EF4444]/30 rounded-xl p-4 text-xs font-bold text-[#EF4444]">
              لم يتم تفعيل أي باقة
            </div>
          ) : (
            <div className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-400 text-[11px]">الباقة النشطة</div>
                <div className="font-black text-[#C9A227] mt-0.5">
                  {activePlanObj?.name_ar || subStatus.planType || subStatus.planId}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">تاريخ الانتهاء</div>
                <div className="font-mono font-bold text-white mt-0.5">
                  {subStatus.endDate
                    ? new Date(subStatus.endDate).toLocaleDateString("ar-EG")
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-400 text-[11px]">الأيام المتبقية</div>
                <div className="font-mono font-black text-[#10B981] mt-0.5">
                  {subStatus.daysLeft ?? 0} يوم
                </div>
              </div>
            </div>
          )}
        </div>

        {/* رصيد النقاط */}
        <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 shadow-lg flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
                <Coins className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">رصيد النقاط الحالي</h3>
                <p className="text-[11px] text-slate-400">يُستخدم لتفعيل وتجديد الباقات والوحدات</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="min-h-[36px] px-3 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A] text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C9A227] ${loading ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </button>
          </div>

          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-slate-400">الرصيد المتاح للمنشأة</div>
              <div className="text-2xl font-black font-mono text-[#C9A227] tabular-nums mt-0.5">
                {balance.toLocaleString()} <span className="text-xs font-bold">نقطة</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setRechargeError(null);
                setRechargeModalOpen(true);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/60 text-[#C9A227] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>طلب شحن نقاط</span>
            </button>
          </div>
        </div>
      </div>

      {/* ✨ الباقات المتخصصة */}
      <div className="mb-8" dir="rtl">
        <h3 className="text-2xl font-bold text-[#C9A227] mb-4 text-right">
          ✨ الباقات المتخصصة
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* بطاقة التاجر المحترف */}
          <div className="rounded-2xl border-2 border-[#C9A227] bg-[#112240] p-6 mb-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="text-4xl" aria-hidden="true">🏪</div>
                <div className="text-right">
                  <h4 className="text-xl font-bold text-white">
                    نظام التاجر المحترف
                  </h4>
                  <p className="text-sm text-gray-400">
                    Pro Trader Suite
                  </p>
                </div>
              </div>
              <p className="text-right text-gray-300 mb-4 leading-relaxed">
                نظام متكامل لإدارة المتاجر: مبيعات، مشتريات،
                مخزون، عملاء، موردين، صندوق، تقارير،
                نسخ احتياطي BADR
              </p>
              <div className="flex items-center justify-between mb-4">
                <span className="text-2xl font-bold text-[#C9A227]">
                  ${proTraderMeta.priceUsd}<span className="text-sm">/شهر</span>
                </span>
                <span className="bg-amber-500/15 text-[#C9A227] text-xs px-2.5 py-1 rounded font-mono">
                  {proTraderMeta.pointsCost.toLocaleString()} نقطة
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSubscribeSuite("pro_trader_suite")}
              className="w-full py-3 rounded-xl bg-[#C9A227] hover:bg-yellow-500 text-[#0A192F] font-bold transition-colors cursor-pointer"
            >
              الترقية — التاجر المحترف
            </button>
          </div>

          {/* بطاقة مزارع القات */}
          <div className="rounded-2xl border-2 border-green-500 bg-[#112240] p-6 mb-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="text-4xl" aria-hidden="true">🌿</div>
                <div className="text-right">
                  <h4 className="text-xl font-bold text-white">
                    نظام مزارع القات
                  </h4>
                  <p className="text-sm text-gray-400">
                    Qat Farming Suite
                  </p>
                </div>
              </div>
              <p className="text-right text-gray-300 mb-4 leading-relaxed">
                نظام متكامل لمزارعي القات: دورات، مياه، مدخلات،
                ديون، عمال وأجور، مبيعات، مجتمع مزارعين،
                10 تقارير + CSV
              </p>
              <div className="flex items-center justify-between mb-4">
                <span className="text-2xl font-bold text-[#C9A227]">
                  ${qatFarmMeta.priceUsd}<span className="text-sm">/شهر</span>
                </span>
                <span className="bg-green-500/20 text-green-400 text-xs px-2.5 py-1 rounded font-mono">
                  {qatFarmMeta.pointsCost.toLocaleString()} نقطة
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSubscribeSuite("qat_farming_suite")}
              className="w-full py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white font-bold transition-colors cursor-pointer"
            >
              الترقية — مزارع القات
            </button>
          </div>

          {/* بطاقة الإنذار المدني */}
          <div className="rounded-2xl border-2 border-rose-500 bg-[#112240] p-6 mb-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="text-4xl" aria-hidden="true">🛡️</div>
                <div className="text-right">
                  <h4 className="text-xl font-bold text-white">
                    نظام الإنذار المدني
                  </h4>
                  <p className="text-sm text-gray-400">
                    Civil Defense Suite
                  </p>
                </div>
              </div>
              <p className="text-right text-gray-300 mb-4 leading-relaxed">
                غرفة عمليات مستقلة للطوارئ، بلاغات GPS،
                طابور Offline، تنبيه صوتي، وإدارة المنشآت الحيوية
              </p>
              <div className="flex items-center justify-between mb-4">
                <span className="text-2xl font-bold text-[#C9A227]">
                  ${civilDefenseMeta.priceUsd}<span className="text-sm">/شهر</span>
                </span>
                <span className="bg-rose-500/20 text-rose-300 text-xs px-2.5 py-1 rounded font-mono">
                  {civilDefenseMeta.pointsCost.toLocaleString()} نقطة
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSubscribeSuite("civil_defense_suite")}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-colors cursor-pointer"
            >
              الترقية — الإنذار المدني
            </button>
          </div>
        </div>
      </div>

      {/* القسم 3: الباقات المتاحة (Grid) */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C9A227]" />
              <span>الباقات المتاحة للترقية بالنقاط</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              اختر الباقة المناسبة وسيتم خصم النقاط وتفعيل كافة وحداتها تلقائياً
            </p>
          </div>
        </div>

        {loading && plans.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">جاري تحميل الباقات المتاحة...</div>
        ) : plans.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            لا توجد باقات نشطة في جدول plan_configurations حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {plans.map((plan) => {
              const isCurrentActive =
                subStatus.active &&
                (subStatus.planId === plan.id ||
                  (subStatus.planType && subStatus.planType.toUpperCase() === plan.plan_type));
              const isBusy = subscribingPlanId === plan.id;

              return (
                <div
                  key={plan.id}
                  className={`bg-[#0A192F] border rounded-2xl p-5 flex flex-col justify-between space-y-4 transition ${
                    isCurrentActive
                      ? "border-[#10B981] ring-1 ring-[#10B981]/30"
                      : "border-[#1E3A8A]/70 hover:border-[#C9A227]/60"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-black text-white">{plan.name_ar}</h4>
                        <span className="text-[10px] font-mono text-slate-400">
                          {plan.plan_type} • {plan.billing_cycle}
                        </span>
                      </div>
                      {isCurrentActive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40">
                          باقتك الحالية
                        </span>
                      )}
                    </div>

                    <div className="flex items-center flex-wrap gap-2">
                      <span className="px-3 py-1 rounded-xl bg-[#112240] border border-[#C9A227]/50 text-[#C9A227] font-black font-mono text-sm">
                        {plan.points_price.toLocaleString()} نقطة
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-[#112240] border border-[#1E3A8A] text-slate-300 font-mono text-xs">
                        ${plan.price_usd}
                      </span>
                      {plan.discount_percent > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#10B981]/15 text-[#10B981] text-[10px] font-bold">
                          خصم {plan.discount_percent}%
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5 pt-2 border-t border-[#1E3A8A]/50">
                      <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>الوحدات المشمولة ({plan.modules.length}):</span>
                      </div>
                      {plan.modules.length === 0 ? (
                        <p className="text-[11px] text-slate-500">لا توجد وحدات مربوطة بهذه الباقة بعد.</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {plan.modules.map((m) => (
                            <span
                              key={m.id}
                              className="px-2 py-0.5 rounded-lg bg-[#112240] border border-[#1E3A8A]/60 text-[11px] text-slate-200"
                            >
                              {m.name_ar}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(subscribingPlanId)}
                    onClick={() => void handleSubscribe(plan)}
                    className="w-full min-h-[42px] rounded-xl bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 disabled:opacity-50 font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-md"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isBusy ? "جاري التفعيل..." : "الترقية بالنقاط"}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* حالة الوحدات الحالية للمنشأة (tenant_modules) */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-2xl p-5 shadow-lg space-y-3">
        <h4 className="text-sm font-black text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#C9A227]" />
          <span>حالة الوحدات للمنشأة ({tenantModules.filter((m) => m.enabled).length} مفعّلة / {tenantModules.length})</span>
        </h4>
        {tenantModules.length === 0 ? (
          <p className="text-xs text-slate-400">لا توجد وحدات مسجلة في system_modules.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {tenantModules.map((mod) => (
              <div
                key={mod.module_id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                  mod.enabled
                    ? "bg-[#0A192F] border-[#10B981]/50 text-white"
                    : "bg-[#0A192F]/50 border-[#1E3A8A]/40 text-slate-400"
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{mod.name_ar}</div>
                  <div className="text-[10px] font-mono text-slate-400">{mod.module_key}</div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    mod.enabled
                      ? "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40"
                      : "bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40"
                  }`}
                >
                  {mod.enabled ? "مفعّلة" : "معطّلة"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal: طلب شحن نقاط */}
      <WindowModal
        isOpen={rechargeModalOpen}
        onClose={() => setRechargeModalOpen(false)}
        title="طلب شحن نقاط"
        subtitle={`المنشأة: ${activeSlug}`}
        icon={<Coins className="w-4 h-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSendRechargeRequest} className="space-y-4" dir="rtl">
          <div className="bg-[#0A192F] border border-[#C9A227]/40 rounded-xl p-3.5 text-xs font-bold text-[#C9A227] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>تواصل مع الإدارة لشحن النقاط</span>
          </div>

          {rechargeError && (
            <div className="bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] rounded-xl p-3 text-xs font-bold">
              {rechargeError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              تفاصيل الطلب / رقم الحوالة أو عدد النقاط المطلوب (اختياري)
            </label>
            <textarea
              rows={3}
              value={rechargeNotes}
              onChange={(e) => setRechargeNotes(e.target.value)}
              placeholder="مثال: نرغب بشحن 2000 نقطة للاشتراك في الباقة الاحترافية..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-[#C9A227] rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1E3A8A]/50">
            <button
              type="button"
              onClick={() => setRechargeModalOpen(false)}
              className="px-4 py-2 rounded-xl bg-[#0A192F] border border-[#1E3A8A] text-xs font-bold text-slate-300 cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="submit"
              disabled={sendingRecharge}
              className="px-5 py-2 rounded-xl bg-[#C9A227] text-[#0A192F] hover:bg-yellow-500 disabled:opacity-50 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{sendingRecharge ? "جاري الإرسال..." : "إرسال طلب الشحن"}</span>
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default TenantPointsSubscriptionView;
