import { memo, useMemo } from "react";
import { RoundedBox } from "@react-three/drei";

import type {
  FloorTable,
  TableShape,
} from "../../types/table.types";


// Chair types

export type ChairStyle =
  | "modern"
  | "classic"
  | "premium";

export type ChairWoodFinish =
  | "oak"
  | "walnut"
  | "natural"
  | "dark";

export type ChairPosition = [
  number,
  number,
  number
];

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


// Chair materials

const WOOD_COLORS: Record<
  ChairWoodFinish,
  string
> = {
  oak: "#b58b60",
  walnut: "#765039",
  natural: "#d0ad80",
  dark: "#453126",
};

const UPHOLSTERY_COLORS: Record<
  ChairStyle,
  string
> = {
  modern: "#d6c8b6",
  classic: "#a78b71",
  premium: "#e5d8c6",
};


// Chair dimensions

const SEAT_WIDTH = 0.44;
const SEAT_DEPTH = 0.44;
const SEAT_HEIGHT = 0.45;
const SEAT_THICKNESS = 0.065;

const BACK_HEIGHT = 0.43;
const LEG_WIDTH = 0.045;

const CHAIR_CLEARANCE = 0.3;


// Validation helpers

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

function normalizeCapacity(
  capacity: unknown
): number {
  if (
    typeof capacity !== "number" ||
    !Number.isFinite(capacity) ||
    capacity <= 0
  ) {
    return 0;
  }

  return Math.min(
    32,
    Math.floor(capacity)
  );
}


// Calculate chair rotation toward the table center.
// The front of the chair faces its local positive Z axis.

function getFacingRotation(
  x: number,
  z: number
): number {
  return Math.atan2(-x, -z);
}


// Round table chair placement

export function getRoundChairPositions(
  capacity: number,
  radius: number,
  clearance = CHAIR_CLEARANCE
): ChairPlacement[] {
  const count = normalizeCapacity(capacity);

  if (count === 0) {
    return [];
  }

  const tableRadius =
    positiveNumber(radius, 0.75);

  const chairRadius =
    tableRadius +
    positiveNumber(
      clearance,
      CHAIR_CLEARANCE
    );

  return Array.from(
    { length: count },
    (_, index) => {
      const angle =
        index / count *
        Math.PI * 2;

      const x =
        Math.sin(angle) * chairRadius;

      const z =
        Math.cos(angle) * chairRadius;

      return {
        position: [
          x,
          0,
          z,
        ] as ChairPosition,

        rotation: getFacingRotation(
          x,
          z
        ),
      };
    }
  );
}


// Rectangular and square table chair placement

