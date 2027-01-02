import { useState } from "react";

import { DataGrid } from "@/components/data-grid/DataGrid";
import { Button } from "@/components/ui/button";
import { buildClassTeacherPrintHtml, printTimetable } from "@/features/schedules/schedule-print";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";
import { useResourceMutations } from "@/features/schedules/schedule-hooks";
import { downloadTextFile } from "@/features/schedules/schedule-import-export";
import type { ClassFormValues, DayOfWeek } from "@/features/schedules/schedule-types";
import { useSchool } from "@/features/schools/school-context";

const DAYS: DayOfWeek[] = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const EMPTY_FORM: ClassFormValues = {
  academicYear: "",
  classTeacherId: null,
  gamesDayOfWeek: null,
  gamesPeriodCount: 1,
  gamesPeriodNumber: null,
  name: "",
  section: "",
  stream: null,
  subStream: null,
};

export const ClassesPage = () => {
  const resources = useScheduleResources();
  const mutations = useResourceMutations();
  const classes = resources.classes.data ?? [];
  const teachers = resources.teachers.data ?? [];
  const { activeSchoolId, memberships } = useSchool();
  const activeSchoolName =
    memberships.find((m) => m.schoolId === activeSchoolId)?.school.name ?? "Sudo Timetable";
  const [form, setForm] = useState<ClassFormValues>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);

  const set = <K extends keyof ClassFormValues>(key: K, value: ClassFormValues[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const startEdit = (id: string) => {
    const schoolClass = classes.find((c) => c.id === id);
    if (!schoolClass) return;
    setForm({
      academicYear: schoolClass.academicYear,
      classTeacherId: schoolClass.classTeacherId ?? null,
      gamesDayOfWeek: schoolClass.gamesDayOfWeek ?? null,
      gamesPeriodCount: schoolClass.gamesPeriodCount ?? 1,
      gamesPeriodNumber: schoolClass.gamesPeriodNumber ?? null,
      name: schoolClass.name,
      section: schoolClass.section,
      stream: schoolClass.stream ?? null,
      subStream: schoolClass.subStream ?? null,
    });
    setEditingId(id);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const payload: ClassFormValues = {
      ...form,
      section: form.section || "",
      stream: form.stream || null,
      subStream: form.subStream || null,
      gamesPeriodCount: form.gamesDayOfWeek ? (form.gamesPeriodCount ?? 1) : 1,
      gamesPeriodNumber:
        form.gamesDayOfWeek && form.gamesPeriodNumber ? form.gamesPeriodNumber : null,
    };
    if (editingId) {
      mutations.updateClass.mutate(
        { classId: editingId, values: payload },
        { onSuccess: resetForm },
      );
    } else {
      mutations.createClass.mutate(payload, { onSuccess: resetForm });
    }
  };

  const teacherName = (id?: string | null) =>
    teachers.find((t) => t.id === id)?.fullName ?? "—";

  const fieldClass =
    "h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7] disabled:bg-[#E5E7EB]";

  return (
    <div className="space-y-3">
      <div className="bg-[#2454D7] px-3 py-1.5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-white">
          Class &amp; Section Management
        </h2>
      </div>
      <form
        className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-3"
        onSubmit={handleSubmit}
      >
        <p className="text-xs font-semibold text-[#2454D7] uppercase">
          {editingId ? "Edit Class / Section" : "Add Class / Section"}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Class / Grade *
            </label>
            <input className={fieldClass} onChange={(event) => set("name", event.target.value)} placeholder="7" value={form.name} />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Section
            </label>
            <input className={fieldClass} onChange={(event) => set("section", event.target.value)} placeholder="A (optional)" value={form.section} />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Academic Year *
            </label>
            <input className={fieldClass} onChange={(event) => set("academicYear", event.target.value)} placeholder="2026-2027" value={form.academicYear} />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Stream
            </label>
            <input className={fieldClass} onChange={(event) => set("stream", event.target.value)} placeholder="Science (optional)" value={form.stream ?? ""} />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Sub-stream
            </label>
            <input className={fieldClass} onChange={(event) => set("subStream", event.target.value)} placeholder="PCM (optional)" value={form.subStream ?? ""} />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Class Teacher
            </label>
            <select
              className={fieldClass}
              onChange={(event) => set("classTeacherId", event.target.value || null)}
              value={form.classTeacherId ?? ""}
            >
              <option value="">None</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Games Day
            </label>
            <select
              className={fieldClass}
              onChange={(event) =>
                set("gamesDayOfWeek", (event.target.value || null) as DayOfWeek | null)
              }
              value={form.gamesDayOfWeek ?? ""}
            >
              <option value="">None</option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Games Period #
            </label>
            <input
              className={fieldClass}
              disabled={!form.gamesDayOfWeek}
              min={1}
              onChange={(event) =>
                set("gamesPeriodNumber", event.target.value ? Number(event.target.value) : null)
              }
              placeholder="e.g. 6"
              type="number"
              value={form.gamesPeriodNumber ?? ""}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-32 shrink-0 text-right text-xs font-medium text-[#555F68]">
              Games Periods
            </label>
            <select
              className={fieldClass}
              disabled={!form.gamesDayOfWeek}
              onChange={(event) => set("gamesPeriodCount", Number(event.target.value))}
              value={form.gamesPeriodCount ?? 1}
            >
              <option value={1}>1 (single)</option>
              <option value={2}>2 (double block)</option>
            </select>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50"
            disabled={!form.name || !form.academicYear || mutations.createClass.isPending || mutations.updateClass.isPending}
            type="submit"
          >
            {editingId ? "Save" : "Add Class"}
          </button>
          {editingId && (
            <button
              className="border border-[#B8C4CC] bg-white px-3 py-1 text-xs hover:bg-[#D9D9D9]"
              onClick={resetForm}
              type="button"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
      <div className="flex justify-end gap-2">
        <Button
          onClick={() => {
            const html = buildClassTeacherPrintHtml(classes, teachers, activeSchoolName);
            printTimetable(html);
          }}
          type="button"
          variant="secondary"
        >
          Print Class–Class Teacher List (A4)
        </Button>
        <Button
          onClick={() =>
            downloadTextFile({
              content: ["Name,Section,Academic year,Stream,Sub-stream", ...classes.map((schoolClass) => `${schoolClass.name},${schoolClass.section},${schoolClass.academicYear},${schoolClass.stream ?? ""},${schoolClass.subStream ?? ""}`)].join("\n"),
              fileName: "classes.csv",
              mimeType: "text/csv;charset=utf-8",
            })
          }
          type="button"
          variant="secondary"
        >
          Export CSV
        </Button>
      </div>
      <DataGrid
        title="Classes"
        columns={[
          { key: "name", header: "Class / Grade" },
          { key: "section", header: "Section" },
          { key: "academicYear", header: "Academic Year" },
          { key: "stream", header: "Stream" },
          { key: "subStream", header: "Sub-stream" },
          { key: "classTeacher", header: "Class Teacher" },
          { key: "games", header: "Games Period" },
          {
            key: "actions",
            header: "Actions",
            render: (row) => (
              <div className="flex gap-1" onClick={(event) => event.stopPropagation()}>
                <Button onClick={() => startEdit(row.id)} size="sm" type="button" variant="ghost">
                  Edit
                </Button>
                <Button
                  onClick={() => mutations.deleteClass.mutate(row.id)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
        rows={classes.map((schoolClass) => ({
          id: schoolClass.id,
          name: schoolClass.name,
          section: schoolClass.section || "—",
          academicYear: schoolClass.academicYear,
          stream: schoolClass.stream || "—",
          subStream: schoolClass.subStream || "—",
          classTeacher: teacherName(schoolClass.classTeacherId),
          games:
            schoolClass.gamesDayOfWeek && schoolClass.gamesPeriodNumber != null
              ? `${schoolClass.gamesDayOfWeek} P${schoolClass.gamesPeriodNumber}${(schoolClass.gamesPeriodCount ?? 1) > 1 ? `–P${schoolClass.gamesPeriodNumber + (schoolClass.gamesPeriodCount ?? 1) - 1}` : ""}`
              : "—",
          actions: "",
        }))}
      />
    </div>
  );
};
