import { AlertTriangle, RefreshCw } from "lucide-react";
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  sectionName?: string;
}

interface State {
  hasError: boolean;
  message: string;
}

/** Isolates unexpected runtime errors to a single section with a clear retry action. */
export class SectionErrorBoundary extends Component<Props, State> {
  public override state: State = { hasError: false, message: "" };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error." };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[SectionErrorBoundary${this.props.sectionName ? `: ${this.props.sectionName}` : ""}]`, error, info);
  }

  public override render() {
    if (this.state.hasError) {
      return (
        <div className="border border-red-300 bg-red-50 p-6 text-center" role="alert">
          <AlertTriangle size={28} className="mx-auto mb-2 text-red-600" aria-hidden="true" />
          <p className="text-sm font-semibold text-red-900">
            {this.props.sectionName ? `${this.props.sectionName} failed to render` : "Something went wrong"}
          </p>
          <p className="mx-auto mt-1 max-w-md text-xs text-red-700">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: "" })}
            className="mt-3 inline-flex items-center gap-1.5 border border-red-400 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            <RefreshCw size={12} />
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
