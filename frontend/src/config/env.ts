const raw = import.meta.env;

export const env = Object.freeze({
  APP_NAME: raw.VITE_APP_NAME || "TableSense",

  APP_VERSION: raw.VITE_APP_VERSION || "2.0.0",

  API_BASE_URL: (
    raw.VITE_API_BASE_URL || "/api"
  ).replace(/\/+$/, ""),

  WS_URL: raw.VITE_WS_URL || "",

  IS_DEVELOPMENT: raw.DEV,

  IS_PRODUCTION: raw.PROD,
});

export default env;