import { env } from "./env";

const base = env.API_BASE_URL.replace(/\/+$/, "");

function apiPath(path: string): string {
  return `${base}/${path.replace(/^\/+/, "")}`;
}

function tablePath(tableId: string): string {
  return apiPath(`tables/${encodeURIComponent(tableId)}`);
}

export const endpoints = {
  health: apiPath("health"),

  auth: {
    login: apiPath("login"),
    me: apiPath("me"),
  },

  restaurant: {
    layout: apiPath("layout"),
    tables: apiPath("tables"),
    queue: apiPath("queue"),
    alerts: apiPath("alerts"),
    waiters: apiPath("waiters"),
  },

  tables: {
    assign: (tableId: string) =>
      `${tablePath(tableId)}/assign`,

    arrived: (tableId: string) =>
      `${tablePath(tableId)}/arrived`,

    served: (tableId: string) =>
      `${tablePath(tableId)}/served`,

    cleaned: (tableId: string) =>
      `${tablePath(tableId)}/cleaned`,
  },

  analytics: {
    diningTime: apiPath("analytics/dining-time"),
    hourly: apiPath("analytics/hourly"),
    staffing: apiPath("analytics/staffing"),
    series: apiPath("analytics/series"),
    tablePerformance: apiPath("analytics/table-performance"),
  },

  settings: apiPath("settings"),

  push: {
    publicKey: apiPath("push/vapid-public-key"),
    subscribe: apiPath("push/subscribe"),
  },

  websocket: "/ws",
} as const;

export default endpoints;