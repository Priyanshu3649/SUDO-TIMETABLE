import { useQuery } from "@tanstack/react-query";
import { Edit, Plus, Printer, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Combobox } from "@/components/ui/combobox";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { useAuth } from "@/features/auth/auth-context";
import { isAdminRole } from "@/features/auth/permissions";
import { useSchool } from "@/features/schools/school-context";
import { buildPrintHtml, printTimetable } from "@/features/schedules/schedule-print";
import {
  useCreateSchedule,
  useDeleteSchedule,
  useScheduleResources,
  useSchedules,
  useUpdateSchedule,
} from "@/features/schedules/schedule-hooks";
import type {
  DayOfWeek,
  ScheduleEntry,
  ScheduleFormValues,
} from "@/features/schedules/schedule-types";
import { formatClassLabel } from "@/features/schedules/schedule-utils";
import { apiRequest } from "@/lib/api";

const DAYS: DayOfWeek[] = [
  "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
];

const SUBJECT_COLORS: Record<string, string> = {
  MATH: "#2563EB", ENG: "#16A34A", SCI: "#DC2626", HIN: "#9333EA",
  SST: "#0891B2", CS: "#CA8A04", PHY: "#DB2777", CHEM: "#4F46E5",
  BIO: "#059669", PE: "#D97706", ART: "#7C3AED", MUS: "#1D4ED8",
};

function subjectColor(shortCode: string, fallback?: string | null): string {
  return SUBJECT_COLORS[shortCode.toUpperCase()] ?? fallback ?? "#555F68";
}

