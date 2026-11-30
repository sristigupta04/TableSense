export type TState = "FREE" | "OCCUPIED" | "SERVICE_DUE" | "EATING" | "NEEDS_CLEARING" | "READY";

export interface Table {
  table_id: string;
  state: TState;
  raw_state: TState;
  since: string | null;
  seated_since: string | null;
  seated_seconds: number;
  service_due: boolean;
  served: boolean;
  people_count: number;
  dishes_detected: boolean;
  confidence: number;
  assigned_waiter?: string | null;
  waiter_arrived_at?: string | null;
}

export interface Alert {
  id: number;
  type: string;
  level: "info" | "warning" | "critical";
  role: string;
  table_id: string;
  message: string;
  ts: string;
  resolved: boolean;
}

export interface LayoutTable { id: string; x: number; y: number; shape: "round" | "rect"; seats: number }
export interface Layout { width: number; height: number; door: { x: number; y: number }; tables: LayoutTable[] }

export interface QueueInfo { queue_count: number; next_free_table: string | null; eta_minutes: number | null; median_dining_minutes: number }

export interface User { username: string; role: "manager" | "waiter" }

export const STATE_LABEL: Record<TState, string> = {
  FREE: "Free", OCCUPIED: "Occupied", SERVICE_DUE: "Needs service", EATING: "Eating", NEEDS_CLEARING: "To clear", READY: "Ready",
};
export const STATE_COLOR: Record<TState, string> = {
  FREE: "#22c55e", READY: "#14b8a6", OCCUPIED: "#3b82f6", EATING: "#6366f1", NEEDS_CLEARING: "#f59e0b", SERVICE_DUE: "#ef4444",
};
