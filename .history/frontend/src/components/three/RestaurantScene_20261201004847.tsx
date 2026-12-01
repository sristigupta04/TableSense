import {
  Component,
  Suspense,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  ReactNode,
  ErrorInfo,
} from "react";

import {
  Canvas,
  useThree,
} from "@react-three/fiber";

import {
  OrbitControls,
  ContactShadows,
} from "@react-three/drei";

import {
  Vector3 as ThreeVector3,
} from "three";

import type {
  OrbitControls as OrbitControlsImpl,
} from "three-stdlib";

import RestaurantModel from "./RestaurantModel";

import Table3D, {
  getTableDimensions,
} from "./Table3D";

import {
  TableChairs,
} from "./Chair3D";

import TableLabel from "./TableLabel";

import SceneLoader from "./SceneLoader";

import {
  STATE_COLOR,
  STATE_LABEL,
} from "../../types";

import type {
  TState,
  LayoutPoint,
} from "../../types";

import type {
  FloorTable,
  RestaurantZone,
} from "../../types/table.types";


// Shared scene types.
// Preserve the exports used by Table3D and RestaurantModel.

export type CameraView =
  | "perspective"
  | "top"
  | "front";

export type Vector3 = [
  number,
  number,
  number,
];

export interface SceneDimensions {
  width: number;

  depth: number;

  scale: number;
}


// Restaurant scene configuration.

export interface RestaurantSceneProps {
  tables: FloorTable[];

  zones?: RestaurantZone[];

  width?: number;

  height?: number;

  entrance?: LayoutPoint | null;

  loading?: boolean;

  connected?: boolean;

  selectedTableId?: string | null;

  onTableSelect?: (
    table: FloorTable
  ) => void;

  onFallback?: () => void;

  showLabels?: boolean;

  showChairs?: boolean;

  showAIIndicators?: boolean;

  showShadows?: boolean;

  className?: string;
}


// Scene configuration.

const WORLD_SIZE = 20;

const EMPTY_ZONES: RestaurantZone[] = [];

const TABLE_STATES: TState[] = [
  "FREE",
  "READY",
  "OCCUPIED",
  "EATING",
  "SERVICE_DUE",
  "NEEDS_CLEARING",
];


// Convert original backend layout dimensions
// into proportional Three.js world dimensions.

export function getSceneDimensions(
  width: number,
  height: number
): SceneDimensions {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error(
      "Invalid restaurant layout dimensions."
    );
  }

  const scale =
    WORLD_SIZE / Math.max(width, height);

  return {
    width: width * scale,

    depth: height * scale,

    scale,
  };
}


// Shared coordinate conversion.
//
// Backend X becomes Three.js X.
// Backend Y becomes Three.js Z.

export function toWorldPosition(
  x: number,
  y: number,
  dimensions: SceneDimensions
): Vector3 {
  return [
    x * dimensions.scale -
      dimensions.width / 2,

    0,

    y * dimensions.scale -
      dimensions.depth / 2,
  ];
}


// Validate the original layout coordinates.

function isValidPoint(
  point: LayoutPoint,
  width: number,
  height: number
): boolean {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&

    point.x >= 0 &&
    point.y >= 0 &&

    point.x <= width &&
    point.y <= height
  );
}


// Browser WebGL capability check.

function supportsWebGL(): boolean {
  try {
    const canvas =
      document.createElement("canvas");

    const context =
      canvas.getContext("webgl2");

    if (!context) {
      return false;
    }

    context
      .getExtension("WEBGL_lose_context")
      ?.loseContext();

    return true;
  } catch {
    return false;
  }
}


// Scene error boundary.
// A rendering failure must not crash the dashboard.

interface SceneErrorBoundaryProps {
  children: ReactNode;

  onError: () => void;
}

interface SceneErrorBoundaryState {
  failed: boolean;
}

class SceneErrorBoundary extends Component<
  SceneErrorBoundaryProps,
  SceneErrorBoundaryState
> {
  state: SceneErrorBoundaryState = {
    failed: false,
  };

  static getDerivedStateFromError():
    SceneErrorBoundaryState {
    return {
      failed: true,
    };
  }

  componentDidCatch(
    error: Error,
    info: ErrorInfo
  ) {
    console.error(
      "TableSense 3D rendering error:",
      error,
      info
    );

    this.props.onError();
  }

  render() {
    if (this.state.failed) {
      return null;
    }

    return this.props.children;
  }
}


