import { Component, type ReactNode, type ErrorInfo } from "react";

import AuthLogo from "../auth/AuthLogo";
import Button from "../ui/Button";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {
      hasError: true,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error("TableSense application error:", error);
      console.error("Component stack:", errorInfo.componentStack);
    }
  }

  handleRetry = () => {
    this.setState({
      hasError: false,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback !== undefined) {
      return this.props.fallback;
    }

    return (
      <main
        role="alert"
        className="
          flex min-h-screen flex-col items-center
          justify-center gap-8 bg-white px-6 py-12
        "
      >
        <AuthLogo />

        <div className="flex w-full max-w-md flex-col items-center gap-5 text-center">
          <div
            className="
              flex h-24 w-24 items-center justify-center
              rounded-3xl bg-brand-50 text-brand-500
            "
          >
            <WarningIcon />
          </div>

          <span className="text-xs font-semibold tracking-widest text-brand-700">
            APPLICATION ERROR
          </span>

          <h1 className="m-0 text-3xl font-bold tracking-tight text-heading">
            Something went wrong
          </h1>

          <p className="m-0 text-sm leading-relaxed text-muted">
            TableSense encountered an unexpected problem.
            Try again or reload the application to continue.
          </p>

          <div className="mt-3 flex w-full flex-col gap-3">
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              onClick={this.handleRetry}
            >
              Try again
            </Button>

            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              onClick={this.handleReload}
            >
              Reload application
            </Button>
          </div>

          <p className="m-0 text-xs leading-relaxed text-muted">
            If the issue continues, please contact your
            restaurant administrator.
          </p>
        </div>
      </main>
    );
  }
}

function WarningIcon() {
  return (
    <svg
      className="h-12 w-12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 21h15.8a2 2 0 0 0 1.7-3.4L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export default ErrorBoundary;
export { ErrorBoundary };
export type { ErrorBoundaryProps };h