const TOKEN_KEY = "ts_token";

interface ApiOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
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
    const value = token.trim();

    if (value) {
      localStorage.setItem(TOKEN_KEY, value);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Storage may be unavailable in some browsers.
  }
}

function clearToken(): void {
  setToken("");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getErrorMessage(details: unknown, fallback: string): string {
  if (typeof details === "string" && details.trim()) {
    return details.trim().slice(0, 500);
  }

  if (!Array.isArray(details)) {
    return fallback;
  }

  const messages = details
    .filter(isRecord)
    .map((error) => {
      if (typeof error.msg !== "string") {
        return "";
      }

      const field = Array.isArray(error.loc)
        ? error.loc
            .filter(
              (part) =>
                (typeof part === "string" ||
                  typeof part === "number") &&
                part !== "body"
            )
            .join(".")
        : "";

      return field ? `${field}: ${error.msg}` : error.msg;
    })
    .filter(Boolean);

  return messages.length
    ? messages.join("; ").slice(0, 500)
    : fallback;
}

function getDefaultError(status: number): string {
  switch (status) {
    case 400:
      return "Invalid request.";

    case 401:
      return "Authentication failed. Please sign in.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested resource was not found.";

    case 409:
      return "The request conflicts with the current information.";

    case 422:
      return "Please check the submitted information.";

    case 429:
      return "Too many requests. Please try again later.";

    case 502:
    case 503:
    case 504:
      return "The server is temporarily unavailable. Please try again shortly.";

    default:
      return status >= 500
        ? "The server is temporarily unable to process your request."
        : `Request failed (${status}).`;
  }
}

function resolveApiUrl(path: string): URL {
  let url: URL;

  try {
    url = new URL(path, window.location.origin);
  } catch {
    throw new ApiError("Invalid API endpoint.", 0);
  }

  // Keep authentication credentials within the application.
  const isAllowed =
    url.origin === window.location.origin &&
    url.pathname.startsWith("/api/") &&
    !url.username &&
    !url.password;

  if (!isAllowed) {
    throw new ApiError("Invalid API endpoint.", 0);
  }

  url.hash = "";

  return url;
}

async function api<T = unknown>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const url = resolveApiUrl(path);
  const token = getToken();

  const method = (
    options.method ||
    (options.body !== undefined ? "POST" : "GET")
  ).toUpperCase();

  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let body: string | undefined;

  if (options.body !== undefined) {
    if (method === "GET" || method === "HEAD") {
      throw new ApiError(
        `${method} requests cannot contain a request body.`,
        0
      );
    }

    try {
      body = JSON.stringify(options.body);

      if (body === undefined) {
        throw new Error("Invalid JSON body");
      }
    } catch {
      throw new ApiError("Invalid request data.", 0);
    }

    headers["Content-Type"] = "application/json";
  }

  let response: Response;

  try {
    response = await fetch(url.href, {
      method,
      headers,
      body,
      signal: options.signal,
      credentials: "same-origin",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
  } catch (error) {
    if (
      options.signal?.aborted ||
      (error instanceof Error && error.name === "AbortError")
    ) {
      throw error;
    }

    throw new ApiError(
      "Unable to connect to the server. Please try again.",
      0
    );
  }

  // An older request must not invalidate a newer login session.
  if (
    response.status === 401 &&
    url.pathname !== "/api/login" &&
    token &&
    getToken() === token
  ) {
    clearToken();
    window.dispatchEvent(new Event("ts-logout"));
  }

  const contentType = response.headers.get("content-type") || "";
  const isHtml = contentType.toLowerCase().includes("text/html");

  // Detect missing API routing on the deployed frontend.
  if (isHtml && (response.ok || response.status === 404)) {
    throw new ApiError(
      "The API server is unavailable. Please check the server configuration.",
      response.status
    );
  }

  if (!response.ok) {
    let details: unknown;

    try {
      const data: unknown = await response.json();

      if (isRecord(data)) {
        details = data.detail ?? data.message;
      }
    } catch {
      details = undefined;
    }

    const fallback = getDefaultError(response.status);

    if (response.status >= 500) {
      throw new ApiError(fallback, response.status);
    }

    throw new ApiError(
      getErrorMessage(details, fallback),
      response.status,
      details
    );
  }

  if (
    response.status === 204 ||
    response.status === 205 ||
    method === "HEAD"
  ) {
    return undefined as T;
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