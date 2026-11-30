import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import { LiveProvider, useLive } from "./live";
import Analytics from "./pages/Analytics";
import Floor from "./pages/Floor";
import Login from "./pages/Login";
import Settings from "./pages/Settings";
import Waiter from "./pages/Waiter";

function Shell() {
  const { user, ready, authEnabled, logout } = useAuth();
  const { alerts } = useLive();
  if (!ready) return <p className="muted center pad">Loading...</p>;
  if (!user) return <Login />;
  const mgr = user.role === "manager";
  const open = alerts.filter((a) => a.level !== "info").length;

  return (
    <>
      <header className="top">
        <div className="brand"><span className="dot" />TableSense</div>
        <nav>
          {mgr && <NavLink to="/" end>Floor{open > 0 && <em>{open}</em>}</NavLink>}
          <NavLink to="/waiter">Waiter</NavLink>
          {mgr && <NavLink to="/analytics">Analytics</NavLink>}
          {mgr && <NavLink to="/settings">Settings</NavLink>}
        </nav>
        <div className="who">{user.username}{authEnabled && <button className="link" onClick={logout}>Log out</button>}</div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={mgr ? <Floor /> : <Navigate to="/waiter" />} />
          <Route path="/waiter" element={<Waiter />} />
          <Route path="/analytics" element={mgr ? <Analytics /> : <Navigate to="/waiter" />} />
          <Route path="/settings" element={mgr ? <Settings /> : <Navigate to="/waiter" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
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

/** Start the live connection only after login (the token must exist first). */
function AuthGate() {
  const { user } = useAuth();
  return (
    <LiveProvider key={user ? user.username : "anon"}>
      <Shell />
    </LiveProvider>
  );
}
