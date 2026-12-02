import type { ReactNode } from "react";

import type { TableState } from "../../types/table.types";
import { STATE_COLOR } from "../../types";

type OccupancyClassification =
  | "available"
  | "occupied"
  | "unavailable"
  | "unknown";

type ServicePriority =
  | "none"
  | "low"
  | "medium"
  | "high"
  | "critical";

interface TableStatusConfig {
  label: string;
  description: string;
  shortLabel: string;
  occupancy: OccupancyClassification;
  priority: ServicePriority;
  priorityScore: number;
  color: string;
  background: string;
  border: string;
  dot: string;
  hex: string;
  requiresAttention: boolean;
}

const TABLE_STATUS_CONFIG: Record<TableState, TableStatusConfig> = {
  FREE: {
    label: "Available",
    shortLabel: "Free",
    description: "Table is available for new guests.",
    occupancy: "available",
    priority: "none",
    priorityScore: 1,
    color: "text-green-700",
    background: "bg-green-50",
    border: "border-green-200",
    dot: "bg-green-500",
    hex: STATE_COLOR.FREE,
    requiresAttention: false,
  },

  OCCUPIED: {
    label: "Occupied",
    shortLabel: "Occupied",
    description: "Guests are seated at the table.",
    occupancy: "occupied",
    priority: "medium",
    priorityScore: 4,
    color: "text-blue-700",
    background: "bg-blue-50",
    border: "border-blue-200",
    dot: "bg-blue-500",
    hex: STATE_COLOR.OCCUPIED,
    requiresAttention: false,
  },

  EATING: {
    label: "Dining",
    shortLabel: "Dining",
    description: "Guests are currently dining.",
    occupancy: "occupied",
    priority: "low",
    priorityScore: 3,
    color: "text-indigo-700",
    background: "bg-indigo-50",
    border: "border-indigo-200",
    dot: "bg-indigo-500",
    hex: STATE_COLOR.EATING,
    requiresAttention: false,
  },

  NEEDS_CLEARING: {
    label: "Needs cleaning",
    shortLabel: "Cleaning",
    description: "Table needs cleaning before seating new guests.",
    occupancy: "unavailable",
    priority: "high",
    priorityScore: 5,
    color: "text-amber-700",
    background: "bg-amber-50",
    border: "border-amber-200",
    dot: "bg-amber-500",
    hex: STATE_COLOR.NEEDS_CLEARING,
    requiresAttention: true,
  },

  READY: {
    label: "Ready",
    shortLabel: "Ready",
    description: "Table is clean and ready for seating.",
    occupancy: "available",
    priority: "none",
    priorityScore: 2,
    color: "text-teal-700",
    background: "bg-teal-50",
    border: "border-teal-200",
    dot: "bg-teal-500",
    hex: STATE_COLOR.READY,
    requiresAttention: false,
  },

  SERVICE_DUE: {
    label: "Service due",
    shortLabel: "Service",
    description: "Table requires waiter attention.",
    occupancy: "occupied",
    priority: "critical",
    priorityScore: 6,
    color: "text-red-700",
    background: "bg-red-50",
    border: "border-red-200",
    dot: "bg-red-500",
    hex: STATE_COLOR.SERVICE_DUE,
    requiresAttention: true,
  },
};

const UNKNOWN_STATUS: TableStatusConfig = {
  label: "Unknown",
  shortLabel: "Unknown",
  description: "Table status is unavailable.",
  occupancy: "unknown",
  priority: "none",
  priorityScore: 0,
  color: "text-neutral-600",
  background: "bg-neutral-100",
  border: "border-neutral-200",
  dot: "bg-neutral-400",
  hex: "#A3A3A3",
  requiresAttention: false,
};

const TABLE_STATES: TableState[] = [
  "FREE",
  "OCCUPIED",
  "EATING",
  "NEEDS_CLEARING",
  "READY",
  "SERVICE_DUE",
];

const OCCUPIED_STATES: TableState[] = [
  "OCCUPIED",
  "EATING",
  "SERVICE_DUE",
];

const AVAILABLE_STATES: TableState[] = [
  "FREE",
  "READY",
];

const ATTENTION_STATES: TableState[] = [
  "SERVICE_DUE",
  "NEEDS_CLEARING",
];

