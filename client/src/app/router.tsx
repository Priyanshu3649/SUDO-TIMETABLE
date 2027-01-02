import { appRoutes } from "@school-scheduler/shared";
import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter } from "react-router";

import { AppShell } from "@/components/layout/app-shell";
import { ProtectedRoute, RoleGuard, RootRedirect } from "@/features/auth/auth-guards";
import { LoadingPage } from "@/pages/Loading";

// Core pages
const AdminPage = lazy(() => import("@/pages/Admin").then(m => ({ default: m.AdminPage })));
const ClassesPage = lazy(() => import("@/pages/Classes").then(m => ({ default: m.ClassesPage })));
const ClassDetailsPage = lazy(() => import("@/pages/ClassDetails").then(m => ({ default: m.ClassDetailsPage })));
const InteractiveTimetablePage = lazy(() => import("@/pages/InteractiveTimetable").then(m => ({ default: m.InteractiveTimetablePage })));
const SubjectAllocationsPage = lazy(() => import("@/pages/SubjectAllocations").then(m => ({ default: m.SubjectAllocationsPage })));
const TeacherAssignmentsPage = lazy(() => import("@/pages/TeacherAssignments").then(m => ({ default: m.TeacherAssignmentsPage })));
const CreateSchoolPage = lazy(() => import("@/pages/CreateSchool").then(m => ({ default: m.CreateSchoolPage })));
const DashboardPage = lazy(() => import("@/pages/Dashboard").then(m => ({ default: m.DashboardPage })));
const DmcaPage = lazy(() => import("@/pages/Dmca").then(m => ({ default: m.DmcaPage })));
const ForbiddenPage = lazy(() => import("@/pages/Forbidden").then(m => ({ default: m.ForbiddenPage })));
const GoogleAuthCallbackPage = lazy(() => import("@/pages/GoogleAuthCallback").then(m => ({ default: m.GoogleAuthCallbackPage })));
const LoginPage = lazy(() => import("@/pages/Login").then(m => ({ default: m.LoginPage })));
const ForgotPasswordPage = lazy(() => import("@/pages/ForgotPassword").then(m => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPassword").then(m => ({ default: m.ResetPasswordPage })));
const MyRequestsPage = lazy(() => import("@/pages/MyRequests").then(m => ({ default: m.MyRequestsPage })));
const NotFoundPage = lazy(() => import("@/pages/NotFound").then(m => ({ default: m.NotFoundPage })));
const OnboardingPage = lazy(() => import("@/pages/Onboarding").then(m => ({ default: m.OnboardingPage })));
const NotificationsPage = lazy(() => import("@/pages/Notifications").then(m => ({ default: m.NotificationsPage })));
const PendingApprovalsPage = lazy(() => import("@/pages/PendingApprovals").then(m => ({ default: m.PendingApprovalsPage })));
const PlatformPage = lazy(() => import("@/pages/Platform").then(m => ({ default: m.PlatformPage })));
const ProfilePage = lazy(() => import("@/pages/Profile").then(m => ({ default: m.ProfilePage })));
const RegisterPage = lazy(() => import("@/pages/Register").then(m => ({ default: m.RegisterPage })));
const RequestDetailsPage = lazy(() => import("@/pages/RequestDetails").then(m => ({ default: m.RequestDetailsPage })));
const RequestHistoryPage = lazy(() => import("@/pages/RequestHistory").then(m => ({ default: m.RequestHistoryPage })));
const RoomsPage = lazy(() => import("@/pages/Rooms").then(m => ({ default: m.RoomsPage })));
const SchedulePage = lazy(() => import("@/pages/Schedule").then(m => ({ default: m.SchedulePage })));
const ServerErrorPage = lazy(() => import("@/pages/ServerError").then(m => ({ default: m.ServerErrorPage })));
const SessionExpiredPage = lazy(() => import("@/pages/SessionExpired").then(m => ({ default: m.SessionExpiredPage })));
const SettingsPage = lazy(() => import("@/pages/Settings").then(m => ({ default: m.SettingsPage })));
const SubjectsPage = lazy(() => import("@/pages/Subjects").then(m => ({ default: m.SubjectsPage })));
const SystemSettingsPage = lazy(() => import("@/pages/SystemSettings").then(m => ({ default: m.SystemSettingsPage })));
const TeachersPage = lazy(() => import("@/pages/Teachers").then(m => ({ default: m.TeachersPage })));
const TimeSlotsPage = lazy(() => import("@/pages/TimeSlots").then(m => ({ default: m.TimeSlotsPage })));
const UnauthorizedPage = lazy(() => import("@/pages/Unauthorized").then(m => ({ default: m.UnauthorizedPage })));
const UserManagementPage = lazy(() => import("@/pages/UserManagement").then(m => ({ default: m.UserManagementPage })));

// New operational pages
const BellSchedulesPage = lazy(() => import("@/pages/BellSchedules").then(m => ({ default: m.BellSchedulesPage })));
const AbsencesPage = lazy(() => import("@/pages/Absences").then(m => ({ default: m.AbsencesPage })));
const SubstitutionsPage = lazy(() => import("@/pages/Substitutions").then(m => ({ default: m.SubstitutionsPage })));
const ExtraLecturesPage = lazy(() => import("@/pages/ExtraLectures").then(m => ({ default: m.ExtraLecturesPage })));
const SyllabusProgressPage = lazy(() => import("@/pages/SyllabusProgress").then(m => ({ default: m.SyllabusProgressPage })));
const SchoolCalendarPage = lazy(() => import("@/pages/SchoolCalendar").then(m => ({ default: m.SchoolCalendarPage })));
const TeacherLeavesPage = lazy(() => import("@/pages/TeacherLeaves").then(m => ({ default: m.TeacherLeavesPage })));
const DepartmentsPage = lazy(() => import("@/pages/Departments").then(m => ({ default: m.DepartmentsPage })));
const ElectiveBasketsPage = lazy(() => import("@/pages/ElectiveBaskets").then(m => ({ default: m.ElectiveBasketsPage })));
const DataImportPage = lazy(() => import("@/pages/DataImport").then(m => ({ default: m.DataImportPage })));
const AcademicYearsPage = lazy(() => import("@/pages/AcademicYears").then(m => ({ default: m.AcademicYearsPage })));
const TimetableVersionsPage = lazy(() => import("@/pages/TimetableVersions").then(m => ({ default: m.TimetableVersionsPage })));

// Analytics & reports
const AnalyticsPageFull = lazy(() => import("@/pages/Analytics").then(m => ({ default: m.AnalyticsPage })));
const ReportsPage = lazy(() => import("@/pages/Reports").then(m => ({ default: m.ReportsPage })));
const RbacMatrixPage = lazy(() => import("@/pages/RbacMatrix").then(m => ({ default: m.RbacMatrixPage })));

// AI & portals
const AiAssistantPage = lazy(() => import("@/pages/AiAssistant").then(m => ({ default: m.AiAssistantPage })));
const StudentPortalPage = lazy(() => import("@/pages/StudentPortal").then(m => ({ default: m.StudentPortalPage })));
const ParentPortalPage = lazy(() => import("@/pages/ParentPortal").then(m => ({ default: m.ParentPortalPage })));
const ExamsPage = lazy(() => import("@/pages/Exams").then(m => ({ default: m.ExamsPage })));
const DutiesPage = lazy(() => import("@/pages/Duties").then(m => ({ default: m.DutiesPage })));
const ConstraintRegistryPage = lazy(() => import("@/pages/ConstraintRegistry").then(m => ({ default: m.ConstraintRegistryPage })));
const TimetableRepairPage = lazy(() => import("@/pages/TimetableRepair").then(m => ({ default: m.TimetableRepairPage })));
const PeerSwapsPage = lazy(() => import("@/pages/PeerSwaps").then(m => ({ default: m.PeerSwapsPage })));

const ADMIN_ROLES = ["SchoolAdmin", "SchoolOwner", "Admin", "SuperAdmin", "Principal", "VicePrincipal"] as const;
const childPath = (path: string) => path.replace(/^\//, "");
const withSuspense = (el: ReactNode) => <Suspense fallback={<LoadingPage />}>{el}</Suspense>;
const adminOnly = (el: ReactNode) => <RoleGuard allowedRoles={[...ADMIN_ROLES]}>{el}</RoleGuard>;

export const router = createBrowserRouter([
  { path: appRoutes.landing, element: <RootRedirect /> },
  { path: appRoutes.login, element: withSuspense(<LoginPage />) },
  { path: "/forgot-password", element: withSuspense(<ForgotPasswordPage />) },
  { path: "/reset-password", element: withSuspense(<ResetPasswordPage />) },
  { path: appRoutes.register, element: withSuspense(<RegisterPage />) },
  { path: appRoutes.googleCallback, element: withSuspense(<GoogleAuthCallbackPage />) },
  { path: "/dmca", element: withSuspense(<DmcaPage />) },
  { path: appRoutes.unauthorized, element: withSuspense(<UnauthorizedPage />) },
  { path: appRoutes.sessionExpired, element: withSuspense(<SessionExpiredPage />) },
  { path: appRoutes.loading, element: <LoadingPage /> },
  { path: appRoutes.serverError, element: withSuspense(<ServerErrorPage />) },
  {
    element: withSuspense(<ProtectedRoute><AppShell /></ProtectedRoute>),
    children: [
      { path: childPath(appRoutes.dashboard), element: <DashboardPage /> },
      { path: childPath(appRoutes.onboarding), element: <OnboardingPage /> },
      { path: childPath(appRoutes.schedule), element: <SchedulePage /> },
      { path: childPath(appRoutes.createSchool), element: <CreateSchoolPage /> },
      { path: childPath(appRoutes.notifications), element: <NotificationsPage /> },
      { path: childPath(appRoutes.settings), element: <SettingsPage /> },
      { path: childPath(appRoutes.profile), element: <ProfilePage /> },
      { path: childPath(appRoutes.forbidden), element: <ForbiddenPage /> },
      { path: "requests/:requestId", element: <RequestDetailsPage /> },
      // Teacher portal routes
      { path: childPath(appRoutes.myRequests), element: <RoleGuard allowedRoles={["Teacher"]}><MyRequestsPage /></RoleGuard> },
      { path: childPath(appRoutes.requestHistory), element: <RoleGuard allowedRoles={["Teacher",...ADMIN_ROLES]}><RequestHistoryPage /></RoleGuard> },
      // Admin-only routes
      { path: childPath(appRoutes.pendingApprovals), element: adminOnly(<PendingApprovalsPage />) },
      { path: childPath(appRoutes.teachers), element: adminOnly(<TeachersPage />) },
      { path: childPath(appRoutes.classes), element: <RoleGuard allowedRoles={["PersonalTeacher",...ADMIN_ROLES]}><ClassesPage /></RoleGuard> },
      { path: `${childPath(appRoutes.classes)}/:id`, element: <RoleGuard allowedRoles={["PersonalTeacher",...ADMIN_ROLES]}><ClassDetailsPage /></RoleGuard> },
      { path: childPath(appRoutes.rooms), element: <RoleGuard allowedRoles={["PersonalTeacher",...ADMIN_ROLES]}><RoomsPage /></RoleGuard> },
      { path: childPath(appRoutes.subjects), element: <RoleGuard allowedRoles={["PersonalTeacher",...ADMIN_ROLES]}><SubjectsPage /></RoleGuard> },
      { path: childPath(appRoutes.timeSlots), element: <RoleGuard allowedRoles={["PersonalTeacher",...ADMIN_ROLES]}><TimeSlotsPage /></RoleGuard> },
      // New modules — all admin-only
      { path: "bell-schedules", element: adminOnly(<BellSchedulesPage />) },
      { path: "absences", element: adminOnly(<AbsencesPage />) },
      { path: "substitutions", element: adminOnly(<SubstitutionsPage />) },
      { path: "extra-lectures", element: adminOnly(<ExtraLecturesPage />) },
      { path: "syllabus", element: adminOnly(<SyllabusProgressPage />) },
      { path: "calendar", element: adminOnly(<SchoolCalendarPage />) },
      { path: "teacher-leaves", element: <RoleGuard allowedRoles={["Teacher", "PersonalTeacher", "Principal", "VicePrincipal", ...ADMIN_ROLES]}><TeacherLeavesPage /></RoleGuard> },
      { path: "departments", element: adminOnly(<DepartmentsPage />) },
      { path: "elective-baskets", element: adminOnly(<ElectiveBasketsPage />) },
      { path: "import-data", element: adminOnly(<DataImportPage />) },
      { path: "academic-years", element: adminOnly(<AcademicYearsPage />) },
      { path: "timetable-versions", element: adminOnly(<TimetableVersionsPage />) },
      { path: childPath(appRoutes.analytics), element: adminOnly(<AnalyticsPageFull />) },
      { path: "reports", element: adminOnly(<ReportsPage />) },
      { path: "rbac", element: adminOnly(<RbacMatrixPage />) },
      // AI & portals
      { path: "ai", element: <AiAssistantPage /> },
      { path: "student-portal", element: <StudentPortalPage /> },
      { path: "parent-portal", element: <ParentPortalPage /> },
      { path: "exams", element: adminOnly(<ExamsPage />) },
      { path: "duties", element: adminOnly(<DutiesPage />) },
      { path: "constraints", element: adminOnly(<ConstraintRegistryPage />) },
      { path: "repair", element: adminOnly(<TimetableRepairPage />) },
      { path: "swaps", element: <PeerSwapsPage /> },
      { path: "timetable-grid", element: <InteractiveTimetablePage /> },
      { path: "subject-allocations", element: adminOnly(<SubjectAllocationsPage />) },
      { path: "teacher-assignments", element: adminOnly(<TeacherAssignmentsPage />) },
      // Platform admin
      { path: childPath(appRoutes.admin), element: adminOnly(<AdminPage />) },
      { path: childPath(appRoutes.userManagement), element: <RoleGuard allowedRoles={["PlatformAdmin","SuperAdmin"]}><UserManagementPage /></RoleGuard> },
      { path: childPath(appRoutes.platform), element: <RoleGuard allowedRoles={["PlatformAdmin","SuperAdmin"]}><PlatformPage /></RoleGuard> },
      { path: childPath(appRoutes.systemSettings), element: <RoleGuard allowedRoles={["PlatformAdmin","SuperAdmin"]}><SystemSettingsPage /></RoleGuard> },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
]);
