import { TrendingUp } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DataGrid } from "@/components/data-grid/DataGrid";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { EmptyState } from "@/components/ui/empty-state";
import { TableSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "@/lib/api";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";
import { useSchool } from "@/features/schools/school-context";

interface SyllabusRow { id: string; classId: string; subjectId: string; totalChapters: number; completedChapters: number; className?: string; subjectName?: string; pct?: number; }

export const SyllabusProgressPage = () => {
  const { activeSchoolId } = useSchool();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const resources = useScheduleResources();
  const classes = resources.classes.data ?? [];
  const subjects = resources.subjects.data ?? [];
  const [form, setForm] = useState({ classId: "", subjectId: "", totalChapters: "10", completedChapters: "0" });

  const { data, isLoading } = useQuery({
    queryKey: ["syllabus"],
    queryFn: () => apiRequest<{ data: SyllabusRow[] }>("/api/syllabus"),
  });

  const upsert = useMutation({
    mutationFn: (p: { classId: string; subjectId: string; totalChapters: number; completedChapters: number }) =>
      apiRequest("/api/syllabus", { method: "PUT", body: JSON.stringify(p) }),
    onSuccess: () => { showToast({ title: "Progress saved", variant: "success" }); void qc.invalidateQueries({ queryKey: ["syllabus"] }); },
    onError: (e) => showToast({ title: "Error", description: String(e), variant: "warning" }),
  });

  const rows = (data?.data ?? []).map(r => ({
    id: r.id,
    class: r.className ?? r.classId,
    subject: r.subjectName ?? r.subjectId,
    total: String(r.totalChapters),
    completed: String(r.completedChapters),
    pending: String(r.totalChapters - r.completedChapters),
    pct: `${r.pct ?? 0}%`,
  }));

  if (!activeSchoolId) return <div className="p-6 text-sm text-[#555F68]">Select a school to track syllabus progress.</div>;

  return (
    <YatraSathiShell
      appName="Syllabus Progress"
      navItems={[{ label: "Dashboard", href: "/dashboard" }, { label: "Syllabus", href: "/syllabus", active: true }, { label: "Reports", href: "/reports" }]}
      footerText={`Syllabus Records: ${rows.length}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Syllabus Progress Tracker</h2>
        </div>

        <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={e => { e.preventDefault(); upsert.mutate({ classId: form.classId, subjectId: form.subjectId, totalChapters: parseInt(form.totalChapters), completedChapters: parseInt(form.completedChapters) }); }}>
          <p className="text-xs font-semibold text-[#2454D7] uppercase">Update Progress</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Class *</label>
              <TypeaheadSelect className="w-full" placeholder="Select…" required value={form.classId} onChange={e => setForm(p => ({ ...p, classId: e.target.value }))}>
                <option value="">Select…</option>{classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
              </TypeaheadSelect></div>
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Subject *</label>
              <TypeaheadSelect className="w-full" placeholder="Select…" required value={form.subjectId} onChange={e => setForm(p => ({ ...p, subjectId: e.target.value }))}>
                <option value="">Select…</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </TypeaheadSelect></div>
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Total Chapters</label>
              <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" type="number" min="1" value={form.totalChapters} onChange={e => setForm(p => ({ ...p, totalChapters: e.target.value }))} /></div>
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Completed</label>
              <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" type="number" min="0" value={form.completedChapters} onChange={e => setForm(p => ({ ...p, completedChapters: e.target.value }))} /></div>
          </div>
          <button className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={upsert.isPending || !form.classId || !form.subjectId} type="submit">Save Progress</button>
        </form>

        {isLoading ? <TableSkeleton rows={5} cols={6} /> : (
          rows.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No syllabus progress recorded yet"
              description="Select a Class and Subject above, enter total and completed chapters, and click Save Progress to start tracking."
            />
          ) : (
            <DataGrid
              title="Syllabus Progress"
              columns={[
                { key: "class", header: "Class" },
                { key: "subject", header: "Subject" },
                { key: "total", header: "Total Chapters" },
                { key: "completed", header: "Completed" },
                { key: "pending", header: "Pending" },
                { key: "pct", header: "Completion %" },
              ]}
              rows={rows}
            />
          )
        )}
      </div>
    </YatraSathiShell>
  );
};
