import { sendNotification, setVapidDetails } from "web-push";
import { deletePushSubscription, listPushSubscriptions } from "@/lib/server/store";

function vapid() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  setVapidDetails(
    process.env.VAPID_SUBJECT || "https://knotquest.vercel.app",
    publicKey,
    privateKey,
  );
  return publicKey;
}

export function vapidPublicKey() {
  return vapid();
}

export async function broadcastNudge(body: string) {
  if (!vapid()) return;
  const subscriptions = await listPushSubscriptions();
  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify({ title: "The wedding", body }),
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await deletePushSubscription(subscription.endpoint);
      }
    }),
  );
}
