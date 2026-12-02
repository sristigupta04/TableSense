import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { getDefaultRoute } from "../../config/navigation";

import AuthLogo from "../../components/auth/AuthLogo";
import AuthFooter from "../../components/auth/AuthFooter";

function Unauthorized() {
  const { user } = useAuth();

  const destination = getDefaultRoute(user?.role);

  const returnLabel =
    user?.role === "manager" ||
    user?.role === "waiter"
      ? "Back to dashboard"
      : "Back to sign in";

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
        <div className="flex w-full min-w-0 max-w-sm flex-col items-center gap-4 text-center sm:gap-5">
          <span
            aria-hidden="true"
            className="
              text-7xl font-bold leading-none
              tracking-tighter text-brand-500
              sm:text-8xl
            "
          >
            403
          </span>

          <h1 className="!m-0 text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
            Access denied
          </h1>

          <p className="!m-0 max-w-sm text-sm leading-relaxed text-muted">
            You don't have permission to access this page.
            Contact your restaurant administrator if you
            need access.
          </p>

          <Link
            to={destination}
            replace
            className="
              mt-2 inline-flex min-h-[48px]
              w-full max-w-[280px] items-center
              justify-center gap-2 rounded-button
              bg-brand-500 px-5 py-3
              text-sm font-semibold !text-white
              !no-underline transition-colors
              hover:bg-brand-600
              focus-visible:outline
              focus-visible:outline-2
              focus-visible:outline-offset-2
              focus-visible:outline-brand-500
              motion-reduce:transition-none
            "
          >
            <ArrowIcon />

            {returnLabel}
          </Link>
        </div>
      </section>

      <div className="shrink-0 py-5">
        <AuthFooter />
      </div>
    </main>
  );
}

function ArrowIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 19-7-7 7-7M5 12h14" />
    </svg>
  );
}

export default Unauthorized;
export { Unauthorized };