import {
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Link } from "react-router-dom";

import { useTables } from "../../hooks/useTables";
import { STATE_COLOR, STATE_LABEL } from "../../types";

import FloorPlan2D from "../../components/restaurant/FloorPlan2D";
import TableGrid from "../../components/restaurant/TableGrid";
import TableDetails from "../../components/restaurant/TableDetails";

import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/common/ConfirmDialog";

import type {
  RestaurantTable,
  TableAction,
  TableState,
} from "../../types/table.types";

type ViewMode = "floor" | "grid";

type StatusFilter = "ALL" | TableState;

interface Feedback {
  type: "success" | "error";
  message: string;
}

const states: TableState[] = [
  "FREE",
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
  "NEEDS_CLEARING",
  "READY",
];

const actionMessages: Record<TableAction, string> = {
  assign: "Waiter assigned successfully.",
  arrived: "Waiter arrival recorded.",
  served: "Table marked as served.",
  cleaned: "Table marked as cleaned.",
};

const controlClass =
  "!m-0 inline-flex items-center justify-center gap-2 !rounded-lg !border !border-solid !border-neutral-200 !bg-white !px-3 !py-2 text-sm font-medium !text-neutral-700 !shadow-none hover:!bg-neutral-100 disabled:opacity-50";


// Formatting helpers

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


// Workspace icons

