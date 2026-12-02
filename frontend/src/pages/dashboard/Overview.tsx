import {
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Link } from "react-router-dom";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { useAuth } from "../../hooks/useAuth";
import { useTables } from "../../hooks/useTables";
import { useLive } from "../../live";

import { STATE_COLOR, STATE_LABEL } from "../../types";

import type {
  TableState,
  RestaurantTable,
} from "../../types/table.types";

const tableStates: TableState[] = [
  "FREE",
  "READY",
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
  "NEEDS_CLEARING",
];

const MAX_TABLE_PREVIEW = 8;

const panelClass =
  "w-full min-w-0 rounded-card border border-neutral-200 bg-white p-4 shadow-card sm:p-5";

const buttonClass = [
  "!m-0 inline-flex min-h-[44px]",
  "items-center justify-center gap-2",
  "!rounded-button !border !border-solid",
  "!border-neutral-200 !bg-white",
  "!px-4 !py-2.5 text-sm font-medium",
  "!text-heading !shadow-none",
  "transition-colors duration-150",
  "enabled:hover:!bg-neutral-50",
  "focus-visible:outline focus-visible:outline-2",
  "focus-visible:outline-offset-2",
  "focus-visible:outline-brand-500",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "motion-reduce:transition-none",
].join(" ");

const icons = {
  tables: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),

  guests: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
      <path d="M17 4a3 3 0 0 1 0 6" />
      <path d="M18 13a5 5 0 0 1 3 5v3" />
    </>
  ),

  occupied: (
    <>
      <rect x="3" y="7" width="18" height="8" rx="2" />
      <path d="M6 15v5M18 15v5" />
      <path d="M8 3v4M16 3v4" />
    </>
  ),

  available: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),

  occupancy: (
    <>
      <path d="M3 3v18h18" />
      <path d="m7 16 5-6 4 3 5-8" />
    </>
  ),

  cleaning: (
    <>
      <path d="m14 3 7 7M17.5 6.5 9 15" />
      <path d="m9 12-6 6 3 3 6-6" />
      <path d="M5 16l3 3" />
    </>
  ),

  service: (
    <>
      <path d="M3 17h18M5 17a7 7 0 0 1 14 0" />
      <path d="M12 7V5M10 5h4" />
      <path d="M2 21h20" />
    </>
  ),

  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2 6" />
      <path d="M20 4v7h-7" />
    </>
  ),

  arrow: (
    <path d="M4 12h16m-6-6 6 6-6 6" />
  ),

  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16h.01" />
    </>
  ),

  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
};

type IconName = keyof typeof icons;

type MetricColor =
  | "brand"
  | "green"
  | "blue"
  | "purple"
  | "amber"
  | "red"
  | "neutral";

const metricColors: Record<MetricColor, string> = {
  brand: "bg-brand-50 text-brand-600",
  green: "bg-green-50 text-green-600",
  blue: "bg-blue-50 text-blue-600",
  purple: "bg-purple-50 text-purple-600",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-600",
  neutral: "bg-neutral-100 text-neutral-600",
};

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {icons[name]}
    </svg>
  );
}

function isValidCount(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0
  );
}

function isValidCapacity(
  value: unknown
): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0
  );
}

function formatNumber(
  value: number | null | undefined,
  suffix = ""
): string {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "—";
  }

  return `${value.toLocaleString("en-IN", {
    maximumFractionDigits: 1,
  })}${suffix}`;
}

