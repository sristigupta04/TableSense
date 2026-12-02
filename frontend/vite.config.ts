import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const backendUrl = (
    process.env.VITE_API_TARGET ||
    env.BACKEND_PROXY_TARGET ||
    env.VITE_API_TARGET ||
    "http://127.0.0.1:8000"
  ).trim().replace(/\/+$/, "");

  const websocketUrl = backendUrl.replace(/^http/, "ws");

  return {
    plugins: [react()],

    server: {
      host: "0.0.0.0",
      port: 5173,
      strictPort: true,

      // Forward local API and WebSocket requests to FastAPI.
      proxy: {
        "/api": {
          target: backendUrl,
          changeOrigin: true,
        },

        "/ws": {
          target: websocketUrl,
          changeOrigin: true,
          ws: true,
        },
      },
    },

    build: {
      outDir: "dist",
      sourcemap: false,
      emptyOutDir: true,
    },
  };
});