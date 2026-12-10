import React, { useState, useRef, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, GripVertical, MoreVertical } from "lucide-react";

interface FabAction {
  id: string;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  color?: "amber" | "blue" | "slate" | "emerald" | "rose" | "purple";
}

interface DraggableFabBarProps {
  actions: FabAction[];
  storageKey?: string;
  defaultPosition?: { x: number; y: number };
}

type Edge = "left" | "right" | null;

const colorMap = {
  amber: "text-amber-400 bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20 hover:border-amber-400",
  blue: "text-[#60A5FA] bg-[#0A6ED1]/10 border-[#0A6ED1]/30 hover:bg-[#0A6ED1]/20 hover:border-[#0A6ED1]",
  emerald: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30 hover:bg-emerald-500/20 hover:border-emerald-400",
  rose: "text-rose-400 bg-rose-500/10 border-rose-500/30 hover:bg-rose-500/20 hover:border-rose-400",
  slate: "text-slate-400 bg-slate-500/10 border-slate-500/30 hover:bg-slate-500/20 hover:border-slate-400",
  purple: "text-purple-400 bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20 hover:border-purple-400",
};

export const DraggableFabBar: React.FC<DraggableFabBarProps> = ({
  actions,
  storageKey = "medo_fab_position",
  defaultPosition = { x: 16, y: 200 },
}) => {
  const [position, setPosition] = useState(() => {
    if (typeof window === "undefined") return defaultPosition;
    try {
      const stored = localStorage.getItem(storageKey);
      return stored ? JSON.parse(stored) : defaultPosition;
    } catch {
      return defaultPosition;
    }
  });
  const [isDragging, setIsDragging] = useState(false);
  const [snappedEdge, setSnappedEdge] = useState<Edge>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const barRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef({ x: 0, y: 0, posX: 0, posY: 0 });
  const hasMovedRef = useRef(false);

  const persistPosition = useCallback(
    (pos: { x: number; y: number }) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(pos));
      } catch {}
    },
    [storageKey]
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!barRef.current) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: position.x,
      posY: position.y,
    };
    hasMovedRef.current = false;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      hasMovedRef.current = true;
    }
    const newX = Math.max(10, Math.min(window.innerWidth - 70, dragStartRef.current.posX + dx));
    const newY = Math.max(70, Math.min(window.innerHeight - 100, dragStartRef.current.posY + dy));
    setPosition({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDragging) return;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}

    const screenWidth = window.innerWidth;
    const threshold = screenWidth / 2;
    if (position.x < threshold - 50) {
      const newPos = { x: 16, y: position.y };
      setPosition(newPos);
      setSnappedEdge("left");
      persistPosition(newPos);
    } else if (position.x > threshold + 50) {
      const newPos = { x: screenWidth - 64, y: position.y };
      setPosition(newPos);
      setSnappedEdge("right");
      persistPosition(newPos);
    } else {
      persistPosition(position);
    }
  };

  const toggleExpand = () => {
    if (!hasMovedRef.current) {
      setIsExpanded(!isExpanded);
    }
  };

  return (
    <div
      ref={barRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        touchAction: "none",
      }}
      className="fixed top-0 left-0 z-40 flex flex-col items-center select-none cursor-grab active:cursor-grabbing transition-transform duration-75"
    >
      <div className="bg-[#0A192F]/95 backdrop-blur-xl border border-[#1E3A5F] rounded-2xl shadow-2xl p-1.5 flex flex-col items-center gap-1.5">
        <div
          onClick={toggleExpand}
          className="w-full py-1 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer border-b border-[#1E3A5F]/50"
          title="اسحب للتحريك أو انقر للطي/التوسيع"
        >
          <GripVertical className="w-4 h-4" />
        </div>

        {isExpanded ? (
          <div className="flex flex-col gap-1.5">
            {actions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  act.onClick();
                }}
                title={act.label}
                className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                  act.color ? colorMap[act.color] : colorMap.blue
                }`}
                style={{ touchAction: "manipulation" }}
              >
                {act.icon}
              </button>
            ))}
          </div>
        ) : null}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          title={isExpanded ? "طي القائمة" : "توسيع القائمة"}
          className="w-full h-7 rounded-lg bg-[#112240] hover:bg-[#1E3A5F] text-slate-300 border border-[#1E3A5F] flex items-center justify-center transition-colors cursor-pointer"
        >
          <MoreVertical className="w-4 h-4 text-[#0A6ED1]" />
        </button>
      </div>
    </div>
  );
};

export default DraggableFabBar;
