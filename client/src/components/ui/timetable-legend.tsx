import { ChevronDown, ChevronUp, Info, Search, X } from "lucide-react";
import { useMemo, useState } from "react";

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
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const { state } = useDeveloperMode();

  const teachersWithCodes = useMemo(
    () => teachers.filter((t) => t.alphaCode || t.numericCode || t.employeeCode),
    [teachers],
  );

  const globalQ = query.trim().toLowerCase();
  const subQ = (subjectFilter || query).trim().toLowerCase();
  const teachQ = (teacherFilter || query).trim().toLowerCase();

  const filteredBadges = useMemo(() => {
    if (!globalQ) return BADGE_LEGEND;
    return BADGE_LEGEND.filter(
      (b) => b.code.toLowerCase().includes(globalQ) || b.label.toLowerCase().includes(globalQ),
    );
  }, [globalQ]);

  const filteredSubjects = useMemo(() => {
    if (!subQ) return subjects;
    return subjects.filter(
      (s) =>
        s.shortCode.toLowerCase().includes(subQ) ||
        s.name.toLowerCase().includes(subQ),
    );
  }, [subjects, subQ]);

  const filteredTeachers = useMemo(() => {
    if (!teachQ) return teachersWithCodes;
    return teachersWithCodes.filter((t) => {
      const codes = [t.alphaCode, t.numericCode, t.employeeCode].filter(Boolean).join(" ").toLowerCase();
      return codes.includes(teachQ) || t.fullName.toLowerCase().includes(teachQ);
    });
  }, [teachersWithCodes, teachQ]);

  return (
    <div className="border border-[#B8C4CC] bg-white text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#EAF4F6] px-3 py-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 text-left font-semibold text-[#26394B] hover:text-[#2454D7]"
        >
          <Info size={13} className="text-[#2454D7]" />
          <span>Timetable Legend &amp; Short Codes</span>
          <span className="font-normal text-[#555F68]">
            (Badges: CT, EL, LAB, CNCL · {subjects.length} Subjects · {teachersWithCodes.length} Teachers)
          </span>
        </button>

        <div className="flex items-center gap-2">
          {open && (
            <div className="relative flex items-center">
              <Search size={11} className="pointer-events-none absolute left-2 text-[#555F68]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter all codes (e.g. ACC, SIM, CT)..."
                className="h-7 w-52 border border-[#B8C4CC] bg-white pl-6 pr-6 text-[11px] focus:outline-none focus:border-[#2454D7]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  title="Clear filter"
                  className="absolute right-1.5 text-[#555F68] hover:text-[#111827]"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1 text-[11px] font-medium text-[#2454D7] hover:underline"
          >
            {open ? "Hide Legend" : "Show Legend"}
            {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="grid gap-3 border-t border-[#D9D9D9] p-3 md:grid-cols-3">
          {/* 1. Badges & Status */}
          <div>
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#555F68]">
              Cell Badges &amp; Status ({filteredBadges.length})
            </p>
            <div className="space-y-1">
              {filteredBadges.length === 0 ? (
                <p className="text-[11px] text-[#555F68]">No matching badges.</p>
              ) : (
                filteredBadges.map((b) => (
                  <div key={b.code} className="flex items-center gap-2">
                    <span className={`inline-block w-11 rounded px-1.5 py-0.5 text-center text-[9px] font-bold ${b.cls}`}>
                      {b.code}
                    </span>
                    <span className="text-[11px] text-[#374151]">{b.label}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 2. Subject Short Codes */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#555F68]">
                Subject Codes ({filteredSubjects.length}/{subjects.length})
              </p>
              <input
                type="text"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                placeholder="e.g. ACC"
                className="h-6 w-28 border border-[#B8C4CC] bg-white px-1.5 text-[10px] focus:outline-none focus:border-[#2454D7]"
              />
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
              {filteredSubjects.length === 0 ? (
                <p className="text-[11px] text-[#555F68]">No matching subjects.</p>
              ) : (
                filteredSubjects.map((s) => {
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
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#555F68]">
                Teacher Codes ({filteredTeachers.length}/{teachersWithCodes.length})
              </p>
              <input
                type="text"
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                placeholder="e.g. SIM"
                className="h-6 w-28 border border-[#B8C4CC] bg-white px-1.5 text-[10px] focus:outline-none focus:border-[#2454D7]"
              />
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
              {filteredTeachers.length === 0 ? (
                <p className="text-[11px] text-[#555F68]">No matching teacher codes.</p>
              ) : (
                filteredTeachers.map((t) => {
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
