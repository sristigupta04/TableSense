import type { HTMLAttributes } from "react";

type SkeletonVariant =
  | "text"
  | "circle"
  | "rectangle"
  | "card";

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant;
  width?: string | number;
  height?: string | number;
  animated?: boolean;
}

const variantStyles: Record<SkeletonVariant, string> = {
  text: "h-4 w-full rounded-md",
  circle: "h-10 w-10 rounded-full",
  rectangle: "h-24 w-full rounded-xl",
  card: "h-40 w-full rounded-card",
};

function Skeleton({
  variant = "text",
  width,
  height,
  animated = true,
  className = "",
  style,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`
        shrink-0 bg-neutral-200
        ${variantStyles[variant]}
        ${
          animated
            ? "animate-pulse motion-reduce:animate-none"
            : ""
        }
        ${className}
      `}
      style={{
        ...style,
        ...(width !== undefined ? { width } : {}),
        ...(height !== undefined ? { height } : {}),
      }}
      {...props}
    />
  );
}

// Loading placeholder for dashboard statistics.
function StatCardSkeleton() {
  return (
    <div
      role="status"
      className="
        rounded-card border border-solid
        border-neutral-200 bg-white p-5 shadow-card
      "
    >
      <span className="sr-only">Loading statistics...</span>

      <div className="mb-5 flex items-center justify-between">
        <Skeleton variant="rectangle" width={44} height={44} />
        <Skeleton width={48} height={20} />
      </div>

      <Skeleton width="65%" height={14} />

      <Skeleton
        width="45%"
        height={32}
        className="mt-3"
      />

      <Skeleton
        width="80%"
        height={12}
        className="mt-4"
      />
    </div>
  );
}

// Loading placeholder for restaurant tables.
function TableCardSkeleton() {
  return (
    <div
      role="status"
      className="
        rounded-card border border-solid
        border-neutral-200 bg-white p-4 shadow-card
      "
    >
      <span className="sr-only">Loading table...</span>

      <div className="flex items-center justify-between">
        <Skeleton variant="rectangle" width={44} height={44} />
        <Skeleton width={70} height={24} className="rounded-full" />
      </div>

      <Skeleton
        width="55%"
        height={18}
        className="mt-5"
      />

      <Skeleton
        width="40%"
        height={14}
        className="mt-3"
      />

      <div className="mt-5 flex gap-2">
        <Skeleton height={36} className="min-w-0 flex-1" />
        <Skeleton height={36} className="min-w-0 flex-1" />
      </div>
    </div>
  );
}

// Loading placeholder for analytics and AI charts.
function ChartSkeleton() {
  const barHeights = [40, 65, 50, 85, 70, 95, 60, 80];

  return (
    <div
      role="status"
      className="
        rounded-card border border-solid
        border-neutral-200 bg-white p-5 shadow-card
      "
    >
      <span className="sr-only">Loading chart...</span>

      <div className="flex items-center justify-between gap-4">
        <div className="flex-1">
          <Skeleton width="55%" height={20} />
          <Skeleton
            width="75%"
            height={12}
            className="mt-2"
          />
        </div>

        <Skeleton width={80} height={32} />
      </div>

      <div className="mt-8 flex h-48 items-end gap-3">
        {barHeights.map((height, index) => (
          <Skeleton
            key={index}
            variant="rectangle"
            height={`${height}%`}
            className="min-w-0 flex-1 rounded-t-lg rounded-b-none"
          />
        ))}
      </div>

      <div className="mt-4 flex justify-between gap-3">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} width={36} height={12} />
        ))}
      </div>
    </div>
  );
}

// Loading placeholder for staff and waiter information.
function StaffCardSkeleton() {
  return (
    <div
      role="status"
      className="
        flex items-center gap-4 rounded-card
        border border-solid border-neutral-200
        bg-white p-4 shadow-card
      "
    >
      <span className="sr-only">Loading staff information...</span>

      <Skeleton
        variant="circle"
        width={48}
        height={48}
      />

      <div className="min-w-0 flex-1">
        <Skeleton width="65%" height={16} />

        <Skeleton
          width="45%"
          height={12}
          className="mt-2"
        />
      </div>

      <Skeleton
        width={64}
        height={24}
        className="rounded-full"
      />
    </div>
  );
}

export default Skeleton;

export {
  Skeleton,
  StatCardSkeleton,
  TableCardSkeleton,
  ChartSkeleton,
  StaffCardSkeleton,
};

export type {
  SkeletonProps,
  SkeletonVariant,
};