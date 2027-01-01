import { useState } from "react";

import { DataGrid } from "@/components/data-grid/DataGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";
import { useResourceMutations } from "@/features/schedules/schedule-hooks";
import { downloadTextFile } from "@/features/schedules/schedule-import-export";
import type { ClassFormValues, DayOfWeek } from "@/features/schedules/schedule-types";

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

  return (
    <div className="space-y-4">
      <form
        className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={handleSubmit}
      >
        <label className="space-y-2 text-sm font-medium">
          Class/Grade
          <Input onChange={(event) => set("name", event.target.value)} placeholder="7" value={form.name} />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Section
          <Input onChange={(event) => set("section", event.target.value)} placeholder="A (optional)" value={form.section} />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Academic year
          <Input onChange={(event) => set("academicYear", event.target.value)} placeholder="2026-2027" value={form.academicYear} />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Stream
          <Input onChange={(event) => set("stream", event.target.value)} placeholder="Science (optional)" value={form.stream ?? ""} />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Sub-stream
          <Input onChange={(event) => set("subStream", event.target.value)} placeholder="PCM (optional)" value={form.subStream ?? ""} />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Class teacher
          <select
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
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
        </label>
        <label className="space-y-2 text-sm font-medium">
          Games day
          <select
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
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
        </label>
        <label className="space-y-2 text-sm font-medium">
          Games period #
          <Input
            disabled={!form.gamesDayOfWeek}
            min={1}
            onChange={(event) =>
              set("gamesPeriodNumber", event.target.value ? Number(event.target.value) : null)
            }
            placeholder="e.g. 6"
            type="number"
            value={form.gamesPeriodNumber ?? ""}
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Games periods
          <select
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            disabled={!form.gamesDayOfWeek}
            onChange={(event) => set("gamesPeriodCount", Number(event.target.value))}
            value={form.gamesPeriodCount ?? 1}
          >
            <option value={1}>1 (single)</option>
            <option value={2}>2 (double block)</option>
          </select>
        </label>
        <div className="flex items-end gap-2">
          <Button
            disabled={!form.name || !form.academicYear || mutations.createClass.isPending || mutations.updateClass.isPending}
            type="submit"
          >
            {editingId ? "Save" : "Add"}
          </Button>
          {editingId && (
            <Button onClick={resetForm} type="button" variant="secondary">
              Cancel
            </Button>
          )}
        </div>
      </form>
      <div className="flex justify-end">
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
