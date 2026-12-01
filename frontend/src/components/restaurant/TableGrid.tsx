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
  "grid grid-cols-1 items-start gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";


// Sort table records without modifying live data.

function compareTables(
  first: RestaurantTable,
  second: RestaurantTable,
  sortBy: SortOption
) {
  let result = 0;

  switch (sortBy) {
    case "status":
      result =
        statusPriority[first.state] -
        statusPriority[second.state];
      break;

    case "guests":
      result = second.guestCount - first.guestCount;
      break;

    case "capacity":
      result =
        (second.capacity ?? -1) -
        (first.capacity ?? -1);
      break;

    case "duration":
      result =
        (second.seatedSeconds ?? -1) -
        (first.seatedSeconds ?? -1);
      break;

    case "name":
      result = (first.name ?? first.id).localeCompare(
        second.name ?? second.id,
        undefined,
        { numeric: true }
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


// Loading placeholder

function TableSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="animate-pulse space-y-4 rounded-2xl border border-neutral-200 bg-white p-5"
    >
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-neutral-200" />

        <div className="flex-1 space-y-2">
          <div className="h-4 w-20 rounded bg-neutral-200" />
          <div className="h-3 w-14 rounded bg-neutral-100" />
        </div>

        <div className="h-6 w-16 rounded-full bg-neutral-100" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="h-16 rounded-xl bg-neutral-100" />
        <div className="h-16 rounded-xl bg-neutral-100" />
      </div>

      <div className="h-2 rounded-full bg-neutral-100" />

      <div className="space-y-3 py-2">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-3 rounded bg-neutral-100"
          />
        ))}
      </div>

      <div className="h-10 rounded-xl bg-neutral-200" />
    </div>
  );
}


// Empty table results

function EmptyState({
  filtered,
  onReset,
}: {
  filtered: boolean;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
      <div className="mb-4 rounded-2xl bg-brand-50 p-4 text-brand-500">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-8 w-8"
          aria-hidden="true"
        >
          <rect x="3" y="6" width="18" height="5" rx="2" />
          <path d="M6 11v9M18 11v9M6 16h12" />
        </svg>
      </div>

      <h3 className="text-lg font-semibold text-neutral-900">
        {filtered
          ? "No matching tables"
          : "No table data available"}
      </h3>

      <p className="mt-2 max-w-sm text-sm leading-relaxed text-neutral-500">
        {filtered
          ? "Try another search or change your status filters."
          : "Restaurant tables will appear when backend data is received."}
      </p>

      {filtered && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 rounded-xl bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-600"
        >
          Clear filters
        </button>
      )}
    </div>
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
  const [status, setStatus] =
    useState<StatusFilter>("ALL");

  const [sortBy, setSortBy] =
    useState<SortOption>("name");

  const busy = pendingAction !== null;

  const allowActions =
    connected && !busy && !loading;

  const hasFilters =
    search.trim() !== "" || status !== "ALL";

  const hasCustomSort = sortBy !== "name";


  // Count tables according to their actual backend status.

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
      counts[table.state] += 1;
    }

    return counts;
  }, [tables]);


  // Search, filter and sort received table records.

  const visibleTables = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tables
      .filter((table) => {
        if (
          status !== "ALL" &&
          table.state !== status
        ) {
          return false;
        }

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


  // Identify the table associated with a pending operation.

  function getPendingAction(
    tableId: string
  ): TableAction | null {
    if (!pendingAction) {
      return null;
    }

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
      className={`min-w-0 space-y-5 ${className}`}
    >
      {/* Grid header */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-neutral-900">
            Restaurant Tables
          </h2>

          <p className="mt-1 text-sm text-neutral-500">
            Monitor table occupancy, waiter assignments
            and cleaning tasks.
          </p>
        </div>

        {onRefresh && (
          <button
            type="button"
            disabled={refreshing || busy}
            onClick={onRefresh}
            className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-600 transition hover:border-brand-300 hover:text-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.7}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`h-4 w-4 ${
                refreshing ? "animate-spin" : ""
              }`}
            >
              <path d="M20 7v5h-5M4 17v-5h5" />
              <path d="M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1" />
            </svg>

            {refreshing
              ? "Refreshing..."
              : "Refresh"}
          </button>
        )}
      </div>


      {/* Search and filters */}

      <div className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row">

          <div className="relative min-w-0 flex-1">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 4 4" />
            </svg>

            <input
              type="search"
              value={search}
              aria-label="Search restaurant tables"
              placeholder="Search table, status or waiter..."
              onChange={(event) =>
                setSearch(event.target.value)
              }
              className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-10 pr-4 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-brand-500"
            />
          </div>

          <select
            value={sortBy}
            aria-label="Sort restaurant tables"
            onChange={(event) =>
              setSortBy(event.target.value as SortOption)
            }
            className="h-11 rounded-xl border border-neutral-200 bg-white px-4 text-sm text-neutral-700 outline-none focus:border-brand-500"
          >
            {sortOptions.map((option) => (
              <option
                key={option.value}
                value={option.value}
              >
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div
          role="group"
          aria-label="Filter tables by status"
          className="flex flex-wrap gap-2"
        >
          {statusFilters.map((filter) => {
            const active = status === filter;

            return (
              <button
                key={filter}
                type="button"
                aria-pressed={active}
                onClick={() => setStatus(filter)}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? "border-brand-200 bg-brand-50 text-brand-700"
                    : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
                }`}
              >
                {filter === "ALL"
                  ? "All tables"
                  : STATE_LABEL[filter]}

                <span
                  className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] ${
                    active
                      ? "bg-brand-100 text-brand-700"
                      : "bg-neutral-100 text-neutral-500"
                  }`}
                >
                  {statusCounts[filter]}
                </span>
              </button>
            );
          })}
        </div>
      </div>


      {/* Connection status */}

      {!connected && !loading && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700"
        >
          Live connection is unavailable. Displayed table
          information may be outdated. Service actions
          are temporarily disabled.
        </div>
      )}


      {/* Results summary */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          aria-live="polite"
          className="text-sm text-neutral-500"
        >
          {loading && tables.length === 0
            ? "Loading restaurant tables..."
            : `Showing ${visibleTables.length} of ${tables.length} tables`}
        </p>

        {(hasFilters || hasCustomSort) && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-brand-600 hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>


      {/* Initial loading */}

      {loading && tables.length === 0 ? (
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
        <EmptyState
          filtered={hasFilters}
          onReset={resetFilters}
        />
      ) : (

        /* Actual restaurant table records */

        <div className={gridClass}>
          {visibleTables.map((table) => {
            const tableAction =
              getPendingAction(table.id);

            return (
              <TableCard
                key={table.id}
                table={table}
                loading={loading}
                connected={connected}
                selected={
                  selectedTableId === table.id
                }
                pendingAction={tableAction}
                onSelect={
                  !busy
                    ? onSelect
                    : undefined
                }
                onAssign={
                  allowActions ||
                  tableAction === "assign"
                    ? onAssign
                    : undefined
                }
                onArrived={
                  allowActions ||
                  tableAction === "arrived"
                    ? onArrived
                    : undefined
                }
                onServed={
                  allowActions ||
                  tableAction === "served"
                    ? onServed
                    : undefined
                }
                onCleaned={
                  allowActions ||
                  tableAction === "cleaned"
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

export default TableGrid;