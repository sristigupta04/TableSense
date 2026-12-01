import type {
  HTMLAttributes,
  ReactNode,
} from "react";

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
  sm: "gap-1 px-2 py-1 text-[10px]",
  md: "gap-1.5 px-2.5 py-1 text-xs",
  lg: "gap-2 px-3 py-1.5 text-sm",
};

const tableStatuses: Record<
  string,
  { label: string; variant: BadgeVariant }
> = {
  FREE: {
    label: "Available",
    variant: "success",
  },

  OCCUPIED: {
    label: "Occupied",
    variant: "brand",
  },

  EATING: {
    label: "Dining",
    variant: "purple",
  },

  NEEDS_CLEARING: {
    label: "Needs cleaning",
    variant: "warning",
  },

  READY: {
    label: "Ready",
    variant: "info",
  },

  SERVICE_DUE: {
    label: "Service due",
    variant: "danger",
  },
};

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
  return (
    <span
      className={`
        inline-flex w-fit shrink-0 items-center
        justify-center whitespace-nowrap
        rounded-full font-semibold leading-normal
        ${variantStyles[variant]}
        ${sizeStyles[size]}
        ${className}
      `}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="relative flex h-2 w-2 shrink-0"
        >
          {pulse && (
            <span
              className="
                absolute inline-flex h-full w-full
                animate-ping rounded-full
                bg-current opacity-40
                motion-reduce:animate-none
              "
            />
          )}

          <span
            className="
              relative inline-flex h-2 w-2
              rounded-full bg-current
            "
          />
        </span>
      )}

      {icon && (
        <span
          aria-hidden="true"
          className="inline-flex shrink-0 items-center"
        >
          {icon}
        </span>
      )}

      {children}
    </span>
  );
}

function TableStatusBadge({
  status,
  size = "md",
  dot = true,
  pulse,
  ...props
}: TableStatusBadgeProps) {
  const normalizedStatus = status
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  const tableStatus = Object.prototype.hasOwnProperty.call(
    tableStatuses,
    normalizedStatus
  )
    ? tableStatuses[normalizedStatus]
    : {
        label: "Unknown",
        variant: "default" as const,
      };

  return (
    <Badge
      {...props}
      variant={tableStatus.variant}
      size={size}
      dot={dot}
      pulse={pulse ?? normalizedStatus === "SERVICE_DUE"}
    >
      {tableStatus.label}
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