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
  showAvailable?: boolean;
}

const chartColors = {
  occupied: "#F36B36",
  available: "#22C55E",
  grid: "#E5E7EB",
  text: "#737373",
};

function OccupancyChart({
  data,
  loading = false,
  title = "Table Occupancy",
  description = "Table occupancy throughout the day.",
  height = 300,
  showAvailable = true,
  className = "",
}: OccupancyChartProps) {
  const chartId = useId().replace(/:/g, "");

  const occupiedGradient = `${chartId}-occupied`;
  const availableGradient = `${chartId}-available`;

  const chartHeight = Number.isFinite(height)
    ? Math.max(220, height)
    : 300;

  const chartData = data.filter(
    ({ occupied, available }) =>
      Number.isFinite(occupied) &&
      Number.isFinite(available) &&
      occupied >= 0 &&
      available >= 0
  );

  const latest = chartData[chartData.length - 1];

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading table occupancy"
        className={`w-full min-w-0 ${className}`}
      >
        <ChartSkeleton />
      </div>
    );
  }

  return (
    <Card
      padding="lg"
      className={`w-full min-w-0 ${className}`}
    >
      <section aria-label={title}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="m-0 break-words text-base font-semibold text-heading sm:text-lg">
              {title}
            </h2>

            {description && (
              <p className="mb-0 mt-1 break-words text-xs leading-relaxed text-muted sm:text-sm">
                {description}
              </p>
            )}
          </div>

          {latest && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <SummaryItem
                label="Occupied"
                value={latest.occupied}
                color="bg-brand-500"
              />

              {showAvailable && (
                <SummaryItem
                  label="Available"
                  value={latest.available}
                  color="bg-green-500"
                />
              )}
            </div>
          )}
        </div>

        {chartData.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              variant="analytics"
              title="No occupancy data"
              description="Occupancy trends will appear when table activity becomes available."
              compact
            />
          </div>
        ) : (
          <>
            <div
              role="img"
              aria-label={
                showAvailable
                  ? "Occupied and available tables over time"
                  : "Occupied tables over time"
              }
              className="mt-6 w-full min-w-0"
              style={{ height: chartHeight }}
            >
              <ResponsiveContainer
                width="100%"
                height="100%"
                minWidth={0}
                debounce={100}
              >
                <AreaChart
                  data={chartData}
                  margin={{
                    top: 12,
                    right: 12,
                    bottom: 5,
                    left: 0,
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
                        stopColor={chartColors.occupied}
                        stopOpacity={0.22}
                      />

                      <stop
                        offset="100%"
                        stopColor={chartColors.occupied}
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
                        stopColor={chartColors.available}
                        stopOpacity={0.16}
                      />

                      <stop
                        offset="100%"
                        stopColor={chartColors.available}
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke={chartColors.grid}
                    strokeDasharray="4 4"
                    vertical={false}
                  />

                  <XAxis
                    dataKey="time"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={10}
                    minTickGap={24}
                    interval="preserveStartEnd"
                    tick={{
                      fill: chartColors.text,
                      fontSize: 11,
                    }}
                  />

                  <YAxis
                    width={36}
                    axisLine={false}
                    tickLine={false}
                    tickMargin={8}
                    allowDecimals={false}
                    domain={[0, "auto"]}
                    tick={{
                      fill: chartColors.text,
                      fontSize: 11,
                    }}
                  />

                  <Tooltip
                    content={
                      <OccupancyTooltip
                        showAvailable={showAvailable}
                      />
                    }
                    cursor={{
                      stroke: "#D4D4D4",
                      strokeDasharray: "4 4",
                    }}
                  />

                  {showAvailable && (
                    <Area
                      type="linear"
                      dataKey="available"
                      name="Available tables"
                      stroke={chartColors.available}
                      strokeWidth={2}
                      fill={`url(#${availableGradient})`}
                      dot={chartData.length === 1}
                      activeDot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                  )}

                  <Area
                    type="linear"
                    dataKey="occupied"
                    name="Occupied tables"
                    stroke={chartColors.occupied}
                    strokeWidth={2.5}
                    fill={`url(#${occupiedGradient})`}
                    dot={chartData.length === 1}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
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

            <details className="mt-5 border-t border-neutral-200 pt-4 text-xs text-muted">
              <summary className="w-fit cursor-pointer font-medium">
                View chart data
              </summary>

              <div className="mt-3 max-h-56 overflow-auto rounded-lg border border-neutral-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-neutral-50">
                    <tr>
                      <th scope="col" className="px-3 py-2.5">
                        Time
                      </th>

                      <th
                        scope="col"
                        className="px-3 py-2.5 text-right"
                      >
                        Occupied
                      </th>

                      {showAvailable && (
                        <th
                          scope="col"
                          className="px-3 py-2.5 text-right"
                        >
                          Available
                        </th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-neutral-100">
                    {chartData.map((item, index) => (
                      <tr key={`${item.time}-${index}`}>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {item.time}
                        </td>

                        <td className="px-3 py-2.5 text-right tabular-nums">
                          {item.occupied}
                        </td>

                        {showAvailable && (
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            {item.available}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </section>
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
    <div className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`}
      />

      <div>
        <p className="m-0 text-xs text-muted">
          {label}
        </p>

        <p className="mb-0 mt-1 text-lg font-semibold tabular-nums text-heading sm:text-xl">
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
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${color}`}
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
  showAvailable = true,
}: OccupancyTooltipProps) {
  if (!active || !payload?.length) return null;

  const point = payload[0].payload;

  return (
    <div className="max-w-[220px] rounded-xl border border-neutral-200 bg-white p-3 shadow-panel sm:p-4">
      <p className="m-0 break-words text-xs font-semibold text-heading sm:text-sm">
        {label ?? point.time}
      </p>

      <div className="mt-3 space-y-2">
        <TooltipRow
          label="Occupied"
          value={point.occupied}
          color="bg-brand-500"
        />

        {showAvailable && (
          <TooltipRow
            label="Available"
            value={point.available}
            color="bg-green-500"
          />
        )}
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
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${color}`}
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