/** Compact timetable cell (supports combined simultaneous electives like PE/CS/PSY) */
function TimetableCell({
  schedule,
  entries,
  canEdit,
  onClick,
}: {
  schedule: ScheduleEntry | null;
  entries?: ScheduleEntry[];
  canEdit: boolean;
  onClick: () => void;
}) {
  const list = entries && entries.length > 0 ? entries : schedule ? [schedule] : [];
  if (list.length === 0) {
    return (
      <button
        className={`group relative h-16 w-full border border-dashed border-[#B8C4CC] bg-white/60 hover:bg-[#EAF4F6] flex items-center justify-center transition-colors ${!canEdit ? "cursor-default" : "cursor-pointer"}`}
        onClick={canEdit ? onClick : undefined}
        type="button"
      >
        {canEdit && (
          <Plus size={14} className="text-[#B8C4CC] group-hover:text-[#2454D7]" />
        )}
      </button>
    );
  }

  if (list.length > 1) {
    const codes = list.map((e) => e.subject.shortCode).join("/");
    const details = list
      .map((e) => `${e.subject.shortCode}: ${e.teacher.fullName} (${e.room?.roomNumber ?? "—"})`)
      .join(" | ");
    return (
      <button
        className="group relative min-h-16 w-full border border-purple-300 bg-purple-50 hover:border-[#2454D7] overflow-hidden transition-all cursor-pointer text-left"
        onClick={onClick}
        type="button"
        title={details}
      >
        <div className="absolute left-0 top-0 h-full w-1 bg-purple-700" />
        <div className="pl-2 pr-1 py-1 flex flex-col gap-0.5">
          <p className="text-[11px] font-bold leading-tight text-purple-900 truncate">{codes}</p>
          {list.map((e) => (
            <p key={e.id} className="text-[9px] leading-tight text-[#374151] truncate">
              <span className="font-semibold">{e.subject.shortCode}:</span> {e.teacher.fullName.split(" ")[0]}{" "}
              <span className="text-[#555F68]">({e.room?.roomNumber ?? "—"})</span>
            </p>
          ))}
        </div>
      </button>
    );
  }

  const entry = list[0]!;
  const color = subjectColor(entry.subject.shortCode, entry.subject.color);

  return (
    <button
      className="group relative h-16 w-full border border-transparent hover:border-[#2454D7] overflow-hidden transition-all cursor-pointer text-left"
      style={{ backgroundColor: color + "18" }}
      onClick={onClick}
      type="button"
      title={`${entry.subject.name} · ${entry.teacher.fullName} · ${entry.room?.roomNumber ?? "No room"}`}
    >
      {/* Colour indicator */}
      <div className="absolute left-0 top-0 h-full w-1" style={{ backgroundColor: color }} />

      <div className="pl-2 pr-1 py-1 h-full flex flex-col justify-between">
        <div>
          <p
            className="text-[11px] font-semibold leading-tight truncate"
            style={{ color }}
          >
            {entry.subject.shortCode}
          </p>
          <p className="text-[10px] text-[#374151] truncate leading-tight">
            {entry.teacher.fullName.split(" ")[0]}
          </p>
        </div>
        {entry.room && (
          <p className="text-[9px] text-[#555F68] truncate">{entry.room.roomNumber}</p>
        )}
      </div>

      {/* Edit indicator on hover */}
      {canEdit && (
        <div className="absolute right-0.5 top-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <Edit size={10} className="text-[#2454D7]" />
        </div>
      )}
    </button>
  );
}

/** Session detail / edit panel */
function SessionPanel({
  schedule,
  slot,
  day,
  classId,
  onClose,
  canEdit,
  teachers,
  subjects,
  rooms,
  timeSlots,
  classes,
  onSave,
  onDelete,
}: {
  schedule: ScheduleEntry | null;
  slot: { id: string; label: string };
  day: DayOfWeek;
  classId: string;
  onClose: () => void;
  canEdit: boolean;
  teachers: ReturnType<typeof useScheduleResources>["teachers"]["data"];
  subjects: ReturnType<typeof useScheduleResources>["subjects"]["data"];
  rooms: ReturnType<typeof useScheduleResources>["rooms"]["data"];
  timeSlots: ReturnType<typeof useScheduleResources>["timeSlots"]["data"];
  classes: ReturnType<typeof useScheduleResources>["classes"]["data"];
  onSave: (vals: ScheduleFormValues) => void;
  onDelete: () => void;
}) {
  const [form, setForm] = useState<ScheduleFormValues>({
    teacherId: schedule?.teacherId ?? "",
    subjectId: schedule?.subjectId ?? (subjects?.[0]?.id ?? ""),
    classId: schedule?.classId ?? classId,
    roomId: schedule?.roomId ?? "",
    timeSlotId: schedule?.timeSlotId ?? slot.id,
    dayOfWeek: day,
    notes: schedule?.notes ?? "",
    reason: "",
  });

  const editing = Boolean(schedule);

  // Subject → assigned teacher for the selected class (Teacher Assignment module)
  const { data: classAssignments = [] } = useQuery({
    queryKey: ["class-teacher-assignments", form.classId],
    enabled: Boolean(form.classId),
    queryFn: () =>
      apiRequest<{ id: string; subjectId: string; teacherId: string }[]>(
        `/api/teacher-assignments/class/${encodeURIComponent(form.classId)}`,
      ),
  });
  const assignedTeacherBySubject = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of classAssignments) {
      if (!map.has(a.subjectId)) map.set(a.subjectId, a.teacherId);
    }
    return map;
  }, [classAssignments]);

  // Smart filter: only subjects whose assigned teacher is free at this slot.
  const { data: slotSubjects = [] } = useQuery({
    queryKey: ["panel-available-subjects", form.classId, day, slot.id, schedule?.id],
    enabled: canEdit && Boolean(form.classId),
    queryFn: () =>
      apiRequest<
        {
          subjectId: string;
          available: boolean;
          unavailableReason?: string;
          recommendedTeacher: { id: string; fullName: string } | null;
        }[]
      >(
        `/api/schedules/available-subjects?classId=${encodeURIComponent(form.classId)}` +
          `&dayOfWeek=${encodeURIComponent(day)}&timeSlotId=${encodeURIComponent(slot.id)}` +
          (schedule ? `&excludeScheduleId=${encodeURIComponent(schedule.id)}` : ""),
      ),
  });
  const availabilityBySubject = useMemo(
    () => new Map(slotSubjects.map((s) => [s.subjectId, s])),
    [slotSubjects],
  );

  const handleSubjectChange = (subjectId: string) => {
    const assigned = assignedTeacherBySubject.get(subjectId);
    const recommended = availabilityBySubject.get(subjectId)?.recommendedTeacher?.id;
    setForm((p) => ({
      ...p,
      subjectId,
      ...(assigned ? { teacherId: assigned } : recommended ? { teacherId: recommended } : {}),
    }));
  };

  // When adding, only allocated subjects with a free assigned teacher are shown.
  const subjectOptions = useMemo(() => {
    const all = subjects ?? [];
    if (editing || slotSubjects.length === 0) return all;
    return all.filter((s) => availabilityBySubject.get(s.id)?.available === true);
  }, [subjects, editing, slotSubjects.length, availabilityBySubject]);

  // Teacher options: teachers assigned to the selected subject float to the top.
  const teacherOptions = useMemo(() => {
    const opts = (teachers ?? []).map((t) => ({
      value: t.id,
      label: t.fullName,
      hint: `(${t.department})`,
    }));
    const assignedId = assignedTeacherBySubject.get(form.subjectId);
    if (!assignedId) return opts;
    const index = opts.findIndex((o) => o.value === assignedId);
    if (index <= 0) return opts;
    const [assignedOpt] = opts.splice(index, 1);
    opts.unshift({ ...assignedOpt!, hint: `${assignedOpt!.hint} · assigned` });
    return opts;
  }, [teachers, form.subjectId, assignedTeacherBySubject]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-md border border-[#B8C4CC] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2">
          <span className="text-xs font-semibold text-white">
            {editing ? "Edit Session" : "Add Session"} — {day} · {slot.label}
          </span>
          <button className="text-white hover:text-blue-200" onClick={onClose} type="button">
            <X size={15} />
          </button>
        </div>

        {/* Current session info */}
        {schedule && (
          <div
            className="flex items-center gap-3 border-b border-[#D9D9D9] px-3 py-2"
            style={{ backgroundColor: subjectColor(schedule.subject.shortCode, schedule.subject.color) + "15" }}
          >
            <div
              className="h-8 w-1 rounded-full"
              style={{ backgroundColor: subjectColor(schedule.subject.shortCode, schedule.subject.color) }}
            />
            <div>
              <p className="text-sm font-semibold text-[#111827]">{schedule.subject.name}</p>
              <p className="text-xs text-[#555F68]">
                {schedule.teacher.fullName} · {schedule.room?.roomNumber ?? "No room"} · {formatClassLabel(schedule.class)}
              </p>
            </div>
          </div>
        )}

        {/* Form */}
        {canEdit && (
          <div className="bg-[#F8F7C9] p-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Subject</label>
                <TypeaheadSelect
                  className="w-full"
                  value={form.subjectId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                >
                  {subjectOptions.map((s) => {
                    const avail = availabilityBySubject.get(s.id);
                    const reason = avail?.unavailableReason;
                    return (
                      <option key={s.id} value={s.id} title={reason}>
                        {s.name}
                        {reason ? ` — ${reason}` : ""}
                        {s.category === "Lab" || s.category === "Sports" ? " — double period" : ""}
                      </option>
                    );
                  })}
                </TypeaheadSelect>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Teacher</label>
                <Combobox
                  ariaLabel="Teacher"
                  options={teacherOptions}
                  placeholder="Type teacher name..."
                  value={form.teacherId}
                  onChange={(v) => setForm((p) => ({ ...p, teacherId: v }))}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Class</label>
                <Combobox
                  ariaLabel="Class"
                  options={(classes ?? []).map((c) => ({ value: c.id, label: formatClassLabel(c) }))}
                  placeholder="Type to search class..."
                  value={form.classId}
                  onChange={(v) => setForm((p) => ({ ...p, classId: v }))}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Room</label>
                <TypeaheadSelect
                  className="w-full"
                  placeholder="No room"
                  value={form.roomId}
                  onChange={(e) => setForm((p) => ({ ...p, roomId: e.target.value }))}
                >
                  <option value="">No room</option>
                  {rooms?.map((r) => (
                    <option key={r.id} value={r.id}>{r.roomNumber} ({r.roomType})</option>
                  ))}
                </TypeaheadSelect>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Time Slot</label>
                <TypeaheadSelect
                  className="w-full"
                  value={form.timeSlotId}
                  onChange={(e) => setForm((p) => ({ ...p, timeSlotId: e.target.value }))}
                >
                  {timeSlots?.filter((ts) => !ts.isBreak).map((ts) => (
                    <option key={ts.id} value={ts.id}>{ts.label}</option>
                  ))}
                </TypeaheadSelect>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Notes</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-xs"
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Optional"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]"
                onClick={() => onSave(form)}
                type="button"
              >
                {editing ? "Update" : "Add Session"}
              </button>
              {editing && (
                <button
                  className="border border-red-300 text-red-600 px-3 py-1 text-xs hover:bg-red-50"
                  onClick={onDelete}
                  type="button"
                >
                  Delete
                </button>
              )}
              <button
                className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]"
                onClick={onClose}
                type="button"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Read-only info for non-admins */}
        {!canEdit && schedule && (
          <div className="p-3 space-y-1 text-xs text-[#555F68]">
            <div className="flex justify-between"><span>Teacher:</span><span className="font-medium text-[#111827]">{schedule.teacher.fullName}</span></div>
            <div className="flex justify-between"><span>Department:</span><span>{schedule.teacher.department}</span></div>
            <div className="flex justify-between"><span>Room:</span><span>{schedule.room?.roomNumber ?? "—"}</span></div>
            <div className="flex justify-between"><span>Building:</span><span>{schedule.room?.building ?? "—"}</span></div>
            <div className="flex justify-between"><span>Day:</span><span>{day}</span></div>
            <div className="flex justify-between"><span>Period:</span><span>{slot.label}</span></div>
            <button className="mt-2 w-full border border-[#B8C4CC] py-1 hover:bg-[#EAF4F6]" onClick={onClose} type="button">Close</button>
          </div>
        )}
      </div>
    </div>
  );
}

export const SchedulePage = () => {
  const { user } = useAuth();
  const { activeWorkspaceRole } = useSchool();
  const { schoolSettings } = useSchool();
  const { showToast } = useToast();
  const resources = useScheduleResources();
  const createSchedule = useCreateSchedule();
  const updateSchedule = useUpdateSchedule();
  const deleteSchedule = useDeleteSchedule();

  const [selectedClassId, setSelectedClassId] = useState("");
  const [viewMode, setViewMode] = useState<"class" | "all" | "teacher">("class");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [panelData, setPanelData] = useState<{
    schedule: ScheduleEntry | null;
    slot: { id: string; label: string };
    day: DayOfWeek;
    classId: string;
  } | null>(null);

  // Print options state
  const [showPrintOptions, setShowPrintOptions] = useState(false);
  const [printOpts, setPrintOpts] = useState({
    includeAssembly: false,
    includeLunch: true,
    includeBreaks: false,
  });

  const teachers = resources.teachers.data ?? [];
  const classes = resources.classes.data ?? [];
  const subjects = resources.subjects.data ?? [];
  const rooms = resources.rooms.data ?? [];
  const timeSlots = useMemo(() => {
    const raw = resources.timeSlots.data ?? [];
    const timeKey = (v: string | Date) => {
      const s = typeof v === "string" ? v : v.toISOString();
      return (s.includes("T") ? (s.split("T")[1] ?? s) : s).slice(0, 8);
    };
    return [...raw].sort((a, b) => {
      const diff = timeKey(a.startTime).localeCompare(timeKey(b.startTime));
      return diff !== 0 ? diff : a.periodNumber - b.periodNumber;
    });
  }, [resources.timeSlots.data]);
  const teachingSlots = useMemo(() => timeSlots.filter((ts) => !ts.isBreak), [timeSlots]);

  const { data: electiveBaskets = [] } = useQuery({
    queryKey: ["elective-baskets"],
    queryFn: () =>
      apiRequest<Array<{ id: string; name: string; classId: string | null; classIds: string[] | null; subjectIds: string[] }>>(
        "/api/elective-baskets",
      ),
  });

  const canEdit = isAdminRole(activeWorkspaceRole);

  // Auto-select first class/teacher
  const effectiveClassId = selectedClassId || classes[0]?.id || "";
  const effectiveTeacherId = selectedTeacherId || (canEdit ? teachers[0]?.id : user?.teacher?.id) || "";

  const filters = useMemo(
    () =>
      viewMode === "class"
        ? { classId: effectiveClassId || undefined, status: "Published" as const, limit: 500 }
        : viewMode === "all"
          ? { status: "Published" as const, limit: 5000 }
          : { teacherId: effectiveTeacherId || undefined, status: "Published" as const, limit: 500 },
    [viewMode, effectiveClassId, effectiveTeacherId],
  );

  const { data: schedules, isLoading } = useSchedules(
    filters,
    viewMode === "class"
      ? Boolean(effectiveClassId)
      : viewMode === "all"
        ? classes.length > 0
        : Boolean(effectiveTeacherId),
  );

  const basketLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of electiveBaskets) {
      const targetClasses = b.classIds?.length
        ? b.classIds
        : b.classId
          ? [b.classId]
          : classes.map((c) => c.id);
      for (const cid of targetClasses) {
        for (const sid of b.subjectIds ?? []) {
          map.set(`${cid}:${sid}`, b.name);
        }
      }
    }
    return map;
  }, [electiveBaskets, classes]);

  const schedulesByClass = useMemo(() => {
    const map = new Map<string, Map<string, ScheduleEntry[]>>();
    for (const s of schedules ?? []) {
      let inner = map.get(s.classId);
      if (!inner) {
        inner = new Map<string, ScheduleEntry[]>();
        map.set(s.classId, inner);
      }
      const k = `${s.dayOfWeek}:${s.timeSlotId}`;
      const list = inner.get(k) ?? [];
      list.push(s);
      inner.set(k, list);
    }
    return map;
  }, [schedules]);

  // Build lookup: `day:slotId` → schedule entry list (supports combined electives).
  const scheduleMap = useMemo(() => {
    const map = new Map<string, ScheduleEntry[]>();
    for (const s of schedules ?? []) {
      const k = `${s.dayOfWeek}:${s.timeSlotId}`;
      const list = map.get(k) ?? [];
      list.push(s);
      map.set(k, list);
    }
    return map;
  }, [schedules]);

  const selectedClass = classes.find((c) => c.id === effectiveClassId);
  const selectedTeacher = teachers.find((t) => t.id === effectiveTeacherId);

  const handleCellClick = (slot: { id: string; label: string }, day: DayOfWeek, cid?: string) => {
    const existingList = scheduleMap.get(`${day}:${slot.id}`) ?? [];
    const existing = existingList[0] ?? null;
    setPanelData({
      schedule: existing,
      slot,
      day,
      classId: existing?.classId ?? cid ?? effectiveClassId,
    });
  };

  const handleSave = (vals: ScheduleFormValues) => {
    if (panelData?.schedule) {
      updateSchedule.mutate(
        { scheduleId: panelData.schedule.id, values: vals },
        {
          onSuccess: () => { showToast({ title: "Session updated", variant: "success" }); setPanelData(null); },
        },
      );
    } else {
      // Lab/Sports lectures are delivered as a consecutive double block.
      const subject = subjects.find((s) => s.id === vals.subjectId);
      const requiresDouble = subject?.category === "Lab" || subject?.category === "Sports";

      createSchedule.mutate(
        requiresDouble ? { ...vals, doubleBlock: true } : vals,
        {
          onSuccess: () => {
            showToast({
              title: requiresDouble ? "Double lecture added" : "Session added",
              description: requiresDouble ? "Created two consecutive periods." : undefined,
              variant: "success",
            });
            setPanelData(null);
          },
        },
      );
    }
  };

  const handleDelete = () => {
    if (!panelData?.schedule) return;
    if (!confirm("Delete this session?")) return;
    deleteSchedule.mutate(panelData.schedule.id, {
      onSuccess: () => { showToast({ title: "Session deleted", variant: "success" }); setPanelData(null); },
    });
  };

  const handlePrint = () => {
    // For class view: print current class. For teacher view: print all classes visible.
    const classToPrint = viewMode === "class"
      ? classes.filter((c) => c.id === effectiveClassId)
      : classes;

    if (classToPrint.length === 0) {
      showToast({ title: "No class selected", variant: "warning" });
      return;
    }

    const html = buildPrintHtml(
      classToPrint,
      schedules ?? [],
      timeSlots,
      {
        includeAssembly: printOpts.includeAssembly,
        includeLunch: printOpts.includeLunch,
        includeBreaks: printOpts.includeBreaks,
        schoolName: schoolSettings.data?.schoolName ?? "School",
        academicYear: schoolSettings.data?.academicYear ?? "2025-2026",
      },
    );
    printTimetable(html);
    setShowPrintOptions(false);
  };

  return (
    <div className="space-y-2">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center gap-2 border border-[#B8C4CC] bg-[#EAF4F6] px-3 py-2">
        {/* View mode toggle */}
        <div className="flex border border-[#B8C4CC]">
          {([
            { id: "class", label: "By Class" },
            { id: "all", label: "All Classes" },
            { id: "teacher", label: "By Teacher" },
          ] as const).map((m) => (
            <button
              key={m.id}
              className={`px-3 py-1 text-xs font-medium ${viewMode === m.id ? "bg-[#2454D7] text-white" : "bg-white text-[#555F68] hover:bg-[#EAF4F6]"}`}
              onClick={() => setViewMode(m.id)}
              type="button"
            >
              {m.label}
            </button>
          ))}
        </div>

        {viewMode === "class" && (
          <TypeaheadSelect
            className="min-w-[140px]"
            value={effectiveClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{formatClassLabel(c)}</option>
            ))}
          </TypeaheadSelect>
        )}

        {viewMode === "teacher" && (
          <TypeaheadSelect
            className="min-w-[180px]"
            value={effectiveTeacherId}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>{t.fullName} ({t.department})</option>
            ))}
          </TypeaheadSelect>
        )}

        <div className="ml-auto text-xs text-[#555F68]">
          {schedules?.length ?? 0} periods ·{" "}
          {viewMode === "class"
            ? selectedClass ? `${selectedClass.name} ${selectedClass.section}` : "—"
            : viewMode === "all"
              ? `${classes.length} classes`
              : selectedTeacher?.fullName ?? "—"}
        </div>

        {/* Print / Export PDF & CSV buttons */}
        <button
          className="flex items-center gap-1 border border-[#B8C4CC] bg-white px-2 py-1 text-xs text-[#555F68] hover:bg-[#EAF4F6] hover:text-[#2454D7]"
          onClick={() => {
            const url = viewMode === "class" && effectiveClassId
              ? `/api/reports/timetable/csv?classId=${encodeURIComponent(effectiveClassId)}`
              : "/api/reports/timetable/csv";
            window.open(url, "_blank", "noopener,noreferrer");
          }}
          type="button"
        >
          Export CSV
        </button>
        <button
          className="flex items-center gap-1 border border-[#B8C4CC] bg-white px-2 py-1 text-xs text-[#555F68] hover:bg-[#EAF4F6] hover:text-[#2454D7]"
          onClick={() => setShowPrintOptions((v) => !v)}
          type="button"
        >
          <Printer size={12} />
          Export / Print PDF
        </button>
      </div>

      {/* Print options panel */}
      {showPrintOptions && (
        <div className="border border-[#B8C4CC] bg-[#F8F7C9] px-3 py-2.5 flex flex-wrap items-center gap-4">
          <span className="text-xs font-semibold text-[#2454D7] uppercase">Print Options</span>

          <label className="flex items-center gap-1.5 cursor-pointer text-xs text-[#374151]">
            <input
              type="checkbox"
              className="accent-[#2454D7]"
              checked={printOpts.includeAssembly}
              onChange={(e) => setPrintOpts((p) => ({ ...p, includeAssembly: e.target.checked }))}
            />
            Include Assembly
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer text-xs text-[#374151]">
            <input
              type="checkbox"
              className="accent-[#2454D7]"
              checked={printOpts.includeLunch}
              onChange={(e) => setPrintOpts((p) => ({ ...p, includeLunch: e.target.checked }))}
            />
            Include Lunch
          </label>

          <label className="flex items-center gap-1.5 cursor-pointer text-xs text-[#374151]">
            <input
              type="checkbox"
              className="accent-[#2454D7]"
              checked={printOpts.includeBreaks}
              onChange={(e) => setPrintOpts((p) => ({ ...p, includeBreaks: e.target.checked }))}
            />
            Include Short Breaks
          </label>

          <div className="flex gap-2 ml-auto">
            <button
              className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] flex items-center gap-1"
              onClick={handlePrint}
              type="button"
            >
              <Printer size={12} />
              {viewMode === "class" ? "Print This Class" : "Print All Classes"}
            </button>
            <button
              className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]"
              onClick={() => setShowPrintOptions(false)}
              type="button"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Timetable grid */}
      {isLoading ? (
        <div className="space-y-1">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
        </div>
      ) : teachingSlots.length === 0 ? (
        <div className="border border-dashed border-[#B8C4CC] bg-white p-8 text-center text-sm text-[#555F68]">
          No time slots configured. Go to <strong>Academics → Time Slots</strong> to set up periods.
        </div>
      ) : viewMode === "all" ? (
        <div className="max-h-[72vh] space-y-5 overflow-y-auto pr-1">
          {classes.map((cls) => {
            const clsMap = schedulesByClass.get(cls.id) ?? new Map<string, ScheduleEntry[]>();
            const clsEntries = [...clsMap.values()].flat();
            const clsBaskets = Array.from(
              new Set(
                clsEntries
                  .map((e) => basketLookup.get(`${cls.id}:${e.subjectId}`))
                  .filter((v): v is string => Boolean(v)),
              ),
            );
            return (
              <div key={cls.id} className="border border-[#B8C4CC] bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white">
                  <span>{formatClassLabel(cls)}</span>
                  <span className="text-[11px] font-normal opacity-90">
                    {clsEntries.length} lectures
                    {clsBaskets.length > 0 ? ` · Elective Basket: ${clsBaskets.join(", ")}` : ""}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#D9D9D9]">
                        <th className="border border-[#B8C4CC] px-2 py-1 text-left font-semibold text-[#374151] w-24">
                          Day
                        </th>
                        {teachingSlots.map((slot) => (
                          <th
                            key={slot.id}
                            className="border border-[#B8C4CC] px-1.5 py-1 text-center font-semibold text-[#374151]"
                          >
                            <div>{slot.label}</div>
                            <div className="text-[9px] font-normal text-[#555F68]">
                              {typeof slot.startTime === "string"
                                ? slot.startTime.slice(11, 16)
                                : new Date(slot.startTime).toISOString().slice(11, 16)}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {DAYS.map((day) => (
                        <tr key={day} className="border-b border-[#D9D9D9]">
                          <td className="border border-[#B8C4CC] bg-[#EAF4F6] px-2 py-1 font-semibold text-[#111827]">
                            {day}
                          </td>
                          {teachingSlots.map((slot) => {
                            const entries = clsMap.get(`${day}:${slot.id}`) ?? [];
                            const sch = entries[0] ?? null;
                            const isCombinedElective = entries.length > 1;
                            return (
                              <td key={slot.id} className="border border-[#B8C4CC] p-0 align-top">
                                <div className="relative">
                                  {isCombinedElective && (
                                    <span
                                      className="absolute right-0.5 bottom-0.5 z-10 rounded bg-purple-700 px-1 text-[8px] font-bold text-white"
                                      title="Elective Basket"
                                    >
                                      EL
                                    </span>
                                  )}
                                  <TimetableCell
                                    schedule={sch}
                                    entries={entries}
                                    canEdit={canEdit}
                                    onClick={() => {
                                      setSelectedClassId(cls.id);
                                      setPanelData({
                                        schedule: sch,
                                        slot: { id: slot.id, label: slot.label },
                                        day,
                                        classId: cls.id,
                                      });
                                    }}
                                  />
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {viewMode === "class" && (() => {
            const activeBaskets = Array.from(
              new Set(
                (schedules ?? [])
                  .map((e) => basketLookup.get(`${effectiveClassId}:${e.subjectId}`))
                  .filter((v): v is string => Boolean(v)),
              ),
            );
            if (activeBaskets.length === 0) return null;
            return (
              <div className="border border-purple-300 bg-purple-50 px-3 py-1.5 text-xs text-purple-900">
                <strong>Elective Basket:</strong> {activeBaskets.join(", ")} — cells marked{" "}
                <span className="rounded bg-purple-700 px-1 text-[9px] font-bold text-white">EL</span>{" "}
                are scheduled simultaneously for student elective groups.
              </div>
            );
          })()}
          <div className="overflow-x-auto border border-[#B8C4CC]">
          <table className="w-full min-w-[700px] border-collapse text-xs">
            {/* Header: days */}
            <thead>
              <tr className="bg-[#D9D9D9]">
                <th className="border border-[#B8C4CC] px-2 py-1.5 text-left font-semibold text-[#374151] w-20">
                  Period
                </th>
                {DAYS.map((day) => (
                  <th
                    key={day}
                    className="border border-[#B8C4CC] px-2 py-1.5 font-semibold text-[#374151] text-center"
                  >
                    <span className="hidden sm:inline">{day}</span>
                    <span className="sm:hidden">{day.slice(0, 3)}</span>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {teachingSlots.map((slot) => (
                <tr key={slot.id} className="border-b border-[#D9D9D9]">
                  {/* Period label */}
                  <td className="border border-[#B8C4CC] bg-[#EAF4F6] px-2 py-1 align-top">
                    <p className="font-semibold text-[#111827] leading-tight">{slot.label}</p>
                    <p className="text-[9px] text-[#555F68] font-mono leading-tight">
                      {typeof slot.startTime === "string"
                        ? slot.startTime.slice(11, 16)
                        : new Date(slot.startTime).toISOString().slice(11, 16)}
                    </p>
                  </td>

                  {/* One cell per day */}
                  {DAYS.map((day) => {
                    const key = `${day}:${slot.id}`;
                    const entries = scheduleMap.get(key) ?? [];
                    const sch = entries[0] ?? null;
                    const isCombinedElective = entries.length > 1;
                    return (
                      <td key={day} className="border border-[#B8C4CC] p-0 align-top">
                        <div className="relative">
                          {isCombinedElective && (
                            <span
                              className="absolute right-0.5 bottom-0.5 z-10 rounded bg-purple-700 px-1 text-[8px] font-bold text-white"
                              title="Elective Basket"
                            >
                              EL
                            </span>
                          )}
                          <TimetableCell
                            schedule={sch}
                            entries={entries}
                            canEdit={canEdit}
                            onClick={() => handleCellClick({ id: slot.id, label: slot.label }, day)}
                          />
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-3 border border-[#B8C4CC] bg-white px-3 py-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-[#555F68]">Subjects:</span>
        {subjects.slice(0, 8).map((s) => (
          <span
            key={s.id}
            className="flex items-center gap-1 text-[10px] text-[#374151]"
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: subjectColor(s.shortCode, s.color) }}
            />
            {s.shortCode}
          </span>
        ))}
        {canEdit && (
          <span className="ml-auto text-[10px] text-[#555F68]">
            Click any cell to edit · Click empty cell to add
          </span>
        )}
      </div>

      {/* Session panel modal */}
      {panelData && (
        <SessionPanel
          schedule={panelData.schedule}
          slot={panelData.slot}
          day={panelData.day}
          classId={panelData.classId}
          onClose={() => setPanelData(null)}
          canEdit={canEdit}
          teachers={teachers}
          subjects={subjects}
          rooms={rooms}
          timeSlots={timeSlots}
          classes={classes}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
};
