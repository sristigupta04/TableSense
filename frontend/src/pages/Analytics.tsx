import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { api } from "../api";

interface Dining {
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
}

interface Hourly {
  hours: number[];
  weekday_hour: Record<string, Record<string, number>>;
  overall: Record<string, number>;
  busiest_hour: number | null;
}

interface Staffing {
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

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const ORANGE = "#f36b36";
const AMBER = "#f59e0b";
const BLUE = "#3b82f6";
const GRID = "#eeeeee";
const AXIS = "#737373";

const tooltipStyle = {
  contentStyle: {
    background: "#ffffff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    color: "#171717",
    boxShadow: "0 4px 16px rgba(0,0,0,0.08)",
  },
  cursor: {
    fill: "#fff4ed",
  },
};

function formatHour(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`;
}

function MetricCard({
  label,
  value,
  description,
}: {
  label: string;
  value: string | number;
  description?: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-neutral-500">
        {label}
      </p>

      <p className="mt-3 text-3xl font-bold text-neutral-900">
        {value}
      </p>

      {description && (
        <p className="mt-2 text-xs text-neutral-500">
          {description}
        </p>
      )}
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold text-neutral-900">
        {title}
      </h2>

      {description && (
        <p className="mt-1 text-sm text-neutral-500">
          {description}
        </p>
      )}

      <div className="mt-6">{children}</div>
    </section>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 px-6 py-10 text-center">
      <h3 className="font-semibold text-neutral-900">
        {title}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-neutral-500">
        {description}
      </p>
    </div>
  );
}

export default function Analytics() {
  const [dining, setDining] = useState<Dining | null>(null);
  const [hourly, setHourly] = useState<Hourly | null>(null);
  const [staffing, setStaffing] = useState<Staffing | null>(null);

  const [performance, setPerformance] =
    useState<TablePerformance | null>(null);

  const [weekday, setWeekday] = useState("all");
  const [selectedDay, setSelectedDay] = useState(0);

  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Load each analytics section independently.

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      setLoading(true);
      setErrors([]);

      const options = { signal: controller.signal };

      const results = await Promise.allSettled([
        api<Dining>("/api/analytics/dining-time", options),
        api<Hourly>("/api/analytics/hourly", options),
        api<Staffing>("/api/analytics/staffing", options),
        api<TablePerformance>(
          "/api/analytics/table-performance",
          options
        ),
      ] as const);

      if (controller.signal.aborted) return;

      const [diningResult, hourlyResult, staffResult, performanceResult] =
        results;

      setDining(
        diningResult.status === "fulfilled"
          ? diningResult.value
          : null
      );

      setHourly(
        hourlyResult.status === "fulfilled"
          ? hourlyResult.value
          : null
      );

      setStaffing(
        staffResult.status === "fulfilled"
          ? staffResult.value
          : null
      );

      setPerformance(
        performanceResult.status === "fulfilled"
          ? performanceResult.value
          : null
      );

      const labels = [
        "Dining analytics",
        "Hourly analytics",
        "Staffing forecast",
        "Table performance",
      ];

      const failed: string[] = [];

      results.forEach((result, index) => {
        if (result.status === "rejected") {
          const message =
            result.reason instanceof Error
              ? result.reason.message
              : "Unable to load data";

          failed.push(`${labels[index]}: ${message}`);
        }
      });

      setErrors(failed);
      setLoading(false);
    }

    void loadAnalytics();

    return () => controller.abort();
  }, [refreshKey]);

  const hasHistory = Boolean(dining && dining.count > 0);

  const hourlySource =
    weekday === "all"
      ? hourly?.overall
      : hourly?.weekday_hour[weekday];

  const hourlyData = (hourly?.hours ?? []).map((hour) => ({
    hour: formatHour(hour),
    tables: Number(
      (hourlySource?.[String(hour)] ?? 0).toFixed(2)
    ),
  }));

  const peakOccupancy = Math.max(
    0,
    ...hourlyData.map((item) => item.tables)
  );

  const forecastDay =
    staffing?.days[selectedDay] ?? staffing?.days[0];

  const staffingData = (forecastDay?.hours ?? []).map((item) => ({
    hour: formatHour(item.hour),
    staff: item.staff,
    expected: item.expected_tables,
  }));

  const peakStaff = Math.max(
    0,
    ...staffingData.map((item) => item.staff)
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">

      {/* Page header */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-medium text-brand-600">
            Restaurant intelligence
          </p>

          <h1 className="text-3xl font-bold text-neutral-900">
            Analytics
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Understand restaurant performance, dining patterns
            and staffing requirements.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRefreshKey((value) => value + 1)}
          className="rounded-xl bg-brand-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh analytics"}
        </button>
      </div>

      {/* Loading and error states */}

      {loading && (
        <div
          role="status"
          className="rounded-xl border border-neutral-200 bg-white p-5 text-sm text-neutral-500"
        >
          Loading restaurant analytics...
        </div>
      )}

      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5"
        >
          <p className="font-semibold text-red-800">
            Some analytics could not be loaded.
          </p>

          <div className="mt-2 space-y-1">
            {errors.map((error) => (
              <p key={error} className="text-sm text-red-700">
                {error}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Table utilization and turnover */}

      {performance && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold text-neutral-900">
              Table Performance
            </h2>

            <span className="rounded-full bg-brand-50 px-4 py-2 text-xs font-semibold text-brand-600">
              Last {performance.period_days} days
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard
              label="Table utilization"
              value={`${performance.utilization_percent.toFixed(1)}%`}
              description={`${performance.total_tables} restaurant tables`}
            />

            <MetricCard
              label="Occupied hours"
              value={`${performance.occupied_table_hours.toFixed(1)} h`}
              description="Recorded occupied time"
            />

            <MetricCard
              label="Completed visits"
              value={performance.completed_visits}
              description="Closed dining sessions"
            />

            <MetricCard
              label="Table turnover"
              value={performance.turnover_per_table.toFixed(2)}
              description="Completed visits per table"
            />
          </div>

          <Panel
            title="Individual table utilization"
            description="Performance calculated from recorded restaurant visits."
          >
            {performance.by_table.length === 0 ? (
              <EmptyState
                title="No table performance records"
                description="Table performance will appear when the backend provides utilization records."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead className="bg-neutral-50 text-neutral-500">
                    <tr>
                      <th scope="col" className="px-4 py-4 font-medium">
                        Table
                      </th>

                      <th scope="col" className="px-4 py-4 font-medium">
                        Occupied hours
                      </th>

                      <th scope="col" className="px-4 py-4 font-medium">
                        Utilization
                      </th>

                      <th scope="col" className="px-4 py-4 font-medium">
                        Completed visits
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {performance.by_table.map((table) => (
                      <tr
                        key={table.table_id}
                        className="border-b border-neutral-100 hover:bg-neutral-50"
                      >
                        <td className="px-4 py-5 font-semibold text-neutral-900">
                          {table.table_id}
                        </td>

                        <td className="px-4 py-5 text-neutral-600">
                          {table.occupied_hours.toFixed(2)} h
                        </td>

                        <td className="px-4 py-5">
                          <div className="flex items-center gap-3">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-neutral-100">
                              <div
                                className="h-full rounded-full bg-brand-500"
                                style={{
                                  width: `${Math.max(
                                    0,
                                    Math.min(100, table.utilization_percent)
                                  )}%`,
                                }}
                              />
                            </div>

                            <span className="font-medium text-neutral-700">
                              {table.utilization_percent.toFixed(1)}%
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-5 text-neutral-600">
                          {table.completed_visits}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="mt-4 text-xs leading-relaxed text-neutral-500">
              Available table hours:{" "}
              {performance.available_table_hours.toFixed(1)} h.
              Utilization is based on recorded visits and configured
              restaurant opening hours.
            </p>
          </Panel>
        </>
      )}

      {/* Dining history */}

      {dining && !hasHistory && (
        <Panel title="Dining history">
          <EmptyState
            title="No completed dining history yet"
            description="Live monitoring can operate without historical data. Dining and staffing analytics will become available as customer visits are recorded and completed."
          />
        </Panel>
      )}

      {hasHistory && dining && (
        <>
          <h2 className="text-xl font-bold text-neutral-900">
            Dining Insights
          </h2>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <MetricCard
              label="Median dining time"
              value={`${dining.median} min`}
              description="Typical dining duration"
            />

            <MetricCard
              label="Average dining time"
              value={`${dining.mean} min`}
              description="Mean duration of completed visits"
            />

            <MetricCard
              label="90th percentile"
              value={`${dining.p90} min`}
              description="90% of visits finish within this time"
            />

            <MetricCard
              label="Busiest hour"
              value={
                hourly?.busiest_hour != null
                  ? formatHour(hourly.busiest_hour)
                  : "—"
              }
              description="Historical peak occupancy"
            />
          </div>
        </>
      )}

      {/* Hourly occupancy */}

      {hasHistory && hourly && (
        <Panel
          title="Hourly occupancy"
          description="Average number of occupied tables by hour."
        >
          <div className="mb-6 flex flex-wrap gap-2">
            {["all", "0", "1", "2", "3", "4", "5", "6"].map(
              (day) => (
                <button
                  key={day}
                  type="button"
                  aria-pressed={weekday === day}
                  onClick={() => setWeekday(day)}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                    weekday === day
                      ? "bg-brand-500 text-white"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                  }`}
                >
                  {day === "all" ? "All days" : DAYS[Number(day)]}
                </button>
              )
            )}
          </div>

          {hourlyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={hourlyData}>
                <CartesianGrid stroke={GRID} vertical={false} />

                <XAxis
                  dataKey="hour"
                  stroke={AXIS}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  stroke={AXIS}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip {...tooltipStyle} />

                <Bar
                  dataKey="tables"
                  name="Average occupied tables"
                  radius={[6, 6, 0, 0]}
                >
                  {hourlyData.map((item) => (
                    <Cell
                      key={item.hour}
                      fill={
                        peakOccupancy > 0 &&
                        item.tables >= peakOccupancy * 0.85
                          ? AMBER
                          : ORANGE
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              title="No hourly records"
              description="Hourly occupancy data is currently unavailable."
            />
          )}

          <div className="mt-4 flex flex-wrap gap-5 text-xs text-neutral-500">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-brand-500" />
              Average occupancy
            </span>

            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm bg-amber-500" />
              Within 15% of peak occupancy
            </span>
          </div>
        </Panel>
      )}

      {/* Staffing forecast */}

      {hasHistory && staffing && (
        <Panel
          title="Staffing forecast"
          description="Backend-generated staffing recommendations based on expected occupancy."
        >
          <div className="mb-6 flex flex-wrap gap-2">
            {staffing.days.map((day, index) => (
              <button
                key={day.date}
                type="button"
                aria-pressed={forecastDay?.date === day.date}
                onClick={() => setSelectedDay(index)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  forecastDay?.date === day.date
                    ? "bg-brand-500 text-white"
                    : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
                }`}
              >
                {day.weekday}
              </button>
            ))}
          </div>

          {staffingData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={staffingData}>
                <CartesianGrid stroke={GRID} vertical={false} />

                <XAxis
                  dataKey="hour"
                  stroke={AXIS}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />

                <YAxis
                  stroke={AXIS}
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                />

                <Tooltip {...tooltipStyle} />

                <Bar
                  dataKey="staff"
                  name="Recommended waiters"
                  radius={[6, 6, 0, 0]}
                >
                  {staffingData.map((item) => (
                    <Cell
                      key={item.hour}
                      fill={
                        peakStaff > 0 && item.staff === peakStaff
                          ? AMBER
                          : ORANGE
                      }
                    />
                  ))}
                </Bar>

                <Bar
                  dataKey="expected"
                  name="Expected occupied tables"
                  fill={BLUE}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              title="No staffing forecast"
              description="The backend has not returned staffing recommendations for the selected date."
            />
          )}

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-xs text-neutral-500">
                Forecast date
              </p>

              <p className="mt-1 font-semibold text-neutral-900">
                {forecastDay?.date ?? "Unavailable"}
              </p>
            </div>

            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-xs text-neutral-500">
                Forecast source
              </p>

              <p className="mt-1 font-semibold text-neutral-900">
                {staffing.source}
              </p>
            </div>

            <div className="rounded-xl bg-neutral-50 p-4">
              <p className="text-xs text-neutral-500">
                Tables per waiter
              </p>

              <p className="mt-1 font-semibold text-neutral-900">
                {staffing.tables_per_waiter}
              </p>
            </div>
          </div>
        </Panel>
      )}

      {/* Dining duration charts */}

      {hasHistory && dining && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Panel
            title="Dining duration distribution"
            description={`${dining.count} completed customer visits.`}
          >
            {dining.histogram.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={dining.histogram}>
                  <CartesianGrid stroke={GRID} vertical={false} />

                  <XAxis
                    dataKey="bucket"
                    stroke={AXIS}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <YAxis
                    stroke={AXIS}
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                  />

                  <Tooltip {...tooltipStyle} />

                  <Bar
                    dataKey="count"
                    name="Completed visits"
                    fill={ORANGE}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                title="No duration distribution"
                description="Dining duration records are unavailable."
              />
            )}

            <p className="mt-3 text-xs text-neutral-500">
              Dining duration in minutes.
            </p>
          </Panel>

          <Panel
            title="Dining time per table"
            description="Median duration of completed visits at each table."
          >
            {dining.by_table.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={dining.by_table}>
                  <CartesianGrid stroke={GRID} vertical={false} />

                  <XAxis
                    dataKey="table_id"
                    stroke={AXIS}
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                  />

                  <YAxis
                    stroke={AXIS}
                    tickLine={false}
                    axisLine={false}
                  />

                  <Tooltip {...tooltipStyle} />

                  <Bar
                    dataKey="median"
                    name="Median dining time (min)"
                    fill={BLUE}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                title="No table dining history"
                description="Individual table statistics are unavailable."
              />
            )}

            <p className="mt-3 text-xs text-neutral-500">
              Median dining duration in minutes.
            </p>
          </Panel>
        </div>
      )}

      <footer className="border-t border-neutral-200 py-4 text-center text-xs text-neutral-400">
        TableSense — Restaurant Analytics
      </footer>
    </div>
  );
}