// Camera management.

interface SceneCameraProps {
  dimensions: SceneDimensions;

  view: CameraView;

  resetKey: number;
}

function SceneCamera({
  dimensions,
  view,
  resetKey,
}: SceneCameraProps) {
  const controls =
    useRef<OrbitControlsImpl | null>(
      null
    );

  const {
    camera,
    invalidate,
  } = useThree();

  const sceneSize = Math.max(
    dimensions.width,
    dimensions.depth
  );


  useEffect(() => {
    const target =
      new ThreeVector3(0, 0, 0);

    switch (view) {
      case "top":
        camera.position.set(
          0,
          sceneSize * 1.5,
          0.01
        );
        break;

      case "front":
        camera.position.set(
          0,
          sceneSize * 0.55,
          sceneSize * 1.35
        );
        break;

      default:
        camera.position.set(
          sceneSize * 0.85,
          sceneSize * 0.9,
          sceneSize * 1.05
        );
        break;
    }

    camera.up.set(0, 1, 0);

    camera.lookAt(target);

    camera.zoom = 1;

    camera.updateProjectionMatrix();

    if (controls.current) {
      controls.current.target.copy(
        target
      );

      controls.current.update();
    }

    invalidate();
  }, [
    camera,
    dimensions.width,
    dimensions.depth,
    sceneSize,
    view,
    resetKey,
    invalidate,
  ]);


  return (
    <OrbitControls
      ref={controls}

      makeDefault

      enableDamping

      dampingFactor={0.08}

      enableRotate={view !== "top"}

      enablePan

      enableZoom

      minDistance={3}

      maxDistance={sceneSize * 3}

      minZoom={0.5}

      maxZoom={3}

      minPolarAngle={0}

      maxPolarAngle={Math.PI / 2 - 0.05}

      rotateSpeed={0.65}

      zoomSpeed={0.85}

      panSpeed={0.8}
    />
  );
}


// Restaurant lighting.
// Lighting has no relationship with AI detection.

interface SceneLightingProps {
  shadows: boolean;
}

const SceneLighting = memo(
  function SceneLighting({
    shadows,
  }: SceneLightingProps) {
    return (
      <>
        <ambientLight
          intensity={0.65}
        />

        <hemisphereLight
          args={[
            "#fff7e9",
            "#8c8277",
            1.1,
          ]}
        />

        <directionalLight
          position={[8, 16, 10]}

          intensity={2}

          color="#fff3e0"

          castShadow={shadows}

          shadow-mapSize-width={1024}

          shadow-mapSize-height={1024}

          shadow-camera-left={-16}

          shadow-camera-right={16}

          shadow-camera-top={16}

          shadow-camera-bottom={-16}

          shadow-normalBias={0.035}

          shadow-bias={-0.0001}
        />

        <directionalLight
          position={[-8, 7, -6]}

          intensity={0.65}

          color="#e2e8f0"
        />
      </>
    );
  }
);


// Render the actual backend entrance position.
//
// This marker represents the layout door coordinate.
// It does not invent a physical doorway or camera zone.

interface EntranceMarkerProps {
  entrance: LayoutPoint;

  dimensions: SceneDimensions;
}

const EntranceMarker = memo(
  function EntranceMarker({
    entrance,
    dimensions,
  }: EntranceMarkerProps) {
    const position =
      toWorldPosition(
        entrance.x,
        entrance.y,
        dimensions
      );

    return (
      <group
        position={position}
        name="restaurant-entrance"
      >
        <mesh
          position={[0, 0.025, 0]}

          rotation={[
            -Math.PI / 2,
            0,
            0,
          ]}
        >
          <ringGeometry
            args={[
              0.32,
              0.43,
              32,
            ]}
          />

          <meshBasicMaterial
            color="#f36b36"
          />
        </mesh>

        <mesh
          position={[0, 0.03, 0]}

          rotation={[
            -Math.PI / 2,
            0,
            0,
          ]}
        >
          <circleGeometry
            args={[0.3, 32]}
          />

          <meshBasicMaterial
            color="#f36b36"

            transparent

            opacity={0.2}

            depthWrite={false}
          />
        </mesh>

        <mesh
          position={[0, 0.18, 0]}
        >
          <cylinderGeometry
            args={[
              0.035,
              0.035,
              0.3,
              8,
            ]}
          />

          <meshStandardMaterial
            color="#f36b36"
          />
        </mesh>

        <mesh
          position={[0, 0.36, 0]}
        >
          <sphereGeometry
            args={[
              0.08,
              12,
              8,
            ]}
          />

          <meshBasicMaterial
            color="#f36b36"
          />
        </mesh>
      </group>
    );
  }
);


