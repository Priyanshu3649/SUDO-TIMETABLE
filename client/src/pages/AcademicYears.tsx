import { CalendarDays, Check, Edit, Trash2 } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";
import { useSchool } from "@/features/schools/school-context";

interface AcademicYear { id: string; name: string; startDate: string; endDate: string; isActive: boolean; }

export const AcademicYearsPage = () => {
  const { activeSchoolId } = useSchool();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: "", startDate: "", endDate: "", isActive: false });
  const [editId, setEditId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({ queryKey: ["academic-years"], queryFn: () => apiRequest<{ data: AcademicYear[] }>("/api/academic-years") });

  const save = useMutation({
    mutationFn: (p: { id?: string } & typeof form) => {
      if (p.id) return apiRequest(`/api/academic-years/${p.id}`, { method: "PUT", body: JSON.stringify(p) });
      return apiRequest("/api/academic-years", { method: "POST", body: JSON.stringify(p) });
    },
    onSuccess: () => { showToast({ title: editId ? "Updated" : "Created", variant: "success" }); setEditId(null); setForm({ name: "", startDate: "", endDate: "", isActive: false }); void qc.invalidateQueries({ queryKey: ["academic-years"] }); },
  });

  const del = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/academic-years/${id}`, { method: "DELETE" }),
    onSuccess: () => { showToast({ title: "Deleted", variant: "success" }); void qc.invalidateQueries({ queryKey: ["academic-years"] }); },
  });

  const years = data?.data ?? [];
  if (!activeSchoolId) return <div className="p-6 text-sm text-[#555F68]">Select a school.</div>;

  return (
    <YatraSathiShell
      appName="Academic Years"
      navItems={[{ label: "Dashboard", href: "/dashboard" }, { label: "Academic Years", href: "/academic-years", active: true }, { label: "Classes", href: "/classes" }]}
      footerText={`Academic Years: ${years.length}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5"><h2 className="text-xs font-semibold uppercase tracking-widest text-white">Academic Year Management</h2></div>

        <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={e => { e.preventDefault(); save.mutate(editId ? { id: editId, ...form } : form); }}>
          <p className="text-xs font-semibold text-[#2454D7] uppercase">{editId ? "Edit" : "Add"} Academic Year</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Name (e.g. 2025-26) *</label>
              <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} /></div>
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Start Date *</label>
              <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required type="date" value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))} /></div>
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">End Date *</label>
              <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required type="date" value={form.endDate} onChange={e => setForm(p => ({ ...p, endDate: e.target.value }))} /></div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={form.isActive} onChange={e => setForm(p => ({ ...p, isActive: e.target.checked }))} />
            Set as Active Academic Year
          </label>
          <div className="flex gap-2">
            <button className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={save.isPending} type="submit">Save</button>
            {editId && <button className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]" onClick={() => { setEditId(null); setForm({ name: "", startDate: "", endDate: "", isActive: false }); }} type="button">Cancel</button>}
          </div>
        </form>

        {isLoading ? <div className="h-32 bg-[#D9D9D9] animate-pulse" /> : years.length === 0 ? (
          <div className="border border-dashed border-[#B8C4CC] p-8 text-center"><CalendarDays size={32} className="mx-auto mb-2 text-[#B8C4CC]" /><p className="text-sm text-[#555F68]">No academic years configured</p></div>
        ) : (
          <div className="border border-[#B8C4CC] bg-white divide-y divide-[#D9D9D9]">
            {years.map(y => (
              <div key={y.id} className="flex items-center gap-3 px-3 py-2 hover:bg-[#EAF4F6]">
                <CalendarDays size={14} className={y.isActive ? "text-green-600" : "text-[#B8C4CC]"} />
                <span className="font-semibold text-sm">{y.name}</span>
                {y.isActive && <span className="rounded bg-green-100 text-green-700 border border-green-300 px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1"><Check size={10} />Active</span>}
                <span className="text-xs text-[#555F68] ml-auto">{y.startDate} → {y.endDate}</span>
                <button className="p-1 rounded hover:bg-[#C9DFEF] text-[#2454D7]" type="button" onClick={() => { setForm({ name: y.name, startDate: y.startDate, endDate: y.endDate, isActive: y.isActive }); setEditId(y.id); }}><Edit size={12} /></button>
                <button className="p-1 rounded hover:bg-red-50 text-red-500" type="button" onClick={() => { if (confirm("Delete?")) del.mutate(y.id); }}><Trash2 size={12} /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </YatraSathiShell>
  );
};
