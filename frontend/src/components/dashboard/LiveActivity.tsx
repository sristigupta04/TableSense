import { useEffect, useState } from "react";

import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Skeleton from "../ui/Skeleton";
import EmptyState from "../ui/EmptyState";

type ActivityType =
  | "table_occupied"
  | "table_available"
  | "dining_started"
  | "service_requested"
  | "table_cleaned"
  | "waiter_assigned"
  | "queue_updated"
  | "ai_detection"
  | "system";

interface ActivityEvent {
  id: string;
  type: ActivityType;
  title: string;
  description?: string;
  timestamp: string;
  tableId?: string | number;
  actor?: string;
}

interface LiveActivityProps {
  events: ActivityEvent[];
  loading?: boolean;
  connected?: boolean;
  maxItems?: number;
  scope?: "all" | "tables";
  onViewAll?: () => void;
  onEventClick?: (event: ActivityEvent) => void;
  className?: string;
}

const activityStyles: Record<
  ActivityType,
  { color: string; label: string }
> = {
  table_occupied: {
    color: "bg-brand-500",
    label: "Table occupied",
  },
  table_available: {
    color: "bg-green-500",
    label: "Table available",
  },
  dining_started: {
    color: "bg-purple-500",
    label: "Dining started",
  },
  service_requested: {
    color: "bg-amber-500",
    label: "Service requested",
  },
  table_cleaned: {
    color: "bg-green-500",
    label: "Table cleaned",
  },
  waiter_assigned: {
    color: "bg-blue-500",
    label: "Waiter assigned",
  },
  queue_updated: {
    color: "bg-amber-500",
    label: "Queue updated",
  },
  ai_detection: {
    color: "bg-purple-500",
    label: "Table detection",
  },
  system: {
    color: "bg-neutral-400",
    label: "System activity",
  },
};

const tableActivityTypes = new Set<ActivityType>([
  "table_occupied",
  "table_available",
  "dining_started",
  "table_cleaned",
]);

function getEventTime(timestamp: string) {
  const time = new Date(timestamp).getTime();

  return Number.isFinite(time) ? time : 0;
}

function formatRelativeTime(timestamp: string, now: number) {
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

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days} ${days === 1 ? "day" : "days"} ago`;
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function LiveActivity({
  events,
  loading = false,
  connected,
  maxItems = 6,
  scope = "all",
  onViewAll,
  onEventClick,
  className = "",
}: LiveActivityProps) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const limit = Number.isFinite(maxItems)
    ? Math.max(1, Math.floor(maxItems))
    : 6;

  const isTableActivity = scope === "tables";

  const filteredEvents = isTableActivity
    ? events.filter(({ type }) => tableActivityTypes.has(type))
    : events;

  const visibleEvents = [...filteredEvents]
    .sort(
      (first, second) =>
        getEventTime(second.timestamp) -
        getEventTime(first.timestamp)
    )
    .slice(0, limit);

  const heading = isTableActivity
    ? "Recent Table Activity"
    : "Recent Activity";

  return (
    <Card
      padding="lg"
      className={`w-full min-w-0 ${className}`}
    >
      <section aria-label={heading} aria-busy={loading}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="m-0 text-base font-semibold text-heading sm:text-lg">
              {heading}
            </h2>

            <p className="mb-0 mt-1 text-xs leading-relaxed text-muted sm:text-sm">
              {isTableActivity
                ? "Latest changes in table status."
                : "Latest updates from your restaurant."}
            </p>
          </div>

          {connected === true && (
            <Badge variant="success" size="sm" dot>
              Live
            </Badge>
          )}
        </div>

        {connected === false && (
          <p
            role="status"
            className="mb-0 mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-700"
          >
            Live updates are temporarily unavailable.
          </p>
        )}

        <div className="mt-5">
          {loading ? (
            <ActivitySkeleton />
          ) : visibleEvents.length === 0 ? (
            <EmptyState
              variant={connected === false ? "offline" : "no-data"}
              title={
                connected === false
                  ? "Live updates unavailable"
                  : "No recent activity"
              }
              description={
                connected === false
                  ? "Activity will update when the connection is restored."
                  : isTableActivity
                    ? "Table status changes will appear here."
                    : "Restaurant activity will appear here."
              }
              compact
            />
          ) : (
            <ol
              aria-label={heading}
              className="m-0 list-none divide-y divide-neutral-100 p-0"
            >
              {visibleEvents.map((event) => (
                <ActivityItem
                  key={event.id}
                  event={event}
                  now={now}
                  onClick={
                    onEventClick
                      ? () => onEventClick(event)
                      : undefined
                  }
                />
              ))}
            </ol>
          )}
        </div>

        {!loading && filteredEvents.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
            <span className="text-xs text-muted">
              Showing {visibleEvents.length} of{" "}
              {filteredEvents.length} events
            </span>

            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex min-h-[36px] items-center gap-2 border-0 bg-transparent p-0 text-sm font-medium text-brand-600 transition-colors hover:text-brand-700 motion-reduce:transition-none"
              >
                View all activity
                <ArrowIcon />
              </button>
            )}
          </div>
        )}
      </section>
    </Card>
  );
}

interface ActivityItemProps {
  event: ActivityEvent;
  now: number;
  onClick?: () => void;
}

function ActivityItem({
  event,
  now,
  onClick,
}: ActivityItemProps) {
  const style =
    activityStyles[event.type] ?? activityStyles.system;

  const date = new Date(event.timestamp);
  const validTimestamp = Number.isFinite(date.getTime());

  const content = (
    <>
      <span
        aria-hidden="true"
        className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${style.color}`}
      />

      <span className="block min-w-0 flex-1">
        <span className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <span className="min-w-0 break-words text-sm font-semibold text-heading">
            {event.title || style.label}
          </span>

          <time
            dateTime={
              validTimestamp ? event.timestamp : undefined
            }
            title={
              validTimestamp
                ? date.toLocaleString("en-IN")
                : undefined
            }
            className="shrink-0 text-xs text-muted"
          >
            {formatRelativeTime(event.timestamp, now)}
          </time>
        </span>

        {event.description && (
          <span className="mt-1 block break-words text-xs leading-relaxed text-muted sm:text-sm">
            {event.description}
          </span>
        )}

        {(event.tableId != null || event.actor) && (
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            {event.tableId != null && (
              <span className="break-words font-medium">
                Table {event.tableId}
              </span>
            )}

            {event.actor && (
              <span className="min-w-0 break-words">
                By {event.actor}
              </span>
            )}
          </span>
        )}
      </span>
    </>
  );

  return (
    <li className="min-w-0 py-3 first:pt-0 last:pb-0">
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="flex w-full min-w-0 items-start gap-3 rounded-lg border-0 bg-transparent p-2 text-left transition-colors hover:bg-neutral-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 motion-reduce:transition-none"
        >
          {content}
        </button>
      ) : (
        <div className="flex min-w-0 items-start gap-3 px-2 py-1">
          {content}
        </div>
      )}
    </li>
  );
}

function ActivitySkeleton() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">
        Loading recent activity...
      </span>

      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="flex items-start gap-3">
          <div className="shrink-0 pt-1">
            <Skeleton width={10} height={10} />
          </div>

          <div className="min-w-0 flex-1">
            <Skeleton width="65%" height={14} />

            <Skeleton
              width="85%"
              height={12}
              className="mt-2"
            />

            <Skeleton
              width="30%"
              height={12}
              className="mt-2"
            />
          </div>
        </div>
      ))}
    </div>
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

export default LiveActivity;
export { LiveActivity };

export type {
  ActivityType,
  ActivityEvent,
  LiveActivityProps,
};