import type {
  Table,
  TState,
  Layout,
  LayoutPoint,
  LayoutTable,
  QueueInfo,
  Alert,
  Waiter,
  TableServiceAction,
} from "../types";


// Shared frontend restaurant types.

export type TableState = TState;

export type TableShape =
  | "round"
  | "square"
  | "rectangle";

export type TableAction = TableServiceAction;

export type TableDataSource =
  | "backend"
  | "unavailable";


// Shared table information for dashboard, 2D and 3D views.

export interface RestaurantTable {
  id: string;
  name?: string;

  state: TableState;
  rawState?: TableState;

  capacity?: number;
  guestCount: number;

  // Actual backend dish detection is a boolean.
  dishesPresent?: boolean;

  // Legacy field retained for existing UI components.
  // Never convert a boolean into a fabricated dish count.
  dishesDetected?: number;

  // Reported event confidence, not model accuracy.
  confidence?: number;

  waiter?: string | null;
  waiterArrivedAt?: string | null;

  since?: string;
  seatedSince?: string | null;
  seatedSeconds?: number;

  serviceDue?: boolean;
  served?: boolean;

  responseRemainingSeconds?: number;

  zone?: string;

  source?: TableDataSource;
}


// Shared geometry for the 2D floor and Three.js scene.

export interface FloorTable extends RestaurantTable {
  x: number;
  y: number;

  width?: number;
  height?: number;

  rotation?: number;
  shape?: TableShape;
}


// Optional frontend zones.
// Camera detection polygons must not be used here directly.

export type RestaurantZoneType =
  | "dining"
  | "vip"
  | "outdoor"
  | "service";

export interface RestaurantZone {
  id: string;
  name: string;

  x: number;
  y: number;

  width: number;
  height: number;

  type?: RestaurantZoneType;
}


// Restaurant entrance coordinates from the backend layout.

export interface RestaurantEntrance {
  x: number;
  y: number;
}


// Layout information without fabricated geometry.

export interface RestaurantLayout {
  width: number;
  height: number;

  entrance: RestaurantEntrance;

  tables: LayoutTable[];
}


// Pending restaurant service action.

export interface PendingTableAction {
  tableId: string;
  action: TableAction;
}


// Waiter information.

export interface RestaurantWaiter {
  username: string;

  name?: string;
  available?: boolean;
}


// Frontend queue information.

export interface RestaurantQueue {
  count: number;

  nextFreeTable: string | null;
  etaMinutes: number | null;

  medianDiningMinutes: number;
}


// Table service information.

export interface TableServiceInfo {
  waiter: string | null | undefined;

  arrivedAt: string | null | undefined;

  serviceDue: boolean;
  served: boolean;

  responseRemainingSeconds?: number;
}


// Detection information from existing backend events.

export interface TableDetectionInfo {
  peopleCount: number;

  dishesPresent: boolean;

  reportedConfidence: number | null;

  source: "backend";
}


// Layout and live data mapping results.

export interface RestaurantMappingResult {
  tables: RestaurantTable[];

  floorTables: FloorTable[];

  missingLayoutTableIds: string[];

  missingLiveTableIds: string[];

  duplicateLiveTableIds: string[];

  duplicateLayoutTableIds: string[];

  invalidLayoutTableIds: string[];
}


// Occupancy classification.

export const OCCUPIED_TABLE_STATES:
  ReadonlySet<TableState> = new Set([
    "OCCUPIED",
    "EATING",
    "SERVICE_DUE",
  ]);

export const AVAILABLE_TABLE_STATES:
  ReadonlySet<TableState> = new Set([
    "FREE",
    "READY",
  ]);

export const ATTENTION_TABLE_STATES:
  ReadonlySet<TableState> = new Set([
    "SERVICE_DUE",
    "NEEDS_CLEARING",
  ]);


// Basic numeric validation.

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


function isPositiveInteger(
  value: unknown
): value is number {
  return (
    isFiniteNumber(value) &&
    Number.isInteger(value) &&
    value > 0
  );
}


// Preserve valid backend confidence values.
// Do not clamp or invent missing confidence.

export function getReportedConfidence(
  value: unknown
): number | undefined {
  if (
    !isFiniteNumber(value) ||
    value < 0 ||
    value > 1
  ) {
    return undefined;
  }

  return value;
}


export function getReportedConfidencePercent(
  value: unknown
): number | null {
  const confidence =
    getReportedConfidence(value);

  return confidence === undefined
    ? null
    : Math.round(confidence * 100);
}


