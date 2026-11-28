import type { NextRequest } from "next/server";
import { atRequest, json } from "@/lib/server/http";
import { contentTypeFor, mediaFile } from "@/lib/server/store";
import { streamFile } from "@/lib/server/stream";

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  await atRequest();
  const { id } = await ctx.params;
  const file = await mediaFile(id);
  if (!file) return json({ error: "Missing frame." }, 404);
  return streamFile(request, file.filePath, contentTypeFor(file.ext));
}
