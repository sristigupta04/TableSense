import { api } from "./api";

import {
  isAlert,
  isTableSnapshot,
} from "../types/websocket.types";

import type {
  Alert,
  Table,
  TableSnapshot,
  TablesResponse,
  Layout,
  LayoutPoint,
  LayoutTable,
  QueueInfo,
  Waiter,
  AssignWaiterRequest,
  TableServiceAction,
} from "../types";

import type {
  RestaurantTable,
  FloorTable,
} from "../types/table.types";


// API endpoints

const API_PATHS = {
  tables: "/api/tables",
  layout: "/api/layout",
  alerts: "/api/alerts",
  queue: "/api/queue",
  waiters: "/api/waiters",
} as const;


// Response types

export interface TableActionResponse {
  ok: true;
  by: string;
}

export interface AssignWaiterResponse {
  ok: true;
  table_id: string;
  assigned_waiter: string;
  assigned_by: string;
}

export interface WaiterArrivedResponse {
  ok: true;
  table_id: string;
  arrived_at: string;
  by: string;
}

export interface RestaurantSnapshot {
  tables: TableSnapshot[];
  layout: Layout;
  alerts: Alert[];
  queue: QueueInfo;
  queueCount: number;
}

export interface MappedRestaurantTable
  extends RestaurantTable {
  rawState: Table["raw_state"];
  dishesPresent: boolean;
  reportedConfidence: number;
  served: boolean;
  serviceDue: boolean;
  seatedSince: string | null;
  seatedSeconds: number;
  waiterArrivedAt: string | null | undefined;
  responseRemainingSeconds: number | undefined;
}

export type MappedFloorTable =
  MappedRestaurantTable & FloorTable;

export interface RestaurantLayoutMapping {
  tables: MappedRestaurantTable[];
  floorTables: MappedFloorTable[];
  unmappedTableIds: string[];
  layoutWidth: number;
  layoutHeight: number;
  entrance: LayoutPoint;
}


// Custom service error

export class TableServiceError extends Error {
  readonly endpoint: string;

  constructor(message: string, endpoint: string) {
    super(message);

    this.name = "TableServiceError";
    this.endpoint = endpoint;
  }
}


// Validation helpers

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

function isFiniteNumber(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

function isNonNegativeNumber(
  value: unknown
): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isNonNegativeInteger(
  value: unknown
): value is number {
  return (
    isNonNegativeNumber(value) &&
    Number.isInteger(value)
  );
}

function isPositiveNumber(
  value: unknown
): value is number {
  return isFiniteNumber(value) && value > 0;
}

function isNullableString(
  value: unknown
): value is string | null {
  return value === null || typeof value === "string";
}

function hasUniqueIds(ids: string[]): boolean {
  return new Set(ids).size === ids.length;
}


// Layout validation

export function isLayoutPoint(
  value: unknown
): value is LayoutPoint {
  return (
    isRecord(value) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y)
  );
}

export function isLayoutTable(
  value: unknown
): value is LayoutTable {
  return (
    isRecord(value) &&
    isNonEmptyString(value.id) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    (value.shape === "round" || value.shape === "rect") &&
    isNonNegativeInteger(value.seats)
  );
}

export function isLayout(
  value: unknown
): value is Layout {
  if (
    !isRecord(value) ||
    !isPositiveNumber(value.width) ||
    !isPositiveNumber(value.height) ||
    !isLayoutPoint(value.door) ||
    !Array.isArray(value.tables) ||
    !value.tables.every(isLayoutTable)
  ) {
    return false;
  }

  return hasUniqueIds(
    value.tables.map((table) => table.id)
  );
}


// Backend response validation

export function isTablesResponse(
  value: unknown
): value is TablesResponse {
  if (
    !isRecord(value) ||
    !Array.isArray(value.tables) ||
    !value.tables.every(isTableSnapshot) ||
    !isNonNegativeInteger(value.queue_count)
  ) {
    return false;
  }

  return hasUniqueIds(
    value.tables.map((table) => table.table_id)
  );
}

export function isQueueInfo(
  value: unknown
): value is QueueInfo {
  return (
    isRecord(value) &&
    isNonNegativeInteger(value.queue_count) &&
    isNullableString(value.next_free_table) &&
    (
      value.eta_minutes === null ||
      isNonNegativeNumber(value.eta_minutes)
    ) &&
    isNonNegativeNumber(value.median_dining_minutes)
  );
}

export function isWaiter(
  value: unknown
): value is Waiter {
  return (
    isRecord(value) &&
    isNonEmptyString(value.username)
  );
}

