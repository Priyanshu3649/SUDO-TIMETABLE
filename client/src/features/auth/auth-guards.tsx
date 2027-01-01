import { appRoutes } from "@school-scheduler/shared";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";

import { LoadingPage } from "@/pages/Loading";
import { useSchool } from "@/features/schools/school-context";
import { useAuth } from "./auth-context";
import type { AuthRole } from "./auth-types";
import { hasRole } from "./permissions";

/** Roles that bypass all RoleGuard checks */
const BYPASS_ROLES: AuthRole[] = ["SuperAdmin", "PlatformAdmin", "Admin"];

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === "loading") {
    return <LoadingPage />;
  }

  if (!auth.isAuthenticated) {
    return <Navigate replace state={{ from: location }} to={appRoutes.login} />;
  }

  return children;
};

export const RootRedirect = () => {
  const auth = useAuth();

  if (auth.status === "loading") {
    return <LoadingPage />;
  }

  return (
    <Navigate
      replace
      to={auth.isAuthenticated ? appRoutes.dashboard : appRoutes.login}
    />
  );
};

export const RoleGuard = ({
  allowedRoles,
  children,
}: {
  allowedRoles: AuthRole[];
  children: ReactNode;
}) => {
  const auth = useAuth();
  const { activeSchoolId, activeWorkspaceRole, membershipsLoading } = useSchool();
  const { viewRole } = auth;

  // Full-access accounts bypass every guard — unless they have explicitly
  // switched to a restricted view (admin / teacher) via the role switcher.
  if (!viewRole && hasRole(auth.user?.role, BYPASS_ROLES)) {
    if (activeSchoolId && membershipsLoading) return <LoadingPage />;
    return children;
  }

  const isPlatformGuard = allowedRoles.every((r) =>
    ["PlatformAdmin", "SuperAdmin"].includes(r),
  );
  const role =
    viewRole ??
    (isPlatformGuard && hasRole(auth.user?.role, ["PlatformAdmin", "SuperAdmin"])
      ? auth.user?.role
      : activeWorkspaceRole);

  if (activeSchoolId && membershipsLoading) {
    return <LoadingPage />;
  }

  if (!auth.user || !hasRole(role, allowedRoles)) {
    return <Navigate replace to={appRoutes.forbidden} />;
  }

  return children;
};
