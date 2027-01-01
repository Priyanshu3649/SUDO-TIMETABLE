import { AlertTriangle, Calendar, ChevronRight, Plus, X } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { useAbsences, useCreateAbsence, useCancelAbsence, useAffectedSchedules } from "@/features/absences/absences-hooks";
import { useGenerateSubstitutions } from "@/features/substitutions/substitutions-hooks";
import { useSchool } from "@/features/schools/school-context";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";

function todayString() {
  return new Date().toISOString().split("T")[0]!;
}

function AffectedSchedulesPanel({ absenceId, teacherName }: { absenceId: string; teacherName: string }) {
  const { data: schedules, isLoading } = useAffectedSchedules(absenceId);
  const generate = useGenerateSubstitutions();
  const { showToast } = useToast();

  const handleGenerate = (autoAssign: boolean) => {
    generate.mutate({ absenceId, autoAssign }, {
      onSuccess: (result) => showToast({
        title: autoAssign ? "Substitutions assigned" : "Substitutions queued",
        description: `${result.created} substitution(s) processed.`,
        variant: "success",
      }),
      onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
    });
  };

  if (isLoading) return <Skeleton className="h-24 w-full" />;

  return (
    <div className="border border-[#B8C4CC] bg-white mt-2">
      <div className="bg-[#EAF4F6] px-3 py-1.5 border-b border-[#B8C4CC] flex items-center justify-between">
        <span className="text-xs font-semibold text-[#2454D7]">
          Affected Lectures — {teacherName} ({schedules?.length ?? 0} periods)
        </span>
        <div className="flex gap-2">
          <button
            className="text-[11px] bg-[#2454D7] text-white px-2 py-0.5 hover:bg-[#1a3fa0] disabled:opacity-50"
            disabled={generate.isPending}
            onClick={() => handleGenerate(true)}
            type="button"
          >
            Auto-Assign Substitutes
          </button>
          <button
            className="text-[11px] border border-[#B8C4CC] px-2 py-0.5 hover:bg-[#D9D9D9]"
            disabled={generate.isPending}
            onClick={() => handleGenerate(false)}
            type="button"
          >
            Queue for Review
          </button>
        </div>
      </div>
      {(!schedules || schedules.length === 0) ? (
        <div className="p-3 text-sm text-[#555F68]">
          No scheduled lectures found for this teacher on the absence day. The timetable may not have been generated yet.
        </div>
      ) : (
        <div className="divide-y divide-[#D9D9D9]">
          {(schedules as Array<{
            id: string;
            dayOfWeek: string;
            class: { name: string; section: string };
            subject: { name: string };
            timeSlot: { label: string; startTime: string; endTime: string };
            room: { roomNumber: string } | null;
          }>).map((s) => (
            <div key={s.id} className="flex items-center gap-3 px-3 py-1.5 text-sm">
              <span className="font-medium text-[#2454D7]">{s.dayOfWeek}</span>
              <span className="text-[#111827]">{s.class.name} {s.class.section}</span>
              <span className="text-[#555F68]">·</span>
              <span className="text-[#111827]">{s.subject.name}</span>
              <span className="text-[#555F68]">·</span>
              <span className="font-mono text-xs text-[#555F68]">{s.timeSlot.label}</span>
              {s.room && <span className="text-xs text-[#555F68]">Room {s.room.roomNumber}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export const AbsencesPage = () => {
  const { activeSchoolId } = useSchool();
  const [selectedDate, setSelectedDate] = useState(todayString());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const { data: absences, isLoading } = useAbsences(selectedDate);
  const createAbsence = useCreateAbsence();
  const cancelAbsence = useCancelAbsence();
  const resources = useScheduleResources();
  const teachers = resources.teachers.data ?? [];
  const { showToast } = useToast();

  const [form, setForm] = useState({
    teacherId: "",
    absenceDate: todayString(),
    absenceType: "FullDay" as "FullDay" | "HalfDay" | "SelectedPeriods",
    reason: "",
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createAbsence.mutate(
      { ...form, reason: form.reason || undefined },
      {
        onSuccess: () => {
          showToast({ title: "Absence recorded", variant: "success" });
          setCreating(false);
          setForm({ teacherId: "", absenceDate: todayString(), absenceType: "FullDay", reason: "" });
        },
        onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
      },
    );
  };

  const handleCancel = (id: string) => {
    if (!confirm("Cancel this absence record?")) return;
    cancelAbsence.mutate(id, {
      onSuccess: () => showToast({ title: "Absence cancelled", variant: "success" }),
    });
  };

  if (!activeSchoolId) {
    return <div className="p-6 text-sm text-[#555F68]">Select a school to manage teacher absences.</div>;
  }

  return (
    <YatraSathiShell
      appName="Teacher Absences"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Absences", href: "/absences", active: true },
        { label: "Substitutions", href: "/substitutions" },
        { label: "Teachers", href: "/teachers" },
      ]}
      toolbarActions={
        <button
          className="flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]"
          onClick={() => setCreating(true)}
          type="button"
        >
          <Plus size={13} /> Mark Absent
        </button>
      }
      rightPanel={
        <div className="space-y-3">
          <p className="text-xs font-semibold text-[#2454D7] uppercase">Filter by Date</p>
          <input
            className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <div className="mt-2 rounded bg-[#EAF4F6] p-2 text-xs text-[#555F68]">
            <p className="font-semibold mb-1">Today's Summary</p>
            <p>{absences?.filter((a) => !a.isCancelled).length ?? 0} absent teacher(s)</p>
          </div>
        </div>
      }
      footerText={`Absences on ${selectedDate}: ${absences?.filter((a) => !a.isCancelled).length ?? 0}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Teacher Absence Management</h2>
        </div>

        {/* Create form */}
        {creating && (
          <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={handleCreate}>
            <p className="text-xs font-semibold text-[#2454D7] uppercase">Record Absence</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Teacher *</label>
                <TypeaheadSelect
                  className="w-full"
                  placeholder="Select teacher…"
                  required
                  value={form.teacherId}
                  onChange={(e) => setForm((p) => ({ ...p, teacherId: e.target.value }))}
                >
                  <option value="">Select teacher…</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>{t.fullName} ({t.department})</option>
                  ))}
                </TypeaheadSelect>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Absence Date *</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                  required
                  type="date"
                  value={form.absenceDate}
                  onChange={(e) => setForm((p) => ({ ...p, absenceDate: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Type</label>
                <TypeaheadSelect
                  className="w-full"
                  value={form.absenceType}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, absenceType: e.target.value as typeof form.absenceType }))
                  }
                >
                  <option value="FullDay">Full Day</option>
                  <option value="HalfDay">Half Day</option>
                  <option value="SelectedPeriods">Selected Periods</option>
                </TypeaheadSelect>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Reason</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                  placeholder="Optional"
                  value={form.reason}
                  onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50"
                disabled={createAbsence.isPending}
                type="submit"
              >
                {createAbsence.isPending ? "Saving…" : "Save Absence"}
              </button>
              <button className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]" onClick={() => setCreating(false)} type="button">
                Cancel
              </button>
            </div>
          </form>
        )}

        {isLoading && <div className="space-y-2">{[1, 2].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>}

        {!isLoading && (!absences || absences.length === 0) && (
          <div className="border border-dashed border-[#B8C4CC] p-8 text-center">
            <Calendar size={32} className="mx-auto mb-2 text-[#B8C4CC]" />
            <p className="text-sm font-medium text-[#555F68]">No absences recorded for {selectedDate}</p>
            <button className="mt-3 bg-[#2454D7] text-white px-3 py-1 text-xs hover:bg-[#1a3fa0]" onClick={() => setCreating(true)} type="button">
              Mark Teacher Absent
            </button>
          </div>
        )}

        {absences?.map((absence) => (
          <div key={absence.id} className={`border border-[#B8C4CC] bg-white ${absence.isCancelled ? "opacity-50" : ""}`}>
            <div className="flex items-center gap-3 px-3 py-2">
              <AlertTriangle size={15} className={absence.isCancelled ? "text-gray-400" : "text-amber-500"} />
              <span className="font-semibold text-sm text-[#111827]">{absence.teacher.fullName}</span>
              <span className="text-xs text-[#555F68]">{absence.teacher.department}</span>
              <span className={`ml-2 rounded px-2 py-0.5 text-[10px] font-semibold border ${
                absence.absenceType === "FullDay" ? "bg-red-100 text-red-700 border-red-300"
                : absence.absenceType === "HalfDay" ? "bg-orange-100 text-orange-700 border-orange-300"
                : "bg-yellow-100 text-yellow-700 border-yellow-300"
              }`}>
                {absence.absenceType}
              </span>
              {absence.reason && <span className="text-xs text-[#555F68] italic">"{absence.reason}"</span>}
              {absence.isCancelled && <span className="ml-auto text-xs text-gray-400">Cancelled</span>}
              {!absence.isCancelled && (
                <div className="ml-auto flex gap-2">
                  <button
                    className="text-xs text-[#2454D7] hover:underline flex items-center gap-1"
                    onClick={() => setExpandedId(expandedId === absence.id ? null : absence.id)}
                    type="button"
                  >
                    View Affected <ChevronRight size={12} className={expandedId === absence.id ? "rotate-90" : ""} />
                  </button>
                  <button className="text-xs text-red-500 hover:underline flex items-center gap-1" onClick={() => handleCancel(absence.id)} type="button">
                    <X size={12} /> Cancel
                  </button>
                </div>
              )}
            </div>
            {expandedId === absence.id && !absence.isCancelled && (
              <div className="px-3 pb-3">
                <AffectedSchedulesPanel absenceId={absence.id} teacherName={absence.teacher.fullName} />
              </div>
            )}
          </div>
        ))}
      </div>
    </YatraSathiShell>
  );
};
