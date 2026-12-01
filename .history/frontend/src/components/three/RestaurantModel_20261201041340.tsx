import { memo, useMemo } from "react";
import { useGLTF } from "@react-three/drei";

import type {
  RestaurantZone,
} from "../../types/table.types";


// Restaurant model types

export type FloorMaterial =
  | "oak"
  | "walnut"
  | "marble";

export type Vector3 = [
  number,
  number,
  number
];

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


// Material colors

const FLOOR_COLORS: Record<
  FloorMaterial,
  string
> = {
  oak: "#c5a47e",
  walnut: "#79543a",
  marble: "#e7e4df",
};

const ZONE_COLORS = {
  dining: "#f59e0b",
  vip: "#8b5cf6",
  outdoor: "#22c55e",
  service: "#3b82f6",
};


// Floor

interface FloorProps {
  width: number;
  depth: number;
  material: FloorMaterial;
  shadows: boolean;
}

export const RestaurantFloor = memo(
  function RestaurantFloor({
    width,
    depth,
    material,
    shadows,
  }: FloorProps) {
    const floorColor =
      FLOOR_COLORS[material];

    const lines = useMemo(() => {
      const spacing =
        material === "marble" ? 1.2 : 0.45;

      const count = Math.min(
        150,
        Math.floor(width / spacing)
      );

      return Array.from(
        { length: count },
        (_, index) =>
          -width / 2 +
          spacing * (index + 1)
      );
    }, [width, material]);

    return (
      <group name="restaurant-floor">

        <mesh
          position={[0, -0.12, 0]}
          receiveShadow={shadows}
        >
          <boxGeometry
            args={[
              width,
              0.24,
              depth,
            ]}
          />

          <meshStandardMaterial
            color={floorColor}
            roughness={
              material === "marble"
                ? 0.3
                : 0.78
            }
            metalness={0.02}
          />
        </mesh>

        {/* Decorative floor seams */}

        {lines.map((x, index) => (
          <mesh
            key={`floor-line-${index}`}
            position={[x, 0.002, 0]}
            rotation={[
              -Math.PI / 2,
              0,
              0,
            ]}
          >
            <planeGeometry
              args={[0.012, depth]}
            />

            <meshBasicMaterial
              color={
                material === "marble"
                  ? "#b9b6b1"
                  : "#72533c"
              }
              transparent
              opacity={0.24}
              depthWrite={false}
            />
          </mesh>
        ))}

        {material === "marble" &&
          Array.from(
            {
              length: Math.min(
                100,
                Math.floor(depth / 1.2)
              ),
            },
            (_, index) => (
              <mesh
                key={`marble-line-${index}`}
                position={[
                  0,
                  0.003,
                  -depth / 2 +
                    (index + 1) * 1.2,
                ]}
                rotation={[
                  -Math.PI / 2,
                  0,
                  0,
                ]}
              >
                <planeGeometry
                  args={[width, 0.012]}
                />

                <meshBasicMaterial
                  color="#b9b6b1"
                  transparent
                  opacity={0.3}
                  depthWrite={false}
                />
              </mesh>
            )
          )}

      </group>
    );
  }
);


// Wall component

interface WallProps {
  position: Vector3;
  width: number;
  height: number;

  rotation?: number;
  thickness?: number;

  color?: string;
  shadows?: boolean;
}

export const Wall = memo(
  function Wall({
    position,
    width,
    height,
    rotation = 0,
    thickness = 0.16,
    color = "#eee9df",
    shadows = true,
  }: WallProps) {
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
          <boxGeometry
            args={[
              width,
              height,
              thickness,
            ]}
          />

          <meshStandardMaterial
            color={color}
            roughness={0.9}
          />
        </mesh>

        {/* Wooden skirting */}

        <mesh
          position={[0, 0.09, 0]}
          receiveShadow={shadows}
        >
          <boxGeometry
            args={[
              width,
              0.18,
              thickness + 0.025,
            ]}
          />

          <meshStandardMaterial
            color="#76553b"
            roughness={0.7}
          />
        </mesh>

        {/* Upper wall trim */}

        <mesh
          position={[
            0,
            height - 0.045,
            0,
          ]}
        >
          <boxGeometry
            args={[
              width,
              0.09,
              thickness + 0.025,
            ]}
          />

          <meshStandardMaterial
            color="#c9b69c"
            roughness={0.8}
          />
        </mesh>

      </group>
    );
  }
);


// Window component

interface WindowProps {
  position: Vector3;
  width: number;
  height: number;
  rotation?: number;
}

