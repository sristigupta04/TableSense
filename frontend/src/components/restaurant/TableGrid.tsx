import { useMemo, useState } from "react";

import TableCard from "./TableCard";
import { STATE_LABEL } from "../../types";

import type {
  RestaurantTable,
  TableAction,
  TableState,
  PendingTableAction,
} from "../../types/table.types";

type StatusFilter = "ALL" | TableState;

type SortOption =
  | "name"
  | "status"
  | "guests"
  | "capacity"
  | "duration";

interface TableGridProps {
  tables: RestaurantTable[];
  loading?: boolean;
  connected?: boolean;
  selectedTableId?: string | null;
  pendingAction?: PendingTableAction | TableAction | null;
  onSelect?: (table: RestaurantTable) => void;
  onAssign?: (tableId: string) => void;
  onArrived?: (tableId: string) => void;
  onServed?: (tableId: string) => void;
  onCleaned?: (tableId: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  className?: string;
}

const statusPriority: Record<TableState, number> = {
  SERVICE_DUE: 0,
  NEEDS_CLEARING: 1,
  OCCUPIED: 2,
  EATING: 3,
  READY: 4,
  FREE: 5,
};

const statusFilters: StatusFilter[] = [
  "ALL",
  "FREE",
  "OCCUPIED",
  "SERVICE_DUE",
  "EATING",
  "NEEDS_CLEARING",
  "READY",
];

const sortOptions: {
  value: SortOption;
  label: string;
}[] = [
  { value: "name", label: "Table name" },
  { value: "status", label: "Needs attention first" },
  { value: "guests", label: "Most guests" },
  { value: "capacity", label: "Highest capacity" },
  { value: "duration", label: "Longest seated duration" },
];

const gridClass =
  "grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] items-stretch gap-4";

function numericValue(value?: number | null) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
    ? value
    : -1;
}

function compareTables(
  first: RestaurantTable,
  second: RestaurantTable,
  sortBy: SortOption
) {
  let result = 0;

  switch (sortBy) {
    case "status":
      result =
        (statusPriority[first.state] ?? 99) -
        (statusPriority[second.state] ?? 99);
      break;

    case "guests":
      result =
        numericValue(second.guestCount) -
        numericValue(first.guestCount);
      break;

    case "capacity":
      result =
        numericValue(second.capacity) -
        numericValue(first.capacity);
      break;

    case "duration":
      result =
        numericValue(second.seatedSeconds) -
        numericValue(first.seatedSeconds);
      break;

    case "name":
      result = (first.name ?? first.id).localeCompare(
        second.name ?? second.id,
        undefined,
        { numeric: true, sensitivity: "base" }
      );
      break;
  }

  return (
    result ||
    first.id.localeCompare(second.id, undefined, {
      numeric: true,
    })
  );
}