// Convert the original backend shape into a frontend shape.

export function mapTableShape(
  shape: LayoutTable["shape"]
): TableShape {
  return shape === "round"
    ? "round"
    : "rectangle";
}


// Preserve the existing floor-plan furniture dimensions.
// These are visual dimensions, not camera measurements.

export function getTableVisualDimensions(
  layoutTable: LayoutTable
): {
  width: number;
  height: number;
} {
  if (layoutTable.shape === "round") {
    return {
      width: 92,
      height: 92,
    };
  }

  return {
    width: 84 + layoutTable.seats * 3,
    height: 64,
  };
}


// Validate coordinates against the original layout.

export function isValidLayoutPoint(
  point: LayoutPoint,
  layout: Pick<Layout, "width" | "height">
): boolean {
  return (
    isFiniteNumber(point.x) &&
    isFiniteNumber(point.y) &&

    isFiniteNumber(layout.width) &&
    isFiniteNumber(layout.height) &&

    layout.width > 0 &&
    layout.height > 0 &&

    point.x >= 0 &&
    point.y >= 0 &&

    point.x <= layout.width &&
    point.y <= layout.height
  );
}


export function isValidLayoutTable(
  table: LayoutTable,
  layout: Pick<Layout, "width" | "height">
): boolean {
  return (
    typeof table.id === "string" &&
    table.id.trim().length > 0 &&

    (
      table.shape === "round" ||
      table.shape === "rect"
    ) &&

    isPositiveInteger(table.seats) &&

    isValidLayoutPoint(table, layout)
  );
}


// Convert the existing backend table into shared UI data.

export function mapBackendTable(
  table: Table,
  layoutTable?: LayoutTable
): RestaurantTable {
  return {
    id: table.table_id,

    name: table.table_id,

    state: table.state,
    rawState: table.raw_state,

    capacity:
      layoutTable &&
      isPositiveInteger(layoutTable.seats)
        ? layoutTable.seats
        : undefined,

    guestCount: table.people_count,

    dishesPresent: table.dishes_detected,

    // Keep the old field undefined because the
    // existing backend does not provide dish counts.
    dishesDetected: undefined,

    confidence: getReportedConfidence(
      table.confidence
    ),

    waiter: table.assigned_waiter,

    waiterArrivedAt: table.waiter_arrived_at,

    since: table.since ?? undefined,

    seatedSince: table.seated_since,

    seatedSeconds: table.seated_seconds,

    serviceDue: table.service_due,

    served: table.served,

    responseRemainingSeconds:
      isNonNegativeNumber(
        table.response_remaining_seconds
      )
        ? table.response_remaining_seconds
        : undefined,

    source: "backend",
  };
}


// Convert a live table into a positioned floor-plan table.

export function mapFloorTable(
  table: RestaurantTable,
  layoutTable: LayoutTable,
  layout: Pick<Layout, "width" | "height">
): FloorTable | null {
  if (
    table.id !== layoutTable.id ||
    !isValidLayoutTable(layoutTable, layout)
  ) {
    return null;
  }

  const dimensions =
    getTableVisualDimensions(layoutTable);

  return {
    ...table,

    capacity: layoutTable.seats,

    x: layoutTable.x,
    y: layoutTable.y,

    width: dimensions.width,
    height: dimensions.height,

    shape: mapTableShape(layoutTable.shape),

    rotation: 0,
  };
}


// Join backend live data with layout data using table IDs.
// Never assign tables to arbitrary coordinates.

