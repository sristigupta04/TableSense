import { useId, useState } from "react";

import { STATE_COLOR, STATE_LABEL } from "../../types";

import type { LayoutPoint } from "../../types";

import type {
  FloorTable,
  RestaurantZone,
  TableShape,
} from "../../types/table.types";

export type {
  FloorTable,
  RestaurantZone,
  TableShape,
};

interface FloorPlan2DProps {
  tables: FloorTable[];
  zones?: RestaurantZone[];
  width?: number;
  height?: number;
  entrance?: LayoutPoint | null;
  loading?: boolean;
  connected?: boolean;
  selectedTableId?: string | null;
  onTableSelect?: (table: FloorTable) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  showChairs?: boolean;
  showAIIndicators?: boolean;
  className?: string;
}

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 0.25;

export function FloorPlan2D({
  tables,
  zones = [],
  width,
  height,
  entrance,
  loading = false,
  connected = false,
  selectedTableId,
  onTableSelect,
  onRefresh,
  refreshing = false,
  showChairs = true,
  showAIIndicators = false,
  className = "",
}: FloorPlan2DProps) {
  const [zoom, setZoom] = useState(1);
  const gridId = useId();

  const validLayout =
    typeof width === "number" &&
    typeof height === "number" &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0;

  function changeZoom(amount: number) {
    setZoom((previous) =>
      Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, previous + amount)
      )
    );
  }

  if (!validLayout || width === undefined || height === undefined) {
    return (
      <div className="rounded-card border border-solid border-neutral-200 bg-white p-8 text-center">
        <p className="text-sm text-neutral-500">
          {loading
            ? "Loading restaurant layout..."
            : "Restaurant layout unavailable."}
        </p>
      </div>
    );
  }

  // Render only valid backend table positions.
  const seenIds = new Set<string>();

  const validTables = tables.filter((table) => {
    if (
      seenIds.has(table.id) ||
      !Number.isFinite(table.x) ||
      !Number.isFinite(table.y) ||
      table.x < 0 ||
      table.y < 0 ||
      table.x > width ||
      table.y > height
    ) {
      return false;
    }

    seenIds.add(table.id);
    return true;
  });

  const validEntrance =
    entrance &&
    Number.isFinite(entrance.x) &&
    Number.isFinite(entrance.y) &&
    entrance.x >= 0 &&
    entrance.y >= 0 &&
    entrance.x <= width &&
    entrance.y <= height
      ? entrance
      : null;

  const padding = 80;

  return (
    <section
      aria-label="Restaurant floor plan"
      className={`
        min-w-0 overflow-hidden rounded-card
        border border-solid border-neutral-200
        bg-white ${className}
      `}
    >
      {/* Floor plan controls */}
      <header className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="m-0 text-base font-semibold text-heading">
            Restaurant Floor
          </h2>

          <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
            <span
              className={`
                h-2 w-2 rounded-full
                ${connected ? "bg-green-500" : "bg-amber-500"}
              `}
            />

            {connected ? "Live connected" : "Live disconnected"}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ControlButton
            label="Zoom out"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => changeZoom(-ZOOM_STEP)}
          >
            −
          </ControlButton>

          <span className="min-w-[48px] text-center text-xs font-medium text-neutral-600">
            {Math.round(zoom * 100)}%
          </span>

          <ControlButton
            label="Zoom in"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => changeZoom(ZOOM_STEP)}
          >
            +
          </ControlButton>

          <ControlButton
            label="Reset zoom"
            onClick={() => setZoom(1)}
          >
            Reset
          </ControlButton>

          {onRefresh && (
            <ControlButton
              label="Refresh floor plan"
              disabled={refreshing}
              onClick={onRefresh}
            >
              {refreshing ? "Refreshing..." : "Refresh"}
            </ControlButton>
          )}
        </div>
      </header>

      {/* Scrollable SVG workspace */}
      <div className="overflow-auto bg-neutral-50 p-3 sm:p-5">
        <div
          className="mx-auto"
          style={{
            width: `${zoom * 100}%`,
            minWidth: 320,
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox={`
              ${-padding}
              ${-padding}
              ${width + padding * 2}
              ${height + padding * 2}
            `}
            aria-label="Interactive restaurant table layout"
            className="block h-auto w-full"
          >
            <defs>
              <pattern
                id={gridId}
                width={24}
                height={24}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M24 0H0V24"
                  fill="none"
                  stroke="#e5e7eb"
                  strokeWidth={0.8}
                />
              </pattern>
            </defs>

            {/* Actual backend layout dimensions */}
            <rect
              width={width}
              height={height}
              rx={12}
              fill="#ffffff"
              stroke="#d4d4d4"
              strokeWidth={2}
            />

            <rect
              width={width}
              height={height}
              rx={12}
              fill={`url(#${gridId})`}
            />

            {/* Render zones only when supplied */}
            {zones
              .filter(
                (zone) =>
                  [zone.x, zone.y, zone.width, zone.height]
                    .every(Number.isFinite) &&
                  zone.x >= 0 &&
                  zone.y >= 0 &&
                  zone.width > 0 &&
                  zone.height > 0 &&
                  zone.x + zone.width <= width &&
                  zone.y + zone.height <= height
              )
              .map((zone) => (
                <g key={zone.id}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    rx={8}
                    fill="#f97316"
                    fillOpacity={0.04}
                    stroke="#fdba74"
                    strokeDasharray="6 5"
                  />

                  <text
                    x={zone.x + 12}
                    y={zone.y + 20}
                    fontSize={11}
                    fill="#a16207"
                  >
                    {zone.name}
                  </text>
                </g>
              ))}

            {/* Actual backend entrance coordinates */}
            {validEntrance && (
              <g
                transform={`translate(${validEntrance.x}, ${validEntrance.y})`}
                pointerEvents="none"
              >
                <circle
                  r={15}
                  fill="#dcfce7"
                  stroke="#16a34a"
                  strokeWidth={1.5}
                />

                <path
                  d="M-6 0H6M1-5L6 0L1 5"
                  fill="none"
                  stroke="#15803d"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                <text
                  y={30}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={600}
                  fill="#15803d"
                >
                  Entrance
                </text>
              </g>
            )}

            {/* Restaurant tables */}
            {validTables.map((table) => (
              <FloorTableItem
                key={table.id}
                table={table}
                selected={selectedTableId === table.id}
                showChairs={showChairs}
                showAIIndicators={showAIIndicators}
                onSelect={onTableSelect}
              />
            ))}
          </svg>
        </div>

        {loading && validTables.length === 0 && (
          <p className="text-center text-sm text-neutral-500">
            Loading table information...
          </p>
        )}

        {!loading && validTables.length === 0 && (
          <p className="text-center text-sm text-neutral-500">
            No mapped tables available.
          </p>
        )}
      </div>

      {/* Table status legend */}
      <div className="flex flex-wrap gap-x-5 gap-y-3 border-0 border-t border-solid border-neutral-200 p-4">
        {Object.entries(STATE_LABEL).map(([state, label]) => (
          <div
            key={state}
            className="flex items-center gap-2 text-xs text-neutral-600"
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{
                backgroundColor:
                  STATE_COLOR[state as keyof typeof STATE_COLOR],
              }}
            />

            {label}
          </div>
        ))}
      </div>

      <footer className="flex flex-wrap justify-between gap-2 px-4 pb-4 text-xs text-neutral-400">
        <span>{validTables.length} mapped tables</span>

        <span>
          {validEntrance
            ? "Backend entrance mapped"
            : "Entrance coordinates unavailable"}
        </span>
      </footer>
    </section>
  );
}

