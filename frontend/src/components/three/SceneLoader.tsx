import { memo } from "react";
import { Html, useProgress } from "@react-three/drei";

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

const LOADER_MESSAGES: Record<
  SceneLoaderMode,
  {
    title: string;
    description: string;
  }
> = {
  initializing: {
    title: "Preparing restaurant",
    description: "Loading your restaurant layout.",
  },

  loading: {
    title: "Loading 3D view",
    description: "Preparing your restaurant visualization.",
  },

  error: {
    title: "Unable to display 3D view",
    description: "The restaurant view could not be loaded.",
  },

  unsupported: {
    title: "3D view unavailable",
    description:
      "Your browser or device does not currently support the 3D view.",
  },
};

export function normalizeSceneProgress(
  progress?: number
): number | null {
  if (
    typeof progress !== "number" ||
    !Number.isFinite(progress)
  ) {
    return null;
  }

  return Math.min(100, Math.max(0, progress));
}

export const SceneSpinner = memo(function SceneSpinner() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-12 w-12 shrink-0 items-center justify-center sm:h-14 sm:w-14"
    >
      <div className="absolute inset-0 rounded-full border-[3px] border-brand-100" />

      <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-brand-500 motion-reduce:animate-none" />

      <svg
        className="h-6 w-6 text-brand-500 sm:h-7 sm:w-7"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="M3 8v8l9 5 9-5V8" />
        <path d="M12 13v8" />
      </svg>
    </div>
  );
});

interface SceneErrorIconProps {
  unsupported?: boolean;
}

export const SceneErrorIcon = memo(function SceneErrorIcon({
  unsupported = false,
}: SceneErrorIconProps) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl sm:h-14 sm:w-14 ${
        unsupported
          ? "bg-amber-50 text-amber-600"
          : "bg-red-50 text-red-600"
      }`}
    >
      <svg
        className="h-6 w-6 sm:h-7 sm:w-7"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {unsupported ? (
          <>
            <rect
              x="3"
              y="3"
              width="18"
              height="14"
              rx="2"
            />

            <path d="M8 21h8M12 17v4" />
            <path d="M12 7v3M12 13h.01" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v6M12 17h.01" />
          </>
        )}
      </svg>
    </div>
  );
});

interface SceneProgressBarProps {
  progress?: number;
}

export const SceneProgressBar = memo(function SceneProgressBar({
  progress,
}: SceneProgressBarProps) {
  const value = normalizeSceneProgress(progress);

  return (
    <div className="w-full min-w-0 max-w-[280px]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted">
          Loading assets
        </span>

        <span className="font-medium tabular-nums text-brand-600">
          {value === null
            ? "Preparing..."
            : `${Math.round(value)}%`}
        </span>
      </div>

      <div
        role="progressbar"
        aria-label="3D scene loading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value ?? undefined}
        className="h-1.5 w-full overflow-hidden rounded-full bg-brand-100"
      >
        {value === null ? (
          <div
            aria-hidden="true"
            className="h-full w-1/3 animate-pulse rounded-full bg-brand-400 motion-reduce:animate-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="h-full rounded-full bg-brand-500 transition-[width] duration-300 motion-reduce:transition-none"
            style={{
              width: `${value}%`,
            }}
          />
        )}
      </div>
    </div>
  );
});

const recoveryButtonClass =
  "inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none sm:w-auto";

export const SceneLoader = memo(function SceneLoader({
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
    mode === "initializing" || mode === "loading";

  const isUnsupported = mode === "unsupported";

  const messages =
    LOADER_MESSAGES[mode] ?? LOADER_MESSAGES.loading;

  const displayTitle = title ?? messages.title;

  const displayDescription =
    description ?? messages.description;

  // Retry also works for unsupported-device states.
  const canRetry = !isLoading && Boolean(onRetry);
  const canFallback = Boolean(onFallback);

  return (
    <div
      className={`flex w-full min-w-0 flex-col overflow-y-auto overscroll-contain bg-neutral-50 px-4 py-5 sm:px-6 sm:py-8 ${
        fullScreen
          ? "fixed inset-0 z-50 h-screen h-[100dvh]"
          : "h-full min-h-0"
      } ${className}`}
    >
      <div className="m-auto flex w-full min-w-0 max-w-md shrink-0 flex-col items-center text-center">
        {isLoading ? (
          <SceneSpinner />
        ) : (
          <SceneErrorIcon unsupported={isUnsupported} />
        )}

        <div
          role={isLoading ? "status" : "alert"}
          aria-live={isLoading ? "polite" : "assertive"}
          className="mt-4 w-full min-w-0"
        >
          <h3 className="m-0 break-words text-base font-semibold leading-snug text-heading sm:text-lg">
            {displayTitle}
          </h3>

          {displayDescription && (
            <p className="mx-auto mb-0 mt-2 max-w-sm break-words text-xs leading-relaxed text-muted sm:text-sm">
              {displayDescription}
            </p>
          )}
        </div>

        {isLoading && showProgress && (
          <div className="mt-5 flex w-full min-w-0 justify-center">
            <SceneProgressBar progress={progress} />
          </div>
        )}

        {(canRetry || canFallback) && (
          <div className="mt-5 flex w-full flex-col items-stretch justify-center gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {canRetry && (
              <button
                type="button"
                onClick={onRetry}
                className={`${recoveryButtonClass} border-0 bg-brand-500 text-white hover:bg-brand-600`}
              >
                <RetryIcon />

                Try again
              </button>
            )}

            {canFallback && (
              <button
                type="button"
                onClick={onFallback}
                className={`${recoveryButtonClass} border border-neutral-200 bg-white text-heading hover:border-brand-200 hover:bg-brand-50`}
              >
                <FloorPlanIcon />

                Switch to 2D
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

// Use inside Canvas to display actual asset-loading progress.
export const SceneProgressLoader = memo(
  function SceneProgressLoader({
    title = "Loading 3D view",
    description = "Preparing your restaurant.",
    showProgress = true,
  }: SceneProgressLoaderProps) {
    const { active, progress, total } = useProgress();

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
          role="status"
          aria-live="polite"
          className="flex w-[240px] max-w-[calc(100vw-3rem)] min-w-0 flex-col items-center rounded-xl border border-neutral-200 bg-white p-4 text-center shadow-lg sm:w-[280px] sm:p-5"
        >
          <SceneSpinner />

          <h3 className="mb-0 mt-4 break-words text-sm font-semibold leading-snug text-heading">
            {title}
          </h3>

          {description && (
            <p className="mb-0 mt-2 break-words text-xs leading-relaxed text-muted">
              {description}
            </p>
          )}

          {showProgress && (
            <div className="mt-4 flex w-full min-w-0 justify-center">
              <SceneProgressBar
                progress={actualProgress ?? undefined}
              />
            </div>
          )}
        </div>
      </Html>
    );
  }
);

function RetryIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

function FloorPlanIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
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

      <path d="M3 9h18M10 9v12M15 3v6" />
    </svg>
  );
}

export default SceneLoader;