const icons = {
  floor: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M10 9v12M15 3v6" />
    </>
  ),

  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),

  cube: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="M3 8v9l9 5 9-5V8M12 13v9" />
    </>
  ),

  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4 4" />
    </>
  ),

  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
    </>
  ),

  users: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
      <path d="M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 3 5v3" />
    </>
  ),

  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16h.01" />
    </>
  ),

  check: (
    <path d="m5 12 4 4L19 6" />
  ),

  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),

  arrow: (
    <path d="M4 12h16m-6-6 6 6-6 6" />
  ),

  close: (
    <path d="m6 6 12 12M18 6 6 18" />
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


// Reusable workspace components

function FloorMetric({
  label,
  value,
  icon,
  color,
  description,
}: {
  label: string;
  value: string | number;
  icon: IconName;
  color: string;
  description?: string;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="!m-0 text-xs font-medium text-neutral-500">
          {label}
        </p>

        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
          style={{
            color,
            backgroundColor: `${color}15`,
          }}
        >
          <Icon name={icon} className="h-4 w-4" />
        </div>
      </div>

      <p
        className="!mb-0 !mt-2 text-2xl font-bold tracking-tight"
        style={{ color }}
      >
        {value}
      </p>

      {description && (
        <p className="!mb-0 !mt-2 text-[11px] text-neutral-400">
          {description}
        </p>
      )}
    </article>
  );
}


function Panel({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="!m-0 text-base font-semibold text-neutral-900">
            {title}
          </h2>

          {description && (
            <p className="!mb-0 !mt-1 text-xs text-neutral-500">
              {description}
            </p>
          )}
        </div>

        {action}
      </div>

      {children}
    </section>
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


function Utilization({
  label,
  value,
  description,
  color,
}: {
  label: string;
  value: number | null;
  description: string;
  color: string;
}) {
  return (
    <article className="rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-neutral-600">
          {label}
        </span>

        <span className="text-xl font-bold text-neutral-900">
          {value === null ? "—" : `${value}%`}
        </span>
      </div>

      <div
        role={value !== null ? "meter" : undefined}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={Math.max(100, value ?? 0)}
        aria-valuenow={value ?? undefined}
        className="mt-3 h-2 overflow-hidden rounded-full bg-neutral-100"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.max(
              0,
              Math.min(100, value ?? 0)
            )}%`,
            backgroundColor:
              value !== null && value > 100
                ? "#dc2626"
                : color,
          }}
        />
      </div>

      <p className="!mb-0 !mt-2 text-xs text-neutral-500">
        {value === null
          ? "Awaiting complete table information"
          : description}
      </p>
    </article>
  );
}


function ViewButton({
  active,
  icon,
  children,
  onClick,
}: {
  active: boolean;
  icon: IconName;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`!m-0 !flex items-center justify-center gap-2 !rounded-lg !border-0 !px-3 !py-2 text-xs font-medium !shadow-none transition-colors ${
        active
          ? "!bg-orange-50 !text-orange-600"
          : "!bg-transparent !text-neutral-500 hover:!bg-neutral-100"
      }`}
    >
      <Icon name={icon} className="h-4 w-4" />
      {children}
    </button>
  );
}


// Main Live Floor page

export function LiveFloor() {
  const {
    tables,
    floorTables,
    layout,
    mappingComplete,
    summary,

    occupiedTables,
    availableTables,
    attentionTables,
    serviceDueTables,
    cleaningTables,

    selectedTable,
    selectedTableId,
    selectTable,
    clearSelection,

    waiters,
    waitersLoading,
    waitersError,
    refreshWaiters,

    queueCount,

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

  const [view, setView] =
    useState<ViewMode>("floor");

  const [search, setSearch] = useState("");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("ALL");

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

  const metricsReady =
    ready && mappingComplete;


  // Calculate live statistics.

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
      ? Math.round((totalGuests / totalCapacity) * 100)
      : null;


  // Search table records without changing the layout.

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

  const filtered =
    search.trim() !== "" ||
    statusFilter !== "ALL";


  // Prioritize tables requiring attention.

  const priorityTables = useMemo(
    () =>
      [...attentionTables].sort((first, second) => {
        const firstPriority =
          first.state === "SERVICE_DUE" ? 0 : 1;

        const secondPriority =
          second.state === "SERVICE_DUE" ? 0 : 1;

        return (
          firstPriority - secondPriority ||
          first.id.localeCompare(second.id, undefined, {
            numeric: true,
          })
        );
      }),
    [attentionTables]
  );


  // Table selection

  function openTable(table: RestaurantTable) {
    if (busy) return;

    selectTable(table);
    clearActionError();

    setFeedback(null);
    setDetailsOpen(true);
  }

  function openTableById(tableId: string) {
    const table = tables.find(
      (item) => item.id === tableId
    );

    if (table) {
      openTable(table);
    }
  }

  function closeDetails() {
    if (busy) return;

    setDetailsOpen(false);
    clearSelection();
    clearActionError();
  }

  function resetFilters() {
    setSearch("");
    setStatusFilter("ALL");
  }

  function showError(message: string) {
    setFeedback({
      type: "error",
      message,
    });
  }


  // All operations use the existing shared action handler.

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

      // Keep the details open so the manager can
      // inspect the updated backend information.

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


  // Confirm cleaning before changing table state.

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
    if (!cleaningTableId || busy) return;

    const tableId = cleaningTableId;

    setCleaningTableId(null);

    if (!actionsEnabled) {
      showError(
        "The operation is currently unavailable. Refresh and try again."
      );

      return;
    }

    await handleAction(tableId, "cleaned");
  }


  // Shared action callbacks

  const assignFromGrid =
    actionsEnabled && canManageTables
      ? openTableById
      : undefined;

  const assignFromDetails =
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
            Restaurant Operations
          </p>

          <h1 className="!mb-0 !mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Live Floor
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Monitor tables, manage assignments and coordinate service in real time.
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

            {connected ? "Live updates" : "Disconnected"}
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

            {refreshing ? "Refreshing..." : "Refresh"}
          </button>

          <Link
            to="/spatial"
            className="inline-flex items-center gap-2 rounded-lg bg-orange-500 px-3.5 py-2.5 text-sm font-semibold !text-white !no-underline hover:bg-orange-600"
          >
            <Icon name="cube" className="h-4 w-4" />
            3D View
          </Link>

        </div>
      </header>


      {/* Backend and connection feedback */}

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
          Live connection is unavailable. Previously received
          table information may be displayed, but service
          actions are temporarily disabled.
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          Some live table records could not be matched to the
          restaurant layout. Complete occupancy statistics
          are temporarily unavailable.
        </div>
      )}

      {waitersError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700"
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
          <div className="flex min-w-0 items-center gap-2">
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
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      )}


      {/* Restaurant metrics */}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">

        <FloorMetric
          label="Total tables"
          value={metricsReady ? tables.length : "—"}
          icon="grid"
          color="#404040"
        />

        <FloorMetric
          label="Available"
          value={
            metricsReady
              ? availableTables.length
              : "—"
          }
          icon="check"
          color="#16a34a"
        />

        <FloorMetric
          label="Occupied"
          value={
            metricsReady
              ? occupiedTables.length
              : "—"
          }
          icon="users"
          color="#2563eb"
        />

        <FloorMetric
          label="Service due"
          value={
            metricsReady
              ? serviceDueTables.length
              : "—"
          }
          icon="alert"
          color="#dc2626"
        />

        <FloorMetric
          label="Needs cleaning"
          value={
            metricsReady
              ? cleaningTables.length
              : "—"
          }
          icon="clock"
          color="#d97706"
        />

        <FloorMetric
          label="Waiting guests"
          value={ready ? queueCount : "—"}
          icon="users"
          color="#9333ea"
        />

      </div>


      {/* Occupancy and seating */}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">

        <Utilization
          label="Table occupancy"
          value={occupancyRate}
          description={`${occupiedTables.length} of ${tables.length} tables occupied`}
          color="#f36b36"
        />

        <Utilization
          label="Seat utilization"
          value={seatUtilization}
          description={`${totalGuests} guests / ${totalCapacity ?? "—"} seats`}
          color="#2563eb"
        />

      </div>


      {/* Workspace controls */}

      <div className="rounded-xl border border-neutral-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">

          <div>
            <h2 className="!m-0 text-base font-semibold text-neutral-900">
              Restaurant Workspace
            </h2>

            <p className="!mb-0 !mt-1 text-xs text-neutral-500">
              Select any table to manage its service.
            </p>
          </div>

          <div
            role="group"
            aria-label="Restaurant view"
            className="flex gap-1 rounded-xl border border-neutral-200 p-1"
          >
            <ViewButton
              active={view === "floor"}
              icon="floor"
              onClick={() => setView("floor")}
            >
              Floor plan
            </ViewButton>

            <ViewButton
              active={view === "grid"}
              icon="grid"
              onClick={() => setView("grid")}
            >
              Table grid
            </ViewButton>
          </div>

        </div>
      </div>


      {/* Interactive floor workspace */}

      {view === "floor" ? (
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 2xl:grid-cols-[minmax(0,1fr)_300px]">

          <div className="min-w-0 space-y-4">

            <Panel
              title="Restaurant Floor"
              description="Live table positions and states from the backend"
              action={
                <span className="text-xs text-neutral-500">
                  {layout
                    ? `${layout.width} × ${layout.height}`
                    : "Layout unavailable"}
                </span>
              }
            >
              {!layout ? (
                <EmptyState>
                  {loading
                    ? "Loading restaurant layout..."
                    : "Restaurant layout has not been received."}
                </EmptyState>
              ) : (
                <FloorPlan2D
                  tables={floorTables}
                  width={layout.width}
                  height={layout.height}
                  entrance={layout.door}
                  loading={loading}
                  connected={connected}
                  selectedTableId={selectedTableId}
                  onTableSelect={openTable}
                  showChairs
                  showAIIndicators={false}
                />
              )}

              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 border-t border-neutral-100 pt-4">
                {states.map((state) => (
                  <div
                    key={state}
                    className="flex items-center gap-2"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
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
              description="Find a table by name, status or assigned waiter"
              action={
                <span className="text-xs font-medium text-neutral-500">
                  {ready
                    ? `${visibleTables.length} / ${tables.length} tables`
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
                    aria-label="Search tables"
                    placeholder="Search tables..."
                    onChange={(event) =>
                      setSearch(event.target.value)
                    }
                    className="!m-0 !h-10 !w-full !rounded-xl !border !border-solid !border-neutral-200 !bg-neutral-50 !pl-10 !pr-3 text-sm !text-neutral-900 outline-none focus:!border-orange-500"
                  />
                </div>

                <select
                  value={statusFilter}
                  aria-label="Filter table status"
                  onChange={(event) =>
                    setStatusFilter(
                      event.target.value as StatusFilter
                    )
                  }
                  className="!m-0 !h-10 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-3 text-sm !text-neutral-700"
                >
                  <option value="ALL">
                    All statuses
                  </option>

                  {states.map((state) => (
                    <option
                      key={state}
                      value={state}
                    >
                      {STATE_LABEL[state]}
                    </option>
                  ))}
                </select>

                {filtered && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className={controlClass}
                  >
                    Reset
                  </button>
                )}

              </div>

              {!ready ? (
                <div className="mt-4">
                  <EmptyState>
                    Waiting for live table data...
                  </EmptyState>
                </div>
              ) : visibleTables.length === 0 ? (
                <div className="mt-4">
                  <EmptyState>
                    No matching tables.
                  </EmptyState>
                </div>
              ) : (
                <div className="mt-4 divide-y divide-neutral-100">

                  {visibleTables.map((table) => (
                    <button
                      key={table.id}
                      type="button"
                      disabled={busy}
                      onClick={() => openTable(table)}
                      className="!m-0 !flex !w-full flex-wrap items-center justify-between gap-3 !rounded-lg !border-0 !bg-transparent !px-3 !py-3 !text-left !text-neutral-900 !shadow-none hover:!bg-neutral-50 disabled:opacity-50"
                    >
                      <div className="flex min-w-0 items-center gap-3">

                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg"
                          style={{
                            backgroundColor: `${STATE_COLOR[table.state]}15`,
                            color: STATE_COLOR[table.state],
                          }}
                        >
                          <Icon name="floor" />
                        </div>

                        <div className="min-w-0">
                          <p className="!m-0 truncate text-sm font-semibold">
                            {table.name ?? table.id}
                          </p>

                          <p className="!mb-0 !mt-1 text-xs text-neutral-500">
                            {table.guestCount} guests
                            {" · "}
                            {table.capacity ?? "—"} seats
                          </p>
                        </div>

                      </div>

                      <div className="flex min-w-0 flex-wrap items-center gap-3">

                        <span className="hidden text-xs text-neutral-500 lg:inline">
                          {table.waiter === undefined
                            ? "Unavailable"
                            : table.waiter ?? "Unassigned"}
                        </span>

                        <StatusBadge state={table.state} />

                        <Icon
                          name="arrow"
                          className="h-4 w-4 text-neutral-400"
                        />

                      </div>
                    </button>
                  ))}

                </div>
              )}
            </Panel>

          </div>


          {/* Operational side panel */}

          <aside className="min-w-0 space-y-4">

            <Panel
              title="Needs Attention"
              description="Current service and cleaning tasks"
              action={
                <span className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-600">
                  {ready ? priorityTables.length : "—"}
                </span>
              }
            >
              <div className="grid grid-cols-2 gap-2">

                <div className="rounded-xl bg-red-50 p-3">
                  <p className="!m-0 text-[11px] font-medium text-red-600">
                    Service due
                  </p>

                  <p className="!mb-0 !mt-2 text-2xl font-bold text-red-700">
                    {ready ? serviceDueTables.length : "—"}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="!m-0 text-[11px] font-medium text-amber-700">
                    Cleaning
                  </p>

                  <p className="!mb-0 !mt-2 text-2xl font-bold text-amber-700">
                    {ready ? cleaningTables.length : "—"}
                  </p>
                </div>

              </div>

              <div className="mt-4">

                {!ready ? (
                  <EmptyState>
                    Waiting for service information.
                  </EmptyState>
                ) : priorityTables.length === 0 ? (
                  <EmptyState>
                    No current service or cleaning tasks.
                  </EmptyState>
                ) : (
                  <div className="max-h-[420px] space-y-2 overflow-y-auto">

                    {priorityTables.map((table) => (
                      <button
                        key={table.id}
                        type="button"
                        disabled={busy}
                        onClick={() => openTable(table)}
                        className="!m-0 !flex !w-full flex-col !items-start gap-2 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !p-3 !text-left !text-neutral-900 !shadow-none hover:!border-orange-300 hover:!bg-orange-50 disabled:opacity-50"
                      >
                        <div className="flex w-full items-center justify-between gap-2">

                          <span className="text-sm font-semibold">
                            {table.name ?? table.id}
                          </span>

                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor:
                                STATE_COLOR[table.state],
                            }}
                          />

                        </div>

                        <StatusBadge state={table.state} />

                        <p className="!m-0 break-words text-xs text-neutral-500">
                          {table.waiter === undefined
                            ? "Waiter information unavailable"
                            : table.waiter
                              ? `Assigned: ${table.waiter}`
                              : "No waiter assigned"}
                        </p>

                        {table.serviceDue === true && (
                          <span className="text-[11px] text-neutral-500">
                            Response time:{" "}
                            {formatDuration(
                              table.responseRemainingSeconds
                            )}
                          </span>
                        )}

                        <span className="text-xs font-medium text-orange-600">
                          Manage table →
                        </span>
                      </button>
                    ))}

                  </div>
                )}

              </div>
            </Panel>


            {/* Current staff information */}

            <Panel
              title="Restaurant Team"
              description="Registered waiter accounts"
            >
              {!canManageTables ? (
                <EmptyState>
                  Manager access is required.
                </EmptyState>
              ) : waitersLoading ? (
                <EmptyState>
                  Loading waiter accounts...
                </EmptyState>
              ) : waitersError ? (
                <EmptyState>
                  Unable to load staff information.
                </EmptyState>
              ) : waiters.length === 0 ? (
                <EmptyState>
                  No waiter accounts received.
                </EmptyState>
              ) : (
                <div className="space-y-3">

                  {waiters.map((waiter) => {
                    const assignmentCount = tables.filter(
                      (table) =>
                        table.waiter === waiter.username
                    ).length;

                    return (
                      <div
                        key={waiter.username}
                        className="flex items-center gap-3"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-700">
                          {waiter.username
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="!m-0 truncate text-sm font-semibold">
                            {waiter.name ?? waiter.username}
                          </p>

                          <p className="!mb-0 !mt-1 text-[11px] text-neutral-500">
                            {ready
                              ? `${assignmentCount} assigned tables`
                              : "Assignments unavailable"}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                </div>
              )}

              <Link
                to="/team"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold !text-orange-600 !no-underline"
              >
                Manage team

                <Icon
                  name="arrow"
                  className="h-4 w-4"
                />
              </Link>
            </Panel>


            {/* Waiting queue */}

            <Panel title="Waiting Queue">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-neutral-500">
                  Guests waiting
                </span>

                <span className="text-2xl font-bold text-neutral-900">
                  {ready ? queueCount : "—"}
                </span>
              </div>

              <Link
                to="/queue"
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold !text-orange-600 !no-underline"
              >
                View waiting queue

                <Icon
                  name="arrow"
                  className="h-4 w-4"
                />
              </Link>
            </Panel>

          </aside>

        </div>
      ) : (

        /* Detailed table grid */

        <TableGrid
          tables={tables}
          loading={loading}
          connected={connected}
          selectedTableId={selectedTableId}
          pendingAction={pendingAction}
          onSelect={openTable}
          onAssign={assignFromGrid}
          onArrived={onArrived}
          onServed={onServed}
          onCleaned={onCleaned}
        />

      )}


      {/* Status summary */}

      <Panel
        title="Table Status Summary"
        description="Distribution of current backend table states"
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">

          {states.map((state) => (
            <button
              key={state}
              type="button"
              disabled={!ready}
              onClick={() => {
                setStatusFilter(state);
                setView("floor");
              }}
              className="!m-0 !flex flex-col !items-start gap-3 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !p-4 !text-left !text-neutral-900 !shadow-none hover:!bg-neutral-50"
            >
              <StatusBadge state={state} />

              <span className="text-2xl font-bold">
                {metricsReady
                  ? summary.statusCounts[state]
                  : "—"}
              </span>
            </button>
          ))}

        </div>
      </Panel>


      {/* Last backend update */}

      <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs text-neutral-400">
        <span>
          Last table update: {formatTime(lastTableUpdateAt)}
        </span>

        <span>
          {ready
            ? `${floorTables.length} mapped tables`
            : "Waiting for layout"}
        </span>

        <Link
          to="/"
          className="inline-flex items-center gap-1 !text-orange-600 !no-underline"
        >
          Back to Dashboard
        </Link>
      </div>


      {/* Table details and service controls */}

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
        onAssign={assignFromDetails}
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

export default LiveFloor;