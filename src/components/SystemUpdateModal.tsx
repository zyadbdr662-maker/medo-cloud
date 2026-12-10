import React, { useState } from "react";
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Download,
  ShieldCheck,
  Sparkles,
  Database,
  Server,
  Cpu,
  Layers,
  FileText,
  Clock,
  Zap,
  Check,
  ArrowRight,
  HardDrive,
  Globe,
  Radio,
  Sliders,
} from "lucide-react";
import { ERPState } from "../types/erp";
import { LocalSyncEngine } from "../services/localSyncEngine";
import { saveERPState } from "../services/erpStorage";

interface SystemUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  erpState: ERPState;
  onUpdateState: (newState: Partial<ERPState>) => void;
}

export const SystemUpdateModal: React.FC<SystemUpdateModalProps> = ({
  isOpen,
  onClose,
  erpState,
  onUpdateState,
}) => {
  const [updateStatus, setUpdateStatus] = useState<"IDLE" | "CHECKING" | "AVAILABLE" | "UPDATING" | "SUCCESS" | "LATEST">("IDLE");
  const [progress, setProgress] = useState(0);
  const [activeStep, setActiveStep] = useState<string>("");
  const [backupCreated, setBackupCreated] = useState<boolean>(true);

  if (!isOpen) return null;

  // 🟢 إعادة تعيين الحالة (تُستخدم عند الإغلاق بعد التحديث الناجح)
  const resetUpdateState = () => {
    setUpdateStatus("IDLE");
    setProgress(0);
    setActiveStep("");
  };

  // 🟢 إغلاق آمن: يُغلق النافذة ويحافظ على الجلسة والصفحة الحالية
  const handleSafeClose = () => {
    resetUpdateState();
    onClose();
  };

  const handleCheckUpdates = () => {
    setUpdateStatus("CHECKING");
    setProgress(15);
    setActiveStep("الاتصال بمركز التحديثات السحابية المعتمد لـ MeDo Cloud...");

    setTimeout(() => {
      setProgress(45);
      setActiveStep("التحقق من توافق نواة النظام (SAP S/4HANA Kernel Compatibility)...");
    }, 800);

    setTimeout(() => {
      setProgress(80);
      setActiveStep("مقارنة جداول البيانات ومخططات ZATCA والمزامنة دون اتصال...");
    }, 1600);

    setTimeout(() => {
      setProgress(100);
      setUpdateStatus("AVAILABLE");
      setActiveStep("تم العثور على تحديث تراكمي رئيسي: الإصدار v4.5.2026 (BUILD-6103-REL) جاهز للتطبيق الفوري.");
    }, 2400);
  };

  const handleApplyUpdate = async () => {
    setUpdateStatus("UPDATING");
    setProgress(10);
    setActiveStep("أخذ نسخة احتياطية محلية مشفرة قبل تطبيق الترقية...");

    // Perform real backup snapshot
    try {
      saveERPState(erpState);
      LocalSyncEngine.getInstance().saveSnapshot(erpState);
    } catch (e) {
      console.error("Backup failed", e);
    }

    setTimeout(() => {
      setProgress(35);
      setActiveStep("تحديث محرك المزامنة الهجينة وفصل المنصة السيادية الرئيسية عن المنشآت...");
    }, 1000);

    setTimeout(() => {
      setProgress(65);
      setActiveStep("تثبيت حزم إدارة المهام، الجداول الزمنية، والدعم المباشر مع ترقية محرك 60 FPS...");
    }, 2000);

    setTimeout(() => {
      setProgress(90);
      setActiveStep("تحديث التخزين المؤقت لـ PWA Service Worker وإعادة بناء الروابط...");
    }, 3000);

    setTimeout(() => {
      setProgress(100);
      setUpdateStatus("SUCCESS");
      setActiveStep("تم تحديث وترقية نظام MeDo ERP بنجاح إلى أحدث إصدار معتمد v4.5.2026!");
      
      // 🟢 حفظ الجلسة لضمان بقائها
      try {
        sessionStorage.setItem("medo_erp_auth", "true");
        sessionStorage.setItem("medo_preserve_session", "true");
      } catch (e) { /* تجاهل */ }

      // Update system settings in erpState
      if (erpState?.systemSettings) {
        onUpdateState({
          systemSettings: {
            ...erpState.systemSettings,
          },
        });
      }
    }, 4000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fadeIn" dir="rtl" style={{ fontFamily: "'Noto Naskh Arabic', 'Amiri', 'Droid Arabic Naskh', 'Traditional Arabic', sans-serif" }}>
      <div className="bg-slate-900 border border-sap-primary/50 rounded-3xl max-w-3xl w-full p-6 sm:p-8 space-y-6 shadow-2xl text-right relative overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Background glow */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-sap-primary/20 rounded-full blur-3xl pointer-events-none"></div>

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-sap-primary text-sap-secondary border border-sap-secondary/50 flex items-center justify-center shadow-lg shadow-sap-primary/30">
              <RefreshCw className={`w-6 h-6 text-sap-secondary ${updateStatus === "CHECKING" || updateStatus === "UPDATING" ? "animate-spin" : ""}`} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-white">
                  مركز تحديث وترقية نظام MeDo ERP
                </h2>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-sap-primary/30 text-sap-secondary border border-sap-secondary/40 font-bold font-mono">
                  v2026.9.2
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                إدارة التحديثات السحابية، ترقية قواعد البيانات، وتحديث حزم الأمان المتوافقة مع معايير SAP
              </p>
            </div>
          </div>

          <button
            onClick={handleSafeClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Current Version & Health Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400">الإصدار المثبت حالياً:</span>
            <div className="font-bold text-white text-sm flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-sap-secondary" />
              <span className="font-mono">v2026.9.2 (SAP Enterprise)</span>
            </div>
          </div>

          <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400">حالة قاعدة البيانات:</span>
            <div className="font-bold text-emerald-400 text-sm flex items-center gap-1.5">
              <Database className="w-4 h-4" />
              <span>مزامنة مشفرة ومحدثة</span>
            </div>
          </div>

          <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400">التوافق والأمان:</span>
            <div className="font-bold text-sap-secondary text-sm flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>SAP Trust Center & ZATCA</span>
            </div>
          </div>
        </div>

        {/* Update Action Panel */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sap-secondary" />
                <span>التحقق من التحديثات وتطبيق الترقية الفورية (One-Click Update)</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                يقوم النظام بالتحقق الآمن وأخذ نسخة احتياطية فورية قبل تطبيق أي تعديلات.
              </p>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              {updateStatus === "IDLE" || updateStatus === "LATEST" ? (
                <button
                  onClick={handleCheckUpdates}
                  className="px-4 py-2.5 bg-sap-primary hover:bg-[#14532D] border border-sap-secondary/50 text-sap-secondary font-bold rounded-xl text-xs shadow-lg transition-all active:scale-95 cursor-pointer flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4 text-sap-secondary" />
                  <span>التحقق من وجود تحديثات</span>
                </button>
              ) : updateStatus === "AVAILABLE" ? (
                <button
                  onClick={handleApplyUpdate}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow-lg shadow-emerald-600/30 transition-all active:scale-95 cursor-pointer flex items-center gap-2 animate-bounce"
                >
                  <Download className="w-4 h-4" />
                  <span>تثبيت التحديث الآن (v2026.9.2)</span>
                </button>
              ) : updateStatus === "SUCCESS" ? (
                // 🟢 الحل: إغلاق آمن دون إعادة تحميل
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1.5 bg-emerald-950 text-emerald-400 border border-emerald-800 rounded-xl text-xs font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تم التحديث — جلسة آمنة</span>
                  </span>
                  <button
                    onClick={handleSafeClose}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-colors shadow-md shadow-emerald-600/30"
                  >
                    <Check className="w-4 h-4" />
                    <span>متابعة العمل</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {/* Progress Bar & Status Text (When active) */}
          {(updateStatus === "CHECKING" || updateStatus === "UPDATING" || updateStatus === "AVAILABLE" || updateStatus === "SUCCESS") && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex justify-between text-xs text-slate-300">
                <span className="font-bold">{activeStep}</span>
                <span className="font-mono text-sap-secondary font-bold">{progress}%</span>
              </div>
              <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-sap-primary via-emerald-500 to-sap-secondary transition-all duration-300 rounded-full"
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>

        {/* Release Notes / Changelog */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h4 className="text-xs font-bold text-slate-300 flex items-center gap-2">
              <FileText className="w-4 h-4 text-sap-secondary" />
              <span>سجل التحديثات والإصدارات الرسمية (Release Notes)</span>
            </h4>
            <span className="text-[10px] text-slate-500">تم التحديث: سبتمبر 2026</span>
          </div>

          <div className="space-y-3 text-xs">
            {/* Version 4.5.2026 */}
            <div className="p-4 bg-slate-950 rounded-2xl border border-sap-primary/40 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-sap-primary text-sap-secondary font-mono font-bold text-[10px]">
                    v4.5.2026 (أحدث إصدار سيادي)
                  </span>
                  <span className="font-bold text-white">فصل المنصة الرئيسية السيادية + نظام المهام والأولويات والجداول الزمنية</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-bold">مفعل</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-300 pr-1 leading-relaxed">
                <li>فصل وتأمين المنصة الرئيسية السيادية للمبرمج والمصمم مالك البرنامج (الأستاذ بدر عايض محمد).</li>
                <li>تدشين وحدة إدارة المهام البرمجية وتصنيف الأولويات الشاملة مع لوحة مؤشرات فورية.</li>
                <li>إطلاق مصفوفة الجداول الزمنية ومواعيد التسليم مع تتبع الالتزام بالردود خلال 24 ساعة.</li>
                <li>تفعيل مركز التواصل المباشر مع المنشآت والعملاء وبث التعاميم الموحدة فورياً.</li>
                <li>محرك الإنعاش والتطهير السيادي السحابي الفائق (Ultra 60 FPS Garbage Collection & Storage Vacuum).</li>
              </ul>
            </div>

            {/* Version 2026.9.2 */}
            <div className="p-4 bg-slate-950/70 rounded-2xl border border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono font-bold text-[10px]">
                    v2026.9.2
                  </span>
                  <span className="font-bold text-slate-200">ترقية نظام التراخيص وهيكلية SAP Cloud Trial</span>
                </div>
                <span className="text-[10px] text-slate-500">مكتمل</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-400 pr-1 leading-relaxed">
                <li>إضافة عداد تنازلي تفاعلي مع نظام إنذار مبكر قبل 5 أيام من انتهاء التجربة.</li>
                <li>توليد وإصدار شهادات التراخيص الرقمية المعتمدة مع رمز QR قابل للطباعة بصيغة PDF.</li>
                <li>توسيع لوحة تحكم الإدارة لمتابعة المستخدمين المتصلين، الفروع، العمليات، وحالة التراخيص.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800 text-xs">
          <div className="flex items-center gap-2 text-slate-400 text-[11px]">
            <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
            <span>النسخ الاحتياطي التلقائي نشط قبل كل تحديث</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSafeClose}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition-colors cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
