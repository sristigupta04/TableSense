import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import {
  getDefaultRoute,
  getNavigationGroups,
} from "../../config/navigation";

import type { NavigationIcon } from "../../config/navigation";

interface SidebarProps {
  collapsed?: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  mobile?: boolean;
  className?: string;
}

type IconName =
  | NavigationIcon
  | "logo"
  | "cube"
  | "queue"
  | "bell"
  | "team"
  | "profile"
  | "collapse"
  | "expand"
  | "logout";

const icons: Record<IconName, ReactNode> = {
  logo: (
    <>
      <path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18" />
      <path d="M20 3c-4 0-6 4-6 9v2h6M20 3v18" />
    </>
  ),

  dashboard: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),

  floor: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M10 9v12M15 3v6" />
    </>
  ),

  cube: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="M3 8v9l9 5 9-5V8M12 13v9" />
    </>
  ),

  waiter: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
      <path d="M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 3 5v3" />
    </>
  ),

  queue: (
    <>
      <circle cx="5" cy="5" r="2" />
      <circle cx="5" cy="12" r="2" />
      <circle cx="5" cy="19" r="2" />
      <path d="M11 5h10M11 12h10M11 19h10" />
    </>
  ),

  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </>
  ),

  analytics: (
    <>
      <path d="M3 3v18h18M7 16v-5M12 16V7M17 16V4" />
    </>
  ),

  team: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 20v-3a6 6 0 0 1 12 0v3" />
      <path d="M18 8v6M15 11h6" />
    </>
  ),

  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m9 3-1 3-3 1-2 4 2 3 1 3 4 3 3-2 3 1 4-3-1-4 2-3-3-4-3 1-2-3Z" />
    </>
  ),

  profile: (
    <>
      <circle cx="12" cy="7" r="4" />
      <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
    </>
  ),

  collapse: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16M16 9l-3 3 3 3" />
    </>
  ),

  expand: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16M13 9l3 3-3 3" />
    </>
  ),

  logout: (
    <>
      <path d="M10 17l5-5-5-5M15 12H3" />
      <path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" />
    </>
  ),
};

const routeIcons: Record<string, IconName> = {
  "/spatial": "cube",
  "/queue": "queue",
  "/notifications": "bell",
  "/team": "team",
  "/profile": "profile",
};

function SidebarIcon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {icons[name]}
    </svg>
  );
}

function getInitials(username: string) {
  return (
    username
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "?"
  );
}

