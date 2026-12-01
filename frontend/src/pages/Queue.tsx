import { useEffect } from "react";
import { Link } from "react-router-dom";

import { useTables } from "../hooks/useTables";
import Button from "../components/ui/Button";

function QueueMetric({
  label,
  value,
  description,
}: {
  label: string;
  value: string | number;
  description: string;
}) {
  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-5">
      <p className="!m-0 text-sm text-neutral-500">
        {label}
      </p>

      <h2 className="!mb-0 !mt-4 text-3xl font-bold text-neutral-900">
        {value}
      </h2>

      <p className="!mb-0 !mt-3 text-xs text-neutral-400">
        {description}
      </p>
    </article>
  );
}

export default function Queue() {
  const {
    queue,
    queueCount,
    queueLoading,
    queueError,
    queueDetailsCurrent,
    refreshQueue,
    availableTables,
    connected,
    ready,
  } = useTables();

  useEffect(() => {
    void refreshQueue();
  }, [refreshQueue, queueCount]);

  const estimatesAvailable =
    connected && queueDetailsCurrent && queue !== null;

  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-6 !p-0">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="!m-0 text-xs font-semibold uppercase tracking-wider text-orange-600">
            Guest Management
          </p>

          <h1 className="!mb-0 !mt-2 text-3xl font-bold text-neutral-900">
            Waiting Queue
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Monitor waiting guests and table availability.
          </p>
        </div>

        <Button
          variant="outline"
          loading={queueLoading}
          onClick={() => void refreshQueue()}
        >
          Refresh
        </Button>
      </header>

      {!connected && (
        <div
          role="status"
          className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700"
        >
          Live connection unavailable. Estimates may be outdated.
        </div>
      )}

      {queueError && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {queueError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <QueueMetric
          label="Waiting guests"
          value={ready ? queueCount : "—"}
          description="Latest received queue count"
        />

        <QueueMetric
          label="Available tables"
          value={ready ? availableTables.length : "—"}
          description="Current table availability"
        />

        <QueueMetric
          label="Next free table"
          value={
            estimatesAvailable
              ? queue.next_free_table ?? "Unavailable"
              : "—"
          }
          description="Backend availability estimate"
        />

        <QueueMetric
          label="Estimated wait"
          value={
            estimatesAvailable && queue.eta_minutes !== null
              ? `${Math.round(queue.eta_minutes)} min`
              : "—"
          }
          description="Estimated, not guaranteed"
        />
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="!m-0 text-lg font-semibold">
          Available tables
        </h2>

        <p className="!mb-0 !mt-2 text-sm text-neutral-500">
          Tables currently reported as available.
        </p>

        {!ready ? (
          <p className="py-8 text-sm text-neutral-500">
            Waiting for restaurant data...
          </p>
        ) : availableTables.length === 0 ? (
          <p className="py-8 text-sm text-neutral-500">
            No available tables at the moment.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {availableTables.map((table) => (
              <div
                key={table.id}
                className="rounded-xl border border-neutral-200 bg-neutral-50 p-4"
              >
                <p className="!m-0 font-semibold text-neutral-900">
                  {table.name ?? table.id}
                </p>

                <p className="!mb-0 !mt-2 text-xs text-neutral-500">
                  Capacity: {table.capacity ?? "Unavailable"}
                </p>
              </div>
            ))}
          </div>
        )}

        <Link
          to="/floor"
          className="mt-5 inline-flex text-sm font-medium text-orange-600"
        >
          Open live floor →
        </Link>
      </section>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="!m-0 text-lg font-semibold">
          Dining information
        </h2>

        <p className="!mb-0 !mt-3 text-sm text-neutral-500">
          Reported median dining duration
        </p>

        <p className="!mb-0 !mt-2 text-2xl font-bold">
          {estimatesAvailable
            ? `${Math.round(queue.median_dining_minutes)} min`
            : "Unavailable"}
        </p>
      </section>
    </main>
  );
}