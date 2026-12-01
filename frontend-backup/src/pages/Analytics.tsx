import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";

interface Dining { count: number; mean: number; median: number; p90: number; by_table: { table_id: string; count: number; median: number }[]; histogram: { bucket: string; count: number }[] }
interface Hourly { hours: number[]; weekday_hour: Record<string, Record<string, number>>; overall: Record<string, number>; busiest_hour: number | null }
interface Staffing { source: string; tables_per_waiter: number; days: { date: string; weekday: string; hours: { hour: number; expected_tables: number; staff: number }[] }[] }

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const BLUE = "#3b82f6", AMBER = "#f59e0b", GRID = "#243556", AXIS = "#9fb0d0";
const tip = { contentStyle: { background: "#0f2147", border: "1px solid #243556", borderRadius: 8, color: "#e6edff" }, cursor: { fill: "#ffffff10" } };

export default function Analytics() {
  const [dining, setDining] = useState<Dining | null>(null);
  const [hourly, setHourly] = useState<Hourly | null>(null);
  const [staff, setStaff] = useState<Staffing | null>(null);
  const [wd, setWd] = useState<string>("all");
  const [sd, setSd] = useState(0);
  const [err, setErr] = useState("");

  useEffect(() => {
    Promise.all([api<Dining>("/api/analytics/dining-time"), api<Hourly>("/api/analytics/hourly"), api<Staffing>("/api/analytics/staffing")])
      .then(([d, h, s]) => { setDining(d); setHourly(h); setStaff(s); })
      .catch((e) => setErr(e.message));
  }, []);

  if (err) return <p className="muted">Could not load analytics: {err}</p>;
  if (!dining || !hourly || !staff) return <p className="muted">Loading...</p>;
  if (dining.count === 0) return <div className="card"><h2>No history yet</h2><p className="muted">Run <code>python tools/make_history.py --weeks 8</code> to simulate 8 weeks of data, then refresh.</p></div>;

  const src = wd === "all" ? hourly.overall : hourly.weekday_hour[wd] || {};
  const hdata = hourly.hours.map((h) => ({ hour: `${h}:00`, tables: +(src[String(h)] ?? 0).toFixed(2) }));
  const hmax = Math.max(...hdata.map((d) => d.tables), 0.001);
  const day = staff.days[sd];
  const sdata = day.hours.map((h) => ({ hour: `${h.hour}:00`, staff: h.staff, expected: h.expected_tables }));
  const smax = Math.max(...sdata.map((d) => d.staff));

  return (
    <div className="analytics">
      <div className="stats cards4">
        <div className="card"><b>{dining.median} min</b><span>median dining time</span></div>
        <div className="card"><b>{dining.mean} min</b><span>average</span></div>
        <div className="card"><b>{dining.p90} min</b><span>90% of groups finish within</span></div>
        <div className="card"><b>{hourly.busiest_hour !== null ? `${hourly.busiest_hour}:00` : "-"}</b><span>busiest hour</span></div>
      </div>

      <section className="card">
        <div className="card-head">
          <h3>Busy hours - average tables occupied</h3>
          <div className="tabs">
            {["all", "0", "1", "2", "3", "4", "5", "6"].map((k) => (
              <button key={k} className={wd === k ? "on" : ""} onClick={() => setWd(k)}>{k === "all" ? "All" : DAYS[+k]}</button>
            ))}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={hdata}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="hour" stroke={AXIS} /><YAxis stroke={AXIS} />
            <Tooltip {...tip} />
            <Bar dataKey="tables" radius={[6, 6, 0, 0]}>{hdata.map((d, i) => <Cell key={i} fill={d.tables >= hmax * 0.85 ? AMBER : BLUE} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="muted small">Amber = peak hours (within 15% of the busiest).</p>
      </section>

      <section className="card">
        <div className="card-head">
          <h3>Right staff per hour</h3>
          <div className="tabs">
            {staff.days.map((d, i) => <button key={d.date} className={sd === i ? "on" : ""} onClick={() => setSd(i)}>{d.weekday}</button>)}
          </div>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={sdata}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="hour" stroke={AXIS} /><YAxis allowDecimals={false} stroke={AXIS} />
            <Tooltip {...tip} formatter={(v: number, n: string) => [v, n === "staff" ? "waiters needed" : "expected tables"]} />
            <Bar dataKey="staff" radius={[6, 6, 0, 0]}>{sdata.map((d, i) => <Cell key={i} fill={d.staff === smax ? AMBER : BLUE} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="muted small">{day.date} - forecast by <b>{staff.source}</b>, {staff.tables_per_waiter} tables per waiter.</p>
      </section>

      <div className="two">
        <section className="card">
          <h3>How long groups stay</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dining.histogram}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="bucket" stroke={AXIS} /><YAxis stroke={AXIS} />
              <Tooltip {...tip} /><Bar dataKey="count" fill={BLUE} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="muted small">Minutes per visit - {dining.count} visits.</p>
        </section>
        <section className="card">
          <h3>Median dining time per table</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dining.by_table}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="table_id" stroke={AXIS} /><YAxis stroke={AXIS} />
              <Tooltip {...tip} /><Bar dataKey="median" fill={BLUE} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="muted small">Minutes.</p>
        </section>
      </div>
    </div>
  );
}
