import type {
  Table,
  TableSnapshot,
  Alert,
  AlertLevel,
  TState,
  Layout,
} from "../types";


// Existing backend WebSocket configuration.

export const WEBSOCKET_CONFIG = {
  path: "/ws",

  heartbeatMessage: "ping",
  heartbeatInterval: 25_000,

  initialReconnectDelay: 1_000,
  maxReconnectDelay: 10_000,

  unauthorizedCloseCode: 4401,
} as const;


// Frontend connection lifecycle.

export type WebSocketConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "unauthorized"
  | "error";


// Complete table snapshot with the latest queue count.

export interface TablesMessage {
  type: "tables";

  data: Table[];

  queue_count: number;
}


// Current backend snapshot with waiter assignment fields.

export interface TableSnapshotMessage
  extends TablesMessage {
  data: TableSnapshot[];
}


// Active restaurant alerts.

export interface AlertsMessage {
  type: "alerts";

  data: Alert[];
}


// Messages supported by the existing Python backend.

export type WebSocketMessage =
  | TablesMessage
  | AlertsMessage;


// The existing backend accepts plain text heartbeat messages.

export type WebSocketClientMessage = "ping";


// Connection information maintained by the frontend.

export interface WebSocketConnectionInfo {
  state: WebSocketConnectionState;

  connected: boolean;

  reconnectAttempts: number;

  lastConnectedAt: string | null;
  lastDisconnectedAt: string | null;
  lastMessageAt: string | null;

  closeCode: number | null;
  error: string | null;
}


// Preserve the original useLive() interface.

export interface LiveData {
  tables: Table[];
  alerts: Alert[];

  queueCount: number;

  layout: Layout | null;

  connected: boolean;
}


// Extended state for the upcoming LiveProvider.

export interface LiveState extends LiveData {
  connection: WebSocketConnectionInfo;

  ready: boolean;
  loading: boolean;

  lastTableUpdateAt: string | null;
  lastAlertUpdateAt: string | null;

  error: string | null;
}


// WebSocket service configuration.

export interface WebSocketOptions {
  url?: string;

  getToken?: () => string | null;

  heartbeatInterval?: number;

  initialReconnectDelay?: number;
  maxReconnectDelay?: number;

  autoReconnect?: boolean;
}


// WebSocket service event handlers.

export interface WebSocketHandlers {
  onMessage?: (message: WebSocketMessage) => void;

  onTables?: (message: TablesMessage) => void;

  onAlerts?: (message: AlertsMessage) => void;

  onConnectionChange?: (
    connection: WebSocketConnectionInfo
  ) => void;

  onOpen?: () => void;

  onClose?: (event: CloseEvent) => void;

  onError?: (error: Error) => void;

  onUnauthorized?: () => void;

  onInvalidMessage?: (reason: string) => void;
}


// Runtime message validation.

const TABLE_STATES: ReadonlySet<TState> = new Set([
  "FREE",
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
  "NEEDS_CLEARING",
  "READY",
]);

const ALERT_LEVELS: ReadonlySet<AlertLevel> = new Set([
  "info",
  "warning",
  "critical",
]);


function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}


function isNonEmptyString(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}


function isNullableString(
  value: unknown
): value is string | null {
  return (
    value === null ||
    typeof value === "string"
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


function isNonNegativeInteger(
  value: unknown
): value is number {
  return (
    isNonNegativeNumber(value) &&
    Number.isInteger(value)
  );
}


function isConfidence(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}


export function isTableState(
  value: unknown
): value is TState {
  return (
    typeof value === "string" &&
    TABLE_STATES.has(value as TState)
  );
}


export function isAlertLevel(
  value: unknown
): value is AlertLevel {
  return (
    typeof value === "string" &&
    ALERT_LEVELS.has(value as AlertLevel)
  );
}


// Validate table data without modifying the original payload.
// Waiter fields remain optional for legacy compatibility.

export function isTable(
  value: unknown
): value is Table {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isNonEmptyString(value.table_id) &&

    isTableState(value.state) &&
    isTableState(value.raw_state) &&

    isNullableString(value.since) &&
    isNullableString(value.seated_since) &&

    isNonNegativeNumber(value.seated_seconds) &&

    typeof value.service_due === "boolean" &&
    typeof value.served === "boolean" &&

    isNonNegativeInteger(value.people_count) &&

    typeof value.dishes_detected === "boolean" &&

    isConfidence(value.confidence) &&

    (
      value.assigned_waiter === undefined ||
      isNullableString(value.assigned_waiter)
    ) &&

    (
      value.waiter_arrived_at === undefined ||
      isNullableString(value.waiter_arrived_at)
    ) &&

    (
      value.response_remaining_seconds === undefined ||
      isNonNegativeNumber(
        value.response_remaining_seconds
      )
    )
  );
}


// Validate the complete current backend table snapshot.

export function isTableSnapshot(
  value: unknown
): value is TableSnapshot {
  if (!isTable(value)) {
    return false;
  }

  return (
    isNullableString(value.assigned_waiter) &&

    isNullableString(value.waiter_arrived_at) &&

    isNonNegativeNumber(
      value.response_remaining_seconds
    )
  );
}


// Validate existing backend alert records.

export function isAlert(
  value: unknown
): value is Alert {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isNonNegativeInteger(value.id) &&

    isNonEmptyString(value.type) &&

    isAlertLevel(value.level) &&

    typeof value.role === "string" &&

    typeof value.table_id === "string" &&

    typeof value.message === "string" &&

    isNonEmptyString(value.ts) &&

    typeof value.resolved === "boolean"
  );
}


