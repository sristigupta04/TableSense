import { useId } from "react";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import Card from "../ui/Card";
import EmptyState from "../ui/EmptyState";
import { ChartSkeleton } from "../ui/Skeleton";

interface OccupancyData {
  time: string;
  occupied: number;
  available: number;
}

interface OccupancyChartProps {
  data: OccupancyData[];
  loading?: boolean;
  title?: string;
  description?: string;
  height?: number;
  showAvailable?: boolean;
  className?: string;
}

interface OccupancyTooltipProps {
  active?: boolean;
  label?: string | number;
  payload?: Array<{
    payload: OccupancyData;
  }>;
}

function OccupancyChart({
  data,
  loading = false,
  title = "Restaurant Occupancy",
  description = "Track table occupancy throughout the day",
  height = 300,
  showAvailable = true,
  className = "",
}: OccupancyChartProps) {
  const chartId = useId().replace(/:/g, "");

  const occupiedGradient = `${chartId}-occupied`;
  const availableGradient = `${chartId}-available`;

  if (loading) {
    return (
      <div className={className}>
        <ChartSkeleton />
      </div>
    );
  }

  const chartData = data.filter(
    (item) =>
      Number.isFinite(item.occupied) &&
      Number.isFinite(item.available) &&
      item.occupied >= 0 &&
      item.available >= 0
  );

  const latest = chartData[chartData.length - 1];

  const totalTables = latest
    ? latest.occupied + latest.available
    : 0;

  const occupancyRate =
    latest && totalTables > 0
      ? Math.round((latest.occupied / totalTables) * 100)
      : null;

  return (
    <Card
      padding="lg"
      className={`h-full min-w-0 ${className}`}
    >
      {/* Chart heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="m-0 text-lg font-semibold text-heading">
            {title}
          </h2>

          <p className="mb-0 mt-1 text-sm text-muted">
            {description}
          </p>
        </div>

        {latest && (
          <div
            className="
              rounded-xl bg-brand-50
              px-4 py-2.5
            "
          >
            <p className="m-0 text-xs font-medium text-brand-700">
              Latest occupancy
            </p>

            <p
              className="
                mb-0 mt-1 text-2xl font-bold
                tabular-nums text-brand-600
              "
            >
              {occupancyRate !== null
                ? `${occupancyRate}%`
                : "—"}
            </p>
          </div>
        )}
      </div>

      {chartData.length === 0 ? (
        <EmptyState
          variant="analytics"
          title="No occupancy data yet"
          description="Table occupancy trends will appear when activity data becomes available."
          compact
        />
      ) : (
        <>
          {/* Latest occupancy summary */}
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <SummaryItem
              label="Occupied tables"
              value={latest.occupied}
              color="bg-brand-500"
            />

            <SummaryItem
              label="Available tables"
              value={latest.available}
              color="bg-green-500"
            />

            <SummaryItem
              label="Total tables"
              value={totalTables}
              color="bg-neutral-400"
            />
          </div>

          {/* Responsive occupancy chart */}
          <div
            role="img"
            aria-label="Restaurant table occupancy over time"
            className="mt-6 w-full min-w-0"
            style={{ height: Math.max(220, height) }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{
                  top: 10,
                  right: 10,
                  left: -15,
                  bottom: 5,
                }}
              >
                <defs>
                  <linearGradient
                    id={occupiedGradient}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#F36B36"
                      stopOpacity={0.25}
                    />

                    <stop
                      offset="100%"
                      stopColor="#F36B36"
                      stopOpacity={0.02}
                    />
                  </linearGradient>

                  <linearGradient
                    id={availableGradient}
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#22C55E"
                      stopOpacity={0.18}
                    />

                    <stop
                      offset="100%"
                      stopColor="#22C55E"
                      stopOpacity={0.02}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#E5E7EB"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="time"
                  axisLine={false}
                  tickLine={false}
                  tickMargin={12}
                  minTickGap={20}
                  tick={{
                    fill: "#737373",
                    fontSize: 11,
                  }}
                />

                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickMargin={10}
                  allowDecimals={false}
                  domain={[0, "auto"]}
                  tick={{
                    fill: "#737373",
                    fontSize: 11,
                  }}
                />

                <Tooltip
                  content={<OccupancyTooltip />}
                  cursor={{
                    stroke: "#D4D4D4",
                    strokeDasharray: "4 4",
                  }}
                />

                {showAvailable && (
                  <Area
                    type="monotone"
                    dataKey="available"
                    name="Available tables"
                    stroke="#22C55E"
                    strokeWidth={2}
                    fill={`url(#${availableGradient})`}
                    activeDot={{
                      r: 5,
                      stroke: "#FFFFFF",
                      strokeWidth: 2,
                    }}
                    isAnimationActive={false}
                  />
                )}

                <Area
                  type="monotone"
                  dataKey="occupied"
                  name="Occupied tables"
                  stroke="#F36B36"
                  strokeWidth={2.5}
                  fill={`url(#${occupiedGradient})`}
                  activeDot={{
                    r: 6,
                    stroke: "#FFFFFF",
                    strokeWidth: 2,
                  }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Chart legend */}
          <div
            className="
              mt-5 flex flex-wrap items-center
              justify-center gap-5
            "
          >
            <LegendItem
              label="Occupied tables"
              color="bg-brand-500"
            />

            {showAvailable && (
              <LegendItem
                label="Available tables"
                color="bg-green-500"
              />
            )}
          </div>

          {/* Accessible alternative to the visual chart */}
          <details className="mt-5 text-xs text-muted">
            <summary className="cursor-pointer font-medium">
              View occupancy data
            </summary>

            <div className="mt-3 max-h-56 overflow-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-neutral-50">
                    <th scope="col" className="p-2">Time</th>
                    <th scope="col" className="p-2">Occupied</th>
                    <th scope="col" className="p-2">Available</th>
                  </tr>
                </thead>

                <tbody>
                  {chartData.map((item, index) => (
                    <tr
                      key={`${item.time}-${index}`}
                      className="
                        border-0 border-b border-solid
                        border-neutral-100
                      "
                    >
                      <td className="p-2">{item.time}</td>
                      <td className="p-2">{item.occupied}</td>
                      <td className="p-2">{item.available}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </Card>
  );
}

function SummaryItem({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`}
      />

      <div>
        <p className="m-0 text-xs text-muted">
          {label}
        </p>

        <p
          className="
            mb-0 mt-1 text-lg font-semibold
            tabular-nums text-heading
          "
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function LegendItem({
  label,
  color,
}: {
  label: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 rounded-full ${color}`}
      />

      <span className="text-xs font-medium text-muted">
        {label}
      </span>
    </div>
  );
}

function OccupancyTooltip({
  active,
  payload,
  label,
}: OccupancyTooltipProps) {
  if (!active || !payload?.length) return null;

  const data = payload[0].payload;

  const total = data.occupied + data.available;

  const occupancy =
    total > 0
      ? Math.round((data.occupied / total) * 100)
      : null;

  return (
    <div
      className="
        min-w-[190px] rounded-xl
        border border-solid border-neutral-200
        bg-white p-4 shadow-panel
      "
    >
      <p className="m-0 text-sm font-semibold text-heading">
        {label ?? data.time}
      </p>

      <div className="mt-3 space-y-2.5">
        <TooltipRow
          label="Occupied"
          value={data.occupied}
          color="bg-brand-500"
        />

        <TooltipRow
          label="Available"
          value={data.available}
          color="bg-green-500"
        />
      </div>

      <div
        className="
          mt-3 flex items-center justify-between
          gap-4 border-0 border-t border-solid
          border-neutral-200 pt-3
        "
      >
        <span className="text-xs text-muted">
          Occupancy rate
        </span>

        <span className="text-sm font-bold text-brand-600">
          {occupancy !== null ? `${occupancy}%` : "—"}
        </span>
      </div>
    </div>
  );
}

function TooltipRow({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="flex items-center justify-between gap-5">
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full ${color}`}
        />

        <span className="text-xs text-muted">
          {label}
        </span>
      </div>

      <span className="text-sm font-semibold tabular-nums text-heading">
        {value}
      </span>
    </div>
  );
}

export default OccupancyChart;
export { OccupancyChart };

export type {
  OccupancyData,
  OccupancyChartProps,
};