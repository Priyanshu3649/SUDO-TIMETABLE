import { useState } from "react";

export interface ChartDatum {
  label: string;
  value: number;
  color?: string;
  hint?: string;
}

const PALETTE = [
  "#2454D7", "#0EA5E9", "#10B981", "#F59E0B",
  "#8B5CF6", "#EC4899", "#14B8A6", "#F97316",
  "#6366F1", "#84CC16",
];

export function DonutPieChart({
  title,
  subtitle,
  data,
  centerLabel = "Total",
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
  centerLabel?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const nonZero = data.filter((d) => d.value > 0);
  const total = nonZero.reduce((sum, d) => sum + d.value, 0);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="border border-[#B8C4CC] bg-white p-3 flex flex-col">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#26394B]">{title}</h3>
          {subtitle && <p className="text-[10px] text-[#555F68]">{subtitle}</p>}
        </div>
        {hovered !== null && nonZero[hovered] && (
          <span className="rounded bg-[#EAF4F6] px-2 py-0.5 text-[10px] font-semibold text-[#2454D7]">
            {nonZero[hovered]!.label}: {nonZero[hovered]!.value} (
            {Math.round((nonZero[hovered]!.value / total) * 100)}%)
          </span>
        )}
      </div>

      {total === 0 ? (
        <div className="flex h-40 items-center justify-center text-xs text-[#555F68]">
          No data available
        </div>
      ) : (
        <div className="flex flex-1 flex-col sm:flex-row items-center gap-4">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
              {nonZero.map((d, idx) => {
                const pct = d.value / total;
                const dash = pct * circumference;
                const offset = -cumulative * circumference;
                cumulative += pct;
                const color = d.color ?? PALETTE[idx % PALETTE.length]!;
                return (
                  <circle
                    key={d.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={color}
                    strokeWidth={hovered === idx ? 22 : 18}
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={offset}
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHovered(idx)}
                    onMouseLeave={() => setHovered(null)}
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-bold text-[#111827]">
                {hovered !== null && nonZero[hovered] ? nonZero[hovered]!.value : total}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-[#555F68]">
                {hovered !== null && nonZero[hovered] ? nonZero[hovered]!.label.slice(0, 12) : centerLabel}
              </span>
            </div>
          </div>

          <div className="w-full max-h-36 overflow-y-auto space-y-1 text-[11px]">
            {nonZero.map((d, idx) => {
              const color = d.color ?? PALETTE[idx % PALETTE.length]!;
              const pct = Math.round((d.value / total) * 100);
              return (
                <div
                  key={d.label}
                  onMouseEnter={() => setHovered(idx)}
                  onMouseLeave={() => setHovered(null)}
                  className={`flex items-center justify-between gap-2 rounded px-1.5 py-0.5 cursor-pointer ${
                    hovered === idx ? "bg-[#EAF4F6]" : ""
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
                    <span className="truncate text-[#111827]">{d.label}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] font-semibold text-[#555F68]">
                    {d.value} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function HorizontalBarChart({
  title,
  subtitle,
  data,
  unit = "",
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
  unit?: string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="border border-[#B8C4CC] bg-white p-3">
      <div className="mb-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#26394B]">{title}</h3>
        {subtitle && <p className="text-[10px] text-[#555F68]">{subtitle}</p>}
      </div>
      {data.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-xs text-[#555F68]">
          No data available
        </div>
      ) : (
        <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
          {data.map((d, idx) => {
            const pct = Math.max(2, Math.round((d.value / max) * 100));
            const color = d.color ?? PALETTE[idx % PALETTE.length]!;
            return (
              <div key={d.label} className="space-y-0.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-[#111827]" title={d.label}>
                    {d.label}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] font-bold text-[#26394B]">
                    {d.value}
                    {unit}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#EAF4F6] overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function VerticalColumnChart({
  title,
  subtitle,
  data,
  unit = "",
}: {
  title: string;
  subtitle?: string;
  data: ChartDatum[];
  unit?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="border border-[#B8C4CC] bg-white p-3">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#26394B]">{title}</h3>
          {subtitle && <p className="text-[10px] text-[#555F68]">{subtitle}</p>}
        </div>
        {hovered !== null && data[hovered] && (
          <span className="rounded bg-[#EAF4F6] px-2 py-0.5 text-[10px] font-semibold text-[#2454D7]">
            {data[hovered]!.label}: {data[hovered]!.value}
            {unit}
          </span>
        )}
      </div>
      {data.length === 0 ? (
        <div className="flex h-40 items-center justify-center text-xs text-[#555F68]">
          No data available
        </div>
      ) : (
        <div className="flex h-40 items-end gap-2 border-b border-[#D9D9D9] pt-4 pb-1 overflow-x-auto">
          {data.map((d, idx) => {
            const pct = Math.max(4, Math.round((d.value / max) * 100));
            const color = d.color ?? PALETTE[idx % PALETTE.length]!;
            return (
              <div
                key={d.label}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                className="flex min-w-[36px] flex-1 flex-col items-center gap-1 h-full justify-end cursor-pointer"
              >
                <span className="font-mono text-[9px] font-semibold text-[#555F68]">
                  {d.value}
                  {unit}
                </span>
                <div
                  className="w-full max-w-[32px] rounded-t-sm transition-all"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: color,
                    opacity: hovered === null || hovered === idx ? 1 : 0.65,
                  }}
                />
                <span className="w-full truncate text-center text-[9px] text-[#374151]" title={d.label}>
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
