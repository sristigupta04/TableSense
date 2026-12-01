import { useEffect, useState } from "react";

import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Avatar from "../ui/Avatar";
import Button from "../ui/Button";
import Skeleton from "../ui/Skeleton";
import EmptyState from "../ui/EmptyState";

type QueuePriority = "normal" | "high" | "urgent";

interface QueueCustomer {
  id: string;
  name?: string;
  partySize: number;
  joinedAt: string;
  priority?: QueuePriority;
  notes?: string;
}

interface QueuePanelProps {
  customers: QueueCustomer[];
  availableTables?: number;
  loading?: boolean;
  maxItems?: number;
  assigningId?: string | null;
  onAssignTable?: (customer: QueueCustomer) => void;
  onAddCustomer?: () => void;
  onViewAll?: () => void;
  className?: string;
}

const priorityOrder: Record<QueuePriority, number> = {
  normal: 0,
  high: 1,
  urgent: 2,
};

function getWaitingMinutes(
  joinedAt: string,
  now: number
): number | null {
  const joinedTime = new Date(joinedAt).getTime();

  if (!Number.isFinite(joinedTime)) return null;

  return Math.max(
    0,
    Math.floor((now - joinedTime) / 60000)
  );
}

function formatWaitingTime(minutes: number | null) {
  if (minutes === null) return "Unknown";

  if (minutes === 0) return "Just joined";

  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes
    ? `${hours}h ${remainingMinutes}m`
    : `${hours}h`;
}

function QueuePanel({
  customers,
  availableTables,
  loading = false,
  maxItems = 5,
  assigningId = null,
  onAssignTable,
  onAddCustomer,
  onViewAll,
  className = "",
}: QueuePanelProps) {
  const [now, setNow] = useState(Date.now);

  // Refresh waiting times without making extra API requests.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const sortedCustomers = [...customers].sort(
    (first, second) => {
      const priorityDifference =
        priorityOrder[second.priority ?? "normal"] -
        priorityOrder[first.priority ?? "normal"];

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      const firstTime = new Date(first.joinedAt).getTime();
      const secondTime = new Date(second.joinedAt).getTime();

      return (
        (Number.isFinite(firstTime) ? firstTime : Infinity) -
        (Number.isFinite(secondTime) ? secondTime : Infinity)
      ) || 0;
    }
  );

  const visibleCustomers = sortedCustomers.slice(
    0,
    Math.max(1, Math.floor(maxItems))
  );

  const totalGuests = customers.reduce(
    (total, customer) =>
      total + Math.max(0, customer.partySize),
    0
  );

  const waitingTimes = customers
    .map((customer) =>
      getWaitingMinutes(customer.joinedAt, now)
    )
    .filter((minutes): minutes is number => minutes !== null);

  const averageWait = waitingTimes.length
    ? Math.round(
        waitingTimes.reduce(
          (total, minutes) => total + minutes,
          0
        ) / waitingTimes.length
      )
    : null;

  const canAssign =
    availableTables === undefined || availableTables > 0;

  return (
    <Card
      padding="lg"
      className={`h-full min-w-0 ${className}`}
    >
      {/* Queue heading */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="m-0 text-lg font-semibold text-heading">
              Waiting Queue
            </h2>

            {!loading && (
              <Badge variant="brand">
                {customers.length}
              </Badge>
            )}
          </div>

          <p className="mb-0 mt-1 text-sm text-muted">
            Manage guests waiting for a table
          </p>
        </div>

        {onAddCustomer && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAddCustomer}
            leftIcon={<QueueIcon name="plus" />}
          >
            Add guest
          </Button>
        )}
      </div>

      {/* Queue summary */}
      {!loading && (
        <div
          className="
            mt-6 grid grid-cols-3 gap-2
            rounded-xl bg-neutral-50 p-3
            sm:gap-4 sm:p-4
          "
        >
          <QueueMetric
            label="Waiting parties"
            value={customers.length}
          />

          <QueueMetric
            label="Total guests"
            value={totalGuests}
          />

          <QueueMetric
            label="Average wait"
            value={
              averageWait !== null
                ? `${averageWait}m`
                : "—"
            }
            highlight={
              averageWait !== null && averageWait >= 20
            }
          />
        </div>
      )}

      {/* Table availability */}
      {!loading && availableTables !== undefined && (
        <div
          className="
            mt-4 flex flex-wrap items-center
            justify-between gap-2
          "
        >
          <span className="text-xs font-medium text-muted">
            Table availability
          </span>

          <Badge
            variant={availableTables > 0 ? "success" : "warning"}
            dot
          >
            {availableTables > 0
              ? `${availableTables} available`
              : "No tables available"}
          </Badge>
        </div>
      )}

      {/* Waiting customers */}
      <div className="mt-5">
        {loading ? (
          <QueueSkeleton />
        ) : visibleCustomers.length === 0 ? (
          <EmptyState
            variant="default"
            title="No guests waiting"
            description="New waiting parties will appear here when added to the queue."
            icon={<QueueIcon name="users" large />}
            actionLabel={onAddCustomer ? "Add guest" : undefined}
            onAction={onAddCustomer}
            compact
          />
        ) : (
          <ol
            aria-label="Restaurant waiting queue"
            className="m-0 list-none space-y-3 p-0"
          >
            {visibleCustomers.map((customer, index) => (
              <QueueItem
                key={customer.id}
                customer={customer}
                position={index + 1}
                now={now}
                assigning={assigningId === customer.id}
                assignmentDisabled={
                  !canAssign || assigningId !== null
                }
                onAssign={
                  onAssignTable
                    ? () => onAssignTable(customer)
                    : undefined
                }
              />
            ))}
          </ol>
        )}
      </div>

      {/* Queue footer */}
      {!loading && customers.length > 0 && (
        <div
          className="
            mt-5 flex flex-wrap items-center
            justify-between gap-3
            border-0 border-t border-solid
            border-neutral-200 pt-4
          "
        >
          <span className="text-xs text-muted">
            Showing {visibleCustomers.length} of{" "}
            {customers.length} waiting parties
          </span>

          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="
                inline-flex cursor-pointer items-center
                gap-1.5 border-0 bg-transparent p-0
                text-sm font-semibold text-brand-600
                transition-colors hover:text-brand-700
                motion-reduce:transition-none
              "
            >
              View full queue
              <QueueIcon name="arrow" />
            </button>
          )}
        </div>
      )}
    </Card>
  );
}

