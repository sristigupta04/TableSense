import { useMemo, useState } from "react";

import { useLive } from "../live";
import Button from "../components/ui/Button";

type AlertFilter =
  | "all"
  | "critical"
  | "warning"
  | "info";

const filters: AlertFilter[] = [
  "all",
  "critical",
  "warning",
  "info",
];

const severityStyles = {
  critical: "bg-red-50 text-red-700",
  warning: "bg-amber-50 text-amber-700",
  info: "bg-blue-50 text-blue-700",
};

function formatTime(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Time unavailable"
    : date.toLocaleString("en-IN");
}

export default function Notifications() {
  const {
    alerts,
    connected,
    ready,
    loading,
    error,
    refresh,
  } = useLive();

  const [filter, setFilter] =
    useState<AlertFilter>("all");

  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");

  const activeAlerts = useMemo(
    () => alerts.filter((alert) => !alert.resolved),
    [alerts]
  );

  const visibleAlerts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return activeAlerts
      .filter((alert) => {
        const matchesFilter =
          filter === "all" || alert.level === filter;

        const text = [
          alert.type,
          alert.message,
          alert.table_id,
        ]
          .join(" ")
          .toLowerCase();

        return matchesFilter && text.includes(query);
      })
      .sort(
        (a, b) =>
          (Date.parse(b.ts) || 0) -
          (Date.parse(a.ts) || 0)
      );
  }, [activeAlerts, search, filter]);

  async function handleRefresh() {
    if (refreshing) return;

    setRefreshing(true);
    setRefreshError("");

    try {
      await refresh();
    } catch (err) {
      setRefreshError(
        err instanceof Error
          ? err.message
          : "Unable to refresh notifications."
      );
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-6 !p-0">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="!m-0 text-xs font-semibold uppercase tracking-wider text-orange-600">
            Restaurant Activity
          </p>

          <h1 className="!mb-0 !mt-2 text-3xl font-bold">
            Notifications
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Monitor active service and restaurant alerts.
          </p>
        </div>

        <Button
          variant="outline"
          loading={refreshing}
          onClick={() => void handleRefresh()}
        >
          Refresh
        </Button>
      </header>

      {!connected && (
        <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700">
          Live connection unavailable. Showing received alerts.
        </div>
      )}

      {(error || refreshError) && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {refreshError || error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {filters.map((item) => {
          const count =
            item === "all"
              ? activeAlerts.length
              : activeAlerts.filter(
                  (alert) => alert.level === item
                ).length;

          return (
            <button
              key={item}
              type="button"
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              className={`!m-0 !flex !flex-col !items-start gap-3 !rounded-2xl !border !border-solid !bg-white !p-5 !text-neutral-900 !shadow-none ${
                filter === item
                  ? "!border-orange-400"
                  : "!border-neutral-200"
              }`}
            >
              <span className="text-sm capitalize text-neutral-500">
                {item === "all" ? "Active alerts" : item}
              </span>

              <span className="text-3xl font-bold">
                {ready ? count : "—"}
              </span>
            </button>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-100 p-5">
          <h2 className="!m-0 text-lg font-semibold">
            Active notifications
          </h2>

          <input
            type="search"
            value={search}
            placeholder="Search notifications..."
            aria-label="Search notifications"
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="!m-0 !h-10 !w-full !rounded-xl !border !border-solid !border-neutral-200 !bg-neutral-50 !px-3 text-sm sm:!w-64"
          />
        </div>

        {loading && !ready ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            Loading notifications...
          </div>
        ) : visibleAlerts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <h3 className="!m-0 font-semibold">
              {ready
                ? "No matching active alerts"
                : "Notification data unavailable"}
            </h3>

            <p className="!mb-0 !mt-2 text-sm text-neutral-500">
              Received alerts will appear here.
            </p>
          </div>
        ) : (
          visibleAlerts.map((alert) => (
            <article
              key={alert.id}
              className="border-b border-neutral-100 p-5 last:border-b-0"
            >
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="!m-0 text-sm font-semibold capitalize">
                  {alert.type.replace(/[_-]+/g, " ")}
                </h3>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    severityStyles[alert.level]
                  }`}
                >
                  {alert.level}
                </span>
              </div>

              <p className="!mb-0 !mt-3 text-sm text-neutral-600">
                {alert.message}
              </p>

              <div className="mt-3 flex flex-wrap gap-4 text-xs text-neutral-400">
                {alert.table_id && (
                  <span>Table: {alert.table_id}</span>
                )}

                <span>{formatTime(alert.ts)}</span>
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  );
}