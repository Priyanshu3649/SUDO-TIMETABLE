import { CheckCircle, Clock, User, XCircle } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  useSubstitutionsByDate,
  useSaveSubstitutions,
  useSubstituteSuggestions,
} from "@/features/substitutions/substitutions-hooks";
import type { Substitution } from "@/features/substitutions/substitutions-api";
import { useSchool } from "@/features/schools/school-context";

function todayString() {
  return new Date().toISOString().split("T")[0]!;
}

const STATUS_STYLES: Record<string, string> = {
  Pending: "bg-yellow-100 text-yellow-800 border-yellow-300",
  Assigned: "bg-green-100 text-green-800 border-green-300",
  Unresolved: "bg-red-100 text-red-800 border-red-300",
  Cancelled: "bg-gray-100 text-gray-500 border-gray-300",
  Completed: "bg-blue-100 text-blue-800 border-blue-300",
};

interface Draft {
  teacherId: string;
  notes: string;
}

/** Draft editor — selections are held locally until the page-level Save button. */
function DraftPanel({
  substitution,
  draft,
  onDraftChange,
  onClose,
}: {
  substitution: Substitution;
  draft: Draft | undefined;
  onDraftChange: (draft: Draft | null) => void;
  onClose: () => void;
}) {
  const { data: suggestions, isLoading } = useSubstituteSuggestions(substitution.id);

  return (
    <div className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 mt-2 space-y-2">
      <p className="text-xs font-semibold text-[#2454D7] uppercase">
        Assign Substitute <span className="normal-case text-[#555F68]">(draft — not saved yet)</span>
      </p>
      <div>
        <label className="block text-xs font-medium text-[#555F68] mb-0.5">Notes (optional)</label>
        <input
          className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
          placeholder="Any instructions for the substitute…"
          value={draft?.notes ?? ""}
          onChange={(e) =>
            onDraftChange({ teacherId: draft?.teacherId ?? "", notes: e.target.value })
          }
        />
      </div>
      <p className="text-xs font-medium text-[#555F68]">Suggested substitutes (ranked by suitability):</p>
      {isLoading && <Skeleton className="h-20 w-full" />}
      {!isLoading && (!suggestions || suggestions.length === 0) && (
        <p className="text-sm text-red-600">No available substitutes found for this slot.</p>
      )}
      <div className="space-y-1">
        {suggestions?.map((s) => {
          const selected = draft?.teacherId === s.teacher.id;
          return (
            <div
              key={s.teacher.id}
              className={`flex items-center gap-3 border px-3 py-2 ${
                selected ? "border-[#2454D7] bg-blue-50" : "border-[#D9D9D9] bg-white"
              }`}
            >
              <User size={14} className="text-[#555F68]" />
              <span className="flex-1 text-sm font-medium">{s.teacher.fullName}</span>
              <span className="text-xs text-[#555F68]">{s.teacher.department}</span>
              {s.qualifiedForSubject && (
                <span className="text-[10px] font-semibold bg-green-100 text-green-700 border border-green-300 rounded px-1.5 py-0.5">
                  Qualified
                </span>
              )}
              <span className="text-xs font-mono text-[#555F68]">Score: {s.score}</span>
              <button
                className={`px-2 py-0.5 text-xs ${
                  selected
                    ? "bg-[#555F68] text-white"
                    : "bg-[#2454D7] text-white hover:bg-[#1a3fa0]"
                }`}
                onClick={() =>
                  onDraftChange({
                    teacherId: s.teacher.id,
                    notes: draft?.notes ?? "",
                  })
                }
                type="button"
              >
                {selected ? "Selected" : "Select"}
              </button>
            </div>
          );
        })}
      </div>
      {draft?.teacherId && (
        <button
          className="text-xs text-red-600 hover:underline"
          onClick={() => onDraftChange(null)}
          type="button"
        >
          Clear selection
        </button>
      )}
      <button className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]" onClick={onClose} type="button">
        Close
      </button>
    </div>
  );
}

