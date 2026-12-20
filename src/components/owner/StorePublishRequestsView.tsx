import React, { useState, useEffect, useCallback } from "react";
import { BackButton } from "../common/BackButton";
import { WindowModal } from "../ui/WindowModal";
import { supabase } from "../../lib/supabaseClient";
import {
  ShieldCheck,
  Store,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  Building2,
  Calendar,
  AlertTriangle,
} from "lucide-react";

interface StorePublishRequest {
  id: string | number;
  tenant_slug: string;
  tenant_name?: string;
  status: string;
  amount_usd?: number;
  created_at?: string;
  request_date?: string;
  rejection_reason?: string;
}

export const StorePublishRequestsView: React.FC = () => {
  const [requests, setRequests] = useState<StorePublishRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Reject Modal State
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedReqId, setSelectedReqId] = useState<string | number | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);

  const fetchPendingRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("store_publish_requests")
        .select("*")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setRequests(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setRequests([]);
      setToastMsg({
        text: err?.message || "تعذر تحميل طلبات نشر المتاجر المعلقة، يرجى المحاولة مجدداً.",
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPendingRequests();
  }, [fetchPendingRequests]);

  const handleApprove = async (id: string | number) => {
    setToastMsg(null);
    try {
      const { error } = await supabase
        .from("store_publish_requests")
        .update({ status: "approved" })
        .eq("id", id);

      if (error) throw error;

      setRequests((prev) => prev.filter((r) => r.id !== id));
      setToastMsg({ text: "✅ تم اعتماد النشر بنجاح وتفعيل المتجر", type: "success" });
      setTimeout(() => setToastMsg(null), 4000);
    } catch (err: any) {
      setToastMsg({ text: err.message || "فشل اعتماد الطلب", type: "error" });
    }
  };

  const handleOpenRejectModal = (id: string | number) => {
    setSelectedReqId(id);
    setRejectionReason("");
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqId) return;
    setIsRejecting(true);
    setToastMsg(null);

    try {
      const { error } = await supabase
        .from("store_publish_requests")
        .update({
          status: "rejected",
          rejection_reason: rejectionReason.trim() || "لم يتم توضيح السبب",
        })
        .eq("id", selectedReqId);

      if (error) throw error;

      setRequests((prev) => prev.filter((r) => r.id !== selectedReqId));
      setRejectModalOpen(false);
      setSelectedReqId(null);
      setRejectionReason("");
      setToastMsg({ text: "تم رفض الطلب بنجاح", type: "success" });
      setTimeout(() => setToastMsg(null), 4000);
    } catch (err: any) {
      setToastMsg({ text: err.message || "فشل رفض الطلب", type: "error" });
    } finally {
      setIsRejecting(false);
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
            <h1 className="text-xl md:text-2xl font-black text-white">لوحة المالك — طلبات نشر المتاجر</h1>
            <p className="text-xs text-slate-400 mt-1">مراجعة واعتماس أو رفض طلبات اشتراك المتاجر الإلكترونية للمنشآت ($10 / شهرياً)</p>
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

      {/* Requests Content */}
      <div className="bg-[#112240] border border-[#1E3A8A]/70 rounded-2xl p-6 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-4">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#C9A227]" />
            <span>الطلبات المعلقة ({requests.length})</span>
          </h3>
          <button
            type="button"
            onClick={() => void fetchPendingRequests()}
            className="px-3 py-1.5 rounded-xl bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-200 border border-[#1E3A8A] text-xs font-bold transition-colors cursor-pointer"
          >
            تحديث القائمة
          </button>
        </div>

        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-8 h-8 rounded-full border-2 border-[#C9A227] border-t-transparent animate-spin mb-3" />
            <p className="text-xs text-slate-400">جاري تحميل طلبات النشر...</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#0A192F] border border-[#1E3A8A] flex items-center justify-center text-slate-500">
              <Store className="w-7 h-7" />
            </div>
            <h4 className="font-bold text-white text-sm">لا توجد طلبات نشر جديدة حالياً</h4>
            <p className="text-xs text-slate-400">ستظهر هنا أي طلبات جديدة يتم إرسالها من لوحات تحكم المنشآت.</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#1E3A8A] rounded-2xl bg-[#0A192F]">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-[#1E3A8A] bg-[#112240] text-slate-300 text-xs">
                  <th className="p-3.5">اسم المنشأة</th>
                  <th className="p-3.5">معرف المنشأة (Slug)</th>
                  <th className="p-3.5">التاريخ والوقت</th>
                  <th className="p-3.5">المبلغ</th>
                  <th className="p-3.5 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E3A8A]/50 text-xs">
                {requests.map((req) => (
                  <tr key={req.id} className="hover:bg-[#1E3A8A]/25 transition-colors">
                    <td className="p-3.5 font-bold text-white flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#C9A227] shrink-0" />
                      <span>{req.tenant_name || req.tenant_slug}</span>
                    </td>
                    <td className="p-3.5 font-mono text-slate-400">{req.tenant_slug}</td>
                    <td className="p-3.5 font-mono text-slate-300">
                      {req.request_date || req.created_at ? new Date(req.request_date || req.created_at!).toLocaleString("ar-EG") : "-"}
                    </td>
                    <td className="p-3.5 font-mono font-bold text-[#C9A227]">
                      ${req.amount_usd || 10} / شهرياً
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleApprove(req.id)}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black shadow transition-all cursor-pointer flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>اعتماد</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenRejectModal(req.id)}
                          className="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black shadow transition-all cursor-pointer flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>رفض</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reject Reason WindowModal */}
      <WindowModal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="سبب رفض طلب النشر"
        subtitle="يرجى كتابة السبب لتوضيحه للمنشأة"
      >
        <form onSubmit={handleConfirmReject} className="space-y-4" dir="rtl">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-300 block">سبب الرفض *</label>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              required
              rows={4}
              placeholder="مثال: عدم اكتمال البيانات البنكية أو عدم سداد الرسوم..."
              className="w-full px-3.5 py-2.5 bg-[#0A192F] border border-[#1E3A8A] rounded-xl text-xs text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#1E3A8A]">
            <button
              type="button"
              onClick={() => setRejectModalOpen(false)}
              className="px-4 py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/50 text-slate-300 rounded-xl text-xs font-bold border border-[#1E3A8A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isRejecting}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black shadow-lg cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>{isRejecting ? "جاري الإرسال..." : "تأكيد الرفض"}</span>
            </button>
          </div>
        </form>
      </WindowModal>
    </div>
  );
};

export default StorePublishRequestsView;
