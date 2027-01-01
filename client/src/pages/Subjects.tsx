import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { DataGrid } from "@/components/data-grid/DataGrid";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { useToast } from "@/components/ui/toast";
import { useScheduleResources, useResourceMutations } from "@/features/schedules/schedule-hooks";
import { apiRequest } from "@/lib/api";

const CATEGORIES = ["Academic","Sports","Lab","NonAcademic"] as const;
type Category = typeof CATEGORIES[number];

const CAT_BADGES: Record<Category, string> = {
  Academic:    "bg-blue-100 text-blue-700 border-blue-200",
  Sports:      "bg-orange-100 text-orange-700 border-orange-200",
  Lab:         "bg-purple-100 text-purple-700 border-purple-200",
  NonAcademic: "bg-gray-100 text-gray-600 border-gray-200",
};

export const SubjectsPage = () => {
  const resources = useScheduleResources();
  const mutations = useResourceMutations();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const subjects = resources.subjects.data ?? [];

  const [form, setForm] = useState({
    name: "", shortCode: "", category: "Academic" as Category,
    maxConcurrentClasses: 1, color: "#2563EB",
  });

  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<typeof form> }) =>
      apiRequest(`/api/subjects/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    onSuccess: () => { showToast({ title: "Subject updated", variant: "success" }); void qc.invalidateQueries({ queryKey: ["schedule-resources"] }); },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.shortCode) { showToast({ title: "Name and code required", variant: "warning" }); return; }
    mutations.createSubject.mutate(
      {
        name: form.name,
        shortCode: form.shortCode,
        color: form.color,
        category: form.category,
        maxConcurrentClasses: form.maxConcurrentClasses,
      },
      {
        onSuccess: () => { showToast({ title: "Subject added", variant: "success" }); setForm({ name:"",shortCode:"",category:"Academic",maxConcurrentClasses:1,color:"#2563EB" }); },
        onError: (e) => showToast({ title: "Error", description: String(e), variant: "warning" }),
      },
    );
  };

  return (
    <div className="space-y-3">
      <div className="bg-[#2454D7] px-3 py-1.5">
        <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Subject Management</h2>
      </div>

      {/* Add form */}
      <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-3" onSubmit={handleCreate}>
        <p className="text-xs font-semibold text-[#2454D7] uppercase">Add Subject</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
          <div className="flex items-center gap-2">
            <label className="w-36 shrink-0 text-right text-xs font-medium text-[#555F68]">Name *</label>
            <input
              className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
              required
              value={form.name}
              onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-36 shrink-0 text-right text-xs font-medium text-[#555F68]">Short Code *</label>
            <input
              className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs font-mono uppercase focus:outline-none focus:border-[#2454D7]"
              required
              maxLength={8}
              value={form.shortCode}
              onChange={e => setForm(p => ({ ...p, shortCode: e.target.value.toUpperCase() }))}
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="w-36 shrink-0 text-right text-xs font-medium text-[#555F68]">Category</label>
            <TypeaheadSelect
              ariaLabel="Subject category"
              className="min-w-0 flex-1"
              value={form.category}
              onChange={e => setForm(p => ({ ...p, category: e.target.value as Category, maxConcurrentClasses: e.target.value === "Sports" ? 4 : 1 }))}
            >
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </TypeaheadSelect>
          </div>
          <div className="flex items-center gap-2">
            <label
              className="w-36 shrink-0 text-right text-xs font-medium text-[#555F68]"
              title="Library=3, Sports=4, Lab=1"
            >
              Max Concurrent *
            </label>
            <input
              className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
              type="number"
              min={1}
              max={99}
              title="Library=3, Sports=4, Lab=1"
              value={form.maxConcurrentClasses}
              onChange={e => setForm(p => ({ ...p, maxConcurrentClasses: parseInt(e.target.value) || 1 }))}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center justify-center gap-1 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={mutations.createSubject.isPending} type="submit">
            <Plus size={12} /> Add Subject
          </button>
          <span className="text-[11px] text-[#555F68]">Hint: Max Concurrent — Library=3, Sports=4, Lab=1</span>
        </div>
      </form>

      {/* Grid */}
      {resources.subjects.isLoading ? (
        <div className="h-40 bg-[#D9D9D9] animate-pulse" />
      ) : (
        <>
          <DataGrid
            title="Subject List"
            columns={[
              { key: "shortCode", header: "Code" },
              { key: "name", header: "Name" },
              { key: "category", header: "Category" },
              { key: "maxConcurrentClasses", header: "Max Concurrent" },
            ]}
            rows={subjects.map(s => ({
              id: s.id,
              shortCode: s.shortCode,
              name: s.name,
              category: s.category ?? "Academic",
              maxConcurrentClasses: String(s.maxConcurrentClasses ?? 1),
            }))}
          />

          {/* Detailed rows with inline edit for maxConcurrentClasses */}
          <div className="border border-[#B8C4CC] bg-white divide-y divide-[#D9D9D9]">
            <div className="grid grid-cols-[80px_1fr_120px_120px_80px_40px] gap-0 bg-[#D9D9D9] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#555F68]">
              <span>Code</span><span>Name</span><span>Category</span><span>Max Concurrent</span><span>Color</span><span></span>
            </div>
            {subjects.map(s => {
              const cat = s.category ?? "Academic";
              const maxCC = s.maxConcurrentClasses ?? 1;
              return (
                <div key={s.id} className="grid grid-cols-[80px_1fr_120px_120px_80px_40px] gap-0 items-center px-3 py-1.5 hover:bg-[#EAF4F6]">
                  <span className="font-mono text-xs font-semibold text-[#2454D7]">{s.shortCode}</span>
                  <span className="text-sm text-[#111827] truncate">{s.name}</span>
                  <span>
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${CAT_BADGES[cat]}`}>
                      {cat}
                    </span>
                  </span>
                  <span>
                    <input
                      type="number" min={1} max={99}
                      className="w-20 border border-[#B8C4CC] bg-[#F8F7C9] px-2 py-0.5 text-xs text-center focus:outline-none focus:border-[#2454D7]"
                      defaultValue={maxCC}
                      onBlur={e => {
                        const v = parseInt(e.target.value) || 1;
                        if (v !== maxCC) updateMut.mutate({ id: s.id, data: { maxConcurrentClasses: v } });
                      }}
                    />
                    <span className="ml-1 text-[10px] text-[#555F68]">class(es)</span>
                  </span>
                  <span className="flex items-center gap-1">
                    {s.color && <span className="h-4 w-4 rounded-sm border border-[#D9D9D9]" style={{ background: s.color }} />}
                  </span>
                  <button className="p-1 rounded hover:bg-red-50 text-red-500" title="Delete" type="button"
                    onClick={() => { if (confirm(`Delete "${s.name}"?`)) mutations.deleteSubject.mutate(s.id, { onSuccess: () => showToast({ title: "Deleted", variant: "success" }) }); }}>
                    <Trash2 size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