export const SubstitutionsPage = () => {
  const { activeSchoolId } = useSchool();
  const { showToast } = useToast();
  const [selectedDate, setSelectedDate] = useState(todayString());
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const { data: substitutions, isLoading } = useSubstitutionsByDate(selectedDate);
  const saveMutation = useSaveSubstitutions();

  const setDraft = (subId: string, draft: Draft | null) =>
    setDrafts((prev) => {
      const next = { ...prev };
      if (draft && draft.teacherId) next[subId] = draft;
      else delete next[subId];
      return next;
    });

  const pending = substitutions?.filter((s) => s.status === "Pending") ?? [];
  const assigned = substitutions?.filter((s) => s.status === "Assigned") ?? [];
  const unresolved = substitutions?.filter((s) => s.status === "Unresolved") ?? [];
  const draftCount = Object.keys(drafts).length;

  const handleSave = () => {
    const items = Object.entries(drafts)
      .filter(([, d]) => d.teacherId)
      .map(([substitutionId, d]) => ({
        substitutionId,
        substituteTeacherId: d.teacherId,
        notes: d.notes || undefined,
      }));
    if (items.length === 0) return;
    saveMutation.mutate(items, {
      onSuccess: (res) => {
        showToast({
          title: `Saved ${res.assigned} substitution(s) — notifications sent`,
          description: res.failed > 0 ? `${res.failed} could not be assigned.` : undefined,
          variant: res.failed > 0 ? "warning" : "success",
        });
        setDrafts({});
        setAssigningId(null);
      },
      onError: (err) =>
        showToast({ title: "Save failed", description: String(err), variant: "warning" }),
    });
  };

  if (!activeSchoolId) {
    return <div className="p-6 text-sm text-[#555F68]">Select a school to manage substitutions.</div>;
  }

  return (
    <YatraSathiShell
      appName="Substitutions"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Absences", href: "/absences" },
        { label: "Substitutions", href: "/substitutions", active: true },
        { label: "Teachers", href: "/teachers" },
      ]}
      rightPanel={
        <div className="space-y-3">
          <p className="text-xs font-semibold text-[#2454D7] uppercase">Filter by Date</p>
          <input
            className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <div className="mt-2 space-y-1 text-xs text-[#555F68]">
            <div className="flex justify-between"><span>Pending:</span><span className="font-semibold text-yellow-700">{pending.length}</span></div>
            <div className="flex justify-between"><span>Assigned:</span><span className="font-semibold text-green-700">{assigned.length}</span></div>
            <div className="flex justify-between"><span>Unresolved:</span><span className="font-semibold text-red-700">{unresolved.length}</span></div>
            <div className="flex justify-between"><span>Unsaved drafts:</span><span className="font-semibold text-blue-700">{draftCount}</span></div>
          </div>
          <button
            type="button"
            disabled={draftCount === 0 || saveMutation.isPending}
            onClick={handleSave}
            className="mt-3 w-full bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3fa0] disabled:opacity-50"
          >
            {saveMutation.isPending
              ? "Saving & notifying..."
              : `Save ${draftCount} allotment(s)`}
          </button>
          {draftCount > 0 && (
            <p className="mt-1 text-[10px] text-[#555F68]">
              Changes stay local until Save — teachers are emailed/WhatsApped on save.
            </p>
          )}
        </div>
      }
      footerText={`Substitutions on ${selectedDate}: ${substitutions?.length ?? 0} total`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Substitution Management — {selectedDate}</h2>
        </div>

        {isLoading && <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>}

        {!isLoading && (!substitutions || substitutions.length === 0) && (
          <div className="border border-dashed border-[#B8C4CC] p-8 text-center">
            <Clock size={32} className="mx-auto mb-2 text-[#B8C4CC]" />
            <p className="text-sm font-medium text-[#555F68]">No substitutions for {selectedDate}</p>
            <p className="mt-1 text-xs text-[#555F68]">
              Mark a teacher absent on the{" "}
              <a className="text-[#2454D7] underline" href="/absences">Absences page</a>{" "}
              to generate substitutions.
            </p>
          </div>
        )}

        {substitutions?.map((sub) => (
          <div key={sub.id} className="border border-[#B8C4CC] bg-white">
            <div className="flex items-center gap-3 px-3 py-2">
              {sub.status === "Assigned" ? (
                <CheckCircle size={15} className="text-green-500 shrink-0" />
              ) : sub.status === "Unresolved" ? (
                <XCircle size={15} className="text-red-500 shrink-0" />
              ) : (
                <Clock size={15} className="text-yellow-500 shrink-0" />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#111827] truncate">
                  {sub.originalTeacher.fullName}
                  <span className="text-[#555F68] font-normal"> → </span>
                  {sub.substituteTeacher ? (
                    <span className="text-green-700">{sub.substituteTeacher.fullName}</span>
                  ) : (
                    <span className="text-red-600 italic">Unassigned</span>
                  )}
                </p>
                <p className="text-xs text-[#555F68]">
                  {sub.dayOfWeek} · Class {sub.classId.slice(0, 8)}…
                  {sub.assignmentMethod && ` · ${sub.assignmentMethod}`}
                </p>
              </div>

              <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[sub.status] ?? ""}`}>
                {sub.status}
              </span>

              {(sub.status === "Pending" || sub.status === "Assigned") && (
                <button
                  className="text-xs bg-[#2454D7] text-white px-2 py-0.5 hover:bg-[#1a3fa0]"
                  onClick={() => setAssigningId(assigningId === sub.id ? null : sub.id)}
                  type="button"
                >
                  {drafts[sub.id] ? "Drafted" : sub.status === "Assigned" ? "Change" : "Assign"}
                </button>
              )}
            </div>

            {assigningId === sub.id && (
              <div className="px-3 pb-3">
                <DraftPanel
                  substitution={sub}
                  draft={drafts[sub.id]}
                  onDraftChange={(d) => setDraft(sub.id, d)}
                  onClose={() => setAssigningId(null)}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </YatraSathiShell>
  );
};
