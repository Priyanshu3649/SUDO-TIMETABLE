import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { YatraSathiShell } from "../components/layout/YatraSathiShell";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "../lib/api";

interface RbacOverride {
  userId: string;
  module: string;
  actions: Record<string, boolean>;
}

const MODULES = ["timetable", "teachers", "classes", "subjects", "rooms", "substitutions", "reports", "departments"];
const ACTIONS = ["view", "create", "edit", "delete", "approve", "publish", "export"] as const;

type Decision = "inherit" | "allow" | "deny";

const toDecision = (value: boolean | undefined): Decision =>
  value === true ? "allow" : value === false ? "deny" : "inherit";

export function RbacMatrixPage() {
  const [userId, setUserId] = useState("");
  const [selectedModule, setSelectedModule] = useState("timetable");
  const [actions, setActions] = useState<Record<string, Decision>>({
    view: "inherit",
    create: "inherit",
    edit: "inherit",
    delete: "inherit",
    approve: "inherit",
    publish: "inherit",
    export: "inherit",
  });
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, refetch } = useQuery({
    queryKey: ["rbac-overrides"],
    queryFn: () => apiRequest<{ data: RbacOverride[] }>("/api/rbac/overrides"),
  });

  // Load any saved override for the selected user/module into the tri-state grid.
  useEffect(() => {
    const existing = data?.data?.find(
      (override) => override.userId === userId.trim() && override.module === selectedModule,
    );
    setActions(
      ACTIONS.reduce<Record<string, Decision>>((accumulator, action) => {
        accumulator[action] = toDecision(existing?.actions?.[action]);
        return accumulator;
      }, {}),
    );
  }, [data, selectedModule, userId]);

  const handleSave = async () => {
    if (!userId.trim()) return;
    // Only send explicit Allow/Deny decisions; omitted keys mean Inherit.
    const payloadActions = ACTIONS.reduce<Record<string, boolean>>((accumulator, action) => {
      const decision = actions[action];
      if (decision === "allow") accumulator[action] = true;
      if (decision === "deny") accumulator[action] = false;
      return accumulator;
    }, {});
    await apiRequest("/api/rbac/overrides", {
      method: "PUT",
      body: JSON.stringify({ userId: userId.trim(), module: selectedModule, actions: payloadActions }),
    });
    setStatusMsg("Permission override saved to MySQL.");
    void refetch();
  };

  return (
    <YatraSathiShell
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Admin", href: "/admin" },
        { label: "RBAC Matrix", href: "/rbac", active: true },
        { label: "Reports", href: "/reports" },
      ]}
      footerText="Dynamic RBAC Permission Matrix"
    >
      <div className="space-y-3 text-xs">
        <div className="border border-[#B8C4CC] bg-[#F8F7C9] p-3">
          <div className="mb-2 bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
            Per-User Module Permission Override
          </div>
          <div className="mb-3 flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="User ID (UUID)"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="border border-[#B8C4CC] bg-white px-2 py-1"
            />
            <TypeaheadSelect
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
            >
              {MODULES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </TypeaheadSelect>
            <button
              type="button"
              onClick={handleSave}
              className="border border-[#2454D7] bg-[#2454D7] px-3 py-1 font-semibold text-white"
            >
              Save Override
            </button>
          </div>
          <div className="flex flex-wrap gap-4">
            {ACTIONS.map((act) => (
              <label key={act} className="flex items-center gap-1.5">
                <span className="capitalize">{act}</span>
                <TypeaheadSelect
                  value={actions[act] ?? "inherit"}
                  onChange={(e) =>
                    setActions((previous) => ({ ...previous, [act]: e.target.value as Decision }))
                  }
                >
                  <option value="inherit">Inherit</option>
                  <option value="allow">Allow</option>
                  <option value="deny">Deny</option>
                </TypeaheadSelect>
              </label>
            ))}
          </div>
          {statusMsg && <p className="mt-2 text-green-700">{statusMsg}</p>}
        </div>

        <div className="border border-[#B8C4CC] bg-white p-3">
          <div className="mb-2 font-semibold">Saved Overrides ({data?.data?.length ?? 0})</div>
          <pre className="overflow-x-auto text-[11px]">{JSON.stringify(data?.data ?? [], null, 2)}</pre>
        </div>
      </div>
    </YatraSathiShell>
  );
}
