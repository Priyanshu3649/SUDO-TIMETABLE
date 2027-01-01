import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, CheckCircle2, ShieldCheck, Wrench, XCircle } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface RepairResult {
  applied: boolean;
  totalEvaluated: number;
  preservedCount: number;
  repairedCount: number;
  disruptionPct: number;
  changes: Array<{
    scheduleId: string;
    className: string;
    subjectName: string;
    from: string;
    to: string;
    reason: string;
  }>;
}

interface QualityAudit {
  overallScore: number;
  coveragePct: number;
  studentBalanceScore: number;
  teacherClashes: number;
  repeatedSubjectDays: number;
  recommendations: string[];
}

export function TimetableRepairPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [repairPreview, setRepairPreview] = useState<RepairResult | null>(null);

  const { data: audit, refetch: refetchAudit } = useQuery({
    queryKey: ["quality-audit"],
    queryFn: () => apiRequest<QualityAudit>("/api/analytics/quality-audit"),
  });
  const { data: stability } = useQuery({
    queryKey: ["stability-analytics"],
    queryFn: () => apiRequest<{ stabilityScore: number; versions: number; cancelledSessions: number; peerSwaps: number; substitutions: number }>("/api/analytics/stability"),
  });
  const { data: forecast } = useQuery({
    queryKey: ["academic-forecast"],
    queryFn: () => apiRequest<{ trackedSubjects: number; laggingCount: number; recommendedExtraLectures: number }>("/api/analytics/forecast"),
  });
  const { data: verification, refetch: refetchVerify } = useQuery({
    queryKey: ["generator-verify"],
    queryFn: () =>
      apiRequest<{
        overallPass: boolean;
        hardFailures: number;
        checks: Array<{ code: string; label: string; isHard: boolean; passed: boolean; detail: string }>;
        metrics: {
          totalSchedules: number;
          zeroLoadTeachers: number;
          minTeacherLoad: number;
          medianTeacherLoad: number;
          maxTeacherLoad: number;
          morningCorePct: number;
        };
      }>("/api/generator/verify"),
  });

  const repairMutation = useMutation({
    mutationFn: (applyChanges: boolean) =>
      apiRequest<RepairResult>("/api/generator/repair-school", {
        method: "POST",
        body: JSON.stringify({ applyChanges }),
      }),
    onSuccess: (res) => {
      setRepairPreview(res);
      if (res.applied) {
        void queryClient.invalidateQueries({ queryKey: ["schedules"] });
        void refetchAudit();
        showToast({ title: `Applied ${res.repairedCount} minimum-disruption repair(s)`, variant: "success" });
      }
    },
    onError: (e: Error) => showToast({ title: "Repair failed", description: e.message, variant: "error" }),
  });

  return (
    <YatraSathiShell footerText="Minimum-Disruption Repair, Constraint Verification & Quality Auditor">
      <div className="space-y-3">
        <div className="border border-[#B8C4CC] bg-white p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 font-semibold text-[#111827]">
                <ShieldCheck size={14} className="text-[#2454D7]" /> Timetable Constraint Verification Certificate
              </h2>
              <p className="text-[11px] text-[#555F68]">
                Independently verifies the published MySQL timetable against every hard constraint, soft rule, and workload balance metric.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {verification && (
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                    verification.overallPass ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {verification.overallPass ? "ALL CHECKS PASSED" : `${verification.hardFailures} HARD FAILURE(S)`}
                </span>
              )}
              <button
                type="button"
                onClick={() => void refetchVerify()}
                className="border border-[#2454D7] bg-white px-2.5 py-1 font-semibold text-[#2454D7] hover:bg-[#EAF4F6]"
              >
                Re-verify
              </button>
            </div>
          </div>
          {verification && (
            <div className="mt-3 space-y-2">
              <div className="grid gap-2 sm:grid-cols-3">
                {verification.checks.map((c) => (
                  <div key={c.code} className="flex items-start gap-2 rounded border border-[#D9D9D9] bg-[#F8FAFC] p-2">
                    {c.passed ? (
                      <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-green-600" />
                    ) : (
                      <XCircle size={14} className="mt-0.5 shrink-0 text-red-600" />
                    )}
                    <div>
                      <div className="font-semibold text-[#111827]">{c.label}</div>
                      <div className="text-[10px] text-[#555F68]">
                        {c.isHard ? "Hard" : "Soft"} · {c.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 border-t border-[#E2E8F0] pt-2 text-[11px] text-[#374151]">
                <span>Total Lectures: <b>{verification.metrics.totalSchedules}</b></span>
                <span>Zero-Load Teachers: <b>{verification.metrics.zeroLoadTeachers}</b></span>
                <span>Teacher Load (Min/Med/Max): <b>{verification.metrics.minTeacherLoad} / {verification.metrics.medianTeacherLoad} / {verification.metrics.maxTeacherLoad}</b></span>
                <span>Morning Core Subjects: <b>{verification.metrics.morningCorePct}%</b></span>
              </div>
            </div>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="border border-[#B8C4CC] bg-white p-3 text-xs">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2454D7]">
              <ShieldCheck size={14} /> AI Quality Audit
            </div>
            <div className="text-2xl font-bold text-[#111827]">{audit?.overallScore ?? "—"} / 100</div>
            <div className="mt-1 text-[#555F68]">
              Coverage: {audit?.coveragePct ?? 0}% · Balance: {audit?.studentBalanceScore ?? 0}% · Clashes: {audit?.teacherClashes ?? 0}
            </div>
            <ul className="mt-2 list-disc pl-4 text-[11px] text-[#374151]">
              {(audit?.recommendations ?? []).map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </div>

          <div className="border border-[#B8C4CC] bg-white p-3 text-xs">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2454D7]">
              <Activity size={14} /> Timetable Stability
            </div>
            <div className="text-2xl font-bold text-[#111827]">{stability?.stabilityScore ?? "—"} / 100</div>
            <div className="mt-2 space-y-0.5 text-[11px] text-[#555F68]">
              <div>Versions: {stability?.versions ?? 0}</div>
              <div>Cancelled: {stability?.cancelledSessions ?? 0}</div>
              <div>Substitutions: {stability?.substitutions ?? 0}</div>
              <div>Peer Swaps: {stability?.peerSwaps ?? 0}</div>
            </div>
          </div>

          <div className="border border-[#B8C4CC] bg-white p-3 text-xs">
            <div className="mb-1 font-semibold text-[#2454D7]">Academic Planning Forecast</div>
            <div className="text-2xl font-bold text-[#111827]">{forecast?.laggingCount ?? 0} Lagging</div>
            <div className="mt-2 space-y-0.5 text-[11px] text-[#555F68]">
              <div>Tracked Subjects: {forecast?.trackedSubjects ?? 0}</div>
              <div>Recommended Extra Lectures: {forecast?.recommendedExtraLectures ?? 0}</div>
            </div>
          </div>
        </div>

        <div className="border border-[#B8C4CC] bg-white p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 font-semibold text-[#111827]">
                <Wrench size={14} className="text-[#2454D7]" /> Minimum-Disruption Timetable Repair
              </h2>
              <p className="text-[11px] text-[#555F68]">
                Detects teacher clashes or newly unavailable slots and relocates only the affected periods while preserving the rest of the timetable.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => repairMutation.mutate(false)}
                disabled={repairMutation.isPending}
                className="border border-[#2454D7] bg-white px-3 py-1.5 font-semibold text-[#2454D7] hover:bg-[#EAF4F6]"
              >
                Preview Repair
              </button>
              <button
                type="button"
                onClick={() => repairMutation.mutate(true)}
                disabled={repairMutation.isPending}
                className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white hover:bg-[#1a3fa0]"
              >
                Apply Repair
              </button>
            </div>
          </div>

          {repairPreview && (
            <div className="mt-3 space-y-2 border-t border-[#D9D9D9] pt-2">
              <div className="text-xs font-medium text-[#111827]">
                Evaluated: {repairPreview.totalEvaluated} · Preserved: {repairPreview.preservedCount} · Moved: {repairPreview.repairedCount} ({repairPreview.disruptionPct}% disruption)
              </div>
              {repairPreview.changes.length === 0 ? (
                <div className="text-[11px] text-green-700">No conflicts or unavailable slots detected — timetable is clean.</div>
              ) : (
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-[#D9D9D9] text-left">
                      <th className="border border-[#B8C4CC] px-2 py-1">Class</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">Subject</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">From</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">To</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repairPreview.changes.map((c) => (
                      <tr key={c.scheduleId}>
                        <td className="border border-[#B8C4CC] px-2 py-1">{c.className}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1">{c.subjectName}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1">{c.from}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1">{c.to}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1">{c.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </YatraSathiShell>
  );
}
