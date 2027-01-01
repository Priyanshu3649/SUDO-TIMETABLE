import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { absencesApi, type AbsenceCreate } from "./absences-api";

const KEYS = {
  all: ["teacher-absences"] as const,
  byDate: (date: string) => ["teacher-absences", "date", date] as const,
  one: (id: string) => ["teacher-absences", id] as const,
};

export const useAbsences = (date?: string) =>
  useQuery({ queryKey: date ? KEYS.byDate(date) : KEYS.all, queryFn: () => absencesApi.list(date) });

export const useAbsence = (id: string) =>
  useQuery({ queryKey: KEYS.one(id), queryFn: () => absencesApi.get(id), enabled: Boolean(id) });

export const useCreateAbsence = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AbsenceCreate) => absencesApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
};

export const useCancelAbsence = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => absencesApi.cancel(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
};

export const useAffectedSchedules = (absenceId: string) =>
  useQuery({
    queryKey: ["absence-affected", absenceId],
    queryFn: () => absencesApi.getAffectedSchedules(absenceId),
    enabled: Boolean(absenceId),
  });
