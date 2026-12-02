import Card from "../ui/Card";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Skeleton from "../ui/Skeleton";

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
    label: "Available",
    variant: "success",
  },
  offline: {
    label: "Unavailable",
    variant: "danger",
  },
  training: {
    label: "Updating",
    variant: "info",
  },
  degraded: {
    label: "Limited availability",
    variant: "warning",
  },
  unknown: {
    label: "Status unavailable",
    variant: "default",
  },
} as const;

const categoryLabels: Record<InsightCategory, string> = {
  occupancy: "Table occupancy",
  staffing: "Staffing",
  dining: "Dining activity",
  queue: "Waiting queue",
  service: "Table service",
};

const priorityOrder: Record<InsightPriority, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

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

function getTimestamp(timestamp?: string) {
  if (!timestamp) return 0;

  const time = new Date(timestamp).getTime();

  return Number.isFinite(time) ? time : 0;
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
  const limit = Number.isFinite(maxItems)
    ? Math.max(1, Math.floor(maxItems))
    : 4;

  // Dashboard insights focus on table and dining operations.
  const dashboardInsights = insights.filter(
    ({ category }) =>
      category === "occupancy" ||
      category === "dining" ||
      category === "service"
  );

  const visibleInsights = [...dashboardInsights]
    .sort((first, second) => {
      const priorityDifference =
        priorityOrder[second.priority ?? "low"] -
        priorityOrder[first.priority ?? "low"];

      return (
        priorityDifference ||
        getTimestamp(second.timestamp) -
          getTimestamp(first.timestamp)
      );
    })
    .slice(0, limit);

  if (!loading && dashboardInsights.length === 0) {
    return null;
  }

  return (
    <Card
      padding="lg"
      className={`w-full min-w-0 ${className}`}
    >
      <section
        aria-label="Restaurant insights"
        aria-busy={loading || refreshing}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <InsightIcon />
            </div>

            <div className="min-w-0">
              <h2 className="m-0 text-base font-semibold text-heading sm:text-lg">
                AI Insights
              </h2>

              <p className="mb-0 mt-1 text-xs leading-relaxed text-muted sm:text-sm">
                Insights from restaurant activity.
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
              disabled={loading || refreshing}
              onClick={onRefresh}
            >
              Refresh
            </Button>
          )}
        </div>

        {loading ? (
          <AIInsightsSkeleton />
        ) : (
          <div className="mt-5">
            {(model?.status === "offline" ||
              model?.status === "degraded") && (
              <p
                role="status"
                className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-700"
              >
                Insights may not reflect the latest activity.
              </p>
            )}

            <div className="grid grid-cols-1 gap-3">
              {visibleInsights.map((insight) => (
                <InsightCard
                  key={insight.id}
                  insight={insight}
                />
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-4">
              <span className="text-xs text-muted">
                Showing {visibleInsights.length} of{" "}
                {dashboardInsights.length} insights
              </span>

              {onViewAll && (
                <button
                  type="button"
                  onClick={onViewAll}
                  className="inline-flex min-h-[36px] items-center gap-2 border-0 bg-transparent p-0 text-sm font-medium text-brand-600 transition-colors hover:text-brand-700 motion-reduce:transition-none"
                >
                  View all insights
                  <ArrowIcon />
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </Card>
  );
}

function InsightCard({ insight }: { insight: AIInsight }) {
  const category =
    categoryLabels[insight.category] ?? "Restaurant activity";

  const confidence = toPercentage(insight.confidence);
  const timestamp = formatTimestamp(insight.timestamp);

  return (
    <article className="min-w-0 rounded-xl border border-neutral-200 bg-white p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">
          {category}
        </span>

        {insight.priority === "high" && (
          <Badge variant="warning" size="sm">
            High priority
          </Badge>
        )}
      </div>

      <h3 className="mb-0 mt-2 break-words text-sm font-semibold text-heading sm:text-base">
        {insight.title}
      </h3>

      <p className="mb-0 mt-2 break-words text-xs leading-relaxed text-muted sm:text-sm">
        {insight.description}
      </p>

      {insight.prediction && (
        <div className="mt-3 rounded-lg bg-neutral-50 p-3">
          <p className="m-0 text-xs text-muted">
            Estimated outcome
          </p>

          <p className="mb-0 mt-1 break-words text-sm font-semibold text-heading">
            {insight.prediction}
          </p>

          {confidence !== null && (
            <p className="mb-0 mt-2 text-xs text-muted">
              Prediction confidence: {confidence}%
            </p>
          )}
        </div>
      )}

      {insight.recommendation && (
        <div className="mt-3 border-l-2 border-brand-500 pl-3">
          <p className="m-0 text-xs font-semibold text-heading">
            Recommendation
          </p>

          <p className="mb-0 mt-1 break-words text-xs leading-relaxed text-muted sm:text-sm">
            {insight.recommendation}
          </p>
        </div>
      )}

      {timestamp && (
        <time
          dateTime={insight.timestamp}
          className="mt-3 block text-xs text-muted"
        >
          {timestamp}
        </time>
      )}
    </article>
  );
}

// Available for detailed model information outside the dashboard.
function ModelStatusCard({ model }: { model: AIModel }) {
  const status =
    modelStatuses[model.status] ?? modelStatuses.unknown;

  const accuracy = toPercentage(model.accuracy);
  const lastUpdated = formatTimestamp(model.lastUpdated);

  return (
    <div className="w-full min-w-0 rounded-xl border border-neutral-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="m-0 break-words text-sm font-semibold text-heading">
            {model.name}
          </p>

          {model.version && (
            <p className="mb-0 mt-1 break-words text-xs text-muted">
              Version {model.version}
            </p>
          )}
        </div>

        <Badge variant={status.variant} size="sm">
          {status.label}
        </Badge>
      </div>

      {(accuracy !== null || lastUpdated) && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {accuracy !== null && (
            <div>
              <p className="m-0 text-xs text-muted">
                Reported accuracy
              </p>

              <p className="mb-0 mt-1 text-lg font-semibold tabular-nums text-heading">
                {accuracy}%
              </p>

              <ConfidenceBar
                value={accuracy}
                label="Reported model accuracy"
                color="bg-brand-500"
              />
            </div>
          )}

          {lastUpdated && (
            <div>
              <p className="m-0 text-xs text-muted">
                Last updated
              </p>

              <time
                dateTime={model.lastUpdated}
                className="mt-1 block text-sm font-medium text-heading"
              >
                {lastUpdated}
              </time>
            </div>
          )}
        </div>
      )}
    </div>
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
  const percentage = Number.isFinite(value)
    ? Math.min(100, Math.max(0, value))
    : 0;

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percentage}
      className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
    >
      <div
        aria-hidden="true"
        className={`h-full rounded-full transition-all duration-300 motion-reduce:transition-none ${color}`}
        style={{ width: `${percentage}%` }}
      />
    </div>
  );
}

function AIInsightsSkeleton() {
  return (
    <div role="status" className="mt-5 space-y-3">
      <span className="sr-only">
        Loading restaurant insights...
      </span>

      {[0, 1].map((item) => (
        <div
          key={item}
          className="rounded-xl border border-neutral-200 p-4"
        >
          <Skeleton width="35%" height={12} />

          <Skeleton
            width="65%"
            height={16}
            className="mt-3"
          />

          <Skeleton
            width="90%"
            height={12}
            className="mt-3"
          />

          <Skeleton
            width="75%"
            height={12}
            className="mt-2"
          />
        </div>
      ))}
    </div>
  );
}

function InsightIcon() {
  return (
    <svg
      className="h-5 w-5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 3v18h18" />
      <path d="m7 14 4-5 4 3 6-7" />
      <path d="M16 5h5v5" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14m-6-6 6 6-6 6" />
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