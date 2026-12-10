import React, { useState } from "react";
import { GitCommit, Eye, CheckCircle2, RotateCcw, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabaseClient";

interface VersionItem {
  id: string;
  version_number: number;
  status: "DRAFT" | "PREVIEWED" | "PUBLISHED" | "ARCHIVED";
  created_at: string;
  created_by: string;
}

export const MarketingVersionControl: React.FC = () => {
  const [versions, setVersions] = useState<VersionItem[]>([
    { id: "v-42", version_number: 42, status: "PUBLISHED", created_at: "2026-12-05 10:00", created_by: "المالك" },
    { id: "v-41", version_number: 41, status: "DRAFT", created_at: "2026-12-05 09:30", created_by: "المالك" },
    { id: "v-40", version_number: 40, status: "ARCHIVED", created_at: "2026-12-04 15:20", created_by: "المالك" },
  ]);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handlePublish = (id: string) => {
    setVersions(versions.map(v => ({
      ...v,
      status: v.id === id ? "PUBLISHED" : v.status === "PUBLISHED" ? "ARCHIVED" : v.status
    })));
    showToast("تم اعتماد ونشر النسخة الحية بنجاح!");
  };

  const handlePreview = (id: string) => {
    window.open(`?preview=${id}`, "_blank");
    showToast("تم فتح نافذة المعاينة الفورية بوضع المالك");
  };

  return (
    <div className="space-y-4 text-slate-100">
      {toast && (
        <div className="fixed bottom-6 left-6 z-50 p-4 rounded-xl bg-emerald-950 border border-emerald-600/60 text-emerald-100 shadow-2xl flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="font-bold text-xs">{toast}</span>
        </div>
      )}

      <div className="flex items-center justify-between border-b border-[#1E3A8A]/50 pb-3">
        <div>
          <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2">
            <GitCommit className="w-4 h-4 text-[#C9A227]" />
            <span>نظام الإصدارات والنسخ (Draft → Preview → Publish)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            تحكم كامل في مراجعة التعديلات ومعاينتها قبل نشرها رسمياً للمستخدمين.
          </p>
        </div>
        <button
          onClick={() => {
            const newVer: VersionItem = {
              id: `v-${Date.now().toString().slice(-3)}`,
              version_number: versions.length + 43,
              status: "DRAFT",
              created_at: new Date().toLocaleString(),
              created_by: "المالك",
            };
            setVersions([newVer, ...versions]);
            showToast("تم حفظ مسودة جديدة بنجاح");
          }}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs transition-all shadow whitespace-nowrap"
        >
          إنشاء مسودة جديدة (Save Draft)
        </button>
      </div>

      <div className="space-y-3">
        {versions.map((ver) => (
          <div
            key={ver.id}
            className="p-4 rounded-xl bg-[#0A192F] border border-[#1E3A8A]/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <span className="font-mono font-bold text-sm text-[#C9A227]">
                  إصدار رقم #{ver.version_number}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    ver.status === "PUBLISHED"
                      ? "bg-emerald-950/80 text-emerald-400 border border-emerald-700/50"
                      : ver.status === "DRAFT"
                      ? "bg-amber-950/80 text-amber-400 border border-amber-700/50"
                      : "bg-slate-800 text-slate-400 border border-slate-700"
                  }`}
                >
                  {ver.status === "PUBLISHED" ? "النسخة الحية (Published)" : ver.status === "DRAFT" ? "مسودة (Draft)" : "أرشيف (Archived)"}
                </span>
              </div>
              <div className="text-xs text-slate-400">
                بواسطة: <span className="text-slate-200">{ver.created_by}</span> • التاريخ: <span className="font-mono">{ver.created_at}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
              <button
                onClick={() => handlePreview(ver.id)}
                className="min-h-[40px] px-3 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/50 border border-[#1E3A8A]/60 text-slate-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Eye className="w-3.5 h-3.5 text-sky-400" />
                <span>معاينة (Preview)</span>
              </button>

              {ver.status !== "PUBLISHED" && (
                <button
                  onClick={() => handlePublish(ver.id)}
                  className="min-h-[40px] px-3 py-2 rounded-lg bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors shadow"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>اعتماد ونشر (Publish)</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
