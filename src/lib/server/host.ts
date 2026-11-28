import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

const COOKIE = "host_session";

function seal(): string | null {
  const pin = process.env.HOST_PIN;
  if (!pin) return null;
  return createHmac("sha256", pin).update("host-session").digest("hex");
}

export function pinMatches(input: string): boolean {
  const pin = process.env.HOST_PIN;
  if (!pin) return false;
  const given = Buffer.from(input);
  const expected = Buffer.from(pin);
  if (given.length !== expected.length) return false;
  return timingSafeEqual(given, expected);
}

export function hostToken(): string | null {
  return seal();
}

export function isHostRequest(request: NextRequest): boolean {
  const token = request.cookies.get(COOKIE)?.value;
  const expected = seal();
  if (!token || !expected) return false;
  const given = Buffer.from(token);
  const target = Buffer.from(expected);
  if (given.length !== target.length) return false;
  return timingSafeEqual(given, target);
}

export const HOST_COOKIE = COOKIE;
