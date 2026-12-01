
import { useState } from "react";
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

type WaiterTable = {
  table_id: string;
  state: keyof typeof STATE_COLOR;
  people_count: number;
  since?: string | null;
  assigned_waiter?: string | null;
  waiter_arrived_at?: string | null;
};

export default function Waiter() {
  const { tables, alerts, connected } = useLive();
  const { user } = useAuth();
  const now = useNow();

  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");

  const act = async (
    id: string,
    what: "arrived" | "served" | "cleaned"
  ) => {
    setBusy(id + what);
    setMsg("");

    try {
      await api(`/api/tables/${id}/${what}`, {
        method: "POST",
        body: {},
      });

      setMsg(
        what === "arrived"
          ? `${id}: arrival recorded`
          : what === "served"
          ? `${id}: service completed`
          : `${id}: table marked clean`
      );
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const push = async () => {
    try {
      await enablePush();
      setMsg("Alerts enabled on this device");
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const assignedTables = (tables as WaiterTable[])
    .filter((t) => t.assigned_waiter === user?.username)
    .sort(
      (a, b) =>
        URGENCY[a.state] - URGENCY[b.state] ||
        a.table_id.localeCompare(b.table_id)
    );

  const mine = alerts.filter(
    (a) => a.role === "waiter" || a.role === "manager"
  );

  return (
    <div className="waiter">
      <div className="card-head">
        <h2>My tables</h2>
        <span className={`pill ${connected ? "ok" : "bad"}`}>
          {connected ? "live" : "offline"}
        </span>
      </div>

      <button className="btn ghost wide" onClick={push}>
        Enable phone alerts
      </button>

      {msg && (
        <p className="muted center" role="status">
          {msg}
        </p>
      )}

      {mine.length > 0 && (
        <ul className="alerts">
          {mine.slice(-3).reverse().map((a) => (
            <li key={a.id} className={a.level}>
              <b>{a.table_id}</b> {a.message}
            </li>
          ))}
        </ul>
      )}

      {assignedTables.length === 0 ? (
        <p className="muted center">
          No tables assigned to your account yet.
        </p>
      ) : (
        <div className="wlist">
          {assignedTables.map((t) => {
            const col = STATE_COLOR[t.state];
            const occupied = [
              "OCCUPIED",
              "EATING",
              "SERVICE_DUE",
            ].includes(t.state);

            return (
              <article
                key={t.table_id}
                className="wcard"
                style={{ borderColor: col }}
              >
                <div className="wtop">
                  <h3>{t.table_id}</h3>
                  <span
                    className="badge"
                    style={{
                      background: col + "33",
                      color: col,
                    }}
                  >
                    {STATE_LABEL[t.state]}
                  </span>
                </div>

                <div className="muted">
                  {occupied
                    ? `${t.people_count} ${
                        t.people_count === 1 ? "guest" : "guests"
                      } - seated ${fmtDuration(
                        seatedSeconds(t as any, now)
                      )}`
                    : t.since
                    ? `${STATE_LABEL[t.state].toLowerCase()} for ${fmtDuration(
                        sinceSeconds(t as any, now)
                      )}`
                    : "No activity yet"}
                </div>

                {occupied && (
                  <div className="wbtns">
                    {!t.waiter_arrived_at && (
                      <button
                        className="btn"
                        disabled={busy === t.table_id + "arrived"}
                        onClick={() => act(t.table_id, "arrived")}
                      >
                        {busy === t.table_id + "arrived"
                          ? "Saving..."
                          : "Arrived"}
                      </button>
                    )}

                    <button
                      className="btn"
                      disabled={busy === t.table_id + "served"}
                      onClick={() => act(t.table_id, "served")}
                    >
                      {busy === t.table_id + "served"
                        ? "Saving..."
                        : "Served"}
                    </button>
                  </div>
                )}

                {t.waiter_arrived_at && (
                  <p className="muted">Waiter arrival recorded</p>
                )}

                {t.state === "NEEDS_CLEARING" && (
                  <div className="wbtns">
                    <button
                      className="btn"
                      disabled={busy === t.table_id + "cleaned"}
                      onClick={() => act(t.table_id, "cleaned")}
                    >
                      {busy === t.table_id + "cleaned"
                        ? "Saving..."
                        : "Cleaned"}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
