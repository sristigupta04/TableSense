import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import type {
  ErrorInfo,
  ReactNode,
} from "react";
import RestaurantModel from "./RestaurantModel";
import {
  Canvas,
  useThree,
} from "@react-three/fiber";

import {
  OrbitControls,
  Html,
  ContactShadows,
} from "@react-three/drei";

import * as THREE from "three";

import SceneLoader, {
  SceneProgressLoader,
} from "./SceneLoader";

import {
  getTableStatus,
  summarizeTableStatuses,
  TableStatusLegend,
  LiveStatusIndicator,
} from "../restaurant/TableStatus";

import type {
  FloorTable,
  RestaurantZone,
} from "../restaurant/FloorPlan2D";

import type {
  TableState,
} from "../restaurant/TableCard";

import Button from "../ui/Button";

type CameraView = "perspective" | "top" | "front";

type WebGLStatus =
  | "checking"
  | "supported"
  | "unsupported";

type StatusFilter = TableState | "all";

type Vector3 = [number, number, number];

interface RestaurantSceneProps {
  tables: FloorTable[];
  zones?: RestaurantZone[];
  width?: number;
  height?: number;
  loading?: boolean;
  connected?: boolean;
  selectedTableId?: string | null;
  onTableSelect?: (table: FloorTable) => void;
  onFallback?: () => void;
  showLabels?: boolean;
  showChairs?: boolean;
  showAIIndicators?: boolean;
  className?: string;
}

interface SceneDimensions {
  width: number;
  depth: number;
  scale: number;
}

const WORLD_SIZE = 20;

const SCENE_COLORS = {
  background: "#f5f5f4",
  floor: "#e8dfd3",
  foundation: "#d6cec2",
  wall: "#fafaf9",
  furniture: "#a87950",
  chair: "#b58a65",
  metal: "#44403c",
};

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

function getSceneDimensions(
  width: number,
  height: number
): SceneDimensions {
  const scale = WORLD_SIZE / Math.max(width, height);

  return {
    width: width * scale,
    depth: height * scale,
    scale,
  };
}

function toWorldPosition(
  x: number,
  y: number,
  dimensions: SceneDimensions
): Vector3 {
  return [
    x * dimensions.scale - dimensions.width / 2,
    0,
    y * dimensions.scale - dimensions.depth / 2,
  ];
}

function supportsWebGL() {
  try {
    const canvas = document.createElement("canvas");

    const context = canvas.getContext("webgl2");

    if (!context) return false;

    context
      .getExtension("WEBGL_lose_context")
      ?.loseContext();

    return true;
  } catch {
    return false;
  }
}

function getConfidence(value?: number) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    return null;
  }

  return Math.round(value * 100);
}