export function getRectangularChairPositions(
  capacity: number,
  width: number,
  depth: number,
  clearance = CHAIR_CLEARANCE
): ChairPlacement[] {
  const count =
    normalizeCapacity(capacity);

  if (count === 0) {
    return [];
  }

  const tableWidth =
    positiveNumber(width, 1.4);

  const tableDepth =
    positiveNumber(depth, 0.9);

  const gap = positiveNumber(
    clearance,
    CHAIR_CLEARANCE
  );

  const halfWidth = tableWidth / 2;
  const halfDepth = tableDepth / 2;

  const placements: ChairPlacement[] = [];

  const addChair = (
    x: number,
    z: number,
    rotation: number
  ) => {
    placements.push({
      position: [x, 0, z],
      rotation,
    });
  };


  // Single-seat table

  if (count === 1) {
    addChair(
      0,
      halfDepth + gap,
      Math.PI
    );

    return placements;
  }


  // Two-seat table

  if (count === 2) {
    if (tableWidth >= tableDepth) {
      addChair(
        -halfWidth - gap,
        0,
        Math.PI / 2
      );

      addChair(
        halfWidth + gap,
        0,
        -Math.PI / 2
      );
    } else {
      addChair(
        0,
        -halfDepth - gap,
        0
      );

      addChair(
        0,
        halfDepth + gap,
        Math.PI
      );
    }

    return placements;
  }


  // Distribute chairs according to table side lengths.

  const sides = [
    {
      length: tableWidth,
      count: 0,
    },
    {
      length: tableWidth,
      count: 0,
    },
    {
      length: tableDepth,
      count: 0,
    },
    {
      length: tableDepth,
      count: 0,
    },
  ];

  for (let index = 0; index < count; index++) {
    let bestSide = 0;
    let bestSpace = -1;

    sides.forEach((side, sideIndex) => {
      const space =
        side.length / (side.count + 1);

      if (space > bestSpace) {
        bestSpace = space;
        bestSide = sideIndex;
      }
    });

    sides[bestSide].count++;
  }

  const getOffset = (
    index: number,
    total: number,
    length: number
  ) => {
    return (
      -length / 2 +
      length / total *
        (index + 0.5)
    );
  };


  // Front side

  for (
    let index = 0;
    index < sides[0].count;
    index++
  ) {
    addChair(
      getOffset(
        index,
        sides[0].count,
        tableWidth
      ),
      halfDepth + gap,
      Math.PI
    );
  }


  // Back side

  for (
    let index = 0;
    index < sides[1].count;
    index++
  ) {
    addChair(
      getOffset(
        index,
        sides[1].count,
        tableWidth
      ),
      -halfDepth - gap,
      0
    );
  }


  // Left side

  for (
    let index = 0;
    index < sides[2].count;
    index++
  ) {
    addChair(
      -halfWidth - gap,
      getOffset(
        index,
        sides[2].count,
        tableDepth
      ),
      Math.PI / 2
    );
  }


  // Right side

  for (
    let index = 0;
    index < sides[3].count;
    index++
  ) {
    addChair(
      halfWidth + gap,
      getOffset(
        index,
        sides[3].count,
        tableDepth
      ),
      -Math.PI / 2
    );
  }

  return placements;
}


// Generate placements from actual table capacity.
// All coordinates remain local to the table group.

export function getChairPlacements(
  table: FloorTable,
  dimensions: ChairTableDimensions
): ChairPlacement[] {
  const capacity =
    normalizeCapacity(table.capacity);

  if (capacity === 0) {
    return [];
  }

  if (
    !Number.isFinite(dimensions.width) ||
    !Number.isFinite(dimensions.depth) ||
    dimensions.width <= 0 ||
    dimensions.depth <= 0
  ) {
    return [];
  }

  if (dimensions.shape === "round") {
    return getRoundChairPositions(
      capacity,
      Math.max(
        dimensions.width,
        dimensions.depth
      ) / 2
    );
  }

  return getRectangularChairPositions(
    capacity,
    dimensions.width,
    dimensions.depth
  );
}


// Chair legs

interface ChairLegsProps {
  color: string;
  shadows: boolean;
  style: ChairStyle;
}

export const ChairLegs = memo(
  function ChairLegs({
    color,
    shadows,
    style,
  }: ChairLegsProps) {
    const legHeight =
      SEAT_HEIGHT -
      SEAT_THICKNESS;

    const xOffset =
      SEAT_WIDTH * 0.39;

    const zOffset =
      SEAT_DEPTH * 0.39;

    const positions: ChairPosition[] = [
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
      <group name="chair-legs">

        {positions.map(
          (position, index) => (
            <mesh
              key={`leg-${index}`}
              position={position}
              castShadow={shadows}
              receiveShadow={shadows}
            >

              {style === "modern" ? (
                <cylinderGeometry
                  args={[
                    LEG_WIDTH * 0.55,
                    LEG_WIDTH * 0.4,
                    legHeight,
                    12,
                  ]}
                />
              ) : (
                <boxGeometry
                  args={[
                    LEG_WIDTH,
                    legHeight,
                    LEG_WIDTH,
                  ]}
                />
              )}

              <meshStandardMaterial
                color={color}
                roughness={0.65}
                metalness={
                  style === "modern"
                    ? 0.15
                    : 0.02
                }
              />

            </mesh>
          )
        )}

      </group>
    );
  }
);


// Chair seat and cushion

interface ChairSeatProps {
  woodColor: string;
  upholsteryColor: string;
  shadows: boolean;
  style: ChairStyle;
}

