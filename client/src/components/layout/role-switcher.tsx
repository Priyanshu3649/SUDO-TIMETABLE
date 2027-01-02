import { Check, ChevronDown, ShieldCheck, UserCog, GraduationCap } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { OriginMenu } from "@/components/ui/micro-interactions";

import { useAuth } from "@/features/auth/auth-context";
import { formatWorkspaceRole } from "@/features/schools/workspace-role";
import { useSchool } from "@/features/schools/school-context";
import {
  canSwitchView,
  VIEW_ROLE_LABELS,
  VIEW_ROLE_OPTIONS,
  type ViewRole,
} from "@/features/auth/view-role";
import { cn } from "@/lib/utils";

const viewRoleIcons = {
  SchoolAdmin: UserCog,
  SuperAdmin: ShieldCheck,
  Teacher: GraduationCap,
} as const;

/**
 * Lets full-access accounts (Super Admin / Platform Admin) switch the interface
 * between the super admin, admin and teacher views. The selected view is
 * enforced by `RoleGuard` and drives the navigation menus.
 */
export const RoleSwitcher = () => {
  const { activeWorkspaceRole } = useSchool();
  const { setViewRole, user, viewRole } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  if (!canSwitchView(user?.role)) {
    return null;
  }

  const currentLabel = viewRole
    ? `${VIEW_ROLE_LABELS[viewRole]} view`
    : `${formatWorkspaceRole(activeWorkspaceRole)} view`;

  const selectRole = (role: ViewRole | null) => {
    setViewRole(role);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="flex items-center gap-1.5 border border-[#3a5a72] bg-white/5 px-2 py-1 text-[10px] font-medium text-blue-100 hover:bg-white/10 hover:text-white"
        onClick={() => setIsOpen((value) => !value)}
        title="Switch view"
        type="button"
      >
        <ShieldCheck aria-hidden="true" size={12} />
        <span className="hidden whitespace-nowrap sm:inline">{currentLabel}</span>
        <ChevronDown aria-hidden="true" size={11} />
      </button>

      <OriginMenu
        open={isOpen}
        origin="top right"
        className="absolute right-0 top-8 z-50 w-52 border border-[#B8C4CC] bg-white shadow-xl"
      >
          <div className="border-b border-[#D9D9D9] bg-[#EAF4F6] px-3 py-1.5">
            <span className="text-[9px] font-semibold uppercase tracking-widest text-[#555F68]">
              Switch view
            </span>
          </div>

          {VIEW_ROLE_OPTIONS.map((role) => {
            const Icon = viewRoleIcons[role];
            const isActive = viewRole === role;

            return (
              <button
                key={role}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-xs text-[#374151] hover:bg-[#EAF4F6] border-b border-[#D9D9D9]",
                  isActive && "font-semibold text-[#2454D7]",
                )}
                onClick={() => selectRole(role)}
                role="menuitemradio"
                aria-checked={isActive}
                type="button"
              >
                <Icon size={13} className="shrink-0 text-[#555F68]" />
                <span className="flex-1 text-left">{VIEW_ROLE_LABELS[role]} view</span>
                {isActive && <Check aria-hidden="true" size={13} />}
              </button>
            );
          })}

          <button
            className={cn(
              "flex w-full items-center gap-2 px-3 py-2 text-xs text-[#374151] hover:bg-[#EAF4F6]",
              viewRole === null && "font-semibold text-[#2454D7]",
            )}
            onClick={() => selectRole(null)}
            role="menuitemradio"
            aria-checked={viewRole === null}
            type="button"
          >
            <Check
              aria-hidden="true"
              className={cn("shrink-0", viewRole === null ? "opacity-100" : "opacity-0")}
              size={13}
            />
            <span className="flex-1 text-left">Default (automatic)</span>
          </button>
      </OriginMenu>
    </div>
  );
};
