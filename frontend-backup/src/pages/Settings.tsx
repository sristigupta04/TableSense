import { FormEvent, useEffect, useState } from "react";
import { api } from "../api";

const FIELDS: { key: string; label: string; hint: string }[] = [
  { key: "service_due_minutes", label: "Service due after (min)", hint: "Seated this long with no 'Served' tap -> red alert" },
  { key: "clearing_alert_minutes", label: "Clearing alert after (min)", hint: "Guests left and table still dirty this long" },
  { key: "escalate_minutes", label: "Escalate to manager after (min)", hint: "Service alert not answered this long" },
  { key: "tables_per_waiter", label: "Tables per waiter", hint: "Used for the staffing forecast" },
  { key: "open_hour", label: "Opening hour (0-23)", hint: "Charts and forecast start here" },
  { key: "close_hour", label: "Closing hour (1-24)", hint: "Charts and forecast end here" },
];

export default function Settings() {
  const [vals, setVals] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState("");

  useEffect(() => { api<Record<string, number>>("/api/settings").then(setVals).catch((e) => setMsg(e.message)); }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try { setVals(await api("/api/settings", { method: "PUT", body: vals })); setMsg("Saved - applies immediately."); }
    catch (er) { setMsg((er as Error).message); }
  };

  return (
    <form className="card settings" onSubmit={save}>
      <h2>Alert rules and staffing</h2>
      {FIELDS.map((f) => (
        <label key={f.key}>
          <span>{f.label}</span>
          <input type="number" step="0.5" min="0" value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: Number(e.target.value) })} />
          <small className="muted">{f.hint}</small>
        </label>
      ))}
      <button className="btn" type="submit">Save</button>
      {msg && <p className="muted" role="status">{msg}</p>}
    </form>
  );
}
