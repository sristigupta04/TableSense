import type { ReactNode } from "react";

import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Skeleton from "../ui/Skeleton";
import EmptyState from "../ui/EmptyState";

type ModelStatus =
  | "online"
  | "offline"
  | "training"
  | "degraded"
  | "unknown";

type InsightCategory =
  | "occupancy"
  | "staffing"
  | "dining"
  | "queue"
  | "service";

type InsightPriority = "low" | "medium" | "high";

interface AIModel {
  name: string;
  version?: string;
  status: ModelStatus;
  accuracy?: number;
  lastUpdated?: string;
}

interface AIInsight {
  id: string;
  category: InsightCategory;
  title: string;
  description: string;
  prediction?: string;
  recommendation?: string;
  confidence?: number;
  priority?: InsightPriority;
  timestamp?: string;
}

interface AIInsightsProps {
  insights: AIInsight[];
  model?: AIModel;
  loading?: boolean;
  refreshing?: boolean;
  maxItems?: number;
  onRefresh?: () => void;
  onViewAll?: () => void;
  className?: string;
}

const modelStatuses = {
  online: {
    label: "Model online",
    variant: "success",
  },

  offline: {
    label: "Model offline",
    variant: "danger",
  },

  training: {
    label: "Training",
    variant: "info",
  },

  degraded: {
    label: "Limited performance",
    variant: "warning",
  },

  unknown: {
    label: "Status unknown",
    variant: "default",
  },
} as const;

const categoryStyles: Record<
  InsightCategory,
  { label: string; color: string }
> = {
  occupancy: {
    label: "Occupancy prediction",
    color: "bg-brand-50 text-brand-600",
  },

  staffing: {
    label: "Staffing forecast",
    color: "bg-blue-50 text-blue-600",
  },

  dining: {
    label: "Dining analysis",
    color: "bg-purple-50 text-purple-600",
  },

  queue: {
    label: "Queue prediction",
    color: "bg-amber-50 text-amber-600",
  },

  service: {
    label: "Service optimization",
    color: "bg-green-50 text-green-600",
  },
};

const priorityOrder: Record<InsightPriority, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

// Model metrics use normalized values between 0 and 1.
function toPercentage(value?: number): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 1
  ) {
    return null;
  }

  return Math.round(value * 100);
}

