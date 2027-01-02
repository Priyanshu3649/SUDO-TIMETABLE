import { useEffect, useRef, useState } from "react";

/** Smoothly animates numeric KPI values with `tabular-nums` alignment. */
export const AnimatedNumber = ({
  value,
  durationMs = 380,
  className = "",
}: {
  value: number;
  durationMs?: number;
  className?: string;
}) => {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);

  useEffect(() => {
    const startVal = fromRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      fromRef.current = endVal;
      setDisplay(endVal);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (endVal - startVal) * eased);
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        fromRef.current = endVal;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      fromRef.current = endVal;
    };
  }, [value, durationMs]);

  return <span className={`tabular-nums ${className}`}>{display.toLocaleString()}</span>;
};
