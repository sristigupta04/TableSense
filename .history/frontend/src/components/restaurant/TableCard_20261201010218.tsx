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

  const busy = pendingAction !== null;
  const actionsDisabled = !connected || busy || loading;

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

  const needsAttention =
    table.state === "SERVICE_DUE" ||
    table.state === "NEEDS_CLEARING";

  if (loading) {
    return <TableCardPlaceholder className={className} />;
  }

  return (
    <article
      className={`
        relative min-w-0 overflow-hidden rounded-2xl
        border border-solid bg-white shadow-sm
        transition-shadow duration-200 hover:shadow-md
        ${
          selected
            ? "border-orange-500 ring-2 ring-orange-100"
            : "border-neutral-200"
        }
        ${className}
      `}
    >
      {/* Table status accent */}
      <div
        className="h-1 w-full"
        style={{ backgroundColor: statusColor }}
      />

      <div className="space-y-4 p-4">
        {/* Table identity and current status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="
                flex h-11 w-11 shrink-0 items-center
                justify-center rounded-xl
              "
              style={{
                color: statusColor,
                backgroundColor: `${statusColor}15`,
              }}
            >
              <TableIcon />
            </div>

            <div className="min-w-0">
              <h3 className="m-0 truncate text-base font-semibold text-heading">
                {table.name ?? table.id}
              </h3>

              <p className="mb-0 mt-1 text-xs text-neutral-500">
                {capacity !== null
                  ? `${capacity} seats`
                  : "Capacity unavailable"}
              </p>
            </div>
          </div>

          <span
            className="
              inline-flex shrink-0 items-center gap-1.5
              rounded-full px-2.5 py-1
              text-[10px] font-semibold
            "
            style={{
              color: statusColor,
              backgroundColor: `${statusColor}15`,
            }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: statusColor }}
            />

            {STATE_LABEL[table.state]}
          </span>
        </div>

        {/* Actual occupancy and dish detection */}
        <div className="grid grid-cols-2 gap-3">
          <TableMetric
            label="Guests"
            value={
              capacity !== null
                ? `${table.guestCount} / ${capacity}`
                : String(table.guestCount)
            }
          />

          <TableMetric
            label="Dishes"
            value={
              table.dishesPresent === true
                ? "Detected"
                : table.dishesPresent === false
                  ? "Not detected"
                  : "Unavailable"
            }
          />
        </div>

        {/* Seating utilization */}
        {utilization !== null && (
          <div>
            <div className="mb-2 flex justify-between text-xs text-neutral-500">
              <span>Seating utilization</span>

              <span
                className={
                  utilization > 100
                    ? "font-medium text-red-600"
                    : "font-medium text-neutral-700"
                }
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
              className="h-1.5 overflow-hidden rounded-full bg-neutral-100"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(0, Math.min(100, utilization))}%`,
                  backgroundColor:
                    utilization > 100 ? "#ef4444" : statusColor,
                }}
              />
            </div>
          </div>
        )}

        {/* Backend service information */}
        <div className="space-y-3 border-0 border-t border-solid border-neutral-100 pt-4">
          <InfoRow
            label="Assigned waiter"
            value={
              table.waiter === undefined
                ? "Unavailable"
                : table.waiter ?? "Unassigned"
            }
          />

          <InfoRow
            label="Seated duration"
            value={formatDuration(table.seatedSeconds)}
          />

          <InfoRow
            label="Service"
            value={
              table.served === true
                ? "Served"
                : table.serviceDue === true
                  ? "Service required"
                  : table.served === false
                    ? "Not served"
                    : "Unavailable"
            }
          />

          <InfoRow
            label="Waiter arrival"
            value={
              table.waiterArrivedAt === undefined
                ? "Unavailable"
                : table.waiterArrivedAt
                  ? "Recorded"
                  : "Not recorded"
            }
          />
        </div>

        {/* Attention messages */}
        {needsAttention && (
          <div
            className={`
              rounded-xl px-3 py-2.5 text-xs font-medium
              ${
                table.state === "SERVICE_DUE"
                  ? "bg-red-50 text-red-700"
                  : "bg-amber-50 text-amber-700"
              }
            `}
          >
            {table.state === "SERVICE_DUE"
              ? "This table requires service."
              : "This table requires cleaning."}
          </div>
        )}

        {!connected && (
          <div
            role="status"
            className="rounded-xl bg-neutral-100 p-3 text-xs text-neutral-500"
          >
            Live connection unavailable. Actions disabled.
          </div>
        )}

        {/* Authorized actions supplied by the parent */}
        <div className="grid grid-cols-2 gap-2">
          {onAssign && occupied && (
            <Button
              size="sm"
              variant="outline"
              fullWidth
              disabled={actionsDisabled}
              loading={pendingAction === "assign"}
              onClick={() => onAssign(table.id)}
            >
              {table.waiter ? "Reassign" : "Assign waiter"}
            </Button>
          )}

          {onArrived && occupied && (
            <Button
              size="sm"
              variant="outline"
              fullWidth
              disabled={
                actionsDisabled ||
                table.waiterArrivedAt !== null
              }
              loading={pendingAction === "arrived"}
              onClick={() => onArrived(table.id)}
            >
              {table.waiterArrivedAt
                ? "Arrived"
                : "Mark arrived"}
            </Button>
          )}

          {onServed && occupied && (
            <Button
              size="sm"
              variant="outline"
              fullWidth
              disabled={
                actionsDisabled ||
                table.served !== false
              }
              loading={pendingAction === "served"}
              onClick={() => onServed(table.id)}
            >
              {table.served ? "Served" : "Mark served"}
            </Button>
          )}

          {onCleaned && table.state === "NEEDS_CLEARING" && (
            <Button
              size="sm"
              variant="primary"
              fullWidth
              disabled={actionsDisabled}
              loading={pendingAction === "cleaned"}
              onClick={() => onCleaned(table.id)}
            >
              Mark cleaned
            </Button>
          )}
        </div>

        {/* Open the existing table details panel */}
        {onSelect && (
          <Button
            variant={selected ? "primary" : "secondary"}
            size="sm"
            fullWidth
            disabled={busy}
            onClick={() => onSelect(table)}
          >
            {selected ? "Selected table" : "View details"}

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

interface MetricProps {
  label: string;
  value: string | number;
}

function TableMetric({ label, value }: MetricProps) {
  return (
    <div className="min-w-0 rounded-xl bg-neutral-50 p-3">
      <p className="m-0 text-xs text-neutral-500">
        {label}
      </p>

      <p className="mb-0 mt-2 break-words text-sm font-semibold text-heading">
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

      <span className="min-w-0 break-words text-right font-medium text-heading">
        {value}
      </span>
    </div>
  );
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

function formatDuration(seconds?: number | null): string {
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

function TableCardPlaceholder({
  className = "",
}: {
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-label="Loading table"
      className={`
        animate-pulse space-y-4 rounded-2xl
        border border-solid border-neutral-200
        bg-white p-4 ${className}
      `}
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
        <div className="h-3 rounded bg-neutral-100" />
        <div className="h-3 rounded bg-neutral-100" />
        <div className="h-3 rounded bg-neutral-100" />
      </div>

      <div className="h-9 rounded-xl bg-neutral-200" />
    </div>
  );
}

export default TableCard;