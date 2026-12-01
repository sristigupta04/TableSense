import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Skeleton from "../ui/Skeleton";
import EmptyState from "../ui/EmptyState";

type AlertSeverity = "critical" | "warning" | "info";

type AlertCategory =
  | "service"
  | "cleaning"
  | "occupancy"
  | "ai"
  | "camera"
  | "system";

interface RestaurantAlert {
  id: string;
  title: string;
  message?: string;
  severity: AlertSeverity;
  category: AlertCategory;
  timestamp: string;
  tableId?: string | number;
  confidence?: number;
  acknowledged?: boolean;
}

interface AlertPanelProps {
  alerts: RestaurantAlert[];
  loading?: boolean;
  connected?: boolean;
  maxItems?: number;
  acknowledgingId?: string | null;
  onAcknowledge?: (alert: RestaurantAlert) => void;
  onViewAll?: () => void;
  className?: string;
}

const severityStyles = {
  critical: {
    label: "Critical",
    variant: "danger",
    background: "bg-red-50",
    border: "border-l-red-500",
    icon: "bg-red-100 text-red-600",
  },

  warning: {
    label: "Warning",
    variant: "warning",
    background: "bg-amber-50",
    border: "border-l-amber-500",
    icon: "bg-amber-100 text-amber-600",
  },

  info: {
    label: "Information",
    variant: "info",
    background: "bg-blue-50",
    border: "border-l-blue-500",
    icon: "bg-blue-100 text-blue-600",
  },
} as const;

const severityOrder: Record<AlertSeverity, number> = {
  critical: 3,
  warning: 2,
  info: 1,
};

const categoryLabels: Record<AlertCategory, string> = {
  service: "Table service",
  cleaning: "Cleaning",
  occupancy: "Occupancy",
  ai: "AI detection",
  camera: "Camera monitoring",
  system: "System",
};

function getTimestamp(timestamp: string) {
  const time = new Date(timestamp).getTime();

  return Number.isFinite(time) ? time : 0;
}

