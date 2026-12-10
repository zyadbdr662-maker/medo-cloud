import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ModuleErrorBoundaryProps {
  children: React.ReactNode;
  moduleName?: string;
  compact?: boolean;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: "",
    };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "خطأ غير متوقع في الوحدة",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.warn(
      `[ModuleErrorBoundary:${this.props.moduleName || "Module"}] Caught error safely:`,
      error,
      info?.componentStack
    );
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.compact) {
        return (
          <div
            className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-amber-950/60 border border-amber-700/40 text-amber-200 text-[11px]"
            dir="rtl"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>تعذر عرض {this.props.moduleName || "الوحدة"}</span>
            <button
              type="button"
              onClick={this.handleRetry}
              className="text-amber-300 hover:text-white underline font-bold cursor-pointer"
            >
              إعادة
            </button>
          </div>
        );
      }

      return (
        <div
          className="rounded-2xl bg-[#112240]/90 border border-amber-500/40 p-4 text-right flex items-center justify-between gap-3"
          dir="rtl"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-200">
                تم عزل خطأ في وحدة ({this.props.moduleName || "الإضافة"}) — النظام يعمل بأمان
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">{this.state.errorMessage}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={this.handleRetry}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs font-bold transition cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ModuleErrorBoundary;
