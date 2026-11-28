import type { NextRequest } from "next/server";
import { nudgeById } from "@/content/event";
import { atRequest, json } from "@/lib/server/http";
import { isHostRequest } from "@/lib/server/host";
import { broadcastNudge } from "@/lib/server/push";
import { setNudge } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  await atRequest();
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Missing the reminder." }, 400);
  }
  const id = (body as { id?: unknown }).id;
  const nudge = typeof id === "string" ? nudgeById(id) : null;
  if (!nudge) return json({ error: "Unknown reminder." }, 400);
  await setNudge(nudge.text);
  await broadcastNudge(nudge.text);
  return json({ text: nudge.text });
}
