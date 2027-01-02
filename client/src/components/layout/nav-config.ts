/**
 * SINGLE SOURCE OF TRUTH — Sudo Timetable Navigation
 *
 * Architecture:
 *   - TOP_MENUS   → permanent horizontal bar items (with hover dropdowns)
 *   - Each menu has sidebar groups → shown in vertical sidebar when category is active
 *
 * Rules:
 *   - Every route must belong to exactly one top-level category
 *   - Dropdown and sidebar must be derived from this config (no hardcoding in components)
 *   - roleVisibility controls who sees what; SuperAdmin/Admin always see everything
 */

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
  GraduationCap,
  Layers,
  LayoutDashboard,
  Settings,
  Shield,
  TrendingUp,
  Users,
  UserCircle,
  type LucideIcon,
} from "lucide-react";

import type { AuthRole } from "@/features/auth/auth-types";

export type NavItem = {
  id: string;
  label: string;
  href: string;
  icon?: LucideIcon;
  roles?: AuthRole[];         // undefined = all authenticated
};

export type DropdownGroup = {
  id: string;
  label?: string;             // group heading in dropdown (optional)
  items: NavItem[];
};

export type SidebarGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

export type TopMenu = {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;              // if set, clicking the top label navigates here
  roles?: AuthRole[];         // undefined = all authenticated
  dropdownGroups: DropdownGroup[];
  sidebarGroups: SidebarGroup[];
};

// Roles that are always treated as "full access" — no filtering for these
export const SUPER_ROLES: AuthRole[] = ["SuperAdmin", "PlatformAdmin", "Admin"];
const ADMIN: AuthRole[] = ["SchoolAdmin", "SchoolOwner", "Admin", "SuperAdmin", "PlatformAdmin"];
// Kept for future use when student/parent portals are added
export const SCHOOL_USERS: AuthRole[] = [
  "Teacher", "SchoolAdmin", "SchoolOwner", "Admin", "SuperAdmin", "PlatformAdmin",
];

