import { createGuest } from "@/lib/server/store";
import { json } from "@/lib/server/http";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Try that again." }, 400);
  }
  const name = cleanName((body as { name?: unknown }).name);
  if (!name) return json({ error: "Use your first name. Up to 24 letters." }, 400);
  const guest = await createGuest(name);
  return json(guest, 201);
}

function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 24) return null;
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u.test(name)) return null;
  return name;
}
