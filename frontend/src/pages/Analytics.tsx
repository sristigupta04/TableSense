import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";

import { api } from "../api";


// Backend response contracts

interface DiningReport {
  count: number;
  mean: number;
  median: number;
  p90: number;

  by_table: {
    table_id: string;
    count: number;
    median: number;
  }[];

  histogram: {
    bucket: string;
    count: number;
  }[];

  recent: {
    table_id: string;
    start: string;
    minutes: number;
    people: number;
  }[];
}

interface HourlyReport {
  hours: number[];

  weekday_hour: Record<
    string,
    Record<string, number>
  >;

  overall: Record<string, number>;
  busiest_hour: number | null;
}

interface StaffingReport {
  source: string;
  tables_per_waiter: number;

  days: {
    date: string;
    weekday: string;

    hours: {
      hour: number;
      expected_tables: number;
      staff: number;
    }[];
  }[];
}

interface TablePerformance {
  period_days: number;
  total_tables: number;
  available_table_hours: number;
  occupied_table_hours: number;
  utilization_percent: number;
  completed_visits: number;
  turnover_per_table: number;

  by_table: {
    table_id: string;
    occupied_hours: number;
    utilization_percent: number;
    completed_visits: number;
  }[];
}

interface Reports {
  period: number;
  dining: DiningReport | null;
  hourly: HourlyReport | null;
  staffing: StaffingReport | null;
  performance: TablePerformance | null;
  errors: string[];
  updatedAt: string | null;
}

type PerformanceRow = TablePerformance["by_table"][number];

type SortKey =
  | "utilization_percent"
  | "completed_visits"
  | "occupied_hours";

const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const periods = [7, 14, 28, 56];

const colors = {
  orange: "#f36b36",
  blue: "#3b82f6",
  green: "#16a34a",
  purple: "#9333ea",
};

const buttonClass =
  "!m-0 inline-flex items-center justify-center gap-2 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2.5 text-sm font-medium !text-neutral-700 !shadow-none hover:!bg-neutral-100 disabled:opacity-50";

const selectClass =
  "!m-0 !h-10 !rounded-lg !border !border-solid !border-neutral-200 !bg-white !px-3 text-xs font-medium !text-neutral-700";


// Formatting

function formatNumber(
  value?: number | null,
  suffix = ""
) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return "—";
  }

  return `${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}${suffix}`;
}

function formatHour(hour?: number | null) {
  if (
    typeof hour !== "number" ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(hour)
  ) {
    return "Unavailable";
  }

  return `${hour % 12 || 12} ${
    hour >= 12 ? "PM" : "AM"
  }`;
}

function formatDate(value?: string | null) {
  if (!value) return "Unavailable";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

function isNumber(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value)
  );
}

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}


// Validate incoming reports before rendering.

function isDining(value: unknown): value is DiningReport {
  if (!isRecord(value)) return false;

  return (
    [value.count, value.mean, value.median, value.p90]
      .every(isNumber) &&

    Array.isArray(value.by_table) &&
    value.by_table.every((row) =>
      isRecord(row) &&
      typeof row.table_id === "string" &&
      isNumber(row.count) &&
      isNumber(row.median)
    ) &&

    Array.isArray(value.histogram) &&
    value.histogram.every((row) =>
      isRecord(row) &&
      typeof row.bucket === "string" &&
      isNumber(row.count)
    ) &&

    Array.isArray(value.recent) &&
    value.recent.every((row) =>
      isRecord(row) &&
      typeof row.table_id === "string" &&
      typeof row.start === "string" &&
      isNumber(row.minutes) &&
      isNumber(row.people)
    )
  );
}

