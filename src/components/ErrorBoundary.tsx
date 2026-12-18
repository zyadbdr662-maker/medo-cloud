import React, { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("ErrorBoundary:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div
            className="p-6 text-center bg-[#112240] border border-[#C9A227]/30 rounded-xl m-4 shadow-lg"
            dir="rtl"
          >
            <h3 className="text-[#C9A227] font-bold mb-2 text-base">
              ⚠️ حدث خطأ في العرض
            </h3>
            <p className="text-slate-300 text-sm mb-3">
              لا يمكن عرض هذه الشاشة حالياً.
            </p>
            {this.state.error?.message && (
              <p className="text-xs text-rose-300 bg-[#0A192F] border border-rose-500/30 rounded-lg px-3 py-2 mb-4 font-mono break-words">
                {this.state.error.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, error: undefined })}
              className="bg-[#C9A227] hover:bg-[#b59020] text-[#0A192F] font-bold text-xs px-5 py-2.5 rounded-lg transition cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        )
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
