import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { useMemo, useState } from "react";

import { DataGrid, type DataGridColumn } from "@/components/data-grid/DataGrid";
import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { DonutPieChart, HorizontalBarChart } from "@/components/ui/powerbi-charts";
import {
  useRoomUtilization,
  useSubstitutionFairness,
  useTeacherWorkload,
} from "@/features/analytics/analytics-hooks";
import { apiRequest } from "@/lib/api";

type ReportType = "workload" | "substitutions" | "rooms" | "legacy_workload";
type PeriodGranularity = "weekly" | "monthly" | "quarterly" | "annual" | "custom";

interface TeacherWorkloadRow {
  id: string;
  fullName: string;
  department: string;
  numericCode: string | null;
  alphaCode: string | null;
  assignedPeriods: number;
}

export function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>("workload");
  const [period, setPeriod] = useState<PeriodGranularity>("monthly");
  const [departmentFilter, setDepartmentFilter] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const { data: workload = [] } = useTeacherWorkload();
  const { data: fairness = [] } = useSubstitutionFairness();
  const { data: rooms = [] } = useRoomUtilization();
  const { data: legacyData } = useQuery({
    queryKey: ["teacher-workload-report"],
    queryFn: () => apiRequest<{ data: TeacherWorkloadRow[] }>("/api/reports/teacher-workload"),
  });

  const departments = useMemo(
    () => Array.from(new Set(workload.map((w) => w.department).filter(Boolean))).sort(),
    [workload],
  );

  const filteredWorkload = useMemo(
    () =>
      departmentFilter
        ? workload.filter((w) => w.department === departmentFilter)
        : workload,
    [workload, departmentFilter],
  );

  const periodMultiplier =
    period === "weekly" ? 1 : period === "monthly" ? 4 : period === "quarterly" ? 12 : period === "annual" ? 40 : 1;

  const periodLabel =
    period === "custom"
      ? `${fromDate} to ${toDate}`
      : period.charAt(0).toUpperCase() + period.slice(1);

  const exportCsv = () => {
    let header = "";
    let body = "";
    if (reportType === "workload") {
      header = "EmployeeCode,FullName,Department,WeeklyPeriods,ProjectedPeriodLoad,SubsTaken,SubsGiven\n";
      body = filteredWorkload
        .map(
          (r) =>
            `"${r.employeeCode}","${r.fullName}","${r.department}",${r.scheduledPeriods},${r.scheduledPeriods * periodMultiplier},${r.substitutionsTaken},${r.substitutionsGiven}`,
        )
        .join("\n");
    } else if (reportType === "substitutions") {
      header = "FullName,Department,ThisWeek,ThisMonth,AllTimeTotal\n";
      body = fairness
        .map(
          (r) =>
            `"${r.fullName}","${r.department}",${r.thisWeek},${r.thisMonth},${r.total}`,
        )
        .join("\n");
    } else if (reportType === "rooms") {
      header = "RoomNumber,Type,OccupiedSeats,Capacity,ScheduledPeriods,OccupancyPct\n";
      body = rooms
        .map(
          (r) =>
            `"${r.roomNumber}","${r.roomType}",${r.occupiedSeats ?? 0},${r.capacity},${r.scheduledPeriods},${r.utilizationPct}%`,
        )
        .join("\n");
    } else {
      const rows = legacyData?.data ?? [];
      header = "NumCode,AlphaCode,FullName,Department,AssignedPeriods\n";
      body = rows
        .map(
          (r) =>
            `"${r.numericCode ?? ""}","${r.alphaCode ?? ""}","${r.fullName}","${r.department}",${r.assignedPeriods}`,
        )
        .join("\n");
    }
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sudo-timetable-${reportType}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const workloadColumns: DataGridColumn<{
    id: string;
    employeeCode: string;
    fullName: string;
    department: string;
    weeklyPeriods: string;
    projectedLoad: string;
    substitutionsTaken: string;
  }>[] = [
    { key: "employeeCode", header: "Staff ID" },
    { key: "fullName", header: "Teacher Name" },
    { key: "department", header: "Department" },
    { key: "weeklyPeriods", header: "Weekly Periods" },
    { key: "projectedLoad", header: `${periodLabel} Est. Lectures` },
    { key: "substitutionsTaken", header: "Subs Taken" },
  ];

  const subColumns: DataGridColumn<{
    id: string;
    fullName: string;
    department: string;
    thisWeek: string;
    thisMonth: string;
    total: string;
  }>[] = [
    { key: "fullName", header: "Teacher Name" },
    { key: "department", header: "Department" },
    { key: "thisWeek", header: "This Week" },
    { key: "thisMonth", header: "This Month" },
    { key: "total", header: "Annual / All-Time" },
  ];

  const roomColumns: DataGridColumn<{
    id: string;
    roomNumber: string;
    roomType: string;
    occupiedSeats: string;
    capacity: string;
    scheduledPeriods: string;
    utilizationPct: string;
  }>[] = [
    { key: "roomNumber", header: "Room" },
    { key: "roomType", header: "Type" },
    { key: "occupiedSeats", header: "Occupied Seats" },
    { key: "capacity", header: "Capacity" },
    { key: "scheduledPeriods", header: "Scheduled Periods" },
    { key: "utilizationPct", header: "Occupancy %" },
  ];

  return (
    <YatraSathiShell
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Interactive Grid", href: "/timetable-grid" },
        { label: "Analytics", href: "/analytics" },
        { label: "Reports", href: "/reports", active: true },
      ]}
      toolbarActions={
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="font-semibold text-[#26394B]">Report:</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="h-8 border border-[#B8C4CC] bg-white px-2 text-xs"
          >
            <option value="workload">Teacher Workload Report</option>
            <option value="substitutions">Monthly / Annual Substitution Report</option>
            <option value="rooms">Room Utilization Report</option>
            <option value="legacy_workload">Teacher Code &amp; Period Summary</option>
          </select>

          <label className="font-semibold text-[#26394B]">Period:</label>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodGranularity)}
            className="h-8 border border-[#B8C4CC] bg-white px-2 text-xs"
          >
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="annual">Annual</option>
            <option value="custom">Custom Range</option>
          </select>

          {period === "custom" && (
            <>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-8 border border-[#B8C4CC] bg-white px-2 text-xs"
              />
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-8 border border-[#B8C4CC] bg-white px-2 text-xs"
              />
            </>
          )}

          {reportType === "workload" && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-8 border border-[#B8C4CC] bg-white px-2 text-xs"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={exportCsv}
            className="ml-auto inline-flex items-center gap-1 border border-[#2454D7] bg-[#2454D7] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#1a3fa0]"
          >
            <Download size={12} />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 border border-[#B8C4CC] bg-white px-2.5 py-1 text-xs font-medium hover:bg-[#D9D9D9]"
          >
            <Printer size={12} />
            Print A4
          </button>
        </div>
      }
      footerText={`Reports Center · ${reportType.toUpperCase()} · Granularity: ${periodLabel}`}
    >
      <div className="space-y-3">
        {/* Visual Charts */}
        <div className="grid gap-3 md:grid-cols-2">
          <DonutPieChart
            title="Department Distribution"
            subtitle={`Share of scheduled lectures (${periodLabel})`}
            data={Object.entries(
              filteredWorkload.reduce<Record<string, number>>((acc, w) => {
                const dept = w.department || "General";
                acc[dept] = (acc[dept] ?? 0) + w.scheduledPeriods * periodMultiplier;
                return acc;
              }, {}),
            ).map(([label, value]) => ({ label, value }))}
            centerLabel="Lectures"
          />
          <HorizontalBarChart
            title={
              reportType === "substitutions"
                ? "Top Substitutions Taken"
                : reportType === "rooms"
                  ? "Top Room Utilization (%)"
                  : `Top Teacher Load (${periodLabel})`
            }
            data={
              reportType === "substitutions"
                ? [...fairness]
                    .sort((a, b) => b.total - a.total)
                    .slice(0, 8)
                    .map((f) => ({ label: f.fullName, value: f.total }))
                : reportType === "rooms"
                  ? [...rooms]
                      .sort((a, b) => b.utilizationPct - a.utilizationPct)
                      .slice(0, 8)
                      .map((r) => ({ label: r.roomNumber, value: r.utilizationPct }))
                  : [...filteredWorkload]
                      .sort((a, b) => b.scheduledPeriods - a.scheduledPeriods)
                      .slice(0, 8)
                      .map((w) => ({
                        label: w.fullName,
                        value: w.scheduledPeriods * periodMultiplier,
                      }))
            }
            unit={reportType === "rooms" ? "%" : ""}
          />
        </div>

        {/* Tabular Report */}
        {reportType === "workload" && (
          <DataGrid
            title={`Teacher Workload Report (${periodLabel})`}
            columns={workloadColumns}
            rows={filteredWorkload.map((w) => ({
              id: w.id,
              employeeCode: w.employeeCode,
              fullName: w.fullName,
              department: w.department,
              weeklyPeriods: String(w.scheduledPeriods),
              projectedLoad: String(w.scheduledPeriods * periodMultiplier),
              substitutionsTaken: String(w.substitutionsTaken),
            }))}
          />
        )}

        {reportType === "substitutions" && (
          <DataGrid
            title={`Substitution Fairness & Frequency Report (${periodLabel})`}
            columns={subColumns}
            rows={fairness.map((f) => ({
              id: f.id,
              fullName: f.fullName,
              department: f.department,
              thisWeek: String(f.thisWeek),
              thisMonth: String(f.thisMonth),
              total: String(f.total),
            }))}
          />
        )}

        {reportType === "rooms" && (
          <DataGrid
            title={`Room Occupancy Report (${periodLabel})`}
            columns={roomColumns}
            rows={rooms.map((r) => ({
              id: r.id,
              roomNumber: r.roomNumber,
              roomType: r.roomType,
              occupiedSeats: String(r.occupiedSeats ?? 0),
              capacity: String(r.capacity),
              scheduledPeriods: String(r.scheduledPeriods),
              utilizationPct: `${r.utilizationPct}%`,
            }))}
          />
        )}

        {reportType === "legacy_workload" && (
          <DataGrid
            title="Teacher Code & Period Summary"
            columns={[
              { key: "numericCode", header: "Num Code" },
              { key: "alphaCode", header: "Alpha Code" },
              { key: "fullName", header: "Teacher Name" },
              { key: "department", header: "Department" },
              { key: "assignedPeriods", header: "Assigned Periods" },
            ]}
            rows={(legacyData?.data ?? []).map((r) => ({
              ...r,
              assignedPeriods: String(r.assignedPeriods),
            }))}
          />
        )}
      </div>
    </YatraSathiShell>
  );
}
