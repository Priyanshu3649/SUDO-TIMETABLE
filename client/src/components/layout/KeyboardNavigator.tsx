import { AnimatePresence, motion } from "framer-motion";
import { Command, Keyboard, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";

import { startGuidedTour } from "@/components/ui/guided-tour";
import type { AuthRole } from "@/features/auth/auth-types";
import { filterDropdownGroups, filterMenusByRole, TOP_MENUS } from "./nav-config";

interface NavTarget {
  label: string;
  href: string;
  category: string;
  onSelect?: () => void;
}

const CHORD_ROUTES: Record<string, string> = {
  d: "/dashboard",
  t: "/schedule",
  i: "/timetable-grid",
  c: "/classes",
  s: "/subjects",
  e: "/teachers",
  r: "/rooms",
  b: "/substitutions",
  a: "/ai",
  p: "/profile",
  x: "/constraints",
  q: "/repair",
};

const isTypingTarget = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
};

export function KeyboardNavigator({ role }: { role?: AuthRole | null }) {
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const gPressedAt = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const targets = useMemo<NavTarget[]>(() => {
    const seen = new Set<string>();
    const list: NavTarget[] = [
      {
        label: "Start Interactive Guided Tour",
        href: "#guided-tour",
        category: "Quick Action",
        onSelect: () => startGuidedTour(),
      },
    ];
    for (const cat of filterMenusByRole(TOP_MENUS, role)) {
      for (const group of filterDropdownGroups(cat.dropdownGroups, role)) {
        for (const item of group.items) {
          if (seen.has(item.href)) continue;
          seen.add(item.href);
          list.push({ label: item.label, href: item.href, category: cat.label });
        }
      }
    }
    return list;
  }, [role]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return targets;
    return targets.filter(
      (t) => t.label.toLowerCase().includes(q) || t.category.toLowerCase().includes(q) || t.href.toLowerCase().includes(q),
    );
  }, [targets, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, paletteOpen]);

  useEffect(() => {
    if (paletteOpen) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [paletteOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl+K or Cmd+K opens Command Palette from anywhere
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setHelpOpen(false);
        setPaletteOpen((v) => !v);
        setQuery("");
        return;
      }

      if (e.key === "Escape") {
        if (paletteOpen) { setPaletteOpen(false); return; }
        if (helpOpen) { setHelpOpen(false); return; }
        return;
      }

      if (paletteOpen) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          setActiveIdx((i) => Math.max(0, i - 1));
        } else if (e.key === "Enter" && filtered[activeIdx]) {
          e.preventDefault();
          const chosen = filtered[activeIdx]!;
          if (chosen.onSelect) chosen.onSelect();
          else navigate(chosen.href);
          setPaletteOpen(false);
        }
        return;
      }

      if (isTypingTarget(e.target)) return;

      if (e.key === "/") {
        e.preventDefault();
        setPaletteOpen(true);
        setQuery("");
        return;
      }

      if (e.key === "?") {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "g" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        gPressedAt.current = Date.now();
        return;
      }

      if (Date.now() - gPressedAt.current < 900 && CHORD_ROUTES[key]) {
        e.preventDefault();
        gPressedAt.current = 0;
        navigate(CHORD_ROUTES[key]!);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen, helpOpen, filtered, activeIdx, navigate]);

  return (
    <>
      <AnimatePresence>
        {paletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-20 p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPaletteOpen(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Command Palette"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              transition={{ type: "spring", stiffness: 460, damping: 32 }}
              className="w-full max-w-lg border border-[#B8C4CC] bg-white shadow-2xl"
            >
            <div className="flex items-center gap-2 border-b border-[#D9D9D9] bg-[#EAF4F6] px-3 py-2">
              <Search size={14} className="text-[#2454D7]" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to any module (type name or route)..."
                className="flex-1 bg-transparent text-xs text-[#111827] outline-none"
              />
              <button type="button" onClick={() => setPaletteOpen(false)} className="text-[#555F68] hover:text-black">
                <X size={14} />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-[#F1F5F9]">
              {filtered.length === 0 ? (
                <div className="p-4 text-center text-xs text-gray-500">No matching modules.</div>
              ) : (
                filtered.map((item, idx) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => {
                      if (item.onSelect) item.onSelect();
                      else navigate(item.href);
                      setPaletteOpen(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs ${
                      idx === activeIdx ? "bg-[#2454D7] text-white" : "hover:bg-[#EAF4F6] text-[#111827]"
                    }`}
                  >
                    <span className="font-medium">{item.label}</span>
                    <span className={`text-[10px] ${idx === activeIdx ? "text-blue-100" : "text-[#555F68]"}`}>
                      {item.category} · {item.href}
                    </span>
                  </button>
                ))
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[#D9D9D9] bg-[#F8FAFC] px-3 py-1.5 text-[10px] text-[#555F68]">
              <span>↑/↓ Select · Enter Open · Esc Close</span>
              <span className="flex items-center gap-1"><Command size={10} />K</span>
            </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {helpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-label="Keyboard Shortcuts">
          <div className="w-full max-w-md border border-[#B8C4CC] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2 text-xs font-semibold text-white">
              <span className="flex items-center gap-1.5"><Keyboard size={14} /> Keyboard-First Navigation</span>
              <button type="button" onClick={() => setHelpOpen(false)}><X size={14} /></button>
            </div>
            <div className="p-3 text-xs space-y-1.5 text-[#111827]">
              <div className="flex justify-between"><span>Open Command Palette</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">Ctrl+K / /</kbd></div>
              <div className="flex justify-between"><span>Show / Hide Shortcuts</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">?</kbd></div>
              <div className="flex justify-between"><span>Dashboard</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">g then d</kbd></div>
              <div className="flex justify-between"><span>Timetable View</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">g then t</kbd></div>
              <div className="flex justify-between"><span>Interactive Timetable Grid</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">g then i</kbd></div>
              <div className="flex justify-between"><span>Classes / Subjects / Teachers / Rooms</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">g c / g s / g e / g r</kbd></div>
              <div className="flex justify-between"><span>Substitutions / AI Assistant</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">g b / g a</kbd></div>
              <div className="flex justify-between"><span>Constraint Registry / Repair</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">g x / g q</kbd></div>
              <div className="flex justify-between"><span>Profile &amp; Security</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">g p</kbd></div>
              <div className="flex justify-between"><span>Move Between Controls</span><kbd className="rounded bg-[#EAF4F6] px-1.5 py-0.5 font-mono">Tab / Shift+Tab / Enter</kbd></div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
