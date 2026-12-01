import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

import "./styles.css";
import "./styles/globals.css";
import "./styles/components.css";
import "./styles/auth.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("TableSense root element was not found.");
}

ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register the service worker for waiter push notifications.
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  navigator.serviceWorker
    .register("/sw.js")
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