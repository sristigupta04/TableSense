import { memo } from "react";
import { Html, useProgress } from "@react-three/drei";


// Loader types

export type SceneLoaderMode =
  | "initializing"
  | "loading"
  | "error"
  | "unsupported";

export interface SceneLoaderProps {
  mode?: SceneLoaderMode;

  title?: string;
  description?: string;

  progress?: number;

  fullScreen?: boolean;
  showProgress?: boolean;

  onRetry?: () => void;
  onFallback?: () => void;

  className?: string;
}

export interface SceneProgressLoaderProps {
  title?: string;
  description?: string;
  showProgress?: boolean;
}


// Default loader messages

const LOADER_MESSAGES: Record<
  SceneLoaderMode,
  {
    title: string;
    description: string;
  }
> = {
  initializing: {
    title: "Initializing 3D environment",
    description:
      "Preparing the restaurant visualization.",
  },

  loading: {
    title: "Loading restaurant scene",
    description:
      "Preparing restaurant geometry and visual assets.",
  },

  error: {
    title: "Unable to load 3D scene",
    description:
      "The restaurant visualization encountered an error. Try again or switch to the 2D floor plan.",
  },

  unsupported: {
    title: "3D visualization unavailable",
    description:
      "Your browser or device does not support the required WebGL features. You can continue using the 2D floor plan.",
  },
};


// Progress validation

export function normalizeSceneProgress(
  progress?: number
): number | null {
  if (
    typeof progress !== "number" ||
    !Number.isFinite(progress)
  ) {
    return null;
  }

  return Math.min(
    100,
    Math.max(0, progress)
  );
}


// Loading spinner

export const SceneSpinner = memo(
  function SceneSpinner() {
    return (
      <div
        className="relative flex h-16 w-16 items-center justify-center"
        aria-hidden="true"
      >

        <div className="absolute inset-0 rounded-full border-[3px] border-orange-100" />

        <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-orange-500 motion-reduce:animate-none" />

        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-orange-500"
        >
          <path d="m12 3 9 5-9 5-9-5 9-5Z" />
          <path d="m3 8 9 5 9-5" />
          <path d="M3 8v8l9 5 9-5V8" />
          <path d="M12 13v8" />
        </svg>

      </div>
    );
  }
);


// Error and unsupported-device icons

interface SceneErrorIconProps {
  unsupported?: boolean;
}

export const SceneErrorIcon = memo(
  function SceneErrorIcon({
    unsupported = false,
  }: SceneErrorIconProps) {
    return (
      <div
        className={[
          "flex h-16 w-16 items-center justify-center rounded-2xl",

          unsupported
            ? "bg-amber-50 text-amber-600"
            : "bg-red-50 text-red-500",
        ].join(" ")}
        aria-hidden="true"
      >

        {unsupported ? (
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect
              x="3"
              y="3"
              width="18"
              height="14"
              rx="2"
            />

            <path d="M8 21h8" />
            <path d="M12 17v4" />
            <path d="M12 7v3" />
            <path d="M12 13h.01" />
          </svg>
        ) : (
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />

            <path d="M12 9v4" />
            <path d="M12 17h.01" />
          </svg>
        )}

      </div>
    );
  }
);


// Progress bar

interface SceneProgressBarProps {
  progress?: number;
}

export const SceneProgressBar = memo(
  function SceneProgressBar({
    progress,
  }: SceneProgressBarProps) {
    const value =
      normalizeSceneProgress(progress);

    return (
      <div className="w-full max-w-[280px]">

        <div className="mb-2 flex items-center justify-between">

          <span className="text-xs font-medium text-gray-500">
            Loading assets
          </span>

          <span className="text-xs font-semibold text-orange-600">
            {value === null
              ? "Preparing..."
              : `${Math.round(value)}%`}
          </span>

        </div>

        <div
          className="h-2 overflow-hidden rounded-full bg-orange-100"
          role="progressbar"
          aria-label="3D scene loading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={
            value === null
              ? undefined
              : Math.round(value)
          }
        >

          {value === null ? (
            <div className="h-full w-1/3 animate-pulse rounded-full bg-orange-400 motion-reduce:animate-none" />
          ) : (
            <div
              className="h-full rounded-full bg-orange-500 transition-all duration-300 motion-reduce:transition-none"
              style={{
                width: `${value}%`,
              }}
            />
          )}

        </div>

      </div>
    );
  }
);


