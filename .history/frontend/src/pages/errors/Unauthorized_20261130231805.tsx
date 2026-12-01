import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import AuthLogo from "../../components/auth/AuthLogo";
import AuthFooter from "../../components/auth/AuthFooter";

function Unauthorized() {
  const { user } = useAuth();

  const destination = !user
    ? "/login"
    : user.role === "manager"
      ? "/"
      : "/waiter";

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
            <ShieldIcon />
          </div>

          <span className="text-sm font-semibold tracking-widest text-brand-700">
            ERROR 403
          </span>

          <h1 className="m-0 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
            Access denied
          </h1>

          <p className="m-0 text-sm leading-relaxed text-muted">
            You don't have permission to access this page.
            Please contact your restaurant administrator
            if you believe you should have access.
          </p>

          {user && (
            <div
              className="
                w-full rounded-card border border-solid
                border-neutral-200 bg-surface p-4
              "
            >
              <p className="m-0 text-xs text-muted">
                Signed in as
              </p>

              <p className="mb-2 mt-1 break-all text-sm font-semibold text-heading">
                {user.username}
              </p>

              <span
                className="
                  inline-flex rounded-full bg-brand-100
                  px-3 py-1 text-xs font-medium
                  capitalize text-brand-700
                "
              >
                {user.role}
              </span>
            </div>
          )}

          <Link
            to={destination}
            replace
            className="
              mt-2 inline-flex min-h-[48px] w-full
              items-center justify-center gap-2
              rounded-button bg-brand-700 px-5 py-3
              text-sm font-semibold text-white
              no-underline shadow-brand
              transition-colors duration-200
              hover:bg-brand-800
              focus-visible:outline focus-visible:outline-2
              focus-visible:outline-offset-2
              focus-visible:outline-brand-500
              motion-reduce:transition-none
            "
          >
            <ArrowIcon />

            {user ? "Back to dashboard" : "Back to login"}
          </Link>

          <p className="m-0 text-xs text-muted">
            Access is restricted to authorized restaurant staff.
          </p>
        </div>
      </section>

      <AuthFooter />
    </main>
  );
}

function ShieldIcon() {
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
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 9 6 6" />
      <path d="m15 9-6 6" />
    </svg>
  );
}

function ArrowIcon() {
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
      <path d="m12 19-7-7 7-7" />
      <path d="M5 12h14" />
    </svg>
  );
}

export default Unauthorized;
export { Unauthorized };