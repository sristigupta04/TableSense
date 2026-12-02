import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useAuth } from "./useAuth";
import { useLive } from "../live";
import { api } from "../api";

import type { QueueInfo, Waiter } from "../types";

import {
  mapRestaurantTables,
  mapRestaurantLayout,
  mapRestaurantWaiter,
  summarizeRestaurantTables,
  getWorldDimensions,
  getEntranceWorldPosition,
  getTableAlerts,
  isOccupiedTable,
  isAvailableTable,
  tableRequiresAttention,
} from "../types/table.types";

import type {
  RestaurantTable,
  RestaurantWaiter,
  TableAction,
  PendingTableAction,
} from "../types/table.types";

export interface UseTablesOptions {
  loadWaiters?: boolean;
}

export type TableActionResult =
  | {
      ok: true;
      tableId: string;
      action: TableAction;
    }
  | {
      ok: false;
      error: string;
    };

const REQUEST_TIMEOUT = 10000;
const ACTION_TIMEOUT = 15000;

const activeTableActions = new Set<string>();

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (error instanceof Error) {
    return error.message.trim() || fallback;
  }

  if (typeof error === "string") {
    return error.trim() || fallback;
  }

  return fallback;
}

function isAbortError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === "AbortError"
  );
}

function isNonNegativeNumber(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isValidQueue(
  response: QueueInfo | null | undefined
): response is QueueInfo {
  if (!response) return false;

  return (
    Number.isInteger(response.queue_count) &&
    response.queue_count >= 0 &&
    (
      response.next_free_table === null ||
      typeof response.next_free_table === "string"
    ) &&
    (
      response.eta_minutes === null ||
      isNonNegativeNumber(response.eta_minutes)
    ) &&
    isNonNegativeNumber(response.median_dining_minutes)
  );
}

function isValidWaiterList(
  response: unknown
): response is Waiter[] {
  return (
    Array.isArray(response) &&
    response.every(
      (waiter) =>
        waiter != null &&
        typeof waiter.username === "string" &&
        waiter.username.trim().length > 0
    )
  );
}

export function useTables(
  options: UseTablesOptions = {}
) {
  const { loadWaiters = false } = options;

  const { user, authEnabled } = useAuth();

  const {
    tables: liveTables,
    layout,
    alerts,
    queueCount,
    connected,
    connection,
    ready,
    loading,
    lastTableUpdateAt,
    error,
    refresh: refreshLive,
    reconnect: reconnectLive,
  } = useLive();

  const mountedRef = useRef(false);

  const actionLock = useRef(false);
  const refreshLock = useRef(false);

  const waitersController =
    useRef<AbortController | null>(null);

  const queueController =
    useRef<AbortController | null>(null);

  const actionController =
    useRef<AbortController | null>(null);

  const sessionRef = useRef(0);

  const username = user?.username;

  const isManager = user?.role === "manager";
  const isWaiter = user?.role === "waiter";

  const canManageTables =
    !authEnabled || isManager;

  const canPerformActions =
    !authEnabled || isManager || isWaiter;

  const [selectedTableId, setSelectedTableId] =
    useState<string | null>(null);

  const [waiters, setWaiters] =
    useState<RestaurantWaiter[]>([]);

  const [waitersLoading, setWaitersLoading] =
    useState(false);

  const [waitersError, setWaitersError] =
    useState<string | null>(null);

  const [queue, setQueue] =
    useState<QueueInfo | null>(null);

  const [queueLoading, setQueueLoading] =
    useState(false);

  const [queueError, setQueueError] =
    useState<string | null>(null);

  const [refreshing, setRefreshing] =
    useState(false);

  const [pendingAction, setPendingAction] =
    useState<PendingTableAction | null>(null);

  const [actionError, setActionError] =
    useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      sessionRef.current++;

      waitersController.current?.abort();
      queueController.current?.abort();
      actionController.current?.abort();

      waitersController.current = null;
      queueController.current = null;
      actionController.current = null;
    };
  }, []);

  // Clear account-specific state when the active user changes.
  useEffect(() => {
    sessionRef.current++;

    waitersController.current?.abort();
    queueController.current?.abort();
    actionController.current?.abort();

    waitersController.current = null;
    queueController.current = null;
    actionController.current = null;

    actionLock.current = false;
    refreshLock.current = false;

    setSelectedTableId(null);

    setWaiters([]);
    setWaitersLoading(false);
    setWaitersError(null);

    setQueue(null);
    setQueueLoading(false);
    setQueueError(null);

    setPendingAction(null);
    setActionError(null);
    setRefreshing(false);
  }, [username, user?.role, authEnabled]);

  // Use the existing backend mapping as the source of truth.
  const mapping = useMemo(
    () => mapRestaurantTables(liveTables, layout),
    [liveTables, layout]
  );

  const tables = mapping.tables;
  const floorTables = mapping.floorTables;

  const restaurantLayout = useMemo(
    () => (layout ? mapRestaurantLayout(layout) : null),
    [layout]
  );

  const mappingComplete =
    layout !== null &&
    restaurantLayout !== null &&
    mapping.missingLayoutTableIds.length === 0 &&
    mapping.missingLiveTableIds.length === 0 &&
    mapping.duplicateLiveTableIds.length === 0 &&
    mapping.duplicateLayoutTableIds.length === 0 &&
    mapping.invalidLayoutTableIds.length === 0;

  const summary = useMemo(
    () => summarizeRestaurantTables(tables),
    [tables]
  );

  const {
    occupiedTables,
    availableTables,
    attentionTables,
    cleaningTables,
    serviceDueTables,
    assignedTables,
  } = useMemo(() => {
    const occupied: RestaurantTable[] = [];
    const available: RestaurantTable[] = [];
    const attention: RestaurantTable[] = [];
    const cleaning: RestaurantTable[] = [];
    const serviceDue: RestaurantTable[] = [];
    const assigned: RestaurantTable[] = [];

    for (const table of tables) {
      if (isOccupiedTable(table)) {
        occupied.push(table);
      }

      if (isAvailableTable(table)) {
        available.push(table);
      }

      if (tableRequiresAttention(table)) {
        attention.push(table);
      }

      if (table.state === "NEEDS_CLEARING") {
        cleaning.push(table);
      }

      if (
        table.state === "SERVICE_DUE" ||
        table.serviceDue === true
      ) {
        serviceDue.push(table);
      }

      if (table.waiter) {
        assigned.push(table);
      }
    }

    return {
      occupiedTables: occupied,
      availableTables: available,
      attentionTables: attention,
      cleaningTables: cleaning,
      serviceDueTables: serviceDue,
      assignedTables: assigned,
    };
  }, [tables]);

  const tableMap = useMemo(
    () =>
      new Map(
        tables.map((table) => [table.id, table])
      ),
    [tables]
  );

  const rawTableMap = useMemo(
    () =>
      new Map(
        liveTables.map((table) => [
          table.table_id,
          table,
        ])
      ),
    [liveTables]
  );

  const floorTableMap = useMemo(
    () =>
      new Map(
        floorTables.map((table) => [
          table.id,
          table,
        ])
      ),
    [floorTables]
  );

  const getTable = useCallback(
    (tableId: string) =>
      tableMap.get(tableId) ?? null,
    [tableMap]
  );

  const getRawTable = useCallback(
    (tableId: string) =>
      rawTableMap.get(tableId) ?? null,
    [rawTableMap]
  );

  const selectedTable = selectedTableId
    ? tableMap.get(selectedTableId) ?? null
    : null;

  const selectedFloorTable = selectedTableId
    ? floorTableMap.get(selectedTableId) ?? null
    : null;

  const selectedTableAlerts = useMemo(
    () =>
      selectedTableId
        ? getTableAlerts(selectedTableId, alerts)
        : [],
    [selectedTableId, alerts]
  );

  const selectTable = useCallback(
    (table: string | RestaurantTable) => {
      const tableId =
        typeof table === "string"
          ? table
          : table.id;

      if (!tableMap.has(tableId)) return;

      setSelectedTableId(tableId);
      setActionError(null);
    },
    [tableMap]
  );

  const clearSelection = useCallback(() => {
    setSelectedTableId(null);
    setActionError(null);
  }, []);

  useEffect(() => {
    if (
      ready &&
      selectedTableId &&
      !tableMap.has(selectedTableId)
    ) {
      setSelectedTableId(null);
      setActionError(null);
    }
  }, [ready, selectedTableId, tableMap]);

  const worldDimensions = useMemo(
    () =>
      restaurantLayout
        ? getWorldDimensions(restaurantLayout)
        : null,
    [restaurantLayout]
  );

  const entranceWorldPosition = useMemo(
    () =>
      layout && worldDimensions
        ? getEntranceWorldPosition(
            layout,
            worldDimensions
          )
        : null,
    [layout, worldDimensions]
  );

  // Waiter accounts are loaded only when requested.
  const refreshWaiters = useCallback(
    async (): Promise<void> => {
      if (!mountedRef.current) return;

      if (!canManageTables) {
        const previous = waitersController.current;

        waitersController.current = null;

        previous?.abort();

        setWaiters([]);
        setWaitersLoading(false);
        setWaitersError(null);

        return;
      }

      const previous = waitersController.current;
      const controller = new AbortController();

      waitersController.current = controller;

      previous?.abort();

      const session = sessionRef.current;

      let timedOut = false;

      function isCurrentRequest() {
        return (
          mountedRef.current &&
          sessionRef.current === session &&
          waitersController.current === controller
        );
      }

      setWaitersLoading(true);
      setWaitersError(null);

      const timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, REQUEST_TIMEOUT);

      try {
        const response = await api<Waiter[]>(
          "/api/waiters",
          {
            signal: controller.signal,
          }
        );

        if (
          !isCurrentRequest() ||
          controller.signal.aborted
        ) {
          if (timedOut && isCurrentRequest()) {
            setWaitersError(
              "Waiter request timed out."
            );
          }

          return;
        }

        if (!isValidWaiterList(response)) {
          throw new Error(
            "Invalid waiter response."
          );
        }

        const uniqueWaiters = new Map<
          string,
          RestaurantWaiter
        >();

        for (const waiter of response) {
          uniqueWaiters.set(
            waiter.username,
            mapRestaurantWaiter(waiter)
          );
        }

        setWaiters(
          Array.from(uniqueWaiters.values())
        );
      } catch (requestError) {
        if (!isCurrentRequest()) return;

        if (timedOut) {
          setWaitersError(
            "Waiter request timed out."
          );
        } else if (
          !controller.signal.aborted &&
          !isAbortError(requestError)
        ) {
          setWaitersError(
            getErrorMessage(
              requestError,
              "Unable to load waiters."
            )
          );
        }
      } finally {
        window.clearTimeout(timeout);

        if (isCurrentRequest()) {
          waitersController.current = null;
          setWaitersLoading(false);
        }
      }
    },
    [canManageTables]
  );

  useEffect(() => {
    if (loadWaiters && canManageTables) {
      void refreshWaiters();
    } else {
      const previous = waitersController.current;

      waitersController.current = null;

      previous?.abort();

      setWaiters([]);
      setWaitersLoading(false);
      setWaitersError(null);
    }

    return () => {
      const previous = waitersController.current;

      waitersController.current = null;

      previous?.abort();
    };
  }, [
    loadWaiters,
    canManageTables,
    refreshWaiters,
    username,
    user?.role,
    authEnabled,
  ]);

  // Queue estimates come directly from the existing REST endpoint.
  const refreshQueue = useCallback(
    async (): Promise<void> => {
      if (!mountedRef.current) return;

      const previous = queueController.current;
      const controller = new AbortController();

      queueController.current = controller;

      previous?.abort();

      const session = sessionRef.current;

      let timedOut = false;

      function isCurrentRequest() {
        return (
          mountedRef.current &&
          sessionRef.current === session &&
          queueController.current === controller
        );
      }

      setQueueLoading(true);
      setQueueError(null);

      const timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, REQUEST_TIMEOUT);

      try {
        const response = await api<QueueInfo>(
          "/api/queue",
          {
            signal: controller.signal,
          }
        );

        if (
          !isCurrentRequest() ||
          controller.signal.aborted
        ) {
          if (timedOut && isCurrentRequest()) {
            setQueueError(
              "Queue request timed out."
            );
          }

          return;
        }

        if (!isValidQueue(response)) {
          throw new Error(
            "Invalid queue response."
          );
        }

        setQueue(response);
      } catch (requestError) {
        if (!isCurrentRequest()) return;

        if (timedOut) {
          setQueueError(
            "Queue request timed out."
          );
        } else if (
          !controller.signal.aborted &&
          !isAbortError(requestError)
        ) {
          setQueueError(
            getErrorMessage(
              requestError,
              "Unable to load queue details."
            )
          );
        }
      } finally {
        window.clearTimeout(timeout);

        if (isCurrentRequest()) {
          queueController.current = null;
          setQueueLoading(false);
        }
      }
    },
    []
  );

  const queueDetailsCurrent =
    connected &&
    ready &&
    queue !== null &&
    queueError === null &&
    !queueLoading &&
    queue.queue_count === queueCount;

  const validateAction = useCallback(
    (
      tableId: string,
      action: TableAction,
      waiterUsername?: string
    ): string | null => {
      if (!canPerformActions) {
        return "You do not have permission.";
      }

      if (!ready) {
        return "Restaurant data is not ready.";
      }

      if (!connected) {
        return "Live connection is unavailable.";
      }

      const table = getTable(tableId);
      const rawTable = getRawTable(tableId);

      if (!table || !rawTable) {
        return "Table information is unavailable.";
      }

      if (
        mapping.duplicateLiveTableIds.includes(tableId)
      ) {
        return "Table information is inconsistent. Refresh before continuing.";
      }

      const occupied =
        rawTable.raw_state === "OCCUPIED" ||
        rawTable.raw_state === "SERVICE_DUE" ||
        rawTable.raw_state === "EATING";

      const needsCleaning =
        table.state === "NEEDS_CLEARING";

      const assignedToAnotherWaiter =
        authEnabled &&
        isWaiter &&
        rawTable.assigned_waiter !== username;

      switch (action) {
        case "assign": {
          if (!canManageTables) {
            return "Only managers can assign waiters.";
          }

          if (!occupied && !needsCleaning) {
            return "This table does not require a service or cleaning assignment.";
          }

          if (!waiterUsername?.trim()) {
            return "Please select a waiter.";
          }

          if (waitersLoading || waitersError) {
            return "Waiter information is unavailable. Please refresh.";
          }

          const validWaiter = waiters.some(
            (waiter) =>
              waiter.username === waiterUsername
          );

          if (!validWaiter) {
            return "Selected waiter is unavailable.";
          }

          if (
            rawTable.assigned_waiter === waiterUsername
          ) {
            return "This waiter is already assigned.";
          }

          return null;
        }

        case "arrived": {
          if (!occupied) {
            return "The table is not occupied.";
          }

          if (assignedToAnotherWaiter) {
            return "This table is not assigned to you.";
          }

          if (rawTable.waiter_arrived_at) {
            return "Waiter arrival is already recorded.";
          }

          return null;
        }

        case "served": {
          if (!occupied) {
            return "The table is not occupied.";
          }

          if (assignedToAnotherWaiter) {
            return "This table is not assigned to you.";
          }

          if (rawTable.served) {
            return "This table is already served.";
          }

          return null;
        }

        case "cleaned": {
          if (!needsCleaning) {
            return "This table does not require cleaning.";
          }

          if (assignedToAnotherWaiter) {
            return "This cleaning task is not assigned to you.";
          }

          return null;
        }

        default:
          return "Unsupported table action.";
      }
    },
    [
      ready,
      connected,
      canPerformActions,
      canManageTables,
      getTable,
      getRawTable,
      mapping.duplicateLiveTableIds,
      waiters,
      waitersLoading,
      waitersError,
      authEnabled,
      isWaiter,
      username,
    ]
  );

  // Update tables through confirmed backend operations only.
  const performAction = useCallback(
    async (
      tableId: string,
      action: TableAction,
      waiterUsername?: string
    ): Promise<TableActionResult> => {
      if (!mountedRef.current) {
        return {
          ok: false,
          error: "Table information is unavailable.",
        };
      }

      if (
        actionLock.current ||
        activeTableActions.has(tableId)
      ) {
        return {
          ok: false,
          error: "A table action is already running.",
        };
      }

      const selectedWaiter =
        waiterUsername?.trim();

      const validationError = validateAction(
        tableId,
        action,
        selectedWaiter
      );

      if (validationError) {
        setActionError(validationError);

        return {
          ok: false,
          error: validationError,
        };
      }

      const controller = new AbortController();
      const session = sessionRef.current;

      let timedOut = false;

      actionController.current = controller;

      actionLock.current = true;
      activeTableActions.add(tableId);

      setPendingAction({
        tableId,
        action,
      });

      setActionError(null);

      function isCurrentAction() {
        return (
          mountedRef.current &&
          sessionRef.current === session &&
          actionController.current === controller
        );
      }

      const timeout = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, ACTION_TIMEOUT);

      try {
        const endpoint =
          `/api/tables/${encodeURIComponent(tableId)}/${action}`;

        const response = await api<{ ok: boolean }>(
          endpoint,
          {
            method: "POST",

            body:
              action === "assign"
                ? {
                    waiter_username: selectedWaiter,
                  }
                : undefined,

            signal: controller.signal,
          }
        );

        window.clearTimeout(timeout);

        if (response?.ok !== true) {
          throw new Error(
            "The server did not confirm the action."
          );
        }

        if (
          !isCurrentAction() ||
          controller.signal.aborted
        ) {
          const message =
            "Action was confirmed, but the current view could not be refreshed.";

          if (isCurrentAction()) {
            setActionError(message);
          }

          return {
            ok: true,
            tableId,
            action,
          };
        }

        try {
          await refreshLive();
        } catch {
          if (isCurrentAction()) {
            setActionError(
              "Action completed, but table information could not be refreshed."
            );
          }
        }

        return {
          ok: true,
          tableId,
          action,
        };
      } catch (requestError) {
        const message =
          timedOut
            ? "Request timed out. Refresh the table before retrying."
            : controller.signal.aborted ||
                isAbortError(requestError)
              ? "Request interrupted. Refresh the table before retrying."
              : getErrorMessage(
                  requestError,
                  "Unable to complete the table action."
                );

        if (isCurrentAction()) {
          setActionError(message);
        }

        return {
          ok: false,
          error: message,
        };
      } finally {
        window.clearTimeout(timeout);

        activeTableActions.delete(tableId);

        if (actionController.current === controller) {
          actionController.current = null;
          actionLock.current = false;

          if (
            mountedRef.current &&
            sessionRef.current === session
          ) {
            setPendingAction(null);
          }
        }
      }
    },
    [validateAction, refreshLive]
  );

  const assignWaiter = useCallback(
    (
      tableId: string,
      waiterUsername: string
    ) =>
      performAction(
        tableId,
        "assign",
        waiterUsername
      ),
    [performAction]
  );

  const markArrived = useCallback(
    (tableId: string) =>
      performAction(tableId, "arrived"),
    [performAction]
  );

  const markServed = useCallback(
    (tableId: string) =>
      performAction(tableId, "served"),
    [performAction]
  );

  const markCleaned = useCallback(
    (tableId: string) =>
      performAction(tableId, "cleaned"),
    [performAction]
  );

  const clearActionError = useCallback(() => {
    setActionError(null);
  }, []);

  const refresh = useCallback(
    async (): Promise<void> => {
      if (
        !mountedRef.current ||
        refreshLock.current
      ) {
        return;
      }

      const session = sessionRef.current;

      refreshLock.current = true;
      setRefreshing(true);

      try {
        const requests = [
          Promise.resolve().then(refreshLive),
          Promise.resolve().then(refreshQueue),
        ];

        if (loadWaiters && canManageTables) {
          requests.push(
            Promise.resolve().then(refreshWaiters)
          );
        }

        await Promise.allSettled(requests);
      } finally {
        if (sessionRef.current === session) {
          refreshLock.current = false;

          if (mountedRef.current) {
            setRefreshing(false);
          }
        }
      }
    },
    [
      refreshLive,
      refreshQueue,
      refreshWaiters,
      loadWaiters,
      canManageTables,
    ]
  );

  // LiveProvider owns the WebSocket connection.
  const reconnect = useCallback(() => {
    reconnectLive();
  }, [reconnectLive]);

  return {
    // Shared restaurant data
    liveTables,
    layout,
    alerts,
    tables,
    floorTables,
    restaurantLayout,
    mapping,
    mappingComplete,

    // Table statistics
    summary,
    occupiedTables,
    availableTables,
    attentionTables,
    cleaningTables,
    serviceDueTables,
    assignedTables,

    // Spatial layout
    worldDimensions,
    entranceWorldPosition,

    // Table lookup and selection
    getTable,
    getRawTable,
    selectedTableId,
    selectedTable,
    selectedFloorTable,
    selectedTableAlerts,
    selectTable,
    clearSelection,

    // Waiter accounts
    waiters,
    waitersLoading,
    waitersError,
    refreshWaiters,

    // Queue information
    queueCount,
    queue,
    queueLoading,
    queueError,
    queueDetailsCurrent,
    refreshQueue,

    // Connection state
    connected,
    connection,
    ready,
    loading,
    refreshing,
    lastTableUpdateAt,
    error,

    // Permissions
    isManager,
    isWaiter,
    canManageTables,
    canPerformActions,

    // Table actions
    pendingAction,
    actionError,
    validateAction,
    performAction,
    assignWaiter,
    markArrived,
    markServed,
    markCleaned,
    clearActionError,

    // Connection controls
    refresh,
    reconnect,
  };
}

export type UseTablesResult =
  ReturnType<typeof useTables>;

export default useTables;