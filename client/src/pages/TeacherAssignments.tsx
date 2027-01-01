import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "@/lib/api";

interface ClassOpt { id: string; name: string; section?: string; academicYear: string }
interface TeacherOpt {
  id: string;
  fullName: string;
  employeeCode: string;
  numericCode?: string | null;
  alphaCode?: string | null;
  department: string;
}
interface AllocationOpt {
  id: string;
  subjectId: string;
  weeklyTargetPeriods: number;
  subject?: { id: string; name: string; shortCode: string };
}
interface AssignmentRow {
  id: string;
  classId: string | null;
  subjectId: string;
  teacherId: string;
  teacher?: TeacherOpt;
  subject?: { id: string; name: string; shortCode: string };
  class?: { id: string; name: string; section?: string } | null;
}

export function TeacherAssignmentsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: classes = [] } = useQuery({
    queryKey: ["classes-assign"],
    queryFn: () => apiRequest<ClassOpt[]>("/api/classes"),
  });
  const { data: teachers = [] } = useQuery({
    queryKey: ["teachers-assign"],
    queryFn: () => apiRequest<TeacherOpt[]>("/api/teachers"),
  });

  const [selectedClassId, setSelectedClassId] = useState("");
  const activeClassId = selectedClassId || classes[0]?.id || "";

  const { data: allocations = [] } = useQuery({
    queryKey: ["allocations-for-assign", activeClassId],
    enabled: Boolean(activeClassId),
    queryFn: () =>
      apiRequest<AllocationOpt[]>(`/api/subject-allocations/class/${encodeURIComponent(activeClassId)}`),
  });
  const { data: assignments = [] } = useQuery({
    queryKey: ["teacher-assignments", activeClassId],
    enabled: Boolean(activeClassId),
    queryFn: () =>
      apiRequest<AssignmentRow[]>(`/api/teacher-assignments/class/${encodeURIComponent(activeClassId)}`),
  });

  const [viewAll, setViewAll] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const { data: allAssignments = [] } = useQuery({
    queryKey: ["teacher-assignments", "all"],
    enabled: viewAll,
    queryFn: () => apiRequest<AssignmentRow[]>("/api/teacher-assignments"),
  });

  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");

  const resetForm = () => {
    setEditingId(null);
    setSubjectId("");
    setTeacherId("");
  };

  const assignMutation = useMutation({
    mutationFn: () => {
      const body = JSON.stringify({
        classId: activeClassId,
        subjectId,
        teacherId,
      });
      return editingId
        ? apiRequest(`/api/teacher-assignments/${encodeURIComponent(editingId)}`, {
            method: "PUT",
            body,
          })
        : apiRequest("/api/teacher-assignments", { method: "POST", body });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      showToast({
        title: editingId ? "Assignment updated" : "Teacher assigned to subject",
        variant: "success",
      });
      resetForm();
    },
    onError: (err) => showToast({ title: "Assignment failed", description: String(err), variant: "warning" }),
  });

  const startEdit = (row: AssignmentRow) => {
    if (row.classId) setSelectedClassId(row.classId);
    setEditingId(row.id);
    setSubjectId(row.subjectId);
    setTeacherId(row.teacherId);
    setViewAll(false);
  };

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/teacher-assignments/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      showToast({ title: "Assignment removed", variant: "success" });
    },
  });

  return (
    <YatraSathiShell
      appName="Sudo Timetable"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Teachers", href: "/teachers" },
        { label: "Subject Allocation", href: "/subject-allocations" },
        { label: "Teacher Assignment", href: "/teacher-assignments", active: true },
        { label: "Interactive Grid", href: "/timetable-grid" },
      ]}
      toolbarActions={
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex border border-[#B8C4CC]">
            {([false, true] as const).map((all) => (
              <button
                key={String(all)}
                type="button"
                onClick={() => setViewAll(all)}
                className={`px-3 py-1 font-medium ${viewAll === all ? "bg-[#2454D7] text-white" : "bg-white text-[#555F68] hover:bg-[#EAF4F6]"}`}
              >
                {all ? "All Mappings" : "By Class"}
              </button>
            ))}
          </div>
          {!viewAll && (
            <>
              <label className="font-semibold text-[#26394B]">Class / Section:</label>
              <TypeaheadSelect
                className="min-w-[12rem]"
                placeholder="Search class…"
                value={activeClassId}
                onChange={(e) => { setSelectedClassId(e.target.value); resetForm(); }}
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.section ? `-${c.section}` : ""} ({c.academicYear})
                  </option>
                ))}
              </TypeaheadSelect>
            </>
          )}
        </div>
      }
      footerText={`Teacher Assignments | ${assignments.length} mapped`}
    >
      <div className="space-y-3 text-xs">
        {!viewAll && (
        <div className="border border-[#B8C4CC] bg-[#F8F7C9] p-3">
          <div className="mb-2 bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
            Assign Teacher to Allocated Subject ({classes.find((c) => c.id === activeClassId)?.name ?? ""})
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label className="mb-0.5 block text-[#555F68]">Allocated Subject</label>
              <TypeaheadSelect
                className="w-full"
                placeholder="-- Choose Allocated Subject --"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">-- Choose Allocated Subject --</option>
                {allocations.map((a) => (
                  <option key={a.subjectId} value={a.subjectId}>
                    {a.subject?.name ?? a.subjectId} ({a.weeklyTargetPeriods} pd/wk)
                  </option>
                ))}
                {editingId && subjectId && !allocations.some((a) => a.subjectId === subjectId) && (
                  <option value={subjectId}>
                    {assignments.find((a) => a.id === editingId)?.subject?.name ?? subjectId}
                  </option>
                )}
              </TypeaheadSelect>
            </div>
            <div>
              <label className="mb-0.5 block text-[#555F68]">Teacher</label>
              <TypeaheadSelect
                className="w-full"
                placeholder="-- Choose Teacher --"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
              >
                <option value="">-- Choose Teacher --</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    [{t.numericCode ?? "---"} / {t.alphaCode ?? "---"} / {t.employeeCode}] {t.fullName}
                  </option>
                ))}
              </TypeaheadSelect>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={!activeClassId || !subjectId || !teacherId || assignMutation.isPending}
                onClick={() => assignMutation.mutate()}
                className="flex items-center gap-1 bg-[#2454D7] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
              >
                {editingId ? <Pencil size={12} /> : <Plus size={12} />}
                {editingId ? "Update Assignment" : "Assign Teacher"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="border border-[#B8C4CC] px-3 py-1.5 hover:bg-[#D9D9D9]"
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </div>
          {allocations.length === 0 && (
            <p className="mt-2 text-amber-800">
              No subjects are allocated to this class yet. Allocate subjects first in Subject Allocation.
            </p>
          )}
        </div>
        )}

        {viewAll ? (
          <div className="border border-[#B8C4CC] bg-white">
            <div className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
              All Class–Subject–Teacher Mappings ({allAssignments.length})
            </div>
            <div className="max-h-[32rem] overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0">
                  <tr className="bg-[#D9D9D9]">
                    <th className="border border-[#B8C4CC] px-2 py-1.5">Class</th>
                    <th className="border border-[#B8C4CC] px-2 py-1.5">Subject</th>
                    <th className="border border-[#B8C4CC] px-2 py-1.5">Sys Code</th>
                    <th className="border border-[#B8C4CC] px-2 py-1.5">Alpha</th>
                    <th className="border border-[#B8C4CC] px-2 py-1.5">Staff ID</th>
                    <th className="border border-[#B8C4CC] px-2 py-1.5">Teacher</th>
                    <th className="border border-[#B8C4CC] px-2 py-1.5">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {allAssignments.map((a) => (
                    <tr key={a.id} className="hover:bg-[#EAF4F6]">
                      <td className="border border-[#E5E7EB] px-2 py-1">
                        {a.class ? `${a.class.name}${a.class.section ? `-${a.class.section}` : ""}` : "All classes"}
                      </td>
                      <td className="border border-[#E5E7EB] px-2 py-1 font-medium">
                        {a.subject?.name ?? a.subjectId}
                      </td>
                      <td className="border border-[#E5E7EB] px-2 py-1 font-mono">
                        {a.teacher?.numericCode ?? "—"}
                      </td>
                      <td className="border border-[#E5E7EB] px-2 py-1 font-mono">
                        {a.teacher?.alphaCode ?? "—"}
                      </td>
                      <td className="border border-[#E5E7EB] px-2 py-1 font-mono">
                        {a.teacher?.employeeCode ?? "—"}
                      </td>
                      <td className="border border-[#E5E7EB] px-2 py-1">
                        {a.teacher?.fullName ?? a.teacherId}
                      </td>
                      <td className="border border-[#E5E7EB] px-2 py-1">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(a)}
                            className="text-[#2454D7] hover:underline"
                            title="Edit assignment"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(a.id)}
                            className="text-red-600 hover:underline"
                            title="Delete assignment"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {allAssignments.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-gray-500">
                        No teacher assignments found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
        <div className="border border-[#B8C4CC] bg-white">
          <div className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
            Current Assignments ({assignments.length})
          </div>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#D9D9D9]">
                <th className="border border-[#B8C4CC] px-2 py-1.5">Subject</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Sys Code</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Alpha</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Staff ID</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Teacher</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Action</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.id} className="hover:bg-[#EAF4F6]">
                  <td className="border border-[#E5E7EB] px-2 py-1 font-medium">
                    {a.subject?.name ?? a.subjectId}
                  </td>
                  <td className="border border-[#E5E7EB] px-2 py-1 font-mono">
                    {a.teacher?.numericCode ?? "—"}
                  </td>
                  <td className="border border-[#E5E7EB] px-2 py-1 font-mono">
                    {a.teacher?.alphaCode ?? "—"}
                  </td>
                  <td className="border border-[#E5E7EB] px-2 py-1 font-mono">
                    {a.teacher?.employeeCode ?? "—"}
                  </td>
                  <td className="border border-[#E5E7EB] px-2 py-1">
                    {a.teacher?.fullName ?? a.teacherId}
                  </td>
                  <td className="border border-[#E5E7EB] px-2 py-1">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(a)}
                        className="text-[#2454D7] hover:underline"
                        title="Edit assignment"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(a.id)}
                        className="text-red-600 hover:underline"
                        title="Delete assignment"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {assignments.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-gray-500">
                    No teachers assigned for this class yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        )}
      </div>
    </YatraSathiShell>
  );
}
