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
  if (loading) {
    return <TableCardPlaceholder className={className} />;
  }

  const statusColor = STATE_COLOR[table.state] ?? "#A3A3A3";
  const statusLabel = STATE_LABEL[table.state] ?? "Unknown";
  const rawState = table.rawState ?? table.state;

  const isOccupied =
    rawState === "OCCUPIED" ||
    rawState === "SERVICE_DUE" ||
    rawState === "EATING";

  const needsCleaning = table.state === "NEEDS_CLEARING";

  const needsService =
    table.state === "SERVICE_DUE" ||
    table.serviceDue === true;

  const busy = pendingAction !== null;
  const actionsDisabled = !connected || busy;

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

  const guestLabel =
    guestCount === null
      ? "Unavailable"
      : capacity !== null
        ? `${guestCount} / ${capacity}`
        : guestCount;

  const utilization =
    capacity !== null && guestCount !== null
      ? Math.round((guestCount / capacity) * 100)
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
        ? "Arrived"
        : "Not arrived";

  const serviceStatus =
    table.served === true
      ? "Served"
      : needsService
        ? "Service required"
        : table.served === false
          ? "Not served"
          : "Unavailable";

  const showAssign =
    (Boolean(onAssign) || pendingAction === "assign") &&
    (isOccupied || needsCleaning);

  const showArrived =
    (Boolean(onArrived) || pendingAction === "arrived") &&
    isOccupied;

  const showServed =
    (Boolean(onServed) || pendingAction === "served") &&
    isOccupied;

  const showCleaned =
    (Boolean(onCleaned) || pendingAction === "cleaned") &&
    needsCleaning;

  const hasActions =
    showAssign || showArrived || showServed || showCleaned;

  const canArrive =
    !actionsDisabled &&
    isOccupied &&
    table.waiterArrivedAt === null;

  const canServe =
    !actionsDisabled &&
    isOccupied &&
    table.served === false;

  const canClean = !actionsDisabled && needsCleaning;

  const assignmentLabel = needsCleaning
    ? table.waiter
      ? "Reassign cleaning"
      : "Assign cleaning"
    : table.waiter
      ? "Reassign waiter"
      : "Assign waiter";

  return (
    <article
      aria-label={`${table.name ?? table.id}, ${statusLabel}`}
      aria-busy={busy}
      className={`relative flex h-full w-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition-colors motion-reduce:transition-none ${
        selected
          ? "border-brand-500 ring-2 ring-brand-100"
          : "border-neutral-200"
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className="h-1 w-full shrink-0"
        style={{ backgroundColor: statusColor }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              aria-hidden="true"
              className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl sm:h-11 sm:w-11"
              style={{ color: statusColor }}
            >
              <span
                className="absolute inset-0 opacity-10"
                style={{ backgroundColor: statusColor }}
              />

              <TableIcon />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="m-0 break-words text-sm font-semibold text-heading sm:text-base">
                {table.name ?? table.id}
              </h3>

              <p className="mb-0 mt-1 text-xs leading-relaxed text-muted">
                {capacity !== null
                  ? `${capacity} seats`
                  : "Capacity unavailable"}
              </p>
            </div>
          </div>

          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-heading">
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

        <div className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3">
          <TableMetric
            label="Guests"
            value={guestLabel}
          />

          <TableMetric
            label="Dishes"
            value={dishesStatus}
          />
        </div>

        {utilization !== null && (
          <SeatingUtilization
            value={utilization}
            color={statusColor}
          />
        )}

        <dl className="m-0 space-y-3 border-t border-neutral-100 pt-4">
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
        </dl>

        {needsCleaning ? (
          <div className="rounded-lg border border-amber-100 bg-amber-50 p-3">
            <p className="m-0 text-xs font-semibold text-amber-800">
              Cleaning required
            </p>

            <p className="mb-0 mt-1 break-words text-xs leading-relaxed text-amber-700">
              {table.waiter
                ? `Cleaning assigned to ${table.waiter}.`
                : "This table is waiting to be cleaned."}
            </p>
          </div>
        ) : needsService ? (
          <div className="rounded-lg border border-red-100 bg-red-50 p-3">
            <p className="m-0 text-xs font-semibold text-red-700">
              Service required
            </p>

            <p className="mb-0 mt-1 text-xs leading-relaxed text-red-600">
              This table needs waiter attention.
            </p>
          </div>
        ) : null}

        {!connected && (
          <p
            role="status"
            className="m-0 rounded-lg bg-neutral-100 p-3 text-xs leading-relaxed text-muted"
          >
            Live updates are unavailable.
            {hasActions && " Table actions are temporarily disabled."}
          </p>
        )}

        {(hasActions || onSelect) && (
          <div className="mt-auto space-y-3 border-t border-neutral-100 pt-4">
            {hasActions && (
              <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2">
                {showAssign && (
                  <div className="min-[480px]:col-span-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      fullWidth
                      disabled={actionsDisabled || !onAssign}
                      loading={pendingAction === "assign"}
                      loadingText="Assigning..."
                      onClick={() => onAssign?.(table.id)}
                    >
                      {assignmentLabel}
                    </Button>
                  </div>
                )}

                {showArrived && (
                  <div
                    className={
                      !showServed
                        ? "min-[480px]:col-span-2"
                        : "min-w-0"
                    }
                  >
                    <Button
                      type="button"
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
                  </div>
                )}

                {showServed && (
                  <div
                    className={
                      !showArrived
                        ? "min-[480px]:col-span-2"
                        : "min-w-0"
                    }
                  >
                    <Button
                      type="button"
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
                  </div>
                )}

                {showCleaned && (
                  <div className="min-[480px]:col-span-2">
                    <Button
                      type="button"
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
            )}

            {onSelect && (
              <Button
                type="button"
                variant={selected ? "primary" : "secondary"}
                size="sm"
                fullWidth
                disabled={busy}
                onClick={() => onSelect(table)}
              >
                {selected ? "Selected table" : "View details"}

                <ArrowIcon />
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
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
    <div className="min-w-0">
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
        className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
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
          Guest count exceeds seating capacity.
        </p>
      )}
    </div>
  );
}

function TableMetric({ label, value }: MetricProps) {
  return (
    <div className="min-w-0 rounded-xl bg-neutral-50 p-3">
      <p className="m-0 break-words text-xs text-muted">
        {label}
      </p>

      <p className="mb-0 mt-1.5 break-words text-sm font-semibold tabular-nums text-heading">
        {value}
      </p>
    </div>
  );
}

function InfoRow({ label, value }: MetricProps) {
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-3 text-xs">
      <dt className="min-w-0 break-words leading-relaxed text-muted">
        {label}
      </dt>

      <dd className="m-0 min-w-0 break-words text-right font-medium leading-relaxed text-heading">
        {value}
      </dd>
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
      aria-label="Loading table information"
      className={`h-full w-full min-w-0 animate-pulse space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 motion-reduce:animate-none sm:p-5 ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 shrink-0 rounded-xl bg-neutral-200" />

        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-2/3 rounded bg-neutral-200" />
          <div className="h-3 w-1/3 rounded bg-neutral-100" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="h-16 rounded-xl bg-neutral-100" />
        <div className="h-16 rounded-xl bg-neutral-100" />
      </div>

      <div className="h-1.5 rounded-full bg-neutral-100" />

      <div className="space-y-4 py-2">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="flex items-center justify-between gap-4"
          >
            <div className="h-3 w-2/5 rounded bg-neutral-100" />
            <div className="h-3 w-1/4 rounded bg-neutral-200" />
          </div>
        ))}
      </div>

      <div className="h-10 rounded-lg bg-neutral-200" />
    </div>
  );
}

function TableIcon() {
  return (
    <svg
      className="relative h-5 w-5 shrink-0 sm:h-6 sm:w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="6" width="18" height="5" rx="2" />
      <path d="M6 11v9M18 11v9M6 16h12" />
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
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

export default TableCard;