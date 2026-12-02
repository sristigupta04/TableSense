import { memo, useMemo } from "react";
import { RoundedBox } from "@react-three/drei";

import type {
  FloorTable,
  TableShape,
} from "../../types/table.types";

export type ChairStyle = "modern" | "classic" | "premium";

export type ChairWoodFinish =
  | "oak"
  | "walnut"
  | "natural"
  | "dark";

export type ChairPosition = [number, number, number];

export interface ChairPlacement {
  position: ChairPosition;
  rotation: number;
}

export interface Chair3DProps {
  position?: ChairPosition;
  rotation?: number;
  scale?: number;
  style?: ChairStyle;
  woodFinish?: ChairWoodFinish;
  upholsteryColor?: string;
  shadows?: boolean;
  visible?: boolean;
}

export interface ChairTableDimensions {
  width: number;
  depth: number;
  shape: TableShape;
}

export interface TableChairsProps {
  table: FloorTable;
  dimensions: ChairTableDimensions;
  style?: ChairStyle;
  woodFinish?: ChairWoodFinish;
  upholsteryColor?: string;
  shadows?: boolean;
  visible?: boolean;
}

const WOOD_COLORS: Record<ChairWoodFinish, string> = {
  oak: "#B58B60",
  walnut: "#765039",
  natural: "#D0AD80",
  dark: "#453126",
};

const UPHOLSTERY_COLORS: Record<ChairStyle, string> = {
  modern: "#D6C8B6",
  classic: "#A78B71",
  premium: "#E5D8C6",
};

const SEAT_WIDTH = 0.44;
const SEAT_DEPTH = 0.44;
const SEAT_HEIGHT = 0.45;
const SEAT_THICKNESS = 0.065;

const BACK_HEIGHT = 0.43;
const LEG_WIDTH = 0.045;

const CHAIR_CLEARANCE = 0.3;
const MAX_CHAIRS = 32;

const LEG_HEIGHT = SEAT_HEIGHT - SEAT_THICKNESS;
const LEG_X_OFFSET = SEAT_WIDTH * 0.39;
const LEG_Z_OFFSET = SEAT_DEPTH * 0.39;

const LEG_POSITIONS: ChairPosition[] = [
  [-LEG_X_OFFSET, LEG_HEIGHT / 2, -LEG_Z_OFFSET],
  [LEG_X_OFFSET, LEG_HEIGHT / 2, -LEG_Z_OFFSET],
  [-LEG_X_OFFSET, LEG_HEIGHT / 2, LEG_Z_OFFSET],
  [LEG_X_OFFSET, LEG_HEIGHT / 2, LEG_Z_OFFSET],
];

const DEFAULT_POSITION: ChairPosition = [0, 0, 0];

function positiveNumber(value: unknown, fallback: number) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0
    ? value
    : fallback;
}

function normalizeCapacity(capacity: unknown) {
  if (
    typeof capacity !== "number" ||
    !Number.isFinite(capacity) ||
    capacity <= 0
  ) {
    return 0;
  }

  return Math.min(MAX_CHAIRS, Math.floor(capacity));
}

function getFacingRotation(x: number, z: number) {
  return Math.atan2(-x, -z);
}

export function getRoundChairPositions(
  capacity: number,
  radius: number,
  clearance = CHAIR_CLEARANCE
): ChairPlacement[] {
  const count = normalizeCapacity(capacity);

  if (count === 0) return [];

  const tableRadius = positiveNumber(radius, 0.75);
  const gap = positiveNumber(clearance, CHAIR_CLEARANCE);
  const chairRadius = tableRadius + gap;

  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * Math.PI * 2;

    const x = Math.sin(angle) * chairRadius;
    const z = Math.cos(angle) * chairRadius;

    return {
      position: [x, 0, z],
      rotation: getFacingRotation(x, z),
    };
  });
}

