import { Component, type ReactNode } from "react";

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
    return { hasError: true };
  }

  handleRetry = () => {
    this.setState({ hasError: false });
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
      <main className="flex min-h-screen min-h-[100dvh] w-full flex-col items-center justify-center gap-8 bg-white px-4 py-8 sm:px-6 sm:py-12">
        <AuthLogo />

        <section
          role="alert"
          className="flex w-full min-w-0 max-w-sm flex-col items-center gap-4 text-center sm:max-w-md sm:gap-5"
        >
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 sm:h-20 sm:w-20">
            <WarningIcon />
          </div>

          <h1 className="m-0 text-2xl font-bold tracking-tight text-heading sm:text-3xl">
            Something went wrong
          </h1>

          <p className="m-0 max-w-sm text-sm leading-relaxed text-muted">
            We couldn't load this page. Please try again or refresh
            the application.
          </p>

          <div className="mt-2 grid w-full grid-cols-1 gap-3 sm:mt-3 sm:grid-cols-2">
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
              Reload page
            </Button>
          </div>

          <p className="m-0 text-xs leading-relaxed text-muted">
            If the problem continues, contact your restaurant
            administrator.
          </p>
        </section>
      </main>
    );
  }
}

function WarningIcon() {
  return (
    <svg
      className="h-8 w-8 sm:h-10 sm:w-10"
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
export type { ErrorBoundaryProps };