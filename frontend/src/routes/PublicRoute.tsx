import type { ReactNode } from "react";
import { Navigate, Outlet } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";
import PageLoader from "../components/common/PageLoader";

interface PublicRouteProps {
  children?: ReactNode;
}

function PublicRoute({ children }: PublicRouteProps) {
  const { user, ready } = useAuth();

  if (!ready) {
    return <PageLoader />;
  }

  if (user) {
    if (user.role === "manager") {
      return <Navigate to="/" replace />;
    }

    if (user.role === "waiter") {
      return <Navigate to="/waiter" replace />;
    }

    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children ?? <Outlet />}</>;
}

export default PublicRoute;
export { PublicRoute };
export type { PublicRouteProps };