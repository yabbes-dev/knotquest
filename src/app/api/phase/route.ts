import type { NextRequest } from "next/server";
import { isPhaseId } from "@/content/event";
import { json } from "@/lib/server/http";
import { isHostRequest } from "@/lib/server/host";
import { setPhase } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Missing chapter." }, 400);
  }
  const phase = (body as { phase?: unknown }).phase;
  if (typeof phase !== "string" || !isPhaseId(phase)) {
    return json({ error: "Unknown chapter." }, 400);
  }
  await setPhase(phase);
  return json({ phase });
}
