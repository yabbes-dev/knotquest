import type { NextRequest } from "next/server";
import { atRequest, json } from "@/lib/server/http";
import { vapidPublicKey } from "@/lib/server/push";
import { savePushSubscription } from "@/lib/server/store";

export async function GET() {
  await atRequest();
  const publicKey = vapidPublicKey();
  if (!publicKey) return json({ error: "Reminders are not configured." }, 503);
  return json({ publicKey });
}

export async function POST(request: NextRequest) {
  await atRequest();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Missing the subscription." }, 400);
  }
  const subscription = body as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  const endpoint = typeof subscription.endpoint === "string" ? subscription.endpoint : "";
  const p256dh = typeof subscription.keys?.p256dh === "string" ? subscription.keys.p256dh : "";
  const auth = typeof subscription.keys?.auth === "string" ? subscription.keys.auth : "";
  if (!isEndpoint(endpoint) || !isKey(p256dh) || !isKey(auth)) {
    return json({ error: "That subscription isn't usable." }, 400);
  }
  await savePushSubscription({ endpoint, p256dh, auth });
  return json({ ok: true });
}

function isEndpoint(value: string) {
  if (value.length < 12 || value.length > 2000) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isKey(value: string) {
  return value.length > 0 && value.length <= 200;
}
