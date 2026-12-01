import { forwardRef } from "react";
import type {
  HTMLAttributes,
  ReactNode,
} from "react";

type CardVariant = "default" | "outline" | "elevated" | "flat";
type CardPadding = "none" | "sm" | "md" | "lg";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: CardPadding;
  hoverable?: boolean;
}

interface CardHeaderProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
}

const variantStyles: Record<CardVariant, string> = {
  default: "border-neutral-200 bg-white shadow-card",
  outline: "border-neutral-200 bg-white",
  elevated: "border-transparent bg-white shadow-panel",
  flat: "border-transparent bg-surface",
};

const paddingStyles: Record<CardPadding, string> = {
  none: "p-0",
  sm: "p-3 sm:p-4",
  md: "p-4 sm:p-5",
  lg: "p-5 sm:p-6",
};

const Card = forwardRef<HTMLDivElement, CardProps>(
  function Card(
    {
      variant = "default",
      padding = "md",
      hoverable = false,
      className = "",
      children,
      ...props
    },
    ref
  ) {
    return (
      <div
        ref={ref}
        className={`
          min-w-0 rounded-card border border-solid
          text-heading transition-all duration-200
          motion-reduce:transition-none
          ${variantStyles[variant]}
          ${paddingStyles[padding]}
          ${
            hoverable
              ? "hover:-translate-y-0.5 hover:shadow-panel motion-reduce:hover:translate-y-0"
              : ""
          }
          ${className}
        `}
        {...props}
      >
        {children}
      </div>
    );
  }
);

function CardHeader({
  title,
  description,
  icon,
  action,
  children,
  className = "",
  ...props
}: CardHeaderProps) {
  return (
    <div
      className={`mb-5 flex items-start justify-between gap-3 ${className}`}
      {...props}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {icon && (
          <div
            className="
              flex h-11 w-11 shrink-0 items-center
              justify-center rounded-xl
              bg-brand-50 text-brand-600
            "
          >
            {icon}
          </div>
        )}

        <div className="min-w-0 flex-1">
          {title && (
            <h2 className="m-0 break-words text-base font-semibold text-heading">
              {title}
            </h2>
          )}

          {description && (
            <p className="mb-0 mt-1 text-xs leading-relaxed text-muted">
              {description}
            </p>
          )}

          {children}
        </div>
      </div>

      {action && (
        <div className="shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}

function CardContent({
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`min-w-0 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

function CardFooter({
  children,
  className = "",
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`
        mt-5 flex flex-wrap items-center
        justify-between gap-3
        border-0 border-t border-solid
        border-neutral-200 pt-4
        ${className}
      `}
      {...props}
    >
      {children}
    </div>
  );
}

export default Card;

export {
  Card,
  CardHeader,
  CardContent,
  CardFooter,
};

export type {
  CardProps,
  CardHeaderProps,
  CardVariant,
  CardPadding,
};