import { useQuery } from "@tanstack/react-query";
import { analyticsApi } from "./analytics-api";

export const useDashboardStats = () =>
  useQuery({ queryKey: ["analytics", "dashboard"], queryFn: analyticsApi.dashboard, refetchInterval: 30_000 });

export const useTeacherWorkload = () =>
  useQuery({ queryKey: ["analytics", "teacher-workload"], queryFn: analyticsApi.teacherWorkload });

export const useRoomUtilization = () =>
  useQuery({ queryKey: ["analytics", "room-utilization"], queryFn: analyticsApi.roomUtilization });

export const useSubstitutionFairness = () =>
  useQuery({ queryKey: ["analytics", "substitution-fairness"], queryFn: analyticsApi.substitutionFairness });
