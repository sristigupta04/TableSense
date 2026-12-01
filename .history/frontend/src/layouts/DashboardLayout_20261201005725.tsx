import {
  useEffect,
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  Outlet,
  useLocation,
} from "react-router-dom";

import Sidebar from "../components/navigation/Sidebar";
import MobileNav from "../components/navigation/MobileNav";
import Navbar from "../components/navigation/Navbar";
import Breadcrumb from "../components/navigation/Breadcrumb";
import ProfileMenu from "../components/navigation/ProfileMenu";

import { useAuth } from "../hooks/useAuth";
import { useLive } from "../live";


// Dashboard layout configuration.

export interface DashboardLayoutProps {
  children?: ReactNode;

  notificationCount?: number;

  onNotificationsClick?: () => void;
}


// Store only the sidebar display preference.
// Authentication and restaurant data are not stored here.

const SIDEBAR_STORAGE_KEY =
  "tablesense.sidebar.collapsed";


// Restore the previous sidebar preference.

function getSavedSidebarPreference(): boolean {
  try {
    return (
      localStorage.getItem(
        SIDEBAR_STORAGE_KEY
      ) === "true"
    );
  } catch {
    return false;
  }
}


// Main authenticated dashboard layout.

export function DashboardLayout({
  children,
  notificationCount,
  onNotificationsClick,
}: DashboardLayoutProps) {
  const location = useLocation();

  const { user } = useAuth();

  const {
    alerts,
    connected,
  } = useLive();


  // Desktop sidebar preference.

  const [
    sidebarCollapsed,
    setSidebarCollapsed,
  ] = useState(
    getSavedSidebarPreference
  );


  // Mobile navigation drawer.

  const [
    mobileNavOpen,
    setMobileNavOpen,
  ] = useState(false);


  // User profile menu.

  const [
    profileMenuOpen,
    setProfileMenuOpen,
  ] = useState(false);


  // Notification preview.

  const [
    notificationsOpen,
    setNotificationsOpen,
  ] = useState(false);


  // Use actual backend alerts.
  // Do not generate artificial notifications.

  const activeAlerts = alerts.filter(
    (alert) => !alert.resolved
  );

  const displayedNotificationCount =
    notificationCount ??
    activeAlerts.length;


  // Save the desktop sidebar preference.

  useEffect(() => {
    try {
      localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        String(sidebarCollapsed)
      );
    } catch {
      // The dashboard remains usable even
      // when browser storage is unavailable.
    }
  }, [sidebarCollapsed]);


  // Close temporary menus when the route changes.
  // Keep the desktop sidebar preference unchanged.

  useEffect(() => {
    setMobileNavOpen(false);
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
  }, [location.key]);


  // Close temporary menus using Escape.

  useEffect(() => {
    function handleEscape(
      event: KeyboardEvent
    ) {
      if (event.key !== "Escape") {
        return;
      }

      setProfileMenuOpen(false);
      setNotificationsOpen(false);
    }

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);


  // Keep the desktop sidebar state synchronized
  // with the controlled Sidebar component.

  function toggleSidebar() {
    setSidebarCollapsed(
      (previous) => !previous
    );
  }


  function openMobileNavigation() {
    setProfileMenuOpen(false);
    setNotificationsOpen(false);
    setMobileNavOpen(true);
  }


  function closeMobileNavigation() {
    setMobileNavOpen(false);
  }


  function toggleProfileMenu() {
    setNotificationsOpen(false);

    setProfileMenuOpen(
      (previous) => !previous
    );
  }


  function closeProfileMenu() {
    setProfileMenuOpen(false);
  }


  function handleNotificationsClick() {
    setProfileMenuOpen(false);

    // Allow the parent application to provide
    // its own notification handling.

    if (onNotificationsClick) {
      onNotificationsClick();
      return;
    }

    setNotificationsOpen(
      (previous) => !previous
    );
  }


  return (
    <div
      className="
        flex h-screen h-[100dvh]
        w-full overflow-hidden
        bg-[#f7f7f8]
        text-heading
      "
    >

      {/* Desktop sidebar.
          Hidden on screens below 1024px. */}

      <div
        className="
          hidden h-full shrink-0
          lg:block
        "
      >
        <Sidebar
          collapsed={sidebarCollapsed}

          onToggle={toggleSidebar}

          className="h-full"
        />
      </div>


      {/* Main dashboard workspace */}

      <div
        className="
          relative flex min-h-0
          min-w-0 flex-1 flex-col
          overflow-hidden
        "
      >

        {/* Persistent dashboard navbar */}

        <header
          className="
            relative z-30 shrink-0
            border-0 border-b border-solid
            border-neutral-200
            bg-white
          "
        >
          <Navbar
            notificationCount={
              displayedNotificationCount
            }

            onMenuClick={
              openMobileNavigation
            }

            onNotificationsClick={
              handleNotificationsClick
            }

            onProfileClick={
              toggleProfileMenu
            }

            className="w-full"
          />


          {/* Existing profile menu */}

          <ProfileMenu
            open={profileMenuOpen}

            onClose={closeProfileMenu}
          />


          {/* Notification preview.
              Uses the existing LiveProvider alerts. */}

          {notificationsOpen && (
            <NotificationPreview
              alerts={activeAlerts}

              connected={connected}

              onClose={() => {
                setNotificationsOpen(false);
              }}
            />
          )}

        </header>


        {/* Scrollable page content.
            Sidebar and navbar remain visible. */}

        <div
          id="dashboard-content"

          className="
            min-h-0 min-w-0 flex-1
            overflow-y-auto overflow-x-hidden
            overscroll-contain
          "
        >
          <div
            className="
              mx-auto flex min-h-full
              w-full max-w-[1920px]
              flex-col
            "
          >

            {/* Page breadcrumb */}

            <div
              className="
                px-4 pb-3 pt-5
                sm:px-6
                xl:px-8 xl:pt-6
              "
            >
              <Breadcrumb />
            </div>


            {/* Active route content */}

            <div
              className="
                min-w-0 flex-1
                px-4 pb-6
                sm:px-6
                xl:px-8 xl:pb-8
              "
            >
              {children ?? <Outlet />}
            </div>


            {/* Dashboard footer */}

            <footer
              className="
                flex flex-wrap items-center
                justify-between gap-3
                border-0 border-t border-solid
                border-neutral-200
                px-4 py-4
                text-xs text-neutral-400
                sm:px-6 xl:px-8
              "
            >
              <span>
                © {new Date().getFullYear()} TableSense
              </span>

              <div
                className="
                  flex flex-wrap
                  items-center gap-3
                "
              >
                {user && (
                  <span className="capitalize">
                    {user.role} workspace
                  </span>
                )}

                <span
                  aria-hidden="true"
                  className="
                    hidden h-1 w-1
                    rounded-full
                    bg-neutral-300
                    sm:block
                  "
                />

                <span>
                  Restaurant Intelligence
                </span>
              </div>
            </footer>

          </div>
        </div>

      </div>


      {/* Mobile drawer.
          Reuses the Sidebar from File 113.
          Mount only when needed. */}

      {mobileNavOpen && (
        <MobileNav
          open={mobileNavOpen}

          onClose={
            closeMobileNavigation
          }
        />
      )}

    </div>
  );
}


// Notification preview types.

interface NotificationAlert {
  id: number;

  type: string;

  level:
    | "info"
    | "warning"
    | "critical";

  table_id: string;

  message: string;

  ts: string;

  resolved: boolean;
}

interface NotificationPreviewProps {
  alerts: NotificationAlert[];

  connected: boolean;

  onClose: () => void;
}


// Lightweight notification preview.
//
// No additional API requests.
// No unsupported notification routes.
// No fake acknowledgement operations.

function NotificationPreview({
  alerts,
  connected,
  onClose,
}: NotificationPreviewProps) {
  const visibleAlerts = [...alerts]
    .sort((first, second) => {
      const firstTime =
        Date.parse(first.ts) || 0;

      const secondTime =
        Date.parse(second.ts) || 0;

      return secondTime - firstTime;
    })
    .slice(0, 6);


  return (
    <>
      {/* Outside-click dismiss layer */}

      <button
        type="button"

        tabIndex={-1}

        aria-label="Close notifications"

        onClick={onClose}

        className="
          fixed inset-0 z-40
          cursor-default border-0
          bg-transparent
        "
      />


      {/* Notification panel */}

      <section
        aria-label="Restaurant notifications"

        className="
          absolute right-3 top-full
          z-50 mt-2
          w-[calc(100vw-24px)]
          max-w-[380px]
          overflow-hidden rounded-2xl
          border border-solid
          border-neutral-200
          bg-white shadow-xl
          sm:right-6
        "
      >

        {/* Panel header */}

        <div
          className="
            flex items-center
            justify-between gap-3
            border-0 border-b border-solid
            border-neutral-100
            p-4
          "
        >
          <div>
            <h2
              className="
                m-0 text-base
                font-semibold text-heading
              "
            >
              Notifications
            </h2>

            <p
              className="
                mb-0 mt-1
                text-xs text-neutral-500
              "
            >
              {alerts.length} active restaurant alerts
            </p>
          </div>

          <button
            type="button"

            aria-label="Close notifications"

            onClick={onClose}

            className="
              flex h-8 w-8
              cursor-pointer items-center
              justify-center rounded-lg
              border-0 bg-neutral-100
              text-lg text-neutral-500
              hover:bg-neutral-200
            "
          >
            ×
          </button>
        </div>


        {/* Connection warning */}

        {!connected && (
          <div
            role="status"

            className="
              bg-amber-50 px-4 py-2
              text-xs text-amber-700
            "
          >
            Live connection unavailable.
            Showing received alert data.
          </div>
        )}


        {/* Notification records */}

        <div
          className="
            max-h-[min(420px,60dvh)]
            overflow-y-auto
            overscroll-contain
          "
        >
          {visibleAlerts.length === 0 ? (
            <div
              className="
                flex flex-col
                items-center justify-center
                px-6 py-10 text-center
              "
            >
              <div
                className="
                  mb-4 flex h-12 w-12
                  items-center justify-center
                  rounded-full bg-neutral-100
                  text-neutral-400
                "
              >
                <svg
                  viewBox="0 0 24 24"

                  fill="none"

                  stroke="currentColor"

                  strokeWidth={1.6}

                  strokeLinecap="round"

                  strokeLinejoin="round"

                  aria-hidden="true"

                  className="h-6 w-6"
                >
                  <path
                    d="
                      M18 8a6 6 0 0 0-12 0
                      c0 7-3 7-3 9h18
                      c0-2-3-2-3-9
                    "
                  />

                  <path d="M10 21h4" />
                </svg>
              </div>

              <p
                className="
                  m-0 text-sm
                  font-semibold text-heading
                "
              >
                No active alerts received
              </p>

              <p
                className="
                  mb-0 mt-2 text-xs
                  leading-relaxed
                  text-neutral-500
                "
              >
                Restaurant alerts will appear here
                when received from the backend.
              </p>
            </div>
          ) : (
            visibleAlerts.map((alert) => (
              <NotificationItem
                key={alert.id}

                alert={alert}
              />
            ))
          )}
        </div>


        {/* Preview footer */}

        <div
          className="
            border-0 border-t border-solid
            border-neutral-100
            bg-neutral-50 px-4 py-3
            text-center text-xs
            text-neutral-500
          "
        >
          Showing {visibleAlerts.length} of{" "}
          {alerts.length} received active alerts
        </div>

      </section>
    </>
  );
}


// Individual backend alert.

interface NotificationItemProps {
  alert: NotificationAlert;
}

function NotificationItem({
  alert,
}: NotificationItemProps) {
  const severityStyles = {
    critical: {
      background: "bg-red-50",
      text: "text-red-600",
      dot: "bg-red-500",
    },

    warning: {
      background: "bg-amber-50",
      text: "text-amber-600",
      dot: "bg-amber-500",
    },

    info: {
      background: "bg-blue-50",
      text: "text-blue-600",
      dot: "bg-blue-500",
    },
  };

  const severity =
    severityStyles[alert.level];


  return (
    <article
      className="
        flex items-start gap-3
        border-0 border-b border-solid
        border-neutral-100 p-4
        last:border-b-0
      "
    >
      <div
        className={`
          flex h-9 w-9 shrink-0
          items-center justify-center
          rounded-xl

          ${severity.background}
          ${severity.text}
        `}
      >
        <svg
          viewBox="0 0 24 24"

          fill="none"

          stroke="currentColor"

          strokeWidth={1.8}

          strokeLinecap="round"

          strokeLinejoin="round"

          aria-hidden="true"

          className="h-5 w-5"
        >
          <circle
            cx="12"
            cy="12"
            r="9"
          />

          <path d="M12 8v5" />

          <path d="M12 16h.01" />
        </svg>
      </div>


      <div className="min-w-0 flex-1">
        <div
          className="
            flex flex-wrap
            items-center gap-2
          "
        >
          <span
            className="
              text-sm font-semibold
              text-heading
            "
          >
            {formatAlertType(alert.type)}
          </span>

          <span
            className={`
              inline-flex items-center
              gap-1 text-[10px]
              font-medium capitalize

              ${severity.text}
            `}
          >
            <span
              className={`
                h-1.5 w-1.5
                rounded-full

                ${severity.dot}
              `}
            />

            {alert.level}
          </span>
        </div>

        <p
          className="
            mb-0 mt-1 break-words
            text-xs leading-relaxed
            text-neutral-600
          "
        >
          {alert.message}
        </p>

        <div
          className="
            mt-2 flex flex-wrap
            items-center gap-2
            text-[11px] text-neutral-400
          "
        >
          {alert.table_id && (
            <span>
              {alert.table_id}
            </span>
          )}

          <span>
            {formatAlertTimestamp(alert.ts)}
          </span>
        </div>
      </div>
    </article>
  );
}


// Format backend alert names for display.

function formatAlertType(
  type: string
): string {
  const formatted = type
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();

  if (!formatted) {
    return "Restaurant alert";
  }

  return (
    formatted.charAt(0).toUpperCase() +
    formatted.slice(1)
  );
}


// Format the actual backend alert timestamp.

function formatAlertTimestamp(
  timestamp: string
): string {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Time unavailable";
  }

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}


export default DashboardLayout;