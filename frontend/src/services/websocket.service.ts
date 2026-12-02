import { getToken } from "./api";

import {
  WEBSOCKET_CONFIG,
  parseWebSocketMessage,
  createInitialConnectionInfo,
} from "../types/websocket.types";

import type {
  WebSocketOptions,
  WebSocketHandlers,
  WebSocketConnectionInfo,
  WebSocketMessage,
} from "../types/websocket.types";

const productionSocketUrl = (
  import.meta.env.VITE_WS_URL || ""
).trim();

function normalizeSocketUrl(value: string): URL {
  const url = new URL(value, window.location.origin);

  if (url.protocol === "http:") {
    url.protocol = "ws:";
  }

  if (url.protocol === "https:") {
    url.protocol = "wss:";
  }

  if (!["ws:", "wss:"].includes(url.protocol)) {
    throw new Error("Invalid WebSocket protocol.");
  }

  if (url.username || url.password) {
    throw new Error("WebSocket URL cannot contain credentials.");
  }

  if (
    window.location.protocol === "https:" &&
    url.protocol !== "wss:"
  ) {
    throw new Error("A secure WebSocket connection is required.");
  }

  return url;
}

export function buildWebSocketUrl(
  customUrl?: string,
  token?: string | null
): string {
  const url = normalizeSocketUrl(
    customUrl || productionSocketUrl || WEBSOCKET_CONFIG.path
  );

  const localUrl = normalizeSocketUrl(window.location.origin);

  const trustedUrl = productionSocketUrl
    ? normalizeSocketUrl(productionSocketUrl)
    : null;

  const isLocal = url.origin === localUrl.origin;

  const isTrusted =
    trustedUrl !== null &&
    url.origin === trustedUrl.origin &&
    url.pathname === trustedUrl.pathname;

  // Never send session tokens to an untrusted server.
  if (!isLocal && !isTrusted) {
    throw new Error("Untrusted WebSocket endpoint.");
  }

  url.hash = "";
  url.searchParams.delete("token");

  if (token) {
    url.searchParams.set("token", token);
  }

  return url.toString();
}

function positiveNumber(
  value: number | undefined,
  fallback: number
): number {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0
    ? value
    : fallback;
}

export class WebSocketService {
  private socket: WebSocket | null = null;

  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private connectionTimer: number | null = null;

  private active = false;
  private generation = 0;

  private connection = createInitialConnectionInfo();
  private handlers: WebSocketHandlers;

  private readonly options: WebSocketOptions;
  private readonly heartbeatInterval: number;
  private readonly initialReconnectDelay: number;
  private readonly maxReconnectDelay: number;
  private readonly connectionTimeout = 15_000;

  private reconnectDelay: number;

  constructor(
    options: WebSocketOptions = {},
    handlers: WebSocketHandlers = {}
  ) {
    this.options = options;
    this.handlers = handlers;

    this.heartbeatInterval = Math.max(
      1_000,
      positiveNumber(
        options.heartbeatInterval,
        WEBSOCKET_CONFIG.heartbeatInterval
      )
    );

    this.initialReconnectDelay = Math.max(
      500,
      positiveNumber(
        options.initialReconnectDelay,
        WEBSOCKET_CONFIG.initialReconnectDelay
      )
    );

    this.maxReconnectDelay = Math.max(
      this.initialReconnectDelay,
      positiveNumber(
        options.maxReconnectDelay,
        WEBSOCKET_CONFIG.maxReconnectDelay
      )
    );

    this.reconnectDelay = this.initialReconnectDelay;
  }

  setHandlers(handlers: WebSocketHandlers): void {
    this.handlers = handlers;
  }

  getConnectionInfo(): WebSocketConnectionInfo {
    return { ...this.connection };
  }

  isConnected(): boolean {
    return (
      this.active &&
      this.socket?.readyState === WebSocket.OPEN
    );
  }

  isActive(): boolean {
    return this.active;
  }

