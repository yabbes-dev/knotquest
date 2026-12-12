import type { NextRequest } from "next/server";
import { json, readObject, sameOrigin } from "@/lib/server/http";
import { guestId } from "@/lib/server/guest";
import { isHostRequest } from "@/lib/server/host";
import { isUuid, setHidden, deleteSubmission } from "@/lib/server/store";

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  const { id } = await ctx.params;
  if (!isUuid(id)) return json({ error: "Unknown frame." }, 404);
  const body = await readObject(request);
  const hidden = body?.hidden;
  if (typeof hidden !== "boolean") return json({ error: "Missing the change." }, 400);
  const updated = await setHidden(id, hidden);
  if (!updated) return json({ error: "Unknown frame." }, 404);
  return json({ id, hidden });
}

export async function DELETE(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const ownerId = isHostRequest(request) ? undefined : guestId(request);
  if (ownerId === null) return json({ error: "A guest or host session is required." }, 401);
  const { id } = await ctx.params;
  if (!isUuid(id)) return json({ error: "Unknown frame." }, 404);
  const removed = await deleteSubmission(id, ownerId);
  if (!removed) return json({ error: "Unknown frame." }, 404);
  return json({ id });
}
