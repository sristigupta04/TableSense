import {
  Component,
  lazy,
  Suspense,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Link } from "react-router-dom";

import { useTables } from "../../hooks/useTables";
import { STATE_COLOR, STATE_LABEL } from "../../types";

import FloorPlan2D from "../../components/restaurant/FloorPlan2D";
import TableDetails from "../../components/restaurant/TableDetails";

import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";

import type {
  RestaurantTable,
  TableAction,
  TableState,
} from "../../types/table.types";


// Load the 3D renderer only when required.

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

const tableStates: TableState[] = [
  "FREE",
  "READY",
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
  "NEEDS_CLEARING",
];

const actionMessages: Record<TableAction, string> = {
  assign: "Waiter assigned successfully.",
  arrived: "Waiter arrival recorded.",
  served: "Table marked as served.",
  cleaned: "Table marked as cleaned.",
};

const controlClass =
  "!m-0 inline-flex items-center justify-center gap-2 !rounded-lg !border !border-solid !border-neutral-200 !bg-white !px-3 !py-2 text-xs font-medium !text-neutral-700 !shadow-none transition-colors hover:!bg-neutral-100 disabled:opacity-50";


// Keep the restaurant workspace available if 3D fails.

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

  componentDidCatch() {
    this.props.onFallback();
  }

  render() {
    if (!this.state.failed) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-[350px] flex-col items-center justify-center gap-4 bg-neutral-50 p-6 text-center">
        <h3 className="!m-0 text-lg font-semibold">
          3D visualization unavailable
        </h3>

        <p className="max-w-sm text-sm text-neutral-500">
          Continue monitoring the restaurant through
          the 2D floor plan.
        </p>

        <Button onClick={this.props.onFallback}>
          Switch to 2D
        </Button>
      </div>
    );
  }
}


// Formatting helpers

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

function formatTime(value?: string | null) {
  if (!value) return "Not received";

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


// Workspace icons

const icons = {
  cube: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="M3 8v9l9 5 9-5V8M12 13v9" />
    </>
  ),

  floor: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M10 9v12M15 3v6" />
    </>
  ),

  reset: (
    <>
      <path d="M3 12a9 9 0 1 1 3 7M3 4v8h8" />
    </>
  ),

  expand: (
    <path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5" />
  ),

  minimize: (
    <path d="M3 8h5V3M21 8h-5V3M8 21v-5H3M16 21v-5h5" />
  ),

  refresh: (
    <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
  ),

  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4 4" />
    </>
  ),

  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16h.01" />
    </>
  ),

  arrow: (
    <path d="M4 12h16m-6-6 6 6-6 6" />
  ),

  close: (
    <path d="m6 6 12 12M18 6 6 18" />
  ),

  check: (
    <path d="m5 12 4 4L19 6" />
  ),
};

type IconName = keyof typeof icons;

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {icons[name]}
    </svg>
  );
}


// Shared presentation components

function SceneLoading() {
  return (
    <div
      role="status"
      className="flex min-h-[400px] flex-col items-center justify-center gap-4 bg-neutral-50"
    >
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-orange-100 border-t-orange-500" />

      <p className="!m-0 text-sm font-medium text-neutral-500">
        Loading restaurant visualization...
      </p>
    </div>
  );
}

function Metric({
  label,
  value,
  color = "text-neutral-900",
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4">
      <p className="!m-0 text-xs font-medium text-neutral-500">
        {label}
      </p>

      <p className={`!mb-0 !mt-3 text-2xl font-bold ${color}`}>
        {value}
      </p>
    </article>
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
    <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="!m-0 text-sm font-semibold text-neutral-900">
          {title}
        </h2>

        {action}
      </div>

      {children}
    </section>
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
    <div className="flex items-start justify-between gap-3 py-2">
      <span className="text-xs text-neutral-500">
        {label}
      </span>

      <span className="min-w-0 break-words text-right text-xs font-semibold text-neutral-900">
        {value}
      </span>
    </div>
  );
}

