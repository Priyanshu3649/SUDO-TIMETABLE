import { Code2, Compass, GraduationCap, Sliders, User } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router";

import { startGuidedTour } from "@/components/ui/guided-tour";
import { HelpTip, getPageHelp } from "@/components/ui/help-tip";
import { useDeveloperMode } from "@/features/preferences/developer-mode-context";
import { cn } from "@/lib/utils";

import { SchoolSwitcher } from "./school-switcher";
import { ProfileMenu } from "./profile-menu";
import { RoleSwitcher } from "./role-switcher";
import {
  TOP_MENUS,
  getActiveMenuId,
  filterMenusByRole,
  filterDropdownGroups,
  type TopMenu,
} from "./nav-config";
import type { AuthRole } from "@/features/auth/auth-types";

/** Single dropdown panel for one top-menu item (rendered in a Portal so it floats above everything) */
function TopMenuDropdown({
  menu,
  role,
  anchorRect,
  onMouseEnter,
  onMouseLeave,
  onClose,
}: {
  menu: TopMenu;
  role: AuthRole | null | undefined;
  anchorRect: DOMRect | null;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onClose: () => void;
}) {
  const groups = filterDropdownGroups(menu.dropdownGroups, role);
  if (groups.length === 0 || !anchorRect) return null;

  const left = Math.max(8, Math.min(anchorRect.left, window.innerWidth - 236));
  const top = anchorRect.bottom - 2;

  return createPortal(
    <div
      style={{ position: "fixed", top, left, zIndex: 9999 }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="pt-[2px]"
    >
      <div className="min-w-[228px] max-h-[80vh] overflow-y-auto border border-[#B8C4CC] bg-white shadow-2xl">
        {groups.map((group, gi) => (
          <div key={group.id}>
            {group.label && (
              <div className="bg-[#EAF4F6] border-b border-[#D9D9D9] px-3 py-1">
                <span className="text-[9px] font-semibold uppercase tracking-widest text-[#555F68]">
                  {group.label}
                </span>
              </div>
            )}
            {group.items.map((item) => (
              <NavLink
                key={item.id}
                to={item.href}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 px-3 py-1.5 text-xs text-[#111827] hover:bg-[#EAF4F6] hover:text-[#2454D7] border-b border-[#D9D9D9] last:border-0",
                    isActive && "bg-[#EAF4F6] text-[#2454D7] font-semibold",
                  )
                }
              >
                {item.icon && <item.icon size={13} className="shrink-0 text-[#555F68]" />}
                {item.label}
              </NavLink>
            ))}
            {gi < groups.length - 1 && <div className="h-0.5 bg-[#D9D9D9] my-0.5" />}
          </div>
        ))}
      </div>
    </div>,
    document.body,
  );
}

/** One top-menu button with hover dropdown */
function TopMenuItem({
  menu,
  isActive,
  isOpen,
  onOpen,
  onCancelClose,
  onScheduleClose,
  onCloseImmediate,
  role,
}: {
  menu: TopMenu;
  isActive: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onCancelClose: () => void;
  onScheduleClose: () => void;
  onCloseImmediate: () => void;
  role: AuthRole | null | undefined;
}) {
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const hasChildren = filterDropdownGroups(menu.dropdownGroups, role).length > 0;

  const openWithRect = () => {
    onCancelClose();
    if (triggerRef.current) {
      setAnchorRect(triggerRef.current.getBoundingClientRect());
    }
    onOpen();
  };

  return (
    <div
      ref={triggerRef}
      className="relative h-full flex"
      onMouseEnter={openWithRect}
      onMouseLeave={onScheduleClose}
    >
      {menu.href ? (
        <Link
          to={menu.href}
          className={cn(
            "flex items-center gap-1.5 px-3 h-full text-xs font-medium whitespace-nowrap transition-colors border-b-2",
            isActive
              ? "border-white text-white bg-white/10"
              : "border-transparent text-blue-100 hover:text-white hover:bg-white/8",
          )}
          onClick={onCloseImmediate}
        >
          <menu.icon size={13} />
          {menu.label}
          {hasChildren && (
            <span className={cn("text-[8px] transition-transform", isOpen && "rotate-180")}>▼</span>
          )}
        </Link>
      ) : (
        <button
          className={cn(
            "flex items-center gap-1.5 px-3 h-full text-xs font-medium whitespace-nowrap transition-colors border-b-2",
            isActive
              ? "border-white text-white bg-white/10"
              : "border-transparent text-blue-100 hover:text-white hover:bg-white/8",
          )}
          onClick={openWithRect}
          type="button"
        >
          <menu.icon size={13} />
          {menu.label}
          {hasChildren && (
            <span className={cn("text-[8px] transition-transform", isOpen && "rotate-180")}>▼</span>
          )}
        </button>
      )}

      {isOpen && hasChildren && (
        <TopMenuDropdown
          menu={menu}
          role={role}
          anchorRect={anchorRect}
          onMouseEnter={onCancelClose}
          onMouseLeave={onScheduleClose}
          onClose={onCloseImmediate}
        />
      )}
    </div>
  );
}

