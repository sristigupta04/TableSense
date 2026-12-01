import { useState } from "react";
import { Link } from "react-router-dom";

import { useTables } from "../../hooks/useTables";
import Button from "../../components/ui/Button";

export default function TeamManagement() {
  const {
    waiters,
    waitersLoading,
    waitersError,
    refreshWaiters,
    tables,
    ready,
    connected,
    canManageTables,
  } = useTables({
    loadWaiters: true,
  });

  const [search, setSearch] = useState("");

  const query = search.trim().toLowerCase();

  const visibleWaiters = waiters.filter((waiter) =>
    [waiter.name, waiter.username]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(query)
  );

  if (!canManageTables) {
    return (
      <div role="alert" className="p-6 text-sm text-red-600">
        Manager permission is required.
      </div>
    );
  }

  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-6 !p-0">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="!m-0 text-xs font-semibold uppercase tracking-wider text-orange-600">
            Staff Management
          </p>

          <h1 className="!mb-0 !mt-2 text-3xl font-bold">
            Team Management
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            View restaurant staff and current table assignments.
          </p>
        </div>

        <Button
          variant="outline"
          loading={waitersLoading}
          onClick={() => void refreshWaiters()}
        >
          Refresh team
        </Button>
      </header>

      {waitersError && (
        <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {waitersError}
        </div>
      )}

      {!connected && (
        <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-700">
          Live assignments may be outdated.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="!m-0 text-sm text-neutral-500">
            Registered waiters
          </p>

          <p className="!mb-0 !mt-3 text-3xl font-bold">
            {waitersLoading || waitersError
              ? "—"
              : waiters.length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="!m-0 text-sm text-neutral-500">
            Assigned tables
          </p>

          <p className="!mb-0 !mt-3 text-3xl font-bold">
            {ready
              ? tables.filter((table) => Boolean(table.waiter)).length
              : "—"}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="!m-0 text-lg font-semibold">
            Staff directory
          </h2>

          <input
            type="search"
            value={search}
            aria-label="Search staff"
            placeholder="Search staff..."
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="!m-0 !h-10 !w-full !rounded-xl !border !border-solid !border-neutral-200 !bg-neutral-50 !px-3 text-sm sm:!w-64"
          />
        </div>

        {waitersLoading ? (
          <p className="py-10 text-center text-sm text-neutral-500">
            Loading restaurant staff...
          </p>
        ) : visibleWaiters.length === 0 ? (
          <p className="py-10 text-center text-sm text-neutral-500">
            No matching staff records received.
          </p>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visibleWaiters.map((waiter) => {
              const assignedTables = tables.filter(
                (table) =>
                  table.waiter === waiter.username
              );

              return (
                <article
                  key={waiter.username}
                  className="rounded-xl border border-neutral-200 p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-100 text-lg font-semibold text-orange-700">
                      {waiter.username.charAt(0).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <h3 className="!m-0 truncate text-sm font-semibold">
                        {waiter.name ?? waiter.username}
                      </h3>

                      <p className="!mb-0 !mt-1 text-xs text-neutral-500">
                        Restaurant Waiter
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-neutral-100 pt-4">
                    <p className="!m-0 text-xs text-neutral-500">
                      Assigned tables
                    </p>

                    {!ready ? (
                      <p className="text-sm text-neutral-500">
                        Unavailable
                      </p>
                    ) : assignedTables.length === 0 ? (
                      <p className="text-sm text-neutral-500">
                        No current assignments
                      </p>
                    ) : (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {assignedTables.map((table) => (
                          <span
                            key={table.id}
                            className="rounded-lg bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-700"
                          >
                            {table.id}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
        <div>
          <h2 className="!m-0 font-semibold">
            Manage table assignments
          </h2>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Assign service and cleaning tasks through the live floor.
          </p>
        </div>

        <Link
          to="/floor"
          className="rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold !text-white !no-underline hover:bg-orange-600"
        >
          Open Live Floor
        </Link>
      </section>
    </main>
  );
}