// Main scene loader.
// Can be rendered outside the Three.js Canvas.

export const SceneLoader = memo(
  function SceneLoader({
    mode = "loading",

    title,
    description,

    progress,

    fullScreen = false,
    showProgress = true,

    onRetry,
    onFallback,

    className = "",
  }: SceneLoaderProps) {
    const isLoading =
      mode === "loading" ||
      mode === "initializing";

    const isUnsupported =
      mode === "unsupported";

    const messages =
      LOADER_MESSAGES[mode];

    const displayTitle =
      title ?? messages.title;

    const displayDescription =
      description ?? messages.description;

    return (
      <div
        className={[
          "flex w-full flex-col items-center justify-center overflow-hidden bg-gray-50 px-6 py-10",

          fullScreen
            ? "fixed inset-0 z-50 min-h-screen"
            : "h-full min-h-[280px] rounded-2xl",

          className,
        ].join(" ")}
        role={
          isLoading
            ? "status"
            : "alert"
        }
        aria-live={
          isLoading
            ? "polite"
            : "assertive"
        }
        aria-busy={isLoading}
      >

        <div className="flex w-full max-w-md flex-col items-center text-center">

          {/* Loading or error illustration */}

          {isLoading ? (
            <SceneSpinner />
          ) : (
            <SceneErrorIcon
              unsupported={isUnsupported}
            />
          )}


          {/* Loader message */}

          <h3 className="mt-5 text-lg font-bold text-gray-900">
            {displayTitle}
          </h3>

          <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
            {displayDescription}
          </p>


          {/* Actual asset loading progress */}

          {isLoading && showProgress && (
            <div className="mt-6 flex w-full justify-center">

              <SceneProgressBar
                progress={progress}
              />

            </div>
          )}


          {/* Recovery actions */}

          {(onRetry || onFallback) && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">

              {!isLoading &&
                !isUnsupported &&
                onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                  >

                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
                      <path d="M20 4v7h-7" />
                    </svg>

                    Try again

                  </button>
                )}

              {onFallback && (
                <button
                  type="button"
                  onClick={onFallback}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:border-orange-300 hover:bg-orange-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500"
                >

                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect
                      x="3"
                      y="3"
                      width="18"
                      height="18"
                      rx="2"
                    />

                    <path d="M12 3v18" />
                    <path d="M3 12h18" />
                  </svg>

                  Switch to 2D

                </button>
              )}

            </div>
          )}


          {/* Clarify that rendering errors are separate
              from the backend monitoring system. */}

          {!isLoading && (
            <p className="mt-5 max-w-xs text-xs leading-relaxed text-gray-400">
              A 3D rendering issue does not necessarily mean the live monitoring system is offline.
            </p>
          )}

        </div>

      </div>
    );
  }
);


// Canvas-compatible Suspense loader.
// Uses real asset progress from Three.js.
// Render this component inside the Canvas.

export const SceneProgressLoader = memo(
  function SceneProgressLoader({
    title = "Loading 3D restaurant",
    description = "Preparing visual assets.",
    showProgress = true,
  }: SceneProgressLoaderProps) {
    const {
      active,
      progress,
      total,
    } = useProgress();

    const actualProgress =
      active && total > 0
        ? normalizeSceneProgress(progress)
        : null;

    return (
      <Html
        center
        zIndexRange={[100, 0]}
        style={{
          pointerEvents: "none",
          userSelect: "none",
        }}
      >

        <div
          className="flex w-[260px] flex-col items-center rounded-2xl border border-gray-100 bg-white p-6 text-center shadow-xl"
          role="status"
          aria-live="polite"
          aria-busy="true"
        >

          <SceneSpinner />

          <h3 className="mt-4 text-sm font-bold text-gray-900">
            {title}
          </h3>

          <p className="mt-1.5 text-xs leading-relaxed text-gray-500">
            {description}
          </p>

          {showProgress && (
            <div className="mt-5 w-full">

              <SceneProgressBar
                progress={
                  actualProgress ??
                  undefined
                }
              />

            </div>
          )}

        </div>

      </Html>
    );
  }
);

export default SceneLoader;