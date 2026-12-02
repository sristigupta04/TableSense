const raw = import.meta.env;

function readEnv(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : fallback;
}

export const env = Object.freeze({
  APP_NAME: readEnv(
    raw.VITE_APP_NAME,
    "TableSense"
  ),

  APP_VERSION: readEnv(
    raw.VITE_APP_VERSION,
    "2.0.0"
  ),

  API_BASE_URL: readEnv(
    raw.VITE_API_BASE_URL,
    "/api"
  ).replace(/\/+$/, ""),

  WS_URL: readEnv(raw.VITE_WS_URL),

  IS_DEVELOPMENT: raw.DEV,

  IS_PRODUCTION: raw.PROD,
});

export default env;