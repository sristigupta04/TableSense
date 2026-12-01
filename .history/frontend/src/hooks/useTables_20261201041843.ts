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

import type {
  QueueInfo,
  Waiter,
} from "../types";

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


// Hook configuration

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


// Prevent duplicate actions on the same table.

const activeTableActions = new Set<string>();


// Shared error handling

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (error instanceof Error) {
    return error.message || fallback;
  }

  if (typeof error === "string") {
    return error || fallback;
  }

  return fallback;
}

function isAbortError(
  error: unknown
): boolean {
  return (
    error instanceof Error &&
    error.name === "AbortError"
  );
}


// Main restaurant hook

export function useTables(
  options: UseTablesOptions = {}
) {
  const {
    loadWaiters = false,
  } = options;

  const {
    user,
    authEnabled,
  } = useAuth();

  const live = useLive();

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
  } = live;


  // Component lifecycle

  const mountedRef = useRef(false);

  const actionLock = useRef(false);
  const refreshLock = useRef(false);

  const waitersController =
    useRef<AbortController | null>(null);

  const queueController =
    useRef<AbortController | null>(null);

  const actionController =
    useRef<AbortController | null>(null);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      waitersController.current?.abort();
      queueController.current?.abort();
      actionController.current?.abort();
    };
  }, []);


  // User permissions

  const isManager =
    user?.role === "manager";

  const isWaiter =
    user?.role === "waiter";

  const canManageTables =
    !authEnabled || isManager;

  const canPerformActions =
    !authEnabled || isManager || isWaiter;


  // Local UI state

  const [
    selectedTableId,
    setSelectedTableId,
  ] = useState<string | null>(null);

  const [
    waiters,
    setWaiters,
  ] = useState<RestaurantWaiter[]>([]);

  const [
    waitersLoading,
    setWaitersLoading,
  ] = useState(false);

  const [
    waitersError,
    setWaitersError,
  ] = useState<string | null>(null);

  const [
    queue,
    setQueue,
  ] = useState<QueueInfo | null>(null);

  const [
    queueLoading,
    setQueueLoading,
  ] = useState(false);

  const [
    queueError,
    setQueueError,
  ] = useState<string | null>(null);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [
    pendingAction,
    setPendingAction,
  ] = useState<PendingTableAction | null>(
    null
  );

  const [
    actionError,
    setActionError,
  ] = useState<string | null>(null);


  // Map live backend data to frontend table models.

  const mapping = useMemo(() => {
    return mapRestaurantTables(
      liveTables,
      layout
    );
  }, [liveTables, layout]);

  const tables = mapping.tables;
  const floorTables = mapping.floorTables;

  const restaurantLayout = useMemo(() => {
return layout
  ? mapRestaurantLayout(layout)
  : null;
  }, [layout]);

  const mappingComplete = useMemo(() => {
    return (
      layout !== null &&
      restaurantLayout !== null &&
      mapping.missingLayoutTableIds.length === 0 &&
      mapping.missingLiveTableIds.length === 0 &&
      mapping.duplicateLiveTableIds.length === 0 &&
      mapping.duplicateLayoutTableIds.length === 0 &&
      mapping.invalidLayoutTableIds.length === 0
    );
  }, [layout, restaurantLayout, mapping]);


  // Restaurant statistics

  const summary = useMemo(() => {
    return summarizeRestaurantTables(tables);
  }, [tables]);

  const occupiedTables = useMemo(() => {
    return tables.filter(isOccupiedTable);
  }, [tables]);

  const availableTables = useMemo(() => {
    return tables.filter(isAvailableTable);
  }, [tables]);

  const attentionTables = useMemo(() => {
    return tables.filter(
      tableRequiresAttention
    );
  }, [tables]);

  const cleaningTables = useMemo(() => {
    return tables.filter(
      (table) =>
        table.state === "NEEDS_CLEARING"
    );
  }, [tables]);

  const serviceDueTables = useMemo(() => {
    return tables.filter(
      (table) =>
        table.state === "SERVICE_DUE" ||
        table.serviceDue === true
    );
  }, [tables]);

  const assignedTables = useMemo(() => {
    return tables.filter(
      (table) => Boolean(table.waiter)
    );
  }, [tables]);


  // Table lookup

  const tableMap = useMemo(() => {
    return new Map(
      tables.map((table) => [
        table.id,
        table,
      ])
    );
  }, [tables]);

  const rawTableMap = useMemo(() => {
    return new Map(
      liveTables.map((table) => [
        table.table_id,
        table,
      ])
    );
  }, [liveTables]);

  const getTable = useCallback(
    (tableId: string) => {
      return tableMap.get(tableId) ?? null;
    },
    [tableMap]
  );

  const getRawTable = useCallback(
    (tableId: string) => {
      return rawTableMap.get(tableId) ?? null;
    },
    [rawTableMap]
  );


  // Selected table

  const selectedTable = useMemo(() => {
    if (!selectedTableId) {
      return null;
    }

    return (
      tableMap.get(selectedTableId) ??
      null
    );
  }, [selectedTableId, tableMap]);

  const selectedFloorTable = useMemo(() => {
    if (!selectedTableId) {
      return null;
    }

    return (
      floorTables.find(
        (table) =>
          table.id === selectedTableId
      ) ?? null
    );
  }, [floorTables, selectedTableId]);

  const selectedTableAlerts = useMemo(() => {
    if (!selectedTableId) {
      return [];
    }

    return getTableAlerts(
      alerts,
      selectedTableId
    );
  }, [alerts, selectedTableId]);

  const selectTable = useCallback(
    (table: string | RestaurantTable) => {
      const tableId =
        typeof table === "string"
          ? table
          : table.id;

      if (!tableMap.has(tableId)) {
        return;
      }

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
    }
  }, [
    ready,
    selectedTableId,
    tableMap,
  ]);


  // 3D restaurant dimensions

  const worldDimensions = useMemo(() => {
    if (!restaurantLayout) {
      return null;
    }

    return getWorldDimensions(
      restaurantLayout
    );
  }, [restaurantLayout]);

  const entranceWorldPosition =
    useMemo(() => {
      if (
        !restaurantLayout ||
        !worldDimensions
      ) {
        return null;
      }

      return getEntranceWorldPosition(
        restaurantLayout,
        worldDimensions
      );
    }, [
      restaurantLayout,
      worldDimensions,
    ]);


  // Load actual waiter accounts from the backend.

  const refreshWaiters = useCallback(
    async (): Promise<void> => {
      if (!canManageTables) {
        waitersController.current?.abort();

        setWaiters([]);
        setWaitersLoading(false);
        setWaitersError(null);

        return;
      }

      waitersController.current?.abort();

      const controller =
        new AbortController();

      waitersController.current =
        controller;

      setWaitersLoading(true);
      setWaitersError(null);

      const timeout = window.setTimeout(
        () => controller.abort(),
        10000
      );

      try {
        const response = await api<Waiter[]>(
          "/api/waiters",
          {
            signal: controller.signal,
          }
        );

        if (
          !Array.isArray(response) ||
          !response.every(
            (waiter) =>
              waiter &&
              typeof waiter.username ===
                "string" &&
              waiter.username.trim().length > 0
          )
        ) {
          throw new Error(
            "Invalid waiter response."
          );
        }

        const uniqueWaiters =
          new Map<string, RestaurantWaiter>();

        for (const waiter of response) {
          uniqueWaiters.set(
            waiter.username,
            mapRestaurantWaiter(waiter)
          );
        }

        if (
          mountedRef.current &&
          !controller.signal.aborted &&
          waitersController.current ===
            controller
        ) {
          setWaiters([
            ...uniqueWaiters.values(),
          ]);
        }
      } catch (error) {
        if (
          mountedRef.current &&
          waitersController.current ===
            controller
        ) {
          setWaitersError(
            isAbortError(error)
              ? "Waiter request timed out."
              : getErrorMessage(
                  error,
                  "Unable to load waiters."
                )
          );
        }
      } finally {
        window.clearTimeout(timeout);

        if (
          waitersController.current ===
          controller
        ) {
          waitersController.current = null;

          if (mountedRef.current) {
            setWaitersLoading(false);
          }
        }
      }
    },
    [canManageTables]
  );

  useEffect(() => {
    if (loadWaiters && canManageTables) {
      void refreshWaiters();
    } else {
      waitersController.current?.abort();
      waitersController.current = null;

      setWaiters([]);
      setWaitersLoading(false);
      setWaitersError(null);
    }
  }, [
    loadWaiters,
    canManageTables,
    refreshWaiters,
  ]);


  // Queue details from the backend

  const refreshQueue = useCallback(
    async (): Promise<void> => {
      queueController.current?.abort();

      const controller =
        new AbortController();

      queueController.current =
        controller;

      setQueueLoading(true);
      setQueueError(null);

      const timeout = window.setTimeout(
        () => controller.abort(),
        10000
      );

      try {
        const response =
          await api<QueueInfo>(
            "/api/queue",
            {
              signal: controller.signal,
            }
          );

        if (
          !response ||
          typeof response.queue_count !==
            "number" ||
          !Number.isFinite(
            response.queue_count
          ) ||
          response.queue_count < 0 ||
          !(
            response.next_free_table === null ||
            typeof response.next_free_table ===
              "string"
          ) ||
          !(
            response.eta_minutes === null ||
            (
              typeof response.eta_minutes ===
                "number" &&
              Number.isFinite(
                response.eta_minutes
              )
            )
          ) ||
          typeof response.median_dining_minutes !==
            "number" ||
          !Number.isFinite(
            response.median_dining_minutes
          )
        ) {
          throw new Error(
            "Invalid queue response."
          );
        }

        if (
          mountedRef.current &&
          !controller.signal.aborted &&
          queueController.current ===
            controller
        ) {
          setQueue(response);
        }
      } catch (error) {
        if (
          mountedRef.current &&
          queueController.current ===
            controller
        ) {
          setQueueError(
            isAbortError(error)
              ? "Queue request timed out."
              : getErrorMessage(
                  error,
                  "Unable to load queue details."
                )
          );
        }
      } finally {
        window.clearTimeout(timeout);

        if (
          queueController.current ===
          controller
        ) {
          queueController.current = null;

          if (mountedRef.current) {
            setQueueLoading(false);
          }
        }
      }
    },
    []
  );

  const queueDetailsCurrent =
    queue !== null &&
    queueError === null &&
    !queueLoading &&
    queue.queue_count === queueCount;


  // Validate service actions before sending requests.

  const validateAction = useCallback(
    (
      tableId: string,
      action: TableAction,
      waiterUsername?: string
    ): string | null => {
      if (!ready) {
        return "Restaurant data is not ready.";
      }

      if (!connected) {
        return "Live connection is unavailable.";
      }

      if (!canPerformActions) {
        return "You do not have permission.";
      }

      const table = getTable(tableId);
      const rawTable = getRawTable(tableId);

      if (!table || !rawTable) {
        return "Table information is unavailable.";
      }

      const occupied =
        rawTable.raw_state === "OCCUPIED" ||
        rawTable.raw_state === "SERVICE_DUE" ||
        rawTable.raw_state === "EATING";

      switch (action) {
        case "assign": {
          if (!canManageTables) {
            return "Only managers can assign waiters.";
          }

          if (!occupied) {
            return "The table is not occupied.";
          }

          if (!waiterUsername?.trim()) {
            return "Please select a waiter.";
          }

          const validWaiter = waiters.some(
            (waiter) =>
              waiter.username === waiterUsername
          );

          if (!validWaiter) {
            return "Selected waiter is unavailable.";
          }

          if (
            rawTable.assigned_waiter ===
            waiterUsername
          ) {
            return "This waiter is already assigned.";
          }

          return null;
        }

        case "arrived": {
          if (!occupied) {
            return "The table is not occupied.";
          }

          if (rawTable.waiter_arrived_at) {
            return "Waiter arrival is already recorded.";
          }

          if (
            authEnabled &&
            isWaiter &&
            rawTable.assigned_waiter !==
              user?.username
          ) {
            return "This table is not assigned to you.";
          }

          return null;
        }

        case "served": {
          if (!occupied) {
            return "The table is not occupied.";
          }

          if (rawTable.served) {
            return "This table is already served.";
          }

          if (
            authEnabled &&
            isWaiter &&
            rawTable.assigned_waiter !==
              user?.username
          ) {
            return "This table is not assigned to you.";
          }

          return null;
        }

        case "cleaned": {
          if (
            table.state !== "NEEDS_CLEARING"
          ) {
            return "This table does not require cleaning.";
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
      waiters,
      authEnabled,
      isWaiter,
      user?.username,
    ]
  );


  // Perform table actions using actual backend endpoints.

  const performAction = useCallback(
    async (
      tableId: string,
      action: TableAction,
      waiterUsername?: string
    ): Promise<TableActionResult> => {
      if (
        actionLock.current ||
        activeTableActions.has(tableId)
      ) {
        return {
          ok: false,
          error: "A table action is already running.",
        };
      }

      const validationError =
        validateAction(
          tableId,
          action,
          waiterUsername
        );

      if (validationError) {
        setActionError(validationError);

        return {
          ok: false,
          error: validationError,
        };
      }

      actionLock.current = true;

      activeTableActions.add(tableId);

      setPendingAction({
        tableId,
        action,
      });

      setActionError(null);

      const controller =
        new AbortController();

      actionController.current =
        controller;

      const timeout = window.setTimeout(
        () => controller.abort(),
        15000
      );

      try {
        const endpoint =
          `/api/tables/${encodeURIComponent(tableId)}/${action}`;

        const response = await api<{
          ok: boolean;
        }>(
          endpoint,
          {
            method: "POST",

            body:
              action === "assign"
                ? {
                    waiter_username:
                      waiterUsername,
                  }
                : undefined,

            signal: controller.signal,
          }
        );

        if (response?.ok !== true) {
          throw new Error(
            "The backend did not confirm the action."
          );
        }

        window.clearTimeout(timeout);

        // The backend remains the source of truth.
        // Do not manually change AI-generated table states.

        if (mountedRef.current) {
          try {
            await live.refresh();
          } catch {
            if (mountedRef.current) {
              setActionError(
                "Action completed, but live data could not be refreshed."
              );
            }
          }
        }

        return {
          ok: true,
          tableId,
          action,
        };
      } catch (error) {
        const message = isAbortError(error)
          ? "Request timed out. Refresh the table before retrying."
          : getErrorMessage(
              error,
              "Unable to complete the table action."
            );

        if (mountedRef.current) {
          setActionError(message);
        }

        return {
          ok: false,
          error: message,
        };
      } finally {
        window.clearTimeout(timeout);

        actionLock.current = false;

        activeTableActions.delete(tableId);

        if (
          actionController.current ===
          controller
        ) {
          actionController.current = null;
        }

        if (mountedRef.current) {
          setPendingAction(null);
        }
      }
    },
    [
      validateAction,
      live.refresh,
    ]
  );


  // Individual service actions

  const assignWaiter = useCallback(
    (
      tableId: string,
      waiterUsername: string
    ) => {
      return performAction(
        tableId,
        "assign",
        waiterUsername
      );
    },
    [performAction]
  );

  const markArrived = useCallback(
    (tableId: string) => {
      return performAction(
        tableId,
        "arrived"
      );
    },
    [performAction]
  );

  const markServed = useCallback(
    (tableId: string) => {
      return performAction(
        tableId,
        "served"
      );
    },
    [performAction]
  );

  const markCleaned = useCallback(
    (tableId: string) => {
      return performAction(
        tableId,
        "cleaned"
      );
    },
    [performAction]
  );

  const clearActionError =
    useCallback(() => {
      setActionError(null);
    }, []);


  // Refresh restaurant data.

  const refresh = useCallback(
    async (): Promise<void> => {
      if (refreshLock.current) {
        return;
      }

      refreshLock.current = true;

      setRefreshing(true);

      try {
        const requests: Promise<void>[] = [
          live.refresh(),
          refreshQueue(),
        ];

        if (
          loadWaiters &&
          canManageTables
        ) {
          requests.push(
            refreshWaiters()
          );
        }

        await Promise.allSettled(requests);
      } finally {
        refreshLock.current = false;

        if (mountedRef.current) {
          setRefreshing(false);
        }
      }
    },
    [
      live.refresh,
      refreshQueue,
      refreshWaiters,
      loadWaiters,
      canManageTables,
    ]
  );


  // Reconnect the existing WebSocket provider.
  // This hook does not create another connection.

  const reconnect = useCallback(() => {
    live.reconnect();
  }, [live.reconnect]);


  // Public hook interface

  return {
    // Backend data
    liveTables,
    layout,
    alerts,

    // Restaurant data
    tables,
    floorTables,
    restaurantLayout,
    mapping,
    mappingComplete,

    // Statistics
    summary,
    occupiedTables,
    availableTables,
    attentionTables,
    cleaningTables,
    serviceDueTables,
    assignedTables,

    // 3D layout
    worldDimensions,
    entranceWorldPosition,

    // Table lookup
    getTable,
    getRawTable,

    // Selection
    selectedTableId,
    selectedTable,
    selectedFloorTable,
    selectedTableAlerts,
    selectTable,
    clearSelection,

    // Waiters
    waiters,
    waitersLoading,
    waitersError,
    refreshWaiters,

    // Queue
    queueCount,
    queue,
    queueLoading,
    queueError,
    queueDetailsCurrent,
    refreshQueue,

    // Live connection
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