import { memo, useMemo } from "react";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

import {
  STATE_COLOR,
  STATE_LABEL,
} from "../../types";

import {
  getReportedConfidencePercent,
} from "../../types/table.types";

import type {
  FloorTable,
} from "../../types/table.types";


// Label types

export type TableLabelMode =
  | "auto"
  | "compact"
  | "detailed"
  | "hidden";

export type LabelPosition = [
  number,
  number,
  number
];

export interface TableLabelProps {
  table: FloorTable;

  position?: LabelPosition;
  mode?: TableLabelMode;

  selected?: boolean;
  connected?: boolean;
  visible?: boolean;

  showGuests?: boolean;
  showCapacity?: boolean;
  showWaiter?: boolean;
  showDishes?: boolean;
  showConfidence?: boolean;
  showDuration?: boolean;

  distanceFactor?: number;

  onSelect?: (table: FloorTable) => void;

  className?: string;
}


// Format actual seated duration.

export function formatTableDuration(
  seconds?: number
): string {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return "Unavailable";
  }

  const totalMinutes =
    Math.floor(seconds / 60);

  const hours =
    Math.floor(totalMinutes / 60);

  const minutes =
    totalMinutes % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (totalMinutes > 0) {
    return `${totalMinutes}m`;
  }

  return "< 1m";
}


// Format guest count and seating capacity.

export function formatGuestCount(
  guestCount: number,
  capacity?: number
): string {
  const guests =
    Number.isFinite(guestCount)
      ? Math.max(
          0,
          Math.floor(guestCount)
        )
      : 0;

  if (
    typeof capacity === "number" &&
    Number.isFinite(capacity) &&
    capacity > 0
  ) {
    return `${guests} / ${capacity}`;
  }

  return String(guests);
}


// Resolve label display mode.

export function resolveTableLabelMode(
  mode: TableLabelMode,
  selected: boolean,
  viewportWidth: number
): Exclude<TableLabelMode, "auto"> {
  if (mode !== "auto") {
    return mode;
  }

  if (selected) {
    return "detailed";
  }

  return viewportWidth < 768
    ? "compact"
    : "detailed";
}


// Status indicator

interface StatusIndicatorProps {
  color: string;
  connected: boolean;
}

export const StatusIndicator = memo(
  function StatusIndicator({
    color,
    connected,
  }: StatusIndicatorProps) {
    return (
      <span
        className="relative inline-flex h-2.5 w-2.5 shrink-0"
        aria-label={
          connected
            ? "Live connection"
            : "Disconnected"
        }
      >

        <span
          className="absolute inset-0 rounded-full"
          style={{
            backgroundColor:
              connected
                ? color
                : "#94a3b8",

            opacity: 0.2,
          }}
        />

        <span
          className="absolute inset-[2px] rounded-full"
          style={{
            backgroundColor:
              connected
                ? color
                : "#94a3b8",
          }}
        />

      </span>
    );
  }
);


// Label information row

interface LabelInfoRowProps {
  label: string;
  value: string;
  warning?: boolean;
}

export const LabelInfoRow = memo(
  function LabelInfoRow({
    label,
    value,
    warning = false,
  }: LabelInfoRowProps) {
    return (
      <div className="flex items-center justify-between gap-4">

        <span className="text-[10px] font-medium text-gray-500">
          {label}
        </span>

        <span
          className={[
            "max-w-[110px] truncate text-[10px] font-semibold",

            warning
              ? "text-red-600"
              : "text-gray-800",
          ].join(" ")}
          title={value}
        >
          {value}
        </span>

      </div>
    );
  }
);


// Compact table label

interface CompactLabelProps {
  table: FloorTable;

  color: string;
  connected: boolean;
  selected: boolean;

  showGuests: boolean;
  showCapacity: boolean;
}