export const TOP_MENUS: TopMenu[] = [

  /* ─────────────────── DASHBOARD ─────────────────── */
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/dashboard",
    dropdownGroups: [
      {
        id: "dash-main",
        items: [
          { id: "d-overview",  label: "Overview",        href: "/dashboard",      icon: LayoutDashboard },
          { id: "d-ai",        label: "AI Assistant",    href: "/ai",             icon: Bot },
          { id: "d-notif",     label: "Notifications",   href: "/notifications",  icon: Bell },
          { id: "d-profile",   label: "My Profile",      href: "/profile",        icon: UserCircle },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "dash-sg",
        label: "Overview",
        items: [
          { id: "ds-overview",  label: "Dashboard",      href: "/dashboard",     icon: LayoutDashboard },
          { id: "ds-ai",        label: "AI Assistant",   href: "/ai",            icon: Bot },
          { id: "ds-notif",     label: "Notifications",  href: "/notifications", icon: Bell },
          { id: "ds-profile",   label: "Profile",        href: "/profile",       icon: UserCircle },
          { id: "ds-settings",  label: "Settings",       href: "/settings",      icon: Settings },
        ],
      },
    ],
  },

  /* ─────────────────── TIMETABLE ─────────────────── */
  {
    id: "timetable",
    label: "Timetable",
    icon: CalendarDays,
    href: "/timetable-grid",
    dropdownGroups: [
      {
        id: "tt-gen",
        label: "Generation & Editing",
        items: [
          { id: "tt-grid",     label: "Interactive Grid",    href: "/timetable-grid",       icon: CalendarDays },
          { id: "tt-editor",   label: "Timetable Editor",    href: "/schedule",             icon: CalendarDays },
          { id: "tt-bells",    label: "Bell Schedules",      href: "/bell-schedules",       icon: Clock3,     roles: ADMIN },
          { id: "tt-versions", label: "Timetable Versions",  href: "/timetable-versions",   icon: ClipboardCheck, roles: ADMIN },
        ],
      },
      {
        id: "tt-workflow",
        label: "Governance",
        items: [
          { id: "tt-approvals",label: "Approvals",           href: "/approvals",            icon: CheckCircle, roles: ADMIN },
          { id: "tt-history",  label: "Change History",      href: "/requests/history",     icon: FileClock },
          { id: "tt-myrequests",label:"My Requests",         href: "/requests",             icon: FileClock,  roles: ["Teacher"] },
          { id: "tt-leaves",    label: "Leave Requests",     href: "/teacher-leaves",       icon: CalendarDays, roles: ["Teacher"] },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "tt-gen-sg",
        label: "Generation & Editing",
        items: [
          { id: "tts-grid",     label: "Interactive Grid",   href: "/timetable-grid",     icon: CalendarDays },
          { id: "tts-editor",   label: "Timetable Editor",   href: "/schedule",           icon: CalendarDays },
          { id: "tts-bells",    label: "Bell Schedules",     href: "/bell-schedules",     icon: Clock3,     roles: ADMIN },
          { id: "tts-versions", label: "Versions",           href: "/timetable-versions", icon: ClipboardCheck, roles: ADMIN },
        ],
      },
      {
        id: "tt-workflow-sg",
        label: "Governance",
        items: [
          { id: "tts-approvals",label: "Approvals",          href: "/approvals",          icon: CheckCircle, roles: ADMIN },
          { id: "tts-history",  label: "Change History",     href: "/requests/history",   icon: FileClock },
          { id: "tts-myrequests",label:"My Requests",        href: "/requests",           icon: FileClock,  roles: ["Teacher"] },
          { id: "tts-leaves",    label: "Leave Requests",    href: "/teacher-leaves",     icon: CalendarDays, roles: ["Teacher"] },
        ],
      },
    ],
  },

  /* ─────────────────── ACADEMICS ─────────────────── */
  {
    id: "academics",
    label: "Academics",
    icon: BookOpen,
    href: "/classes",
    roles: ["PersonalTeacher", ...ADMIN],
    dropdownGroups: [
      {
        id: "ac-structure",
        label: "Academic Structure",
        items: [
          { id: "ac-years",    label: "Academic Years",     href: "/academic-years",   icon: CalendarDays, roles: ADMIN },
          { id: "ac-depts",    label: "Departments",        href: "/departments",      icon: Building2,    roles: ADMIN },
          { id: "ac-classes",  label: "Classes & Sections", href: "/classes",          icon: GraduationCap },
          { id: "ac-subjects", label: "Subjects",           href: "/subjects",         icon: BookOpen },
          { id: "ac-timeslots",label: "Time Slots",         href: "/time-slots",       icon: Clock3 },
        ],
      },
      {
        id: "ac-planning",
        label: "Academic Planning",
        items: [
          { id: "ac-syllabus", label: "Syllabus Progress",  href: "/syllabus",         icon: TrendingUp,   roles: ADMIN },
          { id: "ac-calendar", label: "School Calendar",    href: "/calendar",         icon: CalendarDays, roles: ADMIN },
        ],
      },
      {
        id: "ac-mapping",
        label: "Academic Setup",
        items: [
          { id: "ac-alloc",  label: "Subject–Class Mapping", href: "/subject-allocations", icon: ClipboardCheck, roles: ADMIN },
          { id: "ac-assign", label: "Teacher Assignment",    href: "/teacher-assignments", icon: Users,          roles: ADMIN },
          { id: "ac-elect",  label: "Elective Baskets",      href: "/elective-baskets",    icon: Layers,        roles: ADMIN },
          { id: "ac-import", label: "Import Data",           href: "/import-data",        icon: ClipboardCheck, roles: ADMIN },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "ac-structure-sg",
        label: "Academic Structure",
        items: [
          { id: "acs-years",   label: "Academic Years",     href: "/academic-years",   icon: CalendarDays, roles: ADMIN },
          { id: "acs-depts",   label: "Departments",        href: "/departments",      icon: Building2,    roles: ADMIN },
          { id: "acs-classes", label: "Classes",            href: "/classes",          icon: GraduationCap },
          { id: "acs-subjects",label: "Subjects",           href: "/subjects",         icon: BookOpen },
          { id: "acs-slots",   label: "Time Slots",         href: "/time-slots",       icon: Clock3 },
        ],
      },
      {
        id: "ac-planning-sg",
        label: "Academic Planning",
        items: [
          { id: "acs-syllabus",label: "Syllabus Progress",  href: "/syllabus",         icon: TrendingUp,   roles: ADMIN },
          { id: "acs-calendar",label: "School Calendar",    href: "/calendar",         icon: CalendarDays, roles: ADMIN },
        ],
      },
      {
        id: "ac-mapping-sg",
        label: "Academic Setup",
        items: [
          { id: "acs-alloc",  label: "Subject–Class Mapping", href: "/subject-allocations", icon: ClipboardCheck, roles: ADMIN },
          { id: "acs-assign", label: "Teacher Assignment",    href: "/teacher-assignments", icon: Users,          roles: ADMIN },
          { id: "acs-elect",  label: "Elective Baskets",      href: "/elective-baskets",    icon: Layers,        roles: ADMIN },
          { id: "acs-import", label: "Import Data",           href: "/import-data",        icon: ClipboardCheck, roles: ADMIN },
        ],
      },
    ],
  },

  /* ─────────────────── TEACHERS ─────────────────── */
  {
    id: "teachers",
    label: "Teachers",
    icon: Users,
    href: "/teachers",
    roles: ADMIN,
    dropdownGroups: [
      {
        id: "tc-mgmt",
        label: "Teacher Management",
        items: [
          { id: "tc-list",    label: "Teacher Directory",   href: "/teachers",        icon: Users },
          { id: "tc-leaves",  label: "Leave Requests",      href: "/teacher-leaves",  icon: CalendarDays },
        ],
      },
      {
        id: "tc-ops",
        label: "Daily Operations",
        items: [
          { id: "tc-abs",    label: "Teacher Absences",    href: "/absences",         icon: AlertTriangle },
          { id: "tc-subs",   label: "Substitutions",       href: "/substitutions",    icon: CheckCircle },
          { id: "tc-extra",  label: "Extra Lectures",      href: "/extra-lectures",   icon: BookOpen },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "tc-mgmt-sg",
        label: "Management",
        items: [
          { id: "tcs-list",   label: "Teacher Directory",  href: "/teachers",        icon: Users },
          { id: "tcs-leaves", label: "Leave Requests",     href: "/teacher-leaves",  icon: CalendarDays },
        ],
      },
      {
        id: "tc-ops-sg",
        label: "Daily Operations",
        items: [
          { id: "tcs-abs",   label: "Absences",            href: "/absences",        icon: AlertTriangle },
          { id: "tcs-subs",  label: "Substitutions",       href: "/substitutions",   icon: CheckCircle },
          { id: "tcs-extra", label: "Extra Lectures",      href: "/extra-lectures",  icon: BookOpen },
        ],
      },
    ],
  },

  /* ─────────────────── OPERATIONS ─────────────────── */
  {
    id: "operations",
    label: "Operations",
    icon: ClipboardCheck,
    href: "/absences",
    roles: ADMIN,
    dropdownGroups: [
      {
        id: "ops-daily",
        label: "Daily Operations",
        items: [
          { id: "ops-abs",      label: "Absence Management",  href: "/absences",        icon: AlertTriangle },
          { id: "ops-subs",     label: "Substitutions",       href: "/substitutions",   icon: CheckCircle },
          { id: "ops-extra",    label: "Extra Lectures",      href: "/extra-lectures",  icon: BookOpen },
          { id: "ops-approvals",label: "Pending Approvals",   href: "/approvals",       icon: ClipboardCheck },
        ],
      },
      {
        id: "ops-school",
        label: "School Operations",
        items: [
          { id: "ops-calendar", label: "School Calendar",     href: "/calendar",        icon: CalendarDays },
          { id: "ops-notif",    label: "Notifications",       href: "/notifications",   icon: Bell },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "ops-daily-sg",
        label: "Daily Operations",
        items: [
          { id: "opss-abs",     label: "Absence Management",  href: "/absences",        icon: AlertTriangle },
          { id: "opss-subs",    label: "Substitutions",       href: "/substitutions",   icon: CheckCircle },
          { id: "opss-extra",   label: "Extra Lectures",      href: "/extra-lectures",  icon: BookOpen },
          { id: "opss-approvals",label:"Approvals",           href: "/approvals",       icon: ClipboardCheck },
        ],
      },
      {
        id: "ops-school-sg",
        label: "School Operations",
        items: [
          { id: "opss-calendar",label: "School Calendar",    href: "/calendar",         icon: CalendarDays },
          { id: "opss-notif",   label: "Notifications",      href: "/notifications",    icon: Bell },
        ],
      },
    ],
  },

  /* ─────────────────── RESOURCES ─────────────────── */
  {
    id: "resources",
    label: "Resources",
    icon: DoorOpen,
    href: "/rooms",
    roles: ["PersonalTeacher", ...ADMIN],
    dropdownGroups: [
      {
        id: "rs-infra",
        label: "Infrastructure",
        items: [
          { id: "rs-rooms", label: "Rooms & Laboratories", href: "/rooms", icon: DoorOpen },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "rs-infra-sg",
        label: "Infrastructure",
        items: [
          { id: "rss-rooms", label: "Rooms & Laboratories", href: "/rooms", icon: DoorOpen },
        ],
      },
    ],
  },

  /* ─────────────────── REPORTS ─────────────────── */
  {
    id: "reports",
    label: "Reports",
    icon: BarChart3,
    href: "/analytics",
    roles: ADMIN,
    dropdownGroups: [
      {
        id: "rp-dash",
        label: "Dashboards",
        items: [
          { id: "rp-analytics",  label: "Analytics Dashboard", href: "/analytics", icon: BarChart3 },
        ],
      },
      {
        id: "rp-reports",
        label: "Reports",
        items: [
          { id: "rp-allreports", label: "All Reports",          href: "/reports",   icon: BarChart3 },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "rp-dash-sg",
        label: "Dashboards",
        items: [
          { id: "rps-analytics", label: "Analytics Dashboard",  href: "/analytics", icon: BarChart3 },
        ],
      },
      {
        id: "rp-reports-sg",
        label: "Reports",
        items: [
          { id: "rps-reports",   label: "All Reports",          href: "/reports",   icon: BarChart3 },
        ],
      },
    ],
  },

  /* ─────────────────── ADMINISTRATION ─────────────────── */
  {
    id: "admin",
    label: "Admin",
    icon: Shield,
    href: "/admin",
    roles: ADMIN,
    dropdownGroups: [
      {
        id: "adm-mgmt",
        label: "Administration",
        items: [
          { id: "adm-rbac",    label: "Permissions (RBAC)",   href: "/rbac",            icon: Shield },
          { id: "adm-constraints", label: "Constraint Registry", href: "/constraints", icon: Settings },
          { id: "adm-repair",  label: "Repair & Quality Audit", href: "/repair",        icon: Settings },
          { id: "adm-exams",   label: "Exam Timetable",       href: "/exams",           icon: Settings },
          { id: "adm-duties",  label: "Break Duties",         href: "/duties",          icon: Users },
          { id: "adm-swaps",   label: "Peer Swaps & Notes",   href: "/swaps",           icon: Users },
          { id: "adm-admin",   label: "Admin Panel",          href: "/admin",           icon: Settings },
          { id: "adm-users",   label: "User Management",      href: "/user-management", icon: Users,    roles: ["PlatformAdmin","SuperAdmin"] },
          { id: "adm-system",  label: "System Settings",      href: "/system-settings", icon: Settings, roles: ["PlatformAdmin","SuperAdmin"] },
          { id: "adm-platform",label: "Platform Overview",    href: "/platform",        icon: Building2,roles: ["PlatformAdmin","SuperAdmin"] },
        ],
      },
    ],
    sidebarGroups: [
      {
        id: "adm-sg",
        label: "Administration",
        items: [
          { id: "adms-rbac",        label: "Permissions (RBAC)",     href: "/rbac",            icon: Shield },
          { id: "adms-constraints", label: "Constraint Registry",    href: "/constraints",     icon: Settings },
          { id: "adms-repair",      label: "Repair & Quality Audit", href: "/repair",          icon: Settings },
          { id: "adms-exams",       label: "Exam Timetable",         href: "/exams",           icon: Settings },
          { id: "adms-duties",      label: "Break Duties",           href: "/duties",          icon: Users },
          { id: "adms-swaps",       label: "Peer Swaps & Notes",     href: "/swaps",           icon: Users },
          { id: "adms-admin",       label: "Admin Panel",            href: "/admin",           icon: Settings },
          { id: "adms-users",       label: "User Management",        href: "/user-management", icon: Users,    roles: ["PlatformAdmin","SuperAdmin"] },
          { id: "adms-system",      label: "System Settings",        href: "/system-settings", icon: Settings, roles: ["PlatformAdmin","SuperAdmin"] },
          { id: "adms-platform",    label: "Platform Overview",      href: "/platform",        icon: Building2,roles: ["PlatformAdmin","SuperAdmin"] },
        ],
      },
    ],
  },
];

/* ─── Route → category mapping ─── */
const ROUTE_TO_MENU: Record<string, string> = {
  "/dashboard": "dashboard",
  "/ai": "dashboard",
  "/notifications": "dashboard",
  "/profile": "dashboard",
  "/settings": "dashboard",
  "/schedule": "timetable",
  "/timetable-grid": "timetable",
  "/bell-schedules": "timetable",
  "/timetable-versions": "timetable",
  "/approvals": "timetable",
  "/requests": "timetable",
  "/requests/history": "timetable",
  "/academic-years": "academics",
  "/departments": "academics",
  "/classes": "academics",
  "/subjects": "academics",
  "/time-slots": "academics",
  "/subject-allocations": "academics",
  "/teacher-assignments": "academics",
  "/elective-baskets": "academics",
  "/import-data": "academics",
  "/syllabus": "academics",
  "/calendar": "academics",
  "/teachers": "teachers",
  "/teacher-leaves": "teachers",
  "/absences": "operations",
  "/substitutions": "operations",
  "/extra-lectures": "operations",
  "/rooms": "resources",
  "/analytics": "reports",
  "/reports": "reports",
  "/rbac": "admin",
  "/constraints": "admin",
  "/repair": "admin",
  "/exams": "admin",
  "/duties": "admin",
  "/swaps": "admin",
  "/parent-portal": "dashboard",
  "/admin": "admin",
  "/user-management": "admin",
  "/system-settings": "admin",
  "/platform": "admin",
};

export function getActiveMenuId(pathname: string): string {
  if (ROUTE_TO_MENU[pathname]) return ROUTE_TO_MENU[pathname]!;
  // Prefix match
  for (const [route, menuId] of Object.entries(ROUTE_TO_MENU)) {
    if (pathname.startsWith(route + "/")) return menuId;
  }
  return "dashboard";
}

/** Returns true if the role should bypass all role filters (SuperAdmin/Admin) */
export function isSuperRole(role: AuthRole | null | undefined): boolean {
  return Boolean(role && SUPER_ROLES.includes(role));
}

/** Filter nav items by role — SuperAdmin always passes */
export function filterByRole(items: NavItem[], role: AuthRole | null | undefined): NavItem[] {
  if (!role) return [];
  if (isSuperRole(role)) return items;
  return items.filter((item) => !item.roles || item.roles.includes(role));
}

/** Filter top-level menus by role — SuperAdmin sees all */
export function filterMenusByRole(menus: TopMenu[], role: AuthRole | null | undefined): TopMenu[] {
  if (!role) return [];
  if (isSuperRole(role)) return menus;
  return menus.filter((m) => !m.roles || m.roles.includes(role));
}

/** Filter dropdown groups — remove empty groups */
export function filterDropdownGroups(groups: DropdownGroup[], role: AuthRole | null | undefined): DropdownGroup[] {
  if (isSuperRole(role)) return groups;
  return groups
    .map((g) => ({ ...g, items: filterByRole(g.items, role) }))
    .filter((g) => g.items.length > 0);
}

/** Filter sidebar groups — remove empty groups */
export function filterSidebarGroups(groups: SidebarGroup[], role: AuthRole | null | undefined): SidebarGroup[] {
  if (isSuperRole(role)) return groups;
  return groups
    .map((g) => ({ ...g, items: filterByRole(g.items, role) }))
    .filter((g) => g.items.length > 0);
}
