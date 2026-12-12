import type { NextRequest } from "next/server";
import { photoSeconds } from "@/lib/dwell";
import { atRequest, json, readObject, sameOrigin } from "@/lib/server/http";
import { isHostRequest } from "@/lib/server/host";
import { setPhotoSeconds } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  await atRequest();
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  const body = await readObject(request);
  const seconds = photoSeconds(body?.seconds);
  if (seconds === null) return json({ error: "Choose between 2 and 30 seconds." }, 400);
  await setPhotoSeconds(seconds);
  return json({ seconds });
}