export const CompactTableLabel = memo(
  function CompactTableLabel({
    table,
    color,
    connected,
    selected,
    showGuests,
    showCapacity,
  }: CompactLabelProps) {
    return (
      <div
        className="min-w-[88px] whitespace-nowrap rounded-xl border bg-white px-2.5 py-2 shadow-md"
        style={{
          borderColor:
            selected
              ? color
              : "#e5e7eb",
        }}
      >

        <div className="flex items-center justify-center gap-1.5">

          <StatusIndicator
            color={color}
            connected={connected}
          />

          <span className="text-[11px] font-bold text-gray-900">
            {table.name ?? table.id}
          </span>

        </div>

        <div
          className="mt-1 text-center text-[9px] font-semibold"
          style={{ color }}
        >
          {STATE_LABEL[table.state]}
        </div>

        {showGuests && (
          <div className="mt-1 text-center text-[10px] text-gray-500">

            {formatGuestCount(
              table.guestCount,

              showCapacity
                ? table.capacity
                : undefined
            )}

            {" guests"}

          </div>
        )}

        {!connected && (
          <div className="mt-1 text-center text-[9px] font-medium text-amber-600">
            Offline
          </div>
        )}

      </div>
    );
  }
);


// Detailed table label

interface DetailedLabelProps
  extends CompactLabelProps {
  showWaiter: boolean;
  showDishes: boolean;
  showConfidence: boolean;
  showDuration: boolean;
}

export const DetailedTableLabel = memo(
  function DetailedTableLabel({
    table,

    color,
    connected,
    selected,

    showGuests,
    showCapacity,
    showWaiter,
    showDishes,
    showConfidence,
    showDuration,
  }: DetailedLabelProps) {
    const confidence =
      getReportedConfidencePercent(
        table.confidence
      );

    const overCapacity =
      typeof table.capacity === "number" &&
      table.capacity > 0 &&
      table.guestCount > table.capacity;

    const occupied =
      table.state === "OCCUPIED" ||
      table.state === "SERVICE_DUE" ||
      table.state === "EATING";

    return (
      <div
        className="min-w-[155px] max-w-[220px] overflow-hidden rounded-xl border bg-white shadow-lg"
        style={{
          borderColor:
            selected
              ? color
              : "#e5e7eb",

          boxShadow:
            selected
              ? `0 0 0 2px ${color}25, 0 8px 20px rgba(0,0,0,0.12)`
              : undefined,
        }}
      >

        {/* State color strip */}

        <div
          className="h-[3px] w-full"
          style={{
            backgroundColor:
              connected
                ? color
                : "#94a3b8",
          }}
        />


        {/* Table identity */}

        <div className="px-3 py-2.5">

          <div className="flex items-center justify-between gap-3">

            <div className="flex min-w-0 items-center gap-1.5">

              <StatusIndicator
                color={color}
                connected={connected}
              />

              <span className="truncate text-xs font-bold text-gray-900">
                {table.name ?? table.id}
              </span>

            </div>

            {selected && (
              <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[8px] font-semibold text-orange-600">
                Selected
              </span>
            )}

          </div>


          {/* Current table status */}

          <div
            className="mt-2 inline-flex rounded-md px-2 py-1 text-[10px] font-semibold"
            style={{
              color,
              backgroundColor: `${color}15`,
            }}
          >
            {STATE_LABEL[table.state]}
          </div>


          {/* Actual backend information */}

          <div className="mt-2.5 space-y-1.5">

            {showGuests && (
              <LabelInfoRow
                label="Guests"
                value={formatGuestCount(
                  table.guestCount,

                  showCapacity
                    ? table.capacity
                    : undefined
                )}
                warning={overCapacity}
              />
            )}

            {!showGuests &&
              showCapacity && (
                <LabelInfoRow
                  label="Capacity"
                  value={
                    typeof table.capacity === "number"
                      ? String(table.capacity)
                      : "Unavailable"
                  }
                />
              )}

            {showWaiter && (
              <LabelInfoRow
                label="Waiter"
                value={
                  table.waiter ??
                  "Unassigned"
                }
              />
            )}

            {showDishes && (
              <LabelInfoRow
                label="Dishes"
                value={
                  table.dishesPresent === undefined
                    ? "Unavailable"
                    : table.dishesPresent
                      ? "Detected"
                      : "Not detected"
                }
              />
            )}

            {showDuration &&
              occupied && (
                <LabelInfoRow
                  label="Seated"
                  value={formatTableDuration(
                    table.seatedSeconds
                  )}
                />
              )}

            {showConfidence && (
              <LabelInfoRow
                label="Event confidence"
                value={
                  confidence === null
                    ? "Unavailable"
                    : `${confidence}%`
                }
              />
            )}

          </div>


          {/* Service information */}

          {table.serviceDue === true && (
            <div className="mt-2 rounded-md bg-red-50 px-2 py-1.5 text-[9px] font-semibold text-red-600">
              Service required
            </div>
          )}

          {table.state === "NEEDS_CLEARING" && (
            <div className="mt-2 rounded-md bg-amber-50 px-2 py-1.5 text-[9px] font-semibold text-amber-700">
              Cleaning required
            </div>
          )}

        </div>


        {/* Backend connection status */}

        <div
          className={[
            "flex items-center gap-1.5 border-t px-3 py-1.5 text-[9px] font-medium",

            connected
              ? "border-gray-100 bg-gray-50 text-gray-500"
              : "border-amber-100 bg-amber-50 text-amber-700",
          ].join(" ")}
        >

          <span
            className={[
              "h-1.5 w-1.5 rounded-full",

              connected
                ? "bg-green-500"
                : "bg-amber-500",
            ].join(" ")}
          />

          {connected
            ? "Live backend connection"
            : "Last received data"}

        </div>

      </div>
    );
  }
);