export function getRectangularChairPositions(
  capacity: number,
  width: number,
  depth: number,
  clearance = CHAIR_CLEARANCE
): ChairPlacement[] {
  const count = normalizeCapacity(capacity);

  if (count === 0) return [];

  const tableWidth = positiveNumber(width, 1.4);
  const tableDepth = positiveNumber(depth, 0.9);
  const gap = positiveNumber(clearance, CHAIR_CLEARANCE);

  const halfWidth = tableWidth / 2;
  const halfDepth = tableDepth / 2;

  const placements: ChairPlacement[] = [];

  function addChair(x: number, z: number, rotation: number) {
    placements.push({
      position: [x, 0, z],
      rotation,
    });
  }

  if (count === 1) {
    addChair(0, halfDepth + gap, Math.PI);

    return placements;
  }

  if (count === 2) {
    if (tableWidth >= tableDepth) {
      addChair(-halfWidth - gap, 0, Math.PI / 2);
      addChair(halfWidth + gap, 0, -Math.PI / 2);
    } else {
      addChair(0, -halfDepth - gap, 0);
      addChair(0, halfDepth + gap, Math.PI);
    }

    return placements;
  }

  const sides = [
    {
      length: tableWidth,
      count: 0,
      rotation: Math.PI,
      position: (offset: number): ChairPosition => [
        offset,
        0,
        halfDepth + gap,
      ],
    },
    {
      length: tableWidth,
      count: 0,
      rotation: 0,
      position: (offset: number): ChairPosition => [
        offset,
        0,
        -halfDepth - gap,
      ],
    },
    {
      length: tableDepth,
      count: 0,
      rotation: Math.PI / 2,
      position: (offset: number): ChairPosition => [
        -halfWidth - gap,
        0,
        offset,
      ],
    },
    {
      length: tableDepth,
      count: 0,
      rotation: -Math.PI / 2,
      position: (offset: number): ChairPosition => [
        halfWidth + gap,
        0,
        offset,
      ],
    },
  ];

  // Distribute seats according to the available length of each side.
  for (let index = 0; index < count; index++) {
    let bestSide = 0;
    let bestSpace = -Infinity;

    sides.forEach((side, sideIndex) => {
      const space = side.length / (side.count + 1);

      if (space > bestSpace) {
        bestSpace = space;
        bestSide = sideIndex;
      }
    });

    sides[bestSide].count++;
  }

  for (const side of sides) {
    if (side.count === 0) continue;

    const spacing = side.length / side.count;

    for (let index = 0; index < side.count; index++) {
      const offset =
        -side.length / 2 + spacing * (index + 0.5);

      placements.push({
        position: side.position(offset),
        rotation: side.rotation,
      });
    }
  }

  return placements;
}

function createChairPlacements(
  capacity: unknown,
  width: number,
  depth: number,
  shape: TableShape
): ChairPlacement[] {
  const count = normalizeCapacity(capacity);

  if (
    count === 0 ||
    !Number.isFinite(width) ||
    !Number.isFinite(depth) ||
    width <= 0 ||
    depth <= 0
  ) {
    return [];
  }

  if (shape === "round") {
    return getRoundChairPositions(
      count,
      Math.max(width, depth) / 2
    );
  }

  return getRectangularChairPositions(
    count,
    width,
    depth
  );
}

export function getChairPlacements(
  table: FloorTable,
  dimensions: ChairTableDimensions
): ChairPlacement[] {
  return createChairPlacements(
    table.capacity,
    dimensions.width,
    dimensions.depth,
    dimensions.shape
  );
}

interface ChairLegsProps {
  color: string;
  shadows: boolean;
  style: ChairStyle;
}

export const ChairLegs = memo(function ChairLegs({
  color,
  shadows,
  style,
}: ChairLegsProps) {
  const isModern = style === "modern";

  return (
    <group name="chair-legs">
      {LEG_POSITIONS.map((position, index) => (
        <mesh
          key={index}
          position={position}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          {isModern ? (
            <cylinderGeometry
              args={[
                LEG_WIDTH * 0.55,
                LEG_WIDTH * 0.4,
                LEG_HEIGHT,
                8,
              ]}
            />
          ) : (
            <boxGeometry
              args={[
                LEG_WIDTH,
                LEG_HEIGHT,
                LEG_WIDTH,
              ]}
            />
          )}

          <meshStandardMaterial
            color={color}
            roughness={0.65}
            metalness={isModern ? 0.15 : 0.02}
          />
        </mesh>
      ))}
    </group>
  );
});

interface ChairSeatProps {
  woodColor: string;
  upholsteryColor: string;
  shadows: boolean;
  style: ChairStyle;
}