export function TableGrid({
  tables,
  loading = false,
  connected = false,
  selectedTableId,
  pendingAction = null,
  onSelect,
  onAssign,
  onArrived,
  onServed,
  onCleaned,
  onRefresh,
  refreshing = false,
  className = "",
}: TableGridProps) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [sortBy, setSortBy] = useState<SortOption>("name");

  const busy = pendingAction !== null;

  const allowActions = connected && !busy && !loading;

  const initialLoading = loading && tables.length === 0;

  const hasFilters =
    search.trim() !== "" || status !== "ALL";

  const hasCustomSort = sortBy !== "name";

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      ALL: tables.length,
      FREE: 0,
      OCCUPIED: 0,
      SERVICE_DUE: 0,
      EATING: 0,
      NEEDS_CLEARING: 0,
      READY: 0,
    };

    for (const table of tables) {
      if (
        Object.prototype.hasOwnProperty.call(
          statusPriority,
          table.state
        )
      ) {
        counts[table.state] += 1;
      }
    }

    return counts;
  }, [tables]);

  const visibleTables = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tables
      .filter((table) => {
        if (status !== "ALL" && table.state !== status) {
          return false;
        }

        if (!query) return true;

        const searchableText = [
          table.id,
          table.name,
          table.waiter,
          table.state,
          STATE_LABEL[table.state],
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return searchableText.includes(query);
      })
      .sort((first, second) =>
        compareTables(first, second, sortBy)
      );
  }, [tables, search, status, sortBy]);

  function resetFilters() {
    setSearch("");
    setStatus("ALL");
    setSortBy("name");
  }

  function getPendingAction(tableId: string): TableAction | null {
    if (!pendingAction) return null;

    if (typeof pendingAction === "string") {
      return selectedTableId === tableId
        ? pendingAction
        : null;
    }

    return pendingAction.tableId === tableId
      ? pendingAction.action
      : null;
  }

  return (
    <section
      aria-label="Restaurant tables"
      aria-busy={loading || refreshing || busy}
      className={`w-full min-w-0 space-y-4 sm:space-y-5 ${className}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="m-0 text-lg font-semibold text-heading sm:text-xl">
            Restaurant Tables
          </h2>

          <p className="mb-0 mt-1 text-xs leading-relaxed text-muted sm:text-sm">
            Monitor table status and manage restaurant service.
          </p>
        </div>

        {onRefresh && (
          <button
            type="button"
            disabled={loading || refreshing || busy}
            onClick={onRefresh}
            className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:border-brand-200 hover:text-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none sm:w-auto"
          >
            <RefreshIcon spinning={refreshing} />

            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        )}
      </div>

      <div className="min-w-0 space-y-4 rounded-xl border border-neutral-200 bg-white p-3 sm:p-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative min-w-0 flex-1">
            <SearchIcon />

            <input
              type="search"
              value={search}
              aria-label="Search restaurant tables"
              placeholder="Search table or waiter..."
              onChange={(event) =>
                setSearch(event.target.value)
              }
              className="h-11 w-full min-w-0 rounded-lg border border-neutral-200 bg-neutral-50 pl-10 pr-3 text-sm text-heading outline-none transition-colors placeholder:text-neutral-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 motion-reduce:transition-none"
            />
          </div>

          <select
            value={sortBy}
            aria-label="Sort restaurant tables"
            onChange={(event) =>
              setSortBy(event.target.value as SortOption)
            }
            className="h-11 w-full min-w-0 rounded-lg border border-neutral-200 bg-white px-3 text-sm text-heading outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 md:w-auto md:max-w-[240px]"
          >
            {sortOptions.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter tables by status"
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
          {statusFilters.map((filter) => {
            const active = status === filter;

            return (
              <button
                key={filter}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(filter)}
                className={`inline-flex min-h-[36px] max-w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 motion-reduce:transition-none ${
                  active
                    ? "border-brand-200 bg-brand-50 text-brand-700"
                    : "border-neutral-200 bg-white text-muted hover:bg-neutral-50"
                }`}
              >
                <span className="min-w-0 break-words">
                  {filter === "ALL"
                    ? "All tables"
                    : STATE_LABEL[filter]}
                </span>

                {!initialLoading && (
                  <span
                    className={`min-w-[20px] shrink-0 rounded-md px-1.5 py-0.5 text-center text-[10px] font-semibold tabular-nums ${
                      active
                        ? "bg-brand-100 text-brand-700"
                        : "bg-neutral-100 text-muted"
                    }`}
                  >
                    {statusCounts[filter]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {!connected && !loading && (
        <p
          role="status"
          className="m-0 rounded-lg border border-amber-100 bg-amber-50 p-3 text-xs leading-relaxed text-amber-700 sm:text-sm"
        >
          Live updates are unavailable. Table information may
          be outdated, and service actions are temporarily
          disabled.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          aria-live="polite"
          className="m-0 text-xs text-muted sm:text-sm"
        >
          {initialLoading
            ? "Loading restaurant tables..."
            : `Showing ${visibleTables.length} of ${tables.length} tables`}
        </p>

        {(hasFilters || hasCustomSort) && (
          <button
            type="button"
            onClick={resetFilters}
            className="min-h-[36px] rounded-md border-0 bg-transparent px-2 text-xs font-medium text-brand-600 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
          >
            Reset filters
          </button>
        )}
      </div>

      {initialLoading ? (
        <div
          role="status"
          aria-label="Loading restaurant tables"
          className={gridClass}
        >
          {Array.from({ length: 6 }, (_, index) => (
            <TableSkeleton key={index} />
          ))}
        </div>
      ) : visibleTables.length === 0 ? (
        <EmptyTableState
          filtered={hasFilters}
          connected={connected}
          onReset={resetFilters}
        />
      ) : (
        <div className={gridClass}>
          {visibleTables.map((table) => {
            const tableAction = getPendingAction(table.id);

            return (
              <TableCard
                key={table.id}
                table={table}
                loading={loading}
                connected={connected}
                selected={selectedTableId === table.id}
                pendingAction={tableAction}
                onSelect={!busy ? onSelect : undefined}
                onAssign={
                  allowActions || tableAction === "assign"
                    ? onAssign
                    : undefined
                }
                onArrived={
                  allowActions || tableAction === "arrived"
                    ? onArrived
                    : undefined
                }
                onServed={
                  allowActions || tableAction === "served"
                    ? onServed
                    : undefined
                }
                onCleaned={
                  allowActions || tableAction === "cleaned"
                    ? onCleaned
                    : undefined
                }
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

function EmptyTableState({
  filtered,
  connected,
  onReset,
}: {
  filtered: boolean;
  connected: boolean;
  onReset: () => void;
}) {
  const title = filtered
    ? "No matching tables"
    : connected
      ? "No tables available"
      : "Table information unavailable";

  const description = filtered
    ? "Try a different search or change your selected filters."
    : connected
      ? "Restaurant tables will appear here when available."
      : "Table information could not be loaded from the current connection.";

  return (
    <div className="flex min-h-[240px] w-full min-w-0 flex-col items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-white px-5 py-10 text-center sm:min-h-[300px] sm:py-14">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <TableIcon />
      </div>

      <h3 className="m-0 text-base font-semibold text-heading sm:text-lg">
        {title}
      </h3>

      <p className="mb-0 mt-2 max-w-sm text-xs leading-relaxed text-muted sm:text-sm">
        {description}
      </p>

      {filtered && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 min-h-[40px] rounded-lg border-0 bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 motion-reduce:transition-none"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

function TableSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-full min-w-0 animate-pulse space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 motion-reduce:animate-none sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="h-10 w-10 shrink-0 rounded-xl bg-neutral-200" />

        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-4 w-2/3 rounded bg-neutral-200" />
          <div className="h-3 w-1/3 rounded bg-neutral-100" />
        </div>

        <div className="h-6 w-16 shrink-0 rounded-full bg-neutral-100" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="h-16 rounded-xl bg-neutral-100" />
        <div className="h-16 rounded-xl bg-neutral-100" />
      </div>

      <div className="h-1.5 rounded-full bg-neutral-100" />

      <div className="space-y-4 border-t border-neutral-100 py-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="flex items-center justify-between gap-3"
          >
            <div className="h-3 w-2/5 rounded bg-neutral-100" />
            <div className="h-3 w-1/4 rounded bg-neutral-200" />
          </div>
        ))}
      </div>

      <div className="h-10 rounded-lg bg-neutral-200" />
    </div>
  );
}

function SearchIcon() {
  return (
    <svg
      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4 4" />
    </svg>
  );
}

function RefreshIcon({
  spinning = false,
}: {
  spinning?: boolean;
}) {
  return (
    <svg
      className={`h-4 w-4 shrink-0 ${
        spinning ? "animate-spin motion-reduce:animate-none" : ""
      }`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 7v5h-5M4 17v-5h5" />
      <path d="M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1" />
    </svg>
  );
}

function TableIcon() {
  return (
    <svg
      className="h-7 w-7"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="6" width="18" height="5" rx="2" />
      <path d="M6 11v9M18 11v9M6 16h12" />
    </svg>
  );
}

export default TableGrid;