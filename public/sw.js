// Replace the old notification worker and retire existing subscriptions.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    try {
      const subscription = await self.registration.pushManager?.getSubscription();
      await subscription?.unsubscribe();
      const notifications = await self.registration.getNotifications();
      notifications.forEach((notification) => notification.close());
    } finally {
      await self.registration.unregister();
    }
  })());
});
