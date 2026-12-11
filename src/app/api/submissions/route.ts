import { json, present } from "@/lib/server/http";
import { saveSubmission } from "@/lib/server/store";

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "That didn't send. Try again." }, 400);
  }

  const guestId = String(form.get("guestId") ?? "");
  const questId = String(form.get("questId") ?? "");
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "There’s no photo or video to post." }, 400);

  const bytes = Buffer.from(await file.arrayBuffer());
  const result = await saveSubmission({
    guestId,
    questId,
    type: file.type,
    bytes,
    prompt: String(form.get("prompt") ?? ""),
  });
  if (!result.ok) return json({ error: result.error }, result.status);
  return json(present(result.submission), 201);
}
