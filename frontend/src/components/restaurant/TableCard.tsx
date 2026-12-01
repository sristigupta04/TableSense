import Button from "../ui/Button";
import { STATE_COLOR, STATE_LABEL } from "../../types";

import type {
  RestaurantTable,
  TableAction,
} from "../../types/table.types";

export type {
  RestaurantTable,
  TableAction,
};

interface TableCardProps {
  table: RestaurantTable;
  loading?: boolean;
  connected?: boolean;
  selected?: boolean;
  pendingAction?: TableAction | null;

  onSelect?: (table: RestaurantTable) => void;
  onAssign?: (tableId: string) => void;
  onArrived?: (tableId: string) => void;
  onServed?: (tableId: string) => void;
  onCleaned?: (tableId: string) => void;

  className?: string;
}

interface MetricProps {
  label: string;
  value: string | number;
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

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m`;
  }

  return `${total}s`;
}

function TableIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-6 w-6"
    >
      <rect x="3" y="6" width="18" height="5" rx="2" />
      <path d="M6 11v9M18 11v9M6 16h12" />
    </svg>
  );
}

function TableMetric({ label, value }: MetricProps) {
  return (
    <div className="min-w-0 rounded-xl bg-neutral-50 p-3">
      <p className="text-xs text-neutral-500">
        {label}
      </p>

      <p className="mt-2 break-words text-sm font-semibold text-neutral-900">
        {value}
      </p>
    </div>
  );
}

function InfoRow({ label, value }: MetricProps) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="shrink-0 text-neutral-500">
        {label}
      </span>

      <span className="min-w-0 break-words text-right font-medium text-neutral-900">
        {value}
      </span>
    </div>
  );
}

function TableCardPlaceholder({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Loading table"
      className={`animate-pulse space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-neutral-200" />

        <div className="flex-1 space-y-2">
          <div className="h-4 w-20 rounded bg-neutral-200" />
          <div className="h-3 w-14 rounded bg-neutral-100" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="h-16 rounded-xl bg-neutral-100" />
        <div className="h-16 rounded-xl bg-neutral-100" />
      </div>

      <div className="h-2 rounded-full bg-neutral-100" />

      <div className="space-y-3 py-2">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-3 rounded bg-neutral-100"
          />
        ))}
      </div>

      <div className="h-10 rounded-xl bg-neutral-200" />
    </div>
  );
}

