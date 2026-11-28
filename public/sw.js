self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "The wedding", {
      body: data.body || "Take another photo when you can.",
      tag: "knotquest-nudge",
      renotify: true,
      data: { url: "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((window) => "focus" in window);
      if (open) return open.focus();
      return self.clients.openWindow("/");
    }),
  );
});
