import { memo, useMemo } from "react";
import { Html, RoundedBox } from "@react-three/drei";

import {
  STATE_COLOR,
  STATE_LABEL,
} from "../../types";

import type {
  FloorTable,
  TableShape,
} from "../../types/table.types";


// Shared 3D types

export type Vector3 = [
  number,
  number,
  number
];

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


// Table materials

const WOOD_COLORS: Record<
  WoodFinish,
  string
> = {
  oak: "#b58b60",
  walnut: "#765039",
  natural: "#d0ad80",
  dark: "#453126",
};


// Dimension helpers

function positiveNumber(
  value: unknown,
  fallback: number
): number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0
  )
    ? value
    : fallback;
}


// Accept either a numeric scale or scene dimensions.
// This supports both existing RestaurantScene calls.

export function getTableDimensions(
  table: FloorTable,
  scaleOrDimensions: number | SceneDimensions
): TableDimensions {
  const rawScale =
    typeof scaleOrDimensions === "number"
      ? scaleOrDimensions
      : scaleOrDimensions.scale;

  const scale = positiveNumber(
    rawScale,
    0.025
  );

  const shape = table.shape ?? "round";

  const defaultWidth =
    shape === "rectangle"
      ? 112
      : 84;

  const defaultDepth =
    shape === "rectangle"
      ? 76
      : 84;

  const width =
    positiveNumber(
      table.width,
      defaultWidth
    ) * scale;

  const depth =
    positiveNumber(
      table.height,
      defaultDepth
    ) * scale;

  const diameter = Math.max(
    width,
    depth
  );

  return {
    width:
      shape === "round" ||
      shape === "square"
        ? diameter
        : width,

    depth:
      shape === "round" ||
      shape === "square"
        ? diameter
        : depth,

    height: 0.82,
    thickness: 0.09,

    shape,
  };
}


// Convert layout coordinates into world coordinates.

export function getTableWorldPosition(
  table: FloorTable,
  dimensions: SceneDimensions
): Vector3 {
  return [
    table.x * dimensions.scale -
      dimensions.width / 2,

    0,

    table.y * dimensions.scale -
      dimensions.depth / 2,
  ];
}


// Tabletop

export interface TabletopProps {
  dimensions: TableDimensions;
  color?: string;
  shadows?: boolean;
}

