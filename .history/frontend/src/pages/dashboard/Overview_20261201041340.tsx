import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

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

import {
  STATE_COLOR,
  STATE_LABEL,
} from "../../types";

import type {
  TableState,
} from "../../types/table.types";


// Backend analytics response types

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


// Formatting helpers

function formatNumber(
  value: number | null | undefined,
  suffix = ""
): string {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return `${value.toLocaleString("en-IN", {
    maximumFractionDigits: 1,
  })}${suffix}`;
}

function formatHour(hour: number): string {
  const period = hour >= 12
    ? "PM"
    : "AM";

  return `${hour % 12 || 12} ${period}`;
}

function formatTime(
  timestamp?: string | null
): string {
  if (!timestamp) {
    return "Not received";
  }

  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}


// Dashboard icons

type DashboardIcon =
  | "tables"
  | "guests"
  | "occupancy"
  | "queue"
  | "refresh"
  | "arrow"
  | "alert"
  | "clock";

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: DashboardIcon;
  className?: string;
}) {
  const paths: Record<
    DashboardIcon,
    React.ReactNode
  > = {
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
      {paths[name]}
    </svg>
  );
}


// Dashboard metric card

interface MetricCardProps {
  title: string;
  value: string;
  description: string;
  icon: DashboardIcon;
  loading?: boolean;
  color?: string;
}

function MetricCard({
  title,
  value,
  description,
  icon,
  loading = false,
  color = "#f36b36",
}: MetricCardProps) {
  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between gap-3">

        <span className="text-sm font-medium text-gray-500">
          {title}
        </span>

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
        <div className="mt-3 h-9 w-24 animate-pulse rounded-lg bg-gray-100" />
      ) : (
        <div className="mt-3 text-3xl font-bold tracking-tight text-gray-900">
          {value}
        </div>
      )}

      <p className="mt-2 text-xs leading-relaxed text-gray-500">
        {description}
      </p>

    </article>
  );
}


// Reusable dashboard panel

interface PanelProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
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
      className={[
        "min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm",
        className,
      ].join(" ")}
    >

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">

        <div>

          <h2 className="text-base font-bold text-gray-900">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-xs leading-relaxed text-gray-500">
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


// Empty data state

function EmptyMessage({
  message,
}: {
  message: string;
}) {
  return (
    <div className="flex min-h-[150px] items-center justify-center rounded-xl bg-gray-50 p-5 text-center text-sm text-gray-500">
      {message}
    </div>
  );
}


// Validate analytics responses

function isDiningAnalytics(
  value: unknown
): value is DiningAnalytics {
  if (!value || typeof value !== "object") {
    return false;
  }

  const data =
    value as Partial<DiningAnalytics>;

  return [
    data.count,
    data.mean,
    data.median,
    data.p90,
  ].every(
    (number) =>
      typeof number === "number" &&
      Number.isFinite(number) &&
      number >= 0
  );
}

function isHourlyAnalytics(
  value: unknown
): value is HourlyAnalytics {
  if (!value || typeof value !== "object") {
    return false;
  }

  const data =
    value as Partial<HourlyAnalytics>;

  return (
    Array.isArray(data.hours) &&

    data.hours.every(
      (hour) =>
        Number.isInteger(hour) &&
        hour >= 0 &&
        hour <= 23
    ) &&

    Boolean(data.overall) &&

    typeof data.overall === "object" &&

    Object.values(data.overall ?? {}).every(
      (number) =>
        typeof number === "number" &&
        Number.isFinite(number) &&
        number >= 0
    ) &&

    (
      data.busiest_hour === null ||
      (
        typeof data.busiest_hour === "number" &&
        Number.isInteger(data.busiest_hour) &&
        data.busiest_hour >= 0 &&
        data.busiest_hour <= 23
      )
    )
  );
}


