import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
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
  PieChart,
  Pie,
  Cell,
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

const tableStates: TableState[] = [
  "FREE",
  "READY",
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
  "NEEDS_CLEARING",
];

const refreshClass =
  "!m-0 inline-flex items-center justify-center gap-2 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2.5 text-sm font-medium !text-neutral-700 !shadow-none hover:!bg-neutral-100 disabled:opacity-50";

function formatNumber(
  value: number | null | undefined,
  suffix = ""
) {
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

function formatHour(hour: number) {
  return `${hour % 12 || 12} ${hour >= 12 ? "PM" : "AM"}`;
}

function formatTime(value?: string | null) {
  if (!value) return "Not received";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
}

function isDiningAnalytics(
  value: unknown
): value is DiningAnalytics {
  if (!value || typeof value !== "object") {
    return false;
  }

  const data = value as Partial<DiningAnalytics>;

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

  const data = value as Partial<HourlyAnalytics>;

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
    !Array.isArray(data.overall) &&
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


// Dashboard icons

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
      <path d="M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 3 5v3" />
    </>
  ),

  occupancy: (
    <>
      <path d="M3 3v18h18M7 16l5-6 4 3 5-8" />
    </>
  ),

  queue: (
    <>
      <circle cx="5" cy="5" r="2" />
      <circle cx="5" cy="12" r="2" />
      <circle cx="5" cy="19" r="2" />
      <path d="M11 5h10M11 12h10M11 19h10" />
    </>
  ),

  refresh: (
    <>
      <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
    </>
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

  arrow: (
    <path d="M4 12h16m-6-6 6 6-6 6" />
  ),
};

type IconName = keyof typeof icons;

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


// Reusable dashboard components

function MetricCard({
  label,
  value,
  description,
  icon,
  color,
}: {
  label: string;
  value: string;
  description: string;
  icon: IconName;
  color: string;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="!m-0 text-[13px] font-medium text-neutral-500">
          {label}
        </p>

        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: `${color}12`,
            color,
          }}
        >
          <Icon name={icon} />
        </div>
      </div>

      <p className="!mb-0 !mt-2 text-3xl font-bold tracking-tight text-neutral-900">
        {value}
      </p>

      <p className="!mb-0 !mt-2 text-xs leading-relaxed text-neutral-500">
        {description}
      </p>
    </article>
  );
}

function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}
    >
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="!m-0 text-base font-semibold text-neutral-900">
            {title}
          </h2>

          {description && (
            <p className="!mb-0 !mt-1 text-xs leading-relaxed text-neutral-500">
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
      className="inline-flex items-center gap-1 text-xs font-semibold !text-orange-600 !no-underline hover:underline"
    >
      {children}
      <Icon name="arrow" className="h-4 w-4" />
    </Link>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <span className="text-xs text-neutral-500 sm:text-sm">
        {label}
      </span>

      <span className="min-w-0 break-words text-right text-sm font-semibold text-neutral-900">
        {value}
      </span>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[130px] items-center justify-center rounded-xl bg-neutral-50 p-4 text-center text-sm text-neutral-500">
      {message}
    </div>
  );
}

function StatusBadge({ state }: { state: TableState }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold"
      style={{
        backgroundColor: `${STATE_COLOR[state]}15`,
        color: STATE_COLOR[state],
      }}
    >
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: STATE_COLOR[state] }}
      />

      {STATE_LABEL[state]}
    </span>
  );
}


// Main dashboard