// Duplicate table IDs would cause incorrect layout mapping.

function hasUniqueTableIds(
  tables: Table[]
): boolean {
  const ids = new Set<string>();

  for (const table of tables) {
    if (ids.has(table.table_id)) {
      return false;
    }

    ids.add(table.table_id);
  }

  return true;
}


// Validate table and queue messages together.

export function isTablesMessage(
  value: unknown
): value is TablesMessage {
  if (
    !isRecord(value) ||
    value.type !== "tables" ||
    !Array.isArray(value.data)
  ) {
    return false;
  }

  if (!value.data.every(isTable)) {
    return false;
  }

  return (
    hasUniqueTableIds(value.data) &&

    isNonNegativeInteger(value.queue_count)
  );
}


export function isTableSnapshotMessage(
  value: unknown
): value is TableSnapshotMessage {
  return (
    isTablesMessage(value) &&
    value.data.every(isTableSnapshot)
  );
}


// Empty alert arrays are valid backend messages.

export function isAlertsMessage(
  value: unknown
): value is AlertsMessage {
  return (
    isRecord(value) &&

    value.type === "alerts" &&

    Array.isArray(value.data) &&

    value.data.every(isAlert)
  );
}


export function isWebSocketMessage(
  value: unknown
): value is WebSocketMessage {
  return (
    isTablesMessage(value) ||
    isAlertsMessage(value)
  );
}


// Message parsing results.

export type WebSocketParseErrorCode =
  | "INVALID_FORMAT"
  | "INVALID_JSON"
  | "INVALID_PAYLOAD"
  | "UNSUPPORTED_MESSAGE_TYPE";


export interface WebSocketParseSuccess {
  ok: true;

  message: WebSocketMessage;
}


export interface WebSocketParseFailure {
  ok: false;

  code: WebSocketParseErrorCode;

  reason: string;
}


export type WebSocketParseResult =
  | WebSocketParseSuccess
  | WebSocketParseFailure;


// Parse incoming WebSocket text safely.
// Invalid messages must not overwrite valid live data.

export function parseWebSocketMessage(
  raw: unknown
): WebSocketParseResult {
  if (typeof raw !== "string") {
    return {
      ok: false,
      code: "INVALID_FORMAT",
      reason: "Expected a WebSocket text message.",
    };
  }

  let payload: unknown;

  try {
    payload = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      code: "INVALID_JSON",
      reason: "The WebSocket message contains invalid JSON.",
    };
  }

  if (!isRecord(payload)) {
    return {
      ok: false,
      code: "INVALID_PAYLOAD",
      reason: "Expected a WebSocket message object.",
    };
  }

  switch (payload.type) {
    case "tables": {
      if (!isTablesMessage(payload)) {
        return {
          ok: false,
          code: "INVALID_PAYLOAD",
          reason: "Invalid table snapshot or queue count.",
        };
      }

      return {
        ok: true,
        message: payload,
      };
    }

    case "alerts": {
      if (!isAlertsMessage(payload)) {
        return {
          ok: false,
          code: "INVALID_PAYLOAD",
          reason: "Invalid restaurant alert data.",
        };
      }

      return {
        ok: true,
        message: payload,
      };
    }

    default:
      return {
        ok: false,
        code: "UNSUPPORTED_MESSAGE_TYPE",
        reason: "Unsupported WebSocket message type.",
      };
  }
}


// Create a fresh connection state for each provider instance.

export function createInitialConnectionInfo():
  WebSocketConnectionInfo {
  return {
    state: "idle",

    connected: false,

    reconnectAttempts: 0,

    lastConnectedAt: null,
    lastDisconnectedAt: null,
    lastMessageAt: null,

    closeCode: null,
    error: null,
  };
}


// Preserve the original frontend's initial state.
// The ready flag distinguishes initial values from received data.

export function createInitialLiveState(): LiveState {
  return {
    tables: [],
    alerts: [],

    queueCount: 0,

    layout: null,

    connected: false,

    connection: createInitialConnectionInfo(),

    ready: false,
    loading: true,

    lastTableUpdateAt: null,
    lastAlertUpdateAt: null,

    error: null,
  };
}


// Connection status labels for the frontend interface.

export const CONNECTION_STATE_LABELS:
  Record<WebSocketConnectionState, string> = {
    idle: "Not connected",

    connecting: "Connecting",

    connected: "Connected",

    reconnecting: "Reconnecting",

    disconnected: "Disconnected",

    unauthorized: "Session expired",

    error: "Connection error",
  };


export function getConnectionLabel(
  state: WebSocketConnectionState
): string {
  return CONNECTION_STATE_LABELS[state];
}


// Compatibility aliases for upcoming frontend services.

export type LiveMessage = WebSocketMessage;

export type Live = LiveData;

export type ConnectionStatus =
  WebSocketConnectionState;