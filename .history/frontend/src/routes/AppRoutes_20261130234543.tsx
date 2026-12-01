import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "../hooks/useAuth";

// Route protection
import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";
import RoleRoute from "./RoleRoute";

// Dashboard layout
import DashboardLayout from "../layouts/DashboardLayout";

// Authentication page
import Login from "../pages/auth/Login";

// Existing restaurant pages
import Floor from "../pages/Floor";
import Waiter from "../pages/Waiter";
import Analytics from "../pages/Analytics";
import Settings from "../pages/Settings";

// Error pages
import Unauthorized from "../pages/errors/Unauthorized";
import NotFound from "../pages/errors/NotFound";
import ServerError from "../pages/errors/ServerError";

function HomeRoute() {
  const { user } = useAuth();

  // Waiters should open their own workspace by default.
  if (user?.role === "waiter") {
    return <Navigate to="/waiter" replace />;
  }

  return (
    <RoleRoute allowedRoles={["manager"]}>
      <Floor />
    </RoleRoute>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public authentication pages */}
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
      </Route>

      {/* Authenticated restaurant workspace */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route index element={<HomeRoute />} />

          {/* Manager-only pages */}
          <Route
            element={<RoleRoute allowedRoles={["manager"]} />}
          >
            <Route path="/floor" element={<Floor />} />

            <Route
              path="/analytics"
              element={<Analytics />}
            />

            <Route
              path="/settings"
              element={<Settings />}
            />
          </Route>

          {/* Shared restaurant staff pages */}
          <Route
            element={
              <RoleRoute allowedRoles={["manager", "waiter"]} />
            }
          >
            <Route path="/waiter" element={<Waiter />} />
          </Route>
        </Route>
      </Route>

      {/* Standalone error pages */}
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
  );
}

export default AppRoutes;
export { AppRoutes };