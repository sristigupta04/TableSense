
import { useEffect, useState } from "react";
import { api } from "../api";
import { useLive } from "../live";
import {
  QueueInfo,
  STATE_COLOR,
  STATE_LABEL,
  TState,
  Table,
} from "../types";
import {
  fmtDuration,
  seatedSeconds,
  sinceSeconds,
  useNow,
} from "../util";

type Waiter = {
  username: string;
};

export default function Floor() {
  const { tables, layout, alerts, queueCount, connected } = useLive();
  const now = useNow();

  const [queue, setQueue] = useState<QueueInfo | null>(null);
  const [waiters, setWaiters] = useState<Waiter[]>([]);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const loadQueue = () => {
      api<QueueInfo>("/api/queue")
        .then(setQueue)
        .catch((err) => console.error("Queue info loading failed:", err));
    };

    loadQueue();

    const id = window.setInterval(loadQueue, 10000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    api<Waiter[]>("/api/waiters")
      .then(setWaiters)
      .catch((err) => {
        console.error("Waiter loading failed:", err);
        setMessage("Could not load waiters. Check manager login.");
      });
  }, []);

  const assignWaiter = async (
    tableId: string,
    currentWaiter?: string | null
  ) => {
    const username = selected[tableId] || currentWaiter || "";

    if (!username) {
      setMessage("Please select a waiter first.");
      return;
    }

    setBusy(tableId);
    setMessage("");

    try {
      await api(`/api/tables/${tableId}/assign`, {
        method: "POST",
        body: { waiter_username: username },
      });

      setMessage(`${username} assigned to ${tableId}.`);

      setSelected((old) => ({
        ...old,
        [tableId]: username,
      }));
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy("");
    }
  };

  if (!layout) {
    return <p className="muted">Loading floor...</p>;
  }

  const byId = Object.fromEntries(
    tables.map((t) => [t.table_id, t as Table])
  );

  const count = (state: TState) =>
    tables.filter((t) => t.state === state).length;

  const waiting = Math.max(0, queueCount);
  const queueStatus = waiting > 0 ? "Waiting" : "Clear";

  const isOccupied = (state: TState) =>
    state === "OCCUPIED" ||
    state === "EATING" ||
    state === "SERVICE_DUE";

  const occupiedTables = tables.filter((t) => isOccupied(t.state));

  return (
    <div className="floor-grid">
      <section className="card floor-card">
        <div className="card-head">
          <h2>Live floor</h2>

          <span className={`pill ${connected ? "ok" : "bad"}`}>
            {connected ? "live" : "offline"}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          className="floor-svg"
          role="img"
          aria-label="Restaurant floor map"
        >
          <defs>
            <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {layout.tables.map((lt) => {
            const t = byId[lt.id];
            const state: TState = t ? t.state : "FREE";
            const color = STATE_COLOR[state];

            const pulse =
              state === "SERVICE_DUE" || state === "NEEDS_CLEARING";

            const width = lt.shape === "rect" ? 84 + lt.seats * 3 : 0;
            const occupied = isOccupied(state);

            const timer = t
              ? occupied
                ? fmtDuration(seatedSeconds(t, now))
                : state === "NEEDS_CLEARING" || state === "READY"
                  ? fmtDuration(sinceSeconds(t, now))
                  : ""
              : "";

            return (
              <g
                key={lt.id}
                transform={`translate(${lt.x} ${lt.y})`}
                className={pulse ? "pulse" : ""}
              >
                {lt.shape === "round" ? (
                  <circle
                    r={46}
                    fill={color + "22"}
                    stroke={color}
                    strokeWidth={3}
                    filter="url(#glow)"
                  />
                ) : (
                  <rect
                    x={-width / 2}
                    y={-34}
                    width={width}
                    height={68}
                    rx={14}
                    fill={color + "22"}
                    stroke={color}
                    strokeWidth={3}
                    filter="url(#glow)"
                  />
                )}

                <text y={-6} textAnchor="middle" className="t-id">
                  {lt.id}
                </text>

                <text
                  y={12}
                  textAnchor="middle"
                  className="t-state"
                  fill={color}
                >
                  {STATE_LABEL[state]}
                </text>

                {timer && (
                  <text y={30} textAnchor="middle" className="t-timer">
                    {timer}
                  </text>
                )}

                {t && occupied && t.people_count > 0 && (
                  <g
                    transform={`translate(${
                      lt.shape === "round" ? 38 : width / 2 - 6
                    } -38)`}
                  >
                    <circle r={11} fill="#0b1b3a" stroke={color} />

                    <text y={4} textAnchor="middle" className="t-people">
                      {t.people_count}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          <g transform={`translate(${layout.door.x} ${layout.door.y})`}>
            <rect
              x={-60}
              y={-12}
              width={120}
              height={24}
              rx={8}
              fill="#1e293b"
              stroke="#64748b"
            />

            <text y={5} textAnchor="middle" className="t-door">
              DOOR {waiting > 0 ? `- ${waiting} waiting` : ""}
            </text>
          </g>
        </svg>

        <div className="legend">
          {(Object.keys(STATE_LABEL) as TState[]).map((state) => (
            <span key={state}>
              <i style={{ background: STATE_COLOR[state] }} />
              {STATE_LABEL[state]}
            </span>
          ))}
        </div>
      </section>

      <aside className="side">
        <section className="card">
          <h3>Right now</h3>

          <div className="stats">
            <div>
              <b>{count("FREE") + count("READY")}</b>
              <span>available</span>
            </div>

            <div>
              <b>{count("OCCUPIED") + count("EATING")}</b>
              <span>seated</span>
            </div>

            <div>
              <b className={count("SERVICE_DUE") ? "red" : ""}>
                {count("SERVICE_DUE")}
              </b>
              <span>need service</span>
            </div>

            <div>
              <b>{count("NEEDS_CLEARING")}</b>
              <span>to clear</span>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Waiting queue</h3>

            <span className={`pill ${waiting > 0 ? "bad" : "ok"}`}>
              {queueStatus}
            </span>
          </div>

          <div className="queue">
            <div className="big">{waiting}</div>

            <div className="muted">
              {waiting > 0
                ? `${waiting} ${waiting === 1 ? "person" : "people"} waiting at the door`
                : "Nobody waiting at the door"}
            </div>

            {queue?.next_free_table && waiting > 0 && (
              <div className="muted" style={{ marginTop: 8 }}>
                Next table <b>{queue.next_free_table}</b>
                {" · "}
                Estimated wait <b>{queue.eta_minutes} min</b>
              </div>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Waiter response monitoring</h3>
            <span className="pill ok">5-minute target</span>
          </div>

          {message && (
            <p className="muted" role="status">
              {message}
            </p>
          )}

          <div className="wlist">
            {occupiedTables.map((table) => {
              const elapsed = seatedSeconds(table, now);

              const remaining = Math.max(
                0,
                Number(
                  (table as Table & {
                    response_remaining_seconds?: number;
                  }).response_remaining_seconds ?? Math.max(0, 300 - elapsed)
                )
              );

              const assignedWaiter = (
                table as Table & { assigned_waiter?: string | null }
              ).assigned_waiter;

              const waiterArrivedAt = (
                table as Table & { waiter_arrived_at?: string | null }
              ).waiter_arrived_at;

              const arrived = Boolean(waiterArrivedAt);

              return (
                <article className="wcard" key={table.table_id}>
                  <div className="wtop">
                    <h3>{table.table_id}</h3>

                    <span
                      className={`pill ${
                        arrived
                          ? "ok"
                          : remaining === 0
                            ? "bad"
                            : "ok"
                      }`}
                    >
                      {arrived
                        ? "Arrived"
                        : remaining === 0
                          ? "Response overdue"
                          : "Waiting"}
                    </span>
                  </div>

                  <p className="muted">
                    {table.people_count} guests · Seated{" "}
                    {fmtDuration(elapsed)}
                  </p>

                  <p>
                    <strong>Response countdown:</strong>{" "}
                    <strong>
                      {arrived ? "Waiter arrived" : fmtDuration(remaining)}
                    </strong>
                  </p>

                  <p className="muted">
                    Assigned waiter:{" "}
                    <strong>{assignedWaiter || "Not assigned"}</strong>
                  </p>

                  {!arrived && (
                    <div className="wbtns">
                      <select
                        className="input"
                        value={
                          selected[table.table_id] ||
                          assignedWaiter ||
                          ""
                        }
                        onChange={(event) =>
                          setSelected((old) => ({
                            ...old,
                            [table.table_id]: event.target.value,
                          }))
                        }
                      >
                        <option value="">Select waiter</option>

                        {waiters.map((waiter) => (
                          <option
                            key={waiter.username}
                            value={waiter.username}
                          >
                            {waiter.username}
                          </option>
                        ))}
                      </select>

                      <button
                        className="btn"
                        disabled={
                          busy === table.table_id || waiters.length === 0
                        }
                        onClick={() =>
                          assignWaiter(table.table_id, assignedWaiter)
                        }
                      >
                        {busy === table.table_id
                          ? "Assigning..."
                          : "Assign waiter"}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}

            {occupiedTables.length === 0 && (
              <p className="muted">
                No occupied tables currently need waiter response.
              </p>
            )}
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h3>Cleaning assignments</h3>
            <span className="pill">{tables.filter((t) => t.state === "NEEDS_CLEARING").length} pending</span>
          </div>
          {tables.filter((t) => t.state === "NEEDS_CLEARING").length === 0 ? (
            <p className="muted">No tables waiting for cleaning.</p>
          ) : (
            <div className="wlist">
              {tables.filter((t) => t.state === "NEEDS_CLEARING").map((table) => {
                const assigned = (table as Table & { assigned_waiter?: string | null }).assigned_waiter;
                return (
                  <article className="wcard" key={table.table_id}>
                    <div className="wtop">
                      <h3>{table.table_id}</h3>
                      <span className="pill">{assigned ? "Assigned" : "Unassigned"}</span>
                    </div>
                    <p className="muted">Needs clearing · Assigned waiter: <strong>{assigned || "Not assigned"}</strong></p>
                    <div className="wbtns">
                      <select
                        className="input"
                        value={selected[table.table_id] || assigned || ""}
                        onChange={(event) => setSelected((old) => ({ ...old, [table.table_id]: event.target.value }))}
                      >
                        <option value="">Select waiter</option>
                        {waiters.map((waiter) => (
                          <option key={waiter.username} value={waiter.username}>{waiter.username}</option>
                        ))}
                      </select>
                      <button
                        className="btn"
                        disabled={busy === table.table_id || waiters.length === 0}
                        onClick={() => assignWaiter(table.table_id, assigned)}
                      >
                        {busy === table.table_id ? "Assigning..." : "Assign waiter"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="card">
          <h3>Alerts</h3>

          {alerts.length === 0 && (
            <p className="muted">All good - no open alerts.</p>
          )}

          <ul className="alerts">
            {[...alerts].reverse().map((alert) => (
              <li key={alert.id} className={alert.level}>
                <b>{alert.table_id}</b> {alert.message}
                <time>{new Date(alert.ts).toLocaleTimeString()}</time>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  );
}
