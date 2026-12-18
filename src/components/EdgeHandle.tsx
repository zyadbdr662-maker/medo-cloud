import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";

const EXCLUDED_PATHS = new Set(["/", "/login", "/tenant", "/signup"]);

export const EdgeHandle: React.FC = () => {
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleSidebarState = (event: Event) => {
      try {
        const customEvt = event as CustomEvent<{ isOpen?: boolean }>;
        if (typeof customEvt?.detail?.isOpen === "boolean") {
          setIsSidebarOpen(customEvt.detail.isOpen);
        }
      } catch {
        // تجاهل أي خطأ في قراءة حالة القائمة
      }
    };

    try {
      window.addEventListener("medo-sidebar-state", handleSidebarState);
    } catch {
      return;
    }

    return () => {
      try {
        window.removeEventListener("medo-sidebar-state", handleSidebarState);
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  const pathname = location.pathname || "";
  if (EXCLUDED_PATHS.has(pathname) || isSidebarOpen) {
    return null;
  }

  const handleOpen = () => {
    try {
      window.dispatchEvent(new CustomEvent("medo-sidebar-open"));
    } catch {
      // تجاهل أي خطأ في إطلاق الحدث
    }
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      aria-label="فتح القائمة الجانبية"
      title="فتح القائمة"
      className="fixed top-1/2 -translate-y-1/2 right-0 z-40 w-[24px] h-[60px] rounded-l-full bg-[#C9A227] hover:bg-[#F59E0B] active:bg-[#F59E0B] border-l-2 border-[#C9A227] text-[#0A192F] font-black text-base leading-none flex items-center justify-center shadow-md hover:shadow-lg hover:scale-110 active:scale-110 transition-all duration-200 touch-manipulation cursor-pointer select-none print:hidden"
    >
      <span aria-hidden="true" className="-mr-0.5 tracking-tighter">
        ‹‹
      </span>
    </button>
  );
};

export default EdgeHandle;
