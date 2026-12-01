import React from "react";
import ReactDOM from "react-dom/client";

import App from "./App";

// Keep legacy dashboard styles until all pages are migrated.
import "./styles.css";

// Global styles and Tailwind CSS.
import "./styles/globals.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("TableSense root element was not found.");
}

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register the service worker for push notifications.
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`)
    .catch((error) => {
      console.warn("Service worker registration failed:", error);
    });
}

if (document.readyState === "complete") {
  registerServiceWorker();
} else {
  window.addEventListener("load", registerServiceWorker, {
    once: true,
  });
}