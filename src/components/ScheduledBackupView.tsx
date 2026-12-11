import React, { useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  Database, Cloud, ShieldCheck, Download, Lock, KeyRound,
  LayoutDashboard, CloudUpload, CheckCircle2, AlertTriangle, RefreshCw,
  FileCode2, Upload
} from "lucide-react";
import { SystemSettings } from "../types/erp";
import { ERPFullState, exportERPDataAsJSON, saveERPState } from "../services/erpStorage";
import { encryptBackupData, generateSecureRandomKey } from "../services/cryptoBackup";
import { exportTenantDataAsSQL, importTenantDataFromSQL } from "../services/sqlDumpService";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const supabase: SupabaseClient | null =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null;

interface ScheduledBackupViewProps {
  systemSettings: SystemSettings;
  onUpdateSystemSettings: (newSettings: SystemSettings) => void;
  fullState: ERPFullState;
  onRestoreBackupJson?: (payload: any) => Promise<void> | void;
  onNotify?: (type: "success" | "error", text: string) => void;
}

type TabType = "OVERVIEW" | "CLOUDS" | "SECURITY" | "EXPORT";

export const ScheduledBackupView: React.FC<ScheduledBackupViewProps> = ({
  fullState,
  onRestoreBackupJson,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("OVERVIEW");
  const [cloudStatus, setCloudStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
  const [encryptionEnabled, setEncryptionEnabled] = useState(false);
  const [encryptionKey, setEncryptionKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  
  const [isUploading, setIsUploading] = useState(false);
  const [isExportingSql, setIsExportingSql] = useState(false);
  const [isImportingSql, setIsImportingSql] = useState(false);
  const [isRestoringSql, setIsRestoringSql] = useState<boolean>(false);
  const [restoreProgress, setRestoreProgress] = useState<number>(0);
  const [restoreFileName, setRestoreFileName] = useState<string>("");
  const [isImportingJson, setIsImportingJson] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string>("");

  const activeSlug = localStorage.getItem("medo_active_tenant_slug") || "medo-tech";

  const handleGenerateKey = () => {
    const newKey = generateSecureRandomKey();
    setEncryptionKey(newKey);
    setEncryptionEnabled(true);
    setShowKey(true);
  };

  const prepareData = async () => {
    let payload: any = fullState;
    let isEncrypted = false;

    if (encryptionEnabled && encryptionKey.trim()) {
      payload = await encryptBackupData(fullState, encryptionKey.trim());
      isEncrypted = true;
    }

    return { payload, isEncrypted, sizeBytes: new Blob([JSON.stringify(payload)]).size };
  };

  const handleSaveToSupabase = async () => {
    if (encryptionEnabled && !encryptionKey) {
      setCloudStatus({ type: "error", text: "يرجى توليد مفتاح التشفير أولاً." });
      return;
    }

    setIsUploading(true);
    setCloudStatus(null);

    try {
      if (!supabase) {
        throw new Error("متغيرات البيئة VITE_SUPABASE_URL أو VITE_SUPABASE_ANON_KEY غير مضبوطة.");
      }

      const { payload, isEncrypted, sizeBytes } = await prepareData();
      const timestamp = new Date().toISOString();
      const fileName = `general_system_${activeSlug}_${timestamp.slice(0, 10)}.${isEncrypted ? 'enc' : 'json'}`;

      const { error } = await supabase.from("cloud_backups").insert([{
        tenant_slug: activeSlug,
        file_name: fileName,
        backup_data: payload,
        is_encrypted: isEncrypted,
        size_bytes: sizeBytes,
        notes: `نسخة النظام العام (القيود المحاسبية) - ${new Date().toLocaleString("ar-YE")}`,
        created_at: timestamp
      }]);

      if (error) throw new Error(error.message);

      setLastBackupAt(timestamp);
      setCloudStatus({ type: "success", text: `تم حفظ نسخة النظام العام (القيود) في Supabase بنجاح.` });
    } catch (err: any) {
      setCloudStatus({ type: "error", text: err.message || "فشل الحفظ في Supabase." });
    } finally {
      setIsUploading(false);
    }
  };

  const handleExportSql = async () => {
    setIsExportingSql(true);
    setCloudStatus(null);
    try {
      const summary = await exportTenantDataAsSQL(activeSlug, fullState);
      setCloudStatus({ type: "success", text: `✅ تم تصدير ملف SQL Dump بنجاح (${summary.totalRows} سجل).` });
    } catch (err: any) {
      setCloudStatus({ type: "error", text: err.message || "فشل تصدير ملف SQL." });
    } finally {
      setIsExportingSql(false);
    }
  };

  // 1. دالة صوت الجرس (Web Audio API)
  const playBellSound = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5);
      osc.start();
      osc.stop(ctx.currentTime + 1.5);
    } catch (e) {
      console.error("Audio error", e);
    }
  };

  // 2. دالة الاستعادة الحقيقية مع شريط التقدم
  const handleRestoreFromSQLFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setRestoreFileName(file.name);
    setIsImportingSql(true);
    setIsRestoringSql(true);
    setRestoreProgress(0);
    if (typeof setCloudStatus === "function") setCloudStatus(null);

    const progressInterval = setInterval(() => {
      setRestoreProgress((prev) => (prev >= 90 ? 90 : prev + 5));
    }, 300);

    try {
      const sqlText = await file.text();
      const result = await importTenantDataFromSQL(sqlText, activeSlug);

      clearInterval(progressInterval);
      setRestoreProgress(100);

      if (onRestoreBackupJson && Object.keys(result.extractedLocalPayload).length > 0) {
        await onRestoreBackupJson(result.extractedLocalPayload);
      } else if (Object.keys(result.extractedLocalPayload).length > 0) {
        saveERPState(result.extractedLocalPayload);
        window.dispatchEvent(new Event("storage")); // تحديث الواجهة
      }

      const msg = `✅ تم استعادة ملف SQL بنجاح: ${result.totalRowsProcessed} سجل عبر ${result.importedTables.length} جدول.`;
      if (typeof setCloudStatus === "function") setCloudStatus({ type: "success", text: msg });
      if (onNotify) onNotify("success", msg);

      setTimeout(() => {
        setIsRestoringSql(false);
        setIsImportingSql(false);
        playBellSound();
      }, 500);
    } catch (err: any) {
      clearInterval(progressInterval);
      const msg = err?.message || "فشل استيراد ملف SQL.";
      if (typeof setCloudStatus === "function") setCloudStatus({ type: "error", text: msg });
      if (onNotify) onNotify("error", msg);
      setIsRestoringSql(false);
      setIsImportingSql(false);
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsImportingJson(true);
    setCloudStatus(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      saveERPState(parsed);
      window.dispatchEvent(new Event("storage")); // تحديث الواجهة
      setCloudStatus({ type: "success", text: "✅ تم استيراد ملف JSON بنجاح." });
    } catch (err: any) {
      setCloudStatus({ type: "error", text: "ملف JSON غير صالح." });
    } finally {
      setIsImportingJson(false);
    }
  };

  const tabs = [
    { id: "OVERVIEW", label: "نظرة عامة", icon: LayoutDashboard },
    { id: "CLOUDS", label: "السحابة", icon: Cloud },
    { id: "SECURITY", label: "التشفير والأمان", icon: ShieldCheck },
    { id: "EXPORT", label: "التصدير والاستيراد", icon: Download },
  ] as const;

  return (
    <div className="bg-[#0A192F] border border-[#1E3A8A]/70 rounded-xl overflow-hidden text-slate-100" dir="rtl">
      {/* Header */}
      <div className="bg-[#112240] border-b border-[#1E3A8A]/70 p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#0A192F] border border-[#C9A227]/50 flex items-center justify-center text-[#C9A227]">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">النسخ الاحتياطي للنظام العام (القيود المحاسبية)</h3>
            <p className="text-xs text-slate-400">حفظ واستعادة دليل الحسابات، القيود اليومية، والفواتير</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-[#1E3A8A]/50 bg-[#112240]/50 px-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${
              activeTab === tab.id ? "border-[#C9A227] text-[#C9A227]" : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        {cloudStatus && (
          <div className={`rounded-lg border p-3 text-xs flex items-start gap-2 ${
            cloudStatus.type === "success" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200" : "bg-red-500/10 border-red-500/30 text-red-200"
          }`}>
            {cloudStatus.type === "success" ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{cloudStatus.text}</span>
          </div>
        )}

        {activeTab === "OVERVIEW" && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
             <div className="grid grid-cols-2 gap-3">
               <div className="bg-[#0A192F] p-3 rounded-lg border border-[#1E3A8A]/50">
                 <span className="text-xs text-slate-400 block mb-1">دليل الحسابات</span>
                 <span className="text-lg font-bold text-white">{fullState.accounts?.length || 0} حساب</span>
               </div>
               <div className="bg-[#0A192F] p-3 rounded-lg border border-[#1E3A8A]/50">
                 <span className="text-xs text-slate-400 block mb-1">القيود اليومية</span>
                 <span className="text-lg font-bold text-white">{fullState.journalEntries?.length || 0} قيد</span>
               </div>
             </div>
             <div className="text-xs text-slate-400 mt-2">
               آخر نسخة احتياطية: {lastBackupAt ? new Date(lastBackupAt).toLocaleString("ar-YE") : "لم يتم النسخ في هذه الجلسة"}
             </div>
          </div>
        )}

        {activeTab === "CLOUDS" && (
          <div className="bg-[#112240] border border-emerald-500/30 rounded-lg p-4 space-y-3">
            <h4 className="text-sm font-bold text-emerald-400">حفظ في Supabase</h4>
            <p className="text-xs text-slate-400">سيتم حفظ القيود والحسابات في جدول cloud_backups بأمان.</p>
            <button
              onClick={handleSaveToSupabase}
              disabled={isUploading}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CloudUpload className="w-4 h-4" /> {isUploading ? "جاري الحفظ..." : "حفظ في Supabase"}
            </button>
          </div>
        )}

        {activeTab === "SECURITY" && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
              <span className="text-sm font-bold text-white">تشفير البيانات (AES-256)</span>
              <button
                onClick={() => setEncryptionEnabled(!encryptionEnabled)}
                className={`w-11 h-6 rounded-full transition-colors relative ${encryptionEnabled ? 'bg-[#C9A227]' : 'bg-slate-700'}`}
              >
                <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-transform ${encryptionEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type={showKey ? "text" : "password"}
                value={encryptionKey}
                readOnly
                placeholder="لم يتم التوليد"
                className="flex-1 bg-[#0A192F] border border-[#1E3A8A] rounded-lg px-3 py-2 text-xs font-mono text-[#C9A227]"
              />
              <button onClick={handleGenerateKey} className="px-4 py-2 bg-[#C9A227] text-[#0A192F] text-xs font-bold rounded-lg flex items-center gap-1">
                <KeyRound className="w-4 h-4" /> توليد
              </button>
            </div>
          </div>
        )}

        {activeTab === "EXPORT" && (
          <div className="bg-[#112240] border border-[#1E3A8A]/60 rounded-lg p-4 space-y-3">
            <h4 className="text-sm font-bold text-[#C9A227] border-b border-[#1E3A8A]/50 pb-2">تصدير البيانات</h4>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => exportERPDataAsJSON(fullState)}
                className="w-full py-2.5 bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" /> تصدير ملف JSON (محلي)
              </button>
              
              <button
                onClick={handleExportSql}
                disabled={isExportingSql}
                className="w-full py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/50 text-[#C9A227] text-xs font-bold rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
              >
                <FileCode2 className="w-4 h-4" /> {isExportingSql ? "جاري التصدير..." : "تصدير SQL Dump"}
              </button>
            </div>

            <h4 className="text-sm font-bold text-emerald-400 border-b border-[#1E3A8A]/50 pb-2 mt-4">استيراد البيانات</h4>
            <div className="flex flex-col gap-2">
              <label className="w-full py-2.5 bg-[#0A192F] hover:bg-[#1E3A8A]/60 border border-sky-500/50 text-sky-400 text-xs font-bold rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4" /> {isImportingJson ? "جاري الاستيراد..." : "استيراد ملف JSON"}
                <input type="file" accept=".json" onChange={handleImportJson} className="hidden" disabled={isImportingJson} />
              </label>

              <div className="w-full flex flex-col gap-2 mt-2">
                <label className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                  isRestoringSql || isImportingSql
                    ? "bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed"
                    : "bg-[#112240] border-[#C9A227]/50 hover:bg-[#C9A227]/10 text-[#C9A227]"
                }`}>
                  <Upload className="w-4 h-4" />
                  <span>{isRestoringSql ? "جاري الاستعادة..." : "استعادة نسخة (SQL Dump)"}</span>
                  <input
                    type="file"
                    accept=".sql"
                    disabled={isRestoringSql || isImportingSql}
                    onChange={handleRestoreFromSQLFile}
                    className="hidden"
                  />
                </label>

                {isRestoringSql && (
                  <div className="w-full bg-[#0A192F] rounded-lg p-3 border border-[#1E3A8A] mt-2">
                    <div className="flex justify-between text-xs text-[#C9A227] mb-1 font-bold">
                      <span className="truncate max-w-[200px]" title={restoreFileName}>{restoreFileName}</span>
                      <span>{restoreProgress}%</span>
                    </div>
                    <div className="w-full bg-[#112240] rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-[#C9A227] h-full transition-all duration-300 ease-out"
                        style={{ width: `${restoreProgress}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
