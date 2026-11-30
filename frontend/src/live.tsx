
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { api, getToken } from "./api";
import type { Alert, Layout, Table } from "./types";

interface Live {
  tables: Table[];
  alerts: Alert[];
  queueCount: number;
  layout: Layout | null;
  connected: boolean;
}

const Ctx = createContext<Live>({
  tables: [],
  alerts: [],
  queueCount: 0,
  layout: null,
  connected: false,
});

export const useLive = () => useContext(Ctx);

export function LiveProvider({ children }: { children: ReactNode }) {
  const [tables, setTables] = useState<Table[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [queueCount, setQueue] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [connected, setConnected] = useState(false);

  const closed = useRef(false);

  useEffect(() => {
    closed.current = false;

    // Load initial dashboard data
    api<Layout>("/api/layout")
      .then(setLayout)
      .catch((err) => console.error("Layout loading failed:", err));

    api<Alert[]>("/api/alerts")
      .then(setAlerts)
      .catch((err) => console.error("Alerts loading failed:", err));

    // Refresh table data from backend
    const refreshTables = () => {
      api<{ tables: Table[]; queue_count: number }>("/api/tables")
        .then((response) => {
          setTables(response.tables);
          setQueue(response.queue_count);
        })
        .catch((err) => console.error("Table refresh failed:", err));
    };

    // Initial refresh
    refreshTables();

    // Automatic refresh every 2 seconds
    const poll = window.setInterval(refreshTables, 2000);

    // WebSocket connection
    let ws: WebSocket | null = null;
    let retry = 1000;
    let reconnectTimer: number | undefined;

    const connect = () => {
      if (closed.current) return;

      const protocol =
        location.protocol === "https:" ? "wss" : "ws";

      const token = getToken();

      const wsUrl = `${protocol}://${location.host}/ws${
        token ? `?token=${encodeURIComponent(token)}` : ""
      }`;

      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log("TableSense WebSocket connected");
        setConnected(true);
        retry = 1000;
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);

          if (message.type === "tables") {
            setTables(message.data);
            setQueue(message.queue_count ?? 0);
          }

          if (message.type === "alerts") {
            setAlerts(message.data);
          }
        } catch (error) {
          console.error("Invalid WebSocket message:", error);
        }
      };

      ws.onerror = (error) => {
        console.error("TableSense WebSocket error:", error);
      };

      ws.onclose = () => {
        setConnected(false);
        console.log("TableSense WebSocket disconnected");

        if (!closed.current) {
          reconnectTimer = window.setTimeout(connect, retry);
          retry = Math.min(retry * 2, 10000);
        }
      };
    };

    connect();

    // Keep WebSocket alive
    const ping = window.setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send("ping");
      }
    }, 25000);

    // Cleanup
    return () => {
      closed.current = true;

      window.clearInterval(ping);
      window.clearInterval(poll);

      if (reconnectTimer !== undefined) {
        window.clearTimeout(reconnectTimer);
      }

      ws?.close();
    };
  }, []);

  return (
    <Ctx.Provider
      value={{
        tables,
        alerts,
        queueCount,
        layout,
        connected,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
