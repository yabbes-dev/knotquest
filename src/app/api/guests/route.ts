import { atRequest, json } from "@/lib/server/http";
import { createGuest, findGuestByName, isUuid, renameGuest } from "@/lib/server/store";

export async function GET(request: Request) {
  await atRequest();
  const name = cleanName(new URL(request.url).searchParams.get("name"));
  if (!name) return json({ error: "Enter your name." }, 400);
  const guest = await findGuestByName(name);
  if (!guest) return json({ error: "We couldn’t find that name. Enter the name you used when you joined." }, 404);
  return json(guest);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Try that again." }, 400);
  }
  const name = cleanName((body as { name?: unknown }).name);
  if (!name) return json({ error: "Enter your name." }, 400);
  if (await findGuestByName(name)) return json({ error: "That name is already in use. Log in if it’s yours, or try adding your surname." }, 409);
  const guest = await createGuest(name);
  return json(guest, 201);
}

export async function PATCH(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Try that again." }, 400);
  }
  const id = (body as { id?: unknown }).id;
  const name = cleanName((body as { name?: unknown }).name);
  if (typeof id !== "string" || !isUuid(id)) return json({ error: "We don't have your name. Enter it again." }, 400);
  if (!name) return json({ error: "Enter your name." }, 400);
  const existing = await findGuestByName(name);
  if (existing && existing.id !== id) return json({ error: "That name is already in use. Log in if it’s yours, or try adding your surname." }, 409);
  const guest = await renameGuest(id, name);
  if (!guest) return json({ error: "We don't have your name. Enter it again." }, 404);
  return json(guest);
}

function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 24) return null;
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u.test(name)) return null;
  return name;
}
