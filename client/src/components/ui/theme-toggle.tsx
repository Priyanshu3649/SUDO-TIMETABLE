import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

type ThemeMode = "light" | "dark" | "system";
const STORAGE_KEY = "sudo-timetable-theme";

function applyTheme(mode: ThemeMode): void {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const isDark = mode === "dark" || (mode === "system" && prefersDark);
  root.classList.toggle("dark", isDark);
}

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as ThemeMode | null;
      return saved === "dark" || saved === "light" || saved === "system" ? saved : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    applyTheme(mode);
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    if (mode !== "system") return;
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const listener = () => applyTheme("system");
    mq?.addEventListener?.("change", listener);
    return () => mq?.removeEventListener?.("change", listener);
  }, [mode]);

  const cycle = () => {
    setMode((m) => (m === "light" ? "dark" : m === "dark" ? "system" : "light"));
  };

  const Icon = mode === "dark" ? Moon : mode === "system" ? Monitor : Sun;
  const label = mode === "dark" ? "Dark" : mode === "system" ? "System" : "Light";

  return (
    <button
      type="button"
      onClick={cycle}
      className="flex w-full items-center justify-between px-3 py-2 text-xs text-[#374151] hover:bg-[#EAF4F6] border-b border-[#D9D9D9]"
      role="menuitem"
    >
      <span className="flex items-center gap-2">
        <Icon size={13} />
        Theme
      </span>
      <span className="rounded bg-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-semibold text-[#1E3A5F]">
        {label}
      </span>
    </button>
  );
}
