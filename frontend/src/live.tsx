import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import type { ReactNode } from "react";

import { getToken } from "./api";
import { useAuth } from "./auth";

import { tableService } from "./services/table.service";
import { createWebSocketService } from "./services/websocket.service";

import { createInitialLiveState } from "./types/websocket.types";

import type {
  LiveState,
  WebSocketConnectionInfo,
} from "./types/websocket.types";

export interface LiveContextValue extends LiveState {
  refresh: () => Promise<void>;
  reconnect: () => void;
}

interface LiveProviderProps {
  children: ReactNode;
}

const POLL_INTERVAL = 2_000;
const LAYOUT_REFRESH_INTERVAL = 60_000;
const REQUEST_TIMEOUT = 10_000;

const LiveContext = createContext<LiveContextValue>({
  ...createInitialLiveState(),
  refresh: async () => {},
  reconnect: () => {},
});

export function useLive(): LiveContextValue {
  return useContext(LiveContext);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to retrieve restaurant information.";
}

function now(): string {
  return new Date().toISOString();
}

export function LiveProvider({ children }: LiveProviderProps) {
  const {
    user,
    ready: authReady,
    authEnabled,
  } = useAuth();

  const username = user?.username;
  const role = user?.role;

  const [state, setState] = useState<LiveState>(
    createInitialLiveState
  );

  const refreshRef = useRef<() => Promise<void>>(
    async () => {}
  );

  const reconnectRef = useRef<() => void>(() => {});

  const refresh = useCallback(async () => {
    await refreshRef.current();
  }, []);

  const reconnect = useCallback(() => {
    reconnectRef.current();
  }, []);

  useEffect(() => {
    setState(createInitialLiveState());

    if (!authReady) return;

    if (authEnabled && !username) {
      setState((previous) => ({
        ...previous,
        loading: false,
      }));

      return;
    }

    let disposed = false;
    let unauthorized = false;

    let tablesReceived = false;
    let alertsReceived = false;
    let layoutReceived = false;

    let socketTablesReceived = false;
    let socketAlertsReceived = false;

    let tableVersion = 0;
    let alertVersion = 0;
    let layoutVersion = 0;

    let refreshPromise: Promise<void> | null = null;
    let layoutPromise: Promise<void> | null = null;

    const activeRequests = new Set<AbortController>();

    function updateState(
      update: (previous: LiveState) => LiveState
    ) {
      if (!disposed) {
        setState(update);
      }
    }

    function updateReadiness() {
      const ready =
        tablesReceived &&
        alertsReceived &&
        layoutReceived;

      updateState((previous) => ({
        ...previous,
        ready,
        loading: false,
        error: ready ? null : previous.error,
      }));
    }

    function reportError(message: string) {
      updateState((previous) => ({
        ...previous,
        error: message,
        loading: false,
      }));
    }

    function abortRequests() {
      for (const controller of activeRequests) {
        controller.abort();
      }

      activeRequests.clear();
    }

    async function runRequest<T>(
      request: (signal: AbortSignal) => Promise<T>
    ): Promise<T> {
      const controller = new AbortController();

      activeRequests.add(controller);

      const timeout = window.setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT
      );

      try {
        return await request(controller.signal);
      } finally {
        window.clearTimeout(timeout);
        activeRequests.delete(controller);
      }
    }

    function refreshLayout(): Promise<void> {
      if (disposed || unauthorized) {
        return Promise.resolve();
      }

      if (layoutPromise) {
        return layoutPromise;
      }

      const version = ++layoutVersion;

      layoutPromise = (async () => {
        try {
          const layout = await runRequest(
            tableService.getLayout
          );

          if (
            disposed ||
            unauthorized ||
            version !== layoutVersion
          ) {
            return;
          }

          layoutReceived = true;

          updateState((previous) => ({
            ...previous,
            layout,
          }));

          updateReadiness();
        } catch (error) {
          if (!disposed && !unauthorized) {
            reportError(getErrorMessage(error));
          }
        } finally {
          layoutPromise = null;
        }
      })();

      return layoutPromise;
    }

    async function refreshTables() {
      if (disposed || unauthorized) return;

      const version = tableVersion;

      try {
        const response = await runRequest(
          tableService.getTables
        );

        if (
          disposed ||
          unauthorized ||
          version !== tableVersion
        ) {
          return;
        }

        tableVersion++;
        tablesReceived = true;

        updateState((previous) => ({
          ...previous,
          tables: response.tables,
          queueCount: response.queue_count,
          lastTableUpdateAt: now(),
        }));

        updateReadiness();
      } catch (error) {
        if (
          !disposed &&
          !unauthorized &&
          version === tableVersion
        ) {
          reportError(getErrorMessage(error));
        }
      }
    }

    async function refreshAlerts() {
      if (disposed || unauthorized) return;

      const version = alertVersion;

      try {
        const alerts = await runRequest(
          tableService.getAlerts
        );

        if (
          disposed ||
          unauthorized ||
          version !== alertVersion
        ) {
          return;
        }

        alertVersion++;
        alertsReceived = true;

        updateState((previous) => ({
          ...previous,
          alerts,
          lastAlertUpdateAt: now(),
        }));

        updateReadiness();
      } catch (error) {
        if (
          !disposed &&
          !unauthorized &&
          version === alertVersion
        ) {
          reportError(getErrorMessage(error));
        }
      }
    }

    // Keep one shared REST refresh active at a time.
    function refreshLiveData(
      force = false
    ): Promise<void> {
      if (
        disposed ||
        unauthorized ||
        !navigator.onLine
      ) {
        return Promise.resolve();
      }

      if (refreshPromise) {
        return refreshPromise;
      }

      const requests: Promise<void>[] = [];
      const connected = socketService.isConnected();

      if (
        force ||
        !connected ||
        !socketTablesReceived
      ) {
        requests.push(refreshTables());
      }

      if (
        force ||
        !connected ||
        !socketAlertsReceived
      ) {
        requests.push(refreshAlerts());
      }

      if (force || !layoutReceived) {
        requests.push(refreshLayout());
      }

      if (!requests.length) {
        return Promise.resolve();
      }

      refreshPromise = Promise.allSettled(requests)
        .then(() => {
          if (!disposed && !unauthorized) {
            updateReadiness();
          }
        })
        .finally(() => {
          refreshPromise = null;
        });

      return refreshPromise;
    }

    function updateConnection(
      connection: WebSocketConnectionInfo
    ) {
      if (disposed) return;

      if (!connection.connected) {
        socketTablesReceived = false;
        socketAlertsReceived = false;
      }

      updateState((previous) => ({
        ...previous,
        connected: connection.connected,
        connection,
      }));
    }

    // The shared service handles both local and production sockets.
    const socketService = createWebSocketService(
      {
        autoReconnect: true,

        getToken: () =>
          authEnabled ? getToken() : null,
      },

      {
        onConnectionChange: updateConnection,

        onOpen: () => {
          if (disposed || unauthorized) return;

          socketTablesReceived = false;
          socketAlertsReceived = false;

          void refreshLiveData();
        },

        onTables: (message) => {
          if (disposed || unauthorized) return;

          tableVersion++;
          tablesReceived = true;
          socketTablesReceived = true;

          updateState((previous) => ({
            ...previous,
            tables: message.data,
            queueCount: message.queue_count,
            lastTableUpdateAt: now(),
          }));

          updateReadiness();
        },

        onAlerts: (message) => {
          if (disposed || unauthorized) return;

          alertVersion++;
          alertsReceived = true;
          socketAlertsReceived = true;

          updateState((previous) => ({
            ...previous,
            alerts: message.data,
            lastAlertUpdateAt: now(),
          }));

          updateReadiness();
        },

        onInvalidMessage: (reason) => {
          if (import.meta.env.DEV) {
            console.warn(
              "TableSense live message rejected:",
              reason
            );
          }
        },

        onError: () => {
          if (disposed || unauthorized) return;

          void refreshLiveData();
        },

        onClose: () => {
          if (
            disposed ||
            unauthorized ||
            socketService.getConnectionInfo().state ===
              "unauthorized"
          ) {
            return;
          }

          socketTablesReceived = false;
          socketAlertsReceived = false;

          void refreshLiveData();
        },

        onUnauthorized: () => {
          if (disposed) return;

          unauthorized = true;

          tableVersion++;
          alertVersion++;
          layoutVersion++;

          abortRequests();

          reportError(
            "Your live session is unauthorized."
          );
        },
      }
    );

    function connect() {
      if (
        disposed ||
        unauthorized ||
        !navigator.onLine
      ) {
        return;
      }

      if (authEnabled && !getToken()) {
        unauthorized = true;

        abortRequests();

        updateState((previous) => ({
          ...previous,
          connected: false,
          loading: false,
          error: "Authentication is required.",

          connection: {
            ...previous.connection,
            state: "unauthorized",
            connected: false,
            error: "Authentication is required.",
          },
        }));

        return;
      }

      if (!socketService.isActive()) {
        socketService.connect();
      }
    }

    refreshRef.current = () =>
      refreshLiveData(true);

    reconnectRef.current = () => {
      if (disposed) return;

      unauthorized = false;

      socketTablesReceived = false;
      socketAlertsReceived = false;

      socketService.disconnect();

      connect();

      void refreshLiveData(true);
    };

    function handleOnline() {
      if (disposed || unauthorized) return;

      if (!socketService.isConnected()) {
        socketService.disconnect();
        connect();
      }

      void refreshLiveData();
    }

    function handleOffline() {
      if (disposed) return;

      socketService.disconnect();

      socketTablesReceived = false;
      socketAlertsReceived = false;

      tableVersion++;
      alertVersion++;
      layoutVersion++;

      abortRequests();

      updateState((previous) => ({
        ...previous,
        connected: false,

        connection: {
          ...previous.connection,
          state: "disconnected",
          connected: false,
          lastDisconnectedAt: now(),
          error: "The browser is offline.",
        },
      }));
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    if (navigator.onLine) {
      connect();
      void refreshLiveData(true);
    } else {
      handleOffline();
    }

    // Poll only when WebSocket snapshots are unavailable.
    const pollTimer = window.setInterval(() => {
      if (
        !disposed &&
        !unauthorized &&
        navigator.onLine
      ) {
        void refreshLiveData();
      }
    }, POLL_INTERVAL);

    // Layout changes are still retrieved from the backend.
    const layoutTimer = window.setInterval(() => {
      if (
        !disposed &&
        !unauthorized &&
        navigator.onLine
      ) {
        void refreshLayout();
      }
    }, LAYOUT_REFRESH_INTERVAL);

    return () => {
      disposed = true;

      tableVersion++;
      alertVersion++;
      layoutVersion++;

      window.clearInterval(pollTimer);
      window.clearInterval(layoutTimer);

      window.removeEventListener(
        "online",
        handleOnline
      );

      window.removeEventListener(
        "offline",
        handleOffline
      );

      abortRequests();
      socketService.destroy();

      refreshRef.current = async () => {};
      reconnectRef.current = () => {};
    };
  }, [
    authReady,
    authEnabled,
    username,
    role,
  ]);

  return (
    <LiveContext.Provider
      value={{
        ...state,
        refresh,
        reconnect,
      }}
    >
      {children}
    </LiveContext.Provider>
  );
}

export default LiveProvider;