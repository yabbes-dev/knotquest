import type { NextRequest } from "next/server";
import { atRequest, eveningState, json } from "@/lib/server/http";
import { guestId } from "@/lib/server/guest";
import { isHostRequest } from "@/lib/server/host";

export async function GET(request: NextRequest) {
  await atRequest();
  return json(await eveningState(isHostRequest(request), guestId(request)));
}
