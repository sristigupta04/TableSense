import type { ReactNode } from "react";

import Card from "../ui/Card";
import { StatCardSkeleton } from "../ui/Skeleton";

type StatCardVariant =
  | "brand"
  | "green"
  | "blue"
  | "purple"
  | "amber"
  | "red"
  | "neutral";

type TrendDirection = "up" | "down" | "stable";

interface StatTrend {
  value: string | number;
  direction: TrendDirection;
  positive?: boolean;
  label?: string;
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  description?: string;
  trend?: StatTrend;
  variant?: StatCardVariant;
  loading?: boolean;
  onClick?: () => void;
  className?: string;
}

const variantStyles: Record<StatCardVariant, string> = {
  brand: "bg-brand-50 text-brand-600",
  green: "bg-green-50 text-green-600",
  blue: "bg-blue-50 text-blue-600",
  purple: "bg-purple-50 text-purple-600",
  amber: "bg-amber-50 text-amber-600",
  red: "bg-red-50 text-red-600",
  neutral: "bg-neutral-100 text-neutral-600",
};

const numberFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 2,
});

function formatValue(value: string | number) {
  if (typeof value === "string") {
    return value.trim() ? value : "—";
  }

  return Number.isFinite(value)
    ? numberFormatter.format(value)
    : "—";
}

function StatCard({
  title,
  value,
  icon,
  description,
  trend,
  variant = "brand",
  loading = false,
  onClick,
  className = "",
}: StatCardProps) {
  if (loading) {
    return (
      <div
        role="status"
        aria-label={`Loading ${title}`}
        className={`h-full w-full min-w-0 ${className}`}
      >
        <StatCardSkeleton />
      </div>
    );
  }

  const formattedValue = formatValue(value);

  return (
    <Card
      padding="lg"
      hoverable={Boolean(onClick)}
      className={`relative h-full w-full min-w-0 ${
        onClick ? "cursor-pointer" : ""
      } ${className}`}
    >
      <div className="flex h-full min-w-0 flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-12 sm:w-12 ${
              variantStyles[variant] ?? variantStyles.brand
            }`}
          >
            {icon ?? <ActivityIcon />}
          </div>

          {trend && <TrendIndicator trend={trend} />}
        </div>

        <div className="mt-4 min-w-0 sm:mt-5">
          <p className="m-0 break-words text-xs font-medium leading-relaxed text-muted sm:text-sm">
            {title}
          </p>

          <p className="mb-0 mt-2 break-words text-2xl font-semibold leading-tight tracking-tight tabular-nums text-heading sm:text-3xl xl:text-4xl">
            {formattedValue}
          </p>
        </div>

        {(description || trend?.label) && (
          <div className="mt-auto pt-3 sm:pt-4">
            {description && (
              <p className="m-0 break-words text-xs leading-relaxed text-muted">
                {description}
              </p>
            )}

            {trend?.label && (
              <p className="mb-0 mt-1 break-words text-xs leading-relaxed text-muted">
                {trend.label}
              </p>
            )}
          </div>
        )}
      </div>

      {onClick && (
        <button
          type="button"
          aria-label={`View ${title} details`}
          onClick={onClick}
          className="absolute inset-0 z-10 cursor-pointer rounded-card border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500"
        />
      )}
    </Card>
  );
}

function TrendIndicator({ trend }: { trend: StatTrend }) {
  if (
    typeof trend.value === "number" &&
    !Number.isFinite(trend.value)
  ) {
    return null;
  }

  if (
    typeof trend.value === "string" &&
    !trend.value.trim()
  ) {
    return null;
  }

  const isStable = trend.direction === "stable";
  const isPositive = trend.positive ?? trend.direction === "up";

  const color = isStable
    ? "bg-neutral-100 text-neutral-600"
    : isPositive
      ? "bg-green-50 text-green-700"
      : "bg-red-50 text-red-700";

  const trendValue =
    typeof trend.value === "number"
      ? `${numberFormatter.format(Math.abs(trend.value))}%`
      : trend.value;

  const directionLabel = {
    up: "Increased",
    down: "Decreased",
    stable: "Unchanged",
  }[trend.direction];

  return (
    <span
      aria-label={`${directionLabel}: ${trendValue}`}
      className={`inline-flex max-w-full min-w-0 items-center gap-1 rounded-full px-2 py-1 text-xs font-medium tabular-nums sm:px-2.5 ${color}`}
    >
      <TrendIcon direction={trend.direction} />

      <span className="min-w-0 break-words">
        {trendValue}
      </span>
    </span>
  );
}

function TrendIcon({
  direction,
}: {
  direction: TrendDirection;
}) {
  const paths: Record<TrendDirection, string> = {
    up: "M3 17l6-6 4 4 8-8M15 7h6v6",
    down: "M3 7l6 6 4-4 8 8M15 17h6v-6",
    stable: "M5 12h14",
  };

  return (
    <svg
      className="h-3.5 w-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[direction]} />
    </svg>
  );
}

function ActivityIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0 sm:h-6 sm:w-6"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12h4l3-8 4 16 3-8h4" />
    </svg>
  );
}

export default StatCard;
export { StatCard, TrendIndicator };

export type {
  StatCardProps,
  StatCardVariant,
  StatTrend,
  TrendDirection,
};