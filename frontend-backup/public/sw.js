// Service worker: shows push notifications even when the app is closed.
self.addEventListener("push", (event) => {
  let data = { title: "TableSense", body: "Update" };
  try { data = event.data.json(); } catch (e) {}
  event.waitUntil(
    self.registration.showNotification(data.title || "TableSense", {
      body: data.body,
      icon: "/icon.svg",
      tag: data.table_id || "tablesense",
      renotify: true,
      vibrate: [200, 100, 200],
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window" }).then((list) => {
    for (const c of list) { if ("focus" in c) return c.focus(); }
    return clients.openWindow("/waiter");
  }));
});