// Main 3D table label.
// Position is local to the parent table group.

export const TableLabel = memo(
  function TableLabel({
    table,

    position = [0, 1.5, 0],
    mode = "auto",

    selected = false,
    connected = true,
    visible = true,

    showGuests = true,
    showCapacity = true,
    showWaiter = true,
    showDishes = true,

    showConfidence = false,
    showDuration = true,

    distanceFactor = 10,

    onSelect,

    className = "",
  }: TableLabelProps) {
    const viewportWidth = useThree(
      (state) => state.size.width
    );

    const displayMode = useMemo(
      () =>
        resolveTableLabelMode(
          mode,
          selected,
          viewportWidth
        ),
      [
        mode,
        selected,
        viewportWidth,
      ]
    );

    const color =
      STATE_COLOR[table.state] ??
      "#94a3b8";

    const labelDistance =
      Number.isFinite(distanceFactor) &&
      distanceFactor > 0
        ? distanceFactor
        : 10;

    if (
      !visible ||
      displayMode === "hidden" ||
      !position.every(Number.isFinite)
    ) {
      return null;
    }

    const labelContent =
      displayMode === "compact" ? (
        <CompactTableLabel
          table={table}
          color={color}
          connected={connected}
          selected={selected}
          showGuests={showGuests}
          showCapacity={showCapacity}
        />
      ) : (
        <DetailedTableLabel
          table={table}
          color={color}
          connected={connected}
          selected={selected}
          showGuests={showGuests}
          showCapacity={showCapacity}
          showWaiter={showWaiter}
          showDishes={showDishes}
          showConfidence={showConfidence}
          showDuration={showDuration}
        />
      );

    return (
      <Html
        position={position}
        center
        distanceFactor={labelDistance}
        zIndexRange={
          selected
            ? [100, 0]
            : [50, 0]
        }
        style={{
          pointerEvents:
            onSelect
              ? "auto"
              : "none",

          userSelect: "none",
        }}
      >

        {onSelect ? (
          <button
            type="button"
            className={[
              "block cursor-pointer rounded-xl border-0 bg-transparent p-0 text-left",
              className,
            ].join(" ")}
            aria-label={`Select table ${table.id}, ${STATE_LABEL[table.state]}`}
            aria-pressed={selected}
            onPointerDown={(event) => {
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(table);
            }}
          >
            {labelContent}
          </button>
        ) : (
          <div className={className}>
            {labelContent}
          </div>
        )}

      </Html>
    );
  }
);

export default TableLabel;