export function TableCard({
  table,
  loading = false,
  connected = false,
  selected = false,
  pendingAction = null,

  onSelect,
  onAssign,
  onArrived,
  onServed,
  onCleaned,

  className = "",
}: TableCardProps) {
  const statusColor = STATE_COLOR[table.state];
  const rawState = table.rawState ?? table.state;

  const occupied =
    rawState === "OCCUPIED" ||
    rawState === "SERVICE_DUE" ||
    rawState === "EATING";

  const needsCleaning =
    table.state === "NEEDS_CLEARING";

  const needsService =
    table.state === "SERVICE_DUE" ||
    table.serviceDue === true;

  const requiresAssignment =
    occupied || needsCleaning;

  const busy = pendingAction !== null;

  const actionsDisabled =
    !connected || busy || loading;

  const capacity =
    typeof table.capacity === "number" &&
    Number.isInteger(table.capacity) &&
    table.capacity > 0
      ? table.capacity
      : null;

  const utilization =
    capacity !== null
      ? Math.round((table.guestCount / capacity) * 100)
      : null;

  const waiterStatus =
    table.waiter === undefined
      ? "Unavailable"
      : table.waiter ?? "Unassigned";

  const dishesStatus =
    table.dishesPresent === true
      ? "Detected"
      : table.dishesPresent === false
      ? "Not detected"
      : "Unavailable";

  const arrivalStatus =
    table.waiterArrivedAt === undefined
      ? "Unavailable"
      : table.waiterArrivedAt
      ? "Recorded"
      : "Not recorded";

  const serviceStatus =
    table.served === true
      ? "Served"
      : needsService
      ? "Service required"
      : table.served === false
      ? "Not served"
      : "Unavailable";

  const canArrive =
    !actionsDisabled &&
    occupied &&
    table.waiterArrivedAt === null;

  const canServe =
    !actionsDisabled &&
    occupied &&
    table.served === false;

  const canClean =
    !actionsDisabled && needsCleaning;

  const assignmentLabel = needsCleaning
    ? table.waiter
      ? "Reassign cleaning"
      : "Assign cleaning"
    : table.waiter
    ? "Reassign waiter"
    : "Assign waiter";

  if (loading) {
    return (
      <TableCardPlaceholder className={className} />
    );
  }

  return (
    <article
      className={`relative min-w-0 overflow-hidden rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md ${
        selected
          ? "border-brand-500 ring-2 ring-brand-100"
          : "border-neutral-200"
      } ${className}`}
    >
      <div
        className="h-1 w-full"
        style={{ backgroundColor: statusColor }}
      />

      <div className="space-y-4 p-5">

        {/* Table identity */}

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{
                color: statusColor,
                backgroundColor: `${statusColor}15`,
              }}
            >
              <TableIcon />
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold text-neutral-900">
                {table.name ?? table.id}
              </h3>

              <p className="mt-1 text-xs text-neutral-500">
                {capacity !== null
                  ? `${capacity} seats`
                  : "Capacity unavailable"}
              </p>
            </div>
          </div>

          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
            style={{
              color: statusColor,
              backgroundColor: `${statusColor}15`,
            }}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: statusColor }}
            />

            {STATE_LABEL[table.state]}
          </span>
        </div>

        {/* Occupancy and dish detection */}

        <div className="grid grid-cols-2 gap-3">
          <TableMetric
            label="Guests"
            value={
              capacity !== null
                ? `${table.guestCount} / ${capacity}`
                : table.guestCount
            }
          />

          <TableMetric
            label="Dishes"
            value={dishesStatus}
          />
        </div>

        {/* Seating utilization */}

        {utilization !== null && (
          <div>
            <div className="mb-2 flex items-center justify-between text-xs text-neutral-500">
              <span>Seating utilization</span>

              <span
                className={`font-semibold ${
                  utilization > 100
                    ? "text-red-600"
                    : "text-neutral-900"
                }`}
              >
                {utilization}%
              </span>
            </div>

            <div
              role="meter"
              aria-label="Seating utilization"
              aria-valuemin={0}
              aria-valuemax={Math.max(100, utilization)}
              aria-valuenow={utilization}
              className="h-2 overflow-hidden rounded-full bg-neutral-100"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(
                    0,
                    Math.min(100, utilization)
                  )}%`,

                  backgroundColor:
                    utilization > 100
                      ? "#ef4444"
                      : statusColor,
                }}
              />
            </div>

            {utilization > 100 && (
              <p className="mt-2 text-xs text-red-600">
                Guest count exceeds seating capacity.
              </p>
            )}
          </div>
        )}

        {/* Actual backend service information */}

        <div className="space-y-3 border-t border-neutral-100 pt-4">
          <InfoRow
            label="Assigned waiter"
            value={waiterStatus}
          />

          <InfoRow
            label="Seated duration"
            value={formatDuration(table.seatedSeconds)}
          />

          <InfoRow
            label="Service"
            value={serviceStatus}
          />

          <InfoRow
            label="Waiter arrival"
            value={arrivalStatus}
          />

          {needsService && (
            <InfoRow
              label="Response time remaining"
              value={formatDuration(
                table.responseRemainingSeconds
              )}
            />
          )}
        </div>

        {/* Service and cleaning requirements */}

        {needsCleaning ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
            <p className="text-xs font-semibold text-amber-800">
              Cleaning required
            </p>

            <p className="mt-1 text-xs leading-relaxed text-amber-700">
              {table.waiter
                ? `Cleaning assigned to ${table.waiter}.`
                : "This table requires a cleaning assignment."}
            </p>
          </div>
        ) : needsService ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3">
            <p className="text-xs font-semibold text-red-700">
              Service required
            </p>

            <p className="mt-1 text-xs text-red-600">
              This table needs waiter attention.
            </p>
          </div>
        ) : null}

        {!connected && (
          <div
            role="status"
            className="rounded-xl bg-amber-50 p-3 text-xs text-amber-700"
          >
            Live connection unavailable. Actions disabled.
          </div>
        )}

        {/* Actions supplied by the parent */}

        <div className="grid grid-cols-2 gap-2">

          {(onAssign || pendingAction === "assign") &&
            requiresAssignment && (
              <div className="col-span-2">
                <Button
                  size="sm"
                  variant="outline"
                  fullWidth
                  disabled={
                    actionsDisabled || !onAssign
                  }
                  loading={pendingAction === "assign"}
                  loadingText="Assigning..."
                  onClick={() => onAssign?.(table.id)}
                >
                  {assignmentLabel}
                </Button>
              </div>
            )}

          {(onArrived || pendingAction === "arrived") &&
            occupied && (
              <Button
                size="sm"
                variant="outline"
                fullWidth
                disabled={!canArrive || !onArrived}
                loading={pendingAction === "arrived"}
                loadingText="Recording..."
                onClick={() => onArrived?.(table.id)}
              >
                {table.waiterArrivedAt
                  ? "Arrived"
                  : "Mark arrived"}
              </Button>
            )}

          {(onServed || pendingAction === "served") &&
            occupied && (
              <Button
                size="sm"
                variant="outline"
                fullWidth
                disabled={!canServe || !onServed}
                loading={pendingAction === "served"}
                loadingText="Updating..."
                onClick={() => onServed?.(table.id)}
              >
                {table.served
                  ? "Served"
                  : "Mark served"}
              </Button>
            )}

          {(onCleaned || pendingAction === "cleaned") &&
            needsCleaning && (
              <div className="col-span-2">
                <Button
                  size="sm"
                  variant="primary"
                  fullWidth
                  disabled={!canClean || !onCleaned}
                  loading={pendingAction === "cleaned"}
                  loadingText="Updating..."
                  onClick={() => onCleaned?.(table.id)}
                >
                  Mark as cleaned
                </Button>
              </div>
            )}
        </div>

        {busy && (
          <p
            role="status"
            className="text-center text-xs text-neutral-500"
          >
            Waiting for backend confirmation...
          </p>
        )}

        {/* Open the existing details modal */}

        {onSelect && (
          <Button
            variant={selected ? "primary" : "secondary"}
            size="sm"
            fullWidth
            disabled={busy}
            onClick={() => onSelect(table)}
          >
            {selected
              ? "Selected table"
              : "View details"}

            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-4 w-4"
            >
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Button>
        )}
      </div>
    </article>
  );
}

export default TableCard;