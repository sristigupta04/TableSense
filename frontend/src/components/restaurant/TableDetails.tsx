import { useEffect, useState } from "react";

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

  if (!table) {
    return null;
  }

  const busy = pendingAction !== null;
  const actionsDisabled = !connected || busy || loading;

  const rawState = table.rawState ?? table.state;

  const occupied =
    rawState === "OCCUPIED" ||
    rawState === "SERVICE_DUE" ||
    rawState === "EATING";

  const validWaiter = waiters.some(
    (waiter) => waiter.username === selectedWaiter
  );

  const canAssign =
    Boolean(onAssign) &&
    occupied &&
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
    table.state === "NEEDS_CLEARING" &&
    !actionsDisabled;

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
    (first, second) =>
      (Date.parse(second.timestamp) || 0) -
      (Date.parse(first.timestamp) || 0)
  );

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
        <div className="flex w-full flex-wrap justify-end gap-2">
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
            className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700"
          >
            Live connection unavailable. Service actions are disabled.
          </div>
        )}

        {actionError && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
          >
            {actionError}
          </div>
        )}

        {/* Table overview */}
        <section className="rounded-xl bg-neutral-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="m-0 text-xs text-neutral-500">
                Table identifier
              </p>

              <h3 className="mb-0 mt-1 text-2xl font-semibold text-heading">
                {table.id}
              </h3>
            </div>

            <span
              className="rounded-lg px-3 py-1.5 text-xs font-semibold"
              style={{
                color: statusColor,
                backgroundColor: `${statusColor}18`,
              }}
            >
              {STATE_LABEL[table.state]}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <DetailStat
              label="Guests"
              value={table.guestCount}
            />

            <DetailStat
              label="Seating capacity"
              value={capacity ?? "Unavailable"}
            />

            <DetailStat
              label="Seated duration"
              value={formatDuration(table.seatedSeconds)}
            />

            <DetailStat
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

          {utilization !== null && (
            <div className="mt-4">
              <div className="mb-2 flex justify-between text-xs text-neutral-500">
                <span>Seating utilization</span>
                <span>{utilization}%</span>
              </div>

              <div
                role="meter"
                aria-label="Seating utilization"
                aria-valuemin={0}
                aria-valuemax={Math.max(100, utilization)}
                aria-valuenow={utilization}
                className="h-2 overflow-hidden rounded-full bg-neutral-200"
              >
                <div
                  className={`h-full rounded-full ${
                    utilization > 100
                      ? "bg-red-500"
                      : "bg-orange-500"
                  }`}
                  style={{
                    width: `${Math.min(100, utilization)}%`,
                  }}
                />
              </div>

              {utilization > 100 && (
                <p className="mb-0 mt-2 text-xs text-red-600">
                  Reported guest count exceeds seating capacity.
                </p>
              )}
            </div>
          )}
        </section>

        {/* Actual backend service information */}
        <section className="rounded-xl border border-solid border-neutral-200 p-4">
          <h3 className="m-0 text-sm font-semibold text-heading">
            Service information
          </h3>

          <div className="mt-4 space-y-3">
            <InfoRow
              label="Assigned waiter"
              value={
                table.waiter === undefined
                  ? "Unavailable"
                  : table.waiter ?? "Unassigned"
              }
            />

            <InfoRow
              label="Waiter arrival"
              value={
                table.waiterArrivedAt === undefined
                  ? "Unavailable"
                  : table.waiterArrivedAt === null
                    ? "Not recorded"
                    : formatTimestamp(table.waiterArrivedAt)
              }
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
        </section>

        {/* Assignment permission comes from the parent */}
        {onAssign && occupied && (
          <section className="rounded-xl border border-solid border-neutral-200 p-4">
            <h3 className="m-0 text-sm font-semibold text-heading">
              Assign waiter
            </h3>

            <label
              htmlFor="table-waiter"
              className="mb-2 mt-4 block text-xs font-medium text-neutral-600"
            >
              Select waiter
            </label>

            <select
              id="table-waiter"
              value={selectedWaiter}
              disabled={actionsDisabled || waitersLoading}
              onChange={(event) => {
                setSelectedWaiter(event.target.value);
              }}
              className="
                w-full rounded-xl border border-solid
                border-neutral-200 bg-white px-3 py-3
                text-sm text-heading
                focus:border-orange-500 focus:outline-none
                disabled:opacity-50
              "
            >
              <option value="">
                {waitersLoading
                  ? "Loading waiters..."
                  : "Select a waiter"}
              </option>

              {assignedWaiter &&
                !waiters.some(
                  (waiter) => waiter.username === assignedWaiter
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
              <p className="text-xs text-neutral-500">
                No waiter records available.
              </p>
            )}

            <div className="mt-3">
              <Button
                fullWidth
                disabled={!canAssign}
                loading={pendingAction === "assign"}
                loadingText="Assigning..."
                onClick={() => {
                  if (canAssign) {
                    onAssign(table.id, selectedWaiter);
                  }
                }}
              >
                Assign waiter
              </Button>
            </div>
          </section>
        )}

        {/* Service actions */}
        {(onArrived || onServed || onCleaned || busy) && (
          <section className="rounded-xl border border-solid border-neutral-200 p-4">
            <h3 className="m-0 text-sm font-semibold text-heading">
              Service actions
            </h3>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(onArrived || pendingAction === "arrived") && (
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

              {(onServed || pendingAction === "served") && (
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

              {(onCleaned || pendingAction === "cleaned") && (
                <Button
                  variant="primary"
                  disabled={!canClean}
                  loading={pendingAction === "cleaned"}
                  loadingText="Updating..."
                  onClick={() => {
                    // The parent handles cleaning confirmation.
                    if (canClean) {
                      onCleaned?.(table.id);
                    }
                  }}
                >
                  Mark as cleaned
                </Button>
              )}
            </div>

            {busy && (
              <p
                role="status"
                className="mb-0 mt-3 text-xs text-neutral-500"
              >
                Waiting for the backend operation to complete...
              </p>
            )}
          </section>
        )}

        {/* Reported confidence is not model accuracy */}
        <section className="rounded-xl bg-neutral-50 p-4">
          <h3 className="m-0 text-sm font-semibold text-heading">
            Detection information
          </h3>

          <div className="mt-3 space-y-3">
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

          <p className="mb-0 mt-3 text-xs leading-relaxed text-neutral-500">
            Event confidence is reported by the backend.
            It does not represent overall model accuracy.
          </p>
        </section>

        {/* Display only supplied activity records */}
        {(history !== undefined || historyLoading) && (
          <section className="rounded-xl border border-solid border-neutral-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 text-sm font-semibold text-heading">
                Received activity
              </h3>

              <Badge variant="default">
                {sortedHistory.length}
              </Badge>
            </div>

            {historyLoading ? (
              <p className="text-sm text-neutral-500">
                Loading activity...
              </p>
            ) : sortedHistory.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No activity records supplied.
              </p>
            ) : (
              <div className="mt-4 max-h-64 space-y-3 overflow-y-auto">
                {sortedHistory.map((event) => (
                  <article
                    key={event.id}
                    className="flex items-start gap-3"
                  >
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-orange-400" />

                    <div className="min-w-0 flex-1">
                      <p className="m-0 text-sm font-medium text-heading">
                        {event.title}
                      </p>

                      {event.description && (
                        <p className="mb-0 mt-1 break-words text-xs text-neutral-500">
                          {event.description}
                        </p>
                      )}

                      <p className="mb-0 mt-1 text-xs text-neutral-400">
                        {formatTimestamp(event.timestamp)}
                        {event.actor ? ` · ${event.actor}` : ""}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </Modal>
  );
}

interface DetailStatProps {
  label: string;
  value: string | number;
}

function DetailStat({ label, value }: DetailStatProps) {
  return (
    <div className="rounded-xl bg-white p-3">
      <p className="m-0 text-xs text-neutral-500">
        {label}
      </p>

      <p className="mb-0 mt-2 break-words text-sm font-semibold text-heading">
        {value}
      </p>
    </div>
  );
}

function InfoRow({ label, value }: DetailStatProps) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-neutral-500">
        {label}
      </span>

      <span className="min-w-0 break-words text-right font-medium text-heading">
        {value}
      </span>
    </div>
  );
}

function formatBoolean(value?: boolean): string {
  if (value === undefined) return "Unavailable";

  return value ? "Yes" : "No";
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
  const remainingSeconds = total % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${remainingSeconds}s`;
}

function formatTimestamp(value?: string | null): string {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleString();
}

function formatConfidence(value?: number): string {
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

export default TableDetails;