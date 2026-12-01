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
} from "../components/restaurant/TableCard";

import type {
  FloorTable,
} from "../components/restaurant/FloorPlan2D";


// Existing FastAPI endpoints.

const API_PATHS = {
  tables: "/api/tables",
  layout: "/api/layout",
  alerts: "/api/alerts",
  queue: "/api/queue",
  waiters: "/api/waiters",
} as const;


// Service response types.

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


// Additional frontend fields that preserve backend information.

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

export interface MappedFloorTable
  extends MappedRestaurantTable, FloorTable {}

export interface RestaurantLayoutMapping {
  tables: MappedRestaurantTable[];

  floorTables: MappedFloorTable[];

  unmappedTableIds: string[];

  layoutWidth: number;
  layoutHeight: number;

  entrance: LayoutPoint;
}


// Response validation errors.

export class TableServiceError extends Error {
  readonly endpoint: string;

  constructor(
    message: string,
    endpoint: string
  ) {
    super(message);

    this.name = "TableServiceError";
    this.endpoint = endpoint;
  }
}


// Runtime validation helpers.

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
  return (
    isFiniteNumber(value) &&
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

function isPositiveNumber(
  value: unknown
): value is number {
  return (
    isFiniteNumber(value) &&
    value > 0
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

function hasUniqueIds(
  ids: string[]
): boolean {
  return new Set(ids).size === ids.length;
}


// Validate restaurant layout coordinates.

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

    (
      value.shape === "round" ||
      value.shape === "rect"
    ) &&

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


// Validate the complete table snapshot.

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
    value.tables.map(
      (table) => table.table_id
    )
  );
}


// Validate the queue response without inventing an ETA.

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

    isNonNegativeNumber(
      value.median_dining_minutes
    )
  );
}


// Validate waiter records.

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
  return (
    Array.isArray(value) &&
    value.every(isAlert)
  );
}


// Validate service action responses.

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


// Centralized validated API request.

async function request<T>(
  endpoint: string,

  validate: (value: unknown) => value is T,

  options: {
    method?: "GET" | "POST";
    body?: unknown;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const response = await api<unknown>(
    endpoint,
    {
      method: options.method ?? "GET",
      body: options.body,
      signal: options.signal,
    }
  );

  if (!validate(response)) {
    throw new TableServiceError(
      `Invalid response received from ${endpoint}.`,
      endpoint
    );
  }

  return response;
}


// Safely construct a table action endpoint.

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

  return (
    `${API_PATHS.tables}/` +
    `${encodeURIComponent(id)}/${action}`
  );
}


// GET /api/tables

export async function getTables(
  signal?: AbortSignal
): Promise<TablesResponse> {
  return request(
    API_PATHS.tables,
    isTablesResponse,
    { signal }
  );
}


// GET /api/layout

export async function getLayout(
  signal?: AbortSignal
): Promise<Layout> {
  return request(
    API_PATHS.layout,
    isLayout,
    { signal }
  );
}


// GET /api/alerts

export async function getAlerts(
  signal?: AbortSignal
): Promise<Alert[]> {
  return request(
    API_PATHS.alerts,
    isAlertsResponse,
    { signal }
  );
}


// GET /api/queue

export async function getQueue(
  signal?: AbortSignal
): Promise<QueueInfo> {
  return request(
    API_PATHS.queue,
    isQueueInfo,
    { signal }
  );
}


// GET /api/waiters
// Manager-only endpoint.

export async function getWaiters(
  signal?: AbortSignal
): Promise<Waiter[]> {
  return request(
    API_PATHS.waiters,
    isWaitersResponse,
    { signal }
  );
}


// POST /api/tables/{id}/assign
// Backend remains responsible for role and visit validation.

export async function assignWaiter(
  tableId: string,
  waiterUsername: string,
  signal?: AbortSignal
): Promise<AssignWaiterResponse> {
  const endpoint = getActionPath(
    tableId,
    "assign"
  );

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


// POST /api/tables/{id}/arrived

export async function markArrived(
  tableId: string,
  signal?: AbortSignal
): Promise<WaiterArrivedResponse> {
  const endpoint = getActionPath(
    tableId,
    "arrived"
  );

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


// POST /api/tables/{id}/served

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


// POST /api/tables/{id}/cleaned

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


// Fetch the initial restaurant information in parallel.
// Waiters are fetched separately because that endpoint is manager-only.

export async function getRestaurantSnapshot(
  signal?: AbortSignal
): Promise<RestaurantSnapshot> {
  const [
    tableResponse,
    layout,
    alerts,
    queue,
  ] = await Promise.all([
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


// Shared backend-to-frontend table mapping.
// Preserve the actual AI/ML output without recalculating occupancy.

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

    // Boolean dish detection must never become a fake count.
    dishesPresent: table.dishes_detected,

    dishesDetected: undefined,

    // Retained for legacy frontend components.
    confidence: table.confidence,

    // New components should use the accurately named field.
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


// Convert backend layout shapes into frontend geometry.
// Table IDs and coordinates remain unchanged.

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

  const isRound =
    layoutTable.shape === "round";

  // Match the original frontend's illustrative table dimensions.
  const width = isRound
    ? 92
    : 84 + layoutTable.seats * 3;

  const height = isRound
    ? 92
    : 64;

  return {
    ...mapRestaurantTable(
      table,
      layoutTable
    ),

    x: layoutTable.x,
    y: layoutTable.y,

    width,
    height,

    shape: isRound
      ? "round"
      : "rectangle",

    rotation: 0,
  };
}


// Join live table information with the original restaurant layout.

export function mapRestaurantLayout(
  tables: readonly Table[],
  layout: Layout
): RestaurantLayoutMapping {
  const layoutById = new Map(
    layout.tables.map(
      (table) => [table.id, table] as const
    )
  );

  const restaurantTables:
    MappedRestaurantTable[] = [];

  const floorTables:
    MappedFloorTable[] = [];

  const unmappedTableIds: string[] = [];

  for (const table of tables) {
    const layoutTable = layoutById.get(
      table.table_id
    );

    restaurantTables.push(
      mapRestaurantTable(
        table,
        layoutTable
      )
    );

    if (!layoutTable) {
      unmappedTableIds.push(
        table.table_id
      );

      continue;
    }

    floorTables.push(
      mapFloorTable(
        table,
        layoutTable
      )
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


// Convert original layout coordinates into Three.js world coordinates.
// This does not modify camera polygons or AI zone mapping.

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
    worldSize /
    Math.max(
      layout.width,
      layout.height
    );

  return [
    (
      point.x -
      layout.width / 2
    ) * scale,

    0,

    (
      point.y -
      layout.height / 2
    ) * scale,
  ];
}


// Shared restaurant service.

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

  // Short aliases for legacy service action naming.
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