// Complete restaurant table assembly.
//
// Table3D handles the table itself.
// TableChairs handles seating.
// TableLabel handles the floating information.
//
// Each is rendered only once.

interface SceneTableProps {
  table: FloorTable;

  dimensions: SceneDimensions;

  selected: boolean;

  connected: boolean;

  showLabels: boolean;

  showChairs: boolean;

  showAIIndicators: boolean;

  shadows: boolean;

  onSelect?: (
    table: FloorTable
  ) => void;
}

const SceneTable = memo(
  function SceneTable({
    table,
    dimensions,
    selected,
    connected,
    showLabels,
    showChairs,
    showAIIndicators,
    shadows,
    onSelect,
  }: SceneTableProps) {
    const position = useMemo(() => {
      return toWorldPosition(
        table.x,
        table.y,
        dimensions
      );
    }, [
      table.x,
      table.y,
      dimensions,
    ]);

    const tableDimensions = useMemo(() => {
      return getTableDimensions(
        table,
        dimensions
      );
    }, [
      table,
      dimensions,
    ]);

    const rotation =
      -(
        (table.rotation ?? 0) *
        Math.PI
      ) / 180;


    return (
      <group
        name={`restaurant-table-${table.id}`}
      >

        {/* Table3D already applies world positioning.
            Do not position this parent group again. */}

        <Table3D
          table={table}

          dimensions={dimensions}

          selected={selected}

          connected={connected}

          showLabels={false}

          showAIIndicators={false}

          showStatusRing

          showTableware={false}

          shadows={shadows}

          woodFinish="walnut"

          onSelect={onSelect}
        />


        {/* Chairs and labels use the same
            world coordinates as Table3D. */}

        <group
          position={position}

          rotation={[0, rotation, 0]}
        >
          {showChairs && (
            <TableChairs
              table={table}

              dimensions={tableDimensions}

              style="modern"

              woodFinish="walnut"

              upholsteryColor="#d8c6ad"

              shadows={shadows}
            />
          )}

          {showLabels && (
            <TableLabel
              table={table}

              position={[
                0,
                tableDimensions.height + 0.45,
                0,
              ]}

              mode="auto"

              selected={selected}

              connected={connected}

              showGuests

              showCapacity

              showWaiter

              showDishes

              showDuration

              showConfidence={
                showAIIndicators
              }

              onSelect={
                onSelect
                  ? () => onSelect(table)
                  : undefined
              }
            />
          )}
        </group>

      </group>
    );
  }
);


// Three.js canvas content.

interface RestaurantWorldProps {
  tables: FloorTable[];

  zones: RestaurantZone[];

  dimensions: SceneDimensions;

  entrance?: LayoutPoint | null;

  cameraView: CameraView;

  resetKey: number;

  selectedTableId?: string | null;

  connected: boolean;

  showLabels: boolean;

  showChairs: boolean;

  showAIIndicators: boolean;

  shadows: boolean;

  onTableSelect?: (
    table: FloorTable
  ) => void;
}

function RestaurantWorld({
  tables,
  zones,
  dimensions,
  entrance,
  cameraView,
  resetKey,
  selectedTableId,
  connected,
  showLabels,
  showChairs,
  showAIIndicators,
  shadows,
  onTableSelect,
}: RestaurantWorldProps) {
  return (
    <>
      <color
        attach="background"
        args={["#eae7e1"]}
      />

      <SceneLighting
        shadows={shadows}
      />

      <SceneCamera
        dimensions={dimensions}

        view={cameraView}

        resetKey={resetKey}
      />


      {/* Procedural restaurant environment.
          No external model is required. */}

      <RestaurantModel
        dimensions={dimensions}

        zones={zones}

        floorMaterial="oak"

        showWalls

        showWindows

        showEntrance={false}

        showReception={false}

        showPlants

        showZones={zones.length > 0}

        shadows={shadows}
      />


      {/* Actual backend entrance marker. */}

      {entrance && (
        <EntranceMarker
          entrance={entrance}

          dimensions={dimensions}
        />
      )}


      {/* Real backend table records. */}

      {tables.map((table) => (
        <SceneTable
          key={table.id}

          table={table}

          dimensions={dimensions}

          selected={
            selectedTableId === table.id
          }

          connected={connected}

          showLabels={showLabels}

          showChairs={showChairs}

          showAIIndicators={
            showAIIndicators
          }

          shadows={shadows}

          onSelect={onTableSelect}
        />
      ))}


      {/* Static ambient contact shadows.
          Disable on low-performance devices. */}

      {shadows && (
        <ContactShadows
          position={[0, 0.015, 0]}

          opacity={0.25}

          scale={
            Math.max(
              dimensions.width,
              dimensions.depth
            ) + 4
          }

          blur={2.5}

          far={4}

          resolution={512}

          frames={1}
        />
      )}
    </>
  );
}


