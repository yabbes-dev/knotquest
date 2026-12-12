import { createHmac, timingSafeEqual } from "node:crypto";

export function equalSecret(left: string, right: string) {
  const given = Buffer.from(left);
  const expected = Buffer.from(right);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

function signature(payload: string) {
  const key = process.env.SESSION_SECRET ?? process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Session signing is not configured.");
  return createHmac("sha256", key).update(payload).digest("hex");
}

export function issueSession(scope: string, subject: string, seconds: number) {
  const payload = `${scope}:${subject}:${Math.floor(Date.now() / 1000) + seconds}`;
  return `${payload}:${signature(payload)}`;
}

export function readSession(token: string | undefined, scope: string) {
  if (!token) return null;
  const [kind, subject, expires, mac, extra] = token.split(":");
  if (extra !== undefined || kind !== scope || !subject || !expires || !mac) return null;
  const expiry = Number(expires);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now() / 1000) return null;
  return equalSecret(mac, signature(`${kind}:${subject}:${expires}`)) ? subject : null;
}

export const secureCookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