  connect(): void {
    if (this.active) return;

    this.active = true;
    this.reconnectDelay = this.initialReconnectDelay;

    this.updateConnection({
      state: "connecting",
      connected: false,
      reconnectAttempts: 0,
      closeCode: null,
      error: null,
    });

    if (this.active) {
      this.openSocket();
    }
  }

  private openSocket(): void {
    if (!this.active || this.socket) return;

    this.clearReconnectTimer();

    const generation = ++this.generation;

    let url: string;

    try {
      const token = this.options.getToken
        ? this.options.getToken()
        : getToken();

      url = buildWebSocketUrl(this.options.url, token);
    } catch {
      this.active = false;

      this.reportError(
        new Error("Unable to configure the live connection.")
      );

      return;
    }

    let socket: WebSocket;

    try {
      socket = new WebSocket(url);
    } catch {
      this.reportError(
        new Error("Unable to create the live connection.")
      );

      this.scheduleReconnect();
      return;
    }

    this.socket = socket;
    this.startConnectionTimeout(socket, generation);

    socket.onopen = () => {
      if (!this.isCurrentSocket(socket, generation)) return;

      this.clearConnectionTimer();
      this.reconnectDelay = this.initialReconnectDelay;

      this.updateConnection({
        state: "connected",
        connected: true,
        reconnectAttempts: 0,
        lastConnectedAt: new Date().toISOString(),
        closeCode: null,
        error: null,
      });

      if (!this.isCurrentSocket(socket, generation)) return;

      this.startHeartbeat(socket, generation);
      this.handlers.onOpen?.();
    };

    socket.onmessage = (event) => {
      if (!this.isCurrentSocket(socket, generation)) return;

      const result = parseWebSocketMessage(event.data);

      if (!result.ok) {
        this.handlers.onInvalidMessage?.(result.reason);
        return;
      }

      this.updateConnection({
        lastMessageAt: new Date().toISOString(),
      });

      if (this.isCurrentSocket(socket, generation)) {
        this.dispatchMessage(result.message);
      }
    };

    socket.onerror = () => {
      if (!this.isCurrentSocket(socket, generation)) return;

      this.reportError(
        new Error("The live connection encountered an error.")
      );

      // Reconnection is handled by the close event.
    };

    socket.onclose = (event) => {
      if (!this.isCurrentSocket(socket, generation)) return;

      this.clearHeartbeatTimer();
      this.clearConnectionTimer();
      this.detachSocketHandlers(socket);

      this.socket = null;

      const unauthorized =
        event.code === WEBSOCKET_CONFIG.unauthorizedCloseCode;

      if (unauthorized) {
        this.active = false;
        this.clearReconnectTimer();

        this.updateConnection({
          state: "unauthorized",
          connected: false,
          lastDisconnectedAt: new Date().toISOString(),
          closeCode: event.code,
          error: "The live session was rejected.",
        });

        this.handlers.onClose?.(event);
        this.handlers.onUnauthorized?.();

        return;
      }

      this.updateConnection({
        state: "disconnected",
        connected: false,
        lastDisconnectedAt: new Date().toISOString(),
        closeCode: event.code,
      });

      this.handlers.onClose?.(event);
      this.scheduleReconnect();
    };
  }

  private dispatchMessage(message: WebSocketMessage): void {
    const generation = this.generation;

    this.handlers.onMessage?.(message);

    if (!this.active || generation !== this.generation) {
      return;
    }

    switch (message.type) {
      case "tables":
        this.handlers.onTables?.(message);
        break;

      case "alerts":
        this.handlers.onAlerts?.(message);
        break;
    }
  }

  // Ignore callbacks from connections that have already closed.
  private isCurrentSocket(
    socket: WebSocket,
    generation: number
  ): boolean {
    return (
      this.active &&
      this.socket === socket &&
      this.generation === generation
    );
  }

