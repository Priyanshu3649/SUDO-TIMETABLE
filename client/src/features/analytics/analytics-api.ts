import { apiClient } from "@/lib/api";

export interface DashboardStats {
  teachers: number;
  classes: number;
  subjects: number;
  rooms: number;
  scheduledPeriods: number;
  absencesToday: number;
  substitutionsAssigned: number;
  pendingSubstitutions: number;
  unresolvedSubstitutions: number;
  pendingApprovals: number;
  publishedTimetables: number;
}

export interface TeacherWorkload {
  id: string;
  fullName: string;
  department: string;
  employeeCode: string;
  numericCode: string | null;
  alphaCode: string | null;
  scheduledPeriods: number;
  substitutionsGiven: number;
  substitutionsTaken: number;
}

export interface RoomUtilization {
  id: string;
  roomNumber: string;
  roomType: string;
  capacity: number;
  occupiedSeats: number;
  scheduledPeriods: number;
  utilizationPct: number;
}

export interface SubstitutionFairness {
  id: string;
  fullName: string;
  department: string;
  numericCode: string | null;
  alphaCode: string | null;
  thisWeek: number;
  thisMonth: number;
  total: number;
}

export const analyticsApi = {
  dashboard: () => apiClient.get<DashboardStats>("/api/analytics/dashboard"),
  teacherWorkload: () => apiClient.get<TeacherWorkload[]>("/api/analytics/teacher-workload"),
  roomUtilization: () => apiClient.get<RoomUtilization[]>("/api/analytics/room-utilization"),
  substitutionFairness: () => apiClient.get<SubstitutionFairness[]>("/api/analytics/substitution-fairness"),
};
