import React, { useState } from "react";
import {
  X, User, Percent, Coins, Shield, CheckCircle2, Award, Home, ShieldCheck
} from "lucide-react";
import { Partner, PartnerType } from "../../types/erp";
import { soundService } from "../../services/notificationSoundService";

interface PartnerFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (partnerData: Omit<Partner, "id" | "createdAt">, editId?: string) => void;
  partnerToEdit?: Partner | null;
  existingPartners: Partner[];
}

export const PartnerFormModal: React.FC<PartnerFormModalProps> = ({
  isOpen, onClose, onSave, partnerToEdit, existingPartners = [],
}) => {
  // الحالات الأساسية
  const [name, setName] = useState(partnerToEdit?.name || "");
  const [nameEn, setNameEn] = useState(partnerToEdit?.nameEn || "");
  const [idNumber, setIdNumber] = useState(partnerToEdit?.idNumber || "");
  const [phone, setPhone] = useState(partnerToEdit?.phone || "");
  const [email, setEmail] = useState(partnerToEdit?.email || "");
  const [address, setAddress] = useState(partnerToEdit?.address || "صنعاء - الجمهورية اليمنية");
  const [partnerType, setPartnerType] = useState<PartnerType>(partnerToEdit?.partnerType || "GENERAL");
  const [joinDate, setJoinDate] = useState(partnerToEdit?.joinDate || new Date().toISOString().split("T")[0]);
  const [isActive, setIsActive] = useState<boolean>(partnerToEdit?.isActive ?? true);
  const [notes, setNotes] = useState(partnerToEdit?.notes || "");
  const [errorMsg, setErrorMsg] = useState("");

  // الحالات المالية
  const [sharePercentage, setSharePercentage] = useState<number>(partnerToEdit?.sharePercentage || 0);
  const [effortShare, setEffortShare] = useState<number>(partnerToEdit?.effortShare || 0);
  const [capitalAmount, setCapitalAmount] = useState<number>(partnerToEdit?.capitalAmount || 0);
  const [paidCapital, setPaidCapital] = useState<number>(partnerToEdit?.paidCapital || 0);
  const [partnerRole, setPartnerRole] = useState<"MANAGING" | "SILENT">(partnerToEdit?.partnerRole || "SILENT");
  const [managementSalary, setManagementSalary] = useState<number>(partnerToEdit?.managementSalary || 0);
  const [contributionType, setContributionType] = useState<"CASH" | "IN_KIND" | "REAL_ESTATE">(partnerToEdit?.contributionType || "CASH");
  const [sharePremium, setSharePremium] = useState<number>(partnerToEdit?.sharePremium || 0);

  if (!isOpen) return null;

  // حساب النسبة المتاحة
  const totalOtherShares = existingPartners
    .filter((p) => p.id !== partnerToEdit?.id)
    .reduce((sum, p) => sum + (p.sharePercentage || 0), 0);
  const availablePercentage = Math.max(0, 100 - totalOtherShares);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { setErrorMsg("يرجى إدخال اسم الشريك بالكامل"); return; }
    if (sharePercentage <= 0 || sharePercentage > 100) { setErrorMsg("نسبة الحصة يجب أن تكون بين 1% و 100%"); return; }
    if (totalOtherShares + sharePercentage > 100) {
      setErrorMsg(`مجموع حصص الشركاء سيتجاوز 100%. المتاح: ${availablePercentage}%`);
      return;
    }

    const remaining = Math.max(0, capitalAmount - paidCapital);

    onSave(
      {
        name: name.trim(), nameEn: nameEn.trim() || undefined, idNumber: idNumber.trim() || "N/A",
        phone: phone.trim() || "N/A", email: email.trim() || "partner@medoerp.com", address: address.trim(),
        partnerType, joinDate, isActive, notes: notes.trim(), currency: "YER_SANAA",
        sharePercentage, effortShare, capitalAmount, paidCapital, remainingCapital: remaining,
        partnerRole, managementSalary, contributionType, sharePremium,
      },
      partnerToEdit?.id
    );

    soundService.playSound("ROYAL_BANK_CHIME");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-[#0A192F]/85 backdrop-blur-sm animate-in fade-in overflow-y-auto">
      <div className="bg-[#112240] border border-[#1E3A8A]/50 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col my-8 max-h-[90vh]">
        
        {/* Header */}
        <div className="p-5 border-b border-[#1E3A8A]/50 flex items-center justify-between gap-3 bg-[#0A192F] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#112240] border border-[#C9A227]/40 flex items-center justify-center text-[#C9A227] shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {partnerToEdit ? "تعديل بيانات الشريك" : "إضافة شريك جديد للنظام"}
              </h2>
              <p className="text-xs text-slate-400">تسجيل بيانات الشريك وحصته في رأس المال</p>
            </div>
          </div>
          <button onClick={onClose} className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center text-slate-400 hover:text-white hover:bg-[#1E3A8A]/60 rounded-lg transition-colors cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body (Scrollable) */}
        <form onSubmit={handleSubmit} className="p-4 md:p-6 overflow-y-auto space-y-5 flex-1">
          {errorMsg && (
            <div className="p-3 bg-rose-500/15 border border-rose-500/40 rounded-xl text-xs font-bold text-rose-400">{errorMsg}</div>
          )}

          {/* الأسماء */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">الاسم بالكامل (عربي) *</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: أحمد عبدالله محمد"
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">الاسم بالإنجليزية (اختياري)</label>
              <input type="text" value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Ahmed Abdullah"
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors" dir="ltr" />
            </div>
          </div>

          {/* نوع الشريك والمساهمة */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C9A227]" /> نوع وصلاحية الشريك *
              </label>
              <select value={partnerRole} onChange={(e) => setPartnerRole(e.target.value as any)}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors">
                <option value="MANAGING">شريك مدير (يدير الشركة ويستلم راتب)</option>
                <option value="SILENT">شريك صامت (لا يتدخل في الإدارة)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-[#C9A227]" /> نوع المساهمة *
              </label>
              <select value={contributionType} onChange={(e) => setContributionType(e.target.value as any)}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors">
                <option value="CASH">مساهمة نقدية (كاش / بنك)</option>
                <option value="IN_KIND">مساهمة عينية (عقار / إيجار / معدات)</option>
              </select>
            </div>
          </div>

          {/* أجر الإدارة (للشريك المدير) */}
          {partnerRole === "MANAGING" && (
            <div className="p-4 bg-[#0A192F] border border-[#1E3A8A]/50 rounded-xl space-y-3 animate-in fade-in">
              <p className="text-xs text-[#C9A227] font-bold">خصائص الشريك المدير (أجر الإدارة):</p>
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">الراتب / أجر الإدارة الشهري</label>
                <input type="number" min="0" value={managementSalary} onChange={(e) => setManagementSalary(Number(e.target.value))}
                  className="w-full h-[40px] bg-[#112240] border border-[#1E3A8A]/60 text-slate-200 rounded-lg px-3 text-sm focus:outline-none focus:border-[#C9A227] transition-colors font-mono" placeholder="مثال: 200000" />
              </div>
            </div>
          )}

          {/* الحصص والمال */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center justify-between">
                <span>نسبة الحصة في رأس المال (%) *</span>
                <span className="text-emerald-400 text-[10px]">المتاح: {availablePercentage.toFixed(2)}%</span>
              </label>
              <div className="relative">
                <input type="number" min="0.1" max="100" step="0.01" required value={sharePercentage} onChange={(e) => setSharePercentage(parseFloat(e.target.value) || 0)}
                  className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors font-mono" />
                <span className="absolute left-3 top-2.5 text-xs text-slate-400 font-bold">%</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رأس المال المكتتب به (ريال) *</label>
              <input type="number" min="0" step="1000" required value={capitalAmount} onChange={(e) => { const val = parseFloat(e.target.value) || 0; setCapitalAmount(val); if (paidCapital > val) setPaidCapital(val); }}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors font-mono" />
            </div>
          </div>

          {/* المدفوع */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رأس المال المدفوع فعلياً (ريال) *</label>
              <input type="number" min="0" max={capitalAmount} step="1000" required value={paidCapital} onChange={(e) => setPaidCapital(parseFloat(e.target.value) || 0)}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors font-mono" />
              <p className="text-[11px] text-slate-400 mt-1">المتبقي: {(Math.max(0, capitalAmount - paidCapital)).toLocaleString()} ريال</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#C9A227] mb-1.5">علاوة الإصدار (إن وجدت)</label>
              <input type="number" min="0" value={sharePremium} onChange={(e) => setSharePremium(Number(e.target.value))}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-amber-300 focus:outline-none transition-colors font-mono" placeholder="0" />
            </div>
          </div>

          {/* حقل حصة الجهد (يظهر فقط للشريك المدير) */}
          {partnerRole === "MANAGING" && (
            <div className="p-4 bg-[#0A192F] border border-[#C9A227]/40 rounded-xl space-y-3 animate-in fade-in">
              <p className="text-xs text-[#C9A227] font-bold flex items-center gap-2">
                <Award className="w-4 h-4 shrink-0" /> <span>حصة الجهد (Sweat Equity) - مخصصة للشريك المدير:</span>
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1">نسبة حصة الجهد الإضافية %</label>
                <div className="relative">
                  <input type="number" min="0" step="0.01" value={effortShare} onChange={(e) => setEffortShare(Number(e.target.value))}
                    className="w-full h-[40px] bg-[#112240] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-amber-300 focus:outline-none transition-colors font-mono" placeholder="0.00" />
                  <span className="absolute left-3 top-2.5 text-xs text-[#C9A227] font-bold">%</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">* هذه النسبة تعوض الشريك المدير عن جهوده، وتضاف إلى نسبة رأس المال عند توزيع الأرباح.</p>
              </div>
            </div>
          )}

          {/* بيانات الاتصال */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رقم الهوية / السجل التجاري</label>
              <input type="text" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder="1234567890"
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">رقم الجوال</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="777123456"
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors" dir="ltr" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">البريد الإلكتروني</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="partner@example.com"
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors" dir="ltr" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">تاريخ الانضمام</label>
              <input type="date" value={joinDate} onChange={(e) => setJoinDate(e.target.value)}
                className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors" />
            </div>
          </div>

          {/* العنوان */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">العنوان والمدينة</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="صنعاء - شارع حدة"
              className="w-full h-[40px] bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 text-sm text-slate-200 focus:outline-none transition-colors" />
          </div>

          {/* ملاحظات */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">ملاحظات وشروط الاتفاقية</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظات حول صلاحيات الإدارة أو شروط التخارج..."
              className="w-full bg-[#0A192F] border border-[#1E3A8A]/60 focus:border-[#C9A227] rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none transition-colors resize-none" />
          </div>

          {/* حالة الشريك */}
          <div className="flex items-center gap-2 pt-2">
            <input type="checkbox" id="isActivePartner" checked={isActive} onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 rounded accent-[#C9A227] bg-[#0A192F] border-[#1E3A8A]" />
            <label htmlFor="isActivePartner" className="text-xs text-slate-200 cursor-pointer font-bold">
              شريك نشط ومعتمد في قرارات الجمعية العمومية
            </label>
          </div>

          {/* الأزرار */}
          <div className="pt-4 border-t border-[#1E3A8A]/50 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 shrink-0">
            <button type="button" onClick={onClose} className="min-h-[40px] px-4 rounded-lg text-xs font-bold text-slate-200 bg-[#0A192F] border border-[#1E3A8A]/50 hover:bg-[#1E3A8A]/60 transition-colors whitespace-nowrap cursor-pointer">
              إلغاء
            </button>
            <button type="submit" className="min-h-[40px] px-5 rounded-lg text-xs font-black text-[#0A192F] bg-[#C9A227] hover:bg-[#b59020] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{partnerToEdit ? "حفظ التعديلات" : "اعتماد وإضافة الشريك"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
