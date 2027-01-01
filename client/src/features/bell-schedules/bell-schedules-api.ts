import { apiClient } from "@/lib/api";

export interface BellTimeBlock {
  id: string;
  bellScheduleId: string;
  label: string;
  blockType: string;
  periodNumber: number | null;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  sortOrder: number;
  isBreak: boolean;
  isSchedulable: boolean;
  isFixed: boolean;
}

export interface BellSchedule {
  id: string;
  schoolId: string;
  name: string;
  description: string | null;
  templateType: string;
  isActive: boolean;
  isDefault: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  applicableDays: string;
  timeBlocks: BellTimeBlock[];
  createdAt: string;
  updatedAt: string;
}

export type BellScheduleCreate = {
  name: string;
  description?: string | null;
  templateType?: string;
  isActive?: boolean;
  isDefault?: boolean;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  applicableDays?: string[];
};

export type TimeBlockCreate = {
  label: string;
  blockType?: string;
  periodNumber?: number | null;
  startTime: string;
  endTime: string;
  sortOrder?: number;
  isBreak?: boolean;
  isSchedulable?: boolean;
  isFixed?: boolean;
};

const BASE = "/api/bell-schedules";

export const bellSchedulesApi = {
  list: () => apiClient.get<BellSchedule[]>(BASE),
  get: (id: string) => apiClient.get<BellSchedule>(`${BASE}/${id}`),
  create: (data: BellScheduleCreate) => apiClient.post<BellSchedule>(BASE, data),
  update: (id: string, data: Partial<BellScheduleCreate>) =>
    apiClient.put<BellSchedule>(`${BASE}/${id}`, data),
  delete: (id: string) => apiClient.delete<{ deleted: boolean }>(`${BASE}/${id}`),
  clone: (id: string, name: string) =>
    apiClient.post<BellSchedule>(`${BASE}/${id}/clone`, { name }),
  addTimeBlock: (id: string, data: TimeBlockCreate) =>
    apiClient.post<BellTimeBlock>(`${BASE}/${id}/time-blocks`, data),
  updateTimeBlock: (id: string, blockId: string, data: Partial<TimeBlockCreate>) =>
    apiClient.put<BellTimeBlock>(`${BASE}/${id}/time-blocks/${blockId}`, data),
  deleteTimeBlock: (id: string, blockId: string) =>
    apiClient.delete<{ deleted: boolean }>(`${BASE}/${id}/time-blocks/${blockId}`),
  reorderTimeBlocks: (id: string, blocks: { id: string; sortOrder: number }[]) =>
    apiClient.put<BellSchedule>(`${BASE}/${id}/time-blocks/reorder`, { blocks }),
  syncFromTimeSlots: (id: string) =>
    apiClient.post<BellSchedule>(`${BASE}/${id}/sync-from-timeslots`, {}),
};
