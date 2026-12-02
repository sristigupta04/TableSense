import { useEffect, useId, useState, type ReactNode } from "react";

import Modal from "../ui/Modal";
import Button from "../ui/Button";
import Badge from "../ui/Badge";

import { STATE_COLOR, STATE_LABEL } from "../../types";

import type {
  RestaurantTable,
  RestaurantWaiter,
  TableAction,
} from "../../types/table.types";

export type WaiterOption = RestaurantWaiter;

export type ServiceEventType =
  | "occupied"
  | "assigned"
  | "arrived"
  | "served"
  | "dining"
  | "cleaned"
  | "available"
  | "alert";

export interface ServiceEvent {
  id: string | number;
  type: ServiceEventType;
  title: string;
  description?: string;
  timestamp: string;
  actor?: string;
}

interface TableDetailsProps {
  open: boolean;
  table: RestaurantTable | null | undefined;
  onClose: () => void;
  connected?: boolean;
  loading?: boolean;
  waiters?: WaiterOption[];
  waitersLoading?: boolean;
  history?: ServiceEvent[];
  historyLoading?: boolean;
  pendingAction?: TableAction | null;
  actionError?: string | null;
  onAssign?: (tableId: string, username: string) => void;
  onArrived?: (tableId: string) => void;
  onServed?: (tableId: string) => void;
  onCleaned?: (tableId: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

interface DetailProps {
  label: string;
  value: string | number;
}

function formatBoolean(value?: boolean | null) {
  if (typeof value !== "boolean") return "Unavailable";

  return value ? "Yes" : "No";
}

function formatDuration(seconds?: number | null) {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return "Unavailable";
  }

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remaining = total % 60;

  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${remaining}s`;

  return `${remaining}s`;
}

function formatTimestamp(value?: string | null) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getTimestamp(value: string) {
  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function TableDetails({
  open,
  table,
  onClose,
  connected = false,
  loading = false,
  waiters = [],
  waitersLoading = false,
  history,
  historyLoading = false,
  pendingAction = null,
  actionError,
  onAssign,
  onArrived,
  onServed,
  onCleaned,
  onRefresh,
  refreshing = false,
}: TableDetailsProps) {
  const waiterSelectId = useId();
  const [selectedWaiter, setSelectedWaiter] = useState("");

  const tableId = table?.id;
  const assignedWaiter = table?.waiter;

  useEffect(() => {
    setSelectedWaiter(assignedWaiter ?? "");
  }, [tableId, assignedWaiter, open]);

  if (!table) return null;

  const busy = pendingAction !== null;
  const actionsDisabled = !connected || busy || loading;

  const rawState = table.rawState ?? table.state;

  const isOccupied =
    rawState === "OCCUPIED" ||
    rawState === "SERVICE_DUE" ||
    rawState === "EATING";

  const needsCleaning = table.state === "NEEDS_CLEARING";

  const needsService =
    table.state === "SERVICE_DUE" ||
    table.serviceDue === true;

  const requiresAssignment = isOccupied || needsCleaning;

  const statusColor = STATE_COLOR[table.state] ?? "#A3A3A3";
  const statusLabel = STATE_LABEL[table.state] ?? "Unknown";

  const capacity =
    typeof table.capacity === "number" &&
    Number.isInteger(table.capacity) &&
    table.capacity > 0
      ? table.capacity
      : null;

  const guestCount =
    typeof table.guestCount === "number" &&
    Number.isFinite(table.guestCount) &&
    table.guestCount >= 0
      ? table.guestCount
      : null;

  const utilization =
    capacity !== null && guestCount !== null
      ? Math.round((guestCount / capacity) * 100)
      : null;

  const dishesStatus =
    table.dishesPresent === true
      ? "Detected"
      : table.dishesPresent === false
        ? "Not detected"
        : "Unavailable";

  const waiterStatus =
    assignedWaiter === undefined
      ? "Unavailable"
      : assignedWaiter ?? "Unassigned";

  const arrivalStatus =
    table.waiterArrivedAt === undefined
      ? "Unavailable"
      : table.waiterArrivedAt === null
        ? "Not recorded"
        : formatTimestamp(table.waiterArrivedAt);

  const validWaiter = waiters.some(
    (waiter) => waiter.username === selectedWaiter
  );

  const canAssign =
    Boolean(onAssign) &&
    requiresAssignment &&
    validWaiter &&
    selectedWaiter !== assignedWaiter &&
    !waitersLoading &&
    !actionsDisabled;

  const canArrive =
    Boolean(onArrived) &&
    isOccupied &&
    table.waiterArrivedAt === null &&
    !actionsDisabled;

  const canServe =
    Boolean(onServed) &&
    isOccupied &&
    table.served === false &&
    !actionsDisabled;

  const canClean =
    Boolean(onCleaned) &&
    needsCleaning &&
    !actionsDisabled;

  const showAssignment =
    (Boolean(onAssign) && requiresAssignment) ||
    pendingAction === "assign";

  const showArrival =
    (Boolean(onArrived) && isOccupied) ||
    pendingAction === "arrived";

  const showServed =
    (Boolean(onServed) && isOccupied) ||
    pendingAction === "served";

  const showCleaning =
    (Boolean(onCleaned) && needsCleaning) ||
    pendingAction === "cleaned";

  const hasServiceActions =
    showArrival || showServed || showCleaning;

  const sortedHistory = [...(history ?? [])].sort(
    (first, second) =>
      getTimestamp(second.timestamp) -
      getTimestamp(first.timestamp)
  );

  const statistics: DetailProps[] = [
    {
      label: "Guests",
      value: guestCount ?? "Unavailable",
    },
    {
      label: "Seating capacity",
      value: capacity ?? "Unavailable",
    },
    {
      label: "Seated duration",
      value: formatDuration(table.seatedSeconds),
    },
    {
      label: "Dishes",
      value: dishesStatus,
    },
  ];

  const assignmentTitle = needsCleaning
    ? "Assign cleaning task"
    : "Assign waiter";

  function handleClose() {
    if (!busy) onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={table.name ?? `Table ${table.id}`}
      description="Table information and service management"
      size="lg"
      closeOnBackdrop={!busy}
      closeOnEscape={!busy}
      showCloseButton={!busy}
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          {onRefresh && (
            <div className="w-full sm:w-auto">
              <Button
                type="button"
                variant="outline"
                fullWidth
                loading={refreshing}
                loadingText="Refreshing..."
                disabled={busy || loading || refreshing}
                onClick={onRefresh}
              >
                Refresh
              </Button>
            </div>
          )}

          <div className="w-full sm:w-auto">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              disabled={busy}
              onClick={handleClose}
            >
              Close
            </Button>
          </div>
        </div>
      }
    >
      <div
        aria-busy={loading || busy || refreshing}
        className="min-w-0 space-y-4 sm:space-y-5"
      >
        {!connected && (
          <p
            role="status"
            className="m-0 rounded-lg border border-amber-100 bg-amber-50 p-3 text-xs leading-relaxed text-amber-700 sm:text-sm"
          >
            Live updates are unavailable. Displayed information
            may be outdated, and table actions are temporarily
            disabled.
          </p>
        )}

        {loading && (
          <p
            role="status"
            className="m-0 rounded-lg bg-neutral-50 p-3 text-sm text-muted"
          >
            Loading table information...
          </p>
        )}

        {actionError && (
          <p
            role="alert"
            className="m-0 break-words rounded-lg border border-red-100 bg-red-50 p-3 text-sm leading-relaxed text-red-700"
          >
            {actionError}
          </p>
        )}

        <section className="min-w-0 rounded-xl border border-neutral-200 bg-neutral-50 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="m-0 text-xs font-medium text-muted">
                Table ID
              </p>

              <h3 className="mb-0 mt-1 break-words text-xl font-semibold text-heading sm:text-2xl">
                {table.id}
              </h3>
            </div>

            <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-heading">
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: statusColor }}
              />

              <span className="break-words">
                {statusLabel}
              </span>
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3">
            {statistics.map((stat) => (
              <DetailStat key={stat.label} {...stat} />
            ))}
          </div>

          {utilization !== null && (
            <SeatingUtilization
              value={utilization}
              color={statusColor}
            />
          )}
        </section>

        {needsCleaning ? (
          <div className="rounded-lg border border-amber-100 bg-amber-50 p-3.5 sm:p-4">
            <h3 className="m-0 text-sm font-semibold text-amber-800">
              Cleaning required
            </h3>

            <p className="mb-0 mt-1.5 break-words text-xs leading-relaxed text-amber-700 sm:text-sm">
              This table needs to be cleaned before seating
              the next guests.
            </p>

            <p className="mb-0 mt-2 break-words text-xs font-medium text-amber-800">
              Assigned waiter: {waiterStatus}
            </p>
          </div>
        ) : needsService ? (
          <div className="rounded-lg border border-red-100 bg-red-50 p-3.5 sm:p-4">
            <h3 className="m-0 text-sm font-semibold text-red-700">
              Service required
            </h3>

            <p className="mb-0 mt-1.5 text-xs leading-relaxed text-red-600 sm:text-sm">
              This table needs waiter attention.
            </p>
          </div>
        ) : null}

        <DetailSection title="Service information">
          <dl className="m-0 space-y-3">
            <InfoRow
              label="Assigned waiter"
              value={waiterStatus}
            />

            <InfoRow
              label="Waiter arrival"
              value={arrivalStatus}
            />

            <InfoRow
              label="Service required"
              value={
                needsService
                  ? "Yes"
                  : formatBoolean(table.serviceDue)
              }
            />

            <InfoRow
              label="Served"
              value={formatBoolean(table.served)}
            />

            <InfoRow
              label="Seated since"
              value={formatTimestamp(table.seatedSince)}
            />

            <InfoRow
              label="Last status change"
              value={formatTimestamp(table.since)}
            />

            {needsService && (
              <InfoRow
                label="Response time remaining"
                value={formatDuration(
                  table.responseRemainingSeconds
                )}
              />
            )}
          </dl>
        </DetailSection>

        {showAssignment && (
          <DetailSection title={assignmentTitle}>
            <label
              htmlFor={waiterSelectId}
              className="mb-2 block text-xs font-medium text-heading sm:text-sm"
            >
              Select waiter
            </label>

            <select
              id={waiterSelectId}
              value={selectedWaiter}
              disabled={
                actionsDisabled ||
                waitersLoading ||
                !onAssign ||
                !requiresAssignment
              }
              onChange={(event) =>
                setSelectedWaiter(event.target.value)
              }
              className="min-h-[44px] w-full min-w-0 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-heading outline-none transition-colors focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
            >
              <option value="">
                {waitersLoading
                  ? "Loading waiters..."
                  : "Select a waiter"}
              </option>

              {assignedWaiter &&
                !waiters.some(
                  (waiter) =>
                    waiter.username === assignedWaiter
                ) && (
                  <option value={assignedWaiter} disabled>
                    {assignedWaiter} (currently assigned)
                  </option>
                )}

              {waiters.map((waiter) => (
                <option
                  key={waiter.username}
                  value={waiter.username}
                >
                  {waiter.name ?? waiter.username}
                </option>
              ))}
            </select>

            {!waitersLoading && waiters.length === 0 && (
              <p className="mb-0 mt-2 text-xs leading-relaxed text-muted">
                No waiter accounts are currently available.
              </p>
            )}

            <div className="mt-4">
              <Button
                type="button"
                variant="primary"
                fullWidth
                disabled={!canAssign}
                loading={pendingAction === "assign"}
                loadingText="Assigning..."
                onClick={() => {
                  if (canAssign) {
                    onAssign?.(table.id, selectedWaiter);
                  }
                }}
              >
                {needsCleaning
                  ? assignedWaiter
                    ? "Reassign cleaning task"
                    : "Assign cleaning task"
                  : assignedWaiter
                    ? "Reassign waiter"
                    : "Assign waiter"}
              </Button>
            </div>
          </DetailSection>
        )}

        {hasServiceActions && (
          <DetailSection title="Service actions">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {showArrival && (
                <div
                  className={
                    !showServed ? "sm:col-span-2" : "min-w-0"
                  }
                >
                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    disabled={!canArrive}
                    loading={pendingAction === "arrived"}
                    loadingText="Recording..."
                    onClick={() => {
                      if (canArrive) {
                        onArrived?.(table.id);
                      }
                    }}
                  >
                    {table.waiterArrivedAt
                      ? "Arrival recorded"
                      : "Mark arrived"}
                  </Button>
                </div>
              )}

              {showServed && (
                <div
                  className={
                    !showArrival ? "sm:col-span-2" : "min-w-0"
                  }
                >
                  <Button
                    type="button"
                    variant="outline"
                    fullWidth
                    disabled={!canServe}
                    loading={pendingAction === "served"}
                    loadingText="Updating..."
                    onClick={() => {
                      if (canServe) {
                        onServed?.(table.id);
                      }
                    }}
                  >
                    {table.served
                      ? "Already served"
                      : "Mark served"}
                  </Button>
                </div>
              )}

              {showCleaning && (
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    variant="primary"
                    fullWidth
                    disabled={!canClean}
                    loading={pendingAction === "cleaned"}
                    loadingText="Updating..."
                    onClick={() => {
                      if (canClean) {
                        onCleaned?.(table.id);
                      }
                    }}
                  >
                    Mark as cleaned
                  </Button>
                </div>
              )}
            </div>
          </DetailSection>
        )}

        {busy && (
          <p
            role="status"
            className="m-0 text-center text-xs leading-relaxed text-muted"
          >
            Updating table information...
          </p>
        )}

        {(history !== undefined || historyLoading) && (
          <DetailSection
            title="Table activity"
            action={
              !historyLoading && (
                <Badge variant="default" size="sm">
                  {sortedHistory.length}
                </Badge>
              )
            }
          >
            {historyLoading ? (
              <p
                role="status"
                className="m-0 py-4 text-center text-sm text-muted"
              >
                Loading activity...
              </p>
            ) : sortedHistory.length === 0 ? (
              <div className="rounded-lg bg-neutral-50 p-5 text-center">
                <p className="m-0 text-sm font-medium text-heading">
                  No recent activity
                </p>

                <p className="mb-0 mt-1.5 text-xs leading-relaxed text-muted">
                  Recorded table activity will appear here.
                </p>
              </div>
            ) : (
              <ol
                aria-label="Table activity history"
                className="m-0 max-h-64 list-none divide-y divide-neutral-100 overflow-y-auto overscroll-contain p-0 pr-2"
              >
                {sortedHistory.map((event) => (
                  <ActivityItem
                    key={event.id}
                    event={event}
                  />
                ))}
              </ol>
            )}
          </DetailSection>
        )}
      </div>
    </Modal>
  );
}

function DetailStat({ label, value }: DetailProps) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-100 bg-white p-3 sm:p-4">
      <p className="m-0 break-words text-xs leading-relaxed text-muted">
        {label}
      </p>

      <p className="mb-0 mt-2 break-words text-sm font-semibold tabular-nums text-heading sm:text-base">
        {value}
      </p>
    </div>
  );
}

function InfoRow({ label, value }: DetailProps) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-3 text-xs sm:text-sm">
      <dt className="min-w-0 break-words leading-relaxed text-muted">
        {label}
      </dt>

      <dd className="m-0 min-w-0 break-words text-right font-medium leading-relaxed text-heading">
        {value}
      </dd>
    </div>
  );
}

function DetailSection({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 min-w-0 break-words text-sm font-semibold text-heading sm:text-base">
          {title}
        </h3>

        {action}
      </div>

      <div className="mt-4 min-w-0">
        {children}
      </div>
    </section>
  );
}

function SeatingUtilization({
  value,
  color,
}: {
  value: number;
  color: string;
}) {
  const exceedsCapacity = value > 100;
  const progress = Math.min(100, Math.max(0, value));

  return (
    <div className="mt-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted">
          Seating utilization
        </span>

        <span
          className={`font-semibold tabular-nums ${
            exceedsCapacity
              ? "text-red-600"
              : "text-heading"
          }`}
        >
          {value}%
        </span>
      </div>

      <div
        role="meter"
        aria-label="Seating utilization"
        aria-valuemin={0}
        aria-valuemax={Math.max(100, value)}
        aria-valuenow={value}
        aria-valuetext={`${value}% of seating capacity`}
        className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200"
      >
        <div
          aria-hidden="true"
          className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
          style={{
            width: `${progress}%`,
            backgroundColor: exceedsCapacity
              ? "#EF4444"
              : color,
          }}
        />
      </div>

      {exceedsCapacity && (
        <p className="mb-0 mt-2 text-xs leading-relaxed text-red-600">
          Reported guest count exceeds seating capacity.
        </p>
      )}
    </div>
  );
}

function ActivityItem({
  event,
}: {
  event: ServiceEvent;
}) {
  const validTimestamp = Number.isFinite(
    Date.parse(event.timestamp)
  );

  return (
    <li className="flex min-w-0 items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span
        aria-hidden="true"
        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500"
      />

      <div className="min-w-0 flex-1">
        <p className="m-0 break-words text-sm font-medium text-heading">
          {event.title}
        </p>

        {event.description && (
          <p className="mb-0 mt-1 break-words text-xs leading-relaxed text-muted">
            {event.description}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <time
            dateTime={
              validTimestamp ? event.timestamp : undefined
            }
          >
            {formatTimestamp(event.timestamp)}
          </time>

          {event.actor && (
            <span className="min-w-0 break-words">
              · {event.actor}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

export default TableDetails;