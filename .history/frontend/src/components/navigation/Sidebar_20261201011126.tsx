import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  NavLink,
  useNavigate,
} from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

import {
  getNavigationGroups,
} from "../../config/navigation";

import type {
  NavigationIcon,
} from "../../config/navigation";

import ConnectionStatus from "../common/ConnectionStatus";


// Sidebar configuration.
//
// Desktop can use a collapsed sidebar.
// MobileNav can reuse the expanded sidebar.

export interface SidebarProps {
  collapsed?: boolean;

  onToggle?: () => void;

  onNavigate?: () => void;

  mobile?: boolean;

  className?: string;
}


// Lightweight SVG icon system.

type SidebarIconName =
  | NavigationIcon
  | "cube"
  | "logo"
  | "collapse"
  | "expand"
  | "logout";

interface SidebarIconProps {
  name: SidebarIconName;
  className?: string;
}

function SidebarIcon({
  name,
  className = "h-5 w-5",
}: SidebarIconProps) {
  const icons: Record<
    SidebarIconName,
    ReactNode
  > = {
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
        <path d="M3 10h18M10 10v11M15 3v7" />
      </>
    ),

    cube: (
      <>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="M3 8v9l9 5 9-5V8" />
        <path d="M12 13v9" />
      </>
    ),

    waiter: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
        <path d="M16 4a3 3 0 0 1 0 6" />
        <path d="M18 14a5 5 0 0 1 3 5v2" />
      </>
    ),

    analytics: (
      <>
        <path d="M3 3v18h18" />
        <path d="M7 16v-4M12 16V8M17 16V5" />
      </>
    ),

    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path
          d="
            M19.4 15a1.7 1.7 0 0 0 .3 1.9
            l.1.1a2 2 0 0 1-2.8 2.8
            l-.1-.1a1.7 1.7 0 0 0-1.9-.3
            1.7 1.7 0 0 0-1 1.6v.2
            a2 2 0 0 1-4 0V21
            a1.7 1.7 0 0 0-1-1.6
            1.7 1.7 0 0 0-1.9.3
            l-.1.1a2 2 0 0 1-2.8-2.8
            l.1-.1a1.7 1.7 0 0 0 .3-1.9
            1.7 1.7 0 0 0-1.6-1H3
            a2 2 0 0 1 0-4h.2
            a1.7 1.7 0 0 0 1.6-1
            1.7 1.7 0 0 0-.3-1.9
            l-.1-.1a2 2 0 0 1 2.8-2.8
            l.1.1a1.7 1.7 0 0 0 1.9.3
            1.7 1.7 0 0 0 1-1.6V3
            a2 2 0 0 1 4 0v.2
            a1.7 1.7 0 0 0 1 1.6
            1.7 1.7 0 0 0 1.9-.3
            l.1-.1a2 2 0 0 1 2.8 2.8
            l-.1.1a1.7 1.7 0 0 0-.3 1.9
            1.7 1.7 0 0 0 1.6 1h.2
            a2 2 0 0 1 0 4H21
            a1.7 1.7 0 0 0-1.6 1Z
          "
        />
      </>
    ),

    logo: (
      <>
        <path d="M4 3v7a3 3 0 0 0 6 0V3" />
        <path d="M7 3v18" />
        <path d="M20 3c-4 2-5 6-5 10h5" />
        <path d="M20 3v18" />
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
        <path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5" />
        <path d="M9 12h12M17 8l4 4-4 4" />
      </>
    ),
  };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {icons[name]}
    </svg>
  );
}


// Main sidebar.

