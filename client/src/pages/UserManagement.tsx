import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { EmptyState, ErrorState } from "@/components/ui/empty-state";
import { HoldToConfirmButton, SkeletonHandoff } from "@/components/ui/micro-interactions";
import { CardListSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-context";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { apiRequest } from "@/lib/api";

interface PlatformUser {
  id: string;
  email: string;
  name?: string | null;
  role: string;
  isActive: boolean;
}

export const UserManagementPage = () => {
  const { user: currentUser } = useAuth();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 200);

  const usersQuery = useQuery({
    queryKey: ["platform-users"],
    queryFn: () => apiRequest<PlatformUser[]>("/api/users?limit=200"),
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest<PlatformUser>(`/api/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isActive }),
      }),
    onMutate: async ({ id, isActive }) => {
      await qc.cancelQueries({ queryKey: ["platform-users"] });
      const prev = qc.getQueryData<PlatformUser[]>(["platform-users"]);
      if (prev) {
        qc.setQueryData<PlatformUser[]>(
          ["platform-users"],
          prev.map((u) => (u.id === id ? { ...u, isActive } : u)),
        );
      }
      return { prev };
    },
    onSuccess: (_data, vars) => {
      showToast({
        title: vars.isActive ? "Account reactivated" : "Account suspended",
        variant: "success",
      });
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["platform-users"], ctx.prev);
      showToast({ title: "Status update failed", description: err.message, variant: "error" });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["platform-users"] });
    },
  });

  const all = usersQuery.data ?? [];
  const filtered = debouncedSearch.trim()
    ? all.filter(
        (u) =>
          u.email.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
          (u.name ?? "").toLowerCase().includes(debouncedSearch.toLowerCase()) ||
          u.role.toLowerCase().includes(debouncedSearch.toLowerCase()),
      )
    : all;

  return (
    <YatraSathiShell
      appName="User Management"
      toolbarActions={
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, or role…"
          className="h-7 w-full sm:w-64 border border-[#B8C4CC] bg-white px-2.5 text-xs focus:border-[#2454D7] focus:outline-none"
        />
      }
      footerText={`Users: ${filtered.length} / ${all.length}`}
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5 flex items-center gap-2">
          <Users size={13} className="text-white" />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">
            Platform User Accounts &amp; Suspension
          </h2>
        </div>

        {usersQuery.error ? (
          <ErrorState
            title="Failed to load user accounts"
            description={usersQuery.error instanceof Error ? usersQuery.error.message : "Unknown error"}
            onRetry={() => void usersQuery.refetch()}
          />
        ) : (
          <SkeletonHandoff isLoading={usersQuery.isLoading} skeleton={<CardListSkeleton rows={6} />}>
            {filtered.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No matching users"
                description="Try clearing or adjusting your search query."
              />
            ) : (
              <div className="border border-[#B8C4CC] bg-white divide-y divide-[#E5E7EB]">
                {filtered.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#111827]">
                          {u.name || u.email}
                        </p>
                        <p className="truncate text-xs text-[#555F68]">
                          {u.email} · {u.role}
                        </p>
                      </div>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          u.isActive
                            ? "border-green-300 bg-green-50 text-green-800"
                            : "border-red-300 bg-red-50 text-red-800"
                        }`}
                      >
                        {u.isActive ? "Active" : "Suspended"}
                      </span>
                      {!isSelf && (
                        u.isActive ? (
                          <HoldToConfirmButton
                            className="rounded border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100"
                            title="Hold to suspend account"
                            onConfirm={() => toggleStatus.mutate({ id: u.id, isActive: false })}
                          >
                            <ShieldAlert size={12} />
                            Hold to Suspend
                          </HoldToConfirmButton>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleStatus.mutate({ id: u.id, isActive: true })}
                            className="inline-flex items-center gap-1 rounded border border-green-300 bg-green-50 px-2.5 py-1 text-[11px] font-medium text-green-800 hover:bg-green-100"
                          >
                            <ShieldCheck size={12} />
                            Reactivate
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </SkeletonHandoff>
        )}
      </div>
    </YatraSathiShell>
  );
};
