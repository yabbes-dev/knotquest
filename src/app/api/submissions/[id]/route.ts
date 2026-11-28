import type { NextRequest } from "next/server";
import { json } from "@/lib/server/http";
import { isHostRequest } from "@/lib/server/host";
import { isUuid, setHidden, deleteSubmission } from "@/lib/server/store";

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  const { id } = await ctx.params;
  if (!isUuid(id)) return json({ error: "Unknown frame." }, 404);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Missing the change." }, 400);
  }
  const hidden = (body as { hidden?: unknown }).hidden;
  if (typeof hidden !== "boolean") return json({ error: "Missing the change." }, 400);
  const updated = await setHidden(id, hidden);
  if (!updated) return json({ error: "Unknown frame." }, 404);
  return json({ id, hidden });
}

export async function DELETE(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  const { id } = await ctx.params;
  if (!isUuid(id)) return json({ error: "Unknown frame." }, 404);
  const removed = await deleteSubmission(id);
  if (!removed) return json({ error: "Unknown frame." }, 404);
  return json({ id });
}
