import { useEffect, useState } from "react";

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
    dot: "bg-red-500",
    border: "border-l-red-500",
  },
  warning: {
    label: "Warning",
    variant: "warning",
    dot: "bg-amber-500",
    border: "border-l-amber-500",
  },
  info: {
    label: "Information",
    variant: "info",
    dot: "bg-blue-500",
    border: "border-l-blue-500",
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
  ai: "Table detection",
  camera: "Camera monitoring",
  system: "System",
};

const alertFilters = [
  { value: "all", label: "All" },
  { value: "critical", label: "Critical" },
  { value: "warning", label: "Warnings" },
  { value: "info", label: "Information" },
] as const;

function getTimestamp(timestamp: string) {
  const time = new Date(timestamp).getTime();

  return Number.isFinite(time) ? time : 0;
}

function formatAlertTime(timestamp: string, now: number) {
  const date = new Date(timestamp);
  const time = date.getTime();

  if (!Number.isFinite(time)) {
    return "Time unavailable";
  }

  const seconds = Math.floor((now - time) / 1000);

  if (seconds < -60) {
    return date.toLocaleString("en-IN");
  }

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hr ago`;
  }

  return date.toLocaleString("en-IN", {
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

  const [filter, setFilter] =
    useState<"all" | AlertSeverity>("all");

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const activeAlerts = alerts.filter(
    (alert) => !alert.acknowledged
  );

  const counts = {
    critical: 0,
    warning: 0,
    info: 0,
  };

  activeAlerts.forEach(({ severity }) => {
    if (severity in counts) {
      counts[severity] += 1;
    }
  });

  const filteredAlerts = activeAlerts
    .filter(
      ({ severity }) =>
        filter === "all" || severity === filter
    )
    .sort((first, second) => {
      const priorityDifference =
        (severityOrder[second.severity] ?? 0) -
        (severityOrder[first.severity] ?? 0);

      return (
        priorityDifference ||
        getTimestamp(second.timestamp) -
          getTimestamp(first.timestamp)
      );
    });

  const limit = Number.isFinite(maxItems)
    ? Math.max(1, Math.floor(maxItems))
    : 5;

  const visibleAlerts = filteredAlerts.slice(0, limit);

  return (
    <Card
      padding="lg"
      className={`w-full min-w-0 ${className}`}
    >
      <section
        aria-label="Restaurant alerts"
        aria-busy={loading}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 text-base font-semibold text-heading sm:text-lg">
                Restaurant Alerts
              </h2>

              {!loading && activeAlerts.length > 0 && (
                <Badge
                  variant={
                    counts.critical > 0 ? "danger" : "brand"
                  }
                  size="sm"
                >
                  {activeAlerts.length}
                </Badge>
              )}
            </div>

            <p className="mb-0 mt-1 text-xs leading-relaxed text-muted sm:text-sm">
              Updates that require your attention.
            </p>
          </div>
        </div>

        {connected === false && (
          <p
            role="status"
            className="mb-0 mt-4 rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-700"
          >
            Live updates are unavailable. Displayed alerts may
            not be current.
          </p>
        )}

        {!loading && (
          <div className="mt-5 grid grid-cols-1 gap-2 min-[480px]:grid-cols-3 sm:gap-3">
            <AlertMetric
              label="Critical"
              count={counts.critical}
              dot="bg-red-500"
            />

            <AlertMetric
              label="Warnings"
              count={counts.warning}
              dot="bg-amber-500"
            />

            <AlertMetric
              label="Information"
              count={counts.info}
              dot="bg-blue-500"
            />
          </div>
        )}

        {!loading && activeAlerts.length > 0 && (
          <div
            role="group"
            aria-label="Filter alerts by severity"
            className="mt-5 flex flex-wrap items-center gap-2"
          >
            {alertFilters.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={`min-h-[36px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors motion-reduce:transition-none ${
                  filter === value
                    ? "border-brand-200 bg-brand-50 text-brand-700"
                    : "border-neutral-200 bg-white text-muted hover:bg-neutral-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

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
                  ? "Live alerts unavailable"
                  : filter === "all"
                    ? "No active alerts"
                    : "No matching alerts"
              }
              description={
                connected === false
                  ? "New alerts will appear when the connection is restored."
                  : filter === "all"
                    ? "You're all caught up."
                    : "No active alerts match this filter."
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
                  acknowledging={acknowledgingId === alert.id}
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

        {!loading && filteredAlerts.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
            <span className="text-xs text-muted">
              Showing {visibleAlerts.length} of{" "}
              {filteredAlerts.length} alerts
            </span>

            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex min-h-[36px] items-center gap-2 border-0 bg-transparent p-0 text-sm font-medium text-brand-600 transition-colors hover:text-brand-700 motion-reduce:transition-none"
              >
                View all alerts
                <ArrowIcon />
              </button>
            )}
          </div>
        )}
      </section>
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
  const style =
    severityStyles[alert.severity] ?? severityStyles.info;

  const category =
    categoryLabels[alert.category] ?? "Restaurant";

  const date = new Date(alert.timestamp);

  const validTimestamp = Number.isFinite(date.getTime());

  return (
    <li
      className={`min-w-0 rounded-xl border border-l-4 border-neutral-200 bg-white p-3.5 sm:p-4 ${style.border}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 sm:h-10 sm:w-10">
          <BellIcon />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={style.variant} size="sm">
              {style.label}
            </Badge>

            <span className="text-xs text-muted">
              {category}
            </span>
          </div>

          <h3 className="mb-0 mt-2 break-words text-sm font-semibold text-heading">
            {alert.title}
          </h3>

          {alert.message && (
            <p className="mb-0 mt-1.5 break-words text-xs leading-relaxed text-muted sm:text-sm">
              {alert.message}
            </p>
          )}

          {alert.tableId != null && (
            <div className="mt-2">
              <Badge variant="default" size="sm">
                Table {alert.tableId}
              </Badge>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <time
          dateTime={
            validTimestamp ? alert.timestamp : undefined
          }
          title={
            validTimestamp
              ? date.toLocaleString("en-IN")
              : undefined
          }
          className="inline-flex items-center gap-1.5 text-xs text-muted"
        >
          <ClockIcon />
          {formatAlertTime(alert.timestamp, now)}
        </time>

        {onAcknowledge && (
          <div className="w-full sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              fullWidth
              loading={acknowledging}
              loadingText="Acknowledging..."
              disabled={actionDisabled || acknowledging}
              onClick={onAcknowledge}
            >
              Acknowledge
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}

function AlertMetric({
  label,
  count,
  dot,
}: {
  label: string;
  count: number;
  dot: string;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-3 min-[480px]:flex-col min-[480px]:items-start sm:p-4">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${dot}`}
        />

        <span className="break-words text-xs font-medium text-muted">
          {label}
        </span>
      </div>

      <p className="m-0 text-xl font-semibold tabular-nums text-heading sm:text-2xl">
        {count}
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

      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="rounded-xl border border-neutral-200 p-4"
          >
            <Skeleton width="60%" height={12} />

            <Skeleton
              width="35%"
              height={24}
              className="mt-3"
            />
          </div>
        ))}
      </div>

      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="rounded-xl border border-neutral-200 p-4"
        >
          <Skeleton width="30%" height={18} />

          <Skeleton
            width="70%"
            height={16}
            className="mt-3"
          />

          <Skeleton
            width="90%"
            height={12}
            className="mt-2"
          />

          <Skeleton
            width="40%"
            height={12}
            className="mt-4"
          />
        </div>
      ))}
    </div>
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

function ClockIcon() {
  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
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
  );
}

function ArrowIcon() {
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
      <path d="M5 12h14m-6-6 6 6-6 6" />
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