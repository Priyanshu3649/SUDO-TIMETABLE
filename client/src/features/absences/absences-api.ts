import { apiClient } from "@/lib/api";

export interface TeacherAbsence {
  id: string;
  schoolId: string;
  teacherId: string;
  absenceDate: string;
  absenceType: "FullDay" | "HalfDay" | "SelectedPeriods";
  affectedPeriods: unknown | null;
  reason: string | null;
  isCancelled: boolean;
  teacher: {
    id: string;
    fullName: string;
    employeeCode: string;
    numericCode: string | null;
    alphaCode: string | null;
    department: string;
    phone: string | null;
    whatsappNumber: string | null;
  };
  createdAt: string;
}

export type AbsenceCreate = {
  teacherId: string;
  absenceDate: string;
  absenceType?: "FullDay" | "HalfDay" | "SelectedPeriods";
  affectedPeriods?: string[];
  reason?: string | null;
};

const BASE = "/api/teacher-absences";

export const absencesApi = {
  list: (date?: string) =>
    apiClient.get<TeacherAbsence[]>(`${BASE}${date ? `?date=${date}` : ""}`),
  get: (id: string) => apiClient.get<TeacherAbsence>(`${BASE}/${id}`),
  create: (data: AbsenceCreate) => apiClient.post<TeacherAbsence>(BASE, data),
  cancel: (id: string) => apiClient.delete<TeacherAbsence>(`${BASE}/${id}`),
  getAffectedSchedules: (id: string) => apiClient.get<unknown[]>(`${BASE}/${id}/affected-schedules`),
};
