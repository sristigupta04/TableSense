import { useRef, useState } from "react";
import { api } from "../api";
import { useLive } from "../live";
import { useAuth } from "../auth";
import { enablePush } from "../push";
import { STATE_COLOR, STATE_LABEL } from "../types";

import {
  fmtDuration,
  seatedSeconds,
  sinceSeconds,
  URGENCY,
  useNow,
} from "../util";

type WaiterAction = "arrived" | "served" | "cleaned";

const actionMessages: Record<WaiterAction, string> = {
  arrived: "Arrival recorded successfully",
  served: "Food marked as served",
  cleaned: "Table marked as clean",
};

export default function Waiter() {
  const { tables, alerts, connected } = useLive();
  const { user } = useAuth();
  const now = useNow();

  const [message, setMessage] = useState("");
  const [hasError, setHasError] = useState(false);
  const [busy, setBusy] = useState("");
  const [pushLoading, setPushLoading] = useState(false);

  const actionLock = useRef(false);

  const assignedTables = tables
    .filter(
      (table) =>
        Boolean(user?.username) &&
        table.assigned_waiter === user?.username
    )
    .sort(
      (a, b) =>
        URGENCY[a.state] - URGENCY[b.state] ||
        a.table_id.localeCompare(b.table_id)
    );

  const serviceDue = assignedTables.filter(
    (table) =>
      table.state === "SERVICE_DUE" ||
      table.service_due
  ).length;

  const cleaningDue = assignedTables.filter(
    (table) => table.state === "NEEDS_CLEARING"
  ).length;

  const guestCount = assignedTables.reduce(
    (total, table) => total + table.people_count,
    0
  );

  const recentAlerts = alerts
    .filter(
      (alert) =>
        !alert.resolved &&
        (alert.role === "waiter" ||
          alert.role === "manager")
    )
    .sort((a, b) => b.id - a.id)
    .slice(0, 3);

  // Update table service status through the existing API.

  async function handleAction(
    tableId: string,
    action: WaiterAction
  ) {
    if (actionLock.current || !connected) {
      return;
    }

    actionLock.current = true;

    setBusy(`${tableId}-${action}`);
    setMessage("");
    setHasError(false);

    try {
      await api(
        `/api/tables/${encodeURIComponent(tableId)}/${action}`,
        {
          method: "POST",
          body: {},
        }
      );

      setMessage(
        `${tableId}: ${actionMessages[action]}`
      );
    } catch (error) {
      setHasError(true);

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to update the table. Please try again."
      );
    } finally {
      setBusy("");
      actionLock.current = false;
    }
  }

  // Enable notifications on the current device.

  async function handleEnablePush() {
    if (pushLoading) return;

    setPushLoading(true);
    setMessage("");
    setHasError(false);

    try {
      await enablePush();

      setMessage("Alerts enabled on this device.");
    } catch (error) {
      setHasError(true);

      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to enable notifications."
      );
    } finally {
      setPushLoading(false);
    }
  }

  const stats = [
    {
      label: "Assigned Tables",
      value: assignedTables.length,
      color: "text-neutral-900",
      background: "bg-neutral-50",
    },
    {
      label: "Active Guests",
      value: guestCount,
      color: "text-blue-600",
      background: "bg-blue-50",
    },
    {
      label: "Service Required",
      value: serviceDue,
      color: "text-red-600",
      background: "bg-red-50",
    },
    {
      label: "Cleaning Required",
      value: cleaningDue,
      color: "text-amber-600",
      background: "bg-amber-50",
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">

      {/* Dashboard header */}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-1 text-sm font-medium text-brand-600">
            Staff workspace
          </p>

          <h1 className="text-3xl font-bold text-neutral-900">
            Waiter Dashboard
          </h1>

          <p className="mt-2 text-sm text-neutral-500">
            Welcome, {user?.username ?? "Waiter"}. Manage your
            assigned tables and service activities.
          </p>
        </div>

        <div
          className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium ${
            connected
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              connected
                ? "bg-green-500"
                : "bg-red-500"
            }`}
          />

          {connected ? "Live connection" : "Disconnected"}
        </div>
      </div>

      {/* Service overview */}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-neutral-200 bg-white p-5"
          >
            <p className="text-sm font-medium text-neutral-500">
              {stat.label}
            </p>

            <div
              className={`mt-3 inline-flex min-w-14 items-center justify-center rounded-xl px-4 py-3 ${stat.background}`}
            >
              <span className={`text-3xl font-bold ${stat.color}`}>
                {stat.value}
              </span>
            </div>
          </div>
        ))}
      </div>

      {!connected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Live connection is unavailable. Displayed information
          may be outdated. Table actions are temporarily disabled.
        </div>
      )}

      {/* Notification settings */}

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">
            Service notifications
          </h2>

          <p className="mt-1 text-sm text-neutral-500">
            Receive restaurant alerts directly on this device.
          </p>
        </div>

        <button
          type="button"
          disabled={pushLoading}
          onClick={handleEnablePush}
          className="rounded-xl border border-brand-200 px-5 py-2.5 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pushLoading
            ? "Enabling..."
            : "Enable notifications"}
        </button>
      </section>

      {/* Action feedback */}

      {message && (
        <div
          role={hasError ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
            hasError
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-green-200 bg-green-50 text-green-700"
          }`}
        >
          <span>{message}</span>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setMessage("")}
            className="shrink-0 px-2 text-lg"
          >
            &times;
          </button>
        </div>
      )}

      {/* Recent alerts */}

      {recentAlerts.length > 0 && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-neutral-900">
            Recent alerts
          </h2>

          <div className="space-y-3">
            {recentAlerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-xl border p-4 ${
                  alert.level === "critical"
                    ? "border-red-200 bg-red-50"
                    : alert.level === "warning"
                    ? "border-amber-200 bg-amber-50"
                    : "border-blue-200 bg-blue-50"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-neutral-900">
                    {alert.table_id}
                  </span>

                  <span className="text-xs font-medium capitalize text-neutral-600">
                    {alert.level}
                  </span>
                </div>

                <p className="mt-1 text-sm text-neutral-700">
                  {alert.message}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Assigned tables */}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-neutral-900">
              My Tables
            </h2>

            <p className="mt-1 text-sm text-neutral-500">
              Monitor and manage your assigned tables.
            </p>
          </div>

          <span className="rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-600">
            {assignedTables.length} assigned
          </span>
        </div>

        {assignedTables.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
            <h3 className="text-lg font-semibold text-neutral-900">
              No assigned tables
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-neutral-500">
              Tables assigned by the restaurant manager will
              appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {assignedTables.map((table) => {
              const color = STATE_COLOR[table.state];

              const occupied =
                table.state === "OCCUPIED" ||
                table.state === "EATING" ||
                table.state === "SERVICE_DUE";

              const requiresCleaning =
                table.state === "NEEDS_CLEARING";

              const actionsDisabled =
                !connected || Boolean(busy);

              return (
                <article
                  key={table.table_id}
                  className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition-shadow hover:shadow-md"
                >
                  <div
                    className="h-1"
                    style={{ backgroundColor: color }}
                  />

                  <div className="space-y-5 p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xl font-bold text-neutral-900">
                        Table {table.table_id}
                      </h3>

                      <span
                        className="rounded-full px-3 py-1.5 text-xs font-semibold"
                        style={{
                          backgroundColor: `${color}18`,
                          color,
                        }}
                      >
                        {STATE_LABEL[table.state]}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-neutral-50 p-4">
                        <p className="text-xs text-neutral-500">
                          Guests
                        </p>

                        <p className="mt-1 text-xl font-bold text-neutral-900">
                          {table.people_count}
                        </p>
                      </div>

                      <div className="rounded-xl bg-neutral-50 p-4">
                        <p className="text-xs text-neutral-500">
                          {occupied
                            ? "Dining time"
                            : "Status duration"}
                        </p>

                        <p className="mt-1 text-lg font-bold text-neutral-900">
                          {occupied
                            ? fmtDuration(
                                seatedSeconds(table, now)
                              )
                            : table.since
                            ? fmtDuration(
                                sinceSeconds(table, now)
                              )
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-neutral-100 pt-4">
                      <div className="flex justify-between gap-2 text-sm">
                        <span className="text-neutral-500">
                          Assigned waiter
                        </span>

                        <span className="font-medium text-neutral-900">
                          {table.assigned_waiter ?? "Unassigned"}
                        </span>
                      </div>

                      <div className="flex justify-between gap-2 text-sm">
                        <span className="text-neutral-500">
                          Waiter arrival
                        </span>

                        <span
                          className={`font-medium ${
                            table.waiter_arrived_at
                              ? "text-green-600"
                              : "text-neutral-600"
                          }`}
                        >
                          {table.waiter_arrived_at
                            ? "Recorded"
                            : "Pending"}
                        </span>
                      </div>

                      <div className="flex justify-between gap-2 text-sm">
                        <span className="text-neutral-500">
                          Food served
                        </span>

                        <span
                          className={`font-medium ${
                            table.served
                              ? "text-green-600"
                              : "text-neutral-600"
                          }`}
                        >
                          {table.served ? "Completed" : "Pending"}
                        </span>
                      </div>
                    </div>

                    {occupied && (
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          disabled={
                            actionsDisabled ||
                            Boolean(table.waiter_arrived_at)
                          }
                          onClick={() =>
                            handleAction(table.table_id, "arrived")
                          }
                          className="rounded-xl border border-brand-300 px-4 py-3 text-sm font-semibold text-brand-600 transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busy === `${table.table_id}-arrived`
                            ? "Saving..."
                            : table.waiter_arrived_at
                            ? "Arrived"
                            : "Mark arrived"}
                        </button>

                        <button
                          type="button"
                          disabled={
                            actionsDisabled || table.served
                          }
                          onClick={() =>
                            handleAction(table.table_id, "served")
                          }
                          className="rounded-xl bg-brand-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {busy === `${table.table_id}-served`
                            ? "Saving..."
                            : table.served
                            ? "Served"
                            : "Mark served"}
                        </button>
                      </div>
                    )}

                    {requiresCleaning && (
                      <button
                        type="button"
                        disabled={actionsDisabled}
                        onClick={() =>
                          handleAction(table.table_id, "cleaned")
                        }
                        className="w-full rounded-xl bg-brand-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {busy === `${table.table_id}-cleaned`
                          ? "Saving..."
                          : "Mark table as cleaned"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <footer className="border-t border-neutral-200 py-4 text-center text-xs text-neutral-400">
        TableSense — Restaurant Staff Management
      </footer>
    </div>
  );
}