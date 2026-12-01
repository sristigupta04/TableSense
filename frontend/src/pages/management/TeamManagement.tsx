import {
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Link } from "react-router-dom";

import { useTables } from "../../hooks/useTables";
import { STATE_COLOR, STATE_LABEL } from "../../types";

import type { Table } from "../../types";

type TaskFilter =
  | "all"
  | "unassigned"
  | "service"
  | "cleaning";

type StaffSort =
  | "name"
  | "highest"
  | "lowest";

interface Feedback {
  type: "success" | "error";
  message: string;
}

interface Assignment {
  tableId: string;
  username: string;
}

const buttonClass =
  "!m-0 inline-flex items-center justify-center gap-2 !rounded-xl !border !border-solid !border-neutral-200 !bg-white !px-4 !py-2.5 text-sm font-medium !text-neutral-700 !shadow-none hover:!bg-neutral-100 disabled:opacity-50";

const inputClass =
  "!m-0 !h-10 !w-full !rounded-lg !border !border-solid !border-neutral-200 !bg-white !px-3 text-sm !text-neutral-700 outline-none focus:!border-orange-500";


// Table helpers

function isOccupied(table: Table) {
  return (
    table.raw_state === "OCCUPIED" ||
    table.raw_state === "SERVICE_DUE" ||
    table.raw_state === "EATING"
  );
}

function needsCleaning(table: Table) {
  return table.state === "NEEDS_CLEARING";
}

function needsService(table: Table) {
  return (
    isOccupied(table) &&
    !needsCleaning(table) &&
    !table.served
  );
}

function isAssignable(table: Table) {
  return isOccupied(table) || needsCleaning(table);
}

function getPriority(table: Table) {
  if (
    needsService(table) &&
    table.service_due
  ) {
    return 0;
  }

  if (needsCleaning(table)) return 1;
  if (needsService(table)) return 2;

  return 3;
}

function formatTime(value?: string | number | null) {
  if (value === null || value === undefined) {
    return "Not received";
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Unavailable"
    : date.toLocaleTimeString("en-IN");
}

function formatTimer(seconds?: number | null) {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds)
  ) {
    return "--:--";
  }

  const total = Math.max(
    0,
    Math.floor(seconds)
  );

  return `${String(
    Math.floor(total / 60)
  ).padStart(2, "0")}:${String(
    total % 60
  ).padStart(2, "0")}`;
}


// Workspace icons

const icons = {
  users: (
    <>
      <circle cx="9" cy="7" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3" />
      <path d="M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 3 5v3" />
    </>
  ),

  user: (
    <>
      <circle cx="12" cy="7" r="4" />
      <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
    </>
  ),

  tables: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),

  clean: (
    <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" />
  ),

  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),

  refresh: (
    <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
  ),

  check: (
    <path d="m5 12 4 4L19 6" />
  ),

  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16h.01" />
    </>
  ),

  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m16 16 4 4" />
    </>
  ),

  arrow: (
    <path d="M4 12h16m-6-6 6 6-6 6" />
  ),

  close: (
    <path d="m6 6 12 12M18 6 6 18" />
  ),
};

type IconName = keyof typeof icons;

function Icon({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {icons[name]}
    </svg>
  );
}


// Shared UI components

function Metric({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: IconName;
  color: string;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-neutral-200 bg-white p-4">

      <div className="flex items-start justify-between gap-2">

        <p className="!m-0 text-xs font-medium leading-relaxed text-neutral-500">
          {label}
        </p>

        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{
            color,
            backgroundColor: `${color}15`,
          }}
        >
          <Icon name={icon} />
        </div>

      </div>

      <p
        className="!mb-0 !mt-3 text-3xl font-bold"
        style={{ color }}
      >
        {value}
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

        <div>

          <h2 className="!m-0 text-lg font-semibold text-neutral-900">
            {title}
          </h2>

          {description && (
            <p className="!mb-0 !mt-1 text-xs text-neutral-500">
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
    <div className="rounded-xl bg-neutral-50 px-4 py-10 text-center text-sm text-neutral-500">
      {message}
    </div>
  );
}

function StatusBadge({
  state,
}: {
  state: Table["state"];
}) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold"
      style={{
        color: STATE_COLOR[state],
        backgroundColor: `${STATE_COLOR[state]}15`,
      }}
    >
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{
          backgroundColor: STATE_COLOR[state],
        }}
      />

      {STATE_LABEL[state]}
    </span>
  );
}

