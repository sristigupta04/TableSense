// Share the same API client across legacy and new modules.

export {
  api,
  ApiError,
  getToken,
  setToken,
  clearToken,
} from "../api";

export type { ApiOptions } from "../api";

export { api as default } from "../api";