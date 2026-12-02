import { useEffect, useState } from "react";

import Card from "../ui/Card";
import Badge from "../ui/Badge";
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

function getJoinedTime(joinedAt: string) {
  const time = new Date(joinedAt).getTime();

  return Number.isFinite(time) ? time : Infinity;
}

function getWaitingMinutes(joinedAt: string, now: number) {
  const joinedTime = getJoinedTime(joinedAt);

  if (!Number.isFinite(joinedTime)) return null;

  return Math.max(0, Math.floor((now - joinedTime) / 60000));
}

function formatWaitingTime(minutes: number | null) {
  if (minutes === null) return "Unavailable";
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

  // Refresh waiting times locally without making API requests.
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30000);

    return () => window.clearInterval(timer);
  }, []);

  const limit = Number.isFinite(maxItems)
    ? Math.max(1, Math.floor(maxItems))
    : 5;

  const sortedCustomers = [...customers].sort((first, second) => {
    const firstPriority = priorityOrder[first.priority ?? "normal"] ?? 0;
    const secondPriority = priorityOrder[second.priority ?? "normal"] ?? 0;

    const priorityDifference = secondPriority - firstPriority;

    if (priorityDifference !== 0) {
      return priorityDifference;
    }

    return (
      getJoinedTime(first.joinedAt) -
        getJoinedTime(second.joinedAt) || 0
    );
  });

  const visibleCustomers = sortedCustomers.slice(0, limit);

  const totalGuests = customers.reduce((total, customer) => {
    return Number.isFinite(customer.partySize)
      ? total + Math.max(0, customer.partySize)
      : total;
  }, 0);

  const waitingTimes = customers
    .map(({ joinedAt }) => getWaitingMinutes(joinedAt, now))
    .filter((minutes): minutes is number => minutes !== null);

  const averageWait = waitingTimes.length
    ? Math.round(
        waitingTimes.reduce((total, minutes) => total + minutes, 0) /
          waitingTimes.length
      )
    : null;

  const canAssign =
    availableTables === undefined ||
    (Number.isFinite(availableTables) && availableTables > 0);

  const isAssigning = assigningId !== null;

  return (
    <Card
      padding="lg"
      className={`w-full min-w-0 ${className}`}
    >
      <section
        aria-label="Waiting queue"
        aria-busy={loading}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 text-base font-semibold text-heading sm:text-lg">
                Waiting Queue
              </h2>

              {!loading && (
                <Badge variant="default" size="sm">
                  {customers.length}
                </Badge>
              )}
            </div>

            <p className="mb-0 mt-1 text-xs leading-relaxed text-muted sm:text-sm">
              Manage guests waiting for a table.
            </p>
          </div>

          {onAddCustomer && (
            <div className="w-full shrink-0 sm:w-auto">
              <Button
                type="button"
                variant="primary"
                size="sm"
                fullWidth
                disabled={loading || isAssigning}
                onClick={onAddCustomer}
                leftIcon={<PlusIcon />}
              >
                Add guest
              </Button>
            </div>
          )}
        </div>

        {!loading && (
          <>
            <div className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
              <QueueMetric
                label="Waiting parties"
                value={customers.length}
              />

              <QueueMetric
                label="Total guests"
                value={totalGuests}
              />

              <QueueMetric
                label="Average current wait"
                value={
                  averageWait !== null
                    ? `${averageWait} min`
                    : "—"
                }
                highlight={
                  averageWait !== null && averageWait >= 20
                }
              />
            </div>

            {availableTables !== undefined && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-3">
                <span className="text-xs font-medium text-muted">
                  Table availability
                </span>

                <Badge
                  variant={canAssign ? "success" : "warning"}
                  size="sm"
                  dot
                >
                  {!Number.isFinite(availableTables)
                    ? "Unavailable"
                    : canAssign
                      ? `${availableTables} available`
                      : "No tables available"}
                </Badge>
              </div>
            )}
          </>
        )}

        <div className="mt-5">
          {loading ? (
            <QueueSkeleton />
          ) : visibleCustomers.length === 0 ? (
            <EmptyState
              variant="default"
              title="No guests waiting"
              description="The waiting queue is currently empty."
              compact
            />
          ) : (
            <ol
              aria-label="Waiting guests"
              className="m-0 list-none space-y-3 p-0"
            >
              {visibleCustomers.map((customer, index) => (
                <QueueItem
                  key={customer.id}
                  customer={customer}
                  position={index + 1}
                  now={now}
                  assigning={assigningId === customer.id}
                  assignmentDisabled={!canAssign || isAssigning}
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

        {!loading && customers.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
            <span className="text-xs leading-relaxed text-muted">
              Showing {visibleCustomers.length} of{" "}
              {customers.length} waiting parties
            </span>

            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex min-h-[36px] items-center gap-2 border-0 bg-transparent p-0 text-sm font-medium text-brand-600 transition-colors hover:text-brand-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 motion-reduce:transition-none"
              >
                View full queue
                <ArrowIcon />
              </button>
            )}
          </div>
        )}
      </section>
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
  const waitingMinutes = getWaitingMinutes(customer.joinedAt, now);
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
          : "text-muted";

  return (
    <li className="min-w-0 rounded-xl border border-neutral-200 bg-white p-3 sm:p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-xs font-semibold tabular-nums text-heading">
            {String(position).padStart(2, "0")}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 break-words text-sm font-semibold text-heading">
                {customerName}
              </h3>

              {priority !== "normal" && (
                <Badge
                  variant={
                    priority === "urgent" ? "danger" : "warning"
                  }
                  size="sm"
                >
                  {priority === "urgent" ? "Urgent" : "High priority"}
                </Badge>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <UsersIcon />

                {customer.partySize}{" "}
                {customer.partySize === 1 ? "guest" : "guests"}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${waitingColor}`}
              >
                <ClockIcon />
                {formatWaitingTime(waitingMinutes)}
              </span>
            </div>

            {customer.notes && (
              <p className="mb-0 mt-2 break-words text-xs leading-relaxed text-muted sm:text-sm">
                {customer.notes}
              </p>
            )}
          </div>
        </div>

        {onAssign && (
          <div className="w-full shrink-0 sm:w-auto">
            <Button
              type="button"
              variant="primary"
              size="sm"
              fullWidth
              loading={assigning}
              loadingText="Assigning..."
              disabled={assignmentDisabled || assigning}
              onClick={onAssign}
            >
              Assign table
            </Button>
          </div>
        )}
      </div>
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
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3 min-[480px]:flex-col min-[480px]:items-start sm:p-4">
      <p className="m-0 min-w-0 break-words text-xs leading-relaxed text-muted">
        {label}
      </p>

      <p
        className={`m-0 text-xl font-semibold tabular-nums sm:text-2xl ${
          highlight ? "text-amber-600" : "text-heading"
        }`}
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

      <div className="mb-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="rounded-xl border border-neutral-200 p-4"
          >
            <Skeleton width="65%" height={12} />

            <Skeleton
              width="40%"
              height={24}
              className="mt-3"
            />
          </div>
        ))}
      </div>

      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="flex items-start gap-3 rounded-xl border border-neutral-200 p-4"
        >
          <div className="shrink-0">
            <Skeleton width={32} height={32} />
          </div>

          <div className="min-w-0 flex-1">
            <Skeleton width="60%" height={14} />

            <Skeleton
              width="85%"
              height={12}
              className="mt-3"
            />

            <Skeleton
              width="45%"
              height={12}
              className="mt-2"
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function PlusIcon() {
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
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="7" r="3" />
      <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
      <path d="M16 4a3 3 0 0 1 0 6M18 14a6 6 0 0 1 4 5v2" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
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

export default QueuePanel;
export { QueuePanel };

export type {
  QueuePanelProps,
  QueueCustomer,
  QueuePriority,
};