export const RestaurantWindow = memo(
  function RestaurantWindow({
    position,
    width,
    height,
    rotation = 0,
  }: WindowProps) {
    const frameSize = 0.075;

    return (
      <group
        position={position}
        rotation={[0, rotation, 0]}
      >

        {/* Glass */}

        <mesh>
          <boxGeometry
            args={[
              width,
              height,
              0.035,
            ]}
          />

          <meshStandardMaterial
            color="#a8c8d8"
            transparent
            opacity={0.3}
            roughness={0.12}
            metalness={0.1}
            depthWrite={false}
          />
        </mesh>

        {/* Horizontal frame */}

        {[-1, 1].map((side) => (
          <mesh
            key={`horizontal-${side}`}
            position={[
              0,
              side * height / 2,
              0,
            ]}
          >
            <boxGeometry
              args={[
                width + frameSize,
                frameSize,
                0.1,
              ]}
            />

            <meshStandardMaterial
              color="#51483e"
              roughness={0.6}
            />
          </mesh>
        ))}

        {/* Vertical frame */}

        {[-1, 0, 1].map((side) => (
          <mesh
            key={`vertical-${side}`}
            position={[
              side * width / 2,
              0,
              0,
            ]}
          >
            <boxGeometry
              args={[
                frameSize,
                height,
                0.1,
              ]}
            />

            <meshStandardMaterial
              color="#51483e"
              roughness={0.6}
            />
          </mesh>
        ))}

        {/* Window sill */}

        <mesh
          position={[
            0,
            -height / 2 - 0.045,
            0.025,
          ]}
        >
          <boxGeometry
            args={[
              width + 0.2,
              0.09,
              0.2,
            ]}
          />

          <meshStandardMaterial
            color="#bca78c"
            roughness={0.65}
          />
        </mesh>

      </group>
    );
  }
);


// Restaurant walls

interface WallsProps {
  width: number;
  depth: number;
  height: number;

  showWindows: boolean;
  shadows: boolean;
}

export const RestaurantWalls = memo(
  function RestaurantWalls({
    width,
    depth,
    height,
    showWindows,
    shadows,
  }: WallsProps) {
    const windowCount = Math.max(
      1,
      Math.min(
        5,
        Math.floor(width / 3.5)
      )
    );

    const sectionWidth =
      width / windowCount;

    const windowWidth =
      sectionWidth * 0.72;

    const windowHeight =
      height * 0.5;

    const lowerHeight =
      height * 0.32;

    const upperHeight =
      height -
      lowerHeight -
      windowHeight;

    const backZ = -depth / 2;

    return (
      <group name="restaurant-walls">

        {/* Left wall */}

        <Wall
          position={[
            -width / 2,
            0,
            0,
          ]}
          width={depth}
          height={height}
          rotation={Math.PI / 2}
          shadows={shadows}
        />

        {/* Back wall with optional windows */}

        {!showWindows ? (
          <Wall
            position={[0, 0, backZ]}
            width={width}
            height={height}
            shadows={shadows}
          />
        ) : (
          <group>

            <Wall
              position={[0, 0, backZ]}
              width={width}
              height={lowerHeight}
              shadows={shadows}
            />

            <mesh
              position={[
                0,
                height - upperHeight / 2,
                backZ,
              ]}
              castShadow={shadows}
              receiveShadow={shadows}
            >
              <boxGeometry
                args={[
                  width,
                  upperHeight,
                  0.16,
                ]}
              />

              <meshStandardMaterial
                color="#eee9df"
                roughness={0.9}
              />
            </mesh>

            {Array.from(
              { length: windowCount },
              (_, index) => {
                const x =
                  -width / 2 +
                  sectionWidth *
                    (index + 0.5);

                const pillarWidth =
                  (
                    sectionWidth -
                    windowWidth
                  ) / 2;

                return (
                  <group
                    key={`window-section-${index}`}
                  >

                    <RestaurantWindow
                      position={[
                        x,
                        lowerHeight +
                          windowHeight / 2,
                        backZ,
                      ]}
                      width={windowWidth}
                      height={windowHeight}
                    />

                    {[-1, 1].map((side) => (
                      <mesh
                        key={side}
                        position={[
                          x +
                            side *
                              (
                                windowWidth / 2 +
                                pillarWidth / 2
                              ),

                          lowerHeight +
                            windowHeight / 2,

                          backZ,
                        ]}
                        castShadow={shadows}
                        receiveShadow={shadows}
                      >
                        <boxGeometry
                          args={[
                            pillarWidth,
                            windowHeight,
                            0.16,
                          ]}
                        />

                        <meshStandardMaterial
                          color="#eee9df"
                          roughness={0.9}
                        />
                      </mesh>
                    ))}

                  </group>
                );
              }
            )}

          </group>
        )}

      </group>
    );
  }
);


// Decorative plant

interface PlantProps {
  position: Vector3;
  scale?: number;
  shadows?: boolean;
}

