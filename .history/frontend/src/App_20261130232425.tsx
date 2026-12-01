import { BrowserRouter } from "react-router-dom";

import { AuthProvider } from "./auth";
import { LiveProvider } from "./live";
import { useAuth } from "./hooks/useAuth";

import ErrorBoundary from "./components/common/ErrorBoundary";
import PageLoader from "./components/common/PageLoader";
import AppRoutes from "./routes/AppRoutes";

function ApplicationContent() {
  const { user, ready } = useAuth();

  // Restore the existing session before rendering routes.
  if (!ready) {
    return (
      <PageLoader
        message="Loading TableSense"
        description="Preparing your restaurant workspace..."
      />
    );
  }

  // Public pages do not need a live restaurant connection.
  if (!user) {
    return <AppRoutes />;
  }

  // Connect live restaurant data only for authenticated users.
  return (
    <LiveProvider key={`${user.username}-${user.role}`}>
      <AppRoutes />
    </LiveProvider>
  );
}

function App() {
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

export default App;