import type { ReactNode } from "react";
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import PageLoader from "../components/common/PageLoader";

interface ProtectedRouteProps {
  children?: ReactNode;
}

function ProtectedRoute({
  children,
}: ProtectedRouteProps) {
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

  if (
    user.role !== "manager" &&
    user.role !== "waiter"
  ) {
    return (
      <Navigate
        to="/unauthorized"
        replace
      />
    );
  }

  return <>{children ?? <Outlet />}</>;
}

export default ProtectedRoute;
export { ProtectedRoute };
export type { ProtectedRouteProps };