export function Dashboard() {
  const { user } = useAuth();

  const {
    tables,
    layout,
    alerts,
    summary,
    mappingComplete,

    occupiedTables,
    availableTables,
    cleaningTables,
    serviceDueTables,
    attentionTables,

    queue,
    queueCount,
    queueLoading,
    queueError,
    queueDetailsCurrent,
    refreshQueue,

    ready,
    connected,
    loading,
    refreshing,
    error,
    lastTableUpdateAt,

    refresh,
    reconnect,
  } = useTables();

  const [dining, setDining] =
    useState<DiningAnalytics | null>(null);

  const [hourly, setHourly] =
    useState<HourlyAnalytics | null>(null);

  const [analyticsLoading, setAnalyticsLoading] =
    useState(true);

  const [analyticsError, setAnalyticsError] =
    useState("");

  const [refreshKey, setRefreshKey] =
    useState(0);


  // Refresh historical reports without opening
  // another WebSocket connection.

  useEffect(() => {
    let disposed = false;
    let running = false;

    let controller: AbortController | null = null;

    async function loadAnalytics() {
      if (disposed || running) return;

      running = true;

      const request = new AbortController();
      controller = request;

      setAnalyticsLoading(true);
      setAnalyticsError("");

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

        const diningData =
          diningResult.status === "fulfilled" &&
          isDiningAnalytics(diningResult.value)
            ? diningResult.value
            : null;

        const hourlyData =
          hourlyResult.status === "fulfilled" &&
          isHourlyAnalytics(hourlyResult.value)
            ? hourlyResult.value
            : null;

        setDining(diningData);
        setHourly(hourlyData);

        if (!diningData || !hourlyData) {
          setAnalyticsError(
            "Some historical analytics are unavailable."
          );
        }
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

    const timer = window.setInterval(
      () => void loadAnalytics(),
      60000
    );

    return () => {
      disposed = true;

      controller?.abort();

      window.clearInterval(timer);
    };
  }, [refreshKey]);


  // Queue estimates change as visits progress.

  useEffect(() => {
    void refreshQueue();

    const timer = window.setInterval(
      () => void refreshQueue(),
      15000
    );

    return () => window.clearInterval(timer);
  }, [refreshQueue]);


  // Restaurant metrics come from the live provider.

  const metricsReady = ready && mappingComplete;

  const totalGuests = useMemo(
    () =>
      tables.reduce(
        (total, table) => total + table.guestCount,
        0
      ),
    [tables]
  );

  const totalCapacity =
    layout && mappingComplete
      ? layout.tables.reduce(
          (total, table) => total + table.seats,
          0
        )
      : null;

  const occupancyRate =
    metricsReady ? summary.occupancyRate : null;

  const seatUtilization =
    metricsReady ? summary.seatUtilization : null;

  const currentQueueEstimate =
    connected && queueDetailsCurrent
      ? queue
      : null;

  const statusDistribution = useMemo(
    () =>
      tableStates.map((state) => ({
        state,
        label: STATE_LABEL[state],
        count: summary.statusCounts[state],
        color: STATE_COLOR[state],
      })),
    [summary.statusCounts]
  );

  const chartData = statusDistribution.filter(
    (item) => item.count > 0
  );

  const activeAlerts = useMemo(
    () =>
      alerts
        .filter((alert) => !alert.resolved)
        .sort(
          (a, b) =>
            (Date.parse(b.ts) || 0) -
            (Date.parse(a.ts) || 0)
        ),
    [alerts]
  );

  const hourlyChartData = useMemo(() => {
    if (!hourly) return [];

    return hourly.hours
      .filter((hour) =>
        Number.isFinite(hourly.overall[String(hour)])
      )
      .map((hour) => ({
        hour: formatHour(hour),
        occupied: hourly.overall[String(hour)],
      }));
  }, [hourly]);

  const hasDiningHistory =
    dining !== null && dining.count > 0;

  const busy = refreshing || analyticsLoading;


  function handleRefresh() {
    if (refreshing) return;

    void refresh();
    setRefreshKey((previous) => previous + 1);
  }


  return (
    <main className="!m-0 mx-auto w-full min-w-0 !max-w-none space-y-5 !p-0">

      {/* Dashboard heading */}

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="!m-0 text-[11px] font-semibold uppercase tracking-wider text-orange-600">
            Restaurant workspace
          </p>

          <h1 className="!mb-0 !mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Dashboard
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Welcome, {user?.username ?? "Manager"}.
            Here is your restaurant's current activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            role="status"
            className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${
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

            {connected ? "Live updates" : "Disconnected"}
          </span>

          {!connected && (
            <button
              type="button"
              onClick={reconnect}
              className={refreshClass}
            >
              Reconnect
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleRefresh}
            className={refreshClass}
          >
            <Icon
              name="refresh"
              className={`h-4 w-4 ${
                busy ? "animate-spin" : ""
              }`}
            />

            {busy ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>


      {/* Connection and data integrity warnings */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!connected && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          Live updates are unavailable. Displayed information
          may be outdated.
        </div>
      )}

      {ready && !mappingComplete && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          Restaurant layout mapping is incomplete.
          Aggregate metrics are temporarily unavailable.
        </div>
      )}


      {/* Compact responsive statistics */}

      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          label="Occupied tables"
          value={
            metricsReady
              ? String(occupiedTables.length)
              : "—"
          }
          description={
            metricsReady
              ? `${tables.length} total restaurant tables`
              : "Awaiting table information"
          }
          icon="tables"
          color="#f36b36"
        />

        <MetricCard
          label="Current guests"
          value={
            metricsReady
              ? String(totalGuests)
              : "—"
          }
          description={
            totalCapacity !== null
              ? `${totalCapacity} total seats`
              : "Seating capacity unavailable"
          }
          icon="guests"
          color="#2563eb"
        />

        <MetricCard
          label="Table occupancy"
          value={formatNumber(occupancyRate, "%")}
          description={
            seatUtilization !== null
              ? `${formatNumber(seatUtilization, "%")} seat utilization`
              : "Utilization unavailable"
          }
          icon="occupancy"
          color="#16a34a"
        />

        <MetricCard
          label="Waiting queue"
          value={ready ? String(queueCount) : "—"}
          description="Latest received queue count"
          icon="queue"
          color="#9333ea"
        />

      </div>


      {/* Table occupancy and queue information */}

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">

        <Panel
          title="Live Table Status"
          description="Current restaurant table distribution"
          action={
            <PageLink to="/floor">
              Live floor
            </PageLink>
          }
        >
          {!metricsReady ? (
            <EmptyState
              message={
                loading
                  ? "Loading table information..."
                  : "Complete table information is unavailable."
              }
            />
          ) : (
            <div className="grid min-w-0 grid-cols-1 items-center gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">

              <div className="relative h-[210px] min-w-0">

                {chartData.length > 0 ? (
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                  >
                    <PieChart>
                      <Pie
                        data={chartData}
                        dataKey="count"
                        nameKey="label"
                        innerRadius="62%"
                        outerRadius="85%"
                        paddingAngle={2}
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

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-bold text-neutral-900">
                    {tables.length}
                  </span>

                  <span className="text-xs text-neutral-500">
                    Total tables
                  </span>
                </div>

              </div>

              <div className="space-y-3">
                {statusDistribution.map((item) => (
                  <div
                    key={item.state}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />

                      <span className="text-xs text-neutral-600">
                        {item.label}
                      </span>
                    </div>

                    <span className="text-sm font-semibold">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>

            </div>
          )}
        </Panel>


        <Panel
          title="Queue Intelligence"
          description="Guest waiting and availability estimates"
          action={
            <PageLink to="/queue">
              View queue
            </PageLink>
          }
        >
          <div className="rounded-xl bg-orange-50 p-4">
            <p className="!m-0 text-xs font-medium text-orange-700">
              Guests waiting
            </p>

            <p className="!mb-0 !mt-2 text-3xl font-bold text-orange-700">
              {ready ? queueCount : "—"}
            </p>
          </div>

          <div className="mt-3 divide-y divide-neutral-100">
            <DetailRow
              label="Available tables"
              value={
                metricsReady
                  ? availableTables.length
                  : "—"
              }
            />

            <DetailRow
              label="Next free table"
              value={
                currentQueueEstimate?.next_free_table ??
                "—"
              }
            />

            <DetailRow
              label="Estimated availability"
              value={formatNumber(
                currentQueueEstimate?.eta_minutes,
                " min"
              )}
            />
          </div>

          {queueLoading && (
            <p className="!m-0 mt-2 text-xs text-neutral-400">
              Updating queue estimates...
            </p>
          )}

          {queueError && (
            <p role="alert" className="text-xs text-red-600">
              {queueError}
            </p>
          )}

          <p className="!mb-0 !mt-3 text-[11px] leading-relaxed text-neutral-400">
            Estimates are calculated by the backend and
            are not guaranteed waiting times.
          </p>
        </Panel>

      </div>


      {/* Historical analytics */}

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">

        <Panel
          title="Hourly Occupancy"
          description="Average occupied tables by hour — last 56 days"
          action={
            <PageLink to="/analytics">
              View analytics
            </PageLink>
          }
        >
          {hourlyChartData.length === 0 ? (
            <EmptyState
              message={
                analyticsLoading
                  ? "Loading occupancy history..."
                  : "No historical occupancy records available."
              }
            />
          ) : (
            <>
              <div className="h-[240px] w-full min-w-0">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                >
                  <BarChart
                    data={hourlyChartData}
                    margin={{
                      top: 8,
                      right: 8,
                      bottom: 0,
                      left: 0,
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#eeeeee"
                    />

                    <XAxis
                      dataKey="hour"
                      tick={{
                        fontSize: 10,
                        fill: "#737373",
                      }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={16}
                    />

                    <YAxis
                      width={34}
                      tick={{
                        fontSize: 10,
                        fill: "#737373",
                      }}
                      tickLine={false}
                      axisLine={false}
                      domain={[0, "auto"]}
                    />

                    <Tooltip
                      cursor={{ fill: "#fff7ed" }}
                    />

                    <Bar
                      dataKey="occupied"
                      name="Average occupied tables"
                      fill="#f36b36"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={35}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <p className="!mb-0 !mt-3 text-xs text-neutral-500">
                Historical busiest hour:{" "}
                <strong className="text-neutral-900">
                  {hourly?.busiest_hour != null
                    ? formatHour(hourly.busiest_hour)
                    : "Unavailable"}
                </strong>
              </p>
            </>
          )}
        </Panel>


        <Panel
          title="Dining Performance"
          description="Completed dining visits — last 28 days"
        >
          <div className="rounded-xl bg-neutral-50 p-4">
            <div className="flex items-center gap-2 text-neutral-500">
              <Icon
                name="clock"
                className="h-4 w-4"
              />

              <span className="text-xs">
                Average dining duration
              </span>
            </div>

            <p className="!mb-0 !mt-3 text-3xl font-bold">
              {hasDiningHistory
                ? formatNumber(dining.mean, " min")
                : "—"}
            </p>
          </div>

          <div className="mt-3 divide-y divide-neutral-100">
            <DetailRow
              label="Median dining duration"
              value={
                hasDiningHistory
                  ? formatNumber(dining.median, " min")
                  : "—"
              }
            />

            <DetailRow
              label="90th percentile"
              value={
                hasDiningHistory
                  ? formatNumber(dining.p90, " min")
                  : "—"
              }
            />

            <DetailRow
              label="Recorded visits"
              value={formatNumber(dining?.count)}
            />
          </div>

          {!hasDiningHistory && (
            <p className="!mb-0 !mt-3 text-xs text-neutral-400">
              {analyticsLoading
                ? "Loading dining statistics..."
                : "Insufficient recorded dining history."}
            </p>
          )}
        </Panel>

      </div>

      {analyticsError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          {analyticsError}
        </div>
      )}


      {/* Live restaurant table preview */}

      <Panel
        title="Restaurant Tables"
        description="Latest table states and waiter assignments"
        action={
          <PageLink to="/floor">
            Manage tables
          </PageLink>
        }
      >
        {!ready ? (
          <EmptyState message="Waiting for restaurant data..." />
        ) : tables.length === 0 ? (
          <EmptyState message="No table records received." />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">

            {tables.slice(0, 12).map((table) => (
              <article
                key={table.id}
                className="min-w-0 overflow-hidden rounded-xl border border-neutral-200"
              >
                <div
                  className="h-1"
                  style={{
                    backgroundColor: STATE_COLOR[table.state],
                  }}
                />

                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="!m-0 text-sm font-semibold">
                      {table.name ?? table.id}
                    </h3>

                    <StatusBadge state={table.state} />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-neutral-50 p-3">
                      <p className="!m-0 text-[11px] text-neutral-500">
                        Guests
                      </p>

                      <p className="!mb-0 !mt-1 text-lg font-bold">
                        {table.guestCount}
                      </p>
                    </div>

                    <div className="rounded-lg bg-neutral-50 p-3">
                      <p className="!m-0 text-[11px] text-neutral-500">
                        Seats
                      </p>

                      <p className="!mb-0 !mt-1 text-lg font-bold">
                        {table.capacity ?? "—"}
                      </p>
                    </div>
                  </div>

                  <DetailRow
                    label="Waiter"
                    value={
                      table.waiter === undefined
                        ? "Unavailable"
                        : table.waiter ?? "Unassigned"
                    }
                  />
                </div>
              </article>
            ))}

          </div>
        )}

        {tables.length > 12 && (
          <p className="!mb-0 !mt-4 text-xs text-neutral-500">
            Showing 12 of {tables.length} tables.
            Open Live Floor to see all tables.
          </p>
        )}
      </Panel>


      {/* Service operations and active notifications */}

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">

        <Panel
          title="Service & Cleaning"
          description="Tables requiring immediate attention"
          action={
            <PageLink to="/floor">
              Manage tasks
            </PageLink>
          }
        >
          <div className="grid grid-cols-2 gap-3">

            <div className="rounded-xl bg-red-50 p-4">
              <p className="!m-0 text-xs font-medium text-red-600">
                Service required
              </p>

              <p className="!mb-0 !mt-2 text-2xl font-bold text-red-700">
                {ready ? serviceDueTables.length : "—"}
              </p>
            </div>

            <div className="rounded-xl bg-amber-50 p-4">
              <p className="!m-0 text-xs font-medium text-amber-700">
                Cleaning required
              </p>

              <p className="!mb-0 !mt-2 text-2xl font-bold text-amber-700">
                {ready ? cleaningTables.length : "—"}
              </p>
            </div>

          </div>

          <div className="mt-4">
            {!ready ? (
              <EmptyState message="Waiting for service information..." />
            ) : attentionTables.length === 0 ? (
              <EmptyState message="No tables currently require attention." />
            ) : (
              <div className="divide-y divide-neutral-100">
                {attentionTables.slice(0, 6).map((table) => (
                  <div
                    key={table.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="!m-0 text-sm font-semibold">
                        {table.name ?? table.id}
                      </p>

                      <p className="!mb-0 !mt-1 text-xs text-neutral-500">
                        {table.waiter === undefined
                          ? "Waiter information unavailable"
                          : table.waiter
                            ? `Waiter: ${table.waiter}`
                            : "No assigned waiter"}
                      </p>
                    </div>

                    <StatusBadge state={table.state} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </Panel>


        <Panel
          title="Live Notifications"
          description="Latest active restaurant alerts"
          action={
            <PageLink to="/notifications">
              View all
            </PageLink>
          }
        >
          {!ready ? (
            <EmptyState message="Waiting for notification data..." />
          ) : activeAlerts.length === 0 ? (
            <EmptyState message="No active notifications received." />
          ) : (
            <div className="space-y-3">
              {activeAlerts.slice(0, 5).map((alert) => (
                <article
                  key={alert.id}
                  className="flex items-start gap-3 rounded-xl border border-neutral-100 p-3"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      alert.level === "critical"
                        ? "bg-red-50 text-red-600"
                        : alert.level === "warning"
                          ? "bg-amber-50 text-amber-600"
                          : "bg-blue-50 text-blue-600"
                    }`}
                  >
                    <Icon name="alert" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="!m-0 text-sm font-semibold capitalize">
                      {alert.type.replace(/[_-]+/g, " ")}
                    </p>

                    <p className="!mb-0 !mt-1 break-words text-xs leading-relaxed text-neutral-600">
                      {alert.message}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-neutral-400">
                      {alert.table_id && (
                        <span>{alert.table_id}</span>
                      )}

                      <span>{formatTime(alert.ts)}</span>

                      <span className="capitalize">
                        {alert.level}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Panel>

      </div>


      {/* Quick workspace navigation */}

      <Panel
        title="Quick Access"
        description="Open your restaurant management tools"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              title: "Live Floor",
              description: "Manage restaurant tables",
              path: "/floor",
              icon: "tables" as const,
            },
            {
              title: "Spatial Intelligence",
              description: "Interactive 3D restaurant",
              path: "/spatial",
              icon: "occupancy" as const,
            },
            {
              title: "Team Management",
              description: "Staff and assignments",
              path: "/team",
              icon: "guests" as const,
            },
            {
              title: "Analytics",
              description: "Restaurant performance",
              path: "/analytics",
              icon: "clock" as const,
            },
          ].map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className="group flex min-w-0 items-center gap-3 rounded-xl border border-neutral-200 p-3 !no-underline transition-colors hover:border-orange-300 hover:bg-orange-50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                <Icon name={item.icon} />
              </div>

              <div className="min-w-0 flex-1">
                <p className="!m-0 text-sm font-semibold !text-neutral-900">
                  {item.title}
                </p>

                <p className="!mb-0 !mt-1 text-[11px] text-neutral-500">
                  {item.description}
                </p>
              </div>

              <Icon
                name="arrow"
                className="h-4 w-4 shrink-0 text-neutral-400 group-hover:text-orange-600"
              />
            </Link>
          ))}
        </div>
      </Panel>


      {/* Last received backend update */}

      <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-2 text-xs text-neutral-400">
        <span>
          Last table update: {formatTime(lastTableUpdateAt)}
        </span>

        <span>
          TableSense Restaurant Intelligence
        </span>
      </div>

    </main>
  );
}

// Preserve compatibility with existing AppRoutes imports.

export { Dashboard as Overview };

export default Dashboard;