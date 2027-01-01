import { Archive, CheckCircle, Clock, Copy, GitBranch, Plus, Send } from "lucide-react";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "@/lib/api";
import { useSchool } from "@/features/schools/school-context";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";
import { formatClassLabel } from "@/features/schedules/schedule-utils";

interface TimetableVersion {
  id: string;
  schoolId: string;
  classId: string | null;
  academicYear: string;
  versionName: string;
  versionNumber: number;
  status: "Draft" | "Generated" | "UnderReview" | "Approved" | "Published" | "Archived";
  effectiveFrom: string | null;
  effectiveTo: string | null;
  generatedAt: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  notes: string | null;
  createdAt: string;
}

const STATUS_CONFIG: Record<
  TimetableVersion["status"],
  { label: string; color: string; bg: string; border: string; icon: React.ElementType }
> = {
  Draft:       { label: "Draft",       color: "text-gray-700",  bg: "bg-gray-100",   border: "border-gray-300",  icon: GitBranch },
  Generated:   { label: "Generated",   color: "text-blue-700",  bg: "bg-blue-100",   border: "border-blue-300",  icon: GitBranch },
  UnderReview: { label: "Under Review",color: "text-yellow-700",bg: "bg-yellow-100", border: "border-yellow-300",icon: Clock },
  Approved:    { label: "Approved",    color: "text-green-700", bg: "bg-green-100",  border: "border-green-300", icon: CheckCircle },
  Published:   { label: "Published",   color: "text-emerald-700",bg:"bg-emerald-100",border: "border-emerald-300",icon: CheckCircle },
  Archived:    { label: "Archived",    color: "text-slate-600", bg: "bg-slate-100",  border: "border-slate-300", icon: Archive },
};

const TRANSITIONS: Record<TimetableVersion["status"], { action: string; label: string; next: TimetableVersion["status"] }[]> = {
  Draft:       [{ action: "submit",  label: "Submit for Review", next: "UnderReview" }],
  Generated:   [{ action: "submit",  label: "Submit for Review", next: "UnderReview" }],
  UnderReview: [
    { action: "approve", label: "Approve",  next: "Approved" },
    { action: "revert",  label: "Revert to Draft", next: "Draft" },
  ],
  Approved:    [
    { action: "publish", label: "Publish",  next: "Published" },
    { action: "revert",  label: "Revert to Draft", next: "Draft" },
  ],
  Published:   [{ action: "archive", label: "Archive", next: "Archived" }],
  Archived:    [],
};

