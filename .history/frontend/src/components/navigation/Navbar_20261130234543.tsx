import { useLocation } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { getNavigationGroups } from "../../config/navigation";

interface NavbarProps {
  notificationCount?: number;
  onMenuClick?: () => void;
  onNotificationsClick?: () => void;
  onProfileClick?: () => void;
  className?: string;
}

function Navbar({
  notificationCount = 0,
  onMenuClick,
  onNotificationsClick,
  onProfileClick,
  className = "",
}: NavbarProps) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return null;

  const navigationItems = getNavigationGroups(user.role)
    .flatMap((group) => group.items);

  const currentPage = navigationItems.find(
    (item) => item.path === location.pathname
  );

  const pageTitle = currentPage?.label ?? "Workspace";

  const unreadCount = Math.max(
    0,
    Math.floor(notificationCount)
  );

  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date());

  return (
    <header
      className={`
        sticky top-0 z-30 flex min-h-[76px]
        items-center justify-between gap-4
        border-0 border-b border-solid border-neutral-200
        bg-white/95 px-4 backdrop-blur-md
        sm:px-6 lg:px-8
        ${className}
      `}
    >
      {/* Page heading and mobile navigation */}
      <div className="flex min-w-0 items-center gap-3">
        {onMenuClick && (
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={onMenuClick}
            className="
              flex h-10 w-10 shrink-0 cursor-pointer
              items-center justify-center rounded-xl
              border border-solid border-neutral-200
              bg-white text-heading hover:bg-surface
              lg:hidden
            "
          >
            <MenuIcon />
          </button>
        )}

        <div className="min-w-0">
          <p className="mb-1 mt-0 hidden text-xs text-muted sm:block">
            Restaurant workspace
          </p>

          <h1
            className="
              m-0 truncate text-lg font-bold
              tracking-tight text-heading sm:text-xl
            "
          >
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Navbar actions */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <div
          className="
            hidden items-center gap-2 rounded-xl
            bg-surface px-3 py-2.5
            text-xs font-medium text-neutral-600
            xl:flex
          "
        >
          <CalendarIcon />
          <span>{formattedDate}</span>
        </div>

        {/* Notifications */}
        <button
          type="button"
          aria-label={`Notifications, ${unreadCount} unread`}
          title="Notifications"
          disabled={!onNotificationsClick}
          onClick={onNotificationsClick}
          className="
            relative flex h-11 w-11 cursor-pointer
            items-center justify-center rounded-xl
            border border-solid border-neutral-200
            bg-white text-neutral-600
            transition-colors hover:bg-brand-50
            hover:text-brand-700
            disabled:cursor-not-allowed
            disabled:opacity-50
            motion-reduce:transition-none
          "
        >
          <BellIcon />

          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="
                absolute -right-1 -top-1
                flex h-5 min-w-[20px] items-center
                justify-center rounded-full
                border-2 border-solid border-white
                bg-red-600 px-1 text-[10px]
                font-semibold text-white
              "
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        <div
          aria-hidden="true"
          className="hidden h-8 w-px bg-neutral-200 sm:block"
        />

        {/* User profile */}
        <button
          type="button"
          aria-label={`Open profile for ${user.username}`}
          title="User profile"
          disabled={!onProfileClick}
          onClick={onProfileClick}
          className="
            flex cursor-pointer items-center gap-3
            rounded-xl border-0 bg-transparent
            p-1.5 text-left transition-colors
            hover:bg-surface disabled:cursor-default
            motion-reduce:transition-none
          "
        >
          <span
            className="
              flex h-10 w-10 shrink-0 items-center
              justify-center rounded-full bg-brand-100
              text-sm font-bold uppercase text-brand-700
            "
          >
            {user.username.charAt(0) || "U"}
          </span>

          <span className="hidden min-w-0 sm:block">
            <span
              className="
                block max-w-[140px] truncate
                text-sm font-semibold text-heading
              "
            >
              {user.username}
            </span>

            <span className="mt-1 block text-xs capitalize text-muted">
              {user.role}
            </span>
          </span>

          {onProfileClick && (
            <span className="hidden text-muted sm:block">
              <ChevronIcon />
            </span>
          )}
        </button>
      </div>
    </header>
  );
}

function MenuIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 10h18" />
    </svg>
  );
}

function ChevronIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export default Navbar;
export { Navbar };
export type { NavbarProps };