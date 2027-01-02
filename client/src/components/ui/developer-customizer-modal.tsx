import { useQuery } from "@tanstack/react-query";
import { Palette, RotateCcw, Sliders, Sparkles, X } from "lucide-react";

import { useToast } from "@/components/ui/toast";
import { useDeveloperMode, type FontSizePreset } from "@/features/preferences/developer-mode-context";
import { useSchool } from "@/features/schools/school-context";
import { apiRequest } from "@/lib/api";

interface SubjectItem {
  id: string;
  name: string;
  shortCode: string;
  color?: string | null;
}

export function DeveloperCustomizerModal() {
  const {
    canUseDeveloperView,
    customizerOpen,
    setCustomizerOpen,
    state,
    setSidebarWidth,
    setRightPanelWidth,
    setFieldSize,
    setFontSize,
    setCellPadding,
    setAccentColor,
    setCustomSubjectColor,
    resetLayout,
  } = useDeveloperMode();
  const { activeSchoolId } = useSchool();
  const { showToast } = useToast();

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-list", activeSchoolId],
    enabled: customizerOpen && Boolean(activeSchoolId),
    queryFn: () => apiRequest<SubjectItem[]>("/api/subjects"),
  });

  if (!canUseDeveloperView || !customizerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={() => setCustomizerOpen(false)}
    >
      <div
        className="w-full max-w-2xl border border-[#B8C4CC] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-[#26394B] px-3 py-2 text-xs font-semibold text-white">
          <span className="flex items-center gap-2">
            <Sliders size={14} />
            My Workspace &amp; Layout Customizer (Personal Login Only)
          </span>
          <button
            type="button"
            onClick={() => setCustomizerOpen(false)}
            className="rounded p-0.5 hover:bg-white/20"
          >
            <X size={14} />
          </button>
        </div>

        <div className="max-h-[75vh] overflow-y-auto space-y-4 p-4 text-xs">
          <div className="flex items-center gap-2 border border-blue-200 bg-[#EAF4F6] px-3 py-2 text-[11px] text-[#26394B]">
            <Sparkles size={14} className="shrink-0 text-[#2454D7]" />
            <span>
              These customizations apply <strong>only to your own login</strong>. You can also ask the{" "}
              <strong>AI Assistant</strong> (e.g. &quot;Make my fields large and set Mathematics to green&quot;)!
            </span>
          </div>

          {/* Section & Field Sizing */}
          <div className="border border-[#D9D9D9] bg-[#EAF4F6]/60 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#26394B] uppercase text-[10px] tracking-wider">
                Section Sizes, Fields &amp; Typography
              </span>
              <button
                type="button"
                onClick={() => {
                  resetLayout();
                  showToast({ title: "Your personal layout was reset to defaults", variant: "success" });
                }}
                className="inline-flex items-center gap-1 rounded border border-[#B8C4CC] bg-white px-2 py-0.5 text-[11px] hover:bg-[#D9D9D9]"
              >
                <RotateCcw size={11} />
                Reset Defaults
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="flex items-center gap-2">
                <label className="w-32 shrink-0 text-[#555F68]">Left Sidebar ({state.sidebarWidth}px)</label>
                <input
                  type="range"
                  min={140}
                  max={420}
                  value={state.sidebarWidth}
                  onChange={(e) => setSidebarWidth(Number(e.target.value))}
                  className="flex-1"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-32 shrink-0 text-[#555F68]">Right Panel ({state.rightPanelWidth}px)</label>
                <input
                  type="range"
                  min={180}
                  max={460}
                  value={state.rightPanelWidth}
                  onChange={(e) => setRightPanelWidth(Number(e.target.value))}
                  className="flex-1"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-32 shrink-0 text-[#555F68]">Field Size</label>
                <select
                  value={state.fieldSize}
                  onChange={(e) => setFieldSize(e.target.value as "compact" | "normal" | "large")}
                  className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs"
                >
                  <option value="compact">Compact (28px)</option>
                  <option value="normal">Normal (32px)</option>
                  <option value="large">Large (40px)</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="w-32 shrink-0 text-[#555F68]">Text Size</label>
                <select
                  value={state.fontSize}
                  onChange={(e) => setFontSize(e.target.value as FontSizePreset)}
                  className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs"
                >
                  <option value="xs">Extra Small (81%)</option>
                  <option value="sm">Small (91%)</option>
                  <option value="md">Medium — Default (100%)</option>
                  <option value="lg">Large (112%)</option>
                  <option value="xl">Extra Large (125%)</option>
                  <option value="2xl">Huge (138%)</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="w-32 shrink-0 text-[#555F68]">Grid Cell Padding</label>
                <select
                  value={state.cellPadding}
                  onChange={(e) => setCellPadding(e.target.value as "compact" | "normal" | "spacious")}
                  className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs"
                >
                  <option value="compact">Compact</option>
                  <option value="normal">Normal</option>
                  <option value="spacious">Spacious</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="w-32 shrink-0 text-[#555F68]">Accent Color</label>
                <input
                  type="color"
                  value={state.accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-8 w-12 cursor-pointer border border-[#B8C4CC] bg-white p-0.5"
                />
                <span className="font-mono text-[10px] text-[#555F68]">{state.accentColor}</span>
              </div>
            </div>
          </div>

          {/* Personal Subject Color Customizer */}
          <div className="border border-[#D9D9D9] bg-white p-3 space-y-2">
            <div className="flex items-center gap-1.5">
              <Palette size={13} className="text-[#2454D7]" />
              <span className="font-semibold text-[#26394B] uppercase text-[10px] tracking-wider">
                My Subject Colors ({subjects.length})
              </span>
            </div>
            {subjects.length === 0 ? (
              <p className="text-[#555F68]">Select a school to customize subject colors.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                {subjects.map((sub) => {
                  const color = state.customSubjectColors[sub.id] ?? sub.color ?? "#2563EB";
                  return (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-2 border border-[#D9D9D9] px-2 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#111827]">{sub.name}</div>
                        <div className="font-mono text-[10px] text-[#555F68]">{sub.shortCode}</div>
                      </div>
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => setCustomSubjectColor(sub.id, e.target.value)}
                        className="h-6 w-8 shrink-0 cursor-pointer border border-[#B8C4CC] bg-white p-0.5"
                        title={`Change color for ${sub.name} in your login`}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
