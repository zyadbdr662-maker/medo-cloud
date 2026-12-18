import React, { useState, useEffect, useCallback } from "react";
import { BackButton } from "./common/BackButton";
import { WindowModal } from "./ui/WindowModal";
import { supabase } from "../lib/supabaseClient";
import { TenantIsolationService } from "../services/tenantIsolationService";
import {
  ShoppingBag,
  Store,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  Globe,
  Sparkles,
  ShieldCheck,
  CreditCard,
  DollarSign,
} from "lucide-react";

interface ECommerceViewProps {
  currentUser?: any;
  companyName?: string;
}

export const ECommerceView: React.FC<ECommerceViewProps> = ({
  currentUser,
  companyName,
}) => {
  const [activeSlug, setActiveSlug] = useState<string>(() => {
    return (
      TenantIsolationService.resolveActiveTenant() ||
      (typeof window !== "undefined" ? localStorage.getItem("medo_active_tenant_slug") : "") ||
      "medo-tech"
    ).trim().toLowerCase();
  });

  const [tenantName, setTenantName] = useState<string>(companyName || "المنشأة المعتمدة");
  const [requestStatus, setRequestStatus] = useState<"NONE" | "PENDING" | "APPROVED" | "REJECTED">("NONE");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const fetchStoreStatus = useCallback(async () => {
    try {
      const slug = activeSlug;
      if (!slug) return;

      const { data, error } = await supabase
        .from("store_publish_requests")
        .select("*")
        .eq("tenant_slug", slug)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        setToastMsg({
          text: `تعذر التحقق من حالة المتجر: ${error.message}`,
          type: "error",
        });
        return;
      }

      if (data) {
        const statusUpper = String(data.status || "").trim().toUpperCase();
        if (statusUpper === "PENDING") {
          setRequestStatus("PENDING");
        } else if (statusUpper === "APPROVED" || statusUpper === "ACTIVE") {
          setRequestStatus("APPROVED");
        } else if (statusUpper === "REJECTED") {
          setRequestStatus("REJECTED");
        } else {
          setRequestStatus("NONE");
        }
      } else {
        setRequestStatus("NONE");
      }
    } catch (err: any) {
      setToastMsg({
        text: err?.message || "حدث خطأ أثناء تحميل حالة المتجر الإلكتروني.",
        type: "error",
      });
    }
  }, [activeSlug]);

  useEffect(() => {
    void fetchStoreStatus();
  }, [fetchStoreStatus]);

  const handleRequestPublish = async () => {
    setIsSubmitting(true);
    setToastMsg(null);
    try {
      const payload = {
        tenant_slug: activeSlug,
        tenant_name: tenantName || activeSlug,
        status: "pending",
        amount_usd: 10,
        created_at: new Date().toISOString(),
        created_by: currentUser?.name || currentUser?.email || "مدير المنشأة",
      };

      const { error } = await supabase.from("store_publish_requests").insert([payload]);
      if (error) throw error;

      setRequestStatus("PENDING");
      setIsModalOpen(false);
      setToastMsg({ text: "✅ تم إرسال طلبك بنجاح، بانتظار موافقة الإدارة", type: "success" });
      setTimeout(() => setToastMsg(null), 5000);
    } catch (err: any) {
      setToastMsg({ text: err.message || "حدث خطأ أثناء إرسال الطلب، يرجى المحاولة لاحقاً", type: "error" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#0A192F] text-slate-100 p-4 md:p-6 space-y-6 animate-in fade-in" dir="rtl">
      {/* Top Header */}
      <div className="bg-[#112240] border border-[#1E3A8A]/60 p-6 rounded-2xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shadow-inner">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">المتجر الإلكتروني وبوابة النشر (E-Commerce Store)</h1>
            <p className="text-xs text-slate-400 mt-1">عرض متجرك لعملاء الإنترنت، وتلقي الطلبات السحابية مباشرة مع نظام المبيعات</p>
          </div>
        </div>
        <BackButton variant="close" />
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div className={`p-4 rounded-2xl border text-xs font-bold text-center animate-fadeIn ${
          toastMsg.type === "success" ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-200" : "bg-rose-500/15 border-rose-500/40 text-rose-200"
        }`}>
          {toastMsg.text}
        </div>
      )}

      {/* Store Status Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="md:col-span-2 bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[#1E3A8A]/50 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">حالة متجر المنشأة ({tenantName})</h3>
                <p className="text-xs text-slate-400 font-mono">Tenant Slug: {activeSlug}</p>
              </div>
            </div>

            <div>
              {requestStatus === "NONE" || requestStatus === "REJECTED" ? (
                <span className="px-3 py-1 rounded-full bg-slate-700/50 text-slate-300 border border-slate-600 text-xs font-bold inline-flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-slate-400" />
                  <span>غير منشور</span>
                </span>
              ) : requestStatus === "PENDING" ? (
                <span className="px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-xs font-bold inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                  <span>قيد المراجعة</span>
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-bold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>نشط ومتاح أونلاين</span>
                </span>
              )}
            </div>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <p className="leading-relaxed">
              يمنحك المتجر الإلكتروني واجهة متطورة لعرض أصناف مستودعك، استقبال طلبات الشراء من العملاء عبر رابط مخصص، وتكامل تلقائي مع فواتير المبيعات ونقاط البيع (POS).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#C9A227]" />
                <span>ربط آمن ومشفر مع السحابة</span>
              </div>
              <div className="p-3 bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                <span>دعم بوابات الدفع الإلكتروني</span>
              </div>
            </div>
          </div>

          {requestStatus === "NONE" || requestStatus === "REJECTED" ? (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="px-6 py-3 bg-gradient-to-r from-[#C9A227] to-amber-600 hover:from-[#b59020] hover:to-amber-700 text-[#0A192F] font-black rounded-xl text-xs flex items-center gap-2 shadow-lg transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>طلب نشر المتجر (10$ / شهر)</span>
              </button>
            </div>
          ) : requestStatus === "PENDING" ? (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs font-bold flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>طلبك قيد المراجعة الإدارية. سيتم تفعيل المتجر فور اعتماد الاشتراك الشهري.</span>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>متجرك نشط حالياً ويعمل بكفاءة عالية!</span>
              </div>
              <a
                href={`/store?tenant=${activeSlug}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-500 text-[#0A192F] font-black text-xs hover:bg-emerald-400 transition-colors"
              >
                معاينة المتجر ↗
              </a>
            </div>
          )}
        </div>

        {/* Pricing & Subscription Info Sidebar */}
        <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-6 shadow-xl space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#C9A227]/15 border border-[#C9A227]/30 flex items-center justify-center text-[#C9A227]">
              <DollarSign className="w-5 h-5" />
            </div>
            <h4 className="font-bold text-white text-base">تكلفة الخدمة</h4>
            <div className="text-2xl font-black text-[#C9A227] font-mono">
              $10 <span className="text-xs font-normal text-slate-400">/ شهرياً</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              شامل استضافة المتجر، الدعم الفني، وربط المخزون الفوري بطلبات العملاء على مدار الساعة.
            </p>
          </div>

          <div className="p-3 bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>حالة الاشتراك:</span>
              <span className="font-bold text-white">
                {requestStatus === "APPROVED" ? "نشط" : "غير مدفوع"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>دورة الفوترة:</span>
              <span className="font-bold text-white">شهري</span>
            </div>
          </div>
        </div>
      </div>

      {/* Publish Request WindowModal */}
      <WindowModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="تأكيد طلب نشر المتجر الإلكتروني"
        subtitle="اشتراك سحابي بقيمة 10 دولار شهرياً"
      >
        <div className="space-y-4" dir="rtl">
          <div className="p-4 bg-[#0A192F] border border-[#1E3A8A] rounded-2xl space-y-3 text-xs text-slate-300">
            <div className="flex items-center gap-2.5 text-[#C9A227] font-bold">
              <Sparkles className="w-4 h-4" />
              <span>مزايا النشر أونلاين</span>
            </div>
            <p className="leading-relaxed">
              نشر متجرك يتيح لعملائك تصفح أصناف المستودع والطلب أونلاين. الاشتراك بقيمة <strong>10 دولار شهرياً</strong> يتم جدولته وتفعيله بعد مراجعة الإدارة.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleRequestPublish}
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] rounded-xl text-xs font-black shadow-lg cursor-pointer disabled:opacity-50 flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? "جاري الإرسال..." : "تأكيد الطلب ($10 / شهر)"}</span>
            </button>
          </div>
        </div>
      </WindowModal>
    </div>
  );
};

export default ECommerceView;
