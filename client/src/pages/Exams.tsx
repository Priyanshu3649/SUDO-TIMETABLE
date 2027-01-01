import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface ExamRow {
  id: string;
  title: string;
  examDate: string;
  startTime: string;
  endTime: string;
  classId?: string | null;
  subjectId?: string | null;
  roomId?: string | null;
  invigilatorId?: string | null;
  notes?: string | null;
}

export function ExamsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("12:00");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [invigilatorId, setInvigilatorId] = useState("");

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ["exams"],
    queryFn: () => apiRequest<ExamRow[]>("/api/exams"),
  });
  const { data: classes = [] } = useQuery({
    queryKey: ["classes-list"],
    queryFn: () => apiRequest<Array<{ id: string; name: string; section: string }>>("/api/classes"),
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-list"],
    queryFn: () => apiRequest<Array<{ id: string; name: string; shortCode: string }>>("/api/subjects"),
  });
  const { data: rooms = [] } = useQuery({
    queryKey: ["rooms-list"],
    queryFn: () => apiRequest<Array<{ id: string; roomNumber: string }>>("/api/rooms"),
  });
  const { data: teachers = [] } = useQuery({
    queryKey: ["teachers-list"],
    queryFn: () => apiRequest<Array<{ id: string; fullName: string }>>("/api/teachers"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest("/api/exams", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim() || "Term Examination",
          examDate,
          startTime,
          endTime,
          classId: classId || undefined,
          subjectId: subjectId || undefined,
          roomId: roomId || undefined,
          invigilatorId: invigilatorId || undefined,
        }),
      }),
    onSuccess: () => {
      setTitle("");
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
      showToast({ title: "Exam slot scheduled", variant: "success" });
    },
    onError: (e: Error) => showToast({ title: "Failed", description: e.message, variant: "error" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/api/exams/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["exams"] });
      showToast({ title: "Exam removed", variant: "success" });
    },
  });

  const classMap = new Map(classes.map((c) => [c.id, `${c.name}-${c.section}`]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const roomMap = new Map(rooms.map((r) => [r.id, r.roomNumber]));
  const teacherMap = new Map(teachers.map((t) => [t.id, t.fullName]));

  return (
    <YatraSathiShell footerText={`Examination Timetable | ${exams.length} scheduled exam(s)`}>
      <div className="space-y-3">
        <div className="border border-[#B8C4CC] bg-white p-3">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#2454D7]">
            Schedule Examination Slot
          </h2>
          <div className="grid gap-2 text-xs sm:grid-cols-4">
            <input
              className="border border-[#B8C4CC] px-2 py-1"
              placeholder="Exam title (e.g. Half-Yearly Math)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              type="date"
              className="border border-[#B8C4CC] px-2 py-1"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
            />
            <div className="flex gap-1">
              <input type="time" className="w-1/2 border border-[#B8C4CC] px-2 py-1" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              <input type="time" className="w-1/2 border border-[#B8C4CC] px-2 py-1" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
            <select className="border border-[#B8C4CC] px-2 py-1" value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">All / Select Class</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}-{c.section}</option>)}
            </select>
            <select className="border border-[#B8C4CC] px-2 py-1" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Select Subject</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.shortCode})</option>)}
            </select>
            <select className="border border-[#B8C4CC] px-2 py-1" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
              <option value="">Select Room</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.roomNumber}</option>)}
            </select>
            <select className="border border-[#B8C4CC] px-2 py-1" value={invigilatorId} onChange={(e) => setInvigilatorId(e.target.value)}>
              <option value="">Select Invigilator</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
            </select>
            <button
              type="button"
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="flex items-center justify-center gap-1 bg-[#2454D7] px-3 py-1 font-semibold text-white hover:bg-[#1a3fa0] disabled:opacity-50"
            >
              <Plus size={13} /> Add Exam
            </button>
          </div>
        </div>

        <div className="border border-[#B8C4CC] bg-white">
          <div className="bg-[#2454D7] px-3 py-1.5 text-xs font-semibold text-white">
            Examination Schedule
          </div>
          {isLoading ? (
            <div className="p-4 text-xs text-gray-500">Loading exams...</div>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#D9D9D9] text-left">
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Title</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Date</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Time</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Class</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Subject</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Room</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5">Invigilator</th>
                  <th className="border border-[#B8C4CC] px-2 py-1.5 w-16">Action</th>
                </tr>
              </thead>
              <tbody>
                {exams.length === 0 ? (
                  <tr><td colSpan={8} className="p-4 text-center text-gray-500">No examinations scheduled yet.</td></tr>
                ) : exams.map((e) => (
                  <tr key={e.id} className="border-b border-[#D9D9D9]">
                    <td className="border border-[#B8C4CC] px-2 py-1 font-medium">{e.title}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{String(e.examDate).slice(0, 10)}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{e.startTime}–{e.endTime}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{e.classId ? classMap.get(e.classId) ?? "—" : "All"}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{e.subjectId ? subjectMap.get(e.subjectId) ?? "—" : "—"}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{e.roomId ? roomMap.get(e.roomId) ?? "—" : "—"}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1">{e.invigilatorId ? teacherMap.get(e.invigilatorId) ?? "—" : "—"}</td>
                    <td className="border border-[#B8C4CC] px-2 py-1 text-center">
                      <button type="button" onClick={() => deleteMutation.mutate(e.id)} className="text-red-600 hover:text-red-800">
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </YatraSathiShell>
  );
}