export const TimetableVersionsPage = () => {
  const { activeSchoolId } = useSchool();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const resources = useScheduleResources();
  const classes = resources.classes.data ?? [];

  const [filterClass, setFilterClass] = useState("");
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    classId: "",
    academicYear: "2025-2026",
    versionName: "",
    notes: "",
  });

  const { data, isLoading } = useQuery({
    queryKey: ["timetable-versions", activeSchoolId, filterClass],
    queryFn: () =>
      apiRequest<{ data: TimetableVersion[] }>(
        `/api/timetable-versions${filterClass ? `?classId=${filterClass}` : ""}`,
      ).then((r) => r.data),
    enabled: Boolean(activeSchoolId),
  });

  const createMut = useMutation({
    mutationFn: (p: typeof form) =>
      apiRequest("/api/timetable-versions", { method: "POST", body: JSON.stringify(p) }),
    onSuccess: () => {
      showToast({ title: "Version created", variant: "success" });
      setCreating(false);
      setForm({ classId: "", academicYear: "2025-2026", versionName: "", notes: "" });
      void qc.invalidateQueries({ queryKey: ["timetable-versions"] });
    },
    onError: (e) => showToast({ title: "Error", description: String(e), variant: "warning" }),
  });

  const transitionMut = useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) =>
      apiRequest(`/api/timetable-versions/${id}/transition`, {
        method: "POST",
        body: JSON.stringify({ action }),
      }),
    onSuccess: () => {
      showToast({ title: "Status updated", variant: "success" });
      void qc.invalidateQueries({ queryKey: ["timetable-versions"] });
    },
    onError: (e) => showToast({ title: "Error", description: String(e), variant: "warning" }),
  });

  const cloneMut = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      apiRequest(`/api/timetable-versions/${id}/clone`, {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      showToast({ title: "Version cloned", variant: "success" });
      void qc.invalidateQueries({ queryKey: ["timetable-versions"] });
    },
  });

  const versions = data ?? [];

  if (!activeSchoolId) {
    return (
      <div className="border border-dashed border-[#B8C4CC] p-8 text-center text-sm text-[#555F68]">
        Select a school to view timetable versions.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header bar */}
      <div className="flex items-center justify-between bg-[#2454D7] px-3 py-1.5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-white">
          Timetable Versions
        </h2>
        <button
          className="flex items-center gap-1 bg-white/20 px-2 py-0.5 text-xs text-white hover:bg-white/30"
          onClick={() => setCreating((v) => !v)}
          type="button"
        >
          <Plus size={12} /> New Version
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 border border-[#B8C4CC] bg-[#EAF4F6] px-3 py-2">
        <label className="text-xs font-medium text-[#555F68]">Filter by Class:</label>
        <TypeaheadSelect
          className="min-w-[160px]"
          placeholder="All Classes"
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
        >
          <option value="">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {formatClassLabel(c)}
            </option>
          ))}
        </TypeaheadSelect>
        <span className="ml-auto text-xs text-[#555F68]">{versions.length} version(s)</span>
      </div>

      {/* Create form */}
      {creating && (
        <form
          className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            createMut.mutate(form);
          }}
        >
          <p className="text-xs font-semibold uppercase text-[#2454D7]">Create New Version</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-[#555F68] mb-0.5">Version Name *</label>
              <input
                className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                placeholder="e.g. Term 1 Timetable"
                required
                value={form.versionName}
                onChange={(e) => setForm((p) => ({ ...p, versionName: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#555F68] mb-0.5">Class (optional)</label>
              <TypeaheadSelect
                className="w-full"
                placeholder="Whole School"
                value={form.classId}
                onChange={(e) => setForm((p) => ({ ...p, classId: e.target.value }))}
              >
                <option value="">Whole School</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {formatClassLabel(c)}
                  </option>
                ))}
              </TypeaheadSelect>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#555F68] mb-0.5">Academic Year</label>
              <input
                className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                value={form.academicYear}
                onChange={(e) => setForm((p) => ({ ...p, academicYear: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#555F68] mb-0.5">Notes</label>
              <input
                className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                placeholder="Optional"
                value={form.notes}
                onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50"
              disabled={createMut.isPending}
              type="submit"
            >
              {createMut.isPending ? "Creating…" : "Create Version"}
            </button>
            <button
              className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]"
              onClick={() => setCreating(false)}
              type="button"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && versions.length === 0 && (
        <div className="border border-dashed border-[#B8C4CC] bg-white p-8 text-center">
          <GitBranch size={32} className="mx-auto mb-2 text-[#B8C4CC]" />
          <p className="text-sm font-medium text-[#555F68]">No timetable versions yet</p>
          <p className="mt-1 text-xs text-[#555F68]">
            Create a version to track different timetable drafts through the approval workflow.
          </p>
          <button
            className="mt-3 bg-[#2454D7] text-white px-3 py-1 text-xs hover:bg-[#1a3fa0]"
            onClick={() => setCreating(true)}
            type="button"
          >
            Create First Version
          </button>
        </div>
      )}

      {/* Version cards */}
      <div className="space-y-2">
        {versions.map((v) => {
          const cfg = STATUS_CONFIG[v.status];
          const StatusIcon = cfg.icon;
          const transitions = TRANSITIONS[v.status];
          const className = classes.find((c) => c.id === v.classId);

          return (
            <div key={v.id} className="border border-[#B8C4CC] bg-white">
              {/* Card header */}
              <div className="flex items-center gap-3 border-b border-[#D9D9D9] bg-[#EAF4F6] px-3 py-2">
                <StatusIcon size={14} className={cfg.color} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#111827] truncate">
                    {v.versionName}
                    <span className="ml-1 text-[10px] text-[#555F68] font-normal">v{v.versionNumber}</span>
                  </p>
                  <p className="text-[10px] text-[#555F68]">
                    {className ? formatClassLabel(className) : "Whole School"} ·{" "}
                    {v.academicYear}
                  </p>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${cfg.bg} ${cfg.color} ${cfg.border}`}
                >
                  {cfg.label}
                </span>
              </div>

              {/* Card body */}
              <div className="flex flex-wrap items-center gap-3 px-3 py-2">
                {/* Dates */}
                <div className="text-[10px] text-[#555F68] space-y-0.5">
                  {v.publishedAt && <p>Published: {new Date(v.publishedAt).toLocaleDateString("en-IN")}</p>}
                  {v.approvedAt && <p>Approved: {new Date(v.approvedAt).toLocaleDateString("en-IN")}</p>}
                  {!v.publishedAt && !v.approvedAt && (
                    <p>Created: {new Date(v.createdAt).toLocaleDateString("en-IN")}</p>
                  )}
                  {v.notes && <p className="italic text-[#777]">"{v.notes}"</p>}
                </div>

                {/* Action buttons */}
                <div className="ml-auto flex flex-wrap gap-1.5">
                  {/* Transition actions */}
                  {transitions.map((t) => (
                    <button
                      key={t.action}
                      className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium border disabled:opacity-50 ${
                        t.action === "publish"
                          ? "bg-[#2454D7] text-white border-[#2454D7] hover:bg-[#1a3fa0]"
                          : t.action === "approve"
                            ? "bg-green-600 text-white border-green-600 hover:bg-green-700"
                            : t.action === "archive"
                              ? "bg-slate-500 text-white border-slate-500 hover:bg-slate-600"
                              : "bg-white text-[#555F68] border-[#B8C4CC] hover:bg-[#EAF4F6]"
                      }`}
                      disabled={transitionMut.isPending}
                      onClick={() => {
                        if (
                          t.action === "publish" &&
                          !confirm("Publishing will archive the current active timetable. Continue?")
                        ) return;
                        transitionMut.mutate({ id: v.id, action: t.action });
                      }}
                      type="button"
                    >
                      {t.action === "submit" && <Send size={11} />}
                      {t.action === "approve" && <CheckCircle size={11} />}
                      {t.action === "publish" && <CheckCircle size={11} />}
                      {t.action === "archive" && <Archive size={11} />}
                      {t.label}
                    </button>
                  ))}

                  {/* Clone */}
                  <button
                    className="flex items-center gap-1 border border-[#B8C4CC] px-2 py-1 text-[11px] text-[#555F68] hover:bg-[#EAF4F6] disabled:opacity-50"
                    disabled={cloneMut.isPending}
                    onClick={() => {
                      const name = prompt("Name for cloned version:", `${v.versionName} (Copy)`);
                      if (name) cloneMut.mutate({ id: v.id, name });
                    }}
                    type="button"
                  >
                    <Copy size={11} />
                    Clone
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
