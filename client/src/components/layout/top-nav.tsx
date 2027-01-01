import { GraduationCap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";

import { useSchool } from "@/features/schools/school-context";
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

/** Single dropdown panel for one top-menu item */
function TopMenuDropdown({
  menu,
  role,
  onClose,
}: {
  menu: TopMenu;
  role: AuthRole | null | undefined;
  onClose: () => void;
}) {
  const groups = filterDropdownGroups(menu.dropdownGroups, role);
  if (groups.length === 0) return null;

  return (
    <div className="absolute left-0 top-full z-50 min-w-[220px] border border-[#B8C4CC] bg-white shadow-xl">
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
  );
}

/** One top-menu button with hover dropdown */
function TopMenuItem({
  menu,
  isActive,
  isOpen,
  onOpen,
  onClose,
  role,
}: {
  menu: TopMenu;
  isActive: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  role: AuthRole | null | undefined;
}) {
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasChildren = filterDropdownGroups(menu.dropdownGroups, role).length > 0;

  const startClose = () => {
    closeTimer.current = setTimeout(onClose, 150);
  };
  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };

  return (
    <div
      className="relative h-full flex"
      onMouseEnter={() => { cancelClose(); onOpen(); }}
      onMouseLeave={startClose}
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
          onClick={onClose}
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
          onClick={onOpen}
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
        <div
          onMouseEnter={cancelClose}
          onMouseLeave={startClose}
        >
          <TopMenuDropdown menu={menu} role={role} onClose={onClose} />
        </div>
      )}
    </div>
  );
}

/** Permanent horizontal primary navigation bar */
export function TopNav({ role }: { role: AuthRole | null | undefined }) {
  const location = useLocation();
  const { memberships, activeSchoolId } = useSchool();
  const activeMenuId = getActiveMenuId(location.pathname);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menus = filterMenusByRole(TOP_MENUS, role);

  // Close on route change
  useEffect(() => { setOpenMenuId(null); }, [location.pathname]);

  // Close on Escape
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenMenuId(null); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, []);

  const schoolName = memberships.find((m) => m.schoolId === activeSchoolId)?.school.name;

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
            onOpen={() => setOpenMenuId(menu.id)}
            onClose={() => setOpenMenuId(null)}
            role={role}
          />
        ))}
      </nav>

      {/* Right side controls */}
      <div className="flex items-center gap-2 px-2 border-l border-[#3a5a72] shrink-0">
        {schoolName && (
          <span className="hidden text-[10px] text-blue-200 lg:block max-w-[120px] truncate">
            {schoolName}
          </span>
        )}
        <div className="hidden sm:block">
          <SchoolSwitcher />
        </div>
        <RoleSwitcher />
        <ProfileMenu />
      </div>
    </header>
  );
}
