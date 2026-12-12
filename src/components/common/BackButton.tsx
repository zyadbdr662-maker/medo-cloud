import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";

interface BackButtonProps {
  label?: string;
  fallbackPath?: string;
  className?: string;
  onClick?: () => void;
  variant?: "pill" | "close";
}

export const BackButton: React.FC<BackButtonProps> = ({
  label = "رجوع",
  fallbackPath = "/erp",
  className = "",
  onClick,
  variant = "pill",
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }

    if (
      typeof window !== "undefined" &&
      (window.location.pathname === "/erp" || window.location.pathname === "/app")
    ) {
      window.dispatchEvent(new CustomEvent("navigate_app_tab", { detail: "DASHBOARD" }));
      return;
    }

    const safeFallback = fallbackPath && fallbackPath !== "/" ? fallbackPath : "/erp";
    const hasHistory =
      window.history.length > 1 &&
      !(
        window.history.state &&
        typeof window.history.state.idx === "number" &&
        window.history.state.idx <= 0
      );

    if (hasHistory) {
      navigate(-1);
      window.setTimeout(() => {
        if (window.location.pathname === "/") {
          navigate(safeFallback, { replace: true });
        }
      }, 60);
    } else {
      navigate(safeFallback, { replace: true });
    }
  };

  if (variant === "close") {
    return (
      <button
        type="button"
        onClick={handleBack}
        aria-label="رجوع وإغلاق"
        title="رجوع للصفحة السابقة"
        className={`inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#112240] text-[#C9A227] hover:text-white hover:bg-[#1E3A8A]/50 border border-[#C9A227]/35 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] ${className}`}
      >
        <X className="w-5 h-5" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#C9A227]/35 text-[#C9A227] hover:text-white text-xs font-bold whitespace-nowrap transition-colors min-h-[40px] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A227] ${className}`}
    >
      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
};

export default BackButton;

