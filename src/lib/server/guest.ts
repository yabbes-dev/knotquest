import { NextResponse, type NextRequest } from "next/server";
import { issueSession, readSession, secureCookie } from "./session";

const cookie = "guest_session";
const maxAge = 60 * 60 * 24 * 400;

export function guestId(request: NextRequest) {
  return readSession(request.cookies.get(cookie)?.value, "guest");
}

export function guestResponse(guest: { id: string; name: string }, status = 200) {
  const response = NextResponse.json(guest, { status, headers: { "Cache-Control": "no-store" } });
  response.cookies.set(cookie, issueSession("guest", guest.id, maxAge), { ...secureCookie, maxAge });
  return response;
}

export function endGuestSession() {
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(cookie, "", { ...secureCookie, maxAge: 0 });
  return response;
}
