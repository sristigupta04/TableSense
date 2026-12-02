import { memo, useMemo } from "react";
import { Html, RoundedBox } from "@react-three/drei";

import { STATE_COLOR, STATE_LABEL } from "../../types";

import type {
  FloorTable,
  TableShape,
} from "../../types/table.types";

export type Vector3 = [number, number, number];

export type WoodFinish =
  | "oak"
  | "walnut"
  | "natural"
  | "dark";

export type TableBaseStyle =
  | "auto"
  | "pedestal"
  | "four-leg";

export interface SceneDimensions {
  width: number;
  depth: number;
  scale: number;
}

export interface TableDimensions {
  width: number;
  depth: number;
  height: number;
  thickness: number;
  shape: TableShape;
}

export interface Table3DProps {
  table: FloorTable;
  dimensions: SceneDimensions;
  selected?: boolean;
  dimmed?: boolean;
  connected?: boolean;
  showLabels?: boolean;
  showAIIndicators?: boolean;
  showStatusRing?: boolean;
  showTableware?: boolean;
  shadows?: boolean;
  woodFinish?: WoodFinish;
  baseStyle?: TableBaseStyle;
  onSelect?: (table: FloorTable) => void;
}

const WOOD_COLORS: Record<WoodFinish, string> = {
  oak: "#B58B60",
  walnut: "#765039",
  natural: "#D0AD80",
  dark: "#453126",
};

const TABLE_HEIGHT = 0.82;
const TABLE_THICKNESS = 0.09;

const UNKNOWN_COLOR = "#A3A3A3";
const OFFLINE_COLOR = "#94A3B8";
const DIMMED_COLOR = "#A8A29E";

const FLOOR_ROTATION: Vector3 = [-Math.PI / 2, 0, 0];

function isPositiveNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0
  );
}

function positiveNumber(value: unknown, fallback: number) {
  return isPositiveNumber(value) ? value : fallback;
}

function hasValidDimensions(dimensions: TableDimensions) {
  return (
    isPositiveNumber(dimensions.width) &&
    isPositiveNumber(dimensions.depth) &&
    isPositiveNumber(dimensions.height) &&
    isPositiveNumber(dimensions.thickness) &&
    dimensions.thickness < dimensions.height
  );
}

function hasValidScene(dimensions: SceneDimensions) {
  return (
    isPositiveNumber(dimensions.width) &&
    isPositiveNumber(dimensions.depth) &&
    isPositiveNumber(dimensions.scale)
  );
}

// Accept both scale values and the existing scene configuration.
export function getTableDimensions(
  table: FloorTable,
  scaleOrDimensions: number | SceneDimensions
): TableDimensions {
  const rawScale =
    typeof scaleOrDimensions === "number"
      ? scaleOrDimensions
      : scaleOrDimensions.scale;

  const scale = positiveNumber(rawScale, 0.025);
  const shape = table.shape ?? "round";

  const defaultWidth = shape === "rectangle" ? 112 : 84;
  const defaultDepth = shape === "rectangle" ? 76 : 84;

  const width =
    positiveNumber(table.width, defaultWidth) * scale;

  const depth =
    positiveNumber(table.height, defaultDepth) * scale;

  const equalSides =
    shape === "round" || shape === "square";

  const diameter = Math.max(width, depth);

  return {
    width: equalSides ? diameter : width,
    depth: equalSides ? diameter : depth,
    height: TABLE_HEIGHT,
    thickness: TABLE_THICKNESS,
    shape,
  };
}

export function getTableWorldPosition(
  table: FloorTable,
  dimensions: SceneDimensions
): Vector3 {
  return [
    table.x * dimensions.scale - dimensions.width / 2,
    0,
    table.y * dimensions.scale - dimensions.depth / 2,
  ];
}

export interface TabletopProps {
  dimensions: TableDimensions;
  color?: string;
  shadows?: boolean;
}

