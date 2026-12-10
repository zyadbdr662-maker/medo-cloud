import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";

interface BackButtonProps {
  label?: string;
  fallbackPath?: string;
  className?: string;
  onClick?: () => void;
}

export const BackButton: React.FC<BackButtonProps> = ({
  label = "رجوع",
  fallbackPath = "/erp",
  className = "",
  onClick,
}) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onClick) {
      onClick();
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

  return (
    <button
      type="button"
      onClick={handleBack}
      className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#112240] hover:bg-[#1E3A8A]/60 border border-[#1E3A8A]/50 text-slate-200 text-xs font-bold whitespace-nowrap transition-colors min-h-[40px] cursor-pointer shrink-0 ${className}`}
    >
      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
      <span>{label}</span>
    </button>
  );
};

export default BackButton;
