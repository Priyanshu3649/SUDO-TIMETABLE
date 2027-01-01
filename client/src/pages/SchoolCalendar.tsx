import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { DataGrid } from "@/components/data-grid/DataGrid";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { apiRequest } from "@/lib/api";
import { useSchool } from "@/features/schools/school-context";

interface Holiday { id: string; name: string; date: string; endDate?: string; holidayType: string; description?: string; }
interface Override { id: string; date: string; followDayOfWeek: string; reason: string; }

const HOLIDAY_TYPES = ["Holiday", "HalfDay", "Event", "Exam", "PTM", "Sports", "Special"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const SchoolCalendarPage = () => {
  const { activeSchoolId } = useSchool();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"holidays" | "overrides">("holidays");
  const [hForm, setHForm] = useState({ name: "", date: "", endDate: "", holidayType: "Holiday", description: "" });
  const [oForm, setOForm] = useState({ date: "", followDayOfWeek: "Monday", reason: "" });

  const holidays = useQuery({ queryKey: ["holidays"], queryFn: () => apiRequest<{ data: Holiday[] }>("/api/holidays") });
  const overrides = useQuery({ queryKey: ["calendar-overrides"], queryFn: () => apiRequest<{ data: Override[] }>("/api/calendar/overrides") });

  const addHoliday = useMutation({
    mutationFn: (p: typeof hForm) => apiRequest("/api/holidays", { method: "POST", body: JSON.stringify(p) }),
    onSuccess: () => { showToast({ title: "Holiday added", variant: "success" }); setHForm({ name: "", date: "", endDate: "", holidayType: "Holiday", description: "" }); void qc.invalidateQueries({ queryKey: ["holidays"] }); },
  });

  const deleteHoliday = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/holidays/${id}`, { method: "DELETE" }),
    onSuccess: () => { showToast({ title: "Deleted", variant: "success" }); void qc.invalidateQueries({ queryKey: ["holidays"] }); },
  });

  const addOverride = useMutation({
    mutationFn: (p: typeof oForm) => apiRequest("/api/calendar/overrides", { method: "POST", body: JSON.stringify(p) }),
    onSuccess: () => { showToast({ title: "Override saved", variant: "success" }); setOForm({ date: "", followDayOfWeek: "Monday", reason: "" }); void qc.invalidateQueries({ queryKey: ["calendar-overrides"] }); },
  });

  if (!activeSchoolId) return <div className="p-6 text-sm text-[#555F68]">Select a school to manage the calendar.</div>;

  return (
    <YatraSathiShell
      appName="School Calendar"
      navItems={[{ label: "Dashboard", href: "/dashboard" }, { label: "Calendar", href: "/calendar", active: true }, { label: "Bell Schedules", href: "/bell-schedules" }]}
      footerText="School Calendar & Special Day Management"
    >
      <div className="space-y-3">
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">School Calendar</h2>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-[#B8C4CC]">
          {(["holidays", "overrides"] as const).map(t => (
            <button key={t} className={`px-4 py-1.5 text-xs font-medium border-b-2 ${tab === t ? "border-[#2454D7] text-[#2454D7]" : "border-transparent text-[#555F68] hover:text-[#111827]"}`}
              onClick={() => setTab(t)} type="button">{t === "holidays" ? "Holidays & Events" : "Day-Order Overrides"}</button>
          ))}
        </div>

        {tab === "holidays" && (
          <>
            <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={e => { e.preventDefault(); addHoliday.mutate(hForm); }}>
              <p className="text-xs font-semibold text-[#2454D7] uppercase">Add Holiday / Event</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Name *</label>
                  <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required value={hForm.name} onChange={e => setHForm(p => ({ ...p, name: e.target.value }))} /></div>
                <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Date *</label>
                  <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required type="date" value={hForm.date} onChange={e => setHForm(p => ({ ...p, date: e.target.value }))} /></div>
                <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">End Date</label>
                  <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" type="date" value={hForm.endDate} onChange={e => setHForm(p => ({ ...p, endDate: e.target.value }))} /></div>
                <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Type</label>
                  <TypeaheadSelect className="w-full" placeholder="Select…" value={hForm.holidayType} onChange={e => setHForm(p => ({ ...p, holidayType: e.target.value }))}>
                    {HOLIDAY_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </TypeaheadSelect></div>
                <div className="sm:col-span-2"><label className="block text-xs font-medium text-[#555F68] mb-0.5">Description</label>
                  <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" value={hForm.description} onChange={e => setHForm(p => ({ ...p, description: e.target.value }))} /></div>
              </div>
              <button className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={addHoliday.isPending} type="submit">Add</button>
            </form>

            <DataGrid
              title="Holidays & Events"
              columns={[{ key: "name", header: "Name" }, { key: "date", header: "Date" }, { key: "endDate", header: "End Date" }, { key: "holidayType", header: "Type" }, { key: "description", header: "Description" }]}
              rows={(holidays.data?.data ?? []).map(h => ({ id: h.id, name: h.name, date: h.date, endDate: h.endDate ?? "—", holidayType: h.holidayType, description: h.description ?? "" }))}
              onRowClick={row => { if (confirm("Delete this holiday?")) deleteHoliday.mutate(row.id); }}
            />
          </>
        )}

        {tab === "overrides" && (
          <>
            <form className="border border-[#B8C4CC] bg-[#F8F7C9] p-3 space-y-2" onSubmit={e => { e.preventDefault(); addOverride.mutate(oForm); }}>
              <p className="text-xs font-semibold text-[#2454D7] uppercase">Day-Order Override</p>
              <p className="text-xs text-[#555F68]">Configure a date to follow a different day's timetable. Example: Saturday 15-Feb follows Monday timetable.</p>
              <div className="grid grid-cols-3 gap-2">
                <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Date *</label>
                  <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required type="date" value={oForm.date} onChange={e => setOForm(p => ({ ...p, date: e.target.value }))} /></div>
                <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Follow Day *</label>
                  <TypeaheadSelect className="w-full" placeholder="Select…" required value={oForm.followDayOfWeek} onChange={e => setOForm(p => ({ ...p, followDayOfWeek: e.target.value }))}>
                    {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                  </TypeaheadSelect></div>
                <div><label className="block text-xs font-medium text-[#555F68] mb-0.5">Reason *</label>
                  <input className="w-full border border-[#B8C4CC] bg-white px-2 py-1 text-sm" required value={oForm.reason} onChange={e => setOForm(p => ({ ...p, reason: e.target.value }))} /></div>
              </div>
              <button className="bg-[#2454D7] text-white px-3 py-1 text-xs font-medium hover:bg-[#1a3fa0] disabled:opacity-50" disabled={addOverride.isPending} type="submit">Save Override</button>
            </form>

            <DataGrid
              title="Day-Order Overrides"
              columns={[{ key: "date", header: "Date" }, { key: "followDayOfWeek", header: "Follows Day" }, { key: "reason", header: "Reason" }]}
              rows={(overrides.data?.data ?? []).map(o => ({ id: o.id, date: o.date, followDayOfWeek: o.followDayOfWeek, reason: o.reason }))}
            />
          </>
        )}
      </div>
    </YatraSathiShell>
  );
};