// Main dashboard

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


  // Historical analytics

  const [
    analytics,
    setAnalytics,
  ] = useState<DashboardAnalytics>({
    dining: null,
    hourly: null,
  });

  const [
    analyticsLoading,
    setAnalyticsLoading,
  ] = useState(true);

  const [
    analyticsError,
    setAnalyticsError,
  ] = useState<string | null>(null);

  const [
    analyticsRefreshKey,
    setAnalyticsRefreshKey,
  ] = useState(0);


  // Load analytics on mount and refresh every minute.

  useEffect(() => {
    let disposed = false;
    let running = false;

    let controller: AbortController | null =
      null;

    async function loadAnalytics() {
      if (disposed || running) {
        return;
      }

      running = true;

      const requestController =
        new AbortController();

      controller = requestController;

      setAnalyticsLoading(true);

      const timeout = window.setTimeout(
        () => requestController.abort(),
        15000
      );

      try {
        const [
          diningResult,
          hourlyResult,
        ] = await Promise.allSettled([
          api<unknown>(
            "/api/analytics/dining-time?days=28",
            {
              signal:
                requestController.signal,
            }
          ),

          api<unknown>(
            "/api/analytics/hourly?days=56",
            {
              signal:
                requestController.signal,
            }
          ),
        ]);

        if (disposed) {
          return;
        }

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

        setAnalytics({
          dining,
          hourly,
        });

        setAnalyticsError(
          !dining || !hourly
            ? "Some historical analytics are unavailable."
            : null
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
      () => {
        void loadAnalytics();
      },
      60000
    );

    return () => {
      disposed = true;

      controller?.abort();

      window.clearInterval(interval);
    };

  }, [analyticsRefreshKey]);


  // Refresh queue estimates periodically.

  useEffect(() => {
    void refreshQueue();

    const interval = window.setInterval(
      () => {
        void refreshQueue();
      },
      15000
    );

    return () => {
      window.clearInterval(interval);
    };

  }, [refreshQueue]);


  // Dashboard refresh

  const handleRefresh = useCallback(() => {
    void refresh();

    setAnalyticsRefreshKey(
      (previous) => previous + 1
    );
  }, [refresh]);


  // Actual restaurant metrics

  const metricsReady =
    ready && mappingComplete;
const dashboardStats = useMemo(() => {
  return {
    total: tables.length,

    occupied: tables.filter(
      (table) =>
        table.state === "OCCUPIED" ||
        table.state === "SERVICE_DUE" ||
        table.state === "EATING"
    ).length,

    guests: tables.reduce(
      (total, table) => total + table.guestCount,
      0
    ),

    available: tables.filter(
      (table) =>
        table.state === "FREE" ||
        table.state === "READY"
    ).length,

    service: tables.filter(
      (table) =>
        table.state === "SERVICE_DUE" ||
        table.serviceDue === true
    ).length,

    cleaning: tables.filter(
      (table) =>
        table.state === "NEEDS_CLEARING"
    ).length,

    attention: tables.filter(
      (table) =>
        table.state === "SERVICE_DUE" ||
        table.state === "NEEDS_CLEARING" ||
        table.serviceDue === true
    ).length,
  };
}, [tables]);
  const totalCapacity = useMemo(() => {
    if (!layout || !mappingComplete) {
      return null;
    }

    return layout.tables.reduce(
      (total, table) =>
        total + table.seats,
      0
    );

  }, [layout, mappingComplete]);

  const occupancyRate =
    metricsReady
      ? summary.occupancyRate
      : null;

  const seatUtilization =
    metricsReady
      ? summary.seatUtilization
      : null;


  // Current table state distribution

  const statusDistribution = useMemo(() => {
    const states: TableState[] = [
      "FREE",
      "READY",
      "OCCUPIED",
      "SERVICE_DUE",
      "EATING",
      "NEEDS_CLEARING",
    ];

    return states.map((state) => ({
      state,

      label: STATE_LABEL[state],

      count: summary.statusCounts[state],

      color: STATE_COLOR[state],
    }));

  }, [summary.statusCounts]);


  // Active backend alerts

  const activeAlerts = useMemo(() => {
    return alerts
      .filter((alert) => !alert.resolved)
      .sort(
        (first, second) =>
          Date.parse(second.ts) -
          Date.parse(first.ts)
      );

  }, [alerts]);


  // Historical hourly occupancy chart

  const hourlyChartData = useMemo(() => {
    if (!analytics.hourly) {
      return [];
    }

    const {
      hours,
      overall,
    } = analytics.hourly;

    return hours
      .filter(
        (hour) =>
          typeof overall[String(hour)] ===
          "number"
      )
      .map((hour) => ({
        hour: formatHour(hour),

        occupied:
          overall[String(hour)],
      }));

  }, [analytics.hourly]);

  const dining = analytics.dining;

  const hasDiningHistory =
    dining !== null &&
    dining.count > 0;


  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6">


      {/* Dashboard header */}

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="text-xs font-semibold uppercase tracking-wider text-orange-600">
            Restaurant management
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Dashboard Overview
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Welcome, {user?.username ?? "Manager"}.
            Monitor your restaurant operations in real time.
          </p>

        </div>

        <div className="flex flex-wrap items-center gap-3">

          <div
            className={[
              "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold",

              connected
                ? "border-green-100 bg-green-50 text-green-700"
                : "border-amber-100 bg-amber-50 text-amber-700",
            ].join(" ")}
          >

            <span
              className={[
                "h-2 w-2 rounded-full",

                connected
                  ? "bg-green-500"
                  : "bg-amber-500",
              ].join(" ")}
            />

            {connected
              ? "Live connection"
              : "Disconnected"}

          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >

            <Icon
              name="refresh"
              className={[
                "h-4 w-4",

                refreshing
                  ? "animate-spin"
                  : "",
              ].join(" ")}
            />

            {refreshing
              ? "Refreshing..."
              : "Refresh"}

          </button>

        </div>

      </header>


      {/* Connection warning */}

      {!connected && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
        >

          <div className="flex items-start gap-3">

            <Icon
              name="alert"
              className="h-5 w-5 shrink-0 text-amber-600"
            />

            <div>

              <p className="text-sm font-semibold text-amber-800">
                Live connection unavailable
              </p>

              <p className="mt-1 text-xs text-amber-700">
                {ready
                  ? "Displaying the last received restaurant data."
                  : "Waiting for restaurant data."}
              </p>

            </div>

          </div>

          <button
            type="button"
            onClick={reconnect}
            className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-amber-700"
          >
            Reconnect
          </button>

        </div>
      )}


      {/* Backend error */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}


      {/* Layout mapping warning */}

      {ready && !mappingComplete && (
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-700">
          Some live tables could not be matched with the restaurant layout. Capacity and occupancy percentages are temporarily unavailable.
        </div>
      )}


      {/* Primary statistics */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          title="Occupied Tables"
          value={
            ready
              ? String(dashboardStats.occupied)
              : "—"
          }
          description={
            metricsReady
              ? `${dashboardStats.total} total restaurant tables`
              : "Received table records"
          }
          icon="tables"
          loading={loading && !ready}
        />

        <MetricCard
          title="Current Guests"
          value={
            ready
              ? String(dashboardStats.guests)
              : "—"
          }
          description={
            totalCapacity !== null
              ? `${totalCapacity} total seats`
              : "Detected guests"
          }
          icon="guests"
          color="#2563eb"
          loading={loading && !ready}
        />

        <MetricCard
          title="Table Occupancy"
          value={formatNumber(
            occupancyRate,
            "%"
          )}
          description={
            seatUtilization !== null
              ? `${seatUtilization}% seat utilization`
              : "Based on matched restaurant tables"
          }
          icon="occupancy"
          color="#16a34a"
          loading={loading && !ready}
        />

        <MetricCard
          title="Waiting Queue"
          value={
            ready
              ? String(queueCount)
              : "—"
          }
          description="Latest backend queue count"
          icon="queue"
          color="#9333ea"
          loading={loading && !ready}
        />

      </div>


      {/* Operational overview */}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">

        <Panel
          title="Live Table Status"
          description="Current restaurant table distribution"
          className="xl:col-span-2"
          action={
            <Link
              to="/floor"
              className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
            >
              Live floor
              <Icon
                name="arrow"
                className="h-4 w-4"
              />
            </Link>
          }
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

              {/* State distribution bar */}

              <div
                className="flex h-4 overflow-hidden rounded-full bg-gray-100"
                aria-label="Table state distribution"
              >

                {statusDistribution
                  .filter(
                    (item) => item.count > 0
                  )
                  .map((item) => (
                    <div
                      key={item.state}
                      title={`${item.label}: ${item.count}`}
                      style={{
                        backgroundColor:
                          item.color,

                        width: `${
                          item.count /
                          dashboardStats.total *
                          100
                        }%`,
                      }}
                    />
                  ))}

              </div>


              {/* Status cards */}

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">

                {statusDistribution.map(
                  (item) => (
                    <div
                      key={item.state}
                      className="rounded-xl border border-gray-100 bg-gray-50 p-3"
                    >

                      <div className="flex items-center gap-2">

                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              item.color,
                          }}
                        />

                        <span className="text-xs text-gray-500">
                          {item.label}
                        </span>

                      </div>

                      <div className="mt-2 text-xl font-bold text-gray-900">
                        {item.count}
                      </div>

                    </div>
                  )
                )}

              </div>

            </>
          )}

        </Panel>


        {/* Queue overview */}

        <Panel
          title="Waiting Queue"
          description="Backend queue and availability estimates"
        >

          <div className="rounded-xl bg-orange-50 p-4">

            <span className="text-xs font-medium text-orange-700">
              Reported queue count
            </span>

            <div className="mt-2 text-3xl font-bold text-orange-600">
              {ready ? queueCount : "—"}
            </div>

          </div>

          <div className="mt-4 space-y-4">

            <div className="flex items-center justify-between gap-3">

              <span className="text-sm text-gray-500">
                Available tables
              </span>

              <span className="text-sm font-bold text-green-600">
                {ready
                  ? dashboardStats.available
                  : "—"}
              </span>

            </div>

            <div className="flex items-center justify-between gap-3">

              <span className="text-sm text-gray-500">
                Next free table
              </span>

              <span className="text-sm font-semibold text-gray-900">
                {connected &&
                queueDetailsCurrent
                  ? queue?.next_free_table ?? "—"
                  : "—"}
              </span>

            </div>

            <div className="flex items-center justify-between gap-3">

              <span className="text-sm text-gray-500">
                Estimated availability
              </span>

              <span className="text-sm font-semibold text-gray-900">
                {connected &&
                queueDetailsCurrent
                  ? formatNumber(
                      queue?.eta_minutes,
                      " min"
                    )
                  : "—"}
              </span>

            </div>

          </div>

          {queueLoading && (
            <p className="mt-4 text-xs text-gray-500">
              Updating queue estimates...
            </p>
          )}

          {queueError && (
            <p className="mt-4 text-xs text-red-600">
              {queueError}
            </p>
          )}

          <p className="mt-4 text-xs leading-relaxed text-gray-400">
            Availability estimates are not guaranteed waiting times.
            Queue counts depend on recent backend heartbeat data.
          </p>

        </Panel>

      </div>


      {/* Historical analytics */}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">

        <Panel
          title="Hourly Occupancy"
          description="Average occupied tables by hour over the historical reporting period"
          className="xl:col-span-2"
          action={
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600"
            >
              View analytics

              <Icon
                name="arrow"
                className="h-4 w-4"
              />
            </Link>
          }
        >

          {hourlyChartData.length > 0 ? (
            <>

              <div className="h-[280px] w-full min-w-0">

                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >

                  <BarChart
                    data={hourlyChartData}
                    margin={{
                      top: 10,
                      right: 10,
                      left: -15,
                      bottom: 5,
                    }}
                  >

                    <CartesianGrid
                      stroke="#f0f0f0"
                      strokeDasharray="4 4"
                      vertical={false}
                    />

                    <XAxis
                      dataKey="hour"
                      axisLine={false}
                      tickLine={false}
                      tick={{
                        fontSize: 10,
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
                      cursor={{
                        fill: "#fff7ed",
                      }}
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #e5e7eb",
                        fontSize: 12,
                      }}
                    />

                    <Bar
                      dataKey="occupied"
                      name="Average occupied tables"
                      fill="#f36b36"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={35}
                    />

                  </BarChart>

                </ResponsiveContainer>

              </div>

              <p className="mt-3 text-xs text-gray-500">
                Historical busiest hour:{" "}

                <strong className="text-gray-800">
                  {analytics.hourly?.busiest_hour != null
                    ? formatHour(
                        analytics.hourly.busiest_hour
                      )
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


        {/* Dining time analytics */}

        <Panel
          title="Dining Performance"
          description="Recorded dining durations from the last 28 days"
        >

          <div className="space-y-3">

            {[
              {
                label: "Average dining time",

                value: hasDiningHistory
                  ? formatNumber(
                      dining?.mean,
                      " min"
                    )
                  : "—",
              },

              {
                label: "Median dining time",

                value: hasDiningHistory
                  ? formatNumber(
                      dining?.median,
                      " min"
                    )
                  : "—",
              },

              {
                label: "90th percentile",

                value: hasDiningHistory
                  ? formatNumber(
                      dining?.p90,
                      " min"
                    )
                  : "—",
              },

              {
                label: "Recorded visits",

                value: formatNumber(
                  dining?.count
                ),
              },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 p-3"
              >

                <span className="text-xs text-gray-500">
                  {item.label}
                </span>

                <span className="text-sm font-bold text-gray-900">
                  {item.value}
                </span>

              </div>
            ))}

          </div>

          {!hasDiningHistory && !analyticsLoading && (
            <p className="mt-4 text-xs text-gray-500">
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


      {/* Service requirements and active alerts */}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">

        <Panel
          title="Tables Requiring Attention"
          description="Current service and cleaning requirements"
          action={
            <Link
              to="/floor"
              className="text-xs font-semibold text-orange-600"
            >
              Manage tables
            </Link>
          }
        >

          {!ready ? (
            <EmptyMessage
              message="Waiting for restaurant data."
            />
          ) : (
            <>

              <div className="grid grid-cols-2 gap-3">

                <div className="rounded-xl border border-red-100 bg-red-50 p-4">

                  <span className="text-xs font-semibold text-red-600">
                    Service required
                  </span>

                  <div className="mt-2 text-2xl font-bold text-red-700">
                    {dashboardStats.service}
                  </div>

                </div>

                <div className="rounded-xl border border-amber-100 bg-amber-50 p-4">

                  <span className="text-xs font-semibold text-amber-700">
                    Cleaning required
                  </span>

                  <div className="mt-2 text-2xl font-bold text-amber-700">
                    {dashboardStats.cleaning}
                  </div>

                </div>

              </div>

              <div className="mt-4 divide-y divide-gray-100">

                {tables
                  .filter(
                    (table) =>
                      table.state === "SERVICE_DUE" ||
                      table.state === "NEEDS_CLEARING" ||
                      table.serviceDue === true
                  )
                  .slice(0, 6)
                  .map((table) => (
                    <div
                      key={table.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >

                      <div>

                        <p className="text-sm font-semibold text-gray-900">
                          {table.name ?? table.id}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {table.waiter
                            ? `Waiter: ${table.waiter}`
                            : "No assigned waiter"}
                        </p>

                      </div>

                      <span
                        className="rounded-lg px-2 py-1 text-xs font-semibold"
                        style={{
                          color:
                            STATE_COLOR[table.state],

                          backgroundColor:
                            `${STATE_COLOR[table.state]}15`,
                        }}
                      >
                        {STATE_LABEL[table.state]}
                      </span>

                    </div>
                  ))}

              </div>

              {dashboardStats   .attention === 0 && (
                <p className="mt-4 text-sm text-gray-500">
                  No tables currently require attention.
                </p>
              )}

            </>
          )}

        </Panel>


        {/* Actual backend alerts */}

        <Panel
          title="Active Alerts"
          description="Unresolved restaurant monitoring notifications"
          action={
            <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600">
              {ready
                ? activeAlerts.length
                : "—"} active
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

              {activeAlerts
                .slice(0, 6)
                .map((alert) => {
                  const critical =
                    alert.level === "critical";

                  const warning =
                    alert.level === "warning";

                  return (
                    <article
                      key={alert.id}
                      className="flex items-start gap-3 rounded-xl border border-gray-100 p-3"
                    >

                      <div
                        className={[
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",

                          critical
                            ? "bg-red-50 text-red-600"
                            : warning
                              ? "bg-amber-50 text-amber-600"
                              : "bg-blue-50 text-blue-600",
                        ].join(" ")}
                      >

                        <Icon
                          name="alert"
                          className="h-4 w-4"
                        />

                      </div>

                      <div className="min-w-0 flex-1">

                        <p className="break-words text-sm font-semibold text-gray-800">
                          {alert.message}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {alert.table_id
                            ? `${alert.table_id} · `
                            : ""}

                          {formatTime(alert.ts)}
                        </p>

                      </div>

                      <span className="text-[10px] font-semibold uppercase text-gray-500">
                        {alert.level}
                      </span>

                    </article>
                  );
                })}

            </div>
          )}

        </Panel>

      </div>


      {/* Dashboard footer */}

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 py-4 text-xs text-gray-500">

        <div className="flex items-center gap-2">

          <Icon
            name="clock"
            className="h-4 w-4"
          />

          Last table update:{" "}
          {formatTime(lastTableUpdateAt)}

        </div>

        <Link
          to="/spatial"
          className="inline-flex items-center gap-2 font-semibold text-orange-600"
        >
          Open 3D restaurant view

          <Icon
            name="arrow"
            className="h-4 w-4"
          />

        </Link>

      </footer>

    </div>
  );
}

export default Overview;