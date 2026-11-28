export function remindersSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export function startReminders(): Promise<void> {
  if (!remindersSupported()) return Promise.resolve();
  return Notification.requestPermission()
    .then((permission) => {
      if (permission !== "granted") return;
      return subscribe();
    })
    .then(() => undefined)
    .catch(() => undefined);
}

export function resumeReminders(): Promise<void> {
  if (!remindersSupported() || Notification.permission !== "granted") return Promise.resolve();
  return subscribe().then(() => undefined).catch(() => undefined);
}

async function subscribe() {
  await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
    updateViaCache: "none",
  });
  const ready = await navigator.serviceWorker.ready;
  const keyResponse = await fetch("/api/push", { cache: "no-store" });
  if (!keyResponse.ok) return;
  const { publicKey } = (await keyResponse.json()) as { publicKey?: string };
  if (!publicKey) return;
  const existing = await ready.pushManager.getSubscription();
  const subscription =
    existing ??
    (await ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    }));
  await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription),
  });
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}
