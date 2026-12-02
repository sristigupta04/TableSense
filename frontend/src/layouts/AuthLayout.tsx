import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";

import Sidebar from "../components/navigation/Sidebar";
import MobileNav from "../components/navigation/MobileNav";
import Navbar from "../components/navigation/Navbar";
import Breadcrumb from "../components/navigation/Breadcrumb";
import ProfileMenu from "../components/navigation/ProfileMenu";

import { useAuth } from "../hooks/useAuth";
import { useLive } from "../live";
import { env } from "../config/env";

export interface DashboardLayoutProps {
  children?: ReactNode;
  notificationCount?: number;
  onNotificationsClick?: () => void;
}

interface NotificationAlert {
  id: number;
  type: string;
  level: "info" | "warning" | "critical";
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

type ActiveMenu =
  | "profile"
  | "notifications"
  | null;

const SIDEBAR_STORAGE_KEY =
  "tablesense.sidebar.collapsed";

const DESKTOP_BREAKPOINT = "(min-width: 1024px)";

const severityStyles = {
  critical: {
    text: "text-red-700",
    dot: "bg-red-500",
  },

  warning: {
    text: "text-amber-700",
    dot: "bg-amber-500",
  },

  info: {
    text: "text-blue-700",
    dot: "bg-blue-500",
  },
};

function getSavedSidebarPreference(): boolean {
  try {
    return (
      localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true"
    );
  } catch {
    return false;
  }
}

function formatAlertType(type: string): string {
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

function formatAlertTimestamp(
  timestamp: string
): string {
  const date = new Date(timestamp);

  if (!Number.isFinite(date.getTime())) {
    return "Time unavailable";
  }

  return date.toLocaleString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getAlertTime(timestamp: string): number {
  const time = Date.parse(timestamp);

  return Number.isFinite(time)
    ? time
    : -Infinity;
}

// Compact alert preview for waiter accounts.
function NotificationItem({
  alert,
}: {
  alert: NotificationAlert;
}) {
  const severity =
    severityStyles[alert.level] ??
    severityStyles.info;

  return (
    <article className="flex min-w-0 items-start gap-3 border-b border-neutral-100 px-4 py-3.5 last:border-b-0">
      <span
        aria-hidden="true"
        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${severity.dot}`}
      />

      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="m-0 break-words text-sm font-medium leading-snug text-heading">
            {formatAlertType(alert.type)}
          </h3>

          <span
            className={`text-[11px] font-medium capitalize ${severity.text}`}
          >
            {alert.level}
          </span>
        </div>

        <p className="mb-0 mt-1.5 break-words text-xs leading-relaxed text-muted">
          {alert.message}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
          {alert.table_id && (
            <span className="break-words font-medium">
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

function EmptyNotifications({
  connected,
}: {
  connected: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center justify-center px-5 py-8 text-center">
      <div className="mb-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
        <BellIcon />
      </div>

      <h3 className="m-0 text-sm font-semibold text-heading">
        {connected
          ? "No notifications"
          : "Notifications unavailable"}
      </h3>

      <p className="mb-0 mt-2 max-w-xs text-xs leading-relaxed text-muted">
        {connected
          ? "You're all caught up."
          : "Reconnect to receive the latest notifications."}
      </p>
    </div>
  );
}

function NotificationPreview({
  alerts,
  connected,
  onClose,
}: NotificationPreviewProps) {
  const panelRef = useRef<HTMLElement>(null);

  const visibleAlerts = useMemo(
    () =>
      [...alerts]
        .sort(
          (first, second) =>
            getAlertTime(second.ts) -
            getAlertTime(first.ts)
        )
        .slice(0, 5),
    [alerts]
  );

  useEffect(() => {
    function handleOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !panelRef.current?.contains(event.target)
      ) {
        onClose();
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [onClose]);

  return (
    <section
      ref={panelRef}
      aria-label="Recent notifications"
      className="
        absolute right-3 top-full z-50 mt-2
        flex w-[calc(100vw-1.5rem)] min-w-0
        max-w-[360px] flex-col overflow-hidden
        rounded-card border border-neutral-200
        bg-white shadow-panel sm:right-6
      "
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3">
        <div className="min-w-0">
          <h2 className="m-0 text-base font-semibold text-heading">
            Notifications
          </h2>

          <p className="mb-0 mt-1 text-xs text-muted">
            {alerts.length} active{" "}
            {alerts.length === 1 ? "alert" : "alerts"}
          </p>
        </div>

        <button
          type="button"
          aria-label="Close notifications"
          onClick={onClose}
          className="
            inline-flex h-10 w-10 shrink-0
            cursor-pointer items-center justify-center
            rounded-lg border-0 bg-transparent
            p-0 text-muted
            hover:bg-neutral-100 hover:text-heading
            focus-visible:outline focus-visible:outline-2
            focus-visible:outline-brand-500
          "
        >
          <CloseIcon />
        </button>
      </div>

      {!connected && visibleAlerts.length > 0 && (
        <div
          role="status"
          className="shrink-0 bg-amber-50 px-4 py-2.5 text-xs leading-relaxed text-amber-700"
        >
          Showing last received notifications.
        </div>
      )}

      <div className="max-h-[min(360px,45dvh)] min-h-0 overflow-y-auto overscroll-contain">
        {visibleAlerts.length === 0 ? (
          <EmptyNotifications connected={connected} />
        ) : (
          visibleAlerts.map((alert) => (
            <NotificationItem
              key={alert.id}
              alert={alert}
            />
          ))
        )}
      </div>

      {alerts.length > visibleAlerts.length && (
        <footer className="shrink-0 border-t border-neutral-100 px-4 py-3 text-center text-xs text-muted">
          Showing {visibleAlerts.length} most recent alerts
        </footer>
      )}
    </section>
  );
}

export function DashboardLayout({
  children,
  notificationCount,
  onNotificationsClick,
}: DashboardLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const { user } = useAuth();

  const {
    alerts,
    tables,
    connected,
  } = useLive();

  const contentRef = useRef<HTMLDivElement>(null);

  const [sidebarCollapsed, setSidebarCollapsed] =
    useState(getSavedSidebarPreference);

  const [mobileNavOpen, setMobileNavOpen] =
    useState(false);

  const [activeMenu, setActiveMenu] =
    useState<ActiveMenu>(null);

  const isManager = user?.role === "manager";
  const isWaiter = user?.role === "waiter";

  const assignedTableIds = useMemo(() => {
    if (!isWaiter || !user?.username) {
      return new Set<string>();
    }

    return new Set(
      tables
        .filter(
          (table) =>
            table.assigned_waiter === user.username
        )
        .map((table) => table.table_id)
    );
  }, [
    tables,
    isWaiter,
    user?.username,
  ]);

  // Preserve the existing role-specific alert visibility.
  const activeAlerts = useMemo(
    () =>
      alerts.filter((alert) => {
        if (alert.resolved) return false;

        if (isManager) return true;

        return (
          isWaiter &&
          alert.role === "waiter" &&
          assignedTableIds.has(alert.table_id)
        );
      }),
    [
      alerts,
      isManager,
      isWaiter,
      assignedTableIds,
    ]
  );

  const displayedNotificationCount =
    typeof notificationCount === "number" &&
    Number.isFinite(notificationCount) &&
    notificationCount >= 0
      ? Math.floor(notificationCount)
      : activeAlerts.length;

  useEffect(() => {
    try {
      localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        String(sidebarCollapsed)
      );
    } catch {
      // The layout also works without browser storage.
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    setMobileNavOpen(false);
    setActiveMenu(null);
  }, [location.key]);

  useEffect(() => {
    contentRef.current?.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [location.pathname]);

  useEffect(() => {
    setActiveMenu(null);
    setMobileNavOpen(false);
  }, [user?.username, user?.role]);

  useEffect(() => {
    const desktop = window.matchMedia(
      DESKTOP_BREAKPOINT
    );

    function handleViewportChange() {
      if (desktop.matches) {
        setMobileNavOpen(false);
      }

      setActiveMenu(null);
    }

    desktop.addEventListener(
      "change",
      handleViewportChange
    );

    return () => {
      desktop.removeEventListener(
        "change",
        handleViewportChange
      );
    };
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(
      (previous) => !previous
    );
  }, []);

  const openMobileNavigation = useCallback(() => {
    setActiveMenu(null);
    setMobileNavOpen(true);
  }, []);

  const closeMobileNavigation = useCallback(() => {
    setMobileNavOpen(false);
  }, []);

  const toggleProfileMenu = useCallback(() => {
    setActiveMenu((current) =>
      current === "profile"
        ? null
        : "profile"
    );
  }, []);

  const closeProfileMenu = useCallback(() => {
    setActiveMenu((current) =>
      current === "profile"
        ? null
        : current
    );
  }, []);

  const closeNotifications = useCallback(() => {
    setActiveMenu((current) =>
      current === "notifications"
        ? null
        : current
    );
  }, []);

  function handleNotificationsClick() {
    if (onNotificationsClick) {
      setActiveMenu(null);
      onNotificationsClick();

      return;
    }

    // Managers use the dedicated Notifications page.
    if (isManager) {
      setActiveMenu(null);
      navigate("/notifications");

      return;
    }

    // Waiters retain access to their own assigned alerts.
    if (isWaiter) {
      setActiveMenu((current) =>
        current === "notifications"
          ? null
          : "notifications"
      );
    }
  }

  return (
    <div
      className="
        flex h-screen h-[100dvh]
        w-full min-w-0 overflow-hidden
        bg-[#f7f7f8] text-heading
      "
    >
      <aside className="hidden h-full min-h-0 shrink-0 lg:block">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={toggleSidebar}
          className="h-full"
        />
      </aside>

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 w-full min-w-0 shrink-0 border-b border-neutral-200 bg-white">
          <Navbar
            notificationCount={
              displayedNotificationCount
            }
            onMenuClick={openMobileNavigation}
            onNotificationsClick={
              handleNotificationsClick
            }
            onProfileClick={toggleProfileMenu}
            className="w-full min-w-0"
          />

          <ProfileMenu
            open={activeMenu === "profile"}
            onClose={closeProfileMenu}
          />

          {activeMenu === "notifications" &&
            isWaiter && (
              <NotificationPreview
                alerts={activeAlerts}
                connected={connected}
                onClose={closeNotifications}
              />
            )}
        </header>

        {/* Shared scrollable workspace for all dashboard pages. */}
        <div
          ref={contentRef}
          id="dashboard-content"
          className="
            min-h-0 min-w-0 flex-1
            overflow-y-auto overflow-x-hidden
            overscroll-y-contain
          "
        >
          <div className="mx-auto flex min-h-full w-full min-w-0 max-w-[1920px] flex-col">
            <div className="min-w-0 shrink-0 px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5 xl:px-8 xl:pt-6">
              <Breadcrumb />
            </div>

            <div
              className="
                w-full min-w-0 flex-1
                px-4 pb-6
                sm:px-6
                xl:px-8 xl:pb-8
              "
            >
              {children ?? <Outlet />}
            </div>

            <footer
              className="
                flex min-w-0 shrink-0 flex-wrap
                items-center justify-center
                gap-2 border-t border-neutral-200
                px-4 py-4 text-center
                text-xs leading-relaxed text-muted
                sm:px-6 xl:px-8
              "
            >
              <span>
                © {new Date().getFullYear()}{" "}
                {env.APP_NAME}. All rights reserved.
              </span>
            </footer>
          </div>
        </div>
      </div>

      <MobileNav
        open={mobileNavOpen}
        onClose={closeMobileNavigation}
      />
    </div>
  );
}

function BellIcon() {
  return (
    <svg
      className="h-6 w-6 shrink-0"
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

function CloseIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export default DashboardLayout;