export const ChairSeat = memo(function ChairSeat({
  woodColor,
  upholsteryColor,
  shadows,
  style,
}: ChairSeatProps) {
  const cushionHeight =
    style === "premium" ? 0.065 : 0.045;

  return (
    <group name="chair-seat">
      <RoundedBox
        args={[
          SEAT_WIDTH,
          SEAT_THICKNESS,
          SEAT_DEPTH,
        ]}
        radius={0.02}
        smoothness={2}
        position={[
          0,
          SEAT_HEIGHT - SEAT_THICKNESS / 2,
          0,
        ]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <meshStandardMaterial
          color={woodColor}
          roughness={0.65}
        />
      </RoundedBox>

      <RoundedBox
        args={[
          SEAT_WIDTH * 0.94,
          cushionHeight,
          SEAT_DEPTH * 0.94,
        ]}
        radius={0.02}
        smoothness={2}
        position={[
          0,
          SEAT_HEIGHT + cushionHeight / 2,
          0,
        ]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <meshStandardMaterial
          color={upholsteryColor}
          roughness={0.92}
          metalness={0}
        />
      </RoundedBox>
    </group>
  );
});

interface ChairBackrestProps {
  woodColor: string;
  upholsteryColor: string;
  shadows: boolean;
  style: ChairStyle;
}

export const ChairBackrest = memo(function ChairBackrest({
  woodColor,
  upholsteryColor,
  shadows,
  style,
}: ChairBackrestProps) {
  const backZ = -SEAT_DEPTH / 2 + 0.025;
  const backY = SEAT_HEIGHT + BACK_HEIGHT / 2;

  const supportWidth = 0.045;

  return (
    <group name="chair-backrest">
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          position={[
            side * SEAT_WIDTH * 0.39,
            backY,
            backZ,
          ]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <boxGeometry
            args={[
              supportWidth,
              BACK_HEIGHT,
              supportWidth,
            ]}
          />

          <meshStandardMaterial
            color={woodColor}
            roughness={0.65}
          />
        </mesh>
      ))}

      {style === "classic" ? (
        <group name="classic-backrest">
          <RoundedBox
            args={[
              SEAT_WIDTH * 0.96,
              0.095,
              0.055,
            ]}
            radius={0.015}
            smoothness={2}
            position={[
              0,
              SEAT_HEIGHT + BACK_HEIGHT - 0.05,
              backZ,
            ]}
            castShadow={shadows}
            receiveShadow={shadows}
          >
            <meshStandardMaterial
              color={woodColor}
              roughness={0.65}
            />
          </RoundedBox>

          {[-1, 0, 1].map((index) => (
            <mesh
              key={index}
              position={[
                index * 0.09,
                backY,
                backZ,
              ]}
              castShadow={shadows}
              receiveShadow={shadows}
            >
              <boxGeometry
                args={[
                  0.035,
                  BACK_HEIGHT * 0.7,
                  0.035,
                ]}
              />

              <meshStandardMaterial
                color={woodColor}
                roughness={0.7}
              />
            </mesh>
          ))}
        </group>
      ) : (
        <RoundedBox
          args={[
            SEAT_WIDTH * 0.95,
            BACK_HEIGHT * 0.76,
            style === "premium" ? 0.085 : 0.06,
          ]}
          radius={0.025}
          smoothness={2}
          position={[
            0,
            backY + 0.045,
            backZ,
          ]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <meshStandardMaterial
            color={upholsteryColor}
            roughness={0.9}
            metalness={0}
          />
        </RoundedBox>
      )}
    </group>
  );
});

export const Chair3D = memo(function Chair3D({
  position = DEFAULT_POSITION,
  rotation = 0,
  scale = 1,
  style = "premium",
  woodFinish = "walnut",
  upholsteryColor,
  shadows = true,
  visible = true,
}: Chair3DProps) {
  if (
    !visible ||
    position.length !== 3 ||
    !position.every(Number.isFinite) ||
    !Number.isFinite(rotation)
  ) {
    return null;
  }

  const woodColor =
    WOOD_COLORS[woodFinish] ?? WOOD_COLORS.walnut;

  const cushionColor =
    upholsteryColor?.trim() ||
    UPHOLSTERY_COLORS[style] ||
    UPHOLSTERY_COLORS.premium;

  const chairScale = positiveNumber(scale, 1);

  return (
    <group
      name="restaurant-chair"
      position={position}
      rotation={[0, rotation, 0]}
      scale={chairScale}
    >
      <ChairLegs
        color={woodColor}
        shadows={shadows}
        style={style}
      />

      <ChairSeat
        woodColor={woodColor}
        upholsteryColor={cushionColor}
        shadows={shadows}
        style={style}
      />

      <ChairBackrest
        woodColor={woodColor}
        upholsteryColor={cushionColor}
        shadows={shadows}
        style={style}
      />
    </group>
  );
});

export const TableChairs = memo(function TableChairs({
  table,
  dimensions,
  style = "premium",
  woodFinish = "walnut",
  upholsteryColor,
  shadows = true,
  visible = true,
}: TableChairsProps) {
  const { id, capacity } = table;
  const { width, depth, shape } = dimensions;

  const placements = useMemo(() => {
    if (!visible) return [];

    return createChairPlacements(
      capacity,
      width,
      depth,
      shape
    );
  }, [capacity, width, depth, shape, visible]);

  if (placements.length === 0) return null;

  // Chair positions are illustrative and local to the parent table.
  return (
    <group name={`chairs-${id}`}>
      {placements.map((placement, index) => (
        <Chair3D
          key={`${id}-chair-${index}`}
          position={placement.position}
          rotation={placement.rotation}
          style={style}
          woodFinish={woodFinish}
          upholsteryColor={upholsteryColor}
          shadows={shadows}
        />
      ))}
    </group>
  );
});

export default Chair3D;