function formatTime(
  value?: string | null
): string {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

function getTableName(
  table: RestaurantTable
): string {
  return table.name?.trim() || table.id;
}

function getTableStatusLabel(
  state: TableState
): string {
  return STATE_LABEL[state] ?? "Unknown";
}

function getTableStatusColor(
  state: TableState
): string {
  return STATE_COLOR[state] ?? "#A3A3A3";
}

interface MetricCardProps {
  label: string;
  value: string;
  description: string;
  icon: IconName;
  color?: MetricColor;
  loading?: boolean;
}

function MetricCard({
  label,
  value,
  description,
  icon,
  color = "neutral",
  loading = false,
}: MetricCardProps) {
  return (
    <article
      aria-busy={loading}
      className={`${panelClass} flex h-full flex-col`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <p className="!m-0 min-w-0 break-words text-sm font-medium leading-relaxed text-muted">
          {label}
        </p>

        <div
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${
            metricColors[color]
          }`}
        >
          <Icon name={icon} />
        </div>
      </div>

      {loading ? (
        <div className="mt-3 space-y-3">
          <div
            aria-hidden="true"
            className="h-8 w-20 max-w-full animate-pulse rounded-md bg-neutral-200 motion-reduce:animate-none"
          />

          <div
            aria-hidden="true"
            className="h-3 w-3/4 animate-pulse rounded bg-neutral-100 motion-reduce:animate-none"
          />

          <span className="sr-only">
            Loading {label.toLowerCase()}
          </span>
        </div>
      ) : (
        <>
          <p className="!mb-0 !mt-3 break-words text-2xl font-semibold leading-tight tabular-nums tracking-tight text-heading sm:text-3xl">
            {value}
          </p>

          <p className="!mb-0 !mt-2 break-words text-xs leading-relaxed text-muted">
            {description}
          </p>
        </>
      )}
    </article>
  );
}

interface PanelProps {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: PanelProps) {
  return (
    <section className={`${panelClass} ${className}`}>
      <header className="mb-5 flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="!m-0 break-words text-base font-semibold leading-snug text-heading sm:text-lg">
            {title}
          </h2>

          {description && (
            <p className="!mb-0 !mt-1.5 break-words text-xs leading-relaxed text-muted sm:text-sm">
              {description}
            </p>
          )}
        </div>

        {action && (
          <div className="shrink-0">
            {action}
          </div>
        )}
      </header>

      {children}
    </section>
  );
}

function PageLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="
        inline-flex min-h-9 max-w-full
        items-center gap-1.5 rounded-md
        text-xs font-medium
        !text-brand-600 !no-underline
        hover:underline
        focus-visible:outline
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-brand-500
        sm:text-sm
      "
    >
      {children}

      <Icon
        name="arrow"
        className="h-4 w-4 shrink-0"
      />
    </Link>
  );
}

function EmptyState({
  message,
  loading = false,
}: {
  message: string;
  loading?: boolean;
}) {
  return (
    <div
      role="status"
      className="flex min-h-[180px] min-w-0 flex-col items-center justify-center gap-3 rounded-xl bg-neutral-50 px-4 py-6 text-center"
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="
            h-6 w-6 shrink-0 animate-spin
            rounded-full border-[3px]
            border-solid border-brand-100
            border-t-brand-500
            motion-reduce:animate-none
          "
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-muted"
        >
          <Icon name="tables" />
        </div>
      )}

      <p className="!m-0 max-w-xs break-words text-sm leading-relaxed text-muted">
        {message}
      </p>
    </div>
  );
}

function StatusBadge({
  state,
}: {
  state: TableState;
}) {
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-heading">
      <span
        aria-hidden="true"
        className="h-2 w-2 shrink-0 rounded-full"
        style={{
          backgroundColor:
            getTableStatusColor(state),
        }}
      />

      <span className="min-w-0 break-words">
        {getTableStatusLabel(state)}
      </span>
    </span>
  );
}

interface DistributionItem {
  state: TableState;
  label: string;
  count: number;
  color: string;
}

interface TableDistributionProps {
  data: DistributionItem[];
  total: number;
  occupancyRate: number | null;
  ready: boolean;
  loading: boolean;
}

function TableDistribution({
  data,
  total,
  occupancyRate,
  ready,
  loading,
}: TableDistributionProps) {
  const chartData = data.filter(
    (item) => item.count > 0
  );

  if (!ready) {
    return (
      <EmptyState
        loading={loading}
        message={
          loading
            ? "Loading table information..."
            : "Complete table information is unavailable."
        }
      />
    );
  }

  if (total === 0) {
    return (
      <EmptyState
        message="No restaurant tables available."
      />
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-1 items-center gap-5 min-[560px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="relative h-[220px] min-w-0 sm:h-[250px]">
        {chartData.length > 0 ? (
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
            debounce={100}
          >
            <PieChart>
              <Pie
                data={chartData}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius="66%"
                outerRadius="86%"
                paddingAngle={
                  chartData.length > 1 ? 2 : 0
                }
                stroke="none"
                isAnimationActive={false}
              >
                {chartData.map((item) => (
                  <Cell
                    key={item.state}
                    fill={item.color}
                  />
                ))}
              </Pie>

              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center">
            <div className="h-36 w-36 rounded-full border-[14px] border-neutral-100" />
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-heading sm:text-3xl">
            {formatNumber(occupancyRate, "%")}
          </span>

          <span className="mt-1 text-[11px] font-medium text-muted">
            Occupancy
          </span>

          <span className="mt-1 text-[10px] tabular-nums text-muted">
            {formatNumber(total)} tables
          </span>
        </div>
      </div>

      <div className="min-w-0 divide-y divide-neutral-100">
        {data.map((item) => (
          <div
            key={item.state}
            className="flex min-w-0 items-center justify-between gap-3 py-3"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{
                  backgroundColor: item.color,
                }}
              />

              <span className="min-w-0 break-words text-xs leading-relaxed text-muted sm:text-sm">
                {item.label}
              </span>
            </div>

            <span className="shrink-0 text-sm font-semibold tabular-nums text-heading">
              {formatNumber(item.count)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function OperationMetric({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: number | null;
  icon: IconName;
  color: "red" | "amber";
}) {
  const colorClass =
    color === "red"
      ? "border-red-100 bg-red-50 text-red-700"
      : "border-amber-100 bg-amber-50 text-amber-800";

  return (
    <div
      className={`min-w-0 rounded-xl border p-4 ${colorClass}`}
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 break-words text-xs font-medium leading-relaxed">
          {title}
        </span>

        <Icon
          name={icon}
          className="h-4 w-4 shrink-0"
        />
      </div>

      <p className="!mb-0 !mt-3 break-words text-2xl font-semibold tabular-nums">
        {formatNumber(value)}
      </p>

      <p className="!mb-0 !mt-1 text-[11px]">
        {value === 1 ? "Table" : "Tables"}
      </p>
    </div>
  );
}

interface OperationsOverviewProps {
  serviceDue: number | null;
  cleaningRequired: number | null;
  attentionTables: RestaurantTable[];
  ready: boolean;
  loading: boolean;
  connected: boolean;
}

function OperationsOverview({
  serviceDue,
  cleaningRequired,
  attentionTables,
  ready,
  loading,
  connected,
}: OperationsOverviewProps) {
  if (!ready) {
    return (
      <EmptyState
        loading={loading}
        message={
          loading
            ? "Loading table operations..."
            : "Table operation information is unavailable."
        }
      />
    );
  }

  const visibleTables =
    attentionTables.slice(0, 4);

  return (
    <div className="min-w-0">
      <div className="grid min-w-0 grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <OperationMetric
          title="Service required"
          value={serviceDue}
          icon="service"
          color="red"
        />

        <OperationMetric
          title="Cleaning required"
          value={cleaningRequired}
          icon="cleaning"
          color="amber"
        />
      </div>

      <div className="mt-5 min-w-0">
        <h3 className="!m-0 text-xs font-semibold text-heading sm:text-sm">
          Tables requiring attention
        </h3>

        {visibleTables.length === 0 ? (
          <div className="mt-3 flex min-w-0 items-center gap-3 rounded-lg bg-neutral-50 p-3.5">
            <span
              aria-hidden="true"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                connected
                  ? "bg-green-100 text-green-700"
                  : "bg-neutral-200 text-muted"
              }`}
            >
              <Icon
                name={
                  connected
                    ? "available"
                    : "clock"
                }
                className="h-4 w-4"
              />
            </span>

            <p className="!m-0 min-w-0 break-words text-xs leading-relaxed text-muted">
              {connected
                ? "No tables currently require attention."
                : "No attention requests in the last received data."}
            </p>
          </div>
        ) : (
          <div className="mt-2 divide-y divide-neutral-100">
            {visibleTables.map((table) => (
              <div
                key={table.id}
                className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3"
              >
                <p className="!m-0 min-w-0 break-words text-sm font-medium text-heading">
                  {getTableName(table)}
                </p>

                <StatusBadge
                  state={table.state}
                />
              </div>
            ))}
          </div>
        )}

        {attentionTables.length >
          visibleTables.length && (
          <p className="!mb-0 !mt-3 text-xs leading-relaxed text-muted">
            Showing {visibleTables.length} of{" "}
            {attentionTables.length} tables requiring
            attention.
          </p>
        )}
      </div>
    </div>
  );
}

