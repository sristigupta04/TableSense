import { useEffect, useState } from "react";
import type { Table } from "./types";

/** Re-renders every second so timers tick without server messages. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function fmtDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(2, "0"), ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function seatedSeconds(t: Table, now: number): number {
  return t.seated_since ? (now - Date.parse(t.seated_since)) / 1000 : 0;
}

export function sinceSeconds(t: Table, now: number): number {
  return t.since ? (now - Date.parse(t.since)) / 1000 : 0;
}

export const URGENCY: Record<string, number> = { SERVICE_DUE: 0, NEEDS_CLEARING: 1, READY: 2, OCCUPIED: 3, EATING: 4, FREE: 5 };
