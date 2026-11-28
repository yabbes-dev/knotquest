import { atRequest, json } from "@/lib/server/http";
import { mediaUrl } from "@/lib/server/store";

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  await atRequest();
  const { id } = await ctx.params;
  const url = await mediaUrl(id);
  if (!url) return json({ error: "Missing frame." }, 404);
  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      "Cache-Control": "no-store",
    },
  });
}
