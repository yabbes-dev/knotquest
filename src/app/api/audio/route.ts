import type { NextRequest } from "next/server";
import { atRequest, json } from "@/lib/server/http";
import { isHostRequest } from "@/lib/server/host";
import { audioUrl, saveAudio } from "@/lib/server/store";

export async function GET() {
  await atRequest();
  const url = await audioUrl();
  if (!url) return json({ error: "No song yet." }, 404);
  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: NextRequest) {
  if (!isHostRequest(request)) return json({ error: "The host pin is required." }, 401);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "That song didn't send." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "Choose a song file." }, 400);
  const saved = await saveAudio(file.type, Buffer.from(await file.arrayBuffer()));
  if (!saved) return json({ error: "Use an mp3, m4a, or wav under 20MB." }, 400);
  return json({ ok: true });
}