function formatAlertTime(timestamp: string, now: number) {
  const time = new Date(timestamp).getTime();

  if (!Number.isFinite(time)) return "Unknown time";

  const seconds = Math.floor((now - time) / 1000);

  if (seconds < -60) {
    return new Date(time).toLocaleString("en-IN");
  }

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) return `${hours} hr ago`;

  return new Date(time).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function AlertPanel({
  alerts,
  loading = false,
  connected,
  maxItems = 5,
  acknowledgingId = null,
  onAcknowledge,
  onViewAll,
  className = "",
}: AlertPanelProps) {
  const [now, setNow] = useState(Date.now);

  const [filter, setFilter] = useState<
    "all" | AlertSeverity
  >("all");

  // Update relative timestamps without additional API requests.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const activeAlerts = alerts.filter(
    (alert) => !alert.acknowledged
  );

  const criticalCount = activeAlerts.filter(
    (alert) => alert.severity === "critical"
  ).length;

  const warningCount = activeAlerts.filter(
    (alert) => alert.severity === "warning"
  ).length;

  const infoCount = activeAlerts.filter(
    (alert) => alert.severity === "info"
  ).length;

  const filteredAlerts = activeAlerts
    .filter(
      (alert) =>
        filter === "all" || alert.severity === filter
    )
    .sort((first, second) => {
      const severityDifference =
        severityOrder[second.severity] -
        severityOrder[first.severity];

      return (
        severityDifference ||
        getTimestamp(second.timestamp) -
          getTimestamp(first.timestamp)
      );
    });

  const visibleAlerts = filteredAlerts.slice(
    0,
    Math.max(1, Math.floor(maxItems))
  );

  return (
    <Card
      padding="lg"
      className={`h-full min-w-0 ${className}`}
    >
      {/* Alert panel header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="m-0 text-lg font-semibold text-heading">
              Restaurant Alerts
            </h2>

            {!loading && activeAlerts.length > 0 && (
              <Badge
                variant={criticalCount > 0 ? "danger" : "brand"}
              >
                {activeAlerts.length}
              </Badge>
            )}
          </div>

          <p className="mb-0 mt-1 text-sm text-muted">
            Monitor restaurant activity and service issues
          </p>
        </div>

        {connected !== undefined && (
          <Badge
            variant={connected ? "success" : "default"}
            dot
            pulse={connected}
          >
            {connected ? "Live" : "Disconnected"}
          </Badge>
        )}
      </div>

      {/* Alert summary */}
      {!loading && (
        <div className="mt-6 grid grid-cols-3 gap-3">
          <AlertMetric
            label="Critical"
            count={criticalCount}
            color="bg-red-50 text-red-600"
          />

          <AlertMetric
            label="Warnings"
            count={warningCount}
            color="bg-amber-50 text-amber-600"
          />

          <AlertMetric
            label="Information"
            count={infoCount}
            color="bg-blue-50 text-blue-600"
          />
        </div>
      )}

      {/* Severity filters */}
      {!loading && activeAlerts.length > 0 && (
        <div
          role="group"
          aria-label="Filter alerts by severity"
          className="mt-5 flex flex-wrap items-center gap-2"
        >
          {(
            [
              { value: "all", label: "All alerts" },
              { value: "critical", label: "Critical" },
              { value: "warning", label: "Warning" },
              { value: "info", label: "Info" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
              className={`
                cursor-pointer rounded-full
                border-0 px-3 py-1.5
                text-xs font-semibold
                transition-colors
                motion-reduce:transition-none
                ${
                  filter === item.value
                    ? "bg-brand-100 text-brand-700"
                    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                }
              `}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Alert list */}
      <div className="mt-5">
        {loading ? (
          <AlertSkeleton />
        ) : visibleAlerts.length === 0 ? (
          <EmptyState
            variant={
              connected === false
                ? "offline"
                : "notifications"
            }
            title={
              connected === false
                ? "Alert connection unavailable"
                : filter === "all"
                  ? "No active alerts"
                  : "No matching alerts"
            }
            description={
              connected === false
                ? "Live alerts may be unavailable until the connection is restored."
                : filter === "all"
                  ? "New restaurant alerts will appear here when received."
                  : "There are no active alerts for this severity."
            }
            compact
          />
        ) : (
          <ul
            aria-label="Active restaurant alerts"
            className="m-0 list-none space-y-3 p-0"
          >
            {visibleAlerts.map((alert) => (
              <AlertItem
                key={alert.id}
                alert={alert}
                now={now}
                acknowledging={
                  acknowledgingId === alert.id
                }
                actionDisabled={
                  acknowledgingId !== null ||
                  connected === false
                }
                onAcknowledge={
                  onAcknowledge
                    ? () => onAcknowledge(alert)
                    : undefined
                }
              />
            ))}
          </ul>
        )}
      </div>

      {/* Alert panel footer */}
      {!loading && activeAlerts.length > 0 && (
        <div
          className="
            mt-5 flex flex-wrap items-center
            justify-between gap-3
            border-0 border-t border-solid
            border-neutral-200 pt-4
          "
        >
          <span className="text-xs text-muted">
            Showing {visibleAlerts.length} of{" "}
            {filteredAlerts.length} alerts
          </span>

          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="
                inline-flex cursor-pointer
                items-center gap-1.5
                border-0 bg-transparent p-0
                text-sm font-semibold text-brand-600
                transition-colors hover:text-brand-700
                motion-reduce:transition-none
              "
            >
              View all alerts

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
                <path d="M5 12h14m-6-6 6 6-6 6" />
              </svg>
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

interface AlertItemProps {
  alert: RestaurantAlert;
  now: number;
  acknowledging: boolean;
  actionDisabled: boolean;
  onAcknowledge?: () => void;
}

function AlertItem({
  alert,
  now,
  acknowledging,
  actionDisabled,
  onAcknowledge,
}: AlertItemProps) {
  const styles =
    severityStyles[alert.severity] ?? severityStyles.info;

  const validTimestamp = Number.isFinite(
    new Date(alert.timestamp).getTime()
  );

  // AI confidence is expected as a number between 0 and 1.
  const confidence =
    typeof alert.confidence === "number" &&
    Number.isFinite(alert.confidence) &&
    alert.confidence >= 0 &&
    alert.confidence <= 1
      ? Math.round(alert.confidence * 100)
      : null;

  return (
    <li
      className={`
        rounded-xl border border-l-4 border-solid
        border-neutral-200 p-4
        ${styles.background}
        ${styles.border}
      `}
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className={`
            flex h-10 w-10 shrink-0
            items-center justify-center rounded-xl
            ${styles.icon}
          `}
        >
          <AlertIcon category={alert.category} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={styles.variant}
              size="sm"
              dot
            >
              {styles.label}
            </Badge>

            <span className="text-xs text-muted">
              {categoryLabels[alert.category] ?? "System"}
            </span>
          </div>

          <h3
            className="
              mb-0 mt-2 break-words
              text-sm font-semibold text-heading
            "
          >
            {alert.title}
          </h3>

          {alert.message && (
            <p
              className="
                mb-0 mt-1.5 break-words
                text-xs leading-relaxed text-muted
              "
            >
              {alert.message}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {alert.tableId !== undefined && (
              <Badge variant="default" size="sm">
                Table {alert.tableId}
              </Badge>
            )}

            {confidence !== null && (
              <Badge variant="purple" size="sm">
                AI confidence: {confidence}%
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div
        className="
          mt-4 flex flex-wrap items-center
          justify-between gap-3
        "
      >
        <time
          dateTime={
            validTimestamp ? alert.timestamp : undefined
          }
          title={
            validTimestamp
              ? new Date(alert.timestamp).toLocaleString("en-IN")
              : undefined
          }
          className="
            inline-flex items-center gap-1.5
            text-xs text-muted
          "
        >
          <svg
            className="h-3.5 w-3.5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>

          {formatAlertTime(alert.timestamp, now)}
        </time>

        {onAcknowledge && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={acknowledging}
            loadingText="Acknowledging..."
            disabled={actionDisabled}
            onClick={onAcknowledge}
            leftIcon={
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
                <path d="m5 12 4 4L19 6" />
              </svg>
            }
          >
            Acknowledge
          </Button>
        )}
      </div>
    </li>
  );
}

function AlertMetric({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div
      className={`
        min-w-0 rounded-xl p-3
        text-center sm:p-4
        ${color}
      `}
    >
      <p
        className="
          m-0 text-2xl font-bold
          tracking-tight tabular-nums
        "
      >
        {count}
      </p>

      <p className="mb-0 mt-1 text-[11px] font-medium">
        {label}
      </p>
    </div>
  );
}

function AlertSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">
        Loading restaurant alerts...
      </span>

      <div className="mb-5 grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="rounded-xl bg-neutral-50 p-4"
          >
            <Skeleton width="50%" height={26} />

            <Skeleton
              width="80%"
              height={12}
              className="mt-3"
            />
          </div>
        ))}
      </div>

      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="
            rounded-xl border border-solid
            border-neutral-200 p-4
          "
        >
          <div className="flex items-start gap-3">
            <Skeleton
              variant="rectangle"
              width={40}
              height={40}
            />

            <div className="min-w-0 flex-1">
              <Skeleton width={70} height={20} />

              <Skeleton
                width="65%"
                height={16}
                className="mt-3"
              />

              <Skeleton
                width="90%"
                height={12}
                className="mt-2"
              />
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <Skeleton width={70} height={12} />
            <Skeleton width={110} height={32} />
          </div>
        </div>
      ))}
    </div>
  );
}

function AlertIcon({
  category,
}: {
  category: AlertCategory;
}) {
  const icons: Record<AlertCategory, ReactNode> = {
    service: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4M12 7v4M12 14h.01" />
      </>
    ),

    cleaning: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
        <path d="M19 2v4M17 4h4" />
      </>
    ),

    occupancy: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
        <path d="M16 4a3 3 0 0 1 0 6M18 14a6 6 0 0 1 4 5v2" />
      </>
    ),

    ai: (
      <>
        <rect x="5" y="6" width="14" height="14" rx="3" />
        <path d="M12 2v4M2 12h3M19 12h3" />
        <path d="M9 11h.01M15 11h.01M9 16h6" />
      </>
    ),

    camera: (
      <>
        <rect x="3" y="5" width="13" height="14" rx="2" />
        <path d="m16 10 5-3v10l-5-3" />
      </>
    ),

    system: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 17h.01" />
      </>
    ),
  };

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
      {icons[category] ?? icons.system}
    </svg>
  );
}

export default AlertPanel;
export { AlertPanel };

export type {
  AlertPanelProps,
  RestaurantAlert,
  AlertSeverity,
  AlertCategory,
};