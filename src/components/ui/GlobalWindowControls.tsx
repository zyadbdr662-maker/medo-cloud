import React, { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Layers, Minus, Square, X } from "lucide-react";

type WindowMode = "normal" | "maximized" | "minimized";

interface TrackedModal {
  id: string;
  backdrop: HTMLElement;
  card: HTMLElement;
  title: string;
  mode: WindowMode;
  zIndex: number;
  rect: {
    top: number;
    left: number;
    width: number;
  };
}

const TITLE_BAR_HEIGHT = 44;

function isExcludedOverlay(el: HTMLElement): boolean {
  if (
    el.closest('[data-window-modal="true"]') ||
    el.closest('[data-global-wm="true"]') ||
    el.closest("#print-portal") ||
    el.closest('[data-no-wm="true"]')
  ) {
    return true;
  }

  const cls = typeof el.className === "string" ? el.className : "";
  if (
    cls.includes("justify-end") ||
    cls.includes("justify-start") ||
    cls.includes("items-end") ||
    cls.includes("border-dashed") ||
    cls.includes("pointer-events-none")
  ) {
    return true;
  }

  const cs = window.getComputedStyle(el);
  if (cs.pointerEvents === "none") return true;
  if (el.getAttribute("data-wm-backdrop") !== "minimized") {
    if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") {
      return true;
    }
  }

  const z = parseInt(cs.zIndex || "0", 10);
  // تجاهل شاشات التحميل أو قفل الترخيص الممتدة على كامل الشاشة فوق z-90000
  if (!Number.isNaN(z) && z >= 90000) {
    return true;
  }

  return false;
}

