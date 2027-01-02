import {
  AlertTriangle,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle,
  Clock,
  Sliders,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { AnimatedNumber } from "@/components/ui/animated-number";
import { HelpTip } from "@/components/ui/help-tip";
import { LiquidHeartButton, VelocityTiltCard } from "@/components/ui/micro-interactions";
import {
  DonutPieChart,
  HorizontalBarChart,
  VerticalColumnChart,
} from "@/components/ui/powerbi-charts";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useDashboardStats,
  useRoomUtilization,
  useTeacherWorkload,
} from "@/features/analytics/analytics-hooks";
import { useAuth } from "@/features/auth/auth-context";
import { useDeveloperMode } from "@/features/preferences/developer-mode-context";
import { useSchool } from "@/features/schools/school-context";

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  href,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  href?: string;
}) {
  const content = (
    <VelocityTiltCard className="border border-[#B8C4CC] bg-white hover:bg-[#EAF4F6] transition-colors">
      <div className={`${color} h-1`} />
      <div className="flex items-center gap-3 p-3">
        <div className={`flex h-9 w-9 items-center justify-center rounded ${color.replace("bg-", "bg-").replace("-500", "-100")}`}>
          <Icon size={18} className={color.replace("bg-", "text-")} />
        </div>
        <div>
          <p className="text-xl font-bold leading-tight text-[#111827] tabular-nums">
            {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
          </p>
          <p className="text-xs text-[#555F68]">{label}</p>
        </div>
      </div>
    </VelocityTiltCard>
  );

  if (href) return <Link to={href}>{content}</Link>;
  return content;
}

function QuickAction({ label, href, icon: Icon }: { label: string; href: string; icon: React.ElementType }) {
  return (
    <Link
      to={href}
      className="flex items-center gap-2 border border-[#B8C4CC] bg-white px-3 py-2 text-sm hover:bg-[#EAF4F6] hover:border-[#2454D7] transition-colors"
    >
      <Icon size={14} className="text-[#2454D7] shrink-0" />
      {label}
    </Link>
  );
}

export const DashboardPage = () => {
  const { user, viewRole } = useAuth();
  const { activeSchoolId, activeWorkspaceRole } = useSchool();
  const effectiveRole = viewRole ?? activeWorkspaceRole ?? user?.role;
  const isTeacherDashboard =
    effectiveRole === "Teacher" || effectiveRole === "PersonalTeacher";
  const [favoriteSchool, setFavoriteSchool] = useState<boolean>(() => {
    try {
      return activeSchoolId ? localStorage.getItem(`fav-school:${activeSchoolId}`) === "1" : false;
    } catch {
      return false;
    }
  });
  const toggleFavoriteSchool = () => {
    const next = !favoriteSchool;
    setFavoriteSchool(next);
    try {
      if (activeSchoolId) localStorage.setItem(`fav-school:${activeSchoolId}`, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  };
  const { data: stats, isLoading } = useDashboardStats();
  const { data: workload = [] } = useTeacherWorkload();
  const { data: rooms = [] } = useRoomUtilization();
  const { isDeveloperView, setCustomizerOpen } = useDeveloperMode();

  const departmentChartData = Object.entries(
    workload.reduce<Record<string, number>>((acc, w) => {
      const dept = w.department || "General";
      acc[dept] = (acc[dept] ?? 0) + w.scheduledPeriods;
      return acc;
    }, {}),
  )
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  const topTeachersData = [...workload]
    .sort((a, b) => b.scheduledPeriods - a.scheduledPeriods)
    .slice(0, 8)
    .map((w) => ({ label: w.fullName, value: w.scheduledPeriods }));

  const roomUtilData = [...rooms]
    .sort((a, b) => b.utilizationPct - a.utilizationPct)
    .slice(0, 10)
    .map((r) => ({ label: r.roomNumber, value: r.utilizationPct }));

  const opsStatusData = [
    { label: "Substitutions Assigned", value: stats?.substitutionsAssigned ?? 0, color: "#10B981" },
    { label: "Pending Substitutions", value: stats?.pendingSubstitutions ?? 0, color: "#F59E0B" },
    { label: "Unresolved Subs", value: stats?.unresolvedSubstitutions ?? 0, color: "#EF4444" },
    { label: "Pending Approvals", value: stats?.pendingApprovals ?? 0, color: "#6366F1" },
  ];

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <YatraSathiShell
      appName="Sudo Timetable"
      navItems={[
        { label: "Dashboard", href: "/dashboard", active: true },
        { label: "Timetable", href: "/schedule" },
        { label: "Teachers", href: "/teachers" },
        { label: "Academics", href: "/classes" },
        { label: "Operations", href: "/absences" },
        { label: "Reports", href: "/analytics" },
      ]}
      userLabel={user?.email?.split("@")[0]?.toUpperCase() ?? "USER"}
      footerText={`Sudo Timetable Platform · ${today}`}
    >
      <div className="space-y-4">
        {/* Welcome strip — Authoritative Classic Academic Header */}
        <div
          className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border border-[#1E3A5F]"
          style={{ backgroundColor: "var(--ui-accent, #1E3A5F)" }}
        >
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white uppercase">
              {isTeacherDashboard ? "Teacher Academic Console" : "Principal & Timetable Command Center"}
            </h1>
            <p className="text-xs text-blue-100">
              Welcome, {user?.name ?? user?.email?.split("@")[0] ?? "User"} · {today}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isDeveloperView && (
              <button
                type="button"
                onClick={() => setCustomizerOpen(true)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm bg-amber-400 px-3 py-1 text-xs font-semibold text-[#111827] hover:bg-amber-300"
              >
                <Sliders size={12} />
                Customize Layout &amp; Colors
              </button>
            )}
            {!activeSchoolId && (
              <Link
                to="/schools/new"
                className="inline-flex min-h-[36px] items-center rounded-sm bg-white px-3 py-1 text-xs font-semibold text-[#1E3A5F] hover:bg-[#EAF4F6]"
              >
                + Create School
              </Link>
            )}
          </div>
        </div>

        {!activeSchoolId ? (
          <div className="border border-dashed border-[#B8C4CC] p-8 text-center bg-white">
            <Building2 size={40} className="mx-auto mb-3 text-[#B8C4CC]" />
            <p className="text-sm font-semibold text-[#555F68]">No school selected</p>
            <p className="mt-1 text-xs text-[#555F68]">
              Create or select a school to view your dashboard.
            </p>
            <Link
              to="/schools/new"
              className="mt-3 inline-block bg-[#2454D7] text-white px-4 py-1.5 text-xs font-medium hover:bg-[#1a3fa0]"
            >
              Create Your School
            </Link>
          </div>
        ) : (
          <>
            {/* Stats grid */}
            <div>
              <div className="flex items-center justify-between border border-[#B8C4CC] bg-[#E2E8F0] px-3 py-1.5 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                  {isTeacherDashboard ? "My Teaching Overview" : "School Overview"}
                </span>
                <div className="flex items-center gap-1.5">
                  <LiquidHeartButton
                    liked={favoriteSchool}
                    onToggle={toggleFavoriteSchool}
                    label="Bookmark active school"
                  />
                  <HelpTip
                  title={isTeacherDashboard ? "My Teaching Overview" : "School Overview"}
                  whatIsIt={
                    isTeacherDashboard
                      ? "Your personal teaching metrics: classes you teach, subjects, scheduled lectures, arrangements, and requests."
                      : "Live counts of teachers, classes, subjects, rooms, scheduled periods, and today's substitutions for your active school."
                  }
                  howToUse="Click any metric card to jump directly to its page."
                  whatItDoes="Queries your permitted database records in real time."
                />
                </div>
              </div>
              {isLoading ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {Array.from({ length: isTeacherDashboard ? 6 : 8 }).map((_, i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
                </div>
              ) : isTeacherDashboard ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <StatCard label="My Classes" value={stats?.classes ?? 0} icon={BookOpen} color="bg-indigo-500" href="/timetable-grid" />
                  <StatCard label="My Subjects" value={stats?.subjects ?? 0} icon={BookOpen} color="bg-purple-500" href="/timetable-grid" />
                  <StatCard label="My Scheduled Lectures" value={stats?.scheduledPeriods ?? 0} icon={Clock} color="bg-green-500" href="/schedule" />
                  <StatCard label="My Rooms Used" value={stats?.rooms ?? 0} icon={Building2} color="bg-teal-500" href="/timetable-grid" />
                  <StatCard label="My Arrangements Today" value={stats?.substitutionsAssigned ?? 0} icon={CheckCircle} color="bg-emerald-500" href="/timetable-grid" />
                  <StatCard label="My Pending Requests" value={stats?.pendingApprovals ?? 0} icon={Clock} color="bg-orange-500" href="/requests" />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  <StatCard label="Teachers" value={stats?.teachers ?? 0} icon={Users} color="bg-blue-500" href="/teachers" />
                  <StatCard label="Classes" value={stats?.classes ?? 0} icon={BookOpen} color="bg-indigo-500" href="/classes" />
                  <StatCard label="Subjects" value={stats?.subjects ?? 0} icon={BookOpen} color="bg-purple-500" href="/subjects" />
                  <StatCard label="Rooms" value={stats?.rooms ?? 0} icon={Building2} color="bg-teal-500" href="/rooms" />
                  <StatCard label="Scheduled Periods" value={stats?.scheduledPeriods ?? 0} icon={Clock} color="bg-green-500" href="/schedule" />
                  <StatCard label="Absent Today" value={stats?.absencesToday ?? 0} icon={AlertTriangle} color="bg-amber-500" href="/absences" />
                  <StatCard label="Substitutions Today" value={stats?.substitutionsAssigned ?? 0} icon={CheckCircle} color="bg-emerald-500" href="/substitutions" />
                  <StatCard label="Pending Subs" value={stats?.pendingSubstitutions ?? 0} icon={Clock} color="bg-orange-500" href="/substitutions" />
                </div>
              )}
            </div>

            {/* School Setup Readiness (admin/owner) */}
            {!isLoading && !isTeacherDashboard && stats && (
              <div className="border border-[#B8C4CC] bg-white p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                    School Setup Readiness
                  </span>
                  <span className="text-[11px] text-[#555F68] tabular-nums">
                    {[
                      (stats.teachers ?? 0) > 0,
                      (stats.classes ?? 0) > 0,
                      (stats.subjects ?? 0) > 0,
                      (stats.rooms ?? 0) > 0,
                      (stats.scheduledPeriods ?? 0) > 0,
                    ].filter(Boolean).length}{" "}
                    / 5 configured
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                  {[
                    { label: "Teachers", ok: (stats.teachers ?? 0) > 0, href: "/teachers" },
                    { label: "Classes", ok: (stats.classes ?? 0) > 0, href: "/classes" },
                    { label: "Subjects", ok: (stats.subjects ?? 0) > 0, href: "/subjects" },
                    { label: "Rooms", ok: (stats.rooms ?? 0) > 0, href: "/rooms" },
                    { label: "Timetable", ok: (stats.scheduledPeriods ?? 0) > 0, href: "/timetable-grid" },
                  ].map((step) => (
                    <Link
                      key={step.label}
                      to={step.href}
                      className={`flex items-center justify-between border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        step.ok
                          ? "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"
                          : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                      }`}
                    >
                      <span>{step.label}</span>
                      <span className="text-[10px] font-bold">{step.ok ? "✓" : "Setup →"}</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Alerts */}
            {!isLoading && ((stats?.pendingSubstitutions ?? 0) > 0 || (stats?.unresolvedSubstitutions ?? 0) > 0) && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between bg-[#D9D9D9] px-3 py-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#555F68]">Alerts</span>
                  <HelpTip
                    title="Operational Alerts"
                    whatIsIt="Urgent items requiring immediate attention, such as unassigned substitutions or pending schedule approvals."
                    howToUse="Click any alert banner to open the corresponding resolution screen."
                    whatItDoes="Monitors daily absences, substitutions, and approval queues."
                  />
                </div>
                {(stats?.pendingSubstitutions ?? 0) > 0 && (
                  <Link to="/substitutions" className="flex items-center gap-3 border border-yellow-300 bg-yellow-50 px-3 py-2 hover:bg-yellow-100">
                    <AlertTriangle size={15} className="text-yellow-600 shrink-0" />
                    <span className="text-sm text-yellow-800">
                      <strong>{stats!.pendingSubstitutions}</strong> substitution(s) awaiting assignment
                    </span>
                  </Link>
                )}
                {(stats?.unresolvedSubstitutions ?? 0) > 0 && (
                  <Link to="/substitutions" className="flex items-center gap-3 border border-red-300 bg-red-50 px-3 py-2 hover:bg-red-100">
                    <AlertTriangle size={15} className="text-red-600 shrink-0" />
                    <span className="text-sm text-red-800">
                      <strong>{stats!.unresolvedSubstitutions}</strong> unresolved substitution(s) need attention
                    </span>
                  </Link>
                )}
                {(stats?.pendingApprovals ?? 0) > 0 && (
                  <Link to="/approvals" className="flex items-center gap-3 border border-blue-300 bg-blue-50 px-3 py-2 hover:bg-blue-100">
                    <Clock size={15} className="text-blue-600 shrink-0" />
                    <span className="text-sm text-blue-800">
                      <strong>{stats!.pendingApprovals}</strong> schedule change request(s) pending approval
                    </span>
                  </Link>
                )}
              </div>
            )}

            {/* Power BI Analytical Overview (Admin / Owner / Principal) */}
            {!isTeacherDashboard && (
              <div>
                <div className="flex items-center justify-between border border-[#B8C4CC] bg-[#E2E8F0] px-3 py-1.5 mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                    Analytical Dashboard (Power BI View)
                  </span>
                  <HelpTip
                    title="Analytical Dashboard"
                    whatIsIt="Interactive visual breakdown of department workload, top teacher schedules, room utilization, and substitution operations."
                    howToUse="Hover over any slice or bar to inspect exact counts and percentages."
                    whatItDoes="Aggregates live MySQL timetable and substitution records into visual charts."
                  />
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <DonutPieChart
                    title="Department Lecture Share"
                    subtitle="Published weekly periods by department"
                    data={departmentChartData}
                    centerLabel="Lectures"
                  />
                  <HorizontalBarChart
                    title="Top Teachers by Workload"
                    subtitle="Weekly scheduled periods per teacher"
                    data={topTeachersData}
                    unit=" pds"
                  />
                  <VerticalColumnChart
                    title="Room Occupancy"
                    subtitle="Occupied seats vs room capacity (e.g. 30/40 seats = 75%)"
                    data={roomUtilData}
                    unit="%"
                  />
                  <DonutPieChart
                    title="Daily Operations & Approvals"
                    subtitle="Substitutions and pending requests"
                    data={opsStatusData}
                    centerLabel="Items"
                  />
                </div>
              </div>
            )}

            {/* Quick actions */}
            <div>
              <div className="flex items-center justify-between border border-[#B8C4CC] bg-[#E2E8F0] px-3 py-1.5 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">Quick Actions</span>
                <HelpTip
                  title="Quick Actions"
                  whatIsIt="One-click shortcuts to your permitted daily timetabling operations."
                  howToUse="Click any action tile to navigate straight to that workflow."
                  whatItDoes="Speeds up daily tasks within your role permissions."
                />
              </div>
              {isTeacherDashboard ? (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                  <QuickAction label="My Interactive Grid" href="/timetable-grid" icon={Calendar} />
                  <QuickAction label="Timetable Editor" href="/schedule" icon={Clock} />
                  <QuickAction label="My Requests" href="/requests" icon={CheckCircle} />
                  <QuickAction label="AI Assistant" href="/ai" icon={Users} />
                  <QuickAction label="Notifications" href="/notifications" icon={AlertTriangle} />
                  <QuickAction label="My Profile & 2FA" href="/profile" icon={BookOpen} />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
                  <QuickAction label="Mark Teacher Absent" href="/absences" icon={AlertTriangle} />
                  <QuickAction label="Manage Substitutions" href="/substitutions" icon={Users} />
                  <QuickAction label="View Timetable" href="/schedule" icon={Calendar} />
                  <QuickAction label="Bell Schedules" href="/bell-schedules" icon={Clock} />
                  <QuickAction label="Add Teacher" href="/teachers" icon={Users} />
                  <QuickAction label="Configure Classes" href="/classes" icon={BookOpen} />
                  <QuickAction label="Analytics" href="/analytics" icon={CheckCircle} />
                  <QuickAction label="Notifications" href="/notifications" icon={AlertTriangle} />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </YatraSathiShell>
  );
};
  