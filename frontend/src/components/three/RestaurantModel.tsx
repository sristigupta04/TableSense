import { memo, useMemo } from "react";
import { useGLTF } from "@react-three/drei";

import type { RestaurantZone } from "../../types/table.types";

export type FloorMaterial = "oak" | "walnut" | "marble";

export type Vector3 = [number, number, number];

export interface RestaurantDimensions {
  width: number;
  depth: number;
  scale: number;
}

export interface RestaurantModelProps {
  dimensions: RestaurantDimensions;
  zones?: RestaurantZone[];
  floorMaterial?: FloorMaterial;
  showWalls?: boolean;
  showWindows?: boolean;
  showEntrance?: boolean;
  showReception?: boolean;
  showPlants?: boolean;
  showZones?: boolean;
  shadows?: boolean;
  wallHeight?: number;
  modelUrl?: string;
  modelScale?: number | Vector3;
  modelPosition?: Vector3;
  modelRotation?: Vector3;
}

const FLOOR_COLORS: Record<FloorMaterial, string> = {
  oak: "#C5A47E",
  walnut: "#79543A",
  marble: "#E7E4DF",
};

const ZONE_COLORS: Record<string, string> = {
  dining: "#F59E0B",
  vip: "#8B5CF6",
  outdoor: "#22C55E",
  service: "#3B82F6",
};

const WALL_COLOR = "#EEE9DF";
const WOOD_COLOR = "#76553B";
const WALL_THICKNESS = 0.16;

const ORIGIN: Vector3 = [0, 0, 0];
const FLOOR_ROTATION: Vector3 = [-Math.PI / 2, 0, 0];

const EMPTY_ZONES: RestaurantZone[] = [];

function isPositive(value: number) {
  return Number.isFinite(value) && value > 0;
}

function isValidVector(value: Vector3) {
  return value.length === 3 && value.every(Number.isFinite);
}

function hasValidDimensions({
  width,
  depth,
  scale,
}: RestaurantDimensions) {
  return (
    isPositive(width) &&
    isPositive(depth) &&
    isPositive(scale)
  );
}

function createFloorSeams(
  size: number,
  spacing: number,
  limit: number
) {
  if (!isPositive(size)) return [];

  const count = Math.min(
    limit,
    Math.max(0, Math.ceil(size / spacing) - 1)
  );

  const actualSpacing = size / (count + 1);

  return Array.from(
    { length: count },
    (_, index) =>
      -size / 2 + actualSpacing * (index + 1)
  );
}

interface FloorProps {
  width: number;
  depth: number;
  material: FloorMaterial;
  shadows: boolean;
}

