import { appRoutes } from "@school-scheduler/shared";
import { LogOut, Settings, UserCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { OriginMenu } from "@/components/ui/micro-interactions";
import { ThemeToggle } from "@/components/ui/theme-toggle";

import { useAuth } from "@/features/auth/auth-context";
import { useLogout } from "@/features/auth/auth-hooks";
import { useSchool } from "@/features/schools/school-context";
import { formatWorkspaceRole } from "@/features/schools/workspace-role";

export const ProfileMenu = () => {
  const { user } = useAuth();
  const { activeWorkspaceRole } = useSchool();
  const logout = useLogout();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const displayName = user?.name ?? user?.teacher?.fullName ?? user?.email ?? "Account";
  const initials = displayName
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="relative" ref={menuRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label="Profile menu"
        className="flex h-7 w-7 items-center justify-center bg-[#2454D7] text-[11px] font-bold text-white hover:bg-[#1a3fa0]"
        onClick={() => setIsOpen((v) => !v)}
        type="button"
      >
        {initials}
      </button>

      <OriginMenu
        open={isOpen}
        origin="top right"
        className="absolute right-0 top-9 z-50 w-56 border border-[#B8C4CC] bg-white shadow-lg"
      >
        <div className="bg-[#EAF4F6] border-b border-[#B8C4CC] px-3 py-2">
          <p className="truncate text-xs font-semibold text-[#111827]">
            {displayName}
          </p>
          <p className="mt-0.5 truncate text-[10px] text-[#555F68]">
            {formatWorkspaceRole(activeWorkspaceRole)}
          </p>
        </div>

        <Link
          className="flex items-center gap-2 px-3 py-2 text-xs text-[#374151] hover:bg-[#EAF4F6] border-b border-[#D9D9D9]"
          onClick={() => setIsOpen(false)}
          role="menuitem"
          to={appRoutes.profile}
        >
          <UserCircle size={13} />
          Profile
        </Link>

        <Link
          className="flex items-center gap-2 px-3 py-2 text-xs text-[#374151] hover:bg-[#EAF4F6] border-b border-[#D9D9D9]"
          onClick={() => setIsOpen(false)}
          role="menuitem"
          to="/settings"
        >
          <Settings size={13} />
          Settings
        </Link>

        <ThemeToggle />

        <button
          className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
          disabled={logout.isPending}
          onClick={() => { logout.mutate(); setIsOpen(false); }}
          role="menuitem"
          type="button"
        >
          <LogOut size={13} />
          {logout.isPending ? "Signing out…" : "Logout"}
        </button>
      </OriginMenu>
    </div>
  );
};