export const Tabletop = memo(function Tabletop({
  dimensions,
  color = WOOD_COLORS.walnut,
  shadows = true,
}: TabletopProps) {
  if (!hasValidDimensions(dimensions)) return null;

  const {
    width,
    depth,
    height,
    thickness,
    shape,
  } = dimensions;

  const position: Vector3 = [
    0,
    height - thickness / 2,
    0,
  ];

  if (shape === "round") {
    return (
      <mesh
        position={position}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <cylinderGeometry
          args={[
            width / 2,
            width / 2,
            thickness,
            32,
          ]}
        />

        <meshStandardMaterial
          color={color}
          roughness={0.48}
          metalness={0.02}
        />
      </mesh>
    );
  }

  const cornerRadius = Math.min(
    0.035,
    width / 2,
    depth / 2,
    thickness / 2
  );

  return (
    <RoundedBox
      args={[width, thickness, depth]}
      radius={cornerRadius}
      smoothness={2}
      position={position}
      castShadow={shadows}
      receiveShadow={shadows}
    >
      <meshStandardMaterial
        color={color}
        roughness={0.48}
        metalness={0.02}
      />
    </RoundedBox>
  );
});

export interface TableBaseProps {
  dimensions: TableDimensions;
  color?: string;
  shadows?: boolean;
}

