import { useEffect, useState } from "react";
import type { ReactNode } from "react";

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
  onViewAll?: () => void;
  onEventClick?: (event: ActivityEvent) => void;
  className?: string;
}

const activityStyles: Record<
  ActivityType,
  { color: string; label: string }
> = {
  table_occupied: {
    color: "bg-brand-50 text-brand-600",
    label: "Table occupied",
  },

  table_available: {
    color: "bg-green-50 text-green-600",
    label: "Table available",
  },

  dining_started: {
    color: "bg-purple-50 text-purple-600",
    label: "Dining started",
  },

  service_requested: {
    color: "bg-red-50 text-red-600",
    label: "Service requested",
  },

  table_cleaned: {
    color: "bg-green-50 text-green-600",
    label: "Table cleaned",
  },

  waiter_assigned: {
    color: "bg-blue-50 text-blue-600",
    label: "Waiter assigned",
  },

  queue_updated: {
    color: "bg-amber-50 text-amber-600",
    label: "Queue updated",
  },

  ai_detection: {
    color: "bg-purple-50 text-purple-600",
    label: "AI detection",
  },

  system: {
    color: "bg-neutral-100 text-neutral-600",
    label: "System activity",
  },
};

function formatRelativeTime(timestamp: string, now: number) {
  const time = new Date(timestamp).getTime();

  if (!Number.isFinite(time)) {
    return "Unknown time";
  }

  const seconds = Math.floor((now - time) / 1000);

  if (seconds < -60) {
    return new Date(time).toLocaleString("en-IN");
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

  return new Date(time).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getEventTime(timestamp: string) {
  const time = new Date(timestamp).getTime();

  return Number.isFinite(time) ? time : 0;
}

function LiveActivity({
  events,
  loading = false,
  connected,
  maxItems = 6,
  onViewAll,
  onEventClick,
  className = "",
}: LiveActivityProps) {
  const [now, setNow] = useState(Date.now);

  // Keep relative timestamps updated.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const sortedEvents = [...events].sort(
    (first, second) =>
      getEventTime(second.timestamp) -
      getEventTime(first.timestamp)
  );

  const visibleEvents = sortedEvents.slice(
    0,
    Math.max(1, Math.floor(maxItems))
  );

  return (
    <Card
      padding="lg"
      className={`h-full min-w-0 ${className}`}
    >
      {/* Activity header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-semibold text-heading">
            Live Activity
          </h2>

          <p className="mb-0 mt-1 text-sm text-muted">
            Recent updates from your restaurant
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

      {/* Activity timeline */}
      <div className="mt-6">
        {loading ? (
          <ActivitySkeleton />
        ) : visibleEvents.length === 0 ? (
          <EmptyState
            variant="no-data"
            title="No recent activity"
            description="Restaurant events will appear here as they happen."
            compact
          />
        ) : (
          <ol
            aria-label="Recent restaurant activity"
            className="m-0 list-none p-0"
          >
            {visibleEvents.map((event, index) => (
              <ActivityItem
                key={event.id}
                event={event}
                now={now}
                last={index === visibleEvents.length - 1}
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

      {/* Timeline footer */}
      {!loading && events.length > 0 && (
        <div
          className="
            mt-5 flex flex-wrap items-center
            justify-between gap-3
            border-0 border-t border-solid
            border-neutral-200 pt-4
          "
        >
          <span className="text-xs text-muted">
            Showing {visibleEvents.length} of {events.length} events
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
              View all activity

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

interface ActivityItemProps {
  event: ActivityEvent;
  now: number;
  last: boolean;
  onClick?: () => void;
}

function ActivityItem({
  event,
  now,
  last,
  onClick,
}: ActivityItemProps) {
  const styles =
    activityStyles[event.type] ?? activityStyles.system;

  const validTimestamp = Number.isFinite(
    new Date(event.timestamp).getTime()
  );

  const content = (
    <>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-sm font-semibold text-heading">
          {event.title || styles.label}
        </span>

        <time
          dateTime={validTimestamp ? event.timestamp : undefined}
          title={
            validTimestamp
              ? new Date(event.timestamp).toLocaleString("en-IN")
              : undefined
          }
          className="shrink-0 text-xs text-muted"
        >
          {formatRelativeTime(event.timestamp, now)}
        </time>
      </div>

      {event.description && (
        <p
          className="
            mb-0 mt-1 break-words
            text-xs leading-relaxed text-muted
          "
        >
          {event.description}
        </p>
      )}

      {(event.tableId !== undefined || event.actor) && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {event.tableId !== undefined && (
            <Badge variant="default" size="sm">
              Table {event.tableId}
            </Badge>
          )}

          {event.actor && (
            <span className="text-xs text-muted">
              By {event.actor}
            </span>
          )}
        </div>
      )}
    </>
  );

  return (
    <li
      className={`
        relative flex items-start gap-3
        ${last ? "" : "pb-6"}
      `}
    >
      {/* Vertical timeline connector */}
      {!last && (
        <span
          aria-hidden="true"
          className="
            absolute bottom-0 left-[19px]
            top-10 w-px bg-neutral-200
          "
        />
      )}

      {/* Event icon */}
      <div
        aria-hidden="true"
        className={`
          relative z-10 flex h-10 w-10
          shrink-0 items-center justify-center
          rounded-xl ${styles.color}
        `}
      >
        <ActivityIcon type={event.type} />
      </div>

      {/* Event information */}
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="
            min-w-0 flex-1 cursor-pointer
            rounded-lg border-0 bg-transparent
            p-2 text-left
            transition-colors hover:bg-neutral-50
            motion-reduce:transition-none
          "
        >
          {content}
        </button>
      ) : (
        <div className="min-w-0 flex-1 px-2 py-1">
          {content}
        </div>
      )}
    </li>
  );
}

function ActivitySkeleton() {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">
        Loading restaurant activity...
      </span>

      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-start gap-3">
          <Skeleton
            variant="rectangle"
            width={40}
            height={40}
          />

          <div className="min-w-0 flex-1 pt-1">
            <div className="flex items-center justify-between gap-4">
              <Skeleton width="55%" height={14} />
              <Skeleton width={55} height={12} />
            </div>

            <Skeleton
              width="85%"
              height={12}
              className="mt-3"
            />

            <Skeleton
              width={65}
              height={18}
              className="mt-3"
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function ActivityIcon({ type }: { type: ActivityType }) {
  const icons: Record<ActivityType, ReactNode> = {
    table_occupied: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
        <path d="M19 8v6M16 11h6" />
      </>
    ),

    table_available: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </>
    ),

    dining_started: (
      <>
        <path d="M4 3v6a3 3 0 0 0 6 0V3" />
        <path d="M7 3v18" />
        <path d="M19 3c-4 3-5 7-5 10h5v8M19 3v10" />
      </>
    ),

    service_requested: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4M12 7v4M12 14h.01" />
      </>
    ),

    table_cleaned: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
        <path d="M19 2v4M17 4h4" />
      </>
    ),

    waiter_assigned: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
        <path d="m16 11 2 2 4-4" />
      </>
    ),

    queue_updated: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),

    ai_detection: (
      <>
        <rect x="5" y="6" width="14" height="14" rx="3" />
        <path d="M12 2v4M2 12h3M19 12h3" />
        <path d="M9 11h.01M15 11h.01M9 16h6" />
      </>
    ),

    system: (
      <>
        <path d="M3 12h4l3-8 4 16 3-8h4" />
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
      {icons[type] ?? icons.system}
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