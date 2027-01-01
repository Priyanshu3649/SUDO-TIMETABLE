import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { substitutionsApi } from "./substitutions-api";

const KEYS = {
  all: ["substitutions"] as const,
  byDate: (date: string) => ["substitutions", "date", date] as const,
  byAbsence: (id: string) => ["substitutions", "absence", id] as const,
  suggestions: (id: string) => ["substitutions", "suggestions", id] as const,
};

export const useSubstitutionsByDate = (date?: string) =>
  useQuery({
    queryKey: date ? KEYS.byDate(date) : KEYS.all,
    queryFn: () => substitutionsApi.listByDate(date),
  });

export const useSubstitutionsByAbsence = (absenceId: string) =>
  useQuery({
    queryKey: KEYS.byAbsence(absenceId),
    queryFn: () => substitutionsApi.listByAbsence(absenceId),
    enabled: Boolean(absenceId),
  });

export const useGenerateSubstitutions = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ absenceId, autoAssign }: { absenceId: string; autoAssign?: boolean }) =>
      substitutionsApi.generate(absenceId, autoAssign ?? true),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
  });
};

export const useAssignSubstitute = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      substituteTeacherId,
      notes,
    }: {
      id: string;
      substituteTeacherId: string;
      notes?: string;
    }) => substitutionsApi.assign(id, substituteTeacherId, notes),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
  });
};

export const useSaveSubstitutions = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (items: { substitutionId: string; substituteTeacherId: string; notes?: string }[]) =>
      substitutionsApi.saveAssignments(items),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
  });
};

export const useSubstituteSuggestions = (substitutionId: string) =>
  useQuery({
    queryKey: KEYS.suggestions(substitutionId),
    queryFn: () => substitutionsApi.getSuggestions(substitutionId),
    enabled: Boolean(substitutionId),
  });
