import type { NextRequest } from "next/server";
import { guestId } from "@/lib/server/guest";
import { json, limited, present, sameOrigin } from "@/lib/server/http";
import { saveSubmission } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const id = guestId(request);
  if (!id) return json({ error: "Log in before posting." }, 401);
  const limit = await limited(`upload:${id}`, 60, 12);
  if (limit) return limit;
  if (Number(request.headers.get("content-length")) > 24 * 1024 * 1024) {
    return json({ error: "That file is too big to send." }, 413);
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "That didn't send. Try again." }, 400);
  }

  const questId = String(form.get("questId") ?? "");
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "There’s no photo or video to post." }, 400);

  if (file.size > 20 * 1024 * 1024) return json({ error: "That file is too big to send." }, 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  const result = await saveSubmission({
    guestId: id,
    questId,
    type: file.type,
    bytes,
    prompt: String(form.get("prompt") ?? ""),
  });
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(present(result.submission), 201);
}
