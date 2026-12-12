import { NextResponse, type NextRequest } from "next/server";
import { atRequest, json, limited, readObject, sameOrigin } from "@/lib/server/http";
import { HOST_COOKIE, HOST_SESSION_SECONDS, hostToken, isHostRequest, pinMatches } from "@/lib/server/host";

export async function GET(request: NextRequest) {
  await atRequest();
  if (!isHostRequest(request)) return json({ ok: false }, 401);
  return json({ ok: true });
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  if (!process.env.HOST_PIN) return json({ error: "Host sign-in is unavailable." }, 503);
  const limit = await limited("host-login", 300, 10);
  if (limit) return limit;
  const body = await readObject(request);
  const pin = body?.pin;
  if (typeof pin !== "string" || !pinMatches(pin)) {
    return json({ error: "Incorrect PIN. Try again." }, 401);
  }
  const token = hostToken();
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(HOST_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: HOST_SESSION_SECONDS,
  });
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return json({ error: "Request origin is not allowed." }, 403);
  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(HOST_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