function isHourly(value: unknown): value is HourlyReport {
  if (!isRecord(value)) return false;

  return (
    Array.isArray(value.hours) &&
    value.hours.every((hour) =>
      isNumber(hour) &&
      Number.isInteger(hour) &&
      hour >= 0 &&
      hour <= 23
    ) &&

    isRecord(value.overall) &&
    Object.values(value.overall).every(isNumber) &&

    isRecord(value.weekday_hour) &&
    Object.values(value.weekday_hour).every(
      (row) =>
        isRecord(row) &&
        Object.values(row).every(isNumber)
    ) &&

    (
      value.busiest_hour === null ||
      (
        isNumber(value.busiest_hour) &&
        Number.isInteger(value.busiest_hour) &&
        value.busiest_hour >= 0 &&
        value.busiest_hour <= 23
      )
    )
  );
}

function isStaffing(
  value: unknown
): value is StaffingReport {
  if (!isRecord(value)) return false;

  return (
    typeof value.source === "string" &&
    isNumber(value.tables_per_waiter) &&
    value.tables_per_waiter > 0 &&

    Array.isArray(value.days) &&
    value.days.every((day) =>
      isRecord(day) &&
      typeof day.date === "string" &&
      typeof day.weekday === "string" &&
      Array.isArray(day.hours) &&
      day.hours.every((row) =>
        isRecord(row) &&
        isNumber(row.hour) &&
        row.hour >= 0 &&
        row.hour <= 23 &&
        isNumber(row.expected_tables) &&
        isNumber(row.staff)
      )
    )
  );
}

function isPerformance(
  value: unknown
): value is TablePerformance {
  if (!isRecord(value)) return false;

  return (
    [
      value.period_days,
      value.total_tables,
      value.available_table_hours,
      value.occupied_table_hours,
      value.utilization_percent,
      value.completed_visits,
      value.turnover_per_table,
    ].every(isNumber) &&

    Array.isArray(value.by_table) &&
    value.by_table.every((row) =>
      isRecord(row) &&
      typeof row.table_id === "string" &&
      isNumber(row.occupied_hours) &&
      isNumber(row.utilization_percent) &&
      isNumber(row.completed_visits)
    )
  );
}


// Analytics requests

async function fetchReport<T>(
  endpoint: string,
  validate: (value: unknown) => value is T,
  signal: AbortSignal
): Promise<T> {
  const response = await api<unknown>(
    endpoint,
    { signal }
  );

  if (!validate(response)) {
    throw new Error(
      "Unexpected analytics response format."
    );
  }

  return response;
}

function emptyReports(period: number): Reports {
  return {
    period,
    dining: null,
    hourly: null,
    staffing: null,
    performance: null,
    errors: [],
    updatedAt: null,
  };
}


// CSV export

function csvCell(value: string | number) {
  let text = String(value);

  // Prevent spreadsheet formula injection.
  if (
    typeof value === "string" &&
    /^[\s]*[=+\-@]/.test(text)
  ) {
    text = `'${text}`;
  }

  return `"${text.replace(/"/g, '""')}"`;
}

function exportPerformance(
  rows: PerformanceRow[],
  period: number
) {
  if (rows.length === 0) return;

  const headings = [
    "Table ID",
    "Completed visits",
    "Occupied hours",
    "Utilization (%)",
  ];

  const content = [
    headings.map(csvCell).join(","),

    ...rows.map((row) =>
      [
        row.table_id,
        row.completed_visits,
        row.occupied_hours,
        row.utilization_percent,
      ]
        .map(csvCell)
        .join(",")
    ),
  ].join("\r\n");

  const file = new Blob(
    ["\uFEFF", content],
    { type: "text/csv;charset=utf-8" }
  );

  const url = URL.createObjectURL(file);

  const link = document.createElement("a");

  link.href = url;
  link.download = `tablesense-performance-${period}-days.csv`;

  document.body.appendChild(link);

  link.click();
  link.remove();

  window.setTimeout(
    () => URL.revokeObjectURL(url),
    1000
  );
}


// Reusable UI components

