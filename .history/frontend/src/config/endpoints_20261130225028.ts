import { env } from "./env";

const base = env.API_BASE_URL;

const tablePath = (tableId: string) =>
  `${base}/tables/${encodeURIComponent(tableId)}`;

export const endpoints = {
  health: `${base}/health`,

  auth: {
    login: `${base}/login`,
    me: `${base}/me`,
  },

  restaurant: {
    layout: `${base}/layout`,
    tables: `${base}/tables`,
    queue: `${base}/queue`,
    alerts: `${base}/alerts`,
    waiters: `${base}/waiters`,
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
    diningTime: `${base}/analytics/dining-time`,
    hourly: `${base}/analytics/hourly`,
    staffing: `${base}/analytics/staffing`,
    series: `${base}/analytics/series`,
    tablePerformance: `${base}/analytics/table-performance`,
  },

  settings: `${base}/settings`,

  push: {
    publicKey: `${base}/push/vapid-public-key`,
    subscribe: `${base}/push/subscribe`,
  },

  websocket: "/ws",
} as const;

export default endpoints;/hum