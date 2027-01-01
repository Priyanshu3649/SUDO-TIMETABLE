import { Component, type ErrorInfo, type ReactNode } from "react";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error" };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#C9DFEF] p-6">
          <div className="w-full max-w-md border border-[#B8C4CC] bg-white p-5 shadow-lg">
            <h1 className="text-base font-bold text-red-700">Something went wrong</h1>
            <p className="mt-2 text-xs text-[#374151]">{this.state.message}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => window.location.assign("/dashboard")}
                className="bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="border border-[#B8C4CC] px-3 py-1.5 text-xs font-semibold"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