export function mapRestaurantTables(
  liveTables: readonly Table[],
  layout: Layout | null
): RestaurantMappingResult {
  const result: RestaurantMappingResult = {
    tables: [],

    floorTables: [],

    missingLayoutTableIds: [],

    missingLiveTableIds: [],

    duplicateLiveTableIds: [],

    duplicateLayoutTableIds: [],

    invalidLayoutTableIds: [],
  };

  const layoutById =
    new Map<string, LayoutTable>();

  const layoutIds = new Set<string>();

  const duplicateLayoutIds = new Set<string>();

  const liveIds = new Set<string>();

  const duplicateLiveIds = new Set<string>();

  // Detect duplicate layout IDs before mapping.

  for (const layoutTable of layout?.tables ?? []) {
    if (layoutIds.has(layoutTable.id)) {
      duplicateLayoutIds.add(layoutTable.id);
    }

    layoutIds.add(layoutTable.id);
  }

  result.duplicateLayoutTableIds = [
    ...duplicateLayoutIds,
  ];

  // Index only valid and unambiguous layout entries.

  if (layout) {
    for (const layoutTable of layout.tables) {
      if (
        !isValidLayoutTable(layoutTable, layout)
      ) {
        result.invalidLayoutTableIds.push(
          layoutTable.id
        );

        continue;
      }

      if (
        duplicateLayoutIds.has(layoutTable.id)
      ) {
        continue;
      }

      layoutById.set(
        layoutTable.id,
        layoutTable
      );
    }
  }

  // Detect duplicate live table IDs.

  for (const table of liveTables) {
    if (liveIds.has(table.table_id)) {
      duplicateLiveIds.add(table.table_id);
    }

    liveIds.add(table.table_id);
  }

  result.duplicateLiveTableIds = [
    ...duplicateLiveIds,
  ];

  // Map actual backend table records.

  for (const table of liveTables) {
    if (
      duplicateLiveIds.has(table.table_id)
    ) {
      continue;
    }

    const layoutTable =
      layoutById.get(table.table_id);

    const restaurantTable =
      mapBackendTable(table, layoutTable);

    result.tables.push(restaurantTable);

    if (!layoutTable || !layout) {
      result.missingLayoutTableIds.push(
        table.table_id
      );

      continue;
    }

    const floorTable = mapFloorTable(
      restaurantTable,
      layoutTable,
      layout
    );

    if (floorTable) {
      result.floorTables.push(floorTable);
    }
  }

  // Report layout entries that have no live state.
  // Do not mark them FREE automatically.

  for (const tableId of layoutIds) {
    if (!liveIds.has(tableId)) {
      result.missingLiveTableIds.push(tableId);
    }
  }

  return result;
}


// Preserve the original restaurant entrance.

export function mapRestaurantLayout(
  layout: Layout
): RestaurantLayout | null {
  if (
    !isValidLayoutPoint(layout.door, layout)
  ) {
    return null;
  }

  return {
    width: layout.width,

    height: layout.height,

    entrance: {
      x: layout.door.x,
      y: layout.door.y,
    },

    tables: layout.tables.map((table) => ({
      ...table,
    })),
  };
}


// Shared world coordinates for Three.js.

export interface WorldDimensions {
  width: number;
  depth: number;
  scale: number;
}

export type WorldPosition = [
  number,
  number,
  number,
];


export function getWorldDimensions(
  layout: Pick<Layout, "width" | "height">,
  worldSize = 20
): WorldDimensions | null {
  if (
    !isFiniteNumber(layout.width) ||
    !isFiniteNumber(layout.height) ||
    !isFiniteNumber(worldSize) ||

    layout.width <= 0 ||
    layout.height <= 0 ||
    worldSize <= 0
  ) {
    return null;
  }

  const scale =
    worldSize /
    Math.max(layout.width, layout.height);

  return {
    width: layout.width * scale,

    depth: layout.height * scale,

    scale,
  };
}


// Convert layout coordinates into Three.js coordinates.
// Original X becomes world X.
// Original Y becomes world Z.

export function layoutPointToWorld(
  point: LayoutPoint,
  dimensions: WorldDimensions
): WorldPosition {
  return [
    point.x * dimensions.scale -
      dimensions.width / 2,

    0,

    point.y * dimensions.scale -
      dimensions.depth / 2,
  ];
}


// Convert Three.js coordinates back into layout coordinates.

export function worldPointToLayout(
  position: WorldPosition,
  dimensions: WorldDimensions
): LayoutPoint {
  return {
    x:
      (
        position[0] +
        dimensions.width / 2
      ) / dimensions.scale,

    y:
      (
        position[2] +
        dimensions.depth / 2
      ) / dimensions.scale,
  };
}


// Locate the actual backend entrance in the 3D scene.

export function getEntranceWorldPosition(
  layout: Layout,
  dimensions: WorldDimensions
): WorldPosition | null {
  if (
    !isValidLayoutPoint(layout.door, layout)
  ) {
    return null;
  }

  return layoutPointToWorld(
    layout.door,
    dimensions
  );
}


// Shared occupancy helpers.

export function isOccupiedTable(
  table: Pick<RestaurantTable, "state">
): boolean {
  return OCCUPIED_TABLE_STATES.has(
    table.state
  );
}


export function isAvailableTable(
  table: Pick<RestaurantTable, "state">
): boolean {
  return AVAILABLE_TABLE_STATES.has(
    table.state
  );
}