export const Tabletop = memo(
  function Tabletop({
    dimensions,
    color = WOOD_COLORS.walnut,
    shadows = true,
  }: TabletopProps) {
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
              48,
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

    return (
      <RoundedBox
        args={[
          width,
          thickness,
          depth,
        ]}
        radius={Math.min(
          0.035,
          thickness / 2
        )}
        smoothness={3}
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
  }
);


// Central pedestal base

export interface TableBaseProps {
  dimensions: TableDimensions;
  color?: string;
  shadows?: boolean;
}

export const PedestalBase = memo(
  function PedestalBase({
    dimensions,
    color = "#38332f",
    shadows = true,
  }: TableBaseProps) {
    const baseHeight =
      dimensions.height -
      dimensions.thickness;

    const radius = Math.min(
      dimensions.width,
      dimensions.depth
    );

    const footRadius = Math.min(
      0.38,
      radius * 0.25
    );

    const stemRadius = Math.min(
      0.09,
      radius * 0.08
    );

    return (
      <group name="pedestal-base">

        {/* Central support */}

        <mesh
          position={[
            0,
            baseHeight / 2,
            0,
          ]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <cylinderGeometry
            args={[
              stemRadius,
              stemRadius * 1.2,
              baseHeight,
              24,
            ]}
          />

          <meshStandardMaterial
            color={color}
            roughness={0.45}
            metalness={0.55}
          />
        </mesh>

        {/* Floor support */}

        <mesh
          position={[0, 0.035, 0]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <cylinderGeometry
            args={[
              footRadius,
              footRadius * 1.1,
              0.07,
              32,
            ]}
          />

          <meshStandardMaterial
            color={color}
            roughness={0.5}
            metalness={0.4}
          />
        </mesh>

        {/* Upper support plate */}

        <mesh
          position={[
            0,
            baseHeight - 0.025,
            0,
          ]}
        >
          <cylinderGeometry
            args={[
              footRadius * 0.7,
              footRadius * 0.7,
              0.05,
              24,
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
  }
);


// Traditional four-leg table base

export const FourLegBase = memo(
  function FourLegBase({
    dimensions,
    color = "#503728",
    shadows = true,
  }: TableBaseProps) {
    const {
      width,
      depth,
      height,
      thickness,
    } = dimensions;

    const legHeight =
      height - thickness;

    const legSize = Math.min(
      0.085,
      width * 0.1,
      depth * 0.1
    );

    const xOffset = width * 0.36;
    const zOffset = depth * 0.36;

    const positions: Vector3[] = [
      [
        -xOffset,
        legHeight / 2,
        -zOffset,
      ],
      [
        xOffset,
        legHeight / 2,
        -zOffset,
      ],
      [
        -xOffset,
        legHeight / 2,
        zOffset,
      ],
      [
        xOffset,
        legHeight / 2,
        zOffset,
      ],
    ];

    return (
      <group name="four-leg-base">

        {positions.map(
          (position, index) => (
            <RoundedBox
              key={`leg-${index}`}
              args={[
                legSize,
                legHeight,
                legSize,
              ]}
              radius={Math.min(
                0.012,
                legSize / 2
              )}
              smoothness={2}
              position={position}
              castShadow={shadows}
              receiveShadow={shadows}
            >
              <meshStandardMaterial
                color={color}
                roughness={0.65}
              />
            </RoundedBox>
          )
        )}

        {/* Support frame beneath tabletop */}

        <mesh
          position={[
            0,
            legHeight - 0.055,
            0,
          ]}
          castShadow={shadows}
        >
          <boxGeometry
            args={[
              width * 0.78,
              0.1,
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
  }
);


// Table status ring

export interface TableStatusRingProps {
  dimensions: TableDimensions;
  color: string;
  selected?: boolean;
  connected?: boolean;
}

export const TableStatusRing = memo(
  function TableStatusRing({
    dimensions,
    color,
    selected = false,
    connected = true,
  }: TableStatusRingProps) {
    const ringColor =
      connected
        ? color
        : "#94a3b8";

    const padding = 0.16;

    const opacity =
      selected ? 0.95 : 0.65;

    if (dimensions.shape === "round") {
      const radius =
        dimensions.width / 2 +
        padding;

      return (
        <mesh
          position={[0, 0.018, 0]}
          rotation={[
            -Math.PI / 2,
            0,
            0,
          ]}
        >
          <ringGeometry
            args={[
              radius,
              radius + 0.045,
              64,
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

    const width =
      dimensions.width +
      padding * 2;

    const depth =
      dimensions.depth +
      padding * 2;

    const thickness = 0.045;

    return (
      <group position={[0, 0.018, 0]}>

        {[-1, 1].map((side) => (
          <mesh
            key={`horizontal-${side}`}
            position={[
              0,
              0,
              side * depth / 2,
            ]}
            rotation={[
              -Math.PI / 2,
              0,
              0,
            ]}
          >
            <planeGeometry
              args={[
                width + thickness,
                thickness,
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

        {[-1, 1].map((side) => (
          <mesh
            key={`vertical-${side}`}
            position={[
              side * width / 2,
              0,
              0,
            ]}
            rotation={[
              -Math.PI / 2,
              0,
              0,
            ]}
          >
            <planeGeometry
              args={[
                thickness,
                depth,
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
  }
);


// Small status indicator

export interface TableStatusLightProps {
  position: Vector3;
  color: string;
  connected?: boolean;
}

export const TableStatusLight = memo(
  function TableStatusLight({
    position,
    color,
    connected = true,
  }: TableStatusLightProps) {
    const lightColor =
      connected
        ? color
        : "#94a3b8";

    return (
      <mesh position={position}>
        <sphereGeometry
          args={[0.045, 16, 12]}
        />

        <meshStandardMaterial
          color={lightColor}
          emissive={lightColor}
          emissiveIntensity={
            connected ? 0.8 : 0
          }
          roughness={0.4}
        />
      </mesh>
    );
  }
);


// Decorative tableware.
// Individual dish counts are not provided by the backend.

export interface TablewareProps {
  dimensions: TableDimensions;
  shadows?: boolean;
}

export const Tableware = memo(
  function Tableware({
    dimensions,
    shadows = true,
  }: TablewareProps) {
    const plateRadius = Math.min(
      0.12,
      dimensions.width * 0.12,
      dimensions.depth * 0.12
    );

    return (
      <group
        position={[
          0,
          dimensions.height,
          0,
        ]}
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
              32,
            ]}
          />

          <meshStandardMaterial
            color="#f5f3ee"
            roughness={0.3}
          />
        </mesh>

        <mesh
          position={[0, 0.039, 0]}
          rotation={[
            -Math.PI / 2,
            0,
            0,
          ]}
        >
          <ringGeometry
            args={[
              plateRadius * 0.78,
              plateRadius * 0.94,
              32,
            ]}
          />

          <meshStandardMaterial
            color="#d8d5ce"
            roughness={0.45}
          />
        </mesh>

      </group>
    );
  }
);


// Optional table information label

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
    const color =
      STATE_COLOR[table.state];

    return (
      <Html
        position={position}
        center
        distanceFactor={10}
        style={{
          pointerEvents: "none",
        }}
      >
        <div
          className="min-w-[100px] whitespace-nowrap rounded-xl border bg-white px-3 py-2 shadow-lg"
          style={{
            borderColor: selected
              ? color
              : "#e5e7eb",
          }}
        >

          <div className="flex items-center gap-2">

            <span
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor:
                  connected
                    ? color
                    : "#94a3b8",
              }}
            />

            <span className="text-xs font-bold text-gray-900">
              {table.name ?? table.id}
            </span>

          </div>

          <div
            className="mt-1 text-[10px] font-semibold"
            style={{ color }}
          >
            {STATE_LABEL[table.state]}
          </div>

          <div className="mt-1 text-[10px] text-gray-500">
            {table.guestCount}
            {typeof table.capacity === "number"
              ? ` / ${table.capacity}`
              : ""} guests
          </div>

          {!connected && (
            <div className="mt-1 text-[9px] text-amber-600">
              Last received data
            </div>
          )}

        </div>
      </Html>
    );
  }
);


// Main 3D table component

export const Table3D = memo(
  function Table3D({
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
      () =>
        getTableDimensions(
          table,
          dimensions.scale
        ),
      [table, dimensions.scale]
    );

    const position = useMemo(
      () =>
        getTableWorldPosition(
          table,
          dimensions
        ),
      [
        table.x,
        table.y,
        dimensions.width,
        dimensions.depth,
        dimensions.scale,
      ]
    );

    const rotation =
      -(
        (table.rotation ?? 0) *
        Math.PI
      ) / 180;

    const statusColor =
      STATE_COLOR[table.state];

    const woodColor =
      WOOD_COLORS[woodFinish];

    const tableColor = dimmed
      ? "#a8a29e"
      : woodColor;

    const usePedestal =
      baseStyle === "pedestal" ||
      (
        baseStyle === "auto" &&
        tableDimensions.shape === "round"
      );

    const validPosition =
      Number.isFinite(table.x) &&
      Number.isFinite(table.y) &&
      Number.isFinite(dimensions.width) &&
      Number.isFinite(dimensions.depth) &&
      Number.isFinite(dimensions.scale) &&
      dimensions.width > 0 &&
      dimensions.depth > 0 &&
      dimensions.scale > 0 &&
      position.every(Number.isFinite);

    if (!validPosition) {
      return null;
    }

    return (
      <group
        name={`table-${table.id}`}
        position={position}
        rotation={[0, rotation, 0]}
        onClick={
          onSelect
            ? (event) => {
                event.stopPropagation();
                onSelect(table);
              }
            : undefined
        }
      >

        {/* Table surface */}

        <Tabletop
          dimensions={tableDimensions}
          color={tableColor}
          shadows={shadows}
        />

        {/* Table support */}

        {usePedestal ? (
          <PedestalBase
            dimensions={tableDimensions}
            shadows={shadows}
          />
        ) : (
          <FourLegBase
            dimensions={tableDimensions}
            color={tableColor}
            shadows={shadows}
          />
        )}

        {/* Live table status */}

        {showStatusRing && (
          <TableStatusRing
            dimensions={tableDimensions}
            color={statusColor}
            selected={selected}
            connected={connected}
          />
        )}

        {/* Optional backend state indicator */}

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

        {/* Decorative representation of dish presence */}

        {showTableware &&
          table.dishesPresent === true && (
            <Tableware
              dimensions={tableDimensions}
              shadows={shadows}
            />
          )}

        {/* Optional information label */}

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
  }
);

export default Table3D;