function normalizeTableStatus(
  status?: string | null
): TableState | null {
  if (typeof status !== "string") return null;

  const normalized = status
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

  return Object.prototype.hasOwnProperty.call(
    TABLE_STATUS_CONFIG,
    normalized
  )
    ? (normalized as TableState)
    : null;
}

function getTableStatus(
  status?: string | null
): TableStatusConfig {
  const normalized = normalizeTableStatus(status);

  return normalized
    ? TABLE_STATUS_CONFIG[normalized]
    : UNKNOWN_STATUS;
}

function getStatusLabel(status?: string | null) {
  return getTableStatus(status).label;
}

function getStatusColor(status?: string | null) {
  return getTableStatus(status).hex;
}

function getServicePriority(status?: string | null) {
  return getTableStatus(status).priority;
}

function getPriorityScore(status?: string | null) {
  return getTableStatus(status).priorityScore;
}

function getOccupancyClassification(
  status?: string | null
): OccupancyClassification {
  return getTableStatus(status).occupancy;
}

function isTableOccupied(status?: string | null) {
  return getOccupancyClassification(status) === "occupied";
}

function isTableAvailable(status?: string | null) {
  return getOccupancyClassification(status) === "available";
}

function requiresTableAttention(status?: string | null) {
  return getTableStatus(status).requiresAttention;
}

function compareTablePriority(
  first?: string | null,
  second?: string | null
) {
  return getPriorityScore(second) - getPriorityScore(first);
}

interface TableStatusSummary {
  total: number;
  occupied: number;
  available: number;
  unavailable: number;
  unknown: number;
  serviceDue: number;
  needsCleaning: number;
  attentionRequired: number;
  occupancyRate: number | null;
  statusCounts: Record<TableState, number>;
}

function summarizeTableStatuses(
  tables: ReadonlyArray<{ state?: string | null }>
): TableStatusSummary {
  const summary: TableStatusSummary = {
    total: tables.length,
    occupied: 0,
    available: 0,
    unavailable: 0,
    unknown: 0,
    serviceDue: 0,
    needsCleaning: 0,
    attentionRequired: 0,
    occupancyRate: null,

    statusCounts: {
      FREE: 0,
      OCCUPIED: 0,
      EATING: 0,
      NEEDS_CLEARING: 0,
      READY: 0,
      SERVICE_DUE: 0,
    },
  };

  for (const table of tables) {
    const status = normalizeTableStatus(table.state);

    if (!status) {
      summary.unknown++;
      continue;
    }

    const config = TABLE_STATUS_CONFIG[status];

    summary.statusCounts[status]++;
    summary[config.occupancy]++;

    if (config.requiresAttention) {
      summary.attentionRequired++;
    }

    if (status === "SERVICE_DUE") {
      summary.serviceDue++;
    }

    if (status === "NEEDS_CLEARING") {
      summary.needsCleaning++;
    }
  }

  // Do not report an occupancy percentage for incomplete status data.
  if (summary.total > 0 && summary.unknown === 0) {
    summary.occupancyRate = Math.round(
      (summary.occupied / summary.total) * 100
    );
  }

  return summary;
}

type StatusSize = "sm" | "md" | "lg";

interface TableStatusProps {
  status?: string | null;
  size?: StatusSize;
  showDot?: boolean;
  showIcon?: boolean;
  showDescription?: boolean;
  shortLabel?: boolean;
  pulse?: boolean;
  className?: string;
}

const statusSizes: Record<StatusSize, string> = {
  sm: "gap-1.5 px-2 py-1 text-[11px]",
  md: "gap-2 px-3 py-1.5 text-xs",
  lg: "gap-2 px-3.5 py-2 text-sm",
};