  private startHeartbeat(
    socket: WebSocket,
    generation: number
  ): void {
    this.clearHeartbeatTimer();

    this.heartbeatTimer = window.setInterval(() => {
      if (
        !this.isCurrentSocket(socket, generation) ||
        socket.readyState !== WebSocket.OPEN
      ) {
        return;
      }

      try {
        socket.send(WEBSOCKET_CONFIG.heartbeatMessage);
      } catch {
        this.reportError(
          new Error("Unable to send the live heartbeat.")
        );

        if (this.isCurrentSocket(socket, generation)) {
          this.releaseSocket();
          this.scheduleReconnect();
        }
      }
    }, this.heartbeatInterval);
  }

  private startConnectionTimeout(
    socket: WebSocket,
    generation: number
  ): void {
    this.clearConnectionTimer();

    this.connectionTimer = window.setTimeout(() => {
      this.connectionTimer = null;

      if (
        !this.isCurrentSocket(socket, generation) ||
        socket.readyState !== WebSocket.CONNECTING
      ) {
        return;
      }

      this.releaseSocket();

      this.reportError(
        new Error("The live connection timed out.")
      );

      this.scheduleReconnect();
    }, this.connectionTimeout);
  }

  private scheduleReconnect(): void {
    if (
      !this.active ||
      this.socket ||
      this.reconnectTimer !== null
    ) {
      return;
    }

    if (this.options.autoReconnect === false) {
      this.active = false;

      this.updateConnection({
        state: "disconnected",
        connected: false,
      });

      return;
    }

    const delay = this.reconnectDelay;
    const generation = this.generation;

    this.reconnectDelay = Math.min(
      delay * 2,
      this.maxReconnectDelay
    );

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;

      if (
        !this.active ||
        generation !== this.generation
      ) {
        return;
      }

      this.openSocket();
    }, delay);

    this.updateConnection({
      state: "reconnecting",
      connected: false,
      reconnectAttempts: this.connection.reconnectAttempts + 1,
    });
  }

  reconnect(): void {
    this.disconnect();
    this.connect();
  }

  disconnect(): void {
    this.active = false;

    this.clearReconnectTimer();
    this.releaseSocket();

    this.reconnectDelay = this.initialReconnectDelay;

    this.updateConnection({
      state: "disconnected",
      connected: false,
      reconnectAttempts: 0,
      lastDisconnectedAt: new Date().toISOString(),
      closeCode: null,
      error: null,
    });
  }

  private releaseSocket(): void {
    this.generation++;

    this.clearHeartbeatTimer();
    this.clearConnectionTimer();

    const socket = this.socket;
    this.socket = null;

    if (!socket) return;

    this.detachSocketHandlers(socket);

    if (
      socket.readyState === WebSocket.OPEN ||
      socket.readyState === WebSocket.CONNECTING
    ) {
      socket.close(1000, "Client disconnected");
    }
  }

  private detachSocketHandlers(socket: WebSocket): void {
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
  }

  private clearHeartbeatTimer(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearConnectionTimer(): void {
    if (this.connectionTimer !== null) {
      window.clearTimeout(this.connectionTimer);
      this.connectionTimer = null;
    }
  }

  private updateConnection(
    changes: Partial<WebSocketConnectionInfo>
  ): void {
    this.connection = {
      ...this.connection,
      ...changes,
    };

    this.handlers.onConnectionChange?.(
      this.getConnectionInfo()
    );
  }

  private reportError(error: Error): void {
    this.updateConnection({
      state: "error",
      connected: this.isConnected(),
      error: error.message,
    });

    this.handlers.onError?.(error);
  }

  destroy(): void {
    this.handlers = {};
    this.disconnect();
  }
}

// LiveProvider owns the shared connection.
export function createWebSocketService(
  options: WebSocketOptions = {},
  handlers: WebSocketHandlers = {}
): WebSocketService {
  return new WebSocketService(options, handlers);
}

export default WebSocketService;