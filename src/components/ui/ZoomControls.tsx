import React, { useState, useEffect } from "react";
import { ZoomIn, ZoomOut, Maximize2 } from "lucide-react";

const STORAGE_KEY = "medo_zoom_level";
const MIN_ZOOM = 0.8;
const MAX_ZOOM = 1.4;
const STEP = 0.1;

export const ZoomControls: React.FC = () => {
  const [zoom, setZoom] = useState<number>(() => {
    if (typeof window === "undefined") return 1;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? parseFloat(stored) : 1;
    } catch {
      return 1;
    }
  });

  // تطبيق التكبير على الـ body
  useEffect(() => {
    document.documentElement.style.fontSize = `${16 * zoom}px`;
    try {
      localStorage.setItem(STORAGE_KEY, zoom.toString());
    } catch {}
  }, [zoom]);

  const zoomIn = () => setZoom((z) => Math.min(MAX_ZOOM, +(z + STEP).toFixed(2)));
  const zoomOut = () => setZoom((z) => Math.max(MIN_ZOOM, +(z - STEP).toFixed(2)));
  const resetZoom = () => setZoom(1);

  const percentage = Math.round(zoom * 100);

  return (
    <div className="fixed top-16 left-2 z-40 flex items-center gap-1 bg-[#0A192F]/95 backdrop-blur-xl border border-[#1E3A5F] rounded-xl p-1 shadow-2xl">
      <button
        type="button"
        onClick={zoomOut}
        disabled={zoom <= MIN_ZOOM}
        title="تصغير الخط"
        className="w-8 h-8 rounded-lg bg-[#112240] hover:bg-[#1E3A5F] text-slate-200 border border-[#1E3A5F] flex items-center justify-center transition-all active:scale-95 disabled:opacity-30 cursor-pointer"
        style={{ touchAction: "manipulation" }}
      >
        <ZoomOut className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={resetZoom}
        title="إعادة التعيين (100%)"
        className="px-2 h-8 rounded-lg bg-[#112240] hover:bg-[#1E3A5F] text-[#60A5FA] border border-[#1E3A5F] text-[10px] font-mono font-bold flex items-center justify-center transition-all active:scale-95 cursor-pointer min-w-[44px]"
        style={{ touchAction: "manipulation" }}
      >
        {percentage}%
      </button>

      <button
        type="button"
        onClick={zoomIn}
        disabled={zoom >= MAX_ZOOM}
        title="تكبير الخط"
        className="w-8 h-8 rounded-lg bg-[#112240] hover:bg-[#1E3A5F] text-slate-200 border border-[#1E3A5F] flex items-center justify-center transition-all active:scale-95 disabled:opacity-30 cursor-pointer"
        style={{ touchAction: "manipulation" }}
      >
        <ZoomIn className="w-4 h-4" />
      </button>
    </div>
  );
};

export default ZoomControls;