export function isWaitersResponse(
  value: unknown
): value is Waiter[] {
  return (
    Array.isArray(value) &&
    value.every(isWaiter) &&
    hasUniqueIds(
      value.map((waiter) => waiter.username)
    )
  );
}

export function isAlertsResponse(
  value: unknown
): value is Alert[] {
  return Array.isArray(value) && value.every(isAlert);
}


// Table action response validation

function isTableActionResponse(
  value: unknown
): value is TableActionResponse {
  return (
    isRecord(value) &&
    value.ok === true &&
    isNonEmptyString(value.by)
  );
}

function isAssignWaiterResponse(
  value: unknown
): value is AssignWaiterResponse {
  return (
    isRecord(value) &&
    value.ok === true &&
    isNonEmptyString(value.table_id) &&
    isNonEmptyString(value.assigned_waiter) &&
    isNonEmptyString(value.assigned_by)
  );
}

function isWaiterArrivedResponse(
  value: unknown
): value is WaiterArrivedResponse {
  return (
    isRecord(value) &&
    value.ok === true &&
    isNonEmptyString(value.table_id) &&
    isNonEmptyString(value.arrived_at) &&
    isNonEmptyString(value.by)
  );
}


// Send a request and validate the backend response.

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(
  endpoint: string,
  validate: (value: unknown) => value is T,
  options: RequestOptions = {}
): Promise<T> {
  const response = await api<unknown>(endpoint, {
    method: options.method ?? "GET",
    body: options.body,
    signal: options.signal,
  });

  if (!validate(response)) {
    throw new TableServiceError(
      `Invalid response received from ${endpoint}.`,
      endpoint
    );
  }

  return response;
}

function getActionPath(
  tableId: string,
  action: TableServiceAction
): string {
  const id = tableId.trim();

  if (!id) {
    throw new TableServiceError(
      "A valid table ID is required.",
      API_PATHS.tables
    );
  }

  return `${API_PATHS.tables}/${encodeURIComponent(id)}/${action}`;
}


// Fetch restaurant data

export async function getTables(
  signal?: AbortSignal
): Promise<TablesResponse> {
  return request(
    API_PATHS.tables,
    isTablesResponse,
    { signal }
  );
}

export async function getLayout(
  signal?: AbortSignal
): Promise<Layout> {
  return request(
    API_PATHS.layout,
    isLayout,
    { signal }
  );
}

export async function getAlerts(
  signal?: AbortSignal
): Promise<Alert[]> {
  return request(
    API_PATHS.alerts,
    isAlertsResponse,
    { signal }
  );
}

export async function getQueue(
  signal?: AbortSignal
): Promise<QueueInfo> {
  return request(
    API_PATHS.queue,
    isQueueInfo,
    { signal }
  );
}

// Only managers can access the waiter list.

export async function getWaiters(
  signal?: AbortSignal
): Promise<Waiter[]> {
  return request(
    API_PATHS.waiters,
    isWaitersResponse,
    { signal }
  );
}


// Assign a waiter to a table.

export async function assignWaiter(
  tableId: string,
  waiterUsername: string,
  signal?: AbortSignal
): Promise<AssignWaiterResponse> {
  const endpoint = getActionPath(tableId, "assign");
  const username = waiterUsername.trim();

  if (!username) {
    throw new TableServiceError(
      "Please select a waiter.",
      endpoint
    );
  }

  const body: AssignWaiterRequest = {
    waiter_username: username,
  };

  const response = await request(
    endpoint,
    isAssignWaiterResponse,
    {
      method: "POST",
      body,
      signal,
    }
  );

  if (
    response.table_id !== tableId.trim() ||
    response.assigned_waiter !== username
  ) {
    throw new TableServiceError(
      "Unexpected waiter assignment response.",
      endpoint
    );
  }

  return response;
}


// Record waiter arrival.

export async function markArrived(
  tableId: string,
  signal?: AbortSignal
): Promise<WaiterArrivedResponse> {
  const endpoint = getActionPath(tableId, "arrived");

  const response = await request(
    endpoint,
    isWaiterArrivedResponse,
    {
      method: "POST",
      signal,
    }
  );

  if (response.table_id !== tableId.trim()) {
    throw new TableServiceError(
      "Unexpected table arrival response.",
      endpoint
    );
  }

  return response;
}


// Mark food as served.

export async function markServed(
  tableId: string,
  signal?: AbortSignal
): Promise<TableActionResponse> {
  return request(
    getActionPath(tableId, "served"),
    isTableActionResponse,
    {
      method: "POST",
      signal,
    }
  );
}


// Mark a table as cleaned.

