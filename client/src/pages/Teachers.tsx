import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Edit, Plus, Trash2, X } from "lucide-react";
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

  // Switch / Replace Teacher modal state
  const [switchOpen, setSwitchOpen] = useState(false);
  const [switchMode, setSwitchMode] = useState<"replace" | "swap">("replace");
  const [fromTeacherId, setFromTeacherId] = useState("");
  const [toTeacherId, setToTeacherId] = useState("");
  const [useNewTeacher, setUseNewTeacher] = useState(false);
  const [deactivateDeparting, setDeactivateDeparting] = useState(true);
  const [newRep, setNewRep] = useState<FormState>(EMPTY);

  const replaceMutation = useMutation({
    mutationFn: () =>
      apiRequest<{
        fromTeacher: { fullName: string };
        toTeacher: { fullName: string };
        schedulesUpdated: number;
        assignmentsUpdated: number;
        classesUpdated: number;
      }>("/api/teachers/replace", {
        method: "POST",
        body: JSON.stringify({
          mode: switchMode,
          fromTeacherId,
          ...(useNewTeacher && switchMode === "replace"
            ? {
                newTeacher: {
                  fullName: newRep.fullName.trim(),
                  employeeCode: newRep.employeeCode.trim().toUpperCase(),
                  department: newRep.department.trim(),
                  email: newRep.email.trim() || undefined,
                  phone: newRep.phone.trim() || undefined,
                },
              }
            : { toTeacherId }),
          deactivateDeparting: switchMode === "replace" ? deactivateDeparting : false,
        }),
      }),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["teachers-directory"] });
      void queryClient.invalidateQueries({ queryKey: ["schedules"] });
      void queryClient.invalidateQueries({ queryKey: ["interactive-schedules"] });
      void queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      void queryClient.invalidateQueries({ queryKey: ["classes-list"] });
      showToast({
        title: `${switchMode === "swap" ? "Swapped" : "Replaced"} ${res.fromTeacher.fullName} ↔ ${res.toTeacher.fullName}`,
        description: `Updated ${res.schedulesUpdated} timetable lectures, ${res.assignmentsUpdated} subject mappings, ${res.classesUpdated} class teacher roles.`,
        variant: "success",
      });
      setSwitchOpen(false);
      setNewRep(EMPTY);
    },
    onError: (err) =>
      showToast({ title: "Teacher switch failed", description: String(err), variant: "error" }),
  });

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
        <div className="flex flex-wrap gap-2">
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
          <button
            className="flex items-center gap-1.5 border border-[#2454D7] bg-white text-[#2454D7] px-3 py-1 text-xs font-medium hover:bg-[#EAF4F6]"
            onClick={() => {
              setFromTeacherId(teachers[0]?.id ?? "");
              setToTeacherId(teachers[1]?.id ?? "");
              setSwitchOpen(true);
            }}
            type="button"
          >
            <ArrowLeftRight size={13} /> Switch / Replace Teacher
          </button>
        </div>
      }
      footerText={`Teachers: ${teachers.length} records | 3 Separate Identifiers: System Code (auto) · Alpha Code · Staff ID (manual)`}
    >
      <div className="space-y-3">
        {(creating || editId) && (
          <form onSubmit={handleSave} className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-3 text-xs">
            <div className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
              {editId ? "Edit Teacher" : "Add New Teacher"}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">
                  System Code
                </label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-[#E5E7EB] px-2 text-xs font-mono"
                  value={editId ? editNumericCode ?? "—" : "Auto-generated (3-digit)"}
                  disabled
                  readOnly
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">
                  Alpha Code
                </label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs font-mono uppercase focus:outline-none focus:border-[#2454D7]"
                  maxLength={3}
                  placeholder="e.g. PHY (3 letters)"
                  value={form.alphaCode}
                  onChange={(e) => setForm((p) => ({ ...p, alphaCode: e.target.value.toUpperCase() }))}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">
                  Staff / Emp ID *
                </label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs font-mono uppercase focus:outline-none focus:border-[#2454D7]"
                  maxLength={6}
                  placeholder="e.g. EMP01 (max 6 chars)"
                  value={form.employeeCode}
                  onChange={(e) => setForm((p) => ({ ...p, employeeCode: e.target.value.toUpperCase() }))}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">Full Name *</label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">Department *</label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">Email</label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7] disabled:bg-[#E5E7EB]"
                  type="email"
                  disabled={Boolean(editId)}
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">Phone</label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-36 shrink-0 text-right font-medium text-[#555F68]">WhatsApp Number</label>
                <input
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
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
                      onClick={() => {
                        setFromTeacherId(t.id);
                        setToTeacherId(teachers.find((x) => x.id !== t.id)?.id ?? "");
                        setSwitchOpen(true);
                      }}
                      className="rounded p-1 text-teal-700 hover:bg-teal-50"
                      title="Replace / Switch Teacher Everywhere"
                    >
                      <ArrowLeftRight size={12} />
                    </button>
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

      {switchOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-lg border border-[#B8C4CC] bg-[#F8F7C9] shadow-xl text-xs">
            <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2 font-semibold text-white">
              <span className="flex items-center gap-1.5">
                <ArrowLeftRight size={14} /> Switch / Replace Teacher Everywhere
              </span>
              <button type="button" onClick={() => setSwitchOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3 p-3">
              <p className="text-[11px] text-[#374151]">
                Replaces or swaps a teacher across all timetable schedules, class–subject mappings, class teacher assignments, duties, and requests in one atomic update.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSwitchMode("replace")}
                  className={`flex-1 border px-2 py-1 font-semibold ${switchMode === "replace" ? "border-[#2454D7] bg-[#2454D7] text-white" : "border-[#B8C4CC] bg-white"}`}
                >
                  Replace Departing Teacher
                </button>
                <button
                  type="button"
                  onClick={() => { setSwitchMode("swap"); setUseNewTeacher(false); }}
                  className={`flex-1 border px-2 py-1 font-semibold ${switchMode === "swap" ? "border-[#2454D7] bg-[#2454D7] text-white" : "border-[#B8C4CC] bg-white"}`}
                >
                  Swap Two Teachers
                </button>
              </div>

              <div>
                <label className="block font-medium text-[#555F68] mb-0.5">
                  {switchMode === "swap" ? "Teacher A *" : "Departing Teacher *"}
                </label>
                <select
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1.5"
                  value={fromTeacherId}
                  onChange={(e) => setFromTeacherId(e.target.value)}
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} ({t.employeeCode} · {t.department})
                    </option>
                  ))}
                </select>
              </div>

              {switchMode === "replace" && (
                <label className="flex items-center gap-2 font-medium text-[#111827]">
                  <input
                    type="checkbox"
                    checked={useNewTeacher}
                    onChange={(e) => setUseNewTeacher(e.target.checked)}
                  />
                  Appoint a brand-new replacement teacher
                </label>
              )}

              {!useNewTeacher ? (
                <div>
                  <label className="block font-medium text-[#555F68] mb-0.5">
                    {switchMode === "swap" ? "Teacher B *" : "Replacement Teacher *"}
                  </label>
                  <select
                    className="w-full border border-[#B8C4CC] bg-white px-2 py-1.5"
                    value={toTeacherId}
                    onChange={(e) => setToTeacherId(e.target.value)}
                  >
                    {teachers
                      .filter((t) => t.id !== fromTeacherId)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.fullName} ({t.employeeCode} · {t.department})
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 border border-[#B8C4CC] bg-white p-2">
                  <input
                    className="border border-[#B8C4CC] px-2 py-1"
                    placeholder="Full Name *"
                    value={newRep.fullName}
                    onChange={(e) => setNewRep((p) => ({ ...p, fullName: e.target.value }))}
                  />
                  <input
                    className="border border-[#B8C4CC] px-2 py-1 font-mono uppercase"
                    maxLength={6}
                    placeholder="Staff ID * (e.g. EMP99)"
                    value={newRep.employeeCode}
                    onChange={(e) => setNewRep((p) => ({ ...p, employeeCode: e.target.value.toUpperCase() }))}
                  />
                  <input
                    className="border border-[#B8C4CC] px-2 py-1"
                    placeholder="Department *"
                    value={newRep.department}
                    onChange={(e) => setNewRep((p) => ({ ...p, department: e.target.value }))}
                  />
                  <input
                    className="border border-[#B8C4CC] px-2 py-1"
                    placeholder="Email (optional)"
                    value={newRep.email}
                    onChange={(e) => setNewRep((p) => ({ ...p, email: e.target.value }))}
                  />
                </div>
              )}

              {switchMode === "replace" && (
                <label className="flex items-center gap-2 text-[#555F68]">
                  <input
                    type="checkbox"
                    checked={deactivateDeparting}
                    onChange={(e) => setDeactivateDeparting(e.target.checked)}
                  />
                  Deactivate departing teacher&apos;s login account
                </label>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSwitchOpen(false)}
                  className="border border-[#B8C4CC] bg-white px-3 py-1.5 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={replaceMutation.isPending || !fromTeacherId || (!useNewTeacher && !toTeacherId)}
                  onClick={() => replaceMutation.mutate()}
                  className="bg-[#2454D7] px-3 py-1.5 font-semibold text-white disabled:opacity-50"
                >
                  {replaceMutation.isPending ? "Updating..." : switchMode === "swap" ? "Swap Everywhere" : "Replace Everywhere"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </YatraSathiShell>
  );
};
