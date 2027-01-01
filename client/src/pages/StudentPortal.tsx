import { useQuery } from "@tanstack/react-query";

import { DataGrid, type DataGridColumn } from "../components/data-grid/DataGrid";
import { YatraSathiShell } from "../components/layout/YatraSathiShell";
import { apiRequest } from "../lib/api";

interface ScheduleEntry {
  id: string;
  dayOfWeek: string;
  timeSlot?: { label?: string; startTime?: string; endTime?: string };
  subject?: { name?: string };
  teacher?: { fullName?: string };
  room?: { roomNumber?: string; name?: string };
}

interface StudentTimetableRow {
  id: string;
  day: string;
  time: string;
  subject: string;
  teacher: string;
  room: string;
}

const columns: DataGridColumn<StudentTimetableRow>[] = [
  { key: "day", header: "Day" },
  { key: "time", header: "Time" },
  { key: "subject", header: "Subject" },
  { key: "teacher", header: "Teacher" },
  { key: "room", header: "Room" },
];

export function StudentPortalPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["student-portal-schedules"],
    queryFn: () => apiRequest<ScheduleEntry[]>("/api/schedules?status=Published"),
  });

  const rows: StudentTimetableRow[] = (Array.isArray(data) ? data : []).map((entry) => ({
    id: entry.id,
    day: entry.dayOfWeek ?? "-",
    time: entry.timeSlot?.startTime && entry.timeSlot?.endTime
      ? `${entry.timeSlot.startTime}–${entry.timeSlot.endTime}`
      : entry.timeSlot?.label ?? "-",
    subject: entry.subject?.name ?? "-",
    teacher: entry.teacher?.fullName ?? "-",
    room: entry.room?.roomNumber ?? entry.room?.name ?? "-",
  }));

  return (
    <YatraSathiShell
      navItems={[
        { label: "My Timetable", href: "/student-portal", active: true },
        { label: "Notifications", href: "/notifications" },
      ]}
      userLabel="STUDENT / PARENT (READ-ONLY)"
      footerText={`Read-Only Student & Parent Portal | Sessions: ${rows.length}`}
    >
      {isLoading ? (
        <div className="border border-[#B8C4CC] bg-white p-4 text-xs text-gray-600">
          Loading published timetable...
        </div>
      ) : (
        <DataGrid title="Class & Section Timetable" columns={columns} rows={rows} />
      )}
    </YatraSathiShell>
  );
}