function EmptyState({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">
      {children}
    </div>
  );
}

function StatusBadge({
  state,
}: {
  state: TableState;
}) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold"
      style={{
        color: STATE_COLOR[state],
        backgroundColor: `${STATE_COLOR[state]}15`,
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{
          backgroundColor: STATE_COLOR[state],
        }}
      />

      {STATE_LABEL[state]}
    </span>
  );
}

function ToggleOption({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="!m-0 !flex items-center gap-2 !rounded-lg !border-0 !bg-transparent !px-2 !py-1.5 text-xs !text-neutral-600 !shadow-none hover:!bg-neutral-100"
    >
      <span
        aria-hidden="true"
        className={`relative h-[18px] w-8 rounded-full transition-colors ${
          checked
            ? "bg-orange-500"
            : "bg-neutral-300"
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform ${
            checked
              ? "translate-x-[14px]"
              : "translate-x-0"
          }`}
        />
      </span>

      {label}
    </button>
  );
}


// Main spatial intelligence workspace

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
    cleaningTables,
    serviceDueTables,

    selectedTable,
    selectedTableId,
    selectTable,
    clearSelection,

    waiters,
    waitersLoading,
    waitersError,
    refreshWaiters,

    connected,
    ready,
    loading,
    refreshing,
    error,
    lastTableUpdateAt,

    actionError,
    pendingAction,
    canManageTables,
    canPerformActions,

    validateAction,
    performAction,
    clearActionError,

    refresh,
    reconnect,
  } = useTables({
    loadWaiters: true,
  });


  // Visualization preferences

  const [view, setView] =
    useState<ViewMode>("3d");

  const [showLabels, setShowLabels] =
    useState(true);

  const [showChairs, setShowChairs] =
    useState(true);

  const [showShadows, setShowShadows] =
    useState(true);

  const [expanded, setExpanded] =
    useState(false);

  const [sceneKey, setSceneKey] =
    useState(0);

  const [sceneWarning, setSceneWarning] =
    useState("");

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState<"ALL" | TableState>("ALL");


  // Table operations

  const [detailsOpen, setDetailsOpen] =
    useState(false);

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
    ready &&
    connected &&
    canPerformActions &&
    !loading &&
    !busy;


  // Statistics from actual restaurant records

  const metricsReady =
    ready && mappingComplete;

  const totalGuests = useMemo(
    () =>
      tables.reduce(
        (total, table) => total + table.guestCount,
        0
      ),
    [tables]
  );

  const totalCapacity =
    layout && mappingComplete
      ? layout.tables.reduce(
          (total, table) => total + table.seats,
          0
        )
      : null;

  const occupancyRate =
    metricsReady && tables.length > 0
      ? Math.round(
          (occupiedTables.length / tables.length) * 100
        )
      : null;

  const seatUtilization =
    metricsReady &&
    totalCapacity !== null &&
    totalCapacity > 0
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


  // Search and filter the table directory.

  const visibleTables = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tables.filter((table) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        table.state === statusFilter;

      const searchableText = [
        table.id,
        table.name,
        table.waiter,
        STATE_LABEL[table.state],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        matchesStatus &&
        searchableText.includes(query)
      );
    });
  }, [tables, search, statusFilter]);


  // Scene controls

  function changeView(nextView: ViewMode) {
    if (nextView === "3d") {
      setSceneWarning("");
      setSceneKey((previous) => previous + 1);
    }

    setView(nextView);
  }

  function resetScene() {
    setSceneKey((previous) => previous + 1);
  }

  function handleSceneFallback() {
    setView("2d");

    setSceneWarning(
      "3D rendering is unavailable. Switched to the 2D floor plan."
    );
  }


  // Table selection is shared between both views.

  function handleTableSelect(table: RestaurantTable) {
    if (busy) return;

    selectTable(table);
    clearActionError();
    setFeedback(null);
  }

  function openDetails(table: RestaurantTable) {
    if (busy) return;

    handleTableSelect(table);
    setDetailsOpen(true);
  }

  function closeDetails() {
    if (busy) return;

    setDetailsOpen(false);
  }

  function clearSelectedTable() {
    if (busy) return;

    clearSelection();
    clearActionError();

    setDetailsOpen(false);
    setFeedback(null);
  }


  // Delegate all table operations to the shared hook.

  function showError(message: string) {
    setFeedback({
      type: "error",
      message,
    });
  }

  async function handleAction(
    tableId: string,
    action: TableAction,
    waiterUsername?: string
  ) {
    if (
      actionLock.current ||
      !actionsEnabled
    ) {
      return;
    }

    const validationError = validateAction(
      tableId,
      action,
      waiterUsername
    );

    if (validationError) {
      showError(validationError);
      return;
    }

    actionLock.current = true;

    setActionRunning(true);
    setFeedback(null);
    clearActionError();

    try {
      const result = await performAction(
        tableId,
        action,
        waiterUsername
      );

      if (!result.ok) {
        showError(result.error);
        return;
      }

      setFeedback({
        type: "success",
        message: `${tableId}: ${actionMessages[action]}`,
      });

    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Unable to complete the table operation."
      );
    } finally {
      actionLock.current = false;
      setActionRunning(false);
    }
  }


  // Cleaning requires confirmation.

  function requestCleaning(tableId: string) {
    if (!actionsEnabled) return;

    const validationError = validateAction(
      tableId,
      "cleaned"
    );

    if (validationError) {
      showError(validationError);
      return;
    }

    setCleaningTableId(tableId);
  }

  async function confirmCleaning() {
    if (!cleaningTableId || busy) {
      return;
    }

    const tableId = cleaningTableId;

    setCleaningTableId(null);

    if (!actionsEnabled) {
      showError(
        "Table operations are currently unavailable. Please refresh and try again."
      );

      return;
    }

    await handleAction(
      tableId,
      "cleaned"
    );
  }


  // Shared modal callbacks

  const onAssign =
    actionsEnabled && canManageTables
      ? (tableId: string, username: string) =>
          void handleAction(
            tableId,
            "assign",
            username
          )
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
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0">

      {/* Workspace header */}

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <p className="!m-0 text-[11px] font-semibold uppercase tracking-wider text-orange-600">
            Restaurant Visualization
          </p>

          <h1 className="!mb-0 !mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Spatial Intelligence
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Explore and manage your restaurant through
            interactive spatial visualization.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <span
            role="status"
            className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${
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
              ? "Live updates"
              : "Disconnected"}
          </span>

          {!connected && (
            <button
              type="button"
              onClick={reconnect}
              className={controlClass}
            >
              Reconnect
            </button>
          )}

          <button
            type="button"
            disabled={refreshing || busy}
            onClick={() => void refresh()}
            className={controlClass}
          >
            <Icon
              name="refresh"
              className={`h-4 w-4 ${
                refreshing ? "animate-spin" : ""
              }`}
            />

            {refreshing
              ? "Refreshing..."
              : "Refresh"}
          </button>

          <Link
            to="/floor"
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2.5 text-xs font-semibold !text-white !no-underline hover:bg-orange-600"
          >
            <Icon
              name="floor"
              className="h-4 w-4"
            />

            Live Floor
          </Link>

        </div>
      </header>


      {/* Connection and operation feedback */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!connected && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          Live updates are unavailable. Received data may
          be outdated. Table operations are temporarily
          disabled.
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          {mappingIssues} layout mapping issues detected.
          Only valid mapped tables are displayed.
        </div>
      )}

      {sceneWarning && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          <span>{sceneWarning}</span>

          <button
            type="button"
            aria-label="Dismiss visualization warning"
            onClick={() => setSceneWarning("")}
            className="!m-0 !border-0 !bg-transparent !p-1 !text-current !shadow-none"
          >
            <Icon
              name="close"
              className="h-4 w-4"
            />
          </button>
        </div>
      )}

      {waitersError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-700"
        >
          <span>{waitersError}</span>

          <button
            type="button"
            disabled={waitersLoading || busy}
            onClick={() => void refreshWaiters()}
            className={controlClass}
          >
            Retry staff list
          </button>
        </div>
      )}

      {feedback && (
        <div
          role={
            feedback.type === "error"
              ? "alert"
              : "status"
          }
          className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-sm ${
            feedback.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <div className="flex items-center gap-2">
            <Icon
              name={
                feedback.type === "success"
                  ? "check"
                  : "alert"
              }
              className="h-4 w-4"
            />

            <span>{feedback.message}</span>
          </div>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
            className="!m-0 !border-0 !bg-transparent !p-1 !text-current !shadow-none"
          >
            <Icon
              name="close"
              className="h-4 w-4"
            />
          </button>
        </div>
      )}


      {/* Spatial statistics */}

      <section
        aria-label="Spatial statistics"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6"
      >
        <Metric
          label="Mapped tables"
          value={ready ? floorTables.length : "—"}
        />

        <Metric
          label="Occupied"
          value={
            metricsReady
              ? occupiedTables.length
              : "—"
          }
          color="text-blue-600"
        />

        <Metric
          label="Available"
          value={
            metricsReady
              ? availableTables.length
              : "—"
          }
          color="text-green-600"
        />

        <Metric
          label="Current guests"
          value={
            metricsReady ? totalGuests : "—"
          }
        />

        <Metric
          label="Occupancy"
          value={
            occupancyRate === null
              ? "—"
              : `${occupancyRate}%`
          }
          color="text-orange-600"
        />

        <Metric
          label="Seat utilization"
          value={
            seatUtilization === null
              ? "—"
              : `${seatUtilization}%`
          }
          color="text-purple-600"
        />
      </section>


      {/* Interactive visualization workspace */}

      <section
        className={`grid min-w-0 grid-cols-1 items-start gap-4 ${
          expanded
            ? ""
            : "2xl:grid-cols-[minmax(0,1fr)_300px]"
        }`}
      >

        <div className="min-w-0 space-y-4">

          <div className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200 bg-white">

            {/* Scene toolbar */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 p-3">

              <div
                role="group"
                aria-label="Visualization mode"
                className="flex gap-1 rounded-xl border border-neutral-200 p-1"
              >
                {([
                  {
                    value: "3d",
                    label: "3D View",
                    icon: "cube",
                  },
                  {
                    value: "2d",
                    label: "2D View",
                    icon: "floor",
                  },
                ] as const).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={view === option.value}
                    onClick={() =>
                      changeView(option.value)
                    }
                    className={`!m-0 !flex items-center gap-2 !rounded-lg !border-0 !px-3 !py-2 text-xs font-semibold !shadow-none ${
                      view === option.value
                        ? "!bg-orange-50 !text-orange-600"
                        : "!bg-transparent !text-neutral-500 hover:!bg-neutral-100"
                    }`}
                  >
                    <Icon
                      name={option.icon}
                      className="h-4 w-4"
                    />

                    {option.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">

                <button
                  type="button"
                  disabled={view !== "3d" || !layout}
                  aria-label="Reset 3D view"
                  title="Reset 3D view"
                  onClick={resetScene}
                  className={controlClass}
                >
                  <Icon
                    name="reset"
                    className="h-4 w-4"
                  />
                </button>

                <button
                  type="button"
                  aria-label={
                    expanded
                      ? "Restore workspace"
                      : "Expand visualization"
                  }
                  aria-pressed={expanded}
                  title={
                    expanded
                      ? "Restore workspace"
                      : "Expand visualization"
                  }
                  onClick={() =>
                    setExpanded((previous) => !previous)
                  }
                  className={controlClass}
                >
                  <Icon
                    name={
                      expanded ? "minimize" : "expand"
                    }
                    className="h-4 w-4"
                  />
                </button>

              </div>
            </div>


            {/* Existing Three.js renderer */}

            <div className="min-w-0 bg-neutral-50">

              {!layout ? (
                <div className="flex min-h-[400px] items-center justify-center p-6">
                  <EmptyState>
                    {loading
                      ? "Loading restaurant layout..."
                      : "Restaurant layout unavailable."}
                  </EmptyState>
                </div>
              ) : view === "3d" ? (
                <SceneBoundary
                  key={sceneKey}
                  onFallback={handleSceneFallback}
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
                      onFallback={handleSceneFallback}
                      showLabels={showLabels}
                      showChairs={showChairs}
                      showShadows={showShadows}
                      showAIIndicators={false}
                      className={
                        expanded
                          ? "h-[500px] w-full lg:h-[70dvh]"
                          : "h-[380px] w-full sm:h-[480px] xl:h-[560px]"
                      }
                    />
                  </Suspense>
                </SceneBoundary>
              ) : (
                <div className="p-3 sm:p-4">
                  <FloorPlan2D
                    tables={floorTables}
                    width={layout.width}
                    height={layout.height}
                    entrance={layout.door}
                    loading={loading}
                    connected={connected}
                    selectedTableId={selectedTableId}
                    onTableSelect={handleTableSelect}
                    showChairs={showChairs}
                    showAIIndicators={false}
                  />
                </div>
              )}

            </div>


            {/* Display preferences */}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 p-3">

              <div className="flex flex-wrap items-center gap-2">
                {view === "3d" && (
                  <ToggleOption
                    label="Labels"
                    checked={showLabels}
                    onChange={setShowLabels}
                  />
                )}

                <ToggleOption
                  label="Chairs"
                  checked={showChairs}
                  onChange={setShowChairs}
                />

                {view === "3d" && (
                  <ToggleOption
                    label="Shadows"
                    checked={showShadows}
                    onChange={setShowShadows}
                  />
                )}
              </div>

              <span className="text-[11px] text-neutral-400">
                {view === "3d"
                  ? "Rotate, zoom and select tables"
                  : "Select a table to inspect its status"}
              </span>

            </div>
          </div>


          {/* Table status legend */}

          <Panel title="Table Status">
            <div className="flex flex-wrap gap-x-5 gap-y-3">
              {tableStates.map((state) => (
                <div
                  key={state}
                  className="flex items-center gap-2"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: STATE_COLOR[state],
                    }}
                  />

                  <span className="text-xs text-neutral-600">
                    {STATE_LABEL[state]}
                  </span>
                </div>
              ))}
            </div>
          </Panel>


          {/* Searchable table directory */}

          <Panel
            title="Table Directory"
            action={
              <span className="text-xs text-neutral-500">
                {ready
                  ? `${visibleTables.length} / ${tables.length}`
                  : "Loading"}
              </span>
            }
          >
            <div className="flex flex-col gap-3 sm:flex-row">

              <div className="relative min-w-0 flex-1">
                <Icon
                  name="search"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                />

                <input
                  type="search"
                  value={search}
                  aria-label="Search restaurant tables"
                  placeholder="Search table or waiter..."
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  className="!m-0 !h-10 !w-full !rounded-lg !border !border-solid !border-neutral-200 !bg-neutral-50 !pl-10 !pr-3 text-sm !text-neutral-900 outline-none focus:!border-orange-500"
                />
              </div>

              <select
                aria-label="Filter table status"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(
                    event.target.value as "ALL" | TableState
                  )
                }
                className="!m-0 !h-10 !rounded-lg !border !border-solid !border-neutral-200 !bg-white !px-3 text-xs !text-neutral-700"
              >
                <option value="ALL">
                  All statuses
                </option>

                {tableStates.map((state) => (
                  <option
                    key={state}
                    value={state}
                  >
                    {STATE_LABEL[state]}
                  </option>
                ))}
              </select>

            </div>

            {!ready ? (
              <div className="mt-4">
                <EmptyState>
                  Waiting for restaurant data...
                </EmptyState>
              </div>
            ) : visibleTables.length === 0 ? (
              <div className="mt-4">
                <EmptyState>
                  No matching table records.
                </EmptyState>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">

                {visibleTables.map((table) => {
                  const selected =
                    selectedTableId === table.id;

                  return (
                    <button
                      key={table.id}
                      type="button"
                      disabled={busy}
                      aria-pressed={selected}
                      onClick={() =>
                        handleTableSelect(table)
                      }
                      className={`!m-0 !flex !w-full !flex-col !items-start gap-2 !rounded-xl !border !border-solid !p-3 !text-left !text-neutral-900 !shadow-none ${
                        selected
                          ? "!border-orange-400 !bg-orange-50"
                          : "!border-neutral-200 !bg-white hover:!bg-neutral-50"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">

                        <span className="text-sm font-semibold">
                          {table.name ?? table.id}
                        </span>

                        <Icon
                          name="cube"
                          className="h-4 w-4 text-neutral-400"
                        />
                      </div>

                      <StatusBadge
                        state={table.state}
                      />

                      <span className="text-xs text-neutral-500">
                        {table.guestCount} guests
                        {" · "}
                        {table.capacity ?? "—"} seats
                      </span>
                    </button>
                  );
                })}

              </div>
            )}
          </Panel>

          <p className="!m-0 px-1 text-[11px] leading-relaxed text-neutral-400">
            Table positions and entrance coordinates come
            from the backend. Furniture and decorative
            geometry are illustrative, not camera-detected
            objects.
          </p>

        </div>


        {/* Table information and operational controls */}

        <aside
          className={`min-w-0 ${
            expanded
              ? "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
              : "space-y-4"
          }`}
        >

          {/* Selected table */}

          <Panel
            title="Selected Table"
            action={
              selectedTable && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={clearSelectedTable}
                  title="Clear selected table"
                  aria-label="Clear selected table"
                  className="!m-0 !border-0 !bg-transparent !p-1 !text-neutral-400 !shadow-none hover:!text-orange-600"
                >
                  <Icon
                    name="close"
                    className="h-4 w-4"
                  />
                </button>
              )
            }
          >
            {!selectedTable ? (
              <EmptyState>
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-500">
                  <Icon
                    name="cube"
                    className="h-6 w-6"
                  />
                </div>

                <p className="!m-0 font-semibold text-neutral-700">
                  No table selected
                </p>

                <p className="!mb-0 !mt-2 text-xs text-neutral-500">
                  Select a table from the visualization
                  or table directory.
                </p>
              </EmptyState>
            ) : (
              <div className="space-y-3">

                <div className="rounded-xl bg-neutral-50 p-4">

                  <p className="!m-0 text-xs text-neutral-500">
                    Table identifier
                  </p>

                  <h3 className="!mb-0 !mt-2 text-2xl font-bold">
                    {selectedTable.name ?? selectedTable.id}
                  </h3>

                  <div className="mt-3">
                    <StatusBadge
                      state={selectedTable.state}
                    />
                  </div>

                </div>

                <div className="grid grid-cols-2 gap-2">

                  <Metric
                    label="Guests"
                    value={selectedTable.guestCount}
                  />

                  <Metric
                    label="Seats"
                    value={
                      selectedTable.capacity ?? "—"
                    }
                  />

                </div>

                <div className="divide-y divide-neutral-100">

                  <InfoRow
                    label="Assigned waiter"
                    value={
                      selectedTable.waiter === undefined
                        ? "Unavailable"
                        : selectedTable.waiter ??
                          "Unassigned"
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

                  <InfoRow
                    label="Seated duration"
                    value={formatDuration(
                      selectedTable.seatedSeconds
                    )}
                  />

                  <InfoRow
                    label="Waiter arrival"
                    value={
                      selectedTable.waiterArrivedAt === undefined
                        ? "Unavailable"
                        : selectedTable.waiterArrivedAt
                          ? formatTime(
                              selectedTable.waiterArrivedAt
                            )
                          : "Not recorded"
                    }
                  />

                  {selectedTable.serviceDue === true && (
                    <InfoRow
                      label="Response remaining"
                      value={formatDuration(
                        selectedTable.responseRemainingSeconds
                      )}
                    />
                  )}

                </div>

                <Button
                  fullWidth
                  disabled={busy}
                  onClick={() =>
                    openDetails(selectedTable)
                  }
                >
                  Manage table
                </Button>

              </div>
            )}
          </Panel>


          {/* Tables requiring attention */}

          <Panel
            title="Needs Attention"
            action={
              <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-600">
                {ready
                  ? attentionTables.length
                  : "—"}
              </span>
            }
          >
            <div className="grid grid-cols-2 gap-2">

              <div className="rounded-xl bg-red-50 p-3">

                <p className="!m-0 text-[11px] text-red-600">
                  Service due
                </p>

                <p className="!mb-0 !mt-2 text-xl font-bold text-red-700">
                  {ready
                    ? serviceDueTables.length
                    : "—"}
                </p>

              </div>

              <div className="rounded-xl bg-amber-50 p-3">

                <p className="!m-0 text-[11px] text-amber-700">
                  Cleaning
                </p>

                <p className="!mb-0 !mt-2 text-xl font-bold text-amber-700">
                  {ready
                    ? cleaningTables.length
                    : "—"}
                </p>

              </div>

            </div>

            <div className="mt-4">

              {!ready ? (
                <EmptyState>
                  Waiting for table information...
                </EmptyState>
              ) : attentionTables.length === 0 ? (
                <EmptyState>
                  No current service or cleaning tasks.
                </EmptyState>
              ) : (
                <div className="max-h-[350px] space-y-2 overflow-y-auto">

                  {attentionTables.map((table) => (
                    <button
                      key={table.id}
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        openDetails(table)
                      }
                      className="!m-0 !flex !w-full !flex-col !items-start gap-2 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !p-3 !text-left !text-neutral-900 !shadow-none hover:!border-orange-300 hover:!bg-orange-50"
                    >
                      <div className="flex w-full items-center justify-between gap-2">

                        <span className="text-sm font-semibold">
                          {table.name ?? table.id}
                        </span>

                        <Icon
                          name="arrow"
                          className="h-4 w-4 text-neutral-400"
                        />

                      </div>

                      <StatusBadge
                        state={table.state}
                      />

                      <span className="break-words text-xs text-neutral-500">
                        {table.waiter === undefined
                          ? "Waiter information unavailable"
                          : table.waiter
                            ? `Assigned: ${table.waiter}`
                            : "No waiter assigned"}
                      </span>

                    </button>
                  ))}

                </div>
              )}

            </div>
          </Panel>


          {/* Backend layout diagnostics */}

          <Panel title="Layout Information">

            <div className="divide-y divide-neutral-100">

              <InfoRow
                label="Layout dimensions"
                value={
                  layout
                    ? `${layout.width} × ${layout.height}`
                    : "Unavailable"
                }
              />

              <InfoRow
                label="Total capacity"
                value={
                  totalCapacity ?? "Unavailable"
                }
              />

              <InfoRow
                label="Mapped tables"
                value={
                  ready ? floorTables.length : "—"
                }
              />

              <InfoRow
                label="Entrance coordinates"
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
                value={formatTime(
                  lastTableUpdateAt
                )}
              />

            </div>
          </Panel>

        </aside>
      </section>


      {/* Workspace footer */}

      <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs text-neutral-400">

        <span>
          TableSense Spatial Intelligence
        </span>

        <span>
          Last update: {formatTime(lastTableUpdateAt)}
        </span>

        <Link
          to="/"
          className="!text-orange-600 !no-underline hover:underline"
        >
          Back to Dashboard
        </Link>

      </div>


      {/* Shared service operations */}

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

    </main>
  );
}

export default SpatialView;