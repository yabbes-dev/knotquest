import { checkGuestChallenge } from "@/lib/server/challenge";
import type { NextRequest } from "next/server";
import { atRequest, json, limited, readObject, sameOrigin } from "@/lib/server/http";
import { createGuest, findGuestByName, guestAccount, renameGuest } from "@/lib/server/store";
import { endGuestSession, guestId, guestResponse } from "@/lib/server/guest";

export async function GET(request: NextRequest) {
  await atRequest();
  const id = guestId(request);
  const guest = id && await guestAccount(id);
  if (!guest) return json({ error: "Log in to continue." }, 401);
  return guestResponse({ id: guest.id, name: guest.name });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const body = await readObject(request);
  const name = cleanName(body?.name);
  if (!name) return json({ error: "Enter a valid name." }, 400);
  const login = body?.returning === true;
  const limit = await limited(login ? "guest-login" : "guest-registration", 60, login ? 120 : 60);
  if (limit) return limit;
  const challenge = await checkGuestChallenge(body?.challengeToken);
  if (challenge) return challenge;
  if (login) {
    const accountLimit = await limited(`guest-login:${name.toLowerCase()}`, 300, 10);
    if (accountLimit) return accountLimit;
    const match = await findGuestByName(name);
    if (!match) return json({ error: "No guest found with that name. Check the spelling or untick the box to join." }, 404);
    return guestResponse(match);
  }
  const existing = await findGuestByName(name);
  const guest = existing ? null : await createGuest(name);
  if (!guest) return json({ error: "That name is taken. Tick “I’ve played before” if it’s yours, or add your surname." }, 409);
  return guestResponse(guest, 201);
}

export async function PATCH(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const id = guestId(request);
  if (!id) return json({ error: "Log in to continue." }, 401);
  const limit = await limited(`guest-rename:${id}`, 60, 10);
  if (limit) return limit;
  const name = cleanName((await readObject(request))?.name);
  if (!name) return json({ error: "Enter a valid name." }, 400);
  const existing = await findGuestByName(name);
  if (existing && existing.id !== id) return json({ error: "That name is already in use." }, 409);
  const guest = await renameGuest(id, name);
  return guest ? json(guest) : json({ error: "That guest account could not be updated." }, 409);
}

export function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  return endGuestSession();
}

function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 24) return null;
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s'.-]*$/u.test(name)) return null;
  return name;
}
