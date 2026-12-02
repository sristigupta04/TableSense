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

const cardClass =
  "w-full min-w-0 rounded-card border border-solid border-neutral-200 bg-white shadow-card";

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
      {...props}
      aria-hidden="true"
      className={`max-w-full shrink-0 bg-neutral-200 ${
        variantStyles[variant] ?? variantStyles.text
      } ${
        animated
          ? "animate-pulse motion-reduce:animate-none"
          : ""
      } ${className}`}
      style={{
        ...style,
        ...(width !== undefined ? { width } : {}),
        ...(height !== undefined ? { height } : {}),
      }}
    />
  );
}

function StatCardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className={`${cardClass} flex h-full flex-col p-4 sm:p-5`}
    >
      <span className="sr-only">
        Loading statistics...
      </span>

      <div className="flex min-w-0 items-start justify-between gap-3">
        <Skeleton
          variant="rectangle"
          width={44}
          height={44}
        />

        <Skeleton
          width={48}
          height={20}
          className="rounded-full"
        />
      </div>

      <Skeleton
        width="65%"
        height={14}
        className="mt-4"
      />

      <Skeleton
        width="45%"
        height={32}
        className="mt-3"
      />

      <div className="mt-auto pt-4">
        <Skeleton
          width="80%"
          height={12}
        />
      </div>
    </div>
  );
}

function TableCardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className={`${cardClass} flex h-full flex-col p-4 sm:p-5`}
    >
      <span className="sr-only">
        Loading table information...
      </span>

      <div className="flex min-w-0 items-center justify-between gap-3">
        <Skeleton
          variant="rectangle"
          width={44}
          height={44}
        />

        <Skeleton
          width={76}
          height={24}
          className="rounded-full"
        />
      </div>

      <Skeleton
        width="55%"
        height={18}
        className="mt-4"
      />

      <Skeleton
        width="40%"
        height={14}
        className="mt-2"
      />

      <div className="mt-5 grid grid-cols-2 gap-3">
        {Array.from({ length: 2 }, (_, index) => (
          <div
            key={index}
            className="min-w-0 rounded-lg bg-neutral-50 p-3"
          >
            <Skeleton
              width="65%"
              height={10}
            />

            <Skeleton
              width="45%"
              height={24}
              className="mt-2"
            />
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div
            key={index}
            className="flex min-w-0 items-center justify-between gap-3"
          >
            <Skeleton
              width="35%"
              height={12}
            />

            <Skeleton
              width="40%"
              height={12}
            />
          </div>
        ))}
      </div>

      <div className="mt-auto pt-5">
        <div className="flex min-w-0 flex-wrap gap-2">
          <Skeleton
            width="auto"
            height={40}
            className="min-w-[80px] flex-1 rounded-lg"
          />

          <Skeleton
            width="auto"
            height={40}
            className="min-w-[80px] flex-1 rounded-lg"
          />
        </div>
      </div>
    </div>
  );
}

function ChartSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className={`${cardClass} p-4 sm:p-5`}
    >
      <span className="sr-only">
        Loading chart...
      </span>

      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Skeleton
            width="65%"
            height={20}
          />

          <Skeleton
            width="85%"
            height={12}
            className="mt-2"
          />
        </div>

        <Skeleton
          width={80}
          height={32}
          className="rounded-lg"
        />
      </div>

      {/* Neutral loading surface without simulated chart values. */}
      <div className="relative mt-6 h-[180px] min-w-0 overflow-hidden rounded-lg border border-neutral-100 sm:h-[240px]">
        <div className="absolute inset-0 flex flex-col justify-between p-4">
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="w-full border-t border-neutral-100"
            />
          ))}
        </div>

        <div className="absolute inset-x-4 top-1/2 -translate-y-1/2">
          <Skeleton
            variant="rectangle"
            width="100%"
            height={64}
            className="opacity-60"
          />
        </div>
      </div>

      <div className="mt-4 flex min-w-0 items-center justify-between gap-2">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton
            key={index}
            width="auto"
            height={12}
            className="max-w-[36px] min-w-0 flex-1"
          />
        ))}
      </div>
    </div>
  );
}

function StaffCardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className={`${cardClass} flex flex-wrap items-center gap-3 p-4 sm:gap-4`}
    >
      <span className="sr-only">
        Loading staff information...
      </span>

      <Skeleton
        variant="circle"
        width={44}
        height={44}
      />

      <div className="min-w-0 flex-1">
        <Skeleton
          width="70%"
          height={16}
        />

        <Skeleton
          width="50%"
          height={12}
          className="mt-2"
        />
      </div>

      <Skeleton
        width={60}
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