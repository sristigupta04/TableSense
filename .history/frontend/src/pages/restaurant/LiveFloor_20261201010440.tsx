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

  const [actionRunning, setActionRunning] = useState(false);
  const actionLock = useRef(false);

  const busy = actionRunning || pendingAction !== null;

  const actionsEnabled =
    ready && connected && canPerformActions && !busy;

  // Calculate statistics directly from received table data.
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
      ? Math.round((totalGuests / totalCapacity) * 100)
      : null;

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

  // Keep all service operations inside the shared hook.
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
      setFeedback({
        type: "error",
        message: "Table information is unavailable.",
      });
      return;
    }

    const rawState = table.rawState ?? table.state;

    const occupied =
      rawState === "OCCUPIED" ||
      rawState === "SERVICE_DUE" ||
      rawState === "EATING";

    if (action !== "cleaned" && !occupied) {
      setFeedback({
        type: "error",
        message: "This table does not have an active visit.",
      });
      return;
    }

    if (action === "assign") {
      const validWaiter = waiters.some(
        (waiter) => waiter.username === waiterUsername
      );

      if (!canManageTables || !waiterUsername || !validWaiter) {
        setFeedback({
          type: "error",
          message: "Select a valid waiter before assigning.",
        });
        return;
      }
    }

    if (action === "arrived" && table.waiterArrivedAt) {
      return;
    }

    if (action === "served" && table.served) {
      return;
    }

    if (
      action === "cleaned" &&
      table.state !== "NEEDS_CLEARING"
    ) {
      setFeedback({
        type: "error",
        message: "This table no longer requires cleaning.",
      });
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
        setFeedback({
          type: "error",
          message: result.error,
        });
        return;
      }

      const messages: Record<TableAction, string> = {
        assign: `Waiter assigned to ${tableId}.`,
        arrived: `Waiter arrival recorded for ${tableId}.`,
        served: `${tableId} marked as served.`,
        cleaned: `${tableId} marked as cleaned.`,
      };

      setFeedback({
        type: "success",
        message: messages[action],
      });
    } catch (error) {
      setFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Unable to complete the operation.",
      });
    } finally {
      actionLock.current = false;
      setActionRunning(false);
    }
  }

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
    if (!cleaningTableId || busy) return;

    const tableId = cleaningTableId;

    setCleaningTableId(null);

    await handleAction(tableId, "cleaned");
  }

  const selectedPendingAction =
    pendingAction?.tableId === selectedTableId
      ? pendingAction.action
      : null;

  const detailError =
    feedback?.type === "error"
      ? feedback.message
      : actionError ?? waitersError;

  return (
    <main className="min-w-0 space-y-6">
      {/* Page header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 mt-0 text-xs font-semibold uppercase tracking-wider text-orange-600">
            Restaurant Operations
          </p>

          <h1 className="m-0 text-2xl font-bold text-heading sm:text-3xl">
            Live Floor
          </h1>

          <p className="mb-0 mt-2 text-sm text-neutral-500">
            Monitor restaurant occupancy, table status and waiter service.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            className={`
              inline-flex items-center gap-2 rounded-full
              px-3 py-2 text-xs font-medium
              ${
                connected
                  ? "bg-green-50 text-green-700"
                  : "bg-amber-50 text-amber-700"
              }
            `}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? "bg-green-500" : "bg-amber-500"
              }`}
            />

            {connected ? "Live connected" : "Disconnected"}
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

      {/* Connection and backend errors */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-solid border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!connected && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700"
        >
          Live connection unavailable. Received data may be outdated.
          Service operations are temporarily disabled.
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700"
        >
          Some table records could not be matched to the restaurant
          layout. Occupancy percentages are unavailable until mapping
          is complete.
        </div>
      )}

      {/* Operation feedback */}
      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`
            flex items-center justify-between gap-3
            rounded-xl p-4 text-sm
            ${
              feedback.type === "success"
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
            }
          `}
        >
          <span>{feedback.message}</span>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
            className="cursor-pointer border-0 bg-transparent text-xl text-current"
          >
            ×
          </button>
        </div>
      )}

      {/* Live restaurant statistics */}
      <section
        aria-label="Restaurant statistics"
        className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6"
      >
        <FloorStat
          label="Total tables"
          value={ready ? tables.length : "—"}
          description="Received table records"
        />

        <FloorStat
          label="Occupied"
          value={ready ? occupiedTables.length : "—"}
          description="Active table occupancy"
          color="text-blue-600"
        />

        <FloorStat
          label="Available"
          value={ready ? availableTables.length : "—"}
          description="Free and ready tables"
          color="text-green-600"
        />

        <FloorStat
          label="Needs attention"
          value={ready ? attentionTables.length : "—"}
          description="Service and cleaning"
          color="text-orange-600"
        />

        <FloorStat
          label="Guests"
          value={ready ? totalGuests : "—"}
          description="Reported guest count"
        />

        <FloorStat
          label="Waiting queue"
          value={ready ? queueCount : "—"}
          description="Backend-reported queue"
          color="text-purple-600"
        />
      </section>

      {/* Occupancy and seating utilization */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <UtilizationCard
          label="Table occupancy"
          value={occupancyRate}
          description={`${occupiedTables.length} of ${tables.length} received tables occupied`}
          color="#f97316"
        />

        <UtilizationCard
          label="Seating utilization"
          value={seatUtilization}
          description={`${totalGuests} guests / ${totalCapacity} mapped seats`}
          color="#2563eb"
        />
      </section>

      {/* Floor and grid view switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-semibold text-heading">
            Restaurant Workspace
          </h2>

          <p className="mb-0 mt-1 text-xs text-neutral-500">
            Select a table to view its current service information.
          </p>
        </div>

        <div
          role="group"
          aria-label="Restaurant view"
          className="flex rounded-xl border border-solid border-neutral-200 bg-white p-1"
        >
          <ViewButton
            active={view === "floor"}
            onClick={() => setView("floor")}
          >
            Floor plan
          </ViewButton>

          <ViewButton
            active={view === "grid"}
            onClick={() => setView("grid")}
          >
            Table grid
          </ViewButton>
        </div>
      </div>

      {/* Actual backend layout */}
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
          onArrived={
            actionsEnabled
              ? (tableId) => void handleAction(tableId, "arrived")
              : undefined
          }
          onServed={
            actionsEnabled
              ? (tableId) => void handleAction(tableId, "served")
              : undefined
          }
          onCleaned={
            actionsEnabled
              ? requestCleaning
              : undefined
          }
        />
      )}

      {/* Tables requiring immediate attention */}
      <section className="rounded-2xl border border-solid border-neutral-200 bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-semibold text-heading">
              Tables Requiring Attention
            </h2>

            <p className="mb-0 mt-1 text-xs text-neutral-500">
              Current service and cleaning requirements
            </p>
          </div>

          <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600">
            {attentionTables.length}
          </span>
        </div>

        {attentionTables.length === 0 ? (
          <p className="mb-0 mt-5 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-500">
            {ready
              ? "No received tables currently require attention."
              : "Waiting for table information."}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {attentionTables.map((table) => {
              const needsCleaning =
                table.state === "NEEDS_CLEARING";

              return (
                <button
                  key={table.id}
                  type="button"
                  disabled={busy}
                  onClick={() => openTable(table)}
                  className="
                    flex w-full cursor-pointer items-center
                    justify-between gap-3 rounded-xl
                    border border-solid border-neutral-200
                    bg-white p-3 text-left
                    hover:border-orange-300 hover:bg-orange-50
                    disabled:opacity-50
                  "
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        needsCleaning
                          ? "bg-amber-500"
                          : "bg-red-500"
                      }`}
                    />

                    <div className="min-w-0">
                      <p className="m-0 text-sm font-semibold text-heading">
                        {table.id}
                      </p>

                      <p className="mb-0 mt-1 text-xs text-neutral-500">
                        {needsCleaning
                          ? "Cleaning required"
                          : "Service required"}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-medium text-orange-600">
                    View details
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Table details and service operations */}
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
        onAssign={
          actionsEnabled && canManageTables
            ? (tableId, username) =>
                void handleAction(tableId, "assign", username)
            : undefined
        }
        onArrived={
          actionsEnabled
            ? (tableId) => void handleAction(tableId, "arrived")
            : undefined
        }
        onServed={
          actionsEnabled
            ? (tableId) => void handleAction(tableId, "served")
            : undefined
        }
        onCleaned={
          actionsEnabled
            ? requestCleaning
            : undefined
        }
      />

      {/* Confirm before changing a table to cleaned */}
      <ConfirmDialog
        open={cleaningTableId !== null}
        title="Confirm table cleaning"
        message={`Confirm that ${cleaningTableId ?? "this table"} has been cleaned and is ready for the next guests.`}
        confirmText="Confirm cleaning"
        cancelText="Cancel"
        onConfirm={() => void confirmCleaning()}
        onCancel={() => setCleaningTableId(null)}
      />
    </main>
  );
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
  color = "text-heading",
}: FloorStatProps) {
  return (
    <article
      className="
        min-w-0 rounded-2xl border border-solid
        border-neutral-200 bg-white p-4 shadow-sm
      "
    >
      <p className="m-0 text-xs font-medium text-neutral-500">
        {label}
      </p>

      <p className={`mb-0 mt-3 text-3xl font-bold ${color}`}>
        {value}
      </p>

      <p className="mb-0 mt-2 text-[11px] leading-relaxed text-neutral-400">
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
  return (
    <article className="rounded-2xl border border-solid border-neutral-200 bg-white p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-sm font-medium text-neutral-600">
          {label}
        </h3>

        <span className="text-xl font-bold text-heading">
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
        className="mt-4 h-2 overflow-hidden rounded-full bg-neutral-100"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.max(0, Math.min(100, value ?? 0))}%`,
            backgroundColor:
              value !== null && value > 100
                ? "#ef4444"
                : color,
          }}
        />
      </div>

      <p className="mb-0 mt-3 text-xs text-neutral-500">
        {value === null ? "Awaiting complete data" : description}
      </p>
    </article>
  );
}

interface ViewButtonProps {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}

function ViewButton({
  active,
  children,
  onClick,
}: ViewButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`
        cursor-pointer rounded-lg border-0
        px-4 py-2 text-xs font-medium
        transition-colors
        ${
          active
            ? "bg-orange-500 text-white"
            : "bg-transparent text-neutral-600 hover:bg-neutral-100"
        }
      `}
    >
      {children}
    </button>
  );
}

export default LiveFloor;