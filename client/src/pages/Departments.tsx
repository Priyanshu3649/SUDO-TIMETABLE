import { Edit, Trash2 } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DataGrid } from "@/components/data-grid/DataGrid";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";
import { useSchool } from "@/features/schools/school-context";

interface Dept { id: string; name: string; code?: string; headTeacherId?: string; }

export const DepartmentsPage = () => {
  const { activeSchoolId } = useSchool();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [form, setForm] = useState({ name: "", code: "", headTeacherId: "" });
  const [editId, setEditId] = useState<string | null>(null);

  const { data } = useQuery({ queryKey: ["departments"], queryFn: () => apiRequest<{ data: Dept[] }>("/api/departments") });

  const create = useMutation({
    mutationFn: (p: typeof form) => apiRequest("/api/departments", { method: "POST", body: JSON.stringify(p) }),
    onSuccess: () => { showToast({ title: "Department created", variant: "success" }); setForm({ name: "", code: "", headTeacherId: "" }); void qc.invalidateQueries({ queryKey: ["departments"] }); },
  });

  const update = useMutation({
    mutationFn: ({ id, ...p }: { id: string } & typeof form) => apiRequest(`/api/departments/${id}`, { method: "PUT", body: JSON.stringify(p) }),
    onSuccess: () => { showToast({ title: "Updated", variant: "success" }); setEditId(null); setForm({ name: "", code: "", headTeacherId: "" }); void qc.invalidateQueries({ queryKey: ["departments"] }); },
  });

  const del = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/departments/${id}`, { method: "DELETE" }),
    onSuccess: () => { showToast({ title: "Deleted", variant: "success" }); void qc.invalidateQueries({ queryKey: ["departments"] }); },
  });

  const depts = data?.data ?? [];

  if (!activeSchoolId) return <div className="p-6 text-sm text-[#555F68]">Select a school.</div>;

  return (
    <YatraSathiShell
      appName="Departments"
      navItems={[{ label: "Dashboard", href: "/dashboard" }, { label: "Departments", href: "/departments", active: true }, { label: "Teachers", href: "/teachers" }]}
      toolbarActions={<></>}
      footerText={`Departments: ${depts.length}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5"><h2 className="text-xs font-semibold uppercase tracking-widest text-white">Academic Departments</h2></div>

        <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={e => { e.preventDefault(); if (editId) update.mutate({ id: editId, ...form }); else create.mutate(form); }}>
          <p className="text-xs font-semibold text-[#2454D7] uppercase">{editId ? "Edit Department" : "Add Department"}</p>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Name *</label>
              <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} /></div>
            <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Code</label>
              <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} /></div>
          </div>
          <div className="flex gap-2">
            <button className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={create.isPending || update.isPending} type="submit">{editId ? "Update" : "Add"}</button>
            {editId && <button className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]" onClick={() => { setEditId(null); setForm({ name: "", code: "", headTeacherId: "" }); }} type="button">Cancel</button>}
          </div>
        </form>

        <DataGrid
          title="Academic Departments"
          columns={[
            { key: "name", header: "Department Name" },
            { key: "code", header: "Code" },
            {
              key: "actions",
              header: "Actions",
              render: (row) => {
                const d = depts.find((x) => x.id === row.id);
                if (!d) return null;
                return (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button className="p-1 rounded hover:bg-[#C9DFEF] text-[#2454D7]" type="button" onClick={() => { setForm({ name: d.name, code: d.code ?? "", headTeacherId: d.headTeacherId ?? "" }); setEditId(d.id); }}><Edit size={12} /></button>
                    <button className="p-1 rounded hover:bg-red-50 text-red-500" type="button" onClick={() => { if (confirm("Delete?")) del.mutate(d.id); }}><Trash2 size={12} /></button>
                  </div>
                );
              },
            },
          ]}
          rows={depts.map((d) => ({
            id: d.id,
            name: d.name,
            code: d.code ?? "—",
            actions: "",
          }))}
          onRowClick={(row) => {
            const d = depts.find((x) => x.id === row.id);
            if (d) { setForm({ name: d.name, code: d.code ?? "", headTeacherId: d.headTeacherId ?? "" }); setEditId(d.id); }
          }}
        />
      </div>
    </YatraSathiShell>
  );
};
