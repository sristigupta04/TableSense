import {
  lazy,
  Suspense,
} from "react";

import {
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import { useAuth } from "../hooks/useAuth";

import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";
import RoleRoute from "./RoleRoute";

import DashboardLayout from "../layouts/DashboardLayout";

import ErrorBoundary from "../components/common/ErrorBoundary";
import PageLoader from "../components/common/PageLoader";


// Authentication pages.

const Login = lazy(
  () => import("../pages/auth/Login")
);


// Manager pages.

const Overview = lazy(
  () => import("../pages/dashboard/Overview")
);

const LiveFloor = lazy(
  () => import("../pages/restaurant/LiveFloor")
);

const SpatialView = lazy(
  () => import("../pages/restaurant/SpatialView")
);


// Preserve existing working pages until
// their replacements are fully integrated.

const Analytics = lazy(
  () => import("../pages/Analytics")
);

const Settings = lazy(
  () => import("../pages/Settings")
);

const Waiter = lazy(
  () => import("../pages/Waiter")
);


// Error pages.

const NotFound = lazy(
  () => import("../pages/errors/NotFound")
);

const Unauthorized = lazy(
  () => import("../pages/errors/Unauthorized")
);

const ServerError = lazy(
  () => import("../pages/errors/ServerError")
);


// Redirect users to the correct dashboard
// according to their authenticated role.

function HomeRoute() {
  const {
    user,
    ready,
  } = useAuth();

  if (!ready) {
    return <PageLoader />;
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
      />
    );
  }

  if (user.role === "waiter") {
    return (
      <Navigate
        to="/waiter"
        replace
      />
    );
  }

  if (user.role === "manager") {
    return <Overview />;
  }

  return (
    <Navigate
      to="/unauthorized"
      replace
    />
  );
}


// Main application routes.
//
// BrowserRouter, AuthProvider and LiveProvider
// are already managed by App.tsx.
//
// Never create additional providers here.

export function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>

          {/* Public authentication routes */}

          <Route element={<PublicRoute />}>
            <Route
              path="/login"
              element={<Login />}
            />
          </Route>


          {/* Authenticated application */}

          <Route element={<ProtectedRoute />}>

            <Route element={<DashboardLayout />}>

              {/* Role-based landing page */}

              <Route
                index
                element={<HomeRoute />}
              />


              {/* Manager-only workspace */}

              <Route
                element={
                  <RoleRoute
                    allowedRoles={["manager"]}
                  />
                }
              >

                <Route
                  path="dashboard"
                  element={
                    <Navigate
                      to="/"
                      replace
                    />
                  }
                />


                {/* Existing live restaurant floor */}

                <Route
                  path="floor"
                  element={<LiveFloor />}
                />


                {/* New Three.js restaurant workspace */}

                <Route
                  path="spatial"
                  element={<SpatialView />}
                />


                {/* Existing analytics */}

                <Route
                  path="analytics"
                  element={<Analytics />}
                />


                {/* Existing settings */}

                <Route
                  path="settings"
                  element={<Settings />}
                />

              </Route>


              {/* Shared manager and waiter workspace */}

              <Route
                element={
                  <RoleRoute
                    allowedRoles={[
                      "manager",
                      "waiter",
                    ]}
                  />
                }
              >
                <Route
                  path="waiter"
                  element={<Waiter />}
                />
              </Route>

            </Route>

          </Route>


          {/* Error routes */}

          <Route
            path="/unauthorized"
            element={<Unauthorized />}
          />

          <Route
            path="/server-error"
            element={<ServerError />}
          />


          {/* Unknown routes */}

          <Route
            path="*"
            element={<NotFound />}
          />

        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}


export default AppRoutes;