interface QueueItemProps {
  customer: QueueCustomer;
  position: number;
  now: number;
  assigning: boolean;
  assignmentDisabled: boolean;
  onAssign?: () => void;
}

function QueueItem({
  customer,
  position,
  now,
  assigning,
  assignmentDisabled,
  onAssign,
}: QueueItemProps) {
  const waitingMinutes = getWaitingMinutes(
    customer.joinedAt,
    now
  );

  const priority = customer.priority ?? "normal";

  const customerName =
    customer.name?.trim() || `Guest party ${position}`;

  const waitingColor =
    waitingMinutes === null
      ? "text-muted"
      : waitingMinutes >= 30
        ? "text-red-600"
        : waitingMinutes >= 15
          ? "text-amber-600"
          : "text-green-600";

  return (
    <li
      className="
        rounded-xl border border-solid
        border-neutral-200 bg-white p-3
        transition-colors hover:border-brand-200
        motion-reduce:transition-none
      "
    >
      <div className="flex items-start gap-3">
        <span
          className="
            flex h-6 w-6 shrink-0 items-center
            justify-center rounded-md bg-neutral-100
            text-[11px] font-semibold text-muted
          "
        >
          {String(position).padStart(2, "0")}
        </span>

        <Avatar
          name={customerName}
          size="md"
          variant={
            priority === "urgent"
              ? "brand"
              : priority === "high"
                ? "purple"
                : "neutral"
          }
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="break-words text-sm font-semibold text-heading">
              {customerName}
            </span>

            {priority !== "normal" && (
              <Badge
                variant={priority === "urgent" ? "danger" : "warning"}
                size="sm"
                dot
              >
                {priority === "urgent"
                  ? "Urgent"
                  : "High priority"}
              </Badge>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <span
              className="
                inline-flex items-center
                gap-1.5 text-xs text-muted
              "
            >
              <QueueIcon name="users" />

              {customer.partySize}{" "}
              {customer.partySize === 1 ? "guest" : "guests"}
            </span>

            <span
              className={`
                inline-flex items-center gap-1.5
                text-xs font-semibold tabular-nums
                ${waitingColor}
              `}
            >
              <QueueIcon name="clock" />

              {formatWaitingTime(waitingMinutes)}
            </span>
          </div>

          {customer.notes && (
            <p
              className="
                mb-0 mt-2 break-words
                text-xs leading-relaxed text-muted
              "
            >
              {customer.notes}
            </p>
          )}
        </div>
      </div>

      {onAssign && (
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={assigning}
            loadingText="Assigning..."
            disabled={assignmentDisabled}
            onClick={onAssign}
            leftIcon={<QueueIcon name="table" />}
          >
            Assign table
          </Button>
        </div>
      )}
    </li>
  );
}

function QueueMetric({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <div className="min-w-0 text-center">
      <p className="m-0 text-[11px] leading-relaxed text-muted">
        {label}
      </p>

      <p
        className={`
          mb-0 mt-2 text-xl font-bold
          tracking-tight tabular-nums
          ${highlight ? "text-amber-600" : "text-heading"}
        `}
      >
        {value}
      </p>
    </div>
  );
}

function QueueSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">
        Loading waiting queue...
      </span>

      <div className="mb-5 grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="rounded-xl bg-neutral-50 p-3"
          >
            <Skeleton width="85%" height={12} />

            <Skeleton
              width="55%"
              height={26}
              className="mt-3"
            />
          </div>
        ))}
      </div>

      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="
            rounded-xl border border-solid
            border-neutral-200 p-3
          "
        >
          <div className="flex items-center gap-3">
            <Skeleton width={24} height={24} />

            <Skeleton
              variant="circle"
              width={40}
              height={40}
            />

            <div className="min-w-0 flex-1">
              <Skeleton width="65%" height={14} />

              <Skeleton
                width="85%"
                height={12}
                className="mt-3"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Skeleton width={110} height={34} />
          </div>
        </div>
      ))}
    </div>
  );
}

type QueueIconName =
  | "users"
  | "clock"
  | "plus"
  | "table"
  | "arrow";

function QueueIcon({
  name,
  large = false,
}: {
  name: QueueIconName;
  large?: boolean;
}) {
  const icons = {
    users: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
        <path d="M16 4a3 3 0 0 1 0 6M18 14a6 6 0 0 1 4 5v2" />
      </>
    ),

    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),

    plus: (
      <path d="M12 5v14M5 12h14" />
    ),

    table: (
      <>
        <rect x="3" y="6" width="18" height="7" rx="2" />
        <path d="M6 13v8M18 13v8" />
      </>
    ),

    arrow: (
      <path d="M5 12h14m-6-6 6 6-6 6" />
    ),
  };

  return (
    <svg
      className={
        large
          ? "h-1/2 w-1/2"
          : "h-4 w-4 shrink-0"
      }
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

export default QueuePanel;
export { QueuePanel };

export type {
  QueuePanelProps,
  QueueCustomer,
  QueuePriority,
};