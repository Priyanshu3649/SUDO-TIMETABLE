import { useQuery } from "@tanstack/react-query";

import { DataGrid, type DataGridColumn } from "../components/data-grid/DataGrid";
import { YatraSathiShell } from "../components/layout/YatraSathiShell";
import { apiRequest } from "../lib/api";

interface TeacherWorkloadRow {
  id: string;
  fullName: string;
  department: string;
  numericCode: string | null;
  alphaCode: string | null;
  assignedPeriods: number;
}

const columns: DataGridColumn<TeacherWorkloadRow>[] = [
  { key: "numericCode", header: "Num Code" },
  { key: "alphaCode", header: "Alpha Code" },
  { key: "fullName", header: "Teacher Name" },
  { key: "department", header: "Department" },
  { key: "assignedPeriods", header: "Assigned Periods" },
];

export function ReportsPage() {
  const { data } = useQuery({
    queryKey: ["teacher-workload-report"],
    queryFn: () => apiRequest<{ data: TeacherWorkloadRow[] }>("/api/reports/teacher-workload"),
  });

  const rows = data?.data ?? [];

  const exportCsv = () => {
    const header = "NumCode,AlphaCode,FullName,Department,AssignedPeriods\n";
    const body = rows
      .map(
        (r) =>
          `"${r.numericCode ?? ""}","${r.alphaCode ?? ""}","${r.fullName}","${r.department}",${r.assignedPeriods}`,
      )
      .join("\n");
    const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "teacher-workload-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <YatraSathiShell
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Timetable", href: "/schedule" },
        { label: "Reports", href: "/reports", active: true },
        { label: "RBAC Matrix", href: "/rbac" },
      ]}
      toolbarActions={
        <button
          type="button"
          onClick={exportCsv}
          className="border border-[#2454D7] bg-[#2454D7] px-2.5 py-1 text-xs font-medium text-white"
        >
          Export CSV
        </button>
      }
      footerText={`Teacher Workload Report | Records: ${rows.length}`}
    >
      <DataGrid title="Teacher Workload Report" columns={columns} rows={rows} />
    </YatraSathiShell>
  );
}