export const RestaurantPlant = memo(
  function RestaurantPlant({
    position,
    scale = 1,
    shadows = true,
  }: PlantProps) {
    return (
      <group
        position={position}
        scale={scale}
      >

        {/* Ceramic pot */}

        <mesh
          position={[0, 0.22, 0]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <cylinderGeometry
            args={[
              0.25,
              0.19,
              0.44,
              24,
            ]}
          />

          <meshStandardMaterial
            color="#d6c5ae"
            roughness={0.75}
          />
        </mesh>

        {/* Soil */}

        <mesh position={[0, 0.445, 0]}>
          <cylinderGeometry
            args={[
              0.225,
              0.225,
              0.025,
              24,
            ]}
          />

          <meshStandardMaterial
            color="#4b382a"
            roughness={1}
          />
        </mesh>

        {/* Plant stem */}

        <mesh
          position={[0, 0.72, 0]}
          castShadow={shadows}
        >
          <cylinderGeometry
            args={[
              0.025,
              0.035,
              0.6,
              8,
            ]}
          />

          <meshStandardMaterial
            color="#52653a"
          />
        </mesh>

        {/* Leaves */}

        {Array.from(
          { length: 9 },
          (_, index) => {
            const angle =
              index / 9 *
              Math.PI * 2;

            const radius =
              index % 2 === 0
                ? 0.23
                : 0.16;

            return (
              <mesh
                key={`leaf-${index}`}
                position={[
                  Math.cos(angle) * radius,
                  0.8 +
                    (index % 3) * 0.13,
                  Math.sin(angle) * radius,
                ]}
                rotation={[
                  0.25,
                  -angle,
                  0.45,
                ]}
                scale={[
                  0.17,
                  0.29,
                  0.08,
                ]}
                castShadow={shadows}
              >
                <sphereGeometry
                  args={[1, 12, 8]}
                />

                <meshStandardMaterial
                  color={
                    index % 2 === 0
                      ? "#47754a"
                      : "#648c51"
                  }
                  roughness={0.85}
                />
              </mesh>
            );
          }
        )}

      </group>
    );
  }
);


// Decorative pendant light

interface PendantLightProps {
  position: Vector3;
}

export const PendantLight = memo(
  function PendantLight({
    position,
  }: PendantLightProps) {
    return (
      <group position={position}>

        <mesh position={[0, 0.28, 0]}>
          <cylinderGeometry
            args={[
              0.012,
              0.012,
              0.56,
              8,
            ]}
          />

          <meshStandardMaterial
            color="#37332e"
            metalness={0.5}
            roughness={0.5}
          />
        </mesh>

        <mesh>
          <cylinderGeometry
            args={[
              0.12,
              0.3,
              0.22,
              24,
            ]}
          />

          <meshStandardMaterial
            color="#554536"
            metalness={0.25}
            roughness={0.55}
          />
        </mesh>

        <mesh position={[0, -0.115, 0]}>
          <sphereGeometry
            args={[0.085, 12, 8]}
          />

          <meshStandardMaterial
            color="#fff0cf"
            emissive="#ffcf80"
            emissiveIntensity={1.2}
          />
        </mesh>

      </group>
    );
  }
);


// Optional reception furniture.
// Decorative only; not derived from camera data.

interface ReceptionProps {
  position: Vector3;
  shadows?: boolean;
}

export const ReceptionDesk = memo(
  function ReceptionDesk({
    position,
    shadows = true,
  }: ReceptionProps) {
    return (
      <group position={position}>

        <mesh
          position={[0, 0.48, 0]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <boxGeometry
            args={[1.5, 0.96, 0.55]}
          />

          <meshStandardMaterial
            color="#78543c"
            roughness={0.7}
          />
        </mesh>

        <mesh
          position={[0, 1, 0]}
          castShadow={shadows}
          receiveShadow={shadows}
        >
          <boxGeometry
            args={[1.65, 0.08, 0.68]}
          />

          <meshStandardMaterial
            color="#e5ded2"
            roughness={0.35}
          />
        </mesh>

        {/* Front wooden detailing */}

        {Array.from(
          { length: 12 },
          (_, index) => (
            <mesh
              key={`desk-panel-${index}`}
              position={[
                -0.66 + index * 0.12,
                0.48,
                0.285,
              ]}
            >
              <boxGeometry
                args={[
                  0.045,
                  0.85,
                  0.025,
                ]}
              />

              <meshStandardMaterial
                color="#b18b63"
                roughness={0.7}
              />
            </mesh>
          )
        )}

      </group>
    );
  }
);


// Optional decorative entrance marker.
// RestaurantScene should render the actual entrance
// using the coordinates returned by the backend.

interface EntranceProps {
  position: Vector3;
}

export const RestaurantEntrance = memo(
  function RestaurantEntrance({
    position,
  }: EntranceProps) {
    return (
      <group position={position}>

        <mesh
          position={[0, 0.015, 0]}
          rotation={[
            -Math.PI / 2,
            0,
            0,
          ]}
        >
          <planeGeometry
            args={[1.4, 0.65]}
          />

          <meshStandardMaterial
            color="#706356"
            roughness={1}
          />
        </mesh>

      </group>
    );
  }
);


// Actual supplied restaurant zones

interface ZonesProps {
  zones: RestaurantZone[];
  dimensions: RestaurantDimensions;
}

export const RestaurantZones = memo(
  function RestaurantZones({
    zones,
    dimensions,
  }: ZonesProps) {
    return (
      <group name="restaurant-zones">

        {zones.map((zone) => {
          const {
            scale,
            width,
            depth,
          } = dimensions;

          if (
            !Number.isFinite(zone.x) ||
            !Number.isFinite(zone.y) ||
            !Number.isFinite(zone.width) ||
            !Number.isFinite(zone.height) ||
            zone.width <= 0 ||
            zone.height <= 0 ||
            zone.x < 0 ||
            zone.y < 0 ||
            (zone.x + zone.width) * scale > width ||
            (zone.y + zone.height) * scale > depth
          ) {
            return null;
          }

          const zoneWidth =
            zone.width * scale;

          const zoneDepth =
            zone.height * scale;

          const x =
            zone.x * scale +
            zoneWidth / 2 -
            width / 2;

          const z =
            zone.y * scale +
            zoneDepth / 2 -
            depth / 2;

          const color =
            ZONE_COLORS[
              zone.type ?? "dining"
            ];

          return (
            <mesh
              key={zone.id}
              position={[x, 0.008, z]}
              rotation={[
                -Math.PI / 2,
                0,
                0,
              ]}
            >
              <planeGeometry
                args={[
                  zoneWidth,
                  zoneDepth,
                ]}
              />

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
  }
);


// Optional external GLB restaurant model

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
      const clonedScene =
        scene.clone(true);

      clonedScene.traverse((object) => {
        if ("isMesh" in object && object.isMesh) {
          object.castShadow = shadows;
          object.receiveShadow = shadows;
        }
      });

      return clonedScene;
    }, [scene, shadows]);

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


// Main restaurant environment

export const RestaurantModel = memo(
  function RestaurantModel({
    dimensions,

    zones = [],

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

    modelPosition = [0, 0, 0],
    modelRotation = [0, 0, 0],
  }: RestaurantModelProps) {
    const {
      width,
      depth,
      scale,
    } = dimensions;

    const validDimensions =
      Number.isFinite(width) &&
      Number.isFinite(depth) &&
      Number.isFinite(scale) &&
      width > 0 &&
      depth > 0 &&
      scale > 0;

    const height =
      Number.isFinite(wallHeight)
        ? Math.max(
            1,
            Math.min(6, wallHeight)
          )
        : 2.8;

    const plantPositions =
      useMemo<Vector3[]>(() => {
        if (width < 3 || depth < 3) {
          return [];
        }

        return [
          [
            -width / 2 + 0.45,
            0,
            -depth / 2 + 0.45,
          ],
          [
            width / 2 - 0.45,
            0,
            -depth / 2 + 0.45,
          ],
        ];
      }, [width, depth]);

    const lightPositions =
      useMemo<Vector3[]>(() => {
        if (width < 4 || depth < 3) {
          return [];
        }

        const count = Math.max(
          1,
          Math.min(
            4,
            Math.floor(width / 4)
          )
        );

        return Array.from(
          { length: count },
          (_, index) => [
            -width / 2 +
              width / count *
                (index + 0.5),

            height - 0.65,

            -depth * 0.25,
          ] as Vector3
        );
      }, [width, depth, height]);

    if (!validDimensions) {
      return null;
    }

    if (modelUrl?.trim()) {
      return (
        <ExternalRestaurantModel
          url={modelUrl}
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

        {showPlants &&
          plantPositions.map(
            (position, index) => (
              <RestaurantPlant
                key={`plant-${index}`}
                position={position}
                shadows={shadows}
              />
            )
          )}

        {showWalls &&
          lightPositions.map(
            (position, index) => (
              <PendantLight
                key={`pendant-${index}`}
                position={position}
              />
            )
          )}

        {showReception &&
          width >= 4 &&
          depth >= 4 && (
            <ReceptionDesk
              position={[
                -width / 2 + 1.1,
                0,
                depth / 2 - 0.65,
              ]}
              shadows={shadows}
            />
          )}

        {showEntrance &&
          width >= 2 &&
          depth >= 2 && (
            <RestaurantEntrance
              position={[
                0,
                0,
                depth / 2 - 0.4,
              ]}
            />
          )}

      </group>
    );
  }
);

export default RestaurantModel;