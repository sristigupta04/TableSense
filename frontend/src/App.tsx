import { BrowserRouter } from "react-router-dom";

import { AuthProvider } from "./auth";
import { LiveProvider } from "./live";
import { useAuth } from "./hooks/useAuth";

import ErrorBoundary from "./components/common/ErrorBoundary";
import PageLoader from "./components/common/PageLoader";
import AppRoutes from "./routes/AppRoutes";

function ApplicationContent() {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <PageLoader
        message="Loading TableSense"
        description="Preparing your restaurant workspace..."
      />
    );
  }

  // Public routes do not require live restaurant data.
  if (!user) {
    return <AppRoutes />;
  }

  // Reconnect live data when the user session changes.
  return (
    <LiveProvider key={`${user.username}-${user.role}`}>
      <AppRoutes />
    </LiveProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ApplicationContent />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}