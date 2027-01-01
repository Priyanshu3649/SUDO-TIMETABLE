import { ChevronDown, ChevronUp, Info } from "lucide-react";
import { useState } from "react";

import { useDeveloperMode } from "@/features/preferences/developer-mode-context";

interface LegendSubject {
  id: string;
  name: string;
  shortCode: string;
  color?: string | null;
}

interface LegendTeacher {
  id: string;
  fullName: string;
  employeeCode?: string;
  alphaCode?: string | null;
  numericCode?: string | null;
}

const BADGE_LEGEND = [
  { code: "CT", label: "Class Teacher (1st Period Daily)", cls: "bg-[#2454D7] text-white" },
  { code: "EL", label: "Elective Basket (Shared Simultaneous Slot)", cls: "bg-purple-700 text-white" },
  { code: "LAB", label: "Laboratory / Double-Period Practical", cls: "bg-orange-600 text-white" },
  { code: "CNCL", label: "Cancelled Lecture", cls: "bg-red-600 text-white" },
  { code: "SUB", label: "Substituted Teacher", cls: "bg-amber-600 text-white" },
];

export function TimetableLegend({
  subjects = [],
  teachers = [],
  defaultOpen = false,
}: {
  subjects?: LegendSubject[];
  teachers?: LegendTeacher[];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const { state } = useDeveloperMode();

  const teachersWithCodes = teachers.filter((t) => t.alphaCode || t.numericCode || t.employeeCode);

  return (
    <div className="border border-[#B8C4CC] bg-white text-xs">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between bg-[#EAF4F6] px-3 py-1.5 text-left hover:bg-[#DDEEF2]"
      >
        <span className="flex items-center gap-2 font-semibold text-[#26394B]">
          <Info size={13} className="text-[#2454D7]" />
          Timetable Legend &amp; Short Codes
          <span className="font-normal text-[#555F68]">
            (Badges: CT, EL, LAB, CNCL · {subjects.length} Subjects · {teachersWithCodes.length} Teachers)
          </span>
        </span>
        <span className="flex items-center gap-1 text-[11px] font-medium text-[#2454D7]">
          {open ? "Hide Legend" : "Show Legend"}
          {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        </span>
      </button>

      {open && (
        <div className="grid gap-3 border-t border-[#D9D9D9] p-3 md:grid-cols-3">
          {/* 1. Badges & Status */}
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#555F68]">
              Cell Badges &amp; Status
            </p>
            <div className="space-y-1">
              {BADGE_LEGEND.map((b) => (
                <div key={b.code} className="flex items-center gap-2">
                  <span className={`inline-block w-11 rounded px-1.5 py-0.5 text-center text-[9px] font-bold ${b.cls}`}>
                    {b.code}
                  </span>
                  <span className="text-[11px] text-[#374151]">{b.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Subject Short Codes */}
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#555F68]">
              Subject Short Codes ({subjects.length})
            </p>
            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
              {subjects.length === 0 ? (
                <p className="text-[11px] text-[#555F68]">No subjects loaded.</p>
              ) : (
                subjects.map((s) => {
                  const color = state.customSubjectColors[s.id] ?? s.color ?? "#2563EB";
                  return (
                    <div key={s.id} className="flex items-center gap-2">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="w-12 shrink-0 font-mono text-[10px] font-bold text-[#111827]">
                        {s.shortCode}
                      </span>
                      <span className="truncate text-[11px] text-[#374151]" title={s.name}>
                        {s.name}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 3. Teacher Codes */}
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#555F68]">
              Teacher Codes ({teachersWithCodes.length})
            </p>
            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
              {teachersWithCodes.length === 0 ? (
                <p className="text-[11px] text-[#555F68]">No teacher codes loaded.</p>
              ) : (
                teachersWithCodes.map((t) => {
                  const code = t.alphaCode ?? t.numericCode ?? t.employeeCode ?? "—";
                  return (
                    <div key={t.id} className="flex items-center gap-2">
                      <span className="w-14 shrink-0 rounded bg-[#26394B]/10 px-1 py-0.5 text-center font-mono text-[10px] font-semibold text-[#26394B]">
                        {code}
                      </span>
                      <span className="truncate text-[11px] text-[#374151]" title={t.fullName}>
                        {t.fullName}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
