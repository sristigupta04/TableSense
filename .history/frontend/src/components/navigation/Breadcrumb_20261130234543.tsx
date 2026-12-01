import { Link, useLocation } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import {
  getDefaultRoute,
  getNavigationGroups,
} from "../../config/navigation";

interface BreadcrumbProps {
  className?: string;
  labels?: Record<string, string>;
}

function formatLabel(segment: string): string {
  let label = segment;

  try {
    label = decodeURIComponent(segment);
  } catch {
    // Keep the original segment if decoding fails.
  }

  return label
    .replace(/[-_]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function Breadcrumb({
  className = "",
  labels = {},
}: BreadcrumbProps) {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (!user) return null;

  const homePath = getDefaultRoute(user.role);

  const navigationItems = getNavigationGroups(user.role)
    .flatMap((group) => group.items);

  const routeLabels = new Map(
    navigationItems.map((item) => [item.path, item.label])
  );

  const currentPath = pathname.replace(/\/+$/, "") || "/";

  const segments = currentPath.split("/").filter(Boolean);

  const breadcrumbs = segments
    .map((segment, index) => {
      const path = `/${segments.slice(0, index + 1).join("/")}`;

      return {
        path,
        label:
          labels[path] ??
          routeLabels.get(path) ??
          formatLabel(segment),
        isCurrent: path === currentPath,
        isNavigable: routeLabels.has(path),
      };
    })
    .filter((item) => item.path !== homePath);

  const isHome = currentPath === homePath;

  return (
    <nav
      aria-label="Breadcrumb"
      className={`min-w-0 ${className}`}
    >
      <ol
        className="
          m-0 flex list-none flex-wrap items-center
          gap-x-2 gap-y-2 p-0 text-sm
        "
      >
        <li className="flex items-center">
          {isHome ? (
            <span
              aria-current="page"
              className="
                inline-flex items-center gap-2
                font-semibold text-brand-700
              "
            >
              <HomeIcon />
              <span>Home</span>
            </span>
          ) : (
            <Link
              to={homePath}
              className="
                inline-flex items-center gap-2
                rounded-md font-medium text-muted
                no-underline transition-colors
                hover:text-brand-700
                motion-reduce:transition-none
              "
            >
              <HomeIcon />
              <span>Home</span>
            </Link>
          )}
        </li>

        {breadcrumbs.map((item) => (
          <li
            key={item.path}
            className="flex min-w-0 items-center gap-2"
          >
            <ChevronIcon />

            {item.isCurrent ? (
              <span
                aria-current="page"
                className="
                  max-w-[240px] truncate
                  font-semibold text-heading
                "
                title={item.label}
              >
                {item.label}
              </span>
            ) : item.isNavigable ? (
              <Link
                to={item.path}
                className="
                  max-w-[180px] truncate rounded-md
                  font-medium text-muted no-underline
                  transition-colors hover:text-brand-700
                  motion-reduce:transition-none
                "
                title={item.label}
              >
                {item.label}
              </Link>
            ) : (
              <span
                className="max-w-[180px] truncate text-muted"
                title={item.label}
              >
                {item.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function HomeIcon() {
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
      <path d="m3 10 9-7 9 7" />
      <path d="M5 9v12h14V9" />
      <path d="M9 21v-7h6v7" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0 text-neutral-400"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

export default Breadcrumb;
export { Breadcrumb };
export type { BreadcrumbProps };