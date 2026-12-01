const TOKEN_KEY = "ts_token";

interface ApiOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

interface ValidationError {
  loc?: Array<string | number>;
  msg?: string;
}

class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    details?: unknown
  ) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function getToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function setToken(token: string): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Storage may be unavailable in private browsing.
  }
}

function clearToken(): void {
  setToken("");
}

function getErrorMessage(
  details: unknown,
  fallback: string
): string {
  if (typeof details === "string" && details.trim()) {
    return details;
  }

  if (Array.isArray(details)) {
    const messages = details
      .map((error: ValidationError) => {
        if (!error || typeof error.msg !== "string") {
          return "";
        }

        const field = error.loc
          ?.filter((part) => part !== "body")
          .join(".");

        return field
          ? `${field}: ${error.msg}`
          : error.msg;
      })
      .filter(Boolean);

    if (messages.length) {
      return messages.join("; ");
    }
  }

  return fallback;
}

async function api<T = unknown>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const url = new URL(path, window.location.origin);

  // Never send authentication tokens to external URLs.
  if (
    url.origin !== window.location.origin ||
    !url.pathname.startsWith("/api/")
  ) {
    throw new ApiError("Invalid API endpoint.", 0);
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  const token = getToken();

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const method =
    options.method ||
    (options.body !== undefined ? "POST" : "GET");

  let response: Response;

  try {
    response = await fetch(url.href, {
      method,
      headers,
      body:
        options.body !== undefined
          ? JSON.stringify(options.body)
          : undefined,
      signal: options.signal,
      redirect: "error",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw error;
    }

    throw new ApiError(
      "Unable to connect to the server. Please check your connection.",
      0
    );
  }

  // An old request should not invalidate a newer session.
  if (
    response.status === 401 &&
    url.pathname !== "/api/login" &&
    getToken() === token
  ) {
    clearToken();
    window.dispatchEvent(new Event("ts-logout"));
  }

  if (!response.ok) {
    let details: unknown;

    try {
      const data = await response.json();
      details = data?.detail ?? data?.message;
    } catch {
      details = undefined;
    }

    const message = getErrorMessage(
      details,
      response.statusText ||
        `Request failed (${response.status}).`
    );

    throw new ApiError(message, response.status, details);
  }

  const content = await response.text();

  if (!content.trim()) {
    return undefined as T;
  }

  try {
    return JSON.parse(content) as T;
  } catch {
    throw new ApiError(
      "The server returned an invalid response.",
      response.status
    );
  }
}

export default api;

export {
  api,
  ApiError,
  getToken,
  setToken,
  clearToken,
};

export type { ApiOptions };