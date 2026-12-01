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
    description: "Table requires clearing before seating.",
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
    description: "Table requires immediate waiter attention.",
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
  hex: "#a3a3a3",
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

// Shared table status helpers.

function normalizeTableStatus(
  status?: string | null
): TableState | null {
  if (typeof status !== "string") {
    return null;
  }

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

// Calculate statistics from received table records.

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
    const config = getTableStatus(status);

    if (status) {
      summary.statusCounts[status]++;
    }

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

  if (summary.total > 0 && summary.unknown === 0) {
    summary.occupancyRate = Math.round(
      (summary.occupied / summary.total) * 100
    );
  }

  return summary;
}

// Reusable table status badge.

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
  sm: "gap-1.5 px-2 py-1 text-[10px]",
  md: "gap-2 px-3 py-1.5 text-xs",
  lg: "gap-2.5 px-4 py-2 text-sm",
};

function TableStatus({
  status,
  size = "md",
  showDot = true,
  showIcon = false,
  showDescription = false,
  shortLabel = false,
  pulse,
  className = "",
}: TableStatusProps) {
  const config = getTableStatus(status);
  const normalized = normalizeTableStatus(status);

  const shouldPulse =
    pulse ?? (normalized === "SERVICE_DUE");

  return (
    <div className={`inline-flex max-w-full flex-col ${className}`}>
      <span
        title={config.description}
        className={`
          inline-flex w-fit max-w-full items-center
          rounded-full border border-solid font-semibold
          ${statusSizes[size]}
          ${config.background}
          ${config.color}
          ${config.border}
        `}
      >
        {showDot && (
          <StatusDot
            status={status}
            pulse={shouldPulse}
          />
        )}

        {showIcon && <StatusIcon status={status} />}

        <span>
          {shortLabel ? config.shortLabel : config.label}
        </span>
      </span>

      {showDescription && (
        <span className="mt-2 text-xs leading-relaxed text-neutral-500">
          {config.description}
        </span>
      )}
    </div>
  );
}

// Small status indicator.

interface StatusDotProps {
  status?: string | null;
  pulse?: boolean;
  size?: StatusSize;
  className?: string;
}

function StatusDot({
  status,
  pulse = false,
  size = "sm",
  className = "",
}: StatusDotProps) {
  const config = getTableStatus(status);

  const sizes: Record<StatusSize, string> = {
    sm: "h-2 w-2",
    md: "h-2.5 w-2.5",
    lg: "h-3 w-3",
  };

  return (
    <span
      aria-hidden="true"
      className={`
        relative inline-flex shrink-0 rounded-full
        ${sizes[size]}
        ${config.dot}
        ${className}
      `}
    >
      {pulse && (
        <span
          className={`
            absolute inset-0 animate-ping rounded-full
            opacity-60 motion-reduce:animate-none
            ${config.dot}
          `}
        />
      )}
    </span>
  );
}

// Connection status supplied by the shared LiveProvider.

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
        ? "Live connected"
        : "Disconnected";

  const colors =
    connected === undefined
      ? "bg-neutral-100 text-neutral-600"
      : connected
        ? "bg-green-50 text-green-700"
        : "bg-amber-50 text-amber-700";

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
      className={`
        inline-flex items-center gap-2 rounded-full
        px-3 py-1.5 text-xs font-semibold
        ${colors}
        ${className}
      `}
    >
      <span
        aria-hidden="true"
        className={`relative h-2 w-2 shrink-0 rounded-full ${dotColor}`}
      >
        {connected && (
          <span
            className="
              absolute inset-0 animate-ping rounded-full
              bg-green-400 opacity-60
              motion-reduce:animate-none
            "
          />
        )}
      </span>

      <span className={showLabel ? "" : "sr-only"}>
        {label}
      </span>
    </span>
  );
}

// Service priority badge.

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
    style: "bg-orange-50 text-orange-700",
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
      className={`
        inline-flex w-fit items-center gap-1.5
        rounded-full px-2.5 py-1
        text-[11px] font-semibold
        ${config.style}
        ${className}
      `}
    >
      {priority === "critical" && (
        <StatusIcon status="SERVICE_DUE" />
      )}

      {normalized ? config.label : "Priority unavailable"}
    </span>
  );
}

// Interactive status legend for restaurant views.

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
  return (
    <div className={`min-w-0 ${className}`}>
      {!compact && (
        <div className="mb-3">
          <h3 className="m-0 text-sm font-semibold text-heading">
            Table status legend
          </h3>

          <p className="mb-0 mt-1 text-xs text-neutral-500">
            Restaurant occupancy and service states
          </p>
        </div>
      )}

      <div
        role="group"
        aria-label="Restaurant table status legend"
        className="flex flex-wrap items-center gap-2"
      >
        {showAll && onStatusChange && (
          <button
            type="button"
            aria-pressed={selectedStatus === "all"}
            onClick={() => onStatusChange("all")}
            className={`
              cursor-pointer rounded-full border border-solid
              px-3 py-2 text-xs font-semibold
              ${
                selectedStatus === "all"
                  ? "border-orange-200 bg-orange-50 text-orange-700"
                  : "border-neutral-200 bg-white text-neutral-600"
              }
            `}
          >
            All tables
          </button>
        )}

        {TABLE_STATES.map((status) => {
          const config = getTableStatus(status);
          const active = selectedStatus === status;
          const count = counts?.[status];

          const styles = `
            inline-flex items-center gap-2 rounded-full
            border border-solid px-3 py-2 text-xs font-medium
            ${config.background}
            ${config.color}
            ${config.border}
          `;

          const content = (
            <>
              <StatusDot status={status} />

              <span>
                {compact ? config.shortLabel : config.label}
              </span>

              {count !== undefined && (
                <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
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
                className={`
                  ${styles}
                  cursor-pointer hover:shadow-sm
                  ${active ? "ring-2 ring-current ring-offset-1" : ""}
                `}
              >
                {content}
              </button>
            );
          }

          return (
            <span
              key={status}
              title={config.description}
              className={styles}
            >
              {content}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// Status-specific icons without additional dependencies.

function StatusIcon({
  status,
}: {
  status?: string | null;
}) {
  const normalized = normalizeTableStatus(status);

  const icons: Record<TableState, ReactNode> = {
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

  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {normalized ? (
        icons[normalized]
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