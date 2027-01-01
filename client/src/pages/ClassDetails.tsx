import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router";

import { DataGrid, type DataGridColumn } from "../components/data-grid/DataGrid";
import { YatraSathiShell } from "../components/layout/YatraSathiShell";
import { apiRequest } from "../lib/api";

interface ClassRecord {
  id: string;
  name: string;
  section: string;
  academicYear: string;
  isActive?: boolean;
}

interface SectionRow {
  id: string;
  sectionName: string;
  academicYear: string;
  status: string;
}

const sectionColumns: DataGridColumn<SectionRow>[] = [
  { key: "sectionName", header: "Section" },
  { key: "academicYear", header: "Academic Year" },
  {
    key: "status",
    header: "Status",
    filterType: "select",
    filterOptions: ["Active", "Inactive"],
  },
];

export function ClassDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: classData, isLoading } = useQuery({
    queryKey: ["class-details", id],
    queryFn: () => apiRequest<{ data: ClassRecord }>(`/api/classes/${encodeURIComponent(id ?? "")}`),
    enabled: Boolean(id),
  });

  const record = classData?.data;
  const sections: SectionRow[] = record
    ? [
      {
        id: record.id,
        sectionName: record.section || "A",
        academicYear: record.academicYear || "2026-27",
        status: record.isActive === false ? "Inactive" : "Active",
      },
    ]
    : [];

  return (
    <YatraSathiShell
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Classes", href: "/classes", active: true },
        { label: "Timetable", href: "/schedule" },
        { label: "Teachers", href: "/teachers" },
        { label: "Subjects", href: "/subjects" },
        { label: "Rooms", href: "/rooms" },
      ]}
      toolbarActions={
        <>
          <button
            type="button"
            onClick={() => navigate("/classes")}
            className="border border-[#B8C4CC] bg-white px-2.5 py-1 text-xs font-medium hover:bg-[#D9D9D9]"
          >
            Back to Classes
          </button>
          <button
            type="button"
            onClick={() => navigate(`/schedule?classId=${encodeURIComponent(id ?? "")}`)}
            className="border border-[#2454D7] bg-[#2454D7] px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
          >
            View Timetable
          </button>
        </>
      }
      footerText={`Class: ${record?.name ?? id ?? "N/A"} | Academic Structure`}
    >
      {isLoading ? (
        <div className="border border-[#B8C4CC] bg-white p-4 text-xs text-gray-600">
          Loading class details...
        </div>
      ) : (
        <DataGrid
          title={`Class Details & Sections (${record?.name ?? id ?? ""})`}
          columns={sectionColumns}
          rows={sections}
          onRowClick={(row) =>
            navigate(
              `/schedule?classId=${encodeURIComponent(id ?? "")}&section=${encodeURIComponent(row.sectionName)}`,
            )
          }
        />
      )}
    </YatraSathiShell>
  );
}
