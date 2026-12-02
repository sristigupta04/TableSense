import type { HTMLAttributes } from "react";

type SpinnerSize = "xs" | "sm" | "md" | "lg" | "xl";

type SpinnerVariant =
  | "brand"
  | "white"
  | "neutral"
  | "success"
  | "danger";

interface SpinnerProps extends HTMLAttributes<HTMLDivElement> {
  size?: SpinnerSize;
  variant?: SpinnerVariant;
  label?: string;
  showLabel?: boolean;
  centered?: boolean;
  fullScreen?: boolean;
}

const sizeStyles: Record<SpinnerSize, string> = {
  xs: "h-3 w-3 border-2",
  sm: "h-4 w-4 border-2",
  md: "h-6 w-6 border-[3px]",
  lg: "h-10 w-10 border-[3px]",
  xl: "h-14 w-14 border-4",
};

const variantStyles: Record<SpinnerVariant, string> = {
  brand: "border-brand-100 border-t-brand-500",
  white: "border-white/30 border-t-white",
  neutral: "border-neutral-200 border-t-neutral-600",
  success: "border-green-100 border-t-green-600",
  danger: "border-red-100 border-t-red-600",
};

function Spinner({
  size = "md",
  variant = "brand",
  label = "Loading...",
  showLabel = false,
  centered = false,
  fullScreen = false,
  className = "",
  ...props
}: SpinnerProps) {
  const displayLabel = label.trim() || "Loading...";

  const layoutClass = fullScreen
    ? "flex min-h-screen min-h-[100dvh] w-full px-4 py-8 bg-white"
    : centered
      ? "flex w-full px-4 py-6"
      : "inline-flex";

  const spinnerClass =
    sizeStyles[size] ?? sizeStyles.md;

  const colorClass =
    variantStyles[variant] ?? variantStyles.brand;

  return (
    <div
      role="status"
      aria-live="polite"
      {...props}
      className={`min-w-0 max-w-full items-center justify-center gap-3 ${
        showLabel ? "flex-col" : ""
      } ${layoutClass} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-block shrink-0 animate-spin rounded-full border-solid motion-reduce:animate-none ${spinnerClass} ${colorClass}`}
      />

      <span
        className={
          showLabel
            ? `max-w-full break-words text-center text-xs font-medium leading-relaxed sm:text-sm ${
                variant === "white"
                  ? "text-white"
                  : "text-muted"
              }`
            : "sr-only"
        }
      >
        {displayLabel}
      </span>
    </div>
  );
}

export default Spinner;

export { Spinner };

export type {
  SpinnerProps,
  SpinnerSize,
  SpinnerVariant,
};