export const PedestalBase = memo(function PedestalBase({
  dimensions,
  color = "#38332F",
  shadows = true,
}: TableBaseProps) {
  if (!hasValidDimensions(dimensions)) return null;

  const baseHeight =
    dimensions.height - dimensions.thickness;

  const shortestSide = Math.min(
    dimensions.width,
    dimensions.depth
  );

  const footRadius = Math.min(
    0.38,
    shortestSide * 0.25
  );

  const stemRadius = Math.min(
    0.09,
    shortestSide * 0.08
  );

  const footHeight = Math.min(0.07, baseHeight * 0.2);
  const plateHeight = Math.min(0.05, baseHeight * 0.15);

  return (
    <group name="pedestal-base">
      <mesh
        position={[0, baseHeight / 2, 0]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <cylinderGeometry
          args={[
            stemRadius,
            stemRadius * 1.2,
            baseHeight,
            16,
          ]}
        />

        <meshStandardMaterial
          color={color}
          roughness={0.45}
          metalness={0.55}
        />
      </mesh>

      <mesh
        position={[0, footHeight / 2, 0]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <cylinderGeometry
          args={[
            footRadius,
            footRadius * 1.1,
            footHeight,
            24,
          ]}
        />

        <meshStandardMaterial
          color={color}
          roughness={0.5}
          metalness={0.4}
        />
      </mesh>

      <mesh
        position={[
          0,
          baseHeight - plateHeight / 2,
          0,
        ]}
      >
        <cylinderGeometry
          args={[
            footRadius * 0.7,
            footRadius * 0.7,
            plateHeight,
            16,
          ]}
        />

        <meshStandardMaterial
          color={color}
          roughness={0.5}
          metalness={0.4}
        />
      </mesh>
    </group>
  );
});

export const FourLegBase = memo(function FourLegBase({
  dimensions,
  color = "#503728",
  shadows = true,
}: TableBaseProps) {
  if (!hasValidDimensions(dimensions)) return null;

  const {
    width,
    depth,
    height,
    thickness,
  } = dimensions;

  const legHeight = height - thickness;

  const legSize = Math.min(
    0.085,
    width * 0.1,
    depth * 0.1
  );

  const xOffset = width * 0.36;
  const zOffset = depth * 0.36;

  const positions: Vector3[] = [
    [-xOffset, legHeight / 2, -zOffset],
    [xOffset, legHeight / 2, -zOffset],
    [-xOffset, legHeight / 2, zOffset],
    [xOffset, legHeight / 2, zOffset],
  ];

  const frameHeight = Math.min(0.1, legHeight * 0.2);

  return (
    <group name="four-leg-base">
      {positions.map((position, index) => (
        <mesh
          key={index}
          position={position}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <boxGeometry
            args={[legSize, legHeight, legSize]}
          />

          <meshStandardMaterial
            color={color}
            roughness={0.65}
          />
        </mesh>
      ))}

      <mesh
        position={[
          0,
          legHeight - frameHeight / 2,
          0,
        ]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <boxGeometry
          args={[
            width * 0.78,
            frameHeight,
            depth * 0.78,
          ]}
        />

        <meshStandardMaterial
          color={color}
          roughness={0.7}
        />
      </mesh>
    </group>
  );
});

export interface TableStatusRingProps {
  dimensions: TableDimensions;
  color: string;
  selected?: boolean;
  connected?: boolean;
}

export const TableStatusRing = memo(function TableStatusRing({
  dimensions,
  color,
  selected = false,
  connected = true,
}: TableStatusRingProps) {
  if (!hasValidDimensions(dimensions)) return null;

  const ringColor = connected ? color : OFFLINE_COLOR;

  const padding = 0.16;
  const thickness = selected ? 0.075 : 0.045;
  const opacity = selected ? 1 : 0.75;

  if (dimensions.shape === "round") {
    const radius = dimensions.width / 2 + padding;

    return (
      <mesh
        position={[0, 0.018, 0]}
        rotation={FLOOR_ROTATION}
      >
        <ringGeometry
          args={[
            radius,
            radius + thickness,
            48,
          ]}
        />

        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={opacity}
          depthWrite={false}
        />
      </mesh>
    );
  }

  const width = dimensions.width + padding * 2;
  const depth = dimensions.depth + padding * 2;

  return (
    <group
      name="table-status-ring"
      position={[0, 0.018, 0]}
    >
      {[-1, 1].map((side) => (
        <mesh
          key={`horizontal-${side}`}
          position={[0, 0, side * depth / 2]}
          rotation={FLOOR_ROTATION}
        >
          <planeGeometry
            args={[width + thickness, thickness]}
          />

          <meshBasicMaterial
            color={ringColor}
            transparent
            opacity={opacity}
            depthWrite={false}
          />
        </mesh>
      ))}

      {[-1, 1].map((side) => (
        <mesh
          key={`vertical-${side}`}
          position={[side * width / 2, 0, 0]}
          rotation={FLOOR_ROTATION}
        >
          <planeGeometry
            args={[
              thickness,
              Math.max(0.001, depth - thickness),
            ]}
          />

          <meshBasicMaterial
            color={ringColor}
            transparent
            opacity={opacity}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
});

export interface TableStatusLightProps {
  position: Vector3;
  color: string;
  connected?: boolean;
}

export const TableStatusLight = memo(function TableStatusLight({
  position,
  color,
  connected = true,
}: TableStatusLightProps) {
  if (
    position.length !== 3 ||
    !position.every(Number.isFinite)
  ) {
    return null;
  }

  const lightColor = connected ? color : OFFLINE_COLOR;

  return (
    <mesh position={position}>
      <sphereGeometry args={[0.045, 12, 8]} />

      <meshStandardMaterial
        color={lightColor}
        emissive={lightColor}
        emissiveIntensity={connected ? 0.8 : 0}
        roughness={0.4}
      />
    </mesh>
  );
});

export interface TablewareProps {
  dimensions: TableDimensions;
  shadows?: boolean;
}

// A symbolic plate represents dish presence, not a dish count.
export const Tableware = memo(function Tableware({
  dimensions,
  shadows = true,
}: TablewareProps) {
  if (!hasValidDimensions(dimensions)) return null;

  const plateRadius = Math.min(
    0.12,
    dimensions.width * 0.12,
    dimensions.depth * 0.12
  );

  return (
    <group
      name="tableware"
      position={[0, dimensions.height, 0]}
    >
      <mesh
        position={[0, 0.018, 0]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <cylinderGeometry
          args={[
            plateRadius,
            plateRadius * 0.85,
            0.036,
            24,
          ]}
        />

        <meshStandardMaterial
          color="#F5F3EE"
          roughness={0.3}
        />
      </mesh>

      <mesh
        position={[0, 0.039, 0]}
        rotation={FLOOR_ROTATION}
      >
        <ringGeometry
          args={[
            plateRadius * 0.78,
            plateRadius * 0.94,
            24,
          ]}
        />

        <meshStandardMaterial
          color="#D8D5CE"
          roughness={0.45}
        />
      </mesh>
    </group>
  );
});

export interface TableInformationLabelProps {
  table: FloorTable;
  position: Vector3;
  selected?: boolean;
  connected?: boolean;
}

export const TableInformationLabel = memo(
  function TableInformationLabel({
    table,
    position,
    selected = false,
    connected = true,
  }: TableInformationLabelProps) {
    const statusColor =
      STATE_COLOR[table.state] ?? UNKNOWN_COLOR;

    const statusLabel =
      STATE_LABEL[table.state] ?? "Unknown";

    const capacity =
      typeof table.capacity === "number" &&
      Number.isInteger(table.capacity) &&
      table.capacity > 0
        ? table.capacity
        : null;

    const guestCount =
      typeof table.guestCount === "number" &&
      Number.isFinite(table.guestCount) &&
      table.guestCount >= 0
        ? table.guestCount
        : null;

    const guestLabel =
      guestCount === null
        ? "Guests unavailable"
        : `${guestCount}${
            capacity !== null ? ` / ${capacity}` : ""
          } guests`;

    const tableName =
      table.name?.trim() || table.id;

    return (
      <Html
        position={position}
        center
        distanceFactor={10}
        zIndexRange={[100, 0]}
        style={{
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        <div
          className={`min-w-[96px] max-w-[160px] rounded-lg border bg-white px-3 py-2 text-center shadow-sm ${
            selected
              ? "border-brand-500 ring-2 ring-brand-100"
              : "border-neutral-200"
          }`}
        >
          <div className="flex min-w-0 items-center justify-center gap-2">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: connected
                  ? statusColor
                  : OFFLINE_COLOR,
              }}
            />

            <span
              title={tableName}
              className="min-w-0 truncate text-xs font-semibold text-heading"
            >
              {tableName}
            </span>
          </div>

          <p className="mb-0 mt-1 break-words text-[11px] font-medium leading-snug text-heading">
            {statusLabel}
          </p>

          <p className="mb-0 mt-1 break-words text-[10px] tabular-nums text-muted">
            {guestLabel}
          </p>

          {!connected && (
            <p className="mb-0 mt-1 text-[10px] text-amber-700">
              Last received data
            </p>
          )}
        </div>
      </Html>
    );
  }
);

export const Table3D = memo(function Table3D({
  table,
  dimensions,
  selected = false,
  dimmed = false,
  connected = true,
  showLabels = true,
  showAIIndicators = false,
  showStatusRing = true,
  showTableware = false,
  shadows = true,
  woodFinish = "walnut",
  baseStyle = "auto",
  onSelect,
}: Table3DProps) {
  const tableDimensions = useMemo(
    () => getTableDimensions(table, dimensions.scale),
    [table, dimensions.scale]
  );

  const position = getTableWorldPosition(table, dimensions);

  const rotation =
    typeof table.rotation === "number" &&
    Number.isFinite(table.rotation)
      ? -(table.rotation * Math.PI) / 180
      : 0;

  const statusColor =
    STATE_COLOR[table.state] ?? UNKNOWN_COLOR;

  const woodColor =
    WOOD_COLORS[woodFinish] ?? WOOD_COLORS.walnut;

  const tableColor =
    dimmed && !selected
      ? DIMMED_COLOR
      : woodColor;

  const usePedestal =
    baseStyle === "pedestal" ||
    (
      baseStyle === "auto" &&
      tableDimensions.shape === "round"
    );

  if (
    !hasValidScene(dimensions) ||
    !hasValidDimensions(tableDimensions) ||
    !Number.isFinite(table.x) ||
    !Number.isFinite(table.y) ||
    !position.every(Number.isFinite)
  ) {
    return null;
  }

  return (
    <group
      name={`table-${table.id}`}
      position={position}
      onClick={
        onSelect
          ? (event) => {
              event.stopPropagation();
              onSelect(table);
            }
          : undefined
      }
    >
      <group rotation={[0, rotation, 0]}>
        <Tabletop
          dimensions={tableDimensions}
          color={tableColor}
          shadows={shadows}
        />

        {usePedestal ? (
          <PedestalBase
            dimensions={tableDimensions}
            color={
              dimmed && !selected
                ? DIMMED_COLOR
                : undefined
            }
            shadows={shadows}
          />
        ) : (
          <FourLegBase
            dimensions={tableDimensions}
            color={tableColor}
            shadows={shadows}
          />
        )}

        {showStatusRing && (
          <TableStatusRing
            dimensions={tableDimensions}
            color={statusColor}
            selected={selected}
            connected={connected}
          />
        )}

        {showAIIndicators && (
          <TableStatusLight
            position={[
              tableDimensions.width * 0.3,
              tableDimensions.height + 0.05,
              0,
            ]}
            color={statusColor}
            connected={connected}
          />
        )}

        {showTableware && table.dishesPresent === true && (
          <Tableware
            dimensions={tableDimensions}
            shadows={shadows}
          />
        )}
      </group>

      {/* RestaurantScene can disable this to avoid duplicate labels. */}
      {showLabels && (
        <TableInformationLabel
          table={table}
          position={[
            0,
            tableDimensions.height + 0.65,
            0,
          ]}
          selected={selected}
          connected={connected}
        />
      )}
    </group>
  );
});

export default Table3D;