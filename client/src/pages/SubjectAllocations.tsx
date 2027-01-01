import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "@/lib/api";

interface ClassOpt { id: string; name: string; section: string; academicYear: string }
interface SubjectOpt { id: string; name: string; shortCode: string; color?: string | null }
interface AllocationRow {
  id: string;
  classId: string;
  subjectId: string;
  weeklyMinPeriods: number;
  weeklyTargetPeriods: number;
  weeklyMaxPeriods: number;
  isExactQuota: boolean;
  exactQuota: number | null;
  requiresLab: boolean;
  requiresDouble: boolean;
  preferMorning: boolean;
  maxPerDay: number;
  subject?: SubjectOpt;
}

export function SubjectAllocationsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: classes = [] } = useQuery({
    queryKey: ["classes-alloc"],
    queryFn: () => apiRequest<ClassOpt[]>("/api/classes"),
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-alloc"],
    queryFn: () => apiRequest<SubjectOpt[]>("/api/subjects"),
  });

  const [selectedClassId, setSelectedClassId] = useState("");
  const activeClassId = selectedClassId || classes[0]?.id || "";

  const { data: allocations = [] } = useQuery({
    queryKey: ["subject-allocations", activeClassId],
    enabled: Boolean(activeClassId),
    queryFn: () =>
      apiRequest<AllocationRow[]>(`/api/subject-allocations/class/${encodeURIComponent(activeClassId)}`),
  });

  const [subjectId, setSubjectId] = useState("");
  const [weeklyTargetPeriods, setWeeklyTargetPeriods] = useState(5);
  const [weeklyMinPeriods, setWeeklyMinPeriods] = useState(4);
  const [weeklyMaxPeriods, setWeeklyMaxPeriods] = useState(6);
  const [isExactQuota, setIsExactQuota] = useState(false);
  const [requiresLab, setRequiresLab] = useState(false);
  const [requiresDouble, setRequiresDouble] = useState(false);
  const [preferMorning, setPreferMorning] = useState(false);
  const [maxPerDay, setMaxPerDay] = useState(2);
  const [copyTargets, setCopyTargets] = useState<string[]>([]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/subject-allocations", {
        method: "POST",
        body: JSON.stringify({
          classId: activeClassId,
          subjectId,
          weeklyMinPeriods,
          weeklyTargetPeriods,
          weeklyMaxPeriods,
          isExactQuota,
          exactQuota: isExactQuota ? weeklyTargetPeriods : null,
          requiresLab,
          requiresDouble,
          preferMorning,
          maxPerDay,
        }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["subject-allocations"] });
      showToast({ title: "Subject allocated to class", variant: "success" });
      setSubjectId("");
    },
    onError: (err) => showToast({ title: "Allocation failed", description: String(err), variant: "warning" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/subject-allocations/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["subject-allocations"] });
      showToast({ title: "Allocation removed", variant: "success" });
    },
  });

  const copyMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ copiedCount: number }>("/api/subject-allocations/copy", {
        method: "POST",
        body: JSON.stringify({ sourceClassId: activeClassId, targetClassIds: copyTargets }),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["subject-allocations"] });
      showToast({ title: `Copied ${res.copiedCount} subject allocations`, variant: "success" });
      setCopyTargets([]);
    },
    onError: (err) => showToast({ title: "Copy failed", description: String(err), variant: "warning" }),
  });

  const totalWeekly = allocations.reduce(
    (sum, a) => sum + (a.isExactQuota && a.exactQuota ? a.exactQuota : a.weeklyTargetPeriods),
    0,
  );

  return (
    <YatraSathiShell
      appName="Sudo Timetable"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Classes", href: "/classes" },
        { label: "Subject Allocation", href: "/subject-allocations", active: true },
        { label: "Teacher Assignment", href: "/teacher-assignments" },
        { label: "Interactive Grid", href: "/timetable-grid" },
      ]}
      toolbarActions={
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="font-semibold text-[#26394B]">Class / Section:</label>
          <TypeaheadSelect
            className="min-w-[12rem]"
            placeholder="Search class…"
            value={activeClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.academicYear})
              </option>
            ))}
          </TypeaheadSelect>
          <span className="text-[#555F68]">Total weekly periods: {totalWeekly}</span>
        </div>
      }
      footerText={`Class–Subject Allocation | ${allocations.length} allocated subjects`}
    >
      <div className="space-y-3 text-xs">
        {/* Allocate Subject Form */}
        <div className="border border-[#B8C4CC] bg-[#F8F7C9] p-3">
          <div className="mb-2 bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
            Allocate Subject to {classes.find((c) => c.id === activeClassId)?.name ?? "Class"}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            <div className="col-span-2">
              <label className="mb-0.5 block text-[#555F68]">Subject (from Master)</label>
              <TypeaheadSelect
                className="w-full"
                placeholder="-- Select Subject --"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                <option value="">-- Select Subject --</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.shortCode})
                  </option>
                ))}
              </TypeaheadSelect>
            </div>
            <div>
              <label className="mb-0.5 block text-[#555F68]">Min/Wk</label>
              <input
                type="number"
                min={1}
                value={weeklyMinPeriods}
                onChange={(e) => setWeeklyMinPeriods(Number(e.target.value))}
                className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[#555F68]">Target/Wk</label>
              <input
                type="number"
                min={1}
                value={weeklyTargetPeriods}
                onChange={(e) => setWeeklyTargetPeriods(Number(e.target.value))}
                className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[#555F68]">Max/Wk</label>
              <input
                type="number"
                min={1}
                value={weeklyMaxPeriods}
                onChange={(e) => setWeeklyMaxPeriods(Number(e.target.value))}
                className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[#555F68]">Max/Day</label>
              <input
                type="number"
                min={1}
                value={maxPerDay}
                onChange={(e) => setMaxPerDay(Number(e.target.value))}
                className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
              />
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={isExactQuota} onChange={(e) => setIsExactQuota(e.target.checked)} />
              Exact Quota
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={requiresLab} onChange={(e) => setRequiresLab(e.target.checked)} />
              Requires Lab
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={requiresDouble} onChange={(e) => setRequiresDouble(e.target.checked)} />
              Double Period
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={preferMorning} onChange={(e) => setPreferMorning(e.target.checked)} />
              Prefer Morning
            </label>
            <button
              type="button"
              disabled={!activeClassId || !subjectId || saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="ml-auto flex items-center gap-1 bg-[#2454D7] px-3 py-1 font-semibold text-white disabled:opacity-50"
            >
              <Plus size={12} /> Allocate Subject
            </button>
          </div>
        </div>

        {/* Allocated Subjects Table */}
        <div className="border border-[#B8C4CC] bg-white">
          <div className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
            Allocated Subjects ({allocations.length})
          </div>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#D9D9D9]">
                <th className="border border-[#B8C4CC] px-2 py-1.5">Subject</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Min</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Target</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Max</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Exact</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Max/Day</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Flags</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Action</th>
              </tr>
            </thead>
            <tbody>
              {allocations.map((a) => (
                <tr key={a.id} className="hover:bg-[#EAF4F6]">
                  <td className="border border-[#E5E7EB] px-2 py-1 font-medium">
                    {a.subject?.name ?? a.subjectId}
                  </td>
                  <td className="border border-[#E5E7EB] px-2 py-1">{a.weeklyMinPeriods}</td>
                  <td className="border border-[#E5E7EB] px-2 py-1">{a.weeklyTargetPeriods}</td>
                  <td className="border border-[#E5E7EB] px-2 py-1">{a.weeklyMaxPeriods}</td>
                  <td className="border border-[#E5E7EB] px-2 py-1">{a.isExactQuota ? "Yes" : "No"}</td>
                  <td className="border border-[#E5E7EB] px-2 py-1">{a.maxPerDay}</td>
                  <td className="border border-[#E5E7EB] px-2 py-1">
                    {[a.requiresLab && "Lab", a.requiresDouble && "Double", a.preferMorning && "Morning"]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </td>
                  <td className="border border-[#E5E7EB] px-2 py-1">
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(a.id)}
                      className="text-red-600 hover:underline"
                    >
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
              {allocations.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-4 text-center text-gray-500">
                    No subjects allocated to this class yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Copy Allocation Across Sections/Classes */}
        {allocations.length > 0 && classes.length > 1 && (
          <div className="border border-[#B8C4CC] bg-[#EAF4F6] p-3">
            <div className="mb-2 font-semibold text-[#26394B]">
              Copy Allocation to Other Sections / Classes
            </div>
            <div className="flex flex-wrap gap-3">
              {classes
                .filter((c) => c.id !== activeClassId)
                .map((c) => (
                  <label key={c.id} className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={copyTargets.includes(c.id)}
                      onChange={(e) =>
                        setCopyTargets((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id),
                        )
                      }
                    />
                    {c.name}
                  </label>
                ))}
            </div>
            <button
              type="button"
              disabled={copyTargets.length === 0 || copyMutation.isPending}
              onClick={() => copyMutation.mutate()}
              className="mt-2 flex items-center gap-1 bg-[#26394B] px-3 py-1 font-semibold text-white disabled:opacity-50"
            >
              <Copy size={12} /> Copy to Selected ({copyTargets.length})
            </button>
          </div>
        )}
      </div>
    </YatraSathiShell>
  );
}
