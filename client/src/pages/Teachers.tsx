import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { DataGrid } from "@/components/data-grid/DataGrid";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface TeacherRecord {
  id: string;
  fullName: string;
  employeeCode: string; // Manual school-assigned Staff ID (max 6 alphanumeric)
  department: string;
  phone?: string | null;
  whatsappNumber?: string | null;
  numericCode?: string | null; // Auto-generated 3-digit system code
  alphaCode?: string | null; // Separate 3-char alphabetic code
  user?: { email?: string | null } | null;
}

type FormState = {
  fullName: string;
  employeeCode: string;
  department: string;
  phone: string;
  whatsappNumber: string;
  alphaCode: string;
  email: string;
};

const EMPTY: FormState = {
  fullName: "",
  employeeCode: "",
  department: "",
  phone: "",
  whatsappNumber: "",
  alphaCode: "",
  email: "",
};

export const TeachersPage = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { data } = useQuery({
    queryKey: ["teachers-directory"],
    queryFn: () => apiRequest<TeacherRecord[]>("/api/teachers"),
  });
  const teachers = Array.isArray(data) ? data : [];

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editId, setEditId] = useState<string | null>(null);
  const [editNumericCode, setEditNumericCode] = useState<string | null>(null);

  const createTeacher = useMutation({
    mutationFn: (payload: Record<string, string | undefined>) =>
      apiRequest("/api/teachers", { method: "POST", body: JSON.stringify(payload) }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["teachers-directory"] });
      showToast({ title: "Teacher added (3-digit system code auto-generated)", variant: "success" });
      setCreating(false);
      setForm(EMPTY);
    },
    onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
  });

  const updateTeacher = useMutation({
    mutationFn: ({ id, ...payload }: { id: string } & Record<string, string | undefined>) =>
      apiRequest(`/api/teachers/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["teachers-directory"] });
      showToast({ title: "Teacher updated", variant: "success" });
      setEditId(null);
      setEditNumericCode(null);
      setForm(EMPTY);
    },
    onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
  });

  const deleteTeacher = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/teachers/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["teachers-directory"] });
      showToast({ title: "Teacher deleted", variant: "success" });
    },
    onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName || !form.employeeCode || !form.department) {
      showToast({ title: "Full Name, Staff ID, and Department are required", variant: "warning" });
      return;
    }
    const payload = {
      fullName: form.fullName,
      employeeCode: form.employeeCode.toUpperCase(),
      department: form.department,
      alphaCode: form.alphaCode ? form.alphaCode.toUpperCase() : undefined,
      phone: form.phone || undefined,
      whatsappNumber: form.whatsappNumber || undefined,
      email: form.email || undefined,
    };
    if (editId) {
      updateTeacher.mutate({ id: editId, ...payload });
    } else {
      createTeacher.mutate(payload);
    }
  };

  const openEdit = (t: TeacherRecord) => {
    setForm({
      fullName: t.fullName,
      employeeCode: t.employeeCode,
      department: t.department,
      phone: t.phone ?? "",
      whatsappNumber: t.whatsappNumber ?? "",
      alphaCode: t.alphaCode ?? "",
      email: t.user?.email ?? "",
    });
    setEditId(t.id);
    setEditNumericCode(t.numericCode ?? null);
    setCreating(false);
  };

  return (
    <YatraSathiShell
      appName="Sudo Timetable"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Teachers", href: "/teachers", active: true },
        { label: "Teacher Assignment", href: "/teacher-assignments" },
        { label: "Subject Allocation", href: "/subject-allocations" },
        { label: "Interactive Grid", href: "/timetable-grid" },
      ]}
      toolbarActions={
        <button
          className="flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]"
          onClick={() => {
            setCreating(true);
            setEditId(null);
            setEditNumericCode(null);
            setForm(EMPTY);
          }}
          type="button"
        >
          <Plus size={13} /> New Teacher
        </button>
      }
      footerText={`Teachers: ${teachers.length} records | 3 Separate Identifiers: System Code (auto) · Alpha Code · Staff ID (manual)`}
    >
      <div className="space-y-3">
        {(creating || editId) && (
          <form onSubmit={handleSave} className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2 text-xs">
            <div className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
              {editId ? "Edit Teacher" : "Add New Teacher"}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">
                  System Code (Auto, 3-digit)
                </label>
                <input
                  className="w-full border border-[#B8C4CC] bg-[#E5E7EB] px-2 py-1 font-mono"
                  value={editId ? editNumericCode ?? "—" : "Auto-generated"}
                  disabled
                  readOnly
                />
              </div>
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">
                  Alpha Code (3 letters)
                </label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 font-mono uppercase"
                  maxLength={3}
                  placeholder="e.g. PHY"
                  value={form.alphaCode}
                  onChange={(e) => setForm((p) => ({ ...p, alphaCode: e.target.value.toUpperCase() }))}
                />
              </div>
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">
                  Staff / Employee ID * (Max 6 alphanumeric)
                </label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 font-mono uppercase"
                  maxLength={6}
                  placeholder="e.g. EMP01"
                  value={form.employeeCode}
                  onChange={(e) => setForm((p) => ({ ...p, employeeCode: e.target.value.toUpperCase() }))}
                />
              </div>
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">Full Name *</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                />
              </div>
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">Department *</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                />
              </div>
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">Email</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
                  type="email"
                  disabled={Boolean(editId)}
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">Phone</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">WhatsApp Number</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1"
                  value={form.whatsappNumber}
                  onChange={(e) => setForm((p) => ({ ...p, whatsappNumber: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                className="bg-[#2454D7] text-white px-3 py-1 font-semibold disabled:opacity-50"
                disabled={createTeacher.isPending || updateTeacher.isPending}
                type="submit"
              >
                {createTeacher.isPending || updateTeacher.isPending ? "Saving…" : "Save"}
              </button>
              <button
                className="border border-[#B8C4CC] bg-white px-3 py-1"
                onClick={() => {
                  setCreating(false);
                  setEditId(null);
                  setEditNumericCode(null);
                  setForm(EMPTY);
                }}
                type="button"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <DataGrid
          title="Teacher Directory"
          columns={[
            { key: "numericCode", header: "Sys Code (001)" },
            { key: "alphaCode", header: "Alpha Code" },
            { key: "employeeCode", header: "Staff ID" },
            { key: "fullName", header: "Full Name" },
            { key: "department", header: "Department" },
            { key: "phone", header: "Phone" },
            { key: "whatsappNumber", header: "WhatsApp" },
            { key: "email", header: "Email" },
            {
              key: "actions",
              header: "Actions",
              render: (row) => {
                const t = teachers.find((x) => x.id === row.id);
                if (!t) return null;
                return (
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="rounded p-1 text-[#2454D7] hover:bg-[#C9DFEF]"
                      title="Edit"
                    >
                      <Edit size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete ${t.fullName}?`)) deleteTeacher.mutate(t.id);
                      }}
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                      title="Delete"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              },
            },
          ]}
          rows={teachers.map((t) => ({
            id: t.id,
            numericCode: t.numericCode ?? "—",
            alphaCode: t.alphaCode ?? "—",
            employeeCode: t.employeeCode,
            fullName: t.fullName,
            department: t.department,
            phone: t.phone ?? "—",
            whatsappNumber: t.whatsappNumber ?? "—",
            email: t.user?.email ?? "—",
            actions: "",
          }))}
          onRowClick={(row) => {
            const t = teachers.find((x) => x.id === row.id);
            if (t) openEdit(t);
          }}
        />
      </div>
    </YatraSathiShell>
  );
};