// Camera control button.

interface CameraButtonProps {
  active?: boolean;

  children: ReactNode;

  onClick: () => void;
}

function CameraButton({
  active = false,
  children,
  onClick,
}: CameraButtonProps) {
  return (
    <button
      type="button"

      aria-pressed={active}

      onClick={onClick}

      className={`
        cursor-pointer whitespace-nowrap
        rounded-lg border-0 px-3 py-2
        text-xs font-medium
        transition-colors

        ${
          active
            ? "bg-neutral-900 text-white"
            : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
        }
      `}
    >
      {children}
    </button>
  );
}


// Scene display toggle.

interface SceneToggleProps {
  label: string;

  checked: boolean;

  onChange: (
    checked: boolean
  ) => void;
}

function SceneToggle({
  label,
  checked,
  onChange,
}: SceneToggleProps) {
  return (
    <label
      className="
        inline-flex cursor-pointer
        items-center gap-2
        text-xs font-medium
        text-neutral-600
      "
    >
      <input
        type="checkbox"

        checked={checked}

        onChange={(event) => {
          onChange(
            event.target.checked
          );
        }}

        className="
          h-4 w-4 cursor-pointer
          accent-orange-500
        "
      />

      {label}
    </label>
  );
}


// Main restaurant scene.

export function RestaurantScene({
  tables,

  zones = EMPTY_ZONES,

  width,

  height,

  entrance = null,

  loading = false,

  connected = false,

  selectedTableId = null,

  onTableSelect,

  onFallback,

  showLabels = true,

  showChairs = true,

  showAIIndicators = false,

  showShadows = true,

  className = "",
}: RestaurantSceneProps) {
  const [cameraView, setCameraView] =
    useState<CameraView>(
      "perspective"
    );

  const [resetKey, setResetKey] =
    useState(0);

  const [sceneKey, setSceneKey] =
    useState(0);

  const [webGLSupported, setWebGLSupported] =
    useState<boolean | null>(null);

  const [renderError, setRenderError] =
    useState(false);

  const [labelsVisible, setLabelsVisible] =
    useState(showLabels);

  const [chairsVisible, setChairsVisible] =
    useState(showChairs);

  const [confidenceVisible, setConfidenceVisible] =
    useState(showAIIndicators);

  const [shadowsEnabled, setShadowsEnabled] =
    useState(showShadows);


  // Check WebGL only after mounting.

  useEffect(() => {
    setWebGLSupported(
      supportsWebGL()
    );
  }, []);


  // Synchronize externally controlled preferences.

  useEffect(() => {
    setLabelsVisible(showLabels);
  }, [showLabels]);

  useEffect(() => {
    setChairsVisible(showChairs);
  }, [showChairs]);

  useEffect(() => {
    setConfidenceVisible(
      showAIIndicators
    );
  }, [showAIIndicators]);

  useEffect(() => {
    setShadowsEnabled(showShadows);
  }, [showShadows]);


  // Do not invent restaurant dimensions when
  // the original backend layout is unavailable.

  const dimensions = useMemo(() => {
    if (
      typeof width !== "number" ||
      typeof height !== "number" ||

      !Number.isFinite(width) ||
      !Number.isFinite(height) ||

      width <= 0 ||
      height <= 0
    ) {
      return null;
    }

    return getSceneDimensions(
      width,
      height
    );
  }, [
    width,
    height,
  ]);


  // Reject invalid or duplicate table positions.

  const validTables = useMemo(() => {
    if (
      width === undefined ||
      height === undefined ||
      !dimensions
    ) {
      return [];
    }

    const counts =
      new Map<string, number>();

    for (const table of tables) {
      counts.set(
        table.id,
        (counts.get(table.id) ?? 0) + 1
      );
    }

    return tables.filter((table) => {
      return (
        counts.get(table.id) === 1 &&

        isValidPoint(
          table,
          width,
          height
        )
      );
    });
  }, [
    tables,
    width,
    height,
    dimensions,
  ]);


  const validEntrance = useMemo(() => {
    if (
      !entrance ||
      width === undefined ||
      height === undefined ||
      !dimensions
    ) {
      return null;
    }

    return isValidPoint(
      entrance,
      width,
      height
    )
      ? entrance
      : null;
  }, [
    entrance,
    width,
    height,
    dimensions,
  ]);


  const excludedTables =
    tables.length -
    validTables.length;


  function resetCamera() {
    setCameraView("perspective");

    setResetKey(
      (previous) => previous + 1
    );
  }


  function retryScene() {
    setRenderError(false);

    setWebGLSupported(
      supportsWebGL()
    );

    setSceneKey(
      (previous) => previous + 1
    );
  }


  return (
    <section
      className={`
        overflow-hidden rounded-panel
        border border-solid
        border-neutral-200 bg-white
        shadow-card
        ${className}
      `}
    >

      {/* Scene header */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4
          border-0 border-b border-solid
          border-neutral-200 p-4
        "
      >
        <div>
          <h2
            className="
              m-0 text-lg font-semibold
              text-heading
            "
          >
            3D Restaurant
          </h2>

          <p
            className="
              mb-0 mt-1 text-xs
              text-neutral-500
            "
          >
            Interactive restaurant visualization
          </p>
        </div>

        <div
          className={`
            inline-flex items-center gap-2
            rounded-full px-3 py-1.5
            text-xs font-medium

            ${
              connected
                ? "bg-green-50 text-green-700"
                : "bg-amber-50 text-amber-700"
            }
          `}
        >
          <span
            className={`
              h-2 w-2 rounded-full

              ${
                connected
                  ? "bg-green-500"
                  : "bg-amber-500"
              }
            `}
          />

          {
            connected
              ? "Live connected"
              : "Live unavailable"
          }
        </div>
      </div>


      {/* Camera toolbar */}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-3
          border-0 border-b border-solid
          border-neutral-200 px-4 py-3
        "
      >
        <div
          className="
            flex flex-wrap gap-1.5
          "
        >
          <CameraButton
            active={
              cameraView === "perspective"
            }

            onClick={() => {
              setCameraView("perspective");
            }}
          >
            Perspective
          </CameraButton>

          <CameraButton
            active={
              cameraView === "top"
            }

            onClick={() => {
              setCameraView("top");
            }}
          >
            Top view
          </CameraButton>

          <CameraButton
            active={
              cameraView === "front"
            }

            onClick={() => {
              setCameraView("front");
            }}
          >
            Front view
          </CameraButton>

          <CameraButton
            onClick={resetCamera}
          >
            Reset camera
          </CameraButton>
        </div>

        {onFallback && (
          <button
            type="button"

            onClick={onFallback}

            className="
              cursor-pointer rounded-lg
              border border-solid
              border-neutral-200
              bg-white px-3 py-2
              text-xs font-medium
              text-neutral-700
              hover:bg-neutral-50
            "
          >
            Switch to 2D
          </button>
        )}
      </div>


      {/* Mapping diagnostics */}

      {excludedTables > 0 && (
        <div
          role="alert"

          className="
            bg-amber-50 px-4 py-3
            text-xs text-amber-800
          "
        >
          {excludedTables} table records
          could not be rendered because
          their coordinates or IDs are invalid.
        </div>
      )}


      {/* Three.js viewport */}

      <div
        className="
          relative h-[440px]
          w-full overflow-hidden
          bg-[#eae7e1]
          sm:h-[520px]
          xl:h-[620px]
        "
      >
        {loading ||
        webGLSupported === null ? (
          <SceneLoader
            mode="initializing"

            title="Preparing restaurant scene"

            description="
              Loading the original
              restaurant layout.
            "

            showProgress={false}
          />
        ) : !dimensions ? (
          <SceneLoader
            mode="error"

            title="Layout unavailable"

            description="
              Valid backend layout dimensions
              are required to render the scene.
            "

            onFallback={onFallback}
          />
        ) : !webGLSupported ? (
          <SceneLoader
            mode="unsupported"

            title="3D rendering unavailable"

            description="
              WebGL 2 is not available
              in this browser.
            "

            onRetry={retryScene}

            onFallback={onFallback}
          />
        ) : renderError ? (
          <SceneLoader
            mode="error"

            title="Unable to render restaurant"

            description="
              Retry the scene or continue
              using the 2D floor plan.
            "

            onRetry={retryScene}

            onFallback={onFallback}
          />
        ) : (
          <SceneErrorBoundary
            key={sceneKey}

            onError={() => {
              setRenderError(true);
            }}
          >
            <Canvas
              shadows={shadowsEnabled}

              frameloop="demand"

              dpr={[1, 1.5]}

              camera={{
                position: [17, 18, 21],

                fov: 45,

                near: 0.1,

                far: 150,
              }}

              gl={{
                antialias: true,

                alpha: false,

                powerPreference:
                  "high-performance",
              }}

              style={{
                width: "100%",

                height: "100%",

                touchAction: "none",
              }}
            >
              <Suspense fallback={null}>
                <RestaurantWorld
                  tables={validTables}

                  zones={zones}

                  dimensions={dimensions}

                  entrance={validEntrance}

                  cameraView={cameraView}

                  resetKey={resetKey}

                  selectedTableId={
                    selectedTableId
                  }

                  connected={connected}

                  showLabels={
                    labelsVisible
                  }

                  showChairs={
                    chairsVisible
                  }

                  showAIIndicators={
                    confidenceVisible
                  }

                  shadows={
                    shadowsEnabled
                  }

                  onTableSelect={
                    onTableSelect
                  }
                />
              </Suspense>
            </Canvas>
          </SceneErrorBoundary>
        )}


        {/* Scene information overlay */}

        {dimensions &&
          !renderError &&
          webGLSupported &&
          !loading && (
            <div
              className="
                pointer-events-none
                absolute bottom-4 left-4
                z-[130] rounded-xl
                bg-white/90 px-3 py-2
                text-xs text-neutral-600
                shadow-sm backdrop-blur-sm
              "
            >
              <div className="font-semibold">
                {validTables.length} tables rendered
              </div>

              <div className="mt-1">
                {
                  validEntrance
                    ? "Entrance mapped"
                    : "Entrance unavailable"
                }
              </div>
            </div>
          )}
      </div>


      {/* Scene display preferences */}

      <div
        className="
          flex flex-wrap items-center
          gap-x-5 gap-y-3
          border-0 border-t border-solid
          border-neutral-200 px-4 py-3
        "
      >
        <SceneToggle
          label="Table labels"

          checked={labelsVisible}

          onChange={setLabelsVisible}
        />

        <SceneToggle
          label="Chairs"

          checked={chairsVisible}

          onChange={setChairsVisible}
        />

        <SceneToggle
          label="Shadows"

          checked={shadowsEnabled}

          onChange={setShadowsEnabled}
        />

        <SceneToggle
          label="Event confidence"

          checked={confidenceVisible}

          onChange={setConfidenceVisible}
        />
      </div>


      {/* Original table state legend */}

      <div
        className="
          flex flex-wrap gap-x-4 gap-y-2
          border-0 border-t border-solid
          border-neutral-200
          bg-neutral-50 px-4 py-3
        "
      >
        {TABLE_STATES.map((state) => (
          <div
            key={state}

            className="
              inline-flex items-center
              gap-1.5 text-xs
              text-neutral-600
            "
          >
            <span
              className="
                h-2.5 w-2.5
                rounded-full
              "

              style={{
                backgroundColor:
                  STATE_COLOR[state],
              }}
            />

            {STATE_LABEL[state]}
          </div>
        ))}

        {validEntrance && (
          <div
            className="
              inline-flex items-center
              gap-1.5 text-xs
              text-neutral-600
            "
          >
            <span
              className="
                h-2.5 w-2.5
                rounded-full border
                border-solid
                border-orange-500
              "
            />

            Entrance
          </div>
        )}
      </div>


      {/* Data interpretation note */}

      <div
        className="
          border-0 border-t border-solid
          border-neutral-200 px-4 py-3
          text-[11px] leading-relaxed
          text-neutral-500
        "
      >
        Table positions, capacities and operational
        states come from the backend. Furniture and
        interior geometry are illustrative.
        Reported event confidence is not measured
        model accuracy.
      </div>

    </section>
  );
}


export default RestaurantScene;