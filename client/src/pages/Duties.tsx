import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface DutyRow {
  id: string;
  teacherId: string;
  dutyType: string;
  location: string;
  dayOfWeek: string;
  timeSlotLabel?: string | null;
}

const DUTY_TYPES = ["Corridor", "Playground", "Gate", "Assembly", "Lunch", "Bus"] as const;
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export function DutiesPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [teacherId, setTeacherId] = useState("");
  const [dutyType, setDutyType] = useState<string>("Corridor");
  const [location, setLocation] = useState("Main Corridor");
  const [dayOfWeek, setDayOfWeek] = useState<string>("Monday");
  const [timeSlotLabel, setTimeSlotLabel] = useState("Short Break");

  const { data: duties = [], isLoading } = useQuery({
    queryKey: ["duties"],
    queryFn: () => apiRequest<DutyRow[]>("/api/duties"),
  });
  const { data: teachers = [] } = useQuery({
    queryKey: ["teachers-list"],
    queryFn: () => apiRequest<Array<{ id: string; fullName: string }>>("/api/teachers"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/duties", {
        method: "POST",
        body: JSON.stringify({ teacherId, dutyType, location, dayOfWeek, timeSlotLabel }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["duties"] });
      showToast({ title: "Duty assigned", variant: "success" });
    },
    onError: (e: Error) => showToast({ title: "Failed", description: e.message, variant: "error" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/duties/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["duties"] });
      showToast({ title: "Duty removed", variant: "success" });
    },
  });

  const teacherMap = new Map(teachers.map((t) => [t.id, t.fullName]));

  return (
    <YatraSathiShell footerText={`Break & Supervision Duties | ${duties.length} allocation(s)`}>
      <div className="space-y-3">
        <div className="border border-[#B8C4CC] bg-white p-3">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#2454D7]">
            Assign Break / Supervision Duty
          </h2>
          <div className="grid gap-2 text-xs sm:grid-cols-6">
            <select className="border border-[#B8C4CC] px-2 py-1" value={teacherId} onChange={(e) => setTeacherId(e.target.value)}>
              <option value="">Select Teacher</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
            <select className="border border-[#B8C4CC] px-2 py-1" value={dutyType} onChange={(e) => setDutyType(e.target.value)}>
              {DUTY_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input className="border border-[#B8C4CC] px-2 py-1" placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
            <select className="border border-[#B8C4CC] px-2 py-1" value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input className="border border-[#B8C4CC] px-2 py-1" placeholder="Time block (e.g. Lunch)" value={timeSlotLabel} onChange={(e) => setTimeSlotLabel(e.target.value)} />
            <button
              type="button"
              disabled={!teacherId || createMutation.isPending}
              onClick={() => createMutation.mutate()}
              className="flex items-center justify-center gap-1 bg-[#2454D7] px-3 py-1 font-semibold text-white disabled:opacity-50"
            >
              <Plus size={13} /> Assign
            </button>
          </div>
        </div>

        <div className="border border-[#B8C4CC] bg-white">
          <div className="bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white">
            Supervision Duty Roster
          </div>
          {isLoading ? (
            <div className="p-4 text-xs text-gray-500">Loading duties...</div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#D9D9D9] text-left">
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Teacher</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Duty Type</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Location</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Day</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Time Block</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5 w-16">Action</th>
                </tr>
              </thead>
              <tbody>
                {duties.length === 0 ? (
                  <tr><td colSpan={6} className="p-4 text-center text-gray-500">No supervision duties assigned yet.</td></tr>
                ) : duties.map((d) => (
                  <tr key={d.id} className="border-b border-[#D9D9D9]">
                    <td className="border border-[#B8C4CC] px-2 py-1 font-medium">{teacherMap.get(d.teacherId) ?? d.teacherId}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{d.dutyType}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{d.location}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{d.dayOfWeek}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{d.timeSlotLabel ?? "—"}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1 text-center">
                      <button type="button" onClick={() => deleteMutation.mutate(d.id)} className="text-red-600 hover:text-red-800">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </YatraSathiShell>
  );
}