function TableStatus({
  status,
  size = "md",
  showDot = true,
  showIcon = false,
  showDescription = false,
  shortLabel = false,
  pulse = false,
  className = "",
}: TableStatusProps) {
  const config = getTableStatus(status);

  return (
    <div
      className={`inline-flex max-w-full min-w-0 flex-col ${className}`}
    >
      <span
        title={config.description}
        className={`inline-flex w-fit max-w-full min-w-0 items-center rounded-full border border-neutral-200 bg-white font-medium text-heading ${
          statusSizes[size] ?? statusSizes.md
        }`}
      >
        {showDot && (
          <StatusDot
            status={status}
            pulse={pulse}
          />
        )}

        {showIcon && (
          <StatusIcon status={status} />
        )}

        <span className="min-w-0 break-words leading-snug">
          {shortLabel ? config.shortLabel : config.label}
        </span>
      </span>

      {showDescription && (
        <span className="mt-2 break-words text-xs leading-relaxed text-muted">
          {config.description}
        </span>
      )}
    </div>
  );
}

interface StatusDotProps {
  status?: string | null;
  pulse?: boolean;
  size?: StatusSize;
  className?: string;
}

const dotSizes: Record<StatusSize, string> = {
  sm: "h-2 w-2",
  md: "h-2.5 w-2.5",
  lg: "h-3 w-3",
};

function StatusDot({
  status,
  pulse = false,
  size = "sm",
  className = "",
}: StatusDotProps) {
  const color = getStatusColor(status);

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 rounded-full ${
        dotSizes[size] ?? dotSizes.sm
      } ${className}`}
      style={{ backgroundColor: color }}
    >
      {pulse && (
        <span
          className="absolute inset-0 animate-ping rounded-full opacity-50 motion-reduce:animate-none"
          style={{ backgroundColor: color }}
        />
      )}
    </span>
  );
}

interface LiveStatusIndicatorProps {
  connected?: boolean;
  showLabel?: boolean;
  className?: string;
}

function LiveStatusIndicator({
  connected,
  showLabel = true,
  className = "",
}: LiveStatusIndicatorProps) {
  const label =
    connected === undefined
      ? "Connection unknown"
      : connected
        ? "Live"
        : "Live updates unavailable";

  const color =
    connected === undefined
      ? "text-muted"
      : connected
        ? "text-green-700"
        : "text-amber-700";

  const dotColor =
    connected === undefined
      ? "bg-neutral-400"
      : connected
        ? "bg-green-500"
        : "bg-amber-500";

  return (
    <span
      role="status"
      title={label}
      className={`inline-flex max-w-full min-w-0 items-center gap-2 text-xs font-medium ${color} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`}
      />

      <span
        className={
          showLabel
            ? "min-w-0 break-words leading-snug"
            : "sr-only"
        }
      >
        {label}
      </span>
    </span>
  );
}

const priorityStyles: Record<
  ServicePriority,
  { label: string; style: string }
> = {
  none: {
    label: "No action required",
    style: "bg-neutral-100 text-neutral-600",
  },

  low: {
    label: "Low priority",
    style: "bg-blue-50 text-blue-700",
  },

  medium: {
    label: "Medium priority",
    style: "bg-brand-50 text-brand-700",
  },

  high: {
    label: "High priority",
    style: "bg-amber-50 text-amber-700",
  },

  critical: {
    label: "Urgent attention",
    style: "bg-red-50 text-red-700",
  },
};

interface ServicePriorityBadgeProps {
  status?: string | null;
  className?: string;
}

function ServicePriorityBadge({
  status,
  className = "",
}: ServicePriorityBadgeProps) {
  const normalized = normalizeTableStatus(status);
  const priority = getServicePriority(status);
  const config = priorityStyles[priority];

  return (
    <span
      className={`inline-flex w-fit max-w-full min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium ${config.style} ${className}`}
    >
      {priority === "critical" && (
        <StatusIcon status="SERVICE_DUE" />
      )}

      <span className="min-w-0 break-words leading-snug">
        {normalized
          ? config.label
          : "Priority unavailable"}
      </span>
    </span>
  );
}

interface TableStatusLegendProps {
  counts?: Partial<Record<TableState, number>>;
  selectedStatus?: TableState | "all";
  onStatusChange?: (status: TableState | "all") => void;
  compact?: boolean;
  showAll?: boolean;
  className?: string;
}

function TableStatusLegend({
  counts,
  selectedStatus = "all",
  onStatusChange,
  compact = false,
  showAll = true,
  className = "",
}: TableStatusLegendProps) {
  const filterClassName =
    "inline-flex min-h-[36px] max-w-full min-w-0 items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none";

  const activeClassName =
    "border-brand-200 bg-brand-50 text-brand-700";

  const inactiveClassName =
    "border-neutral-200 bg-white text-muted hover:bg-neutral-50";

  return (
    <div className={`w-full min-w-0 ${className}`}>
      {!compact && (
        <h3 className="mb-3 mt-0 text-sm font-semibold text-heading">
          Table status
        </h3>
      )}

      <div
        role="group"
        aria-label={
          onStatusChange
            ? "Filter tables by status"
            : "Table status legend"
        }
        className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2"
      >
        {showAll && onStatusChange && (
          <button
            type="button"
            aria-pressed={selectedStatus === "all"}
            onClick={() => onStatusChange("all")}
            className={`${filterClassName} ${
              selectedStatus === "all"
                ? activeClassName
                : inactiveClassName
            }`}
          >
            All tables
          </button>
        )}

        {TABLE_STATES.map((status) => {
          const config = getTableStatus(status);
          const active = selectedStatus === status;
          const count = counts?.[status];

          const validCount =
            typeof count === "number" &&
            Number.isInteger(count) &&
            count >= 0;

          const content = (
            <>
              <StatusDot status={status} />

              <span className="min-w-0 break-words leading-snug">
                {compact ? config.shortLabel : config.label}
              </span>

              {validCount && (
                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                    active && onStatusChange
                      ? "bg-brand-100 text-brand-700"
                      : "bg-neutral-100 text-muted"
                  }`}
                >
                  {count}
                </span>
              )}
            </>
          );

          if (onStatusChange) {
            return (
              <button
                key={status}
                type="button"
                title={config.description}
                aria-pressed={active}
                onClick={() =>
                  onStatusChange(active ? "all" : status)
                }
                className={`${filterClassName} ${
                  active
                    ? activeClassName
                    : inactiveClassName
                }`}
              >
                {content}
              </button>
            );
          }

          return (
            <span
              key={status}
              title={config.description}
              className="inline-flex max-w-full min-w-0 items-center gap-2 py-1 text-xs font-medium text-muted"
            >
              {content}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const statusIcons: Record<TableState, ReactNode> = {
  FREE: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),

  OCCUPIED: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M2 21v-2a7 7 0 0 1 14 0v2" />
      <path d="M16 4a3 3 0 0 1 0 6M18 14a6 6 0 0 1 4 5v2" />
    </>
  ),

  EATING: (
    <>
      <path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18" />
      <path d="M19 3c-4 3-5 7-5 10h5v8M19 3v10" />
    </>
  ),

  NEEDS_CLEARING: (
    <>
      <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
      <path d="M19 2v4M17 4h4" />
    </>
  ),

  READY: (
    <>
      <rect x="3" y="5" width="18" height="8" rx="2" />
      <path d="M6 13v8M18 13v8M6 17h12" />
    </>
  ),

  SERVICE_DUE: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 17h.01" />
    </>
  ),
};

