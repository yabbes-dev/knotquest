import { atRequest, json } from "@/lib/server/http";
import { isMp4Video } from "@/lib/server/video-format";
import { mediaUrl } from "@/lib/server/store";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  await atRequest();
  const { id } = await ctx.params;
  const url = await mediaUrl(id);
  if (!url) return json({ error: "Missing frame." }, 404);
  let correctedType: string | undefined;
  if (new URL(url).pathname.endsWith(".webm")) {
    const probe = await fetch(url, { headers: { Range: "bytes=0-11" }, cache: "no-store" });
    if (probe.status === 206 && isMp4Video(new Uint8Array(await probe.arrayBuffer()))) {
      correctedType = "video/mp4";
    }
    if (!probe.bodyUsed) await probe.body?.cancel();
  }

  if (correctedType || new URL(request.url).searchParams.get("inline") === "1") {
    const headers = new Headers();
    const range = request.headers.get("Range");
    if (range) headers.set("Range", range);
    const media = await fetch(url, { headers, cache: "no-store", signal: request.signal });
    const responseHeaders = new Headers({ "Cache-Control": "no-store" });
    for (const header of ["Accept-Ranges", "Content-Length", "Content-Range", "Content-Type"]) {
      const value = media.headers.get(header);
      if (value) responseHeaders.set(header, value);
    }
    if (media.ok && correctedType) responseHeaders.set("Content-Type", correctedType);
    return new Response(media.body, { status: media.status, headers: responseHeaders });
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      "Cache-Control": "no-store",
    },
  });
}
