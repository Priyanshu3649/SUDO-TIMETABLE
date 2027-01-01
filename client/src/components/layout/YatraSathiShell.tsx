/**
 * YatraSathiShell — page-level layout wrapper.
 * Does NOT render any navigation bars. The AppShell handles TopNav + Sidebar.
 * This component only provides the action toolbar, right panel, and status footer.
 */
import type { ReactNode } from "react";

interface YatraSathiShellProps {
  /** @deprecated — no-op, navigation is handled by AppShell */
  appName?: string;
  /** @deprecated — no-op */
  sessionLabel?: string;
  /** @deprecated — no-op */
  userLabel?: string;
  /** @deprecated — no-op, navigation is handled by AppShell */
  navItems?: unknown[];
  /** Optional action toolbar below the breadcrumb bar */
  toolbarActions?: ReactNode;
  /** Optional right-side filter / info panel */
  rightPanel?: ReactNode;
  /** Status bar text at the bottom of the page */
  footerText?: string;
  children: ReactNode;
}

export function YatraSathiShell({
  toolbarActions,
  rightPanel,
  footerText,
  children,
}: YatraSathiShellProps) {
  return (
    <div className="flex min-h-full flex-col bg-[#C9DFEF]">
      {/* Optional action toolbar */}
      {toolbarActions && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#B8C4CC] bg-[#EAF4F6] px-3 py-1.5">
          {toolbarActions}
        </div>
      )}

      {/* Main content + optional right panel */}
      <div className="flex flex-1 gap-2 p-2 min-h-0">
        <div className="min-w-0 flex-1">{children}</div>
        {rightPanel && (
          <aside className="w-60 shrink-0 border border-[#B8C4CC] bg-[#EAF4F6] p-2">
            {rightPanel}
          </aside>
        )}
      </div>

      {/* Status footer */}
      {footerText && (
        <footer className="fixed bottom-0 left-0 right-0 z-20 border-t border-[#3E464D] bg-[#555F68] px-3 py-1 text-[11px] text-white shrink-0">
          {footerText}
        </footer>
      )}
    </div>
  );
}
