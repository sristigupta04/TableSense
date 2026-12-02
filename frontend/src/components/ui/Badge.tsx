import type { HTMLAttributes, ReactNode } from "react";

import { STATE_COLOR, STATE_LABEL } from "../../types";
import type { TableState } from "../../types/table.types";

type BadgeVariant =
  | "default"
  | "brand"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "purple";

type BadgeSize = "sm" | "md" | "lg";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  pulse?: boolean;
  icon?: ReactNode;
}

interface TableStatusBadgeProps extends BadgeProps {
  status: string;
}

const variantStyles: Record<BadgeVariant, string> = {
  default: "bg-neutral-100 text-neutral-600",
  brand: "bg-brand-50 text-brand-700",
  success: "bg-green-50 text-green-700",
  warning: "bg-amber-50 text-amber-700",
  danger: "bg-red-50 text-red-700",
  info: "bg-blue-50 text-blue-700",
  purple: "bg-purple-50 text-purple-700",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "gap-1 px-2 py-0.5 text-[11px]",
  md: "gap-1.5 px-2.5 py-1 text-xs",
  lg: "gap-2 px-3 py-1.5 text-sm",
};

const tableStatusVariants: Record<TableState, BadgeVariant> = {
  FREE: "success",
  OCCUPIED: "brand",
  EATING: "purple",
  NEEDS_CLEARING: "warning",
  READY: "info",
  SERVICE_DUE: "danger",
};

function normalizeStatus(status: unknown): TableState | null {
  if (typeof status !== "string") {
    return null;
  }

  const normalized = status
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  return Object.prototype.hasOwnProperty.call(
    tableStatusVariants,
    normalized
  )
    ? (normalized as TableState)
    : null;
}

interface BadgeDotProps {
  pulse?: boolean;
  color?: string;
}

function BadgeDot({
  pulse = false,
  color,
}: BadgeDotProps) {
  return (
    <span
      aria-hidden="true"
      className="relative inline-flex h-2 w-2 shrink-0"
      style={{ color }}
    >
      {pulse && (
        <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-40 motion-reduce:animate-none" />
      )}

      <span className="relative h-full w-full rounded-full bg-current" />
    </span>
  );
}

function Badge({
  variant = "default",
  size = "md",
  dot = false,
  pulse = false,
  icon,
  children,
  className = "",
  ...props
}: BadgeProps) {
  const variantClass =
    variantStyles[variant] ?? variantStyles.default;

  const sizeClass =
    sizeStyles[size] ?? sizeStyles.md;

  return (
    <span
      className={`inline-flex w-fit max-w-full min-w-0 items-center justify-center rounded-full font-medium leading-snug ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {dot && <BadgeDot pulse={pulse} />}

      {icon != null && (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 items-center justify-center"
        >
          {icon}
        </span>
      )}

      <span className="min-w-0 break-words">
        {children}
      </span>
    </span>
  );
}

function TableStatusBadge({
  status,
  size = "md",
  dot = true,
  pulse = false,
  icon,
  ...props
}: TableStatusBadgeProps) {
  const normalized = normalizeStatus(status);

  const label = normalized
    ? STATE_LABEL[normalized] ?? "Unknown"
    : "Unknown";

  const color = normalized
    ? STATE_COLOR[normalized] ?? "#A3A3A3"
    : "#A3A3A3";

  const variant = normalized
    ? tableStatusVariants[normalized]
    : "default";

  return (
    <Badge
      {...props}
      variant={variant}
      size={size}
      dot={false}
      icon={
        dot || icon != null ? (
          <span className="inline-flex shrink-0 items-center gap-1.5">
            {dot && (
              <BadgeDot
                color={color}
                pulse={pulse}
              />
            )}

            {icon}
          </span>
        ) : undefined
      }
    >
      {label}
    </Badge>
  );
}

export default Badge;

export {
  Badge,
  TableStatusBadge,
};

export type {
  BadgeProps,
  BadgeVariant,
  BadgeSize,
  TableStatusBadgeProps,
};