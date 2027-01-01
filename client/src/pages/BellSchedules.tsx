import { Clock, Copy, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import {
  useBellSchedules,
  useCreateBellSchedule,
  useDeleteBellSchedule,
  useCloneBellSchedule,
  useAddTimeBlock,
  useDeleteTimeBlock,
  useSyncFromTimeSlots,
} from "@/features/bell-schedules/bell-schedules-hooks";
import type { BellSchedule, BellTimeBlock } from "@/features/bell-schedules/bell-schedules-api";
import { useSchool } from "@/features/schools/school-context";

const BLOCK_TYPE_COLORS: Record<string, string> = {
  Assembly: "bg-purple-100 text-purple-800 border-purple-300",
  ZeroPeriod: "bg-gray-100 text-gray-700 border-gray-300",
  Period: "bg-blue-100 text-blue-800 border-blue-300",
  Break: "bg-yellow-100 text-yellow-800 border-yellow-300",
  Lunch: "bg-orange-100 text-orange-800 border-orange-300",
  Activity: "bg-green-100 text-green-800 border-green-300",
  Games: "bg-teal-100 text-teal-800 border-teal-300",
  Reserved: "bg-red-100 text-red-800 border-red-300",
  Free: "bg-slate-100 text-slate-700 border-slate-300",
  Custom: "bg-indigo-100 text-indigo-800 border-indigo-300",
};

function TimeBlockRow({ block, onDelete }: { block: BellTimeBlock; onDelete: (id: string) => void }) {
  const colorClass = BLOCK_TYPE_COLORS[block.blockType] ?? BLOCK_TYPE_COLORS["Custom"]!;
  return (
    <div className="flex items-center gap-3 border-b border-[#D9D9D9] px-3 py-2 hover:bg-[#EAF4F6]/50">
      <span className="w-8 text-center text-xs font-mono text-[#555F68]">{block.sortOrder + 1}</span>
      <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${colorClass}`}>
        {block.blockType}
      </span>
      <span className="flex-1 text-sm font-medium text-[#111827]">{block.label}</span>
      {block.periodNumber && (
        <span className="text-xs text-[#555F68]">P{block.periodNumber}</span>
      )}
      <span className="font-mono text-xs text-[#555F68]">
        {block.startTime} – {block.endTime}
      </span>
      <span className="text-xs text-[#555F68]">{block.durationMinutes}m</span>
      <button
        className="ml-2 rounded p-1 text-red-500 hover:bg-red-50"
        onClick={() => onDelete(block.id)}
        title="Delete time block"
        type="button"
      >
        <Trash2 size={13} />
      </button>
    </div>
  );
}

function AddTimeBlockForm({
  bellScheduleId,
  onDone,
}: {
  bellScheduleId: string;
  onDone: () => void;
}) {
  const { showToast } = useToast();
  const addBlock = useAddTimeBlock(bellScheduleId);
  const [form, setForm] = useState({
    label: "",
    blockType: "Period",
    startTime: "08:00",
    endTime: "08:45",
    periodNumber: "",
    isBreak: false,
    isSchedulable: true,
    sortOrder: 0,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addBlock.mutate(
      {
        label: form.label,
        blockType: form.blockType,
        startTime: form.startTime,
        endTime: form.endTime,
        periodNumber: form.periodNumber ? parseInt(form.periodNumber) : undefined,
        isBreak: form.isBreak,
        isSchedulable: form.isSchedulable,
        sortOrder: form.sortOrder,
      },
      {
        onSuccess: () => {
          showToast({ title: "Time block added", variant: "success" });
          onDone();
        },
        onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
      },
    );
  };

  return (
    <form className="space-y-3 p-3 bg-[#F8F7C9] border border-[#D9D9D9]" onSubmit={handleSubmit}>
      <p className="text-xs font-semibold text-[#2454D7] uppercase">Add Time Block</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
        <div className="flex items-center gap-2">
          <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">Label *</label>
          <input
            className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
            required
            value={form.label}
            onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">Type</label>
          <TypeaheadSelect
            className="h-8 flex-1"
            value={form.blockType}
            onChange={(e) => setForm((p) => ({ ...p, blockType: e.target.value }))}
          >
            {["Assembly", "ZeroPeriod", "Period", "Break", "Lunch", "Activity", "Games", "Reserved", "Free", "Custom"].map(
              (t) => <option key={t} value={t}>{t}</option>,
            )}
          </TypeaheadSelect>
        </div>
        <div className="flex items-center gap-2">
          <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">Start Time *</label>
          <input
            className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs font-mono focus:outline-none focus:border-[#2454D7]"
            pattern="\d{2}:\d{2}"
            placeholder="HH:MM"
            required
            value={form.startTime}
            onChange={(e) => setForm((p) => ({ ...p, startTime: e.target.value }))}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">End Time *</label>
          <input
            className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs font-mono focus:outline-none focus:border-[#2454D7]"
            pattern="\d{2}:\d{2}"
            placeholder="HH:MM"
            required
            value={form.endTime}
            onChange={(e) => setForm((p) => ({ ...p, endTime: e.target.value }))}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">Period #</label>
          <input
            className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
            placeholder="e.g. 1"
            type="number"
            value={form.periodNumber}
            onChange={(e) => setForm((p) => ({ ...p, periodNumber: e.target.value }))}
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">Sort Order</label>
          <input
            className="h-8 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm((p) => ({ ...p, sortOrder: parseInt(e.target.value) || 0 }))}
          />
        </div>
      </div>
      <div className="flex gap-4 text-xs">
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={form.isBreak} onChange={(e) => setForm((p) => ({ ...p, isBreak: e.target.checked }))} />
          Is Break
        </label>
        <label className="flex items-center gap-1 cursor-pointer">
          <input type="checkbox" checked={form.isSchedulable} onChange={(e) => setForm((p) => ({ ...p, isSchedulable: e.target.checked }))} />
          Schedulable
        </label>
      </div>
      <div className="flex gap-2">
        <button
          className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50"
          disabled={addBlock.isPending}
          type="submit"
        >
          {addBlock.isPending ? "Adding…" : "Add Block"}
        </button>
        <button className="border border-[#B8C4CC] px-3 py-1 text-xs hover:bg-[#D9D9D9]" onClick={onDone} type="button">
          Cancel
        </button>
      </div>
    </form>
  );
}

function ScheduleCard({
  schedule,
  onDelete,
  onClone,
}: {
  schedule: BellSchedule;
  onDelete: (id: string) => void;
  onClone: (id: string, name: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [addingBlock, setAddingBlock] = useState(false);
  const deleteBlock = useDeleteTimeBlock(schedule.id);
  const syncSlots = useSyncFromTimeSlots();
  const { showToast } = useToast();

  const handleDeleteBlock = (blockId: string) => {
    deleteBlock.mutate(blockId, {
      onSuccess: () => showToast({ title: "Block removed", variant: "success" }),
    });
  };

  const handleSyncFromTimetable = () => {
    syncSlots.mutate(schedule.id, {
      onSuccess: (updated) => {
        showToast({
          title: "Synced with actual timetable slots",
          description: `Loaded ${updated?.timeBlocks.length ?? 0} periods/breaks from your school timetable.`,
          variant: "success",
        });
      },
      onError: (err) => showToast({ title: "Sync failed", description: String(err), variant: "warning" }),
    });
  };

  return (
    <div className="border border-[#B8C4CC] bg-white">
      {/* Card header */}
      <div className="flex items-center gap-3 bg-[#EAF4F6] px-3 py-2 border-b border-[#B8C4CC]">
        <Clock size={15} className="text-[#2454D7] shrink-0" />
        <span className="flex-1 font-semibold text-sm text-[#111827]">{schedule.name}</span>
        <span className={`rounded px-2 py-0.5 text-[10px] font-semibold border ${
          schedule.isActive ? "bg-green-100 text-green-700 border-green-300" : "bg-gray-100 text-gray-500 border-gray-300"
        }`}>
          {schedule.isActive ? "Active" : "Inactive"}
        </span>
        <span className="rounded bg-[#D9D9D9] px-2 py-0.5 text-[10px] text-[#555F68]">
          {schedule.templateType}
        </span>
        <button
          className="rounded p-1 hover:bg-[#C9DFEF] text-[#2454D7]"
          onClick={() => setExpanded((v) => !v)}
          title={expanded ? "Collapse" : "Expand"}
          type="button"
        >
          {expanded ? "▲" : "▼"}
        </button>
        <button
          className="rounded p-1 hover:bg-[#C9DFEF] text-[#555F68]"
          onClick={() => onClone(schedule.id, `${schedule.name} (Copy)`)}
          title="Clone schedule"
          type="button"
        >
          <Copy size={13} />
        </button>
        <button
          className="rounded p-1 hover:bg-red-50 text-red-500"
          onClick={() => onDelete(schedule.id)}
          title="Delete schedule"
          type="button"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {expanded && (
        <div>
          <div className="flex items-center gap-3 px-3 py-1.5 bg-[#D9D9D9]/40 border-b border-[#D9D9D9]">
            <span className="text-xs font-semibold text-[#555F68] uppercase tracking-wide">
              Time Blocks ({schedule.timeBlocks.length})
            </span>
            <span className="ml-auto flex items-center gap-3">
              <button
                className="flex items-center gap-1 text-xs font-medium text-[#26394B] hover:text-[#2454D7] hover:underline disabled:opacity-50"
                disabled={syncSlots.isPending}
                onClick={handleSyncFromTimetable}
                type="button"
                title="Replace blocks with the school's actual timetable periods"
              >
                <RefreshCw size={12} className={syncSlots.isPending ? "animate-spin" : ""} />
                {syncSlots.isPending ? "Syncing…" : "Sync from Timetable Slots"}
              </button>
              <button
                className="flex items-center gap-1 text-xs text-[#2454D7] hover:underline"
                onClick={() => setAddingBlock(true)}
                type="button"
              >
                <Plus size={12} /> Add Block
              </button>
            </span>
          </div>
          {schedule.timeBlocks.length === 0 && (
            <div className="px-3 py-4 text-center text-sm text-[#555F68]">
              No time blocks configured. Click "Add Block" to start building this schedule.
            </div>
          )}
          {schedule.timeBlocks.map((block) => (
            <TimeBlockRow key={block.id} block={block} onDelete={handleDeleteBlock} />
          ))}
          {addingBlock && (
            <AddTimeBlockForm
              bellScheduleId={schedule.id}
              onDone={() => setAddingBlock(false)}
            />
          )}
        </div>
      )}
    </div>
  );
}

export const BellSchedulesPage = () => {
  const { activeSchoolId } = useSchool();
  const { data: schedules, isLoading, isError } = useBellSchedules();
  const createSchedule = useCreateBellSchedule();
  const deleteSchedule = useDeleteBellSchedule();
  const cloneSchedule = useCloneBellSchedule();
  const { showToast } = useToast();
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("Regular");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createSchedule.mutate(
      { name: newName, templateType: newType, applicableDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"] },
      {
        onSuccess: () => {
          showToast({ title: "Bell schedule created", variant: "success" });
          setCreating(false);
          setNewName("");
        },
        onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
      },
    );
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this bell schedule? All its time blocks will be removed.")) return;
    deleteSchedule.mutate(id, {
      onSuccess: () => showToast({ title: "Deleted", variant: "success" }),
      onError: (err) => showToast({ title: "Error", description: String(err), variant: "warning" }),
    });
  };

  const handleClone = (id: string, name: string) => {
    cloneSchedule.mutate({ id, name }, {
      onSuccess: () => showToast({ title: "Schedule cloned", variant: "success" }),
    });
  };

  if (!activeSchoolId) {
    return (
      <div className="p-6 text-sm text-[#555F68]">
        Select a school to manage bell schedules.
      </div>
    );
  }

  return (
    <YatraSathiShell
      appName="Bell Schedules"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Bell Schedules", href: "/bell-schedules", active: true },
        { label: "Classes", href: "/classes" },
        { label: "Teachers", href: "/teachers" },
      ]}
      toolbarActions={
        <button
          className="flex items-center gap-1.5 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]"
          onClick={() => setCreating(true)}
          type="button"
        >
          <Plus size={13} /> New Bell Schedule
        </button>
      }
      footerText={`Bell Schedules: ${schedules?.length ?? 0} configured`}
    >
      <div className="space-y-3">
        {/* Section header */}
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">
            Bell Schedule Configuration
          </h2>
        </div>

        {/* Create form */}
        {creating && (
          <form
            className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-3"
            onSubmit={handleCreate}
          >
            <p className="text-xs font-semibold text-[#2454D7] uppercase">New Bell Schedule</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
              <div className="flex items-center gap-2">
                <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">
                  Schedule Name *
                </label>
                <input
                  autoFocus
                  className="h-8 min-w-0 flex-1 border border-[#B8C4CC] bg-white px-2 text-xs focus:outline-none focus:border-[#2454D7]"
                  placeholder="e.g. Regular Day Schedule"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="w-28 shrink-0 text-right text-xs font-medium text-[#555F68]">
                  Template Type
                </label>
                <TypeaheadSelect
                  className="min-w-0 flex-1"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                >
                  {["Regular", "Summer", "Winter", "HalfDay", "ExamDay", "Special", "Custom"].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </TypeaheadSelect>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50"
                disabled={createSchedule.isPending}
                type="submit"
              >
                {createSchedule.isPending ? "Creating…" : "Create"}
              </button>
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

        {/* Loading / error */}
        {isLoading && (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-[#D9D9D9] animate-pulse" />
            ))}
          </div>
        )}
        {isError && (
          <div className="border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            Failed to load bell schedules.
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !isError && (!schedules || schedules.length === 0) && (
          <div className="border border-dashed border-[#B8C4CC] p-8 text-center">
            <Clock size={32} className="mx-auto mb-2 text-[#B8C4CC]" />
            <p className="text-sm font-medium text-[#555F68]">No bell schedules configured</p>
            <p className="mt-1 text-xs text-[#555F68]">
              Create your first bell schedule to define the school day's time blocks.
            </p>
            <button
              className="mt-3 bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0]"
              onClick={() => setCreating(true)}
              type="button"
            >
              Create Bell Schedule
            </button>
          </div>
        )}

        {/* Schedule cards */}
        {schedules?.map((schedule) => (
          <ScheduleCard
            key={schedule.id}
            schedule={schedule}
            onDelete={handleDelete}
            onClone={handleClone}
          />
        ))}
      </div>
    </YatraSathiShell>
  );
};
