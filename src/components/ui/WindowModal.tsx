import React, { useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";

export interface WindowModalProps {
  isOpen?: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  headerActions?: React.ReactNode;
  maxWidthClass?: string;
  zIndexClass?: string;
  closeOnBackdrop?: boolean;
  defaultMaximized?: boolean;
  className?: string;
  bodyClassName?: string;
}

export const WindowModal: React.FC<WindowModalProps> = ({
  isOpen = true,
  onClose,
  title,
  subtitle,
  icon,
  children,
  footer,
  headerActions,
  maxWidthClass = "max-w-2xl",
  zIndexClass = "z-50",
  closeOnBackdrop = true,
  defaultMaximized = false,
  className = "",
  bodyClassName = "",
}) => {
  const [isMaximized, setIsMaximized] = useState<boolean>(defaultMaximized);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setIsMinimized(false);
      setIsMaximized(defaultMaximized);
    }
  }, [isOpen, defaultMaximized]);

  useEffect(() => {
    if (!isOpen || isMinimized || typeof document === "undefined") return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyTouchAction = document.body.style.touchAction;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow || "";
      document.body.style.touchAction = prevBodyTouchAction || "";
      document.documentElement.style.overflow = prevHtmlOverflow || "";
    };
  }, [isOpen, isMinimized]);

  useEffect(() => {
    if (!isOpen || isMinimized) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isMinimized, onClose]);

  if (!isOpen) return null;

  // زر التكبير / الاستعادة
  const toggleMaximize = () => {
    setIsMinimized(false);
    setIsMaximized((prev) => !prev);
  };

  // زر التصغير إلى شريط المهام السفلي
  const toggleMinimize = () => {
    setIsMaximized(false);
    setIsMinimized((prev) => !prev);
  };

  // وضع التصغير: شريط مهام عائم في أسفل الشاشة دون حجب الواجهة الخلفية
  if (isMinimized) {
    return (
      <div
        dir="rtl"
        role="dialog"
        aria-modal="false"
        data-window-modal="true"
        className={`h-12 overflow-hidden fixed bottom-0 right-4 ${zIndexClass} w-80 sm:w-96 bg-[#112240] border border-b-0 border-[#1E3A8A] rounded-t-xl shadow-2xl shadow-black/60`}
      >
        <div
          onClick={toggleMinimize}
          className="h-12 px-3 bg-[#0A192F] flex items-center justify-between gap-2 cursor-pointer select-none border-b border-[#1E3A8A]/70"
        >
          <div className="flex items-center gap-2 min-w-0">
            {icon && <span className="text-[#C9A227] shrink-0">{icon}</span>}
            <span className="text-xs font-bold text-white truncate">{title}</span>
          </div>

          <div
            className="flex items-center gap-1 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={toggleMinimize}
              title="استعادة النافذة"
              aria-label="استعادة النافذة"
              className="w-7 h-7 rounded-md bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/70 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleMaximize}
              title="تكبير"
              aria-label="تكبير"
              className="w-7 h-7 rounded-md bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/70 text-slate-300 hover:text-[#C9A227] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Square className="w-3 h-3" />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="إغلاق"
              aria-label="إغلاق"
              className="w-7 h-7 rounded-md bg-[#EF4444] hover:bg-red-700 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // الوضع العادي أو وضع ملء الشاشة (Maximized)
  return (
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      data-window-modal="true"
      onClick={() => {
        if (closeOnBackdrop && !isMaximized) {
          onClose();
        }
      }}
      className={
        isMaximized
          ? `w-full h-full fixed inset-0 ${zIndexClass} bg-[#0A192F]`
          : `fixed inset-0 ${zIndexClass} bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain`
      }
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-[#112240] border border-[#1E3A8A] shadow-2xl flex flex-col overflow-hidden transition-all duration-150 ${
          isMaximized
            ? "w-full h-full fixed inset-0 z-50 rounded-none border-0"
            : `w-full ${maxWidthClass} max-h-[90vh] rounded-2xl my-auto`
        } ${className}`}
      >
        {/* شريط العنوان العلوي (SAP Fiori / Windows Title Bar) */}
        <div
          onDoubleClick={toggleMaximize}
          className="h-12 px-4 bg-[#0A192F] border-b border-[#1E3A8A] flex items-center justify-between gap-3 shrink-0 select-none"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <div className="w-7 h-7 rounded-lg bg-[#112240] border border-[#C9A227]/40 text-[#C9A227] flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-black text-white truncate">
                {title}
              </h3>
              {subtitle && (
                <div className="text-[10px] text-slate-400 truncate">
                  {subtitle}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {headerActions && <div className="ml-1.5">{headerActions}</div>}

            {/* زر التصغير */}
            <button
              type="button"
              onClick={toggleMinimize}
              title="تصغير النافذة"
              aria-label="تصغير النافذة"
              className="w-7 h-7 rounded-md bg-[#112240] hover:bg-[#1E3A8A] border border-[#1E3A8A]/70 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            {/* زر التكبير / الاستعادة */}
            <button
              type="button"
              onClick={toggleMaximize}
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
              onClick={onClose}
              title="إغلاق"
              aria-label="إغلاق"
              className="w-7 h-7 rounded-md bg-[#EF4444] hover:bg-red-700 text-white flex items-center justify-center transition-colors shadow-sm cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* محتوى النافذة */}
        <div
          className={`flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 text-slate-100 ${bodyClassName}`}
        >
          {children}
        </div>

        {/* تذييل النافذة (اختياري) */}
        {footer && (
          <div className="px-4 sm:px-5 py-3 bg-[#0A192F]/80 border-t border-[#1E3A8A] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default WindowModal;
