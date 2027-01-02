import { AlertTriangle, RefreshCw, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

/** Consistent empty state telling the user what is missing and what to do next. */
export const EmptyState = ({ icon: Icon, title, description, action }: EmptyStateProps) => (
  <div className="border border-dashed border-[#B8C4CC] bg-white/70 p-6 sm:p-8 text-center">
    <Icon size={32} className="mx-auto mb-2 text-[#94A3B8]" aria-hidden="true" />
    <p className="text-sm font-semibold text-[#111827]">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-xs text-[#555F68]">{description}</p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

/** Consistent error state explaining what happened with a single clear retry action. */
export const ErrorState = ({
  title = "Unable to load data",
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) => (
  <div className="border border-red-300 bg-red-50 p-5 text-center" role="alert">
    <AlertTriangle size={28} className="mx-auto mb-2 text-red-600" aria-hidden="true" />
    <p className="text-sm font-semibold text-red-900">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-xs text-red-700">{description}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center gap-1.5 border border-red-400 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
      >
        <RefreshCw size={12} />
        Try Again
      </button>
    )}
  </div>
);
