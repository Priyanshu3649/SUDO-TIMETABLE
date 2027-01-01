import { NavLink, useLocation } from "react-router";

import { cn } from "@/lib/utils";
import { TOP_MENUS, getActiveMenuId, filterMenusByRole } from "./nav-config";
import type { AuthRole } from "@/features/auth/auth-types";

export const BottomNavigation = ({ role }: { role?: AuthRole | null }) => {
  const location = useLocation();
  const activeMenuId = getActiveMenuId(location.pathname);
  const menus = filterMenusByRole(TOP_MENUS, role).slice(0, 5);

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#B8C4CC] bg-[#EAF4F6] px-1 py-1 lg:hidden"
    >
      <div
        className="grid gap-0.5"
        style={{ gridTemplateColumns: `repeat(${menus.length}, minmax(0, 1fr))` }}
      >
        {menus.map((menu) => {
          const isActive = menu.id === activeMenuId;
          // Navigate to the first dropdown item in the first group
          const href = menu.dropdownGroups[0]?.items[0]?.href ?? menu.href ?? "/dashboard";
          return (
            <NavLink
              key={menu.id}
              to={href}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors",
                isActive
                  ? "text-[#2454D7]"
                  : "text-[#555F68] hover:text-[#2454D7]",
              )}
            >
              <menu.icon size={18} aria-hidden="true" />
              <span>{menu.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};
