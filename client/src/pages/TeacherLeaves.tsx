import { Calendar, Check, Plus, X } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "@/lib/api";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";
import { useSchool } from "@/features/schools/school-context";

interface Leave { id: string; teacherId: string; leaveType: string; fromDate: string; toDate: string; reason: string; status: string; teacher?: { fullName: string; employeeCode: string }; }

const LEAVE_TYPES = ["CasualLeave", "SickLeave", "EarnedLeave", "MaternityLeave", "EmergencyLeave", "Other"];
const STATUS_COLORS: Record<string, string> = { Pending: "bg-yellow-100 text-yellow-800 border-yellow-300", Approved: "bg-green-100 text-green-800 border-green-300", Rejected: "bg-red-100 text-red-800 border-red-300" };

export const TeacherLeavesPage = () => {
  const { activeSchoolId } = useSchool();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const resources = useScheduleResources();
  const teachers = resources.teachers.data ?? [];
  const [creating, setCreating] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [form, setForm] = useState({ teacherId: "", leaveType: "CasualLeave", fromDate: "", toDate: "", reason: "" });

  const { data, isLoading } = useQuery({ queryKey: ["teacher-leaves", filterStatus], queryFn: () => apiRequest<{ data: Leave[] }>(`/api/teacher-leaves${filterStatus !== "all" ? `?status=${filterStatus}` : ""}`) });

  const create = useMutation({
    mutationFn: (p: typeof form) => apiRequest("/api/teacher-leaves", { method: "POST", body: JSON.stringify(p) }),
    onSuccess: () => { showToast({ title: "Leave request submitted", variant: "success" }); setCreating(false); setForm({ teacherId: "", leaveType: "CasualLeave", fromDate: "", toDate: "", reason: "" }); void qc.invalidateQueries({ queryKey: ["teacher-leaves"] }); },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiRequest(`/api/teacher-leaves/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => { showToast({ title: "Status updated", variant: "success" }); void qc.invalidateQueries({ queryKey: ["teacher-leaves"] }); },
  });

  const all = data?.data ?? [];

  if (!activeSchoolId) return <div className="p-6 text-sm text-[#555F68]">Select a school.</div>;

  return (
    <YatraSathiShell
      appName="Leave Management"
      navItems={[{ label: "Dashboard", href: "/dashboard" }, { label: "Absences", href: "/absences" }, { label: "Leave Requests", href: "/teacher-leaves", active: true }, { label: "Teachers", href: "/teachers" }]}
      toolbarActions={
        <button className="flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]" onClick={() => setCreating(true)} type="button"><Plus size={13} />New Leave Request</button>
      }
      rightPanel={
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#2454D7] uppercase">Filter</p>
          {["all", "Pending", "Approved", "Rejected"].map(s => (
            <button key={s} className={`w-full text-left px-2 py-1 text-xs border ${filterStatus === s ? "bg-[#2454D7] text-white border-[#2454D7]" : "border-[#B8C4CC] hover:bg-[#EAF4F6]"}`} onClick={() => setFilterStatus(s)} type="button">{s === "all" ? "All" : s}</button>
          ))}
        </div>
      }
      footerText={`Leave Requests: ${all.length}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5"><h2 className="text-xs font-semibold uppercase tracking-widest text-white">Teacher Leave Management</h2></div>

        {creating && (
          <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={e => { e.preventDefault(); create.mutate(form); }}>
            <p className="text-xs font-semibold text-[#2454D7] uppercase">New Leave Request</p>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Teacher *</label>
                <TypeaheadSelect className="w-full" placeholder="Select…" required value={form.teacherId} onChange={e => setForm(p => ({ ...p, teacherId: e.target.value }))}>
                  <option value="">Select…</option>{teachers.map(t => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </TypeaheadSelect></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Leave Type</label>
                <TypeaheadSelect className="w-full" value={form.leaveType} onChange={e => setForm(p => ({ ...p, leaveType: e.target.value }))}>
                  {LEAVE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </TypeaheadSelect></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">From Date *</label>
                <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required type="date" value={form.fromDate} onChange={e => setForm(p => ({ ...p, fromDate: e.target.value }))} /></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">To Date *</label>
                <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required type="date" value={form.toDate} onChange={e => setForm(p => ({ ...p, toDate: e.target.value }))} /></div>
              <div className="col-span-2"><label className="block text-xs font-medium text-[#555F68] mb-0.5">Reason *</label>
                <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required value={form.reason} onChange={e => setForm(p => ({ ...p, reason: e.target.value }))} /></div>
            </div>
            <div className="flex gap-2">
              <button className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={create.isPending} type="submit">Submit</button>
              <button className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]" onClick={() => setCreating(false)} type="button">Cancel</button>
            </div>
          </form>
        )}

        {isLoading ? <div className="h-40 bg-[#D9D9D9] animate-pulse" /> : all.length === 0 ? (
          <div className="border border-dashed border-[#B8C4CC] p-8 text-center"><Calendar size={32} className="mx-auto mb-2 text-[#B8C4CC]" /><p className="text-sm text-[#555F68]">No leave requests</p></div>
        ) : all.map(r => (
          <div key={r.id} className="flex items-center gap-3 border border-[#B8C4CC] bg-white px-3 py-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{r.teacher?.fullName ?? r.teacherId}</p>
              <p className="text-xs text-[#555F68]">{r.leaveType} · {r.fromDate} to {r.toDate} · {r.reason}</p>
            </div>
            <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${STATUS_COLORS[r.status] ?? ""}`}>{r.status}</span>
            {r.status === "Pending" && (
              <>
                <button className="p-1 rounded bg-green-100 text-green-700 hover:bg-green-200" title="Approve" type="button" onClick={() => updateStatus.mutate({ id: r.id, status: "Approved" })}><Check size={12} /></button>
                <button className="p-1 rounded bg-red-100 text-red-700 hover:bg-red-200" title="Reject" type="button" onClick={() => updateStatus.mutate({ id: r.id, status: "Rejected" })}><X size={12} /></button>
              </>
            )}
          </div>
        ))}
      </div>
    </YatraSathiShell>
  );
};
