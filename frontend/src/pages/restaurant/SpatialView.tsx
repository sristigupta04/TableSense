import {
  Component,
  lazy,
  Suspense,
  useRef,
  useState,
} from "react";

import type { ReactNode } from "react";

import { useTables } from "../../hooks/useTables";

import FloorPlan2D from "../../components/restaurant/FloorPlan2D";
import TableDetails from "../../components/restaurant/TableDetails";

import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";

import { STATE_COLOR, STATE_LABEL } from "../../types";

import type {
  RestaurantTable,
  TableAction,
} from "../../types/table.types";


// Load the 3D engine only when needed.

const RestaurantScene = lazy(
  () => import("../../components/three/RestaurantScene")
);

type ViewMode = "3d" | "2d";

interface Feedback {
  type: "success" | "error";
  message: string;
}


// Prevent rendering failures from crashing the dashboard.

interface SceneBoundaryProps {
  children: ReactNode;
  onFallback: () => void;
}

class SceneBoundary extends Component<
  SceneBoundaryProps,
  { failed: boolean }
> {
  state = {
    failed: false,
  };

  static getDerivedStateFromError() {
    return {
      failed: true,
    };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 p-6 text-center">
          <h3 className="m-0 text-lg font-semibold text-heading">
            3D visualization unavailable
          </h3>

          <p className="m-0 max-w-sm text-sm text-neutral-500">
            Your browser could not initialize the restaurant scene.
            You can continue monitoring tables using the 2D floor plan.
          </p>

          <Button onClick={this.props.onFallback}>
            Switch to 2D
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}


export function SpatialView() {
  const {
    tables,
    floorTables,
    layout,
    mapping,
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
    lastTableUpdateAt,
    refresh,
    reconnect,
  } = useTables({
    loadWaiters: true,
  });

  const [view, setView] = useState<ViewMode>("3d");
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


  // Statistics calculated from actual backend records.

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

  const mappingIssues =
    mapping.missingLayoutTableIds.length +
    mapping.missingLiveTableIds.length +
    mapping.duplicateLiveTableIds.length +
    mapping.duplicateLayoutTableIds.length +
    mapping.invalidLayoutTableIds.length;


  function handleTableSelect(table: RestaurantTable) {
    if (busy) return;

    selectTable(table);
    setFeedback(null);
  }

  function openTableDetails(table: RestaurantTable) {
    if (busy) return;

    selectTable(table);
    setDetailsOpen(true);
    setFeedback(null);
  }

  function closeTableDetails() {
    if (busy) return;

    setDetailsOpen(false);
  }

  function clearSelectedTable() {
    if (busy) return;

    setDetailsOpen(false);
    clearSelection();
    setFeedback(null);
  }


  // Service operations use the existing backend through useTables.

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

      setDetailsOpen(false);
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
    pendingAction &&
    pendingAction.tableId === selectedTableId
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
            Restaurant Visualization
          </p>

          <h1 className="m-0 text-2xl font-bold text-heading sm:text-3xl">
            Spatial Intelligence
          </h1>

          <p className="mb-0 mt-2 text-sm text-neutral-500">
            Explore live restaurant occupancy through interactive
            2D and 3D floor plans.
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
            loading={refreshing}
            disabled={busy}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
        </div>
      </header>


      {/* Connection and mapping feedback */}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!connected && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700"
        >
          Live connection unavailable. Displaying received data.
          Service actions are temporarily disabled.
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700"
        >
          Restaurant layout contains {mappingIssues} mapping issues.
          Only valid mapped tables are displayed in the visualization.
        </div>
      )}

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


      {/* Live statistics */}

      <section
        aria-label="Spatial statistics"
        className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6"
      >
        <SpatialStat
          label="Mapped tables"
          value={ready ? floorTables.length : "—"}
        />

        <SpatialStat
          label="Occupied"
          value={ready ? occupiedTables.length : "—"}
          color="text-blue-600"
        />

        <SpatialStat
          label="Available"
          value={ready ? availableTables.length : "—"}
          color="text-green-600"
        />

        <SpatialStat
          label="Guests"
          value={ready ? totalGuests : "—"}
        />

        <SpatialStat
          label="Occupancy"
          value={
            occupancyRate === null
              ? "—"
              : `${occupancyRate}%`
          }
          color="text-orange-600"
        />

        <SpatialStat
          label="Seat utilization"
          value={
            seatUtilization === null
              ? "—"
              : `${seatUtilization}%`
          }
          color="text-purple-600"
        />
      </section>


      {/* Visualization workspace */}

      <section className="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">

        <div className="min-w-0 space-y-4">

          {/* Visualization mode controls */}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="m-0 text-lg font-semibold text-heading">
                Interactive Restaurant
              </h2>

              <p className="mb-0 mt-1 text-xs text-neutral-500">
                Select a table to inspect its current status.
              </p>
            </div>

            <div
              role="group"
              aria-label="Visualization mode"
              className="flex rounded-xl border border-solid border-neutral-200 bg-white p-1"
            >
              <ViewButton
                active={view === "3d"}
                onClick={() => setView("3d")}
              >
                3D View
              </ViewButton>

              <ViewButton
                active={view === "2d"}
                onClick={() => setView("2d")}
              >
                2D View
              </ViewButton>
            </div>
          </div>


          {/* Actual backend layout coordinates */}

          {!layout ? (
            <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-solid border-neutral-200 bg-white p-6">
              <p className="text-sm text-neutral-500">
                {loading
                  ? "Loading restaurant layout..."
                  : "Restaurant layout unavailable."}
              </p>
            </div>
          ) : view === "3d" ? (
            <div className="min-w-0 overflow-hidden rounded-2xl border border-solid border-neutral-200 bg-white">

              <SceneBoundary onFallback={() => setView("2d")}>
                <Suspense fallback={<SceneLoading />}>

                  <RestaurantScene
                    tables={floorTables}
                    width={layout.width}
                    height={layout.height}
                    entrance={layout.door}
                    loading={loading}
                    connected={connected}
                    selectedTableId={selectedTableId}
                    onTableSelect={handleTableSelect}
                    onFallback={() => setView("2d")}
                    showLabels
                    showChairs
                    showShadows
                    showAIIndicators={false}
                    className="h-[460px] w-full sm:h-[560px] xl:h-[640px]"
                  />

                </Suspense>
              </SceneBoundary>

            </div>
          ) : (
            <FloorPlan2D
              tables={floorTables}
              width={layout.width}
              height={layout.height}
              entrance={layout.door}
              loading={loading}
              connected={connected}
              selectedTableId={selectedTableId}
              onTableSelect={handleTableSelect}
              showChairs
              showAIIndicators={false}
            />
          )}


          {/* Table status legend */}

          <div className="flex flex-wrap gap-x-5 gap-y-3 rounded-xl border border-solid border-neutral-200 bg-white p-4">
            {Object.entries(STATE_LABEL).map(([state, label]) => (
              <div
                key={state}
                className="flex items-center gap-2 text-xs text-neutral-600"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor:
                      STATE_COLOR[state as keyof typeof STATE_COLOR],
                  }}
                />

                {label}
              </div>
            ))}
          </div>

          <p className="m-0 text-xs leading-relaxed text-neutral-500">
            Table positions and entrance coordinates use the backend
            layout. Furniture and decorative geometry are illustrative
            and do not represent camera-detected objects.
          </p>
        </div>


        {/* Selected table and attention panel */}

        <aside className="min-w-0 space-y-4">

          <section className="rounded-2xl border border-solid border-neutral-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-base font-semibold text-heading">
                Selected Table
              </h2>

              {selectedTable && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={clearSelectedTable}
                  className="cursor-pointer border-0 bg-transparent text-xs font-medium text-orange-600 disabled:opacity-50"
                >
                  Clear
                </button>
              )}
            </div>

            {!selectedTable ? (
              <div className="py-8 text-center">
                <p className="m-0 text-sm font-medium text-neutral-600">
                  No table selected
                </p>

                <p className="mb-0 mt-2 text-xs leading-relaxed text-neutral-400">
                  Select a table from the restaurant visualization
                  to inspect occupancy and service information.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-neutral-50 p-4">
                  <h3 className="m-0 text-2xl font-bold text-heading">
                    {selectedTable.id}
                  </h3>

                  <span
                    className="mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold"
                    style={{
                      color: STATE_COLOR[selectedTable.state],
                      backgroundColor:
                        `${STATE_COLOR[selectedTable.state]}18`,
                    }}
                  >
                    {STATE_LABEL[selectedTable.state]}
                  </span>
                </div>

                <InfoRow
                  label="Guests"
                  value={selectedTable.guestCount}
                />

                <InfoRow
                  label="Capacity"
                  value={selectedTable.capacity ?? "Unavailable"}
                />

                <InfoRow
                  label="Assigned waiter"
                  value={
                    selectedTable.waiter === undefined
                      ? "Unavailable"
                      : selectedTable.waiter ?? "Unassigned"
                  }
                />

                <InfoRow
                  label="Dishes"
                  value={
                    selectedTable.dishesPresent === true
                      ? "Detected"
                      : selectedTable.dishesPresent === false
                        ? "Not detected"
                        : "Unavailable"
                  }
                />

                <InfoRow
                  label="Served"
                  value={
                    selectedTable.served === undefined
                      ? "Unavailable"
                      : selectedTable.served
                        ? "Yes"
                        : "No"
                  }
                />

                <Button
                  fullWidth
                  disabled={busy}
                  onClick={() => openTableDetails(selectedTable)}
                >
                  View table details
                </Button>
              </div>
            )}
          </section>


          {/* Tables requiring service or cleaning */}

          <section className="rounded-2xl border border-solid border-neutral-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-base font-semibold text-heading">
                Needs Attention
              </h2>

              <span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-600">
                {attentionTables.length}
              </span>
            </div>

            {attentionTables.length === 0 ? (
              <p className="mb-0 mt-4 text-sm text-neutral-500">
                {ready
                  ? "No received tables require attention."
                  : "Waiting for table information."}
              </p>
            ) : (
              <div className="mt-4 max-h-[320px] space-y-2 overflow-y-auto">
                {attentionTables.map((table) => (
                  <button
                    key={table.id}
                    type="button"
                    disabled={busy}
                    onClick={() => openTableDetails(table)}
                    className="
                      flex w-full cursor-pointer items-center
                      justify-between gap-3 rounded-xl
                      border border-solid border-neutral-200
                      bg-white p-3 text-left
                      hover:border-orange-300 hover:bg-orange-50
                      disabled:opacity-50
                    "
                  >
                    <div>
                      <p className="m-0 text-sm font-semibold text-heading">
                        {table.id}
                      </p>

                      <p className="mb-0 mt-1 text-xs text-neutral-500">
                        {STATE_LABEL[table.state]}
                      </p>
                    </div>

                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: STATE_COLOR[table.state],
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </section>


          {/* Actual layout diagnostics */}

          <section className="rounded-2xl border border-solid border-neutral-200 bg-white p-5">
            <h2 className="m-0 text-base font-semibold text-heading">
              Layout Information
            </h2>

            <div className="mt-4 space-y-3">
              <InfoRow
                label="Layout dimensions"
                value={
                  layout
                    ? `${layout.width} × ${layout.height}`
                    : "Unavailable"
                }
              />

              <InfoRow
                label="Mapped capacity"
                value={layout ? totalCapacity : "Unavailable"}
              />

              <InfoRow
                label="Mapped tables"
                value={floorTables.length}
              />

              <InfoRow
                label="Entrance"
                value={
                  layout
                    ? `${layout.door.x}, ${layout.door.y}`
                    : "Unavailable"
                }
              />

              <InfoRow
                label="Mapping status"
                value={
                  !ready
                    ? "Loading"
                    : mappingComplete
                      ? "Complete"
                      : "Incomplete"
                }
              />

              <InfoRow
                label="Last table update"
                value={formatTimestamp(lastTableUpdateAt)}
              />
            </div>
          </section>
        </aside>
      </section>


      {/* Shared table details */}

      <TableDetails
        open={
          detailsOpen &&
          Boolean(selectedTable) &&
          cleaningTableId === null
        }
        table={selectedTable}
        onClose={closeTableDetails}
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


      {/* Cleaning confirmation */}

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


interface SpatialStatProps {
  label: string;
  value: string | number;
  color?: string;
}

function SpatialStat({
  label,
  value,
  color = "text-heading",
}: SpatialStatProps) {
  return (
    <article className="min-w-0 rounded-2xl border border-solid border-neutral-200 bg-white p-4 shadow-sm">
      <p className="m-0 text-xs font-medium text-neutral-500">
        {label}
      </p>

      <p className={`mb-0 mt-3 text-3xl font-bold ${color}`}>
        {value}
      </p>
    </article>
  );
}


interface InfoRowProps {
  label: string;
  value: string | number;
}

function InfoRow({ label, value }: InfoRowProps) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="text-neutral-500">
        {label}
      </span>

      <span className="min-w-0 break-words text-right font-medium text-heading">
        {value}
      </span>
    </div>
  );
}


interface ViewButtonProps {
  active: boolean;
  children: ReactNode;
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


function SceneLoading() {
  return (
    <div
      role="status"
      className="flex min-h-[460px] flex-col items-center justify-center gap-4 bg-neutral-50"
    >
      <div
        className="
          h-10 w-10 animate-spin rounded-full
          border-4 border-solid border-orange-100
          border-t-orange-500
        "
      />

      <p className="m-0 text-sm font-medium text-neutral-600">
        Loading restaurant visualization...
      </p>
    </div>
  );
}


function formatTimestamp(value?: string | null): string {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleTimeString();
}


export default SpatialView;