export type DayOfWeek =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export type ScheduleStatus = "Published" | "Archived";

export type TeacherOption = {
  id: string;
  userId?: string;
  fullName: string;
  employeeCode: string;
  department: string;
  color: string | null;
  numericCode?: string | null;
  alphaCode?: string | null;
  phone?: string | null;
  whatsappNumber?: string | null;
  user?: {
    id: string;
    email: string;
    role: string;
    isActive: boolean;
  };
};

export type SubjectOption = {
  id: string;
  name: string;
  shortCode: string;
  color: string | null;
  category?: "Academic" | "Sports" | "Lab" | "NonAcademic" | null;
  maxConcurrentClasses?: number;
};

export type SubjectFormValues = {
  name: string;
  shortCode: string;
  color: string | null;
  category?: "Academic" | "Sports" | "Lab" | "NonAcademic";
  maxConcurrentClasses?: number;
};

export type RoomOption = {
  id: string;
  roomNumber: string;
  building: string;
  capacity: number;
  roomType: string;
  maxConcurrentClasses?: number;
};

export type RoomFormValues = {
  roomNumber: string;
  building: string;
  capacity: number;
  roomType: string;
  maxConcurrentClasses: number;
};

export type ClassOption = {
  id: string;
  name: string;
  section: string;
  academicYear: string;
  stream?: string | null;
  subStream?: string | null;
  classTeacherId?: string | null;
  gamesDayOfWeek?: DayOfWeek | null;
  gamesPeriodNumber?: number | null;
  gamesPeriodCount?: number | null;
};

export type ClassFormValues = {
  name: string;
  section: string;
  academicYear: string;
  stream?: string | null;
  subStream?: string | null;
  classTeacherId?: string | null;
  gamesDayOfWeek?: DayOfWeek | null;
  gamesPeriodNumber?: number | null;
  gamesPeriodCount?: number | null;
};

export type TimeSlotOption = {
  id: string;
  periodNumber: number;
  label: string;
  slotType: string;
  sortOrder: number;
  startTime: string;
  endTime: string;
  isBreak: boolean;
};

export type TimeSlotFormValues = {
  periodNumber: number;
  label: string;
  slotType: string;
  sortOrder: number;
  startTime: string;
  endTime: string;
  isBreak: boolean;
};

export type ScheduleEntry = {
  id: string;
  teacherId: string;
  classId: string;
  subjectId: string;
  roomId: string | null;
  timeSlotId: string;
  dayOfWeek: DayOfWeek;
  status: ScheduleStatus;
  isLocked: boolean;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  teacher: TeacherOption;
  class: ClassOption;
  subject: SubjectOption;
  room: RoomOption | null;
  timeSlot: TimeSlotOption;
};

export type ScheduleEntryUpdate = Partial<{
  teacherId: string;
  classId: string;
  subjectId: string;
  roomId: string | null;
  timeSlotId: string;
  dayOfWeek: DayOfWeek;
  status: ScheduleStatus;
  isLocked: boolean;
  notes: string | null;
}>;

export type ScheduleFormValues = {
  teacherId: string;
  subjectId: string;
  classId: string;
  roomId: string;
  timeSlotId: string;
  dayOfWeek: DayOfWeek;
  notes: string;
  reason: string;
  /** When true, the backend also creates the next consecutive period (Lab/Sports). */
  doubleBlock?: boolean;
};

export type ScheduleFilters = {
  teacherId?: string;
  classId?: string;
  roomId?: string;
  subjectId?: string;
  timeSlotId?: string;
  dayOfWeek?: DayOfWeek;
  status?: ScheduleStatus;
  limit?: number;
};

export type ScheduleRequestStatus = "Pending" | "Approved" | "Rejected";

export type ScheduleConflict = {
  type:
    | "SchoolClosed"
    | "BreakPeriod"
    | "DuplicateEntry"
    | "TeacherOverlap"
    | "RoomOverlap"
    | "ClassOverlap";
  message: string;
  scheduleId?: string;
  entity?: {
    id: string;
    label: string;
    kind: "teacher" | "room" | "class" | "timeSlot" | "school";
  };
};

export type ScheduleRequestEntry = {
  id: string;
  scheduleId: string | null;
  teacherId: string;
  proposedTeacherId: string | null;
  proposedClassId: string | null;
  proposedSubjectId: string | null;
  proposedRoomId: string | null;
  proposedTimeSlotId: string | null;
  proposedDayOfWeek: DayOfWeek | null;
  proposedNotes: string | null;
  reason: string;
  requestStatus: ScheduleRequestStatus;
  reviewedById: string | null;
  reviewedAt: string | null;
  comments: string | null;
  createdAt: string;
  teacher: TeacherOption;
  proposedTeacher: TeacherOption | null;
  proposedClass: ClassOption | null;
  proposedSubject: SubjectOption | null;
  proposedRoom: RoomOption | null;
  proposedTimeSlot: TimeSlotOption | null;
  schedule: ScheduleEntry | null;
  reviewedBy?: {
    id: string;
    email: string;
    role: string;
  } | null;
};

export type ScheduleRequestFilters = {
  requestStatus?: ScheduleRequestStatus;
  teacherId?: string;
};

export type NotificationEntry = {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "Info" | "Success" | "Warning" | "Danger" | "Schedule" | "Request" | "System";
  isRead: boolean;
  createdAt: string;
};

export type AuditLogEntry = {
  id: string;
  actorId: string;
  entity: string;
  entityId: string;
  action: string;
  previousData: unknown;
  newData: unknown;
  timestamp: string;
  actor?: {
    id: string;
    email: string;
    role: string;
  };
};
