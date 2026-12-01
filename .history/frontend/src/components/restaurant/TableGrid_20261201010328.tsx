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

  // Calculate counts from received backend tables.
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

    tables.forEach((table) => {
      counts[table.state] += 1;
    });

    return counts;
  }, [tables]);

  // Filter and sort without modifying shared live data.
  const visibleTables = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tables
      .filter((table) => {
        const matchesStatus =
          status === "ALL" || table.state === status;

        const searchableText = [
          table.id,
          table.name,
          table.waiter,
          STATE_LABEL[table.state],
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return matchesStatus && searchableText.includes(query);
      })
      .sort((first, second) => {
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
          default:
            break;
        }

        return (
          result ||
          first.id.localeCompare(second.id, undefined, {
            numeric: true,
          })
        );
      });
  }, [tables, search, status, sortBy]);

  const hasFilters =
    search.trim() !== "" || status !== "ALL";

  const busy = pendingAction !== null;

  function resetFilters() {
    setSearch("");
    setStatus("ALL");
    setSortBy("name");
  }

  function getPendingAction(
    tableId: string
  ): TableAction | null {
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
      className={`min-w-0 space-y-5 ${className}`}
    >
      {/* Grid header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-semibold text-heading">
            Restaurant Tables
          </h2>

          <p className="mb-0 mt-1 text-sm text-neutral-500">
            Monitor occupancy and table service.
          </p>
        </div>

        {onRefresh && (
          <button
            type="button"
            disabled={refreshing}
            onClick={onRefresh}
            className="
              flex cursor-pointer items-center gap-2
              rounded-xl border border-solid border-neutral-200
              bg-white px-4 py-2.5 text-sm font-medium
              text-neutral-600 hover:border-orange-300
              hover:text-orange-600 disabled:opacity-50
            "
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

            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
        )}
      </div>

      {/* Search and sorting */}
      <div
        className="
          space-y-4 rounded-2xl border border-solid
          border-neutral-200 bg-white p-4
        "
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              aria-hidden="true"
              className="
                pointer-events-none absolute left-3
                top-1/2 h-4 w-4 -translate-y-1/2
                text-neutral-400
              "
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m16 16 4 4" />
            </svg>

            <input
              type="search"
              value={search}
              aria-label="Search restaurant tables"
              placeholder="Search table, status or waiter..."
              onChange={(event) => setSearch(event.target.value)}
              className="
                h-11 w-full rounded-xl border border-solid
                border-neutral-200 bg-neutral-50 pl-10 pr-3
                text-sm text-heading placeholder:text-neutral-400
                focus:border-orange-500 focus:outline-none
              "
            />
          </div>

          <select
            value={sortBy}
            aria-label="Sort restaurant tables"
            onChange={(event) => {
              setSortBy(event.target.value as SortOption);
            }}
            className="
              h-11 rounded-xl border border-solid
              border-neutral-200 bg-white px-3
              text-sm text-neutral-600
              focus:border-orange-500 focus:outline-none
            "
          >
            <option value="name">Table name</option>
            <option value="status">Needs attention first</option>
            <option value="guests">Most guests</option>
            <option value="capacity">Highest capacity</option>
            <option value="duration">Longest seated duration</option>
          </select>
        </div>

        {/* Status filters */}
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
                className={`
                  inline-flex cursor-pointer items-center gap-2
                  rounded-full border border-solid px-3 py-2
                  text-xs font-medium transition-colors
                  ${
                    active
                      ? "border-orange-200 bg-orange-50 text-orange-700"
                      : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50"
                  }
                `}
              >
                {filter === "ALL"
                  ? "All tables"
                  : STATE_LABEL[filter]}

                <span
                  className={`
                    rounded-full px-1.5 py-0.5 text-[10px]
                    ${
                      active
                        ? "bg-orange-100 text-orange-700"
                        : "bg-neutral-100 text-neutral-500"
                    }
                  `}
                >
                  {statusCounts[filter]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Connection warning */}
      {!connected && !loading && (
        <div
          role="status"
          className="
            rounded-xl border border-solid border-amber-200
            bg-amber-50 p-3 text-sm text-amber-700
          "
        >
          Live connection unavailable. Showing received table data.
          Service actions are disabled.
        </div>
      )}

      {/* Results summary */}
      <div className="flex items-center justify-between gap-3">
        <p
          aria-live="polite"
          className="m-0 text-sm text-neutral-500"
        >
          {loading && tables.length === 0
            ? "Loading tables..."
            : `Showing ${visibleTables.length} of ${tables.length} tables`}
        </p>

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="
              cursor-pointer border-0 bg-transparent
              text-xs font-medium text-orange-600
              hover:underline
            "
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Initial loading */}
      {loading && tables.length === 0 ? (
        <div
          role="status"
          aria-label="Loading restaurant tables"
          className="
            grid grid-cols-1 gap-4
            sm:grid-cols-2 xl:grid-cols-3
            2xl:grid-cols-4
          "
        >
          {Array.from({ length: 6 }, (_, index) => (
            <TableSkeleton key={index} />
          ))}
        </div>
      ) : visibleTables.length === 0 ? (
        <div
          className="
            flex flex-col items-center justify-center
            rounded-2xl border border-dashed
            border-neutral-300 bg-white px-6 py-14
            text-center
          "
        >
          <div className="mb-4 rounded-2xl bg-neutral-100 p-4 text-neutral-400">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-8 w-8"
            >
              <rect x="3" y="6" width="18" height="5" rx="2" />
              <path d="M6 11v9M18 11v9M6 16h12" />
            </svg>
          </div>

          <h3 className="m-0 text-base font-semibold text-heading">
            {hasFilters
              ? "No matching tables"
              : "No table data available"}
          </h3>

          <p className="mb-0 mt-2 max-w-sm text-sm text-neutral-500">
            {hasFilters
              ? "Try another search or clear your status filters."
              : "Restaurant tables will appear when backend data is received."}
          </p>

          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="
                mt-5 cursor-pointer rounded-xl border-0
                bg-orange-500 px-4 py-2.5 text-sm
                font-medium text-white hover:bg-orange-600
              "
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        /* Actual restaurant table records */
        <div
          className="
            grid grid-cols-1 items-start gap-4
            sm:grid-cols-2 xl:grid-cols-3
            2xl:grid-cols-4
          "
        >
          {visibleTables.map((table) => {
            const tableAction = getPendingAction(table.id);

            // Block additional operations while one is pending.
            const allowActions =
              connected && !busy && !loading;

            return (
              <TableCard
                key={table.id}
                table={table}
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

function TableSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="
        animate-pulse space-y-4 rounded-2xl
        border border-solid border-neutral-200
        bg-white p-4
      "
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
        <div className="h-3 rounded bg-neutral-100" />
        <div className="h-3 rounded bg-neutral-100" />
        <div className="h-3 rounded bg-neutral-100" />
        <div className="h-3 rounded bg-neutral-100" />
      </div>

      <div className="h-10 rounded-xl bg-neutral-200" />
    </div>
  );
}

export default TableGrid;