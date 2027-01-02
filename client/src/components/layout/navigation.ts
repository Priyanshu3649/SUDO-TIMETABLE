import { appRoutes } from "@school-scheduler/shared";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Building2,
  CalendarDays,
  CheckCircle,
  ClipboardCheck,
  Clock3,
  DoorOpen,
  FileClock,
  History,
  LayoutDashboard,
  Settings,
  Shield,
  SlidersHorizontal,
  TrendingUp,
  Users,
  UserCircle,
  type LucideIcon,
} from "lucide-react";

import type { AuthRole } from "@/features/auth/auth-types";

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: AuthRole[];
};

const ADMIN: AuthRole[] = [
  "SchoolAdmin",
  "SchoolOwner",
  "Admin",
  "SuperAdmin",
  "Principal",
  "VicePrincipal",
];
const ALL: AuthRole[] = [
  "PersonalTeacher",
  "Teacher",
  "SchoolAdmin",
  "SchoolOwner",
  "PlatformAdmin",
  "Admin",
  "SuperAdmin",
  "Principal",
  "VicePrincipal",
];
const PERSONAL_AND_ADMIN: AuthRole[] = ["PersonalTeacher", ...ADMIN];

export const primaryNavigation: NavigationItem[] = [
  { href: appRoutes.dashboard, icon: LayoutDashboard, label: "Dashboard", roles: ALL },
  { href: appRoutes.schedule, icon: CalendarDays, label: "Timetable", roles: ALL },
  { href: "/timetable-grid", icon: CalendarDays, label: "Interactive Grid", roles: ALL },
  { href: appRoutes.teachers, icon: Users, label: "Teachers", roles: ADMIN },
  { href: "/departments", icon: Building2, label: "Departments", roles: ADMIN },
  { href: appRoutes.classes, icon: BookOpen, label: "Classes", roles: PERSONAL_AND_ADMIN },
  { href: appRoutes.subjects, icon: BookOpen, label: "Subjects", roles: PERSONAL_AND_ADMIN },
  { href: "/subject-allocations", icon: BookOpen, label: "Subject Allocation", roles: ADMIN },
  { href: "/teacher-assignments", icon: Users, label: "Teacher Assignment", roles: ADMIN },
  { href: appRoutes.rooms, icon: DoorOpen, label: "Rooms", roles: PERSONAL_AND_ADMIN },
  { href: appRoutes.timeSlots, icon: Clock3, label: "Time Slots", roles: PERSONAL_AND_ADMIN },
  { href: appRoutes.bellSchedules, icon: Clock3, label: "Bell Schedules", roles: ADMIN },
  { href: "/academic-years", icon: CalendarDays, label: "Academic Years", roles: ADMIN },
  { href: "/calendar", icon: CalendarDays, label: "School Calendar", roles: ADMIN },
  { href: appRoutes.absences, icon: AlertTriangle, label: "Teacher Absences", roles: ADMIN },
  { href: appRoutes.substitutions, icon: CheckCircle, label: "Substitutions", roles: ADMIN },
  { href: "/teacher-leaves", icon: CalendarDays, label: "Leave Management", roles: [...ADMIN, "Teacher"] },
  { href: "/extra-lectures", icon: BookOpen, label: "Extra Lectures", roles: ADMIN },
  { href: "/syllabus", icon: TrendingUp, label: "Syllabus Progress", roles: ADMIN },
  { href: appRoutes.pendingApprovals, icon: ClipboardCheck, label: "Approvals", roles: ADMIN },
  { href: appRoutes.myRequests, icon: FileClock, label: "My Requests", roles: ["Teacher"] },
  { href: appRoutes.requestHistory, icon: History, label: "History", roles: ["Teacher", ...ADMIN] },
  { href: appRoutes.analytics, icon: BarChart3, label: "Analytics", roles: ADMIN },
  { href: "/reports", icon: BarChart3, label: "Reports", roles: ADMIN },
  { href: "/rbac", icon: Shield, label: "Permissions (RBAC)", roles: ADMIN },
  { href: "/student-portal", icon: UserCircle, label: "Student Portal", roles: PERSONAL_AND_ADMIN },
  { href: "/ai", icon: Bot, label: "AI Assistant", roles: ALL },
  { href: appRoutes.notifications, icon: Bell, label: "Notifications", roles: ALL },
  { href: appRoutes.admin, icon: Shield, label: "Admin", roles: ADMIN },
  { href: appRoutes.createSchool, icon: Building2, label: "Create Institution", roles: ALL },
  { href: appRoutes.platform, icon: Building2, label: "Platform", roles: ["PlatformAdmin", "SuperAdmin"] },
  { href: appRoutes.userManagement, icon: Users, label: "User Management", roles: ["PlatformAdmin", "SuperAdmin"] },
  { href: appRoutes.systemSettings, icon: SlidersHorizontal, label: "System Settings", roles: ["PlatformAdmin", "SuperAdmin"] },
  { href: appRoutes.settings, icon: Settings, label: "Settings", roles: ALL },
];

export const getNavigationForRole = (
  role: AuthRole | null | undefined,
): NavigationItem[] =>
  role ? primaryNavigation.filter((item) => item.roles.includes(role)) : [];

const personalNavigationOrder = [
  "Dashboard",
  "Timetable",
  "Classes",
  "Rooms",
  "Subjects",
  "Time Slots",
  "Notifications",
  "AI Assistant",
  "Create Institution",
  "Settings",
];

export const getNavigationForWorkspace = ({
  activeSchoolId,
  membershipRole,
}: {
  activeSchoolId: string | null;
  membershipRole: AuthRole | null | undefined;
  userRole?: AuthRole | null | undefined;
}): NavigationItem[] => {
  if (!activeSchoolId) {
    return personalNavigationOrder
      .map((label) => primaryNavigation.find((item) => item.label === label))
      .filter((item): item is NavigationItem => Boolean(item));
  }

  return getNavigationForRole(membershipRole);
};

export const getMobileNavigationForRole = (
  role: AuthRole | null | undefined,
  navigation = getNavigationForRole(role),
): NavigationItem[] => {
  const preferredLabels =
    role === "Teacher"
      ? ["Dashboard", "Timetable", "My Requests"]
      : role === "PersonalTeacher"
        ? ["Dashboard", "Timetable", "Settings"]
        : role === "SuperAdmin" || role === "PlatformAdmin"
          ? ["Dashboard", "Approvals", "Analytics"]
          : ["Dashboard", "Approvals", "Timetable"];

  return [
    ...preferredLabels
      .map((label) => navigation.find((item) => item.label === label))
      .filter((item): item is NavigationItem => Boolean(item)),
    {
      label: "Profile",
      href: appRoutes.profile,
      icon: UserCircle,
      roles: [
        "PersonalTeacher",
        "Teacher",
        "SchoolAdmin",
        "SchoolOwner",
        "PlatformAdmin",
        "Admin",
        "SuperAdmin",
        "Principal",
        "VicePrincipal",
      ],
    },
  ];
};
