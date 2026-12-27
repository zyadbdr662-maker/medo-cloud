import React, { useEffect } from "react";
import { useLocation } from "react-router-dom";

const EXCLUDED_PATHS = new Set(["/", "/login", "/tenant", "/signup"]);

export const EdgeSwipeHandler: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const pathname = location.pathname || "";
    if (EXCLUDED_PATHS.has(pathname)) {
      return;
    }

    // يعمل على أجهزة اللمس / الهاتف فقط
    const isTouchDevice =
      (typeof navigator !== "undefined" && navigator.maxTouchPoints > 0) ||
      (typeof navigator !== "undefined" &&
        /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ""));

    if (!isTouchDevice) {
      return;
    }

    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let isEdgeTracking = false;

    const handleTouchStart = (e: TouchEvent) => {
      try {
        if (!e.touches || e.touches.length !== 1) {
          isEdgeTracking = false;
          return;
        }
        const touch = e.touches[0];
        const edgeDistance = window.innerWidth - touch.clientX;
        if (edgeDistance <= 30 && edgeDistance >= 0) {
          startX = touch.clientX;
          startY = touch.clientY;
          lastX = touch.clientX;
          lastY = touch.clientY;
          isEdgeTracking = true;
        } else {
          isEdgeTracking = false;
        }
      } catch {
        isEdgeTracking = false;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      try {
        if (!isEdgeTracking || !e.touches || e.touches.length !== 1) return;
        const touch = e.touches[0];
        lastX = touch.clientX;
        lastY = touch.clientY;

        const deltaX = startX - lastX;
        const deltaY = lastY - startY;

        if (Math.abs(deltaY) < 80 && deltaX > 15 && Math.abs(deltaX) > Math.abs(deltaY)) {
          // عدم استدعاء preventDefault لتفادي تعطيل التمرير الأصلي للمتصفح
        }
      } catch {
        // تجاهل أي خطأ في مستمع اللمس
      }
    };

    const handleTouchEnd = () => {
      try {
        if (!isEdgeTracking) return;
        const deltaX = lastX - startX;
        const deltaY = lastY - startY;

        // السحب من الحافة اليمنى نحو اليسار (RTL)
        if (Math.abs(deltaY) < 80 && Math.abs(deltaX) > 60 && deltaX < 0) {
          window.dispatchEvent(new CustomEvent("medo-sidebar-open"));
        }
      } catch {
        // تجاهل أي خطأ في إطلاق الحدث
      } finally {
        isEdgeTracking = false;
      }
    };

    try {
      document.addEventListener("touchstart", handleTouchStart, { passive: true });
      document.addEventListener("touchmove", handleTouchMove, { passive: true });
      document.addEventListener("touchend", handleTouchEnd, { passive: true });
      document.addEventListener("touchcancel", handleTouchEnd, { passive: true });
    } catch {
      return;
    }

    return () => {
      try {
        document.removeEventListener("touchstart", handleTouchStart);
        document.removeEventListener("touchmove", handleTouchMove);
        document.removeEventListener("touchend", handleTouchEnd);
        document.removeEventListener("touchcancel", handleTouchEnd);
      } catch {
        // ignore cleanup errors
      }
    };
  }, [location.pathname]);

  return null;
};

export default EdgeSwipeHandler;
