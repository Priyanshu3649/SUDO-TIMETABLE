import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Ban, Edit3, Lock, Minus, Plus, Save, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { Combobox } from "@/components/ui/combobox";
import { HelpTip } from "@/components/ui/help-tip";
import { TimetableLegend } from "@/components/ui/timetable-legend";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { useDeveloperMode } from "@/features/preferences/developer-mode-context";
import { buildPrintHtml, printTimetable } from "@/features/schedules/schedule-print";
import type { ScheduleEntry as PrintScheduleEntry, TimeSlotOption } from "@/features/schedules/schedule-types";
import { useSchool } from "@/features/schools/school-context";
import { apiRequest } from "@/lib/api";

const BASE_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const HIDDEN_SLOTS_KEY = "sudo-timetable.hidden-grid-slots";
const USER_PREFS_KEY = "sudo-timetable.user-prefs";

interface ClassOpt { id: string; name: string; section: string }
interface SubjectOpt { id: string; name: string; shortCode: string; color?: string | null; category?: string | null }
interface TeacherOpt { id: string; fullName: string; employeeCode: string; alphaCode?: string | null; numericCode?: string | null }
interface RoomOpt { id: string; roomNumber: string; roomType?: string }
interface TimeSlotOpt { id: string; label: string; periodNumber: number; startTime: string; endTime: string }
interface AssignmentOpt { id: string; subjectId: string; teacherId: string }

interface AvailableSubject {
  subjectId: string;
  name: string;
  shortCode: string;
  color?: string | null;
  available: boolean;
  unavailableReason?: string;
  eligibleTeachers: TeacherOpt[];
  recommendedTeacher: TeacherOpt | null;
}

interface ScheduleEntry {
  id: string;
  classId: string;
  subjectId: string;
  teacherId: string;
  roomId: string | null;
  timeSlotId: string;
  dayOfWeek: string;
  status?: string;
  cancelReason?: string | null;
  isLocked?: boolean;
  subject?: SubjectOpt;
  teacher?: TeacherOpt;
  room?: RoomOpt | null;
  timeSlot?: TimeSlotOpt;
}

