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
  lg: "h-10 w-10 border-4",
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
  return (
    <div
      role="status"
      aria-live="polite"
      className={`
        items-center justify-center gap-3
        ${showLabel ? "flex-col" : ""}
        ${
          fullScreen
            ? "flex min-h-screen w-full bg-white"
            : centered
              ? "flex w-full py-6"
              : "inline-flex"
        }
        ${className}
      `}
      {...props}
    >
      <span
        aria-hidden="true"
        className={`
          inline-block shrink-0 rounded-full
          border-solid animate-spin
          motion-reduce:animate-none
          ${sizeStyles[size]}
          ${variantStyles[variant]}
        `}
      />

      <span
        className={
          showLabel
            ? `text-sm font-medium ${
                variant === "white" ? "text-white" : "text-muted"
              }`
            : "sr-only"
        }
      >
        {label}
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