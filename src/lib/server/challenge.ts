import { json } from "./http";

export async function checkGuestChallenge(token: unknown) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret && !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) return null;
  if (!secret || !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
    return json({ error: "Guest verification is unavailable." }, 503);
  }
  if (typeof token !== "string" || !token || token.length > 2048) {
    return json({ error: "Complete the verification and try again." }, 400);
  }
  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return json({ error: "Guest verification is temporarily unavailable." }, 503);
    const result = await response.json() as { success?: boolean };
    return result.success === true ? null : json({ error: "Complete the verification and try again." }, 403);
  } catch {
    return json({ error: "Guest verification is temporarily unavailable." }, 503);
  }
}
