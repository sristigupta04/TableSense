import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";

interface PublicRouteProps {
  children?: ReactNode;
}

function PublicRoute({ children }: PublicRouteProps) {
  const { user, ready } = useAuth();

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
          Checking your session...
        </p>
      </div>
    );
  }

  // Signed-in users do not need to access authentication pages.
  if (user) {
    const destination =
      user.role === "manager" ? "/" : "/waiter";

    return <Navigate to={destination} replace />;
  }

  return <>{children ?? <Outlet />}</>;
}

export default PublicRoute;
export { PublicRoute };
export type { PublicRouteProps };