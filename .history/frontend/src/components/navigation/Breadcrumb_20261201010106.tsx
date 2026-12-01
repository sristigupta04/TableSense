import { Link, useLocation } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

import {
  getNavigationItem,
  getDefaultRoute,
} from "../../config/navigation";

interface BreadcrumbProps {
  className?: string;
}

const errorPageLabels: Record<string, string> = {
  "/unauthorized": "Access Denied",
  "/server-error": "Server Error",
};

export function Breadcrumb({
  className = "",
}: BreadcrumbProps) {
  const { user } = useAuth();
  const { pathname } = useLocation();

  const currentPath = pathname.replace(/\/+$/, "") || "/";
  const homePath = getDefaultRoute(user?.role);

  // Resolve page names using the shared navigation config.
  const currentPage = getNavigationItem(
    currentPath,
    user?.role
  );

  const pageLabel =
    currentPage?.label ??
    errorPageLabels[currentPath] ??
    "Page Not Found";

  const isHome = currentPath === homePath;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`min-w-0 ${className}`}
    >
      <ol
        className="
          m-0 flex list-none flex-wrap items-center
          gap-2 p-0 text-xs sm:text-sm
        "
      >
        {/* Role-specific home link */}
        <li className="flex shrink-0 items-center">
          {isHome ? (
            <span
              aria-current="page"
              className="flex items-center gap-2 font-medium text-heading"
            >
              <HomeIcon />

              {currentPage?.label ?? "Dashboard"}
            </span>
          ) : (
            <Link
              to={homePath}
              className="
                flex items-center gap-2 rounded-md
                text-neutral-500 no-underline
                transition-colors hover:text-orange-600
                focus-visible:outline
                focus-visible:outline-orange-500
              "
            >
              <HomeIcon />

              <span>Home</span>
            </Link>
          )}
        </li>

        {/* Current page */}
        {!isHome && (
          <>
            <li
              aria-hidden="true"
              className="flex items-center text-neutral-300"
            >
              <ChevronIcon />
            </li>

            <li className="min-w-0">
              <span
                aria-current="page"
                className="
                  break-words font-medium
                  text-heading
                "
              >
                {pageLabel}
              </span>
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}

function HomeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v12h14V9" />
      <path d="M9 21v-7h6v7" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

export default Breadcrumb;