export function Sidebar({
  collapsed,
  onToggle,
  onNavigate,
  mobile = false,
  className = "",
}: SidebarProps) {
  const {
    user,
    logout,
  } = useAuth();

  const navigate = useNavigate();

  const [localCollapsed, setLocalCollapsed] =
    useState(false);


  // Support both controlled and uncontrolled
  // sidebar layouts.
  //
  // Mobile navigation always remains expanded.

  const isCollapsed =
    !mobile &&
    (collapsed ?? localCollapsed);


  // Navigation is filtered by authenticated role.

  const groups = getNavigationGroups(
    user?.role
  );

  const username =
    user?.username ?? "Unknown user";

  const roleLabel =
    user?.role === "manager"
      ? "Restaurant Manager"
      : user?.role === "waiter"
        ? "Restaurant Waiter"
        : "Unauthenticated";

const initials =
  username
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part: string) => part.charAt(0))
    .join("")
    .toUpperCase() || "?";


  function toggleSidebar() {
    if (mobile) {
      return;
    }

    if (onToggle) {
      onToggle();
      return;
    }

    setLocalCollapsed(
      (previous) => !previous
    );
  }


  // Use the existing authentication provider.
  // App.tsx handles LiveProvider cleanup on logout.

  async function handleLogout() {
    await logout();

    onNavigate?.();

    navigate("/login", {
      replace: true,
    });
  }


  return (
    <aside
      aria-label="Application sidebar"

      className={`
        flex h-full min-h-0 shrink-0 flex-col
        border-0 border-r border-solid
        border-neutral-200 bg-white

        transition-[width] duration-200
        motion-reduce:transition-none

        ${
          mobile
            ? "w-full"
            : isCollapsed
              ? "w-[80px]"
              : "w-[264px]"
        }

        ${className}
      `}
    >

      {/* Brand header */}

      <header
        className={`
          flex min-h-[84px] shrink-0
          items-center gap-3 px-4 py-5

          ${
            isCollapsed
              ? "justify-center"
              : "justify-between"
          }
        `}
      >
        <NavLink
          to={
            user?.role === "waiter"
              ? "/waiter"
              : "/"
          }

          onClick={onNavigate}

          aria-label="TableSense home"

          className="
            flex min-w-0 items-center
            gap-3 text-inherit no-underline
          "
        >
          <div
            className="
              flex h-11 w-11 shrink-0
              items-center justify-center
              rounded-xl bg-orange-500
              text-white
              shadow-[0_5px_14px_rgba(249,115,22,0.22)]
            "
          >
            <SidebarIcon
              name="logo"
              className="h-6 w-6"
            />
          </div>

          {!isCollapsed && (
            <div className="min-w-0">
              <div
                className="
                  truncate text-lg font-bold
                  tracking-tight text-heading
                "
              >
                TableSense
              </div>

              <div
                className="
                  mt-0.5 truncate text-[10px]
                  font-medium uppercase
                  tracking-[0.12em]
                  text-neutral-400
                "
              >
                Restaurant Intelligence
              </div>
            </div>
          )}
        </NavLink>
      </header>


      {/* Desktop collapse control */}

      {!mobile && (
        <div className="shrink-0 px-4 pb-4">
          <button
            type="button"

            onClick={toggleSidebar}

            aria-label={
              isCollapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
            }

            aria-expanded={!isCollapsed}

            title={
              isCollapsed
                ? "Expand sidebar"
                : "Collapse sidebar"
            }

            className={`
              flex w-full cursor-pointer
              items-center gap-3 rounded-xl
              border border-solid
              border-neutral-200 bg-white
              px-3 py-2.5 text-neutral-500
              transition-colors
              hover:bg-neutral-50
              hover:text-neutral-900

              ${
                isCollapsed
                  ? "justify-center"
                  : ""
              }
            `}
          >
            <SidebarIcon
              name={
                isCollapsed
                  ? "expand"
                  : "collapse"
              }
              className="h-[18px] w-[18px] shrink-0"
            />

            {!isCollapsed && (
              <span className="text-xs font-medium">
                Collapse sidebar
              </span>
            )}
          </button>
        </div>
      )}


      {/* Role-based navigation */}

      <nav
        aria-label="Main navigation"

        className="
          min-h-0 flex-1 space-y-6
          overflow-y-auto overflow-x-hidden
          px-3 py-3
        "
      >
        {groups.map((group) => (
          <section key={group.id}>

            {!isCollapsed ? (
              <h2
                className="
                  mb-3 mt-0 px-3 text-[10px]
                  font-semibold uppercase
                  tracking-[0.14em]
                  text-neutral-400
                "
              >
                {group.title}
              </h2>
            ) : (
              <div
                aria-hidden="true"
                className="
                  mx-3 mb-3 h-px
                  bg-neutral-200
                "
              />
            )}

            <div className="space-y-1">
              {group.items.map((item) => {

                // Dedicated cube icon without changing
                // the existing NavigationIcon union.

                const iconName: SidebarIconName =
                  item.path === "/spatial"
                    ? "cube"
                    : item.icon;

                return (
                  <NavLink
                    key={item.id}

                    to={item.path}

                    end={
                      item.exact ??
                      item.path === "/"
                    }

                    onClick={onNavigate}

                    aria-label={item.label}

                    title={
                      isCollapsed
                        ? item.label
                        : undefined
                    }

                    className={({ isActive }) => `
                      relative flex min-h-[46px]
                      items-center gap-3
                      rounded-xl px-3 py-3
                      text-sm font-medium
                      no-underline transition-colors

                      focus-visible:outline
                      focus-visible:outline-2
                      focus-visible:outline-orange-500

                      ${
                        isCollapsed
                          ? "justify-center"
                          : ""
                      }

                      ${
                        isActive
                          ? "bg-orange-50 text-orange-600"
                          : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
                      }
                    `}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span
                            aria-hidden="true"
                            className="
                              absolute bottom-3
                              left-0 top-3 w-[3px]
                              rounded-r-full
                              bg-orange-500
                            "
                          />
                        )}

                        <SidebarIcon
                          name={iconName}
                          className="
                            h-[19px] w-[19px]
                            shrink-0
                          "
                        />

                        {!isCollapsed && (
                          <span
                            className="
                              min-w-0 flex-1 truncate
                            "
                          >
                            {item.label}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>

          </section>
        ))}
      </nav>


      {/* Backend connection status.
          Reuse the existing status component. */}

      {!isCollapsed && (
        <div className="shrink-0 px-4 pb-4">
          <div
            className="
              rounded-xl border border-solid
              border-neutral-200
              bg-neutral-50 p-3
            "
          >
            <p
              className="
                mb-2 mt-0 text-[10px]
                font-semibold uppercase
                tracking-wider text-neutral-400
              "
            >
              Backend connection
            </p>

            <ConnectionStatus />
          </div>
        </div>
      )}


      {/* Authenticated user profile */}

      <footer
        className="
          shrink-0 border-0 border-t
          border-solid border-neutral-200
          p-3
        "
      >
        {user && (
          <div
            className={`
              flex items-center gap-3
              rounded-xl p-2

              ${
                isCollapsed
                  ? "justify-center"
                  : ""
              }
            `}
          >
            <div
              title={username}

              className="
                flex h-10 w-10 shrink-0
                items-center justify-center
                rounded-full bg-orange-100
                text-sm font-semibold
                text-orange-700
              "
            >
              {initials}
            </div>

            {!isCollapsed && (
              <div className="min-w-0 flex-1">
                <div
                  className="
                    truncate text-sm
                    font-semibold text-heading
                  "
                >
                  {username}
                </div>

                <div
                  className="
                    mt-1 truncate text-[11px]
                    text-neutral-500
                  "
                >
                  {roleLabel}
                </div>
              </div>
            )}
          </div>
        )}


        {/* Sign out */}

        {user && (
          <button
            type="button"

            onClick={() => {
              void handleLogout();
            }}

            title="Sign out"

            aria-label="Sign out"

            className={`
              mt-2 flex w-full cursor-pointer
              items-center gap-3 rounded-xl
              border-0 bg-transparent
              px-3 py-3 text-sm font-medium
              text-neutral-500 transition-colors
              hover:bg-red-50 hover:text-red-600

              ${
                isCollapsed
                  ? "justify-center"
                  : ""
              }
            `}
          >
            <SidebarIcon
              name="logout"
              className="h-[19px] w-[19px] shrink-0"
            />

            {!isCollapsed && (
              <span>Sign out</span>
            )}
          </button>
        )}
      </footer>

    </aside>
  );
}


export default Sidebar;