import { useEffect, useState } from "react";
import type { Table } from "./types";

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());

  const interval = Number.isFinite(intervalMs)
    ? Math.max(250, intervalMs)
    : 1000;

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, interval);

    return () => window.clearInterval(id);
  }, [interval]);

  return now;
}

export function fmtDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds)) {
    return "--:--";
  }

  const seconds = Math.max(0, Math.floor(totalSeconds));

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;

  const mm = String(minutes).padStart(2, "0");
  const ss = String(remaining).padStart(2, "0");

  return hours > 0
    ? `${hours}:${mm}:${ss}`
    : `${mm}:${ss}`;
}

function elapsedSeconds(
  timestamp: string | null | undefined,
  now: number
): number {
  if (!timestamp || !Number.isFinite(now)) {
    return 0;
  }

  const start = Date.parse(timestamp);

  if (!Number.isFinite(start)) {
    return 0;
  }

  return Math.max(0, (now - start) / 1000);
}

export function seatedSeconds(
  table: Table,
  now: number
): number {
  return elapsedSeconds(table.seated_since, now);
}

export function sinceSeconds(
  table: Table,
  now: number
): number {
  return elapsedSeconds(table.since, now);
}

export const URGENCY: Record<string, number> = {
  SERVICE_DUE: 0,
  NEEDS_CLEARING: 1,
  READY: 2,
  OCCUPIED: 3,
  EATING: 4,
  FREE: 5,
};