function RestaurantScene({
  tables,
  zones = [],
  width = 1000,
  height = 650,
  loading = false,
  connected,
  selectedTableId = null,
  onTableSelect,
  onFallback,
  showLabels = true,
  showChairs = true,
  showAIIndicators = true,
  className = "",
}: RestaurantSceneProps) {
  const [webGLStatus, setWebGLStatus] =
    useState<WebGLStatus>("checking");

  const [sceneError, setSceneError] =
    useState<string | null>(null);

  const [sceneKey, setSceneKey] = useState(0);

  const [cameraView, setCameraView] =
    useState<CameraView>("perspective");

  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>("all");

  const [labelsVisible, setLabelsVisible] =
    useState(showLabels);

  const [chairsVisible, setChairsVisible] =
    useState(showChairs);

  const [aiVisible, setAIVisible] =
    useState(showAIIndicators);

  const [resetKey, setResetKey] = useState(0);

  const [shadowsEnabled, setShadowsEnabled] =
    useState(true);

  const dimensions = useMemo(
    () =>
      getSceneDimensions(
        positiveNumber(width, 1000),
        positiveNumber(height, 650)
      ),
    [width, height]
  );

  const positionedTables = useMemo(
    () =>
      tables.filter(
        (table) =>
          Number.isFinite(table.x) &&
          Number.isFinite(table.y)
      ),
    [tables]
  );

  const summary = useMemo(
    () => summarizeTableStatuses(tables),
    [tables]
  );

  const missingPositions =
    tables.length - positionedTables.length;

  useEffect(() => {
    setWebGLStatus(
      supportsWebGL()
        ? "supported"
        : "unsupported"
    );
  }, []);

  useEffect(() => {
    setLabelsVisible(showLabels);
  }, [showLabels]);

  useEffect(() => {
    setChairsVisible(showChairs);
  }, [showChairs]);

  useEffect(() => {
    setAIVisible(showAIIndicators);
  }, [showAIIndicators]);

  const handleSceneError = useCallback(
    (error: Error) => {
      setSceneError(error.message);

      if (import.meta.env.DEV) {
        console.error(
          "Restaurant scene error:",
          error
        );
      }
    },
    []
  );

  const handleContextLost = useCallback(() => {
    setSceneError(
      "The WebGL rendering context was lost. " +
      "Restart the 3D scene or use the 2D floor plan."
    );
  }, []);

  function retryScene() {
    if (!supportsWebGL()) {
      setWebGLStatus("unsupported");
      return;
    }

    setWebGLStatus("supported");
    setSceneError(null);
    setSceneKey((current) => current + 1);
  }

  function resetCamera() {
    setCameraView("perspective");
    setResetKey((current) => current + 1);
  }

  const selectedTable = tables.find(
    (table) => table.id === selectedTableId
  );

  return (
    <section
      className={`
        min-w-0 overflow-hidden rounded-panel
        border border-solid border-neutral-200
        bg-white shadow-card
        ${className}
      `}
    >
      {/* Scene heading */}
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="m-0 text-xl font-bold text-heading">
                Restaurant Spatial View
              </h2>

              <span
                className="
                  rounded-full bg-purple-50
                  px-2.5 py-1 text-[10px]
                  font-semibold text-purple-700
                "
              >
                Interactive 3D
              </span>
            </div>

            <p className="mb-0 mt-2 text-sm text-muted">
              Explore your restaurant layout with
              live occupancy and AI detection information.
            </p>
          </div>

          <LiveStatusIndicator connected={connected} />
        </div>

        {connected === false && (
          <div
            role="status"
            className="
              mt-4 rounded-xl bg-amber-50
              p-3 text-xs text-amber-700
            "
          >
            Live monitoring is disconnected.
            Displayed table information may be outdated.
          </div>
        )}

        {missingPositions > 0 && !loading && (
          <div
            role="status"
            className="
              mt-3 rounded-xl bg-amber-50
              p-3 text-xs text-amber-700
            "
          >
            {missingPositions} table(s) have unavailable
            layout coordinates and cannot be rendered.
          </div>
        )}
      </div>

      {/* Camera and rendering controls */}
      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-0 border-y border-solid
          border-neutral-200 bg-neutral-50
          px-4 py-3 sm:px-6
        "
      >
        <div
          role="group"
          aria-label="Camera view"
          className="flex flex-wrap items-center gap-2"
        >
          <SceneToggle
            active={cameraView === "perspective"}
            label="3D view"
            onClick={() =>
              setCameraView("perspective")
            }
          />

          <SceneToggle
            active={cameraView === "top"}
            label="Top view"
            onClick={() => setCameraView("top")}
          />

          <SceneToggle
            active={cameraView === "front"}
            label="Front view"
            onClick={() => setCameraView("front")}
          />

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={resetCamera}
          >
            Reset camera
          </Button>
        </div>

        <div
          role="group"
          aria-label="Scene display options"
          className="flex flex-wrap items-center gap-2"
        >
          <SceneToggle
            active={labelsVisible}
            label="Labels"
            onClick={() =>
              setLabelsVisible((value) => !value)
            }
          />

          <SceneToggle
            active={chairsVisible}
            label="Chairs"
            onClick={() =>
              setChairsVisible((value) => !value)
            }
          />

          <SceneToggle
            active={aiVisible}
            label="AI indicators"
            onClick={() =>
              setAIVisible((value) => !value)
            }
          />

          <SceneToggle
            active={shadowsEnabled}
            label="Shadows"
            onClick={() =>
              setShadowsEnabled((value) => !value)
            }
          />
        </div>
      </div>

      {/* Main WebGL viewport */}
      <div
        className="
          relative h-[480px] overflow-hidden
          bg-[#f5f5f4] sm:h-[580px]
          xl:h-[680px]
        "
      >
        {loading || webGLStatus === "checking" ? (
          <SceneLoader
            mode="initializing"
            className="!h-full !min-h-0 !rounded-none"
          />
        ) : webGLStatus === "unsupported" ? (
          <SceneLoader
            mode="unsupported"
            onRetry={retryScene}
            onFallback={onFallback}
            className="!h-full !min-h-0 !rounded-none"
          />
        ) : sceneError ? (
          <SceneLoader
            mode="error"
            description={sceneError}
            onRetry={retryScene}
            onFallback={onFallback}
            className="!h-full !min-h-0 !rounded-none"
          />
        ) : positionedTables.length === 0 ? (
          <SceneLoader
            mode="error"
            title="Restaurant layout unavailable"
            description="Valid restaurant table coordinates are required to construct the 3D scene."
            onFallback={onFallback}
            className="!h-full !min-h-0 !rounded-none"
          />
        ) : (
          <SceneErrorBoundary
            key={sceneKey}
            onError={handleSceneError}
            fallback={
              <SceneLoader
                mode="error"
                onRetry={retryScene}
                onFallback={onFallback}
                className="!h-full !min-h-0 !rounded-none"
              />
            }
          >
            <Suspense
              fallback={
                <SceneProgressLoader
                  className="!h-full !min-h-0 !rounded-none"
                  onRetry={retryScene}
                  onFallback={onFallback}
                />
              }
            >
              <Canvas
                orthographic
                shadows={shadowsEnabled}
                frameloop="demand"
                dpr={[1, 1.75]}
                camera={{
                  position: [22, 24, 22],
                  zoom: 24,
                  near: 0.1,
                  far: 200,
                }}
                gl={{
                  antialias: true,
                  alpha: false,
                  powerPreference: "high-performance",
                }}
                fallback={
                  <SceneLoader
                    mode="unsupported"
                    onFallback={onFallback}
                  />
                }
                style={{
                  width: "100%",
                  height: "100%",
                }}
              >
                <color
                  attach="background"
                  args={[SCENE_COLORS.background]}
                />

                <WebGLContextMonitor
                  onContextLost={handleContextLost}
                />

                <SceneCamera
                  view={cameraView}
                  dimensions={dimensions}
                  resetKey={resetKey}
                />

                <SceneLighting
                  shadows={shadowsEnabled}
                  dimensions={dimensions}
                />

               <RestaurantModel
  dimensions={dimensions}
  zones={zones}
  floorMaterial="oak"
  showWalls
  showWindows
  showEntrance
  showReception
  showPlants
  showZones
  wallHeight={2.8}
  shadows={shadowsEnabled}
/>

                {/* Render actual restaurant table records */}
                {positionedTables.map((table) => (
                  <SceneTable
                    key={table.id}
                    table={table}
                    dimensions={dimensions}
                    selected={
                      table.id === selectedTableId
                    }
                    dimmed={
                      statusFilter !== "all" &&
                      table.state !== statusFilter
                    }
                    showLabels={labelsVisible}
                    showChairs={chairsVisible}
                    showAI={aiVisible}
                    onSelect={onTableSelect}
                  />
                ))}

                {shadowsEnabled && (
                  <ContactShadows
                    position={[0, -0.19, 0]}
                    opacity={0.25}
                    scale={WORLD_SIZE * 1.8}
                    blur={2.5}
                    far={5}
                    resolution={512}
                    frames={1}
                  />
                )}

                <OrbitControls
                  makeDefault
                  enableDamping
                  dampingFactor={0.08}
                  enablePan
                  enableZoom
                  enableRotate
                  minZoom={8}
                  maxZoom={100}
                  minPolarAngle={0.01}
                  maxPolarAngle={Math.PI / 2.05}
                  target={[0, 0, 0]}
                />
              </Canvas>
            </Suspense>
          </SceneErrorBoundary>
        )}

        {/* Viewport instructions */}
        {!loading &&
          webGLStatus === "supported" &&
          !sceneError &&
          positionedTables.length > 0 && (
            <>
              <div
                className="
                  pointer-events-none absolute
                  left-4 top-4 rounded-xl
                  border border-solid border-white
                  bg-white/90 px-3 py-2
                  text-xs shadow-sm backdrop-blur
                "
              >
                <div className="flex items-center gap-2">
                  <span
                    className="
                      h-2 w-2 rounded-full
                      bg-purple-500
                    "
                  />

                  <span className="font-semibold text-heading">
                    Spatial monitoring
                  </span>
                </div>

                <p className="mb-0 mt-1 text-[10px] text-muted">
                  {positionedTables.length} mapped tables
                </p>
              </div>

              <div
                className="
                  pointer-events-none absolute
                  bottom-4 left-1/2
                  hidden -translate-x-1/2
                  whitespace-nowrap rounded-full
                  bg-white/90 px-4 py-2
                  text-[11px] text-muted
                  shadow-sm backdrop-blur sm:block
                "
              >
                Drag to rotate · Scroll to zoom ·
                Right-drag to pan
              </div>
            </>
          )}
      </div>

      {/* Selected table information */}
      {selectedTable && (
        <SelectedTableInformation
          table={selectedTable}
        />
      )}

      {/* Keyboard-accessible table selection */}
      {onTableSelect && !loading && (
        <div className="border-0 border-t border-solid border-neutral-200 p-4 sm:px-6">
          <label
            htmlFor="spatial-table-selection"
            className="text-xs font-semibold text-muted"
          >
            Select a table
          </label>

          <select
            id="spatial-table-selection"
            value={selectedTableId ?? ""}
            onChange={(event) => {
              const table = tables.find(
                (item) => item.id === event.target.value
              );

              if (table) {
                onTableSelect(table);
              }
            }}
            className="
              ml-3 max-w-full rounded-lg
              border border-solid border-neutral-200
              bg-white px-3 py-2 text-sm text-heading
            "
          >
            <option value="">
              Choose table
            </option>

            {tables.map((table) => (
              <option key={table.id} value={table.id}>
                {table.name || `Table ${table.id}`}
                {" — "}
                {getTableStatus(table.state).label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Centralized restaurant status legend */}
      <div
        className="
          border-0 border-t border-solid
          border-neutral-200 p-4 sm:p-6
        "
      >
        <TableStatusLegend
          counts={
            loading
              ? undefined
              : summary.statusCounts
          }
          selectedStatus={statusFilter}
          onStatusChange={
            loading ? undefined : setStatusFilter
          }
        />

        <p className="mb-0 mt-4 text-[11px] leading-relaxed text-muted">
          Furniture is rendered from layout coordinates
          and seating capacity. Table colors reflect
          reported restaurant states, not individual
          guest locations.
        </p>
      </div>
    </section>
  );
}

// Configure the orthographic camera for the viewport size.

function SceneCamera({
  view,
  dimensions,
  resetKey,
}: {
  view: CameraView;
  dimensions: SceneDimensions;
  resetKey: number;
}) {
  const {
    camera,
    size,
    invalidate,
  } = useThree();

  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) {
      return;
    }

    const sceneSize = Math.max(
      dimensions.width,
      dimensions.depth
    );

    const distance = sceneSize * 1.5;

    const positions: Record<CameraView, Vector3> = {
      perspective: [
        distance,
        distance * 1.1,
        distance,
      ],

      top: [
        0,
        distance * 1.5,
        0.01,
      ],

      front: [
        0,
        distance * 0.55,
        distance * 1.5,
      ],
    };

    camera.position.set(...positions[view]);

    camera.up.set(0, 1, 0);

    camera.lookAt(0, 0, 0);

    camera.zoom = Math.max(
      1,
      Math.min(size.width, size.height) /
        (sceneSize * 1.65)
    );

    camera.updateProjectionMatrix();

    invalidate();
  }, [
    camera,
    view,
    dimensions,
    size.width,
    size.height,
    resetKey,
    invalidate,
  ]);

  return null;
}

// Detect unexpected WebGL context loss.

function WebGLContextMonitor({
  onContextLost,
}: {
  onContextLost: () => void;
}) {
  const { gl } = useThree();

  useEffect(() => {
    const canvas = gl.domElement;

    function handleContextLost(event: Event) {
      event.preventDefault();
      onContextLost();
    }

    canvas.addEventListener(
      "webglcontextlost",
      handleContextLost
    );

    return () => {
      canvas.removeEventListener(
        "webglcontextlost",
        handleContextLost
      );
    };
  }, [gl, onContextLost]);

  return null;
}

// Warm architectural lighting with optional shadows.

function SceneLighting({
  shadows,
  dimensions,
}: {
  shadows: boolean;
  dimensions: SceneDimensions;
}) {
  const shadowSize =
    Math.max(
      dimensions.width,
      dimensions.depth
    ) * 0.8;

  return (
    <>
      <ambientLight intensity={0.7} />

      <hemisphereLight
        args={["#ffffff", "#b8a99a", 1.2]}
      />

      <directionalLight
        position={[-10, 20, 12]}
        intensity={2.2}
        color="#fff4e5"
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-shadowSize}
        shadow-camera-right={shadowSize}
        shadow-camera-top={shadowSize}
        shadow-camera-bottom={-shadowSize}
        shadow-camera-near={0.5}
        shadow-camera-far={80}
        shadow-normalBias={0.03}
        shadow-bias={-0.0001}
      />

      <directionalLight
        position={[12, 10, -8]}
        intensity={0.65}
        color="#e8efff"
      />
    </>
  );
}

// Procedural restaurant shell.
// External GLB models can be introduced later.

function RestaurantEnvironment({
  dimensions,
  zones,
  shadows,
}: {
  dimensions: SceneDimensions;
  zones: RestaurantZone[];
  shadows: boolean;
}) {
  const { width, depth } = dimensions;

  const wallHeight = 2.2;
  const wallThickness = 0.16;

  return (
    <group>
      {/* Foundation */}
      <mesh
        position={[0, -0.12, 0]}
        receiveShadow={shadows}
      >
        <boxGeometry
          args={[width + 0.4, 0.24, depth + 0.4]}
        />

        <meshStandardMaterial
          color={SCENE_COLORS.foundation}
          roughness={0.9}
        />
      </mesh>

      {/* Restaurant floor */}
      <mesh
        position={[0, 0.015, 0]}
        receiveShadow={shadows}
      >
        <boxGeometry
          args={[width, 0.03, depth]}
        />

        <meshStandardMaterial
          color={SCENE_COLORS.floor}
          roughness={0.85}
        />
      </mesh>

      {/* Rear cutaway wall */}
      <mesh
        position={[
          0,
          wallHeight / 2,
          -depth / 2,
        ]}
        receiveShadow={shadows}
      >
        <boxGeometry
          args={[
            width,
            wallHeight,
            wallThickness,
          ]}
        />

        <meshStandardMaterial
          color={SCENE_COLORS.wall}
          roughness={0.9}
        />
      </mesh>

      {/* Left cutaway wall */}
      <mesh
        position={[
          -width / 2,
          wallHeight / 2,
          0,
        ]}
        receiveShadow={shadows}
      >
        <boxGeometry
          args={[
            wallThickness,
            wallHeight,
            depth,
          ]}
        />

        <meshStandardMaterial
          color={SCENE_COLORS.wall}
          roughness={0.9}
        />
      </mesh>

      {/* Rear wooden wall trim */}
      <mesh
        position={[
          0,
          0.12,
          -depth / 2 + 0.1,
        ]}
      >
        <boxGeometry
          args={[width, 0.24, 0.08]}
        />

        <meshStandardMaterial color="#a87950" />
      </mesh>

      {/* Restaurant zones */}
      {zones.map((zone) => (
        <SceneZone
          key={zone.id}
          zone={zone}
          dimensions={dimensions}
        />
      ))}
    </group>
  );
}

function SceneZone({
  zone,
  dimensions,
}: {
  zone: RestaurantZone;
  dimensions: SceneDimensions;
}) {
  if (
    !Number.isFinite(zone.x) ||
    !Number.isFinite(zone.y) ||
    !Number.isFinite(zone.width) ||
    !Number.isFinite(zone.height) ||
    zone.width <= 0 ||
    zone.height <= 0
  ) {
    return null;
  }

  const position = toWorldPosition(
    zone.x + zone.width / 2,
    zone.y + zone.height / 2,
    dimensions
  );

  const colors = {
    dining: "#e7d8c5",
    vip: "#e9d5ff",
    outdoor: "#d1e7d4",
    service: "#dbeafe",
  };

  return (
    <group
      position={[
        position[0],
        0.035,
        position[2],
      ]}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry
          args={[
            zone.width * dimensions.scale,
            zone.height * dimensions.scale,
          ]}
        />

        <meshStandardMaterial
          color={colors[zone.type ?? "dining"]}
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

// Render a table directly from the live restaurant data.

interface SceneTableProps {
  table: FloorTable;
  dimensions: SceneDimensions;
  selected: boolean;
  dimmed: boolean;
  showLabels: boolean;
  showChairs: boolean;
  showAI: boolean;
  onSelect?: (table: FloorTable) => void;
}

function SceneTable({
  table,
  dimensions,
  selected,
  dimmed,
  showLabels,
  showChairs,
  showAI,
  onSelect,
}: SceneTableProps) {
  const status = getTableStatus(table.state);

  const [hovered, setHovered] = useState(false);

  const position = toWorldPosition(
    table.x,
    table.y,
    dimensions
  );

  const shape = table.shape ?? "rectangle";

  const tableWidth = positiveNumber(
    table.width,
    shape === "rectangle" ? 112 : 84
  ) * dimensions.scale;

  const tableDepth =
    shape === "round" || shape === "square"
      ? tableWidth
      : positiveNumber(
          table.height,
          76
        ) * dimensions.scale;

  const rotation =
    Number.isFinite(table.rotation)
      ? -(table.rotation ?? 0) * Math.PI / 180
      : 0;

  const tableHeight = 0.85;

  const confidence = getConfidence(
    table.confidence
  );

  const capacity =
    typeof table.capacity === "number" &&
    Number.isFinite(table.capacity) &&
    table.capacity >= 1
      ? Math.floor(table.capacity)
      : 0;

  const interactive =
    Boolean(onSelect) && !dimmed;

  const tableColor = dimmed
    ? "#d4d4d4"
    : status.hex;

  const highlighted =
    selected || (hovered && interactive);

  const chairPositions = useMemo(() => {
    const count = Math.min(capacity, 16);

    return Array.from(
      { length: count },
      (_, index) => {
        const angle =
          (index / count) * Math.PI * 2;

        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const radiusX = tableWidth / 2 + 0.35;
        const radiusZ = tableDepth / 2 + 0.35;

        const radius =
          shape === "round"
            ? radiusX
            : 1 /
              Math.max(
                Math.abs(cos) / radiusX,
                Math.abs(sin) / radiusZ
              );

        return {
          position: [
            cos * radius,
            0,
            sin * radius,
          ] as Vector3,

          rotation: -angle - Math.PI / 2,
        };
      }
    );
  }, [
    capacity,
    tableWidth,
    tableDepth,
    shape,
  ]);

  return (
    <group position={position}>
      <group rotation={[0, rotation, 0]}>
        {/* Floor selection ring */}
        {highlighted && (
          <mesh
            position={[0, 0.045, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry
              args={[
                Math.max(tableWidth, tableDepth) / 2 + 0.18,
                Math.max(tableWidth, tableDepth) / 2 + 0.26,
                48,
              ]}
            />

            <meshBasicMaterial
              color="#f36b36"
              transparent
              opacity={0.9}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {/* Table surface */}
        <mesh
          position={[0, tableHeight, 0]}
          castShadow
          receiveShadow
          onPointerOver={(event) => {
            if (!interactive) return;

            event.stopPropagation();
            setHovered(true);
          }}
          onPointerOut={() => setHovered(false)}
          onClick={(event) => {
            if (!interactive) return;

            event.stopPropagation();
            onSelect?.(table);
          }}
        >
          {shape === "round" ? (
            <cylinderGeometry
              args={[
                tableWidth / 2,
                tableWidth / 2,
                0.12,
                32,
              ]}
            />
          ) : (
            <boxGeometry
              args={[
                tableWidth,
                0.12,
                tableDepth,
              ]}
            />
          )}

          <meshStandardMaterial
            color={tableColor}
            roughness={0.55}
            metalness={0.05}
            emissive={
              highlighted
                ? status.hex
                : "#000000"
            }
            emissiveIntensity={
              highlighted ? 0.15 : 0
            }
          />
        </mesh>

        {/* Table pedestal */}
        <mesh
          position={[0, tableHeight / 2, 0]}
          castShadow
        >
          <cylinderGeometry
            args={[
              0.09,
              0.13,
              tableHeight,
              12,
            ]}
          />

          <meshStandardMaterial
            color={SCENE_COLORS.metal}
            roughness={0.6}
            metalness={0.3}
          />
        </mesh>

        {/* Pedestal base */}
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry
            args={[0.3, 0.35, 0.1, 24]}
          />

          <meshStandardMaterial
            color={SCENE_COLORS.metal}
          />
        </mesh>

        {/* Seating capacity visualization */}
        {showChairs &&
          chairPositions.map((chair, index) => (
            <SceneChair
              key={index}
              position={chair.position}
              rotation={chair.rotation}
              dimmed={dimmed}
            />
          ))}
      </group>

      {/* Floating table status label */}
      {showLabels && !dimmed && (
        <Html
          position={[0, 1.65, 0]}
          center
          zIndexRange={[20, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`
              min-w-[100px] whitespace-nowrap
              rounded-lg border border-solid
              bg-white/95 px-2.5 py-2
              text-center shadow-md backdrop-blur
              ${
                selected
                  ? "border-brand-500"
                  : "border-neutral-200"
              }
            `}
          >
            <div className="flex items-center justify-center gap-1.5">
              <span
                className={`
                  h-2 w-2 rounded-full
                  ${status.dot}
                `}
              />

              <span className="text-[11px] font-bold text-heading">
                {table.name || `Table ${table.id}`}
              </span>
            </div>

            <p
              className={`
                mb-0 mt-1 text-[10px]
                font-semibold ${status.color}
              `}
            >
              {status.label}
            </p>

            <p className="mb-0 mt-1 text-[10px] text-muted">
              {Number.isFinite(table.guestCount)
                ? Math.max(
                    0,
                    Math.floor(table.guestCount)
                  )
                : "—"}

              {capacity > 0
                ? `/${capacity}`
                : ""}

              {" guests"}
            </p>

            {showAI && confidence !== null && (
              <div
                className="
                  mt-1.5 rounded-md
                  bg-purple-50 px-2 py-1
                  text-[9px] font-semibold
                  text-purple-700
                "
              >
                AI {confidence}%
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

// Lightweight procedural dining chair.

function SceneChair({
  position,
  rotation,
  dimmed,
}: {
  position: Vector3;
  rotation: number;
  dimmed: boolean;
}) {
  const color = dimmed
    ? "#d4d4d4"
    : SCENE_COLORS.chair;

  const legPositions = [
    [-0.15, -0.15],
    [0.15, -0.15],
    [-0.15, 0.15],
    [0.15, 0.15],
  ];

  return (
    <group
      position={position}
      rotation={[0, rotation, 0]}
    >
      {/* Chair seat */}
      <mesh
        position={[0, 0.42, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[0.4, 0.09, 0.4]} />

        <meshStandardMaterial
          color={color}
          roughness={0.75}
        />
      </mesh>

      {/* Chair backrest */}
      <mesh
        position={[0, 0.67, -0.17]}
        castShadow
      >
        <boxGeometry args={[0.4, 0.43, 0.07]} />

        <meshStandardMaterial
          color={color}
          roughness={0.75}
        />
      </mesh>

      {/* Chair legs */}
      {legPositions.map(([x, z], index) => (
        <mesh
          key={index}
          position={[x, 0.2, z]}
          castShadow
        >
          <boxGeometry
            args={[0.045, 0.4, 0.045]}
          />

          <meshStandardMaterial
            color={SCENE_COLORS.metal}
            roughness={0.65}
          />
        </mesh>
      ))}
    </group>
  );
}

// Selected table information outside the Canvas.

function SelectedTableInformation({
  table,
}: {
  table: FloorTable;
}) {
  const status = getTableStatus(table.state);

  const confidence = getConfidence(
    table.confidence
  );

  return (
    <div
      className="
        border-0 border-t border-solid
        border-neutral-200 bg-brand-50/40
        p-4 sm:px-6
      "
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="m-0 text-[11px] text-muted">
            Selected table
          </p>

          <h3 className="mb-0 mt-1 text-base font-bold text-heading">
            {table.name || `Table ${table.id}`}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div>
            <p className="m-0 text-xs text-muted">
              Status
            </p>

            <p
              className={`
                mb-0 mt-1 text-sm
                font-semibold ${status.color}
              `}
            >
              {status.label}
            </p>
          </div>

          <SceneMetric
            label="Detected guests"
            value={
              Number.isFinite(table.guestCount)
                ? Math.max(
                    0,
                    Math.floor(table.guestCount)
                  )
                : "—"
            }
          />

          <SceneMetric
            label="Waiter"
            value={table.waiter || "Unassigned"}
          />

          <SceneMetric
            label="AI confidence"
            value={
              confidence !== null
                ? `${confidence}%`
                : "Unavailable"
            }
          />
        </div>
      </div>
    </div>
  );
}

function SceneMetric({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div>
      <p className="m-0 text-xs text-muted">
        {label}
      </p>

      <p className="mb-0 mt-1 text-sm font-semibold text-heading">
        {value}
      </p>
    </div>
  );
}

function SceneToggle({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`
        cursor-pointer rounded-lg
        border border-solid px-3 py-2
        text-xs font-semibold
        transition-colors
        motion-reduce:transition-none
        ${
          active
            ? "border-brand-200 bg-brand-50 text-brand-700"
            : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100"
        }
      `}
    >
      {label}
    </button>
  );
}

// Isolate rendering failures from the rest of TableSense.

interface SceneErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
  onError: (error: Error) => void;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError() {
    return {
      hasError: true,
    };
  }

  componentDidCatch(
    error: Error,
    info: ErrorInfo
  ) {
    if (import.meta.env.DEV) {
      console.error(
        "3D scene rendering failed:",
        error,
        info.componentStack
      );
    }

    this.props.onError(error);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}

export default RestaurantScene;

export {
  RestaurantScene,
  getSceneDimensions,
  toWorldPosition,
};

export type {
  RestaurantSceneProps,
  SceneDimensions,
  CameraView,
  Vector3,
};