export function Sidebar({
  collapsed,
  onToggle,
  onNavigate,
  mobile = false,
  className = "",
}: SidebarProps) {
  const { user, logout, authEnabled } = useAuth();
  const navigate = useNavigate();

  const [localCollapsed, setLocalCollapsed] =
    useState(false);

  const [signingOut, setSigningOut] =
    useState(false);

  const [logoutError, setLogoutError] =
    useState("");

  const logoutLock = useRef(false);

  const isCollapsed =
    !mobile && (collapsed ?? localCollapsed);

  const groups = getNavigationGroups(user?.role);

  const username = user?.username ?? "Unknown user";

  const roleLabel =
    user?.role === "manager"
      ? "Restaurant Manager"
      : user?.role === "waiter"
        ? "Restaurant Waiter"
        : "Unauthenticated";

  const toggleLabel = isCollapsed
    ? "Expand sidebar"
    : "Collapse sidebar";

  function toggleSidebar() {
    if (mobile) return;

    if (onToggle) {
      onToggle();
    } else {
      setLocalCollapsed((previous) => !previous);
    }
  }

  async function handleLogout() {
    if (logoutLock.current) return;

    logoutLock.current = true;
    setSigningOut(true);
    setLogoutError("");

    try {
      await logout();
      onNavigate?.();
      navigate("/login", { replace: true });
    } catch {
      setLogoutError("Unable to sign out. Try again.");
    } finally {
      logoutLock.current = false;
      setSigningOut(false);
    }
  }

  return (
    <aside
      aria-label="Application sidebar"
      className={`!m-0 !flex h-full min-h-0 shrink-0 !flex-col !border-0 !border-r !border-solid !border-neutral-200 !bg-white !p-0 transition-[width] duration-200 motion-reduce:transition-none ${
        mobile
          ? "!w-full"
          : isCollapsed
            ? "!w-[68px]"
            : "!w-[244px]"
      } ${className}`}
    >
      {/* Brand and collapse control */}

      <div
        className={`flex shrink-0 items-center gap-3 px-3 py-4 ${
          isCollapsed
            ? "flex-col justify-center"
            : "justify-between"
        }`}
      >
        <NavLink
          to={getDefaultRoute(user?.role)}
          onClick={onNavigate}
          aria-label="TableSense home"
          className="!m-0 !flex min-w-0 items-center gap-3 !p-0 !text-neutral-900 !no-underline"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f36b36] text-white">
            <SidebarIcon name="logo" />
          </div>

          {!isCollapsed && (
            <span className="truncate text-lg font-bold tracking-tight">
              TableSense
            </span>
          )}
        </NavLink>

        {!mobile && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={toggleLabel}
            aria-expanded={!isCollapsed}
            title={toggleLabel}
            className="!m-0 !flex !h-9 !w-9 shrink-0 items-center justify-center !rounded-lg !border-0 !bg-transparent !p-0 !text-neutral-500 !shadow-none hover:!bg-neutral-100"
          >
            <SidebarIcon
              name={isCollapsed ? "expand" : "collapse"}
            />
          </button>
        )}
      </div>

      {/* Role-based navigation */}

      <nav
        aria-label="Main navigation"
        className="!m-0 !flex min-h-0 flex-1 !flex-col !items-stretch !justify-start !gap-4 overflow-y-auto overflow-x-hidden !p-2.5 [scrollbar-width:thin]"
      >
        {groups.map((group) => (
          <div
            key={group.id}
            className="!flex w-full shrink-0 !flex-col gap-1"
          >
            {isCollapsed ? (
              <div className="mx-2 mb-2 h-px bg-neutral-200" />
            ) : (
              <p className="!mb-1 !mt-0 px-3 text-[10px] font-semibold uppercase tracking-widest text-neutral-400">
                {group.title}
              </p>
            )}

            {group.items.map((item) => (
              <NavLink
                key={item.id}
                to={item.path}
                end={item.exact ?? item.path === "/"}
                onClick={onNavigate}
                aria-label={item.label}
                title={isCollapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `!m-0 !flex min-h-[40px] w-full shrink-0 items-center gap-3 !rounded-lg !px-3 !py-2 text-[13px] font-medium !no-underline transition-colors ${
                    isCollapsed
                      ? "!justify-center"
                      : "!justify-start"
                  } ${
                    isActive
                      ? "!bg-orange-50 !text-orange-600"
                      : "!bg-transparent !text-neutral-600 hover:!bg-neutral-100 hover:!text-neutral-900"
                  }`
                }
              >
                <SidebarIcon
                  name={routeIcons[item.path] ?? item.icon}
                  className="h-[19px] w-[19px]"
                />

                {!isCollapsed && (
                  <span className="min-w-0 truncate">
                    {item.label}
                  </span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Current account */}

      {user && (
        <div className="shrink-0 border-t border-neutral-200 p-2.5">
          <NavLink
            to="/profile"
            onClick={onNavigate}
            aria-label="My profile"
            title={isCollapsed ? username : "My profile"}
            className={`!m-0 !flex items-center gap-3 !rounded-xl !p-2 !no-underline hover:!bg-neutral-100 ${
              isCollapsed
                ? "!justify-center"
                : "!justify-start"
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-700">
              {getInitials(username)}
            </div>

            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="!m-0 truncate text-sm font-semibold text-neutral-900">
                  {username}
                </p>

                <p className="!mb-0 !mt-1 truncate text-[11px] text-neutral-500">
                  {roleLabel}
                </p>
              </div>
            )}
          </NavLink>

          {authEnabled && (
            <button
              type="button"
              disabled={signingOut}
              onClick={() => void handleLogout()}
              title="Sign out"
              aria-label="Sign out"
              className={`!m-0 !mt-1 !flex min-h-[40px] !w-full items-center gap-3 !rounded-lg !border-0 !bg-transparent !px-3 !py-2 text-sm !text-neutral-600 !shadow-none hover:!bg-red-50 hover:!text-red-600 disabled:opacity-50 ${
                isCollapsed
                  ? "!justify-center"
                  : "!justify-start"
              }`}
            >
              <SidebarIcon name="logout" />

              {!isCollapsed && (
                <span>
                  {signingOut ? "Signing out..." : "Sign out"}
                </span>
              )}
            </button>
          )}

          {logoutError && (
            <p
              role="alert"
              title={logoutError}
              className="!m-0 p-2 text-xs text-red-600"
            >
              {isCollapsed ? "Retry" : logoutError}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
export type { SidebarProps };