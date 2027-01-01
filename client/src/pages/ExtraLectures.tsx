import { BookPlus, Check, Plus, X } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "@/lib/api";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";
import { useSchool } from "@/features/schools/school-context";

interface ExtraLecture {
  id: string;
  teacherId: string;
  classId: string;
  subjectId: string;
  proposedDate: string;
  proposedSlotId: string;
  reason: string;
  status: string;
  createdAt: string;
}

export const ExtraLecturesPage = () => {
  const { activeSchoolId } = useSchool();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const resources = useScheduleResources();
  const teachers = resources.teachers.data ?? [];
  const classes = resources.classes.data ?? [];
  const subjects = resources.subjects.data ?? [];
  const timeSlots = resources.timeSlots.data ?? [];
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ teacherId: "", classId: "", subjectId: "", proposedDate: "", proposedSlotId: "", reason: "" });
  const [filterStatus, setFilterStatus] = useState("all");

  const { data, isLoading } = useQuery({
    queryKey: ["extra-lectures"],
    queryFn: () => apiRequest<{ data: ExtraLecture[] }>("/api/extra-lectures"),
  });

  const createMutation = useMutation({
    mutationFn: (payload: typeof form) => apiRequest("/api/extra-lectures", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => { showToast({ title: "Request submitted", variant: "success" }); setCreating(false); setForm({ teacherId: "", classId: "", subjectId: "", proposedDate: "", proposedSlotId: "", reason: "" }); void qc.invalidateQueries({ queryKey: ["extra-lectures"] }); },
    onError: (e) => showToast({ title: "Error", description: String(e), variant: "warning" }),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => apiRequest(`/api/extra-lectures/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSuccess: () => { showToast({ title: "Status updated", variant: "success" }); void qc.invalidateQueries({ queryKey: ["extra-lectures"] }); },
  });

  const all = data?.data ?? [];
  const filtered = filterStatus === "all" ? all : all.filter(r => r.status === filterStatus);
  const STATUS_COLORS: Record<string, string> = { Pending: "bg-yellow-100 text-yellow-800 border-yellow-300", Approved: "bg-green-100 text-green-800 border-green-300", Rejected: "bg-red-100 text-red-800 border-red-300" };

  if (!activeSchoolId) return <div className="p-6 text-sm text-[#555F68]">Select a school to manage extra lecture requests.</div>;

  return (
    <YatraSathiShell
      appName="Extra Lectures"
      navItems={[{ label: "Dashboard", href: "/dashboard" }, { label: "Extra Lectures", href: "/extra-lectures", active: true }, { label: "Schedule", href: "/schedule" }]}
      toolbarActions={
        <button className="flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]" onClick={() => setCreating(true)} type="button">
          <Plus size={13} /> New Request
        </button>
      }
      rightPanel={
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#2454D7] uppercase">Filter</p>
          {["all","Pending","Approved","Rejected"].map(s => (
            <button key={s} className={`w-full text-left px-2 py-1 text-xs border ${filterStatus === s ? "bg-[#2454D7] text-white border-[#2454D7]" : "border-[#B8C4CC] hover:bg-[#EAF4F6]"}`} onClick={() => setFilterStatus(s)} type="button">{s === "all" ? "All Requests" : s}</button>
          ))}
          <div className="pt-2 text-xs text-[#555F68]">
            <div className="flex justify-between"><span>Total:</span><span className="font-semibold">{all.length}</span></div>
            <div className="flex justify-between"><span>Pending:</span><span className="font-semibold text-yellow-700">{all.filter(r=>r.status==="Pending").length}</span></div>
            <div className="flex justify-between"><span>Approved:</span><span className="font-semibold text-green-700">{all.filter(r=>r.status==="Approved").length}</span></div>
          </div>
        </div>
      }
      footerText={`Extra Lecture Requests: ${filtered.length}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Extra Lecture Requests</h2>
        </div>

        {creating && (
          <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={e => { e.preventDefault(); createMutation.mutate(form); }}>
            <p className="text-xs font-semibold text-[#2454D7] uppercase">New Extra Lecture Request</p>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Teacher *</label>
                <TypeaheadSelect className="w-full" placeholder="Select…" required value={form.teacherId} onChange={e => setForm(p=>({...p,teacherId:e.target.value}))}>
                  <option value="">Select…</option>{teachers.map(t=><option key={t.id} value={t.id}>{t.fullName}</option>)}
                </TypeaheadSelect></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Class *</label>
                <TypeaheadSelect className="w-full" placeholder="Select…" required value={form.classId} onChange={e => setForm(p=>({...p,classId:e.target.value}))}>
                  <option value="">Select…</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
                </TypeaheadSelect></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Subject *</label>
                <TypeaheadSelect className="w-full" placeholder="Select…" required value={form.subjectId} onChange={e => setForm(p=>({...p,subjectId:e.target.value}))}>
                  <option value="">Select…</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
                </TypeaheadSelect></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Proposed Date *</label>
                <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required type="date" value={form.proposedDate} onChange={e => setForm(p=>({...p,proposedDate:e.target.value}))} /></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Time Slot *</label>
                <TypeaheadSelect className="w-full" placeholder="Select…" required value={form.proposedSlotId} onChange={e => setForm(p=>({...p,proposedSlotId:e.target.value}))}>
                  <option value="">Select…</option>{timeSlots.filter(ts=>!ts.isBreak).map(ts=><option key={ts.id} value={ts.id}>{ts.label}</option>)}
                </TypeaheadSelect></div>
              <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Reason *</label>
                <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required value={form.reason} onChange={e => setForm(p=>({...p,reason:e.target.value}))} /></div>
            </div>
            <div className="flex gap-2">
              <button className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={createMutation.isPending} type="submit">Submit</button>
              <button className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]" onClick={() => setCreating(false)} type="button">Cancel</button>
            </div>
          </form>
        )}

        {isLoading && <div className="space-y-2">{[1,2,3].map(i=><Skeleton key={i} className="h-10 w-full"/>)}</div>}
        {!isLoading && filtered.length === 0 && (
          <div className="border border-dashed border-[#B8C4CC] p-8 text-center">
            <BookPlus size={32} className="mx-auto mb-2 text-[#B8C4CC]" />
            <p className="text-sm font-medium text-[#555F68]">No extra lecture requests</p>
          </div>
        )}
        {filtered.map(req => (
          <div key={req.id} className="flex items-center gap-3 border border-[#B8C4CC] bg-white px-3 py-2">
            <BookPlus size={14} className="text-[#2454D7] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">
                {teachers.find(t=>t.id===req.teacherId)?.fullName ?? req.teacherId} ·{" "}
                {subjects.find(s=>s.id===req.subjectId)?.name ?? req.subjectId} ·{" "}
                {classes.find(c=>c.id===req.classId)?.name ?? req.classId}
              </p>
              <p className="text-xs text-[#555F68]">{req.proposedDate} · {req.reason}</p>
            </div>
            <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${STATUS_COLORS[req.status] ?? ""}`}>{req.status}</span>
            {req.status === "Pending" && (
              <>
                <button className="p-1 rounded bg-green-100 text-green-700 hover:bg-green-200" title="Approve" type="button" onClick={() => updateStatus.mutate({ id: req.id, status: "Approved" })}><Check size={12} /></button>
                <button className="p-1 rounded bg-red-100 text-red-700 hover:bg-red-200" title="Reject" type="button" onClick={() => updateStatus.mutate({ id: req.id, status: "Rejected" })}><X size={12} /></button>
              </>
            )}
          </div>
        ))}
      </div>
    </YatraSathiShell>
  );
};
