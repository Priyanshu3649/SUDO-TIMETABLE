import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { bellSchedulesApi, type BellScheduleCreate, type TimeBlockCreate } from "./bell-schedules-api";

const KEYS = {
  all: ["bell-schedules"] as const,
  one: (id: string) => ["bell-schedules", id] as const,
};

export const useBellSchedules = () =>
  useQuery({ queryKey: KEYS.all, queryFn: bellSchedulesApi.list });

export const useBellSchedule = (id: string) =>
  useQuery({ queryKey: KEYS.one(id), queryFn: () => bellSchedulesApi.get(id), enabled: Boolean(id) });

export const useCreateBellSchedule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BellScheduleCreate) => bellSchedulesApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
};

export const useUpdateBellSchedule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<BellScheduleCreate> }) =>
      bellSchedulesApi.update(id, data),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: KEYS.one(id) });
    },
  });
};

export const useDeleteBellSchedule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => bellSchedulesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
};

export const useCloneBellSchedule = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => bellSchedulesApi.clone(id, name),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
};

export const useAddTimeBlock = (bellScheduleId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: TimeBlockCreate) => bellSchedulesApi.addTimeBlock(bellScheduleId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: KEYS.one(bellScheduleId) });
    },
  });
};

export const useUpdateTimeBlock = (bellScheduleId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ blockId, data }: { blockId: string; data: Partial<TimeBlockCreate> }) =>
      bellSchedulesApi.updateTimeBlock(bellScheduleId, blockId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.one(bellScheduleId) });
    },
  });
};

export const useDeleteTimeBlock = (bellScheduleId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (blockId: string) => bellSchedulesApi.deleteTimeBlock(bellScheduleId, blockId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.one(bellScheduleId) });
    },
  });
};

export const useReorderTimeBlocks = (bellScheduleId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (blocks: { id: string; sortOrder: number }[]) =>
      bellSchedulesApi.reorderTimeBlocks(bellScheduleId, blocks),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.one(bellScheduleId) });
    },
  });
};

export const useSyncFromTimeSlots = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => bellSchedulesApi.syncFromTimeSlots(id),
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: KEYS.one(id) });
    },
  });
};
