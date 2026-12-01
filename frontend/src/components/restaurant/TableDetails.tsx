import { useEffect, useState } from "react";
import type { ReactNode } from "react";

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


// Formatting helpers

function formatBoolean(value?: boolean) {
  if (value === undefined) return "Unavailable";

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

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remaining}s`;
  }

  return `${remaining}s`;
}

function formatTimestamp(value?: string | null) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString("en-IN");
}

function formatConfidence(value?: number) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    return "Unavailable";
  }

  return `${Math.round(value * 100)}%`;
}


// Reusable detail components

interface DetailProps {
  label: string;
  value: string | number;
}

function DetailStat({ label, value }: DetailProps) {
  return (
    <div className="rounded-xl border border-neutral-100 bg-white p-4">
      <p className="text-xs font-medium text-neutral-500">
        {label}
      </p>

      <p className="mt-2 break-words text-sm font-semibold text-neutral-900">
        {value}
      </p>
    </div>
  );
}

function InfoRow({ label, value }: DetailProps) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="text-neutral-500">
        {label}
      </span>

      <span className="min-w-0 break-words text-right font-medium text-neutral-900">
        {value}
      </span>
    </div>
  );
}

function DetailSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h3 className="text-sm font-semibold text-neutral-900">
        {title}
      </h3>

      {description && (
        <p className="mt-1 text-xs leading-relaxed text-neutral-500">
          {description}
        </p>
      )}

      <div className="mt-4">
        {children}
      </div>
    </section>
  );
}


// Table details modal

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
  const [selectedWaiter, setSelectedWaiter] = useState("");

  const tableId = table?.id;
  const assignedWaiter = table?.waiter;

  useEffect(() => {
    setSelectedWaiter(assignedWaiter ?? "");
  }, [tableId, assignedWaiter, open]);

  if (!table) return null;

  const busy = pendingAction !== null;

  const actionsDisabled =
    !connected || busy || loading;

  const rawState = table.rawState ?? table.state;

  const occupied =
    rawState === "OCCUPIED" ||
    rawState === "SERVICE_DUE" ||
    rawState === "EATING";

  const needsCleaning =
    table.state === "NEEDS_CLEARING";

  const requiresAssignment =
    occupied || needsCleaning;

  const validWaiter = waiters.some(
    (waiter) => waiter.username === selectedWaiter
  );

  // Assignment is available for service and cleaning tasks.

  const canAssign =
    Boolean(onAssign) &&
    requiresAssignment &&
    validWaiter &&
    selectedWaiter !== assignedWaiter &&
    !waitersLoading &&
    !actionsDisabled;

  const canArrive =
    Boolean(onArrived) &&
    occupied &&
    table.waiterArrivedAt === null &&
    !actionsDisabled;

  const canServe =
    Boolean(onServed) &&
    occupied &&
    table.served === false &&
    !actionsDisabled;

  const canClean =
    Boolean(onCleaned) &&
    needsCleaning &&
    !actionsDisabled;


  // Actual table statistics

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

  const statusColor = STATE_COLOR[table.state];

  const sortedHistory = [...(history ?? [])].sort(
    (a, b) =>
      (Date.parse(b.timestamp) || 0) -
      (Date.parse(a.timestamp) || 0)
  );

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

  const statistics: DetailProps[] = [
    {
      label: "Guests",
      value: table.guestCount,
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


  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title={table.name ?? `Table ${table.id}`}
      description="Live table information and service operations"
      size="lg"
      closeOnBackdrop={!busy}
      closeOnEscape={!busy}
      showCloseButton={!busy}
      footer={
        <div className="flex w-full flex-wrap justify-end gap-3">
          {onRefresh && (
            <Button
              variant="outline"
              loading={refreshing}
              disabled={busy}
              onClick={onRefresh}
            >
              Refresh
            </Button>
          )}

          <Button
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-5">

        {/* Connection and action feedback */}

        {!connected && (
          <div
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700"
          >
            Live connection is unavailable. Displayed information
            may be outdated. Service actions are disabled.
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {actionError}
          </div>
        )}


        {/* Table overview */}

        <section className="rounded-2xl border border-neutral-100 bg-neutral-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-neutral-500">
                Table identifier
              </p>

              <h3 className="mt-1 text-3xl font-bold text-neutral-900">
                {table.id}
              </h3>
            </div>

            <span
              className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold"
              style={{
                color: statusColor,
                backgroundColor: `${statusColor}18`,
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: statusColor }}
              />

              {STATE_LABEL[table.state]}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            {statistics.map((stat) => (
              <DetailStat
                key={stat.label}
                {...stat}
              />
            ))}
          </div>

          {utilization !== null && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between text-xs text-neutral-500">
                <span>Seating utilization</span>

                <span className="font-semibold text-neutral-900">
                  {utilization}%
                </span>
              </div>

              <div
                role="meter"
                aria-label="Seating utilization"
                aria-valuemin={0}
                aria-valuemax={Math.max(100, utilization)}
                aria-valuenow={utilization}
                className="h-2.5 overflow-hidden rounded-full bg-neutral-200"
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    utilization > 100
                      ? "bg-red-500"
                      : "bg-brand-500"
                  }`}
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, utilization)
                    )}%`,
                  }}
                />
              </div>

              {utilization > 100 && (
                <p className="mt-2 text-xs text-red-600">
                  Reported guest count exceeds seating capacity.
                </p>
              )}
            </div>
          )}
        </section>


        {/* Cleaning task information */}

        {needsCleaning && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <h3 className="text-sm font-semibold text-amber-800">
              Cleaning required
            </h3>

            <p className="mt-1 text-xs leading-relaxed text-amber-700">
              This table needs to be cleaned before it can
              accommodate the next guests.
            </p>

            <p className="mt-2 text-xs font-medium text-amber-800">
              Assigned waiter: {waiterStatus}
            </p>
          </div>
        )}


        {/* Service information */}

        <DetailSection
          title="Service information"
          description="Current service details reported by the backend."
        >
          <div className="space-y-4">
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
              value={formatBoolean(table.serviceDue)}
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
              label="State changed"
              value={formatTimestamp(table.since)}
            />

            {table.serviceDue === true && (
              <InfoRow
                label="Reported response time remaining"
                value={formatDuration(
                  table.responseRemainingSeconds
                )}
              />
            )}
          </div>
        </DetailSection>


        {/* Manager assignment */}

        {(onAssign || pendingAction === "assign") &&
          requiresAssignment && (
            <DetailSection
              title={
                needsCleaning
                  ? "Assign cleaning task"
                  : "Assign waiter"
              }
              description={
                needsCleaning
                  ? "Select a waiter responsible for cleaning this table."
                  : "Select a waiter responsible for serving this table."
              }
            >
              <label
                htmlFor="table-waiter"
                className="mb-2 block text-xs font-medium text-neutral-600"
              >
                Select waiter
              </label>

              <select
                id="table-waiter"
                value={selectedWaiter}
                disabled={
                  actionsDisabled ||
                  waitersLoading ||
                  !onAssign
                }
                onChange={(event) =>
                  setSelectedWaiter(event.target.value)
                }
                className="w-full rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus:border-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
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
                    <option
                      value={assignedWaiter}
                      disabled
                    >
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
                <p className="mt-2 text-xs text-neutral-500">
                  No waiter accounts are currently available.
                </p>
              )}

              <div className="mt-4">
                <Button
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
                    ? "Assign cleaning task"
                    : "Assign waiter"}
                </Button>
              </div>
            </DetailSection>
          )}


        {/* Service actions */}

        {(onArrived || onServed || onCleaned || busy) && (
          <DetailSection
            title="Service actions"
            description="Update the current service or cleaning task."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              {(onArrived || pendingAction === "arrived") &&
                occupied && (
                  <Button
                    variant="outline"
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
                )}

              {(onServed || pendingAction === "served") &&
                occupied && (
                  <Button
                    variant="outline"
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
                )}

              {(onCleaned || pendingAction === "cleaned") &&
                needsCleaning && (
                  <div className="sm:col-span-2">
                    <Button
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

            {!occupied && !needsCleaning && (
              <p className="text-sm text-neutral-500">
                No service or cleaning actions are required
                for this table.
              </p>
            )}

            {busy && (
              <p
                role="status"
                className="mt-3 text-xs text-neutral-500"
              >
                Waiting for the backend operation to complete...
              </p>
            )}
          </DetailSection>
        )}


        {/* Detection information */}

        <DetailSection
          title="Detection information"
          description="Reported table state and event confidence."
        >
          <div className="space-y-4">
            <InfoRow
              label="Reported event confidence"
              value={formatConfidence(table.confidence)}
            />

            <InfoRow
              label="Raw table state"
              value={
                table.rawState
                  ? STATE_LABEL[table.rawState]
                  : "Unavailable"
              }
            />
          </div>

          <p className="mt-4 rounded-xl bg-neutral-50 p-3 text-xs leading-relaxed text-neutral-500">
            Event confidence is reported by the backend.
            It does not represent the overall accuracy of
            the AI model.
          </p>
        </DetailSection>


        {/* Activity history supplied by the parent */}

        {(history !== undefined || historyLoading) && (
          <DetailSection title="Received activity">
            <div className="mb-4 flex items-center justify-between gap-3">
              <span className="text-xs text-neutral-500">
                Recorded table events
              </span>

              <Badge variant="default">
                {sortedHistory.length}
              </Badge>
            </div>

            {historyLoading ? (
              <p className="text-sm text-neutral-500">
                Loading activity...
              </p>
            ) : sortedHistory.length === 0 ? (
              <div className="rounded-xl bg-neutral-50 p-5 text-center text-sm text-neutral-500">
                No activity records supplied.
              </div>
            ) : (
              <div className="max-h-64 space-y-4 overflow-y-auto">
                {sortedHistory.map((event) => (
                  <article
                    key={event.id}
                    className="flex items-start gap-3"
                  >
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-500" />

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-neutral-900">
                        {event.title}
                      </p>

                      {event.description && (
                        <p className="mt-1 break-words text-xs text-neutral-500">
                          {event.description}
                        </p>
                      )}

                      <p className="mt-2 text-xs text-neutral-400">
                        {formatTimestamp(event.timestamp)}
                        {event.actor
                          ? ` · ${event.actor}`
                          : ""}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </DetailSection>
        )}
      </div>
    </Modal>
  );
}

export default TableDetails;