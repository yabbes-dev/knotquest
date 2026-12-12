import type { NextRequest } from "next/server";
import { equalSecret, issueSession, readSession } from "./session";

export const HOST_COOKIE = "host_session";
export const HOST_SESSION_SECONDS = 60 * 60 * 18;

export function pinMatches(input: string): boolean {
  const pin = process.env.HOST_PIN;
  return Boolean(pin && equalSecret(input, pin));
}

export function hostToken() {
  return issueSession("host", "host", HOST_SESSION_SECONDS);
}

export function isHostRequest(request: NextRequest): boolean {
  return readSession(request.cookies.get(HOST_COOKIE)?.value, "host") === "host";
}
