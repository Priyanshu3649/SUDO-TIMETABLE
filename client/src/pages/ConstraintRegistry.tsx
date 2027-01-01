import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Sliders } from "lucide-react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface ConstraintRule {
  id: string;
  code: string;
  name: string;
  category: string;
  isHard: boolean;
  isEnabled: boolean;
  weight: number;
  description?: string | null;
}

export function ConstraintRegistryPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ["constraints"],
    queryFn: () => apiRequest<ConstraintRule[]>("/api/constraints"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<ConstraintRule> }) =>
      apiRequest(`/api/constraints/${id}`, {
        method: "PUT",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["constraints"] });
      showToast({ title: "Constraint updated", variant: "success" });
    },
    onError: (e: Error) => showToast({ title: "Update failed", description: e.message, variant: "error" }),
  });

  return (
    <YatraSathiShell footerText={`Constraint Registry | ${rules.filter((r) => r.isEnabled).length}/${rules.length} active`}>
      <div className="border border-[#B8C4CC] bg-white">
        <div className="flex items-center gap-2 bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white">
          <Sliders size={14} />
          <span>Configurable School Constraint Registry</span>
        </div>
        {isLoading ? (
          <div className="p-4 text-xs text-gray-500">Loading constraints...</div>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[#D9D9D9] text-left">
                <th className="border border-[#B8C4CC] px-2 py-1.5">Enabled</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Rule</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Category</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Type</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5 w-32">Weight (1–100)</th>
                <th className="border border-[#B8C4CC] px-2 py-1.5">Description</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-b border-[#D9D9D9]">
                  <td className="border border-[#B8C4CC] px-2 py-1.5 text-center">
                    <input
                      type="checkbox"
                      checked={r.isEnabled}
                      onChange={(e) => updateMutation.mutate({ id: r.id, patch: { isEnabled: e.target.checked } })}
                    />
                  </td>
                  <td className="border border-[#B8C4CC] px-2 py-1.5 font-semibold">{r.name}</td>
                  <td className="border border-[#B8C4CC] px-2 py-1.5">{r.category}</td>
                  <td className="border border-[#B8C4CC] px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => updateMutation.mutate({ id: r.id, patch: { isHard: !r.isHard } })}
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        r.isHard ? "bg-red-100 text-red-800" : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {r.isHard ? "HARD" : "SOFT"}
                    </button>
                  </td>
                  <td className="border border-[#B8C4CC] px-2 py-1.5">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      defaultValue={r.weight}
                      onBlur={(e) => {
                        const w = Number(e.target.value);
                        if (w >= 1 && w <= 100 && w !== r.weight) {
                          updateMutation.mutate({ id: r.id, patch: { weight: w } });
                        }
                      }}
                      className="w-20 border border-[#B8C4CC] px-1.5 py-0.5"
                    />
                  </td>
                  <td className="border border-[#B8C4CC] px-2 py-1.5 text-[#555F68]">{r.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </YatraSathiShell>
  );
}
