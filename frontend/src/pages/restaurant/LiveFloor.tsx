import { useRef, useState } from "react";
import { useTables } from "../../hooks/useTables";

import FloorPlan2D from "../../components/restaurant/FloorPlan2D";
import TableGrid from "../../components/restaurant/TableGrid";
import TableDetails from "../../components/restaurant/TableDetails";

import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";

import type {
  RestaurantTable,
  TableAction,
} from "../../types/table.types";

type ViewMode = "floor" | "grid";

interface Feedback {
  type: "success" | "error";
  message: string;
}

interface FloorStatProps {
  label: string;
  value: number | string;
  description: string;
  color?: string;
}

function FloorStat({
  label,
  value,
  description,
  color = "text-neutral-900",
}: FloorStatProps) {
  return (
    <article className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-neutral-500">
        {label}
      </p>

      <p className={`mt-3 text-3xl font-bold ${color}`}>
        {value}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-neutral-500">
        {description}
      </p>
    </article>
  );
}

interface UtilizationCardProps {
  label: string;
  value: number | null;
  description: string;
  color: string;
}

function UtilizationCard({
  label,
  value,
  description,
  color,
}: UtilizationCardProps) {
  const progress = Math.max(
    0,
    Math.min(100, value ?? 0)
  );

  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-neutral-600">
          {label}
        </h3>

        <span className="text-xl font-bold text-neutral-900">
          {value === null ? "—" : `${value}%`}
        </span>
      </div>

      <div
        role={value !== null ? "meter" : undefined}
        aria-label={label}
        aria-valuemin={value !== null ? 0 : undefined}
        aria-valuemax={
          value !== null ? Math.max(100, value) : undefined
        }
        aria-valuenow={value ?? undefined}
        className="mt-4 h-2.5 overflow-hidden rounded-full bg-neutral-100"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${progress}%`,
            backgroundColor:
              value !== null && value > 100
                ? "#ef4444"
                : color,
          }}
        />
      </div>

      <p className="mt-3 text-xs text-neutral-500">
        {value === null
          ? "Awaiting complete restaurant data"
          : description}
      </p>
    </article>
  );
}

const viewOptions: {
  value: ViewMode;
  label: string;
}[] = [
  {
    value: "floor",
    label: "Floor plan",
  },
  {
    value: "grid",
    label: "Table grid",
  },
];

export function LiveFloor() {
  const {
    tables,
    floorTables,
    layout,
    mappingComplete,

    occupiedTables,
    availableTables,
    attentionTables,

    selectedTable,
    selectedTableId,
    selectTable,
    clearSelection,

    waiters,
    waitersLoading,
    waitersError,

    queueCount,
    connected,
    ready,
    loading,
    refreshing,
    error,

    actionError,
    pendingAction,
    canManageTables,
    canPerformActions,

    assignWaiter,
    markArrived,
    markServed,
    markCleaned,

    refresh,
    reconnect,
  } = useTables({
    loadWaiters: true,
  });

  const [view, setView] = useState<ViewMode>("floor");
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [cleaningTableId, setCleaningTableId] =
    useState<string | null>(null);

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  const [actionRunning, setActionRunning] =
    useState(false);

  const actionLock = useRef(false);

  const busy = actionRunning || pendingAction !== null;

  const actionsEnabled =
    ready && connected && canPerformActions && !busy;

  // Restaurant statistics

  const totalGuests = tables.reduce(
    (total, table) => total + table.guestCount,
    0
  );

  const totalCapacity =
    layout?.tables.reduce(
      (total, table) => total + table.seats,
      0
    ) ?? 0;

  const occupancyRate =
    ready && mappingComplete && tables.length > 0
      ? Math.round(
          (occupiedTables.length / tables.length) * 100
        )
      : null;

  const seatUtilization =
    ready && mappingComplete && totalCapacity > 0
      ? Math.round(
          (totalGuests / totalCapacity) * 100
        )
      : null;

  const stats: FloorStatProps[] = [
    {
      label: "Total tables",
      value: ready ? tables.length : "—",
      description: "Received table records",
    },
    {
      label: "Occupied",
      value: ready ? occupiedTables.length : "—",
      description: "Currently occupied tables",
      color: "text-blue-600",
    },
    {
      label: "Available",
      value: ready ? availableTables.length : "—",
      description: "Free and ready tables",
      color: "text-green-600",
    },
    {
      label: "Needs attention",
      value: ready ? attentionTables.length : "—",
      description: "Service and cleaning tasks",
      color: "text-orange-600",
    },
    {
      label: "Guests",
      value: ready ? totalGuests : "—",
      description: "Reported guest count",
    },
    {
      label: "Waiting queue",
      value: ready ? queueCount : "—",
      description: "Backend-reported queue",
      color: "text-purple-600",
    },
  ];

  // Table selection

  function openTable(table: RestaurantTable) {
    if (busy) return;

    selectTable(table);
    setDetailsOpen(true);
    setFeedback(null);
  }

  function closeDetails() {
    if (busy) return;

    setDetailsOpen(false);
    clearSelection();
  }

  function openTableById(tableId: string) {
    const table = tables.find(
      (item) => item.id === tableId
    );

    if (table) {
      openTable(table);
    }
  }

  function showError(message: string) {
    setFeedback({
      type: "error",
      message,
    });
  }

  // All service actions use the shared table hook.

  async function handleAction(
    tableId: string,
    action: TableAction,
    waiterUsername?: string
  ) {
    if (actionLock.current || !actionsEnabled) {
      return;
    }

    const table = tables.find(
      (item) => item.id === tableId
    );

    if (!table) {
      showError("Table information is unavailable.");
      return;
    }

    const rawState = table.rawState ?? table.state;

    const occupied =
      rawState === "OCCUPIED" ||
      rawState === "SERVICE_DUE" ||
      rawState === "EATING";

    const needsCleaning =
      table.state === "NEEDS_CLEARING";

    // Waiters can be assigned to service or cleaning tasks.

    if (action === "assign") {
      const validWaiter = waiters.some(
        (waiter) =>
          waiter.username === waiterUsername
      );

      if (!canManageTables) {
        showError("Only managers can assign waiters.");
        return;
      }

      if (!waiterUsername || !validWaiter) {
        showError("Select a valid waiter.");
        return;
      }

      if (!occupied && !needsCleaning) {
        showError(
          "This table does not require a waiter assignment."
        );
        return;
      }
    }

    if (
      (action === "arrived" || action === "served") &&
      !occupied
    ) {
      showError("This table has no active customer visit.");
      return;
    }

    if (
      action === "arrived" &&
      table.waiterArrivedAt
    ) {
      return;
    }

    if (action === "served" && table.served) {
      return;
    }

    if (action === "cleaned" && !needsCleaning) {
      showError("This table no longer requires cleaning.");
      return;
    }

    actionLock.current = true;
    setActionRunning(true);
    setFeedback(null);

    try {
      const result =
        action === "assign"
          ? await assignWaiter(tableId, waiterUsername!)
          : action === "arrived"
          ? await markArrived(tableId)
          : action === "served"
          ? await markServed(tableId)
          : await markCleaned(tableId);

      if (!result.ok) {
        showError(result.error);
        return;
      }

      const messages: Record<TableAction, string> = {
        assign: `Waiter assigned to ${tableId}.`,
        arrived: `Arrival recorded for ${tableId}.`,
        served: `${tableId} marked as served.`,
        cleaned: `${tableId} marked as cleaned.`,
      };

      setFeedback({
        type: "success",
        message: messages[action],
      });
    } catch (error) {
      showError(
        error instanceof Error
          ? error.message
          : "Unable to complete the table operation."
      );
    } finally {
      actionLock.current = false;
      setActionRunning(false);
    }
  }

  // Confirm cleaning before updating the table.

  function requestCleaning(tableId: string) {
    if (!actionsEnabled) return;

    const table = tables.find(
      (item) => item.id === tableId
    );

    if (table?.state === "NEEDS_CLEARING") {
      setCleaningTableId(tableId);
    }
  }

  async function confirmCleaning() {
    if (!cleaningTableId || !actionsEnabled) {
      return;
    }

    const tableId = cleaningTableId;

    setCleaningTableId(null);

    await handleAction(tableId, "cleaned");
  }

  const selectedPendingAction =
    pendingAction &&
    pendingAction.tableId === selectedTableId
      ? pendingAction.action
      : null;

  const detailError =
    feedback?.type === "error"
      ? feedback.message
      : actionError ?? waitersError;

  const onAssign =
    actionsEnabled && canManageTables
      ? (tableId: string, username: string) =>
          void handleAction(tableId, "assign", username)
      : undefined;

  const onArrived = actionsEnabled
    ? (tableId: string) =>
        void handleAction(tableId, "arrived")
    : undefined;

  const onServed = actionsEnabled
    ? (tableId: string) =>
        void handleAction(tableId, "served")
    : undefined;

  const onCleaned = actionsEnabled
    ? requestCleaning
    : undefined;

  return (
    <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-6">

      {/* Page header */}

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Restaurant operations
          </p>

          <h1 className="mt-1 text-3xl font-bold text-neutral-900">
            Live Floor
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Monitor table occupancy, restaurant activity
            and waiter service in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            role="status"
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ${
              connected
                ? "bg-green-50 text-green-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected
                  ? "bg-green-500"
                  : "bg-amber-500"
              }`}
            />

            {connected
              ? "Live connection"
              : "Disconnected"}
          </span>

          {!connected && (
            <Button
              variant="outline"
              onClick={reconnect}
            >
              Reconnect
            </Button>
          )}

          <Button
            variant="primary"
            loading={refreshing}
            disabled={busy}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
        </div>
      </header>

      {/* Connection and backend feedback */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!connected && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700"
        >
          Live connection is unavailable. Displayed data may
          be outdated. Table operations are temporarily
          disabled.
        </div>
      )}

      {ready && !mappingComplete && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
          Some table records could not be matched to the
          restaurant layout. Occupancy and seating utilization
          are unavailable until mapping is complete.
        </div>
      )}

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
            feedback.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{feedback.message}</span>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
            className="shrink-0 px-2 text-xl"
          >
            &times;
          </button>
        </div>
      )}

      {/* Restaurant statistics */}

      <section
        aria-label="Restaurant statistics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6"
      >
        {stats.map((stat) => (
          <FloorStat
            key={stat.label}
            {...stat}
          />
        ))}
      </section>

      {/* Restaurant utilization */}

      <section className="grid gap-4 sm:grid-cols-2">
        <UtilizationCard
          label="Table occupancy"
          value={occupancyRate}
          description={`${occupiedTables.length} of ${tables.length} tables occupied`}
          color="#f36b36"
        />

        <UtilizationCard
          label="Seating utilization"
          value={seatUtilization}
          description={`${totalGuests} guests across ${totalCapacity} mapped seats`}
          color="#2563eb"
        />
      </section>

      {/* Floor and grid navigation */}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-neutral-900">
              Restaurant Workspace
            </h2>

            <p className="mt-1 text-sm text-neutral-500">
              Select a table to view its service information
              and assigned waiter.
            </p>
          </div>

          <div
            role="group"
            aria-label="Restaurant view"
            className="flex rounded-xl border border-neutral-200 bg-white p-1"
          >
            {viewOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={view === option.value}
                onClick={() => setView(option.value)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  view === option.value
                    ? "bg-brand-500 text-white"
                    : "text-neutral-600 hover:bg-neutral-100"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Actual backend floor layout */}

        {view === "floor" ? (
          <FloorPlan2D
            tables={floorTables}
            width={layout?.width}
            height={layout?.height}
            entrance={layout?.door}
            loading={loading}
            connected={connected}
            selectedTableId={selectedTableId}
            onTableSelect={openTable}
            showChairs
            showAIIndicators={false}
          />
        ) : (
          <TableGrid
            tables={tables}
            loading={loading}
            connected={connected}
            selectedTableId={selectedTableId}
            pendingAction={pendingAction}
            onSelect={openTable}
            onAssign={
              actionsEnabled && canManageTables
                ? openTableById
                : undefined
            }
            onArrived={onArrived}
            onServed={onServed}
            onCleaned={onCleaned}
          />
        )}
      </section>

      {/* Service and cleaning requirements */}

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">
              Tables Requiring Attention
            </h2>

            <p className="mt-1 text-sm text-neutral-500">
              Current service and cleaning requirements.
            </p>
          </div>

          <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-600">
            {ready ? attentionTables.length : "—"}
          </span>
        </div>

        {!ready || attentionTables.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-5 py-10 text-center">
            <p className="text-sm font-medium text-neutral-700">
              {ready
                ? "No tables require attention"
                : "Waiting for restaurant data"}
            </p>

            <p className="mt-2 text-xs text-neutral-500">
              {ready
                ? "New service and cleaning tasks will appear here."
                : "Table information will appear once received."}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {attentionTables.map((table) => {
              const needsCleaning =
                table.state === "NEEDS_CLEARING";

              return (
                <button
                  key={table.id}
                  type="button"
                  disabled={busy}
                  onClick={() => openTable(table)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4 text-left transition hover:border-brand-300 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        needsCleaning
                          ? "bg-amber-50"
                          : "bg-red-50"
                      }`}
                    >
                      <span
                        className={`h-3 w-3 rounded-full ${
                          needsCleaning
                            ? "bg-amber-500"
                            : "bg-red-500"
                        }`}
                      />
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900">
                        {table.name ?? table.id}
                      </p>

                      <p className="mt-1 text-xs text-neutral-500">
                        {needsCleaning
                          ? "Cleaning required"
                          : "Service required"}
                      </p>

                      <p className="mt-1 text-xs text-neutral-500">
                        {table.waiter
                          ? `Assigned: ${table.waiter}`
                          : "No assigned waiter"}
                      </p>
                    </div>
                  </div>

                  <span className="shrink-0 text-xs font-semibold text-brand-600">
                    View details
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected table information */}

      <TableDetails
        open={
          detailsOpen &&
          Boolean(selectedTable) &&
          cleaningTableId === null
        }
        table={selectedTable}
        onClose={closeDetails}
        connected={connected}
        loading={loading}
        waiters={waiters}
        waitersLoading={waitersLoading}
        pendingAction={selectedPendingAction}
        actionError={detailError}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        onAssign={onAssign}
        onArrived={onArrived}
        onServed={onServed}
        onCleaned={onCleaned}
      />

      {/* Cleaning confirmation */}

      <ConfirmDialog
        open={cleaningTableId !== null}
        title="Confirm table cleaning"
        message={`Confirm that ${
          cleaningTableId ?? "this table"
        } has been cleaned and is ready for the next guests.`}
        confirmText="Confirm cleaning"
        cancelText="Cancel"
        onConfirm={() => void confirmCleaning()}
        onCancel={() => setCleaningTableId(null)}
      />

      <footer className="border-t border-neutral-200 py-4 text-center text-xs text-neutral-400">
        TableSense — Live Restaurant Monitoring
      </footer>
    </main>
  );
}

export default LiveFloor;