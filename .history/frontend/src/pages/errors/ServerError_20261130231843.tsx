import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import AuthLogo from "../../components/auth/AuthLogo";
import AuthFooter from "../../components/auth/AuthFooter";
import Button from "../../components/ui/Button";

interface ServerErrorProps {
  message?: string;
  onRetry?: () => void;
  loading?: boolean;
}

function ServerError({
  message = "Something went wrong while connecting to the server. Please try again.",
  onRetry,
  loading = false,
}: ServerErrorProps) {
  const { user } = useAuth();

  const destination = !user
    ? "/login"
    : user.role === "manager"
      ? "/"
      : "/waiter";

  function handleRetry() {
    if (loading) return;

    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-white px-6">
      <header className="flex justify-center py-8">
        <AuthLogo />
      </header>

      <section className="flex flex-1 items-center justify-center py-12">
        <div
          className="
            flex w-full max-w-md flex-col items-center
            gap-5 text-center animate-slide-up
            motion-reduce:animate-none
          "
        >
          <div
            className="
              flex h-24 w-24 items-center justify-center
              rounded-3xl bg-brand-50 text-brand-500
            "
          >
            <ServerIcon />
          </div>

          <span className="text-sm font-semibold tracking-widest text-brand-700">
            SERVER ERROR
          </span>

          <h1 className="m-0 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
            Something went wrong
          </h1>

          <p className="m-0 text-sm leading-relaxed text-muted">
            {message}
          </p>

          <div
            className="
              w-full rounded-card border border-solid
              border-neutral-200 bg-surface p-4
            "
          >
            <p className="m-0 text-sm font-medium text-heading">
              Unable to complete your request
            </p>

            <p className="mb-0 mt-2 text-xs leading-relaxed text-muted">
              Check your internet connection or try again
              in a moment.
            </p>
          </div>

          <div className="flex w-full flex-col gap-3">
            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              loading={loading}
              loadingText="Retrying..."
              onClick={handleRetry}
              leftIcon={<RefreshIcon />}
            >
              Try again
            </Button>

            <Link
              to={destination}
              replace
              className="
                inline-flex min-h-[48px] items-center
                justify-center rounded-button
                border border-solid border-neutral-200
                bg-white px-5 py-3 text-sm font-semibold
                text-heading no-underline
                transition-colors duration-200
                hover:bg-surface
                motion-reduce:transition-none
              "
            >
              {user ? "Back to dashboard" : "Back to login"}
            </Link>
          </div>

          <p className="m-0 text-xs leading-relaxed text-muted">
            If the problem persists, contact your restaurant
            administrator.
          </p>
        </div>
      </section>

      <AuthFooter />
    </main>
  );
}

function ServerIcon() {
  return (
    <svg
      className="h-12 w-12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="7" rx="2" />
      <rect x="3" y="14" width="18" height="7" rx="2" />
      <path d="M7 6.5h.01" />
      <path d="M7 17.5h.01" />
      <path d="M15 6.5h3" />
      <path d="m15 16 3 3" />
      <path d="m18 16-3 3" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 7v5h-5" />
      <path d="M4 17v-5h5" />
      <path d="M6 7a7 7 0 0 1 12-2l2 7" />
      <path d="M18 17a7 7 0 0 1-12 2l-2-7" />
    </svg>
  );
}

export default ServerError;
export { ServerError };
export type { ServerErrorProps };