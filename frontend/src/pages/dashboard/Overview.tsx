import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import { api } from "../../api";
import { useAuth } from "../../hooks/useAuth";
import { useTables } from "../../hooks/useTables";
import { STATE_COLOR, STATE_LABEL } from "../../types";
import type { TableState } from "../../types/table.types";

interface DiningAnalytics {
  count: number;
  mean: number;
  median: number;
  p90: number;
}

interface HourlyAnalytics {
  hours: number[];
  overall: Record<string, number>;
  busiest_hour: number | null;
}

interface DashboardAnalytics {
  dining: DiningAnalytics | null;
  hourly: HourlyAnalytics | null;
}

const TABLE_STATES: TableState[] = [
  "FREE",
  "READY",
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
  "NEEDS_CLEARING",
];

const OCCUPIED_STATES: TableState[] = [
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
];

function formatNumber(
  value: number | null | undefined,
  suffix = ""
) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "—";
  }

  return `${value.toLocaleString("en-IN", {
    maximumFractionDigits: 1,
  })}${suffix}`;
}

function formatHour(hour: number) {
  return `${hour % 12 || 12} ${hour >= 12 ? "PM" : "AM"}`;
}

function formatTime(timestamp?: string | null) {
  if (!timestamp) return "Not received";

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
  );
}

function isDiningAnalytics(
  value: unknown
): value is DiningAnalytics {
  if (!value || typeof value !== "object") return false;

  const data = value as Partial<DiningAnalytics>;

  return [
    data.count,
    data.mean,
    data.median,
    data.p90,
  ].every(isNumber);
}

function isValidHour(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 23
  );
}

function isHourlyAnalytics(
  value: unknown
): value is HourlyAnalytics {
  if (!value || typeof value !== "object") return false;

  const data = value as Partial<HourlyAnalytics>;

  return (
    Array.isArray(data.hours) &&
    data.hours.every(isValidHour) &&
    Boolean(data.overall) &&
    typeof data.overall === "object" &&
    !Array.isArray(data.overall) &&
    Object.values(data.overall ?? {}).every(isNumber) &&
    (
      data.busiest_hour === null ||
      isValidHour(data.busiest_hour)
    )
  );
}

type IconName =
  | "tables"
  | "guests"
  | "occupancy"
  | "queue"
  | "refresh"
  | "arrow"
  | "alert"
  | "clock";

const icons: Record<IconName, ReactNode> = {
  tables: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),

  guests: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
      <path d="M16 5a3 3 0 0 1 0 6M17 15a5 5 0 0 1 4 5" />
    </>
  ),

  occupancy: (
    <>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-5 4 3 6-7" />
    </>
  ),

  queue: (
    <>
      <circle cx="5" cy="6" r="2" />
      <circle cx="5" cy="12" r="2" />
      <circle cx="5" cy="18" r="2" />
      <path d="M10 6h11M10 12h11M10 18h11" />
    </>
  ),

  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2 6" />
      <path d="M20 4v7h-7" />
    </>
  ),

  arrow: (
    <>
      <path d="M4 12h16" />
      <path d="m14 6 6 6-6 6" />
    </>
  ),

  alert: (
    <>
      <path d="m12 3 10 18H2L12 3Z" />
      <path d="M12 9v5M12 17h.01" />
    </>
  ),

  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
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
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {icons[name]}
    </svg>
  );
}

interface MetricCardProps {
  title: string;
  value: string;
  description: string;
  icon: IconName;
  color?: string;
  loading?: boolean;
}

function MetricCard({
  title,
  value,
  description,
  icon,
  color = "#f36b36",
  loading = false,
}: MetricCardProps) {
  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-neutral-500">
          {title}
        </p>

        <div
          className="flex h-11 w-11 items-center justify-center rounded-xl"
          style={{
            color,
            backgroundColor: `${color}15`,
          }}
        >
          <Icon name={icon} />
        </div>
      </div>

      {loading ? (
        <div className="mt-3 h-9 w-24 animate-pulse rounded-lg bg-neutral-100" />
      ) : (
        <p className="mt-3 text-3xl font-bold text-neutral-900">
          {value}
        </p>
      )}

      <p className="mt-2 text-xs text-neutral-500">
        {description}
      </p>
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
    <section
      className={`min-w-0 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm ${className}`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-xs text-neutral-500">
              {description}
            </p>
          )}
        </div>

        {action}
      </div>

      {children}
    </section>
  );
}