/** Permanent horizontal primary navigation bar */
export function TopNav({ role }: { role: AuthRole | null | undefined }) {
  const location = useLocation();
  const activeMenuId = getActiveMenuId(location.pathname);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menus = filterMenusByRole(TOP_MENUS, role);
  const { canUseDeveloperView, isDeveloperView, setViewMode, setCustomizerOpen } = useDeveloperMode();
  const pageHelp = getPageHelp(location.pathname);

  const cancelClose = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpenMenuId(null), 220);
  };

  const closeImmediate = () => {
    cancelClose();
    setOpenMenuId(null);
  };

  // Close on route change
  useEffect(() => { setOpenMenuId(null); }, [location.pathname]);

  // Close on Escape
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenMenuId(null); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  return (
    <header className="sticky top-0 z-40 h-10 flex items-stretch bg-[#26394B] border-b border-[#1a3a52] select-none">
      {/* Logo */}
      <Link
        to="/dashboard"
        className="flex items-center gap-2 px-3 border-r border-[#3a5a72] shrink-0"
      >
        <span className="flex h-6 w-6 items-center justify-center bg-[#2454D7] shrink-0">
          <GraduationCap size={13} className="text-white" />
        </span>
        <span className="text-xs font-bold text-white whitespace-nowrap hidden sm:block">
          Sudo Timetable
        </span>
      </Link>

      {/* Top menu items — scrollable on small screens */}
      <nav className="flex flex-1 items-stretch overflow-x-auto scrollbar-hide" aria-label="Primary navigation">
        {menus.map((menu) => (
          <TopMenuItem
            key={menu.id}
            menu={menu}
            isActive={menu.id === activeMenuId}
            isOpen={openMenuId === menu.id}
            onOpen={() => {
              cancelClose();
              setOpenMenuId(menu.id);
            }}
            onCancelClose={cancelClose}
            onScheduleClose={scheduleClose}
            onCloseImmediate={closeImmediate}
            role={role}
          />
        ))}
      </nav>

      {/* Right side controls */}
      <div className="flex items-center gap-2 px-2 border-l border-[#3a5a72] shrink-0">
        {canUseDeveloperView && (
          <div className="hidden md:flex items-center gap-1 rounded border border-[#3a5a72] bg-[#1b2b3a] p-0.5 text-[10px]">
            <button
              type="button"
              onClick={() => setViewMode("user")}
              className={cn(
                "flex items-center gap-1 rounded px-1.5 py-0.5 font-medium transition-colors",
                !isDeveloperView ? "bg-[#2454D7] text-white" : "text-blue-200 hover:text-white",
              )}
              title="Standard User View"
            >
              <User size={10} />
              User
            </button>
            <button
              type="button"
              onClick={() => setViewMode("developer")}
              className={cn(
                "flex items-center gap-1 rounded px-1.5 py-0.5 font-medium transition-colors",
                isDeveloperView ? "bg-amber-500 text-[#111827]" : "text-blue-200 hover:text-white",
              )}
              title="Super Admin Developer View (resize panels & customize colors)"
            >
              <Code2 size={10} />
              Dev
            </button>
            {isDeveloperView && (
              <button
                type="button"
                onClick={() => setCustomizerOpen(true)}
                className="flex items-center gap-1 rounded bg-white/15 px-1.5 py-0.5 font-medium text-white hover:bg-white/25"
                title="Customize layout & subject colors"
              >
                <Sliders size={10} />
                Customize
              </button>
            )}
          </div>
        )}
        <div className="hidden sm:block">
          <SchoolSwitcher />
        </div>
        <RoleSwitcher />
        <button
          type="button"
          onClick={startGuidedTour}
          title="Start Interactive Walkthrough Tour"
          className="hidden sm:inline-flex items-center gap-1 rounded border border-white/30 bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-white/20"
        >
          <Compass size={11} />
          Tour
        </button>
        <HelpTip {...pageHelp} light />
        <ProfileMenu />
      </div>
    </header>
  );
}