function WorkloadMetric({
  label,
  value,
  color = "text-neutral-900",
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-neutral-50 p-3">

      <p className="!m-0 text-[11px] text-neutral-500">
        {label}
      </p>

      <p className={`!mb-0 !mt-2 text-xl font-bold ${color}`}>
        {value}
      </p>

    </div>
  );
}


// Main team management workspace

export function TeamManagement() {
  const {
    liveTables,
    waiters,
    waitersLoading,
    waitersError,

    ready,
    connected,
    loading,
    refreshing,
    error,
    lastTableUpdateAt,

    canManageTables,
    canPerformActions,

    pendingAction,
    actionError,

    validateAction,
    performAction,
    clearActionError,

    refresh,
    refreshWaiters,
    reconnect,
  } = useTables({
    loadWaiters: true,
  });


  // Page controls

  const [staffSearch, setStaffSearch] =
    useState("");

  const [staffSort, setStaffSort] =
    useState<StaffSort>("name");

  const [taskSearch, setTaskSearch] =
    useState("");

  const [taskFilter, setTaskFilter] =
    useState<TaskFilter>("all");

  const [selectedWaiters, setSelectedWaiters] =
    useState<Record<string, string>>({});

  const [feedback, setFeedback] =
    useState<Feedback | null>(null);

  const [confirmation, setConfirmation] =
    useState<Assignment | null>(null);

  const [assigning, setAssigning] =
    useState(false);

  const actionLock = useRef(false);

  const assignmentSection =
    useRef<HTMLElement | null>(null);

  const busy =
    assigning || pendingAction !== null;

  const staffReady =
    !waitersLoading && !waitersError;

  const actionsEnabled =
    ready &&
    connected &&
    staffReady &&
    canManageTables &&
    canPerformActions &&
    !loading &&
    !busy;


  // Actual assignments from the backend

  const activeTables = useMemo(
    () => liveTables.filter(isAssignable),
    [liveTables]
  );

  const workloadByWaiter = useMemo(() => {
    const map = new Map<string, Table[]>();

    for (const table of activeTables) {
      const username = table.assigned_waiter;

      if (!username) continue;

      const assigned = map.get(username) ?? [];

      assigned.push(table);

      map.set(username, assigned);
    }

    return map;
  }, [activeTables]);


  // Staff directory

  const staff = useMemo(
    () =>
      waiters.map((waiter) => {
        const assigned =
          workloadByWaiter.get(waiter.username) ?? [];

        return {
          username: waiter.username,

          assigned,

          serviceCount:
            assigned.filter(needsService).length,

          cleaningCount:
            assigned.filter(needsCleaning).length,
        };
      }),
    [waiters, workloadByWaiter]
  );

  const visibleStaff = useMemo(() => {
    const query =
      staffSearch.trim().toLowerCase();

    return staff
      .filter((waiter) =>
        waiter.username.toLowerCase().includes(query)
      )
      .sort((first, second) => {
        const nameOrder =
          first.username.localeCompare(
            second.username
          );

        if (staffSort === "highest") {
          return (
            second.assigned.length -
            first.assigned.length ||
            nameOrder
          );
        }

        if (staffSort === "lowest") {
          return (
            first.assigned.length -
            second.assigned.length ||
            nameOrder
          );
        }

        return nameOrder;
      });
  }, [staff, staffSearch, staffSort]);


  // Team statistics

  const assignedStaffCount =
    staff.filter(
      (waiter) => waiter.assigned.length > 0
    ).length;

  const unassignedService = activeTables.filter(
    (table) =>
      needsService(table) &&
      !table.assigned_waiter
  );

  const unassignedCleaning = activeTables.filter(
    (table) =>
      needsCleaning(table) &&
      !table.assigned_waiter
  );


  // Searchable assignment center

  const visibleTasks = useMemo(() => {
    const query =
      taskSearch.trim().toLowerCase();

    return activeTables
      .filter((table) => {
        const matchesFilter =
          taskFilter === "all" ||
          (
            taskFilter === "unassigned" &&
            !table.assigned_waiter
          ) ||
          (
            taskFilter === "service" &&
            needsService(table)
          ) ||
          (
            taskFilter === "cleaning" &&
            needsCleaning(table)
          );

        const searchableText = [
          table.table_id,
          table.assigned_waiter,
          STATE_LABEL[table.state],
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return (
          matchesFilter &&
          searchableText.includes(query)
        );
      })
      .sort((first, second) =>
        getPriority(first) -
        getPriority(second) ||
        Number(Boolean(first.assigned_waiter)) -
        Number(Boolean(second.assigned_waiter)) ||
        first.table_id.localeCompare(
          second.table_id,
          undefined,
          { numeric: true }
        )
      );
  }, [activeTables, taskFilter, taskSearch]);


  // Display a waiter's current tasks.

  function viewWaiterAssignments(
    username: string
  ) {
    setTaskFilter("all");
    setTaskSearch(username);

    assignmentSection.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }


  // Assignment validation

  function showError(message: string) {
    setFeedback({
      type: "error",
      message,
    });
  }

  function requestAssignment(
    tableId: string
  ) {
    if (!actionsEnabled) return;

    const username =
      selectedWaiters[tableId]?.trim();

    if (!username) {
      showError("Select a waiter first.");
      return;
    }

    const validationError =
      validateAction(
        tableId,
        "assign",
        username
      );

    if (validationError) {
      showError(validationError);
      return;
    }

    setFeedback(null);

    setConfirmation({
      tableId,
      username,
    });
  }


  // Save assignments through the shared backend action handler.

  async function confirmAssignment() {
    if (
      !confirmation ||
      actionLock.current
    ) {
      return;
    }

    const { tableId, username } =
      confirmation;

    if (!actionsEnabled) {
      setConfirmation(null);

      showError(
        "Assignment is currently unavailable. Refresh and try again."
      );

      return;
    }

    const validationError =
      validateAction(
        tableId,
        "assign",
        username
      );

    if (validationError) {
      setConfirmation(null);
      showError(validationError);

      return;
    }

    actionLock.current = true;

    setAssigning(true);
    setFeedback(null);

    clearActionError();

    try {
      const result = await performAction(
        tableId,
        "assign",
        username
      );

      if (!result.ok) {
        showError(result.error);
        return;
      }

      setFeedback({
        type: "success",
        message:
          `${tableId} successfully assigned to ${username}.`,
      });

      setSelectedWaiters((previous) => {
        const next = { ...previous };

        delete next[tableId];

        return next;
      });

    } catch (err) {
      showError(
        err instanceof Error
          ? err.message
          : "Unable to assign the selected waiter."
      );
    } finally {
      setConfirmation(null);

      actionLock.current = false;
      setAssigning(false);
    }
  }


  // Route permissions remain enforced by the backend.

  if (!canManageTables) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center">

        <h2 className="!m-0 text-lg font-semibold">
          Manager access required
        </h2>

        <p className="text-sm text-neutral-500">
          Only restaurant managers can manage staff assignments.
        </p>

        <Link
          to="/waiter"
          className="text-sm font-semibold !text-orange-600"
        >
          Return to workspace
        </Link>

      </div>
    );
  }


  return (
    <main className="!m-0 w-full min-w-0 !max-w-none space-y-5 !p-0">

      {/* Workspace header */}

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="!m-0 text-[11px] font-semibold uppercase tracking-wider text-orange-600">
            Restaurant Administration
          </p>

          <h1 className="!mb-0 !mt-1 text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            Team Management
          </h1>

          <p className="!mb-0 !mt-2 text-sm text-neutral-500">
            Manage restaurant staff, monitor workload
            and coordinate table assignments.
          </p>

        </div>

        <div className="flex flex-wrap items-center gap-2">

          {!connected && (
            <button
              type="button"
              onClick={reconnect}
              className={buttonClass}
            >
              Reconnect
            </button>
          )}

          <button
            type="button"
            disabled={refreshing || busy}
            onClick={() => void refresh()}
            className={buttonClass}
          >
            <Icon
              name="refresh"
              className={`h-4 w-4 ${
                refreshing ? "animate-spin" : ""
              }`}
            />

            {refreshing
              ? "Refreshing..."
              : "Refresh team"}
          </button>

          <Link to="/account/security" className="rounded-xl border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-semibold !text-orange-700 !no-underline">Invite staff</Link>
          <Link
            to="/waiter"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-semibold !text-white !no-underline hover:bg-orange-600"
          >
            <Icon
              name="users"
              className="h-4 w-4"
            />

            Waiter Dashboard
          </Link>

        </div>

      </header>


      {/* Backend status and feedback */}

      {!connected && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700"
        >
          Live updates are unavailable.
          Staff assignments may be outdated.
          Assignment changes are temporarily disabled.
        </div>
      )}

      {(error || actionError) && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error || actionError}
        </div>
      )}

      {waitersError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-700"
        >
          <span>{waitersError}</span>

          <button
            type="button"
            disabled={busy || waitersLoading}
            onClick={() => void refreshWaiters()}
            className={buttonClass}
          >
            Retry staff list
          </button>
        </div>
      )}

      {feedback && (
        <div
          role={
            feedback.type === "success"
              ? "status"
              : "alert"
          }
          className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
            feedback.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >

          <div className="flex items-center gap-2">

            <Icon
              name={
                feedback.type === "success"
                  ? "check"
                  : "alert"
              }
            />

            <span>{feedback.message}</span>

          </div>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback(null)}
            className="!m-0 !border-0 !bg-transparent !p-1 !text-current !shadow-none"
          >
            <Icon
              name="close"
              className="h-4 w-4"
            />
          </button>

        </div>
      )}


      {/* Team performance metrics */}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">

        <Metric
          label="Registered waiters"
          value={
            staffReady ? staff.length : "—"
          }
          icon="users"
          color="#2563eb"
        />

        <Metric
          label="Waiters with assignments"
          value={
            staffReady && ready
              ? assignedStaffCount
              : "—"
          }
          icon="user"
          color="#16a34a"
        />

        <Metric
          label="Unassigned service tasks"
          value={
            ready
              ? unassignedService.length
              : "—"
          }
          icon="clock"
          color="#dc2626"
        />

        <Metric
          label="Unassigned cleaning tasks"
          value={
            ready
              ? unassignedCleaning.length
              : "—"
          }
          icon="clean"
          color="#d97706"
        />

      </section>


      {/* Staff directory */}

      <Panel
        title="Staff Directory"
        description="Registered waiter accounts and their current workload."
        action={
          <span className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-600">
            {staffReady
              ? `${staff.length} waiters`
              : "Loading staff"}
          </span>
        }
      >

        <div className="mb-5 flex flex-col gap-3 sm:flex-row">

          <div className="relative min-w-0 flex-1">

            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            />

            <input
              type="search"
              value={staffSearch}
              placeholder="Search staff..."
              aria-label="Search restaurant staff"
              onChange={(event) =>
                setStaffSearch(event.target.value)
              }
              className={`${inputClass} !pl-10`}
            />

          </div>

          <select
            value={staffSort}
            aria-label="Sort restaurant staff"
            onChange={(event) =>
              setStaffSort(
                event.target.value as StaffSort
              )
            }
            className={`${inputClass} sm:!w-48`}
          >
            <option value="name">
              Name
            </option>

            <option value="highest">
              Highest workload
            </option>

            <option value="lowest">
              Lowest workload
            </option>
          </select>

        </div>


        {waitersLoading ? (
          <EmptyState
            message="Loading registered waiter accounts..."
          />
        ) : waitersError ? (
          <EmptyState
            message="Staff directory is currently unavailable."
          />
        ) : visibleStaff.length === 0 ? (
          <EmptyState
            message={
              staffSearch
                ? "No matching waiter accounts."
                : "No registered waiter accounts received."
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">

            {visibleStaff.map((waiter) => (
              <article
                key={waiter.username}
                className="min-w-0 rounded-xl border border-neutral-200 p-4 transition-shadow hover:shadow-sm"
              >

                {/* Staff identity */}

                <div className="flex items-center gap-3">

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-100 text-lg font-semibold text-orange-700">
                    {waiter.username
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="min-w-0 flex-1">

                    <h3 className="!m-0 truncate text-sm font-semibold text-neutral-900">
                      {waiter.username}
                    </h3>

                    <p className="!mb-0 !mt-1 text-xs text-neutral-500">
                      Restaurant Waiter
                    </p>

                  </div>

                </div>


                {/* Workload */}

                <div className="mt-4 grid grid-cols-3 gap-2">

                  <WorkloadMetric
                    label="Assigned"
                    value={
                      ready
                        ? waiter.assigned.length
                        : "—"
                    }
                    color="text-blue-600"
                  />

                  <WorkloadMetric
                    label="Service"
                    value={
                      ready
                        ? waiter.serviceCount
                        : "—"
                    }
                    color="text-orange-600"
                  />

                  <WorkloadMetric
                    label="Cleaning"
                    value={
                      ready
                        ? waiter.cleaningCount
                        : "—"
                    }
                    color="text-amber-600"
                  />

                </div>


                {/* Assigned tables */}

                <div className="mt-4 border-t border-neutral-100 pt-4">

                  <p className="!m-0 text-xs font-medium text-neutral-500">
                    Current table assignments
                  </p>

                  {!ready ? (
                    <p className="text-xs text-neutral-500">
                      Assignments unavailable.
                    </p>
                  ) : waiter.assigned.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No current assignments.
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">

                      {waiter.assigned.map((table) => (
                        <span
                          key={table.table_id}
                          className="rounded-lg bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-neutral-700"
                        >
                          {table.table_id}
                        </span>
                      ))}

                    </div>
                  )}

                </div>

                <button
                  type="button"
                  disabled={!ready || busy}
                  onClick={() =>
                    viewWaiterAssignments(
                      waiter.username
                    )
                  }
                  className="!mb-0 !mt-4 !flex !w-full items-center justify-between gap-2 !rounded-lg !border !border-solid !border-orange-100 !bg-orange-50 !px-3 !py-2.5 text-xs font-semibold !text-orange-600 !shadow-none hover:!bg-orange-100 disabled:opacity-50"
                >
                  View assignments

                  <Icon
                    name="arrow"
                    className="h-4 w-4"
                  />
                </button>

              </article>
            ))}

          </div>
        )}

      </Panel>


      {/* Assignment center */}

      <section
        ref={assignmentSection}
        className="scroll-mt-6"
      >

        <Panel
          title="Assignment Center"
          description="Assign or reassign staff to occupied tables and cleaning tasks."
          action={
            <span className="text-xs font-medium text-neutral-500">
              {ready
                ? `${visibleTasks.length} tables`
                : "Loading"}
            </span>
          }
        >

          {/* Filters */}

          <div className="mb-5 space-y-3">

            <input
              type="search"
              value={taskSearch}
              aria-label="Search table assignments"
              placeholder="Search table or waiter..."
              onChange={(event) =>
                setTaskSearch(event.target.value)
              }
              className={inputClass}
            />

            <div
              role="group"
              aria-label="Filter assignment types"
              className="flex flex-wrap gap-2"
            >

              {([
                ["all", "All tables"],
                ["unassigned", "Unassigned"],
                ["service", "Service"],
                ["cleaning", "Cleaning"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={taskFilter === value}
                  onClick={() => setTaskFilter(value)}
                  className={`!m-0 !rounded-lg !border !border-solid !px-3 !py-2.5 text-xs font-medium !shadow-none ${
                    taskFilter === value
                      ? "!border-orange-200 !bg-orange-50 !text-orange-600"
                      : "!border-neutral-200 !bg-white !text-neutral-600 hover:!bg-neutral-50"
                  }`}
                >
                  {label}
                </button>
              ))}

              {(taskSearch || taskFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setTaskSearch("");
                    setTaskFilter("all");
                  }}
                  className="!m-0 !border-0 !bg-transparent !px-3 !py-2 text-xs font-medium !text-orange-600 !shadow-none"
                >
                  Clear filters
                </button>
              )}

            </div>

          </div>


          {/* Current assignments */}

          {!ready ? (
            <EmptyState
              message="Waiting for live restaurant data..."
            />
          ) : visibleTasks.length === 0 ? (
            <EmptyState
              message="No matching service or cleaning assignments."
            />
          ) : (
            <div className="space-y-3">

              {visibleTasks.map((table) => {
                const selected =
                  selectedWaiters[table.table_id] ?? "";

                const cleaning =
                  needsCleaning(table);

                const pending =
                  pendingAction?.tableId === table.table_id;

                const validationError =
                  selected && actionsEnabled
                    ? validateAction(
                        table.table_id,
                        "assign",
                        selected
                      )
                    : null;

                return (
                  <article
                    key={table.table_id}
                    className="rounded-xl border border-neutral-200 p-4"
                  >

                    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">

                      {/* Table information */}

                      <div className="min-w-0">

                        <div className="flex items-center gap-3">

                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                              cleaning
                                ? "bg-amber-50 text-amber-600"
                                : "bg-orange-50 text-orange-600"
                            }`}
                          >
                            <Icon
                              name={
                                cleaning
                                  ? "clean"
                                  : "tables"
                              }
                            />
                          </div>

                          <div className="min-w-0">

                            <h3 className="!m-0 text-base font-semibold">
                              {table.table_id}
                            </h3>

                            <div className="mt-1">
                              <StatusBadge
                                state={table.state}
                              />
                            </div>

                          </div>

                        </div>

                        <div className="mt-4 space-y-2 text-xs text-neutral-500">

                          <p className="!m-0">
                            Current waiter:{" "}
                            <strong className="break-words text-neutral-800">
                              {table.assigned_waiter ??
                                "Unassigned"}
                            </strong>
                          </p>

                          <p className="!m-0">
                            Guests: {table.people_count}
                          </p>

                          {needsService(table) &&
                            !table.waiter_arrived_at && (
                              <p className="!m-0">
                                Response remaining:{" "}
                                <strong className="text-orange-600">
                                  {formatTimer(
                                    table.response_remaining_seconds
                                  )}
                                </strong>
                              </p>
                            )}

                          {table.waiter_arrived_at && !cleaning && (
                            <p className="!m-0 text-green-600">
                              Arrival recorded
                            </p>
                          )}

                        </div>

                      </div>


                      {/* Assignment form */}

                      <div className="min-w-0 space-y-3">

                        <label
                          htmlFor={`waiter-${table.table_id}`}
                          className="!m-0 block text-xs font-medium text-neutral-600"
                        >
                          {table.assigned_waiter
                            ? "Reassign waiter"
                            : "Assign waiter"}
                        </label>

                        <select
                          id={`waiter-${table.table_id}`}
                          value={selected}
                          disabled={!actionsEnabled}
                          onChange={(event) => {
                            const username =
                              event.target.value;

                            setSelectedWaiters(
                              (previous) => ({
                                ...previous,
                                [table.table_id]:
                                  username,
                              })
                            );
                          }}
                          className={inputClass}
                        >

                          <option value="">
                            Select waiter
                          </option>

                          {[...staff]
                            .sort((first, second) =>
                              first.assigned.length -
                              second.assigned.length ||
                              first.username.localeCompare(
                                second.username
                              )
                            )
                            .map((waiter) => (
                              <option
                                key={waiter.username}
                                value={waiter.username}
                                disabled={
                                  waiter.username ===
                                  table.assigned_waiter
                                }
                              >
                                {waiter.username}
                                {" — "}
                                {waiter.assigned.length}
                                {" assigned"}
                              </option>
                            ))}

                        </select>

                        <button
                          type="button"
                          disabled={
                            !actionsEnabled ||
                            !selected ||
                            Boolean(validationError)
                          }
                          onClick={() =>
                            requestAssignment(
                              table.table_id
                            )
                          }
                          className="!m-0 !w-full !rounded-xl !border-0 !bg-orange-500 !px-4 !py-3 text-sm font-semibold !text-white !shadow-none hover:!bg-orange-600 disabled:opacity-50"
                        >
                          {pending
                            ? "Saving..."
                            : table.assigned_waiter
                              ? "Reassign waiter"
                              : "Assign waiter"}
                        </button>

                        {validationError && (
                          <p className="!m-0 text-xs text-red-600">
                            {validationError}
                          </p>
                        )}

                        {waiters.length === 0 &&
                          staffReady && (
                            <p className="!m-0 text-xs text-neutral-500">
                              No waiter accounts available.
                            </p>
                          )}

                      </div>

                    </div>

                  </article>
                );
              })}

            </div>
          )}

        </Panel>

      </section>


      {/* Related restaurant features */}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">

        {([
          {
            title: "Live Floor",
            description: "Manage restaurant tables",
            path: "/floor",
            icon: "tables",
          },
          {
            title: "Waiter Dashboard",
            description: "Monitor active service tasks",
            path: "/waiter",
            icon: "users",
          },
          {
            title: "Staffing Analytics",
            description: "Review staffing recommendations",
            path: "/analytics",
            icon: "clock",
          },
        ] as const).map((item) => (
          <Link
            key={item.path}
            to={item.path}
            className="flex min-w-0 items-center gap-3 rounded-xl border border-neutral-200 bg-white p-4 !no-underline hover:border-orange-300 hover:bg-orange-50"
          >

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Icon name={item.icon} />
            </div>

            <div className="min-w-0 flex-1">

              <p className="!m-0 text-sm font-semibold !text-neutral-900">
                {item.title}
              </p>

              <p className="!mb-0 !mt-1 text-xs text-neutral-500">
                {item.description}
              </p>

            </div>

            <Icon
              name="arrow"
              className="h-4 w-4 text-neutral-400"
            />

          </Link>
        ))}

      </div>


      {/* Assignment confirmation */}

      {confirmation && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="assignment-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >

            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
              <Icon
                name="users"
                className="h-6 w-6"
              />
            </div>

            <h2
              id="assignment-title"
              className="!m-0 text-xl font-bold"
            >
              Confirm assignment
            </h2>

            <p className="!mb-0 !mt-3 text-sm leading-relaxed text-neutral-500">
              Assign{" "}
              <strong className="text-neutral-900">
                {confirmation.username}
              </strong>{" "}
              to table{" "}
              <strong className="text-neutral-900">
                {confirmation.tableId}
              </strong>
              ?
            </p>

            <p className="!mb-0 !mt-2 text-xs text-neutral-500">
              This will replace any existing assignment
              if the backend authorizes the change.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3">

              <button
                type="button"
                disabled={assigning}
                onClick={() =>
                  setConfirmation(null)
                }
                className={buttonClass}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={assigning}
                onClick={() =>
                  void confirmAssignment()
                }
                className="!m-0 !rounded-xl !border-0 !bg-orange-500 !px-4 !py-3 text-sm font-semibold !text-white !shadow-none hover:!bg-orange-600 disabled:opacity-50"
              >
                {assigning
                  ? "Saving..."
                  : "Confirm"}
              </button>

            </div>

          </section>

        </div>
      )}


      {/* Workspace footer */}

      <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs text-neutral-400">

        <span>
          Last table update:{" "}
          {formatTime(lastTableUpdateAt)}
        </span>

        <span>
          TableSense Staff Management
        </span>

        <Link
          to="/"
          className="!text-orange-600 !no-underline"
        >
          Back to Dashboard
        </Link>

      </div>

    </main>
  );
}

export default TeamManagement;