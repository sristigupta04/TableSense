import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";

import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";
import RoleRoute from "./RoleRoute";

import DashboardLayout from "../layouts/DashboardLayout";
import ErrorBoundary from "../components/common/ErrorBoundary";
import PageLoader from "../components/common/PageLoader";

// Load pages only when their routes are opened.

const Login = lazy(() => import("../pages/auth/Login"));

const Overview = lazy(
  () => import("../pages/dashboard/Overview")
);

const LiveFloor = lazy(
  () => import("../pages/restaurant/LiveFloor")
);

const SpatialView = lazy(
  () => import("../pages/restaurant/SpatialView")
);

const Analytics = lazy(() => import("../pages/Analytics"));
const Settings = lazy(() => import("../pages/Settings"));
const Waiter = lazy(() => import("../pages/Waiter"));

const NotFound = lazy(
  () => import("../pages/errors/NotFound")
);

const Unauthorized = lazy(
  () => import("../pages/errors/Unauthorized")
);

const ServerError = lazy(
  () => import("../pages/errors/ServerError")
);

// Redirect users according to their role.

function HomeRoute() {
  const { user, ready } = useAuth();

  if (!ready) {
    return <PageLoader />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  switch (user.role) {
    case "manager":
      return <Overview />;

    case "waiter":
      return <Navigate to="/waiter" replace />;

    default:
      return <Navigate to="/unauthorized" replace />;
  }
}

export function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>

          {/* Public authentication */}

          <Route element={<PublicRoute />}>
            <Route path="/login" element={<Login />} />
          </Route>

          {/* Protected application */}

          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route index element={<HomeRoute />} />

              {/* Manager workspace */}

              <Route
                element={
                  <RoleRoute allowedRoles={["manager"]} />
                }
              >
                <Route
                  path="dashboard"
                  element={<Navigate to="/" replace />}
                />

                <Route path="floor" element={<LiveFloor />} />

                <Route
                  path="spatial"
                  element={<SpatialView />}
                />

                <Route
                  path="analytics"
                  element={<Analytics />}
                />

                <Route
                  path="settings"
                  element={<Settings />}
                />
              </Route>

              {/* Shared service workspace */}

              <Route
                element={
                  <RoleRoute
                    allowedRoles={["manager", "waiter"]}
                  />
                }
              >
                <Route path="waiter" element={<Waiter />} />
              </Route>
            </Route>
          </Route>

          {/* Error pages */}

          <Route
            path="/unauthorized"
            element={<Unauthorized />}
          />

          <Route
            path="/server-error"
            element={<ServerError />}
          />

          <Route path="*" element={<NotFound />} />

        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

export default AppRoutes;