function TablePreview({
  table,
}: {
  table: RestaurantTable;
}) {
  const guests = isValidCount(
    table.guestCount
  )
    ? table.guestCount
    : null;

  const capacity = isValidCapacity(
    table.capacity
  )
    ? table.capacity
    : null;

  const overCapacity =
    guests !== null &&
    capacity !== null &&
    guests > capacity;

  const utilization =
    guests !== null && capacity !== null
      ? (guests / capacity) * 100
      : null;

  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white">
      <div
        aria-hidden="true"
        className="h-1 shrink-0"
        style={{
          backgroundColor:
            getTableStatusColor(table.state),
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-4">
        <header className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <h3 className="!m-0 min-w-0 break-words text-sm font-semibold text-heading">
            {getTableName(table)}
          </h3>

          <StatusBadge state={table.state} />
        </header>

        <div className="grid min-w-0 grid-cols-2 gap-2">
          <div className="min-w-0 rounded-lg bg-neutral-50 p-3">
            <p className="!m-0 text-[11px] font-medium text-muted">
              Guests
            </p>

            <p className="!mb-0 !mt-1 break-words text-xl font-semibold tabular-nums text-heading">
              {formatNumber(guests)}
            </p>
          </div>

          <div className="min-w-0 rounded-lg bg-neutral-50 p-3">
            <p className="!m-0 text-[11px] font-medium text-muted">
              Seats
            </p>

            <p className="!mb-0 !mt-1 break-words text-xl font-semibold tabular-nums text-heading">
              {formatNumber(capacity)}
            </p>
          </div>
        </div>

        <div className="mt-auto min-w-0">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <span className="text-[11px] text-muted">
              Seat utilization
            </span>

            <span
              className={`text-xs font-medium tabular-nums ${
                overCapacity
                  ? "text-red-600"
                  : "text-heading"
              }`}
            >
              {formatNumber(utilization, "%")}
            </span>
          </div>

          {utilization !== null && (
            <div
              role="progressbar"
              aria-label={`Seat utilization for ${getTableName(
                table
              )}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(
                100,
                utilization
              )}
              aria-valuetext={`${formatNumber(
                utilization,
                "%"
              )} of seating capacity`}
              className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
            >
              <div
                className={`h-full rounded-full ${
                  overCapacity
                    ? "bg-red-500"
                    : "bg-brand-500"
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    utilization
                  )}%`,
                }}
              />
            </div>
          )}

          {overCapacity && (
            <p className="!mb-0 !mt-2 text-[11px] leading-relaxed text-red-600">
              Seating capacity exceeded
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

function TableOverview({
  tables,
  ready,
  loading,
}: {
  tables: RestaurantTable[];
  ready: boolean;
  loading: boolean;
}) {
  if (!ready) {
    return (
      <EmptyState
        loading={loading}
        message={
          loading
            ? "Loading restaurant tables..."
            : "Restaurant table information is unavailable."
        }
      />
    );
  }

  if (tables.length === 0) {
    return (
      <EmptyState
        message="No restaurant tables available."
      />
    );
  }

  const visibleTables = tables.slice(
    0,
    MAX_TABLE_PREVIEW
  );

  return (
    <>
      <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-3 sm:gap-4">
        {visibleTables.map((table) => (
          <TablePreview
            key={table.id}
            table={table}
          />
        ))}
      </div>

      {tables.length > visibleTables.length && (
        <div className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4">
          <p className="!m-0 text-xs leading-relaxed text-muted">
            Showing {visibleTables.length} of{" "}
            {tables.length} restaurant tables.
          </p>

          <PageLink to="/floor">
            View all tables
          </PageLink>
        </div>
      )}
    </>
  );
}

export function Dashboard() {
  const { user } = useAuth();

  const {
    tables,
    layout,
    summary,
    mappingComplete,

    occupiedTables,
    availableTables,
    cleaningTables,
    serviceDueTables,
    attentionTables,

    ready,
    connected,
    loading,
    error,
    lastTableUpdateAt,

    reconnect,
  } = useTables();

  // Refresh only shared restaurant data on this page.
  const { refresh: refreshLive } = useLive();

  const [refreshing, setRefreshing] =
    useState(false);

  const [refreshError, setRefreshError] =
    useState("");

  const refreshLock = useRef(false);

  const metricsReady =
    ready && mappingComplete;

  const initialLoading =
    loading && !ready;

  const totalTables = metricsReady
    ? tables.length
    : null;

  const totalGuests = useMemo(() => {
    if (!metricsReady) {
      return null;
    }

    if (
      !tables.every((table) =>
        isValidCount(table.guestCount)
      )
    ) {
      return null;
    }

    return tables.reduce(
      (total, table) =>
        total + table.guestCount,
      0
    );
  }, [tables, metricsReady]);

  const totalCapacity = useMemo(() => {
    if (!layout || !mappingComplete) {
      return null;
    }

    if (
      !layout.tables.every((table) =>
        isValidCapacity(table.seats)
      )
    ) {
      return null;
    }

    return layout.tables.reduce(
      (total, table) =>
        total + table.seats,
      0
    );
  }, [layout, mappingComplete]);

  const occupancyRate =
    totalTables !== null &&
    totalTables > 0
      ? (
          occupiedTables.length /
          totalTables
        ) * 100
      : null;

  const seatUtilization =
    metricsReady &&
    totalGuests !== null &&
    totalCapacity !== null &&
    totalCapacity > 0
      ? (totalGuests / totalCapacity) * 100
      : null;

  const statusDistribution =
    useMemo<DistributionItem[]>(() => {
      return tableStates.map((state) => ({
        state,
        label: getTableStatusLabel(state),
        count: summary.statusCounts[state],
        color: getTableStatusColor(state),
      }));
    }, [summary.statusCounts]);

  const distributionComplete =
    metricsReady &&
    statusDistribution.every((item) =>
      isValidCount(item.count)
    ) &&
    statusDistribution.reduce(
      (total, item) => total + item.count,
      0
    ) === tables.length;

  const metrics: MetricCardProps[] = [
    {
      label: "Total tables",

      value: formatNumber(totalTables),

      description:
        totalCapacity !== null
          ? `${formatNumber(
              totalCapacity
            )} total seats`
          : "Seating capacity unavailable",

      icon: "tables",
      color: "brand",
    },

    {
      label: "Occupied tables",

      value: formatNumber(
        metricsReady
          ? occupiedTables.length
          : null
      ),

      description:
        totalTables !== null
          ? `Out of ${formatNumber(
              totalTables
            )} restaurant tables`
          : "Table information unavailable",

      icon: "occupied",
      color: "purple",
    },

    {
      label: "Available tables",

      value: formatNumber(
        metricsReady
          ? availableTables.length
          : null
      ),

      description:
        "Tables available for seating",

      icon: "available",
      color: "green",
    },

    {
      label: "Current guests",

      value: formatNumber(totalGuests),

      description:
        totalCapacity !== null
          ? `${formatNumber(
              totalCapacity
            )} total seating capacity`
          : "Seating capacity unavailable",

      icon: "guests",
      color: "blue",
    },

    {
      label: "Table occupancy",

      value: formatNumber(
        occupancyRate,
        "%"
      ),

      description:
        "Occupied tables as a share of all tables",

      icon: "occupancy",
      color: "brand",
    },

    {
      label: "Seat utilization",

      value: formatNumber(
        seatUtilization,
        "%"
      ),

      description:
        "Current guests against total seating capacity",

      icon: "guests",
      color: "neutral",
    },
  ];

  async function handleRefresh() {
    if (refreshLock.current) return;

    refreshLock.current = true;

    setRefreshing(true);
    setRefreshError("");

    try {
      await refreshLive();
    } catch {
      setRefreshError(
        "Unable to refresh restaurant information. Please try again."
      );
    } finally {
      refreshLock.current = false;
      setRefreshing(false);
    }
  }

  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0 sm:space-y-6">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="!m-0 break-words text-2xl font-semibold tracking-tight text-heading sm:text-3xl">
            Dashboard
          </h1>

          <p className="!mb-0 !mt-2 break-words text-sm leading-relaxed text-muted">
            {user?.username
              ? `Welcome, ${user.username}. `
              : ""}

            Here's an overview of your restaurant.
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <span
            role="status"
            className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium ${
              connected
                ? "border-green-100 bg-green-50 text-green-700"
                : "border-amber-100 bg-amber-50 text-amber-700"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                connected
                  ? "bg-green-500"
                  : "bg-amber-500"
              }`}
            />

            {connected
              ? "Live updates"
              : loading
                ? "Connecting..."
                : "Disconnected"}
          </span>

          {!connected && !loading && (
            <button
              type="button"
              onClick={reconnect}
              className={buttonClass}
            >
              Reconnect
            </button>
          )}

          <button
            type="button"
            disabled={
              refreshing || initialLoading
            }
            aria-busy={refreshing}
            onClick={() => void handleRefresh()}
            className={buttonClass}
          >
            <Icon
              name="refresh"
              className={`h-4 w-4 shrink-0 ${
                refreshing
                  ? "animate-spin motion-reduce:animate-none"
                  : ""
              }`}
            />

            {refreshing
              ? "Refreshing..."
              : "Refresh"}
          </button>
        </div>
      </header>

      {(error || refreshError) && (
        <div
          role="alert"
          className="flex min-w-0 items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-relaxed text-red-700"
        >
          <Icon
            name="alert"
            className="mt-0.5 h-5 w-5 shrink-0"
          />

          <p className="!m-0 min-w-0 break-words">
            {refreshError ||
              "Unable to update restaurant information."}
          </p>
        </div>
      )}

      {!connected && ready && (
        <div
          role="status"
          className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800 sm:text-sm"
        >
          Live updates are unavailable. Showing the
          latest received restaurant information.
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800 sm:text-sm"
        >
          Some restaurant table information is
          unavailable. Complete statistics cannot
          be displayed right now.
        </div>
      )}

      <section
        aria-label="Restaurant overview"
        aria-busy={initialLoading}
        className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] items-stretch gap-3 sm:gap-4"
      >
        {metrics.map((metric) => (
          <MetricCard
            key={metric.label}
            {...metric}
            loading={initialLoading}
          />
        ))}
      </section>

      <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <Panel
          title="Live table status"
          description="Current distribution of restaurant tables"
          action={
            <PageLink to="/floor">
              Live Floor
            </PageLink>
          }
        >
          <TableDistribution
            data={statusDistribution}
            total={totalTables ?? 0}
            occupancyRate={occupancyRate}
            ready={distributionComplete}
            loading={initialLoading}
          />
        </Panel>

        <Panel
          title="Service & cleaning"
          description="Current restaurant operation requirements"
          action={
            <PageLink to="/floor">
              Manage tables
            </PageLink>
          }
        >
          <OperationsOverview
            ready={ready}
            loading={initialLoading}
            connected={connected}
            serviceDue={
              ready
                ? serviceDueTables.length
                : null
            }
            cleaningRequired={
              ready
                ? cleaningTables.length
                : null
            }
            attentionTables={attentionTables}
          />
        </Panel>
      </div>

      <Panel
        title="Restaurant tables"
        description="A quick overview of current table activity"
        action={
          <PageLink to="/floor">
            View Live Floor
          </PageLink>
        }
      >
        <TableOverview
          tables={tables}
          ready={ready}
          loading={initialLoading}
        />
      </Panel>

      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 px-1 py-1 text-xs leading-relaxed text-muted">
        <div className="flex min-w-0 items-center gap-2">
          <Icon
            name="clock"
            className="h-4 w-4 shrink-0"
          />

          <span className="min-w-0 break-words">
            Last table update:{" "}
            {formatTime(lastTableUpdateAt)}
          </span>
        </div>

        <PageLink to="/analytics">
          View detailed analytics
        </PageLink>
      </div>
    </main>
  );
}

export { Dashboard as Overview };

export default Dashboard;