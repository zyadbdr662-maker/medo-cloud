import React from "react";
import { X, CheckCircle2, Crown, MessageCircle, FileText } from "lucide-react";
import { usePlan } from "../context/PlanContext";
import { buildWhatsAppUpgradeUrl } from "../config/plans";

export const UpgradePrompt: React.FC = () => {
  const {
    isUpgradeModalOpen,
    closeUpgradeModal,
    plan,
    targetPlanForUpgrade,
    lockedFeatureName,
    getPlanConfig,
  } = usePlan();

  if (!isUpgradeModalOpen) return null;

  const targetPlan = targetPlanForUpgrade || "PRO";
  const targetPlanConfig = getPlanConfig(targetPlan);
  const whatsappUrl = buildWhatsAppUpgradeUrl({
    currentPlan: plan,
    targetPlan,
    requestedFeature: lockedFeatureName || undefined,
  });

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fadeIn" dir="rtl">
      <div className="bg-[#112240] border border-[#1E3A5F] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative">
        <div className="bg-gradient-to-r from-[#0A192F] to-[#1E3A5F] p-6 text-center relative border-b border-[#1E3A5F]">
          <button onClick={closeUpgradeModal} className="absolute top-4 left-4 text-slate-400 hover:text-white bg-slate-800/50 p-2 rounded-full transition-colors cursor-pointer">
            <X size={18} />
          </button>
          <div className="w-16 h-16 bg-amber-500/20 text-amber-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-500/30">
            <Crown size={32} />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">ترقية الباقة مطلوبة</h2>
          <p className="text-slate-300 text-sm">
            {lockedFeatureName ? (
              <span>ميزة <strong className="text-amber-400">({lockedFeatureName})</strong> غير متاحة في باقتك الحالية.</span>
            ) : (
              "هذه الميزة تتطلب باقة أعلى."
            )}
          </p>
        </div>

        <div className="p-6">
          <div className="bg-[#0A192F] rounded-xl p-4 border border-[#1E3A5F] mb-4">
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-[#1E3A5F]">
              <div>
                <span className="text-sm text-slate-400">الباقة المقترحة:</span>
                <h3 className="text-xl font-bold text-white">{targetPlanConfig.nameAr}</h3>
              </div>
              <span className={`text-xs px-3 py-1 rounded-full font-bold border ${targetPlanConfig.badgeColor}`}>
                {targetPlanConfig.badge}
              </span>
            </div>
            <ul className="space-y-3">
              {targetPlanConfig.featuresAr.slice(0, 4).map((feature, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-slate-200">
                  <CheckCircle2 size={16} className="text-emerald-500 mt-0.5 shrink-0" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          {targetPlanConfig.terms && (
            <div className="bg-[#071324] rounded-xl p-3.5 border border-[#1E3A5F] mb-5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 mb-1.5">
                <FileText size={14} />
                <span>الشروط والأحكام وسياسات الباقة:</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed max-h-24 overflow-y-auto">
                {targetPlanConfig.terms}
              </p>
            </div>
          )}

          <div className="flex flex-col gap-3">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="w-full bg-[#25D366] hover:bg-[#20bd5a] text-white font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg shadow-[#25D366]/20 cursor-pointer">
              <MessageCircle size={20} />
              <span>ترقية الآن عبر الواتساب</span>
            </a>
            <button onClick={closeUpgradeModal} className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-3.5 rounded-xl transition-all cursor-pointer">
              ربما لاحقاً
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