function formatTimestamp(timestamp?: string) {
  if (!timestamp) return null;

  const date = new Date(timestamp);

  if (!Number.isFinite(date.getTime())) return null;

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getTimestamp(timestamp?: string) {
  if (!timestamp) return 0;

  const time = new Date(timestamp).getTime();

  return Number.isFinite(time) ? time : 0;
}

function AIInsights({
  insights,
  model,
  loading = false,
  refreshing = false,
  maxItems = 4,
  onRefresh,
  onViewAll,
  className = "",
}: AIInsightsProps) {
  const sortedInsights = [...insights].sort(
    (first, second) => {
      const priorityDifference =
        priorityOrder[second.priority ?? "low"] -
        priorityOrder[first.priority ?? "low"];

      return (
        priorityDifference ||
        getTimestamp(second.timestamp) -
          getTimestamp(first.timestamp)
      );
    }
  );

  const visibleInsights = sortedInsights.slice(
    0,
    Math.max(1, Math.floor(maxItems))
  );

  return (
    <Card
      padding="lg"
      className={`h-full min-w-0 ${className}`}
    >
      {/* AI dashboard header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className="
              flex h-12 w-12 shrink-0 items-center
              justify-center rounded-xl
              bg-purple-50 text-purple-600
            "
          >
            <InsightIcon name="sparkles" large />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 text-lg font-semibold text-heading">
                AI Insights
              </h2>

              <Badge variant="purple" size="sm">
                AI / ML
              </Badge>
            </div>

            <p className="mb-0 mt-1 text-sm text-muted">
              Intelligent predictions for restaurant operations
            </p>
          </div>
        </div>

        {onRefresh && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={refreshing}
            loadingText="Refreshing..."
            disabled={loading}
            onClick={onRefresh}
            leftIcon={<InsightIcon name="refresh" />}
          >
            Refresh
          </Button>
        )}
      </div>

      {loading ? (
        <AIInsightsSkeleton />
      ) : (
        <>
          {/* Machine learning model status */}
          {model && (
            <div className="mt-6">
              <ModelStatusCard model={model} />
            </div>
          )}

          {/* Prediction and recommendation cards */}
          <div className="mt-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="m-0 text-sm font-semibold text-heading">
                Latest insights
              </h3>

              <Badge variant="default" size="sm">
                {insights.length} insights
              </Badge>
            </div>

            {visibleInsights.length === 0 ? (
              <EmptyState
                variant={
                  model?.status === "offline"
                    ? "offline"
                    : "ai"
                }
                title={
                  model?.status === "offline"
                    ? "AI model unavailable"
                    : "No AI insights yet"
                }
                description={
                  model?.status === "offline"
                    ? "Predictions may be unavailable until the model reconnects."
                    : "Insights will appear when prediction data becomes available."
                }
                actionLabel={onRefresh ? "Refresh" : undefined}
                onAction={refreshing ? undefined : onRefresh}
                compact
              />
            ) : (
              <div className="space-y-4">
                {visibleInsights.map((insight) => (
                  <InsightCard
                    key={insight.id}
                    insight={insight}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Insights footer */}
          {insights.length > 0 && (
            <div
              className="
                mt-5 flex flex-wrap items-center
                justify-between gap-3
                border-0 border-t border-solid
                border-neutral-200 pt-4
              "
            >
              <span className="text-xs text-muted">
                Showing {visibleInsights.length} of{" "}
                {insights.length} insights
              </span>

              {onViewAll && (
                <button
                  type="button"
                  onClick={onViewAll}
                  className="
                    inline-flex cursor-pointer
                    items-center gap-1.5
                    border-0 bg-transparent p-0
                    text-sm font-semibold text-brand-600
                    transition-colors hover:text-brand-700
                    motion-reduce:transition-none
                  "
                >
                  View all insights
                  <InsightIcon name="arrow" />
                </button>
              )}
            </div>
          )}

          <p className="mb-0 mt-4 text-[11px] leading-relaxed text-muted">
            AI predictions are estimates intended to support
            restaurant management decisions.
          </p>
        </>
      )}
    </Card>
  );
}

function ModelStatusCard({ model }: { model: AIModel }) {
  const status =
    modelStatuses[model.status] ?? modelStatuses.unknown;

  const accuracy = toPercentage(model.accuracy);
  const lastUpdated = formatTimestamp(model.lastUpdated);

  return (
    <div
      className="
        rounded-xl border border-solid
        border-purple-100 bg-purple-50/40 p-4
      "
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="
              flex h-10 w-10 shrink-0 items-center
              justify-center rounded-xl
              bg-purple-100 text-purple-600
            "
          >
            <InsightIcon name="model" large />
          </div>

          <div className="min-w-0">
            <p className="m-0 break-words text-sm font-semibold text-heading">
              {model.name}
            </p>

            <p className="mb-0 mt-1 text-xs text-muted">
              {model.version
                ? `Version ${model.version}`
                : "Machine learning model"}
            </p>
          </div>
        </div>

        <Badge
          variant={status.variant}
          dot
          pulse={model.status === "training"}
        >
          {status.label}
        </Badge>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-white p-3">
          <p className="m-0 text-xs text-muted">
            Reported model accuracy
          </p>

          <p
            className="
              mb-0 mt-2 text-2xl font-bold
              tabular-nums text-purple-600
            "
          >
            {accuracy !== null ? `${accuracy}%` : "—"}
          </p>

          {accuracy !== null && (
            <ConfidenceBar
              value={accuracy}
              label="Model accuracy"
              color="bg-purple-500"
            />
          )}
        </div>

        <div className="rounded-lg bg-white p-3">
          <p className="m-0 text-xs text-muted">
            Last model update
          </p>

          <p className="mb-0 mt-2 text-sm font-semibold text-heading">
            {lastUpdated ?? "Not available"}
          </p>

          <p className="mb-0 mt-2 text-xs text-muted">
            Reported by the model service
          </p>
        </div>
      </div>
    </div>
  );
}

function InsightCard({ insight }: { insight: AIInsight }) {
  const category =
    categoryStyles[insight.category] ??
    categoryStyles.service;

  const confidence = toPercentage(insight.confidence);
  const timestamp = formatTimestamp(insight.timestamp);

  const confidenceColor =
    confidence === null
      ? "bg-neutral-400"
      : confidence >= 80
        ? "bg-green-500"
        : confidence >= 60
          ? "bg-amber-500"
          : "bg-red-500";

  const confidenceVariant =
    confidence === null
      ? "default"
      : confidence >= 80
        ? "success"
        : confidence >= 60
          ? "warning"
          : "danger";

  return (
    <article
      className="
        rounded-xl border border-solid
        border-neutral-200 bg-white p-4
        transition-colors hover:border-purple-200
        motion-reduce:transition-none
      "
    >
      {/* Insight category and priority */}
      <div className="flex items-start gap-3">
        <div
          className={`
            flex h-10 w-10 shrink-0 items-center
            justify-center rounded-xl
            ${category.color}
          `}
        >
          <InsightIcon
            name={insight.category}
            large
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted">
              {category.label}
            </span>

            {insight.priority === "high" && (
              <Badge variant="warning" size="sm" dot>
                High priority
              </Badge>
            )}
          </div>

          <h4
            className="
              mb-0 mt-1 break-words
              text-sm font-semibold text-heading
            "
          >
            {insight.title}
          </h4>

          <p
            className="
              mb-0 mt-2 break-words
              text-xs leading-relaxed text-muted
            "
          >
            {insight.description}
          </p>
        </div>
      </div>

      {/* Predicted result */}
      {insight.prediction && (
        <div className="mt-4 rounded-lg bg-neutral-50 p-3">
          <p className="m-0 text-xs font-medium text-muted">
            Predicted outcome
          </p>

          <p
            className="
              mb-0 mt-2 break-words
              text-lg font-bold text-heading
            "
          >
            {insight.prediction}
          </p>
        </div>
      )}

      {/* Prediction confidence */}
      {confidence !== null && (
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-muted">
              Prediction confidence
            </span>

            <Badge variant={confidenceVariant} size="sm">
              {confidence}%
            </Badge>
          </div>

          <ConfidenceBar
            value={confidence}
            label="Prediction confidence"
            color={confidenceColor}
          />
        </div>
      )}

      {/* AI-generated recommendation */}
      {insight.recommendation && (
        <div
          className="
            mt-4 flex items-start gap-2.5
            rounded-lg border border-solid
            border-purple-100 bg-purple-50 p-3
          "
        >
          <div className="mt-0.5 shrink-0 text-purple-600">
            <InsightIcon name="bulb" />
          </div>

          <div className="min-w-0">
            <p className="m-0 text-xs font-semibold text-purple-700">
              AI recommendation
            </p>

            <p
              className="
                mb-0 mt-1 break-words
                text-xs leading-relaxed text-purple-700
              "
            >
              {insight.recommendation}
            </p>
          </div>
        </div>
      )}

      {timestamp && (
        <div
          className="
            mt-4 flex items-center gap-1.5
            text-[11px] text-muted
          "
        >
          <InsightIcon name="clock" />

          <time dateTime={insight.timestamp}>
            Generated {timestamp}
          </time>
        </div>
      )}
    </article>
  );
}

function ConfidenceBar({
  value,
  label,
  color,
}: {
  value: number;
  label: string;
  color: string;
}) {
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      aria-valuetext={`${value}%`}
      className="
        mt-3 h-2 w-full overflow-hidden
        rounded-full bg-neutral-100
      "
    >
      <div
        aria-hidden="true"
        className={`
          h-full rounded-full
          transition-all duration-500
          motion-reduce:transition-none
          ${color}
        `}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

function AIInsightsSkeleton() {
  return (
    <div role="status" className="mt-6 space-y-4">
      <span className="sr-only">
        Loading AI insights...
      </span>

      <div className="rounded-xl bg-purple-50/50 p-4">
        <div className="flex items-center gap-3">
          <Skeleton
            variant="rectangle"
            width={40}
            height={40}
          />

          <div className="min-w-0 flex-1">
            <Skeleton width="60%" height={16} />

            <Skeleton
              width="40%"
              height={12}
              className="mt-2"
            />
          </div>

          <Skeleton width={80} height={24} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Skeleton variant="rectangle" height={90} />
          <Skeleton variant="rectangle" height={90} />
        </div>
      </div>

      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="
            rounded-xl border border-solid
            border-neutral-200 p-4
          "
        >
          <div className="flex items-center gap-3">
            <Skeleton
              variant="rectangle"
              width={40}
              height={40}
            />

            <div className="min-w-0 flex-1">
              <Skeleton width="45%" height={12} />

              <Skeleton
                width="80%"
                height={16}
                className="mt-2"
              />
            </div>
          </div>

          <Skeleton
            width="90%"
            height={12}
            className="mt-4"
          />

          <Skeleton
            variant="rectangle"
            height={65}
            className="mt-4"
          />

          <Skeleton height={8} className="mt-4" />

          <Skeleton
            variant="rectangle"
            height={55}
            className="mt-4"
          />
        </div>
      ))}
    </div>
  );
}

type InsightIconName =
  | InsightCategory
  | "sparkles"
  | "model"
  | "refresh"
  | "arrow"
  | "bulb"
  | "clock";

function InsightIcon({
  name,
  large = false,
}: {
  name: InsightIconName;
  large?: boolean;
}) {
  const icons: Record<InsightIconName, ReactNode> = {
    sparkles: (
      <>
        <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
        <path d="M19 2v4M17 4h4" />
      </>
    ),

    model: (
      <>
        <rect x="5" y="5" width="14" height="14" rx="3" />
        <rect x="9" y="9" width="6" height="6" rx="1" />
        <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
      </>
    ),

    occupancy: (
      <>
        <path d="M3 3v18h18" />
        <path d="m7 14 4-5 4 3 6-7" />
        <path d="M16 5h5v5" />
      </>
    ),

    staffing: (
      <>
        <circle cx="9" cy="7" r="3" />
        <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
        <path d="M16 4a3 3 0 0 1 0 6M18 14a6 6 0 0 1 4 5v2" />
      </>
    ),

    dining: (
      <>
        <path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18" />
        <path d="M19 3c-4 3-5 7-5 10h5v8M19 3v10" />
      </>
    ),

    queue: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),

    service: (
      <>
        <path d="M3 12h4l3-8 4 16 3-8h4" />
      </>
    ),

    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M6 8a7 7 0 0 1 12-2l2 6M4 12l2 6a7 7 0 0 0 12-2" />
      </>
    ),

    arrow: (
      <path d="M5 12h14m-6-6 6 6-6 6" />
    ),

    bulb: (
      <>
        <path d="M9 18h6M10 22h4" />
        <path d="M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2Z" />
      </>
    ),

    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
  };

  return (
    <svg
      className={`
        shrink-0
        ${large ? "h-5 w-5" : "h-4 w-4"}
      `}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name] ?? icons.sparkles}
    </svg>
  );
}

export default AIInsights;

export {
  AIInsights,
  ModelStatusCard,
  InsightCard,
  ConfidenceBar,
};

export type {
  AIInsightsProps,
  AIInsight,
  AIModel,
  ModelStatus,
  InsightCategory,
  InsightPriority,
};