export const ChairSeat = memo(
  function ChairSeat({
    woodColor,
    upholsteryColor,
    shadows,
    style,
  }: ChairSeatProps) {
    const cushionHeight =
      style === "premium"
        ? 0.065
        : 0.045;

    return (
      <group name="chair-seat">

        {/* Wooden seat foundation */}

        <RoundedBox
          args={[
            SEAT_WIDTH,
            SEAT_THICKNESS,
            SEAT_DEPTH,
          ]}
          radius={0.02}
          smoothness={3}
          position={[
            0,
            SEAT_HEIGHT -
              SEAT_THICKNESS / 2,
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

        {/* Upholstered cushion */}

        <RoundedBox
          args={[
            SEAT_WIDTH * 0.94,
            cushionHeight,
            SEAT_DEPTH * 0.94,
          ]}
          radius={0.02}
          smoothness={3}
          position={[
            0,
            SEAT_HEIGHT +
              cushionHeight / 2,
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
  }
);


// Chair backrest

interface ChairBackrestProps {
  woodColor: string;
  upholsteryColor: string;
  shadows: boolean;
  style: ChairStyle;
}

export const ChairBackrest = memo(
  function ChairBackrest({
    woodColor,
    upholsteryColor,
    shadows,
    style,
  }: ChairBackrestProps) {
    const backZ =
      -SEAT_DEPTH / 2 + 0.025;

    const backY =
      SEAT_HEIGHT +
      BACK_HEIGHT / 2;

    const supportWidth = 0.045;

    return (
      <group name="chair-backrest">

        {/* Backrest supports */}

        {[-1, 1].map((side) => (
          <mesh
            key={`support-${side}`}
            position={[
              side *
                SEAT_WIDTH * 0.39,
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
          <group>

            {/* Classic wooden backrest */}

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
                SEAT_HEIGHT +
                  BACK_HEIGHT - 0.05,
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
                key={`slat-${index}`}
                position={[
                  index * 0.09,
                  backY,
                  backZ,
                ]}
                castShadow={shadows}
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
              style === "premium"
                ? 0.085
                : 0.06,
            ]}
            radius={0.025}
            smoothness={4}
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
            />
          </RoundedBox>
        )}

      </group>
    );
  }
);


// Main individual chair

export const Chair3D = memo(
  function Chair3D({
    position = [0, 0, 0],
    rotation = 0,
    scale = 1,

    style = "premium",
    woodFinish = "walnut",
    upholsteryColor,

    shadows = true,
    visible = true,
  }: Chair3DProps) {
    const woodColor =
      WOOD_COLORS[woodFinish];

    const cushionColor =
      upholsteryColor ??
      UPHOLSTERY_COLORS[style];

    const chairScale =
      positiveNumber(scale, 1);

    if (
      !visible ||
      !position.every(Number.isFinite) ||
      !Number.isFinite(rotation)
    ) {
      return null;
    }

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
  }
);


// Render chairs around a restaurant table.
// RestaurantScene applies the parent world position.
// Do not apply table.x or table.y here.

export const TableChairs = memo(
  function TableChairs({
    table,
    dimensions,

    style = "premium",
    woodFinish = "walnut",
    upholsteryColor,

    shadows = true,
    visible = true,
  }: TableChairsProps) {
    const placements = useMemo(
      () =>
        getChairPlacements(
          table,
          dimensions
        ),
      [
        table.capacity,
        dimensions.width,
        dimensions.depth,
        dimensions.shape,
      ]
    );

    if (
      !visible ||
      placements.length === 0
    ) {
      return null;
    }

    return (
      <group
        name={`chairs-${table.id}`}
      >

        {placements.map(
          (placement, index) => (
            <Chair3D
              key={`${table.id}-chair-${index}`}
              position={placement.position}
              rotation={placement.rotation}
              style={style}
              woodFinish={woodFinish}
              upholsteryColor={upholsteryColor}
              shadows={shadows}
            />
          )
        )}

      </group>
    );
  }
);

export default Chair3D;