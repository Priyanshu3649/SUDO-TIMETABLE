/**
 * YatraSathiShell — page-level layout wrapper.
 * Does NOT render any navigation bars. The AppShell handles TopNav + Sidebar.
 * This component only provides the action toolbar, right panel, and status footer.
 */
import { ChevronRight, Command, GripVertical, Home, Sliders } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";

import { TOP_MENUS, getActiveMenuId } from "@/components/layout/nav-config";
import { HelpTip, getPageHelp } from "@/components/ui/help-tip";
import { useDeveloperMode } from "@/features/preferences/developer-mode-context";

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
  const location = useLocation();
  const pageHelp = getPageHelp(location.pathname);
  const { isDeveloperView, state, setRightPanelWidth, setCustomizerOpen } = useDeveloperMode();

  const activeMenuId = getActiveMenuId(location.pathname);
  const activeMenu = TOP_MENUS.find((m) => m.id === activeMenuId);
  const activeSubItem = activeMenu?.dropdownGroups
    .flatMap((g) => g.items)
    .find((item) => item.href === location.pathname);

  const openCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
  };

  const startRightResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = state.rightPanelWidth;
    const onMove = (moveEvt: MouseEvent) => {
      setRightPanelWidth(startWidth - (moveEvt.clientX - startX));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div className="flex min-h-full flex-col bg-[#C9DFEF]">
      {/* Breadcrumb & Quick Command Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#B8C4CC] bg-[#DCEAF4] px-3 py-1 text-[11px] text-[#374151]">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1 min-w-0 truncate">
          <Link to="/dashboard" className="inline-flex items-center gap-1 font-medium text-[#2454D7] hover:underline shrink-0">
            <Home size={11} />
            <span className="hidden sm:inline">Home</span>
          </Link>
          {activeMenu && (
            <>
              <ChevronRight size={11} className="text-[#64748B] shrink-0" />
              <span className="truncate font-medium text-[#1E3A5F]">{activeMenu.label}</span>
            </>
          )}
          {activeSubItem && activeSubItem.label !== activeMenu?.label && (
            <>
              <ChevronRight size={11} className="text-[#64748B] shrink-0" />
              <span className="truncate font-semibold text-[#111827]">{activeSubItem.label}</span>
            </>
          )}
        </nav>
        <button
          type="button"
          onClick={openCommandPalette}
          title="Open Command Palette (Ctrl+K / Cmd+K)"
          className="inline-flex shrink-0 items-center gap-1 border border-[#B8C4CC] bg-white px-2 py-0.5 text-[10px] font-medium text-[#374151] hover:border-[#2454D7] hover:text-[#2454D7]"
        >
          <Command size={10} />
          <span className="hidden sm:inline">Quick Jump</span>
          <kbd className="rounded bg-[#EEF2F6] px-1 text-[9px] font-semibold text-[#475569]">⌘K</kbd>
        </button>
      </div>

      {/* Optional action toolbar */}
      {(toolbarActions || isDeveloperView) && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#B8C4CC] bg-[#EAF4F6] px-3 py-1.5">
          <div className="flex flex-1 flex-wrap items-center gap-1.5 min-w-0">
            {toolbarActions}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isDeveloperView && (
              <button
                type="button"
                onClick={() => setCustomizerOpen(true)}
                className="inline-flex items-center gap-1 rounded border border-amber-500 bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-[#111827] hover:bg-amber-200"
              >
                <Sliders size={10} />
                Customize View
              </button>
            )}
            <HelpTip {...pageHelp} />
          </div>
        </div>
      )}

      {/* Main content + optional right panel */}
      <div className="flex flex-1 flex-col lg:flex-row gap-2 p-2 min-h-0">
        <div className="min-w-0 flex-1">{children}</div>
        {rightPanel && (
          <aside
            style={{ "--right-panel-w": `${state.rightPanelWidth}px` } as React.CSSProperties}
            className="relative w-full lg:w-[var(--right-panel-w)] shrink-0 border border-[#B8C4CC] bg-[#EAF4F6] p-2"
          >
            {isDeveloperView && (
              <div
                onMouseDown={startRightResize}
                title="Drag horizontally to resize panel"
                className="hidden lg:flex absolute top-0 left-0 bottom-0 w-2.5 cursor-grab active:cursor-grabbing items-center justify-center bg-amber-400/20 hover:bg-amber-400/50 transition-colors"
              >
                <GripVertical size={10} className="text-amber-800" />
              </div>
            )}
            <div className={isDeveloperView ? "lg:pl-1.5" : ""}>{rightPanel}</div>
          </aside>
        )}
      </div>

      {/* Status footer */}
      {footerText && (
        <footer className="fixed bottom-[52px] lg:bottom-0 left-0 right-0 z-20 border-t border-[#3E464D] bg-[#555F68] px-3 py-1 text-[11px] text-white shrink-0 truncate">
          {footerText}
        </footer>
      )}
    </div>
  );
}
