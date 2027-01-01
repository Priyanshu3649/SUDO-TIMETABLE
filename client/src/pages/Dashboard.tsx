import {
  AlertTriangle,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle,
  Clock,
  Users,
} from "lucide-react";
import { Link } from "react-router";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardStats } from "@/features/analytics/analytics-hooks";
import { useAuth } from "@/features/auth/auth-context";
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
    <div className="border border-[#B8C4CC] bg-white hover:bg-[#EAF4F6] transition-colors">
      <div className={`${color} h-1`} />
      <div className="flex items-center gap-3 p-3">
        <div className={`flex h-9 w-9 items-center justify-center rounded ${color.replace("bg-", "bg-").replace("-500", "-100")}`}>
          <Icon size={18} className={color.replace("bg-", "text-")} />
        </div>
        <div>
          <p className="text-xl font-bold leading-tight text-[#111827]">{value}</p>
          <p className="text-xs text-[#555F68]">{label}</p>
        </div>
      </div>
    </div>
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
  const { user } = useAuth();
  const { activeSchoolId } = useSchool();
  const { data: stats, isLoading } = useDashboardStats();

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
        {/* Welcome strip */}
        <div className="bg-[#2454D7] px-3 py-2 flex items-center justify-between">
          <div>
            <h1 className="text-sm font-semibold text-white">
              Welcome back{user?.email ? `, ${user.email.split("@")[0]}` : ""}
            </h1>
            <p className="text-[11px] text-blue-200">{today}</p>
          </div>
          {!activeSchoolId && (
            <Link
              to="/schools/new"
              className="bg-white text-[#2454D7] px-3 py-1 text-xs font-semibold hover:bg-[#EAF4F6]"
            >
              + Create School
            </Link>
          )}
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
              <div className="bg-[#D9D9D9] px-3 py-1 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#555F68]">
                  School Overview
                </span>
              </div>
              {isLoading ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Skeleton key={i} className="h-16" />
                  ))}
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

            {/* Alerts */}
            {!isLoading && ((stats?.pendingSubstitutions ?? 0) > 0 || (stats?.unresolvedSubstitutions ?? 0) > 0) && (
              <div className="space-y-1.5">
                <div className="bg-[#D9D9D9] px-3 py-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#555F68]">Alerts</span>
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

            {/* Quick actions */}
            <div>
              <div className="bg-[#D9D9D9] px-3 py-1 mb-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#555F68]">Quick Actions</span>
              </div>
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
            </div>
          </>
        )}
      </div>
    </YatraSathiShell>
  );
};
  