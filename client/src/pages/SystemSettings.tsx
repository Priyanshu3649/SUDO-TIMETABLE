import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, Flag, RefreshCw, SlidersHorizontal } from "lucide-react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { ErrorState } from "@/components/ui/empty-state";
import { SkeletonHandoff, SquashToggle } from "@/components/ui/micro-interactions";
import { CardListSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface FeatureFlags {
  aiAssistant: boolean;
  voiceAssistant: boolean;
  twoFactorAuth: boolean;
  setupReadiness: boolean;
  commandPalette: boolean;
}

interface HealthResponse {
  status: string;
  environment: string;
  uptime: number;
  recentErrorCount?: number;
  latency?: { count: number; p50Ms: number; p95Ms: number; p99Ms: number };
}

const FLAG_META: Array<{ key: keyof FeatureFlags; label: string; description: string }> = [
  { key: "aiAssistant", label: "AI Assistant", description: "Enable Gemini/Groq database-grounded chat assistant." },
  { key: "voiceAssistant", label: "Voice Assistant", description: "Enable floating real-time voice command widget." },
  { key: "twoFactorAuth", label: "Two-Factor Login (2FA)", description: "Allow Email/WhatsApp OTP and TOTP authenticator login." },
  { key: "setupReadiness", label: "Setup Readiness Strip", description: "Show school configuration progress on the Dashboard." },
  { key: "commandPalette", label: "Command Palette (⌘K)", description: "Enable keyboard-first quick-jump navigation." },
];

export const SystemSettingsPage = () => {
  const qc = useQueryClient();
  const { showToast } = useToast();

  const flagsQuery = useQuery({
    queryKey: ["feature-flags"],
    queryFn: () => apiRequest<FeatureFlags>("/api/settings/feature-flags"),
  });

  const healthQuery = useQuery({
    queryKey: ["system-health"],
    queryFn: () => apiRequest<HealthResponse>("/health"),
  });

  const toggleFlag = useMutation({
    mutationFn: (patch: Partial<FeatureFlags>) =>
      apiRequest<FeatureFlags>("/api/settings/feature-flags", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ["feature-flags"] });
      const prev = qc.getQueryData<FeatureFlags>(["feature-flags"]);
      if (prev) qc.setQueryData<FeatureFlags>(["feature-flags"], { ...prev, ...patch });
      return { prev };
    },
    onSuccess: () => {
      showToast({ title: "Feature flag updated", variant: "success" });
    },
    onError: (err: Error, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(["feature-flags"], ctx.prev);
      showToast({ title: "Failed to update flag", description: err.message, variant: "error" });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["feature-flags"] });
    },
  });

  const flags = flagsQuery.data;
  const health = healthQuery.data;

  return (
    <YatraSathiShell
      appName="System Settings"
      toolbarActions={
        <button
          type="button"
          onClick={() => {
            void flagsQuery.refetch();
            void healthQuery.refetch();
          }}
          className="inline-flex items-center gap-1.5 border border-[#B8C4CC] bg-white px-3 py-1 text-xs font-medium hover:bg-[#EAF4F6]"
        >
          <RefreshCw size={12} />
          Refresh Status
        </button>
      }
      footerText={
        health
          ? `Runtime: ${health.environment} · P95 Latency: ${health.latency?.p95Ms ?? 0}ms · 5xx Errors: ${health.recentErrorCount ?? 0}`
          : "System Settings"
      }
    >
      <div className="space-y-4">
        <div className="bg-[#2454D7] px-3 py-1.5 flex items-center gap-2">
          <SlidersHorizontal size={13} className="text-white" />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">
            Runtime Feature Flags (No Redeploy Required)
          </h2>
        </div>

        {flagsQuery.error ? (
          <ErrorState
            title="Failed to load feature flags"
            description={flagsQuery.error instanceof Error ? flagsQuery.error.message : "Unknown error"}
            onRetry={() => void flagsQuery.refetch()}
          />
        ) : (
          <SkeletonHandoff isLoading={flagsQuery.isLoading} skeleton={<CardListSkeleton rows={5} />}>
            <div className="border border-[#B8C4CC] bg-white divide-y divide-[#E5E7EB]">
              {FLAG_META.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-[#111827]">
                      <Flag size={13} className="text-[#2454D7] shrink-0" />
                      {item.label}
                    </p>
                    <p className="text-xs text-[#555F68]">{item.description}</p>
                  </div>
                  <SquashToggle
                    checked={Boolean(flags?.[item.key])}
                    disabled={toggleFlag.isPending || !flags}
                    onChange={(next) => toggleFlag.mutate({ [item.key]: next })}
                  />
                </div>
              ))}
            </div>
          </SkeletonHandoff>
        )}

        <div className="bg-[#2454D7] px-3 py-1.5 flex items-center gap-2">
          <Activity size={13} className="text-white" />
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">
            Runtime Health &amp; Latency Metrics
          </h2>
        </div>

        <SkeletonHandoff isLoading={healthQuery.isLoading} skeleton={<CardListSkeleton rows={2} />}>
          {health ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="border border-[#B8C4CC] bg-white p-3">
                <p className="text-xs text-[#555F68]">API Status</p>
                <p className="text-base font-bold text-green-700 uppercase">{health.status}</p>
              </div>
              <div className="border border-[#B8C4CC] bg-white p-3">
                <p className="text-xs text-[#555F68]">P95 Latency</p>
                <p className="text-base font-bold tabular-nums">{health.latency?.p95Ms ?? 0} ms</p>
              </div>
              <div className="border border-[#B8C4CC] bg-white p-3">
                <p className="text-xs text-[#555F68]">Uptime</p>
                <p className="text-base font-bold tabular-nums">{Math.floor(health.uptime / 60)} min</p>
              </div>
              <div className="border border-[#B8C4CC] bg-white p-3">
                <p className="text-xs text-[#555F68]">Tracked 5xx Errors</p>
                <p className="text-base font-bold tabular-nums">{health.recentErrorCount ?? 0}</p>
              </div>
            </div>
          ) : null}
        </SkeletonHandoff>
      </div>
    </YatraSathiShell>
  );
};