function StatusIcon({
  status,
}: {
  status?: string | null;
}) {
  const normalized = normalizeTableStatus(status);

  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {normalized ? (
        statusIcons[normalized]
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M9 9a3 3 0 1 1 4 3c-1 1-1 2-1 2M12 17h.01" />
        </>
      )}
    </svg>
  );
}

export default TableStatus;

export {
  TableStatus,
  StatusDot,
  StatusIcon,
  LiveStatusIndicator,
  ServicePriorityBadge,
  TableStatusLegend,
  TABLE_STATUS_CONFIG,
  TABLE_STATES,
  OCCUPIED_STATES,
  AVAILABLE_STATES,
  ATTENTION_STATES,
  normalizeTableStatus,
  getTableStatus,
  getStatusLabel,
  getStatusColor,
  getServicePriority,
  getPriorityScore,
  getOccupancyClassification,
  isTableOccupied,
  isTableAvailable,
  requiresTableAttention,
  compareTablePriority,
  summarizeTableStatuses,
};

export type {
  TableState,
  TableStatusConfig,
  TableStatusProps,
  TableStatusSummary,
  OccupancyClassification,
  ServicePriority,
  StatusDotProps,
  LiveStatusIndicatorProps,
  ServicePriorityBadgeProps,
  TableStatusLegendProps,
};