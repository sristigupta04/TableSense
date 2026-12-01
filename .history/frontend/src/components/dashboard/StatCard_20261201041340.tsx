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
      <div className={className}>
        <StatCardSkeleton />
      </div>
    );
  }

  const formattedValue =
    typeof value === "number"
      ? Number.isFinite(value)
        ? new Intl.NumberFormat("en-IN", {
            maximumFractionDigits: 2,
          }).format(value)
        : "—"
      : value;

  return (
    <Card
      padding="lg"
      hoverable={Boolean(onClick)}
      className={`
        relative h-full overflow-hidden
        ${onClick ? "cursor-pointer" : ""}
        ${className}
      `}
    >
      {/* KPI header */}
      <div className="flex items-start justify-between gap-3">
        <div
          className={`
            flex h-12 w-12 shrink-0
            items-center justify-center rounded-xl
            ${variantStyles[variant]}
          `}
          aria-hidden="true"
        >
          {icon ?? <ActivityIcon />}
        </div>

        {trend && <TrendIndicator trend={trend} />}
      </div>

      {/* KPI title and value */}
      <div className="mt-5">
        <p
          className="
            m-0 text-sm font-medium
            leading-relaxed text-muted
          "
        >
          {title}
        </p>

        <p
          className="
            mb-0 mt-2 break-words
            text-3xl font-bold tracking-tight
            tabular-nums text-heading sm:text-4xl
          "
        >
          {formattedValue}
        </p>
      </div>

      {/* Supporting information */}
      {(description || trend?.label) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {description && (
            <span className="text-xs leading-relaxed text-muted">
              {description}
            </span>
          )}

          {description && trend?.label && (
            <span
              aria-hidden="true"
              className="h-1 w-1 rounded-full bg-neutral-300"
            />
          )}

          {trend?.label && (
            <span className="text-xs text-muted">
              {trend.label}
            </span>
          )}
        </div>
      )}

      {/* Make interactive cards keyboard accessible. */}
      {onClick && (
        <button
          type="button"
          aria-label={`View ${title} details`}
          onClick={onClick}
          className="
            absolute inset-0 z-10 w-full
            cursor-pointer rounded-card
            border-0 bg-transparent p-0
            focus-visible:outline
            focus-visible:outline-2
            focus-visible:-outline-offset-2
            focus-visible:outline-brand-500
          "
        />
      )}
    </Card>
  );
}

function TrendIndicator({ trend }: { trend: StatTrend }) {
  const isStable = trend.direction === "stable";

  const isPositive =
    trend.positive ?? trend.direction === "up";

  const color = isStable
    ? "bg-neutral-100 text-neutral-600"
    : isPositive
      ? "bg-green-50 text-green-700"
      : "bg-red-50 text-red-700";

  const trendValue =
    typeof trend.value === "number"
      ? `${Math.abs(trend.value)}%`
      : trend.value;

  const directionLabel = {
    up: "Increased",
    down: "Decreased",
    stable: "Unchanged",
  }[trend.direction];

  return (
    <span
      aria-label={`${directionLabel}: ${trendValue}`}
      className={`
        inline-flex shrink-0 items-center
        gap-1 rounded-full px-2.5 py-1
        text-xs font-semibold tabular-nums
        ${color}
      `}
    >
      <TrendIcon direction={trend.direction} />
      {trendValue}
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
      className="h-3.5 w-3.5"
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
      className="h-6 w-6"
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