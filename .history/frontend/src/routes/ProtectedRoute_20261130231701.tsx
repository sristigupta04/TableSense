import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";

interface ProtectedRouteProps {
  children?: ReactNode;
}

function ProtectedRoute({ children }: ProtectedRouteProps) {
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

        <div className="text-center">
          <h2 className="m-0 text-base font-semibold text-heading">
            Loading TableSense
          </h2>

          <p className="mb-0 mt-2 text-sm text-muted">
            Checking your session...
          </p>
        </div>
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

  return <>{children ?? <Outlet />}</>;
}

export default ProtectedRoute;
export { ProtectedRoute };
export type { ProtectedRouteProps };