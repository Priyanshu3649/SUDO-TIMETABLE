import { apiClient } from "@/lib/api";

export interface Substitution {
  id: string;
  schoolId: string;
  absenceId: string;
  originalTeacherId: string;
  substituteTeacherId: string | null;
  classId: string;
  subjectId: string;
  timeSlotId: string;
  dayOfWeek: string;
  substitutionDate: string;
  status: "Pending" | "Assigned" | "Unresolved" | "Cancelled" | "Completed";
  rankScore: number | null;
  assignmentMethod: string | null;
  notes: string | null;
  originalTeacher: { id: string; fullName: string; employeeCode: string };
  substituteTeacher: { id: string; fullName: string; employeeCode: string; phone?: string; whatsappNumber?: string } | null;
  absence?: { absenceDate: string; reason: string | null };
}

export interface SubstituteSuggestion {
  teacher: { id: string; fullName: string; employeeCode: string; department: string };
  score: number;
  qualifiedForSubject: boolean;
}

const BASE = "/api/substitutions";

export const substitutionsApi = {
  listByDate: (date?: string) =>
    apiClient.get<Substitution[]>(`${BASE}${date ? `?date=${date}` : ""}`),
  listByAbsence: (absenceId: string) =>
    apiClient.get<Substitution[]>(`${BASE}/by-absence/${absenceId}`),
  generate: (absenceId: string, autoAssign = true) =>
    apiClient.post<{ created: number; substitutions: Substitution[] }>(
      `${BASE}/generate/${absenceId}`,
      { autoAssign },
    ),
  assign: (id: string, substituteTeacherId: string, notes?: string) =>
    apiClient.put<Substitution>(`${BASE}/${id}/assign`, { substituteTeacherId, notes }),
  saveAssignments: (items: { substitutionId: string; substituteTeacherId: string; notes?: string }[]) =>
    apiClient.post<{ assigned: number; failed: number; results: { substitutionId: string; status: string; error?: string }[] }>(
      `${BASE}/save-assignments`,
      { items },
    ),
  getSuggestions: (id: string) =>
    apiClient.get<SubstituteSuggestion[]>(`${BASE}/${id}/suggestions`),
};
