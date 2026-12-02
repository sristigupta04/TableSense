import { api } from "./api";

let registrationRequest: Promise<void> | null = null;

function b64ToBytes(b64: string): Uint8Array {
  const padding = "=".repeat((4 - (b64.length % 4)) % 4);

  const raw = atob(
    (b64 + padding)
      .replace(/-/g, "+")
      .replace(/_/g, "/")
  );

  return Uint8Array.from(raw, (char) =>
    char.charCodeAt(0)
  );
}

async function registerPush(): Promise<void> {
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    throw new Error(
      "This browser does not support push notifications."
    );
  }

  if (!window.isSecureContext) {
    throw new Error(
      "Push notifications require a secure connection."
    );
  }

  if (Notification.permission === "denied") {
    throw new Error(
      "Notifications are blocked. Allow them in your browser settings."
    );
  }

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error(
      "Notification permission was not granted."
    );
  }

  const response = await api<{ key: string }>(
    "/api/push/vapid-public-key"
  );

  if (
    typeof response?.key !== "string" ||
    !response.key.trim()
  ) {
    throw new Error(
      "Push notifications are currently unavailable."
    );
  }

  let applicationServerKey: Uint8Array;

  try {
    applicationServerKey = b64ToBytes(response.key.trim());

    if (
      applicationServerKey.length !== 65 ||
      applicationServerKey[0] !== 4
    ) {
      throw new Error("Invalid public key.");
    }
  } catch {
    throw new Error(
      "Unable to configure push notifications."
    );
  }

  await navigator.serviceWorker.register("/sw.js");

  const registration = await navigator.serviceWorker.ready;

  const existing =
    await registration.pushManager.getSubscription();

  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey:
        applicationServerKey as unknown as BufferSource,
    }));

  await api("/api/push/subscribe", {
    method: "POST",
    body: {
      subscription: subscription.toJSON(),
    },
  });
}

export function enablePush(): Promise<void> {
  if (registrationRequest) {
    return registrationRequest;
  }

  registrationRequest = registerPush().finally(() => {
    registrationRequest = null;
  });

  return registrationRequest;
}