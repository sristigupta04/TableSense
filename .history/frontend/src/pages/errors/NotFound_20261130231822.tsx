export {};
import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import AuthLogo from "../../components/auth/AuthLogo";
import AuthFooter from "../../components/auth/AuthFooter";

function NotFound() {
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
            <SearchIcon />
          </div>

          <span
            aria-hidden="true"
            className="
              text-7xl font-extrabold tracking-tighter
              text-brand-500 sm:text-8xl
            "
          >
            404
          </span>

          <h1 className="m-0 text-3xl font-bold tracking-tight text-heading">
            Page not found
          </h1>

          <p className="m-0 text-sm leading-relaxed text-muted">
            The page you are looking for may have been moved,
            removed, or is no longer available.
          </p>

          <Link
            to={destination}
            replace
            className="
              mt-3 inline-flex min-h-[48px] w-full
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
            <HomeIcon />

            {user ? "Back to dashboard" : "Back to login"}
          </Link>

          <p className="m-0 text-xs leading-relaxed text-muted">
            If the problem continues, contact your restaurant
            administrator.
          </p>
        </div>
      </section>

      <AuthFooter />
    </main>
  );
}

function SearchIcon() {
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
      <circle cx="10.5" cy="10.5" r="7" />
      <path d="m16 16 5 5" />
      <path d="M8.5 8.5l4 4" />
      <path d="m12.5 8.5-4 4" />
    </svg>
  );
}

function HomeIcon() {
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
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v12h14V9" />
      <path d="M9 21v-7h6v7" />
    </svg>
  );
}

export default NotFound;
export { NotFound };