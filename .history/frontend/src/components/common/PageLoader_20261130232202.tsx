interface PageLoaderProps {
  message?: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  fullScreen?: boolean;
  className?: string;
}

const spinnerSizes = {
  sm: "h-6 w-6 border-2",
  md: "h-10 w-10 border-4",
  lg: "h-14 w-14 border-4",
};

function PageLoader({
  message = "Loading TableSense",
  description = "Please wait a moment...",
  size = "md",
  fullScreen = true,
  className = "",
}: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`
        flex w-full flex-col items-center
        justify-center gap-4 px-6 text-center
        ${fullScreen ? "min-h-screen bg-white" : "py-10"}
        ${className}
      `}
    >
      <div
        aria-hidden="true"
        className={`
          animate-spin rounded-full border-solid
          border-brand-100 border-t-brand-500
          motion-reduce:animate-none
          ${spinnerSizes[size]}
        `}
      />

      <div className="flex flex-col gap-2">
        <p className="m-0 text-sm font-semibold text-heading">
          {message}
        </p>

        {description && (
          <p className="m-0 text-xs leading-relaxed text-muted">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

export default PageLoader;
export { PageLoader };
export type { PageLoaderProps };