function findModalCard(backdrop: HTMLElement, alreadyTrackedCard?: HTMLElement): HTMLElement | null {
  if (alreadyTrackedCard && backdrop.contains(alreadyTrackedCard)) {
    return alreadyTrackedCard;
  }

  const children = Array.from(backdrop.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement
  );

  for (const child of children) {
    const cls = typeof child.className === "string" ? child.className : "";
    if (cls.includes("inset-0") || cls.includes("pointer-events-none")) {
      continue;
    }

    const cs = window.getComputedStyle(child);
    if (cs.display === "none" || cs.visibility === "hidden") {
      continue;
    }

    const rect = child.getBoundingClientRect();
    const isCardLike =
      cls.includes("max-w-") ||
      cls.includes("bg-") ||
      cls.includes("rounded") ||
      cls.includes("border") ||
      cls.includes("shadow") ||
      (cs.backgroundColor && cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent");

    if (
      isCardLike &&
      rect.width >= 260 &&
      rect.height >= 110 &&
      rect.width <= window.innerWidth - 6
    ) {
      return child;
    }
  }

  return null;
}

function extractModalTitle(card: HTMLElement): string {
  const customTitle = card.querySelector("[data-wm-title]");
  if (customTitle?.textContent?.trim()) {
    return customTitle.textContent.trim().slice(0, 80);
  }

  const headings = card.querySelectorAll("h1, h2, h3, h4");
  for (const h of Array.from(headings)) {
    const text = h.textContent?.replace(/\s+/g, " ").trim();
    if (text && text.length >= 2 && text.length <= 90) {
      return text;
    }
  }

  return "نافذة النظام — MeDo ERP";
}

function findBestCloseButton(card: HTMLElement, backdrop: HTMLElement): HTMLButtonElement | null {
  const buttons = Array.from(card.querySelectorAll("button")) as HTMLButtonElement[];
  const cardRect = card.getBoundingClientRect();

  // 1. أزرار تحمل aria-label أو title صريح للإغلاق أو الإلغاء
  for (const btn of buttons) {
    const meta = `${btn.getAttribute("aria-label") || ""} ${btn.getAttribute("title") || ""}`.trim();
    if (/^(close|إغلاق|اغلاق|cancel|إلغاء)/i.test(meta)) {
      return btn;
    }
  }

  // 2. أزرار في أعلى النافذة تحتوي على أيقونة X (lucide-x) أو نص إغلاق مختصر
  for (const btn of buttons) {
    const btnRect = btn.getBoundingClientRect();
    const isNearTop = btnRect.top - cardRect.top <= 140;
    const text = (btn.textContent || "").replace(/\s+/g, " ").trim();
    const hasXIcon = Boolean(
      btn.querySelector('svg.lucide-x, svg[class*="lucide-x"], svg.lucide-x-circle')
    );

    if (
      isNearTop &&
      (hasXIcon || text === "✕" || text === "×" || text === "X" || text === "x" || text === "إغلاق")
    ) {
      return btn;
    }
  }

  // 3. أي زر داخل البطاقة نصه "إغلاق" أو "إلغاء"
  for (const btn of buttons) {
    const text = (btn.textContent || "").replace(/\s+/g, " ").trim();
    if (text === "إغلاق" || text === "إلغاء" || text === "Close") {
      return btn;
    }
  }

  // 4. أي زر يحتوي على lucide-x في البطاقة
  for (const btn of buttons) {
    if (btn.querySelector('svg.lucide-x, svg[class*="lucide-x"]')) {
      return btn;
    }
  }

  // 5. Fallback: زر في الـ backdrop إن وجد
  const backdropBtn = backdrop.querySelector('button[aria-label*="close" i], button[aria-label*="إغلاق"]');
  if (backdropBtn instanceof HTMLButtonElement) {
    return backdropBtn;
  }

  return null;
}

export const GlobalWindowControls: React.FC = () => {
  const [windows, setWindows] = useState<TrackedModal[]>([]);
  const registryRef = useRef<
    Map<
      HTMLElement,
      {
        id: string;
        card: HTMLElement;
        mode: WindowMode;
      }
    >
  >(new Map());
  const counterRef = useRef<number>(1);
  const rafRef = useRef<number | null>(null);

  const syncWindows = useCallback(() => {
    if (typeof document === "undefined") return;

    const candidates = Array.from(document.querySelectorAll("div.fixed.inset-0")).filter(
      (el): el is HTMLElement => el instanceof HTMLElement
    );

    const activeBackdrops = new Set<HTMLElement>();
    const nextList: TrackedModal[] = [];

    for (const backdrop of candidates) {
      if (isExcludedOverlay(backdrop)) continue;

      const existing = registryRef.current.get(backdrop);
      const card = findModalCard(backdrop, existing?.card);
      if (!card) continue;

      activeBackdrops.add(backdrop);

      let entry = existing;
      if (!entry) {
        entry = {
          id: `wm-${counterRef.current++}`,
          card,
          mode: "normal",
        };
        registryRef.current.set(backdrop, entry);
      } else if (entry.card !== card) {
        entry.card = card;
      }

      // تطبيق سمات الوضع على الـ DOM بدون تعديل شجرة React للأبناء
      backdrop.setAttribute("data-wm-backdrop", entry.mode);
      card.setAttribute("data-wm-card", entry.mode);

      const cs = window.getComputedStyle(backdrop);
      const parsedZ = parseInt(cs.zIndex || "50", 10);
      const zIndex = Number.isNaN(parsedZ) ? 50 : parsedZ;

      const cardRect = card.getBoundingClientRect();
      nextList.push({
        id: entry.id,
        backdrop,
        card,
        title: extractModalTitle(card),
        mode: entry.mode,
        zIndex,
        rect: {
          top: cardRect.top,
          left: cardRect.left,
          width: cardRect.width,
        },
      });
    }

    // تنظيف النوافذ المغلقة من السجل
    for (const [backdrop, entry] of registryRef.current.entries()) {
      if (!activeBackdrops.has(backdrop) || !document.body.contains(backdrop)) {
        backdrop.removeAttribute("data-wm-backdrop");
        entry.card.removeAttribute("data-wm-card");
        registryRef.current.delete(backdrop);
      }
    }

    setWindows(nextList);
  }, []);

  const scheduleSync = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      syncWindows();
    });
  }, [syncWindows]);

  useEffect(() => {
    syncWindows();

    const mutationObserver = new MutationObserver(() => {
      scheduleSync();
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden"],
    });

    window.addEventListener("resize", scheduleSync);
    window.addEventListener("scroll", scheduleSync, true);

    const interval = window.setInterval(syncWindows, 450);

    return () => {
      mutationObserver.disconnect();
      window.removeEventListener("resize", scheduleSync);
      window.removeEventListener("scroll", scheduleSync, true);
      window.clearInterval(interval);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [syncWindows, scheduleSync]);

  const setWindowMode = useCallback(
    (backdrop: HTMLElement, mode: WindowMode) => {
      const entry = registryRef.current.get(backdrop);
      if (!entry) return;
      entry.mode = mode;
      backdrop.setAttribute("data-wm-backdrop", mode);
      entry.card.setAttribute("data-wm-card", mode);
      syncWindows();
      // إعادة قياس الإحداثيات بعد إعادة تخطيط المتصفح لوضع التكبير/الاستعادة
      requestAnimationFrame(() => syncWindows());
    },
    [syncWindows]
  );

  const handleCloseWindow = useCallback(
    (win: TrackedModal) => {
      win.backdrop.removeAttribute("data-wm-backdrop");
      win.card.removeAttribute("data-wm-card");
      registryRef.current.delete(win.backdrop);

      const closeBtn = findBestCloseButton(win.card, win.backdrop);
      if (closeBtn) {
        closeBtn.click();
      } else {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        win.backdrop.click();
      }

      requestAnimationFrame(() => syncWindows());
    },
    [syncWindows]
  );

  const minimizedWindows = windows.filter((w) => w.mode === "minimized");
  const visibleWindows = windows.filter((w) => w.mode !== "minimized");

  return (
    <div data-global-wm="true">
      <style>{`
        [data-wm-backdrop="normal"] {
          padding-top: 56px !important;
          padding-bottom: 16px !important;
        }
        [data-wm-card="normal"] {
          max-height: calc(100vh - 80px) !important;
          border-top-left-radius: 0 !important;
          border-top-right-radius: 0 !important;
        }
        [data-wm-backdrop="maximized"] {
          position: fixed !important;
          inset: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          padding: 44px 0 0 0 !important;
          margin: 0 !important;
          overflow: hidden !important;
          background-color: #0A192F !important;
          display: flex !important;
          align-items: stretch !important;
          justify-content: stretch !important;
        }
        [data-wm-card="maximized"] {
          position: fixed !important;
          top: 44px !important;
          left: 0 !important;
          right: 0 !important;
          bottom: 0 !important;
          width: 100vw !important;
          max-width: none !important;
          height: calc(100vh - 44px) !important;
          max-height: calc(100vh - 44px) !important;
          margin: 0 !important;
          border-radius: 0 !important;
          border-left-width: 0 !important;
          border-right-width: 0 !important;
          border-bottom-width: 0 !important;
          overflow-y: auto !important;
        }
        [data-wm-backdrop="minimized"] {
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }
      `}</style>

      {/* أشرطة العنوان العلوية لكل نافذة منبثقة نشطة (SAP Fiori / Windows Title Bar) */}
      {visibleWindows.map((win) => {
        const isMaximized = win.mode === "maximized";
        const barTop = isMaximized ? 0 : Math.max(4, win.rect.top - TITLE_BAR_HEIGHT);
        const barLeft = isMaximized ? 0 : Math.max(0, win.rect.left);
        const barWidth = isMaximized ? "100vw" : `${Math.max(260, win.rect.width)}px`;

        if (!isMaximized && win.rect.width < 220) {
          return null;
        }

        return (
          <div
            key={win.id}
            dir="rtl"
            onDoubleClick={() =>
              setWindowMode(win.backdrop, isMaximized ? "normal" : "maximized")
            }
            style={{
              position: "fixed",
              top: `${barTop}px`,
              left: `${barLeft}px`,
              width: barWidth,
              height: `${TITLE_BAR_HEIGHT}px`,
              zIndex: win.zIndex + 2,
            }}
            className={`bg-[#0A192F] border border-[#1E3A8A] ${
              isMaximized ? "rounded-none border-x-0 border-t-0" : "rounded-t-2xl border-b-0"
            } px-3.5 flex items-center justify-between gap-3 shadow-xl select-none`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-md bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center shrink-0">
                <Layers className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-black text-white truncate">{win.title}</span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* زر التصغير */}
              <button
                type="button"
                onClick={() => setWindowMode(win.backdrop, "minimized")}
                title="تصغير النافذة"
                aria-label="تصغير النافذة"
                className="w-7 h-7 rounded-md bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/70 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>

              {/* زر التكبير / الاستعادة */}
              <button
                type="button"
                onClick={() =>
                  setWindowMode(win.backdrop, isMaximized ? "normal" : "maximized")
                }
                title={isMaximized ? "استعادة الحجم الطبيعي" : "تكبير لملء الشاشة"}
                aria-label={isMaximized ? "استعادة الحجم الطبيعي" : "تكبير لملء الشاشة"}
                className="w-7 h-7 rounded-md bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/70 text-slate-300 hover:text-[#C9A227] flex items-center justify-center transition-colors cursor-pointer"
              >
                {isMaximized ? (
                  <Copy className="w-3.5 h-3.5" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
              </button>

              {/* زر الإغلاق الأحمر */}
              <button
                type="button"
                onClick={() => handleCloseWindow(win)}
                title="إغلاق"
                aria-label="إغلاق"
                className="w-7 h-7 rounded-md bg-[#EF4444] hover:bg-red-700 text-white flex items-center justify-center transition-colors shadow-sm cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}

      {/* شريط المهام السفلي للنوافذ المصغرة (Taskbar Dock) */}
      {minimizedWindows.length > 0 && (
        <div
          dir="rtl"
          className="fixed bottom-0 right-4 z-[9995] flex flex-row-reverse items-end gap-2 max-w-[calc(100vw-2rem)] overflow-x-auto"
        >
          {minimizedWindows.map((win) => (
            <div
              key={`${win.id}-dock`}
              onClick={() => setWindowMode(win.backdrop, "normal")}
              className="h-12 overflow-hidden w-72 sm:w-80 shrink-0 bg-[#0A192F] border border-b-0 border-[#1E3A8A] rounded-t-xl px-3 flex items-center justify-between gap-2 shadow-2xl shadow-black/70 cursor-pointer select-none"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
                <span className="text-xs font-bold text-white truncate">{win.title}</span>
              </div>

              <div
                className="flex items-center gap-1 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setWindowMode(win.backdrop, "normal")}
                  title="استعادة النافذة"
                  aria-label="استعادة النافذة"
                  className="w-7 h-7 rounded-md bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/70 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setWindowMode(win.backdrop, "maximized")}
                  title="تكبير"
                  aria-label="تكبير"
                  className="w-7 h-7 rounded-md bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/70 text-slate-300 hover:text-[#C9A227] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Square className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleCloseWindow(win)}
                  title="إغلاق"
                  aria-label="إغلاق"
                  className="w-7 h-7 rounded-md bg-[#EF4444] hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default GlobalWindowControls;
