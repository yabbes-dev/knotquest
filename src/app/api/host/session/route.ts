import { NextResponse, type NextRequest } from "next/server";
import { atRequest, json } from "@/lib/server/http";
import { HOST_COOKIE, hostToken, isHostRequest, pinMatches } from "@/lib/server/host";

export async function GET(request: NextRequest) {
  await atRequest();
  if (!isHostRequest(request)) return json({ ok: false }, 401);
  return json({ ok: true });
}

export async function POST(request: NextRequest) {
  if (!process.env.HOST_PIN) {
    return json({ error: "HOST_PIN is not set on the server." }, 500);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "That pin doesn't open it." }, 400);
  }
  const pin = (body as { pin?: unknown }).pin;
  if (typeof pin !== "string" || !pinMatches(pin)) {
    return json({ error: "That pin doesn't open it." }, 401);
  }
  const token = hostToken();
  if (!token) return json({ error: "HOST_PIN is not set on the server." }, 500);
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(HOST_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 18,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(HOST_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
