import { api } from "./api";

function b64ToBytes(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Ask permission, subscribe this phone/browser to push and tell the backend. Throws a readable Error. */
export async function enablePush(): Promise<void> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("This browser does not support push notifications");
  if (!window.isSecureContext) throw new Error("Push needs HTTPS (or localhost)");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notification permission was not granted");
  const { key } = await api<{ key: string }>("/api/push/vapid-public-key");
  if (!key) throw new Error("Server has no VAPID keys yet - run tools/gen_vapid.py and put them in .env");
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  const sub = existing || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) as unknown as BufferSource }));
  await api("/api/push/subscribe", { body: { subscription: sub.toJSON() } });
}