function Metric({
  label,
  value,
  description,
  color = colors.orange,
}: {
  label: string;
  value: string;
  description: string;
  color?: string;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">

      <div className="flex items-center justify-between gap-2">
        <p className="!m-0 text-xs font-medium text-neutral-500 sm:text-sm">
          {label}
        </p>

        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
      </div>

      <p className="!mb-0 !mt-3 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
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
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">

        <div className="min-w-0">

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

function EmptyState({
  message,
}: {
  message: string;
}) {
  return (
    <div className="flex min-h-[180px] items-center justify-center rounded-xl bg-neutral-50 p-5 text-center text-sm text-neutral-500">
      {message}
    </div>
  );
}

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-3">

      <span className="text-xs text-neutral-500 sm:text-sm">
        {label}
      </span>

      <span className="min-w-0 break-words text-right text-sm font-semibold text-neutral-900">
        {value}
      </span>

    </div>
  );
}


// Shared chart styling

const tooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  fontSize: 12,
  color: "#171717",
};

const axisStyle = {
  fill: "#737373",
  fontSize: 11,
};


// Main analytics workspace

export function Analytics() {
  const [period, setPeriod] =
    useState(28);

  const [weekday, setWeekday] =
    useState("all");

  const [staffDate, setStaffDate] =
    useState("");

  const [tableSearch, setTableSearch] =
    useState("");

  const [sortBy, setSortBy] =
    useState<SortKey>("utilization_percent");

  const [refreshKey, setRefreshKey] =
    useState(0);

  const [loading, setLoading] =
    useState(true);

  const [reports, setReports] =
    useState<Reports>(() => emptyReports(28));


  // Load reports independently.
  // One unavailable endpoint must not break the page.

  useEffect(() => {
    let disposed = false;
    let running = false;

    let controller: AbortController | null = null;

    async function loadReports() {
      if (running || disposed) return;

      running = true;
      setLoading(true);

      const request = new AbortController();
      controller = request;

      const timeout = window.setTimeout(
        () => request.abort(),
        15000
      );

      try {
        const [
          diningResult,
          hourlyResult,
          staffingResult,
          performanceResult,
        ] = await Promise.allSettled([
          fetchReport(
            `/api/analytics/dining-time?days=${period}`,
            isDining,
            request.signal
          ),

          fetchReport(
            `/api/analytics/hourly?days=${period}`,
            isHourly,
            request.signal
          ),

          fetchReport(
            "/api/analytics/staffing",
            isStaffing,
            request.signal
          ),

          fetchReport(
            `/api/analytics/table-performance?days=${period}`,
            isPerformance,
            request.signal
          ),
        ]);

        if (disposed) return;

        const errors: string[] = [];

        if (diningResult.status === "rejected") {
          errors.push("Dining report");
        }

        if (hourlyResult.status === "rejected") {
          errors.push("Hourly occupancy");
        }

        if (staffingResult.status === "rejected") {
          errors.push("Staffing forecast");
        }

        const performance =
          performanceResult.status === "fulfilled" &&
          performanceResult.value.period_days === period
            ? performanceResult.value
            : null;

        if (!performance) {
          errors.push("Table performance");
        }

        setReports({
          period,

          dining:
            diningResult.status === "fulfilled"
              ? diningResult.value
              : null,

          hourly:
            hourlyResult.status === "fulfilled"
              ? hourlyResult.value
              : null,

          staffing:
            staffingResult.status === "fulfilled"
              ? staffingResult.value
              : null,

          performance,
          errors,

          updatedAt:
            errors.length < 4
              ? new Date().toISOString()
              : null,
        });

      } finally {
        window.clearTimeout(timeout);
        running = false;

        if (!disposed) {
          setLoading(false);
        }
      }
    }

    void loadReports();

    // Historical analytics do not need another WebSocket.

    const interval = window.setInterval(
      () => void loadReports(),
      60000
    );

    return () => {
      disposed = true;

      controller?.abort();

      window.clearInterval(interval);
    };
  }, [period, refreshKey]);


  // Never mix reports from different periods.

  const current =
    reports.period === period
      ? reports
      : null;

  const dining = current?.dining ?? null;
  const hourly = current?.hourly ?? null;
  const staffing = current?.staffing ?? null;
  const performance = current?.performance ?? null;

  const busy = loading || current === null;

  const hasDiningHistory =
    dining !== null && dining.count > 0;


  // Prepare hourly occupancy chart.

  const hourlyData = useMemo(() => {
    if (!hourly) return [];

    const values =
      weekday === "all"
        ? hourly.overall
        : hourly.weekday_hour[weekday] ?? {};

    return hourly.hours
      .filter((hour) =>
        isNumber(values[String(hour)])
      )
      .map((hour) => ({
        hour: formatHour(hour),
        occupied: values[String(hour)],
      }));
  }, [hourly, weekday]);

  const peakHour =
    hourlyData.length > 0 &&
    hourlyData.some((row) => row.occupied > 0)
      ? hourlyData.reduce((peak, row) =>
          row.occupied > peak.occupied
            ? row
            : peak
        )
      : null;


  // Select a day from the backend forecast.

  const selectedStaffDay =
    staffing?.days.find(
      (day) => day.date === staffDate
    ) ??
    staffing?.days[0] ??
    null;

  const staffingData =
    selectedStaffDay?.hours.map((row) => ({
      hour: formatHour(row.hour),
      expected: row.expected_tables,
      staff: row.staff,
    })) ?? [];

  const peakStaff =
    staffingData.length > 0
      ? Math.max(
          ...staffingData.map((row) => row.staff)
        )
      : null;


  // Search and sort actual table performance.

  const performanceRows = useMemo(() => {
    const query =
      tableSearch.trim().toLowerCase();

    return [...(performance?.by_table ?? [])]
      .filter((table) =>
        table.table_id.toLowerCase().includes(query)
      )
      .sort((first, second) =>
        second[sortBy] - first[sortBy] ||
        first.table_id.localeCompare(
          second.table_id,
          undefined,
          { numeric: true }
        )
      );
  }, [performance, tableSearch, sortBy]);

  const utilization =
    performance &&
    performance.available_table_hours > 0
      ? performance.utilization_percent
      : null;

  const reportUnavailable = (label: string) =>
    busy
      ? `Loading ${label}...`
      : `${label} unavailable. Refresh to retry.`;


  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0">

      {/* Analytics heading */}

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="!m-0 text-[11px] font-semibold uppercase tracking-wider text-orange-600">
            Restaurant Intelligence
          </p>

          <h1 className="!mb-0 !mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Analytics
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Analyze dining patterns, table performance
            and staffing requirements.
          </p>

        </div>

        <div className="flex flex-wrap items-center gap-2">

          <select
            aria-label="Analytics reporting period"
            value={period}
            onChange={(event) =>
              setPeriod(Number(event.target.value))
            }
            className={selectClass}
          >
            {periods.map((days) => (
              <option key={days} value={days}>
                Last {days} days
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              setRefreshKey((previous) => previous + 1)
            }
            className={buttonClass}
          >
            {busy ? "Refreshing..." : "Refresh"}
          </button>

          <button
            type="button"
            disabled={
              busy || performanceRows.length === 0
            }
            onClick={() =>
              exportPerformance(
                performanceRows,
                period
              )
            }
            className="!m-0 !rounded-xl !border-0 !bg-orange-500 !px-4 !py-2.5 text-sm font-semibold !text-white !shadow-none hover:!bg-orange-600 disabled:opacity-50"
          >
            Export CSV
          </button>

        </div>
      </header>


      {/* Report availability */}

      {current && current.errors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700"
        >
          Unavailable reports:{" "}
          {current.errors.join(", ")}.
          Other available reports are displayed below.
        </div>
      )}

      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs text-neutral-500"
      >
        <span>
          Historical reporting period: {period} days
        </span>

        <span>
          {busy
            ? "Fetching analytics..."
            : current?.updatedAt
              ? `Last fetched: ${formatDate(
                  current.updatedAt
                )}`
              : "Analytics not received"}
        </span>
      </div>


      {/* Performance summary */}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        <Metric
          label="Completed visits"
          value={formatNumber(
            performance?.completed_visits
          )}
          description={`Recorded completions in ${period} days`}
          color={colors.blue}
        />

        <Metric
          label="Average dining time"
          value={
            hasDiningHistory
              ? formatNumber(dining.mean, " min")
              : "—"
          }
          description="Average eligible completed visit duration"
        />

        <Metric
          label="Table utilization"
          value={formatNumber(utilization, "%")}
          description="Backend occupied-to-available table hours"
          color={colors.green}
        />

        <Metric
          label="Turnover per table"
          value={
            performance && performance.total_tables > 0
              ? formatNumber(
                  performance.turnover_per_table
                )
              : "—"
          }
          description="Completed visits per configured table"
          color={colors.purple}
        />

      </section>


      {/* Hourly occupancy */}

      <Panel
        title="Hourly Occupancy"
        description="Average occupied tables by restaurant-local hour"
        action={
          <select
            aria-label="Filter occupancy by weekday"
            value={weekday}
            onChange={(event) =>
              setWeekday(event.target.value)
            }
            className={selectClass}
          >
            <option value="all">
              All weekdays
            </option>

            {weekdays.map((day, index) => (
              <option key={day} value={index}>
                {day}
              </option>
            ))}
          </select>
        }
      >

        {!hourly ? (
          <EmptyState
            message={reportUnavailable(
              "Hourly occupancy"
            )}
          />
        ) : hourlyData.length === 0 ? (
          <EmptyState
            message="No hourly values returned for this selection."
          />
        ) : (
          <>

            <div className="h-[260px] w-full min-w-0 sm:h-[320px]">

              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart
                  data={hourlyData}
                  margin={{
                    top: 10,
                    right: 5,
                    left: 0,
                    bottom: 5,
                  }}
                >
                  <CartesianGrid
                    stroke="#eeeeee"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="hour"
                    tick={axisStyle}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={15}
                  />

                  <YAxis
                    width={36}
                    tick={axisStyle}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, "auto"]}
                  />

                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: "#fff7ed" }}
                  />

                  <Bar
                    dataKey="occupied"
                    name="Average occupied tables"
                    fill={colors.orange}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />

                </BarChart>
              </ResponsiveContainer>

            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">

              <div className="rounded-xl bg-orange-50 p-4">

                <p className="!m-0 text-xs text-orange-700">
                  Peak hour for selected weekday
                </p>

                <p className="!mb-0 !mt-2 text-xl font-bold text-orange-700">
                  {peakHour?.hour ?? "Unavailable"}
                </p>

              </div>

              <div className="rounded-xl bg-neutral-50 p-4">

                <p className="!m-0 text-xs text-neutral-500">
                  Peak average occupancy
                </p>

                <p className="!mb-0 !mt-2 text-xl font-bold text-neutral-900">
                  {formatNumber(
                    peakHour?.occupied,
                    " tables"
                  )}
                </p>

              </div>

            </div>

          </>
        )}

      </Panel>


      {/* Dining statistics and duration distribution */}

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">

        <Panel
          title="Dining Duration Distribution"
          description="Completed visits grouped by duration in minutes"
        >

          {!dining ? (
            <EmptyState
              message={reportUnavailable(
                "Dining statistics"
              )}
            />
          ) : dining.count === 0 ? (
            <EmptyState
              message="No eligible completed dining visits recorded."
            />
          ) : (
            <div className="h-[250px] w-full min-w-0">

              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart data={dining.histogram}>

                  <CartesianGrid
                    stroke="#eeeeee"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="bucket"
                    tick={axisStyle}
                    axisLine={false}
                    tickLine={false}
                  />

                  <YAxis
                    width={34}
                    allowDecimals={false}
                    tick={axisStyle}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: "#eff6ff" }}
                  />

                  <Bar
                    dataKey="count"
                    name="Completed visits"
                    fill={colors.blue}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={45}
                    isAnimationActive={false}
                  />

                </BarChart>
              </ResponsiveContainer>

            </div>
          )}

        </Panel>

        <Panel
          title="Dining Performance"
          description="Duration statistics calculated by the backend"
        >

          <div className="rounded-xl bg-orange-50 p-4">

            <p className="!m-0 text-xs font-medium text-orange-700">
              Median dining duration
            </p>

            <p className="!mb-0 !mt-3 text-3xl font-bold text-orange-700">
              {hasDiningHistory
                ? formatNumber(
                    dining.median,
                    " min"
                  )
                : "—"}
            </p>

          </div>

          <div className="mt-3 divide-y divide-neutral-100">

            <DetailRow
              label="Average duration"
              value={
                hasDiningHistory
                  ? formatNumber(dining.mean, " min")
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
              label="Eligible completed visits"
              value={formatNumber(dining?.count)}
            />

          </div>

          <p className="!mb-0 !mt-3 text-[11px] leading-relaxed text-neutral-500">
            The 90th percentile describes the upper end
            of observed dining durations. This is not
            a guaranteed service time.
          </p>

        </Panel>
      </div>


      {/* Seven-day staffing forecast */}

      <Panel
        title="Staffing Forecast"
        description="Backend recommendations for the next seven days"
        action={
          staffing && staffing.days.length > 0 && (
            <select
              value={selectedStaffDay?.date ?? ""}
              aria-label="Select staffing forecast date"
              onChange={(event) =>
                setStaffDate(event.target.value)
              }
              className={selectClass}
            >
              {staffing.days.map((day) => (
                <option
                  key={day.date}
                  value={day.date}
                >
                  {day.weekday} — {day.date}
                </option>
              ))}
            </select>
          )
        }
      >

        {!staffing ? (
          <EmptyState
            message={reportUnavailable(
              "Staffing forecast"
            )}
          />
        ) : staffingData.length === 0 ? (
          <EmptyState
            message="No staffing hours returned for this date."
          />
        ) : (
          <>

            <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">

              <div className="rounded-xl bg-neutral-50 p-4">
                <p className="!m-0 text-xs text-neutral-500">
                  Reported forecast source
                </p>

                <p className="!mb-0 !mt-2 break-words text-sm font-semibold capitalize">
                  {staffing.source.replace(
                    /[-_]+/g,
                    " "
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-neutral-50 p-4">
                <p className="!m-0 text-xs text-neutral-500">
                  Tables per waiter
                </p>

                <p className="!mb-0 !mt-2 text-xl font-bold">
                  {formatNumber(
                    staffing.tables_per_waiter
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-4">
                <p className="!m-0 text-xs text-green-700">
                  Peak recommended staff
                </p>

                <p className="!mb-0 !mt-2 text-xl font-bold text-green-700">
                  {formatNumber(peakStaff)}
                </p>
              </div>

            </div>

            <div className="h-[280px] w-full min-w-0">

              <ResponsiveContainer
                width="100%"
                height="100%"
              >
                <BarChart data={staffingData}>

                  <CartesianGrid
                    stroke="#eeeeee"
                    strokeDasharray="3 3"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="hour"
                    tick={axisStyle}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={15}
                  />

                  <YAxis
                    width={35}
                    tick={axisStyle}
                    axisLine={false}
                    tickLine={false}
                  />

                  <Tooltip
                    contentStyle={tooltipStyle}
                  />

                  <Legend
                    wrapperStyle={{ fontSize: 12 }}
                  />

                  <Bar
                    dataKey="expected"
                    name="Expected occupied tables"
                    fill={colors.blue}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />

                  <Bar
                    dataKey="staff"
                    name="Recommended waiters"
                    fill={colors.orange}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />

                </BarChart>
              </ResponsiveContainer>

            </div>

            <div className="mt-5 max-h-[350px] overflow-auto rounded-xl border border-neutral-200">

              <table className="!m-0 !w-full min-w-[420px] !border-collapse text-left text-sm">

                <thead className="sticky top-0 bg-neutral-50 text-xs text-neutral-500">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Hour
                    </th>

                    <th scope="col" className="px-4 py-3">
                      Expected tables
                    </th>

                    <th scope="col" className="px-4 py-3">
                      Recommended waiters
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100">

                  {staffingData.map((row, index) => (
                    <tr key={`${row.hour}-${index}`}>

                      <td className="px-4 py-3 font-medium">
                        {row.hour}
                      </td>

                      <td className="px-4 py-3">
                        {formatNumber(row.expected)}
                      </td>

                      <td className="px-4 py-3">
                        <span className="rounded-lg bg-orange-50 px-3 py-1.5 font-semibold text-orange-700">
                          {row.staff}
                        </span>
                      </td>

                    </tr>
                  ))}

                </tbody>
              </table>

            </div>

            <p className="!mb-0 !mt-4 text-xs leading-relaxed text-neutral-500">
              Forecast values are recommendations, not
              confirmed future occupancy or staff schedules.
              The backend may use historical averages when
              external forecast values are unavailable.
            </p>

          </>
        )}

      </Panel>


      {/* Table utilization and performance */}

      <Panel
        title="Table Performance"
        description={`Restaurant utilization and completed visits over ${period} days`}
        action={
          <button
            type="button"
            disabled={
              busy || performanceRows.length === 0
            }
            onClick={() =>
              exportPerformance(
                performanceRows,
                period
              )
            }
            className={buttonClass}
          >
            Download report
          </button>
        }
      >

        {!performance ? (
          <EmptyState
            message={reportUnavailable(
              "Table performance"
            )}
          />
        ) : (
          <>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

              {[
                {
                  label: "Total tables",
                  value: formatNumber(
                    performance.total_tables
                  ),
                },
                {
                  label: "Available table hours",
                  value: formatNumber(
                    performance.available_table_hours,
                    " h"
                  ),
                },
                {
                  label: "Occupied table hours",
                  value: formatNumber(
                    performance.occupied_table_hours,
                    " h"
                  ),
                },
                {
                  label: "Utilization",
                  value: formatNumber(
                    utilization,
                    "%"
                  ),
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-neutral-50 p-3"
                >
                  <p className="!m-0 text-xs text-neutral-500">
                    {item.label}
                  </p>

                  <p className="!mb-0 !mt-2 text-xl font-bold">
                    {item.value}
                  </p>
                </div>
              ))}

            </div>


            {/* Table search and sorting */}

            <div className="my-5 flex flex-col gap-3 sm:flex-row">

              <input
                type="search"
                value={tableSearch}
                aria-label="Search table performance"
                placeholder="Search table ID..."
                onChange={(event) =>
                  setTableSearch(event.target.value)
                }
                className="!m-0 !h-10 !w-full !rounded-lg !border !border-solid !border-neutral-200 !bg-neutral-50 !px-3 text-sm outline-none focus:!border-orange-500 sm:!w-64"
              />

              <select
                aria-label="Sort table performance"
                value={sortBy}
                onChange={(event) =>
                  setSortBy(
                    event.target.value as SortKey
                  )
                }
                className={selectClass}
              >
                <option value="utilization_percent">
                  Highest utilization
                </option>

                <option value="completed_visits">
                  Most completed visits
                </option>

                <option value="occupied_hours">
                  Most occupied hours
                </option>
              </select>

            </div>


            {performanceRows.length === 0 ? (
              <EmptyState
                message="No matching table records."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-neutral-200">

                <table className="!m-0 !w-full min-w-[650px] !border-collapse text-left text-sm">

                  <thead className="bg-neutral-50 text-xs text-neutral-500">

                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Table ID
                      </th>

                      <th scope="col" className="px-4 py-3">
                        Completed visits
                      </th>

                      <th scope="col" className="px-4 py-3">
                        Occupied hours
                      </th>

                      <th scope="col" className="px-4 py-3">
                        Utilization
                      </th>
                    </tr>

                  </thead>

                  <tbody className="divide-y divide-neutral-100">

                    {performanceRows.map((table) => (
                      <tr
                        key={table.table_id}
                        className="hover:bg-neutral-50"
                      >

                        <td className="px-4 py-4 font-semibold">
                          {table.table_id}
                        </td>

                        <td className="px-4 py-4">
                          {table.completed_visits}
                        </td>

                        <td className="px-4 py-4">
                          {formatNumber(
                            table.occupied_hours,
                            " h"
                          )}
                        </td>

                        <td className="min-w-[170px] px-4 py-4">

                          <div className="flex items-center gap-3">

                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100">

                              <div
                                className="h-full rounded-full bg-orange-500"
                                style={{
                                  width: `${Math.max(
                                    0,
                                    Math.min(
                                      100,
                                      table.utilization_percent
                                    )
                                  )}%`,
                                }}
                              />

                            </div>

                            <span className="text-xs font-semibold">
                              {performance.available_table_hours > 0
                                ? formatNumber(
                                    table.utilization_percent,
                                    "%"
                                  )
                                : "—"}
                            </span>

                          </div>

                        </td>
                      </tr>
                    ))}

                  </tbody>
                </table>

              </div>
            )}

            <p className="!mb-0 !mt-4 text-xs text-neutral-500">
              Utilization is reported by the backend using
              occupied hours and configured operating hours.
              Export includes the currently filtered table records.
            </p>

          </>
        )}

      </Panel>


      {/* Dining time by table */}

      <Panel
        title="Dining Time by Table"
        description="Median duration of eligible completed visits"
      >

        {!dining ? (
          <EmptyState
            message={reportUnavailable(
              "Table dining duration"
            )}
          />
        ) : dining.by_table.length === 0 ? (
          <EmptyState
            message="No table-level dining history recorded."
          />
        ) : (
          <div className="h-[260px] w-full min-w-0">

            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <BarChart data={dining.by_table}>

                <CartesianGrid
                  stroke="#eeeeee"
                  strokeDasharray="3 3"
                  vertical={false}
                />

                <XAxis
                  dataKey="table_id"
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  width={38}
                  tick={axisStyle}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip
                  contentStyle={tooltipStyle}
                />

                <Bar
                  dataKey="median"
                  name="Median dining time (min)"
                  fill={colors.purple}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={45}
                  isAnimationActive={false}
                />

              </BarChart>
            </ResponsiveContainer>

          </div>
        )}

      </Panel>


      {/* Recent recorded visits */}

      <Panel
        title="Recent Dining Visits"
        description="Latest eligible completed visits returned by the backend"
      >

        {!dining ? (
          <EmptyState
            message={reportUnavailable(
              "Recent dining visits"
            )}
          />
        ) : dining.recent.length === 0 ? (
          <EmptyState
            message="No completed visit records available."
          />
        ) : (
          <div className="max-h-[420px] overflow-auto rounded-xl border border-neutral-200">

            <table className="!m-0 !w-full min-w-[600px] !border-collapse text-left text-sm">

              <thead className="sticky top-0 bg-neutral-50 text-xs text-neutral-500">

                <tr>
                  <th scope="col" className="px-4 py-3">
                    Table
                  </th>

                  <th scope="col" className="px-4 py-3">
                    Visit started
                  </th>

                  <th scope="col" className="px-4 py-3">
                    Guests
                  </th>

                  <th scope="col" className="px-4 py-3">
                    Duration
                  </th>
                </tr>

              </thead>

              <tbody className="divide-y divide-neutral-100">

                {dining.recent.map((visit, index) => (
                  <tr
                    key={`${visit.table_id}-${visit.start}-${index}`}
                    className="hover:bg-neutral-50"
                  >

                    <td className="px-4 py-3 font-semibold">
                      {visit.table_id}
                    </td>

                    <td className="px-4 py-3 text-xs text-neutral-500">
                      {formatDate(visit.start)}
                    </td>

                    <td className="px-4 py-3">
                      {visit.people}
                    </td>

                    <td className="px-4 py-3">
                      {formatNumber(
                        visit.minutes,
                        " min"
                      )}
                    </td>

                  </tr>
                ))}

              </tbody>
            </table>

          </div>
        )}

      </Panel>


      {/* Analytics footer */}

      <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-3 text-xs text-neutral-400">

        <span>
          TableSense Restaurant Analytics
        </span>

        <span>
          Reports refresh automatically every 60 seconds.
        </span>

      </div>

    </main>
  );
}

export default Analytics;