export async function markCleaned(
  tableId: string,
  signal?: AbortSignal
): Promise<TableActionResponse> {
  return request(
    getActionPath(tableId, "cleaned"),
    isTableActionResponse,
    {
      method: "POST",
      signal,
    }
  );
}


// Load restaurant information in parallel.

export async function getRestaurantSnapshot(
  signal?: AbortSignal
): Promise<RestaurantSnapshot> {
  const [tableResponse, layout, alerts, queue] =
    await Promise.all([
      getTables(signal),
      getLayout(signal),
      getAlerts(signal),
      getQueue(signal),
    ]);

  return {
    tables: tableResponse.tables,
    layout,
    alerts,
    queue,
    queueCount: tableResponse.queue_count,
  };
}


// Convert backend table records into frontend data.
// Detection values are preserved exactly as received.

export function mapRestaurantTable(
  table: Table,
  layoutTable?: LayoutTable
): MappedRestaurantTable {
  return {
    id: table.table_id,
    name: `Table ${table.table_id}`,

    state: table.state,
    rawState: table.raw_state,

    capacity: layoutTable?.seats,
    guestCount: table.people_count,

    dishesPresent: table.dishes_detected,
    dishesDetected: undefined,

    confidence: table.confidence,
    reportedConfidence: table.confidence,

    waiter: table.assigned_waiter,
    since: table.since ?? undefined,

    served: table.served,
    serviceDue: table.service_due,

    seatedSince: table.seated_since,
    seatedSeconds: table.seated_seconds,

    waiterArrivedAt: table.waiter_arrived_at,
    responseRemainingSeconds:
      table.response_remaining_seconds,
  };
}


// Attach floor coordinates and visual dimensions.

export function mapFloorTable(
  table: Table,
  layoutTable: LayoutTable
): MappedFloorTable {
  if (table.table_id !== layoutTable.id) {
    throw new TableServiceError(
      "Table and layout IDs do not match.",
      API_PATHS.layout
    );
  }

  const isRound = layoutTable.shape === "round";

  const width = isRound
    ? 92
    : 84 + layoutTable.seats * 3;

  const height = isRound ? 92 : 64;

  return {
    ...mapRestaurantTable(table, layoutTable),

    x: layoutTable.x,
    y: layoutTable.y,

    width,
    height,

    shape: isRound ? "round" : "rectangle",
    rotation: 0,
  };
}


// Match live tables with the restaurant layout.

export function mapRestaurantLayout(
  tables: readonly Table[],
  layout: Layout
): RestaurantLayoutMapping {
  const layoutById = new Map(
    layout.tables.map((table) => [table.id, table] as const)
  );

  const restaurantTables: MappedRestaurantTable[] = [];
  const floorTables: MappedFloorTable[] = [];
  const unmappedTableIds: string[] = [];

  for (const table of tables) {
    const layoutTable = layoutById.get(table.table_id);

    restaurantTables.push(
      mapRestaurantTable(table, layoutTable)
    );

    if (!layoutTable) {
      unmappedTableIds.push(table.table_id);
      continue;
    }

    floorTables.push(
      mapFloorTable(table, layoutTable)
    );
  }

  return {
    tables: restaurantTables,
    floorTables,
    unmappedTableIds,

    layoutWidth: layout.width,
    layoutHeight: layout.height,

    entrance: {
      x: layout.door.x,
      y: layout.door.y,
    },
  };
}


// Convert floor coordinates into Three.js coordinates.
// This only affects frontend rendering.

export function layoutToWorldPosition(
  point: LayoutPoint,
  layout: Layout,
  worldSize = 20
): [number, number, number] {
  if (
    !isLayoutPoint(point) ||
    !isPositiveNumber(layout.width) ||
    !isPositiveNumber(layout.height) ||
    !isPositiveNumber(worldSize)
  ) {
    throw new TableServiceError(
      "Invalid layout dimensions or coordinates.",
      API_PATHS.layout
    );
  }

  const scale =
    worldSize / Math.max(layout.width, layout.height);

  return [
    (point.x - layout.width / 2) * scale,
    0,
    (point.y - layout.height / 2) * scale,
  ];
}


// Shared table service

export const tableService = {
  getTables,
  getLayout,
  getAlerts,
  getQueue,
  getWaiters,

  assignWaiter,
  markArrived,
  markServed,
  markCleaned,

  arrived: markArrived,
  served: markServed,
  cleaned: markCleaned,

  getRestaurantSnapshot,

  mapRestaurantTable,
  mapFloorTable,
  mapRestaurantLayout,
  layoutToWorldPosition,
};

export default tableService;