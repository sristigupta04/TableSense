import { useEffect, useState } from "react";

import { env } from "../../config/env";

type ConnectionState =
  | "checking"
  | "connected"
  | "disconnected"
  | "offline";

interface ConnectionStatusProps {
  interval?: number;
  showLabel?: boolean;
  className?: string;
}

const connectionStyles = {
  checking: {
    label: "Connecting...",
    dot: "bg-amber-500",
    container: "bg-amber-50 text-amber-700",
  },
  connected: {
    label: "Connected",
    dot: "bg-green-500",
    container: "bg-green-50 text-green-700",
  },
  disconnected: {
    label: "Connection lost",
    dot: "bg-red-500",
    container: "bg-red-50 text-red-700",
  },
  offline: {
    label: "You're offline",
    dot: "bg-neutral-400",
    container: "bg-neutral-100 text-neutral-600",
  },
};

function ConnectionStatus({
  interval = 15000,
  showLabel = true,
  className = "",
}: ConnectionStatusProps) {
  const [status, setStatus] =
    useState<ConnectionState>("checking");

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;

    async function checkConnection() {
      if (!active || controller) return;

      if (!navigator.onLine) {
        setStatus("offline");
        return;
      }

      const request = new AbortController();
      controller = request;

      const timeout = window.setTimeout(
        () => request.abort(),
        5000
      );

      try {
        const response = await fetch(
          `${env.API_BASE_URL}/health`,
          {
            method: "GET",
            cache: "no-store",
            signal: request.signal,
          }
        );

        const data = response.ok
          ? await response.json()
          : null;

        if (!active || controller !== request) return;

        setStatus(
          response.ok && data?.ok === true
            ? "connected"
            : "disconnected"
        );
      } catch {
        if (!active || controller !== request) return;

        setStatus(
          navigator.onLine ? "disconnected" : "offline"
        );
      } finally {
        window.clearTimeout(timeout);

        if (controller === request) {
          controller = null;
        }
      }
    }

    function handleOnline() {
      setStatus("checking");
      void checkConnection();
    }

    function handleOffline() {
      const request = controller;

      controller = null;
      request?.abort();

      setStatus("offline");
    }

    void checkConnection();

    const timer = window.setInterval(
      () => void checkConnection(),
      Math.max(interval, 10000)
    );

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      active = false;

      controller?.abort();
      controller = null;

      window.clearInterval(timer);

      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [interval]);

  if (status === "connected" || status === "checking") {
    return null;
  }

  const appearance = connectionStyles[status];

  return (
    <div
      role="status"
      aria-live="polite"
      title={appearance.label}
      className={`inline-flex w-fit max-w-full min-w-0 items-center gap-2 rounded-full px-2.5 py-1.5 text-xs font-medium sm:px-3 ${appearance.container} ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${appearance.dot}`}
      />

      <span className={showLabel ? "break-words" : "sr-only"}>
        {appearance.label}
      </span>
    </div>
  );
}

export default ConnectionStatus;
export { ConnectionStatus };
export type { ConnectionStatusProps, ConnectionState };