interface FloorTableItemProps {
  table: FloorTable;
  selected: boolean;
  showChairs: boolean;
  showAIIndicators: boolean;
  onSelect?: (table: FloorTable) => void;
}

function FloorTableItem({
  table,
  selected,
  showChairs,
  showAIIndicators,
  onSelect,
}: FloorTableItemProps) {
  const color = STATE_COLOR[table.state];
  const isRound = table.shape === "round";

  const capacity =
    typeof table.capacity === "number" &&
    Number.isInteger(table.capacity) &&
    table.capacity > 0
      ? table.capacity
      : 0;

  const width = positiveNumber(
    table.width,
    isRound ? 92 : 84 + capacity * 3
  );

  const height = positiveNumber(
    table.height,
    isRound ? width : 64
  );

  const rotation =
    typeof table.rotation === "number" &&
    Number.isFinite(table.rotation)
      ? table.rotation
      : 0;

  const dishes =
    table.dishesPresent === true
      ? "Dishes detected"
      : table.dishesPresent === false
        ? "No dishes detected"
        : "Dish data unavailable";

  const confidence =
    typeof table.confidence === "number" &&
    Number.isFinite(table.confidence) &&
    table.confidence >= 0 &&
    table.confidence <= 1
      ? Math.round(table.confidence * 100)
      : null;

  // Chair positions are illustrative, not camera detections.
  const chairCount = Math.min(capacity, 16);

  return (
    <g
      transform={`translate(${table.x}, ${table.y})`}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? selected : undefined}
      aria-label={`${table.id}, ${STATE_LABEL[table.state]}, ${table.guestCount} guests, ${dishes}`}
      onClick={() => onSelect?.(table)}
      onKeyDown={(event) => {
        if (
          onSelect &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();
          onSelect(table);
        }
      }}
      className={
        onSelect
          ? "cursor-pointer focus-visible:outline focus-visible:outline-orange-500"
          : ""
      }
    >
      <title>
        {`${table.id} — ${STATE_LABEL[table.state]} — ${dishes}`}
      </title>

      <g transform={`rotate(${rotation})`}>
        {showChairs &&
          Array.from({ length: chairCount }, (_, index) => {
            const angle =
              (index / chairCount) * Math.PI * 2;

            const x = Math.cos(angle) * (width / 2 + 13);
            const y = Math.sin(angle) * (height / 2 + 13);

            return (
              <rect
                key={index}
                x={-9}
                y={-7}
                width={18}
                height={14}
                rx={4}
                fill="#d6d3d1"
                stroke="#a8a29e"
                strokeWidth={1}
                transform={`
                  translate(${x}, ${y})
                  rotate(${angle * 180 / Math.PI})
                `}
              />
            );
          })}

        {isRound ? (
          <circle
            r={width / 2}
            fill={color}
            fillOpacity={0.12}
            stroke={selected ? "#f97316" : color}
            strokeWidth={selected ? 4 : 2}
          />
        ) : (
          <rect
            x={-width / 2}
            y={-height / 2}
            width={width}
            height={height}
            rx={10}
            fill={color}
            fillOpacity={0.12}
            stroke={selected ? "#f97316" : color}
            strokeWidth={selected ? 4 : 2}
          />
        )}
      </g>

      {/* Keep labels upright when furniture rotates */}
      <g pointerEvents="none" textAnchor="middle">
        <text
          y={-12}
          fontSize={13}
          fontWeight={700}
          fill="#171717"
        >
          {table.id}
        </text>

        <text
          y={3}
          fontSize={10}
          fontWeight={600}
          fill={color}
        >
          {STATE_LABEL[table.state]}
        </text>

        <text y={17} fontSize={10} fill="#525252">
          {table.guestCount}
          {capacity > 0 ? ` / ${capacity}` : ""} guests
        </text>

        {/* Boolean detection, never a fabricated dish count */}
        {table.dishesPresent === true && (
          <g transform={`translate(0, ${height / 2 + 28})`}>
            <rect
              x={-33}
              y={-8}
              width={66}
              height={16}
              rx={8}
              fill="#fff7ed"
              stroke="#fdba74"
            />

            <text
              y={3}
              fontSize={9}
              fontWeight={500}
              fill="#c2410c"
            >
              Dishes present
            </text>
          </g>
        )}

        {showAIIndicators && confidence !== null && (
          <text
            y={height / 2 + 46}
            fontSize={9}
            fill="#737373"
          >
            Event confidence: {confidence}%
          </text>
        )}
      </g>
    </g>
  );
}

function positiveNumber(
  value: number | undefined,
  fallback: number
): number {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0
    ? value
    : fallback;
}

interface ControlButtonProps {
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
}

function ControlButton({
  label,
  children,
  disabled = false,
  onClick,
}: ControlButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="
        min-h-[34px] cursor-pointer rounded-lg
        border border-solid border-neutral-200
        bg-white px-3 text-xs font-medium
        text-neutral-600 transition-colors
        hover:border-orange-300 hover:text-orange-600
        disabled:cursor-not-allowed disabled:opacity-40
      "
    >
      {children}
    </button>
  );
}

export default FloorPlan2D;