export function tableRequiresAttention(
  table: Pick<RestaurantTable, "state">
): boolean {
  return ATTENTION_TABLE_STATES.has(
    table.state
  );
}


export function isTableOverCapacity(
  table: RestaurantTable
): boolean {
  return (
    typeof table.capacity === "number" &&

    table.capacity > 0 &&

    table.guestCount > table.capacity
  );
}


// Shared restaurant summary.

export interface RestaurantTableSummary {
  totalTables: number;

  occupiedTables: number;

  availableTables: number;

  tablesNeedingCleaning: number;

  tablesNeedingService: number;

  attentionRequired: number;

  totalGuests: number;

  knownCapacity: number;

  capacityComplete: boolean;

  occupancyRate: number | null;

  seatUtilization: number | null;

  statusCounts: Record<TableState, number>;
}


export function summarizeRestaurantTables(
  tables: readonly RestaurantTable[]
): RestaurantTableSummary {
  const statusCounts:
    Record<TableState, number> = {
      FREE: 0,
      OCCUPIED: 0,
      EATING: 0,
      SERVICE_DUE: 0,
      NEEDS_CLEARING: 0,
      READY: 0,
    };

  let occupiedTables = 0;
  let availableTables = 0;
  let attentionRequired = 0;

  let totalGuests = 0;
  let knownCapacity = 0;

  let capacityComplete = tables.length > 0;

  let guestCountsValid = true;

  for (const table of tables) {
    statusCounts[table.state]++;

    if (isOccupiedTable(table)) {
      occupiedTables++;
    }

    if (isAvailableTable(table)) {
      availableTables++;
    }

    if (tableRequiresAttention(table)) {
      attentionRequired++;
    }

    if (
      isNonNegativeNumber(table.guestCount) &&
      Number.isInteger(table.guestCount)
    ) {
      totalGuests += table.guestCount;
    } else {
      guestCountsValid = false;
    }

    if (isPositiveInteger(table.capacity)) {
      knownCapacity += table.capacity;
    } else {
      capacityComplete = false;
    }
  }

  const totalTables = tables.length;

  return {
    totalTables,

    occupiedTables,

    availableTables,

    tablesNeedingCleaning:
      statusCounts.NEEDS_CLEARING,

    tablesNeedingService:
      statusCounts.SERVICE_DUE,

    attentionRequired,

    totalGuests,

    knownCapacity,

    capacityComplete,

    occupancyRate:
      totalTables > 0
        ? Math.round(
            occupiedTables /
            totalTables *
            100
          )
        : null,

    seatUtilization:
      capacityComplete &&
      guestCountsValid &&
      knownCapacity > 0
        ? Math.round(
            totalGuests /
            knownCapacity *
            100
          )
        : null,

    statusCounts,
  };
}


// Existing queue API mapping.

export function mapRestaurantQueue(
  queue: QueueInfo
): RestaurantQueue {
  return {
    count: queue.queue_count,

    nextFreeTable: queue.next_free_table,

    etaMinutes: queue.eta_minutes,

    medianDiningMinutes:
      queue.median_dining_minutes,
  };
}


// Preserve waiter usernames used by the assignment API.

export function mapRestaurantWaiter(
  waiter: Waiter
): RestaurantWaiter {
  return {
    username: waiter.username,
  };
}


// Extract existing backend service information.

export function getTableServiceInfo(
  table: Table
): TableServiceInfo {
  return {
    waiter: table.assigned_waiter,

    arrivedAt: table.waiter_arrived_at,

    serviceDue: table.service_due,

    served: table.served,

    responseRemainingSeconds:
      table.response_remaining_seconds,
  };
}


// Extract reported detection information.
// This does not establish whether an update came
// directly from the model or from a manual action.

export function getTableDetectionInfo(
  table: Table
): TableDetectionInfo {
  return {
    peopleCount: table.people_count,

    dishesPresent: table.dishes_detected,

    reportedConfidence:
      getReportedConfidence(
        table.confidence
      ) ?? null,

    source: "backend",
  };
}


// Find alerts belonging to an existing table.

export function getTableAlerts(
  tableId: string,
  alerts: readonly Alert[],
  includeResolved = false
): Alert[] {
  return alerts.filter((alert) => {
    return (
      alert.table_id === tableId &&

      (
        includeResolved ||
        !alert.resolved
      )
    );
  });
}


// Preserve access to the original backend types.

export type {
  Table,
  TState,
  Layout,
  LayoutPoint,
  LayoutTable,
  QueueInfo,
  Alert,
  Waiter,
  TableServiceAction,
};