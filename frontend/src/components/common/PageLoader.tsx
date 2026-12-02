interface PageLoaderProps {
  message?: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  fullScreen?: boolean;
  className?: string;
}

const spinnerSizes = {
  sm: "h-6 w-6 border-2",
  md: "h-8 w-8 border-[3px] sm:h-10 sm:w-10",
  lg: "h-12 w-12 border-4 sm:h-14 sm:w-14",
};

function PageLoader({
  message = "Loading...",
  description = "",
  size = "md",
  fullScreen = true,
  className = "",
}: PageLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={`flex w-full min-w-0 flex-col items-center justify-center gap-4 px-4 text-center sm:px-6 ${
        fullScreen
          ? "min-h-[100dvh] bg-white py-8"
          : "min-h-[120px] py-8 sm:py-10"
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className={`shrink-0 animate-spin rounded-full border-solid border-brand-100 border-t-brand-500 motion-reduce:animate-none ${spinnerSizes[size]}`}
      />

      <div className="flex w-full max-w-sm flex-col gap-1.5">
        <p className="m-0 break-words text-sm font-medium text-heading">
          {message}
        </p>

        {description && (
          <p className="m-0 break-words text-xs leading-relaxed text-muted sm:text-sm">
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