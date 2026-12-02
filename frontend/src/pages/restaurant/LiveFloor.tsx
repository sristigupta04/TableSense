import { useRef, useState } from "react";
import { Link } from "react-router-dom";

import { useTables } from "../../hooks/useTables";
import { useLive } from "../../live";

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

const actionMessages: Record<TableAction, string> = {
  assign: "Waiter assigned successfully.",
  arrived: "Waiter arrival recorded.",
  served: "Table marked as served.",
  cleaned: "Table marked as cleaned.",
};

const panelClass =
  "min-w-0 rounded-card border border-neutral-200 bg-white p-4 sm:p-5";

export function LiveFloor() {
  const {
    tables,
    floorTables,
    layout,
    mappingComplete,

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
    error,
    lastTableUpdateAt,

    actionError,
    pendingAction,

    canManageTables,
    canPerformActions,

    validateAction,
    performAction,
    clearActionError,
    reconnect,
  } = useTables({
    loadWaiters: true,
  });

  const { refresh: refreshLive } = useLive();

  const [view, setView] = useState<ViewMode>("floor");
  const [detailsOpen, setDetailsOpen] = useState(false);

  const [cleaningTableId, setCleaningTableId] =
    useState<string | null>(null);

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  const [actionRunning, setActionRunning] =
    useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const actionLock = useRef(false);
  const refreshLock = useRef(false);

  const busy =
    actionRunning || pendingAction !== null;

  const actionsEnabled =
    ready &&
    connected &&
    canPerformActions &&
    !loading &&
    !refreshing &&
    !busy;

  function showError(message: string) {
    setFeedback({
      type: "error",
      message,
    });
  }

  async function refreshFloor() {
    if (refreshLock.current || busy) return;

    refreshLock.current = true;

    setRefreshing(true);
    setFeedback(null);
    clearActionError();

    try {
      const requests: Promise<unknown>[] = [
        Promise.resolve().then(refreshLive),
      ];

      if (canManageTables) {
        requests.push(
          Promise.resolve().then(refreshWaiters)
        );
      }

      const results = await Promise.allSettled(
        requests
      );

      if (
        results.some(
          (result) => result.status === "rejected"
        )
      ) {
        showError(
          "Unable to refresh some restaurant information."
        );
      }
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  }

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
    if (busy || actionLock.current) return;

    setDetailsOpen(false);
    clearSelection();
    clearActionError();
  }

  async function handleAction(
    tableId: string,
    action: TableAction,
    waiterUsername?: string
  ) {
    if (actionLock.current || !actionsEnabled) {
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
    } catch {
      showError(
        "Unable to complete the table operation. Refresh before retrying."
      );
    } finally {
      actionLock.current = false;
      setActionRunning(false);
    }
  }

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

    setFeedback(null);
    setCleaningTableId(tableId);
  }

  async function confirmCleaning() {
    if (!cleaningTableId || actionLock.current) {
      return;
    }

    const tableId = cleaningTableId;

    setCleaningTableId(null);

    if (!actionsEnabled) {
      showError(
        "Cleaning confirmation is currently unavailable."
      );

      return;
    }

    await handleAction(tableId, "cleaned");
  }

  const assignFromGrid =
    actionsEnabled && canManageTables
      ? openTableById
      : undefined;

  const assignFromDetails =
    actionsEnabled &&
    canManageTables &&
    !waitersLoading &&
    !waitersError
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
    pendingAction?.tableId === selectedTableId
      ? pendingAction?.action ?? null
      : null;

  const detailError =
    feedback?.type === "error"
      ? feedback.message
      : actionError ?? waitersError;

  const displayedError =
    detailError ||
    (error
      ? "Unable to update restaurant information."
      : "");

  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0">

      {/* Page header */}
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="!m-0 text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
            Live Floor
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-muted">
            Monitor restaurant tables and manage service.
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            role="status"
            className="inline-flex items-center gap-2 text-xs font-medium text-muted"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                connected
                  ? "bg-green-500"
                  : "bg-amber-500"
              }`}
            />

            {connected
              ? "Live updates"
              : loading
                ? "Connecting..."
                : "Disconnected"}
          </span>

          <Button
            variant="outline"
            loading={refreshing}
            loadingText="Refreshing..."
            disabled={busy}
            onClick={() => void refreshFloor()}
          >
            Refresh
          </Button>

          <Link
            to="/spatial"
            className="
              inline-flex min-h-[44px] items-center
              justify-center rounded-button
              bg-brand-500 px-4 py-2.5
              text-sm font-medium !text-white
              !no-underline hover:bg-brand-600
              focus-visible:outline
              focus-visible:outline-brand-500
            "
          >
            3D View
          </Link>
        </div>
      </header>

      {!connected && !loading && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3"
        >
          <p className="!m-0 text-sm text-amber-800">
            Live connection unavailable. Table actions are disabled.
          </p>

          <Button
            variant="outline"
            size="sm"
            onClick={reconnect}
          >
            Reconnect
          </Button>
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
        >
          Some tables could not be matched to the restaurant layout.
        </div>
      )}

      {displayedError && (
        <div
          role="alert"
          className="break-words rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {displayedError}
        </div>
      )}

      {feedback?.type === "success" && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          <p className="!m-0 min-w-0 break-words">
            {feedback.message}
          </p>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
            className="!m-0 shrink-0 !border-0 !bg-transparent !p-1 !text-current !shadow-none"
          >
            ✕
          </button>
        </div>
      )}

      {/* Switch between the floor plan and searchable grid */}
      <section className={panelClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="!m-0 text-base font-semibold text-heading">
              Restaurant Layout
            </h2>

            <p className="!mb-0 !mt-1 text-xs text-muted">
              Select a table to view details and manage service.
            </p>
          </div>

          <div
            role="group"
            aria-label="Restaurant view"
            className="flex w-full gap-1 rounded-lg border border-neutral-200 p-1 sm:w-auto"
          >
            {(
              [
                ["floor", "Floor Plan"],
                ["grid", "Table Grid"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={view === value}
                onClick={() => setView(value)}
                className={`!m-0 min-h-10 flex-1 !rounded-md !border-0 !px-4 !py-2 text-sm font-medium !shadow-none ${
                  view === value
                    ? "!bg-brand-50 !text-brand-600"
                    : "!bg-transparent !text-neutral-600 hover:!bg-neutral-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {view === "floor" ? (
        <section className={panelClass}>
          {!layout ? (
            <div
              role="status"
              className="flex min-h-[280px] items-center justify-center rounded-xl bg-neutral-50 p-5 text-center text-sm text-muted"
            >
              {loading
                ? "Loading restaurant layout..."
                : "Restaurant layout is unavailable."}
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
              onTableSelect={openTable}
              showChairs
              showAIIndicators={false}
            />
          )}
        </section>
      ) : (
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

      {lastTableUpdateAt && (
        <p className="!m-0 text-xs text-muted">
          Last table update:{" "}
          {formatTime(lastTableUpdateAt)}
        </p>
      )}

      {/* Selected table information and actions */}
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
        onRefresh={() => void refreshFloor()}
        onAssign={assignFromDetails}
        onArrived={onArrived}
        onServed={onServed}
        onCleaned={onCleaned}
      />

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

function formatTime(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default LiveFloor;