import { AnimatePresence, motion, useMotionValue, useSpring } from "framer-motion";
import { Check, Heart, Loader2, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";

import { cn } from "@/lib/utils";

/* ─────────────────── 1. SEARCH EXPAND ─────────────────── */
export interface SearchExpandItem {
  label: string;
  href: string;
  group?: string;
}

export function SearchExpand({
  items,
  placeholder = "Quick jump…",
  className,
}: {
  items: SearchExpandItem[];
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  const filtered = query.trim()
    ? items.filter((i) => i.label.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 8)
    : [];

  return (
    <div ref={rootRef} className={cn("relative flex items-center", className)}>
      <motion.div
        animate={{ width: open ? 190 : 28 }}
        transition={{ type: "spring", stiffness: 420, damping: 32 }}
        className="flex h-7 items-center overflow-hidden border border-[#3a5a72] bg-[#1b2b3a]"
      >
        <button
          type="button"
          aria-label="Quick search"
          onClick={() => setOpen((v) => !v)}
          className="flex h-7 w-7 shrink-0 items-center justify-center text-blue-200 hover:text-white"
        >
          <Search size={12} />
        </button>
        {open && (
          <>
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="h-full w-full bg-transparent pr-1 text-[11px] text-white placeholder:text-blue-200/60 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="px-1 text-blue-200 hover:text-white"
              >
                <X size={11} />
              </button>
            )}
          </>
        )}
      </motion.div>

      <AnimatePresence>
        {open && filtered.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.14 }}
            style={{ transformOrigin: "top right" }}
            className="absolute right-0 top-8 z-50 w-56 border border-[#B8C4CC] bg-white shadow-xl"
          >
            {filtered.map((item) => (
              <button
                key={item.href + item.label}
                type="button"
                onClick={() => {
                  navigate(item.href);
                  setOpen(false);
                  setQuery("");
                }}
                className="flex w-full items-center justify-between border-b border-[#E5E7EB] px-3 py-1.5 text-left text-xs text-[#111827] hover:bg-[#EAF4F6] last:border-0"
              >
                <span className="truncate font-medium">{item.label}</span>
                {item.group && <span className="ml-2 text-[10px] text-[#555F68]">{item.group}</span>}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─────────────────── 2. SKELETON HANDOFF ─────────────────── */
export function SkeletonHandoff({
  isLoading,
  skeleton,
  children,
}: {
  isLoading: boolean;
  skeleton: ReactNode;
  children: ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {isLoading ? (
        <motion.div
          key="skeleton"
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
        >
          {skeleton}
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─────────────────── 3. TAB PILL GLIDE ─────────────────── */
export function TabPillGroup<T extends string>({
  tabs,
  value,
  onChange,
  layoutId = "tab-pill-glide",
  vertical = false,
}: {
  tabs: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  layoutId?: string;
  vertical?: boolean;
}) {
  return (
    <div className={cn("flex gap-1", vertical ? "flex-col" : "flex-wrap items-center")}>
      {tabs.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            onClick={() => onChange(tab.value)}
            className={cn(
              "relative px-2.5 py-1 text-xs font-medium border border-[#B8C4CC] transition-colors",
              vertical ? "w-full text-left" : "",
              active ? "text-white border-[#2454D7]" : "bg-white text-[#374151] hover:bg-[#EAF4F6]",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: "spring", stiffness: 460, damping: 34 }}
                className="absolute inset-0 bg-[#2454D7]"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ─────────────────── 4. TOGGLE SQUASH ─────────────────── */
export function SquashToggle({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-xs cursor-pointer select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative flex h-5 w-9 items-center rounded-full p-0.5 transition-colors duration-200 disabled:opacity-50",
          checked ? "bg-[#2454D7] justify-end" : "bg-[#CBD5E1] justify-start",
        )}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 600, damping: 28 }}
          whileTap={{ scaleX: 1.28, scaleY: 0.82 }}
          className="h-4 w-4 rounded-full bg-white shadow"
        />
      </button>
      {label && <span className="text-[#111827]">{label}</span>}
    </label>
  );
}

/* ─────────────────── 5. ORIGIN-AWARE MENU ─────────────────── */
export function OriginMenu({
  open,
  origin = "top right",
  className,
  children,
}: {
  open: boolean;
  origin?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: -4 }}
          transition={{ type: "spring", stiffness: 480, damping: 32 }}
          style={{ transformOrigin: origin }}
          className={className}
          role="menu"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─────────────────── 6. MAGNETIC BUTTON ─────────────────── */
export function MagneticButton({
  children,
  className,
  onClick,
  type = "button",
  disabled = false,
  title,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  title?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 320, damping: 20 });
  const springY = useSpring(y, { stiffness: 320, damping: 20 });

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      title={title}
      onClick={onClick}
      style={{ x: springX, y: springY }}
      onMouseMove={(e) => {
        if (disabled || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
        const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
        x.set(dx);
        y.set(dy);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
      whileTap={{ scale: 0.97 }}
      className={className}
    >
      {children}
    </motion.button>
  );
}

/* ─────────────────── 7. BUTTON TO PROGRESS ─────────────────── */
export function ProgressButton({
  isPending,
  isSuccess = false,
  idleLabel,
  pendingLabel = "Saving…",
  successLabel = "Saved",
  className,
  disabled,
  type = "submit",
  onClick,
}: {
  isPending: boolean;
  isSuccess?: boolean;
  idleLabel: string;
  pendingLabel?: string;
  successLabel?: string;
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      disabled={disabled || isPending}
      onClick={onClick}
      className={cn(
        "relative inline-flex items-center justify-center gap-1.5 overflow-hidden bg-[#2454D7] px-3 py-1 text-xs font-medium text-white hover:bg-[#1a3fa0] disabled:opacity-60",
        className,
      )}
    >
      {isPending && (
        <motion.span
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }}
          className="absolute inset-y-0 left-0 w-1/2 bg-white/25"
        />
      )}
      <AnimatePresence mode="wait" initial={false}>
        {isPending ? (
          <motion.span
            key="pending"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="relative z-10 inline-flex items-center gap-1.5"
          >
            <Loader2 size={12} className="animate-spin" />
            {pendingLabel}
          </motion.span>
        ) : isSuccess ? (
          <motion.span
            key="success"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10 inline-flex items-center gap-1"
          >
            <Check size={12} />
            {successLabel}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="relative z-10"
          >
            {idleLabel}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

/* ─────────────────── 8. VELOCITY TILT ─────────────────── */
export function VelocityTiltCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 260, damping: 22 });
  const rotateY = useSpring(ry, { stiffness: 260, damping: 22 });

  return (
    <motion.div
      ref={ref}
      style={{ rotateX, rotateY, transformPerspective: 700 }}
      onMouseMove={(e) => {
        if (!ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        ry.set(px * 6);
        rx.set(-py * 6);
      }}
      onMouseLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ─────────────────── 9. HOLD TO CONFIRM ─────────────────── */
export function HoldToConfirmButton({
  onConfirm,
  children,
  holdMs = 750,
  title = "Hold to confirm",
  className,
  disabled = false,
}: {
  onConfirm: () => void;
  children: ReactNode;
  holdMs?: number;
  title?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startHold = () => {
    if (disabled) return;
    setHolding(true);
    timerRef.current = setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, holdMs);
  };

  const cancelHold = () => {
    setHolding(false);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => cancelHold(), []);

  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) startHold();
      }}
      onKeyUp={cancelHold}
      className={cn("relative overflow-hidden select-none", className)}
    >
      {holding && (
        <motion.span
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: holdMs / 1000, ease: "linear" }}
          style={{ transformOrigin: "left" }}
          className="absolute inset-0 bg-red-600/25"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1">{children}</span>
    </button>
  );
}

/* ─────────────────── 10. LIQUID HEART ─────────────────── */
export function LiquidHeartButton({
  liked,
  onToggle,
  label = "Favorite",
}: {
  liked: boolean;
  onToggle: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={label}
      onClick={onToggle}
      className="relative inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#B8C4CC] bg-white hover:bg-[#FFF1F2]"
    >
      <motion.span
        animate={liked ? { scale: [1, 1.35, 0.9, 1] } : { scale: 1 }}
        transition={{ duration: 0.35 }}
        className="relative flex items-center justify-center"
      >
        <Heart
          size={14}
          className={cn(
            "transition-colors duration-200",
            liked ? "fill-rose-500 text-rose-500" : "text-[#64748B]",
          )}
        />
      </motion.span>
      <AnimatePresence>
        {liked && (
          <motion.span
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: 1.9, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-rose-400"
          />
        )}
      </AnimatePresence>
    </button>
  );
}
