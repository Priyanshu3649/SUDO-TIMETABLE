import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Check, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import {
  HoldToConfirmButton,
  MagneticButton,
  ProgressButton,
  SkeletonHandoff,
  TabPillGroup,
} from "@/components/ui/micro-interactions";
import { CardListSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { useAuth } from "@/features/auth/auth-context";
import { apiRequest } from "@/lib/api";
import { useScheduleResources } from "@/features/schedules/schedule-hooks";
import { useSchool } from "@/features/schools/school-context";

interface Leave {
  id: string;
  teacherId: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
  reviewNotes?: string | null;
  teacher?: { id?: string; fullName: string; employeeCode: string; department?: string | null };
}

const LEAVE_TYPES = ["CasualLeave", "SickLeave", "EarnedLeave", "MaternityLeave", "EmergencyLeave", "Other"];
const STATUS_COLORS: Record<string, string> = {
  Pending: "bg-yellow-100 text-yellow-800 border-yellow-300",
  Approved: "bg-green-100 text-green-800 border-green-300",
  Rejected: "bg-red-100 text-red-800 border-red-300",
};

export const TeacherLeavesPage = () => {
  const { activeSchoolId } = useSchool();
  const { user, viewRole } = useAuth();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const resources = useScheduleResources();
  const teachers = resources.teachers.data ?? [];
  const effectiveRole = viewRole ?? user?.role;
  const isTeacher = effectiveRole === "Teacher" || effectiveRole === "PersonalTeacher";
  const myTeacher = isTeacher ? (teachers.length === 1 ? teachers[0] : teachers.find((t) => t.user?.id === user?.id)) : undefined;

  const [creating, setCreating] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [form, setForm] = useState({ teacherId: "", leaveType: "CasualLeave", fromDate: "", toDate: "", reason: "" });

  useEffect(() => {
    if (isTeacher && myTeacher?.id && form.teacherId !== myTeacher.id) {
      setForm((p) => ({ ...p, teacherId: myTeacher.id }));
    }
  }, [isTeacher, myTeacher?.id, form.teacherId]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["teacher-leaves", activeSchoolId, filterStatus],
    enabled: Boolean(activeSchoolId),
    queryFn: () =>
      apiRequest<Leave[]>(
        `/api/teacher-leaves${filterStatus !== "all" ? `?status=${encodeURIComponent(filterStatus)}` : ""}`,
      ),
  });

  const create = useMutation({
    mutationFn: (p: typeof form) =>
      apiRequest<Leave>("/api/teacher-leaves", {
        method: "POST",
        body: JSON.stringify({
          ...p,
          teacherId: isTeacher ? (myTeacher?.id || undefined) : p.teacherId,
        }),
      }),
    onSuccess: () => {
      showToast({ title: "Leave request submitted", variant: "success" });
      setCreating(false);
      setForm({
        teacherId: isTeacher && myTeacher?.id ? myTeacher.id : "",
        leaveType: "CasualLeave",
        fromDate: "",
        toDate: "",
        reason: "",
      });
      void qc.invalidateQueries({ queryKey: ["teacher-leaves"] });
    },
    onError: (err: Error) => {
      showToast({ title: "Failed to submit leave request", description: err.message, variant: "error" });
    },
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "Approved" | "Rejected" }) =>
      apiRequest<Leave>(`/api/teacher-leaves/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ["teacher-leaves"] });
      const previous = qc.getQueriesData<Leave[]>({ queryKey: ["teacher-leaves"] });
      qc.setQueriesData<Leave[]>({ queryKey: ["teacher-leaves"] }, (old) =>
        Array.isArray(old) ? old.map((item) => (item.id === id ? { ...item, status } : item)) : old,
      );
      return { previous };
    },
    onSuccess: (_data, vars) => {
      showToast({ title: `Leave request ${vars.status.toLowerCase()}`, variant: "success" });
    },
    onError: (err: Error, _vars, context) => {
      if (context?.previous) {
        for (const [key, val] of context.previous) qc.setQueryData(key, val);
      }
      showToast({ title: "Failed to update status", description: err.message, variant: "error" });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["teacher-leaves"] });
    },
  });

  const cancelLeave = useMutation({
    mutationFn: (id: string) => apiRequest<{ deleted: boolean }>(`/api/teacher-leaves/${id}`, { method: "DELETE" }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ["teacher-leaves"] });
      const previous = qc.getQueriesData<Leave[]>({ queryKey: ["teacher-leaves"] });
      qc.setQueriesData<Leave[]>({ queryKey: ["teacher-leaves"] }, (old) =>
        Array.isArray(old) ? old.filter((item) => item.id !== id) : old,
      );
      return { previous };
    },
    onSuccess: () => {
      showToast({ title: "Leave request cancelled", variant: "success" });
    },
    onError: (err: Error, _id, context) => {
      if (context?.previous) {
        for (const [key, val] of context.previous) qc.setQueryData(key, val);
      }
      showToast({ title: "Failed to cancel leave request", description: err.message, variant: "error" });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["teacher-leaves"] });
    },
  });

  const all = data ?? [];

  if (!activeSchoolId) return <div className="p-6 text-sm text-[#555F68]">Select a school.</div>;

  const navItems = isTeacher
    ? [
        { label: "Dashboard", href: "/dashboard" },
        { label: "Leave Requests", href: "/teacher-leaves", active: true },
        { label: "My Requests", href: "/requests" },
      ]
    : [
        { label: "Dashboard", href: "/dashboard" },
        { label: "Absences", href: "/absences" },
        { label: "Leave Requests", href: "/teacher-leaves", active: true },
        { label: "Teachers", href: "/teachers" },
      ];

  return (
    <YatraSathiShell
      appName="Leave Management"
      navItems={navItems}
      toolbarActions={
        <MagneticButton
          className="flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]"
          onClick={() => setCreating(true)}
          type="button"
        >
          <Plus size={13} />
          New Leave Request
        </MagneticButton>
      }
      rightPanel={
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#2454D7] uppercase">Filter</p>
          <TabPillGroup
            layoutId="leave-filter-pill"
            vertical
            value={filterStatus}
            onChange={setFilterStatus}
            tabs={[
              { value: "all", label: "All" },
              { value: "Pending", label: "Pending" },
              { value: "Approved", label: "Approved" },
              { value: "Rejected", label: "Rejected" },
            ]}
          />
        </div>
      }
      footerText={`Leave Requests: ${all.length}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">
            {isTeacher ? "My Leave Requests" : "Teacher Leave Management"}
          </h2>
        </div>

        {creating && (
          <form
            className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!isTeacher && !form.teacherId) {
                showToast({ title: "Please select a teacher", variant: "error" });
                return;
              }
              if (form.fromDate && form.toDate && form.fromDate > form.toDate) {
                showToast({ title: "Invalid dates", description: "To Date must be on or after From Date.", variant: "error" });
                return;
              }
              create.mutate(form);
            }}
          >
            <p className="text-xs font-semibold text-[#2454D7] uppercase">New Leave Request</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Teacher *</label>
                {isTeacher ? (
                  <input
                    className="w-full border border-[#B8C4CC] bg-[#E5E7EB] px-2 py-1 text-sm text-[#555F68]"
                    disabled
                    readOnly
                    type="text"
                    value={myTeacher?.fullName ?? user?.name ?? user?.email ?? "Current Teacher"}
                  />
                ) : (
                  <TypeaheadSelect
                    className="w-full"
                    placeholder="Select…"
                    required
                    value={form.teacherId}
                    onChange={(e) => setForm((p) => ({ ...p, teacherId: e.target.value }))}
                  >
                    <option value="">Select…</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName}
                      </option>
                    ))}
                  </TypeaheadSelect>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Leave Type</label>
                <TypeaheadSelect
                  className="w-full"
                  value={form.leaveType}
                  onChange={(e) => setForm((p) => ({ ...p, leaveType: e.target.value }))}
                >
                  {LEAVE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </TypeaheadSelect>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">From Date *</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                  required
                  type="date"
                  value={form.fromDate}
                  onChange={(e) => setForm((p) => ({ ...p, fromDate: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">To Date *</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                  required
                  type="date"
                  value={form.toDate}
                  onChange={(e) => setForm((p) => ({ ...p, toDate: e.target.value }))}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#555F68] mb-0.5">Reason *</label>
                <input
                  className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm"
                  required
                  value={form.reason}
                  onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <ProgressButton
                isPending={create.isPending}
                isSuccess={create.isSuccess}
                idleLabel="Submit"
                pendingLabel="Submitting…"
                successLabel="Submitted"
              />
              <button
                className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]"
                onClick={() => setCreating(false)}
                type="button"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {error ? (
          <ErrorState
            title="Failed to load leave requests"
            description={error instanceof Error ? error.message : "Something went wrong while fetching leave requests."}
            onRetry={() => void refetch()}
          />
        ) : (
          <SkeletonHandoff isLoading={isLoading} skeleton={<CardListSkeleton rows={4} />}>
            {all.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title={filterStatus === "all" ? "No leave requests yet" : `No ${filterStatus.toLowerCase()} leave requests`}
                description={
                  filterStatus === "all"
                    ? "Submit a new leave request to notify the school administration and track approval status."
                    : "Try switching the status filter on the right panel or submit a new leave request."
                }
                action={
                  <button
                    className="inline-flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1.5 text-xs font-medium hover:bg-[#1a3fa0]"
                    onClick={() => setCreating(true)}
                    type="button"
                  >
                    <Plus size={13} />
                    New Leave Request
                  </button>
                }
              />
            ) : (
              <AnimatePresence initial={false}>
                {all.map((r) => (
                  <motion.div
                    key={r.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -12 }}
                    transition={{ duration: 0.16 }}
                    className="mb-2 flex items-center gap-3 border border-[#B8C4CC] bg-white px-3 py-2 last:mb-0"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{r.teacher?.fullName ?? r.teacherId}</p>
                      <p className="text-xs text-[#555F68]">
                        {r.leaveType} · {r.fromDate} to {r.toDate} · {r.reason}
                      </p>
                    </div>
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${STATUS_COLORS[r.status] ?? ""}`}>
                      {r.status}
                    </span>
                    {!isTeacher && r.status === "Pending" && (
                      <>
                        <button
                          className="p-1 rounded bg-green-100 text-green-700 hover:bg-green-200 disabled:opacity-50"
                          disabled={updateStatus.isPending}
                          title="Approve"
                          type="button"
                          onClick={() => updateStatus.mutate({ id: r.id, status: "Approved" })}
                        >
                          <Check size={12} />
                        </button>
                        <button
                          className="p-1 rounded bg-red-100 text-red-700 hover:bg-red-200 disabled:opacity-50"
                          disabled={updateStatus.isPending}
                          title="Reject"
                          type="button"
                          onClick={() => updateStatus.mutate({ id: r.id, status: "Rejected" })}
                        >
                          <X size={12} />
                        </button>
                      </>
                    )}
                    {isTeacher && r.status === "Pending" && (
                      <HoldToConfirmButton
                        className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[10px] font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
                        disabled={cancelLeave.isPending}
                        title="Hold to cancel request"
                        onConfirm={() => cancelLeave.mutate(r.id)}
                      >
                        <Trash2 size={11} />
                        Hold to cancel
                      </HoldToConfirmButton>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            )}
          </SkeletonHandoff>
        )}
      </div>
    </YatraSathiShell>
  );
};
