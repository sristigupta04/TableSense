import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { getDefaultRoute } from "../../config/navigation";

import AuthLogo from "../../components/auth/AuthLogo";
import AuthFooter from "../../components/auth/AuthFooter";
import Button from "../../components/ui/Button";

interface ServerErrorProps {
  message?: string;
  onRetry?: () => void;
  loading?: boolean;
}

function ServerError({
  message = "We're unable to complete your request right now. Please try again.",
  onRetry,
  loading = false,
}: ServerErrorProps) {
  const { user } = useAuth();

  const destination = getDefaultRoute(user?.role);

  const returnLabel =
    user?.role === "manager" ||
    user?.role === "waiter"
      ? "Back to dashboard"
      : "Back to sign in";

  function handleRetry() {
    if (loading) return;

    if (onRetry) {
      onRetry();
      return;
    }

    window.location.reload();
  }

  return (
    <main
      className="
        !m-0 flex min-h-screen min-h-[100dvh]
        w-full min-w-0 !max-w-none flex-col
        bg-white !px-4 !py-0 sm:!px-6
      "
    >
      <header className="flex shrink-0 justify-center py-6 sm:py-8">
        <AuthLogo />
      </header>

      <section className="flex min-w-0 flex-1 items-center justify-center py-8 sm:py-12">
        <div
          aria-busy={loading}
          className="flex w-full min-w-0 max-w-sm flex-col items-center gap-4 text-center sm:gap-5"
        >
          <span
            aria-hidden="true"
            className="
              text-7xl font-bold leading-none
              tracking-tighter text-brand-500
              sm:text-8xl
            "
          >
            500
          </span>

          <h1 className="!m-0 text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
            Something went wrong
          </h1>

          <p
            role="alert"
            className="!m-0 max-w-sm break-words text-sm leading-relaxed text-muted"
          >
            {message}
          </p>

          <div className="mt-2 flex w-full max-w-[280px] flex-col gap-3">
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
                inline-flex min-h-[48px] w-full
                items-center justify-center gap-2
                rounded-button border border-solid
                border-neutral-200 bg-white
                px-5 py-3 text-sm font-medium
                !text-heading !no-underline
                transition-colors
                hover:bg-neutral-50
                focus-visible:outline
                focus-visible:outline-2
                focus-visible:outline-offset-2
                focus-visible:outline-brand-500
                motion-reduce:transition-none
              "
            >
              {returnLabel}
            </Link>
          </div>
        </div>
      </section>

      <div className="shrink-0 py-5">
        <AuthFooter />
      </div>
    </main>
  );
}

function RefreshIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11a8 8 0 1 0-2 6" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

export default ServerError;
export { ServerError };
export type { ServerErrorProps };