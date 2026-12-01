import {
  BrowserRouter,
  Navigate,
  NavLink,
  Route,
  Routes,
} from "react-router-dom";

import { AuthProvider, useAuth } from "./auth";
import { LiveProvider, useLive } from "./live";

import Login from "./pages/auth/Login";
import Floor from "./pages/Floor";
import Waiter from "./pages/Waiter";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";

function RestaurantDashboard() {
  const { user, authEnabled, logout } = useAuth();
  const { alerts } = useLive();

  if (!user) return null;

  const isManager = user.role === "manager";

  const activeAlerts = alerts.filter(
    (alert) => alert.level !== "info"
  ).length;

  return (
    <>
      <header className="top">
        <div className="brand">
          <span className="dot" />
          TableSense
        </div>

        <nav aria-label="Main navigation">
          {isManager && (
            <NavLink to="/" end>
              Floor
              {activeAlerts > 0 && <em>{activeAlerts}</em>}
            </NavLink>
          )}

          <NavLink to="/waiter">Waiter</NavLink>

          {isManager && (
            <>
              <NavLink to="/analytics">Analytics</NavLink>
              <NavLink to="/settings">Settings</NavLink>
            </>
          )}
        </nav>

        <div className="who">
          <span>{user.username}</span>

          {authEnabled && (
            <button
              type="button"
              className="link"
              onClick={logout}
            >
              Log out
            </button>
          )}
        </div>
      </header>

      <main>
        <Routes>
          <Route
            path="/"
            element={
              isManager ? (
                <Floor />
              ) : (
                <Navigate to="/waiter" replace />
              )
            }
          />

          <Route path="/waiter" element={<Waiter />} />

          <Route
            path="/analytics"
            element={
              isManager ? (
                <Analytics />
              ) : (
                <Navigate to="/waiter" replace />
              )
            }
          />

          <Route
            path="/settings"
            element={
              isManager ? (
                <Settings />
              ) : (
                <Navigate to="/waiter" replace />
              )
            }
          />

          <Route
            path="*"
            element={
              <Navigate
                to={isManager ? "/" : "/waiter"}
                replace
              />
            }
          />
        </Routes>
      </main>
    </>
  );
}

function AuthGate() {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <p className="muted center pad" role="status">
        Loading TableSense...
      </p>
    );
  }

  if (!user) {
    return <Login />;
  }

  // Start live monitoring only after authentication.
  return (
    <LiveProvider key={user.username}>
      <RestaurantDashboard />
    </LiveProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AuthGate />
      </AuthProvider>
    </BrowserRouter>
  );
}