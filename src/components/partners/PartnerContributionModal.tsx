import React, { useState } from "react";
import {
  X,
  Coins,
  Calendar,
  Building,
  CreditCard,
  FileCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Partner, PartnerContribution, Account } from "../../types/erp";
import { soundService } from "../../services/notificationSoundService";

interface PartnerContributionModalProps {
  isOpen: boolean;
  onClose: () => void;
  partners: Partner[];
  accounts: Account[];
  preSelectedPartnerId?: string;
  onSaveContribution: (
    contribution: Omit<PartnerContribution, "id">,
    createJournalEntry: boolean
  ) => void;
}

export const PartnerContributionModal: React.FC<PartnerContributionModalProps> = ({
  isOpen,
  onClose,
  partners,
  accounts,
  preSelectedPartnerId,
  onSaveContribution,
}) => {
  const [partnerId, setPartnerId] = useState(preSelectedPartnerId || partners[0]?.id || "");
  const [contributionType, setContributionType] = useState<string>("CASH");
  const [amount, setAmount] = useState<number>(1000000);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [description, setDescription] = useState("");
  const [referenceAccount, setReferenceAccount] = useState("110101"); // صندوق المركز الرئيسي
  const [autoPostJournal, setAutoPostJournal] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const selectedPartner = partners.find((p) => p.id === partnerId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerId) {
      setErrorMsg("يرجى اختيار الشريك");
      return;
    }
    if (amount <= 0) {
      setErrorMsg("يرجى إدخال مبلغ مساهمة صحيح أكبر من الصفر");
      return;
    }

    const desc = description.trim() || `مساهمة رأس مال جديدة - ${selectedPartner?.name} (${contributionType === "CASH" ? "نقداً" : contributionType === "IN_KIND" ? "عينية/أصول" : "أخرى"})`;

    onSaveContribution(
      {
        partnerId,
        partnerName: selectedPartner?.name || "شريك",
        contributionType,
        amount,
        date,
        description: desc,
        status: "PAID",
        referenceAccount,
      } as any,
      autoPostJournal
    );

    soundService.playSound("ROYAL_BANK_CHIME");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="bg-[#112240] border border-[#1E3A8A] rounded-2xl w-full max-w-lg shadow-2xl flex flex-col my-8 max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-[#1E3A8A] flex items-center justify-between bg-[#0A192F] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Coins className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                تسجيل مساهمة / زيادة رأس مال
              </h2>
              <p className="text-xs text-slate-400">
                إيداع حصة نقدية أو عينية للشريك وتوثيق القيد المحاسبي
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-[#1E3A8A] rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body (Scrollable) */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Partner Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              الشريك المعني *
            </label>
            <select
              value={partnerId}
              onChange={(e) => setPartnerId(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none transition-colors"
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (الحصة: {p.sharePercentage}% - رأس المال: {p.capitalAmount?.toLocaleString()} ريال)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Contribution Type */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                نوع المساهمة *
              </label>
              <select
                value={contributionType}
                onChange={(e) => setContributionType(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none transition-colors"
              >
                <option value="CASH">نقدية (صندوق / بنك)</option>
                <option value="IN_KIND">عينية (أصول ومعدات)</option>
                <option value="INTELLECTUAL">معنوية / فكرية / براءة اختراع</option>
                <option value="REAL_ESTATE">عقارية (مباني وأراضي)</option>
                <option value="SHARES">أسهم وسندات</option>
              </select>
            </div>

            {/* Date */}
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                تاريخ المساهمة *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              قيمة المساهمة (ريال يمني) *
            </label>
            <input
              type="number"
              min="1000"
              step="1000"
              required
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none transition-colors font-mono font-bold"
            />
          </div>

          {/* Receiving Account */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              الحساب المالي المستلم (المدين) *
            </label>
            <select
              value={referenceAccount}
              onChange={(e) => setReferenceAccount(e.target.value)}
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none transition-colors"
            >
              <option value="110101">110101 - الصندوق الرئيسي / الخزينة العامة</option>
              <option value="110201">110201 - بنك الكريمي الإسلامي</option>
              <option value="110202">110202 - بنك التضامن الإسلامي</option>
              <option value="120101">120101 - أصول ثابتة (مباني ومعدات عينية)</option>
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              البيان والتوثيق
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثال: توريد دفعة نقدية لزيادة حصة رأس المال التأسيسي"
              className="w-full bg-[#0A192F] border border-[#1E3A8A] focus:border-emerald-500 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none transition-colors"
            />
          </div>

          {/* Auto Journal Entry Toggle */}
          <div className="p-3 bg-emerald-950/20 border border-emerald-800/40 rounded-xl flex items-start gap-3">
            <input
              type="checkbox"
              id="autoPostJournalContrib"
              checked={autoPostJournal}
              onChange={(e) => setAutoPostJournal(e.target.checked)}
              className="mt-1 w-4 h-4 rounded text-emerald-600 bg-[#0A192F] border-[#1E3A8A] focus:ring-emerald-500"
            />
            <div>
              <label htmlFor="autoPostJournalContrib" className="text-xs font-bold text-emerald-300 cursor-pointer">
                توليد وترحيل قيد يومية تلقائي متوازن
              </label>
              <p className="text-[11px] text-slate-400 mt-0.5">
                من حـ/ الخزينة أو البنك (مدين) إلى حـ/ رأس مال الشريك {selectedPartner?.name} (دائن)
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-[#1E3A8A] flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 bg-[#1E3A8A]/50 hover:bg-[#1E3A8A] transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-900/30 transition-all flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>تسجيل المساهمة وترحيلها</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
