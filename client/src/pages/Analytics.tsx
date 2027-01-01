import { BarChart2, Users } from "lucide-react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { DataGrid } from "@/components/data-grid/DataGrid";
import {
  DonutPieChart,
  HorizontalBarChart,
  VerticalColumnChart,
} from "@/components/ui/powerbi-charts";
import { useDashboardStats, useTeacherWorkload, useRoomUtilization } from "@/features/analytics/analytics-hooks";
import { useSchool } from "@/features/schools/school-context";
import { Skeleton } from "@/components/ui/skeleton";

export const AnalyticsPage = () => {
  const { activeSchoolId } = useSchool();
  const { data: stats } = useDashboardStats();
  const { data: workload, isLoading: wLoading } = useTeacherWorkload();
  const { data: rooms, isLoading: rLoading } = useRoomUtilization();

  if (!activeSchoolId) {
    return <div className="p-6 text-sm text-[#555F68]">Select a school to view analytics.</div>;
  }

  return (
    <YatraSathiShell
      appName="Analytics & Reports"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Analytics", href: "/analytics", active: true },
        { label: "Teachers", href: "/teachers" },
        { label: "Schedule", href: "/schedule" },
      ]}
      footerText="Analytics — live data from MySQL"
    >
      <div className="space-y-4">
        <div className="bg-[#2454D7] px-3 py-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-white">Reports & Analytics</h2>
        </div>

        {/* Summary cards */}
        {stats && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Teachers", value: stats.teachers },
              { label: "Scheduled Periods", value: stats.scheduledPeriods },
              { label: "Published Timetables", value: stats.publishedTimetables },
              { label: "Pending Actions", value: stats.pendingApprovals + stats.pendingSubstitutions },
            ].map((item) => (
              <div key={item.label} className="border border-[#B8C4CC] bg-white p-3">
                <p className="text-xl font-bold text-[#111827]">{item.value}</p>
                <p className="text-xs text-[#555F68]">{item.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Power BI Charts */}
        <div className="grid gap-3 md:grid-cols-3">
          <DonutPieChart
            title="Department Workload"
            subtitle="Published periods by department"
            data={Object.entries(
              (workload ?? []).reduce<Record<string, number>>((acc, w) => {
                const dept = w.department || "General";
                acc[dept] = (acc[dept] ?? 0) + w.scheduledPeriods;
                return acc;
              }, {}),
            ).map(([label, value]) => ({ label, value }))}
            centerLabel="Periods"
          />
          <HorizontalBarChart
            title="Top Teachers (Periods)"
            subtitle="Highest weekly scheduled load"
            data={[...(workload ?? [])]
              .sort((a, b) => b.scheduledPeriods - a.scheduledPeriods)
              .slice(0, 8)
              .map((w) => ({ label: w.fullName, value: w.scheduledPeriods }))}
            unit=" pds"
          />
          <VerticalColumnChart
            title="Room Utilization (%)"
            subtitle="Top occupied rooms"
            data={[...(rooms ?? [])]
              .sort((a, b) => b.utilizationPct - a.utilizationPct)
              .slice(0, 8)
              .map((r) => ({ label: r.roomNumber, value: r.utilizationPct }))}
            unit="%"
          />
        </div>

        {/* Teacher workload */}
        <div>
          <div className="bg-[#D9D9D9] px-3 py-1 mb-2 flex items-center gap-2">
            <Users size={13} className="text-[#555F68]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#555F68]">Teacher Workload</span>
          </div>
          {wLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <DataGrid
              title="Teacher Workload"
              columns={[
                { key: "fullName", header: "Name" },
                { key: "department", header: "Department" },
                { key: "employeeCode", header: "Code" },
                { key: "scheduledPeriods", header: "Scheduled" },
                { key: "substitutionsTaken", header: "Subs Taken" },
                { key: "substitutionsGiven", header: "Subs Given" },
              ]}
              rows={(workload ?? []).map((w) => ({
                ...w,
                scheduledPeriods: String(w.scheduledPeriods),
                substitutionsTaken: String(w.substitutionsTaken),
                substitutionsGiven: String(w.substitutionsGiven),
              }))}
            />
          )}
        </div>

        {/* Room utilization */}
        <div>
          <div className="bg-[#D9D9D9] px-3 py-1 mb-2 flex items-center gap-2">
            <BarChart2 size={13} className="text-[#555F68]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#555F68]">Room Utilization</span>
          </div>
          {rLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <DataGrid
              title="Room Utilization"
              columns={[
                { key: "roomNumber", header: "Room" },
                { key: "building", header: "Building" },
                { key: "roomType", header: "Type" },
                { key: "capacity", header: "Capacity" },
                { key: "scheduledPeriods", header: "Scheduled" },
                { key: "utilizationPct", header: "Utilization %" },
              ]}
              rows={(rooms ?? []).map((r: unknown) => {
                const rec = r as Record<string, unknown>;
                return {
                  id: String(rec.id ?? ""),
                  roomNumber: String(rec.roomNumber ?? ""),
                  building: String(rec.building ?? ""),
                  roomType: String(rec.roomType ?? ""),
                  capacity: String(rec.capacity ?? ""),
                  scheduledPeriods: String(rec.scheduledPeriods ?? 0),
                  utilizationPct: `${rec.utilizationPct ?? 0}%`,
                };
              })}
            />
          )}
        </div>
      </div>
    </YatraSathiShell>
  );
};
