import { useState } from "react";
import { NavLink, useLocation } from "react-router";

import { cn } from "@/lib/utils";
import {
  TOP_MENUS,
  getActiveMenuId,
  filterSidebarGroups,
  type SidebarGroup,
} from "./nav-config";
import type { AuthRole } from "@/features/auth/auth-types";

function SidebarGroupSection({
  group,
}: {
  group: SidebarGroup;
  role?: AuthRole | null | undefined;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="mb-1">
      <button
        className="flex w-full items-center justify-between px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-[#555F68] hover:text-[#111827]"
        onClick={() => setCollapsed((v) => !v)}
        type="button"
      >
        {group.label}
        <span className={cn("text-[8px] transition-transform", collapsed && "-rotate-90")}>▼</span>
      </button>

      {!collapsed && (
        <div>
          {group.items.map((item) => (
            <NavLink
              key={item.id}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-sm px-2 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "bg-[#2454D7] text-white"
                    : "text-[#374151] hover:bg-[#B8D4E8] hover:text-[#2454D7]",
                )
              }
            >
              {item.icon && <item.icon size={13} className="shrink-0" aria-hidden="true" />}
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export function ContextualSidebar({ role }: { role: AuthRole | null | undefined }) {
  const location = useLocation();
  const activeMenuId = getActiveMenuId(location.pathname);
  const activeMenu = TOP_MENUS.find((m) => m.id === activeMenuId);

  if (!activeMenu) return null;

  const sidebarGroups = filterSidebarGroups(activeMenu.sidebarGroups, role);
  if (sidebarGroups.length === 0) return null;

  return (
    <aside className="hidden lg:flex w-48 shrink-0 flex-col border-r border-[#B8C4CC] bg-[#C9DFEF]">
      {/* Category header */}
      <div className="bg-[#2454D7] px-2 py-1.5 flex items-center gap-1.5">
        <activeMenu.icon size={13} className="text-white shrink-0" />
        <span className="text-[10px] font-bold uppercase tracking-widest text-white">
          {activeMenu.label}
        </span>
      </div>

      {/* Groups */}
      <nav className="flex-1 overflow-y-auto py-2 px-1" aria-label="Section navigation">
        {sidebarGroups.map((group) => (
          <SidebarGroupSection key={group.id} group={group} role={role} />
        ))}
      </nav>
    </aside>
  );
}
