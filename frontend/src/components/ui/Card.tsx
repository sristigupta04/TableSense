import {
  forwardRef,
  type HTMLAttributes,
  type ReactNode,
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
  lg: "p-4 sm:p-6",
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
    const cardClasses = [
      "min-w-0 max-w-full rounded-card border border-solid",
      "text-heading",
      variantStyles[variant] ?? variantStyles.default,
      paddingStyles[padding] ?? paddingStyles.md,
      hoverable
        ? "transition-shadow duration-200 hover:shadow-panel motion-reduce:transition-none"
        : "",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <div
        {...props}
        ref={ref}
        className={cardClasses}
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
  const hasHeading =
    title != null ||
    description != null ||
    children != null;

  return (
    <div
      {...props}
      className={`mb-4 flex min-w-0 flex-wrap items-start justify-between gap-3 sm:mb-5 ${className}`}
    >
      {(hasHeading || icon != null) && (
        <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
          {icon != null && (
            <div
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 sm:h-11 sm:w-11"
            >
              {icon}
            </div>
          )}

          {hasHeading && (
            <div className="min-w-0 flex-1">
              {title != null && (
                <h2 className="m-0 break-words text-sm font-semibold leading-snug text-heading sm:text-base">
                  {title}
                </h2>
              )}

              {description != null && (
                <div className="mb-0 mt-1 break-words text-xs leading-relaxed text-muted sm:text-sm">
                  {description}
                </div>
              )}

              {children}
            </div>
          )}
        </div>
      )}

      {action != null && (
        <div className="flex min-w-0 max-w-full shrink-0 flex-wrap items-center gap-2">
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
      {...props}
      className={`w-full min-w-0 max-w-full ${className}`}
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
      {...props}
      className={`mt-4 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-solid border-neutral-200 pt-3 sm:mt-5 sm:pt-4 ${className}`}
    >
      {children}
    </div>
  );
}

Card.displayName = "Card";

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