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


// Load the 3D engine only when required.

const RestaurantScene = lazy(
  () => import("../../components/three/RestaurantScene")
);

type ViewMode = "3d" | "2d";

interface Feedback {
  type: "success" | "error";
  message: string;
}

interface SceneBoundaryProps {
  children: ReactNode;
  onFallback: () => void;
}


// Handle 3D rendering failures without crashing the page.

class SceneBoundary extends Component<
  SceneBoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-4 bg-neutral-50 p-6 text-center">
        <h3 className="text-lg font-semibold text-neutral-900">
          3D visualization unavailable
        </h3>

        <p className="max-w-md text-sm leading-relaxed text-neutral-500">
          Your browser could not initialize the 3D scene.
          You can continue monitoring the restaurant using
          the 2D floor plan.
        </p>

        <Button onClick={this.props.onFallback}>
          Switch to 2D
        </Button>
      </div>
    );
  }
}


function SceneLoading() {
  return (
    <div
      role="status"
      className="flex min-h-[460px] flex-col items-center justify-center gap-4 bg-neutral-50"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-100 border-t-orange-500" />

      <p className="text-sm font-medium text-neutral-600">
        Loading restaurant visualization...
      </p>
    </div>
  );
}


function formatTimestamp(value?: string | null) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}


interface SpatialStatProps {
  label: string;
  value: string | number;
  color?: string;
}

function SpatialStat({
  label,
  value,
  color = "text-neutral-900",
}: SpatialStatProps) {
  return (
    <article className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-neutral-500">
        {label}
      </p>

      <p className={`mt-3 text-3xl font-bold ${color}`}>
        {value}
      </p>
    </article>
  );
}


function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="text-neutral-500">
        {label}
      </span>

      <span className="min-w-0 break-words text-right font-medium text-neutral-900">
        {value}
      </span>
    </div>
  );
}


function Panel({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-neutral-900">
          {title}
        </h2>

        {action}
      </div>

      {children}
    </section>
  );
}


function StatusBadge({
  state,
}: {
  state: RestaurantTable["state"];
}) {
  const color = STATE_COLOR[state];

  return (
    <span
      className="inline-flex rounded-full px-3 py-1.5 text-xs font-semibold"
      style={{
        color,
        backgroundColor: `${color}18`,
      }}
    >
      {STATE_LABEL[state]}
    </span>
  );
}