export function InteractiveTimetablePage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: classes = [] } = useQuery({
    queryKey: ["classes-list"],
    queryFn: () => apiRequest<ClassOpt[]>("/api/classes"),
  });
  const { data: teachers = [] } = useQuery({
    queryKey: ["teachers-list"],
    queryFn: () => apiRequest<TeacherOpt[]>("/api/teachers"),
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-list"],
    queryFn: () => apiRequest<SubjectOpt[]>("/api/subjects"),
  });
  const { state: devState } = useDeveloperMode();
  const { activeSchoolId, memberships } = useSchool();
  const activeSchoolName =
    memberships.find((m) => m.schoolId === activeSchoolId)?.school.name ?? "Sudo Timetable";
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printOpts, setPrintOpts] = useState({
    includeAssembly: false,
    includeLunch: true,
    includeBreaks: false,
  });

  const handleConfirmPrint = () => {
    const activeCls = classes.find((c) => c.id === activeClassId);
    if (!activeCls) return;
    const mappedSlots: TimeSlotOption[] = timeSlots.map((ts, idx) => ({
      id: ts.id,
      label: ts.label,
      slotType: /assembly/i.test(ts.label)
        ? "Assembly"
        : /lunch/i.test(ts.label)
          ? "Lunch"
          : /break/i.test(ts.label)
            ? "Break"
            : "Period",
      periodNumber: ts.periodNumber,
      sortOrder: idx,
      startTime: ts.startTime,
      endTime: ts.endTime,
      isBreak: /assembly|lunch|break/i.test(ts.label),
    }));
    const mappedSchedules: PrintScheduleEntry[] = schedules.map((s) => ({
      id: s.id,
      classId: s.classId,
      dayOfWeek: s.dayOfWeek as PrintScheduleEntry["dayOfWeek"],
      timeSlotId: s.timeSlotId,
      subjectId: s.subjectId,
      teacherId: s.teacherId,
      roomId: s.roomId,
      status: (s.status as PrintScheduleEntry["status"]) ?? "Published",
      isLocked: Boolean(s.isLocked),
      notes: null,
      createdAt: "",
      updatedAt: "",
      class: { id: activeCls.id, name: activeCls.name, section: activeCls.section, academicYear: "2026-2027" },
      subject: {
        id: s.subject?.id ?? s.subjectId,
        name: s.subject?.name ?? "Subject",
        shortCode: s.subject?.shortCode ?? "SUB",
        color: s.subject?.color ?? null,
      },
      teacher: {
        id: s.teacher?.id ?? s.teacherId,
        fullName: s.teacher?.fullName ?? "Teacher",
        employeeCode: s.teacher?.employeeCode ?? "",
        alphaCode: s.teacher?.alphaCode ?? null,
        department: "",
        color: null,
      },
      room: s.room ? { id: s.room.id, roomNumber: s.room.roomNumber, building: "", capacity: 0, roomType: "" } : null,
      timeSlot: mappedSlots.find((t) => t.id === s.timeSlotId) ?? {
        id: s.timeSlotId,
        label: s.timeSlot?.label ?? "Period",
        slotType: "Period",
        periodNumber: s.timeSlot?.periodNumber ?? 1,
        sortOrder: 0,
        startTime: s.timeSlot?.startTime ?? "08:00",
        endTime: s.timeSlot?.endTime ?? "08:45",
        isBreak: false,
      },
    }));
    const html = buildPrintHtml(
      [{ id: activeCls.id, name: activeCls.name, section: activeCls.section }],
      mappedSchedules,
      mappedSlots,
      {
        ...printOpts,
        schoolName: activeSchoolName,
        academicYear: "2026-2027",
      },
    );
    setPrintModalOpen(false);
    printTimetable(html);
  };
  const { data: rooms = [] } = useQuery({
    queryKey: ["rooms-list"],
    queryFn: () => apiRequest<RoomOpt[]>("/api/rooms"),
  });
  const { data: timeSlots = [] } = useQuery({
    queryKey: ["timeslots-list"],
    queryFn: () => apiRequest<TimeSlotOpt[]>("/api/timeslots"),
  });

  const [selectedClassId, setSelectedClassId] = useState<string>("");
  const activeClassId = selectedClassId || classes[0]?.id || "";
  const userPrefs = useMemo(() => {
    try {
      const raw = localStorage.getItem(USER_PREFS_KEY);
      if (raw) {
        return {
          gridDensity: "comfortable" as "comfortable" | "compact",
          showTeacherCodes: true,
          showFreeLabel: false,
          showSunday: false,
          ...(JSON.parse(raw) as Record<string, unknown>),
        };
      }
    } catch {
      // ignore
    }
    return {
      gridDensity: "comfortable" as "comfortable" | "compact",
      showTeacherCodes: true,
      showFreeLabel: false,
      showSunday: false,
    };
  }, []);

  const days = useMemo(
    () => (userPrefs.showSunday ? [...BASE_DAYS, "Sunday"] : [...BASE_DAYS]),
    [userPrefs.showSunday],
  );

  const [hiddenSlotIds, setHiddenSlotIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(HIDDEN_SLOTS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HIDDEN_SLOTS_KEY, JSON.stringify(hiddenSlotIds));
    } catch {
      // ignore storage errors
    }
  }, [hiddenSlotIds]);

  const hideSlot = (slotId: string) => {
    setHiddenSlotIds((prev) => (prev.includes(slotId) ? prev : [...prev, slotId]));
  };
  const restoreSlot = (slotId: string) => {
    setHiddenSlotIds((prev) => prev.filter((id) => id !== slotId));
  };
  const restoreAllSlots = () => setHiddenSlotIds([]);

  // Subject → assigned teacher map (from Teacher Assignment module)
  const { data: classAssignments = [] } = useQuery({
    queryKey: ["class-teacher-assignments", activeClassId],
    enabled: Boolean(activeClassId),
    queryFn: () =>
      apiRequest<AssignmentOpt[]>(
        `/api/teacher-assignments/class/${encodeURIComponent(activeClassId)}`,
      ),
  });
  const assignedTeacherBySubject = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of classAssignments) {
      if (!map.has(a.subjectId)) map.set(a.subjectId, a.teacherId);
    }
    return map;
  }, [classAssignments]);

  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ["interactive-schedules", activeClassId],
    enabled: Boolean(activeClassId),
    queryFn: () =>
      apiRequest<ScheduleEntry[]>(
        `/api/schedules?classId=${encodeURIComponent(activeClassId)}&limit=500`,
      ),
  });

  const { data: electiveBaskets = [] } = useQuery({
    queryKey: ["elective-baskets"],
    queryFn: () =>
      apiRequest<Array<{ id: string; name: string; classId: string | null; classIds: string[] | null; subjectIds: string[] }>>(
        "/api/elective-baskets",
      ),
  });

  const basketBySubject = useMemo(() => {
    const map = new Map<string, string>();
    if (!activeClassId) return map;
    for (const b of electiveBaskets) {
      const applies = b.classIds?.length
        ? b.classIds.includes(activeClassId)
        : b.classId
          ? b.classId === activeClassId
          : true;
      if (!applies) continue;
      for (const sid of b.subjectIds ?? []) {
        map.set(sid, b.name);
      }
    }
    return map;
  }, [electiveBaskets, activeClassId]);

  const [selected, setSelected] = useState<ScheduleEntry | null>(null);
  const [mode, setMode] = useState<"edit" | "swap" | "cancel">("edit");
  const [swapTargetId, setSwapTargetId] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [editSubjectId, setEditSubjectId] = useState("");
  const [editTeacherId, setEditTeacherId] = useState("");
  const [editRoomId, setEditRoomId] = useState("");

  // Smart subject filtering based on class allocation + teacher assignment + time-interval availability
  const { data: availableSubjects = [] } = useQuery({
    queryKey: ["available-subjects", activeClassId, selected?.dayOfWeek, selected?.timeSlotId, selected?.id],
    enabled: Boolean(selected && activeClassId),
    queryFn: () =>
      apiRequest<AvailableSubject[]>(
        `/api/schedules/available-subjects?classId=${encodeURIComponent(activeClassId)}&dayOfWeek=${encodeURIComponent(selected!.dayOfWeek)}&timeSlotId=${encodeURIComponent(selected!.timeSlotId)}&excludeScheduleId=${encodeURIComponent(selected!.id)}`,
      ),
  });

  const sortedSlots = useMemo(() => {
    const timeKey = (raw: string) => {
      const t = raw.includes("T") ? (raw.split("T")[1] ?? raw) : raw;
      return t.slice(0, 8);
    };
    return [...timeSlots].sort((a, b) => {
      const diff = timeKey(a.startTime).localeCompare(timeKey(b.startTime));
      return diff !== 0 ? diff : a.periodNumber - b.periodNumber;
    });
  }, [timeSlots]);

  const visibleSlots = useMemo(
    () => sortedSlots.filter((s) => !hiddenSlotIds.includes(s.id)),
    [sortedSlots, hiddenSlotIds],
  );
  const hiddenSlots = useMemo(
    () => sortedSlots.filter((s) => hiddenSlotIds.includes(s.id)),
    [sortedSlots, hiddenSlotIds],
  );

  const cellMap = useMemo(() => {
    const map = new Map<string, ScheduleEntry[]>();
    for (const entry of schedules) {
      const k = `${entry.dayOfWeek}:${entry.timeSlotId}`;
      const list = map.get(k) ?? [];
      list.push(entry);
      map.set(k, list);
    }
    return map;
  }, [schedules]);

  const openEditor = (entry: ScheduleEntry) => {
    setSelected(entry);
    setEditSubjectId(entry.subjectId);
    setEditTeacherId(entry.teacherId);
    setEditRoomId(entry.roomId ?? "");
    setMode("edit");
    setSwapTargetId("");
    setCancelReason("");
  };

  const handleSubjectChange = (newSubjectId: string) => {
    setEditSubjectId(newSubjectId);
    // Prefer the teacher explicitly assigned to this subject in the Teacher Assignment
    // module; otherwise fall back to the first eligible/available teacher.
    const assigned = assignedTeacherBySubject.get(newSubjectId);
    if (assigned) {
      setEditTeacherId(assigned);
      return;
    }
    const match = availableSubjects.find((s) => s.subjectId === newSubjectId);
    if (match?.recommendedTeacher) {
      setEditTeacherId(match.recommendedTeacher.id);
    }
  };

  // Teacher options: teachers assigned to the selected subject float to the top.
  const teacherOptions = useMemo(() => {
    const opts = teachers.map((t) => ({
      value: t.id,
      label: t.fullName,
      hint: `(${t.numericCode ?? t.employeeCode})`,
    }));
    const assignedId = assignedTeacherBySubject.get(editSubjectId);
    if (!assignedId) return opts;
    const index = opts.findIndex((o) => o.value === assignedId);
    if (index <= 0) return opts;
    const [assignedOpt] = opts.splice(index, 1);
    opts.unshift({ ...assignedOpt!, hint: `${assignedOpt!.hint} · assigned` });
    return opts;
  }, [teachers, editSubjectId, assignedTeacherBySubject]);

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; subjectId: string; teacherId: string; roomId: string | null }) =>
      apiRequest(`/api/schedules/${encodeURIComponent(payload.id)}`, {
        method: "PUT",
        body: JSON.stringify({
          subjectId: payload.subjectId,
          teacherId: payload.teacherId,
          roomId: payload.roomId,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["interactive-schedules"] });
      showToast({ title: "Lecture updated", variant: "success" });
      setSelected(null);
    },
    onError: (err) => showToast({ title: "Update failed", description: String(err), variant: "warning" }),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiRequest(`/api/schedules/${encodeURIComponent(id)}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["interactive-schedules"] });
      showToast({ title: "Lecture cancelled (history preserved)", variant: "success" });
      setSelected(null);
    },
    onError: (err) => showToast({ title: "Cancel failed", description: String(err), variant: "warning" }),
  });

  const swapMutation = useMutation({
    mutationFn: ({ firstScheduleId, secondScheduleId }: { firstScheduleId: string; secondScheduleId: string }) =>
      apiRequest("/api/schedules/swap", {
        method: "POST",
        body: JSON.stringify({ firstScheduleId, secondScheduleId }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["interactive-schedules"] });
      showToast({ title: "Lectures swapped atomically", variant: "success" });
      setSelected(null);
    },
    onError: (err) => showToast({ title: "Swap failed", description: String(err), variant: "warning" }),
  });

  const [genOptionsOpen, setGenOptionsOpen] = useState(false);
  const [genOpts, setGenOpts] = useState({
    firstPeriodClassTeacher: true,
    gamesPeriods: true,
    electiveBaskets: true,
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      apiRequest<{
        engine: string;
        status: string;
        createdCount: number;
        unplacedCount: number;
        diagnostics: string[];
      }>("/api/generator/generate", {
        method: "POST",
        body: JSON.stringify({
          preserveLocked: true,
          replaceExisting: true,
          ...genOpts,
        }),
      }),
    onSuccess: (res) => {
      setGenOptionsOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["interactive-schedules"] });
      showToast({
        title: `Generated ${res.createdCount} lectures (${res.status})`,
        description: `Engine: ${res.engine}. Unplaced: ${res.unplacedCount}.`,
        variant: res.unplacedCount === 0 ? "success" : "warning",
      });
    },
    onError: (err) => showToast({ title: "Generation failed", description: String(err), variant: "warning" }),
  });

  const exportCsv = () => {
    const className = classes.find((c) => c.id === activeClassId)?.name ?? "class";
    const header = "Class,Day,Period,StartTime,EndTime,Subject,Teacher,Room,Status\n";
    const body = schedules
      .map(
        (s) =>
          `"${className}","${s.dayOfWeek}","${s.timeSlot?.label ?? ""}","${formatTime(s.timeSlot?.startTime ?? "")}","${formatTime(s.timeSlot?.endTime ?? "")}","${s.subject?.name ?? ""}","${s.teacher?.fullName ?? ""}","${s.room?.roomNumber ?? ""}","${s.status ?? "Published"}"`,
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `timetable-${className.toLowerCase().replace(/\s+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatTime = (val: string) => {
    const match = val.match(/(\d{2}:\d{2})/);
    return match ? match[1] : val;
  };

  const teacherCode = (t?: TeacherOpt): string | null =>
    t?.alphaCode ?? t?.numericCode ?? null;

  const isLabSubject = (s?: SubjectOpt): boolean =>
    Boolean(s && (s.category === "Lab" || /lab/i.test(s.name)));

  return (
    <YatraSathiShell
      appName="Sudo Timetable"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Interactive Grid", href: "/timetable-grid", active: true },
        { label: "Subject Allocation", href: "/subject-allocations" },
        { label: "Teacher Assignment", href: "/teacher-assignments" },
        { label: "Teachers", href: "/teachers" },
      ]}
      toolbarActions={
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="font-semibold text-[#26394B]">Class / Section:</label>
          <Combobox
            ariaLabel="Class / Section"
            className="w-48"
            options={classes.map((c) => ({
              value: c.id,
              label: `${c.name}${c.section ? `-${c.section}` : ""}`,
            }))}
            placeholder="Type to search class..."
            value={activeClassId}
            onChange={(v) => setSelectedClassId(v)}
          />
          <span className="text-[#555F68]">
            Click any box to edit (smart subject filter + auto teacher), cancel, or atomically swap.
          </span>
          <button
            type="button"
            disabled={generateMutation.isPending}
            onClick={() => setGenOptionsOpen(true)}
            className="ml-auto bg-[#2454D7] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
          >
            {generateMutation.isPending ? "Generating..." : "Auto-Generate Timetable"}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="border border-[#B8C4CC] bg-white px-2.5 py-1 text-xs font-medium hover:bg-[#D9D9D9]"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setPrintModalOpen(true)}
            className="border border-[#B8C4CC] bg-white px-2.5 py-1 text-xs font-medium hover:bg-[#D9D9D9]"
          >
            Print A4
          </button>
        </div>
      }
      footerText={`Interactive Timetable (Mon–Sat) | ${schedules.length} sessions | ${visibleSlots.length}/${sortedSlots.length} periods shown`}
    >
      <div className="border border-[#B8C4CC] bg-white">
        <div className="flex items-center justify-between bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white">
          <span>
            Weekly Timetable Grid — Monday to Saturday{" "}
            {(() => {
              const c = classes.find((x) => x.id === activeClassId);
              return c ? `${c.name}${c.section ? `-${c.section}` : ""}` : "";
            })()}
          </span>
          <span className="flex items-center gap-1.5 rounded bg-white/20 px-2 py-0.5 text-[10px]">
            Period 1 = Class Teacher Daily
            <HelpTip
              title="Interactive Grid Controls"
              whatIsIt="Weekly timetable matrix with Days as rows and Periods as columns."
              howToUse="Click any lecture box to edit, cancel, or swap it. Click '-' on a period header to hide unused columns like Assembly or Lunch."
              whatItDoes="Updates live timetable schedules in MySQL and automatically checks for teacher and room conflicts."
              light
            />
          </span>
        </div>

        {hiddenSlots.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#D9D9D9] bg-[#EAF4F6] px-3 py-1.5 text-[11px] text-[#26394B]">
            <span className="font-semibold">Hidden columns:</span>
            {hiddenSlots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                onClick={() => restoreSlot(slot.id)}
                className="inline-flex items-center gap-1 rounded border border-[#B8C4CC] bg-white px-2 py-0.5 text-[10px] font-medium text-[#2454D7] hover:bg-[#D9D9D9]/40"
                title={`Restore ${slot.label}`}
              >
                <Plus size={10} />
                {slot.label}
              </button>
            ))}
            <button
              type="button"
              onClick={restoreAllSlots}
              className="ml-auto text-[10px] font-semibold text-[#2454D7] hover:underline"
            >
              Show all
            </button>
          </div>
        )}

        {(() => {
          const activeBaskets = Array.from(
            new Set(
              schedules
                .map((s) => basketBySubject.get(s.subjectId))
                .filter((v): v is string => Boolean(v)),
            ),
          );
          if (activeBaskets.length === 0) return null;
          return (
            <div className="border-b border-purple-200 bg-purple-50 px-3 py-1.5 text-[11px] text-purple-900">
              <strong>Elective Basket:</strong> {activeBaskets.join(", ")} — cells marked{" "}
              <span className="rounded bg-purple-700 px-1 text-[9px] font-bold text-white">EL</span>{" "}
              belong to the shared elective basket.
            </div>
          );
        })()}

        {isLoading ? (
          <div className="p-6 text-center text-xs text-gray-500">Loading timetable...</div>
        ) : (
          <>
          {/* Mobile Day-Card View (<640px) */}
          <div className="space-y-2 p-2 sm:hidden">
            {days.map((day) => (
              <div key={day} className="border border-[#B8C4CC] bg-white">
                <div className="bg-[#1E3A5F] px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-white">
                  {day}
                </div>
                <div className="divide-y divide-[#E5E7EB]">
                  {visibleSlots.map((slot) => {
                    const entries = cellMap.get(`${day}:${slot.id}`) ?? [];
                    const entry = entries[0];
                    return (
                      <div key={slot.id} className="flex items-center justify-between gap-2 px-3 py-2">
                        <div className="w-24 shrink-0">
                          <div className="text-xs font-semibold text-[#1E3A5F]">{slot.label}</div>
                          <div className="text-[11px] font-mono text-[#374151]">
                            {formatTime(slot.startTime)}
                          </div>
                        </div>
                        {entry ? (
                          <button
                            type="button"
                            onClick={() => openEditor(entry)}
                            className="min-h-[44px] flex-1 rounded-sm border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-left"
                            style={{
                              borderLeftWidth: 3,
                              borderLeftColor:
                                devState.customSubjectColors[entry.subjectId] ?? entry.subject?.color ?? "#1E3A5F",
                            }}
                          >
                            <div className="text-xs font-semibold text-[#111827]">
                              {entries.length > 1
                                ? entries.map((e) => e.subject?.name).join(" / ")
                                : entry.subject?.name}
                            </div>
                            <div className="text-[11px] text-[#374151]">
                              {entry.teacher?.fullName} {entry.room?.roomNumber ? `· ${entry.room.roomNumber}` : ""}
                            </div>
                          </button>
                        ) : (
                          <div className="flex-1 text-right text-[11px] text-[#6B7280]">—</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Matrix View */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-xs">
              <thead>
                <tr className="bg-[#D9D9D9] text-[#111827]">
                  <th className="w-28 border border-[#B8C4CC] px-2 py-2 text-left font-semibold">
                    Day
                  </th>
                  {visibleSlots.map((slot) => (
                    <th key={slot.id} className="group relative border border-[#B8C4CC] px-2 py-2 text-center font-semibold">
                      <div className="flex items-center justify-center gap-1 pr-4">
                        <span>{slot.label}</span>
                      </div>
                      <div className="text-[10px] font-normal text-[#555F68] pr-4">
                        {formatTime(slot.startTime)}–{formatTime(slot.endTime)}
                      </div>
                      <button
                        type="button"
                        onClick={() => hideSlot(slot.id)}
                        title={`Hide ${slot.label} column`}
                        className="absolute top-1 right-1 rounded p-0.5 text-[#555F68] hover:bg-red-100 hover:text-red-600"
                      >
                        <Minus size={11} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days.map((day) => (
                  <tr key={day}>
                    <td className="border border-[#B8C4CC] bg-[#EAF4F6] px-2 py-2 font-semibold text-[#26394B]">
                      {day}
                    </td>
                    {visibleSlots.map((slot) => {
                      const entries = cellMap.get(`${day}:${slot.id}`) ?? [];
                      const entry = entries[0];
                      const isFirst = slot.periodNumber === 1;
                      const isCancelled = entry?.status === "Cancelled";
                      const isLab = isLabSubject(entry?.subject);
                      const tCode = teacherCode(entry?.teacher);
                      return (
                        <td key={slot.id} className="border border-[#B8C4CC] p-1 align-top">
                          {entries.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => openEditor(entry!)}
                              className="group relative flex w-full flex-col rounded-sm border border-[#D1D5DB] bg-white p-1.5 text-left transition hover:border-[#2454D7] hover:shadow"
                              style={{ borderLeftWidth: 4, borderLeftColor: "#7E22CE" }}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-bold text-purple-700">
                                  {entries.map((e) => e.subject?.name ?? e.subject?.shortCode).join(" / ")}
                                </span>
                                <span className="rounded bg-purple-700 px-1 text-[9px] font-bold text-white">
                                  EL
                                </span>
                              </div>
                              <div className="mt-0.5 space-y-0.5">
                                {entries.map((e) => (
                                  <div key={e.id} className="text-[11px] leading-snug text-[#374151]">
                                    <span className="font-semibold text-purple-700">{e.subject?.name}:</span>{" "}
                                    {e.teacher?.fullName ?? "Teacher"}{" "}
                                    <span className="text-[#6B7280]">({e.room?.roomNumber ?? "No Room"})</span>
                                  </div>
                                ))}
                              </div>
                            </button>
                          ) : entry ? (
                            <button
                              type="button"
                              onClick={() => openEditor(entry)}
                              className={`group relative flex w-full flex-col rounded-sm border border-[#D1D5DB] bg-white p-1.5 text-left transition hover:border-[#2454D7] hover:shadow ${
                                isCancelled ? "opacity-60" : ""
                              }`}
                              style={{
                                borderLeftWidth: 4,
                                borderLeftColor: isCancelled
                                  ? "#DC2626"
                                  : isLab
                                    ? "#EA580C"
                                    : devState.customSubjectColors[entry.subjectId] ?? entry.subject?.color ?? "#2563EB",
                              }}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`text-xs font-semibold ${isCancelled ? "line-through" : ""}`}
                                  style={{
                                    color: isCancelled
                                      ? "#DC2626"
                                      : isLab
                                        ? "#EA580C"
                                        : devState.customSubjectColors[entry.subjectId] ?? entry.subject?.color ?? "#2563EB",
                                  }}
                                >
                                  {entry.subject?.name ?? "Subject"}
                                </span>
                                <span className="flex items-center gap-0.5">
                                  {isCancelled && (
                                    <span className="rounded bg-red-600 px-1 text-[9px] font-bold text-white">
                                      CNCL
                                    </span>
                                  )}
                                  {isLab && !isCancelled && (
                                    <span className="rounded bg-orange-600 px-1 text-[9px] font-bold text-white">
                                      LAB
                                    </span>
                                  )}
                                  {!isCancelled && isFirst && (
                                    <span className="rounded bg-[#2454D7] px-1 text-[9px] font-bold text-white">
                                      CT
                                    </span>
                                  )}
                                  {entry.isLocked && <Lock size={10} className="text-amber-600" />}
                                </span>
                              </div>
                              <span className="text-[11px] text-[#374151]">
                                {entry.teacher?.fullName ?? "Teacher"}
                                {userPrefs.showTeacherCodes && tCode && (
                                  <span className="ml-1 rounded bg-[#26394B]/10 px-1 font-mono text-[9px] font-semibold text-[#26394B]">
                                    {tCode}
                                  </span>
                                )}
                              </span>
                              <span className="text-[10px] text-[#6B7280]">
                                {entry.room?.roomNumber ?? "No Room"}
                              </span>
                              <Edit3
                                size={11}
                                className="absolute right-1 bottom-1 hidden text-[#2454D7] group-hover:block"
                              />
                            </button>
                          ) : (
                            <div
                              className={`flex items-center justify-center rounded-sm border border-dashed border-[#E5E7EB] bg-[#FAFAFA] text-[10px] text-gray-400 ${
                                userPrefs.gridDensity === "compact" ? "h-10" : "h-14"
                              }`}
                            >
                              {userPrefs.showFreeLabel ? "Free" : ""}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      <div className="mt-2">
        <TimetableLegend subjects={subjects} teachers={teachers} defaultOpen={true} />
      </div>

      {/* Print Options Dialog */}
      {printModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm border border-[#B8C4CC] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2 text-xs font-semibold text-white">
              <span>Print A4 Timetable Options</span>
              <button type="button" onClick={() => setPrintModalOpen(false)} className="hover:opacity-80">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs">
              <p className="text-[#555F68]">Choose which non-teaching slots to include on the A4 sheet:</p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOpts.includeAssembly}
                  onChange={(e) => setPrintOpts((p) => ({ ...p, includeAssembly: e.target.checked }))}
                />
                Include Assembly
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOpts.includeLunch}
                  onChange={(e) => setPrintOpts((p) => ({ ...p, includeLunch: e.target.checked }))}
                />
                Include Lunch
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOpts.includeBreaks}
                  onChange={(e) => setPrintOpts((p) => ({ ...p, includeBreaks: e.target.checked }))}
                />
                Include Short Breaks
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPrintModalOpen(false)}
                  className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPrint}
                  className="bg-[#2454D7] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1a3fa0]"
                >
                  Print A4 Sheet
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Auto-generate options dialog */}
      {genOptionsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md border border-[#B8C4CC] bg-white shadow-xl">
            <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2 text-xs font-semibold text-white">
              <span>Auto-Generate Timetable — Options</span>
              <button type="button" onClick={() => setGenOptionsOpen(false)} className="hover:opacity-80">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs">
              <p className="text-[#555F68]">
                Generates the whole school timetable from current allocations and teacher
                assignments. Locked lectures are preserved; existing unlocked lectures are replaced.
              </p>
              {(
                [
                  {
                    key: "firstPeriodClassTeacher" as const,
                    label: "First lecture is class teacher",
                    hint: "Give the class teacher the highest priority for the first period every day (attendance duty).",
                  },
                  {
                    key: "gamesPeriods" as const,
                    label: "Games periods",
                    hint: "Use each class's configured games day/period (Classes page). Multiple classes may share the same games slot.",
                  },
                  {
                    key: "electiveBaskets" as const,
                    label: "Elective baskets",
                    hint: "Place all subjects of an elective basket in the same slot so the class splits into groups across rooms/teachers.",
                  },
                ]
              ).map((opt) => (
                <label key={opt.key} className="flex cursor-pointer items-start gap-2 rounded border border-[#B8C4CC] p-2.5 hover:bg-[#F1F5F9]">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={genOpts[opt.key]}
                    onChange={(e) => setGenOpts((prev) => ({ ...prev, [opt.key]: e.target.checked }))}
                  />
                  <span>
                    <span className="block font-semibold text-[#26394B]">{opt.label}</span>
                    <span className="block text-[10px] text-[#555F68]">{opt.hint}</span>
                  </span>
                </label>
              ))}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGenOptionsOpen(false)}
                  className="border border-[#B8C4CC] bg-white px-3 py-1.5 font-semibold hover:bg-[#F1F5F9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={generateMutation.isPending}
                  onClick={() => generateMutation.mutate()}
                  className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  {generateMutation.isPending ? "Generating..." : "Generate"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Lecture Edit / Swap / Cancel Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md border border-[#B8C4CC] bg-[#F8F7C9] shadow-xl">
            <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2 text-xs font-semibold text-white">
              <span>
                {selected.dayOfWeek} · {selected.timeSlot?.label ?? "Period"}
              </span>
              <button type="button" onClick={() => setSelected(null)} className="hover:opacity-80">
                <X size={14} />
              </button>
            </div>

            <div className="space-y-3 p-3 text-xs">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className={`flex-1 border px-2 py-1 font-semibold ${
                    mode === "edit" ? "border-[#2454D7] bg-[#2454D7] text-white" : "border-[#B8C4CC] bg-white"
                  }`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setMode("swap")}
                  className={`flex flex-1 items-center justify-center gap-1 border px-2 py-1 font-semibold ${
                    mode === "swap" ? "border-[#2454D7] bg-[#2454D7] text-white" : "border-[#B8C4CC] bg-white"
                  }`}
                >
                  <ArrowLeftRight size={12} /> Swap
                </button>
                <button
                  type="button"
                  onClick={() => setMode("cancel")}
                  className={`flex flex-1 items-center justify-center gap-1 border px-2 py-1 font-semibold ${
                    mode === "cancel" ? "border-red-600 bg-red-600 text-white" : "border-[#B8C4CC] bg-white text-red-700"
                  }`}
                >
                  <Ban size={12} /> Cancel
                </button>
              </div>

              {mode === "edit" && (
                <>
                  <div>
                    <label className="mb-0.5 block font-medium text-[#555F68]">
                      Subject (Filtered by Class Allocation &amp; Teacher Availability)
                    </label>
                    <TypeaheadSelect
                      className="w-full"
                      placeholder="Search subject…"
                      value={editSubjectId}
                      onChange={(e) => handleSubjectChange(e.target.value)}
                    >
                      {availableSubjects.length === 0 && (
                        <option value={selected.subjectId}>
                          {selected.subject?.name ?? "Current Subject"} (allocate subjects in Subject Allocation)
                        </option>
                      )}
                      {availableSubjects.map((s) => (
                        <option key={s.subjectId} value={s.subjectId} disabled={!s.available}>
                          {s.name}
                          {!s.available ? ` — ${s.unavailableReason}` : s.recommendedTeacher ? ` (${s.recommendedTeacher.fullName})` : ""}
                        </option>
                      ))}
                    </TypeaheadSelect>
                  </div>

                  <div>
                    <label className="mb-0.5 block font-medium text-[#555F68]">
                      Teacher (typed search — teachers assigned to this subject shown first)
                    </label>
                    <Combobox
                      ariaLabel="Teacher"
                      options={teacherOptions}
                      placeholder="Type teacher name..."
                      value={editTeacherId}
                      onChange={(v) => setEditTeacherId(v)}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block font-medium text-[#555F68]">Room</label>
                    <TypeaheadSelect
                      className="w-full"
                      placeholder="No Room"
                      value={editRoomId}
                      onChange={(e) => setEditRoomId(e.target.value)}
                    >
                      <option value="">No Room</option>
                      {rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.roomNumber} ({r.roomType ?? "Room"})
                        </option>
                      ))}
                    </TypeaheadSelect>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button type="button" onClick={() => setSelected(null)} className="border border-[#B8C4CC] bg-white px-3 py-1">
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={updateMutation.isPending}
                      onClick={() =>
                        updateMutation.mutate({
                          id: selected.id,
                          subjectId: editSubjectId,
                          teacherId: editTeacherId,
                          roomId: editRoomId || null,
                        })
                      }
                      className="flex items-center gap-1 bg-[#2454D7] px-3 py-1 font-semibold text-white disabled:opacity-50"
                    >
                      <Save size={12} /> {updateMutation.isPending ? "Saving..." : "Save Change"}
                    </button>
                  </div>
                </>
              )}

              {mode === "swap" && (
                <>
                  <div>
                    <label className="mb-0.5 block font-medium text-[#555F68]">
                      Swap atomically with:
                    </label>
                    <TypeaheadSelect
                      className="w-full"
                      placeholder="-- Choose another slot --"
                      value={swapTargetId}
                      onChange={(e) => setSwapTargetId(e.target.value)}
                    >
                      <option value="">-- Choose another slot --</option>
                      {schedules
                        .filter((s) => s.id !== selected.id && s.status !== "Cancelled")
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.dayOfWeek} · {s.timeSlot?.label ?? "Slot"} · {s.subject?.name} ({s.teacher?.fullName})
                          </option>
                        ))}
                    </TypeaheadSelect>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button type="button" onClick={() => setSelected(null)} className="border border-[#B8C4CC] bg-white px-3 py-1">
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={!swapTargetId || swapMutation.isPending}
                      onClick={() =>
                        swapMutation.mutate({
                          firstScheduleId: selected.id,
                          secondScheduleId: swapTargetId,
                        })
                      }
                      className="flex items-center gap-1 bg-[#2454D7] px-3 py-1 font-semibold text-white disabled:opacity-50"
                    >
                      <ArrowLeftRight size={12} /> {swapMutation.isPending ? "Swapping..." : "Confirm Swap"}
                    </button>
                  </div>
                </>
              )}

              {mode === "cancel" && (
                <>
                  <p className="text-[#555F68]">
                    Cancelling preserves the lecture record and records the reason in audit history.
                  </p>
                  <div>
                    <label className="mb-0.5 block font-medium text-[#555F68]">Cancellation Reason *</label>
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="e.g. Assembly extended, teacher on duty..."
                      className="w-full border border-[#B8C4CC] bg-white px-2 py-1.5"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button type="button" onClick={() => setSelected(null)} className="border border-[#B8C4CC] bg-white px-3 py-1">
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={!cancelReason.trim() || cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate({ id: selected.id, reason: cancelReason.trim() })}
                      className="flex items-center gap-1 bg-red-600 px-3 py-1 font-semibold text-white disabled:opacity-50"
                    >
                      <Ban size={12} /> {cancelMutation.isPending ? "Cancelling..." : "Cancel Lecture"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </YatraSathiShell>
  );
}
