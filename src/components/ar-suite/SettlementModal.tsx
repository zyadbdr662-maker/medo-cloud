import React, { useState, useRef } from "react";
import { X, CheckCircle2, AlertTriangle, Loader2, WifiOff, Scale } from "lucide-react";
import { submitArRecoverySettlement } from "../../services/customersArSuiteService";
import {
  ArCurrency,
  ArSettlementType,
  BarterAssetType,
  CustomerArRecord,
} from "./types";

export interface SettlementModalProps {
  isOpen: boolean;
  onClose: () => void;
  customer: CustomerArRecord | null;
  activeSlug: string;
  branchId: string | null;
  onSettled: (info: { queuedOffline: boolean; message: string }) => void;
}

const fmt = (n: number) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const SettlementModal: React.FC<SettlementModalProps> = ({
  isOpen,
  onClose,
  customer,
  activeSlug,
  branchId,
  onSettled,
}) => {
  const submittingRef = useRef(false);
  const [settlementType, setSettlementType] = useState<ArSettlementType>("CASH_PAYMENT");
  const [amount, setAmount] = useState<string>("");
  const [discountPercent, setDiscountPercent] = useState<string>("0");
  const [currency, setCurrency] = useState<ArCurrency>("YER");
  const [exchangeRate, setExchangeRate] = useState<string>("1");
  const [barterAssetType, setBarterAssetType] = useState<BarterAssetType>("VEHICLE");
  const [barterDescription, setBarterDescription] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen || !customer) return null;

  const numAmount = Number(amount || 0);
  const numRate = Number(exchangeRate || 1);
  const numDiscount = Number(discountPercent || 0);
  const yerEquivalent = Number.isFinite(numAmount * numRate) ? numAmount * numRate : 0;
  const discountYer =
    settlementType === "CASH_PAYMENT" && numDiscount > 0
      ? Number(((yerEquivalent * numDiscount) / 100).toFixed(2))
      : 0;

  const handleCurrencyChange = (next: ArCurrency) => {
    setCurrency(next);
    if (next === "YER") setExchangeRate("1");
    else if (next === "SAR") setExchangeRate("140");
    else if (next === "USD") setExchangeRate("535");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || isSubmitting) return;
    setErrorMsg(null);

    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setErrorMsg("مرفوض: لا يُسمح بقيم سالبة أو صفرية في التسوية.");
      return;
    }
    if (!Number.isFinite(numDiscount) || numDiscount < 0 || numDiscount > 15) {
      setErrorMsg("مرفوض: نسبة خصم التسوية يجب أن تكون بين 0% و15% فقط.");
      return;
    }
    if (!Number.isFinite(numRate) || numRate <= 0) {
      setErrorMsg("مرفوض: سعر الصرف يجب أن يكون أكبر من الصفر.");
      return;
    }
    if (settlementType === "BARTER" && !barterDescription.trim()) {
      setErrorMsg("يرجى إدخال وصف الأصل العيني للمقايضة.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const res = await submitArRecoverySettlement({
        activeSlug,
        branchId,
        customerId: customer.id,
        settlementType,
        amount: numAmount,
        discountPercent: numDiscount,
        currency,
        exchangeRate: numRate,
        barterAssetType: settlementType === "BARTER" ? barterAssetType : null,
        barterDescription: settlementType === "BARTER" ? barterDescription.trim() : null,
        notes: notes.trim(),
      });

      if (res.error) {
        setErrorMsg(res.error);
        return;
      }

      onSettled({
        queuedOffline: res.queuedOffline,
        message: res.queuedOffline
          ? `تم حفظ تسوية (${customer.name_ar}) محلياً دون إنترنت في انتظار المزامنة.`
          : `تم ترحيل تسوية (${customer.name_ar}) ذرياً بنجاح عبر post_ar_recovery_settlement.`,
      });
      setAmount("");
      setDiscountPercent("0");
      setBarterDescription("");
      setNotes("");
      onClose();
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[99998] bg-[#0A192F]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 font-['Cairo','Tajawal',sans-serif]"
      dir="rtl"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-[#112240] border border-[#C9A227]/60 rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 bg-[#0A192F] border-b border-[#1E3A8A]/60">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#C9A227]" />
              ترحيل تسوية ذرية — {customer.name_ar}
            </h2>
            <p className="text-[11px] text-slate-300 font-mono mt-0.5">
              {customer.customer_code} · الرصيد الحالي: {fmt(customer.current_balance)} YER
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:bg-[#1E3A8A]/40 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {typeof navigator !== "undefined" && !navigator.onLine && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-200 flex items-center gap-2 font-bold">
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              لا يوجد اتصال بالإنترنت: سيتم حفظ العملية في IndexedDB ومزامنتها تلقائياً لاحقاً.
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/50 text-rose-200 font-bold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-200 mb-1.5">نوع التسوية المحاسبية</label>
            <select
              value={settlementType}
              onChange={(e) => setSettlementType(e.target.value as ArSettlementType)}
              className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white focus:outline-none focus:border-[#C9A227]"
            >
              <option value="CASH_PAYMENT">سداد نقدي (مدين 1110 / دائن 1120)</option>
              <option value="SETTLEMENT_DISCOUNT">خصم تسوية مستقل (0–15%)</option>
              <option value="BARTER">مقايضة عينية بالقيمة العادلة</option>
              <option value="DOUBTFUL_DEBT">تصنيف دين مشكوك فيه (1125 / 1120)</option>
              <option value="WRITE_OFF">إعدام دين (5290 / 1120)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-200 mb-1">العملة</label>
              <select
                value={currency}
                onChange={(e) => handleCurrencyChange(e.target.value as ArCurrency)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white focus:outline-none focus:border-[#C9A227]"
              >
                <option value="YER">YER</option>
                <option value="SAR">SAR</option>
                <option value="USD">USD</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-200 mb-1">المبلغ / القيمة العادلة</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-200 mb-1">سعر الصرف إلى YER</label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                required
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          </div>

          {(settlementType === "CASH_PAYMENT" || settlementType === "SETTLEMENT_DISCOUNT") && (
            <div>
              <label className="block font-bold text-slate-200 mb-1">
                نسبة خصم التسوية (الحد الأقصى الصارم 15%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="15"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white font-mono focus:outline-none focus:border-[#C9A227]"
              />
            </div>
          )}

          {settlementType === "BARTER" && (
            <div className="space-y-3 p-3 rounded-xl bg-[#0A192F] border border-purple-500/40">
              <div>
                <label className="block font-bold text-purple-200 mb-1">نوع الأصل العيني</label>
                <select
                  value={barterAssetType}
                  onChange={(e) => setBarterAssetType(e.target.value as BarterAssetType)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white focus:outline-none focus:border-[#C9A227]"
                >
                  <option value="VEHICLE">مركبة</option>
                  <option value="REAL_ESTATE_SHARE">حصة عقارية</option>
                  <option value="CROP">محصول زراعي</option>
                  <option value="INVENTORY_RETURN">مرتجع مخزون</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-purple-200 mb-1">وصف وتفاصيل الأصل</label>
                <input
                  type="text"
                  required
                  value={barterDescription}
                  onChange={(e) => setBarterDescription(e.target.value)}
                  placeholder="مثال: سيارة هايلوكس 2018 أو كمية بن خولاني..."
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#112240] border border-[#1E3A8A] text-white focus:outline-none focus:border-[#C9A227]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-200 mb-1">ملاحظات القيد وسند التسوية</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="رقم السند أو تفاصيل الاتفاق..."
              className="w-full p-3 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-white focus:outline-none focus:border-[#C9A227]"
            />
          </div>

          <div className="p-3 rounded-xl bg-[#0A192F] border border-[#C9A227]/40 space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-300">المعادل بالريال اليمني (YER):</span>
              <span className="font-mono font-black text-emerald-400 tabular-nums">
                {fmt(yerEquivalent)} YER
              </span>
            </div>
            {discountYer > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-300">خصم التسوية ({numDiscount}%):</span>
                <span className="font-mono font-bold text-[#C9A227] tabular-nums">
                  {fmt(discountYer)} YER
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg bg-[#0A192F] border border-[#1E3A8A] text-slate-200 font-bold hover:text-white cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[40px] px-5 rounded-lg bg-[#C9A227] hover:bg-[#b59020] disabled:opacity-60 text-[#0A192F] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              {isSubmitting ? "جاري الترحيل الذري..." : "اعتماد وترحيل التسوية"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