const viewOptions: {
  value: ViewMode;
  label: string;
}[] = [
  { value: "3d", label: "3D View" },
  { value: "2d", label: "2D View" },
];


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

  const [actionRunning, setActionRunning] =
    useState(false);

  const actionLock = useRef(false);

  const busy =
    actionRunning || pendingAction !== null;

  const actionsEnabled =
    ready && connected && canPerformActions && !busy;


  // Statistics from actual backend records.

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

  const mappingIssues =
    mapping.missingLayoutTableIds.length +
    mapping.missingLiveTableIds.length +
    mapping.duplicateLiveTableIds.length +
    mapping.duplicateLayoutTableIds.length +
    mapping.invalidLayoutTableIds.length;

  const stats: SpatialStatProps[] = [
    {
      label: "Mapped tables",
      value: ready ? floorTables.length : "—",
    },
    {
      label: "Occupied",
      value: ready ? occupiedTables.length : "—",
      color: "text-blue-600",
    },
    {
      label: "Available",
      value: ready ? availableTables.length : "—",
      color: "text-green-600",
    },
    {
      label: "Guests",
      value: ready ? totalGuests : "—",
    },
    {
      label: "Occupancy",
      value:
        occupancyRate === null
          ? "—"
          : `${occupancyRate}%`,
      color: "text-orange-600",
    },
    {
      label: "Seat utilization",
      value:
        seatUtilization === null
          ? "—"
          : `${seatUtilization}%`,
      color: "text-purple-600",
    },
  ];


  // Table selection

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

  function showError(message: string) {
    setFeedback({
      type: "error",
      message,
    });
  }


  // All service operations use the shared table hook.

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

      setDetailsOpen(false);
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
            Restaurant visualization
          </p>

          <h1 className="mt-1 text-3xl font-bold text-neutral-900">
            Spatial Intelligence
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Explore restaurant occupancy through interactive
            2D and 3D floor plans.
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
            loading={refreshing}
            disabled={busy}
            onClick={() => void refresh()}
          >
            Refresh
          </Button>
        </div>
      </header>


      {/* Connection and operation feedback */}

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
          Live connection is unavailable. Displayed data
          may be outdated. Service actions are temporarily
          disabled.
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700"
        >
          Restaurant layout contains {mappingIssues} mapping
          issues. Only valid mapped tables are displayed
          in the visualization.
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
        aria-label="Spatial statistics"
        className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6"
      >
        {stats.map((stat) => (
          <SpatialStat
            key={stat.label}
            {...stat}
          />
        ))}
      </section>


      {/* Visualization workspace */}

      <section className="grid min-w-0 grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-neutral-900">
                Interactive Restaurant
              </h2>

              <p className="mt-1 text-sm text-neutral-500">
                Select a table to inspect its current status.
              </p>
            </div>

            <div
              role="group"
              aria-label="Visualization mode"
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


          {/* Actual restaurant layout */}

          {!layout ? (
            <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-neutral-200 bg-white p-6">
              <p className="text-sm text-neutral-500">
                {loading
                  ? "Loading restaurant layout..."
                  : "Restaurant layout unavailable."}
              </p>
            </div>
          ) : view === "3d" ? (
            <div className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <SceneBoundary
                onFallback={() => setView("2d")}
              >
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

          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <h3 className="mb-3 text-xs font-semibold text-neutral-700">
              Table status
            </h3>

            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {Object.entries(STATE_LABEL).map(
                ([state, label]) => (
                  <div
                    key={state}
                    className="flex items-center gap-2 text-xs text-neutral-600"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor:
                          STATE_COLOR[
                            state as keyof typeof STATE_COLOR
                          ],
                      }}
                    />

                    {label}
                  </div>
                )
              )}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-neutral-500">
            Table positions and entrance coordinates are
            provided by the backend. Furniture and decorative
            geometry are illustrative and do not represent
            camera-detected objects.
          </p>
        </div>


        {/* Selected table information */}

        <aside className="min-w-0 space-y-4">
          <Panel
            title="Selected Table"
            action={
              selectedTable && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={clearSelectedTable}
                  className="text-xs font-semibold text-brand-600 disabled:opacity-50"
                >
                  Clear
                </button>
              )
            }
          >
            {!selectedTable ? (
              <div className="rounded-xl bg-neutral-50 px-4 py-8 text-center">
                <p className="text-sm font-semibold text-neutral-700">
                  No table selected
                </p>

                <p className="mt-2 text-xs leading-relaxed text-neutral-500">
                  Select a table from the restaurant scene
                  to view its service information.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-neutral-50 p-4">
                  <h3 className="text-2xl font-bold text-neutral-900">
                    {selectedTable.name ?? selectedTable.id}
                  </h3>

                  <div className="mt-3">
                    <StatusBadge
                      state={selectedTable.state}
                    />
                  </div>
                </div>

                <InfoRow
                  label="Guests"
                  value={selectedTable.guestCount}
                />

                <InfoRow
                  label="Capacity"
                  value={
                    selectedTable.capacity ??
                    "Unavailable"
                  }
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
                  onClick={() =>
                    openTableDetails(selectedTable)
                  }
                >
                  View table details
                </Button>
              </div>
            )}
          </Panel>


          {/* Service and cleaning requirements */}

          <Panel
            title="Needs Attention"
            action={
              <span className="rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-600">
                {ready ? attentionTables.length : "—"}
              </span>
            }
          >
            {!ready || attentionTables.length === 0 ? (
              <p className="rounded-xl bg-neutral-50 p-4 text-sm text-neutral-500">
                {ready
                  ? "No tables currently require attention."
                  : "Waiting for table information."}
              </p>
            ) : (
              <div className="max-h-[320px] space-y-2 overflow-y-auto">
                {attentionTables.map((table) => (
                  <button
                    key={table.id}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      openTableDetails(table)
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3 text-left transition hover:border-brand-300 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900">
                        {table.name ?? table.id}
                      </p>

                      <p className="mt-1 text-xs text-neutral-500">
                        {STATE_LABEL[table.state]}
                      </p>

                      <p className="mt-1 truncate text-xs text-neutral-500">
                        {table.waiter
                          ? `Waiter: ${table.waiter}`
                          : "Unassigned"}
                      </p>
                    </div>

                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          STATE_COLOR[table.state],
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </Panel>


          {/* Backend layout diagnostics */}

          <Panel title="Layout Information">
            <div className="space-y-4">
              <InfoRow
                label="Layout dimensions"
                value={
                  layout
                    ? `${layout.width} × ${layout.height}`
                    : "Unavailable"
                }
              />

              <InfoRow
                label="Layout capacity"
                value={
                  layout
                    ? totalCapacity
                    : "Unavailable"
                }
              />

              <InfoRow
                label="Mapped tables"
                value={
                  ready
                    ? floorTables.length
                    : "—"
                }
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

              {ready && !mappingComplete && (
                <InfoRow
                  label="Mapping issues"
                  value={mappingIssues}
                />
              )}

              <InfoRow
                label="Last table update"
                value={formatTimestamp(lastTableUpdateAt)}
              />
            </div>
          </Panel>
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
        TableSense — Spatial Intelligence
      </footer>
    </main>
  );
}

export default SpatialView;