function EmptyMessage({
  message,
}: {
  message: string;
}) {
  return (
    <div className="flex min-h-[150px] items-center justify-center rounded-xl bg-neutral-50 p-5 text-center text-sm text-neutral-500">
      {message}
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-neutral-50 p-3">
      <span className="text-sm text-neutral-500">
        {label}
      </span>

      <span className="text-right text-sm font-semibold text-neutral-900">
        {value}
      </span>
    </div>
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
      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
    >
      {children}

      <Icon name="arrow" className="h-4 w-4" />
    </Link>
  );
}

function StatusBadge({
  state,
}: {
  state: TableState;
}) {
  return (
    <span
      className="rounded-lg px-2.5 py-1 text-xs font-semibold"
      style={{
        color: STATE_COLOR[state],
        backgroundColor: `${STATE_COLOR[state]}15`,
      }}
    >
      {STATE_LABEL[state]}
    </span>
  );
}

export function Overview() {
  const { user } = useAuth();

  const {
    tables,
    alerts,
    summary,
    layout,
    mappingComplete,

    queueCount,
    queue,
    queueLoading,
    queueError,
    queueDetailsCurrent,
    refreshQueue,

    connected,
    ready,
    loading,
    refreshing,
    lastTableUpdateAt,
    error,

    refresh,
    reconnect,
  } = useTables();

  const [analytics, setAnalytics] =
    useState<DashboardAnalytics>({
      dining: null,
      hourly: null,
    });

  const [analyticsLoading, setAnalyticsLoading] =
    useState(true);

  const [analyticsError, setAnalyticsError] =
    useState("");

  const [refreshKey, setRefreshKey] = useState(0);

  // Refresh historical analytics every minute.

  useEffect(() => {
    let disposed = false;
    let running = false;
    let controller: AbortController | null = null;

    async function loadAnalytics() {
      if (disposed || running) return;

      running = true;
      setAnalyticsLoading(true);

      const request = new AbortController();
      controller = request;

      const timeout = window.setTimeout(
        () => request.abort(),
        15000
      );

      try {
        const [diningResult, hourlyResult] =
          await Promise.allSettled([
            api<unknown>(
              "/api/analytics/dining-time?days=28",
              { signal: request.signal }
            ),

            api<unknown>(
              "/api/analytics/hourly?days=56",
              { signal: request.signal }
            ),
          ]);

        if (disposed) return;

        const dining =
          diningResult.status === "fulfilled" &&
          isDiningAnalytics(diningResult.value)
            ? diningResult.value
            : null;

        const hourly =
          hourlyResult.status === "fulfilled" &&
          isHourlyAnalytics(hourlyResult.value)
            ? hourlyResult.value
            : null;

        setAnalytics({ dining, hourly });

        setAnalyticsError(
          !dining || !hourly
            ? "Some historical analytics are unavailable."
            : ""
        );
      } catch {
        if (!disposed) {
          setAnalyticsError(
            "Unable to load historical analytics."
          );
        }
      } finally {
        window.clearTimeout(timeout);

        running = false;

        if (!disposed) {
          setAnalyticsLoading(false);
        }
      }
    }

    void loadAnalytics();

    const interval = window.setInterval(
      () => void loadAnalytics(),
      60000
    );

    return () => {
      disposed = true;
      controller?.abort();
      window.clearInterval(interval);
    };
  }, [refreshKey]);

  // Queue estimates are refreshed separately from live tables.

  useEffect(() => {
    void refreshQueue();

    const interval = window.setInterval(
      () => void refreshQueue(),
      15000
    );

    return () => window.clearInterval(interval);
  }, [refreshQueue]);

  function handleRefresh() {
    void refresh();
    setRefreshKey((previous) => previous + 1);
  }

  // Calculate dashboard statistics from received table data.

  const metricsReady = ready && mappingComplete;

  const occupiedTables = tables.filter((table) =>
    OCCUPIED_STATES.includes(table.state)
  );

  const availableTables = tables.filter(
    (table) =>
      table.state === "FREE" ||
      table.state === "READY"
  );

  const serviceTables = tables.filter(
    (table) =>
      table.state === "SERVICE_DUE" ||
      table.serviceDue === true
  );

  const cleaningTables = tables.filter(
    (table) => table.state === "NEEDS_CLEARING"
  );

  const attentionTables = tables.filter(
    (table) =>
      table.state === "SERVICE_DUE" ||
      table.state === "NEEDS_CLEARING" ||
      table.serviceDue === true
  );

  const guestCount = tables.reduce(
    (total, table) => total + table.guestCount,
    0
  );

  const totalCapacity =
    layout && mappingComplete
      ? layout.tables.reduce(
          (total, table) => total + table.seats,
          0
        )
      : null;

  const statusDistribution = TABLE_STATES.map((state) => ({
    state,
    label: STATE_LABEL[state],
    count: summary.statusCounts[state],
    color: STATE_COLOR[state],
  }));

  const activeAlerts = alerts
    .filter((alert) => !alert.resolved)
    .sort(
      (a, b) =>
        Date.parse(b.ts) - Date.parse(a.ts)
    );

  const dining = analytics.dining;

  const hasDiningHistory =
    dining !== null && dining.count > 0;

  const hourlyChartData = analytics.hourly
    ? analytics.hourly.hours
        .filter(
          (hour) =>
            typeof analytics.hourly?.overall[String(hour)] ===
            "number"
        )
        .map((hour) => ({
          hour: formatHour(hour),
          occupied: analytics.hourly!.overall[String(hour)],
        }))
    : [];

  const metrics: MetricCardProps[] = [
    {
      title: "Occupied Tables",
      value: ready ? String(occupiedTables.length) : "—",
      description: metricsReady
        ? `${tables.length} total restaurant tables`
        : "Received table records",
      icon: "tables",
    },
    {
      title: "Current Guests",
      value: ready ? String(guestCount) : "—",
      description:
        totalCapacity !== null
          ? `${totalCapacity} total seats`
          : "Detected guests",
      icon: "guests",
      color: "#2563eb",
    },
    {
      title: "Table Occupancy",
      value: metricsReady
        ? formatNumber(summary.occupancyRate, "%")
        : "—",
      description: metricsReady
        ? `${formatNumber(summary.seatUtilization, "%")} seat utilization`
        : "Based on matched restaurant tables",
      icon: "occupancy",
      color: "#16a34a",
    },
    {
      title: "Waiting Queue",
      value: ready ? String(queueCount) : "—",
      description: "Latest backend queue count",
      icon: "queue",
      color: "#9333ea",
    },
  ];

  const busy = refreshing || analyticsLoading;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">
      {/* Header */}

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
            Restaurant management
          </p>

          <h1 className="mt-1 text-3xl font-bold text-neutral-900">
            Dashboard Overview
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Welcome, {user?.username ?? "Manager"}.
            Monitor your restaurant operations in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ${
              connected
                ? "bg-green-50 text-green-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                connected
                  ? "bg-green-500"
                  : "bg-amber-500"
              }`}
            />

            {connected ? "Live connection" : "Disconnected"}
          </span>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
          >
            <Icon
              name="refresh"
              className={`h-4 w-4 ${busy ? "animate-spin" : ""}`}
            />

            {busy ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>

      {!connected && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
        >
          <div>
            <p className="text-sm font-semibold text-amber-800">
              Live connection unavailable
            </p>

            <p className="mt-1 text-xs text-amber-700">
              {ready
                ? "Displaying the latest received data, which may be outdated."
                : "Waiting for restaurant data."}
            </p>
          </div>

          <button
            type="button"
            onClick={reconnect}
            className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-amber-700"
          >
            Reconnect
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {ready && !mappingComplete && (
        <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700">
          Some tables could not be matched with the restaurant
          layout. Capacity and occupancy percentages are
          temporarily unavailable.
        </div>
      )}

      {/* Restaurant statistics */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <MetricCard
            key={metric.title}
            {...metric}
            loading={loading && !ready}
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel
          title="Live Table Status"
          description="Current restaurant table distribution"
          action={<PageLink to="/floor">Live floor</PageLink>}
          className="xl:col-span-2"
        >
          {!ready || tables.length === 0 ? (
            <EmptyMessage
              message={
                loading
                  ? "Loading restaurant tables..."
                  : "No live table records available."
              }
            />
          ) : (
            <>
              <div className="flex h-4 overflow-hidden rounded-full bg-neutral-100">
                {statusDistribution
                  .filter((item) => item.count > 0)
                  .map((item) => (
                    <div
                      key={item.state}
                      title={`${item.label}: ${item.count}`}
                      style={{
                        backgroundColor: item.color,
                        width: `${(item.count / tables.length) * 100}%`,
                      }}
                    />
                  ))}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {statusDistribution.map((item) => (
                  <div
                    key={item.state}
                    className="rounded-xl border border-neutral-100 bg-neutral-50 p-4"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: item.color,
                        }}
                      />

                      <span className="text-xs text-neutral-500">
                        {item.label}
                      </span>
                    </div>

                    <p className="mt-2 text-2xl font-bold text-neutral-900">
                      {item.count}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </Panel>

        <Panel
          title="Waiting Queue"
          description="Queue and table availability estimates"
        >
          <div className="rounded-xl bg-brand-50 p-4">
            <p className="text-xs font-medium text-brand-700">
              Reported queue count
            </p>

            <p className="mt-2 text-3xl font-bold text-brand-600">
              {ready ? queueCount : "—"}
            </p>
          </div>

          <div className="mt-4 space-y-3">
            <DetailRow
              label="Available tables"
              value={ready ? availableTables.length : "—"}
            />

            <DetailRow
              label="Next free table"
              value={
                connected && queueDetailsCurrent
                  ? queue?.next_free_table ?? "—"
                  : "—"
              }
            />

            <DetailRow
              label="Estimated availability"
              value={
                connected && queueDetailsCurrent
                  ? formatNumber(queue?.eta_minutes, " min")
                  : "—"
              }
            />
          </div>

          {queueLoading && (
            <p className="mt-3 text-xs text-neutral-500">
              Updating queue estimates...
            </p>
          )}

          {queueError && (
            <p className="mt-3 text-xs text-red-600">
              {queueError}
            </p>
          )}

          <p className="mt-4 text-xs leading-relaxed text-neutral-500">
            Availability estimates are not guaranteed waiting
            times. Queue counts depend on recent backend
            heartbeat data.
          </p>
        </Panel>
      </div>

      {/* Historical analytics */}

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel
          title="Hourly Occupancy"
          description="Historical average occupied tables by hour"
          action={
            <PageLink to="/analytics">
              View analytics
            </PageLink>
          }
          className="xl:col-span-2"
        >
          {hourlyChartData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={hourlyChartData}>
                  <CartesianGrid
                    stroke="#eeeeee"
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="hour"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 11,
                      fill: "#737373",
                    }}
                  />

                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fontSize: 11,
                      fill: "#737373",
                    }}
                  />

                  <Tooltip
                    cursor={{ fill: "#fff7ed" }}
                    contentStyle={{
                      background: "#ffffff",
                      borderRadius: 12,
                      border: "1px solid #e5e5e5",
                      color: "#171717",
                      fontSize: 12,
                    }}
                  />

                  <Bar
                    dataKey="occupied"
                    name="Average occupied tables"
                    fill="#f36b36"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={35}
                  />
                </BarChart>
              </ResponsiveContainer>

              <p className="mt-3 text-xs text-neutral-500">
                Historical busiest hour:{" "}

                <strong className="text-neutral-900">
                  {analytics.hourly?.busiest_hour != null
                    ? formatHour(analytics.hourly.busiest_hour)
                    : "Unavailable"}
                </strong>
              </p>
            </>
          ) : (
            <EmptyMessage
              message={
                analyticsLoading
                  ? "Loading historical occupancy..."
                  : "No historical occupancy records available."
              }
            />
          )}
        </Panel>

        <Panel
          title="Dining Performance"
          description="Recorded dining durations over the last 28 days"
        >
          <div className="space-y-3">
            <DetailRow
              label="Average dining time"
              value={
                hasDiningHistory
                  ? formatNumber(dining?.mean, " min")
                  : "—"
              }
            />

            <DetailRow
              label="Median dining time"
              value={
                hasDiningHistory
                  ? formatNumber(dining?.median, " min")
                  : "—"
              }
            />

            <DetailRow
              label="90th percentile"
              value={
                hasDiningHistory
                  ? formatNumber(dining?.p90, " min")
                  : "—"
              }
            />

            <DetailRow
              label="Recorded visits"
              value={formatNumber(dining?.count)}
            />
          </div>

          {!hasDiningHistory && !analyticsLoading && (
            <p className="mt-4 text-xs text-neutral-500">
              Insufficient recorded dining history.
            </p>
          )}
        </Panel>
      </div>

      {analyticsError && (
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs text-amber-700">
          {analyticsError}
        </div>
      )}

      {/* Service requirements */}

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel
          title="Tables Requiring Attention"
          description="Current service and cleaning requirements"
          action={
            <PageLink to="/floor">
              Manage tables
            </PageLink>
          }
        >
          {!ready ? (
            <EmptyMessage message="Waiting for restaurant data." />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                  <p className="text-xs font-semibold text-red-600">
                    Service required
                  </p>

                  <p className="mt-2 text-3xl font-bold text-red-700">
                    {serviceTables.length}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">
                  <p className="text-xs font-semibold text-amber-700">
                    Cleaning required
                  </p>

                  <p className="mt-2 text-3xl font-bold text-amber-700">
                    {cleaningTables.length}
                  </p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-neutral-100">
                {attentionTables.slice(0, 6).map((table) => (
                  <div
                    key={table.id}
                    className="flex items-center justify-between gap-3 py-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        {table.name ?? table.id}
                      </p>

                      <p className="mt-1 text-xs text-neutral-500">
                        {table.waiter
                          ? `Waiter: ${table.waiter}`
                          : "No assigned waiter"}
                      </p>
                    </div>

                    <StatusBadge state={table.state} />
                  </div>
                ))}
              </div>

              {attentionTables.length === 0 && (
                <p className="mt-4 text-sm text-neutral-500">
                  No tables currently require attention.
                </p>
              )}
            </>
          )}
        </Panel>

        <Panel
          title="Active Alerts"
          description="Unresolved restaurant notifications"
          action={
            <span className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">
              {ready ? activeAlerts.length : "—"} active
            </span>
          }
        >
          {!ready || activeAlerts.length === 0 ? (
            <EmptyMessage
              message={
                ready
                  ? "No active alerts."
                  : "Waiting for alert data."
              }
            />
          ) : (
            <div className="space-y-3">
              {activeAlerts.slice(0, 6).map((alert) => {
                const color =
                  alert.level === "critical"
                    ? "bg-red-50 text-red-600"
                    : alert.level === "warning"
                    ? "bg-amber-50 text-amber-600"
                    : "bg-blue-50 text-blue-600";

                return (
                  <article
                    key={alert.id}
                    className="flex items-start gap-3 rounded-xl border border-neutral-100 p-3"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${color}`}
                    >
                      <Icon name="alert" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-medium text-neutral-900">
                        {alert.message}
                      </p>

                      <p className="mt-1 text-xs text-neutral-500">
                        {alert.table_id
                          ? `${alert.table_id} · `
                          : ""}

                        {formatTime(alert.ts)}
                      </p>
                    </div>

                    <span className="text-[10px] font-semibold uppercase text-neutral-500">
                      {alert.level}
                    </span>
                  </article>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 py-4 text-xs text-neutral-500">
        <div className="flex items-center gap-2">
          <Icon name="clock" className="h-4 w-4" />

          Last table update: {formatTime(lastTableUpdateAt)}
        </div>

        <PageLink to="/spatial">
          Open 3D restaurant view
        </PageLink>
      </footer>
    </div>
  );
}

export default Overview;