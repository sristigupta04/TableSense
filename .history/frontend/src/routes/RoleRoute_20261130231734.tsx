import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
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
    return (
      <div
        role="status"
        aria-live="polite"
        className="
          flex min-h-screen flex-col items-center
          justify-center gap-4 bg-white px-6
        "
      >
        <div
          aria-hidden="true"
          className="
            h-10 w-10 animate-spin rounded-full
            border-4 border-solid border-brand-100
            border-t-brand-500
            motion-reduce:animate-none
          "
        />

        <p className="m-0 text-sm font-medium text-muted">
          Verifying access permissions...
        </p>
      </div>
    );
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

  // Only allow users with the required role.
  if (!allowedRoles.includes(user.role)) {
    return (
      <Navigate
        to="/unauthorized"
        replace
      />
    );
  }

  return <>{children ?? <Outlet />}</>;
}

export default RoleRoute;
export { RoleRoute };
export type { RoleRouteProps };