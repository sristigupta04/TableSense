import type { ReactNode } from "react";
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import PageLoader from "../components/common/PageLoader";

import type { UserRole } from "../types/auth.types";

interface RoleRouteProps {
  allowedRoles: UserRole[];
  children?: ReactNode;
}

function RoleRoute({
  allowedRoles,
  children,
}: RoleRouteProps) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return <PageLoader />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location }}
      />
    );
  }

  const hasValidRole =
    user.role === "manager" ||
    user.role === "waiter";

  if (
    !hasValidRole ||
    !allowedRoles.includes(user.role)
  ) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children ?? <Outlet />}</>;
}

export default RoleRoute;
export { RoleRoute };
export type { RoleRouteProps };