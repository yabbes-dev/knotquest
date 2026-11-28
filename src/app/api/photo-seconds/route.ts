import type { NextRequest } from "next/server";
import { photoSeconds } from "@/lib/dwell";
import { atRequest, json } from "@/lib/server/http";
import { isHostRequest } from "@/lib/server/host";
import { setPhotoSeconds } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  await atRequest();
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Missing the duration." }, 400);
  }
  const seconds = photoSeconds((body as { seconds?: unknown }).seconds);
  if (seconds === null) return json({ error: "Choose between 2 and 30 seconds." }, 400);
  await setPhotoSeconds(seconds);
  return json({ seconds });
}