export const RestaurantFloor = memo(function RestaurantFloor({
  width,
  depth,
  material,
  shadows,
}: FloorProps) {
  const isMarble = material === "marble";

  const floorColor =
    FLOOR_COLORS[material] ?? FLOOR_COLORS.oak;

  const verticalSeams = useMemo(
    () => createFloorSeams(
      width,
      isMarble ? 1.2 : 0.45,
      150
    ),
    [width, isMarble]
  );

  const horizontalSeams = useMemo(
    () =>
      isMarble
        ? createFloorSeams(depth, 1.2, 100)
        : [],
    [depth, isMarble]
  );

  if (!isPositive(width) || !isPositive(depth)) {
    return null;
  }

  return (
    <group name="restaurant-floor">
      <mesh
        position={[0, -0.12, 0]}
        receiveShadow={shadows}
      >
        <boxGeometry args={[width, 0.24, depth]} />

        <meshStandardMaterial
          color={floorColor}
          roughness={isMarble ? 0.3 : 0.78}
          metalness={0.02}
        />
      </mesh>

      {verticalSeams.map((x, index) => (
        <mesh
          key={`vertical-${index}`}
          position={[x, 0.002, 0]}
          rotation={FLOOR_ROTATION}
        >
          <planeGeometry args={[0.012, depth]} />

          <meshBasicMaterial
            color={isMarble ? "#B9B6B1" : "#72533C"}
            transparent
            opacity={0.24}
            depthWrite={false}
          />
        </mesh>
      ))}

      {horizontalSeams.map((z, index) => (
        <mesh
          key={`horizontal-${index}`}
          position={[0, 0.003, z]}
          rotation={FLOOR_ROTATION}
        >
          <planeGeometry args={[width, 0.012]} />

          <meshBasicMaterial
            color="#B9B6B1"
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
});

interface WallProps {
  position: Vector3;
  width: number;
  height: number;
  rotation?: number;
  thickness?: number;
  color?: string;
  shadows?: boolean;
}

export const Wall = memo(function Wall({
  position,
  width,
  height,
  rotation = 0,
  thickness = WALL_THICKNESS,
  color = WALL_COLOR,
  shadows = true,
}: WallProps) {
  if (
    !isPositive(width) ||
    !isPositive(height) ||
    !isPositive(thickness) ||
    !isValidVector(position) ||
    !Number.isFinite(rotation)
  ) {
    return null;
  }

  const skirtingHeight = Math.min(0.18, height * 0.25);
  const trimHeight = Math.min(0.09, height * 0.15);

  return (
    <group
      position={position}
      rotation={[0, rotation, 0]}
    >
      <mesh
        position={[0, height / 2, 0]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <boxGeometry args={[width, height, thickness]} />

        <meshStandardMaterial
          color={color}
          roughness={0.9}
        />
      </mesh>

      <mesh
        position={[0, skirtingHeight / 2, 0]}
        receiveShadow={shadows}
      >
        <boxGeometry
          args={[
            width,
            skirtingHeight,
            thickness + 0.025,
          ]}
        />

        <meshStandardMaterial
          color={WOOD_COLOR}
          roughness={0.7}
        />
      </mesh>

      <mesh position={[0, height - trimHeight / 2, 0]}>
        <boxGeometry
          args={[
            width,
            trimHeight,
            thickness + 0.025,
          ]}
        />

        <meshStandardMaterial
          color="#C9B69C"
          roughness={0.8}
        />
      </mesh>
    </group>
  );
});

interface WindowProps {
  position: Vector3;
  width: number;
  height: number;
  rotation?: number;
}

export const RestaurantWindow = memo(function RestaurantWindow({
  position,
  width,
  height,
  rotation = 0,
}: WindowProps) {
  if (
    !isPositive(width) ||
    !isPositive(height) ||
    !isValidVector(position) ||
    !Number.isFinite(rotation)
  ) {
    return null;
  }

  const frameSize = Math.min(
    0.075,
    width * 0.1,
    height * 0.1
  );

  return (
    <group
      position={position}
      rotation={[0, rotation, 0]}
    >
      <mesh>
        <boxGeometry args={[width, height, 0.035]} />

        <meshStandardMaterial
          color="#A8C8D8"
          transparent
          opacity={0.3}
          roughness={0.15}
          metalness={0.05}
          depthWrite={false}
        />
      </mesh>

      {[-1, 1].map((side) => (
        <mesh
          key={`horizontal-${side}`}
          position={[0, side * height / 2, 0]}
        >
          <boxGeometry
            args={[width + frameSize, frameSize, 0.1]}
          />

          <meshStandardMaterial
            color="#51483E"
            roughness={0.6}
          />
        </mesh>
      ))}

      {[-1, 0, 1].map((side) => (
        <mesh
          key={`vertical-${side}`}
          position={[side * width / 2, 0, 0]}
        >
          <boxGeometry args={[frameSize, height, 0.1]} />

          <meshStandardMaterial
            color="#51483E"
            roughness={0.6}
          />
        </mesh>
      ))}

      <mesh position={[0, -height / 2 - 0.045, 0.025]}>
        <boxGeometry args={[width + 0.2, 0.09, 0.2]} />

        <meshStandardMaterial
          color="#BCA78C"
          roughness={0.65}
        />
      </mesh>
    </group>
  );
});

interface WallsProps {
  width: number;
  depth: number;
  height: number;
  showWindows: boolean;
  shadows: boolean;
}

export const RestaurantWalls = memo(function RestaurantWalls({
  width,
  depth,
  height,
  showWindows,
  shadows,
}: WallsProps) {
  if (
    !isPositive(width) ||
    !isPositive(depth) ||
    !isPositive(height)
  ) {
    return null;
  }

  const windowCount = Math.max(
    1,
    Math.min(5, Math.floor(width / 3.5))
  );

  const sectionWidth = width / windowCount;
  const windowWidth = sectionWidth * 0.72;

  const windowHeight = height * 0.5;
  const lowerHeight = height * 0.32;
  const upperHeight = height - lowerHeight - windowHeight;

  const windowY = lowerHeight + windowHeight / 2;
  const pillarWidth = (sectionWidth - windowWidth) / 2;
  const backZ = -depth / 2;

  return (
    <group name="restaurant-walls">
      <Wall
        position={[-width / 2, 0, 0]}
        width={depth}
        height={height}
        rotation={Math.PI / 2}
        shadows={shadows}
      />

      {!showWindows ? (
        <Wall
          position={[0, 0, backZ]}
          width={width}
          height={height}
          shadows={shadows}
        />
      ) : (
        <group name="window-wall">
          <Wall
            position={[0, 0, backZ]}
            width={width}
            height={lowerHeight}
            shadows={shadows}
          />

          <mesh
            position={[0, height - upperHeight / 2, backZ]}
            castShadow={shadows}
            receiveShadow={shadows}
          >
            <boxGeometry
              args={[width, upperHeight, WALL_THICKNESS]}
            />

            <meshStandardMaterial
              color={WALL_COLOR}
              roughness={0.9}
            />
          </mesh>

          {Array.from({ length: windowCount }, (_, index) => {
            const x =
              -width / 2 + sectionWidth * (index + 0.5);

            return (
              <group key={index}>
                <RestaurantWindow
                  position={[x, windowY, backZ]}
                  width={windowWidth}
                  height={windowHeight}
                />

                {[-1, 1].map((side) => (
                  <mesh
                    key={side}
                    position={[
                      x + side * (windowWidth / 2 + pillarWidth / 2),
                      windowY,
                      backZ,
                    ]}
                    castShadow={shadows}
                    receiveShadow={shadows}
                  >
                    <boxGeometry
                      args={[
                        pillarWidth,
                        windowHeight,
                        WALL_THICKNESS,
                      ]}
                    />

                    <meshStandardMaterial
                      color={WALL_COLOR}
                      roughness={0.9}
                    />
                  </mesh>
                ))}
              </group>
            );
          })}
        </group>
      )}
    </group>
  );
});interface PlantProps {
  position: Vector3;
  scale?: number;
  shadows?: boolean;
}

const LEAF_COUNT = 9;

export const RestaurantPlant = memo(function RestaurantPlant({
  position,
  scale = 1,
  shadows = true,
}: PlantProps) {
  if (!isValidVector(position) || !isPositive(scale)) {
    return null;
  }

  return (
    <group
      name="restaurant-plant"
      position={position}
      scale={scale}
    >
      <mesh
        position={[0, 0.22, 0]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <cylinderGeometry args={[0.25, 0.19, 0.44, 16]} />

        <meshStandardMaterial
          color="#D6C5AE"
          roughness={0.75}
        />
      </mesh>

      <mesh position={[0, 0.445, 0]}>
        <cylinderGeometry args={[0.225, 0.225, 0.025, 16]} />

        <meshStandardMaterial
          color="#4B382A"
          roughness={1}
        />
      </mesh>

      <mesh
        position={[0, 0.72, 0]}
        castShadow={shadows}
      >
        <cylinderGeometry args={[0.025, 0.035, 0.6, 8]} />

        <meshStandardMaterial
          color="#52653A"
          roughness={0.9}
        />
      </mesh>

      {Array.from({ length: LEAF_COUNT }, (_, index) => {
        const angle = (index / LEAF_COUNT) * Math.PI * 2;
        const radius = index % 2 === 0 ? 0.23 : 0.16;

        return (
          <mesh
            key={index}
            position={[
              Math.cos(angle) * radius,
              0.8 + (index % 3) * 0.13,
              Math.sin(angle) * radius,
            ]}
            rotation={[0.25, -angle, 0.45]}
            scale={[0.17, 0.29, 0.08]}
            castShadow={shadows}
          >
            <sphereGeometry args={[1, 8, 6]} />

            <meshStandardMaterial
              color={
                index % 2 === 0
                  ? "#47754A"
                  : "#648C51"
              }
              roughness={0.85}
            />
          </mesh>
        );
      })}
    </group>
  );
});

interface PendantLightProps {
  position: Vector3;
}

export const PendantLight = memo(function PendantLight({
  position,
}: PendantLightProps) {
  if (!isValidVector(position)) return null;

  return (
    <group name="pendant-light" position={position}>
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.56, 8]} />

        <meshStandardMaterial
          color="#37332E"
          metalness={0.5}
          roughness={0.5}
        />
      </mesh>

      <mesh>
        <cylinderGeometry args={[0.12, 0.3, 0.22, 16]} />

        <meshStandardMaterial
          color="#554536"
          metalness={0.25}
          roughness={0.55}
        />
      </mesh>

      <mesh position={[0, -0.115, 0]}>
        <sphereGeometry args={[0.085, 8, 6]} />

        <meshStandardMaterial
          color="#FFF0CF"
          emissive="#FFCF80"
          emissiveIntensity={1.2}
        />
      </mesh>
    </group>
  );
});

interface ReceptionProps {
  position: Vector3;
  shadows?: boolean;
}

export const ReceptionDesk = memo(function ReceptionDesk({
  position,
  shadows = true,
}: ReceptionProps) {
  if (!isValidVector(position)) return null;

  return (
    <group name="reception-desk" position={position}>
      <mesh
        position={[0, 0.48, 0]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <boxGeometry args={[1.5, 0.96, 0.55]} />

        <meshStandardMaterial
          color="#78543C"
          roughness={0.7}
        />
      </mesh>

      <mesh
        position={[0, 1, 0]}
        castShadow={shadows}
        receiveShadow={shadows}
      >
        <boxGeometry args={[1.65, 0.08, 0.68]} />

        <meshStandardMaterial
          color="#E5DED2"
          roughness={0.35}
        />
      </mesh>

      {Array.from({ length: 12 }, (_, index) => (
        <mesh
          key={index}
          position={[
            -0.66 + index * 0.12,
            0.48,
            0.285,
          ]}
        >
          <boxGeometry args={[0.045, 0.85, 0.025]} />

          <meshStandardMaterial
            color="#B18B63"
            roughness={0.7}
          />
        </mesh>
      ))}
    </group>
  );
});

interface EntranceProps {
  position: Vector3;
}

export const RestaurantEntrance = memo(function RestaurantEntrance({
  position,
}: EntranceProps) {
  if (!isValidVector(position)) return null;

  return (
    <group name="restaurant-entrance" position={position}>
      <mesh
        position={[0, 0.015, 0]}
        rotation={FLOOR_ROTATION}
      >
        <planeGeometry args={[1.4, 0.65]} />

        <meshStandardMaterial
          color="#706356"
          roughness={1}
        />
      </mesh>
    </group>
  );
});

interface ZonesProps {
  zones: RestaurantZone[];
  dimensions: RestaurantDimensions;
}

export const RestaurantZones = memo(function RestaurantZones({
  zones,
  dimensions,
}: ZonesProps) {
  if (!hasValidDimensions(dimensions)) return null;

  const { width, depth, scale } = dimensions;

  const seenIds = new Set<RestaurantZone["id"]>();

  const validZones = zones.filter((zone) => {
    if (
      seenIds.has(zone.id) ||
      !Number.isFinite(zone.x) ||
      !Number.isFinite(zone.y) ||
      !isPositive(zone.width) ||
      !isPositive(zone.height) ||
      zone.x < 0 ||
      zone.y < 0 ||
      (zone.x + zone.width) * scale > width ||
      (zone.y + zone.height) * scale > depth
    ) {
      return false;
    }

    seenIds.add(zone.id);

    return true;
  });

  if (validZones.length === 0) return null;

  return (
    <group name="restaurant-zones">
      {validZones.map((zone) => {
        const zoneWidth = zone.width * scale;
        const zoneDepth = zone.height * scale;

        const x =
          zone.x * scale + zoneWidth / 2 - width / 2;

        const z =
          zone.y * scale + zoneDepth / 2 - depth / 2;

        const color =
          ZONE_COLORS[zone.type ?? "dining"] ??
          ZONE_COLORS.dining;

        return (
          <mesh
            key={zone.id}
            name={`zone-${zone.id}`}
            position={[x, 0.008, z]}
            rotation={FLOOR_ROTATION}
          >
            <planeGeometry args={[zoneWidth, zoneDepth]} />

            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.12}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
});

interface ExternalModelProps {
  url: string;
  scale: number | Vector3;
  position: Vector3;
  rotation: Vector3;
  shadows: boolean;
}

export const ExternalRestaurantModel = memo(
  function ExternalRestaurantModel({
    url,
    scale,
    position,
    rotation,
    shadows,
  }: ExternalModelProps) {
    const { scene } = useGLTF(url);

    const model = useMemo(() => {
      const clonedScene = scene.clone(true);

      clonedScene.traverse((object) => {
        if ("isMesh" in object && object.isMesh) {
          object.castShadow = shadows;
          object.receiveShadow = shadows;
        }
      });

      return clonedScene;
    }, [scene, shadows]);

    const validScale =
      typeof scale === "number"
        ? isPositive(scale)
        : scale.length === 3 && scale.every(isPositive);

    if (
      !validScale ||
      !isValidVector(position) ||
      !isValidVector(rotation)
    ) {
      return null;
    }

    return (
      <primitive
        object={model}
        scale={scale}
        position={position}
        rotation={rotation}
        dispose={null}
      />
    );
  }
);

function getPlantPositions(
  width: number,
  depth: number
): Vector3[] {
  if (
    !isPositive(width) ||
    !isPositive(depth) ||
    width < 3 ||
    depth < 3
  ) {
    return [];
  }

  return [
    [-width / 2 + 0.45, 0, -depth / 2 + 0.45],
    [width / 2 - 0.45, 0, -depth / 2 + 0.45],
  ];
}

function getLightPositions(
  width: number,
  depth: number,
  height: number
): Vector3[] {
  if (
    !isPositive(width) ||
    !isPositive(depth) ||
    !isPositive(height) ||
    width < 4 ||
    depth < 3
  ) {
    return [];
  }

  const count = Math.max(
    1,
    Math.min(4, Math.floor(width / 4))
  );

  const spacing = width / count;

  return Array.from(
    { length: count },
    (_, index): Vector3 => [
      -width / 2 + spacing * (index + 0.5),
      height - 0.65,
      -depth * 0.25,
    ]
  );
}

export const RestaurantModel = memo(function RestaurantModel({
  dimensions,
  zones = EMPTY_ZONES,
  floorMaterial = "oak",
  showWalls = true,
  showWindows = true,
  showEntrance = false,
  showReception = false,
  showPlants = true,
  showZones = true,
  shadows = true,
  wallHeight = 2.8,
  modelUrl,
  modelScale = 1,
  modelPosition = ORIGIN,
  modelRotation = ORIGIN,
}: RestaurantModelProps) {
  const { width, depth } = dimensions;

  const height = Number.isFinite(wallHeight)
    ? Math.max(1, Math.min(6, wallHeight))
    : 2.8;

  const plantPositions = useMemo(
    () =>
      showPlants
        ? getPlantPositions(width, depth)
        : [],
    [width, depth, showPlants]
  );

  const lightPositions = useMemo(
    () =>
      showWalls
        ? getLightPositions(width, depth, height)
        : [],
    [width, depth, height, showWalls]
  );

  if (!hasValidDimensions(dimensions)) {
    return null;
  }

  const externalModelUrl = modelUrl?.trim();

  if (externalModelUrl) {
    return (
      <ExternalRestaurantModel
        url={externalModelUrl}
        scale={modelScale}
        position={modelPosition}
        rotation={modelRotation}
        shadows={shadows}
      />
    );
  }

  return (
    <group name="restaurant-environment">
      <RestaurantFloor
        width={width}
        depth={depth}
        material={floorMaterial}
        shadows={shadows}
      />

      {showWalls && (
        <RestaurantWalls
          width={width}
          depth={depth}
          height={height}
          showWindows={showWindows}
          shadows={shadows}
        />
      )}

      {showZones && zones.length > 0 && (
        <RestaurantZones
          zones={zones}
          dimensions={dimensions}
        />
      )}

      {plantPositions.map((position, index) => (
        <RestaurantPlant
          key={`plant-${index}`}
          position={position}
          shadows={shadows}
        />
      ))}

      {lightPositions.map((position, index) => (
        <PendantLight
          key={`pendant-${index}`}
          position={position}
        />
      ))}

      {/* Reception furniture is decorative. */}
      {showReception && width >= 4 && depth >= 4 && (
        <ReceptionDesk
          position={[
            -width / 2 + 1.1,
            0,
            depth / 2 - 0.65,
          ]}
          shadows={shadows}
        />
      )}

      {/* Actual entrance mapping belongs to RestaurantScene. */}
      {showEntrance && width >= 2 && depth >= 2 && (
        <RestaurantEntrance
          position={[0, 0, depth / 2 - 0.4]}
        />
      )}
    </group>
  );
});

export default RestaurantModel;