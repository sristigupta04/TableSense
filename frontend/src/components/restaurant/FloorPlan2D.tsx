import { useId, useState, type ReactNode } from "react";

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
const FLOOR_PADDING = 80;

function isInsideLayout(
  point: LayoutPoint,
  width: number,
  height: number
) {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= 0 &&
    point.y >= 0 &&
    point.x <= width &&
    point.y <= height
  );
}

function positiveNumber(
  value: number | undefined,
  fallback: number
) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0
    ? value
    : fallback;
}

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
  const gridId = useId().replace(/:/g, "");

  function changeZoom(amount: number) {
    setZoom((current) =>
      Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, current + amount)
      )
    );
  }

  if (
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return (
      <section
        aria-label="Restaurant floor plan"
        aria-busy={loading}
        className={`flex min-h-[240px] w-full min-w-0 flex-col items-center justify-center gap-4 rounded-card border border-neutral-200 bg-white p-6 text-center sm:min-h-[320px] ${className}`}
      >
        <p
          role="status"
          className="m-0 text-sm leading-relaxed text-muted"
        >
          {loading
            ? "Loading restaurant layout..."
            : "Restaurant layout is currently unavailable."}
        </p>

        {!loading && onRefresh && (
          <ControlButton
            label="Refresh floor plan"
            disabled={refreshing}
            onClick={onRefresh}
          >
            {refreshing ? "Refreshing..." : "Try again"}
          </ControlButton>
        )}
      </section>
    );
  }

  const seenTableIds = new Set<string>();

  const validTables = tables.filter((table) => {
    if (
      seenTableIds.has(table.id) ||
      !isInsideLayout(table, width, height)
    ) {
      return false;
    }

    seenTableIds.add(table.id);
    return true;
  });

  const seenZoneIds = new Set<RestaurantZone["id"]>();

  const validZones = zones.filter((zone) => {
    if (
      seenZoneIds.has(zone.id) ||
      !isInsideLayout(zone, width, height) ||
      !Number.isFinite(zone.width) ||
      !Number.isFinite(zone.height) ||
      zone.width <= 0 ||
      zone.height <= 0 ||
      zone.x + zone.width > width ||
      zone.y + zone.height > height
    ) {
      return false;
    }

    seenZoneIds.add(zone.id);
    return true;
  });

  const validEntrance =
    entrance && isInsideLayout(entrance, width, height)
      ? entrance
      : null;

  const viewBox = [
    -FLOOR_PADDING,
    -FLOOR_PADDING,
    width + FLOOR_PADDING * 2,
    height + FLOOR_PADDING * 2,
  ].join(" ");

  return (
    <section
      aria-label="Restaurant floor plan"
      aria-busy={loading || refreshing}
      className={`w-full min-w-0 overflow-hidden rounded-card border border-neutral-200 bg-white ${className}`}
    >
      <header className="flex flex-col gap-4 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <h2 className="m-0 text-base font-semibold text-heading sm:text-lg">
            Restaurant Floor
          </h2>

          <div
            role="status"
            className="mt-2 flex items-center gap-2 text-xs text-muted"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                connected ? "bg-green-500" : "bg-amber-500"
              }`}
            />

            {connected ? "Live" : "Live updates unavailable"}
          </div>
        </div>

        <div
          role="group"
          aria-label="Floor plan controls"
          className="flex flex-wrap items-center gap-2"
        >
          <ControlButton
            label="Zoom out"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => changeZoom(-ZOOM_STEP)}
          >
            <ZoomIcon direction="out" />
          </ControlButton>

          <span
            aria-live="polite"
            className="min-w-[44px] text-center text-xs font-medium tabular-nums text-muted"
          >
            {Math.round(zoom * 100)}%
          </span>

          <ControlButton
            label="Zoom in"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => changeZoom(ZOOM_STEP)}
          >
            <ZoomIcon direction="in" />
          </ControlButton>

          <ControlButton
            label="Reset zoom"
            disabled={zoom === 1}
            onClick={() => setZoom(1)}
          >
            Reset
          </ControlButton>

          {onRefresh && (
            <ControlButton
              label="Refresh floor plan"
              disabled={loading || refreshing}
              onClick={onRefresh}
            >
              <RefreshIcon />

              {refreshing ? "Refreshing..." : "Refresh"}
            </ControlButton>
          )}
        </div>
      </header>

      {!connected && !loading && validTables.length > 0 && (
        <div className="mx-4 mb-4 rounded-lg bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-700 sm:mx-5">
          Displayed table information may not be up to date.
        </div>
      )}

      <div
        role="region"
        aria-label="Scrollable restaurant layout"
        tabIndex={0}
        className="max-h-[70dvh] min-w-0 overflow-auto overscroll-contain border-y border-neutral-200 bg-neutral-50 p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 sm:p-5"
      >
        <div
          className="mx-auto"
          style={{
            width: `${zoom * 100}%`,
            minWidth: 320 * zoom,
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox={viewBox}
            preserveAspectRatio="xMidYMid meet"
            aria-label="Restaurant table layout"
            className="block h-auto w-full select-none"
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
              pointerEvents="none"
            />

            {validZones.map((zone) => (
              <g key={zone.id} pointerEvents="none">
                <rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  rx={8}
                  fill="#f36b36"
                  fillOpacity={0.04}
                  stroke="#fdba74"
                  strokeDasharray="6 5"
                />

                <text
                  x={zone.x + 12}
                  y={zone.y + 20}
                  fontSize={11}
                  fontWeight={500}
                  fill="#92400e"
                >
                  {zone.name}
                </text>
              </g>
            ))}

            {validEntrance && (
              <EntranceMarker entrance={validEntrance} />
            )}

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

        {validTables.length === 0 && (
          <p
            role="status"
            className="m-0 px-3 py-4 text-center text-sm text-muted"
          >
            {loading
              ? "Loading table information..."
              : "No mapped tables available."}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:p-5">
        {Object.entries(STATE_LABEL).map(([state, label]) => (
          <div
            key={state}
            className="flex items-center gap-2 text-xs text-muted"
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  STATE_COLOR[state as keyof typeof STATE_COLOR],
              }}
            />

            {label}
          </div>
        ))}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 px-4 py-3 text-xs text-muted sm:px-5">
        <span>
          {validTables.length}{" "}
          {validTables.length === 1 ? "table" : "tables"}
        </span>

        {showChairs &&
          validTables.some(
            ({ capacity }) =>
              typeof capacity === "number" &&
              Number.isInteger(capacity) &&
              capacity > 0
          ) && (
            <span>Seating is illustrative</span>
          )}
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
  const color = STATE_COLOR[table.state] ?? "#a3a3a3";
  const stateLabel = STATE_LABEL[table.state] ?? "Unknown";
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

  const guestCount =
    typeof table.guestCount === "number" &&
    Number.isFinite(table.guestCount) &&
    table.guestCount >= 0
      ? table.guestCount
      : null;

  const guestLabel =
    guestCount === null
      ? "Guests unavailable"
      : `${guestCount}${capacity > 0 ? ` / ${capacity}` : ""} guests`;

  const dishLabel =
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

  const chairCount = Math.min(capacity, 16);

  const rotationRadians = (rotation * Math.PI) / 180;

  const verticalExtent = isRound
    ? width / 2
    : Math.abs(Math.sin(rotationRadians)) * (width / 2) +
      Math.abs(Math.cos(rotationRadians)) * (height / 2);

  const indicatorOffset =
    verticalExtent + (showChairs && chairCount > 0 ? 28 : 14);

  return (
    <g
      transform={`translate(${table.x}, ${table.y})`}
      role={onSelect ? "button" : "img"}
      tabIndex={onSelect ? 0 : undefined}
      aria-pressed={onSelect ? selected : undefined}
      aria-label={`${table.id}, ${stateLabel}, ${guestLabel}, ${dishLabel}`}
      onClick={
        onSelect ? () => onSelect(table) : undefined
      }
      onKeyDown={(event) => {
        if (
          onSelect &&
          (event.key === "Enter" || event.key === " ")
        ) {
          event.preventDefault();

          if (!event.repeat) {
            onSelect(table);
          }
        }
      }}
      className={
        onSelect
          ? "cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
          : undefined
      }
    >
      <title>
        {`${table.id} — ${stateLabel} — ${guestLabel} — ${dishLabel}`}
      </title>

      <g transform={`rotate(${rotation})`}>
        {showChairs && chairCount > 0 && (
          <TableChairs
            count={chairCount}
            width={width}
            height={isRound ? width : height}
            round={isRound}
          />
        )}

        {isRound ? (
          <>
            {selected && (
              <circle
                r={width / 2 + 5}
                fill="none"
                stroke="#f36b36"
                strokeWidth={2}
              />
            )}

            <circle
              r={width / 2}
              fill={color}
              fillOpacity={0.14}
              stroke={color}
              strokeWidth={selected ? 3 : 2}
            />
          </>
        ) : (
          <>
            {selected && (
              <rect
                x={-width / 2 - 5}
                y={-height / 2 - 5}
                width={width + 10}
                height={height + 10}
                rx={14}
                fill="none"
                stroke="#f36b36"
                strokeWidth={2}
              />
            )}

            <rect
              x={-width / 2}
              y={-height / 2}
              width={width}
              height={height}
              rx={10}
              fill={color}
              fillOpacity={0.14}
              stroke={color}
              strokeWidth={selected ? 3 : 2}
            />
          </>
        )}
      </g>

      {/* Labels remain upright when the table rotates. */}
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
          fill="#404040"
        >
          {stateLabel}
        </text>

        <text
          y={17}
          fontSize={10}
          fill="#525252"
        >
          {guestLabel}
        </text>

        {table.dishesPresent === true && (
          <g transform={`translate(0, ${indicatorOffset})`}>
            <rect
              x={-38}
              y={-8}
              width={76}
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
            y={
              indicatorOffset +
              (table.dishesPresent === true ? 20 : 0)
            }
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

interface TableChairsProps {
  count: number;
  width: number;
  height: number;
  round: boolean;
}

function TableChairs({
  count,
  width,
  height,
  round,
}: TableChairsProps) {
  return (
    <g pointerEvents="none" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => {
        const angle = (index / count) * Math.PI * 2;

        const cosine = Math.cos(angle);
        const sine = Math.sin(angle);

        const edgeDistance = round
          ? width / 2
          : 1 /
            Math.max(
              Math.abs(cosine) / (width / 2),
              Math.abs(sine) / (height / 2)
            );

        const distance = edgeDistance + 13;

        const x = cosine * distance;
        const y = sine * distance;

        return (
          <rect
            key={index}
            x={-9}
            y={-7}
            width={18}
            height={14}
            rx={4}
            fill="#e7e5e4"
            stroke="#a8a29e"
            strokeWidth={1}
            transform={`translate(${x}, ${y}) rotate(${
              (angle * 180) / Math.PI
            })`}
          />
        );
      })}
    </g>
  );
}

function EntranceMarker({
  entrance,
}: {
  entrance: LayoutPoint;
}) {
  return (
    <g
      transform={`translate(${entrance.x}, ${entrance.y})`}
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
  );
}

interface ControlButtonProps {
  label: string;
  children: ReactNode;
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
      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-xs font-medium text-muted transition-colors hover:border-brand-200 hover:bg-brand-50 hover:text-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}

function ZoomIcon({
  direction,
}: {
  direction: "in" | "out";
}) {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />

      {direction === "in" && <path d="M12 5v14" />}
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M6 8a7 7 0 0 1 12-2l2 6M4 12l2 6a7 7 0 0 0 12-2" />
    </svg>
  );
}

export default FloorPlan2D;