import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { apiRequest } from "@/lib/api";

interface ParentChildData {
  student: { id: string; fullName: string; rollNumber?: string | null; class?: { name: string; section: string } | null };
  schedules: Array<{
    id: string;
    dayOfWeek: string;
    subject: { name: string; shortCode: string };
    teacher: { fullName: string };
    room?: { roomNumber: string } | null;
    timeSlot: { label: string };
  }>;
}

export function ParentPortalPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["parent-portal"],
    queryFn: () => apiRequest<{ children: ParentChildData[] }>("/api/portals/parent"),
  });

  const children = data?.children ?? [];

  return (
    <YatraSathiShell footerText={`Parent Portal | ${children.length} linked student(s)`}>
      <div className="space-y-4">
        <div className="flex items-center gap-2 border border-[#B8C4CC] bg-white px-3 py-2">
          <Users size={16} className="text-[#2454D7]" />
          <h1 className="text-sm font-semibold text-[#111827]">Parent Portal — Linked Student Timetables</h1>
        </div>

        {isLoading ? (
          <div className="border border-[#B8C4CC] bg-white p-6 text-xs text-gray-500">Loading linked students...</div>
        ) : children.length === 0 ? (
          <div className="border border-[#B8C4CC] bg-white p-6 text-xs text-gray-600">
            No student profiles are linked to this parent account yet. Ask your school administrator to link your child in User Management.
          </div>
        ) : (
          children.map((c) => (
            <div key={c.student.id} className="border border-[#B8C4CC] bg-white">
              <div className="bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white">
                {c.student.fullName} {c.student.class ? `· ${c.student.class.name}-${c.student.class.section}` : ""}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#D9D9D9] text-left">
                      <th className="border border-[#B8C4CC] px-2 py-1">Day</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">Period</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">Subject</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">Teacher</th>
                      <th className="border border-[#B8C4CC] px-2 py-1">Room</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.schedules.map((s) => (
                      <tr key={s.id} className="border-b border-[#D9D9D9]">
                        <td className="border border-[#B8C4CC] px-2 py-1">{s.dayOfWeek}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1">{s.timeSlot.label}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1 font-medium">{s.subject.name}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1">{s.teacher.fullName}</td>
                        <td className="border border-[#B8C4CC] px-2 py-1">{s.room?.roomNumber ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    </YatraSathiShell>
  );
}
