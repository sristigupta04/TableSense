import { useState } from "react";
import { NavLink } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import {
  getNavigationGroups,
  getDefaultRoute,
} from "../../config/navigation";

import type { NavigationIcon } from "../../config/navigation";

import AuthLogo from "../auth/AuthLogo";
import ConnectionStatus from "../common/ConnectionStatus";

interface SidebarProps {
  defaultCollapsed?: boolean;
  className?: string;
  onNavigate?: () => void;
}

function Sidebar({
  defaultCollapsed = false,
  className = "",
  onNavigate,
}: SidebarProps) {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  if (!user) return null;

  const groups = getNavigationGroups(user.role);

  return (
    <aside
      className={`
        sticky top-0 flex h-screen shrink-0 flex-col
        border-0 border-r border-solid border-neutral-200
        bg-white transition-[width] duration-300
        motion-reduce:transition-none
        ${collapsed ? "w-[80px]" : "w-[260px]"}
        ${className}
      `}
    >
      {/* Brand */}
      <header
        className={`
          flex min-h-[88px] items-center
          ${collapsed ? "justify-center px-3" : "px-5"}
        `}
      >
        <NavLink
          to={getDefaultRoute(user.role)}
          aria-label="TableSense home"
          className="min-w-0 no-underline"
          onClick={onNavigate}
        >
          <AuthLogo showName={!collapsed} />
        </NavLink>
      </header>

      {/* Navigation */}
      <nav
        aria-label="Main navigation"
        className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4"
      >
        {groups.map((group) => (
          <section key={group.id} className="mb-7">
            <h2
              className={`
                mb-3 mt-0 px-3 text-[10px]
                font-semibold uppercase tracking-widest
                text-muted
                ${collapsed ? "sr-only" : ""}
              `}
            >
              {group.title}
            </h2>

            <div className="flex flex-col gap-1.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.id}
                  to={item.path}
                  end={item.exact}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  onClick={onNavigate}
                  className={({ isActive }) => `
                    relative flex min-h-[46px] items-center
                    gap-3 rounded-xl px-3 py-2.5
                    text-sm no-underline
                    transition-colors duration-200
                    motion-reduce:transition-none
                    ${collapsed ? "justify-center" : ""}
                    ${
                      isActive
                        ? "bg-brand-50 font-semibold text-brand-700"
                        : "font-medium text-neutral-600 hover:bg-neutral-100 hover:text-heading"
                    }
                  `}
                >
                  {({ isActive }) => (
                    <>
                      <NavigationItemIcon icon={item.icon} />

                      {!collapsed && (
                        <span className="min-w-0 flex-1 truncate">
                          {item.label}
                        </span>
                      )}

                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="
                            absolute right-0 top-1/2
                            h-6 w-[3px] -translate-y-1/2
                            rounded-full bg-brand-500
                          "
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </section>
        ))}
      </nav>

      {/* Connection and user information */}
      <footer
        className="
          flex flex-col gap-4 border-0 border-t
          border-solid border-neutral-200 p-3
        "
      >
        <div
          className={`
            flex items-center
            ${collapsed ? "justify-center" : "px-2"}
          `}
        >
          <ConnectionStatus showLabel={!collapsed} />
        </div>

        <div
          className={`
            flex items-center gap-3 rounded-xl
            bg-surface p-3
            ${collapsed ? "justify-center" : ""}
          `}
        >
          <div
            className="
              flex h-10 w-10 shrink-0 items-center
              justify-center rounded-full bg-brand-100
              text-sm font-bold uppercase text-brand-700
            "
          >
            {user.username.charAt(0) || "U"}
          </div>

          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="m-0 truncate text-sm font-semibold text-heading">
                {user.username}
              </p>

              <p className="mb-0 mt-1 text-xs capitalize text-muted">
                {user.role}
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label={
            collapsed ? "Expand sidebar" : "Collapse sidebar"
          }
          aria-expanded={!collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((current) => !current)}
          className={`
            flex min-h-[42px] w-full cursor-pointer
            items-center justify-center gap-3
            rounded-xl border-0 bg-transparent px-3
            text-sm font-medium text-muted
            transition-colors hover:bg-neutral-100
            hover:text-heading
          `}
        >
          <svg
            className={`
              h-5 w-5 shrink-0 transition-transform
              motion-reduce:transition-none
              ${collapsed ? "rotate-180" : ""}
            `}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m11 17-5-5 5-5" />
            <path d="m18 17-5-5 5-5" />
          </svg>

          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </footer>
    </aside>
  );
}

function NavigationItemIcon({
  icon,
}: {
  icon: NavigationIcon;
}) {
  const icons = {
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
        <path d="M3 10h18M10 10v11" />
      </>
    ),

    waiter: (
      <>
        <path d="M4 3v6a3 3 0 0 0 6 0V3" />
        <path d="M7 3v18" />
        <path d="M20 3c-4 2-5 6-5 10h5" />
        <path d="M20 3v18" />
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
        <path d="M4 6h16M4 12h16M4 18h16" />
        <circle cx="8" cy="6" r="2" fill="currentColor" />
        <circle cx="16" cy="12" r="2" fill="currentColor" />
        <circle cx="10" cy="18" r="2" fill="currentColor" />
      </>
    ),
  };

  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[icon]}
    </svg>
  );
}

export default Sidebar;
export { Sidebar };
export type { SidebarProps };